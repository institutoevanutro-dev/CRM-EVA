/**
 * "ESTE NÚMERO TEM WHATSAPP?" — a pergunta do check-exists, na sessão que vai
 * hospedar a conversa.
 *
 * Quem abre conversa a partir de um telefone digitado (o "Iniciar conversa",
 * o "Novo contato") perguntava nada ao canal: o número sem WhatsApp ganhava
 * uma conversa vazia e a primeira mensagem ficava parada num tique.
 *
 * `false` só quando o transporte RESPONDEU que não existe. Falha de rede,
 * transporte não configurado, canal que não confere número ou sessão ilegível
 * respondem `null` = "não deu para saber", e quem chama abre como antes —
 * tratar falha como "não tem" faria o transporte piscar impedir todo cadastro.
 *
 * Portado do projeto original (DeskcommCRM PRs #5298 e #5438).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  CHANNEL_SESSION_REF_COLUMNS,
  getAdapter,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels";

/** Nunca lança: qualquer tropeço vira `null`, nunca `false`. */
export async function numeroTemWhatsappNaSessao(
  supabase: SupabaseClient,
  p: { organizationId: string; sessionId: string; phoneNumber: string },
): Promise<boolean | null> {
  try {
    const { data, error } = await supabase
      .from("channel_sessions")
      .select(`id, ${CHANNEL_SESSION_REF_COLUMNS}`)
      .eq("organization_id", p.organizationId)
      .eq("id", p.sessionId)
      .maybeSingle();
    if (error || !data) return null;
    const sessao = data as ChannelSessionRef;
    const adapter = getAdapter(sessao.provider);
    if (typeof adapter.numeroTemConta !== "function") return null;
    return await adapter.numeroTemConta({
      organizationId: p.organizationId,
      sessionRef: resolveSessionRef(sessao),
      phone: p.phoneNumber,
    });
  } catch {
    return null;
  }
}
