// @vitest-environment node
/**
 * O envio a um número sem WhatsApp fica `failed` com motivo próprio, em vez de
 * sair para o número bruto e parar num tique. Porte do upstream DeskcommCRM
 * #5298 (de @LukasWyver), adaptado ao fork.
 */
import { afterEach, expect, it, vi } from "vitest";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { motivoDaFalhaDaMensagem } from "@/lib/inbox/motivo-da-falha";
import { limparMemoCheckExists } from "@/lib/waha/resolve-contact-whatsapp-id";
import { criarDubleDoHandler } from "@/tests/helpers/duble-do-handler";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }) }) },
  }),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));

const ORG = "11111111-1111-4111-8111-111111115298";
const CONV = "22222222-2222-4222-8222-222222225298";

afterEach(() => {
  limparMemoCheckExists();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function enviar(existe: boolean | null) {
  vi.stubEnv("WAHA_API_BASE_URL", "http://canal-fixture.test");
  vi.stubEnv("WAHA_API_KEY", "fixture");
  const fetcher = vi.fn(async (url: string | URL | Request) => {
    if (String(url).includes("check-exists")) {
      return existe === null
        ? new Response("{}", { status: 503 })
        : Response.json({ numberExists: existe });
    }
    return Response.json({ id: "mensagem-fixture" });
  });
  vi.stubGlobal("fetch", fetcher);
  const { supabase } = criarDubleDoHandler({
    conversation: {
      id: CONV,
      organization_id: ORG,
      contact_id: "33333333-3333-4333-8333-333333335298",
      channel_session_id: "44444444-4444-4444-8444-444444445298",
      is_group: false,
      group_chat_id: null,
      // Celular BR fictício: duas grafias (com e sem o nono dígito).
      contacts: { phone_number: "+5511987650000", wa_identity: null, wa_lid: null, is_blocked: false },
      channel_sessions: { provider: "waha", waha_session_name: "fixture", status: "WORKING", archived_at: null, metadata: {} },
    },
  });
  const message = await sendMessageHandler(
    supabase,
    {
      organization_id: ORG,
      actor: { type: "user", id: "55555555-5555-4555-8555-555555555298" },
      requestId: "numero-fixture",
    },
    { conversation_id: CONV, type: "text", body: "Teste isolado" },
  );
  return { message, fetcher };
}

it("todas as grafias negam: failed com numero_sem_whatsapp, sem chamar o envio", async () => {
  const { message, fetcher } = await enviar(false);
  expect(message).toMatchObject({ status: "failed", error_code: "numero_sem_whatsapp" });
  expect(motivoDaFalhaDaMensagem(message, (t) => t)).toBe("Este número não tem WhatsApp.");
  expect(fetcher.mock.calls.some(([url]) => String(url).includes("/api/send"))).toBe(false);
});

it("consulta que falhou não bloqueia: a mensagem sai como antes", async () => {
  const { message, fetcher } = await enviar(null);
  expect(message.status).toBe("sent");
  expect(fetcher.mock.calls.some(([url]) => String(url).includes("/api/sendText"))).toBe(true);
});
