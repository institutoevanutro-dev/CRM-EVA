/**
 * "WhatsApp para avisos" em Equipe (spec 2026-12-05): manager edita o número
 * de cada pessoa; quem não é manager não vê o botão.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { TeamMember } from "@/hooks/team/useTeamMembers";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), warning: vi.fn(), info: vi.fn(), success: vi.fn() } }));

import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { TeamMembersClient } from "./TeamMembersClient";

window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const GERENTE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ERICK = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function membros(zapDoErick: string | null): TeamMember[] {
  const base = { invited_at: null, revoked_at: null, last_sign_in_at: null };
  return [
    { ...base, user_id: GERENTE, role: "manager", accepted_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z", email: "gerente@exemplo.test", full_name: "Gerente", whatsapp_avisos: null },
    { ...base, user_id: ERICK, role: "agent", accepted_at: "2026-01-02T00:00:00Z", created_at: "2026-01-02T00:00:00Z", email: "erick@exemplo.test", full_name: "Erick", whatsapp_avisos: zapDoErick },
  ];
}

function renderizar(podeEditarAvisos: boolean) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <TeamMembersClient currentUserId={GERENTE} canManage={false} podeEditarAvisos={podeEditarAvisos} />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("WhatsApp para avisos", () => {
  it("manager grava o número da pessoa", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: membros(null) });
    vi.mocked(apiClient.patch).mockResolvedValue({ data: { user_id: ERICK, whatsapp_avisos: "5527990002201" } });
    const user = userEvent.setup();
    renderizar(true);

    await user.click(await screen.findByRole("button", { name: "WhatsApp para avisos: Erick" }));
    await user.type(screen.getByRole("textbox"), "(27) 99000-2201");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith(`/api/v1/team/${ERICK}/whatsapp-avisos`, {
        whatsapp_avisos: "(27) 99000-2201",
      }),
    );
    expect(toast.success).toHaveBeenCalledWith("WhatsApp salvo.");
  });

  it("o número gravado aparece legível; sem número, diz que não tem", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: membros("5527990002201") });
    renderizar(true);
    expect(await screen.findByText("WhatsApp para avisos: (27) 99000-2201")).toBeInTheDocument();
    expect(screen.getByText("Sem WhatsApp para avisos")).toBeInTheDocument();
  });

  it("quem não é manager não vê o botão", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: membros(null) });
    renderizar(false);
    expect(await screen.findByText("erick@exemplo.test")).toBeInTheDocument();
    expect(screen.queryByTestId("whatsapp-avisos")).not.toBeInTheDocument();
  });
});
