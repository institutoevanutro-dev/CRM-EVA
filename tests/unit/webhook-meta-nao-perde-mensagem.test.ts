import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as Ingestao from "@/lib/channels/meta/ingest";

/**
 * O WEBHOOK DIRETO DA META NÃO PERDE A MENSAGEM QUANDO O BANCO FALHA.
 *
 * A rota respondia 200 quando a gravação falhava: a Meta entende "guardei" e
 * não manda de novo, e a mensagem do cliente sumia. Agora a falha TRANSITÓRIA
 * (`statement timeout`, conexão, trava — a régua de `lib/waha/falha-transitoria.ts`)
 * responde 503 no fim do lote, e a Meta reentrega; a PERMANENTE segue 200, mas o
 * corpo cru fica em `webhook_events_log` como `error`, com o motivo.
 *
 * No original (DeskcommCRM, PR #6100 de angelusbr) a prova é um invariante com
 * Postgres real e gatilhos que levantam o SQLSTATE; aqui são dois recortes com
 * dublê: a ingestão classificando o erro do banco, e a rota decidindo pelo
 * desfecho.
 */

const SESSAO = { id: "sess-1", organizationId: "org-1", wabaId: "222" };
const SEGREDO = "segredo-de-teste";

type Desfecho = Record<string, unknown>;
let desfechoDaMensagem: Desfecho;
let desfechoDoEco: Desfecho;
let arquivo: Array<{ op: string; valores: Record<string, unknown> }>;

vi.mock("@/lib/channels/meta/session", () => ({ metaSessionByWebhookToken: async () => SESSAO }));
vi.mock("@/lib/channels/meta/ingest", () => ({
  ingestMetaInbound: async () => desfechoDaMensagem,
  ingestMetaEcho: async () => desfechoDoEco,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      const alvo: Record<string, unknown> = {
        select: () => alvo,
        eq: () => alvo,
        abortSignal: () => alvo,
        maybeSingle: async () => ({ data: tabela === "webhook_events_log" ? { id: "arq-1" } : null, error: null }),
        insert: (valores: Record<string, unknown>) => {
          if (tabela === "webhook_events_log") arquivo.push({ op: "insert", valores });
          return alvo;
        },
        update: (valores: Record<string, unknown>) => {
          if (tabela === "webhook_events_log") arquivo.push({ op: "update", valores });
          return alvo;
        },
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(ok),
      };
      return alvo;
    },
    rpc: async () => ({ data: null, error: null }),
  }),
}));

const { POST } = await import("@/app/api/v1/webhooks/meta/[token]/route");
const { ingestMetaInbound } = await vi.importActual<typeof Ingestao>("@/lib/channels/meta/ingest");

function mensagem(id: string) {
  return { from: "5531998966398", id, timestamp: "1765700000", type: "text", text: { body: "oi" } };
}

function entrega(mensagens: unknown[], ecos: unknown[] = []) {
  const changes: unknown[] = [];
  const base = { messaging_product: "whatsapp", metadata: { phone_number_id: "111", display_phone_number: "5527990001234" } };
  if (mensagens.length) {
    changes.push({
      field: "messages",
      value: { ...base, contacts: [{ wa_id: "5531998966398", profile: { name: "Cliente" } }], messages: mensagens },
    });
  }
  if (ecos.length) changes.push({ field: "smb_message_echoes", value: { ...base, message_echoes: ecos } });
  const cru = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "222", changes }] });
  return {
    body: new Response(cru).body,
    headers: new Headers({ "x-hub-signature-256": `sha256=${createHmac("sha256", SEGREDO).update(cru, "utf8").digest("hex")}` }),
  } as never;
}
const ctx = { params: Promise.resolve({ token: "t" }) } as never;

beforeEach(() => {
  arquivo = [];
  desfechoDaMensagem = { status: "ingested", messageId: "m-1", conversationId: "c-1" };
  desfechoDoEco = { status: "ingested", messageId: "m-2", conversationId: "c-1" };
  vi.stubEnv("META_APP_SECRET", SEGREDO);
});

describe("rota do webhook da Meta: quando a gravação falha", () => {
  it("controle: banco são responde 200 e não arquiva nada", async () => {
    const res = await POST(entrega([mensagem("wamid.1")]), ctx);
    expect(res.status).toBe(200);
    expect(arquivo).toEqual([]);
  });

  it("falha TRANSITÓRIA responde 503 — a Meta reentrega em vez de a mensagem sumir", async () => {
    desfechoDaMensagem = { status: "failed", reason: "mensagem: canceling statement due to statement timeout", transitoria: true };
    const res = await POST(entrega([mensagem("wamid.1")]), ctx);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ outcomes: ["failed"] });
    // A reentrega traz o corpo de volta: arquivar aqui seria uma segunda cópia.
    expect(arquivo).toEqual([]);
  });

  it("falha PERMANENTE segue 200, e o corpo cru fica no arquivo com o motivo", async () => {
    desfechoDaMensagem = { status: "failed", reason: "mensagem: null value in column", transitoria: false };
    const res = await POST(entrega([mensagem("wamid.1")]), ctx);
    expect(res.status).toBe(200);
    expect(arquivo[0]).toMatchObject({
      op: "insert",
      valores: { organization_id: "org-1", channel_session_id: "sess-1", provider: "meta_cloud", status: "received" },
    });
    expect(String(arquivo[0]!.valores.raw_body)).toContain("wamid.1");
    expect(arquivo[1]).toMatchObject({
      op: "update",
      valores: { status: "error", valid_signature: true, error_message: "ingestao: mensagem: mensagem: null value in column" },
    });
  });

  it("o eco do celular segue a mesma régua", async () => {
    desfechoDoEco = { status: "failed", reason: "mensagem: fetch failed", transitoria: true };
    const eco = { from: "5527990001234", to: "5531998966398", id: "wamid.eco", timestamp: "1765700000", type: "text", text: { body: "já respondo" } };
    const res = await POST(entrega([], [eco]), ctx);
    expect(res.status).toBe(503);
  });

  it("número que a organização não administra (`no_session`) segue 200, sem arquivo", async () => {
    desfechoDaMensagem = { status: "no_session" };
    const res = await POST(entrega([mensagem("wamid.1")]), ctx);
    expect(res.status).toBe(200);
    expect(arquivo).toEqual([]);
  });
});

describe("ingestão do canal oficial: o erro do banco diz se vale reentregar", () => {
  const EVENTO = {
    kind: "inbound_message",
    wabaId: "222",
    phoneNumberId: "111",
    externalId: "wamid.6076",
    from: "5531998966398",
    profileName: "Cliente",
    sentAt: new Date("2026-12-12T12:00:00.000Z"),
    type: "text",
    text: "oi",
    media: null,
  } as const;

  /** Sessão e contato resolvem; o INSERT da mensagem devolve `erroDoInsert`. */
  function admin(erroDoInsert: { code?: string; message: string }, erroDaSessao?: { code: string; message: string }) {
    const from = (tabela: string) => {
      const alvo: Record<string, unknown> = {
        select: () => alvo,
        eq: () => alvo,
        is: () => alvo,
        in: () => alvo,
        order: () => alvo,
        limit: () => alvo,
        insert: () => alvo,
        maybeSingle: async () => {
          if (tabela === "channel_sessions") {
            return erroDaSessao
              ? { data: null, error: erroDaSessao }
              : { data: { id: "sessao-1", organization_id: "org-1" }, error: null };
          }
          return tabela === "messages" ? { data: null, error: erroDoInsert } : { data: null, error: null };
        },
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
      };
      return alvo;
    };
    const rpc = async (fn: string) => ({
      data: fn === "fn_upsert_wa_contact" ? "contato-1" : fn === "fn_upsert_wa_conversation" ? "conversa-1" : null,
      error: null,
    });
    return { from, rpc } as unknown as SupabaseClient;
  }

  it.each([
    ["statement timeout", { code: "57014", message: "canceling statement due to statement timeout" }, true],
    ["sem código (fetch failed)", { message: "fetch failed" }, true],
    ["coluna obrigatória (23502)", { code: "23502", message: "null value in column" }, false],
  ])("%s", async (_rotulo, erro, transitoria) => {
    const r = await ingestMetaInbound(admin(erro), EVENTO, { organizationId: "org-1" });
    expect(r).toMatchObject({ status: "failed", transitoria });
  });

  it("a leitura da sessão que falha leva o código do banco junto (PGRST116 é permanente)", async () => {
    const r = await ingestMetaInbound(
      admin({ message: "não chega aqui" }, { code: "PGRST116", message: "Results contain 2 rows" }),
      EVENTO,
      { organizationId: "org-1" },
    );
    expect(r).toMatchObject({ status: "failed", transitoria: false });
    expect(r.status === "failed" && r.reason).toContain("PGRST116");
  });
});
