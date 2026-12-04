/**
 * O período da Evolução da IA, na barra comum: um botão com atalhos, e as duas
 * datas só em "Outro período". Todos os números da tela saem desse intervalo.
 *
 * Roda com: npx vitest run app/app/ai/evolution/_client.test.tsx
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ultimosDiasUtc } from "@/lib/periodo/ultimos-dias-utc";

import { EvolutionClient } from "./_client";

const leituras: Array<{ from: string; to: string }> = [];

// A leitura fica "carregando": o que se prova aqui é o intervalo pedido.
vi.mock("@/hooks/ai/useEvolution", () => ({
  useEvolution: (intervalo: { from: string; to: string }) => {
    leituras.push(intervalo);
    return { data: undefined, error: null };
  },
}));

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

const ABERTURA = { from: "2026-11-05", to: "2026-12-04" };

beforeEach(() => {
  leituras.length = 0;
});
afterEach(cleanup);

function escolherPeriodo(opcao: string) {
  fireEvent.click(screen.getByRole("combobox", { name: "Período" }));
  fireEvent.click(screen.getByRole("option", { name: opcao }));
}

describe("Evolução da IA: o período", () => {
  it("abre na barra em Últimos 30 dias, sem datas na tela, lendo o intervalo que o servidor mandou", () => {
    render(<EvolutionClient defaultRange={ABERTURA} />);

    const periodo = screen.getByRole("combobox", { name: "Período" });
    expect(screen.getByRole("group", { name: "Filtros" }).contains(periodo)).toBe(true);
    expect(periodo.textContent).toBe("Período: Últimos 30 dias");
    expect(screen.queryByLabelText("Data inicial")).toBeNull();
    expect(leituras.at(-1)).toEqual(ABERTURA);
  });

  it("Últimos 7 dias lê os 7 dias que terminam hoje, em UTC", () => {
    render(<EvolutionClient defaultRange={ABERTURA} />);

    escolherPeriodo("Últimos 7 dias");
    const { de, ate } = ultimosDiasUtc(7);
    expect(leituras.at(-1)).toEqual({ from: de, to: ate });
  });

  it("Outro período parte das datas que valiam, e mudar uma data relê", () => {
    render(<EvolutionClient defaultRange={ABERTURA} />);

    escolherPeriodo("Outro período");
    expect((screen.getByLabelText("Data inicial") as HTMLInputElement).value).toBe(ABERTURA.from);
    expect((screen.getByLabelText("Data final") as HTMLInputElement).value).toBe(ABERTURA.to);

    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-11-20" } });
    expect(leituras.at(-1)).toEqual({ from: ABERTURA.from, to: "2026-11-20" });
  });
});
