import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ support: vi.fn(), role: vi.fn(), audit: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: mocks.support }));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/audit", () => ({ audit: mocks.audit }));

import { PATCH } from "./route";

const user = "f2210000-0000-4000-8000-000000000001";
const org = "f2210000-0000-4000-8000-000000000002";
const ctx = { params: Promise.resolve({ user_id: user }) };
const request = (whatsapp_avisos: unknown) =>
  new NextRequest("http://local/api/v1/team/member/whatsapp-avisos", {
    method: "PATCH",
    body: JSON.stringify({ whatsapp_avisos }),
  });
function cadeia(resultado: { data: unknown; error: unknown }) {
  const chain = {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(resultado),
  };
  mocks.from.mockReturnValue(chain);
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.support.mockResolvedValue(null);
  mocks.role.mockResolvedValue({ ok: true, user: { id: user }, org: { orgId: org } });
});

it("o gate é manager: atendente recebe 403 e nada é lido", async () => {
  mocks.role.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
  expect((await PATCH(request("(27) 99000-2201"), ctx)).status).toBe(403);
  expect(mocks.role).toHaveBeenCalledWith("manager", expect.anything());
  expect(mocks.from).not.toHaveBeenCalled();
});

it("número sem DDD ou com letras não chega ao banco", async () => {
  for (const ruim of ["99000-2201", "abc", "1234"]) expect((await PATCH(request(ruim), ctx)).status).toBe(400);
  expect(mocks.from).not.toHaveBeenCalled();
});

it("grava só os dígitos com DDI, filtrando a organização da sessão e o membro ativo; a auditoria não leva o número", async () => {
  const chain = cadeia({ data: { id: "m1" }, error: null });
  const r = await PATCH(request("(27) 99000-2201"), ctx);
  expect(r.status).toBe(200);
  expect(mocks.from).toHaveBeenCalledWith("user_organizations");
  expect(chain.update).toHaveBeenCalledWith({ whatsapp_avisos: "5527990002201" });
  expect(chain.eq).toHaveBeenCalledWith("organization_id", org);
  expect(chain.eq).toHaveBeenCalledWith("user_id", user);
  expect(chain.is).toHaveBeenCalledWith("revoked_at", null);
  expect(mocks.audit).toHaveBeenCalledWith(
    expect.objectContaining({ action: "team.whatsapp_avisos_changed", metadata: { user_id: user, preenchido: true } }),
  );
  expect(JSON.stringify(mocks.audit.mock.calls)).not.toContain("99000");
});

it("vazio apaga o número", async () => {
  const chain = cadeia({ data: { id: "m1" }, error: null });
  expect((await PATCH(request(""), ctx)).status).toBe(200);
  expect(chain.update).toHaveBeenCalledWith({ whatsapp_avisos: null });
  expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ metadata: { user_id: user, preenchido: false } }));
});

it("membro de fora desta organização: 404 e nada auditado", async () => {
  cadeia({ data: null, error: null });
  expect((await PATCH(request(null), ctx)).status).toBe(404);
  expect(mocks.audit).not.toHaveBeenCalled();
});
