/**
 * O filtro "Tipo de uso" oferecia uma lista fixa, quase toda de nomes que
 * `llm_calls.purpose` não tem (`sentiment_check`, `embed_chunk`...), e sem os que
 * tem (`agent_turn`, `stage_classifier`...): escolher um desses nomes inexistentes
 * devolvia zero, e a tela
 * mentia por omissão. As opções agora são os purposes que de fato aparecem no
 * período, com o rótulo do registro de pontos.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { IdiomaProvider } from "@/lib/i18n/IdiomaProvider";
import { ultimosDiasUtc } from "@/lib/periodo/ultimos-dias-utc";
import type { UsagePayload } from "@/lib/ai/usage/aggregate";

import { UsageFilters } from "./UsageFilters";
import { UsageDashboardClient } from "@/app/app/ai/usage/_client";

const substituir = vi.fn();
let busca = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: substituir }),
  useSearchParams: () => new URLSearchParams(busca),
}));

// O painel faz duas consultas: a da tela (com o filtro) e a das opções (sem o
// filtro de tipo). A da tela fica carregando para o teste não desenhar gráfico.
vi.mock("@/hooks/ai/useAiUsage", () => ({
  useAiUsage: (f: { invocation_kind?: string }) =>
    f.invocation_kind
      ? { isLoading: true, data: undefined }
      : {
          isLoading: false,
          data: { by_kind: { agent_turn: 10, stage_classifier: 4 } } as unknown as UsagePayload,
        },
}));

beforeAll(() => {
  // Radix Select usa pointer capture e scrollIntoView; o jsdom não tem nenhum.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  substituir.mockClear();
  busca = "";
});

const usuario = () => userEvent.setup({ delay: null });
const TETO_MS = 30_000;
const LEGADOS = ["sentiment_check", "embed_chunk", "embed_query", "intent_classify"];

async function opcoesDoTipo(user: ReturnType<typeof usuario>): Promise<string[]> {
  const gatilhos = screen.getAllByRole("combobox");
  await user.click(gatilhos[1]!);
  return within(screen.getByRole("listbox"))
    .getAllByRole("option")
    .map((o) => o.textContent ?? "");
}

describe("UsageFilters: Tipo de uso", () => {
  it("oferece os purposes do período com o rótulo do registro, e nenhum legado", { timeout: TETO_MS }, async () => {
    const user = usuario();
    render(
      <UsageFilters
        agents={[]}
        kinds={["stage_classifier", "agent_turn", "purpose_sem_registro"]}
        initial={{}}
      />,
    );

    const opcoes = await opcoesDoTipo(user);
    expect(opcoes).toEqual([
      "Todos",
      "Identificar a etapa do lead",
      "purpose_sem_registro",
      "Responder o cliente",
    ]);
    for (const legado of LEGADOS) expect(opcoes).not.toContain(legado);
  });

  it("o valor escolhido é o purpose cru, e vai para a URL que alimenta a rota", { timeout: TETO_MS }, async () => {
    const user = usuario();
    render(<UsageFilters agents={[]} kinds={["stage_classifier", "agent_turn"]} initial={{}} />);

    await opcoesDoTipo(user);
    await user.click(screen.getByRole("option", { name: "Identificar a etapa do lead" }));

    await vi.waitFor(() => expect(substituir).toHaveBeenCalled(), { timeout: 2_000 });
    expect(substituir.mock.calls.at(-1)?.[0]).toBe("?invocation_kind=stage_classifier");
  });

  it("traduz o rótulo para espanhol", { timeout: TETO_MS }, async () => {
    const user = usuario();
    render(
      <IdiomaProvider locale="es">
        <UsageFilters agents={[]} kinds={["agent_turn"]} initial={{}} />
      </IdiomaProvider>,
    );

    expect(await opcoesDoTipo(user)).toEqual(["Todos", "Responder al cliente"]);
  });

  it("um purpose escolhido que não está no período continua visível, cru", { timeout: TETO_MS }, async () => {
    const user = usuario();
    render(<UsageFilters agents={[]} kinds={["agent_turn"]} initial={{ invocation_kind: "sentiment_check" }} />);

    expect(await opcoesDoTipo(user)).toEqual(["Todos", "Responder o cliente", "sentiment_check"]);
  });
});

describe("UsageFilters: na barra comum, com o período num botão", () => {
  const escolher = async (user: ReturnType<typeof usuario>, filtro: string, opcao: string) => {
    await user.click(screen.getByRole("combobox", { name: filtro }));
    await user.click(screen.getByRole("option", { name: opcao }));
  };
  const ultimaUrl = async () => {
    await vi.waitFor(() => expect(substituir).toHaveBeenCalled(), { timeout: 2_000 });
    return substituir.mock.calls.at(-1)?.[0];
  };

  it("abre com Nome: valor em cada filtro, sem datas na tela e sem Limpar filtros", { timeout: TETO_MS }, () => {
    render(<UsageFilters agents={[{ id: "a1", name: "Clara" }]} kinds={[]} initial={{}} />);

    const barra = screen.getByRole("group", { name: "Filtros" });
    const textoDe = (nome: string) => {
      const filtro = screen.getByRole("combobox", { name: nome });
      expect(barra.contains(filtro)).toBe(true);
      return filtro.textContent;
    };
    expect(textoDe("Agente")).toBe("Agente: Todos");
    expect(textoDe("Tipo de uso")).toBe("Tipo de uso: Todos");
    // Sem datas na URL a rota lê os últimos 30 dias: é o que o botão diz.
    expect(textoDe("Período")).toBe("Período: Últimos 30 dias");
    expect(screen.queryByLabelText("Data inicial")).toBeNull();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
  });

  it("Últimos 7 dias manda para a URL os 7 dias que terminam hoje, em UTC", { timeout: TETO_MS }, async () => {
    const user = usuario();
    render(<UsageFilters agents={[]} kinds={[]} initial={{}} />);

    await escolher(user, "Período", "Últimos 7 dias");
    const { de, ate } = ultimosDiasUtc(7);
    expect(await ultimaUrl()).toBe(`?from=${de}&to=${ate}`);
  });

  it("voltar a Últimos 30 dias tira as datas da URL: é a leitura de abertura", { timeout: TETO_MS }, async () => {
    const { de, ate } = ultimosDiasUtc(7);
    busca = `from=${de}&to=${ate}`;
    const user = usuario();
    render(<UsageFilters agents={[]} kinds={[]} initial={{ from: de, to: ate }} />);
    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe("Período: Últimos 7 dias");

    await escolher(user, "Período", "Últimos 30 dias");
    expect(await ultimaUrl()).toBe("?");
  });

  it("datas que não são atalho abrem em Outro período, e mudar uma data vai para a URL", { timeout: TETO_MS }, async () => {
    render(<UsageFilters agents={[]} kinds={[]} initial={{ from: "2026-01-01", to: "2026-01-31" }} />);
    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe("Período: Outro período");
    expect((screen.getByLabelText("Data inicial") as HTMLInputElement).value).toBe("2026-01-01");

    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-01-20" } });
    expect(await ultimaUrl()).toBe("?from=2026-01-01&to=2026-01-20");
  });

  it("Limpar filtros aparece com filtro ligado e volta tudo à abertura", { timeout: TETO_MS }, async () => {
    busca = "invocation_kind=agent_turn";
    const user = usuario();
    render(<UsageFilters agents={[]} kinds={["agent_turn"]} initial={{ invocation_kind: "agent_turn" }} />);

    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await ultimaUrl()).toBe("?");
    expect(screen.getByRole("combobox", { name: "Tipo de uso" }).textContent).toBe("Tipo de uso: Todos");
  });
});

describe("UsageDashboardClient: as opções não encolhem ao filtrar", () => {
  it("com um tipo escolhido, os outros tipos do período continuam oferecidos", { timeout: TETO_MS }, async () => {
    busca = "invocation_kind=stage_classifier";
    const user = usuario();
    render(<UsageDashboardClient agents={[]} initial={{ invocation_kind: "stage_classifier" }} />);

    expect(await opcoesDoTipo(user)).toEqual([
      "Todos",
      "Identificar a etapa do lead",
      "Responder o cliente",
    ]);
  });
});
