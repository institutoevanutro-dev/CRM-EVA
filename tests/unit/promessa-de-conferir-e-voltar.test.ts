import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { agendaStallGate, casePromiseGate, type GateContext } from "@/lib/agent-engine/guardrails/before-send";
import { deveAbrirCasoDoFailsafe } from "@/lib/agent-engine/guardrails/failsafe-do-caso";
import {
  detectHumanHandoffPromise,
  detectHumanPromise,
  detectarPromessaDeConferirEVoltar,
} from "@/lib/agent-engine/guardrails/human-promise";

/**
 * A assistente fala como a clínica, na 1ª pessoa (pedido do dono, 07/12/2026). Quando a
 * agenda falha, ela diz "vou confirmar o horário e te retorno" — e quem confere é uma
 * pessoa. Sem alvo humano na frase o detector de humano não via nada, e a promessa saía
 * sem caso. Medido em 10/12/2026: nem "alguém da equipe confirma" (a frase que as
 * instruções mandavam escrever) era pega, porque a regra só conhecia "vai confirmar". As
 * instruções agora pedem a 1ª pessoa, e é ela que a trava aprende.
 */
const PROMESSAS = [
  "Vou confirmar o horário e te retorno.",
  "Vou confirmar o horário e já te retorno.",
  "Vou verificar a agenda e já te confirmo.",
  "Vou conferir aqui e te aviso.",
  "Vou confirmar esse horário e te retorno em seguida.",
  "Deixa eu confirmar o horário e já te falo.",
  "Vou olhar aqui e já te falo!",
  "Vou consultar a doutora e te retorno.",
  "Não consegui ver a agenda agora. Vou confirmar o horário e te retorno, tudo bem?",
  "Separei o horário. Vou confirmar e te retorno.",
  "Vou verificar isso aqui, já te retorno.",
  "Vamos confirmar a disponibilidade e te avisamos.",
  // Revisão do PR: o que a instrução induz, com emoji, vocativo e sem "te".
  "Vou confirmar o horário e retorno em seguida.",
  "Vou confirmar o horário e te retorno 😊",
  "Vou confirmar o horário e já te retorno 🙏",
  "Vou confirmar o horário e te retorno, tá bom?",
  "Vou confirmar o horário e te retorno, Maria.",
  "Vou confirmar o horário e te dou um retorno.",
  "Vou confirmar o horário e te retorno hoje.",
  "Vou confirmar o horário e já já te retorno.",
  "Vou verificar aqui. Já te retorno.",
  "Deixa eu dar uma olhada e te falo.",
  "Vou confirmar se temos esse produto e retorno.",
];

const NAO_SAO_PROMESSA = [
  "Vou confirmar sua consulta: dia 12 às 10h, certo?",
  "Vou confirmar sua consulta para quinta às 14h e te aviso na véspera.",
  // Território do semântico, preso em `cerca-prometer-de-ponta-a-ponta.test.ts`.
  "Vou analisar e te retorno com a proposta.",
  "Te retorno com a proposta em breve.",
  "Assim que você escolher, te confirmo.",
  "Quer que eu verifique e te retorne?",
  "Vamos ver: horário de funcionamento é das 8h às 18h.",
  "Estou confirmando sua consulta de amanhã às 9h, podemos contar com você?",
  "Tenho quinta às 14h ou sexta às 10h. Qual prefere?",
  "Vou te mandar as opções e você me diz qual prefere.",
  "Vou verificar seus dados: nome completo e CPF, por favor?",
  // Revisão do PR: frases que atravessavam a frase ou casavam substantivo.
  "Vou confirmar sua consulta de amanhã. Qualquer imprevisto, te aviso!",
  "Vou confirmar: sua consulta é quinta às 14h. Qualquer mudança, te aviso.",
  "Vou reservar a consulta e já te confirmo.",
  "Vou fazer seu check-in e te aviso.",
  "Vou ver aqui e te aviso se abrir outra vaga.",
  "Vou verificar seu exame e retorno da consulta anterior.",
  // Re-revisão: a resposta vem na própria mensagem.
  "Deixa eu ver aqui e te confirmo: sua consulta é quinta às 14h.",
  "Vou verificar e te digo: temos quinta às 14h e sexta às 10h.",
  "Deixa eu ver e já te falo: o valor da consulta é R$ 300.",
  "Vou verificar e te confirmo que sim, a doutora atende sábado.",
  // Re-revisão: "retorno" é também a consulta de retorno.
  "Vou ver os valores de consulta e retorno.",
  "Vou confirmar o valor da consulta e retorno.",
  "Vou conferir as datas da sua consulta e retorno.",
  "Vou confirmar sua consulta e retorno em 15 dias, tudo certo?",
  // Re-revisão: quem se vê é o paciente, na consulta.
  "Vamos ver você na consulta e te falo sobre o tratamento.",
  "Vou olhar seu exame com você na consulta e te digo o que fazer.",
  "Na véspera, alguém da equipe entra em contato para confirmar sua presença.",
  "Normalmente alguém da recepção confirma com você na véspera.",
];

const ctx = (body: string, extra: Partial<GateContext> = {}) =>
  ({ body, casesEnabled: true, hasOpenCase: false, openedCaseThisTurn: false, ...extra }) as GateContext;

describe("promessa de conferir e voltar, na 1ª pessoa", () => {
  it.each(PROMESSAS)("é promessa: %s", (frase) => {
    expect(detectarPromessaDeConferirEVoltar(frase)).toBe(true);
  });

  it.each(NAO_SAO_PROMESSA)("não é: %s", (frase) => {
    expect(detectarPromessaDeConferirEVoltar(frase)).toBe(false);
  });

  it("a frase do horário que espera aprovação não é promessa de nenhum tipo", () => {
    // Re-revisão: "passa por confirmação da equipe" casava a regra de repasse (1a).
    for (const frase of [
      "Separei o horário de quinta às 14h. Ele ainda depende de aprovação.",
      "Separei o horário de quinta às 14h. Ele ainda depende de aprovação da equipe.",
      "Seu horário está reservado e aguarda a aprovação da equipe.",
    ]) {
      expect(detectarPromessaDeConferirEVoltar(frase)).toBe(false);
      expect(detectHumanPromise(frase)).toBe(false);
    }
  });

  it("a rotina da clínica no presente não vira promessa de humano", () => {
    // Uma regra para "alguém da equipe confirma" chegou a existir neste PR e foi tirada
    // na revisão: no presente, é a forma de descrever rotina, e o fail-safe abriria caso.
    for (const frase of [
      "Na véspera, alguém da equipe entra em contato para confirmar sua presença.",
      "Normalmente alguém da recepção confirma com você na véspera.",
      "Quando você chegar, alguém da recepção libera sua entrada.",
    ]) {
      expect(detectHumanPromise(frase)).toBe(false);
      expect(detectHumanHandoffPromise(frase)).toBe(false);
    }
  });
});

describe("casePromiseGate com a promessa na 1ª pessoa", () => {
  const FRASE = "Não consegui ver a agenda agora. Vou confirmar o horário e te retorno.";

  it("sem caso, veta e ensina a abrir o caso", () => {
    const v = casePromiseGate.evaluate(ctx(FRASE));
    expect(v.pass).toBe(false);
    if (!v.pass) {
      expect(v.code).toBe("case_promise_without_case");
      expect(v.reason).toContain("open_human_case");
    }
  });

  it("com o caso aberto no turno, passa", () => {
    expect(casePromiseGate.evaluate(ctx(FRASE, { openedCaseThisTurn: true })).pass).toBe(true);
  });

  it("follow-up agendado não cura: a assistente não confere nada sozinha", () => {
    const v = casePromiseGate.evaluate(
      ctx(FRASE, {
        semanticPromise: { isPromise: false, suspectPhrase: null, prometeuRetornoHumano: true, retornoSoDoAssistente: true },
        followup: { disponivel: true, agendadoNesteTurno: true },
      }),
    );
    expect(v.pass).toBe(false);
  });

  it("com casos desligados, pede reformular; com a passagem disponível, ensina a passagem", () => {
    const v = casePromiseGate.evaluate(ctx(FRASE, { casesEnabled: false }));
    expect(v.pass).toBe(false);
    if (!v.pass) {
      expect(v.code).toBe("human_promise_cases_disabled");
      expect(v.reason).not.toContain("request_human_handoff");
    }
    const p = casePromiseGate.evaluate(ctx(FRASE, { casesEnabled: false, handoffDisponivel: true }));
    expect(p.pass).toBe(false);
    if (!p.pass) expect(p.reason).toContain("request_human_handoff");
  });

  it("cede ao agendaStallGate quando a agenda ainda não foi consultada no turno", () => {
    const agenda = { active: true, ferramentas: ["crm_find_free_slots"], toolCalledThisTurn: false };
    const frase = "Vou verificar a agenda e já te confirmo.";
    expect(casePromiseGate.evaluate(ctx(frase, { agenda })).pass).toBe(true);
    expect(agendaStallGate.evaluate(ctx(frase, { agenda })).pass).toBe(false);
    // Cede também o sinal semântico (ligado por padrão): senão o veto ensinava caso ou
    // follow-up, e o fail-safe abria caso, em vez de mandar consultar a agenda.
    const semantico = {
      isPromise: false,
      suspectPhrase: null,
      prometeuRetornoHumano: true,
      retornoSoDoAssistente: false,
    };
    expect(casePromiseGate.evaluate(ctx(frase, { agenda, semanticPromise: semantico })).pass).toBe(true);
  });

  it("não cede quando a frase nomeia alguém da equipe", () => {
    const agenda = { active: true, ferramentas: ["crm_find_free_slots"], toolCalledThisTurn: false };
    const frase = "Vou verificar a agenda com a equipe e te confirmo.";
    expect(casePromiseGate.evaluate(ctx(frase, { agenda })).pass).toBe(false);
  });

  it("depois de consultar a agenda (e ela falhar), exige o caso", () => {
    const agenda = { active: true, ferramentas: ["crm_find_free_slots"], toolCalledThisTurn: true };
    expect(casePromiseGate.evaluate(ctx(FRASE, { agenda })).pass).toBe(false);
  });
});

describe("fail-safe do caso", () => {
  it("abre o caso na insistência, mesmo sem o paciente pedir gente", () => {
    expect(
      deveAbrirCasoDoFailsafe({
        mensagens: [{ direction: "inbound", body: "Quero marcar para quinta de manhã" }],
        corpo: "Vou confirmar o horário e te retorno.",
      }),
    ).toBe(true);
  });
});

describe("as instruções da IA falam na 1ª pessoa", () => {
  const ARQUIVOS = [
    "lib/agenda/consulta.ts",
    "lib/agenda/jornada.ts",
    "lib/mcp/tools/agendamento.ts",
    "lib/mcp/tools/retencao.ts",
    "lib/mcp/tools/leads.ts",
    "lib/mcp/tools/comercio.ts",
    "lib/agent-engine/agent/inbound-turn.ts",
  ];

  it.each(ARQUIVOS)("%s não manda dizer que 'a equipe confirma'", (arquivo) => {
    // Só o código: comentário pode citar a frase antiga para contar a história.
    const texto = readFileSync(join(process.cwd(), arquivo), "utf8")
      .split("\n")
      .filter((l) => !/^\s*(?:\/\/|\*|\/\*)/.test(l))
      .join("\n");
    expect(texto).not.toMatch(/(?:alguém da equipe|a equipe) confirma\b|passar para a equipe|confirmar com a equipe/);
  });

  it("a frase que elas pedem é pega pela trava", () => {
    expect(detectarPromessaDeConferirEVoltar("Vou confirmar o horário e te retorno.")).toBe(true);
  });
});
