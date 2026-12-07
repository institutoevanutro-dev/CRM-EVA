import { beforeEach, describe, expect, it, vi } from "vitest";

import { acquireDebounce } from "@/lib/ai/rag/debounce";
import { createAdminClient } from "@/lib/supabase/admin";
import { processRagIndexer } from "@/workers/rag-indexer";

/**
 * Leitura da fonte que FALHA não é fonte apagada (porte do upstream #5709).
 *
 * `carregarFonte` ignorava o `error` da consulta: um soluço do banco (ex.:
 * SQLSTATE 57014) devolvia `data: null`, o worker respondia `skipped:
 * fonte_nao_encontrada`, o drain gravava o evento como consumido e a edição do
 * material nunca mais era indexada. Agora a falha vira `error` — o drain tenta
 * de novo com backoff — e só a fonte que de fato não existe é pulada.
 */
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/ai/rag/debounce", () => ({ acquireDebounce: vi.fn() }));
vi.mock("@/lib/ai/rag/ingest/documento", () => ({
  extrairTextoDoArquivo: vi.fn(),
  ErroDeExtracao: class ErroDeExtracao extends Error {},
}));

const EVENTO = {
  id: "ev-1",
  organization_id: "org-1",
  event_type: "knowledge_source.updated",
  payload: { knowledge_source_id: "ks-1" },
  created_at: new Date().toISOString(),
};

const FONTE = {
  id: "ks-1",
  organization_id: "org-1",
  agent_id: null,
  source_type: "faq",
  name: "FAQ da clínica",
  status: "ready",
  is_active: true,
  source_metadata: null,
};

let leitura: { data: unknown; error: { code: string; message: string } | null };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(acquireDebounce).mockResolvedValue(false as never);
  vi.mocked(createAdminClient).mockReturnValue({
    from: () => {
      const cadeia = {
        select: () => cadeia,
        eq: () => cadeia,
        maybeSingle: () => Promise.resolve(leitura),
      };
      return cadeia;
    },
  } as never);
});

describe("rag-indexer — leitura da fonte antes de indexar", () => {
  it("leitura que falha devolve error (o drain tenta de novo) e não pega o debounce", async () => {
    leitura = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };

    const r = await processRagIndexer(EVENTO as never);

    expect(r).toMatchObject({ status: "error", detail: expect.stringContaining("57014") });
    expect(acquireDebounce).not.toHaveBeenCalled();
  });

  it("com o banco de volta, a mesma edição segue adiante", async () => {
    leitura = { data: FONTE, error: null };

    const r = await processRagIndexer(EVENTO as never);

    // Passou da resolução da fonte: chegou ao debounce (aqui dublado como ocupado).
    expect(acquireDebounce).toHaveBeenCalledOnce();
    expect(r).toMatchObject({ status: "skipped", detail: "debounced" });
  });

  it("fonte que de fato não existe continua sendo pulada", async () => {
    leitura = { data: null, error: null };

    const r = await processRagIndexer(EVENTO as never);

    expect(r).toMatchObject({ status: "skipped", detail: "fonte_nao_encontrada" });
    expect(acquireDebounce).not.toHaveBeenCalled();
  });
});
