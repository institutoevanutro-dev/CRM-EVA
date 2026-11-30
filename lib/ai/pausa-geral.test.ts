import { describe, expect, it } from "vitest";

import { iaPausadaNaOrganizacao, lerPausaGeralDaIA } from "./pausa-geral";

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
