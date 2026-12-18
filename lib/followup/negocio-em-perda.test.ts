/**
 * Bloqueio "negócio em etapa de perda": não inscreve no antirresfriamento e,
 * se já inscrito, encerra sem enviar. A etapa é reconhecida pela marca
 * `crm_stages.is_lost`, nunca pelo nome.
 */
import { describe, expect, it, vi } from "vitest";

import { CONFIG_SEM_BLOQUEIOS_OPCIONAIS, decidirEnvio, TEXTO_DO_BLOQUEIO, type FatosDoEnvio } from "./bloqueios-obrigatorios";
import { contatosComNegocioEmPerda, maisRecenteEmPerda } from "./negocio-em-perda";
import { runSilenceSweep, type ContatoEmSilencio, type SilenceSweepDb } from "./silence-sweep";

const AGORA = new Date("2026-12-09T13:00:00.000Z");

function fatos(p: Partial<FatosDoEnvio> = {}): FatosDoEnvio {
  return {
    enrollment: { id: "e-1", status: "active", started_at: "2026-12-08T10:00:00.000Z", pointer_id: "p-1" },
    trigger_config: { kind: "manual" },
    handoff_policy: "pause",
    contato: { is_blocked: false, force_human: false, is_anonymized: false },
    conversa: { bot_silenciado: false, atribuida_a_pessoa: false, humano_respondeu: false },
    liberacao: { ai_gate: undefined, ai_gate_mode: undefined, ai_test_phone_numbers: undefined, telefone: "5527999990000", ai_autorizado_em: null, ttl_ms: 0 },
    negocios_abertos: [],
    ultima_recebida_em: null,
    ultimo_envio_da_inscricao_em: null,
    consultas_confirmadas_futuras: 0,
    outras_inscricoes_vivas: [],
    reserva: null,
    fim_da_janela_automatica: null,
    ...p,
  } as FatosDoEnvio;
}

describe("já inscrito: o envio confere e encerra", () => {
  it("negócio mais recente em etapa de perda → encerra sem enviar", () => {
    expect(decidirEnvio(fatos({ negocio_mais_recente_em_perda: true }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, AGORA)).toEqual({
      envia: false,
      motivo: "negocio_em_etapa_de_perda",
      invalida: true,
    });
    expect(TEXTO_DO_BLOQUEIO.negocio_em_etapa_de_perda).toMatch(/perda/);
  });

  it("controle: sem negócio perdido o mesmo envio sai", () => {
    expect(decidirEnvio(fatos({ negocio_mais_recente_em_perda: false }), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, AGORA)).toEqual({ envia: true });
  });
});

describe("maisRecenteEmPerda", () => {
  it("decide pelo negócio mais recente de cada contato", () => {
    const perdido = { is_lost: true };
    const aberto = { is_lost: false };
    // Linhas já do mais recente para o mais antigo.
    const r = maisRecenteEmPerda([
      { contact_id: "perdeu-agora", crm_stages: perdido },
      { contact_id: "voltou", crm_stages: aberto },
      { contact_id: "perdeu-agora", crm_stages: aberto },
      { contact_id: "voltou", crm_stages: perdido }, // perdido ANTIGO não cala
    ]);
    expect(r).toEqual(new Set(["perdeu-agora"]));
  });

  it("a consulta usa a marca is_lost da etapa e não lê nome", async () => {
    const select = vi.fn();
    const q: Record<string, unknown> = {};
    for (const m of ["eq", "in", "neq", "order"]) q[m] = vi.fn(() => q);
    let ordens = 0;
    q.order = vi.fn(() => (++ordens === 2 ? Promise.resolve({ data: [{ contact_id: "c-1", crm_stages: { is_lost: true } }], error: null }) : q));
    select.mockReturnValue(q);
    const admin = { from: vi.fn(() => ({ select })) };
    const r = await contatosComNegocioEmPerda(admin as never, "org-1", ["c-1"]);
    expect(r).toEqual(new Set(["c-1"]));
    expect(String(select.mock.calls[0]![0])).toContain("is_lost");
    expect(String(select.mock.calls[0]![0])).not.toContain("name");
  });
});

describe("antirresfriamento (silence sweep): não inscreve", () => {
  const contato = (id: string): ContatoEmSilencio => ({
    contact_id: id,
    ultima_entrada_em: "2026-11-06T23:23:00.000Z",
    ultima_entrada_gravada_em: "2026-11-06T23:23:00.000Z",
  });

  it("o perdido fica de fora; o outro entra", async () => {
    const insert = vi.fn(async () => ({ inserted: true }));
    const db: SilenceSweepDb = {
      loadActiveSilencePointers: async () => [
        { id: "p-1", organization_id: "org-1", active_version_id: "v-1", threshold_minutes: 30, segments: [], active_since: "2026-01-01T00:00:00.000Z" },
      ],
      loadSilentContacts: async () => [contato("perdido"), contato("aberto")],
      loadUltimaInscricaoNoPonteiro: async () => new Map(),
      loadContatosComInscricaoViva: async () => new Set(),
      loadContatosComRetornoVivo: async () => new Set(),
      loadContactIdsEmCooldown: async () => new Set(),
      loadTriggerNodeId: async () => "t-1",
      loadContatosComNegocioEmPerda: async () => new Set(["perdido"]),
      insertEnrollment: insert,
    };
    const summary = await runSilenceSweep({
      db,
      gateDb: { loadEnabledPublishedFollowupAgents: async () => [{ agentId: "a-1", pointerIds: ["p-1"] }] },
      clock: () => new Date("2026-11-07T00:00:00Z"),
    });
    expect(summary.skipped_negocio_em_perda).toBe(1);
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ contact_id: "aberto" }));
  });
});
