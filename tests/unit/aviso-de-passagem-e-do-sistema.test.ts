import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { AGENT_TOOL_DEFS } from "@/lib/agent-engine/agent/inbound-turn";
import {
  casePromiseGate,
  RAZAO_DE_PASSAGEM_SEM_CASO,
  type GateContext,
} from "@/lib/agent-engine/guardrails/before-send";
import {
  deveAbrirCasoDoFailsafe,
  passagemDispensaCasoHumano,
} from "@/lib/agent-engine/guardrails/failsafe-do-caso";
import { PACING_DEFAULTS } from "@/lib/agent-engine/pacing/defaults";
import { SPINNING_DEFAULTS } from "@/lib/agent-engine/spinning/defaults";

/**
 * O AVISO DA PASSAGEM É DO SISTEMA (porte do upstream #5194, issue #5191).
 *
 * O defeito: a descrição de `request_human_handoff` mandava "AVISE O LEAD ANTES:
 * mande uma mensagem dizendo que você vai chamar alguém da equipe"; esse aviso é
 * uma promessa de humano, e o `casePromiseGate` a vetava — com casos ligados
 * (`case_promise_without_case`, com a razão mandando abrir caso, e na 2ª
 * insistência o fail-safe abria um CASO ao lado da passagem) e, neste fork, também
 * com casos desligados (`human_promise_cases_disabled`, razão "reformule").
 *
 * Este arquivo mede os três pontos do conserto:
 *
 *   1. com a ferramenta no turno, o veto da promessa explícita de passagem aponta
 *      `request_human_handoff`, nos dois modos; a promessa segue vetada até a
 *      chamada, e a promessa de RETORNO segue com a razão de antes;
 *   2. a descrição manda CHAMAR a ferramenta e não escrever o aviso (quem avisa é o
 *      piso do `execute`, com o aviso determinístico);
 *   3. o fail-safe não abre caso quando a passagem explícita está disponível, e
 *      continua abrindo para a promessa de humano SEM a ferramenta.
 */

const fonte = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

function baseCtx(overrides: Partial<GateContext> = {}): GateContext {
  return {
    now: new Date("2026-11-23T18:00:00Z"),
    body: "",
    optedOut: false,
    provider: "waha",
    pacing: {
      knobs: PACING_DEFAULTS,
      state: { lastSentAt: null, sentToday: 0, numberActivatedAt: null },
      crmDailyLimit: null,
    },
    spinning: { knobs: SPINNING_DEFAULTS, window: [] },
    promise: { table: null },
    semanticPromise: null,
    disclosure: { template: null, isFirstOutbound: false, mode: "inject" },
    lgpd: null,
    casesEnabled: true,
    hasOpenCase: false,
    openedCaseThisTurn: false,
    ...overrides,
  };
}

/** O aviso que a ferramenta pedia — as frases medidas na issue, no vocabulário da clínica. */
const AVISOS = [
  "Perfeito! Vou passar você para um atendente da nossa equipe agora.",
  "Vou chamar alguém da equipe para te atender.",
  "Vou chamar a recepção para confirmar o seu horário.",
] as const;

/** A promessa de RETOMADA do #3725/#3816 — NÃO é passagem. */
const RETOMADA = "Sem problema! Nossa equipe vai te responder outro dia.";

const razao = (v: unknown) => (v as { reason: string }).reason;

describe("ponto 1 — o gate aponta a passagem como destino (e só ela)", () => {
  it.each(AVISOS)("casos LIGADOS + ferramenta no turno: veta e manda chamar request_human_handoff: %j", (body) => {
    const v = casePromiseGate.evaluate(baseCtx({ body, handoffDisponivel: true }));
    expect(v).toMatchObject({ pass: false, code: "case_promise_without_case", reason: RAZAO_DE_PASSAGEM_SEM_CASO });
  });

  it.each(AVISOS)("casos DESLIGADOS + ferramenta no turno (só do fork): veta e manda chamar a ferramenta: %j", (body) => {
    const v = casePromiseGate.evaluate(baseCtx({ body, casesEnabled: false, handoffDisponivel: true }));
    expect(v).toMatchObject({ pass: false, code: "human_promise_cases_disabled", reason: RAZAO_DE_PASSAGEM_SEM_CASO });
  });

  it.each(AVISOS)("casos LIGADOS SEM a ferramenta: a razão segue mandando abrir caso: %j", (body) => {
    for (const ctx of [baseCtx({ body }), baseCtx({ body, handoffDisponivel: false })]) {
      const v = casePromiseGate.evaluate(ctx);
      expect(v).toMatchObject({ pass: false, code: "case_promise_without_case" });
      expect(razao(v)).toContain("open_human_case");
      expect(razao(v)).not.toContain("request_human_handoff");
    }
  });

  it.each(AVISOS)("casos DESLIGADOS SEM a ferramenta: a razão segue pedindo reformulação: %j", (body) => {
    const v = casePromiseGate.evaluate(baseCtx({ body, casesEnabled: false }));
    expect(v).toMatchObject({ pass: false, code: "human_promise_cases_disabled" });
    expect(razao(v)).toContain("Reformule");
    expect(razao(v)).not.toContain("request_human_handoff");
  });

  it("a promessa de RETORNO não é passagem: segue vetada com a razão de antes, nos dois modos", () => {
    for (const casesEnabled of [true, false]) {
      const v = casePromiseGate.evaluate(baseCtx({ body: RETOMADA, casesEnabled, handoffDisponivel: true }));
      expect(v).toMatchObject({ pass: false });
      expect(razao(v)).not.toBe(RAZAO_DE_PASSAGEM_SEM_CASO);
    }
  });

  it("caso RECUSADO no turno (só do fork, incidente de 14/10): a razão da recusa vence a da passagem", () => {
    // Com a ferramenta no turno (o padrão), a frase que casa a passagem não pode trocar
    // a razão da recusa ("provide_case_update no caso que espera o cliente") pela da
    // passagem inteira: a pendência nova é do caso que espera o cliente.
    const body = "Ele precisa ser conferido pela equipe, já te retorno";
    const v = casePromiseGate.evaluate(
      baseCtx({ body, hasOpenCase: true, caseOpenRefusedThisTurn: true, handoffDisponivel: true }),
    );
    expect(v).toMatchObject({ pass: false, code: "case_promise_without_case" });
    expect(razao(v)).toContain("recusad");
    expect(razao(v)).not.toBe(RAZAO_DE_PASSAGEM_SEM_CASO);
  });

  it("controles do caminho antigo: caso já aberto e caller sem configuração passam", () => {
    expect(casePromiseGate.evaluate(baseCtx({ body: AVISOS[0], hasOpenCase: true, handoffDisponivel: true }))).toEqual({ pass: true });
    expect(casePromiseGate.evaluate(baseCtx({ body: AVISOS[0], casesEnabled: undefined }))).toEqual({ pass: true });
  });
});

describe("ponto 2 — a descrição manda CHAMAR a ferramenta, não escrever o aviso", () => {
  const texto = AGENT_TOOL_DEFS.request_human_handoff.description;

  it("sem 'AVISE O LEAD ANTES' e com a ordem de chamar a ferramenta", () => {
    expect(texto).not.toContain("AVISE O LEAD ANTES");
    expect(texto).toContain("NÃO escreva o aviso você mesmo");
    expect(texto).toContain("Chame esta ferramenta e encerre o turno");
    expect(texto).toContain("o sistema avisa o lead");
  });

  it("a proibição da frase no passado sem a chamada continua", () => {
    expect(texto).toContain('NUNCA diga ao lead que "já chamei alguém"');
  });

  it("o piso do execute continua mandando o aviso quando o modelo não falou", () => {
    const turno = fonte("lib/agent-engine/agent/inbound-turn.ts");
    const i = turno.indexOf("request_human_handoff: tool({");
    expect(i).toBeGreaterThan(-1);
    expect(turno.slice(i, i + 4000)).toMatch(/seq === 0\s*\?\s*await avisarLeadDaEscalacao\(/);
  });
});

describe("ponto 3 — o fail-safe não abre caso quando a passagem está disponível", () => {
  const PASSAGEM = "Vou chamar alguém da equipe para te atender.";
  const CONVERSA_DO_NAO = [
    { direction: "outbound", body: "Tem algum dia ou período melhor para o contato?" },
    { direction: "inbound", body: "Não" },
  ] as const;

  it("passagem explícita + ferramenta no turno dispensa o caso", () => {
    expect(passagemDispensaCasoHumano({ corpo: PASSAGEM, passagemDisponivel: true })).toBe(true);
  });

  it("a MESMA promessa SEM a ferramenta continua abrindo caso (a garantia anti-alucinação)", () => {
    expect(passagemDispensaCasoHumano({ corpo: PASSAGEM, passagemDisponivel: false })).toBe(false);
    expect(deveAbrirCasoDoFailsafe({ mensagens: CONVERSA_DO_NAO, corpo: PASSAGEM })).toBe(true);
  });

  it("promessa de RETORNO não é passagem: o caso segue a régua do #3725", () => {
    expect(passagemDispensaCasoHumano({ corpo: RETOMADA, passagemDisponivel: true })).toBe(false);
  });

  it("no turno, a dispensa roda ANTES do openCase do fail-safe e devolve a razão da passagem", () => {
    const turno = fonte("lib/agent-engine/agent/inbound-turn.ts");
    const inicio = turno.indexOf("chain.code === 'case_promise_without_case'");
    expect(inicio, "o fail-safe do case_promise sumiu do turno").toBeGreaterThan(-1);
    const bloco = turno.slice(inicio, inicio + 6000);
    const dispensa = bloco.indexOf("passagemDispensaCasoHumano(");
    const abreCaso = bloco.indexOf("const auto = await openCase(");
    expect(dispensa, "a dispensa da passagem não está no fail-safe").toBeGreaterThan(-1);
    expect(abreCaso, "o auto-abre-caso do fail-safe sumiu").toBeGreaterThan(-1);
    expect(dispensa, "a dispensa do caso veio DEPOIS de já ter aberto").toBeLessThan(abreCaso);
    // Um `if (<dispensa>)` de verdade — não um caminho desligado por constante.
    expect(bloco).toMatch(
      /if \(\s*passagemDispensaCasoHumano\(\{[\s\S]{0,500}?\}\)\s*\)\s*\{[\s\S]{0,600}?RAZAO_DE_PASSAGEM_SEM_CASO/,
    );
    // Caso recusado no turno: o fail-safe não troca a razão da recusa pela da passagem
    // (o mesmo critério do gate).
    const chamada = bloco.slice(dispensa, abreCaso);
    expect(chamada).toMatch(
      /passagemDisponivel:\s*rawTools\.request_human_handoff !== undefined && !aberturaDeCasoRecusadaNoTurno/,
    );
  });

  it("os dois envios do turno (send_media e send_message) e a prévia dizem ao gate se a ferramenta está no conjunto real", () => {
    const turno = fonte("lib/agent-engine/agent/inbound-turn.ts");
    expect(turno.match(/handoffDisponivel:\s*rawTools\.request_human_handoff !== undefined/g)).toHaveLength(3);
    // A prévia (Testar e Sugerir resposta) arma o gate igual ao turno real.
    const i = turno.indexOf("applyPreviewPolicy(");
    expect(i, "a chamada da prévia sumiu do turno").toBeGreaterThan(-1);
    const fim = turno.indexOf(": rawTools;", i);
    expect(turno.slice(i, fim)).toMatch(/handoffDisponivel:\s*rawTools\.request_human_handoff !== undefined/);
  });
});
