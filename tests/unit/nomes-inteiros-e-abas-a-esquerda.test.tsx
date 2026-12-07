/**
 * Duas regras de tela da varredura visual de dezembro de 2026. Moram aqui, em
 * classe, porque o jsdom não mede largura; a medida de verdade é a do navegador.
 *
 * 1. A BARRA DE ABAS FICA À ESQUERDA, do tamanho das abas. Esticada pelo pai
 *    (`flex-col`, `grid`) ela centralizava as abas numa barra larga: em Equipe,
 *    Follow-ups, Conexões e no agente a navegação aparecia no meio, e nas outras
 *    telas à esquerda.
 *
 * 2. NOME QUE A PESSOA ESCREVEU NÃO É CORTADO EM UMA LINHA. Etapa do funil e nome
 *    de follow-up quebram em até duas linhas e trazem o nome inteiro no `title`:
 *    "Agendou consulta de avali…" não diz qual etapa é.
 *
 * Roda com: npx vitest run tests/unit/nomes-inteiros-e-abas-a-esquerda.test.tsx
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

afterEach(cleanup);

describe("a barra de abas", () => {
  it("é do tamanho das abas e começa na esquerda, sem centralizar", () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">Uma</TabsTrigger>
          <TabsTrigger value="b">Outra</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    const classes = screen.getByRole("tablist").className.split(/\s+/);
    expect(classes).toContain("w-fit");
    expect(classes).toContain("justify-start");
    // Centralizar por margem automática ou por `justify-center`, em qualquer variante.
    expect(classes.filter((c) => /(^|:)(m[sexlr]-auto|justify-center)$/.test(c))).toEqual([]);
  });
});

describe("nome escrito pela pessoa", () => {
  it.each([
    ["app/app/painel-do-funil/_components/PainelDoFunilClient.tsx", "e.nome"],
    ["app/app/metrics/_components/MetricsClient.tsx", "s.stage_name"],
    ["app/app/ai/followups/_components/FlowsList.tsx", "flow.name"],
  ])("%s mostra {%s} em até duas linhas, com o nome inteiro no title", (arquivo, nome) => {
    const fonte = readFileSync(join(process.cwd(), arquivo), "utf8");
    // A tag que abre logo antes de `{nome}`: é ela que decide se o nome cabe.
    const fecha = fonte.search(new RegExp(`>\\s*\\{${nome.replace(".", "\\.")}\\}`));
    expect(fecha, `{${nome}} não é mais o conteúdo de uma tag em ${arquivo}`).toBeGreaterThan(-1);
    const tag = fonte.slice(fonte.lastIndexOf("<", fecha), fecha + 1);
    expect(tag).toContain(`title={${nome}}`);
    const classes = /className="([^"]*)"/.exec(tag)?.[1]?.split(/\s+/) ?? [];
    expect(classes).toContain("line-clamp-2");
    expect(classes).toContain("break-words");
    expect(classes).not.toContain("truncate");
  });
});
