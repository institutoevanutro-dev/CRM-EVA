import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  support: vi.fn(),
  role: vi.fn(),
  audit: vi.fn(),
  teto: vi.fn(),
  enviarTeste: vi.fn(),
  deps: vi.fn(() => ({ marcador: "deps" })),
}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: mocks.support }));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/audit", () => ({ audit: mocks.audit }));
vi.mock("@/lib/ai/dispatcher/rate-limit", () => ({ checkRateLimit: mocks.teto }));
vi.mock("@/lib/avisos-ao-responsavel/motor", () => ({ enviarTeste: mocks.enviarTeste }));
vi.mock("@/lib/avisos-ao-responsavel/handler", () => ({ depsDeProducao: mocks.deps }));

import { POST } from "./route";

const user = "f2210000-0000-4000-8000-000000000001";
const org = "f2210000-0000-4000-8000-000000000002";
const gerente = "f2210000-0000-4000-8000-000000000003";
const ctx = { params: Promise.resolve({ user_id: user }) };
const request = (corpo?: unknown) =>
  new NextRequest("http://local/api/v1/team/member/whatsapp-avisos/teste", {
    method: "POST",
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.support.mockResolvedValue(null);
  mocks.role.mockResolvedValue({ ok: true, user: { id: gerente, idioma: "pt-BR" }, org: { orgId: org } });
  mocks.teto.mockResolvedValue({ allowed: true, count: 1, limit: 3 });
  mocks.enviarTeste.mockResolvedValue({ tipo: "enviado" });
});

it("o gate é o da PATCH irmã: suporte só-leitura e quem não é manager não enviam nada", async () => {
  mocks.support.mockResolvedValueOnce(new Response(null, { status: 403 }));
  expect((await POST(request(), ctx)).status).toBe(403);
  expect(mocks.role).not.toHaveBeenCalled();

  mocks.role.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) });
  expect((await POST(request(), ctx)).status).toBe(403);
  expect(mocks.role).toHaveBeenLastCalledWith("manager", expect.anything());
  expect(mocks.enviarTeste).not.toHaveBeenCalled();
});

it("não aceita número no corpo: o teste vai só ao número já salvo (senão vira relé para qualquer telefone)", async () => {
  const r = await POST(request({ whatsapp_avisos: "(27) 99000-9999" }), ctx);
  expect(r.status).toBe(400);
  expect(mocks.enviarTeste).not.toHaveBeenCalled();
});

it("envia pelo motor com a organização da SESSÃO e o membro do path; audita sem o número", async () => {
  const r = await POST(request(), ctx);
  expect(r.status).toBe(200);
  expect(mocks.enviarTeste).toHaveBeenCalledWith({ marcador: "deps" }, org, user);
  expect(mocks.audit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "team.whatsapp_avisos_testado",
      organizationId: org,
      actorUserId: gerente,
      metadata: { user_id: user },
    }),
  );
});

it("três testes por hora por membro: o quarto é 429 com os headers do repo, sem enviar", async () => {
  mocks.teto.mockResolvedValueOnce({ allowed: false, count: 4, limit: 3 });
  const r = await POST(request(), ctx);
  expect(r.status).toBe(429);
  expect(r.headers.get("Retry-After")).toBe("3600");
  expect(r.headers.get("X-RateLimit-Limit")).toBe("3");
  expect(r.headers.get("X-RateLimit-Remaining")).toBe("0");
  expect(mocks.teto).toHaveBeenCalledWith(`whatsapp-avisos-teste:${org}:${user}`, 3, 3600);
  expect(mocks.enviarTeste).not.toHaveBeenCalled();
});

it("cada desfecho sem envio tem código próprio e nada é auditado", async () => {
  const casos: Array<[Record<string, unknown>, number, string]> = [
    [{ tipo: "sem_membro" }, 404, "not_found"],
    [{ tipo: "nao_atende" }, 422, "membro_nao_atende"],
    [{ tipo: "sem_numero" }, 422, "sem_whatsapp_de_avisos"],
    [{ tipo: "sem_canal" }, 409, "canal_de_avisos_indisponivel"],
    [{ tipo: "adiado" }, 409, "fora_da_janela_de_envio"],
    [{ tipo: "falhou", erro: "numero_sem_whatsapp" }, 422, "numero_sem_whatsapp"],
    [{ tipo: "falhou", erro: "envio_incerto" }, 502, "envio_nao_confirmado"],
  ];
  for (const [resultado, status, code] of casos) {
    mocks.enviarTeste.mockResolvedValueOnce(resultado);
    const r = await POST(request(), ctx);
    expect(r.status, code).toBe(status);
    expect((await r.json()).error.code).toBe(code);
  }
  expect(mocks.audit).not.toHaveBeenCalled();
});

it("id de membro que não é uuid: 404 sem tocar no motor", async () => {
  const r = await POST(request(), { params: Promise.resolve({ user_id: "nao-e-uuid" }) });
  expect(r.status).toBe(404);
  expect(mocks.enviarTeste).not.toHaveBeenCalled();
});
