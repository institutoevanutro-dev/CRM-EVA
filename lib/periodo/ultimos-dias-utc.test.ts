/**
 * Os atalhos de período das telas de IA (Uso e Evolução): N dias que terminam
 * HOJE, em UTC, que é como as duas rotas contam o período de abertura.
 *
 * Roda com: npx vitest run lib/periodo/ultimos-dias-utc.test.ts
 */
import { describe, expect, it } from "vitest";

import { atalhoEmDias, ultimosDiasUtc } from "./ultimos-dias-utc";

// 23h de 03/12 em Brasília já é dia 04 em UTC: é o dia que a rota usa.
const AGORA = new Date("2026-12-04T02:00:00Z");

describe("ultimosDiasUtc", () => {
  it("são N dias contando hoje, no dia de UTC", () => {
    expect(ultimosDiasUtc(7, AGORA)).toEqual({ de: "2026-11-28", ate: "2026-12-04" });
    expect(ultimosDiasUtc(30, AGORA)).toEqual({ de: "2026-11-05", ate: "2026-12-04" });
    expect(ultimosDiasUtc(1, AGORA)).toEqual({ de: "2026-12-04", ate: "2026-12-04" });
  });
});

describe("atalhoEmDias", () => {
  it("reconhece as datas que um atalho desenha hoje", () => {
    expect(atalhoEmDias("2026-11-28", "2026-12-04", AGORA)).toBe(7);
    expect(atalhoEmDias("2026-09-06", "2026-12-04", AGORA)).toBe(90);
  });

  it("datas que não são atalho, ou que não terminam hoje, não são atalho nenhum", () => {
    expect(atalhoEmDias("2026-11-27", "2026-12-04", AGORA)).toBeNull();
    expect(atalhoEmDias("2026-11-27", "2026-12-03", AGORA)).toBeNull();
    expect(atalhoEmDias("", "", AGORA)).toBeNull();
  });
});
