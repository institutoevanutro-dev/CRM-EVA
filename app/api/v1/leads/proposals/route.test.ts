/**
 * GET /api/v1/leads/proposals — a lista de "Aguardando decisão" não perde
 * proposta quando a organização cresce.
 *
 * Duas leituras da rota não tinham teto declarado, e as duas têm teto real:
 *
 *  - `lead_state` e os negócios abertos eram lidos sem `.range()`: o PostgREST
 *    corta em 1.000 linhas, calado, e a proposta do negócio que ficou depois do
 *    corte sumia da tela;
 *  - os negócios com proposta iam num `.in("id", ...)` só: acima de ~400 ids o
 *    header da resposta estoura os 16 KB do Node, o pedido é repetido por 7 s e
 *    a tela cai em "Não foi possível carregar as propostas".
 *
 * O banco em memória aplica os dois tetos. Sem eles, o teste passaria com ou sem
 * o conserto.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseEmMemoria } from "@/tests/helpers/supabase-em-memoria";

vi.mock("@/lib/auth/server", () => ({ requireAuth: vi.fn(), resolveActiveOrg: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/audit", () => ({ isServiceRoleConfigured: () => false }));

import { GET } from "./route";

const ORG = "org-1";
const HA_DIAS = "2026-11-20T12:00:00.000Z";
const id = (prefixo: string, n: number) => `${prefixo}-${String(n).padStart(5, "0")}`;

/** `quantos` contatos, cada um com um negócio aberto e uma proposta pendente. */
function clinicaCom(quantos: number) {
  const n = Array.from({ length: quantos }, (_, i) => i);
  return supabaseEmMemoria(
    {
      lead_state: n.map((i) => ({
        organization_id: ORG, contact_id: id("contato", i), next_action: `Ligar para o paciente ${i}`,
        next_action_seq: 1, updated_at: HA_DIAS,
      })),
      crm_leads: n.map((i) => ({
        id: id("lead", i), organization_id: ORG, pipeline_id: "funil-1", status: "open",
        last_activity_at: HA_DIAS, created_at: HA_DIAS, contact_id: id("contato", i), title: `Negócio ${i}`,
        crm_stages: { name: "Atendimento" }, contacts: { name: `Paciente ${i}`, display_name: null },
      })),
      crm_lead_activities: [],
    },
    { maxRows: 1000, tetoDoHeader: 16_000 },
  );
}

async function pendentes(quantos: number) {
  vi.mocked(createClient).mockResolvedValue(clinicaCom(quantos).cliente as never);
  const { NextRequest } = await import("next/server");
  const res = await GET(new NextRequest("http://localhost/api/v1/leads/proposals"));
  const corpo = (await res.json()) as { data?: { pending: Array<{ lead_id: string }> } };
  return { status: res.status, ids: (corpo.data?.pending ?? []).map((p) => p.lead_id) };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireAuth).mockResolvedValue({ id: "u1", idioma: "pt-BR" } as never);
  vi.mocked(resolveActiveOrg).mockResolvedValue({ orgId: ORG, role: "admin" } as never);
});

describe("GET /api/v1/leads/proposals com muitas propostas", () => {
  it("abre com 450 propostas pendentes, em vez de falhar", async () => {
    const r = await pendentes(450);
    expect(r.status).toBe(200);
    expect(r.ids).toHaveLength(450);
  });

  it("não perde a proposta do negócio que vem depois da milésima linha", async () => {
    const r = await pendentes(1200);
    expect(r.status).toBe(200);
    expect(r.ids).toHaveLength(1200);
    expect(r.ids).toContain(id("lead", 1199));
  });
});
