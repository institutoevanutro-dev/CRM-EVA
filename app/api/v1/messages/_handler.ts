import { assertAgentOperationSupabase } from "@/lib/ai/agents/operation";
import { contatoEstaOculto } from "@/lib/inbox/contato-oculto";
import {
  assertApprovedReplySupabase,
  recordApprovedReplyReceiptSupabase,
  ApprovedReplyReceiptPersistenceError,
  prepareApprovedReplySupabase,
} from "@/lib/ai/replies/delivery";
import { assertMeetingDeliverySupabase } from "@/lib/agenda/meet-delivery";
import { AgendaDeferredError } from "@/lib/agenda/protecao-followup";
import { AgendaPuladoError, MOTIVO_DO_PULO } from "@/lib/agenda/escolha-no-envio";
import { assertAgendaEffectSupabase, guardAgendaEffect } from "@/lib/agenda/efeito";
import { CHAVE_DO_PULO, retratoDoPulo } from "@/lib/inbox/pulo-da-agenda";
import { StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import { assertServiceBoundarySupabase } from "@/lib/atendimento/origem";
import { currentExecutionBoundary, guardServiceEffect } from "@/lib/atendimento/fronteira-server";
/**
 * Core handlers para messages (list + send).
 *
 * Reusados por:
 *  - POST /api/v1/messages (sendMessageHandler)
 *  - GET  /api/v1/conversations/[id]/messages (listMessagesHandler)
 *  - MCP tools (S-13.04)
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { ApiError } from "@/lib/api/types";
import { decidirPreGoLiveDoCanalViaSupabase } from "@/lib/ai/elegibilidade/consulta-pre-go-live";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import { traduzir } from "@/lib/i18n/dicionario";
import {
  CHANNEL_SESSION_REF_COLUMNS,
  DEFAULT_CHANNEL_PROVIDER,
  capabilitiesOf,
  getAdapter,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels";
import { ARCHIVED_AT, queryTolerantToMissingArchived } from "@/lib/channels/archived";
import { CHANNEL_PROVIDER_INSTAGRAM, canalMarcaLidasPorMensagem } from "@/lib/channels/capabilities";
import { automaticoPodeEnviar, estadoDaJanela } from "@/lib/channels/janela";
import { conferirDefinicao } from "@/lib/channels/conferir-definicao";
import { slotKey } from "@/lib/channels/meta/build-components";
import { nomeDeArquivoLimpo, nomeDoAnexoParaEnviar } from "@/lib/messaging/media/nome-de-arquivo";
import { isMediaPathOwnedBy } from "@/lib/messaging/media/upload-validation";
import { pedeTranscricaoDoAudioEnviado } from "@/lib/messaging/media/derivable";
import { escolherVariante, tipoDaMidia } from "@/lib/midias/envio";
import { variantesDoItem } from "@/lib/midias/esquemas";
import {
  BUCKET_DA_BIBLIOTECA,
  hojeNaClinica,
  situacaoDaMidia,
  SITUACAO_LEGIVEL,
  type SituacaoDaMidia,
  type Variante,
} from "@/lib/midias/termo";
import {
  buildVcard,
  normalizePhoneForDisplay,
  parseDialablePhone,
  phoneToWhatsappId,
} from "@/lib/messaging/contact-card";
import type { ListMessagesQuery, SendMessageInput } from "@/lib/schemas";
import { sendTemplateForSession } from "@/lib/channels/meta/send-template-for-session";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { logger } from "@/lib/logger";
import { carregarPrazoDaPausa } from "@/lib/escalacao/pausa-por-resposta-humana";
import { devolverIdOriginalAoEcoDeOutraConversa } from "@/lib/messaging/eco-em-outra-conversa";
import { previaDaMensagem } from "@/lib/messaging/previa-da-mensagem";
import { recebidasQueARespostaLe } from "@/lib/messaging/recebidas-a-ler";
import { aplicarAssinatura, configAssinatura, linhaDeAssinatura } from "@/lib/messaging/assinatura";
import { nomesDosAtendentes } from "@/lib/users/nome-do-atendente";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Message } from "@/lib/types/messaging";
import { payloadDoEventoDeMensagem } from "@/lib/event-log/payload-de-mensagem";

type SB = SupabaseClient;

/**
 * Remove a linha que o WEBHOOK criou para a mensagem que ESTE envio acabou de
 * mandar — o "eco do próprio envio".
 *
 * A janela: a linha do envio nasce antes de falar com o canal (`queued`,
 * `external_id` NULL) e só recebe o id depois que o adapter volta. Todo envio
 * retorna pelo webhook como `fromMe=true`; o eco que chega nesse intervalo não
 * acha nada para casar e vira uma segunda linha com a mesma frase.
 *
 * POR QUE AQUI E NÃO NO WEBHOOK. Lá, a única coisa disponível para casar seria a
 * própria linha `queued` — e ela não carrega nada que a identifique como sendo
 * daquela mensagem. Casar por ela é casar por "existe um envio em voo nesta
 * conversa", o que vale para o eco e também para uma mensagem legítima que o
 * atendente digitou no celular enquanto o envio estava em voo: medido, esperado
 * 2 mensagens e obtido 1, com a do celular descartada. Seria o defeito do #108
 * de volta — e permanente, porque nada tira uma linha de `queued`.
 *
 * ATUALIZAÇÃO (issue #129, e o #774): o cron `recover-stuck-messages` cobre
 * `sending` e a `queued` SEM marca de espera (`queued_reason`/`adiado_sem_envio`)
 * parada há 5 min. A `queued` COM marca tem DONO — o agent-engine reagenda o job
 * (`SEND_QUEUED_RETRY_MS`) e o watchdog redirige — e o cron não a toca: falhá-la
 * brigaria com essa retentativa e perderia mensagem que ia sair.
 *
 * Aqui não há ambiguidade: o canal acabou de devolver o id EXATO da mensagem que
 * mandamos. Casa por id, nunca por proximidade.
 *
 * QUAIS formas o mesmo id pode ter é conhecimento do CANAL, não de quem envia —
 * então os candidatos chegam prontos, de `adapter.echoExternalIds`. Um canal
 * simétrico não implementa o método e o chamador cai no próprio `externalId`.
 *
 * O escopo é deliberadamente estreito — mesma conversa e só o que nasceu de
 * `external_device`. O bare pode colidir entre mensagens diferentes (garantia do
 * WhatsApp, não nossa); restringir mantém o estrago de uma colisão dentro do
 * único lugar onde ela seria de fato a nossa mensagem, e impede de apagar linha
 * do próprio CRM.
 */
async function removerEcoDoProprioEnvio(
  supabase: SB,
  organizationId: string,
  conversationId: string,
  minhaLinhaId: string,
  externalId: string | null,
  candidatos: string[],
): Promise<void> {
  if (!externalId || candidatos.length === 0) return;

  // BLINDADO DE PROPÓSITO. Esta chamada roda dentro do `try` do envio, e a
  // mensagem JÁ SAIU quando chegamos aqui: deixar uma exceção subir faria o
  // `catch` de baixo marcar como `failed` uma mensagem que o cliente recebeu —
  // trocar uma duplicata visível por um status mentiroso. O pior caso aceitável
  // é não conseguir remover, que é exatamente o mundo de antes desta função.
  try {
    const { error } = await supabase
      .from("messages")
      .delete()
      .eq("organization_id", organizationId)
      .eq("conversation_id", conversationId)
      .eq("sent_via", "external_device")
      .in("external_id", candidatos)
      // ⚠️ SEGUNDA CAMADA, SEM COBERTURA POSSÍVEL — escrito porque medi: trocar
      // este `neq` por um que nunca casa deixa a suíte VERDE. O filtro de
      // `sent_via` acima já exclui a linha deste envio (que nasce `user`/`ai`,
      // nunca `external_device`), então nenhum teste alcança esta cláusula.
      // Fica porque o desfecho que ela impede é o pior que esta função poderia
      // produzir: apagar a própria mensagem que acabou de ser entregue. Quem
      // mexer no filtro de cima não vai ser avisado por teste nenhum.
      .neq("id", minhaLinhaId);
    if (error)
      console.error("[messages.send] não consegui remover o eco do próprio envio", error.message);

    // O LIMITE CONHECIDO de `wahaEchoExternalIds` (@lid × @c.us): o composto que
    // construímos usa o chat do ENVIO, e o NOWEB pode ecoar com o outro formato
    // do mesmo contato — medido em 06/10/2026: envio para `…@lid`, eco
    // `true_5513…@c.us_3EB0…`. O id bare do WhatsApp é único (20+ caracteres
    // aleatórios), então casar pelo SUFIXO `_<bare>` alcança qualquer formato
    // de chat sem alcançar outra mensagem. Só para id composto (`<fromMe>_<chat>_<id>`) do canal.
    const bare = externalId.slice(externalId.lastIndexOf("_") + 1);
    if (bare.length >= 16 && candidatos.some((c) => c.startsWith("true_"))) {
      const { error: erroSufixo } = await supabase
        .from("messages")
        .delete()
        .eq("organization_id", organizationId)
        .eq("conversation_id", conversationId)
        .eq("sent_via", "external_device")
        .like("external_id", `%\\_${bare}`)
        .neq("id", minhaLinhaId);
      if (erroSufixo)
        console.error("[messages.send] não consegui remover o eco por sufixo", erroSufixo.message);
    }
  } catch (err) {
    console.error(
      "[messages.send] a remoção do eco lançou",
      err instanceof Error ? err.message : err,
    );
  }
}

const MSG_COLS =
  "id, organization_id, conversation_id, channel_session_id, contact_id, external_id, type, direction, status, ack, error_code, error_message, body, media_url, media_mime, media_size_bytes, media_storage_path, media_library_item_id, media_derived_text, media_derived_status, sent_via, sent_by_user_id, sent_at, delivered_at, read_at, metadata, edited_at, revoked_at, reply_to_message_id, created_at, updated_at";

function actorAuditPayload(actor: Actor): {
  actorUserId: string | null;
  metadataActor: Record<string, unknown>;
} {
  if (actor.type === "user") {
    return { actorUserId: actor.id, metadataActor: { actor_type: "user" } };
  }
  return {
    actorUserId: null,
    metadataActor: {
      actor_type: actor.type,
      actor_id: actor.id,
      ...(actor.type === "ai_agent" && actor.api_token_id
        ? { actor_api_token_id: actor.api_token_id }
        : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// list
// ---------------------------------------------------------------------------

interface MsgCursorPayload {
  sent_at: string;
  id: string;
}

function encodeMsgCursor(p: MsgCursorPayload): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}
function decodeMsgCursor(raw: string): MsgCursorPayload | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as MsgCursorPayload;
    if (typeof parsed.id !== "string" || typeof parsed.sent_at !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface ListMessagesResult {
  messages: Message[];
  cursor: string | null;
  has_more: boolean;
}

export async function listMessagesHandler(
  supabase: SB,
  ctx: HandlerCtx,
  conversationId: string,
  q: ListMessagesQuery,
): Promise<ListMessagesResult> {
  // A CONSULTA VAI DO MAIS NOVO PARA O MAIS VELHO — de propósito.
  //
  // Antes era `ascending: true`: a primeira página trazia as `limit` mensagens
  // MAIS ANTIGAS da conversa, e as novas ficavam atrás do cursor. Numa conversa
  // com mais mensagens que o limite (50, o padrão), o atendente simplesmente
  // NÃO VIA o que acabou de chegar — a tela travava num ponto do passado e não
  // se mexia mais, por mais que o cliente escrevesse.
  //
  // Medido numa instalação real: conversa com 64 mensagens: a tela parava na
  // #50 (16:15) e as 14 seguintes (16:20 → 16:48) eram invisíveis, embora
  // gravadas. E piora com o uso: quanto mais se conversa com alguém, mais
  // mensagens novas somem. Num CRM de WhatsApp, é a conversa mais importante
  // que fica pior.
  //
  // Chat lê de baixo para cima: o padrão certo é buscar as ÚLTIMAS N e paginar
  // para trás ao rolar. O cursor, portanto, passa a andar para o passado
  // (`lt`), e não mais para o futuro.
  let query = supabase
    .from("messages")
    .select(MSG_COLS)
    .eq("conversation_id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .order("sent_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(q.limit + 1);

  if (q.cursor) {
    const c = decodeMsgCursor(q.cursor);
    if (!c) {
      throw new ApiError(
        400,
        "invalid_cursor",
        undefined,
        ctx.requestId,
        traduzir("Cursor inválido.", ctx.idioma ?? "pt-BR"),
      );
    }
    query = query.or(`sent_at.lt.${c.sent_at},and(sent_at.eq.${c.sent_at},id.lt.${c.id})`);
  }

  const { data, error } = await query;
  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }

  const rows = (data ?? []) as unknown as Message[];
  const hasMore = rows.length > q.limit;
  const page = hasMore ? rows.slice(0, q.limit) : rows;

  // Em ordem decrescente, o ÚLTIMO da página é o mais antigo dela — é dele que
  // sai o cursor, porque a próxima página é a que vem ANTES no tempo.
  const oldest = page[page.length - 1];
  const cursor =
    hasMore && oldest ? encodeMsgCursor({ sent_at: oldest.sent_at, id: oldest.id }) : null;

  // A RESPOSTA continua cronológica (antigo → novo), igual a antes: o consumidor
  // renderiza de cima para baixo sem mudar nada. O que mudou foi QUAIS mensagens
  // entram na página, não a ordem em que saem.
  return { messages: page.slice().reverse(), cursor, has_more: hasMore };
}

// ---------------------------------------------------------------------------
// send
// ---------------------------------------------------------------------------

function previewFrom(input: {
  body?: string;
  media_url?: string;
  media_storage_path?: string;
  media_library_item_id?: string;
  type?: string;
}): string {
  if (input.body) return previaDaMensagem(input.body, input.type ?? "text");
  if (input.media_url || input.media_storage_path || input.media_library_item_id)
    return previaDaMensagem(null, input.type ?? "media");
  return "";
}

/**
 * Lê o item da biblioteca com o admin client, SEMPRE pela org da conversa, e
 * confere o termo agora: a tela e o prompt também avisam, mas a trava é aqui.
 * O caminho que sai é o gravado no item, filtrado por `variantesDoItem`.
 */
async function resolverMidiaDaBiblioteca(
  orgId: string,
  itemId: string,
  contactId: string,
  pedida: "A" | "B" | undefined,
  requestId: string,
): Promise<{ variante: Variante; type: "image" | "video" }> {
  const { data, error } = await createAdminClient()
    .from("media_library_items")
    .select("id, contains_person, consent_signed_at, consent_expires_at, consent_revoked_at, variants")
    .eq("organization_id", orgId)
    .eq("id", itemId)
    .maybeSingle();
  if (error) throw new ApiError(500, "internal_error", undefined, requestId, error.message);
  if (!data) throw new ApiError(422, "media_not_found", undefined, requestId, "Mídia não encontrada na biblioteca.");
  const linha = data as {
    contains_person: boolean;
    consent_signed_at: string | null;
    consent_expires_at: string | null;
    consent_revoked_at: string | null;
    variants: unknown;
  };
  // Só imagem e vídeo saem por aqui; variante de outro tipo conta como sem arquivo.
  const variants = variantesDoItem(linha.variants, orgId, itemId).filter((v) => tipoDaMidia(v.mime));
  const situacao = situacaoDaMidia({ ...linha, variants }, hojeNaClinica());
  const variante = situacao === "pronta" ? escolherVariante(variants, contactId, pedida) : null;
  if (!variante) {
    const s = situacao === "pronta" ? "arquivo_ausente" : situacao;
    throw new ApiError(
      422,
      "media_not_ready",
      { situacao: s },
      requestId,
      `Esta mídia não pode ser enviada agora: ${SITUACAO_LEGIVEL[s]}.`,
    );
  }
  return { variante, type: tipoDaMidia(variante.mime)! };
}

/**
 * Atendente respondeu manualmente → IA fica quieta nesta conversa por uma janela,
 * renovada a cada mensagem humana (sliding window). Sem isto, a IA só "parecia" quieta
 * por coincidência de timing (nenhum turno novo disparado) e voltava a responder junto
 * com o humano assim que o cliente mandava a próxima mensagem — `isLeadInHandoff`
 * (lib/agent-engine/agent/human-handoff.ts) só olhava `force_human`/`bot_silenced_until`,
 * e nenhum envio manual tocava nenhum dos dois.
 *
 * O tamanho da janela é o ajuste da organização (padrão 5 min, ou o fim do dia
 * seguinte com `atendimento.ia_volta_apos_equipe`), o mesmo que a resposta pelo
 * celular usa: `lib/escalacao/pausa-por-resposta-humana.ts`.
 *
 * Postgres 'infinity' (handoff permanente — regex/tool/orquestrador) chega do PostgREST
 * como o literal texto "infinity", que `new Date(...)` não parseia. Nunca encurtar isso
 * para uma janela finita: se já está travado pra sempre, este helper não mexe.
 */
function extendBotSilence(current: string | null, candidate: Date): string | undefined {
  if (current === "infinity") return undefined;
  if (current && new Date(current) >= candidate) return undefined;
  return candidate.toISOString();
}

/**
 * A linha de assinatura deste envio, ou `null`. Assina atendente (`user`) e IA
 * (`ai_agent`); integração por token, automação e a sequência de follow-up do
 * CRM (`api_token`/`webhook_source`) e o lembrete transacional da agenda
 * (`meetingDelivery`) ficam de fora. Nunca lança: a assinatura não pode
 * derrubar um envio — na dúvida, a mensagem sai sem nome.
 */
async function assinaturaDoEnvio(supabase: SB, ctx: HandlerCtx): Promise<string | null> {
  const origem = ctx.actor.type === "user" ? "user" : ctx.actor.type === "ai_agent" && !ctx.meetingDelivery ? "ai" : null;
  if (!origem) return null;
  try {
    const { data } = await supabase
      .from("organizations")
      .select("settings")
      .eq("id", ctx.organization_id)
      .maybeSingle();
    const config = configAssinatura((data as { settings?: unknown } | null)?.settings);
    if (origem === "ai") return linhaDeAssinatura(config, "ai");
    if (!config.humanos) return null;
    const nome = (await nomesDosAtendentes([ctx.actor.id])).get(ctx.actor.id) ?? null;
    return linhaDeAssinatura(config, "user", nome);
  } catch {
    return null;
  }
}

/**
 * Formato de `ai_agents.id`. Envio de sistema põe TEXTO FIXO no `id` do ator
 * ('agent-engine', 'agent-engine:meet-delivery', 'handoff-orchestrator'):
 * isso não é agente, e nem se consulta.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * O nome do agente de IA que envia, para o balão mostrar "IA · <nome>" (#3649).
 * O balão não faz join: o nome viaja GRAVADO na linha, como `ai_actor_id`.
 * `agent_id` vence `id`: o runtime nativo põe o RUN no `id` e o agente em
 * `agent_id`; o motor do turno põe o agente no `id`. O filtro por organização
 * não é redundância: este handler também roda com service role.
 * Nunca lança: na dúvida, o balão diz só "IA".
 * Portado do projeto original (DeskcommCRM, PR #3665 de @webtecnica).
 */
async function nomeDoAgenteDoEnvio(supabase: SB, ctx: HandlerCtx): Promise<string | null> {
  if (ctx.actor.type !== "ai_agent") return null;
  const id = ctx.actor.agent_id ?? ctx.actor.id;
  if (!UUID.test(id)) return null;
  try {
    const { data, error } = await supabase
      .from("ai_agents")
      .select("name")
      .eq("organization_id", ctx.organization_id)
      .eq("id", id)
      .maybeSingle();
    // Só o erro DEVOLVIDO avisa; o lançado cai calado no catch (dublês de
    // teste lançam ao ver tabela que não conhecem).
    if (error) {
      logger.warn("[messages.send] nome do agente não lido", {
        organization_id: ctx.organization_id,
        error: error.message,
      });
    }
    const nome = (data as { name?: unknown } | null)?.name;
    return typeof nome === "string" && nome.trim() ? nome.trim() : null;
  } catch {
    return null;
  }
}

/**
 * A marca de quem ADIOU um envio antes do provedor (corte da agenda). Ao
 * contrário de `queued_reason`, o vigia (`redriveQueued`) não a lê: só o replay
 * do mesmo envio a leva (porte do upstream #6722).
 */
const CHAVE_DO_ADIAMENTO = "adiado_sem_envio";

/**
 * A TRAVA do replay (#6722), o mesmo protocolo do vigia (`redriveQueued`,
 * `lib/agent-engine/edge/crm/session-reconciler.ts`): tirar a marca de espera
 * num UPDATE condicionado a ela É o claim. Só leva quem tira; o outro lê zero
 * linhas e não manda. Sem marca, a linha é um envio em voo, um que saiu e não
 * foi marcado, ou uma que o vigia já levou. Envio em dobro é pior que não-envio.
 */
async function travarLinhaQueEspera(supabase: SB, m: Message, requestId: string): Promise<Message | null> {
  const metadata = (m.metadata ?? {}) as Record<string, unknown>;
  const marca =
    metadata.queued_reason != null ? "queued_reason" : metadata[CHAVE_DO_ADIAMENTO] != null ? CHAVE_DO_ADIAMENTO : null;
  if (marca === null) return null;
  const { data, error } = await supabase
    .from("messages")
    .update({
      metadata: Object.fromEntries(
        Object.entries(metadata).filter(([k]) => k !== "queued_reason" && k !== CHAVE_DO_ADIAMENTO),
      ),
    })
    .eq("organization_id", m.organization_id)
    .eq("id", m.id)
    .eq("status", "queued")
    .is("external_id", null)
    .not(`metadata->>${marca}`, "is", null)
    .select(MSG_COLS)
    .maybeSingle();
  // Erro: a marca fica, e a linha segue de quem a levar depois. Lançar é o que
  // o agente lê como transiente.
  if (error) throw new ApiError(500, "internal_error", undefined, requestId, "Não foi possível travar a mensagem para o reenvio.");
  return (data as unknown as Message | null) ?? null;
}

/**
 * O envio adiado pela agenda não saiu: marca a linha para o replay do mesmo
 * envio levá-la. Sem a marca, ela fica `queued` para a Central.
 */
async function reservarAoReplay(supabase: SB, m: Message, requestId: string): Promise<void> {
  const { error } = await supabase
    .from("messages")
    .update({ metadata: { ...((m.metadata ?? {}) as Record<string, unknown>), [CHAVE_DO_ADIAMENTO]: true } })
    .eq("organization_id", m.organization_id)
    .eq("id", m.id)
    .eq("status", "queued")
    .is("external_id", null)
    .select("id")
    .maybeSingle();
  if (error) {
    logger.warn("messages.send.adiamento_nao_reservado", { message_id: m.id, request_id: requestId, motivo: error.message });
  }
}

export async function sendMessageHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: SendMessageInput,
): Promise<Message> {
  if (ctx.meetingDelivery) await assertMeetingDeliverySupabase(supabase, ctx.meetingDelivery);
  if (ctx.approvedReply) await assertApprovedReplySupabase(supabase, ctx.approvedReply);
  if (ctx.agentOperation) await assertAgentOperationSupabase(supabase, ctx.agentOperation);
  if (ctx.proactiveContext) await assertAgendaEffectSupabase(supabase, ctx.proactiveContext);
  await guardAgendaEffect();
  ctx = { ...ctx, serviceBoundary: ctx.serviceBoundary ?? currentExecutionBoundary() };
  if (ctx.serviceBoundary) {
    if (
      ctx.serviceBoundary.organization_id !== ctx.organization_id ||
      ctx.serviceBoundary.conversation_id !== input.conversation_id
    )
      throw new StaleServiceBoundaryError();
    await assertServiceBoundarySupabase(supabase, ctx.serviceBoundary, ctx.regraDaFronteira);
  }
  // `archived_at` entra pelo helper tolerante porque este é O caminho de saída do
  // sistema inteiro (UI, automação, MCP e o agente passam por aqui): num clone que
  // subiu o código sem a migration 0106, pedir a coluna direto derrubaria TODO
  // envio com 42703. Sem a coluna, nada está arquivado — e a consulta sem ela é a
  // consulta certa (ver lib/channels/archived).
  const convSelect = (comArchived: boolean) =>
    `id, organization_id, contact_id, channel_session_id, is_group, group_chat_id, bot_silenced_until, assigned_to_user_id, provider_conversation_id, last_inbound_at, contacts:contact_id(phone_number, wa_identity, wa_lid, is_blocked, inbox_hidden_at), channel_sessions:channel_session_id(${CHANNEL_SESSION_REF_COLUMNS}, status${comArchived ? `, ${ARCHIVED_AT}` : ""})`;
  //
  // O filtro por `organization_id` NÃO é redundância com a RLS — é a única
  // proteção que existe na metade dos chamadores. Este handler é a porta de
  // saída de TODOS eles, e eles se dividem em dois mundos:
  //
  //   - rota REST com sessão de navegador → client de RLS, a policy basta;
  //   - servidor MCP (lib/mcp/server.ts:41) e rota REST por `Bearer dsk_…`
  //     (lib/api/auth-dual.ts) → `createAdminClient()`, SERVICE ROLE, que
  //     bypassa RLS. Aqui não há policy nenhuma no caminho.
  //
  // Sem o filtro, um chamador de service-role com a org A passava um
  // `conversation_id` da org B e a linha VINHA — e daí em diante todo o resto
  // usa `c.organization_id`, a org da VÍTIMA: a mensagem era inserida na
  // conversa dela e enviada pelo canal dela. Medido, não deduzido:
  // `tests/invariants/envio-nao-alcanca-conversa-de-outro-tenant.test.ts`
  // (anti-pattern 10 do CLAUDE.md).
  const { data: conv, error: convErr } = await queryTolerantToMissingArchived(
    () =>
      supabase
        .from("conversations")
        .select(convSelect(true))
        .eq("id", input.conversation_id)
        .eq("organization_id", ctx.organization_id)
        .maybeSingle(),
    () =>
      supabase
        .from("conversations")
        .select(convSelect(false))
        .eq("id", input.conversation_id)
        .eq("organization_id", ctx.organization_id)
        .maybeSingle(),
  );

  if (convErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, convErr.message);
  }
  if (!conv) {
    throw new ApiError(
      404,
      "not_found",
      undefined,
      ctx.requestId,
      traduzir("Conversa não encontrada.", ctx.idioma ?? "pt-BR"),
    );
  }

  type Joined = {
    id: string;
    organization_id: string;
    contact_id: string;
    channel_session_id: string;
    is_group: boolean;
    group_chat_id: string | null;
    bot_silenced_until: string | null;
    /** O responsável pela conversa: a resposta DELE cala a IA até a devolução. */
    assigned_to_user_id?: string | null;
    /** Thread do provider, quando ele endereça por thread própria (migration 0132). */
    provider_conversation_id: string | null;
    /** Última mensagem do cliente: é dela que a janela da Meta conta. */
    last_inbound_at: string | null;
    contacts: {
      phone_number: string | null;
      wa_identity: string | null;
      wa_lid: string | null;
      is_blocked: boolean;
      inbox_hidden_at?: string | null;
    } | null;
    channel_sessions: (ChannelSessionRef & { status: string; archived_at?: string | null }) | null;
  };
  const c = conv as unknown as Joined;

  if (c.contacts?.is_blocked) {
    throw new ApiError(
      403,
      "forbidden",
      undefined,
      ctx.requestId,
      traduzir("Contato bloqueou o atendimento.", ctx.idioma ?? "pt-BR"),
    );
  }

  // CONTATO OCULTO DO INBOX (migration 0372): nenhum envio AUTOMÁTICO sai para
  // ele — IA, follow-up, automação, campanha, agente por MCP. É a porta de saída
  // de todos eles, e por isso a última trava. Quem atende em pessoa (`user`)
  // continua escrevendo: ocultar tira da fila, não proíbe a conversa.
  if (ctx.actor.type !== "user" && contatoEstaOculto(c.contacts)) {
    throw new ApiError(
      403,
      "forbidden",
      undefined,
      ctx.requestId,
      traduzir("Contato oculto das Conversas: mensagem automática não sai para ele.", ctx.idioma ?? "pt-BR"),
    );
  }

  // ─── A janela de 24h, ANTES de qualquer linha nascer ─────────────────────
  //
  // Porte de melgarafael/DeskcommCRM #1677 (só a recusa). No canal oficial,
  // texto livre só sai enquanto o cliente escreveu nas últimas 24h; fora disso
  // só modelo aprovado, e a plataforma recusa com 131047. Antes a rota
  // respondia 201, a linha virava `sent` e a recusa chegava DEPOIS, pelo
  // webhook: quem integra registrava "enviado" e o cliente nunca recebia.
  //
  // Só quem chega POR TOKEN (`api_token` e `ai_agent`): a tela já trava o
  // composer com a mesma régua, e automação/follow-up seguem com o contrato de
  // antes. `regra === "modelo"` deixa o Instagram (janela de 7 dias, recusa
  // terminal própria logo abaixo) exatamente como estava.
  if (
    (ctx.actor.type === "api_token" || ctx.actor.type === "ai_agent") &&
    input.type !== "template"
  ) {
    const janela = estadoDaJanela(
      c.channel_sessions?.provider ?? DEFAULT_CHANNEL_PROVIDER,
      c.last_inbound_at,
      new Date(),
    );
    if (janela.tipo === "fechada" && janela.regra === "modelo") {
      throw new ApiError(
        422,
        "janela_fechada",
        {
          codigo: "janela_fechada",
          // `null` = o cliente nunca escreveu: não houve abertura.
          ultima_mensagem_do_cliente: c.last_inbound_at,
          use: "template",
          codigo_plataforma: "131047",
        },
        ctx.requestId,
        traduzir(
          "Janela de 24 horas fechada: texto livre é recusado pela plataforma (131047). Envie um modelo aprovado ou aguarde o cliente escrever.",
          ctx.idioma ?? "pt-BR",
        ),
      );
    }
  }

  if (
    input.media_storage_path &&
    !isMediaPathOwnedBy(input.media_storage_path, c.organization_id, c.id)
  ) {
    throw new ApiError(
      422,
      "invalid_media_path",
      undefined,
      ctx.requestId,
      "media_storage_path fora da conversa.",
    );
  }

  let midiaDaBiblioteca: { variante: Variante; type: "image" | "video" } | null = null;
  if (input.media_library_item_id) {
    // O schema já recusa os dois; a checagem fica aqui para quem chama o
    // handler sem passar pelo schema (agente, automação).
    if (input.media_storage_path) {
      throw new ApiError(
        422,
        "validation_error",
        undefined,
        ctx.requestId,
        "Envie o arquivo da conversa ou o item da biblioteca, não os dois.",
      );
    }
    try {
      midiaDaBiblioteca = await resolverMidiaDaBiblioteca(
        c.organization_id,
        input.media_library_item_id,
        c.contact_id,
        input.media_variant,
        ctx.requestId,
      );
    } catch (err) {
      // Envio do agente: `internalMessageId` vem em TODO envio dele, não só no
      // replay. Na primeira tentativa a linha ainda não existe e o update não
      // acha nada; no replay a linha `queued` deste id existe e nunca mais vai
      // sair — sem isto ficaria presa em queued para sempre.
      if (ctx.internalMessageId && err instanceof ApiError && err.status === 422) {
        await supabase
          .from("messages")
          .update({ status: "failed", error_code: err.code, error_message: err.message })
          .eq("organization_id", c.organization_id)
          .eq("id", ctx.internalMessageId)
          .eq("status", "queued");
      }
      throw err;
    }
    // O tipo é o do arquivo: o do chamador é ignorado em todo o resto do envio.
    // Exceção: o MODELO aprovado com a mídia no cabeçalho (passo de mídia do
    // follow-up fora das 24h) continua modelo — a mídia vai como link do cabeçalho.
    if (input.type !== "template") input = { ...input, type: midiaDaBiblioteca.type };
  }

  let outboundBody = input.body ?? null;
  let outboundMetadata: Record<string, unknown> = { ...(input.metadata ?? {}) };

  // Assinatura do emissor (opt-in por organização, desligada por padrão). Entra
  // SÓ no texto que vai ao canal; `messages.body` guarda o que foi escrito.
  // Portado do projeto original (DeskcommCRM, PR #2079 de @webtecnica).
  // O nome do agente (#3665) é lido JUNTO, em paralelo, e vai só para a
  // metadata da linha: nunca entra no texto do canal.
  const [assinatura, nomeDoAgente] = await Promise.all([
    assinaturaDoEnvio(supabase, ctx),
    nomeDoAgenteDoEnvio(supabase, ctx),
  ]);
  const corpoDoCanal = (texto: string | null): string | null => aplicarAssinatura(assinatura, texto) ?? null;

  if (input.type === "contact") {
    const sharedId = input.metadata?.shared_contact_id;
    const inline = input.metadata?.shared_contact;

    if (typeof sharedId === "string" && sharedId.length > 0) {
      const { data: shared, error: sharedErr } = await supabase
        .from("contacts")
        .select("id, display_name, name, phone_number, is_anonymized, is_blocked")
        .eq("id", sharedId)
        .eq("organization_id", ctx.organization_id)
        .maybeSingle();
      if (sharedErr) {
        throw new ApiError(500, "internal_error", undefined, ctx.requestId, sharedErr.message);
      }
      if (!shared) {
        throw new ApiError(
          404,
          "not_found",
          undefined,
          ctx.requestId,
          traduzir("Contato não encontrado.", ctx.idioma ?? "pt-BR"),
        );
      }
      const row = shared as {
        id: string;
        display_name: string | null;
        name: string | null;
        phone_number: string | null;
        is_anonymized: boolean;
        is_blocked: boolean;
      };
      if (row.is_anonymized) {
        throw new ApiError(
          422,
          "contact_anonymized",
          undefined,
          ctx.requestId,
          traduzir("Contato anonimizado não pode ser compartilhado.", ctx.idioma ?? "pt-BR"),
        );
      }
      if (!row.phone_number) {
        throw new ApiError(
          422,
          "missing_phone_number",
          undefined,
          ctx.requestId,
          traduzir("Contato sem telefone para envio como cartão.", ctx.idioma ?? "pt-BR"),
        );
      }
      const displayName = nomeDoContato(row) ?? row.phone_number;
      outboundBody = displayName;
      outboundMetadata = {
        ...outboundMetadata,
        shared_contact: {
          contact_id: row.id,
          name: displayName,
          phone_number: row.phone_number,
        },
      };
    } else if (inline && typeof inline === "object" && !Array.isArray(inline)) {
      const o = inline as Record<string, unknown>;
      const rawPhone = typeof o.phone_number === "string" ? o.phone_number : "";
      const phone = parseDialablePhone(rawPhone);
      if (!phone) {
        throw new ApiError(
          422,
          "invalid_payload",
          undefined,
          ctx.requestId,
          traduzir("Telefone inválido para envio como cartão.", ctx.idioma ?? "pt-BR"),
        );
      }
      const nameRaw = typeof o.name === "string" ? o.name.trim() : "";
      const displayName = nameRaw || phone;
      outboundBody = displayName;
      outboundMetadata = {
        ...outboundMetadata,
        shared_contact: { name: displayName, phone_number: phone },
      };
    } else {
      throw new ApiError(
        422,
        "invalid_payload",
        undefined,
        ctx.requestId,
        traduzir(
          "Informe metadata.shared_contact_id ou metadata.shared_contact com telefone.",
          ctx.idioma ?? "pt-BR",
        ),
      );
    }
  }

  const now = new Date().toISOString();
  // ─── A CITAÇÃO, e a checagem que ela obriga ────────────────────────────────
  //
  // O id da citada vem do CLIENTE. Sem confirmar que ela é da MESMA conversa,
  // alguém poderia citar uma mensagem de outra conversa — e a citação é
  // renderizada com o texto, então isso vaza conteúdo de um atendimento para
  // dentro de outro. O filtro de conversa é o que fecha isso; o de organização
  // vem de brinde por `conversation_id` já ser desta org.
  //
  // Recusar em silêncio (citar nada) seria pior que recusar alto: quem clicou
  // "responder" veria a mensagem sair sem o fio e não saberia por quê.
  let citada: { id: string; external_id: string | null } | null = null;
  // O id que a citação manda ao CANAL. É o `external_id`, exceto quando a
  // ingestão gravou a forma canônica e guardou ao lado a que o canal entregou
  // (`metadata.external_id_original`): remontar a partir da canônica pode errar
  // o chat, e aí a citação aponta para uma mensagem que não existe.
  let idDaCitadaNoCanal: string | null = null;
  if (input.reply_to_message_id) {
    const { data: alvo } = await supabase
      .from("messages")
      .select("id, external_id, metadata")
      .eq("id", input.reply_to_message_id)
      .eq("organization_id", ctx.organization_id)
      .eq("conversation_id", c.id)
      .maybeSingle();

    if (!alvo) {
      throw new ApiError(
        422,
        "validation_error",
        undefined,
        ctx.requestId,
        traduzir("A mensagem citada não é desta conversa.", ctx.idioma ?? "pt-BR"),
      );
    }
    citada = alvo as { id: string; external_id: string | null };
    const original = (alvo as { metadata?: Record<string, unknown> | null }).metadata?.external_id_original;
    idDaCitadaNoCanal = typeof original === "string" ? original : citada.external_id;
  }

  // `ai_actor_name` é escrito SÓ aqui (#3649). O do chamador é descartado:
  // `metadata` é entrada da API, e o balão mostra o nome como verdade. A chave
  // só existe quando um agente foi resolvido; quem diz se a IA falou continua
  // sendo `ai_actor_id` (`ehFalaDaIa`, lib/ai/handoff/aviso-ao-lead.ts).
  const { ai_actor_name: _doChamador, ...metadataDoChamador }: Record<string, unknown> =
    input.metadata ?? {};
  // O nome que a PESSOA deu ao arquivo. O caminho no bucket nasce
  // `out-<uuid>.<ext>`, então não há nome legível nele; este é o único que
  // sobra. Gravado na linha porque o balão lê `metadata.media_filename`; sem
  // isso o histórico mostraria o nome aleatório. `null` quando o envio não traz
  // nome (token que só manda o storage_path): o balão segue com o rótulo de
  // sempre. Portado do projeto original (DeskcommCRM, PR #4484 de @webtecnica).
  const nomeOriginalDoAnexo = input.media_storage_path
    ? nomeDeArquivoLimpo(input.media_filename)
    : null;
  const insertRow = {
    ...(ctx.internalMessageId ? { id: ctx.internalMessageId } : {}),
    organization_id: c.organization_id,
    // Guardado mesmo quando o canal não sabe citar: o fio existe no NOSSO
    // histórico de qualquer jeito, e é o que a tela desenha.
    reply_to_message_id: citada?.id ?? null,
    conversation_id: c.id,
    channel_session_id: c.channel_session_id,
    contact_id: c.contact_id,
    type: input.type,
    direction: "outbound" as const,
    status: "queued",
    body: input.body ?? null,
    media_url: input.media_url ?? null,
    media_mime: midiaDaBiblioteca?.variante.mime ?? input.media_mime ?? null,
    media_storage_path: input.media_storage_path ?? null,
    media_size_bytes: midiaDaBiblioteca?.variante.size_bytes ?? input.media_size_bytes ?? null,
    media_library_item_id: input.media_library_item_id ?? null,
    sent_via: ctx.actor.type !== "user" ? ("ai" as const) : ("user" as const),
    sent_by_user_id: ctx.actor.type === "user" ? ctx.actor.id : null,
    // O áudio da equipe em GRUPO não vira texto: `skipped` é o desfecho
    // terminal de quem desistiu de propósito, e é o que tira o "Transcrevendo…"
    // do balão (portado do projeto original, DeskcommCRM PR #5585 de mbiero).
    ...(c.is_group && input.type === "audio" && ctx.actor.type === "user"
      ? { media_derived_status: "skipped" }
      : {}),
    sent_at: now,
    metadata: {
      ...metadataDoChamador,
      // Depois do `metadata` do chamador de propósito: o nome do arquivo é dado
      // do ENVIO, e o cliente da API não o sobrescreve por metadata.
      ...(nomeOriginalDoAnexo ? { media_filename: nomeOriginalDoAnexo } : {}),
      ...(ctx.actor.type === "ai_agent" ? { ai_actor_id: ctx.actor.id } : {}),
      ...(nomeDoAgente ? { ai_actor_name: nomeDoAgente } : {}),
      ...(midiaDaBiblioteca ? { media_variant: midiaDaBiblioteca.variante.key } : {}),
    },
  };

  // A IA não grava a linha de saída depois de perder o turno (#2541).
  await guardServiceEffect();
  let { data: created, error: insErr } = await supabase
    .from("messages")
    .insert(insertRow)
    .select(MSG_COLS)
    .single();

  // Replay do mesmo envio (23505 no id interno): o pedido de transcrição já
  // saiu na primeira passada, e repeti-lo pagaria a mesma leitura duas vezes.
  let ehReplay = false;
  if (insErr?.code === "23505" && ctx.internalMessageId) {
    ehReplay = true;
    const existing = await supabase
      .from("messages")
      .select(MSG_COLS)
      .eq("organization_id", ctx.organization_id)
      .eq("id", ctx.internalMessageId)
      .eq("conversation_id", input.conversation_id)
      .single();
    if (existing.error) throw new Error("inline_message_identity_mismatch");
    created = existing.data;
    insErr = null;
    if (
      ["sent", "delivered", "read", "failed"].includes(
        String((created as unknown as Message).status),
      )
    )
      return created as unknown as Message;
    // A linha ainda não saiu: o replay a TRAVA antes de mandar, como o vigia
    // (#6722). Sem a trava, outro dono (vigia ou o próprio primeiro envio)
    // pode estar no provedor com ela — devolve sem mandar; o `queued` faz o
    // agente reagendar.
    if (!ctx.linhaJaTravada) {
      const travada = await travarLinhaQueEspera(supabase, created as unknown as Message, ctx.requestId);
      if (!travada) return created as unknown as Message;
      created = travada as unknown as typeof created;
    }
  }
  if (insErr || !created) {
    throw new ApiError(
      500,
      "internal_error",
      undefined,
      ctx.requestId,
      insErr?.message ?? "insert_failed",
    );
  }
  let message = created as unknown as Message;

  // O áudio que a equipe gravou vira texto como o do cliente (ver
  // `pedeTranscricaoDoAudioEnviado`): um evento em `event_log`, consumido pelo
  // `media-derive-worker` de sempre. Pedido ANTES do envio ao canal, porque a
  // leitura é do arquivo no bucket e não depende de o canal aceitar. Não espera
  // nem derruba o envio. A transcrição fica na linha (balão da equipe e
  // histórico da IA); não é enviada ao cliente.
  if (
    !ehReplay &&
    !c.is_group &&
    pedeTranscricaoDoAudioEnviado({
      type: message.type,
      mediaStoragePath: message.media_storage_path,
      sentVia: message.sent_via,
      jaTemTexto: message.media_derived_status === "ready",
    })
  ) {
    void supabase
      .rpc("emit_event", {
        p_event_type: "media.derive_requested",
        p_entity_kind: "message",
        p_entity_id: message.id,
        p_payload: { message_id: message.id },
        p_metadata: { source: "inbox_outbound_audio", request_id: ctx.requestId },
        p_organization_id: c.organization_id,
      })
      .then(({ error }) => {
        if (error)
          logger.warn("[messages.send] pedido de transcrição do áudio da equipe falhou", {
            code: error.code,
            organization_id: c.organization_id,
            message_id: message.id,
          });
      });
  }

  // O canal vem da SESSÃO (migration 0087), não de um literal. O fallback só
  // alcança o caso em que o embed não trouxe a sessão — impossível hoje
  // (`conversations.channel_session_id` é NOT NULL com FK ON DELETE RESTRICT),
  // e ainda assim mantido para não trocar o desfecho desse ramo defensivo.
  const provider = c.channel_sessions?.provider ?? DEFAULT_CHANNEL_PROVIDER;
  const adapter = getAdapter(provider);
  const chatId = adapter.resolveRecipient({
    isGroup: c.is_group,
    groupChatId: c.group_chat_id,
    phoneNumber: c.contacts?.phone_number,
    waIdentity: c.contacts?.wa_identity,
    waLid: c.contacts?.wa_lid,
    providerConversationId: c.provider_conversation_id,
  });
  const caps = capabilitiesOf(provider);

  // Recusas que o servidor decide ANTES de falar com o canal. A tela também
  // avisa, mas quem garante é aqui: MCP, automação e follow-up não passam pela
  // tela. `null` = pode seguir.
  let recusa: { code: string; message: string } | null = null;
  let etiquetaHumana = false;
  if (!caps.iaResponde && ctx.actor.type !== "user") {
    // Canal onde a IA não responde (o Instagram: a etiqueta HUMAN_AGENT é
    // promessa de que GENTE escreveu). Agente e automação param aqui. O
    // follow-up é a exceção: sai dentro da janela automática, sem etiqueta.
    if (ctx.origemDoEnvio !== "followup" || caps.janelaAutomaticaMs === null) {
      recusa = { code: "envio_automatico_indisponivel", message: "Este canal só aceita resposta da equipe." };
    } else if (!automaticoPodeEnviar(provider, c.last_inbound_at, new Date())) {
      recusa = { code: "fora_das_24h_do_instagram", message: "Passo pulado: fora das 24h do Instagram." };
    }
  } else if (caps.janelaHumanaMs !== null) {
    const janela = estadoDaJanela(provider, c.last_inbound_at, new Date());
    if (janela.tipo === "fechada") {
      recusa = {
        code: "fora_da_janela",
        // Sem `last_inbound_at` (só ecos do próprio perfil) não houve prazo
        // correndo: falar em "7 dias" descreveria um vencimento que não existe.
        message:
          janela.fechadaHaMs === null
            ? "Essa pessoa ainda não escreveu para este perfil. A Meta só deixa responder depois que ela mandar uma mensagem."
            : "A Meta só deixa responder até 7 dias depois da última mensagem dessa pessoa. Responda pelo app do Instagram se ela escrever de novo.",
      };
    }
    etiquetaHumana = janela.tipo === "humana";
  }

  // Grava o desfecho terminal de uma recusa: `failed` com código, que a tela
  // mostra e o ledger do agente lê como fim. Nunca `queued` (nada tira de lá).
  const falharAntesDeEnviar = async (code: string, errorMessage: string) => {
    const { data: updated } = await supabase
      .from("messages")
      .update({ status: "failed", error_code: code, error_message: errorMessage })
      .eq("organization_id", ctx.organization_id)
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  };

  // Mídia da biblioteca nunca fica `queued` fora do follow-up: o reconciliador
  // não a reenvia (não sai por sendText) e o turno do agente não volta a ela.
  // `queued` aqui seria um relógio eterno; fecha `failed` e o agente ouve
  // `envio_falhou`. O follow-up fica na fila porque o retry dele reenvia.
  const midiaSemReenvio = midiaDaBiblioteca !== null && ctx.origemDoEnvio !== "followup";
  const falharMidiaComCanalFora = () =>
    falharAntesDeEnviar("canal_fora", "O canal está fora agora; a mídia não foi enviada.");

  // Releitura no sink: o operador pode ter fechado o canal enquanto o modelo
  // gerava a resposta. Envio humano não passa por esta restrição da IA.
  // Canal sem IA não tem modo de teste da IA: a recusa de cima já responde.
  const acessoAtual = ctx.actor.type === "user" || !caps.iaResponde ? null : await decidirPreGoLiveDoCanalViaSupabase(supabase, {
    organizationId: ctx.organization_id,
    channelSessionId: c.channel_session_id,
    contactPhoneNumber: c.contacts?.phone_number ?? "",
  }).catch(() => ({ permite: false, motivo: "pre_go_live_indisponivel" }));
  if (acessoAtual && !acessoAtual.permite) {
    const { data: updated, error } = await supabase.from("messages").update({
      status: "failed",
      error_code: acessoAtual.motivo === "pre_go_live_indisponivel" ? "pre_go_live_indisponivel" : "pre_go_live",
      error_message: acessoAtual.motivo === "pre_go_live_indisponivel"
        ? "Não foi possível verificar o acesso da IA. Nenhuma mensagem foi enviada."
        : "Envio automático bloqueado pelo modo de teste do canal.",
    }).eq("organization_id", ctx.organization_id).eq("id", message.id).select(MSG_COLS).single();
    if (error || !updated) throw new ApiError(500, "internal_error", undefined, ctx.requestId, "Não foi possível registrar o bloqueio do envio.");
    message = updated as unknown as Message;
  } else if (c.channel_sessions?.archived_at) {
    // Canal ARQUIVADO = canal excluído pelo usuário: a sessão já foi deslogada e
    // removida do transporte, e a credencial do canal oficial já foi revogada. É a
    // promessa da migration 0106 ("não é mais elegível para envio") virando
    // comportamento.
    //
    // `failed` e não `queued` de propósito: fila implica "vai sair quando der", e
    // por este canal não vai sair nunca. Falha com código é o que aparece na tela
    // e é o que o ledger do agente lê como desfecho TERMINAL — em `queued` o
    // follow-up ficaria retentando contra um número que não existe mais.
    // Vem ANTES de `isConfigured`: um canal excluído não espera configuração.
    const { data: updated } = await supabase
      .from("messages")
      .update({
        status: "failed",
        error_code: "channel_archived",
        error_message: "Esta conexão foi excluída, e a mensagem não vai sair. Um administrador pode conectar outra em Configurações › Conexões.",
      })
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  } else if (!caps.canSend) {
    // Canal que só RECEBE. Sem este ramo a mensagem caía em `!isConfigured()` e
    // ficava `queued` com `queued_reason` para sempre: o cron só leva à Central
    // a `queued` SEM marca, e o operador via um relógio numa resposta que nunca
    // ia sair.
    await falharAntesDeEnviar(
      adapter.codes.sendFailed,
      "Este canal ainda não envia pelo CRM. Responda pelo app dele por enquanto.",
    );
  } else if (recusa) {
    await falharAntesDeEnviar(recusa.code, recusa.message);
  } else if (!adapter.isConfigured() && midiaSemReenvio) {
    await falharMidiaComCanalFora();
  } else if (!adapter.isConfigured()) {
    const { data: updated } = await supabase
      .from("messages")
      .update({
        metadata: { ...(message.metadata ?? {}), queued_reason: adapter.codes.notConfigured },
      })
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  } else if (!chatId) {
    if (provider === CHANNEL_PROVIDER_INSTAGRAM) {
      // Conversa anterior à 0278 cujo contato tem mais de uma identidade do
      // Instagram: o backfill não adivinha. A próxima mensagem do cliente grava.
      await falharAntesDeEnviar(
        "instagram_sem_destinatario",
        "Não sabemos para qual perfil do Instagram responder. Quando essa pessoa escrever de novo, a resposta sai por aqui.",
      );
    } else {
      await falharAntesDeEnviar("missing_phone_number", "Contato sem telefone para envio WhatsApp.");
    }
  } else if (provider === CHANNEL_PROVIDER_INSTAGRAM && c.channel_sessions?.status !== "WORKING") {
    // `queued` só é honesto onde algo reenvia: o session-reconciler só
    // conhece o WhatsApp não oficial, e nada tira uma mensagem do Instagram da fila.
    // A tela prometeria "sai sozinha" para uma resposta que nunca sairia.
    await falharAntesDeEnviar(
      "instagram_desconectado",
      "A conexão deste perfil do Instagram caiu. Um administrador pode reconectar o Instagram em Configurações › Conexões; depois, envie de novo.",
    );
  } else if ((!c.channel_sessions || c.channel_sessions.status !== "WORKING") && midiaSemReenvio) {
    await falharMidiaComCanalFora();
  } else if (!c.channel_sessions || c.channel_sessions.status !== "WORKING") {
    const { data: updated } = await supabase
      .from("messages")
      .update({
        metadata: {
          ...(message.metadata ?? {}),
          queued_reason: "channel_session_not_working",
        },
      })
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  } else {
    // R2/R3 do #774: o `catch` precisa saber se o provedor JÁ aceitou. Antes, a
    // falha depois do aceite (recibo, fronteira reconferida) deixava a linha
    // `queued` sem `external_id`, e o `recover-stuck-messages` avisava que uma
    // mensagem entregue "não chegou".
    let aceitaPeloProvedor = false;
    try {
      // O que separa mídia de texto é a presença de `media` no envelope — o
      const checkBoundary = async () => {
        await guardServiceEffect();
        await guardAgendaEffect();
        if (ctx.meetingDelivery) await assertMeetingDeliverySupabase(supabase, ctx.meetingDelivery);
        if (ctx.proactiveContext) await assertAgendaEffectSupabase(supabase, ctx.proactiveContext);
        if (ctx.serviceBoundary)
          await assertServiceBoundarySupabase(supabase, ctx.serviceBoundary, ctx.regraDaFronteira);
        if (ctx.approvedReply) await prepareApprovedReplySupabase(supabase, ctx.approvedReply);
        if (ctx.agentOperation) await assertAgentOperationSupabase(supabase, ctx.agentOperation);
      };
      // adapter preserva o mesmo branch (e a mesma mensagem de erro de cada
      // método) do outro lado do seam.
      let externalId: string | null;
      // As mensagens do cliente que ESTA resposta lê, para o canal marcá-las
      // como lidas (visto azul): o NOWEB sem store só marca por mensagem (porte
      // de melgarafael/DeskcommCRM#5047). Template não passa por `adapter.send`;
      // grupo não leva visto; canal que não marca por id não paga a leitura.
      // Nada novo, falha ou leitura lenta = `undefined`: o pedido de antes.
      const readExternalIds =
        input.type === "template" ||
        c.is_group ||
        !canalMarcaLidasPorMensagem(c.channel_sessions?.provider ?? DEFAULT_CHANNEL_PROVIDER)
          ? undefined
          : await recebidasQueARespostaLe(supabase, {
              organizationId: ctx.organization_id,
              conversationId: c.id,
              envioId: message.id,
            });
      const lidas = readExternalIds !== undefined ? { readExternalIds } : {};
      if (input.type === "template") {
        // Template é caminho próprio: não passa pelo `adapter.send` (que fala em
        // texto/mídia) porque o payload da plataforma é outro — e porque o envio
        // exige checar o contrato ANTES de sair (bind vigente, valores completos),
        // coisa que só faz sentido para template.
        //
        // Mas quem SABE falar template é o adapter, quando sabe. Antes disto a
        // linha de baixo era o único caminho, e ela lia `META_PHONE_NUMBER_ID` e
        // `META_SYSTEM_USER_TOKEN` do ambiente: template de QUALQUER canal saía
        // pelo número da Meta, com o token da Meta. Para o canal intermediado
        // isso não é falha de envio — é a mensagem saindo pelo número ERRADO
        // para o cliente certo, e ninguém percebe porque ela sai.
        //
        // Hoje a linha de baixo resolve a credencial DA SESSÃO e o ambiente ficou
        // só como reserva (fatia F4 da #850), então ela precisa do número desta
        // conexão: `sessionRef` sai da MESMA linha que o adapter recebe acima.
        // ─── Pré-voo ANTES de escolher transporte ──────────────────────────
        //
        // Vale para os dois caminhos, e é por isso que está aqui e não dentro
        // de um deles: a definição aprovada é contrato da plataforma, não
        // característica do transporte. O caminho de baixo já conferia; o
        // adapter postava direto, e um parâmetro a mais virava `400` cru em vez
        // de "falta o valor {{2}}".
        // Mídia da biblioteca num modelo: vai como o link do CABEÇALHO, assinado
        // agora e curto como o da mídia avulsa (a biblioteca é privada; a
        // plataforma baixa o arquivo deste link no envio). Vence o valor que o
        // chamador mandou para o cabeçalho: a mídia escolhida é a do envio.
        let valoresDoModelo = input.template_values ?? {};
        if (midiaDaBiblioteca) {
          const { data: assinada, error: assinaturaErr } = await createAdminClient()
            .storage.from(BUCKET_DA_BIBLIOTECA)
            .createSignedUrl(midiaDaBiblioteca.variante.storage_path, 600);
          if (assinaturaErr || !assinada?.signedUrl) {
            throw new Error(`storage_sign_failed: ${assinaturaErr?.message ?? "no_url"}`);
          }
          valoresDoModelo = { ...valoresDoModelo, [slotKey({ kind: "header" }, "1")]: assinada.signedUrl };
        }
        await conferirDefinicao(supabase, {
          organizationId: ctx.organization_id,
          // A conexão dona da definição: dois números têm modelos diferentes, e
          // conferir a do número errado aprovaria um envio que a plataforma
          // recusa. `null` só em base anterior à 0144.
          channelSessionId: c.channel_session_id ?? null,
          name: input.template_name ?? "",
          language: input.template_language ?? "",
          values: valoresDoModelo,
        });

        await checkBoundary();
        externalId = adapter.sendTemplate
          ? (
              await adapter.sendTemplate({
                beforeSend: checkBoundary,
                organizationId: ctx.organization_id,
                sessionRef: resolveSessionRef(c.channel_sessions),
                to: chatId,
                providerConversationId: c.provider_conversation_id,
                name: input.template_name ?? "",
                language: input.template_language ?? "",
                values: valoresDoModelo,
              })
            ).externalId
          : await sendTemplateForSession(supabase, {
              beforeSend: checkBoundary,
              organizationId: ctx.organization_id,
              // O número DESTA conexão: é por ele (com a organização) que a
              // credencial da tela é achada. Sem ele, a resolução não casaria
              // linha nenhuma e o envio voltaria ao ambiente.
              sessionRef: resolveSessionRef(c.channel_sessions),
              to: chatId,
              name: input.template_name ?? "",
              language: input.template_language ?? "",
              values: valoresDoModelo,
            });
      } else if (input.media_storage_path) {
        // Storage-first: signed URL curta só pro canal baixar (nunca base64).
        const admin = createAdminClient();
        const { data: signed, error: signErr } = await admin.storage
          .from("whatsapp-media")
          .createSignedUrl(input.media_storage_path, 600);
        if (signErr || !signed?.signedUrl) {
          throw new Error(`storage_sign_failed: ${signErr?.message ?? "no_url"}`);
        }
        // O nome ORIGINAL vence o basename aleatório do bucket. Sem nome
        // (chamada por token, que só conhece o storage_path), o basename
        // continua sendo o que sai, como sempre foi.
        const filename = nomeDoAnexoParaEnviar(input.media_filename, input.media_storage_path);
        await checkBoundary();
        ({ externalId } = await adapter.send({
          beforeSend: checkBoundary,
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          etiquetaHumana,
          kind: input.type,
          media: {
            url: signed.signedUrl,
            mime: input.media_mime ?? "application/octet-stream",
            filename,
            caption: corpoDoCanal(input.body ?? null),
          },
          // O id que a PLATAFORMA conhece, lido da linha citada agora — não uma
          // cópia guardada no envio, que poderia divergir da linha.
          replyToExternalId: idDaCitadaNoCanal,
          ...lidas,
        }));
      } else if (midiaDaBiblioteca) {
        // Mesmo storage-first do ramo acima, no bucket da biblioteca.
        const admin = createAdminClient();
        const { data: signed, error: signErr } = await admin.storage
          .from(BUCKET_DA_BIBLIOTECA)
          .createSignedUrl(midiaDaBiblioteca.variante.storage_path, 600);
        if (signErr || !signed?.signedUrl) {
          throw new Error(`storage_sign_failed: ${signErr?.message ?? "no_url"}`);
        }
        const filename = midiaDaBiblioteca.variante.storage_path.split("/").pop() ?? undefined;
        await checkBoundary();
        ({ externalId } = await adapter.send({
          beforeSend: checkBoundary,
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          etiquetaHumana,
          kind: midiaDaBiblioteca.type,
          media: {
            url: signed.signedUrl,
            mime: midiaDaBiblioteca.variante.mime,
            filename,
            caption: corpoDoCanal(input.body ?? null),
          },
          replyToExternalId: idDaCitadaNoCanal,
          ...lidas,
        }));
      } else if (input.type === "contact") {
        const sc = outboundMetadata.shared_contact as
          { name: string; phone_number: string } | undefined;
        if (!sc?.phone_number) {
          throw new Error("contact_payload_missing");
        }
        // O envelope leva o cartão em formato AGNÓSTICO (vCard é formato, não
        // provider). Quem traduz para o payload do transporte é o adapter — o
        // de QR inclusive REESCREVE `whatsappId` e `vcard` depois de resolver o
        // wa_id real, então montá-los aqui com o nome do provider seria, além
        // de proibido pelo invariante 1, trabalho jogado fora.
        const telefone = normalizePhoneForDisplay(sc.phone_number);
        const nome = sc.name?.trim() || telefone;
        await checkBoundary();
        ({ externalId } = await adapter.send({
          beforeSend: checkBoundary,
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          etiquetaHumana,
          kind: "contact",
          body: outboundBody ?? nome,
          contact: {
            fullName: nome,
            phoneNumber: telefone,
            whatsappId: phoneToWhatsappId(telefone),
            vcard: buildVcard(nome, telefone),
          },
          ...lidas,
        }));
      } else {
        await checkBoundary();
        ({ externalId } = await adapter.send({
          beforeSend: checkBoundary,
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          etiquetaHumana,
          kind: input.type,
          body: corpoDoCanal(input.body ?? "") ?? "",
          replyToExternalId: idDaCitadaNoCanal,
          ...lidas,
        }));
      }

      aceitaPeloProvedor = true;
      // The provider has accepted the send. Preserve its receipt even if authority
      // changed after the final beforeSend cut; recognition is not another send.
      if (ctx.meetingDelivery) {
        await assertMeetingDeliverySupabase(supabase, ctx.meetingDelivery);
        if (ctx.serviceBoundary) await assertServiceBoundarySupabase(supabase, ctx.serviceBoundary);
      }
      if (ctx.approvedReply) {
        message=await recordApprovedReplyReceiptSupabase(supabase,ctx.approvedReply,message.id,externalId,
          externalId?(adapter.echoExternalIds?.({externalId,recipient:chatId})??[externalId]):[]) as unknown as Message;
      } else {
      const candidatosDoEco = externalId
        ? (adapter.echoExternalIds?.({ externalId, recipient: chatId }) ?? [externalId])
        : [];
      const limparEco = () =>
        removerEcoDoProprioEnvio(supabase, ctx.organization_id, c.id, message.id, externalId, candidatosDoEco);
      // A FORMA GRAVADA É A CANÔNICA DO CANAL (`adapter.canonicalExternalId`),
      // não o id cru que o adapter devolveu: é a string que o eco do webhook
      // grava (a cauda na conversa individual, desde o #1855; o id intacto em
      // grupo), e o `unique (organization_id, external_id)` só
      // recusa a segunda linha se os DOIS lados gravarem a MESMA string — é
      // dele que vem a rede de segurança contra a corrida entre a limpeza e
      // este UPDATE.
      //
      // No NOWEB nada muda: a resposta de envio já é a cauda (`3EB0…`) e a
      // regra canônica a devolve intacta. No WEBJS ela vem como `_serialized`
      // (`true_<chat>_3EB0…`); gravada aqui, nunca colidia com a cauda do eco,
      // o `23505` não disparava e o eco que entrava nesse intervalo nascia como
      // segunda linha com a mesma frase (#196).
      //
      // Os leitores continuam achando o id: `handleAck` e `echoExternalIds`
      // procuram o par `[composto, cauda]`, sem migration e sem backfill para
      // as linhas antigas, que guardam o id completo. Editar/apagar uma linha
      // NOVA gravada em cauda reconstrói o id completo a partir do DESTINATÁRIO
      // do contato (`resolveRecipient`, que prefere o `@lid`), e não mais do chat
      // do id gravado — se isso acha a mesma mensagem no WEBJS não foi medido.
      // Canais que não implementam o método (id simétrico) gravam exatamente o
      // que o envio devolveu.
      const idCanonico =
        externalId !== null ? (adapter.canonicalExternalId?.(externalId) ?? externalId) : null;
      const marcarEnviada = (comId: boolean) =>
        supabase
          .from("messages")
          .update({
            status: "sent",
            ...(comId ? { external_id: idCanonico } : {}),
            ack: 0,
            // Colunas só do template — é o que responde custo e conformidade de
            // janela depois, sem varrer jsonb.
            ...(input.type === "template"
              ? { template_name: input.template_name, template_language: input.template_language }
              : {}),
          })
          .eq("id", message.id)
          .select(MSG_COLS)
          .maybeSingle();
      await limparEco();
      let { data: updated, error: erroAoMarcar } = await marcarEnviada(true);
      // O eco que o webhook inseriu ENTRE a limpeza e este UPDATE já ocupa o id
      // (o eco grava a mesma forma bare que o envio — DeskcommCRM #1855), e o
      // unique recusa. Mesma recusa que o watchdog trata em `markRedriveSent`:
      // limpar de novo e carimbar outra vez; se ainda colidir, a mensagem SAIU e
      // fica `sent` sem o id — nunca `queued`, que é pedir para ser reenviada.
      // (Porte do DeskcommCRM 098aef895.)
      if (erroAoMarcar?.code === "23505") {
        await limparEco();
        ({ data: updated, error: erroAoMarcar } = await marcarEnviada(true));
        // Colidir de novo é o eco preso em OUTRA conversa (a mesma pessoa
        // cadastrada pelo telefone e pelo @lid), que a limpeza não alcança — e
        // não deve. Ele devolve o id curto e volta ao composto que o canal
        // entregou, o estado de antes; aí o carimbo passa e o ack acha a linha.
        if (
          erroAoMarcar?.code === "23505" &&
          (await devolverIdOriginalAoEcoDeOutraConversa(supabase, ctx.organization_id, message.id, candidatosDoEco))
        )
          ({ data: updated, error: erroAoMarcar } = await marcarEnviada(true));
        if (erroAoMarcar?.code === "23505") ({ data: updated } = await marcarEnviada(false));
      }
      if (updated) message = updated as unknown as Message;
      }
    } catch (err) {
      if (!aceitaPeloProvedor && err instanceof AgendaPuladoError) {
        // #3813/#3848 (portado do original) — o pulo por compromisso chega aqui
        // pelo recheck do corte, DEPOIS do INSERT: relançar com a linha em
        // `queued` deixava o redrive do watchdog mandá-la pelo canal, o que o
        // operador escolheu NÃO mandar. A linha sai de `queued` (só se ainda
        // estiver lá, para não rebaixar um `sent`), com o RETRATO do compromisso
        // no metadata para o selo da Inbox. O título é best-effort.
        const protecao = err.protection;
        let titulo: string | null = null;
        if (protecao.appointment_id) {
          try {
            const { data: compromisso } = await supabase
              .from("calendar_appointments")
              .select("title")
              .eq("organization_id", ctx.organization_id)
              .eq("id", protecao.appointment_id)
              .maybeSingle();
            titulo = (compromisso as { title?: string | null } | null)?.title ?? null;
          } catch {
            titulo = null;
          }
        }
        await supabase
          .from("messages")
          .update({
            status: "failed",
            error_code: MOTIVO_DO_PULO,
            error_message: "Não enviada: o contato tem horário marcado e o fluxo está configurado para não enviar.",
            metadata: {
              ...((message.metadata ?? {}) as Record<string, unknown>),
              [CHAVE_DO_PULO]: retratoDoPulo({
                appointment_id: protecao.appointment_id,
                motivo: protecao.motivo,
                titulo,
              }),
            },
          })
          .eq("id", message.id)
          .eq("organization_id", ctx.organization_id)
          .eq("status", "queued")
          .select("id")
          .maybeSingle();
        throw err;
      }
      if (!aceitaPeloProvedor && err instanceof AgendaDeferredError) {
        // A agenda cortou ANTES do provedor: não saiu. Reservada ao replay deste
        // mesmo envio, e fora do alcance do vigia, que não confere a agenda (#6722).
        await reservarAoReplay(supabase, message, ctx.requestId);
        throw err;
      }
      if (aceitaPeloProvedor) {
        // SAIU: o erro veio depois do aceite. A linha é `sent`, mesmo sem o id
        // (o ack desta não casa) — nunca `failed`, que mente, nem `queued`,
        // que o cron transforma em aviso de "não chegou".
        try {
          const { data: enviada } = await supabase
            .from("messages")
            .update({ status: "sent", ack: 0 })
            .eq("id", message.id)
            .eq("organization_id", ctx.organization_id)
            .eq("status", "queued")
            .select(MSG_COLS)
            .maybeSingle();
          if (enviada) message = enviada as unknown as Message;
        } catch {
          // idem: o erro original é o que sobe
        }
        logger.warn("[messages.send] erro depois do aceite do provedor — linha marcada sent", {
          organization_id: ctx.organization_id,
          message_id: message.id,
          error: (err instanceof Error ? err.message : String(err)).slice(0, 160),
        });
        if (err instanceof StaleServiceBoundaryError || err instanceof ApprovedReplyReceiptPersistenceError) throw err;
      } else if (err instanceof StaleServiceBoundaryError) {
        // NÃO SAIU, de propósito: o atendimento mudou entre o INSERT e o
        // provedor. Fecha com código próprio — não é falha de canal, e
        // `queued` viraria aviso falso na Central.
        // Melhor esforço: falhar ao marcar não pode trocar o erro que sobe.
        try {
          await supabase
            .from("messages")
            .update({
              status: "failed",
              error_code: "service_boundary_stale",
              error_message: "Não enviada: o atendimento mudou antes do envio.",
            })
            .eq("id", message.id)
            .eq("organization_id", ctx.organization_id)
            .eq("status", "queued")
            .select("id")
            .maybeSingle();
        } catch {
          // a linha fica `queued` e o cron a leva à Central — o pior caso de antes
        }
        throw err;
      }
      if (err instanceof ApprovedReplyReceiptPersistenceError) throw err;
      if (!aceitaPeloProvedor) {
      const msg = err instanceof Error ? err.message : adapter.codes.unknownError;
      // `storage_sign_failed` fica literal: é falha do NOSSO Storage, não do
      // canal — a URL assinada é montada antes de qualquer coisa tocar o adapter.
      // `numero_sem_whatsapp` também: o canal respondeu que o número não tem
      // conta, e o motivo legível é dele, não o genérico do adapter (#5298).
      const code = msg.startsWith("storage_sign_failed")
        ? "storage_sign_failed"
        : msg === "numero_sem_whatsapp"
          ? "numero_sem_whatsapp"
          : adapter.codes.sendFailed;

      // Falta de CREDENCIAL não é falha desta mensagem: é canal ainda não
      // conectado, e o desfecho certo é `queued` — a mesma coisa que o ramo de
      // `!isConfigured()` acima grava. Marcar `failed` mandaria o follow-up
      // desistir de uma mensagem que sai sozinha assim que alguém conectar.
      //
      // Este ramo existe porque nem todo canal consegue responder `isConfigured`
      // com honestidade: quando a credencial mora na SESSÃO (conta conectada
      // pela tela) e não no ambiente, um método SÍNCRONO não tem como saber, e
      // responder "não configurado" travaria em `queued` um canal que funciona.
      // Quem sabe é `send()`, que pode consultar o banco — então ele lança, e a
      // tradução do desfecho acontece aqui.
      //
      // `meta_creds_decrypt_failed` (sessão com token que não decifra) é TÃO
      // CRÍTICA quanto ausência de credencial — é um estado de espera pela
      // intervenção do dono (trocar a chave mestra, configurar o GUC). Mesma
      // semântica: `queued`, não `failed`.
      // Motivo PRÓPRIO na fila: "não configurado" mandaria o dono configurar o
      // que já está configurado; o que falta é a chave que decifra.
      const naoDecifra = msg.startsWith("meta_creds_decrypt_failed");
      const semCredencial = msg.startsWith(adapter.codes.notConfigured) || naoDecifra;
      if (semCredencial && !midiaSemReenvio) {
        const { data: emFila } = await supabase
          .from("messages")
          .update({
            metadata: {
              ...(message.metadata ?? {}),
              queued_reason: naoDecifra ? "meta_creds_decrypt_failed" : adapter.codes.notConfigured,
            },
          })
          .eq("id", message.id)
          .select(MSG_COLS)
          .maybeSingle();
        if (emFila) message = emFila as unknown as Message;
        return message;
      }

      if (semCredencial) {
        await falharMidiaComCanalFora();
      } else {
        const { data: updated } = await supabase
          .from("messages")
          .update({
            status: "failed",
            error_code: code,
            error_message: msg,
          })
          .eq("id", message.id)
          .select(MSG_COLS)
          .maybeSingle();
        if (updated) message = updated as unknown as Message;
      }
      }
    }
  }

  if (!ctx.approvedReply) {
  const conversationUpdate: {
    last_outbound_at: string;
    last_message_at: string;
    last_message_preview: string;
    unread_count_for_assignee?: number;
    bot_silenced_until?: string;
    awaiting_since: string | null;
  } = {
    last_outbound_at: now,
    last_message_at: now,
    last_message_preview: previewFrom({
      body: input.body,
      media_url: input.media_url,
      media_storage_path: input.media_storage_path,
      media_library_item_id: input.media_library_item_id,
      type: input.type,
    }),
    // Zera a ESPERA da Fila (DeskcommCRM #990): a régua é `awaiting_since`, e o
    // valor que a resposta produz é o que `fn_reply_record_receipt` grava —
    // `awaiting_since = last_inbound_at`, isto é, "a resposta cobre a última
    // mensagem do cliente". Sem esta linha, o envio pelo CRM (e pelo agente) deixa
    // a conversa contando a espera que a própria resposta acabou de encerrar.
    awaiting_since: c.last_inbound_at,
  };
  // NÃO LIDA É "NENHUMA PESSOA VIU": só a resposta de uma PESSOA pelo CRM zera.
  // A da IA, do follow-up, da automação, da campanha e da integração por token
  // deixa o contador como estava — a conversa que a IA atendeu continua em "Não
  // lidas" para alguém da equipe olhar depois (pedido do dono do produto em
  // 03/12/2026). Envio automático também não SOBE o contador: quem sobe é a
  // mensagem do cliente, senão follow-up e campanha encheriam a aba sozinhos.
  // Os outros zeradores ficam: abrir a conversa (`mark-read`), marcar como lida,
  // resposta pelo celular (`fn_mark_conversation_message`) e a resposta que uma
  // pessoa aprovou (`fn_reply_record_receipt`).
  if (ctx.actor.type === "user") conversationUpdate.unread_count_for_assignee = 0;
  // A janela de quem NÃO é o dono é gravada à parte, com condição (ver abaixo
  // do UPDATE principal).
  let silencioDeQuemNaoEDono: string | undefined;
  // A RESPOSTA DO RESPONSÁVEL É ATENDIMENTO, NÃO PAUSA (porte do upstream #5176).
  // Quem escreve é o dono da conversa: o silêncio vira `'infinity'`, o mesmo valor
  // do "Assumir" (`fn_conversation_assign`), e só a devolução explícita ("Devolver
  // ao automático", `#on`) ou o prazo de devolução automática da organização o
  // soltam. O rodízio atribui sem gravar silêncio; o veto do dono segura o turno,
  // mas `isLeadInHandoff` (follow-up, varreduras, "pessoa no comando" do fluxo) lê
  // o SILÊNCIO, e via a conversa livre ao fim da janela da pausa.
  // Quem NÃO é o dono (colega comentando, conversa sem responsável) segue com a
  // janela da organização abaixo.
  if (ctx.actor.type === "user" && c.assigned_to_user_id === ctx.actor.id) {
    if (c.bot_silenced_until !== "infinity") conversationUpdate.bot_silenced_until = "infinity";
  } else if (ctx.actor.type === "user") {
    const prazo = await carregarPrazoDaPausa(supabase, c.organization_id, new Date(now), (detail) =>
      logger.warn("[messages] ajuste da pausa da IA ilegível — usando o padrão", {
        organization_id: c.organization_id,
        detail,
      }),
    );
    silencioDeQuemNaoEDono = extendBotSilence(c.bot_silenced_until, prazo);
  }

  await supabase.from("conversations").update(conversationUpdate).eq("id", c.id);

  // `extendBotSilence` decide sobre o valor LIDO no começo do handler. Se alguém
  // gravou um silêncio maior no meio do envio (o `'infinity'` de uma pausa por
  // integração ou de um "Assumir"), gravar a janela no UPDATE acima, que vai só
  // por `id`, encurtava esse silêncio para a janela da organização — e a IA
  // voltava sozinha sem ninguém ter devolvido. Por isso a janela vai numa escrita
  // própria que só pega a linha se o silêncio ATUAL for nulo ou menor que ela
  // (`'infinity'` nunca é menor). Portado do original (PR #5950).
  if (silencioDeQuemNaoEDono) {
    const { error: erroDoSilencio } = await supabase
      .from("conversations")
      .update({ bot_silenced_until: silencioDeQuemNaoEDono })
      .eq("id", c.id)
      .or(`bot_silenced_until.is.null,bot_silenced_until.lt."${silencioDeQuemNaoEDono}"`);
    if (erroDoSilencio) {
      logger.warn("messages: janela de silêncio de quem não é o dono não gravada", {
        conversation_id: c.id,
        error: erroDoSilencio.message,
      });
    }
  }

  // Envio pelo CRM não passa por `fn_mark_conversation_message` — carimba o
  // contato aqui para /app/contacts refletir a resposta (migration 0162).
  //
  // O `organization_id` entra explícito, e não é redundância: este handler
  // também é chamado pelo agent-engine com o client de SERVICE ROLE, que
  // BYPASSA RLS (`lib/agent-engine/edge/crm/mcp-client.ts` diz isso no próprio
  // cabeçalho: "todo uso filtra organization_id manualmente"). Sem o filtro, a
  // única coisa entre esta escrita e outro tenant seria a confiança em
  // `c.contact_id` — e o anti-pattern nº 10 do CLAUDE.md existe justamente
  // porque essa confiança já falhou antes.
  await supabase
    .from("contacts")
    .update({ last_activity_at: now })
    .eq("id", c.contact_id)
    .eq("organization_id", c.organization_id);

  }
  const a = actorAuditPayload(ctx.actor);
  await audit({
    action: "message.sent",
    actorUserId: a.actorUserId,
    organizationId: c.organization_id,
    resourceType: "message",
    resourceId: message.id,
    requestId: ctx.requestId,
    metadata: {
      ...a.metadataActor,
      status: message.status,
      type: message.type,
      ...(message.media_library_item_id
        ? {
            media_library_item_id: message.media_library_item_id,
            media_variant: (message.metadata as { media_variant?: string } | null)?.media_variant,
          }
        : {}),
    },
  });

  await supabase
    .rpc("emit_event", {
      p_event_type: "message.sent",
      p_entity_kind: "message",
      p_entity_id: message.id,
      // A mesma forma do eco do celular: a automação "Quando uma mensagem for
      // enviada" lê o texto e o contato daqui, venha a mensagem de onde vier.
      p_payload: payloadDoEventoDeMensagem({ ...message, conversation_id: c.id, contact_id: c.contact_id }),
      p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
      p_organization_id: c.organization_id,
    })
    .then(({ error }) => {
      if (error) console.error("[messages.send] emit_event failed", error.message);
    });

  // Migration 0263 — ação HUMANA concluída na conversa: pede a revisão de
  // supervisão. Comando (`*_requested`) e não o fato `message.sent`: o fato é
  // registro que nasce `done` (0239), e reaproveitá-lo obrigaria a drenar TODO
  // envio — inclusive os da IA e os recibos de status do canal — para achar os
  // poucos feitos por pessoa. Só é emitido para pessoa; quem decide se há
  // vínculo de supervisão ligado é o consumidor (`lib/supervisao/`).
  if (ctx.actor.type === "user" && message.status !== "failed") {
    await supabase
      .rpc("emit_event", {
        p_event_type: "supervision.review_requested",
        p_entity_kind: "message",
        p_entity_id: message.id,
        p_payload: { origin: "human_message_sent", conversation_id: c.id, contact_id: c.contact_id },
        p_metadata: { request_id: ctx.requestId, actor_type: "user", actor_user_id: ctx.actor.id },
        p_organization_id: c.organization_id,
      })
      .then(({ error }) => {
        if (error) console.error("[messages.send] emit supervision.review_requested failed", error.message);
      });
  }

  return message;
}
