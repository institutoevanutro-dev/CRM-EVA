import type { Role } from "@/lib/auth/types";
import { Bell } from "@/lib/ui/icons";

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
 * (`SO_EM_CONFIGURACOES`). Na mesma data, telas parecidas passam a dividir UMA entrada do menu
 * e a aparecer como abas no topo de cada uma (`FAMILIAS`): Assistente e Análise deixam de rolar.
 * Eram 46 telas em 6 grupos; ficam 6 entradas fixas e 11 em 3 grupos.
 *
 * É uma camada só do menu: `lib/navigation/catalogo.ts` (grupo, hub, seção, papel) não
 * muda, porque é dele que saem as permissões, a busca e as páginas de área, e porque é o
 * arquivo que recebe os portes do produto de origem. Tela nova no catálogo PRECISA entrar
 * num destes lugares; `tests/unit/menu-por-tarefa.test.ts` reprova a que ficar de fora.
 * (Tela nova do grupo de Configurações do catálogo entra sozinha: a página a lista.)
 */

/**
 * Telas parecidas que dividem uma entrada do menu. Nenhuma muda de endereço nem de conteúdo:
 * cada uma ganha no topo a faixa com as irmãs (`components/shell/AbasDaTela.tsx`), e a entrada
 * do menu abre a primeira que a pessoa vê. `rotulos` encurta o nome só na aba.
 */
export const FAMILIAS: ReadonlyArray<{
  id: string;
  label: string;
  hrefs: readonly string[];
  icon?: NavDestination["icon"];
  rotulos?: Readonly<Record<string, string>>;
}> = [
  {
    id: "pendencias",
    label: "Pendências",
    // O que espera uma decisão de alguém, venha da IA (avisos, casos, propostas) ou não.
    hrefs: ["/app/ai/inbox", "/app/ai/cases", "/app/radar", "/app/tasks", "/app/ai/proposals"],
    // O sino da barra de cima abre a mesma Central de avisos.
    icon: Bell,
  },
  {
    id: "conhecimento",
    label: "Conhecimento",
    hrefs: ["/app/ai/knowledge/sources", "/app/ai/perguntas-frequentes", "/app/ai/midias", "/app/ai/memory", "/app/ai/skills"],
    rotulos: { "/app/ai/knowledge/sources": "Materiais", "/app/ai/midias": "Mídias" },
  },
  { id: "desempenho", label: "Desempenho", hrefs: ["/app/metrics", "/app/painel-do-funil", "/app/ads/meta", "/app/tag-report"] },
  { id: "assistente-em-numeros", label: "Assistente em números", hrefs: ["/app/ai/evolution", "/app/ai/runs", "/app/ai/usage"] },
  { id: "historico", label: "Histórico", hrefs: ["/app/activities", "/app/audit"] },
];

/**
 * Sempre à vista, na ordem de uso, e IGUAIS com a barra recolhida ou aberta: a linha fica no
 * mesmo lugar, então o que está embaixo do mouse não muda quando a barra abre. (Antes a faixa
 * recolhida mostrava atalhos que davam lugar aos grupos assim que o mouse chegava neles.)
 * Aqui e em `MENU`, uma entrada é uma tela (o endereço, que começa com "/") ou uma família (o `id`).
 */
export const FIXOS: readonly string[] = ["/app/inicio", "/app/inbox", "/app/agenda", "/app/kanban", "/app/contacts", "pendencias"];

export const MENU: ReadonlyArray<{ id: string; label: string; entradas: readonly string[] }> = [
  {
    id: "atendimento-e-vendas",
    label: "Atendimento e vendas",
    // Bônus e o painel de vendas (porte do original #5084) estão em Análise no catálogo, mas
    // aqui são trabalho do dia (a fila de leads antigos e de ligações).
    entradas: ["/app/templates", "/app/campaigns", "/app/vendas", "/app/analise/bonus"],
  },
  { id: "assistente", label: "Assistente", entradas: ["/app/ai/agents", "/app/ai/routers", "/app/ai/followups", "conhecimento"] },
  { id: "analise", label: "Análise", entradas: ["desempenho", "assistente-em-numeros", "historico"] },
];

/** Abrem pelo cartão de quem está logado, no rodapé do menu. */
export const MINHA_CONTA: readonly string[] = ["/app/settings/profile", "/app/settings/security", "/app/settings/notifications", "/app/guia"];

/** Telas que saem do menu e da página de área; a lista mora no registro (o hub também a lê). */
export { FORA_DO_MENU };

/**
 * O que mora só na página de Configurações: tudo o que ela lista, menos Minha conta. Derivada do
 * que a página mostra de fato, para não existir tela "só em Configurações" que a página não lista.
 */
export const SO_EM_CONFIGURACOES: readonly string[] = NAV_DESTINATIONS.filter(
  (d) => estaNaPaginaDeConfiguracoes(d) && !MINHA_CONTA.includes(d.href) && !FORA_DO_MENU.includes(d.href),
).map((d) => d.href);

/** Uma linha do menu: `id` é o que `ondeNoMenu` devolve para acendê-la, `href` é o que ela abre. */
export interface EntradaDoMenu {
  id: string;
  href: string;
  label: string;
  icon: NavDestination["icon"];
}

export interface GrupoDoMenu {
  id: string;
  label: string;
  itens: EntradaDoMenu[];
}

type Quem = [isPlatformAdmin: boolean, role: Role | null, settings?: InterfaceSettings];

const porHref = new Map(NAV_DESTINATIONS.map((d) => [d.href, d]));
const familiaDe = (href: string) => FAMILIAS.find((f) => f.hrefs.includes(href));

/** As telas desta lista que o papel vê, na ordem da lista. */
function visiveis(hrefs: readonly string[], ...quem: Quem): NavDestination[] {
  const visivel = new Set(searchable(...quem).map((d) => d.href));
  return hrefs.filter((h) => visivel.has(h)).map((h) => porHref.get(h)!);
}

/** As linhas destas entradas que o papel vê. Família sem aba visível não aparece. */
function linhas(entradas: readonly string[], ...quem: Quem): EntradaDoMenu[] {
  return entradas.flatMap((e) => {
    const familia = FAMILIAS.find((f) => f.id === e);
    const [primeira] = visiveis(familia ? familia.hrefs : [e], ...quem);
    if (!primeira) return [];
    if (!familia) return [{ id: e, href: e, label: primeira.label, icon: primeira.icon }];
    // O ícone é o da família, não o da primeira aba que ESTE papel vê: a entrada não muda de cara por papel.
    return [{ id: e, href: primeira.href, label: familia.label, icon: familia.icon ?? porHref.get(familia.hrefs[0]!)!.icon }];
  });
}

/** As entradas sempre à vista que este papel vê (a interface do vínculo pode esconder qualquer uma). */
export function fixosDoMenu(...quem: Quem): EntradaDoMenu[] {
  return linhas(FIXOS, ...quem);
}

/** Os grupos do menu na ordem de uso, só com o que este papel vê; grupo vazio não aparece. */
export function gruposDoMenu(...quem: Quem): GrupoDoMenu[] {
  return MENU.flatMap((g) => {
    const itens = linhas(g.entradas, ...quem);
    return itens.length ? [{ id: g.id, label: g.label, itens }] : [];
  });
}

/**
 * As abas no topo desta tela: as irmãs de família que o papel vê, com a atual marcada.
 * `null` fora de família e também com uma aba só, que não é escolha nenhuma.
 */
export function abasDaTela(pathname: string, ...quem: Quem): { familia: string; atual: string; abas: Array<{ href: string; label: string }> } | null {
  const atual = areaDaRota(pathname)?.abaHref;
  const familia = atual ? familiaDe(atual) : undefined;
  if (!atual || !familia) return null;
  const abas = visiveis(familia.hrefs, ...quem).map((d) => ({ href: d.href, label: familia.rotulos?.[d.href] ?? d.label }));
  return abas.length > 1 ? { familia: familia.label, atual, abas } : null;
}

/** As telas de "Minha conta" que este papel vê. */
export function telasDaConta(...quem: Quem): NavDestination[] {
  return visiveis(MINHA_CONTA, ...quem);
}

/** O aviso de conexão caída só para quem pode abrir a tela que resolve (Conexões). */
export function avisaConexao(...quem: Quem): boolean {
  return searchable(...quem).some((d) => d.healthDot);
}

/**
 * A página de Configurações é a porta para o que NÃO tem tela no menu: as telas de
 * `SO_EM_CONFIGURACOES` e as que nem estão no catálogo (atualização do sistema, canal oficial,
 * modelos, voz). Por isso ela tem link próprio no rodapé do menu
 * (`tests/e2e/voz-desligada-por-padrao.spec.ts` cobra essa porta pelo endereço).
 */
export const CONFIGURACOES = "/app/settings";

/**
 * O que a rota acende no menu: `entrada` é a linha (o `id` de uma `EntradaDoMenu`: a tela, ou a
 * família quando a tela é aba de uma) e `grupo` é o grupo que abre. `configuracoes` acende a
 * porta do rodapé.
 */
export function ondeNoMenu(pathname: string): { grupo: string | null; entrada: string | null } {
  if (pathname === CONFIGURACOES) return { grupo: "configuracoes", entrada: null };
  // Nas páginas de área (os antigos "Ver tudo") nada acende: elas listam telas de vários grupos,
  // e o mesmo link apareceria duas vezes na página, no menu e no cartão.
  if (NAV_GROUPS.some((g) => g.hub?.href === pathname)) return { grupo: null, entrada: null };
  const onde = areaDaRota(pathname);
  if (!onde) return { grupo: null, entrada: null };
  if (onde.area === "inicio") return { grupo: null, entrada: "/app/inicio" };
  const href = onde.abaHref;
  // Configuração sem entrada no catálogo (atualização, modelos) também é da página de Configurações.
  if (!href) return { grupo: onde.area === "organizacao" ? "configuracoes" : null, entrada: null };
  if (SO_EM_CONFIGURACOES.includes(href)) return { grupo: "configuracoes", entrada: href };
  const entrada = familiaDe(href)?.id ?? href;
  return { grupo: MENU.find((g) => g.entradas.includes(entrada))?.id ?? null, entrada };
}
