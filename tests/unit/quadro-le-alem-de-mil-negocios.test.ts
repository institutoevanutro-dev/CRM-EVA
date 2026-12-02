/**
 * O quadro do funil mostra TODOS os negócios do recorte, não os mil primeiros.
 *
 * A leitura dos negócios ia sem `.range()`. O PostgREST corta toda resposta em
 * 1.000 linhas, calado: num funil com mais de mil negócios no recorte (abertos
 * mais fechados dos últimos 30 dias), o quadro abria sem os demais, e sem aviso.
 * Como a ordem é `position_in_stage`, sumiam justamente os cards de maior
 * posição em cada coluna.
 *
 * Medido numa clínica em 01/12/2026: o maior funil tinha 658 negócios no
 * recorte. Ainda não cortava; faltavam 342.
 *
 * O banco falso aplica o corte de 1.000 linhas e respeita o `.range()`: sem
 * isso o teste passaria com ou sem o conserto.
 */
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/auth/server", () => ({ loadAuthUser: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const PIPE = "33333333-3333-4333-8333-333333333333";
const TETO_DO_POSTGREST = 1000;

function negocios(quantos: number) {
  return Array.from({ length: quantos }, (_, i) => ({
    id: `lead-${String(i).padStart(5, "0")}`,
    organization_id: "org",
    pipeline_id: PIPE,
    stage_id: "etapa-1",
    status: "open",
    title: `Negócio ${i}`,
    position_in_stage: i + 1,
    contact_id: null,
    owner_user_id: null,
    owner_agent_id: null,
    closed_at: null,
  }));
}

/** `crm_leads` com corte de 1.000 e `.range()`; as demais tabelas respondem vazio. */
function banco(linhas: ReturnType<typeof negocios>) {
  const from = (tabela: string) => {
    let head = false;
    let contar = false;
    let faixa: [number, number] | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const proxy: any = new Proxy(() => proxy, {
      get(_t, prop) {
        if (prop === "then") {
          let r: { data: unknown; error: null; count?: number };
          if (tabela === "crm_pipelines") r = { data: { id: PIPE, organization_id: "org" }, error: null };
          else if (tabela !== "crm_leads") r = { data: [], error: null };
          else if (head) r = { data: null, error: null, count: 0 };
          else {
            const [de, ate] = faixa ?? [0, Infinity];
            const pedaco = linhas.slice(de, Math.min(ate + 1, de + TETO_DO_POSTGREST));
            r = contar ? { data: pedaco, error: null, count: linhas.length } : { data: pedaco, error: null };
          }
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return (ok: any, ko: any) => Promise.resolve(r).then(ok, ko);
        }
        return (...args: unknown[]) => {
          if (prop === "select") {
            const o = args[1] as { head?: boolean; count?: string } | undefined;
            if (o?.head) head = true;
            else if (o?.count) contar = true;
          }
          if (prop === "range") faixa = [args[0] as number, args[1] as number];
          return proxy;
        };
      },
    });
    return proxy;
  };
  return { auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: null }) }, from };
}

async function abrirQuadro(quantos: number) {
  vi.mocked(createClient).mockResolvedValue(banco(negocios(quantos)) as never);
  const { GET } = await import("@/app/api/v1/pipelines/[id]/board/route");
  const res = await GET(new NextRequest(`http://localhost/api/v1/pipelines/${PIPE}/board`), {
    params: Promise.resolve({ id: PIPE }),
  });
  const corpo = (await res.json()) as { data: { leads: Array<{ id: string }> } };
  return { status: res.status, ids: corpo.data.leads.map((l) => l.id) };
}

describe("quadro do funil com mais de mil negócios no recorte", () => {
  it("traz os 1.200 negócios, e não só os mil primeiros", async () => {
    const quadro = await abrirQuadro(1200);
    expect(quadro.status).toBe(200);
    expect(quadro.ids).toHaveLength(1200);
    expect(quadro.ids).toContain("lead-01199");
  });

  it("num funil pequeno, continua trazendo cada negócio uma vez", async () => {
    const quadro = await abrirQuadro(3);
    expect(quadro.ids).toEqual(["lead-00000", "lead-00001", "lead-00002"]);
  });
});
