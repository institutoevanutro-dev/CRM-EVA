/**
 * Drain pós-fusão: consome `ai_agent.dispatch_requested` do event_log (MESMO
 * banco — a role vendaval_drain e o transporte cross-banco morreram) e enfileira
 * jobs `inbound_turn` na fila durável do harness.
 *
 * Garantias:
 *   - organization_id vem da LINHA do evento (fonte confiável), nunca do payload;
 *   - at-least-once + dedup: claim CAS (pending→processing) + unique
 *     (organization_id, source_event_id) em job_queue com captura de 23505;
 *   - coalescência de rajada: mensagens do MESMO contato, na MESMA conversa, na janela de
 *     debounce viram UM job (o turno lê o histórico completo e responde a todas);
 *   - grupos @g.us: skip (regra dura nº 12) — evento marcado done sem job;
 *   - eventos 'processing' órfãos (crash do worker) voltam a 'pending' por timeout.
 */
import { z } from 'zod';
import type pg from 'pg';

import { insertInboxItem } from '../../db/repository';
import type { Logger } from '../../obs/logger';
import { enqueueJob } from '../../queue/queue';
import {
  adiadoPelaJanelaDeResposta,
  janelaDeRespostaAberta,
  soltarAdiadoPelaJanela,
} from '../../pacing/adiados-da-janela';
import { avisoDeEventoMorto, IA_QUE_NAO_RESPONDEU } from '@/lib/event-log/aviso-de-evento-morto';
import { TETO_ESPERA_DERIVACAO_MS } from '@/lib/messaging/media/derivable';
import { midiaDerivavelPendente } from './midia-derivavel';
import { IA_ATRASO_MAXIMO_MS, avisoDeMensagemAtrasada } from '@/lib/channels/vigia-de-atraso';
import { estenderJanelaDaRajada, tetoDaRajada } from './debounce';
import { decidirElegibilidadeDaConversa } from '@/lib/ai/elegibilidade/consulta-pg';
import type { MotivoDeElegibilidade } from '@/lib/ai/elegibilidade/gate';
import { marcarPendenciaNaPausa } from '@/lib/escalacao/pendencia-na-pausa';

/**
 * Os vetos da elegibilidade que são a PAUSA (a conversa com a equipe) e deixam a
 * mensagem pendente para a devolução (#5593). Os outros (allowlist, opt-out,
 * contato interno, organização ou canal fora) não têm devolução que a responda.
 */
const MOTIVOS_DA_PAUSA: ReadonlySet<MotivoDeElegibilidade> = new Set([
  'force_human',
  'conversa_silenciada',
  'conversa_de_humano',
]);

const DRAIN_CONSUMER = 'agent-engine';

const dispatchPayloadSchema = z
  .object({
    conversation_id: z.string().uuid(),
    contact_id: z.string().uuid(),
    channel_session_id: z.string().uuid(),
    inbound_message_id: z.string().uuid(),
  })
  .passthrough();

interface EventRow {
  id: string;
  organization_id: string;
  payload: unknown;
  attempts: number;
  created_at: string;
}

export interface DrainKnobs {
  batchSize: number;
  intervalMs: number;
  idleIntervalMs: number;
  /** Janela de coalescência de rajada inbound por contato (0 = sem debounce). */
  debounceMs: number;
  /**
   * Teto da rajada DESLIZANTE (`INBOUND_BURST_MAX_MS`, porte do upstream #4977):
   * quanto tempo, contado do `created_at` do job da primeira mensagem, ele ainda
   * aceita carona e é empurrado para frente. Ausente = janela ancorada (o
   * `run_after` nasce e não anda), o comportamento de antes.
   */
  debounceMaxMs?: number;
  /** Evento 'processing' órfão volta a 'pending' após isto. */
  reapTimeoutMs: number;
  /**
   * Janela de validade da autorização de IA de um contato (gate 'allowlist').
   * Só consultada em canal com `metadata.ai_gate = 'allowlist'`. Ausente nos
   * testes que não exercitam o gate — o default de 21 dias em ms é aplicado.
   */
  allowlistTtlMs?: number;
}

/** Default de `allowlistTtlMs` (21 dias) para testes que omitem o knob. */
const ALLOWLIST_TTL_MS_PADRAO = 21 * 24 * 60 * 60 * 1000;

/** Um tick do drain: claima um lote de eventos e os transforma em jobs. */
export async function drainTick(pool: pg.Pool, knobs: DrainKnobs, log: Logger): Promise<number> {
  // Reaper de eventos órfãos, a cada tick. Quem o serve é o parcial
  // `event_log_processing_por_tipo_idx` (event_type where status='processing',
  // migration 0353); o `= any(consumed_by)` é filtro e não usa o GIN.
  await pool.query(
    `update event_log set status = 'pending', updated_at = now()
     where event_type = 'ai_agent.dispatch_requested'
       and status = 'processing'
       and $1 = any(consumed_by)
       and updated_at < now() - make_interval(secs => $2 / 1000.0)`,
    [DRAIN_CONSUMER, knobs.reapTimeoutMs],
  );

  const { rows: events } = await pool.query<EventRow>(
    `update event_log e
     set status = 'processing', attempts = e.attempts + 1,
         consumed_by = array_append(array_remove(coalesce(e.consumed_by, '{}'), $2), $2),
         updated_at = now()
     where e.id in (
       select id from event_log
       where event_type = 'ai_agent.dispatch_requested'
         and status = 'pending'
         and (next_attempt_at is null or next_attempt_at <= now())
       order by created_at
       limit $1
       for update skip locked
     )
     returning e.id, e.organization_id, e.payload, e.attempts, e.created_at`,
    [knobs.batchSize, DRAIN_CONSUMER],
  );

  for (const event of events) {
    // Cada evento começado também carimba: um lote lento num banco lento
    // ainda é o laço andando, e só o evento que TRAVA deixa o carimbo vencer.
    vigilancia.ultimoTickEm = Date.now();
    try {
      const desfecho = await processEvent(pool, event, knobs, log);
      if (desfecho === 'adiar') {
        // Adiar NÃO é falha: volta a pending com uma espera curta e não gasta
        // o orçamento de tentativas (que existe para erro de verdade).
        await pool.query(
          `update event_log
           set status = 'pending', attempts = greatest(attempts - 1, 0),
               next_attempt_at = now() + make_interval(secs => $2 / 1000.0), updated_at = now()
           where id = $1`,
          [event.id, ESPERA_DERIVACAO_MS],
        );
        continue;
      }
      await pool.query(`update event_log set status = 'done', updated_at = now() where id = $1`, [
        event.id,
      ]);
    } catch (err) {
      const message = (err instanceof Error ? err.message : String(err)).slice(0, 300);
      const terminal = event.attempts >= 5;
      await pool.query(
        `update event_log
         set status = $2, last_error = $3, next_attempt_at = now() + interval '30 seconds',
             updated_at = now()
         where id = $1`,
        [event.id, terminal ? 'dead' : 'pending', message],
      );
      log.error('drain: evento falhou', { event_id: event.id, terminal, error: message });
      if (terminal) await avisarDespachoMorto(pool, event, message, log);
    }
  }
  return events.length;
}

/**
 * O DESPACHO DA IA QUE MORRE AVISA A CENTRAL — como o dreno de handlers já avisa.
 *
 * `lib/event-log/drain.ts` passou a abrir `event_dead` quando desiste de um
 * evento; este dreno marca `dead` o `ai_agent.dispatch_requested` pelo mesmo
 * critério (5 tentativas) e seguia sem avisar ninguém. É o pior dos dois
 * silêncios: o efeito que não aconteceu é a resposta ao cliente.
 *
 * Mesmo texto do outro dreno, mas dedupe POR TÍTULO (`kind_e_titulo`), só
 * enquanto houver um aberto: um `event_dead` de mídia ou de automação aberto não
 * engole este, que é o único que diz que um cliente ficou sem resposta (ver
 * `aviso-de-evento-morto.ts`, "as duas famílias"). SQL de uma instrução
 * (`insertInboxItem`, `insert … where not exists`) em vez de consulta seguida
 * de insert. Mil despachos mortos numa pane abrem um aviso, não mil: medido em
 * `tests/invariants/evento-morto-nao-inunda-a-central.test.ts`; o aviso de
 * outra família aberto não cala este: medido em
 * `tests/invariants/aviso-da-ia-nao-some-atras-de-outro-evento-morto.test.ts`.
 *
 * Fire-and-forget: falhar ao avisar não pode derrubar o tick, que ainda tem o
 * resto do lote para drenar.
 */
async function avisarDespachoMorto(
  pool: pg.Pool,
  event: EventRow,
  motivo: string,
  log: Logger,
): Promise<void> {
  const { title, body } = avisoDeEventoMorto({
    eventType: 'ai_agent.dispatch_requested',
    // `attempts` já foi incrementado no claim: é a contagem com esta tentativa.
    tentativas: event.attempts,
    motivo,
    efeito: IA_QUE_NAO_RESPONDEU,
  });
  try {
    await insertInboxItem(
      pool,
      event.organization_id,
      { kind: 'event_dead', severity: 'critical', title, body },
      'kind_e_titulo',
    );
  } catch (err) {
    log.error('drain: aviso de despacho morto falhou', {
      event_id: event.id,
      error: (err instanceof Error ? err.message : String(err)).slice(0, 300),
    });
  }
}

/** Quanto esperar entre uma checagem e outra da derivação de mídia. */
const ESPERA_DERIVACAO_MS = 4_000;
/**
 * Teto da espera. Passado isto o turno segue SEM o texto derivado: melhor uma
 * resposta tarde e sem transcrição do que cliente esperando para sempre porque
 * a derivação travou.
 *
 * Era 45s até 2026-09-03, quando um áudio real (cliente "Alfran") levou ~86s
 * para transcrever: o turno estourou o teto, respondeu "não consegui ouvir
 * seu áudio" às 14:25:46, e a transcrição correta só ficou pronta às 14:26:04
 * — 18s tarde demais, e o cliente teve que digitar a pergunta de novo.
 * Medição de p50/p90/p99 de conclusão de transcrição nos últimos 7 dias desta
 * instalação: 14s / 407s / 2538s — a cauda longa (minutos) é de retry após
 * falha transitória, não do Whisper em si, e nenhum teto razoável a cobre sem
 * o cliente esperando minutos pela primeira resposta. 120s cobre o caso comum
 * de transcrição lenta (como o do Alfran) sem impor essa espera longa.
 *
 * O valor (`TETO_ESPERA_DERIVACAO_MS`) mora em `lib/messaging/media/derivable.ts`:
 * a anotação do turno usa a mesma régua, e a espera do handler de `inbound_turn`
 * (`agent/espera-da-midia.ts`) lê o mesmo teto.
 */

type DesfechoEvento = 'processado' | 'adiar';

async function processEvent(
  pool: pg.Pool,
  event: EventRow,
  knobs: DrainKnobs,
  log: Logger,
): Promise<DesfechoEvento> {
  const parsed = dispatchPayloadSchema.safeParse(event.payload);
  if (!parsed.success) {
    // Payload fora do contrato do ingest — evento é descartável (processed), não
    // retryável: re-tentar não conserta shape.
    log.warn('drain: payload de dispatch fora do contrato — evento descartado', {
      event_id: event.id,
    });
    return 'processado';
  }
  const p = parsed.data;

  // Spec 14: org em modo 'external' tem agente EXTERNO como dono da conversa —
  // o engine não responde por cima. Evento é consumido (done) sem job.
  const { rows: modeRows } = await pool.query<{ mode: string | null }>(
    `select settings->>'ai_dispatch_mode' as mode from organizations where id = $1`,
    [event.organization_id],
  );
  if (modeRows[0]?.mode === 'external') {
    log.info('drain: org em modo external (spec 14) — evento pulado', { event_id: event.id });
    return 'processado';
  }

  // Grupos: skip, sem exceção (regra dura nº 12).
  const { rows: convRows } = await pool.query<{ is_group: boolean; contato_oculto: boolean | null }>(
    'select is_group, contato_oculto from conversations where organization_id = $1 and id = $2',
    [event.organization_id, p.conversation_id],
  );
  if (convRows[0]?.is_group !== false) {
    log.info('drain: conversa de grupo ou inexistente — evento pulado', { event_id: event.id });
    return 'processado';
  }
  // Contato oculto do Inbox (migration 0372): a IA não responde, e o turno nem
  // nasce. Aqui, e não só no gate abaixo, porque o gate é pulado quando há agente
  // em modo assistido — e cada turno seria um rascunho pago para ninguém ver.
  if (convRows[0]?.contato_oculto === true) {
    log.info('drain: contato oculto do Inbox — evento pulado', { event_id: event.id });
    return 'processado';
  }

  // Ninguém para atender: NÃO gastar. Sem agente publicado para esta sessão e
  // sem roteador que possa resolver alguém, o turno seguia assim mesmo e caía
  // no caminho genérico — rodando o pipeline inteiro e pagando por ele.
  //
  // Medido nesta VPS com o agente PAUSADO (despublicado pela tela): uma única
  // mensagem gastou 6 chamadas ao LLM, ~2 centavos, e ainda produziu resposta.
  // Multiplicado por toda mensagem que chega, com o agente desligado, é dinheiro
  // saindo sem ninguém ter pedido nada — e "pausei o agente" tem que significar
  // "parou de gastar".
  //
  // Também cobre a instalação recém-feita que ainda não configurou agente
  // nenhum: hoje ela pagaria por cada mensagem recebida.
  //
  // Roteador com membro PUBLICADO ou fallback PUBLICADO continua passando: ali
  // existe quem atenda, e o caminho genérico de "classificou e não bateu" segue
  // valendo.
  //
  // Este parágrafo dizia "roteador COM membros ou COM fallback", e a diferença
  // não é de redação: pausar um agente não apaga a linha dele em
  // `ai_router_members` nem zera `ai_routers.fallback_agent_id`. Medir a
  // EXISTÊNCIA da linha deixava o portão aberto para um roteador cujos membros
  // foram todos pausados — exatamente o caso que o parágrafo acima diz estar
  // cobrindo, entrando pela outra porta.
  const { rows: capacidade } = await pool.query<{
    tem_agente: boolean;
    tem_roteador: boolean;
  }>(
    `select
       exists(
         select 1 from ai_agents a
         join ai_agent_versions v on v.id = a.published_version_id
         where a.organization_id = $1 and a.archived_at is null
           and v.status = 'published' and v.channel_session_id = $2
           -- Quem declarou OUTROS números não conta aqui (migration 0380).
           and public.fn_agente_atende_no_numero(a.organization_id, a.id, $2)
       ) as tem_agente,
       exists(
         select 1 from ai_routers r
         where r.organization_id = $1 and r.is_active
           and r.channel_session_id = $2
           and (
             -- O fallback e os membros contam pelo que PODEM EXECUTAR, não por
             -- existirem. A versão anterior media fallback_agent_id is not null
             -- e a existência de LINHA em ai_router_members — e as duas
             -- sobrevivem à pausa do agente, que só limpa published_version_id.
             -- Um roteador cujos membros foram todos pausados continuava
             -- abrindo o portão: a organização pagava o classificador e o turno
             -- inteiro por mensagem recebida, para responder pelo genérico.
             -- O predicado aqui é o MESMO que loadConversationAgentConfigById
             -- aplica na hora de executar (agent-config.ts) — é o que garante
             -- que o portão não promete um agente que o resolvedor vai recusar.
             exists (
               select 1 from ai_agents fa
               join ai_agent_versions fv on fv.id = fa.published_version_id
               where fa.id = r.fallback_agent_id and fa.organization_id = $1
                 and fa.archived_at is null and fv.status = 'published'
                 and public.fn_agente_atende_no_numero(fa.organization_id, fa.id, $2)
             )
             or exists (
               select 1 from ai_router_members m
               join ai_agents ma on ma.id = m.agent_id
               join ai_agent_versions mv on mv.id = ma.published_version_id
               where m.router_id = r.id and ma.organization_id = $1
                 and ma.archived_at is null and mv.status = 'published'
                 and public.fn_agente_atende_no_numero(ma.organization_id, ma.id, $2)
             )
           )
       ) as tem_roteador`,
    [event.organization_id, p.channel_session_id],
  );
  const cap = capacidade[0];
  if (cap !== undefined && !cap.tem_agente && !cap.tem_roteador) {
    log.info('drain: nenhum agente publicado para a sessão — turno pulado (sem gasto)', {
      event_id: event.id,
      channel_session_id: p.channel_session_id,
    });
    return 'processado';
  }

  // ANTI-BACKLOG (toda instalação, sem knob): a mensagem que disparou este
  // evento ainda é a última inbound da conversa? Se já veio inbound mais nova,
  // ESTE evento está superado — a mensagem nova tem o próprio evento, e o turno
  // dela lê o histórico inteiro (esta mensagem inclusa). Sem isto, um worker que
  // ficou parado (deploy, OOM na VPS) acorda e drena o backlog em ordem de
  // `created_at`, disparando um turno para CADA mensagem antiga — a IA
  // respondendo conversa de dias atrás. Vira done, sem job, sem gasto.
  //
  // R7: o desempate. `order by sent_at desc, id desc` cai no `id` — uuid
  // aleatório, não cronológico — sempre que dois inbound compartilham `sent_at`
  // (relógio do provider repetido, ou duas mensagens na mesma janela sem
  // timestamp). "A última" saía por sorteio e podia eleger a ANTIGA, disparando
  // o turno dela. `coalesce(sent_at, created_at)` (defensivo — `sent_at` é
  // `not null default now()` hoje, mas o padrão do repo, ver migration 0027, não
  // confia nisso) com desempate por `created_at` (ordem de INGESTÃO, uma
  // mensagem por webhook) dá recência determinística.
  //
  // Porte do #4854 do original: a REAÇÃO (👍) é linha inbound, mas não é
  // mensagem (o follow-up e a devolução já a tratam como "sem conteúdo").
  // Contada aqui, ela tornava "superado" o texto que ela segue, e o turno ia
  // para a reação (a guarda de repetição a lê como despedida). Com o filtro, o
  // texto ganha o turno e o evento da própria reação sai superado.
  const { rows: ultimaInbound } = await pool.query<{ id: string; atraso_ms?: number | string | null }>(
    `select id, (extract(epoch from (created_at - sent_at)) * 1000)::bigint as atraso_ms from messages
     where organization_id = $1 and conversation_id = $2 and direction = 'inbound'
       and type <> 'reaction'
     order by coalesce(sent_at, created_at) desc, created_at desc, id desc
     limit 1`,
    [event.organization_id, p.conversation_id],
  );
  if (ultimaInbound[0] !== undefined && ultimaInbound[0].id !== p.inbound_message_id) {
    log.info('drain: evento superado por inbound mais recente — turno pulado (sem gasto)', {
      event_id: event.id,
      inbound_message_id: p.inbound_message_id,
      ultima_inbound_id: ultimaInbound[0].id,
    });
    return 'processado';
  }

  // MENSAGEM VELHA (02/12/2026): o WhatsApp entregou horas depois de o cliente
  // escrever (sessão "surda", `lib/channels/vigia-de-atraso.ts`). A IA
  // respondeu às 08h38 uma mensagem de 16 h antes. Acima do teto ela fica
  // calada e a equipe recebe o aviso na Central, um por conversa aberta. O
  // aviso é best-effort: se não gravar, a IA segue calada e o log conta.
  const atrasoMs = Number(ultimaInbound[0]?.atraso_ms ?? NaN);
  if (Number.isFinite(atrasoMs) && atrasoMs > IA_ATRASO_MAXIMO_MS) {
    await insertInboxItem(
      pool,
      event.organization_id,
      { kind: 'handoff', severity: 'warn', ...avisoDeMensagemAtrasada(atrasoMs), refKind: 'conversation', refId: p.conversation_id },
      'kind_e_ref',
    ).catch((err) => {
      log.warn('drain: aviso de mensagem atrasada não gravou', {
        event_id: event.id,
        error: err instanceof Error ? err.message.slice(0, 200) : 'erro desconhecido',
      });
    });
    log.info('drain: mensagem chegou atrasada — IA calada, equipe avisada (sem gasto)', {
      event_id: event.id,
      inbound_message_id: p.inbound_message_id,
      atraso_min: Math.round(atrasoMs / 60_000),
    });
    return 'processado';
  }

  // GATE DE ELEGIBILIDADE (opt-in por canal — `metadata.ai_gate = 'allowlist'`).
  // Num canal 'open' (o default), `decidirElegibilidade` devolve `permite:true`
  // com motivo 'gate_aberto' e nada muda. Num canal 'allowlist', a IA só assume
  // se o CONTATO estiver autorizado por uma origem elegível (Respondi, campanha,
  // automação, retomada manual) e dentro da janela. Bloqueio por allowlist =
  // done, sem job, sem gasto — a conversa fica para atendimento humano.
  //
  // `force_human` / silêncio / dono humano bloqueiam em QUALQUER modo, e é o
  // TURNO quem garante isso — aqui a decisão só se antecipa para não enfileirar.
  //
  // Repare no `!canAssist` do `if` abaixo: com agente assistido publicado no
  // canal o gate é desligado INTEIRO nesta ponta, de propósito (o rascunho é o
  // produto do modo assistido, barrar aqui o mataria). A frase que este
  // comentário trazia — "o turno revalida" — era falsa justamente nesse caso: o
  // ramo assistido de `createInboundTurnHandler` devolvia antes das guardas de
  // `runAgentTurn`. As duas checagens agora vivem dentro daquele ramo
  // (`inbound-turn.ts`, `operationMode === 'assisted'`), e é lá que a defesa em
  // profundidade realmente acontece.
  // This is a capability check, never a selection by priority. The canonical
  // router chooses once in the worker, then automatic eligibility is rechecked.
  const {rows:assistance}=await pool.query<{available:boolean}>(`select exists(
    select 1 from ai_agents a join ai_agent_versions v on v.organization_id=a.organization_id and v.id=a.published_version_id
    where a.organization_id=$1 and a.archived_at is null and a.operation_mode='assisted' and v.status='published'
    and public.fn_agente_atende_no_numero(a.organization_id,a.id,$2)
    and(v.channel_session_id=$2 or exists(select 1 from ai_routers r where r.organization_id=a.organization_id and r.channel_session_id=$2 and r.is_active and(r.fallback_agent_id=a.id or exists(select 1 from ai_router_members m where m.organization_id=r.organization_id and m.router_id=r.id and m.agent_id=a.id))))) as available`,[event.organization_id,p.channel_session_id]);
  const canAssist=assistance[0]?.available===true;
  let puladoPor: MotivoDeElegibilidade | null = null;
  try {
    const elegib = await decidirElegibilidadeDaConversa(pool, {
      organizationId: event.organization_id,
      conversationId: p.conversation_id,
      agora: new Date(),
      ttlMs: knobs.allowlistTtlMs ?? ALLOWLIST_TTL_MS_PADRAO,
    });
    if (!canAssist && elegib !== null && !elegib.permite) {
      log.info('drain: conversa não elegível para IA — turno pulado (sem gasto)', {
        event_id: event.id,
        conversation_id: p.conversation_id,
        motivo: elegib.motivo,
      });
      puladoPor = elegib.motivo;
    }
  } catch (err) {
    // Falha da consulta de elegibilidade NÃO derruba o drain e NÃO bloqueia o
    // turno: um lead real pode estar esperando. Degrada para o fluxo antigo
    // (enfileira) — o turno tem a segunda checagem.
    log.warn('drain: checagem de elegibilidade falhou — seguindo para o turno', {
      event_id: event.id,
      error: (err instanceof Error ? err.message : String(err)).slice(0, 160),
    });
  }
  if (puladoPor !== null) {
    // #5593: a conversa está com a equipe (pausa). Sem agente assistido, este é
    // o ÚNICO lugar em que a mensagem é descartada: o `inbound_turn`, que
    // gravaria o marcador, nem chega a existir. Fora do `try` acima: a falha da
    // gravação propaga e o evento re-tenta.
    if (MOTIVOS_DA_PAUSA.has(puladoPor)) {
      await marcarPendenciaNaPausa(pool, {
        organization_id: event.organization_id,
        kind: 'inbound_turn',
        payload: {
          conversation_id: p.conversation_id,
          inbound_message_id: p.inbound_message_id,
          crm_event_id: event.id,
        },
      });
    }
    return 'processado';
  }

  // Mídia ainda virando texto: ESPERAR. Sem isto o turno era despachado no mesmo
  // instante em que a mensagem chegava, enquanto o áudio ainda estava sendo
  // baixado e transcrito — e o cliente recebia "recebi seu áudio, mas não
  // consigo ouvi-lo" segundos ANTES de a transcrição ficar pronta. Medido nesta
  // VPS: dispatch às 20:24:22, derivação só pedida às 20:25:03.
  //
  // ─── A espera olha a CONVERSA, não a mensagem que disparou o evento ────────
  //
  // Antes olhava só `p.inbound_message_id`. Quando o cliente manda a FOTO e,
  // logo depois, a pergunta em TEXTO ("isso é de vocês?"), o turno dispara pelo
  // TEXTO — que não é derivável — e seguia sem esperar a visão da foto. O
  // cliente recebia "me conta o que aparece nela?" sobre uma foto cujo texto
  // derivado o próprio sistema terminou de gerar 3s depois. Medido nesta VPS,
  // 24/09/2026: foto 13:28:16 · texto 13:28:19 · turno enfileirado 13:28:28 ·
  // derivação concluída 13:28:35.
  //
  // O caso que isso quebra é o mais comum de todos: o cliente manda o
  // COMPROVANTE e escreve "já paguei, e vocês estão me cobrando". A evidência e
  // a alegação chegam em mensagens separadas, e o turno precisa das duas.
  //
  // A âncora do teto passou a ser a hora DA MÍDIA, não a do evento: é a idade
  // da derivação que diz se ainda vale esperar. Mídia antiga e travada não segura
  // o turno para sempre — sai do teto e o turno segue com o marcador `[tipo]`.
  //
  // E a hora da mídia é `created_at` — quando ELA CHEGOU A NÓS —, nunca
  // `sent_at`. No inbound, `sent_at` é o timestamp do WhatsApp, o relógio do
  // aparelho (a ingestão do canal, `dataDoTimestamp(p.timestamp)`): uma foto
  // entregue com atraso (aparelho offline, canal reconectando) nasceria "além do
  // teto" e o turno seguiria sem esperar a leitura que acabou de começar.
  //
  // A consulta em si (tipos deriváveis, `media_url is not null`,
  // `sqlMidiaVaiSerLida`, status fora de `DERIVACAO_TERMINADA`) mora em
  // `./midia-derivavel.ts`, porque o handler de `inbound_turn` faz a mesma
  // pergunta antes de rotear (#3836 do original) e as duas não podem discordar.
  // A mais RECENTE que ainda não terminou: é ela que o turno não pode perder.
  const midia = await midiaDerivavelPendente(pool, {
    organizationId: event.organization_id,
    conversationId: p.conversation_id,
  });
  if (midia !== null) {
    const esperandoHa = Date.now() - new Date(midia.quando).getTime();
    if (esperandoHa < TETO_ESPERA_DERIVACAO_MS) {
      log.info('drain: mídia ainda sendo transcrita — turno adiado', {
        event_id: event.id,
        tipo: midia.type,
        esperando_ha_ms: esperandoHa,
      });
      return 'adiar';
    }
    log.warn('drain: derivação não concluiu no teto — seguindo sem o texto', {
      event_id: event.id,
      tipo: midia.type,
      esperando_ha_ms: esperandoHa,
    });
  }

  // Coalescência: já existe job PENDING futuro deste contato → esta mensagem
  // entra de carona (o turno lê o histórico completo). Evento vira done.
  //
  // ⚠️ `run_after > now()` sozinho casa com um job em HOLD (`enforceHolds`,
  // session-watchdog.ts) — que usa `run_after = 'infinity'` como marcador, e
  // 'infinity' É maior que `now()`. Um job em hold por sessão MORTA (WhatsApp
  // reconectado, sessão antiga arquivada) nunca libera — a condição de
  // liberação exige a MESMA sessão antiga voltar a 'WORKING', o que não
  // acontece nunca. Sem esta exclusão, TODA mensagem nova do mesmo contato —
  // inclusive na sessão NOVA — coalescia nesse job morto para sempre: o
  // cliente escrevia, o evento saía "done" sem erro nenhum, e nenhum turno
  // rodava. Medido em produção (2026-09-14): 6 mensagens ao longo de 7h,
  // zero resposta, zero job novo — só o coalescing silencioso repetido no
  // mesmo job com `held_run_after` no payload.
  //
  // E só job da MESMA conversa: o turno lê a conversa do seu payload. O contato
  // que fala por dois números tinha a mensagem de um engolida pelo job pendente
  // do outro, e nenhum turno lia a conversa dela. (A régua de resposta obsoleta,
  // `respostaFicouObsoleta`, conta com isto para saber que alguém responde.)
  //
  // E nunca em job que já PASSOU a conversa (`passagem_feita`, a marca de
  // `transfer_to_subject`). A marca larga, e não só a de envio da origem
  // (`passagem_com_envio_da_origem`), porque a carona se perde nos DOIS retries:
  //   * a origem enviou e passou: o retry encerra sem modelo e sem ler a
  //     conversa (inbound-turn.ts). A carona some com ele.
  //   * o destino enviou parte e falhou: o retry roda, mas a primeira bolha do
  //     que ele escrever volta do ledger como `already_sent` (mesmo job, mesmo
  //     `seq`). Se a resposta à mensagem nova couber numa bolha, ela é engolida.
  // Nos dois a mensagem nova ganha job próprio, com `seq` do zero, que roda com
  // o dono atual da conversa. Job comum não tem a marca e segue dando carona.
  //
  // E nunca em job que JÁ ENVIOU (`send_ledger` aceito, na fila ou em voo): é o
  // segundo caso acima sem passagem nenhuma. "Pendente com `run_after` no
  // futuro" também é o job que mandou a 1ª bolha, falhou e espera o retry (10 a
  // 120 s, `failJob`), ou que o canal reteve (`SEND_QUEUED_RETRY_MS`). O retry
  // reusa as posições `(job, seq)` e o ledger decide só pela posição: a 1ª bolha
  // do que ele escrever volta `already_sent`. De carona ali, a resposta à
  // mensagem nova era engolida, o job fechava `done` e ninguém era avisado.
  // É a mesma régua de `anotarUltimaInboundVista`, que já não conta a mensagem
  // nova como vista por esse job. Envio que FALHOU não segura: o ledger roda a
  // chave e o retry envia naquela posição.
  //
  // A janela ANDA e para no teto (porte do upstream #4977): além de `run_after >
  // now()` — a única porta que alcança o job adiado pela janela de resposta, com
  // `run_after` às 07:00 —, o job segue recebendo carona enquanto `created_at +
  // teto > now()`, mesmo com o `run_after` original vencido, e cada carona o
  // empurra (`estenderJanelaDaRajada`). Com dois pendentes, a âncora é o mais
  // antigo: é dele que o teto conta.
  if (knobs.debounceMs > 0) {
    const tetoMs = tetoDaRajada(knobs.debounceMaxMs, knobs.debounceMs);
    const { rows: pendingRows } = await pool.query<{
      id: string;
      payload: unknown;
      created_at?: unknown;
      run_after?: unknown;
    }>(
      `select id, payload, created_at, run_after from job_queue j
       where organization_id = $1 and contact_id = $2
         and kind = 'inbound_turn' and status = 'pending'
         and (run_after > now() or created_at + ($4::int * interval '1 millisecond') > now())
         and not (payload ? 'held_run_after')
         and not (payload ? 'passagem_feita')
         and payload->>'conversation_id' = $3
         and not exists (
           select 1 from send_ledger s
            where s.organization_id = j.organization_id and s.job_id = j.id
              and s.status in ('requested', 'accepted', 'queued'))
       order by created_at asc
       limit 1`,
      [event.organization_id, p.contact_id, p.conversation_id, tetoMs],
    );
    // Job adiado pela JANELA DE RESPOSTA (rastro `adiado_por_janela`, porte do
    // original #3419) com a janela já aberta: acorda o MESMO job e a mensagem
    // vai nele, que agora roda já, e não na abertura antiga. Se o job saiu do
    // estado pendente-futuro no meio (o worker pegou), a mensagem ganha job
    // próprio logo abaixo. Janela fechada: carona como sempre.
    const candidato = pendingRows[0];
    let acordou = false;
    if (
      candidato &&
      adiadoPelaJanelaDeResposta(candidato.payload) &&
      (await janelaDeRespostaAberta(pool, {
        organizationId: event.organization_id,
        channelSessionId: p.channel_session_id,
        log,
      }))
    ) {
      const acordado = await soltarAdiadoPelaJanela(pool, event.organization_id, candidato.id);
      log.info('drain: janela de resposta aberta — job adiado acordado', {
        event_id: event.id,
        job_id: candidato.id,
        acordado,
      });
      if (!acordado) pendingRows.length = 0;
      acordou = acordado;
    }
    if (pendingRows[0]) {
      // Job acordado roda já: empurrá-lo seria atrasar o que a janela soltou.
      const extensao = acordou
        ? { ate: null }
        : await estenderJanelaDaRajada(pool, event.organization_id, pendingRows[0], {
            agora: Date.now(),
            debounceMs: knobs.debounceMs,
            tetoMs,
          });
      if (extensao.erro !== undefined) {
        // Não derruba o evento: a mensagem JÁ está na carona, só a janela ficou
        // onde estava — o lote responde um pouco antes.
        log.warn('drain: não consegui empurrar a janela da rajada — lote segue no horário antigo', {
          event_id: event.id,
          job_id: pendingRows[0].id,
          error: extensao.erro.slice(0, 160),
        });
      }
      log.info('drain: rajada coalescida em job pendente', {
        event_id: event.id,
        job_id: pendingRows[0].id,
        janela_estendida_ate: extensao.ate?.toISOString() ?? null,
      });
      return 'processado';
    }
  }

  const runAfter = knobs.debounceMs > 0 ? new Date(Date.now() + knobs.debounceMs) : undefined;
  const { job, deduped } = await enqueueJob(pool, event.organization_id, {
    kind: 'inbound_turn',
    leadId: p.contact_id,
    sourceEventId: event.id,
    payload: {
      conversation_id: p.conversation_id,
      contact_id: p.contact_id,
      channel_session_id: p.channel_session_id,
      inbound_message_id: p.inbound_message_id,
      crm_event_id: event.id,
    },
    ...(runAfter !== undefined ? { runAfter } : {}),
  });
  log.info('drain: job de turno enfileirado', { event_id: event.id, job_id: job.id, deduped });
  return 'processado';
}

/**
 * Quantos ciclos OCIOSOS sem uma volta CONCLUÍDA contam como "laço parado"
 * (porte do upstream melgarafael/DeskcommCRM#2691).
 *
 * O default da instalação é `idle = 15s`, então 20 ciclos = **5 minutos**. O
 * que se mede é o LAÇO girando, nunca trabalho feito: uma clínica sem mensagem
 * nenhuma dá uma volta vazia a cada 15s e carimba do mesmo jeito, e canal
 * pausado ou antes da estreia também. Só fica "parado" o laço que travou NO
 * MEIO de uma volta.
 */
export const TICKS_PARA_PARADO = 20;

/**
 * O carimbo de vida do laço, lido de FORA dele (hoje: o `/healthz` do worker).
 *
 * `ultimoTickEm = null` significa "o laço ainda não começou": não é parado, é
 * um worker que acabou de subir. `limiteMs` nasce do `idleIntervalMs` DA
 * INSTALAÇÃO quando o laço começa, então um `.env` com intervalo maior ganha o
 * mesmo número de ciclos de folga, não o mesmo relógio.
 */
const vigilancia: { ultimoTickEm: number | null; limiteMs: number | null } = {
  ultimoTickEm: null,
  limiteMs: null,
};

/** Resposta do `/healthz` sobre o laço do drain. Nomes para a máquina. */
export interface ProntidaoDoDrainDaIa {
  /** Há quanto tempo a última volta concluiu; `null` = o laço não começou. */
  ultimo_tick_ha_ms: number | null;
  /** Limite em vigor (idle da instalação × `TICKS_PARA_PARADO`); `null` antes de começar. */
  limite_ms: number | null;
  /** `true` quando o carimbo passou do limite: o laço travou NO MEIO de uma volta. */
  parado: boolean;
}

/**
 * Estado do laço para quem pergunta de fora. Nunca lança: o `/healthz` não pode
 * ser o motivo de o worker cair. `agoraMs` é injetável para o teste.
 */
export function prontidaoDoDrainDaIa(agoraMs: number = Date.now()): ProntidaoDoDrainDaIa {
  const { ultimoTickEm, limiteMs } = vigilancia;
  if (ultimoTickEm === null || limiteMs === null) {
    return { ultimo_tick_ha_ms: null, limite_ms: limiteMs, parado: false };
  }
  const ha = Math.max(0, agoraMs - ultimoTickEm);
  return { ultimo_tick_ha_ms: ha, limite_ms: limiteMs, parado: ha > limiteMs };
}

/** Só para teste: volta ao estado de "o laço ainda não começou". */
export function _reiniciarVigilanciaDoDrain(): void {
  vigilancia.ultimoTickEm = null;
  vigilancia.limiteMs = null;
}

/** Loop do drain — polling com backoff adaptativo (ocioso = tick mais lento). */
export async function runDrainLoop(
  pool: pg.Pool,
  knobs: DrainKnobs,
  log: Logger,
  signal: AbortSignal,
): Promise<void> {
  // O carimbo de vida: gravado quando o laço começa e ao FIM de cada volta. Uma
  // volta que travar deixa o carimbo envelhecer, e é isso que o `/healthz` lê.
  vigilancia.limiteMs = knobs.idleIntervalMs * TICKS_PARA_PARADO;
  vigilancia.ultimoTickEm = Date.now();
  while (!signal.aborted) {
    let drained = 0;
    try {
      drained = await drainTick(pool, knobs, log);
    } catch (err) {
      log.error('drain: tick falhou', {
        error: (err instanceof Error ? err.message : String(err)).slice(0, 300),
      });
    }
    // O laço DEU A VOLTA: sucesso e erro capturado são a mesma prova de vida.
    vigilancia.ultimoTickEm = Date.now();
    if (signal.aborted) break;
    // Lote CHEIO é sinal de backlog: há mais evento esperando do que caberia no
    // lote, e pagar o intervalo antes de voltar só empurra a fila para frente.
    // Ocioso e lote parcial mantêm o ritmo de sempre — este ramo não muda o
    // custo de quem não tem atendimento nenhum.
    const waitMs =
      drained >= knobs.batchSize ? 0 : drained > 0 ? knobs.intervalMs : knobs.idleIntervalMs;
    await new Promise<void>((resolve) => {
      // O listener é REMOVIDO no fim de cada espera. Sem isso, um loop de dias
      // acumula um listener por tick no mesmo AbortSignal — vazamento que só
      // aparece como memória crescendo no worker, sem erro nenhum.
      const finish = (): void => {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        resolve();
      };
      const timer = setTimeout(finish, waitMs);
      signal.addEventListener('abort', finish, { once: true });
    });
  }
}
