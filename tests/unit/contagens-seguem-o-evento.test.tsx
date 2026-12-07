/**
 * A contagem das abas do Inbox segue o EVENTO do Realtime, não o relógio.
 *
 * `useConversationCounts` armava `refetchInterval: 30_000`, e nada no caminho
 * do Realtime tocava a família `conversation-counts`: o número era refeito por
 * tempo, com o operador parado, e NÃO era refeito quando algo mudava. Agora o
 * `onChange` do canal da lista agenda a contagem numa janela de 10 s, e o
 * relógio virou rede de segurança de 5 min.
 *
 * Tudo com relógio falso e com o MESMO cliente da produção (`makeQueryClient`).
 * Sabotagens que deixam isto vermelho: tirar a chamada do `onChange` (1 em vez
 * de 2), voltar o relógio a 30 s (9 em vez de 1), tirar a cura por divergência
 * (1 em vez de 2).
 *
 * Portado do projeto original (DeskcommCRM, PR #5403 de webtecnica), sem o caso
 * "fora do Inbox": no fork as contagens só são lidas por `InboxFilters`, dentro
 * do mesmo `InboxLayout` que monta o canal.
 */
import type { ReactNode } from "react";

import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "00000000-0000-4000-8000-0000000000aa";
const RESPOSTA_CONTAGENS = {
  data: { fila: 1, unassigned: 1, mine: 2, all: 3, closed: 71, archived: 29 },
};

type LinhaDaLista = { id: string; last_message_at: string | null };

/** Filtros ESTÁVEIS entre renders, como no `InboxLayout` (que os monta em `useMemo`). */
const FILTROS = {};

const h = vi.hoisted(() => ({
  onChange: null as null | ((payload: unknown) => void),
  get: vi.fn(),
  /** Identidade estável: uma ref nova a cada render reiniciaria o relógio de 45 s. */
  ultimaEntrega: { current: null as number | null },
  lista: [] as LinhaDaLista[],
}));

vi.mock("@/hooks/realtime/useRealtimeChannel", () => ({
  useRealtimeChannel: (cfg: { onChange: (payload: unknown) => void }) => {
    h.onChange = cfg.onChange;
    return { status: "subscribed", ultimaEntrega: h.ultimaEntrega };
  },
}));
vi.mock("@/lib/api/client", () => ({ apiClient: { get: (url: string) => h.get(url) } }));
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError: () => undefined }));

import { useConversationCounts } from "@/hooks/inbox/useConversationCounts";
import { useConversationsRealtime } from "@/hooks/inbox/useConversationsRealtime";
import { makeQueryClient } from "@/lib/query/client";

const perguntasDeContagem = () =>
  h.get.mock.calls.filter(([u]) => String(u).startsWith("/api/v1/conversations/counts")).length;

/** O Inbox: o canal da lista e o badge das abas, na mesma árvore. */
function montarInbox() {
  const queryClient = makeQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  renderHook(
    () => {
      useConversationsRealtime(FILTROS, ORG);
      useConversationCounts(ORG);
    },
    { wrapper },
  );
}

async function avancar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  h.get.mockReset();
  h.onChange = null;
  h.ultimaEntrega.current = null;
  h.lista = [];
  h.get.mockImplementation(async (url: string) => {
    if (String(url).startsWith("/api/v1/conversations/counts")) return RESPOSTA_CONTAGENS;
    return { data: h.lista, meta: { has_more: false, cursor: null } };
  });
  vi.useFakeTimers();
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a contagem das abas segue o evento do Realtime", () => {
  it("⭐ um evento de conversa refaz a contagem na janela de 10 s", async () => {
    montarInbox();
    await avancar(0);
    expect(perguntasDeContagem()).toBe(1);

    h.onChange!({ eventType: "UPDATE", new: { id: "c-9" } });
    await avancar(10_500);
    expect(perguntasDeContagem(), "o evento não refez a contagem das abas").toBe(2);
  });

  it("uma rajada de eventos dentro da janela vira UMA contagem", async () => {
    montarInbox();
    await avancar(0);

    for (let i = 0; i < 5; i++) {
      h.onChange!({ eventType: "UPDATE", new: { id: `c-${i}` } });
      await avancar(1_000);
    }
    await avancar(10_000);
    expect(perguntasDeContagem()).toBe(2);
  });

  it("tela PARADA sem evento: 4 minutos não fazem contagem nova", async () => {
    montarInbox();
    await avancar(0);
    expect(perguntasDeContagem()).toBe(1);

    await avancar(4 * 60_000);
    expect(perguntasDeContagem(), "a contagem ainda é refeita por tempo").toBe(1);
  });

  it("canal MORTO em silêncio: a contagem se cura junto com a lista, no tique de 45 s", async () => {
    montarInbox();
    await avancar(0);
    expect(perguntasDeContagem()).toBe(1);

    // Nenhum evento chega, mas o servidor mudou: quem descobre é a rede de
    // segurança da lista.
    h.lista = [{ id: "c-1", last_message_at: "2026-12-06T12:00:00.000Z" }];
    await avancar(46_000);
    expect(perguntasDeContagem(), "o badge não se curou junto com a lista").toBe(2);
  });

  it("a rede de segurança de 5 min continua armada", async () => {
    montarInbox();
    await avancar(0);
    await avancar(10 * 60_000);
    // 1 (carga) + 2 (5 min e 10 min).
    expect(perguntasDeContagem()).toBe(3);
  });
});
