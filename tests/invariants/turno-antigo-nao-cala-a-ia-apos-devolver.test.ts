/**
 * O TURNO ANTIGO NÃO CALA A IA DEPOIS DO «DEVOLVER AO AUTOMÁTICO».
 *
 * Portado do original (DeskcommCRM, PR #6114 de webtecnica; issue #5925 c).
 *
 * Um turno `inbound_turn` está `running` e uma pessoa clica «Devolver ao
 * automático». O turno antigo termina chamando a passagem, que grava
 * `contacts.force_human = true` e `conversations.bot_silenced_until =
 * 'infinity'` por cima da devolução: a IA volta a ficar calada sem ninguém ter
 * pedido. O `Assumir` já barrava o turno (`trg_interromper_turnos_ao_assumir`);
 * a devolução não gera evento de atribuição nem mexe em `service_revision`.
 *
 * A régua: toda devolução grava `conversations.metadata.ia_retomada.em`
 * (`lib/escalacao/retomada.ts`). Se a marca é POSTERIOR ao claim do job, a
 * guarda recusa (`service_boundary_stale`). Controles: devolução ANTERIOR ao
 * claim, conversa nunca devolvida e `em` fora do ISO não revogam.
 *
 * Roda no Postgres descartável de `scripts/test-db.sh` (`pnpm test:db`), com o
 * `baseline.sql` inteiro: quem recusa é a guarda REAL, no SQL REAL.
 */
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { guardServiceEffect, requireCurrentAutonomousTurn, withServiceJob } from "@/lib/atendimento/fronteira-server";
import type { JobRow } from "@/lib/agent-engine/queue/queue";
import { sql } from "./psql-transporte";

const ORG = "59250001-0000-4000-8000-000000000001";
const CONTACT = "59250001-0000-4000-8000-000000000002";
const SESSION = "59250001-0000-4000-8000-000000000003";
const CONVERSATION = "59250001-0000-4000-8000-000000000004";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 3,
});
afterAll(() => pool.end());

/** O job do turno, com o texto original da aquisição (µs preservados). */
async function turnoAtual(): Promise<JobRow> {
  return (
    await pool.query<JobRow>(
      "select *, locked_at::text as claim_acquired_at from job_queue where organization_id=$1 and status='running' order by created_at limit 1",
      [ORG],
    )
  ).rows[0]!;
}

/** O turno já em `running`, com a fronteira inteira da conversa (como o turno real). */
function seedTurno() {
  sql(`insert into public.job_queue (organization_id, contact_id, kind, status, payload, locked_by, locked_at)
    select '${ORG}', '${CONTACT}', 'inbound_turn', 'running',
      jsonb_build_object('service_boundary', jsonb_build_object(
        'organization_id', '${ORG}', 'contact_id', '${CONTACT}', 'conversation_id', '${CONVERSATION}',
        'service_revision', coalesce(c.service_revision, 0), 'demanda_id', null, 'demanda_revision', null)),
      'worker-turno-5925', clock_timestamp()
    from public.conversations c where c.id = '${CONVERSATION}';`);
}

/**
 * A escrita que a devolução faz na conversa: limpa o silêncio, devolve o comando
 * à IA e grava a marca — `depois` = 1 s após o claim; `antes` = 1 min antes.
 */
function devolverAoAutomatico(quando: "antes" | "depois") {
  const deslocamento = quando === "depois" ? "interval '1 second'" : "interval '-1 minute'";
  sql(`update public.conversations c
    set bot_silenced_until = null,
        last_handoff_at = null,
        last_handoff_reason = null,
        assignee_kind = 'ai',
        status = 'ai_handling',
        metadata = coalesce(c.metadata, '{}'::jsonb) || jsonb_build_object(
          'ia_retomada', jsonb_build_object(
            'em', to_char(((select j.locked_at from public.job_queue j
                             where j.organization_id = '${ORG}' and j.status = 'running'
                             order by j.created_at limit 1) + ${deslocamento}) at time zone 'UTC',
                          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
            'por', 'pessoa'))
    where c.organization_id = '${ORG}' and c.id = '${CONVERSATION}';`);
}

function danoQueOTurnoAntigoFaria() {
  return {
    silencio: sql(`select coalesce(bot_silenced_until::text, 'nulo') from public.conversations
      where organization_id = '${ORG}' and id = '${CONVERSATION}';`),
    forceHuman: sql(`select force_human::text from public.contacts
      where organization_id = '${ORG}' and id = '${CONTACT}';`),
  };
}

/** As duas escritas da passagem, cada uma atrás da guarda REAL do turno. */
async function passagemDoTurnoAntigo() {
  await guardServiceEffect();
  await pool.query("update public.contacts set force_human = true where organization_id = $1 and id = $2", [
    ORG,
    CONTACT,
  ]);
  await pool.query(
    "update public.conversations set bot_silenced_until = 'infinity' where organization_id = $1 and id = $2",
    [ORG, CONVERSATION],
  );
}

beforeAll(() => {
  sql(`insert into public.organizations (id,slug,legal_name,display_name)
      values ('${ORG}','turno-5925','Turno','Turno') on conflict do nothing;
    insert into public.contacts (id,organization_id,display_name)
      values ('${CONTACT}','${ORG}','Cliente fictício') on conflict do nothing;
    insert into public.channel_sessions (id,organization_id,waha_session_name,webhook_secret_encrypted)
      values ('${SESSION}','${ORG}','turno-5925','\\x00'::bytea) on conflict do nothing;
    insert into public.conversations (id,organization_id,contact_id,channel_session_id,status)
      values ('${CONVERSATION}','${ORG}','${CONTACT}','${SESSION}','pending')
      on conflict do nothing;`);
});

beforeEach(() => {
  sql(`delete from public.job_queue where organization_id='${ORG}';
    update public.contacts set force_human=false where organization_id='${ORG}' and id='${CONTACT}';
    update public.conversations set status='pending', assigned_to_user_id=null, assignee_kind=null,
      bot_silenced_until=null, last_handoff_at=null, last_handoff_reason=null, metadata='{}'::jsonb
      where organization_id='${ORG}' and id='${CONVERSATION}';`);
});

describe("«Devolver ao automático» tira a vez do turno antigo", () => {
  it("devolução POSTERIOR ao claim: a passagem do turno antigo é recusada e a IA não é calada", async () => {
    seedTurno();
    const job = await turnoAtual();

    await withServiceJob(pool, job, async () => {
      devolverAoAutomatico("depois");
      await expect(passagemDoTurnoAntigo()).rejects.toThrow("service_boundary_stale");
    });

    expect(danoQueOTurnoAntigoFaria()).toEqual({ silencio: "nulo", forceHuman: "false" });
    expect(
      sql(`select metadata->'ia_retomada'->>'por' from public.conversations where id = '${CONVERSATION}';`),
    ).toBe("pessoa");
  });

  it("devolução ANTERIOR ao claim: o turno nasceu depois dela e segue autorizado", async () => {
    seedTurno();
    devolverAoAutomatico("antes");
    const job = await turnoAtual();

    await expect(requireCurrentAutonomousTurn(pool, job)).resolves.toBeUndefined();
    await withServiceJob(pool, job, async () => {
      await expect(guardServiceEffect()).resolves.toBeUndefined();
    });
  });

  it("conversa nunca devolvida: a guarda não muda de comportamento", async () => {
    seedTurno();
    const job = await turnoAtual();
    await expect(requireCurrentAutonomousTurn(pool, job)).resolves.toBeUndefined();
  });

  it("marca com `em` fora do ISO: a leitura não derruba o turno por causa do jsonb livre", async () => {
    seedTurno();
    sql(`update public.conversations set metadata = jsonb_build_object(
      'ia_retomada', jsonb_build_object('em', 'ontem à tarde', 'por', 'pessoa'))
      where id = '${CONVERSATION}';`);
    const job = await turnoAtual();
    await expect(requireCurrentAutonomousTurn(pool, job)).resolves.toBeUndefined();
  });
});
