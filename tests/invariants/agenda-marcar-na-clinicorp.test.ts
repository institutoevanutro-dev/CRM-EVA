import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { GOV_AGENT_A, GOV_AGENT_B, GOV_ORG, seedGov } from "./gov-helpers";

/**
 * MARCAR TAMBÉM NA CLINICORP (migration 0446) — medido no Postgres, sob `set role`.
 *
 * 1. O gatilho grava `agenda.clinicorp_sincronizar` no `event_log` quando o
 *    agendamento nasce, muda de horário, de situação ou é excluído — e SÓ com a
 *    marcação ligada e credencial. Mudar a observação não pede nada; agendamento
 *    marcado antes de ligar não pede (a equipe já lançou à mão), a menos que já
 *    tenha espelho; o lido do Google nunca pede.
 * 2. Só o serviço grava o espelho: a sessão de um atendente que tenta apontar o
 *    agendamento para outra consulta da Clinicorp é recusada (42501).
 * 3. A cópia da consulta que o próprio CRM criou lá não ocupa duas vezes enquanto
 *    o agendamento daqui ocupa; desmarcado aqui, a cópia volta a ocupar.
 */

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 4,
});

const EVENTO = "agenda.clinicorp_sincronizar";
const INICIO = "2030-04-10T13:00:00.000Z";
const FIM = "2030-04-10T14:30:00.000Z";
const JANELA: [string, string] = ["2030-04-10T12:00:00.000Z", "2030-04-10T20:00:00.000Z"];
const EXTERNA = "select * from public.fn_agenda_ocupacao_externa_do_dono($1, $2, $3, $4) order by starts_at";

async function como(ator: { tipo: "usuario"; id: string } | { tipo: "service_role" }, sqlText: string, args: unknown[]) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const role = ator.tipo === "usuario" ? "authenticated" : "service_role";
    await client.query(`set local role ${role}`);
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(ator.tipo === "usuario" ? { sub: ator.id, role } : { role }),
    ]);
    const r = await client.query(sqlText, args);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
const servico = { tipo: "service_role" } as const;
const usuario = (id: string) => ({ tipo: "usuario", id }) as const;

const pedidos = async (id: string) =>
  Number(
    (
      await pool.query("select count(*) from event_log where event_type = $1 and entity_id = $2 and organization_id = $3", [
        EVENTO,
        id,
        GOV_ORG,
      ])
    ).rows[0].count,
  );

/**
 * Cada consulta num dia diferente: `calendar_appointments_sem_duplicata_idx` (do
 * produto) não deixa duas pendentes/confirmadas do mesmo dono no mesmo início.
 * Só a da deduplicação usa o horário da cópia (`noHorarioDaCopia`).
 */
let dia = 0;
async function marcar(over: { source?: string; created_at?: string; noHorarioDaCopia?: boolean } = {}): Promise<string> {
  const desvio = over.noHorarioDaCopia ? 0 : ++dia;
  const r = await pool.query(
    `insert into calendar_appointments(organization_id, owner_user_id, title, starts_at, ends_at, status, source, created_at)
     values ($1, $2, 'Avaliação', $3::timestamptz + make_interval(days => $7), $4::timestamptz + make_interval(days => $7),
             'confirmed', $5, coalesce($6::timestamptz, now())) returning id`,
    [GOV_ORG, GOV_AGENT_A, INICIO, FIM, over.source ?? "mcp", over.created_at ?? null, desvio],
  );
  return r.rows[0].id as string;
}

beforeAll(async () => {
  seedGov();
  await pool.query(
    "insert into calendar_clinicorp_integrations(organization_id, api_user, api_token_encrypted) values ($1, 'usuario-ficticio', '\\x00')",
    [GOV_ORG],
  );
});

afterAll(() => pool.end());

describe("o pedido de sincronia", () => {
  it("desligada, marcar não pede nada", async () => {
    const id = await marcar();
    expect(await pedidos(id)).toBe(0);
  });

  describe("ligada", () => {
    beforeAll(async () => {
      await pool.query("update calendar_clinicorp_integrations set push_enabled_at = now() - interval '1 hour' where organization_id = $1", [
        GOV_ORG,
      ]);
    });

    it("marcar, remarcar, desmarcar e excluir pedem; mudar a observação não", async () => {
      const id = await marcar();
      expect(await pedidos(id)).toBe(1);
      await pool.query("update calendar_appointments set notes = 'só a observação' where id = $1", [id]);
      expect(await pedidos(id)).toBe(1);
      await pool.query("update calendar_appointments set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour' where id = $1", [id]);
      expect(await pedidos(id)).toBe(2);
      await pool.query("update calendar_appointments set status = 'cancelled', cancelled_at = now() where id = $1", [id]);
      expect(await pedidos(id)).toBe(3);

      const outro = await marcar();
      await pool.query(
        "update calendar_appointments set status = 'cancelled', cancelled_at = now(), excluded_at = now(), exclusion_reason = 'lançado por engano' where id = $1",
        [outro],
      );
      expect(await pedidos(outro)).toBe(2);
      // O pedido não leva nada do paciente: só a referência ao agendamento.
      const linha = (await pool.query("select entity_kind, payload from event_log where entity_id = $1 limit 1", [outro])).rows[0];
      expect(linha).toEqual({ entity_kind: "calendar_appointment", payload: {} });
    });

    it("o marcado antes de ligar não pede; com espelho, pede", async () => {
      const antigo = await marcar({ created_at: "2026-01-01T00:00:00Z" });
      expect(await pedidos(antigo)).toBe(0);
      await pool.query("update calendar_appointments set starts_at = starts_at + interval '30 minutes', ends_at = ends_at + interval '30 minutes' where id = $1", [antigo]);
      expect(await pedidos(antigo)).toBe(0);
      await como(servico, "update calendar_appointments set clinicorp_appointment_id = '700001' where id = $1", [antigo]);
      // Gravar o espelho não é mudança de agenda: não pede.
      expect(await pedidos(antigo)).toBe(0);
      await pool.query("update calendar_appointments set status = 'cancelled', cancelled_at = now() where id = $1", [antigo]);
      expect(await pedidos(antigo)).toBe(1);
    });

    it("o lido do Google nunca pede", async () => {
      expect(await pedidos(await marcar({ source: "google_sync" }))).toBe(0);
    });

    it("sem credencial da API (só webhook), não pede", async () => {
      await pool.query(
        "update calendar_clinicorp_integrations set api_user = null, api_token_encrypted = null where organization_id = $1",
        [GOV_ORG],
      );
      try {
        expect(await pedidos(await marcar())).toBe(0);
      } finally {
        await pool.query(
          "update calendar_clinicorp_integrations set api_user = 'usuario-ficticio', api_token_encrypted = '\\x00' where organization_id = $1",
          [GOV_ORG],
        );
      }
    });
  });
});

describe("só o serviço grava o espelho", () => {
  it("a sessão de um atendente é recusada; o service role passa", async () => {
    const id = await marcar();
    await expect(
      como(usuario(GOV_AGENT_B), "update calendar_appointments set clinicorp_appointment_id = '700002' where id = $1", [id]),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      como(usuario(GOV_AGENT_B), "update calendar_appointments set clinicorp_starts_at = now() where id = $1", [id]),
    ).rejects.toMatchObject({ code: "42501" });
    // A mesma sessão segue mudando o resto do agendamento.
    await como(usuario(GOV_AGENT_B), "update calendar_appointments set notes = 'pode' where id = $1", [id]);
    await como(servico, "update calendar_appointments set clinicorp_appointment_id = '700002' where id = $1", [id]);
    const r = await pool.query("select clinicorp_appointment_id, notes from calendar_appointments where id = $1", [id]);
    expect(r.rows[0]).toEqual({ clinicorp_appointment_id: "700002", notes: "pode" });
  });

  it("o mesmo id da Clinicorp não espelha dois agendamentos", async () => {
    const id = await marcar();
    await expect(
      como(servico, "update calendar_appointments set clinicorp_appointment_id = '700002' where id = $1", [id]),
    ).rejects.toMatchObject({ code: "23505" });
  });
});

describe("o mesmo horário não conta duas vezes", () => {
  it("a cópia da consulta criada pelo CRM sai da ocupação externa enquanto o agendamento ocupa", async () => {
    await pool.query(
      `insert into calendar_clinicorp_professionals(organization_id, professional_id, user_id) values ($1, '9001', $2)
       on conflict (organization_id, professional_id) do update set user_id = excluded.user_id`,
      [GOV_ORG, GOV_AGENT_A],
    );
    await como(servico, "select public.fn_agenda_clinicorp_gravar($1, $2::jsonb)", [
      GOV_ORG,
      JSON.stringify([
        { external_id: "800001", professional_id: "9001", clinic_id: null, starts_at: INICIO, ends_at: FIM, status: "confirmed", external_updated_at: null },
        // O controle: uma consulta lançada direto na Clinicorp, sem espelho no CRM.
        { external_id: "800002", professional_id: "9001", clinic_id: null, starts_at: "2030-04-10T17:00:00Z", ends_at: "2030-04-10T18:00:00Z", status: "confirmed", external_updated_at: null },
      ]),
    ]);
    const clinicorp = async () =>
      (await como(usuario(GOV_AGENT_B), EXTERNA, [GOV_ORG, GOV_AGENT_A, ...JANELA])).rows
        .filter((l) => l.fonte === "clinicorp")
        .map((l) => new Date(l.starts_at).toISOString());

    expect(await clinicorp()).toEqual([INICIO, "2030-04-10T17:00:00.000Z"]);

    const id = await marcar({ noHorarioDaCopia: true });
    await como(servico, "update calendar_appointments set clinicorp_appointment_id = '800001' where id = $1", [id]);
    expect(await clinicorp()).toEqual(["2030-04-10T17:00:00.000Z"]);

    // Desmarcado aqui e ainda não lá: a agenda oficial diz que está ocupado.
    await pool.query("update calendar_appointments set status = 'cancelled', cancelled_at = now() where id = $1", [id]);
    expect(await clinicorp()).toEqual([INICIO, "2030-04-10T17:00:00.000Z"]);
  });

  it("o espelho de outra organização não esconde nada daqui", async () => {
    const vizinha = randomUUID();
    await pool.query("insert into organizations(id, slug, display_name, legal_name) values ($1, $2, 'Vizinha', 'Vizinha')", [
      vizinha,
      `vizinha-${vizinha}`,
    ]);
    await pool.query(
      `insert into calendar_appointments(organization_id, title, starts_at, ends_at, status, clinicorp_appointment_id)
       values ($1, 'x', $2, $3, 'confirmed', '800002')`,
      [vizinha, INICIO, FIM],
    );
    const r = await como(usuario(GOV_AGENT_B), EXTERNA, [GOV_ORG, GOV_AGENT_A, ...JANELA]);
    expect(r.rows.filter((l) => l.fonte === "clinicorp").map((l) => new Date(l.starts_at).toISOString())).toContain(
      "2030-04-10T17:00:00.000Z",
    );
  });
});

describe("a unidade de cada agenda da Clinicorp (0448)", () => {
  it("aceita unidade desta organização e recusa a de outra (FK composta)", async () => {
    const daqui = randomUUID();
    const vizinha = randomUUID();
    const deLa = randomUUID();
    await pool.query("insert into organizations(id, slug, display_name, legal_name) values ($1, $2, 'Vizinha', 'Vizinha')", [
      vizinha,
      `vizinha-${vizinha}`,
    ]);
    await pool.query("insert into calendar_units(id, organization_id, name) values ($1, $2, 'Norte 0448'), ($3, $4, 'Da vizinha 0448')", [
      daqui,
      GOV_ORG,
      deLa,
      vizinha,
    ]);
    await pool.query(
      `insert into calendar_clinicorp_professionals(organization_id, professional_id, user_id) values ($1, '9448', $2)
       on conflict (organization_id, professional_id) do nothing`,
      [GOV_ORG, GOV_AGENT_A],
    );
    await como(servico, "update calendar_clinicorp_professionals set unit_id = $2 where organization_id = $1 and professional_id = '9448'", [
      GOV_ORG,
      daqui,
    ]);
    await expect(
      como(servico, "update calendar_clinicorp_professionals set unit_id = $2 where organization_id = $1 and professional_id = '9448'", [
        GOV_ORG,
        deLa,
      ]),
    ).rejects.toMatchObject({ code: "23503" });
    const r = await pool.query("select unit_id from calendar_clinicorp_professionals where organization_id = $1 and professional_id = '9448'", [GOV_ORG]);
    expect(r.rows[0]).toEqual({ unit_id: daqui });
  });
});
