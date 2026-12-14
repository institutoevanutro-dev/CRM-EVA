import { describe, expect, it, vi } from "vitest";

import { PRAZO_DO_SILENCIO_MS, pausarIaPorAtendimentoManual } from "./atendimento-manual";
import { decidirElegibilidade, normalizarInstante } from "@/lib/ai/elegibilidade/gate";
import { logger } from "@/lib/logger";

const ORG = "11111111-1111-4111-8111-111111111111";
const CONV = "22222222-2222-4222-8222-222222222222";

/**
 * ⚠️ RELÓGIO INJETADO, DE PROPÓSITO.
 *
 * Esta casa já pagou o erro de "dois relógios no teste": o instante capturado no
 * processo é futuro para o `now()` do banco, e a comparação falha de vez em
 * quando sozinha. Todo caso daqui passa `agora` explicitamente e faz contas
 * contra ESSE instante — nenhuma asserção depende de `Date.now()`.
 */
const T0 = new Date("2026-09-03T14:00:00.000Z");

/**
 * Dublê do supabase-js que registra os UPDATEs em `conversations`.
 * `silencedUntil` alimenta o SELECT inicial.
 */
function adminStub(
  silencedUntil: string | null,
  falhas: { leitura?: string; escrita?: string } = {},
  linhasAfetadas = 1,
) {
  const updates: Array<Record<string, unknown>> = [];
  const chain = {
    select: () => chain,
    update: (patch: Record<string, unknown>) => {
      updates.push(patch);
      return chain;
    },
    eq: () => chain,
    // A escrita condicional (portada do original, #5964/#5981) usa `.or()` e
    // `.is()`: aqui o dublê só registra o patch; quem mede o EFEITO dos filtros
    // é `adminComLinha`, abaixo.
    or: () => chain,
    is: () => chain,
    maybeSingle: () =>
      Promise.resolve(
        falhas.leitura
          ? { data: null, error: { message: falhas.leitura } }
          : { data: { bot_silenced_until: silencedUntil }, error: null },
      ),
    // O UPDATE termina com `select("id")`: a resposta traz as LINHAS afetadas.
    // `linhasAfetadas: 0` simula o `error: null` que não tocou em nada.
    then: (r: (v: unknown) => unknown) =>
      Promise.resolve({
        data: falhas.escrita ? null : Array.from({ length: linhasAfetadas }, (_, i) => ({ id: `linha-${i}` })),
        error: falhas.escrita ? { message: falhas.escrita } : null,
      }).then(r),
  };
  return { admin: { from: vi.fn(() => chain) } as never, updates };
}

/**
 * Dublê com RESPOSTAS EM SEQUÊNCIA: cada escrita em `conversations` consome o
 * próximo número de `linhas`, e cada leitura de `conversations` o próximo item de
 * `leituras`. A tabela `organizations` (ajuste da pausa) responde vazia.
 */
function adminSequencia({ linhas, leituras }: { linhas: number[]; leituras: Array<Record<string, unknown> | null> }) {
  const updates: Array<Record<string, unknown>> = [];
  const org = { select: () => org, eq: () => org, maybeSingle: () => Promise.resolve({ data: null, error: null }) };
  const conv = {
    select: () => conv,
    update: (patch: Record<string, unknown>) => (updates.push(patch), conv),
    eq: () => conv,
    or: () => conv,
    is: () => conv,
    maybeSingle: () => Promise.resolve({ data: leituras.shift() ?? null, error: null }),
    then: (r: (v: unknown) => unknown) =>
      Promise.resolve({
        data: Array.from({ length: linhas.shift() ?? 0 }, (_, i) => ({ id: `linha-${i}` })),
        error: null,
      }).then(r),
  };
  return { admin: { from: (t: string) => (t === "organizations" ? org : conv) } as never, updates };
}

/** O instante que a chamada gravou em `bot_silenced_until`. */
function silenciadaAte(patch: Record<string, unknown>): Date {
  return new Date(String(patch.bot_silenced_until));
}

/**
 * "A IA está calada nesta conversa, no instante `quando`?" — perguntado ao
 * MOTOR, `decidirElegibilidade`, e não a uma comparação de datas reescrita aqui.
 * É o que o `inbound-turn`, o drain e o handoff consultam de verdade: uma cópia
 * da regra no teste ficaria verde no dia em que a produção mudasse.
 *
 * `modo: "open"` isola a variável — com o gate aberto, o ÚNICO motivo de
 * bloqueio possível é o silêncio que este módulo grava.
 */
function iaCaladaEm(ate: Date, quando: Date): boolean {
  const d = decidirElegibilidade({
    contatoOculto: false,
    modo: "open",
    forceHuman: false,
    contatoInterno: false,
    botSilencedUntil: normalizarInstante(ate.toISOString()),
    assigneeKind: null,
    aiAuthorizedAt: null,
    preGoLiveAtivo: false,
    numeroDeTesteAutorizado: false,
    agora: quando,
    ttlMs: 21 * 24 * 60 * 60 * 1000,
  });
  return !d.permite && d.motivo === "conversa_silenciada";
}

describe("pausarIaPorAtendimentoManual — as duas pontas do prazo", () => {
  it("PONTA A: logo depois da fala humana, a conversa ESTÁ silenciada", async () => {
    const { admin, updates } = adminStub(null);
    const pausou = await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });

    expect(pausou).toBe(true);
    expect(updates).toHaveLength(1);
    // Um segundo depois da fala humana o motor ainda vê a conversa calada.
    const umSegundoDepois = new Date(T0.getTime() + 1000);
    expect(iaCaladaEm(silenciadaAte(updates[0]!), umSegundoDepois)).toBe(true);
  });

  it("PONTA B: passado o prazo, o silêncio ACABA e a IA volta sozinha", async () => {
    const { admin, updates } = adminStub(null);
    await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });

    const umSegundoAntesDeVencer = new Date(T0.getTime() + PRAZO_DO_SILENCIO_MS - 1000);
    const umSegundoDepoisDeVencer = new Date(T0.getTime() + PRAZO_DO_SILENCIO_MS + 1000);
    expect(iaCaladaEm(silenciadaAte(updates[0]!), umSegundoAntesDeVencer)).toBe(true);
    expect(iaCaladaEm(silenciadaAte(updates[0]!), umSegundoDepoisDeVencer)).toBe(false);
  });

  it("o prazo gravado é EXATAMENTE agora + PRAZO_DO_SILENCIO_MS — nunca 'infinity'", async () => {
    const { admin, updates } = adminStub(null);
    await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });

    expect(updates[0]!.bot_silenced_until).not.toBe("infinity");
    expect(silenciadaAte(updates[0]!).getTime()).toBe(T0.getTime() + PRAZO_DO_SILENCIO_MS);
  });
});

describe("pausarIaPorAtendimentoManual — cada fala humana RENOVA o prazo", () => {
  it("segunda mensagem 30 min depois empurra o vencimento para 30 min + o prazo", async () => {
    // Silêncio em vigor: gravado em T0, vence em T0 + PRAZO.
    const primeiroVencimento = new Date(T0.getTime() + PRAZO_DO_SILENCIO_MS);
    const trintaMinDepois = new Date(T0.getTime() + 30 * 60 * 1000);

    const { admin, updates } = adminStub(primeiroVencimento.toISOString());
    const renovou = await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: trintaMinDepois,
    });

    expect(renovou).toBe(true);
    expect(updates).toHaveLength(1);
    expect(silenciadaAte(updates[0]!).getTime()).toBe(
      trintaMinDepois.getTime() + PRAZO_DO_SILENCIO_MS,
    );
    // O que a renovação COMPRA: no instante em que o silêncio antigo venceria, a
    // conversa continua calada — a IA não volta no meio do atendimento humano.
    expect(iaCaladaEm(silenciadaAte(updates[0]!), primeiroVencimento)).toBe(true);
  });

  it("o rastro de handoff acompanha a renovação (last_handoff_at = a ÚLTIMA fala)", async () => {
    const trintaMinDepois = new Date(T0.getTime() + 30 * 60 * 1000);
    const { admin, updates } = adminStub(new Date(T0.getTime() + PRAZO_DO_SILENCIO_MS).toISOString());
    await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: trintaMinDepois,
    });

    expect(updates[0]!.last_handoff_at).toBe(trintaMinDepois.toISOString());
    expect(String(updates[0]!.last_handoff_reason)).toMatch(/Atendimento manual/);
  });
});

/**
 * Portado de `tests/unit/silenciar-bot-retomada-humana.test.ts`, que morreu junto
 * com `silenciarBotPorRetomadaHumana` quando os dois caminhos viraram um só. A
 * lacuna que aqueles casos guardam foi medida em produção (tenant YADEA): um
 * humano respondeu direto pelo WhatsApp, o bot não foi silenciado, e na mensagem
 * seguinte do lead voltou a rodar sozinho, alucinando sobre algo que só o humano
 * tinha tratado (PIX). A rede continua armada, agora em cima do helper novo.
 */
/**
 * Dublê que distingue as duas tabelas: `organizations` devolve o ajuste (ou
 * falha), `conversations` devolve o silêncio em vigor e registra o UPDATE.
 */
function adminComAjuste(
  ajuste: { settings?: unknown; timezone?: string; falha?: "erro" | "excecao" },
  silencedUntil: string | null = null,
) {
  const updates: Array<Record<string, unknown>> = [];
  const conv = {
    select: () => conv,
    update: (patch: Record<string, unknown>) => (updates.push(patch), conv),
    eq: () => conv,
    or: () => conv,
    is: () => conv,
    maybeSingle: () => Promise.resolve({ data: { bot_silenced_until: silencedUntil }, error: null }),
    // O UPDATE termina com `select("id")`: uma linha afetada é a pausa gravada.
    then: (r: (v: unknown) => unknown) => Promise.resolve({ data: [{ id: CONV }], error: null }).then(r),
  };
  const org = {
    select: () => org,
    eq: () => org,
    maybeSingle: () => {
      if (ajuste.falha === "excecao") return Promise.reject(new Error("rede caiu"));
      if (ajuste.falha === "erro") return Promise.resolve({ data: null, error: { message: "timeout" } });
      return Promise.resolve({ data: { settings: ajuste.settings, timezone: ajuste.timezone ?? null }, error: null });
    },
  };
  return { admin: { from: (t: string) => (t === "organizations" ? org : conv) } as never, updates };
}

/**
 * A pausa tem que ser OBSERVÁVEL (#534 do original). O supabase-js devolve
 * `error: null` quando o UPDATE não casa linha nenhuma; sem conferir as linhas
 * afetadas, a função dizia "pausei" sem ter gravado.
 */
describe("pausarIaPorAtendimentoManual — a pausa precisa ser OBSERVÁVEL (#534)", () => {
  it("update sem linha afetada, duas vezes, NÃO é pausa: repete UMA vez e falha com corrida_persistente", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    try {
      const { admin, updates } = adminStub(null, {}, 0);
      const pausou = await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 });

      expect(pausou).toBe(false);
      expect(updates).toHaveLength(2);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("nenhuma linha afetada"),
        expect.objectContaining({ rows: 0 }),
      );
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining("PAUSA NÃO GARANTIDA"),
        expect.objectContaining({ motivo: "corrida_persistente", tentativas: 2 }),
      );
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });

  /**
   * PR #4296 do original: zero linhas na primeira escrita com a conversa AINDA
   * lá é corrida — a segunda escrita pega e a IA fica pausada.
   */
  it("corrida: a primeira escrita não pega, a segunda pega — IA pausada", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    try {
      const { admin, updates } = adminSequencia({ linhas: [0, 1], leituras: [{ bot_silenced_until: null }, { id: CONV }] });
      const pausou = await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 });

      expect(pausou).toBe(true);
      expect(updates).toHaveLength(2);
      expect(silenciadaAte(updates[1]!).getTime()).toBe(T0.getTime() + PRAZO_DO_SILENCIO_MS);
    } finally {
      warn.mockRestore();
    }
  });

  it("conversa que sumiu: relê, não repete a escrita e falha com conversa_inexistente", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    try {
      const { admin, updates } = adminSequencia({ linhas: [0], leituras: [{ bot_silenced_until: null }, null] });
      const pausou = await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 });

      expect(pausou).toBe(false);
      expect(updates).toHaveLength(1);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining("PAUSA NÃO GARANTIDA"),
        expect.objectContaining({ motivo: "conversa_inexistente" }),
      );
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });

  it("uma linha afetada é pausa de verdade: grava e devolve true", async () => {
    const { admin, updates } = adminStub(null, {}, 1);
    const pausou = await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 });

    expect(pausou).toBe(true);
    expect(updates).toHaveLength(1);
  });
});

const DUAS_HORAS = { atendimento: { pausa_ia_resposta_humana_min: 120 } };
const MIN = 60 * 1000;

describe("pausarIaPorAtendimentoManual — o prazo é o AJUSTE da organização", () => {
  it("organização com 120 min: grava agora + 120 min", async () => {
    const { admin, updates } = adminComAjuste({ settings: DUAS_HORAS });
    expect(await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 })).toBe(true);
    expect(silenciadaAte(updates[0]!).getTime()).toBe(T0.getTime() + 120 * MIN);
  });

  it("cada fala humana renova pelo prazo da organização", async () => {
    const { admin, updates } = adminComAjuste({ settings: DUAS_HORAS }, new Date(T0.getTime() + 120 * MIN).toISOString());
    const depois = new Date(T0.getTime() + 30 * MIN);
    expect(await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: depois })).toBe(true);
    expect(silenciadaAte(updates[0]!).getTime()).toBe(depois.getTime() + 120 * MIN);
  });

  it("com 24 horas configuradas, ainda assim não encurta o handoff formal nem um silêncio maior", async () => {
    const dia = { atendimento: { pausa_ia_resposta_humana_min: 1440 } };
    const formal = adminComAjuste({ settings: dia }, "infinity");
    expect(await pausarIaPorAtendimentoManual(formal.admin, { organizationId: ORG, conversationId: CONV, agora: T0 })).toBe(false);
    expect(formal.updates).toEqual([]);

    const maior = adminComAjuste({ settings: DUAS_HORAS }, new Date(T0.getTime() + 180 * MIN).toISOString());
    expect(await pausarIaPorAtendimentoManual(maior.admin, { organizationId: ORG, conversationId: CONV, agora: T0 })).toBe(false);
    expect(maior.updates).toEqual([]);
  });

  it.each([
    ["sem o ajuste", { settings: {} }],
    ["ajuste fora da faixa", { settings: { atendimento: { pausa_ia_resposta_humana_min: 99999 } } }],
    ["leitura do ajuste com erro", { falha: "erro" as const }],
    ["leitura do ajuste lançando", { falha: "excecao" as const }],
  ])("%s: a pausa ACONTECE mesmo assim, com o padrão de 5 min", async (_nome, ajuste) => {
    const { admin, updates } = adminComAjuste(ajuste);
    expect(await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 })).toBe(true);
    expect(silenciadaAte(updates[0]!).getTime()).toBe(T0.getTime() + 5 * MIN);
  });
});

describe("pausarIaPorAtendimentoManual — modo 'fim do dia seguinte' ligado", () => {
  const LIGADO = { atendimento: { ia_volta_apos_equipe: "fim_do_dia_seguinte", pausa_ia_resposta_humana_min: 120 } };

  it("equipe responde pelo celular às 17:11 (BRT): a IA fica fora até 05/11 00:00 local, não 2 h", async () => {
    const { admin, updates } = adminComAjuste({ settings: LIGADO, timezone: "America/Sao_Paulo" });
    const agora = new Date("2026-11-03T20:11:00Z");
    expect(await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora })).toBe(true);
    expect(silenciadaAte(updates[0]!).toISOString()).toBe("2026-11-05T03:00:00.000Z");
  });

  it("nova fala no dia seguinte renova até o fim do dia seguinte A ELA", async () => {
    const { admin, updates } = adminComAjuste({ settings: LIGADO, timezone: "America/Sao_Paulo" }, "2026-11-05T03:00:00.000Z");
    const agora = new Date("2026-11-04T13:00:00Z");
    expect(await pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora })).toBe(true);
    expect(silenciadaAte(updates[0]!).toISOString()).toBe("2026-11-06T03:00:00.000Z");
  });
});

describe("pausarIaPorAtendimentoManual — nunca ENCURTA um silêncio maior", () => {
  it("'infinity' (handoff formal, alguém clicou em assumir) NUNCA é encurtado", async () => {
    const { admin, updates } = adminStub("infinity");
    const pausou = await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });
    expect(pausou).toBe(false);
    expect(updates).toHaveLength(0);
  });

  it("janela mais longa já em vigor (ex.: 6h) não regride para o prazo padrão", async () => {
    const daquiA6h = new Date(T0.getTime() + 6 * 60 * 60 * 1000).toISOString();
    const { admin, updates } = adminStub(daquiA6h);
    const pausou = await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });
    expect(pausou).toBe(false);
    expect(updates).toHaveLength(0);
  });

  it("silêncio já VENCIDO é estendido de novo (é o caso do dia seguinte)", async () => {
    const jaPassou = new Date(T0.getTime() - 60_000).toISOString();
    const { admin, updates } = adminStub(jaPassou);
    const pausou = await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });
    expect(pausou).toBe(true);
    expect(silenciadaAte(updates[0]!).getTime()).toBe(T0.getTime() + PRAZO_DO_SILENCIO_MS);
  });
});

describe("pausarIaPorAtendimentoManual — o que NÃO grava, e o que não derruba", () => {
  it("NÃO toca ai_authorized_at / force_human / status / assignee_kind", async () => {
    const { admin, updates } = adminStub(null);
    await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });
    const patch = updates[0] ?? {};
    expect(patch).not.toHaveProperty("ai_authorized_at");
    expect(patch).not.toHaveProperty("ai_authorized_reason");
    expect(patch).not.toHaveProperty("force_human");
    expect(patch).not.toHaveProperty("status");
    expect(patch).not.toHaveProperty("assignee_kind");
  });

  it("conversa inexistente → não faz nada", async () => {
    const chain = {
      select: () => chain,
      update: () => chain,
      eq: () => chain,
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
    };
    const admin = { from: vi.fn(() => chain) } as never;
    const pausou = await pausarIaPorAtendimentoManual(admin, {
      organizationId: ORG,
      conversationId: CONV,
      agora: T0,
    });
    expect(pausou).toBe(false);
  });

  it("falha de LEITURA não lança — best-effort, a ingestão não pode cair", async () => {
    const { admin, updates } = adminStub(null, { leitura: "boom" });
    await expect(
      pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 }),
    ).resolves.toBe(false);
    expect(updates).toHaveLength(0);
  });

  it("falha de ESCRITA não lança — best-effort, a ingestão não pode cair", async () => {
    const { admin } = adminStub(null, { escrita: "boom" });
    await expect(
      pausarIaPorAtendimentoManual(admin, { organizationId: ORG, conversationId: CONV, agora: T0 }),
    ).resolves.toBe(false);
  });

  /**
   * O VALOR é decisão de produto, e por isso é vigiado aqui em vez de ficar só
   * na prosa: os outros casos importam a constante e passariam com qualquer
   * número, então nenhum deles reprovaria uma volta silenciosa para 60 min.
   *
   * 5 minutos foi medido: numa clínica cuja recepção atende pelo celular, o
   * prazo de 60 min deixou as 13 conversas do dia silenciadas ao mesmo tempo e
   * o agente não pegou nenhuma — o prazo renovava antes de vencer. Quem quiser
   * atender demorado usa o handoff FORMAL, que não vence.
   */
  it("o PADRÃO é 5 minutos — mudar exige mudar este teste junto", () => {
    expect(PRAZO_DO_SILENCIO_MS).toBe(5 * 60 * 1000);
  });
});

/**
 * A pausa do atendimento manual é uma ESCRITA CONDICIONAL ao estado lido.
 * Portado do original (DeskcommCRM, PRs #5964 e #5981).
 *
 * Entre a leitura e a escrita há idas ao banco. No meio, outro caminho pode
 * gravar uma pausa SEM PRAZO (`'infinity'` de uma integração ou de um
 * "Assumir"), ou alguém pode clicar em "Devolver" (silêncio `null` + marca nova
 * em `metadata.ia_retomada.em`). A gravação atrasada desfazia as duas decisões.
 *
 * `adminComLinha` guarda o ESTADO da linha e aplica `.or()` e o filtro da marca
 * de verdade, como o PostgREST: as asserções são sobre o valor FINAL gravado.
 * `duranteAPrimeiraEscrita` é o instante exato entre a leitura e a escrita.
 */
function adminComLinha(
  inicial: { bot_silenced_until: string | null; last_handoff_reason?: string | null; retomada_em?: string | null },
  duranteAPrimeiraEscrita?: (definir: (patch: Record<string, unknown>) => void) => void,
) {
  const linha: Record<string, unknown> = { retomada_em: null, ...inicial };
  const patches: Array<Record<string, unknown>> = [];
  let escritas = 0;
  let filtro: string | null = null;
  let filtroDaRetomada: { valor: string | null } | null = null;

  const instante = (v: unknown): number | null =>
    typeof v !== "string" ? null : v === "infinity" ? Number.POSITIVE_INFINITY : new Date(v).getTime();

  const casa = (): boolean => {
    if (filtroDaRetomada !== null && (linha.retomada_em ?? null) !== filtroDaRetomada.valor) return false;
    if (filtro === null) return true;
    return filtro.split(",").some((termo) => {
      const [coluna, operador, ...resto] = termo.split(".");
      if (coluna !== "bot_silenced_until") return false;
      const bruto = resto.join(".").replace(/^"|"$/g, "");
      if (operador === "is") return (linha.bot_silenced_until === null) === (bruto === "null");
      const a = instante(linha.bot_silenced_until);
      const b = instante(bruto);
      return a !== null && b !== null && operador === "lt" && a < b;
    });
  };

  const chain = {
    select: () => chain,
    eq: (coluna: string, valor: unknown) => {
      if (coluna === "metadata->ia_retomada->>em") filtroDaRetomada = { valor: String(valor) };
      return chain;
    },
    or: (expr: string) => ((filtro = expr), chain),
    is: (coluna: string, valor: null) => {
      if (coluna === "metadata->ia_retomada->>em") filtroDaRetomada = { valor };
      return chain;
    },
    update: (patch: Record<string, unknown>) => {
      patches.push(patch);
      escritas += 1;
      filtro = null;
      filtroDaRetomada = null;
      if (escritas === 1 && duranteAPrimeiraEscrita) duranteAPrimeiraEscrita((outro) => Object.assign(linha, outro));
      return chain;
    },
    maybeSingle: () => Promise.resolve({ data: { id: CONV, ...linha }, error: null }),
    then: (r: (v: unknown) => unknown) => {
      const casou = casa();
      if (casou) Object.assign(linha, patches[patches.length - 1]);
      return Promise.resolve({ data: casou ? [{ id: CONV }] : [], error: null }).then(r);
    },
  };
  const organizacao = {
    select: () => organizacao,
    eq: () => organizacao,
    maybeSingle: () => Promise.resolve({ data: { settings: {} }, error: null }),
  };
  const admin = { from: vi.fn((t: string) => (t === "organizations" ? organizacao : chain)) } as never;
  return { admin, linha, patches };
}

const motivosDoLog = (info: { mock: { calls: unknown[][] } }) =>
  info.mock.calls.map(([, ctx]) => (ctx as { motivo?: string } | undefined)?.motivo);

describe("pausa do atendimento manual — ESCRITA CONDICIONAL ao estado lido", () => {
  const entrada = { organizationId: ORG, conversationId: CONV, agora: T0 };

  it("o 'infinity' de outro caminho, gravado no meio, NÃO vira o prazo da empresa", async () => {
    const info = vi.spyOn(logger, "info");
    const { admin, linha } = adminComLinha({ bot_silenced_until: null }, (definir) =>
      definir({ bot_silenced_until: "infinity", last_handoff_reason: "requested_human" }),
    );
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(false);
    expect(linha.bot_silenced_until).toBe("infinity");
    expect(linha.last_handoff_reason).toBe("requested_human");
    expect(motivosDoLog(info)).toContain("silencio_mudou_no_meio");
    info.mockRestore();
  });

  it("janela MAIOR gravada no meio também não regride (6h continua 6h)", async () => {
    const daquiA6h = new Date(T0.getTime() + 6 * 60 * 60 * 1000).toISOString();
    const { admin, linha } = adminComLinha({ bot_silenced_until: null }, (definir) =>
      definir({ bot_silenced_until: daquiA6h }),
    );
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(false);
    expect(linha.bot_silenced_until).toBe(daquiA6h);
  });

  it("sem ninguém mexer no meio, a pausa por tempo continua valendo", async () => {
    const { admin, linha } = adminComLinha({ bot_silenced_until: null });
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(true);
    expect(linha.bot_silenced_until).toBe(new Date(T0.getTime() + PRAZO_DO_SILENCIO_MS).toISOString());
  });
});

describe("pausa do atendimento manual — o \"Devolver\" no meio vence", () => {
  const entrada = { organizationId: ORG, conversationId: CONV, agora: T0 };
  const DEVOLVIDA_EM = new Date(T0.getTime() + 1_000).toISOString();
  const devolver = (definir: (patch: Record<string, unknown>) => void) =>
    definir({ bot_silenced_until: null, retomada_em: DEVOLVIDA_EM });

  it("conversa sem silêncio, devolvida no meio: a pausa atrasada NÃO cala a IA de novo, nem repete", async () => {
    const info = vi.spyOn(logger, "info");
    const { admin, linha, patches } = adminComLinha({ bot_silenced_until: null }, devolver);
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(false);
    expect(linha.bot_silenced_until).toBeNull();
    expect(patches).toHaveLength(1);
    expect(motivosDoLog(info)).toContain("devolvida_no_meio");
    info.mockRestore();
  });

  it("silêncio vencido, devolvida no meio: continua sem silêncio", async () => {
    const jaPassou = new Date(T0.getTime() - 60_000).toISOString();
    const { admin, linha } = adminComLinha({ bot_silenced_until: jaPassou }, devolver);
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(false);
    expect(linha.bot_silenced_until).toBeNull();
  });

  it("pausa durável (#off), devolvida no meio: o 'infinity' atrasado também não grava", async () => {
    const { admin, linha } = adminComLinha({ bot_silenced_until: null }, devolver);
    expect(await pausarIaPorAtendimentoManual(admin, { ...entrada, duravel: true })).toBe(false);
    expect(linha.bot_silenced_until).toBeNull();
  });

  it("já devolvida antes e devolvida DE NOVO no meio: a marca nova também vence", async () => {
    const antes = new Date(T0.getTime() - 5 * 60_000).toISOString();
    const { admin, linha } = adminComLinha({ bot_silenced_until: null, retomada_em: antes }, devolver);
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(false);
    expect(linha.bot_silenced_until).toBeNull();
  });

  it("CONTROLE: devolução ANTES da leitura não impede a pausa da fala que veio depois", async () => {
    const antes = new Date(T0.getTime() - 5 * 60_000).toISOString();
    const { admin, linha } = adminComLinha({ bot_silenced_until: null, retomada_em: antes });
    expect(await pausarIaPorAtendimentoManual(admin, entrada)).toBe(true);
    expect(linha.bot_silenced_until).toBe(new Date(T0.getTime() + PRAZO_DO_SILENCIO_MS).toISOString());
  });
});
