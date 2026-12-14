/**
 * O FECHAMENTO DO ROTEAMENTO QUANDO UM PEDIDO NOVO TOCOU A LINHA NO MEIO.
 *
 * Portado do original (DeskcommCRM, PR #6023 de angelusbr; issue #6020).
 *
 * Uma mensagem do cliente que chega com o evento em `processing` chama
 * `fn_request_channel_routing`, e o `trg_event_log_touch` reescreve o
 * `updated_at` da linha. O fechamento cercado só pelo `updated_at` do claim não
 * achava a linha (sem erro) e o evento ficava preso em `processing`.
 *
 * Sem banco: o dublê responde às escritas de `event_log` como o supabase-js
 * (com `select`, devolve as linhas atingidas). O evento tem payload inválido,
 * então o desfecho é `skipped_invalid_payload` sem ler mais nada.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: {} }));
const aviso = vi.fn();
vi.mock("@/lib/logger", () => ({
  logger: { warn: (...a: unknown[]) => aviso(...a), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
const admin = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => admin() }));

import { runRoutingWorker } from "@/lib/routing/worker";

type Linha = Record<string, unknown>;
interface Escrita {
  dados: Linha;
  filtros: Array<[string, unknown]>;
}

const CLAIM = "2026-12-14T12:00:00.000Z";

/** `fechamento` = o que cada escrita de fechamento devolve, na ordem. */
function dublar(fechamento: Array<{ linhas: number } | { erro: string }>) {
  const escritas: Escrita[] = [];
  let n = 0;
  const cadeia = (op: "select" | "update", dados: Linha | null) => {
    const filtros: Array<[string, unknown]> = [];
    const resolver = () => {
      // A varredura de abandonados (`processing` velhos) não acha nada aqui.
      if (op === "select" && filtros.some(([k, v]) => k === "status" && v === "processing"))
        return { data: [], error: null };
      if (op === "select")
        return { data: [{ id: "e1", organization_id: "o1", payload: {}, metadata: { antes: 1 }, consumed_by: [], attempts: 0 }], error: null };
      if (dados?.status === "processing")
        return { data: { id: "e1", updated_at: CLAIM, next_attempt_at: CLAIM }, error: null };
      escritas.push({ dados: dados ?? {}, filtros });
      const r = fechamento[n++] ?? { linhas: 1 };
      return "erro" in r ? { data: null, error: { message: r.erro } } : { data: Array.from({ length: r.linhas }, () => ({ id: "e1" })), error: null };
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c: any = {
      select: () => c,
      update: (v: Linha) => cadeia("update", v),
      eq: (k: string, v: unknown) => (filtros.push([k, v]), c),
      lte: () => c,
      or: () => c,
      order: () => c,
      limit: () => c,
      maybeSingle: () => Promise.resolve(resolver()),
      then: (ok: (v: unknown) => unknown, nok?: (e: unknown) => unknown) => Promise.resolve(resolver()).then(ok, nok),
    };
    return c;
  };
  admin.mockReturnValue({ from: () => cadeia("select", null) });
  return escritas;
}

const colunas = (e?: Escrita) => (e?.filtros ?? []).map(([k]) => k);

beforeEach(() => aviso.mockReset());
afterEach(() => admin.mockReset());

describe("fechamento do routing-worker com pedido no meio (#6020 do original)", () => {
  it("o claim grava o carimbo (`next_attempt_at`) e a 1ª escrita é cercada por ele E pelo `updated_at`", async () => {
    const escritas = dublar([{ linhas: 1 }]);
    await runRoutingWorker();
    expect(escritas).toHaveLength(1);
    expect(escritas[0]?.dados.status).toBe("done");
    expect(escritas[0]?.filtros).toEqual(
      expect.arrayContaining([["status", "processing"], ["next_attempt_at", CLAIM], ["updated_at", CLAIM]]),
    );
    expect(aviso).not.toHaveBeenCalled();
  });

  it("⭐ sem linha na 1ª: a 2ª devolve à fila, vencida, com o metadata do desfecho e sem gastar tentativa", async () => {
    const escritas = dublar([{ linhas: 0 }, { linhas: 1 }]);
    await runRoutingWorker();
    expect(escritas).toHaveLength(2);
    const devolucao = escritas[1];
    expect(devolucao?.dados.status).toBe("pending");
    expect(devolucao?.dados.next_attempt_at).toEqual(expect.any(String));
    expect(devolucao?.dados.metadata).toMatchObject({ antes: 1, outcome: "skipped_invalid_payload" });
    expect(devolucao?.dados).not.toHaveProperty("attempts");
    expect(devolucao?.dados).not.toHaveProperty("consumed_by");
    expect(colunas(devolucao)).toEqual(expect.arrayContaining(["status", "next_attempt_at"]));
    expect(colunas(devolucao)).not.toContain("updated_at");
    expect(String(aviso.mock.calls[0]?.[0])).toContain("pedido novo durante o processamento");
  });

  it("nem o carimbo bate (reaper/outro tique): não grava nada e registra", async () => {
    const escritas = dublar([{ linhas: 0 }, { linhas: 0 }]);
    await runRoutingWorker();
    expect(escritas).toHaveLength(2);
    expect(String(aviso.mock.calls[0]?.[0])).toContain("fechamento sem efeito");
  });

  it("erro do banco na 1ª escrita: registra e não tenta devolver", async () => {
    const escritas = dublar([{ erro: "falha do banco" }]);
    await runRoutingWorker();
    expect(escritas).toHaveLength(1);
    expect(aviso).toHaveBeenCalledWith("[routing-worker] markDone failed", { event_id: "e1", error: "falha do banco" });
  });
});
