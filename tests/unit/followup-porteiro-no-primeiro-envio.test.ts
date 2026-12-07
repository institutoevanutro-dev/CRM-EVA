/**
 * O PORTEIRO DO FOLLOW-UP DE SILÊNCIO (`followup-porteiro.ts`).
 *
 * O defeito: numa clínica que agenda fora do CRM, o antirresfriamento (gatilho
 * de silêncio, "Seguir mesmo com a equipe atendendo") mandou a primeira mensagem
 * para quem a equipe tinha acabado de agendar e para quem estava pagando a
 * taxa. Nada no banco dizia isso; só a conversa. Aqui se prende, no turno do
 * worker, que o primeiro envio de silêncio lê a conversa antes de sair:
 *
 *  - a equipe confirmou o agendamento → nada sai, e o motivo vai à inscrição;
 *  - o contato está pagando a taxa → nada sai;
 *  - silêncio comum, nada combinado → sai como hoje;
 *  - a leitura falhou → a fila tenta de novo; na última tentativa (ou com erro
 *    que não melhora tentando) o passo sai como antes, marcado `sem_leitura`.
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
  buildPorteiroMessage,
  parseVereditoDoPorteiro,
  porteiroPendente,
  textoDaRecusaDoPorteiro,
} from '@/lib/agent-engine/agent/followup-porteiro';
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

/** Pool que responde como o Postgres: fluxo de silêncio com `allow`, IA solta na conversa. */
function fakePool(e: { pendente?: boolean; is_blocked?: boolean } = {}) {
  const query = vi.fn(async (sql: string): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number }> => {
    if (sql.includes('porteiro_pendente')) return { rows: [{ porteiro_pendente: e.pendente ?? true }] };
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

  it('o contato está pagando a taxa → nada sai', async () => {
    mensagens = PAGANDO;
    veredito({ enviar: false, motivo: 'o contato está pagando a taxa de reserva' });
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi, ainda tem interesse?' }), fakePool(), ctx);
    expect(d.send).not.toHaveBeenCalled();
    expect(resultado(d.complete)).toEqual({
      kind: 'skipped',
      reason: textoDaRecusaDoPorteiro('o contato está pagando a taxa de reserva'),
    });
    expect(promptDoPorteiro()).toContain('Já já te mando o comprovante');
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

  it('erro que não melhora tentando (orçamento de IA esgotado): sai já na primeira, marcado', async () => {
    runModelCall.mockRejectedValue(Object.assign(new Error('orçamento de IA esgotado'), { terminal: true }));
    const d = deps();
    await criarHandler(d.deps)(job({ fixed_body: 'Oi', variante: 2 }), fakePool(), ctx);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(resultado(d.complete)).toEqual({ kind: 'sent', porteiro: 'sem_leitura', variante: 2 });
  });
});

describe('peças puras do porteiro', () => {
  it('o veredito exige booleano de verdade; o motivo é acessório e curto', () => {
    expect(parseVereditoDoPorteiro('{"enviar": false, "motivo": "já agendou"}')).toEqual({ enviar: false, motivo: 'já agendou' });
    expect(parseVereditoDoPorteiro('Claro! ```json\n{"enviar": true}\n```')).toEqual({ enviar: true, motivo: 'o agente não explicou' });
    expect(parseVereditoDoPorteiro('{"enviar": "false"}')).toBeNull();
    expect(parseVereditoDoPorteiro('{"motivo": "sem decisão"}')).toBeNull();
    expect(parseVereditoDoPorteiro('não sei')).toBeNull();
    expect(parseVereditoDoPorteiro(JSON.stringify({ enviar: false, motivo: 'x'.repeat(500) }))!.motivo).toHaveLength(200);
  });

  it('a mensagem ao modelo leva a regra, o agora no fuso e a conversa inteira do contexto', () => {
    const context = { lead_id: 'lead-1', recent_messages: AGENDADO } as unknown as LeadContext;
    const texto = buildPorteiroMessage(context, new Date('2026-12-07T13:00:00.000Z'), 'America/Sao_Paulo');
    expect(texto).toContain('NÃO envie quando');
    expect(texto).toContain('Na dúvida, envie.');
    expect(texto).toContain('## Agora');
    expect(texto).toContain('Fica confirmado quinta às 15h, te esperamos!');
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
