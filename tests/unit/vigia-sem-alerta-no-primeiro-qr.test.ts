import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/v1/cron/channel-health/route";
import { dispatchWahaEvent } from "@/lib/waha/ingest";

/**
 * O primeiro QR aberto (ou expirado) não é conexão fora do ar (porte do
 * upstream #5720).
 *
 * Quem conecta um número novo pede o QR: a sessão nasce `SCAN_QR_CODE` e o WAHA
 * a derruba em `FAILED` quando o código expira. O vigia (cron de saúde) e o
 * webhook de status abriam o crítico "precisa escanear o QR de novo" na Central
 * — com push — para quem está com o celular na mão olhando para o QR. Estes
 * casos entram pela rota e pelo roteador do webhook reais e contam o aviso
 * GRAVADO; os controles provam que conexão já pareada, aquecimento começado,
 * transporte fora do ar e a API oficial continuam avisando.
 */
const duble = vi.hoisted(() => {
  const db = {
    sessoes: [] as Array<Record<string, unknown>>,
    telefone: null as string | null,
    ops: [] as Array<{ tabela: string; op: string; payload?: unknown }>,
    saude: null as unknown,
  };

  function cadeia(tabela: string, op: string, payload?: unknown): Record<string, unknown> {
    db.ops.push({ tabela, op, payload });
    const proxy: Record<string, unknown> = new Proxy(
      {},
      {
        get(_alvo, prop) {
          if (prop === "limit") return async () => ({ data: db.sessoes, error: null });
          if (prop === "maybeSingle")
            return async () => ({
              data: { escalated_status: null, display_name: "Vendas", phone_number: db.telefone },
              error: null,
            });
          if (prop === "then") return (ok: (v: unknown) => unknown) => ok({ data: null, error: null });
          return () => proxy;
        },
      },
    );
    return proxy;
  }

  const admin = {
    from: (tabela: string) => ({
      select: () => cadeia(tabela, "select"),
      update: (p: unknown) => cadeia(tabela, "update", p),
      insert: (p: unknown) => cadeia(tabela, "insert", p),
      upsert: (p: unknown) => cadeia(tabela, "upsert", p),
    }),
    rpc: async () => ({ data: null, error: null }),
  };

  return { db, admin, segredo: "segredo-de-cron-primeiro-qr" };
});
const { db, admin } = duble;

vi.mock("@/lib/env", () => ({ env: { INTERNAL_CRON_SECRET: duble.segredo, INTERNAL_SECRET: "" } }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => duble.admin }));
vi.mock("@/lib/channels", async (orig) => ({
  ...(await orig<typeof import("@/lib/channels")>()),
  getAdapter: () => ({ checkHealth: async () => duble.db.saude }),
  resolveSessionRef: () => "sessao",
}));

function avisosGravados(): number {
  return db.ops.filter((o) => o.tabela === "agent_inbox_items" && o.op === "insert").length;
}

beforeEach(() => {
  db.ops = [];
  db.telefone = null;
});

describe("vigia de saúde no primeiro pareamento por QR", () => {
  it.each([
    { cenario: "primeiro QR", provider: "waha", status: "SCAN_QR_CODE", avisos: 0 },
    { cenario: "primeiro QR expirado", provider: "waha", status: "FAILED", avisos: 0 },
    { cenario: "QR de conexão já pareada", provider: "waha", status: "SCAN_QR_CODE", telefone: "+5511999990001", avisos: 1 },
    { cenario: "transporte fora do ar", provider: "waha", status: null, avisos: 1 },
    { cenario: "API oficial sem número", provider: "meta_cloud", status: "FAILED", avisos: 1 },
    { cenario: "aquecimento começado", provider: "waha", status: "FAILED", aquecimento: "2026-09-03T00:00:00Z", avisos: 1 },
    { cenario: "aquecimento completo", provider: "waha", status: "FAILED", aquecido: true, avisos: 1 },
  ])("$cenario abre $avisos aviso(s)", async ({ provider, status, telefone, aquecimento, aquecido, avisos }) => {
    db.sessoes = [
      {
        id: "s1",
        organization_id: "org-1",
        status: "STARTING",
        status_reason: null,
        display_name: "Vendas",
        phone_number: telefone ?? null,
        warmup_started_at: aquecimento ?? null,
        is_warmup_complete: aquecido ?? false,
        archived_at: null,
        last_status_change_at: null,
        metadata: {},
        provider,
      },
    ];
    db.saude = { reachable: status !== null, status, detail: status === null ? "ECONNREFUSED" : null };

    const res = await GET({ headers: new Headers({ authorization: `Bearer ${duble.segredo}` }) } as never);
    expect((await res.json()).data).toMatchObject({
      verificadas: 1,
      [avisos ? "avisado" : "sem_mudanca"]: 1,
    });
    expect(avisosGravados()).toBe(avisos);
  });
});

describe("webhook de status no primeiro pareamento por QR", () => {
  async function despacha(status: string, sessao: Record<string, unknown>): Promise<void> {
    await dispatchWahaEvent(
      admin as never,
      { id: "s1", organization_id: "org-1", status: null, ...sessao } as never,
      { event: "session.status", payload: { status } },
      "req-1",
    );
  }

  it.each(["SCAN_QR_CODE", "FAILED"])("%s numa sessão sem número e sem aquecimento não avisa", async (status) => {
    await despacha(status, { warmup_started_at: null, is_warmup_complete: false });
    expect(avisosGravados()).toBe(0);
  });

  it("SCAN_QR_CODE numa conexão já pareada continua pedindo o QR", async () => {
    db.telefone = "+5511999990001";
    await despacha("SCAN_QR_CODE", { warmup_started_at: null, is_warmup_complete: false });
    expect(avisosGravados()).toBe(1);
  });

  it("FAILED sem número, mas com aquecimento começado, continua avisando", async () => {
    await despacha("FAILED", { warmup_started_at: "2026-09-03T00:00:00Z", is_warmup_complete: false });
    expect(avisosGravados()).toBe(1);
  });
});
