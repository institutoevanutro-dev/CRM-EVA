import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";
import { NAV_CATALOG } from "@/lib/navigation/catalogo";
import { FAMILIAS, FIXOS, MENU } from "@/lib/navigation/menu";
import { FORA_DO_MENU, estaNaPaginaDeConfiguracoes } from "@/lib/navigation/registry";

import { linhasSemComentario } from "./helpers/varrer-codigo";

/**
 * O CAMINHO QUE A FRASE MANDA SEGUIR EXISTE NO MENU.
 *
 * O menu foi reagrupado mais de uma vez. Em 07/10/2026 saíram os grupos "CRM"
 * e "Canais"; em 11/10, "IA" deu lugar a "Assistente"; em 03/12 saíram
 * "Atendimento", "Vendas", "Clínica" e "Integrações", e Conexões, Equipe,
 * Etapas do funil e Provedores passaram a abrir só pela página de
 * Configurações. Dezenas de frases continuaram mandando a pessoa para
 * "IA › Agentes", "Configurações › Funis", "Canais › Conexões",
 * "Ajustes → Modelos": caminho escrito à mão, que nada conferia contra o menu.
 *
 * As regras. As duas primeiras são lidas do próprio menu (`lib/navigation`);
 * as duas últimas estão escritas aqui:
 *  1. depois de "Configurações › " vem um cartão da página de Configurações;
 *     depois do nome de um grupo, uma linha dele; depois de uma linha que tem
 *     abas, uma aba dela. O nome citado é o inteiro: "Histórico de alterações"
 *     não vale pela linha "Histórico";
 *  2. tela que não está sempre à vista no menu não abre caminho sozinha:
 *     "Conexões › Proteção de envio" é "Configurações › Conexões › Proteção de envio";
 *  3. caminho de menu se escreve com " › ", nunca com " → ";
 *  4. "IA", "CRM", "Canais" e "Ajustes" não abrem caminho, com "›" ou com "→":
 *     o menu não os tem.
 *
 * O que este arquivo NÃO confere:
 *  - o que vem depois de uma tela sem abas no menu (aba de Conexões, botão,
 *    cartão), que não está em registro nenhum;
 *  - caminho que começa por um nome que ele não conhece ("Mais › Ocultos",
 *    "Admin › …"): só os quatro da regra 4 são reprovados pelo começo;
 *  - o nome de uma tela citado SEM caminho ("reconecte em Conexões");
 *  - caminho de OUTRO sistema (painel da Meta, Clinicorp, aplicativo do
 *    WhatsApp) escrito com "›" que não começa por nome nosso e, no meio, só
 *    passa por nome sempre à vista ("WhatsApp › Configurações › Webhook"). O
 *    que começa por nome nosso, ou passa no meio por tela nossa que não está
 *    sempre à vista ("… › Histórico › …"), é lido como caminho nosso. Essa
 *    folga só vale depois de " › ": em caminho escrito com "→", todo nome
 *    nosso seguido de seta é reprovado, sempre à vista ou não
 *    ("… → Configurações → …", "… → Notificações → …"). O que for reprovado
 *    e for de outro sistema entra em `DE_OUTRO_SISTEMA`;
 *  - caminho partido em duas linhas do código, ou com marcação entre os nomes;
 *  - texto fora de `.ts`/`.tsx` destas raízes: o que o banco escreve
 *    (`supabase/`) e o instalador (`hostgator-setup-kit/`).
 */

const tela = new Map<string, string>(NAV_CATALOG.map((d) => [d.href, d.label]));
/** O nome da linha do menu: o da família, quando a entrada é uma, ou o da tela. */
const linha = (entrada: string) => FAMILIAS.find((f) => f.id === entrada)?.label ?? tela.get(entrada)!;

function conferente(tr: (nome: string) => string, semDono: RegExp) {
  const depois = new Map(
    (
      [
        // A página de Configurações não mostra as telas de `FORA_DO_MENU`: elas só abrem pela busca.
        [
          "Configurações",
          NAV_CATALOG.filter((d) => estaNaPaginaDeConfiguracoes(d) && !FORA_DO_MENU.includes(d.href)).map((d) => d.label),
        ],
        ...MENU.map((g) => [g.label, g.entradas.map(linha)] as const),
        ...FAMILIAS.map((f) => [f.label, f.hrefs.map((h) => f.rotulos?.[h] ?? tela.get(h)!)] as const),
      ] as ReadonlyArray<readonly [string, readonly string[]]>
    ).map(([nome, itens]) => [tr(nome), itens.map(tr)] as const),
  );
  const aVista = new Set(["Configurações", ...MENU.map((g) => g.label), ...FIXOS.map(linha)].map(tr));
  // O mais comprido primeiro: em "Conexão do Meta Ads › " o nome é o inteiro, não "Meta Ads".
  const nomes = [
    ...new Set([...aVista, ...depois.keys(), ...[...depois.values()].flat(), ...NAV_CATALOG.map((d) => tr(d.label))]),
  ].sort((a, b) => b.length - a.length);

  return (texto: string): string[] => {
    const sobras: string[] = [];
    for (const m of texto.matchAll(/ ([›→]) /g)) {
      const antes = texto.slice(0, m.index);
      const resto = texto.slice(m.index + m[0].length);
      const trecho = `${antes.slice(-32)}${m[0]}${resto.slice(0, 32)}`;
      const nome = nomes.find((n) => antes.endsWith(n) && !/[\p{L}\p{N}]$/u.test(antes.slice(0, -n.length)));
      if (!nome) {
        if (semDono.test(antes)) sobras.push(`o menu não tem esse nome: ${trecho}`);
        continue;
      }
      const noMeio = antes.slice(0, -nome.length).endsWith(" › ");
      // "WhatsApp › Configuración › Webhook": o que abre o NOSSO menu não fica no meio de caminho.
      if (noMeio && aVista.has(nome)) continue;
      if (m[1] === "→") {
        sobras.push(`caminho de menu com seta: ${trecho}`);
        continue;
      }
      if (!aVista.has(nome) && !noMeio) {
        sobras.push(`falta dizer por onde se chega a "${nome}": ${trecho}`);
      }
      const itens = depois.get(nome);
      // O nome citado é o mais comprido que cabe ali: "Histórico de alterações" não vale por "Histórico".
      const citado = nomes.find((n) => resto.startsWith(n) && !/^[\p{L}\p{N}]/u.test(resto.slice(n.length)));
      if (itens && !(citado && itens.includes(citado))) sobras.push(`"${nome}" não tem isso: ${trecho}`);
    }
    return sobras;
  };
}

const emPortugues = conferente((nome) => nome, /(?<![\p{L}\p{N}])(?:IA|CRM|Canais|Ajustes)$/u);
const emEspanhol = conferente((nome) => DICIONARIO[nome]?.es ?? nome, /(?<![\p{L}\p{N}])(?:IA|CRM|Canales|Ajustes)$/u);

/** Caminho de outro sistema que o conferente lê como nosso (começa por nome nosso, passa no meio por tela que não está sempre à vista, ou tem nome nosso seguido de seta). Cada um com o motivo. */
const DE_OUTRO_SISTEMA = [
  // "Configurações › Ferramentas comerciais" é o menu do aplicativo WhatsApp Business.
  "Ferramentas comerciais",
  "Herramientas comerciales",
];
const nosso = (texto: string) => !DE_OUTRO_SISTEMA.some((trecho) => texto.includes(trecho));

describe("o caminho que a frase manda seguir existe no menu", () => {
  it("a conferência reprova cada tipo de caminho errado e aceita o certo", () => {
    expect(emPortugues("publique depois em IA › Agentes.")).toHaveLength(1);
    expect(emPortugues("ajuste em Configurações › Funis.")).toHaveLength(1);
    expect(emPortugues("Confira em Análise › Bônus.")).toHaveLength(1);
    expect(emPortugues("Confira em Conexões › Proteção de envio.")).toHaveLength(1);
    expect(emPortugues("campo em Configurações → Organização.")).toHaveLength(1);
    // Seta antes do nome não desliga a conferência.
    expect(emPortugues("Abra o menu → Configurações → Organização.")).toHaveLength(1);
    // Com seta, todo nome nosso no meio é reprovado, sempre à vista ("Configurações →") ou não ("Notificações →"): duas sobras.
    expect(emPortugues("No celular: WhatsApp → Configurações → Notificações → Sons.")).toHaveLength(2);
    // Com "›", outro sistema que passa por tela nossa fora do "sempre à vista" é lido como nosso.
    expect(emPortugues("Na Clinicorp: Relatórios › Histórico › Pacientes.")).toHaveLength(1);
    expect(emPortugues("salve em Assistente › Conhecimento › Agentes.")).toHaveLength(1);
    expect(emEspanhol("ajústalo en Configuración › Embudos.")).toHaveLength(1);
    // O nome citado é o inteiro: "Histórico de alterações" não é a linha "Histórico", nem "Equipes" é "Equipe".
    expect(emPortugues("Confira em Análise › Histórico de alterações.")).toHaveLength(1);
    expect(emPortugues("abra Configurações › Equipes e papéis.")).toHaveLength(1);
    expect(emEspanhol("Revísalo en Análisis › Historial de cambios.")).toHaveLength(1);
    // Tela que existe, mas que a página de Configurações não mostra.
    expect(emPortugues("veja em Configurações › Plano e cobrança.")).toHaveLength(1);
    // A regra 4, nome por nome e nos dois idiomas.
    expect(emPortugues("Crie em Ajustes → Modelos.")).toHaveLength(1);
    expect(emPortugues("ajuste em CRM › Etapas do funil.")).toHaveLength(1);
    expect(emPortugues("reconecte em Canais › Conexões.")).toHaveLength(1);
    expect(emEspanhol("reconéctalo en Canales › Conexiones.")).toHaveLength(1);

    expect(emPortugues("publique depois em Assistente › Agentes.")).toEqual([]);
    expect(emPortugues("salve em Assistente › Conhecimento › Memória.")).toEqual([]);
    expect(emPortugues("Confira em Configurações › Conexões › Proteção de envio.")).toEqual([]);
    expect(emPortugues("veja em Análise › Assistente em números › Uso de IA, no cartão.")).toEqual([]);
    expect(emPortugues("de volta em Conversas › Mais › Ocultos.")).toEqual([]);
    expect(emPortugues("No celular: WhatsApp → Aparelhos conectados → Conectar um aparelho.")).toEqual([]);
    expect(emPortugues("Confira em Análise › Histórico › Histórico de alterações.")).toEqual([]);
    expect(emPortugues("escolha em Configurações › Conexão do Meta Ads › Conta de anúncios.")).toEqual([]);
    expect(emEspanhol("ajústalo en Configuración › Etapas del embudo.")).toEqual([]);
    expect(emEspanhol("En el panel de Meta, en WhatsApp › Configuración › Webhook, este token")).toEqual([]);
  });

  it("cada exceção de outro sistema ainda livra uma frase que seria reprovada", () => {
    const frases = Object.entries(DICIONARIO).flatMap(([pt, { es }]) => [pt, es ?? ""]);
    for (const trecho of DE_OUTRO_SISTEMA) {
      const livra = frases.some((f) => f.includes(trecho) && emPortugues(f).length + emEspanhol(f).length > 0);
      expect(livra, `"${trecho}" não livra mais frase nenhuma: tire da lista`).toBe(true);
    }
  });

  it("nenhuma frase do dicionário manda por um caminho que o menu não tem", () => {
    const sobras = Object.keys(DICIONARIO)
      .filter(nosso)
      .flatMap((frase) => emPortugues(frase));
    expect(sobras).toEqual([]);
  });

  it("nenhuma tradução em espanhol manda por um caminho que o menu não tem", () => {
    const sobras = Object.values(DICIONARIO)
      .map(({ es }) => es ?? "")
      .filter(nosso)
      .flatMap((frase) => emEspanhol(frase));
    expect(sobras).toEqual([]);
  });

  it("nenhuma frase fora do dicionário manda por um caminho que o menu não tem", () => {
    const linhas = linhasSemComentario(["app", "components", "lib", "hooks", "workers", "scripts"]);
    // Controle positivo: varredura que não leu nada também devolve zero sobras.
    expect(linhas.some((l) => l.onde.startsWith("lib/bonus/aviso.ts:"))).toBe(true);
    expect(linhas.some((l) => l.onde.startsWith("scripts/bootstrap-owner.ts:"))).toBe(true);
    const sobras = linhas
      .filter((l) => !/^(?:app\/design\/|lib\/i18n\/dicionario\.ts:)/.test(l.onde) && nosso(l.texto))
      .flatMap((l) => emPortugues(l.texto).map((sobra) => `${l.onde} ${sobra}`));
    expect(sobras).toEqual([]);
  });
});
