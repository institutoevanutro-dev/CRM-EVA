/**
 * A COR DA ETAPA — a faixa no topo da coluna do quadro (`StageColumn`).
 *
 * A forma é a do CHECK de `crm_stages.color` (`^#[0-9a-fA-F]{6}$`); `null` é
 * "sem cor". A PERTINÊNCIA à paleta não é cobrada em lugar nenhum, como nas
 * etiquetas (`lib/tags/cor-da-etiqueta.ts`): a paleta é decoração de tela, e uma
 * instalação que queira outro tom grava pela API sem precisar de deploy.
 *
 * A paleta vem primeiro na tela porque é a que a clínica já usa no quadro: cada
 * tom carrega no nome o papel que costuma ter (entrada, conversa, espera…). O
 * nome é o rótulo acessível — a cor nunca é o único portador de significado.
 *
 * ─── Tons fechados, escolhidos por busca ────────────────────────────────────
 *
 * Os oito tons eram vivos (croma OKLCH de 0,149 a 0,168) e todos com a mesma
 * luz: destoavam do tema e, sob dicromacia, azul e roxo eram o mesmo tom (ΔE
 * 0,0036). Os de agora são os mais próximos do desenho aprovado pelo dono que
 * passam nas réguas de `lib/branding/contraste.ts`, as mesmas das etiquetas:
 *
 *   - croma de todo tom:                    ≤ 0,121  (teto: 0,135)
 *   - pior separação a olho nu (OKLab):     0,1051   (piso: 0,10)
 *   - pior separação sob dicromacia:        0,0528   (piso: 0,05)
 *
 * Os nomes e a ordem não mudaram. As três réguas e o contraste do cabeçalho
 * tingido são medidos em `cor-da-etapa.test.ts`.
 */
import { z } from "zod";

export const corDaEtapaSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .nullable();

export const PALETA_DE_ETAPAS: readonly { cor: string; nome: string }[] = [
  { cor: "#4c809c", nome: "Azul (entrada)" },
  { cor: "#785885", nome: "Roxo (em conversa)" },
  { cor: "#b8902f", nome: "Âmbar (esperando)" },
  { cor: "#b15f84", nome: "Rosa" },
  { cor: "#b76637", nome: "Laranja" },
  { cor: "#598756", nome: "Verde (ganho)" },
  { cor: "#3f6960", nome: "Verde-água (acompanhamento)" },
  { cor: "#948c80", nome: "Cinza (perdido)" },
];

/**
 * Os tons vivos de antes, de → para. A cor é gravada como hex (`crm_stages.color`
 * e `crm_pipelines.color`), então a etapa e o funil pintados antes da troca
 * continuam com o tom antigo no banco; lê-los como o tom fechado da mesma
 * posição muda o quadro sem migration e sem ninguém reconfigurar.
 */
const TONS_SUBSTITUIDOS: Readonly<Record<string, string>> = {
  "#378add": "#4c809c",
  "#7f77dd": "#785885",
  "#ef9f27": "#b8902f",
  "#d4537e": "#b15f84",
  "#d85a30": "#b76637",
  "#639922": "#598756",
  "#1d9e75": "#3f6960",
  "#888780": "#948c80",
};

/**
 * O tom com que a etapa (ou o funil) é pintado: o gravado, a não ser que seja
 * um dos tons vivos de antes. Cor de fora da paleta passa como está.
 */
export function tomDaEtapa(cor: string | null | undefined): string | null {
  if (!cor) return null;
  return TONS_SUBSTITUIDOS[cor.toLowerCase()] ?? cor;
}

/**
 * Quanto do tom da etapa entra em cada parte da coluna. O cabeçalho carrega mais
 * (é onde se lê "em que etapa estou"); o corpo, pouco — os cards ficam na
 * superfície deles e precisam continuar legíveis. Os pisos de contraste do texto
 * sobre o cabeçalho tingido, nos dois temas e para cada tom da paleta, são
 * medidos em `cor-da-etapa.test.ts`.
 */
export const TINTA_DA_ETAPA = { cabecalho: 22, coluna: 8, borda: 45 } as const;

/** Mistura `cor` com transparente: sobre o fundo opaco, vira um tom do tema. */
const tinta = (cor: string, pct: number) => `color-mix(in srgb, ${cor} ${pct}%, transparent)`;

/**
 * Os estilos da coluna colorida, ou `null` sem cor — e sem cor o quadro fica
 * EXATAMENTE como era (só as classes do tema). A faixa no alto do cabeçalho é
 * `box-shadow` e não borda: não muda a altura de nada no quadro.
 */
export function estiloDaColuna(gravada: string | null | undefined) {
  const cor = tomDaEtapa(gravada);
  if (!cor) return null;
  return {
    coluna: {
      backgroundColor: tinta(cor, TINTA_DA_ETAPA.coluna),
      borderColor: `color-mix(in srgb, ${cor} ${TINTA_DA_ETAPA.borda}%, var(--border))`,
    },
    // No cabeçalho e não na coluna: ele é opaco e preso no alto, e cobriria a
    // faixa pintada por baixo dele.
    cabecalho: {
      backgroundColor: tinta(cor, TINTA_DA_ETAPA.cabecalho),
      boxShadow: `inset 0 3px 0 ${cor}`,
    },
  };
}
