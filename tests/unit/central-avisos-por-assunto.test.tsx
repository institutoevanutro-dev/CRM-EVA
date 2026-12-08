/**
 * A CENTRAL MOSTRA UM ASSUNTO POR LINHA.
 *
 * Medido numa clínica em 06/12/2026: 421 avisos abertos numa lista corrida de
 * 50 por página (6.825 px), e nos 200 mais recentes só 18 títulos diferentes —
 * um deles 44 vezes seguidas, cada um com o seu "Marcar resolvido".
 *
 * O que este arquivo prende:
 * - a lista de um assunto só é buscada quando a pessoa o abre (a tela fechada
 *   custa a leitura que o sino já faz, e nenhuma outra);
 * - lista curta não esconde nada: até `ABRE_SOZINHA_ATE` abertos, tudo vem aberto
 *   e inteiro; e enquanto os abertos cabem na leitura do sino, nenhum assunto
 *   custa leitura própria;
 * - o lote manda o TIPO e a data do aviso mais novo que a tela mostrava, e não a
 *   lista da tela — o que chegou depois dessa data fica aberto;
 * - a linha não troca de lugar debaixo de quem está lendo;
 * - os dois números da tela (clínica × para você) vêm com a conta escrita.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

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
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useLocaleDeData: () => undefined }));

interface Assunto {
  kind: string;
  label: string;
  total: number;
  severity: "info" | "warn" | "critical";
  oldest_at: string;
  newest_at: string;
}
const assunto = (
  kind: string,
  label: string,
  total: number,
  severity: Assunto["severity"] = "warn",
  newest_at = "2026-12-06T10:00:00.000001+00:00",
): Assunto => ({ kind, label, total, severity, oldest_at: "2026-11-27T08:00:00Z", newest_at });
const aviso = (
  kind: string,
  n: number,
  status: "open" | "resolved" = "open",
  severity: Assunto["severity"] = "warn",
): AgentInboxItem => ({
  id: `${kind}-${n}`,
  kind,
  severity,
  title: `Aviso ${kind} ${n}`,
  body: null,
  ref_kind: null,
  ref_id: null,
  status,
  created_at: new Date().toISOString(),
  destination: { estado: "disponivel", href: `/app/inbox/${kind}-${n}`, rotulo: "Abrir conversa" },
});

const resolverTodos = vi.fn();

/**
 * A rota de mentira: sem `kind`, os assuntos e os avisos mais novos (até o
 * `limit`, como o sino lê); com `kind`, os avisos dele. Em cada assunto só o
 * primeiro aviso tem a gravidade do assunto: os outros são "atenção".
 * Consulta desligada (4º argumento `false`) não devolve dado, como a de verdade.
 */
function central(abertos: number, meus: number | null, assuntos: Assunto[]) {
  const doAssunto = (a: Assunto) =>
    Array.from({ length: a.total }, (_, i) => aviso(a.kind, i, "open", i === 0 ? a.severity : "warn"));
  vi.mocked(useAgentInbox).mockImplementation(((status: string, limite = 50, kind?: string, ligada = true) => {
    if (!ligada) return { data: undefined, isLoading: false };
    if (status === "resolved") {
      const items = Array.from({ length: limite }, (_, i) => aviso("handoff", i, "resolved"));
      return { data: { items, open_count: abertos, my_open_count: null, groups: null }, isLoading: false };
    }
    if (kind) {
      const a = assuntos.find((x) => x.kind === kind);
      const items = a ? doAssunto(a).slice(0, limite) : [];
      return { data: { items, open_count: null, my_open_count: null, groups: null }, isLoading: false };
    }
    return {
      data: { items: assuntos.flatMap(doAssunto).slice(0, limite), open_count: abertos, my_open_count: meus, groups: assuntos },
      isLoading: false,
    };
  }) as unknown as typeof useAgentInbox);
}

const CLINICA = [
  assunto("job_dead", "Uma tarefa do assistente falhou e parou de tentar", 29, "critical"),
  assunto("handoff", "Conversas que precisam de uma pessoa", 60),
  assunto("case_stale", "Atendimentos parados, esperando decisão", 12),
];

const assuntosNaTela = () => screen.getAllByTestId("inbox-assunto") as HTMLDetailsElement[];
/** O `<details>` do jsdom não dispara `toggle` sozinho ao mudar `open`. */
function abrir(linha: HTMLDetailsElement) {
  linha.open = true;
  fireEvent(linha, new Event("toggle"));
}
/** Só as consultas LIGADAS: a desligada não vai à rede. */
const buscasPorAssunto = () =>
  vi.mocked(useAgentInbox).mock.calls.filter((c) => c[2] !== undefined && (c as unknown[])[3] !== false);
const lote = (extra: Record<string, unknown> = {}) =>
  vi.mocked(useResolveAllInboxItems).mockReturnValue({
    mutate: resolverTodos,
    isPending: false,
    ...extra,
  } as unknown as ReturnType<typeof useResolveAllInboxItems>);

beforeEach(() => {
  vi.clearAllMocks();
  central(421, 361, CLINICA);
  vi.mocked(useUpdateInboxItem).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useUpdateInboxItem>);
  lote();
});

describe("Central de avisos por assunto", () => {
  it("com muitos abertos: um assunto por linha, todos fechados, e nenhuma lista é buscada antes de abrir", () => {
    render(<AgentInboxList canResolve />);

    const linhas = assuntosNaTela();
    expect(linhas).toHaveLength(3);
    expect(linhas.map((l) => l.open)).toEqual([false, false, false]);
    expect(linhas[0]).toHaveTextContent("crítico");
    expect(linhas[0]).toHaveTextContent("Uma tarefa do assistente falhou e parou de tentar");
    expect(linhas[0]).toHaveTextContent("29");
    expect(screen.queryAllByTestId("inbox-item")).toHaveLength(0);
    expect(buscasPorAssunto(), "assunto fechado não pode custar leitura").toEqual([]);
  });

  it("abrir um assunto busca só os avisos dele, 10 de cada vez; o Ver mais pede o resto", () => {
    render(<AgentInboxList canResolve />);
    const pedidos = assuntosNaTela()[1]!;
    abrir(pedidos);

    expect(buscasPorAssunto().map((c) => c.slice(0, 3))).toContainEqual(["open", 10, "handoff"]);
    expect(within(pedidos).getAllByTestId("inbox-item")).toHaveLength(10);
    expect(within(pedidos).getByTestId("inbox-contagem")).toHaveTextContent("Mostrando 10 de 60");
    // O assunto já está escrito na linha de cima: o aviso não o repete.
    expect(within(pedidos).getAllByText("Conversas que precisam de uma pessoa")).toHaveLength(1);

    fireEvent.click(within(pedidos).getByRole("button", { name: "Ver mais" }));
    expect(vi.mocked(useAgentInbox).mock.lastCall?.slice(0, 3)).toEqual(["open", 60, "handoff"]);
    expect(within(pedidos).getAllByTestId("inbox-item")).toHaveLength(60);
    // Os outros assuntos seguem fechados e sem leitura.
    expect(new Set(buscasPorAssunto().map((c) => c[2]))).toEqual(new Set(["handoff"]));
  });

  it("quando o Ver mais some, o foco vai para o primeiro aviso que entrou", () => {
    render(<AgentInboxList canResolve />);
    const parados = assuntosNaTela()[2]!;
    abrir(parados);
    const verMais = within(parados).getByRole("button", { name: "Ver mais" });
    verMais.focus();
    fireEvent.click(verMais);

    const avisos = within(parados).getAllByTestId("inbox-item");
    expect(avisos).toHaveLength(12);
    expect(within(parados).queryByRole("button", { name: "Ver mais" })).toBeNull();
    expect(document.activeElement).toBe(avisos[10]);
  });

  it("o Ver mais segue ligado enquanto a lista é relida: desligado, o foco de quem está nele se perdia", () => {
    // `isFetching` também é verdadeiro na releitura de 30 s, e botão desligado solta o foco.
    const lida = vi.mocked(useAgentInbox).getMockImplementation()!;
    vi.mocked(useAgentInbox).mockImplementation(((...a: Parameters<typeof useAgentInbox>) => ({
      ...lida(...a),
      isFetching: true,
    })) as unknown as typeof useAgentInbox);
    render(<AgentInboxList canResolve />);
    const pedidos = assuntosNaTela()[1]!;
    abrir(pedidos);

    const verMais = within(pedidos).getByRole("button", { name: "Ver mais" });
    verMais.focus();
    expect(verMais).toBeEnabled();
    expect(document.activeElement).toBe(verMais);
  });

  it("resolver o assunto inteiro pede confirmação e manda o tipo e a data do aviso mais novo da tela, não a lista", () => {
    central(421, 361, [CLINICA[0]!, { ...CLINICA[1]!, newest_at: "2026-12-06T12:00:00.123456+00:00" }, CLINICA[2]!]);
    render(<AgentInboxList canResolve />);
    const pedidos = assuntosNaTela()[1]!;
    abrir(pedidos);

    fireEvent.click(within(pedidos).getByRole("button", { name: "Resolver os 60 deste assunto" }));
    expect(resolverTodos).not.toHaveBeenCalled();
    const confirmacao = screen.getByRole("alertdialog");
    expect(confirmacao).toHaveTextContent("Marcar 60 avisos como resolvidos?");
    expect(confirmacao).toHaveTextContent("Todos os avisos deste assunto saem da lista");
    fireEvent.click(within(confirmacao).getByRole("button", { name: "Marcar resolvidos" }));
    // O que chegou depois dessa data não estava na tela: a rota o deixa aberto.
    expect(resolverTodos).toHaveBeenCalledExactlyOnceWith({ kind: "handoff", ate: "2026-12-06T12:00:00.123456+00:00" });
  });

  it("o lote geral manda a data do aviso mais novo entre todos os assuntos", () => {
    central(421, 361, [
      { ...CLINICA[0]!, newest_at: "2026-12-06T09:00:00+00:00" },
      { ...CLINICA[1]!, newest_at: "2026-12-06T12:00:00.123456+00:00" },
      { ...CLINICA[2]!, newest_at: "2026-12-01T08:00:00+00:00" },
    ]);
    render(<AgentInboxList canResolve />);

    fireEvent.click(screen.getByRole("button", { name: "Marcar todos resolvidos" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Marcar resolvidos" }));
    expect(resolverTodos).toHaveBeenCalledExactlyOnceWith({ ate: "2026-12-06T12:00:00.123456+00:00" });
  });

  it("dois assuntos no mesmo milissegundo: o lote geral corta no de mais microssegundos", () => {
    central(421, 361, [
      { ...CLINICA[0]!, newest_at: "2026-12-06T12:00:00.1234+00:00" },
      { ...CLINICA[1]!, newest_at: "2026-12-06T12:00:00.123999+00:00" },
      { ...CLINICA[2]!, newest_at: "2026-12-06T12:00:00.123+00:00" },
    ]);
    render(<AgentInboxList canResolve />);

    fireEvent.click(screen.getByRole("button", { name: "Marcar todos resolvidos" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Marcar resolvidos" }));
    expect(resolverTodos).toHaveBeenCalledExactlyOnceWith({ ate: "2026-12-06T12:00:00.123999+00:00" });
  });

  it("o lote de um assunto que falha avisa DENTRO do assunto, com frase própria", () => {
    lote({ isError: true, variables: { kind: "handoff", ate: "2026-12-06T10:00:00.000001+00:00" } });
    render(<AgentInboxList canResolve />);
    const [tarefas, pedidos] = assuntosNaTela();
    abrir(tarefas!);
    abrir(pedidos!);

    expect(within(pedidos!).getByRole("alert")).toHaveTextContent(
      "Não foi possível resolver os avisos deste assunto. Confira a lista e tente novamente.",
    );
    expect(within(tarefas!).queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/Não foi possível resolver todos os avisos/)).toBeNull();
  });

  it("o lote geral que falha segue avisando em cima, com a frase dele", () => {
    lote({ isError: true, variables: { ate: "2026-12-06T10:00:00.000001+00:00" } });
    render(<AgentInboxList canResolve />);
    abrir(assuntosNaTela()[1]!);

    expect(screen.getByText("Não foi possível resolver todos os avisos. Confira a lista e tente novamente.")).toBeVisible();
    expect(screen.queryByText(/os avisos deste assunto\. Confira/)).toBeNull();
  });

  it("dentro do assunto cada aviso mostra a própria gravidade: o crítico não se confunde com os outros", () => {
    render(<AgentInboxList canResolve />);
    const tarefas = assuntosNaTela()[0]!;
    abrir(tarefas);

    const avisos = within(tarefas).getAllByTestId("inbox-item");
    expect(avisos[0]).toHaveTextContent("crítico");
    expect(avisos[1]).toHaveTextContent("atenção");
    expect(avisos[1]).not.toHaveTextContent("crítico");
    // A frase do tipo continua só na linha de cima.
    expect(within(tarefas).getAllByText("Uma tarefa do assistente falhou e parou de tentar")).toHaveLength(1);
  });

  it("quem não pode resolver abre o assunto e lê, sem botão de lote nem de aviso", () => {
    render(<AgentInboxList canResolve={false} />);
    const pedidos = assuntosNaTela()[1]!;
    abrir(pedidos);

    expect(within(pedidos).getAllByTestId("inbox-item")).toHaveLength(10);
    expect(within(pedidos).queryByRole("button", { name: /Resolver os/ })).toBeNull();
    expect(within(pedidos).queryByRole("button", { name: "Marcar resolvido" })).toBeNull();
  });

  it("lista curta não esconde nada: até 20 abertos, os assuntos já vêm abertos", () => {
    central(13, 13, [assunto("handoff", "Conversas que precisam de uma pessoa", 9), assunto("other", "Outros avisos do sistema", 4)]);
    render(<AgentInboxList canResolve />);

    expect(assuntosNaTela().map((l) => l.open)).toEqual([true, true]);
    expect(screen.getAllByTestId("inbox-item")).toHaveLength(13);
  });

  it("lista curta vem INTEIRA: um assunto de 15 mostra os 15, sem Ver mais", () => {
    central(15, 15, [assunto("handoff", "Conversas que precisam de uma pessoa", 15)]);
    render(<AgentInboxList canResolve />);

    expect(screen.getAllByTestId("inbox-item")).toHaveLength(15);
    expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
    expect(screen.queryByTestId("inbox-contagem")).toBeNull();
  });

  it("enquanto os abertos cabem na leitura do sino, abrir um assunto não custa leitura nenhuma", () => {
    central(30, 30, [assunto("handoff", "Conversas que precisam de uma pessoa", 26), assunto("other", "Outros avisos do sistema", 4)]);
    render(<AgentInboxList canResolve />);
    const [pedidos, outros] = assuntosNaTela();
    // 30 passa de 20: as linhas vêm fechadas, e cada assunto segue abrindo de 10 em 10.
    expect([pedidos!.open, outros!.open]).toEqual([false, false]);
    abrir(pedidos!);
    abrir(outros!);

    expect(within(pedidos!).getAllByTestId("inbox-item")).toHaveLength(10);
    expect(within(pedidos!).getByTestId("inbox-contagem")).toHaveTextContent("Mostrando 10 de 26");
    expect(within(outros!).getAllByTestId("inbox-item")).toHaveLength(4);

    const verMais = within(pedidos!).getByRole("button", { name: "Ver mais" });
    verMais.focus();
    fireEvent.click(verMais);
    const avisos = within(pedidos!).getAllByTestId("inbox-item");
    expect(avisos).toHaveLength(26);
    expect(document.activeElement).toBe(avisos[10]);
    expect(buscasPorAssunto(), "os 30 já vieram na leitura da tela").toEqual([]);
  });

  it("a linha não troca de lugar a cada leitura: a ordem de chegada vale, e assunto novo entra no fim", () => {
    const tela = render(<AgentInboxList canResolve />);
    const ordem = () => assuntosNaTela().map((l) => l.querySelector("summary")!.textContent);
    expect(ordem()).toEqual([
      expect.stringContaining("Uma tarefa do assistente falhou"),
      expect.stringContaining("Conversas que precisam"),
      expect.stringContaining("Atendimentos parados"),
    ]);
    abrir(assuntosNaTela()[1]!);

    // A releitura devolve outra ordem (os parados passaram os pedidos) e um assunto crítico novo.
    central(430, 370, [
      assunto("qr_rescan", "Conexão do WhatsApp caiu — precisa escanear o QR de novo", 1, "critical"),
      CLINICA[0]!,
      assunto("case_stale", "Atendimentos parados, esperando decisão", 70),
      CLINICA[1]!,
    ]);
    tela.rerender(<AgentInboxList canResolve />);

    expect(ordem()).toEqual([
      expect.stringContaining("Uma tarefa do assistente falhou"),
      expect.stringContaining("Conversas que precisam"),
      expect.stringContaining("Atendimentos parados"),
      expect.stringContaining("Conexão do WhatsApp caiu"),
    ]);
    expect(assuntosNaTela()[1]!.open).toBe(true);
    expect(assuntosNaTela()[2]).toHaveTextContent("70");
  });

  it("assunto de um aviso só não oferece lote: o botão do próprio aviso basta", () => {
    central(1, 1, [assunto("qr_rescan", "Conexão do WhatsApp caiu — precisa escanear o QR de novo", 1, "critical")]);
    render(<AgentInboxList canResolve />);

    expect(screen.queryByRole("button", { name: /Resolver os/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Marcar resolvido" })).toBeVisible();
  });

  it("os dois números vêm com a conta escrita; iguais ou sem o recorte da pessoa, a frase não aparece", () => {
    const tela = render(<AgentInboxList canResolve />);
    expect(screen.getByTestId("inbox-numeros")).toHaveTextContent(
      "Abertos na clínica: 421 · Para você: 361 · De outras pessoas da equipe: 60",
    );

    central(13, 13, CLINICA);
    tela.rerender(<AgentInboxList canResolve />);
    expect(screen.queryByTestId("inbox-numeros")).toBeNull();

    central(421, null, CLINICA);
    tela.rerender(<AgentInboxList canResolve />);
    expect(screen.queryByTestId("inbox-numeros")).toBeNull();
  });

  it("sem aviso aberto, a tela não diz que só o assistente manda aviso para cá", () => {
    // A Central lista também a conexão que caiu, a tarefa que falhou e a conversa
    // que alguém da equipe passou. É a mesma frase do subtítulo da página.
    central(0, 0, []);
    render(<AgentInboxList canResolve />);
    expect(screen.getByText("Nenhum aviso em aberto")).toBeVisible();
    expect(screen.getByText("Quando algo precisar da atenção da equipe, o aviso aparece aqui.")).toBeVisible();
    expect(screen.queryByText(/assistente/i)).toBeNull();
  });

  it("na aba Resolvidos a lista segue corrida, com o Ver mais dela", () => {
    render(<AgentInboxList canResolve />);
    // Radix ativa a aba no mouseDown/focus, não no `click` sintético.
    const aba = screen.getByRole("tab", { name: "Resolvidos" });
    fireEvent.mouseDown(aba);
    fireEvent.focus(aba);

    expect(screen.queryAllByTestId("inbox-assunto")).toHaveLength(0);
    expect(screen.getAllByTestId("inbox-item")).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Ver mais" }));
    expect(vi.mocked(useAgentInbox).mock.lastCall?.slice(0, 2)).toEqual(["resolved", 100]);
  });
});
