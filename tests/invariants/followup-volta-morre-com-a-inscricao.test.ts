import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { GOV_MANAGER, GOV_ORG, lastLine, seedGov, sql, writeCountAs } from "./gov-helpers";

/**
 * A VOLTA DO PASSO MORRE COM A INSCRIÇÃO (migration 0459).
 *
 * O passo adiado volta por uma linha de `cron_jobs` com
 * `payload.followup_enrollment_id`. Com a inscrição encerrada, a linha seguia
 * ligada até o `next_run_at` e era lida como "envio a caminho": a reativação
 * aprovada não agendava, e o Radar mostrava o contato "em voo".
 *
 * Contra o baseline instalado:
 *  - cancelar pela sessão do gestor (o caminho da rota de cancelar) desliga a
 *    volta da inscrição, com `cancelled_at` e o motivo, e só ela: o retorno do
 *    agente e a volta de outra inscrição ficam;
 *  - concluir e morrer (o motor, sem sessão) também desligam, e o cancelamento
 *    feito por outro gatilho (a reserva da inscrição foi excluída) também;
 *  - pausar não desliga: a inscrição continua viva;
 *  - a cura do apêndice desliga a volta que já tinha ficado ligada antes do
 *    gatilho existir, e reaplicar o bloco não quebra nem repete efeito.
 */

const P = "cccccccc-0459-4000-8000-";
const VERSAO = `${P}000000000001`;
const FLUXO = `${P}000000000002`;
const contato = (n: number) => `${P}0000000000c${n}`;
const inscricao = (n: number) => `${P}0000000000e${n}`;
const volta = (n: number) => `${P}0000000000a${n}`;
const retorno = (n: number) => `${P}0000000000b${n}`;
const RESERVA = `${P}000000000003`;

const MOTIVO = "Inscrição do follow-up encerrada";

/** Uma inscrição pausada (sem relógio: nenhum tick de outro arquivo a reclama), com a volta do passo e um retorno do agente. */
function cenario(n: number): void {
  sql(`
    delete from public.cron_jobs where id in ('${volta(n)}', '${retorno(n)}');
    delete from public.followup_enrollments where id = '${inscricao(n)}';
    insert into public.followup_enrollments (id, organization_id, pointer_id, version_id, contact_id, current_node_id, status)
      values ('${inscricao(n)}', '${GOV_ORG}', '${FLUXO}', '${VERSAO}', '${contato(n)}', 'a1', 'paused_handoff');
    insert into public.cron_jobs (id, organization_id, contact_id, kind, job_kind, payload, next_run_at, enabled) values
      ('${volta(n)}', '${GOV_ORG}', '${contato(n)}', 'at', 'followup_turn',
       '{"followup_enrollment_id":"${inscricao(n)}","node_id":"a1","reschedule_of":"${P}000000000099"}'::jsonb,
       now() + interval '2 days', true),
      ('${retorno(n)}', '${GOV_ORG}', '${contato(n)}', 'at', 'followup_turn',
       '{"reason":"ficou de retornar"}'::jsonb, now() + interval '1 day', true);
  `);
}

function estado(cronId: string): { ligada: boolean; cancelada: boolean; motivo: string } {
  const [ligada, cancelada, motivo] = lastLine(
    sql(`select enabled::text || '|' || (cancelled_at is not null)::text || '|' || coalesce(cancel_reason, '') from public.cron_jobs where id = '${cronId}';`),
  ).split("|");
  return { ligada: ligada === "true", cancelada: cancelada === "true", motivo: motivo ?? "" };
}

const encerrar = (n: number, status: string) =>
  `update public.followup_enrollments
      set status = '${status}', cancel_reason = 'Cancelado pela equipe', completed_at = now(), next_eval_at = null, updated_at = now()
    where id = '${inscricao(n)}'`;

beforeAll(() => {
  seedGov();
  sql(`
    insert into public.contacts (id, organization_id, display_name) values
      ${[1, 2, 3, 4, 5, 6, 7].map((n) => `('${contato(n)}', '${GOV_ORG}', 'Contato Exemplo ${n}')`).join(",\n      ")}
      on conflict (id) do nothing;
    insert into public.followup_flow_versions (id, organization_id, graph) values ('${VERSAO}', '${GOV_ORG}', '{}'::jsonb)
      on conflict (id) do nothing;
    insert into public.followup_flow_pointers (id, organization_id, name, status, active_version_id)
      values ('${FLUXO}', '${GOV_ORG}', 'volta-0459 fluxo', 'active', '${VERSAO}')
      on conflict (id) do nothing;
  `);
});

describe("a volta do passo morre com a inscrição", () => {
  it("⭐ cancelada pela sessão do gestor: desliga a volta dela, com o motivo, e só ela", async () => {
    cenario(1);
    cenario(2);

    expect(writeCountAs(GOV_MANAGER, encerrar(1, "cancelled"))).toBe(1);

    expect(estado(volta(1))).toEqual({ ligada: false, cancelada: true, motivo: MOTIVO });
    // O retorno do agente é do contato, não da inscrição: fica.
    expect(estado(retorno(1)).ligada).toBe(true);
    // A volta de outra inscrição fica.
    expect(estado(volta(2)).ligada).toBe(true);
  });

  it.each([
    ["completed", 3],
    ["dead", 4],
  ])("%s pelo motor (sem sessão) também desliga a volta", (status, n) => {
    cenario(n);
    sql(`${encerrar(n, status)};`);
    expect(estado(volta(n))).toEqual({ ligada: false, cancelada: true, motivo: MOTIVO });
  });

  it("cancelada por outro gatilho (a reserva da inscrição foi excluída): também desliga", () => {
    cenario(7);
    sql(`
      delete from public.calendar_appointments where id = '${RESERVA}';
      insert into public.calendar_appointments (id, organization_id, contact_id, title, starts_at, ends_at, time_zone, status)
        values ('${RESERVA}', '${GOV_ORG}', '${contato(7)}', 'Consulta exemplo', now() + interval '3 days',
                now() + interval '3 days 30 minutes', 'America/Sao_Paulo', 'confirmed');
      update public.followup_enrollments set appointment_id = '${RESERVA}' where id = '${inscricao(7)}';
    `);
    // A FK `on delete set null` zera a reserva e o BEFORE `followup_reserva_desvinculada` cancela a
    // inscrição sem `status` no SET: um gatilho `after update of status` não dispararia.
    sql(`delete from public.calendar_appointments where id = '${RESERVA}';`);
    expect(lastLine(sql(`select status from public.followup_enrollments where id = '${inscricao(7)}';`))).toBe("cancelled");
    expect(estado(volta(7))).toEqual({ ligada: false, cancelada: true, motivo: MOTIVO });
  });

  it("pausar não desliga: a inscrição continua viva", () => {
    cenario(5);
    sql(`update public.followup_enrollments set status = 'paused_manual', updated_at = now() where id = '${inscricao(5)}';`);
    expect(estado(volta(5))).toEqual({ ligada: true, cancelada: false, motivo: "" });
  });

  it("a cura do apêndice desliga a volta que já tinha ficado ligada, e reaplicar o bloco não repete efeito", () => {
    cenario(6);
    // Encerrada ANTES do gatilho existir: o estado de quem atualiza um banco antigo.
    sql(`
      alter table public.followup_enrollments disable trigger trg_followup_volta_morre_com_a_inscricao;
      ${encerrar(6, "cancelled")};
      alter table public.followup_enrollments enable trigger trg_followup_volta_morre_com_a_inscricao;
    `);
    expect(estado(volta(6)).ligada, "o cenário não reproduziu a volta órfã").toBe(true);

    const baseline = readFileSync(join(process.cwd(), "supabase", "baseline.sql"), "utf8");
    const bloco = /-- ---- a volta do passo morre com a inscrição \(migration 0459\) ----\n([\s\S]*?)-- ---- fim: a volta do passo morre com a inscrição \(migration 0459\) ----/.exec(baseline)?.[1];
    expect(bloco, "o bloco da 0459 sumiu do apêndice do baseline").toBeTruthy();

    sql(bloco!);
    expect(estado(volta(6))).toEqual({ ligada: false, cancelada: true, motivo: MOTIVO });
    const quando = lastLine(sql(`select cancelled_at::text from public.cron_jobs where id = '${volta(6)}';`));

    sql(bloco!);
    expect(lastLine(sql(`select cancelled_at::text from public.cron_jobs where id = '${volta(6)}';`))).toBe(quando);
    // O gatilho continua de pé depois de reaplicado.
    expect(
      lastLine(sql(`select count(*) from pg_trigger where tgname = 'trg_followup_volta_morre_com_a_inscricao' and not tgisinternal;`)),
    ).toBe("1");
  });

  it("ninguém executa a função do gatilho pela REST", () => {
    const linha = lastLine(
      sql(`select has_function_privilege('anon', 'public.fn_followup_volta_morre_com_a_inscricao()', 'EXECUTE')::text
                  || '|' || has_function_privilege('authenticated', 'public.fn_followup_volta_morre_com_a_inscricao()', 'EXECUTE')::text;`),
    );
    expect(linha).toBe("false|false");
  });
});
