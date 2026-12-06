"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { TIPOS_DE_CASO } from "@/lib/ai/case-copy";
import { audit } from "@/lib/audit";
import { podeAdministrarEmpresa } from "@/lib/auth/pode-administrar-empresa";
import { loadAuthUser, mfaEmDivida, resolveActiveOrg } from "@/lib/auth/server";
import { ASSUNTO_PADRAO, PAPEIS_QUE_RECEBEM_AVISO } from "@/lib/avisos-ao-responsavel/regras";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";
import { supportWriteError } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

/** O vocabulário vem das constantes; `assunto` não tem CHECK no banco (vocabulário aberto). */
const ASSUNTOS = [ASSUNTO_PADRAO, ...Object.keys(TIPOS_DE_CASO)] as [string, ...string[]];

const responsaveisSchema = z
  .array(z.object({ assunto: z.enum(ASSUNTOS), user_id: z.string().uuid().nullable() }).strict())
  .max(ASSUNTOS.length)
  .refine((l) => new Set(l.map((r) => r.assunto)).size === l.length);

export type ResponsavelPorAssunto = { assunto: string; user_id: string | null };
export type SalvarResponsaveisResult = { ok: true } | { ok: false; error: string };

/**
 * Grava "Quem resolve cada assunto" (spec 2026-12-05). Gates de
 * `atualizarLembreteDeCasoParado` (Decisão do plano 8): suporte não escreve,
 * `podeAdministrarEmpresa`, dívida de MFA. Escreve pelo admin client — as
 * tabelas novas só dão SELECT a `authenticated` (Decisão do plano 3) — com a
 * organização da SESSÃO. Responsável tem de ser membro ativo desta organização
 * com papel de atender (Decisão do plano 19). `user_id` nulo = "Ninguém".
 */
export async function salvarResponsaveisPorAssunto(
  input: ResponsavelPorAssunto[],
): Promise<SalvarResponsaveisResult> {
  const parsed = responsaveisSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation_failed" };

  const authUser = await loadAuthUser();
  if (!authUser) return { ok: false, error: "unauthenticated" };
  if (supportWriteError(authUser.support)) return { ok: false, error: "forbidden" };
  const activeOrg = await resolveActiveOrg(authUser);
  if (!activeOrg) return { ok: false, error: "forbidden_tenant" };
  if (!podeAdministrarEmpresa(authUser, activeOrg)) return { ok: false, error: "forbidden_role" };
  if (await mfaEmDivida()) return { ok: false, error: "mfa_required" };

  const org = activeOrg.orgId;
  const admin = createAdminClient();
  const escolhidos = [...new Set(parsed.data.flatMap((r) => (r.user_id ? [r.user_id] : [])))];
  if (escolhidos.length > 0) {
    const { data, error } = await admin
      .from("user_organizations")
      .select("user_id")
      .eq("organization_id", org)
      .is("revoked_at", null)
      .in("role", [...PAPEIS_QUE_RECEBEM_AVISO])
      .in("user_id", escolhidos);
    if (error) return { ok: false, error: "internal_error" };
    if ((data ?? []).length !== escolhidos.length) return { ok: false, error: "validation_failed" };
  }

  const apagar = parsed.data.filter((r) => !r.user_id).map((r) => r.assunto);
  if (apagar.length > 0) {
    const { error } = await admin
      .from("responsaveis_por_assunto")
      .delete()
      .eq("organization_id", org)
      .in("assunto", apagar);
    if (error) return { ok: false, error: "internal_error" };
  }
  const agora = new Date().toISOString();
  const gravar = parsed.data.flatMap((r) =>
    r.user_id ? [{ organization_id: org, assunto: r.assunto, user_id: r.user_id, updated_at: agora }] : [],
  );
  if (gravar.length > 0) {
    const { error } = await admin
      .from("responsaveis_por_assunto")
      .upsert(gravar, { onConflict: "organization_id,assunto" });
    if (error) return { ok: false, error: "internal_error" };
  }

  const hdrs = await headers();
  await audit({
    action: "ai.responsaveis_por_assunto_configurados",
    organizationId: org,
    actorUserId: authUser.id,
    resourceType: "organization",
    resourceId: activeOrg.orgId,
    requestId: hdrs.get("x-request-id"),
    ip: ipDoCliente(hdrs),
    userAgent: hdrs.get("user-agent") ?? null,
    metadata: { responsaveis: parsed.data },
  });

  revalidatePath("/app/settings/atendimento");
  return { ok: true };
}
