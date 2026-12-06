/**
 * O SINO MOSTRA O NÚMERO, NÃO UM TETO.
 *
 * O Início dizia "361 pedem a sua atenção" e o sino, com a MESMA conta, dizia
 * "99+": dois números para uma coisa só. O selo cabe três algarismos; o teto
 * passa a ser 999.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { AlertsBell } from "./AlertsBell";
import { useAgentInbox } from "@/hooks/ai/useAgentInbox";

vi.mock("@/hooks/ai/useAgentInbox", () => ({ useAgentInbox: vi.fn() }));
vi.mock("@/hooks/notifications/useSonsDaCentral", () => ({ useSonsDaCentral: vi.fn() }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { is_platform_admin: false, support: false }, activeOrg: { role: "admin", interface_settings: null } }),
}));

const sino = (meus: number | null) =>
  vi.mocked(useAgentInbox).mockReturnValue({
    data: { items: [], open_count: 421, my_open_count: meus },
  } as unknown as ReturnType<typeof useAgentInbox>);

beforeEach(() => vi.clearAllMocks());

describe("sino da Central", () => {
  it.each([
    [1, "1"],
    [361, "361"],
    [999, "999"],
    [1000, "999+"],
  ])("%i avisos para a pessoa aparecem como %s", (meus, texto) => {
    sino(meus);
    render(<AlertsBell />);
    expect(screen.getByTestId("alerts-bell-count")).toHaveTextContent(texto);
    expect(screen.getByRole("link")).toHaveAccessibleName(`Central de avisos — ${meus} para você`);
  });

  it("sem aviso para a pessoa, ou sem a conta, o selo não aparece", () => {
    sino(0);
    const tela = render(<AlertsBell />);
    expect(screen.queryByTestId("alerts-bell-count")).toBeNull();
    sino(null);
    tela.rerender(<AlertsBell />);
    expect(screen.queryByTestId("alerts-bell-count")).toBeNull();
  });
});
