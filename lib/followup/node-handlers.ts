import type { ServiceBoundary } from "@/lib/atendimento/fronteira";
/**
 * Node handlers for the follow-up flow engine (Task 4.1) — PURE, no DB access.
 * `engine.ts` owns the tick/DB orchestration; this file only decides "given
 * this node + these facts, what happens next" so it's testable without Postgres.
 */
import { instanteDe, partesNoFuso } from "@/lib/agenda/fuso";
import { FUSO_PADRAO } from "@/lib/tempo/fusos";

import { NO_REPLY_BRANCH_ID, REPEAT_BODY_BRANCH_ID, REPEAT_DONE_BRANCH_ID, nodeBranches } from "./graph-schema";
import type { AppointmentAnchor, FlowEdge, FlowNode, ReplySaveTo } from "./graph-schema";
import { parseReplyCount } from "./parse-count";
import { clampEspera, esperaAteOHorario, esperaPlanejadaDe, type EsperaAdaptativa } from "./timing-plan";
import { fraseDeConfirmacao } from "./vocabulario";

export type EnrollmentStatus =
  | "active"
  | "waiting_reply"
  | "paused_handoff"
  /**
   * Pausa pedida por uma pessoa (0145, `STATUS_PAUSA_MANUAL` em `intervencao.ts`).
   * Fora de `LIVE_STATUSES`: a mensagem comum não a acorda. O opt-out a alcança
   * (`reactivity.ts`). Faltava neste tipo desde a 0145.
   */
  | "paused_manual"
  | "completed"
  | "cancelled"
  | "dead";

export type EnrollmentOutcome = "converted" | "replied" | "exhausted" | "opted_out" | "handoff";

/**
 * Snapshot of a `followup_enrollments` row — plain data (not tied to any DB
 * client) so both the pg-backed test adapter and a future supabase-js adapter
 * can produce it. Field names mirror the table (migration 0054) 1:1.
 */
export interface EnrollmentRow {
  service_boundary?: ServiceBoundary | null;
  revision?: number;
  appointment_id?: string | null;
  appointment_revision?: number | null;
  id: string;
  organization_id: string;
  pointer_id: string;
  version_id: string;
  contact_id: string;
  conversation_id: string | null;
  current_node_id: string;
  status: EnrollmentStatus;
  next_eval_at: string | null;
  claimed_until: string | null;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  steps_taken: number;
  outcome: EnrollmentOutcome | null;
  cancel_reason: string | null;
  started_at: string;
  completed_at: string | null;
  updated_at: string;
  /**
   * Plano de tempo decidido no acionamento (migration 0144) — `unknown` porque
   * é `jsonb` e um clone pode ter qualquer coisa lá; quem lê é
   * `esperaPlanejadaDe` (timing-plan.ts), que degrada em vez de lançar.
   * Ausente/`null` = enrollment de antes da feature ⇒ comportamento anterior.
   */
  timing_plan?: unknown;
}

/** Minimal typed facts a `condition` node can check — loaded by the engine, never guessed. */
export interface LeadFacts {
  lead_stage: string | null;
  tags: string[];
  steps_taken: number;
  /**
   * Desfecho do passo anterior: a classe que o último `ai_classify` escolheu,
   * lida dos eventos da inscrição (`ultimoDesfechoDe`). `null` quando o fluxo
   * ainda não classificou nada; e `null` NÃO satisfaz `neq` (ver `evaluateCheck`).
   */
  last_outcome: string | null;
  contact_name?: string | null;
  custom_fields?: Record<string, unknown>;
  /** Compromissos futuros (pending/confirmed) do contato; `null` = não lido (condição não satisfeita). */
  future_appointments?: number | null;
}

/** Reference to a `followup_enrollment_events` row — only what `resolveWaitPhase` needs. */
export interface EnrollmentEventRef {
  node_id: string | null;
  idempotency_key: string | null;
  event_type?: string | null;
  payload?: Record<string, unknown> | null;
}

export type NodeResult =
  // `reason` só aparece quando o avanço NÃO é o avanço comum: hoje, o trigger
  // desistindo do plano de tempo (o turno nunca voltou). Vira event_type próprio
  // no engine — seguir sem plano é um fato que o operador precisa poder ler.
  //
  // `class` só aparece quando o avanço É uma classificação decidida pelo motor:
  // o `ai_classify` que sai por "sem resposta" porque a carência venceu. Vai para
  // o payload do evento e é o que `ultimoDesfechoDe` lê.
  //
  // `prazo_vencido` (espera ancorada na consulta que já passou da tolerância) e
  // `acao_vencida` (a mensagem que vinha depois dela, pulada) levam `vencido`:
  // o prazo devido e o atraso, para o histórico dizer por que nada saiu.
  | {
      kind: "advance";
      next_node_id: string;
      next_eval_at: Date;
      reason?: "plan_timeout" | "prazo_vencido" | "acao_vencida" | "pulado_com_a_acao";
      vencido?: PrazoVencido;
      repeat?: { index: number; total: number };
      class?: string;
    }
  // stays on the node. `wake_status` parks `match_reply` in waiting_reply without a job.
  | { kind: "wait"; next_eval_at: Date; wake_status?: "active" | "waiting_reply" }
  | {
      kind: "enqueue_turn";
      purpose: "send_message" | "classify" | "plan_timing";
      wake_status: "active" | "waiting_reply";
      fixed_body?: string;
    }
  // action recheck: the send turn is already in flight; stay put WITHOUT re-enqueuing (anti-dup-send).
  | { kind: "recheck"; next_eval_at: Date }
  // action dead-man: the turn never completed after MAX_ACTION_RECHECKS — give up (engine routes to markDead).
  | { kind: "dead"; reason: string }
  // outcome is nullable for the 'custom' end-node case (cancel_reason carries the note instead).
  | { kind: "complete"; outcome: EnrollmentOutcome | null; cancel_reason?: string }
  | { kind: "fail"; error: string };

/** O prazo devido de uma espera ancorada e quanto ele já tinha passado ao ser avaliado. */
export type PrazoVencido = { devido_em: string; atraso_ms: number };

/**
 * Espera ancorada na consulta vencida há mais que isto: a mensagem seguinte NÃO
 * sai. Incidente de 11/11: presença marcada em lote em consultas de quase quatro
 * semanas atrás abriu inscrições cujas esperas de 7 e 15 dias já tinham passado,
 * e o motor mandou as duas mensagens em sequência, minutos depois da marcação.
 * Um dia cobre os atrasos normais (worker parado alguns minutos, janela do
 * número que solta o envio na manhã seguinte); acima disso a mensagem fala de
 * um momento que já passou.
 */
export const TOLERANCIA_PRAZO_VENCIDO_MS = 86_400_000;

/**
 * Só as âncoras que contam DA CONSULTA (pós-consulta). `appointment_created_at`
 * conta da reserva — cobrança de sinal e lembretes antes da consulta — e fica de
 * fora: lá o atraso não torna a mensagem sem sentido.
 */
const ANCORAS_DA_CONSULTA: ReadonlySet<AppointmentAnchor> = new Set(["appointment_starts_at", "appointment_day"]);

/**
 * A espera ancorada mais recente que o fluxo atravessou venceu além da
 * tolerância? Quem pergunta é a ação: vencida, ela não envia e o fluxo segue
 * até a próxima espera (que decide de novo pelo seu próprio prazo).
 * `waitNodeIds`: ids dos nós `wait` do grafo pinado.
 */
export function prazoVencidoDaUltimaEspera(
  events: EnrollmentEventRef[],
  waitNodeIds: ReadonlySet<string>,
): PrazoVencido | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (!e.node_id || !waitNodeIds.has(e.node_id)) continue;
    // O resgate de replay do motor pode avançar uma espera sem gravar o seu
    // `node_advanced`: o último evento dela é então o `wait_started`. Sem prova
    // de que ESTA espera venceu, envia (nunca herda o vencido de uma anterior).
    if (e.event_type !== "node_advanced") return null;
    const p = e.payload ?? {};
    if (p.reason !== "prazo_vencido" || typeof p.devido_em !== "string" || typeof p.atraso_ms !== "number") return null;
    return { devido_em: p.devido_em, atraso_ms: p.atraso_ms };
  }
  return null;
}

/**
 * Nós que só fazem sentido DEPOIS de uma mensagem enviada: esperar a resposta
 * dela (`match_reply`, `ai_classify`) e o que o ramo "sem resposta" costuma
 * fazer (`edit_lead_tag`, `notify_team`). Com a mensagem pulada por prazo
 * vencido, eles também são pulados — sem carência e sem etiqueta "sem resposta"
 * (`notify_team`, desativado em 2026-12-05, só avança pela aresta `always`) —
 * até o próximo nó de outro tipo (espera, ação, fim, condição...), que é
 * avaliado normalmente. Uma ação no ramo "sem
 * resposta" é alcançada e passa pela regra da ação vencida como qualquer outra.
 */
const NOS_PULADOS_COM_A_ACAO: ReadonlySet<FlowNode["type"]> = new Set([
  "match_reply",
  "ai_classify",
  "edit_lead_tag",
  "notify_team",
]);

/** Eventos que não são passo do fluxo: não interrompem a cadeia de pulo. */
const EVENTOS_FORA_DO_PASSO = new Set([
  "inbound_woke",
  "held_by_return",
  "held_by_first_contact_cap",
  // Pausa e retomada (passagem para pessoa, intervenção manual) não são passo:
  // retomar no meio da cadeia não pode trazer de volta carência, etiqueta e aviso.
  "handoff_paused",
  "handoff_resumed",
  "paused_manual",
  "resumed_manual",
]);

/**
 * O nó `nodeId` foi alcançado pela cadeia de uma ação pulada por prazo vencido?
 * Sim quando o último passo gravado é o pulo (`action_skipped_overdue` ou
 * `node_skipped_overdue`) e ele apontou para este nó. Devolve o prazo vencido
 * que a cadeia carrega.
 */
export function cadeiaDaAcaoVencida(events: EnrollmentEventRef[], nodeId: string): PrazoVencido | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.event_type && EVENTOS_FORA_DO_PASSO.has(e.event_type)) continue;
    if (e.event_type !== "action_skipped_overdue" && e.event_type !== "node_skipped_overdue") return null;
    const p = e.payload ?? {};
    // O próprio pulo deste nó já gravado (update da inscrição perdido): replay,
    // e o replay tem de dar o MESMO resultado, senão o passo trava na chave.
    const desteNo = e.event_type === "node_skipped_overdue" && e.node_id === nodeId;
    if ((!desteNo && p.next_node_id !== nodeId) || typeof p.devido_em !== "string" || typeof p.atraso_ms !== "number") return null;
    return { devido_em: p.devido_em, atraso_ms: p.atraso_ms };
  }
  return null;
}

/** Backoff ladder indexed by `attempts - 1` (clamped to the last slot) — 30s..1h. */
export const BACKOFF_MS = [30_000, 60_000, 300_000, 900_000, 3_600_000] as const;

/** Recheck cadence while an action's send turn is in flight — how long the engine waits before
 *  looking again to see if the turn landed. Imported by engine.ts for the enqueue next_eval_at too. */
export const ACTION_RECHECK_MS = 5 * 60_000;

/** Teto do backoff entre rechecks — a partir daqui a espera não cresce mais. */
export const ACTION_RECHECK_MAX_MS = 60 * 60_000;

/**
 * Dead-man bound: idle rechecks tolerated on an action node before a turn that never completes
 * (worker down / permanently failing) is markDead — never re-enqueues, never waits forever.
 *
 * ⚠️ ERA 5, E 5 × 5min MATAVA TODO FOLLOW-UP DA NOITE. A espera do envio tem um
 * motivo LEGÍTIMO e longo que este contador não distinguia de "worker morto": a
 * janela anti-ban (7h–22h no padrão). Um toque que caísse às 22h ficava ~25 min
 * em recheck e o enrollment morria com `action_turn_never_completed` — o lead
 * nunca recebia, e o motivo registrado era falso. Medido em produção
 * (2026-08-18): enrollment `dead` no nó de abertura, com o worker vivo e o turno
 * apenas esperando a janela.
 *
 * Com o backoff de `atrasoDoRecheck`, este orçamento cobre ~11h — mais que a
 * maior noite fechada — e ainda custa poucos ticks. O dead-man continua
 * existindo: worker realmente morto termina em `dead`, só que depois de uma
 * espera que não confunde noite com defeito.
 *
 * ⚠️ E SUBIR O NÚMERO NÃO É A DEFESA — a defesa é `EVENTO_ACAO_ADIADA`. A
 * espera mais longa é do operador (janela anti-ban por canal com domingo
 * fechado já dá 33h; a janela da organização pode ser ainda mais estreita), e
 * contra uma espera sem teto nenhum orçamento fixo ganha. O que resolve é o
 * turno DIZER que está estacionado, e o contador medir só a ociosidade depois
 * disso — ver `rechecksOciososDaAcao`. (Porte do upstream a1c6c4d1e.)
 */
export const MAX_ACTION_RECHECKS = 14;

/**
 * O evento que o turno grava quando o envio foi ADIADO para um instante
 * CONHECIDO — janela fechada (anti-ban do número ou a janela da organização),
 * e não defeito. É PROVA DE VIDA: sem ele o dead-man não distingue "o worker
 * morreu" de "o worker está vivo e o envio espera a janela abrir", e matava o
 * enrollment com um motivo falso (`action_turn_never_completed`).
 */
export const EVENTO_ACAO_ADIADA = "action_deferred";

/**
 * O passo de envio com "Enviar pelo número" foi SEGURADO até o dia seguinte
 * pelo teto diário de conversas novas daquele número (anti-ban,
 * `numero-do-passo.ts`). Não é passo (a chave não é `${nó}:${passo}`) e é prova
 * de vida: não conta para o dead-man.
 */
export const EVENTO_TETO_DE_PRIMEIRO_CONTATO = "held_by_first_contact_cap";

/**
 * O turno de classificar rodou e o cliente ainda não tinha respondido ao envio
 * do fluxo: o nó segue esperando até a carência. Não é passo (a chave não é
 * `${nó}:${passo}`), então nenhum guarda de ocupação do motor a conta.
 * Porte de melgarafael/DeskcommCRM #1766 (0d231b5a0a).
 */
export const EVENTO_CLASSIFICACAO_ESPERANDO = "classify_waiting";

/**
 * Rechecks ociosos da ação NESTA estadia — o número que o dead-man mede.
 * Idêntico a `occupancyEventCount` enquanto não houver adiamento (worker morto
 * morre como antes); a diferença é que ele PARA no último `action_deferred`.
 */
export function rechecksOciososDaAcao(events: EnrollmentEventRef[], nodeId: string): number {
  let n = 0;
  for (let i = events.length - 1; i >= 0; i--) {
    const evento = events[i]!;
    if (evento.node_id !== nodeId) break;
    if (
      evento.event_type === EVENTO_ACAO_ADIADA ||
      evento.event_type === EVENTO_TURNO_DESCARTADO ||
      evento.event_type === EVENTO_TETO_DE_PRIMEIRO_CONTATO
    )
      return n;
    n++;
  }
  return n;
}

/**
 * O instante para o qual o turno desta estadia ESTACIONOU (`action_deferred`:
 * janela fechada ou a espera do porteiro), se ele ainda não chegou.
 *
 * Quem acorda a ação antes disso (a resposta do contato em `acordarPorInbound`,
 * com `cancel_on_reply` desligado) não pode virar recheck: cada um conta para o
 * dead-man e sobe o passo, e a espera do porteiro dura dias. O motor devolve o
 * enrollment a este instante sem evento. Um turno novo depois do adiamento
 * (`turn_enqueued`, `turn_discarded`) torna o adiamento velho: `null`.
 */
export function adiamentoVigenteDaAcao(events: EnrollmentEventRef[], nodeId: string, agora: Date): string | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const evento = events[i]!;
    if (evento.node_id !== nodeId) return null;
    if (evento.event_type === "turn_enqueued" || evento.event_type === EVENTO_TURNO_DESCARTADO) return null;
    if (evento.event_type !== EVENTO_ACAO_ADIADA) continue;
    const volta = evento.payload?.next_eval_at ?? evento.payload?.until;
    return typeof volta === "string" && Date.parse(volta) > agora.getTime() ? volta : null;
  }
  return null;
}

/**
 * O turno de envio desta estadia foi DESCARTADO pelo worker porque a inscrição
 * estava pausada quando ele rodou (`followup-turn.ts`). Não é defeito do
 * worker: não conta para o dead-man (`rechecksOciososDaAcao`), e o motor
 * enfileira um turno novo na retomada.
 * Porte de melgarafael/DeskcommCRM #1987 (bc81c0dbb5), só a parte do motor.
 */
export const EVENTO_TURNO_DESCARTADO = "turn_discarded";

/** O último turno desta estadia no `action` foi descartado e nenhum outro o substituiu. */
export function turnoDaAcaoDescartado(events: EnrollmentEventRef[], nodeId: string): boolean {
  for (let i = events.length - 1; i >= 0; i--) {
    const evento = events[i]!;
    if (evento.node_id !== nodeId) return false;
    if (evento.event_type === EVENTO_TURNO_DESCARTADO) return true;
    if (evento.event_type === "turn_enqueued") return false;
  }
  return false;
}

/**
 * Quanto esperar até o próximo recheck da ação: 5min dobrando até 1h.
 *
 * Exponencial e não fixo porque as duas causas de espera têm escalas
 * diferentes: turno em voo volta em segundos (os primeiros rechecks são
 * curtos), janela fechada volta em horas (e aí não faz sentido perguntar de 5
 * em 5 minutos por 9 horas).
 */
export function destinoJaPreenchido(lead: LeadFacts, saveTo: ReplySaveTo): boolean {
  if (saveTo.kind === "contact_name") return Boolean(lead.contact_name?.trim());
  const v = lead.custom_fields?.[saveTo.key];
  if (typeof v === "string") return v.trim().length > 0;
  return v !== undefined && v !== null && v !== "";
}

/** Resposta que MANTÉM o valor já gravado no modo `confirm`. */
export function ehConfirmacao(body: string): boolean {
  const t = body.trim().toLowerCase();
  return /^(sim|s|yes|ok|isso|correto|confirmo|confirmar|pode)([.!]?)$/.test(t) || t === "isso mesmo";
}

function modoSeJaExiste(node: Extract<FlowNode, { type: "match_reply" }>): "skip" | "overwrite" | "confirm" {
  return node.config.if_exists ?? "overwrite";
}

export function atrasoDoRecheck(rechecksJaFeitos: number): number {
  const passo = Math.max(0, rechecksJaFeitos);
  return Math.min(ACTION_RECHECK_MS * 2 ** passo, ACTION_RECHECK_MAX_MS);
}

/**
 * Dead-man do PLANO de tempo: rechecks tolerados no `trigger` esperando o turno
 * de planejamento voltar. Menor que o da ação (3 × 5min ≈ 15min) e com desfecho
 * OPOSTO — aqui o fluxo SEGUE sem plano, nunca morre. Um planejador de tempo
 * indisponível não pode matar o follow-up: sem ele o fluxo ainda funciona
 * inteiro (cai no máximo de cada espera, que é o comportamento anterior);
 * matar o enrollment trocaria uma degradação por uma perda.
 */
export const MAX_PLAN_RECHECKS = 3;

export type EdgeMatch =
  | { type: "always" }
  | { type: "class_match"; value: string }
  | { type: "cond_result"; value: boolean }
  | { type: "branch"; branch_id: string };

/**
 * Qual saída de um nó de classificação leva à classe `classe` — resolvendo os
 * dois dialetos (nó v1 casa por texto, nó migrado casa pelo id estável do ramo).
 *
 * Existe como função porque a MESMA pergunta é feita em dois pontos do caminho
 * de execução: aqui, quando o prazo vence sem resposta, e no `turn-bridge`,
 * quando o modelo classifica. Consertar só um dos dois deixava o fluxo migrado
 * roteando certo para quem responde e errado, em silêncio, para quem não
 * responde — que num follow-up é o caso mais comum. Achado pelo DevVivo na
 * revisão: eu tinha ensinado o `selectEdge` a casar ramo e usado isso só no
 * `condition`.
 *
 * Casa por rótulo E por id de propósito: `no_reply` é reservado (id `no_reply`,
 * rótulo "Sem resposta"), e uma classe do usuário é achada pelo texto que ele
 * escreveu.
 */
export function classEdgeMatch(
  node: Extract<FlowNode, { type: "ai_classify" | "match_reply" }>,
  classe: string,
): EdgeMatch {
  const ramo = nodeBranches(node).find(
    (b) => b.kind === "match" && (b.label === classe || b.id === classe),
  );
  return ramo?.condition.type === "branch"
    ? { type: "branch", branch_id: ramo.condition.branch_id }
    : { type: "class_match", value: classe };
}

/**
 * Picks the outbound edge from `from`: highest `priority` first, exact
 * condition match tried first, `always` as fallback. `null` if nothing fits.
 */
export function selectEdge(edges: FlowEdge[], from: string, match: EdgeMatch): FlowEdge | null {
  const candidates = edges.filter((e) => e.source === from).slice().sort((a, b) => b.priority - a.priority);

  const exact = candidates.find((e) => {
    switch (match.type) {
      case "always":
        return e.condition.type === "always";
      case "class_match":
        return e.condition.type === "class_match" && e.condition.value === match.value;
      case "cond_result":
        return e.condition.type === "cond_result" && e.condition.value === match.value;
      case "branch":
        return e.condition.type === "branch" && e.condition.branch_id === match.branch_id;
    }
  });
  if (exact) return exact;

  if (match.type !== "always") {
    const fallback = candidates.find((e) => e.condition.type === "always");
    if (fallback) return fallback;
  }
  return null;
}

/**
 * A `wait` node is entered twice: once to start the timer (writes the
 * generic step event), once after `next_eval_at` elapses to advance. Both
 * ticks see the SAME node (current_node_id unchanged) with `steps_taken`
 * incrementing by exactly 1 on every applied step (engine.ts) — so "did we
 * already start this wait" is exactly "does the event for the PRIOR step on
 * this node exist".
 */
export function occupancyEventCount(events: EnrollmentEventRef[], nodeId: string): number {
  let n = 0;
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i]!.node_id !== nodeId) break;
    n++;
  }
  return n;
}

/**
 * O turno de envio desta estadia no `action` já fechou (`action_sent`).
 * Se o enrollment ainda aponta pro action, foi corrida com `action_recheck`
 * (ou update perdido no completeTurn) — o motor deve avançar, não rechecar.
 */
export function actionTurnCompleted(events: EnrollmentEventRef[], nodeId: string): boolean {
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i]!.node_id !== nodeId) break;
    // `action_pulado`: o passo fechou sem envio (fora das 24h) e também avança.
    if (events[i]!.event_type === "action_sent" || events[i]!.event_type === "action_pulado") return true;
  }
  return false;
}

export function repeatTakenFromEvents(events: EnrollmentEventRef[], nodeId: string): number {
  return events.filter(
    (e) => e.node_id === nodeId && typeof e.payload?.repeat_index === "number",
  ).length;
}

export function repeatTotalFromEvents(events: EnrollmentEventRef[], nodeId: string): number | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const total = events[i]!.payload?.repeat_total;
    if (events[i]!.node_id === nodeId && typeof total === "number") return total;
  }
  return null;
}

export function latestRepeatIndex(events: EnrollmentEventRef[]): { index: number; total: number } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const index = events[i]!.payload?.repeat_index;
    const total = events[i]!.payload?.repeat_total;
    if (typeof index === "number" && typeof total === "number") return { index, total };
  }
  return null;
}

export function resolveWaitPhase(events: EnrollmentEventRef[], nodeId: string, stepsTaken: number): boolean {
  const priorKey = `${nodeId}:${stepsTaken - 1}`;
  return events.some((e) => e.node_id === nodeId && e.idempotency_key === priorKey);
}

/**
 * O evento que FECHOU o passo anterior — a prova de COMO a inscrição chegou ao nó
 * atual. `null` quando a trilha não guarda esse passo.
 *
 * Todo passo que move a inscrição grava UM evento com a chave `${nó}:${passos_taken}`
 * e sobe `steps_taken` em 1 (`engine` e `turn-bridge.applyStep`). Logo o passo
 * anterior é o evento cuja chave termina exatamente em `:${passos-1}`, SEM sufixo
 * (`:wake`, `:adiado:…`, `:espera:…` não fecham passo) e podendo ser de OUTRO nó.
 * Vale o último na ordem do banco (`created_at` ascendente). Porte do #5759 do original.
 */
export function eventoDoPassoAnterior(
  events: EnrollmentEventRef[],
  stepsTaken: number,
): EnrollmentEventRef | null {
  if (!Number.isInteger(stepsTaken) || stepsTaken <= 0) return null;
  const sufixo = `:${stepsTaken - 1}`;
  for (let i = events.length - 1; i >= 0; i--) {
    const chave = events[i]!.idempotency_key;
    if (typeof chave === "string" && chave.length > sufixo.length && chave.endsWith(sufixo)) return events[i]!;
  }
  return null;
}

/**
 * O `inbound_woke` da 1ª passada de uma espera é CONTINUAÇÃO do que a inscrição
 * acabou de classificar? A mesma janela (inscrição já no nó de espera com
 * `next_eval_at = now`, antes do 1º tick) tem duas causas opostas:
 *  - a classificação avançou para a espera: o 2º inbound da mesma rajada é
 *    continuação — não corta, senão a espera de dias passa em 0 s e saem duas
 *    mensagens em menos de 1 min;
 *  - um envio avançou para a espera: a mensagem é resposta ao que o lead acabou
 *    de receber — corta, senão a resposta fica engolida pela espera inteira.
 * Sem `ai_classified` no passo anterior, corta (o comportamento de antes).
 */
export function inboundEContinuacaoDaClassificacao(
  events: EnrollmentEventRef[],
  stepsTaken: number,
): boolean {
  return eventoDoPassoAnterior(events, stepsTaken)?.event_type === "ai_classified";
}

/**
 * Piso do inbound que casa neste `match_reply`: o instante em que a espera
 * começou, não o `updated_at` da inscrição.
 *
 * O `inbound_woke` (e qualquer tick depois) regrava `updated_at`. Usar essa
 * coluna como piso esconde a mensagem que ACORDOU a espera — ela chegou
 * segundos antes do wake. `wait_started.payload.next_eval_at` é park+graça,
 * então park = next_eval_at − grace_timeout_ms.
 */
export function pisoDoInboundDaEspera(
  node: Extract<FlowNode, { type: "match_reply" }>,
  events: EnrollmentEventRef[],
  fallback: string,
): string {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.node_id !== node.id) continue;
    if (e.event_type !== "wait_started") continue;
    const next = e.payload?.next_eval_at;
    if (typeof next !== "string") break;
    const start = Date.parse(next) - node.config.grace_timeout_ms;
    if (Number.isFinite(start)) return new Date(start).toISOString();
    break;
  }
  return fallback;
}

/**
 * Passos é número, mas o formulário grava o que se DIGITA (texto). Com `"3"`,
 * `gte` nunca era verdadeiro e `neq` sempre era: a regra aparecia pronta no
 * card e decidia sozinha. Lê o número escrito; texto que não é número segue
 * como está. Porte de melgarafael/DeskcommCRM #1146 (ed42ad1197), só o motor.
 */
function valorDePassos(value: string | number): string | number {
  if (typeof value === "number") return value;
  const limpo = value.trim();
  const n = Number(limpo);
  return limpo !== "" && Number.isFinite(n) ? n : value;
}

/**
 * Os eventos que gravam a classe com que o lead SAIU de um `ai_classify`: a
 * fonte do "Desfecho do passo anterior". Dois escritores, um campo
 * (`payload.class`): `ai_classified` (a ponte, quando o modelo classificou) e
 * `node_advanced` com `class` (o motor, quando a carência venceu sem resposta).
 */
const EVENTOS_DE_DESFECHO = new Set(["ai_classified", "node_advanced", "node_skipped_overdue"]);

/**
 * O desfecho do último passo que DECIDIU algo: a classe escolhida pelo
 * `ai_classify` mais recente da inscrição. `null` quando ainda não houve
 * classificação.
 *
 * O motor montava `LeadFacts.last_outcome` como `null` FIXO, então a condição
 * escrita com ele era decorativa (e com `neq` mandava TODO lead pelo ramo da
 * negativa). `events` chega em `created_at` ascendente: o ÚLTIMO evento de
 * classificação é o desfecho vigente.
 *
 * Porte de melgarafael/DeskcommCRM #1078 (bc3116737b).
 */
export function ultimoDesfechoDe(events: EnrollmentEventRef[]): string | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const evento = events[i]!;
    if (!EVENTOS_DE_DESFECHO.has(evento.event_type ?? "")) continue;
    const classe = evento.payload?.class;
    if (typeof classe === "string" && classe.length > 0) return classe;
  }
  return null;
}

function evaluateCheck(
  check: { field: "lead_stage" | "tag" | "steps_taken" | "last_outcome" | "future_appointments"; op: "eq" | "neq" | "gte" | "lte" | "contains"; value: string | number },
  lead: LeadFacts,
): boolean {
  const actual: string | number | null | string[] =
    check.field === "lead_stage" ? lead.lead_stage
    : check.field === "tag" ? lead.tags
    : check.field === "steps_taken" ? lead.steps_taken
    : check.field === "future_appointments" ? (lead.future_appointments ?? null)
    : lead.last_outcome;

  if (Array.isArray(actual)) {
    // 'tag' é multi-valorado: eq/contains viram "está entre as tags"; gte/lte não fazem sentido.
    const included = actual.includes(String(check.value));
    if (check.op === "eq" || check.op === "contains") return included;
    if (check.op === "neq") return !included;
    return false;
  }

  // Desconhecido não satisfaz NEGAÇÃO: `null !== "x"` é `true`, e "não foi X"
  // valia para TODO lead, inclusive o nunca classificado. `eq`/`contains` já
  // eram falsos com `null`; ausência de dado não prova a negativa.
  if (actual === null) return false;

  const expected =
    check.field === "steps_taken" || check.field === "future_appointments" ? valorDePassos(check.value) : check.value;
  switch (check.op) {
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "gte":
      return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "lte":
      return typeof actual === "number" && typeof expected === "number" && actual <= expected;
    case "contains":
      return typeof actual === "string" && typeof expected === "string" && actual.includes(expected);
  }
}

function evaluateCondition(
  config: Extract<FlowNode, { type: "condition" }>["config"],
  lead: LeadFacts,
): boolean {
  const results = config.checks.map((check) => evaluateCheck(check, lead));
  return config.combinator === "and" ? results.every(Boolean) : results.some(Boolean);
}

const DIA_MS = 86_400_000;

/**
 * Fim (epoch ms) de uma espera fixa ancorada no compromisso.
 *
 * `appointment_day` conta do INÍCIO do dia da consulta no fuso da organização,
 * e soma os dias como dias de CALENDÁRIO (00:00 local do dia N), não como
 * N×24h: num fuso com horário de verão, N×24h desde a meia-noite cai às 23:00
 * da véspera ou à 01:00. O resto da duração que não fecha dia inteiro soma em
 * ms depois. As demais âncoras: `âncora + duração`, como sempre.
 */
export function fimDaEsperaAncorada(
  anchor: AppointmentAnchor,
  anchorAt: Date,
  durationMs: number,
  fuso: string = FUSO_PADRAO,
): number {
  if (anchor !== "appointment_day") return anchorAt.getTime() + durationMs;
  const p = partesNoFuso(anchorAt, fuso);
  const dias = Math.floor(durationMs / DIA_MS);
  // Date.UTC normaliza o estouro do mês (31 + 7) antes de virar hora de parede.
  const d = new Date(Date.UTC(p.ano, p.mes - 1, p.dia + dias));
  const meiaNoite = instanteDe({ ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate() }, fuso);
  return meiaNoite.getTime() + (durationMs - dias * DIA_MS);
}

/**
 * Pure per-node decision. `waitElapsed` is resolved by the engine (via
 * `resolveWaitPhase` against real events) BEFORE calling this — optional so
 * non-`wait`/`ai_classify` calls don't need to pass it. For `ai_classify` it
 * means "a classify turn was already enqueued for this occupancy of the node"
 * (same prior-step-event check as `wait`) — re-entering with it `true` means
 * EITHER `grace_timeout_ms` elapsed without a completed classification OR
 * reactivity (Task 5.2, `lib/followup/reactivity.ts`) woke the node early
 * because an inbound reply arrived. `wokeEarly` is the signal that
 * disambiguates the two (own marker event, distinct from the
 * `classify_enqueued` event `waitElapsed` checks): `true` re-enqueues a fresh
 * classify turn with the real reply instead of auto-advancing via `no_reply`.
 */
export function processNode(input: {
  node: FlowNode;
  edges: FlowEdge[];
  enrollment: EnrollmentRow;
  lead: LeadFacts;
  clock: () => Date;
  waitElapsed?: boolean;
  /** Instante da âncora (criação da reserva ou início da consulta), lido da agenda somente para espera ancorada. */
  appointmentAnchorAt?: string | null;
  /** Fuso da organização, já validado. Lido pela âncora `appointment_day` e pela espera adaptativa com hora do dia. */
  fuso?: string;
  wokeEarly?: boolean;
  /** wait: o wake da 1ª passada é continuação do que a inscrição acabou de classificar
   *  (`inboundEContinuacaoDaClassificacao`); ausente = não é (corta, como antes). */
  continuacaoDaClassificacao?: boolean;
  /** Last inbound `messages.body` for this contact/conversation — engine loads on `match_reply` + wokeEarly. */
  lastInboundBody?: string;
  /** `match_reply`: chegou mensagem do contato depois da pergunta, mas sem texto (áudio, imagem,
   *  figurinha). É resposta — só não casa ramo nenhum. */
  respondeuSemTexto?: boolean;
  /** `match_reply`: o prazo da espera em curso (`wait_started`). Acordar sem resposta desta
   *  pergunta não reinicia a contagem. */
  prazoDaEspera?: Date;
  /** action occupancy guard: a `turn_enqueued` event for THIS stay on the action node already
   *  exists (an entry/recheck happened before). Resolved by the engine via `resolveWaitPhase`
   *  — same prior-step-event check as `wait`. When true, the send turn is in flight: DON'T
   *  re-enqueue (a second job_id would bypass the send sink's (job_id,seq) dedup → dup message). */
  actionEnqueued?: boolean;
  /** action dead-man counter: number of events already accumulated on this action node — used to
   *  bound rechecks so a turn that never completes routes to `dead` instead of looping forever. */
  actionRecheckCount?: number;
  /** action: `action_sent` já existe nesta estadia — o envio fechou; avançar (sara corrida com recheck). */
  actionCompleted?: boolean;
  /** trigger: as esperas adaptativas do grafo pinado (`coletarEsperasAdaptativas`). Vazio/ausente
   *  ⇒ não há o que planejar e o acionamento NÃO paga uma chamada de modelo. */
  smartWaits?: EsperaAdaptativa[];
  /** trigger occupancy guard: um turno de planejamento para ESTA estadia no trigger já foi
   *  enfileirado. Mesmo check de evento-do-passo-anterior do wait/action (`resolveWaitPhase`). */
  planEnqueued?: boolean;
  /** trigger dead-man counter: eventos já acumulados no nó trigger — limita os rechecks para que
   *  um turno de planejamento que nunca volta siga SEM plano em vez de esperar para sempre. */
  planRecheckCount?: number;
  /** `repeat`: quantas voltas deste nó já saíram por `body` (eventos com repeat_index). */
  repeatTaken?: number;
  /** `repeat`: N armado na primeira visita; null = ainda precisa parsear lastInboundBody. */
  repeatTotal?: number | null;
  /** Próximo nó pela aresta `always` — a ação olha o `match_reply` seguinte para pular o envio. */
  proximo?: FlowNode | null;
  /** action: a última espera ancorada atravessada venceu além da tolerância (`prazoVencidoDaUltimaEspera`). */
  acaoVencida?: PrazoVencido | null;
  /** Nó alcançado pela cadeia de uma ação pulada por prazo vencido (`cadeiaDaAcaoVencida`). */
  puladoComAAcao?: PrazoVencido | null;
}): NodeResult {
  const {
    node,
    edges,
    enrollment,
    clock,
    lead,
    waitElapsed,
    wokeEarly,
    continuacaoDaClassificacao,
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
  } = input;

  if (input.puladoComAAcao && NOS_PULADOS_COM_A_ACAO.has(node.type)) {
    const edge =
      node.type === "match_reply" || node.type === "ai_classify"
        ? selectEdge(edges, node.id, classEdgeMatch(node, NO_REPLY_BRANCH_ID))
        : selectEdge(edges, node.id, { type: "always" });
    if (!edge) return { kind: "fail", error: `${node.type} node "${node.id}" has no edge to skip through` };
    return {
      kind: "advance",
      next_node_id: edge.target,
      next_eval_at: clock(),
      reason: "pulado_com_a_acao",
      vencido: input.puladoComAAcao,
      // Para a `condition` por `last_outcome`: o classify pulado conta como "sem resposta".
      ...(node.type === "ai_classify" ? { class: NO_REPLY_BRANCH_ID } : {}),
    };
  }

  switch (node.type) {
    case "trigger": {
      const edge = selectEdge(edges, node.id, { type: "always" });
      if (!edge) return { kind: "fail", error: `trigger node "${node.id}" has no outbound edge` };

      // ACIONAMENTO: é aqui que o plano de tempo do fluxo inteiro é decidido, uma
      // única vez, antes do primeiro passo. Fluxo sem espera adaptativa e
      // enrollment que já tem plano seguem direto — nenhum custo de modelo, e o
      // comportamento de antes desta feature fica intacto.
      // `?? null` de propósito: a coluna chega `null` do banco e `undefined` de
      // um snapshot montado antes da migration 0144 — os dois querem dizer "sem
      // plano ainda", e tratar só um deles pularia o planejamento em silêncio.
      const precisaPlanejar = (smartWaits?.length ?? 0) > 0 && (enrollment.timing_plan ?? null) === null;
      if (!precisaPlanejar) {
        return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
      }
      if (!planEnqueued) {
        return { kind: "enqueue_turn", purpose: "plan_timing", wake_status: "active" };
      }
      if ((planRecheckCount ?? 0) >= MAX_PLAN_RECHECKS) {
        // O turno de planejamento nunca voltou. Seguir sem plano (cada espera cai
        // no seu máximo) é a degradação certa — ver MAX_PLAN_RECHECKS.
        return { kind: "advance", next_node_id: edge.target, next_eval_at: clock(), reason: "plan_timeout" };
      }
      return { kind: "recheck", next_eval_at: new Date(clock().getTime() + ACTION_RECHECK_MS) };
    }

    case "wait": {
      // Espera ANCORADA é data de calendário ("15 dias depois da consulta"),
      // não teto de silêncio: nem a resposta do contato (`inbound_woke`) nem um
      // reprocesso a encurtam. Enquanto o instante não chegou, volta a estacionar
      // nele. Quem quiser que a resposta encerre o fluxo usa `cancel_on_reply`.
      if (node.config.mode === "fixed" && node.config.anchor && (wokeEarly || waitElapsed)) {
        const alvo = input.appointmentAnchorAt
          ? fimDaEsperaAncorada(node.config.anchor, new Date(input.appointmentAnchorAt), node.config.duration_ms, input.fuso)
          : NaN;
        if (Number.isFinite(alvo) && clock().getTime() < alvo) {
          return { kind: "wait", next_eval_at: new Date(alvo) };
        }
        const atraso = clock().getTime() - alvo;
        if (Number.isFinite(alvo) && ANCORAS_DA_CONSULTA.has(node.config.anchor) && atraso > TOLERANCIA_PRAZO_VENCIDO_MS) {
          const edge = selectEdge(edges, node.id, { type: "always" });
          if (!edge) return { kind: "fail", error: `wait node "${node.id}" has no outbound edge after elapsing` };
          return {
            kind: "advance",
            next_node_id: edge.target,
            next_eval_at: clock(),
            reason: "prazo_vencido",
            vencido: { devido_em: new Date(alvo).toISOString(), atraso_ms: atraso },
          };
        }
      }
      // Resposta do lead corta a espera: o timer é teto (ninguém respondeu),
      // não um atraso obrigatório depois de cada envio. Na 1ª passada (antes do
      // `wait_started`), o wake que é continuação da classificação que trouxe a
      // inscrição até aqui não corta (porte do #5759 do original).
      if (wokeEarly && (waitElapsed || !continuacaoDaClassificacao)) {
        const edge = selectEdge(edges, node.id, { type: "always" });
        if (!edge) return { kind: "fail", error: `wait node "${node.id}" has no outbound edge after elapsing` };
        return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
      }
      if (!waitElapsed) {
        // Adaptativo: o instante vem do plano decidido no acionamento. Sem plano
        // legível para ESTE nó (enrollment anterior à feature, fluxo v1, jsonb
        // corrompido), cai no máximo — que era o comportamento único até aqui.
        //
        // O clamp é REFEITO aqui, contra o nó, mesmo a ponte já tendo clampado ao
        // gravar: "quem decide o intervalo é o nó" só é invariante se valer na
        // LEITURA. `timing_plan` é jsonb num banco que o self-hoster administra —
        // uma linha editada à mão, ou um bug futuro que grave sem clampar,
        // prenderia o lead muito além do que o operador configurou na tela, e
        // ninguém veria. Custa uma comparação por espera.
        const planejada = node.config.mode === "smart" ? esperaPlanejadaDe(enrollment.timing_plan, node.id) : null;
        // Plano com hora do dia: a duração é calculada AGORA, quando a espera
        // começa — o planejador, no acionamento, não sabia este instante.
        const durationMs =
          node.config.mode === "fixed"
            ? node.config.duration_ms
            : planejada === null
              ? node.config.max_ms
              : planejada.horarios
                ? esperaAteOHorario(planejada.horarios, clock(), node.config.min_ms, node.config.max_ms, input.fuso ?? FUSO_PADRAO)
                : clampEspera(planejada.escolhido_ms, node.config.min_ms, node.config.max_ms).escolhido_ms;
        if (node.config.mode === "fixed" && node.config.anchor) {
          const anchorAt = input.appointmentAnchorAt ? new Date(input.appointmentAnchorAt) : null;
          if (!enrollment.appointment_id || !anchorAt || !Number.isFinite(anchorAt.getTime())) {
            return { kind: "fail", error: `${node.config.anchor} unavailable for anchored wait` };
          }
          const alvo = fimDaEsperaAncorada(node.config.anchor, anchorAt, durationMs, input.fuso);
          return { kind: "wait", next_eval_at: new Date(Math.max(clock().getTime(), alvo)) };
        }
        return { kind: "wait", next_eval_at: new Date(clock().getTime() + durationMs) };
      }
      const edge = selectEdge(edges, node.id, { type: "always" });
      if (!edge) return { kind: "fail", error: `wait node "${node.id}" has no outbound edge after elapsing` };
      return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
    }

    case "condition": {
      if (node.config.branching === "per_check") {
        // "Uma saída por regra": a PRIMEIRA regra que passa manda, e a ordem da
        // lista é a precedência — a mesma ordem que o usuário vê no formulário.
        // Duas regras verdadeiras não podem sortear caminho; `combinator` não
        // é consultado aqui, porque nesse modo a regra não vota, ela roteia.
        const hitId = node.config.checks.find((c) => c.id !== undefined && evaluateCheck(c, lead))?.id;
        // Nenhuma regra passou -> o ramo obrigatório 'else', que na aresta é `always`.
        // `selectEdge` também cai nele quando o usuário deixou um ramo sem ligar:
        // sair pela saída de escape é ruim, ficar preso no nó é pior.
        const edge =
          hitId === undefined
            ? selectEdge(edges, node.id, { type: "always" })
            : selectEdge(edges, node.id, { type: "branch", branch_id: hitId });
        if (!edge) {
          return {
            kind: "fail",
            error: `condition node "${node.id}" has no edge for branch "${hitId ?? "else"}"`,
          };
        }
        return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
      }
      const result = evaluateCondition(node.config, lead);
      const edge = selectEdge(edges, node.id, { type: "cond_result", value: result });
      if (!edge) return { kind: "fail", error: `condition node "${node.id}" has no matching edge for result ${result}` };
      return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
    }

    case "ai_classify": {
      if (!waitElapsed || wokeEarly) {
        // 1ª entrada (waitElapsed=false) OU reactivity acordou cedo com uma
        // resposta real (wokeEarly=true, mesmo com waitElapsed=true — o marker
        // de reactivity é o desempate): reenfileira classify. Nunca conta como
        // 'no_reply' quando existe reply de verdade em voo.
        return { kind: "enqueue_turn", purpose: "classify", wake_status: "waiting_reply" };
      }
      // grace_timeout_ms venceu sem turno de classificação concluído — classifica
      // como 'no_reply' SEM chamar o LLM (onda 5, critério 2); selectEdge já cai
      // no fallback 'always' se não houver aresta 'no_reply' explícita.
      const edge = selectEdge(edges, node.id, classEdgeMatch(node, NO_REPLY_BRANCH_ID));
      if (!edge) return { kind: "fail", error: `ai_classify node "${node.id}" has no edge for class "no_reply" (fallback also missing)` };
      return { kind: "advance", next_node_id: edge.target, next_eval_at: clock(), class: NO_REPLY_BRANCH_ID };
    }

    case "match_reply": {
      if (!waitElapsed && !wokeEarly) {
        if (node.config.save_to && destinoJaPreenchido(lead, node.config.save_to)) {
          const modo = modoSeJaExiste(node);
          if (modo === "skip") {
            const edge = selectEdge(edges, node.id, { type: "always" });
            if (!edge) {
              return { kind: "fail", error: `match_reply node "${node.id}" has no fallback edge to skip` };
            }
            return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
          }
          if (modo === "confirm") {
            const valor =
              node.config.save_to.kind === "contact_name"
                ? (lead.contact_name ?? "").trim()
                : String(lead.custom_fields?.[node.config.save_to.key] ?? "").trim();
            return {
              kind: "enqueue_turn",
              purpose: "send_message",
              wake_status: "waiting_reply",
              fixed_body: fraseDeConfirmacao(
                valor,
                node.config.save_to.kind === "contact_name" ? "contact_name" : "lead_custom",
              ),
            };
          }
        }
        return {
          kind: "wait",
          next_eval_at: new Date(clock().getTime() + node.config.grace_timeout_ms),
          wake_status: "waiting_reply",
        };
      }
      if (wokeEarly) {
        const body = (lastInboundBody ?? "").trim().toLowerCase();
        // inbound_woke sem mensagem desta pergunta (piso excluiu o "." que
        // enfileirou o menu) NÃO é ALWAYS nem no_reply — senão o fluxo
        // dispara o cardápio inteiro no mesmo request. Continua esperando até
        // o prazo que já corria. Mensagem SEM TEXTO desta pergunta (áudio,
        // imagem) é resposta: segue como "respondeu algo", como antes.
        if (!body && !respondeuSemTexto) {
          if (!waitElapsed) {
            return {
              kind: "wait",
              next_eval_at:
                prazoDaEspera ?? new Date(clock().getTime() + node.config.grace_timeout_ms),
              wake_status: "waiting_reply",
            };
          }
        } else {
          const hit =
            node.config.save_to !== undefined
              ? undefined
              : node.config.branches.find((b) => {
                  const needle = b.pattern.trim().toLowerCase();
                  if (needle.length === 0) return false;
                  return b.op === "eq" ? body === needle : body.includes(needle);
                });
          const edge = hit
            ? selectEdge(edges, node.id, { type: "branch", branch_id: hit.id })
            : selectEdge(edges, node.id, { type: "always" }) ??
              (() => {
                const ramo = node.config.branches.find((b) => b.id !== NO_REPLY_BRANCH_ID);
                return ramo ? selectEdge(edges, node.id, { type: "branch", branch_id: ramo.id }) : null;
              })();
          if (!edge) {
            return {
              kind: "fail",
              error: `match_reply node "${node.id}" has no edge for branch "${hit?.id ?? "else"}" (fallback also missing)`,
            };
          }
          return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
        }
      }
      const edge = selectEdge(edges, node.id, classEdgeMatch(node, NO_REPLY_BRANCH_ID));
      if (!edge) {
        return {
          kind: "fail",
          error: `match_reply node "${node.id}" has no edge for class "no_reply" (fallback also missing)`,
        };
      }
      return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
    }

    case "repeat": {
      const taken = repeatTaken ?? 0;
      let total = repeatTotal ?? null;
      if (total === null) {
        const parsed = parseReplyCount(lastInboundBody, node.config.max_count);
        if (parsed === null) {
          const edge = selectEdge(edges, node.id, { type: "always" });
          if (!edge) {
            return { kind: "fail", error: `repeat node "${node.id}" has no fallback edge for an unreadable count` };
          }
          return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
        }
        total = parsed;
      }
      if (taken >= total) {
        const edge = selectEdge(edges, node.id, { type: "branch", branch_id: REPEAT_DONE_BRANCH_ID });
        if (!edge) {
          return { kind: "fail", error: `repeat node "${node.id}" has no edge for branch "${REPEAT_DONE_BRANCH_ID}"` };
        }
        return { kind: "advance", next_node_id: edge.target, next_eval_at: clock(), repeat: { index: taken, total } };
      }
      const edge = selectEdge(edges, node.id, { type: "branch", branch_id: REPEAT_BODY_BRANCH_ID });
      if (!edge) {
        return { kind: "fail", error: `repeat node "${node.id}" has no edge for branch "${REPEAT_BODY_BRANCH_ID}"` };
      }
      return {
        kind: "advance",
        next_node_id: edge.target,
        next_eval_at: clock(),
        repeat: { index: taken + 1, total },
      };
    }

    case "action": {
      // At-most-once send: enqueue the turn EXACTLY ONCE per occupancy. First entry
      // (no prior occupancy event) enqueues; a recheck fired while the turn is still in
      // flight — completeTurnForEnrollment (turn-bridge) hasn't advanced the enrollment
      // yet — must NOT re-enqueue. Mirrors the wait/ai_classify guard (resolveWaitPhase),
      // which the action node lacked (steps_taken increments every recheck, so the
      // `${node}:${steps}` idempotency_key was a FRESH key each tick → a 2nd job → a 2nd
      // real send that the send sink's (job_id,seq) dedup can't catch).
      if (!actionEnqueued && !actionCompleted) {
        if (input.acaoVencida) {
          const edge = selectEdge(edges, node.id, { type: "always" });
          if (!edge) return { kind: "fail", error: `action node "${node.id}" has no outbound edge` };
          return { kind: "advance", next_node_id: edge.target, next_eval_at: clock(), reason: "acao_vencida", vencido: input.acaoVencida };
        }
        if (
          proximo?.type === "match_reply" &&
          proximo.config.save_to &&
          destinoJaPreenchido(lead, proximo.config.save_to)
        ) {
          const modo = modoSeJaExiste(proximo);
          if (modo === "skip" || modo === "confirm") {
            const edge = selectEdge(edges, node.id, { type: "always" });
            if (!edge) return { kind: "fail", error: `action node "${node.id}" has no outbound edge` };
            return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
          }
        }
        return { kind: "enqueue_turn", purpose: "send_message", wake_status: "active" };
      }
      // Envio já fechou (action_sent) mas o enrollment ainda está no action —
      // típico de corrida: completeTurn avançou e um recheck concorrente reverteu.
      if (actionCompleted) {
        const edge = selectEdge(edges, node.id, { type: "always" });
        if (!edge) return { kind: "fail", error: `action node "${node.id}" has no outbound edge` };
        return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
      }
      // Dead-man: the turn never completed. Rechecks count THIS occupancy only
      // (`occupancyEventCount`) so a `repeat` that volta no mesmo nó de ação não
      // herda o orçamento das voltas anteriores.
      if ((actionRecheckCount ?? 0) >= MAX_ACTION_RECHECKS) {
        return { kind: "dead", reason: "action_turn_never_completed" };
      }
      return {
        kind: "recheck",
        next_eval_at: new Date(clock().getTime() + atrasoDoRecheck(actionRecheckCount ?? 0)),
      };
    }

    case "move_lead":
    case "edit_lead_tag":
    case "notify_team": {
      // Passagem no relógio: o nó avança pela aresta única e quem ESCREVE (etapa
      // ou etiqueta) é o motor ao aplicar o `advance`, guardado pelo
      // idempotency_key do evento do passo — replay do tick não escreve duas
      // vezes. Nenhuma mensagem sai daqui. Portado do projeto original
      // (DeskcommCRM, PR #2181 de @webtecnica). `notify_team` está desativado
      // (spec 2026-12-05): é a mesma passagem, e o motor não escreve nada.
      const edge = selectEdge(edges, node.id, { type: "always" });
      if (!edge) return { kind: "fail", error: `${node.type} node "${node.id}" has no outbound edge` };
      return { kind: "advance", next_node_id: edge.target, next_eval_at: clock() };
    }

    case "end": {
      if (node.config.outcome === "custom") {
        return { kind: "complete", outcome: null, cancel_reason: node.config.note };
      }
      return { kind: "complete", outcome: node.config.outcome };
    }
  }
}
