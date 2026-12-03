/**
 * PASSO FIXO FORA DAS 24h NUM NÚMERO QUE SÓ ACEITA MODELO: SAI O MODELO DO PASSO.
 *
 * ## O defeito
 *
 * No número oficial, texto livre só sai até 24h depois da última mensagem do
 * contato. Um fluxo de "anti-resfriamento" (texto fixo, foto da biblioteca) cai
 * fora dessa janela por construção — e o passo era vetado pela cadeia
 * (`messaging_window_closed`), a sequência encerrada com "O envio foi recusado
 * pelas regras do atendimento". O follow-up morria justamente onde existe.
 *
 * ## O que este arquivo prende
 *
 *  1. fora das 24h, num número com a regra, o passo com `modelo_fora_da_janela`
 *     passa pela cadeia como MODELO (`isTemplate`) e o canal recebe o modelo,
 *     com as variáveis do contato resolvidas e o texto renderizado como corpo;
 *  2. no passo de mídia, o item da biblioteca vai junto (o handler o põe no
 *     cabeçalho) e o cabeçalho de mídia não conta como "faltando";
 *  3. DENTRO da janela, ou num número sem a regra, ou sem modelo no passo, NADA
 *     muda: o texto fixo sai como sempre, sem `isTemplate`;
 *  4. o modelo que não pode sair (não aprovado, campo sem valor) não vira envio
 *     nem texto livre: a sequência para com `modeloRecusado` (aviso na Central).
 *
 * ## O que NÃO prova
 *
 * Postgres real, o handler de mensagens assinando a URL do cabeçalho (o teste
 * do handler é outro), a plataforma aceitando o modelo, nem a tela.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as BloqueiosModule from "@/lib/followup/bloqueios-obrigatorios";
import { CHANNEL_PROVIDER_META, CHANNEL_PROVIDER_WAHA } from "@/lib/channels/capabilities";
import type { JobRow } from "@/lib/agent-engine/queue/queue";
import type * as FollowupTurn from "@/lib/agent-engine/agent/followup-turn";

const ORG = "org-1";
const LEAD = "lead-1";
const CONVERSA = "conversa-1";
const CANAL = "canal-1";
const MIDIA = "22222222-2222-4222-8222-222222222222";
const LINK_SALVO = "https://exemplo.test/foto.jpg";

const AGORA = new Date("2026-12-02T15:00:00.000Z");
const HA_3_DIAS = new Date(AGORA.getTime() - 3 * 86_400_000);
const HA_1_HORA = new Date(AGORA.getTime() - 3_600_000);

const chain = vi.fn();
vi.mock("@/lib/agent-engine/guardrails/before-send", () => ({
  runBeforeSend: (args: Record<string, unknown>) => chain(args),
}));
vi.mock("@/lib/agent-engine/agent/human-handoff", () => ({ isLeadInHandoff: vi.fn(async () => false) }));
vi.mock("@/lib/agent-engine/edge/crm/get-lead-context", () => ({
  getLeadContext: vi.fn(async () => ({
    ok: true,
    context: { contact: { is_blocked: false } },
    lgpd: { isAnonymized: false, isProspecting: false, legalBasis: {} },
  })),
}));
const conferir = vi.fn();
vi.mock("@/lib/followup/bloqueios-obrigatorios", async (original) => {
  const real = await original<typeof BloqueiosModule>();
  return { ...real, conferirAntesDoEnvio: (...a: unknown[]) => conferir(...a) };
});
vi.mock("@/lib/agent-engine/edge/crm/send-message", () => ({ applySendOutcome: vi.fn(async () => undefined) }));
vi.mock("@/lib/agent-engine/cron/scheduler", () => ({ scheduleCronJob: vi.fn(async () => undefined) }));

const boundary = {
  organization_id: ORG,
  contact_id: LEAD,
  conversation_id: CONVERSA,
  service_revision: 1,
  demanda_id: null,
  demanda_revision: null,
};

function job(payload: Record<string, unknown>): JobRow {
  return {
    id: "job-1",
    organization_id: ORG,
    contact_id: LEAD,
    kind: "followup_turn",
    source_event_id: null,
    payload: { ...payload, service_boundary: boundary },
    status: "running",
    priority: 0,
    run_after: AGORA,
    attempts: 1,
    max_attempts: 3,
    last_error: null,
    locked_by: "w1",
    locked_at: AGORA,
    created_at: AGORA,
  } as JobRow;
}

/** Definição genérica: cabeçalho de imagem e `{{1}}` no corpo. */
const COMPONENTES = [
  { type: "HEADER", format: "IMAGE" },
  { type: "BODY", text: "Oi {{1}}, passando para saber como você está." },
];

interface Cenario {
  provider: string;
  ultimaRecebida: Date | null;
  modelo?: { status: string; salvos?: Record<string, string> } | null;
  nomeDoContato?: string | null;
}

function fakePool(c: Cenario) {
  const query = vi.fn(async (sql: string): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }> => {
    if (sql.includes("d.fechada_em::text")) return { rows: [{ ...boundary, status: "open", demanda_fechada_em: null }] };
    if (sql.includes("select current_node_id, status from followup_enrollments")) {
      return { rows: [{ current_node_id: "a1", status: "active" }], rowCount: 1 };
    }
    // A janela do número (`soModeloSaiAgora`) — antes do `from conversations` genérico.
    if (sql.includes("as last_inbound_at")) return { rows: [{ provider: c.provider, last_inbound_at: c.ultimaRecebida }] };
    if (/from conversations/.test(sql)) {
      return { rows: [{ id: CONVERSA, channel_session_id: CANAL, archived_at: null, provider: c.provider }] };
    }
    if (/from meta_templates/.test(sql)) {
      return c.modelo === null || c.modelo === undefined
        ? { rows: [] }
        : { rows: [{ status: c.modelo.status, components: COMPONENTES, parameter_format: "POSITIONAL", saved_values: c.modelo.salvos ?? {} }] };
    }
    if (/from contacts/.test(sql)) return { rows: [{ is_blocked: false, name: c.nomeDoContato ?? null, display_name: null }] };
    return { rows: [], rowCount: 0 };
  });
  return { query } as never;
}

const MODELO = { name: "retomada_generica", language: "pt_BR", values: { "1": "{{primeiro_nome}}" } };
const PASSO_DE_TEXTO = {
  followup_enrollment_id: "11111111-1111-4111-8111-111111111111",
  node_id: "a1",
  purpose: "send_message",
  fixed_body: "Oi, tudo bem por aí?",
  modelo_fora_da_janela: MODELO,
};
const PASSO_DE_MIDIA = {
  followup_enrollment_id: "11111111-1111-4111-8111-111111111111",
  node_id: "a1",
  purpose: "send_message",
  media_id: MIDIA,
  media_caption: "Olha só",
  modelo_fora_da_janela: MODELO,
};

let criarHandler: typeof FollowupTurn.createFollowupTurnHandler;
beforeAll(async () => {
  ({ createFollowupTurnHandler: criarHandler } = await import("@/lib/agent-engine/agent/followup-turn"));
}, 60_000);

const enviado = vi.fn(async (_input: Record<string, unknown>) => ({ kind: "sent", idempotencyKey: "k", messageId: "m" }));
beforeEach(() => {
  enviado.mockClear();
  chain.mockReset();
  // A cadeia de verdade chama `send` com o corpo final; o dublê faz o mesmo.
  chain.mockImplementation(async (args: { body: string; send: (b: string) => Promise<unknown> }) => {
    await args.send(args.body);
    return { status: "sent", outcome: { kind: "sent" }, trace: [] };
  });
  conferir.mockReset();
  conferir.mockResolvedValue({ envia: true });
});

async function rodar(payload: Record<string, unknown>, cenario: Cenario) {
  const completeFollowupTurn = vi.fn(async () => undefined);
  const deps = {
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    crmCfg: {},
    llmCfg: {},
    knobs: {},
    clock: () => AGORA,
    channel: () => ({ send: enviado }),
    completeFollowupTurn,
  } as never;
  await criarHandler(deps)(job(payload), fakePool(cenario), { workerId: "w1" });
  expect(completeFollowupTurn).toHaveBeenCalledTimes(1);
  const resultado = ((completeFollowupTurn.mock.calls[0] as unknown[])[1] as { result: Record<string, unknown> }).result;
  const cadeia = chain.mock.calls[0]?.[0] as Record<string, unknown> | undefined;
  const canal = enviado.mock.calls[0]?.[0];
  return { resultado, cadeia, canal };
}

describe("fora das 24h num número que só aceita modelo", () => {
  it("⭐ passo de texto: sai o MODELO, com o nome do contato no {{1}} e o link salvo no cabeçalho", async () => {
    const { resultado, cadeia, canal } = await rodar(PASSO_DE_TEXTO, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "APPROVED", salvos: { "header:1": LINK_SALVO } },
      nomeDoContato: "Maria Teste",
    });
    expect(resultado.kind).toBe("sent");
    expect(cadeia?.isTemplate, "a cadeia não soube que é modelo — o gate da janela vetaria").toBe(true);
    expect(cadeia?.body).toBe("Oi Maria, passando para saber como você está.");
    expect(canal?.template).toEqual({
      name: "retomada_generica",
      language: "pt_BR",
      values: { "header:1": LINK_SALVO, "1": "Maria" },
    });
    expect(canal?.mediaLibraryItemId).toBeUndefined();
  });

  it("⭐ passo de texto com modelo de cabeçalho de imagem e SEM link: recusa nomeando o cabeçalho", async () => {
    const { resultado } = await rodar(PASSO_DE_TEXTO, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "APPROVED" },
      nomeDoContato: "Maria Teste",
    });
    expect(enviado).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ kind: "skipped", modeloRecusado: true });
    expect(String(resultado.reason)).toContain("cabeçalho {{1}}");
  });

  it("⭐ passo de mídia: a foto do passo vai junto e o cabeçalho não conta como faltando", async () => {
    const { resultado, canal } = await rodar(PASSO_DE_MIDIA, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "APPROVED" },
      nomeDoContato: "Maria Teste",
    });
    expect(resultado.kind).toBe("sent");
    expect(canal?.template).toMatchObject({ name: "retomada_generica" });
    expect(canal?.mediaLibraryItemId).toBe(MIDIA);
  });

  it("⭐ contato que nunca escreveu também está fora da janela: sai o modelo", async () => {
    const { canal } = await rodar(PASSO_DE_MIDIA, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: null,
      modelo: { status: "APPROVED" },
      nomeDoContato: "Maria Teste",
    });
    expect(canal?.template).toMatchObject({ name: "retomada_generica" });
  });

  it("⭐ modelo não aprovado: nada sai, a sequência para com aviso (nunca texto livre)", async () => {
    const { resultado } = await rodar(PASSO_DE_TEXTO, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "PENDING" },
      nomeDoContato: "Maria Teste",
    });
    expect(chain).not.toHaveBeenCalled();
    expect(enviado).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ kind: "skipped", modeloRecusado: true });
    expect(String(resultado.reason)).toContain("PENDING");
  });

  it("⭐ modelo que não existe no número: idem", async () => {
    const { resultado } = await rodar(PASSO_DE_TEXTO, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: null,
    });
    expect(enviado).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ kind: "skipped", modeloRecusado: true });
  });

  it("⭐ variável sem valor deixa o campo vazio: não sai, e o aviso nomeia o campo", async () => {
    const { resultado } = await rodar(PASSO_DE_MIDIA, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "APPROVED" },
      nomeDoContato: null,
    });
    expect(enviado).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ kind: "skipped", modeloRecusado: true });
    expect(String(resultado.reason)).toContain("corpo {{1}}");
  });
});

describe("o que NÃO muda", () => {
  it("⭐ dentro das 24h: sai o texto fixo, sem modelo", async () => {
    const { resultado, cadeia, canal } = await rodar(PASSO_DE_TEXTO, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_1_HORA,
      modelo: { status: "APPROVED" },
    });
    expect(resultado.kind).toBe("sent");
    expect(cadeia?.isTemplate).toBeUndefined();
    expect(cadeia?.body).toBe("Oi, tudo bem por aí?");
    expect(canal?.template).toBeUndefined();
  });

  it("número sem a regra das 24h: sai o texto fixo, mesmo dias depois", async () => {
    const { cadeia, canal } = await rodar(PASSO_DE_TEXTO, {
      provider: CHANNEL_PROVIDER_WAHA,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "APPROVED" },
    });
    expect(cadeia?.isTemplate).toBeUndefined();
    expect(canal?.template).toBeUndefined();
  });

  it("passo SEM modelo fora das 24h: o texto vai à cadeia como antes (e ela decide)", async () => {
    const { modelo_fora_da_janela: _sem, ...semModelo } = PASSO_DE_TEXTO;
    const { cadeia } = await rodar(semModelo, {
      provider: CHANNEL_PROVIDER_META,
      ultimaRecebida: HA_3_DIAS,
      modelo: { status: "APPROVED" },
    });
    expect(cadeia?.isTemplate).toBeUndefined();
    expect(cadeia?.body).toBe("Oi, tudo bem por aí?");
  });
});
