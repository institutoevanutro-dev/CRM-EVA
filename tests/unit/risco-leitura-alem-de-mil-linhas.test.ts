import { beforeEach, describe, expect, it, vi } from "vitest";

import { IDS_POR_LOTE } from "@/lib/supabase/em-lotes";

/**
 * O OBSERVADOR DE RISCO NÃO PODE LER POR PEDAÇO.
 *
 * O PostgREST corta toda resposta em 1.000 linhas, sem erro. O observador lia
 * `crm_lead_risk_states` inteira num `.select()` sem página: no dia em que a
 * tabela passou de 1.000 linhas (ela guarda também o estado de negócio já
 * fechado), os negócios que ficaram depois do corte passaram a parecer "sem
 * estado gravado" — e `null -> critico` é travessia que vira `lead_cooled`.
 *
 * Medido em produção (01/12/2026): 1.116 estados, 725 negócios abertos, e 91
 * negócios recebendo `lead_cooled` de 15 em 15 minutos — 41.572 linhas em 7
 * dias, 90% de `crm_lead_activities`. O relatório de Atividades passou a
 * estourar os 8 s do `statement_timeout` até para 1 dia.
 *
 * O dublê abaixo MODELA O CORTE: qualquer leitura devolve no máximo 1.000
 * linhas, e um `.in()` com mais ids que `IDS_POR_LOTE` falha como falha de
 * verdade (`lib/supabase/em-lotes.ts`). Sem modelar isso, o teste passaria no
 * código antigo — que é exatamente como o defeito chegou à produção.
 */

const ORG = "00000000-0000-4000-8000-000000000001";
const AGORA = new Date("2026-12-01T15:00:00Z");
const TETO_DO_POSTGREST = 1000;

const id = (prefixo: string, n: number) => `${prefixo}-${String(n).padStart(5, "0")}`;

type Linha = Record<string, unknown>;
type Filtro = (l: Linha) => boolean;

let tabelas: Record<string, Linha[]> = {};
let falharTabela: string | null = null;
let maiorIn = 0;
let gravados: string[] = [];

/** Só a fatia do query builder que o observador usa; o resto estoura. */
function consulta(tabela: string) {
  const filtros: Filtro[] = [];
  let ordem: string | null = null;
  let limite = TETO_DO_POSTGREST;
  let inEstourou = false;
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
    gt: (c: string, v: string) => (filtros.push((l) => String(l[c]) > v), q),
    in: (c: string, vs: string[]) => {
      maiorIn = Math.max(maiorIn, vs.length);
      if (vs.length > IDS_POR_LOTE) inEstourou = true;
      filtros.push((l) => vs.includes(l[c] as string));
      return q;
    },
    order: (c: string) => ((ordem = c), q),
    limit: (n: number) => ((limite = n), q),
    upsert: async (linha: { lead_id: string }) => {
      gravados.push(linha.lead_id);
      return { error: null };
    },
    then: (resolve: (r: { data: Linha[] | null; error: { message: string } | null }) => void) => {
      if (falharTabela === tabela) return resolve({ data: null, error: { message: "TypeError: fetch failed" } });
      if (inEstourou) return resolve({ data: null, error: { message: "TypeError: fetch failed" } });
      let linhas = (tabelas[tabela] ?? []).filter((l) => filtros.every((f) => f(l)));
      if (ordem) linhas = [...linhas].sort((a, b) => String(a[ordem!]).localeCompare(String(b[ordem!])));
      resolve({ data: linhas.slice(0, Math.min(limite, TETO_DO_POSTGREST)), error: null });
    },
  };
  return q;
}

const admin = { from: (tabela: string) => consulta(tabela) } as never;

vi.mock("@/lib/agenda/protecao-followup", () => ({
  protecaoAgendaSupabase: async () => new Map(),
}));

const emitidas = vi.hoisted(() => ({ atividade: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/leads/activity-emitter", () => ({ emitLeadActivity: emitidas.atividade }));
vi.mock("@/lib/leads/reactivation", () => ({ propoeReativacao: async () => null }));

beforeEach(() => {
  tabelas = {};
  falharTabela = null;
  maiorIn = 0;
  gravados = [];
  emitidas.atividade.mockClear();
});

/** Negócio aberto e parado há 60 dias: `critico` em qualquer janela. */
function negocioParado(n: number): Linha {
  return {
    id: id("lead", n),
    organization_id: ORG,
    status: "open",
    stage_id: "estagio",
    contact_id: id("contato", n),
    last_activity_at: "2026-10-01T12:00:00Z",
    created_at: "2026-09-01T12:00:00Z",
  };
}

describe("observador de risco: leitura além de 1.000 linhas", () => {
  it("⛔ estado gravado depois do corte NÃO vira `lead_cooled` de novo", async () => {
    const { observaTravessias } = await import("@/lib/leads/risk-worker");
    tabelas.crm_leads = Array.from({ length: 300 }, (_, i) => negocioParado(i));
    // 900 estados de negócio FECHADO vêm antes na tabela — é o que empurra os
    // abertos para depois do corte, como em produção.
    tabelas.crm_lead_risk_states = [
      ...Array.from({ length: 900 }, (_, i) => ({ lead_id: id("fechado", i), organization_id: ORG, bucket: "critico" })),
      ...Array.from({ length: 300 }, (_, i) => ({ lead_id: id("lead", i), organization_id: ORG, bucket: "critico" })),
    ];

    const r = await observaTravessias(admin, ORG, AGORA);

    expect(r.avaliados).toBe(300);
    expect(r.travessias).toBe(0);
    expect(emitidas.atividade).not.toHaveBeenCalled();
    expect(gravados).toEqual([]);
  });

  it("⛔ avalia TODOS os negócios abertos, não os 1.000 primeiros", async () => {
    const { calculaBucketsAtuais } = await import("@/lib/leads/risk-seed");
    tabelas.crm_leads = Array.from({ length: 1100 }, (_, i) => negocioParado(i));

    const estados = await calculaBucketsAtuais(admin, ORG, AGORA);

    expect(estados).toHaveLength(1100);
    expect(new Set(estados.map((e) => e.leadId)).size).toBe(1100);
  });

  it("⛔ retorno agendado é lido em lotes, e quem tem retorno fica `em_voo`", async () => {
    const { calculaBucketsAtuais } = await import("@/lib/leads/risk-seed");
    tabelas.crm_leads = Array.from({ length: 700 }, (_, i) => negocioParado(i));
    // O ÚLTIMO contato da lista: com um `.in()` de 700 ids a leitura falhava
    // inteira e ninguém ficava `em_voo`.
    tabelas.cron_jobs = [
      { id: "job-1", organization_id: ORG, kind: "at", enabled: true, next_run_at: "2026-12-02T12:00:00Z", contact_id: id("contato", 699) },
    ];

    const estados = await calculaBucketsAtuais(admin, ORG, AGORA);

    expect(maiorIn).toBeLessThanOrEqual(IDS_POR_LOTE);
    expect(estados.find((e) => e.leadId === id("lead", 699))?.bucket).toBe("em_voo");
    expect(estados.find((e) => e.leadId === id("lead", 0))?.bucket).toBe("critico");
  });

  it("⛔ sem saber quem tem retorno agendado, NÃO classifica (falha alto)", async () => {
    const { calculaBucketsAtuais } = await import("@/lib/leads/risk-seed");
    tabelas.crm_leads = Array.from({ length: 3 }, (_, i) => negocioParado(i));
    falharTabela = "cron_jobs";

    await expect(calculaBucketsAtuais(admin, ORG, AGORA)).rejects.toThrow(/retorno agendado/);
  });

  // A etapa dá 10 dias de prazo; o negócio está quieto há 5. Pela janela da
  // etapa ele está em dia. Pela janela GLOBAL (24 h / 72 h) ele é `critico`.
  const negocioDentroDoPrazoDaEtapa = (): Linha => ({
    ...negocioParado(0),
    last_activity_at: "2026-11-26T15:00:00Z",
  });
  const etapaDeDezDias = { id: "estagio", organization_id: ORG, expected_duration_hours: 240 };

  it("CONTROLE: com a janela da etapa lida, o negócio dentro do prazo está em dia", async () => {
    const { calculaBucketsAtuais } = await import("@/lib/leads/risk-seed");
    tabelas.crm_leads = [negocioDentroDoPrazoDaEtapa()];
    tabelas.crm_stages = [etapaDeDezDias];

    const estados = await calculaBucketsAtuais(admin, ORG, AGORA);

    expect(estados[0]?.bucket).toBe("em_dia");
  });

  it("⛔ sem a janela das etapas, NÃO classifica pela janela global (falha alto)", async () => {
    const { calculaBucketsAtuais } = await import("@/lib/leads/risk-seed");
    tabelas.crm_leads = [negocioDentroDoPrazoDaEtapa()];
    tabelas.crm_stages = [etapaDeDezDias];
    // Falha passageira da leitura: o erro era descartado, o negócio caía na
    // janela global, virava `critico` ("esfriou") e, na passada seguinte, com a
    // leitura de volta, `em_dia` ("voltou a ter movimento") — as duas falsas.
    falharTabela = "crm_stages";

    await expect(calculaBucketsAtuais(admin, ORG, AGORA)).rejects.toThrow(/janela das etapas/);
  });
});
