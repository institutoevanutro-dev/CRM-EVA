/**
 * Desde 10/10/2026 o menu lateral segue o PrecificaEva e o Financeiro: cada ÁREA é um
 * grupo que abre e fecha mostrando as suas telas (antes, abas no topo). O que protege:
 *
 *  - a hierarquia existe (o usuário reclamou de 17 itens no mesmo peso visual): só o
 *    grupo da tela atual nasce aberto;
 *  - as telas do dia (Início, Conversas, Agenda, Funis, Contatos) e as Pendências ficam
 *    sempre à vista e NO MESMO LUGAR com a barra recolhida ou aberta (03/12): o que está
 *    embaixo do mouse não muda quando ela abre;
 *  - telas parecidas dividem UMA entrada (Pendências, Conhecimento, Desempenho…) e viram
 *    abas no topo da tela (`AbasDaTela`): a entrada acende em qualquer uma delas;
 *  - Clínica e Integrações saíram do menu: as telas delas abrem pela página de Configurações;
 *  - área sem tela visível para o papel não aparece;
 *  - colapsado não renderiza lista nenhuma: só as entradas sempre à vista;
 *  - aberto, o nome do grupo é um botão que SÓ abre e fecha (D1.10), em sanfona:
 *    um grupo aberto por vez (pedido do André, 14/11);
 *  - a barra nasce recolhida e abre ao passar o mouse (14/11).
 *
 * A regra de quem-vê-o-quê é do registro e está coberta em
 * `navegacao-registry.test.ts`; aqui é a superfície.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { Sidebar, SidebarContent } from "@/components/shell/Sidebar";
import type { ActiveOrg, AuthUser } from "@/lib/auth/types";

const authRef: { user: Pick<AuthUser, "is_platform_admin">; activeOrg: ActiveOrg | null } = {
  user: { is_platform_admin: false },
  activeOrg: null,
};

vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => authRef,
  usePermission: () => false,
}));
const rota = { atual: "/app/inbox" };
vi.mock("next/navigation", () => ({
  useRouter: () => ({ prefetch: vi.fn() }),
  usePathname: () => rota.atual,
}));
vi.mock("@/components/connections/ConnectionHealthDot", () => ({
  ConnectionHealthDot: () => <span data-testid="saude-da-conexao" />,
}));
// Busca a versão via react-query; sem QueryClientProvider ele lança, e o
// rodapé de versão não é o que estes testes examinam.
vi.mock("@/components/shell/VersionFooter", () => ({
  VersionFooter: () => null,
}));

function comoPapel(role: ActiveOrg["role"]) {
  authRef.user = { is_platform_admin: false };
  authRef.activeOrg = { orgId: "org-1", name: "Org", role };
}

afterEach(() => {
  cleanup();
  rota.atual = "/app/inbox";
  window.localStorage.clear();
});

describe("Sidebar por área", () => {
  const nav = () => screen.getByRole("navigation", { name: "Navegação principal" });
  const rotulos = () =>
    Array.from(nav().querySelectorAll("a, button")).map((a) => a.textContent?.trim());
  const DO_DIA = [
    ["Início", "/app/inicio"],
    ["Conversas", "/app/inbox"],
    ["Agenda", "/app/agenda"],
    ["Funis", "/app/kanban"],
    ["Contatos", "/app/contacts"],
    ["Pendências", "/app/ai/inbox"],
  ];

  it("mostra as entradas sempre à vista e depois os grupos, só com o grupo da tela atual aberto", () => {
    comoPapel("admin");
    rota.atual = "/app/ai/memory";
    render(<SidebarContent collapsed={false} />);
    expect(rotulos()).toEqual([
      "Início", "Conversas", "Agenda", "Funis", "Contatos", "Pendências",
      "Atendimento e vendas",
      "Assistente", "Agentes", "Roteadores", "Follow-ups", "Conhecimento",
      "Análise",
    ]);
    expect(screen.queryByRole("navigation", { name: "Telas de Análise" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Ver tudo" })).toBeNull();
    // Configurações é porta fixa no rodapé, fora da área que rola.
    const config = screen.getByRole("link", { name: "Configurações" });
    expect(config).toHaveAttribute("href", "/app/settings");
    expect(nav().contains(config)).toBe(false);
  });

  it("as entradas sempre à vista ficam no mesmo lugar com a barra recolhida e aberta", () => {
    comoPapel("admin");
    const doDia = () =>
      Array.from(nav().querySelectorAll("a"))
        .filter((a) => !a.closest(".overflow-y-auto"))
        .map((a) => [a.getAttribute("title") ?? a.textContent?.trim(), a.getAttribute("href")]);
    render(<SidebarContent collapsed />);
    expect(doDia()).toEqual(DO_DIA);
    cleanup();
    render(<SidebarContent collapsed={false} />);
    expect(doDia()).toEqual(DO_DIA);
  });

  it("Clínica e Integrações saíram do menu: as telas delas acendem a porta de Configurações", () => {
    comoPapel("admin");
    rota.atual = "/app/team";
    render(<SidebarContent collapsed={false} />);
    for (const fora of ["Clínica", "Integrações", "Equipe", "Conexões", "Produtos", "Chaves de acesso à IA"]) {
      expect(rotulos(), fora).not.toContain(fora);
    }
    expect(screen.getByRole("link", { name: "Configurações" })).toHaveAttribute("aria-current", "page");
  });

  it("Minha conta abre pelo cartão de quem está logado, não por um grupo", () => {
    comoPapel("admin");
    render(<SidebarContent collapsed={false} />);
    expect(screen.getByRole("button", { name: "Minha conta" })).toBeInTheDocument();
    for (const tela of ["Perfil", "Segurança", "Notificações", "Nuvemshop", "Plano e cobrança"]) {
      expect(rotulos(), tela).not.toContain(tela);
    }
  });

  it("as telas do dia ficam fora da parte que rola; só os grupos rolam", () => {
    comoPapel("admin");
    render(<SidebarContent collapsed={false} />);
    const queRola = nav().querySelector(".overflow-y-auto")!;
    for (const tela of ["Início", "Contatos", "Pendências"]) {
      const link = screen.getByRole("link", { name: tela });
      expect(nav().contains(link)).toBe(true);
      expect(queRola.contains(link)).toBe(false);
    }
    expect(queRola.contains(screen.getByRole("button", { name: "Assistente" }))).toBe(true);
  });

  it("o nome do grupo abre e fecha, sem navegar; Funis fica a um clique, fora de grupo", () => {
    comoPapel("admin");
    render(<SidebarContent collapsed={false} />);
    expect(screen.getByRole("link", { name: "Funis" })).toHaveAttribute("href", "/app/kanban");
    const assistente = screen.getByRole("button", { name: "Assistente" });
    expect(assistente).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(assistente);
    expect(assistente).toHaveAttribute("aria-expanded", "true");
    const telas = screen.getByRole("navigation", { name: "Telas de Assistente" });
    expect(within(telas).getByRole("link", { name: "Agentes" })).toHaveAttribute("href", "/app/ai/agents");
    fireEvent.click(assistente);
    expect(screen.queryByRole("navigation", { name: "Telas de Assistente" })).toBeNull();
  });

  it("o grupo da tela atual se comporta igual aos outros: o nome só fecha", () => {
    comoPapel("admin");
    rota.atual = "/app/ai/memory";
    render(<SidebarContent collapsed={false} />);
    const assistente = screen.getByRole("button", { name: "Assistente" });
    expect(assistente).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(assistente);
    expect(screen.queryByRole("navigation", { name: "Telas de Assistente" })).toBeNull();
  });

  it("sanfona: abrir um grupo fecha o que estava aberto", () => {
    comoPapel("admin");
    rota.atual = "/app/ai/memory";
    render(<SidebarContent collapsed={false} />);
    expect(screen.getByRole("navigation", { name: "Telas de Assistente" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Análise" }));
    expect(screen.getByRole("navigation", { name: "Telas de Análise" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Telas de Assistente" })).toBeNull();
    expect(screen.getAllByRole("navigation", { name: /^Telas de / })).toHaveLength(1);
  });

  it("a barra nasce recolhida e abre por cima ao chegar com o mouse; sai e recolhe", () => {
    vi.useFakeTimers();
    comoPapel("admin");
    render(<Sidebar />);
    const barra = screen.getByTestId("barra-lateral");
    expect(screen.queryByRole("button", { name: "Assistente" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Recolher|Expandir/ })).toBeNull();
    fireEvent.mouseEnter(barra);
    expect(screen.getByRole("button", { name: "Assistente" })).toBeInTheDocument();
    // A faixa continua com 16 na linha: o menu aberto passa por cima do conteúdo.
    expect(barra.className).toContain("w-16");
    fireEvent.mouseLeave(barra);
    act(() => vi.advanceTimersByTime(250));
    expect(screen.queryByRole("button", { name: "Assistente" })).toBeNull();
    vi.useRealTimers();
  });

  it("chegar no Início não fecha o grupo que a pessoa acabou de abrir", () => {
    comoPapel("admin");
    rota.atual = "/app";
    const { rerender } = render(<SidebarContent collapsed={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Assistente" }));
    rota.atual = "/app/inicio";
    rerender(<SidebarContent collapsed={false} />);
    expect(screen.getByRole("navigation", { name: "Telas de Assistente" })).toBeInTheDocument();
  });

  it("foco devolvido por código não abre o menu; Tab abre", () => {
    comoPapel("admin");
    render(<Sidebar />);
    const barra = screen.getByTestId("barra-lateral");
    fireEvent.focus(barra.querySelector("button")!);
    expect(screen.queryByRole("button", { name: "Assistente" })).toBeNull();
    fireEvent.keyUp(barra.querySelector("button")!, { key: "Tab" });
    expect(screen.getByRole("button", { name: "Assistente" })).toBeInTheDocument();
  });

  it("escolher uma tela recolhe o menu, mesmo com o mouse ainda em cima", () => {
    comoPapel("admin");
    render(<Sidebar />);
    fireEvent.mouseEnter(screen.getByTestId("barra-lateral"));
    fireEvent.click(screen.getByRole("link", { name: "Agenda" }));
    expect(screen.queryByRole("button", { name: "Assistente" })).toBeNull();
  });

  it("a dica da busca diz Ctrl K fora do Mac", () => {
    comoPapel("admin");
    render(<SidebarContent collapsed={false} />);
    expect(document.querySelector("kbd")?.textContent).toBe("Ctrl K");
  });

  it("itens e Sair têm alvo de 44 px no toque", () => {
    comoPapel("admin");
    render(<SidebarContent collapsed={false} />);
    expect(screen.getByRole("link", { name: "Início" }).className).toContain("min-h-11");
    expect(screen.getByRole("link", { name: "Conversas" }).className).toContain("min-h-11");
    expect(screen.getByRole("link", { name: "Pendências" }).className).toContain("min-h-11");
    expect(screen.getByRole("button", { name: "Assistente" }).className).toContain("min-h-11");
    expect(screen.getByRole("button", { name: "Sair" }).className).toContain("min-h-11");
    // "Buscar tela" também mora na gaveta do iPhone: 40 px ali reprovava a prova da D1.10.
    expect(screen.getByRole("button", { name: /Buscar tela/ }).className).toMatch(/(^| )h-11( |$)/);
  });

  it("a tela atual fica marcada: dentro do grupo, ou na própria linha quando é tela do dia", () => {
    comoPapel("admin");
    rota.atual = "/app/ai/agents";
    render(<SidebarContent collapsed={false} />);
    const telas = screen.getByRole("navigation", { name: "Telas de Assistente" });
    expect(within(telas).getByRole("link", { current: "page" })).toHaveAttribute("href", "/app/ai/agents");
    cleanup();
    rota.atual = "/app/inbox";
    render(<SidebarContent collapsed={false} />);
    expect(within(nav()).getByRole("link", { current: "page" })).toHaveAttribute("href", "/app/inbox");
  });

  it("colapsado não mostra lista de telas nem os grupos", () => {
    comoPapel("admin");
    rota.atual = "/app/ai/agents";
    render(<SidebarContent collapsed />);
    expect(screen.queryByRole("navigation", { name: /Telas de/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Assistente" })).toBeNull();
  });

  it("qualquer aba de uma família acende a entrada da família: fixa (Pendências) ou dentro do grupo", () => {
    comoPapel("admin");
    for (const collapsed of [true, false]) {
      rota.atual = "/app/radar";
      render(<SidebarContent collapsed={collapsed} />);
      // Recolhida ou aberta, é o mesmo link que acende, e ele abre a primeira aba.
      const acesa = nav().querySelector('a[aria-current="page"]')!;
      expect(acesa).toHaveAttribute("href", "/app/ai/inbox");
      expect(screen.queryByRole("navigation", { name: /^Telas de / })).toBeNull();
      cleanup();
    }
    rota.atual = "/app/ai/usage";
    render(<SidebarContent collapsed={false} />);
    const telas = screen.getByRole("navigation", { name: "Telas de Análise" });
    expect(within(telas).getAllByRole("link").map((a) => a.textContent)).toEqual(["Desempenho", "Assistente em números", "Histórico"]);
    const acesa = within(telas).getByRole("link", { current: "page" });
    expect(acesa).toHaveTextContent("Assistente em números");
    expect(acesa).toHaveAttribute("href", "/app/ai/evolution");
  });

  it("tela de detalhe de um funil acende Funis, sem abrir grupo nenhum", () => {
    comoPapel("admin");
    rota.atual = "/app/pipelines/abc";
    render(<SidebarContent collapsed={false} />);
    expect(screen.getByRole("link", { name: "Funis" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("navigation", { name: /^Telas de / })).toBeNull();
  });

  it("recolhido, a Agenda acende o próprio ícone (item 228)", () => {
    comoPapel("admin");
    rota.atual = "/app/agenda";
    render(<SidebarContent collapsed />);
    expect(nav().querySelector('a[aria-current="page"]')).toHaveAttribute("href", "/app/agenda");
  });

  it("o aviso de conexão caída vai nas Conversas, recolhido ou aberto, só para quem abre Conexões", () => {
    for (const collapsed of [true, false]) {
      comoPapel("admin");
      render(<SidebarContent collapsed={collapsed} />);
      expect(screen.getAllByTestId("saude-da-conexao")).toHaveLength(1);
      expect(nav().querySelector('a[href="/app/inbox"] [data-testid="saude-da-conexao"]')).not.toBeNull();
      cleanup();
      comoPapel("agent");
      render(<SidebarContent collapsed={collapsed} />);
      expect(screen.queryByTestId("saude-da-conexao")).toBeNull();
      cleanup();
    }
  });

  it("papel sem tela num grupo não vê o grupo", () => {
    comoPapel("viewer");
    render(<SidebarContent collapsed={false} />);
    expect(rotulos()).toContain("Pendências");
    expect(rotulos()).not.toContain("Assistente");
  });
});
