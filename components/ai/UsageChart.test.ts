/**
 * As linhas dos gráficos de Uso de IA saem das cores do TEMA (verde da marca,
 * dourado, e as de estado), e não de tons fixos: o verde-vivo e o roxo de antes
 * não seguiam a marca da instalação nem o tema escuro.
 *
 * Lê a fonte porque o Recharts não desenha no jsdom (o contêiner mede zero); a
 * cor de verdade é medida no navegador, na prova do PR.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const fonte = readFileSync(join(raiz, "components/ai/UsageChart.tsx"), "utf8");
const tema = readFileSync(join(raiz, "app/globals.css"), "utf8");

describe("gráficos de Uso de IA", () => {
  const linhas = [...fonte.matchAll(/<Line\b[\s\S]*?\/>/g)].map((m) => m[0]);

  it("as cinco linhas são pintadas com tokens do tema", () => {
    expect(linhas).toHaveLength(5);
    for (const linha of linhas) {
      expect(linha).toMatch(/stroke="var\(--color-[a-z-]+\)"/);
    }
  });

  it("todo token usado existe no tema (token que não existe apaga a linha)", () => {
    const tokens = linhas.map((l) => /stroke="var\((--color-[a-z-]+)\)"/.exec(l)?.[1]);
    for (const token of tokens) {
      expect(tema, String(token)).toContain(`${token}:`);
    }
  });

  it("as duas linhas do gráfico de tempo têm cores diferentes", () => {
    const tempo = linhas.filter((l) => /dataKey="p(50|95)"/.test(l));
    expect(tempo).toHaveLength(2);
    const cores = tempo.map((l) => /stroke="([^"]+)"/.exec(l)?.[1]);
    expect(new Set(cores).size).toBe(2);
  });
});
