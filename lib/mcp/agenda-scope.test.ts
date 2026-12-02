import { describe, expect, it } from "vitest";

import { hasMcpToolScope } from "./agenda-scope";
import { allTools } from "./tools";

describe("token exclusivo da agenda", () => {
  const agenda = ["agenda:read", "agenda:reschedule", "role:ai_operator"];

  it("permite listar e remarcar compromissos", () => {
    expect(hasMcpToolScope(agenda, "crm_list_appointments", "mcp:read")).toBe(true);
    expect(hasMcpToolScope(agenda, "crm_reschedule_appointment", "mcp:write")).toBe(true);
  });

  it("recusa outras leituras e escritas, inclusive outras ações da agenda", () => {
    for (const [name, scope] of [
      ["crm_list_contacts", "mcp:read"],
      ["crm_book_appointment", "mcp:write"],
      ["crm_cancel_appointment", "mcp:write"],
      ["crm_confirm_appointment", "mcp:write"],
    ] as const) {
      expect(hasMcpToolScope(agenda, name, scope)).toBe(false);
    }
  });

  it("agenda:outcome abre só a tool de desfecho", () => {
    const realizado = ["agenda:outcome", "role:ai_operator"];
    expect(hasMcpToolScope(realizado, "crm_set_appointment_outcome", "mcp:write")).toBe(true);
    for (const [name, scope] of [
      ["crm_list_appointments", "mcp:read"],
      ["crm_reschedule_appointment", "mcp:write"],
      ["crm_cancel_appointment", "mcp:write"],
      ["crm_book_appointment", "mcp:write"],
    ] as const) {
      expect(hasMcpToolScope(realizado, name, scope)).toBe(false);
    }
    expect(hasMcpToolScope(agenda, "crm_set_appointment_outcome", "mcp:write")).toBe(false);
  });

  it("agenda:outcome abre também o Em atendimento (migration 0447)", () => {
    const realizado = ["agenda:outcome", "role:ai_operator"];
    expect(hasMcpToolScope(realizado, "crm_start_appointment_attendance", "mcp:write")).toBe(true);
    expect(hasMcpToolScope(agenda, "crm_start_appointment_attendance", "mcp:write")).toBe(false);
  });

  it("prontuario:funil, varrendo todas as tools do registro: abre exatamente as sete", () => {
    const abertas = allTools.filter((t) => hasMcpToolScope(["prontuario:funil"], t.name, t.requiresScope)).map((t) => t.name).sort();
    expect(abertas).toEqual([
      "crm_create_lead", "crm_get_lead", "crm_list_leads", "crm_list_pipelines", "crm_list_stages", "crm_move_lead_stage",
      "crm_update_lead",
    ]);
  });

  // A venda paga do Financeiro põe o card em "Comprou" (28/11/2026): acha o contato pelo telefone, o card pelo
  // contato, e cria ou move. Não atualiza lead, não lê conversa nem agenda, não manda mensagem.
  it("financeiro:funil, varrendo todas as tools do registro: abre exatamente as sete", () => {
    const abertas = allTools.filter((t) => hasMcpToolScope(["financeiro:funil"], t.name, t.requiresScope)).map((t) => t.name).sort();
    expect(abertas).toEqual([
      "crm_create_lead", "crm_get_lead", "crm_list_leads", "crm_list_pipelines", "crm_list_stages", "crm_move_lead_stage",
      "crm_search_contacts",
    ]);
    // Leitura não vira escrita, nem o contrário.
    expect(hasMcpToolScope(["financeiro:funil"], "crm_search_contacts", "mcp:write")).toBe(false);
    expect(hasMcpToolScope(["financeiro:funil"], "crm_create_lead", "mcp:read")).toBe(false);
    expect(hasMcpToolScope(["financeiro:contatos"], "crm_list_leads", "mcp:read")).toBe(false);
  });

  it("prontuario:funil abre as tools do funil e nada além", () => {
    const funil = ["prontuario:funil"];
    for (const [name, scope] of [
      ["crm_get_lead", "mcp:read"],
      ["crm_list_pipelines", "mcp:read"],
      ["crm_list_stages", "mcp:read"],
      ["crm_create_lead", "mcp:write"],
      ["crm_update_lead", "mcp:write"],
      ["crm_move_lead_stage", "mcp:write"],
    ] as const) {
      expect(hasMcpToolScope(funil, name, scope)).toBe(true);
    }
    for (const [name, scope] of [
      ["crm_list_contacts", "mcp:read"],
      ["crm_list_appointments", "mcp:read"],
      ["crm_send_message", "mcp:write"],
      ["crm_reschedule_appointment", "mcp:write"],
      // Leitura não vira escrita: a tool de leitura pedida como escrita fica fechada.
      ["crm_list_pipelines", "mcp:write"],
    ] as const) {
      expect(hasMcpToolScope(funil, name, scope)).toBe(false);
    }
    expect(hasMcpToolScope(["agenda:read"], "crm_create_lead", "mcp:write")).toBe(false);
  });

  it("agenda:book abre só marcar e as duas listas da configuração (tipos e equipe)", () => {
    const marcar = ["agenda:book", "role:ai_operator"];
    for (const [name, scope] of [
      ["crm_book_appointment", "mcp:write"],
      ["crm_list_event_types", "mcp:read"],
      ["crm_list_team_members", "mcp:read"],
    ] as const) {
      expect(hasMcpToolScope(marcar, name, scope)).toBe(true);
    }
    for (const [name, scope] of [
      ["crm_list_appointments", "mcp:read"],
      ["crm_find_and_book_appointment", "mcp:write"],
      ["crm_cancel_appointment", "mcp:write"],
      ["crm_reschedule_appointment", "mcp:write"],
      ["crm_list_contacts", "mcp:read"],
      // Leitura não vira escrita, nem o contrário.
      ["crm_list_event_types", "mcp:write"],
      ["crm_book_appointment", "mcp:read"],
    ] as const) {
      expect(hasMcpToolScope(marcar, name, scope)).toBe(false);
    }
    expect(hasMcpToolScope(["agenda:read", "agenda:reschedule"], "crm_book_appointment", "mcp:write")).toBe(false);
  });

  it("agenda:book, varrendo todas as tools do registro: abre exatamente as três", () => {
    const abertas = allTools.filter((t) => hasMcpToolScope(["agenda:book", "role:ai_operator"], t.name, t.requiresScope)).map((t) => t.name).sort();
    expect(abertas).toEqual(["crm_book_appointment", "crm_list_event_types", "crm_list_team_members"]);
  });

  it("mantém o comportamento dos tokens MCP existentes", () => {
    expect(hasMcpToolScope(["mcp:read"], "crm_list_appointments", "mcp:read")).toBe(true);
    expect(hasMcpToolScope(["mcp:write"], "crm_reschedule_appointment", "mcp:write")).toBe(true);
  });
});
