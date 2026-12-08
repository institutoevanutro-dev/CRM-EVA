import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

import { createFollowupTurnHandler } from "@/lib/agent-engine/agent/followup-turn";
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
 * O PASSO ESCRITO PELA IA, BARRADO PELO TETO DE ENVIOS DO NÚMERO, FECHA COMO ADIADO.
 *
 * ## O defeito (quarta revisão de 08/12/2026, irmão do 810c1c2c1b)
 *
 * O teto de aquecimento ou o diário vetava todo `send_message` do turno, e o
 * turno re-agendava O MESMO job (`rescheduleJob`), que solta a trava. O passo
 * não fechava como adiado, e o dead-man lia a espera como worker morto: às 14h
 * o teto adiava para as 7h, e a inscrição morria antes disso.
 *
 * ## O que este arquivo prende
 *
 * Com `reagendaQuemChama`, o turno só lança o erro com o instante e o motivo
 * (`warmup_cap`); o passo re-agenda a volta com o job preso e fecha pela ponte
 * de produção: `action_deferred` com o motivo e a próxima abertura,
 * `next_eval_at` nela, a volta em `cron_jobs` e o job concluído. Nada sai.
 *
 * O modelo é dublê e CHAMA `send_message` (o veto vem da cadeia de envio, não
 * de um atalho). O número está no dia 0 com teto 0; o relógio é 12:00 UTC de
 * amanhã, dentro da janela 7h-22h em UTC, jitter zero: a próxima abertura é
 * 07:00 de depois de amanhã.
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

const WORKER = "ia-teto-do-numero";
const log: Logger = { info: () => undefined, warn: () => undefined, error: () => undefined };

const hoje = new Date();
const MEIO_DIA = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + 1, 12, 0, 0));
const PROXIMA_ABERTURA = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + 2, 7, 0, 0));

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

const USO = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const CHECKPOINT = JSON.stringify({ commitments: [], objections: [], next_action: null, rolling_summary: "turno de teste" });

let chamadasAoModelo = 0;
/** Tenta mandar uma mensagem na primeira chamada e encerra com o checkpoint na seguinte. */
const registry = createFakeRegistry((async () => {
  chamadasAoModelo += 1;
  if (chamadasAoModelo === 1) {
    return {
      content: [{ type: "tool-call" as const, toolCallId: "c1", toolName: "send_message", input: JSON.stringify({ body: "Oi! Ainda posso ajudar?" }) }],
      finishReason: { unified: "tool-calls" as const, raw: undefined },
      usage: USO,
      warnings: [],
    };
  }
  return { content: [{ type: "text" as const, text: CHECKPOINT }], finishReason: { unified: "stop" as const, raw: undefined }, usage: USO, warnings: [] };
}) as never);

const enviados: unknown[] = [];
const handler = createFollowupTurnHandler({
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
  channel: () =>
    ({
      channel: "captura",
      send: async (i: unknown) => {
        enviados.push(i);
        return { kind: "sent" as const, idempotencyKey: `k${enviados.length}`, messageId: `m${enviados.length}` };
      },
      sessionHealth: async () => ({ healthy: true, status: "WORKING" }),
      capabilities: () => ({ freeform: true, media: true, audio: true }),
      costPerMessage: () => ({ currency: "BRL", cents: 0 }),
    }) as never,
  clock: () => MEIO_DIA,
  sleep: async () => {},
  completeFollowupTurn: (p, { organizationId, enrollmentId, nodeId, jobId, jobClaim, result }) =>
    completeTurnForEnrollment(createPgAdminClient(p), organizationId, enrollmentId, nodeId, result, undefined, jobId, jobClaim),
});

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
    `insert into organizations (id, slug, legal_name, display_name) values ($1, $2, 'IA Teto', 'IA Teto')`,
    [org, `ia-teto-${org}`],
  );
  const { rows: ct } = await pool.query<{ id: string }>(
    `insert into contacts (organization_id, name, phone_number) values ($1, 'Contato Exemplo', '+5511900002032') returning id`,
    [org],
  );
  const contato = ct[0]!.id;
  const origem = await criarOrigemDeFollowup(pool, org, contato);
  const { rows: cv } = await pool.query<{ channel_session_id: string }>(
    `select channel_session_id from conversations where id = $1`,
    [origem.conversation_id],
  );
  // O número no dia 0 de aquecimento com teto 0: todo disparo de hoje é barrado.
  await pool.query(
    `insert into channel_knobs (organization_id, channel_session_id, window_start_hour, window_end_hour, timezone, jitter_max_ms, allow_sunday, warmup_daily_caps)
     values ($1, $2, 7, 22, 'UTC', 0, true, '[{"minAgeDays":0,"cap":0}]'::jsonb)`,
    [org, cv[0]!.channel_session_id],
  );
  // O playbook da plataforma que o turno lê (idempotente: outro arquivo pode já ter criado).
  await pool.query(
    `with v as (
       insert into playbook_versions (organization_id, layer, content)
       select null, 'platform', E'## Identidade\nAssistente de teste.'
       where not exists (select 1 from playbook_pointers where organization_id is null and layer = 'platform')
       returning id)
     insert into playbook_pointers (organization_id, layer, version_id)
     select null, 'platform', id from v`,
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

describe("passo de IA com o teto de envios do número batido", () => {
  it("⭐ fecha como adiado pela ponte de produção, com o motivo do teto, a volta re-agendada e nada enviado", async () => {
    await tick(); // trigger → a1
    await pool.query(`update followup_enrollments set next_eval_at = now() - interval '1 second' where id = $1`, [enrollmentId]);
    await tick(); // a1 enfileira o passo

    const { rows: pend } = await pool.query<{ id: string }>(
      `select id from job_queue where kind = 'followup_turn' and status = 'pending' and payload->>'followup_enrollment_id' = $1`,
      [enrollmentId],
    );
    expect(pend).toHaveLength(1);

    const [job] = await claimJobs(pool, { workerId: WORKER, maxConcurrency: 5, batchSize: 1 });
    expect(job?.id).toBe(pend[0]!.id);
    try {
      await handler(job!, pool, { workerId: WORKER });
      await completeJob(pool, job!.id, WORKER);
    } catch (err) {
      await failJob(pool, job!.id, WORKER, err);
      throw err;
    }
    expect(chamadasAoModelo, "o turno não chegou ao modelo: o veto não veio da cadeia de envio").toBeGreaterThan(0);
    expect(enviados).toHaveLength(0);

    const { rows: ev } = await pool.query<{ payload: Record<string, unknown> }>(
      `select payload from followup_enrollment_events where enrollment_id = $1 and event_type = $2`,
      [enrollmentId, EVENTO_ACAO_ADIADA],
    );
    expect(ev, "o passo não fechou como adiado").toHaveLength(1);
    expect(ev[0]!.payload).toMatchObject({ until: PROXIMA_ABERTURA.toISOString(), reason: "warmup_cap" });

    const { rows: insc } = await pool.query<{ status: string; current_node_id: string; next_eval_at: Date }>(
      `select status, current_node_id, next_eval_at from followup_enrollments where id = $1`,
      [enrollmentId],
    );
    expect(insc[0]).toMatchObject({ status: "active", current_node_id: "a1" });
    expect(new Date(insc[0]!.next_eval_at).toISOString()).toBe(PROXIMA_ABERTURA.toISOString());

    const { rows: volta } = await pool.query<{ next_run_at: Date; enabled: boolean; enr: string }>(
      `select next_run_at, enabled, payload->>'followup_enrollment_id' as enr from cron_jobs
        where organization_id = $1 and payload->>'reschedule_of' = $2`,
      [org, job!.id],
    );
    expect(volta, "a volta do passo não foi re-agendada").toHaveLength(1);
    expect(volta[0]).toMatchObject({ enabled: true, enr: enrollmentId });
    expect(new Date(volta[0]!.next_run_at).toISOString()).toBe(PROXIMA_ABERTURA.toISOString());

    const { rows: st } = await pool.query<{ status: string }>(`select status from job_queue where id = $1`, [job!.id]);
    expect(st[0]!.status).toBe("done");

    const { rows: saidas } = await pool.query(`select 1 from messages where organization_id = $1 and direction = 'outbound'`, [org]);
    expect(saidas).toHaveLength(0);
  });
});
