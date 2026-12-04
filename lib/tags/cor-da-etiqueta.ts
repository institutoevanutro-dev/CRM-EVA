/**
 * A COR DA ETIQUETA — paleta, validação e leitura (issue #1271, fatia S6 da #852).
 *
 * ─── Por que paleta, e não seletor livre ────────────────────────────────────
 *
 * Um seletor livre recria em cada instalação o problema que a tela de Tags veio
 * arrumar: doze tons de verde e ninguém sabendo qual é qual. A paleta aqui não é
 * gosto — foi ESCOLHIDA POR BUSCA, com as duas réguas que já existem neste repo
 * (`lib/branding/contraste.ts`). As medidas da paleta EM VIGOR estão em "Tons
 * fechados", no fim deste cabeçalho; as da primeira (tons vivos, já
 * substituída) eram 0,1192 a olho nu, 0,0576 sob dicromacia e 4,75 no pior
 * texto de chip.
 *
 * ─── Verde-água e Vermelho com texto BRANCO (issue #2373) ───────────────────
 *
 * Nos tons originais o WCAG 2 escolhia o PRETO para o verde (6,835) e para o
 * vermelho (5,433) — ambos passavam do piso, e ainda assim a autora da #2373
 * escreveu "fundo escuro e texto preto, quase ilegíveis". O mantainer mediu os
 * mesmos pares no APCA (rascunho do WCAG 3, |Lc|, medida DELE, implementação
 * própria 0.0.98G) e o branco vence: 62 e 70 contra 47 e 39. A escolha da
 * régua era o defeito, não a cor.
 *
 * O branco, porém, só passa de 4,5 num tom mais escuro (luz relativa ≤
 * 0,17912, onde `max(branco, preto)` ≥ 4,582671). Então os dois tons foram
 * ESCURECIDOS por busca em OKLCH — mesmo matiz, croma limitada pela gama,
 * varrendo a luz relativa e escolhendo o tom mais claro que mantém os dois
 * pisos de separação — e não inventados a olho:
 *
 *   - `#12a594` → `#00655a` (luz 0,2918 → 0,1005): frente `#ffffff`, 6,979
 *   - `#e54d2e` → `#cf3716` (luz 0,2216 → 0,1606): frente `#ffffff`, 4,987
 *
 * Naquela paleta o pior par seguiu acima dos dois pisos e o pior texto seguiu
 * em 4,751, no roxo. Nomes iguais, fileira igual: quem tinha "Verde-água" e
 * "Vermelho" continuou com as mesmas etiquetas, agora legíveis. (Os dois tons
 * dali também já foram substituídos: ver "Tons fechados".)
 *
 * A régua do repo é a que decide o texto sobre a cor (`escolheAFrente`, com o
 * piso de 4,5 declarado como contrato — issue #2373), e a mesma régua existe
 * porque sob deuteranopia vermelho e verde colapsam: escolher oito tons a olho
 * reprovaria, e a etiqueta ilegível só apareceria na tela de quem tem a
 * limitação — ou de quem tem a limitação e um cliente olhando.
 *
 * O texto do chip é escolhido pelo sistema, nunca por quem escolhe a cor: a cor
 * é decoração e reforço; o NOME da etiqueta é a informação. Cor nunca é o único
 * portador de significado neste produto — pelo mesmo motivo, a paleta é fixa:
 * cor livre é a única forma de uma etiqueta virar ilegível por decisão humana.
 *
 * ─── Onde a validação mora ──────────────────────────────────────────────────
 *
 * A FORMA (`#rrggbb`) é validada na borda (`lib/schemas/tags.ts`), no banco
 * (`fn_vocabulario_de_tags_operar`, `cor_invalida`) e aqui na leitura. A
 * PERTINÊNCIA À PALETA não é validada em lugar nenhum, de propósito: uma
 * instalação que queira outro tom não precisa de migration — e o banco não deve
 * saber o que é decoração de tela.
 *
 * A única exceção é `TONS_SUBSTITUIDOS`: os tons que a paleta já ofereceu são
 * lidos como os de agora. Como a borda (`lib/schemas/tags.ts`) também normaliza
 * por aqui, quem mandar `#0091ff` pela API passa a ter `#3676a6` gravado.
 *
 * ─── Tons fechados (a paleta em vigor) ──────────────────────────────────────
 *
 * Os tons medidos acima eram vivos (croma OKLCH até 0,194) e destoavam do tema,
 * que é verde-escuro, creme e dourado. Os de agora foram escolhidos por outra
 * busca: os mais próximos do desenho aprovado pelo dono que cabem num teto de
 * croma e mantêm as mesmas réguas:
 *
 *   - croma de todo tom:                    ≤ 0,128  (teto: 0,135)
 *   - pior separação a olho nu (OKLab):     0,1065   (piso do repo: 0,10)
 *   - pior separação sob dicromacia:        0,0528   (piso do repo: 0,05)
 *   - pior contraste do texto do chip:      4,76     (piso WCAG: 4,5)
 *   - pior |Lc| do texto do chip no APCA:   64,9     (piso do teste: 60)
 *
 * A última linha é a régua em que a #2373 foi LIDA, e existe porque a primeira
 * versão desta paleta repetiu o defeito com o piso de 4,5 folgado: o Âmbar
 * `#c38c41` (luz 0,307) ganhava texto preto pelo WCAG 2 (7,15) e o preto dava
 * 48 no APCA, contra 61 do branco — o "quase ilegível" de novo. É a FAIXA
 * AMBÍGUA: o tom em que o WCAG 2 escolhe uma frente e ela fica fraca. Com os
 * outros tons no lugar não há âmbar mais claro que saia dela sem colar no
 * Amarelo, então o Âmbar ESCURECEU até o branco ganhar nas duas réguas
 * (`#9f6700`: 4,76 e 78), e o Vermelho escureceu junto para seguir separado
 * dele (`#9b3f2a`). `tests/unit/chip-contraste-da-etiqueta.test.ts` mede a
 * faixa em todo tom; o APCA mora só no teste — quem escolhe a frente segue
 * sendo `escolheAFrente`.
 *
 * Nomes iguais, fileira igual: quem tinha "Azul" continua com a etiqueta azul.
 */
import { escolheAFrente } from "@/lib/branding/contraste";
import { ehHexValido, normalizarHex } from "@/lib/branding/rampa";

/**
 * Os oito tons, medidos. A ordem é a da fileira na tela, e é a mesma desde a
 * primeira paleta: trocar a posição de um tom faria quem escolhe pelo lugar
 * pintar a etiqueta de outra cor.
 */
export const PALETA_DE_ETIQUETAS: readonly string[] = [
  "#d9b24c",
  "#9f6700",
  "#9b3f2a",
  "#2b5e50",
  "#3676a6",
  "#384876",
  "#7a4f7f",
  "#6f6e68",
];

/**
 * O NOME DE CADA TOM DA PALETA, e o teste que impede os dois divergirem.
 *
 * `tests/unit/tags-cor-de-etiqueta.test.ts` cobra que este mapa tenha
 * EXATAMENTE as chaves de `PALETA_DE_ETIQUETAS`: um tom sem nome deixaria um
 * círculo mudo na fileira. Mora aqui, junto da paleta, porque o painel de
 * Configurações e o seletor de criação (SeletorDeCorDaEtiqueta) rotulam do
 * mesmo mapa.
 */
export const NOME_DO_TOM: Record<string, string> = {
  "#d9b24c": "Amarelo",
  "#9f6700": "Âmbar",
  "#9b3f2a": "Vermelho",
  "#2b5e50": "Verde-água",
  "#3676a6": "Azul",
  "#384876": "Índigo",
  "#7a4f7f": "Roxo",
  "#6f6e68": "Cinza",
};

/**
 * Os tons que a paleta já ofereceu, de → para: os dois de antes da #2373 e os
 * oito vivos. A cor é gravada como hex, então a etiqueta pintada antes da troca
 * continua com o tom antigo no banco; lê-la aqui como o tom de agora muda a
 * tela sem migration (chip, ponto, rota de cores e a fileira da tela de Tags
 * passam todos por esta leitura). A troca é de um salto só: todo tom antigo
 * aponta direto para o tom em vigor.
 */
const TONS_SUBSTITUIDOS: Readonly<Record<string, string>> = {
  "#ffe629": "#d9b24c",
  "#ffb224": "#9f6700",
  "#cf3716": "#9b3f2a",
  "#e54d2e": "#9b3f2a",
  "#00655a": "#2b5e50",
  "#12a594": "#2b5e50",
  "#0091ff": "#3676a6",
  "#3e63dd": "#384876",
  "#ab4aba": "#7a4f7f",
  "#6f6f6f": "#6f6e68",
};

/** Etiqueta normalizada → cor. A chave é sempre `chaveDaEtiqueta`. */
export type CoresPorEtiqueta = Readonly<Record<string, string>>;

/**
 * A chave canônica de comparação, a MESMA da leitura do vocabulário no banco
 * (`lower(btrim(tag))`) e do filtro de contatos (`lib/contacts/tag-normalizada`).
 * Sem isso, "VIP" na conversa e "vip" no vocabulário seriam duas etiquetas para
 * o chip — e uma delas sairia cinza.
 */
export function chaveDaEtiqueta(tag: string): string {
  return tag.trim().toLowerCase();
}

/**
 * A forma que o banco aceita: cerquilha e SEIS dígitos, minúsculo. Aceita
 * `#abc` e a forma sem cerquilha na ENTRADA (normaliza), porque a leitura
 * precisa tolerar o que já estiver gravado — `settings.tags` é JSON editável à
 * mão, e uma cor gravada por fora não é motivo para a tela inteira quebrar.
 */
export function normalizarCorDeEtiqueta(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const bruto = valor.trim();
  if (bruto === "" || !ehHexValido(bruto)) return null;
  try {
    const hex = normalizarHex(bruto);
    return TONS_SUBSTITUIDOS[hex] ?? hex;
  } catch {
    // `ehHexValido` já filtrou; este ramo existe para o dia em que `rampa`
    // mudar de régua — cor malformada degrada para "sem cor", nunca para erro.
    return null;
  }
}

/** `true` só para cor que o banco aceita depois de normalizada. */
export function corDeEtiquetaValida(valor: unknown): valor is string {
  return normalizarCorDeEtiqueta(valor) !== null;
}

/**
 * O vocabulário cru de `organizations.settings` → as entradas que TÊM cor.
 *
 * Lê as DUAS formas de entrada que a organização pode ter gravado, porque as
 * duas existem no banco desde a 0264: string (a lista antiga, semeada) e objeto
 * (`{"tag": "vip", "cor": "#0091ff"}`). Entrada sem cor (ou cor malformada) fica
 * de fora — quem não está na lista sai cinza, que é o estado de quem nunca
 * escolheu cor.
 *
 * Fonte única da leitura: a rota `GET /api/v1/tags/cores` devolve esta lista e o
 * mapa do chip sai dela. Duas interpretações de "etiqueta com cor" divergiriam no
 * primeiro caso de borda (nome com espaço, cor em maiúscula) e a tela mostraria
 * cor para quem o servidor não mostrasse.
 *
 * Função PURA: recebe o `settings` já lido, não toca em banco nem em rede.
 */
export function etiquetasComCor(settings: unknown): { tag: string; cor: string }[] {
  const lista = (settings as Record<string, unknown> | null | undefined)?.["tags"];
  if (!Array.isArray(lista)) return [];

  const entradas: { tag: string; cor: string }[] = [];
  for (const entrada of lista) {
    if (typeof entrada !== "object" || entrada === null) continue;
    const objeto = entrada as Record<string, unknown>;
    if (typeof objeto["tag"] !== "string") continue;
    const nome = objeto["tag"].trim();
    const cor = normalizarCorDeEtiqueta(objeto["cor"]);
    if (nome === "" || cor === null) continue;
    entradas.push({ tag: nome, cor });
  }
  return entradas;
}

/** O mesmo vocabulário, agora indexado pela chave canônica do chip. */
export function coresDoVocabulario(settings: unknown): CoresPorEtiqueta {
  const mapa: Record<string, string> = {};
  for (const { tag, cor } of etiquetasComCor(settings)) {
    mapa[chaveDaEtiqueta(tag)] = cor;
  }
  return mapa;
}

/**
 * O estilo do chip quando a etiqueta tem cor: fundo na cor, texto escolhido por
 * `escolheAFrente` (a régua, com piso de 4,5 — issue #2373) e borda da mesma
 * cor (o chip do design system já tem borda; deixá-la no token padrão criaria
 * um aro claro em torno de um fundo escuro — medido na revisão visual da tela
 * de Tags).
 *
 * A frente NUNCA vem daqui: só a régua escolhe preto ou branco, e este módulo
 * se recusa a pintar qualquer cor que `normalizarCorDeEtiqueta` não aceite.
 * Pintar `#ffffff` fixo (ou deixar o texto herdar `text-text-muted`) é o defeito
 * da #2373 — "fundo escuro com texto preto" —, e
 * `tests/unit/chip-contraste-da-etiqueta.test.ts` reprova sob essa sabotagem,
 * tom por tom, com o nome do tom na falha.
 *
 * `undefined` quando não há cor: aí o chip sai com o token padrão, exatamente o
 * que já existia antes desta fatia.
 */
export function estiloDoChip(cor: string | null | undefined): React.CSSProperties | undefined {
  const normalizada = normalizarCorDeEtiqueta(cor);
  if (normalizada === null) return undefined;
  return {
    backgroundColor: normalizada,
    borderColor: normalizada,
    color: escolheAFrente(normalizada),
  };
}
