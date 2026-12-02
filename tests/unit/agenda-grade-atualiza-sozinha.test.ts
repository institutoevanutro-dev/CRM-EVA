/**
 * A grade da Agenda relê sozinha a cada 30 s com a aba visível (migration 0447):
 * a recepção vê "Em atendimento" aparecer sem recarregar. Com a aba escondida,
 * não relê (refetchIntervalInBackground fica false).
 */
import { describe, expect, it, vi } from "vitest";

const opcoes: Record<string, unknown>[] = [];
vi.mock("@tanstack/react-query", () => ({
  useQuery: (o: Record<string, unknown>) => {
    opcoes.push(o);
    return { data: undefined };
  },
}));

const { useAgendamentos } = await import("@/hooks/agenda/useAgendamentos");

describe("useAgendamentos", () => {
  it("relê a cada 30 s e não em segundo plano", () => {
    useAgendamentos({ de: "2026-12-01T03:00:00.000Z", ate: "2026-12-08T03:00:00.000Z" });
    expect(opcoes.at(-1)).toMatchObject({ refetchInterval: 30_000 });
    expect(opcoes.at(-1)?.refetchIntervalInBackground).not.toBe(true);
  });
});
