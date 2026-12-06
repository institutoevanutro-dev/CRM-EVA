import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { recebeAviso } from "@/lib/avisos-ao-responsavel/regras";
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
 *
 * Número só para quem atende (`recebeAviso`): de outro papel ele nunca recebe
 * aviso, e a ingestão passa a descartar as mensagens desse número. Limpar vale
 * para qualquer papel — quem foi rebaixado com número salvo precisa poder tirar.
 */
const corpo = z.object({ whatsapp_avisos: z.string().max(40).nullable() }).strict();

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ user_id: string }> }) {
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;
  const { user_id } = await ctx.params;
  if (!z.string().uuid().safeParse(user_id).success)
    return fail("not_found", "Membro ativo não encontrado.", 404, { requestId });
  const parsed = corpo.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("validation_error", "Confira o número.", 400, { requestId });

  const bruto = parsed.data.whatsapp_avisos?.trim() ?? "";
  const digitos = bruto === "" ? null : (normalizePhoneBR(bruto)?.slice(1) ?? "");
  if (digitos !== null && !/^[0-9]{10,15}$/.test(digitos))
    return fail("validation_error", "Número inválido. Use DDD e número, ex.: (27) 99000-2201.", 400, { requestId });

  const admin = createAdminClient();
  const { data: membro, error: erroDeLeitura } = await admin
    .from("user_organizations")
    .select("role")
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", user_id)
    .is("revoked_at", null)
    .maybeSingle();
  if (erroDeLeitura) return fail("internal_error", "Não foi possível ler o membro.", 500, { requestId });
  if (!membro) return fail("not_found", "Membro ativo não encontrado.", 404, { requestId });
  if (digitos !== null && !recebeAviso(membro.role))
    return fail(
      "membro_nao_atende",
      "Só quem atende (atendente, gerente ou administrador) recebe avisos. Mude o papel da pessoa antes de cadastrar o número.",
      422,
      { requestId },
    );

  // `role` no filtro: se o papel mudou entre a leitura e a escrita, não grava.
  const { data, error } = await admin
    .from("user_organizations")
    .update({ whatsapp_avisos: digitos })
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", user_id)
    .eq("role", membro.role)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (error) return fail("internal_error", "Não foi possível salvar o WhatsApp.", 500, { requestId });
  if (!data) return fail("conflict", "O vínculo mudou. Atualize e tente novamente.", 409, { requestId });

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
