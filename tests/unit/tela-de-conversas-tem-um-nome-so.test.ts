import { describe, expect, it } from "vitest";

import { fraseDaAcao } from "@/lib/audit/frase";
import { DICIONARIO } from "@/lib/i18n/dicionario";
import { NAV_CATALOG } from "@/lib/navigation/catalogo";

import { linhasSemComentario } from "./helpers/varrer-codigo";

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
      .filter(([frase, { es }]) => !OUTRA_TELA.has(frase) && /\binbox\b|\bbandeja\b(?! del sistema)/i.test(es ?? ""))
      .map(([frase]) => frase);
    expect(sobras).toEqual([]);
  });

  it("nenhuma frase fora do dicionário a chama de Inbox ou de Caixa de entrada", () => {
    // Frase = a palavra precedida de artigo, preposição ou possessivo, nos dois
    // gêneros ("no Inbox", "pela Inbox", "à Inbox", "sua Inbox"). Identificador
    // e rota não têm espaço antes. "Caixa de entrada" vale em qualquer posição.
    const FRASE = /(?<![\p{L}\p{N}_])(?:n[oa]|d[oa]|ao|à|pr[ao]|para|pel[oa]|seu|sua|o|a|em) inbox\b|caixa de entrada/iu;
    // Nome SOLTO, com maiúscula, abrindo texto ou tag: `t("Inbox")`, `label: "Inbox"`,
    // `<strong>Inbox</strong>`. É o que fecha a chave "Inbox" do dicionário, liberada
    // acima só para o admin. `icon: "Inbox"` é nome de ícone, não texto.
    const ROTULO = /(?<!icon: )["'`>]Inbox\b/;
    // Vitrine de design, painel do admin de plataforma, descrição de ferramenta
    // lida por agente de IA (não por gente) e o dicionário, vigiado acima.
    const FORA = /^(?:app\/design\/|app\/admin\/|components\/admin\/|lib\/mcp\/|lib\/i18n\/dicionario\.ts:)/;
    const linhas = linhasSemComentario(["app", "components", "lib", "hooks", "workers"]);
    // Controle positivo: varredura que não leu nada também devolve zero sobras.
    expect(linhas.some((l) => l.onde.startsWith("components/inbox/OcultarDoInbox.tsx:"))).toBe(true);
    const sobras = linhas
      .filter((l) => !FORA.test(l.onde) && !/\b(?:log|logger|console)\.\w+\(/.test(l.texto))
      .filter((l) => FRASE.test(l.texto) || ROTULO.test(l.texto))
      .map((l) => l.onde);
    expect(sobras).toEqual([]);
  });

  it("o Histórico conta em frase quem ocultou um contato, em vez do código com inbox", () => {
    expect(fraseDaAcao("contact.inbox_hidden")).toEqual({ verbo: "ocultou um contato das Conversas" });
    expect(fraseDaAcao("contact.inbox_unhidden")).toEqual({ verbo: "trouxe um contato de volta às Conversas" });
  });
});
