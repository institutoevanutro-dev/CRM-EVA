import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Dos `contactIds`, os cujo negócio MAIS RECENTE (por criação, fora os
 * arquivados) está numa etapa de perda — `crm_stages.is_lost`, a marca da
 * etapa, nunca o nome. O mais recente, e não "algum": um perdido antigo não
 * cala quem voltou e abriu (ou ganhou) negócio novo.
 *
 * É a MESMA regra que `lerFatosDoEnvio` confere antes de cada envio
 * (`negocio_em_etapa_de_perda`); aqui ela evita a inscrição.
 */
export async function contatosComNegocioEmPerda(
  admin: SupabaseClient,
  organizationId: string,
  contactIds: string[],
): Promise<Set<string>> {
  if (contactIds.length === 0) return new Set();
  const { data, error } = await admin
    .from("crm_leads")
    .select("contact_id, crm_stages!crm_leads_stage_id_fkey!inner(is_lost)")
    .eq("organization_id", organizationId)
    .in("contact_id", contactIds)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw new Error(error.message);
  return maisRecenteEmPerda(
    (data ?? []) as unknown as Array<{ contact_id: string; crm_stages: { is_lost: boolean } | null }>,
  );
}

/** Linhas já ordenadas do mais recente para o mais antigo: decide a primeira de cada contato. */
export function maisRecenteEmPerda(
  linhas: Array<{ contact_id: string; crm_stages: { is_lost: boolean } | null }>,
): Set<string> {
  const vistos = new Set<string>();
  const emPerda = new Set<string>();
  for (const l of linhas) {
    if (vistos.has(l.contact_id)) continue;
    vistos.add(l.contact_id);
    if (l.crm_stages?.is_lost === true) emPerda.add(l.contact_id);
  }
  return emPerda;
}
