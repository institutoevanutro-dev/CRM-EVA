/**
 * Funil rápido, a COLUNA e o menu do card (porte do #4801 do original). Mede:
 *
 * 1. Colunas de ganho e perda desenham 50 cards e um "Ver mais"; as abertas,
 *    100 (#5628 do original). O contador segue o total.
 * 2. O card do dossiê aberto (`?lead=`) aparece mesmo além do corte, e continua
 *    na tela quando o dossiê fecha.
 * 3. Mudar `isDraggingOver` da coluna não redesenha nenhum card; um pulso
 *    redesenha só o card dele; o relógio de minuto redesenha os cards e o tempo
 *    na etapa anda sem mudança no negócio.
 * 4. Os diálogos do menu do card não existem fechados e montam ao abrir pelo menu.
 *    (O fork não tem "Levar para outro funil": são dois diálogos, não três.)
 * 5. O ponto da etapa (na coluna e no "Mover para" do card) sai no tom de agora
 *    quando o banco ainda guarda o tom vivo de antes.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Stage } from "@/lib/kanban/types";
import type { Lead } from "@/lib/types/leads";

const h = vi.hoisted(() => ({
  renders: new Map<string, number>(),
  horas: new Map<string, number | null>(),
  arrastandoPorCima: [] as Array<(v: boolean) => void>,
  montados: { perda: 0, editar: 0 },
  // A mesma função a cada desenho, como a do Droppable de verdade.
  refDoArraste: vi.fn(),
}));

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@hello-pangea/dnd", async () => {
  const React = await import("react");
  return {
    DragDropContext: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    // O Droppable de verdade chama a função filha de novo quando
    // `isDraggingOver` muda — sem redesenhar a coluna. O dublê faz o mesmo: o
    // estado mora nele.
    Droppable: ({ children }: { children: (p: object, s: object) => ReactNode }) => {
      const [over, setOver] = React.useState(false);
      h.arrastandoPorCima.push(setOver);
      return (
        <>
          {children(
            { innerRef: h.refDoArraste, droppableProps: {}, placeholder: null },
            { isDraggingOver: over },
          )}
        </>
      );
    },
  };
});
vi.mock("@/components/kanban/KanbanCard", () => ({
  KanbanCard: ({ lead, card }: { lead: { id: string }; card: { hoursInStage: number | null } }) => {
    h.renders.set(lead.id, (h.renders.get(lead.id) ?? 0) + 1);
    h.horas.set(lead.id, card.hoursInStage);
    return <div data-testid="card" data-id={lead.id} />;
  },
}));
vi.mock("@/lib/api/client", () => ({ apiClient: { post: vi.fn(), get: vi.fn(), patch: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/auth/AuthProvider", () => ({ usePermission: () => true }));
vi.mock("@/hooks/kanban/useUpdateLead", () => ({
  useWinLead: () => ({ mutate: vi.fn(), isPending: false }),
  useEditLead: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/kanban/useBulkAction", () => ({
  useBulkAction: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/inbox/useAssignableMembers", () => ({
  useAssignableMembers: () => ({ data: [] }),
}));
vi.mock("@/hooks/kanban/useAssignableAgents", () => ({
  useAssignableAgents: () => ({ data: [] }),
}));
vi.mock("@/components/kanban/LoseLeadDialog", () => ({
  LoseLeadDialog: () => {
    h.montados.perda += 1;
    return <div data-testid="dialogo-perda" />;
  },
}));
vi.mock("@/components/kanban/EditLeadDialog", () => ({
  EditLeadDialog: () => {
    h.montados.editar += 1;
    return <div data-testid="dialogo-editar" />;
  },
}));

import { KanbanCardActions } from "@/components/kanban/KanbanCardActions";
import { StageColumn } from "@/components/kanban/StageColumn";

function etapa(over: Partial<Stage>): Stage {
  return {
    id: "s-perdido",
    pipeline_id: "p-1",
    name: "Perdido",
    position: 9,
    color: null,
    is_won: false,
    is_lost: false,
    ...over,
  } as unknown as Stage;
}

function negocios(n: number, stageId: string): Lead[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `l-${String(i).padStart(4, "0")}`,
    title: `Negócio ${i}`,
    stage_id: stageId,
    position_in_stage: (i + 1) * 1000,
    value_cents: null,
    currency: null,
    tags: [],
  })) as unknown as Lead[];
}

function coluna(stage: Stage, leads: Lead[], extra: Partial<Parameters<typeof StageColumn>[0]> = {}) {
  return <StageColumn stage={stage} leads={leads} pipelineId="p-1" {...extra} />;
}

beforeEach(() => {
  h.renders.clear();
  h.arrastandoPorCima.length = 0;
  h.montados = { perda: 0, editar: 0 };
  h.refDoArraste.mockClear();
});
afterEach(cleanup);

describe("ganho e perda de 50 em 50", () => {
  it("coluna de perda com 120 negócios desenha 50, conta 120 e mostra mais 50 por clique", async () => {
    const user = userEvent.setup();
    render(coluna(etapa({ is_lost: true }), negocios(120, "s-perdido")));

    expect(screen.getAllByTestId("card")).toHaveLength(50);
    expect(screen.getByText("120")).toBeTruthy(); // o contador da coluna é o total
    const botao = screen.getByTestId("mostrar-mais-da-coluna");
    expect(botao.textContent).toBe("Ver mais 50");

    await user.click(botao);
    expect(screen.getAllByTestId("card")).toHaveLength(100);
    expect(screen.getByTestId("mostrar-mais-da-coluna").textContent).toBe("Ver mais 20");

    await user.click(screen.getByTestId("mostrar-mais-da-coluna"));
    expect(screen.getAllByTestId("card")).toHaveLength(120);
    expect(screen.queryByTestId("mostrar-mais-da-coluna")).toBeNull();
    // O botão sumiu: o foco vai para o primeiro card que entrou, e não para o <body>.
    expect(document.activeElement).toBe(screen.getAllByTestId("card")[100]);
  });

  it("redesenhar a coluna não desliga e religa a ref do arraste", () => {
    render(coluna(etapa({ is_lost: true }), negocios(3, "s-perdido")));
    expect(h.refDoArraste).toHaveBeenCalledTimes(1);
    h.refDoArraste.mockClear();
    // O arraste passando por cima redesenha o corpo da coluna.
    act(() => h.arrastandoPorCima[0]!(true));
    expect(h.refDoArraste).not.toHaveBeenCalled();
  });

  it("selecionar a etapa marca a coluna inteira, não só os mostrados", async () => {
    const user = userEvent.setup();
    const onSelectMany = vi.fn();
    render(coluna(etapa({ is_lost: true }), negocios(120, "s-perdido"), { onSelectMany }));
    await user.click(screen.getByRole("checkbox", { name: "Selecionar todos em Perdido" }));
    expect(onSelectMany).toHaveBeenCalledTimes(1);
    expect(onSelectMany.mock.calls[0]![0]).toHaveLength(120);
    expect(onSelectMany.mock.calls[0]![1]).toBe(true);
  });

  it("coluna de ganho também corta", () => {
    render(coluna(etapa({ id: "s-ganho", name: "Ganho", is_won: true }), negocios(80, "s-ganho")));
    expect(screen.getAllByTestId("card")).toHaveLength(50);
  });

  it("coluna aberta com até 100 negócios desenha todos, sem botão", () => {
    render(coluna(etapa({ id: "s-aberta", name: "Negociação" }), negocios(100, "s-aberta")));
    expect(screen.getAllByTestId("card")).toHaveLength(100);
    expect(screen.queryByTestId("mostrar-mais-da-coluna")).toBeNull();
  });

  it("coluna aberta com 250 desenha 100, conta 250 e mostra mais 100 por clique (#5628 do original)", async () => {
    const user = userEvent.setup();
    const onSelectMany = vi.fn();
    render(
      coluna(etapa({ id: "s-aberta", name: "Negociação" }), negocios(250, "s-aberta"), {
        onSelectMany,
      }),
    );
    expect(screen.getAllByTestId("card")).toHaveLength(100);
    expect(screen.getByText("250")).toBeTruthy();
    expect(screen.getByTestId("mostrar-mais-da-coluna").textContent).toBe("Ver mais 100");

    await user.click(screen.getByTestId("mostrar-mais-da-coluna"));
    expect(screen.getAllByTestId("card")).toHaveLength(200);
    expect(screen.getByTestId("mostrar-mais-da-coluna").textContent).toBe("Ver mais 50");

    await user.click(screen.getByRole("checkbox", { name: "Selecionar todos em Negociação" }));
    expect(onSelectMany.mock.calls[0]![0]).toHaveLength(250); // a etapa inteira
  });

  it("coluna aberta: o card solto logo abaixo do 100º aparece, e o limite não volta", () => {
    const stage = etapa({ id: "s-aberta", name: "Negociação" });
    const leads = negocios(250, "s-aberta");
    const { rerender } = render(coluna(stage, leads, { soltoId: "l-0100" }));
    expect(screen.getAllByTestId("card")).toHaveLength(101);
    expect(screen.getAllByTestId("card").at(-1)?.getAttribute("data-id")).toBe("l-0100");
    rerender(coluna(stage, leads, { soltoId: null }));
    expect(screen.getAllByTestId("card")).toHaveLength(101);
  });

  it("o negócio do dossiê aberto aparece além do corte e continua na tela quando o dossiê fecha", () => {
    const stage = etapa({ is_lost: true });
    const leads = negocios(120, "s-perdido");
    const { rerender } = render(coluna(stage, leads, { abertoId: "l-0079" }));
    expect(screen.getAllByTestId("card")).toHaveLength(80);
    expect(screen.getAllByTestId("card").at(-1)?.getAttribute("data-id")).toBe("l-0079");

    rerender(coluna(stage, leads, { abertoId: null }));
    const cards = screen.getAllByTestId("card");
    expect(cards).toHaveLength(80); // não volta a 50 de baixo do cursor
    expect(cards.at(-1)?.getAttribute("data-id")).toBe("l-0079");
  });
});

describe("arrastar por cima da coluna não redesenha os cards", () => {
  it("mudar isDraggingOver não renderiza nenhum card de novo", () => {
    render(coluna(etapa({ is_lost: true }), negocios(120, "s-perdido")));
    const antes = [...h.renders.values()].reduce((a, b) => a + b, 0);
    expect(antes).toBe(50);

    act(() => h.arrastandoPorCima.at(-1)!(true));
    act(() => h.arrastandoPorCima.at(-1)!(false));
    act(() => h.arrastandoPorCima.at(-1)!(true));

    const depois = [...h.renders.values()].reduce((a, b) => a + b, 0);
    expect(depois).toBe(antes); // antes desta mudança: +50 por mudança
  });

  it("um pulso redesenha só o card dele (controle: a medida enxerga um redesenho)", () => {
    const stage = etapa({ id: "s-aberta", name: "Negociação" });
    const leads = negocios(30, "s-aberta");
    const { rerender } = render(coluna(stage, leads, { pulses: new Map() }));
    h.renders.clear();
    rerender(coluna(stage, leads, { pulses: new Map([["l-0003", 1]]) }));
    expect([...h.renders.entries()]).toEqual([["l-0003", 1]]);
  });
});

describe("o tempo na etapa anda com o relógio, sem mudança no negócio", () => {
  afterEach(() => vi.useRealTimers());

  it("depois de uma hora de tiques, o card mede uma hora a mais", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(new Date("2026-11-16T12:00:00Z"));
    const stage = etapa({ id: "s-aberta", name: "Negociação" });
    const leads = negocios(3, "s-aberta").map((l) => ({
      ...l,
      stage_changed_at: "2026-11-16T10:00:00Z",
    })) as Lead[];

    render(coluna(stage, leads));
    expect(h.horas.get("l-0000")).toBe(2);
    h.renders.clear();

    // Os mesmos objetos de negócio: só o relógio anda.
    act(() => vi.advanceTimersByTime(60 * 60_000));

    expect(h.horas.get("l-0000")).toBe(3);
    expect(h.renders.get("l-0000")).toBeGreaterThan(0);
  });
});

describe("diálogos do menu do card", () => {
  const LEAD = {
    id: "l-1",
    title: "Proposta",
    stage_id: "s-1",
    owner_user_id: null,
    owner_agent_id: null,
  } as unknown as Lead;

  function renderAcoes() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <div className="group">
          <KanbanCardActions lead={LEAD} pipelineId="p-1" />
        </div>
      </QueryClientProvider>,
    );
  }

  it("fechados, os dois diálogos não montam", () => {
    renderAcoes();
    expect(h.montados).toEqual({ perda: 0, editar: 0 });
  });

  it("abrir pelo menu monta só o diálogo escolhido", async () => {
    const user = userEvent.setup();
    renderAcoes();
    await user.click(screen.getByRole("button", { name: "Ações do lead" }));
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    expect(await screen.findByTestId("dialogo-editar")).toBeTruthy();
    expect(h.montados.perda).toBe(0);

    await user.click(screen.getByRole("button", { name: "Ações do lead" }));
    await user.click(await screen.findByRole("menuitem", { name: "Marcar como perdido" }));
    expect(await screen.findByTestId("dialogo-perda")).toBeTruthy();
  });
});

describe("o ponto da etapa segue o tom de agora", () => {
  it("coluna com o tom vivo gravado antes: o ponto sai no tom fechado (o atributo segue dizendo o gravado)", () => {
    const { container } = render(
      coluna(etapa({ id: "s-entrada", name: "Entrada", color: "#378ADD" }), []),
    );
    const col = container.querySelector<HTMLElement>('[data-etapa-do-quadro="s-entrada"]')!;
    expect(col.getAttribute("data-cor-da-etapa")).toBe("#378ADD");
    const ponto = col.querySelector<HTMLElement>("span.h-2.w-2.rounded-full")!;
    expect(ponto.style.backgroundColor).toBe("rgb(76, 128, 156)");
  });

  it('"Mover para" com o tom vivo gravado antes: o ponto da etapa sai no tom fechado', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const lead = { id: "l-1", title: "Proposta", stage_id: "s-1" } as unknown as Lead;
    render(
      <QueryClientProvider client={client}>
        <KanbanCardActions
          lead={lead}
          pipelineId="p-1"
          stages={[
            etapa({ id: "s-1", name: "Entrada", color: "#378ADD" }),
            etapa({ id: "s-2", name: "Conversa", color: "#7F77DD" }),
          ]}
        />
      </QueryClientProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Ações do lead" }));
    await user.click(await screen.findByRole("menuitem", { name: "Mover para" }));
    const item = await screen.findByRole("menuitem", { name: "Conversa" });
    const ponto = item.querySelector<HTMLElement>("span.rounded-full")!;
    expect(ponto.style.backgroundColor).toBe("rgb(120, 88, 133)");
  });
});
