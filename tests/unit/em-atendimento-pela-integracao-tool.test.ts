import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * "Em atendimento" (migration 0447) só pela integração do Prontuário: token de
 * integração COM o escopo `agenda:outcome`. Agente de IA e token sem o escopo
 * recebem recusa sem gravar.
 */
const emAtendimento = vi.fn(async () => ({ id: "ap", em_atendimento: true }));
vi.mock("@/app/api/v1/agenda/agendamentos/_handler", () => ({
  emAtendimentoPelaIntegracaoHandler: emAtendimento,
  registrarRealizadoPelaIntegracaoHandler: vi.fn(),
  alterarAgendamentoHandler: vi.fn(),
  cancelarAgendamentoHandler: vi.fn(),
  marcarAgendamentoHandler: vi.fn(),
}));

const { crmStartAppointmentAttendance } = await import("@/lib/mcp/tools/agendamento");
const { hasMcpToolScope } = await import("@/lib/mcp/agenda-scope");
const AP = "aaaaaaaa-1111-4000-8000-00000000000a";
const ctx = (scopes: string[], type: "api_token" | "ai_agent" = "api_token") =>
  ({
    organizationId: "org",
    role: "ai_operator",
    actor: type === "api_token" ? { type, id: "tok" } : { type, id: "run", role: "ai_operator" },
    apiTokenId: "tok",
    scopes,
    requestId: "req",
    supabase: {},
  }) as never;

beforeEach(() => emAtendimento.mockClear());

describe("crm_start_appointment_attendance", () => {
  it("token com agenda:outcome marca Em atendimento", async () => {
    const r = (await crmStartAppointmentAttendance.handler({ appointment_id: AP }, ctx(["agenda:outcome", "role:ai_operator"]))) as Record<string, unknown>;
    expect(r).toMatchObject({ marcado: true, em_atendimento: true });
    expect(emAtendimento).toHaveBeenCalledWith({}, expect.objectContaining({ organization_id: "org" }), { id: AP, apiTokenId: "tok" });
  });

  it("token só com mcp:write é recusado sem gravar", async () => {
    const r = (await crmStartAppointmentAttendance.handler({ appointment_id: AP }, ctx(["mcp:write", "role:ai_operator"]))) as Record<string, unknown>;
    expect(r).toMatchObject({ marcado: false, motivo: "so_integracao_do_prontuario" });
    expect(emAtendimento).not.toHaveBeenCalled();
  });

  it("agente de IA, mesmo com o escopo, é recusado sem gravar", async () => {
    const r = (await crmStartAppointmentAttendance.handler({ appointment_id: AP }, ctx(["agenda:outcome"], "ai_agent"))) as Record<string, unknown>;
    expect(r).toMatchObject({ marcado: false, motivo: "so_integracao_do_prontuario" });
    expect(emAtendimento).not.toHaveBeenCalled();
  });

  it("a chave agenda:outcome abre esta ferramenta e não abre outras de escrita", () => {
    expect(hasMcpToolScope(["agenda:outcome"], "crm_start_appointment_attendance", "mcp:write")).toBe(true);
    expect(hasMcpToolScope(["agenda:outcome"], "crm_book_appointment", "mcp:write")).toBe(false);
    expect(hasMcpToolScope(["agenda:read"], "crm_start_appointment_attendance", "mcp:write")).toBe(false);
  });

  it("nenhum pacote liga a ferramenta sozinho: o agente só a recebe marcada à mão", async () => {
    // O agente sempre leva a recusa. Se um pacote a ligasse, ela ocuparia uma
    // vaga do teto em todo agente com o pacote e o modelo aprenderia o limite
    // errando (ponte-nao-monta-apenas-humano). `critico` não entra por pacote.
    const { TOOL_CATALOG } = await import("@/lib/mcp/tools/catalog");
    const { PACOTES } = await import("@/lib/mcp/tools/pacotes");
    const { ligarPacote } = await import("@/lib/mcp/tools/selecao-por-pacote");
    for (const p of PACOTES) {
      expect(ligarPacote([], TOOL_CATALOG, p.id), p.id).not.toContain("crm_start_appointment_attendance");
    }
  });
});
