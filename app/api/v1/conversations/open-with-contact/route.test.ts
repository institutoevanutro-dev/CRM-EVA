/**
 * POST /api/v1/conversations/open-with-contact: número sem WhatsApp volta 422
 * com o motivo legível, não 500 (porte do upstream DeskcommCRM #5298).
 */
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

import { resolveAuthDual } from "@/lib/api/auth-dual";
import { openSharedContactConversation } from "@/lib/messaging/open-shared-contact-conversation";

vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: vi.fn(async () => null) }));
vi.mock("@/lib/api/auth-dual", () => ({
  resolveAuthDual: vi.fn(),
  tetoDeEscritaDoToken: vi.fn(async () => null),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/messaging/open-shared-contact-conversation", () => ({
  openSharedContactConversation: vi.fn(),
}));

import { POST } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(resolveAuthDual).mockResolvedValue({
    ok: true,
    supabase: {},
    organizationId: "org",
    actor: { type: "user", id: "u" },
    idioma: "pt-BR",
  } as never);
});

it("número sem WhatsApp volta 422 numero_sem_whatsapp com a frase da tela", async () => {
  vi.mocked(openSharedContactConversation).mockRejectedValue(new Error("numero_sem_whatsapp"));
  const res = await POST(
    new NextRequest("http://x/api/v1/conversations/open-with-contact", {
      method: "POST",
      body: JSON.stringify({ contact_id: "22222222-2222-4222-8222-222222222222" }),
    }),
  );
  expect(res.status).toBe(422);
  expect(await res.json()).toMatchObject({
    error: { code: "numero_sem_whatsapp", message: "Este número não tem WhatsApp." },
  });
});
