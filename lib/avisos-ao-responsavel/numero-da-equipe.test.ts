import { describe, expect, it, vi } from "vitest";

import { ehNumeroDeAvisoDaEquipe, numeroEstaNaLista } from "@/lib/avisos-ao-responsavel/numero-da-equipe";

/** Aplica o `.in()` como o PostgREST: a prova de que o filtro de papel existe é o resultado, não a chamada. */
function banco(resposta: { data: Array<Record<string, unknown>> | null; error: { message: string } | null }) {
  const filtros: Array<[string, string, unknown]> = [];
  const from = vi.fn(() => {
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filtros.push(["eq", c, v]), q),
      is: (c: string, v: unknown) => (filtros.push(["is", c, v]), q),
      in: (c: string, v: unknown[]) => (filtros.push(["in", c, v]), q),
      not: (c: string, _op: string, v: unknown) => (filtros.push(["not", c, v]), q),
      then: (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) => {
        const linhas = resposta.data?.filter((l) =>
          filtros.every(([op, c, v]) => op !== "in" || (v as unknown[]).includes(l[c])),
        );
        return Promise.resolve({ ...resposta, data: linhas ?? null }).then(ok, falha);
      },
    };
    return q;
  });
  return { cliente: { from } as never, filtros, from };
}

describe("numeroEstaNaLista", () => {
  it("casa com e sem o nono dígito, e só com o número da lista", () => {
    expect(numeroEstaNaLista("+5527990002201", ["5527990002201"])).toBe(true);
    expect(numeroEstaNaLista("+552790002201", ["5527990002201"])).toBe(true);
    expect(numeroEstaNaLista("+5527990009999", ["5527990002201"])).toBe(false);
  });
});

describe("ehNumeroDeAvisoDaEquipe", () => {
  it("lê só os membros ativos desta organização", async () => {
    const b = banco({
      data: [
        { whatsapp_avisos: "5527990002201", role: "agent" },
        { whatsapp_avisos: null, role: "manager" },
      ],
      error: null,
    });
    expect(await ehNumeroDeAvisoDaEquipe(b.cliente, "org-1", "+5527990002201")).toBe(true);
    expect(b.from).toHaveBeenCalledWith("user_organizations");
    expect(b.filtros).toContainEqual(["eq", "organization_id", "org-1"]);
    expect(b.filtros).toContainEqual(["is", "revoked_at", null]);
  });

  // O aviso da conversa no oficial sai por outro número da clínica, e o "ok" do
  // responsável chega a esse número. A consulta não pode ganhar filtro de número.
  // O descarte do "ok" na ingestão é de `ingest-numero-da-equipe.test.ts`.
  it("a consulta filtra só organização, papel, revogação e número salvo: nenhum filtro de número da clínica", async () => {
    const b = banco({ data: [{ whatsapp_avisos: "5527990002201", role: "agent" }], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(b.cliente, "org-1", "+5527990002201")).toBe(true);
    expect(b.filtros.map(([op, coluna]) => `${op}:${coluna}`).sort()).toEqual([
      "eq:organization_id",
      "in:role",
      "is:revoked_at",
      "not:whatsapp_avisos",
    ]);
  });

  it("número salvo de quem NÃO atende (rebaixado a viewer) não é descartado: é o critério do motor", async () => {
    const b = banco({ data: [{ whatsapp_avisos: "5527990002201", role: "viewer" }], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(b.cliente, "org-1", "+5527990002201")).toBe(false);
  });

  it("na dúvida a mensagem passa: sem telefone ou com erro de leitura, não é da equipe", async () => {
    const vazio = banco({ data: [], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(vazio.cliente, "org-1", null)).toBe(false);
    expect(vazio.from).not.toHaveBeenCalled();
    const quebrado = banco({ data: null, error: { message: "fora do ar" } });
    expect(await ehNumeroDeAvisoDaEquipe(quebrado.cliente, "org-1", "+5527990002201")).toBe(false);
  });
});
