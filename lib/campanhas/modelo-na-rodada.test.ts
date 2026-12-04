/**
 * A RODADA da campanha com MODELO APROVADO (migration 0454): o envio sai pelo
 * MESMO `sendMessageHandler`, com `type: "template"` e os valores DESTA pessoa,
 * e com o MESMO ator (`webhook_source`) — é ele que faz o gate pré-go-live do
 * número valer igual ao da campanha de texto. Texto livre não muda.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PACING_DEFAULTS, type PacingKnobs } from "@/lib/agent-engine/pacing/defaults";

const mundo = vi.hoisted(() => ({
  knobs: null as unknown as PacingKnobs,
  envios: [] as Array<{ ctx: Record<string, unknown>; input: Record<string, unknown> }>,
}));

vi.mock("@/lib/logger", () => ({ logger: { info: () => undefined, warn: () => undefined, error: () => undefined } }));
vi.mock("@/lib/agent-engine/db/request-pool", () => ({
  getRequestPool: () => ({
    connect: async () => ({ query: async () => ({ rows: [] }), release: () => undefined }),
  }),
}));
vi.mock("@/lib/agent-engine/pacing/store", () => ({
  loadChannelKnobs: async () => ({ knobs: mundo.knobs, numberActivatedAt: null }),
  loadPacingState: async () => ({ lastSentAt: null, sentToday: 0, numberActivatedAt: null }),
  recordSend: async () => undefined,
}));
vi.mock("@/lib/atendimento/origem", () => ({
  beginServiceAtOrigin: async (_admin: unknown, _org: string, contato: string, sessionId: string) => ({
    conversation_id: `conv:${contato}:${sessionId}`,
  }),
}));
vi.mock("@/app/api/v1/messages/_handler", () => ({
  sendMessageHandler: async (_admin: unknown, ctx: Record<string, unknown>, input: Record<string, unknown>) => {
    mundo.envios.push({ ctx, input });
    return { id: `msg-${mundo.envios.length}`, status: "sent" };
  },
}));

import { rodarUmaRodadaDeCampanha } from "@/lib/campanhas/rodada";

type Linha = Record<string, unknown>;

const AGORA = new Date("2026-10-20T14:00:00.000Z"); // terça, 11h em São Paulo

/** PostgREST em memória — o mesmo recorte de `rodizio-na-rodada.test.ts`. */
function fakeAdmin(tabelasDoCaso: Record<string, Linha[]>) {
  const tabelas: Record<string, Linha[]> = { organizations: [{ id: "org-1", status: "active" }], ...tabelasDoCaso };
  const de = (tabela: string) => {
    const filtros: Array<(l: Linha) => boolean> = [];
    let limite = Infinity;
    let patch: Linha | null = null;
    const resolver = () => {
      const linhas = (tabelas[tabela] ?? []).filter((l) => filtros.every((f) => f(l))).slice(0, limite);
      if (patch) for (const l of linhas) Object.assign(l, patch);
      return { data: linhas, error: null, count: linhas.length };
    };
    const b: Record<string, unknown> = new Proxy(
      {},
      {
        get(_alvo, metodo) {
          switch (metodo) {
            case "then":
              return (ok: (v: unknown) => unknown) => Promise.resolve(resolver()).then(ok);
            case "maybeSingle":
              return async () => ({ data: resolver().data[0] ?? null, error: null });
            case "update":
              return (p: Linha) => ((patch = p), b);
            case "eq":
              return (coluna: string, valor: unknown) => {
                if (coluna === "organizations.status") filtros.push((l) => (l.organizations as Linha).status === valor);
                else filtros.push((l) => l[coluna] === valor);
                return b;
              };
            case "in":
              return (coluna: string, valores: unknown[]) => (filtros.push((l) => valores.includes(l[coluna])), b);
            case "gte":
              return (coluna: string, valor: string) => (filtros.push((l) => String(l[coluna] ?? "") >= valor), b);
            case "not":
              return (coluna: string) => (filtros.push((l) => l[coluna] != null), b);
            case "limit":
              return (n: number) => ((limite = n), b);
            default:
              return () => b;
          }
        },
      },
    );
    return b;
  };
  return { from: de } as never;
}

function campanha(modelo: { name: string; language: string; values: Record<string, string> } | null): Linha {
  return {
    id: "camp-1",
    organization_id: "org-1",
    channel_session_id: "oficial",
    name: "Dezembro",
    message_body: modelo ? 'Olá {{primeiro_nome|"cliente"}}! Avaliação gratuita.' : "Oi {{primeiro_nome}}",
    content_version: 1,
    intervalo_segundos: null,
    janela_inicio_hora: null,
    janela_fim_hora: null,
    teto_diario: null,
    teto_horario: null,
    template_name: modelo?.name ?? null,
    template_language: modelo?.language ?? null,
    template_values: modelo?.values ?? null,
    status: "running",
    started_at: "2026-10-20T11:00:00.000Z",
    organizations: { status: "active" },
  };
}

function pendente(nome: string | null, renderizado: string): Linha {
  return {
    id: "r-1",
    campaign_id: "camp-1",
    status: "pending",
    sent_at: null,
    contact_id: "contato-1",
    recipient_address: "+5527999990000",
    rendered_body: renderizado,
    variables: { nome },
    contacts: {
      id: "contato-1",
      name: nome,
      display_name: null,
      phone_number: "+5527999990000",
      is_blocked: false,
      is_anonymized: false,
      consent: null,
    },
  };
}

const canais = [
  { id: "oficial", organization_id: "org-1", status: "WORKING", daily_message_limit: null },
  { id: "extra", organization_id: "org-1", status: "WORKING", daily_message_limit: null },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AGORA);
  mundo.knobs = { ...PACING_DEFAULTS, throttleMs: 0, jitterMaxMs: 0 };
  mundo.envios.length = 0;
});

const MODELO = { name: "promo_dezembro", language: "pt_BR", values: { nome: '{{primeiro_nome|"cliente"}}' } };

describe("rodada: campanha com modelo aprovado", () => {
  it("⭐ sai como type template, com os valores da pessoa e o texto que a conversa mostra", async () => {
    const r = await rodarUmaRodadaDeCampanha(
      fakeAdmin({
        campaigns: [campanha(MODELO)],
        campaign_recipients: [pendente("Bia Lima", "Olá Bia! Avaliação gratuita.")],
        channel_sessions: canais,
      }),
      AGORA,
    );
    expect(r.enviadas).toBe(1);
    expect(mundo.envios).toHaveLength(1);
    expect(mundo.envios[0]!.input).toMatchObject({
      conversation_id: "conv:contato-1:oficial",
      type: "template",
      template_name: "promo_dezembro",
      template_language: "pt_BR",
      template_values: { nome: "Bia" },
      body: "Olá Bia! Avaliação gratuita.",
      metadata: { source: "campaign", campaign_id: "camp-1" },
    });
  });

  it("⭐ o ator é o mesmo da campanha de texto (o gate pré-go-live vale igual)", async () => {
    await rodarUmaRodadaDeCampanha(
      fakeAdmin({
        campaigns: [campanha(MODELO)],
        campaign_recipients: [pendente("Bia Lima", "Olá Bia! Avaliação gratuita.")],
        channel_sessions: canais,
      }),
      AGORA,
    );
    expect(mundo.envios[0]!.ctx.actor).toEqual({ type: "webhook_source", id: "campaign:camp-1" });
  });

  it("contato sem nome recebe a reserva — nunca campo vazio", async () => {
    await rodarUmaRodadaDeCampanha(
      fakeAdmin({
        campaigns: [campanha(MODELO)],
        campaign_recipients: [pendente(null, "Olá cliente! Avaliação gratuita.")],
        channel_sessions: canais,
      }),
      AGORA,
    );
    expect(mundo.envios[0]!.input.template_values).toEqual({ nome: "cliente" });
  });

  it("modelo é por número: mesmo com um vinculado gravado, sai só pelo principal", async () => {
    await rodarUmaRodadaDeCampanha(
      fakeAdmin({
        campaigns: [campanha(MODELO)],
        campaign_recipients: [pendente("Bia Lima", "Olá Bia! Avaliação gratuita.")],
        campaign_channel_sessions: [{ organization_id: "org-1", campaign_id: "camp-1", channel_session_id: "extra" }],
        // A pessoa já conversa pelo vinculado: no texto livre, o rodízio a mandaria por ele.
        conversations: [{ organization_id: "org-1", contact_id: "contato-1", channel_session_id: "extra" }],
        channel_sessions: canais,
      }),
      AGORA,
    );
    expect(mundo.envios[0]!.input.conversation_id).toBe("conv:contato-1:oficial");
  });
});

describe("rodada: campanha de texto livre não muda", () => {
  it("continua type text, sem campo de modelo", async () => {
    await rodarUmaRodadaDeCampanha(
      fakeAdmin({
        campaigns: [campanha(null)],
        campaign_recipients: [pendente("Bia Lima", "Oi Bia")],
        channel_sessions: canais,
      }),
      AGORA,
    );
    expect(mundo.envios[0]!.input.type).toBe("text");
    expect(mundo.envios[0]!.input.body).toBe("Oi Bia");
    expect(mundo.envios[0]!.input).not.toHaveProperty("template_name");
  });
});
