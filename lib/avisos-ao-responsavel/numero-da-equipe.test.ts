import { describe, expect, it, vi } from "vitest";

import { ehNumeroDeAvisoDaEquipe, numeroEstaNaLista } from "@/lib/avisos-ao-responsavel/numero-da-equipe";

function banco(resposta: { data: unknown; error: { message: string } | null }) {
  const filtros: Array<[string, string, unknown]> = [];
  const from = vi.fn(() => {
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filtros.push(["eq", c, v]), q),
      is: (c: string, v: unknown) => (filtros.push(["is", c, v]), q),
      not: (c: string, _op: string, v: unknown) => (filtros.push(["not", c, v]), q),
      then: (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) => Promise.resolve(resposta).then(ok, falha),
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
    const b = banco({ data: [{ whatsapp_avisos: "5527990002201" }, { whatsapp_avisos: null }], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(b.cliente, "org-1", "+5527990002201")).toBe(true);
    expect(b.from).toHaveBeenCalledWith("user_organizations");
    expect(b.filtros).toContainEqual(["eq", "organization_id", "org-1"]);
    expect(b.filtros).toContainEqual(["is", "revoked_at", null]);
  });

  it("na dúvida a mensagem passa: sem telefone ou com erro de leitura, não é da equipe", async () => {
    const vazio = banco({ data: [], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(vazio.cliente, "org-1", null)).toBe(false);
    expect(vazio.from).not.toHaveBeenCalled();
    const quebrado = banco({ data: null, error: { message: "fora do ar" } });
    expect(await ehNumeroDeAvisoDaEquipe(quebrado.cliente, "org-1", "+5527990002201")).toBe(false);
  });
});
