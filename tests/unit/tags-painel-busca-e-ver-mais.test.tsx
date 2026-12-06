/**
 * A lista de etiquetas mostra 25 por vez e ganha uma busca (varredura visual de
 * 01/12: a tela media 6.479 px, com a lista de contato interno lá no fim).
 *
 * O corte é só do que está À VISTA. Dois pontos em que cortar a lista inteira
 * seria defeito, e que este arquivo guarda:
 *   - a busca procura em TODAS as etiquetas, não só nas 25 da tela;
 *   - "Juntar" segue oferecendo todas como destino.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LinhaDeVocabulario } from "@/lib/schemas/tags";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { PainelDeTags } from "@/app/app/settings/tags/_painel";

function linha(tag: string): LinhaDeVocabulario {
  return {
    tag,
    uso_em_contatos: 1,
    uso_em_leads: 0,
    uso_em_conversas: 0,
    em_regras: 0,
    cor: null,
    descricao: null,
    no_vocabulario: true,
  };
}

/** `etiqueta-01` … `etiqueta-NN`, na ordem alfabética em que o SQL devolve. */
const muitas = (n: number) =>
  Array.from({ length: n }, (_, i) => linha(`etiqueta-${String(i + 1).padStart(2, "0")}`));

function montar(tags: LinhaDeVocabulario[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PainelDeTags tags={tags} idioma="pt-BR" />
    </QueryClientProvider>,
  );
}

/** As linhas de etiqueta à vista (sem o cabeçalho da tabela). */
const linhas = () => screen.getAllByRole("row").slice(1);
const verMais = () => screen.queryByRole("button", { name: /^Ver mais/ });
const busca = () => screen.getByRole("searchbox", { name: "Buscar etiqueta" });

afterEach(() => {
  cleanup();
});

describe("painel de Etiquetas — 25 por vez e busca", () => {
  it("com 60 etiquetas mostra 25 e o botão diz quantas vêm", () => {
    montar(muitas(60));
    expect(linhas()).toHaveLength(25);
    expect(verMais()?.textContent).toBe("Ver mais 25");
  });

  it("cada clique traz mais 25, e o botão some quando acabam", () => {
    montar(muitas(60));
    fireEvent.click(verMais()!);
    expect(linhas()).toHaveLength(50);
    expect(verMais()?.textContent).toBe("Ver mais 10");
    fireEvent.click(verMais()!);
    expect(linhas()).toHaveLength(60);
    expect(verMais()).toBeNull();
  });

  it("quando o botão some, o foco vai para a primeira etiqueta que entrou", () => {
    montar(muitas(60));
    // Enquanto há mais para ver, o botão continua na tela e o foco fica nele.
    verMais()!.focus();
    fireEvent.click(verMais()!);
    expect(document.activeElement).toBe(verMais());

    // No último clique o botão some: sem isto o foco cairia no <body>.
    fireEvent.click(verMais()!);
    expect(verMais()).toBeNull();
    expect(document.activeElement).toBe(linhas()[50]);
  });

  it("o foco só vai para a lista se ficou sem dono: quem está na busca continua na busca", () => {
    montar(muitas(30));
    // O `fireEvent.click` aciona o botão sem mexer no foco, que segue na busca.
    // (Num navegador o clique do mouse tira o foco de lá; o que se guarda aqui é
    // a regra: foco que tem dono não é levado.)
    busca().focus();
    fireEvent.click(verMais()!);
    expect(verMais()).toBeNull();
    expect(document.activeElement).toBe(busca());
  });

  it("com 25 ou menos não há botão", () => {
    montar(muitas(25));
    expect(linhas()).toHaveLength(25);
    expect(verMais()).toBeNull();
  });

  it("⭐ a busca acha a etiqueta que não estava à vista", () => {
    montar(muitas(60));
    expect(screen.queryByText("etiqueta-58")).toBeNull();
    fireEvent.change(busca(), { target: { value: "etiqueta-58" } });
    expect(linhas()).toHaveLength(1);
    expect(screen.getByText("etiqueta-58")).toBeTruthy();
    expect(verMais()).toBeNull();
  });

  it("a busca ignora acento e caixa", () => {
    montar([...muitas(30), linha("Orçamento novo")]);
    fireEvent.change(busca(), { target: { value: "ORCAMENTO" } });
    expect(linhas()).toHaveLength(1);
    expect(screen.getByText("Orçamento novo")).toBeTruthy();
  });

  it("busca sem resultado diz que não achou, em vez de uma tabela vazia", () => {
    montar(muitas(30));
    fireEvent.change(busca(), { target: { value: "não existe" } });
    expect(screen.queryAllByRole("row").slice(1)).toHaveLength(0);
    expect(screen.getByText("Nenhuma etiqueta com esse texto")).toBeTruthy();
  });

  it("mudar a busca volta a mostrar 25", () => {
    montar(muitas(60));
    fireEvent.click(verMais()!);
    expect(linhas()).toHaveLength(50);
    fireEvent.change(busca(), { target: { value: "etiqueta" } });
    expect(linhas()).toHaveLength(25);
  });

  it("⭐ 'Juntar' oferece todas as etiquetas como destino, não só as da tela", () => {
    montar(muitas(60));
    fireEvent.click(within(linhas()[0]!).getByRole("button", { name: "Juntar" }));
    const destino = screen.getByLabelText("Etiqueta de destino");
    // 59 destinos (todas menos a própria) + a opção "Escolha a etiqueta que fica".
    expect(within(destino).getAllByRole("option")).toHaveLength(60);
  });
});
