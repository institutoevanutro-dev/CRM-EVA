/**
 * lib/waha/ingest.ts — pipeline de ingestão WAHA compartilhado pelos dois route
 * handlers de webhook (`/waha` global e `/waha/[token]` per-tenant).
 *
 * Fonte única da verdade para: parse de identidade WhatsApp, resolução de
 * contato/conversa e persistência de mensagem. Resolução é ATÔMICA via RPC
 * (fn_upsert_wa_contact / fn_upsert_wa_conversation) — o padrão check-then-act
 * antigo criava um contato/conversa novo a cada mensagem porque o WAHA NOWEB
 * emite `message` E `message.any` para a mesma mensagem (corrida). Ver migration
 * 0027 para o modelo de identidade canônica.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { lancarFalhaDeIngestao } from "@/lib/waha/falha-transitoria";

import type { SupabaseClient } from "@supabase/supabase-js";

import { audit } from "@/lib/audit";
import { ehNumeroDeAvisoDaEquipe } from "@/lib/avisos-ao-responsavel/numero-da-equipe";
import { numeroNoPareamentoInicial, sincronizarSaudeDaConexao } from "@/lib/channels/health";
import { marcarConversaComMensagem } from "@/lib/channels/marcar-conversa";
import { aplicarEfeitosPosEntrada } from "@/lib/channels/pos-entrada";
import { garantirLeadDaConversa } from "@/lib/leads/nascimento-do-lead";
import {
  MOTIVO_COMANDO_OFF,
  pausarIaDuravelmente,
  pausarIaPorAtendimentoManual,
} from "@/lib/escalacao/atendimento-manual";
import { agenteAceitaComandoDeCelular, lerComandoDeControle } from "@/lib/escalacao/comando-de-canal";
import { devolverAtendimentoAoAgente } from "@/lib/escalacao/retomada";
import { getWahaClient } from "@/lib/waha/client";
import { MARCA_DE_ECO_NOSSO } from "@/lib/escalacao/fala-da-equipe";
import { acelerarPipelineDeEventos } from "@/lib/dev/kick-local-pipeline";
import { canonicalPhoneBR } from "@/lib/channels/phone-variants";
import { estamparAtribuicaoDoContato } from "@/lib/leads/atribuicao-de-anuncio";
import { aplicarCodigoDeCliqueGoogle } from "@/lib/leads/codigo-de-clique-google";
import { extrairAtribuicaoWaha } from "@/lib/waha/atribuicao-de-anuncio";
import { semAssinatura } from "@/lib/messaging/assinatura";
import type { createAdminClient } from "@/lib/supabase/admin";
import { ackToStatus } from "@/lib/types/messaging";
import { fraseDaFalhaDeCanal } from "@/lib/channels/frases-de-falha";
import type { WahaEnvelope, WahaPayload } from "@/lib/waha/envelope";
import { bareWaMessageId, chatIdFromWaMessageId, wahaEchoExternalIds } from "@/lib/waha/message-id";
import { logger } from "@/lib/logger";
import { previaDaMensagem } from "@/lib/messaging/previa-da-mensagem";
import { nomeDeArquivoLimpo } from "@/lib/messaging/media/nome-de-arquivo";

export type Admin = ReturnType<typeof createAdminClient>;

/**
 * A pausa da IA quando uma pessoa responde pelo celular vive em
 * `lib/escalacao/atendimento-manual.ts` (`pausarIaPorAtendimentoManual`), e não
 * mais aqui. Era `silenciarBotPorRetomadaHumana`, exclusiva deste arquivo e do
 * WhatsApp; o gesto é o mesmo em qualquer canal (o Zernio tem o mesmo caminho de
 * saída-por-fora-do-CRM), e duas encarnações da mesma regra divergiriam na
 * primeira vez que alguém mexesse numa só. O helper unificado mantém o que esta
 * função garantia — prazo que expira sozinho, renovado a cada fala humana, e
 * silêncio maior NUNCA encurtado — e acrescenta o rastro de handoff.
 */

/**
 * Quanto tempo um envio nosso pode ficar "em voo" antes de o eco deixar de ser
 * explicável por ele.
 *
 * 60s é folgado de propósito: o custo de errar para o lado permissivo é uma
 * digitação real do celular não silenciar a IA por um minuto; o custo de errar
 * para o outro lado é a IA muda por três horas. Os dois erros não são simétricos.
 */
const JANELA_DO_ECO_MS = 60_000;

/**
 * Os estados em que uma linha NOSSA já saiu (ou está saindo) para o canal, e
 * portanto o eco dela pode estar voltando.
 *
 * `sent` SEM `external_id` não é estado impossível: é o desfecho escrito de
 * propósito quando o eco vence o `unique (organization_id, external_id)`, em
 * `app/api/v1/messages/_handler.ts` ("fica `sent` sem o id") e no redrive do
 * `session-reconciler.ts` (`stampExternalIdAfterEcho` blindado). Exigir só
 * `queued|sending` fazia a reentrega desse eco ser lida como pessoa no celular:
 * IA pausada, linha duplicada e lead nascido pelo celular (#3138 do original).
 * `delivered`/`read` cobrem o ack que chega logo depois do carimbo (#3165).
 *
 * `failed` fica FORA: ali nada foi ao canal, não existe eco que explique a
 * mensagem.
 */
const STATUS_DE_ENVIO_NOSSO = ["queued", "sending", "sent", "delivered", "read"];

/**
 * A mensagem `fromMe` que chegou é o eco de um envio que ESTE CRM acabou de
 * fazer — e não alguém digitando no celular?
 *
 * A prova exigida é forte: uma linha nossa na MESMA conversa, dentro da janela,
 * e UMA destas duas marcas:
 *
 *   - já com `external_id` igual a um dos ids que o CANAL entregou nesta
 *     mensagem: o carimbo do envio caiu DURANTE a ingestão, depois da
 *     re-checagem pós-insert e antes desta decisão (#3165 do original). O id do
 *     canal não se repete entre mensagens, então o corpo nem é comparado;
 *   - ainda SEM `external_id`, num dos estados em que a linha saiu
 *     (`STATUS_DE_ENVIO_NOSSO`, `sent` inclusive: #3138 do original), com o
 *     MESMO corpo.
 *
 * Qualquer uma dessas faltando, a resposta é "não sei" — e "não sei" silencia,
 * porque é o desfecho seguro do lado do atendente humano (#371).
 *
 * ⚠️ O que fecha a janela do carimbo é a LEITURA ÚNICA: o id e o texto saem da
 * MESMA linha do MESMO instante. Duas consultas em sequência (o id numa, o texto
 * na outra) só encolhem a janela: o carimbo que cai entre elas pausa a IA de novo.
 * Catraca: `lib/waha/ingest-eco-carimbado-no-meio.test.ts`.
 *
 * Mídia não tem corpo comparável (o eco traz `media_url`, não texto): ali a
 * prova cai para "existe envio nosso em voo do mesmo tipo na janela", que é mais
 * permissivo e assumidamente mais fraco.
 */
async function ehEcoDeEnvioNosso(
  admin: Admin,
  organizationId: string,
  conversationId: string,
  p: WahaPayload,
  /** As formas do id desta mensagem no banco (composto e cauda): as mesmas da re-checagem pós-insert. */
  idsDaMensagem: string[],
): Promise<boolean> {
  const desde = new Date(Date.now() - JANELA_DO_ECO_MS).toISOString();
  const { data, error } = await admin
    .from("messages")
    .select("id, body, type, external_id")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .eq("direction", "outbound")
    // `sent_via` separa o que NASCEU aqui do que veio do celular: a linha do
    // celular é gravada como `external_device` e nunca pode servir de álibi.
    .in("sent_via", ["ai", "user"])
    // ⚠️ O `external_id` NÃO é filtro aqui, de propósito (#3165): as duas marcas
    // da prova são decididas sobre a MESMA linha desta leitura, no laço abaixo.
    .in("status", STATUS_DE_ENVIO_NOSSO)
    // `updated_at`, e não `created_at`: o reenvio (`POST /messages/{id}/retry`)
    // põe na fila uma linha criada há muito tempo, e o eco dele tem de casar do
    // mesmo jeito. Para o envio novo dá no mesmo (`updated_at` nasce igual a
    // `created_at` e só cresce), então a janela só fica mais larga, nunca mais
    // estreita. (Porte do DeskcommCRM #3192; o original junta os dois assim.)
    .gte("updated_at", desde)
    .limit(20);

  if (error) {
    // Falha de leitura não pode virar "é eco": na dúvida, silencia — o
    // desfecho seguro é o do atendente humano.
    console.error("[waha.ingest] checagem de eco falhou", error.message);
    return false;
  }

  const corpo = (p.body ?? "").trim();
  for (const linha of data ?? []) {
    const l = linha as { body: string | null; type?: string | null; external_id?: string | null };
    // MARCA do carimbo: o id do canal que acabou de chegar já está NESTA linha.
    if (l.external_id != null && idsDaMensagem.includes(l.external_id)) return true;
    // Linha com id de OUTRO envio nosso na mesma janela não explica este eco.
    if (l.external_id != null) continue;
    if (p.type && p.type !== "chat") {
      // Mídia: sem corpo para comparar, a existência do envio em voo é a prova
      // possível. Mais fraco, e escrito para ninguém supor o contrário.
      if ((l.type ?? "chat") !== "chat") return true;
      continue;
    }
    // Com a assinatura do emissor ligada, o eco traz `*Nome*\ntexto` e a linha
    // guarda `texto`: sem tirar a linha do nome, o eco do próprio envio assinado
    // seria lido como digitação no celular e calaria a IA (PR #2079 do original).
    const gravado = (l.body ?? "").trim();
    if (corpo.length > 0 && (gravado === corpo || gravado === semAssinatura(corpo).trim())) return true;
  }
  return false;
}

interface Session {
  id: string;
  organization_id: string;
  /**
   * Nome da sessão no WAHA. Só usado para chamar o transporte de volta (revogar
   * o comando `#on`/`#off`). Opcional: há chamadas sintéticas sem a linha de
   * `channel_sessions` inteira.
   */
  waha_session_name?: string | null;
}

/**
 * O formato do fio mora em `lib/waha/envelope.ts`, onde é um schema Zod — e o
 * tipo NASCE dele (`z.infer`). Re-exportado aqui porque este módulo era o dono
 * do tipo e quem já o importava não precisa saber que ele mudou de casa.
 */
export type { WahaEnvelope, WahaPayload } from "@/lib/waha/envelope";

export type ChatIdentity =
  | { kind: "phone"; phone: string; lid: null }
  | { kind: "lid"; phone: null; lid: string } // lid = somente dígitos
  | { kind: "group"; phone: null; lid: null }
  | { kind: "unknown"; phone: null; lid: null };

/**
 * Corta o chatId no `@` do sufixo — o que `replace(/@.*$/, "")` fazia aqui, sem
 * o custo quadrático que fez o CodeQL apontar as duas linhas (js/polynomial-redos,
 * alertas #6 e #7).
 *
 * ⚠️ NÃO troque por `indexOf("@")` nem por `lastIndexOf("@")`: nenhum dos dois é
 * equivalente. `.` não casa terminador de linha e `$` (sem /m) só casa no fim da
 * string, então o `@` que a regex achava é o PRIMEIRO **depois do ÚLTIMO
 * terminador de linha**. Em `"@@@\n@lid"` a regex devolvia `"@@@\n"`; `indexOf`
 * devolveria `""` e `lastIndexOf`, `"@@@\n@"`. Medido por varredura exaustiva
 * (37.449 strings, alfabeto `{@ a \n \r LS PS + espaço}`): esta formulação diverge
 * em 0; `indexOf` em 11.760; `lastIndexOf` em 11.798.
 *
 * Os quatro terminadores são exatamente os que `.` não casa (`\n \r U+2028 U+2029`
 * — NEL, TAB e NBSP casam, então não entram). Escritos como escape de propósito:
 * a versão com o caractere cru é indistinguível a olho da versão corrompida por
 * um copy-paste, e `tsc`/`eslint` dão verde nas duas — só a semântica muda
 * (4.582 divergências em 37.449).
 *
 * Por que era caro: o motor reinicia a tentativa a partir de CADA `@`, e quando há
 * um terminador de linha no meio todas falham — O(n²). O `endsWith("@lid")` acima
 * NÃO protege: `"@".repeat(n) + "\n@lid"` passa por ele. Medido nesta função,
 * `String.replace` sendo síncrono (trava o event loop do processo inteiro, todos
 * os tenants): 64 KB de `from` custam ~2,9 s; 256 KB, ~48 s. A entrada é externa —
 * `payload.from` vem do corpo do webhook, e `WAHA_WEBHOOK_REQUIRE_SIGNATURE` é
 * `false` por padrão. Esta varredura é linear: 1 MB em 0,7 ms.
 *
 * O que MUDOU desde que isto foi escrito: o corpo chegava por
 * `JSON.parse(rawBody) as WahaEnvelope` — cast, sem validação —, então `from`
 * podia nem ser string e o `.endsWith` acima lançava. Hoje o contrato é um
 * schema (`lib/waha/envelope.ts`) e a rota recusa antes de chegar aqui. O
 * TAMANHO continua livre, que é por isso que esta função segue linear.
 */
function semSufixoDeChat(chatId: string): string {
  const aposQuebra =
    Math.max(
      chatId.lastIndexOf("\n"),
      chatId.lastIndexOf("\r"),
      chatId.lastIndexOf("\u2028"),
      chatId.lastIndexOf("\u2029"),
    ) + 1;
  const arroba = chatId.indexOf("@", aposQuebra);
  return arroba === -1 ? chatId : chatId.slice(0, arroba);
}

/**
 * Resolve um chatId WAHA em identidade canônica:
 *  - `{number}@c.us` | `@s.whatsapp.net` -> phone E.164 ("+55...")
 *  - `{lid}@lid` -> lid (somente dígitos; número protegido pelo WhatsApp)
 *  - `@g.us` -> group (skip binding CRM — descarte ESPERADO, por doutrina)
 *  - qualquer outra coisa -> unknown (descarte que DEIXA RASTRO)
 *
 * A quarta variante existe porque este `return` final classificava tudo o que
 * não reconhecia como "grupo", e o ingest descarta grupo: "não sei ler isto"
 * virava "descarta calado" — a mesma família do defeito que sumia com a mensagem
 * digitada no celular (PR #108), inclusive o mesmo sintoma de webhook devolvendo
 * 200 sem erro. `@newsletter` e `@broadcast` já existem em produção e caíam
 * aqui; o próximo formato do WhatsApp reproduziria o caso inteiro.
 *
 * Grupo e desconhecido têm o MESMO desfecho (não viram contato) e naturezas
 * opostas: um é decisão de produto, o outro é buraco de conhecimento. Só o
 * segundo é anomalia, então só ele emite evento.
 */

export function parseChatId(chatId: string): ChatIdentity {
  if (chatId.endsWith("@g.us")) return { kind: "group", phone: null, lid: null };
  if (chatId.endsWith("@lid")) {
    return { kind: "lid", phone: null, lid: semSufixoDeChat(chatId) };
  }
  if (chatId.endsWith("@c.us") || chatId.endsWith("@s.whatsapp.net")) {
    // `replace(/^\+/, "")` fica: é ancorado em `^`, casa 1 caractere, O(1) — não é
    // o que o CodeQL apontou.
    const digits = semSufixoDeChat(chatId).replace(/^\+/, "");
    return { kind: "phone", phone: "+" + digits, lid: null };
  }
  return { kind: "unknown", phone: null, lid: null };
}

/** Só estes dois viram contato no CRM — ver a guarda de `upsertContact`. */
function ehEnderecavel(parsed: ChatIdentity): boolean {
  return parsed.kind === "phone" || parsed.kind === "lid";
}

/**
 * O SUFIXO responde "que formato é este?"; o resto identifica uma pessoa.
 *
 * Registro operacional não é cópia de dado de contato — mesma linha de
 * `markConversation`, que deliberadamente não copia o texto da mensagem. Sem
 * isso, o log de diagnóstico vira depósito de número de telefone.
 */
function sufixoDeChatId(chatId: string): string {
  const at = chatId.lastIndexOf("@");
  if (at !== -1) return chatId.slice(at);
  return chatId === "" ? "(vazio)" : "(sem @)";
}

/**
 * Um chatId que não sabemos endereçar é ANOMALIA — tem que ser contável.
 *
 * `select count(*) from event_log where event_type = 'whatsapp.chat_id_not_recognized'`
 * responde "o WhatsApp mudou de formato e estamos perdendo mensagem?", que antes
 * não tinha como ser respondido: o descarte não deixava nada para trás.
 */
async function avisarChatNaoReconhecido(
  admin: Admin,
  organizationId: string,
  sessionId: string,
  chatId: string,
  direction: "inbound" | "outbound",
): Promise<void> {
  const { error } = await admin.rpc("emit_event" as never, {
    p_event_type: "whatsapp.chat_id_not_recognized",
    p_entity_kind: "channel_session",
    p_entity_id: sessionId,
    p_payload: { sufixo: sufixoDeChatId(chatId), direction },
    p_metadata: { severity: "warn" },
    p_organization_id: organizationId,
  } as never);
  if (error) {
    console.error("[waha.ingest] o aviso de chat não reconhecido também falhou", error.message);
  }
}


export function verifyHmacSha512(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader) return false;
  const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");
  const got = signatureHeader.replace(/^sha512=/i, "").trim();
  if (got.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(got, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

/**
 * Prévia da conversa (`conversations.last_message_preview`), gravada pelos dois
 * ramos da ingestão.
 * Portado do projeto original (DeskcommCRM PR 2765 de @webtecnica, issue 2742 lá).
 *
 * ⚠️ O corpo NÃO é só `p.body`: o payload NOWEB de um cartão de contato vem sem
 * `body` e o vCard mora em `_data.message.contactMessage.vcard`. Antes, essa
 * função caía em `[contact]` e a lista da Inbox mostrava o literal no lugar do
 * nome do contato compartilhado. `bodyOf` é o MESMO caminho que grava o `body`
 * da mensagem; `previaDaMensagem` lê o `FN:` do cartão (`parseVcard`) e devolve
 * `Contato: <nome>`.
 */
export function previewFromMessage(p: WahaPayload): string {
  return previaDaMensagem(bodyOf(p), resolveMessageType(p));
}

/** URL da mídia: WAHA novo (payload.media.url) com fallback legado (payload.mediaUrl). */
export function mediaUrlOf(p: WahaPayload): string | null {
  return p.mediaUrl ?? p.media?.url ?? null;
}

/** MIME da mídia: idem (payload.media.mimetype é o campo do NOWEB atual). */
export function mediaMimeOf(p: WahaPayload): string | null {
  return p.mimetype ?? p.media?.mimetype ?? null;
}

/**
 * Nome original do arquivo (`payload.media.filename`), que vira
 * `metadata.media_filename` e é o que o cartão de documento do Inbox mostra.
 * Sem nome de verdade devolve null, e a chave não nasce vazia.
 */
export function mediaFilenameOf(p: WahaPayload): string | null {
  return nomeDeArquivoLimpo(p.media?.filename);
}

/**
 * `payload.timestamp` em ISO-8601, robusto à UNIDADE. O WAHA manda segundos
 * (epoch s), mas um proxy/integrador pode mandar milissegundos ou
 * nanossegundos — e `new Date(ns * 1000).toISOString()` LANÇA `RangeError:
 * Invalid time value`, derrubando o webhook inteiro e perdendo a mensagem.
 * A unidade é inferida pela ordem de grandeza; valor ausente/inválido cai no
 * `agora`. Nunca lança. (Porte do DeskcommCRM 85bacc79d.)
 *
 * Data mais de um dia à frente do `agora` também cai no `agora`: não existe
 * mensagem do futuro, e uma data dessas ou é recusada pelo Postgres (o ano
 * 58684 sai como `+058684-…`, e a mensagem se perde) ou prende a conversa no
 * topo da lista para sempre — a lista ordena por data, decrescente.
 */
export function dataDoTimestamp(timestamp: number | null | undefined, agora: string): string {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp <= 0) {
    return agora;
  }
  // Segundos (~1.7e9) ×1000; ms (~1.7e12) direto; µs (~1.7e15) ÷1e3; ns
  // (~1.7e18) ÷1e6. Faixas separadas por ordem de grandeza.
  const ms =
    timestamp >= 1e17 ? timestamp / 1e6
    : timestamp >= 1e14 ? timestamp / 1e3
    : timestamp >= 1e11 ? timestamp
    : timestamp * 1000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime()) || d.getTime() > Date.parse(agora) + 86_400_000) return agora;
  return d.toISOString();
}

/**
 * Mapeia o `type` cru do WAHA NOWEB para o vocabulário de messages.type do CRM
 * (check constraint messages_type_check). WAHA usa `chat` p/ texto, `ptt` p/
 * áudio de voz, `vcard` p/ contato, etc. Sem esse mapa o INSERT viola a
 * constraint e a mensagem some. O type cru fica em metadata.raw_type.
 */
const WA_TYPE_MAP: Record<string, string> = {
  chat: "text",
  text: "text",
  ptt: "audio",
  audio: "audio",
  image: "image",
  video: "video",
  document: "document",
  sticker: "sticker",
  location: "location",
  vcard: "contact",
  contact: "contact",
  multi_vcard: "contact",
  reaction: "reaction",
};

function mapWahaMessageType(raw: string | undefined): string {
  if (!raw) return "text";
  // Fallback "text": só chegamos ao insert com body/mídia presente (guarda acima),
  // então tratar tipo desconhecido como texto não perde a mensagem.
  return WA_TYPE_MAP[raw.toLowerCase()] ?? "text";
}

/**
 * NOWEB (WAHA 2026.x) não envia `type` no payload — o tipo real está nas
 * chaves de `_data.message` (imageMessage, stickerMessage, …). Ordem de
 * resolução: `type` explícito → chave do message → prefixo do MIME → text.
 */
const NOWEB_MESSAGE_KEY_TYPE: Record<string, string> = {
  stickerMessage: "sticker",
  imageMessage: "image",
  videoMessage: "video",
  ptvMessage: "video", // video note (bolinha)
  audioMessage: "audio",
  documentMessage: "document",
  documentWithCaptionMessage: "document",
  contactMessage: "contact",
};

export function resolveMessageType(p: WahaPayload): string {
  if (p.type) return mapWahaMessageType(p.type);
  const msg = p._data?.message;
  if (msg && typeof msg === "object") {
    for (const [key, mapped] of Object.entries(NOWEB_MESSAGE_KEY_TYPE)) {
      if (key in msg) return mapped;
    }
  }
  const mime = mediaMimeOf(p);
  if (mime) {
    if (mime === "image/webp") return "sticker";
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("video/")) return "video";
    if (mime.startsWith("audio/")) return "audio";
    return "document";
  }
  return "text";
}

function notifyNameOf(p: WahaPayload): string | null {
  return p._data?.notifyName ?? p._data?.pushName ?? null;
}

/** Corpo textual: WAHA nem sempre preenche `body` em cartões de contato NOWEB. */
function bodyOf(p: WahaPayload): string | null {
  if (p.body) return p.body;
  const msg = p._data?.message;
  if (!msg || typeof msg !== "object") return null;
  // `_data.message` é `unknown` no schema Zod (`lib/waha/envelope.ts`), de
  // propósito: a forma NOWEB varia por tipo de mensagem e exigi-la aqui só
  // criaria uma porta nova de descartar a mensagem inteira. O estreitamento é
  // explícito, no mesmo estilo do `cm as {…}` logo abaixo.
  const cm = (msg as { contactMessage?: unknown }).contactMessage;
  if (cm && typeof cm === "object") {
    const o = cm as { vcard?: string; displayName?: string };
    if (o.vcard) return o.vcard;
    if (o.displayName) return o.displayName;
  }
  return null;
}

/**
 * O telefone REAL de quem escreveu, quando o chat chega como `@lid`.
 *
 * `from` vem opaco (`70192801575156@lid`), mas `_data.key.remoteJidAlt` traz
 * `558183647258@s.whatsapp.net`. Em grupo, o equivalente é `participantAlt`.
 *
 * Devolve E.164 (`+55…`) ou null. **Só aceita o que parece telefone**: o campo é
 * de fora, e um valor estranho aqui viraria `phone_number` — que é chave de
 * reencontro de contato e endereço de envio. Na dúvida, nulo: contato sem
 * telefone é incômodo, contato com telefone ERRADO manda mensagem para
 * estranho.
 */
export function telefoneAlternativoDe(p: WahaPayload): string | null {
  const bruto = p._data?.key?.remoteJidAlt ?? p._data?.key?.participantAlt ?? null;
  if (!bruto) return null;
  // ⚠️ `endsWith`/`indexOf` e NÃO regex — este valor vem de FORA (é campo de
  // webhook) e a versão com `/@(s\.whatsapp\.net|c\.us)$/` foi apontada pelo
  // CodeQL como ReDoS de severidade alta: o motor tenta casar a partir de CADA
  // `@` da string, então um payload com milhares deles faz o tempo explodir e
  // trava o processo que ingere as mensagens de todo mundo.
  //
  // Comparação de sufixo literal é linear e diz exatamente a mesma coisa. Um
  // teto de tamanho vem antes, porque nem trabalho linear sobre entrada
  // arbitrária é de graça.
  //
  // Só sufixos de NÚMERO: `@lid` significaria que o campo repetiu a identidade
  // opaca, e `@g.us` é grupo — nenhum dos dois é telefone de pessoa.
  if (bruto.length > 128) return null;
  if (!bruto.endsWith("@s.whatsapp.net") && !bruto.endsWith("@c.us")) return null;
  const semSufixo = bruto.slice(0, bruto.indexOf("@"));
  let digitos = "";
  for (const ch of semSufixo) {
    if (ch >= "0" && ch <= "9") digitos += ch;
  }
  // Faixa E.164: 8 a 15 dígitos. Fora disso não é número discável, e o CHECK
  // `contacts_phone_e164_format` recusaria — falhar aqui é melhor que abortar a
  // ingestão inteira da mensagem lá na frente.
  if (digitos.length < 8 || digitos.length > 15) return null;
  return `+${digitos}`;
}

/**
 * Upsert atômico de contato pela identidade canônica. Retorna null se a
 * identidade for de grupo ou a RPC falhar.
 */
async function upsertContact(
  admin: Admin,
  orgId: string,
  parsed: ChatIdentity,
  chatId: string,
  notifyName: string | null,
  telefoneAlt: string | null = null,
): Promise<string | null> {
  // ALLOWLIST, não denylist — e a diferença aqui não é estilo.
  //
  // `fn_upsert_wa_contact` NÃO valida `p_kind`, e `contacts.wa_identity` é coluna
  // GERADA que só produz `phone:`/`lid:`; qualquer outro kind a deixa NULL. Como
  // o `on conflict` da RPC é `(organization_id, wa_identity) where wa_identity is
  // not null`, uma linha NULL nunca conflita — nasceria UM CONTATO NOVO A CADA
  // WEBHOOK, que é exatamente o anti-pattern que a migration 0027 veio matar.
  //
  // Com `kind === "group"` (a forma antiga), acrescentar uma variante à união
  // abria esse buraco em silêncio: o TS não reclama de um `===` que deixou de
  // cobrir todos os casos. Perguntar quem PODE passar falha fechado sozinho.
  //
  // ⚠️ SEGUNDA CAMADA, SEM COBERTURA POSSÍVEL — e isto está escrito porque medi:
  // trocar esta linha de volta pela denylist deixa a suíte inteira VERDE (35/35,
  // typecheck 0). Os dois chamadores já barram o não-endereçável antes de chegar
  // aqui, então nenhum teste consegue alcançá-la; é defesa em profundidade na
  // fronteira com uma RPC que não valida nada. Quem mexer aqui não vai ser
  // avisado por teste nenhum — só por este comentário.
  if (!ehEnderecavel(parsed)) return null;
  const { data, error } = await admin.rpc("fn_upsert_wa_contact" as never, {
    p_org: orgId,
    p_kind: parsed.kind,
    // O telefone vem de dois lugares e é UM parâmetro: do próprio chatId quando
    // ele já é um número, ou de `_data.key.remoteJidAlt` quando o chat é `@lid`.
    // Resolver aqui, e não no SQL, foi o que permitiu manter a assinatura da
    // função (e portanto os grants e os invariantes de hardening) intacta.
    p_phone: parsed.kind === "phone"
      ? canonicalPhoneBR(parsed.phone)
      : telefoneAlt
        ? canonicalPhoneBR(telefoneAlt)
        : null,
    p_lid: parsed.kind === "lid" ? parsed.lid : null,
    p_chat_id: chatId,
    p_notify: notifyName,
  } as never);
  if (error) {
    lancarFalhaDeIngestao("fn_upsert_wa_contact", error);
  }
  return (data as string) ?? null;
}

async function upsertConversation(
  admin: Admin,
  orgId: string,
  contactId: string,
  sessionId: string,
): Promise<string | null> {
  const { data, error } = await admin.rpc("fn_upsert_wa_conversation" as never, {
    p_org: orgId,
    p_contact: contactId,
    p_session: sessionId,
  } as never);
  if (error) {
    lancarFalhaDeIngestao("fn_upsert_wa_conversation", error);
  }
  return (data as string) ?? null;
}

/**
 * Carimba a conversa com a mensagem que acabou de entrar.
 *
 * ⚠️ FALHA BAIXO, MAS CONTA — e a diferença entre as duas coisas é o motivo
 * desta função existir com corpo próprio. A mensagem JÁ foi inserida quando
 * chegamos aqui; bloquear a ingestão porque o carimbo falhou deixaria o
 * histórico refém de uma coluna derivada. Então não se bloqueia.
 *
 * Mas `console.error` sozinho não é "falhar baixo": ele **não bloqueia e também
 * não conta** (anti-pattern nº 14 do CLAUDE.md, e a mesma doutrina já escrita em
 * `lib/leads/activity-write-failure.ts`). Log de servidor sem destino não vira
 * alerta de ninguém — e o efeito prático é que "a RPC falha às vezes" nunca sai
 * de OPINIÃO para NÚMERO. Em 25/07 isso custou caro: a suspeita de que esta
 * chamada falhava foi levada a sério por horas, e não havia como medi-la porque
 * cada falha tinha sumido no log de um processo que já não existia.
 *
 * O evento é o que torna a pergunta respondível: `select count(*) from event_log
 * where event_type = 'whatsapp.conversation_mark_failed'`.
 *
 * ⚠️ O CORPO MUDOU DE CASA, e o motivo está em `lib/channels/marcar-conversa.ts`:
 * Meta e Zernio chamavam a mesma RPC e tratavam a falha pior — a Meta ignorava
 * o retorno inteiro. Esta função continua existindo com a assinatura que os dois
 * chamadores daqui usam; quem decide o que fazer com a falha é uma só.
 */
async function markConversation(
  admin: Admin,
  organizationId: string,
  convId: string,
  direction: "inbound" | "outbound",
  preview: string,
  at: string,
): Promise<void> {
  await marcarConversaComMensagem(admin as unknown as SupabaseClient, {
    organizationId,
    conversationId: convId,
    direction,
    preview,
    at,
    canal: "waha",
  });
}

/**
 * Mensagem recebida (fromMe=false). Contato = remetente (`from`).
 */
async function mensagemIngeridaPorExternalId(
  admin: Admin,
  orgId: string,
  externalId: string,
): Promise<{ id: string; contact_id: string; body: string | null } | null> {
  const { data, error } = await admin
    .from("messages")
    .select("id, contact_id, body")
    .eq("organization_id", orgId)
    .eq("external_id", externalId)
    .eq("direction", "inbound")
    .maybeSingle();
  if (error) {
    logger.warn("waha.ingest: dedup sem ler mensagem existente", { detail: error.message });
    return null;
  }
  return data ?? null;
}

/** Objeto simples (nem array, nem null) — a guarda para dado que vem do fio. */
function objetoSimples(v: unknown): Record<string, unknown> | null {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** String não-vazia — a régua do `texto` do envelope (`envelope.ts`), em runtime. */
function textoNaoVazio(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

/**
 * O `contextInfo` do Baileys — o id cru da citada e a mensagem citada inteira.
 *
 * O formato varia: `extendedTextMessage.contextInfo` é o caso do texto (o
 * medido em produção), uma resposta com mídia carrega o dela em
 * `imageMessage.contextInfo`, e alguns formatos trazem direto na mensagem.
 * Varrer os valores evita acoplar a leitura a uma lista de tipos que o WhatsApp
 * muda sem avisar.
 */
function contextoDaCitacao(p: WahaPayload): Record<string, unknown> | null {
  const msg = objetoSimples(p._data?.message);
  if (!msg) return null;
  const direto = objetoSimples(msg.contextInfo);
  if (direto) return direto;
  for (const valor of Object.values(msg)) {
    const ctx = objetoSimples(objetoSimples(valor)?.contextInfo);
    if (ctx) return ctx;
  }
  return null;
}

/**
 * A CITAÇÃO DO "RESPONDER EM CIMA" (issue #2474): o id da mensagem respondida
 * e, quando vem, o texto citado.
 *
 * Duas fontes porque o WAHA entrega as duas: o `replyTo` normalizado (medido em
 * produção — `payload.replyTo.id` com o texto) e o cru em
 * `_data.message.<tipo>.contextInfo` (`stanzaId` + `quotedMessage`), que é onde
 * o texto aparece quando o normalizado não o traz. Sem id não há o que
 * resolver: devolve `null` e a mensagem entra solta, como sempre entrou.
 */
function citacaoDoPayload(p: WahaPayload): { id: string; texto: string | null } | null {
  const direto = objetoSimples(p.replyTo);
  const contexto = contextoDaCitacao(p);
  const id = textoNaoVazio(direto?.id) ?? textoNaoVazio(contexto?.stanzaId);
  if (!id) return null;
  const citada = objetoSimples(contexto?.quotedMessage);
  const texto =
    textoNaoVazio(direto?.body) ??
    textoNaoVazio(citada?.conversation) ??
    textoNaoVazio(objetoSimples(citada?.extendedTextMessage)?.text) ??
    null;
  return { id, texto };
}

/**
 * Acha a linha da mensagem CITADA, presa à MESMA conversa.
 *
 * ─── Por que o filtro de conversa é obrigatório ─────────────────────────────
 *
 * A bolha renderiza a citada pelo TEXTO (`ChatThread` → `MessageBubble`), então
 * apontar para fora da conversa mostraria conteúdo de outro atendimento. A
 * régua (e o motivo) é a mesma do envio (`app/api/v1/messages/_handler.ts`). O
 * filtro de organização vai explícito porque service role bypassa RLS.
 *
 * ─── Por que DUAS consultas ─────────────────────────────────────────────────
 *
 * O id do fio chega em formas diferentes conforme quem escreveu a citada:
 * recebida do cliente é gravada COMPLETA (`false_<chat>_<bare>`), do nosso lado
 * é BARE (`<bare>`) — e o `replyTo.id` pode chegar em qualquer uma delas, com o
 * outro formato de chat (`@lid` × `@c.us`). Os candidatos de
 * `wahaEchoExternalIds` (completo × bare × `true_<chat>_<bare>`, o composto
 * legado e o eco de envio nosso) resolvem a maioria; o SUFIXO `_<bare>` fecha
 * o resto, o mesmo raciocínio de `removerEcoDoProprioEnvio` (`_handler.ts`): o
 * bare do WhatsApp tem 20+ caracteres aleatórios, então casar pela cauda
 * alcança qualquer formato sem alcançar outra mensagem.
 */
async function resolverMensagemCitada(
  admin: Admin,
  organizationId: string,
  conversationId: string,
  citacaoId: string,
  chatId: string,
): Promise<string | null> {
  const formas = wahaEchoExternalIds(citacaoId, chatId);
  const { data, error } = await admin
    .from("messages")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .in("external_id", formas)
    .limit(1)
    .maybeSingle();
  if (error) {
    logger.warn("waha.ingest: não consegui ler a mensagem citada", { detail: error.message });
  }
  if (data) return (data as { id: string }).id;

  const bare = bareWaMessageId(citacaoId);
  // Teto de 16: um id real do WhatsApp tem 20+ caracteres aleatórios; abaixo
  // disso o LIKE casaria outra mensagem por coincidência em vez de achar esta.
  if (bare.length < 16) return null;
  const { data: porSufixo, error: erroSufixo } = await admin
    .from("messages")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .like("external_id", `%\\_${bare}`)
    .limit(1)
    .maybeSingle();
  if (erroSufixo) {
    logger.warn("waha.ingest: não consegui ler a mensagem citada por sufixo", { detail: erroSufixo.message });
  }
  return (porSufixo as { id: string } | null)?.id ?? null;
}

async function handleInbound(
  admin: Admin,
  session: Session,
  p: WahaPayload,
  requestId: string,
): Promise<void> {
  const chatId = p.from ?? "";
  const parsed = parseChatId(chatId);
  if (parsed.kind === "group") return; // grupos não fazem binding CRM
  if (!p.id) return;
  // WAHA emite eventos vazios p/ status/read-receipt/presence — não viram mensagem.
  const texto = bodyOf(p);
  if (!texto && !mediaUrlOf(p) && !p.hasMedia) return;
  // Daqui para baixo era para ser uma mensagem de verdade: se o chat não é
  // endereçável, PERDEMOS uma — e isso precisa ser contável. O aviso fica depois
  // das guardas acima de propósito; antes delas, todo evento de presença viraria
  // um registro, e log que enche sozinho é log que ninguém lê.
  if (!ehEnderecavel(parsed)) {
    await avisarChatNaoReconhecido(admin, session.organization_id, session.id, chatId, "inbound");
    return;
  }

  // O "ok" de quem recebe os avisos ao responsável não é paciente: não vira
  // contato, conversa nem turno da IA (spec 2026-12-05). Na dúvida, passa.
  if (await ehNumeroDeAvisoDaEquipe(admin, session.organization_id, parsed.phone ?? telefoneAlternativoDe(p))) {
    // Id bare: o composto (`false_<telefone>@c.us_…`) carrega o número.
    logger.info("waha.ingest: número de aviso da equipe, ignorado", {
      organization_id: session.organization_id,
      direcao: "inbound",
      external_id: bareWaMessageId(p.id),
    });
    return;
  }

  const contactId = await upsertContact(
    admin,
    session.organization_id,
    parsed,
    chatId,
    notifyNameOf(p),
    telefoneAlternativoDe(p),
  );
  if (!contactId) return;

  // Best-effort: o dado do anúncio (se houver) vai embutido na PRÓPRIA
  // mensagem que o app do cliente manda ao clicar num anúncio "Clique para o
  // WhatsApp" — não é exclusivo da API oficial. O formato `externalAdReply`
  // foi confirmado em eventos reais do WAHA NOWEB no projeto original
  // (DeskcommCRM bc49ea81f); NÃO medido nesta instalação. Formas não
  // reconhecidas seguem silenciosas e nunca derrubam o inbound.
  // `estamparAtribuicaoDoContato` só grava na primeira vez — se o
  // contato já tem atribuição, o UPDATE casa zero linhas.
  const atribuicao = extrairAtribuicaoWaha(p._data?.message);
  if (atribuicao) await estamparAtribuicaoDoContato(admin, contactId, atribuicao);
  else await aplicarCodigoDeCliqueGoogle(admin, session.organization_id, contactId, texto);

  const conversationId = await upsertConversation(admin, session.organization_id, contactId, session.id);
  if (!conversationId) return;

  // A citação do "responder em cima" (porte do DeskcommCRM #2485): resolvida
  // ANTES do insert porque o ponteiro é coluna da linha que está nascendo.
  const citacao = citacaoDoPayload(p);
  const citadaId = citacao
    ? await resolverMensagemCitada(admin, session.organization_id, conversationId, citacao.id, chatId)
    : null;

  const now = new Date().toISOString();
  const { data: insertedMessage, error: insertErr } = await admin
    .from("messages")
    .insert({
      organization_id: session.organization_id,
      conversation_id: conversationId,
      channel_session_id: session.id,
      contact_id: contactId,
      external_id: p.id,
      type: resolveMessageType(p),
      direction: "inbound",
      status: "delivered",
      ack: p.ack ?? null,
      body: texto,
      media_url: mediaUrlOf(p),
      media_mime: mediaMimeOf(p),
      sent_via: "external_device",
      sent_at: dataDoTimestamp(p.timestamp, now),
      delivered_at: now,
      reply_to_message_id: citadaId,
      metadata: {
        raw_type: p.type,
        ack_name: p.ackName,
        // Texto citado só quando NÃO há ponteiro: com a linha resolvida, a
        // citada no banco é a fonte da verdade.
        ...(citacao?.texto && !citadaId ? { reply_to_body: citacao.texto } : {}),
        ...(mediaFilenameOf(p) ? { media_filename: mediaFilenameOf(p) } : {}),
      },
    })
    .select("id")
    .maybeSingle();

  // Idempotência: 23505 = unique (organization_id, external_id) já ingerido.
  if (insertErr && insertErr.code !== "23505") {
    // Era `console.error` + `return`, e a rota devolvia 200: a mensagem do
    // cliente sumia. Agora lança — transitória vira 503 (o WAHA reentrega) e
    // fica marcada para o cron `webhook-replay`. Ver `falha-transitoria.ts`.
    lancarFalhaDeIngestao("messages.insert inbound", insertErr);
  }
  if (insertErr?.code === "23505") {
    // O `return` está certo — reingerir duplicaria a mensagem do cliente. Mas
    // sair MUDO era o defeito: "5 mensagens, 4 jobs" fica indistinguível entre
    // dedup legítimo e mensagem perdida por outro caminho, e a pergunta "cadê o
    // turno dessa?" passa a não ter resposta no log.
    //
    // Não é erro, é evento esperado — por isso `info` e não `error`. O que ele
    // paga é a CONTAGEM: sem a linha, o silêncio de um dedup normal e o de uma
    // perda têm a mesma cara.
    logger.info("waha.ingest: inbound ja ingerido, dedup por external_id", {
      organization_id: session.organization_id,
      conversation_id: conversationId,
      external_id: p.id,
      direcao: "inbound",
    });
    // A 1ª entrega pode ter gravado a mensagem e estourado o tempo ANTES de
    // `aplicarEfeitosPosEntrada` — a reentrega cai aqui. Reacelerar só o
    // pipeline (sem re-despachar o agente) destrava o match_reply.
    const existente = await mensagemIngeridaPorExternalId(admin, session.organization_id, p.id);
    if (existente) {
      try {
        await acelerarPipelineDeEventos(admin, {
          organizationId: session.organization_id,
          contactId: existente.contact_id,
          messageId: existente.id,
          texto: existente.body,
        });
      } catch (err) {
        logger.warn("waha.ingest: dedup nao reacelerou pipeline", {
          organization_id: session.organization_id,
          external_id: p.id,
          detail: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return;
  }

  await markConversation(admin, session.organization_id, conversationId, "inbound", previewFromMessage(p), dataDoTimestamp(p.timestamp, now));

  await audit({
    action: "message.received",
    organizationId: session.organization_id,
    resourceType: "message",
    requestId,
    metadata: { conversation_id: conversationId, type: p.type, external_id: p.id },
  });

  // ── OS EFEITOS DE NEGÓCIO, agora ATRÁS DO SEAM ──────────────────────────────
  //
  // Opt-out, nascimento do lead e despacho do agente moravam AQUI DENTRO, em
  // linha. Enquanto este era o único canal isso não incomodava; quando entrou o
  // número oficial, ele passou a gravar a mensagem e não fazer nenhum dos três —
  // sem erro e sem log. Medido: 806 despachos deste lado, 0 do outro.
  //
  // A ordem dos três é regra de negócio e está documentada em
  // `lib/channels/pos-entrada.ts`, junto com o motivo de cada posição. O
  // comportamento aqui é o MESMO de antes, campo a campo — o que mudou é quem o
  // executa.
  await aplicarEfeitosPosEntrada(admin, {
    organizationId: session.organization_id,
    contactId,
    conversationId,
    messageId: insertedMessage?.id ?? null,
    channelSessionId: session.id,
    texto,
    nomeDoContato: notifyNameOf(p),
    requestId,
    origem: "waha_webhook",
  });

  // ── POR QUE NÃO SE EMITE `message.received` AQUI ────────────────────────────
  //
  // Porque o BANCO já emite. O gatilho `trg_messages_emit_event` roda AFTER
  // INSERT em `messages`, sem filtrar canal, e chama `fn_emit_message_event`.
  // Esta função emitia a SEGUNDA cópia — só neste canal.
  //
  // Medido em produção antes de sair: 805 mensagens com DOIS eventos deste lado
  // e 30 com UM do outro. Os quatro consumidores registrados rodavam nas duas
  // linhas, então cada mensagem daqui era classificada duas vezes pelo modelo de
  // sentimento (duas chamadas pagas), a automação do usuário disparava duas
  // vezes, e a chave de idempotência do follow-up não protegia porque inclui o
  // id da LINHA de evento — que é diferente nas duas.
  //
  // O critério de aceite escrito em `docs/stories/epics/EPIC-03-inbox-messaging.md`
  // já dizia "2 events 'message.received'? NÃO — só 1". O duplicado gêmeo, o de
  // leads, foi aposentado na migration 0043; este passou despercebido porque a
  // guarda de `entity_kind` não separa os dois emissores (ambos usam "message").
  //
  // Quem precisar do preview do corpo: ele está na própria linha de `messages`,
  // alcançável pelo `message_id` que o gatilho manda.
  if (insertedMessage?.id) {
    const inboundMessageId = insertedMessage.id;
    if (mediaUrlOf(p)) {
      admin
        .rpc("emit_event" as never, {
          p_event_type: "media.persist_requested",
          p_entity_kind: "message",
          p_entity_id: inboundMessageId,
          p_payload: { message_id: inboundMessageId, conversation_id: conversationId },
          p_metadata: { source: "waha_webhook", request_id: requestId },
          p_organization_id: session.organization_id,
        } as never)
        .then(({ error }) => {
          if (error) console.error("[waha.ingest] emit media.persist_requested failed", error.message);
        });
    }
  }
}

/**
 * A conversa que COMEÇA pelo celular também vira lead (porte do DeskcommCRM
 * #2543, issue #2448 de lá).
 *
 * `garantirLeadDaConversa` só era alcançada pela pós-entrada, que roda no
 * caminho RECEBIDO. A primeira mensagem que a recepção digita no aparelho
 * conectado gravava a conversa e saía sem funil: ninguém era dona dela.
 *
 * Só contato que NUNCA teve lead: aqui quem fala é a equipe, e falar com
 * cliente de lead fechado (o "chegou certinho?") não é demanda nova.
 * Idempotente: `garantirLeadDaConversa` recusa lead aberto, e a RPC serializa
 * por (organização, contato).
 *
 * Best-effort: a mensagem JÁ está gravada. Uma exceção daqui subiria para o
 * webhook e o WAHA reentregaria tudo.
 */
async function nascerLeadDaConversaPeloCelular(
  admin: Admin,
  session: Session,
  contactId: string,
  conversationId: string,
): Promise<void> {
  const contexto = {
    organization_id: session.organization_id,
    conversation_id: conversationId,
    contact_id: contactId,
  };
  try {
    const { data: qualquerLead, error: erroDoHistorico } = await admin
      .from("crm_leads")
      .select("id")
      .eq("organization_id", session.organization_id)
      .eq("contact_id", contactId)
      .limit(1)
      .maybeSingle();
    if (erroDoHistorico) throw new Error(erroDoHistorico.message);
    if (qualquerLead) {
      logger.info("waha.ingest: lead nao criado a partir do celular", { ...contexto, motivo: "contato_ja_tem_lead" });
      return;
    }

    const nascimento = await garantirLeadDaConversa(admin, {
      organizationId: session.organization_id,
      contactId,
      conversationId,
      // NÃO o `pushName`: em `fromMe` ele é o do OPERADOR (o nome da clínica).
      nomeDoContato: null,
      origem: { source: "whatsapp_operador", motivo: "primeira mensagem enviada pelo celular" },
    });
    logger.info(
      nascimento.criado
        ? "waha.ingest: lead criado a partir do celular"
        : "waha.ingest: lead nao criado a partir do celular",
      {
        ...contexto,
        ...(nascimento.criado
          ? { lead_id: nascimento.leadId, pipeline_id: nascimento.pipelineId, stage_id: nascimento.stageId }
          : { motivo: nascimento.motivo }),
      },
    );
  } catch (err) {
    logger.error("waha.ingest: nascimento do lead pelo celular falhou (a mensagem entra assim mesmo)", {
      ...contexto,
      error: err instanceof Error ? err.message.slice(0, 120) : "unknown",
    });
  }
}

/**
 * fromMe=true: operador respondeu direto do WhatsApp dele (não pelo composer).
 * Contato = destinatário (`to`). `from` é o próprio número do operador — nunca
 * vira contato. Registrado como outbound p/ o operador ver o histórico completo.
 */
/**
 * Esconde do cliente os comandos `#on`/`#off`: o operador digita no MESMO chat
 * do cliente. `DELETE .../messages/{id}` numa mensagem nossa é "apagar para
 * todos". BEST-EFFORT: a mensagem já está gravada e o efeito já foi aplicado —
 * falhar só deixa o comando visível.
 */
async function revogarComando(session: Session, chatId: string, messageId: string): Promise<void> {
  const sessionName = session.waha_session_name;
  const client = getWahaClient();
  if (!sessionName || !client) return;
  try {
    await client.deleteMessage(sessionName, chatId, messageId);
  } catch (err) {
    logger.warn("[waha.ingest] não consegui revogar o comando do celular", {
      organization_id: session.organization_id,
      message_id: messageId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
  }
}

async function handleOutboundFromUserPhone(
  admin: Admin,
  session: Session,
  p: WahaPayload,
  requestId: string,
): Promise<void> {
  // De onde sai o chat, em ordem de confiança:
  //   1. `to`  — o WEBJS manda; é o destinatário explícito.
  //   2. o id  — `{fromMe}_{chatId}_{bareId}` carrega o chat em qualquer engine.
  //   3. `from`— no NOWEB, mensagem fromMe traz o CHAT em `from` (não o número
  //              do operador, como acontece no WEBJS).
  //
  // O NOWEB (engine padrão do kit) **não manda `to`** aqui. Com `p.to ?? ""` o
  // chatId ficava vazio e a guarda abaixo descartava a mensagem em silêncio —
  // toda mensagem que o dono digitava no celular sumia do CRM, enquanto as
  // enviadas pelo composer e pela IA apareciam (essas nascem no banco antes do
  // webhook, então não dependiam deste caminho). O sintoma era "respondi pelo
  // celular e o CRM não mostra", sem nenhum erro em log: o webhook devolvia 200.
  const chatId = p.to ?? chatIdFromWaMessageId(p.id ?? "") ?? p.from ?? "";
  const parsed = parseChatId(chatId);
  if (parsed.kind === "group") return;
  if (!p.id) return;
  if (!p.body && !mediaUrlOf(p) && !p.hasMedia) return;
  // Idem inbound. Aqui o caso que mais dói é o chatId vazio: é literalmente o
  // defeito do #108 — mensagem que o dono digitou no celular sem `to`, sem id
  // composto e sem `from`. Se voltar a acontecer por um formato novo, agora sai
  // um evento em vez de silêncio.
  //
  // A metade `!chatId` da guarda anterior sai daqui junto: ela era condição
  // MORTA (varri 12 valores de `to` e nenhum a disparava, porque o único falsy
  // já era classificado como grupo uma linha acima) e voltaria a viver como
  // duplicata desta guarda, descartando calado justamente o caso que se quer ver.
  if (!ehEnderecavel(parsed)) {
    await avisarChatNaoReconhecido(admin, session.organization_id, session.id, chatId, "outbound");
    return;
  }

  // O eco do aviso que a clínica mandou à equipe (e o que alguém digitar no
  // celular da clínica para esse número) não é conversa com paciente.
  if (await ehNumeroDeAvisoDaEquipe(admin, session.organization_id, parsed.phone ?? telefoneAlternativoDe(p))) {
    // Id bare: o composto (`false_<telefone>@c.us_…`) carrega o número.
    logger.info("waha.ingest: número de aviso da equipe, ignorado", {
      organization_id: session.organization_id,
      direcao: "outbound",
      external_id: bareWaMessageId(p.id),
    });
    return;
  }

  // ECO DO PRÓPRIO ENVIO — não duplicar.
  //
  // Toda mensagem que o CRM manda (composer ou IA) volta pelo webhook como
  // `fromMe=true`. O SELECT abaixo é CHECK-THEN-ACT — leitura e depois
  // escrita, sem transação —, então ele só enxerga o mundo de ANTES: se o
  // envio carimbar o `external_id` nesse intervalo, o SELECT não vê e o INSERT
  // roda solto. Fechar a janela é trabalho do `unique (organization_id,
  // external_id)` + da captura do `23505` que este mesmo handler já faz.
  //
  // Mas o unique só age se os DOIS lados gravarem a MESMA string. O envio
  // grava o id "bare" (`3EB0…`) e este eco chegava com o composto
  // (`true_<chat>_3EB0…`): strings distintas, nenhuma colisão, e nascia a
  // segunda linha com a mesma frase. Por isso o INSERT lá embaixo grava
  // `bare`, não `p.id` (DeskcommCRM #196, porte do 53f3b1b70). Catraca:
  // `tests/unit/dedup-external-id-waha.test.ts`.
  //
  // Antes isto não aparecia por acidente: sem `to`, esta função voltava cedo e
  // o eco era descartado junto com as mensagens legítimas do celular. Ao
  // consertar aquele caminho, a duplicação ficou exposta.
  //
  // O SELECT segue com as DUAS formas: cobre NOWEB (bare) e WEBJS (full) sem
  // depender do engine, e cobre as linhas digitadas no celular ANTES desta
  // mudança, que ficaram gravadas com o composto — um reenvio do webhook para
  // elas continua caindo aqui, sem migration.
  const bare = bareWaMessageId(p.id);
  const idCandidates = bare === p.id ? [p.id] : [p.id, bare];
  const { data: jaRegistrada } = await admin
    .from("messages")
    .select("id")
    .eq("organization_id", session.organization_id)
    .in("external_id", idCandidates)
    .limit(1)
    .maybeSingle();
  if (jaRegistrada) return; // nasceu no envio; quem atualiza o status é o ack

  // fromMe: o pushName do payload é o do OPERADOR, não do destinatário —
  // repassá-lo batizaria o contato do cliente com o nome da loja (e o
  // `coalesce` do fn_upsert_wa_contact congelaria o nome errado).
  //
  // O TELEFONE, ao contrário, vai: aqui `_data.key.remoteJid` é o chat do
  // DESTINATÁRIO, então `remoteJidAlt` é o número do cliente, não o da loja.
  // Medido na produção — inbound 56/56 e outbound 20/20 trazem o campo, e as
  // amostras de outbound mostram o número do cliente. Nome e telefone vêm de
  // lugares diferentes do mesmo payload, e só um deles inverte no envio.
  const contactId = await upsertContact(
    admin,
    session.organization_id,
    parsed,
    chatId,
    null,
    telefoneAlternativoDe(p),
  );
  if (!contactId) return;
  const conversationId = await upsertConversation(admin, session.organization_id, contactId, session.id);
  if (!conversationId) return;

  // O operador também responde em cima pelo celular: mesma extração e
  // resolução do inbound, presas a esta conversa (DeskcommCRM #2485).
  const citacao = citacaoDoPayload(p);
  const citadaId = citacao
    ? await resolverMensagemCitada(admin, session.organization_id, conversationId, citacao.id, chatId)
    : null;

  const now = new Date().toISOString();
  const metadataDoCelular: Record<string, unknown> = {
    raw_type: p.type,
    fromMe: true,
    ...(bare !== p.id ? { external_id_original: p.id } : {}),
    ...(citacao?.texto && !citadaId ? { reply_to_body: citacao.texto } : {}),
    ...(mediaFilenameOf(p) ? { media_filename: mediaFilenameOf(p) } : {}),
  };
  const { data: insertedOutbound, error: insertErr } = await admin
    .from("messages")
    .insert({
      organization_id: session.organization_id,
      conversation_id: conversationId,
      channel_session_id: session.id,
      contact_id: contactId,
      // A forma CANÔNICA (bare), a mesma que o envio grava — ver o comentário
      // do eco acima. `p.id` é só o que o webhook entregou.
      external_id: bare,
      type: resolveMessageType(p),
      direction: "outbound",
      status: "sent",
      ack: p.ack ?? null,
      body: bodyOf(p),
      media_url: mediaUrlOf(p),
      media_mime: mediaMimeOf(p),
      sent_via: "external_device",
      sent_at: dataDoTimestamp(p.timestamp, now),
      // O composto que o WAHA entregou fica guardado para CITAR esta mensagem:
      // remontá-lo do bare usa o chat do envio de hoje, que pode não ser o do
      // eco (PN de um lado, @lid do outro). Ver `idDaCitadaNoCanal` no handler.
      reply_to_message_id: citadaId,
      metadata: metadataDoCelular,
    })
    .select("id")
    .maybeSingle();
  if (insertErr && insertErr.code !== "23505") {
    lancarFalhaDeIngestao("messages.insert outbound", insertErr);
  }
  if (insertErr?.code === "23505") {
    // Mesma razão do inbound: dedup é esperado, invisível não.
    logger.info("waha.ingest: outbound ja ingerido, dedup por external_id", {
      organization_id: session.organization_id,
      // A forma GRAVADA — é ela que o grep por `external_id` tem de achar.
      external_id: bare,
      direcao: "outbound",
    });
    return;
  }

  // ── A CORRIDA COM O ENVIO — re-checar DEPOIS do insert ─────────────────
  //
  // `jaRegistrada` lê ANTES do insert, e o envio pode gravar o id do canal no
  // meio: entre aquela leitura e o insert desta linha. Medido no upstream em
  // 06/10/2026: o eco chegou 14 s depois do envio, a ingestão levou 4 s, e o
  // envio confirmou dentro dessa janela. As duas guardas erraram ao mesmo
  // tempo (`jaRegistrada` viu a linha sem id, `ehEcoDeEnvioNosso` a viu já
  // `sent`) e a IA foi pausada por 1 h por ter falado.
  //
  // Aqui o id já está gravado, se o envio confirmou. Achando uma linha NOSSA
  // com ele, esta é eco: sai a duplicata e não há pausa. A linha do envio nunca
  // nasce `external_device`, e o `neq` do id protege a recém-inserida.
  // (Porte do DeskcommCRM #2468.)
  if (insertedOutbound?.id) {
    const { data: nossa } = await admin
      .from("messages")
      .select("id")
      .eq("organization_id", session.organization_id)
      .in("external_id", idCandidates)
      .neq("sent_via", "external_device")
      .neq("id", insertedOutbound.id)
      .limit(1)
      .maybeSingle();
    if (nossa) {
      await admin
        .from("messages")
        .delete()
        .eq("organization_id", session.organization_id)
        .eq("id", insertedOutbound.id);
      logger.info("waha.ingest: eco reconhecido depois do insert (corrida com o envio)", {
        organization_id: session.organization_id,
        external_id: p.id,
      });
      return;
    }
  }

  // A prova do eco (ver abaixo) vem ANTES do carimbo: o carimbo de saída ZERA as
  // não lidas, e o eco de uma resposta da IA que venceu a corrida com o envio
  // apagaria a "não lida" que o envio da IA deixa de propósito. O eco NOSSO não
  // carimba — é o desfecho de quando ele não vence a corrida (`jaRegistrada`
  // devolve acima): quem carimba a conversa é o próprio envio.
  const ecoNosso = await ehEcoDeEnvioNosso(admin, session.organization_id, conversationId, p, idCandidates);
  if (!ecoNosso) {
    await markConversation(admin, session.organization_id, conversationId, "outbound", previewFromMessage(p), now);
  }

  // Uma PESSOA respondeu este cliente pelo celular, fora do composer/IA — a IA
  // para NESTA conversa para não responder junto, por uma janela que expira
  // sozinha (o prazo é o ajuste da organização, padrão 5 min:
  // `lib/escalacao/pausa-por-resposta-humana.ts`). NÃO mexe em `contacts.ai_authorized_at`
  // — a origem do lead é outro estado.
  //
  // ⚠️ MAS ANTES: isto é MESMO um humano, ou é o eco do nosso próprio envio?
  //
  // ⚠️ NÃO basta o `jaRegistrada` acima. Este comentário já afirmou que bastava
  // ("o eco do nosso próprio envio já saiu no dedup") e a afirmação é FALSA,
  // medida na fonte: `jaRegistrada` casa por `.in("external_id", …)`, e todo
  // envio do CRM grava a linha ANTES de falar com o canal (`status='queued'`,
  // `external_id` NULL) — o id só existe depois que o WAHA responde. Nessa
  // janela o dedup não casa nada, o eco chega com `fromMe`, e esta função
  // concluía "humano assumiu". A tela mostrava "Automático pausado", um estado
  // legítimo que ninguém investiga. (issue #519, consertada no #521)
  //
  // Aqui isso é PIOR do que era: o silêncio deste caminho é um estado que dura
  // até vencer o prazo ou até alguém clicar — a IA passaria a se calar porque
  // ela mesma falou.
  //
  // As DUAS decisões que eram uma só se separam aqui, e em direções OPOSTAS de
  // propósito:
  //   gravar a linha  -> tolerante  (na dúvida grava; perder mensagem é pior que
  //                                  duplicar — é o #108, que já custou caro)
  //   silenciar o bot -> ESTRITO    (na dúvida NÃO cala; calar a IA por engano é
  //                                  pior que não calar)
  // Quem reaproveitar esta condição para pular o INSERT reabre o #108.
  //
  // Comandos `#on`/`#off` (porte do DeskcommCRM #1631): só para o agente que
  // ligou "Comandos pelo celular" (`ai_agents.config.aceita_comandos_celular`,
  // FAIL-CLOSED). Ligado, `#off` pausa durável, `#on` devolve ao automático e
  // qualquer outra fala pelo celular pausa durável. Desligado (padrão), nada
  // muda: `#on`/`#off` são texto comum e a pausa tem prazo.
  let comandoAplicado: ReturnType<typeof lerComandoDeControle> = null;
  if (!ecoNosso) {
    const aceita = await agenteAceitaComandoDeCelular(admin, session.organization_id, conversationId);
    comandoAplicado = aceita ? lerComandoDeControle(bodyOf(p)) : null;
    let revogar = true;
    if (comandoAplicado === "off") {
      await pausarIaDuravelmente(admin, {
        organizationId: session.organization_id,
        conversationId,
        canal: "waha",
        motivo: MOTIVO_COMANDO_OFF,
      });
    } else if (comandoAplicado === "on") {
      const devolucao = await devolverAtendimentoAoAgente(
        {
          supabase: admin,
          organizationId: session.organization_id,
          actor: { type: "webhook_source", id: session.id },
          requestId,
        },
        { conversationId },
      );
      if (!devolucao.ok) {
        // O `#on` fica VISÍVEL no chat: é o sinal de que precisa repetir.
        revogar = false;
        logger.warn("waha.ingest: #on do celular não devolveu o atendimento ao agente", {
          organization_id: session.organization_id,
          conversation_id: conversationId,
          erro: devolucao.erro,
          detalhe: devolucao.detalhe,
        });
      }
    } else {
      await pausarIaPorAtendimentoManual(admin, {
        organizationId: session.organization_id,
        conversationId,
        canal: "waha",
        duravel: aceita,
      });
    }
    if (comandoAplicado && revogar) await revogarComando(session, chatId, p.id);
    // A conversa que começa pelo celular nasce no funil (DeskcommCRM #2543).
    // Só o que não é eco: o eco é o envio do PRÓPRIO CRM.
    await nascerLeadDaConversaPeloCelular(admin, session, contactId, conversationId);
  } else if (insertedOutbound?.id) {
    // Eco do NOSSO envio que ficou gravado como `external_device` (a corrida
    // acima não casou o id a tempo). A linha fica (gravar é tolerante), mas
    // marcada: senão ela conta como fala da equipe (`lib/escalacao/fala-da-equipe.ts`)
    // e a IA não reabre o assunto, ou segura o cliente até o fim do dia
    // seguinte, porque ela mesma falou.
    await admin
      .from("messages")
      .update({ metadata: { ...metadataDoCelular, [MARCA_DE_ECO_NOSSO]: true } })
      .eq("organization_id", session.organization_id)
      .eq("id", insertedOutbound.id);
  }

  await audit({
    action: "message.sent",
    organizationId: session.organization_id,
    resourceType: "message",
    requestId,
    metadata: {
      conversation_id: conversationId,
      type: p.type,
      external_id: p.id,
      from_user_phone: true,
      ...(comandoAplicado ? { control_command: comandoAplicado } : {}),
    },
  });

  if (insertedOutbound?.id && mediaUrlOf(p)) {
    admin
      .rpc("emit_event" as never, {
        p_event_type: "media.persist_requested",
        p_entity_kind: "message",
        p_entity_id: insertedOutbound.id,
        p_payload: { message_id: insertedOutbound.id, conversation_id: conversationId },
        p_metadata: { source: "waha_webhook", request_id: requestId },
        p_organization_id: session.organization_id,
      } as never)
      .then(({ error }) => {
        if (error) console.error("[waha.ingest] emit media.persist_requested failed", error.message);
      });
  }
}

/**
 * O aviso de entrega do WhatsApp só faz o status ANDAR PARA A FRENTE
 * (`sending < sent < delivered < read`). A rede não garante a ordem dos avisos:
 * uma rajada de avisos antigos, reenviada numa reconexão, não pode fazer uma
 * mensagem lida voltar a "entregue" nem devolver uma enviada a "enviando".
 *
 * A condição mora NO PRÓPRIO UPDATE (`.in("status", …)`), e as horas de entrega
 * e de leitura são gravadas uma vez só (`is null`). Uma confirmação do aparelho
 * (ACK 2/3) recupera `failed` (pode ter sido timeout antes da confirmação);
 * ACK 0/1 não prova entrega e não recupera a falha.
 */
async function handleAck(admin: Admin, session: Session, p: WahaPayload): Promise<void> {
  if (!p.id) return;
  const ack = p.ack ?? 0;
  const now = new Date().toISOString();

  // O ack do WAHA 2026.x vem como `{fromMe}_{chatId}_{bareId}`. O NOWEB grava
  // `external_id` = bareId (id interno), o WEBJS grava o `_serialized` completo.
  // Casar as duas formas cobre ambos os engines sem tocar no external_id de
  // inbound (que é full e sustenta o dedup 23505).
  const bare = bareWaMessageId(p.id);
  const candidates = bare === p.id ? [p.id] : [p.id, bare];

  if (ack < 0) {
    await marcarAckDeErro(admin, session, candidates, now);
    return;
  }

  const status = ackToStatus(ack);
  if (status === null) return;

  const antes =
    status === "read" ? ["sending", "sent", "delivered", "failed"]
    : status === "delivered" ? ["sending", "sent", "failed"]
    : ["sending"];
  const { error } = await admin
    .from("messages")
    .update({ ack, status })
    .eq("organization_id", session.organization_id)
    .in("external_id", candidates)
    .in("status", antes);
  if (error) {
    logger.warn("waha.ingest: aviso de entrega não gravado", { detail: error.message });
  }

  // ACK 1 numa linha que já saiu (`status = sent`, `ack = 0`): sem este caminho o
  // aviso do servidor nunca entrava na linha e o número parecia mudo mesmo tendo
  // chegado ao WhatsApp (porte do upstream #5405). Grava só o ack.
  if (status === "sent") {
    const { error: erroSoAck } = await admin
      .from("messages")
      .update({ ack })
      .eq("organization_id", session.organization_id)
      .in("external_id", candidates)
      .eq("status", "sent");
    if (erroSoAck) {
      logger.warn("waha.ingest: ack de servidor não gravado", { detail: erroSoAck.message });
    }
  }

  if (ack >= 2) await carimbarUmaVez(admin, session, candidates, "delivered_at", now);
  if (ack >= 3) await carimbarUmaVez(admin, session, candidates, "read_at", now);
}

async function carimbarUmaVez(
  admin: Admin,
  session: Session,
  candidates: string[],
  coluna: "delivered_at" | "read_at",
  quando: string,
): Promise<void> {
  // Só depois de a linha avançar: uma linha ainda `failed` não ganha hora de
  // entrega sem mudar de estado.
  const { error } = await admin
    .from("messages")
    .update({ [coluna]: quando })
    .eq("organization_id", session.organization_id)
    .in("external_id", candidates)
    .neq("status", "failed")
    .is(coluna, null);
  if (error) {
    logger.warn("waha.ingest: hora do aviso não gravada", { detail: error.message, coluna });
  }
}

/**
 * ack = -1: o WhatsApp recusou a mensagem DEPOIS de o transporte tê-la aceitado.
 * Só vale para o que nunca foi confirmado (`sending`/`sent`); `delivered`/`read`
 * não mudam. Vira `failed` com `ack_error` — nunca volta a `sending`, o que faria
 * o `recover-stuck-messages` abrir o alerta errado. Emite `message.failed` só
 * pelas linhas que ESTE aviso marcou (mesma régua do recover-stuck-messages).
 */
async function marcarAckDeErro(
  admin: Admin,
  session: Session,
  candidates: string[],
  now: string,
): Promise<void> {
  const { data, error } = await admin
    .from("messages")
    .update({
      ack: -1,
      status: "failed",
      error_code: "ack_error",
      error_message: fraseDaFalhaDeCanal("ack_error"),
      updated_at: now,
    })
    .eq("organization_id", session.organization_id)
    .in("external_id", candidates)
    .in("status", ["sending", "sent"])
    .select("id, conversation_id");
  if (error) {
    logger.warn("waha.ingest: aviso de erro não gravado", { detail: error.message });
    return;
  }
  for (const linha of (data ?? []) as Array<{ id: string; conversation_id: string | null }>) {
    const { error: emitErr } = await admin.rpc("emit_event" as never, {
      p_event_type: "message.failed",
      p_entity_kind: "message",
      p_entity_id: linha.id,
      p_payload: { message_id: linha.id, conversation_id: linha.conversation_id, reason: "ack_error" },
      p_metadata: { source: "waha-ack-webhook" },
      p_organization_id: session.organization_id,
    } as never);
    if (emitErr) {
      logger.warn("waha.ingest: emit message.failed falhou", { detail: emitErr.message, message_id: linha.id });
    }
  }
}

interface SessionStatusRow extends Session {
  is_warmup_complete: boolean | null;
  warmup_started_at: string | null;
  /**
   * O status que está no banco quando a rota leu a linha — o termo de comparação
   * do carimbo. As duas rotas de webhook e o replay o incluem no select; é
   * opcional só porque há linhas sintéticas (testes) sem ele, e ausente cai no
   * mesmo ramo do nulo: primeiro carimbo.
   */
  status?: string | null;
}

async function handleSessionStatus(
  admin: Admin,
  session: SessionStatusRow,
  p: WahaPayload,
): Promise<void> {
  const status = (p.status ?? "").toUpperCase() || null;
  if (!status) return;
  const allowed = new Set(["STARTING", "SCAN_QR_CODE", "WORKING", "STOPPED", "FAILED"]);
  if (!allowed.has(status)) return;
  const now = new Date().toISOString();

  // O carimbo é do STATUS, não do evento (porte do upstream #5528).
  // `last_status_change_at` é o relógio do vigia de `STARTING` preso
  // (`lib/channels/starting-preso.ts`) e do restart automático: reescrevê-lo a
  // cada `session.status` fazia um laço de reconexão do WAHA (~180 eventos em
  // 1h35) manter a idade abaixo do prazo de 5 min para sempre, e nem o aviso nem
  // o restart disparavam. `session` é a linha que a rota leu ANTES deste UPDATE
  // (o replay também relê antes, a cada evento), então comparar com
  // `session.status` compara com o banco. Ausente ou nulo conta como mudança: é
  // o primeiro carimbo. `status` continua sendo gravado SEMPRE; só o carimbo é
  // condicional, e o espelho nunca congela.
  const mudouDeStatus = session.status == null || status !== session.status;
  const update: Record<string, unknown> = mudouDeStatus
    ? { status, last_status_change_at: now }
    : { status };
  if (status === "WORKING" && session.warmup_started_at && !session.is_warmup_complete) {
    // Só `warmup_completed_at`: `is_warmup_complete` é `GENERATED ALWAYS AS
    // (warmup_completed_at IS NOT NULL)`, e atribuir a ela abortava o UPDATE
    // INTEIRO — inclusive o `status`, que nada tem a ver com warm-up. Ou seja: a
    // sessão que terminava o aquecimento parava de atualizar o próprio estado, e
    // o espelho do canal congelava sem erro visível.
    update.warmup_completed_at = now;
  }
  await admin
    .from("channel_sessions")
    .update(update)
    .eq("organization_id", session.organization_id)
    .eq("id", session.id);

  // `STARTING` repetido não traz nada novo, nem a idade do status. A regra de
  // `STARTING` preso é por idade, e quem a lê é o vigia (`channel-health`, com
  // `last_status_change_at` e o contador de restarts). Sincronizar aqui caía no
  // ramo sem aviso e FECHAVA o aviso que o vigia abriu, e ele o reabria na
  // rodada seguinte: um item novo na Central a cada 5 min, justamente no laço
  // de reconexão do #5528. A transição PARA `STARTING` segue sincronizando,
  // mas não fecha o `FAILED` ou o QR de antes: desde a migration 0464 é boot no
  // meio do MESMO episódio, que só fecha com dez minutos seguidos em `WORKING`.
  if (status === "STARTING" && !mudouDeStatus) return;

  // ─── E agora alguém precisa SABER ────────────────────────────────────────
  //
  // Até aqui esta função gravava o estado numa coluna e não contava a ninguém.
  // Foi assim que uma desconexão real passou horas despercebida: o evento
  // chegou, a coluna atualizou, e o dono só descobriu ao estranhar que ninguém
  // escrevia. O estado certo no lugar que ninguém olha não vale nada.
  //
  // O apelido é buscado aqui, e não recebido: com dois números ligados, um aviso
  // que não diz QUAL conexão caiu obriga o operador a adivinhar. É uma consulta
  // a mais num evento raro — status muda algumas vezes por dia, não por minuto.
  const { data: apelidoRow } = await admin
    .from("channel_sessions")
    .select("display_name, phone_number")
    .eq("organization_id", session.organization_id)
    .eq("id", session.id)
    .maybeSingle();

  // Veio do próprio transporte: se ele conseguiu nos contar, está alcançável.
  const saude = { reachable: true, status, detail: null };
  await sincronizarSaudeDaConexao(
    admin,
    {
      id: session.id,
      organization_id: session.organization_id,
      status,
      // O primeiro QR aberto (ou expirado) não é queda — mesma regra do vigia.
      // Sem a linha lida, `undefined`: quem não sabe o número avisa como sempre.
      phone_number: apelidoRow
        ? await numeroNoPareamentoInicial(
            admin,
            { ...session, phone_number: apelidoRow.phone_number as string | null },
            saude,
          )
        : undefined,
    },
    saude,
    (apelidoRow?.display_name as string | null) ??
      (apelidoRow?.phone_number as string | null) ??
      "sem nome",
  );
}

/**
 * As formas em que a linha da mensagem ORIGINAL (a editada ou apagada) pode ter
 * sido gravada em `messages.external_id` (porte de upstream #2956).
 *
 * `editedMessageId`/`revokedMessageId` chegam só com a CAUDA do id do WhatsApp
 * (o bare), enquanto a mensagem RECEBIDA é gravada COMPLETA —
 * `false_<chat>_<bare>`, o mesmo `p.id` do webhook de entrada. Casar só pela
 * cauda achava a mensagem que NÓS mandamos (o envio grava o bare) e nunca a que
 * o cliente mandou: o evento "sumia" sem erro e o texto velho ficava na tela.
 *
 * O `chat` e o `fromMe` do PRÓPRIO evento reconstroem o composto, então o
 * casamento EXIGE o chat — a mesma cauda em outra conversa não é tocada. A cauda
 * segue na lista para o caminho da mensagem enviada, que já funcionava.
 */
function formasDaMensagemOriginal(
  idDoEvento: string,
  chat: string,
  fromMe: boolean | null | undefined,
): string[] {
  const bare = bareWaMessageId(idDoEvento);
  const composta = chat ? `${fromMe ? "true" : "false"}_${chat}_${bare}` : null;
  return [
    ...new Set([idDoEvento, bare, ...(composta ? [composta] : [])].filter((f) => f.length > 0)),
  ];
}

/**
 * O autor editou a mensagem no aplicativo.
 *
 * O corpo é SOBRESCRITO, e não versionado: o que o CRM mostra tem que ser o que
 * o cliente vê agora. Guardar as versões anteriores é outra feature (histórico
 * de edição), com tela e retenção próprias — fazê-la pela metade acumularia
 * dado pessoal num campo que ninguém mostra e que a anonimização não conhece.
 *
 * `editedMessageId` é o id da mensagem ORIGINAL; o `id` do payload é o do
 * evento de edição. Casar pelo `id` não acharia nada — e o silêncio pareceria
 * "funcionou", que é exatamente o modo de falha que este arquivo já pagou caro
 * em outros lugares.
 */
async function handleMessageEdited(
  admin: Admin,
  session: Session,
  p: WahaPayload,
): Promise<void> {
  if (!p.editedMessageId) return;
  const corpo = typeof p.body === "string" ? p.body : null;
  if (corpo === null) return;

  await admin
    .from("messages")
    .update({ body: corpo, edited_at: new Date().toISOString() })
    .eq("organization_id", session.organization_id)
    .in("external_id", formasDaMensagemOriginal(p.editedMessageId, p.from ?? "", p.fromMe));
}

/**
 * O autor apagou a mensagem ("apagar para todos").
 *
 * A linha NÃO é removida: sumir com ela apagaria o contexto das vizinhas — uma
 * resposta passaria a responder ao nada — e o histórico de quem atendeu. O
 * corpo também não é limpo aqui: quem decide o que mostrar é a tela, e apagar o
 * texto no banco impediria o próprio atendente de entender, depois, o que tinha
 * sido combinado antes do arrependimento.
 *
 * A revogação que chega por AQUI é a que ninguém mais registra: quem apaga no
 * aplicativo não passa por tela nenhuma, então sem esta trilha um pedido de
 * LGPD pergunta "quando e como esta mensagem foi apagada" e não há resposta.
 * Vai para a auditoria o EVENTO (ids, direção e o fato de o conteúdo estar
 * preservado), nunca o corpo, que `api_audit_log` guardaria por 5 anos fora do
 * alcance da cascata de anonimização. (Porte do DeskcommCRM #3279.)
 */
async function handleMessageRevoked(
  admin: Admin,
  session: Session,
  p: WahaPayload,
  requestId: string,
): Promise<void> {
  if (!p.revokedMessageId) return;

  // Forma de WAMessageRevokedBody do WAHA (NOWEB): o chat vem em `after` (a
  // protocolMessage de quem apagou), não no topo. O topo é lido primeiro para
  // não regredir num engine que mande flat.
  const depois =
    (p as { after?: { from?: unknown; fromMe?: unknown; id?: unknown } | null }).after ?? null;
  const chat =
    (typeof p.from === "string" && p.from) ||
    (typeof depois?.from === "string" ? depois.from : "") ||
    (typeof depois?.id === "string" ? (chatIdFromWaMessageId(depois.id) ?? "") : "");
  const fromMe =
    typeof p.fromMe === "boolean"
      ? p.fromMe
      : typeof depois?.fromMe === "boolean"
        ? depois.fromMe
        : undefined;

  const { data: apagadas, error: erroDoCarimbo } = await admin
    .from("messages")
    .update({ revoked_at: new Date().toISOString() })
    .eq("organization_id", session.organization_id)
    .in("external_id", formasDaMensagemOriginal(p.revokedMessageId, chat, fromMe))
    // Só a linha que AINDA não estava apagada: a reentrega do mesmo evento
    // (503, replay do WAHA) não recarimba a hora nem grava uma segunda trilha
    // numa tabela append-only.
    .is("revoked_at", null)
    .select("id, conversation_id, direction, external_id");
  if (erroDoCarimbo) {
    // Sem este ramo o evento "some" em silêncio e a mensagem apagada segue
    // legível como se ninguém tivesse apagado.
    logger.warn("[waha] message.revoked não carimbou a linha", {
      request_id: requestId,
      error: erroDoCarimbo.message,
    });
    return;
  }
  // Uma trilha por linha carimbada AGORA: `direction` diz quem apagou (recebida
  // é o contato; enviada é o próprio número, apagando pelo aplicativo).
  for (const linha of apagadas ?? []) {
    await audit({
      action: "message.revoked_in_channel",
      organizationId: session.organization_id,
      resourceType: "message",
      resourceId: linha.id,
      requestId,
      metadata: {
        conversation_id: linha.conversation_id,
        direction: linha.direction,
        external_id: linha.external_id,
        conteudo_preservado: true,
      },
    });
  }
}

/**
 * Roteador único de eventos WAHA. Os dois route handlers convergem aqui após
 * resolver a sessão e validar HMAC.
 */
export async function dispatchWahaEvent(
  admin: Admin,
  session: SessionStatusRow,
  envelope: WahaEnvelope,
  requestId: string,
): Promise<void> {
  const eventType = envelope.event ?? "unknown";
  const payload: WahaPayload = envelope.payload ?? {};

  if (eventType === "message" || eventType === "message.any") {
    if (payload.fromMe) {
      await handleOutboundFromUserPhone(admin, session, payload, requestId);
    } else {
      await handleInbound(admin, session, payload, requestId);
    }
  } else if (eventType === "message.ack") {
    await handleAck(admin, session, payload);
  } else if (eventType === "message.edited") {
    await handleMessageEdited(admin, session, payload);
  } else if (eventType === "message.revoked") {
    await handleMessageRevoked(admin, session, payload, requestId);
  } else if (eventType === "session.status" || eventType === "state.change") {
    await handleSessionStatus(admin, session, payload);
  }
}
