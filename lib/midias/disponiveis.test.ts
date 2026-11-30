import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blocoDaBiblioteca, carregarMidiasProntas } from "./disponiveis";
import { LIMITE_DE_MIDIAS_NA_CONVERSA } from "./esquemas";

const ORG = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const variante = (item: string, mime = "image/jpeg") => [
  { key: "A", storage_path: `${ORG}/${item}/a.jpg`, mime, size_bytes: 10 },
];
const linha = (n: number, o: Record<string, unknown> = {}) => ({
  id: id(n), title: `Item ${String(n).padStart(3, "0")}`, when_to_use: "quando perguntar", tags: ["x", "y"],
  variants: variante(id(n)), contains_person: false,
  consent_signed_at: null, consent_expires_at: null, consent_revoked_at: null, ...o,
});
const pool = (rows: unknown[]) => ({ query: async () => ({ rows }) }) as never;
const HOJE = "2026-10-08";

describe("carregarMidiasProntas", () => {
  it("pronta entra; sem termo, vencido, revogado, sem arquivo e caminho alheio não", async () => {
    const rows = [
      linha(1),
      linha(2, { contains_person: true }),
      linha(3, { contains_person: true, consent_signed_at: "2026-01-01", consent_expires_at: "2026-10-07" }),
      linha(4, { contains_person: true, consent_signed_at: "2026-01-01", consent_revoked_at: "2026-02-01T00:00:00Z" }),
      linha(5, { variants: [] }),
      linha(6, { variants: variante("outro-item") }),
      linha(7, { variants: variante(id(7), "application/pdf") }),
      linha(8, { contains_person: true, consent_signed_at: "2026-01-01", consent_expires_at: HOJE }),
    ];
    const r = await carregarMidiasProntas(pool(rows), ORG, HOJE);
    expect(r.map((i) => i.id)).toEqual([id(1), id(8)]);
  });

  it("limita a LIMITE_DE_MIDIAS_NA_CONVERSA (60), na ordem de título, e avisa quantas ficaram de fora", async () => {
    expect(LIMITE_DE_MIDIAS_NA_CONVERSA).toBe(60);
    const rows = Array.from({ length: 75 }, (_, i) => linha(i + 1));
    const avisos: unknown[][] = [];
    const log = { warn: (...a: unknown[]) => avisos.push(a) } as never;
    const r = await carregarMidiasProntas(pool(rows), ORG, HOJE, log);
    expect(r).toHaveLength(60);
    expect(r.at(-1)?.id).toBe(id(60));
    expect(avisos).toEqual([
      ["biblioteca de mídias: itens prontos além do limite ficaram fora do prompt", { prontas: 75, limite: 60 }],
    ]);
  });

  it("até o limite não avisa nada (32 prontas: o caso que escondia 2 com o teto de 30)", async () => {
    const rows = Array.from({ length: 32 }, (_, i) => linha(i + 1));
    const avisos: unknown[][] = [];
    const log = { warn: (...a: unknown[]) => avisos.push(a) } as never;
    expect(await carregarMidiasProntas(pool(rows), ORG, HOJE, log)).toHaveLength(32);
    expect(avisos).toEqual([]);
  });

  it("item fora da IA (offered_to_ai = false) é filtrado no SQL, antes do limit", async () => {
    const sqls: string[] = [];
    const db = { query: async (sql: string) => (sqls.push(sql), { rows: [] }) } as never;
    await carregarMidiasProntas(db, ORG, HOJE);
    expect(sqls[0]).toMatch(/where organization_id = \$1\s+and offered_to_ai\s+order by title\s+limit 200/);
  });
});

describe("falha na consulta", () => {
  it("devolve [] e registra aviso estruturado", async () => {
    const avisos: unknown[][] = [];
    const log = { warn: (...a: unknown[]) => avisos.push(a) } as never;
    const db = { query: async () => { throw new TypeError("boom"); } } as never;
    expect(await carregarMidiasProntas(db, ORG, HOJE, log)).toEqual([]);
    expect(avisos).toEqual([["biblioteca de mídias indisponível neste turno", { error: "TypeError" }]]);
  });
});

describe("blocoDaBiblioteca", () => {
  it("colapsa espaços e quebras de linha: uma linha por item", () => {
    const b = blocoDaBiblioteca([{ id: "i", title: "A\n  B", when_to_use: "x\r\n\ny   z", tags: ["t\n1", "u"] }]);
    expect(b?.split("\n").at(-1)).toBe("- i · A B · quando usar: x y z · etiquetas: t 1, u");
    expect(b?.split("\n")).toHaveLength(3);
  });
  it("null para lista vazia", () => expect(blocoDaBiblioteca([])).toBeNull());
  it("formato exato da linha", () => {
    const b = blocoDaBiblioteca([{ id: "abc", title: "Antes e depois", when_to_use: "dúvida de resultado", tags: ["a", "b"] }]);
    expect(b?.startsWith("BIBLIOTECA DE MÍDIAS\n")).toBe(true);
    expect(b?.split("\n").at(-1)).toBe("- abc · Antes e depois · quando usar: dúvida de resultado · etiquetas: a, b");
    expect(b).not.toContain("—");
  });
});

describe("wiring no turno", () => {
  it("o bloco só entra no system quando não é nulo e a lista fica no turno", () => {
    const src = readFileSync("lib/agent-engine/agent/inbound-turn.ts", "utf8");
    expect(src).toContain("const midiasProntas: MidiaDisponivel[] = await carregarMidiasProntas(pool, tenantId, undefined, runLog)");
    expect(src).toMatch(/const blocoMidias = blocoDaBiblioteca\(midiasProntas\);\s*if \(blocoMidias\) blocosResidentes\.push\(blocoMidias\)/);
  });
});
