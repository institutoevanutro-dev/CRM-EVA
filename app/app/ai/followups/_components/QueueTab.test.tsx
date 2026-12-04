/**
 * Os filtros da Fila de follow-ups, na barra comum: a busca dentro da caixa,
 * situação e fluxo como "Nome: valor", e "Limpar filtros" só com filtro ligado.
 *
 * Roda com: npx vitest run app/app/ai/followups/_components/QueueTab.test.tsx
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QueueTab } from "./QueueTab";

type Filtros = { status?: string; pointer_id?: string; q?: string };
const leituras: Filtros[] = [];

vi.mock("@/hooks/followup/useFollowupFlows", () => ({
  useFollowupFlows: () => ({ data: [{ id: "fl1", name: "Retorno de consulta" }] }),
}));
vi.mock("@/hooks/followup/useFollowupQueue", () => ({
  useFollowupQueue: (filtros: Filtros) => {
    leituras.push(filtros);
    return { data: { pages: [] }, isLoading: false, hasNextPage: false, isFetchingNextPage: false };
  },
  useCancelFollowupEnrollment: () => ({ mutate: vi.fn(), isPending: false }),
  useCancelFollowupPromise: () => ({ mutate: vi.fn(), isPending: false }),
}));

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

beforeEach(() => {
  leituras.length = 0;
});
afterEach(cleanup);

function escolher(filtro: string, opcao: string) {
  fireEvent.click(screen.getByRole("combobox", { name: filtro }));
  fireEvent.click(screen.getByRole("option", { name: opcao }));
}
const ultima = () => leituras.at(-1);
const SEM_FILTRO = { status: undefined, pointer_id: undefined, q: undefined };

describe("Fila de follow-ups: os filtros", () => {
  it("ficam na barra e a fila abre sem filtro nenhum", () => {
    render(<QueueTab canWrite />);

    const barra = screen.getByRole("group", { name: "Filtros" });
    expect(barra.contains(screen.getByRole("searchbox", { name: "Buscar contato" }))).toBe(true);
    const texto = (nome: string) => screen.getByRole("combobox", { name: nome }).textContent;
    expect(texto("Filtrar por situação")).toBe("Situação: Todas");
    expect(texto("Filtrar por fluxo")).toBe("Fluxo: Todos");
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
    expect(ultima()).toEqual(SEM_FILTRO);
  });

  it("situação e fluxo viram os filtros da leitura", () => {
    render(<QueueTab canWrite />);

    escolher("Filtrar por situação", "Ativo");
    escolher("Filtrar por fluxo", "Retorno de consulta");
    expect(ultima()).toEqual({ status: "active", pointer_id: "fl1", q: undefined });
  });

  it("Limpar filtros zera a busca, a situação e o fluxo", async () => {
    render(<QueueTab canWrite />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar contato" }), {
      target: { value: "ana" },
    });
    escolher("Filtrar por situação", "Concluído");
    await waitFor(() => expect(ultima()).toMatchObject({ status: "completed", q: "ana" }), {
      timeout: 2_000,
    });

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await waitFor(() => expect(ultima()).toEqual(SEM_FILTRO), { timeout: 2_000 });
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
  });
});
