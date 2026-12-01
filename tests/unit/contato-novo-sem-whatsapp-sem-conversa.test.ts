// @vitest-environment node
/**
 * "Novo contato" com número sem WhatsApp: a ficha é salva e NENHUMA conversa
 * vazia nasce na Inbox. Falha da consulta abre como antes.
 * Porte do upstream DeskcommCRM #5438 (de @webtecnica), adaptado ao fork.
 */
import { beforeEach, expect, it, vi } from "vitest";

import type { HandlerCtx } from "@/lib/api/handlers/types";
import { ensureConversation, sessaoProntaParaEnvio } from "@/lib/automation/start-conversation";
import { numeroTemWhatsappNaSessao } from "@/lib/contacts/numero-tem-whatsapp";

vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/lib/automation/start-conversation", () => ({
  ensureConversation: vi.fn(async () => "conversa-fixture"),
  sessaoProntaParaEnvio: vi.fn(async () => "sessao-fixture"),
}));
vi.mock("@/lib/contacts/numero-tem-whatsapp", () => ({ numeroTemWhatsappNaSessao: vi.fn() }));

const { createContactHandler } = await import("@/app/api/v1/contacts/_handler");

const ORG = "11111111-1111-4111-8111-111111115438";
const ctx: HandlerCtx = {
  organization_id: ORG,
  actor: { type: "user", id: "22222222-2222-4222-8222-222222225438" },
  requestId: "req-5438",
};

function banco() {
  const chain = {
    insert: (linha: Record<string, unknown>) => {
      const criada = { ...linha, id: "contato-fixture", cpf_encrypted: null };
      return { select: () => ({ single: async () => ({ data: criada, error: null }) }) };
    },
  };
  return {
    from: () => chain,
    rpc: () => ({ then: (r: (v: unknown) => unknown) => r({ error: null }) }),
  };
}

const criar = () =>
  createContactHandler(banco() as never, ctx, {
    name: "Pessoa Fixture",
    phone_number: "+5511987650000",
    source: "manual",
  } as never);

beforeEach(() => vi.clearAllMocks());

it("o canal responde false: ficha salva, nenhuma conversa criada", async () => {
  vi.mocked(numeroTemWhatsappNaSessao).mockResolvedValue(false);
  const r = await criar();
  expect(r.contact.id).toBe("contato-fixture");
  expect(ensureConversation).not.toHaveBeenCalled();
  expect(numeroTemWhatsappNaSessao).toHaveBeenCalledWith(expect.anything(), {
    organizationId: ORG,
    sessionId: "sessao-fixture",
    phoneNumber: "+5511987650000",
  });
});

it.each([true, null])("resposta %s abre a conversa como antes", async (resposta) => {
  vi.mocked(numeroTemWhatsappNaSessao).mockResolvedValue(resposta);
  await criar();
  expect(ensureConversation).toHaveBeenCalledWith(
    expect.anything(),
    ORG,
    "contato-fixture",
    "sessao-fixture",
  );
});

it("sem canal pronto não consulta nem abre", async () => {
  vi.mocked(sessaoProntaParaEnvio).mockResolvedValueOnce(null);
  await criar();
  expect(numeroTemWhatsappNaSessao).not.toHaveBeenCalled();
  expect(ensureConversation).not.toHaveBeenCalled();
});
