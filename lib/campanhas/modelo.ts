/**
 * A campanha que sai como MODELO APROVADO da Meta (migration 0454).
 *
 * ═══ Por que existe ═══
 *
 * No canal oficial, texto livre só chega a quem escreveu nas últimas 24h; fora
 * disso a plataforma recusa (131047). A campanha só mandava texto livre — pelo
 * número oficial, o disparo não chegava a ninguém.
 *
 * ═══ O que NÃO é novo ═══
 *
 * O envio é o mesmo `sendMessageHandler` com `type: "template"` do Inbox, do
 * follow-up e do agente: mesmo pré-voo da definição (`conferirDefinicao`), mesmo
 * gate pré-go-live, mesma porta de saída. A definição aprovada é lida pelas
 * MESMAS funções da tela de Conexões e do envio (`deriveTemplateContract`,
 * `slotKey`, `renderTemplateBody`), e as variáveis do contato são as MESMAS da
 * campanha de texto (`renderizar`: `{{primeiro_nome}}`, `{{nome}}`,
 * `{{saudacao}}`, com reserva `{{primeiro_nome|"cliente"}}`).
 *
 * ═══ Como os valores são guardados ═══
 *
 * Cada campo do modelo guarda um TEXTO no vocabulário da campanha — a variável
 * com a reserva, ou um texto fixo. Assim o texto que a tela mostra
 * (`message_body`, o modelo com os campos no lugar) e os valores que vão à Meta
 * saem do MESMO texto, resolvidos pelo MESMO renderizador para a MESMA pessoa: a
 * conversa nunca mostra um nome e a Meta entrega outro.
 *
 * ═══ Contato sem o dado ═══
 *
 * A Meta recusa campo vazio. Decisão: o campo de nome nasce com a reserva
 * "cliente" (a tela mostra e deixa trocar). Sem reserva, vale a regra da campanha
 * de texto: quem não tem o dado fica de fora, com `variavel_ausente` na lista —
 * nunca sai campo vazio nem `{{primeiro_nome}}` cru.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { slotKey } from "@/lib/channels/meta/build-components";
import { renderTemplateBody } from "@/lib/channels/meta/render-template";
import { isStatusSendable } from "@/lib/channels/meta/template-binding";
import { deriveTemplateContract, type TemplateContract } from "@/lib/channels/meta/template-contract";
import { RESERVA_DA_VARIAVEL } from "@/lib/texto/reserva-da-variavel";

import { renderizar, type ValoresDoDestinatario } from "./renderizador";

/** O modelo da campanha, com os valores AINDA no vocabulário dela. */
export interface ModeloDaCampanha {
  name: string;
  language: string;
  /** `slotKey` do campo → texto com variável da campanha ou texto fixo. */
  values: Record<string, string>;
}

/** A palavra que entra no lugar do nome de quem não tem nome no cadastro. A tela deixa trocar. */
export const RESERVA_PADRAO = "cliente";

const MIDIA = new Set(["image", "video", "document"]);
const TEXTO = new Set(["text", "url_suffix", "coupon_code"]);

/**
 * Por que este modelo não pode sair numa campanha, ou `null`.
 *
 * Mídia no cabeçalho exige um link público por envio (a Meta baixa o arquivo na
 * hora) — guardar e assinar isso por destinatário é outra peça. Carrossel, data
 * e moeda: o montador do payload ainda não os monta. Recusar aqui, com a frase,
 * é melhor que a campanha inteira falhar uma pessoa por vez.
 */
export function motivoDoModeloNaoSuportado(contrato: TemplateContract): string | null {
  if (contrato.slots.some((s) => MIDIA.has(s.expects))) {
    return "Modelo com imagem, vídeo ou documento ainda não é suportado na campanha.";
  }
  if (contrato.slots.some((s) => s.address.kind === "card" || !TEXTO.has(s.expects))) {
    return "Este tipo de modelo (carrossel, data ou valor) ainda não é suportado na campanha.";
  }
  return null;
}

// ─── O campo como a TELA o edita ────────────────────────────────────────────

/** De onde vem o valor de um campo do modelo. */
export type FonteDoCampo = "primeiro_nome" | "nome" | "saudacao" | "fixo";

export interface CampoDoModelo {
  fonte: FonteDoCampo;
  /** A reserva (nome/primeiro nome) ou o texto fixo. Ignorado na saudação. */
  texto: string;
}

const VARIAVEL_DO_CAMPO = new RegExp(
  String.raw`^\{\{\s*(primeiro_nome|nome|saudacao)\s*${RESERVA_DA_VARIAVEL}\}\}$`,
  "i",
);

/** O campo → o texto guardado. Reserva em branco = sem reserva (a pessoa sem o dado fica de fora). */
export function campoParaValor(campo: CampoDoModelo): string {
  const texto = campo.texto.trim();
  if (campo.fonte === "fixo") return texto;
  if (campo.fonte === "saudacao") return "{{saudacao}}";
  return texto === "" ? `{{${campo.fonte}}}` : `{{${campo.fonte}|"${texto}"}}`;
}

/** O texto guardado → o campo. O que não é uma variável sozinha é texto fixo. */
export function valorParaCampo(valor: string): CampoDoModelo {
  const m = VARIAVEL_DO_CAMPO.exec(valor.trim());
  if (!m) return { fonte: "fixo", texto: valor };
  return { fonte: (m[1] ?? "").toLowerCase() as FonteDoCampo, texto: m[2] ?? "" };
}

/** Como um campo nasce: o que se chama "nome" já vem com o primeiro nome e a reserva. */
export function campoPadrao(slot: { key: string; expects: string }): CampoDoModelo {
  return slot.expects === "text" && /nome|name/i.test(slot.key)
    ? { fonte: "primeiro_nome", texto: RESERVA_PADRAO }
    : { fonte: "fixo", texto: "" };
}

/** O que a reserva aceita (`RESERVA_DA_VARIAVEL`): sem aspas nem chaves, até 100 caracteres. */
export function limparReserva(texto: string): string {
  return texto.replace(/["“”{}]/g, "").slice(0, 100);
}

// ─── A conferência, nos dois lados ─────────────────────────────────────────

/** Nome inventado para conferir que o campo resolve. Nunca sai para ninguém. */
const NOME_DE_CONFERENCIA = "Ana Souza";

/** Limite da plataforma para a variável do cabeçalho de texto. */
export const LIMITE_DO_CABECALHO = 60;

/**
 * Todo campo do modelo tem valor, e todo valor é texto que a Meta aceita e a
 * campanha sabe resolver. Devolve só os campos do modelo (chave a mais cai).
 */
export function conferirValores(
  contrato: TemplateContract,
  valores: Record<string, string>,
): { ok: true; valores: Record<string, string> } | { ok: false; mensagem: string } {
  const limpos: Record<string, string> = {};
  for (const slot of contrato.slots) {
    const chave = slotKey(slot.address, slot.key);
    const valor = (valores[chave] ?? "").trim();
    if (valor === "") return { ok: false, mensagem: `Preencha o campo {{${slot.key}}} do modelo.` };
    // Regra da plataforma para parâmetro de texto (132018).
    if (/[\n\t]/.test(valor) || / {5,}/.test(valor)) {
      return { ok: false, mensagem: `O campo {{${slot.key}}} não pode ter quebra de linha nem espaços seguidos.` };
    }
    // Botão (sufixo de link, cupom) leva só texto fixo: o mesmo para todos.
    if (slot.expects !== "text" && valor.includes("{{")) {
      return { ok: false, mensagem: `O campo {{${slot.key}}} do botão aceita só texto fixo.` };
    }
    const r = renderizar(valor, { nome: NOME_DE_CONFERENCIA }, { agora: new Date(), fuso: "UTC" });
    if (slot.address.kind === "header" && Array.from(r.texto).length > LIMITE_DO_CABECALHO) {
      return { ok: false, mensagem: `O campo {{${slot.key}}} do cabeçalho passa de ${LIMITE_DO_CABECALHO} caracteres.` };
    }
    if (r.desconhecidas.length > 0 || r.texto.includes("{{")) {
      return {
        ok: false,
        mensagem: `O campo {{${slot.key}}} tem um texto que a campanha não sabe preencher. Use o nome do contato, a saudação ou um texto fixo.`,
      };
    }
    limpos[chave] = valor;
  }
  return { ok: true, valores: limpos };
}

/** O texto do modelo com o que vai em cada campo — o `message_body` da campanha. */
export function corpoDoModelo(
  definicao: { name: string; language: string; parameterFormat?: string; components: unknown },
  valores: Record<string, string>,
): string {
  return (
    renderTemplateBody(definicao.components, valores, {
      name: definicao.name,
      language: definicao.language,
      ...(definicao.parameterFormat !== undefined ? { parameterFormat: definicao.parameterFormat } : {}),
    }).trim() || definicao.name
  );
}

/** O `template_values` gravado (jsonb), só com o que é texto. */
export function valoresGravados(bruto: unknown): Record<string, string> {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  return Object.fromEntries(
    Object.entries(bruto as Record<string, unknown>).filter((par): par is [string, string] => typeof par[1] === "string"),
  );
}

// ─── O envio ────────────────────────────────────────────────────────────────

/**
 * Os valores de UMA pessoa. Campo cuja variável não teve valor (e não tinha
 * reserva) sai VAZIO, nunca com o `{{…}}` cru: o pré-voo do envio recusa o vazio
 * (`template_missing_values`) e a mensagem fica `failed` sem sair. A preparação
 * já deixa essa pessoa de fora — isto é o cinto.
 *
 * Espaços viram um só (regra 132018: sem quebra de linha, tab nem espaços
 * seguidos — o nome do cadastro pode ter). No cabeçalho, o valor é CORTADO em
 * 60 caracteres em vez de excluir a pessoa: só um nome enorme passa disso.
 */
export function valoresParaOContato(
  valores: Record<string, string>,
  contato: ValoresDoDestinatario,
  quando: { agora: Date; fuso: string },
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(valores).map(([chave, valor]) => {
      const r = renderizar(valor, contato, quando);
      if (r.faltando.length > 0) return [chave, ""];
      const limpo = r.texto.replace(/\s+/g, " ").trim();
      return [chave, chave.startsWith("header:") ? Array.from(limpo).slice(0, LIMITE_DO_CABECALHO).join("").trim() : limpo];
    }),
  );
}

type CampanhaComModelo = {
  template_name: string | null;
  template_language: string | null;
  template_values: unknown;
};

/**
 * O que vai ao `sendMessageHandler` além da conversa e da metadata: o texto
 * livre, ou o modelo com os valores DESTA pessoa. O `body` é sempre o texto que
 * a conversa mostra — o handler o exige, inclusive para modelo.
 *
 * Uma função para a rodada e para o envio de teste: o teste que passasse por
 * outro caminho provaria o outro caminho.
 */
export function conteudoDoEnvio(
  campanha: CampanhaComModelo,
  corpo: string,
  contato: ValoresDoDestinatario,
  quando: { agora: Date; fuso: string },
):
  | { type: "text"; body: string }
  | { type: "template"; body: string; template_name: string; template_language: string; template_values: Record<string, string> } {
  if (!campanha.template_name) return { type: "text", body: corpo };
  return {
    type: "template",
    body: corpo,
    template_name: campanha.template_name,
    template_language: campanha.template_language ?? "",
    template_values: valoresParaOContato(valoresGravados(campanha.template_values), contato, quando),
  };
}

// ─── A leitura da definição (servidor) ─────────────────────────────────────

/**
 * Confere o modelo contra o espelho DESTE número e devolve o texto da campanha.
 * Usada na criação, na edição e na preparação: um modelo que deixou de estar
 * aprovado é recusado antes de a lista ser montada, com a frase do porquê.
 *
 * O filtro por número é obrigatório: dois números têm modelos diferentes, e
 * conferir o do número errado aprovaria um envio que a plataforma recusa.
 */
export async function resolverModeloDaCampanha(
  admin: SupabaseClient,
  pedido: { organizationId: string; channelSessionId: string; modelo: ModeloDaCampanha },
): Promise<{ ok: true; corpo: string; valores: Record<string, string> } | { ok: false; mensagem: string }> {
  const { name, language } = pedido.modelo;
  const { data, error } = await admin
    .from("meta_templates")
    .select("status, components, parameter_format")
    .eq("organization_id", pedido.organizationId)
    .eq("channel_session_id", pedido.channelSessionId)
    .eq("name", name)
    .eq("language", language)
    .maybeSingle();
  if (error) return { ok: false, mensagem: "Não foi possível ler os modelos deste número. Tente de novo." };
  const linha = data as { status: string; components: unknown; parameter_format: string | null } | null;
  if (!linha) {
    return {
      ok: false,
      mensagem: `O modelo «${name}» (${language}) não está neste número. Sincronize os modelos em Configurações › Conexões › API Oficial (Meta) › Templates da Meta ou escolha outro.`,
    };
  }
  if (!isStatusSendable(linha.status)) {
    return { ok: false, mensagem: `O modelo «${name}» (${language}) está ${linha.status}: só modelo aprovado sai.` };
  }
  const definicao = {
    name,
    language,
    components: linha.components,
    ...(linha.parameter_format ? { parameterFormat: linha.parameter_format } : {}),
  };
  const contrato = deriveTemplateContract({
    name,
    language,
    components: linha.components as never,
    ...(linha.parameter_format ? { parameter_format: linha.parameter_format } : {}),
  });
  const naoSuportado = motivoDoModeloNaoSuportado(contrato);
  if (naoSuportado) return { ok: false, mensagem: naoSuportado };
  const conferido = conferirValores(contrato, pedido.modelo.values);
  if (!conferido.ok) return conferido;
  return { ok: true, corpo: corpoDoModelo(definicao, conferido.valores), valores: conferido.valores };
}
