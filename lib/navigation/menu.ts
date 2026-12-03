import type { Role } from "@/lib/auth/types";

import type { InterfaceSettings } from "./interface";
import { FORA_DO_MENU, NAV_DESTINATIONS, NAV_GROUPS, areaDaRota, estaNaPaginaDeConfiguracoes, searchable, type NavDestination } from "./registry";

/**
 * O menu lateral agrupado pelo que a pessoa veio FAZER (pedido do dono, 11/10/2026):
 * "algumas abas têm muita coisa, as outras têm pouca". O catálogo agrupa por área do
 * sistema (IA tinha 15 telas, Configurações 17, Atendimento 4); aqui nenhum grupo passa
 * de 9, e por isso cada grupo mostra TODAS as suas telas, sem "Ver tudo".
 *
 * Desde 03/12/2026 (varredura visual, aprovado pelo dono) as telas do dia saem dos grupos
 * e ficam sempre à vista (`FIXOS`), e Clínica e Integrações saem do menu: as 16 telas delas
 * já estavam quase todas na página de Configurações, que passa a ser a única porta
 * (`SO_EM_CONFIGURACOES`). Eram 46 telas em 6 grupos; ficam 5 fixas e 26 em 4 grupos.
 *
 * É uma camada só do menu: `lib/navigation/catalogo.ts` (grupo, hub, seção, papel) não
 * muda, porque é dele que saem as permissões, a busca e as páginas de área, e porque é o
 * arquivo que recebe os portes do produto de origem. Tela nova no catálogo PRECISA entrar
 * num destes lugares; `tests/unit/menu-por-tarefa.test.ts` reprova a que ficar de fora.
 * (Tela nova do grupo de Configurações do catálogo entra sozinha: a página a lista.)
 */

/**
 * Sempre à vista, na ordem de uso, e IGUAIS com a barra recolhida ou aberta: a linha fica no
 * mesmo lugar, então o que está embaixo do mouse não muda quando a barra abre. (Antes a faixa
 * recolhida mostrava atalhos que davam lugar aos grupos assim que o mouse chegava neles.)
 */
export const FIXOS: readonly string[] = ["/app/inicio", "/app/inbox", "/app/agenda", "/app/kanban", "/app/contacts"];

export const MENU: ReadonlyArray<{ id: string; label: string; hrefs: readonly string[] }> = [
  {
    id: "pendencias",
    label: "Pendências",
    // O que espera uma decisão de alguém, venha da IA (avisos, casos, propostas) ou não.
    hrefs: ["/app/ai/inbox", "/app/ai/cases", "/app/radar", "/app/tasks", "/app/ai/proposals"],
  },
  {
    id: "atendimento-e-vendas",
    label: "Atendimento e vendas",
    // Bônus e o painel de vendas (porte do original #5084) estão em Análise no catálogo, mas
    // aqui são trabalho do dia (a fila de leads antigos e de ligações), e Análise já tem 9 telas.
    hrefs: ["/app/templates", "/app/campaigns", "/app/vendas", "/app/analise/bonus"],
  },
  {
    id: "assistente",
    label: "Assistente",
    hrefs: [
      "/app/ai/agents",
      "/app/ai/routers",
      "/app/ai/followups",
      "/app/ai/knowledge/sources",
      "/app/ai/perguntas-frequentes",
      "/app/ai/midias",
      "/app/ai/memory",
      "/app/ai/skills",
    ],
  },
  {
    id: "analise",
    label: "Análise",
    hrefs: [
      "/app/metrics",
      "/app/ads/meta",
      "/app/painel-do-funil",
      "/app/activities",
      "/app/tag-report",
      "/app/ai/evolution",
      "/app/audit",
      "/app/ai/runs",
      "/app/ai/usage",
    ],
  },
];

/** Abrem pelo cartão de quem está logado, no rodapé do menu. */
export const MINHA_CONTA: readonly string[] = ["/app/settings/profile", "/app/settings/security", "/app/settings/notifications"];

/** Telas que saem do menu e da página de área; a lista mora no registro (o hub também a lê). */
export { FORA_DO_MENU };

/**
 * O que mora só na página de Configurações: tudo o que ela lista, menos Minha conta. Derivada do
 * que a página mostra de fato, para não existir tela "só em Configurações" que a página não lista.
 */
export const SO_EM_CONFIGURACOES: readonly string[] = NAV_DESTINATIONS.filter(
  (d) => estaNaPaginaDeConfiguracoes(d) && !MINHA_CONTA.includes(d.href) && !FORA_DO_MENU.includes(d.href),
).map((d) => d.href);

export interface GrupoDoMenu {
  id: string;
  label: string;
  itens: NavDestination[];
}

const porHref = new Map(NAV_DESTINATIONS.map((d) => [d.href, d]));

/** As telas desta lista que o papel vê, na ordem da lista. */
function visiveis(hrefs: readonly string[], isPlatformAdmin: boolean, role: Role | null, settings?: InterfaceSettings): NavDestination[] {
  const visivel = new Set(searchable(isPlatformAdmin, role, settings).map((d) => d.href));
  return hrefs.filter((h) => visivel.has(h)).map((h) => porHref.get(h)!);
}

/** As telas sempre à vista que este papel vê (a interface do vínculo pode esconder qualquer uma). */
export function fixosDoMenu(isPlatformAdmin: boolean, role: Role | null, settings?: InterfaceSettings): NavDestination[] {
  return visiveis(FIXOS, isPlatformAdmin, role, settings);
}

/** Os grupos do menu na ordem de uso, só com o que este papel vê; grupo vazio não aparece. */
export function gruposDoMenu(isPlatformAdmin: boolean, role: Role | null, settings?: InterfaceSettings): GrupoDoMenu[] {
  return MENU.flatMap((g) => {
    const itens = visiveis(g.hrefs, isPlatformAdmin, role, settings);
    return itens.length ? [{ id: g.id, label: g.label, itens }] : [];
  });
}

/** As telas de "Minha conta" que este papel vê. */
export function telasDaConta(isPlatformAdmin: boolean, role: Role | null, settings?: InterfaceSettings): NavDestination[] {
  return visiveis(MINHA_CONTA, isPlatformAdmin, role, settings);
}

/** O aviso de conexão caída só para quem pode abrir a tela que resolve (Conexões). */
export function avisaConexao(isPlatformAdmin: boolean, role: Role | null, settings?: InterfaceSettings): boolean {
  return searchable(isPlatformAdmin, role, settings).some((d) => d.healthDot);
}

/**
 * A página de Configurações é a porta para o que NÃO tem tela no menu: as telas de
 * `SO_EM_CONFIGURACOES` e as que nem estão no catálogo (atualização do sistema, canal oficial,
 * modelos, voz). Por isso ela tem link próprio no rodapé do menu
 * (`tests/e2e/voz-desligada-por-padrao.spec.ts` cobra essa porta pelo endereço).
 */
export const CONFIGURACOES = "/app/settings";

/**
 * O que a rota acende no menu: `href` é a linha (tela fixa ou tela de grupo) e `grupo` é o grupo
 * que abre. `configuracoes` acende a porta do rodapé.
 */
export function ondeNoMenu(pathname: string): { grupo: string | null; href: string | null } {
  if (pathname === CONFIGURACOES) return { grupo: "configuracoes", href: null };
  // Nas páginas de área (os antigos "Ver tudo") nada acende: elas listam telas de vários grupos,
  // e o mesmo link apareceria duas vezes na página, no menu e no cartão.
  if (NAV_GROUPS.some((g) => g.hub?.href === pathname)) return { grupo: null, href: null };
  const onde = areaDaRota(pathname);
  if (!onde) return { grupo: null, href: null };
  if (onde.area === "inicio") return { grupo: null, href: "/app/inicio" };
  const href = onde.abaHref;
  // Configuração sem entrada no catálogo (atualização, modelos) também é da página de Configurações.
  if (!href) return { grupo: onde.area === "organizacao" ? "configuracoes" : null, href };
  if (SO_EM_CONFIGURACOES.includes(href)) return { grupo: "configuracoes", href };
  return { grupo: MENU.find((g) => g.hrefs.includes(href))?.id ?? null, href };
}
