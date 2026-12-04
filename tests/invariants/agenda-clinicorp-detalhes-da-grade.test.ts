import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * O DETALHE DA CLINICORP NA GRADE (migration 0455) — medido no Postgres, sob
 * `set role` e JWT de verdade.
 *
 * 1. A gravação guarda nome do paciente, cor e descrição da categoria; o aviso
 *    que não traz o campo (o de status não traz a cor) mantém o que já se sabia,
 *    e cor vazia ('') é "categoria sem cor", que sobrescreve.
 * 2. `fn_agenda_clinicorp_detalhes_do_dono` entrega o detalhe ao membro da
 *    organização, zero à vizinha, e `anon` não executa.
 * 3. A ocupação que o motor e a IA leem (`fn_agenda_ocupacao_externa_do_dono`)
 *    continua sem nome: as mesmas seis colunas, nenhuma com o paciente.
 */

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 4,
});

const ORG = randomUUID();
const VIZINHA = randomUUID();
const DONO = randomUUID();
const RECEPCAO = randomUUID();
const DA_VIZINHA = randomUUID();

const INICIO = "2030-04-10T13:00:00.000Z";
const FIM = "2030-04-10T14:30:00.000Z";
const JANELA: [string, string] = ["2030-04-10T12:00:00.000Z", "2030-04-10T20:00:00.000Z"];
const PACIENTE = "Paciente Ficticia Grade";

const GRAVAR = "select public.fn_agenda_clinicorp_gravar($1, $2::jsonb) as n";
const DETALHES = "select * from public.fn_agenda_clinicorp_detalhes_do_dono($1, $2, $3, $4)";
const EXTERNA = "select * from public.fn_agenda_ocupacao_externa_do_dono($1, $2, $3, $4)";

type Ator = { tipo: "usuario"; id: string } | { tipo: "anon" } | { tipo: "service_role" };

async function como(ator: Ator, sqlText: string, args: unknown[]) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const role = ator.tipo === "usuario" ? "authenticated" : ator.tipo;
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

const servico: Ator = { tipo: "service_role" };
const usuario = (id: string): Ator => ({ tipo: "usuario", id });

const item = (over: Record<string, unknown> = {}) => ({
  external_id: "6001",
  professional_id: "9101",
  clinic_id: "7101",
  starts_at: INICIO,
  ends_at: FIM,
  status: "confirmed",
  external_updated_at: null,
  patient_name: PACIENTE,
  category_color: "#800000",
  category_description: "Revisão",
  ...over,
});

const gravado = async () =>
  (
    await pool.query(
      "select patient_name, category_color, category_description from calendar_clinicorp_events where organization_id = $1 and external_id = '6001'",
      [ORG],
    )
  ).rows[0];

beforeAll(async () => {
  for (const id of [DONO, RECEPCAO, DA_VIZINHA]) {
    await pool.query("insert into auth.users(id, email) values ($1, $2)", [id, `${id}@invariant.test`]);
  }
  for (const [id, nome] of [
    [ORG, "Clinica Grade"],
    [VIZINHA, "Vizinha Grade"],
  ] as const) {
    await pool.query("insert into organizations(id, slug, display_name, legal_name) values ($1, $2, $3, $3)", [
      id,
      `grade-${id}`,
      nome,
    ]);
  }
  await pool.query(
    `insert into user_organizations(organization_id, user_id, role, accepted_at)
     values ($1, $2, 'admin', now()), ($1, $3, 'agent', now()), ($4, $5, 'admin', now())`,
    [ORG, DONO, RECEPCAO, VIZINHA, DA_VIZINHA],
  );
  for (const org of [ORG, VIZINHA]) {
    await pool.query(
      "insert into calendar_clinicorp_integrations(organization_id, api_user, api_token_encrypted) values ($1, 'usuario-ficticio', '\\x00')",
      [org],
    );
  }
  await como(servico, GRAVAR, [ORG, JSON.stringify([item()])]);
  await pool.query(
    "update calendar_clinicorp_professionals set user_id = $2, name = 'Dra. Ficticia · Serra' where organization_id = $1 and professional_id = '9101'",
    [ORG, DONO],
  );
});

afterAll(() => pool.end());

describe("0455: o detalhe da Clinicorp na grade", () => {
  it("a gravação guarda nome, cor e categoria", async () => {
    expect(await gravado()).toEqual({ patient_name: PACIENTE, category_color: "#800000", category_description: "Revisão" });
  });

  it("aviso sem o campo mantém o que se sabia; cor vazia sobrescreve", async () => {
    await como(servico, GRAVAR, [
      ORG,
      JSON.stringify([item({ category_color: null, category_description: null, patient_name: null })]),
    ]);
    expect(await gravado()).toEqual({ patient_name: PACIENTE, category_color: "#800000", category_description: "Revisão" });

    const r = await como(servico, GRAVAR, [ORG, JSON.stringify([item({ category_color: "", category_description: "" })])]);
    expect(r.rows[0]?.n).toBe(1);
    expect(await gravado()).toEqual({ patient_name: PACIENTE, category_color: "", category_description: "" });

    // Volta ao estado dos outros casos.
    await como(servico, GRAVAR, [ORG, JSON.stringify([item()])]);
  });

  it("o mesmo aviso duas vezes não conta como mudança", async () => {
    const r = await como(servico, GRAVAR, [ORG, JSON.stringify([item()])]);
    expect(r.rows[0]?.n).toBe(0);
  });

  it("cor fora do formato hex é recusada pelo banco", async () => {
    await expect(como(servico, GRAVAR, [ORG, JSON.stringify([item({ category_color: "red" })])])).rejects.toThrow();
  });

  it("membro da organização lê o detalhe, com o nome da agenda", async () => {
    const r = await como(usuario(RECEPCAO), DETALHES, [ORG, DONO, ...JANELA]);
    expect(r.rows).toEqual([
      {
        starts_at: new Date(INICIO),
        ends_at: new Date(FIM),
        patient_name: PACIENTE,
        category_color: "#800000",
        category_description: "Revisão",
        professional_name: "Dra. Ficticia · Serra",
      },
    ]);
  });

  it("a vizinha recebe zero, e anon não executa", async () => {
    const r = await como(usuario(DA_VIZINHA), DETALHES, [ORG, DONO, ...JANELA]);
    expect(r.rows).toEqual([]);
    await expect(como({ tipo: "anon" }, DETALHES, [ORG, DONO, ...JANELA])).rejects.toThrow(/permission denied/);
  });

  it("a ocupação que a IA lê segue sem o paciente", async () => {
    const r = await como(usuario(RECEPCAO), EXTERNA, [ORG, DONO, ...JANELA]);
    expect(r.rows).toHaveLength(1);
    expect(Object.keys(r.rows[0] ?? {}).sort()).toEqual(
      ["connection_status", "ends_at", "fonte", "starts_at", "status", "transparency"].sort(),
    );
    expect(JSON.stringify(r.rows)).not.toContain(PACIENTE);
  });

  it("desmarcado some do detalhe", async () => {
    await como(servico, GRAVAR, [ORG, JSON.stringify([item({ status: "cancelled", patient_name: null })])]);
    try {
      const r = await como(usuario(RECEPCAO), DETALHES, [ORG, DONO, ...JANELA]);
      expect(r.rows).toEqual([]);
    } finally {
      await como(servico, GRAVAR, [ORG, JSON.stringify([item()])]);
    }
  });
});
