import type { JobClaim } from "@/lib/agent-engine/queue/claim";
import { assertAgendaEffectSupabase } from "@/lib/agenda/efeito";
import { AgendaDeferredError } from "@/lib/agenda/protecao-followup";
import { AgendaPuladoError } from "@/lib/agenda/escolha-no-envio";
import { escolhaDoFluxo } from "@/lib/agenda/escolha-no-envio-leitura";
import type { ServiceBoundary } from "@/lib/atendimento/fronteira";
import { isFollowupCasRecusado, StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import { assertServiceBoundarySupabase } from "@/lib/atendimento/origem";
/**
 * Follow-up flow engine — worker tick (Task 4.1). Orchestrates DB access
 * around the pure decisions in `node-handlers.ts`: claim due enrollments,
 * load the pinned graph + lead facts, run `processNode`, persist the result.
 *
 * `AdminClient` is a narrow interface (not `SupabaseClient` directly) so this
 * file is testable against the bare-Postgres harness used by
 * `tests/invariants/**` (no PostgREST there — see `pg-admin-client.ts` for
 * the pg-backed adapter used by the DB test) as well as production, where
 * `createSupabaseAdminClient` below adapts the real service-role client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { idsDoContatoEGemeos } from "@/lib/channels/contato-por-telefone";
import { audit } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import {
  bancoDoNumeroSupabase,
  conversaNoNumeroDoPasso,
  tetoDePrimeirosContatos,
  type EnvioPeloNumero,
} from "./numero-do-passo";
import { indiceDaVariante } from "@/lib/agent-engine/agent/reentry-template";

import { COLUNA_DA_ANCORA, TEXTO_DO_AVISO_MAX, flowGraphSchema, type AppointmentAnchor, type FlowGraph, type FlowNode, type ReplySaveTo } from "./graph-schema";
import {
  ACTION_RECHECK_MS,
  BACKOFF_MS,
  EVENTO_TETO_DE_PRIMEIRO_CONTATO,
  ehConfirmacao,
  latestRepeatIndex,
  occupancyEventCount,
  rechecksOciososDaAcao,
  turnoDaAcaoDescartado,
  pisoDoInboundDaEspera,
  actionTurnCompleted,
  processNode,
  prazoVencidoDaUltimaEspera,
  cadeiaDaAcaoVencida,
  repeatTakenFromEvents,
  repeatTotalFromEvents,
  resolveWaitPhase,
  selectEdge,
  ultimoDesfechoDe,
  type EnrollmentEventRef,
  type EnrollmentOutcome,
  type EnrollmentRow,
  type EnrollmentStatus,
  type LeadFacts,
  type NodeResult,
} from "./node-handlers";
import { coletarEsperasAdaptativas, type EsperaAdaptativa, type TimingPlan } from "./timing-plan";
import {
  avisoDeRecuperacaoEsgotada,
  type AvisoRecuperacaoEsgotada,
} from "./no-show-recuperacao-esgotada";
import { interpolarDestino, persistirRespostaFollowupSupabase } from "./persistir-resposta";
import { folgaDepoisDoRetorno, quandoDoRetornoQueSegura, reavaliarDepoisDoRetorno } from "./retorno-segura-o-fluxo";
import { triggerConfigSchema } from "./api-schemas";
import { TETO_DE_PASSOS_DO_MOTOR } from "./custo-no-motor";

// O número mora em `custo-no-motor.ts` porque a publicação também precisa dele:
// o caminho linear é contado pelos mesmos ticks que o motor gasta.
const MAX_STEPS = TETO_DE_PASSOS_DO_MOTOR;
const CLAIM_LEASE_SECONDS = 120;
const DEFAULT_CLAIM_LIMIT = 20;
const MAX_ERROR_LEN = 300;

export interface EnrollmentPatch {
  status?: EnrollmentStatus;
  current_node_id?: string;
  next_eval_at?: string | null;
  claimed_until?: string | null;
  attempts?: number;
  last_error?: string | null;
  steps_taken?: number;
  outcome?: EnrollmentOutcome | null;
  cancel_reason?: string | null;
  completed_at?: string | null;
  updated_at?: string;
  /** Plano de tempo decidido no acionamento (migration 0144) — escrito uma vez, pela ponte. */
  timing_plan?: TimingPlan;
}

export interface FollowupJobRequest {
  organization_id: string;
  contact_id: string;
  payload: {
    service_boundary?: ServiceBoundary | null;
    followup_enrollment_id: string;
    node_id: string;
    source_step_key?: string;
    purpose: "send_message" | "classify" | "plan_timing";
    /** action (mode 'ai_message') — Task 5.1: repassado ao turno pra virar o bloco de orientação. */
    prompt_hint?: string;
    /**
     * action (mode 'ai_message') — o modelo de reserva (`message_templates.id`): sai,
     * pelas mesmas travas, quando a IA não consegue enviar (veto da cadeia ou erro na
     * última tentativa). Porte do encanamento de b94446a5c; lá o id é um modelo
     * aprovado da Meta e sai com a janela de 24 h fechada.
     */
    fallback_template_id?: string;
    /** action (mode 'text') — corpo pronto; o turno envia sem chamar o modelo. */
    fixed_body?: string;
    /** action (mode 'text') — qual redação saiu (0 = `body`, n = `variants[n-1]`); ausente sem variantes. Vai ao evento `action_sent`. */
    variante?: number;
    /**
     * action (mode 'text') com variantes — TODAS as redações, na ordem (0 = `body`),
     * já com {{volta}}. Só o turno lê, e só quando a trava de repetição veta: a nova
     * tentativa sai com a redação seguinte (`followup-turn.ts`).
     */
    variantes?: string[];
    /** Quantas vezes este passo já foi adiado pela trava de repetição (spinning). */
    tentativa_repetida?: number;
    /** action (mode 'media') — item da biblioteca de mídias; legenda opcional com {{volta}} já interpolado. */
    media_id?: string;
    media_caption?: string;
    /** action (mode 'template') — id em `message_templates`; o turno carrega o corpo e envia sem modelo. */
    template_id?: string;
    /**
     * action (modes 'text'/'media') — o modelo aprovado que sai no lugar do passo
     * quando a janela de 24h fechou num número que só aceita modelo
     * (`modelo_fora_da_janela` do schema). Os valores vão crus: o turno resolve
     * as variáveis do contato na hora do envio.
     */
    modelo_fora_da_janela?: { name: string; language: string; values: Record<string, string> };
    volta_index?: number;
    volta_total?: number;
    /** ai_classify — Task 5.1: classes possíveis + dica opcional pro classificador. */
    classes?: string[];
    hint?: string;
    /** trigger (purpose 'plan_timing'): TODAS as esperas adaptativas do fluxo, com o
     *  intervalo e a orientação de cada uma. O planejador precisa ver a sequência
     *  inteira — decidir bem a 1ª espera e mal a 3ª não é um plano. */
    waits?: EsperaAdaptativa[];
  };
}

/** DB surface the engine needs — see file header for why this isn't `SupabaseClient` directly. */
export interface AdminClient {
  assertServiceBoundary?(enrollment: EnrollmentRow): Promise<void>;
  assertAgenda?(enrollment:EnrollmentRow):Promise<void>;
  /**
   * Até quando um retorno (agendado ou recém-saído) segura esta inscrição (ISO),
   * ou `null`. Só fluxo de silêncio — ver `retorno-segura-o-fluxo.ts`.
   */
  retornoQueSeguraOFluxo?(enrollment: EnrollmentRow): Promise<string | null>;
  claimDueEnrollments(limit: number, leaseSeconds: number): Promise<EnrollmentRow[]>;
  loadFlowGraph(orgId: string, versionId: string): Promise<FlowGraph | null>;
  /** Compromissos futuros (pending/confirmed, starts_at > agora) do contato. Só lido por condição que usa `future_appointments`. */
  countFutureAppointments?(orgId: string, contactId: string): Promise<number>;
  /** Só exigido por uma espera fixa ancorada no compromisso. */
  loadAppointmentAnchor?(orgId: string, appointmentId: string, contactId: string, anchor: AppointmentAnchor): Promise<string | null>;
  /** `organizations.timezone` cru. Só exigido pela âncora `appointment_day`; ausente/inválido cai em `FUSO_PADRAO`. */
  loadOrgTimezone?(orgId: string): Promise<string | null>;
  /**
   * Passo de envio com "Enviar pelo número": a conversa do contato NESSE número
   * (achada, reaberta ou criada) ou por que não sai. Ausente = o passo é recusado
   * (falha fechada: nunca sai pelo número errado).
   */
  conversaNoNumeroDoPasso?(input: {
    organization_id: string;
    contact_id: string;
    channel_session_id: string;
    agora: Date;
  }): Promise<EnvioPeloNumero>;
  loadLeadFacts(orgId: string, contactId: string): Promise<{
    lead_stage: string | null;
    tags: string[];
    contact_name?: string | null;
    custom_fields?: Record<string, unknown>;
  }>;
  loadEnrollmentEvents(enrollmentId: string): Promise<EnrollmentEventRef[]>;
  /** Latest inbound `messages.body` for the contact (optionally scoped to the enrollment conversation).
   *  `null` = nenhuma mensagem; `""` = a mensagem existe mas não tem texto (áudio, imagem). */
  loadLastInboundBody(
    orgId: string,
    contactId: string,
    conversationId: string | null,
    /** Só mensagens deste instante em diante — senão o SIM da pergunta anterior casa no próximo `match_reply`. */
    naoAntesDe?: string | null,
  ): Promise<string | null>;
  /** Inserts the step's audit event; `inserted:false` means idempotency_key already existed (23505 replay). */
  insertEnrollmentEvent(event: {
    organization_id: string;
    enrollment_id: string;
    node_id: string;
    event_type: string;
    payload: Record<string, unknown>;
    idempotency_key: string;
  }): Promise<{ inserted: boolean }>;
  applyEnrollmentStep?(id:string,orgId:string,patch:EnrollmentPatch,event:{job_claim?:JobClaim;job_id?:string;node_id:string;event_type:string;payload:Record<string,unknown>;idempotency_key:string}):Promise<void>;
  updateEnrollment(id: string, orgId: string, patch: EnrollmentPatch): Promise<void>;
  loadFlowPointerName(orgId: string, pointerId: string): Promise<string | null>;
  insertDeadInboxItem(item: { organization_id: string; title: string; body: string; ref_id: string }): Promise<void>;
  /**
   * Régua de recuperação de falta esgotada sem resposta — abre um item na
   * Central referenciando o COMPROMISSO. Opcional: só a produção precisa; os
   * adaptadores de teste que não exercitam no-show podem omitir. Ver
   * `no-show-recuperacao-esgotada.ts`.
   */
  abrirAvisoRecuperacaoEsgotada?(item: AvisoRecuperacaoEsgotada): Promise<void>;
  /**
   * Nó `move_lead`: move o card para outra etapa. Opcional — omitida, o nó
   * AVANÇA sem mover (é o que um teste de motor puro observa); a produção grava
   * pelo `moveLeadHandler` da casa. Portado do projeto original (DeskcommCRM,
   * PR #2181 de @webtecnica).
   */
  moverLeadNoFunil?(item: {
    organization_id: string;
    contact_id: string;
    enrollment_id: string;
    config: Extract<FlowNode, { type: "move_lead" }>["config"];
  }): Promise<void>;
  /** Nó `edit_lead_tag`: põe (a MESMA `add_tag` das automações) ou tira etiqueta. Opcional, idem. */
  editarTagDoLead?(item: {
    organization_id: string;
    contact_id: string;
    enrollment_id: string;
    config: Extract<FlowNode, { type: "edit_lead_tag" }>["config"];
  }): Promise<void>;
  /**
   * Nó `notify_team`: abre um aviso na Central (kind `followup_notify_team`)
   * apontando para a conversa do contato (sem conversa, o contato). Opcional,
   * como as outras ações sem mensagem; nada é enviado ao cliente.
   */
  avisarEquipe?(item: AvisoParaEquipe): Promise<void>;
  persistirRespostaFollowup(input: {
    organization_id: string;
    contact_id: string;
    save_to: ReplySaveTo;
    value: string;
  }): Promise<void>;
}

export interface AvisoParaEquipe {
  organization_id: string;
  contact_id: string;
  conversation_id: string | null;
  enrollment_id: string;
  node_id: string;
  /** O nome que a pessoa deu à caixa no construtor — vai no corpo do aviso. */
  rotulo: string;
  texto: string;
}

export interface TickDeps {
  db: AdminClient;
  clock: () => Date;
  enqueueJob: (job: FollowupJobRequest) => Promise<void>;
}

export interface TickSummary {
  /**
   * Distingue "o claim falhou" de "nada vencido" — os dois produzem
   * `claimed: 0`, e sem esta marca o segundo esconde o primeiro para sempre.
   */
  claim_falhou?: boolean;
  claimed: number;
  advanced: number;
  scheduled: number;
  failed: number;
  dead: number;
}

function errorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  // last_error nunca carrega PII — mensagens são strings de código controladas
  // pelo próprio engine; o truncamento é só cinto de segurança contra erro
  // inesperado de driver/DB verboso.
  return raw.slice(0, MAX_ERROR_LEN);
}

function eventTypeFor(result: NodeResult): string {
  switch (result.kind) {
    case "advance":
      // O trigger desistiu de esperar o plano de tempo. Evento PRÓPRIO porque a
      // consequência é visível pro operador (as esperas do fluxo saem no máximo);
      // enterrá-lo como mais um `node_advanced` esconderia o motivo.
      if (result.reason === "plan_timeout") return "timing_plan_desistido";
      // A mensagem não saiu porque a espera ancorada antes dela já tinha vencido.
      if (result.reason === "acao_vencida") return "action_skipped_overdue";
      // Esperar resposta / etiqueta / aviso de uma mensagem que não saiu: pulado junto.
      return result.reason === "pulado_com_a_acao" ? "node_skipped_overdue" : "node_advanced";
    case "wait":
      return "wait_started";
    case "enqueue_turn":
      return result.purpose === "classify" ? "classify_enqueued" : "turn_enqueued";
    case "recheck":
      return "action_recheck";
    case "complete":
      return "flow_completed";
    // `dead`/`fail` never reach the event-insert (handled at the top of applyResult) — cases
    // present only for switch exhaustiveness, mirroring how `fail` is already listed here.
    case "dead":
      return "flow_dead";
    case "fail":
      return "node_failed";
  }
}

function eventPayload(result: NodeResult): Record<string, unknown> {
  switch (result.kind) {
    case "advance":
      return {
        next_node_id: result.next_node_id,
        ...(result.reason !== undefined ? { reason: result.reason } : {}),
        ...(result.vencido !== undefined ? result.vencido : {}),
        ...(result.repeat !== undefined
          ? { repeat_index: result.repeat.index, repeat_total: result.repeat.total }
          : {}),
        ...(result.class !== undefined ? { class: result.class } : {}),
      };
    case "wait":
      return {
        next_eval_at: result.next_eval_at.toISOString(),
        ...(result.wake_status !== undefined ? { wake_status: result.wake_status } : {}),
      };
    case "recheck":
      return { next_eval_at: result.next_eval_at.toISOString() };
    case "enqueue_turn":
      return { purpose: result.purpose, wake_status: result.wake_status };
    case "complete":
      return { outcome: result.outcome, cancel_reason: result.cancel_reason ?? null };
    case "dead":
      return { reason: result.reason };
    case "fail":
      return { error: result.error };
  }
}

/**
 * Campos extras do payload do job por tipo de nó (Task 5.1) — o turno do
 * agent-engine precisa da orientação do PRÓPRIO nó pinado (prompt_hint da
 * action, classes/hint do ai_classify, guidance do wait smart) pra saber o que
 * fazer; sem isso o job só teria os 3 campos genéricos (enrollment/node/purpose).
 */
function interpolarVolta(texto: string, events: EnrollmentEventRef[]): string {
  const volta = latestRepeatIndex(events);
  if (!volta) return texto;
  return texto.replaceAll("{{volta}}", String(volta.index)).replaceAll("{{voltas}}", String(volta.total));
}

export function turnPayloadExtras(
  node: FlowNode,
  smartWaits: EsperaAdaptativa[],
  events: EnrollmentEventRef[] = [],
  contactId?: string,
): Partial<FollowupJobRequest["payload"]> {
  if (node.type === "action" && node.config.mode === "ai_message") {
    return {
      prompt_hint: interpolarVolta(node.config.prompt_hint, events),
      ...(node.config.fallback_template_id ? { fallback_template_id: node.config.fallback_template_id } : {}),
    };
  }
  if (node.type === "action" && node.config.mode === "text") {
    const { body, variants } = node.config;
    const modelo = node.config.modelo_fora_da_janela ? { modelo_fora_da_janela: node.config.modelo_fora_da_janela } : {};
    if (!variants?.length || !contactId) return { fixed_body: interpolarVolta(body, events), ...modelo };
    // `body` é a variante 0. Mesma regra de hash da re-entrada, com a chave
    // (contato, nó): o mesmo paciente recebe sempre a mesma redação deste passo.
    const opcoes = [body, ...variants];
    const variante = indiceDaVariante(`${contactId}:${node.id}`, opcoes.length);
    const variantes = opcoes.map((o) => interpolarVolta(o, events));
    return { fixed_body: variantes[variante]!, variante, variantes, ...modelo };
  }
  if (node.type === "action" && node.config.mode === "media") {
    return {
      media_id: node.config.media_id,
      ...(node.config.caption ? { media_caption: interpolarVolta(node.config.caption, events) } : {}),
      ...(node.config.modelo_fora_da_janela ? { modelo_fora_da_janela: node.config.modelo_fora_da_janela } : {}),
    };
  }
  if (node.type === "action" && node.config.mode === "template") {
    const volta = latestRepeatIndex(events);
    return {
      template_id: node.config.template_id,
      ...(volta ? { volta_index: volta.index, volta_total: volta.total } : {}),
    };
  }
  if (node.type === "ai_classify") {
    return { classes: node.config.classes, ...(node.config.hint !== undefined ? { hint: node.config.hint } : {}) };
  }
  if (node.type === "trigger") {
    // As esperas vêm do GRAFO PINADO, não do nó — o trigger não as conhece, e é
    // o grafo que manda (o payload do modelo nunca decide o intervalo).
    return { waits: smartWaits };
  }
  return {};
}

async function markDead(
  db: AdminClient,
  clock: () => Date,
  enrollment: EnrollmentRow,
  reason: string,
  attempts?: number,
): Promise<void> {
  const sanitized = errorMessage(reason);

  // Ordem deliberada: inbox ANTES do status='dead'. Se cair no meio (crash /
  // DB soluço entre as duas escritas), o enrollment continua com status
  // active/waiting_reply — ainda claimable — então um tick futuro re-executa
  // markDead do zero. Pior caso é um item de inbox duplicado (visível, o
  // usuário só vê o aviso 2x); a ordem inversa arriscaria o pior caso real:
  // status='dead' gravado e o aviso NUNCA sair — enrollment morto em
  // silêncio. Duplicata visível > perda silenciosa.
  const flowName = (await db.loadFlowPointerName(enrollment.organization_id, enrollment.pointer_id)) ?? enrollment.pointer_id;
  await db.insertDeadInboxItem({
    organization_id: enrollment.organization_id,
    title: "Um fluxo de follow-up parou de tentar",
    body: `O fluxo "${flowName}" (enrollment ${enrollment.id}) foi marcado como "dead": ${sanitized}`,
    ref_id: enrollment.id,
  });

  await db.updateEnrollment(enrollment.id, enrollment.organization_id, {
    ...(attempts !== undefined ? { attempts } : {}),
    status: "dead",
    cancel_reason: sanitized,
    last_error: sanitized,
    next_eval_at: null,
    claimed_until: null,
    completed_at: clock().toISOString(),
    updated_at: clock().toISOString(),
  });
}

async function applyHandlerFailure(
  deps: Pick<TickDeps, "db" | "clock">,
  enrollment: EnrollmentRow,
  rawError: string,
  summary: TickSummary,
): Promise<void> {
  const { db, clock } = deps;
  summary.failed++;

  const attempts = enrollment.attempts + 1;
  if (attempts > enrollment.max_attempts) {
    await markDead(db, clock, enrollment, rawError, attempts);
    summary.dead++;
    return;
  }

  const backoffMs = BACKOFF_MS[Math.min(attempts - 1, BACKOFF_MS.length - 1)]!;
  await db.updateEnrollment(enrollment.id, enrollment.organization_id, {
    attempts,
    last_error: errorMessage(rawError),
    next_eval_at: new Date(clock().getTime() + backoffMs).toISOString(),
    claimed_until: null,
    updated_at: clock().toISOString(),
  });
}

function tallyOutcome(result: NodeResult, summary: TickSummary): void {
  if (result.kind === "advance" || result.kind === "complete") {
    summary.advanced++;
  } else if (result.kind === "wait" || result.kind === "enqueue_turn" || result.kind === "recheck") {
    summary.scheduled++;
  }
}

async function applyResult(
  deps: TickDeps,
  enrollment: EnrollmentRow,
  node: FlowNode,
  result: NodeResult,
  summary: TickSummary,
  smartWaits: EsperaAdaptativa[] = [],
  events: EnrollmentEventRef[] = [],
  respostaParaGravar: string | null = null,
  /** Passo com "Enviar pelo número": a fronteira da conversa NESSE número vai no job. */
  fronteiraDoEnvio: ServiceBoundary | null = null,
): Promise<void> {
  const { db, clock, enqueueJob } = deps;
  await db.assertServiceBoundary?.(enrollment);

  if (result.kind === "fail") {
    await applyHandlerFailure(deps, enrollment, result.error, summary);
    return;
  }

  if (result.kind === "dead") {
    // Action dead-man: turn never completed after MAX_ACTION_RECHECKS. Reuse the shared
    // markDead path (status='dead' + agent_inbox_items kind 'followup_dead') — same as
    // max_steps/exhausted-backoff — so the operator sees exactly one dead-letter notice.
    await markDead(db, clock, enrollment, result.reason);
    summary.dead++;
    return;
  }

  const idemKey = `${node.id}:${enrollment.steps_taken}`;
  const wantedType = eventTypeFor(result);
  const { inserted } = await db.insertEnrollmentEvent({
    organization_id: enrollment.organization_id,
    enrollment_id: enrollment.id,
    node_id: node.id,
    event_type: wantedType,
    // O passo de mídia não pede nada ao agente: o `mode` deixa a linha do dossiê dizer isso.
    payload: {
      ...eventPayload(result),
      ...(result.kind === "enqueue_turn" && node.type === "action" && node.config.mode === "media" ? { mode: "media" } : {}),
      // O histórico legível diz "avisou a equipe" em vez de "seguiu em frente".
      ...(result.kind === "advance" && node.type === "notify_team" && result.reason !== "pulado_com_a_acao" ? { aviso_equipe: true } : {}),
    },
    idempotency_key: idemKey,
  });
  const isReplay = !inserted;

  // Corrida clássica: completeTurn grava `action_sent` com a chave N:steps e
  // avança; um tick/inbound paralelo tenta `action_recheck` com a MESMA chave,
  // perde o insert (replay) e AINDA assim reescrevia current_node_id pro action.
  // Se o evento que já existe é de OUTRO tipo, não aplicar o patch deste result.
  if (isReplay) {
    const frescos = await db.loadEnrollmentEvents(enrollment.id);
    const prior = frescos.find((e) => e.idempotency_key === idemKey);
    if (prior?.event_type && prior.event_type !== wantedType) {
      // Evento do passo gravado; o update da inscrição pode ter se perdido.
      // `wait_started` é o irmão do `action_sent`: o insert ocupa `${nó}:${passo}`
      // e o tick seguinte (resposta do lead) tenta `node_advanced` com a MESMA
      // chave. Sem este resgate o match_reply fica preso para sempre — a
      // mensagem de resposta nunca é enfileirada.
      if (
        result.kind === "advance" &&
        (prior.event_type === "action_sent" ||
          prior.event_type === "action_pulado" ||
          prior.event_type === "wait_started")
      ) {
        await db.updateEnrollment(enrollment.id, enrollment.organization_id, {
          current_node_id: result.next_node_id,
          status: "active",
          next_eval_at: result.next_eval_at.toISOString(),
          steps_taken: enrollment.steps_taken + 1,
          claimed_until: null,
          updated_at: clock().toISOString(),
        });
        tallyOutcome(result, summary);
      }
      return;
    }
  }

  // Ações sem mensagem: a escrita nasce DEPOIS do evento do passo, porque o
  // `idempotency_key` (`${nó}:${passo}`) é a trava — replay do tick não move o
  // card nem mexe na etiqueta duas vezes. Falha de gravação não reverte o
  // avanço: o warn é o que o suporte lê.
  //
  // `notify_team` usa a MESMA trava: um replay ou reprocessamento do passo não
  // abre o aviso de novo. A chave é por passo, então um `repeat` que volta à
  // caixa avisa a cada volta — é uma passagem nova, não um replay.
  // ponytail: evento gravado e queda antes do insert = aviso perdido (o warn
  // fica); fechar esse buraco pede índice único por (inscrição, nó, passo).
  if (
    result.kind === "advance" &&
    !isReplay &&
    result.reason !== "pulado_com_a_acao" &&
    (node.type === "move_lead" || node.type === "edit_lead_tag" || node.type === "notify_team")
  ) {
    try {
      const item = {
        organization_id: enrollment.organization_id,
        contact_id: enrollment.contact_id,
        enrollment_id: enrollment.id,
      };
      if (node.type === "move_lead") await db.moverLeadNoFunil?.({ ...item, config: node.config });
      else if (node.type === "edit_lead_tag") await db.editarTagDoLead?.({ ...item, config: node.config });
      else
        await db.avisarEquipe?.({
          ...item,
          conversation_id: enrollment.conversation_id,
          node_id: node.id,
          rotulo: node.label,
          texto: node.config.texto,
        });
    } catch (err) {
      logger.warn(`followup_${node.type}_failed`, {
        organization_id: enrollment.organization_id,
        enrollment_id: enrollment.id,
        node_id: node.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const patch: EnrollmentPatch = {
    steps_taken: enrollment.steps_taken + 1,
    claimed_until: null,
    updated_at: clock().toISOString(),
  };

  switch (result.kind) {
    case "advance":
      patch.current_node_id = result.next_node_id;
      patch.status = "active";
      patch.next_eval_at = result.next_eval_at.toISOString();
      break;
    case "wait":
      patch.current_node_id = enrollment.current_node_id;
      patch.status = result.wake_status ?? "active";
      patch.next_eval_at = result.next_eval_at.toISOString();
      break;
    case "recheck":
      // recheck = action turn in flight: stay on the node, stay active, look again after the
      // recheck delay. No enqueueJob (the whole point) — the in-flight turn owns the send.
      patch.current_node_id = enrollment.current_node_id;
      patch.status = "active";
      patch.next_eval_at = result.next_eval_at.toISOString();
      break;
    case "enqueue_turn": {
      patch.current_node_id = enrollment.current_node_id;
      patch.status = result.wake_status;
      // node.type narrado (union discriminada de FlowNode) — sem cast: dentro
      // do `if`, node.config já é o config do ai_classify de verdade.
      const graceMs =
        node.type === "ai_classify" || node.type === "match_reply"
          ? node.config.grace_timeout_ms
          : ACTION_RECHECK_MS;
      patch.next_eval_at = new Date(clock().getTime() + graceMs).toISOString();
      if (!isReplay) {
        await db.assertServiceBoundary?.(enrollment);
        await enqueueJob({
          organization_id: enrollment.organization_id,
          contact_id: enrollment.contact_id,
          payload: {
            service_boundary: fronteiraDoEnvio ?? enrollment.service_boundary ?? null,
            followup_enrollment_id: enrollment.id,
            node_id: node.id,
            source_step_key: idemKey,
            purpose: result.purpose,
            ...turnPayloadExtras(node, smartWaits, events, enrollment.contact_id),
            ...(result.fixed_body ? { fixed_body: result.fixed_body } : {}),
          },
        });
      }
      break;
    }
    case "complete":
      patch.current_node_id = enrollment.current_node_id;
      patch.status = "completed";
      patch.next_eval_at = null;
      patch.completed_at = clock().toISOString();
      patch.outcome = result.outcome;
      if (result.cancel_reason) patch.cancel_reason = result.cancel_reason;
      break;
  }

  // Aviso ANTES do `status='completed'`, mesma ordem (e mesma razão) de
  // `markDead`: se cair entre as duas escritas, o enrollment continua
  // claimable e um tick futuro re-executa `complete` → re-tenta o aviso (o
  // índice único da 0224 torna a repetição um no-op). A ordem inversa
  // arriscaria o aviso NUNCA sair.
  const avisoEsgotada = avisoDeRecuperacaoEsgotada(enrollment, result, isReplay);
  if (avisoEsgotada) {
    await db.abrirAvisoRecuperacaoEsgotada?.(avisoEsgotada);
  }

  await db.updateEnrollment(enrollment.id, enrollment.organization_id, patch);

  if (
    result.kind === "advance" &&
    !isReplay &&
    result.reason !== "pulado_com_a_acao" &&
    respostaParaGravar &&
    node.type === "match_reply" &&
    node.config.save_to &&
    (node.config.if_exists ?? "overwrite") !== "skip" &&
    !((node.config.if_exists ?? "overwrite") === "confirm" && ehConfirmacao(respostaParaGravar))
  ) {
    try {
      await db.assertServiceBoundary?.(enrollment);
      await db.persistirRespostaFollowup({
        organization_id: enrollment.organization_id,
        contact_id: enrollment.contact_id,
        save_to: interpolarDestino(node.config.save_to, events),
        value: respostaParaGravar,
      });
    } catch (err) {
      logger.warn("followup: gravar resposta falhou; o fluxo já avançou", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (!isReplay) tallyOutcome(result, summary);
}

/**
 * Resposta do WhatsApp neste request — não espera claim/cron.
 * `inboundBody` é o texto desta mensagem (substitui nome já gravado na captação).
 */
export async function aplicarRespostaInbound(
  deps: TickDeps,
  enrollment: EnrollmentRow,
  inboundBody: string,
): Promise<void> {
  const summary: TickSummary = { claimed: 0, advanced: 0, scheduled: 0, failed: 0, dead: 0 };
  await processEnrollment(deps, enrollment, summary, inboundBody);
}

/** Um passo do grafo sem claim global — captação arranca o fluxo novo sem
 *  tratar `waiting_reply` de outro lead como timeout. */
export async function avancarEnrollmentAtivo(
  deps: TickDeps,
  enrollment: EnrollmentRow,
): Promise<void> {
  const summary: TickSummary = { claimed: 0, advanced: 0, scheduled: 0, failed: 0, dead: 0 };
  await processEnrollment(deps, enrollment, summary);
}

async function processEnrollment(
  deps: TickDeps,
  enrollment: EnrollmentRow,
  summary: TickSummary,
  inboundBodyOverride?: string,
): Promise<void> {
  const { db, clock } = deps;
  try {
    await db.assertServiceBoundary?.(enrollment);
    try {
      await db.assertAgenda?.(enrollment);
    } catch (agendaErr) {
      // #3813 (portado do original) — escolha do FLUXO em `nao_enviar`: a agenda
      // não segura o PASSO. Quem pula é o ENVIO, que registra `skipped` com o
      // motivo lá na frente. Reagendar aqui (como o `adiar` faz) mandaria a
      // mensagem depois do compromisso, o oposto da escolha. A guarda de moeda
      // continua valendo: só o pulo por compromisso chega como AgendaPuladoError.
      if (!(agendaErr instanceof AgendaPuladoError)) throw agendaErr;
    }
  }
  catch (error) {
    if(error instanceof AgendaDeferredError){
      if(error.protection.motivo === "leitura_indisponivel") throw error;
      await db.updateEnrollment(enrollment.id,enrollment.organization_id,{next_eval_at:error.protection.reavaliar_em,claimed_until:null,last_error:error.message});
      return;
    }
    if (!(error instanceof StaleServiceBoundaryError)) throw error;
    await db.updateEnrollment(enrollment.id, enrollment.organization_id, { status: "cancelled", cancel_reason: "Atendimento encerrado ou substituído", claimed_until: null, completed_at: clock().toISOString() });
    return;
  }

  // O RETORNO FALA PRIMEIRO (porte de b94446a5c + #2929). Com um retorno
  // agendado, ou que acabou de sair, o fluxo de silêncio não insiste por cima:
  // fica segurado até um dia depois dele. Resposta do cliente passa: quem reage
  // ao que ele disse não é insistência.
  if (inboundBodyOverride === undefined) {
    const seguraAte = await db.retornoQueSeguraOFluxo?.(enrollment);
    if (seguraAte) {
      await db.insertEnrollmentEvent({
        organization_id: enrollment.organization_id,
        enrollment_id: enrollment.id,
        node_id: enrollment.current_node_id,
        event_type: "held_by_return",
        payload: { next_eval_at: seguraAte },
        idempotency_key: `${enrollment.current_node_id}:${enrollment.steps_taken}:retorno:${seguraAte}`,
      });
      await db.updateEnrollment(enrollment.id, enrollment.organization_id, { next_eval_at: seguraAte, claimed_until: null });
      return;
    }
  }

  if (enrollment.steps_taken > MAX_STEPS) {
    await markDead(db, clock, enrollment, "max_steps");
    summary.dead++;
    return;
  }

  const graph = await db.loadFlowGraph(enrollment.organization_id, enrollment.version_id);
  if (!graph) throw new Error("flow_version_not_found");

  const node = graph.nodes.find((n) => n.id === enrollment.current_node_id);
  if (!node) throw new Error("node_not_found");
  if (inboundBodyOverride !== undefined && node.type !== "match_reply" && node.type !== "wait") {
    return;
  }

  const leadRow = await db.loadLeadFacts(enrollment.organization_id, enrollment.contact_id);
  const lead: LeadFacts = {
    lead_stage: leadRow.lead_stage,
    tags: leadRow.tags,
    steps_taken: enrollment.steps_taken,
    // Preenchido abaixo, depois que os eventos forem lidos (condition).
    last_outcome: null,
    contact_name: leadRow.contact_name ?? null,
    custom_fields: leadRow.custom_fields,
  };

  let waitElapsed: boolean | undefined;
  let wokeEarly: boolean | undefined;
  let actionEnqueued: boolean | undefined;
  let actionRecheckCount: number | undefined;
  let actionCompleted: boolean | undefined;
  let planEnqueued: boolean | undefined;
  let planRecheckCount: number | undefined;
  let repeatTaken: number | undefined;
  let repeatTotal: number | null | undefined;
  let matchReplyOcupado = false;
  let respondeuSemTexto = false;
  let prazoDaEspera: Date | undefined;
  let events: EnrollmentEventRef[] = [];

  const smartWaits = node.type === "trigger" ? coletarEsperasAdaptativas(graph.nodes) : [];
  const vaiPlanejar = smartWaits.length > 0 && (enrollment.timing_plan ?? null) === null;
  const precisaEventos =
    vaiPlanejar ||
    node.type === "wait" ||
    node.type === "ai_classify" ||
    node.type === "match_reply" ||
    node.type === "action" ||
    node.type === "repeat" ||
    // A cadeia de pulo da ação vencida (`cadeiaDaAcaoVencida`) também passa por eles.
    node.type === "edit_lead_tag" ||
    node.type === "notify_team" ||
    // `condition` lê eventos por causa de `last_outcome`: o desfecho do passo
    // anterior mora no evento `ai_classified`, não na linha do lead.
    node.type === "condition";

  if (precisaEventos) {
    events = await db.loadEnrollmentEvents(enrollment.id);
  }

  if (node.type === "condition") {
    lead.last_outcome = ultimoDesfechoDe(events);
    if (node.config.checks.some((c) => c.field === "future_appointments")) {
      lead.future_appointments = db.countFutureAppointments
        ? await db.countFutureAppointments(enrollment.organization_id, enrollment.contact_id)
        : null;
    }
  }

  if (vaiPlanejar) {
    planEnqueued = resolveWaitPhase(events, node.id, enrollment.steps_taken);
    planRecheckCount = events.filter((e) => e.node_id === node.id).length;
  }

  if (node.type === "wait" || node.type === "ai_classify" || node.type === "match_reply" || node.type === "action") {
    waitElapsed = resolveWaitPhase(events, node.id, enrollment.steps_taken);
    // match_reply de captação: a confirmação já enfileirou um evento neste nó.
    // O claim seguinte às vezes chega com steps_taken desalinhado da chave
    // `${node}:${steps-1}` — sem o sufixo de ocupação o motor não lê o SIM.
    // Occupancy NÃO implica timeout: wait_started recém-gravado no mesmo
    // request (ALWAYS → menu → espera de novo) faria no_reply/ALWAYS em
    // cadeia e dispararia o fluxo inteiro de uma vez.
    if (node.type === "match_reply") {
      matchReplyOcupado = occupancyEventCount(events, node.id) > 0;
    }
    if (node.type === "ai_classify" || node.type === "match_reply" || node.type === "wait") {
      const wakeKey = `${node.id}:${enrollment.steps_taken}:wake`;
      wokeEarly = events.some((e) => e.node_id === node.id && e.idempotency_key === wakeKey);
    }
    if (node.type === "action") {
      // Turno descartado durante a pausa: a estadia RETOMA com um turno novo.
      actionEnqueued = waitElapsed && !turnoDaAcaoDescartado(events, node.id);
      // Ociosidade DESDE a última prova de vida: um adiamento de janela não
      // gasta o orçamento do dead-man (ver `rechecksOciososDaAcao`).
      actionRecheckCount = rechecksOciososDaAcao(events, node.id);
      actionCompleted = actionTurnCompleted(events, node.id);
    }
  }
  const textoInbound = inboundBodyOverride?.trim() ?? "";
  if (textoInbound && (node.type === "match_reply" || node.type === "wait")) {
    wokeEarly = true;
  }

  if (node.type === "repeat") {
    repeatTaken = repeatTakenFromEvents(events, node.id);
    repeatTotal = repeatTotalFromEvents(events, node.id);
  }

  let lastInboundBody: string | undefined;
  if (textoInbound && node.type === "match_reply") {
    lastInboundBody = textoInbound;
  } else if (
    (node.type === "match_reply" && (wokeEarly || waitElapsed || matchReplyOcupado)) ||
    (node.type === "repeat" && repeatTotal == null)
  ) {
    // Sempre no contato inteiro: a captação e o WhatsApp podem ser conversas
    // diferentes, e filtrar pela conversation_id do enrollment esconde o SIM.
    const piso =
      node.type === "match_reply"
        ? pisoDoInboundDaEspera(node, events, enrollment.updated_at)
        : enrollment.updated_at;
    const corpo = await db.loadLastInboundBody(
      enrollment.organization_id,
      enrollment.contact_id,
      null,
      piso,
    );
    lastInboundBody = corpo ?? "";
    if (node.type === "match_reply") {
      respondeuSemTexto = corpo !== null && !corpo.trim();
      const prazo = Date.parse(piso) + node.config.grace_timeout_ms;
      if (Number.isFinite(prazo)) prazoDaEspera = new Date(prazo);
      if (lastInboundBody.trim() || respondeuSemTexto) wokeEarly = true;
    }
  }

  const nextAlways = selectEdge(graph.edges, node.id, { type: "always" });
  const proximo = nextAlways ? (graph.nodes.find((n) => n.id === nextAlways.target) ?? null) : null;

  const appointmentAnchorAt = node.type === "wait" && node.config.mode === "fixed" && node.config.anchor
    ? enrollment.appointment_id && db.loadAppointmentAnchor
      ? await db.loadAppointmentAnchor(enrollment.organization_id, enrollment.appointment_id, enrollment.contact_id, node.config.anchor)
      : null
    : undefined;
  const appointmentTimezone = node.type === "wait" && node.config.mode === "fixed" && node.config.anchor === "appointment_day"
    ? fusoUtilizavel(await db.loadOrgTimezone?.(enrollment.organization_id))
    : undefined;

  const result = processNode({
    node,
    edges: graph.edges,
    enrollment,
    lead,
    clock,
    waitElapsed,
    appointmentAnchorAt,
    appointmentTimezone,
    wokeEarly,
    lastInboundBody,
    respondeuSemTexto,
    prazoDaEspera,
    actionEnqueued,
    actionRecheckCount,
    actionCompleted,
    smartWaits,
    planEnqueued,
    planRecheckCount,
    repeatTaken,
    repeatTotal,
    proximo,
    acaoVencida:
      node.type === "action"
        ? prazoVencidoDaUltimaEspera(events, new Set(graph.nodes.filter((n) => n.type === "wait").map((n) => n.id)))
        : undefined,
    puladoComAAcao: cadeiaDaAcaoVencida(events, node.id),
  });

  // "Enviar pelo número": decidido ANTES do evento do passo — segurar pelo teto
  // depois do `turn_enqueued` faria o motor ler o turno como em voo.
  let fronteiraDoEnvio: ServiceBoundary | null = null;
  if (result.kind === "enqueue_turn" && node.type === "action" && node.config.channel_session_id) {
    const envio: EnvioPeloNumero = db.conversaNoNumeroDoPasso
      ? await db.conversaNoNumeroDoPasso({
          organization_id: enrollment.organization_id,
          contact_id: enrollment.contact_id,
          channel_session_id: node.config.channel_session_id,
          agora: clock(),
        })
      : { kind: "recusado", message: "o envio por outro número não está disponível aqui." };
    if (envio.kind === "recusado") {
      await markDead(db, clock, enrollment, `passo "${node.label}" não saiu: ${envio.message}`);
      summary.dead++;
      return;
    }
    if (envio.kind === "teto") {
      const ate = envio.ate.toISOString();
      logger.info("[followup] passo segurado pelo teto de primeiros contatos do número", {
        organization_id: enrollment.organization_id,
        enrollment_id: enrollment.id,
        node_id: node.id,
        channel_session_id: node.config.channel_session_id,
        usados: envio.usados,
        teto: envio.teto,
        ate,
      });
      await db.insertEnrollmentEvent({
        organization_id: enrollment.organization_id,
        enrollment_id: enrollment.id,
        node_id: node.id,
        event_type: EVENTO_TETO_DE_PRIMEIRO_CONTATO,
        payload: { next_eval_at: ate, usados: envio.usados, teto: envio.teto },
        idempotency_key: `${node.id}:${enrollment.steps_taken}:teto:${ate}`,
      });
      await db.updateEnrollment(enrollment.id, enrollment.organization_id, { next_eval_at: ate, claimed_until: null });
      return;
    }
    fronteiraDoEnvio = envio.boundary;
  }

  await applyResult(
    deps,
    enrollment,
    node,
    result,
    summary,
    smartWaits,
    events,
    node.type === "match_reply" && wokeEarly ? (lastInboundBody ?? "").trim() || null : null,
    fronteiraDoEnvio,
  );
}

export async function runFollowupTick(deps: TickDeps, opts?: { limit?: number }): Promise<TickSummary> {
  const summary: TickSummary = { claimed: 0, advanced: 0, scheduled: 0, failed: 0, dead: 0 };

  let claimed: EnrollmentRow[];
  try {
    claimed = await deps.db.claimDueEnrollments(opts?.limit ?? DEFAULT_CLAIM_LIMIT, CLAIM_LEASE_SECONDS);
  } catch (err) {
    // Claim falhando é infra (DB fora do ar) — o tick seguinte tenta de novo, e
    // NUNCA lança: derrubar o worker por isso pararia todos os follow-ups.
    //
    // Mas silenciar é o defeito: `claimed: 0` aqui é indistinguível de "nada
    // vencido", que é o estado normal. Se o claim falhar SEMPRE, o follow-up
    // morre inteiro e o sintoma é a ausência de sintoma — ninguém descobre.
    // A doutrina já tem a regra escrita para o audit (`CLAUDE.md`: falha de
    // write gera alerta, não bloqueia); aqui ela vale igual.
    logger.error("followup: claim falhou — tick sem enrollments, NAO e 'nada vencido'", {
      erro: err instanceof Error ? err.message : String(err),
    });
    summary.claim_falhou = true;
    return summary;
  }
  summary.claimed = claimed.length;

  for (const enrollment of claimed) {
    try {
      await processEnrollment(deps, enrollment, summary);
    } catch (err) {
      try {
        // Nunca deixa uma falha de UM enrollment derrubar o tick inteiro.
        await applyHandlerFailure(deps, enrollment, errorMessage(err), summary);
      } catch {
        // Até a escrita de falha falhou (DB fora do ar no meio do tick) — o
        // enrollment fica com o claim até o lease expirar e um tick futuro
        // tenta de novo; nunca deixa isso derrubar os OUTROS enrollments do lote.
      }
    }
  }

  return summary;
}

/** Production adapter: `AdminClient` backed by the real Supabase service-role client. */
export function createSupabaseAdminClient(admin: SupabaseClient): AdminClient {
  const revisions=new Map<string,number>();
  return {
    async assertServiceBoundary(enrollment) { if(!revisions.has(enrollment.id) && enrollment.revision!==undefined) revisions.set(enrollment.id,enrollment.revision); await assertServiceBoundarySupabase(admin, enrollment.service_boundary ?? null); },
    async retornoQueSeguraOFluxo(enrollment) {
      // O gatilho vem ANTES do retorno: a folga depois do retorno é a do fluxo
      // (`folgaDepoisDoRetorno`, PR #3808 do original), e a janela do retorno
      // recém-saído depende dela.
      const { data, error } = await admin
        .from("followup_flow_pointers")
        .select("trigger_config")
        .eq("organization_id", enrollment.organization_id)
        .eq("id", enrollment.pointer_id)
        .maybeSingle();
      if (error) throw new Error(`pointer_query_failed: ${error.message}`);
      const gatilho = triggerConfigSchema.safeParse((data as { trigger_config?: unknown } | null)?.trigger_config);
      if (!gatilho.success || gatilho.data.kind !== "silence") return null;
      const minutos = gatilho.data.params.threshold_minutes;
      const quando = await quandoDoRetornoQueSegura(
        admin,
        enrollment.organization_id,
        enrollment.contact_id,
        folgaDepoisDoRetorno(minutos),
      );
      return quando === null ? null : reavaliarDepoisDoRetorno(quando, minutos);
    },
    async assertAgenda(enrollment){
      // #3813 — a escolha do fluxo vale também no tick: sem ela o motor usava o
      // padrão (`adiar`) e segurava todo passo de quem tem horário marcado.
      const escolha = await escolhaDoFluxo(admin, enrollment.organization_id, enrollment.id);
      await assertAgendaEffectSupabase(admin,{organizationId:enrollment.organization_id,contactId:enrollment.contact_id,enrollmentId:enrollment.id,nodeId:enrollment.current_node_id,escolhaNoEnvio:escolha});
    },
    async claimDueEnrollments(limit, leaseSeconds) {
      const { data, error } = await admin.rpc("fn_claim_due_followup_enrollments", {
        p_limit: limit,
        p_lease_seconds: leaseSeconds,
      });
      if (error) throw new Error(error.message);
      for(const row of data??[]) revisions.set(row.id,Number(row.revision));
      return (data ?? []) as EnrollmentRow[];
    },
    async loadFlowGraph(orgId, versionId) {
      const { data, error } = await admin
        .from("followup_flow_versions")
        .select("graph")
        .eq("organization_id", orgId)
        .eq("id", versionId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return flowGraphSchema.parse(data.graph);
    },
    async countFutureAppointments(orgId, contactId) {
      const { count, error } = await admin.from("calendar_appointments")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .eq("contact_id", contactId)
        .in("status", ["pending", "confirmed"])
        .gt("starts_at", new Date().toISOString())
        .is("excluded_at", null);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async loadAppointmentAnchor(orgId, appointmentId, contactId, anchor) {
      const coluna = COLUNA_DA_ANCORA[anchor];
      const { data, error } = await admin.from("calendar_appointments")
        .select(coluna)
        .eq("organization_id", orgId)
        .eq("id", appointmentId)
        .eq("contact_id", contactId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const valor = (data as Record<string, unknown> | null)?.[coluna];
      return typeof valor === "string" ? valor : null;
    },
    async loadOrgTimezone(orgId) {
      const { data, error } = await admin.from("organizations").select("timezone").eq("id", orgId).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as { timezone: string | null } | null)?.timezone ?? null;
    },
    async conversaNoNumeroDoPasso(input) {
      const { data, error } = await admin.from("organizations").select("timezone").eq("id", input.organization_id).maybeSingle();
      if (error) throw new Error(error.message);
      return conversaNoNumeroDoPasso(bancoDoNumeroSupabase(admin), {
        org: input.organization_id,
        contactId: input.contact_id,
        channelSessionId: input.channel_session_id,
        agora: input.agora,
        fuso: fusoUtilizavel((data as { timezone: string | null } | null)?.timezone),
        teto: tetoDePrimeirosContatos(),
      });
    },
    async loadLeadFacts(orgId, contactId) {
      const [{ data: lead, error: leadErr }, { data: contact, error: contactErr }] = await Promise.all([
        admin
          .from("crm_leads")
          .select("stage_id, tags, custom_fields")
          .eq("organization_id", orgId)
          .eq("contact_id", contactId)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin.from("contacts").select("name").eq("organization_id", orgId).eq("id", contactId).maybeSingle(),
      ]);
      if (leadErr) throw new Error(leadErr.message);
      if (contactErr) throw new Error(contactErr.message);
      const custom =
        lead?.custom_fields && typeof lead.custom_fields === "object" && !Array.isArray(lead.custom_fields)
          ? (lead.custom_fields as Record<string, unknown>)
          : {};
      return {
        lead_stage: lead?.stage_id ?? null,
        tags: lead?.tags ?? [],
        contact_name: contact?.name ?? null,
        custom_fields: custom,
      };
    },
    async loadLastInboundBody(orgId, contactId, conversationId, naoAntesDe) {
      const ids = await idsDoContatoEGemeos(admin, orgId, contactId);
      let q = admin
        .from("messages")
        .select("body")
        .eq("organization_id", orgId)
        .in("contact_id", ids)
        .eq("direction", "inbound");
      if (conversationId) q = q.eq("conversation_id", conversationId);
      if (naoAntesDe) q = q.gte("sent_at", naoAntesDe);
      const { data, error } = await q.order("sent_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return typeof data.body === "string" ? data.body : "";
    },
    async loadEnrollmentEvents(enrollmentId) {
      const { data, error } = await admin
        .from("followup_enrollment_events")
        .select("node_id, idempotency_key, event_type, payload")
        .eq("enrollment_id", enrollmentId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        node_id: row.node_id,
        idempotency_key: row.idempotency_key,
        event_type: row.event_type,
        payload:
          row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
            ? (row.payload as Record<string, unknown>)
            : null,
      }));
    },
    async insertEnrollmentEvent(event) {
      const { error } = await admin.from("followup_enrollment_events").insert(event);
      if (error) {
        if (error.code === "23505") return { inserted: false };
        throw new Error(error.message);
      }
      return { inserted: true };
    },
    async applyEnrollmentStep(id,orgId,patch,event){
      const revision=revisions.get(id);if(revision===undefined) throw new StaleServiceBoundaryError();
      const {data,error}=await admin.rpc("fn_followup_apply_step",{p_org:orgId,p_id:id,p_revision:revision,p_patch:patch,p_event:event});
      if(error?.code==="23505") return;
      if(isFollowupCasRecusado(error)) throw new StaleServiceBoundaryError();
      if(error) throw error;revisions.set(id,Number(data));
    },
    async updateEnrollment(id, orgId, patch) {
      const revision=revisions.get(id);
      if(revision===undefined) throw new StaleServiceBoundaryError();
      const {data,error}=await admin.rpc("fn_followup_patch",{p_org:orgId,p_id:id,p_revision:revision,p_patch:patch});
      if(isFollowupCasRecusado(error)) throw new StaleServiceBoundaryError();
      if(error) throw new Error(error.message);
      revisions.set(id,Number(data));
    },
    async loadFlowPointerName(orgId, pointerId) {
      const { data, error } = await admin
        .from("followup_flow_pointers")
        .select("name")
        .eq("organization_id", orgId)
        .eq("id", pointerId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data?.name ?? null;
    },
    async insertDeadInboxItem(item) {
      const { error } = await admin.from("agent_inbox_items").insert({
        organization_id: item.organization_id,
        kind: "followup_dead",
        severity: "warn",
        title: item.title,
        body: item.body,
        ref_kind: "followup_enrollment",
        ref_id: item.ref_id,
      });
      if (error) throw new Error(error.message);
    },
    /**
     * Nó `move_lead`: REUSA o escritor de etapa da casa (`moveLeadHandler`, o
     * mesmo do quadro, das automações e da tool MCP) — ele valida etapa da
     * organização, recusa troca de funil e grava atividade + evento. Aqui só se
     * resolve QUAL negócio: o mais recente do contato NO FUNIL da etapa de
     * destino (o de outro funil seria recusado e o card nunca andaria).
     */
    async moverLeadNoFunil(item) {
      const { data: etapa, error: etapaErr } = await admin
        .from("crm_stages")
        .select("pipeline_id")
        .eq("organization_id", item.organization_id)
        .eq("id", item.config.stage_id)
        .maybeSingle();
      if (etapaErr) throw new Error(etapaErr.message);
      if (!etapa) throw new Error("etapa_destino_inexistente");

      const { data: lead, error } = await admin
        .from("crm_leads")
        .select("id")
        .eq("organization_id", item.organization_id)
        .eq("contact_id", item.contact_id)
        .eq("pipeline_id", (etapa as { pipeline_id: string }).pipeline_id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!lead) {
        logger.warn("followup_move_lead_skipped", {
          organization_id: item.organization_id,
          enrollment_id: item.enrollment_id,
          motivo: "sem_negocio_no_funil",
        });
        return;
      }
      const { moveLeadHandler } = await import("@/app/api/v1/leads/_handler");
      const ator = `followup:${item.enrollment_id}`;
      await moveLeadHandler(
        admin,
        { organization_id: item.organization_id, actor: { type: "webhook_source", id: ator }, requestId: ator },
        (lead as { id: string }).id,
        { to_stage_id: item.config.stage_id },
      );
      void audit({
        action: "followup.flow_lead_moved",
        organizationId: item.organization_id,
        resourceType: "crm_lead",
        resourceId: (lead as { id: string }).id,
        requestId: ator,
        metadata: { enrollment_id: item.enrollment_id, to_stage_id: item.config.stage_id },
      });
    },
    /**
     * Nó `edit_lead_tag`. Pôr etiqueta é a MESMA ação `add_tag` do motor de
     * automação (merge idempotente, evento `lead.tag_added` e anti-loop saem de
     * lá). Tirar etiqueta é novo neste fork: lê a linha atual e regrava sem as
     * etiquetas pedidas. O alvo é o negócio mais recente do contato; sem
     * negócio, o contato.
     */
    async editarTagDoLead(item) {
      const tags = item.config.tags.map((t) => t.trim()).filter((t) => t !== "");
      if (tags.length === 0) return;
      const { data: lead, error } = await admin
        .from("crm_leads")
        .select("*")
        .eq("organization_id", item.organization_id)
        .eq("contact_id", item.contact_id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      let alvo: { tabela: "crm_leads" | "contacts"; linha: Record<string, unknown> } | null = lead
        ? { tabela: "crm_leads", linha: lead as Record<string, unknown> }
        : null;
      if (!alvo) {
        const { data: contato, error: contatoErr } = await admin
          .from("contacts")
          .select("*")
          .eq("organization_id", item.organization_id)
          .eq("id", item.contact_id)
          .maybeSingle();
        if (contatoErr) throw new Error(contatoErr.message);
        if (contato) alvo = { tabela: "contacts", linha: contato as Record<string, unknown> };
      }
      if (!alvo) return;
      const alvoId = String(alvo.linha.id);
      const ator = `followup:${item.enrollment_id}`;

      let mudou: string[] = [];
      if (item.config.operacao === "remover") {
        const atuais = Array.isArray(alvo.linha.tags) ? (alvo.linha.tags as string[]) : [];
        mudou = atuais.filter((t) => tags.includes(t));
        if (mudou.length === 0) return;
        // ponytail: ler-e-regravar; uma regra que ponha etiqueta no MESMO
        // instante pode perder a dela. A versão atômica é a do `add_tag` (0386).
        const { error: updErr } = await admin
          .from(alvo.tabela)
          .update({ tags: atuais.filter((t) => !tags.includes(t)), updated_at: new Date().toISOString() })
          .eq("id", alvoId)
          .eq("organization_id", item.organization_id);
        if (updErr) throw new Error(updErr.message);
      } else {
        await import("@/lib/automation/actions/add-tag");
        const { getAction } = await import("@/lib/automation/actions");
        const acao = getAction("add_tag");
        if (!acao) throw new Error("add_tag_nao_registrada");
        const resultado = await acao.execute(
          {
            admin,
            organizationId: item.organization_id,
            ruleId: ator,
            ruleName: "Fluxo de follow-up",
            // Sem evento raiz: a origem fica "indisponível", nunca inventada.
            event: {} as never,
            context: alvo.tabela === "crm_leads" ? { lead: alvo.linha } : { contact: alvo.linha },
            requestId: ator,
          },
          { tags },
        );
        if (resultado.status === "failed") throw new Error(resultado.error ?? "add_tag_failed");
        mudou = ((resultado.detail as { added?: string[] } | undefined)?.added ?? []).map(String);
        if (mudou.length === 0) return;
      }
      void audit({
        action: "followup.flow_tags_changed",
        organizationId: item.organization_id,
        resourceType: alvo.tabela === "crm_leads" ? "crm_lead" : "contact",
        resourceId: alvoId,
        requestId: ator,
        metadata: { enrollment_id: item.enrollment_id, operacao: item.config.operacao ?? "adicionar", tags: mudou },
      });
    },
    async abrirAvisoRecuperacaoEsgotada(item) {
      // ── A GUARDA DE ANONIMIZAÇÃO DESTA PORTA (issue #701) ──
      //
      // Esta é a QUARTA porta para `appointment_recovery_review`, e era a única
      // sem guarda: as outras três moram em SQL — `fn_meet_redact_contact`
      // resolve os avisos abertos, `fn_appointment_recover` recusa contato
      // anonimizado, e há um bloco de cura no histórico — e quem escreve este
      // `kind` pelo TypeScript não as encontra.
      //
      // Sem guarda, a régua de um contato anonimizado chega ao fim e abre um
      // aviso apontando para o compromisso que a anonimização tinha desligado:
      // o aviso ressuscitando o vínculo que a LGPD mandou cortar.
      //
      // A checagem vem ANTES do insert porque o PostgREST não expressa
      // `insert ... select` — é por isso que o adaptador pg de `turn-bridge.ts`
      // guarda dentro da escrita, e este não pode. O que sustenta esta versão é
      // a CASCATA: desde esta issue ela cancela `followup_enrollments` do mesmo
      // contato, então uma régua viva aqui é uma régua que existia ANTES da
      // redação (a corrida de um turno já reivindicado é o que a guarda cobre).
      //
      // Ler em duas consultas simples, e não com `contacts!inner(is_anonymized)`
      // num join embutido, pelo mesmo motivo declarado em `lib/lgpd/cascata.ts`:
      // o join embutido depende do nome da FK e nenhum teste local o exercita.
      const { data: compromisso, error: compromissoErr } = await admin
        .from("calendar_appointments")
        .select("contact_id, status")
        .eq("organization_id", item.organization_id)
        .eq("id", item.appointment_id)
        .maybeSingle();
      if (compromissoErr) throw new Error(compromissoErr.message);
      // "Cliente faltou" só é verdade para falta. Uma régua pós-consulta
      // (presença, 0373) que chega ao fim é o desfecho esperado, não pendência.
      if ((compromisso as { status?: string } | null)?.status !== "no_show") return;

      const contatoId = (compromisso as { contact_id: string | null } | null)?.contact_id ?? null;
      if (contatoId) {
        const { data: contato, error: contatoErr } = await admin
          .from("contacts")
          .select("is_anonymized")
          .eq("organization_id", item.organization_id)
          .eq("id", contatoId)
          .maybeSingle();
        // Leitura que falha não vira aviso: a dúvida não pode ser respondida com
        // uma escrita que ressuscita vínculo cortado.
        if (contatoErr) throw new Error(contatoErr.message);
        if ((contato as { is_anonymized: boolean | null } | null)?.is_anonymized === true) return;
      }

      const { error } = await admin.from("agent_inbox_items").insert({
        organization_id: item.organization_id,
        // Reusa o kind da 0224 (mesma família: "a recuperação desta falta
        // precisa de olhar humano") — evita migration só para um rótulo, e a
        // Central já sabe renderizar `ref_kind='appointment'`.
        kind: "appointment_recovery_review",
        severity: "warn",
        title: "Cliente faltou e não respondeu à recuperação",
        body:
          "As mensagens de reengajamento pós-falta foram enviadas e o cliente não respondeu. " +
          "Decida o próximo passo e mova o card no funil.",
        ref_kind: "appointment",
        ref_id: item.appointment_id,
        appointment_revision: item.appointment_revision,
      });
      // 23505 = já há aviso para esta (compromisso, revisão): o índice único
      // `inbox_appointment_revision_unique` (0224) garante um por revisão,
      // inclusive depois de resolvido. Repetição é no-op, não erro.
      if (error && error.code !== "23505") throw new Error(error.message);
    },
    /**
     * Nó `notify_team`. Mesmo jeito de gravar de `abrirAvisoRecuperacaoEsgotada`:
     * client admin, então `organization_id` explícito em toda leitura e escrita,
     * e contato anonimizado não vira aviso (a cascata de LGPD cancela a régua;
     * esta guarda cobre o passo que já estava em voo). O título é o texto da
     * caixa — escrito por quem monta o fluxo, sem dado do cliente — porque é ele
     * que vai à tela bloqueada do celular (`push-dos-avisos.ts`).
     */
    async avisarEquipe(item) {
      const { data: contato, error: contatoErr } = await admin
        .from("contacts")
        .select("is_anonymized")
        .eq("organization_id", item.organization_id)
        .eq("id", item.contact_id)
        .maybeSingle();
      if (contatoErr) throw new Error(contatoErr.message);
      if (!contato) return;
      if ((contato as { is_anonymized: boolean | null }).is_anonymized === true) return;

      const { error } = await admin.from("agent_inbox_items").insert({
        organization_id: item.organization_id,
        kind: "followup_notify_team",
        severity: "warn",
        title: item.texto.trim().slice(0, TEXTO_DO_AVISO_MAX),
        body: `Passo "${item.rotulo}" de um fluxo de follow-up. Nenhuma mensagem foi enviada ao cliente.`,
        ref_kind: item.conversation_id ? "conversation" : "contact",
        ref_id: item.conversation_id ?? item.contact_id,
      });
      if (error) throw new Error(error.message);
    },
    async persistirRespostaFollowup(input) {
      await persistirRespostaFollowupSupabase(admin, input);
    },
  };
}
