import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O CRON DE DEVOLUÇÃO NÃO TEM REGRA PRÓPRIA: lê quem venceu e chama a MESMA
 * função do botão. E só deixa rastro de rodada quando fez alguma coisa.
 *
 * Além do original, prova as travas desta instalação: o agente que declarou
 * OUTROS números (`ai_agent_channel_sessions`) não conta como "quem atenda", e
 * o contato "sempre atendimento humano" nunca é devolvido.
 *
 * Portado e adaptado do projeto original (DeskcommCRM, PR #1133 de @Gervanno).
 */

const ORG = "22222222-2222-4222-8222-222222222222";
const SESSAO = "33333333-3333-4333-8333-333333333333";
const OUTRA_SESSAO = "66666666-6666-4666-8666-666666666666";
const AGENTE = "77777777-7777-4777-8777-777777777777";
const VENCIDA = "44444444-4444-4444-8444-444444444444";

const min = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

const devolver = vi.fn();
const despachar = vi.fn();
const auditar = vi.fn();
let acessosAoBanco = 0;
/** As chamadas encadeadas na leitura de `messages`, para provar filtro e teto. */
let consultasDeMensagens: Array<Array<[string, unknown[]]>> = [];
let banco: Record<string, unknown[]>;
/** Linhas inseridas, por tabela (o aviso na Central). */
let inseridos: Array<[string, Record<string, unknown>]> = [];

vi.mock("@/lib/env", () => ({ env: { INTERNAL_CRON_SECRET: "segredo-do-cron", INTERNAL_SECRET: "" } }));
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => auditar(...a) }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));
vi.mock("@/lib/escalacao/retomada", () => ({
  devolverAtendimentoAoAgente: (...a: unknown[]) => devolver(...a),
}));
vi.mock("@/lib/channels/pos-entrada", () => ({
  pedirDespachoDoAgente: (...a: unknown[]) => despachar(...a),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      acessosAoBanco++;
      const registro: Array<[string, unknown[]]> = [];
      if (tabela === "messages") consultasDeMensagens.push(registro);
      const anota =
        (nome: string) =>
        (...args: unknown[]) => {
          registro.push([nome, args]);
          return chain;
        };
      const resolver = () => Promise.resolve({ data: banco[tabela] ?? [], error: null });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const chain: any = {
        select: () => chain,
        not: () => chain,
        in: () => chain,
        is: () => chain,
        eq: () => chain,
        or: () => chain,
        gt: anota("gt"),
        neq: () => chain,
        order: () => chain,
        limit: anota("limit"),
        insert: (linha: Record<string, unknown>) => {
          inseridos.push([tabela, linha]);
          return Promise.resolve({ error: null });
        },
        maybeSingle: () =>
          Promise.resolve({ data: (banco[tabela] ?? [])[0] ?? null, error: null }),
        then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => resolver().then(res, rej),
      };
      return chain;
    },
  }),
}));

import { GET } from "@/app/api/v1/cron/handoff-devolucao/route";

function chamar(segredo = "segredo-do-cron"): Promise<Response> {
  return GET(
    new NextRequest("http://local/api/v1/cron/handoff-devolucao", {
      headers: segredo ? { authorization: `Bearer ${segredo}` } : {},
    }),
  );
}

function conversa(minutosParada: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: VENCIDA,
    organization_id: ORG,
    channel_session_id: SESSAO,
    status: "pending",
    assignee_kind: "user",
    assigned_to_user_id: null,
    assigned_at: null,
    bot_silenced_until: "infinity",
    last_handoff_at: min(minutosParada),
    last_outbound_at: null,
    status_changed_at: min(minutosParada),
    contacts: { is_blocked: false, ai_opt_out: false },
    ...extra,
  };
}

beforeEach(() => {
  devolver.mockReset();
  despachar.mockReset();
  despachar.mockResolvedValue(true);
  auditar.mockReset();
  acessosAoBanco = 0;
  consultasDeMensagens = [];
  inseridos = [];
  devolver.mockResolvedValue({ ok: true, conversationId: VENCIDA, jaEstavaComOAgente: false });
  banco = {
    organizations: [{ id: ORG, settings: { routing: { handoff_return_after_minutes: 60 } } }],
    conversations: [conversa(90)],
    ai_agents: [
      { id: AGENTE, organization_id: ORG, versao: { channel_session_id: SESSAO, status: "published" } },
    ],
    ai_routers: [],
    ai_agent_channel_sessions: [],
    messages: [{ id: "88888888-8888-4888-8888-888888888888", type: "text", body: "Qual o horário de amanhã?" }],
  };
});

describe("cron handoff-devolucao", () => {
  it("sem o segredo: 403 e nenhum acesso ao banco", async () => {
    const res = await chamar("errado");
    expect(res.status).toBe(403);
    expect(acessosAoBanco).toBe(0);
  });

  it("vencida, número com agente: devolve pela função do botão, com a origem automática, e audita a rodada", async () => {
    const res = await chamar();
    expect(res.status).toBe(200);
    expect(devolver).toHaveBeenCalledTimes(1);
    expect(devolver.mock.calls[0]?.[1]).toEqual({
      conversationId: VENCIDA,
      origem: { automatica: { minutos: 60 } },
      expectedAssignee: null,
      semSinalHumanoDesde: expect.any(String),
    });
    expect(auditar).toHaveBeenCalledTimes(1);
    expect(auditar.mock.calls[0]?.[0]).toMatchObject({ action: "conversation.handoff_auto_return_run" });
  });

  /**
   * A CONVERSA MUDA DE DONO ENTRE A VARREDURA E A ESCRITA (porte do upstream #5183).
   *
   * O cron decide sobre a leitura da varredura; um atendente que assume a
   * conversa segundos depois tem de ganhar. Quem confere é
   * `devolverAtendimentoAoAgente`, sob o lock da linha, e só confere o que o
   * cron mandar: o dublê abaixo cumpre o contrato da função (precondição de
   * dono → `assignment_conflict` sem detalhe), e o que se prova aqui é que o
   * cron a manda, com o dono que leu e o corte do prazo.
   *
   * ─── SABOTAGEM ────────────────────────────────────────────────────────────
   *   - tirar `expectedAssignee` da chamada: o dublê devolve, `devolvidas` vira 1
   *     e a rodada audita.
   */
  it("atendente assumiu depois da varredura: a conversa NÃO volta à IA, e a rodada não é falha", async () => {
    const LIDO = "99999999-9999-4999-8999-999999999999";
    const QUEM_ASSUMIU = "88888888-8888-4888-8888-aaaaaaaaaaaa";
    banco.conversations = [conversa(61, { assigned_to_user_id: LIDO })];
    devolver.mockImplementation(async (_deps: unknown, input: { expectedAssignee?: string | null }) =>
      input.expectedAssignee !== undefined && input.expectedAssignee !== QUEM_ASSUMIU
        ? { ok: false, erro: "assignment_conflict" }
        : { ok: true, conversationId: VENCIDA, jaEstavaComOAgente: false },
    );

    const antes = Date.now();
    const corpo = (await (await chamar()).json()) as { data: Record<string, number> };

    expect(devolver).toHaveBeenCalledTimes(1);
    const input = devolver.mock.calls[0]?.[1] as { expectedAssignee?: unknown; semSinalHumanoDesde?: string };
    expect(input.expectedAssignee).toBe(LIDO);
    // O corte é "agora − prazo": sinal humano depois dele desfaz a devolução.
    const corte = new Date(input.semSinalHumanoDesde ?? "").getTime();
    expect(Math.abs(corte - (antes - 60 * 60_000))).toBeLessThan(5_000);
    expect(corpo.data).toMatchObject({ devolvidas: 0, falhas: 0 });
    expect(auditar).not.toHaveBeenCalled();
  });

  it("modo 'fim do dia seguinte': a fala da EQUIPE segura, não last_outbound_at (lembrete, campanha, eco nosso não seguram)", async () => {
    banco.organizations = [
      {
        id: ORG,
        timezone: "America/Sao_Paulo",
        settings: { routing: { handoff_return_after_minutes: 60 }, atendimento: { ia_volta_apos_equipe: "fim_do_dia_seguinte" } },
      },
    ];
    // Saída 80 min atrás, DEPOIS do handoff (90 min atrás).
    banco.conversations = [conversa(90, { last_outbound_at: min(80) })];

    // A saída foi um lembrete: nenhuma fala da equipe → regra dos 60 min, devolve.
    banco.messages = [];
    await chamar();
    expect(devolver).toHaveBeenCalledTimes(1);

    // O eco do envio da IA gravado como celular também não segura.
    devolver.mockClear();
    banco.messages = [{ sent_at: min(80), created_at: min(80), metadata: { eco_de_envio_nosso: true } }];
    await chamar();
    expect(devolver).toHaveBeenCalledTimes(1);

    // A equipe falou pelo celular: segura até o fim do dia seguinte.
    devolver.mockClear();
    banco.messages = [{ sent_at: min(80), created_at: min(80), metadata: { fromMe: true } }];
    await chamar();
    expect(devolver).not.toHaveBeenCalled();
    const filtros = consultasDeMensagens.at(-1)!;
    expect(filtros).toEqual(expect.arrayContaining([["limit", [10]]]));
  });

  it("dentro do prazo: nada é devolvido e a rodada não audita", async () => {
    banco.conversations = [conversa(30)];
    await chamar();
    expect(devolver).not.toHaveBeenCalled();
    expect(auditar).not.toHaveBeenCalled();
  });

  it("organização sem prazo ligado (o padrão): nem lê conversas", async () => {
    banco.organizations = [{ id: ORG, settings: { routing: { mode: "manual" } } }];
    await chamar();
    expect(devolver).not.toHaveBeenCalled();
    // Uma leitura de `organizations` por passada; nenhuma de conversas.
    expect(acessosAoBanco).toBe(2);
  });

  it("o agente declarou atender só em OUTRO número: aqui não há quem atenda, não devolve", async () => {
    banco.ai_agent_channel_sessions = [{ agent_id: AGENTE, channel_session_id: OUTRA_SESSAO }];
    await chamar();
    expect(devolver).not.toHaveBeenCalled();
  });

  it("roteador ativo no número com membro publicado que atende ali: devolve", async () => {
    banco.ai_agents = [
      { id: AGENTE, organization_id: ORG, versao: { channel_session_id: OUTRA_SESSAO, status: "published" } },
    ];
    banco.ai_routers = [
      { organization_id: ORG, channel_session_id: SESSAO, fallback_agent_id: null, membros: [{ agent_id: AGENTE }] },
    ];
    await chamar();
    expect(devolver).toHaveBeenCalledTimes(1);
  });

  it("contato 'sempre atendimento humano' ou que pediu para parar: nunca devolve", async () => {
    banco.conversations = [conversa(500, { contacts: { is_blocked: false, ai_opt_out: true } })];
    await chamar();
    banco.conversations = [conversa(500, { contacts: { is_blocked: true, ai_opt_out: false } })];
    await chamar();
    expect(devolver).not.toHaveBeenCalled();
  });

  it("corrida benigna (alguém assumiu, sem detalhe) não é falha; erro de banco com o mesmo código é", async () => {
    devolver.mockResolvedValueOnce({ ok: false, erro: "assignment_conflict" });
    const r1 = (await (await chamar()).json()) as { data: { falhas: number } };
    expect(r1.data.falhas).toBe(0);
    expect(auditar).not.toHaveBeenCalled();

    devolver.mockResolvedValueOnce({ ok: false, erro: "assignment_conflict", detalhe: "permission denied" });
    const r2 = (await (await chamar()).json()) as { data: { falhas: number } };
    expect(r2.data.falhas).toBe(1);
    expect(auditar).toHaveBeenCalledTimes(1);
  });

  describe("primeira passada — o cliente escreveu durante a pausa e ninguém respondeu", () => {
    const CONTATO = "55555555-5555-4555-8555-555555555555";
    const comPendente = (minutosDaEntrada: number) =>
      conversa(90, { contact_id: CONTATO, last_outbound_at: min(100), last_inbound_at: min(minutosDaEntrada) });

    it("devolve pelo prazo E pede o despacho da mensagem pendente", async () => {
      banco.conversations = [comPendente(30)];
      const corpo = (await (await chamar()).json()) as { data: { devolvidas: number; despachadas: number } };
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(despachar).toHaveBeenCalledTimes(1);
      expect(despachar.mock.calls[0]?.[1]).toMatchObject({
        organizationId: ORG,
        conversationId: VENCIDA,
        contactId: CONTATO,
        channelSessionId: SESSAO,
        messageId: "88888888-8888-4888-8888-888888888888",
      });
      expect(corpo.data).toMatchObject({ devolvidas: 1, despachadas: 1 });
    });

    it("sem mensagem depois da última saída: devolve e não pede despacho", async () => {
      banco.conversations = [conversa(90, { contact_id: CONTATO, last_outbound_at: min(100), last_inbound_at: min(110) })];
      await chamar();
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(despachar).not.toHaveBeenCalled();
    });

    it("só despedida: devolve e não pede despacho", async () => {
      banco.conversations = [comPendente(30)];
      banco.messages = [{ id: "m1", type: "text", body: "obrigada!" }];
      await chamar();
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(despachar).not.toHaveBeenCalled();
    });

    it("mensagem mais velha que o teto (4 h padrão): devolve e não pede despacho", async () => {
      banco.conversations = [conversa(400, { contact_id: CONTATO, last_outbound_at: min(500), last_inbound_at: min(300) })];
      await chamar();
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(despachar).not.toHaveBeenCalled();
    });

    it("devolução recusada: não pede despacho", async () => {
      banco.conversations = [comPendente(30)];
      devolver.mockResolvedValueOnce({ ok: false, erro: "contato_sempre_humano" });
      await chamar();
      expect(despachar).not.toHaveBeenCalled();
    });

    it("despacho falhou: conta como falha", async () => {
      banco.conversations = [comPendente(30)];
      despachar.mockResolvedValueOnce(false);
      const corpo = (await (await chamar()).json()) as { data: { despachadas: number; falhas: number } };
      expect(corpo.data).toMatchObject({ despachadas: 0, falhas: 1 });
    });
  });

  describe("segunda passada — cliente sem resposta durante a pausa", () => {
    const CONTATO = "55555555-5555-4555-8555-555555555555";
    function pausada(minutosSemResposta: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
      return {
        ...conversa(400),
        contact_id: CONTATO,
        status: "open",
        assignee_kind: "ai",
        bot_silenced_until: new Date(Date.now() + 300 * 60_000).toISOString(),
        last_handoff_reason: "Atendimento manual pelo canal (resposta fora do CRM)",
        last_outbound_at: min(400),
        last_inbound_at: min(minutosSemResposta),
        awaiting_since: min(minutosSemResposta),
        contacts: { is_blocked: false, ai_opt_out: false, force_human: false },
        ...extra,
      };
    }

    beforeEach(() => {
      banco.organizations = [{ id: ORG, settings: { atendimento: { pausa_cliente_sem_resposta_min: 15 } } }];
    });

    it("passou dos N minutos: devolve pela função do botão E pede a resposta da mensagem pendente", async () => {
      banco.conversations = [pausada(20)];
      const antes = Date.now();
      const res = await chamar();
      expect(res.status).toBe(200);
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(devolver.mock.calls[0]?.[1]).toEqual({
        conversationId: VENCIDA,
        origem: { automatica: { minutos: 15 } },
        expectedAssignee: null,
        semSinalHumanoDesde: expect.any(String),
      });
      // Aqui o corte é o instante da varredura: quem respondeu depois dela ganha
      // (porte do upstream #5183, estendido a esta passada, que só o fork tem).
      const corte = Date.parse((devolver.mock.calls[0]?.[1] as { semSinalHumanoDesde: string }).semSinalHumanoDesde);
      expect(corte).toBeGreaterThanOrEqual(antes);
      expect(corte).toBeLessThanOrEqual(Date.now());
      expect(despachar).toHaveBeenCalledTimes(1);
      expect(despachar.mock.calls[0]?.[1]).toMatchObject({
        organizationId: ORG,
        conversationId: VENCIDA,
        contactId: CONTATO,
        channelSessionId: SESSAO,
        messageId: "88888888-8888-4888-8888-888888888888",
      });
      const corpo = (await res.json()) as { data: { cliente_sem_resposta_na_pausa: { retomadas: number } } };
      expect(corpo.data.cliente_sem_resposta_na_pausa.retomadas).toBe(1);
      expect(auditar).toHaveBeenCalledTimes(1);
      expect(auditar.mock.calls[0]?.[0]).toMatchObject({ action: "conversation.handoff_auto_return_run" });
    });

    it("modo 'fim do dia seguinte' ligado: NÃO devolve nem despacha; abre um aviso na Central, uma vez só", async () => {
      banco.organizations = [
        {
          id: ORG,
          timezone: "America/Sao_Paulo",
          settings: { atendimento: { pausa_cliente_sem_resposta_min: 15, ia_volta_apos_equipe: "fim_do_dia_seguinte" } },
        },
      ];
      banco.conversations = [pausada(20)];
      const corpo = (await (await chamar()).json()) as {
        data: { cliente_sem_resposta_na_pausa: { retomadas: number; avisos: number } };
      };
      expect(devolver).not.toHaveBeenCalled();
      expect(despachar).not.toHaveBeenCalled();
      expect(corpo.data.cliente_sem_resposta_na_pausa).toMatchObject({ retomadas: 0, avisos: 1 });
      expect(inseridos).toHaveLength(1);
      expect(inseridos[0]![0]).toBe("agent_inbox_items");
      expect(inseridos[0]![1]).toMatchObject({
        organization_id: ORG,
        kind: "other",
        ref_kind: "conversation",
        ref_id: VENCIDA,
        title: "Cliente escreveu e ninguém da equipe respondeu",
      });
      expect(String(inseridos[0]![1].body)).toMatch(/só volta sozinha em \d{2}\/\d{2} às \d{2}:\d{2}\./);
      expect(auditar).toHaveBeenCalledTimes(1);

      // Já existe aviso desta conversa depois da última saída: não abre outro.
      banco.agent_inbox_items = [{ id: "aviso-1" }];
      inseridos = [];
      auditar.mockReset();
      await chamar();
      expect(inseridos).toEqual([]);
      expect(devolver).not.toHaveBeenCalled();
      expect(auditar).not.toHaveBeenCalled();
    });

    it("modo ligado SEM pausa_cliente_sem_resposta_min: o aviso da Central sai mesmo assim (15 min), sem retomar (m4)", async () => {
      banco.organizations = [
        { id: ORG, timezone: "America/Sao_Paulo", settings: { atendimento: { ia_volta_apos_equipe: "fim_do_dia_seguinte" } } },
      ];
      banco.conversations = [pausada(20)];
      const corpo = (await (await chamar()).json()) as {
        data: { cliente_sem_resposta_na_pausa: { retomadas: number; avisos: number } };
      };
      expect(devolver).not.toHaveBeenCalled();
      expect(corpo.data.cliente_sem_resposta_na_pausa).toMatchObject({ retomadas: 0, avisos: 1 });
      expect(inseridos[0]?.[1]).toMatchObject({ kind: "other", title: "Cliente escreveu e ninguém da equipe respondeu" });
      // Antes dos 15 min, nada.
      inseridos = [];
      banco.conversations = [pausada(10)];
      await chamar();
      expect(inseridos).toEqual([]);
    });

    it("a pausa venceu antes dos N minutos: no fim dela devolve e pede a resposta da pendente", async () => {
      banco.organizations = [{ id: ORG, settings: { atendimento: { pausa_cliente_sem_resposta_min: 120 } } }];
      banco.conversations = [pausada(105, { last_outbound_at: min(121), bot_silenced_until: min(1) })];
      const corpo = (await (await chamar()).json()) as { data: { cliente_sem_resposta_na_pausa: { retomadas: number } } };
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(devolver.mock.calls[0]?.[1]).toMatchObject({ conversationId: VENCIDA, origem: { automatica: { minutos: 120 } } });
      expect(despachar).toHaveBeenCalledTimes(1);
      expect(despachar.mock.calls[0]?.[1]).toMatchObject({ conversationId: VENCIDA, messageId: "88888888-8888-4888-8888-888888888888" });
      expect(corpo.data.cliente_sem_resposta_na_pausa.retomadas).toBe(1);
    });

    it("dentro dos N minutos: nada acontece e a rodada não audita", async () => {
      banco.conversations = [pausada(10)];
      await chamar();
      expect(devolver).not.toHaveBeenCalled();
      expect(despachar).not.toHaveBeenCalled();
      expect(auditar).not.toHaveBeenCalled();
    });

    it("lê só as mensagens depois da última saída, no máximo 10", async () => {
      const c = pausada(20);
      banco.conversations = [c];
      await chamar();
      expect(consultasDeMensagens).toHaveLength(1);
      expect(consultasDeMensagens[0]).toContainEqual(["gt", ["created_at", c.last_outbound_at]]);
      expect(consultasDeMensagens[0]).toContainEqual(["limit", [10]]);
    });

    it("'qual o horário?' antes do 'obrigada': retoma e despacha a mais nova", async () => {
      banco.conversations = [pausada(20)];
      banco.messages = [
        { id: "nova", type: "text", body: "obrigada" },
        { id: "velha", type: "text", body: "qual o horário?" },
      ];
      await chamar();
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(despachar.mock.calls[0]?.[1]).toMatchObject({ messageId: "nova" });
    });

    it("leitura vazia: falha, segue na pausa e nada é despachado", async () => {
      banco.conversations = [pausada(20)];
      banco.messages = [];
      const corpo = (await (await chamar()).json()) as {
        data: { cliente_sem_resposta_na_pausa: { retomadas: number; falhas: number } };
      };
      expect(corpo.data.cliente_sem_resposta_na_pausa).toMatchObject({ retomadas: 0, falhas: 1 });
      expect(devolver).not.toHaveBeenCalled();
      expect(despachar).not.toHaveBeenCalled();
    });

    it("a última mensagem é só despedida: fica na pausa, não despacha e a rodada não audita", async () => {
      banco.conversations = [pausada(20)];
      for (const lista of [
        [{ id: "m1", type: "text", body: "obrigada! 🙏" }],
        [
          { id: "m2", type: "sticker", body: null },
          { id: "m1", type: "text", body: "obrigada" },
        ],
      ]) {
        banco.messages = lista;
        const corpo = (await (await chamar()).json()) as {
          data: { cliente_sem_resposta_na_pausa: { retomadas: number; despedidas: number } };
        };
        expect(corpo.data.cliente_sem_resposta_na_pausa).toMatchObject({ retomadas: 0, despedidas: 1 });
      }
      expect(devolver).not.toHaveBeenCalled();
      expect(despachar).not.toHaveBeenCalled();
      expect(auditar).not.toHaveBeenCalled();
    });

    it("áudio pendente retoma (pode dizer qualquer coisa)", async () => {
      banco.conversations = [pausada(20)];
      banco.messages = [{ id: "m3", type: "audio", body: null }];
      await chamar();
      expect(devolver).toHaveBeenCalledTimes(1);
      expect(despachar.mock.calls[0]?.[1]).toMatchObject({ messageId: "m3" });
    });

    it("mensagem de 5 h atrás (teto padrão 4 h): não retoma", async () => {
      banco.conversations = [pausada(300)];
      await chamar();
      expect(devolver).not.toHaveBeenCalled();
      expect(auditar).not.toHaveBeenCalled();
    });

    it("o teto vem da organização: com 6 h, a de 5 h retoma", async () => {
      banco.organizations = [
        {
          id: ORG,
          settings: { atendimento: { pausa_cliente_sem_resposta_min: 15, pausa_cliente_sem_resposta_max_horas: 6 } },
        },
      ];
      banco.conversations = [pausada(300)];
      await chamar();
      expect(devolver).toHaveBeenCalledTimes(1);
    });

    it("a devolução foi recusada: não pede despacho nenhum", async () => {
      banco.conversations = [pausada(20)];
      devolver.mockResolvedValueOnce({ ok: false, erro: "contato_sempre_humano" });
      await chamar();
      expect(despachar).not.toHaveBeenCalled();
      expect(auditar).not.toHaveBeenCalled();
    });

    it("devolveu mas o despacho falhou: conta como falha e audita a rodada", async () => {
      banco.conversations = [pausada(20)];
      despachar.mockResolvedValueOnce(false);
      const corpo = (await (await chamar()).json()) as {
        data: { cliente_sem_resposta_na_pausa: { retomadas: number; falhas: number } };
      };
      expect(corpo.data.cliente_sem_resposta_na_pausa).toMatchObject({ retomadas: 0, falhas: 1 });
      expect(auditar).toHaveBeenCalledTimes(1);
    });
  });
});
