/**
 * R1 da revisão do #774 — o turno da pendência que DEVOLVE à equipe antes de
 * `runAgentTurn` (roteador, modo assistido, agente pausado) também consome o
 * marcador. Antes, o consumo morava dentro de `runAgentTurn`, e esses ramos
 * saíam sem ele: com `resume_on_handback` ligado, cada devolução reenfileirava
 * a mesma mensagem, para sempre.
 *
 * NÃO prova: Postgres real (dublê de pool).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/agent-engine/agent/robo-do-outro-lado", () => ({ pararSeForRoboDoOutroLado: async () => false }));
vi.mock("@/lib/agent-engine/agent/espera-da-midia", () => ({
  esperarMidiaDerivavel: async () => ({ desfecho: "nada_pendente", recheques: 0 }),
}));
vi.mock("@/lib/agent-engine/agent/resolve-turn-agent", () => ({
  resolveConversationTurn: async () => ({ config: null, routerId: "r", intentName: null, confidence: null, outcome: "equipe" }),
}));
vi.mock("@/lib/agent-engine/agent/turno-da-equipe", () => ({ passarTurnoAEquipeSeForOCaso: async () => true }));

import { createInboundTurnHandler, type InboundTurnDeps } from "@/lib/agent-engine/agent/inbound-turn";
import type { JobRow } from "@/lib/agent-engine/queue/queue";
import { CHAVE_PENDENCIA_NA_PAUSA } from "@/lib/escalacao/pendencia-na-pausa";

const ORG = "00000000-0000-4000-8000-000000000001";
const CONVERSA = "00000000-0000-4000-8000-000000000003";
const MSG = "00000000-0000-4000-8000-000000000005";

function job(origem?: string): JobRow {
  return {
    id: "00000000-0000-4000-8000-0000000000aa",
    organization_id: ORG,
    contact_id: "00000000-0000-4000-8000-000000000002",
    kind: "inbound_turn",
    payload: {
      conversation_id: CONVERSA,
      contact_id: "00000000-0000-4000-8000-000000000002",
      channel_session_id: "00000000-0000-4000-8000-000000000004",
      inbound_message_id: MSG,
      crm_event_id: "00000000-0000-4000-8000-000000000006",
      ...(origem ? { origem } : {}),
    },
    status: "running",
    attempts: 1,
  } as unknown as JobRow;
}

async function rodar(j: JobRow) {
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => ({ rows: [], rowCount: 0 }));
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
  await createInboundTurnHandler({ log, knobs: {} } as unknown as InboundTurnDeps)(j, { query } as never, { workerId: "w" });
  return query.mock.calls.filter(
    ([sql, params]) => /metadata - \$3/.test(sql) && (params ?? []).includes(CHAVE_PENDENCIA_NA_PAUSA),
  );
}

describe("R1: pendência consumida mesmo quando o roteador devolve à equipe", () => {
  it("⭐ o roteador passa à equipe calado e o marcador da mesma mensagem sai", async () => {
    const consumos = await rodar(job("pendencia_na_pausa"));
    expect(consumos, "devolução à equipe deixou o marcador; a próxima devolução repete o turno").toHaveLength(1);
    expect(consumos[0]![1]).toEqual([ORG, CONVERSA, CHAVE_PENDENCIA_NA_PAUSA, MSG]);
  });

  it("controle: turno comum não mexe no marcador", async () => {
    expect(await rodar(job())).toHaveLength(0);
  });
});
