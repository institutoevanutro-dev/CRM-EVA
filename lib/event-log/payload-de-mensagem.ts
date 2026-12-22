import type { Message } from "@/lib/types/messaging";

type CamposDoEvento = Pick<
  Message,
  "id" | "conversation_id" | "contact_id" | "direction" | "type" | "status" | "external_id" | "channel_session_id" | "body"
>;

/**
 * O payload do evento de mensagem, com a MESMA forma do `jsonb_build_object` de
 * `fn_emit_message_event` (baseline).
 *
 * `message.sent` tem duas origens: o gatilho do banco, para a mensagem que já
 * nasce enviada (a que a equipe manda pelo celular ou pelo app e chega como
 * eco), e `sendMessageHandler`, para a que sai pelo CRM (equipe, IA, follow-up,
 * campanha). A automação "Quando uma mensagem for enviada" lê `body_preview` e
 * `contact_id` daqui; com formas diferentes, a mesma regra casaria numa origem
 * e ficaria muda na outra. `lib/automation/mensagem-enviada.test.ts` compara as
 * chaves com as do banco.
 */
export function payloadDoEventoDeMensagem(m: CamposDoEvento): Record<string, unknown> {
  return {
    message_id: m.id,
    conversation_id: m.conversation_id,
    contact_id: m.contact_id,
    direction: m.direction,
    type: m.type,
    status: m.status,
    external_id: m.external_id,
    channel_session_id: m.channel_session_id,
    // `left(body, 280)` conta caracteres, não unidades UTF-16.
    body_preview: m.body == null ? null : [...m.body].slice(0, 280).join(""),
  };
}
