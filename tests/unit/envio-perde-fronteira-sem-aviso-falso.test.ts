/**
 * R2/R3 da revisão do #774 — a linha `queued` sem marca vira aviso de "não
 * chegou" no `recover-stuck-messages`. Dois caminhos deixavam a linha assim:
 *
 *   - R2: o provedor ACEITOU e a reconferência depois do aceite lançou. A
 *     mensagem saiu; o aviso mentia. Agora a linha fica `sent`.
 *   - R3: a fronteira do atendimento caiu entre o INSERT e o provedor. Nada saiu,
 *     de propósito; o aviso tratava como falha de canal. Agora fecha `failed`
 *     com `service_boundary_stale`, fora do alcance do cron.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import type { SendMessageInput } from "@/lib/schemas";
import { criarDubleDoHandler } from "@/tests/helpers/duble-do-handler";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ storage: { from: () => ({ createSignedUrl: vi.fn() }) } }),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));

let postsAoCanal = 0;
let quando: "antes" | "depois" = "antes";
let conferencias = 0;
vi.mock("@/lib/agenda/meet-delivery", async (original) => ({
  ...(await original<object>()),
  assertMeetingDeliverySupabase: vi.fn(async () => {
    conferencias += 1;
    if (quando === "depois" && postsAoCanal > 0) throw new StaleServiceBoundaryError();
    if (quando === "antes" && conferencias >= 2) throw new StaleServiceBoundaryError();
  }),
}));

const ORG = "11111111-1111-4111-8111-111111111111";
const CONV = "22222222-2222-4222-8222-222222222222";
const CONTACT = "33333333-3333-4333-8333-333333333333";
const SESSION = "44444444-4444-4444-8444-444444444444";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function disparar(momento: "antes" | "depois") {
  quando = momento;
  conferencias = 0;
  postsAoCanal = 0;
  vi.stubEnv("WAHA_API_BASE_URL", "http://localhost:3030");
  vi.stubEnv("WAHA_API_KEY", "hash123");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      if (String(url).includes("/api/sendText")) postsAoCanal += 1;
      return new Response(JSON.stringify({ id: { id: "3EB0X" } }), { status: 200 });
    }),
  );
  const { supabase, mensagens } = criarDubleDoHandler({
    conversation: {
      id: CONV,
      organization_id: ORG,
      contact_id: CONTACT,
      channel_session_id: SESSION,
      is_group: false,
      group_chat_id: null,
      contacts: { phone_number: "+5531999998888", wa_identity: null, wa_lid: null, is_blocked: false },
      channel_sessions: { provider: "waha", waha_session_name: "default", status: "WORKING", archived_at: null, metadata: {} },
    },
  });
  const ctx = {
    organization_id: ORG,
    actor: { type: "ai_agent", id: "agent-engine:meet-delivery", role: "manager" },
    requestId: "req-1",
    meetingDelivery: { organizationId: ORG },
  } as unknown as HandlerCtx;
  await expect(
    sendMessageHandler(supabase, ctx, { conversation_id: CONV, type: "text", body: "oi" } as SendMessageInput),
  ).rejects.toBeInstanceOf(StaleServiceBoundaryError);
  expect(mensagens).toHaveLength(1);
  return mensagens[0]!;
}

describe("envio que perde a fronteira não vira aviso falso de 'não chegou'", () => {
  it("R2: o provedor aceitou e a reconferência lançou — a linha é `sent`", async () => {
    const linha = await disparar("depois");
    expect(postsAoCanal, "o caso não chegou ao provedor — não mede o que diz").toBe(1);
    expect(linha.status, "`queued` vira aviso de 'não chegou' para mensagem que saiu").toBe("sent");
  });

  it("R3: a fronteira caiu antes do provedor — `failed` com código próprio, nada sai", async () => {
    const linha = await disparar("antes");
    expect(postsAoCanal).toBe(0);
    expect(linha.status, "`queued` vira aviso de falha de canal").toBe("failed");
    expect(linha.error_code).toBe("service_boundary_stale");
  });
});
