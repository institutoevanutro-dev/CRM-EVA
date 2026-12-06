/**
 * Épico Operação Visível (F1) — central de avisos do agente.
 * GET → agent_inbox_items da org (default: abertos), mais recente primeiro.
 * Na leitura de abertos vêm também os assuntos (`groups`): um por tipo de
 * aviso, contando TODOS os abertos da org. Com `?kind=`, a lista é só a daquele
 * assunto — é o que a Central busca quando a pessoa abre a linha dele.
 * Itens de plataforma (organization_id null) são do operador do sistema, não
 * do tenant — nunca entram aqui.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { resolverDestinosDosAvisos } from "@/lib/ai/inbox-destino";
import { traduzir } from "@/lib/i18n/dicionario";
import { assuntosDaCentral, avisosAbertos, type AssuntoDaCentral } from "@/lib/inicio/meu-dia";
import { FUSO_PADRAO } from "@/lib/inicio/tipos";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  status: z.enum(["open", "ack", "resolved", "all"]).default("open"),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Um assunto só: a lista que a Central busca quando a pessoa abre a linha dele. */
  kind: z.string().regex(/^[a-z0-9_]{1,64}$/).optional(),
});

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "agent_inbox_items" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const { org } = authz;

  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return fail("validation_failed", t("Query inválida."), 422, {
      requestId,
      details: parsed.error.flatten(),
    });
  }
  const { status, limit, kind } = parsed.data;

  const admin = createAdminClient();
  let query = admin
    .from("agent_inbox_items")
    .select("id, kind, severity, title, body, ref_kind, ref_id, status, created_at")
    .eq("organization_id", org.orgId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (status !== "all") {
    query = query.eq("status", status);
  }
  if (kind) {
    query = query.eq("kind", kind);
  }
  const { data, error } = await query;
  if (error) {
    return fail("internal_error", t("Falha ao carregar os avisos."), 500, { requestId });
  }

  // A leitura de abertos (a do sino) conta e AGRUPA numa consulta só: a contagem
  // exata vem no cabeçalho e as linhas dizem o assunto de cada aviso. Fora da aba
  // de abertos, só a contagem. Na lista de um assunto (`kind`), nem ela: cada
  // assunto aberto relê a sua lista a cada 30 s e a tela não usa esse número —
  // `null` diz que ele não foi contado.
  let openCount: number | null = null;
  let groups: AssuntoDaCentral[] | null = null;
  if (status === "open" && !kind) {
    // ponytail: agrupa até 1000 abertos (teto do PostgREST), o mesmo de
    // `avisosAbertos`. Acima disso a soma dos assuntos fica menor que a contagem;
    // se acontecer, o conserto é agrupar no banco.
    const abertos = await admin
      .from("agent_inbox_items")
      .select("kind, severity, created_at", { count: "exact" })
      .eq("organization_id", org.orgId)
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(1000);
    // Sem os assuntos a tela diria "nenhum aviso em aberto": melhor o erro.
    if (abertos.error) {
      return fail("internal_error", t("Falha ao carregar os avisos."), 500, { requestId });
    }
    openCount = abertos.count ?? 0;
    groups = assuntosDaCentral(abertos.data ?? []);
  } else if (!kind) {
    const abertos = await admin
      .from("agent_inbox_items")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org.orgId)
      .eq("status", "open");
    openCount = abertos.count ?? 0;
  }

  const db = await createClient();
  const items = await resolverDestinosDosAvisos(db, org.orgId, org.role, data ?? []);

  // O sino conta os avisos DA PESSOA — o mesmo recorte do Início (decisão do
  // André, 18/11) —, e não os 144 da clínica. Falhou? `null`: o sino some em
  // vez de mostrar um número errado.
  let myOpenCount: number | null = null;
  if (status === "open" && !kind) {
    try {
      const meus = await avisosAbertos(db, {
        orgId: org.orgId,
        userId: authz.user.id,
        agora: new Date(),
        fuso: FUSO_PADRAO,
        idioma: authz.user.idioma,
        papel: org.role,
      });
      if (meus.ok) myOpenCount = meus.total;
    } catch {
      myOpenCount = null;
    }
  }
  return ok({ items, open_count: openCount, my_open_count: myOpenCount, groups }, { requestId });
}
