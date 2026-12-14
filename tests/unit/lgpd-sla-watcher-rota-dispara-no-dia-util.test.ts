// @vitest-environment node
/**
 * A ROTA do watcher de SLA dispara no dia útil do limiar — o comportamento, não
 * o símbolo (#2346).
 *
 * `lgpd-limiar-do-watcher.test.ts` prova a função e confere o FONTE da rota por
 * texto; neutralizar a guarda do laço ou ignorar o fuso da organização deixaria
 * aquele arquivo verde. Este chama o `GET` com o banco em dublê e conta quantos
 * alarmes saíram.
 *
 * Portado do projeto original (DeskcommCRM, PR #5986 de webtecnica); o caso de
 * Portugal virou o caso do fuso, que é o que o fork conta por organização.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/v1/cron/lgpd-sla-watcher/route";

const { triggerSlaAlarm, audit, banco } = vi.hoisted(() => ({
  triggerSlaAlarm: vi.fn(),
  audit: vi.fn(),
  banco: { linhas: [] as unknown[] },
}));

vi.mock("@/lib/env", () => ({ env: { INTERNAL_CRON_SECRET: "segredo-de-teste" } }));
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => audit(...a) }));
vi.mock("@/lib/branding/saida", () => ({ marcaDaSaida: async () => ({}) }));
vi.mock("@/lib/lgpd/sla-alarm", () => ({
  triggerSlaAlarm: (...a: unknown[]) => triggerSlaAlarm(...a),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    const consulta = {
      select: () => consulta,
      not: () => consulta,
      or: () => consulta,
      limit: async () => ({ data: banco.linhas, error: null }),
    };
    return { from: () => consulta };
  },
}));

const pedido = (id: string, recebidoEm: string, tipo: string, timezone: string) => ({
  id,
  organization_id: `org-${id}`,
  request_type: tipo,
  received_at: recebidoEm,
  organizations: { dpo_email: "dpo@exemplo.test", display_name: "Org", timezone },
});

async function rodarEm(quando: string) {
  vi.setSystemTime(new Date(`${quando}T12:00:00.000Z`));
  const res = await GET(
    new NextRequest("http://localhost/api/v1/cron/lgpd-sla-watcher", {
      headers: { authorization: "Bearer segredo-de-teste" },
    }),
  );
  const corpo = (await res.json()) as { data: { below_threshold: number; alarmed: number } };
  return { corpo: corpo.data, disparados: triggerSlaAlarm.mock.calls.map((c) => c[0].request.id) };
}

describe("rota lgpd-sla-watcher: o alarme sai no dia útil do limiar (#2346)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    triggerSlaAlarm.mockReset().mockResolvedValue({ alarmed: true });
    audit.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("data_request de 10/11/2026: domingo 15/11 não dispara nem audita; 17/11 dispara", async () => {
    banco.linhas = [pedido("dr", "2026-11-10T15:00:00.000Z", "data_request", "America/Sao_Paulo")];

    const cedo = await rodarEm("2026-11-15");
    expect(cedo.disparados).toEqual([]);
    expect(cedo.corpo).toMatchObject({ below_threshold: 1, alarmed: 0 });
    expect(audit).not.toHaveBeenCalled();

    const noDia = await rodarEm("2026-11-17");
    expect(noDia.disparados).toEqual(["dr"]);
    expect(noDia.corpo).toMatchObject({ below_threshold: 0, alarmed: 1 });
  });

  it("redact de 14/09/2026: 24/09 não dispara; 28/09 dispara", async () => {
    banco.linhas = [pedido("rd", "2026-09-14T15:00:00.000Z", "redact", "America/Sao_Paulo")];
    expect((await rodarEm("2026-09-24")).disparados).toEqual([]);
    expect((await rodarEm("2026-09-28")).disparados).toEqual(["rd"]);
  });

  it("o fuso é o de CADA organização: o mesmo instante dispara em São Paulo e segura em Tóquio", async () => {
    // 13/11/2026 01h30 UTC é quinta 22h30 em São Paulo e sexta 10h30 em Tóquio.
    // D+5 útil: 19/11 em São Paulo; em Tóquio pula o 20/11 (feriado) e vai a 23/11.
    banco.linhas = [
      pedido("sp", "2026-11-13T01:30:00.000Z", "data_request", "America/Sao_Paulo"),
      pedido("tk", "2026-11-13T01:30:00.000Z", "data_request", "Asia/Tokyo"),
    ];
    const r = await rodarEm("2026-11-19");
    expect(r.disparados).toEqual(["sp"]);
    expect(r.corpo).toMatchObject({ below_threshold: 1, alarmed: 1 });
  });
});
