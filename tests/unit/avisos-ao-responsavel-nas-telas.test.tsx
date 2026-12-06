/**
 * Avisos ao responsável nas telas (spec 2026-12-05): Atendimentos diz quem
 * ficou com o caso e se a pessoa foi avisada; Tarefas diz de onde a tarefa veio.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { anexarEntregas } from "@/lib/avisos-ao-responsavel/na-lista";
import { listarChamados } from "@/lib/escalacao/chamados";
import type { Tarefa } from "@/lib/tarefas/tipos";

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useLocaleDeData: () => undefined, useTagDeIdioma: () => "pt-BR" }));
vi.mock("@/app/app/ai/cases/_components/CaseDetail", () => ({ CaseDetail: () => null }));
vi.mock("@/lib/users/nome-do-atendente", () => ({
  nomesDosAtendentes: vi.fn(async () => new Map([["erick", "Erick Fictício"]])),
}));

const { CaseList } = await import("@/app/app/ai/cases/_components/CaseList");
const { ListaDeTarefas } = await import("@/app/app/tasks/_components/ListaDeTarefas");

const ORG = "aaaaaaaa-0000-4000-8000-00000000000a";
const LINHA = {
  id: "case-1",
  title: "Pedido de receita",
  summary: "s",
  blocker: "b",
  status: "awaiting_human",
  kind: "clinico",
  opened_at: "2026-12-05T10:00:00.000Z",
  conversation_id: "conv-1",
  responsavel_user_id: "erick",
  conversations: { contacts: { name: "Vagner Fictício", phone_number: "+5527990009901" } },
};
// 14h02 no fuso de quem roda o teste: o rótulo usa a hora local de quem vê a tela.
const ENVIADO = new Date(2026, 11, 5, 14, 2).toISOString();

function banco(entregas: Array<Record<string, unknown>>) {
  const consultas: Array<{ tabela: string; select: string; filtros: Array<[string, string, unknown]> }> = [];
  const cliente = {
    from: (tabela: string) => ({
      select: (colunas: string, opts?: { head?: boolean }) => {
        const registro = { tabela, select: colunas, filtros: [] as Array<[string, string, unknown]> };
        consultas.push(registro);
        const cadeia: Record<string, unknown> = {};
        for (const m of ["eq", "in", "order", "limit"]) {
          cadeia[m] = (c: string, v: unknown) => (registro.filtros.push([m, c, v]), cadeia);
        }
        const resposta = () =>
          opts?.head
            ? { data: null, error: null, count: 1 }
            : { data: tabela === "agent_cases" ? [LINHA] : entregas, error: null };
        cadeia.then = (r: (v: unknown) => unknown) => r(resposta());
        return cadeia;
      },
    }),
  } as unknown as SupabaseClient;
  return { cliente, consultas };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Atendimentos: quem ficou com o caso e se foi avisado", () => {
  it("a consulta traz o responsável, e a entrega é lida só desta organização", async () => {
    const b = banco([{ origem_id: "case-1", status: "enviado", enviado_em: ENVIADO, erro: null }]);
    const { chamados } = await listarChamados(b.cliente, ORG, { estado: "abertos" });
    expect(b.consultas[0]!.select).toContain("responsavel_user_id");
    expect(chamados[0]!.responsavel_user_id).toBe("erick");

    const [caso] = await anexarEntregas(b.cliente, ORG, chamados);
    const leitura = b.consultas.find((c) => c.tabela === "avisos_ao_responsavel")!;
    expect(leitura.filtros).toEqual(
      expect.arrayContaining([
        ["eq", "organization_id", ORG],
        ["eq", "origem", "caso"],
        ["in", "origem_id", ["case-1"]],
      ]),
    );
    expect(caso).toMatchObject({ responsavel_nome: "Erick Fictício", entrega: { status: "enviado" } });
  });

  it.each([
    [{ status: "enviado", enviado_em: ENVIADO, erro: null }, "Responsável: Erick Fictício · avisado às 14h02"],
    [{ status: "sem_whatsapp", enviado_em: null, erro: null }, "Responsável: Erick Fictício · não avisado: sem WhatsApp"],
    [{ status: "pendente", enviado_em: null, erro: null }, "Responsável: Erick Fictício · aviso na fila do WhatsApp"],
    [{ status: "falhou", enviado_em: null, erro: "envio_falhou" }, "Responsável: Erick Fictício · não avisado: o WhatsApp falhou"],
  ])("a linha do caso diz o estado real do aviso (%o)", async (entrega, esperado) => {
    const b = banco([{ origem_id: "case-1", ...entrega }]);
    const { chamados, abertos } = await listarChamados(b.cliente, ORG, { estado: "abertos" });
    const corpo = { cases: await anexarEntregas(b.cliente, ORG, chamados), open_count: abertos };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ data: corpo }), { status: 200, headers: { "content-type": "application/json" } })),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CaseList />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("responsavel-do-caso")).toBeInTheDocument());
    expect(screen.getByTestId("responsavel-do-caso").textContent).toBe(esperado);
  });
});

describe("Tarefas: de onde a tarefa veio", () => {
  function tarefa(resto: Partial<Tarefa>): Tarefa {
    return {
      id: "t-1",
      organization_id: ORG,
      title: "Pedido de receita",
      description: null,
      due_date: null,
      priority: "high",
      status: "pending",
      lead_id: null,
      contact_id: null,
      assigned_to: "erick",
      created_by: null,
      created_at: "2026-12-05T12:00:00Z",
      updated_at: "2026-12-05T12:00:00Z",
      ...resto,
    };
  }
  const base = {
    podeEditar: true,
    aoEditar: vi.fn(),
    aoAlternarConcluida: vi.fn(),
    aoApagar: vi.fn(),
    nomeDoResponsavel: () => null,
    mostrarNegocio: false,
    papel: "agent",
  };
  const tarefasComOrigem = () => [
    tarefa({ id: "t-caso", case_id: "case-1" }),
    tarefa({ id: "t-handoff", aviso_id: "i1", avisos_ao_responsavel: [{ origem: "handoff", conversation_id: "conv-9" }] }),
    tarefa({ id: "t-comum", title: "Ligar para o fornecedor" }),
  ];

  it("a do caso abre o atendimento; a do pedido de atendente abre a conversa; a comum não tem link", () => {
    render(<ListaDeTarefas {...base} tarefas={tarefasComOrigem()} />);
    // A lista agrupa por prazo: a ordem das linhas não é contrato deste teste.
    const links = screen.getAllByTestId("origem-da-tarefa");
    expect(links.map((l) => `${l.textContent} → ${l.getAttribute("href")}`).sort()).toEqual([
      "Abrir atendimento → /app/ai/cases?caso=case-1",
      "Abrir conversa → /app/inbox/conv-9",
    ]);
  });

  it("quem só lê (viewer) vê as tarefas, mas sem link para tela que não abre", () => {
    render(<ListaDeTarefas {...base} papel="viewer" tarefas={tarefasComOrigem()} />);
    expect(screen.getAllByTestId("linha-da-tarefa")).toHaveLength(3);
    expect(screen.queryByTestId("origem-da-tarefa")).not.toBeInTheDocument();
  });
});
