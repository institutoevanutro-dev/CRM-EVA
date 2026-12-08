import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

import { createFollowupTurnHandler, type FollowupTurnDeps } from "@/lib/agent-engine/agent/followup-turn";
import { createFakeRegistry } from "@/lib/agent-engine/edge/llm/providers";
import type { Logger } from "@/lib/agent-engine/obs/logger";
import { claimJobs, completeJob, failJob } from "@/lib/agent-engine/queue/queue";
import { runFollowupTick, type FollowupJobRequest, type TickDeps } from "@/lib/followup/engine";
import { flowGraphSchema } from "@/lib/followup/graph-schema";
import { EVENTO_ACAO_ADIADA } from "@/lib/followup/node-handlers";
import { completeTurnForEnrollment, createPgAdminClient } from "@/lib/followup/turn-bridge";

import { isolarFixtureDeFollowup } from "./followup-isolamento";
import { relogioAncoradoNoBanco } from "./followup-relogio";
import { criarOrigemDeFollowup } from "./followup-service-origin";

/**
 * O PASSO ESCRITO PELA IA, BARRADO PELA JANELA DO CANAL, FECHA COMO ADIADO.
 *
 * ## O defeito (revisão de 08/12/2026)
 *
 * O turno do agente encontrava a janela anti-ban do número fechada e
 * re-agendava O MESMO job (`rescheduleJob`), que solta a trava. O passo depois
 * tentava fechar como adiado, e a ponte (`fn_followup_claim_current`) recusava:
 * o job já não era o vigente. Nenhum `action_deferred` era gravado, e o
 * dead-man lia a espera como worker morto. O teste unitário não via isso,
 * porque a ponte era um dublê.
 *
 * ## O que este arquivo prende
 *
 * Com `reagendaQuemChama`, o turno só lança o erro com a abertura; o passo
 * re-agenda a volta com o job ainda preso (`rescheduleReentry`) e fecha pela
 * ponte de produção: `action_deferred` com a abertura, `next_eval_at` nela, a
 * volta em `cron_jobs` e o job concluído.
 *
 * Caminho de produção contra o Postgres do baseline: tick do motor, `job_queue`
 * com o INSERT das rotas de cron, `claimJobs`, o handler real com a ponte
 * ligada. O modelo é dublê e não chega a ser chamado (a janela barra antes). O
 * relógio do turno é fixo às 03:00 UTC de amanhã, com a janela do número 7h-22h
 * em UTC e jitter zero: a abertura é 07:00 exato.
 */

const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`,
  max: 4,
});

const WORKER = "ia-janela-do-canal";
const log: Logger = { info: () => undefined, warn: () => undefined, error: () => undefined };

const hoje = new Date();
const TRES_DA_MANHA = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + 1, 3, 0, 0));
const ABERTURA = new Date(TRES_DA_MANHA.getTime() + 4 * 60 * 60 * 1000);

const GRAFO = flowGraphSchema.parse({
  nodes: [
    { id: "t1", type: "trigger", label: "Início", position: { x: 0, y: 0 }, config: {} },
    { id: "a1", type: "action", label: "IA", position: { x: 0, y: 0 }, config: { mode: "ai_message", prompt_hint: "retome a conversa" } },
    { id: "e1", type: "end", label: "Fim", position: { x: 0, y: 0 }, config: { outcome: "converted" } },
  ],
  edges: [
    { id: "t1-a1", source: "t1", target: "a1", priority: 0, condition: { type: "always" } },
    { id: "a1-e1", source: "a1", target: "e1", priority: 0, condition: { type: "always" } },
  ],
});

let chamadasAoModelo = 0;
const registry = createFakeRegistry((async () => {
  chamadasAoModelo += 1;
  throw new Error("o modelo não devia ser chamado com a janela fechada");
}) as never);

const turnDeps: FollowupTurnDeps = {
  crmCfg: { supabase: {} as never } as never,
  llmCfg: { anthropicApiKey: "fake" } as never,
  knobs: {
    historyLimit: 20,
    maxContextTokens: 4000,
    notesIndexMaxTokens: 500,
    maxSteps: 12,
    queuedRetryDelayMs: 1000,
    breaker: {
      exactFailureWarn: 2,
      exactFailureBlock: 5,
      sameToolFailureWarn: 3,
      sameToolFailureHalt: 8,
      noProgressWarn: 3,
      noProgressBlock: 5,
    },
    followupAi: { model: "claude-sonnet-4-6" },
  },
  log,
  registry,
  clock: () => TRES_DA_MANHA,
  completeFollowupTurn: (p, { organizationId, enrollmentId, nodeId, jobId, jobClaim, result }) =>
    completeTurnForEnrollment(createPgAdminClient(p), organizationId, enrollmentId, nodeId, result, undefined, jobId, jobClaim),
};
const handler = createFollowupTurnHandler(turnDeps);

async function enfileirarComoProducao(job: FollowupJobRequest): Promise<void> {
  await pool.query(
    `insert into job_queue (organization_id, contact_id, kind, payload) values ($1, $2, 'followup_turn', $3)`,
    [job.organization_id, job.contact_id, job.payload],
  );
}

const tickDeps: TickDeps = {
  db: createPgAdminClient(pool),
  clock: relogioAncoradoNoBanco(),
  enqueueJob: enfileirarComoProducao,
};

async function tick(): Promise<void> {
  const r = await runFollowupTick(tickDeps, { limit: 5 });
  expect(r.failed, "o tick falhou num enrollment — ver last_error").toBe(0);
}

let org = "";
let enrollmentId = "";

beforeAll(async () => {
  await isolarFixtureDeFollowup(pool);
  org = randomUUID();
  await pool.query(
    `insert into organizations (id, slug, legal_name, display_name) values ($1, $2, 'IA Janela', 'IA Janela')`,
    [org, `ia-janela-${org}`],
  );
  const { rows: ct } = await pool.query<{ id: string }>(
    `insert into contacts (organization_id, name, phone_number) values ($1, 'Lead', '+5511900002026') returning id`,
    [org],
  );
  const contato = ct[0]!.id;
  const origem = await criarOrigemDeFollowup(pool, org, contato);
  const { rows: cv } = await pool.query<{ channel_session_id: string }>(
    `select channel_session_id from conversations where id = $1`,
    [origem.conversation_id],
  );
  // A janela do número: 7h-22h em UTC, sem jitter (a abertura sai exata).
  await pool.query(
    `insert into channel_knobs (organization_id, channel_session_id, window_start_hour, window_end_hour, timezone, jitter_max_ms, allow_sunday)
     values ($1, $2, 7, 22, 'UTC', 0, true)`,
    [org, cv[0]!.channel_session_id],
  );
  const { rows: ver } = await pool.query<{ id: string }>(
    `insert into followup_flow_versions (organization_id, graph) values ($1, $2) returning id`,
    [org, JSON.stringify(GRAFO)],
  );
  const { rows: ptr } = await pool.query<{ id: string }>(
    `insert into followup_flow_pointers (organization_id, name, status, active_version_id, trigger_config)
     values ($1, 'Retomada pela IA', 'active', $2, '{"kind":"manual"}'::jsonb) returning id`,
    [org, ver[0]!.id],
  );
  const { rows: en } = await pool.query<{ id: string }>(
    `insert into followup_enrollments
       (organization_id, pointer_id, version_id, contact_id, current_node_id, status, next_eval_at,
        steps_taken, conversation_id, service_boundary)
     values ($1, $2, $3, $4, 't1', 'active', now() - interval '1 second', 0, $5, $6::jsonb)
     returning id`,
    [org, ptr[0]!.id, ver[0]!.id, contato, origem.conversation_id, JSON.stringify(origem)],
  );
  enrollmentId = en[0]!.id;
});

afterAll(async () => {
  await pool.end();
});

describe("passo de IA com a janela do canal fechada", () => {
  it("⭐ fecha como adiado pela ponte de produção, com a volta re-agendada e o job concluído", async () => {
    await tick(); // trigger → a1
    await pool.query(`update followup_enrollments set next_eval_at = now() - interval '1 second' where id = $1`, [enrollmentId]);
    await tick(); // a1 enfileira o passo

    const { rows: pend } = await pool.query<{ id: string; payload: Record<string, unknown> }>(
      `select id, payload from job_queue where kind = 'followup_turn' and status = 'pending' and payload->>'followup_enrollment_id' = $1`,
      [enrollmentId],
    );
    expect(pend).toHaveLength(1);
    expect(pend[0]!.payload).toMatchObject({ node_id: "a1", purpose: "send_message", prompt_hint: "retome a conversa" });

    const [job] = await claimJobs(pool, { workerId: WORKER, maxConcurrency: 5, batchSize: 1 });
    expect(job?.id).toBe(pend[0]!.id);
    try {
      await handler(job!, pool, { workerId: WORKER });
      await completeJob(pool, job!.id, WORKER);
    } catch (err) {
      await failJob(pool, job!.id, WORKER, err);
      throw err;
    }
    expect(chamadasAoModelo).toBe(0);

    const { rows: ev } = await pool.query<{ event_type: string; payload: Record<string, unknown> }>(
      `select event_type, payload from followup_enrollment_events where enrollment_id = $1 and event_type = $2`,
      [enrollmentId, EVENTO_ACAO_ADIADA],
    );
    expect(ev, "o passo não fechou como adiado").toHaveLength(1);
    expect(ev[0]!.payload).toMatchObject({ until: ABERTURA.toISOString(), reason: "fora_da_janela" });

    const { rows: insc } = await pool.query<{ status: string; current_node_id: string; next_eval_at: Date }>(
      `select status, current_node_id, next_eval_at from followup_enrollments where id = $1`,
      [enrollmentId],
    );
    expect(insc[0]).toMatchObject({ status: "active", current_node_id: "a1" });
    expect(new Date(insc[0]!.next_eval_at).toISOString()).toBe(ABERTURA.toISOString());

    const { rows: volta } = await pool.query<{ next_run_at: Date; enabled: boolean; enr: string }>(
      `select next_run_at, enabled, payload->>'followup_enrollment_id' as enr from cron_jobs
        where organization_id = $1 and payload->>'reschedule_of' = $2`,
      [org, job!.id],
    );
    expect(volta, "a volta do passo não foi re-agendada").toHaveLength(1);
    expect(volta[0]).toMatchObject({ enabled: true, enr: enrollmentId });
    expect(new Date(volta[0]!.next_run_at).toISOString()).toBe(ABERTURA.toISOString());

    const { rows: st } = await pool.query<{ status: string }>(`select status from job_queue where id = $1`, [job!.id]);
    expect(st[0]!.status).toBe("done");
  });
});
