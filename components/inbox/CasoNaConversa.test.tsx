/**
 * O caso que espera a equipe aparece NO TOPO DA CONVERSA (pedido do dono do
 * produto, 21/12/2026): o aviso no WhatsApp abre a conversa, e quem responde lê
 * o resumo do caso com a conversa logo abaixo. Só o resumo e a caixa — as
 * outras saídas do caso seguem na tela própria, atrás de "Mais opções".
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
let casos: Array<Record<string, unknown>> = [];

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/ai/useCases", () => ({
  useCases: () => ({ data: { cases: casos, open_count: casos.length } }),
  useReplyCase: () => ({ mutate, isPending: false }),
}));

const { CasoNaConversa } = await import("./CasoNaConversa");

function caso(extra: Record<string, unknown>) {
  return {
    id: "case-1",
    title: "Pedido de receita",
    summary: "Cliente pede a receita do mês.",
    blocker: "Só o médico libera receita.",
    status: "awaiting_human",
    kind: "clinico",
    opened_at: "2026-12-21T10:00:00.000Z",
    conversation_id: "conv-1",
    contact_name: null,
    contact_phone: null,
    ...extra,
  };
}

beforeEach(() => {
  mutate.mockReset();
  casos = [];
});

describe("caso no topo da conversa", () => {
  it("mostra o resumo do caso desta conversa, sem o bloqueio nem as quatro opções", () => {
    casos = [caso({}), caso({ id: "case-2", conversation_id: "conv-2", summary: "Outra conversa." })];
    render(<CasoNaConversa conversationId="conv-1" />);

    expect(screen.getByText("Cliente pede a receita do mês.")).toBeTruthy();
    expect(screen.queryByText("Outra conversa.")).toBeNull();
    expect(screen.queryByText("Só o médico libera receita.")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("link", { name: "Mais opções" }).getAttribute("href")).toBe("/app/ai/cases?caso=case-1");
  });

  it("caso que não espera a equipe não aparece; sem caso, nada é desenhado", () => {
    casos = [caso({ status: "awaiting_lead" })];
    const { container } = render(<CasoNaConversa conversationId="conv-1" />);
    expect(container.innerHTML).toBe("");
  });

  it("enviar responde o caso como concluído, com o texto escrito", () => {
    casos = [caso({})];
    render(<CasoNaConversa conversationId="conv-1" />);
    const enviar = screen.getByRole("button", { name: "Enviar" });
    expect((enviar as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Receita liberada, pode buscar amanhã.  " } });
    fireEvent.click(enviar);

    expect(mutate).toHaveBeenCalledWith(
      { id: "case-1", action: "resolved", body: "Receita liberada, pode buscar amanhã." },
      expect.any(Object),
    );
  });
});
