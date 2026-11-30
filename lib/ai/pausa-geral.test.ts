import { describe, expect, it } from "vitest";

import { iaPausadaNaOrganizacao, lerPausaGeralDaIA, settingsComPausaGeral } from "./pausa-geral";

const PAUSA = { desde: "2026-11-30T13:40:00.000Z", por_user_id: "11111111-1111-4111-8111-111111111111", por_nome: "Gestora" };

describe("lerPausaGeralDaIA", () => {
  it("ausente, null ou false = IA ligada", () => {
    for (const s of [undefined, null, {}, { atendimento: {} }, { atendimento: { ia_pausada: null } }, { atendimento: { ia_pausada: false } }]) {
      expect(lerPausaGeralDaIA(s)).toBeNull();
      expect(iaPausadaNaOrganizacao(s)).toBe(false);
    }
  });
  it("gravada: devolve quando e quem", () => {
    expect(lerPausaGeralDaIA({ atendimento: { ia_pausada: PAUSA } })).toEqual(PAUSA);
  });
  it("presente e torta conta como PAUSADA (alavanca de segurança), sem inventar quando nem quem", () => {
    for (const torta of [true, "sim", { desde: "ontem" }, { ...PAUSA, extra: 1 }]) {
      expect(lerPausaGeralDaIA({ atendimento: { ia_pausada: torta } })).toEqual({ desde: null, por_user_id: null, por_nome: null });
    }
  });
});

describe("settingsComPausaGeral", () => {
  it("troca só a pausa: o resto do jsonb e do atendimento sobrevive; null religa", () => {
    const atual = { branding: { x: 1 }, atendimento: { pausa_ia_resposta_humana_min: 30 } };
    const pausada = settingsComPausaGeral(atual, PAUSA);
    expect(pausada).toEqual({ branding: { x: 1 }, atendimento: { pausa_ia_resposta_humana_min: 30, ia_pausada: PAUSA } });
    expect(iaPausadaNaOrganizacao(pausada)).toBe(true);
    const religada = settingsComPausaGeral(pausada, null);
    expect(religada).toEqual({ branding: { x: 1 }, atendimento: { pausa_ia_resposta_humana_min: 30, ia_pausada: null } });
    expect(iaPausadaNaOrganizacao(religada)).toBe(false);
  });
});
