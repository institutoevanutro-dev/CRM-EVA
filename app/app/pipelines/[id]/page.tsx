import { notFound, redirect } from "next/navigation";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { PipelinePageClient } from "./_client";

export const metadata = { title: "Funil" };

export const dynamic = "force-dynamic";

export default async function PipelinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const { id } = await params;
  const supabase = await createClient();
  // Mesma razão da Agenda: a RLS é piso, não escopo. Sem este filtro o funil de
  // OUTRA organização do mesmo usuário abre, e o quadro monta com as etapas de
  // um lugar e o cabeçalho de outro.
  const { data: pipeline } = await supabase
    .from("crm_pipelines")
    .select("id, name, vocabulary, color")
    .eq("organization_id", activeOrg.orgId)
    .eq("id", id)
    .maybeSingle();
  if (!pipeline) notFound();
  // A lista que alimenta o seletor de troca rápida: os mesmos vivos da tela de
  // Funis (`app/app/kanban/page.tsx`), só `id` + `name` + `color`, com o MESMO
  // filtro de organização do funil acima. Arquivado não entra: trocar para um
  // funil que não recebe negócio seria destino que não existe.
  const { data: funis } = await supabase
    .from("crm_pipelines")
    .select("id, name, color")
    .eq("organization_id", activeOrg.orgId)
    .eq("is_archived", false)
    .order("position");
  // `fusoUtilizavel`, como na Agenda: a coluna não é validada por escritor
  // nenhum, e o `Intl` LANÇA com fuso inválido.
  return (
    <PipelinePageClient
      pipelineId={id}
      initialName={pipeline.name}
      initialColor={(pipeline as { color?: string | null }).color ?? null}
      funis={funis ?? []}
      fuso={fusoUtilizavel(activeOrg.timezone)}
    />
  );
}
