import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as onboardingGet } from "@/app/api/v1/onboarding/whatsapp/session/route";
import { GET } from "@/app/api/v1/cron/channel-health/route";
import type * as Canais from "@/lib/channels";
import { dispatchWahaEvent } from "@/lib/waha/ingest";
import type * as ClienteWaha from "@/lib/waha/client";

/**
 * O primeiro QR aberto (ou expirado) não é conexão fora do ar (porte do
 * upstream #5720).
 *
 * Quem conecta um número novo pede o QR: a sessão nasce `SCAN_QR_CODE` e o WAHA
 * a derruba em `FAILED` quando o código expira. O vigia (cron de saúde) e o
 * webhook de status abriam o crítico "precisa escanear o QR de novo" na Central
 * — com push — para quem está com o celular na mão olhando para o QR. Estes
 * casos entram pela rota e pelo roteador do webhook reais e contam o aviso
 * GRAVADO; os controles provam que conexão já pareada (com número OU com
 * mensagem que passou pelo WhatsApp, porque o número pode faltar num canal que
 * já atendeu), transporte fora do ar e a API oficial continuam avisando.
 */
const duble = vi.hoisted(() => {
  const db = {
    sessoes: [] as Array<Record<string, unknown>>,
    mensagens: [] as Array<Record<string, unknown>>,
    erroMensagens: null as { message: string } | null,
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
          if (prop === "limit")
            return async () =>
              tabela === "messages"
                ? { data: db.erroMensagens ? null : db.mensagens, error: db.erroMensagens }
                : { data: db.sessoes, error: null };
          if (prop === "eq" || prop === "not")
            return (...args: unknown[]) => {
              db.ops.push({ tabela, op: prop, payload: args });
              return proxy;
            };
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

  /** O assistente de primeiro acesso: o banco do usuário e o WAHA que ele consulta. */
  const assistente = {
    remoto: null as Record<string, unknown> | null,
    escritas: [] as Array<Record<string, unknown>>,
    erros: [] as Array<{ code: string; message: string } | null>,
  };
  const usuario = {
    from: () => ({
      update: (p: Record<string, unknown>) => {
        assistente.escritas.push(p);
        const erro = assistente.erros.shift() ?? null;
        const q: Record<string, unknown> = {
          eq: () => q,
          is: () => q,
          select: () => q,
          maybeSingle: async () => (erro ? { data: null, error: erro } : { data: { id: "s1" }, error: null }),
        };
        return q;
      },
    }),
  };

  return { db, admin, assistente, usuario, segredo: "segredo-de-cron-primeiro-qr" };
});
const { db, admin, assistente } = duble;

vi.mock("@/lib/env", () => ({ env: { INTERNAL_CRON_SECRET: duble.segredo, INTERNAL_SECRET: "" } }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => duble.admin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => duble.usuario }));
vi.mock("@/lib/auth/server", () => ({
  loadAuthUser: async () => ({ id: "u1" }),
  resolveActiveOrg: async () => ({ orgId: "org-1" }),
  mfaEmDivida: async () => false,
}));
vi.mock("@/lib/channels/onboarding-session", () => ({
  loadOnboardingChannel: async () => ({ id: "s1", organization_id: "org-1", waha_session_name: "sessao", status: "SCAN_QR_CODE", archived_at: null }),
}));
vi.mock("@/lib/waha/client", async (orig) => ({
  ...(await orig<typeof ClienteWaha>()),
  getWahaClient: () => ({ getVerifiedSession: async () => duble.assistente.remoto }),
}));
vi.mock("@/lib/channels", async (orig) => ({
  ...(await orig<typeof Canais>()),
  getAdapter: () => ({ checkHealth: async () => duble.db.saude }),
  resolveSessionRef: () => "sessao",
}));

function avisosGravados(): number {
  return db.ops.filter((o) => o.tabela === "agent_inbox_items" && o.op === "insert").length;
}

beforeEach(() => {
  db.ops = [];
  db.telefone = null;
  db.mensagens = [];
  db.erroMensagens = null;
});

describe("vigia de saúde no primeiro pareamento por QR", () => {
  it.each([
    { cenario: "primeiro QR", provider: "waha", status: "SCAN_QR_CODE", avisos: 0 },
    { cenario: "primeiro QR expirado", provider: "waha", status: "FAILED", avisos: 0 },
    { cenario: "QR de conexão já pareada", provider: "waha", status: "SCAN_QR_CODE", telefone: "+5511999990001", avisos: 1 },
    { cenario: "QR de conexão sem número que já trocou mensagem", provider: "waha", status: "SCAN_QR_CODE", trocouMensagem: true, avisos: 1 },
    { cenario: "FAILED de conexão sem número que já trocou mensagem", provider: "waha", status: "FAILED", trocouMensagem: true, avisos: 1 },
    { cenario: "consulta de mensagens falhou", provider: "waha", status: "SCAN_QR_CODE", erroNaConsulta: true, avisos: 1 },
    { cenario: "transporte fora do ar", provider: "waha", status: null, avisos: 1 },
    { cenario: "API oficial sem número", provider: "meta_cloud", status: "FAILED", avisos: 1 },
  ])("$cenario abre $avisos aviso(s)", async ({ provider, status, telefone, trocouMensagem, erroNaConsulta, avisos }) => {
    db.sessoes = [
      {
        id: "s1",
        organization_id: "org-1",
        status: "STARTING",
        status_reason: null,
        display_name: "Vendas",
        phone_number: telefone ?? null,
        archived_at: null,
        last_status_change_at: null,
        metadata: {},
        provider,
      },
    ];
    if (trocouMensagem) db.mensagens = [{ id: "m1" }];
    if (erroNaConsulta) db.erroMensagens = { message: "timeout" };
    db.saude = { reachable: status !== null, status, detail: status === null ? "ECONNREFUSED" : null };

    const res = await GET({ headers: new Headers({ authorization: `Bearer ${duble.segredo}` }) } as never);
    expect((await res.json()).data).toMatchObject({
      verificadas: 1,
      [avisos ? "avisado" : "sem_mudanca"]: 1,
    });
    expect(avisosGravados()).toBe(avisos);
  });

  it("a mensagem procurada é a DESTA conexão, nesta organização, e passou pelo WhatsApp", async () => {
    db.sessoes = [
      { id: "s1", organization_id: "org-1", status: "STARTING", display_name: "Vendas", phone_number: null, archived_at: null, metadata: {}, provider: "waha" },
    ];
    db.saude = { reachable: true, status: "SCAN_QR_CODE", detail: null };

    await GET({ headers: new Headers({ authorization: `Bearer ${duble.segredo}` }) } as never);
    const filtros = db.ops.filter((o) => o.tabela === "messages" && o.op !== "select").map((o) => [o.op, o.payload]);
    // Sem o `external_id`, o envio que falhou num canal nunca pareado contaria
    // como "já esteve no ar", e o primeiro QR voltaria a abrir o crítico.
    expect(filtros).toEqual([
      ["eq", ["organization_id", "org-1"]],
      ["eq", ["channel_session_id", "s1"]],
      ["not", ["external_id", "is", null]],
    ]);
  });
});

describe("webhook de status no primeiro pareamento por QR", () => {
  async function despacha(status: string): Promise<void> {
    await dispatchWahaEvent(
      admin as never,
      { id: "s1", organization_id: "org-1", status: null, warmup_started_at: null, is_warmup_complete: false } as never,
      { event: "session.status", payload: { status } },
      "req-1",
    );
  }

  it.each(["SCAN_QR_CODE", "FAILED"])("%s numa sessão sem número e sem mensagem não avisa", async (status) => {
    await despacha(status);
    expect(avisosGravados()).toBe(0);
  });

  it("SCAN_QR_CODE numa conexão já pareada continua pedindo o QR", async () => {
    db.telefone = "+5511999990001";
    await despacha("SCAN_QR_CODE");
    expect(avisosGravados()).toBe(1);
  });

  it("grava e lê a sessão só dentro da organização dela (service role não tem RLS)", async () => {
    await despacha("SCAN_QR_CODE");
    const cadeias: Array<{ op: string; filtros: unknown[] }> = [];
    for (const o of db.ops) {
      if (o.tabela !== "channel_sessions") continue;
      if (o.op === "eq") cadeias.at(-1)?.filtros.push(o.payload);
      else cadeias.push({ op: o.op, filtros: [] });
    }
    expect(cadeias.map((c) => c.op)).toEqual(["update", "select"]);
    for (const c of cadeias) expect(c.filtros, c.op).toContainEqual(["organization_id", "org-1"]);
  });

  it.each(["SCAN_QR_CODE", "FAILED"])("%s sem número, mas com mensagem já trocada, continua avisando", async (status) => {
    db.mensagens = [{ id: "m1" }];
    await despacha(status);
    expect(avisosGravados()).toBe(1);
  });
});

describe("assistente de primeiro acesso espelha o número do pareamento", () => {
  beforeEach(() => {
    assistente.escritas = [];
    assistente.erros = [];
  });

  it("WORKING grava o número que o transporte atende", async () => {
    assistente.remoto = { name: "sessao", status: "WORKING", me: { id: "5527999990000@c.us" } };
    expect((await onboardingGet()).status).toBe(200);
    expect(assistente.escritas).toEqual([expect.objectContaining({ status: "WORKING", phone_number: "5527999990000" })]);
  });

  it("fora de WORKING o `me` é de um pareamento velho e não é gravado", async () => {
    assistente.remoto = { name: "sessao", status: "SCAN_QR_CODE", me: { id: "5527999990000@c.us" } };
    expect((await onboardingGet()).status).toBe(200);
    expect(assistente.escritas).toHaveLength(1);
    expect(assistente.escritas[0]).not.toHaveProperty("phone_number");
  });

  it("número já ligado em outro canal (23505): o status grava mesmo assim", async () => {
    assistente.remoto = { name: "sessao", status: "WORKING", me: { id: "5527999990000@c.us" } };
    assistente.erros = [{ code: "23505", message: "duplicate key" }];
    expect((await onboardingGet()).status).toBe(200);
    expect(assistente.escritas).toHaveLength(2);
    expect(assistente.escritas[1]).toEqual(expect.objectContaining({ status: "WORKING" }));
    expect(assistente.escritas[1]).not.toHaveProperty("phone_number");
  });

  it("status que mudou carimba last_status_change_at; status igual não", async () => {
    assistente.remoto = { name: "sessao", status: "WORKING", me: { id: "5527999990000@c.us" } };
    expect((await onboardingGet()).status).toBe(200);
    expect(assistente.escritas[0]).toHaveProperty("last_status_change_at");
    assistente.escritas = [];
    assistente.remoto = { name: "sessao", status: "SCAN_QR_CODE", me: null };
    expect((await onboardingGet()).status).toBe(200);
    expect(assistente.escritas[0]).not.toHaveProperty("last_status_change_at");
  });

  it("outro erro de banco não é escondido por uma segunda escrita", async () => {
    assistente.remoto = { name: "sessao", status: "WORKING", me: { id: "5527999990000@c.us" } };
    assistente.erros = [{ code: "42501", message: "permission denied" }];
    expect((await onboardingGet()).status).toBe(502);
    expect(assistente.escritas).toHaveLength(1);
  });
});
