import { randomUUID } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

import type * as InboundTurn from "@/lib/agent-engine/agent/inbound-turn";
import type * as Providers from "@/lib/agent-engine/edge/llm/providers";
import type * as Queue from "@/lib/agent-engine/queue/queue";
import type * as ObsLogger from "@/lib/agent-engine/obs/logger";

/**
 * O turno COMPLETO cujo envio volta `failed` com `error_code =
 * numero_sem_whatsapp` NÃO relança o job (achado da revisão do porte #5298).
 *
 * Depois do porte, o check-exists que responde "nenhuma grafia tem conta" grava
 * a mensagem como `failed/numero_sem_whatsapp`. Se o turno relança, a fila
 * repete até `max_attempts`: outra rodada de modelo e outra bolha vermelha por
 * tentativa, e um `job_dead` com aviso na Central no fim. A recusa é a mesma em
 * todas as voltas — é desfecho, não falha passageira.
 *
 * Harness igual a `limite-de-envios-por-turno.test.ts`: `createInboundTurnHandler`
 * real, modelo fake, canal fake que grava a mensagem como o handler grava e
 * devolve `failed`. O controle prova que qualquer outra falha continua voltando.
 */

const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://placeholder.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "placeholder-anon";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "placeholder-service";

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`,
  max: 2,
});

const ORG = "dddddddd-5298-4000-8000-000000000001";
const CONTACT = "dddddddd-5298-4000-8000-000000000002";
const SESSION = "dddddddd-5298-4000-8000-000000000003";
const CONV = "dddddddd-5298-4000-8000-000000000004";
const MSG = "dddddddd-5298-4000-8000-000000000005";

type Modules = {
  createInboundTurnHandler: typeof InboundTurn.createInboundTurnHandler;
  queue: typeof Queue;
  createLogger: typeof ObsLogger.createLogger;
  createFakeRegistry: typeof Providers.createFakeRegistry;
};
let m: Modules;

const CHECKPOINT = JSON.stringify({
  commitments: [],
  objections: [],
  next_action: null,
  rolling_summary: "turno de teste",
});
const USO = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

/** Modelo que chama `send_message` uma vez e encerra com o checkpoint. */
function modeloQueMandaUmaVez(rotulo: string) {
  let mandou = false;
  return async () => {
    if (!mandou) {
      mandou = true;
      return {
        content: [
          {
            type: "tool-call" as const,
            toolCallId: "c1",
            toolName: "send_message",
            input: JSON.stringify({ body: `Olá! Posso ajudar com o agendamento? (${rotulo})` }),
          },
        ],
        finishReason: { unified: "tool-calls" as const, raw: undefined },
        usage: USO,
        warnings: [],
      };
    }
    return {
      content: [{ type: "text" as const, text: CHECKPOINT }],
      finishReason: { unified: "stop" as const, raw: undefined },
      usage: USO,
      warnings: [],
    };
  };
}

/** Canal que grava a mensagem `failed` com o código dado, como o handler grava. */
function montaHandler(rotulo: string, errorCode: string) {
  return m.createInboundTurnHandler({
    crmCfg: { supabase: {} as never },
    llmCfg: { anthropicApiKey: "fake" } as never,
    knobs: {
      historyLimit: 10,
      maxContextTokens: 1000,
      notesIndexMaxTokens: 500,
      maxSteps: 6,
      queuedRetryDelayMs: 1000,
      breaker: {
        exactFailureWarn: 2,
        exactFailureBlock: 5,
        sameToolFailureWarn: 3,
        sameToolFailureHalt: 8,
        noProgressWarn: 3,
        noProgressBlock: 5,
      },
    },
    log: m.createLogger(),
    registry: m.createFakeRegistry(modeloQueMandaUmaVez(rotulo) as never),
    channel: () =>
      ({
        channel: "captura",
        send: async (i: { body: string }) => {
          const id = randomUUID();
          await pool.query(
            `insert into messages (id, organization_id, conversation_id, channel_session_id, contact_id,
               type, direction, status, body, sent_via, error_code, error_message)
             values ($1,$2,$3,$4,$5,'text','outbound','failed',$6,'ai',$7,$7)`,
            [id, ORG, CONV, SESSION, CONTACT, i.body, errorCode],
          );
          return { kind: "failed" as const, idempotencyKey: id, messageId: id };
        },
        sessionHealth: async () => ({ healthy: true, status: "WORKING" }),
        capabilities: () => ({ freeform: true, media: true, audio: true }),
        costPerMessage: () => ({ currency: "BRL", cents: 0 }),
      }) as never,
    // Terça, 15h BRT: dentro da janela anti-ban.
    clock: () => new Date("2026-07-28T18:00:00Z"),
    sleep: async () => {},
  });
}

async function rodaTurno(handler: ReturnType<typeof montaHandler>): Promise<Error | null> {
  await pool.query("update job_queue set status = 'done' where status = 'pending'");
  const { job } = await m.queue.enqueueJob(pool, ORG, {
    kind: "inbound_turn",
    leadId: CONTACT,
    payload: {
      conversation_id: CONV,
      contact_id: CONTACT,
      channel_session_id: SESSION,
      inbound_message_id: MSG,
      crm_event_id: randomUUID(),
    },
    maxAttempts: 5,
  });
  const [claimed] = await m.queue.claimJobs(pool, { workerId: "sem-whatsapp", maxConcurrency: 1 });
  expect(claimed?.id).toBe(job.id);
  try {
    await handler(claimed!, pool, { workerId: "sem-whatsapp" });
    await m.queue.completeJob(pool, claimed!.id, "sem-whatsapp");
    return null;
  } catch (err) {
    await m.queue.failJob(pool, claimed!.id, "sem-whatsapp", err);
    return err as Error;
  }
}

beforeAll(async () => {
  m = {
    createInboundTurnHandler: (await import("@/lib/agent-engine/agent/inbound-turn"))
      .createInboundTurnHandler,
    queue: await import("@/lib/agent-engine/queue/queue"),
    createLogger: (await import("@/lib/agent-engine/obs/logger")).createLogger,
    createFakeRegistry: (await import("@/lib/agent-engine/edge/llm/providers")).createFakeRegistry,
  };

  await pool.query(
    `insert into organizations (id, slug, legal_name, display_name)
     values ($1,'numero-sem-whatsapp','Sem WhatsApp','Sem WhatsApp') on conflict (id) do nothing`,
    [ORG],
  );
  await pool.query(
    `insert into contacts (id, organization_id, name, phone_number)
     values ($1,$2,'Lead Fictício','+5511900005298') on conflict (id) do nothing`,
    [CONTACT, ORG],
  );
  await pool.query(
    `insert into channel_sessions (id, organization_id, waha_session_name, status, webhook_secret_encrypted)
     values ($1,$2,'sem-whatsapp-session','WORKING','\\x00'::bytea) on conflict (id) do nothing`,
    [SESSION, ORG],
  );
  await pool.query(
    `insert into conversations (id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1,$2,$3,$4,'ai_handling',false) on conflict (id) do nothing`,
    [CONV, ORG, CONTACT, SESSION],
  );
  await pool.query(
    `insert into messages (id, organization_id, conversation_id, channel_session_id, contact_id,
       type, direction, status, body, sent_via, sent_at)
     values ($1,$2,$3,$4,$5,'text','inbound','delivered','Oi','external_device', now())
     on conflict (id) do nothing`,
    [MSG, ORG, CONV, SESSION, CONTACT],
  );
  await pool.query(
    `with v as (
       insert into playbook_versions (organization_id, layer, content)
       select null, 'platform', E'## Identidade\nAssistente de teste.'
       where not exists (select 1 from playbook_pointers where organization_id is null and layer = 'platform')
       returning id)
     insert into playbook_pointers (organization_id, layer, version_id)
     select null, 'platform', id from v`,
  );
});

describe("turno completo — envio recusado por número sem WhatsApp", () => {
  it("não relança: o job conclui na 1ª tentativa, sem nova rodada de modelo", async () => {
    const erro = await rodaTurno(montaHandler("caso-a", "numero_sem_whatsapp"));
    expect(erro).toBeNull();
    const { rows } = await pool.query<{ status: string; attempts: number }>(
      "select status, attempts from job_queue where organization_id = $1 order by created_at desc limit 1",
      [ORG],
    );
    expect(rows[0]).toEqual({ status: "done", attempts: 1 });
  });

  it("controle: outra falha do canal continua voltando para a fila", async () => {
    const erro = await rodaTurno(montaHandler("caso-b", "waha_error"));
    expect(erro?.message).toMatch(/failed/);
    const { rows } = await pool.query<{ status: string }>(
      "select status from job_queue where organization_id = $1 order by created_at desc limit 1",
      [ORG],
    );
    expect(rows[0]?.status).toBe("pending");
  });
});
