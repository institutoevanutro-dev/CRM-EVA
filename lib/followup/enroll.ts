import { contatosComNegocioEmPerda } from "./negocio-em-perda";
import type { ServiceBoundary } from "@/lib/atendimento/fronteira";
import { contatoEstaOculto } from "@/lib/inbox/contato-oculto";
import { assertServiceBoundarySupabase } from "@/lib/atendimento/origem";
import { beginServiceAtOrigin } from "@/lib/atendimento/origem";
import { sessaoDoFollowup } from "@/lib/followup/conversa-do-followup";
import { canalFixadoDoGatilho, conferirCanalDoGatilho, leitorDeCanal } from "@/lib/followup/canal-do-gatilho";
/**
 * Inscrição de um contato num fluxo publicado.
 *
 * Extraído do POST /api/v1/ai/followups/enrollments para o mesmo caminho
 * servir a ação de webhook (service-role + organization_id da regra).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { audit } from "@/lib/audit";
import {
  createSupabaseFollowupGateDb,
  resolveAgentForAutomaticTrigger,
} from "@/lib/followup/agent-followup-gate";
import { flowGraphSchema } from "@/lib/followup/graph-schema";

export const ENROLLMENT_LIST_COLUMNS =
  "id, pointer_id, version_id, contact_id, appointment_id, status, current_node_id, next_eval_at, outcome, started_at, completed_at, updated_at";

export type EnrollFollowupInput = {
  organizationId: string;
  resolveServiceBoundary?: () => Promise<ServiceBoundary>;
  pointerId: string;
  contactId: string;
  agentId?: string;
  /**
   * A reserva (migration 0266) que originou a inscrição, para fluxos amarrados
   * a uma reserva específica (ex.: cobrança de sinal). Omitido = fluxo comum,
   * sem mudança de comportamento. Com o campo presente, o índice único
   * `(pointer_id, appointment_id)` garante UMA tentativa por reserva — a
   * SEGUNDA chamada para a mesma reserva e o mesmo fluxo recebe `conflict`,
   * nunca uma segunda inscrição.
   */
  appointmentId?: string;
  actorUserId: string | null;
  requestId: string;
};

export type EnrollFollowupOk = { ok: true; enrollment: Record<string, unknown> };
export type EnrollFollowupErr = {
  ok: false;
  code: string;
  message: string;
  status: number;
};
export type EnrollFollowupResult = EnrollFollowupOk | EnrollFollowupErr;

export async function enrollFollowupFlow(
  supabase: SupabaseClient,
  input: EnrollFollowupInput,
): Promise<EnrollFollowupResult> {
  const { organizationId, pointerId, contactId, requestId } = input;

  const { data: pointer, error: pointerErr } = await supabase
    .from("followup_flow_pointers")
    .select("id, status, active_version_id, trigger_config")
    .eq("organization_id", organizationId)
    .eq("id", pointerId)
    .maybeSingle();
  if (pointerErr) return { ok: false, code: "internal_error", message: pointerErr.message, status: 500 };
  if (!pointer) return { ok: false, code: "not_found", message: "Fluxo não encontrado.", status: 404 };

  if (pointer.status !== "active" || !pointer.active_version_id) {
    return {
      ok: false,
      code: "flow_not_active",
      message: "Fluxo não está ativo (precisa estar publicado).",
      status: 422,
    };
  }

  const { data: contact, error: contactErr } = await supabase
    .from("contacts")
    .select("id, inbox_hidden_at")
    .eq("organization_id", organizationId)
    .eq("id", contactId)
    .maybeSingle();
  if (contactErr) return { ok: false, code: "internal_error", message: contactErr.message, status: 500 };
  if (!contact) return { ok: false, code: "not_found", message: "Contato não encontrado.", status: 404 };
  // O contato oculto do Inbox (migration 0372) não entra em follow-up — nem
  // manual, nem por automação. Recusa ANTES de abrir conversa (a origem do
  // atendimento é resolvida logo abaixo e pode criar uma).
  if (contatoEstaOculto(contact)) {
    return {
      ok: false,
      code: "contact_hidden",
      message: "Este contato está oculto das Conversas e não entra em follow-up.",
      status: 422,
    };
  }

  // Negócio mais recente em etapa de perda (perdido/desqualificado) não entra
  // em follow-up. O envio confere de novo (`negocio_em_etapa_de_perda`).
  let emPerda: Set<string>;
  try {
    emPerda = await contatosComNegocioEmPerda(supabase, organizationId, [contactId]);
  } catch (err) {
    return { ok: false, code: "internal_error", message: err instanceof Error ? err.message : String(err), status: 500 };
  }
  if (emPerda.has(contactId)) {
    return {
      ok: false,
      code: "contact_lead_lost",
      message: "O negócio deste contato está numa etapa de perda e ele não entra em follow-up.",
      status: 422,
    };
  }

  // A reserva, quando informada, tem de ser DESTE contato e DESTA organização —
  // nunca confiar em um id que o chamador passou sem conferir o vínculo (a
  // mesma razão de toda query cruzada do produto filtrar organization_id).
  if (input.appointmentId !== undefined) {
    const { data: appointment, error: appointmentErr } = await supabase
      .from("calendar_appointments")
      .select("id, status, event_type_id")
      .eq("organization_id", organizationId)
      .eq("id", input.appointmentId)
      .eq("contact_id", contactId)
      .maybeSingle();
    if (appointmentErr) return { ok: false, code: "internal_error", message: appointmentErr.message, status: 500 };
    if (!appointment) {
      return { ok: false, code: "not_found", message: "Reserva não encontrada para este contato.", status: 404 };
    }
    const { data: eventType, error: eventTypeErr } = await supabase
      .from("calendar_event_types")
      .select("requires_signal")
      .eq("organization_id", organizationId)
      .eq("id", appointment.event_type_id)
      .maybeSingle();
    if (eventTypeErr) return { ok: false, code: "internal_error", message: eventTypeErr.message, status: 500 };
    if (!eventType?.requires_signal || !["pending", "confirmed"].includes(appointment.status)) {
      return { ok: false, code: "appointment_not_eligible", message: "Reserva não está apta ao fluxo de sinal.", status: 422 };
    }
  }

  const { data: version, error: versionErr } = await supabase
    .from("followup_flow_versions")
    .select("graph")
    .eq("organization_id", organizationId)
    .eq("id", pointer.active_version_id)
    .maybeSingle();
  if (versionErr) return { ok: false, code: "internal_error", message: versionErr.message, status: 500 };
  if (!version) {
    return { ok: false, code: "internal_error", message: "Version ativa do fluxo não encontrada.", status: 500 };
  }

  const graph = flowGraphSchema.parse(version.graph);
  const triggerNode = graph.nodes.find((n) => n.type === "trigger");
  if (!triggerNode) {
    return { ok: false, code: "internal_error", message: "Grafo publicado sem nó trigger.", status: 500 };
  }

  // Task 8.6: fixa qual agente arma este enrollment. Se o caller passou agentId,
  // valida que é um agente DA ORG (nunca confia no body pra tenancy). Senão,
  // resolve do próprio pointer (agentes publicados que o habilitam) — mesmo
  // pick determinístico do silence-sweep. Sem nenhum resolvível → null (ok).
  let agentId: string | null = null;
  if (input.agentId !== undefined) {
    const { data: agent, error: agentErr } = await supabase
      .from("ai_agents")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("id", input.agentId)
      .maybeSingle();
    if (agentErr) return { ok: false, code: "internal_error", message: agentErr.message, status: 500 };
    if (!agent) return { ok: false, code: "not_found", message: "Agente não encontrado.", status: 404 };
    agentId = input.agentId;
  } else {
    agentId = await resolveAgentForAutomaticTrigger(
      createSupabaseFollowupGateDb(supabase),
      organizationId,
      pointerId,
    );
  }

  const boundary = input.resolveServiceBoundary
    ? await input.resolveServiceBoundary()
    : await beginServiceAtOrigin(
        supabase,
        organizationId,
        contactId,
        await sessaoDaInscricao(supabase, organizationId, contactId, pointer.trigger_config),
      );
  if (input.resolveServiceBoundary) await assertServiceBoundarySupabase(supabase, boundary);
  const { data: created, error: insErr } = await supabase
    .from("followup_enrollments")
    .insert({
      organization_id: organizationId,
      pointer_id: pointerId,
      version_id: pointer.active_version_id,
      contact_id: contactId,
      current_node_id: triggerNode.id,
      status: "active",
      // next_eval_at omite: default now() do banco (migration 0147). new Date()
      // do processo fica 17–34 ms à frente e o claim `<= now()` pula o tick.
      agent_id: agentId,
      service_boundary: boundary,
      conversation_id: boundary.conversation_id,
      ...(input.appointmentId !== undefined ? { appointment_id: input.appointmentId } : {}),
    })
    .select(ENROLLMENT_LIST_COLUMNS)
    .single();

  if (insErr || !created) {
    if (insErr?.code === "23505") {
      // Duas constraints podem disparar aqui: `idx_followup_enrollments_one_live`
      // (pointer, contact) e, com reserva, `idx_followup_enrollments_one_per_appointment`
      // (pointer, appointment) — a mensagem distingue qual, porque "já está em
      // follow-up" e "esta reserva já teve uma tentativa" pedem ações diferentes
      // de quem lê o erro.
      const eDaReserva = input.appointmentId !== undefined && insErr.message.includes("appointment");
      return {
        ok: false,
        code: "conflict",
        message: eDaReserva
          ? "Esta reserva já teve uma tentativa deste fluxo (1 por reserva)."
          : "Este contato já está em um follow-up ativo (1 por lead na organização).",
        status: 409,
      };
    }
    return {
      ok: false,
      code: "internal_error",
      message: insErr?.message ?? "followup_enrollment_insert_failed",
      status: 500,
    };
  }

  if (input.actorUserId) {
    void audit({
      action: "followup_enrollment.created",
      actorUserId: input.actorUserId,
      organizationId,
      resourceType: "followup_enrollment",
      resourceId: created.id,
      requestId,
      metadata: {
        pointer_id: pointerId,
        contact_id: contactId,
        version_id: pointer.active_version_id,
        agent_id: agentId,
      },
    });
  }

  return { ok: true, enrollment: created as Record<string, unknown> };
}

/**
 * Canal fixado no gatilho de consulta (0377) quando ainda vale — mesma regra de
 * `fn_appointment_recover`: senão, o canal de sempre do follow-up.
 */
async function sessaoDaInscricao(
  supabase: SupabaseClient,
  organizationId: string,
  contactId: string,
  triggerConfig: unknown,
): Promise<string | undefined> {
  const fixado = canalFixadoDoGatilho(triggerConfig);
  if (fixado && !(await conferirCanalDoGatilho(leitorDeCanal(supabase), organizationId, triggerConfig))) return fixado;
  return sessaoDoFollowup(supabase, organizationId, contactId);
}
