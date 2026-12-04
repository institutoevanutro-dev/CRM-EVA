import { describe, expect, it } from "vitest";

import {
  PISOS,
  PISO_DE_SEPARACAO_SIMULADA,
  deltaESimulado,
  razaoDeContraste,
} from "@/lib/branding/contraste";
import { deltaEOklab, hexParaOklch } from "@/lib/branding/rampa";

import {
  PALETA_DE_ETAPAS,
  TINTA_DA_ETAPA,
  corDaEtapaSchema,
  estiloDaColuna,
  tomDaEtapa,
} from "./cor-da-etapa";

/**
 * O teto de croma (OKLCH) de um tom "fechado": o dourado e o tijolo do tema
 * têm 0,127 e 0,128; os tons vivos de antes iam de 0,149 a 0,168.
 */
const TETO_DE_CROMA = 0.135;
/** O piso a olho nu, o mesmo da paleta de etiquetas. */
const PISO_A_OLHO_NU = 0.1;

/** Os tons vivos que a paleta oferecia, na ordem da fileira. */
const TONS_VIVOS = [
  "#378ADD",
  "#7F77DD",
  "#EF9F27",
  "#D4537E",
  "#D85A30",
  "#639922",
  "#1D9E75",
  "#888780",
] as const;

/** Os tokens de `app/globals.css` sobre os quais o cabeçalho é pintado. */
const TEMAS = {
  claro: { fundo: "#f7f4ec", texto: "#171717", textoMudo: "#525252" },
  escuro: { fundo: "#0f1d18", texto: "#f1ede0", textoMudo: "#b5b09f" },
} as const;

function misturar(cor: string, fundo: string, pct: number): string {
  const c = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const canal = (i: number) =>
    Math.round((c(cor, i) * pct + c(fundo, i) * (100 - pct)) / 100)
      .toString(16)
      .padStart(2, "0");
  return `#${canal(0)}${canal(1)}${canal(2)}`;
}

describe("cor da etapa", () => {
  it("a forma é a do CHECK do banco; null é sem cor", () => {
    expect(corDaEtapaSchema.safeParse("#378ADD").success).toBe(true);
    expect(corDaEtapaSchema.safeParse(null).success).toBe(true);
    for (const ruim of ["378ADD", "#378AD", "#GGGGGG", "azul", ""]) {
      expect(corDaEtapaSchema.safeParse(ruim).success).toBe(false);
    }
    for (const { cor } of PALETA_DE_ETAPAS) expect(corDaEtapaSchema.parse(cor)).toBe(cor);
  });

  it("sem cor, a coluna não ganha estilo nenhum", () => {
    expect(estiloDaColuna(null)).toBeNull();
    expect(estiloDaColuna(undefined)).toBeNull();
  });

  it.each(Object.entries(TEMAS))(
    "tema %s: o texto do cabeçalho tingido segue legível em todo tom da paleta",
    (_tema, { fundo, texto, textoMudo }) => {
      for (const { cor } of PALETA_DE_ETAPAS) {
        const cabecalho = misturar(cor, fundo, TINTA_DA_ETAPA.cabecalho);
        expect(razaoDeContraste(texto, cabecalho), `${cor} texto`).toBeGreaterThanOrEqual(PISOS.texto);
        expect(razaoDeContraste(textoMudo, cabecalho), `${cor} texto mudo`).toBeGreaterThanOrEqual(
          PISOS.texto,
        );
      }
    },
  );

  it("todo tom da paleta é fechado: o croma não passa do teto", () => {
    for (const { cor, nome } of PALETA_DE_ETAPAS) {
      expect(hexParaOklch(cor).C, `${nome} ${cor}`).toBeLessThanOrEqual(TETO_DE_CROMA);
    }
  });

  it("o pior par da paleta continua separável, a olho nu e sob dicromacia", () => {
    let piorNormal = Infinity;
    let piorDicromacia = Infinity;
    for (let i = 0; i < PALETA_DE_ETAPAS.length; i++) {
      for (let j = i + 1; j < PALETA_DE_ETAPAS.length; j++) {
        const a = PALETA_DE_ETAPAS[i]!.cor;
        const b = PALETA_DE_ETAPAS[j]!.cor;
        piorNormal = Math.min(piorNormal, deltaEOklab(a, b));
        piorDicromacia = Math.min(piorDicromacia, deltaESimulado(a, b));
      }
    }
    expect(piorNormal).toBeGreaterThanOrEqual(PISO_A_OLHO_NU);
    expect(piorDicromacia).toBeGreaterThanOrEqual(PISO_DE_SEPARACAO_SIMULADA);
  });

  it("o tom vivo gravado antes é lido como o tom fechado da mesma posição", () => {
    TONS_VIVOS.forEach((vivo, i) => {
      const fechado = PALETA_DE_ETAPAS[i]!.cor;
      expect(tomDaEtapa(vivo), vivo).toBe(fechado);
      // O CHECK do banco aceita as duas caixas.
      expect(tomDaEtapa(vivo.toLowerCase()), vivo).toBe(fechado);
    });
  });

  it("cor de fora da paleta fica como está, e sem cor continua sem cor", () => {
    expect(tomDaEtapa("#123456")).toBe("#123456");
    expect(tomDaEtapa(null)).toBeNull();
    expect(tomDaEtapa(undefined)).toBeNull();
    for (const { cor } of PALETA_DE_ETAPAS) expect(tomDaEtapa(cor)).toBe(cor);
  });

  it("a coluna de uma etapa com o tom vivo gravado é pintada com o tom fechado", () => {
    const fechado = PALETA_DE_ETAPAS[0]!.cor;
    expect(estiloDaColuna("#378ADD")).toEqual(estiloDaColuna(fechado));
    expect(estiloDaColuna("#378ADD")?.cabecalho.boxShadow).toBe(`inset 0 3px 0 ${fechado}`);
  });
});
