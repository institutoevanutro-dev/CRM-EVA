/**
 * Toda tela do catálogo abre do mesmo jeito (03/12/2026): o mesmo cabeçalho (título, traço,
 * frase e ações à direita), nada no centro e formulário com uma largura só. Havia três cabeçalhos
 * e três larguras. A cerca é para a tela NOVA: quem escrever um `<h1>` à mão, centralizar a coluna
 * ou inventar outra largura de formulário reprova aqui.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { NAV_DESTINATIONS } from "@/lib/navigation/registry";

// Telas de trabalho: ocupam a tela toda e têm barra própria no lugar do cabeçalho. Só encolhe.
const SEM_CABECALHO: Readonly<Record<string, string>> = {
  "/app/inbox": "Conversas ocupa a tela toda: a lista e a conversa são o topo",
  "/app/agenda": "a barra do calendário (período, visão e filtros) é o topo, com o título dentro",
};

/** Os arquivos da tela: os do diretório dela e os das pastas `_*`, sem descer para as telas filhas. */
function fonteDaTela(href: string): string {
  const partes: string[] = [];
  const ler = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const caminho = join(dir, nome);
      if (statSync(caminho).isDirectory()) {
        if (nome.startsWith("_")) ler(caminho);
      } else if (nome.endsWith(".tsx") && !nome.includes(".test.")) {
        partes.push(readFileSync(caminho, "utf8"));
      }
    }
  };
  ler(join("app", href));
  return partes.join("\n");
}

const telas = NAV_DESTINATIONS.map((d) => d.href).filter((h) => existsSync(join("app", h, "page.tsx")));

describe("padrão de tela", () => {
  it("o catálogo inteiro tem tela para conferir", () => {
    expect(telas.length).toBe(NAV_DESTINATIONS.length);
  });

  it("toda tela do catálogo usa o cabeçalho comum, e nenhuma escreve o título à mão", () => {
    for (const href of telas) {
      if (href in SEM_CABECALHO) continue;
      const fonte = fonteDaTela(href);
      // As páginas de área (Configurações, Assistente…) desenham o cabeçalho pelo `NavHub`.
      expect(/<(CabecalhoDaPagina|NavHub)\b/.test(fonte), `${href} não usa o CabecalhoDaPagina`).toBe(true);
      expect(/<h1\b/.test(fonte), `${href} escreve <h1> à mão`).toBe(false);
    }
    const hub = readFileSync("components/shell/NavHub.tsx", "utf8");
    expect(hub).toContain("<CabecalhoDaPagina");
    expect(hub).not.toMatch(/<h1\b/);
  });

  it("as exceções existem, têm motivo e continuam sendo exceção", () => {
    for (const [href, motivo] of Object.entries(SEM_CABECALHO)) {
      expect(telas, href).toContain(href);
      expect(motivo.length, href).toBeGreaterThan(20);
      expect(fonteDaTela(href), `${href} já usa o cabeçalho comum: tire da lista`).not.toContain("<CabecalhoDaPagina");
    }
  });

  // Funis, Roteadores e Follow-ups tinham o botão principal uma linha abaixo, numa fileira própria.
  it("o botão principal mora na linha do título", () => {
    for (const [arquivo, botao] of [
      ["app/app/kanban/_client.tsx", 'data-testid="novo-funil"'],
      ["app/app/ai/routers/_client.tsx", "Novo roteador"],
      ["app/app/ai/followups/page.tsx", "<NovoFluxo"],
    ] as const) {
      const acoes = readFileSync(arquivo, "utf8").match(/<CabecalhoDaPagina\b[\s\S]*?acoes=\{([\s\S]{0,900})/)?.[1] ?? "";
      expect(acoes, arquivo).toContain(botao);
    }
  });

  it("nenhuma tela do catálogo fica numa coluna no centro", () => {
    const noCentro = /className="[^"]*(\bmx-auto\b[^"]*(?<![:\w-])max-w-\d?xl\b|(?<![:\w-])max-w-\d?xl\b[^"]*\bmx-auto\b)/;
    for (const href of telas) expect(noCentro.test(fonteDaTela(href)), href).toBe(false);
  });

  it("formulário tem uma largura só (max-w-3xl)", () => {
    for (const href of telas) {
      for (const [, classes] of fonteDaTela(href).matchAll(/<form\b[\s\S]{0,300}?className="([^"]*)"/g)) {
        const largura = classes?.match(/(?<![:\w-])max-w-\S+/)?.[0];
        if (largura) expect(largura, href).toBe("max-w-3xl");
      }
    }
  });
});
