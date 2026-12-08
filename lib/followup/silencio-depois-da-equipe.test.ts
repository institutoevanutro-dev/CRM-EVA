import { afterEach, describe, expect, it, vi } from "vitest";

import { logger } from "@/lib/logger";

import {
  createSupabaseSilenceSweepDb,
  runSilenceSweep,
  type ContatoEmSilencio,
  type SilencePointer,
  type SilenceSweepDb,
} from "./silence-sweep";
import { contatosCujaUltimaFalaFoiDaEquipe } from "./silencio-depois-da-equipe";

/**
 * Conversas INVENTADAS. O caso: um fluxo de silêncio de 48 h retoma quem a
 * equipe atendeu e deixou parado, no mesmo segmento de um fluxo de 30 min que
 * já mandou umas 12 mensagens automáticas a quem nunca respondeu. Quem esgotou
 * o fluxo de 30 min não pode entrar no de 48 h; quem a equipe atendeu pelo
 * celular, sim.
 *
 * O fake é o PostgREST que GRAVA a cadeia (desenho de
 * `silencio-desde-a-nossa-resposta.test.ts`) e responde uma entrada por
 * consulta, na ordem: a leitura das saídas e, quando a decisiva é do celular, a
 * conferência do eco.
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
const ENTRADA = "2026-12-01T13:00:00.000Z";
const candidato = { contactId: "c-1", conversationId: "conv-1", inboundAt: ENTRADA };

/** A saída como o select achatado a devolve (`->>` dá texto ou null). Padrão: uma pessoa pelo celular, 2 h depois. */
function saida(over: Record<string, unknown> = {}) {
  return {
    id: "m-celular",
    sent_via: "external_device",
    sent_at: "2026-12-01T15:00:00.000Z",
    external_id: "3EB0AAAAAAAAAAAAAAAA",
    ai_actor_id: null,
    ai_generated: null,
    texto_escrito_pela_ia: null,
    aviso_fora_do_horario: null,
    texto_fixo_do_fluxo: null,
    aviso_de_escalacao: null,
    eco_de_envio_nosso: null,
    ...over,
  };
}

/** Uma saída da IA de 1 min antes, com o id composto que o envio antigo gravava. */
const DA_IA = saida({
  id: "m-ia",
  sent_via: "ai",
  sent_at: "2026-12-01T14:59:00.000Z",
  ai_actor_id: "agente-1",
  external_id: "true_5500000000000@c.us_3EB0ECOECOECOECOECO1",
});

async function decidir(respostas: Resposta[]) {
  const { admin, consultas } = fakeAdmin(respostas);
  const daEquipe = await contatosCujaUltimaFalaFoiDaEquipe(admin, ORG, [candidato]);
  return { daEquipe: daEquipe.has("c-1"), falaEm: daEquipe.get("c-1"), consultas };
}

describe("contatosCujaUltimaFalaFoiDaEquipe — quem falou por último", () => {
  it("a equipe respondeu pelo celular e o contato calou → entra, com o horário dessa fala", async () => {
    const { daEquipe, falaEm, consultas } = await decidir([[saida()], []]);
    expect(daEquipe).toBe(true);
    expect(falaEm, "o teto da varredura mede daqui").toBe("2026-12-01T15:00:00.000Z");
    expect(consultas, "a saída e a conferência do eco").toHaveLength(2);
  });

  it("a equipe respondeu pela tela do Inbox (`user`) → entra, sem conferir eco", async () => {
    const { daEquipe, consultas } = await decidir([[saida({ sent_via: "user" })]]);
    expect(daEquipe).toBe(true);
    expect(consultas).toHaveLength(1);
  });

  it("a IA respondeu por último → não entra", async () => {
    expect((await decidir([[saida({ sent_via: "ai", ai_actor_id: "agente-1" })]])).daEquipe).toBe(false);
  });

  it("o texto fixo do outro fluxo foi a última → não entra (quem esgotou o fluxo de 30 min)", async () => {
    const fixo = saida({ sent_via: "ai", ai_actor_id: "agente-1", texto_fixo_do_fluxo: "true" });
    expect((await decidir([[fixo]])).daEquipe).toBe(false);
  });

  it("lembrete, campanha ou regra de automação (`ai` sem marca) → não entra", async () => {
    expect((await decidir([[saida({ sent_via: "ai" })]])).daEquipe).toBe(false);
  });

  it.each([
    ["ai_actor_id", "agente-1"],
    ["ai_generated", "true"],
    ["texto_escrito_pela_ia", "true"],
    ["aviso_fora_do_horario", "true"],
    ["texto_fixo_do_fluxo", "true"],
    ["aviso_de_escalacao", "true"],
  ])("marca de autoria %s vence o `user` → não entra", async (marca, valor) => {
    expect((await decidir([[saida({ sent_via: "user", [marca]: valor })]])).daEquipe).toBe(false);
  });

  it("o `sent_via` padrão do banco (`crm`) não é a régua de `humano_respondeu` → não entra", async () => {
    expect((await decidir([[saida({ sent_via: "crm" })]])).daEquipe).toBe(false);
  });

  it("nada saiu depois da entrada dele → não entra", async () => {
    expect((await decidir([[]])).daEquipe).toBe(false);
  });
});

describe("contatosCujaUltimaFalaFoiDaEquipe — o que não é fala de ninguém", () => {
  it("resposta automática do WhatsApp Business (celular até 10 s depois da entrada), sozinha → não entra, sem conferir eco", async () => {
    const { daEquipe, consultas } = await decidir([[saida({ sent_at: "2026-12-01T13:00:05.000Z" })]]);
    expect(daEquipe).toBe(false);
    expect(consultas).toHaveLength(1);
  });

  it("a pessoa respondeu depois da resposta automática → entra", async () => {
    const automatica = saida({ id: "m-auto", sent_at: "2026-12-01T13:00:05.000Z" });
    expect((await decidir([[saida(), automatica], []])).daEquipe).toBe(true);
  });

  it("eco do envio da IA gravado pelo celular (mesmo id bare): a IA decide → não entra", async () => {
    const eco = saida({ id: "m-eco", external_id: "3EB0ECOECOECOECOECO1" });
    const { daEquipe, consultas } = await decidir([[eco, DA_IA], [{ external_id: DA_IA.external_id }]]);
    expect(daEquipe).toBe(false);
    const conferencia = consultas[1]!;
    expect(conferencia).toContainEqual({ metodo: "eq", args: ["conversation_id", "conv-1"] });
    expect(conferencia).toContainEqual({ metodo: "eq", args: ["direction", "outbound"] });
    expect(conferencia).toContainEqual({ metodo: "in", args: ["sent_via", ["ai", "user"]] });
    expect(conferencia).toContainEqual({ metodo: "neq", args: ["id", "m-eco"] });
    expect(conferencia).toContainEqual({ metodo: "like", args: ["external_id", "%3EB0ECOECOECOECOECO1"] });
  });

  it("eco marcado pela ingestão (`eco_de_envio_nosso`) → não conta, sem consulta a mais", async () => {
    const { daEquipe, consultas } = await decidir([[saida({ eco_de_envio_nosso: "true" }), DA_IA]]);
    expect(daEquipe).toBe(false);
    expect(consultas).toHaveLength(1);
  });

  it("eco de um envio da equipe pela tela: a linha original (`user`) decide → entra, com o horário dela", async () => {
    const eco = saida({ id: "m-eco", external_id: "3EB0TELATELATELATELA" });
    const daTela = saida({ id: "m-tela", sent_via: "user", sent_at: "2026-12-01T14:59:00.000Z", external_id: "true_5500000000000@c.us_3EB0TELATELATELATELA" });
    const { daEquipe, falaEm } = await decidir([[eco, daTela], [{ external_id: daTela.external_id }]]);
    expect(daEquipe).toBe(true);
    expect(falaEm, "o eco não é a fala").toBe("2026-12-01T14:59:00.000Z");
  });

  it("id que só termina igual, sem o `_` antes, não é eco → entra", async () => {
    expect((await decidir([[saida({ external_id: "ABC123" })], [{ external_id: "XABC123" }]])).daEquipe).toBe(true);
  });

  it("só mensagens que não contam até o teto da leitura → não entra (não provado)", async () => {
    const automaticas = Array.from({ length: 10 }, (_, i) => saida({ id: `m-auto-${i}`, sent_at: "2026-12-01T13:00:05.000Z" }));
    expect((await decidir([automaticas])).daEquipe).toBe(false);
  });
});

describe("contatosCujaUltimaFalaFoiDaEquipe — a consulta e o erro", () => {
  it("saída entregue da conversa do inbound, depois dele, da mais nova para a mais velha", async () => {
    const { consultas } = await decidir([[]]);
    const [q] = consultas;
    expect(q![0]!.args).toEqual(["messages"]);
    expect(q).toContainEqual({ metodo: "eq", args: ["organization_id", ORG] });
    expect(q).toContainEqual({ metodo: "eq", args: ["conversation_id", "conv-1"] });
    expect(q).toContainEqual({ metodo: "eq", args: ["direction", "outbound"] });
    expect(q).toContainEqual({ metodo: "in", args: ["status", ["sent", "delivered", "read"]] });
    expect(q).toContainEqual({ metodo: "gt", args: ["sent_at", ENTRADA] });
    expect(q).toContainEqual({ metodo: "order", args: ["sent_at", { ascending: false }] });
    expect(q).toContainEqual({ metodo: "limit", args: [10] });
  });

  it("erro de leitura, na saída ou no eco, lança com o código da guarda", async () => {
    await expect(decidir([{ error: { message: "boom" } }])).rejects.toThrow("silencio_depois_da_equipe_query_failed: boom");
    await expect(decidir([[saida()], { error: { message: "eco" } }])).rejects.toThrow("silencio_depois_da_equipe_query_failed: eco");
  });
});

describe("runSilenceSweep — so_depois_da_equipe", () => {
  afterEach(() => vi.restoreAllMocks());

  const contato = (id: string): ContatoEmSilencio => ({ contact_id: id, ultima_entrada_em: ENTRADA, ultima_entrada_gravada_em: ENTRADA });
  const ATENDIDO = "atendido-pela-equipe";
  const ESGOTOU = "esgotou-o-outro-fluxo";

  function fakeDb(opts: {
    so_depois_da_equipe?: boolean;
    falha?: Error;
    omitir?: boolean;
    vivos?: Set<string>;
    esperandoNossaResposta?: Set<string>;
    contatos?: ContatoEmSilencio[];
  }) {
    const insert = vi.fn(async () => ({ inserted: true }));
    const perguntados: string[][] = [];
    const pointer: SilencePointer = {
      id: "p-48h",
      organization_id: ORG,
      active_version_id: "v-1",
      threshold_minutes: 2880,
      segments: ["retomar"],
      active_since: "2026-01-01T00:00:00.000Z",
      ...(opts.so_depois_da_equipe ? { so_depois_da_equipe: true } : {}),
    };
    const db: SilenceSweepDb = {
      loadActiveSilencePointers: async () => [pointer],
      loadSilentContacts: async () => opts.contatos ?? [contato(ATENDIDO), contato(ESGOTOU)],
      loadUltimaInscricaoNoPonteiro: async () => new Map(),
      loadContatosComInscricaoViva: async () => opts.vivos ?? new Set(),
      loadContatosComRetornoVivo: async () => new Set(),
      loadContactIdsEmCooldown: async () => new Set(),
      loadContatosSemSilencioDesdeANossaResposta: async (_org, cs) =>
        new Set(cs.map((c) => c.contact_id).filter((id) => opts.esperandoNossaResposta?.has(id))),
      loadTriggerNodeId: async () => "t-1",
      insertEnrollment: insert,
    };
    if (!opts.omitir) {
      db.loadContatosComUltimaFalaDaEquipe = async (_org, cs) => {
        perguntados.push(cs.map((c) => c.contact_id));
        if (opts.falha) throw opts.falha;
        // A equipe respondeu 30 min depois da entrada: dentro do teto e do prazo.
        return new Map(cs.filter((c) => c.contact_id === ATENDIDO).map((c) => [c.contact_id, "2026-12-01T13:30:00.000Z"] as const));
      };
    }
    return { db, insert, perguntados };
  }
  const DEPS = {
    gateDb: { loadEnabledPublishedFollowupAgents: async () => [{ agentId: "a-1", pointerIds: ["p-48h"] }] },
    clock: () => new Date("2026-12-03T14:00:00.000Z"),
    atrasoMaximoMs: 24 * 3_600_000,
  };

  it("com o parâmetro, só entra quem a equipe atendeu por último", async () => {
    const { db, insert } = fakeDb({ so_depois_da_equipe: true });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(summary.enrolled).toBe(1);
    expect(summary.skipped_sem_fala_da_equipe).toBe(1);
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ contact_id: ATENDIDO }));
  });

  it("sem o parâmetro, nada muda: ninguém é perguntado e os dois entram", async () => {
    const { db, insert, perguntados } = fakeDb({});
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(perguntados).toEqual([]);
    expect(summary.enrolled).toBe(2);
    expect(summary.skipped_sem_fala_da_equipe).toBe(0);
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it("falha FECHADA: a leitura lança, ninguém entra e o erro vai ao log", async () => {
    const erro = vi.spyOn(logger, "error").mockImplementation(() => {});
    const { db, insert } = fakeDb({ so_depois_da_equipe: true, falha: new Error("silencio_depois_da_equipe_query_failed: boom") });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(summary.enrolled).toBe(0);
    expect(summary.skipped_sem_fala_da_equipe).toBe(2);
    expect(insert).not.toHaveBeenCalled();
    expect(erro).toHaveBeenCalledWith(
      expect.stringContaining("so_depois_da_equipe"),
      expect.objectContaining({
        organization_id: ORG,
        pointer_id: "p-48h",
        error: "silencio_depois_da_equipe_query_failed: boom",
      }),
    );
  });

  it("adapter sem o método, com o parâmetro: ninguém prova, ninguém entra", async () => {
    const { db, insert } = fakeDb({ so_depois_da_equipe: true, omitir: true });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(summary.enrolled).toBe(0);
    expect(insert).not.toHaveBeenCalled();
  });

  it("só pergunta por quem iria ao insert: o vivo e quem outra guarda barrou ficam de fora", async () => {
    const { db, perguntados } = fakeDb({
      so_depois_da_equipe: true,
      contatos: [contato(ATENDIDO), contato(ESGOTOU), contato("vivo"), contato("esperando")],
      vivos: new Set(["vivo"]),
      esperandoNossaResposta: new Set(["esperando"]),
    });
    const summary = await runSilenceSweep({ db, ...DEPS });
    expect(perguntados).toEqual([[ATENDIDO, ESGOTOU]]);
    expect(summary).toMatchObject({ skipped_existing: 1, skipped_silencio_desde_a_nossa_resposta: 1, skipped_sem_fala_da_equipe: 1, enrolled: 1 });
  });
});

/**
 * A LIGAÇÃO DE PRODUÇÃO. Esta guarda falha FECHADA: um mapeamento quebrado no
 * adapter (outra conversa, `created_at` no lugar do `sent_at`, o parâmetro que
 * não chega ao ponteiro) não aparece como erro — o fluxo só para de inscrever.
 */
describe("createSupabaseSilenceSweepDb — so_depois_da_equipe ligado na produção", () => {
  const ATENDIDO_NA_PRODUCAO = "contato-da-producao";

  it("loadActiveSilencePointers repassa o parâmetro; ausente fica ausente", async () => {
    const linha = (params: Record<string, unknown>) => ({
      id: "p-48h",
      organization_id: ORG,
      active_version_id: "v-1",
      trigger_config: { kind: "silence", params: { threshold_minutes: 2880, ...params } },
      active_since: "2026-12-01T00:00:00+00:00",
    });
    const { admin } = fakeAdmin([[linha({ so_depois_da_equipe: true }), { ...linha({}), id: "p-30min" }]]);
    const [com, sem] = await createSupabaseSilenceSweepDb(admin).loadActiveSilencePointers();
    expect(com!.so_depois_da_equipe).toBe(true);
    expect(sem!.so_depois_da_equipe).toBeUndefined();
  });

  it("pergunta na conversa do inbound vencedor, pelo sent_at dele", async () => {
    const conversa = (id: string, sentAt: string, createdAt: string) => ({
      id,
      service_revision: 1,
      current_demanda_id: null,
      demandas: null,
      status: "open",
      contact_id: ATENDIDO_NA_PRODUCAO,
      last_inbound_at: sentAt,
      messages: [
        { organization_id: ORG, contact_id: ATENDIDO_NA_PRODUCAO, conversation_id: id, service_revision: 1, demanda_id: null, demanda_revision: null, sent_at: sentAt, created_at: createdAt },
      ],
      contacts: { tags: [], is_blocked: false, is_anonymized: false, ai_authorized_at: null, phone_number: "+5500000000000" },
      sessao: { metadata: { ai_gate: "open" } },
    });
    const { admin, consultas } = fakeAdmin([
      [
        conversa("conversa-antiga", "2026-11-20T09:00:00.000Z", "2026-11-20T09:00:02.000Z"),
        conversa("conversa-do-inbound", "2026-12-01T13:00:00.000Z", "2026-12-01T13:00:01.000Z"),
      ],
      [],
      [saida()],
      [],
    ]);
    const db = createSupabaseSilenceSweepDb(admin);
    const contatos = await db.loadSilentContacts(ORG, "2026-12-03T13:00:00.000Z", []);
    expect(contatos.map((c) => c.contact_id), "fixture: o contato está calado").toEqual([ATENDIDO_NA_PRODUCAO]);

    const daEquipe = await db.loadContatosComUltimaFalaDaEquipe!(ORG, contatos);

    expect([...daEquipe]).toEqual([[ATENDIDO_NA_PRODUCAO, "2026-12-01T15:00:00.000Z"]]);
    const leitura = consultas[2]!;
    expect(leitura).toContainEqual({ metodo: "eq", args: ["conversation_id", "conversa-do-inbound"] });
    expect(leitura).toContainEqual({ metodo: "gt", args: ["sent_at", "2026-12-01T13:00:00.000Z"] });
  });
});

/**
 * O TETO COM «SÓ DEPOIS DA EQUIPE». O teto do silêncio (limiar + atraso máximo)
 * mede da ENTRADA do contato; com o parâmetro, mede da fala decisiva da equipe,
 * senão quem a equipe respondeu mais de 24 h depois nunca entra. A fala só é
 * resposta até 7 dias depois da entrada. Limiar de 48 h e atraso máximo de 24 h,
 * como o fluxo de retomada; os comentários dão a hora de Brasília (UTC−3).
 */
describe("o teto do silêncio com «só depois da equipe»", () => {
  const H = 3_600_000;

  function varrer(opts: { so?: boolean; entrada: string; fala?: string; agora: string; vigencia?: string; acessoDaIa?: string }) {
    const pisos: Array<string | undefined> = [];
    const perguntados: string[][] = [];
    const insert = vi.fn(async () => ({ inserted: true }));
    const fala = opts.fala;
    const db: SilenceSweepDb = {
      loadActiveSilencePointers: async () => [
        {
          id: "p-48h",
          organization_id: ORG,
          active_version_id: "v-1",
          threshold_minutes: 2880,
          segments: ["retomar"],
          active_since: opts.vigencia ?? "2026-01-01T00:00:00.000Z",
          ...(opts.so ? { so_depois_da_equipe: true } : {}),
        },
      ],
      loadSilentContacts: async (_org, _corte, _segmentos, desde) => {
        pisos.push(desde);
        return [
          {
            contact_id: "c-1",
            ultima_entrada_em: opts.entrada,
            ultima_entrada_gravada_em: opts.entrada,
            ...(opts.acessoDaIa ? { acesso_da_ia_desde: opts.acessoDaIa } : {}),
          },
        ];
      },
      loadUltimaInscricaoNoPonteiro: async () => new Map(),
      loadContatosComInscricaoViva: async () => new Set(),
      loadContatosComRetornoVivo: async () => new Set(),
      loadContactIdsEmCooldown: async () => new Set(),
      loadTriggerNodeId: async () => "t-1",
      insertEnrollment: insert,
      loadContatosComUltimaFalaDaEquipe: async (_org, cs) => {
        perguntados.push(cs.map((c) => c.contact_id));
        return new Map(fala === undefined ? [] : cs.map((c) => [c.contact_id, fala] as const));
      },
    };
    return runSilenceSweep({
      db,
      gateDb: { loadEnabledPublishedFollowupAgents: async () => [{ agentId: "a-1", pointerIds: ["p-48h"] }] },
      clock: () => new Date(opts.agora),
      atrasoMaximoMs: 24 * H,
    }).then((summary) => ({ summary, insert, pisos, perguntados }));
  }

  it("o fim de semana: entrada no sábado 18h, equipe na segunda 9h → entra na quarta depois das 9h", async () => {
    const { summary, insert, pisos } = await varrer({
      so: true,
      entrada: "2026-12-05T21:00:00.000Z", // sábado 18h
      fala: "2026-12-07T12:00:00.000Z", // segunda 9h
      agora: "2026-12-09T12:30:00.000Z", // quarta 9h30
    });
    expect(summary.enrolled).toBe(1);
    expect(insert).toHaveBeenCalledTimes(1);
    // teto = quarta 9h30 − 48 h − 24 h = domingo 9h30; a leitura alcança a entrada até 7 dias antes dele.
    expect(pisos).toEqual(["2026-11-29T12:30:00.000Z"]);
  });

  it("a fala decisiva da equipe 48 h depois da última entrada do contato → entra", async () => {
    const { summary } = await varrer({
      so: true,
      entrada: "2026-12-01T12:00:00.000Z",
      fala: "2026-12-03T12:00:00.000Z",
      agora: "2026-12-05T12:30:00.000Z",
    });
    expect(summary.enrolled).toBe(1);
  });

  it("a fala da equipe mais de 7 dias depois da entrada é mensagem nova, não resposta → fica de fora", async () => {
    const { summary, insert } = await varrer({
      so: true,
      entrada: "2026-11-24T12:00:00.000Z",
      fala: "2026-12-01T13:00:00.000Z", // 7 dias e 1 h depois
      agora: "2026-12-03T13:30:00.000Z",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(summary.skipped_silencio_antigo).toBe(1);
  });

  it("a fala da equipe mais velha que o teto → fica de fora, como antes ficava a entrada", async () => {
    const { summary, insert } = await varrer({
      so: true,
      entrada: "2026-12-01T12:00:00.000Z",
      fala: "2026-12-01T13:00:00.000Z",
      agora: "2026-12-05T12:30:00.000Z",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(summary.skipped_silencio_antigo).toBe(1);
  });

  // O dublê não tem a guarda do silêncio desde a nossa resposta: é o caso em
  // que ela falha aberta, e a varredura fica só com a fala da equipe.
  it("a fala da equipe mais nova que o limiar (respondeu há 10 minutos) → fica de fora, mesmo sem a guarda vizinha", async () => {
    const { summary, insert } = await varrer({
      so: true,
      entrada: "2026-12-07T11:00:00.000Z",
      fala: "2026-12-09T12:20:00.000Z",
      agora: "2026-12-09T12:30:00.000Z",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(summary.skipped_silencio_desde_a_nossa_resposta).toBe(1);
  });

  // A primeira trava do "sem retroativo" segue medindo a ENTRADA: o mesmo fim
  // de semana, com o fluxo ligado no domingo 00h, não cobra quem calou antes.
  it("sem retroativo: a entrada antes da vigência do ponteiro fica de fora, e o piso da leitura é a vigência", async () => {
    const { summary, insert, pisos, perguntados } = await varrer({
      so: true,
      vigencia: "2026-12-06T00:00:00.000Z",
      entrada: "2026-12-05T21:00:00.000Z",
      fala: "2026-12-07T12:00:00.000Z",
      agora: "2026-12-09T12:30:00.000Z",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(summary.skipped_before_activation).toBe(1);
    expect(pisos).toEqual(["2026-12-06T00:00:00.000Z"]);
    expect(perguntados, "nem chega a perguntar pela equipe").toEqual([]);
  });

  it("sem retroativo: a entrada antes do acesso da IA no canal fica de fora (o piso não leva o acesso, que é por conversa)", async () => {
    const { summary, insert, pisos, perguntados } = await varrer({
      so: true,
      acessoDaIa: "2026-12-06T00:00:00.000Z",
      entrada: "2026-12-05T21:00:00.000Z",
      fala: "2026-12-07T12:00:00.000Z",
      agora: "2026-12-09T12:30:00.000Z",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(summary.skipped_before_activation).toBe(1);
    // A vigência aqui é antiga: o piso é o teto da entrada (domingo 9h30 − 7 dias).
    expect(pisos).toEqual(["2026-11-29T12:30:00.000Z"]);
    expect(perguntados).toEqual([]);
  });

  it("ponteiro SEM o parâmetro: o teto segue medido pela entrada, e o mesmo fim de semana fica de fora", async () => {
    const { summary, insert, pisos, perguntados } = await varrer({
      entrada: "2026-12-05T21:00:00.000Z",
      fala: "2026-12-07T12:00:00.000Z",
      agora: "2026-12-09T12:30:00.000Z",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(summary.skipped_silencio_antigo).toBe(1);
    expect(pisos, "o piso de sempre: o teto").toEqual(["2026-12-06T12:30:00.000Z"]);
    expect(perguntados, "ninguém pergunta pela equipe").toEqual([]);
  });
});
