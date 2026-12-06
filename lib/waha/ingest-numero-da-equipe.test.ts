/**
 * O "ok" do responsável e o eco do próprio aviso (spec 2026-12-05).
 *
 * O WhatsApp que a clínica manda à equipe volta pelo webhook duas vezes: como
 * eco do envio (fromMe) e, se a pessoa responde, como mensagem que chega.
 * Nenhuma das duas é paciente: não vira contato, conversa nem turno da IA.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/avisos-ao-responsavel/numero-da-equipe", () => ({
  ehNumeroDeAvisoDaEquipe: vi.fn(async (_admin: unknown, _org: string, tel: string | null) => tel === "+5527990002201"),
}));

import { ehNumeroDeAvisoDaEquipe } from "@/lib/avisos-ao-responsavel/numero-da-equipe";
import { dispatchWahaEvent, type WahaEnvelope, type WahaPayload } from "@/lib/waha/ingest";

function bancoDeMentira() {
  const rpcs: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const messages: Array<Record<string, unknown>> = [];
  const consulta = () => {
    const q = { eq: () => q, in: () => q, limit: () => q, maybeSingle: async () => ({ data: null, error: null }) };
    return q;
  };
  const admin = {
    from: () => ({
      select: () => consulta(),
      insert: (linha: Record<string, unknown>) => ({
        select: () => ({
          maybeSingle: async () => {
            messages.push(linha);
            return { data: { id: `msg-${messages.length}` }, error: null };
          },
        }),
      }),
    }),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcs.push({ fn, args });
      if (fn === "fn_upsert_wa_contact") return { data: "contato-1", error: null };
      if (fn === "fn_upsert_wa_conversation") return { data: "conversa-1", error: null };
      return { data: null, error: null };
    },
  };
  return { admin, rpcs, messages };
}

const SESSION = { id: "sessao-1", organization_id: "org-1" };
const envelope = (payload: WahaPayload): WahaEnvelope => ({ event: "message.any", session: "default", payload });
const upserts = (rpcs: Array<{ fn: string; args: Record<string, unknown> }>) =>
  rpcs.filter((c) => c.fn === "fn_upsert_wa_contact");

describe("a ingestão ignora o WhatsApp de aviso da equipe", () => {
  it("o 'ok' do responsável não vira contato nem mensagem", async () => {
    const { admin, rpcs, messages } = bancoDeMentira();
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      envelope({ id: "false_5527990002201@c.us_3EB0A1", from: "5527990002201@c.us", fromMe: false, body: "ok" }),
      "req-1",
    );
    expect(ehNumeroDeAvisoDaEquipe).toHaveBeenCalledWith(admin, "org-1", "+5527990002201");
    expect(upserts(rpcs)).toEqual([]);
    expect(messages).toHaveLength(0);
  });

  it("o eco do próprio aviso (fromMe) também não", async () => {
    const { admin, rpcs, messages } = bancoDeMentira();
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      envelope({
        id: "true_5527990002201@c.us_3EB0B2",
        from: "5527990002201@c.us",
        fromMe: true,
        body: "Atendimento para você (Clínico)",
      }),
      "req-1",
    );
    expect(upserts(rpcs)).toEqual([]);
    expect(messages).toHaveLength(0);
  });

  it("controle: paciente de verdade continua entrando", async () => {
    const { admin, rpcs, messages } = bancoDeMentira();
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      envelope({ id: "false_5527990009999@c.us_3EB0C3", from: "5527990009999@c.us", fromMe: false, body: "oi" }),
      "req-1",
    );
    expect(upserts(rpcs).map((c) => c.args.p_kind)).toEqual(["phone"]);
    expect(messages).toHaveLength(1);
  });
});
