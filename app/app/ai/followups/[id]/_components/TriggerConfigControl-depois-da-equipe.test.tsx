/**
 * O INTERRUPTOR «Só quando a última mensagem foi de alguém da equipe» NO
 * GATILHO DE SILÊNCIO (`params.so_depois_da_equipe`).
 *
 * Prova-se o CONTRATO da tela em jsdom: o interruptor só existe no gatilho de
 * silêncio, mostra o valor salvo, e o salvamento envia exatamente o que a tela
 * mostra — ligado grava `true`, desligado TIRA a chave (ausente é o
 * comportamento de antes, e é o que o schema estrito espera). Quem decide quem
 * entra é a varredura: `lib/followup/silencio-depois-da-equipe.test.ts`.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getMock = vi.fn();
const patchMock = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...a: unknown[]) => getMock(...a),
    patch: (...a: unknown[]) => patchMock(...a),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));

import { toast } from "sonner";

import { type FollowupFlowDetailRow, useFollowupFlow } from "@/hooks/followup/useFollowupFlow";

import { TriggerConfigControl } from "./TriggerConfigControl";

const ROTULO = "Só quando a última mensagem foi de alguém da equipe";

/** Identificador SINTÉTICO — fixture nunca copia id do banco. */
const FLUXO = "88888888-8888-4888-8888-888888888888";

const SILENCIO = { kind: "silence", params: { threshold_minutes: 2880, segments: ["retomar"] } };

function montar(triggerConfig: Record<string, unknown>, handoffPolicy?: "pause" | "cancel" | "allow") {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } } });
  return render(
    <QueryClientProvider client={cliente}>
      <TriggerConfigControl flowId={FLUXO} triggerConfig={triggerConfig} handoffPolicy={handoffPolicy} />
    </QueryClientProvider>,
  );
}

/** Abre o painel, confere o estado mostrado, mexe no interruptor e salva; devolve os `params` enviados. */
async function alternarESalvar(
  triggerConfig: Record<string, unknown>,
  mostrado: "checked" | "unchecked",
): Promise<Record<string, unknown>> {
  const user = userEvent.setup();
  montar(triggerConfig);
  await user.click(screen.getByTestId("trigger-config-button"));
  expect(screen.getByLabelText(ROTULO)).toHaveAttribute("data-state", mostrado);
  await user.click(screen.getByLabelText(ROTULO));
  await user.click(screen.getByTestId("trigger-config-save"));
  await waitFor(() => expect(patchMock).toHaveBeenCalledTimes(1));
  const [, body] = patchMock.mock.calls[0]!;
  // Sem a regra da equipe na tela (prop ausente), o patch leva só o gatilho.
  expect(Object.keys(body as object)).toEqual(["trigger_config"]);
  return (body as { trigger_config: { params: Record<string, unknown> } }).trigger_config.params;
}

beforeEach(() => {
  vi.clearAllMocks();
  getMock.mockResolvedValue({ data: [] });
  patchMock.mockResolvedValue({ data: { id: FLUXO } });
});

describe("gatilho de silêncio · só depois da equipe", () => {
  it("aparece desligado sem o parâmetro; ligar e salvar grava `true` sem perder os outros campos", async () => {
    const params = await alternarESalvar(SILENCIO, "unchecked");
    expect(params).toEqual({ threshold_minutes: 2880, segments: ["retomar"], so_depois_da_equipe: true });
  });

  it("o valor salvo aparece ligado; desligar e salvar TIRA a chave", async () => {
    const params = await alternarESalvar({ ...SILENCIO, params: { ...SILENCIO.params, so_depois_da_equipe: true } }, "checked");
    expect(params).toEqual({ threshold_minutes: 2880, segments: ["retomar"] });
  });

  it("ligado com «Pausar quando a equipe assume» avisa; com «Seguir mesmo com a equipe atendendo», não", async () => {
    const user = userEvent.setup();
    const ligado = { ...SILENCIO, params: { ...SILENCIO.params, so_depois_da_equipe: true } };
    const { unmount } = montar(ligado, "pause");
    await user.click(screen.getByTestId("trigger-config-button"));
    expect(screen.getByTestId("aviso-so-depois-da-equipe")).toHaveTextContent("Seguir mesmo com a equipe atendendo");
    unmount();

    montar(ligado, "allow");
    await user.click(screen.getByTestId("trigger-config-button"));
    expect(screen.queryByTestId("aviso-so-depois-da-equipe")).toBeNull();
  });

  it("com «Pausar», ligar o filtro faz o botão levar a regra junto: um PATCH com os dois campos, e nada do que foi editado se perde", async () => {
    const LINHA: FollowupFlowDetailRow = {
      id: FLUXO,
      name: "Retomar atendidos",
      status: "active",
      active_version_id: null,
      draft_graph: null,
      handoff_policy: "pause",
      trigger_config: SILENCIO,
      send_window: null,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
      versions_count: 1,
      previous_version_id: null,
    };
    // A rota grava o patch e devolve a linha inteira, como o `select` do PATCH.
    patchMock.mockImplementation(async (_url: unknown, body: object) => ({ data: { ...LINHA, ...body } }));
    // A ligação da tela: a barra e o gatilho leem o fluxo do mesmo cache (FlowCanvas → PublishBar).
    function Tela() {
      const { data } = useFollowupFlow(FLUXO, { initialData: LINHA });
      return (
        <>
          <span data-testid="regra-da-barra">{data!.handoff_policy}</span>
          <TriggerConfigControl flowId={FLUXO} triggerConfig={data!.trigger_config} handoffPolicy={data!.handoff_policy} />
        </>
      );
    }
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={cliente}>
        <Tela />
      </QueryClientProvider>,
    );

    await user.click(screen.getByTestId("trigger-config-button"));
    const minutos = screen.getByLabelText("Minutos de silêncio");
    await user.clear(minutos);
    await user.type(minutos, "1440");
    expect(screen.getByTestId("trigger-config-save")).toHaveTextContent("Salvar gatilho");
    await user.click(screen.getByLabelText(ROTULO));

    expect(screen.getByTestId("trigger-config-save")).toHaveTextContent("Salvar e passar a «Seguir mesmo com a equipe atendendo»");
    expect(screen.getByTestId("aviso-so-depois-da-equipe")).toHaveTextContent("Ao salvar, o fluxo passa a «Seguir mesmo com a equipe atendendo»");
    await user.click(screen.getByTestId("trigger-config-save"));

    await waitFor(() => expect(screen.getByTestId("regra-da-barra")).toHaveTextContent("allow"));
    expect(patchMock).toHaveBeenCalledTimes(1);
    expect(patchMock).toHaveBeenCalledWith(`/api/v1/ai/followup-flows/${FLUXO}`, {
      trigger_config: { kind: "silence", params: { threshold_minutes: 1440, segments: ["retomar"], so_depois_da_equipe: true } },
      handoff_policy: "allow",
    });

    // Reaberto, o painel mostra o que foi editado, e com «Seguir» o botão volta ao normal.
    await user.click(screen.getByTestId("trigger-config-button"));
    expect(screen.getByLabelText("Minutos de silêncio")).toHaveValue(1440);
    expect(screen.getByLabelText(ROTULO)).toHaveAttribute("data-state", "checked");
    expect(screen.queryByTestId("aviso-so-depois-da-equipe")).toBeNull();
    expect(screen.getByTestId("trigger-config-save")).toHaveTextContent("Salvar gatilho");
  });

  it("a combinação já gravada (nada editado): o botão fica ativo, leva a regra junto e o aviso diz que a regra mudou", async () => {
    const user = userEvent.setup();
    const ligado = { ...SILENCIO, params: { ...SILENCIO.params, so_depois_da_equipe: true } };
    montar(ligado, "pause");
    await user.click(screen.getByTestId("trigger-config-button"));
    const salvar = screen.getByTestId("trigger-config-save");
    expect(salvar).toBeEnabled();
    expect(salvar).toHaveTextContent("Salvar e passar a «Seguir mesmo com a equipe atendendo»");
    await user.click(salvar);
    await waitFor(() => expect(patchMock).toHaveBeenCalledTimes(1));
    expect(patchMock).toHaveBeenCalledWith(`/api/v1/ai/followup-flows/${FLUXO}`, { trigger_config: ligado, handoff_policy: "allow" });
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Gatilho salvo; o fluxo agora segue mesmo com a equipe atendendo."),
    );
  });

  it("sem a combinação e sem edição, o botão segue desativado", async () => {
    const user = userEvent.setup();
    montar(SILENCIO, "pause");
    await user.click(screen.getByTestId("trigger-config-button"));
    expect(screen.getByTestId("trigger-config-save")).toBeDisabled();
  });

  it("não existe fora do gatilho de silêncio", async () => {
    const user = userEvent.setup();
    montar({ kind: "manual" });
    await user.click(screen.getByTestId("trigger-config-button"));
    expect(screen.queryByLabelText(ROTULO)).toBeNull();
  });
});
