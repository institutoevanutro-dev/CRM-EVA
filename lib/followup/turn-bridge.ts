import type {JobClaim} from "@/lib/agent-engine/queue/claim";
import { assertAgendaEffectPg } from "@/lib/agenda/efeito";
import { isFollowupCasRecusado, parseServiceBoundary, StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import { requireCurrentServiceBoundary } from "@/lib/atendimento/fronteira-server";
/**
 * Ponte engine ⇄ job_queue (Task 5.1, onda 5). Traduz o RESULTADO de um turno
 * `followup_turn` do agent-engine (lib/agent-engine/agent/followup-turn.ts) de
 * volta em progressão de enrollment — o lado followup sabe ler o grafo pinado e
 * escolher a aresta certa; o agent-engine só sabe QUE o turno terminou e chama
 * de volta aqui via callback injetado (a ponte nunca importa nada de
 * agent-engine — a dependência é numa direção só).
 *
 * Espelha o pattern de `engine.ts`: lógica pura (clampProposedAt) + interface
 * estreita de DB (TurnBridgeAdminClient, superset de AdminClient) + adapter de
 * produção (createPgAdminClient — o worker 24/7 fala `pg` puro, não Supabase;
 * ver `createSupabaseAdminClient` em engine.ts pro equivalente REST usado pela
 * rota de cron).
 */
import type pg from "pg";

import type { AdminClient, EnrollmentPatch } from "./engine";
import { COLUNA_DA_ANCORA, flowGraphSchema } from "./graph-schema";
import { EVENTO_ACAO_ADIADA, EVENTO_CLASSIFICACAO_ESPERANDO, classEdgeMatch, selectEdge, type EnrollmentOutcome, type EnrollmentRow } from "./node-handlers";
import { coletarEsperasAdaptativas, montarTimingPlan, type PropostaDeEspera } from "./timing-plan";
import { persistirRespostaFollowupPg } from "./persistir-resposta";

/** Superset de AdminClient: a ponte precisa do snapshot COMPLETO do enrollment
 *  (current_node_id/version_id/steps_taken) pra montar o passo de conclusão —
 *  algo que AdminClient não tinha (só claim em lote). Extensão isolada aqui
 *  (não no AdminClient do engine) pra não obrigar o adapter pg-puro já
 *  aprovado em tests/invariants/followup-engine.test.ts a ganhar um método
 *  que ele não usa (HANDOFF Decisões — AdminClient é interface própria e
 *  estreita por consumidor). */
export interface TurnBridgeAdminClient extends AdminClient {
  assertFollowupJob?(orgId:string,jobId:string,enrollmentId:string,nodeId:string,claim?:JobClaim):Promise<void>;
  loadEnrollmentById(orgId: string, id: string): Promise<EnrollmentRow | null>;
}

/** Resultado de um turno `followup_turn` dirigido por fluxo, por `purpose`. */
export type TurnResult =
  /** `via`: saiu pelo modelo de reserva do passo `ai_message` (a IA não conseguiu enviar). */
  /** `variante`: qual redação do passo `text` saiu (0 = `body`) — fica no evento para um A/B depois. */
  /** `porteiro`: primeiro envio de silêncio que saiu sem a leitura da conversa, ou depois de a promessa esperar o teto (`followup-porteiro.ts`). */
  | { kind: "sent"; via?: "modelo_de_reserva"; variante?: number; porteiro?: "sem_leitura" | "teto_da_espera" }
  /** Encerra a inscrição. `outcome` (ex.: humano ativo → `handoff`) vai à coluna quando presente. */
  /** `midiaRecusada`: a mídia do passo não pôde sair (revogada, sem arquivo…) — a sequência para e abre aviso na Central. */
  /** `modeloRecusado`: fora das 24h, o modelo aprovado do passo não pôde sair (não aprovado, campo sem valor…) — idem. */
  | { kind: "skipped"; reason: string; outcome?: EnrollmentOutcome; midiaRecusada?: true; modeloRecusado?: true }
  /** O passo não enviou e o fluxo SEGUE (ex.: fora das 24h do Instagram). `skipped` encerra. */
  | { kind: "pulado"; reason: string }
  | { kind: "classified"; class: string }
  /**
   * O turno de classificar não achou resposta ao envio do fluxo. Não é passo:
   * o enrollment segue esperando no nó. Ver `EVENTO_CLASSIFICACAO_ESPERANDO`.
   */
  | { kind: "awaiting_reply" }
  /**
   * O envio NÃO saiu e NÃO foi recusado: está estacionado até `until` porque a
   * janela está fechada. O turno já re-agendou o job para esse instante — o que
   * falta é o enrollment saber disso. Ver `EVENTO_ACAO_ADIADA`. `motivo`: a
   * frase de quem adiou por julgamento (o porteiro do follow-up), para o histórico.
   */
  | { kind: "deferred"; until: Date; reason: string; motivo?: string }
  /** Plano de tempo do fluxo inteiro, proposto no acionamento — cru, antes do clamp. */
  | { kind: "planned"; propostas: PropostaDeEspera[]; modelo: string };

/**
 * Traduz o resultado de um turno concluído em progressão do enrollment —
 * idempotente por `${node_id}:${steps_taken}` (mesma doutrina de
 * `applyResult` em engine.ts): uma 2ª chamada para o MESMO passo (ex.: job
 * retentado após o ack se perder) bate 23505 no insert do evento e vira no-op,
 * nunca avança/duplica.
 *
 * Desvio deliberado da assinatura esboçada no plano
 * (`completeTurnForEnrollment(db, enrollmentId, result)`): adiciona `orgId`
 * (toda escrita do AdminClient é org-scoped — CLAUDE.md, service role nunca
 * sem filtro manual) e `nodeId` (o node_id que o PAYLOAD do job carregava,
 * não o current_node_id lido agora) — serve de guarda de obsolescência: se o
 * enrollment já saiu desse nó por outro caminho enquanto o turno rodava
 * (ex.: cancelamento), a conclusão tardia vira no-op silencioso em vez de
 * reaplicar sobre o nó errado.
 */
export async function completeTurnForEnrollment(
  db: TurnBridgeAdminClient,
  orgId: string,
  enrollmentId: string,
  nodeId: string,
  result: TurnResult,
  clock: () => Date = () => new Date(),
  jobId?: string,
  jobClaim?:JobClaim,
): Promise<void> {
  const enrollment = await db.loadEnrollmentById(orgId, enrollmentId);
  if (!enrollment) return; // enrollment sumiu (nunca deveria, mas nada a completar)
  if (enrollment.current_node_id !== nodeId) return; // turno tardio/obsoleto — o enrollment já saiu do nó
  // SÓ QUEM ESTÁ ANDANDO AVANÇA — lista positiva, e isso é o conserto.
  //
  // O guard nasceu excluindo completed/cancelled/dead e a Task 5.2 teve de
  // acrescentar `paused_handoff` depois, porque um turno em voo reativava por
  // baixo do `reactToHandoffClose`. Lista negativa tem esse modo de falha por
  // construção: todo estado NOVO entra por omissão, e o sintoma é silencioso —
  // o resultado stale (computado ANTES de o humano intervir) sobrescreve a
  // decisão da pessoa e o fluxo volta a andar sozinho.
  //
  // Aconteceu de novo com `paused_manual` (migration 0145): sem esta troca, um
  // envio que terminasse depois do clique desfazia a pausa em silêncio.
  // Descartar o resultado é o comportamento CERTO, não perda de dado.
  if (enrollment.status !== "active" && enrollment.status !== "waiting_reply") return;

  if(jobId) await db.assertFollowupJob?.(orgId,jobId,enrollmentId,nodeId,jobClaim);
  await db.assertServiceBoundary?.(enrollment);
  if(result.kind === "planned" || result.kind === "classified") await db.assertAgenda?.(enrollment);
  const graph = await db.loadFlowGraph(orgId, enrollment.version_id);
  if (!graph) throw new Error("flow_version_not_found");
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error("node_not_found");

  const now = clock();
  const idemKey = `${node.id}:${enrollment.steps_taken}`;

  const applyStep = async (
    eventType: string,
    payload: Record<string, unknown>,
    patch: EnrollmentPatch,
  ): Promise<void> => {
    await db.assertServiceBoundary?.(enrollment);
    if(result.kind === "planned" || result.kind === "classified") await db.assertAgenda?.(enrollment);
    if(db.applyEnrollmentStep){
      await db.applyEnrollmentStep(enrollmentId,orgId,{...patch,steps_taken:enrollment.steps_taken+1,claimed_until:null,updated_at:now.toISOString()},
        {...(jobId?{job_id:jobId,job_claim:jobClaim}:{}),node_id:node.id,event_type:eventType,payload,idempotency_key:idemKey});
      return;
    }
    const { inserted } = await db.insertEnrollmentEvent({
      organization_id: orgId,
      enrollment_id: enrollmentId,
      node_id: node.id,
      event_type: eventType,
      payload,
      idempotency_key: idemKey,
    });
    if (!inserted) return; // replay — a 1ª aplicação já progrediu o enrollment
    await db.assertServiceBoundary?.(enrollment);
    await db.updateEnrollment(enrollmentId, orgId, {
      ...patch,
      steps_taken: enrollment.steps_taken + 1,
      claimed_until: null,
      updated_at: now.toISOString(),
    });
  };

  if (result.kind === "deferred") {
    // ESTACIONAR, sem avançar nem completar (porte do upstream a1c6c4d1e):
    // 1. `steps_taken` não sobe e a chave NÃO é a do passo — ela continua
    //    devendo a conclusão do envio (`action_sent`/`turn_skipped`).
    // 2. A chave carrega o JOB: o mesmo job retentado grava o mesmo adiamento
    //    (no-op); o job re-agendado que adia de novo é prova de vida nova.
    // 3. `next_eval_at` vai para a abertura, para o motor não gastar rechecks
    //    na espera. No `match_reply` soma-se a carência: a pergunta só sai em
    //    `until`, e acordar ali leria silêncio como "não respondeu".
    const carencia = node.type === "match_reply" ? node.config.grace_timeout_ms : 0;
    const voltaEm = new Date(result.until.getTime() + carencia);
    const patch: EnrollmentPatch = { next_eval_at: voltaEm.toISOString(), claimed_until: null, updated_at: now.toISOString() };
    const evento = {
      node_id: node.id,
      event_type: EVENTO_ACAO_ADIADA,
      payload: {
        until: result.until.toISOString(),
        next_eval_at: voltaEm.toISOString(),
        reason: result.reason,
        ...(result.motivo ? { motivo: result.motivo } : {}),
      },
      idempotency_key: `${node.id}:${enrollment.steps_taken}:adiado:${jobId ?? result.until.toISOString()}`,
    };
    await db.assertServiceBoundary?.(enrollment);
    if (db.applyEnrollmentStep) {
      await db.applyEnrollmentStep(enrollmentId, orgId, patch, { ...(jobId ? { job_id: jobId, job_claim: jobClaim } : {}), ...evento });
      return;
    }
    const { inserted } = await db.insertEnrollmentEvent({ organization_id: orgId, enrollment_id: enrollmentId, ...evento });
    if (!inserted) return; // replay — este adiamento já foi registrado
    await db.updateEnrollment(enrollmentId, orgId, patch);
    return;
  }

  if (result.kind === "awaiting_reply") {
    // Só o RASTRO da espera: `steps_taken` não sobe, `next_eval_at` não muda (a
    // carência já corre desde que o nó enfileirou o turno) e a chave não é a do
    // passo: `${nó}:${passo}` ocupada aqui faria o motor ler a espera como
    // "o turno já concluiu". Uma linha por job: o retry do mesmo job é no-op.
    if (node.type !== "ai_classify") {
      throw new Error(`completeTurnForEnrollment: resultado 'awaiting_reply' mas o nó "${node.id}" não é 'ai_classify'`);
    }
    await db.insertEnrollmentEvent({
      organization_id: orgId,
      enrollment_id: enrollmentId,
      node_id: node.id,
      event_type: EVENTO_CLASSIFICACAO_ESPERANDO,
      payload: { until: enrollment.next_eval_at },
      idempotency_key: `${node.id}:${enrollment.steps_taken}:espera:${jobId ?? now.toISOString()}`,
    });
    return;
  }

  if(result.kind === "skipped"){
    if (result.midiaRecusada || result.modeloRecusado) {
      // Aviso ANTES do passo, a ordem do `markDead`: o retry depois de uma queda
      // entre os dois duplica o aviso (visível); a ordem inversa podia perdê-lo.
      const fluxo = (await db.loadFlowPointerName(orgId, enrollment.pointer_id)) ?? enrollment.pointer_id;
      await db.insertDeadInboxItem({
        organization_id: orgId,
        title: result.modeloRecusado
          ? "Um follow-up parou: o modelo aprovado não pode ser enviado"
          : "Um follow-up parou: a mídia não pode ser enviada",
        body: `${result.reason} Fluxo "${fluxo}", passo "${node.label}". A sequência foi encerrada para este contato.`,
        ref_id: enrollmentId,
      });
    }
    await applyStep("turn_skipped",{reason:result.reason},{status:"cancelled",...(result.outcome?{outcome:result.outcome}:{}),cancel_reason:result.reason,completed_at:now.toISOString(),next_eval_at:null});
    return;
  }

  if (result.kind === "pulado") {
    // match_reply: a pergunta de confirmação não saiu; o nó já espera a
    // resposta e o prazo dele leva ao ramo "sem resposta", como no 'sent'.
    if (node.type === "match_reply") return;
    if (node.type !== "action") {
      throw new Error(`completeTurnForEnrollment: resultado 'pulado' mas o nó "${node.id}" não é 'action'`);
    }
    const edge = selectEdge(graph.edges, node.id, { type: "always" });
    if (!edge) throw new Error(`action node "${node.id}" sem aresta 'always' de saída`);
    await applyStep(
      "action_pulado",
      { reason: result.reason },
      { current_node_id: edge.target, status: "active", next_eval_at: now.toISOString() },
    );
    return;
  }

  if (result.kind === "sent") {
    // match_reply (if_exists: confirm) enfileira a pergunta e permanece no nó.
    // Completar o envio não avança — a resposta do lead é que avança.
    // Lançar aqui devolvia o job pra pending e o pipeline mandava a pergunta de novo.
    if (node.type === "match_reply") return;
    if (node.type !== "action") {
      throw new Error(`completeTurnForEnrollment: resultado 'sent' mas o nó "${node.id}" não é 'action'`);
    }
    const edge = selectEdge(graph.edges, node.id, { type: "always" });
    if (!edge) throw new Error(`action node "${node.id}" sem aresta 'always' de saída`);
    await applyStep(
      "action_sent",
      {
        ...(result.via ? { via: result.via } : {}),
        ...(result.variante !== undefined ? { variante: result.variante } : {}),
        ...(result.porteiro ? { porteiro: result.porteiro } : {}),
      },
      { current_node_id: edge.target, status: "active", next_eval_at: now.toISOString() },
    );
    return;
  }

  if (result.kind === "classified") {
    if (node.type !== "ai_classify") {
      throw new Error(`completeTurnForEnrollment: resultado 'classified' mas o nó "${node.id}" não é 'ai_classify'`);
    }
    const edge = selectEdge(graph.edges, node.id, classEdgeMatch(node, result.class));
    if (!edge) {
      throw new Error(`ai_classify node "${node.id}" sem aresta pra classe "${result.class}" (fallback 'always' também ausente)`);
    }
    await applyStep(
      "ai_classified",
      { class: result.class },
      { current_node_id: edge.target, status: "active", next_eval_at: now.toISOString() },
    );
    return;
  }

  // 'planned' — o acionamento decidiu os instantes de TODAS as esperas adaptativas.
  if (node.type !== "trigger") {
    throw new Error(`completeTurnForEnrollment: resultado 'planned' mas o nó "${node.id}" não é 'trigger'`);
  }
  // Clampa contra o GRAFO PINADO, nunca contra o que o payload do modelo afirma
  // que o intervalo era: quem propõe é a IA, quem decide o intervalo é o nó.
  const plano = montarTimingPlan({
    esperas: coletarEsperasAdaptativas(graph.nodes),
    propostas: result.propostas,
    modelo: result.modelo,
    agora: now,
  });
  const edge = selectEdge(graph.edges, node.id, { type: "always" });
  if (!edge) throw new Error(`trigger node "${node.id}" sem aresta 'always' de saída`);
  await applyStep(
    "timing_plan_decidido",
    // O plano inteiro no evento (não só um ponteiro pra coluna): a timeline do
    // enrollment precisa ser legível sozinha, com o motivo de cada espera.
    { ...plano },
    {
      current_node_id: edge.target,
      status: "active",
      next_eval_at: now.toISOString(),
      timing_plan: plano,
    },
  );
}

// ---------------------------------------------------------------------------
// Adapter de produção: TurnBridgeAdminClient falado em `pg` puro — o worker
// 24/7 (workers/agent-worker/main.ts) só tem um pg.Pool, nunca um SupabaseClient
// (esse é o mundo das rotas Next.js, ver createSupabaseAdminClient em
// engine.ts). SQL espelha 1:1 o adapter de teste já provado em
// tests/invariants/followup-engine.test.ts.
// ---------------------------------------------------------------------------

function toIso(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  return v instanceof Date ? v.toISOString() : String(v);
}

function mapEnrollmentRow(row: Record<string, unknown>): EnrollmentRow {
  return {
    id: row.id as string,
    organization_id: row.organization_id as string,
    pointer_id: row.pointer_id as string,
    version_id: row.version_id as string,
    contact_id: row.contact_id as string,
    conversation_id: (row.conversation_id as string | null) ?? null,
    service_boundary: parseServiceBoundary(row.service_boundary),
    revision:Number(row.revision),
    appointment_id:row.appointment_id as string|null,
    appointment_revision:row.appointment_revision as number|null,
    current_node_id: row.current_node_id as string,
    status: row.status as EnrollmentRow["status"],
    next_eval_at: toIso(row.next_eval_at),
    claimed_until: toIso(row.claimed_until),
    attempts: Number(row.attempts),
    max_attempts: Number(row.max_attempts),
    last_error: (row.last_error as string | null) ?? null,
    steps_taken: Number(row.steps_taken),
    outcome: (row.outcome as EnrollmentRow["outcome"]) ?? null,
    cancel_reason: (row.cancel_reason as string | null) ?? null,
    started_at: toIso(row.started_at)!,
    completed_at: toIso(row.completed_at),
    updated_at: toIso(row.updated_at)!,
    // `?? null` e não `as TimingPlan`: num clone sem a migration 0144 a chave
    // simplesmente não vem, e "sem plano" é exatamente o que null significa.
    timing_plan: row.timing_plan ?? null,
  };
}

/** `TurnBridgeAdminClient` sobre `pg.Pool` — produção do worker 24/7. */
export function createPgAdminClient(pool: pg.Pool): TurnBridgeAdminClient {
  const revisions=new Map<string,number>();
  return {
    async assertFollowupJob(orgId,jobId,enrollmentId,nodeId,claim){
      if(!claim)throw new StaleServiceBoundaryError();
      const held=await pool.query("select fn_followup_claim_current($1,$2,$3,$4) current",[orgId,jobId,claim.worker_id,claim.acquired_at]);
      if(!held.rows[0]?.current)throw new StaleServiceBoundaryError();
      const {rows}=await pool.query("select fn_followup_job_current($1,$2,$3,$4) current",[orgId,jobId,enrollmentId,nodeId]);
      if(!rows[0]?.current) throw new StaleServiceBoundaryError();
    },
    async assertServiceBoundary(enrollment) { if(!revisions.has(enrollment.id)&&enrollment.revision!==undefined) revisions.set(enrollment.id,enrollment.revision); await requireCurrentServiceBoundary(pool, enrollment.service_boundary ?? null); },
    async assertAgenda(enrollment){await assertAgendaEffectPg(pool,{organizationId:enrollment.organization_id,contactId:enrollment.contact_id,enrollmentId:enrollment.id,nodeId:enrollment.current_node_id});},
    async claimDueEnrollments(limit, leaseSeconds) {
      const { rows } = await pool.query(`select * from fn_claim_due_followup_enrollments($1, $2)`, [
        limit,
        leaseSeconds,
      ]);
      for(const row of rows) revisions.set(row.id,Number(row.revision));
      return rows.map(mapEnrollmentRow);
    },
    async loadEnrollmentById(orgId, id) {
      const { rows } = await pool.query(
        `select * from followup_enrollments where id = $1 and organization_id = $2`,
        [id, orgId],
      );
      if(rows[0]) revisions.set(id,Number(rows[0].revision));
      return rows[0] ? mapEnrollmentRow(rows[0] as Record<string, unknown>) : null;
    },
    async loadFlowGraph(orgId, versionId) {
      const { rows } = await pool.query<{ graph: unknown }>(
        `select graph from followup_flow_versions where organization_id = $1 and id = $2`,
        [orgId, versionId],
      );
      if (rows.length === 0) return null;
      return flowGraphSchema.parse(rows[0]!.graph);
    },
    async countFutureAppointments(orgId, contactId) {
      const { rows } = await pool.query<{ n: number }>(
        `select count(*)::int as n from calendar_appointments
          where organization_id=$1 and contact_id=$2 and status in ('pending','confirmed')
            and starts_at > now() and excluded_at is null`,
        [orgId, contactId],
      );
      return rows[0]?.n ?? 0;
    },
    async loadAppointmentAnchor(orgId, appointmentId, contactId, anchor) {
      // A coluna vem de um mapa fechado, nunca do grafo: não há texto livre no SQL.
      const { rows } = await pool.query<{ at: Date }>(
        `select ${COLUNA_DA_ANCORA[anchor]} as at from calendar_appointments where organization_id=$1 and id=$2 and contact_id=$3`,
        [orgId, appointmentId, contactId],
      );
      return rows[0]?.at?.toISOString() ?? null;
    },
    async loadOrgTimezone(orgId) {
      const { rows } = await pool.query<{ timezone: string | null }>(
        `select timezone from organizations where id=$1`,
        [orgId],
      );
      return rows[0]?.timezone ?? null;
    },
    async loadLeadFacts(orgId, contactId) {
      const { rows: leads } = await pool.query<{
        stage_id: string | null;
        tags: string[];
        custom_fields: Record<string, unknown> | null;
      }>(
        `select stage_id, tags, custom_fields from crm_leads where organization_id = $1 and contact_id = $2
         order by updated_at desc limit 1`,
        [orgId, contactId],
      );
      const { rows: contacts } = await pool.query<{ name: string | null }>(
        `select name from contacts where organization_id = $1 and id = $2`,
        [orgId, contactId],
      );
      const lead = leads[0];
      return {
        lead_stage: lead?.stage_id ?? null,
        tags: lead?.tags ?? [],
        contact_name: contacts[0]?.name ?? null,
        custom_fields: lead?.custom_fields ?? {},
      };
    },
    async loadLastInboundBody(orgId, contactId, conversationId, naoAntesDe) {
      const params: unknown[] = [orgId, contactId, conversationId ?? null];
      const desde = naoAntesDe ? "and sent_at >= $4" : "";
      if (naoAntesDe) params.push(naoAntesDe);
      const { rows } = await pool.query<{ body: string | null }>(
        `select body from messages
         where organization_id = $1 and contact_id = $2 and ($3::uuid is null or conversation_id=$3) and direction = 'inbound' ${desde}
         order by sent_at desc limit 1`,
        params,
      );
      if (rows.length === 0) return null;
      const body = rows[0]!.body;
      return typeof body === "string" ? body : "";
    },
    async loadEnrollmentEvents(enrollmentId) {
      const { rows } = await pool.query(
        `select node_id, idempotency_key, event_type, payload from followup_enrollment_events where enrollment_id = $1 order by created_at asc`,
        [enrollmentId],
      );
      return rows;
    },
    async insertEnrollmentEvent(event) {
      try {
        await pool.query(
          `insert into followup_enrollment_events (organization_id, enrollment_id, node_id, event_type, payload, idempotency_key)
           values ($1, $2, $3, $4, $5, $6)`,
          [event.organization_id, event.enrollment_id, event.node_id, event.event_type, event.payload, event.idempotency_key],
        );
        return { inserted: true };
      } catch (err) {
        if ((err as { code?: string }).code === "23505") return { inserted: false };
        throw err;
      }
    },
    async applyEnrollmentStep(id,orgId,patch,event){
      const revision=revisions.get(id);if(revision===undefined) throw new StaleServiceBoundaryError();
      try{const {rows}=await pool.query("select fn_followup_apply_step($1,$2,$3,$4,$5) revision",[orgId,id,revision,patch,event]);revisions.set(id,Number(rows[0].revision));}
      catch(error){if((error as {code?:string}).code==="23505") return;if(isFollowupCasRecusado(error as {code?:string;message?:string})) throw new StaleServiceBoundaryError();throw error;}
    },
    async updateEnrollment(id, orgId, patch) {
      const revision=revisions.get(id);
      if(revision===undefined) throw new StaleServiceBoundaryError();
      try {
        const {rows}=await pool.query<{revision:number}>("select fn_followup_patch($1,$2,$3,$4) as revision",[orgId,id,revision,patch]);
        revisions.set(id,Number(rows[0]!.revision));
      } catch(error){if(isFollowupCasRecusado(error as {code?:string;message?:string})) throw new StaleServiceBoundaryError();throw error;}

    },
    async loadFlowPointerName(orgId, pointerId) {
      const { rows } = await pool.query<{ name: string }>(
        `select name from followup_flow_pointers where organization_id = $1 and id = $2`,
        [orgId, pointerId],
      );
      return rows[0]?.name ?? null;
    },
    async insertDeadInboxItem(item) {
      await pool.query(
        `insert into agent_inbox_items (organization_id, kind, severity, title, body, ref_kind, ref_id)
         values ($1, 'followup_dead', 'warn', $2, $3, 'followup_enrollment', $4)`,
        [item.organization_id, item.title, item.body, item.ref_id],
      );
    },
    async abrirAvisoRecuperacaoEsgotada(item) {
      // ⚠️ `insert ... select`, e NÃO `insert ... values`. A diferença é a
      // guarda de LGPD, e ela precisa estar DENTRO da escrita.
      //
      // Esta é a QUARTA porta para `appointment_recovery_review`, e as outras
      // três já guardam anonimização — `fn_appointment_recover` recusa contato
      // anonimizado, `fn_meet_redact_contact` resolve os abertos, e há um bloco
      // de cura no baseline. Esta nascia sem, e a consequência é concreta:
      //
      //   a cascata de LGPD não cancelava `followup_enrollments` (medido, com
      //   controle positivo). Um contato anonimizado com régua em curso chega
      //   ao fim dela DEPOIS da redação — e reabriria, aqui, um aviso
      //   apontando para o compromisso que a anonimização tinha desligado.
      //   Desde o #701 a cascata cancela a régua, e ESTA guarda continua sendo a
      //   segunda linha: um turno já reivindicado pode terminar depois do
      //   cancelamento, e é nesta escrita que ele não vira aviso.
      //
      // Um `if` em TypeScript antes do insert resolveria o caso e deixaria a
      // guarda a um refactor de distância de sumir. No `select` ela é parte da
      // escrita: quem mudar a consulta tem de apagar a linha de propósito.
      //
      // O contato vem do COMPROMISSO, não do enrollment: é o vínculo que a
      // anonimização de fato percorre.
      //
      // `on conflict do nothing` casa o índice parcial da 0224
      // (inbox_appointment_revision_unique): repetir num reprocesso é no-op.
      await pool.query(
        `insert into agent_inbox_items
           (organization_id, kind, severity, title, body, ref_kind, ref_id, appointment_revision)
         select $1, 'appointment_recovery_review', 'warn',
                'Cliente faltou e não respondeu à recuperação',
                'As mensagens de reengajamento pós-falta foram enviadas e o cliente não respondeu. Decida o próximo passo e mova o card no funil.',
                'appointment', a.id, $3
           from calendar_appointments a
           join contacts c
             on c.organization_id = a.organization_id
            and c.id = a.contact_id
          where a.organization_id = $1
            and a.id = $2
            and a.status = 'no_show'
            and not c.is_anonymized
         on conflict (organization_id, ref_id, appointment_revision, kind)
           where ref_kind = 'appointment' and appointment_revision is not null
           do nothing`,
        [item.organization_id, item.appointment_id, item.appointment_revision],
      );
    },
    async persistirRespostaFollowup(input) {
      await persistirRespostaFollowupPg((sql, params) => pool.query(sql, params), input);
    },
  };
}
