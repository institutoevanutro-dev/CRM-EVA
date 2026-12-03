/**
 * O menu lateral agrupa as telas pelo que a pessoa veio fazer (lib/navigation/menu.ts), numa camada
 * por cima do catálogo. O risco dessa camada é uma tela nova do catálogo não entrar em lugar nenhum
 * e sumir do menu sem ninguém perceber: este arquivo é a cerca.
 */
import { describe, expect, it } from "vitest";

import { FIXOS, FORA_DO_MENU, MENU, MINHA_CONTA, SO_EM_CONFIGURACOES, fixosDoMenu, gruposDoMenu, ondeNoMenu, telasDaConta } from "@/lib/navigation/menu";
import { NAV_DESTINATIONS, hubSections, searchable } from "@/lib/navigation/registry";

const noMenu = MENU.flatMap((g) => g.hrefs);
const todos = [...FIXOS, ...noMenu, ...SO_EM_CONFIGURACOES, ...MINHA_CONTA, ...FORA_DO_MENU];
const telasDo = (id: string, role: "viewer" | "agent" | "manager" | "admin") =>
  gruposDoMenu(false, role).find((x) => x.id === id)!.itens.map((d) => d.label);

describe("menu por tarefa", () => {
  it("toda tela do catálogo está em UM lugar: fixa, num grupo, só em Configurações, em Minha conta ou fora do menu", () => {
    const catalogo = NAV_DESTINATIONS.map((d) => d.href).sort();
    expect([...todos].sort()).toEqual(catalogo);
    expect(new Set(todos).size).toBe(todos.length);
  });

  it("cinco telas ficam sempre à vista e o resto cabe em quatro grupos, nenhum com mais de 9 telas", () => {
    expect(FIXOS).toEqual(["/app/inicio", "/app/inbox", "/app/agenda", "/app/kanban", "/app/contacts"]);
    for (const g of MENU) expect(g.hrefs.length, g.label).toBeLessThanOrEqual(9);
    expect(MENU.map((g) => `${g.label} ${g.hrefs.length}`)).toEqual([
      "Pendências 5", "Atendimento e vendas 4", "Assistente 8", "Análise 9",
    ]);
  });

  it("admin vê os quatro grupos, na ordem de uso, com todas as telas de cada um", () => {
    expect(gruposDoMenu(false, "admin").map((x) => x.label)).toEqual(["Pendências", "Atendimento e vendas", "Assistente", "Análise"]);
    expect(telasDo("pendencias", "admin")).toEqual(["Central de avisos", "Casos", "Radar", "Tarefas", "Propostas"]);
    expect(telasDo("atendimento-e-vendas", "admin")).toEqual(["Respostas rápidas", "Campanhas", "Vendas", "Bônus"]);
  });

  it("o papel continua mandando: quem só lê não vê Assistente, e Pendências vem sem Casos", () => {
    expect(gruposDoMenu(false, "viewer").map((x) => x.id)).not.toContain("assistente");
    expect(telasDo("pendencias", "viewer")).toEqual(["Central de avisos", "Radar", "Tarefas", "Propostas"]);
    expect(fixosDoMenu(false, "viewer").map((d) => d.label)).toEqual(["Início", "Conversas", "Agenda", "Funis", "Contatos"]);
  });

  it("Campanhas só para gerente: a API delas só responde a gerente (item 232)", () => {
    expect(telasDo("atendimento-e-vendas", "agent")).not.toContain("Campanhas");
    expect(telasDo("atendimento-e-vendas", "manager")).toContain("Campanhas");
  });

  it("o que saiu do menu (Clínica e Integrações) tem porta: a página de Configurações lista as 16 telas", () => {
    expect(SO_EM_CONFIGURACOES).toHaveLength(16);
    const pagina = hubSections("organizacao", false, "admin").flatMap((s) => s.items.map((i) => i.href));
    for (const h of SO_EM_CONFIGURACOES) expect(pagina, h).toContain(h);
    // Quatro delas são de outra área do catálogo (Vendas e IA) e entram na página pela lista de extras.
    for (const h of ["/app/settings/tenant/pipelines", "/app/products", "/app/ai/credentials", "/app/ai/providers"]) {
      expect(SO_EM_CONFIGURACOES, h).toContain(h);
    }
    // As páginas das outras áreas não ganham tela nenhuma com isso.
    expect(hubSections("analise", false, "admin").flatMap((s) => s.items.map((i) => i.href))).not.toContain("/app/products");
  });

  it("a página de Configurações respeita o que saiu do produto, e a busca continua achando (item 231)", () => {
    const hub = hubSections("organizacao", false, "admin").flatMap((s) => s.items.map((i) => i.href));
    for (const h of FORA_DO_MENU) expect(hub).not.toContain(h);
    const busca = searchable(false, "admin").map((d) => d.href);
    for (const h of FORA_DO_MENU) expect(busca).toContain(h);
  });

  it("Minha conta abre Perfil, Segurança e Notificações, e não está em grupo nenhum", () => {
    expect(telasDaConta(false, "agent").map((d) => d.label)).toEqual(["Perfil", "Segurança", "Notificações"]);
    expect(ondeNoMenu("/app/settings/security")).toEqual({ grupo: null, href: "/app/settings/security" });
  });

  it("a rota diz o que acender: tela fixa, tela de grupo, tela de Configurações e tela de detalhe", () => {
    // Tela fixa acende a própria linha e não abre grupo.
    expect(ondeNoMenu("/app/inicio")).toEqual({ grupo: null, href: "/app/inicio" });
    expect(ondeNoMenu("/app/inbox")).toEqual({ grupo: null, href: "/app/inbox" });
    expect(ondeNoMenu("/app/pipelines/abc")).toEqual({ grupo: null, href: "/app/kanban" });
    expect(ondeNoMenu("/app/leads/abc")).toEqual({ grupo: null, href: null });
    expect(ondeNoMenu("/app/ai/inbox")).toEqual({ grupo: "pendencias", href: "/app/ai/inbox" });
    expect(ondeNoMenu("/app/tasks").grupo).toBe("pendencias");
    expect(ondeNoMenu("/app/vendas").grupo).toBe("atendimento-e-vendas");
    expect(ondeNoMenu("/app/ai/usage").grupo).toBe("analise");
    // O que mora só em Configurações acende a porta dela, com ou sem entrada no catálogo.
    expect(ondeNoMenu("/app/settings")).toEqual({ grupo: "configuracoes", href: null });
    expect(ondeNoMenu("/app/products")).toEqual({ grupo: "configuracoes", href: "/app/products" });
    expect(ondeNoMenu("/app/ai/credentials").grupo).toBe("configuracoes");
    expect(ondeNoMenu("/app/connections").grupo).toBe("configuracoes");
    expect(ondeNoMenu("/app/settings/atualizacao")).toEqual({ grupo: "configuracoes", href: null });
    // Nas páginas de área nada acende: elas listam telas de vários grupos.
    expect(ondeNoMenu("/app/ai")).toEqual({ grupo: null, href: null });
  });
});
