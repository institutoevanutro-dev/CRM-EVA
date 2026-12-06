import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { normalizePhoneBR } from "@/lib/channels/phone-variants";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * "WhatsApp para avisos" da pessoa NESTA organização (spec 2026-12-05).
 *
 * `manager` ou acima edita (Decisão do plano 8). A policy de UPDATE de
 * `user_organizations` é só de `admin`, por isso a escrita vai pelo admin
 * client — com a organização da SESSÃO (`requireRole`) e o membro filtrados à
 * mão. Grava só dígitos com DDI, o formato da CHECK da migration 0456. A
 * auditoria diz só se ficou preenchido: o número é dado pessoal.
 */
const corpo = z.object({ whatsapp_avisos: z.string().max(40).nullable() }).strict();

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ user_id: string }> }) {
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;
  const { user_id } = await ctx.params;
  const parsed = corpo.safeParse(await req.json().catch(() => null));
  if (!z.string().uuid().safeParse(user_id).success || !parsed.success)
    return fail("validation_error", "Confira o número.", 400, { requestId });

  const bruto = parsed.data.whatsapp_avisos?.trim() ?? "";
  const digitos = bruto === "" ? null : (normalizePhoneBR(bruto)?.slice(1) ?? "");
  if (digitos !== null && !/^[0-9]{10,15}$/.test(digitos))
    return fail("validation_error", "Número inválido. Use DDD e número, ex.: (27) 99000-2201.", 400, { requestId });

  const { data, error } = await createAdminClient()
    .from("user_organizations")
    .update({ whatsapp_avisos: digitos })
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", user_id)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (error) return fail("internal_error", "Não foi possível salvar o WhatsApp.", 500, { requestId });
  if (!data) return fail("not_found", "Membro ativo não encontrado.", 404, { requestId });

  void audit({
    action: "team.whatsapp_avisos_changed",
    organizationId: authz.org.orgId,
    actorUserId: authz.user.id,
    resourceType: "membership",
    resourceId: data.id,
    requestId,
    metadata: { user_id, preenchido: digitos !== null },
  });
  return ok({ user_id, whatsapp_avisos: digitos }, { requestId });
}
