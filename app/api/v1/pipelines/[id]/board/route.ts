/**
 * GET /api/v1/pipelines/[id]/board
 *
 * Returns the full board snapshot for the Kanban: pipeline metadata + active
 * stages (ordered by position) + open leads (excluding archived). All RLS-
 * filtered to the caller's org via cookie session.
 *
 * Why this exists: previously useBoard hit supabase-js directly from the
 * browser. The auth cookie is httpOnly, which the browser Supabase client
 * cannot read — auth.uid() came back null and RLS dropped the pipeline row,
 * surfacing as PostgREST "Cannot coerce result to a single JSON object"
 * (PGRST116). Routing through the API ensures the server-side cookie reader
 * runs, same as every other authed query.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { loadAuthUser } from "@/lib/auth/server";
import { traduzir } from "@/lib/i18n/dicionario";
import {
  roteiaProximasAcoes,
  type EstadoDoContato,
  type PropostaAmbigua,
} from "@/lib/leads/next-action";
import type { LeadCandidate } from "@/lib/leads/active-lead";
import { anexarTarefasAosNegocios, type LinhaDaTarefaNoQuadro } from "@/lib/kanban/tarefas-no-quadro";
import { logger } from "@/lib/logger";
import { buscaEmLotes } from "@/lib/supabase/em-lotes";
import { lerPaginado } from "@/lib/supabase/pagina";
import { createClient } from "@/lib/supabase/server";
import type { BoardData, Pipeline, Stage } from "@/lib/kanban/types";
import type { Lead } from "@/lib/types/leads";

export const dynamic = "force-dynamic";

/**
 * Ganhos e perdidos fechados há mais que isto ficam FORA do quadro por padrão.
 * O quadro relê a cada mudança em `crm_leads`, e o histórico fechado só cresce:
 * era ele que pesava a abertura (incidente de 07/10/2026). A tela oferece
 * "Ver mais" com `?fechados=antigos`, que devolve só os que ficaram de fora.
 */
export const DIAS_DE_FECHADOS_NO_QUADRO = 30;

interface RouteCtx {
  params: Promise<{ id: string }>;
}

/**
 * Anexa a identidade do agente dono (nome + versão publicada) aos leads que têm
 * `owner_kind='ai'`.
 *
 * **Sem filtro de `is_active`/`archived_at` de propósito.** Quem é o dono é
 * pergunta de EXIBIÇÃO e vale para qualquer agente: desativar um bot não pode
 * transformar os negócios dele em cards anônimos. A lista de agentes que PODEM
 * receber um lead (o picker, `/api/v1/ai/agents/assignable`) é outra pergunta e
 * lá os filtros estão certos.
 *
 * `organization_id` é filtrado explicitamente — vem do pipeline já validado pela
 * RLS do caller, nunca do body.
 */
async function withOwnerAgents(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  leads: Lead[],
): Promise<{ leads: Lead[]; error: string | null }> {
  const agentIds = [
    ...new Set(
      leads
        .filter((l) => l.owner_kind === "ai" && l.owner_agent_id)
        .map((l) => l.owner_agent_id as string),
    ),
  ];
  if (agentIds.length === 0) return { leads, error: null };

  const { data: agents, error: agentsErr } = await supabase
    .from("ai_agents")
    .select("id, name, published_version_id")
    .eq("organization_id", organizationId)
    .in("id", agentIds);
  if (agentsErr) return { leads, error: agentsErr.message };

  const agentRows = (agents ?? []) as Array<{
    id: string;
    name: string;
    published_version_id: string | null;
  }>;

  const publishedIds = agentRows
    .map((a) => a.published_version_id)
    .filter((v): v is string => !!v);
  const versionById = new Map<string, number>();
  if (publishedIds.length > 0) {
    const { data: versions, error: versionsErr } = await supabase
      .from("ai_agent_versions")
      .select("id, version_number")
      .eq("organization_id", organizationId)
      .in("id", publishedIds);
    if (versionsErr) return { leads, error: versionsErr.message };
    for (const v of (versions ?? []) as Array<{ id: string; version_number: number }>) {
      versionById.set(v.id, v.version_number);
    }
  }

  const byId = new Map(agentRows.map((a) => [a.id, a]));
  return {
    leads: leads.map((lead) => {
      if (lead.owner_kind !== "ai" || !lead.owner_agent_id) return lead;
      const agent = byId.get(lead.owner_agent_id);
      if (!agent) return lead;
      return {
        ...lead,
        owner_agent: {
          id: agent.id,
          name: agent.name,
          version_number: agent.published_version_id
            ? (versionById.get(agent.published_version_id) ?? null)
            : null,
        },
      };
    }),
    error: null,
  };
}

/**
 * Anexa a próxima ação proposta pelo agente aos leads que a receberam.
 *
 * Os candidatos são buscados por CONTATO na org inteira, e não só neste
 * pipeline: `resolveActiveLeadForContact` precisa enxergar todos os negócios
 * abertos da pessoa para poder chamar de ambíguo o que é ambíguo. Recortando a
 * lista por pipeline, dois negócios ambíguos em boards diferentes apareceriam
 * como um único negócio em cada board, e os dois exibiriam a mesma proposta.
 */
/**
 * Abre um item de caixa por proposta sem dono — no máximo um por contato.
 *
 * Deduplicado por (kind, ref_id, status='open') porque o board é lido a cada
 * refresh: sem isto, um contato ambíguo produziria um item por render até a
 * caixa virar ruído e ninguém mais olhar.
 *
 * Falha aqui NÃO derruba o board: o aviso é importante, mas menos que a tela
 * abrir. O erro sobe para o Sentry pelo caminho normal de exceção não tratada
 * do handler — o que não pode é o usuário perder o board por causa do aviso.
 */
async function avisaAmbiguas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  ambiguas: PropostaAmbigua[],
): Promise<void> {
  if (ambiguas.length === 0) return;

  const { data: jaAbertos } = await buscaEmLotes(
    ambiguas.map((a) => a.contact_id),
    (lote) =>
      supabase
        .from("agent_inbox_items")
        .select("ref_id")
        .eq("organization_id", organizationId)
        .eq("kind", "next_action_ambiguous")
        .eq("status", "open")
        .in("ref_id", lote),
  );
  const abertos = new Set(
    ((jaAbertos ?? []) as Array<{ ref_id: string }>).map((r) => r.ref_id),
  );

  const novos = ambiguas
    .filter((a) => !abertos.has(a.contact_id))
    .map((a) => ({
      organization_id: organizationId,
      kind: "next_action_ambiguous",
      severity: "warn",
      title: `A IA propôs uma próxima ação, mas o contato tem ${a.candidateIds.length} negócios abertos`,
      body: `Proposta: "${a.texto}". Escolha a qual negócio ela pertence — o sistema não adivinha para não executar no negócio errado.`,
      ref_kind: "contact",
      ref_id: a.contact_id,
      status: "open",
    }));
  if (novos.length === 0) return;

  await supabase.from("agent_inbox_items").insert(novos);
}

/**
 * Anexa o score aos leads que o têm — LEFT JOIN, nunca INNER.
 *
 * Score ausente é estado legítimo (sinal insuficiente, cenário 17). Um INNER
 * apagaria do quadro justamente os leads sem sinal, que são os que mais
 * precisam de atenção humana — o oposto do que o produto existe para fazer.
 *
 * A faixa vem PERSISTIDA e é entregue como está: recalculá-la aqui (ou na UI)
 * ignoraria a histerese e devolveria o card piscando na fronteira, no único
 * lugar onde o CHECK de coerência não alcança.
 */
async function withScores(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  leads: Lead[],
): Promise<{ leads: Lead[]; error: string | null }> {
  if (leads.length === 0) return { leads, error: null };

  const { data, error } = await buscaEmLotes(
    leads.map((l) => l.id),
    (lote) =>
      supabase
        .from("crm_lead_scores")
        .select(
          "lead_id, ai_probability, ai_probability_reason, ai_probability_band, ai_probability_evidence, ai_probability_at",
        )
        .eq("organization_id", organizationId)
        .in("lead_id", lote),
  );
  if (error) return { leads, error: error.message };

  const porLead = new Map<string, NonNullable<Lead["score"]>>();
  for (const row of (data ?? []) as Array<{
    lead_id: string;
    ai_probability: number | string | null;
    ai_probability_reason: string | null;
    ai_probability_band: string | null;
    ai_probability_evidence: { factors?: unknown } | null;
    ai_probability_at: string | null;
  }>) {
    // `numeric` chega como string no supabase-js; `null` continua null — e a
    // diferença entre null e 0 é justamente o que não pode se perder aqui.
    if (row.ai_probability === null || row.ai_probability_band === null) continue;
    const factors = Array.isArray(row.ai_probability_evidence?.factors)
      ? (row.ai_probability_evidence.factors as NonNullable<Lead["score"]>["factors"])
      : [];
    porLead.set(row.lead_id, {
      probability: Number(row.ai_probability),
      reason: row.ai_probability_reason ?? "",
      band: row.ai_probability_band as NonNullable<Lead["score"]>["band"],
      factors,
      at: row.ai_probability_at,
    });
  }

  return {
    leads: leads.map((lead) => {
      const score = porLead.get(lead.id);
      return score ? { ...lead, score } : lead;
    }),
    error: null,
  };
}

/**
 * Anexa a conversa mais recente do contato — o atalho do quadro para o inbox.
 *
 * LEFT, como o score: lead sem contato (criado à mão, vindo de webhook) e
 * contato sem conversa são estados normais, e sumir com esses cards do quadro
 * seria esconder justamente os que ninguém atendeu ainda.
 *
 * A MAIS RECENTE por contato, não todas: o card mostra uma linha, e escolher na
 * UI exigiria trazer o histórico inteiro de cada lead para descartar quase tudo.
 *
 * Ordena por `last_message_at` e fica com a primeira de cada contato — as
 * conversas já vêm ordenadas, então o primeiro visto é o mais recente.
 *
 * A MESMA consulta traz os marcadores de TODAS as conversas do contato
 * (`conversation_tags`, a terceira caixa — decisão do dono, doc 40, 19/09).
 * Aqui e não numa função própria porque ela já lê cada conversa do contato:
 * uma coluna a mais custa bytes; outra consulta com a mesma lista de ids na URL
 * custaria outra ida ao banco por quadro aberto.
 */
async function withConversas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  leads: Lead[],
): Promise<{ leads: Lead[]; error: string | null }> {
  const contactIds = [...new Set(leads.map((l) => l.contact_id).filter((c): c is string => !!c))];
  if (contactIds.length === 0) return { leads, error: null };

  // Em lotes, e a ordem continua valendo para o que importa: as conversas de um
  // contato caem todas no mesmo lote, e é DENTRO do contato que "a primeira vista
  // vence" lê a ordem.
  const { data, error } = await buscaEmLotes(contactIds, (lote) =>
    supabase
      .from("conversations")
      .select("id, contact_id, last_message_preview, last_message_at, unread_count_for_assignee, tags")
      .eq("organization_id", organizationId)
      .in("contact_id", lote)
      .order("last_message_at", { ascending: false, nullsFirst: false }),
  );
  if (error) return { leads, error: error.message };

  const porContato = new Map<string, NonNullable<Lead["conversa"]>>();
  const marcadoresPorContato = new Map<string, Set<string>>();
  for (const row of (data ?? []) as Array<{
    id: string;
    contact_id: string;
    last_message_preview: string | null;
    last_message_at: string | null;
    unread_count_for_assignee: number | null;
    tags: string[] | null;
  }>) {
    // Os marcadores somam TODAS as conversas; a linha do card é só a mais recente.
    for (const tag of row.tags ?? []) {
      const doContato = marcadoresPorContato.get(row.contact_id) ?? new Set<string>();
      doContato.add(tag);
      marcadoresPorContato.set(row.contact_id, doContato);
    }
    // Primeira vista vence: a consulta já veio ordenada por atividade.
    if (porContato.has(row.contact_id)) continue;
    porContato.set(row.contact_id, {
      id: row.id,
      preview: row.last_message_preview,
      last_message_at: row.last_message_at,
      unread: row.unread_count_for_assignee ?? 0,
    });
  }

  return {
    leads: leads.map((lead) => {
      if (!lead.contact_id) return lead;
      const conversa = porContato.get(lead.contact_id);
      const marcadores = marcadoresPorContato.get(lead.contact_id);
      return {
        ...lead,
        ...(conversa ? { conversa } : {}),
        // Vazio não vira campo, como `contact_tags`: o payload não engorda.
        ...(marcadores && marcadores.size > 0 ? { conversation_tags: [...marcadores] } : {}),
      };
    }),
    error: null,
  };
}

/**
 * Anexa os marcadores do CONTATO — a outra caixa de marcador do produto.
 *
 * O filtro de marcador do quadro lia só `crm_leads.tags`, escrita em "Editar
 * lead". Quem marca a PESSOA (no Inbox ou na ficha) escreve em `contacts.tags`,
 * e esse marcador não chegava ao quadro: não filtrava e nem aparecia na lista
 * de opções. É o mesmo desencontro que o Inbox tinha no filtro dele.
 *
 * LEFT, como o score e a conversa: negócio sem contato é estado normal, e o
 * card dele não pode sumir do quadro por não ter marcador de pessoa.
 *
 * Marcador vazio não vira campo: `contact_tags` só é escrito quando há alguma
 * etiqueta, para o payload do quadro não engordar com array vazio em todo card.
 */
async function withMarcadoresDoContato(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  leads: Lead[],
): Promise<{ leads: Lead[]; error: string | null }> {
  const contactIds = [...new Set(leads.map((l) => l.contact_id).filter((c): c is string => !!c))];
  if (contactIds.length === 0) return { leads, error: null };

  // Em lotes, como as demais leituras por contato deste quadro: a lista de ids
  // viaja na URL e um funil grande estouraria o teto dela.
  const { data, error } = await buscaEmLotes(contactIds, (lote) =>
    supabase
      .from("contacts")
      .select("id, tags")
      .eq("organization_id", organizationId)
      .in("id", lote),
  );
  if (error) return { leads, error: error.message };

  const porContato = new Map<string, string[]>();
  for (const row of (data ?? []) as Array<{ id: string; tags: string[] | null }>) {
    const tags = row.tags ?? [];
    if (tags.length > 0) porContato.set(row.id, tags);
  }
  if (porContato.size === 0) return { leads, error: null };

  return {
    leads: leads.map((lead) => {
      const contact_tags = lead.contact_id ? porContato.get(lead.contact_id) : undefined;
      return contact_tags ? { ...lead, contact_tags } : lead;
    }),
    error: null,
  };
}

async function withNextActions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  leads: Lead[],
): Promise<{ leads: Lead[]; error: string | null }> {
  const contactIds = [
    ...new Set(leads.map((l) => l.contact_id).filter((c): c is string => !!c)),
  ];
  if (contactIds.length === 0) return { leads, error: null };

  // Primeiro as propostas, DEPOIS os candidatos — e só dos contatos que têm
  // proposta. `roteiaProximasAcoes` ignora candidato de contato sem proposta,
  // então buscar os negócios abertos de todos os contatos do quadro era ler o
  // funil inteiro outra vez para descartar quase tudo (incidente de 07/10/2026).
  const { data: estados, error: estadosErr } = await buscaEmLotes(contactIds, (lote) =>
    supabase
      .from("lead_state")
      .select("contact_id, next_action, next_action_seq, updated_at")
      .eq("organization_id", organizationId)
      .in("contact_id", lote)
      .not("next_action", "is", null),
  );
  if (estadosErr) return { leads, error: estadosErr.message };
  if (estados.length === 0) return { leads, error: null };

  const comProposta = [
    ...new Set((estados as EstadoDoContato[]).map((e) => e.contact_id)),
  ];
  const [{ data: candidatos, error: candErr }, { data: pipelinePadrao }] = await Promise.all([
    buscaEmLotes(comProposta, (lote) =>
      supabase
        .from("crm_leads")
        .select(
          "id, organization_id, pipeline_id, status, last_activity_at, created_at, contact_id",
        )
        .eq("organization_id", organizationId)
        .eq("status", "open")
        .in("contact_id", lote),
    ),
    supabase
      .from("crm_pipelines")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("is_default", true)
      .maybeSingle(),
  ]);
  if (candErr) return { leads, error: candErr.message };
  const defaultPipelineId = (pipelinePadrao as { id: string } | null)?.id ?? null;

  const { porLead, ambiguas } = roteiaProximasAcoes(
    estados as EstadoDoContato[],
    candidatos as Array<LeadCandidate & { contact_id: string | null }>,
    { defaultPipelineId },
  );

  // Recusar o palpite não pode virar silêncio: a proposta que não achou dono vai
  // para a caixa, onde um humano desambigua. Escrever a partir de um GET não é
  // bonito, e é deliberado — a ambiguidade só EXISTE quando se olha o conjunto
  // de negócios abertos AGORA, e é aqui que esse olhar acontece. Fazer no
  // momento da escrita da proposta perderia o caso em que o segundo negócio
  // nasce depois dela.
  await avisaAmbiguas(supabase, organizationId, ambiguas);

  if (porLead.size === 0) return { leads, error: null };

  return {
    leads: leads.map((lead) => {
      const acao = porLead.get(lead.id);
      return acao ? { ...lead, next_action: acao } : lead;
    }),
    error: null,
  };
}

/**
 * Anexa o resumo das tarefas EM ABERTO de cada negócio: o selo do card.
 *
 * Portado do PR #2760 do upstream (melgarafael/DeskcommCRM, de @profpeque).
 *
 * UMA consulta para o quadro inteiro, e não uma por card nem uma por lote de
 * ids: o upstream lê `crm_tasks` em lotes de 300 ids de negócio, e aqui o
 * quadro de ~800 negócios já foi incidente por excesso de idas ao banco
 * (07/10/2026). O filtro é pelo FUNIL, pela junção com `crm_leads`
 * (`!inner`), então nenhuma lista de ids vai na URL. Só as abertas vêm, e só
 * três colunas. Tarefa de negócio que não está no recorte do quadro (fechado
 * antigo) é ignorada por `anexarTarefasAosNegocios`.
 *
 * A RLS de `crm_tasks` (migration 0359) e a de `crm_leads` já devolvem só as
 * tarefas dos negócios que a sessão enxerga. Custo medido com a RLS ligada em
 * `tests/invariants/tarefas-seguem-a-visibilidade-do-negocio.test.ts`.
 *
 * Erro de leitura derruba o quadro com 500, como as outras etapas desta rota:
 * um quadro que some com o selo em silêncio diria "nenhuma tarefa pendente"
 * justamente no dia em que não sabe.
 *
 * ponytail: o teto de linhas por resposta do PostgREST (1.000) contaria a
 * menos num funil com mais de mil tarefas abertas; trocar por contagem
 * agregada no banco se uma organização chegar perto.
 */
async function withTarefas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  pipelineId: string,
  leads: Lead[],
): Promise<{ leads: Lead[]; error: string | null }> {
  if (leads.length === 0) return { leads, error: null };

  const { data, error } = await supabase
    .from("crm_tasks")
    .select("lead_id, due_date, status, crm_leads!inner(pipeline_id)")
    .eq("organization_id", organizationId)
    .eq("crm_leads.pipeline_id", pipelineId)
    .in("status", ["pending", "in_progress"]);
  if (error) return { leads, error: error.message };

  return {
    leads: anexarTarefasAosNegocios(leads, (data ?? []) as unknown as LinhaDaTarefaNoQuadro[]),
    error: null,
  };
}

export async function GET(req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const { id: pipelineId } = await ctx.params;

  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return fail("unauthenticated", "Auth required.", 401, { requestId });
  }
  const authUser = await loadAuthUser();
  const t = (texto: string) => traduzir(texto, authUser?.idioma ?? "pt-BR");

  const corte = new Date(Date.now() - DIAS_DE_FECHADOS_NO_QUADRO * 86_400_000).toISOString();
  const soAntigos = req.nextUrl.searchParams.get("fechados") === "antigos";
  // `closed_at` nulo num fechado é legado: fica visível em vez de sumir.
  const recorte = soAntigos
    ? `and(status.in.(won,lost),closed_at.lt.${corte})`
    : `status.eq.open,closed_at.gte.${corte},closed_at.is.null`;

  const [
    { data: pipeline, error: pipelineErr },
    { data: stages, error: stagesErr },
    negocios,
    { count: fechadosAntigos },
  ] = await Promise.all([
    supabase.from("crm_pipelines").select("*").eq("id", pipelineId).maybeSingle(),
    supabase
      .from("crm_stages")
      .select("*")
      .eq("pipeline_id", pipelineId)
      .eq("is_archived", false)
      .order("position"),
    // PAGINADO (`lerPaginado`): sem `.range()` o PostgREST corta em 1.000 linhas,
    // calado, e num funil com mais de mil negócios no recorte o quadro abria sem
    // os de maior `position_in_stage` de cada coluna. `id` desempata a ordem,
    // senão a página seguinte não é determinística.
    // ponytail: o teto vira 5.000 negócios por quadro (`PAGINAS_MAXIMAS`); antes
    // disso o quadro precisa de outra forma de mostrar (coluna com "ver mais").
    lerPaginado<Lead>(async (inicio, fim, contar) => {
      const { data, error, count } = await supabase
        .from("crm_leads")
        .select("*", contar ? { count: "exact" } : undefined)
        .eq("pipeline_id", pipelineId)
        .neq("status", "archived")
        .or(recorte)
        // Mesma data do "há X dias" do card (`dataDoCartao`): mais recente
        // primeiro, e o teto corta os mais antigos. O quadro reordena com
        // `ordenaPorDataDoCartao`; `id` segue desempatando a paginação.
        .order("last_activity_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(inicio, fim);
      return { data: (data ?? []) as Lead[], error, count: count ?? null };
    }),
    supabase
      .from("crm_leads")
      .select("id", { count: "exact", head: true })
      .eq("pipeline_id", pipelineId)
      .in("status", ["won", "lost"])
      .lt("closed_at", corte),
  ]);

  if (pipelineErr) return fail("internal_error", pipelineErr.message, 500, { requestId });
  if (stagesErr) return fail("internal_error", stagesErr.message, 500, { requestId });
  if (negocios.erro) return fail("internal_error", negocios.erro, 500, { requestId });
  if (negocios.truncado) {
    logger.warn("[quadro] funil com mais negócios do que o quadro lê; os mais antigos ficaram de fora", {
      pipeline_id: pipelineId,
      lidos: negocios.linhas.length,
    });
  }
  if (!pipeline) return fail("resource_not_found", t("Pipeline não encontrado."), 404, { requestId });

  // Os enriquecimentos são independentes entre si: cada um devolve a MESMA lista,
  // na mesma ordem, com os seus campos a mais. Em paralelo, a abertura espera o
  // mais lento deles em vez da soma dos seis.
  const orgId = (pipeline as Pipeline).organization_id;
  const base = negocios.linhas;
  const partes = await Promise.all([
    withOwnerAgents(supabase, orgId, base),
    withNextActions(supabase, orgId, base),
    withScores(supabase, orgId, base),
    withConversas(supabase, orgId, base),
    withMarcadoresDoContato(supabase, orgId, base),
    withTarefas(supabase, orgId, pipelineId, base),
  ]);
  const falha = partes.find((p) => p.error);
  if (falha) return fail("internal_error", falha.error as string, 500, { requestId });
  const enriquecidos = base.map((_, i) => Object.assign({}, ...partes.map((p) => p.leads[i])) as Lead);

  const board: BoardData = {
    pipeline: pipeline as Pipeline,
    stages: (stages ?? []) as Stage[],
    leads: enriquecidos,
    fechadosAntigos: soAntigos ? 0 : (fechadosAntigos ?? 0),
  };

  return ok(board, { requestId });
}
