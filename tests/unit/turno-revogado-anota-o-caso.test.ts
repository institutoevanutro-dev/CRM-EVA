import type { Pool } from "pg";
import { expect, it } from "vitest";
import { StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import { encerrarTurnoRevogado } from "@/lib/atendimento/turno-revogado";

// "Assumir"/"Transferir" revoga o case_reply_turn e o worker sai por
// encerrarTurnoRevogado, ANTES do caminho comum. O retorno que não saiu tem de
// ficar na timeline do caso também por aqui, não só no aviso da Central.
// Porte do projeto original (DeskcommCRM PR #5399, de @webtecnica).
const CASO = "44444444-4444-4444-8444-444444444444";

function poolFalso(revogado: boolean) {
  const consultas: { sql: string; params: unknown[] }[] = [];
  const pool = {
    query: async (sql: string, params: unknown[] = []) => {
      consultas.push({ sql, params });
      if (sql.includes("fn_autonomous_turn_revoked")) return { rows: [{ revogado }], rowCount: 1 };
      if (sql.includes("select conversation_id from agent_cases")) return { rows: [{ conversation_id: "c" }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    },
  } as unknown as Pool;
  return { pool, consultas };
}

const job = {
  id: "j",
  organization_id: "o",
  contact_id: "k",
  kind: "case_reply_turn",
  payload: { case_id: CASO },
} as never;

it("turno de caso revogado: o motivo vai à timeline do caso, ao lado do aviso", async () => {
  const { pool, consultas } = poolFalso(true);
  expect(await encerrarTurnoRevogado(pool, job, "w", new StaleServiceBoundaryError(), { warn() {} })).toBe(true);
  const nota = consultas.find((c) => c.sql.includes("insert into agent_case_events"));
  expect(nota?.params.slice(0, 3)).toEqual([
    "o",
    CASO,
    "Retorno ao cliente NÃO enviado: uma pessoa assumiu a conversa antes do envio",
  ]);
});

it("turno não revogado: nada é anotado", async () => {
  const { pool, consultas } = poolFalso(false);
  expect(await encerrarTurnoRevogado(pool, job, "w", new StaleServiceBoundaryError(), { warn() {} })).toBe(false);
  expect(consultas.some((c) => c.sql.includes("insert into agent_case_events"))).toBe(false);
});
