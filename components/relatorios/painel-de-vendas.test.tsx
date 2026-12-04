/**
 * O PAINEL DE VENDAS — a tela.
 *
 *  1. os quatro cartões mostram o que a rota mandou, formatado; a conversão diz
 *     os NEGÓCIOS ganhos e perdidos (não as vendas);
 *  2. sem venda fechada, ticket e conversão dizem "—", nunca 0;
 *  3. o atalho troca o período; a primeira renderização usa o do servidor;
 *     "Outro período" abre as duas datas;
 *  4. o que ficou fora é dito (sem valor, outra moeda);
 *  5. o recorte (funil e tag) vai à rota, e as opções vêm da MESMA resposta;
 *  6. rankings e lista saem da resposta do painel — com a venda registrada
 *     marcada como tal, e o clique na tag do ranking recortando a tela.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/hooks/reports/usePainelDeVendas", () => ({ usePainelDeVendas: vi.fn() }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useTagDeIdioma: () => "pt-BR" }));

import { usePainelDeVendas, type RespostaDoPainelDeVendas } from "@/hooks/reports/usePainelDeVendas";

import { PainelDeVendas } from "./painel-de-vendas";

const TZ = "America/Sao_Paulo";
const NOVEMBRO = { de: "2026-11-01", ate: "2026-11-20" };
const FUNIL_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function resposta(patch: Partial<RespostaDoPainelDeVendas> = {}): RespostaDoPainelDeVendas {
  return {
    janela: { de: NOVEMBRO.de, ate: NOVEMBRO.ate, tz: TZ, from: "", to: "" },
    fonte: "crm",
    moeda: "BRL",
    vendas: 34,
    vendido_centavos: 5_570_120,
    vendas_com_valor: 34,
    vendas_sem_valor: 0,
    ticket_medio_centavos: 163_827,
    negocios_ganhos: 30,
    perdidos: 158,
    conversao: 30 / 188,
    granularidade: "dia",
    serie: [{ chave: "2026-11-01", vendas: 34, centavos: 5_570_120 }],
    origens: { registradas: 4, ganhos_sem_registro: 30 },
    excluidos: { outra_moeda: 0 },
    opcoes: { pipeline_ids: [FUNIL_A], tags: ["atacado", "varejo"] },
    rankings: {
      tags: [{ chave: "atacado", centavos: 18_000, vendas: 1 }],
      clientes: [{ chave: "c1", centavos: 18_000, vendas: 1 }],
      funis: [{ chave: FUNIL_A, centavos: 18_000, vendas: 1 }],
    },
    lista: [
      {
        id: "r1",
        origem: "registrada",
        lead_id: "l1",
        contact_id: "c1",
        pipeline_id: FUNIL_A,
        titulo: "Dãm Dãm Baby",
        tags: ["atacado"],
        centavos: 18_000,
        dia: "2026-11-20",
      },
    ],
    vendas_no_recorte: 34,
    contatos: { c1: { display_name: "Dãm Dãm Baby - Financeiro", name: null, phone_number: null } },
    nomes_dos_funis: { [FUNIL_A]: "Pedidos" },
    truncado: false,
    sem_vinculo: null,
    ...patch,
  };
}

function responder(payload: RespostaDoPainelDeVendas, isPlaceholderData = false) {
  vi.mocked(usePainelDeVendas).mockReturnValue({
    data: { data: payload },
    isLoading: false,
    isError: false,
    isFetching: false,
    isPlaceholderData,
  } as never);
}

const texto = (testId: string) => screen.getByTestId(testId).textContent?.replace(/\s/g, " ") ?? "";

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

/** Abre o filtro pelo nome e escolhe a opção, como quem usa a barra. */
function escolher(filtro: string, opcao: string) {
  fireEvent.click(screen.getByRole("combobox", { name: filtro }));
  fireEvent.click(screen.getByRole("option", { name: opcao }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-20T15:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("PainelDeVendas — cartões e período", () => {
  it("os quatro cartões mostram o que a rota mandou; a conversão fala dos NEGÓCIOS", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(texto("cartao-vendas")).toContain("34");
    expect(texto("cartao-valor")).toMatch(/R\$.55\.701,20/);
    expect(texto("cartao-ticket")).toMatch(/R\$.1\.638,27/);
    expect(texto("cartao-conversao")).toContain("16%");
    expect(texto("cartao-conversao")).toContain("30 ganhos");
    expect(texto("cartao-conversao")).toContain("158 perdidos");
  });

  it("sem venda fechada, ticket e conversão dizem '—', e o gráfico diz que não houve venda", () => {
    responder(
      resposta({ vendas: 0, vendido_centavos: 0, vendas_com_valor: 0, negocios_ganhos: 0, perdidos: 0, ticket_medio_centavos: null, conversao: null, serie: [], lista: [], vendas_no_recorte: 0 }),
    );
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(texto("cartao-ticket")).toContain("—");
    expect(texto("cartao-conversao")).toContain("—");
    expect(screen.getByTestId("sem-vendas")).toBeTruthy();
    expect(screen.queryByTestId("lista-do-painel")).toBeNull();
  });

  it("a primeira renderização usa o período do servidor; o atalho troca o período", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(vi.mocked(usePainelDeVendas)).toHaveBeenCalledWith({ ...NOVEMBRO, pipelineId: "", tag: "" });
    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe("Período: Este mês");

    escolher("Período", "Mês passado");
    expect(vi.mocked(usePainelDeVendas)).toHaveBeenLastCalledWith({ de: "2026-10-01", ate: "2026-10-31", pipelineId: "", tag: "" });
  });

  it("Outro período abre as duas datas, e elas ficam na tela mesmo batendo com um atalho", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);
    expect(screen.queryByLabelText("Data inicial")).toBeNull();

    escolher("Período", "Outro período");
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-11-05" } });
    expect(vi.mocked(usePainelDeVendas)).toHaveBeenLastCalledWith({ de: "2026-11-05", ate: "2026-11-20", pipelineId: "", tag: "" });

    // De volta ao dia 1º o período é igual a "Este mês": se o botão pulasse para
    // o atalho, o campo sumiria debaixo da mão de quem está digitando.
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-11-01" } });
    expect(screen.getByLabelText("Data inicial")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe("Período: Outro período");
  });

  it("o que ficou fora é dito: venda sem valor e venda em outra moeda", () => {
    responder(resposta({ vendas_sem_valor: 2, excluidos: { outra_moeda: 1 } }));
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    const avisos = texto("avisos-do-painel");
    expect(avisos).toContain("sem valor preenchido");
    expect(avisos).toContain("outra moeda");
  });
});

describe("PainelDeVendas — recorte, rankings e lista", () => {
  it("as opções de funil e tag vêm da resposta do painel, e o recorte vai à rota", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
    fireEvent.click(screen.getByRole("combobox", { name: "Funil" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Todos", "Pedidos"]);
    fireEvent.click(screen.getByRole("option", { name: "Pedidos" }));
    expect(vi.mocked(usePainelDeVendas)).toHaveBeenLastCalledWith({ ...NOVEMBRO, pipelineId: FUNIL_A, tag: "" });
    escolher("Tag", "atacado");

    expect(vi.mocked(usePainelDeVendas)).toHaveBeenLastCalledWith({ ...NOVEMBRO, pipelineId: FUNIL_A, tag: "atacado" });
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(vi.mocked(usePainelDeVendas)).toHaveBeenLastCalledWith({ ...NOVEMBRO, pipelineId: "", tag: "" });
  });

  it("a lista mostra a venda registrada, com cliente, funil e a marca da origem", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    const lista = texto("lista-do-painel");
    expect(lista).toContain("Vendas (34)");
    expect(lista).toContain("Dãm Dãm Baby - Financeiro");
    expect(lista).toContain("Pedidos");
    expect(lista).toContain("venda registrada");
    expect(lista).toMatch(/R\$.180,00/);
    expect(screen.getByTestId("lista-do-painel").querySelector('[data-origem="registrada"]')).toBeTruthy();
  });

  it("clicar numa tag do ranking recorta a tela por ela", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    fireEvent.click(screen.getByTitle("Ver as vendas desta tag"));

    expect(vi.mocked(usePainelDeVendas)).toHaveBeenLastCalledWith({ ...NOVEMBRO, pipelineId: "", tag: "atacado" });
  });

  it("a tag que sumiu do período novo é zerada — mas não com a resposta antiga", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);
    escolher("Tag", "atacado");

    // Resposta ANTIGA (keepPreviousData) sem a tag: não zera.
    responder(resposta({ opcoes: { pipeline_ids: [FUNIL_A], tags: ["varejo"] } }), true);
    escolher("Período", "Mês passado");
    expect(vi.mocked(usePainelDeVendas).mock.lastCall?.[0]).toMatchObject({ tag: "atacado" });

    // Resposta do período ATUAL sem a tag: zera. (Outro atalho: escolher o
    // mesmo de novo não é mudança, e a tela não redesenharia.)
    responder(resposta({ opcoes: { pipeline_ids: [FUNIL_A], tags: ["varejo"] } }), false);
    escolher("Período", "7 dias");
    expect(vi.mocked(usePainelDeVendas).mock.lastCall?.[0]).toMatchObject({ tag: "" });
  });
});

describe("PainelDeVendas — com o Financeiro ligado", () => {
  it("modo CRM: diz a fonte e mostra os três rankings", () => {
    responder(resposta());
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(texto("fonte-do-painel")).toContain("Negócios ganhos e vendas registradas no CRM.");
    expect(screen.getByTestId("ranking-tags")).toBeTruthy();
    expect(screen.getByTestId("ranking-funis")).toBeTruthy();
  });

  it("modo Financeiro: rótulo da fonte, só o ranking de clientes, cobertura sem vínculo", () => {
    responder(resposta({ fonte: "financeiro", sem_vinculo: { vendas: 3, centavos: 90_000 } }));
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(texto("fonte-do-painel")).toContain("Vendas do Financeiro");
    expect(screen.queryByTestId("ranking-tags")).toBeNull();
    expect(screen.queryByTestId("ranking-funis")).toBeNull();
    expect(screen.getByTestId("ranking-clientes")).toBeTruthy();
    expect(texto("cobertura-do-financeiro")).toContain("sem vínculo com o CRM");
    expect(texto("lista-do-painel")).toContain("Vendas no CRM");
  });

  it("Financeiro fora: aviso, cartões de venda em '—', conversão segue", () => {
    responder(
      resposta({
        fonte: "financeiro_indisponivel",
        vendas: null,
        vendido_centavos: null,
        vendas_com_valor: null,
        vendas_sem_valor: null,
        ticket_medio_centavos: null,
        serie: [],
        rankings: { tags: [], clientes: [], funis: [] },
      }),
    );
    render(<PainelDeVendas periodoInicial={NOVEMBRO} tz={TZ} />);

    expect(texto("financeiro-fora")).toContain("O Financeiro não respondeu");
    expect(texto("cartao-vendas")).toContain("—");
    expect(texto("cartao-valor")).toContain("—");
    expect(texto("cartao-ticket")).toContain("—");
    expect(texto("cartao-conversao")).toContain("16%");
  });
});
