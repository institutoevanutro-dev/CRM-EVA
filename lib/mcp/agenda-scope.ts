/**
 * O funil que o Prontuário alimenta (chave "remarcar"): listar funis e etapas,
 * criar/atualizar o lead e movê-lo de etapa. Nada de contatos, conversas ou envio.
 */
const FUNIL_DO_PRONTUARIO: Record<string, "mcp:read" | "mcp:write"> = {
  // Lê a etapa atual antes de mover (o card que o Financeiro pôs em "Comprou" não volta) e acha o card que o contato já
  // tem no funil antes de criar outro (um card por contato, como o Financeiro) — 28/11/2026.
  crm_get_lead: "mcp:read",
  crm_list_leads: "mcp:read",
  crm_list_pipelines: "mcp:read",
  crm_list_stages: "mcp:read",
  crm_create_lead: "mcp:write",
  crm_update_lead: "mcp:write",
  crm_move_lead_stage: "mcp:write",
};

/**
 * O agendamento automático do Prontuário (chave "marcar"): marca o compromisso e lê as duas listas que a
 * configuração dele mostra (tipos de atendimento e equipe). Não lista a agenda, não remarca, não cancela.
 */
const MARCAR_DO_PRONTUARIO: Record<string, "mcp:read" | "mcp:write"> = {
  crm_book_appointment: "mcp:write",
  crm_list_event_types: "mcp:read",
  crm_list_team_members: "mcp:read",
};

/**
 * A venda paga do Financeiro (chave "funil do Financeiro", 28/11/2026): acha o contato pelo telefone, o card pelo
 * contato, e cria ou move para "Comprou". Não atualiza lead, não lê conversa nem agenda, não manda mensagem.
 */
const FUNIL_DO_FINANCEIRO: Record<string, "mcp:read" | "mcp:write"> = {
  crm_search_contacts: "mcp:read",
  crm_list_pipelines: "mcp:read",
  crm_list_stages: "mcp:read",
  crm_list_leads: "mcp:read",
  crm_get_lead: "mcp:read",
  crm_create_lead: "mcp:write",
  crm_move_lead_stage: "mcp:write",
};

/** Uma chave da agenda nunca recebe permissão implícita para outra tool MCP. */
export function hasMcpToolScope(
  scopes: readonly string[],
  toolName: string,
  required: "mcp:read" | "mcp:write",
): boolean {
  if (scopes.includes(required)) return true;
  return (toolName === "crm_list_appointments" && required === "mcp:read" && scopes.includes("agenda:read")) ||
    (toolName === "crm_reschedule_appointment" && required === "mcp:write" && scopes.includes("agenda:reschedule")) ||
    // Só abre a tool; quem decide que é só "Realizado" é o handler (migration 0401).
    (toolName === "crm_set_appointment_outcome" && required === "mcp:write" && scopes.includes("agenda:outcome")) ||
    // "Em atendimento" do Prontuário (migration 0447): a mesma chave do "Realizado".
    (toolName === "crm_start_appointment_attendance" && required === "mcp:write" && scopes.includes("agenda:outcome")) ||
    (FUNIL_DO_PRONTUARIO[toolName] === required && scopes.includes("prontuario:funil")) ||
    (MARCAR_DO_PRONTUARIO[toolName] === required && scopes.includes("agenda:book")) ||
    (FUNIL_DO_FINANCEIRO[toolName] === required && scopes.includes("financeiro:funil"));
}
