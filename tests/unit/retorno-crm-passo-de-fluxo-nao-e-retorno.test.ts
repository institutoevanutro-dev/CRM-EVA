import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { cancelaRetorno, listaRetornos } from "@/lib/followup/retorno";
import { criaRetornoDbSupabase } from "@/lib/followup/retorno-crm";

import { supabaseEmMemoria } from "../helpers/supabase-em-memoria";

/**
 * O passo de fluxo re-agendado (espera do porteiro, janela fechada) é uma linha
 * `kind='at'` + `job_kind='followup_turn'` como o retorno, mas com
 * `payload.followup_enrollment_id`. Pelo lado do CRM (MCP, rota de cancelar),
 * ele não pode aparecer como retorno nem ser cancelado como um: cancelar desliga
 * o passo sem fechar o turno, e o dead-man mata a inscrição.
 *
 * O passo vem PRIMEIRO na tabela de propósito: o dublê não reordena consulta
 * ascendente, então sem o filtro o `limit(1)` do retorno vivo o devolveria.
 */
const ORG = "c0de0001-0000-4000-8000-000000000001";
const SO_PASSO = "c0de0001-0000-4000-8000-0000000000a1";
const COM_OS_DOIS = "c0de0001-0000-4000-8000-0000000000a2";

function passo(id: string, contato: string) {
  return {
    id,
    organization_id: ORG,
    contact_id: contato,
    kind: "at",
    job_kind: "followup_turn",
    enabled: true,
    next_run_at: "2026-08-05T09:00:00.000Z",
    payload: { followup_enrollment_id: "insc-1", node_id: "no-1", reschedule_of: "job-0" },
    cancelled_at: null,
    cancel_reason: null,
  };
}

function retorno(id: string, contato: string) {
  return {
    id,
    organization_id: ORG,
    contact_id: contato,
    kind: "at",
    job_kind: "followup_turn",
    enabled: true,
    next_run_at: "2026-08-06T13:00:00.000Z",
    payload: { reason: "reconfirmar a consulta", promise: "confirmo na quarta", promised_at: "2026-08-06T13:00:00.000Z" },
    cancelled_at: null,
    cancel_reason: null,
  };
}

function montar() {
  const banco = supabaseEmMemoria({
    cron_jobs: [passo("passo-a", SO_PASSO), passo("passo-b", COM_OS_DOIS), retorno("retorno-b", COM_OS_DOIS)],
  });
  return { banco, db: criaRetornoDbSupabase(banco.cliente as unknown as SupabaseClient) };
}

describe("loja de retorno do CRM — o passo de fluxo adiado não é retorno", () => {
  it("retorno vivo: só o passo adiado não conta; com os dois, vem o retorno", async () => {
    const { db } = montar();
    expect(await db.buscaRetornoVivo(ORG, SO_PASSO)).toBeNull();
    expect((await db.buscaRetornoVivo(ORG, COM_OS_DOIS))?.id).toBe("retorno-b");
  });

  it("a lista mostra só o retorno", async () => {
    const { db } = montar();
    expect(await listaRetornos(db, { orgId: ORG, contactId: SO_PASSO })).toEqual([]);
    expect((await listaRetornos(db, { orgId: ORG, contactId: COM_OS_DOIS })).map((r) => r.id)).toEqual(["retorno-b"]);
  });

  it("cancelar o passo pelo id é 'não encontrado', e ele segue ligado", async () => {
    const { banco, db } = montar();
    expect(await db.buscaPorId(ORG, "passo-a")).toBeNull();
    const r = await cancelaRetorno(db, { agora: new Date("2026-08-05T08:00:00Z") }, { orgId: ORG, retornoId: "passo-a" }, { motivo: "teste" });
    expect(r).toEqual({ ok: false, codigo: "nao_encontrado" });
    // A trava também está no UPDATE, não só na leitura que vem antes.
    expect(await db.marcaCancelado(ORG, "passo-a", new Date("2026-08-05T08:00:00Z"), "teste")).toBe(false);
    const linha = banco.tabelas.cron_jobs!.find((l) => l.id === "passo-a")!;
    expect(linha.enabled).toBe(true);
    expect(linha.cancelled_at).toBeNull();
  });
});
