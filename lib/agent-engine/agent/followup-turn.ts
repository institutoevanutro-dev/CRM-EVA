import {claimOfJob,type JobClaim} from "../queue/claim";
import {MOTIVO_ENVIO_VETADO,reconcileAcceptedSend,resultadoDoEnvioDoFollowup} from "../edge/crm/send-ledger";
import { parseServiceBoundary, StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import { AgendaDeferredError } from "@/lib/agenda/protecao-followup";
import { requireCurrentServiceBoundary } from "@/lib/atendimento/fronteira-server";
import { falasDaEquipeNoFim, ultimaFalaEDaEquipe } from "@/lib/escalacao/fala-da-equipe";
/**
 * Handler do job `followup_turn` (F3-03; blueprint 1.3) — a peça BUILD da
 * continuidade. A F3-01 (cron persistente) dispara e a F3-02 (tool schedule_followup)
 * agenda a promessa; aqui, NO DISPARO, o harness COMPUTA o delta temporal e injeta o
 * bloco de re-entrada ANTES do turno: "passaram N dias desde a última resposta, você
 * prometeu X, motivo Y, a última coisa que o lead disse foi Z". É a lacuna confirmada
 * em OpenClaw/Hermes que transforma continuação fria em retomada natural.
 *
 * Reusa runAgentTurn (F2-09) por inteiro — sessão fresca, loop de tools, checkpoint,
 * veto. A ÚNICA diferença é a abertura: o bloco temporal entra no SUFIXO (messages),
 * DEPOIS do prefixo cacheável (system do playbook + tools — F2-17), então não
 * invalida o cache org-wide. O delta é RELATIVO ao now do run (clock injetável),
 * nunca persistido estático.
 *
 * Ids de envio (conversa + número) vêm da ROW do lead no harness (fonte confiável),
 * NUNCA do payload do modelo — o cron só carrega o snapshot da promessa (F3-02).
 */
import { z } from 'zod';
import type pg from 'pg';

import { withFields, type Logger } from '../obs/logger';
import type { JobRow } from '../queue/queue';
import { corpoDaMensagem, getLeadContext, type LeadContext } from '../edge/crm/get-lead-context';
import { WahaChannelAdapter } from '../edge/channel/waha-adapter';
import { applySendOutcome, MidiaRecusadaError } from '../edge/crm/send-message';
import { runBeforeSend } from '../guardrails/before-send';
import { loadChannelKnobs } from '../pacing/store';
import { camadaLigada, lerCamadasDaOrg, padraoDoAmbiente } from '../guardrails/camadas-da-org';
import { classifyPromise } from '../guardrails/promise/semantic';
import { scheduleCronJob } from '../cron/scheduler';
import {
  JobSettledError,
  TurnoAdiadoPelaJanelaError,
  ritualBlocks,
  runAgentTurn,
  type InboundTurnDeps,
  type LeadCheckpointRow,
} from './inbound-turn';
import { isLeadInHandoff } from './human-handoff';
import { AgendaPuladoError, MOTIVO_DO_PULO, decidirNoEnvio } from '@/lib/agenda/escolha-no-envio';
import { escolhaDoFluxoPg } from '@/lib/agenda/escolha-no-envio-leitura';
import { protecaoAgendaPg } from '@/lib/agenda/protecao-followup';
import { aplicarPessoaNoComandoAoTurno } from '@/lib/followup/pessoa-no-comando-no-turno';
import { MOTIVO_DO_ADIAMENTO_PELO_RETORNO, retornoQueSeguraOPasso } from '@/lib/followup/retorno-segura-o-fluxo';
import { MARCA_DO_TEXTO_FIXO_DO_FLUXO } from '@/lib/followup/resposta-a-automacao';
import {
  MOTIVO_TEXTO_VAZIO_SEM_VALOR,
  OUTCOME_DO_BLOQUEIO,
  TEXTO_DO_BLOQUEIO,
  TEXTO_DO_PULO,
  conferirAntesDoEnvio,
  dentroDaJanela,
  ehPassoFixoDoFluxo,
  lerConfigDosBloqueios,
  passoFixoIgnoraPausaDaIA,
  proximaAbertura,
  tipoDoPassoDoFluxo,
  type DecisaoDoEnvio,
} from '../../followup/bloqueios-obrigatorios';
import { ERRO_FORA_DAS_24H, ERRO_NUMERO_SEM_WHATSAPP, PULO_NUMERO_SEM_WHATSAPP } from '../edge/crm/send-ledger';
import { fusoDaOrganizacao } from './fuso-da-org';
import { interpolateTemplate, variaveisDesconhecidas, type TemplateContact } from '@/lib/inbox/template-vars';
import { soModeloAprovadoSaiAgora } from '@/lib/channels/janela';
import { isStatusSendable } from '@/lib/channels/meta/template-binding';
import { deriveTemplateContract } from '@/lib/channels/meta/template-contract';
import { renderTemplateBody } from '@/lib/channels/meta/render-template';
import { camposSemValor, nomesDosCampos, valoresDoModelo } from '@/lib/followup/modelo-fora-da-janela';
import { trocarSaudacao, usaSaudacao } from '@/lib/campanhas/renderizador';
import { normalizarIdioma } from '@/lib/i18n/idiomas';
import { fusoUtilizavel } from '@/lib/tempo/fusos';
import { RECHECAGEM_DA_PAUSA_MS, iaPausadaNaOrganizacao } from '@/lib/ai/pausa-geral';
import type { LeadStateRow } from './lead-state';
import { loadReentryTemplate, pickReentryVariant } from './reentry-template';
import {
  classifyFollowupReply,
  planFollowupTiming,
  type EsperaParaPlanejar,
  type PropostaDeEsperaBruta,
} from './followup-flow-classify';
import {
  MOTIVO_DA_ESPERA_DO_PORTEIRO,
  PORTEIRO_HISTORICO_MINIMO,
  PORTEIRO_TOKENS_MINIMOS,
  algumFluxoUsaAEtiqueta,
  etiquetarForaDoPublico,
  lerAConversaAntesDoEnvio,
  porteiroDaInscricao,
  quandoLerDeNovo,
  textoDaRecusaDoPorteiro,
  textoForaDoPublico,
  type VereditoDoPorteiro,
} from './followup-porteiro';
import { provedorSemSaldo } from '../edge/llm/aviso-do-provedor';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/**
 * Payload que o cron enfileira no disparo (F3-02 grava reason/promise/promised_at/
 * context_snapshot). Tolerante: um follow-up de origem futura (re-entrada iniciada
 * pelo sistema, sem promessa registrada) enfileira sem esses campos e ainda roda —
 * acc3 (variante mínima, sem promessa inventada).
 */
export const followupTurnPayloadSchema = z
  .object({
    reason: z.string().optional(),
    promise: z.string().optional(),
    promised_at: z.string().optional(),
    context_snapshot: z.string().nullable().optional(),
    // F3-04: 'template' = re-entrada DETERMINÍSTICA — envia a variante versionada
    // direto pela cadeia de guardrails, sem LLM (custo $0, blueprint). Ausente/'agent'
    // = run normal do agente (comportamento F3-03 intocado).
    // 'retomada' = a equipe devolveu o atendimento ao agente e a última fala é
    // dela (lib/escalacao/retomada-ao-devolver.ts enfileira, porte do upstream
    // #5105). O agente continua de onde a pessoa parou — ver `runRetomadaAoDevolver`.
    mode: z.enum(['agent', 'template', 'retomada']).optional(),
    // Onda 5 (Task 5.1): turno DIRIGIDO POR FLUXO (lib/followup/engine.ts enfileira
    // este payload, campo a campo IDÊNTICO ao FollowupJobRequest.payload de lá).
    // Presente ⇒ ramo guardado em runFlowDrivenTurn; ausente ⇒ comportamento LEGADO
    // (schedule_followup / F3-03 / F3-04) intocado — nem lido.
    followup_enrollment_id: z.string().uuid().optional(),
    node_id: z.string().min(1).optional(),
    purpose: z.enum(['send_message', 'classify', 'plan_timing']).optional(),
    prompt_hint: z.string().optional(),
    /** action mode `text` — enviado pela cadeia de guardrails, sem LLM. */
    fixed_body: z.string().min(1).max(4000).optional(),
    /** Qual redação do passo `text` o engine escolheu (0 = `body`); volta no `sent`. */
    variante: z.number().int().min(0).optional(),
    /** Todas as redações do passo `text` (0 = `body`) — a trava de repetição troca de redação ao adiar. */
    variantes: z.array(z.string().min(1).max(4000)).max(5).optional(),
    /** Adiamentos já gastos pela trava de repetição neste passo. */
    tentativa_repetida: z.number().int().min(0).optional(),
    /** action mode `template` — corpo em `message_templates`. */
    template_id: z.string().uuid().optional(),
    /** action mode `ai_message` — modelo de reserva (`message_templates`), porte de b94446a5c. */
    fallback_template_id: z.string().uuid().optional(),
    /** action mode `media` — item de `media_library_items`; `mode` acima é outra coisa (agent|template). */
    media_id: z.string().uuid().optional(),
    /** Legenda da mídia, já com {{volta}} interpolado pelo engine. */
    media_caption: z.string().max(1024).optional(),
    /**
     * Passos `text`/`media`: o modelo aprovado que sai no lugar do passo quando a
     * janela de 24h fechou num número que só aceita modelo. Valores crus — as
     * variáveis do contato são resolvidas no envio (`prepararModeloDoPasso`).
     */
    modelo_fora_da_janela: z
      .object({ name: z.string().min(1), language: z.string().min(2), values: z.record(z.string(), z.string()) })
      .optional(),
    volta_index: z.number().int().optional(),
    volta_total: z.number().int().optional(),
    classes: z.array(z.string()).optional(),
    hint: z.string().optional(),
    // purpose 'plan_timing': as esperas adaptativas do fluxo inteiro, na ordem.
    waits: z
      .array(
        z.object({
          node_id: z.string().min(1),
          label: z.string(),
          min_ms: z.number().int(),
          max_ms: z.number().int(),
          guidance: z.string().optional(),
        }),
      )
      .optional(),
  })
  .passthrough();

/** Resultado de um turno dirigido por fluxo — espelha `TurnResult` de lib/followup/turn-bridge.ts
 *  (agent-engine não importa followup/* — regra dura de dependência numa direção só). */
export type FollowupFlowTurnResult =
  /** `via`: o passo saiu pelo modelo de reserva porque a IA não conseguiu enviar. */
  /** `porteiro`: primeiro envio de silêncio que saiu sem a leitura da conversa (a leitura falhou de vez) ou depois de a promessa esperar o teto. */
  | { kind: 'sent'; via?: 'modelo_de_reserva'; variante?: number; porteiro?: 'sem_leitura' | 'teto_da_espera' }
  /** `midiaRecusada`: a mídia do passo não pôde sair; a sequência para e a ponte abre o aviso na Central. */
  /** `modeloRecusado`: fora das 24h, o modelo aprovado do passo não pôde sair — idem. */
  | { kind: 'skipped'; reason: string; outcome?: 'converted' | 'replied' | 'exhausted' | 'opted_out' | 'handoff'; midiaRecusada?: true; modeloRecusado?: true }
  | { kind: 'pulado'; reason: string }
  | { kind: 'classified'; class: string }
  /** Classificar sem resposta ao envio do fluxo: nada a concluir, só o rastro da espera. */
  | { kind: 'awaiting_reply' }
  /** O envio ficou estacionado até `until` (janela fechada) — nem saiu, nem foi recusado. `motivo`: a frase do porteiro que adiou. */
  | { kind: 'deferred'; until: Date; reason: string; motivo?: string }
  | { kind: 'planned'; propostas: PropostaDeEsperaBruta[]; modelo: string };

/**
 * `InboundTurnDeps` + o callback que fecha o turno dirigido por fluxo de volta
 * no enrollment. Ausente (deps antigo, sem o campo) ⇒ o ramo de fluxo lança um
 * erro claro em vez de silenciosamente não persistir nada — falha alto e cedo,
 * nunca um turno "concluído" que a ponte nunca soube que aconteceu.
 */
export interface FollowupTurnDeps extends InboundTurnDeps {
  completeFollowupTurn?: (
    pool: pg.Pool,
    input: { organizationId: string; enrollmentId: string; nodeId: string; jobId?: string; jobClaim?:JobClaim; result: FollowupFlowTurnResult },
  ) => Promise<void>;
}

/** Duração humana pt-br do intervalo desde a última resposta — só ordem de grandeza. */
function humanizeElapsed(ms: number): string {
  if (ms >= DAY_MS) {
    const days = Math.floor(ms / DAY_MS);
    return days === 1 ? '1 dia' : `${days} dias`;
  }
  if (ms >= HOUR_MS) {
    const hours = Math.floor(ms / HOUR_MS);
    return hours === 1 ? '1 hora' : `${hours} horas`;
  }
  return 'menos de uma hora';
}

/**
 * Bloco temporal de re-entrada. Com promessa → variante completa; sem promessa →
 * variante mínima coerente (acc3), nunca uma promessa inventada. O delta N dias é
 * medido do `now` (clock do run) até a última resposta do lead (última inbound do
 * contexto); sem inbound no contexto, cai numa abertura de retomada sem delta.
 */
export function buildTemporalBlock(input: {
  now: Date;
  reason?: string | undefined;
  promise?: string | undefined;
  promisedAt?: string | undefined;
  lastInbound: { body: string; sentAt: string } | null;
}): string {
  const parts: string[] = [];

  if (input.lastInbound !== null) {
    const elapsedMs = input.now.getTime() - Date.parse(input.lastInbound.sentAt);
    parts.push(
      Number.isNaN(elapsedMs)
        ? 'Você está retomando o contato com o lead após o intervalo combinado.'
        : `Passaram ${humanizeElapsed(Math.max(0, elapsedMs))} desde a última resposta do lead.`,
    );
  } else {
    parts.push('Você está retomando o contato com o lead; não há resposta recente registrada na conversa.');
  }

  const promise = input.promise?.trim();
  if (promise) {
    parts.push(
      input.promisedAt ? `Você prometeu: ${promise} (para ${input.promisedAt}).` : `Você prometeu: ${promise}.`,
    );
  }

  const reason = input.reason?.trim();
  if (reason) {
    parts.push(`Motivo do follow-up: ${reason}.`);
  }

  if (input.lastInbound !== null) {
    parts.push(`A última coisa que o lead disse foi: "${input.lastInbound.body}".`);
  }

  return parts.join(' ');
}

/** Abertura do follow-up: bloco temporal no topo do sufixo + o ritual padrão. */
function buildFollowupOpeningMessage(
  temporalBlock: string,
  previous: LeadCheckpointRow | null,
  leadState: LeadStateRow | null,
  context: LeadContext,
  notesIndexBlock: string,
  projeta = false,
): string {
  return [
    'Follow-up agendado: você havia combinado retornar a este lead — NÃO houve nova mensagem dele desde então.',
    '',
    '## Contexto temporal do follow-up',
    temporalBlock,
    '',
    ...ritualBlocks(previous, leadState, context, notesIndexBlock, projeta),
    '',
    'Retome a conversa com naturalidade usando a tool send_message — NUNCA escreva a resposta como texto direto',
    '(texto fora de tool é descartado pelo runtime). Use get_lead_context se precisar reler o contexto.',
    'Houve avanço REAL no funil neste turno? Marque-o com update_lead_state (só o próximo estágio válido).',
    'Aprendeu algo durável sobre o lead? Salve com save_lead_note (a headline entra no índice de memória).',
  ].join('\n');
}

/** Última mensagem inbound do contexto (a "última coisa que o lead disse" — Z). */
function lastInboundOf(context: LeadContext): { body: string; sentAt: string } | null {
  for (let i = context.messages.length - 1; i >= 0; i -= 1) {
    const m = context.messages[i]!;
    if (m.direction === 'inbound') {
      return { body: m.body, sentAt: m.sent_at };
    }
  }
  return null;
}

/**
 * A última inbound, mas SÓ se veio depois da última outbound — "nada de novo
 * desde a última vez que falamos" vira `null` (onda 5: o classify SÓ tem algo
 * pra classificar quando o lead respondeu DEPOIS do nosso último envio).
 */
function lastInboundSinceLastOutbound(context: LeadContext): string | null {
  let lastOutboundAt: number | null = null;
  for (const m of context.messages) {
    if (m.direction === 'outbound') lastOutboundAt = Date.parse(m.sent_at);
  }
  for (let i = context.messages.length - 1; i >= 0; i -= 1) {
    const m = context.messages[i]!;
    if (m.direction === 'inbound') {
      const at = Date.parse(m.sent_at);
      return lastOutboundAt === null || at > lastOutboundAt ? m.body : null;
    }
  }
  return null;
}

/**
 * Quando o fluxo fechou o seu último envio (`action_sent`): o marco a partir do
 * qual o que o lead escreve é RESPOSTA ao fluxo. `null` quando o fluxo ainda não
 * mandou nada (classificar logo depois do acionamento).
 */
async function envioDoFluxoFechadoEm(pool: pg.Pool, orgId: string, enrollmentId: string): Promise<Date | null> {
  const { rows } = await pool.query<{ fechado_em: Date | null }>(
    `select max(created_at) as fechado_em from followup_enrollment_events
      where organization_id = $1 and enrollment_id = $2 and event_type = 'action_sent'`,
    [orgId, enrollmentId],
  );
  return rows[0]?.fechado_em ?? null;
}

/**
 * A resposta do lead ao envio DO FLUXO: a última inbound com texto depois da
 * mensagem que o fluxo mandou, mesmo que o agente ou uma pessoa tenha
 * respondido no meio. "Depois do último outbound de qualquer um" perdia o caso
 * comum numa organização com agente ativo: o lead responde, o agente responde
 * antes do job de classificar, e o fluxo saía por "sem resposta".
 *
 * A mensagem do fluxo é o último outbound até `envioFechadoEm` (o passo de envio
 * fecha DEPOIS de a mensagem sair). A POSIÇÃO no histórico decide, não o
 * horário: `sent_at` aqui vem truncado no segundo.
 *
 * ponytail: se a mensagem do fluxo saiu da janela do histórico (`historyLimit`),
 * vale o horário, no segundo.
 *
 * Porte de melgarafael/DeskcommCRM #1766 (0d231b5a0a).
 */
function respostaAoEnvioDoFluxo(context: LeadContext, envioFechadoEm: Date): string | null {
  const limite = envioFechadoEm.getTime();
  const envio = context.messages.findLastIndex((m) => m.direction === 'outbound' && Date.parse(m.sent_at) <= limite);
  const piso = Math.floor(limite / 1000) * 1000;
  const resposta = context.messages
    .slice(envio + 1)
    .findLast((m) => m.direction === 'inbound' && m.body.trim() !== '' && (envio >= 0 || Date.parse(m.sent_at) >= piso));
  return resposta?.body ?? null;
}

/**
 * Handler de `followup_turn` para o registry do daemon (main.ts). Resolve os ids de
 * envio da row do lead (nunca do payload) e injeta o bloco temporal no sufixo antes
 * de delegar ao núcleo compartilhado do run (runAgentTurn).
 */
export function createFollowupTurnHandler(deps: FollowupTurnDeps) {
  return async (job: JobRow, pool: pg.Pool, ctx: { workerId: string }): Promise<void> => {
    const tenantId = job.organization_id;
    const leadId = job.contact_id;
    if (leadId === null) {
      throw new Error('job followup_turn sem contact_id — o CHECK da fila deveria impedir');
    }
    const payload = followupTurnPayloadSchema.parse(job.payload);

    const boundary = parseServiceBoundary(job.payload.service_boundary);
    await requireCurrentServiceBoundary(pool, boundary);
    const { rows: targetRows } = await pool.query<{ channel_session_id: string; archived_at: string | null }>(
      `select c.channel_session_id, to_jsonb(cs)->>'archived_at' as archived_at from conversations c
       join channel_sessions cs on cs.id=c.channel_session_id and cs.organization_id=c.organization_id
       where c.organization_id=$1 and c.id=$2 and c.contact_id=$3`,
      [tenantId, boundary!.conversation_id, leadId]);
    if (!targetRows[0]) throw new Error('conversa de origem indisponível');
    if (targetRows[0].archived_at) throw new Error('canal arquivado');
    const target: ReentrySendTarget = { tenantId, leadId, conversationId: boundary!.conversation_id, channelSessionId: targetRows[0]!.channel_session_id };

    // A INSCRIÇÃO PRECISA ESTAR VIVA ANTES DE QUALQUER EFEITO: existente, no
    // MESMO nó, e em estado que anda (`active`/`waiting_reply`). O turno
    // enfileirado sobrevive ao fluxo (apagar o fluxo, o passo andar antes de um
    // turno reagendado rodar); `conferirAntesDoEnvio` olha o status mas não o
    // nó, e a ponte só confere DEPOIS do envio. Fora disso o turno termina sem
    // tocar a cadeia; o worker fecha o job como `done`.
    // Porte de melgarafael/DeskcommCRM #2261 (7b34733fee).
    if (payload.followup_enrollment_id !== undefined && payload.node_id !== undefined) {
      // PESSOA NO COMANDO: a política de handoff do fluxo vale também para a
      // conversa assumida à mão, que não emite `ai.handoff_triggered`. Com
      // `pause` o passo é ADIADO e confere de novo (o mesmo `deferred` da janela
      // de envio, abaixo); cancelada, a inscrição cai no descarte logo abaixo.
      if (payload.purpose === 'send_message') {
        const agora = (deps.clock ?? ((): Date => new Date()))();
        const pessoa = await aplicarPessoaNoComandoAoTurno(
          pool,
          {
            organizationId: tenantId,
            enrollmentId: payload.followup_enrollment_id,
            nodeId: payload.node_id,
            contactId: leadId,
          },
          agora,
        );
        if (pessoa !== null) {
          withFields(deps.log, {
            job_id: job.id,
            tenant_id: tenantId,
            lead_id: leadId,
            enrollment_id: payload.followup_enrollment_id,
          }).info('turno de fluxo não fala por cima de quem assumiu a conversa', {
            inscricao: pessoa.kind,
            ...(pessoa.kind === 'adiada' ? { next_run_at: pessoa.ate.toISOString() } : {}),
          });
        }
        if (pessoa?.kind === 'adiada') {
          const complete = deps.completeFollowupTurn;
          if (!complete) {
            throw new Error(
              'passo adiado por pessoa no comando sem completeFollowupTurn — o enrollment não saberia do adiamento',
            );
          }
          await rescheduleReentry(pool, { tenantId, leadId, jobId: job.id, at: pessoa.ate, payload: job.payload });
          await complete(pool, {
            jobId: job.id,
            jobClaim: claimOfJob(job),
            organizationId: tenantId,
            enrollmentId: payload.followup_enrollment_id,
            nodeId: payload.node_id,
            result: { kind: 'deferred', until: pessoa.ate, reason: 'pessoa_no_comando' },
          });
          return;
        }
      }
      const { rows: inscricaoRows } = await pool.query<{ current_node_id: string; status: string }>(
        `select current_node_id, status from followup_enrollments where organization_id = $1 and id = $2 limit 1`,
        [tenantId, payload.followup_enrollment_id],
      );
      const inscricao = inscricaoRows[0];
      const viva =
        inscricao !== undefined &&
        inscricao.current_node_id === payload.node_id &&
        (inscricao.status === 'active' || inscricao.status === 'waiting_reply');
      if (!viva) {
        withFields(deps.log, {
          job_id: job.id,
          tenant_id: tenantId,
          lead_id: leadId,
          enrollment_id: payload.followup_enrollment_id,
        }).info('turno de fluxo descartado: a inscrição não está mais viva', {
          motivo: inscricao === undefined ? 'inscricao_ausente' : 'fora_do_no_ou_encerrada',
          status: inscricao?.status ?? null,
          no_do_payload: payload.node_id,
          no_atual: inscricao?.current_node_id ?? null,
        });
        // O DESCARTE DURANTE A PAUSA NÃO PODE SER SILÊNCIO. Pausada
        // (`paused_handoff` do handoff humano, `paused_manual` da intervenção)
        // a inscrição segue viva no MESMO nó e tem quem a retome. Sem rastro, o
        // último evento da estadia continua sendo o `turn_enqueued` deste job:
        // na retomada o motor lê "turno em voo", só recheca, e o dead-man marca
        // `dead` com `action_turn_never_completed`. `turn_discarded` faz o motor
        // enfileirar um turno novo (`turnoDaAcaoDescartado`). A chave termina em
        // `:descartado`, não em `:<n>`: não conta como passo em
        // `fn_followup_job_current` e não é barrada por `fn_followup_generation_write`.
        // Porte de melgarafael/DeskcommCRM #2277 (0c13b573e8).
        if (
          inscricao !== undefined &&
          inscricao.current_node_id === payload.node_id &&
          (inscricao.status === 'paused_handoff' || inscricao.status === 'paused_manual') &&
          payload.purpose === 'send_message'
        ) {
          const chaveDoPasso =
            typeof job.payload.source_step_key === 'string' && job.payload.source_step_key !== ''
              ? job.payload.source_step_key
              : job.id;
          await pool.query(
            `insert into followup_enrollment_events
               (organization_id, enrollment_id, node_id, event_type, payload, idempotency_key)
             values ($1, $2, $3, 'turn_discarded', $4, $5)
             on conflict (enrollment_id, idempotency_key) where idempotency_key is not null do nothing`,
            [
              tenantId,
              payload.followup_enrollment_id,
              payload.node_id,
              { job_id: job.id, motivo: 'inscricao_pausada' },
              `${chaveDoPasso}:descartado`,
            ],
          );
        }
        return;
      }
    }

    const clock = deps.clock ?? ((): Date => new Date());

    // Onda 5 (Task 5.1): turno DIRIGIDO POR FLUXO — guard exclusivo, nunca cai nos
    // caminhos legados abaixo (F3-03/F3-04 seguem intocados quando o campo falta).
    if (payload.followup_enrollment_id !== undefined) {
      await runFlowDrivenTurn(deps, job, pool, ctx, clock, target, {
        enrollmentId: payload.followup_enrollment_id,
        nodeId: payload.node_id,
        purpose: payload.purpose,
        promptHint: payload.prompt_hint,
        fixedBody: payload.fixed_body,
        variante: payload.variante,
        variantes: payload.variantes,
        tentativaRepetida: payload.tentativa_repetida ?? 0,
        templateId: payload.template_id,
        fallbackTemplateId: payload.fallback_template_id,
        mediaId: payload.media_id,
        mediaCaption: payload.media_caption,
        modeloForaDaJanela: payload.modelo_fora_da_janela,
        voltaIndex: payload.volta_index,
        voltaTotal: payload.volta_total,
        classes: payload.classes,
        hint: payload.hint,
        waits: payload.waits,
      });
      return;
    }

    // Retorno agendado (sem fluxo) respeita o "Horário de envio" da organização,
    // como os fluxos: fora dele, adia para a próxima abertura — nunca descarta.
    // Configuração ilegível não cala o retorno (os fluxos falham fechados em
    // `conferirAntesDoEnvio`; aqui a janela é camada nova sobre um envio que já saía).
    const abertura = await aberturaDoHorarioDeEnvio(pool, tenantId, clock());
    if (abertura !== null) {
      await rescheduleReentry(pool, { tenantId, leadId, jobId: job.id, at: abertura, payload: job.payload });
      withFields(deps.log, { job_id: job.id, tenant_id: tenantId, lead_id: leadId }).info(
        'retorno agendado adiado para o horário de envio da organização (ou a IA pausada no Início)',
        { next_run_at: abertura.toISOString() },
      );
      return;
    }

    // Retomar ao devolver: continua o que a equipe começou. Caminho próprio
    // porque a abertura de follow-up ("NÃO houve nova mensagem dele desde
    // então", o bloco temporal) contaria ao modelo uma história errada. Vem
    // DEPOIS do horário de envio acima: fora dele, a retomada espera a abertura
    // e confere tudo de novo quando rodar.
    if (payload.mode === 'retomada') {
      await runRetomadaAoDevolver(deps, job, pool, ctx, target);
      return;
    }

    // F3-04: caminho determinístico ($0) — envia o template versionado direto pela
    // cadeia de guardrails, sem chamar o modelo. É um CAMINHO ADICIONAL: o run do
    // agente (abaixo) segue intocado quando o modo não é 'template'.
    if (payload.mode === 'template') {
      await runDeterministicReentry(deps, job, pool, ctx, clock, {
        tenantId,
        leadId,
        channelSessionId: target.channelSessionId,
        conversationId: target.conversationId,
      });
      return;
    }

    await runAgentTurn(deps, job, pool, ctx, {
      channelSessionId: target.channelSessionId,
      conversationId: target.conversationId,
      buildOpening: ({ previous, leadState, context, notesIndexBlock, projeta }) => {
        const temporalBlock = buildTemporalBlock({
          now: clock(),
          reason: payload.reason,
          promise: payload.promise,
          promisedAt: payload.promised_at,
          lastInbound: lastInboundOf(context),
        });
        return buildFollowupOpeningMessage(temporalBlock, previous, leadState, context, notesIndexBlock, projeta);
      },
    });
  };
}

/** Quantas mensagens do fim da conversa o turno de retomada lê para achar as falas da equipe. */
const FALAS_DA_EQUIPE_LIDAS = 8;

/**
 * Abertura do turno de RETOMADA (retomar ao devolver): a equipe atendeu, a
 * última fala é dela, e o atendimento voltou ao agente. As falas vão na
 * íntegra porque é delas que o agente continua (o orçamento que a pessoa
 * mandou, a condição que ela ofereceu) — o resumo do checkpoint conta o que foi
 * decidido, não o que foi dito. Exportada PURA para teste.
 */
export function buildRetomadaOpeningMessage(
  falasDaEquipe: readonly string[],
  previous: LeadCheckpointRow | null,
  leadState: LeadStateRow | null,
  context: LeadContext,
  notesIndexBlock: string,
  projeta = false,
): string {
  const falas = falasDaEquipe
    .map((t) => t.trim())
    .filter((t) => t !== '')
    .map((t) => `- "${t}"`);
  return [
    'Retomada após atendimento da equipe: uma pessoa da equipe atendeu este cliente e acabou de devolver o atendimento a você.',
    'A última mensagem da conversa é da equipe — o cliente ainda NÃO respondeu a ela.',
    '',
    '## O que a equipe acabou de enviar ao cliente',
    ...(falas.length > 0 ? falas : ['(a equipe enviou um arquivo ou mídia sem texto — veja no histórico)']),
    '',
    ...ritualBlocks(previous, leadState, context, notesIndexBlock, projeta),
    '',
    'Continue o atendimento a partir do que a equipe enviou, seguindo as suas instruções (por exemplo: confirmar',
    'se o cliente recebeu e conduzir ao próximo passo). NÃO repita o que a equipe já disse e não se apresente de novo.',
    'Responda usando a tool send_message — NUNCA escreva a resposta como texto direto',
    '(texto fora de tool é descartado pelo runtime). Use get_lead_context se precisar reler o contexto.',
    'Houve avanço REAL no funil neste turno? Marque-o com update_lead_state (só o próximo estágio válido).',
    'Aprendeu algo durável sobre o lead? Salve com save_lead_note (a headline entra no índice de memória).',
  ].join('\n');
}

/**
 * Turno de RETOMADA. O consumidor do evento já decidiu enfileirar, mas entre a
 * decisão e este instante o mundo pode ter andado — e falar por cima seria o
 * defeito que a opção existe para evitar. Então confere DE NOVO, com a mesma
 * régua (`lib/escalacao/fala-da-equipe.ts`):
 *
 *   - a última fala ainda é da equipe? Se o cliente escreveu, o turno de
 *     resposta normal responde; se a IA ou um fluxo já falou, não há o que
 *     retomar. Nos dois casos, no-op sem gastar modelo;
 *   - nasceu um follow-up vivo para o contato? Uma voz só: ele fala.
 *
 * O resto dos portões é do núcleo (`runAgentTurn`) e da cadeia de envio:
 * passagem para humano/`force_human`, elegibilidade, a pessoa no comando bolha a
 * bolha e o veto do before-send. A fronteira de atendimento e o horário de envio
 * já foram conferidos no topo do handler.
 */
async function runRetomadaAoDevolver(
  deps: FollowupTurnDeps,
  job: JobRow,
  pool: pg.Pool,
  ctx: { workerId: string },
  target: ReentrySendTarget,
): Promise<void> {
  const runLog = withFields(deps.log, { job_id: job.id, tenant_id: target.tenantId, lead_id: target.leadId });
  const { rows } = await pool.query<{
    direction: string;
    sent_via: string | null;
    metadata: unknown;
    type: string;
    body: string | null;
    media_url: string | null;
    media_storage_path: string | null;
    media_derived_text: string | null;
  }>(
    `select direction, sent_via, metadata, type, body, media_url, media_storage_path, media_derived_text
       from messages
      where organization_id = $1 and conversation_id = $2
      order by coalesce(sent_at, created_at) desc, created_at desc, id desc
      limit $3`,
    [target.tenantId, target.conversationId, FALAS_DA_EQUIPE_LIDAS],
  );
  if (!ultimaFalaEDaEquipe(rows[0])) {
    runLog.info('retomada no-op — a última fala já não é da equipe', {
      ultima_direcao: rows[0]?.direction ?? null,
      ultimo_envio: rows[0]?.sent_via ?? null,
    });
    return;
  }
  const { rows: vivos } = await pool.query<{ id: string }>(
    `select id from followup_enrollments
      where organization_id = $1 and contact_id = $2
        and status in ('active','waiting_reply','paused_handoff','paused_manual')
      limit 1`,
    [target.tenantId, target.leadId],
  );
  if (vivos.length > 0) {
    runLog.info('retomada no-op — há follow-up vivo para o contato (uma voz só)', {
      enrollment_id: vivos[0]!.id,
    });
    return;
  }
  const falas = falasDaEquipeNoFim(rows).map((m) => corpoDaMensagem(m));
  await runAgentTurn(deps, job, pool, ctx, {
    channelSessionId: target.channelSessionId,
    conversationId: target.conversationId,
    buildOpening: ({ previous, leadState, context, notesIndexBlock, projeta }) =>
      buildRetomadaOpeningMessage(falas, previous, leadState, context, notesIndexBlock, projeta),
  });
}

interface ReentrySendTarget {
  tenantId: string;
  leadId: string;
  channelSessionId: string;
  conversationId: string;
}

/**
 * Onda 5 (Task 5.1) — turno dirigido por fluxo (`payload.followup_enrollment_id`
 * presente). Roteia pelos 3 `purpose` que `lib/followup/node-handlers.ts` pode
 * pedir; ao terminar, chama `deps.completeFollowupTurn` (injetado — a ponte de
 * verdade vive em `lib/followup/turn-bridge.ts`, que este arquivo NUNCA importa:
 * agent-engine não conhece followup/*, só o callback).
 */
async function runFlowDrivenTurn(
  deps: FollowupTurnDeps,
  job: JobRow,
  pool: pg.Pool,
  ctx: { workerId: string },
  clock: () => Date,
  target: ReentrySendTarget,
  input: {
    enrollmentId: string;
    nodeId: string | undefined;
    purpose: 'send_message' | 'classify' | 'plan_timing' | undefined;
    promptHint: string | undefined;
    fixedBody: string | undefined;
    variante: number | undefined;
    variantes: string[] | undefined;
    tentativaRepetida: number;
    templateId: string | undefined;
    fallbackTemplateId: string | undefined;
    mediaId: string | undefined;
    mediaCaption: string | undefined;
    modeloForaDaJanela: ModeloDoEnvio | undefined;
    voltaIndex: number | undefined;
    voltaTotal: number | undefined;
    classes: string[] | undefined;
    hint: string | undefined;
    waits: EsperaParaPlanejar[] | undefined;
  },
): Promise<void> {
  if (input.nodeId === undefined || input.purpose === undefined) {
    throw new Error('followup_turn dirigido por fluxo sem node_id/purpose no payload — payload do engine incompleto');
  }
  const complete = deps.completeFollowupTurn;
  if (!complete) {
    throw new Error(
      'followup_turn dirigido por fluxo sem completeFollowupTurn nos deps do handler — a ponte não foi injetada na wiring (workers/agent-worker/main.ts)',
    );
  }
  const { enrollmentId, nodeId } = input;
  const runLog = withFields(deps.log, { job_id: job.id, tenant_id: target.tenantId, lead_id: target.leadId, enrollment_id: enrollmentId });

  if (input.purpose === 'send_message') {
    // ── BLOQUEIOS OBRIGATÓRIOS (migration 0263) ─────────────────────────────
    //
    // Conferidos AQUI, no último ponto antes dos dois caminhos de envio (texto
    // fixo e turno do agente), relendo o banco agora — nunca confiando no que o
    // tick do fluxo viu quando enfileirou. Não dependem da supervisão ter rodado.
    // Falha fechada: sem conseguir conferir, não envia. É a MESMA decisão do
    // atalho do texto fixo (`lib/followup/enviar-texto-fixo.ts`).
    // Texto fixo, modelo e mídia são do operador; sem corpo pronto, o modelo
    // escreve. O `force_human` do contato cala só o segundo (ver `TipoDoPasso`).
    const bloqueio = await conferirAntesDoEnvio(
      pool,
      { organizationId: target.tenantId, contactId: target.leadId, conversationId: target.conversationId, enrollmentId },
      clock(),
      tipoDoPassoDoFluxo(job.payload),
    );
    // Aplica um veredito que não envia — o mesmo para o passo e para a reserva.
    const aplicarBloqueio = async (b: Exclude<DecisaoDoEnvio, { envia: true }>): Promise<void> => {
      runLog.info('envio do fluxo barrado por bloqueio obrigatório', { motivo: b.motivo });
      if ('pula' in b) {
        // Pula ESTE passo e o fluxo segue: nem cancela, nem reagenda, nem reenvia.
        await complete(pool, {
          jobId: job.id,
          jobClaim: claimOfJob(job),
          organizationId: target.tenantId,
          enrollmentId,
          nodeId,
          result: { kind: 'pulado', reason: TEXTO_DO_PULO[b.motivo] },
        });
        return;
      }
      if ('adiarPara' in b) {
        await rescheduleReentry(pool, {
          tenantId: target.tenantId,
          leadId: target.leadId,
          jobId: job.id,
          at: b.adiarPara,
          payload: job.payload,
        });
        // O adiamento VOLTA para o enrollment. Sem isto o motor lia a espera
        // como worker morto e marcava `dead` em ~11h (porte do upstream 092081b61).
        await complete(pool, {
          jobId: job.id,
          jobClaim: claimOfJob(job),
          organizationId: target.tenantId,
          enrollmentId,
          nodeId,
          result: { kind: 'deferred', until: b.adiarPara, reason: b.motivo },
        });
        return;
      }
      if (b.invalida) {
        // Invalida a sequência pela MESMA porta que o envio recusado já usa: o
        // `skipped` cancela a inscrição com o motivo, idempotente por passo.
        const outcome = OUTCOME_DO_BLOQUEIO[b.motivo];
        await complete(pool, {
          jobId: job.id,
          jobClaim: claimOfJob(job),
          organizationId: target.tenantId,
          enrollmentId,
          nodeId,
          result: { kind: 'skipped', reason: TEXTO_DO_BLOQUEIO[b.motivo], ...(outcome ? { outcome } : {}) },
        });
        return;
      }
      if (b.motivo === 'inscricao_encerrada') return;
      // Não verificável / configuração inválida: não envia e NÃO some — o erro
      // devolve o job à fila; esgotadas as tentativas, o `job_dead` abre o aviso
      // na Central com este motivo.
      throw new Error(TEXTO_DO_BLOQUEIO[b.motivo]);
    };
    if (!bloqueio.envia) {
      await aplicarBloqueio(bloqueio);
      return;
    }

    // #3813 (portado do original) — O PULO PELA AGENDA ACONTECE ANTES DE
    // QUALQUER GASTO, E TEM NOME. A escolha do FLUXO (`quando_ha_compromisso`
    // na configuração publicada do follow-up) vale aqui como no caminho inline
    // (`enviar-texto-fixo.ts`). A leitura da proteção só é paga por quem pode
    // pular: em `adiar` (padrão) e `enviar` a decisão nunca é `pular`, então o
    // caminho de hoje não muda nem custa uma consulta a mais.
    const pularPelaAgenda = async (appointmentId: string | null, naGuarda: boolean): Promise<void> => {
      runLog.info(
        naGuarda
          ? 'passo do fluxo pulado na guarda do envio: o contato tem horário marcado'
          : 'passo do fluxo pulado: o contato tem horário marcado',
        { motivo: MOTIVO_DO_PULO, appointment_id: appointmentId, node_id: nodeId },
      );
      await complete(pool, {
        jobId: job.id,
        jobClaim: claimOfJob(job),
        organizationId: target.tenantId,
        enrollmentId,
        nodeId,
        result: { kind: 'skipped', reason: MOTIVO_DO_PULO },
      });
    };
    const escolhaDaAgenda = await escolhaDoFluxoPg(pool, target.tenantId, enrollmentId);
    if (escolhaDaAgenda === 'nao_enviar') {
      const decisaoDaAgenda = decidirNoEnvio(
        await protecaoAgendaPg(pool, target.tenantId, target.leadId, clock()),
        escolhaDaAgenda,
      );
      if (decisaoDaAgenda.acao === 'pular') {
        await pularPelaAgenda(decisaoDaAgenda.appointment_id, false);
        return;
      }
    }

    // O RETORNO FALA PRIMEIRO TAMBÉM AQUI (`retorno-segura-o-fluxo.ts`). O passo
    // adiado (espera do porteiro, janela fechada) volta pelo cron direto a este
    // turno, sem passar pelo `held_by_return` do motor: sem isto, o retorno que o
    // agente agendou durante a espera e o passo saíam os dois. Antes do porteiro,
    // que é leitura paga. Mesmo adiamento da janela: a volta é re-agendada com o
    // job preso e o passo fecha como adiado.
    const seguraAte = await retornoQueSeguraOPasso(pool, { organizationId: target.tenantId, enrollmentId, jobId: job.id }, clock());
    if (seguraAte !== null) {
      const ate = new Date(seguraAte);
      runLog.info('passo do fluxo segurado por um retorno agendado', { ate: seguraAte });
      await rescheduleReentry(pool, { tenantId: target.tenantId, leadId: target.leadId, jobId: job.id, at: ate, payload: job.payload });
      await complete(pool, {
        jobId: job.id,
        jobClaim: claimOfJob(job),
        organizationId: target.tenantId,
        enrollmentId,
        nodeId,
        result: { kind: 'deferred', until: ate, reason: MOTIVO_DO_ADIAMENTO_PELO_RETORNO },
      });
      return;
    }

    // O PORTEIRO: o primeiro envio de um follow-up de silêncio lê a conversa
    // antes de sair (`followup-porteiro.ts`). Recusa encerra a inscrição com o
    // motivo; leitura que falhou de vez deixa o passo sair, marcado no evento.
    const porteiro = await porteiroDoPrimeiroEnvio(deps, job, pool, clock, target, enrollmentId, runLog);
    if (porteiro.kind === 'recusa') {
      await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'skipped', reason: porteiro.reason } });
      return;
    }
    if (porteiro.kind === 'espera') {
      // Promessa no prazo: o MESMO adiamento da janela de horário. O job volta
      // na hora combinada e o porteiro lê a conversa de novo (ainda é o primeiro envio).
      await rescheduleReentry(pool, { tenantId: target.tenantId, leadId: target.leadId, jobId: job.id, at: porteiro.ate, payload: job.payload });
      await complete(pool, {
        jobId: job.id,
        jobClaim: claimOfJob(job),
        organizationId: target.tenantId,
        enrollmentId,
        nodeId,
        result: { kind: 'deferred', until: porteiro.ate, reason: MOTIVO_DA_ESPERA_DO_PORTEIRO, motivo: porteiro.motivo },
      });
      return;
    }
    const marcaDoPorteiro =
      porteiro.kind === 'sem_leitura'
        ? ({ porteiro: 'sem_leitura' } as const)
        : porteiro.kind === 'teto'
          ? ({ porteiro: 'teto_da_espera' } as const)
          : {};

    // FORA DAS 24h NUM NÚMERO QUE SÓ ACEITA MODELO, o passo fixo com modelo
    // configurado sai pelo modelo (com a foto do passo no cabeçalho). Dentro da
    // janela, ou sem modelo no passo, nada muda: sai o texto/mídia de sempre e a
    // cadeia decide como decidia. O modelo que não pode sair (não aprovado,
    // campo sem valor) NÃO vira texto livre: a sequência para e a Central avisa.
    let modelo: { corpo: string; template: ModeloDoEnvio } | undefined;
    if (input.modeloForaDaJanela !== undefined && (await soModeloSaiAgora(pool, target, clock()))) {
      const pronto = await prepararModeloDoPasso(pool, target, input.modeloForaDaJanela, input, runLog, clock());
      if ('recusa' in pronto) {
        runLog.info('modelo do passo recusado fora das 24h — sequência encerrada', { node_id: nodeId });
        await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'skipped', reason: pronto.recusa, modeloRecusado: true } });
        return;
      }
      modelo = pronto;
    }

    // Passo de mídia: a legenda é o corpo (pode ficar vazia — a mídia sai sozinha).
    const doPasso =
      modelo === undefined && input.mediaId === undefined
        ? await resolveFlowSendBody(pool, target.tenantId, target.leadId, input, runLog, clock())
        : null;
    const body =
      modelo !== undefined
        ? modelo.corpo
        : input.mediaId !== undefined
          ? await interpolarVariaveisDoContato(pool, target.tenantId, target.leadId, input.mediaCaption ?? '', runLog, clock())
          : (doPasso?.body ?? null);
    // As imagens da Resposta rápida escolhida no passo (modo Modelo). Vazio no texto fixo.
    const imagensDaResposta = doPasso?.imagens ?? [];
    if (body === '' && input.mediaId === undefined && imagensDaResposta.length === 0) {
      await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'pulado', reason: MOTIVO_TEXTO_VAZIO_SEM_VALOR } });
      return;
    }
    if (body !== null) {
      // Texto do operador: sem camada semântica (ver o cabeçalho de sendFixedOutbound).
      let sent: Awaited<ReturnType<typeof sendFixedOutbound>>;
      try {
        sent = await sendFixedOutbound(deps, job, pool, ctx, clock, target, body, false, 1, input.mediaId, modelo?.template, imagensDaResposta);
      } catch (err) {
        // #3813 — CORRIDA: o compromisso nasceu entre a leitura acima e o envio,
        // e a guarda do envio pulou por `nao_enviar`. O desfecho continua sendo
        // o PULO NOMEADO, não falha de job.
        if (!(err instanceof AgendaPuladoError)) throw err;
        await pularPelaAgenda(err.protection.appointment_id, true);
        return;
      }
      // Os QUATRO desfechos voltam para o enrollment. O adiado era o que não
      // voltava, e o silêncio custava o enrollment inteiro (dead-man de ~11h).
      if (typeof sent === 'object') {
        await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: sent });
      } else if (sent === 'sent') {
        await complete(pool, { jobId:job.id,jobClaim:claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'sent', ...marcaDoPorteiro, ...(input.variante !== undefined ? { variante: input.variante } : {}) } });
      } else if (sent === 'pulado') {
        await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'pulado', reason: TEXTO_DO_BLOQUEIO.fora_das_24h_do_instagram } });
      } else if (sent === 'repetido' && input.tentativaRepetida < MAX_ADIAMENTOS_POR_REPETICAO) {
        // Só a trava de repetição vetou: o texto do operador é legítimo, o que
        // pesou foi sair junto com cópias quase iguais (etapa ancorada no dia →
        // todos às 08:00). Cancelar custava o resto do fluxo. Adia com
        // espalhamento e, havendo variantes, tenta a redação seguinte. A janela
        // continua valendo: o job adiado passa de novo pela cadeia inteira.
        const until = new Date(clock().getTime() + atrasoDaRepeticao());
        const opcoes = input.variantes;
        const proxima = opcoes && opcoes.length > 1 && input.variante !== undefined ? (input.variante + 1) % opcoes.length : undefined;
        await rescheduleReentry(pool, {
          tenantId: target.tenantId,
          leadId: target.leadId,
          jobId: job.id,
          at: until,
          payload: {
            ...job.payload,
            tentativa_repetida: input.tentativaRepetida + 1,
            ...(proxima !== undefined ? { fixed_body: opcoes![proxima], variante: proxima } : {}),
          },
        });
        runLog.info('passo do fluxo adiado pela trava de repetição', { node_id: nodeId, tentativa: input.tentativaRepetida + 1, ate: until.toISOString() });
        await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'deferred', until, reason: 'mass_identical' } });
      } else if(sent === 'skipped' || sent === 'repetido') {
        await complete(pool,{jobId:job.id,jobClaim:claimOfJob(job),organizationId:target.tenantId,enrollmentId,nodeId,result:{kind:'skipped',reason:MOTIVO_ENVIO_VETADO}});
      }
      return;
    }
    const reserva = input.fallbackTemplateId;
    const fechar = (result: FollowupFlowTurnResult) =>
      complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: result.kind === 'sent' ? { ...result, ...marcaDoPorteiro } : result });
    // Retry depois de queda: a reserva já saiu numa tentativa anterior. Não
    // chama a IA de novo — seria a 2ª mensagem do mesmo passo.
    if (
      reserva !== undefined &&
      (await reconcileAcceptedSend(pool, { tenantId: target.tenantId, jobId: job.id, seq: SEQ_DO_MODELO_DE_RESERVA }))
    ) {
      await fechar({ kind: 'sent', via: 'modelo_de_reserva' });
      return;
    }
    const daReserva = () =>
      tentarModeloDeReserva(deps, job, pool, ctx, clock, target, aplicarBloqueio, {
        enrollmentId,
        fallbackTemplateId: reserva!,
        voltaIndex: input.voltaIndex,
        voltaTotal: input.voltaTotal,
      });
    let result: FollowupFlowTurnResult;
    try {
      await runAgentTurn(deps, job, pool, ctx, {
        channelSessionId: target.channelSessionId,
        conversationId: target.conversationId,
        reagendaQuemChama: true,
        buildOpening: ({ previous, leadState, context, notesIndexBlock, projeta }) => {
          const temporalBlock = buildTemporalBlock({ now: clock(), lastInbound: lastInboundOf(context) });
          const opening = buildFollowupOpeningMessage(temporalBlock, previous, leadState, context, notesIndexBlock, projeta);
          if (!input.promptHint) return opening;
          return `${opening}\n\n## Orientação do passo do fluxo\n${input.promptHint}`;
        },
      });
      result = await resultadoDoEnvioDoFollowup(pool, job.organization_id, job.id);
    } catch (err) {
      // O turno da IA não pôde falar agora (janela anti-ban do canal, IA
      // pausada, teto de envios do número). Com `reagendaQuemChama` o job
      // continua preso: a volta é re-agendada aqui e o passo fecha como adiado
      // (`action_deferred`, com o motivo do turno), como no porteiro e na janela
      // de horário. Se o turno re-agendasse o mesmo job, a trava sairia junto e
      // o fechamento falharia, e o dead-man leria a espera como worker morto.
      if (err instanceof TurnoAdiadoPelaJanelaError) {
        await rescheduleReentry(pool, { tenantId: target.tenantId, leadId: target.leadId, jobId: job.id, at: err.abertura, payload: job.payload });
        await fechar({ kind: 'deferred', until: err.abertura, reason: err.motivo });
        return;
      }
      // Erro na ÚLTIMA tentativa, sem nada da IA aceito nem esperando o canal:
      // a reserva sai. Se ela também não sair, o erro original segue para o
      // `job_dead` e o aviso na Central, como sempre.
      if (reserva === undefined || !(await iaNaoEnviouDeVez(pool, job, err))) throw err;
      let saida: FollowupFlowTurnResult | 'tratado';
      try {
        saida = await daReserva();
      } catch {
        throw err;
      }
      if (saida === 'tratado') return;
      if (saida.kind !== 'sent' && saida.kind !== 'deferred') throw err;
      await fechar(saida);
      return;
    }
    // Todos os envios da IA vetados pela cadeia: a reserva sai. A IA que
    // concluiu SEM enviar (ledger vazio — decidiu não falar, agente pausado ou
    // assistido) não dispara: foi decisão, não falha.
    if (reserva !== undefined && result.kind === 'skipped' && result.reason === MOTIVO_ENVIO_VETADO) {
      const saida = await daReserva();
      if (saida === 'tratado') return;
      result = saida;
    }
    await fechar(result);
    return;
  }

  if (input.purpose === 'classify') {
    const classes = input.classes ?? [];
    const fuso = await fusoDaOrganizacao(pool, target.tenantId, runLog);
    const context = await getLeadContext(pool, deps.crmCfg, { tenantId: target.tenantId, leadId: target.leadId, fuso }, {
      historyLimit: deps.knobs.historyLimit,
      maxTokens: deps.knobs.maxContextTokens,
    });
    if (!context.ok) {
      throw new Error(`turno de classificação do fluxo falhou em get_lead_context (${context.error.code})`);
    }
    const envioFechadoEm = await envioDoFluxoFechadoEm(pool, target.tenantId, enrollmentId);
    // Sem envio do fluxo antes deste nó, vale a regra de antes: a última inbound
    // que ninguém respondeu ainda.
    const candidateText =
      envioFechadoEm === null
        ? lastInboundSinceLastOutbound(context.context)
        : respostaAoEnvioDoFluxo(context.context, envioFechadoEm);
    if (candidateText === null) {
      // O lead ainda não respondeu: isso não é "sem resposta". O turno não
      // conclui o passo; o enrollment segue em `waiting_reply` com a carência
      // inteira. A resposta que chegar acorda o nó (reactivity, novo turno) e a
      // carência vencida roteia `no_reply` sem LLM (`case "ai_classify"` em
      // lib/followup/node-handlers.ts).
      runLog.info('classificação adiada: o lead ainda não respondeu; o nó segue esperando a resposta ou a carência', {
        node_id: nodeId,
      });
      await complete(pool, { jobId: job.id, jobClaim: claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'awaiting_reply' } });
      return;
    }
    const cls = await classifyFollowupReply(
      pool,
      deps.llmCfg,
      { tenantId: target.tenantId, leadId: target.leadId, jobId: job.id },
      {
        candidateText,
        classes,
        ...(input.hint !== undefined ? { hint: input.hint } : {}),
        ...(deps.knobs.followupAi?.model !== undefined ? { model: deps.knobs.followupAi.model } : {}),
      },
      { ...(deps.registry !== undefined ? { registry: deps.registry } : {}), log: runLog },
    );
    await complete(pool, { jobId:job.id,jobClaim:claimOfJob(job), organizationId: target.tenantId, enrollmentId, nodeId, result: { kind: 'classified', class: cls } });
    return;
  }

  // 'plan_timing' — o acionamento do fluxo: planeja TODAS as esperas adaptativas
  // de uma vez. Sem esperas no payload não há o que planejar, e chamar o modelo
  // para devolver um plano vazio seria pagar por nada.
  const esperas = input.waits ?? [];
  if (esperas.length === 0) {
    throw new Error('turno de planejamento de tempo sem esperas no payload — o engine só o enfileira quando há espera adaptativa');
  }
  const context = await getLeadContext(
    pool,
    deps.crmCfg,
    { tenantId: target.tenantId, leadId: target.leadId, fuso: await fusoDaOrganizacao(pool, target.tenantId, runLog) },
    { historyLimit: deps.knobs.historyLimit, maxTokens: deps.knobs.maxContextTokens },
  );
  if (!context.ok) {
    throw new Error(`turno de planejamento de tempo do fluxo falhou em get_lead_context (${context.error.code})`);
  }
  const plano = await planFollowupTiming(
    pool,
    deps.llmCfg,
    { tenantId: target.tenantId, leadId: target.leadId, jobId: job.id },
    {
      context: context.context,
      esperas,
      ...(deps.knobs.followupAi?.model !== undefined ? { model: deps.knobs.followupAi.model } : {}),
    },
    { ...(deps.registry !== undefined ? { registry: deps.registry } : {}), log: runLog, clock },
  );
  await complete(pool, {
    jobId:job.id,jobClaim:claimOfJob(job),
    organizationId: target.tenantId,
    enrollmentId,
    nodeId,
    result: { kind: 'planned', propostas: plano.propostas, modelo: plano.modelo },
  });
}

/**
 * O porteiro do primeiro envio de um follow-up de silêncio (`followup-porteiro.ts`).
 * `envia`: não se aplica, ou a leitura liberou.
 * `teto`: a leitura viu uma promessa, mas ela já esperou o teto (30 dias ou
 * `ESPERAS_MAXIMAS`); o passo sai, marcado `teto_da_espera`.
 * `recusa`: a leitura viu algo fechado (horário marcado, pagamento feito), ou
 * que o contato está fora do público do fluxo (e aí ele recebe a etiqueta
 * configurada). `espera`: promessa no prazo; o turno adia e o porteiro lê de
 * novo em `ate`. `sem_leitura`: a leitura falhou de vez e o passo sai como
 * antes (falha aberta). Enquanto há tentativa e o erro pode passar, lança: a
 * fila tenta de novo e nada saiu.
 */
async function porteiroDoPrimeiroEnvio(
  deps: FollowupTurnDeps,
  job: JobRow,
  pool: pg.Pool,
  clock: () => Date,
  target: ReentrySendTarget,
  enrollmentId: string,
  log: Logger,
): Promise<
  { kind: 'envia' } | { kind: 'teto' } | { kind: 'sem_leitura' } | { kind: 'recusa'; reason: string } | { kind: 'espera'; ate: Date; motivo: string }
> {
  const fluxo = await porteiroDaInscricao(pool, { organizationId: target.tenantId, enrollmentId, jobId: job.id });
  if (fluxo === null) return { kind: 'envia' };
  let veredito: VereditoDoPorteiro;
  try {
    const fuso = await fusoDaOrganizacao(pool, target.tenantId, log);
    const lido = await getLeadContext(
      pool,
      deps.crmCfg,
      { tenantId: target.tenantId, leadId: target.leadId, conversationId: target.conversationId, fuso },
      {
        historyLimit: Math.max(deps.knobs.historyLimit || 0, PORTEIRO_HISTORICO_MINIMO),
        maxTokens: Math.max(deps.knobs.maxContextTokens || 0, PORTEIRO_TOKENS_MINIMOS),
      },
    );
    if (!lido.ok) throw new Error(`porteiro do follow-up sem a conversa (${lido.error.code})`);
    veredito = await lerAConversaAntesDoEnvio(
      pool,
      deps.llmCfg,
      { tenantId: target.tenantId, leadId: target.leadId, jobId: job.id },
      {
        context: lido.context,
        fuso,
        publico: fluxo.publico,
        ...(deps.knobs.followupAi?.model !== undefined ? { model: deps.knobs.followupAi.model } : {}),
      },
      { ...(deps.registry !== undefined ? { registry: deps.registry } : {}), log, clock },
    );
  } catch (err) {
    // Não melhoram tentando: orçamento de IA esgotado (`terminal`) e provedor
    // sem crédito. Sem o segundo, a fila seguraria o job até 6 h esperando a
    // recarga (`espera-de-saldo.ts`), e o passo fixo, que nunca dependeu de IA, junto.
    const terminal =
      (typeof err === 'object' && err !== null && (err as { terminal?: unknown }).terminal === true) || provedorSemSaldo(err) !== null;
    if (!terminal && job.attempts < job.max_attempts) throw err;
    log.warn('porteiro do follow-up sem leitura: o passo sai como antes', { erro: err instanceof Error ? err.message : String(err) });
    return { kind: 'sem_leitura' };
  }
  if (veredito.foraDoPublico) {
    // Fora do try: falhar aqui é erro de banco depois de uma leitura que deu
    // "fora do público"; sair o passo seria o defeito. A fila tenta de novo.
    const etiqueta = fluxo.etiquetaForaDoPublico;
    let etiquetado = false;
    let semFluxo = false;
    if (etiqueta !== null) {
      etiquetado = await etiquetarForaDoPublico(pool, {
        organizationId: target.tenantId,
        contactId: target.leadId,
        enrollmentId,
        etiqueta,
        boundary: parseServiceBoundary(job.payload.service_boundary),
      });
      // A passagem para outro fluxo é configuração do dono: sem nenhum fluxo
      // que a varredura arme com a etiqueta, o motivo diz que ela não leva a
      // lugar nenhum. Só o aviso depende desta consulta: se ela falha, a recusa
      // segue sem ele (relançar faria a fila pagar outra leitura por um aviso).
      if (etiquetado) {
        try {
          semFluxo = !(await algumFluxoUsaAEtiqueta(pool, { organizationId: target.tenantId, enrollmentId, etiqueta }));
        } catch (err) {
          log.warn('porteiro do follow-up: não deu para conferir se outro fluxo usa a etiqueta; a recusa segue sem o aviso', {
            erro: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }
    log.info('primeiro envio do follow-up de silêncio barrado: contato fora do público do fluxo');
    return { kind: 'recusa', reason: textoForaDoPublico(veredito.motivo, etiquetado ? etiqueta : null, semFluxo) };
  }
  if (veredito.enviar) return { kind: 'envia' };
  if (veredito.esperarHoras !== null) {
    const ate = quandoLerDeNovo(veredito.esperarHoras, fluxo.inscritaEm, clock(), fluxo.esperas);
    if (ate === null) {
      log.info('porteiro do follow-up: a promessa já esperou o teto, o primeiro envio sai', { esperas: fluxo.esperas });
      return { kind: 'teto' };
    }
    log.info('primeiro envio do follow-up de silêncio adiado pelo porteiro: promessa no prazo', { ate: ate.toISOString() });
    return { kind: 'espera', ate, motivo: veredito.motivo };
  }
  log.info('primeiro envio do follow-up de silêncio barrado pelo porteiro');
  return { kind: 'recusa', reason: textoDaRecusaDoPorteiro(veredito.motivo) };
}

/**
 * Re-entrada DETERMINÍSTICA (F3-04): carrega o template ativo por ponteiro, escolhe a
 * variante do lead (hash — acc2) e a envia SEM LLM. Enviar continua sendo o sink
 * idempotente (F2-06) ATRÁS da cadeia de guardrails (F2-13): STOP/anti-ban/spinning
 * rodam igual ao caminho do agente — só o modelo é pulado ($0). Fora da janela
 * anti-ban o envio é RE-AGENDADO (nunca dropado — acc3).
 */
async function runDeterministicReentry(
  deps: InboundTurnDeps,
  job: JobRow,
  pool: pg.Pool,
  ctx: { workerId: string },
  clock: () => Date,
  target: ReentrySendTarget,
): Promise<void> {
  const template = await loadReentryTemplate(pool, target.tenantId);
  if (template === null) {
    throw new Error('re-entrada determinística sem template apontado para o tenant — publique um template e mova o ponteiro');
  }
  // Re-entrada por template: honra a camada da organização, como na main.
  await sendFixedOutbound(
    deps,
    job,
    pool,
    ctx,
    clock,
    target,
    pickReentryVariant(target.leadId, template.variants),
    true,
  );
}

function interpolarVoltaDoPayload(texto: string, index: number | undefined, total: number | undefined): string {
  if (index === undefined || total === undefined) return texto;
  return texto.replaceAll('{{volta}}', String(index)).replaceAll('{{voltas}}', String(total));
}

/**
 * As variáveis do texto (`VARIAVEIS_DO_TEMPLATE`: nome, telefone e e-mail)
 * com o contato lido AGORA (o dado vale como
 * está na hora em que a mensagem sai). Sem valor ou desconhecida, a variável
 * sai do texto: o follow-up não tem quem revise antes de enviar. A desconhecida
 * vira aviso no log — só o nome da variável, nunca o dado do contato.
 */
async function interpolarVariaveisDoContato(pool: pg.Pool, tenantId: string, contactId: string, texto: string, log: Logger, agora: Date): Promise<string> {
  if (!texto.includes('{{')) return texto;
  if (usaSaudacao(texto)) {
    // `{{saudacao}}` no fuso e no idioma da ORGANIZAÇÃO, no instante deste envio
    // (um passo adiado pela janela é reavaliado quando de fato sai).
    const { rows: org } = await pool.query<{ timezone: string | null; locale: string | null }>(
      'select timezone, locale from organizations where id = $1',
      [tenantId],
    );
    texto = trocarSaudacao(texto, agora, fusoUtilizavel(org[0]?.timezone), normalizarIdioma(org[0]?.locale));
  }
  const desconhecidas = variaveisDesconhecidas(texto);
  if (desconhecidas.length > 0) {
    log.warn('variável desconhecida no texto do follow-up: saiu da mensagem', { variaveis: desconhecidas });
  }
  const { rows } = await pool.query<TemplateContact>(
    'select name, display_name, phone_number, email from contacts where organization_id = $1 and id = $2',
    [tenantId, contactId],
  );
  return interpolateTemplate(texto, rows[0] ?? {}, { semValor: 'remover' });
}

async function resolveFlowSendBody(
  pool: pg.Pool,
  tenantId: string,
  contactId: string,
  input: {
    fixedBody: string | undefined;
    templateId: string | undefined;
    voltaIndex: number | undefined;
    voltaTotal: number | undefined;
  },
  log: Logger,
  agora: Date,
): Promise<{ body: string; imagens: readonly string[] } | null> {
  if (input.fixedBody !== undefined) {
    return {
      body: await interpolarVariaveisDoContato(pool, tenantId, contactId, interpolarVoltaDoPayload(input.fixedBody, input.voltaIndex, input.voltaTotal), log, agora),
      imagens: [],
    };
  }
  if (input.templateId === undefined) return null;
  // A Resposta rápida é `body` + `media_item_ids` na MESMA linha (migration 0383).
  // Ler só o corpo deixava as imagens dela de fora, sem aviso. Portado do projeto
  // original (DeskcommCRM, PR #5540 de webtecnica), no modelo da Biblioteca do fork.
  const { rows } = await pool.query<{ body: string; media_item_ids?: string[] | null }>(
    `select body, media_item_ids from message_templates where organization_id = $1 and id = $2 limit 1`,
    [tenantId, input.templateId],
  );
  const body = rows[0]?.body;
  if (body === undefined || body.length === 0) {
    throw new Error('followup_turn sem modelo de mensagem — o template_id do passo não existe nesta organização');
  }
  return {
    body: await interpolarVariaveisDoContato(pool, tenantId, contactId, interpolarVoltaDoPayload(body, input.voltaIndex, input.voltaTotal), log, agora),
    imagens: rows[0]?.media_item_ids ?? [],
  };
}

/** O modelo aprovado de um envio — a forma que o sink e o handler de mensagens já recebem. */
type ModeloDoEnvio = { name: string; language: string; values: Record<string, string> };

/**
 * Neste número, para este contato, AGORA só modelo aprovado sai? Lê a janela
 * como o gate `messaging_window` da cadeia lê (`readLastInboundAt` em
 * `before-send.ts`): mesma conversa, mesmo carimbo. Decidir por outra leitura
 * mandaria texto que a cadeia veta, ou modelo onde o texto ainda saía.
 */
async function soModeloSaiAgora(pool: pg.Pool, target: ReentrySendTarget, agora: Date): Promise<boolean> {
  const { rows } = await pool.query<{ provider: string | null; last_inbound_at: Date | string | null }>(
    `select cs.provider,
            (select c.last_inbound_at from conversations c
              where c.organization_id = $1 and c.contact_id = $2 and c.channel_session_id = $3
              order by c.last_inbound_at desc nulls last limit 1) as last_inbound_at
       from channel_sessions cs
      where cs.organization_id = $1 and cs.id = $3`,
    [target.tenantId, target.leadId, target.channelSessionId],
  );
  const linha = rows[0];
  const ultima = linha?.last_inbound_at == null ? null : new Date(linha.last_inbound_at).toISOString();
  return soModeloAprovadoSaiAgora(linha?.provider, ultima, agora);
}

/**
 * O modelo do passo pronto para sair, ou a recusa com a frase que a Central
 * mostra. Confere o que a plataforma conferiria, ANTES de gastar: existe neste
 * número, está aprovado, todo campo tem valor (variáveis do contato resolvidas
 * agora — a mesma regra do texto fixo, `interpolarVariaveisDoContato`).
 */
async function prepararModeloDoPasso(
  pool: pg.Pool,
  target: ReentrySendTarget,
  modelo: ModeloDoEnvio,
  input: { mediaId: string | undefined; voltaIndex: number | undefined; voltaTotal: number | undefined },
  log: Logger,
  agora: Date,
): Promise<{ corpo: string; template: ModeloDoEnvio } | { recusa: string }> {
  const nome = `«${modelo.name}» (${modelo.language})`;
  const { rows } = await pool.query<{ status: string; components: unknown; parameter_format: string | null; saved_values: unknown }>(
    `select status, components, parameter_format, saved_values from meta_templates
      where organization_id = $1 and channel_session_id = $2 and name = $3 and language = $4
      limit 1`,
    [target.tenantId, target.channelSessionId, modelo.name, modelo.language],
  );
  const linha = rows[0];
  if (linha === undefined) {
    return { recusa: `Fora das 24h, o passo usaria o modelo ${nome}, que não existe no número desta conversa. Um gerente pode escolher outro no passo, ou um administrador pode sincronizar os modelos em Configurações › Conexões.` };
  }
  if (!isStatusSendable(linha.status)) {
    return { recusa: `Fora das 24h, o passo usaria o modelo ${nome}, que está ${linha.status}: só modelo aprovado pode sair.` };
  }
  const contrato = deriveTemplateContract({
    name: modelo.name,
    language: modelo.language,
    ...(linha.parameter_format ? { parameter_format: linha.parameter_format } : {}),
    components: linha.components as never,
  });
  const doPasso: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(modelo.values)) {
    doPasso[chave] = await interpolarVariaveisDoContato(
      pool, target.tenantId, target.leadId, interpolarVoltaDoPayload(valor, input.voltaIndex, input.voltaTotal), log, agora,
    );
  }
  const values = valoresDoModelo(contrato, linha.saved_values, doPasso);
  const faltando = camposSemValor(contrato, values, input.mediaId !== undefined);
  if (faltando.length > 0) {
    return { recusa: `Fora das 24h, o modelo ${nome} ficou sem valor em: ${nomesDosCampos(faltando)}. Preencha no passo (ou dê ao contato o dado que a variável usa).` };
  }
  const corpo = renderTemplateBody(linha.components, values, {
    name: modelo.name,
    language: modelo.language,
    ...(linha.parameter_format ? { parameterFormat: linha.parameter_format } : {}),
  });
  return { corpo, template: { name: modelo.name, language: modelo.language, values } };
}

/**
 * Envia `body` pela cadeia de guardrails, sem LLM. Distingue aceito, adiado e veto terminal.
 *
 * ─── Por que a camada semântica é PARÂMETRO, e não uma decisão só ───────────
 *
 * Esta função tem dois chamadores, e eles NÃO querem a mesma coisa:
 *
 *  - **texto do fluxo** (`action.mode=text`, `runFlowDrivenTurn`) — é do
 *    operador, e a classificação semântica de promessa exige LLM: ligá-la ali
 *    barrava o 1º outbound de captação de quem não tem BYOK. Passa `false`, e
 *    essa é a decisão original deste PR, mantida com a razão que ela já tinha.
 *
 *  - **re-entrada determinística por TEMPLATE** (`runDeterministicReentry`) —
 *    na `main` ela SEMPRE passou pela camada quando a organização a liga
 *    (`camadaLigada(camadasDaOrg.promessa_semantica, …)`), pelo motivo escrito
 *    lá: "a re-entrada determinística passa pela MESMA cadeia, então tem de
 *    honrar a MESMA preferência. Ler só no inbound deixaria a camada ligada num
 *    caminho e desligada no outro, para a mesma organização."
 *
 * Ao unificar os dois chamadores numa função só, a razão do primeiro passou a
 * valer para o segundo em silêncio — e a escolha que a organização faz na tela
 * virava dado gravado e ignorado pelo motor. `tests/unit/camada-lida-no-motor.test.ts`
 * existe exatamente para isso, e o cabeçalho dele conta que uma sabotagem desta
 * linha deixou 13 testes verdes.
 *
 * STOP / anti-ban / spinning / LGPD continuam na cadeia nos DOIS casos.
 */
async function sendFixedOutbound(
  deps: InboundTurnDeps,
  job: JobRow,
  pool: pg.Pool,
  ctx: { workerId: string },
  clock: () => Date,
  target: ReentrySendTarget,
  body: string,
  /** `true` só na re-entrada por template — ver o cabeçalho. */
  comCamadaSemantica: boolean,
  /** Seq no `send_ledger` do job. A reserva usa `SEQ_DO_MODELO_DE_RESERVA`. */
  seq = 1,
  /** Passo de mídia: o item da biblioteca; `body` vira a legenda. */
  mediaLibraryItemId?: string,
  /** Modelo aprovado no lugar do texto (fora das 24h); `body` é o texto renderizado dele. */
  modelo?: ModeloDoEnvio,
  /**
   * Imagens da Resposta rápida do passo (itens da Biblioteca). Saem como no Inbox:
   * uma bolha por item, na ordem gravada, e o `body` é a legenda da primeira.
   */
  imagensDaResposta: readonly string[] = [],
): Promise<
  | "sent"
  | "skipped"
  /** Vetado SÓ pela trava de repetição (spinning) — quem chama decide se adia. */
  | "repetido"
  | "pulado"
  | { kind: "pulado"; reason: string }
  | { kind: "deferred"; until: Date; reason: string }
  | { kind: "skipped"; reason: string; midiaRecusada: true }
> {
  const { tenantId, leadId, channelSessionId, conversationId } = target;
  const runLog = withFields(deps.log, { job_id: job.id, tenant_id: tenantId, lead_id: leadId });
  // Passo de FLUXO com texto do operador (texto fixo, modelo, mídia): o
  // `force_human` do contato não o barra — ele cala só a IA (ver `TipoDoPasso`
  // em `bloqueios-obrigatorios.ts`). Opt-out, silêncio e dono humano continuam
  // barrando. Sai do job, não de quem chama: a reserva (job de passo de IA) e a
  // re-entrada determinística (sem inscrição) seguem como eram.
  const passoFixoDoFluxo = ehPassoFixoDoFluxo(job.kind, job.payload);
  // Fluxo com `allow` ("Seguir mesmo com a equipe atendendo"): a pausa da IA
  // também não barra o passo fixo (`fixasIgnoramAPausaDaIA`). Política relida do banco.
  const ignoraPausa =
    passoFixoDoFluxo &&
    (await passoFixoIgnoraPausaDaIA(pool, { organizationId: tenantId, contactId: leadId, kind: job.kind, payload: job.payload }));

  if (!ignoraPausa && (await isLeadInHandoff(pool, tenantId, leadId, { ignorarTravaDoContato: passoFixoDoFluxo, conversationId }))) {
    // Três causas no MESMO veto: handoff humano, silêncio da conversa e a
    // etiqueta de contato interno (#2353 do original). O texto nomeia as três.
    runLog.info(
      'envio fixo pulado — contato silenciado para o envio automático (handoff humano, silêncio ou etiqueta de contato interno)',
      { kind: job.kind },
    );
    return "skipped";
  }

  const context = await getLeadContext(
    pool,
    deps.crmCfg,
    { tenantId, leadId, fuso: await fusoDaOrganizacao(pool, tenantId, runLog) },
    { historyLimit: deps.knobs.historyLimit, maxTokens: deps.knobs.maxContextTokens },
  );
  if (!context.ok) {
    throw new Error(`envio fixo do follow-up falhou em get_lead_context (${context.error.code})`);
  }
  const optedOutThisTurn = context.context.contact.is_blocked;

  const channel = (deps.channel ?? ((p: pg.Pool) => new WahaChannelAdapter(p, deps.crmCfg)))(pool);

  // A escolha da ORGANIZAÇÃO, e não só o knob do `.env` do worker. Lida aqui, e
  // não no chamador, para que o único caminho até `runBeforeSend` seja também o
  // único lugar onde a preferência é consultada. Consulta só quando vale —
  // texto de fluxo não usa, e não deve pagar um round-trip por isso.
  const camadasDaOrg = comCamadaSemantica ? await lerCamadasDaOrg(pool, tenantId) : null;
  const camadaSemanticaLigada =
    camadasDaOrg !== null &&
    camadaLigada(camadasDaOrg.promessa_semantica, padraoDoAmbiente(deps.knobs).promessa_semantica);

  let chain: Awaited<ReturnType<typeof runBeforeSend>>;
  try {
    chain = await runBeforeSend({
      pool,
      log: runLog,
      tenantId,
      leadId,
      jobId: job.id,
      channelSessionId,
      body,
      // Sem legenda, toda mídia teria o mesmo corpo vazio e colidiria no spinning.
      ...((mediaLibraryItemId !== undefined || imagensDaResposta.length > 0) && body.trim() === '' ? { enforceSpinning: false } : {}),
      optedOutThisTurn,
      ...(passoFixoDoFluxo ? { passoFixoDoFluxo: true } : {}),
      // Só o gate da janela muda com o modelo; STOP, LGPD e horário seguem valendo.
      ...(modelo !== undefined ? { isTemplate: true } : {}),
      crmDailyLimit: null,
      now: clock(),
      // Relido sob o lock (o throttle conta da hora real, não da de antes da fila) e
      // depois do `send` (o pacing grava a hora da ÚLTIMA bolha). Ver `RunBeforeSendArgs.clock`.
      clock,
      sleep: deps.sleep,
      lgpd: context.lgpd,
      ...(deps.knobs.disclosureMode !== undefined ? { disclosureMode: deps.knobs.disclosureMode } : {}),
      ...(camadaSemanticaLigada
        ? {
            classifyPromiseSemantic: (candidate: string) =>
              classifyPromise(
                pool,
                deps.llmCfg,
                { tenantId, leadId, jobId: job.id },
                { candidate, ...(deps.knobs.promiseSemantic?.model !== undefined ? { model: deps.knobs.promiseSemantic.model } : {}) },
                { ...(deps.registry !== undefined ? { registry: deps.registry } : {}), log: runLog },
              ),
          }
        : {}),
      // A marca diz "texto que ninguém escreveu na conversa" e vence o `ai_actor_id`
      // que este caminho grava (ver `resposta-a-automacao.ts`).
      send: async (finalBody) => {
        const envio = { tenantId, leadId, jobId: job.id, jobClaim: claimOfJob(job), conversationId, origemDoEnvio: 'followup' as const, metadata: { [MARCA_DO_TEXTO_FIXO_DO_FLUXO]: 'true' } };
        if (imagensDaResposta.length === 0 || modelo !== undefined) {
          return channel.send({ ...envio, seq, body: finalBody, ...(mediaLibraryItemId !== undefined ? { mediaLibraryItemId } : {}), ...(modelo !== undefined ? { template: modelo } : {}) });
        }
        // Resposta rápida com imagens: cada imagem é um envio de item da Biblioteca
        // (o handler confere o termo de uso), com `seq` próprio na identidade
        // `(job_id, seq)` — o retry do job não repete bolha já entregue. Entre as
        // bolhas, o throttle + jitter anti-ban do número. Depois da última, quem vem
        // a seguir no número espaça a partir dela: a cadeia grava `clock()` lido após o
        // `send` e quem estava na fila decide com o relógio relido sob o lock.
        // ponytail: no teto do dia a sequência conta UM disparo, como a mensagem dividida (`split-message.ts`); por bolha exige recordSend no laço.
        // ponytail: as pausas correm com o lock do número preso — 5 imagens (teto da 0383) prendem o lock até ~10 s mais os envios, e quem espera o lock além do query_timeout (60 s, `db/pool.ts`) falha a tentativa; soltar o lock entre bolhas exige o lock de sessão do #2426.
        const pausa = imagensDaResposta.length > 1 ? (await loadChannelKnobs(pool, tenantId, channelSessionId, runLog)).knobs : null;
        const dormir = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
        let ultimo: Awaited<ReturnType<typeof channel.send>> | undefined;
        for (const [indice, itemId] of imagensDaResposta.entries()) {
          if (indice > 0 && pausa !== null) await dormir(pausa.throttleMs + Math.floor(Math.random() * pausa.jitterMaxMs));
          ultimo = await channel.send({ ...envio, seq: seq + indice, body: indice === 0 ? finalBody : '', mediaLibraryItemId: itemId });
          // Bolha que não saiu interrompe: a próxima tentativa reconcilia as entregues pelo `seq`.
          if (ultimo.kind !== 'sent' && ultimo.kind !== 'already_sent') return ultimo;
        }
        return ultimo!;
      },
    });
  } catch (err) {
    // Mídia sumiu ou deixou de estar pronta: encerra a sequência (decisão do dono) e avisa.
    // Deixar a 422 subir faria o job repetir uma recusa que não muda. Vale também para a
    // imagem da Resposta rápida (ponytail: as bolhas anteriores à recusada já saíram).
    if ((mediaLibraryItemId !== undefined || imagensDaResposta.length > 0) && err instanceof MidiaRecusadaError) {
      runLog.info('mídia do passo recusada — sequência encerrada', { code: err.code });
      return { kind: 'skipped', reason: err.message, midiaRecusada: true };
    }
    throw err;
  }

  if (chain.status === 'vetoed') {
    if (chain.code === 'outside_window' && chain.nextAllowedAt !== undefined) {
      await rescheduleReentry(pool, {
        tenantId,
        leadId,
        jobId: job.id,
        at: chain.nextAllowedAt,
        payload: job.payload,
      });
      runLog.info('envio fixo re-agendado por janela anti-ban', {
        code: chain.code,
        next_run_at: chain.nextAllowedAt.toISOString(),
      });
      return { kind: "deferred", until: chain.nextAllowedAt, reason: chain.code };
    }
    runLog.info('envio fixo vetado pela cadeia — não re-agendado', { code: chain.code });
    return chain.code === 'mass_identical' ? "repetido" : "skipped";
  }

  const outcome = chain.outcome;
  switch (outcome.kind) {
    case 'sent':
    case 'already_sent':
      runLog.info('envio fixo concluído', { kind: outcome.kind });
      return "sent";
    case 'queued':
      throw new Error('envio fixo: mensagem aguardando o canal — não conclui o passo');
    case 'blocked':
      await applySendOutcome(pool, outcome, { jobId: job.id, workerId: ctx.workerId, tenantId, leadId, jobClaim:claimOfJob(job) }, {
        queuedRetryDelayMs: deps.knobs.queuedRetryDelayMs,
      });
      throw new JobSettledError('envio fixo vetado pelo sink (is_blocked) — job cancelado em definitivo');
    case 'failed': {
      // O servidor recusou por estar fora das 24h do Instagram (a conferência
      // de antes do envio passou e o relógio virou no meio): é pulo, não falha.
      const { rows } = await pool.query<{ error_code: string | null }>(
        'select error_code from messages where organization_id = $1 and id = $2',
        [tenantId, outcome.messageId],
      );
      if (rows[0]?.error_code === ERRO_FORA_DAS_24H) return "pulado";
      // O canal respondeu que o número não tem WhatsApp: repetir dá a mesma
      // recusa e outra bolha vermelha. Pula o passo, com o motivo (#5298).
      if (rows[0]?.error_code === ERRO_NUMERO_SEM_WHATSAPP) return { kind: "pulado", reason: PULO_NUMERO_SEM_WHATSAPP };
      throw new Error('envio fixo: CRM marcou o envio como failed — run re-tentado pela fila');
    }
    case 'unavailable':
      throw new Error(`envio fixo: canal indisponível (${outcome.reason}) — run re-tentado pela fila`);
    case 'human_took_over':
      // Mesmo desfecho do `isLeadInHandoff` lá em cima, só que visto na hora do envio.
      runLog.info('envio fixo pulado: uma pessoa assumiu a conversa antes do envio', {
        kind: job.kind,
        motivo: outcome.motivo,
      });
      return "skipped";
  }
}

/**
 * Re-agenda a re-entrada para `at` (próxima janela válida) num cron_job 'at' one-shot
 * (F3-01), reusando o payload de origem (mantém mode='template'). IDEMPOTENTE por job
 * de origem: dois runs do MESMO job (retry pós-crash) criam UM só cron. staggerWindowMs
 * 0 de propósito — o jitter anti-ban já está embutido em `at` (nextAllowedAt do gate),
 * não é um número novo escondido.
 * ponytail: check-then-insert é seguro porque o followup_turn de um lead roda numa lane
 * serializada (F2-03) e o retry é sequencial; se um dia rodar concorrente por lead, vira
 * unique index parcial em (tenant_id, lead_id, payload->>'reschedule_of').
 */
/**
 * Seq do modelo de reserva no `send_ledger` do job. A IA usa 1..n; a reserva
 * tem a sua, para que o retry depois de uma queda a reconheça
 * (`reconcileAcceptedSend`) e não a confunda com um envio da IA.
 */
const SEQ_DO_MODELO_DE_RESERVA = 1000;

/**
 * Texto fixo do fluxo vetado só pela trava de repetição: quantas vezes adia
 * antes do desfecho terminal de sempre (`skipped`, cancela a inscrição).
 */
export const MAX_ADIAMENTOS_POR_REPETICAO = 3;
/** Espalhamento do adiamento: 5 a 30 min, para as cópias do mesmo passo não voltarem juntas. */
export const ATRASO_DA_REPETICAO_MS = { min: 5 * 60_000, max: 30 * 60_000 } as const;
function atrasoDaRepeticao(): number {
  const { min, max } = ATRASO_DA_REPETICAO_MS;
  return min + Math.floor(Math.random() * (max - min));
}
const MOTIVO_RESERVA_RECUSADA =
  'A IA não enviou a mensagem e o modelo de reserva também foi recusado pelas regras do atendimento.';

/**
 * A IA falhou DE VEZ: última tentativa, erro que não é das classes que a fila
 * trata como terminais ou adiadas (as mesmas de `workers/agent-worker/main.ts`),
 * e nenhum envio dela aceito, pendente (`requested`) ou esperando o canal
 * (`queued` — essa mensagem ainda sai; o agent-engine é dono dela).
 */
async function iaNaoEnviouDeVez(pool: pg.Pool, job: JobRow, err: unknown): Promise<boolean> {
  if (err instanceof JobSettledError || err instanceof AgendaDeferredError || err instanceof StaleServiceBoundaryError) {
    return false;
  }
  if (typeof err === 'object' && err !== null && (err as { terminal?: unknown }).terminal === true) return false;
  if (job.attempts < job.max_attempts) return false;
  const { rows } = await pool.query<{ status: string }>(
    'select status from send_ledger where organization_id = $1 and job_id = $2',
    [job.organization_id, job.id],
  );
  return rows.every((r) => r.status === 'vetoed' || r.status === 'failed');
}

/**
 * O modelo de reserva do passo `ai_message`: as travas conferidas DE NOVO (um
 * humano pode ter entrado durante o turno; o opt-out vetado aparece como
 * `is_blocked`) — a liberação do número entra nelas —, e o envio pela MESMA
 * porta guardada do texto fixo, com a seq da reserva.
 *
 * `'tratado'`: um bloqueio foi aplicado — o passo já tem dono. O envio adiado
 * pela janela volta como `deferred`, para quem chama avisar o enrollment.
 */
async function tentarModeloDeReserva(
  deps: InboundTurnDeps,
  job: JobRow,
  pool: pg.Pool,
  ctx: { workerId: string },
  clock: () => Date,
  target: ReentrySendTarget,
  aplicarBloqueio: (b: Exclude<DecisaoDoEnvio, { envia: true }>) => Promise<void>,
  input: { enrollmentId: string; fallbackTemplateId: string; voltaIndex: number | undefined; voltaTotal: number | undefined },
): Promise<FollowupFlowTurnResult | 'tratado'> {
  const bloqueio = await conferirAntesDoEnvio(
    pool,
    { organizationId: target.tenantId, contactId: target.leadId, conversationId: target.conversationId, enrollmentId: input.enrollmentId },
    clock(),
    // A reserva é do passo de IA: para quem é "sempre atendimento humano" o
    // passo inteiro é pulado, como se a IA nunca tivesse tentado.
    'ia',
  );
  if (!bloqueio.envia) {
    await aplicarBloqueio(bloqueio);
    return 'tratado';
  }
  // ponytail: a reserva continua só texto (as imagens da Resposta rápida ficam no passo de modelo).
  const body = (await resolveFlowSendBody(pool, target.tenantId, target.leadId, {
    fixedBody: undefined,
    templateId: input.fallbackTemplateId,
    voltaIndex: input.voltaIndex,
    voltaTotal: input.voltaTotal,
  }, deps.log, clock()))?.body;
  if (body === '') return { kind: 'pulado', reason: MOTIVO_TEXTO_VAZIO_SEM_VALOR };
  // Texto do operador: sem camada semântica, como o texto fixo do fluxo.
  const saiu = await sendFixedOutbound(deps, job, pool, ctx, clock, target, body!, false, SEQ_DO_MODELO_DE_RESERVA);
  if (saiu === 'sent') return { kind: 'sent', via: 'modelo_de_reserva' };
  if (typeof saiu === 'object') return saiu;
  if (saiu === 'pulado') return { kind: 'pulado', reason: TEXTO_DO_BLOQUEIO.fora_das_24h_do_instagram };
  return { kind: 'skipped', reason: MOTIVO_RESERVA_RECUSADA };
}

/**
 * Próxima abertura do "Horário de envio" quando `agora` cai fora dele; `null` = pode enviar já.
 * Com a IA pausada na organização (botão do Início), o retorno espera e confere
 * de novo em `RECHECAGEM_DA_PAUSA_MS` — nunca é descartado.
 */
async function aberturaDoHorarioDeEnvio(pool: pg.Pool, tenantId: string, agora: Date): Promise<Date | null> {
  const { rows } = await pool.query<{ settings: unknown }>(
    `select settings from organizations where id = $1`,
    [tenantId],
  );
  if (iaPausadaNaOrganizacao(rows[0]?.settings)) return new Date(agora.getTime() + RECHECAGEM_DA_PAUSA_MS);
  const janela = lerConfigDosBloqueios(rows[0]?.settings)?.janela ?? null;
  if (janela === null || dentroDaJanela(janela, agora)) return null;
  return proximaAbertura(janela, agora);
}

async function rescheduleReentry(
  pool: pg.Pool,
  input: { tenantId: string; leadId: string; jobId: string; at: Date; payload: Record<string, unknown> },
): Promise<void> {
  const { rowCount } = await pool.query(
    `select 1 from cron_jobs
     where organization_id = $1 and contact_id = $2 and payload->>'reschedule_of' = $3`,
    [input.tenantId, input.leadId, input.jobId],
  );
  if (rowCount !== null && rowCount > 0) {
    return; // já re-agendado para este job (idempotência)
  }
  await scheduleCronJob(pool, input.tenantId, {
    leadId: input.leadId,
    spec: { kind: 'at', at: input.at },
    jobKind: 'followup_turn',
    payload: { ...input.payload, reschedule_of: input.jobId },
    staggerWindowMs: 0,
  });
}
