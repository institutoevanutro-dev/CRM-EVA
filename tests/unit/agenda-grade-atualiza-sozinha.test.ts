/**
 * A grade da Agenda relê sozinha a cada 30 s com a aba visível (migration 0447):
 * a recepção vê "Em atendimento" aparecer sem recarregar. Com a aba escondida,
 * não relê (refetchIntervalInBackground fica false).
 *
 * A tela fica aberta o dia todo: uma releitura que falha com a grade já
 * desenhada não pode virar toast a cada 30 s (a janela de deploy dá 500 por
 * instantes). O aviso fica para quando não há nada na tela.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const opcoes: Record<string, unknown>[] = [];
let emCache: unknown;
vi.mock("@tanstack/react-query", () => ({
  useQuery: (o: Record<string, unknown>) => {
    opcoes.push(o);
    return { data: undefined };
  },
  useQueryClient: () => ({ getQueryData: () => emCache }),
}));
const showApiError = vi.fn();
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError }));
vi.mock("@/lib/api/client", () => ({
  apiClient: { get: () => Promise.reject(new Error("503")) },
}));

const { useAgendamentos } = await import("@/hooks/agenda/useAgendamentos");
const RECORTE = { de: "2026-12-01T03:00:00.000Z", ate: "2026-12-08T03:00:00.000Z" };

describe("useAgendamentos", () => {
  beforeEach(() => showApiError.mockClear());

  it("relê a cada 30 s e não em segundo plano", () => {
    useAgendamentos(RECORTE);
    expect(opcoes.at(-1)).toMatchObject({ refetchInterval: 30_000 });
    expect(opcoes.at(-1)?.refetchIntervalInBackground).not.toBe(true);
  });

  it("releitura que falha com a grade já desenhada não mostra toast", async () => {
    emCache = [];
    useAgendamentos(RECORTE);
    const queryFn = opcoes.at(-1)?.queryFn as () => Promise<unknown>;
    await expect(queryFn()).rejects.toThrow("503");
    expect(showApiError).not.toHaveBeenCalled();
  });

  it("primeira leitura que falha, sem nada na tela, mostra o toast", async () => {
    emCache = undefined;
    useAgendamentos(RECORTE);
    const queryFn = opcoes.at(-1)?.queryFn as () => Promise<unknown>;
    await expect(queryFn()).rejects.toThrow("503");
    expect(showApiError).toHaveBeenCalledTimes(1);
  });
});
