/**
 * "Quando uma mensagem for enviada" — o gatilho que deixa a automação ver o que
 * sai, inclusive o que a equipe manda pelo celular.
 *
 * O caso que o fez nascer (clínica, 21/12/2026): a equipe mandou a taxa e o Pix
 * pelo celular, o card ficou em "Novo contato", e o lembrete do comprovante —
 * fluxo que começa quando o card entra em "Aguardando taxa" — nunca começou. O
 * antirresfriamento leu a conversa, viu que a pessoa já tinha a taxa e, com
 * razão, não mandou nada. A pessoa ficou sem acompanhamento nenhum.
 *
 * Com este gatilho, a regra "mensagem enviada contém 'me manda o comprovante' →
 * mover para Aguardando taxa" cobre o celular, o CRM e a IA, sem depender de
 * alguém lembrar de arrastar o card.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { registerAction } from "@/lib/automation/actions";
import { runAutomationForEvent } from "@/lib/automation/engine";
import type { EventRow } from "@/lib/event-log/dispatcher";
import { payloadDoEventoDeMensagem } from "@/lib/event-log/payload-de-mensagem";
import { ENTIDADE_ESPERADA_POR_GATILHO, TRIGGER_EVENTS } from "@/lib/schemas/webhooks";

const ACAO = "teste_mensagem_enviada";
const movidos: string[] = [];
registerAction({
  type: ACAO,
  async execute(ctx) {
    movidos.push(String((ctx.context.contact as { id: string } | undefined)?.id));
    return { type: ACAO, status: "success" };
  },
});

const REGRA = {
  id: "regra-1",
  name: "Taxa enviada vai para Aguardando taxa",
  conditions: [{ field: "event.body_preview", op: "contains", value: "me manda o comprovante" }],
  actions: [{ type: ACAO, config: {} }],
};

/** Banco de mentira: as regras do gatilho, o contato, e o resto aceita e devolve vazio. */
function banco(regras: unknown[]): SupabaseClient {
  return {
    from(tabela: string) {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "insert", "update"]) q[m] = () => q;
      q.maybeSingle = async () => ({
        data: tabela === "contacts" ? { id: "contato-1", tags: [] } : tabela === "automation_rule_runs" ? { id: "run-1" } : null,
        error: null,
      });
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: tabela === "automation_rules" ? regras : null, error: null }).then(ok);
      return q;
    },
  } as unknown as SupabaseClient;
}

/** O evento que o banco grava quando a equipe manda pelo celular (eco do WhatsApp). */
const doCelular = (texto: string, extra: Partial<EventRow> = {}): EventRow => ({
  id: "ev-1",
  organization_id: "org-1",
  event_type: "message.sent",
  entity_kind: "message",
  entity_id: "msg-1",
  payload: payloadDoEventoDeMensagem({
    id: "msg-1",
    conversation_id: "conv-1",
    contact_id: "contato-1",
    direction: "outbound",
    type: "text",
    status: "sent",
    external_id: "wamid-1",
    channel_session_id: "canal-1",
    body: texto,
  }),
  metadata: {},
  consumed_by: [],
  attempts: 0,
  ...extra,
});

describe("gatilho: mensagem enviada", () => {
  it("existe na tela e o motor espera a entidade da mensagem", () => {
    expect(TRIGGER_EVENTS).toContain("message.sent");
    expect(ENTIDADE_ESPERADA_POR_GATILHO["message.sent"]).toBe("message");
  });

  it("⭐ a taxa mandada pelo celular dispara a regra que procura o texto", async () => {
    movidos.length = 0;
    const r = await runAutomationForEvent(
      banco([REGRA]),
      doCelular("Efetuando o pagamento me manda o comprovante, por gentileza"),
    );
    expect(r.status).toBe("ok");
    expect(movidos).toEqual(["contato-1"]);
  });

  it("CONTROLE: mensagem sem o texto não dispara", async () => {
    movidos.length = 0;
    const r = await runAutomationForEvent(banco([REGRA]), doCelular("Bom dia! Tudo bem?"));
    expect(r).toMatchObject({ status: "ok", detail: "no_match" });
    expect(movidos).toEqual([]);
  });

  it.each(["failed", "queued"])("mensagem %s não é mensagem enviada (a da fila conta quando sair)", async (status) => {
    movidos.length = 0;
    const ev = doCelular("Efetuando o pagamento me manda o comprovante");
    const r = await runAutomationForEvent(banco([REGRA]), { ...ev, payload: { ...ev.payload, status } });
    expect(r).toMatchObject({ status: "skipped", detail: "mensagem_nao_saiu" });
    expect(movidos).toEqual([]);
  });

  it("a mensagem que a própria automação mandou não dispara de novo (sem laço)", async () => {
    movidos.length = 0;
    const r = await runAutomationForEvent(
      banco([REGRA]),
      doCelular("Efetuando o pagamento me manda o comprovante", { metadata: { request_id: "rule:regra-1" } }),
    );
    expect(r).toMatchObject({ status: "skipped", detail: "caused_by_rule" });
    expect(movidos).toEqual([]);
  });
});

describe("as duas origens de `message.sent` entregam o mesmo payload", () => {
  /** As chaves do `jsonb_build_object` da ÚLTIMA definição de `fn_emit_message_event` no baseline. */
  function chavesDoBanco(): string[] {
    const sql = readFileSync(join(process.cwd(), "supabase", "baseline.sql"), "utf8");
    // A forma do pg_dump (`"public"."fn_…"()`) e a do apêndice; a que vale é a última.
    const corpos = [
      ...sql.matchAll(/create\s+or\s+replace\s+function\s+"?public"?\."?fn_emit_message_event"?\(\)[\s\S]*?\$\$([\s\S]*?)\$\$/gi),
    ];
    const corpo = corpos.at(-1)![1]!;
    const objeto = corpo.slice(corpo.indexOf("jsonb_build_object("));
    return [...objeto.slice(0, objeto.indexOf(");")).matchAll(/'([a-z_]+)'\s*,/g)].map((m) => m[1]!);
  }

  it("o envio pelo CRM tem as mesmas chaves do eco do celular", () => {
    const doCrm = payloadDoEventoDeMensagem({
      id: "m",
      conversation_id: "c",
      contact_id: "p",
      direction: "outbound",
      type: "text",
      status: "sent",
      external_id: null,
      channel_session_id: "s",
      body: "oi",
    });
    const banco = chavesDoBanco();
    expect(banco).toContain("body_preview");
    expect(Object.keys(doCrm).sort()).toEqual([...banco].sort());
  });

  it("o texto é cortado em 280 caracteres, como o `left(body, 280)` do banco", () => {
    const longo = "é".repeat(300);
    const p = payloadDoEventoDeMensagem({
      id: "m", conversation_id: "c", contact_id: "p", direction: "outbound", type: "text",
      status: "sent", external_id: null, channel_session_id: "s", body: longo,
    });
    expect(p.body_preview).toBe("é".repeat(280));
  });
});
