"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useT } from "@/hooks/i18n/useT";
import type { FlowGraph } from "@/lib/followup/graph-schema";
import type { JanelaDoFluxo } from "@/lib/followup/janela-do-fluxo";
import type { FollowupFlowStatus } from "./useFollowupFlows";

export interface FollowupFlowDetailRow {
  id: string;
  name: string;
  status: FollowupFlowStatus;
  active_version_id: string | null;
  draft_graph: FlowGraph | null;
  handoff_policy: "pause" | "cancel" | "allow";
  trigger_config: Record<string, unknown>;
  /** Horário de envio próprio (0444). `null` = segue o da organização. */
  send_window: JanelaDoFluxo | null;
  created_at: string;
  updated_at: string;
  versions_count: number;
  previous_version_id: string | null;
}

interface SingleResponse {
  data: FollowupFlowDetailRow;
}

export function followupFlowQueryKey(id: string) {
  return ["followup", "flows", "detail", id] as const;
}

export function useFollowupFlow(id: string, opts?: { initialData?: FollowupFlowDetailRow }) {
  return useQuery({
    queryKey: followupFlowQueryKey(id),
    queryFn: async () => {
      try {
        const res = await apiClient.get<SingleResponse>(`/api/v1/ai/followup-flows/${id}`);
        return res.data;
      } catch (err) {
        showApiError(err);
        throw err;
      }
    },
    initialData: opts?.initialData,
  });
}

/** PATCH draft_graph — "Salvar". Errors handled by the caller (dirty-state UI), no toast noise. */
export function useSaveFollowupFlowDraft(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (draft_graph: FlowGraph) => {
      const res = await apiClient.patch<SingleResponse>(`/api/v1/ai/followup-flows/${id}`, {
        draft_graph,
      });
      return res.data;
    },
    onSuccess: (updated) => {
      qc.setQueryData<FollowupFlowDetailRow>(followupFlowQueryKey(id), (prev) =>
        prev ? { ...prev, ...updated } : prev,
      );
      toast.success(t("Rascunho salvo."));
    },
    onError: (err) => showApiError(err),
  });
}

/**
 * POST publish. Deliberately NO onError toast here: a 422 validation_failed
 * carries `details.errors[].node_id` that the caller renders anchored to the
 * offending node — a generic toast would duplicate/bury that signal.
 */
export function usePublishFollowupFlow(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<{
        data: FollowupFlowDetailRow & { warnings?: Array<{ node_id: string; message: string }> };
      }>(`/api/v1/ai/followup-flows/${id}/publish`, {});
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: followupFlowQueryKey(id) });
      qc.invalidateQueries({ queryKey: ["followup", "flows", "list"] });
      toast.success(t("Fluxo publicado."));
    },
  });
}

export function useDeleteFollowupFlow() {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete<{ data: { id: string } }>(`/api/v1/ai/followup-flows/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["followup", "flows", "list"] });
      toast.success(t("Fluxo excluído."));
    },
    onError: (err) => showApiError(err),
  });
}

export function useDisableFollowupFlow(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<{ data: { id: string; status: string } }>(
        `/api/v1/ai/followup-flows/${id}/disable`,
        {},
      );
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: followupFlowQueryKey(id) });
      qc.invalidateQueries({ queryKey: ["followup", "flows", "list"] });
      toast.success(t("Fluxo desativado."));
    },
    onError: (err) => showApiError(err),
  });
}

export function useRollbackFollowupFlow(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (version_id: string) => {
      const res = await apiClient.post<SingleResponse>(`/api/v1/ai/followup-flows/${id}/rollback`, {
        version_id,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: followupFlowQueryKey(id) });
      toast.success(t("Fluxo revertido para a versão anterior."));
    },
    onError: (err) => showApiError(err),
  });
}

/**
 * PATCH trigger_config — controle de gatilho (Manual/Silêncio) na PublishBar.
 * Com `handoff_policy`, as duas mudanças vão no MESMO PATCH: a rota decide o
 * estado final, e o gatilho sozinho seria recusado. A resposta traz a regra
 * nova, e o `setQueryData` abaixo a leva à barra.
 */
export function useUpdateTriggerConfig(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: {
      trigger_config: Record<string, unknown>;
      handoff_policy?: FollowupFlowDetailRow["handoff_policy"];
    }) => {
      const res = await apiClient.patch<SingleResponse>(`/api/v1/ai/followup-flows/${id}`, patch);
      return res.data;
    },
    onSuccess: (updated, patch) => {
      qc.setQueryData<FollowupFlowDetailRow>(followupFlowQueryKey(id), (prev) =>
        prev ? { ...prev, ...updated } : prev,
      );
      // A regra vale também para as inscrições que já estão no ar: o toast diz que ela mudou.
      toast.success(
        patch.handoff_policy === "allow"
          ? t("Gatilho salvo; o fluxo agora segue mesmo com a equipe atendendo.")
          : t("Gatilho atualizado."),
      );
    },
    onError: (err) => showApiError(err),
  });
}

/** PATCH send_window — horário de envio próprio do fluxo (0444); `null` volta ao da organização. */
export function useUpdateSendWindow(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (send_window: JanelaDoFluxo | null) => {
      const res = await apiClient.patch<SingleResponse>(`/api/v1/ai/followup-flows/${id}`, { send_window });
      return res.data;
    },
    onSuccess: (updated) => {
      qc.setQueryData<FollowupFlowDetailRow>(followupFlowQueryKey(id), (prev) =>
        prev ? { ...prev, ...updated } : prev,
      );
      toast.success(t("Horário de envio do fluxo atualizado."));
    },
    onError: (err) => showApiError(err),
  });
}

export function useRenameFollowupFlow() {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const res = await apiClient.patch<SingleResponse>(`/api/v1/ai/followup-flows/${id}`, { name });
      return res.data;
    },
    onSuccess: (updated) => {
      qc.setQueryData<FollowupFlowDetailRow>(followupFlowQueryKey(updated.id), (prev) =>
        prev ? { ...prev, ...updated } : prev,
      );
      qc.invalidateQueries({ queryKey: ["followup", "flows", "list"] });
      toast.success(t("Fluxo renomeado."));
    },
  });
}

export function useUpdateHandoffPolicy(id: string) {
  const t = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (handoff_policy: "pause" | "cancel" | "allow") => {
      const res = await apiClient.patch<SingleResponse>(`/api/v1/ai/followup-flows/${id}`, {
        handoff_policy,
      });
      return res.data;
    },
    onSuccess: (updated) => {
      qc.setQueryData<FollowupFlowDetailRow>(followupFlowQueryKey(id), (prev) =>
        prev ? { ...prev, ...updated } : prev,
      );
      toast.success(t("Regra de quando a equipe assume atualizada."));
    },
    onError: (err) => showApiError(err),
  });
}
