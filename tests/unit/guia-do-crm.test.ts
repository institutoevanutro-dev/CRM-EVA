import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { Capitulo, Guia, Passo } from "@/app/app/guia/conteudo";
import { GUIA_ES } from "@/app/app/guia/conteudo-es";
import { GUIA_PT } from "@/app/app/guia/conteudo-pt";
import { traduzir } from "@/lib/i18n/dicionario";

/**
 * O Guia do CRM (/app/guia) cita rótulos da tela em `**negrito**`. Quando um
 * rótulo muda no código, o guia passa a mandar a pessoa clicar num botão que
 * não existe mais — e nenhum outro teste percebe. Aqui:
 *  1. todo rótulo em negrito do guia em português existe como literal no código;
 *  2. o espanhol tem os mesmos capítulos e passos, e cada negrito é a tradução
 *     que a tela em espanhol mostra (`traduzir(rótulo, "es")`).
 * Texto entre «aspas» não é conferido: é citação livre.
 */

const RAIZ = process.cwd();
const FORA = ["lib/i18n", "app/app/guia", "app/design", "app/vitrine-agenda"];

/**
 * Rótulos que a tela mostra em português também para quem usa o CRM em espanhol,
 * porque o código não os passa por `t()`. O guia em espanhol os cita como a tela
 * mostra. Quando alguém traduzir o botão, o teste abaixo reprova e a entrada sai.
 */
const A_TELA_NAO_TRADUZ = new Set([
  "Criar lead", // components/kanban/NewLeadDialog.tsx
]);

let cache: string | undefined;
const codigo = () => (cache ??= fontes().join("\n"));

function fontes(): string[] {
  const out: string[] = [];
  const anda = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!FORA.includes(path.relative(RAIZ, p))) anda(p);
      } else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
        out.push(fs.readFileSync(p, "utf8"));
      }
    }
  };
  for (const d of ["app", "components", "lib", "hooks"]) anda(path.join(RAIZ, d));
  return out;
}

const negritos = (s: string) => [...s.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1] ?? "");

function textosDoPasso(p: Passo): string[] {
  return [
    p.titulo,
    p.quem,
    p.paraQueServe,
    p.ondeClicar ?? "",
    ...(p.antes ?? []),
    ...(p.passos ?? []),
    ...(p.itens ?? []).flatMap((i) => [i.termo, i.texto]),
    p.depois ?? "",
    p.cuidado ?? "",
  ];
}

function textosDoCapitulo(c: Capitulo): string[] {
  return [c.titulo, c.resumo, c.quem ?? "", ...(c.rota ?? []).flatMap((r) => [r.titulo, r.texto]), c.notaDaRota ?? ""];
}

function todosOsTextos(g: Guia): string[] {
  return g.capitulos.flatMap((c) => [...textosDoCapitulo(c), ...c.passos.flatMap(textosDoPasso)]);
}

/**
 * O rótulo aparece como literal ou texto JSX inteiro (aspas ou `>` antes; aspas, `<`, `{` ou
 * `${` depois), para "Salvar" não casar dentro de "Salvar nome". indexOf, não RegExp: são
 * 400 rótulos contra o código inteiro.
 */
function delimitado(codigo: string, r: string): boolean {
  for (let i = codigo.indexOf(r); i !== -1; i = codigo.indexOf(r, i + 1)) {
    let a = i - 1;
    while (a >= 0 && /\s/.test(codigo.charAt(a))) a--;
    let b = i + r.length;
    while (b < codigo.length && /\s/.test(codigo.charAt(b))) b++;
    if (/["'`>]/.test(codigo.charAt(a)) && /["'`<{$]/.test(codigo.charAt(b))) return true;
  }
  return false;
}

describe("Guia do CRM", () => {
  it("todo rótulo em negrito existe no código", () => {
    const rotulos = [...new Set(todosOsTextos(GUIA_PT).flatMap(negritos))];
    expect(rotulos.length).toBeGreaterThan(100);
    expect(rotulos.filter((r) => !delimitado(codigo(), r))).toEqual([]);
  });

  it("todo texto fecha os negritos que abre", () => {
    for (const g of [GUIA_PT, GUIA_ES]) {
      const abertos = todosOsTextos(g).filter((t) => t.split("**").length % 2 === 0);
      expect(abertos).toEqual([]);
    }
  });

  it("espanhol tem os mesmos capítulos e passos, sem id repetido", () => {
    const ids = (g: Guia) => g.capitulos.map((c) => [c.id, ...c.passos.map((p) => p.id)].join(" "));
    expect(ids(GUIA_ES)).toEqual(ids(GUIA_PT));
    const capitulos = GUIA_PT.capitulos.map((c) => c.id);
    expect(new Set(capitulos).size).toBe(capitulos.length);
    for (const c of GUIA_PT.capitulos) {
      expect(new Set(c.passos.map((p) => p.id)).size, c.id).toBe(c.passos.length);
      for (const r of c.rota ?? []) if (r.capitulo) expect(capitulos, r.titulo).toContain(r.capitulo);
    }
  });

  it("cada negrito em espanhol é o rótulo que a tela em espanhol mostra", () => {
    GUIA_PT.capitulos.forEach((c, i) => {
      const ce = GUIA_ES.capitulos[i]!; // o teste de ids garante o par
      const pares: [string, string[], string[]][] = [
        [c.id, textosDoCapitulo(c), textosDoCapitulo(ce)],
        ...c.passos.map((p, j): [string, string[], string[]] => [
          `${c.id}/${p.id}`,
          textosDoPasso(p),
          textosDoPasso(ce.passos[j]!),
        ]),
      ];
      for (const [onde, pt, es] of pares) {
        expect(es.flatMap(negritos), onde).toEqual(
          pt.flatMap(negritos).map((r) => (A_TELA_NAO_TRADUZ.has(r) ? r : traduzir(r, "es"))),
        );
      }
    });
  });

  it("o rótulo que a tela não traduz continua sem t()", () => {
    for (const r of A_TELA_NAO_TRADUZ) expect(codigo(), r).not.toContain(`t("${r}")`);
  });
});
