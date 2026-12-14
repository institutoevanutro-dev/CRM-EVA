/**
 * O AVISO DE PASSAGEM RESPONDE A UMA MENSAGEM DO CLIENTE — TEM PRAZO E RESPEITA A HORA.
 *
 * Portado do projeto original (DeskcommCRM, PRs #4804 e #5859).
 *
 * ─── O incidente, medido no original (#4797) ────────────────────────────────
 *
 *   13/11 15:23  última mensagem do CLIENTE
 *   13/11 15:24  resposta do agente (`sent_via='ai'`)
 *   14/11 16:42  mensagem MANUAL do atendente
 *   16/11 22:19  sai para o cliente o aviso "deixei com uma pessoa da equipe"
 *
 * Nenhuma mensagem do cliente em 16/11. As guardas 1 e 2 não tinham o que dizer:
 * a IA JÁ tinha falado, e a última passagem tinha mais de 24 h.
 *
 * ─── O que se mede aqui ─────────────────────────────────────────────────────
 *
 * O ENVIO é dublado e CONTADO (`enviar`): um `porque` bonito com a mensagem no
 * ar é exatamente o defeito.
 *
 *   (a) sem mensagem nova do cliente → ZERO chamada de envio;
 *   (b) cliente esperando → a frase sai, uma vez;
 *   (c) segunda passagem na mesma conversa → não repete o aviso já registrado;
 *   (d) aviso fora de turno (MCP / caso escalado) com a janela fechada → não sai;
 *   (f) o caso `b934ba2d`: a passagem LOGO DEPOIS de uma fala do automático
 *       continua avisando;
 *   (g) o corte de 24 h (#5793): a última mensagem do cliente tem de ser mais
 *       nova que `agora - WINDOW_MS`, por QUALQUER origem.
 *
 * ─── SABOTAGEM ──────────────────────────────────────────────────────────────
 *
 * - Tirar a guarda 3 → (a) acusa.
 * - Tirar o corte de 24 h → (g) acusa.
 * - Contar a fala do AUTOMÁTICO como resposta → (f) acusa.
 * - Contar o eco do nosso envio (`eco_de_envio_nosso`) como resposta → (f) acusa.
 * - Remover a guarda 2 (`avisosRecentes`) → (c) acusa.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const enviar = vi.fn();
const janela = vi.fn(async (..._a: unknown[]) => null as string | null);

vi.mock("@/app/api/v1/messages/_handler", () => ({
  sendMessageHandler: (...args: unknown[]) => enviar(...args),
}));
vi.mock("@/lib/escalacao/atendentes", () => ({
  carregarRosterDeAtendimento: vi.fn(async () => []),
  podeAssumirAgora: vi.fn(() => false),
}));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
/** A janela é a MESMA do canal/automação (`channel_knobs`, fuso da org) — aqui dublada. */
vi.mock("@/lib/automation/janela-do-canal", () => ({
  adiarAteAJanelaAbrir: (...args: unknown[]) => janela(...args),
}));

import { avisarLeadDoCrm } from "@/lib/ai/handoff/aviso-ao-lead";

const ORG = "11111111-1111-4111-8111-111111111111";
const CONVERSA = "33333333-3333-4333-8333-333333333333";
const CANAL = "55555555-5555-4555-8555-555555555555";

type Mensagem = {
  direction: "inbound" | "outbound";
  created_at: string;
  status?: string;
  sent_via?: string | null;
  type?: string;
  metadata?: Record<string, unknown> | null;
};

type Cenario = {
  mensagens: Mensagem[];
  /** `conversations.last_inbound_at` — a última mensagem do CLIENTE. */
  lastInboundAt: string | null;
  canal?: string | null;
  erroNaConversa?: boolean;
};

/**
 * Cliente supabase-js de mentira que FILTRA `messages` de verdade: a leitura das
 * falas da IA (`sent_via='ai'`) e a da resposta de gente (`sent_via in (...)`)
 * precisam devolver coisas diferentes, senão os casos medem a si mesmos.
 */
function banco(c: Cenario) {
  return {
    from(tabela: string) {
      if (tabela === "messages") {
        const filtros: Array<[string, string, unknown]> = [];
        const cadeia: Record<string, unknown> = {
          select: () => cadeia,
          eq: (coluna: string, valor: unknown) => {
            filtros.push(["eq", coluna, valor]);
            return cadeia;
          },
          in: (coluna: string, valores: unknown[]) => {
            filtros.push(["in", coluna, valores]);
            return cadeia;
          },
          order: () => cadeia,
          limit: (n: number) => {
            let linhas = [...c.mensagens];
            for (const [op, coluna, valor] of filtros) {
              if (coluna === "organization_id" || coluna === "conversation_id") continue;
              linhas = linhas.filter((m) => {
                const v = (m as unknown as Record<string, unknown>)[coluna];
                return op === "in" ? (valor as unknown[]).includes(v ?? null) : v === valor;
              });
            }
            linhas.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
            const data = linhas.slice(0, n).map((m) => ({
              created_at: m.created_at,
              status: m.status ?? "sent",
              type: m.type ?? "text",
              metadata: m.metadata ?? null,
              body: "oi",
            }));
            return Object.assign(Promise.resolve({ data, error: null }), {
              maybeSingle: async () => ({ data: data[0] ?? null, error: null }),
            });
          },
        };
        return cadeia;
      }
      if (tabela === "conversations") {
        const cadeia: Record<string, unknown> = {
          select: () => cadeia,
          eq: () => cadeia,
          maybeSingle: async () =>
            c.erroNaConversa
              ? { data: null, error: { message: "PostgREST fora" } }
              : {
                  data: {
                    last_inbound_at: c.lastInboundAt,
                    channel_session_id: c.canal === undefined ? CANAL : c.canal,
                  },
                  error: null,
                },
        };
        return cadeia;
      }
      throw new Error(`tabela inesperada: ${tabela}`);
    },
  } as never;
}

const ENTRADA = {
  organizationId: ORG,
  conversationId: CONVERSA,
  contactId: "22222222-2222-4222-8222-222222222222",
  reason: "low_confidence",
};

const horasAtras = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
const minutosAtras = (m: number) => new Date(Date.now() - m * 60 * 1000).toISOString();
const diasAtras = (d: number) => horasAtras(d * 24);

const falaDaIa = (created_at: string): Mensagem => ({
  direction: "outbound",
  sent_via: "ai",
  created_at,
  metadata: { ai_actor_id: "agent-engine" },
});
const falaDoCliente = (created_at: string): Mensagem => ({ direction: "inbound", created_at, status: "delivered" });
/** Resposta de uma PESSOA — Inbox (`user`/`crm`) ou aparelho conectado (`external_device`). */
const falaHumana = (created_at: string, sent_via = "user"): Mensagem => ({
  direction: "outbound",
  sent_via,
  created_at,
});
const avisoAnterior = (created_at: string, status = "sent"): Mensagem => ({
  direction: "outbound",
  sent_via: "ai",
  created_at,
  status,
  metadata: { aviso_de_escalacao: true, handoff_reason: "low_confidence" },
});

beforeEach(() => {
  enviar.mockReset();
  enviar.mockResolvedValue({ status: "sent", error_code: null });
  janela.mockReset();
  janela.mockResolvedValue(null);
});

describe("(a) passagem sem mensagem nova do cliente não toca o canal", () => {
  it("conversa já respondida por uma pessoa — o caso de 16/11 22:19: ZERO chamada de envio", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(diasAtras(3.3)), falaHumana(diasAtras(2.2))], lastInboundAt: diasAtras(3.35) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: false, porque: "sem_mensagem_nova_do_cliente" });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("entrada e resposta humana no MESMO instante são empate, não espera: não avisa", async () => {
    const instante = horasAtras(1);
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(2)), falaHumana(instante, "external_device")], lastInboundAt: instante }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: false, porque: "sem_mensagem_nova_do_cliente" });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("contato que nunca escreveu não tem a quem responder", async () => {
    const r = await avisarLeadDoCrm(banco({ mensagens: [falaDaIa(horasAtras(2))], lastInboundAt: null }), ENTRADA);
    expect(r).toEqual({ avisado: false, porque: "sem_mensagem_nova_do_cliente" });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("falha de leitura da conversa não vira 'pode mandar' (fail-closed), e o motivo nomeia a leitura", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(2))], lastInboundAt: null, erroNaConversa: true }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: false, porque: "espera_do_cliente_nao_lida" });
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe("(b) cliente esperando continua avisando", () => {
  it("cliente falou e ninguém respondeu: a frase sai, uma vez", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(4))], lastInboundAt: horasAtras(0.2) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: true });
    expect(enviar).toHaveBeenCalledTimes(1);
    const [, , corpo] = enviar.mock.calls[0] as [unknown, unknown, { metadata: Record<string, unknown> }];
    expect(corpo.metadata).toMatchObject({ aviso_de_escalacao: true, handoff_reason: "low_confidence" });
  });

  it("o aviso em si não cria a 'espera' que legitima o próximo: só o cliente cria", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [avisoAnterior(horasAtras(30)), falaDaIa(horasAtras(40))], lastInboundAt: horasAtras(40) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: false, porque: "sem_mensagem_nova_do_cliente" });
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe("(c) a segunda passagem não repete o aviso já registrado", () => {
  it("aviso entregue há 1 h + cliente escrevendo de novo: não sai outro", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [avisoAnterior(horasAtras(1)), falaDaIa(horasAtras(2))], lastInboundAt: horasAtras(0.1) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: true });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("aviso na fila (canal fora) também não vira um segundo aviso", async () => {
    const r = await avisarLeadDoCrm(
      banco({
        mensagens: [avisoAnterior(horasAtras(1), "queued"), falaDaIa(horasAtras(2))],
        lastInboundAt: horasAtras(0.1),
      }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: false, porque: "aviso_ja_enviado_na_janela" });
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe("(d) fora de turno, a janela de horário do canal manda", () => {
  for (const origem of ["mcp_externo", "caso_escalado"] as const) {
    it(`${origem} fora da janela: o cliente não recebe nada, e o canal consultado é o da conversa`, async () => {
      janela.mockResolvedValue(new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString());
      const r = await avisarLeadDoCrm(
        banco({ mensagens: [falaDaIa(horasAtras(2))], lastInboundAt: horasAtras(3) }),
        { ...ENTRADA, origem },
      );
      expect(r).toEqual({ avisado: false, porque: "fora_da_janela_de_envio" });
      expect(enviar).not.toHaveBeenCalled();
      expect(janela).toHaveBeenCalledTimes(1);
      expect(janela.mock.calls[0]?.[1]).toBe(ORG);
      expect(janela.mock.calls[0]?.[2]).toBe(CANAL);
    });
  }

  it("dentro da janela, o mesmo caminho avisa normalmente", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(2))], lastInboundAt: horasAtras(3) }),
      { ...ENTRADA, origem: "mcp_externo" },
    );
    expect(r).toEqual({ avisado: true });
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("a janela não é consultada para quem está EM turno: cliente esperando às 22h recebe o aviso", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(1))], lastInboundAt: horasAtras(0.2) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: true });
    expect(janela).not.toHaveBeenCalled();
  });
});

describe("(f) a passagem logo depois da fala do automático continua avisando", () => {
  it("o agente perguntou o e-mail (a saída mais nova é a dele): a frase SAI pelo sentimento", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDoCliente(minutosAtras(3)), falaDaIa(minutosAtras(1))], lastInboundAt: minutosAtras(3) }),
      { ...ENTRADA, reason: "low_sentiment" },
    );
    expect(r).toEqual({ avisado: true });
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("reação, aviso de sistema e histórico importado da equipe não são resposta: a frase SAI", async () => {
    for (const naoResposta of [
      { ...falaHumana(minutosAtras(1), "external_device"), type: "reaction" },
      { ...falaHumana(minutosAtras(1), "crm"), type: "system" },
      { ...falaHumana(minutosAtras(1), "external_device"), metadata: { importada_do_historico: true } },
    ] as Mensagem[]) {
      enviar.mockClear();
      const r = await avisarLeadDoCrm(
        banco({ mensagens: [falaDaIa(minutosAtras(4)), falaDoCliente(minutosAtras(3)), naoResposta], lastInboundAt: minutosAtras(3) }),
        { ...ENTRADA, reason: "low_sentiment" },
      );
      expect(r, JSON.stringify(naoResposta)).toEqual({ avisado: true });
      expect(enviar).toHaveBeenCalledTimes(1);
    }
  });

  it("o eco do NOSSO envio gravado como `external_device` (com a marca de eco) não é resposta de gente: a frase SAI", async () => {
    // A IA respondeu; o eco dessa resposta perdeu a corrida com a deduplicação e
    // a ingestão o gravou como mensagem do aparelho, marcada `eco_de_envio_nosso`.
    const ecoDaIa: Mensagem = { ...falaHumana(minutosAtras(1), "external_device"), metadata: { eco_de_envio_nosso: true } };
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDoCliente(minutosAtras(3)), falaDaIa(minutosAtras(1)), ecoDaIa], lastInboundAt: minutosAtras(3) }),
      { ...ENTRADA, reason: "low_sentiment" },
    );
    expect(r).toEqual({ avisado: true });
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("MCP numa conversa parada há dias e já respondida por uma pessoa: NÃO avisa, nem consulta a hora", async () => {
    const r = await avisarLeadDoCrm(
      banco({
        mensagens: [falaDaIa(diasAtras(3.3)), falaHumana(diasAtras(2.2), "external_device")],
        lastInboundAt: diasAtras(3.35),
      }),
      { ...ENTRADA, origem: "mcp_externo" },
    );
    expect(r).toEqual({ avisado: false, porque: "sem_mensagem_nova_do_cliente" });
    expect(enviar).not.toHaveBeenCalled();
    expect(janela).not.toHaveBeenCalled();
  });
});

describe("(g) o aviso só sai dentro de 24 h da última mensagem do cliente", () => {
  it("cliente calado há 3 dias, só a IA respondeu, passagem pelo MCP externo: NÃO avisa", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(diasAtras(3.1))], lastInboundAt: diasAtras(3) }),
      { ...ENTRADA, origem: "mcp_externo" },
    );
    expect(r).toEqual({ avisado: false, porque: "cliente_sem_mensagem_recente" });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("23 h ainda avisa", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(26))], lastInboundAt: horasAtras(23) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: true });
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("24 h exatas já fechou a janela: NÃO avisa", async () => {
    const r = await avisarLeadDoCrm(
      banco({ mensagens: [falaDaIa(horasAtras(26))], lastInboundAt: horasAtras(24) }),
      ENTRADA,
    );
    expect(r).toEqual({ avisado: false, porque: "cliente_sem_mensagem_recente" });
    expect(enviar).not.toHaveBeenCalled();
  });
});
