/**
 * O PRAZO DA REENTREGA: a mensagem segurada à espera do conteúdo não pode ficar
 * invisível para sempre.
 *
 * Quando a reentrega não vem (o Chatwoot mediu 2 em 20 eventos 131060 sem ela),
 * a rodada do `recover-stuck-messages` solta a linha como indisponível, uma vez:
 * carimba a conversa com o rótulo, avisa a recepção na Central e dá o turno à
 * IA sem texto. O UPDATE leva a marca no WHERE: se a reentrega preencheu entre
 * a leitura e a escrita, a linha não casa e nada acontece.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PRAZO_DA_REENTREGA_MS, liberarConteudosVencidos } from "@/lib/channels/conteudo-aguardado";

const estado = vi.hoisted(() => ({
  posEntrada: [] as Array<{ messageId: string | null; texto: string | null }>,
}));

vi.mock("@/lib/channels/pos-entrada", () => ({
  aplicarEfeitosPosEntrada: async (_admin: unknown, e: { messageId: string | null; texto: string | null }) => {
    estado.posEntrada.push({ messageId: e.messageId, texto: e.texto });
  },
}));

const AGORA = new Date("2026-12-02T12:00:00.000Z");

const segurada = {
  id: "11111111-1111-4111-8111-111111111111",
  organization_id: "22222222-2222-4222-8222-222222222222",
  conversation_id: "33333333-3333-4333-8333-333333333333",
  contact_id: "44444444-4444-4444-8444-444444444444",
  channel_session_id: "55555555-5555-4555-8555-555555555555",
  sent_at: "2026-12-02T11:55:00.000Z",
  metadata: { tipo_da_meta: "unsupported", aguarda_conteudo: true, meta_erro: { code: 131060 } },
};

interface Chamada {
  tabela: string;
  op: string;
  filtros: Record<string, unknown>;
  valores?: Record<string, unknown>;
}

/** `soltou`: o que o UPDATE condicional devolve (`null` = a reentrega chegou antes). */
function clientDuble(aguardando: Record<string, unknown>[], soltou: boolean) {
  const chamadas: Chamada[] = [];
  const rpcs: Array<{ name: string; args: Record<string, unknown> }> = [];
  const client = {
    rpc: async (name: string, args: Record<string, unknown>) => (rpcs.push({ name, args }), { data: null, error: null }),
    from(tabela: string) {
      const filtros: Record<string, unknown> = {};
      let op = "select";
      let valores: Record<string, unknown> | undefined;
      const cadeia: Record<string, unknown> = {
        select: () => cadeia,
        update: (v: Record<string, unknown>) => ((op = "update"), (valores = v), cadeia),
        insert: async (v: Record<string, unknown>) => (chamadas.push({ tabela, op: "insert", filtros: {}, valores: v }), { error: null }),
        eq: (c: string, v: unknown) => ((filtros[`eq:${c}`] = v), cadeia),
        lt: (c: string, v: unknown) => ((filtros[`lt:${c}`] = v), cadeia),
        limit: async () => (chamadas.push({ tabela, op, filtros }), { data: aguardando, error: null }),
        maybeSingle: async () => (
          chamadas.push({ tabela, op, filtros, valores }), { data: soltou ? { id: filtros["eq:id"] } : null, error: null }
        ),
      };
      return cadeia;
    },
  };
  return { client: client as unknown as SupabaseClient, chamadas, rpcs };
}

beforeEach(() => {
  estado.posEntrada.length = 0;
});

describe("liberarConteudosVencidos", () => {
  it("o prazo é curto: 2 minutos", () => {
    expect(PRAZO_DA_REENTREGA_MS).toBe(2 * 60 * 1000);
  });

  it("busca só a inbound SEGURADA mais velha que o prazo, por created_at", async () => {
    const { client, chamadas } = clientDuble([], true);
    expect(await liberarConteudosVencidos(client, AGORA)).toBe(0);
    const busca = chamadas.find((c) => c.op === "select")!;
    expect(busca.filtros).toEqual({
      "eq:direction": "inbound",
      "eq:metadata->>aguarda_conteudo": "true",
      "lt:created_at": new Date(AGORA.getTime() - PRAZO_DA_REENTREGA_MS).toISOString(),
    });
  });

  it("⭐ venceu: solta como indisponível, carimba com o rótulo, avisa a Central e dá o turno sem texto", async () => {
    const { client, chamadas, rpcs } = clientDuble([segurada], true);
    expect(await liberarConteudosVencidos(client, AGORA)).toBe(1);

    const soltura = chamadas.find((c) => c.op === "update")!;
    // O claim: a marca no WHERE.
    expect(soltura.filtros["eq:metadata->>aguarda_conteudo"]).toBe("true");
    expect(soltura.valores?.metadata).toEqual({
      tipo_da_meta: "unsupported",
      meta_erro: { code: 131060 },
      conteudo_indisponivel: true,
    });

    const carimbo = rpcs.filter((r) => r.name === "fn_mark_conversation_message");
    expect(carimbo).toHaveLength(1);
    expect(carimbo[0]!.args).toMatchObject({
      p_conv: segurada.conversation_id,
      p_direction: "inbound",
      p_preview: "Mensagem que não chegou ao CRM",
      p_at: segurada.sent_at,
    });
    expect(chamadas.filter((c) => c.tabela === "agent_inbox_items")).toEqual([
      expect.objectContaining({
        valores: expect.objectContaining({ kind: "mensagem_indisponivel", ref_id: segurada.conversation_id }),
      }),
    ]);
    expect(estado.posEntrada).toEqual([{ messageId: segurada.id, texto: null }]);
  });

  it("a reentrega chegou entre a leitura e a escrita: nada de carimbo, aviso nem turno", async () => {
    const { client, chamadas, rpcs } = clientDuble([segurada], false);
    expect(await liberarConteudosVencidos(client, AGORA)).toBe(0);
    expect(rpcs).toEqual([]);
    expect(chamadas.filter((c) => c.tabela === "agent_inbox_items")).toEqual([]);
    expect(estado.posEntrada).toEqual([]);
  });
});
