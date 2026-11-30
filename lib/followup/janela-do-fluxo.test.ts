import { describe, expect, it } from 'vitest';

import { janelaDoFluxoSchema, lerJanelaDoFluxo } from './janela-do-fluxo';

const UTEIS = { dias: [1, 2, 3, 4, 5], intervalos: [{ inicio: '09:00', fim: '20:00' }] };

describe('lerJanelaDoFluxo', () => {
  it('coluna nula = segue o horário da organização', () => {
    expect(lerJanelaDoFluxo(null, 'America/Sao_Paulo')).toBeUndefined();
    expect(lerJanelaDoFluxo(undefined, 'America/Sao_Paulo')).toBeUndefined();
  });

  it('faixas válidas saem com o fuso da organização', () => {
    expect(lerJanelaDoFluxo({ faixas: [UTEIS] }, 'America/Manaus')).toEqual([{ timezone: 'America/Manaus', ...UTEIS }]);
  });

  it('forma ilegível = null (quem chama não envia)', () => {
    expect(lerJanelaDoFluxo({ faixas: [] }, 'America/Sao_Paulo')).toBeNull();
    expect(lerJanelaDoFluxo({ faixas: [UTEIS], timezone: 'UTC' }, 'America/Sao_Paulo')).toBeNull();
    expect(lerJanelaDoFluxo([UTEIS], 'America/Sao_Paulo')).toBeNull();
  });
});

describe('janelaDoFluxoSchema', () => {
  it('recusa fim antes do início, dia fora de 0–6 e mais de 7 faixas', () => {
    expect(janelaDoFluxoSchema.safeParse({ faixas: [{ ...UTEIS, intervalos: [{ inicio: '20:00', fim: '09:00' }] }] }).success).toBe(false);
    expect(janelaDoFluxoSchema.safeParse({ faixas: [{ ...UTEIS, dias: [7] }] }).success).toBe(false);
    expect(janelaDoFluxoSchema.safeParse({ faixas: Array.from({ length: 8 }, () => UTEIS) }).success).toBe(false);
    // Dois horários no mesmo dia são duas faixas: a tela só edita um por faixa.
    expect(
      janelaDoFluxoSchema.safeParse({ faixas: [{ ...UTEIS, intervalos: [{ inicio: '09:00', fim: '12:00' }, { inicio: '14:00', fim: '18:00' }] }] }).success,
    ).toBe(false);
    expect(janelaDoFluxoSchema.safeParse({ faixas: [{ ...UTEIS, dias: [0, 1, 2, 3, 4, 5, 6, 0] }] }).success).toBe(false);
  });

  it('aceita o pedido: dias úteis 9h–20h e fim de semana o dia inteiro', () => {
    expect(
      janelaDoFluxoSchema.safeParse({ faixas: [UTEIS, { dias: [0, 6], intervalos: [{ inicio: '00:00', fim: '23:59' }] }] }).success,
    ).toBe(true);
  });
});
