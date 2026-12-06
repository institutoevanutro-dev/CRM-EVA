/**
 * "Quem resolve cada assunto" na tela (spec 2026-12-05): todo assunto vai no
 * Salvar, "Ninguém" sai como `null`, e quem não tem WhatsApp é avisado.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const salvar = vi.hoisted(() => vi.fn(async (_: unknown) => ({ ok: true as const })));
vi.mock("@/app/actions/settings/salvarResponsaveisPorAssunto", () => ({ salvarResponsaveisPorAssunto: salvar }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { toast } from "sonner";
import { ResponsaveisPorAssunto } from "./_responsaveis-por-assunto";

window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

const ERICK = "33333333-3333-4333-8333-333333333333";
const ANA = "44444444-4444-4444-8444-444444444444";

describe("ResponsaveisPorAssunto", () => {
  it("envia todos os assuntos, 'Ninguém' como null, e avisa quem está sem WhatsApp", async () => {
    const user = userEvent.setup();
    render(
      <ResponsaveisPorAssunto
        inicial={{ clinico: ERICK }}
        membros={[
          { id: ERICK, name: "Erick Teste", temWhatsApp: false },
          { id: ANA, name: "Ana Teste", temWhatsApp: true },
        ]}
      />,
    );
    expect(screen.getAllByText("sem WhatsApp: não recebe aviso no celular")).toHaveLength(1);

    await user.click(screen.getByRole("combobox", { name: "Pedido de atendente e o que não tiver dono" }));
    await user.click(await screen.findByRole("option", { name: "Ana Teste" }));
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Responsáveis salvos."));
    expect(salvar).toHaveBeenCalledWith([
      { assunto: "padrao", user_id: ANA },
      { assunto: "agendamento", user_id: null },
      { assunto: "duvida", user_id: null },
      { assunto: "problema", user_id: null },
      { assunto: "financeiro", user_id: null },
      { assunto: "acesso", user_id: null },
      { assunto: "clinico", user_id: ERICK },
      { assunto: "outro", user_id: null },
    ]);
  });
});
