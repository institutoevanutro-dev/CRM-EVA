/**
 * Task 8.6 — a fila mostra o agente PINADO no enrollment. Prova a função pura
 * de mapeamento `enrollmentToQueueRow` (o join `ai_agents:agent_id(name)` da
 * rota vira `agent_name`), cobrindo o embed do PostgREST nos dois formatos
 * (objeto único e array de 1) + ausência de agente pinado → null.
 */
import { describe, it, expect, vi } from "vitest";

// A rota importa server-only helpers no topo; mocka-se pra o import não puxar
// next/headers em ambiente jsdom. Só a função PURA é exercida.
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));

import { NextRequest } from "next/server";

import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { GET, enrollmentToQueueRow } from "@/app/api/v1/ai/followups/queue/route";
import { supabaseEmMemoria } from "../helpers/supabase-em-memoria";

const base = {
  id: "e1",
  contact_id: "c1",
  current_node_id: "n1",
  next_eval_at: "2026-07-23T00:00:00Z",
  status: "active",
  outcome: null,
  contacts: { id: "c1", name: "Ana", display_name: null, phone_number: null },
  followup_flow_pointers: { name: "Reativação" },
};

describe("enrollmentToQueueRow — agent_name", () => {
  it("agente pinado (embed objeto) → agent_name", () => {
    const row = enrollmentToQueueRow({ ...base, ai_agents: { name: "Vendedor IA" } });
    expect(row.agent_name).toBe("Vendedor IA");
    expect(row.flow_name).toBe("Reativação");
    expect(row.contact.name).toBe("Ana");
  });

  it("agente pinado (embed array de 1, como o PostgREST às vezes devolve) → agent_name", () => {
    const row = enrollmentToQueueRow({ ...base, ai_agents: [{ name: "Vendedor IA" }] });
    expect(row.agent_name).toBe("Vendedor IA");
  });

  it("sem agente pinado (agent_id null) → agent_name null", () => {
    const row = enrollmentToQueueRow({ ...base, ai_agents: null });
    expect(row.agent_name).toBeNull();
  });
});

describe("enrollmentToQueueRow — Nó atual / Motivo", () => {
  it("inscrição cancelada mostra o motivo (ex.: o porteiro leu a conversa e não enviou)", () => {
    const motivo = "O agente leu a conversa e não enviou: a equipe já confirmou o horário";
    const row = enrollmentToQueueRow({ ...base, ai_agents: null, status: "cancelled", cancel_reason: motivo });
    expect(row.node_or_reason).toBe(motivo);
  });

  it("inscrição viva segue mostrando o nó atual", () => {
    expect(enrollmentToQueueRow({ ...base, ai_agents: null, cancel_reason: null }).node_or_reason).toBe("n1");
  });
});

describe("GET — a fonte das promessas", () => {
  it("o passo de fluxo re-agendado (espera do porteiro, janela fechada) não vira promessa: ele já aparece pela inscrição", async () => {
    // Listado como promessa, o Cancelar da linha cancelava o job do passo, o
    // turno nunca fechava e o dead-man matava a inscrição.
    const ORG = "00000000-0000-4000-8000-0000000000aa";
    const job = { organization_id: ORG, kind: "at", job_kind: "followup_turn", enabled: true, cancelled_at: null };
    const { cliente } = supabaseEmMemoria({
      followup_enrollments: [
        { ...base, organization_id: ORG, ai_agents: null, cancel_reason: null, updated_at: "2026-12-08T12:00:00Z", next_eval_at: "2026-12-12T12:00:00Z" },
      ],
      cron_jobs: [
        { ...job, id: "j-promessa", contact_id: "c2", next_run_at: "2026-12-10T12:00:00Z", payload: { reason: "ficou de retornar", promise: "amanhã eu chamo" } },
        { ...job, id: "j-passo", contact_id: "c1", next_run_at: "2026-12-12T12:00:00Z", payload: { followup_enrollment_id: "e1", reschedule_of: "job-1" } },
      ],
    });
    vi.mocked(createClient).mockResolvedValue(cliente as never);
    vi.mocked(requireRole).mockResolvedValue({ ok: true, user: { idioma: "pt-BR" }, org: { orgId: ORG } } as never);

    const res = await GET(new NextRequest("http://localhost/api/v1/ai/followups/queue"));
    const corpo = (await res.json()) as { data: Array<{ source: string; id: string }> };

    expect(corpo.data.map((r) => `${r.source}:${r.id}`).sort()).toEqual(["enrollment:e1", "promise:j-promessa"]);
  });
});
