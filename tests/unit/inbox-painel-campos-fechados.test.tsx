/**
 * O painel do contato das Conversas era uma coluna de quase quatro telas
 * (3.140 px medidos em 1440, com 26 campos e 12 atividades de prova). Dois
 * blocos faziam dois terços disso, e são os dois que este arquivo guarda:
 *
 *   - os campos do funil, todos abertos, um embaixo do outro: viram uma linha
 *     fechada que diz quantos estão preenchidos e abre o formulário de sempre;
 *   - a Atividade, com os 12 cartões abertos: mostra os 3 últimos e um botão.
 *
 * Fechar o formulário cria um risco que antes não existia: digitar, fechar e
 * esquecer de salvar. Por isso a linha avisa "não salvo".
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CRMSidePanel } from "@/components/inbox/CRMSidePanel";

type Conversa = React.ComponentProps<typeof CRMSidePanel>["conversation"];

const conversa = (contato: string) =>
  ({
    id: `cv-${contato}`,
    organization_id: "org-1",
    contact_id: contato,
    tags: [],
    contacts: { id: contato, display_name: "Fulana", name: null, phone_number: "5511999", tags: [] },
  }) as unknown as Conversa;

/** `Campo 1` … `Campo N`, todos de texto. */
const campos = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ key: `c${i}`, label: `Campo ${i + 1}`, type: "text" as const }));

function negocio(fieldDefs: unknown[], valores: Record<string, unknown>) {
  return {
    id: "l-1",
    title: "Negócio existente",
    status: "open",
    value_cents: 10_000,
    currency: "BRL",
    updated_at: "2026-08-01T00:00:00Z",
    pipeline_id: "p-1",
    custom_fields: valores,
    field_defs: fieldDefs,
  };
}

const atividades = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `a-${i}`,
    type: "note_added",
    source_module: "crm",
    performed_at: new Date(Date.UTC(2026, 10, 30 - i, 12)).toISOString(),
    payload: {},
    reason: null,
    actor_kind: "user",
    performed_by_name: "Ana Souza",
  }));

const resposta = (leads: unknown[], activities: unknown[] = []) => ({
  data: { leads, orders: [], activities, demandas: [] },
});

const get = vi.fn();
const patch = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => get(...args),
    post: vi.fn(),
    patch: (...args: unknown[]) => patch(...args),
  },
}));
vi.mock("@/hooks/pipelines/useDefaultPipeline", () => ({
  useDefaultPipeline: () => ({ data: null, isError: false, isLoading: false }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/hooks/inbox/useConversationTags", () => ({
  useUpdateConversationTags: () => ({ mutate: vi.fn(), isPending: false }),
  useConversationTagVocabulary: () => ({ data: [] }),
}));
vi.mock("@/hooks/contacts/useContactTagVocabulary", () => ({
  useContactTagVocabulary: () => ({ data: [] }),
}));
vi.mock("@/hooks/contacts/useUpdateContact", () => ({
  useUpdateContact: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({ useAuth: () => ({ user: { support: null } }) }));

function montar(conversation: Conversa = conversa("c-1")) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const arvore = (c: Conversa) => (
    <QueryClientProvider client={client}>
      <CRMSidePanel conversation={c} />
    </QueryClientProvider>
  );
  const { rerender } = render(arvore(conversation));
  return { trocarPara: (c: Conversa) => rerender(arvore(c)) };
}

const linhaDosCampos = async () => (await screen.findByTestId("inbox-campos-do-funil")) as HTMLDetailsElement;
const resumo = (linha: HTMLElement) => linha.querySelector("summary")!.textContent ?? "";

beforeEach(() => {
  get.mockReset();
  patch.mockReset();
  patch.mockResolvedValue({ data: {} });
});
afterEach(() => {
  cleanup();
});

describe("painel do contato — campos do funil numa linha fechada", () => {
  it("com muitos campos o formulário começa fechado e a linha diz quantos estão preenchidos", async () => {
    get.mockResolvedValue(resposta([negocio(campos(6), { c0: "a", c1: "b" })]));
    montar();
    const linha = await linhaDosCampos();
    expect(linha.open).toBe(false);
    expect(resumo(linha)).toContain("Campos");
    expect(resumo(linha)).toContain("2 de 6 preenchidos");
  });

  it("com até 4 campos começa aberto: fechar dois campos custaria um clique à toa", async () => {
    get.mockResolvedValue(resposta([negocio(campos(4), { c0: "a" })]));
    montar();
    const linha = await linhaDosCampos();
    expect(linha.open).toBe(true);
    expect(resumo(linha)).toContain("1 de 4 preenchidos");
  });

  it("⭐ o formulário fechado continua na tela, com o que já estava gravado", async () => {
    get.mockResolvedValue(resposta([negocio(campos(6), { c0: "ACME" })]));
    montar();
    const linha = await linhaDosCampos();
    expect((within(linha).getByLabelText("Campo 1") as HTMLInputElement).value).toBe("ACME");
    expect(within(linha).getByRole("button", { name: "Salvar" })).toBeTruthy();
  });

  it("vazio não conta como preenchido; zero e 'não' contam", async () => {
    get.mockResolvedValue(
      resposta([negocio(campos(6), { c0: "", c1: null, c2: [], c3: "   ", c4: 0, c5: false })]),
    );
    montar();
    expect(resumo(await linhaDosCampos())).toContain("2 de 6 preenchidos");
  });

  it("campo escondido pela condição não entra na conta", async () => {
    const defs = [
      ...campos(5),
      { key: "extra", label: "Extra", type: "text" as const, mostrar_quando: { campo: "c0", igual: "sim" } },
    ];
    get.mockResolvedValue(resposta([negocio(defs, { c0: "não", extra: "guardado" })]));
    montar();
    expect(resumo(await linhaDosCampos())).toContain("1 de 5 preenchidos");
  });

  it("⭐ mexer num campo avisa 'não salvo' na linha, e salvar tira o aviso", async () => {
    get.mockResolvedValue(resposta([negocio(campos(6), { c0: "a" })]));
    montar();
    const linha = await linhaDosCampos();
    linha.open = true;
    expect(resumo(linha)).not.toContain("não salvo");

    await userEvent.type(within(linha).getByLabelText("Campo 2"), "novo");
    expect(resumo(linha)).toContain("não salvo");
    expect(resumo(linha)).toContain("2 de 6 preenchidos");

    await userEvent.click(within(linha).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    await waitFor(() => expect(resumo(linha)).not.toContain("não salvo"));
  });

  it("digitar e apagar num campo vazio não avisa 'não salvo' (o campo voltou a ser o que era)", async () => {
    get.mockResolvedValue(resposta([negocio(campos(6), { c0: "a" })]));
    montar();
    const linha = await linhaDosCampos();
    linha.open = true;
    const campo = within(linha).getByLabelText("Campo 2");
    await userEvent.type(campo, "novo");
    expect(resumo(linha)).toContain("não salvo");
    await userEvent.clear(campo);
    expect(resumo(linha)).not.toContain("não salvo");
    expect(resumo(linha)).toContain("1 de 6 preenchidos");
  });

  it("o aviso mora numa região viva que já está na tela: leitor de tela anuncia quando ele aparece", async () => {
    get.mockResolvedValue(resposta([negocio(campos(6), { c0: "a" })]));
    montar();
    const linha = await linhaDosCampos();
    linha.open = true;
    // A região existe ANTES do aviso: região que nasce junto com o texto não é anunciada.
    const regiao = linha.querySelector("summary [aria-live]") as HTMLElement;
    expect(regiao).not.toBeNull();
    expect(regiao.getAttribute("aria-live")).toBe("polite");
    expect(regiao.textContent).toBe("");
    await userEvent.type(within(linha).getByLabelText("Campo 2"), "novo");
    expect(regiao.textContent).toBe("não salvo");
  });

  it("o Salvar dos campos não trava a altura em 28 px: vale a altura de toque do botão pequeno", async () => {
    get.mockResolvedValue(resposta([negocio(campos(6), { c0: "a" })]));
    montar();
    const linha = await linhaDosCampos();
    linha.open = true;
    const salvar = within(linha).getByRole("button", { name: "Salvar" });
    expect(salvar.className).not.toMatch(/(^|\s)h-7(\s|$)/);
    expect(salvar.className).toMatch(/(^|\s)h-11(\s|$)/);
  });
});

describe("painel do contato — Atividade mostra as 3 últimas", () => {
  const lista = async () => await screen.findByTestId("inbox-atividade");
  const itens = (raiz: HTMLElement) => within(raiz).queryAllByRole("listitem");
  const verMais = (raiz: HTMLElement) => within(raiz).queryByRole("button", { name: /^Ver mais/ });

  it("com 12 atividades mostra 3 e o botão diz quantas faltam", async () => {
    get.mockResolvedValue(resposta([], atividades(12)));
    montar();
    const raiz = await lista();
    await waitFor(() => expect(itens(raiz)).toHaveLength(3));
    expect(verMais(raiz)?.textContent).toBe("Ver mais 9");
  });

  it("o clique traz todas, o botão some e o foco vai para a primeira que entrou", async () => {
    get.mockResolvedValue(resposta([], atividades(12)));
    montar();
    const raiz = await lista();
    await waitFor(() => expect(verMais(raiz)).toBeTruthy());
    await userEvent.click(verMais(raiz)!);
    expect(itens(raiz)).toHaveLength(12);
    expect(verMais(raiz)).toBeNull();
    expect(document.activeElement).toBe(itens(raiz)[3]);
  });

  it("com 3 ou menos não há botão", async () => {
    get.mockResolvedValue(resposta([], atividades(3)));
    montar();
    const raiz = await lista();
    await waitFor(() => expect(itens(raiz)).toHaveLength(3));
    expect(verMais(raiz)).toBeNull();
  });

  it("outro contato volta a mostrar 3", async () => {
    get.mockResolvedValue(resposta([], atividades(12)));
    const { trocarPara } = montar();
    const raiz = await lista();
    await waitFor(() => expect(verMais(raiz)).toBeTruthy());
    await userEvent.click(verMais(raiz)!);
    expect(itens(raiz)).toHaveLength(12);

    trocarPara(conversa("c-2"));
    await waitFor(() => expect(itens(screen.getByTestId("inbox-atividade"))).toHaveLength(3));
  });
});
