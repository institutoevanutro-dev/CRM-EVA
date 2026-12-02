/**
 * CHEGOU NA RECEPÇÃO E EM ATENDIMENTO — os efeitos (migration 0447).
 *
 * A gravação é do banco (fn_appointment_arrival, fn_appointment_attending). Aqui
 * ficam a auditoria e a linha "Paciente chegou à clínica" na linha do tempo do
 * negócio ativo do contato, pela mesma âncora da presença confirmada
 * (emitirNaLinhaDoTempoDoNegocio). Desfazer e "Em atendimento" só auditam: a
 * linha do tempo conta o que o paciente fez, não o vai e volta da tela.
 * Nunca lança: a marca já está gravada.
 */
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/api/handlers/types";
import type { SupabaseClient } from "@supabase/supabase-js";

import { emitirNaLinhaDoTempoDoNegocio } from "./lead-ativo-do-contato";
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

  await emitirNaLinhaDoTempoDoNegocio(db, {
    organizationId: e.organizationId,
    contactId: e.contactId,
    appointmentId: e.appointmentId,
    tipo: ATIVIDADE_DA_CHEGADA,
    actor: e.actor,
    reason: "A recepção registrou que o paciente chegou",
    payload: {},
    origem: "agenda (chegada na recepção)",
    requestId: e.requestId,
  });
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
