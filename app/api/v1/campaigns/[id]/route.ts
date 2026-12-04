/**
 * GET   /api/v1/campaigns/:id — a campanha, com os números do snapshot.
 * PATCH /api/v1/campaigns/:id — edita o RASCUNHO.
 *
 * Só rascunho aceita edição: depois da preparação, cada destinatário carrega o
 * texto congelado com que foi preparado, e mudar a campanha ali faria a tela
 * mostrar um texto e a fila enviar outro. Para editar, volta-se ao rascunho
 * (o que invalida a lista) — e isso só vale enquanto nada saiu.
 */
import { randomUUID } from "node:crypto";

import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { carregarCampanha } from "@/lib/campanhas/acoes";
import { mesclarFiltroDeAudiencia } from "@/lib/campanhas/audiencia";
import { contatosQueReceberam } from "@/lib/campanhas/consulta-de-audiencia";
import { ehEditavel, ehTerminal } from "@/lib/campanhas/maquina-de-estados";
import { resolverModeloDaCampanha, valoresGravados } from "@/lib/campanhas/modelo";
import { gravarPool, lerPoolExtra } from "@/lib/campanhas/pool-de-numeros";
import { janelaDeEnvio } from "@/lib/campanhas/ritmo";
import {
  MODELO_INCOMPLETO,
  MODELO_SEM_RODIZIO,
  editarCampanhaSchema,
  erroDaJanela,
  mensagemDaRecusa,
} from "@/lib/campanhas/schemas";
import { knobsDoCanal } from "@/lib/automation/janela-do-canal";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const COLUNAS =
  "id, name, description, status, channel_session_id, message_body, base_legal, lia_ref, " +
  "audience_filter, audience_version, content_version, snapshot_total, snapshot_eligible, " +
  "snapshot_excluded, scheduled_at, prepared_at, started_at, paused_at, completed_at, " +
  "cancelled_at, failure_code, intervalo_segundos, janela_inicio_hora, janela_fim_hora, " +
  "teto_diario, teto_horario, pipeline_id, stage_id, agent_id, created_at, created_by, " +
  "template_name, template_language, template_values";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "campaigns" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const { id } = await ctx.params;

  const supabase = await createClient();
  const { data } = await supabase
    .from("campaigns")
    .select(COLUNAS)
    .eq("organization_id", authz.org.orgId)
    .eq("id", id)
    .maybeSingle();
  if (!data) return fail("campanha_nao_encontrada", t("Campanha não encontrada."), 404, { requestId });

  // O pool vem junto: a tela precisa dele para mostrar por quantos números a
  // campanha fala, e uma segunda chamada para isso seria round-trip à toa.
  const admin = createAdminClient();
  const extras = await lerPoolExtra(admin, authz.org.orgId, id);
  // A janela que vale AGORA (número × campanha), para a tela dizer "aguardando
  // o horário" em vez de "Enviando 0%" a noite toda.
  const linha = data as unknown as {
    channel_session_id: string;
    janela_inicio_hora: number | null;
    janela_fim_hora: number | null;
  };
  const knobs = await knobsDoCanal(admin, authz.org.orgId, linha.channel_session_id);
  // Cópia de campanha: quantas pessoas já receberam a original e ficam de fora
  // (a tela diz o número antes de preparar). Só lê quando há origem.
  const origens = origensDaCopia((data as { audience_filter?: unknown }).audience_filter);
  const jaReceberam = origens.length > 0 ? (await contatosQueReceberam(admin, authz.org.orgId, origens)).size : null;
  return ok(
    {
      ...(data as object),
      channel_session_ids: extras,
      janela_de_envio: janelaDeEnvio(knobs, linha, new Date()),
      ja_receberam_a_original: jaReceberam,
    },
    { requestId },
  );
}

/** As campanhas de origem gravadas no filtro, sem exigir o filtro inteiro válido. */
function origensDaCopia(filtro: unknown): string[] {
  const lista = (filtro as { sem_quem_recebeu_campanhas?: unknown } | null)?.sem_quem_recebeu_campanhas;
  return Array.isArray(lista) ? lista.filter((v): v is string => z.string().uuid().safeParse(v).success) : [];
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "campaigns" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const { id } = await ctx.params;

  const parsed = editarCampanhaSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", t(mensagemDaRecusa(parsed.error)), 422, {
      requestId,
      details: parsed.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }
  const entrada = parsed.data;

  // Client ADMIN na escrita (ver o comentário em `campaigns/route.ts`): o papel
  // `authenticated` só tem SELECT. O GET acima segue na sessão de propósito —
  // ali a RLS é a segunda tranca, de graça.
  const supabase = createAdminClient();
  const carregada = await carregarCampanha(supabase, authz.org.orgId, id);
  if (!carregada.ok) {
    return fail(carregada.codigo, t(carregada.mensagem), carregada.status, { requestId });
  }
  const campanha = carregada.campanha;

  // ═══ Duas classes de campo, duas permissões ═══
  //
  // CONTEÚDO e PÚBLICO só mudam em rascunho: depois da preparação cada
  // destinatário carrega o texto congelado, e editar ali faria a tela mostrar um
  // texto e a fila enviar outro.
  //
  // RITMO muda em qualquer estado vivo, e isso é deliberado: quem vê a campanha
  // andando rápido demais precisa poder desacelerá-la AGORA. Obrigar a duplicar
  // a campanha para trocar um intervalo é obrigar a recomeçar o envio — ou, pior,
  // a deixar correndo do jeito errado porque recomeçar custa caro.
  const CAMPOS_DE_RITMO = [
    "channel_session_ids",
    "intervalo_segundos",
    "janela_inicio_hora",
    "janela_fim_hora",
    "teto_diario",
    "teto_horario",
  ] as const;
  const mexeEmConteudo = Object.entries(entrada).some(
    ([campo, valor]) =>
      valor !== undefined && !(CAMPOS_DE_RITMO as readonly string[]).includes(campo),
  );

  if (ehTerminal(campanha.status)) {
    return fail(
      "campanha_nao_editavel",
      t("Campanha concluída ou cancelada não muda mais. Duplique para mandar de novo."),
      409,
      { requestId },
    );
  }
  if (mexeEmConteudo && !ehEditavel(campanha.status)) {
    return fail(
      "campanha_nao_editavel",
      t("Só um rascunho aceita mudar o texto e o público. O ritmo você pode ajustar a qualquer momento."),
      409,
      { requestId },
    );
  }

  const baseLegal = entrada.base_legal ?? campanha.base_legal;
  const liaRef = entrada.lia_ref === undefined ? campanha.lia_ref : entrada.lia_ref;
  if (baseLegal === "legitimate_interest" && (liaRef ?? "").trim() === "") {
    return fail(
      "campanha_base_legal_invalida",
      t("Interesse legítimo exige a referência da avaliação (LIA)."),
      422,
      { requestId },
    );
  }

  // A janela que vale é a MESCLADA: mandar só o início contra um fim gravado é
  // legítimo, e mandar só o início sem fim nenhum bateria no CHECK do banco e
  // voltaria como "Erro interno".
  const erroNaJanela = erroDaJanela(
    entrada.janela_inicio_hora === undefined ? campanha.janela_inicio_hora : entrada.janela_inicio_hora,
    entrada.janela_fim_hora === undefined ? campanha.janela_fim_hora : entrada.janela_fim_hora,
  );
  if (erroNaJanela) return fail("validation_failed", t(erroNaJanela), 422, { requestId });

  const mudanca: Record<string, unknown> = { updated_by: authz.user.id };
  // O filtro MESCLA com o gravado (ver `mesclarFiltroDeAudiencia`): quem não
  // mandou `funis` não apagou o funil do público.
  if (entrada.audience_filter !== undefined) {
    const filtro = mesclarFiltroDeAudiencia(campanha.audience_filter, entrada.audience_filter);
    if (!filtro.success) {
      const semCriterio = filtro.error.issues.some((i) => i.code === "custom");
      return fail(
        "validation_failed",
        t(semCriterio ? "Escolha pelo menos um critério de público." : "Dados inválidos."),
        422,
        { requestId, details: filtro.error.flatten().fieldErrors as Record<string, unknown> },
      );
    }
    mudanca.audience_filter = filtro.data;
  }
  for (const campo of [
    "name",
    "description",
    "intervalo_segundos",
    "janela_inicio_hora",
    "janela_fim_hora",
    "teto_diario",
    "teto_horario",
    "channel_session_id",
    "pipeline_id",
    "stage_id",
    "agent_id",
  ] as const) {
    if (entrada[campo] !== undefined) mudanca[campo] = entrada[campo];
  }
  if (entrada.base_legal !== undefined) mudanca.base_legal = entrada.base_legal;
  if (entrada.lia_ref !== undefined) mudanca.lia_ref = entrada.lia_ref;

  // ═══ O modelo aprovado (migration 0454) ═══
  // O que vale é o MESCLADO, como na janela. Com modelo, o texto é derivado no
  // servidor contra o espelho do número da campanha; o `message_body` do corpo
  // é ignorado. Sem modelo, o texto é o digitado, como sempre.
  const nomeDoModelo = entrada.template_name === undefined ? campanha.template_name : entrada.template_name;
  const idiomaDoModelo =
    entrada.template_language === undefined ? campanha.template_language : entrada.template_language;
  if ((nomeDoModelo == null) !== (idiomaDoModelo == null)) {
    return fail("validation_failed", t(MODELO_INCOMPLETO), 422, { requestId });
  }
  if (nomeDoModelo && idiomaDoModelo) {
    const extras = entrada.channel_session_ids ?? (await lerPoolExtra(supabase, authz.org.orgId, id));
    if (extras.length > 0) return fail("validation_failed", t(MODELO_SEM_RODIZIO), 422, { requestId });
    const mexeNoConteudo = (
      ["template_name", "template_language", "template_values", "channel_session_id", "message_body"] as const
    ).some((campo) => entrada[campo] !== undefined);
    if (mexeNoConteudo) {
      const modelo = await resolverModeloDaCampanha(supabase, {
        organizationId: authz.org.orgId,
        channelSessionId: entrada.channel_session_id ?? campanha.channel_session_id,
        modelo: {
          name: nomeDoModelo,
          language: idiomaDoModelo,
          values:
            entrada.template_values === undefined
              ? valoresGravados(campanha.template_values)
              : (entrada.template_values ?? {}),
        },
      });
      if (!modelo.ok) return fail("campanha_conteudo_invalido", t(modelo.mensagem), 422, { requestId });
      mudanca.message_body = modelo.corpo;
      mudanca.template_name = nomeDoModelo;
      mudanca.template_language = idiomaDoModelo;
      mudanca.template_values = modelo.valores;
    }
  } else {
    if (campanha.template_name) {
      mudanca.template_name = null;
      mudanca.template_language = null;
      mudanca.template_values = null;
    }
    if (entrada.message_body !== undefined) mudanca.message_body = entrada.message_body;
  }

  // Mexer no TEXTO (ou no modelo) sobe a versão do conteúdo: é ela que o
  // destinatário carrega, e é por ela que se sabe se a mensagem preparada é a
  // mensagem de hoje.
  const mudou = (campo: "message_body" | "template_name" | "template_language" | "template_values") =>
    mudanca[campo] !== undefined && JSON.stringify(mudanca[campo]) !== JSON.stringify(campanha[campo] ?? null);
  if (mudou("message_body") || mudou("template_name") || mudou("template_language") || mudou("template_values")) {
    mudanca.content_version = campanha.content_version + 1;
  }

  if (entrada.channel_session_id !== undefined) {
    const { data: canal } = await supabase
      .from("channel_sessions")
      .select("id")
      .eq("organization_id", authz.org.orgId)
      .eq("id", entrada.channel_session_id)
      .maybeSingle();
    if (!canal) {
      return fail(
        "campanha_canal_indisponivel",
        t("Escolha uma conexão de WhatsApp desta organização."),
        409,
        { requestId },
      );
    }
  }

  // O compare-and-set prende o estado que foi CONFERIDO acima — não o literal
  // `draft`: ajuste de ritmo numa campanha `running` tem de passar, e continua
  // recusando se o estado mudou entre a conferência e a escrita.
  const { data, error } = await supabase
    .from("campaigns")
    .update(mudanca)
    .eq("organization_id", authz.org.orgId)
    .eq("id", id)
    .eq("status", campanha.status)
    .select(COLUNAS)
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!data) {
    return fail(
      "campanha_nao_editavel",
      t("O estado da campanha mudou enquanto esta edição era salva. Recarregue a tela."),
      409,
      { requestId },
    );
  }

  if (entrada.channel_session_ids !== undefined) {
    const r = await gravarPool(supabase, {
      organizationId: authz.org.orgId,
      campanhaId: id,
      principal: (data as unknown as { channel_session_id: string }).channel_session_id,
      extras: entrada.channel_session_ids,
    });
    if (!r.ok) {
      return fail(
        "campanha_canal_indisponivel",
        t("Um dos números escolhidos não é uma conexão desta organização."),
        409,
        { requestId },
      );
    }
  }

  // Editar rascunho NÃO audita: nada saiu dele, e auditar cada tecla encheria o
  // log com o que não tem consequência. Quem audita são as mudanças de estado.
  return ok({ ...(data as object), channel_session_ids: await lerPoolExtra(supabase, authz.org.orgId, id) }, { requestId });
}
