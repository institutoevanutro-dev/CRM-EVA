import { ErroDeLeitura } from "@/components/empty/ErroDeLeitura";
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { PipelinesClient, type PipelineRow } from "./_client";
import { traduzir } from "@/lib/i18n/dicionario";

export const metadata = { title: "Etapas do funil" };

export const dynamic = "force-dynamic";

/**
 * ⚠️ A PÁGINA É manager+, O EDITOR DE VOCABULÁRIO CONTINUA admin.
 *
 * O mapeamento do funil do agente mora aqui, e a rota que o grava exige manager
 * — é configuração de operação, não de estrutura da empresa. O Painel de
 * Evolução (também manager+) manda o dono da operação para cá quando aponta a
 * lacuna; se a página seguisse admin-only, o CTA levaria metade dos usuários
 * autorizados a um 403 e o ciclo "vejo o problema → conserto" morreria no meio.
 *
 * O editor de vocabulário/custom fields NÃO afrouxou: `updatePipelineConfig`
 * continua recusando quem não é admin no servidor, e a UI dele só é renderizada
 * para admin — esconder o que a ação recusaria é honestidade, não permissão nova.
 */
export default async function PipelinesSettingsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!(user.is_platform_admin && !user.support) && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }
  const podeEditarConfig =
    (user.is_platform_admin && !user.support) || ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_pipelines")
    .select("id, name, slug, vocabulary, settings, color")
    .eq("organization_id", activeOrg.orgId)
    .eq("is_archived", false)
    .order("position");

  const pipelines = (data ?? []) as PipelineRow[];
  const idioma = user.idioma;

  return (
    <div className="flex h-full flex-col gap-6">
      <header>
        <h1 className="titulo-tela">
          {traduzir("Etapas do funil", idioma)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {traduzir("Para onde o agente leva o card em cada passo do atendimento", idioma)}
          {podeEditarConfig
            ? traduzir(", nomes, campos extras e motivos de perda", idioma)
            : ""}
          .
        </p>
      </header>
      {error ? (
        <ErroDeLeitura texto={traduzir("Não foi possível carregar os funis. Recarregue a página.", idioma)} />
      ) : (
        <PipelinesClient pipelines={pipelines} podeEditarConfig={podeEditarConfig} />
      )}
    </div>
  );
}
