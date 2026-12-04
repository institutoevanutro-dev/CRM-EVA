/**
 * O período das telas que filtram por INSTANTE (Histórico de alterações, Leads
 * recebidos): o dia é o de quem olha, e o intervalo vai do primeiro ao último
 * instante desses dias.
 *
 * Roda com: npx vitest run lib/periodo/dias-locais.test.ts
 */
import { afterAll, describe, expect, it } from "vitest";

import { instantesDoPeriodo, ultimosDiasLocais } from "./dias-locais";

// O CI roda em UTC, onde o dia de quem olha e o dia de UTC são o mesmo: sem
// fixar o fuso, este arquivo passava com o código contando o dia em UTC.
const FUSO_DO_PROCESSO = process.env.TZ;
process.env.TZ = "America/Sao_Paulo";
afterAll(() => {
  if (FUSO_DO_PROCESSO === undefined) delete process.env.TZ;
  else process.env.TZ = FUSO_DO_PROCESSO;
});

describe("ultimosDiasLocais", () => {
  it("são N dias contando hoje, no dia de quem olha", () => {
    const dezEMeiaEmBrasilia = new Date("2026-12-04T13:30:00.000Z");
    expect(ultimosDiasLocais(1, dezEMeiaEmBrasilia)).toEqual({ de: "2026-12-04", ate: "2026-12-04" });
    expect(ultimosDiasLocais(7, dezEMeiaEmBrasilia)).toEqual({ de: "2026-11-28", ate: "2026-12-04" });
    expect(ultimosDiasLocais(30, dezEMeiaEmBrasilia)).toEqual({ de: "2026-11-05", ate: "2026-12-04" });
  });

  it("às 22h30 de Brasília ainda é o dia 4, embora em UTC já seja o dia 5", () => {
    expect(ultimosDiasLocais(1, new Date("2026-12-05T01:30:00.000Z"))).toEqual({
      de: "2026-12-04",
      ate: "2026-12-04",
    });
  });
});

describe("instantesDoPeriodo", () => {
  it("vai do primeiro instante do dia inicial ao último do dia final, na hora de quem olha", () => {
    expect(instantesDoPeriodo("2026-12-01", "2026-12-04")).toEqual({
      from: "2026-12-01T03:00:00.000Z",
      to: "2026-12-05T02:59:59.999Z",
    });
  });

  it("ano de 5 dígitos, que o campo de data deixa digitar, fica sem instante em vez de derrubar a tela", () => {
    expect(instantesDoPeriodo("20261-12-01", "2026-12-04")).toEqual({
      from: undefined,
      to: "2026-12-05T02:59:59.999Z",
    });
  });
});
