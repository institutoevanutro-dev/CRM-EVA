/**
 * NÚMERO DE DESTAQUE TEM UMA LETRA SÓ.
 *
 * A varredura visual de 01/12/2026 achou o número grande dos cartões escrito de
 * duas maneiras: no Início com a letra dos títulos (o papel `numero-destaque`,
 * Lora 600 em 28 px), e em Vendas, Painel do funil, Uso de IA e Bônus com a do
 * texto, em 24 ou 30 px, com e sem negrito. Passa a valer o papel do Início em
 * todas.
 *
 * A cerca lê a FONTE de `app/` e `components/`: letra de 24 px para cima
 * (`text-2xl` em diante) só existe dentro de TÍTULO (`h1` a `h6`). Quem quer um
 * número grande fora de título usa `numero-destaque`, e por isso não tem como
 * escolher outra letra nem outro tamanho.
 *
 * FORA do alcance, de propósito: `app/design/` (a vitrine do design system, que
 * não é tela do produto).
 *
 * A letra e o tamanho que a tela de verdade pinta são medidos no navegador, na
 * prova do PR; esta cerca impede o número avulso de voltar.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();

/**
 * LETRA GRANDE QUE NÃO É NÚMERO NEM TÍTULO. arquivo → quantas.
 *
 * A lista SÓ ENCOLHE: a conta é exata, então quem tirar a letra grande daqui
 * tira também a linha, e quem puser uma nova em qualquer arquivo reprova.
 */
const FORA_DO_PAPEL: Readonly<Record<string, number>> = {
  // O estado em palavras do cartão de saúde ("Conectado", "2/3 conectadas"), na administração da plataforma.
  "components/admin/tenants/HealthCard.tsx": 1,
};

/** As telas em que a varredura viu o número com a letra do texto. */
const TELAS_DA_VARREDURA = [
  "components/relatorios/painel-de-vendas.tsx",
  "app/app/painel-do-funil/_components/PainelDoFunilClient.tsx",
  "app/app/ai/usage/_client.tsx",
  "app/app/analise/bonus/_components/MeuBonus.tsx",
];

const LETRA_GRANDE = /\btext-[2-9]xl\b/g;
const quantas = (texto: string) => texto.match(LETRA_GRANDE)?.length ?? 0;

function arquivosDeTela(dir: string): string[] {
  return readdirSync(join(raiz, dir), { withFileTypes: true }).flatMap((e) => {
    const caminho = `${dir}/${e.name}`;
    if (e.isDirectory()) return caminho === "app/design" ? [] : arquivosDeTela(caminho);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [caminho] : [];
  });
}

/** Quantas letras de 24 px para cima a fonte escreve FORA da abertura de um título. */
function grandesForaDeTitulo(caminho: string, fonte: string): number {
  const total = quantas(fonte);
  if (total === 0) return 0;
  const arvore = ts.createSourceFile(
    caminho,
    fonte,
    ts.ScriptTarget.Latest,
    true,
    caminho.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  let emTitulo = 0;
  const visitar = (no: ts.Node): void => {
    if ((ts.isJsxOpeningElement(no) || ts.isJsxSelfClosingElement(no)) && /^h[1-6]$/.test(no.tagName.getText())) {
      emTitulo += quantas(no.getText());
    }
    ts.forEachChild(no, visitar);
  };
  visitar(arvore);
  return total - emTitulo;
}

describe("número de destaque tem uma letra só", () => {
  it("⭐ letra de 24 px para cima só em título: número grande usa `numero-destaque`", () => {
    const achadas: Record<string, number> = {};
    for (const arquivo of [...arquivosDeTela("app"), ...arquivosDeTela("components")]) {
      const n = grandesForaDeTitulo(arquivo, readFileSync(join(raiz, arquivo), "utf8"));
      if (n > 0) achadas[arquivo] = n;
    }
    expect(achadas).toEqual(FORA_DO_PAPEL);
  });

  it("as telas em que a varredura viu duas letras usam o papel do Início", () => {
    const semOPapel = TELAS_DA_VARREDURA.filter((a) => !readFileSync(join(raiz, a), "utf8").includes("numero-destaque"));
    expect(semOPapel).toEqual([]);
  });

  it("o papel é o do Início: letra dos títulos, 28 px, algarismos alinhados", () => {
    const tema = readFileSync(join(raiz, "app/globals.css"), "utf8");
    const papel = /@utility\s+numero-destaque\s*\{([^}]*)\}/.exec(tema)?.[1] ?? "";
    expect(papel).toMatch(/font-family:\s*var\(--font-titulo\)/);
    expect(papel).toMatch(/font-size:\s*28px/);
    expect(papel).toMatch(/font-variant-numeric:[^;]*tabular-nums/);
  });

  it("a régua pega o número avulso (também em constante e com variante) e deixa o título", () => {
    expect(grandesForaDeTitulo("x.tsx", 'const a = <p className="text-2xl font-semibold">7</p>;')).toBe(1);
    expect(grandesForaDeTitulo("x.tsx", 'const a = <span className="text-xl sm:text-3xl">7</span>;')).toBe(1);
    expect(grandesForaDeTitulo("x.tsx", 'const CLASSE = "text-3xl tabular-nums";')).toBe(1);
    expect(grandesForaDeTitulo("x.ts", 'export const CLASSE = "text-2xl";')).toBe(1);
    expect(grandesForaDeTitulo("x.tsx", 'const a = <h2 className="text-2xl font-semibold">Título</h2>;')).toBe(0);
    expect(grandesForaDeTitulo("x.tsx", 'const a = <p className="numero-destaque text-xl">7</p>;')).toBe(0);
  });
});
