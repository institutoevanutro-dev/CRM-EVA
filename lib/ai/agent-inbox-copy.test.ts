import fs from "node:fs";

import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { performHumanHandoff } from "@/lib/agent-engine/agent/human-handoff";
import { DICIONARIO } from "@/lib/i18n/dicionario";
import {
  AVISOS_EM_LINGUAGEM_DE_GENTE,
  copyDaPromessaSemDono,
  kindLabel,
  KIND_LABEL,
  MOTIVO_DO_HANDOFF_EM_FRASE,
  motivoDoHandoffEmFrase,
  SEVERITY_LABEL,
  textoDeGenteDoAviso,
  type PromessaSemDono,
} from "./agent-inbox-copy";

describe("agent-inbox-copy — rótulos leigos dos avisos do runtime", () => {
  it("traduz kinds conhecidos do schema (agent_inbox_items.kind)", () => {
    expect(kindLabel("qr_rescan")).toContain("QR");
    expect(kindLabel("budget_exceeded")).toContain("orçamento");
    expect(kindLabel("handoff")).toContain("pessoa");
  });

  it("o tipo das conversas que precisam de uma pessoa não afirma quem passou nem quem pediu", () => {
    // `kind = 'handoff'` junta a passagem feita pelo assistente, a feita por alguém da
    // equipe (`TITULO_DO_PEDIDO_DA_EQUIPE`) e dois avisos em que ninguém passou nada
    // (mensagem que chegou atrasada, urgência represada pelo limite de envio). "O
    // assistente passou um atendimento para um humano" era falso nos três últimos,
    // na linha de cada aviso da aba Resolvidos.
    expect(kindLabel("handoff")).not.toMatch(/assistente|\bIA\b|passou|cliente|paciente|pediu|solicitou|quer falar/i);
    expect(kindLabel("handoff")).toBe("Conversa que precisa de uma pessoa");
    // O espanhol também: a cerca geral (abaixo) só cobra que a tradução exista.
    expect(DICIONARIO[KIND_LABEL.handoff]?.es).not.toMatch(/asistente|\bIA\b|pasó|cliente|paciente|pidió|solicitó|quiere hablar/i);
  });

  it("kind desconhecido cai no rótulo genérico sem quebrar", () => {
    // "Aviso do sistema", e não "do assistente": o genérico também vale para o
    // tipo `other`, que a sincronia da agenda e outros emissores gravam.
    expect(kindLabel("kind_novo_do_engine")).toBe("Aviso do sistema");
    expect(kindLabel("other")).toBe("Aviso do sistema");
  });

  /**
   * A versão anterior deste teste se chamava "cobre todos os kinds do check
   * constraint" e comparava contra uma **cópia congelada** do CHECK da 0050.
   * Três migrations depois (`followup_dead`, `snooze_expired`,
   * `next_action_ambiguous`) a lista nunca cresceu: o teste continuou verde
   * afirmando cobrir uma fonte da verdade que já não lia. Um teste que copia
   * aquilo que deveria conferir só verifica a si mesmo.
   *
   * A cobertura agora é mecânica e mora em dois lugares que NÃO envelhecem:
   *   compilador → `satisfies Record<InboxKind, string>` em agent-inbox-copy.ts
   *                (kind no tipo sem rótulo = erro de build)
   *   Postgres   → tests/invariants/vocabulario-banco-x-typescript.test.ts
   *                (CHECK do banco × InboxKind, contra banco real)
   * Aqui fica só o que nenhum dos dois vê: se o rótulo é texto útil.
   */
  it("todo rótulo é frase em pt-BR, não o identificador cru", () => {
    const chaves = Object.keys(KIND_LABEL);
    expect(chaves.length).toBeGreaterThan(0);
    for (const k of chaves) {
      const rotulo = KIND_LABEL[k as keyof typeof KIND_LABEL];
      expect(rotulo, `sem rótulo para kind '${k}'`).toBeTruthy();
      expect(rotulo, `rótulo de '${k}' é o próprio identificador`).not.toBe(k);
      expect(rotulo, `rótulo de '${k}' vazou snake_case`).not.toMatch(/[a-z]+_[a-z]+/);
    }
  });

  it("todo rótulo de tipo tem espanhol: a tela o traduz por t(variável), que o guarda de i18n não enxerga", () => {
    // `kindLabel(kind, t)` passa a frase ao tradutor por variável, então
    // `tests/unit/i18n-espanhol-cobre-a-tela` não a alcança: sem esta cerca, um
    // rótulo novo sem entrada no dicionário sai em português para quem escolheu espanhol.
    for (const frase of Object.values(KIND_LABEL)) expect(DICIONARIO[frase]?.es, frase).toBeTruthy();
  });

  it("o item ambíguo se anuncia pelo que pede, não pelo genérico", () => {
    // Regressão direta: este kind nasceu na 0073 e chegou à tela caindo no
    // "Aviso do sistema" — genérico num item cuja razão de existir é pedir
    // uma escolha. O teste falha se alguém remover o rótulo.
    expect(kindLabel("next_action_ambiguous")).not.toBe("Aviso do sistema");
    expect(kindLabel("next_action_ambiguous")).toContain("escolha");
  });

  it("severidades têm rótulo leigo", () => {
    expect(SEVERITY_LABEL.info).toBe("informativo");
    expect(SEVERITY_LABEL.warn).toBe("atenção");
    expect(SEVERITY_LABEL.critical).toBe("crítico");
  });
});

/**
 * A REGRA DE ESCRITA DESTE AVISO: ele nunca afirma cumprimento.
 *
 * O texto anterior dizia "o sistema ainda não registrou o cumprimento" — um
 * veredito que nenhuma linha de código apurava, no único item que a feature dos
 * três papéis mostra ao dono do negócio. O que se apura é se alguém ficou
 * RESPONSÁVEL; se foi cumprida, o sistema não sabe.
 */
describe("copyDaPromessaSemDono — o aviso só afirma o que foi apurado", () => {
  const MOTIVOS: PromessaSemDono[] = [
    "operador_sem_ferramentas",
    "operador_nao_agiu",
    "operador_nao_rodou",
  ];

  it("NENHUM texto fala em cumprimento — nem no título, nem no corpo", () => {
    for (const porque of MOTIVOS) {
      const { title, body } = copyDaPromessaSemDono(1, porque);
      const texto = `${title} ${body}`.toLowerCase();
      for (const proibido of ["cumpriu", "cumprida", "cumprido", "cumprimento"]) {
        expect(texto, `o motivo ${porque} voltou a afirmar cumprimento ("${proibido}")`).not.toContain(
          proibido,
        );
      }
    }
  });

  it("o rótulo do kind também não afirma cumprimento", () => {
    // O rótulo é o que aparece na lista da Central, antes de alguém abrir o item
    // — se ele afirma e o corpo não, a tela se contradiz.
    expect(kindLabel("promise_unfulfilled").toLowerCase()).not.toContain("cumpri");
    expect(kindLabel("promise_unfulfilled")).toContain("responsável");
  });

  it("sem capacidade marcada, manda para a tela do assistente", () => {
    const { body } = copyDaPromessaSemDono(1, "operador_sem_ferramentas");
    expect(body).toContain("capacidade");
    expect(body).toContain("tela do assistente");
  });

  it("com capacidade e sem ação, NÃO manda configurar nada — manda decidir", () => {
    // As duas variantes existem justamente para separar as ações. Se o texto do
    // "não agiu" mandasse marcar capacidades, metade das pessoas iria mexer na
    // configuração por um problema que não é de configuração.
    const { body } = copyDaPromessaSemDono(1, "operador_nao_agiu");
    expect(body).not.toContain("capacidade");
    expect(body).toContain("decida quem faz");
  });

  it("plural: o título conta as promessas", () => {
    expect(copyDaPromessaSemDono(3, "operador_nao_agiu").title).toContain("3 promessas");
    expect(copyDaPromessaSemDono(1, "operador_nao_agiu").title).not.toContain("1 promessas");
  });

  it("nenhum texto carrega vocabulário interno", () => {
    // Quem lê é dono de clínica. O nome do motivo é chave de código e não pode
    // vazar para a tela — é o mesmo defeito que a spec dos três papéis existe
    // para matar, um nível acima.
    for (const porque of MOTIVOS) {
      const { title, body } = copyDaPromessaSemDono(2, porque);
      const texto = `${title} ${body}`;
      for (const jargao of ["operador_", "operator", "mcp", "tool", "payload", "job"]) {
        expect(texto.toLowerCase(), `jargão "${jargao}" no texto de ${porque}`).not.toContain(jargao);
      }
    }
  });
});

/**
 * O TÍTULO DE QUEM PROGRAMA VIRA FRASE — e só ele.
 *
 * A chave é o título EXATO que o emissor grava (uma constante nossa, sem dado de
 * gente). Não é o `kind`: o mesmo `job_dead` também sai com título escrito para
 * gente ("Resposta registrada; atendimento mudou"), e esse fica como veio.
 */
describe("textoDeGenteDoAviso — o aviso técnico em linguagem de gente", () => {
  /** Onde cada título é gravado. Título novo no mapa sem emissor aqui = vermelho. */
  const EMISSOR: Record<string, string> = {
    "Job descartado após esgotar tentativas": "lib/agent-engine/queue/queue.ts",
    "Cron desabilitado após falha de disparo": "lib/agent-engine/cron/scheduler.ts",
    "Handoff humano solicitado — assumir a conversa": "lib/agent-engine/agent/human-handoff.ts",
    "Cache hit de prompt abaixo do alvo — custo por run acima do esperado": "lib/agent-engine/obs/metrics.ts",
  };
  const titulos = [...AVISOS_EM_LINGUAGEM_DE_GENTE.keys()];

  it("os quatro avisos técnicos da varredura têm frase", () => {
    expect(titulos.sort()).toEqual(Object.keys(EMISSOR).sort());
  });

  it("a frase não repete o jargão que veio tirar", () => {
    for (const [titulo, texto] of AVISOS_EM_LINGUAGEM_DE_GENTE) {
      const frase = `${texto.titulo} ${texto.corpo ?? ""}`;
      expect(frase, titulo).not.toMatch(/\b(job|cron|handoff|cache|run|prompt|kind|attempts)\b/i);
      expect(texto.titulo, titulo).not.toBe(titulo);
    }
  });

  it("toda frase tem espanhol: sem isso quem escolheu espanhol lê português", () => {
    for (const [titulo, texto] of AVISOS_EM_LINGUAGEM_DE_GENTE) {
      for (const frase of [texto.titulo, texto.corpo].filter((f): f is string => Boolean(f))) {
        expect(DICIONARIO[frase]?.es, `${titulo}: «${frase}» sem espanhol`).toBeTruthy();
      }
    }
    // O rótulo da sanfona é o que o resto do produto já usa (ApiErrorToast), não um irmão no singular.
    expect(DICIONARIO["Detalhes técnicos"]?.es).toBeTruthy();
    expect(DICIONARIO["Detalhe técnico"], "chave duplicada de «Detalhes técnicos»").toBeUndefined();
  });

  it("o título ainda é o que o emissor grava — se ele mudar lá, o mapa para de casar em silêncio", () => {
    for (const titulo of titulos) {
      const arquivo = EMISSOR[titulo];
      expect(arquivo, `declare o emissor de «${titulo}»`).toBeTruthy();
      expect(fs.readFileSync(arquivo!, "utf8"), `${arquivo} não grava mais «${titulo}»`).toContain(titulo);
    }
  });

  it("título de gente, ou qualquer outro, fica como veio", () => {
    expect(textoDeGenteDoAviso("Fernando Rocha pediu para falar com uma pessoa")).toBeNull();
    expect(textoDeGenteDoAviso("Resposta registrada; atendimento mudou")).toBeNull();
    // O título é dado de runtime: nome de propriedade herdada não pode virar "frase".
    expect(textoDeGenteDoAviso("constructor")).toBeNull();
    expect(textoDeGenteDoAviso("")).toBeNull();
  });

  it("o corpo só é trocado quando o gravado é técnico; o do pedido de uma pessoa tem o resumo da conversa", () => {
    expect(textoDeGenteDoAviso("Job descartado após esgotar tentativas")?.corpo).toBeTruthy();
    expect(textoDeGenteDoAviso("Handoff humano solicitado — assumir a conversa")?.corpo).toBeUndefined();
  });
});

/**
 * O PEDIDO DE UMA PESSOA, COMO O MOTOR O GRAVA.
 *
 * `performHumanHandoff` grava o MESMO título por dois caminhos opostos: o cliente
 * pediu uma pessoa (`inbound-turn.ts`, reason `requested_human`) e o assistente
 * decidiu passar (a ferramenta, `low_confidence` ou `critical_stage`). A primeira
 * frase que este PR pôs no lugar dizia "O assistente pediu…", falsa no primeiro
 * caminho. O título é neutro; quem diz QUEM pediu é o motivo, que o corpo traz
 * como código ("Motivo: requested_human. …") e a tela mostra em frase.
 *
 * O título e o corpo daqui saem do emissor de verdade, com um banco que só anota
 * o que recebeu: se o formato mudar lá, este arquivo percebe.
 */
describe("o aviso de que uma pessoa precisa assumir, como o motor o grava", () => {
  const IDS = { tenantId: "org-1", leadId: "contato-1", conversationId: "conversa-1" };
  const RESUMO = "Fernando Rocha quer rever o plano.";

  async function gravado(reason: string): Promise<{ titulo: string; corpo: string }> {
    const query = vi.fn(async (_sql: string, _args?: unknown[]) => ({ rows: [], rowCount: 0 }));
    await performHumanHandoff({ query } as never, IDS, {
      reason,
      conversationSummary: RESUMO,
      avisoAoLead: { avisado: true },
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as never,
    });
    const insercao = query.mock.calls.find(([sql]) => /insert into agent_inbox_items/.test(sql));
    const [, titulo, corpo] = insercao![1] as string[];
    return { titulo: titulo!, corpo: corpo! };
  }

  it.each([
    ["o cliente pediu uma pessoa, ou escreveu uma palavra que chama uma (inbound-turn)", "requested_human", /^O cliente pediu/],
    ["o assistente passou sem dizer por quê (a ferramenta)", "low_confidence", /^O assistente/],
    ["etapa que pede uma pessoa (a ferramenta)", "critical_stage", /etapa/],
  ])("%s: o título não diz quem pediu, e o motivo sai em frase", async (_nome, codigo, quem) => {
    const { titulo, corpo } = await gravado(codigo);
    expect(corpo, "o emissor mudou o formato do corpo").toContain(`Motivo: ${codigo}. `);

    const deGente = textoDeGenteDoAviso(titulo);
    expect(deGente?.titulo, "o título do emissor saiu do mapa").toBeTruthy();
    expect(deGente!.titulo, "o título afirma quem pediu, e ele vale para os dois caminhos").not.toMatch(
      /assistente|cliente/i,
    );

    const motivo = motivoDoHandoffEmFrase(corpo);
    expect(motivo?.frase).toMatch(quem);
    expect(`${motivo!.frase} ${motivo!.resto}`, "o código continua à vista").not.toContain(codigo);
    expect(motivo!.resto, "o aviso ao cliente e o resumo da conversa se perderam").toBe(
      `O cliente JÁ FOI avisado de que uma pessoa vai assumir. Resumo da conversa até aqui:\n${RESUMO}`,
    );
    expect(DICIONARIO[motivo!.frase]?.es, `«${motivo!.frase}» sem espanhol`).toBeTruthy();
  });

  it("todo código de motivo tem frase com espanhol, e a frase não repete o código", () => {
    for (const [codigo, frase] of MOTIVO_DO_HANDOFF_EM_FRASE) {
      expect(DICIONARIO[frase]?.es, `${codigo}: «${frase}» sem espanhol`).toBeTruthy();
      expect(frase, codigo).not.toMatch(/_|handoff/i);
      expect(motivoDoHandoffEmFrase(`Motivo: ${codigo}. O cliente JÁ FOI avisado de que uma pessoa vai assumir.`)).toEqual({
        frase,
        resto: "O cliente JÁ FOI avisado de que uma pessoa vai assumir.",
      });
    }
  });

  it("motivo escrito por extenso (a ferramenta aceita texto livre) fica como veio", async () => {
    for (const escrito of ["pergunta sobre contrato", "desconto"]) {
      expect(motivoDoHandoffEmFrase((await gravado(escrito)).corpo), escrito).toBeNull();
    }
    expect(motivoDoHandoffEmFrase("")).toBeNull();
  });

  it("código que não é um dos sete motivos fica como veio, sem frase inventada", async () => {
    for (const codigo of ["suspected_optout", "reply_cap_reached", "constructor"]) {
      expect(motivoDoHandoffEmFrase((await gravado(codigo)).corpo), codigo).toBeNull();
    }
  });

  it("o sinal de sentimento não sabe a causa: a frase não aponta o atendimento", () => {
    expect(MOTIVO_DO_HANDOFF_EM_FRASE.get("low_sentiment")).not.toMatch(/atendimento/);
  });
});

/**
 * AS PASSAGENS DO MOTOR, LIDAS PELO AST.
 *
 * O título neutro e a frase do motivo só são verdade enquanto `inbound-turn.ts`
 * fizer o que este arquivo supõe: as duas passagens "por pedido do cliente"
 * gravam `requested_human`, com o título padrão do emissor, e disparam também
 * pela palavra que quem opera o agente cadastrou em "Palavras que chamam uma
 * pessoa na hora". A cerca anterior era uma regex, e a revisão a quebrou dos
 * dois lados: ela seguia casando com título próprio acrescentado e com uma das
 * chamadas trocada de motivo, e reprovava por aspas duplas ou campo fora de
 * ordem. Pelo AST, aspas, ordem e quebra de linha não mudam a resposta.
 */
function passagensParaUmaPessoa(fonte: string): { motivo: string; tituloProprio: boolean; condicao: string }[] {
  const arquivo = ts.createSourceFile("inbound-turn.ts", fonte, ts.ScriptTarget.Latest, true);
  const achadas: { motivo: string; tituloProprio: boolean; condicao: string }[] = [];
  const visitar = (no: ts.Node): void => {
    if (ts.isCallExpression(no) && ts.isIdentifier(no.expression) && no.expression.text === "performHumanHandoff") {
      const opcoes = no.arguments[2];
      const campos = opcoes && ts.isObjectLiteralExpression(opcoes) ? [...opcoes.properties] : [];
      const campo = (nome: string) => campos.find((c) => c.name && ts.isIdentifier(c.name) && c.name.text === nome);
      const motivo = campo("reason");
      const valor = motivo && ts.isPropertyAssignment(motivo) ? motivo.initializer : undefined;
      let pai: ts.Node | undefined = no.parent;
      while (pai && !ts.isIfStatement(pai)) pai = pai.parent;
      achadas.push({
        motivo: valor ? (ts.isStringLiteralLike(valor) ? valor.text : valor.getText(arquivo)) : "",
        tituloProprio: campo("inboxTitle") !== undefined,
        condicao: pai ? pai.expression.getText(arquivo) : "",
      });
    }
    ts.forEachChild(no, visitar);
  };
  visitar(arquivo);
  return achadas;
}

describe("as passagens por pedido do cliente em inbound-turn.ts", () => {
  const FONTE = fs.readFileSync("lib/agent-engine/agent/inbound-turn.ts", "utf8");
  const doCliente = (fonte: string) => passagensParaUmaPessoa(fonte).filter((p) => p.motivo === "requested_human");
  const contar = (fonte: string) => ({
    quantas: doCliente(fonte).length,
    comTitulo: doCliente(fonte).filter((p) => p.tituloProprio).length,
  });

  it("são exatamente duas, e nenhuma tem título próprio: vale o título neutro do emissor", () => {
    expect(contar(FONTE)).toEqual({ quantas: 2, comTitulo: 0 });
  });

  it("as duas disparam também pela palavra de quem opera o agente, e a frase do motivo diz isso", () => {
    for (const p of doCliente(FONTE)) expect(p.condicao).toContain("matchesHandoffKeyword");
    expect(MOTIVO_DO_HANDOFF_EM_FRASE.get("requested_human")).toMatch(/ ou escreveu uma das palavras que chamam uma pessoa/);
  });

  it("a cerca reprova o que tem de reprovar e não reprova o que é só forma (fonte adulterado)", () => {
    const CAMPO = "reason: 'requested_human',";
    expect(FONTE.split(CAMPO)).toHaveLength(3);
    // título próprio acrescentado nas duas: o título neutro deixaria de ser o que a pessoa lê
    expect(contar(FONTE.replaceAll(CAMPO, `${CAMPO} inboxTitle: 'Outro título',`))).toEqual({ quantas: 2, comTitulo: 2 });
    // uma das duas com outro motivo
    expect(contar(FONTE.replace(CAMPO, "reason: 'low_confidence',"))).toEqual({ quantas: 1, comTitulo: 0 });
    // aspas duplas e um campo no meio: forma, não defeito
    expect(contar(FONTE.replaceAll(CAMPO, 'reason: "requested_human", outroCampo: 1,'))).toEqual({ quantas: 2, comTitulo: 0 });
  });
});
