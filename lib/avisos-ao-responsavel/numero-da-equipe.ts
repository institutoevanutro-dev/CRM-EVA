/**
 * O WhatsApp de aviso da equipe NÃO é paciente (spec 2026-12-05).
 *
 * A ingestão pergunta isto antes de criar contato, nos dois caminhos (o "ok"
 * que a pessoa responde e o eco do aviso que a clínica mandou). Na dúvida, a
 * mensagem PASSA: descartar um paciente é pior que deixar entrar um "ok"
 * (Decisão do plano 13).
 * ponytail: uma leitura por mensagem; cache por organização se a ingestão pesar.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { samePhone } from "@/lib/channels/phone-variants";
import { logger } from "@/lib/logger";

/** `numeros` são os dígitos com DDI gravados em `user_organizations.whatsapp_avisos`. */
export function numeroEstaNaLista(telefone: string, numeros: ReadonlyArray<string>): boolean {
  return numeros.some((n) => samePhone(telefone, `+${n}`));
}

export async function ehNumeroDeAvisoDaEquipe(
  admin: SupabaseClient,
  org: string,
  telefone: string | null,
): Promise<boolean> {
  if (!telefone) return false;
  try {
    const { data, error } = await admin
      .from("user_organizations")
      .select("whatsapp_avisos")
      .eq("organization_id", org)
      .is("revoked_at", null)
      .not("whatsapp_avisos", "is", null);
    if (error) throw new Error(error.message);
    const numeros = (data ?? []).flatMap((l: { whatsapp_avisos: unknown }) =>
      typeof l.whatsapp_avisos === "string" ? [l.whatsapp_avisos] : [],
    );
    return numeroEstaNaLista(telefone, numeros);
  } catch (err) {
    logger.warn("[avisos-ao-responsavel] números da equipe ilegíveis — a mensagem segue", {
      organization_id: org,
      error: err instanceof Error ? err.message.slice(0, 200) : "erro desconhecido",
    });
    return false;
  }
}
