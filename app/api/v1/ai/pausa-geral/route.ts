/**
 * POST /api/v1/ai/pausa-geral — o botão "Pausar a IA" do Início.
 *
 * `{ pausada: true }` grava `settings.atendimento.ia_pausada` (quando e quem) e
 * nenhuma conversa da organização é atendida pela IA; os follow-ups adiam e a
 * "Mensagem escrita pela IA" das automações espera (`lib/ai/pausa-geral.ts`).
 * `{ pausada: false }` religa. Idempotente: pedir o estado que já vale não grava
 * nem audita de novo.
 *
 * manager+. A escrita usa o client admin porque a policy de UPDATE em
 * `organizations` é só de super-admin (ver `settings/routing/route.ts`); a org
 * vem da sessão, nunca do corpo.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { lerPausaGeralDaIA, settingsComPausaGeral } from "@/lib/ai/pausa-geral";
import { ApiError } from "@/lib/api/types";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { validateRequest } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpoSchema = z.strictObject({ pausada: z.boolean() });

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "ai_pause" });
  if (!authz.ok) return authz.response;
  const { user, org } = authz;
  const t = (texto: string) => traduzir(texto, user.idioma);

  let input;
  try {
    input = await validateRequest(corpoSchema, req);
  } catch (err) {
    if (err instanceof ApiError) {
      return fail(err.code, err.message, err.status, {
        details: err.details as Record<string, unknown> | undefined,
        requestId,
      });
    }
    throw err;
  }

  const admin = createAdminClient();
  const { data: linha, error: erroLeitura } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", org.orgId)
    .maybeSingle();
  if (erroLeitura || !linha) return fail("internal_error", t("Não foi possível ler a organização."), 500, { requestId });

  const atual = lerPausaGeralDaIA(linha.settings);
  if ((atual !== null) === input.pausada) {
    return ok({ pausada: input.pausada, pausa: atual }, { requestId });
  }

  const pausa = input.pausada
    ? { desde: new Date().toISOString(), por_user_id: user.id, por_nome: user.full_name?.trim() || user.email }
    : null;
  const { error: erroEscrita } = await admin
    .from("organizations")
    .update({ settings: settingsComPausaGeral(linha.settings, pausa) })
    .eq("id", org.orgId);
  if (erroEscrita) return fail("internal_error", t("Não foi possível salvar."), 500, { requestId });

  void audit({
    action: input.pausada ? "ai.organization_paused" : "ai.organization_resumed",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: "organization",
    resourceId: org.orgId,
    requestId,
    metadata: input.pausada ? { desde: pausa!.desde } : { pausada_desde: atual?.desde ?? null },
  });
  return ok({ pausada: input.pausada, pausa }, { requestId });
}
