/**
 * A REATIVAÇÃO LÊ ANTES DE GASTAR A PROPOSTA (quarta revisão de 08/12/2026).
 *
 * O UPDATE para `accepted` é a trava e gasta a proposta. Com as leituras depois
 * dele, um erro na leitura dos envios agendados devolvia 200 sem envio e sem
 * log, e o segundo clique dava 409: a retomada aprovada nunca saía. Aqui:
 *
 *  - leitura que falha → 500, `logger.error`, proposta ainda aberta, nada agendado;
 *  - o passo de fluxo re-agendado conta como envio a caminho (com ou sem um
 *    retorno junto): a decisão é gravada e a reativação não sai por cima;
 *  - sem nada pendente, a reativação é agendada (controle).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
const emitLeadActivity = vi.fn(async (..._a: unknown[]) => ({ ok: true }));
vi.mock("@/lib/leads/activity-emitter", () => ({ emitLeadActivity: (...a: unknown[]) => emitLeadActivity(...a) }));
vi.mock("@/lib/logger", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { NextRequest } from "next/server";

import { POST } from "@/app/api/v1/leads/[id]/reactivation/route";
import { requireRole } from "@/lib/auth/require-role";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";
import { supabaseEmMemoria, type Linha } from "../helpers/supabase-em-memoria";

const ORG = "00000000-0000-4000-8000-0000000000aa";
const LEAD = "00000000-0000-4000-8000-0000000000b1";
const CONTATO = "00000000-0000-4000-8000-0000000000c1";
const PROPOSTA = "00000000-0000-4000-8000-0000000000d1";
const FUTURO = "2099-01-01T12:00:00.000Z";

const cronDoContato = { organization_id: ORG, contact_id: CONTATO, kind: "at", job_kind: "followup_turn", enabled: true, next_run_at: FUTURO };
const RETORNO: Linha = { ...cronDoContato, id: "j-retorno", payload: { reason: "ficou de retornar" } };
const PASSO_ADIADO: Linha = { ...cronDoContato, id: "j-passo", payload: { followup_enrollment_id: "e1", reschedule_of: "job-1" } };

function cenario(crons: Linha[]) {
  const banco = supabaseEmMemoria({
    crm_leads: [{ id: LEAD, organization_id: ORG, contact_id: CONTATO }],
    crm_lead_reactivations: [{ id: PROPOSTA, lead_id: LEAD, organization_id: ORG, status: "pending", expires_at: FUTURO }],
    cron_jobs: crons.map((c) => ({ ...c })),
  });
  vi.mocked(createClient).mockResolvedValue(banco.cliente as never);
  return banco;
}

/** Uma consulta encadeável que termina em erro de banco, como uma conexão que caiu. */
function leituraQueFalha() {
  const resposta = { data: null, error: { code: "08006", message: "conexão caiu" } };
  const chain: unknown = new Proxy(
    {},
    {
      get: (_alvo, prop) =>
        prop === "then"
          ? (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) => Promise.resolve(resposta).then(ok, falha)
          : () => chain,
    },
  );
  return chain;
}

async function aceitar() {
  const res = await POST(
    new NextRequest(`http://localhost/api/v1/leads/${LEAD}/reactivation`, {
      method: "POST",
      body: JSON.stringify({ decision: "accept", proposal_id: PROPOSTA }),
    }),
    { params: Promise.resolve({ id: LEAD }) },
  );
  return { status: res.status, corpo: (await res.json()) as { data?: { envio_agendado: boolean }; error?: { code: string } } };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({ ok: true, user: { id: "u1", idioma: "pt-BR" }, org: { orgId: ORG } } as never);
});

describe("POST /api/v1/leads/[id]/reactivation — lê antes de decidir", () => {
  it.each(["crm_leads", "cron_jobs"])("leitura de %s que falha: 500 com log, proposta aberta, nada agendado", async (tabela) => {
    const banco = cenario([]);
    const fromReal = banco.cliente.from.getMockImplementation()!;
    banco.cliente.from.mockImplementation(((t: string) => (t === tabela ? leituraQueFalha() : fromReal(t))) as typeof fromReal);

    const { status, corpo } = await aceitar();

    expect(status).toBe(500);
    expect(corpo.error?.code).toBe("internal_error");
    expect(banco.tabelas.crm_lead_reactivations![0]!.status).toBe("pending");
    expect(banco.tabelas.cron_jobs).toHaveLength(0);
    expect(emitLeadActivity).not.toHaveBeenCalled();
    expect(vi.mocked(logger.error)).toHaveBeenCalledWith(
      "reativação: leitura antes da decisão falhou",
      expect.objectContaining({ tabela, organization_id: ORG }),
    );
  });

  it.each([
    ["o passo adiado", [PASSO_ADIADO]],
    ["o retorno e o passo adiado", [RETORNO, PASSO_ADIADO]],
  ])("com %s a caminho: grava a decisão e não agenda a reativação por cima", async (_nome, crons) => {
    const banco = cenario(crons);

    const { status, corpo } = await aceitar();

    expect(status).toBe(200);
    expect(corpo.data?.envio_agendado).toBe(false);
    expect(banco.tabelas.crm_lead_reactivations![0]!.status).toBe("accepted");
    expect(banco.tabelas.cron_jobs).toHaveLength(crons.length);
    expect(emitLeadActivity).toHaveBeenCalledOnce();
  });

  it("sem nada a caminho: agenda a reativação agora (controle)", async () => {
    const banco = cenario([]);

    const { status, corpo } = await aceitar();

    expect(status).toBe(200);
    expect(corpo.data?.envio_agendado).toBe(true);
    expect(banco.tabelas.cron_jobs).toHaveLength(1);
    expect(banco.tabelas.cron_jobs![0]).toMatchObject({ organization_id: ORG, contact_id: CONTATO, payload: { source: "reactivation", proposal_id: PROPOSTA } });
    expect(vi.mocked(logger.error)).not.toHaveBeenCalled();
  });
});
