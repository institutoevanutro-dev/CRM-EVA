/**
 * O ESPAÇAMENTO DO NÚMERO CONTA DA ÚLTIMA BOLHA, NÃO DO INÍCIO DO ENVIO.
 *
 * Um envio de várias bolhas (as imagens da Resposta rápida do follow-up) passa
 * UMA vez pela cadeia: as bolhas saem dentro do mesmo `send`, com a pausa
 * anti-ban entre elas. O `pacing_ledger` gravava o `now` lido ANTES do lock —
 * o início do envio —, e o próximo envio do número media o 1,2 s a partir dali.
 *
 * Cenário do revisor, com relógio controlado: 3 imagens saem em T0+0,1 s,
 * T0+1,8 s e T0+3,5 s; outro job no mesmo número lê o relógio em T0+3,6 s.
 * Com o ledger em T0 ele saía 0,1 s depois da última imagem.
 *
 * O teto do dia segue contando UM disparo pela sequência, como a mensagem
 * dividida (`split-message.ts`) — o teto mede quem o número aborda (`engine.ts`).
 *
 * Sabotagem prevista: gravar `args.now` de volta em `recordSend` deixa o
 * segundo envio a 100 ms da última imagem.
 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';

import { pacingGate, runBeforeSend, type RunBeforeSendArgs } from '@/lib/agent-engine/guardrails/before-send';
import { PACING_DEFAULTS } from '@/lib/agent-engine/pacing/defaults';

const T0 = new Date('2026-07-28T13:00:00Z').getTime(); // 10h BRT, terça — dentro da janela

describe('pacing de um envio com várias bolhas', () => {
  it('⭐ quem vem depois espera 1,2 s contados da ÚLTIMA bolha; o teto conta um disparo', async () => {
    let relogio = T0;
    const ledger: Array<{ sentAt: Date; resposta: boolean }> = [];
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        const q = String(sql);
        if (q.includes('from channel_sessions')) return { rows: [{ provider: 'waha' }] };
        if (q.includes('insert into pacing_ledger')) {
          ledger.push({ sentAt: params![2] as Date, resposta: params![3] as boolean });
          return { rows: [], rowCount: 1 };
        }
        if (q.includes('from pacing_ledger')) {
          const ultimo = ledger.reduce<Date | null>((m, l) => (m === null || l.sentAt > m ? l.sentAt : m), null);
          return { rows: [{ last_sent_at: ultimo, sent_today: String(ledger.filter((l) => !l.resposta).length) }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = { connect: vi.fn(async () => client), query: vi.fn(async () => ({ rows: [{ id: 't' }] })) } as unknown as pg.Pool;
    const args = (extras: Partial<RunBeforeSendArgs>): RunBeforeSendArgs => ({
      pool,
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      tenantId: '00000000-0000-4000-8000-000000000001',
      leadId: '00000000-0000-4000-8000-000000000002',
      channelSessionId: '00000000-0000-4000-8000-000000000004',
      body: 'Olha a nossa oferta',
      optedOutThisTurn: false,
      crmDailyLimit: null,
      now: new Date(relogio),
      clock: () => new Date(relogio),
      rng: () => 0, // jitter zero: a régua é o throttle puro
      sleep: async (ms) => {
        relogio += ms;
      },
      gates: [pacingGate],
      send: async () => ({ kind: 'sent', idempotencyKey: 'k', messageId: 'm' }),
      ...extras,
    });

    // Job A: três imagens dentro do mesmo `send`, com a pausa entre elas.
    const bolhas: number[] = [];
    const a = await runBeforeSend(
      args({
        send: async () => {
          for (const pausa of [100, 1_700, 1_700]) {
            relogio += pausa;
            bolhas.push(relogio);
          }
          return { kind: 'sent', idempotencyKey: 'k', messageId: 'm' };
        },
      }),
    );
    expect(a.status).toBe('sent');
    const ultimaBolha = bolhas.at(-1)!;
    expect(ultimaBolha).toBe(T0 + 3_500);

    // Job B no mesmo número lê o relógio 100 ms depois da última imagem.
    relogio = ultimaBolha + 100;
    let envioDeB = 0;
    const b = await runBeforeSend(
      args({
        send: async () => {
          envioDeB = relogio;
          return { kind: 'sent', idempotencyKey: 'k', messageId: 'm' };
        },
      }),
    );
    expect(b.status).toBe('sent');
    expect(envioDeB - ultimaBolha).toBeGreaterThanOrEqual(PACING_DEFAULTS.throttleMs);

    // Teto do dia: a sequência de A conta UM disparo (paridade com a mensagem dividida).
    expect(ledger.filter((l) => !l.resposta)).toHaveLength(2);
  });

  it('controle: sem `clock`, grava o `now` como antes (chamadores que não o passam não mudam)', async () => {
    const gravados: unknown[] = [];
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        if (String(sql).includes('insert into pacing_ledger')) gravados.push(params![2]);
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = { connect: vi.fn(async () => client), query: vi.fn(async () => ({ rows: [{ id: 't' }] })) } as unknown as pg.Pool;
    const now = new Date(T0);
    await runBeforeSend({
      pool,
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      tenantId: '00000000-0000-4000-8000-000000000001',
      leadId: '00000000-0000-4000-8000-000000000002',
      channelSessionId: '00000000-0000-4000-8000-000000000004',
      body: 'oi',
      optedOutThisTurn: false,
      crmDailyLimit: null,
      now,
      rng: () => 0,
      sleep: async () => {},
      gates: [],
      send: async () => ({ kind: 'sent', idempotencyKey: 'k', messageId: 'm' }),
    });
    expect(gravados).toEqual([now]);
  });
});
