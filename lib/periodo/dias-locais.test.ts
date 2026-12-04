/**
 * O período das telas que filtram por INSTANTE (Histórico de alterações, Leads
 * recebidos): o dia é o de quem olha, e o intervalo vai do primeiro ao último
 * instante desses dias.
 *
 * Roda com: npx vitest run lib/periodo/dias-locais.test.ts
 */
import { describe, expect, it } from "vitest";

import { instantesDoPeriodo, ultimosDiasLocais } from "./dias-locais";

// Construído em hora local, como o relógio de quem usa a tela.
const AGORA = new Date(2026, 11, 4, 10, 30);

describe("ultimosDiasLocais", () => {
  it("são N dias contando hoje, no dia de quem olha", () => {
    expect(ultimosDiasLocais(1, AGORA)).toEqual({ de: "2026-12-04", ate: "2026-12-04" });
    expect(ultimosDiasLocais(7, AGORA)).toEqual({ de: "2026-11-28", ate: "2026-12-04" });
    expect(ultimosDiasLocais(30, AGORA)).toEqual({ de: "2026-11-05", ate: "2026-12-04" });
  });

  it("perto da meia-noite continua no dia local, não no de UTC", () => {
    expect(ultimosDiasLocais(1, new Date(2026, 11, 4, 23, 50)).ate).toBe("2026-12-04");
    expect(ultimosDiasLocais(1, new Date(2026, 11, 4, 0, 10)).ate).toBe("2026-12-04");
  });
});

describe("instantesDoPeriodo", () => {
  it("vai do primeiro instante do dia inicial ao último do dia final, em hora local", () => {
    expect(instantesDoPeriodo("2026-12-01", "2026-12-04")).toEqual({
      from: new Date(2026, 11, 1, 0, 0, 0, 0).toISOString(),
      to: new Date(2026, 11, 4, 23, 59, 59, 999).toISOString(),
    });
  });

  it("ano de 5 dígitos, que o campo de data deixa digitar, fica sem instante em vez de derrubar a tela", () => {
    expect(instantesDoPeriodo("20261-12-01", "2026-12-04")).toEqual({
      from: undefined,
      to: new Date(2026, 11, 4, 23, 59, 59, 999).toISOString(),
    });
  });
});
