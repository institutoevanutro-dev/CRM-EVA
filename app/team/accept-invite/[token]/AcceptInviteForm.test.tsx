import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/team/acceptInvite", () => ({
  acceptInviteAction: vi.fn(async () => ({ ok: false, error: "invalid_or_expired" })),
}));

import { AcceptInviteForm } from "./AcceptInviteForm";

describe("AcceptInviteForm", () => {
  it("o aviso de falha sai na cor de erro", async () => {
    render(
      <AcceptInviteForm token="t" label="Aceitar convite" failureLabel="Convite inválido" pendingLabel="Aceitando…" />,
    );
    fireEvent.submit(screen.getByRole("button", { name: "Aceitar convite" }).closest("form")!);
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toBe("Convite inválido");
    expect(alerta.className).toContain("text-destructive");
  });
});
