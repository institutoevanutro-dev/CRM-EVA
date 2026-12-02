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

});

/**
 * Ferramenta só da integração (`apenasIntegracao`): o agente sempre levaria a
 * recusa do handler. Em pacote, mesmo `critico`, ela comia uma vaga do teto (a
 * tela reserva a vaga da crítica) — "Atender" foi de 18 para 19 e o e2e
 * `capacidades-do-agente` passou a ler "faltam 2 vagas".
 */
describe("crm_start_appointment_attendance fica fora do agente", () => {
  const NOME = "crm_start_appointment_attendance";

  it("não ocupa vaga em pacote nenhum, nem no catálogo nem no que a tela recebe", async () => {
    const { allTools } = await import("@/lib/mcp/tools");
    const { TOOL_CATALOG } = await import("@/lib/mcp/tools/catalog");
    const { juntarCatalogoComHandlers } = await import("@/lib/mcp/tools/catalogo-servido");
    const { PACOTES } = await import("@/lib/mcp/tools/pacotes");
    const { vagasExigidasPeloPacote, capacidadesCriticasDoPacote } = await import("@/lib/mcp/tools/selecao-por-pacote");
    // O que o ToolPicker monta a partir de GET /api/v1/mcp/tools.
    const daTela = juntarCatalogoComHandlers(allTools, TOOL_CATALOG).map((s) => ({ ...s, name: s.id }));
    expect(daTela.map((s) => s.name)).not.toContain(NOME);
    for (const catalogo of [TOOL_CATALOG, daTela]) {
      for (const p of PACOTES) {
        expect(capacidadesCriticasDoPacote(catalogo, p.id), p.id).not.toContain(NOME);
        expect(vagasExigidasPeloPacote([], catalogo, p.id), p.id).toBe(
          vagasExigidasPeloPacote([], catalogo.filter((c) => c.name !== NOME), p.id),
        );
      }
    }
  });

  it("a jornada do teto do e2e continua faltando exatamente 1 vaga", async () => {
    // Lê o seed do próprio spec (`TOOLS_DO_SEED`) em vez de copiá-lo: a conta é
    // a do clique em `switch-pacote-atender` de tests/e2e/capacidades-do-agente.spec.ts.
    const { readFileSync } = await import("node:fs");
    const { allTools } = await import("@/lib/mcp/tools");
    const { TOOL_CATALOG } = await import("@/lib/mcp/tools/catalog");
    const { juntarCatalogoComHandlers } = await import("@/lib/mcp/tools/catalogo-servido");
    const { TETO_TOOLS_POR_AGENTE, vagasExigidasPeloPacote } = await import("@/lib/mcp/tools/selecao-por-pacote");
    const spec = readFileSync("tests/e2e/capacidades-do-agente.spec.ts", "utf8");
    const bloco = /const TOOLS_DO_SEED = \[([\s\S]*?)\];/.exec(spec)?.[1] ?? "";
    const seed = [...bloco.matchAll(/^\s*"(crm_[a-z_]+)",/gm)].map((m) => m[1]!);
    expect(seed).toHaveLength(8);
    const daTela = juntarCatalogoComHandlers(allTools, TOOL_CATALOG).map((s) => ({ ...s, name: s.id }));
    expect(vagasExigidasPeloPacote(seed, daTela, "atender") - TETO_TOOLS_POR_AGENTE).toBe(1);
  });

  it("não é entregue ao agente nem se o id estiver salvo na versão", async () => {
    const { pickToolsFromMcp } = await import("@/lib/ai/runtime/tools");
    const auth = { organizationId: "org", role: "ai_operator", actor: { type: "ai_agent", id: "run", role: "ai_operator" },
      apiTokenId: "tok", scopes: ["mcp:read", "mcp:write", "agenda:outcome", "actor:ai_agent", "role:ai_operator"] } as never;
    const montadas = pickToolsFromMcp({
      supabase: {} as never,
      ctx: { organizationId: "org", role: "ai_operator", actor: { type: "ai_agent", id: "run", role: "ai_operator" },
        apiTokenId: "tok", requestId: "run", supabase: {} } as never,
      auth,
      toolIds: [NOME, "crm_set_appointment_outcome"],
      handoffToolEnabled: false,
      handoffSignal: { triggered: false },
    });
    expect(Object.keys(montadas)).toEqual(["crm_set_appointment_outcome"]);
  });

  it("continua servida ao token do Prontuário pelo servidor MCP", async () => {
    // `createMcpServer` registra `allTools` inteiro; a chave decide por escopo.
    const { allTools } = await import("@/lib/mcp/tools");
    expect(allTools.map((t) => t.name)).toContain(NOME);
    expect(hasMcpToolScope(["agenda:outcome", "role:ai_operator"], NOME, "mcp:write")).toBe(true);
  });
});
