/**
 * /api/v1/agenda/clinicorp/marcacao — "Marcar também na Clinicorp" (migration 0446).
 *
 *   GET  ligada ou não, as clínicas e categorias da Clinicorp (lidas na hora, só id e
 *        nome) e a clínica de cada unidade e a categoria de cada tipo do CRM
 *   PUT  liga/desliga e grava as duas ligações
 *
 * O profissional de cada pessoa é o "Quem é quem" da rota irmã (`../route.ts`).
 * Gate = manager+, a organização vem da sessão. Escrita pelo admin client, com
 * `organization_id` em toda consulta: a integração nega tudo a `authenticated`.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { FalhaDaClinicorp, pedirAClinicorp } from "@/lib/agenda/clinicorp/cliente";
import { lerCategoriasDaClinicorp, lerClinicasDaClinicorp } from "@/lib/agenda/clinicorp/marcacao";
import { MOTIVOS } from "@/lib/agenda/clinicorp/sincronia.handler";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { traduzir } from "@/lib/i18n/dicionario";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptWebhookSecret } from "@/lib/webhooks/secrets";

export const dynamic = "force-dynamic";

const idDaClinicorp = z.string().regex(/^\d{1,30}$/).nullable();

const configuracaoSchema = z.strictObject({
  ligada: z.boolean(),
  unidades: z.array(z.strictObject({ unit_id: z.string().uuid(), clinica_id: idDaClinicorp })).max(200),
  tipos: z.array(z.strictObject({ event_type_id: z.string().uuid(), categoria_id: idDaClinicorp })).max(500),
});

const autorizar = (requestId: string) => requireRole("manager", { requestId, resource: "calendar_event_types" });

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await autorizar(requestId);
  if (!authz.ok) return authz.response;
  const org = authz.org.orgId;
  const admin = createAdminClient();

  const [{ data: integracao, error }, { data: unidades }, { data: tipos }] = await Promise.all([
    admin
      .from("calendar_clinicorp_integrations")
      .select("api_user, api_token_encrypted, subscriber_id, push_enabled_at")
      .eq("organization_id", org)
      .maybeSingle(),
    admin.from("calendar_units").select("id, name, clinicorp_business_id").eq("organization_id", org).eq("active", true).order("name"),
    admin
      .from("calendar_event_types")
      .select("id, name, clinicorp_category_id")
      .eq("organization_id", org)
      .eq("is_active", true)
      .order("name"),
  ]);
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!integracao?.api_token_encrypted) return ok({ disponivel: false }, { requestId });

  let clinicas: Array<{ id: string; nome: string }> = [];
  let categorias: Array<{ id: string; nome: string }> = [];
  let erroOpcoes: string | null = null;
  const token = await decryptWebhookSecret(admin, String(integracao.api_token_encrypted));
  if (!token) erroOpcoes = MOTIVOS.token_ilegivel;
  else {
    const credencial = { usuario: String(integracao.api_user), token, assinante: integracao.subscriber_id ?? null };
    try {
      const [cl, ca] = await Promise.all([
        // `subscriber_id` é obrigatório aqui pelo Swagger; sem o "ID do assinante", vai o Usuário API.
        pedirAClinicorp(credencial, "/business/list", { parametros: { subscriber_id: credencial.assinante ?? credencial.usuario } }),
        pedirAClinicorp(credencial, "/appointment/list_categories"),
      ]);
      clinicas = lerClinicasDaClinicorp(cl);
      categorias = lerCategoriasDaClinicorp(ca);
    } catch (erro) {
      if (!(erro instanceof FalhaDaClinicorp)) throw erro;
      erroOpcoes = erro.motivo === "indisponivel" ? "A Clinicorp não respondeu. Tente de novo em instantes." : MOTIVOS[erro.motivo];
    }
  }

  return ok(
    {
      disponivel: true,
      ligada: Boolean(integracao.push_enabled_at),
      desde: integracao.push_enabled_at,
      clinicas,
      categorias,
      erro_opcoes: erroOpcoes,
      unidades: (unidades ?? []).map((u) => ({ id: u.id, nome: u.name, clinica_id: u.clinicorp_business_id })),
      tipos: (tipos ?? []).map((t) => ({ id: t.id, nome: t.name, categoria_id: t.clinicorp_category_id })),
    },
    { requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();
  const authz = await autorizar(requestId);
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);

  const lido = configuracaoSchema.safeParse(await req.json().catch(() => ({})));
  if (!lido.success) return fail("validation_failed", t("Configuração inválida."), 422, { requestId });
  const org = authz.org.orgId;
  const admin = createAdminClient();

  const { data: integracao, error } = await admin
    .from("calendar_clinicorp_integrations")
    .select("api_token_encrypted, push_enabled_at")
    .eq("organization_id", org)
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (lido.data.ligada && !integracao?.api_token_encrypted) {
    return fail("validation_failed", t("Salve o Usuário API e o Token API antes de ligar."), 422, { requestId });
  }

  const agora = new Date().toISOString();
  for (const u of lido.data.unidades) {
    const { error: e } = await admin
      .from("calendar_units")
      .update({ clinicorp_business_id: u.clinica_id })
      .eq("organization_id", org)
      .eq("id", u.unit_id);
    if (e) return fail("internal_error", e.message, 500, { requestId });
  }
  for (const tipo of lido.data.tipos) {
    const { error: e } = await admin
      .from("calendar_event_types")
      .update({ clinicorp_category_id: tipo.categoria_id })
      .eq("organization_id", org)
      .eq("id", tipo.event_type_id);
    if (e) return fail("internal_error", e.message, 500, { requestId });
  }
  if (integracao) {
    // Religar começa de agora: o que foi marcado com ela desligada a equipe já lançou à mão.
    const desde = lido.data.ligada ? (integracao.push_enabled_at ?? agora) : null;
    const { error: e } = await admin
      .from("calendar_clinicorp_integrations")
      .update({ push_enabled_at: desde, updated_at: agora })
      .eq("organization_id", org);
    if (e) return fail("internal_error", e.message, 500, { requestId });
  }

  void audit({
    action: "agenda.clinicorp_marcacao_configurada",
    actorUserId: authz.user.id,
    organizationId: org,
    resourceType: "calendar_clinicorp_integration",
    resourceId: authz.org.orgId,
    requestId,
    metadata: {
      ligada: lido.data.ligada,
      unidades_ligadas: lido.data.unidades.filter((u) => u.clinica_id).length,
      tipos_com_categoria: lido.data.tipos.filter((x) => x.categoria_id).length,
    },
  });
  return ok({ ligada: lido.data.ligada }, { requestId });
}
