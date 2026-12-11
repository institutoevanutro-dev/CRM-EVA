/**
 * A FRASE QUE O CLIENTE LÊ QUANDO A IA SAI DE CAMPO — e a conta que a mantém viva.
 *
 * O defeito que este arquivo prende foi MEDIDO em produção, não deduzido
 * (2026-08-26, duas conversas na mesma hora): as duas passagens para humano do
 * repo silenciavam o automático sem dizer nada a quem estava do outro lado. Numa
 * delas o agente tinha acabado de PERGUNTAR o e-mail do cliente; ele respondeu
 * para o vazio.
 *
 * Há três coisas a prender aqui, e só a primeira é óbvia:
 *
 *   1. o texto certo para cada motivo e cada estado da equipe;
 *   2. que quem pediu para PARAR não recebe oferta de atendente;
 *   3. **a conta do spinning** — a que reprovou a primeira versão do conserto.
 *      `decideSpinning` veta a candidata quando ela é idêntica ou quase (Jaccard
 *      ≥ 0,8) a 2+ das últimas 20 mensagens DAQUELE NÚMERO, janela que cruza
 *      leads. Com texto fixo, o terceiro cliente a pedir um atendente na mesma
 *      janela receberia silêncio — pelo guardrail. O caso `pior caso real`
 *      abaixo mede isso com a função REAL do gate, e é ele que justifica o
 *      `enforceSpinning: false` em `aviso-de-escalacao.ts`.
 */
import { createHash, randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  ABERTURAS,
  FECHO_DO_OPT_OUT,
  FECHOS,
  foraDoHorario,
  motivoDoAviso,
  textoDoAviso,
  type MotivoDoAviso,
} from "@/lib/escalacao/aviso-ao-lead";
import type { QuemPodeAssumir } from "@/lib/escalacao/disponibilidade";
import {
  decideSpinning,
  hashNormalized,
  normalizeCopy,
} from "@/lib/agent-engine/spinning/engine";
import { SPINNING_DEFAULTS } from "@/lib/agent-engine/spinning/defaults";

/** Lead fixo — o sorteio de variante é por hash, então o texto é reprodutível. */
const LEAD = "11111111-1111-4111-8111-111111111111";

const MOTIVOS: MotivoDoAviso[] = [
  "pediu_humano",
  "suspeita_de_opt_out",
  "orcamento_de_ia",
  "outro",
];
const ESTADOS: Array<{ rotulo: string; quem: QuemPodeAssumir | null }> = [
  { rotulo: "leitura falhou", quem: null },
  { rotulo: "instalação fresca", quem: { disponiveis: 0, total: 0 } },
  { rotulo: "fora de expediente", quem: { disponiveis: 0, total: 3 } },
  { rotulo: "com gente livre", quem: { disponiveis: 2, total: 3 } },
];

describe("motivoDoAviso traduz o que o banco grava", () => {
  it("mapeia os motivos que mudam a frase", () => {
    expect(motivoDoAviso("requested_human")).toBe("pediu_humano");
    expect(motivoDoAviso("suspected_optout")).toBe("suspeita_de_opt_out");
    expect(motivoDoAviso("orcamento_de_ia")).toBe("orcamento_de_ia");
  });

  it("vocabulário ABERTO cai em 'outro', nunca em erro", () => {
    // `last_handoff_reason` recebe texto livre do atendente ao escalar um caso.
    // Um mapa exaustivo obrigaria este módulo a conhecer cada motivo novo para
    // não quebrar — e o desfecho de "não conheço" tem de ser a frase honesta.
    expect(motivoDoAviso("low_sentiment")).toBe("outro");
    expect(motivoDoAviso("legal_mention")).toBe("outro");
    expect(motivoDoAviso("preciso que o financeiro veja isso")).toBe("outro");
    expect(motivoDoAviso("")).toBe("outro");
  });
});

describe("o texto respeita o estado REAL da equipe", () => {
  it("instalação sem ninguém configurado: registra, não promete prazo", () => {
    const t = textoDoAviso("pediu_humano", { disponiveis: 0, total: 0 }, LEAD);
    expect(t).toMatch(/registr|anotad|primeira oportunidade/i);
    expect(t).not.toMatch(/aguard/i);
  });

  it("leitura falhou é tratado como 'não sei' — mesma cautela", () => {
    const semLeitura = textoDoAviso("pediu_humano", null, LEAD);
    const semEquipe = textoDoAviso("pediu_humano", { disponiveis: 0, total: 0 }, LEAD);
    expect(semLeitura).toBe(semEquipe);
  });

  it("equipe existe mas ninguém livre: registra e não convida a aguardar", () => {
    for (let i = 0; i < 30; i++) {
      const t = textoDoAviso("pediu_humano", { disponiveis: 0, total: 3 }, `lead-${i}`);
      expect(t).toMatch(/registrad|anotad|fila/i);
      expect(t).not.toMatch(/aguard|fica por aqui|já te respond/i);
    }
  });

  it("com gente livre: convida a aguardar na conversa", () => {
    const t = textoDoAviso("pediu_humano", { disponiveis: 2, total: 3 }, LEAD);
    expect(t).toMatch(/aguard|fica por aqui/i);
  });

  it("os três estados produzem fechos DIFERENTES", () => {
    // Sem este caso, três ramos colapsados num texto só passariam calados.
    const fechos = new Set(
      ESTADOS.filter((e) => e.rotulo !== "leitura falhou").map((e) =>
        textoDoAviso("pediu_humano", e.quem, LEAD),
      ),
    );
    expect(fechos.size).toBe(3);
  });
});

describe("quem pediu para PARAR não recebe oferta de atendimento", () => {
  it("confirma a parada e não fala em atendente, fila nem espera", () => {
    for (const estado of ESTADOS) {
      const t = textoDoAviso("suspeita_de_opt_out", estado.quem, LEAD);
      expect(t, estado.rotulo).toMatch(/parar|encerro|não mando/i);
      expect(t, estado.rotulo).not.toMatch(/atendente/i);
      expect(t, estado.rotulo).not.toMatch(/aguard|fila/i);
    }
  });

  it("o estado da equipe NÃO muda a frase de opt-out", () => {
    // Ela responde ao pedido da pessoa, não ao expediente do time. Se um fecho
    // de disponibilidade vazasse para cá, o texto viraria "não te mando mais
    // nada… aguarde um instante", que é contraditório.
    const textos = new Set(ESTADOS.map((e) => textoDoAviso("suspeita_de_opt_out", e.quem, LEAD)));
    expect(textos.size).toBe(1);
  });
});

/**
 * Medido em produção (08/10/2026): a IA transferiu para concluir o cadastro de
 * uma consulta já escolhida e a paciente leu "Prefiro não arriscar aqui". O
 * motivo `outro` cobre exatamente esse caso comum, então a frase não pode
 * soar como recusa nem como risco.
 */
describe("o aviso genérico não soa como recusa", () => {
  it("nenhuma redação de 'outro' fala em arriscar ou em não poder", () => {
    const textos = new Set(
      Array.from({ length: 60 }, () => textoDoAviso("outro", { disponiveis: 1, total: 1 }, randomUUID())),
    );
    for (const t of textos) expect(t).not.toMatch(/arrisc|não (posso|consigo)/i);
  });
});

/**
 * Pedido do dono do produto (09/12/2026): a assistente fala PELA CASA, na
 * primeira pessoa. "Já acionei o time", "uma pessoa da equipe", "um atendente
 * humano" faziam parecer que ela não trabalha ali. Este caso varre TODA
 * combinação (motivo × estado × variante) — inclusive a volta conhecida — e
 * reprova o vocabulário de terceiro se ele voltar por qualquer frase.
 */
describe("a assistente fala pela casa, nunca da equipe como terceiro", () => {
  const TERCEIRO = /\b(?:equipe|time|atendentes?|humanos?|uma pessoa|algu[eé]m)\b/i;
  const TODOS: Array<QuemPodeAssumir | null> = [
    ...ESTADOS.map((e) => e.quem),
    { disponiveis: 0, total: 2, volta: "amanhã" },
  ];

  it("nenhuma redação ao paciente cita equipe, time, atendente ou 'alguém'", () => {
    for (const motivo of MOTIVOS) {
      for (const quem of TODOS) {
        for (let i = 0; i < 30; i++) {
          const t = textoDoAviso(motivo, quem, `lead-${i}`);
          expect(t, `${motivo} / ${JSON.stringify(quem)}`).not.toMatch(TERCEIRO);
        }
      }
    }
  });

  it("sabotagem: a régua pega a frase antiga", () => {
    // Sem este caso, uma regex que nunca casa passaria o de cima calada.
    expect("Para seguir com o seu pedido, chamei alguém da equipe.").toMatch(TERCEIRO);
    expect("Passei sua conversa para um atendente humano agora.").toMatch(TERCEIRO);
    expect("Já acionei o time.").toMatch(TERCEIRO);
  });
});

/**
 * Revisão de 09/12/2026. Duas classes de defeito que a régua de vocabulário
 * acima não vê, porque olham a frase INTEIRA e não uma palavra:
 *
 *   - DURAÇÃO prometida ("daqui em diante, sem respostas automáticas"). É falsa
 *     onde a devolução automática está ligada (`handoff_return_after_minutes`
 *     devolve a conversa à IA) e para lembrete/follow-up de texto fixo, que o
 *     `force_human` não cala.
 *   - abertura × fecho que se CONTRADIZEM ou se REPETEM. Abertura e fecho
 *     saem do mesmo hash, então o par sorteado é fixo por índice — mas o
 *     teste percorre TODAS as combinações, para não depender do alinhamento.
 */
describe("abertura diz o ato; fecho diz o estado — em toda combinação", () => {
  const DURACAO = /daqui em diante|a partir (?:daqui|de agora)|sem (?:respostas|mensagens) autom|sem o assistente|continua/i;
  /** O que só o FECHO pode dizer: registro, espera, quem está livre, e promessa da assistente. */
  const SO_DO_FECHO = /registr|anot|aguard|fila|ningu[eé]m|dispon[ií]v|seguimos|direto com a gente|j[aá] te respond|\bvou\b/i;
  const FECHOS_DE_ATENDIMENTO = [
    ...FECHOS.sem_equipe,
    ...FECHOS.fora_de_expediente,
    ...FECHOS.com_equipe,
    ...foraDoHorario("amanhã"),
  ];
  const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const palavras = (t: string) => new Set(semAcento(t).match(/[a-z]{5,}/g) ?? []);
  /** Motivo do conflito entre as duas metades, ou null. */
  function conflito(abertura: string, fecho: string): string | null {
    if (SO_DO_FECHO.test(abertura)) return `abertura invade o fecho: ${abertura}`;
    const repetidas = [...palavras(abertura)].filter((p) => palavras(fecho).has(p));
    return repetidas.length > 0 ? `repete "${repetidas.join(", ")}": ${abertura} | ${fecho}` : null;
  }

  it("nenhuma abertura nem o fecho do opt-out promete duração", () => {
    for (const [motivo, lista] of Object.entries(ABERTURAS)) {
      for (const a of lista) expect(a, motivo).not.toMatch(DURACAO);
    }
    expect(FECHO_DO_OPT_OUT).not.toMatch(DURACAO);
  });

  it("o que se pausa são as RESPOSTAS automáticas, não 'o modo automático'", () => {
    // `force_human` só cala a IA: o lembrete de compromisso continua saindo.
    for (const lista of Object.values(ABERTURAS)) {
      for (const a of lista) expect(a).not.toMatch(/modo autom/i);
    }
  });

  it("fora do opt-out, nenhuma abertura fala de respostas automáticas", () => {
    // Pedido do dono do produto (11/12/2026): "Pausei as respostas automáticas
    // para tratar disso com cuidado" contava ao paciente que era um robô.
    for (const m of MOTIVOS.filter((x) => x !== "suspeita_de_opt_out")) {
      for (const a of ABERTURAS[m]) expect(a, m).not.toMatch(/autom[aá]tic|rob[oô]|\bIA\b|assistente/i);
    }
    // Sabotagem: a régua pega a frase antiga.
    expect("Pausei as respostas automáticas para tratar disso com cuidado.").toMatch(/autom[aá]tic/i);
  });

  it("toda abertura × todo fecho de todo estado: sem contradição nem repetição", () => {
    const motivos = MOTIVOS.filter((m) => m !== "suspeita_de_opt_out");
    for (const m of motivos) {
      for (const a of ABERTURAS[m]) {
        for (const f of FECHOS_DE_ATENDIMENTO) expect(conflito(a, f)).toBeNull();
      }
    }
    for (const a of ABERTURAS.suspeita_de_opt_out) {
      // As aberturas de opt-out dizem "anotado" de propósito (confirmam o
      // pedido); o que não pode é o fecho repetir palavra delas.
      const repetidas = [...palavras(a)].filter((p) => palavras(FECHO_DO_OPT_OUT).has(p));
      expect(repetidas, a).toEqual([]);
      expect(FECHO_DO_OPT_OUT).not.toMatch(/registr|anot/i);
    }
  });

  it("sabotagem: a régua pega as frases da primeira rodada", () => {
    expect("Daqui em diante seguimos com você por aqui, sem respostas automáticas.").toMatch(DURACAO);
    expect(
      conflito(
        "Sem problema. Desliguei as respostas automáticas e a conversa continua direto com a gente.",
        "Agora não temos ninguém disponível; deixei sua solicitação anotada.",
      ),
    ).not.toBeNull();
    expect(conflito("Vou verificar isso com atenção para você.", "Fica por aqui que já te respondemos.")).not.toBeNull();
    expect(
      conflito("Claro! Já passei sua conversa para o nosso atendimento.", "É só aguardar um instante aqui na conversa."),
    ).not.toBeNull();
  });
});

describe("o aviso é determinístico por lead e variado entre leads", () => {
  it("mesmo lead, mesma frase — sempre", () => {
    const a = textoDoAviso("pediu_humano", { disponiveis: 1, total: 1 }, LEAD);
    const b = textoDoAviso("pediu_humano", { disponiveis: 1, total: 1 }, LEAD);
    expect(a).toBe(b);
  });

  /**
   * ⚠️ A primeira versão deste caso pedia `> 1` texto distinto só em
   * `pediu_humano` com equipe livre — e passava VERDE com as variantes de
   * abertura apagadas, porque o FECHO variava sozinho. Sabotagem medida: removi
   * as três aberturas e o arquivo seguiu 14/14.
   *
   * A propriedade que importa não é "o array tem N itens", é **o número não
   * repete UMA frase para todo mundo** — e ela vale para TODO par
   * (motivo, estado), inclusive o de opt-out, cujo fecho é fixo por desenho e
   * portanto só varia se a abertura variar. É este `every` que fecha o buraco.
   */
  it("todo motivo, em todo estado, produz ao menos 3 redações entre leads", () => {
    for (const motivo of MOTIVOS) {
      for (const estado of ESTADOS) {
        const textos = new Set(
          Array.from({ length: 60 }, () => textoDoAviso(motivo, estado.quem, randomUUID())),
        );
        expect(textos.size, `${motivo} / ${estado.rotulo}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("nada do id do lead aparece no texto", () => {
    const id = "abc12345-dead-4beef-8888-000000000001";
    const t = textoDoAviso("outro", null, id);
    expect(t).not.toContain(id);
    expect(t).not.toContain(createHash("sha256").update(id).digest("hex").slice(0, 8));
  });
});

describe("a conta do spinning — por que o gate é desarmado para o aviso", () => {
  /**
   * Simula N escalações seguidas no MESMO número, leads diferentes, e conta
   * quantos avisos o `spinningGate` vetaria se estivesse armado. É a função
   * real do gate, com os knobs default de produção.
   */
  function vetadosComOGateArmado(motivo: MotivoDoAviso, quem: QuemPodeAssumir | null, n: number) {
    const janela: Array<{ normalizedText: string; normalizedHash: string }> = [];
    let vetados = 0;
    for (let i = 0; i < n; i++) {
      const body = textoDoAviso(motivo, quem, `lead-${i}-${LEAD}`);
      if (!decideSpinning({ candidate: body, window: janela, knobs: SPINNING_DEFAULTS }).allow) {
        vetados += 1;
      }
      const norm = normalizeCopy(body);
      janela.unshift({ normalizedText: norm, normalizedHash: hashNormalized(norm) });
    }
    return vetados;
  }

  it("o aviso NÃO é curto o bastante para a isenção automática do gate", () => {
    // `isAllowlisted` isenta corpo com até `allowlistMaxLength` caracteres. Se o
    // aviso coubesse ali, o desarme explícito seria supérfluo — e alguém o
    // removeria. Ele não cabe, e é esta linha que prova.
    for (const m of MOTIVOS) {
      const t = normalizeCopy(textoDoAviso(m, null, LEAD));
      expect(t.length, m).toBeGreaterThan(SPINNING_DEFAULTS.allowlistMaxLength);
    }
  });

  it("com o gate ARMADO, a maioria dos avisos seguidos morreria calada", () => {
    // ISTO é o motivo de `enforceSpinning: false`. Não é hipótese: a primeira
    // versão do conserto tinha só as variantes, e esta conta a reprovou.
    // Se um dia a contagem cair a zero (mais variantes, outros knobs), o
    // desarme pode ser reavaliado — e este teste vermelhecendo é o convite.
    for (const m of MOTIVOS) {
      expect(vetadosComOGateArmado(m, null, 20), m).toBeGreaterThan(5);
    }
  });
});
