/**
 * Varredura de código-fonte para testes de invariante.
 *
 * Vários testes deste repo checam "o que o código faz" contra "o que uma lista
 * declara" (evento com consumidor, tela com porta, ponto de IA no registro). A
 * varredura em si é a mesma nos três, e é onde mora a armadilha: uma varredura
 * quebrada devolve zero arquivos, e zero é indistinguível de "está tudo em
 * ordem" — o teste passa verde sem ter olhado nada.
 *
 * Por isso ela vive aqui, num lugar só, e todo teste que a usa deve ter um
 * controle positivo (afirmar que ela ENCONTROU algo conhecido) antes de tirar
 * conclusão de uma ausência.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { relativoEmBarraNormal } from "./caminho";

/** Raiz do repo — o vitest roda com cwd na raiz (ver vitest.config.ts). */
export const RAIZ_DO_REPO = process.cwd();

const IGNORADOS = new Set(["node_modules", ".next", "dist", "coverage", ".git"]);

function varrer(dir: string): string[] {
  let entradas;
  try {
    entradas = readdirSync(dir, { withFileTypes: true });
  } catch {
    return []; // diretório inexistente — o chamador prova a não-vacuidade
  }
  return entradas.flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return IGNORADOS.has(e.name) ? [] : varrer(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

/**
 * Arquivos `.ts`/`.tsx` de PRODUÇÃO (sem `.test.`) sob as raízes pedidas,
 * em caminho absoluto.
 */
export function arquivosDeCodigo(raizes: readonly string[]): string[] {
  return raizes.flatMap((r) => varrer(path.join(RAIZ_DO_REPO, r)));
}

/**
 * O caminho de um arquivo varrido, relativo à raiz e em barra normal.
 *
 * A varredura devolve ABSOLUTO e os três chamadores precisam dele relativo
 * para comparar com uma lista declarada — os três faziam o mesmo `relative`
 * à mão, e no Windows os três erravam junto.
 */
export function caminhoRelativo(absoluto: string): string {
  return relativoEmBarraNormal(RAIZ_DO_REPO, absoluto);
}

/**
 * As linhas de código de produção que NÃO são comentário, cada uma com o seu
 * `arquivo:linha` — para teste que procura uma frase de tela fora do dicionário.
 *
 * Comentário de bloco só abre quando a linha COMEÇA por ele. `/*` no meio da
 * linha quase nunca é comentário: é texto (`"image/*"`, `/api/v1/bonus/*`), e
 * tratá-lo como abertura deixava o resto do arquivo sem ser lido. O comentário
 * no fim da linha (` // …`) sai do texto devolvido.
 */
export function linhasSemComentario(raizes: readonly string[]): Array<{ onde: string; texto: string }> {
  return arquivosDeCodigo(raizes).flatMap((absoluto) => {
    const arquivo = caminhoRelativo(absoluto);
    let emBloco = false;
    return readFileSync(absoluto, "utf8")
      .split("\n")
      .flatMap((linha, i) => {
        const texto = linha.trim();
        const eraBloco = emBloco;
        if (/^(?:\/\*|\{\/\*)/.test(texto)) emBloco = !texto.includes("*/");
        else if (texto.includes("*/")) emBloco = false;
        if (eraBloco || /^(?:\/\/|\/\*|\*|\{\/\*)/.test(texto)) return [];
        return [{ onde: `${arquivo}:${i + 1}`, texto: texto.replace(/\s\/\/\s.*$/, "") }];
      });
  });
}
