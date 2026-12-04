/**
 * Os filtros de Leads recebidos, na barra comum: a busca dentro da caixa e
 * aplicando sozinha, Fonte e Resultado como "Nome: valor", e o período num
 * botão (a tela abre sem recorte de data).
 *
 * Roda com: npx vitest run app/app/webhooks/_components/CapturasTab.test.tsx
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LeadCaptureFilters } from "@/hooks/webhooks/useLeadCaptures";

import { CapturasTab } from "./CapturasTab";

const leituras: LeadCaptureFilters[] = [];

vi.mock("@/hooks/webhooks/useLeadCaptures", () => ({
  useLeadCaptures: (filtros: LeadCaptureFilters) => {
    leituras.push(filtros);
    return { data: { pages: [] }, isLoading: false, isError: false, hasNextPage: false };
  },
}));
vi.mock("@/hooks/webhooks/useWebhookSources", () => ({
  useWebhookSources: () => ({ data: { data: [{ id: "f1", name: "Formulário do site" }] } }),
}));
// O painel de detalhe só abre ao clicar numa linha, e aqui não há linha.
vi.mock("./CapturaDetail", () => ({ CapturaDetail: () => null }));

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

// O CI roda em UTC, onde o dia de quem olha e o de UTC são o mesmo: sem fixar o
// fuso, as datas daqui passavam com a tela contando o dia em UTC.
const FUSO_DO_PROCESSO = process.env.TZ;
process.env.TZ = "America/Sao_Paulo";
afterAll(() => {
  if (FUSO_DO_PROCESSO === undefined) delete process.env.TZ;
  else process.env.TZ = FUSO_DO_PROCESSO;
});

beforeEach(() => {
  leituras.length = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function escolher(filtro: string, opcao: string) {
  fireEvent.click(screen.getByRole("combobox", { name: filtro }));
  fireEvent.click(screen.getByRole("option", { name: opcao }));
}
const ultima = () => leituras.at(-1);

describe("Leads recebidos: os filtros", () => {
  it("ficam na barra e a tela abre sem recorte nenhum", () => {
    render(<CapturasTab />);

    const barra = screen.getByRole("group", { name: "Filtros" });
    expect(barra.contains(screen.getByRole("searchbox", { name: "Nome, telefone ou e-mail" }))).toBe(true);
    const texto = (nome: string) => screen.getByRole("combobox", { name: nome }).textContent;
    expect(texto("Filtrar por fonte")).toBe("Fonte: Todas");
    expect(texto("Filtrar por resultado")).toBe("Resultado: Todos");
    expect(texto("Período")).toBe("Período: Todo o período");
    expect(screen.queryByRole("button", { name: "Buscar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
    expect(ultima()).toEqual({});
  });

  it("a busca aplica sozinha, 300 ms depois da última tecla, e não antes", () => {
    vi.useFakeTimers();
    render(<CapturasTab />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Nome, telefone ou e-mail" }), {
      target: { value: "  ana  " },
    });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(ultima()).toEqual({});
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(ultima()).toEqual({ q: "ana" });
  });

  it("fonte, resultado e período viram os filtros da leitura", () => {
    // 22h30 do dia 4 em Brasília: em UTC já é o dia 5.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T01:30:00.000Z"));
    render(<CapturasTab />);

    escolher("Filtrar por fonte", "Formulário do site");
    escolher("Filtrar por resultado", "Não entrou");
    escolher("Período", "Hoje");
    expect(ultima()).toEqual({
      source_id: "f1",
      outcome: "recusado",
      from: "2026-12-04T03:00:00.000Z",
      to: "2026-12-05T02:59:59.999Z",
    });
  });

  it("Limpar filtros zera a busca, as escolhas e o período", async () => {
    render(<CapturasTab />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Nome, telefone ou e-mail" }), {
      target: { value: "ana" },
    });
    escolher("Filtrar por resultado", "Reenvio");
    escolher("Período", "Últimos 7 dias");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    await waitFor(() => expect(ultima()).toEqual({}), { timeout: 2_000 });
    expect(
      (screen.getByRole("searchbox", { name: "Nome, telefone ou e-mail" }) as HTMLInputElement).value,
    ).toBe("");
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
  });
});
