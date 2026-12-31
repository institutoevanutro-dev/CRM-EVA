import { describe, expect, it } from "vitest";

import { sql } from "./psql-transporte";

/**
 * R5 da revisão do #774 (migration 0470): a fila `queued` de saída tem índice
 * parcial. O `recover-stuck-messages` (1×/min) e o vigia leem
 * `direction='outbound' and status='queued'`; sem o índice, varrem `messages`.
 * O predicado precisa ser IMPLICADO pelo WHERE das consultas — escrito
 * diferente, o índice existe e não serve nada.
 */
describe("migration 0470: índice parcial da queued de saída", () => {
  it("existe em messages, com o predicado das consultas", () => {
    const def = sql(`select indexdef from pg_indexes
                      where schemaname = 'public' and indexname = 'idx_messages_outbound_queued';`);
    expect(def, "o baseline não criou o índice").toContain("ON public.messages");
    expect(def).toContain("direction = 'outbound'");
    expect(def).toContain("status = 'queued'");
  });
});
