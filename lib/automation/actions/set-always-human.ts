/**
 * Ação `set_always_human` — liga no contato a marca "sempre atendimento humano"
 * (`contacts.ai_opt_out`, migration 0366) e, no MESMO update, `force_human`.
 *
 * É o gesto do botão da ficha do contato
 * (`app/api/v1/contacts/[id]/always-human/route.ts`) feito por uma regra: a IA
 * para de responder aquela pessoa por todas as guardas que já leem a trava (o
 * `stopGate` do turno e o `runBeforeSend` releem `force_human` do banco), e o
 * passo de IA dos follow-ups é pulado. Os passos de texto fixo, modelo e mídia
 * CONTINUAM saindo: `force_human` cala só a IA, por decisão do dono
 * (`lib/followup/bloqueios-obrigatorios.ts`). Caso de uso medido: quem escreve
 * sobre um assunto que a equipe atende fora da IA (ex.: "mentoria") sai da IA
 * na própria mensagem, com a etiqueta da mesma regra.
 *
 * Chega antes da resposta: no `message.received`, a ingestão drena o pipeline de
 * eventos (este motor incluso) ANTES de pedir o despacho do agente
 * (`lib/channels/pos-entrada.ts`); e um turno já em curso tem o envio barrado na
 * releitura da trava.
 *
 * Só liga. Tirar a marca continua sendo gesto humano, na ficha do contato.
 * Contato do LEAD primeiro; o do contexto cobre o evento que chega sem lead
 * (mesma resolução do `add_tag` com destino `contato`).
 */
import { audit } from "@/lib/audit";
import { registerAction } from "@/lib/automation/actions";
import type { ActionCtx, ActionResultDetail } from "@/lib/automation/types";

const TIPO = "set_always_human";

async function execute(ctx: ActionCtx): Promise<ActionResultDetail> {
  const lead = ctx.context.lead as { contact_id?: string | null } | undefined;
  const contact = ctx.context.contact as { id?: string } | undefined;
  const contatoId = lead?.contact_id ?? contact?.id;
  if (!contatoId) return { type: TIPO, status: "skipped", detail: { reason: "no_contact" } };

  // O filtro pelo estado oposto faz o update ser a própria checagem: já marcado
  // não grava nem audita. E é SUCESSO, como o `add_tag` sem etiqueta nova: o
  // motor conta `skipped` como falha (`engine.ts`), e a regra que roda em toda
  // mensagem apareceria "Parcial" a partir da segunda. (Anonimizado também cai
  // aqui: a IA não fala com contato anonimizado, então o efeito pedido vale.)
  const { data, error } = await ctx.admin
    .from("contacts")
    .update({ ai_opt_out: true, force_human: true })
    .eq("organization_id", ctx.organizationId)
    .eq("id", contatoId)
    .eq("is_anonymized", false)
    .or("ai_opt_out.eq.false,force_human.eq.false")
    .select("id")
    .maybeSingle();
  if (error) return { type: TIPO, status: "failed", error: error.message };
  if (!data) return { type: TIPO, status: "success", detail: { contact_id: contatoId, ja_estava: true } };

  await audit({
    action: "contact.always_human_set",
    actorUserId: null,
    organizationId: ctx.organizationId,
    resourceType: "contact",
    resourceId: contatoId,
    requestId: ctx.requestId,
    metadata: { contact_id: contatoId, origem: "automacao", rule_id: ctx.ruleId },
  });
  return { type: TIPO, status: "success", detail: { contact_id: contatoId } };
}

registerAction({ type: TIPO, execute });
