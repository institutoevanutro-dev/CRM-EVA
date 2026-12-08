import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { fraseDaAcao } from "@/lib/audit/frase";
import { DICIONARIO } from "@/lib/i18n/dicionario";
import { NAV_CATALOG } from "@/lib/navigation/catalogo";

/**
 * A TELA DE CONVERSAS TEM UM NOME SÓ.
 *
 * O menu chama `/app/inbox` de "Conversas". Até dezembro de 2026, 40 frases de
 * tela a chamavam de "Inbox" e 3 de "Caixa de entrada": o botão "Ocultar do
 * Inbox", o "Voltar pra Inbox" da página não encontrada, o aviso "Abra o
 * Inbox". Quem atende procurava no menu um nome que o menu não tem.
 *
 * O que este arquivo NÃO vigia: a rota (`/app/inbox`), nomes de arquivo, de
 * componente, de tabela e de permissão, comentários e mensagens de log. Esses
 * a pessoa não lê. O CHANGELOG também fica de fora: nota de versão antiga conta
 * o que a tela dizia na época.
 */

const RAIZ = join(__dirname, "..", "..");

/** Rótulo do menu do admin de plataforma (`/admin/inbox`): outra tela, outro público. */
const OUTRA_TELA = new Set(["Inbox"]);

describe("a tela de conversas tem um nome só", () => {
  it("o menu a chama de Conversas", () => {
    expect(NAV_CATALOG.find((d) => d.href === "/app/inbox")?.label).toBe("Conversas");
  });

  it("nenhuma frase em português a chama de Inbox ou de Caixa de entrada", () => {
    const sobras = Object.keys(DICIONARIO).filter(
      (frase) => !OUTRA_TELA.has(frase) && /\binbox\b|caixa de entrada/i.test(frase),
    );
    expect(sobras).toEqual([]);
  });

  it("nenhuma tradução em espanhol a chama de Inbox ou de Bandeja", () => {
    // "bandeja del sistema" é a área de notificações do computador, não a tela.
    const sobras = Object.entries(DICIONARIO)
      .filter(([frase, { es }]) => !OUTRA_TELA.has(frase) && /\binbox\b|\bbandeja\b(?! del sistema)/i.test(es))
      .map(([frase]) => frase);
    expect(sobras).toEqual([]);
  });

  it("nenhuma frase fora do dicionário a chama de Inbox", () => {
    // Frase = a palavra precedida de artigo ou preposição ("no Inbox", "do
    // Inbox", "pra inbox"). Identificador e rota não têm espaço antes.
    const FRASE = /\b(?:no|do|ao|na|da|pra|para|pelo|seu|o|a|em) inbox\b/i;
    const PASTAS = ["app", "components", "lib", "hooks", "workers"];
    // Vitrine de design, painel do admin de plataforma, descrição de ferramenta
    // lida por agente de IA (não por gente) e o dicionário, vigiado acima.
    const FORA = /^(?:app\/design\/|app\/admin\/|components\/admin\/|lib\/mcp\/|lib\/i18n\/dicionario\.ts$)/;
    const sobras: string[] = [];
    for (const pasta of PASTAS) {
      for (const nome of readdirSync(join(RAIZ, pasta), { recursive: true, encoding: "utf8" })) {
        const arquivo = `${pasta}/${nome}`;
        if (!/\.tsx?$/.test(arquivo) || /\.(?:test|spec)\.tsx?$/.test(arquivo) || FORA.test(arquivo)) continue;
        let emComentario = false;
        readFileSync(join(RAIZ, arquivo), "utf8")
          .split("\n")
          .forEach((linha, i) => {
            const texto = linha.trim();
            const eraComentario = emComentario;
            if (texto.includes("/*")) emComentario = !texto.includes("*/");
            else if (texto.includes("*/")) emComentario = false;
            if (eraComentario || /^(?:\/\/|\/\*|\*|\{\/\*)/.test(texto)) return;
            if (/\b(?:log|logger|console)\.\w+\(/.test(texto)) return;
            if (FRASE.test(texto.replace(/\s\/\/\s.*$/, ""))) sobras.push(`${arquivo}:${i + 1}`);
          });
      }
    }
    expect(sobras).toEqual([]);
  });

  it("o Histórico conta em frase quem ocultou um contato, em vez do código com inbox", () => {
    expect(fraseDaAcao("contact.inbox_hidden")).toEqual({ verbo: "ocultou um contato das Conversas" });
    expect(fraseDaAcao("contact.inbox_unhidden")).toEqual({ verbo: "trouxe um contato de volta às Conversas" });
  });
});
