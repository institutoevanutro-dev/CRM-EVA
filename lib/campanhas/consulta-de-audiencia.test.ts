/**
 * Quem já recebeu a campanha original fica de fora da cópia (decisão do André,
 * 18/11/2026). A leitura pagina: o PostgREST corta em 1.000 linhas sem avisar,
 * e a cópia voltaria a falar com quem recebeu depois do milésimo.
 */
import { describe, expect, it } from "vitest";

import { supabaseEmMemoria } from "@/tests/helpers/supabase-em-memoria";

import { FILTRO_VAZIO, type FiltroDeAudiencia } from "./audiencia";
import { buscarCandidatos, contatosJaEmCampanha, contatosQueReceberam } from "./consulta-de-audiencia";

const ORG = "aaaaaaaa-0000-4000-8000-000000000001";
const ORIGINAL = "cccccccc-0000-4000-8000-000000000001";

describe("contatosQueReceberam", () => {
  it("lê todos os que receberam, além das 1.000 linhas, e só os que receberam", async () => {
    const recebeu = Array.from({ length: 1500 }, (_, i) => ({
      id: `r${String(i).padStart(5, "0")}`,
      organization_id: ORG,
      campaign_id: ORIGINAL,
      contact_id: `k${i}`,
      sent_at: "2026-11-17T12:00:00.000Z",
    }));
    const banco = supabaseEmMemoria(
      {
        campaign_recipients: [
          ...recebeu,
          { id: "x1", organization_id: ORG, campaign_id: ORIGINAL, contact_id: "nao-saiu", sent_at: null },
          { id: "x2", organization_id: "outra", campaign_id: ORIGINAL, contact_id: "outra-org", sent_at: "2026-11-17T12:00:00.000Z" },
        ],
      },
      { maxRows: 1000 },
    );

    const ids = await contatosQueReceberam(banco.cliente as never, ORG, [ORIGINAL]);

    expect(ids.size).toBe(1500);
    expect(ids.has("nao-saiu")).toBe(false);
    expect(ids.has("outra-org")).toBe(false);
  });

  it("sem origem, não consulta nada", async () => {
    const banco = supabaseEmMemoria({});
    expect((await contatosQueReceberam(banco.cliente as never, ORG, [])).size).toBe(0);
    expect(banco.cliente.from).not.toHaveBeenCalled();
  });
});

/**
 * O PÚBLICO NÃO ENCOLHE NEM QUEBRA QUANDO A ORGANIZAÇÃO CRESCE.
 *
 * Três leituras deste arquivo tinham teto que não aparecia em lugar nenhum:
 *
 *  - os negócios do recorte pediam 20.000 linhas, e o PostgREST entrega 1.000;
 *  - os contatos desses negócios iam num `.in("id", ...)` só: com centenas de
 *    ids o pedido falha (`lib/supabase/em-lotes.ts`), e a prévia da campanha
 *    ficava 7 s parada e caía em erro ao escolher o funil principal;
 *  - os contatos sem filtro de negócio paravam em 1.000, mesmo com o limite da
 *    campanha em 5.000.
 *
 * E `contatosJaEmCampanha` lia os destinatários das campanhas vivas sem página:
 * acima de 1.000, quem já estava em outra campanha podia entrar de novo.
 *
 * O banco em memória aplica os dois tetos (1.000 linhas e 16 KB de header).
 */
describe("buscarCandidatos em organização grande", () => {
  const AGORA = new Date("2026-12-01T12:00:00.000Z");
  const FUNIL = "ffffffff-0000-4000-8000-000000000001";
  const filtro = (parcial: Partial<FiltroDeAudiencia>): FiltroDeAudiencia =>
    ({ ...FILTRO_VAZIO, ...parcial }) as FiltroDeAudiencia;
  const idDoContato = (i: number) => `c${String(i).padStart(5, "0")}`;

  /** 1.200 contatos, cada um com um negócio no funil, cadastrados em ordem. */
  function clinica() {
    const n = Array.from({ length: 1200 }, (_, i) => i);
    return supabaseEmMemoria(
      {
        crm_leads: n.map((i) => ({
          id: `l${String(i).padStart(5, "0")}`, organization_id: ORG, pipeline_id: FUNIL, contact_id: idDoContato(i),
        })),
        contacts: n.map((i) => ({
          id: idDoContato(i), organization_id: ORG, name: `Paciente ${i}`, display_name: null,
          phone_number: `+55119${String(10000000 + i)}`, is_blocked: false, is_anonymized: false,
          inbox_hidden_at: null, consent: {}, is_merged_into: null,
          created_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
        })),
      },
      { maxRows: 1000, tetoDoHeader: 16_000 },
    );
  }

  it("recorte por funil com 1.200 negócios entrega os 1.200 contatos", async () => {
    const candidatos = await buscarCandidatos(clinica().cliente as never, {
      organizationId: ORG, filtro: filtro({ funis: [FUNIL], limite: 5000 }), agora: AGORA,
    });
    expect(candidatos).toHaveLength(1200);
    expect(new Set(candidatos.map((c) => c.contactId)).size).toBe(1200);
  });

  it("recorte por funil respeita o limite da campanha, do cadastro mais antigo para o mais novo", async () => {
    const candidatos = await buscarCandidatos(clinica().cliente as never, {
      organizationId: ORG, filtro: filtro({ funis: [FUNIL], limite: 500 }), agora: AGORA,
    });
    expect(candidatos.map((c) => c.contactId)).toEqual(Array.from({ length: 500 }, (_, i) => idDoContato(i)));
  });

  it("sem filtro de negócio, entrega além de 1.000 contatos até o limite", async () => {
    const candidatos = await buscarCandidatos(clinica().cliente as never, {
      organizationId: ORG,
      filtro: filtro({ cadastrado_de: "2020-01-01T00:00:00.000Z", limite: 1100 }),
      agora: AGORA,
    });
    expect(candidatos.map((c) => c.contactId)).toEqual(Array.from({ length: 1100 }, (_, i) => idDoContato(i)));
  });
});

describe("contatosJaEmCampanha", () => {
  it("vê todos os comprometidos, além das 1.000 linhas", async () => {
    const VIVA = "cccccccc-0000-4000-8000-000000000009";
    const banco = supabaseEmMemoria(
      {
        campaigns: [{ id: VIVA, organization_id: ORG, status: "scheduled" }],
        campaign_recipients: Array.from({ length: 1200 }, (_, i) => ({
          id: `r${String(i).padStart(5, "0")}`, organization_id: ORG, campaign_id: VIVA, contact_id: `k${i}`,
        })),
      },
      { maxRows: 1000, tetoDoHeader: 16_000 },
    );
    const comprometidos = await contatosJaEmCampanha(banco.cliente as never, ORG);
    expect(comprometidos.size).toBe(1200);
    expect(comprometidos.has("k1199")).toBe(true);
  });
});
