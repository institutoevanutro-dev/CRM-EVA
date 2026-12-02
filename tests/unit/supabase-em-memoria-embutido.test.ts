/**
 * O dublê `tests/helpers/supabase-em-memoria.ts` trata filtro em relação
 * embutida (`.or(..., { referencedTable })`) como o PostgREST trata:
 *
 * - com `!inner` no `select`, a linha-pai some quando o embutido não casa;
 * - SEM `!inner`, a linha-pai fica e só o embutido vem nulo.
 *
 * Enquanto o dublê cortava a linha-pai sempre, tirar o `!inner` de uma rota
 * deixava os testes dela verdes, e em produção a tela mostraria a fila inteira
 * com o contato em branco.
 */
import { describe, expect, it } from "vitest";

import { supabaseEmMemoria } from "@/tests/helpers/supabase-em-memoria";

const banco = () =>
  supabaseEmMemoria({
    inscricoes: [
      { id: "i1", contact_id: "c1", contacts: { id: "c1", name: "Ana Exemplo" } },
      { id: "i2", contact_id: "c2", contacts: { id: "c2", name: "Bruno Exemplo" } },
    ],
  }).cliente;

describe("dublê do banco: filtro em relação embutida", () => {
  it("com !inner, a linha-pai some quando o embutido não casa", async () => {
    const { data } = await banco()
      .from("inscricoes")
      .select("id, contacts:contact_id!inner(id, name)")
      .or("name.ilike.%ana%", { referencedTable: "contacts" });
    expect((data as Array<{ id: string }>).map((l) => l.id)).toEqual(["i1"]);
  });

  it("sem !inner, a linha-pai fica e o embutido vem nulo", async () => {
    const { data } = await banco()
      .from("inscricoes")
      .select("id, contacts:contact_id(id, name)")
      .or("name.ilike.%ana%", { referencedTable: "contacts" });
    expect(data).toEqual([
      { id: "i1", contact_id: "c1", contacts: { id: "c1", name: "Ana Exemplo" } },
      { id: "i2", contact_id: "c2", contacts: null },
    ]);
  });

  it("recusa filtro numa relação que o select não embute", async () => {
    const consulta = banco()
      .from("inscricoes")
      .select("id, contacts:contact_id!inner(id, name)")
      .or("name.ilike.%ana%", { referencedTable: "contato" });
    await expect(consulta).rejects.toThrow(/não embute/);
  });
});
