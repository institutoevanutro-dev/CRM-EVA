/**
 * O editor de CAMPOS do funil — o que ele oferece e o que ele deixa editar.
 *
 * O defeito que estes testes trancam: a lista de tipos desta tela era digitada
 * à mão e ficou menor que a de `customFieldSchema`. `multiselect` era aceito
 * pelo schema, gravado pela API e desenhado no dossiê do contato, mas não
 * existia aqui — então um campo desse tipo abria com o seletor EM BRANCO (nenhum
 * `SelectItem` casava com o `value`) e sem a linha de opções, que só aparecia
 * para `select`. Quem administrava via um campo aparentemente corrompido, sem
 * como editar, e o conserto intuitivo (escolher um tipo qualquer para tirar o
 * branco) rebaixava a escolha múltipla para escolha única.
 *
 * Por isso os testes medem o par: a tela OFERECE todo tipo que o schema aceita,
 * e mostra as opções para TODO tipo de lista fechada — não só para `select`.
 */
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { toast } from "sonner";

import { customFieldSchema } from "@/lib/schemas/settings";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock("@/app/actions/settings/updatePipelineConfig", () => ({
  updatePipelineConfig: vi.fn(async () => ({ ok: true })),
}));
// As seções irmãs falam com a API; este arquivo é sobre os CAMPOS e sobre a
// sanfona. A cor do funil tem o próprio teste
// (app/app/settings/tenant/pipelines/_cor.test.tsx). A seção de etapas aponta
// para o mapeamento por um link de âncora, como a de verdade.
vi.mock("./_stages", () => ({
  StagesSection: ({ ancoraMapeamento }: { ancoraMapeamento: string }) => (
    <div id="etapas">
      <a href={`#${ancoraMapeamento}`}>ver o mapeamento</a>
    </div>
  ),
  ancoraDasEtapas: () => "etapas",
}));
vi.mock("./_mapping", () => ({
  AgentMappingSection: () => <div id="mapeamento" />,
  ancoraDoMapeamento: () => "mapeamento",
}));
vi.mock("./_cor", () => ({
  useCorDoFunil: () => ({ cor: null, mudarCor: vi.fn(), ocupado: false }),
  NomeDoFunil: ({ pipeline }: { pipeline: { name: string } }) => (
    <span role="heading" aria-level={2}>
      {pipeline.name}
    </span>
  ),
  CorDoFunil: () => null,
}));
// O resumo de cada funil conta as etapas pela mesma leitura da seção de etapas.
vi.mock("@/hooks/pipelines/useAgentMapping", () => ({
  useAgentMapping: () => ({ data: { etapas: [{ id: "e1" }, { id: "e2" }, { id: "e3" }] } }),
}));

// Polyfills que o Radix Select exige e o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { updatePipelineConfig } from "@/app/actions/settings/updatePipelineConfig";
import { PipelinesClient, TIPOS_DE_CAMPO, tipoTemOpcoes, type PipelineRow } from "./_client";

/** Um funil de clínica: o campo que importa é a lista de procedimentos, e ela é múltipla. */
const FUNIL: PipelineRow = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Tratamentos",
  slug: "tratamentos",
  vocabulary: { lead: "Paciente", deal: "Tratamento", won: "Fechado", lost: "Perdido" },
  settings: {
    fields: [
      {
        key: "procedimentos_de_interesse",
        label: "Procedimentos de interesse",
        type: "multiselect",
        options: [
          { value: "clareamento", label: "Clareamento Dental" },
          { value: "implantes", label: "Implantes" },
        ],
      },
    ],
  },
};

describe("tipos de campo que a tela do funil oferece", () => {
  it("oferece TODO tipo que o schema aceita — lista menor deixa campo salvo sem seletor", () => {
    const doSchema = [...customFieldSchema.shape.type.options].sort();
    const daTela = [...TIPOS_DE_CAMPO].sort();
    expect(daTela).toEqual(doSchema);
  });

  it("mostra as opções para toda lista fechada, não só para `select`", () => {
    expect(tipoTemOpcoes("select")).toBe(true);
    expect(tipoTemOpcoes("multiselect")).toBe(true);
    // Um tipo de texto livre não tem lista para editar.
    expect(tipoTemOpcoes("text")).toBe(false);
    expect(tipoTemOpcoes("date")).toBe(false);
  });
});

describe("um campo multiselect já gravado", () => {
  it("abre com o tipo à mostra, e não com o seletor em branco", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);

    const seletor = screen.getByLabelText(/Tipo do campo 1/i);
    // O texto do gatilho do Radix é o rótulo do item casado. Vazio = nenhum
    // `SelectItem` bateu com o `value`, que é exatamente o defeito.
    // E o rótulo é o nome que a pessoa lê, não o valor gravado ("multiselect").
    expect(seletor.textContent?.trim()).toBe("Várias opções");
  });

  it("deixa editar as opções — sem isso o campo fica só de leitura", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);

    const opcoes = screen.getByLabelText(/Opções do campo 1/i);
    expect(opcoes).toHaveValue("Clareamento Dental, Implantes");
  });
});

/**
 * Um funil cujo único campo é uma lista fechada AINDA SEM opções — o estado de
 * quem acabou de criar o campo e vai digitar a primeira. Os testes de digitação
 * partem daqui: com a lista já cheia, a vírgula some no meio do valor existente
 * e o defeito fica escondido atrás do texto que já estava lá.
 */
const FUNIL_SEM_OPCOES: PipelineRow = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Vendas",
  slug: "vendas",
  vocabulary: null,
  settings: {
    fields: [{ key: "dor", label: "Dor", type: "select" }],
  },
};

/**
 * Digita TECLA A TECLA, relendo o valor ATUAL do input antes de acrescentar a
 * seguinte — é o que o navegador faz, e é o que reproduz o defeito. Um único
 * `fireEvent.change` com o texto inteiro passa longe: sem um "valor anterior"
 * sendo relido entre as teclas, o item vazio que a vírgula cria não chega a
 * atrapalhar.
 */
function digitar(input: HTMLInputElement, texto: string): void {
  for (const tecla of texto) {
    fireEvent.change(input, { target: { value: input.value + tecla } });
  }
}

describe("o input de opções de um campo de lista fechada", () => {
  it("não apaga a vírgula recém-digitada — sem ela não há como criar a segunda opção", () => {
    render(<PipelinesClient pipelines={[FUNIL_SEM_OPCOES]} podeEditarConfig />);

    const opcoes = screen.getByLabelText(/Opções do campo 1/i) as HTMLInputElement;
    digitar(opcoes, "Dor,");

    // O item vazio que a vírgula criou sobrevive à digitação, e o `join(", ")`
    // o devolve como o separador visível. Descartá-lo já no `onChange` deixaria
    // o campo em "Dor" — a vírgula some e a próxima palavra cola.
    expect(opcoes).toHaveValue("Dor, ");
  });

  it("mantém o separador entre TODAS as opções ao digitar a lista tecla a tecla", () => {
    render(<PipelinesClient pipelines={[FUNIL_SEM_OPCOES]} podeEditarConfig />);

    const opcoes = screen.getByLabelText(/Opções do campo 1/i) as HTMLInputElement;
    digitar(opcoes, "Dor, Orçamento, Prazo");

    // Com o filtro de vazio no `onChange`, isto sairia "DorOrçamentoPrazo":
    // as vírgulas desaparecem e as palavras colam.
    expect(opcoes).toHaveValue("Dor, Orçamento, Prazo");
  });

  it("não apaga o espaço DENTRO de uma opção de duas palavras ao digitar", () => {
    render(<PipelinesClient pipelines={[FUNIL_SEM_OPCOES]} podeEditarConfig />);

    const opcoes = screen.getByLabelText(/Opções do campo 1/i) as HTMLInputElement;
    digitar(opcoes, "Clareamento Dental, Implantes");

    // Mesma classe da vírgula: aparar o FIM do item a cada tecla apaga o espaço
    // recém-digitado, e a palavra seguinte cola ("ClareamentoDental").
    expect(opcoes).toHaveValue("Clareamento Dental, Implantes");
  });

  it("grava a lista inteira e descarta só o vazio do fim", async () => {
    vi.mocked(updatePipelineConfig).mockClear();
    render(<PipelinesClient pipelines={[FUNIL_SEM_OPCOES]} podeEditarConfig />);

    const opcoes = screen.getByLabelText(/Opções do campo 1/i) as HTMLInputElement;
    // A vírgula final deixa um terceiro item vazio, que o input agora preserva.
    digitar(opcoes, "Dor, Orçamento,");
    fireEvent.click(screen.getByRole("button", { name: /Salvar vocabulário e campos/i }));

    // O save roda dentro de `startTransition`; o mock resolve num microtask.
    await vi.waitFor(() => expect(updatePipelineConfig).toHaveBeenCalledTimes(1));

    const patch = vi.mocked(updatePipelineConfig).mock.calls[0]?.[1];
    // O vazio morre no `handleSave` (o schema exige `label` não-vazio) e as
    // opções de verdade ficam. Um filtro no `onChange` faria a segunda opção
    // nunca chegar aqui.
    expect(patch?.fields?.[0]?.options?.map((o) => o.label)).toEqual(["Dor", "Orçamento"]);
  });

  it("grava cada opção aparada, com o espaço de dentro e sem o do fim", async () => {
    vi.mocked(updatePipelineConfig).mockClear();
    render(<PipelinesClient pipelines={[FUNIL_SEM_OPCOES]} podeEditarConfig />);

    const opcoes = screen.getByLabelText(/Opções do campo 1/i) as HTMLInputElement;
    // O espaço antes da vírgula sobrevive à digitação (a pessoa ainda pode
    // estar no meio da palavra); é o salvar que o apara.
    digitar(opcoes, "Clareamento Dental , Implantes ,");
    fireEvent.click(screen.getByRole("button", { name: /Salvar vocabulário e campos/i }));

    await vi.waitFor(() => expect(updatePipelineConfig).toHaveBeenCalledTimes(1));

    const patch = vi.mocked(updatePipelineConfig).mock.calls[0]?.[1];
    expect(patch?.fields?.[0]?.options).toEqual([
      { value: "Clareamento Dental", label: "Clareamento Dental" },
      { value: "Implantes", label: "Implantes" },
    ]);
  });
});

describe("escreveMostrarQuando: o item 'ainda não escolhi' não vira valor (porte do upstream #2793)", () => {
  it("escolher o item vazio do seletor de valor deixa a condição meio montada, e ela não grava", async () => {
    const { escreveMostrarQuando, normalizaMostrarQuando, SEM_VALOR_DA_CONDICAO } = await import(
      "./_client"
    );
    const meio = escreveMostrarQuando(
      { campo: "tipo", operador: "igual", valor: "Outro" },
      { valor: SEM_VALOR_DA_CONDICAO },
    );
    expect(meio).toEqual({ campo: "tipo", operador: "igual" });
    expect(normalizaMostrarQuando(meio)).toBeUndefined();
  });
});

describe("chave do campo (item 92 do lote 8)", () => {
  it("digitar a chave não remonta a linha: o mesmo input continua focado", () => {
    render(<PipelinesClient pipelines={[FUNIL_SEM_OPCOES]} podeEditarConfig />);
    const chave = screen.getByLabelText("Chave do campo 1") as HTMLInputElement;
    chave.focus();
    fireEvent.change(chave, { target: { value: `${chave.value}x` } });
    fireEvent.change(chave, { target: { value: `${chave.value}y` } });
    expect(screen.getByLabelText("Chave do campo 1")).toBe(chave);
    expect(document.activeElement).toBe(chave);
  });
});

/**
 * A TELA ABRE DOBRADA. A varredura visual de 01/12/2026 mediu 10.989 px de
 * altura com quatro funis, todos abertos e com todos os campos à mostra. Cada
 * funil vira uma linha; dentro dele, três blocos; e cada campo é uma linha que
 * abre para editar.
 */
describe("a tela das Etapas do funil abre dobrada", () => {
  const funis = () => Array.from(document.querySelectorAll<HTMLDetailsElement>("details[data-funil]"));
  const blocos = () => Array.from(document.querySelectorAll<HTMLDetailsElement>("details[data-bloco]"));
  const campos = () => Array.from(document.querySelectorAll<HTMLDetailsElement>("details[data-campo]"));
  const resumoDe = (linha: HTMLElement) => linha.querySelector(":scope > summary") as HTMLElement;

  it("com mais de um funil, cada um é uma linha fechada que diz quantas etapas e campos tem", () => {
    render(<PipelinesClient pipelines={[FUNIL, FUNIL_SEM_OPCOES]} podeEditarConfig />);

    expect(funis().map((f) => f.open)).toEqual([false, false]);
    const resumo = resumoDe(funis()[0]!);
    expect(within(resumo).getByRole("heading", { name: "Tratamentos" })).toBeTruthy();
    expect(resumo.textContent).toContain("3 etapas · 1 campo");
  });

  it("nenhum resumo leva elemento de bloco, e os títulos dos blocos seguem sendo títulos", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);

    expect(document.querySelectorAll("summary :is(div, p, h1, h2, h3, h4, h5, h6)")).toHaveLength(0);
    for (const nome of ["Etapas deste funil", "Para onde o card vai em cada passo", "Vocabulário e campos"]) {
      expect(screen.getByRole("heading", { name: nome, level: 3 }).closest("summary")).not.toBeNull();
    }
  });

  it("um funil só já vem aberto: não há o que escolher", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);
    expect(funis().map((f) => f.open)).toEqual([true]);
  });

  it("dentro do funil são três blocos fechados; quem não é admin vê dois", () => {
    const { unmount } = render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);
    expect(blocos().map((b) => b.dataset.bloco)).toEqual(["etapas", "mapeamento", "campos"]);
    expect(blocos().map((b) => b.open)).toEqual([false, false, false]);
    expect(blocos().map((b) => resumoDe(b).textContent)).toEqual([
      "Etapas deste funil",
      "Para onde o card vai em cada passo",
      "Vocabulário e campos",
    ]);
    unmount();

    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig={false} />);
    expect(blocos().map((b) => b.dataset.bloco)).toEqual(["etapas", "mapeamento"]);
  });

  it("cada campo é uma linha fechada com o rótulo e o tipo; o campo novo já vem aberto", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);

    expect(campos().map((c) => c.open)).toEqual([false]);
    const resumo = resumoDe(campos()[0]!);
    expect(resumo.textContent).toContain("Procedimentos de interesse");
    expect(resumo.textContent).toContain("Várias opções");
    expect(resumo.textContent).not.toContain("multiselect");

    fireEvent.click(screen.getByRole("button", { name: /Adicionar campo/i, hidden: true }));
    expect(campos().map((c) => c.open)).toEqual([false, true]);
    // O campo novo nasce com rótulo: a linha dele já tem nome.
    expect(resumoDe(campos()[1]!).textContent).toContain("Novo campo");
  });

  it("o link de um bloco para outro abre o bloco de destino, que estava fechado", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);
    const mapeamento = blocos().find((b) => b.dataset.bloco === "mapeamento")!;
    expect(mapeamento.open).toBe(false);

    fireEvent.click(screen.getByText("ver o mapeamento"));
    expect(mapeamento.open).toBe(true);
  });

  it("campo recusado ao salvar abre a linha dele, em vez de avisar sem dizer qual", () => {
    vi.mocked(toast.error).mockClear();
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);

    fireEvent.change(screen.getByLabelText("Rótulo do campo 1"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar vocabulário e campos/i, hidden: true }));

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(campos().map((c) => c.open)).toEqual([true]);
  });
});

describe("vocabulário do funil: o rótulo é o nome do campo", () => {
  it("cada campo responde pelo próprio rótulo — sem isso o leitor de tela anuncia cinco campos sem nome", () => {
    render(<PipelinesClient pipelines={[FUNIL]} podeEditarConfig />);
    const valor = (rotulo: string | RegExp) => (screen.getByLabelText(rotulo) as HTMLInputElement).value;
    expect(valor("Lead")).toBe("Paciente");
    expect(valor("Deal")).toBe("Tratamento");
    expect(valor("Won")).toBe("Fechado");
    expect(valor("Lost")).toBe("Perdido");
    expect(screen.getByLabelText(/^Motivos de perda/).tagName).toBe("INPUT");
  });

  it("dois funis na mesma tela não dividem o mesmo id", () => {
    render(<PipelinesClient pipelines={[FUNIL, { ...FUNIL_SEM_OPCOES, id: "22222222-2222-4222-8222-222222222222" }]} podeEditarConfig />);
    const ids = screen.getAllByLabelText("Lead").map((campo) => campo.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});
