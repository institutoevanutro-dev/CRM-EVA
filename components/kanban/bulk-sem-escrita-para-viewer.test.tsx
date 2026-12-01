/**
 * A barra de seleção do quadro não oferece ESCRITA a quem só visualiza
 * (porte do upstream #5235, de @webtecnica).
 *
 * A rota em lote (`app/api/v1/leads/bulk/route.ts`) exige `agent` para TODA
 * ação que não é `assign`, e `assign` exige `manager`. Só o "Responsável…"
 * tinha gate na tela: o `viewer` via "Mover para…", "Etiqueta…", "Marcar como
 * perdido…" e "Excluir", clicava e recebia 403. Aqui fica a matriz de papéis
 * inteira, "quem VÊ o quê", com os três papéis lado a lado.
 */
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const papelDaOrg = vi.hoisted(() => ({ atual: "manager" as "manager" | "agent" | "viewer" }));
const useAssignableMembers = vi.hoisted(() => vi.fn(() => ({ data: [] })));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useUser: () => ({ id: "u1", is_platform_admin: false }),
  useActiveOrg: () => ({ orgId: "o1", role: papelDaOrg.atual }),
}));
vi.mock("@/hooks/inbox/useAssignableMembers", () => ({ useAssignableMembers }));
vi.mock("@/hooks/kanban/useBulkAction", () => ({
  useBulkAction: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/kanban/useMotivosDePerdaDoFunil", () => ({
  useMotivosDePerdaDoFunil: () => ["preço alto"],
}));
vi.mock("@/hooks/kanban/useUpdateLead", () => ({
  useLoseLead: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { BulkActionBar } from "./BulkActionBar";

// Funil COM etapa de perda: sem ela "Marcar como perdido…" não aparece nem para
// quem pode, e o caso do `agent` passaria por omissão errada.
const STAGES_COM_PERDA = [
  { id: "s1", name: "Novo", is_lost: false },
  { id: "s-perdido", name: "Perdido", is_lost: true },
] as never;

function montar() {
  render(
    <BulkActionBar
      selectedIds={["lead-1", "lead-2"]}
      stages={STAGES_COM_PERDA}
      pipelineId="p-1"
      tagsExistentes={["vip"]}
      onClear={vi.fn()}
    />,
  );
}

/** As quatro ações de ESCRITA que a rota só aceita de `agent` para cima. */
const ACOES_DE_ESCRITA = ["Mover para…", "Etiqueta…", "Marcar como perdido…", "Excluir"] as const;

beforeEach(() => {
  papelDaOrg.atual = "manager";
  useAssignableMembers.mockClear();
});

describe("BulkActionBar — quem só visualiza não vê ação de escrita (upstream #5235)", () => {
  it("viewer: a barra existe, mas nenhuma das quatro ações de escrita aparece", () => {
    papelDaOrg.atual = "viewer";
    montar();

    // A seleção é legítima e "Cancelar" limpa: o que some é só a escrita.
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    expect(screen.getByText("2 selecionados")).toBeInTheDocument();
    for (const acao of ACOES_DE_ESCRITA) {
      expect(
        screen.queryByRole("button", { name: acao }),
        `"${acao}" não pode ser oferecida a quem a rota recusa com 403`,
      ).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Responsável…" })).not.toBeInTheDocument();
  });

  it("agent: as quatro ações aparecem, e 'Responsável…' (manager) continua escondida", () => {
    papelDaOrg.atual = "agent";
    montar();

    for (const acao of ACOES_DE_ESCRITA) {
      expect(
        screen.getByRole("button", { name: acao }),
        `"${acao}" é escrita de agent`,
      ).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Responsável…" })).not.toBeInTheDocument();
    expect(useAssignableMembers).toHaveBeenCalledWith(false);
  });

  it("manager: vê as quatro ações E 'Responsável…'", () => {
    papelDaOrg.atual = "manager";
    montar();

    for (const acao of ACOES_DE_ESCRITA) {
      expect(screen.getByRole("button", { name: acao })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Responsável…" })).toBeInTheDocument();
    expect(useAssignableMembers).toHaveBeenCalledWith(true);
  });
});
