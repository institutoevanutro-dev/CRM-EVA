/**
 * O menu lateral agrupa as telas pelo que a pessoa veio fazer (lib/navigation/menu.ts), numa camada
 * por cima do catálogo. O risco dessa camada é uma tela nova do catálogo não entrar em lugar nenhum
 * e sumir do menu sem ninguém perceber: este arquivo é a cerca.
 */
import { describe, expect, it } from "vitest";

import {
  FAMILIAS,
  FIXOS,
  FORA_DO_MENU,
  MENU,
  MINHA_CONTA,
  SO_EM_CONFIGURACOES,
  abasDaTela,
  fixosDoMenu,
  gruposDoMenu,
  ondeNoMenu,
  telasDaConta,
} from "@/lib/navigation/menu";
import { NAV_DESTINATIONS, hubSections, searchable } from "@/lib/navigation/registry";

// Uma entrada do menu é uma tela (começa com "/") ou uma família de telas (o id dela).
const entradas = [...FIXOS, ...MENU.flatMap((g) => g.entradas)];
const ehTela = (e: string) => e.startsWith("/");
const todos = [...entradas.filter(ehTela), ...FAMILIAS.flatMap((f) => f.hrefs), ...SO_EM_CONFIGURACOES, ...MINHA_CONTA, ...FORA_DO_MENU];
const entradasDo = (id: string, role: "viewer" | "agent" | "manager" | "admin") =>
  gruposDoMenu(false, role).find((x) => x.id === id)!.itens.map((d) => d.label);
const abas = (rota: string, role: "viewer" | "agent" | "manager" | "admin" = "admin") => abasDaTela(rota, false, role);

describe("menu por tarefa", () => {
  it("toda tela do catálogo está em UM lugar: fixa, aba de uma família, num grupo, só em Configurações, em Minha conta ou fora do menu", () => {
    const catalogo = NAV_DESTINATIONS.map((d) => d.href).sort();
    expect([...todos].sort()).toEqual(catalogo);
    expect(new Set(todos).size).toBe(todos.length);
  });

  it("toda família tem uma entrada no menu, e só uma", () => {
    expect(entradas.filter((e) => !ehTela(e)).sort()).toEqual(FAMILIAS.map((f) => f.id).sort());
  });

  it("seis entradas ficam sempre à vista e o resto cabe em três grupos de até 5; família tem de 2 a 5 abas", () => {
    expect(FIXOS).toEqual(["/app/inicio", "/app/inbox", "/app/agenda", "/app/kanban", "/app/contacts", "pendencias"]);
    expect(MENU.map((g) => `${g.label} ${g.entradas.length}`)).toEqual(["Atendimento e vendas 4", "Assistente 4", "Análise 3"]);
    for (const g of MENU) expect(g.entradas.length, g.label).toBeLessThanOrEqual(5);
    for (const f of FAMILIAS) {
      expect(f.hrefs.length, f.label).toBeGreaterThanOrEqual(2);
      expect(f.hrefs.length, f.label).toBeLessThanOrEqual(5);
    }
  });

  it("admin vê as seis fixas e os três grupos, na ordem de uso", () => {
    expect(fixosDoMenu(false, "admin").map((d) => d.label)).toEqual(["Início", "Conversas", "Agenda", "Funis", "Contatos", "Pendências"]);
    expect(gruposDoMenu(false, "admin").map((x) => x.label)).toEqual(["Atendimento e vendas", "Assistente", "Análise"]);
    expect(entradasDo("atendimento-e-vendas", "admin")).toEqual(["Respostas rápidas", "Campanhas", "Vendas", "Bônus"]);
    expect(entradasDo("assistente", "admin")).toEqual(["Agentes", "Roteadores", "Follow-ups", "Conhecimento"]);
    expect(entradasDo("analise", "admin")).toEqual(["Desempenho", "Assistente em números", "Histórico"]);
  });

  it("a entrada de uma família abre a primeira aba que a pessoa vê", () => {
    const fixa = (id: string, ...quem: Parameters<typeof fixosDoMenu>) => fixosDoMenu(...quem).find((d) => d.id === id);
    expect(fixa("pendencias", false, "admin")?.href).toBe("/app/ai/inbox");
    // Na interface simplificada a única pendência é Tarefas: a entrada leva direto a ela.
    expect(fixa("pendencias", false, "agent", { preset: "simplificada" })?.href).toBe("/app/tasks");
    const analise = gruposDoMenu(false, "admin").find((g) => g.id === "analise")!.itens;
    expect(analise.map((d) => d.href)).toEqual(["/app/metrics", "/app/ai/evolution", "/app/activities"]);
  });

  it("o papel continua mandando: quem só lê não vê Assistente, e a família sem aba visível some", () => {
    expect(gruposDoMenu(false, "viewer").map((x) => x.id)).toEqual(["atendimento-e-vendas", "analise"]);
    expect(entradasDo("analise", "viewer")).toEqual(["Desempenho", "Histórico"]);
    expect(fixosDoMenu(false, "viewer").map((d) => d.label)).toEqual(["Início", "Conversas", "Agenda", "Funis", "Contatos", "Pendências"]);
  });

  it("Campanhas só para gerente: a API delas só responde a gerente (item 232)", () => {
    expect(entradasDo("atendimento-e-vendas", "agent")).not.toContain("Campanhas");
    expect(entradasDo("atendimento-e-vendas", "manager")).toContain("Campanhas");
  });

  it("as abas de uma tela são as da família dela, só com o que o papel vê", () => {
    expect(abas("/app/radar")).toMatchObject({ familia: "Pendências", atual: "/app/radar" });
    expect(abas("/app/radar")!.abas.map((a) => a.label)).toEqual(["Central de avisos", "Casos", "Radar", "Tarefas", "Propostas"]);
    expect(abas("/app/radar", "viewer")!.abas.map((a) => a.label)).toEqual(["Central de avisos", "Radar", "Tarefas", "Propostas"]);
    expect(abas("/app/tag-report")!.abas.map((a) => a.href)).toEqual(["/app/metrics", "/app/painel-do-funil", "/app/ads/meta", "/app/tag-report"]);
    expect(abas("/app/ai/usage")!.abas.map((a) => a.label)).toEqual(["Evolução da IA", "Execuções", "Uso e orçamento"]);
    expect(abas("/app/audit")!.abas.map((a) => a.label)).toEqual(["Atividades", "Histórico de alterações"]);
  });

  it("em Conhecimento a aba tem nome curto, e a tela de detalhe acende a aba da lista", () => {
    const conhecimento = abas("/app/ai/knowledge/sources/abc")!;
    expect(conhecimento.familia).toBe("Conhecimento");
    expect(conhecimento.atual).toBe("/app/ai/knowledge/sources");
    expect(conhecimento.abas.map((a) => a.label)).toEqual(["Materiais", "Perguntas frequentes", "Mídias", "Memória", "Habilidades"]);
  });

  it("tela fora de família não tem abas, e uma aba sozinha não vira faixa", () => {
    for (const rota of ["/app/inicio", "/app/inbox", "/app/ai/agents", "/app/vendas", "/app/settings", "/app/team", "/app/ai"]) {
      expect(abas(rota), rota).toBeNull();
    }
    // Quem só lê vê Atividades e não o Histórico de alterações.
    expect(abas("/app/activities", "viewer")).toBeNull();
    expect(abasDaTela("/app/tasks", false, "agent", { preset: "simplificada" })).toBeNull();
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
    // Virar aba não tira a tela da busca.
    for (const h of FAMILIAS.flatMap((f) => f.hrefs)) expect(busca, h).toContain(h);
  });

  it("Minha conta abre Perfil, Segurança, Notificações e o Guia, e não está em grupo nenhum", () => {
    expect(telasDaConta(false, "agent").map((d) => d.label)).toEqual(["Perfil", "Segurança", "Notificações", "Guia do CRM"]);
    // O guia vale para todo papel, inclusive quem só lê.
    expect(telasDaConta(false, "viewer").map((d) => d.href)).toContain("/app/guia");
    expect(ondeNoMenu("/app/settings/security")).toEqual({ grupo: null, entrada: "/app/settings/security" });
  });

  it("a rota diz o que acender: tela fixa, entrada de grupo, família, Configurações e tela de detalhe", () => {
    // Tela fixa acende a própria linha e não abre grupo.
    expect(ondeNoMenu("/app/inicio")).toEqual({ grupo: null, entrada: "/app/inicio" });
    expect(ondeNoMenu("/app/inbox")).toEqual({ grupo: null, entrada: "/app/inbox" });
    expect(ondeNoMenu("/app/pipelines/abc")).toEqual({ grupo: null, entrada: "/app/kanban" });
    expect(ondeNoMenu("/app/leads/abc")).toEqual({ grupo: null, entrada: null });
    // Aba de uma família acende a entrada da família, não uma linha própria.
    expect(ondeNoMenu("/app/ai/inbox")).toEqual({ grupo: null, entrada: "pendencias" });
    expect(ondeNoMenu("/app/tasks")).toEqual({ grupo: null, entrada: "pendencias" });
    expect(ondeNoMenu("/app/ai/memory")).toEqual({ grupo: "assistente", entrada: "conhecimento" });
    expect(ondeNoMenu("/app/ai/usage")).toEqual({ grupo: "analise", entrada: "assistente-em-numeros" });
    expect(ondeNoMenu("/app/audit")).toEqual({ grupo: "analise", entrada: "historico" });
    expect(ondeNoMenu("/app/ai/agents/abc")).toEqual({ grupo: "assistente", entrada: "/app/ai/agents" });
    expect(ondeNoMenu("/app/vendas").grupo).toBe("atendimento-e-vendas");
    // O que mora só em Configurações acende a porta dela, com ou sem entrada no catálogo.
    expect(ondeNoMenu("/app/settings")).toEqual({ grupo: "configuracoes", entrada: null });
    expect(ondeNoMenu("/app/products")).toEqual({ grupo: "configuracoes", entrada: "/app/products" });
    expect(ondeNoMenu("/app/ai/credentials").grupo).toBe("configuracoes");
    expect(ondeNoMenu("/app/connections").grupo).toBe("configuracoes");
    expect(ondeNoMenu("/app/settings/atualizacao")).toEqual({ grupo: "configuracoes", entrada: null });
    // Nas páginas de área nada acende: elas listam telas de vários grupos.
    expect(ondeNoMenu("/app/ai")).toEqual({ grupo: null, entrada: null });
  });
});
