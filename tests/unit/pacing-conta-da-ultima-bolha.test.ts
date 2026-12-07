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
 *
 * A OUTRA METADE (como a campanha, `lib/campanhas/rodada.ts`): gravar a hora real
 * sem DECIDIR com a hora real faz a espera crescer na fila. Oito follow-ups do
 * mesmo número leem o relógio juntos (concorrência 8, a fila é por contato) e
 * esperam o lock um atrás do outro: com o `now` de antes do lock, cada um conta
 * o throttle a partir de um registro que está no futuro dele, e as esperas
 * dobravam (0,1 / 1,5 / 4,3 / 9,9 … 177 s, com o lock preso). A cadeia relê o
 * relógio sob o lock. Sabotagem prevista: voltar `loadPacingState` e `ctx.now`
 * para `args.now` faz a 3ª espera passar de throttle + jitter.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type pg from 'pg';
import ts from 'typescript';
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

describe('fila no lock do número', () => {
  it('⭐ oito envios que leram o relógio juntos saem a throttle + jitter um do outro — a espera não cresce', async () => {
    const N = 8; // QUEUE_MAX_CONCURRENCY padrão
    const DURACAO_DO_ENVIO = 100;
    const teto = PACING_DEFAULTS.throttleMs + PACING_DEFAULTS.jitterMaxMs;
    let relogio = T0;
    const ledger: Date[] = [];
    // O lock do número: quem chega espera quem está com ele dar commit/rollback.
    let vez: Promise<void> = Promise.resolve();
    const cliente = () => {
      let soltar = (): void => {};
      return {
        query: vi.fn(async (sql: string, params?: unknown[]) => {
          const q = String(sql);
          if (q.includes('pg_advisory_xact_lock')) {
            const anterior = vez;
            vez = new Promise<void>((r) => {
              soltar = r;
            });
            await anterior;
            return { rows: [] };
          }
          if (q === 'commit' || q === 'rollback') {
            soltar();
            return { rows: [] };
          }
          if (q.includes('from channel_sessions')) return { rows: [{ provider: 'waha' }] };
          if (q.includes('insert into pacing_ledger')) {
            ledger.push(params![2] as Date);
            return { rows: [], rowCount: 1 };
          }
          if (q.includes('from pacing_ledger')) {
            const ultimo = ledger.reduce<Date | null>((m, d) => (m === null || d > m ? d : m), null);
            return { rows: [{ last_sent_at: ultimo, sent_today: String(ledger.length) }] };
          }
          return { rows: [] };
        }),
        release: vi.fn(),
      };
    };
    const pool = { connect: vi.fn(async () => cliente()), query: vi.fn(async () => ({ rows: [{ id: 't' }] })) } as unknown as pg.Pool;
    const sorteios = [0.1, 0.9, 0.5, 0.3, 0.7, 0.2, 0.8, 0.4];
    let sorteio = 0;
    const esperas: number[] = [];
    const envios: number[] = [];
    const leituraAntesDoLock = new Date(T0); // todos leram o relógio no mesmo instante

    const resultados = await Promise.all(
      Array.from({ length: N }, () =>
        runBeforeSend({
          pool,
          log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
          tenantId: '00000000-0000-4000-8000-000000000001',
          leadId: '00000000-0000-4000-8000-000000000002',
          channelSessionId: '00000000-0000-4000-8000-000000000004',
          body: 'Olha a nossa oferta',
          optedOutThisTurn: false,
          crmDailyLimit: null,
          now: leituraAntesDoLock,
          clock: () => new Date(relogio),
          rng: () => sorteios[sorteio++ % sorteios.length]!,
          sleep: async (ms) => {
            esperas.push(ms);
            relogio += ms;
          },
          gates: [pacingGate],
          send: async () => {
            relogio += DURACAO_DO_ENVIO;
            envios.push(relogio);
            return { kind: 'sent', idempotencyKey: 'k', messageId: 'm' };
          },
        }),
      ),
    );

    expect(resultados.map((r) => r.status)).toEqual(Array(N).fill('sent'));
    // Nenhuma espera passa do espaçamento máximo do número (antes: 176 s na 8ª).
    expect(Math.max(...esperas)).toBeLessThanOrEqual(teto);
    // E o espaçamento continua respeitado: nem colado, nem crescendo.
    const intervalos = envios.slice(1).map((t, i) => t - envios[i]!);
    expect(intervalos).toHaveLength(N - 1);
    for (const intervalo of intervalos) {
      expect(intervalo).toBeGreaterThanOrEqual(PACING_DEFAULTS.throttleMs);
      expect(intervalo).toBeLessThanOrEqual(teto + DURACAO_DO_ENVIO);
    }
  });
});

/**
 * FIAÇÃO, sobre a fonte (o turno não tem seam isolável): quem chama a cadeia sem
 * `clock` decide com o `now` de antes do lock — espera a mais atrás de quem grava
 * a hora real — e grava esse `now` velho, que deixa colado quem vem depois.
 * Os dois lados só fecham com TODO chamador de produção passando o relógio.
 */
function semInvolucro(no: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(no) || ts.isAsExpression(no) || ts.isSatisfiesExpression(no)
    ? semInvolucro(no.expression)
    : no;
}

function constDe(fonte: ts.SourceFile, nome: string): ts.Expression | undefined {
  let achado: ts.Expression | undefined;
  const visitar = (no: ts.Node): void => {
    if (ts.isVariableDeclaration(no) && ts.isIdentifier(no.name) && no.name.text === nome && no.initializer) achado = no.initializer;
    if (achado === undefined) ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return achado;
}

/** O objeto leva a chave `clock` — direto, por espalhamento de uma constante ou condicional. */
function temClock(no: ts.Expression, fonte: ts.SourceFile): boolean {
  const e = semInvolucro(no);
  if (ts.isConditionalExpression(e)) return temClock(e.whenTrue, fonte);
  if (ts.isIdentifier(e)) {
    const valor = constDe(fonte, e.text);
    return valor !== undefined && temClock(valor, fonte);
  }
  if (!ts.isObjectLiteralExpression(e)) return false;
  return e.properties.some(
    (p) =>
      ((ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && p.name.getText(fonte) === 'clock') ||
      (ts.isSpreadAssignment(p) && temClock(p.expression, fonte)),
  );
}

function arquivosDeProducao(): string[] {
  return ['lib', 'workers'].flatMap((raiz) =>
    (readdirSync(join(process.cwd(), raiz), { recursive: true }) as string[])
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.endsWith('.d.ts'))
      .map((f) => join(raiz, f)),
  );
}

function fonteDe(arquivo: string): ts.SourceFile {
  return ts.createSourceFile(arquivo, readFileSync(join(process.cwd(), arquivo), 'utf8'), ts.ScriptTarget.Latest, true);
}

function onde(fonte: ts.SourceFile, no: ts.Node): string {
  return `${fonte.fileName}:${fonte.getLineAndCharacterOfPosition(no.getStart(fonte)).line + 1}`;
}

describe('fiação — todo chamador de produção da cadeia passa o relógio', () => {
  it('⭐ toda chamada de `runBeforeSend` fora dos testes leva `clock`', () => {
    const chamadas: Array<{ onde: string; temClock: boolean }> = [];
    for (const arquivo of arquivosDeProducao()) {
      if (!readFileSync(join(process.cwd(), arquivo), 'utf8').includes('runBeforeSend(')) continue;
      const fonte = fonteDe(arquivo);
      const visitar = (no: ts.Node): void => {
        if (ts.isCallExpression(no) && ts.isIdentifier(no.expression) && no.expression.text === 'runBeforeSend' && no.arguments[0]) {
          chamadas.push({ onde: onde(fonte, no), temClock: temClock(no.arguments[0], fonte) });
        }
        ts.forEachChild(no, visitar);
      };
      visitar(fonte);
    }
    // Guarda da varredura: o turno de entrada sozinho tem cinco chamadas.
    expect(chamadas.length).toBeGreaterThanOrEqual(10);
    expect(chamadas.filter((c) => !c.temClock).map((c) => c.onde)).toEqual([]);
  });

  it('o turno de entrada entrega o relógio junto de todo `now: clock()` (cadeia, aviso e resposta pronta)', () => {
    const fonte = fonteDe('lib/agent-engine/agent/inbound-turn.ts');
    const objetos: Array<{ onde: string; temClock: boolean }> = [];
    const visitar = (no: ts.Node): void => {
      if (
        ts.isObjectLiteralExpression(no) &&
        no.properties.some((p) => ts.isPropertyAssignment(p) && p.name.getText(fonte) === 'now' && p.initializer.getText(fonte) === 'clock()')
      ) {
        objetos.push({ onde: onde(fonte, no), temClock: temClock(no, fonte) });
      }
      ts.forEachChild(no, visitar);
    };
    visitar(fonte);
    expect(objetos.length).toBeGreaterThanOrEqual(5);
    expect(objetos.filter((o) => !o.temClock).map((o) => o.onde)).toEqual([]);
  });
});
