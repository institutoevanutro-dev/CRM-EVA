/**
 * O "ok" do responsável e o eco do próprio aviso (spec 2026-12-05).
 *
 * O WhatsApp que a clínica manda à equipe volta pelo webhook duas vezes: como
 * eco do envio (fromMe) e, se a pessoa responde, como mensagem que chega.
 * Nenhuma das duas é paciente: não vira contato, conversa nem turno da IA.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/avisos-ao-responsavel/numero-da-equipe", () => ({
  ehNumeroDeAvisoDaEquipe: vi.fn(async (_admin: unknown, _org: string, tel: string | null) => tel === "+5527990002201"),
}));

import { ehNumeroDeAvisoDaEquipe } from "@/lib/avisos-ao-responsavel/numero-da-equipe";
import { logger } from "@/lib/logger";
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
const info = vi.spyOn(logger, "info");
/** `@lid` com o telefone real no campo alternativo: o caminho que o WhatsApp mais usa hoje. */
const ALT = { key: { remoteJidAlt: "5527990002201@s.whatsapp.net" } };

async function ingerir(payload: WahaPayload) {
  const banco = bancoDeMentira();
  await dispatchWahaEvent(banco.admin as never, SESSION as never, envelope(payload), "req-1");
  return banco;
}

/** O descarte deixa rastro — com o id na forma bare, que não carrega telefone. */
function descartou(banco: ReturnType<typeof bancoDeMentira>, direcao: "inbound" | "outbound", externalId: string) {
  expect(ehNumeroDeAvisoDaEquipe).toHaveBeenCalledWith(banco.admin, "org-1", "+5527990002201");
  expect(upserts(banco.rpcs)).toEqual([]);
  expect(banco.messages).toHaveLength(0);
  expect(info).toHaveBeenCalledWith("waha.ingest: número de aviso da equipe, ignorado", {
    organization_id: "org-1",
    direcao,
    external_id: externalId,
  });
}

describe("a ingestão ignora o WhatsApp de aviso da equipe", () => {
  beforeEach(() => vi.clearAllMocks());

  it("o 'ok' do responsável não vira contato nem mensagem", async () => {
    const banco = await ingerir({
      id: "false_5527990002201@c.us_3EB0A1",
      from: "5527990002201@c.us",
      fromMe: false,
      body: "ok",
    });
    descartou(banco, "inbound", "3EB0A1");
  });

  it("o eco do próprio aviso (fromMe) também não", async () => {
    const banco = await ingerir({
      id: "true_5527990002201@c.us_3EB0B2",
      from: "5527990002201@c.us",
      fromMe: true,
      body: "Atendimento para você (Clínico)",
    });
    descartou(banco, "outbound", "3EB0B2");
  });

  it("o 'ok' vindo de @lid é reconhecido pelo telefone alternativo", async () => {
    const banco = await ingerir({
      id: "false_123456789@lid_3EB0D4",
      from: "123456789@lid",
      fromMe: false,
      body: "ok",
      _data: ALT,
    });
    descartou(banco, "inbound", "3EB0D4");
  });

  it("o eco para um @lid também", async () => {
    const banco = await ingerir({
      id: "true_123456789@lid_3EB0E5",
      from: "123456789@lid",
      fromMe: true,
      body: "Atendimento para você (Clínico)",
      _data: ALT,
    });
    descartou(banco, "outbound", "3EB0E5");
  });

  it("controle: paciente de verdade continua entrando", async () => {
    const { rpcs, messages } = await ingerir({
      id: "false_5527990009999@c.us_3EB0C3",
      from: "5527990009999@c.us",
      fromMe: false,
      body: "oi",
    });
    expect(upserts(rpcs).map((c) => c.args.p_kind)).toEqual(["phone"]);
    expect(messages).toHaveLength(1);
    expect(info).not.toHaveBeenCalledWith("waha.ingest: número de aviso da equipe, ignorado", expect.anything());
  });
});
