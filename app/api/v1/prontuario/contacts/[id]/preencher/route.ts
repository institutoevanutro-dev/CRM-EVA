import { randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { ok, fail } from "@/lib/api/wrappers";
import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import { canonicalPhoneBR } from "@/lib/channels/phone-variants";
import { createAdminClient } from "@/lib/supabase/admin";
import { authorizeProntuario, fillEmptyContactSchema, parseBody, crmOperationError } from "@/lib/prontuario/contacts";

export const dynamic = "force-dynamic";

/**
 * O Prontuário preenche só os campos VAZIOS do contato vinculado (migration 0467).
 * As regras (vínculo, só o vazio, nome intocado, `em_uso`) moram em
 * `fn_prontuario_fill_empty_contact`; a resposta e a auditoria levam só NOMES de campo.
 * O celular BR vai na forma canônica, com o nono (`lib/channels/phone-variants.ts`).
 */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const requestId = randomUUID();
  const authorized = await authorizeProntuario(req, "prontuario:contacts:write", requestId);
  if (!authorized.ok) return authorized.response;
  const id = z.uuid().safeParse((await context.params).id);
  if (!id.success) return fail("validation_failed", "Contato inválido.", 422, { requestId });
  const parsedBody = await parseBody(req, requestId);
  if (!parsedBody.ok) return parsedBody.response;
  const parsed = fillEmptyContactSchema.safeParse(parsedBody.body);
  if (!parsed.success) return fail("validation_failed", "Cadastro inválido.", 422, { requestId });
  const { auth } = authorized;
  // Balde próprio: o preenchimento em lote dos vínculos antigos não pode tirar a vez de vincular pela tela.
  if (!(await checkRateLimit(`prontuario-contacts-fill:${auth.organizationId}:${auth.apiTokenId}`, 60, 60)).allowed)
    return fail("rate_limited", "Tente novamente em um minuto.", 429, { requestId });
  const input = parsed.data;
  const { data, error } = await createAdminClient().rpc("fn_prontuario_fill_empty_contact", {
    p_org: auth.organizationId,
    p_patient: input.source_patient_id,
    p_contact: id.data,
    p_token: auth.apiTokenId,
    p_birth: input.birthdate ?? null,
    p_phone: input.phone_number ? canonicalPhoneBR(input.phone_number) : null,
    p_email: input.email || null,
    p_cpf: input.cpf || null,
    p_address: input.address ?? null,
  });
  if (error) return crmOperationError(error.message, error.code, requestId);
  const result = data as { id: string; updated_at: string; preenchidos: string[]; em_uso: string[] };
  // `em_uso` sozinho também audita: a possível ficha duplicada fica registrada no Histórico de
  // alterações (auditoria), com o contato como alvo. Por enquanto não vira aviso na Central.
  if (result.preenchidos.length > 0 || result.em_uso.length > 0) await audit({ action: "prontuario.contact_filled", actorApiTokenId: auth.apiTokenId,
    organizationId: auth.organizationId, resourceType: "contact", resourceId: result.id, requestId,
    metadata: { campos: result.preenchidos, em_uso: result.em_uso } });
  return ok({ id: result.id, updated_at: result.updated_at, preenchidos: result.preenchidos, em_uso: result.em_uso }, { requestId });
}
