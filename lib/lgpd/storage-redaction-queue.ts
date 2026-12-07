/**
 * Storage redaction queue — drains `storage_redaction_queue` rows enqueued by
 * the cascade RPC and removes the underlying objects from Supabase Storage.
 *
 * Reads pending rows and records each removal outcome (deleted | skipped |
 * failed, or pending again for a retry). A later tick can retry a pending row
 * if recording its outcome fails after the object was removed.
 */

import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

export interface DrainStats {
  attempted: number;
  deleted: number;
  failed: number;
  skipped: number;
}

interface QueueRow {
  id: string;
  organization_id: string;
  bucket: string;
  object_path: string;
  attempts: number;
}

const MAX_ATTEMPTS = 3;
const DEFAULT_BATCH = 50;

/**
 * Pull up to `limit` pending rows and process them sequentially.
 *
 * Caller responsibility: throttle invocation via cron. The function returns
 * after one batch — repeat invocation drains the rest.
 */
export async function drainStorageRedactionQueue(
  opts: { limit?: number } = {},
): Promise<DrainStats> {
  const admin = createAdminClient();
  const limit = opts.limit ?? DEFAULT_BATCH;

  // Claim and message attachment lock the same row: cleanup cannot delete media
  // while an accepted message is attaching it. Failed removals retry after the lease.
  const { data: expired, error: claimError } = await admin.rpc("fn_claim_expired_outbound_media", { p_limit: limit });
  if (claimError) logger.warn("[media-cleanup] claim failed", { code: claimError.code });
  for (const upload of expired ?? []) {
    const { error: removeError } = await admin.storage.from("whatsapp-media").remove([upload.object_path]);
    if (!removeError || /not\s+found|not_found|no such/i.test(removeError.message ?? "")) {
      await admin.from("outbound_media_uploads").update({ state: "deleted" })
        .eq("object_path", upload.object_path).eq("organization_id", upload.organization_id).eq("state", "deleting");
    }
  }

  const stats: DrainStats = { attempted: 0, deleted: 0, failed: 0, skipped: 0 };

  const { data: rows, error } = await admin
    .from("storage_redaction_queue")
    .select("id, organization_id, bucket, object_path, attempts")
    .eq("status", "pending")
    .order("enqueued_at", { ascending: true })
    .limit(limit);

  if (error) {
    logger.error("[lgpd-redact-worker] queue select failed", {
      error_message: error.message,
    });
    // Fila ilegível NÃO é lote vazio: lança para o cron responder 500 e o
    // agendador registrar a rodada como falha (porte do #4776 do original).
    throw new Error(`storage_redaction_queue_read_failed: ${error.message}`);
  }

  const queueRows = (rows ?? []) as QueueRow[];

  for (const row of queueRows) {
    stats.attempted++;
    const nextAttempts = row.attempts + 1;

    // O desfecho do Storage e a gravação na fila andam separados (porte do
    // upstream #5699): uma falha do BANCO depois de um remove bem-sucedido não
    // pode gastar tentativa de Storage — a rodada seguinte relê o item e, com o
    // objeto já removido, grava `object_not_found`.
    let status: "deleted" | "skipped" | "pending" | "failed" = "deleted";
    let errorMessage: string | null = null;
    try {
      const { error: removeErr } = await admin.storage.from(row.bucket).remove([row.object_path]);
      if (removeErr) {
        // "not found" é objeto que já sumiu: idempotente.
        if (!/not\s+found|not_found|no such/i.test(removeErr.message ?? "")) {
          throw new Error(removeErr.message || "storage_remove_failed");
        }
        status = "skipped";
        errorMessage = "object_not_found";
      }
    } catch (err) {
      const terminal = nextAttempts >= MAX_ATTEMPTS;
      status = terminal ? "failed" : "pending";
      errorMessage = (err instanceof Error ? err.message : String(err)).slice(0, 500);
      logger.warn("[lgpd-redact-worker] media remove failed", {
        queue_id: row.id,
        organization_id: row.organization_id,
        attempts: nextAttempts,
        terminal,
      });
    }

    const { error: writeError } = await admin
      .from("storage_redaction_queue")
      .update({
        status,
        attempts: nextAttempts,
        processed_at: status === "pending" ? null : new Date().toISOString(),
        error_message: errorMessage,
      })
      .eq("organization_id", row.organization_id)
      .eq("id", row.id);
    // Gravação que falhou não é item processado: lança para o cron responder
    // 500, como já faz quando a LEITURA da fila falha (porte do #4776).
    if (writeError) throw new Error(`storage_redaction_queue_write_failed: ${writeError.message}`);
    if (status !== "pending") stats[status]++;
  }

  return stats;
}
