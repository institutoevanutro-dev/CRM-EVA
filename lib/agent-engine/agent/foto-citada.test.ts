import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { apontaParaFoto, tirarDedo } from './foto-citada';

describe('foto citada sem foto', () => {
  it('reconhece o dedo com e sem tom de pele', () => {
    expect(apontaParaFoto('olha esses resultados aqui 👆🏼')).toBe(true);
    expect(apontaParaFoto('olha esses resultados aqui 👆')).toBe(true);
    expect(apontaParaFoto('Você se identificou com essa história?')).toBe(false);
    expect(apontaParaFoto('Perfeito 👍🏼')).toBe(false);
  });

  it('tira o dedo sem deixar espaço nem tom de pele solto', () => {
    expect(tirarDedo('me lembrou a história de uma paciente do Dr. André 👆🏼')).toBe(
      'me lembrou a história de uma paciente do Dr. André',
    );
    expect(tirarDedo('olha aqui 👆, viu?')).toBe('olha aqui, viu?');
  });

  // A trava só vale se o send_message a consultar ANTES de enviar e se o
  // send_media continuar marcando a foto do turno.
  it('o send_message consulta a trava com a foto do turno', () => {
    const fonte = readFileSync(join(__dirname, 'inbound-turn.ts'), 'utf8');
    expect(fonte).toMatch(/!midiaEnviadaNoTurno && apontaParaFoto\(body\)/);
    expect(fonte).toContain("code: 'foto_citada_sem_foto'");
  });
});
