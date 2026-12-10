/**
 * Bloqueios obrigatórios do executor de follow-up.
 *
 * Cada caso liga UM fato e confere a decisão; os controles positivos (tudo
 * limpo envia) ficam junto para que um `decidirEnvio` que vete sempre não passe
 * por vacuidade.
 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';

import {
  CONFIG_SEM_BLOQUEIOS_OPCIONAIS,
  OUTCOME_DO_BLOQUEIO,
  conferirAntesDoEnvio,
  TEXTO_DO_BLOQUEIO,
  TEXTO_DO_PULO,
  decidirEnvio,
  ehLembreteDeCompromisso,
  ehPassoFixoDoFluxo,
  fimDosDiasUteis,
  tipoDoPassoDoFluxo,
  dentroDaJanela,
  lerConfigDosBloqueios,
  lerFatosDoEnvio,
  proximaAbertura,
  type ConfigDosBloqueios,
  type FatosDoEnvio,
} from './bloqueios-obrigatorios';
import { CHANNEL_PROVIDER_INSTAGRAM, DEFAULT_CHANNEL_PROVIDER } from '@/lib/channels/capabilities';
import { RECHECAGEM_DA_PAUSA_MS } from '@/lib/ai/pausa-geral';

const ETAPA_AGUARDANDO = 'a0000000-0000-4000-8000-000000000005';
const ETAPA_AGENDAMENTO = 'a0000000-0000-4000-8000-000000000004';

function fatos(p: Partial<FatosDoEnvio> = {}): FatosDoEnvio {
  return {
    enrollment: {
      id: 'e0000000-0000-4000-8000-000000000002',
      status: 'active',
      started_at: '2026-09-15T12:00:00.000Z',
      pointer_id: 'c0000000-0000-4000-8000-000000000001',
    },
    trigger_config: { kind: 'stage_change', params: { stage_id: ETAPA_AGENDAMENTO }, cancel_on_reply: true },
    contato: { is_blocked: false, force_human: false, is_anonymized: false },
    handoff_policy: 'pause',
    conversa: { bot_silenciado: false, atribuida_a_pessoa: false, humano_respondeu: false },
    liberacao: {
      ai_gate: null,
      ai_gate_mode: null,
      ai_test_phone_numbers: null,
      telefone: '+5585987654321',
      ai_autorizado_em: null,
      ttl_ms: 21 * 24 * 60 * 60 * 1000,
    },
    negocios_abertos: [{ stage_id: ETAPA_AGENDAMENTO, stage_blocks_followups: false }],
    ultima_recebida_em: '2026-09-15T11:00:00.000Z',
    ultimo_envio_da_inscricao_em: null,
    consultas_confirmadas_futuras: 0,
    outras_inscricoes_vivas: [],
    reserva: null,
    fim_da_janela_automatica: null,
    ...p,
  };
}

const HUMANO_ENCERRA = { envia: false, motivo: 'atendimento_humano', invalida: true };

const JANELA_DA_CLINICA: NonNullable<ConfigDosBloqueios['janela']> = {
  timezone: 'America/Sao_Paulo',
  dias: [1, 2, 3, 4, 5],
  intervalos: [
    { inicio: '09:00', fim: '12:00' },
    { inicio: '14:00', fim: '19:00' },
  ],
};

const TUDO_LIGADO: ConfigDosBloqueios = {
  janela: JANELA_DA_CLINICA,
  exigir_etapa_do_gatilho: true,
  bloquear_com_consulta_confirmada: true,
  uma_sequencia_por_contato: true,
};

// Quarta, 16/09/2026, 10:30 em São Paulo (UTC-3) = 13:30Z.
const QUARTA_MANHA = new Date('2026-09-16T13:30:00.000Z');

describe('decidirEnvio — controle positivo', () => {
  it('sem nenhum fato de bloqueio, envia (com e sem os opcionais)', () => {
    expect(decidirEnvio(fatos(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
    expect(decidirEnvio(fatos(), TUDO_LIGADO, QUARTA_MANHA)).toEqual({ envia: true });
  });
});

describe('decidirEnvio — IA pausada na organização (botão do Início)', () => {
  it('adia o passo de IA e o de texto fixo em RECHECAGEM_DA_PAUSA_MS, nunca descarta', () => {
    const f = fatos({ ia_pausada_na_organizacao: true });
    for (const passo of ['ia', 'fixo'] as const) {
      expect(decidirEnvio(f, TUDO_LIGADO, QUARTA_MANHA, passo)).toEqual({
        envia: false,
        motivo: 'ia_pausada_na_organizacao',
        adiarPara: new Date(QUARTA_MANHA.getTime() + RECHECAGEM_DA_PAUSA_MS),
      });
    }
    expect(TEXTO_DO_BLOQUEIO.ia_pausada_na_organizacao).toMatch(/pausada/);
  });

  it('o TEXTO FIXO de lembrete de compromisso segue saindo (a tela promete); o passo de IA do mesmo fluxo espera', () => {
    const lembrete = fatos({
      ia_pausada_na_organizacao: true,
      trigger_config: { kind: 'appointment_no_show' },
      reserva: { criada_em: '2026-09-14T10:00:00Z', consulta_em: '2026-09-14T12:00:00Z', status: 'no_show', sujeita_a_sinal: false },
    });
    const quando = new Date('2026-09-17T10:00:00Z');
    expect(decidirEnvio(lembrete, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, quando, 'fixo')).toEqual({ envia: true });
    expect(decidirEnvio(lembrete, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, quando, 'ia')).toMatchObject({
      envia: false,
      motivo: 'ia_pausada_na_organizacao',
    });
  });

  it('o que ENCERRA por fato do contato vem antes (opt-out segue encerrando); religada, envia', () => {
    const optOut = fatos({ ia_pausada_na_organizacao: true, contato: { is_blocked: true, force_human: false, is_anonymized: false } });
    expect(decidirEnvio(optOut, TUDO_LIGADO, QUARTA_MANHA)).toEqual({ envia: false, motivo: 'opt_out', invalida: true });
    expect(decidirEnvio(fatos({ ia_pausada_na_organizacao: false }), TUDO_LIGADO, QUARTA_MANHA)).toEqual({ envia: true });
  });
});

describe('decidirEnvio — sempre valem', () => {
  it('opt-out invalida a sequência, e vence a janela', () => {
    const f = fatos({ contato: { is_blocked: true, force_human: false, is_anonymized: false } });
    expect(decidirEnvio(f, TUDO_LIGADO, new Date('2026-09-16T23:00:00.000Z'))).toEqual({
      envia: false,
      motivo: 'opt_out',
      invalida: true,
    });
  });

  it('contato oculto do Inbox (migration 0372) encerra a sequência, mesmo com a janela fechada e o canal liberado', () => {
    const f = fatos({ contato: { is_blocked: false, force_human: false, is_anonymized: false, oculto: true } });
    for (const quando of [QUARTA_MANHA, new Date('2026-09-16T23:00:00.000Z')]) {
      expect(decidirEnvio(f, TUDO_LIGADO, quando)).toEqual({ envia: false, motivo: 'contato_oculto', invalida: true });
    }
    expect(TEXTO_DO_BLOQUEIO.contato_oculto).toContain('ocultado das Conversas');
  });

  describe('humano ativo encerra a sequência, um sinal por vez', () => {
    const HUMANO = { envia: false, motivo: 'atendimento_humano', invalida: true };
    const limpa = { bot_silenciado: false, atribuida_a_pessoa: false, humano_respondeu: false };
    it('bot silenciado', () => {
      expect(decidirEnvio(fatos({ conversa: { ...limpa, bot_silenciado: true } }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA))
        .toEqual(HUMANO);
    });
    it('conversa atribuída a uma pessoa', () => {
      expect(decidirEnvio(fatos({ conversa: { ...limpa, atribuida_a_pessoa: true } }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA))
        .toEqual(HUMANO);
    });
    it('uma pessoa respondeu depois da última mensagem do contato', () => {
      expect(decidirEnvio(fatos({ conversa: { ...limpa, humano_respondeu: true } }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA))
        .toEqual(HUMANO);
    });
    it('"Seguir mesmo com a equipe" (allow) não encerra: atribuição e resposta humana não contam, e o bot silenciado só cala a IA', () => {
      const allow = (conversa: typeof limpa, passo?: 'fixo' | 'ia') =>
        decidirEnvio(fatos({ handoff_policy: 'allow', conversa }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA, passo);
      expect(allow({ ...limpa, atribuida_a_pessoa: true })).toEqual({ envia: true });
      expect(allow({ ...limpa, humano_respondeu: true })).toEqual({ envia: true });
      expect(allow({ ...limpa, bot_silenciado: true }, 'fixo')).toEqual({ envia: true });
      expect(allow({ ...limpa, bot_silenciado: true })).toEqual({ envia: false, motivo: 'ia_pausada', pula: true });
    });
  });

  // Decisão do dono (18-19/10/2026): "sempre atendimento humano" (`force_human`,
  // que `ai_opt_out` mantém ligado) cala SÓ A IA. O defeito: a sequência
  // pós-consulta (mensagens fixas de 7/15/30/45/75 dias) era encerrada com
  // "uma pessoa da equipe está atendendo", mesmo com `handoff_policy='allow'`.
  describe("force_human ('sempre atendimento humano') cala só a IA", () => {
    const SEMPRE_HUMANO = { is_blocked: false, force_human: true, is_anonymized: false };
    const PULA_IA = { envia: false, motivo: 'atendimento_humano', pula: true };
    const limpa = { bot_silenciado: false, atribuida_a_pessoa: false, humano_respondeu: false };

    for (const handoff_policy of ['pause', 'cancel', 'allow'] as const) {
      it(`${handoff_policy}: passo fixo ENVIA; passo de IA é pulado e o fluxo segue`, () => {
        const f = fatos({ handoff_policy, contato: SEMPRE_HUMANO });
        expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA, 'fixo')).toEqual({ envia: true });
        expect(decidirEnvio(f, TUDO_LIGADO, QUARTA_MANHA, 'fixo')).toEqual({ envia: true });
        expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA, 'ia')).toEqual(PULA_IA);
        // Sem dizer o tipo, vale IA: quem não diz o que envia não fala com esse contato.
        expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual(PULA_IA);
      });
    }

    it('controle: sem force_human, os dois tipos enviam', () => {
      for (const passo of ['fixo', 'ia'] as const) {
        expect(decidirEnvio(fatos(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA, passo)).toEqual({ envia: true });
      }
    });

    it('o que encerra continua encerrando, para os dois tipos: STOP, anonimizado, oculto, bot silenciado e pessoa atendendo sem allow', () => {
      for (const passo of ['fixo', 'ia'] as const) {
        const d = (p: Partial<FatosDoEnvio>) => decidirEnvio(fatos({ ...p }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA, passo);
        expect(d({ contato: { ...SEMPRE_HUMANO, is_blocked: true } })).toEqual({ envia: false, motivo: 'opt_out', invalida: true });
        expect(d({ contato: { ...SEMPRE_HUMANO, is_anonymized: true } })).toEqual({ envia: false, motivo: 'contato_anonimizado', invalida: true });
        expect(d({ contato: { ...SEMPRE_HUMANO, oculto: true } })).toEqual({ envia: false, motivo: 'contato_oculto', invalida: true });
        expect(d({ contato: SEMPRE_HUMANO, conversa: { ...limpa, bot_silenciado: true } })).toEqual(HUMANO_ENCERRA);
        expect(d({ contato: SEMPRE_HUMANO, conversa: { ...limpa, atribuida_a_pessoa: true } })).toEqual(HUMANO_ENCERRA);
        // Com allow, o bot silenciado não encerra (02/12/2026): a fixa sai, a IA é pulada.
        expect(d({ contato: SEMPRE_HUMANO, handoff_policy: 'allow', conversa: { ...limpa, bot_silenciado: true } }))
          .toEqual(passo === 'fixo' ? { envia: true } : { envia: false, motivo: 'atendimento_humano', pula: true });
      }
    });

    it('a janela da organização ainda adia o passo fixo', () => {
      const f = fatos({ contato: SEMPRE_HUMANO });
      const noite = new Date('2026-09-16T23:00:00.000Z');
      expect(decidirEnvio(f, TUDO_LIGADO, noite, 'fixo')).toMatchObject({ envia: false, motivo: 'fora_da_janela' });
    });

    it('o pulo tem texto próprio, que não diz "sequência encerrada"', () => {
      expect(TEXTO_DO_PULO.atendimento_humano).toContain('Passo pulado');
      expect(TEXTO_DO_PULO.atendimento_humano).not.toContain('encerrada');
    });

    it('o tipo do passo sai do payload do job', () => {
      expect(tipoDoPassoDoFluxo({ fixed_body: 'Oi' })).toBe('fixo');
      expect(tipoDoPassoDoFluxo({ template_id: 't' })).toBe('fixo');
      expect(tipoDoPassoDoFluxo({ media_id: 'm' })).toBe('fixo');
      expect(tipoDoPassoDoFluxo({})).toBe('ia');
      const fixo = { followup_enrollment_id: 'e', purpose: 'send_message', fixed_body: 'Oi' };
      expect(ehPassoFixoDoFluxo('followup_turn', fixo)).toBe(true);
      expect(ehPassoFixoDoFluxo('followup_turn', { ...fixo, fixed_body: undefined, prompt_hint: 'x' })).toBe(false);
      expect(ehPassoFixoDoFluxo('followup_turn', { ...fixo, followup_enrollment_id: undefined })).toBe(false);
      expect(ehPassoFixoDoFluxo('followup_turn', { ...fixo, purpose: 'classify' })).toBe(false);
      expect(ehPassoFixoDoFluxo('agent_turn', fixo)).toBe(false);
      expect(ehPassoFixoDoFluxo('followup_turn', null)).toBe(false);
    });
  });

  describe('liberação do número (gate do canal) — a mesma decisão nos dois caminhos', () => {
    const NAO_LIBERADA = { envia: false, motivo: 'conversa_nao_liberada', invalida: true };
    const liberacao = (over: Partial<FatosDoEnvio['liberacao']>) => ({ ...fatos().liberacao, ...over });
    it('canal aberto (padrão) envia', () => {
      expect(decidirEnvio(fatos(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
    });
    it('allowlist sem autorização do contato → encerra com motivo legível (não fica rechecando)', () => {
      const f = fatos({ liberacao: liberacao({ ai_gate: 'allowlist' }) });
      expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual(NAO_LIBERADA);
    });
    it('allowlist com autorização vigente envia; vencida encerra', () => {
      const vigente = fatos({ liberacao: liberacao({ ai_gate: 'allowlist', ai_autorizado_em: '2026-09-10T00:00:00.000Z' }) });
      expect(decidirEnvio(vigente, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
      const vencida = fatos({ liberacao: liberacao({ ai_gate: 'allowlist', ai_autorizado_em: '2026-01-01T00:00:00.000Z' }) });
      expect(decidirEnvio(vencida, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual(NAO_LIBERADA);
    });
    it('pré-go-live: só o número de teste do canal', () => {
      const teste = { ai_gate: 'allowlist', ai_gate_mode: 'pre_go_live', ai_test_phone_numbers: ['+5585987654321'] };
      expect(decidirEnvio(fatos({ liberacao: liberacao(teste) }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA))
        .toEqual({ envia: true });
      expect(
        decidirEnvio(fatos({ liberacao: liberacao({ ...teste, telefone: '+5585900000000' }) }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA),
      ).toEqual(NAO_LIBERADA);
    });
    it('"Permitir durante handoff" com conversa atribuída: o gate do canal não a barra de novo', () => {
      const f = fatos({
        handoff_policy: 'allow',
        conversa: { bot_silenciado: false, atribuida_a_pessoa: true, humano_respondeu: false },
      });
      expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
    });
  });

  it('o desfecho de cada bloqueio que encerra', () => {
    expect(OUTCOME_DO_BLOQUEIO.atendimento_humano).toBe('handoff');
    expect(OUTCOME_DO_BLOQUEIO.resposta_do_contato).toBe('replied');
    expect(OUTCOME_DO_BLOQUEIO.opt_out).toBe('opted_out');
    expect(OUTCOME_DO_BLOQUEIO.etapa_bloqueia_followup).toBeUndefined();
    expect(TEXTO_DO_BLOQUEIO.atendimento_humano).toBe(
      'Sequência encerrada: uma pessoa da equipe está atendendo esta conversa.',
    );
  });

  it('comprovante em conferência (etapa que bloqueia) invalida — independente de qualquer auditor', () => {
    const f = fatos({ negocios_abertos: [{ stage_id: ETAPA_AGUARDANDO, stage_blocks_followups: true }] });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({
      envia: false,
      motivo: 'etapa_bloqueia_followup',
      invalida: true,
    });
  });

  it('resposta depois do último envio invalida quando o fluxo cancela na resposta', () => {
    const f = fatos({
      ultimo_envio_da_inscricao_em: '2026-09-16T10:00:00.000Z',
      ultima_recebida_em: '2026-09-16T10:05:00.000Z',
    });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toMatchObject({ motivo: 'resposta_do_contato', invalida: true });
    // A mensagem que ORIGINOU a sequência (antes do início) não é resposta.
    expect(decidirEnvio(fatos(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
    // Fluxo que não cancela na resposta segue.
    const semCancelar = { ...f, trigger_config: { kind: 'manual' } };
    expect(decidirEnvio(semCancelar, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
  });

  it('inscrição que já não está viva não envia e não é "invalidada" de novo', () => {
    const f = fatos({ enrollment: { ...fatos().enrollment, status: 'cancelled' } });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({
      envia: false,
      motivo: 'inscricao_encerrada',
      invalida: false,
    });
  });

  it('configuração presente e ilegível é "não verificável": não envia', () => {
    expect(decidirEnvio(fatos(), null, QUARTA_MANHA)).toEqual({ envia: false, motivo: 'configuracao_invalida', invalida: false });
  });
});

describe('decidirEnvio — ligados pela organização', () => {
  it('saiu da etapa do gatilho: invalida só com a opção ligada', () => {
    const f = fatos({ negocios_abertos: [{ stage_id: ETAPA_AGUARDANDO, stage_blocks_followups: false }] });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
    expect(decidirEnvio(f, TUDO_LIGADO, QUARTA_MANHA)).toMatchObject({ motivo: 'fora_da_etapa_do_gatilho', invalida: true });
  });

  it('consulta confirmada invalida a retomada', () => {
    expect(decidirEnvio(fatos({ consultas_confirmadas_futuras: 1 }), TUDO_LIGADO, QUARTA_MANHA))
      .toMatchObject({ motivo: 'consulta_confirmada', invalida: true });
  });

  it('sequência concorrente: a mais antiga segue, a posterior para', () => {
    const anterior = fatos({ outras_inscricoes_vivas: [{ id: 'e0000000-0000-4000-8000-000000000001', started_at: '2026-09-14T12:00:00.000Z' }] });
    expect(decidirEnvio(anterior, TUDO_LIGADO, QUARTA_MANHA)).toMatchObject({ motivo: 'sequencia_concorrente', invalida: true });
    const posterior = fatos({ outras_inscricoes_vivas: [{ id: 'e0000000-0000-4000-8000-000000000003', started_at: '2026-09-16T12:00:00.000Z' }] });
    expect(decidirEnvio(posterior, TUDO_LIGADO, QUARTA_MANHA)).toEqual({ envia: true });
  });

  it('sequência concorrente vale ENTRE FLUXOS DIFERENTES (sinal × D1/D3/D7), não só dentro do mesmo fluxo', () => {
    // `outras_inscricoes_vivas` vem de `select ... from followup_enrollments
    // where organization_id=$1 and contact_id=$2 and id<>$3` (lerFatosDoEnvio)
    // — SEM filtro de pointer_id. Uma inscrição do fluxo de sinal e uma do D1
    // são "outras inscrições vivas" uma para a outra do mesmo jeito que duas
    // inscrições do MESMO fluxo seriam. Com `uma_sequencia_por_contato`
    // ligado, isso é o que impede D1/D3/D7 e o sinal mandarem mensagem ao
    // mesmo contato ao mesmo tempo: só a mais antiga das duas segue.
    const inscricaoDoSinal = fatos({
      enrollment: { id: 'e0000000-0000-4000-8000-000000000010', status: 'active', started_at: '2026-09-16T12:00:00.000Z', pointer_id: 'PONTEIRO-DO-SINAL' },
      outras_inscricoes_vivas: [{ id: 'e0000000-0000-4000-8000-000000000020', started_at: '2026-09-14T09:00:00.000Z' }],
    });
    expect(decidirEnvio(inscricaoDoSinal, TUDO_LIGADO, QUARTA_MANHA)).toMatchObject({
      motivo: 'sequencia_concorrente',
      invalida: true,
    });
  });

  it('fora da janela ADIA para a próxima abertura, sem invalidar', () => {
    // Quarta 12:30 em SP (almoço) → abre às 14:00 (17:00Z).
    const almoco = new Date('2026-09-16T15:30:00.000Z');
    expect(decidirEnvio(fatos(), TUDO_LIGADO, almoco)).toEqual({
      envia: false,
      motivo: 'fora_da_janela',
      adiarPara: new Date('2026-09-16T17:00:00.000Z'),
    });
  });
});

describe('decidirEnvio — reserva do fluxo de sinal (migration 0266)', () => {
  // Reserva criada às 10:00 SP (13:00Z), consulta às 13:00 SP (16:00Z, 3h
  // depois) → prazo = min(10:00+60min, 13:00) = 11:00 SP = 14:00Z.
  const RESERVA_FOLGADA = { criada_em: '2026-09-16T13:00:00.000Z', consulta_em: '2026-09-16T16:00:00.000Z', sujeita_a_sinal: true, status: 'pending' };

  it('sem reserva (fluxo comum), o comportamento de hoje não muda', () => {
    expect(decidirEnvio(fatos({ reserva: null }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
  });

  it('dentro do prazo (T+60 e antes da consulta), envia', () => {
    const f = fatos({ reserva: RESERVA_FOLGADA });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
  });

  it.each(['cancelled', 'completed', 'no_show'])('reserva %s não recebe cobrança mesmo antes de T+60', (status) => {
    const f = fatos({ reserva: { ...RESERVA_FOLGADA, status } });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({
      envia: false, motivo: 'reserva_encerrada', invalida: true,
    });
  });

  it('tipo de consulta não sujeito a sinal invalida, mesmo dentro do prazo', () => {
    const f = fatos({ reserva: { ...RESERVA_FOLGADA, sujeita_a_sinal: false } });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({
      envia: false,
      motivo: 'consulta_nao_sujeita_a_sinal',
      invalida: true,
    });
  });

  it('depois de T+60 (contado da CRIAÇÃO da reserva, não da entrada no fluxo) invalida', () => {
    const f = fatos({ reserva: RESERVA_FOLGADA });
    // Prazo é 14:00Z (11:00 SP). 14:30Z já venceu.
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date('2026-09-16T14:30:00.000Z'))).toEqual({
      envia: false,
      motivo: 'prazo_do_sinal_vencido',
      invalida: true,
    });
  });

  it('consulta que começa antes de T+60 encurta o prazo — nenhum lembrete depois do início', () => {
    // Consulta 40 min depois da reserva: prazo = min(+60min, consulta) = a própria consulta.
    const f = fatos({
      reserva: { criada_em: '2026-09-16T13:00:00.000Z', consulta_em: '2026-09-16T13:40:00.000Z', sujeita_a_sinal: true, status: 'pending' },
    });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date('2026-09-16T13:30:00.000Z'))).toEqual({ envia: true });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date('2026-09-16T13:45:00.000Z'))).toEqual({
      envia: false,
      motivo: 'prazo_do_sinal_vencido',
      invalida: true,
    });
  });

  it('fora da janela comercial, com o prazo vencendo antes da próxima abertura, SUPRIME — não adia', () => {
    // Reserva 11:30 SP (14:30Z), consulta bem depois → prazo = 12:30 SP (15:30Z).
    // Agora 12:05 SP (15:05Z): fora da janela (almoço), ainda dentro do prazo.
    // Próxima abertura: 14:00 SP (17:00Z) — depois do prazo (15:30Z).
    const f = fatos({
      reserva: { criada_em: '2026-09-16T14:30:00.000Z', consulta_em: '2026-09-17T16:00:00.000Z', sujeita_a_sinal: true, status: 'pending' },
    });
    const config: ConfigDosBloqueios = { ...CONFIG_SEM_BLOQUEIOS_OPCIONAIS, janela: JANELA_DA_CLINICA };
    expect(decidirEnvio(f, config, new Date('2026-09-16T15:05:00.000Z'))).toEqual({
      envia: false,
      motivo: 'fora_da_janela_sem_encaixe',
      invalida: true,
    });
  });

  it('comprovante enviado bloqueia o lembrete ANTES de qualquer pessoa mover o card', () => {
    // O bloqueio por resposta (cancelaNaResposta) não olha etapa nem quem
    // moveu o card — só se HOUVE mensagem do contato depois do último envio
    // (ou da entrada no fluxo, se ainda não mandou nada). Isto exige que o
    // fluxo do sinal tenha `cancel_on_reply: true` no nó de gatilho (ver
    // guia de configuração) — com isso, o comprovante em texto ou mídia já
    // bloqueia o PRÓXIMO lembrete mesmo que o card continue na etapa antiga,
    // porque ninguém da equipe teve tempo de mover nada ainda.
    const f = fatos({
      reserva: RESERVA_FOLGADA,
      negocios_abertos: [{ stage_id: ETAPA_AGUARDANDO, stage_blocks_followups: false }], // card AINDA não movido
      ultimo_envio_da_inscricao_em: '2026-09-16T13:10:00.000Z',
      ultima_recebida_em: '2026-09-16T13:20:00.000Z', // comprovante chegou depois do envio
    });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toMatchObject({
      motivo: 'resposta_do_contato',
      invalida: true,
    });
  });

  it('fora da janela comercial, mas o prazo ainda cabe na próxima abertura, ADIA normalmente', () => {
    // Quarta 08:55 SP (11:55Z), 5 min antes de abrir (09:00 SP). Reserva criada
    // 08:50 SP: prazo = 09:50 SP (12:50Z) — depois da abertura (09:00 SP,
    // 12:00Z), então adiar ainda entrega dentro do prazo.
    const f = fatos({
      reserva: { criada_em: '2026-09-16T11:50:00.000Z', consulta_em: '2026-09-18T16:00:00.000Z', sujeita_a_sinal: true, status: 'pending' },
    });
    const config: ConfigDosBloqueios = { ...CONFIG_SEM_BLOQUEIOS_OPCIONAIS, janela: JANELA_DA_CLINICA };
    expect(decidirEnvio(f, config, new Date('2026-09-16T11:55:00.000Z'))).toEqual({
      envia: false,
      motivo: 'fora_da_janela',
      adiarPara: new Date('2026-09-16T12:00:00.000Z'),
    });
  });
});

describe('janela seg–sex 09–12 / 14–19, America/Sao_Paulo', () => {
  it('bordas: início inclusivo, fim exclusivo', () => {
    expect(dentroDaJanela(JANELA_DA_CLINICA, new Date('2026-09-16T12:00:00.000Z'))).toBe(true); // 09:00
    expect(dentroDaJanela(JANELA_DA_CLINICA, new Date('2026-09-16T14:59:00.000Z'))).toBe(true); // 11:59
    expect(dentroDaJanela(JANELA_DA_CLINICA, new Date('2026-09-16T15:00:00.000Z'))).toBe(false); // 12:00
    expect(dentroDaJanela(JANELA_DA_CLINICA, new Date('2026-09-16T22:00:00.000Z'))).toBe(false); // 19:00
  });

  it('sábado e domingo fechados; sexta à noite abre na segunda às 09:00', () => {
    expect(dentroDaJanela(JANELA_DA_CLINICA, new Date('2026-09-19T13:00:00.000Z'))).toBe(false); // sábado 10:00
    // Sexta 18/09 20:00 SP → segunda 21/09 09:00 SP = 12:00Z.
    expect(proximaAbertura(JANELA_DA_CLINICA, new Date('2026-09-18T23:00:00.000Z'))).toEqual(new Date('2026-09-21T12:00:00.000Z'));
  });
});

describe('lerConfigDosBloqueios', () => {
  it('ausente = só os bloqueios que sempre valem', () => {
    expect(lerConfigDosBloqueios({})).toEqual(CONFIG_SEM_BLOQUEIOS_OPCIONAIS);
    expect(lerConfigDosBloqueios(null)).toEqual(CONFIG_SEM_BLOQUEIOS_OPCIONAIS);
  });

  it('presente e válida é lida; presente e quebrada é null (não verificável)', () => {
    expect(lerConfigDosBloqueios({ followups: { bloqueios: TUDO_LIGADO } })).toEqual(TUDO_LIGADO);
    expect(lerConfigDosBloqueios({ followups: { bloqueios: { janela: { ...JANELA_DA_CLINICA, timezone: 'Lua/Base' } } } })).toBeNull();
    expect(lerConfigDosBloqueios({ followups: { bloqueios: { janela: { ...JANELA_DA_CLINICA, intervalos: [{ inicio: '12:00', fim: '09:00' }] } } } })).toBeNull();
    expect(lerConfigDosBloqueios({ followups: { bloqueios: { desconhecido: true } } })).toBeNull();
  });
});

describe('recuperação de faltas não é cobrança de sinal', () => {
  it.each([true, false])('preserva appointment_no_show com requires_signal=%s', (sinal) => {
    expect(decidirEnvio(fatos({ trigger_config: { kind: 'appointment_no_show' }, reserva: {
      criada_em: '2026-09-14T10:00:00Z', consulta_em: '2026-09-14T12:00:00Z', status: 'no_show', sujeita_a_sinal: sinal,
    } }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date('2026-09-17T10:00:00Z'))).toEqual({ envia: true });
  });
});

describe('leitura pg distingue reserva de sinal da recuperação legada', () => {
  it.each([null, '7'])('appointment_revision=%s mantém a origem real da inscrição', async (revision) => {
    const query = async (sql: string) => {
      if (sql.includes('from followup_enrollments e')) return { rows: [{
        id:'enrollment', status:'active', started_at:new Date('2026-09-17T10:00:00Z'), pointer_id:'pointer',
        trigger_config:{ kind:'manual' }, appointment_id:'appointment', appointment_revision:revision,
        reserva_criada_em:new Date('2026-09-17T10:00:00Z'), reserva_consulta_em:new Date('2026-09-17T13:00:00Z'),
        reserva_sujeita_a_sinal:true, reserva_status:'cancelled',
      }] };
      if (sql.includes('from contacts')) return { rows:[{ is_blocked:false,force_human:false,is_anonymized:false }] };
      if (sql.includes('from conversations')) return { rows:[{ bot_silenciado:false }] };
      if (sql.includes('from organizations')) return { rows:[{ settings:{} }] };
      return { rows:[] };
    };
    const leitura = await lerFatosDoEnvio({ query } as unknown as Pick<pg.Pool,'query'>,
      { organizationId:'org',contactId:'contact',conversationId:'conv',enrollmentId:'enrollment' });
    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    if (revision === null) {
      expect(leitura.fatos.reserva?.status).toBe('cancelled');
      expect(decidirEnvio(leitura.fatos,leitura.config,new Date('2026-09-17T10:40:00Z'))).toMatchObject({ envia:false,motivo:'reserva_encerrada' });
    } else {
      expect(leitura.fatos.reserva).toBeNull();
    }
  });
});

describe('decidirEnvio — 24h do Instagram: o passo é pulado e o fluxo segue', () => {
  const HORA = 3_600_000;
  const iso = (ms: number) => new Date(QUARTA_MANHA.getTime() + ms).toISOString();
  const PULA = { envia: false, motivo: 'fora_das_24h_do_instagram', pula: true };

  it('fim da janela automática 1h no passado: pula', () => {
    expect(decidirEnvio(fatos({ fim_da_janela_automatica: iso(-HORA) }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual(PULA);
  });

  it('fim 5h no futuro e sem janela da organização: envia', () => {
    expect(decidirEnvio(fatos({ fim_da_janela_automatica: iso(5 * HORA) }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toEqual({ envia: true });
  });

  // Quarta 16/09, 20:00 em São Paulo (23:00Z): a clínica reabre quinta 09:00 (12:00Z).
  const QUARTA_NOITE = new Date('2026-09-16T23:00:00.000Z');
  const soJanela: ConfigDosBloqueios = { ...CONFIG_SEM_BLOQUEIOS_OPCIONAIS, janela: JANELA_DA_CLINICA };

  it('janela da organização fechada e a próxima abertura DEPOIS do fim das 24h: pula, não adia', () => {
    const f = fatos({ fim_da_janela_automatica: '2026-09-17T11:00:00.000Z' });
    expect(decidirEnvio(f, soJanela, QUARTA_NOITE)).toEqual(PULA);
  });

  it('janela da organização fechada e a próxima abertura ANTES do fim: adia como hoje', () => {
    const f = fatos({ fim_da_janela_automatica: '2026-09-17T15:00:00.000Z' });
    expect(decidirEnvio(f, soJanela, QUARTA_NOITE)).toEqual({
      envia: false,
      motivo: 'fora_da_janela',
      adiarPara: new Date('2026-09-17T12:00:00.000Z'),
    });
  });

  it('sem a regra (null): a janela da organização decide como sempre', () => {
    expect(decidirEnvio(fatos({ fim_da_janela_automatica: null }), soJanela, QUARTA_NOITE)).toMatchObject({
      envia: false,
      motivo: 'fora_da_janela',
    });
  });

  it('negócio fora da etapa do gatilho vence o pulo: a sequência encerra', () => {
    const f = fatos({ fim_da_janela_automatica: iso(-HORA), negocios_abertos: [{ stage_id: ETAPA_AGUARDANDO, stage_blocks_followups: false }] });
    expect(decidirEnvio(f, { ...CONFIG_SEM_BLOQUEIOS_OPCIONAIS, exigir_etapa_do_gatilho: true }, QUARTA_MANHA)).toEqual({
      envia: false, motivo: 'fora_da_etapa_do_gatilho', invalida: true,
    });
  });

  it('consulta confirmada vence o pulo: a sequência encerra', () => {
    const f = fatos({ fim_da_janela_automatica: iso(-HORA), consultas_confirmadas_futuras: 1 });
    expect(decidirEnvio(f, { ...CONFIG_SEM_BLOQUEIOS_OPCIONAIS, bloquear_com_consulta_confirmada: true }, QUARTA_MANHA)).toEqual({
      envia: false, motivo: 'consulta_confirmada', invalida: true,
    });
  });

  it('opt-out e anonimizado vencem o pulo (a ordem é de gravidade)', () => {
    const vencido = iso(-HORA);
    expect(
      decidirEnvio(
        fatos({ fim_da_janela_automatica: vencido, contato: { is_blocked: true, force_human: false, is_anonymized: false } }),
        CONFIG_SEM_BLOQUEIOS_OPCIONAIS,
        QUARTA_MANHA,
      ),
    ).toEqual({ envia: false, motivo: 'opt_out', invalida: true });
    expect(
      decidirEnvio(
        fatos({ fim_da_janela_automatica: vencido, contato: { is_blocked: false, force_human: false, is_anonymized: true } }),
        CONFIG_SEM_BLOQUEIOS_OPCIONAIS,
        QUARTA_MANHA,
      ),
    ).toEqual({ envia: false, motivo: 'contato_anonimizado', invalida: true });
  });
});

describe('lerFatosDoEnvio — canal da conversa', () => {
  function pool(conversa: Record<string, unknown>) {
    const query = async (sql: string) => {
      if (sql.includes('from followup_enrollments e')) return { rows: [{
        id: 'enrollment', status: 'active', started_at: new Date('2026-09-17T10:00:00Z'), pointer_id: 'pointer',
        trigger_config: { kind: 'manual' }, appointment_id: null, appointment_revision: null,
        reserva_criada_em: null, reserva_consulta_em: null, reserva_sujeita_a_sinal: null, reserva_status: null,
      }] };
      if (sql.includes('from contacts')) return { rows: [{ is_blocked: false, force_human: false, is_anonymized: false }] };
      if (sql.includes('from conversations')) return { rows: [conversa] };
      if (sql.includes('from organizations')) return { rows: [{ settings: {} }] };
      return { rows: [] };
    };
    return { query } as unknown as Pick<pg.Pool, 'query'>;
  }
  const input = { organizationId: 'org', contactId: 'contact', conversationId: 'conv', enrollmentId: 'enrollment' };

  it('Instagram: fim da janela = última mensagem + 24h, e o silêncio do bot é roteamento', async () => {
    const leitura = await lerFatosDoEnvio(
      pool({ bot_silenciado: true, provider: CHANNEL_PROVIDER_INSTAGRAM, last_inbound_at: new Date('2026-09-17T10:00:00Z') }),
      input,
    );
    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    expect(leitura.fatos.fim_da_janela_automatica).toBe('2026-09-18T10:00:00.000Z');
    expect(leitura.fatos.conversa.bot_silenciado).toBe(false);
  });

  it('WhatsApp: sem a regra das 24h, e o silêncio do bot continua valendo', async () => {
    const leitura = await lerFatosDoEnvio(
      pool({ bot_silenciado: true, provider: DEFAULT_CHANNEL_PROVIDER, last_inbound_at: new Date('2026-09-17T10:00:00Z') }),
      input,
    );
    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    expect(leitura.fatos.fim_da_janela_automatica).toBeNull();
    expect(leitura.fatos.conversa.bot_silenciado).toBe(true);
  });

  it('humano ativo e política de handoff vêm da leitura', async () => {
    const leitura = await lerFatosDoEnvio(
      pool({ bot_silenciado: false, provider: DEFAULT_CHANNEL_PROVIDER, last_inbound_at: null, atribuida_a_pessoa: true, humano_respondeu: true }),
      input,
    );
    expect(leitura.ok).toBe(true);
    if (!leitura.ok) return;
    expect(leitura.fatos.conversa).toEqual({ bot_silenciado: false, atribuida_a_pessoa: true, humano_respondeu: true });
    expect(leitura.fatos.handoff_policy).toBe('pause');
  });
});

describe('conferirAntesDoEnvio', () => {
  const input = { organizationId: 'org', contactId: 'contact', conversationId: 'conv', enrollmentId: 'enrollment' };
  it('leitura que falha é "não verificável" (falha fechada)', async () => {
    const quebrado = { query: async () => { throw new Error('db fora'); } } as unknown as Pick<pg.Pool, 'query'>;
    expect(await conferirAntesDoEnvio(quebrado, input, QUARTA_MANHA)).toEqual({
      envia: false,
      motivo: 'nao_verificavel',
      invalida: false,
    });
  });
});

// ─── caso aberto esperando a equipe ─────────────────────────────────────────
//
// O caso real (anonimizado): a IA abre um caso `awaiting_human` às 20:22 e diz
// que a equipe responde na segunda; o contato manda "👍" às 20:23; o fluxo de
// silêncio (30 min, cancel_on_reply, handoff cancel) inscreve e, na manhã
// seguinte, a IA manda "a equipe já viu seu pedido" — falso.
describe('caso aberto esperando a equipe (2 dias úteis)', () => {
  const SP = 'America/Sao_Paulo';
  // 06/11/2026 é sexta. 20:22 em Brasília = 23:22Z.
  const CASO_SEXTA_2022 = '2026-11-06T23:22:00.000Z';
  const TERCA_2022 = new Date('2026-11-10T23:22:00.000Z');

  function doSilencio(p: Partial<FatosDoEnvio> = {}): FatosDoEnvio {
    return fatos({
      enrollment: {
        id: 'e0000000-0000-4000-8000-000000000002',
        status: 'active',
        started_at: '2026-11-06T23:53:00.000Z', // 30 min depois do 👍
        pointer_id: 'c0000000-0000-4000-8000-000000000001',
      },
      trigger_config: { kind: 'silence', params: { threshold_minutes: 30 }, cancel_on_reply: true },
      handoff_policy: 'cancel',
      negocios_abertos: [],
      ultima_recebida_em: '2026-11-06T23:23:00.000Z', // o 👍
      caso_aguardando_equipe_desde: CASO_SEXTA_2022,
      fuso: SP,
      ...p,
    });
  }

  describe('fimDosDiasUteis', () => {
    it('sexta 20h → terça 20h (sábado e domingo valem zero)', () => {
      expect(fimDosDiasUteis(new Date(CASO_SEXTA_2022), 2, SP).toISOString()).toBe(TERCA_2022.toISOString());
    });
    it('sábado 10h → quarta 0h (o sábado inteiro conta zero)', () => {
      expect(fimDosDiasUteis(new Date('2026-11-07T13:00:00.000Z'), 2, SP).toISOString()).toBe('2026-11-11T03:00:00.000Z');
    });
    it('domingo 23:59 → quarta 0h', () => {
      expect(fimDosDiasUteis(new Date('2026-11-09T02:59:00.000Z'), 2, SP).toISOString()).toBe('2026-11-11T03:00:00.000Z');
    });
    it('segunda 9h → quarta 9h (sem fim de semana no meio)', () => {
      expect(fimDosDiasUteis(new Date('2026-11-09T12:00:00.000Z'), 2, SP).toISOString()).toBe('2026-11-11T12:00:00.000Z');
    });
    it('quinta 15h → segunda 15h (pula o fim de semana)', () => {
      expect(fimDosDiasUteis(new Date('2026-11-05T18:00:00.000Z'), 2, SP).toISOString()).toBe('2026-11-09T18:00:00.000Z');
    });
    it('o fuso decide o dia: sexta 22h em SP já é sábado em UTC, e ainda conta', () => {
      // 06/11 22:00 SP = 07/11 01:00Z. Em SP restam 2h de sexta.
      expect(fimDosDiasUteis(new Date('2026-11-07T01:00:00.000Z'), 2, SP).toISOString()).toBe('2026-11-11T01:00:00.000Z');
    });
  });

  it('caso real: passo de IA no sábado 09:00 é PULADO, sem encerrar', () => {
    const sabado0900 = new Date('2026-11-07T12:00:00.000Z');
    expect(decidirEnvio(doSilencio(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'ia')).toEqual({
      envia: false,
      motivo: 'caso_aguardando_equipe',
      pula: true,
    });
  });

  it('texto fixo de retomada no prazo é ADIADO para o fim do prazo, sem encerrar', () => {
    const sabado0900 = new Date('2026-11-07T12:00:00.000Z');
    expect(decidirEnvio(doSilencio(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'fixo')).toEqual({
      envia: false,
      motivo: 'caso_aguardando_equipe',
      adiarPara: TERCA_2022,
    });
  });

  it('o pulo vale fora da janela também (não adia para pular depois)', () => {
    const sexta2055 = new Date('2026-11-06T23:55:00.000Z');
    expect(decidirEnvio(doSilencio(), TUDO_LIGADO, sexta2055, 'ia')).toMatchObject({ motivo: 'caso_aguardando_equipe', pula: true });
  });

  it('terça 21:00 (prazo vencido) volta a poder enviar — IA e fixo', () => {
    const terca2100 = new Date('2026-11-11T00:00:00.000Z');
    expect(decidirEnvio(doSilencio(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, terca2100, 'ia')).toEqual({ envia: true });
    expect(decidirEnvio(doSilencio(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, terca2100, 'fixo')).toEqual({ envia: true });
  });

  it('exatamente no fim do prazo já envia', () => {
    expect(decidirEnvio(doSilencio(), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, TERCA_2022, 'ia')).toEqual({ envia: true });
  });

  it('controle: sem caso aberto, o mesmo passo envia', () => {
    const sabado0900 = new Date('2026-11-07T12:00:00.000Z');
    expect(decidirEnvio(doSilencio({ caso_aguardando_equipe_desde: null }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'ia')).toEqual({ envia: true });
    expect(decidirEnvio(doSilencio({ caso_aguardando_equipe_desde: undefined }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'ia')).toEqual({ envia: true });
  });

  it('o que encerra continua encerrando antes do caso (opt-out vence)', () => {
    const sabado0900 = new Date('2026-11-07T12:00:00.000Z');
    expect(
      decidirEnvio(doSilencio({ contato: { is_blocked: true, force_human: false, is_anonymized: false } }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'ia'),
    ).toMatchObject({ motivo: 'opt_out', invalida: true });
  });

  it('textos legíveis: pulo e adiamento dizem que a equipe vai responder o caso', () => {
    expect(TEXTO_DO_PULO.caso_aguardando_equipe).toBe('Passo pulado: a equipe ainda vai responder um caso aberto nesta conversa.');
    expect(TEXTO_DO_BLOQUEIO.caso_aguardando_equipe).toContain('caso aberto');
  });

  describe('lembrete de compromisso NUNCA é barrado por caso aberto', () => {
    const sabado0900 = new Date('2026-11-07T12:00:00.000Z');

    it.each(['appointment_attended', 'appointment_no_show', 'appointment_reminder_futuro'])(
      'gatilho %s: fixo e IA seguem como sem o caso',
      (kind) => {
        const f = doSilencio({ trigger_config: { kind }, handoff_policy: 'allow' });
        expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'fixo')).toEqual({ envia: true });
        expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'ia')).toEqual({ envia: true });
      },
    );

    it('fluxo amarrado a reserva (sinal) segue', () => {
      const f = doSilencio({
        trigger_config: { kind: 'manual' },
        reserva: {
          criada_em: '2026-11-07T11:40:00.000Z',
          consulta_em: '2026-11-12T13:00:00.000Z',
          sujeita_a_sinal: true,
          status: 'pending',
        },
      });
      expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, sabado0900, 'fixo')).toEqual({ envia: true });
    });

    it('ehLembreteDeCompromisso: silêncio, etapa e manual sem reserva NÃO são lembrete', () => {
      for (const kind of ['silence', 'stage_change', 'manual', 'case_opened', 'conversation_end', 'webhook']) {
        expect(ehLembreteDeCompromisso({ trigger_config: { kind }, reserva: null })).toBe(false);
      }
    });
  });
});

// Porte do DeskcommCRM #3755: no gatilho de falta confirmada, `cancel_on_reply`
// AUSENTE vale `true` (a tela mostra ligado e travado); `false` declarado vale.
describe('falta confirmada — resposta do paciente segura o próximo envio', () => {
  const respondeuDepois = {
    ultimo_envio_da_inscricao_em: '2026-09-16T13:10:00.000Z',
    ultima_recebida_em: '2026-09-16T13:20:00.000Z',
  };
  it('sem o campo gravado (tela antiga): bloqueia por resposta', () => {
    const f = fatos({ trigger_config: { kind: 'appointment_no_show', params: {} }, ...respondeuDepois });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).toMatchObject({
      motivo: 'resposta_do_contato',
    });
  });
  it('`false` declarado continua respeitado', () => {
    const f = fatos({
      trigger_config: { kind: 'appointment_no_show', params: {}, cancel_on_reply: false },
      ...respondeuDepois,
    });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, QUARTA_MANHA)).not.toMatchObject({
      motivo: 'resposta_do_contato',
    });
  });
});

describe('horário de envio próprio do fluxo (0444)', () => {
  // A régua do pedido: a clínica envia de seg a sex, 9h–20h; o fluxo de
  // marcação também sai no sábado e no domingo, o dia inteiro.
  const ORG_DIAS_UTEIS: ConfigDosBloqueios = {
    ...CONFIG_SEM_BLOQUEIOS_OPCIONAIS,
    janela: { timezone: 'America/Sao_Paulo', dias: [1, 2, 3, 4, 5], intervalos: [{ inicio: '09:00', fim: '20:00' }] },
  };
  const FIM_DE_SEMANA_LIVRE = {
    faixas: [
      { dias: [1, 2, 3, 4, 5], intervalos: [{ inicio: '09:00', fim: '20:00' }] },
      { dias: [0, 6], intervalos: [{ inicio: '00:00', fim: '23:59' }] },
    ],
  };
  // Domingo 29/11/2026, 02:22 em São Paulo (UTC-3).
  const domingoDeMadrugada = new Date('2026-11-29T05:22:00.000Z');
  const segunda21h = new Date('2026-12-01T00:00:00.000Z');
  const doFluxo = (janela: unknown) => fatos({ janela_do_fluxo: janela, fuso: 'America/Sao_Paulo' });

  it('controle: sem horário próprio, o domingo espera a segunda 9h da organização', () => {
    expect(decidirEnvio(doFluxo(null), ORG_DIAS_UTEIS, domingoDeMadrugada, 'fixo')).toEqual({
      envia: false,
      motivo: 'fora_da_janela',
      adiarPara: new Date('2026-11-30T12:00:00.000Z'),
    });
  });

  it('com o fim de semana livre no fluxo, o domingo envia apesar da janela da organização', () => {
    expect(decidirEnvio(doFluxo(FIM_DE_SEMANA_LIVRE), ORG_DIAS_UTEIS, domingoDeMadrugada, 'fixo')).toEqual({ envia: true });
  });

  it('nos dias úteis vale a faixa do fluxo: segunda 21h espera a terça 9h', () => {
    expect(decidirEnvio(doFluxo(FIM_DE_SEMANA_LIVRE), ORG_DIAS_UTEIS, segunda21h, 'fixo')).toEqual({
      envia: false,
      motivo: 'fora_da_janela',
      adiarPara: new Date('2026-12-01T12:00:00.000Z'),
    });
  });

  it('o horário do fluxo vale mesmo quando a organização não limita', () => {
    const soDiasUteis = { faixas: [FIM_DE_SEMANA_LIVRE.faixas[0]] };
    expect(decidirEnvio(doFluxo(soDiasUteis), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, domingoDeMadrugada, 'fixo')).toEqual({
      envia: false,
      motivo: 'fora_da_janela',
      adiarPara: new Date('2026-11-30T12:00:00.000Z'),
    });
  });

  it('horário do fluxo ilegível não envia (falha fechada) e não mexe na inscrição', () => {
    for (const ruim of [{ faixas: [] }, { faixas: [{ dias: [], intervalos: [{ inicio: '09:00', fim: '20:00' }] }] }, 'sempre']) {
      expect(decidirEnvio(doFluxo(ruim), ORG_DIAS_UTEIS, domingoDeMadrugada, 'fixo')).toEqual({
        envia: false,
        motivo: 'configuracao_invalida',
        invalida: false,
      });
    }
  });

  it('o horário do fluxo não passa por cima dos vetos: opt-out encerra no domingo livre', () => {
    const f = fatos({ janela_do_fluxo: FIM_DE_SEMANA_LIVRE, fuso: 'America/Sao_Paulo', contato: { is_blocked: true, force_human: false, is_anonymized: false } });
    expect(decidirEnvio(f, ORG_DIAS_UTEIS, domingoDeMadrugada, 'fixo')).toMatchObject({ envia: false, motivo: 'opt_out' });
  });
});
