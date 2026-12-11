import { describe, expect, it } from "vitest";

import { ROLE_RANK, type Role } from "@/lib/auth/types";
import { DICIONARIO } from "@/lib/i18n/dicionario";
import { FAMILIAS } from "@/lib/navigation/menu";
import { NAV_DESTINATIONS } from "@/lib/navigation/registry";

import { linhasSemComentario } from "./helpers/varrer-codigo";

/**
 * A FRASE QUE MANDA A UMA TELA RESTRITA DIZ QUEM PODE ABRI-LA.
 *
 * "Reconecte em Configurações › Conexões" aparecia na conversa, na Central de
 * avisos e na notificação do celular, lida por atendente, e Conexões só abre
 * para administrador: quem seguia o caminho caía em "Sem permissão". O texto
 * gravado (o corpo do aviso, o motivo da falha da mensagem) não sabe quem vai
 * ler, então a saída é a frase dizer quem pode: "Um administrador pode
 * reconectar em Configurações › Conexões."
 *
 * A regra, lida do catálogo (`minRole`): a linha que cita, depois de " › ", uma
 * tela que só gerente ou administrador abre traz na MESMA linha quem pode
 * ("um administrador", "quem administra"; para tela de gerente também
 * "gerente" ou "gestor"). Fica livre a linha de um arquivo que mora na pasta
 * de uma tela que já exige esse papel, e o que está em `JA_SERVE`, com motivo.
 *
 * O que este arquivo NÃO confere:
 *  - se o papel dito é o que FAZ a ação: a tela de Chaves de acesso à IA abre
 *    para gerente, mas gravar nela é de administrador. A cerca cobra o papel
 *    que abre; o de quem age foi conferido à mão, frase por frase;
 *  - a tela citada sem caminho ("reconecte em Conexões"), o botão e o link;
 *  - a frase partida em duas linhas do código: a que tem o caminho é a que
 *    precisa dizer quem pode;
 *  - quem lê cada arquivo de `lib/`, `components/`, `workers/` e `app/api/`:
 *    ali o leitor é tratado como qualquer pessoa, e a exceção é declarada;
 *  - arquivo de pasta de tela usado em outra tela;
 *  - o guia (`app/app/guia/`), que descreve o menu para quem estuda o sistema,
 *    a instalação e o painel de quem administra a instalação (`app/admin/`,
 *    `app/onboarding/` e as rotas deles), lidos por quem instalou;
 *  - o texto que o banco escreve (`supabase/`).
 */

const papelDaTela = new Map<string, Role>(NAV_DESTINATIONS.map((d) => [d.href, d.minRole ?? "viewer"]));
const maisAberto = (papeis: Role[]) => papeis.reduce((a, b) => (ROLE_RANK[b] < ROLE_RANK[a] ? b : a));

/** Nome que um caminho cita → papel mínimo de quem abre: a tela, a aba (nome curto) e a linha com abas (a aba mais aberta). */
const papelDoNome = new Map<string, Role>();
const anotar = (nome: string, papel: Role) => papelDoNome.set(nome, maisAberto([papel, papelDoNome.get(nome) ?? papel]));
for (const d of NAV_DESTINATIONS) anotar(d.label, d.minRole ?? "viewer");
for (const f of FAMILIAS) {
  anotar(f.label, maisAberto(f.hrefs.map((h) => papelDaTela.get(h)!)));
  for (const [href, rotulo] of Object.entries(f.rotulos ?? {})) anotar(rotulo, papelDaTela.get(href)!);
}
// O mais comprido primeiro: em " › Conexão do Meta Ads" o nome é o inteiro, não "Meta Ads".
const nomes = [...papelDoNome.keys()].sort((a, b) => b.length - a.length);

/** O papel mais alto entre as telas que o texto cita por caminho; `null` se todas abrem para qualquer pessoa. */
function papelQueOCaminhoPede(texto: string): Role | null {
  let pede: Role | null = null;
  for (const m of texto.matchAll(/ › /g)) {
    const resto = texto.slice(m.index + m[0].length);
    const nome = nomes.find((n) => resto.startsWith(n) && !/^[\p{L}\p{N}]/u.test(resto.slice(n.length)));
    const papel = nome ? papelDoNome.get(nome)! : "viewer";
    if (ROLE_RANK[papel] >= ROLE_RANK.manager && (!pede || ROLE_RANK[papel] > ROLE_RANK[pede])) pede = papel;
  }
  return pede;
}

/** Como a frase diz quem pode, em português e em espanhol. */
function dizQuemPode(texto: string, papel: Role): boolean {
  return (papel === "admin" ? /administrador|quem administra|quien administra/i : /administrador|quem administra|quien administra|gerente|gestor/i).test(texto);
}

/** Pasta de tela que abre para papel menor do que o catálogo diz (medido no guarda da página). */
const ABRE_PARA_TODOS = [
  // A lista de follow-ups abre em leitura para qualquer membro (app/app/ai/followups/page.tsx); só o editor ([id]) é de gerente.
  "app/app/ai/followups/_components/",
  "app/app/ai/followups/page.tsx",
];

/** O papel mínimo de quem chega ao arquivo: o da tela em cuja pasta ele mora; fora de pasta de tela, qualquer pessoa. */
function quemLe(arquivo: string): Role {
  if (!arquivo.startsWith("app/app/") || ABRE_PARA_TODOS.some((p) => arquivo.startsWith(p))) return "viewer";
  const rota = arquivo.slice("app".length);
  const tela = [...papelDaTela.keys()].filter((h) => rota.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  return tela ? papelDaTela.get(tela)! : "viewer";
}

/** Fora da cerca, com o motivo no cabeçalho. */
const FORA = /^(?:app\/design\/|app\/app\/guia\/|app\/admin\/|app\/onboarding\/|app\/actions\/onboarding\/|app\/api\/v1\/onboarding\/|lib\/i18n\/dicionario\.ts:)/;

/** Frase que cita tela restrita sem dizer quem pode, e serve assim a quem a lê. Cada uma com o motivo. */
const JA_SERVE: ReadonlyArray<{ arquivo: string; trechos: readonly string[]; porque: string }> = [
  {
    arquivo: "app/api/v1/ai/agents/[id]/versions/route.ts",
    trechos: ["Cadastre uma chave em Configurações › Chaves de acesso à IA"],
    porque: "resposta do POST, que só administrador chama (requireRole admin)",
  },
  {
    arquivo: "app/api/v1/ai/providers/route.ts",
    trechos: ["escolha um da lista em Configurações › Provedores"],
    porque: "resposta do PUT e do PATCH, que só administrador chama",
  },
  {
    arquivo: "app/api/v1/ai/runs/route.ts",
    trechos: ["Confira se ela ainda é válida em Configurações › Chaves de acesso à IA"],
    porque: "lida na tela de Execuções, de gerente, que abre a tela citada para conferir a chave",
  },
  {
    arquivo: "app/api/v1/channel-sessions/[id]/reconnect/route.ts",
    trechos: ["reconectar não o traz de volta", "reconecte ou pareie de novo na aba dela em Configurações › Conexões"],
    porque: "rota só de administrador",
  },
  {
    arquivo: "app/api/v1/channel-sessions/route.ts",
    trechos: ["Abra Configurações › Conexões para tentar novamente"],
    porque: "resposta do POST que cria a conexão, só de administrador",
  },
  {
    arquivo: "app/app/campaigns/settings/_client.tsx",
    trechos: ['t("Configurações › Conexões › Proteção de envio")'],
    porque: "é só o texto do link: a frase que leva a ele, na linha de cima, diz quem pode",
  },
  {
    arquivo: "app/app/painel-do-funil/_components/PainelDoFunilClient.tsx",
    trechos: ['? t("Confira em Configurações › Conexão do Meta Ads.")', '? t("Nenhuma conta de anúncios conectada. Conecte em Configurações › Conexão do Meta Ads.")'],
    porque: "ramo de `podeConectar` (administrador); o outro ramo diz \"Peça a quem administra a organização\"",
  },
  {
    arquivo: "components/ai/ChaveDeConhecimento.tsx",
    trechos: ['t("Configurações › Chaves de acesso à IA")'],
    porque: "o cartão só existe na tela de Materiais, de gerente, que abre a tela citada",
  },
  {
    arquivo: "components/connections/ConnectionsClient.tsx",
    trechos: ["Consulte os responsáveis em Configurações › Distribuição de atendimento."],
    porque: "tela de Conexões, de administrador",
  },
  {
    arquivo: "components/inbox/JanelaFechadaAviso.tsx",
    trechos: ['t("Configurações › Conexões › API Oficial (Meta) › Templates da Meta")', 't("Configurações › Conexões › Provedor parceiro › Modelos do parceiro")'],
    porque: "é só o caminho em negrito: a frase que leva a ele, logo acima, diz quem pode",
  },
  {
    arquivo: "lib/ai/embed.ts",
    trechos: ["Cadastre uma em Configurações › Chaves de acesso à IA, ou defina OPENAI_API_KEY"],
    porque: "erro tipado que quem chama troca pela própria frase (o indexador e a busca do agente); cru, só chega a uma integração, pela busca do MCP",
  },
  {
    arquivo: "lib/ai/embeddings/chave.ts",
    trechos: [
      "Usando a chave OpenAI cadastrada em Configurações › Chaves de acesso à IA.",
      "A chave escolhida em Configurações › Provedores para este ponto",
    ],
    porque: "descreve de onde vem a chave, sem mandar ninguém agir (cartão da chave, em Materiais e em Provedores)",
  },
  {
    arquivo: "lib/ai/inbox-destino.ts",
    trechos: ["Confira a conexão da plataforma em Configurações › Conversões."],
    porque: "a Central só mostra esta orientação a quem tem o papel do destino (`geral.papel`); os demais leem \"Peça a quem administra\"",
  },
  {
    arquivo: "lib/ai/runtime/agent.ts",
    trechos: ["cadastre em Configurações › Chaves de acesso à IA ou configure a chave desta instalação"],
    porque: "motivo técnico gravado em ai_agent_runs, que nenhuma tela mostra (Execuções lê llm_calls e mostra a frase de `runs/route.ts`)",
  },
  {
    arquivo: "lib/env.ts",
    trechos: ["cadastrou a chave em Configurações › Chaves de acesso à IA"],
    porque: "aviso de inicialização no log do servidor, lido por quem instala",
  },
  {
    arquivo: "lib/mcp/tools/catalogo/atendimento.ts",
    trechos: ["Configurações › Distribuição de atendimento, o dado entra na hora"],
    porque: "explicação da ferramenta na tela do agente, de gerente, que abre a tela citada",
  },
];

const livre = (l: { onde: string; texto: string }) =>
  JA_SERVE.some((e) => l.onde.startsWith(`${e.arquivo}:`) && e.trechos.some((trecho) => l.texto.includes(trecho)));

/** As linhas que citam tela que o leitor do arquivo não abre, com o papel que a tela pede. */
function linhasParaPapelMenor() {
  const linhas = linhasSemComentario(["app", "components", "lib", "hooks", "workers"]);
  return linhas.flatMap((l) => {
    if (FORA.test(l.onde)) return [];
    const papel = papelQueOCaminhoPede(l.texto);
    const arquivo = l.onde.slice(0, l.onde.lastIndexOf(":"));
    return papel && ROLE_RANK[papel] > ROLE_RANK[quemLe(arquivo)] ? [{ ...l, papel }] : [];
  });
}

describe("a frase que manda a uma tela restrita diz quem pode abri-la", () => {
  it("a conferência lê o papel da tela no catálogo e reconhece quem a frase nomeia", () => {
    expect(papelQueOCaminhoPede("Reconecte em Configurações › Conexões.")).toBe("admin");
    expect(papelQueOCaminhoPede("Confira em Configurações › Conexões › Proteção de envio.")).toBe("admin");
    // O nome citado é o inteiro: "Conexão do Meta Ads" (administrador) não é "Meta Ads" (gerente).
    expect(papelQueOCaminhoPede("Conecte em Configurações › Conexão do Meta Ads.")).toBe("admin");
    expect(papelQueOCaminhoPede("Veja em Análise › Desempenho › Meta Ads.")).toBe("manager");
    expect(papelQueOCaminhoPede("Publique em Assistente › Agentes.")).toBe("manager");
    expect(papelQueOCaminhoPede("Cadastre em Assistente › Conhecimento › Materiais.")).toBe("manager");
    // Duas telas na frase: vale a mais fechada.
    expect(papelQueOCaminhoPede("Veja Assistente › Agentes ou Configurações › Conexões.")).toBe("admin");
    // Tela que qualquer pessoa abre, e caminho que não é de tela nenhuma.
    expect(papelQueOCaminhoPede("Ligue em Configurações › Segurança.")).toBeNull();
    expect(papelQueOCaminhoPede("de volta em Conversas › Mais › Ocultos.")).toBeNull();

    expect(dizQuemPode("Um administrador pode reconectar em Configurações › Conexões.", "admin")).toBe(true);
    expect(dizQuemPode("Peça a quem administra a organização.", "admin")).toBe(true);
    expect(dizQuemPode("Un administrador puede reconectar en Configuración › Conexiones.", "admin")).toBe(true);
    expect(dizQuemPode("Pide a quien administra la organización.", "admin")).toBe(true);
    // Gerente não abre tela de administrador.
    expect(dizQuemPode("Um gerente pode reconectar em Configurações › Conexões.", "admin")).toBe(false);
    expect(dizQuemPode("Um gerente pode publicar em Assistente › Agentes.", "manager")).toBe(true);
    expect(dizQuemPode("Reconecte em Configurações › Conexões.", "admin")).toBe(false);

    expect(quemLe("app/app/ai/agents/[id]/_components/AgentForm.tsx")).toBe("manager");
    expect(quemLe("app/app/connections/page.tsx")).toBe("admin");
    expect(quemLe("app/app/ai/followups/_components/FlowsList.tsx")).toBe("viewer");
    expect(quemLe("lib/channels/frases-de-falha.ts")).toBe("viewer");
  });

  it("cada exceção ainda livra uma linha que seria reprovada", () => {
    const linhas = linhasParaPapelMenor().filter((l) => !dizQuemPode(l.texto, l.papel));
    for (const e of JA_SERVE) {
      for (const trecho of e.trechos) {
        const livra = linhas.some((l) => l.onde.startsWith(`${e.arquivo}:`) && l.texto.includes(trecho));
        expect(livra, `"${trecho}" (${e.arquivo}) não livra mais linha nenhuma: tire da lista`).toBe(true);
      }
    }
  });

  it("nenhuma frase manda quem não pode abrir a uma tela restrita sem dizer quem pode", () => {
    const linhas = linhasParaPapelMenor();
    // Controle positivo: varredura que não leu nada também devolve zero sobras.
    expect(linhas.some((l) => l.onde.startsWith("lib/channels/frases-de-falha.ts:"))).toBe(true);
    const sobras = linhas
      .filter((l) => !dizQuemPode(l.texto, l.papel) && !livre(l))
      .map((l) => `${l.onde} [${l.papel}] ${l.texto}`);
    expect(sobras).toEqual([]);
  });

  it("a tradução em espanhol também diz quem pode", () => {
    const sobras = Object.entries(DICIONARIO).flatMap(([pt, { es }]) => {
      const papel = papelQueOCaminhoPede(pt);
      return papel && es && dizQuemPode(pt, papel) && !dizQuemPode(es, papel) ? [`${pt} → ${es}`] : [];
    });
    expect(sobras).toEqual([]);
  });
});
