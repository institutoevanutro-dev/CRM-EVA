/**
 * A caixa "Avisar a equipe" (`notify_team`) do follow-up — DESATIVADA
 * (spec 2026-12-05, avisos ao responsável).
 *
 * Quem recebe o atendimento agora é o responsável do assunto, pelo WhatsApp
 * (`lib/avisos-ao-responsavel/`). Fluxo publicado com a caixa não quebra:
 *  1. o nó parseia e segue pela aresta `always`, sem abrir aviso e sem enviar nada;
 *  2. o adaptador de produção não tem mais `avisarEquipe`;
 *  3. o grafo ainda aceita o texto (fluxo antigo) e o publish não o exige mais;
 *  4. os avisos antigos do kind continuam com som e push, e o histórico antigo
 *     continua legível.
 */
import { describe, expect, it, vi } from "vitest";

import { createSupabaseAdminClient, runFollowupTick, type AdminClient } from "@/lib/followup/engine";
import { descreveEvento, resumoDoNo } from "@/lib/followup/eventos-legiveis";
import { flowGraphSchema, type FlowGraph } from "@/lib/followup/graph-schema";
import type { EnrollmentRow } from "@/lib/followup/node-handlers";
import { validateFlowForPublish } from "@/lib/followup/validate-publish";
import { pushDoAvisoDaCentral } from "@/lib/notifications/push-dos-avisos";
import { somDoAviso } from "@/lib/notifications/sons-da-org";

const ORG = "11111111-1111-4111-8111-111111111111";
const OUTRA_ORG = "99999999-9999-4999-8999-999999999999";
const CONTATO = "22222222-2222-4222-8222-222222222222";
const CONVERSA = "33333333-3333-4333-8333-333333333333";
const TEXTO = "Paciente não respondeu ao pós-consulta do dia 15";

function enrollment(): EnrollmentRow {
  const agora = new Date().toISOString();
  return {
    id: "e1",
    organization_id: ORG,
    pointer_id: "p1",
    version_id: "v1",
    contact_id: CONTATO,
    conversation_id: CONVERSA,
    current_node_id: "aviso",
    status: "active",
    next_eval_at: agora,
    claimed_until: null,
    attempts: 0,
    max_attempts: 3,
    last_error: null,
    steps_taken: 4,
    outcome: null,
    cancel_reason: null,
    started_at: agora,
    completed_at: null,
    updated_at: agora,
  };
}

const pos = { x: 0, y: 0 };
function grafo(texto = TEXTO): FlowGraph {
  return {
    nodes: [
      { id: "t1", type: "trigger", label: "Início", position: pos, config: {} },
      { id: "aviso", type: "notify_team", label: "Avisar dia 15", position: pos, config: { texto } },
      { id: "fim", type: "end", label: "Fim", position: pos, config: { outcome: "exhausted" } },
    ],
    edges: [
      { id: "a", source: "t1", target: "aviso", priority: 0, condition: { type: "always" } },
      { id: "b", source: "aviso", target: "fim", priority: 0, condition: { type: "always" } },
    ],
  };
}

function cenario() {
  const eventos: Array<Record<string, unknown>> = [];
  const patches: Array<Record<string, unknown>> = [];
  const enqueueJob = vi.fn(async () => {});
  const fila = [enrollment()];
  const db: AdminClient = {
    claimDueEnrollments: async () => fila.splice(0, fila.length),
    loadFlowGraph: async () => flowGraphSchema.parse(grafo()),
    loadLeadFacts: async () => ({ lead_stage: null, tags: [], steps_taken: 0, last_outcome: null }),
    loadEnrollmentEvents: async () => [],
    insertEnrollmentEvent: async (e) => {
      eventos.push(e as unknown as Record<string, unknown>);
      return { inserted: true };
    },
    updateEnrollment: async (_id, _org, patch) => {
      patches.push(patch as Record<string, unknown>);
    },
    loadLastInboundBody: async () => null,
    loadFlowPointerName: async () => null,
    insertDeadInboxItem: async () => {},
    persistirRespostaFollowup: async () => {},
  };
  return { deps: { db, clock: () => new Date("2026-11-10T12:00:00Z"), enqueueJob }, eventos, patches, enqueueJob };
}

describe("motor: a caixa desativada só avança", () => {
  it("segue pela aresta always, sem carimbo de aviso e sem enviar nada ao cliente", async () => {
    const c = cenario();
    const r = await runFollowupTick(c.deps);
    expect(r).toMatchObject({ failed: 0, advanced: 1 });
    expect(c.patches[0]).toMatchObject({ current_node_id: "fim", status: "active", steps_taken: 5 });
    expect(c.eventos[0]).toMatchObject({ node_id: "aviso", event_type: "node_advanced", payload: { next_node_id: "fim" } });
    expect(c.eventos[0]!.payload).not.toHaveProperty("aviso_equipe");
    expect(c.enqueueJob).not.toHaveBeenCalled();
  });

  it("o adaptador de produção não abre mais aviso na Central", () => {
    expect("avisarEquipe" in createSupabaseAdminClient({} as never)).toBe(false);
  });
});

describe("grafo e publish: fluxo antigo continua válido", () => {
  it("o grafo ainda aceita o texto guardado, até 140 caracteres", () => {
    expect(flowGraphSchema.safeParse(grafo()).success).toBe(true);
    expect(flowGraphSchema.safeParse(grafo("x".repeat(141))).success).toBe(false);
  });

  it("o publish não exige mais o texto", () => {
    expect(validateFlowForPublish(grafo(""))).toEqual({ ok: true });
    expect(validateFlowForPublish(grafo())).toEqual({ ok: true });
  });
});

// ─── Os avisos antigos do kind ───────────────────────────────────────────────

type Linha = Record<string, unknown>;
function cliente(tabelas: Record<string, Linha[]>) {
  return {
    from(tabela: string) {
      const filtros: Array<[string, unknown]> = [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const q: any = {
        select: () => q,
        eq: (coluna: string, valor: unknown) => (filtros.push([coluna, valor]), q),
        maybeSingle: async () => ({
          data: (tabelas[tabela] ?? []).find((l) => filtros.every(([c, v]) => l[c] === v)) ?? null,
          error: null,
        }),
      };
      return q;
    },
  };
}

describe("os avisos antigos ainda pedem gente", () => {
  it("tocam o som de pessoa na Central", () => {
    expect(somDoAviso({ kind: "followup_notify_team", ref_kind: "conversation" })).toBe("pessoa");
  });

  it("o push leva o texto da caixa e abre a conversa", async () => {
    const tabelas = {
      agent_inbox_items: [
        { id: "i1", organization_id: ORG, kind: "followup_notify_team", ref_kind: "conversation", ref_id: CONVERSA, title: TEXTO, body: "x" },
      ],
      organizations: [{ id: ORG, locale: "pt-BR" }],
    };
    const push = await pushDoAvisoDaCentral(cliente(tabelas) as never, ORG, "i1");
    expect(push).toMatchObject({ title: TEXTO, tag: "aviso:i1", href: `/app/inbox/${CONVERSA}` });
    expect(await pushDoAvisoDaCentral(cliente(tabelas) as never, OUTRA_ORG, "i1")).toBeNull();
  });
});

describe("histórico legível", () => {
  it("o passo antigo continua dizendo que avisou a equipe", () => {
    const no = resumoDoNo(grafo().nodes[1]!);
    const ev = descreveEvento(
      { event_type: "node_advanced", node_id: "aviso", payload: { next_node_id: "fim", aviso_equipe: true }, created_at: "" } as never,
      { aviso: no },
      "pt-BR",
    );
    expect(ev.titulo).toBe("Avisou a equipe na Central");
  });
});
