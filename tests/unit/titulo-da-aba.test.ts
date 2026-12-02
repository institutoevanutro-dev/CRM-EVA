import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { NAV_DESTINATIONS } from "@/lib/navigation/registry";

/**
 * Toda tela do app diz o próprio nome na aba do navegador.
 *
 * O `template` do `app/layout.tsx` acrescenta a marca; a página só declara o
 * nome. Página que não declara herda o título genérico do produto — e quem
 * trabalha com cinco abas abertas vê cinco abas iguais. Medido numa instalação:
 * 41 das 76 telas estavam assim, entre elas a Agenda e a Central de avisos.
 *
 * ESCOPO: `app/app/**`, as telas do tenant, incluindo as de detalhe (`[id]`).
 */

const BASE = path.join(process.cwd(), "app", "app");

/**
 * Páginas que só redirecionam: nunca chegam a ter aba, então não têm o que
 * nomear. O teste confere que continuam sem tela; a que ganhar tela sai daqui.
 */
const SO_REDIRECIONA: ReadonlySet<string> = new Set([
  "/app",
  "/app/inbox/[id]",
  "/app/leads/[id]",
  "/app/settings/canal-oficial",
  "/app/settings/templates",
  "/app/settings/tenant/whatsapp",
]);

interface Pagina {
  rota: string;
  fonte: string;
}

function paginas(dir: string, prefixo = "/app"): Pagina[] {
  const achadas: Pagina[] = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const caminho = path.join(dir, entrada.name);
    if (entrada.isFile() && entrada.name === "page.tsx") {
      achadas.push({ rota: prefixo, fonte: fs.readFileSync(caminho, "utf8") });
    }
    if (!entrada.isDirectory() || entrada.name.startsWith("_")) continue;
    // Grupo de rota `(nome)` organiza arquivos e não entra no endereço.
    const segmento = /^\(.*\)$/.test(entrada.name) ? "" : `/${entrada.name}`;
    achadas.push(...paginas(caminho, `${prefixo}${segmento}`));
  }
  return achadas;
}

const TITULO_FIXO = /export const metadata(?::\s*Metadata)?\s*=\s*\{\s*title:\s*"([^"]+)"/;
const TITULO_GERADO = /export (?:async )?function generateMetadata\b/;

const PAGINAS = paginas(BASE).sort((a, b) => a.rota.localeCompare(b.rota));

describe("título da aba", () => {
  it("encontrou as telas do app — se isto zerar, o resto do arquivo não prova nada", () => {
    expect(PAGINAS.length).toBeGreaterThan(60);
  });

  it("toda tela declara o próprio nome", () => {
    const semNome = PAGINAS.filter(
      (p) => !SO_REDIRECIONA.has(p.rota) && !TITULO_FIXO.test(p.fonte) && !TITULO_GERADO.test(p.fonte),
    ).map((p) => p.rota);
    expect(
      semNome,
      'tela sem `export const metadata = { title: "…" }`: a aba mostra o título genérico do produto',
    ).toEqual([]);
  });

  it("quem está dispensado continua sem tela", () => {
    const comTela = PAGINAS.filter((p) => SO_REDIRECIONA.has(p.rota) && /return\s*[(<]/.test(p.fonte)).map(
      (p) => p.rota,
    );
    expect(comTela, "esta página passou a desenhar tela: dê um título e tire-a de SO_REDIRECIONA").toEqual([]);
    const sumiram = [...SO_REDIRECIONA].filter((r) => !PAGINAS.some((p) => p.rota === r));
    expect(sumiram, "rota dispensada que não existe mais: tire-a de SO_REDIRECIONA").toEqual([]);
  });

  it("a aba usa o mesmo nome que o menu", () => {
    const noMenu = new Map(NAV_DESTINATIONS.map((d) => [d.href, d.label]));
    const diferentes = PAGINAS.flatMap((p) => {
      const naAba = TITULO_FIXO.exec(p.fonte)?.[1];
      const esperado = noMenu.get(p.rota);
      return naAba && esperado && naAba !== esperado ? [`${p.rota}: aba "${naAba}", menu "${esperado}"`] : [];
    });
    expect(diferentes).toEqual([]);
  });
});
