import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { carregaRadarDeRisco } from "@/lib/leads/radar-de-risco";

/**
 * O RADAR LÊ RETORNO, CONVERSA E NOME EM LOTES — E NÃO ESCONDE A FALHA.
 *
 * Medido numa clínica em 01/12/2026, com 499 negócios no radar:
 *
 *  - a rota levava 9 s, dos quais só 0,4 s eram banco;
 *  - de 200 itens com contato, 0 tinham nome, 0 tinham conversa e 0 tinham
 *    retorno agendado; 495 de 499 apareciam como "crítico".
 *
 * As três leituras por contato (`cron_jobs`, `conversations`, `contacts`) iam
 * com TODOS os ids num `.in()` só. O PostgREST devolve a query no header
 * `Content-Location`; com ~450 uuids ele passa dos 16 KB que o Node aceita, o
 * `fetch` morre com `UND_ERR_HEADERS_OVERFLOW` e o postgrest-js repete o GET
 * três vezes (1 s, 2 s, 4 s) antes de devolver o erro. O radar então descartava
 * o erro com `?? []` e seguia sem as três respostas: ninguém "em voo", nenhum
 * link para a conversa, nenhum nome.
 *
 * O banco falso modela a causa: `.in()` grande demais falha como em produção.
 * Um dublê que aceitasse qualquer lista passaria com ou sem o conserto.
 */

vi.mock("@/lib/agenda/protecao-followup", () => ({
  protecaoAgendaSupabase: async () => new Map(),
}));

const ORG = "org-1";
const AGORA = new Date("2026-12-01T12:00:00.000Z");
const HA_MUITO = "2026-10-01T12:00:00.000Z";
const AMANHA = "2026-12-02T12:00:00.000Z";

/** 39 bytes por uuid na URL (36 + `%2C`), teto de 16 KB de header do Node. */
const BYTES_POR_ID = 39;
const TETO_DO_HEADER = 16_000;

type Linha = Record<string, unknown>;

/**
 * Erro de rede como o postgrest-js 2.116 o entrega (`PostgrestBuilder.ts`):
 * `code` vem VAZIO, e o código da causa só aparece em `details`, na linha
 * "Caused by: ... (CODIGO)", seguida da pilha.
 */
function erroDeRede(causa: string, codigo: string, pilha: string) {
  return {
    message: "TypeError: fetch failed",
    details: `TypeError: fetch failed\n\nCaused by: ${causa} (${codigo})\n    at ${pilha}`,
    hint: "",
    code: "",
  };
}

function bancoFalso(tabelas: Record<string, Linha[]>, tabelaQuebrada?: string): SupabaseClient {
  const from = (tabela: string) => {
    let linhas = [...(tabelas[tabela] ?? [])];
    let erro: ReturnType<typeof erroDeRede> | null = null;
    const chain = {
      select: () => chain,
      eq: (col: string, val: unknown) => ((linhas = linhas.filter((l) => l[col] === val)), chain),
      is: (col: string, val: unknown) => ((linhas = linhas.filter((l) => (l[col] ?? null) === val)), chain),
      in: (col: string, vals: unknown[]) => {
        // A tabela "quebrada" falha só na leitura POR CONTATO (a que usa `.in`):
        // em `contacts`, a leitura dos ocultos vem antes e já lançava erro.
        if (tabela === tabelaQuebrada) {
          erro = erroDeRede("Error: read ECONNRESET", "ECONNRESET", "TLSWrap.onStreamRead (node:internal/stream_base_commons:216:20)");
        }
        if (vals.length * BYTES_POR_ID > TETO_DO_HEADER) {
          erro = erroDeRede(
            "HeadersOverflowError: Headers Overflow Error", "UND_ERR_HEADERS_OVERFLOW",
            "Parser.trackHeader (node:internal/deps/undici/undici:1:1)",
          );
        }
        linhas = linhas.filter((l) => vals.includes(l[col]));
        return chain;
      },
      gt: (col: string, val: unknown) =>
        ((linhas = linhas.filter((l) => String(l[col] ?? "") > String(val))), chain),
      not: (col: string, op: string, lista: string | null) => {
        if (op !== "is") throw new Error(`operador não suportado no dublê: ${op}`);
        linhas = linhas.filter((l) => (l[col] ?? null) !== lista);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({ data: linhas[0] ?? null, error: null }),
      then: (res: (v: unknown) => unknown) =>
        Promise.resolve(erro ? { data: null, error: erro } : { data: linhas, error: null }).then(res),
    };
    return chain;
  };
  return { from } as unknown as SupabaseClient;
}

const CONTATOS = 450;
const COM_RETORNO = 10;
const id = (prefixo: string, n: number) => `${prefixo}-${String(n).padStart(4, "0")}`;

/** 450 negócios frios, cada um com seu contato e sua conversa; 10 com retorno agendado. */
function clinicaCheia(tabelaQuebrada?: string): SupabaseClient {
  const n = Array.from({ length: CONTATOS }, (_, i) => i);
  return bancoFalso(
    {
      crm_pipelines: [{ id: "funil-ativo", organization_id: ORG, is_archived: false }],
      crm_leads: n.map((i) => ({
        id: id("lead", i), organization_id: ORG, status: "open", title: `Negócio ${i}`,
        pipeline_id: "funil-ativo", contact_id: id("contato", i), owner_user_id: null, owner_kind: "ai",
        owner_agent_id: "agente-1", stage_id: "etapa-1", last_activity_at: HA_MUITO, created_at: HA_MUITO,
      })),
      ai_agents: [{ id: "agente-1", organization_id: ORG, name: "Assistente" }],
      crm_stages: [{ id: "etapa-1", organization_id: ORG, expected_duration_hours: null }],
      contacts: n.map((i) => ({
        id: id("contato", i), organization_id: ORG, name: `Paciente ${i}`, display_name: null,
      })),
      conversations: n.map((i) => ({
        id: id("conversa", i), organization_id: ORG, contact_id: id("contato", i), assignee_kind: "ai",
      })),
      cron_jobs: n.slice(0, COM_RETORNO).map((i) => ({
        organization_id: ORG, kind: "at", enabled: true, contact_id: id("contato", i), next_run_at: AMANHA,
      })),
    },
    tabelaQuebrada,
  );
}

/**
 * 450 demandas abertas sem próximo passo, para o papel `agent` — o único em que
 * o radar confere a visibilidade de cada demanda, por negócio ou por conversa.
 */
function demandasDoAtendente(comNegocio: boolean): SupabaseClient {
  const n = Array.from({ length: CONTATOS }, (_, i) => i);
  return bancoFalso({
    crm_pipelines: [{ id: "funil-ativo", organization_id: ORG, is_archived: false }],
    crm_leads: comNegocio ? n.map((i) => ({ id: id("lead", i), organization_id: ORG, status: "won" })) : [],
    demandas: n.map((i) => ({
      id: id("demanda", i), organization_id: ORG, lead_id: comNegocio ? id("lead", i) : null,
      contact_id: id("contato", i), aberta_em: HA_MUITO, updated_at: HA_MUITO, origem: "whatsapp",
      fechada_em: null, proximo_passo: null, contacts: { name: `Paciente ${i}`, display_name: null },
    })),
    demanda_conversas: comNegocio
      ? []
      : n.map((i) => ({ organization_id: ORG, demanda_id: id("demanda", i), conversation_id: id("conversa", i) })),
    conversations: comNegocio ? [] : n.map((i) => ({ id: id("conversa", i), organization_id: ORG })),
  });
}

const carrega = (banco: SupabaseClient) =>
  carregaRadarDeRisco(banco, { organizationId: ORG, now: AGORA, limit: 500 });

describe("o radar de risco numa organização com centenas de contatos", () => {
  it("sabe o nome de todos os contatos", async () => {
    const radar = await carrega(clinicaCheia());
    expect(radar.items).toHaveLength(CONTATOS);
    expect(radar.items.filter((l) => l.contact_name === null)).toEqual([]);
  });

  it("leva até a conversa de todos os contatos", async () => {
    const radar = await carrega(clinicaCheia());
    expect(radar.items.filter((l) => l.conversation_id === null)).toEqual([]);
  });

  it("enxerga o retorno que já está agendado, em vez de chamar todo mundo de crítico", async () => {
    const radar = await carrega(clinicaCheia());
    expect(radar.counts).toEqual({ critico: CONTATOS - COM_RETORNO, em_risco: 0, em_voo: COM_RETORNO });
    expect(radar.items.filter((l) => l.in_flight).map((l) => l.next_followup_at)).toEqual(
      Array.from({ length: COM_RETORNO }, () => AMANHA),
    );
  });

  // As mesmas listas grandes aparecem na conferência de visibilidade do
  // atendente. Ali o erro já era lançado: o radar dele virava 500, depois dos
  // mesmos 7 s de repetição.
  it.each([
    ["ligadas a um negócio", true],
    ["sem negócio, ligadas a uma conversa", false],
  ])("mostra ao atendente as demandas %s", async (_nome, comNegocio) => {
    const radar = await carregaRadarDeRisco(demandasDoAtendente(comNegocio), {
      organizationId: ORG, now: AGORA, limit: 500, humanRole: "agent",
    });
    expect(radar.total_sem_proximo_passo).toBe(CONTATOS);
  });

  // Sem a resposta, o radar não tem como saber quem está "em voo": mostrar a
  // lista assim é dar alarme falso. Falhar é o que deixa o defeito aparecer.
  // Vale também para o agente dono (sem o nome, o negócio da IA vira "Sem
  // dono") e para a etapa (sem a janela dela, radar e card discordam).
  it.each(["cron_jobs", "conversations", "contacts", "ai_agents", "crm_stages"])(
    "falha em vez de montar a lista quando a leitura de %s falha",
    async (tabela) => {
      const noLog = vi.spyOn(console, "error").mockImplementation(() => {});
      await expect(carrega(clinicaCheia(tabela))).rejects.toThrow(/radar_/);
      // O erro era invisível: nem o log do app o mostrava. Agora sai com o
      // código, e SEM os ids (a URL do pedido os carrega).
      const linhas = noLog.mock.calls.map((c) => String(c[0])).join("\n");
      noLog.mockRestore();
      expect(linhas).toContain('"codigo":"ECONNRESET"');
      expect(linhas).not.toContain("contato-0000");
      expect(linhas).not.toContain("onStreamRead"); // a pilha fica de fora
    },
  );
});
