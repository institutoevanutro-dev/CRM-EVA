import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";
import { NAV_CATALOG } from "@/lib/navigation/catalogo";
import { abasDaTela } from "@/lib/navigation/menu";

import { linhasSemComentario } from "./helpers/varrer-codigo";

/**
 * O NOME QUE O MENU DÁ É O NOME QUE A TELA TEM.
 *
 * Quatro telas tinham dois nomes, um no menu e outro no título (dezembro de
 * 2026): "Credenciais" abria "Chaves de acesso à IA", "Uso e orçamento" abria
 * "Uso de IA", a aba "Materiais" abria "O que o agente sabe", e havia duas
 * telas chamadas "Meta Ads". Quem lia "confira em Credenciais" numa mensagem
 * procurava uma tela que, aberta, se chamava outra coisa.
 *
 * O que este arquivo NÃO cobra: título que só completa o nome do menu
 * ("Agentes" abre "Agentes de IA"). Isso é desenho, e fica.
 */

const RAIZ = join(__dirname, "..", "..");
const fonte = (arquivo: string) => readFileSync(join(RAIZ, arquivo), "utf8");
const noMenu = (href: string) => NAV_CATALOG.find((d) => d.href === href)?.label;

/** A tela, o arquivo dela e o nome único que ela tem no menu, na aba do navegador e no título. */
const UM_NOME_SO = [
  { href: "/app/ai/credentials", arquivo: "app/app/ai/credentials/page.tsx", nome: "Chaves de acesso à IA" },
  { href: "/app/ai/usage", arquivo: "app/app/ai/usage/page.tsx", nome: "Uso de IA" },
  { href: "/app/settings/meta-ads", arquivo: "app/app/settings/meta-ads/page.tsx", nome: "Conexão do Meta Ads" },
] as const;

/** O nome antigo de cada uma, do jeito que as frases o citavam; e "Webhooks", que Formulários e automações deixou de ser em 18/11. */
const NOME_ANTIGO =
  /(?:IA|Agentes IA) › Credenciais|\b(?:em|aba|de) Credenciais\b|\(Credenciais\)|Uso e orçamento|O que o agente sabe|Configurações › Meta Ads|\bem Webhooks\b|\(Webhooks\)/;

describe("o nome que o menu dá é o nome que a tela tem", () => {
  it.each(UM_NOME_SO)("$href se chama $nome no menu, na aba do navegador e no título", ({ href, arquivo, nome }) => {
    expect(noMenu(href)).toBe(nome);
    const pagina = fonte(arquivo);
    expect(pagina).toContain(`export const metadata = { title: "${nome}" }`);
    expect(pagina).toMatch(new RegExp(`titulo=\\{(?:t|traduzir)\\("${nome}"`));
    expect(DICIONARIO[nome]).toBeDefined();
  });

  it("a aba Materiais abre uma tela chamada Materiais", () => {
    const aba = abasDaTela("/app/ai/knowledge/sources", false, "admin")?.abas.find(
      (a) => a.href === "/app/ai/knowledge/sources",
    );
    expect(aba?.label).toBe("Materiais");
    expect(fonte("app/app/ai/knowledge/sources/page.tsx")).toContain('titulo={t("Materiais")}');
  });

  it("nenhuma tela divide o nome com outra", () => {
    const vistos = new Map<string, string>();
    const repetidos: string[] = [];
    for (const d of NAV_CATALOG) {
      const outra = vistos.get(d.label);
      if (outra) repetidos.push(`"${d.label}": ${outra} e ${d.href}`);
      vistos.set(d.label, d.href);
    }
    expect(repetidos).toEqual([]);
  });

  it("nenhuma frase do dicionário cita o nome antigo", () => {
    // "Credenciales de Google" é senha de OUTRO serviço, e fica: aqui só o nome da tela.
    const ANTIGO_EM_ESPANHOL =
      /(?:IA|Agentes IA) › Credenciales|\b(?:en|pestaña) Credenciales\b|\(Credenciales\)|Uso y presupuesto|Lo que (?:el agente sabe|sabe el agente)|Configuración › Meta Ads|\ben Webhooks\b|\(Webhooks\)/;
    const sobras = Object.entries(DICIONARIO)
      .filter(([frase, { es }]) => NOME_ANTIGO.test(frase) || ANTIGO_EM_ESPANHOL.test(es ?? ""))
      .map(([frase]) => frase);
    expect(sobras).toEqual([]);
  });

  it("nenhuma frase fora do dicionário cita o nome antigo", () => {
    const linhas = linhasSemComentario(["app", "components", "lib", "hooks", "workers"]);
    // Controle positivo: varredura que não leu nada também devolve zero sobras.
    expect(linhas.some((l) => l.onde.startsWith("lib/navigation/catalogo.ts:"))).toBe(true);
    const sobras = linhas
      .filter((l) => !/^(?:app\/design\/|lib\/i18n\/dicionario\.ts:)/.test(l.onde) && NOME_ANTIGO.test(l.texto))
      .map((l) => l.onde);
    expect(sobras).toEqual([]);
  });
});
