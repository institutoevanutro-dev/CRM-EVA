/**
 * Os filtros do Histórico de alterações, na barra comum. O período é um botão:
 * a tela abre sem recorte de data, e os atalhos viram instantes do dia de quem
 * olha (do primeiro ao último instante).
 *
 * Roda com: npx vitest run app/app/audit/_client.test.tsx
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuditFilters } from "@/hooks/audit/useAuditQuery";

import { AuditClient } from "./_client";

const leituras: AuditFilters[] = [];

vi.mock("@/hooks/audit/useAuditQuery", () => ({
  useAuditQuery: (filtros: AuditFilters) => {
    leituras.push(filtros);
    return { data: { pages: [] }, isLoading: false, isError: false, hasNextPage: false };
  },
}));
vi.mock("@/hooks/team/useTeamMembers", () => ({
  useTeamMembers: () => ({
    data: { data: [{ user_id: "u1", full_name: "Pessoa de Teste", email: null }] },
  }),
}));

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

describe("Histórico de alterações: os filtros", () => {
  it("ficam na barra, com Exportar CSV no fim, e a tela abre sem recorte nenhum", () => {
    render(<AuditClient />);

    const barra = screen.getByRole("group", { name: "Filtros" });
    const texto = (nome: string) => screen.getByRole("combobox", { name: nome }).textContent;
    expect(texto("Quem")).toBe("Quem: Todos");
    expect(texto("O quê")).toBe("O quê: Tudo");
    expect(texto("Período")).toBe("Período: Todo o período");
    expect(barra.contains(screen.getByRole("button", { name: "Exportar CSV" }))).toBe(true);
    expect(screen.queryByLabelText("Data inicial")).toBeNull();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
    expect(ultima()).toEqual({ action: undefined, actor_id: undefined, from: undefined, to: undefined });
  });

  it("quem e o quê viram os filtros da leitura", () => {
    render(<AuditClient />);

    escolher("Quem", "Pessoa de Teste");
    escolher("O quê", "Contatos");
    expect(ultima()).toMatchObject({ actor_id: "u1", action: "contact." });
  });

  it("Hoje lê do primeiro ao último instante do dia de quem olha", () => {
    // 22h30 do dia 4 em Brasília: em UTC já é o dia 5.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T01:30:00.000Z"));
    render(<AuditClient />);

    escolher("Período", "Hoje");
    expect(ultima()).toMatchObject({
      from: "2026-12-04T03:00:00.000Z",
      to: "2026-12-05T02:59:59.999Z",
    });
  });

  it("Outro período abre as duas datas, e a data escolhida vale o dia inteiro", () => {
    render(<AuditClient />);

    escolher("Período", "Outro período");
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-11-01" } });
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-11-10" } });
    expect(ultima()).toMatchObject({
      from: "2026-11-01T03:00:00.000Z",
      to: "2026-11-11T02:59:59.999Z",
    });
  });

  it("Exportar CSV vem depois de Limpar filtros, na tela e na ordem do Tab", () => {
    render(<AuditClient />);

    escolher("Quem", "Pessoa de Teste");
    const botoes = within(screen.getByRole("group", { name: "Filtros" })).getAllByRole("button");
    expect(botoes.map((b) => b.textContent)).toEqual(["Limpar filtros", "Exportar CSV"]);
  });

  it("Limpar filtros aparece com filtro ligado e volta a tela à abertura", () => {
    render(<AuditClient />);

    escolher("Período", "Últimos 7 dias");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(ultima()).toEqual({ action: undefined, actor_id: undefined, from: undefined, to: undefined });
    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe("Período: Todo o período");
  });
});
