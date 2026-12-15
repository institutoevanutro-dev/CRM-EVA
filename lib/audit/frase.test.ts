import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";

import { AUDIT_ACTIONS } from "./actions";
import { AREAS_DA_AUDITORIA, fraseDaAcao } from "./frase";

/**
 * O que acontece todo dia numa clínica e a tela mostrava em código
 * (`mcp.tool_called`, `agenda.appointment_arrived`). Lista de CONTROLE, escrita
 * à mão: se um código sair do vocabulário ou perder a frase, é aqui que aparece.
 */
const DO_DIA_A_DIA = [
  "mcp.tool_called",
  "ai.handoff_triggered",
  "conversation.ai_paused",
  "conversation.snoozed",
  "agenda.appointment_arrived",
  "agenda.appointment_arrival_undone",
  "agenda.appointment_attending",
  "agenda.appointment_outcome_recorded",
  "agenda.appointment_excluded",
  "agenda.paciente_confirmou",
  "agenda.lembrete_enviado",
  "agenda.dia_bloqueado",
  "agenda.dia_aberto",
  "agenda.bloqueio_removido",
  "agenda.tipo_criado",
  "agenda.tipo_alterado",
  "agenda.tipo_desativado",
  "agenda.tipo_reativado",
  "venda.registrada",
  "venda.apagada",
];

describe("fraseDaAcao", () => {
  it("verbo genérico + objeto da área", () => {
    expect(fraseDaAcao("lead.created")).toEqual({ verbo: "criou", objeto: "um negócio" });
  });

  it("frase própria vence a genérica", () => {
    expect(fraseDaAcao("contact.viewed")).toEqual({ verbo: "abriu a ficha de um contato" });
    expect(fraseDaAcao("auth.login_success")).toEqual({ verbo: "entrou no sistema" });
    expect(fraseDaAcao("prontuario.exam_sent")).toEqual({ verbo: "enviou um exame ao Prontuário" });
    expect(fraseDaAcao("prontuario.contact_filled")).toEqual({ verbo: "enviou dados do Prontuário para os campos vazios de um contato" });
    expect(DICIONARIO["enviou dados do Prontuário para os campos vazios de um contato"]?.es).toBeTruthy();
  });

  it("sem tradução segura devolve null (a tela mostra o código)", () => {
    expect(fraseDaAcao("relogio.tick_run")).toBeNull();
    expect(fraseDaAcao("lead.reactivation_proposed")).toBeNull();
    expect(fraseDaAcao("sem-ponto")).toBeNull();
  });

  it("o dia a dia da clínica tem frase, em português e em espanhol", () => {
    for (const acao of DO_DIA_A_DIA) {
      expect(AUDIT_ACTIONS as readonly string[], acao).toContain(acao);
      const frase = fraseDaAcao(acao);
      expect(frase, `${acao} sem frase`).not.toBeNull();
      expect(DICIONARIO[frase!.verbo]?.es, `sem espanhol: ${frase!.verbo}`).toBeTruthy();
    }
  });

  // Ressalva da revisão do #713. A exceção da agenda tem hora de começo e de
  // fim: `agenda.dia_bloqueado` também grava o bloqueio de UM HORÁRIO, e
  // `agenda.bloqueio_removido` também remove uma ABERTURA. As frases diziam só
  // "um dia" e só "um bloqueio".
  it("bloqueio e abertura da agenda: a frase cobre o dia inteiro e o horário", () => {
    expect(fraseDaAcao("agenda.dia_bloqueado")).toEqual({ verbo: "bloqueou um dia ou um horário da agenda" });
    expect(fraseDaAcao("agenda.dia_aberto")).toEqual({ verbo: "abriu um dia ou um horário da agenda" });
    expect(fraseDaAcao("agenda.bloqueio_removido")).toEqual({
      verbo: "removeu um bloqueio ou uma abertura da agenda",
    });
  });

  it("toda área do filtro existe no vocabulário de auditoria", () => {
    for (const area of Object.keys(AREAS_DA_AUDITORIA)) {
      expect(AUDIT_ACTIONS.some((a) => a.startsWith(`${area}.`))).toBe(true);
    }
  });
});
