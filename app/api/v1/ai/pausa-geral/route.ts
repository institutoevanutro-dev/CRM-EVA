/**
 * POST /api/v1/ai/pausa-geral — o botão "Pausar a IA" do Início.
 *
 * `{ pausada: true }` grava `settings.atendimento.ia_pausada` (quando e quem) e
 * nenhuma conversa da organização é atendida pela IA; os follow-ups adiam e a
 * "Mensagem escrita pela IA" das automações espera (`lib/ai/pausa-geral.ts`).
 * `{ pausada: false }` religa. Idempotente: pedir o estado que já vale não grava
 * nem audita de novo.
 *
 * manager+. A escrita é UMA instrução no pool do servidor (`gravarPausaGeral`):
 * troca só `atendimento.ia_pausada` e só quando o estado muda, sem pisar em quem
 * salvar outro ajuste no mesmo instante. A org vem da sessão, nunca do corpo.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { lerPausaGeralDaIA } from "@/lib/ai/pausa-geral";
import { gravarPausaGeral } from "@/lib/ai/pausa-geral-pg";
import { ApiError } from "@/lib/api/types";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { validateRequest } from "@/lib/schemas";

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

  const pool = getRequestPool();
  const pausa = input.pausada
    ? {
        desde: new Date().toISOString(),
        por_user_id: user.id,
        // O formato guardado aceita até 200: nome maior deixaria o valor "torto".
        por_nome: (user.full_name?.trim() || user.email).slice(0, 200),
      }
    : null;
  let gravou: Awaited<ReturnType<typeof gravarPausaGeral>>;
  try {
    gravou = await gravarPausaGeral(pool, org.orgId, pausa);
  } catch {
    return fail("internal_error", t("Não foi possível salvar."), 500, { requestId });
  }
  if (!gravou.mudou) {
    // Já estava no estado pedido (outra aba, dois cliques): devolve o que vale, sem gravar nem auditar.
    const { rows } = await pool.query<{ settings: unknown }>("select settings from organizations where id = $1", [org.orgId]);
    if (rows.length === 0) return fail("internal_error", t("Não foi possível ler a organização."), 500, { requestId });
    const atual = lerPausaGeralDaIA(rows[0]!.settings);
    return ok({ pausada: atual !== null, pausa: atual }, { requestId });
  }
  const atual = lerPausaGeralDaIA({ atendimento: { ia_pausada: gravou.antes } });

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
