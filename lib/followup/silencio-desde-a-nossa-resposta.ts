/**
 * O SILÊNCIO COMEÇA NA NOSSA RESPOSTA, NÃO NA MENSAGEM DO CONTATO.
 *
 * ─── O defeito ──────────────────────────────────────────────────────────────
 *
 * Medido numa clínica em 28/11/2026: a paciente escreveu de madrugada; a IA só
 * envia dentro da janela, e a resposta saiu às 7h. O gatilho de silêncio media
 * "sem mensagem do contato há N min" desde a madrugada, inscreveu o contato
 * antes de alguém responder, e às 7h a primeira mensagem do fluxo saiu NO MESMO
 * MINUTO da abertura da IA. Uma hora depois o fluxo repetiu a pergunta que a IA
 * tinha acabado de fazer. Quem espera a nossa resposta não esfriou: calado é
 * quem deixou de NOS responder.
 *
 * ─── A regra ────────────────────────────────────────────────────────────────
 *
 * A varredura não inscreve o contato enquanto, na conversa do inbound vencedor
 * (a mesma que o silêncio mediu):
 *  1. nenhuma mensagem nossa chegou ao contato depois desse inbound — a
 *     resposta ainda é devida; ou
 *  2. a última que chegou é mais nova que o corte do limiar — contado dela, o
 *     silêncio ainda não venceu.
 * "Nossa" é qualquer saída entregue: IA, texto do fluxo, automação, Inbox,
 * celular. A saída do celular até 10 s depois do inbound não conta: é a
 * saudação ou a ausência automática do WhatsApp Business, disparada pelo
 * próprio inbound — a mesma régua de `bloqueios-obrigatorios.ts`.
 *
 * O episódio continua sendo o inbound (migration 0324): esta guarda só adia a
 * inscrição até o silêncio contar a partir da nossa última fala.
 *
 * ─── Custo ──────────────────────────────────────────────────────────────────
 *
 * Uma leitura por candidato, de trás para frente em
 * `idx_messages_conversation_sent`, com LIMIT 1 exato. Sem memo: a decisão
 * muda sozinha a cada minuto (o corte anda, e uma saída nova pode chegar).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { CandidatoDoSilencio } from "./resposta-a-automacao";

/** "Chegou ao contato" — o mesmo conjunto de `resposta-a-automacao.ts`. Fila e falha ninguém leu. */
const STATUS_ENTREGUE = ["sent", "delivered", "read"];

/** Saída do celular até aqui depois do inbound é a resposta automática do WhatsApp Business. */
export const ECO_AUTOMATICO_DO_CELULAR_MS = 10_000;

/**
 * Dos candidatos do silêncio, os contatos cujo silêncio ainda não venceu
 * contado da nossa última fala (ou que ainda esperam a primeira). Só o inbound
 * mais novo de cada contato decide. Erro de leitura LANÇA
 * `silencio_desde_a_nossa_resposta_query_failed`; quem chama decide como falhar.
 */
export async function contatosSemSilencioDesdeANossaResposta(
  admin: SupabaseClient,
  orgId: string,
  candidatos: CandidatoDoSilencio[],
  cutoffIso: string,
): Promise<Set<string>> {
  const corte = Date.parse(cutoffIso);
  const vencedores = new Map<string, { candidato: CandidatoDoSilencio; inboundMs: number }>();
  for (const candidato of candidatos) {
    const inboundMs = Date.parse(candidato.inboundAt);
    if (!Number.isFinite(inboundMs)) continue;
    const atual = vencedores.get(candidato.contactId);
    if (!atual || inboundMs > atual.inboundMs) vencedores.set(candidato.contactId, { candidato, inboundMs });
  }

  const excluidos = new Set<string>();
  for (const { candidato, inboundMs } of vencedores.values()) {
    const ecoAte = new Date(inboundMs + ECO_AUTOMATICO_DO_CELULAR_MS).toISOString();
    const { data, error } = await admin
      .from("messages")
      .select("sent_at")
      .eq("organization_id", orgId)
      .eq("conversation_id", candidato.conversationId)
      .eq("direction", "outbound")
      .in("status", STATUS_ENTREGUE)
      .gt("sent_at", candidato.inboundAt)
      .or(`sent_via.neq.external_device,sent_at.gt.${ecoAte}`)
      .order("sent_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(`silencio_desde_a_nossa_resposta_query_failed: ${error.message}`);
    const ultima = ((data ?? []) as Array<{ sent_at: string }>)[0];
    if (!ultima || Date.parse(ultima.sent_at) > corte) excluidos.add(candidato.contactId);
  }
  return excluidos;
}
