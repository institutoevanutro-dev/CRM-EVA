/**
 * A MENSAGEM QUE CHEGOU SEM O CONTEÚDO — o prazo da espera, e o que acontece
 * quando ele vence.
 *
 * ─── O defeito ──────────────────────────────────────────────────────────────
 *
 * Num número oficial em COEXISTÊNCIA (o mesmo número no app do celular e na
 * Cloud API), a Meta costuma entregar a mensagem do cliente duas vezes, com o
 * MESMO id: primeiro sem o conteúdo (`type: "unsupported"`, erro 131060), e
 * segundos depois inteira. A primeira entrava como `[unsupported]` e acordava
 * IA, automação, demanda e push; a segunda batia no unique de `external_id` e
 * era descartada como duplicata. O texto do cliente sumia sem rastro, e a
 * equipe respondia sem saber o que ele tinha escrito. (Mesmo padrão do bug
 * público do Chatwoot, issue 16680 de lá: 18 de 20 eventos 131060 tiveram a
 * reentrega com o mesmo id.)
 *
 * ─── O desenho ──────────────────────────────────────────────────────────────
 *
 * A linha do 131060 nasce com `metadata.aguarda_conteudo = true`, e os três
 * AFTER INSERT de `messages` a ignoram (migration 0450, como já faziam com o
 * histórico importado). Nada reage a ela: nem evento, nem demanda, nem carimbo
 * da conversa, nem IA. Dois caminhos soltam a marca, e soltar a marca dispara
 * os MESMOS gatilhos, uma vez, pelo UPDATE:
 *
 *   1. a reentrega PREENCHE a linha (`lib/channels/meta/ingest.ts`), que é o
 *      caso comum, em segundos;
 *   2. o prazo vence (`liberarConteudosVencidos`, chamada a cada minuto pelo
 *      cron `recover-stuck-messages`): a linha vira `conteudo_indisponivel`, a
 *      conversa é carimbada, a Central avisa a recepção e a IA recebe o turno
 *      sabendo que o conteúdo não chegou.
 *
 * Os dois caminhos fazem claim pela própria marca (`.eq` no UPDATE): quem chega
 * segundo não acha a linha e não faz nada.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import {
  MARCA_AGUARDA_CONTEUDO,
  MARCA_CONTEUDO_INDISPONIVEL,
  ROTULO_SEM_CONTEUDO,
} from "@/lib/messaging/marcador-de-tipo";

import { marcarConversaComMensagem } from "./marcar-conversa";
import { aplicarEfeitosPosEntrada } from "./pos-entrada";

type Admin = SupabaseClient;

/**
 * Quanto se espera a reentrega antes de dar o conteúdo por perdido. A Meta
 * costuma reentregar em 0 a 8 s (já se viu ~9 min); 2 min pega quase tudo sem
 * deixar o cliente esperando muito por uma resposta. O cron roda a cada minuto,
 * então a liberação real acontece entre 2 e 3 min.
 *
 * ponytail: valor fixo; vira knob por canal se alguma instalação medir reentrega
 * mais lenta.
 */
export const PRAZO_DA_REENTREGA_MS = 2 * 60 * 1000;

/** Teto por rodada — a seguinte pega o resto. */
const LOTE = 100;

/** O filtro da marca, no formato do PostgREST (casa o índice parcial da 0450). */
const FILTRO_AGUARDA = `metadata->>${MARCA_AGUARDA_CONTEUDO}`;

/**
 * Avisa a recepção na Central: UM aviso aberto por conversa (índice único
 * parcial da 0450; o segundo bate em 23505, que é "já avisado"). Nunca lança: a
 * mensagem já está gravada, e perder o aviso fica no log.
 */
export async function avisarConteudoIndisponivel(
  admin: Admin,
  alvo: { organizationId: string; conversationId: string },
): Promise<void> {
  try {
    const { error } = await admin.from("agent_inbox_items").insert({
      organization_id: alvo.organizationId,
      kind: "mensagem_indisponivel",
      severity: "warn",
      title: "Uma mensagem de cliente não chegou ao CRM",
      body:
        "O WhatsApp oficial não entregou o conteúdo de uma mensagem desta conversa. " +
        "Leia no WhatsApp Business do celular ou peça para a pessoa reenviar.",
      ref_kind: "conversation",
      ref_id: alvo.conversationId,
    });
    if (error && error.code !== "23505") {
      logger.error("[conteudo-aguardado] aviso na Central não gravado", {
        organization_id: alvo.organizationId,
        conversation_id: alvo.conversationId,
        erro: error.message,
      });
    }
  } catch (err) {
    logger.error("[conteudo-aguardado] aviso na Central não gravado", {
      organization_id: alvo.organizationId,
      conversation_id: alvo.conversationId,
      erro: err instanceof Error ? err.message : String(err),
    });
  }
}

interface Aguardada {
  id: string;
  organization_id: string;
  conversation_id: string;
  contact_id: string;
  channel_session_id: string;
  sent_at: string;
  metadata: Record<string, unknown> | null;
}

/**
 * Solta as mensagens cujo conteúdo não chegou no prazo. Devolve quantas soltou
 * (o cron audita só quando é mais que zero).
 */
export async function liberarConteudosVencidos(admin: Admin, agora: Date): Promise<number> {
  // Por `created_at`, que ninguém reescreve: é quando a primeira entrega chegou.
  const corte = new Date(agora.getTime() - PRAZO_DA_REENTREGA_MS).toISOString();
  const { data, error } = await admin
    .from("messages")
    .select("id, organization_id, conversation_id, contact_id, channel_session_id, sent_at, metadata")
    .eq("direction", "inbound")
    .eq(FILTRO_AGUARDA, "true")
    .lt("created_at", corte)
    .limit(LOTE);
  if (error) throw new Error(`conteudo_aguardado: ${error.message}`);

  let liberadas = 0;
  for (const m of (data ?? []) as Aguardada[]) {
    const { [MARCA_AGUARDA_CONTEUDO]: _segurada, ...resto } = m.metadata ?? {};
    // A marca no WHERE é o claim: se a reentrega preencheu entre o SELECT e
    // este UPDATE, a linha já não casa e nada acontece aqui.
    const { data: solta, error: erroUpdate } = await admin
      .from("messages")
      .update({ metadata: { ...resto, [MARCA_CONTEUDO_INDISPONIVEL]: true } })
      .eq("organization_id", m.organization_id)
      .eq("id", m.id)
      .eq(FILTRO_AGUARDA, "true")
      .select("id")
      .maybeSingle();
    if (erroUpdate) {
      logger.error("[conteudo-aguardado] não deu para soltar a mensagem", {
        organization_id: m.organization_id,
        message_id: m.id,
        erro: erroUpdate.message,
      });
      continue;
    }
    if (!solta) continue;
    liberadas += 1;

    // O UPDATE acima já disparou evento, demanda e revisão (gatilhos da 0450).
    // O que é da ingestão, e não do banco, roda aqui, uma vez: o carimbo da
    // conversa (a mensagem segurada não carimbou), o aviso e os efeitos de
    // entrada — a IA ganha o turno e lê que o conteúdo não chegou.
    await marcarConversaComMensagem(admin, {
      organizationId: m.organization_id,
      conversationId: m.conversation_id,
      direction: "inbound",
      preview: ROTULO_SEM_CONTEUDO,
      at: m.sent_at,
      canal: "conteudo_aguardado",
    });
    await avisarConteudoIndisponivel(admin, {
      organizationId: m.organization_id,
      conversationId: m.conversation_id,
    });
    await aplicarEfeitosPosEntrada(admin, {
      organizationId: m.organization_id,
      contactId: m.contact_id,
      conversationId: m.conversation_id,
      messageId: m.id,
      channelSessionId: m.channel_session_id,
      texto: null,
      nomeDoContato: null,
      origem: "conteudo_aguardado",
    });
  }
  return liberadas;
}
