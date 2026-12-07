/**
 * Com a barra recolhida, o trilho de 64px mostra o SÍMBOLO da marca da
 * instalação (o ícone da aba subido em Administração › Marca, ou vindo da
 * Conta), e não a primeira letra do nome (porte do upstream #5740).
 *
 * O dado já tem dono: o `/icon?v=` do `<head>`, cuja versão sai de
 * `versaoDoIcone()` (Conta na frente do enviado). Estes casos medem o
 * COMPORTAMENTO da barra:
 *
 *  - recolhida COM símbolo: desenha a imagem e NÃO a inicial;
 *  - recolhida SEM símbolo: continua a inicial de hoje;
 *  - aberta com símbolo: o lugar é do logotipo/nome;
 *  - organização com marca própria: a inicial DELA, nunca o símbolo de quem
 *    hospeda.
 */
import fs from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { SidebarContent } from "@/components/shell/Sidebar";
import type { ActiveOrg, AuthUser } from "@/lib/auth/types";
import type { Branding } from "@/lib/branding";
import { MarcaDaInstalacaoProvider } from "@/lib/branding/contexto";
import { simboloDaMarca, versaoDoCaminho } from "@/lib/branding/icone-versao";

vi.mock("next/navigation", () => ({ usePathname: () => "/app/inbox", useRouter: () => ({ prefetch: vi.fn() }) }));
vi.mock("@/app/actions/shell/toggleSidebar", () => ({ toggleSidebar: vi.fn() }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (chave: string) => chave }));
vi.mock("@/components/connections/ConnectionHealthDot", () => ({ ConnectionHealthDot: () => null }));
vi.mock("@/components/shell/VersionFooter", () => ({ VersionFooter: () => null }));

const SIMBOLO = "/icon?v=0000abcd";

let marcaDaInstalacao: Branding = { name: "CRM FLUXO", logoUrl: null, initial: "C" };

function renderSidebar(props: { collapsed: boolean }) {
  return render(
    <MarcaDaInstalacaoProvider marca={marcaDaInstalacao}>
      <SidebarContent collapsed={props.collapsed} />
    </MarcaDaInstalacaoProvider>,
  );
}

const usuario = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "zeca@exemplo.test",
  is_platform_admin: false,
  organizations: [],
} as unknown as AuthUser;

const org = {
  orgId: "00000000-0000-4000-8000-0000000000aa",
  name: "Loja da Ana",
  role: "admin",
} as ActiveOrg;

let contexto: { user: AuthUser; activeOrg: ActiveOrg | null } = { user: usuario, activeOrg: org };
vi.mock("@/hooks/auth/AuthProvider", () => ({ useAuth: () => contexto }));

const simbolo = () => document.querySelector("[data-simbolo-da-marca]");

afterEach(() => {
  cleanup();
  marcaDaInstalacao = { name: "CRM FLUXO", logoUrl: null, initial: "C" };
  contexto = { user: usuario, activeOrg: org };
});

describe("barra recolhida — o símbolo da marca no lugar da inicial", () => {
  it("recolhida com ícone da aba: desenha o símbolo e NÃO a inicial", () => {
    marcaDaInstalacao = { ...marcaDaInstalacao, simboloUrl: SIMBOLO };
    renderSidebar({ collapsed: true });

    const img = simbolo();
    expect(img, "a barra recolhida deveria desenhar o símbolo da marca").not.toBeNull();
    expect(img?.getAttribute("src")).toBe(SIMBOLO);
    // 64px não comportam imagem e letra.
    expect(screen.queryByText("C")).toBeNull();
  });

  it("recolhida SEM ícone subido: continua a inicial de hoje", () => {
    marcaDaInstalacao = { ...marcaDaInstalacao, simboloUrl: null };
    renderSidebar({ collapsed: true });

    expect(simbolo()).toBeNull();
    expect(screen.getByText("C")).toBeTruthy();
  });

  it("aberta: o lugar é do logotipo/nome — o símbolo não aparece", () => {
    marcaDaInstalacao = { ...marcaDaInstalacao, simboloUrl: SIMBOLO };
    renderSidebar({ collapsed: false });

    expect(simbolo()).toBeNull();
    expect(screen.getByText("CRM FLUXO")).toBeTruthy();
  });

  it("organização com marca própria: a inicial DELA, nunca o símbolo de quem hospeda", () => {
    marcaDaInstalacao = { ...marcaDaInstalacao, simboloUrl: SIMBOLO };
    contexto = { user: usuario, activeOrg: { ...org, marca: { nome: "Loja da Ana" } } };
    renderSidebar({ collapsed: true });

    expect(simbolo()).toBeNull();
    expect(screen.getByText("L")).toBeTruthy();
    expect(screen.queryByText("C")).toBeNull();
  });
});

describe("simboloDaMarca — o ícone da aba como símbolo do trilho", () => {
  it("com ícone enviado ou da Conta, devolve o MESMO /icon?v= da aba", () => {
    expect(simboloDaMarca(versaoDoCaminho("platform/0000abcd-0000-4000-8000-0000000000ff.png"))).toBe(
      "/icon?v=0000abcd",
    );
    expect(simboloDaMarca(versaoDoCaminho(`platform/conta-${"e".repeat(64)}.png`))).toBe("/icon?v=eeeeeeee");
  });

  it("sem ícone (o desenhado), devolve null — a barra desenha a inicial sozinha", () => {
    expect(simboloDaMarca(versaoDoCaminho(null))).toBeNull();
    expect(simboloDaMarca("d")).toBeNull();
  });

  it("o layout raiz entrega `simboloUrl` ao provedor a partir de versaoDoIcone()", () => {
    // Sem esta costura o componente fica com `simboloUrl` indefinido em produção
    // e os casos acima passam só por prop de teste.
    const layout = fs.readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(layout).toMatch(/simboloDaMarca\(await versaoDoIcone\(\)\)/);
    expect(layout).toMatch(/initial: marca\.initial,\s*simboloUrl,/);
  });
});
