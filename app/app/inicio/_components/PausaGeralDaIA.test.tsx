/**
 * O botão "Pausar a IA" do Início: quem vê o quê, e o que cada clique pede ao servidor.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ post: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: { post: h.post } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { PausaGeralDaIA } from "./PausaGeralDaIA";

const PAUSA = { desde: "2026-11-30T13:40:00.000Z", por_user_id: null, por_nome: "Gestora Teste" };

beforeEach(() => {
  vi.clearAllMocks();
  h.post.mockResolvedValue({ data: { pausada: true } });
});

describe("PausaGeralDaIA", () => {
  it("ligada e sem permissão: nada aparece", () => {
    const { container } = render(<PausaGeralDaIA pausa={null} podeMudar={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("ligada: pausar pede confirmação e só então manda { pausada: true }", async () => {
    render(<PausaGeralDaIA pausa={null} podeMudar />);
    await userEvent.click(screen.getByTestId("pausar-a-ia"));
    expect(h.post).not.toHaveBeenCalled();
    expect(await screen.findByText("Pausar a IA em todas as conversas?")).toBeInTheDocument();
    const confirmar = screen.getAllByRole("button", { name: "Pausar a IA" }).at(-1)!;
    await userEvent.click(confirmar);
    expect(h.post).toHaveBeenCalledWith("/api/v1/ai/pausa-geral", { pausada: true });
    expect(h.refresh).toHaveBeenCalled();
  });

  it("pausada: todos veem o aviso com quem pausou; só gerente/admin vê Religar, que manda { pausada: false } sem confirmar", async () => {
    const { rerender } = render(<PausaGeralDaIA pausa={PAUSA} podeMudar={false} />);
    expect(screen.getByTestId("pausa-geral-pausada")).toHaveTextContent("A IA está pausada desde");
    expect(screen.getByTestId("pausa-geral-pausada")).toHaveTextContent("por Gestora Teste");
    expect(screen.queryByTestId("religar-a-ia")).toBeNull();

    rerender(<PausaGeralDaIA pausa={PAUSA} podeMudar />);
    await userEvent.click(screen.getByTestId("religar-a-ia"));
    expect(h.post).toHaveBeenCalledWith("/api/v1/ai/pausa-geral", { pausada: false });
  });

  it("valor torto no banco (sem data): ainda diz que está pausada e deixa religar", () => {
    render(<PausaGeralDaIA pausa={{ desde: null, por_user_id: null, por_nome: null }} podeMudar />);
    expect(screen.getByTestId("pausa-geral-pausada")).toHaveTextContent("A IA está pausada.");
    expect(screen.getByTestId("religar-a-ia")).toBeEnabled();
  });
});
