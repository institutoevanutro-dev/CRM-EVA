/**
 * O INTERRUPTOR «Seguir no horário mesmo se o lead responder» (`ignore_reply`).
 *
 * Prova o contrato da tela: o interruptor grava `ignore_reply: true`, é
 * exclusivo com «Cancelar se o lead responder» (ligar um desliga o outro, e o
 * fio nunca leva os dois) e não aparece na falta confirmada, onde cancelar é
 * travado. O comportamento do motor é medido em
 * `lib/followup/resposta-nao-muda-o-fluxo.test.ts`.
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

import { TriggerConfigControl } from "./TriggerConfigControl";

function cliente() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
}

/** Identificadores SINTÉTICOS — fixture nunca copia id do banco. */
const FLUXO = "66666666-6666-4666-8666-666666666666";
const TIPO_DE_COMPROMISSO = "77777777-7777-4777-8777-777777777777";
const ETAPA = "88888888-8888-4888-8888-888888888888";

function montar(triggerConfig: Record<string, unknown>) {
  return render(
    <QueryClientProvider client={cliente()}>
      <TriggerConfigControl flowId={FLUXO} triggerConfig={triggerConfig} />
    </QueryClientProvider>,
  );
}

async function abrirPainel(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByTestId("trigger-config-button"));
  return screen.getByTestId("trigger-config-panel");
}

function configEnviado(): Record<string, unknown> {
  expect(patchMock).toHaveBeenCalledTimes(1);
  const [, body] = patchMock.mock.calls[0]!;
  return (body as { trigger_config: Record<string, unknown> }).trigger_config;
}

beforeEach(() => {
  vi.clearAllMocks();
  getMock.mockImplementation(async (url: string) =>
    String(url).includes("agenda/tipos") ? { data: [{ id: TIPO_DE_COMPROMISSO, name: "Avaliação" }] } : { data: [] },
  );
  patchMock.mockResolvedValue({ data: { id: FLUXO } });
});

describe("gatilho · seguir no horário mesmo se o lead responder", () => {
  it("ligar grava `ignore_reply: true` e nada de cancelar", async () => {
    const user = userEvent.setup();
    montar({ kind: "stage_change", params: { stage_id: ETAPA } });
    await abrirPainel(user);

    await user.click(screen.getByLabelText("Seguir no horário mesmo se o lead responder"));
    await user.click(screen.getByTestId("trigger-config-save"));

    await waitFor(() => expect(patchMock).toHaveBeenCalled());
    expect(configEnviado()).toEqual({ kind: "stage_change", params: { stage_id: ETAPA }, ignore_reply: true });
  });

  it("é exclusivo com cancelar: ligar um desliga o outro", async () => {
    const user = userEvent.setup();
    montar({ kind: "stage_change", params: { stage_id: ETAPA }, cancel_on_reply: true });
    await abrirPainel(user);

    await user.click(screen.getByLabelText("Seguir no horário mesmo se o lead responder"));
    expect(screen.getByLabelText("Cancelar se o lead responder")).toHaveAttribute("data-state", "unchecked");
    await user.click(screen.getByTestId("trigger-config-save"));

    await waitFor(() => expect(patchMock).toHaveBeenCalled());
    const config = configEnviado();
    expect(config.ignore_reply).toBe(true);
    expect(config).not.toHaveProperty("cancel_on_reply");
  });

  it("não aparece na falta confirmada, onde cancelar é travado", async () => {
    const user = userEvent.setup();
    montar({ kind: "appointment_no_show", params: {} });
    await abrirPainel(user);

    expect(screen.queryByLabelText("Seguir no horário mesmo se o lead responder")).toBeNull();
  });
});
