import type { SupabaseClient } from "@supabase/supabase-js";

import type { Actor } from "@/lib/api/handlers/types";
import { resolveActiveLeadForContact, type LeadCandidate } from "@/lib/leads/active-lead";
import { emitLeadActivity } from "@/lib/leads/activity-emitter";
import { registraFalhaDeAtividade } from "@/lib/leads/activity-write-failure";

import type { AtividadeDaAgenda } from "./tipos";

/**
 * O negócio ativo do contato, onde as atividades da agenda ancoram, pela MESMA
 * régua do resto do produto.
 *
 * `resolveActiveLeadForContact` distingue três desfechos que um `limit(2)` não
 * distingue: roteou, `no_open_lead` e `ambiguous_open_leads`. Os dois últimos
 * NÃO são erro: o agendamento existe e a atividade não nasce, porque não há
 * negócio a que ancorar.
 *
 * Usada pelo handler da agenda e por `emitirNaLinhaDoTempoDoNegocio`, logo abaixo.
 */
export async function leadAtivoDoContato(
  db: SupabaseClient,
  organizationId: string,
  contactId: string,
): Promise<string | null> {
  const [{ data: candidatos }, { data: padrao }] = await Promise.all([
    db
      .from("crm_leads")
      .select("id, organization_id, pipeline_id, status, last_activity_at, created_at")
      .eq("organization_id", organizationId)
      .eq("contact_id", contactId),
    db
      .from("crm_pipelines")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("is_default", true)
      .eq("is_archived", false)
      .maybeSingle(),
  ]);

  const rota = resolveActiveLeadForContact((candidatos ?? []) as LeadCandidate[], {
    defaultPipelineId: (padrao as { id: string } | null)?.id ?? null,
  });
  return rota.routed ? rota.leadId : null;
}

/**
 * Uma atividade da agenda na linha do tempo do negócio ativo do contato, pela
 * régua de `leadAtivoDoContato`. Sem negócio, ou com a escrita falhando, o
 * rastro vira `event_log` por `registraFalhaDeAtividade`, com o id do negócio
 * quando há um e o do contato quando não há.
 *
 * Usada pela presença confirmada (`confirmacao-do-lembrete.ts`) e pela chegada
 * na recepção (`chegada-na-recepcao.ts`): a regra de ancorar mora num lugar só.
 * Nunca lança: quem chama já gravou o que a atividade conta.
 */
export async function emitirNaLinhaDoTempoDoNegocio(
  db: SupabaseClient,
  e: {
    organizationId: string;
    contactId: string;
    appointmentId: string;
    tipo: AtividadeDaAgenda;
    actor: Actor;
    /** Sem dado de paciente: aparece na tela e no export LGPD. */
    reason: string;
    payload: Record<string, unknown>;
    /** Onde aconteceu, para o aviso de falha apontar o caminho. */
    origem: string;
    requestId?: string;
    /**
     * Ancora no negócio da atividade MAIS RECENTE deste tipo do mesmo compromisso, e não
     * no aberto agora: o desmentido vai para onde o fato foi contado. Sem ela, a régua de
     * sempre.
     */
    ancorarNoNegocioDe?: AtividadeDaAgenda;
  },
): Promise<void> {
  const falha = (ancora: string, erro: string | undefined, origem = e.origem) =>
    registraFalhaDeAtividade(db, {
      organizationId: e.organizationId,
      leadId: ancora,
      tipo: e.tipo,
      origem,
      erro,
      requestId: e.requestId,
    });
  let leadId: string | null = null;
  try {
    if (e.ancorarNoNegocioDe) {
      const { data } = await db
        .from("crm_lead_activities")
        .select("lead_id")
        .eq("organization_id", e.organizationId)
        .eq("source_module", "agenda")
        .eq("type", e.ancorarNoNegocioDe)
        .eq("source_id", e.appointmentId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      leadId = (data as { lead_id: string } | null)?.lead_id ?? null;
    }
    leadId ??= await leadAtivoDoContato(db, e.organizationId, e.contactId);
    if (!leadId) return await falha(e.contactId, undefined, "agenda (sem negócio aberto para ancorar)");

    const { ok, error } = await emitLeadActivity(db, {
      organizationId: e.organizationId,
      leadId,
      contactId: e.contactId,
      type: e.tipo,
      sourceModule: "agenda",
      sourceId: e.appointmentId,
      actor: e.actor,
      reason: e.reason,
      payload: e.payload,
    });
    if (!ok) await falha(leadId, error);
  } catch (err) {
    await falha(leadId ?? e.contactId, err instanceof Error ? err.message.slice(0, 160) : "desconhecido");
  }
}
