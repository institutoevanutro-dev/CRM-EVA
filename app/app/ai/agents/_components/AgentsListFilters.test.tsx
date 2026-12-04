/**
 * Os filtros da lista de agentes, na barra comum: a busca dentro da caixa, a
 * situação como "Situação: valor" e "Limpar filtros" só com filtro ligado.
 *
 * Roda com: npx vitest run app/app/ai/agents/_components/AgentsListFilters.test.tsx
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AgentsListFilters, type StatusFilter } from "./AgentsListFilters";

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

afterEach(cleanup);

function montar(status: StatusFilter = "all", query = "") {
  const aoMudar = { status: vi.fn(), busca: vi.fn(), arquivados: vi.fn() };
  render(
    <AgentsListFilters
      status={status}
      onStatusChange={aoMudar.status}
      query={query}
      onQueryChange={aoMudar.busca}
      showArchived={false}
      onShowArchivedChange={aoMudar.arquivados}
    />,
  );
  return aoMudar;
}

describe("filtros da lista de agentes", () => {
  it("ficam na barra comum: busca, Situação: Todas e Incluir arquivados", () => {
    montar();
    const barra = screen.getByRole("group", { name: "Filtros" });
    expect(barra.contains(screen.getByRole("searchbox", { name: "Buscar agentes" }))).toBe(true);
    expect(screen.getByRole("combobox", { name: "Situação" }).textContent).toBe("Situação: Todas");
    expect(barra.contains(screen.getByRole("checkbox", { name: "Incluir arquivados" }))).toBe(true);
    // Sem filtro ligado não há o que limpar.
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
  });

  it("escolher a situação sobe o valor; voltar a Todas sobe `all`", () => {
    const aoMudar = montar("paused");
    expect(screen.getByRole("combobox", { name: "Situação" }).textContent).toBe("Situação: Pausado");

    fireEvent.click(screen.getByRole("combobox", { name: "Situação" }));
    fireEvent.click(screen.getByRole("option", { name: "Rascunho" }));
    expect(aoMudar.status).toHaveBeenLastCalledWith("draft");

    fireEvent.click(screen.getByRole("combobox", { name: "Situação" }));
    fireEvent.click(screen.getByRole("option", { name: "Todas" }));
    expect(aoMudar.status).toHaveBeenLastCalledWith("all");
  });

  it("Limpar filtros aparece com busca ou situação e zera as duas", () => {
    const aoMudar = montar("all", "clara");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(aoMudar.status).toHaveBeenCalledWith("all");
    expect(aoMudar.busca).toHaveBeenCalledWith("");
    // "Incluir arquivados" alarga a lista em vez de estreitar: não é zerado.
    expect(aoMudar.arquivados).not.toHaveBeenCalled();
  });
});
