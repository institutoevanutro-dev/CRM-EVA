import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { supabaseGravador, type OperacaoGravada } from "@/tests/unit/helpers/supabase-gravador";

const h = vi.hoisted(() => ({ guard: vi.fn(), apoio: vi.fn(), audit: vi.fn(), cliente: null as unknown }));

vi.mock("@/lib/auth/require-role", () => ({ requireRole: h.guard }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: h.apoio }));
vi.mock("@/lib/audit", () => ({ audit: h.audit }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => h.cliente }));

import { POST } from "@/app/api/v1/ai/pausa-geral/route";

const ORG = "0a1b0000-0000-4000-8000-000000000001";
const USER = "0a1b0000-0000-4000-8000-000000000002";
const OUTRAS = { branding: { cor: "#123456" }, atendimento: { pausa_ia_resposta_humana_min: 30 } };

const post = (corpo: unknown) =>
  new NextRequest("http://localhost/api/v1/ai/pausa-geral", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });

let ops: OperacaoGravada[];
function banco(settings: unknown) {
  const g = supabaseGravador((op) => (op.acao === "select" ? { data: { settings }, error: null } : { data: null, error: null }));
  h.cliente = g.cliente;
  ops = g.ops;
}

beforeEach(() => {
  vi.resetAllMocks();
  h.apoio.mockResolvedValue(null);
  h.guard.mockResolvedValue({
    ok: true,
    user: { id: USER, idioma: "pt-BR", full_name: "Gestora Teste", email: "gestora@exemplo.test" },
    org: { orgId: ORG, role: "manager" },
  });
});

describe("POST /api/v1/ai/pausa-geral", () => {
  it("pausar grava quando e quem em settings.atendimento.ia_pausada, só na org da sessão, preserva o resto e audita", async () => {
    banco(OUTRAS);
    const r = await POST(post({ pausada: true }));
    expect(r.status).toBe(200);
    expect(h.guard).toHaveBeenCalledWith("manager", expect.objectContaining({ resource: "ai_pause" }));
    const escrita = ops.find((o) => o.acao === "update")!;
    expect(escrita.tabela).toBe("organizations");
    expect(escrita.filtros).toEqual([["eq", "id", ORG]]);
    const settings = (escrita.dados as { settings: { branding: unknown; atendimento: Record<string, unknown> } }).settings;
    expect(settings.branding).toEqual(OUTRAS.branding);
    expect(settings.atendimento.pausa_ia_resposta_humana_min).toBe(30);
    expect(settings.atendimento.ia_pausada).toMatchObject({ por_user_id: USER, por_nome: "Gestora Teste" });
    expect(h.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "ai.organization_paused", organizationId: ORG, actorUserId: USER }));
  });

  it("religar grava null e audita ai.organization_resumed com o 'desde' da pausa", async () => {
    const desde = "2026-11-30T13:40:00.000Z";
    banco({ atendimento: { ia_pausada: { desde, por_user_id: USER, por_nome: "Gestora Teste" } } });
    const r = await POST(post({ pausada: false }));
    expect(r.status).toBe(200);
    const escrita = ops.find((o) => o.acao === "update")!;
    expect((escrita.dados as { settings: { atendimento: { ia_pausada: unknown } } }).settings.atendimento.ia_pausada).toBeNull();
    expect(h.audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ai.organization_resumed", metadata: { pausada_desde: desde } }),
    );
  });

  it("pedir o estado que já vale não grava nem audita (dois cliques, duas abas)", async () => {
    banco({});
    expect((await POST(post({ pausada: false }))).status).toBe(200);
    expect(ops.some((o) => o.acao === "update")).toBe(false);
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("corpo inválido é 422 sem ler nem gravar; sem papel, a resposta do guard volta", async () => {
    banco({});
    expect((await POST(post({ pausada: "sim" }))).status).toBe(422);
    expect((await POST(post({ pausada: true, org: "outra" }))).status).toBe(422);
    expect(ops).toHaveLength(0);

    h.guard.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await POST(post({ pausada: true }))).status).toBe(403);
    expect(ops).toHaveLength(0);
  });
});
