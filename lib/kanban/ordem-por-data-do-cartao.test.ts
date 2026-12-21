import { describe, expect, it } from "vitest";

import { buildCardInput, ordenaPorDataDoCartao } from "./card-state";
import type { Lead } from "@/lib/types/leads";

const lead = (id: string, last_activity_at: string | null, created_at: string) =>
  ({ id, last_activity_at, created_at }) as Lead;

describe("ordem da coluna = data do 'há X dias'", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const ha21 = lead("a", "2026-11-19T12:00:00Z", "2026-10-01T00:00:00Z");
  const ha8 = lead("b", "2026-12-02T12:00:00Z", "2026-10-01T00:00:00Z");
  const semAtividade = lead("c", null, "2026-12-09T12:00:00Z"); // há 1 dia, pela criação

  it("mais recente em cima", () => {
    const ids = [ha21, ha8, semAtividade].sort(ordenaPorDataDoCartao).map((l) => l.id);
    expect(ids).toEqual(["c", "b", "a"]);
  });

  it("segue exatamente a idade mostrada no card", () => {
    const ordenados = [ha21, semAtividade, ha8].sort(ordenaPorDataDoCartao);
    const horas = ordenados.map(
      (l) => buildCardInput(l, { stageName: "X", now } as never).hoursInStage as number,
    );
    expect(horas).toEqual([...horas].sort((x, y) => x - y));
  });
});
