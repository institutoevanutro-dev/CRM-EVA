/**
 * GET /api/v1/agenda/agendamentos?de&ate — a grade recebe o período INTEIRO.
 *
 * A grade (semana e mês) pede um recorte por instantes e não manda `limite`. A
 * rota aplicava 200 por padrão, com a leitura ordenada por início: num mês com
 * mais de 200 compromissos, os dias do fim do recorte apareciam vazios ou com
 * menos gente, sem aviso nenhum. Medido numa clínica em 01/12/2026: a grade do
 * mês tinha 49 e o mês mais cheio teve 109. Ainda não cortava; corta com o dobro
 * do volume, ou com mais profissionais na mesma grade.
 *
 * O banco em memória aplica `.range()` e o corte de 1.000 linhas do PostgREST.
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { supabaseEmMemoria } from "@/tests/helpers/supabase-em-memoria";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/agenda/donos-da-agenda", () => ({ donosDaAgenda: vi.fn(async () => ({ donos: [], erro: null })) }));
vi.mock("@/lib/agenda/ocupacao-externa", () => ({ lerOcupacaoExterna: vi.fn(async () => ({ blocos: [], erro: null })) }));
vi.mock("@/lib/agenda/bloqueios-da-grade", () => ({ lerBloqueiosDaGrade: vi.fn(async () => ({ blocos: [], erro: null })) }));

import { GET } from "./route";

const ORG = "22222222-2222-4222-8222-222222222222";
const DE = "2026-12-01T03:00:00.000Z";
const ATE = "2027-01-12T03:00:00.000Z";

/**
 * `quantos` compromissos dentro do recorte, em ordem de início. O passo de 12
 * minutos cabe 5.001 compromissos nas seis semanas (≈ 41,7 dias de 42).
 */
function agendaCom(quantos: number, maxRows = 1000) {
  const inicio = Date.parse(DE);
  const passo = 12 * 60_000;
  return supabaseEmMemoria(
    {
      calendar_appointments: Array.from({ length: quantos }, (_, i) => ({
        id: `ag-${String(i).padStart(5, "0")}`,
        organization_id: ORG,
        title: `Consulta ${i}`,
        starts_at: new Date(inicio + i * passo).toISOString(),
        ends_at: new Date(inicio + i * passo + 600_000).toISOString(),
        time_zone: "America/Sao_Paulo",
        status: "confirmed",
        revision: 1,
        meeting_state: "none",
        meeting_url: null,
        owner_user_id: "u-1",
        contact_id: null,
        contacts: null,
        event_type_id: null,
        calendar_event_types: null,
        excluded_at: null,
      })),
    },
    { maxRows },
  );
}

async function listar(quantos: number, extra = "", maxRows?: number) {
  vi.mocked(createClient).mockResolvedValue(agendaCom(quantos, maxRows).cliente as never);
  const res = await GET(
    new NextRequest(`http://localhost/api/v1/agenda/agendamentos?de=${DE}&ate=${ATE}${extra}`),
  );
  const corpo = (await res.json()) as { data?: Array<{ id: string }>; meta?: { has_more?: boolean } };
  return { status: res.status, ids: (corpo.data ?? []).map((a) => a.id), meta: corpo.meta };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: "u-1", idioma: "pt-BR" },
    org: { orgId: ORG, role: "manager", timezone: "America/Sao_Paulo" },
  } as never);
});

describe("GET /api/v1/agenda/agendamentos — recorte da grade", () => {
  it("traz os 450 compromissos do período, e não só os 200 primeiros", async () => {
    const r = await listar(450);
    expect(r.status).toBe(200);
    expect(r.ids).toHaveLength(450);
    expect(r.ids.at(-1)).toBe("ag-00449");
  });

  it("não repete nem pula compromisso na virada de página", async () => {
    const r = await listar(450);
    expect(new Set(r.ids).size).toBe(450);
    expect(r.ids).toEqual([...r.ids].sort());
  });

  it("banco com `max_rows` menor que a página não pula compromisso", async () => {
    // Uma instalação pode baixar o `max_rows` do PostgREST. A página seguinte
    // começava em 500 fixo: com 200 por resposta, chegavam 200 dos 450.
    const r = await listar(450, "", 200);
    expect(r.ids).toHaveLength(450);
    expect(new Set(r.ids).size).toBe(450);
  });

  it("período inteiro dentro do teto não avisa corte", async () => {
    const r = await listar(450);
    expect(r.meta?.has_more).toBeUndefined();
  });

  it("acima do teto, entrega os 5.000 primeiros e AVISA que há mais", async () => {
    const r = await listar(5001);
    expect(r.ids).toHaveLength(5000);
    expect(r.meta?.has_more).toBe(true);
  });

  it("quem manda `limite` continua recebendo só o que pediu", async () => {
    const r = await listar(450, "&limite=50");
    expect(r.ids).toHaveLength(50);
  });
});
