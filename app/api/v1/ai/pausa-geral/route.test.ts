import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({ guard: vi.fn(), apoio: vi.fn(), audit: vi.fn(), gravar: vi.fn(), query: vi.fn() }));

vi.mock("@/lib/auth/require-role", () => ({ requireRole: h.guard }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: h.apoio }));
vi.mock("@/lib/audit", () => ({ audit: h.audit }));
vi.mock("@/lib/ai/pausa-geral-pg", () => ({ gravarPausaGeral: h.gravar }));
vi.mock("@/lib/agent-engine/db/request-pool", () => ({ getRequestPool: () => ({ query: h.query }) }));

import { POST } from "@/app/api/v1/ai/pausa-geral/route";

const ORG = "0a1b0000-0000-4000-8000-000000000001";
const USER = "0a1b0000-0000-4000-8000-000000000002";

const post = (corpo: unknown) =>
  new NextRequest("http://localhost/api/v1/ai/pausa-geral", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });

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
  it("pausar grava na org da SESSÃO quando e quem, e audita", async () => {
    h.gravar.mockResolvedValue({ mudou: true, antes: null });
    const r = await POST(post({ pausada: true }));
    expect(r.status).toBe(200);
    expect(h.guard).toHaveBeenCalledWith("manager", expect.objectContaining({ resource: "ai_pause" }));
    expect(h.gravar).toHaveBeenCalledWith(expect.anything(), ORG, expect.objectContaining({ por_user_id: USER, por_nome: "Gestora Teste" }));
    expect(h.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "ai.organization_paused", organizationId: ORG, actorUserId: USER }));
  });

  it("nome maior que o formato guardado é cortado em 200 (senão o valor ficaria torto)", async () => {
    h.guard.mockResolvedValue({
      ok: true,
      user: { id: USER, idioma: "pt-BR", full_name: "N".repeat(300), email: "x@exemplo.test" },
      org: { orgId: ORG, role: "admin" },
    });
    h.gravar.mockResolvedValue({ mudou: true, antes: null });
    await POST(post({ pausada: true }));
    expect((h.gravar.mock.calls[0]![2] as { por_nome: string }).por_nome).toHaveLength(200);
  });

  it("religar grava null e audita ai.organization_resumed com o 'desde' da pausa que havia", async () => {
    const desde = "2026-11-30T13:40:00.000Z";
    h.gravar.mockResolvedValue({ mudou: true, antes: { desde, por_user_id: USER, por_nome: "Gestora Teste" } });
    expect((await POST(post({ pausada: false }))).status).toBe(200);
    expect(h.gravar).toHaveBeenCalledWith(expect.anything(), ORG, null);
    expect(h.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "ai.organization_resumed", metadata: { pausada_desde: desde } }));
  });

  it("já estava no estado pedido: devolve o que vale, sem auditar", async () => {
    h.gravar.mockResolvedValue({ mudou: false, antes: null });
    h.query.mockResolvedValue({ rows: [{ settings: {} }] });
    const r = await POST(post({ pausada: false }));
    expect(r.status).toBe(200);
    expect((await r.json()).data).toEqual({ pausada: false, pausa: null });
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("corpo inválido é 422 sem gravar; sem papel, a resposta do guard volta; falha de gravação é 500", async () => {
    expect((await POST(post({ pausada: "sim" }))).status).toBe(422);
    expect((await POST(post({ pausada: true, org: "outra" }))).status).toBe(422);
    expect(h.gravar).not.toHaveBeenCalled();

    h.guard.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await POST(post({ pausada: true }))).status).toBe(403);
    expect(h.gravar).not.toHaveBeenCalled();

    h.gravar.mockRejectedValueOnce(new Error("pg"));
    expect((await POST(post({ pausada: true }))).status).toBe(500);
    expect(h.audit).not.toHaveBeenCalled();
  });
});
