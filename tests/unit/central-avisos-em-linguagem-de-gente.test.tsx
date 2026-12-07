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
 * "Detalhes técnicos", inteiro e sem passar pelo dicionário.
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
  it("tarefa que falhou: frase no título, e o texto gravado guardado em «Detalhes técnicos»", () => {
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
    expect(guardado?.querySelector("summary")?.textContent).toBe("ES:Detalhes técnicos");
  });

  // O corpo é o que `performHumanHandoff` grava (o formato é conferido com o emissor de
  // verdade em `lib/ai/agent-inbox-copy.test.ts`): "Motivo: <código>. <aviso ao cliente> Resumo…".
  const RESTO = "O cliente JÁ FOI avisado de que uma pessoa vai assumir. Resumo da conversa até aqui:\nFernando Rocha quer rever o plano.";
  const pedido = (motivo: string) =>
    aviso({
      kind: "handoff",
      title: "Handoff humano solicitado — assumir a conversa",
      body: `Motivo: ${motivo}. ${RESTO}`,
      ref_kind: "contact",
    });

  it.each([
    ["o cliente pediu", "requested_human", "O cliente pediu uma pessoa ou escreveu uma das palavras que chamam uma pessoa."],
    ["o assistente decidiu passar", "low_confidence", "O assistente achou melhor passar a conversa para uma pessoa."],
    ["etapa que pede uma pessoa", "critical_stage", "O atendimento chegou a uma etapa que precisa de uma pessoa para ser concluída."],
  ])("pedido de uma pessoa, %s: título que vale para os dois caminhos e motivo em frase", (_nome, codigo, frase) => {
    lista(pedido(codigo));
    render(<AgentInboxList canResolve />);

    expect(screen.getByText("ES:Uma pessoa precisa assumir esta conversa")).toBeVisible();
    expect(screen.queryByText(/Handoff humano/)).toBeNull();
    expect(screen.queryByText(/assistente pediu/i), "o título afirma quem pediu").toBeNull();

    const corpo = screen.getByText(/Fernando Rocha quer rever o plano/);
    expect(corpo).toBeVisible();
    expect(corpo.textContent, "o código do motivo continua à vista").not.toContain(codigo);
    // A frase do motivo é nossa e vai pelo tradutor; o resto é o que foi gravado, cru.
    expect(corpo.textContent).toBe(`ES:${frase} ${RESTO}`);
    // A linha mora dentro da sanfona do assunto (um <details> aberto): o que não pode existir é
    // a sanfona dos detalhes técnicos, que esconderia o resumo.
    expect(screen.queryByText("ES:Detalhes técnicos"), "o resumo da conversa foi escondido").toBeNull();
  });

  it("pedido de uma pessoa com o motivo escrito pela IA: o corpo sai como veio", () => {
    lista(pedido("pergunta sobre contrato"));
    render(<AgentInboxList canResolve />);

    expect(screen.getByText("ES:Uma pessoa precisa assumir esta conversa")).toBeVisible();
    expect(screen.getByText(/Fernando Rocha quer rever o plano/).textContent).toBe(
      `Motivo: pergunta sobre contrato. ${RESTO}`,
    );
  });
});
