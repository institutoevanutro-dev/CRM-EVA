/**
 * GET /api/v1/ai/followups/queue?q=... — a busca da Fila não cai quando o termo
 * casa com centenas de contatos.
 *
 * A busca resolve o termo para ids de contato e passa a lista num `.in()` das
 * duas consultas da fila. O teto era 500 contatos: acima de ~400 ids o header
 * da resposta estoura os 16 KB do Node, as duas consultas são repetidas por 7 s
 * e a rota devolve 500. Bastava buscar "ana" numa clínica.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { supabaseEmMemoria } from "@/tests/helpers/supabase-em-memoria";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { GET } from "./route";

const ORG = "org-1";
const id = (prefixo: string, n: number) => `${prefixo}-${String(n).padStart(5, "0")}`;

/** 450 pacientes chamados "Ana ...", cada um inscrito num fluxo de follow-up. */
function clinicaDeAnas() {
  const n = Array.from({ length: 450 }, (_, i) => i);
  return supabaseEmMemoria(
    {
      contacts: n.map((i) => ({
        id: id("contato", i), organization_id: ORG, name: `Ana Exemplo ${i}`, display_name: null, phone_number: null,
      })),
      followup_enrollments: n.map((i) => ({
        id: id("inscricao", i), organization_id: ORG, pointer_id: "fluxo-1", contact_id: id("contato", i),
        status: "active", current_node_id: "no-1", next_eval_at: "2026-12-02T12:00:00.000Z", outcome: null,
        updated_at: "2026-12-01T12:00:00.000Z", agent_id: null,
        contacts: { id: id("contato", i), name: `Ana Exemplo ${i}`, display_name: null, phone_number: null },
        followup_flow_pointers: { name: "Pós-consulta" }, ai_agents: null,
      })),
      cron_jobs: [],
    },
    { maxRows: 1000, tetoDoHeader: 16_000 },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: "u1", idioma: "pt-BR" },
    org: { orgId: ORG, role: "manager" },
  } as never);
});

describe("GET /api/v1/ai/followups/queue com busca", () => {
  it("responde a um termo que casa com 450 contatos, em vez de falhar", async () => {
    vi.mocked(createClient).mockResolvedValue(clinicaDeAnas().cliente as never);
    const { NextRequest } = await import("next/server");
    const res = await GET(new NextRequest("http://localhost/api/v1/ai/followups/queue?q=ana"));
    const corpo = (await res.json()) as { data?: unknown[]; meta?: { has_more?: boolean } };
    expect(res.status).toBe(200);
    expect(corpo.data).toHaveLength(20);
    expect(corpo.meta?.has_more).toBe(true);
  });
});
