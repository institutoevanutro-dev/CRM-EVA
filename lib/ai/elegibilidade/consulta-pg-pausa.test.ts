/**
 * A FIAÇÃO da pausa geral na consulta pg: o gate puro está em `gate.test.ts`;
 * aqui se prova que o pedido de follow-up NÃO é vetado (ele adia em
 * `decidirEnvio`) e que o resto é. Trocar a linha `pausaGeralNaoConta` desta
 * consulta descartaria follow-ups em silêncio — este arquivo fica vermelho.
 */
import { describe, expect, it } from "vitest";

import { DEFAULT_CHANNEL_PROVIDER } from "@/lib/channels/capabilities";

import { decidirElegibilidadeDaConversa, pessoaNoComandoDaConversa } from "./consulta-pg";

const ORG = "0a1b0000-0000-4000-8000-000000000001";
const CONV = "0a1b0000-0000-4000-8000-000000000003";
const linha = {
  contato_oculto: false,
  channel_metadata: {},
  force_human: false,
  assignee_kind: null,
  bot_silenced_until: null,
  ai_authorized_at: null,
  phone_number: "+5527999990000",
  provider: DEFAULT_CHANNEL_PROVIDER,
  contact_tags: [],
  org_settings: { atendimento: { ia_pausada: { desde: "2026-11-30T14:00:00.000Z", por_user_id: null, por_nome: "Gestora" } } },
};
const pool = { query: async () => ({ rows: [linha] }) } as never;
const base = { organizationId: ORG, conversationId: CONV, agora: new Date("2026-11-30T15:00:00Z"), ttlMs: 1 };

describe("consulta pg — IA pausada na organização", () => {
  it("turno comum: vetado com o motivo da pausa", async () => {
    expect(await decidirElegibilidadeDaConversa(pool, base)).toMatchObject({ permite: false, motivo: "ia_pausada_na_organizacao" });
  });
  it("pedido de follow-up: a pausa não veta aqui", async () => {
    expect(await decidirElegibilidadeDaConversa(pool, { ...base, followup: true })).toMatchObject({ permite: true });
  });
  it("envio bolha a bolha: cala o turno comum, não cala o follow-up nem o que uma pessoa mandou", async () => {
    const alvo = { organizationId: ORG, conversationId: CONV };
    expect(await pessoaNoComandoDaConversa(pool, alvo, "inbound_turn")).toBe("ia_pausada_na_organizacao");
    expect(await pessoaNoComandoDaConversa(pool, alvo, "followup_turn")).toBeNull();
    expect(await pessoaNoComandoDaConversa(pool, alvo, "approved_reply")).toBeNull();
  });
});
