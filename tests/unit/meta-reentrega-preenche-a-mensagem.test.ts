/**
 * A REENTREGA DA META PREENCHE A MENSAGEM QUE CHEGOU SEM O CONTEÚDO.
 *
 * Num número oficial em coexistência, a Meta entrega a mensagem do cliente duas
 * vezes com o MESMO `wamid`: primeiro `type: "unsupported"` com o erro 131060,
 * segundos depois inteira (e com o `referral` quando a pessoa veio de anúncio).
 * Antes, a primeira virava `[unsupported]` e acordava todo mundo; a segunda caía
 * no unique de `external_id` e voltava `duplicate`. O texto sumia sem rastro.
 *
 * Os payloads seguem o formato medido (anonimizados: número, id e texto são de
 * mentira). O banco aqui é um dublê em memória que imita a fatia do PostgREST
 * que a ingestão usa — o unique de `external_id` (23505) e o `.eq` do UPDATE,
 * que é o claim. O lado dos GATILHOS (o que dispara quando a marca sai) é medido
 * contra Postgres real em `tests/invariants/mensagem-segurada-ate-o-conteudo.test.ts`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ingestMetaInbound } from "@/lib/channels/meta/ingest";
import {
  parseMetaWebhook,
  type InboundMessageEvent,
  type MetaWebhookEnvelope,
} from "@/lib/channels/meta/webhook";

const estado = vi.hoisted(() => ({
  posEntrada: [] as Array<{ messageId: string | null; texto: string | null; conversationId: string }>,
}));

vi.mock("@/lib/channels/contato-por-telefone", () => ({ encontrarContatoPorTelefone: async () => null }));
vi.mock("@/lib/channels/pos-entrada", () => ({
  aplicarEfeitosPosEntrada: async (_admin: unknown, e: { messageId: string | null; texto: string | null; conversationId: string }) => {
    estado.posEntrada.push({ messageId: e.messageId, texto: e.texto, conversationId: e.conversationId });
  },
}));
vi.mock("@/lib/leads/codigo-de-clique-google", () => ({ aplicarCodigoDeCliqueGoogle: async () => false }));

const WAMID = "wamid.HBgNNTUxMTkwMDAwMDAwMBUCABIYFjNFQjBGQUtFMDAwMDAwMDAwMDAwAA==";

/** A primeira entrega: sem conteúdo, com o motivo da Meta. Formato medido. */
const PLACEHOLDER = {
  from: "5511900000000",
  id: WAMID,
  timestamp: "1785342028",
  type: "unsupported",
  errors: [
    {
      code: 131060,
      title: "This message is unavailable.",
      message: "This message is unavailable.",
      error_data: { details: "This message is currently unavailable." },
    },
  ],
  unsupported: { type: "unknown", raw_type: "unknown" },
};

/** A reentrega: o mesmo wamid, agora com o texto e o clique no anúncio. */
const REENTREGA = {
  from: "5511900000000",
  id: WAMID,
  timestamp: "1785342028",
  type: "text",
  text: { body: "Oi, quanto custa a consulta?" },
  referral: { source_type: "ad", source_id: "120000000000000", source_url: "https://fb.me/x", ctwa_clid: "ARAkFAKECLID" },
};

function envelope(mensagem: Record<string, unknown>): MetaWebhookEnvelope {
  return {
    object: "whatsapp_business_account",
    entry: [{
      id: "waba-1",
      changes: [{
        field: "messages",
        value: {
          messaging_product: "whatsapp",
          metadata: { display_phone_number: "15550000000", phone_number_id: "phone-1" },
          contacts: [{ profile: { name: "Cliente" }, wa_id: "5511900000000" }],
          messages: [mensagem],
        },
      }],
    }],
  };
}

const evento = (m: Record<string, unknown>): InboundMessageEvent => {
  const [e] = parseMetaWebhook(envelope(m)).filter((x): x is InboundMessageEvent => x.kind === "inbound_message");
  return e!;
};

interface Linha {
  id: string;
  organization_id: string;
  conversation_id: string;
  external_id: string;
  direction: string;
  type: string;
  body: string | null;
  status: string;
  delivered_at: string | null;
  read_at: string | null;
  media_url: string | null;
  metadata: Record<string, unknown>;
}

/** O dublê: o unique de `external_id` e o `.eq` (coluna ou `metadata->>chave`) que o PostgREST aplicaria. */
function bancoFalso() {
  const mensagens: Linha[] = [];
  const rpcs: Array<{ name: string; args: Record<string, unknown> }> = [];
  const avisos: Record<string, unknown>[] = [];
  let seq = 0;
  const valor = (l: Linha, col: string): unknown => {
    if (!col.startsWith("metadata->>")) return (l as unknown as Record<string, unknown>)[col];
    const v = l.metadata[col.slice("metadata->>".length)];
    return v === undefined || v === null ? null : String(v);
  };
  const casa = (l: Linha, filtros: Array<[string, unknown]>) => filtros.every(([c, v]) => valor(l, c) === v);

  const from = (tabela: string) => {
    if (tabela === "channel_sessions") {
      const q: Record<string, unknown> = {
        select: () => q,
        eq: () => q,
        is: () => q,
        maybeSingle: async () => ({ data: { id: "session-1", organization_id: "org-1" }, error: null }),
      };
      return q;
    }
    if (tabela === "agent_inbox_items") {
      return { insert: async (v: Record<string, unknown>) => (avisos.push(v), { error: null }) };
    }
    if (tabela !== "messages") throw new Error(`tabela inesperada: ${tabela}`);
    return {
      insert: (v: Record<string, unknown>) => ({
        select: () => ({
          maybeSingle: async () => {
            if (mensagens.some((m) => m.organization_id === v.organization_id && m.external_id === v.external_id)) {
              return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
            }
            const linha = { id: `msg-${++seq}`, delivered_at: null, read_at: null, ...v } as unknown as Linha;
            mensagens.push(linha);
            return { data: { id: linha.id }, error: null };
          },
        }),
      }),
      select: () => {
        const filtros: Array<[string, unknown]> = [];
        const q = {
          eq: (c: string, v: unknown) => (filtros.push([c, v]), q),
          maybeSingle: async () => ({ data: mensagens.find((m) => casa(m, filtros)) ?? null, error: null }),
        };
        return q;
      },
      update: (v: Record<string, unknown>) => {
        const filtros: Array<[string, unknown]> = [];
        const q = {
          eq: (c: string, val: unknown) => (filtros.push([c, val]), q),
          select: () => ({
            maybeSingle: async () => {
              const linha = mensagens.find((m) => casa(m, filtros));
              if (!linha) return { data: null, error: null };
              Object.assign(linha, v);
              return { data: { id: linha.id }, error: null };
            },
          }),
        };
        return q;
      },
    };
  };

  const rpc = async (name: string, args: Record<string, unknown>) => {
    rpcs.push({ name, args });
    if (name === "fn_upsert_wa_contact") return { data: "contact-1", error: null };
    if (name === "fn_upsert_wa_conversation") return { data: "conversation-1", error: null };
    return { data: null, error: null };
  };

  const carimbos = () => rpcs.filter((r) => r.name === "fn_mark_conversation_message");
  const atribuicoes = () => rpcs.filter((r) => r.name === "fn_estampar_atribuicao_de_anuncio");
  return { admin: { from, rpc } as unknown as SupabaseClient, mensagens, rpcs, avisos, carimbos, atribuicoes };
}

const dono = { organizationId: "org-1" };

beforeEach(() => {
  estado.posEntrada.length = 0;
});

describe("o parser guarda o motivo da Meta", () => {
  it("errors[0] (code, title, details) e unsupported.type atravessam", () => {
    const e = evento(PLACEHOLDER);
    expect(e.type).toBe("unsupported");
    expect(e.erro).toEqual({
      code: 131060,
      title: "This message is unavailable.",
      details: "This message is currently unavailable.",
    });
    expect(e.tipoSemSuporte).toBe("unknown");
  });

  it("mensagem inteira não traz erro", () => {
    expect(evento(REENTREGA).erro).toBeUndefined();
  });
});

describe("131060: a primeira entrega é segurada, a reentrega preenche", () => {
  it("⭐ o placeholder entra segurado: nada carimba a conversa nem acorda a entrada", async () => {
    const db = bancoFalso();
    const r = await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono);

    expect(r.status).toBe("aguardando_conteudo");
    expect(db.mensagens).toHaveLength(1);
    expect(db.mensagens[0]!.metadata).toMatchObject({
      tipo_da_meta: "unsupported",
      aguarda_conteudo: true,
      meta_erro: { code: 131060, title: "This message is unavailable.", details: "This message is currently unavailable." },
      meta_tipo_sem_suporte: "unknown",
    });
    expect(db.carimbos()).toHaveLength(0);
    expect(estado.posEntrada).toHaveLength(0);
    expect(db.avisos).toHaveLength(0);
  });

  it("⭐ a reentrega PREENCHE a mesma linha e reage ao conteúdo uma vez", async () => {
    const db = bancoFalso();
    await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono);
    // A equipe leu a conversa enquanto isso: a leitura não pode ser rebaixada.
    Object.assign(db.mensagens[0]!, { status: "read", read_at: "2026-12-02T12:00:05.000Z" });

    const r = await ingestMetaInbound(db.admin, evento(REENTREGA), dono);

    expect(r).toEqual({ status: "preenchida", messageId: "msg-1", conversationId: "conversation-1" });
    expect(db.mensagens).toHaveLength(1);
    const linha = db.mensagens[0]!;
    expect(linha.type).toBe("text");
    expect(linha.body).toBe("Oi, quanto custa a consulta?");
    expect(linha.status).toBe("read");
    expect(linha.read_at).toBe("2026-12-02T12:00:05.000Z");
    expect(linha.metadata.tipo_da_meta).toBe("text");
    expect(linha.metadata.aguarda_conteudo).toBeUndefined();
    expect(linha.metadata.conteudo_indisponivel).toBeUndefined();
    // O rastro de que chegou em duas partes fica.
    expect(linha.metadata.meta_erro).toMatchObject({ code: 131060 });

    expect(db.carimbos()).toHaveLength(1);
    expect(db.carimbos()[0]!.args.p_preview).toBe("Oi, quanto custa a consulta?");
    expect(estado.posEntrada).toEqual([
      { messageId: "msg-1", texto: "Oi, quanto custa a consulta?", conversationId: "conversation-1" },
    ]);
    // O clique no anúncio, que só a reentrega traz, chega ao contato.
    expect(db.atribuicoes()).toHaveLength(1);
  });

  it("duas cópias simultâneas da reentrega preenchem uma vez só", async () => {
    const db = bancoFalso();
    await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono);

    const desfechos = await Promise.all([
      ingestMetaInbound(db.admin, evento(REENTREGA), dono),
      ingestMetaInbound(db.admin, evento(REENTREGA), dono),
    ]);

    expect(desfechos.map((d) => d.status).sort()).toEqual(["duplicate", "preenchida"]);
    expect(db.carimbos()).toHaveLength(1);
    expect(estado.posEntrada).toHaveLength(1);
  });

  it("ordem inversa (o conteúdo antes do placeholder) e repetições não mudam nada", async () => {
    const db = bancoFalso();
    expect((await ingestMetaInbound(db.admin, evento(REENTREGA), dono)).status).toBe("ingested");
    expect((await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono)).status).toBe("duplicate");
    expect((await ingestMetaInbound(db.admin, evento(REENTREGA), dono)).status).toBe("duplicate");

    expect(db.mensagens).toHaveLength(1);
    expect(db.mensagens[0]!.body).toBe("Oi, quanto custa a consulta?");
    expect(db.carimbos()).toHaveLength(1);
    expect(estado.posEntrada).toHaveLength(1);
  });

  it("o placeholder repetido continua segurado e sozinho", async () => {
    const db = bancoFalso();
    await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono);
    expect((await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono)).status).toBe("duplicate");
    expect(db.mensagens[0]!.metadata.aguarda_conteudo).toBe(true);
    expect(estado.posEntrada).toHaveLength(0);
  });

  it("o conteúdo que chega DEPOIS do prazo (linha já indisponível) também preenche e reage", async () => {
    const db = bancoFalso();
    await ingestMetaInbound(db.admin, evento(PLACEHOLDER), dono);
    // O que o cron faz quando o prazo vence (lib/channels/conteudo-aguardado.ts).
    db.mensagens[0]!.metadata = { tipo_da_meta: "unsupported", conteudo_indisponivel: true };

    const r = await ingestMetaInbound(db.admin, evento(REENTREGA), dono);

    expect(r.status).toBe("preenchida");
    expect(db.mensagens[0]!.metadata.conteudo_indisponivel).toBeUndefined();
    expect(estado.posEntrada).toHaveLength(1);
  });

  it("a linha antiga, gravada antes desta versão (sem marca), ganha o conteúdo sem acordar ninguém de novo", async () => {
    const db = bancoFalso();
    db.mensagens.push({
      id: "msg-antiga", organization_id: "org-1", conversation_id: "conversation-1", external_id: WAMID,
      direction: "inbound", type: "system", body: "[unsupported]", status: "delivered",
      delivered_at: null, read_at: null, media_url: null, metadata: { tipo_da_meta: "unsupported" },
    });

    const r = await ingestMetaInbound(db.admin, evento(REENTREGA), dono);

    expect(r.status).toBe("preenchida");
    expect(db.mensagens[0]!.body).toBe("Oi, quanto custa a consulta?");
    expect(db.carimbos()).toHaveLength(0);
    expect(estado.posEntrada).toHaveLength(0);
  });
});

describe("131051 (tipo sem suporte): não há reentrega", () => {
  const SEM_SUPORTE = {
    ...PLACEHOLDER,
    id: "wamid.SEMSUPORTE",
    errors: [{ code: 131051, title: "Message type unknown", message: "Message type unknown", error_data: { details: "Message type is currently not supported." } }],
  };

  it("entra já indisponível: carimba com o rótulo, avisa a Central e acorda a entrada sem texto", async () => {
    const db = bancoFalso();
    const r = await ingestMetaInbound(db.admin, evento(SEM_SUPORTE), dono);

    expect(r.status).toBe("ingested");
    expect(db.mensagens[0]!.metadata).toMatchObject({ conteudo_indisponivel: true, meta_erro: { code: 131051 } });
    expect(db.mensagens[0]!.metadata.aguarda_conteudo).toBeUndefined();
    expect(db.carimbos()).toHaveLength(1);
    expect(db.carimbos()[0]!.args.p_preview).toBe("Mensagem que não chegou ao CRM");
    expect(db.avisos).toEqual([expect.objectContaining({
      kind: "mensagem_indisponivel",
      ref_kind: "conversation",
      ref_id: "conversation-1",
    })]);
    expect(estado.posEntrada).toEqual([{ messageId: "msg-1", texto: null, conversationId: "conversation-1" }]);
  });
});

describe("tipo exótico vira rótulo em português na prévia", () => {
  it("`edit` carimba 'Mensagem editada pelo contato', não `[edit]`", async () => {
    const db = bancoFalso();
    await ingestMetaInbound(db.admin, evento({ ...REENTREGA, id: "wamid.EDIT", type: "edit", text: undefined }), dono);
    expect(db.mensagens[0]!.body).toBe("[edit]");
    expect(db.carimbos()[0]!.args.p_preview).toBe("Mensagem editada pelo contato");
  });
});
