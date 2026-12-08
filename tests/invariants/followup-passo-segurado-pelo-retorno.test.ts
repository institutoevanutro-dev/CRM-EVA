import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

import { createFollowupTurnHandler, type FollowupTurnDeps } from "@/lib/agent-engine/agent/followup-turn";
import { createFakeRegistry } from "@/lib/agent-engine/edge/llm/providers";
import type { Logger } from "@/lib/agent-engine/obs/logger";
import { claimJobs, completeJob, enqueueJob, failJob } from "@/lib/agent-engine/queue/queue";
import { runFollowupTick, type FollowupJobRequest, type TickDeps } from "@/lib/followup/engine";
import { flowGraphSchema } from "@/lib/followup/graph-schema";
import { EVENTO_ACAO_ADIADA } from "@/lib/followup/node-handlers";
import { retornoQueSeguraOPasso } from "@/lib/followup/retorno-segura-o-fluxo";
import { completeTurnForEnrollment, createPgAdminClient } from "@/lib/followup/turn-bridge";

import { isolarFixtureDeFollowup } from "./followup-isolamento";
import { relogioAncoradoNoBanco } from "./followup-relogio";
import { criarOrigemDeFollowup } from "./followup-service-origin";

/**
 * O PASSO ADIADO QUE VOLTA PELO CRON RESPEITA O RETORNO AGENDADO.
 *
 * ## O defeito (quarta revisão de 08/12/2026)
 *
 * O motor aplica "o retorno segura o fluxo" no tick (`held_by_return`). O passo
 * adiado (espera do porteiro, horário fechado) volta por outro caminho: a linha
 * de `cron_jobs` que o turno re-agendou enfileira o job direto, e o turno não
 * perguntava pelo retorno. Passo adiado das 22h30 para as 7h, o contato pede
 * "me chama às 8h": o passo saía às 7h e o retorno às 8h, duas mensagens.
 *
 * ## O que este arquivo prende
 *
 *  1. `retornoQueSeguraOPasso` contra o schema de verdade: as mesmas linhas
 *     que a varredura e o motor contam (retorno vivo, ou saído há menos da
 *     folga, sem erro e sem cancelamento), só no gatilho de silêncio, e nada
 *     quando o job já começou um envio.
 *  2. O caminho de produção: o passo adiado pela janela do fluxo, um retorno
 *     que sai antes da volta, a volta disparada como o cron dispara. O turno
 *     adia para depois do retorno + folga pela ponte de produção, re-agenda a
 *     volta, e nada sai (sem `send_ledger`, sem mensagem, sem modelo).
 */

const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({ connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`, max: 4 });

const HORA = 3_600_000;
/** Gatilho de 60 min: a folga depois do retorno é o piso, 4 h. */
const SILENCIO = { kind: "silence", params: { threshold_minutes: 60 } };
const FOLGA = 4 * HORA;

beforeAll(async () => {
  await isolarFixtureDeFollowup(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("retornoQueSeguraOPasso — contra o baseline", () => {
  const AGORA = new Date("2026-12-10T12:00:00Z");
  const em = (deltaMs: number) => new Date(AGORA.getTime() + deltaMs);

  async function cenario(trigger: unknown) {
    const nome = `segura-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const org = (await pool.query<{ id: string }>(
      `insert into organizations (slug, legal_name, display_name) values ($1, $2, $3) returning id`,
      [nome, nome, nome],
    )).rows[0]!.id;
    const contato = (await pool.query<{ id: string }>(
      `insert into contacts (organization_id, display_name) values ($1, 'Contato Exemplo') returning id`,
      [org],
    )).rows[0]!.id;
    const versao = (await pool.query<{ id: string }>(
      `insert into followup_flow_versions (organization_id, graph) values ($1, $2) returning id`,
      [org, JSON.stringify({ nodes: [], edges: [] })],
    )).rows[0]!.id;
    const ponteiro = (await pool.query<{ id: string }>(
      `insert into followup_flow_pointers (organization_id, name, status, active_version_id, trigger_config)
       values ($1, $2, 'active', $3, $4) returning id`,
      [org, `Fluxo ${nome}`, versao, JSON.stringify(trigger)],
    )).rows[0]!.id;
    const boundary = await criarOrigemDeFollowup(pool, org, contato);
    // Devida só daqui a 30 dias: o tick do outro bloco não a reclama.
    const inscricao = (await pool.query<{ id: string }>(
      `insert into followup_enrollments
         (organization_id, contact_id, pointer_id, version_id, current_node_id, status, next_eval_at, steps_taken, conversation_id, service_boundary)
       values ($1, $2, $3, $4, 'a1', 'active', now() + interval '30 days', 0, $5, $6) returning id`,
      [org, contato, ponteiro, versao, boundary.conversation_id, boundary],
    )).rows[0]!.id;
    return { org, contato, ids: { organizationId: org, enrollmentId: inscricao, jobId: randomUUID() } };
  }

  async function retorno(
    c: { org: string; contato: string },
    r: { quando: Date; enabled: boolean; lastError?: string; cancelado?: boolean; payload?: Record<string, unknown> },
  ): Promise<void> {
    await pool.query(
      `insert into cron_jobs (organization_id, contact_id, kind, job_kind, payload, next_run_at, enabled, last_error, cancelled_at)
       values ($1, $2, 'at', 'followup_turn', $3, $4, $5, $6, case when $7 then now() end)`,
      [c.org, c.contato, r.payload ?? {}, r.quando, r.enabled, r.lastError ?? null, r.cancelado ?? false],
    );
  }

  it("retorno vivo depois de agora: segura até ele + a folga", async () => {
    const c = await cenario(SILENCIO);
    await retorno(c, { quando: em(2 * HORA), enabled: true });
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBe(em(2 * HORA + FOLGA).toISOString());
  });

  it("retorno que saiu há menos da folga: segura até ele + a folga", async () => {
    const c = await cenario(SILENCIO);
    await retorno(c, { quando: em(-1 * HORA), enabled: false });
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBe(em(-1 * HORA + FOLGA).toISOString());
  });

  it("vale o retorno mais tardio", async () => {
    const c = await cenario(SILENCIO);
    await retorno(c, { quando: em(-1 * HORA), enabled: false });
    await retorno(c, { quando: em(3 * HORA), enabled: true });
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBe(em(3 * HORA + FOLGA).toISOString());
  });

  it("não segura: saiu antes da folga, falhou, foi cancelado, ou foi desligado no futuro", async () => {
    const c = await cenario(SILENCIO);
    await retorno(c, { quando: em(-5 * HORA), enabled: false });
    await retorno(c, { quando: em(-1 * HORA), enabled: false, lastError: "falha definitiva" });
    await retorno(c, { quando: em(-1 * HORA), enabled: false, cancelado: true });
    // O cancelamento de emergência (opt-out, handoff) desliga o pendente do futuro sem `cancelled_at`.
    await retorno(c, { quando: em(2 * HORA), enabled: false });
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBeNull();
  });

  it("a volta de um passo de fluxo não é retorno", async () => {
    const c = await cenario(SILENCIO);
    await retorno(c, { quando: em(2 * HORA), enabled: true, payload: { followup_enrollment_id: c.ids.enrollmentId } });
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBeNull();
  });

  it("outro gatilho não segura", async () => {
    const c = await cenario({ kind: "manual" });
    await retorno(c, { quando: em(2 * HORA), enabled: true });
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBeNull();
  });

  it("o job já começou um envio (retentativa depois de queda): não segura", async () => {
    const c = await cenario(SILENCIO);
    await retorno(c, { quando: em(2 * HORA), enabled: true });
    const job = (await pool.query<{ id: string }>(
      `insert into job_queue (organization_id, contact_id, kind, payload, status) values ($1, $2, 'followup_turn', $3, 'done') returning id`,
      [c.org, c.contato, { followup_enrollment_id: c.ids.enrollmentId, node_id: "a1" }],
    )).rows[0]!.id;
    await pool.query(
      `insert into send_ledger (organization_id, contact_id, job_id, seq, body_hash, status) values ($1, $2, $3, 1, 'h', 'requested')`,
      [c.org, c.contato, job],
    );
    expect(await retornoQueSeguraOPasso(pool, { ...c.ids, jobId: job }, AGORA)).toBeNull();
    // Controle: o envio começado por OUTRO job não conta.
    expect(await retornoQueSeguraOPasso(pool, c.ids, AGORA)).toBe(em(2 * HORA + FOLGA).toISOString());
  });

  it("a inscrição de outra organização não responde", async () => {
    const a = await cenario(SILENCIO);
    const b = await cenario(SILENCIO);
    await retorno(a, { quando: em(2 * HORA), enabled: true });
    expect(await retornoQueSeguraOPasso(pool, { ...a.ids, organizationId: b.org }, AGORA)).toBeNull();
  });
});

describe("passo adiado com um retorno antes da volta — caminho de produção", () => {
  const WORKER = "passo-segurado-pelo-retorno";
  const log: Logger = { info: () => undefined, warn: () => undefined, error: () => undefined };

  const hoje = new Date();
  const amanha = (h: number, m = 0) =>
    new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + 1, h, m, 0));
  /** O horário do fluxo é 08h-20h em UTC: às 03h o passo adia para as 08h. */
  const TRES_DA_MANHA = amanha(3);
  const ABERTURA = amanha(8);
  /** O retorno que o agente combinou sai às 07h30, antes da volta do passo. */
  const RETORNO = amanha(7, 30);
  const VOLTA = amanha(8, 5);

  const GRAFO = flowGraphSchema.parse({
    nodes: [
      { id: "t1", type: "trigger", label: "Início", position: { x: 0, y: 0 }, config: {} },
      { id: "a1", type: "action", label: "Texto", position: { x: 0, y: 0 }, config: { mode: "text", body: "Oi! Ainda posso ajudar?" } },
      { id: "e1", type: "end", label: "Fim", position: { x: 0, y: 0 }, config: { outcome: "converted" } },
    ],
    edges: [
      { id: "t1-a1", source: "t1", target: "a1", priority: 0, condition: { type: "always" } },
      { id: "a1-e1", source: "a1", target: "e1", priority: 0, condition: { type: "always" } },
    ],
  });

  let agora = TRES_DA_MANHA;
  let chamadasAoModelo = 0;
  const registry = createFakeRegistry((async () => {
    chamadasAoModelo += 1;
    throw new Error("o modelo não devia ser chamado: o passo é texto fixo e o retorno o segura antes do porteiro");
  }) as never);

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
    clock: () => agora,
    completeFollowupTurn: (p, { organizationId, enrollmentId, nodeId, jobId, jobClaim, result }) =>
      completeTurnForEnrollment(createPgAdminClient(p), organizationId, enrollmentId, nodeId, result, undefined, jobId, jobClaim),
  } satisfies FollowupTurnDeps);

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

  async function rodarOJob(esperado: string): Promise<string> {
    const [job] = await claimJobs(pool, { workerId: WORKER, maxConcurrency: 5, batchSize: 1 });
    expect(job?.id).toBe(esperado);
    try {
      await handler(job!, pool, { workerId: WORKER });
      await completeJob(pool, job!.id, WORKER);
    } catch (err) {
      await failJob(pool, job!.id, WORKER, err);
      throw err;
    }
    return job!.id;
  }

  async function voltaDe(jobId: string) {
    const { rows } = await pool.query<{ id: string; next_run_at: Date; enabled: boolean; payload: Record<string, unknown> }>(
      `select id, next_run_at, enabled, payload from cron_jobs where organization_id = $1 and payload->>'reschedule_of' = $2`,
      [org, jobId],
    );
    return rows;
  }

  let org = "";
  let contato = "";
  let enrollmentId = "";

  beforeAll(async () => {
    org = randomUUID();
    await pool.query(
      `insert into organizations (id, slug, legal_name, display_name, timezone) values ($1, $2, 'Segura Passo', 'Segura Passo', 'UTC')`,
      [org, `segura-passo-${org}`],
    );
    contato = (await pool.query<{ id: string }>(
      `insert into contacts (organization_id, name, phone_number) values ($1, 'Contato Exemplo', '+5511900002031') returning id`,
      [org],
    )).rows[0]!.id;
    const origem = await criarOrigemDeFollowup(pool, org, contato);
    const versao = (await pool.query<{ id: string }>(
      `insert into followup_flow_versions (organization_id, graph) values ($1, $2) returning id`,
      [org, JSON.stringify(GRAFO)],
    )).rows[0]!.id;
    const ponteiro = (await pool.query<{ id: string }>(
      `insert into followup_flow_pointers (organization_id, name, status, active_version_id, trigger_config, send_window)
       values ($1, 'Retomada', 'active', $2, $3, $4) returning id`,
      [
        org,
        versao,
        JSON.stringify(SILENCIO),
        JSON.stringify({ faixas: [{ dias: [0, 1, 2, 3, 4, 5, 6], intervalos: [{ inicio: "08:00", fim: "20:00" }] }] }),
      ],
    )).rows[0]!.id;
    enrollmentId = (await pool.query<{ id: string }>(
      `insert into followup_enrollments
         (organization_id, pointer_id, version_id, contact_id, current_node_id, status, next_eval_at,
          steps_taken, conversation_id, service_boundary)
       values ($1, $2, $3, $4, 't1', 'active', now() - interval '1 second', 0, $5, $6::jsonb)
       returning id`,
      [org, ponteiro, versao, contato, origem.conversation_id, JSON.stringify(origem)],
    )).rows[0]!.id;
  });

  it("⭐ o passo adia para depois do retorno + folga, re-agenda a volta e nada sai", async () => {
    const r1 = await runFollowupTick(tickDeps, { limit: 5 }); // trigger → a1
    expect(r1.failed, "o tick falhou num enrollment — ver last_error").toBe(0);
    await pool.query(`update followup_enrollments set next_eval_at = now() - interval '1 second' where id = $1`, [enrollmentId]);
    const r2 = await runFollowupTick(tickDeps, { limit: 5 }); // a1 enfileira o passo
    expect(r2.failed, "o tick falhou num enrollment — ver last_error").toBe(0);

    const { rows: pend } = await pool.query<{ id: string }>(
      `select id from job_queue where kind = 'followup_turn' and status = 'pending' and payload->>'followup_enrollment_id' = $1`,
      [enrollmentId],
    );
    expect(pend).toHaveLength(1);

    // 1ª ida, às 03h: o horário do fluxo fecha, o passo adia para as 08h.
    const primeiro = await rodarOJob(pend[0]!.id);
    const [volta1] = await voltaDe(primeiro);
    expect(volta1, "o passo não foi adiado pelo horário do fluxo").toBeDefined();
    expect(new Date(volta1!.next_run_at).toISOString()).toBe(ABERTURA.toISOString());

    // O agente combinou um retorno às 07h30, e ele saiu (o disparo desliga a linha e zera o erro).
    await pool.query(
      `insert into cron_jobs (organization_id, contact_id, kind, job_kind, payload, next_run_at, enabled, last_error)
       values ($1, $2, 'at', 'followup_turn', '{}'::jsonb, $3, false, null)`,
      [org, contato, RETORNO],
    );

    // A volta do passo dispara como o cron dispara (`fireOneDue`): enfileira o payload e desliga a linha.
    const { job: segundoJob } = await enqueueJob(pool, org, { kind: "followup_turn", leadId: contato, payload: volta1!.payload });
    await pool.query(`update cron_jobs set enabled = false, attempts = 0, last_error = null where id = $1`, [volta1!.id]);

    // 2ª ida, às 08h05, dentro do horário: o retorno saiu às 07h30, o passo espera até 11h30.
    agora = VOLTA;
    const segundo = await rodarOJob(segundoJob.id);
    const ATE = new Date(RETORNO.getTime() + FOLGA);

    const { rows: ev } = await pool.query<{ payload: Record<string, unknown> }>(
      `select payload from followup_enrollment_events where enrollment_id = $1 and event_type = $2 order by created_at, id`,
      [enrollmentId, EVENTO_ACAO_ADIADA],
    );
    expect(ev.map((e) => e.payload.reason)).toEqual(["fora_da_janela", "retorno"]);
    expect(ev[1]!.payload).toMatchObject({ until: ATE.toISOString() });

    const { rows: insc } = await pool.query<{ status: string; current_node_id: string; next_eval_at: Date }>(
      `select status, current_node_id, next_eval_at from followup_enrollments where id = $1`,
      [enrollmentId],
    );
    expect(insc[0]).toMatchObject({ status: "active", current_node_id: "a1" });
    expect(new Date(insc[0]!.next_eval_at).toISOString()).toBe(ATE.toISOString());

    const volta2 = await voltaDe(segundo);
    expect(volta2, "a volta do passo não foi re-agendada para depois do retorno").toHaveLength(1);
    expect(volta2[0]).toMatchObject({ enabled: true });
    expect(volta2[0]!.payload.followup_enrollment_id).toBe(enrollmentId);
    expect(new Date(volta2[0]!.next_run_at).toISOString()).toBe(ATE.toISOString());

    const { rows: st } = await pool.query<{ status: string }>(`select status from job_queue where id = $1`, [segundo]);
    expect(st[0]!.status).toBe("done");

    // Nada saiu: nenhum envio começado, nenhuma mensagem de saída, modelo intocado.
    const { rows: ledger } = await pool.query(`select 1 from send_ledger where organization_id = $1`, [org]);
    expect(ledger).toHaveLength(0);
    const { rows: saidas } = await pool.query(`select 1 from messages where organization_id = $1 and direction = 'outbound'`, [org]);
    expect(saidas).toHaveLength(0);
    expect(chamadasAoModelo).toBe(0);
  });
});
