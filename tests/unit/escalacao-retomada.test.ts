/**
 * A VOLTA TEM DE DESTRAVAR AS TRÊS TRAVAS, NÃO UMA.
 *
 * O defeito que este arquivo prende: `reactivate-bot` limpava `bot_silenced_until`
 * e respondia `{ reactivated: true }` com o agente ainda morto por
 * `contacts.force_human` (lido por `workers/ai-response-worker.ts`,
 * `isLeadInHandoff` e `before-send.ts`) e por `assignee_kind='user'`.
 *
 * O teste é escrito por EFEITO OBSERVÁVEL — as escritas que saem para o banco —,
 * não por chamada de função interna. Um teste que só verificasse "a função X foi
 * chamada" continuaria verde se alguém trocasse o valor escrito, que é
 * exatamente o formato do defeito original: a operação acontecia, só não fazia o
 * que dizia.
 */
import { describe, expect, it, vi } from "vitest";

import { audit } from "@/lib/audit";
import { fimDoDiaSeguinte } from "@/lib/escalacao/pausa-por-resposta-humana";
import {
  CHAVE_DA_DEVOLUCAO_MANUAL,
  devolverAtendimentoAoAgente,
  type OrigemDaRetomada,
} from "@/lib/escalacao/retomada";
import type { Actor } from "@/lib/api/handlers/types";
import { CHAVE_DA_RETOMADA_DA_IA } from "@/lib/routing/retomada-da-ia";

vi.mock("@/lib/audit", () => ({ audit: vi.fn().mockResolvedValue(undefined) }));

const ORG = "22222222-2222-4222-8222-222222222222";
const CONV = "44444444-4444-4444-8444-444444444444";
const CONTATO = "55555555-5555-4555-8555-555555555555";
const NEGOCIO = "66666666-6666-4666-8666-666666666666";
const ATENDENTE = "11111111-1111-4111-8111-111111111111";
const CHAMADO = "33333333-3333-4333-8333-333333333333";

const USUARIO: Actor = { type: "user", id: ATENDENTE, role: "manager" };

interface Escrita {
  tabela: string;
  valores: Record<string, unknown>;
}

interface Captura {
  updates: Escrita[];
  inserts: Escrita[];
  rpc: Array<{ fn: string; args: Record<string, unknown> }>;
}

interface CenarioBanco {
  /** null = conversa não encontrada / de outra org. */
  conversa: Record<string, unknown> | null;
  /** 0 linhas no UPDATE da conversa = alguém assumiu na corrida. */
  updateDaConversaCasa?: boolean;
  chamados?: Array<Record<string, unknown>>;
  eventosDeChamado?: Array<Record<string, unknown>>;
  notas?: Array<Record<string, unknown>>;
  checkpointAnterior?: Record<string, unknown> | null;
  negocios?: Array<Record<string, unknown>>;
  erroDoEmitEvent?: { message: string } | null;
  /** A linha do contato lida antes de qualquer escrita (marca "sempre atendimento humano"). */
  contato?: Record<string, unknown> | null;
  erroDoContato?: { message: string } | null;
  /**
   * Sinal humano DEPOIS do corte do cron, como está na hora da escrita (cron
   * handoff-devolucao): `fn_conversation_return_to_ai` responde `false`.
   */
  respostaDepoisDoCorte?: boolean;
  /** Erro de banco na devolução por prazo vencido. */
  erroNaDevolucaoPorPrazo?: { message: string };
}

/**
 * Dublê do supabase-js suficiente para o caminho da retomada. Cada terminal
 * responde pela TABELA, não pela ordem das chamadas — assim o teste não quebra
 * quando alguém reordena passos que não têm dependência entre si.
 */
function fazerSupabase(cenario: CenarioBanco, cap: Captura) {
  const from = (tabela: string) => {
    let ehUpdate = false;
    const ous: string[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chain: any = {
      select: () => chain,
      eq: () => chain,
      is: () => chain,
      in: () => chain,
      or: (expr: string) => {
        ous.push(expr);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      update: (valores: Record<string, unknown>) => {
        ehUpdate = true;
        cap.updates.push({ tabela, valores });
        return chain;
      },
      insert: (valores: Record<string, unknown>) => {
        cap.inserts.push({ tabela, valores });
        return Promise.resolve({ data: null, error: null });
      },
      maybeSingle: () => {
        if (ehUpdate) {
          // O relógio do cron não vai mais em UPDATE nenhum (migration 0461):
          // um `or(last_outbound_at...)` aqui é a escrita antiga voltando.
          if (ous.some((v) => v.startsWith("last_outbound_at."))) throw new Error("relógio no UPDATE do app");
          const casa = cenario.updateDaConversaCasa ?? true;
          return Promise.resolve({ data: casa ? { id: CONV } : null, error: null });
        }
        if (tabela === "conversations") {
          return Promise.resolve({ data: cenario.conversa, error: null });
        }
        if (tabela === "contacts") {
          return Promise.resolve({ data: cenario.contato ?? { ai_opt_out: false }, error: cenario.erroDoContato ?? null });
        }
        if (tabela === "lead_checkpoints") {
          return Promise.resolve({ data: cenario.checkpointAnterior ?? null, error: null });
        }
        if (tabela === "crm_pipelines") {
          return Promise.resolve({ data: { id: "pipe-1" }, error: null });
        }
        return Promise.resolve({ data: null, error: null });
      },
      then: (res: (v: unknown) => unknown) => {
        const listas: Record<string, unknown[]> = {
          agent_cases: cenario.chamados ?? [],
          agent_case_events: cenario.eventosDeChamado ?? [],
          conversation_notes: cenario.notas ?? [],
          crm_leads: cenario.negocios ?? [],
        };
        return Promise.resolve({ data: listas[tabela] ?? [], error: null }).then(res);
      },
    };
    return chain;
  };

  return {
    from,
    rpc: (fn: string, args: Record<string, unknown>) => {
      cap.rpc.push({ fn, args });
      if (fn === "emit_event") {
        return Promise.resolve({ data: null, error: cenario.erroDoEmitEvent ?? null });
      }
      if (fn === "fn_conversation_return_to_ai") {
        if (cenario.erroNaDevolucaoPorPrazo) {
          return Promise.resolve({ data: null, error: cenario.erroNaDevolucaoPorPrazo });
        }
        return Promise.resolve({ data: cenario.respostaDepoisDoCorte !== true, error: null });
      }
      return Promise.resolve({ data: [{ id: CONV }], error: null });
    },
  };
}

function conversaPassadaAHumano(over: Record<string, unknown> = {}) {
  return {
    id: CONV,
    contact_id: CONTATO,
    status: "claimed",
    assigned_to_user_id: ATENDENTE,
    assignee_kind: "user",
    bot_silenced_until: "infinity",
    ...over,
  };
}

const NEGOCIO_ABERTO = {
  id: NEGOCIO,
  organization_id: ORG,
  pipeline_id: "pipe-1",
  status: "open",
  last_activity_at: "2026-08-01T10:00:00Z",
  created_at: "2026-07-30T10:00:00Z",
};

const DECISAO_HUMANA = {
  case_id: CHAMADO,
  human_action: "resolved",
  body: "Aprovei 15% de desconto, prazo de entrega segue 5 dias.",
  created_at: "2026-08-04T12:00:00Z",
};

function cenarioComAtendimentoHumano(over: Partial<CenarioBanco> = {}): CenarioBanco {
  return {
    conversa: conversaPassadaAHumano(),
    chamados: [
      {
        id: CHAMADO,
        title: "Desconto acima da alçada",
        status: "resolved",
        opened_at: "2026-08-04T11:00:00Z",
        closed_at: "2026-08-04T12:00:00Z",
      },
    ],
    eventosDeChamado: [DECISAO_HUMANA],
    notas: [],
    negocios: [NEGOCIO_ABERTO],
    ...over,
  };
}

function novaCaptura(): Captura {
  return { updates: [], inserts: [], rpc: [] };
}

async function retomar(
  cenario: CenarioBanco,
  cap: Captura,
  actor: Actor = USUARIO,
  origem?: OrigemDaRetomada,
) {
  return devolverAtendimentoAoAgente(
    {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      supabase: fazerSupabase(cenario, cap) as any,
      organizationId: ORG,
      actor,
      requestId: "req-1",
    },
    { conversationId: CONV, origem },
  );
}

describe("devolver o atendimento ao agente", () => {
  it("limpa force_human do contato — a trava que ninguém soltava", async () => {
    const cap = novaCaptura();
    const res = await retomar(cenarioComAtendimentoHumano(), cap);

    expect(res.ok).toBe(true);
    const noContato = cap.updates.filter((u) => u.tabela === "contacts");
    expect(
      noContato,
      "sem esta escrita o agente continua morto nos três guards (worker nativo, harness e before-send)",
    ).toContainEqual({ tabela: "contacts", valores: { force_human: false } });
    // Retomada manual = re-autoriza o contato (gate opt-in 'allowlist', 0203):
    // sem isto, "devolver ao automático" apagaria as travas de handoff e a IA
    // seguiria muda porque ai_authorized_at continuaria nulo/expirado.
    expect(noContato).toContainEqual(
      expect.objectContaining({
        tabela: "contacts",
        valores: expect.objectContaining({ ai_authorized_reason: "retomada_manual" }),
      }),
    );
  });

  it("devolve o comando da conversa: silêncio some, marca de passagem some, dono vira a IA", async () => {
    const cap = novaCaptura();
    await retomar(cenarioComAtendimentoHumano(), cap);

    const naConversa = cap.updates.find((u) => u.tabela === "conversations");
    expect(naConversa?.valores).toMatchObject({
      bot_silenced_until: null,
      last_handoff_at: null,
      last_handoff_reason: null,
      assignee_kind: "ai",
      status: "ai_handling",
    });
  });

  it("'Devolver ao automático' religa NA HORA, mesmo com a pausa até o fim do dia seguinte em vigor", async () => {
    // Equipe falou às 17:11 de 03/11 com o modo ligado: pausa até 05/11 00:00 local.
    // Às 19:47 a IA está calada; o botão é o único caminho para ela voltar antes.
    const ate = fimDoDiaSeguinte(new Date("2026-11-03T20:11:00Z"), "America/Sao_Paulo").toISOString();
    expect(ate).toBe("2026-11-05T03:00:00.000Z");
    const cap = novaCaptura();
    const r = await retomar(
      cenarioComAtendimentoHumano({
        conversa: conversaPassadaAHumano({ assigned_to_user_id: null, assignee_kind: "ai", status: "open", bot_silenced_until: ate }),
      }),
      cap,
    );
    expect(r.ok).toBe(true);
    expect(cap.updates.find((u) => u.tabela === "conversations")?.valores).toMatchObject({ bot_silenced_until: null });
    expect(cap.updates).toContainEqual({ tabela: "contacts", valores: { force_human: false } });
  });

  it("solta o dono humano pela regra que já existe, em vez de escrever a coluna na mão", async () => {
    const cap = novaCaptura();
    await retomar(cenarioComAtendimentoHumano(), cap);

    expect(cap.rpc.filter((r) => r.fn === "fn_conversation_assign")).toEqual([
      {
        fn: "fn_conversation_assign",
        args: {
          p_organization_id: ORG,
          p_conversation_id: CONV,
          p_to_user_id: null,
          p_reason: "release",
          p_expected_assignee: null,
          p_enforce_expected: false,
        },
      },
    ]);
    // A coluna do dono NUNCA é escrita direto: quem escreve é a função, que grava
    // o evento de atribuição na mesma transação.
    const naConversa = cap.updates.find((u) => u.tabela === "conversations");
    expect(Object.keys(naConversa?.valores ?? {})).not.toContain("assigned_to_user_id");
  });

  it("conversa sem dono humano não gera release inútil", async () => {
    const cap = novaCaptura();
    await retomar(
      cenarioComAtendimentoHumano({
        conversa: conversaPassadaAHumano({ assigned_to_user_id: null, assignee_kind: null }),
      }),
      cap,
    );
    expect(cap.rpc.filter((r) => r.fn === "fn_conversation_assign")).toEqual([]);
  });

  it("grava o que a pessoa decidiu no checkpoint — é de onde o próximo turno lê", async () => {
    const cap = novaCaptura();
    const res = await retomar(
      cenarioComAtendimentoHumano({
        checkpointAnterior: {
          commitments: ["enviar proposta"],
          objections: ["achou caro"],
          next_action: "reenviar orçamento",
          rolling_summary: "Cliente pediu orçamento de 200 unidades.",
        },
      }),
      cap,
    );

    expect(res.ok).toBe(true);
    const checkpoint = cap.inserts.find((i) => i.tabela === "lead_checkpoints");
    expect(checkpoint, "sem checkpoint o agente volta cego").toBeDefined();

    const resumo = String(checkpoint!.valores.rolling_summary);
    // O acumulado ANTERIOR sobrevive: sobrescrever apagaria o histórico da
    // conversa justamente para contar um pedaço dela.
    expect(resumo).toContain("Cliente pediu orçamento de 200 unidades.");
    // E o que a pessoa decidiu entra com o TEXTO dela, não com um rótulo.
    expect(resumo).toContain("Aprovei 15% de desconto");
    expect(resumo).toContain("Desconto acima da alçada");
    expect(checkpoint!.valores.commitments).toEqual(["enviar proposta"]);
  });

  it("pedido feito ao cliente vira a próxima ação do agente", async () => {
    const cap = novaCaptura();
    await retomar(
      cenarioComAtendimentoHumano({
        eventosDeChamado: [
          { ...DECISAO_HUMANA, human_action: "need_lead_info", body: "Confirmar o CNPJ da empresa." },
        ],
      }),
      cap,
    );
    const checkpoint = cap.inserts.find((i) => i.tabela === "lead_checkpoints");
    expect(checkpoint!.valores.next_action).toBe("Confirmar o CNPJ da empresa.");
  });

  it("sem rastro humano nenhum não inventa checkpoint de retomada", async () => {
    const cap = novaCaptura();
    const res = await retomar(
      cenarioComAtendimentoHumano({ chamados: [], eventosDeChamado: [], notas: [] }),
      cap,
    );
    expect(res.ok).toBe(true);
    expect(cap.inserts.find((i) => i.tabela === "lead_checkpoints")).toBeUndefined();
    if (res.ok) expect(res.continuidade.houveAtendimentoHumano).toBe(false);
  });

  it("a volta aparece na linha do tempo do negócio", async () => {
    const cap = novaCaptura();
    await retomar(cenarioComAtendimentoHumano(), cap);

    const atividade = cap.inserts.find((i) => i.tabela === "crm_lead_activities");
    expect(atividade, "a ida emitia atividade e a volta não emitia nada").toBeDefined();
    expect(atividade!.valores).toMatchObject({
      organization_id: ORG,
      lead_id: NEGOCIO,
      type: "handoff_resolved",
      actor_kind: "user",
      performed_by_user_id: ATENDENTE,
    });
  });

  // Portado do projeto original (DeskcommCRM, PR #1133 de @Gervanno).
  it("devolução automática (prazo vencido): o rastro diz que foi o prazo, não uma pessoa", async () => {
    const cap = novaCaptura();
    const cron: Actor = { type: "webhook_source", id: "cron:handoff-devolucao" };
    const res = await retomar(cenarioComAtendimentoHumano(), cap, cron, { automatica: { minutos: 60 } });
    expect(res.ok).toBe(true);
    expect(cap.updates.filter((u) => u.tabela === "contacts")).toContainEqual(
      expect.objectContaining({
        valores: expect.objectContaining({ ai_authorized_reason: "automacao:devolucao_apos_prazo" }),
      }),
    );
    expect(cap.updates.find((u) => u.tabela === "conversations")?.valores).toMatchObject({
      bot_silenced_until: null,
      assignee_kind: "ai",
    });
    const atividade = cap.inserts.find((i) => i.tabela === "crm_lead_activities");
    expect(JSON.stringify(atividade?.valores)).toContain("automaticamente após 60 min");
  });

  it("devolução MANUAL grava o marco que libera nao_reabre_apos_equipe, sem apagar o resto do metadata", async () => {
    const cap = novaCaptura();
    const antes = Date.now();
    const res = await retomar(
      cenarioComAtendimentoHumano({ conversa: conversaPassadaAHumano({ metadata: { devolucao_ao_rodizio: { devolucoes: 1 } } }) }),
      cap,
    );
    expect(res.ok).toBe(true);
    const meta = cap.updates.find((u) => u.tabela === "conversations")?.valores.metadata as Record<string, unknown>;
    expect(meta.devolucao_ao_rodizio).toEqual({ devolucoes: 1 });
    expect(Date.parse(meta[CHAVE_DA_DEVOLUCAO_MANUAL] as string)).toBeGreaterThanOrEqual(antes);
  });

  it("devolução AUTOMÁTICA (fim do dia seguinte) não grava o marco: os assuntos seguem bloqueados", async () => {
    const cap = novaCaptura();
    const cron: Actor = { type: "webhook_source", id: "cron:handoff-devolucao" };
    const res = await retomar(cenarioComAtendimentoHumano(), cap, cron, { automatica: { minutos: 60 } });
    expect(res.ok).toBe(true);
    const valores = cap.updates.find((u) => u.tabela === "conversations")?.valores;
    expect(valores).toBeDefined();
    const meta = valores!.metadata as Record<string, unknown>;
    expect(meta).not.toHaveProperty(CHAVE_DA_DEVOLUCAO_MANUAL);
    // A marca que segura o rodízio (porte do upstream #5176) sai também na
    // automática — por `automatica`, e não libera assunto nenhum.
    expect(meta[CHAVE_DA_RETOMADA_DA_IA]).toMatchObject({ por: "automatica" });
  });

  it("⭐ a marca `ia_retomada` sai na MESMA escrita que devolve o comando, sem perder o metadata (porte do upstream #5176)", async () => {
    const cap = novaCaptura();
    const res = await retomar(
      cenarioComAtendimentoHumano({ conversa: conversaPassadaAHumano({ metadata: { outra_chave: 1 } }) }),
      cap,
    );
    expect(res.ok).toBe(true);
    const naConversa = cap.updates.find((u) => u.tabela === "conversations");
    expect(naConversa?.valores).toMatchObject({ assignee_kind: "ai", bot_silenced_until: null, last_handoff_at: null });
    const meta = naConversa?.valores.metadata as Record<string, unknown>;
    expect(meta.outra_chave).toBe(1);
    const marca = meta[CHAVE_DA_RETOMADA_DA_IA] as { em: string; por: string };
    expect(marca.por).toBe("pessoa");
    expect(Number.isFinite(Date.parse(marca.em))).toBe(true);
  });

  it("negócio ambíguo não vira atividade no card errado", async () => {
    const cap = novaCaptura();
    // Dois negócios abertos tocados no MESMO instante: adivinhar moveria o card
    // do cliente errado (resolveActiveLeadForContact recusa de propósito).
    const res = await retomar(
      cenarioComAtendimentoHumano({
        negocios: [
          NEGOCIO_ABERTO,
          { ...NEGOCIO_ABERTO, id: "77777777-7777-4777-8777-777777777777" },
        ],
      }),
      cap,
    );
    expect(res.ok).toBe(true);
    expect(cap.inserts.find((i) => i.tabela === "crm_lead_activities")).toBeUndefined();
  });

  it("emite o sinal de retomada do acompanhamento e falha alto se ele não sair", async () => {
    const cap = novaCaptura();
    const res = await retomar(cenarioComAtendimentoHumano(), cap);
    expect(cap.rpc.some((r) => r.fn === "emit_event")).toBe(true);

    const capFalha = novaCaptura();
    const falhou = await retomar(
      cenarioComAtendimentoHumano({ erroDoEmitEvent: { message: "boom" } }),
      capFalha,
    );
    // Único produtor do sinal que retoma um acompanhamento pausado — engolir aqui
    // órfã o agendamento para sempre.
    expect(falhou).toMatchObject({ ok: false, erro: "resume_signal_failed" });
    expect(res.ok).toBe(true);
  });

  it("sinal de retomada que falha DEPOIS da devolução ainda audita (B6)", async () => {
    // A conversa já voltou ao agente quando o emit_event falha: a mutação
    // aconteceu e precisa de linha na trilha, mesmo com a resposta 500.
    vi.mocked(audit).mockClear();
    await retomar(cenarioComAtendimentoHumano({ erroDoEmitEvent: { message: "boom" } }), novaCaptura());
    expect(vi.mocked(audit)).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "ai.reactivated_by_agent",
        metadata: expect.objectContaining({ sinal_de_retomada: "falhou" }),
      }),
    );
  });

  it("conversa de outra organização não é encontrada", async () => {
    const cap = novaCaptura();
    const res = await retomar({ conversa: null }, cap);
    expect(res).toMatchObject({ ok: false, erro: "conversation_not_found" });
    expect(cap.updates).toEqual([]);
  });

  it("alguém assumiu na corrida: reporta conflito em vez de estourar a constraint", async () => {
    const cap = novaCaptura();
    const res = await retomar(
      cenarioComAtendimentoHumano({ updateDaConversaCasa: false }),
      cap,
    );
    expect(res).toMatchObject({ ok: false, erro: "assignment_conflict" });
    // E não chega a mexer no contato: devolver metade seria pior que não devolver.
    expect(cap.updates.filter((u) => u.tabela === "contacts")).toEqual([]);
  });

  /**
   * O CRON DECIDE SOBRE UMA LEITURA ANTIGA (cron `handoff-devolucao`, porte do
   * upstream #5183).
   *
   * Entre a varredura e a escrita o atendente pode assumir a conversa, ou
   * responder sem trocar de dono — e a resposta pela tela só carimba a conversa
   * depois do canal. A troca de dono é recusada antes de qualquer escrita; o
   * corte vai para DENTRO da transação que solta o dono e devolve o comando
   * (`fn_conversation_return_to_ai`, migration 0461, porte do upstream #6077).
   * O que ela confere é provado em
   * `tests/invariants/devolucao-automatica-confere-sinal-humano.test.ts`; aqui,
   * o que a função do app faz com cada resposta dela.
   */
  const CORTE = "2026-08-04T12:00:00.000Z";
  async function retomarPeloCron(cenario: CenarioBanco, cap: Captura, expectedAssignee?: string | null) {
    return devolverAtendimentoAoAgente(
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        supabase: fazerSupabase(cenario, cap) as any,
        organizationId: ORG,
        actor: { type: "webhook_source", id: "cron:handoff-devolucao" } as Actor,
        requestId: "req-1",
      },
      {
        conversationId: CONV,
        origem: { automatica: { minutos: 60 } },
        expectedAssignee:
          expectedAssignee !== undefined
            ? expectedAssignee
            : ((cenario.conversa?.assigned_to_user_id ?? null) as string | null),
        semSinalHumanoDesde: CORTE,
      },
    );
  }

  const semDono = () => conversaPassadaAHumano({ assigned_to_user_id: null, assignee_kind: null });

  it.each([
    ["com dono", undefined, ATENDENTE],
    ["sem dono", semDono(), null],
  ])("cron, conversa %s: uma escrita só, com o dono lido, o corte e a marca", async (_nome, conversa, dono) => {
    const cap = novaCaptura();
    const res = await retomarPeloCron(cenarioComAtendimentoHumano(conversa ? { conversa } : {}), cap);
    expect(res.ok).toBe(true);
    expect(cap.rpc.filter((r) => r.fn.startsWith("fn_conversation_"))).toEqual([
      {
        fn: "fn_conversation_return_to_ai",
        args: {
          p_organization_id: ORG,
          p_conversation_id: CONV,
          p_expected_assignee: dono,
          p_sem_sinal_humano_desde: CORTE,
          p_retomada: { em: expect.any(String), por: "automatica" },
        },
      },
    ]);
    // A segunda escrita na conversa é a janela que a função fecha.
    expect(cap.updates.filter((u) => u.tabela === "conversations")).toEqual([]);
    expect(cap.rpc.some((r) => r.fn === "emit_event")).toBe(true);
  });

  it.each([
    ["com dono", undefined],
    ["sem dono", semDono()],
  ])("cron, conversa %s: sinal humano depois do corte → nada volta à IA, conflito SEM detalhe", async (_nome, conversa) => {
    const cap = novaCaptura();
    const res = await retomarPeloCron(
      cenarioComAtendimentoHumano({ ...(conversa ? { conversa } : {}), respostaDepoisDoCorte: true }),
      cap,
    );
    expect(res).toEqual({ ok: false, erro: "assignment_conflict" });
    expect(cap.updates).toEqual([]);
    expect(cap.rpc.some((r) => r.fn === "emit_event")).toBe(false);
  });

  it("cron: erro de banco na devolução volta COM detalhe e nada mais é escrito", async () => {
    const cap = novaCaptura();
    const res = await retomarPeloCron(
      cenarioComAtendimentoHumano({ erroNaDevolucaoPorPrazo: { message: "deadlock detected" } }),
      cap,
    );
    expect(res).toEqual({ ok: false, erro: "assignment_conflict", detalhe: "deadlock detected" });
    expect(cap.updates).toEqual([]);
  });

  it("cron: alguém assumiu depois da varredura (dono diferente do lido) → recusa antes de qualquer escrita", async () => {
    const cap = novaCaptura();
    // A varredura leu a conversa sem dono; agora ela é do ATENDENTE.
    const res = await retomarPeloCron(cenarioComAtendimentoHumano(), cap, null);
    expect(res).toMatchObject({ ok: false, erro: "assignment_conflict" });
    if (!res.ok) expect(res.detalhe).toBeUndefined();
    expect(cap.updates).toEqual([]);
    expect(cap.rpc).toEqual([]);
  });

  it("é idempotente: repetir com a conversa já no agente segue devolvendo ok", async () => {
    const cap = novaCaptura();
    const res = await retomar(
      cenarioComAtendimentoHumano({
        conversa: conversaPassadaAHumano({
          assigned_to_user_id: null,
          assignee_kind: "ai",
          bot_silenced_until: null,
          status: "ai_handling",
        }),
      }),
      cap,
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.jaEstavaComOAgente).toBe(true);
  });

  it("conversa encerrada não é reaberta pela volta", async () => {
    const cap = novaCaptura();
    await retomar(
      cenarioComAtendimentoHumano({
        conversa: conversaPassadaAHumano({ status: "closed", assigned_to_user_id: null }),
      }),
      cap,
    );
    const naConversa = cap.updates.find((u) => u.tabela === "conversations");
    expect(naConversa?.valores.status).toBe("closed");
  });
});

describe("a marca 'sempre atendimento humano' (contacts.ai_opt_out) segura a devolução", () => {
  it("contato marcado: recusa ANTES de qualquer escrita", async () => {
    const cap = novaCaptura();
    const res = await retomar(cenarioComAtendimentoHumano({ contato: { ai_opt_out: true } }), cap);
    expect(res).toMatchObject({ ok: false, erro: "contato_sempre_humano" });
    expect(cap.updates).toEqual([]);
    expect(cap.inserts).toEqual([]);
    expect(cap.rpc).toEqual([]);
  });

  it("leitura do contato falhando: recusa sem escrever (fail-closed)", async () => {
    const cap = novaCaptura();
    const res = await retomar(cenarioComAtendimentoHumano({ erroDoContato: { message: "boom" } }), cap);
    expect(res).toMatchObject({ ok: false, erro: "contact_state_unreadable" });
    expect(cap.updates).toEqual([]);
    expect(cap.rpc).toEqual([]);
  });
});
