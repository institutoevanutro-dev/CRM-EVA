/**
 * CHEGOU NA RECEPÇÃO E EM ATENDIMENTO — os efeitos (migration 0447).
 *
 * A gravação é do banco (fn_appointment_arrival, fn_appointment_attending). Aqui
 * ficam a auditoria e a linha "Paciente chegou à clínica" na linha do tempo do
 * negócio ativo do contato, pela mesma régua de registrarPresencaConfirmada
 * (lib/agenda/confirmacao-do-lembrete.ts). Desfazer e "Em atendimento" só
 * auditam: a linha do tempo conta o que o paciente fez, não o vai e volta da tela.
 * Nunca lança: a marca já está gravada.
 */
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/api/handlers/types";
import { emitLeadActivity } from "@/lib/leads/activity-emitter";
import { registraFalhaDeAtividade } from "@/lib/leads/activity-write-failure";
import type { SupabaseClient } from "@supabase/supabase-js";

import { leadAtivoDoContato } from "./lead-ativo-do-contato";
import type { AtividadeDaAgenda } from "./tipos";

/** A linha "Paciente chegou à clínica" na timeline do negócio. */
export const ATIVIDADE_DA_CHEGADA = "appointment_patient_arrived" satisfies AtividadeDaAgenda;

export async function registrarChegada(
  db: SupabaseClient,
  e: { organizationId: string; appointmentId: string; contactId: string; chegou: boolean; actor: Actor; requestId?: string },
): Promise<void> {
  void audit({
    action: e.chegou ? "agenda.appointment_arrived" : "agenda.appointment_arrival_undone",
    actorUserId: e.actor.type === "user" ? e.actor.id : null,
    organizationId: e.organizationId,
    resourceType: "calendar_appointment",
    resourceId: e.appointmentId,
    requestId: e.requestId,
    metadata: { appointment_id: e.appointmentId },
  });
  if (!e.chegou) return;

  const falha = (ancora: string, erro: string | undefined, origem = "agenda (chegada na recepção)") =>
    registraFalhaDeAtividade(db, {
      organizationId: e.organizationId,
      leadId: ancora,
      tipo: ATIVIDADE_DA_CHEGADA,
      origem,
      erro,
      requestId: e.requestId,
    });
  let leadId: string | null = null;
  try {
    leadId = await leadAtivoDoContato(db, e.organizationId, e.contactId);
    if (!leadId) return await falha(e.contactId, undefined, "agenda (sem negócio aberto para ancorar)");
    const { ok, error } = await emitLeadActivity(db, {
      organizationId: e.organizationId,
      leadId,
      contactId: e.contactId,
      type: ATIVIDADE_DA_CHEGADA,
      sourceModule: "agenda",
      sourceId: e.appointmentId,
      actor: e.actor,
      reason: "A recepção registrou que o paciente chegou",
      payload: {},
    });
    if (!ok) await falha(leadId, error);
  } catch (err) {
    await falha(leadId ?? e.contactId, err instanceof Error ? err.message.slice(0, 160) : "desconhecido");
  }
}

/** "Em atendimento" pela integração do Prontuário: só auditoria, com o token que pediu. */
export function registrarEmAtendimento(e: { organizationId: string; appointmentId: string; apiTokenId: string; requestId?: string }): void {
  void audit({
    action: "agenda.appointment_attending",
    actorUserId: null,
    organizationId: e.organizationId,
    resourceType: "calendar_appointment",
    resourceId: e.appointmentId,
    requestId: e.requestId,
    metadata: { appointment_id: e.appointmentId, via: "integracao_prontuario", api_token_id: e.apiTokenId },
  });
}
