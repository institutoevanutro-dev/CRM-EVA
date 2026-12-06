import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * Épico Operação Visível (F1) — resolve de uma vez os avisos abertos da org:
 * todos, ou os de um assunto.
 *
 * POST. A Central só resolvia item a item (`[id]/route.ts`), e uma
 * instalação real chegou a 144 abertos: a única saída era clicar 144 vezes.
 *
 * ─── O único input é o recorte, e ele tem de ser entendido INTEIRO ────────
 *
 * Sem corpo (ou `{}`) é "todos": a organização vem do cookie validado contra as
 * memberships (`requireRole` → `resolveActiveOrg`) e o ator vem do JWT
 * (`getUser`). Com `{ kind, ate }` o lote fecha só os abertos daquele assunto — é
 * o "Resolver os N deste assunto" da Central.
 *
 * `ate` é a data do aviso mais novo que a tela mostrava. O "N" do botão vem de
 * uma leitura que pode ter 30 s, e sem o corte o pedido de pessoa que chegou
 * nesse meio era resolvido sem nunca ter aparecido (nem tocado o som). Com
 * `kind` ele é OBRIGATÓRIO; no lote geral, vale quando vem. Vai ao banco como
 * veio: o Postgres compara até o microssegundo, e uma data refeita pelo
 * JavaScript deixaria aberto justamente o aviso mais novo da tela.
 *
 * O schema é `.strict()` e JSON quebrado é recusado, de propósito: aqui o
 * perigo do erro é virar "TODOS". Um recorte que a rota não entende
 * (`{ kinds: [...] }`, um corpo cortado no meio) não pode cair no lote sem
 * recorte, que fecha os avisos da clínica inteira.
 *
 * ─── O audit não leva resource_id, e isso é o conserto de um bug ──────────
 *
 * `api_audit_log.resource_id` é `uuid`. Um rótulo como `"bulk"` ali devolve
 * `invalid input syntax for type uuid`, e como o audit é fire-and-forget a
 * mutação segue verde enquanto a trilha some — exatamente o modo de falha que
 * o cabeçalho de `lib/audit/index.ts` documenta, e que
 * `tests/unit/audit-resource-id-e-uuid` reprova. O lote não tem UM recurso: o
 * campo vai nulo e a contagem vai no metadata, o mesmo desenho de
 * `app/api/v1/leads/bulk/route.ts`.
 *
 * Rodada sem efeito (nenhum aviso aberto) não audita: não houve mutação, e
 * auditar o vazio é a mesma poluição que a doutrina já barrou nos crons.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    kind: z.string().regex(/^[a-z0-9_]{1,64}$/).optional(),
    ate: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .refine((corpo) => !corpo.kind || corpo.ate, { path: ["ate"], message: "obrigatório com kind" });

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();

  // Mesmo piso do aviso avulso (`agent` — spec 13 §4, viewer é read-only). O
  // lote é mais largo, mas não é mais destrutivo: resolver não apaga nada,
  // reabrir continua permitido, e a linha resolvida segue visível na aba
  // "Resolvidos". Subir para `manager` exigiria gatear o botão em `manager`
  // também — senão a tela oferece ao atendente o que a rota recusa.
  const authz = await requireRole("agent", { requestId, resource: "agent_inbox_items" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const { user: authUser, org } = authz;

  const texto = await req.text();
  let cru: unknown = {};
  if (texto.trim()) {
    try {
      cru = JSON.parse(texto);
    } catch {
      return fail("invalid_request", t("Body JSON inválido."), 400, { requestId });
    }
  }
  const corpo = bodySchema.safeParse(cru);
  if (!corpo.success) {
    return fail("validation_failed", t("Campos inválidos."), 422, {
      requestId,
      details: corpo.error.flatten(),
    });
  }
  const { kind, ate } = corpo.data;

  // Service role bypassa RLS: o filtro por organização é EXPLÍCITO e vem da org
  // ativa resolvida do cookie, nunca do corpo. Sem ele o update alcançaria os
  // avisos de todos os tenants da instalação.
  const admin = createAdminClient();
  let lote = admin
    .from("agent_inbox_items")
    // `resolved_at`: o PDF de LGPD só escreve "Resolvido em" com a coluna preenchida.
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("organization_id", org.orgId)
    .eq("status", "open");
  if (kind) lote = lote.eq("kind", kind);
  if (ate) lote = lote.lte("created_at", ate);
  const { data, error } = await lote.select("id");
  if (error) {
    return fail("internal_error", t("Falha ao resolver os avisos."), 500, { requestId });
  }

  const count = data?.length ?? 0;
  if (count > 0) {
    await audit({
      action: "ai.inbox_item_status_changed",
      actorUserId: authUser.id,
      organizationId: org.orgId,
      resourceType: "agent_inbox_items",
      resourceId: null,
      requestId,
      metadata: { status: "resolved", bulk: true, count, ...(kind ? { kind } : {}) },
    });
  }

  return ok({ resolved_count: count }, { requestId });
}
