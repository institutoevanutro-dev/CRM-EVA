/**
 * A CONVERSA QUE A IA ATENDEU CONTINUA NÃO LIDA (pedido do dono do produto,
 * 03/12/2026: "as conversas que a IA atuar, deixe elas como não lidas, para
 * alguém dar uma olhada depois").
 *
 * Não lida = mensagem do cliente que nenhuma PESSOA viu. Zera: resposta de uma
 * pessoa pelo CRM, abrir a conversa (`mark-read`) e a resposta pelo celular.
 * Não zera: a resposta da IA, do follow-up, da automação e da campanha — e
 * nenhuma delas SOBE o contador (quem sobe é a mensagem do cliente).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }) }) } }),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
// O modo de teste do canal é outra régua (só vale para envio automático): aqui
// ele libera, para o envio chegar ao carimbo da conversa.
vi.mock("@/lib/ai/elegibilidade/consulta-pre-go-live", () => ({
  decidirPreGoLiveDoCanalViaSupabase: async () => ({ permite: true }),
}));

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { markConversationReadHandler } from "@/app/api/v1/conversations/_handler";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import type { SendMessageInput } from "@/lib/schemas";
import { dispatchWahaEvent, type WahaPayload } from "@/lib/waha/ingest";

const ORG = "11111111-1111-4111-8111-111111111111";
const CONV = "22222222-2222-4222-8222-222222222222";
const USER = "55555555-5555-4555-8555-555555555555";

interface Encadeavel extends PromiseLike<{ error: null }> {
  eq: (col: string, val: unknown) => Encadeavel;
}

/** Dublê do envio: devolve a conversa e guarda o patch que o handler grava nela. */
function bancoDoEnvio() {
  let patch: Record<string, unknown> | null = null;
  const conversa = {
    id: CONV,
    organization_id: ORG,
    contact_id: "33333333-3333-4333-8333-333333333333",
    channel_session_id: "44444444-4444-4444-8444-444444444444",
    is_group: false,
    group_chat_id: null,
    last_inbound_at: "2026-12-03T10:00:00.000Z",
    contacts: { phone_number: "+5527999998888", wa_identity: null, is_blocked: false },
    channel_sessions: { provider: "waha", waha_session_name: "default", status: "WORKING", archived_at: null },
  };
  const encadeavel = (): Encadeavel => ({
    eq: () => encadeavel(),
    then: (ok) => Promise.resolve({ error: null }).then(ok),
  });
  const client = {
    from(tabela: string) {
      if (tabela === "conversations") {
        const cadeia: Record<string, unknown> = { eq: () => cadeia, maybeSingle: async () => ({ data: conversa, error: null }) };
        return {
          select: () => cadeia,
          update: (p: Record<string, unknown>) => {
            // A janela de silêncio de quem não é o dono sai numa escrita própria
            // depois da resposta (original #5950): guarda só o patch da resposta.
            if ("last_outbound_at" in p) patch = p;
            return { eq: () => Object.assign(Promise.resolve({ error: null }), { or: async () => ({ error: null }) }) };
          },
        };
      }
      if (tabela === "contacts") return { update: () => encadeavel() };
      if (tabela === "messages") {
        return {
          insert: (row: Record<string, unknown>) => ({
            select: () => ({
              single: async () => ({
                data: { id: "msg-1", external_id: null, ack: null, error_code: null, error_message: null, ...row },
                error: null,
              }),
            }),
          }),
          update: () => ({
            eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { status: "sent" }, error: null }) }) }),
          }),
        };
      }
      throw new Error(`tabela inesperada: ${tabela}`);
    },
    rpc: async () => ({ error: null }),
  };
  return { supabase: client as unknown as SupabaseClient, patch: () => patch };
}

async function enviarComo(actor: Actor, extra: Partial<HandlerCtx> = {}) {
  vi.stubEnv("WAHA_API_BASE_URL", "http://localhost:3030");
  vi.stubEnv("WAHA_API_KEY", "hash123");
  const banco = bancoDoEnvio();
  await sendMessageHandler(
    banco.supabase,
    { organization_id: ORG, actor, requestId: "req-1", ...extra },
    { conversation_id: CONV, type: "text", body: "Oi! Posso te ajudar?" } as SendMessageInput,
  );
  const patch = banco.patch();
  expect(patch, "o envio não carimbou a conversa").not.toBeNull();
  return patch!;
}

describe("envio pelo handler — quem zera as não lidas", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("⭐ resposta da IA NÃO toca no contador (a conversa continua não lida)", async () => {
    const patch = await enviarComo({ type: "ai_agent", id: "agent-engine", role: "manager" });
    expect(patch, "a resposta da IA zerou as não lidas — ninguém da equipe vai olhar").not.toHaveProperty(
      "unread_count_for_assignee",
    );
    // O resto do carimbo de saída continua: a espera da Fila é outra régua.
    expect(patch).toMatchObject({ last_outbound_at: expect.any(String), awaiting_since: "2026-12-03T10:00:00.000Z" });
  });

  it("follow-up, automação e campanha (`webhook_source`) também não tocam", async () => {
    const patch = await enviarComo({ type: "webhook_source", id: "campaign:1" }, { origemDoEnvio: "followup" });
    expect(patch).not.toHaveProperty("unread_count_for_assignee");
  });

  it("integração por token (`api_token`) também não toca", async () => {
    const patch = await enviarComo({ type: "api_token", id: "tok-1" });
    expect(patch).not.toHaveProperty("unread_count_for_assignee");
  });

  it("⭐ CONTROLE: resposta de uma PESSOA pelo CRM zera", async () => {
    const patch = await enviarComo({ type: "user", id: USER });
    expect(patch).toMatchObject({ unread_count_for_assignee: 0 });
  });
});

describe("abrir a conversa (`mark-read`) continua zerando", () => {
  it("grava unread_count_for_assignee = 0 filtrando a organização", async () => {
    let patch: Record<string, unknown> | null = null;
    const filtros: Record<string, unknown> = {};
    const cadeia: Record<string, unknown> = {
      eq: (col: string, val: unknown) => {
        filtros[col] = val;
        return cadeia;
      },
      select: () => cadeia,
      maybeSingle: async () => ({ data: { id: CONV }, error: null }),
    };
    const supabase = {
      from: () => ({
        update: (p: Record<string, unknown>) => {
          patch = p;
          return cadeia;
        },
      }),
    } as unknown as SupabaseClient;

    await markConversationReadHandler(supabase, { organization_id: ORG, actor: { type: "user", id: USER }, requestId: "r" }, CONV);

    expect(patch).toEqual({ unread_count_for_assignee: 0 });
    expect(filtros).toMatchObject({ id: CONV, organization_id: ORG });
  });
});

/**
 * O eco do WhatsApp. Quando ele chega ANTES de o envio gravar o id do canal (a
 * corrida do #519), a linha é gravada como `external_device` e o carimbo de
 * saída (`fn_mark_conversation_message`, que zera) apagava a não lida que o
 * envio da IA deixou. O eco NOSSO não carimba; a digitação no celular, sim.
 */
describe("eco da resposta da IA no WAHA", () => {
  const TEXTO = "Oi! Posso te ajudar?";

  function bancoDoEco(emVoo: Array<Record<string, unknown>>) {
    const messages: Array<Record<string, unknown>> = emVoo.map((m, i) => ({ id: `pre-${i}`, ...m }));
    const rpcs: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const consulta = () => {
      const filtros: Array<[string, unknown]> = [];
      const diferentes: Array<[string, unknown]> = [];
      let externos: string[] = [];
      const q: Record<string, unknown> = {
        eq: (c: string, v: unknown) => (filtros.push([c, v]), q),
        neq: (c: string, v: unknown) => (diferentes.push([c, v]), q),
        in: (c: string, v: string[]) => (c === "external_id" ? (externos = v) : filtros.push([c, v]), q),
        gte: () => q,
        is: () => q,
        order: () => q,
        limit: () => q,
        maybeSingle: async () => {
          const achou = messages.find(
            (m) =>
              m.external_id != null &&
              externos.includes(m.external_id as string) &&
              diferentes.every(([c, v]) => m[c] !== v),
          );
          return { data: achou ? { id: achou.id } : null, error: null };
        },
        then: (ok: (v: unknown) => unknown) => {
          const casa = (m: Record<string, unknown>) =>
            filtros.every(([c, v]) => (Array.isArray(v) ? v.includes(m[c]) : c === "organization_id" || m[c] === v));
          return Promise.resolve(ok({ data: messages.filter(casa), error: null }));
        },
      };
      return q;
    };
    const conversa = { maybeSingle: async () => ({ data: { bot_silenced_until: null }, error: null }) } as Record<string, unknown>;
    conversa.eq = () => conversa;
    const admin = {
      from: (t: string) => ({
        select: () => (t === "conversations" ? conversa : consulta()),
        insert: (linha: Record<string, unknown>) => ({
          select: () => ({
            maybeSingle: async () => {
              if (t !== "messages") return { data: { id: "x" }, error: null };
              const nova = { id: `msg-${messages.length}`, ...linha };
              messages.push(nova);
              return { data: { id: nova.id }, error: null };
            },
          }),
        }),
        update: () => {
          const enc: Record<string, unknown> = { error: null };
          enc.eq = () => enc;
          enc.in = () => enc;
          return enc;
        },
      }),
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcs.push({ fn, args });
        if (fn === "fn_upsert_wa_contact") return { data: "contato-1", error: null };
        if (fn === "fn_upsert_wa_conversation") return { data: "conversa-1", error: null };
        return { data: null, error: null };
      },
    };
    const carimbosDeSaida = () =>
      rpcs.filter((r) => r.fn === "fn_mark_conversation_message" && r.args.p_direction === "outbound");
    return { admin, carimbosDeSaida };
  }

  const eco = (body: string): WahaPayload => ({
    id: "true_5527999998888@c.us_3EB0C767D097E9ECA6B1",
    from: "5527999998888@c.us",
    fromMe: true,
    body,
    timestamp: 1_760_000_000,
  });
  const agora = new Date().toISOString();
  const respostaDaIaEmVoo = {
    organization_id: "org-1",
    conversation_id: "conversa-1",
    external_id: null,
    direction: "outbound",
    status: "sending",
    sent_via: "ai",
    body: TEXTO,
    type: "chat",
    updated_at: agora,
  };
  const SESSION = { id: "sessao-1", organization_id: "org-1" };

  it("⭐ eco da resposta da IA que venceu a corrida NÃO carimba (não zera)", async () => {
    const { admin, carimbosDeSaida } = bancoDoEco([respostaDaIaEmVoo]);
    await dispatchWahaEvent(admin as never, SESSION as never, { event: "message.any", session: "default", payload: eco(TEXTO) }, "r1");
    expect(carimbosDeSaida(), "o eco do próprio envio da IA zerou as não lidas").toHaveLength(0);
  });

  it("⭐ CONTROLE: digitação no celular carimba a saída (e zera)", async () => {
    const { admin, carimbosDeSaida } = bancoDoEco([respostaDaIaEmVoo]);
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      { event: "message.any", session: "default", payload: eco("Aqui é a Ana, respondendo pelo celular") },
      "r2",
    );
    expect(carimbosDeSaida()).toHaveLength(1);
  });
});

describe("o baseline não recalcula as não lidas pela última saída", () => {
  it("o update.sh reaplica o arquivo: um recálculo por `last_outbound_at` zeraria, a cada deploy, toda conversa que a IA atendeu", () => {
    const baseline = readFileSync(resolve(__dirname, "../../supabase/baseline.sql"), "utf8");
    const recalculo = /set\s+unread_count_for_assignee\s*=\s*coalesce\s*\(\s*\(\s*select\s+count/i;
    expect(baseline).not.toMatch(recalculo);
  });
});

/**
 * ENTREGAR NÃO É LER (migration 0453, pedido do dono em 04/12/2026). O rodízio,
 * o handoff, a transferência, o "Assumir", o "Soltar" e a revogação de membro
 * passam todos por duas funções do banco; nenhuma delas pode gravar o contador.
 * A prova de comportamento está em
 * `tests/invariants/entregar-a-conversa-nao-zera-nao-lidas.test.ts` (`pnpm test:db`);
 * esta é a cerca barata que o `verify` do CI roda.
 */
describe("entregar a conversa não zera as não lidas", () => {
  const baseline = readFileSync(resolve(__dirname, "../../supabase/baseline.sql"), "utf8");
  const migration = readFileSync(
    resolve(__dirname, "../../supabase/migrations/20261204100000_0453_entregar_a_conversa_nao_zera_nao_lidas.sql"),
    "utf8",
  );
  /** Todos os corpos da função no texto (o do dump, com aspas, e os do apêndice). */
  function corpos(texto: string, nome: string): string[] {
    const re = new RegExp(`create or replace function "?public"?\\."?${nome}"?\\s*\\(`, "gi");
    const achados: string[] = [];
    for (let m = re.exec(texto); m !== null; m = re.exec(texto)) {
      const abre = /\$([a-z_]*)\$/i.exec(texto.slice(m.index));
      if (!abre) continue;
      const inicio = m.index + abre.index + abre[0].length;
      achados.push(texto.slice(m.index, texto.indexOf(abre[0], inicio) + abre[0].length));
    }
    return achados;
  }
  const semComentario = (sql: string) => sql.replace(/--.*$/gm, "");

  for (const nome of ["fn_conversation_assign", "fn_routing_member_revoked"]) {
    it(`${nome}: nenhuma definição grava unread_count_for_assignee`, () => {
      const todos = [...corpos(baseline, nome), ...corpos(migration, nome)];
      expect(todos.length, `a sonda não achou ${nome} — o formato mudou?`).toBeGreaterThanOrEqual(2);
      for (const corpo of todos) expect(semComentario(corpo)).not.toMatch(/unread_count_for_assignee\s*=/);
    });
  }

  it("CONTROLE: a resposta aprovada (fn_reply_record_receipt) continua zerando", () => {
    const [corpo] = corpos(baseline, "fn_reply_record_receipt");
    expect(semComentario(corpo ?? "")).toMatch(/unread_count_for_assignee\s*=\s*0/);
  });
});
