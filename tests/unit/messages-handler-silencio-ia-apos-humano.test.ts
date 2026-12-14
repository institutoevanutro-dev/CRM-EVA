/**
 * Bug reportado: quando um atendente manda mensagem manualmente numa conversa,
 * a IA "fica quieta" só por coincidência de timing (nenhum turno novo foi
 * disparado) — e volta a responder junto com o humano assim que o CLIENTE manda
 * a próxima mensagem, porque `isLeadInHandoff` (lib/agent-engine/agent/human-
 * handoff.ts) só olha `contacts.force_human`/`conversations.bot_silenced_until`,
 * e nenhum envio manual tocava nenhum dos dois.
 *
 * A correção: `sendMessageHandler` (`_handler.ts`) estende `bot_silenced_until`
 * para 5min à frente quando quem envia é um humano (`ctx.actor.type === "user"`)
 * — sliding window, renovada a cada mensagem. Nunca ENCURTA um silêncio maior já
 * setado (nem o 'infinity' do handoff permanente, que `isLeadInHandoff` também
 * lê — ver `lib/ai/handoff/orchestrator.ts` e `human-handoff.ts:performHumanHandoff`).
 */
import { fimDoDiaSeguinte } from '@/lib/escalacao/pausa-por-resposta-humana';
import { createServer } from 'node:http';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendMessageHandler } from '@/app/api/v1/messages/_handler';
import type { HandlerCtx } from '@/lib/api/handlers/types';
import { logger } from '@/lib/logger';
import type { SendMessageInput } from '@/lib/schemas';

import { getAction } from "@/lib/automation/actions";
import "@/lib/automation/actions/send-whatsapp";
import "@/lib/automation/actions/send-ai-message";
import type { ActionCtx } from "@/lib/automation/types";
import { avisarLeadDoCrm } from "@/lib/ai/handoff/aviso-ao-lead";
const generation = vi.hoisted(() => ({ run: async () => ({ ok: true as const, texto: "Resposta gerada" }), authorize: vi.fn(async () => {}) }));
vi.mock("@/lib/agent-engine/agent/abordagem-de-formulario", () => ({ gerarAbordagemDeFormulario: () => generation.run() }));
vi.mock("@/lib/agent-engine/db/request-pool", () => ({ getRequestPool: () => ({}) }));
vi.mock("@/lib/automation/dados-do-formulario", () => ({ dadosDoFormularioDoContexto: async () => ({ dados: {}, origem: "form", origemDaAbordagem: "formulario" }) }));
vi.mock("@/lib/ai/elegibilidade/autorizacao", () => ({ autorizarContatoParaIA: generation.authorize }));
const pacing = vi.hoisted(() => ({ run: async () => {} }));
vi.mock("@/lib/automation/throttle", () => ({ espacarEnvio: () => pacing.run(), checkDailyLimit: vi.fn() }));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ storage: { from: () => ({ createSignedUrl: vi.fn() }) } }),
}));
vi.mock('@/lib/audit', () => ({ audit: vi.fn(async () => {}) }));
const nomes = vi.hoisted(() => ({ mapa: new Map<string, string | null>() }));
vi.mock('@/lib/users/nome-do-atendente', () => ({ nomesDosAtendentes: async () => nomes.mapa }));

const ORG = '11111111-1111-4111-8111-111111111111';
const CONV = '22222222-2222-4222-8222-222222222222';
const CONTACT = '33333333-3333-4333-8333-333333333333';
const SESSION = '44444444-4444-4444-8444-444444444444';
const USER = '55555555-5555-4555-8555-555555555555';
const AGENT_RUN = '66666666-6666-4666-8666-666666666666';

type Row = Record<string, unknown>;

function conversationRow(botSilencedUntil: string | null): Row {
  return {
    id: CONV,
    organization_id: ORG,
    contact_id: CONTACT,
    channel_session_id: SESSION,
    is_group: false,
    group_chat_id: null,
    bot_silenced_until: botSilencedUntil,
    // Quem falou por último foi o CLIENTE (original #4804): é a precondição do
    // aviso de passagem, e é o caso que estes testes encenam.
    last_inbound_at: new Date().toISOString(),
    contacts: { phone_number: '+5531999998888', wa_identity: null, is_blocked: false },
    channel_sessions: { provider: 'waha', waha_session_name: 'default', status: 'WORKING' },
  };
}

/**
 * Captura o patch do UPDATE em `conversations` — é isso que os casos verificam.
 *
 * `agentes` (#3649): `nomes` por id de `ai_agents`, respondidos só quando a
 * leitura filtra a organização certa; `quebrado` faz a leitura lançar ou
 * devolver erro; `leituras` recebe cada leitura feita (colunas e filtros).
 */
function makeSupabase(
  botSilencedUntil: string | null,
  snapshot?: () => Record<string, unknown>,
  orgSettings: Record<string, unknown> = {},
  agentes: { nomes?: Record<string, string>; quebrado?: 'lanca' | 'erro'; leituras?: Row[] } = {},
) {
  const patches: Row[] = [];
  /** O filtro `.or()` de cada UPDATE de `conversations`, na ordem dos patches (null = sem `.or`). */
  const filtrosOr: Array<string | null> = [];
  const mensagensInseridas: Row[] = [];
  const client = {
    from(table: string) {
      if (table === "channel_sessions") {
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({ data: { metadata: {} }, error: null }),
        };
        return query;
      }
      if(table==='calendar_appointments'){
        const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>q,then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:[],error:null}).then(resolve)};
        return q;
      }
      if(table==='organizations'){
        const r=async()=>({data:{settings:orgSettings},error:null});const q={select:()=>q,eq:()=>q,single:r,maybeSingle:r};return q;
      }

      if (table === 'conversations') {
        return {
          select: () => {
            const chain = { eq: () => chain, maybeSingle: async () => ({ data: conversationRow(botSilencedUntil), error: null }) };
            return chain;
          },
          update: (patch: Row) => {
            patches.push(patch);
            filtrosOr.push(null);
            const indice = filtrosOr.length - 1;
            return {
              eq: () =>
                Object.assign(Promise.resolve({ error: null }), {
                  or: async (filtro: string) => {
                    filtrosOr[indice] = filtro;
                    return { error: null };
                  },
                }),
            };
          },
        };
      }
      if (table === 'messages') {
        return {
          insert: (row: Row) => {
            const nova = { id: 'msg-1', external_id: null, ack: null, error_code: null, error_message: null, created_at: new Date().toISOString(), ...row };
            // O dublê ACUMULA o que foi inserido: a guarda do aviso ao lead
            // (`avisarLeadDoCrm`) pergunta ao banco se a IA já falou nesta
            // conversa, e um dublê que só insere sem lembrar responderia "nunca"
            // para uma conversa onde este mesmo teste acabou de mandar respostas
            // automáticas — o aviso legítimo seria barrado pelo dublê, não pela regra.
            mensagensInseridas.push(nova as Row);
            return { select: () => ({ single: async () => ({ data: nova, error: null }) }) };
          },
          update: (patch: Row) => ({
            eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: 'msg-1', ...patch }, error: null }) }) }),
          }),
          select: () => {
            // Encadeável sem limite; devolve o acumulado (tudo que foi inserido
            // aqui é desta conversa e saiu como automático).
            // `sent_via in (...)` é a leitura da resposta de GENTE (guarda 3 do
            // aviso): casa o filtro, senão a fala automática viraria "resposta".
            let sentViaIn: unknown[] | null = null;
            const cadeia: Record<string, unknown> = {
              eq: () => cadeia,
              in: (coluna: string, valores: unknown[]) => {
                if (coluna === 'sent_via') sentViaIn = valores;
                return cadeia;
              },
              order: () => cadeia,
              limit: () => cadeia,
              maybeSingle: async () => ({ data: null, error: null }),
              then: (resolve: (v: unknown) => unknown) =>
                Promise.resolve({
                  data: mensagensInseridas.filter((m) => sentViaIn === null || sentViaIn.includes(m.sent_via)),
                  error: null,
                }).then(resolve),
            };
            return cadeia;
          },
        };
      }
      if (table === "contacts") {
        // O envio carimba `contacts.last_activity_at` (migration 0162). O dublê
        // é encadeável SEM LIMITE de propósito: a consulta filtra por id E por
        // organização (este handler também roda com o client de service role,
        // que bypassa RLS), e um dublê que fixa a quantidade de `eq` quebra
        // quando a consulta ganha um filtro novo — com um erro que não fala do
        // comportamento sob teste.
        const cadeiaContacts: Record<string, unknown> = {
          eq: () => cadeiaContacts,
          then: (resolve: (v: { error: null }) => unknown) =>
            Promise.resolve({ error: null }).then(resolve),
        };
        // A leitura da marca "sempre atendimento humano" (send_ai_message, 0366).
        const leituraContacts: Record<string, unknown> = {
          eq: () => leituraContacts,
          maybeSingle: async () => ({ data: { ai_opt_out: false }, error: null }),
        };
        return { update: () => cadeiaContacts, select: () => leituraContacts };
      }
      if (table === 'ai_agents') {
        if (agentes.quebrado === 'lanca') throw new Error('fake_supabase: ai_agents fora do ar');
        const leitura: Row = {};
        agentes.leituras?.push(leitura);
        // Encadeável sem limite: cada `eq` fica registrado, e é o registro que
        // os casos conferem (a organização tem de estar no filtro).
        const cadeiaAgentes: Record<string, unknown> = {
          select: (cols: string) => {
            leitura.cols = cols;
            return cadeiaAgentes;
          },
          eq: (col: string, v: unknown) => {
            leitura[col] = v;
            return cadeiaAgentes;
          },
          maybeSingle: async () => {
            if (agentes.quebrado === 'erro') {
              return { data: null, error: { code: '42703', message: 'column does not exist' } };
            }
            const nome = leitura.organization_id === ORG ? agentes.nomes?.[String(leitura.id)] : undefined;
            return { data: nome === undefined ? null : { name: nome }, error: null };
          },
        };
        return cadeiaAgentes;
      }
      throw new Error(`fake_supabase: tabela inesperada '${table}'`);
    },
    rpc: async () => ({ data: snapshot ? snapshot() : { organization_id: ORG, contact_id: CONTACT, conversation_id: CONV, service_revision: 1, demanda_id: null, demanda_revision: null, status: "open", demanda_fechada_em: null }, error: null }),
  };
  return { supabase: client as unknown as SupabaseClient, patches, filtrosOr, mensagensInseridas };
}

const input = { conversation_id: CONV, type: 'text', body: 'oi' } as SendMessageInput;

function wahaConfigured() {
  vi.stubEnv('WAHA_API_BASE_URL', 'http://localhost:3030');
  vi.stubEnv('WAHA_API_KEY', 'hash123');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: { id: 'BARE1' } }), { status: 200 })));
}

afterEach(() => {
  pacing.run = async () => {};
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('sendMessageHandler — silêncio da IA de 5min após resposta manual humana', () => {
  it('humano manda mensagem numa conversa sem silêncio → bot_silenced_until vira ~agora+5min', async () => {
    wahaConfigured();
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-1' };
    const { supabase, patches } = makeSupabase(null);

    const before = Date.now();
    await sendMessageHandler(supabase, ctx, input);
    const after = Date.now();

    const convPatch = patches[patches.length - 1]!;
    expect(convPatch.bot_silenced_until, 'não silenciou a IA após resposta manual').toBeDefined();
    const silencedUntil = new Date(convPatch.bot_silenced_until as string).getTime();
    expect(silencedUntil).toBeGreaterThanOrEqual(before + 5 * 60 * 1000 - 1000);
    expect(silencedUntil).toBeLessThanOrEqual(after + 5 * 60 * 1000 + 1000);
  });

  it('IA envia mensagem (ai_agent) → NÃO mexe em bot_silenced_until', async () => {
    wahaConfigured();
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'ai_agent', id: AGENT_RUN, role: 'agent' }, requestId: 'req-2', serviceBoundary: { organization_id: ORG, contact_id: CONTACT, conversation_id: CONV, service_revision: 1, demanda_id: null, demanda_revision: null } };
    const { supabase, patches } = makeSupabase(null);

    await sendMessageHandler(supabase, ctx, input);

    const convPatch = patches[patches.length - 1]!;
    expect(convPatch.bot_silenced_until, 'a IA silenciou a si mesma ao responder').toBeUndefined();
  });

  it('handoff permanente (infinity) já ativo → resposta manual NÃO encurta para 5min', async () => {
    wahaConfigured();
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-3' };
    const { supabase, patches } = makeSupabase('infinity');

    await sendMessageHandler(supabase, ctx, input);

    const convPatch = patches[patches.length - 1]!;
    expect(convPatch.bot_silenced_until, 'rebaixou o handoff permanente para uma janela de 5min').toBeUndefined();
  });

  it('silêncio finito já maior que 5min (ex.: 30min) → resposta manual não encurta', async () => {
    wahaConfigured();
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-4' };
    const trintaMin = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const { supabase, patches } = makeSupabase(trintaMin);

    await sendMessageHandler(supabase, ctx, input);

    const convPatch = patches[patches.length - 1]!;
    expect(convPatch.bot_silenced_until, 'encurtou um silêncio maior já setado').toBeUndefined();
  });

  it('silêncio finito menor que 5min (ex.: 1min) → resposta manual estende (sliding window)', async () => {
    wahaConfigured();
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-5' };
    const umMin = new Date(Date.now() + 60 * 1000).toISOString();
    const { supabase, patches } = makeSupabase(umMin);

    const before = Date.now();
    await sendMessageHandler(supabase, ctx, input);

    const convPatch = patches[patches.length - 1]!;
    expect(convPatch.bot_silenced_until, 'não renovou a janela com a nova mensagem').toBeDefined();
    const silencedUntil = new Date(convPatch.bot_silenced_until as string).getTime();
    expect(silencedUntil).toBeGreaterThanOrEqual(before + 5 * 60 * 1000 - 1000);
  });

  // Portado do original (PR #5950): a decisão da janela usa o valor LIDO no
  // começo do handler. Se um 'infinity' (pausa por integração, "Assumir") for
  // gravado no meio do envio, o UPDATE principal, que vai só por `id`, o
  // encurtava. A janela sai numa escrita própria, que só pega a linha com
  // silêncio nulo ou MENOR.
  it('a janela vai numa escrita própria e condicional — nunca no UPDATE principal', async () => {
    wahaConfigured();
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-6' };
    const { supabase, patches, filtrosOr } = makeSupabase(null);

    await sendMessageHandler(supabase, ctx, input);

    const principal = patches.find((p) => 'last_outbound_at' in p);
    expect(principal, 'o UPDATE da resposta sumiu').toBeDefined();
    expect(principal!.bot_silenced_until, 'a janela voltou para o UPDATE só por id').toBeUndefined();

    const janela = patches[patches.length - 1]!;
    expect(Object.keys(janela)).toEqual(['bot_silenced_until']);
    expect(filtrosOr[filtrosOr.length - 1]).toBe(
      `bot_silenced_until.is.null,bot_silenced_until.lt."${janela.bot_silenced_until as string}"`,
    );
  });
});

describe('sendMessageHandler — a janela é o ajuste da organização (o mesmo da resposta pelo celular)', () => {
  const DUAS_HORAS = { atendimento: { pausa_ia_resposta_humana_min: 120 } };
  const MIN = 60 * 1000;
  const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-pausa' };

  it('organização com 120 min → resposta pela tela silencia por ~agora+120min', async () => {
    wahaConfigured();
    const { supabase, patches } = makeSupabase(null, undefined, DUAS_HORAS);
    const before = Date.now();
    await sendMessageHandler(supabase, ctx, input);
    const ate = new Date(patches[patches.length - 1]!.bot_silenced_until as string).getTime();
    expect(ate).toBeGreaterThanOrEqual(before + 120 * MIN - 1000);
    expect(ate).toBeLessThanOrEqual(Date.now() + 120 * MIN + 1000);
  });

  it('120 min configurados e silêncio de 30 min em vigor → renova para 120', async () => {
    wahaConfigured();
    const { supabase, patches } = makeSupabase(new Date(Date.now() + 30 * MIN).toISOString(), undefined, DUAS_HORAS);
    const before = Date.now();
    await sendMessageHandler(supabase, ctx, input);
    const ate = new Date(patches[patches.length - 1]!.bot_silenced_until as string).getTime();
    expect(ate).toBeGreaterThanOrEqual(before + 120 * MIN - 1000);
  });

  it('120 min configurados não encurtam handoff permanente nem silêncio maior', async () => {
    wahaConfigured();
    for (const vigente of ['infinity', new Date(Date.now() + 180 * MIN).toISOString()]) {
      const { supabase, patches } = makeSupabase(vigente, undefined, DUAS_HORAS);
      await sendMessageHandler(supabase, ctx, input);
      expect(patches[patches.length - 1]!.bot_silenced_until, vigente).toBeUndefined();
    }
  });

  it("modo 'fim do dia seguinte' ligado → resposta pela tela silencia até a meia-noite local de D+2", async () => {
    wahaConfigured();
    const ligado = { atendimento: { ia_volta_apos_equipe: 'fim_do_dia_seguinte', pausa_ia_resposta_humana_min: 120 } };
    const { supabase, patches } = makeSupabase(new Date(Date.now() + 30 * MIN).toISOString(), undefined, ligado);
    const esperado = fimDoDiaSeguinte(new Date(), 'America/Sao_Paulo').toISOString();
    await sendMessageHandler(supabase, ctx, input);
    expect(patches[patches.length - 1]!.bot_silenced_until).toBe(esperado);
  });

  it('ajuste inválido no banco → padrão de 5 min, e o envio não cai', async () => {
    wahaConfigured();
    const { supabase, patches } = makeSupabase(null, undefined, { atendimento: { pausa_ia_resposta_humana_min: 'muito' } });
    const before = Date.now();
    await sendMessageHandler(supabase, ctx, input);
    const ate = new Date(patches[patches.length - 1]!.bot_silenced_until as string).getTime();
    expect(ate).toBeGreaterThanOrEqual(before + 5 * MIN - 1000);
    expect(ate).toBeLessThanOrEqual(Date.now() + 5 * MIN + 1000);
  });
});

// A guarda do sink é exercitada além da guarda inicial; fetch/WAHA são reais.
it('sink recusa close/reopen ocorrido depois da primeira leitura e receiver recebe zero', async () => {
  const received: string[] = [];
  const receiver = createServer((req, res) => { received.push(req.url ?? ""); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: { id: 'REAL1' } })); });
  await new Promise<void>((resolve) => receiver.listen(0, '127.0.0.1', resolve));
  try {
    const address = receiver.address(); if (!address || typeof address === 'string') throw new Error('receiver');
    vi.stubEnv('WAHA_API_BASE_URL', `http://127.0.0.1:${address.port}`);
    vi.stubEnv('WAHA_API_KEY', 'local-test');
    const boundary = { organization_id: ORG, contact_id: CONTACT, conversation_id: CONV, service_revision: 1, demanda_id: null, demanda_revision: null };
    const ctx: HandlerCtx = { organization_id: ORG, actor: { type: 'ai_agent', id: AGENT_RUN, role: 'agent' }, requestId: 'sink-test', serviceBoundary: boundary };
    for (const changed of [{ status: 'closed', service_revision: 2 }, { status: 'open', service_revision: 3 }]) {
      let reads = 0;
      const { supabase } = makeSupabase(null, () => ({ ...boundary, status: 'open', demanda_fechada_em: null, ...(reads++ === 0 ? {} : changed) }));
      await expect(sendMessageHandler(supabase, ctx, input)).rejects.toThrow('service_boundary_stale');
      expect(reads).toBe(2);
      expect(received).toHaveLength(0);
    }
    // Close/reopen durante resolução assíncrona do destinatário no adapter:
    // leituras do provider podem ocorrer, mas nenhum envio é aceito.
    let reads = 0;
    const late = makeSupabase(null, () => ({ ...boundary, status: 'open', demanda_fechada_em: null, service_revision: reads++ < 2 ? 1 : 3 }));
    await expect(sendMessageHandler(late.supabase, ctx, input)).rejects.toThrow('service_boundary_stale');
    expect(reads).toBe(3);
    expect(received.filter((url) => url.endsWith('/sendText'))).toHaveLength(0);
    // Controle positivo: o mesmo handler e transporte chegam ao receiver quando vigente.
    await sendMessageHandler(makeSupabase(null).supabase, ctx, input);
    expect(received.filter((url) => url.endsWith("/sendText"))).toHaveLength(1);
  } finally { await new Promise<void>((resolve) => receiver.close(() => resolve())); }
});


it("ação de automação conserva origem durante pacing e dois envios vigentes chegam ao receiver", async () => {
  const hits: string[] = [];
  const receiver = createServer((req, res) => { hits.push(req.url ?? ""); res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ id: { id: "ACTION" } })); });
  await new Promise<void>((resolve) => receiver.listen(0, "127.0.0.1", resolve));
  try {
    const address = receiver.address(); if (!address || typeof address === "string") throw new Error("receiver");
    vi.stubEnv("WAHA_API_BASE_URL", `http://127.0.0.1:${address.port}`);
    vi.stubEnv("WAHA_API_KEY", "local-test");
    const boundary = { organization_id: ORG, contact_id: CONTACT, conversation_id: CONV, service_revision: 1, demanda_id: null, demanda_revision: null };
    let revision = 1;
    const { supabase } = makeSupabase(null, () => ({ ...boundary, service_revision: revision, status: "open", demanda_fechada_em: null }));
    const ctx = { admin: supabase, organizationId: ORG, ruleId: USER, ruleName: "Teste", requestId: "rule-test",
      serviceBoundaries: new Map(), event: { event_type: "lead.created", payload: { service_origin: { kind: "continuation", boundary } } },
      context: { contact: { id: CONTACT, phone_number: "+5531999998888" } } } as unknown as ActionCtx;
    const action = getAction("send_whatsapp_message")!;
    const config = { channel_session_id: SESSION, template: "Olá" };
    pacing.run = async () => { revision = 3; };
    expect((await action.execute(ctx, config)).status).toBe("failed");
    expect(hits).toHaveLength(0);
    revision = 1; pacing.run = async () => {};
    expect((await action.execute(ctx, config)).status).toBe("success");
    expect((await action.execute(ctx, config)).status).toBe("success");
    expect(hits.filter((url) => url.endsWith("/sendText"))).toHaveLength(2);
    revision = 3;
    expect((await action.execute(ctx, config)).status).toBe("failed");
    expect(hits.filter((url) => url.endsWith("/sendText"))).toHaveLength(2);
    // A outra action conserva origem durante a espera pelo modelo.
    revision = 1;
    generation.authorize.mockClear();
    generation.run = async () => { revision = 3; return { ok: true, texto: "Resposta gerada" }; };
    const ai = getAction("send_ai_message")!;
    const aiConfig = { channel_session_id: SESSION, agent_id: AGENT_RUN, instruction: "Responda" };
    expect((await ai.execute(ctx, aiConfig)).status).toBe("failed");
    expect(generation.authorize).not.toHaveBeenCalled();
    expect(hits.filter((url) => url.endsWith("/sendText"))).toHaveLength(2);
    revision = 1; generation.run = async () => ({ ok: true, texto: "Resposta gerada" });
    expect((await ai.execute(ctx, aiConfig)).status).toBe("success");
    expect(generation.authorize).toHaveBeenCalledTimes(1);
    expect(hits.filter((url) => url.endsWith("/sendText"))).toHaveLength(3);
    revision = 3;
    // O aviso com fronteira VENCIDA vem ANTES do vigente: depois de um aviso
    // enviado, a guarda de um aviso por 24 h barraria este também, e o caso
    // passaria a medir a guarda em vez da fronteira. Aqui a IA já falou (as
    // respostas acima) e ainda não houve aviso — só a fronteira pode barrar.
    const antigo = await avisarLeadDoCrm(supabase, { organizationId: ORG, contactId: CONTACT, conversationId: CONV, reason: "Caso antigo", serviceBoundary: boundary });
    expect(antigo.avisado).toBe(false);
    expect(antigo.avisado ? null : antigo.porque).not.toMatch(/^(ia_nunca_falou_nesta_conversa|aviso_ja_enviado_na_janela)$/);
    expect(hits.filter((url) => url.endsWith("/sendText"))).toHaveLength(3);
    // Aviso humano independente conserva autoria de sistema sem exigir job.
    const aviso = await avisarLeadDoCrm(supabase, { organizationId: ORG, contactId: CONTACT, conversationId: CONV, reason: "requested_human" });
    expect(aviso.avisado).toBe(true);
    expect(hits.filter((url) => url.endsWith("/sendText"))).toHaveLength(4);
  } finally { await new Promise<void>((resolve) => receiver.close(() => resolve())); }
});

/**
 * A assinatura do emissor sai pela cadeia de envio — portado do DeskcommCRM
 * (PR #2079 de @webtecnica). O canal recebe `*Nome*\ntexto`; `messages.body`
 * guarda o texto como foi escrito; desligada (o padrão), nada muda.
 */
describe('sendMessageHandler — assinatura do emissor (opt-in)', () => {
  const corpoEnviado = () => {
    const chamadas = (fetch as unknown as { mock: { calls: Array<[unknown, { body?: string }?]> } }).mock.calls;
    const envio = chamadas.find(([url]) => String(url).includes('/api/sendText'));
    return (JSON.parse(String(envio?.[1]?.body ?? '{}')) as { text?: string }).text;
  };
  const LIGADA = { assinatura_mensagens: { humanos: true, ia: true, nome_ia: 'Assistente Eva' } };
  const IA: HandlerCtx = { organization_id: ORG, actor: { type: 'ai_agent', id: AGENT_RUN, role: 'agent' }, requestId: 'req-ass-ia', serviceBoundary: { organization_id: ORG, contact_id: CONTACT, conversation_id: CONV, service_revision: 1, demanda_id: null, demanda_revision: null } };
  const HUMANO: HandlerCtx = { organization_id: ORG, actor: { type: 'user', id: USER }, requestId: 'req-ass-user' };

  afterEach(() => nomes.mapa.clear());

  it('padrão (sem config): o canal recebe o texto como foi escrito', async () => {
    wahaConfigured();
    const { supabase } = makeSupabase(null);
    await sendMessageHandler(supabase, HUMANO, input);
    expect(corpoEnviado()).toBe('oi');
  });

  it('ligada + atendente: o canal recebe o nome com iniciais em maiúscula; o banco guarda só o texto', async () => {
    wahaConfigured();
    nomes.mapa.set(USER, 'maria da silva');
    const { supabase, mensagensInseridas } = makeSupabase(null, undefined, LIGADA);
    await sendMessageHandler(supabase, HUMANO, input);
    expect(corpoEnviado()).toBe('*Maria Da Silva*\noi');
    expect(mensagensInseridas[0]?.body).toBe('oi');
  });

  it('ligada + IA: assina com o nome configurado da IA', async () => {
    wahaConfigured();
    // #3649: com o nome do agente lido e gravado na linha, o texto que o
    // paciente recebe continua EXATAMENTE o mesmo.
    const { supabase, mensagensInseridas } = makeSupabase(null, undefined, LIGADA, { nomes: { [AGENT_RUN]: 'Bia' } });
    await sendMessageHandler(supabase, IA, input);
    expect(corpoEnviado()).toBe('*Assistente Eva*\noi');
    expect((mensagensInseridas[0]?.metadata as Record<string, unknown> | undefined)?.ai_actor_name).toBe('Bia');
  });

  it('ligada + automação (webhook_source): não assina', async () => {
    wahaConfigured();
    const { supabase } = makeSupabase(null, undefined, LIGADA);
    await sendMessageHandler(supabase, { organization_id: ORG, actor: { type: 'webhook_source', id: 'regra-1' }, requestId: 'req-ass-auto' }, input);
    expect(corpoEnviado()).toBe('oi');
  });

  it('ligada + atendente sem nome resolvido: sai sem assinatura, nunca com nome vazio', async () => {
    wahaConfigured();
    const { supabase } = makeSupabase(null, undefined, LIGADA);
    await sendMessageHandler(supabase, HUMANO, input);
    expect(corpoEnviado()).toBe('oi');
  });
});

/**
 * O NOME DO AGENTE GRAVADO NA LINHA (#3649).
 * Portado do projeto original (DeskcommCRM, PR #3665 de @webtecnica).
 *
 * O balão mostra "IA · <nome>" a partir de `metadata.ai_actor_name`, que só o
 * envio escreve. Preso aqui: QUEM é lido (`agent_id ?? id`, com a organização
 * no filtro), quem NUNCA é lido (ator que não é agente, id de sistema), que o
 * nome mandado pelo chamador não chega à linha, e que o envio não cai quando a
 * leitura falha.
 */
describe('#3649 · nome do agente gravado na linha (porte do original)', () => {
  const AGENTE = '77777777-7777-4777-8777-777777777777';
  const RUN = '88888888-8888-4888-8888-888888888888';
  const boundary = { organization_id: ORG, contact_id: CONTACT, conversation_id: CONV, service_revision: 1, demanda_id: null, demanda_revision: null };
  const comoAgente = (actor: HandlerCtx['actor']): HandlerCtx => ({ organization_id: ORG, actor, requestId: 'req-3649', serviceBoundary: boundary });
  const metadataDa = (linhas: Row[]) => linhas[0]?.metadata as Record<string, unknown> | undefined;
  const saiuPeloCanal = () =>
    (fetch as unknown as { mock: { calls: Array<[unknown]> } }).mock.calls.some(([url]) => String(url).includes('/api/sendText'));
  const forjado = { ...input, metadata: { ai_actor_name: 'Forjado' } } as SendMessageInput;

  it('(a) motor do turno: lê o agente do `id`, com a organização no filtro, e grava o nome sem espaços', async () => {
    wahaConfigured();
    const leituras: Row[] = [];
    const { supabase, mensagensInseridas } = makeSupabase(null, undefined, {}, { nomes: { [AGENTE]: ' Bia da Locação ' }, leituras });
    await sendMessageHandler(supabase, comoAgente({ type: 'ai_agent', id: AGENTE, role: 'agent' }), input);
    expect(metadataDa(mensagensInseridas)?.ai_actor_name).toBe('Bia da Locação');
    expect(leituras).toEqual([{ cols: 'name', organization_id: ORG, id: AGENTE }]);
  });

  it('(b) runtime nativo: o RUN no `id` e o agente em `agent_id` — vale o `agent_id`', async () => {
    wahaConfigured();
    const leituras: Row[] = [];
    const { supabase, mensagensInseridas } = makeSupabase(null, undefined, {}, { nomes: { [AGENTE]: ' Bia da Locação ' }, leituras });
    await sendMessageHandler(supabase, comoAgente({ type: 'ai_agent', id: RUN, agent_id: AGENTE, role: 'ai_operator' }), input);
    expect(metadataDa(mensagensInseridas)).toMatchObject({ ai_actor_id: RUN, ai_actor_name: 'Bia da Locação' });
    expect(leituras.map((l) => l.id)).toEqual([AGENTE]);
  });

  it.each([
    ['api_token', { type: 'api_token', id: 'tok-1' }],
    ['webhook_source', { type: 'webhook_source', id: 'regra-1' }],
    ['user', { type: 'user', id: USER }],
  ] as const)('(c) %s mandando `ai_actor_name` na metadata: a chave não chega à linha, e nada é lido', async (_tipo, actor) => {
    wahaConfigured();
    const leituras: Row[] = [];
    const { supabase, mensagensInseridas } = makeSupabase(null, undefined, {}, { nomes: { [AGENTE]: 'Bia' }, leituras });
    await sendMessageHandler(supabase, { organization_id: ORG, actor, requestId: 'req-3649-forjado' }, forjado);
    expect(mensagensInseridas).toHaveLength(1);
    expect(metadataDa(mensagensInseridas)).not.toHaveProperty('ai_actor_name');
    expect(leituras).toHaveLength(0);
  });

  it('(c) ai_agent cujo id não é agente desta organização (o run de um token MCP): o nome forjado também não chega', async () => {
    wahaConfigured();
    const leituras: Row[] = [];
    const { supabase, mensagensInseridas } = makeSupabase(null, undefined, {}, { nomes: { [AGENTE]: 'Bia' }, leituras });
    await sendMessageHandler(supabase, comoAgente({ type: 'ai_agent', id: RUN, role: 'agent' }), forjado);
    expect(leituras.map((l) => l.id)).toEqual([RUN]);
    expect(metadataDa(mensagensInseridas)).not.toHaveProperty('ai_actor_name');
  });

  it.each(['agent-engine', 'agent-engine:meet-delivery', 'handoff-orchestrator'])(
    '(d) id de sistema %s: nem se consulta, a chave não existe, e a mensagem sai',
    async (id) => {
      wahaConfigured();
      const leituras: Row[] = [];
      const { supabase, mensagensInseridas } = makeSupabase(null, undefined, {}, { nomes: { [id]: 'Nunca' }, leituras });
      await sendMessageHandler(supabase, comoAgente({ type: 'ai_agent', id, role: 'manager' }), input);
      expect(leituras).toHaveLength(0);
      expect(mensagensInseridas).toHaveLength(1);
      expect(metadataDa(mensagensInseridas)).not.toHaveProperty('ai_actor_name');
      expect(metadataDa(mensagensInseridas)?.ai_actor_id).toBe(id);
    },
  );

  it.each([
    ['lanca', 0],
    ['erro', 1],
  ] as const)('(e) leitura do nome que %s: a mensagem é gravada e sai pelo canal, sem a chave', async (quebrado, avisos) => {
    wahaConfigured();
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    try {
      const { supabase, mensagensInseridas } = makeSupabase(null, undefined, {}, { nomes: { [AGENTE]: 'Bia' }, quebrado });
      await sendMessageHandler(supabase, comoAgente({ type: 'ai_agent', id: AGENTE, role: 'agent' }), input);
      expect(mensagensInseridas).toHaveLength(1);
      expect(metadataDa(mensagensInseridas)).not.toHaveProperty('ai_actor_name');
      expect(saiuPeloCanal()).toBe(true);
      expect(warn.mock.calls.filter(([msg]) => msg === '[messages.send] nome do agente não lido')).toHaveLength(avisos);
    } finally {
      warn.mockRestore();
    }
  });
});
