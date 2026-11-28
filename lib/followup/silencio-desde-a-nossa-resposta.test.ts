import { afterEach, describe, expect, it, vi } from "vitest";

import { logger } from "@/lib/logger";

import { runSilenceSweep, type ContatoEmSilencio, type SilenceSweepDb } from "./silence-sweep";
import { contatosSemSilencioDesdeANossaResposta } from "./silencio-desde-a-nossa-resposta";

/**
 * Caso real (anonimizado, 28/11/2026): a paciente escreve às 03:20Z; a IA só
 * envia na janela e responde às 10:00Z (7h locais). Com o silêncio contado da
 * mensagem dela, o fluxo inscrevia de madrugada e a 1ª mensagem saía às 10:00Z,
 * no mesmo minuto da abertura da IA.
 *
 * O fake é o PostgREST que GRAVA a cadeia (desenho de
 * `resposta-a-automacao.test.ts`) e responde uma entrada por consulta, na ordem.
 */
type Chamada = { metodo: string; args: unknown[] };
type Resposta = unknown[] | { error: { message: string } };

function fakeAdmin(respostas: Resposta[]) {
  const consultas: Chamada[][] = [];
  const from = (tabela: string) => {
    const chamadas: Chamada[] = [{ metodo: "from", args: [tabela] }];
    const resposta = respostas[consultas.length] ?? [];
    consultas.push(chamadas);
    const resultado = !Array.isArray(resposta) ? { data: null, error: resposta.error } : { data: resposta, error: null };
    const chain: Record<string, unknown> = new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === "then") return (resolve: (v: unknown) => unknown) => resolve(resultado);
          return (...args: unknown[]) => {
            chamadas.push({ metodo: String(prop), args });
            return chain;
          };
        },
      },
    );
    return chain;
  };
  return { admin: { from } as never, consultas };
}

const ORG = "org-1";
const MADRUGADA = "2026-11-28T03:20:00.000Z";
const ABERTURA_DA_IA = "2026-11-28T10:00:00.000Z";
const candidato = { contactId: "c-1", conversationId: "conv-1", inboundAt: MADRUGADA };
/** Corte de um limiar de 3 h, visto de um instante. */
const corte = (agora: string) => new Date(Date.parse(agora) - 180 * 60_000).toISOString();

describe("contatosSemSilencioDesdeANossaResposta", () => {
  it("caso real, de madrugada: ninguém respondeu ainda → não inscreve", async () => {
    const { admin } = fakeAdmin([[]]);
    const r = await contatosSemSilencioDesdeANossaResposta(admin, ORG, [candidato], corte("2026-11-28T07:00:00Z"));
    expect(r).toEqual(new Set(["c-1"]));
  });

  it("caso real, às 7h: a IA acabou de responder → ainda não inscreve", async () => {
    const { admin } = fakeAdmin([[{ sent_at: ABERTURA_DA_IA }]]);
    const r = await contatosSemSilencioDesdeANossaResposta(admin, ORG, [candidato], corte("2026-11-28T10:01:00Z"));
    expect(r).toEqual(new Set(["c-1"]));
  });

  it("3 h depois da nossa resposta sem retorno dela → inscreve", async () => {
    const { admin } = fakeAdmin([[{ sent_at: ABERTURA_DA_IA }]]);
    const r = await contatosSemSilencioDesdeANossaResposta(admin, ORG, [candidato], corte("2026-11-28T13:01:00Z"));
    expect(r).toEqual(new Set());
  });

  it("a consulta: saída entregue, depois do inbound, sem o eco automático do celular", async () => {
    const { admin, consultas } = fakeAdmin([[]]);
    await contatosSemSilencioDesdeANossaResposta(admin, ORG, [candidato], corte("2026-11-28T07:00:00Z"));
    const [q] = consultas;
    expect(q![0]!.args).toEqual(["messages"]);
    expect(q).toContainEqual({ metodo: "eq", args: ["organization_id", ORG] });
    expect(q).toContainEqual({ metodo: "eq", args: ["conversation_id", "conv-1"] });
    expect(q).toContainEqual({ metodo: "eq", args: ["direction", "outbound"] });
    expect(q).toContainEqual({ metodo: "in", args: ["status", ["sent", "delivered", "read"]] });
    expect(q).toContainEqual({ metodo: "gt", args: ["sent_at", MADRUGADA] });
    expect(q).toContainEqual({ metodo: "or", args: ["sent_via.neq.external_device,sent_at.gt.2026-11-28T03:20:10.000Z"] });
    expect(q).toContainEqual({ metodo: "limit", args: [1] });
  });

  it("só o inbound mais novo do contato decide", async () => {
    const { admin, consultas } = fakeAdmin([[]]);
    const antigo = { ...candidato, conversationId: "conv-velha", inboundAt: "2026-11-27T12:00:00.000Z" };
    await contatosSemSilencioDesdeANossaResposta(admin, ORG, [antigo, candidato], corte("2026-11-28T07:00:00Z"));
    expect(consultas).toHaveLength(1);
    expect(consultas[0]).toContainEqual({ metodo: "eq", args: ["conversation_id", "conv-1"] });
  });

  it("erro de leitura lança com o código da guarda", async () => {
    const { admin } = fakeAdmin([{ error: { message: "boom" } }]);
    await expect(
      contatosSemSilencioDesdeANossaResposta(admin, ORG, [candidato], corte("2026-11-28T07:00:00Z")),
    ).rejects.toThrow("silencio_desde_a_nossa_resposta_query_failed: boom");
  });
});

describe("runSilenceSweep — silêncio contado da nossa resposta", () => {
  afterEach(() => vi.restoreAllMocks());

  const contato = (id: string): ContatoEmSilencio => ({ contact_id: id, ultima_entrada_em: MADRUGADA, ultima_entrada_gravada_em: MADRUGADA });
  const AGORA = "2026-11-28T10:01:00Z";

  function fakeDb(opts: { esperando?: Set<string>; falha?: Error; omitir?: boolean }) {
    const insert = vi.fn(async () => ({ inserted: true }));
    const cortes: string[] = [];
    const db: SilenceSweepDb = {
      loadActiveSilencePointers: async () => [
        { id: "p-1", organization_id: ORG, active_version_id: "v-1", threshold_minutes: 180, segments: [], active_since: "2026-01-01T00:00:00.000Z" },
      ],
      loadSilentContacts: async () => [contato("da-madrugada"), contato("lead-frio")],
      loadUltimaInscricaoNoPonteiro: async () => new Map(),
      loadContatosComInscricaoViva: async () => new Set(),
      loadContatosComRetornoVivo: async () => new Set(),
      loadContactIdsEmCooldown: async () => new Set(),
      loadTriggerNodeId: async () => "t-1",
      insertEnrollment: insert,
    };
    if (!opts.omitir) {
      db.loadContatosSemSilencioDesdeANossaResposta = async (_org, contatos, cutoffIso) => {
        cortes.push(cutoffIso);
        if (opts.falha) throw opts.falha;
        return new Set(contatos.map((c) => c.contact_id).filter((id) => opts.esperando?.has(id)));
      };
    }
    return { db, insert, cortes };
  }
  const DEPS = {
    gateDb: { loadEnabledPublishedFollowupAgents: async () => [{ agentId: "a-1", pointerIds: ["p-1"] }] },
    clock: () => new Date(AGORA),
  };

  it("caso real: quem a IA acabou de responder NÃO entra; o lead frio entra", async () => {
    const { db, insert, cortes } = fakeDb({ esperando: new Set(["da-madrugada"]) });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(summary.skipped_silencio_desde_a_nossa_resposta).toBe(1);
    expect(summary.enrolled).toBe(1);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ contact_id: "lead-frio" }));
    expect(cortes).toEqual([corte(AGORA)]);
  });

  it("adapter sem o método: comportamento de antes", async () => {
    const { db, insert } = fakeDb({ omitir: true });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(summary.skipped_silencio_desde_a_nossa_resposta).toBe(0);
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it("a guarda lança: a varredura segue, inscreve os dois e loga", async () => {
    const erro = vi.spyOn(logger, "error").mockImplementation(() => {});
    const { db, insert } = fakeDb({ esperando: new Set(["da-madrugada"]), falha: new Error("boom") });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(summary.enrolled).toBe(2);
    expect(insert).toHaveBeenCalledTimes(2);
    expect(erro).toHaveBeenCalled();
  });
});
