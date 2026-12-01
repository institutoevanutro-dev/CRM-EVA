import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "pg";

/**
 * O retorno da equipe a um caso que sumia quando a demanda mudava antes do envio.
 *
 * `demandas.revision` sobe a cada edição de próximo passo/prazo
 * (`fn_demanda_revision`, 0222) e NÃO troca o atendimento. O `case_reply_turn`
 * carrega a fronteira gravada na ABERTURA do caso, e ela era comparada como
 * SNAPSHOT: qualquer edição da demanda entre abrir o caso e a equipe responder
 * matava o turno, e o paciente ficava sem retorno.
 *
 * Depois do conserto o turno do caso compara a REFERÊNCIA ESTÁVEL (organização,
 * contato, conversa, `service_revision` e ID da demanda) — na abertura do job,
 * no guarda de efeito, no `sendTurnMessage` e no handler de envio — e, quando
 * ainda assim não pode enviar, o motivo vai para a timeline do caso.
 *
 * Portado do projeto original (DeskcommCRM PR #5399, de @webtecnica). Os testes
 * do envio de verdade (`sendTurnMessage` e `assertServiceBoundarySupabase`) são
 * do fork: no original o conserto parou no guarda de efeito, e a bolha ainda
 * esbarrava na conferência por snapshot do envio.
 */

const h = vi.hoisted(() => ({ handler: vi.fn() }));
vi.mock("@/app/api/v1/messages/_handler", () => ({ sendMessageHandler: h.handler }));
vi.mock("@/lib/agent-engine/edge/crm/send-ledger", () => ({
  pgSendLedger: () => ({}),
  sendWithLedger: async (
    _store: unknown,
    _input: unknown,
    enviar: (key: string, messageId: string) => Promise<unknown>,
  ) => {
    await enviar("chave-1", "msg-1");
    return { kind: "sent", idempotencyKey: "chave-1", crmMessageId: "msg-1" };
  },
}));

import { guardServiceEffect, withServiceJob } from "@/lib/atendimento/fronteira-server";
import {
  motivoDoCasoForaDaFronteira,
  StaleServiceBoundaryError,
  type CurrentServiceBoundary,
  type ServiceBoundary,
} from "@/lib/atendimento/fronteira";
import { assertServiceBoundarySupabase } from "@/lib/atendimento/origem";
import { createCaseReplyTurnHandler } from "@/lib/agent-engine/agent/case-reply-turn";
import { registrarRetornoNaoEnviado } from "@/lib/agent-engine/agent/human-cases";
import { sendTurnMessage } from "@/lib/agent-engine/edge/crm/send-message";
import type { JobRow } from "@/lib/agent-engine/queue/queue";

const ORG = "11111111-1111-4111-8111-111111111111";
const CONTACT = "22222222-2222-4222-8222-222222222222";
const CONV = "33333333-3333-4333-8333-333333333333";
const CASO = "44444444-4444-4444-8444-444444444444";
const DEMANDA = "55555555-5555-4555-8555-555555555555";
const OUTRA_DEMANDA = "66666666-6666-4666-8666-666666666666";
const JOB = "77777777-7777-4777-8777-777777777777";

/** Fronteira capturada quando o caso abriu: revisão 3 da demanda. */
const FRONTEIRA_DO_CASO: ServiceBoundary = {
  organization_id: ORG,
  contact_id: CONTACT,
  conversation_id: CONV,
  service_revision: 4,
  demanda_id: DEMANDA,
  demanda_revision: 3,
};

/** O MESMO atendimento agora, com próximo passo e prazo editados (revisão 9). */
const FRONTEIRA_COM_DEMANDA_EDITADA: CurrentServiceBoundary = {
  ...FRONTEIRA_DO_CASO,
  demanda_revision: 9,
  status: "ai_handling",
  demanda_fechada_em: null,
};

function poolQueResponde(fronteira: CurrentServiceBoundary, kind = "case_reply_turn"): Pool {
  return {
    query: async (sql: string) => {
      if (sql.includes("from conversations c left join demandas d")) return { rows: [fronteira] };
      if (sql.includes("fn_autonomous_turn_revoked")) return { rows: [{ current: true }] };
      if (sql.includes("select payload,kind from job_queue"))
        return { rows: [{ kind, payload: { case_id: CASO, service_boundary: FRONTEIRA_DO_CASO } }] };
      if (sql.includes("cs.metadata"))
        return {
          rows: [
            {
              channel_metadata: { ai_gate_mode: "open" },
              force_human: false,
              assignee_kind: null,
              bot_silenced_until: null,
              ai_authorized_at: null,
              phone_number: "5527999990000",
              provider: "waha",
            },
          ],
        };
      return { rows: [] };
    },
  } as unknown as Pool;
}

function jobDeRetorno(boundary: ServiceBoundary): JobRow {
  return {
    id: JOB,
    organization_id: ORG,
    contact_id: CONTACT,
    kind: "case_reply_turn",
    source_event_id: null,
    payload: { case_id: CASO, action: "resolved", body: "cliente liberado", service_boundary: boundary },
    status: "running",
    priority: 100,
    run_after: new Date(),
    attempts: 0,
    max_attempts: 5,
    last_error: null,
    locked_by: "worker-de-prova",
    claim_acquired_at: "2026-11-28 12:00:00.123456+00",
    locked_at: new Date(),
    created_at: new Date(),
  } as unknown as JobRow;
}

beforeEach(() => {
  h.handler.mockReset();
  h.handler.mockResolvedValue({ id: "msg-1", status: "sent" });
});

describe("case_reply_turn — demanda editada antes do envio", () => {
  it("entrega o texto mesmo com próximo passo e prazo alterados depois do enfileiramento", async () => {
    const envios: string[] = [];

    await withServiceJob(
      poolQueResponde(FRONTEIRA_COM_DEMANDA_EDITADA),
      jobDeRetorno(FRONTEIRA_DO_CASO),
      async () => {
        // O envio do turno roda sob o guarda de efeito — é ele que vetava o
        // send_message e deixava o turno terminar sem nada sair.
        await guardServiceEffect();
        envios.push("send_message");
      },
    );

    expect(envios).toEqual(["send_message"]);
  });

  it("demanda TROCADA de verdade continua barrada — o texto não vai para outro atendimento", async () => {
    const pool = poolQueResponde({
      ...FRONTEIRA_COM_DEMANDA_EDITADA,
      demanda_id: OUTRA_DEMANDA,
      service_revision: 5,
    });
    const envios: string[] = [];

    await expect(
      withServiceJob(pool, jobDeRetorno(FRONTEIRA_DO_CASO), async () => {
        envios.push("send_message");
      }),
    ).rejects.toBeInstanceOf(StaleServiceBoundaryError);
    expect(envios).toEqual([]);
  });

  it("o motivo da recusa é nomeável: edição da demanda não é motivo; troca e encerramento são", () => {
    expect(motivoDoCasoForaDaFronteira(FRONTEIRA_DO_CASO, FRONTEIRA_COM_DEMANDA_EDITADA)).toBeNull();
    expect(
      motivoDoCasoForaDaFronteira(FRONTEIRA_DO_CASO, {
        ...FRONTEIRA_COM_DEMANDA_EDITADA,
        demanda_id: OUTRA_DEMANDA,
      }),
    ).toBe("demanda_trocada");
    expect(
      motivoDoCasoForaDaFronteira(FRONTEIRA_DO_CASO, {
        ...FRONTEIRA_COM_DEMANDA_EDITADA,
        status: "closed",
      }),
    ).toBe("atendimento_encerrado");
    expect(
      motivoDoCasoForaDaFronteira(FRONTEIRA_DO_CASO, {
        ...FRONTEIRA_COM_DEMANDA_EDITADA,
        service_revision: 5,
      }),
    ).toBe("atendimento_trocado");
  });

  it("quando não envia, grava o motivo na timeline do caso (nunca silêncio)", async () => {
    const inserts: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      query: async (sql: string, params: unknown[]) => {
        inserts.push({ sql, params });
        return { rows: [], rowCount: 1 };
      },
    } as unknown as Pool;

    const registrado = await registrarRetornoNaoEnviado(db, ORG, CASO, 'o caso está em "escalated"');

    expect(registrado).toBe(true);
    expect(inserts).toHaveLength(1);
    expect(inserts[0]!.sql).toContain("insert into agent_case_events");
    expect(inserts[0]!.sql).toContain("'agent_noted'");
    expect(inserts[0]!.sql).toContain("'system'");
    expect(String(inserts[0]!.params[2])).toContain(
      'Retorno ao cliente NÃO enviado: o caso está em "escalated"',
    );
  });

  it("o handler do job não termina calado: caso em status inesperado deixa o motivo registrado", async () => {
    const inserts: Array<{ sql: string; params: unknown[] }> = [];
    // Caso em `escalated` (o status esperado para `resolved` é `resolved`):
    // antes do conserto era um `return` mudo, sem rastro.
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        if (sql.includes("from agent_cases ac")) {
          return { rows: [{ status: "escalated", conversation_id: CONV, channel_session_id: null }] };
        }
        inserts.push({ sql, params });
        return { rows: [], rowCount: 1 };
      },
    } as unknown as Pool;
    const log = { info: () => undefined, warn: () => undefined, error: () => undefined } as never;

    const handler = createCaseReplyTurnHandler({ log } as never);
    await handler(jobDeRetorno(FRONTEIRA_DO_CASO), pool, { workerId: "worker-de-prova" });

    expect(inserts).toHaveLength(1);
    expect(inserts[0]!.sql).toContain("insert into agent_case_events");
    expect(String(inserts[0]!.params[2])).toContain("Retorno ao cliente NÃO enviado:");
    expect(String(inserts[0]!.params[2])).toContain('está em "escalated"');
  });
});

describe("o envio de verdade — a bolha do case_reply_turn", () => {
  const envia = (pool: Pool) =>
    sendTurnMessage(pool as never, { supabase: {} as never }, {
      tenantId: ORG,
      leadId: CONTACT,
      jobId: JOB,
      jobClaim: { worker_id: "worker-de-prova", acquired_at: "2026-11-28 12:00:00.123456+00" },
      seq: 1,
      conversationId: CONV,
      body: "Sua liberação saiu; pode seguir com o plano.",
    });

  it("sendTurnMessage não barra a bolha e o handler confere pela regra do caso", async () => {
    const outcome = await envia(poolQueResponde(FRONTEIRA_COM_DEMANDA_EDITADA));

    expect(outcome).toMatchObject({ kind: "sent" });
    expect(h.handler).toHaveBeenCalledTimes(1);
    expect(h.handler.mock.calls[0]![1]).toMatchObject({
      serviceBoundary: FRONTEIRA_DO_CASO,
      regraDaFronteira: "caso",
    });
  });

  it("os demais turnos seguem no snapshot: inbound_turn com a demanda editada continua barrado", async () => {
    await expect(
      envia(poolQueResponde(FRONTEIRA_COM_DEMANDA_EDITADA, "inbound_turn")),
    ).rejects.toBeInstanceOf(StaleServiceBoundaryError);
    expect(h.handler).not.toHaveBeenCalled();
  });

  it("a conferência do handler (assertServiceBoundarySupabase) aceita a edição só na regra do caso", async () => {
    const admin = {
      rpc: async () => ({ data: FRONTEIRA_COM_DEMANDA_EDITADA, error: null }),
    } as never;

    await expect(assertServiceBoundarySupabase(admin, FRONTEIRA_DO_CASO, "caso")).resolves.toBeUndefined();
    await expect(assertServiceBoundarySupabase(admin, FRONTEIRA_DO_CASO)).rejects.toBeInstanceOf(
      StaleServiceBoundaryError,
    );
  });
});
