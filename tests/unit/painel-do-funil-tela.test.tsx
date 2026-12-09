/**
 * A TELA do Painel do funil, montada com o hook dublado — o que a pessoa vê
 * quando o investimento falta, quando uma leitura volta com erro e quando ela
 * troca o funil antes de escolher o campo do recorte. Os filtros aplicam
 * sozinhos, como nas outras telas: não há botão "Aplicar".
 *
 * A rota e as contas têm os seus testes; aqui o que se prova é o que só o
 * componente decide: o texto de estado, o "—" no lugar de zero, e um
 * formulário que não perde as opções.
 *
 * Roda com: npx vitest run tests/unit/painel-do-funil-tela.test.tsx
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FiltrosDoPainel, PainelDoFunil } from "@/hooks/metrics/usePainelDoFunil";

const m = vi.hoisted(() => ({ consulta: vi.fn() }));
vi.mock("@/hooks/metrics/usePainelDoFunil", () => ({
  usePainelDoFunil: (f: FiltrosDoPainel) => m.consulta(f),
}));

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

import { PainelDoFunilClient } from "@/app/app/painel-do-funil/_components/PainelDoFunilClient";

const P = "funil-comercial";
const P2 = "funil-acompanhamento";

function painel(extra: Partial<PainelDoFunil> = {}): PainelDoFunil {
  return {
    periodo: { de: "2026-09-01", ate: "2026-09-30", fuso: "America/Sao_Paulo" },
    funil: { id: P, nome: "Comercial" },
    numeros: {
      leads: 3,
      interagiram: 1,
      taxa_interacao: 1 / 3,
      perdidos: 0,
      aviso_interacao: null,
      etapa_interacao: "Interagiu",
      ganhos: 2,
      receita: [{ moeda: "BRL", cents: "50000" }],
      sem_valor: 0,
      sem_moeda: 0,
      ganhos_de_anuncio: null,
      custo_por_venda_cents: null,
      roas: null,
      agendados: 0,
      realizados: 0,
      faltas: 0,
      sem_baixa: 0,
      cancelados: 0,
      taxa_comparecimento: null,
    },
    por_etapa: [],
    dimensao: null,
    investimento: { estado: "nao_conectado" },
    opcoes: {
      funis: [
        {
          id: P,
          nome: "Comercial",
          padrao: true,
          campos_card: [{ key: "modalidade", label: "Modalidade" }],
        },
        {
          id: P2,
          nome: "Acompanhamento",
          padrao: false,
          campos_card: [{ key: "convenio", label: "Convênio" }],
        },
      ],
      campos_contato: [{ key: "origem", label: "Origem" }],
    },
    truncado: false,
    ...extra,
  };
}

const sucesso = (data: PainelDoFunil) => ({
  data: { data },
  isLoading: false,
  isError: false,
  error: null,
});
const erro = (mensagem: string) => ({
  data: undefined,
  isLoading: false,
  isError: true,
  error: new Error(mensagem),
});

beforeEach(() => {
  vi.clearAllMocks();
  m.consulta.mockReturnValue(sucesso(painel()));
  // Só o relógio: a espera dos filtros usa o temporizador de verdade. Neste
  // instante "ontem" em São Paulo é 30/09, o fim do período da resposta.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-01T15:00:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Os filtros com que a tela consultou, na ordem. */
const consultas = () => m.consulta.mock.calls.map(([f]) => f as FiltrosDoPainel);
/** A espera dos filtros é de meio segundo; o prazo padrão do `waitFor` é 1 s. */
const COM_FOLGA = { timeout: 4000 };

const valorDo = (id: string) =>
  document.querySelector(`[data-numero="${id}"] [data-valor]`)?.textContent;

async function escolher(user: ReturnType<typeof userEvent.setup>, combo: string, opcao: string) {
  await user.click(screen.getByRole("combobox", { name: combo }));
  await user.click(await screen.findByRole("option", { name: opcao }));
}

describe("sem investimento", () => {
  it("diz o estado e mostra — (nunca 0) em custo por venda e ROAS", () => {
    render(<PainelDoFunilClient podeConectar />);
    const cartao = document.querySelector('[data-numero="investimento"]') as HTMLElement;
    expect(within(cartao).getByText("Não disponível")).toBeTruthy();
    expect(cartao.textContent).toContain("Nenhuma conta de anúncios conectada");
    expect(valorDo("custo_por_venda")).toBe("—");
    expect(valorDo("roas")).toBe("—");
    expect(valorDo("ganhos_de_anuncio")).toBe("—");
  });

  it("quem não pode conectar não é mandado para Configurações", () => {
    render(<PainelDoFunilClient podeConectar={false} />);
    const texto = document.querySelector('[data-numero="investimento"]')?.textContent ?? "";
    expect(texto).toContain("Peça a quem administra");
    expect(texto).not.toContain("Configurações › Conexão do Meta Ads");
  });
});

describe("réguas que dividem gasto por ganho", () => {
  // O gasto fecha o dia no fuso da CONTA; os ganhos, no da ORGANIZAÇÃO. A régua
  // do Investimento já dizia isso; as duas divisões que o usam também precisam.
  it.each(["custo_por_venda", "roas"])("%s declara os dois fusos", (id) => {
    render(<PainelDoFunilClient podeConectar />);
    const texto = document.querySelector(`[data-numero="${id}"]`)?.textContent ?? "";
    expect(texto).toContain("fuso da conta");
    expect(texto).toContain("no da organização");
  });
});

describe("o período", () => {
  it("abre em Últimos 30 dias, sem campo de data e sem botão Aplicar", () => {
    render(<PainelDoFunilClient podeConectar />);
    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe(
      "Período: Últimos 30 dias",
    );
    expect(screen.queryByLabelText("Data inicial")).toBeNull();
    expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
  });

  it("o atalho lê sozinho, com os dias terminando ontem no fuso da empresa", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Período", "Últimos 7 dias");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ de: "2026-09-24", ate: "2026-09-30" }),
      COM_FOLGA,
    );
  });

  it("voltar a Últimos 30 dias é a consulta de abertura, que já está guardada", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Período", "Últimos 7 dias");
    await waitFor(() => expect(consultas().at(-1)).toMatchObject({ de: "2026-09-24" }), COM_FOLGA);
    await escolher(user, "Período", "Últimos 30 dias");
    // Sem datas: é a mesma chave da abertura, e não gasta outra leitura.
    await waitFor(() => expect(consultas().at(-1)?.de).toBeUndefined(), COM_FOLGA);
    expect(consultas().at(-1)?.ate).toBeUndefined();
  });
});

describe("filtros depois de uma leitura com erro", () => {
  it("mantém funis, campos e período da última resposta boa e mostra o erro", async () => {
    const user = userEvent.setup();
    // Resposta ESTÁVEL entre renders, como o cache do react-query entrega.
    const bom = sucesso(painel());
    const ruim = erro("A data inicial é depois da final.");
    m.consulta.mockImplementation((f: FiltrosDoPainel) => (f.de ? ruim : bom));
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Período", "Outro período");
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-10-15" } });

    expect(await screen.findByRole("alert", {}, COM_FOLGA)).toHaveProperty(
      "textContent",
      "A data inicial é depois da final.",
    );
    expect((screen.getByLabelText("Data final") as HTMLInputElement).value).toBe("2026-09-30");
    expect(screen.getByRole("combobox", { name: "Funil" }).textContent).toContain("Comercial");
    await escolher(user, "Separar por", "Campo do negócio");
    expect(screen.queryByText("Nenhum campo de lista neste funil.")).toBeNull();
    await user.click(screen.getByRole("combobox", { name: "Campo" }));
    expect(await screen.findByRole("option", { name: "Modalidade" })).toBeTruthy();
  });
});

describe("recorte por campo do card", () => {
  it("lista os campos do funil ESCOLHIDO no rascunho, não do carregado", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Funil", "Acompanhamento");
    await escolher(user, "Separar por", "Campo do negócio");
    await user.click(screen.getByRole("combobox", { name: "Campo" }));
    expect(await screen.findByRole("option", { name: "Convênio" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Modalidade" })).toBeNull();
  });

  it("só lê de novo com o recorte completo: campo escolhido, ou prefixo digitado até o fim", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Separar por", "Campo do negócio");
    await escolher(user, "Campo", "Modalidade");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ dimensao: "campo_card", campo: "modalidade" }),
      COM_FOLGA,
    );

    await escolher(user, "Separar por", "Etiqueta com prefixo");
    await user.type(screen.getByPlaceholderText("criativo-"), "criativo-");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ dimensao: "etiqueta", prefixo: "criativo-" }),
      COM_FOLGA,
    );

    // Em momento nenhum a tela consultou pela metade: cada leitura gasta três
    // chamadas na plataforma de anúncios, e letra por letra seriam nove leituras.
    expect(consultas().filter((f) => f.dimensao === "campo_card" && !f.campo)).toEqual([]);
    expect(
      consultas().filter((f) => f.dimensao === "etiqueta" && f.prefixo !== "criativo-"),
    ).toEqual([]);
  });

  it("voltar a não separar depois de um prefixo é a consulta sem separação, sem o prefixo", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Separar por", "Etiqueta com prefixo");
    await user.type(screen.getByPlaceholderText("criativo-"), "criativo-");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ dimensao: "etiqueta", prefixo: "criativo-" }),
      COM_FOLGA,
    );

    await escolher(user, "Separar por", "Não separar");
    await waitFor(() => expect(consultas().at(-1)?.dimensao).toBeUndefined(), COM_FOLGA);
    // Prefixo esquecido muda a chave da leitura: três chamadas na plataforma
    // de anúncios para os mesmos números que já estão guardados.
    expect(consultas().at(-1)?.prefixo).toBeUndefined();
  });
});

// Sem o botão "Aplicar", nada na tela avisa que um filtro ainda não valeu. Então
// período e funil valem sempre: recorte pela metade só adia a SEPARAÇÃO, nunca
// deixa a barra dizendo um funil e os números mostrando outro.
describe("recorte incompleto não segura o período nem o funil", () => {
  it("trocar o funil com recorte por campo da ficha relê com o funil novo e o mesmo campo", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Separar por", "Campo da ficha do contato");
    await escolher(user, "Campo", "Origem");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ dimensao: "campo_contato", campo: "origem" }),
      COM_FOLGA,
    );

    await escolher(user, "Funil", "Acompanhamento");
    // Os campos da ficha não são do funil: a escolha continua valendo.
    await waitFor(
      () =>
        expect(consultas().at(-1)).toMatchObject({
          pipeline_id: P2,
          dimensao: "campo_contato",
          campo: "origem",
        }),
      COM_FOLGA,
    );
    expect(screen.getByRole("combobox", { name: "Campo" }).textContent).toBe("Campo: Origem");
  });

  it("etiqueta ainda sem prefixo: mudar o período lê o período novo, sem a separação", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Separar por", "Etiqueta com prefixo");
    await escolher(user, "Período", "Últimos 7 dias");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ de: "2026-09-24", ate: "2026-09-30" }),
      COM_FOLGA,
    );
    expect(consultas().at(-1)?.dimensao).toBeUndefined();
  });

  it("campo do negócio: trocar de funil lê o funil novo, sem levar o campo do antigo", async () => {
    const user = userEvent.setup();
    render(<PainelDoFunilClient podeConectar />);
    await escolher(user, "Separar por", "Campo do negócio");
    await escolher(user, "Campo", "Modalidade");
    await waitFor(
      () => expect(consultas().at(-1)).toMatchObject({ dimensao: "campo_card", campo: "modalidade" }),
      COM_FOLGA,
    );

    await escolher(user, "Funil", "Acompanhamento");
    await waitFor(() => expect(consultas().at(-1)).toMatchObject({ pipeline_id: P2 }), COM_FOLGA);
    expect(consultas().at(-1)?.dimensao).toBeUndefined();
    expect(consultas().at(-1)?.campo).toBeUndefined();
    expect(screen.getByRole("combobox", { name: "Campo" }).textContent).toBe("Campo: Escolha o campo");
    expect(consultas().filter((f) => f.pipeline_id === P2 && f.campo === "modalidade")).toEqual([]);
  });
});
