import { describe, expect, it } from "vitest";

import { midpoint } from "@/lib/kanban/fractional-indexing";
import { proximoNaEtapaInteira } from "@/lib/kanban/vizinho-na-etapa";
import {
  CARDS_POR_VEZ,
  CARDS_POR_VEZ_NA_ABERTA,
  cardsVisiveisDaColuna,
  limiteQueMostra,
  passoDaColuna,
} from "@/lib/kanban/limite-da-coluna";
import type { Lead } from "@/lib/types/leads";

function negocios(n: number): Lead[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `l-${String(i).padStart(4, "0")}`,
    stage_id: "s-perdido",
    position_in_stage: (i + 1) * 1000,
  })) as unknown as Lead[];
}

describe("limite da coluna (#4788)", () => {
  it("ganho e perda andam de 50; a aberta, de 100 (#5628 do original)", () => {
    expect(passoDaColuna({ is_won: true })).toBe(CARDS_POR_VEZ);
    expect(passoDaColuna({ is_lost: true })).toBe(CARDS_POR_VEZ);
    expect(passoDaColuna({ is_won: false, is_lost: null })).toBe(CARDS_POR_VEZ_NA_ABERTA);
    expect([CARDS_POR_VEZ, CARDS_POR_VEZ_NA_ABERTA]).toEqual([50, 100]);
  });

  it("o corte devolve o prefixo; coluna que cabe volta inteira", () => {
    const todos = negocios(120);
    expect(cardsVisiveisDaColuna(todos, 200)).toBe(todos);
    expect(cardsVisiveisDaColuna(todos, CARDS_POR_VEZ)).toEqual(todos.slice(0, CARDS_POR_VEZ));
  });

  it("os fixos sobem o limite até eles, e o limite nunca desce", () => {
    const todos = negocios(120);
    expect(limiteQueMostra(todos, { limite: 50, fixos: ["l-0079", null] })).toBe(80);
    expect(limiteQueMostra(todos, { limite: 100, fixos: ["l-0010"] })).toBe(100);
    expect(limiteQueMostra(todos, { limite: 50, fixos: ["fora-da-coluna"] })).toBe(50);
  });

  it("o corte é um PREFIXO: soltar no fim da parte mostrada cai entre o 50º e o 51º (escondido)", () => {
    const todos = negocios(120);
    // A conta do `KanbanBoard.handleDragEnd`: a lista de destino é a da etapa
    // inteira, o índice é o do dnd na parte mostrada.
    const arrastadoId = "l-de-outra-etapa";
    const destList = todos.filter((l) => l.id !== arrastadoId);
    const indice = CARDS_POR_VEZ; // logo abaixo do último mostrado
    const antes = destList[indice - 1]!;
    const depois = proximoNaEtapaInteira(antes, destList[indice] ?? null, todos, arrastadoId);
    expect(antes.id).toBe("l-0049");
    expect(depois?.id).toBe("l-0050"); // o primeiro escondido, não "nenhum"
    const pos = midpoint(antes.position_in_stage, depois?.position_in_stage ?? null);
    expect(pos).toBeGreaterThan(antes.position_in_stage);
    expect(pos).toBeLessThan(todos[50]!.position_in_stage);
  });

  it("coluna ABERTA cortada em 100: soltar abaixo do 100º cai antes do 101º real, não depois do último mostrado", () => {
    const todos = negocios(250);
    const destList = todos.filter((l) => l.id !== "l-de-outra-etapa");
    const indice = CARDS_POR_VEZ_NA_ABERTA;
    const antes = destList[indice - 1]!;
    const depois = proximoNaEtapaInteira(antes, destList[indice] ?? null, todos, "l-de-outra-etapa");
    expect(antes.id).toBe("l-0099");
    expect(depois?.id).toBe("l-0100");
    const pos = midpoint(antes.position_in_stage, depois?.position_in_stage ?? null);
    expect(pos).toBeGreaterThan(antes.position_in_stage);
    expect(pos).toBeLessThan(todos[100]!.position_in_stage);
    // E o card solto ali entra na tela: o limite sobe até ele.
    const depoisDeSolto = [...todos.slice(0, 100), { ...todos[0]!, id: "solto" }, ...todos.slice(100)];
    expect(limiteQueMostra(depoisDeSolto, { limite: CARDS_POR_VEZ_NA_ABERTA, fixos: ["solto"] })).toBe(101);
  });
});
