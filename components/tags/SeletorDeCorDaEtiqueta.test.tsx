import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PALETA_DE_ETAPAS } from "@/lib/kanban/cor-da-etapa";
import { SeletorDeCorDaEtiqueta } from "./SeletorDeCorDaEtiqueta";

// Issue #2718 — o gatilho existe só para quem a rota não recusa (manager+,
// requireRole em /api/v1/tags/vocabulario), e a escolha devolve o MESMO hex
// da paleta do painel de Settings, pelo nome do tom.

let papel = "manager";

vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({ activeOrg: { role: papel } }),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

describe("SeletorDeCorDaEtiqueta (#2718)", () => {
  beforeEach(() => {
    papel = "manager";
  });
  afterEach(() => cleanup());

  it("não existe para papel abaixo de manager (a escrita recusaria)", () => {
    papel = "agent";
    render(<SeletorDeCorDaEtiqueta cor={null} onChange={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: "Cor da etiqueta" }),
    ).not.toBeInTheDocument();
  });

  it("manager abre a paleta e escolhe um tom pelo NOME, recebendo o hex", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SeletorDeCorDaEtiqueta cor={null} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Cor da etiqueta" }));
    // Os oito tons da paleta, rotulados por NOME_DO_TOM — não pelo hex.
    expect(screen.getByRole("button", { name: "Amarelo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Âmbar" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Roxo" }));
    expect(onChange).toHaveBeenCalledWith("#7a4f7f");
  });

  it("etapa com o tom vivo gravado antes: o gatilho e a paleta mostram o tom fechado", async () => {
    const user = userEvent.setup();
    const fechado = PALETA_DE_ETAPAS[0]!.cor;
    render(
      <SeletorDeCorDaEtiqueta
        cor="#378ADD"
        onChange={vi.fn()}
        paleta={PALETA_DE_ETAPAS}
        rotulo="Cor da etapa"
      />,
    );
    const gatilho = screen.getByRole("button", { name: "Cor da etapa" });
    const ponto = gatilho.querySelector("span[aria-hidden]") as HTMLElement;
    const esperado = document.createElement("span");
    esperado.style.backgroundColor = fechado;
    expect(ponto.style.backgroundColor).toBe(esperado.style.backgroundColor);
    await user.click(gatilho);
    expect(screen.getByRole("button", { name: "Azul (entrada)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("escolher o que já está escolhido fecha e não devolve nada (não é mudança)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    // O tom vivo gravado antes conta como o tom de agora.
    const { unmount } = render(
      <SeletorDeCorDaEtiqueta cor="#378ADD" onChange={onChange} paleta={PALETA_DE_ETAPAS} rotulo="Cor da etapa" />,
    );
    await user.click(screen.getByRole("button", { name: "Cor da etapa" }));
    await user.click(screen.getByRole("button", { name: "Azul (entrada)" }));
    expect(screen.queryByRole("button", { name: "Azul (entrada)" })).not.toBeInTheDocument();
    unmount();

    render(<SeletorDeCorDaEtiqueta cor={null} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Cor da etiqueta" }));
    await user.click(screen.getByRole("button", { name: "Sem cor" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("opção “Sem cor” devolve null", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SeletorDeCorDaEtiqueta cor="#ab4aba" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Cor da etiqueta" }));
    await user.click(screen.getByRole("button", { name: "Sem cor" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
