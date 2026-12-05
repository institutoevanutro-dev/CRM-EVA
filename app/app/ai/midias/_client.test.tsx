/**
 * A BIBLIOTECA ABRE DOBRADA.
 *
 * A varredura visual de 01/12/2026 mediu esta tela com 44.494 px de altura: 34
 * mídias, cada uma com os dois arquivos, o termo de uso e os botões abertos ao
 * mesmo tempo. Cada mídia passa a ser uma linha fechada (miniatura, título e
 * situação) que abre quando se vai mexer nela.
 *
 * O que estes testes trancam: a linha nasce fechada, o que identifica a mídia
 * fica no resumo e o que se edita fica dentro, e a mídia recém-criada já vem
 * aberta (o passo seguinte de quem cria é subir o arquivo).
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MidiaItem } from "@/hooks/ai/useMidias";

const estado = vi.hoisted(() => ({ itens: [] as unknown[], criar: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/ai/useMidias", () => {
  const mutacao = () => ({ isPending: false, mutateAsync: vi.fn(async () => ({})) });
  return {
    useMidias: () => ({ data: estado.itens, isLoading: false, isError: false, refetch: vi.fn() }),
    useCriarMidia: () => ({ isPending: false, mutateAsync: estado.criar }),
    useEditarMidia: mutacao,
    useApagarMidia: mutacao,
    useSubirArquivo: mutacao,
    useRemoverArquivo: mutacao,
  };
});

// O jsdom não rola a tela; a mídia recém-criada pede para aparecer.
window.HTMLElement.prototype.scrollIntoView = vi.fn();

import { BibliotecaDeMidias } from "./_client";

function midia(extra: Partial<MidiaItem>): MidiaItem {
  return {
    id: "m-1",
    title: "Fachada",
    when_to_use: null,
    tags: [],
    contains_person: false,
    offered_to_ai: true,
    consent_subject: null,
    consent_scope: null,
    consent_signed_at: null,
    consent_expires_at: null,
    consent_revoked_at: null,
    situacao: "pronta",
    variantes: [],
    ...extra,
  };
}

const linhas = () => screen.getAllByTestId("midia-item") as HTMLDetailsElement[];
const resumoDe = (linha: HTMLElement) => linha.querySelector("summary") as HTMLElement;

beforeEach(() => {
  estado.criar.mockReset();
});

describe("a Biblioteca de mídias abre dobrada", () => {
  it("cada mídia é uma linha fechada, com o título e a situação à vista", () => {
    estado.itens = [
      midia({ id: "m-1", title: "Fachada" }),
      midia({ id: "m-2", title: "Vídeo de boas-vindas", situacao: "sem_termo", offered_to_ai: false }),
    ];
    render(<BibliotecaDeMidias />);

    expect(linhas().map((l) => l.tagName)).toEqual(["DETAILS", "DETAILS"]);
    expect(linhas().map((l) => l.open)).toEqual([false, false]);

    const [fachada, video] = linhas().map(resumoDe);
    expect(within(fachada!).getByText("Fachada")).toBeTruthy();
    expect(within(fachada!).getByTestId("midia-situacao").textContent).toBe("Pronta");
    expect(within(video!).getByTestId("midia-situacao").textContent).toBe("Sem termo");
    expect(within(video!).getByTestId("midia-fora-da-ia")).toBeTruthy();
  });

  it("o que se edita fica dentro da linha, fora do resumo", () => {
    estado.itens = [midia({ id: "m-1", title: "Fachada" })];
    render(<BibliotecaDeMidias />);

    const linha = linhas()[0]!;
    for (const peca of ["midia-arquivo-A", "midia-arquivo-B", "midia-editar", "midia-apagar"]) {
      expect(within(linha).getByTestId(peca)).toBeTruthy();
      expect(within(resumoDe(linha)).queryByTestId(peca)).toBeNull();
    }
  });

  it("a miniatura é a imagem do Arquivo A; vídeo e mídia sem arquivo ganham um desenho", () => {
    estado.itens = [
      midia({ id: "m-1", title: "Fachada", variantes: [{ key: "A", mime: "image/png", size_bytes: 10, url: "https://exemplo.test/a.png" }] }),
      midia({ id: "m-2", title: "Vídeo", variantes: [{ key: "A", mime: "video/mp4", size_bytes: 10, url: "https://exemplo.test/v.mp4" }] }),
      midia({ id: "m-3", title: "Sem arquivo" }),
    ];
    render(<BibliotecaDeMidias />);

    const [foto, video, vazia] = linhas().map(resumoDe);
    expect(foto!.querySelector("img")?.getAttribute("src")).toBe("https://exemplo.test/a.png");
    for (const semFoto of [video!, vazia!]) {
      expect(semFoto.querySelector("img")).toBeNull();
      expect(semFoto.querySelector("svg")).not.toBeNull();
    }
  });

  it("a mídia recém-criada já vem aberta, para subir o arquivo; as outras seguem fechadas", async () => {
    estado.itens = [midia({ id: "m-1", title: "Fachada" })];
    estado.criar.mockImplementation(async () => {
      estado.itens = [...estado.itens, midia({ id: "m-9", title: "Cardápio da semana" })];
      return { data: { id: "m-9" } };
    });
    render(<BibliotecaDeMidias />);

    fireEvent.click(screen.getByTestId("midia-nova"));
    fireEvent.change(screen.getByTestId("midia-titulo"), { target: { value: "Cardápio da semana" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(linhas()).toHaveLength(2));
    const aberta = (titulo: string) => linhas().find((l) => within(resumoDe(l)).queryByText(titulo))!.open;
    expect(aberta("Cardápio da semana")).toBe(true);
    expect(aberta("Fachada")).toBe(false);
  });
});
