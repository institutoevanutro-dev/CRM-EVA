/**
 * "VER MAIS" NÃO DESMONTA A LISTA.
 *
 * O limite faz parte da chave da consulta: pedir mais avisos abre uma consulta
 * NOVA, sem dado. Sem nada no lugar, a lista que a pessoa estava lendo virava
 * um esqueleto de 64 px até o servidor responder — dentro de um assunto aberto,
 * tudo o que vinha embaixo subia e descia a cada clique.
 *
 * A lista anterior fica na tela SÓ quando o que mudou foi o limite. Trocar de
 * aba (ou de assunto) segue começando do zero: aviso aberto debaixo da aba
 * "Resolvidos" seria mentira, e ali o esqueleto diz algo.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({ apiClient: { get: vi.fn() } }));
vi.mock("@/hooks/auth/AuthProvider", () => ({ usePermission: () => true }));

import { apiClient } from "@/lib/api/client";

import { useAgentInbox } from "./useAgentInbox";

const resposta = (marca: string) => ({ data: { items: [{ id: marca }], open_count: 1 } });
const nuncaResponde = () => new Promise<never>(() => {});

function montar(inicio: { status: "open" | "resolved"; limite: number; kind?: string }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const envolver = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return renderHook((p: typeof inicio) => useAgentInbox(p.status, p.limite, p.kind), {
    wrapper: envolver,
    initialProps: inicio,
  });
}

beforeEach(() => vi.mocked(apiClient.get).mockReset());

describe("useAgentInbox — o que fica na tela enquanto a consulta nova não responde", () => {
  it("só o limite mudou: a lista anterior continua, sem voltar ao carregamento", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(resposta("os-10"));
    const { result, rerender } = montar({ status: "open", limite: 10, kind: "handoff" });
    await waitFor(() => expect(result.current.data?.items[0]?.id).toBe("os-10"));

    vi.mocked(apiClient.get).mockReturnValueOnce(nuncaResponde());
    rerender({ status: "open", limite: 60, kind: "handoff" });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data?.items[0]?.id).toBe("os-10");
    expect(vi.mocked(apiClient.get).mock.lastCall?.[0]).toContain("limit=60&kind=handoff");
  });

  it.each([
    ["a aba", { status: "resolved" as const, limite: 10, kind: "handoff" }],
    ["o assunto", { status: "open" as const, limite: 10, kind: "job_dead" }],
  ])("mudou %s: a lista do recorte anterior não aparece no novo", async (_o_que, depois) => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(resposta("do-recorte-anterior"));
    const { result, rerender } = montar({ status: "open", limite: 10, kind: "handoff" });
    await waitFor(() => expect(result.current.data).toBeDefined());

    vi.mocked(apiClient.get).mockReturnValueOnce(nuncaResponde());
    rerender(depois);

    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(true);
  });
});
