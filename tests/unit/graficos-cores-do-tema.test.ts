/**
 * Gráfico pinta com token do TEMA, nunca com cor montada à mão.
 *
 * Dois defeitos moravam aqui, nos três arquivos de gráfico:
 *
 * 1. `hsl(var(--border))`: os tokens do tema são cores INTEIRAS, não a tríade
 *    de HSL. O navegador descarta o valor inválido e o que aparece é o padrão
 *    do Recharts: dica branca também no tema escuro, linha sem traço.
 * 2. `hsl(262 83% 58%)` e afins: tom fixo, que não segue a marca da instalação
 *    nem o tema escuro.
 *
 * Lê a fonte porque o Recharts não desenha no jsdom; a cor de verdade é medida
 * no navegador, na prova do PR.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const tema = readFileSync(join(raiz, "app/globals.css"), "utf8");

const GRAFICOS = [
  "components/ai/UsageChart.tsx",
  "app/app/ai/evolution/_client.tsx",
  "components/admin/usage/UsageCharts.tsx",
];

describe.each(GRAFICOS)("%s", (arquivo) => {
  const fonte = readFileSync(join(raiz, arquivo), "utf8");

  it("não monta cor com hsl()", () => {
    expect(fonte).not.toMatch(/hsl\(/);
  });

  it("todo token usado existe no tema (token que não existe apaga o traço)", () => {
    const tokens = [...fonte.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
    expect(tokens.length).toBeGreaterThan(0);
    for (const token of new Set(tokens)) {
      expect(tema, String(token)).toContain(`${token}:`);
    }
  });
});
