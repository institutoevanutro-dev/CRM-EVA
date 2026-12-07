import { beforeEach, describe, expect, it, vi } from "vitest";

import { resolverChaveDeEmbedding } from "@/lib/ai/embeddings/chave";
import { acquireDebounce } from "@/lib/ai/rag/debounce";
import { createAdminClient } from "@/lib/supabase/admin";
import { processRagIndexer } from "@/workers/rag-indexer";

/**
 * "Já há um aviso ABERTO para esta fonte?" pergunta pelo ESTADO, não pela data.
 *
 * `avisarNaCentral` filtrava por `resolved_at is null`. Um aviso resolvido sem
 * data (até a migration 0457 vários escritores resolviam sem gravá-la, e a cura
 * não inventa a data que falta) passava por aberto para sempre: o material
 * voltava a falhar e ninguém era avisado de novo.
 *
 * A tabela de avisos aqui é de mentira, mas APLICA os filtros que o código
 * manda: trocar o filtro muda o resultado.
 */
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/ai/rag/debounce", () => ({ acquireDebounce: vi.fn() }));
vi.mock("@/lib/ai/embeddings/chave", () => ({ resolverChaveDeEmbedding: vi.fn() }));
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

type Aviso = Record<string, unknown>;
let avisos: Aviso[];

const avisoDaFonte = (campos: Aviso): Aviso => ({
  organization_id: "org-1",
  kind: "conhecimento_nao_indexado",
  ref_id: "ks-1",
  ...campos,
});

function tabelaDeAvisos() {
  const filtros: Array<(a: Aviso) => boolean> = [];
  const cadeia = {
    select: () => cadeia,
    eq: (coluna: string, valor: unknown) => (filtros.push((a) => a[coluna] === valor), cadeia),
    is: (coluna: string, valor: unknown) => (filtros.push((a) => (a[coluna] ?? null) === valor), cadeia),
    in: (coluna: string, valores: unknown[]) => (filtros.push((a) => valores.includes(a[coluna])), cadeia),
    maybeSingle: () =>
      Promise.resolve({ data: avisos.find((a) => filtros.every((f) => f(a))) ?? null, error: null }),
    insert: (linha: Aviso) => {
      avisos.push({ status: "open", resolved_at: null, ...linha });
      return Promise.resolve({ error: null });
    },
  };
  return cadeia;
}

function tabelaDeFontes() {
  const cadeia = {
    select: () => cadeia,
    update: () => cadeia,
    eq: () => cadeia,
    maybeSingle: () => Promise.resolve({ data: FONTE, error: null }),
  };
  return cadeia;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(acquireDebounce).mockResolvedValue(true as never);
  // Sem chave de embedding: o caminho que carimba a fonte e avisa na Central.
  vi.mocked(resolverChaveDeEmbedding).mockResolvedValue(null);
  vi.mocked(createAdminClient).mockReturnValue({
    from: (tabela: string) => (tabela === "agent_inbox_items" ? tabelaDeAvisos() : tabelaDeFontes()),
  } as never);
});

describe("rag-indexer — o aviso de material que não entrou na base", () => {
  it.each([
    ["sem data (como os de antes da 0457)", null],
    ["com data", "2026-12-01T10:00:00Z"],
  ])("aviso já resolvido, %s, não impede o aviso novo", async (_nome, resolvidoEm) => {
    avisos = [avisoDaFonte({ status: "resolved", resolved_at: resolvidoEm })];

    const r = await processRagIndexer(EVENTO as never);

    expect(r).toMatchObject({ status: "retry", detail: "sem_chave_de_embedding" });
    expect(avisos).toHaveLength(2);
    expect(avisos[1]).toMatchObject({ kind: "conhecimento_nao_indexado", ref_id: "ks-1", status: "open" });
  });

  it.each(["open", "ack"])("com um aviso %s para a mesma fonte, não abre outro", async (estado) => {
    avisos = [avisoDaFonte({ status: estado, resolved_at: null })];

    await processRagIndexer(EVENTO as never);

    expect(avisos).toHaveLength(1);
  });

  it("aviso aberto de OUTRA fonte não conta", async () => {
    avisos = [avisoDaFonte({ ref_id: "ks-2", status: "open", resolved_at: null })];

    await processRagIndexer(EVENTO as never);

    expect(avisos).toHaveLength(2);
  });
});
