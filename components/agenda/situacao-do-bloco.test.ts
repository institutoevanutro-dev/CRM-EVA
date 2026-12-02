import { describe, expect, it } from "vitest";

import { marcaDaRecepcao } from "./situacao-do-bloco";

describe("marcaDaRecepcao (0447)", () => {
  const base = { situacao: "confirmed" as const, origem: "ui" as const };
  it("Em atendimento vence Chegou", () => {
    expect(
      marcaDaRecepcao({
        ...base,
        chegouEm: "2026-12-01T17:05:00Z",
        emAtendimentoEm: "2026-12-01T17:20:00Z",
      }),
    ).toBe("em_atendimento");
  });
  it("só Chegou", () => {
    expect(marcaDaRecepcao({ ...base, chegouEm: "2026-12-01T17:05:00Z" })).toBe("chegou");
  });
  it("nada marcado", () => {
    expect(marcaDaRecepcao(base)).toBeNull();
  });
  it("depois de Realizado ou Faltou o bloco fica como hoje", () => {
    expect(
      marcaDaRecepcao({ ...base, situacao: "completed", chegouEm: "x", emAtendimentoEm: "y" }),
    ).toBeNull();
    expect(marcaDaRecepcao({ ...base, situacao: "no_show", chegouEm: "x" })).toBeNull();
  });
  it("ocupação do Google nunca tem marca", () => {
    expect(marcaDaRecepcao({ ...base, origem: "google_sync", chegouEm: "x" })).toBeNull();
  });
});
