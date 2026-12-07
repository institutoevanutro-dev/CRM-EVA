/**
 * A RESPOSTA RÁPIDA DO PASSO LEVA AS IMAGENS DELA.
 *
 * Portado do projeto original (DeskcommCRM, PR #5540 de webtecnica) e adaptado:
 * no fork a Resposta rápida guarda ids de itens da Biblioteca de mídia
 * (`message_templates.media_item_ids`, migration 0383), não arquivos próprios.
 *
 * O defeito: no modo Modelo o worker lia só `body` de `message_templates` e as
 * imagens da Resposta rápida ficavam de fora, sem aviso. Agora o passo sai como
 * no Inbox: uma bolha por imagem (envio de item da Biblioteca), legenda na
 * primeira, `seq` próprio por bolha e a pausa anti-ban do número entre elas.
 *
 * Sabotagem prevista: voltar o `select` a ler só `body` deixa o caso das
 * imagens com UMA bolha de texto, sem `mediaLibraryItemId`.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as FollowupTurnModule from "@/lib/agent-engine/agent/followup-turn";
import type * as InboundTurnModule from "@/lib/agent-engine/agent/inbound-turn";
import type { JobRow } from "@/lib/agent-engine/queue/queue";
import { MidiaRecusadaError } from "@/lib/agent-engine/edge/crm/send-message";
import { PACING_DEFAULTS } from "@/lib/agent-engine/pacing/defaults";
import { DEFAULT_CHANNEL_PROVIDER } from "@/lib/channels/capabilities";

// A cadeia de verdade é provada nos testes dela; aqui ela só chama o `send`.
const runBeforeSend = vi.fn(async (args: Record<string, unknown>) => ({
  status: "sent",
  outcome: await (args.send as (b: string) => Promise<unknown>)(args.body as string),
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
const runAgentTurn = vi.fn(async () => undefined);
vi.mock("@/lib/agent-engine/agent/inbound-turn", async (original) => {
  const real = await original<typeof InboundTurnModule>();
  return { ...real, runAgentTurn };
});

const ORG = "org-1";
const LEAD = "lead-1";
const CONVERSA = "conversa-1";
const ENR = "11111111-1111-4111-8111-111111111111";
const TEMPLATE = "33333333-3333-4333-8333-333333333333";
const IMG_1 = "aaaa1111-1111-4111-8111-111111111111";
const IMG_2 = "bbbb2222-2222-4222-8222-222222222222";
const TEXTO = "Olha a nossa oferta desta semana";
const boundary = { organization_id: ORG, contact_id: LEAD, conversation_id: CONVERSA, service_revision: 1, demanda_id: null, demanda_revision: null };

function job(payload: Record<string, unknown>): JobRow {
  return {
    id: "job-1", organization_id: ORG, contact_id: LEAD, kind: "followup_turn", source_event_id: null,
    payload: { followup_enrollment_id: ENR, node_id: "node-1", purpose: "send_message", ...payload, service_boundary: boundary },
    status: "running", priority: 0, run_after: new Date(), attempts: 1, max_attempts: 3, last_error: null,
    locked_by: "w1", locked_at: new Date(), created_at: new Date(),
  } as JobRow;
}

const consultasDoModelo: unknown[][] = [];
function fakePool(imagens: string[] | null) {
  const query = vi.fn(async (sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }> => {
    if (sql.includes("d.fechada_em::text")) return { rows: [{ ...boundary, status: "open", demanda_fechada_em: null }] };
    if (/from message_templates/.test(sql)) {
      consultasDoModelo.push([sql, params]);
      return { rows: [{ body: TEXTO, media_item_ids: imagens }] };
    }
    if (sql.includes("select current_node_id, status from followup_enrollments")) return { rows: [{ current_node_id: "node-1", status: "active" }], rowCount: 1 };
    if (/from conversations/.test(sql)) {
      return { rows: [{
        id: CONVERSA, channel_session_id: "canal-1", archived_at: null, bot_silenciado: false,
        provider: DEFAULT_CHANNEL_PROVIDER, last_inbound_at: new Date(), humano_respondeu: false, atribuida_a_pessoa: false,
      }] };
    }
    if (/from followup_enrollments e\b/.test(sql)) {
      return { rows: [{
        id: ENR, status: "active", started_at: new Date(0), pointer_id: "22222222-2222-4222-8222-222222222222",
        trigger_config: null, handoff_policy: "pause", appointment_id: null,
      }] };
    }
    if (/from contacts/.test(sql)) return { rows: [{ is_blocked: false, force_human: false, is_anonymized: false, name: "Ana", display_name: null }] };
    if (/from organizations/.test(sql)) return { rows: [{ settings: {} }] };
    // `channel_knobs` sem linha: vale o padrão do número.
    return { rows: [], rowCount: 0 };
  });
  return { query } as never;
}

type Envio = (input: Record<string, unknown>) => Promise<unknown>;
function deps(send = vi.fn<Envio>(async () => ({ kind: "sent", idempotencyKey: "k", messageId: "m" }))) {
  const complete = vi.fn(async (..._a: unknown[]) => undefined);
  // A pausa entre bolhas passa por `deps.sleep`: sem ela o teste dormiria de verdade.
  const sleep = vi.fn(async (_ms: number) => undefined);
  return {
    complete, send, sleep,
    deps: {
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
      crmCfg: {}, llmCfg: {}, knobs: {},
      channel: () => ({ send }),
      completeFollowupTurn: complete,
      sleep,
    } as never,
  };
}

const ctx = { workerId: "w1" };
let criarHandler: typeof FollowupTurnModule.createFollowupTurnHandler;
beforeAll(async () => {
  ({ createFollowupTurnHandler: criarHandler } = await import("@/lib/agent-engine/agent/followup-turn"));
}, 60_000);
beforeEach(() => {
  runBeforeSend.mockClear();
  runAgentTurn.mockClear();
  consultasDoModelo.length = 0;
});

describe("Resposta rápida escolhida no passo (modo Modelo)", () => {
  it("⭐ com imagens: uma bolha por imagem, legenda na primeira, cada uma com o seu seq", async () => {
    const d = deps();
    await criarHandler(d.deps)(job({ template_id: TEMPLATE }), fakePool([IMG_1, IMG_2]), ctx);

    expect(d.send).toHaveBeenCalledTimes(2);
    expect(d.send.mock.calls[0]![0]).toMatchObject({ seq: 1, body: TEXTO, mediaLibraryItemId: IMG_1, origemDoEnvio: "followup" });
    expect(d.send.mock.calls[1]![0]).toMatchObject({ seq: 2, body: "", mediaLibraryItemId: IMG_2, origemDoEnvio: "followup" });
    expect(d.complete).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ result: { kind: "sent" } }));
  });

  it("lê as imagens da MESMA linha, filtrando a organização", async () => {
    await criarHandler(deps().deps)(job({ template_id: TEMPLATE }), fakePool([IMG_1]), ctx);
    const [sql, params] = consultasDoModelo[0]!;
    expect(sql).toContain("media_item_ids");
    expect(params).toEqual([ORG, TEMPLATE]);
  });

  it("entre as bolhas, a pausa anti-ban do número (throttle + jitter)", async () => {
    const d = deps();
    await criarHandler(d.deps)(job({ template_id: TEMPLATE }), fakePool([IMG_1, IMG_2]), ctx);
    expect(d.sleep).toHaveBeenCalledTimes(1);
    const pausa = d.sleep.mock.calls[0]![0];
    expect(pausa).toBeGreaterThanOrEqual(PACING_DEFAULTS.throttleMs);
    expect(pausa).toBeLessThan(PACING_DEFAULTS.throttleMs + PACING_DEFAULTS.jitterMaxMs);
  });

  it("a cadeia recebe o relógio do run: o pacing grava o instante da ÚLTIMA bolha, não o do início", async () => {
    // Relógio controlado: a pausa entre bolhas avança o tempo, e cada envio leva 100 ms.
    let relogio = new Date("2026-07-28T13:00:00Z").getTime(); // 10h BRT, terça
    const bolhas: number[] = [];
    const send = vi.fn<Envio>(async () => {
      relogio += 100;
      bolhas.push(relogio);
      return { kind: "sent", idempotencyKey: "k", messageId: "m" };
    });
    const d = deps(send);
    d.sleep.mockImplementation(async (ms: number) => {
      relogio += ms;
    });
    const comRelogio = { ...(d.deps as object), clock: () => new Date(relogio) } as never;
    await criarHandler(comRelogio)(job({ template_id: TEMPLATE }), fakePool([IMG_1, IMG_2, IMG_1]), ctx);

    expect(send).toHaveBeenCalledTimes(3);
    const cadeia = runBeforeSend.mock.calls[0]![0] as { now: Date; clock?: () => Date };
    expect(typeof cadeia.clock).toBe("function");
    // É o que `runBeforeSend` lê depois do `send` para o `recordSend`.
    expect(cadeia.clock!().getTime()).toBe(bolhas.at(-1));
    expect(bolhas.at(-1)! - cadeia.now.getTime()).toBeGreaterThan(2 * PACING_DEFAULTS.throttleMs);
  });

  it("uma imagem só: uma bolha com a legenda, sem pausa", async () => {
    const d = deps();
    await criarHandler(d.deps)(job({ template_id: TEMPLATE }), fakePool([IMG_1]), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(d.send.mock.calls[0]![0]).toMatchObject({ seq: 1, body: TEXTO, mediaLibraryItemId: IMG_1 });
    expect(d.sleep).not.toHaveBeenCalled();
  });

  it("controle: Resposta rápida só de texto continua UMA bolha, sem mídia", async () => {
    for (const semImagens of [[], null]) {
      const d = deps();
      await criarHandler(d.deps)(job({ template_id: TEMPLATE }), fakePool(semImagens), ctx);
      expect(d.send).toHaveBeenCalledTimes(1);
      const enviado = d.send.mock.calls[0]![0];
      expect(enviado).toMatchObject({ seq: 1, body: TEXTO });
      expect(enviado.mediaLibraryItemId).toBeUndefined();
    }
  });

  it("imagem recusada (termo vencido, sem arquivo): a sequência para com o motivo, como o passo de mídia", async () => {
    const send = vi.fn<Envio>(async () => {
      throw new MidiaRecusadaError("media_not_ready", "Esta mídia não pode ser enviada agora: termo vencido.", "req-1", "termo_vencido");
    });
    const d = deps(send);
    await criarHandler(d.deps)(job({ template_id: TEMPLATE }), fakePool([IMG_1, IMG_2]), ctx);
    expect(send).toHaveBeenCalledTimes(1);
    expect(d.complete).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        result: { kind: "skipped", reason: "Esta mídia não pode ser enviada agora: termo vencido.", midiaRecusada: true },
      }),
    );
  });

  it("bolha que não saiu interrompe a sequência: a seguinte não é enviada", async () => {
    const send = vi.fn<Envio>(async () => ({ kind: "queued", idempotencyKey: "k", messageId: null }));
    const d = deps(send);
    await expect(criarHandler(d.deps)(job({ template_id: TEMPLATE }), fakePool([IMG_1, IMG_2]), ctx)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
