import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * POST /api/v1/ai/followup-flows/:id/publish — valida o draft_graph
 * (validateFlowForPublish, Task 2.2) e, se válido, publica atomicamente via
 * fn_publish_followup_flow_version (migration 0056): insert da version +
 * ativação do pointer (active_version_id + status='active') numa função só,
 * sem janela onde a version fica órfã. EXECUTE da função é só service_role
 * (revogado de authenticated) — por isso o client aqui é o admin, com
 * organization_id sempre filtrado explicitamente (nunca do body).
 *
 * 422 validation_failed com details.errors (mesmo shape de PublishValidationError)
 * se draft_graph ausente ou reprovado na validação estrutural/semântica.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { idsDeEtapaCitados, nomesDeModeloCitados, validateFlowForPublish, type ModeloDoNumero } from "@/lib/followup/validate-publish";
import { conferirCanal, conferirCanalDoGatilho, leitorDeCanal } from "@/lib/followup/canal-do-gatilho";
import { publishFollowupFlowVersion } from "@/lib/followup/publish";
import type { FlowGraph } from "@/lib/followup/graph-schema";
import { logger } from "@/lib/logger";
import { traduzir } from "@/lib/i18n/dicionario";
import { variantesDoItem } from "@/lib/midias/esquemas";
import { hojeNaClinica, situacaoDaMidia, SITUACAO_LEGIVEL } from "@/lib/midias/termo";

export const dynamic = "force-dynamic";

const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteCtx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const { id } = await ctx.params;
  if (!UUID_RX.test(id)) {
    return fail("invalid_request", "id inválido.", 400, { requestId });
  }

  const authz = await requireRole("manager", { requestId, resource: "followup_flows" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const { user, org: activeOrg } = authz;

  const admin = createAdminClient();
  const { data: pointer, error: fetchErr } = await admin
    .from("followup_flow_pointers")
    .select("id, draft_graph, trigger_config")
    .eq("id", id)
    .eq("organization_id", activeOrg.orgId)
    .maybeSingle();
  if (fetchErr) return fail("internal_error", fetchErr.message, 500, { requestId });
  if (!pointer) return fail("not_found", t("Fluxo não encontrado."), 404, { requestId });

  // ⚠️ ALLOWLIST, NÃO DENYLIST — e a diferença não é estilo.
  //
  // A versão anterior recusava UM literal (`conversation_end`) e deixava passar
  // qualquer outro. Só que `trigger_config` é `jsonb` SEM CHECK, e este publish
  // lê a linha CRUA do banco — não passa pelo Zod do PATCH. Então uma linha
  // escrita por SQL à mão, por um clone open-source, ou por uma versão futura do
  // produto, publicava `status='active'` e nunca enrollava ninguém: fluxo morto
  // com cara de vivo, que é o desfecho exato que este bloco existe para impedir.
  //
  // Kind entra neste conjunto só DEPOIS de ter motor de enrollment vivo:
  // `manual`/`webhook` (POST enroll + ação de regra), `silence` (silence-sweep),
  // `stage_change` (gatilho-etapa), `case_opened` (gatilho-caso) e
  // `appointment_no_show` e `appointment_attended` (followup-gatilho-presenca.v1,
  // confirmação humana de falta e de presença).
  const KINDS_COM_MOTOR = new Set(["manual", "webhook", "silence", "stage_change", "case_opened", "appointment_no_show", "appointment_attended"]);
  const trigger = (pointer.trigger_config ?? { kind: "manual" }) as {
    kind?: string;
    params?: { stage_id?: string };
  };
  const triggerKind = trigger.kind ?? "manual";
  if (!KINDS_COM_MOTOR.has(triggerKind)) {
    return fail(
      "trigger_kind_not_implemented",
      `O gatilho «${triggerKind}» não está disponível — use Etapa do funil, Silêncio ou Manual.`,
      422,
      { requestId },
    );
  }

  // ⚠️ ETAPA QUE NÃO EXISTE MAIS É FLUXO MORTO COM CARA DE VIVO. O gatilho casa
  // o `to_stage_id` do evento com este `stage_id`: apontando para etapa apagada,
  // arquivada ou de outra org, o pointer fica `active` e nunca enrolla ninguém —
  // exatamente o desfecho que o bloqueio acima existe para evitar. A recusa é
  // aqui, no momento em que há um humano na tela para corrigir.
  if (triggerKind === "stage_change") {
    const stageId = trigger.params?.stage_id;
    if (!stageId || !UUID_RX.test(stageId)) {
      return fail(
        "trigger_stage_missing",
        t("Escolha a etapa do funil que dispara este fluxo antes de publicar."),
        422,
        { requestId },
      );
    }
    const { data: stage, error: stageErr } = await admin
      .from("crm_stages")
      .select("id, name, is_archived")
      .eq("id", stageId)
      .eq("organization_id", activeOrg.orgId)
      .maybeSingle();
    if (stageErr) return fail("internal_error", stageErr.message, 500, { requestId });
    if (!stage) {
      return fail(
        "trigger_stage_not_found",
        t("A etapa escolhida para o gatilho não existe mais neste funil — escolha outra."),
        422,
        { requestId },
      );
    }
    if (stage.is_archived) {
      return fail(
        "trigger_stage_archived",
        `A etapa «${stage.name}» está arquivada e nunca receberia um negócio — escolha uma etapa ativa.`,
        422,
        { requestId },
      );
    }
  }

  // O canal fixado pode ter sido excluído DEPOIS de salvo: a recusa é aqui,
  // com um humano na tela. (O banco ainda voltaria ao canal da consulta.)
  const recusaDoCanal = await conferirCanalDoGatilho(leitorDeCanal(admin), activeOrg.orgId, pointer.trigger_config);
  if (recusaDoCanal) return fail(recusaDoCanal.code, t(recusaDoCanal.message), recusaDoCanal.status, { requestId });

  if (!pointer.draft_graph) {
    return fail("validation_failed", t("Fluxo não tem rascunho pronto para publicar."), 422, {
      requestId,
      details: {
        errors: [
          {
            node_id: null,
            code: "no_trigger",
            message: t("draft_graph ausente — monte o fluxo antes de publicar."),
          },
        ],
      },
    });
  }

  const graph = pointer.draft_graph as unknown as FlowGraph;
  // "Enviar pelo número" de cada passo: da organização, não excluído, WhatsApp.
  // O motor confere de novo no envio; aqui é para o operador saber na hora.
  for (const no of graph.nodes ?? []) {
    if (no.type !== "action" || !no.config.channel_session_id) continue;
    const recusa = UUID_RX.test(no.config.channel_session_id)
      ? await conferirCanal(leitorDeCanal(admin), activeOrg.orgId, no.config.channel_session_id)
      : { code: "trigger_channel_not_found", message: "O número escolhido para o envio não existe nesta conta. Escolha outro.", status: 422 };
    if (recusa) {
      return fail(recusa.code, `${t("Passo")} «${no.label}»: ${t(recusa.message)}`, recusa.status, { requestId, details: { node_id: no.id } });
    }
  }
  // As etapas que caixas "mover no funil" citam — da organização, nunca de outra.
  // Só ids com forma de uuid vão ao banco (outro texto viraria 500); o resto
  // fica fora do mapa e o publish recusa como etapa inexistente.
  const idsDeEtapa = idsDeEtapaCitados(graph.nodes ?? []).filter((id) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id),
  );
  const etapasCitadas = new Map<string, { nome: string; arquivada: boolean }>();
  if (idsDeEtapa.length > 0) {
    const { data: linhas, error: etapasErr } = await admin
      .from("crm_stages")
      .select("id, name, is_archived")
      .eq("organization_id", activeOrg.orgId)
      .in("id", idsDeEtapa);
    if (etapasErr) return fail("internal_error", etapasErr.message, 500, { requestId });
    for (const l of linhas ?? []) etapasCitadas.set(l.id, { nome: l.name, arquivada: l.is_archived === true });
  }
  // Os modelos que passos de texto/mídia usam fora das 24h — da organização.
  const nomesDeModelo = nomesDeModeloCitados(graph.nodes ?? []);
  let modelosCitados: ModeloDoNumero[] = [];
  if (nomesDeModelo.length > 0) {
    const { data: linhas, error: modelosErr } = await admin
      .from("meta_templates")
      .select("name, language, status, channel_session_id, components, parameter_format, saved_values")
      .eq("organization_id", activeOrg.orgId)
      .in("name", nomesDeModelo);
    if (modelosErr) return fail("internal_error", modelosErr.message, 500, { requestId });
    modelosCitados = (linhas ?? []) as ModeloDoNumero[];
  }
  const validation = validateFlowForPublish(graph, { etapas: etapasCitadas, modelos: modelosCitados });
  if (!validation.ok) {
    return fail("validation_failed", t("Fluxo reprovado na validação de publish."), 422, {
      requestId,
      details: { errors: validation.errors },
    });
  }

  const result = await publishFollowupFlowVersion(admin, {
    orgId: activeOrg.orgId,
    pointerId: id,
    graph,
    createdBy: user.id,
  });
  if (!result.ok) {
    if (result.code === "pointer_not_found") {
      return fail("not_found", t("Fluxo não encontrado."), 404, { requestId });
    }
    return fail("internal_error", result.message, 500, { requestId });
  }

  const { data: updatedPointer, error: reloadErr } = await admin
    .from("followup_flow_pointers")
    .select("id, status, active_version_id, updated_at")
    .eq("id", id)
    .eq("organization_id", activeOrg.orgId)
    .single();
  if (reloadErr || !updatedPointer) {
    return fail("internal_error", reloadErr?.message ?? "followup_flow_reload_failed", 500, {
      requestId,
    });
  }

  void audit({
    action: "followup_flow.published",
    actorUserId: user.id,
    organizationId: activeOrg.orgId,
    resourceType: "followup_flow_pointer",
    resourceId: id,
    requestId,
    metadata: { version_id: result.version_id },
  });

  // Aviso, não bloqueio: mídia que não sai agora vira passo pulado em runtime
  // (o fluxo segue), mas quem publica merece saber antes.
  const mediaNodes = graph.nodes.flatMap((n) =>
    n.type === "action" && n.config.mode === "media"
      ? [{ node_id: n.id, media_id: n.config.media_id, nome: n.label.trim() || n.id }]
      : [],
  );
  const warnings: Array<{ node_id: string; message: string }> = [];
  if (mediaNodes.length > 0) {
    const { data: itens, error: midiaErr } = await admin
      .from("media_library_items")
      .select("id, contains_person, consent_signed_at, consent_expires_at, consent_revoked_at, variants")
      .eq("organization_id", activeOrg.orgId)
      .in("id", [...new Set(mediaNodes.map((m) => m.media_id))]);
    if (midiaErr) {
      // Falha de leitura não é "mídia ausente": sem aviso é melhor que aviso falso.
      logger.warn("[followup.publish] media lookup failed", { error: midiaErr.message, requestId });
      return ok({ ...updatedPointer, warnings }, { requestId });
    }
    const porId = new Map((itens ?? []).map((i) => [i.id, i]));
    const hoje = hojeNaClinica();
    for (const { node_id, media_id, nome } of mediaNodes) {
      const item = porId.get(media_id);
      if (!item) {
        warnings.push({ node_id, message: `${t("Passo")} "${nome}": ${t("Mídia não encontrada na biblioteca.")}` });
        continue;
      }
      const situacao = situacaoDaMidia(
        { ...item, variants: variantesDoItem(item.variants, activeOrg.orgId, item.id) },
        hoje,
      );
      if (situacao !== "pronta") {
        warnings.push({
          node_id,
          message: `${t("Passo")} "${nome}": ${t("Esta mídia não pode ser enviada agora")}: ${t(SITUACAO_LEGIVEL[situacao])}.`,
        });
      }
    }
  }

  return ok({ ...updatedPointer, warnings }, { requestId });
}
