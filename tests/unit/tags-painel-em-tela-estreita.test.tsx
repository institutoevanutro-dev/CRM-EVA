/**
 * A tabela de Etiquetas não cabia em celular nem em tablet: o nome não quebrava
 * de linha, então a tabela pedia a largura do nome mais comprido (medido: 855 px
 * com uma frase de 59 letras, 1.204 com 60 letras sem espaço) num cartão de 343
 * (celular) ou 656 (tablet), e o cartão corta o que passa. Só o nome aparecia;
 * contagens e botões ficavam fora da tela, sem rolagem de lado, e cada linha
 * media 225 px (os quatro botões empilhados numa coluna espremida).
 *
 * Com o CARTÃO abaixo de 896 px (o cartão, não a janela: a barra lateral e as
 * margens tiram espaço) a MESMA tabela vira um bloco por etiqueta, só por CSS,
 * como a lista de Contatos já faz. O jsdom não calcula layout, então a guarda
 * aqui é a classe e o texto; a medida de verdade está na descrição do PR.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LinhaDeVocabulario } from "@/lib/schemas/tags";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { PainelDeTags } from "@/app/app/settings/tags/_painel";

const LONGA = "acompanhamento trimestral com retorno marcado e exame pedido";

const linha = (tag: string): LinhaDeVocabulario => ({
  tag,
  uso_em_contatos: 7,
  uso_em_leads: 3,
  uso_em_conversas: 5,
  em_regras: 1,
  cor: null,
  descricao: null,
  no_vocabulario: true,
});

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PainelDeTags tags={[linha(LONGA), linha("aniversariante")]} idioma="pt-BR" />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("painel de Etiquetas — um bloco por etiqueta quando o cartão é estreito", () => {
  it("quem decide é a largura do cartão, e abaixo de 896 px a tabela deixa de ser tabela", () => {
    montar();
    const tabela = screen.getByRole("table");
    expect(tabela.parentElement!.className).toContain("@container");
    expect(tabela.className).toContain("@max-4xl:block");
    // O cabeçalho de colunas não alinha com bloco nenhum: sai da tela.
    expect(tabela.querySelector("thead")!.className).toContain("@max-4xl:hidden");
    const [, primeira] = screen.getAllByRole("row");
    expect(primeira!.className).toContain("@max-4xl:flex");
    expect(primeira!.className).toContain("@max-4xl:flex-wrap");
  });

  it("⭐ sem o cabeçalho, cada número carrega o nome da sua coluna", () => {
    montar();
    const [, primeira] = screen.getAllByRole("row");
    for (const coluna of ["Contatos", "Leads", "Conversas", "Regras de agente"]) {
      const rotulo = within(primeira!).getByText(coluna);
      // Na tabela larga o cabeçalho já diz: o rótulo de dentro some.
      expect(rotulo.className, coluna).toContain("@4xl:hidden");
      // E fica na MESMA célula do número que ele nomeia.
      expect(rotulo.closest("td")!.textContent, coluna).toMatch(/\d$/);
    }
  });

  it("os botões ganham a linha inteira do bloco", () => {
    montar();
    const [, primeira] = screen.getAllByRole("row");
    const acoes = within(primeira!).getByRole("button", { name: "Renomear" }).closest("td")!;
    expect(acoes.className).toContain("@max-4xl:w-full");
  });

  it("na tabela, os quatro botões ficam numa linha só (quem cede a largura é o nome, que quebra)", () => {
    // Medido com o cartão em 912 px (janela de 1024): sem isto "Excluir" caía
    // para uma segunda linha em TODAS as etiquetas, e a linha media 97 px.
    montar();
    const [, primeira] = screen.getAllByRole("row");
    const acoes = within(primeira!).getByRole("button", { name: "Renomear" }).closest("td")!;
    expect(acoes.className).toContain("@4xl:flex-nowrap");
  });

  it("nome comprido quebra de linha em vez de empurrar a tabela para fora do cartão", () => {
    montar();
    const chip = screen.getByText(LONGA);
    expect(chip.className).toContain("whitespace-normal");
    expect(chip.className).toContain("wrap-anywhere");
  });
});
