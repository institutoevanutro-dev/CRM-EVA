/**
 * useImportContacts — POST multipart de UM lote de CSV para /api/v1/contacts/import.
 *
 * A planilha inteira não vai numa requisição só: o diálogo a divide em lotes
 * (`lib/csv/lotes.ts`) e chama `enviarLote` para cada um, em sequência. Este
 * hook só sabe enviar um lote e dizer, com `FalhaDoLote`, se a falha foi de
 * rede/servidor (resultado incerto) ou uma recusa do conteúdo.
 *
 * Usa fetch cru (não o apiClient) porque o client serializa body como JSON e
 * não fala FormData — mesmo padrão de hooks/ai/useSkills.ts.
 *
 * Portado do projeto original (DeskcommCRM, PR #5617 de rrfj10).
 */
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { ApiErrorBody } from "@/lib/api/types";
import { FalhaDoLote } from "@/lib/csv/lotes";
import { randomId } from "@/lib/random-id";

export interface ImportContactsResult {
  total_linhas: number;
  imported: number;
  skipped_duplicates: number;
  errors: Array<{ linha: number; motivo: string }>;
  /** Linhas importadas com algo deixado de fora (ex.: CPF sem cifra). */
  avisos: Array<{ linha: number; motivo: string }>;
}

export async function enviarLoteDeContatos(texto: string): Promise<ImportContactsResult> {
  const form = new FormData();
  form.append("file", new File([texto], "lote.csv", { type: "text/csv" }));
  let res: Response;
  try {
    res = await fetch("/api/v1/contacts/import", {
      method: "POST",
      headers: { "Idempotency-Key": randomId() },
      body: form,
      credentials: "same-origin",
    });
  } catch {
    throw new FalhaDoLote("Não foi possível enviar o arquivo.", null);
  }
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // Proxy devolveu HTML (504 do Traefik, por exemplo): não é recado para a tela.
    parsed = null;
  }
  if (!res.ok) {
    const e = (parsed as ApiErrorBody | null)?.error;
    throw new FalhaDoLote(e?.message ?? "O servidor não respondeu como esperado.", res.status);
  }
  const data = (parsed as { data?: ImportContactsResult } | null)?.data;
  if (!data) throw new FalhaDoLote("Resposta inesperada do servidor.", res.status);
  return data;
}

export function useImportContacts() {
  const qc = useQueryClient();
  const aoTerminar = useCallback(() => {
    // A lista pode ter crescido em qualquer página/filtro — invalida tudo.
    void qc.invalidateQueries({ queryKey: ["contacts"] });
  }, [qc]);
  return { enviarLote: enviarLoteDeContatos, aoTerminar };
}
