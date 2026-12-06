"use client";
import { usePermission } from "@/hooks/auth/AuthProvider";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { AgentInboxSeverity } from "@/lib/ai/agent-inbox-copy";
import type { DestinoDoAviso } from "@/lib/ai/inbox-destino";
import type { AssuntoDaCentral } from "@/lib/inicio/meu-dia";

export interface AgentInboxItem {
  id: string;
  kind: string;
  severity: AgentInboxSeverity;
  title: string;
  body: string | null;
  ref_kind: string | null;
  ref_id: string | null;
  status: "open" | "ack" | "resolved";
  created_at: string;
  destination: DestinoDoAviso;
}

export interface AgentInboxData {
  items: AgentInboxItem[];
  open_count: number;
  /** Abertos que chegam a quem lê — o mesmo recorte do Início (`avisosAbertos`). Só vem com `status=open`. */
  my_open_count?: number | null;
  /** Um assunto por tipo de aviso, contando todos os abertos. Só vem com `status=open` e sem `kind`. */
  groups?: AssuntoDaCentral[] | null;
}

/** Quantos avisos a lista pede por vez; "Ver mais" soma outro tanto, até o teto da rota (200). */
export const AVISOS_POR_PAGINA = 50;

/**
 * Central de avisos do runtime (F1). Polling 30s — avisos nascem no worker.
 * Com `kind`, a lista de um assunto só. Sem ele a chave é a do sino: a Central
 * aberta lê os assuntos da mesma resposta, sem pedido a mais.
 */
export function useAgentInbox(
  status: "open" | "resolved" = "open",
  limit = AVISOS_POR_PAGINA,
  kind?: string,
) {
  const podeConsultar = usePermission("ai.inbox.view");
  return useQuery({
    enabled: podeConsultar,
    queryKey: kind ? ["agent-inbox", status, limit, kind] : ["agent-inbox", status, limit],
    // 30 s: é esta leitura que toca o som do pedido de pessoa
    // (`useSonsDaCentral`) — um minuto de atraso num pedido de pessoa pesa.
    refetchInterval: 30_000,
    // "Ver mais" troca o limite, que faz parte da chave: a consulta nova nasce
    // sem dado e a lista virava esqueleto até o servidor responder. A anterior
    // fica na tela SÓ nessa troca — mudar de aba ou de assunto começa do zero.
    placeholderData: (anterior, consultaAnterior) =>
      consultaAnterior?.queryKey[1] === status && consultaAnterior.queryKey[3] === kind ? anterior : undefined,
    queryFn: () =>
      apiClient
        .get<{ data: AgentInboxData }>(
          `/api/v1/ai/inbox?status=${status}&limit=${limit}${kind ? `&kind=${encodeURIComponent(kind)}` : ""}`,
        )
        .then((r) => r.data),
  });
}

export function useUpdateInboxItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "open" | "resolved" }) =>
      apiClient.patch(`/api/v1/ai/inbox/${id}`, { status }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["agent-inbox"] }),
  });
}

/**
 * Resolve de uma vez os avisos abertos da organização: todos, ou os de um
 * assunto (`kind`).
 *
 * Não recebe ids: quem decide o conjunto é o servidor, a partir da org do
 * cookie. Mandar a lista da tela seria pior — a tela carrega um pedaço, e
 * "marcar todos" com 144 abertos precisa alcançar os 144.
 */
export function useResolveAllInboxItems() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (kind: string | void) => apiClient.post<{ data: { resolved_count: number } }>(
      "/api/v1/ai/inbox/resolve-all",
      kind ? { kind } : {},
    ),
    onSettled: () => qc.invalidateQueries({ queryKey: ["agent-inbox"] }),
  });
}
