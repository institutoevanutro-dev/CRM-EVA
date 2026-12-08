/**
 * O PORTEIRO DO FOLLOW-UP DE SILÊNCIO (`followup-porteiro.ts`).
 *
 * O defeito: numa clínica que agenda fora do CRM, o antirresfriamento (gatilho
 * de silêncio, "Seguir mesmo com a equipe atendendo") mandou a primeira mensagem
 * para quem a equipe tinha acabado de agendar e para quem estava pagando a
 * taxa. Nada no banco dizia isso; só a conversa. Aqui se prende, no turno do
 * worker, que o primeiro envio de silêncio lê a conversa antes de sair:
 *
 *  - algo FECHADO (a equipe confirmou o agendamento, o contato já pagou) → nada
 *    sai, e o motivo encerra a inscrição;
 *  - PROMESSA no prazo (o contato ficou de mandar o comprovante, a equipe ficou
 *    de ligar) → nada sai agora: o envio é adiado e a conversa é lida de novo na
 *    hora combinada, sem passar do teto contado da inscrição nem de 5 esperas
 *    (teto vencido: a mensagem sai, marcada `teto_da_espera`);
 *  - promessa vencida ou silêncio comum → sai como hoje;
 *  - a leitura falhou → a fila tenta de novo; na última tentativa (ou com erro
 *    que não melhora tentando) o passo sai como antes, marcado `sem_leitura`;
 *  - o fluxo diz para quem é (`params.publico`) e a conversa mostra que o
 *    contato não é desse público → nada sai, e ele recebe a etiqueta
 *    configurada para um fluxo dela o pegar. A marca vale mesmo sem `enviar`
 *    na resposta (lê-la como ilegível levaria à falha aberta, que envia), e o
 *    motivo avisa quando nenhum outro fluxo que a varredura arme usa a etiqueta
 *    (se essa consulta falhar, a recusa segue sem o aviso).
 *
 * Toda conversa daqui é inventada.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as FollowupTurnModule from '@/lib/agent-engine/agent/followup-turn';
import type * as InboundTurnModule from '@/lib/agent-engine/agent/inbound-turn';
import type * as SendMessageModule from '@/lib/agent-engine/edge/crm/send-message';
import type * as RunModelCallModule from '@/lib/agent-engine/edge/llm/run-model-call';
import type * as BeforeSendModule from '@/lib/agent-engine/guardrails/before-send';
import type { LeadContext, LeadContextMessage } from '@/lib/agent-engine/edge/crm/get-lead-context';
import type { JobRow } from '@/lib/agent-engine/queue/queue';
import {
  ESPERAS_MAXIMAS,
  ESPERA_MAXIMA_HORAS,
  ESPERA_TOTAL_MAXIMA_DIAS,
  buildPorteiroMessage,
  parseVereditoDoPorteiro,
  porteiroDaInscricao,
  porteiroPendente,
  quandoLerDeNovo,
  textoDaRecusaDoPorteiro,
  textoForaDoPublico,
} from '@/lib/agent-engine/agent/followup-porteiro';
import { getLeadContext } from '@/lib/agent-engine/edge/crm/get-lead-context';
import { DEFAULT_CHANNEL_PROVIDER } from '@/lib/channels/capabilities';
import { TEXTO_DO_BLOQUEIO } from '@/lib/followup/bloqueios-obrigatorios';

const cadeiaFalsa = vi.fn(async (args: Record<string, unknown>): Promise<Record<string, unknown>> => ({
  status: 'sent',
  outcome: await (args.send as (b: string) => Promise<unknown>)(args.body as string),
  trace: [],
}));
vi.mock('@/lib/agent-engine/guardrails/before-send', async (original) => {
  const real = await original<typeof BeforeSendModule>();
  return { ...real, runBeforeSend: (a: Record<string, unknown>) => cadeiaFalsa(a) };
});

/** A conversa que o porteiro lê (mensagens do contato + da empresa). */
let mensagens: LeadContextMessage[] = [];
vi.mock('@/lib/agent-engine/edge/crm/get-lead-context', () => ({
  getLeadContext: vi.fn(async () => ({
    ok: true,
    context: { lead_id: 'lead-1', contact: { name: 'Contato Exemplo', is_blocked: false }, recent_messages: mensagens },
    lgpd: { isAnonymized: false, isProspecting: false, legalBasis: {} },
  })),
}));
vi.mock('@/lib/agent-engine/edge/crm/send-message', async (original) => ({
  ...(await original<typeof SendMessageModule>()),
  applySendOutcome: vi.fn(async () => undefined),
}));
const runAgentTurn = vi.fn(async () => undefined);
vi.mock('@/lib/agent-engine/agent/inbound-turn', async (original) => {
  const real = await original<typeof InboundTurnModule>();
  return { ...real, runAgentTurn };
});
const runModelCall = vi.fn();
vi.mock('@/lib/agent-engine/edge/llm/run-model-call', async (original) => ({
  ...(await original<typeof RunModelCallModule>()),
  runModelCall: (...a: unknown[]) => runModelCall(...a),
}));

const ORG = 'org-1';
const LEAD = 'lead-1';
const CONVERSA = 'conversa-1';
const ENR = '11111111-1111-4111-8111-111111111111';
const boundary = { organization_id: ORG, contact_id: LEAD, conversation_id: CONVERSA, service_revision: 1, demanda_id: null, demanda_revision: null };
const SILENCIO = { kind: 'silence', params: { threshold_minutes: 180, segments: ['retomada'] } };

function job(payload: Record<string, unknown>, tentativa = { attempts: 1, max_attempts: 3 }): JobRow {
  return {
    id: 'job-1', organization_id: ORG, contact_id: LEAD, kind: 'followup_turn', source_event_id: null,
    payload: { followup_enrollment_id: ENR, node_id: 'node-1', purpose: 'send_message', ...payload, service_boundary: boundary },
    status: 'running', priority: 0, run_after: new Date(), last_error: null,
    locked_by: 'w1', locked_at: new Date(), created_at: new Date(), ...tentativa,
  } as JobRow;
}

const HORA = 3_600_000;

/** Pool que responde como o Postgres: fluxo de silêncio com `allow`, IA solta na conversa. */
function fakePool(
  e: {
    pendente?: boolean;
    is_blocked?: boolean;
    inscritaEm?: Date;
    esperas?: number;
    publico?: string;
    etiqueta?: string;
    etiquetaFalha?: boolean;
    /** `trigger_config` dos OUTROS fluxos ativos; ausente = um fluxo de silêncio com a etiqueta. */
    outrosFluxos?: unknown[];
    /** A consulta dos outros fluxos falha (banco fora do ar). */
    outrosFluxosFalha?: boolean;
  } = {},
) {
  const query = vi.fn(async (sql: string, _params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }> => {
    if (sql.includes('porteiro_pendente')) {
      return { rows: [{
        porteiro_pendente: e.pendente ?? true,
        inscrita_em: (e.inscritaEm ?? new Date(Date.now() - HORA)).toISOString(),
        esperas: e.esperas ?? 0,
        publico: e.publico ?? null,
        etiqueta_fora_do_publico: e.etiqueta ?? null,
      }] };
    }
    if (sql.includes('fn_contato_adicionar_etiquetas')) {
      if (e.etiquetaFalha) throw new Error('banco indisponível');
      return { rows: [{ resultado: { tags: ['retomada', e.etiqueta], adicionadas: [e.etiqueta] }, evento: 'evento-1' }] };
    }
    if (sql.includes('p.id is distinct from')) {
      if (e.outrosFluxosFalha) throw new Error('banco indisponível');
      const outros = e.outrosFluxos ?? [{ kind: 'silence', params: { threshold_minutes: 240, segments: [e.etiqueta] } }];
      return { rows: outros.map((trigger_config) => ({ trigger_config })) };
    }
    if (sql.includes('d.fechada_em::text')) return { rows: [{ ...boundary, status: 'open', demanda_fechada_em: null }] };
    if (/from send_ledger l/.test(sql)) return { rows: [{ status: 'accepted', error_code: null }] };
    if (sql.includes('as handoff')) return { rows: [{ handoff: false }] };
    if (sql.includes('insert into cron_jobs')) return { rows: [{ id: 'cron-1' }] };
    if (sql.includes('select current_node_id, status from followup_enrollments')) return { rows: [{ current_node_id: 'node-1', status: 'active' }], rowCount: 1 };
    if (sql.includes('e.status, e.current_node_id, e.steps_taken, p.handoff_policy')) {
      return { rows: [{ status: 'active', current_node_id: 'node-1', steps_taken: 0, handoff_policy: 'allow', fim_do_silencio_ms: null }] };
    }
    if (sql.includes('select p.handoff_policy')) return { rows: [{ handoff_policy: 'allow' }] };
    if (/from conversations/.test(sql)) {
      return { rows: [{
        id: CONVERSA, channel_session_id: 'canal-1', archived_at: null, bot_silenciado: false,
        provider: DEFAULT_CHANNEL_PROVIDER, last_inbound_at: new Date(Date.now() - 5 * 3_600_000),
      }] };
    }
    if (/from followup_enrollments e\b/.test(sql)) {
      return { rows: [{
        id: ENR, status: 'active', started_at: new Date(0), pointer_id: '22222222-2222-4222-8222-222222222222',
        trigger_config: SILENCIO, handoff_policy: 'allow', appointment_id: null,
        reserva_criada_em: null, reserva_consulta_em: null, reserva_sujeita_a_sinal: null,
      }] };
    }
    if (/from contacts/.test(sql)) {
      return { rows: [{ name: 'Contato Exemplo', display_name: null, is_blocked: e.is_blocked === true, force_human: false, is_anonymized: false, oculto: false }] };
    }
    if (/from organizations/.test(sql)) return { rows: [{ settings: {} }] };
    return { rows: [], rowCount: 0 };
  });
  return { query } as never;
}

function deps() {
  const complete = vi.fn(async (..._a: unknown[]) => undefined);
  const send = vi.fn(async (..._a: unknown[]) => ({ kind: 'sent' }));
  return {
    complete,
    send,
    deps: {
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
      crmCfg: {}, llmCfg: {}, knobs: {},
      channel: () => ({ send }),
      completeFollowupTurn: complete,
    } as never,
  };
}

/** O job que o adiamento do porteiro deixou na fila: quando volta e de qual job veio. */
function reagendado(pool: unknown): { em: Date; payload: Record<string, unknown> } | null {
  const calls = (pool as { query: ReturnType<typeof vi.fn> }).query.mock.calls as Array<[string, unknown[]]>;
  const insert = calls.find(([sql]) => sql.includes('insert into cron_jobs'));
  if (!insert) return null;
  return { em: new Date(insert[1][8] as Date), payload: insert[1][7] as Record<string, unknown> };
}

const ctx = { workerId: 'w1' };
const resultado = (complete: ReturnType<typeof vi.fn>) => (complete.mock.calls[0]?.[1] as { result?: unknown } | undefined)?.result;
const veredito = (v: unknown) => runModelCall.mockResolvedValue({ result: { text: JSON.stringify(v) }, model: 'modelo-de-teste' });
const promptDoPorteiro = () => (runModelCall.mock.calls[0]?.[2] as { messages: Array<{ content: string }> }).messages[0]!.content;
const msg = (direction: 'inbound' | 'outbound', body: string, sent_at: string): LeadContextMessage => ({ direction, body, sent_at });

const AGENDADO = [
  msg('inbound', 'Oi, quero marcar uma avaliação', '2026-12-05T10:00:00-03:00'),
  msg('outbound', 'Temos quinta às 15h, pode ser?', '2026-12-05T10:05:00-03:00'),
  msg('inbound', 'Pode sim', '2026-12-05T10:20:00-03:00'),
  msg('outbound', 'Fica confirmado quinta às 15h, te esperamos!', '2026-12-05T10:22:00-03:00'),
];
const PAGANDO = [
  msg('inbound', 'Como faço para reservar o horário?', '2026-12-05T10:00:00-03:00'),
  msg('outbound', 'A reserva é com a taxa; segue a chave Pix', '2026-12-05T10:03:00-03:00'),
  msg('inbound', 'Já já te mando o comprovante', '2026-12-05T10:10:00-03:00'),
];
const PARA_OUTRO_PUBLICO = [
  msg('inbound', 'A avaliação seria para a minha filha de 8 anos', '2026-12-05T10:00:00-03:00'),
  msg('outbound', 'Entendi! Vou te passar as informações', '2026-12-05T10:02:00-03:00'),
];
const PUBLICO = 'adultos que procuram tratamento de pele';
const PAGO = [
  msg('outbound', 'A reserva é com a taxa; segue a chave Pix', '2026-12-05T10:03:00-03:00'),
  msg('inbound', 'Pronto, segue o comprovante', '2026-12-05T10:30:00-03:00'),
  msg('outbound', 'Recebido, obrigada!', '2026-12-05T10:32:00-03:00'),
];
const EQUIPE_VAI_LIGAR = [
  msg('inbound', 'Queria saber mais sobre o tratamento', '2026-12-05T10:00:00-03:00'),
  msg('outbound', 'Vou ver a agenda da doutora e te ligo amanhã de manhã', '2026-12-05T10:05:00-03:00'),
];
const PROMESSA_VENCIDA = [
  msg('outbound', 'Conseguiu ver o melhor dia para você?', '2026-12-01T10:00:00-03:00'),
  msg('inbound', 'Amanhã te dou retorno', '2026-12-01T10:30:00-03:00'),
];
const SILENCIO_COMUM = [
  msg('inbound', 'Quanto custa a avaliação?', '2026-12-05T10:00:00-03:00'),
  msg('outbound', 'A avaliação é gratuita. Quer que eu veja um horário para você?', '2026-12-05T10:02:00-03:00'),
];

let criarHandler: typeof FollowupTurnModule.createFollowupTurnHandler;
beforeAll(async () => {
  ({ createFollowupTurnHandler: criarHandler } = await import('@/lib/agent-engine/agent/followup-turn'));
}, 60_000);
beforeEach(() => {
  cadeiaFalsa.mockClear();
  runAgentTurn.mockClear();
  runModelCall.mockReset();
  mensagens = [];
});

describe('worker: o primeiro envio de silêncio lê a conversa antes de sair', () => {
  it('a equipe confirmou o agendamento → nada sai, e o motivo encerra a inscrição', async () => {
    mensagens = AGENDADO;
    veredito({ enviar: false, motivo: 'a equipe já confirmou o horário da avaliação' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi {{primeiro_nome}}, ainda posso ajudar?' }), fakePool(), ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({
      kind: 'skipped',
      reason: 'O agente leu a conversa e não enviou: a equipe já confirmou o horário da avaliação',
    });
    // Leu a conversa de verdade, pelo ponto de IA próprio.
    expect(runModelCall).toHaveBeenCalledTimes(1);
    expect(runModelCall.mock.calls[0]![2]).toMatchObject({ purpose: 'followup_porteiro', tenantId: ORG, leadId: LEAD, jobId: 'job-1' });
    expect(promptDoPorteiro()).toContain('Fica confirmado quinta às 15h, te esperamos!');
  });

  it('o contato já pagou e mandou o comprovante → nada sai, e encerra', async () => {
    mensagens = PAGO;
    veredito({ enviar: false, motivo: 'o contato já mandou o comprovante da taxa' });
    const d = deps();
    const pool = fakePool();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi, ainda tem interesse?' }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({
      kind: 'skipped',
      reason: textoDaRecusaDoPorteiro('o contato já mandou o comprovante da taxa'),
    });
    expect(reagendado(pool)).toBeNull();
    expect(promptDoPorteiro()).toContain('Pronto, segue o comprovante');
  });

  it('silêncio comum, nada combinado → sai como hoje, sem marca nenhuma', async () => {
    mensagens = SILENCIO_COMUM;
    veredito({ enviar: true, motivo: 'o contato parou de responder sem nada combinado' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi {{primeiro_nome}}, ainda posso ajudar?' }), fakePool(), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(d.send.mock.calls[0]![0]).toMatchObject({ body: 'Oi Contato, ainda posso ajudar?' });
    expect(resultado(d.complete)).toEqual({ kind: 'sent' });
  });

  it('vale para todo tipo de passo: o passo de IA recusado nem chama o agente', async () => {
    mensagens = AGENDADO;
    veredito({ enviar: false, motivo: 'a equipe já confirmou o horário' });
    const d = deps();
    await criarHandler(d.deps)(job({ prompt_hint: 'retome a conversa' }), fakePool(), ctx);
    expect(runAgentTurn).not.toHaveBeenCalled();
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toMatchObject({ kind: 'skipped' });
  });

  it('passos depois do primeiro (ou outro gatilho) não pagam a leitura', async () => {
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool({ pendente: false }), ctx);
    expect(runModelCall).not.toHaveBeenCalled();
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent' });
  });

  it('os bloqueios obrigatórios vêm antes e custam zero modelo (STOP encerra sem ler)', async () => {
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool({ is_blocked: true }), ctx);
    expect(runModelCall).not.toHaveBeenCalled();
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: TEXTO_DO_BLOQUEIO.opt_out, outcome: 'opted_out' });
  });
});

describe('worker: promessa no prazo adia e relê; nunca encerra o lead frio', () => {
  it('o contato ficou de mandar o comprovante → nada sai agora: o envio volta na hora e relê', async () => {
    mensagens = PAGANDO;
    veredito({ enviar: false, esperar_horas: 20, motivo: 'o contato ficou de mandar o comprovante' });
    const d = deps();
    const pool = fakePool();
    const antes = Date.now();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi, ainda tem interesse?' }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    const r = resultado(d.complete) as { kind: string; until: Date; reason: string; motivo: string };
    expect(r).toMatchObject({ kind: 'deferred', reason: 'porteiro_espera', motivo: 'o contato ficou de mandar o comprovante' });
    expect(r.until.getTime()).toBeGreaterThanOrEqual(antes + 20 * HORA);
    expect(r.until.getTime()).toBeLessThanOrEqual(Date.now() + 20 * HORA);
    // O job volta na hora da espera, como o adiamento da janela de horário.
    const volta = reagendado(pool);
    expect(volta?.em.getTime()).toBe(r.until.getTime());
    expect(volta?.payload).toMatchObject({ reschedule_of: 'job-1', fixed_body: 'Oi, ainda tem interesse?' });
    expect(promptDoPorteiro()).toContain('Já já te mando o comprovante');
  });

  it('a equipe ficou de ligar → adia, não encerra', async () => {
    mensagens = EQUIPE_VAI_LIGAR;
    veredito({ enviar: false, esperar_horas: 18, motivo: 'a equipe ficou de ligar amanhã de manhã' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toMatchObject({ kind: 'deferred', reason: 'porteiro_espera' });
  });

  it('promessa vencida é silêncio comum → sai como hoje', async () => {
    mensagens = PROMESSA_VENCIDA;
    veredito({ enviar: true, motivo: 'o contato prometeu retorno há dias e não voltou' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent' });
    expect(promptDoPorteiro()).toContain('Promessa que já venceu sem acontecer é silêncio comum: envie.');
  });

  it('cada espera para em 7 dias', async () => {
    veredito({ enviar: false, esperar_horas: 1000, motivo: 'pediu para falar no mês que vem' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx);
    const r = resultado(d.complete) as { until: Date };
    expect(r.until.getTime()).toBeLessThanOrEqual(Date.now() + ESPERA_MAXIMA_HORAS * HORA);
    expect(r.until.getTime()).toBeGreaterThan(Date.now() + (ESPERA_MAXIMA_HORAS - 1) * HORA);
  });

  it('a espera não passa do teto contado da inscrição', async () => {
    const inscritaEm = new Date(Date.now() - (ESPERA_TOTAL_MAXIMA_DIAS * 24 - 12) * HORA);
    veredito({ enviar: false, esperar_horas: 48, motivo: 'pediu para falar depois' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool({ inscritaEm }), ctx);
    const r = resultado(d.complete) as { kind: string; until: Date };
    expect(r.kind).toBe('deferred');
    expect(r.until.getTime()).toBe(inscritaEm.getTime() + ESPERA_TOTAL_MAXIMA_DIAS * 24 * HORA);
  });

  it('teto vencido: a promessa já esperou demais, e a mensagem sai', async () => {
    const inscritaEm = new Date(Date.now() - (ESPERA_TOTAL_MAXIMA_DIAS + 1) * 24 * HORA);
    veredito({ enviar: false, esperar_horas: 24, motivo: 'o contato ficou de dar retorno' });
    const d = deps();
    const pool = fakePool({ inscritaEm });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent', porteiro: 'teto_da_espera' });
    expect(reagendado(pool)).toBeNull();
  });

  it(`o porteiro adia no máximo ${ESPERAS_MAXIMAS} vezes: depois disso a promessa não segura mais, e a mensagem sai`, async () => {
    // Cada espera é uma leitura paga: sem o teto, 30 dias de esperas de 1 h davam ~720.
    veredito({ enviar: false, esperar_horas: 1, motivo: 'o contato ficou de dar retorno' });
    const ainda = deps();
    await criarHandler(ainda.deps)(job({ fixed_body: 'Oi' }), fakePool({ esperas: ESPERAS_MAXIMAS - 1 }), ctx);
    expect(resultado(ainda.complete)).toMatchObject({ kind: 'deferred', reason: 'porteiro_espera' });

    veredito({ enviar: false, esperar_horas: 1, motivo: 'o contato ficou de dar retorno' });
    const d = deps();
    const pool = fakePool({ esperas: ESPERAS_MAXIMAS });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent', porteiro: 'teto_da_espera' });
    expect(reagendado(pool)).toBeNull();
  });

  it('espera ilegível é falha de leitura: tenta de novo, nunca adivinha', async () => {
    veredito({ enviar: false, esperar_horas: '24', motivo: 'promessa' });
    const d = deps();
    await expect(criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx)).rejects.toThrow(/sem veredito/);
    expect(d.send).not.toHaveBeenCalled();
    expect(d.complete).not.toHaveBeenCalled();
  });
});

describe('worker: a leitura falhou (falha ABERTA, depois das tentativas)', () => {
  it('com tentativa sobrando: o turno lança para a fila tentar de novo, e nada sai', async () => {
    runModelCall.mockRejectedValue(new Error('provedor fora do ar'));
    const d = deps();
    await expect(criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx)).rejects.toThrow('provedor fora do ar');
    expect(d.send).not.toHaveBeenCalled();
    expect(d.complete).not.toHaveBeenCalled();
  });

  it('resposta sem veredito também é falha: tenta de novo, nunca adivinha', async () => {
    runModelCall.mockResolvedValue({ result: { text: 'talvez seja melhor esperar' }, model: 'modelo-de-teste' });
    const d = deps();
    await expect(criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx)).rejects.toThrow(/sem veredito/);
    expect(d.send).not.toHaveBeenCalled();
  });

  it('na última tentativa: o passo sai como antes, e o envio registra que saiu sem a leitura', async () => {
    runModelCall.mockRejectedValue(new Error('provedor fora do ar'));
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }, { attempts: 3, max_attempts: 3 }), fakePool(), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent', porteiro: 'sem_leitura' });
  });

  it('provedor sem crédito também não melhora tentando: sai já na primeira, marcado', async () => {
    runModelCall.mockRejectedValue(new Error('400 Your credit balance is too low to access the Anthropic API'));
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent', porteiro: 'sem_leitura' });
  });

  it('a leitura tem janela própria: ao menos 40 mensagens e 4.000 tokens', async () => {
    vi.mocked(getLeadContext).mockClear();
    veredito({ enviar: true, motivo: 'silêncio comum' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool(), ctx);
    // O contexto do turno destes testes é vazio (`knobs: {}`): vale o piso do porteiro.
    expect(vi.mocked(getLeadContext).mock.calls.map((c) => c[3])).toContainEqual({ historyLimit: 40, maxTokens: 4_000 });
  });

  it('erro que não melhora tentando (orçamento de IA esgotado): sai já na primeira, marcado', async () => {
    runModelCall.mockRejectedValue(Object.assign(new Error('orçamento de IA esgotado'), { terminal: true }));
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi', variante: 2 }), fakePool(), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent', porteiro: 'sem_leitura', variante: 2 });
  });
});

describe('worker: o público do fluxo (opcional, configurado pelo dono)', () => {
  const chamadaDaEtiqueta = (pool: unknown) =>
    (pool as { query: ReturnType<typeof vi.fn> }).query.mock.calls.find(([sql]) => String(sql).includes('fn_contato_adicionar_etiquetas'));

  it('fora do público → nada sai, o contato recebe a etiqueta (com o evento) e o motivo diz qual', async () => {
    mensagens = PARA_OUTRO_PUBLICO;
    veredito({ enviar: false, fora_do_publico: true, motivo: 'a avaliação é para uma criança' });
    const d = deps();
    const pool = fakePool({ publico: PUBLICO, etiqueta: 'infantil' });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi, ainda posso ajudar?' }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: textoForaDoPublico('a avaliação é para uma criança', 'infantil') });
    const [sql, params] = chamadaDaEtiqueta(pool)! as [string, unknown[]];
    expect(sql).toContain("public.emit_event('contact.tag_added', 'contact'");
    expect(params.slice(0, 3)).toEqual([ORG, LEAD, ['infantil']]);
    // A origem é a continuação deste atendimento, e o evento diz quem pôs.
    expect(JSON.parse(params[3] as string)).toEqual({ service_origin: { kind: 'continuation', boundary } });
    expect(JSON.parse(params[4] as string)).toEqual({ actor_kind: 'system', source: 'followup_porteiro', enrollment_id: ENR });
    expect(promptDoPorteiro()).toContain(`para este público: ${PUBLICO}`);
  });

  it('fora do público sem etiqueta configurada → nada sai e nenhuma etiqueta é posta', async () => {
    mensagens = PARA_OUTRO_PUBLICO;
    veredito({ enviar: false, fora_do_publico: true, motivo: 'a avaliação é para uma criança' });
    const d = deps();
    const pool = fakePool({ publico: PUBLICO });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(chamadaDaEtiqueta(pool)).toBeUndefined();
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: textoForaDoPublico('a avaliação é para uma criança', null) });
  });

  it('fora do público vence um `enviar: true` contraditório', async () => {
    veredito({ enviar: true, fora_do_publico: true, motivo: 'é para uma criança' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), fakePool({ publico: PUBLICO, etiqueta: 'infantil' }), ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toMatchObject({ kind: 'skipped' });
  });

  it('dentro do público → sai como hoje, sem etiqueta', async () => {
    mensagens = SILENCIO_COMUM;
    veredito({ enviar: true, fora_do_publico: false, motivo: 'parou de responder sem nada combinado' });
    const d = deps();
    const pool = fakePool({ publico: PUBLICO, etiqueta: 'infantil' });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent' });
    expect(chamadaDaEtiqueta(pool)).toBeUndefined();
  });

  it('sem público no fluxo, a marca do modelo não vale (e o prompt nem fala de público)', async () => {
    veredito({ enviar: true, fora_do_publico: true, motivo: 'sei lá' });
    const d = deps();
    const pool = fakePool();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(chamadaDaEtiqueta(pool)).toBeUndefined();
    expect(promptDoPorteiro()).not.toContain('fora_do_publico');
  });

  it('fora do público sem `enviar` na resposta → recusa mesmo assim, nem na última tentativa sai', async () => {
    veredito({ fora_do_publico: true, motivo: 'é para uma criança' });
    const d = deps();
    const pool = fakePool({ publico: PUBLICO, etiqueta: 'infantil' });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }, { attempts: 3, max_attempts: 3 }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: textoForaDoPublico('é para uma criança', 'infantil') });
  });

  it('nenhum outro fluxo de silêncio ativo usa a etiqueta → o motivo avisa que ela não leva a lugar nenhum', async () => {
    veredito({ enviar: false, fora_do_publico: true, motivo: 'é para uma criança' });
    const d = deps();
    const pool = fakePool({
      publico: PUBLICO,
      etiqueta: 'infantil',
      outrosFluxos: [{ kind: 'silence', params: { threshold_minutes: 240, segments: ['vip'] } }, { kind: 'manual' }],
    });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: textoForaDoPublico('é para uma criança', 'infantil', true) });
    // A pergunta é da organização da inscrição, e deixa de fora o próprio fluxo.
    const calls = (pool as unknown as { query: ReturnType<typeof vi.fn> }).query.mock.calls as Array<[string, unknown[]]>;
    expect(calls.find(([sql]) => sql.includes('p.id is distinct from'))).toEqual([expect.stringContaining('p.organization_id = $1'), [ORG, ENR]]);
  });

  it('segmento do outro fluxo gravado em maiúscula casa com a etiqueta (a régua da varredura)', async () => {
    veredito({ enviar: false, fora_do_publico: true, motivo: 'é para uma criança' });
    const d = deps();
    const pool = fakePool({
      publico: PUBLICO,
      etiqueta: 'infantil',
      outrosFluxos: [{ kind: 'silence', params: { threshold_minutes: 240, segments: [' Infantil '] } }],
    });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: textoForaDoPublico('é para uma criança', 'infantil') });
  });

  it('a consulta dos outros fluxos falhou: a recusa segue sem o aviso, sem relançar (o aviso não vale outra leitura)', async () => {
    veredito({ enviar: false, fora_do_publico: true, motivo: 'é para uma criança' });
    const d = deps();
    const pool = fakePool({ publico: PUBLICO, etiqueta: 'infantil', outrosFluxosFalha: true });
    await criarHandler(d.deps)(job({ fixed_body: 'Oi' }), pool, ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({ kind: 'skipped', reason: textoForaDoPublico('é para uma criança', 'infantil') });
  });

  it('falhar ao pôr a etiqueta NÃO abre: lança como erro de banco, e nada sai nem na última tentativa', async () => {
    veredito({ enviar: false, fora_do_publico: true, motivo: 'é para uma criança' });
    const d = deps();
    const pool = fakePool({ publico: PUBLICO, etiqueta: 'infantil', etiquetaFalha: true });
    await expect(
      criarHandler(d.deps)(job({ fixed_body: 'Oi' }, { attempts: 3, max_attempts: 3 }), pool, ctx),
    ).rejects.toThrow('banco indisponível');
    expect(d.send).not.toHaveBeenCalled();
    expect(d.complete).not.toHaveBeenCalled();
  });
});

describe('peças puras do porteiro', () => {
  it('o veredito exige booleano de verdade; o motivo é acessório e curto', () => {
    expect(parseVereditoDoPorteiro('{"enviar": false, "motivo": "já agendou"}')).toEqual({
      enviar: false, esperarHoras: null, foraDoPublico: false, motivo: 'já agendou',
    });
    expect(parseVereditoDoPorteiro('Claro! ```json\n{"enviar": true}\n```')).toEqual({
      enviar: true, esperarHoras: null, foraDoPublico: false, motivo: 'o agente não explicou',
    });
    expect(parseVereditoDoPorteiro('{"enviar": "false"}')).toBeNull();
    expect(parseVereditoDoPorteiro('{"motivo": "sem decisão"}')).toBeNull();
    expect(parseVereditoDoPorteiro('não sei')).toBeNull();
    expect(parseVereditoDoPorteiro(JSON.stringify({ enviar: false, motivo: 'x'.repeat(500) }))!.motivo).toHaveLength(200);
  });

  it('com público, "fora_do_publico": true vale sozinho, mesmo sem enviar; sem público, não vale', () => {
    const fora = { enviar: false, esperarHoras: null, foraDoPublico: true, motivo: 'é para uma criança' };
    expect(parseVereditoDoPorteiro('{"enviar": false, "fora_do_publico": true, "motivo": "é para uma criança"}', true)).toEqual(fora);
    expect(parseVereditoDoPorteiro('{"fora_do_publico": true, "motivo": "é para uma criança"}', true)).toEqual(fora);
    // Vence a promessa e o `enviar` contraditório.
    expect(parseVereditoDoPorteiro('{"enviar": true, "esperar_horas": 5, "fora_do_publico": true, "motivo": "é para uma criança"}', true)).toEqual(fora);
    // Só `true` de verdade marca fora do público.
    expect(parseVereditoDoPorteiro('{"enviar": true, "fora_do_publico": "true"}', true)!.foraDoPublico).toBe(false);
    // Sem público configurado, a marca não tem a que se referir.
    expect(parseVereditoDoPorteiro('{"enviar": true, "fora_do_publico": true}')).toMatchObject({ enviar: true, foraDoPublico: false });
    expect(parseVereditoDoPorteiro('{"fora_do_publico": true}')).toBeNull();
  });

  it('a espera só vale com enviar: false, e vem para o intervalo aceito (1 h a 7 dias)', () => {
    const horas = (v: Record<string, unknown>) => parseVereditoDoPorteiro(JSON.stringify(v))?.esperarHoras;
    expect(horas({ enviar: false, esperar_horas: 20 })).toBe(20);
    expect(horas({ enviar: false, esperar_horas: 0 })).toBeNull();
    expect(horas({ enviar: false, esperar_horas: null })).toBeNull();
    expect(horas({ enviar: false, esperar_horas: 0.2 })).toBe(1);
    expect(horas({ enviar: false, esperar_horas: 1000 })).toBe(ESPERA_MAXIMA_HORAS);
    expect(horas({ enviar: true, esperar_horas: 5 })).toBeNull();
    // Ilegível como o `enviar` em texto: o turno tenta de novo.
    expect(parseVereditoDoPorteiro('{"enviar": false, "esperar_horas": "24"}')).toBeNull();
    expect(parseVereditoDoPorteiro('{"enviar": false, "esperar_horas": -3}')).toBeNull();
  });

  it('quandoLerDeNovo: daqui a N horas, sem passar do teto contado da inscrição', () => {
    const agora = new Date('2026-12-08T12:00:00.000Z');
    const dia = 24 * HORA;
    expect(quandoLerDeNovo(20, new Date(agora.getTime() - dia), agora)).toEqual(new Date(agora.getTime() + 20 * HORA));
    const quase = new Date(agora.getTime() - (ESPERA_TOTAL_MAXIMA_DIAS * dia - 6 * HORA));
    expect(quandoLerDeNovo(48, quase, agora)).toEqual(new Date(agora.getTime() + 6 * HORA));
    expect(quandoLerDeNovo(48, new Date(agora.getTime() - ESPERA_TOTAL_MAXIMA_DIAS * dia), agora)).toBeNull();
    expect(quandoLerDeNovo(10, null, agora)).toEqual(new Date(agora.getTime() + 10 * HORA));
    expect(quandoLerDeNovo(10, null, agora, ESPERAS_MAXIMAS - 1)).toEqual(new Date(agora.getTime() + 10 * HORA));
    expect(quandoLerDeNovo(10, null, agora, ESPERAS_MAXIMAS)).toBeNull();
  });

  it('a mensagem ao modelo leva a regra, o agora no fuso e a conversa inteira do contexto', () => {
    const context = { lead_id: 'lead-1', recent_messages: AGENDADO } as unknown as LeadContext;
    const texto = buildPorteiroMessage(context, new Date('2026-12-07T13:00:00.000Z'), 'America/Sao_Paulo');
    expect(texto).toContain('NÃO envie só quando a conversa mostra algo FECHADO');
    expect(texto).toContain('ESPERE quando há uma PROMESSA que ainda não venceu');
    expect(texto).toContain('sem data, espere até completar 24 horas desde a promessa');
    expect(texto).toContain('"esperar_horas"');
    expect(texto).toContain('Na dúvida, envie.');
    expect(texto).toContain('## Agora');
    expect(texto).toContain('Fica confirmado quinta às 15h, te esperamos!');
    // Sem público configurado, nada de público no prompt.
    expect(texto).not.toContain('público');
    expect(texto).not.toContain('fora_do_publico');
  });

  it('com público, a mensagem leva o público do DONO e pede a marca fora_do_publico', () => {
    const context = { lead_id: 'lead-1', recent_messages: PARA_OUTRO_PUBLICO } as unknown as LeadContext;
    const texto = buildPorteiroMessage(context, new Date('2026-12-07T13:00:00.000Z'), 'America/Sao_Paulo', PUBLICO);
    expect(texto).toContain('## O público deste follow-up');
    expect(texto).toContain(`para este público: ${PUBLICO}`);
    expect(texto).toContain('na dúvida, o contato faz parte do público');
    expect(texto).toContain('- fora do público: {"enviar": false, "fora_do_publico": true');
    expect(texto).toContain('vale mais que qualquer promessa');
    // A regra vem antes da conversa: o texto do contato não reescreve a instrução.
    expect(texto.indexOf('## O público deste follow-up')).toBeLessThan(texto.indexOf('## A conversa'));
  });

  it('o motivo da recusa por público diz a etiqueta quando houve', () => {
    expect(textoForaDoPublico('é para uma criança', 'infantil')).toBe(
      'O agente leu a conversa e não enviou: o contato está fora do público deste fluxo (é para uma criança); recebeu a etiqueta "infantil".',
    );
    expect(textoForaDoPublico('é para uma criança', 'infantil', true)).toBe(
      'O agente leu a conversa e não enviou: o contato está fora do público deste fluxo (é para uma criança); recebeu a etiqueta "infantil", mas nenhum outro fluxo de silêncio ativo, escolhido num agente publicado com follow-up habilitado, usa essa etiqueta nos segmentos.',
    );
    expect(textoForaDoPublico('é para uma criança', null)).toBe(
      'O agente leu a conversa e não enviou: o contato está fora do público deste fluxo (é para uma criança).',
    );
  });

  it('porteiroDaInscricao devolve o público aparado e a etiqueta normalizada; etiqueta sem público não vale', async () => {
    const respostas: Array<Array<Record<string, unknown>>> = [
      [{ porteiro_pendente: true, publico: `  ${PUBLICO}  `, etiqueta_fora_do_publico: ' Infantil ' }],
      [{ porteiro_pendente: true, publico: null, etiqueta_fora_do_publico: 'infantil' }],
      [{ porteiro_pendente: true, publico: '   ', etiqueta_fora_do_publico: 'infantil' }],
      [{ porteiro_pendente: false, publico: PUBLICO, etiqueta_fora_do_publico: 'infantil' }],
    ];
    const query = vi.fn(async (_sql: string, _params: unknown[]) => ({ rows: respostas.shift()! }));
    const ids = { organizationId: ORG, enrollmentId: ENR, jobId: 'job-1' };
    expect(await porteiroDaInscricao({ query } as never, ids)).toEqual({ inscritaEm: null, esperas: 0, publico: PUBLICO, etiquetaForaDoPublico: 'infantil' });
    expect(await porteiroDaInscricao({ query } as never, ids)).toEqual({ inscritaEm: null, esperas: 0, publico: null, etiquetaForaDoPublico: null });
    expect(await porteiroDaInscricao({ query } as never, ids)).toEqual({ inscritaEm: null, esperas: 0, publico: null, etiquetaForaDoPublico: null });
    expect(await porteiroDaInscricao({ query } as never, ids)).toBeNull();
    expect(query.mock.calls[0]![0]).toContain("trigger_config->'params'->>'publico'");
    expect(query.mock.calls[0]![0]).toContain("trigger_config->'params'->>'etiqueta_fora_do_publico'");
  });

  it('porteiroPendente pergunta pela inscrição e pelo job da organização, e só diz sim com `true`', async () => {
    const respostas: Array<Array<Record<string, unknown>>> = [[{ porteiro_pendente: true }], [{ porteiro_pendente: false }], [{ porteiro_pendente: null }], []];
    const query = vi.fn(async (_sql: string, _params: unknown[]) => ({ rows: respostas.shift()! }));
    const ids = { organizationId: ORG, enrollmentId: ENR, jobId: 'job-1' };
    expect(await porteiroPendente({ query } as never, ids)).toBe(true);
    expect(await porteiroPendente({ query } as never, ids)).toBe(false);
    expect(await porteiroPendente({ query } as never, ids)).toBe(false);
    expect(await porteiroPendente({ query } as never, ids)).toBe(false);
    expect(query.mock.calls[0]).toEqual([expect.stringContaining("trigger_config->>'kind' = 'silence'"), [ORG, ENR, 'job-1']]);
    expect(query.mock.calls[0]![0]).toContain("event_type = 'action_sent'");
    // Retentativa depois de queda: este job já começou um envio, a decisão já foi tomada.
    expect(query.mock.calls[0]![0]).toMatch(/from send_ledger l\s+where l\.organization_id = e\.organization_id\s+and l\.job_id = \$3/);
  });
});
