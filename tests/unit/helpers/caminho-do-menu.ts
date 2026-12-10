/**
 * A conferência de caminho de menu, num lugar só.
 *
 * Quem a usa: `tests/unit/caminho-citado-existe-no-menu.test.ts` (as frases do
 * código e do dicionário, com as regras por extenso no cabeçalho) e
 * `tests/invariants/aviso-do-banco-cita-o-caminho-de-hoje.test.ts` (o texto que
 * o banco escreve na Central de avisos). Cada função devolve as sobras de um
 * texto: lista vazia quer dizer que todo caminho citado existe no menu.
 */
import { DICIONARIO } from "@/lib/i18n/dicionario";
import { NAV_CATALOG } from "@/lib/navigation/catalogo";
import { FAMILIAS, FIXOS, MENU } from "@/lib/navigation/menu";
import { FORA_DO_MENU, estaNaPaginaDeConfiguracoes } from "@/lib/navigation/registry";

const tela = new Map<string, string>(NAV_CATALOG.map((d) => [d.href, d.label]));
/** O nome da linha do menu: o da família, quando a entrada é uma, ou o da tela. */
const linha = (entrada: string) => FAMILIAS.find((f) => f.id === entrada)?.label ?? tela.get(entrada)!;

function conferente(tr: (nome: string) => string, semDono: RegExp) {
  const depois = new Map(
    (
      [
        // A página de Configurações não mostra as telas de `FORA_DO_MENU`: elas só abrem pela busca.
        [
          "Configurações",
          NAV_CATALOG.filter((d) => estaNaPaginaDeConfiguracoes(d) && !FORA_DO_MENU.includes(d.href)).map((d) => d.label),
        ],
        ...MENU.map((g) => [g.label, g.entradas.map(linha)] as const),
        ...FAMILIAS.map((f) => [f.label, f.hrefs.map((h) => f.rotulos?.[h] ?? tela.get(h)!)] as const),
      ] as ReadonlyArray<readonly [string, readonly string[]]>
    ).map(([nome, itens]) => [tr(nome), itens.map(tr)] as const),
  );
  const aVista = new Set(["Configurações", ...MENU.map((g) => g.label), ...FIXOS.map(linha)].map(tr));
  // O mais comprido primeiro: em "Conexão do Meta Ads › " o nome é o inteiro, não "Meta Ads".
  const nomes = [
    ...new Set([...aVista, ...depois.keys(), ...[...depois.values()].flat(), ...NAV_CATALOG.map((d) => tr(d.label))]),
  ].sort((a, b) => b.length - a.length);

  return (texto: string): string[] => {
    const sobras: string[] = [];
    for (const m of texto.matchAll(/ ([›→]) /g)) {
      const antes = texto.slice(0, m.index);
      const resto = texto.slice(m.index + m[0].length);
      const trecho = `${antes.slice(-32)}${m[0]}${resto.slice(0, 32)}`;
      const nome = nomes.find((n) => antes.endsWith(n) && !/[\p{L}\p{N}]$/u.test(antes.slice(0, -n.length)));
      if (!nome) {
        if (semDono.test(antes)) sobras.push(`o menu não tem esse nome: ${trecho}`);
        continue;
      }
      const noMeio = antes.slice(0, -nome.length).endsWith(" › ");
      // "WhatsApp › Configuración › Webhook": o que abre o NOSSO menu não fica no meio de caminho.
      if (noMeio && aVista.has(nome)) continue;
      if (m[1] === "→") {
        sobras.push(`caminho de menu com seta: ${trecho}`);
        continue;
      }
      if (!aVista.has(nome) && !noMeio) {
        sobras.push(`falta dizer por onde se chega a "${nome}": ${trecho}`);
      }
      const itens = depois.get(nome);
      // O nome citado é o mais comprido que cabe ali: "Histórico de alterações" não vale por "Histórico".
      const citado = nomes.find((n) => resto.startsWith(n) && !/^[\p{L}\p{N}]/u.test(resto.slice(n.length)));
      if (itens && !(citado && itens.includes(citado))) sobras.push(`"${nome}" não tem isso: ${trecho}`);
    }
    return sobras;
  };
}

export const emPortugues = conferente((nome) => nome, /(?<![\p{L}\p{N}])(?:IA|CRM|Canais|Ajustes)$/u);
export const emEspanhol = conferente((nome) => DICIONARIO[nome]?.es ?? nome, /(?<![\p{L}\p{N}])(?:IA|CRM|Canales|Ajustes)$/u);
