/**
 * O AVISO QUE O MOTOR ESCREVE PARA QUEM PROGRAMA CHEGA AO OLHO EM FRASE DE GENTE.
 *
 * Achado da varredura visual de dezembro: a Central mostrava "Job descartado após
 * esgotar tentativas" e, embaixo, "kind=inbound_turn; attempts=5". Quem lê a Central
 * é o dono do negócio.
 *
 * Par deste arquivo: `central-avisos-mostra-o-aviso-como-veio.test.tsx`. Lá, o que a
 * PESSOA escreveu sai como veio. Aqui, o título que é uma CONSTANTE NOSSA (sem dado
 * de gente) vira frase, vai pelo tradutor, e o texto gravado fica guardado em
 * "Detalhe técnico", inteiro e sem passar pelo dicionário.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { AgentInboxList } from "@/app/app/ai/inbox/_components/AgentInboxList";
import {
  useAgentInbox,
  useResolveAllInboxItems,
  useUpdateInboxItem,
  type AgentInboxItem,
} from "@/hooks/ai/useAgentInbox";

vi.mock("@/hooks/ai/useAgentInbox", () => ({
  AVISOS_POR_PAGINA: 50,
  useAgentInbox: vi.fn(),
  useUpdateInboxItem: vi.fn(),
  useResolveAllInboxItems: vi.fn(),
}));
/** Todo texto que passar pelo tradutor sai marcado. O que não passar, sai cru. */
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => `ES:${texto}` }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useLocaleDeData: () => undefined }));

function aviso(parte: Partial<AgentInboxItem>): AgentInboxItem {
  return {
    id: "aviso-1",
    kind: "job_dead",
    severity: "critical",
    title: "Job descartado após esgotar tentativas",
    body: "kind=inbound_turn; attempts=5\nMotivo: connect ECONNREFUSED 127.0.0.1:6379",
    ref_kind: "job_queue",
    ref_id: "job-1",
    status: "open",
    created_at: new Date().toISOString(),
    destination: { estado: "sem_destino", orientacao: "Confira o motivo deste aviso com quem administra." },
    ...parte,
  } as AgentInboxItem;
}

function lista(item: AgentInboxItem) {
  vi.mocked(useAgentInbox).mockReturnValue({
    data: {
      items: [item],
      open_count: 1,
      groups: [{ kind: item.kind, label: "Assunto", total: 1, severity: item.severity, oldest_at: item.created_at }],
    },
    isLoading: false,
  } as unknown as ReturnType<typeof useAgentInbox>);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useUpdateInboxItem).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useUpdateInboxItem>);
  vi.mocked(useResolveAllInboxItems).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useResolveAllInboxItems>);
});

describe("Central de avisos: o aviso técnico em linguagem de gente", () => {
  it("tarefa que falhou: frase no título, e o texto gravado guardado em «Detalhe técnico»", () => {
    lista(aviso({}));
    render(<AgentInboxList canResolve />);

    expect(screen.getByText("ES:O sistema desistiu de uma tarefa depois de várias tentativas")).toBeVisible();
    expect(screen.queryByText(/Job descartado/), "o título de quem programa continua à vista").toBeNull();

    const gravado = screen.getByText(/attempts=5/);
    expect(gravado.textContent, "o texto gravado foi pelo dicionário").not.toContain("ES:");
    expect(gravado.textContent, "o motivo se perdeu: é ele que resolve").toContain("ECONNREFUSED");
    const guardado = gravado.closest("details");
    expect(guardado, "o texto técnico continua solto na linha").not.toBeNull();
    expect(guardado?.open).toBe(false);
    expect(guardado?.querySelector("summary")?.textContent).toBe("ES:Detalhe técnico");
  });

  it("pedido de uma pessoa: frase no título, e o motivo e o resumo da conversa continuam à vista", () => {
    const corpo = "Motivo: pergunta sobre contrato. Resumo da conversa até aqui:\nFernando Rocha quer rever o plano.";
    lista(
      aviso({
        kind: "handoff",
        title: "Handoff humano solicitado — assumir a conversa",
        body: corpo,
        ref_kind: "contact",
      }),
    );
    render(<AgentInboxList canResolve />);

    expect(screen.getByText("ES:O assistente pediu que uma pessoa assuma esta conversa")).toBeVisible();
    expect(screen.queryByText(/Handoff humano/)).toBeNull();
    const resumo = screen.getByText(/Fernando Rocha quer rever o plano/);
    expect(resumo).toBeVisible();
    // A linha mora dentro da sanfona do assunto (um <details> aberto): o que não pode existir é o
    // "Detalhe técnico", que esconderia o resumo.
    expect(screen.queryByText("ES:Detalhe técnico"), "o resumo da conversa foi escondido").toBeNull();
    expect(resumo.textContent).not.toContain("ES:");
  });
});
