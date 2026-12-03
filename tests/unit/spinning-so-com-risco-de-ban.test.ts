/**
 * A TRAVA DE CÓPIA IDÊNTICA (`spinning`) SÓ ARMA ONDE O CANAL PODE SER BANIDO.
 *
 * O defeito: no número oficial, o 1º passo de um fluxo (a mesma foto com a mesma
 * legenda para todo lead novo) era vetado por `mass_identical` a partir da 3ª
 * cópia, adiado 3 vezes e cancelado. Lá mensagem idêntica é o normal (modelo
 * aprovado é idêntico por definição): a trava não protegia número nenhum.
 *
 * O conserto lê a capability `banRisk`, a mesma do anti-ban do `pacingGate`
 * (invariante 3 de `docs/doctrine/restricao-de-canal.md`). No WAHA nada muda: a
 * 3ª cópia igual continua vetada e a cópia enviada continua entrando na janela.
 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';

import {
  BEFORE_SEND_GATES,
  runBeforeSend,
  type GateContext,
} from '@/lib/agent-engine/guardrails/before-send';
import { PACING_DEFAULTS } from '@/lib/agent-engine/pacing/defaults';
import { SPINNING_DEFAULTS } from '@/lib/agent-engine/spinning/defaults';
import { hashNormalized, normalizeCopy } from '@/lib/agent-engine/spinning/engine';
import { CHANNEL_CAPABILITIES, PROVIDERS_DE_MENSAGEM } from '@/lib/channels/capabilities';
import type { ChannelProvider } from '@/lib/channels/capabilities';
import type { Logger } from '@/lib/agent-engine/obs/logger';

const spinningGate = BEFORE_SEND_GATES.find((g) => g.name === 'spinning')!;
const LEGENDA = 'Conheça o nosso espaço, preparado para receber você com todo o conforto.';
const COPIA = { normalizedText: normalizeCopy(LEGENDA), normalizedHash: hashNormalized(normalizeCopy(LEGENDA)) };
const DUAS_IGUAIS = [COPIA, COPIA];

function ctx(provider: ChannelProvider): GateContext {
  return {
    now: new Date('2026-12-01T13:00:00Z'),
    body: LEGENDA,
    optedOut: false,
    provider,
    pacing: {
      knobs: PACING_DEFAULTS,
      state: { lastSentAt: null, sentToday: 0, numberActivatedAt: null },
      crmDailyLimit: null,
      rng: () => 0,
    },
    spinning: { knobs: SPINNING_DEFAULTS, window: DUAS_IGUAIS },
    promise: { table: null },
    semanticPromise: null,
    disclosure: { template: null, isFirstOutbound: false, mode: 'inject' },
    lgpd: null,
    casesEnabled: false,
    hasOpenCase: false,
    openedCaseThisTurn: false,
  };
}

describe('o gate de cópia idêntica segue o banRisk do canal', () => {
  it('WAHA: a 3ª cópia igual continua vetada', () => {
    const v = spinningGate.evaluate(ctx('waha'));
    expect(v.pass).toBe(false);
    if (v.pass) throw new Error('inalcançável');
    expect(v.code).toBe('mass_identical');
  });

  it('oficial da Meta: a mesma 3ª cópia passa, com skipped no trace', () => {
    const v = spinningGate.evaluate(ctx('meta_cloud'));
    expect(v).toEqual({ pass: true, skipped: 'not_applicable' });
  });

  // Derivado da matriz: canal novo entra aqui sem ninguém lembrar dele.
  it.each(PROVIDERS_DE_MENSAGEM)('%s: veta se e só se o canal declara banRisk', (p) => {
    const v = spinningGate.evaluate(ctx(p));
    expect(v.pass).toBe(!CHANNEL_CAPABILITIES[p].banRisk);
  });
});

/** O caminho real do envio: provider lido do banco, janela lida do banco, cópia gravada. */
async function enviaComProviderNoBanco(provider: string, janela: typeof DUAS_IGUAIS) {
  const gravouCopia = vi.fn();
  const client = {
    query: vi.fn(async (sql: string) => {
      const q = String(sql);
      if (q.includes('from channel_sessions')) return { rows: [{ provider }] };
      if (q.includes('insert into outbound_copies')) gravouCopia();
      else if (q.includes('from outbound_copies'))
        return {
          rows: janela.map((c) => ({ normalized_text: c.normalizedText, normalized_hash: c.normalizedHash })),
        };
      return { rows: [] };
    }),
    release: vi.fn(),
  };
  const pool = {
    connect: vi.fn().mockResolvedValue(client),
    query: vi.fn().mockResolvedValue({ rows: [{ id: 'trace-1' }] }),
  } as unknown as pg.Pool;
  const log: Logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const result = await runBeforeSend({
    pool,
    log,
    tenantId: '00000000-0000-4000-8000-000000000001',
    leadId: '00000000-0000-4000-8000-000000000002',
    jobId: '00000000-0000-4000-8000-000000000003',
    channelSessionId: '00000000-0000-4000-8000-000000000004',
    body: LEGENDA,
    optedOutThisTurn: false,
    crmDailyLimit: null,
    now: new Date('2026-12-01T13:00:00Z'),
    rng: () => 0,
    sleep: async () => {},
    gates: [spinningGate],
    send: async () => ({ kind: 'sent', idempotencyKey: 'k', messageId: 'm' }),
  });
  return { result, gravouCopia };
}

describe('runBeforeSend: oficial envia e não guarda a cópia; WAHA segue igual', () => {
  it('oficial da Meta: envia na 1ª tentativa e não grava em outbound_copies', async () => {
    const { result, gravouCopia } = await enviaComProviderNoBanco('meta_cloud', DUAS_IGUAIS);
    expect(result.status).toBe('sent');
    expect(result.trace).toEqual([{ gate: 'spinning', verdict: 'skipped', code: 'not_applicable' }]);
    expect(gravouCopia).not.toHaveBeenCalled();
  });

  it('WAHA: com duas iguais na janela, veta mass_identical', async () => {
    const { result } = await enviaComProviderNoBanco('waha', DUAS_IGUAIS);
    expect(result.status).toBe('vetoed');
    if (result.status !== 'vetoed') throw new Error('inalcançável');
    expect(result.code).toBe('mass_identical');
  });

  it('WAHA: envio aceito continua entrando na janela', async () => {
    const { result, gravouCopia } = await enviaComProviderNoBanco('waha', []);
    expect(result.status).toBe('sent');
    expect(gravouCopia).toHaveBeenCalledTimes(1);
  });
});
