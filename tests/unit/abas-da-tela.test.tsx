/**
 * Telas parecidas dividem uma entrada do menu e aparecem como abas no topo de cada uma
 * (03/12/2026). Quem decide quais abas é `abasDaTela` (lib/navigation/menu.ts, coberta em
 * `menu-por-tarefa.test.ts`); aqui é a faixa que a pessoa vê e clica.
 */
import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import { AbasDaTela } from "@/components/shell/AbasDaTela";
import type { ActiveOrg, AuthUser } from "@/lib/auth/types";

const authRef: { user: Pick<AuthUser, "is_platform_admin">; activeOrg: ActiveOrg | null } = {
  user: { is_platform_admin: false },
  activeOrg: null,
};
vi.mock("@/hooks/auth/AuthProvider", () => ({ useAuth: () => authRef }));
const rota = { atual: "/app/inbox" };
vi.mock("next/navigation", () => ({
  useRouter: () => ({ prefetch: vi.fn() }),
  usePathname: () => rota.atual,
}));

function em(pathname: string, role: ActiveOrg["role"] = "admin") {
  authRef.activeOrg = { orgId: "org-1", name: "Org", role };
  rota.atual = pathname;
  return render(<AbasDaTela />);
}

afterEach(cleanup);

describe("abas da tela", () => {
  it("numa tela de família, mostra as telas irmãs como abas e marca a atual", () => {
    em("/app/radar");
    const faixa = screen.getByRole("navigation", { name: "Abas de Pendências" });
    expect(within(faixa).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Central de avisos", "/app/ai/inbox"],
      ["Casos", "/app/ai/cases"],
      ["Radar", "/app/radar"],
      ["Tarefas", "/app/tasks"],
      ["Propostas", "/app/ai/proposals"],
    ]);
    expect(within(faixa).getByRole("link", { current: "page" })).toHaveTextContent("Radar");
  });

  it("só mostra o que o papel vê", () => {
    em("/app/radar", "viewer");
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["Central de avisos", "Radar", "Tarefas", "Propostas"]);
  });

  it("em Conhecimento a aba tem nome curto, e a tela de detalhe mantém a aba da lista acesa", () => {
    em("/app/ai/knowledge/sources/abc");
    const faixa = screen.getByRole("navigation", { name: "Abas de Conhecimento" });
    expect(within(faixa).getAllByRole("link").map((a) => a.textContent)).toEqual(["Materiais", "Perguntas frequentes", "Mídias", "Memória", "Habilidades"]);
    expect(within(faixa).getByRole("link", { current: "page" })).toHaveAttribute("href", "/app/ai/knowledge/sources");
  });

  it("fora de família, ou com uma aba só, não desenha nada", () => {
    for (const [pathname, role] of [["/app/inbox", "admin"], ["/app/ai/agents", "admin"], ["/app/settings", "admin"], ["/app/activities", "viewer"]] as const) {
      const { container } = em(pathname, role);
      expect(container, pathname).toBeEmptyDOMElement();
      cleanup();
    }
  });

  it("cada aba tem alvo de 44 px no toque e não pede a tela antes de alguém ir a ela", () => {
    em("/app/metrics");
    for (const aba of screen.getAllByRole("link")) expect(aba.className).toContain("min-h-11");
  });

  // Medido no navegador (03/12/2026): `overflow-x-auto` sozinho deixava a faixa rolar 1 px para cima.
  it("a faixa rola de lado na tela estreita, e só de lado", () => {
    em("/app/metrics");
    const classes = screen.getByRole("navigation").className.split(" ");
    expect(classes).toContain("overflow-x-auto");
    expect(classes).toContain("overflow-y-hidden");
    // Sem barra de rolagem desenhada: onde ela ocupa lugar (mouse, Windows), a faixa cresceria 11 a
    // 15 px e a conta de `--altura-das-abas` deixaria de fechar.
    expect(classes).toContain("[scrollbar-width:none]");
    expect(classes).toContain("[&::-webkit-scrollbar]:hidden");
  });

  // Painel do funil e Meta Ads sangram até as bordas do conteúdo e ocupam a altura toda. Medido
  // (03/12/2026): com a faixa em cima e sem o desconto, as duas rolavam 68 px mesmo vazias.
  it("a casca avisa a altura da faixa, e a tela que sangra até as bordas a desconta", () => {
    em("/app/metrics");
    expect(screen.getByRole("navigation")).toHaveAttribute("data-abas-da-tela");
    expect(readFileSync("app/app/_components/AppShell.tsx", "utf8")).toContain("has-[[data-abas-da-tela]]:[--altura-das-abas:");
    for (const arquivo of ["app/app/painel-do-funil/page.tsx", "app/app/ads/meta/page.tsx"]) {
      const alturas = readFileSync(arquivo, "utf8").match(/min-h-\[calc\(100%[^\]]*\)\]/g) ?? [];
      expect(alturas.length, arquivo).toBeGreaterThan(0);
      for (const a of alturas) expect(a, arquivo).toContain("-var(--altura-das-abas,0px)");
    }
  });
});
