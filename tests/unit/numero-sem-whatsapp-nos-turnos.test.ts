/**
 * "Número sem WhatsApp" é desfecho FINAL nos turnos, não falha passageira
 * (porte do original #5298, achado da revisão do porte).
 *
 * Depois do porte, enviar a um celular BR sem conta grava `failed` com
 * `error_code = numero_sem_whatsapp`. Se o turno relança, a fila repete o job
 * até `max_attempts`: a cada volta, outra bolha vermelha, outra rodada de modelo
 * e, no fim, um `job_dead` com aviso na Central — para um número digitado errado.
 * O passo do fluxo é PULADO (como nas 24h do Instagram) e o turno não volta.
 *
 * O turno de entrada (`inbound-turn.ts`) é provado de ponta a ponta contra
 * Postgres em `tests/invariants/numero-sem-whatsapp-nao-repete-o-turno.test.ts`;
 * aqui fica a regra que ele usa (`falhaDoEnvioVoltaParaAFila`) e os dois
 * caminhos do follow-up.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as FollowupTurnModule from "@/lib/agent-engine/agent/followup-turn";
import type * as InboundTurnModule from "@/lib/agent-engine/agent/inbound-turn";
import type { JobRow } from "@/lib/agent-engine/queue/queue";
import {
  ERRO_NUMERO_SEM_WHATSAPP,
  PULO_NUMERO_SEM_WHATSAPP,
  falhaDoEnvioVoltaParaAFila,
} from "@/lib/agent-engine/edge/crm/send-ledger";
import { DEFAULT_CHANNEL_PROVIDER } from "@/lib/channels/capabilities";

const runBeforeSend = vi.fn(async (_args: Record<string, unknown>): Promise<Record<string, unknown>> => ({
  status: "sent",
  outcome: { kind: "sent" },
  trace: [],
}));
vi.mock("@/lib/agent-engine/guardrails/before-send", () => ({ runBeforeSend }));
vi.mock("@/lib/agent-engine/agent/human-handoff", () => ({ isLeadInHandoff: vi.fn(async () => false) }));
vi.mock("@/lib/agent-engine/edge/crm/get-lead-context", () => ({
  getLeadContext: vi.fn(async () => ({
    ok: true,
    context: { contact: { is_blocked: false } },
    lgpd: { isAnonymized: false, isProspecting: false, legalBasis: {} },
  })),
}));
vi.mock("@/lib/agent-engine/edge/crm/send-message", () => ({ applySendOutcome: vi.fn(async () => undefined) }));
const runAgentTurn = vi.fn(async () => undefined);
vi.mock("@/lib/agent-engine/agent/inbound-turn", async (original) => {
  const real = await original<typeof InboundTurnModule>();
  return { ...real, runAgentTurn };
});

const ORG = "org-1";
const LEAD = "lead-1";
const CONVERSA = "conversa-1";
const ENR = "11111111-1111-4111-8111-111111111111";
const boundary = { organization_id: ORG, contact_id: LEAD, conversation_id: CONVERSA, service_revision: 1, demanda_id: null, demanda_revision: null };

function job(payload: Record<string, unknown>): JobRow {
  return {
    id: "job-1", organization_id: ORG, contact_id: LEAD, kind: "followup_turn", source_event_id: null,
    payload: { followup_enrollment_id: ENR, node_id: "node-1", purpose: "send_message", ...payload, service_boundary: boundary },
    status: "running", priority: 0, run_after: new Date(), attempts: 1, max_attempts: 5, last_error: null,
    locked_by: "w1", locked_at: new Date(), created_at: new Date(),
  } as JobRow;
}

/** Pool que responde como o Postgres para uma conversa de WhatsApp sem trava. */
function fakePool(o: { errorCode?: string | null; ledger?: Array<{ status: string; error_code: string | null }> }) {
  const query = vi.fn(async (sql: string): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }> => {
    if (sql.includes("d.fechada_em::text")) return { rows: [{ ...boundary, status: "open", demanda_fechada_em: null }] };
    if (/from send_ledger l/.test(sql)) return { rows: o.ledger ?? [{ status: "accepted", error_code: null }] };
    if (/select error_code from messages/.test(sql)) return { rows: [{ error_code: o.errorCode ?? null }] };
    if (sql.includes("select current_node_id, status from followup_enrollments")) return { rows: [{ current_node_id: "node-1", status: "active" }], rowCount: 1 };
    if (/from conversations/.test(sql)) {
      return { rows: [{
        id: CONVERSA, channel_session_id: "canal-1", archived_at: null, bot_silenciado: false,
        provider: DEFAULT_CHANNEL_PROVIDER, last_inbound_at: new Date(),
      }] };
    }
    if (/from followup_enrollments e\b/.test(sql)) {
      return { rows: [{
        id: ENR, status: "active", started_at: new Date(0), pointer_id: "22222222-2222-4222-8222-222222222222",
        trigger_config: null, appointment_id: null, reserva_criada_em: null, reserva_consulta_em: null, reserva_sujeita_a_sinal: null,
      }] };
    }
    if (/from contacts/.test(sql)) return { rows: [{ is_blocked: false, force_human: false, is_anonymized: false }] };
    if (/from organizations/.test(sql)) return { rows: [{ settings: {} }] };
    return { rows: [], rowCount: 0 };
  });
  return { query } as never;
}

function deps() {
  const complete = vi.fn(async (..._a: unknown[]) => undefined);
  return {
    complete,
    deps: {
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
      crmCfg: {}, llmCfg: {}, knobs: {},
      channel: () => ({ send: vi.fn() }),
      completeFollowupTurn: complete,
    } as never,
  };
}

const ctx = { workerId: "w1" };
const resultado = (complete: ReturnType<typeof vi.fn>) => (complete.mock.calls[0]?.[1] as { result?: unknown } | undefined)?.result;
let criarHandler: typeof FollowupTurnModule.createFollowupTurnHandler;
beforeAll(async () => {
  ({ createFollowupTurnHandler: criarHandler } = await import("@/lib/agent-engine/agent/followup-turn"));
}, 60_000);
beforeEach(() => {
  runBeforeSend.mockClear();
  runAgentTurn.mockClear();
});

describe("falhaDoEnvioVoltaParaAFila — a regra do turno de entrada", () => {
  const db = (codigos: Array<string | null>) => ({ query: vi.fn(async () => ({ rows: codigos.map((error_code) => ({ error_code })) })) });
  const A = "aaaaaaaa-0000-4000-8000-000000000001";
  const B = "aaaaaaaa-0000-4000-8000-000000000002";

  it("toda falha é número sem WhatsApp: não volta", async () => {
    expect(await falhaDoEnvioVoltaParaAFila(db([ERRO_NUMERO_SEM_WHATSAPP, ERRO_NUMERO_SEM_WHATSAPP]) as never, ORG, [A, B])).toBe(false);
  });
  it("outra falha no meio: volta, como sempre", async () => {
    expect(await falhaDoEnvioVoltaParaAFila(db([ERRO_NUMERO_SEM_WHATSAPP, "waha_error"]) as never, ORG, [A, B])).toBe(true);
  });
  it("falha sem id (não dá para conferir) volta, sem consultar", async () => {
    const d = db([]);
    expect(await falhaDoEnvioVoltaParaAFila(d as never, ORG, [A, null])).toBe(true);
    expect(d.query).not.toHaveBeenCalled();
  });
  it("mensagem que a consulta não achou volta", async () => {
    expect(await falhaDoEnvioVoltaParaAFila(db([ERRO_NUMERO_SEM_WHATSAPP]) as never, ORG, [A, B])).toBe(true);
  });
  it("sem falha nenhuma: nada a devolver", async () => {
    const d = db([]);
    expect(await falhaDoEnvioVoltaParaAFila(d as never, ORG, [])).toBe(false);
    expect(d.query).not.toHaveBeenCalled();
  });
});

describe("turno de fluxo — texto fixo", () => {
  it("o canal responde que o número não tem WhatsApp: pula o passo com o motivo, sem relançar", async () => {
    runBeforeSend.mockResolvedValueOnce({ status: "sent", outcome: { kind: "failed", messageId: "msg-1" }, trace: [] });
    const d = deps();
    await expect(criarHandler(d.deps)(job({ fixed_body: "oi" }), fakePool({ errorCode: ERRO_NUMERO_SEM_WHATSAPP }), ctx)).resolves.toBeUndefined();
    expect(resultado(d.complete)).toEqual({ kind: "pulado", reason: PULO_NUMERO_SEM_WHATSAPP });
  });

  it("controle: outra falha do canal continua voltando para a fila", async () => {
    runBeforeSend.mockResolvedValueOnce({ status: "sent", outcome: { kind: "failed", messageId: "msg-1" }, trace: [] });
    const d = deps();
    await expect(criarHandler(d.deps)(job({ fixed_body: "oi" }), fakePool({ errorCode: "waha_error" }), ctx)).rejects.toThrow(/failed/);
    expect(d.complete).not.toHaveBeenCalled();
  });
});

describe("turno de fluxo — mensagem da IA", () => {
  it("o envio da IA recusado por número sem WhatsApp: pula o passo, sem relançar", async () => {
    const d = deps();
    await expect(
      criarHandler(d.deps)(job({ prompt_hint: "retome" }), fakePool({ ledger: [{ status: "failed", error_code: ERRO_NUMERO_SEM_WHATSAPP }] }), ctx),
    ).resolves.toBeUndefined();
    expect(runAgentTurn).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: "pulado", reason: PULO_NUMERO_SEM_WHATSAPP });
  });

  it("controle: outra falha da IA continua voltando para a fila", async () => {
    const d = deps();
    await expect(
      criarHandler(d.deps)(job({ prompt_hint: "retome" }), fakePool({ ledger: [{ status: "failed", error_code: "waha_error" }] }), ctx),
    ).rejects.toThrow(/followup_message_not_sent/);
    expect(d.complete).not.toHaveBeenCalled();
  });
});
