// @vitest-environment node
/**
 * Número sem WhatsApp não ganha conversa ao abrir pelo Inbox/Contatos.
 * Porte do upstream DeskcommCRM #5298 (de @LukasWyver), adaptado ao fork.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, expect, it, vi } from "vitest";

import { ensureConversation } from "@/lib/automation/start-conversation";
import type * as Channels from "@/lib/channels";
import { getAdapter } from "@/lib/channels";

import { openSharedContactConversation } from "./open-shared-contact-conversation";

vi.mock("@/lib/channels", async (original) => ({
  ...(await original<typeof Channels>()),
  getAdapter: vi.fn(),
  resolveSessionRef: () => "sessao-fixture",
}));
vi.mock("@/lib/automation/start-conversation", () => ({
  ensureConversation: vi.fn(),
  sessaoProntaParaEnvio: vi.fn(),
}));

const ORG = "11111111-1111-4111-8111-111111111111";
const CONTACT = "22222222-2222-4222-8222-222222222222";
const SESSION = "33333333-3333-4333-8333-333333333333";
const check = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  check.mockReset();
  check.mockResolvedValue(null);
  vi.mocked(getAdapter).mockReturnValue({ numeroTemConta: check } as never);
  vi.mocked(ensureConversation).mockResolvedValue("conversa-fixture");
});

function banco(recebeu = false) {
  const filtros: { table: string; key: string; value: unknown }[] = [];
  const db = {
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: (key: string, value: unknown) => {
          filtros.push({ table, key, value });
          return chain;
        },
        limit: () => chain,
        maybeSingle: async () => ({
          error: null,
          data:
            table === "channel_sessions"
              ? { id: SESSION, provider: "canal-fixture" }
              : table === "contacts"
                ? { id: CONTACT, phone_number: "+12025550123" }
                : table === "conversations" && recebeu
                  ? { id: "anterior" }
                  : table === "messages" && recebeu
                    ? { id: "recebida" }
                    : null,
        }),
      };
      return chain;
    },
  } as unknown as SupabaseClient;
  return { db, filtros };
}

const abrir = (db: SupabaseClient) =>
  openSharedContactConversation(db, ORG, { channel_session_id: SESSION, contact_id: CONTACT });

it("o canal responde false: recusa antes de criar a conversa", async () => {
  check.mockResolvedValue(false);
  await expect(abrir(banco().db)).rejects.toThrow("numero_sem_whatsapp");
  expect(ensureConversation).not.toHaveBeenCalled();
  expect(check).toHaveBeenCalledWith({
    organizationId: ORG,
    sessionRef: "sessao-fixture",
    phone: "+12025550123",
  });
});

it.each([true, null])("resposta %s abre normalmente", async (resposta) => {
  check.mockResolvedValue(resposta);
  expect(await abrir(banco().db)).toMatchObject({ conversation_id: "conversa-fixture" });
});

it("erro de transporte é desconhecido e não impede a abertura", async () => {
  check.mockRejectedValue(Error("rede"));
  await abrir(banco().db);
  expect(ensureConversation).toHaveBeenCalledOnce();
});

it("canal que não confere número abre sem consultar", async () => {
  vi.mocked(getAdapter).mockReturnValue({} as never);
  await abrir(banco().db);
  expect(ensureConversation).toHaveBeenCalledOnce();
});

it("quem já escreveu nesta sessão pula a consulta, e toda leitura filtra a organização", async () => {
  const { db, filtros } = banco(true);
  await abrir(db);
  expect(check).not.toHaveBeenCalled();
  for (const table of ["contacts", "channel_sessions", "conversations", "messages"]) {
    expect(filtros).toContainEqual({ table, key: "organization_id", value: ORG });
  }
  expect(filtros).toContainEqual({ table: "messages", key: "direction", value: "inbound" });
});
