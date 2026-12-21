import { beforeEach, describe, expect, it, vi } from "vitest";
import { isPublicPath } from "@/lib/auth/public-paths";

const mocked = vi.hoisted(() => ({ validate: vi.fn(), rpc: vi.fn(), audit: vi.fn(), rate: vi.fn() }));
vi.mock("@/lib/mcp/auth", async importOriginal => ({
  ...(await importOriginal() as Record<string, unknown>),
  validateBearerToken: mocked.validate,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc: mocked.rpc }) }));
vi.mock("@/lib/audit", () => ({ audit: mocked.audit }));
vi.mock("@/lib/ai/dispatcher/rate-limit", () => ({ checkRateLimit: mocked.rate }));

const ORG = "04670000-0000-4000-8000-000000000001";
const TOKEN = "04670000-0000-4000-8000-000000000002";
const PATIENT = "04670000-0000-4000-8000-000000000003";
const CONTACT = "04670000-0000-4000-8000-000000000004";
const UPDATED = "2026-12-15T00:00:00.000Z";
const CPF = "52998224725";
const body = { source_patient_id: PATIENT, birthdate: "1990-01-01", phone_number: "+5527999990000",
  email: "pessoa@example.test", cpf: "529.982.247-25", address: { logradouro: "Rua Fictícia", numero: "10", cidade: "Vitória", uf: "ES" } };
const params = { params: Promise.resolve({ id: CONTACT }) };
function request(payload: unknown) {
  return new Request(`http://localhost/api/v1/prontuario/contacts/${CONTACT}/preencher`, { method: "POST",
    headers: { authorization: "Bearer dsk_test_secret", "content-type": "application/json" }, body: JSON.stringify(payload) });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.validate.mockResolvedValue({ organizationId: ORG, apiTokenId: TOKEN, scopes: ["prontuario:contacts:write"], role: "agent" });
  mocked.rate.mockResolvedValue({ allowed: true });
  mocked.rpc.mockResolvedValue({ data: { id: CONTACT, updated_at: UPDATED, preenchidos: ["birthdate", "cpf"], em_uso: ["phone_number"] }, error: null });
});

describe("POST /api/v1/prontuario/contacts/{id}/preencher", () => {
  it("atravessa o proxy (Bearer na rota), sem sub-path de carona", () => {
    expect(isPublicPath(`/api/v1/prontuario/contacts/${CONTACT}/preencher`)).toBe(true);
    expect(isPublicPath(`/api/v1/prontuario/contacts/${CONTACT}/preencher/extra`)).toBe(false);
  });

  it("caminho feliz: organização e token da credencial, CPF só em dígitos, audita só os nomes dos campos", async () => {
    const { POST } = await import("./route");
    const r = await POST(request(body), params);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ data: { id: CONTACT, updated_at: UPDATED, preenchidos: ["birthdate", "cpf"], em_uso: ["phone_number"] } });
    expect(mocked.rpc).toHaveBeenCalledWith("fn_prontuario_fill_empty_contact", { p_org: ORG, p_patient: PATIENT, p_contact: CONTACT,
      p_token: TOKEN, p_birth: "1990-01-01", p_phone: "+5527999990000", p_email: "pessoa@example.test", p_cpf: CPF, p_address: body.address });
    expect(mocked.audit).toHaveBeenCalledTimes(1);
    expect(mocked.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "prontuario.contact_filled", organizationId: ORG,
      resourceId: CONTACT, metadata: { campos: ["birthdate", "cpf"], em_uso: ["phone_number"] } }));
  });

  it("nada a preencher nem em uso não audita; campos ausentes viram nulo", async () => {
    mocked.rpc.mockResolvedValueOnce({ data: { id: CONTACT, updated_at: UPDATED, preenchidos: [], em_uso: [] }, error: null });
    const { POST } = await import("./route");
    const r = await POST(request({ source_patient_id: PATIENT }), params);
    expect(r.status).toBe(200);
    expect(mocked.rpc).toHaveBeenCalledWith("fn_prontuario_fill_empty_contact", expect.objectContaining({
      p_birth: null, p_phone: null, p_email: null, p_cpf: null, p_address: null }));
    expect(mocked.audit).not.toHaveBeenCalled();
  });

  // Revisão do #765 (I2): o valor que é de outra ficha não entra, e o aviso de
  // ficha duplicada precisa ficar no Histórico do contato, só com nomes.
  it("só em_uso também audita, com campos vazio", async () => {
    mocked.rpc.mockResolvedValueOnce({ data: { id: CONTACT, updated_at: UPDATED, preenchidos: [], em_uso: ["email", "cpf"] }, error: null });
    const { POST } = await import("./route");
    expect((await POST(request(body), params)).status).toBe(200);
    expect(mocked.audit).toHaveBeenCalledTimes(1);
    expect(mocked.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "prontuario.contact_filled",
      resourceType: "contact", resourceId: CONTACT, metadata: { campos: [], em_uso: ["email", "cpf"] } }));
  });

  // Revisão do #765 (I1): o celular BR chega ao banco na forma canônica, com o nono.
  it("celular sem o nono chega à RPC com o nono", async () => {
    const { POST } = await import("./route");
    expect((await POST(request({ source_patient_id: PATIENT, phone_number: "+552799990000" }), params)).status).toBe(200);
    expect(mocked.rpc).toHaveBeenCalledWith("fn_prontuario_fill_empty_contact", expect.objectContaining({ p_phone: "+5527999990000" }));
  });

  it("422 para entrada fora do contrato, sem chegar ao banco", async () => {
    const { POST } = await import("./route");
    for (const ruim of [{ ...body, source_patient_id: undefined }, { ...body, name: "Outro Nome" }, { ...body, organization_id: ORG },
      { ...body, cpf: "11111111111" }, { ...body, phone_number: "27999990000" }, { ...body, address: { uf: "XX" } }, { ...body, birthdate: "2999-01-01" }])
      expect((await POST(request(ruim), params)).status).toBe(422);
    expect((await POST(request(body), { params: Promise.resolve({ id: "nao-e-uuid" }) })).status).toBe(422);
    expect(mocked.rpc).not.toHaveBeenCalled();
  });

  it("token sem o escopo de escrita é 403 e não chega ao banco", async () => {
    mocked.validate.mockResolvedValueOnce({ organizationId: ORG, apiTokenId: TOKEN, scopes: ["prontuario:contacts:read"], role: "agent" });
    const { POST } = await import("./route");
    expect((await POST(request(body), params)).status).toBe(403);
    expect(mocked.rpc).not.toHaveBeenCalled();
  });

  it("sem vínculo é 404; limite de taxa é 429", async () => {
    mocked.rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "prontuario_link_unavailable" } });
    const { POST } = await import("./route");
    expect((await POST(request(body), params)).status).toBe(404);
    mocked.rate.mockResolvedValueOnce({ allowed: false });
    expect((await POST(request(body), params)).status).toBe(429);
    expect(mocked.audit).not.toHaveBeenCalled();
  });

  it("o CPF nunca aparece em log, auditoria nem resposta", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map(m => vi.spyOn(console, m).mockImplementation(() => {}));
    const { POST } = await import("./route");
    const respostas = [await (await POST(request(body), params)).text()];
    mocked.rpc.mockResolvedValueOnce({ data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } });
    respostas.push(await (await POST(request(body), params)).text());
    respostas.push(await (await POST(request({ ...body, cpf: "529.982.247-2X" }), params)).text());
    const vazou = (texto: string) => texto.includes(CPF) || texto.includes("529.982.247");
    expect(respostas.some(vazou)).toBe(false);
    expect(vazou(JSON.stringify(mocked.audit.mock.calls))).toBe(false);
    for (const spy of spies) expect(vazou(JSON.stringify(spy.mock.calls))).toBe(false);
    spies.forEach(s => s.mockRestore());
  });
});
