/**
 * #2474 (metade do AGENTE; porte do upstream #5415) — o turno precisa LER a bolha
 * citada.
 *
 * Caso real do upstream (27/11): o agente mandou os horários em bolhas separadas,
 * a cliente respondeu "esse" citando a bolha "Hoje, 15:30", e o modelo recebeu um
 * "esse" solto.
 *
 * O que estes casos medem, em ordem:
 *   1. a resposta que cita uma bolha faz o contexto do turno carregar o TEXTO dela;
 *   2. citação apontando para id que não existe (apagada, outro tenant, outra
 *      conversa) NÃO derruba o turno — segue sem a citação;
 *   3. mensagem sem citação produz contexto idêntico ao de antes (nem um byte);
 *   4. o texto citado é truncado por tamanho e escapado (dado de fora);
 *   5. quem detecta pelo que o paciente DIGITOU lê o corpo sem a citação.
 */
import { describe, expect, it, vi } from 'vitest';

import { getLeadContext } from '../edge/crm/get-lead-context';
import { MARCADOR_NAO_LIDA } from '@/lib/messaging/media/derivable';
import { deveAbrirCasoDoFailsafe } from '../guardrails/failsafe-do-caso';
import { lastroDoContexto } from '../guardrails/lastro-comercial';
import { ultimaEntradaDoCliente } from '../guardrails/repeticao-na-conversa';
import { chegouNaJanelaDaSaudacaoAutomatica } from './human-handoff';
import { inboundsNaoRespondidos } from './inbound-turn';
import { latestInboundSignal } from './skills';
import {
  LIMITE_DA_CITACAO,
  MARCADOR_DA_CITACAO,
  corpoComACitacao,
  semACitacao,
  textoDaCitacao,
} from './citacao-da-bolha';

const TENANT_ID = '22222222-2222-4222-8222-222222222222';
const CONTACT_ID = '11111111-1111-4111-8111-111111111111';
const CONVERSA_ID = '33333333-3333-4333-8333-333333333333';
const BOLHA_DO_HORARIO = '44444444-4444-4444-8444-444444444444';
const BOLHA_APAGADA = '55555555-5555-4555-8555-555555555555';

const knobs = { historyLimit: 20, maxTokens: 4000 };

interface Mundo {
  /** Linhas da janela do histórico, da MAIS NOVA para a mais antiga (como a query devolve). */
  historico: Array<Record<string, unknown>>;
  /** Linhas que a consulta da citada devolve (`id = any(...)`). */
  citadas?: Array<Record<string, unknown>>;
  /** Quando `true`, a consulta da citada LANÇA (banco fora, coluna ausente...). */
  citadaFalha?: boolean;
}

function linha(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    direction: 'inbound',
    type: 'text',
    body: '',
    media_url: null,
    media_storage_path: null,
    media_mime: null,
    media_derived_text: null,
    sent_at: new Date('2026-11-27T15:31:00-03:00'),
    reply_to_message_id: null,
    ...over,
  };
}

const BOLHA_CITADA = {
  id: BOLHA_DO_HORARIO, type: 'text', body: 'Hoje, 15:30',
  media_url: null, media_storage_path: null, media_derived_text: null,
};

function montarDb(mundo: Mundo) {
  const consultas: Array<{ sql: string; params: unknown[] }> = [];
  const db = {
    query: vi.fn(async (sql: string, params: unknown[]) => {
      consultas.push({ sql, params });
      if (sql.includes('from contacts')) {
        return {
          rows: [{
            name: 'Cliente', display_name: null, email: null, phone_number: '5511',
            tags: [], is_blocked: false, source: 'whatsapp', consent: null, is_anonymized: false,
          }],
        };
      }
      if (sql.includes('crm_lead_activities')) return { rows: [] };
      // A consulta da citada também lê `from messages`: precisa vir antes.
      if (sql.includes('id = any(')) {
        if (mundo.citadaFalha) throw new Error('relation "messages" does not exist');
        // Como o banco: coluna que o select não pede não volta na linha.
        const pedeDirection = /\bdirection\b/.test(sql.split(/\bfrom\b/)[0]!);
        return {
          rows: (mundo.citadas ?? []).map(({ direction, ...resto }) =>
            pedeDirection ? { direction, ...resto } : resto),
        };
      }
      if (sql.includes('from messages')) return { rows: mundo.historico };
      if (sql.includes('from demandas')) return { rows: [] };
      throw new Error(`query não mockada: ${sql.slice(0, 80)}`);
    }),
  };
  return { db, consultas };
}

async function contextoDe(mundo: Mundo) {
  const { db, consultas } = montarDb(mundo);
  const r = await getLeadContext(
    db as never,
    {} as never,
    { tenantId: TENANT_ID, leadId: CONTACT_ID, conversationId: CONVERSA_ID, fuso: 'America/Sao_Paulo' },
    knobs,
  );
  if (!r.ok) throw new Error(`contexto falhou: ${r.error.code}`);
  return { mensagens: r.context.messages, consultas };
}

describe('#2474 — a bolha citada chega ao contexto do turno', () => {
  it('o paciente responde "esse" citando "Hoje, 15:30": o texto citado vai para o contexto', async () => {
    const { mensagens, consultas } = await contextoDe({
      historico: [
        linha({ body: 'esse', reply_to_message_id: BOLHA_DO_HORARIO }),
        linha({ direction: 'outbound', body: 'Amanhã, 09:00' }),
        linha({ direction: 'outbound', body: 'Hoje, 15:30' }),
      ],
      citadas: [BOLHA_CITADA],
    });

    const ultima = mensagens[mensagens.length - 1]!;
    // O defeito medido: antes do conserto esta linha era só "esse".
    expect(ultima.body).toContain('Hoje, 15:30');
    expect(ultima.body.startsWith(MARCADOR_DA_CITACAO)).toBe(true);
    expect(ultima.body.endsWith('\nesse')).toBe(true);
    // Só a bolha citada: a outra bolha de horário não é copiada para dentro dela.
    expect(ultima.body).not.toContain('Amanhã, 09:00');
    // Uma consulta de citação, e ela é da MESMA conversa/tenant.
    const daCitacao = consultas.filter((c) => c.sql.includes('id = any('));
    expect(daCitacao).toHaveLength(1);
    expect(daCitacao[0]!.sql).toMatch(/organization_id = \$1 and conversation_id = \$2/);
    expect(daCitacao[0]!.params).toEqual([TENANT_ID, CONVERSA_ID, [BOLHA_DO_HORARIO]]);
  });

  // DeskcommCRM PR #5585: sem `direction` na consulta da citada, o áudio da equipe
  // citado pelo paciente voltava com a moldura do CLIENTE ("Mídia do cliente: ele
  // enviou…") — a fala do atendente na boca do paciente.
  it('o paciente cita um áudio da EQUIPE: a citação não atribui a fala ao cliente', async () => {
    const audio = {
      id: BOLHA_DO_HORARIO, direction: 'outbound', type: 'audio', body: null,
      media_url: 'u', media_storage_path: 'p',
    };
    const { mensagens } = await contextoDe({
      historico: [linha({ body: 'combinado', reply_to_message_id: BOLHA_DO_HORARIO })],
      citadas: [{ ...audio, media_derived_text: 'pode passar aqui às 15h' }],
    });
    const ultima = mensagens[mensagens.length - 1]!.body;
    expect(ultima).toContain('pode passar aqui às 15h');
    expect(ultima).toContain('Mídia enviada por nós');
    expect(ultima).not.toContain('Mídia do cliente');

    const { mensagens: ilegivel } = await contextoDe({
      historico: [linha({ body: 'combinado', reply_to_message_id: BOLHA_DO_HORARIO })],
      citadas: [{ ...audio, media_derived_text: MARCADOR_NAO_LIDA }],
    });
    expect(ilegivel[ilegivel.length - 1]!.body).not.toContain('o cliente enviou');
    expect(ilegivel[ilegivel.length - 1]!.body).toContain('[audio]');
  });

  it('citação para id inexistente (apagada/outro tenant) não quebra o turno e segue sem ela', async () => {
    const { mensagens } = await contextoDe({
      historico: [
        linha({ body: 'esse', reply_to_message_id: BOLHA_APAGADA }),
        linha({ direction: 'outbound', body: 'Amanhã, 09:00' }),
      ],
      citadas: [],
    });
    expect(mensagens[mensagens.length - 1]!.body).toBe('esse');
  });

  it('falha da consulta da citada também não derruba o turno', async () => {
    const { mensagens } = await contextoDe({
      historico: [
        linha({ body: 'esse', reply_to_message_id: BOLHA_DO_HORARIO }),
        linha({ direction: 'outbound', body: 'Hoje, 15:30' }),
      ],
      citadaFalha: true,
    });
    expect(mensagens[mensagens.length - 1]!.body).toBe('esse');
  });

  it('mensagem sem citação: contexto IDÊNTICO ao de antes e ZERO consulta extra', async () => {
    const { mensagens, consultas } = await contextoDe({
      historico: [
        linha({ body: 'quero marcar' }),
        linha({ direction: 'outbound', body: 'Hoje, 15:30' }),
      ],
    });
    expect(mensagens.map((m) => m.body)).toEqual(['Hoje, 15:30', 'quero marcar']);
    expect(consultas.filter((c) => c.sql.includes('id = any('))).toHaveLength(0);
  });

  it('texto citado é truncado por tamanho e escapado (não abre campo no payload)', () => {
    const enorme = 'a'.repeat(LIMITE_DA_CITACAO + 100);
    const texto = textoDaCitacao(enorme)!;
    expect(texto.length).toBe(LIMITE_DA_CITACAO + 1); // + o "…" do corte
    expect(texto.endsWith('…')).toBe(true);

    const comAspas = corpoComACitacao('esse', 'ele disse "pode ser"\nde hoje');
    expect(comAspas.startsWith(MARCADOR_DA_CITACAO)).toBe(true);
    expect(comAspas.endsWith('\nesse')).toBe(true);
    // O corpo composto volta ao que o cliente digitou, sem perder nada.
    expect(semACitacao(comAspas)).toBe('esse');
    // Sem citação, o corpo volta intacto — byte a byte.
    expect(corpoComACitacao('oi', null)).toBe('oi');
    expect(corpoComACitacao('oi', '   ')).toBe('oi');
    expect(semACitacao('oi')).toBe('oi');
  });
});

/**
 * Quem detecta pelo que o paciente DIGITOU tem de tirar a citação antes — com ela
 * na frente, uma bolha NOSSA citada vira fala do paciente.
 */
describe('#2474 — leitores do texto do paciente ignoram a citação', () => {
  const quando = '2026-11-27T15:00:05Z';
  const citando = (corpo: string, citada: string) => ({
    direction: 'inbound' as const,
    body: corpoComACitacao(corpo, citada),
    sent_at: quando,
  });

  it('inboundsNaoRespondidos devolve só o que o paciente digitou', () => {
    const msgs = [
      { direction: 'outbound' as const, body: 'Quer falar com um atendente?', sent_at: quando },
      citando('não, só quero o horário', 'Quer falar com um atendente?'),
    ];
    expect(inboundsNaoRespondidos(msgs)).toEqual(['não, só quero o horário']);
  });

  it('latestInboundSignal (matcher de skill) lê o texto sem a citação', () => {
    expect(latestInboundSignal([citando('esse', 'Hoje, 15:30')])).toBe('esse');
  });

  it('ultimaEntradaDoCliente: "sim" citando a nossa pergunta continua sendo "sim"', () => {
    expect(ultimaEntradaDoCliente([citando('sim', 'Posso confirmar?')])).toEqual({ type: 'text', body: 'sim' });
  });

  it('o fail-safe não abre caso por bolha NOSSA citada que nomeia a doutora', () => {
    const corpo = 'Sem problema, nossa equipe te responde depois.';
    // Controle: o paciente que nomeia a doutora abre caso.
    expect(deveAbrirCasoDoFailsafe({
      mensagens: [{ direction: 'inbound', body: 'quero falar com a doutora' }],
      corpo,
    })).toBe(true);
    expect(deveAbrirCasoDoFailsafe({
      mensagens: [citando('ok', 'A doutora atende às 15:30.')],
      corpo,
    })).toBe(false);
  });

  it('preço NOSSO citado pelo paciente não conta como valor dito pelo paciente', () => {
    const lastro = (body: string) =>
      lastroDoContexto({
        materialDaOrganizacao: [],
        contexto: {
          contact: { name: 'Paciente', phone: null, email: null, tags: [], is_blocked: false },
          messages: [{ direction: 'inbound', body, sent_at: quando }],
        },
        atual: { texto: null, remetente: null },
        memoriaDoModelo: [],
      });
    const temPreco = (body: string) =>
      [...lastro(body).doClienteDesde.keys()].some((k) => k.startsWith('price:'));
    // Controle: o paciente que escreve o valor traz o valor.
    expect(temPreco('pode ser R$ 450,00?')).toBe(true);
    expect(temPreco(corpoComACitacao('quero esse', 'A consulta sai por R$ 450,00.'))).toBe(false);
  });

  const corpo = 'quero falar com atendente';
  const abertura = { direction: 'outbound' as const, body: 'Olá! 1-agendar 2-dúvidas', sent_at: '2026-11-27T15:00:00Z' };

  it('controle: a janela da saudação automática casa a resposta sem citação', () => {
    expect(chegouNaJanelaDaSaudacaoAutomatica(corpo, [
      abertura,
      { direction: 'inbound', body: corpo, sent_at: quando },
    ])).toBe(true);
  });

  it('a janela da saudação automática casa a resposta que cita a abertura', () => {
    expect(chegouNaJanelaDaSaudacaoAutomatica(corpo, [
      abertura,
      { direction: 'inbound', body: corpoComACitacao(corpo, abertura.body), sent_at: quando },
    ])).toBe(true);
  });
});
