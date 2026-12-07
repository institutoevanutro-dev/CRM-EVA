/**
 * PAINEL DA PLATAFORMA › DETALHE DA AUDITORIA: O CARTÃO "QUEM FEZ" SEGUE O
 * IDIOMA (porte do upstream #5651).
 *
 * O título do cartão de quem realizou a ação estava escrito direto no JSX, em
 * inglês ("Actor"). O caso monta o detalhe em português e em espanhol e confere
 * o título pelo papel de cabeçalho.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";

import { AuditDetailClient } from "@/app/admin/(protected)/audit/[entryId]/_client";
import { IdiomaProvider } from "@/lib/i18n/IdiomaProvider";

vi.mock("@/hooks/useAdminAuditEntry", () => ({
  useAdminAuditEntry: () => ({
    data: {
      data: {
        entry: {
          id: "11111111-1111-4111-8111-111111111111",
          organization_id: null,
          action: "lead.updated",
          actor_user_id: null,
          resource_type: null,
          resource_id: null,
          metadata: {},
          request_id: "22222222-2222-4222-8222-222222222222",
          created_at: "2026-11-18T00:00:00.000Z",
          acting_as_platform_admin: false,
          bypassed_rls: false,
          actor_ip: null,
          actor_user_agent: null,
        },
        tenant: null,
        actor: null,
      },
    },
    isLoading: false,
    isError: false,
  }),
}));

function renderDetail(locale: "pt-BR" | "es") {
  render(
    <IdiomaProvider locale={locale}>
      <AuditDetailClient entryId="11111111-1111-4111-8111-111111111111" />
    </IdiomaProvider>,
  );
}

afterEach(cleanup);

describe("detalhe da auditoria", () => {
  it("em português e espanhol, o cartão de quem fez aparece traduzido", () => {
    renderDetail("pt-BR");
    expect(screen.getByRole("heading", { name: "Quem fez" })).toBeInTheDocument();
    expect(screen.queryByText("Actor")).toBeNull();

    cleanup();

    renderDetail("es");
    expect(screen.getByRole("heading", { name: "Quién lo hizo" })).toBeInTheDocument();
    expect(screen.queryByText("Actor")).toBeNull();
  });
});
