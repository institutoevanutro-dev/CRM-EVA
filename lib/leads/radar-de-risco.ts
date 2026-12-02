import { protecaoAgendaSupabase, type ProtecaoAgenda } from "@/lib/agenda/protecao-followup";
import type { Role } from "@/lib/auth/types";
/**
 * O RADAR DE RISCO, montado — a lista de demandas abertas que esfriaram.
 *
 * ⚠️ EXTRAÍDO de `app/api/v1/leads/at-risk/route.ts`, não reescrito. A tela do
 * humano e a capacidade da IA precisam responder a MESMA coisa sobre o mesmo
 * negócio; uma segunda montagem do radar começaria idêntica e divergiria no
 * primeiro ajuste — e a divergência apareceria como "o agente diz que está em
 * risco e a tela diz que não", que ninguém consegue depurar.
 *
 * A classificação em si continua sendo de `classifyRisk` (lógica pura, testada à
 * parte). Aqui é só a coleta: quem esfriou, quem é o dono, se há retorno em voo e
 * por onde se chega até a conversa.
 *
 * Admin client bypassa RLS: TODA query filtra `organization_id`, sempre resolvido
 * de fonte confiável pelo chamador (JWT ou contexto do agente), nunca do body.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { nomeDoContato, type ContatoNomeavel } from "@/lib/contacts/rotulo-do-contato";

import { ativoDesdeORecomeco, lerInicioDoRadar } from "@/lib/leads/inicio-do-radar";
import { logger } from "@/lib/logger";
import { buscaEmLotes } from "@/lib/supabase/em-lotes";
import {
  classifyRisk,
  compareRisk,
  resolveStageWindow,
  RISK_COLD_HOURS,
  type RiskBucket,
} from "@/lib/leads/risk-radar";

// ponytail: teto do pool varrido (leads abertos mais frios primeiro). Escala do
// tenant-alvo (~centenas de leads abertos) cabe nisso; se um tenant estourar, vira
// query paginada com índice (organization_id, status, last_activity_at).
const SCAN_CAP = 500;

// Quantos ids cabem numa consulta `in (...)` sem a lista estourar a linha de
// request do PostgREST. Ver o laço em `demandasVisiveis` para o porquê do teto.
const IDS_POR_CONSULTA = 100;

export const RADAR_MIN_HOURS_PADRAO = RISK_COLD_HOURS;

export interface AtRiskLead {
  id: string;
  title: string;
  contact_id: string | null;
  contact_name: string | null;
  owner_user_id: string | null;
  /** Dono do NEGÓCIO (0070) — humano, agente ou ninguém. */
  owner_kind: "user" | "ai" | null;
  owner_agent_id: string | null;
  /** Nome do agente dono, resolvido mesmo se ele estiver desativado. */
  owner_agent_name: string | null;
  /** Quem atende a CONVERSA — grandeza diferente de quem é dono do negócio. */
  assignee_kind: "user" | "ai" | null;
  last_activity_at: string | null;
  hours_since_activity: number;
  risk: RiskBucket;
  in_flight: boolean;
  next_followup_at: string | null;
  conversation_id: string | null;
  pipeline_id: string;
  agenda?: ProtecaoAgenda;
}

/**
 * Demanda ABERTA sem próximo passo — o invariante 4 da doutrina em forma de
 * linha acionável (passo 4 do cap. 5: migrar os consumidores).
 *
 * O índice de atrito já publica a CONTAGEM ("7 demandas abertas sem próximo
 * passo"). Contagem sem lugar para agir viola o invariante 5: todo dado
 * responde "e daí?". É esta lista que responde.
 */
export interface DemandaSemProximoPasso {
  id: string;
  contact_id: string;
  contact_name: string | null;
  aberta_em: string;
  horas_aberta: number;
  origem: string;
}

export interface RadarDeRisco {
  items: AtRiskLead[];
  counts: { critico: number; em_risco: number; em_voo: number };
  /** Quantos entraram no radar antes do corte de `limit`. */
  total: number;
  /**
   * Demandas abertas sem próximo passo definido. Vazio é o estado saudável —
   * e é o único número deste módulo cujo alvo é ZERO.
   */
  sem_proximo_passo: DemandaSemProximoPasso[];
  total_sem_proximo_passo: number;
  /**
   * O instante em que um administrador recomeçou o radar
   * (`settings.radar.desde`, migration 0370), ou `null`. Com ele, negócio e
   * demanda sem atividade desde então ficam de fora — nada é apagado.
   */
  recomecado_em: string | null;
}

export interface OpcoesDoRadar {
  organizationId: string;
  limit?: number;
  minHours?: number;
  now?: Date;
  /** Apenas a rota humana passa o papel efetivo; as consultas usam seu client RLS. */
  humanRole?: Role;
  /**
   * Só este contato — o escopo do turno do agente. Vai no WHERE de cada
   * consulta que carrega dado de paciente (negócios, demandas), antes do
   * `SCAN_CAP`.
   */
  contactId?: string;
}

export async function carregaRadarDeRisco(
  admin: SupabaseClient,
  opts: OpcoesDoRadar,
): Promise<RadarDeRisco> {
  const organizationId = opts.organizationId;
  const limit = opts.limit ?? 50;
  const minHours = opts.minHours ?? RADAR_MIN_HOURS_PADRAO;
  const now = opts.now ?? new Date();
  const nowIso = now.toISOString();

  // Funil ARQUIVADO não é trabalho ativo. Arquivar só marca
  // `crm_pipelines.is_archived`: os leads seguem `open`, e sem este corte o
  // radar (e a IA, que lê esta mesma função) cobrava negócio de um funil que a
  // organização tirou de uso (issue #940). O corte vai na consulta, antes do
  // `SCAN_CAP`, para lead arquivado não ocupar a vaga de um ativo.
  //
  // Esta leitura é INCONDICIONAL: roda mesmo para organização sem nenhum funil
  // arquivado, e a lista de ids viaja na querystring do PostgREST (~37 bytes por
  // funil). CONDIÇÃO DE SAÍDA: passando de ~150 funis arquivados num tenant, a
  // forma a investigar é o join embutido — `crm_pipelines!inner(is_archived)` com
  // `.eq("crm_pipelines.is_archived", false)` —, que não carrega ids na URL. Não
  // medida: com ~50 funis arquivados são ~2 KB, dentro de qualquer limite.
  const [
    { data: arquivados, error: arquivadosErr },
    { data: organizacao, error: organizacaoErr },
    { data: ocultos, error: ocultosErr },
  ] = await Promise.all([
    admin.from("crm_pipelines").select("id").eq("organization_id", organizationId).eq("is_archived", true),
    // RECOMEÇO (migration 0370): só a chave `radar`, nunca o `settings` inteiro.
    admin.from("organizations").select("radar:settings->radar").eq("id", organizationId).maybeSingle(),
    // CONTATO OCULTO DO INBOX (migration 0372): o amigo do perfil pessoal não é
    // paciente em risco. Mesmo corte do funil arquivado, na consulta e antes do
    // `SCAN_CAP`.
    // ponytail: ids na querystring, como os funis arquivados; ocultos são poucos
    // por organização. Passando de ~150, a forma é um `!inner` sobre o contato.
    admin.from("contacts").select("id").eq("organization_id", organizationId).not("inbox_hidden_at", "is", null),
  ]);
  if (arquivadosErr) throw new Error(`radar_pipelines_failed: ${arquivadosErr.message}`);
  if (organizacaoErr) throw new Error(`radar_inicio_failed: ${organizacaoErr.message}`);
  if (ocultosErr) throw new Error(`radar_ocultos_failed: ${ocultosErr.message}`);
  const funisArquivados = (arquivados ?? []).map((p) => p.id as string);
  const desde = lerInicioDoRadar((organizacao as { radar?: unknown } | null)?.radar);
  const contatosOcultos = (ocultos ?? []).map((c) => c.id as string);

  const leadsAbertos = (colunas: string) => {
    let q = admin
      .from("crm_leads")
      .select(colunas)
      .eq("organization_id", organizationId)
      .eq("status", "open");
    if (funisArquivados.length > 0) q = q.not("pipeline_id", "in", `(${funisArquivados.join(",")})`);
    // `or` com `is.null`: `contact_id` é anulável, e `not in` sozinho descartaria
    // o negócio SEM contato, que nada tem de oculto.
    if (contatosOcultos.length > 0) {
      q = q.or(`contact_id.is.null,contact_id.not.in.(${contatosOcultos.join(",")})`);
    }
    if (opts.contactId) q = q.eq("contact_id", opts.contactId);
    return q;
  };
  const COLUNAS_DO_LEAD =
    "id, title, contact_id, owner_user_id, owner_kind, owner_agent_id, stage_id, last_activity_at, created_at, pipeline_id";

  let rows: LinhaDeLead[];
  if (desde === null) {
    const { data: leads, error: leadsErr } = await leadsAbertos(COLUNAS_DO_LEAD)
      .order("last_activity_at", { ascending: true, nullsFirst: true })
      .limit(SCAN_CAP);
    if (leadsErr) throw new Error(`radar_query_failed: ${leadsErr.message}`);
    rows = (leads ?? []) as unknown as LinhaDeLead[];
  } else {
    // O corte entra NA CONSULTA, antes do `SCAN_CAP`: lido depois, os 500 mais
    // frios (justamente os de antes do recomeço) ocupariam a janela inteira e
    // nenhum item novo entraria. São duas leituras porque a atividade vive em
    // dois lugares: no próprio negócio, e na conversa do contato
    // (`contacts.last_activity_at`, que toda mensagem carimba) — o paciente que
    // escreveu de novo traz o negócio de volta mesmo sem ninguém mexer no card.
    const [proprios, pelaConversa] = await Promise.all([
      leadsAbertos(`${COLUNAS_DO_LEAD}, contacts(last_activity_at)`)
        .or(`last_activity_at.gte.${desde},created_at.gte.${desde}`)
        .order("last_activity_at", { ascending: true, nullsFirst: true })
        .limit(SCAN_CAP),
      leadsAbertos(`${COLUNAS_DO_LEAD}, contacts!inner(last_activity_at)`)
        .gte("contacts.last_activity_at", desde)
        .order("last_activity_at", { ascending: true, nullsFirst: true })
        .limit(SCAN_CAP),
    ]);
    const erro = proprios.error ?? pelaConversa.error;
    if (erro) throw new Error(`radar_query_failed: ${erro.message}`);
    rows = unirPorId([
      ...((proprios.data ?? []) as unknown as LinhaDeLead[]),
      ...((pelaConversa.data ?? []) as unknown as LinhaDeLead[]),
    ])
      // A régua é a mesma das consultas, em TypeScript: é ela que decide, e as
      // consultas só pré-selecionam para o teto.
      .filter((l) =>
        ativoDesdeORecomeco(desde, [l.last_activity_at, l.created_at, umSo(l.contacts)?.last_activity_at]),
      )
      .sort(maisFrioPrimeiro)
      .slice(0, SCAN_CAP);
  }

  // Dono AGENTE (0070). Sem isto, um lead que a IA trabalha há dezenas de turnos
  // aparece no radar como "Sem dono" e um humano vai resgatar o que já está sendo
  // tocado. Resolvido SEM filtrar is_active/archived_at, pelo mesmo motivo do
  // board: exibir quem é o dono é obrigatório mesmo com o agente desligado —
  // quem filtra inativo é o picker de atribuição, não a exibição.
  const agentIds = [
    ...new Set(rows.map((l) => l.owner_agent_id).filter((a): a is string => a !== null)),
  ];
  const agentNameById = new Map<string, string>();
  if (agentIds.length > 0) {
    const { data: agents, error: agentsErr } = await admin
      .from("ai_agents")
      .select("id, name")
      .eq("organization_id", organizationId)
      .in("id", agentIds);
    // Sem o nome do agente, o negócio que a IA toca aparece como "Sem dono".
    if (agentsErr) leituraFalhou("agentes", agentsErr);
    for (const a of (agents ?? []) as Array<{ id: string; name: string }>) {
      agentNameById.set(a.id, a.name);
    }
  }

  // Janela de esfriamento POR ESTÁGIO (decisão §3.3): "sem resposta há 2 dias" é
  // normal numa negociação e é abandono num agendamento. Uma fonte só —
  // resolveStageWindow — para o radar e o card nunca discordarem do mesmo lead.
  const stageIds = [...new Set(rows.map((l) => l.stage_id).filter(Boolean))];
  const windowByStage = new Map<string, ReturnType<typeof resolveStageWindow>>();
  if (stageIds.length > 0) {
    const { data: stages, error: stagesErr } = await admin
      .from("crm_stages")
      .select("id, expected_duration_hours")
      .eq("organization_id", organizationId)
      .in("id", stageIds);
    // Sem a janela da etapa, o radar classificaria pela janela padrão e
    // discordaria do card (o mesmo corte de `risk-seed.ts`).
    if (stagesErr) leituraFalhou("etapas", stagesErr);
    for (const s of (stages ?? []) as Array<{
      id: string;
      expected_duration_hours: number | null;
    }>) {
      windowByStage.set(s.id, resolveStageWindow(s));
    }
  }
  const contactIds = [
    ...new Set(rows.map((l) => l.contact_id).filter((c): c is string => c !== null)),
  ];

  // Follow-ups agendados no futuro por contato (mais próximo primeiro) — "em voo".
  const followupByContact = new Map<string, string>();
  // Uma conversa por contato (qualquer serve para o deep-link do inbox) + assignee.
  const convByContact = new Map<string, { id: string; assignee_kind: "user" | "ai" | null }>();
  const nameByContact = new Map<string, string | null>();

  if (contactIds.length > 0) {
    // EM LOTES, e o erro NÃO é descartado. Com os ~450 contatos de uma clínica
    // num `.in()` só, o header `Content-Location` da resposta passa dos 16 KB do
    // Node, o `fetch` morre e o postgrest-js repete o GET três vezes (1 s, 2 s,
    // 4 s) antes de devolver o erro. Com `?? []` no lugar do erro, o radar
    // levava 9 s e saía sem retorno agendado, sem conversa e sem nome: 495 de
    // 499 negócios "críticos" (medido em 01/12/2026). Ver `em-lotes.ts`.
    const [followups, convs, contacts] = await Promise.all([
      buscaEmLotes<{ contact_id: string; next_run_at: string }>(contactIds, (lote) =>
        admin
          .from("cron_jobs")
          .select("contact_id, next_run_at")
          .eq("organization_id", organizationId)
          .eq("kind", "at")
          .eq("enabled", true)
          .gt("next_run_at", nowIso)
          .in("contact_id", lote),
      ),
      buscaEmLotes<{ id: string; contact_id: string; assignee_kind: "user" | "ai" | null }>(contactIds, (lote) =>
        admin
          .from("conversations")
          .select("id, contact_id, assignee_kind")
          .eq("organization_id", organizationId)
          .in("contact_id", lote),
      ),
      buscaEmLotes<ContatoNomeavel & { id: string }>(contactIds, (lote) =>
        admin
          .from("contacts")
          .select("id, name, display_name")
          .eq("organization_id", organizationId)
          .in("id", lote),
      ),
    ]);
    if (followups.error) leituraFalhou("followups", followups.error);
    if (convs.error) leituraFalhou("conversas", convs.error);
    if (contacts.error) leituraFalhou("contatos", contacts.error);

    for (const f of followups.data) {
      const prev = followupByContact.get(f.contact_id);
      if (!prev || f.next_run_at < prev) followupByContact.set(f.contact_id, f.next_run_at);
    }
    for (const c of convs.data) {
      if (!convByContact.has(c.contact_id)) {
        convByContact.set(c.contact_id, { id: c.id, assignee_kind: c.assignee_kind ?? null });
      }
    }
    for (const p of contacts.data) {
      nameByContact.set(p.id, nomeDoContato(p));
    }
  }

  const agenda = await protecaoAgendaSupabase(admin, organizationId, contactIds, now);
  if ([...agenda.values()].some(p => p.motivo === "leitura_indisponivel")) throw new Error("radar_agenda_indisponivel");
  const radar: AtRiskLead[] = [];
  const counts: Record<RiskBucket, number> = { critico: 0, em_risco: 0, em_voo: 0, em_dia: 0 };

  for (const l of rows) {
    const lastActivity = l.last_activity_at ?? l.created_at;
    if (!lastActivity) continue;
    const nextFollowupAt = l.contact_id ? (followupByContact.get(l.contact_id) ?? null) : null;
    const { bucket, hoursSinceActivity, onRadar } = classifyRisk({
      lastActivityAt: new Date(lastActivity),
      now,
      inFlight: nextFollowupAt !== null,
      agenda: l.contact_id ? agenda.get(l.contact_id) : undefined,
      window: windowByStage.get(l.stage_id) ?? resolveStageWindow(null),
    });
    const protection = l.contact_id ? agenda.get(l.contact_id) : undefined;
    if (!onRadar || (hoursSinceActivity < minHours && (!protection || protection.motivo === "sem_compromisso"))) continue;
    const conv = l.contact_id ? (convByContact.get(l.contact_id) ?? null) : null;
    counts[bucket] += 1;
    radar.push({
      id: l.id,
      title: l.title,
      contact_id: l.contact_id,
      contact_name: l.contact_id ? (nameByContact.get(l.contact_id) ?? null) : null,
      owner_user_id: l.owner_user_id,
      owner_kind: l.owner_kind,
      owner_agent_id: l.owner_agent_id,
      owner_agent_name: l.owner_agent_id ? (agentNameById.get(l.owner_agent_id) ?? null) : null,
      assignee_kind: conv?.assignee_kind ?? null,
      last_activity_at: l.last_activity_at,
      hours_since_activity: Math.round(hoursSinceActivity),
      risk: bucket,
      in_flight: nextFollowupAt !== null,
      next_followup_at: nextFollowupAt,
      conversation_id: conv?.id ?? null,
      pipeline_id: l.pipeline_id,
      agenda: protection,
    });
  }

  radar.sort((a, b) =>
    compareRisk(
      { bucket: a.risk, hoursSinceActivity: a.hours_since_activity },
      { bucket: b.risk, hoursSinceActivity: b.hours_since_activity },
    ),
  );

  // PASSO 4 do cap. 5 — o Radar passa a conhecer `demandas`. Incremental de
  // propósito: a lógica de leads acima é COMPARTILHADA com a capacidade que a
  // IA usa (lib/mcp/tools/retencao.ts), e a tela e o agente têm de dizer a
  // mesma coisa sobre o mesmo negócio. Reescrevê-la agora arriscaria essa
  // paridade sem necessidade; acrescentar não arrisca nada.
  const demandasSemPasso = (colunas: string) => {
    let q = admin
      .from("demandas")
      .select(colunas)
      .eq("organization_id", organizationId)
      .is("fechada_em", null)
      .is("proximo_passo", null);
    // Aqui o `not in` basta: `demandas.contact_id` é NOT NULL.
    if (contatosOcultos.length > 0) q = q.not("contact_id", "in", `(${contatosOcultos.join(",")})`);
    if (opts.contactId) q = q.eq("contact_id", opts.contactId);
    return q;
  };
  const COLUNAS_DA_DEMANDA = "id, lead_id, contact_id, aberta_em, updated_at, origem";
  let demandasVisiveis: LinhaDeDemanda[];
  if (desde === null) {
    const { data: semPasso, error: demandaError } = await demandasSemPasso(
      `${COLUNAS_DA_DEMANDA}, contacts(name, display_name)`,
    )
      .order("aberta_em", { ascending: true })
      .limit(SCAN_CAP);
    if (demandaError) throw new Error(`radar_demandas_failed: ${demandaError.message}`);
    demandasVisiveis = (semPasso ?? []) as unknown as LinhaDeDemanda[];
  } else {
    // Mesmo corte, pelo mesmo motivo dos negócios. A demanda aberta ABSORVE a
    // mensagem nova do paciente (`fn_service_inbound` liga a mensagem à demanda
    // corrente sem tocar nela): sem a leitura pela conversa, quem voltou a
    // escrever ficaria fora do radar para sempre.
    const [proprias, pelaConversa] = await Promise.all([
      demandasSemPasso(`${COLUNAS_DA_DEMANDA}, contacts(name, display_name, last_activity_at)`)
        .or(`aberta_em.gte.${desde},updated_at.gte.${desde}`)
        .order("aberta_em", { ascending: true })
        .limit(SCAN_CAP),
      demandasSemPasso(`${COLUNAS_DA_DEMANDA}, contacts!inner(name, display_name, last_activity_at)`)
        .gte("contacts.last_activity_at", desde)
        .order("aberta_em", { ascending: true })
        .limit(SCAN_CAP),
    ]);
    const erro = proprias.error ?? pelaConversa.error;
    if (erro) throw new Error(`radar_demandas_failed: ${erro.message}`);
    demandasVisiveis = unirPorId([
      ...((proprias.data ?? []) as unknown as LinhaDeDemanda[]),
      ...((pelaConversa.data ?? []) as unknown as LinhaDeDemanda[]),
    ])
      .filter((d) => ativoDesdeORecomeco(desde, [d.aberta_em, d.updated_at, umSo(d.contacts)?.last_activity_at]))
      .sort((a, b) => Date.parse(a.aberta_em) - Date.parse(b.aberta_em))
      .slice(0, SCAN_CAP);
  }
  // Mesmo corte dos leads: demanda presa a lead de funil arquivado sai.
  // Demanda sem lead não tem funil e fica.
  //
  // ESCOPO — este corte é PÓS-`SCAN_CAP`, ao contrário do dos leads. Demanda de
  // funil arquivado ainda ocupa vaga na janela de 500, e como a ordem é da mais
  // ANTIGA para a mais nova — e funil arquivado é justamente onde moram as mais
  // velhas — elas ocupam a cabeça da janela: numa org com mais de 500 demandas
  // abertas sem próximo passo, uma ativa pode ficar de fora.
  //
  // A assimetria é deliberada, e a simetria seria um DEFEITO: `demandas.lead_id`
  // é nullable (`references crm_leads(id) on delete set null`), e `not in` em SQL
  // descarta a linha NULL — apagaria exatamente a "demanda sem lead" que a linha
  // acima diz que tem de ficar. Por isso NÃO vira `.not("lead_id", "in", ...)`.
  if (funisArquivados.length > 0) {
    const idsDeLead = [...new Set(demandasVisiveis.flatMap((d) => (d.lead_id ? [d.lead_id as string] : [])))];
    const fora = new Set<string>();
    // EM LOTES DE `IDS_POR_CONSULTA`, e não numa consulta só: esta lista vai na
    // QUERYSTRING do PostgREST. Um uuid custa ~37 bytes na URL e o teto da
    // leitura acima é `SCAN_CAP` (500), então a linha de request passaria de
    // ~18 KB numa organização carregada. O limite dos proxies que ficam na
    // frente é uma ordem de grandeza menor (8 KB é o default de buffer de
    // cabeçalho do nginx), e estourá-lo NÃO devolve um resultado menor: devolve
    // 414/400, e o radar inteiro vira 500 justamente para quem tem mais
    // demandas abertas — quem mais precisa dele. Não medido contra o proxy
    // deste produto; o lote existe para a pergunta não precisar ser feita.
    for (let i = 0; i < idsDeLead.length; i += IDS_POR_CONSULTA) {
      const fatia = idsDeLead.slice(i, i + IDS_POR_CONSULTA);
      const { data: deArquivado, error: deArquivadoErr } = await admin
        .from("crm_leads")
        .select("id")
        .eq("organization_id", organizationId)
        .in("id", fatia)
        .in("pipeline_id", funisArquivados);
      if (deArquivadoErr) throw new Error(`radar_demandas_funil_failed: ${deArquivadoErr.message}`);
      for (const l of deArquivado ?? []) fora.add(l.id as string);
    }
    demandasVisiveis = demandasVisiveis.filter((d) => !d.lead_id || !fora.has(d.lead_id as string));
  }
  if (opts.humanRole === "agent" && demandasVisiveis.length) {
    // Demandas são org-flat. A visibilidade dos candidatos vem das relações sob
    // RLS, em lote separado do pool de leads frios (que não define autorização).
    const leadIds = [...new Set(demandasVisiveis.flatMap(d => d.lead_id ? [d.lead_id] : []))];
    const leadlessIds = demandasVisiveis.filter(d => !d.lead_id).map(d => d.id);
    const visibleLeads = new Set<string>();
    const visibleLeadless = new Set<string>();
    // Em lotes, pelo mesmo motivo das leituras por contato: são até 500 ids.
    if (leadIds.length) {
      const result = await buscaEmLotes<{ id: string }>(leadIds, (lote) =>
        admin.from("crm_leads").select("id").eq("organization_id", organizationId).in("id", lote),
      );
      if (result.error) leituraFalhou("scope_leads", result.error);
      for (const lead of result.data) visibleLeads.add(lead.id);
    }
    if (leadlessIds.length) {
      const links = await buscaEmLotes<{ demanda_id: string; conversation_id: string }>(leadlessIds, (lote) =>
        admin.from("demanda_conversas").select("demanda_id,conversation_id").eq("organization_id", organizationId).in("demanda_id", lote),
      );
      if (links.error) leituraFalhou("scope_links", links.error);
      const ids = [...new Set(links.data.map(link => link.conversation_id))];
      if (ids.length) {
        const convs = await buscaEmLotes<{ id: string }>(ids, (lote) =>
          admin.from("conversations").select("id").eq("organization_id", organizationId).in("id", lote),
        );
        if (convs.error) leituraFalhou("scope_conversations", convs.error);
        const visible = new Set(convs.data.map(c => c.id));
        for (const link of links.data) if (visible.has(link.conversation_id)) visibleLeadless.add(link.demanda_id);
      }
    }
    demandasVisiveis = demandasVisiveis.filter(d => d.lead_id ? visibleLeads.has(d.lead_id) : visibleLeadless.has(d.id));
  }

  const semProximoPasso: DemandaSemProximoPasso[] = demandasVisiveis.map((d) => ({
    id: d.id,
    contact_id: d.contact_id,
    contact_name: nomeDoContato(umSo(d.contacts)),
    aberta_em: d.aberta_em,
    horas_aberta: Math.floor((now.getTime() - new Date(d.aberta_em).getTime()) / 3_600_000),
    origem: d.origem,
  }));

  return {
    items: radar.slice(0, limit),
    counts: { critico: counts.critico, em_risco: counts.em_risco, em_voo: counts.em_voo },
    total: radar.length,
    sem_proximo_passo: semProximoPasso.slice(0, limit),
    total_sem_proximo_passo: semProximoPasso.length,
    recomecado_em: desde,
  };
}

type Embutido<T> = T | T[] | null | undefined;

interface LinhaDeLead {
  id: string;
  title: string;
  contact_id: string | null;
  owner_user_id: string | null;
  owner_kind: "user" | "ai" | null;
  owner_agent_id: string | null;
  stage_id: string;
  last_activity_at: string | null;
  created_at: string;
  pipeline_id: string;
  contacts?: Embutido<{ last_activity_at: string | null }>;
}

interface LinhaDeDemanda {
  id: string;
  lead_id: string | null;
  contact_id: string;
  aberta_em: string;
  updated_at: string | null;
  origem: string;
  contacts?: Embutido<ContatoNomeavel & { last_activity_at?: string | null }>;
}

/**
 * Leitura que falhou: vai para o log e derruba a montagem.
 *
 * Só a mensagem e o código. A URL do pedido NÃO entra: ela carrega os ids, e os
 * `details` do postgrest-js trazem a pilha inteira.
 *
 * Em erro de REDE o postgrest-js devolve `code` vazio; o código da causa (ex.:
 * `UND_ERR_HEADERS_OVERFLOW`) só existe em `details`, na linha
 * "Caused by: ... (CODIGO)". Dali sai o código, e mais nada.
 */
function leituraFalhou(
  etapa: string,
  erro: { message: string; code?: unknown; details?: unknown },
): never {
  const daCausa = typeof erro.details === "string" ? /\(([A-Z][A-Z0-9_]+)\)/.exec(erro.details)?.[1] : undefined;
  logger.error("[radar] leitura falhou", {
    etapa,
    erro: erro.message,
    codigo: (erro.code ? String(erro.code) : daCausa) ?? null,
  });
  throw new Error(`radar_${etapa}_failed: ${erro.message}`);
}

/** O join do PostgREST vem como ARRAY mesmo em relação um-para-um. */
function umSo<T>(rel: Embutido<T>): T | null {
  return Array.isArray(rel) ? (rel[0] ?? null) : (rel ?? null);
}

/** As duas leituras do recomeço se sobrepõem: o mesmo item entra uma vez. */
function unirPorId<T extends { id: string }>(linhas: T[]): T[] {
  return [...new Map(linhas.map((l) => [l.id, l])).values()];
}

/** A ordem da consulta sem recomeço: sem atividade primeiro, depois a mais antiga. */
function maisFrioPrimeiro(a: LinhaDeLead, b: LinhaDeLead): number {
  if (a.last_activity_at === b.last_activity_at) return 0;
  if (a.last_activity_at === null) return -1;
  if (b.last_activity_at === null) return 1;
  return Date.parse(a.last_activity_at) - Date.parse(b.last_activity_at);
}
