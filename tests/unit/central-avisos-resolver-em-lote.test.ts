/**
 * RESOLVER TODOS OS AVISOS SÓ ALCANÇA A ORGANIZAÇÃO DE QUEM CLICOU.
 *
 * ## Por que uma tabela de mentira em vez de espiar as chamadas
 *
 * O jeito barato de "provar" escopo é gravar os `.eq()` e conferir que
 * `["organization_id", org]` está na lista. Isso guarda a CHAMADA, não o
 * efeito: um `.eq("organization_id", …)` aplicado ao lugar errado, ou um
 * `.or()` acrescentado depois dele, satisfaz a asserção e continua resolvendo o
 * aviso do vizinho. O `admin` daqui é service role — ele bypassa RLS, então o
 * único filtro que existe é o que a rota escreve, e o teste tem de medir o que
 * SOBROU na tabela.
 *
 * Por isso a fixture é uma tabelinha em memória que APLICA os predicados: se a
 * rota perder o filtro de organização, a linha da outra org muda de status e o
 * caso estoura; se perder o `status = 'open'`, a contagem sobe e estoura
 * também. Nenhum dos dois é visível espiando argumento.
 *
 * ## O que mais está preso aqui
 *
 * `resourceId: null` no audit. `api_audit_log.resource_id` é `uuid`; um rótulo
 * como `"bulk"` faz o insert falhar com `invalid input syntax for type uuid` —
 * e o audit é fire-and-forget, então a mutação de 144 linhas seguiria verde com
 * a trilha PERDIDA. O modo de falha está documentado no cabeçalho de
 * `lib/audit/index.ts`; aqui ele fica preso.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { POST as rota } from "@/app/api/v1/ai/inbox/resolve-all/route";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: vi.fn(async () => null) }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));

const ORG = "11111111-1111-4111-8111-111111111111";
const OUTRA_ORG = "99999999-9999-4999-8999-999999999999";
const ATOR = "22222222-2222-4222-8222-222222222222";

interface Linha {
  id: string;
  organization_id: string;
  kind: string;
  status: "open" | "ack" | "resolved";
  created_at: string;
  resolved_at: string | null;
}

/** O aviso mais novo que a tela mostrava quando a pessoa clicou (o `newest_at` do assunto). */
const NA_TELA = "2026-12-06T12:00:00.123456+00:00";
/** Chegou um MICROSSEGUNDO depois: a tela não o mostrou, e o lote não pode fechá-lo. */
const DEPOIS_DA_TELA = "2026-12-06T12:00:00.123457+00:00";

/**
 * O Postgres compara `timestamptz` até o microssegundo, e `Date.parse` para no
 * milissegundo. Com a régua do JavaScript, um `ate` arredondado pela rota
 * passaria aqui e deixaria aberto, no banco, o aviso mais novo da tela.
 */
const emMicros = (iso: string) => {
  const fracao = /\.(\d+)/.exec(iso)?.[1] ?? "";
  return Date.parse(iso.replace(/\.\d+/, "")) * 1000 + Number(fracao.padEnd(6, "0").slice(0, 6));
};

/** Sem corpo é o "Marcar todos resolvidos"; com `{ kind, ate }`, o lote de um assunto. */
const POST = (corpo?: string) =>
  rota(new NextRequest("http://localhost/api/v1/ai/inbox/resolve-all", { method: "POST", body: corpo }));

let tabela: Linha[];
let erroDoBanco: { message: string } | null;

/** Cliente de mentira que APLICA os `.eq()` — o efeito é o que se mede. */
function adminFalso() {
  return {
    from(nome: string) {
      expect(nome).toBe("agent_inbox_items");
      const filtros: Array<[keyof Linha, unknown]> = [];
      let ate: string | null = null;
      let patch: Partial<Linha> | null = null;
      const cadeia = {
        update(p: Partial<Linha>) {
          patch = p;
          return cadeia;
        },
        eq(coluna: keyof Linha, valor: unknown) {
          filtros.push([coluna, valor]);
          return cadeia;
        },
        lte(coluna: keyof Linha, valor: string) {
          expect(coluna).toBe("created_at");
          ate = valor;
          return cadeia;
        },
        select() {
          if (erroDoBanco) return Promise.resolve({ data: null, error: erroDoBanco });
          const alvo = tabela.filter(
            (linha) =>
              filtros.every(([c, v]) => linha[c] === v) &&
              (ate === null || emMicros(linha.created_at) <= emMicros(ate)),
          );
          if (patch) for (const linha of alvo) Object.assign(linha, patch);
          return Promise.resolve({ data: alvo.map((l) => ({ id: l.id })), error: null });
        },
      };
      return cadeia;
    },
  };
}

const abertosDe = (org: string) =>
  tabela.filter((l) => l.organization_id === org && l.status === "open").map((l) => l.id);

beforeEach(() => {
  vi.clearAllMocks();
  erroDoBanco = null;
  tabela = [
    { id: "a1", organization_id: ORG, kind: "handoff", status: "open", created_at: NA_TELA, resolved_at: null },
    { id: "a2", organization_id: ORG, kind: "job_dead", status: "open", created_at: "2026-12-06T11:00:00+00:00", resolved_at: null },
    { id: "a3", organization_id: ORG, kind: "handoff", status: "resolved", created_at: "2026-12-05T09:00:00+00:00", resolved_at: "2026-12-05T10:00:00+00:00" },
    { id: "b1", organization_id: OUTRA_ORG, kind: "handoff", status: "open", created_at: "2026-12-06T10:00:00+00:00", resolved_at: null },
  ];
  vi.mocked(requireSupportWrite).mockResolvedValue(null);
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    org: { orgId: ORG, role: "agent", name: "Org" },
    user: { id: ATOR, idioma: "pt-BR" },
  } as Awaited<ReturnType<typeof requireRole>>);
  vi.mocked(createAdminClient).mockReturnValue(
    adminFalso() as unknown as ReturnType<typeof createAdminClient>,
  );
});

describe("POST /api/v1/ai/inbox/resolve-all", () => {
  it("resolve os abertos da org de quem chamou e NÃO encosta na outra organização", async () => {
    const resposta = await POST();

    expect(resposta.status).toBe(200);
    expect((await resposta.json()).data).toEqual({ resolved_count: 2 });
    expect(abertosDe(ORG), "sobrou aviso aberto na org de quem clicou").toEqual([]);
    expect(
      abertosDe(OUTRA_ORG),
      "o lote alcançou a organização vizinha — o service role bypassa RLS, o filtro é a única cerca",
    ).toEqual(["b1"]);
    // A linha já resolvida não entra na conta: `status = 'open'` é predicado, não enfeite.
    expect(tabela.find((l) => l.id === "a3")!.status).toBe("resolved");
  });

  it("com `kind`, fecha só os abertos daquele assunto — os outros assuntos e a organização vizinha ficam", async () => {
    const resposta = await POST(JSON.stringify({ kind: "handoff", ate: NA_TELA }));

    expect(resposta.status).toBe(200);
    expect((await resposta.json()).data).toEqual({ resolved_count: 1 });
    expect(abertosDe(ORG), "o lote de um assunto fechou aviso de outro assunto").toEqual(["a2"]);
    expect(abertosDe(OUTRA_ORG)).toEqual(["b1"]);
    expect(audit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ metadata: { status: "resolved", bulk: true, count: 1, kind: "handoff" } }),
    );
  });

  // O "N" do botão vem de uma leitura que pode ter 30 s. Sem o corte, o pedido de
  // pessoa que chegou nesse meio era resolvido sem nunca ter aparecido na tela.
  it("o aviso que chegou DEPOIS da leitura da tela fica aberto; o mais novo que ela mostrava, não", async () => {
    tabela.push({ id: "a4", organization_id: ORG, kind: "handoff", status: "open", created_at: DEPOIS_DA_TELA, resolved_at: null });

    const resposta = await POST(JSON.stringify({ kind: "handoff", ate: NA_TELA }));

    expect((await resposta.json()).data).toEqual({ resolved_count: 1 });
    expect(tabela.find((l) => l.id === "a1")!.status, "o mais novo da tela sobrou aberto").toBe("resolved");
    expect(abertosDe(ORG), "o lote fechou um aviso que a tela não mostrava").toEqual(["a2", "a4"]);
  });

  it("no lote geral o corte também vale: fecha os assuntos todos, menos o que chegou depois", async () => {
    tabela.push({ id: "a4", organization_id: ORG, kind: "job_dead", status: "open", created_at: DEPOIS_DA_TELA, resolved_at: null });

    const resposta = await POST(JSON.stringify({ ate: NA_TELA }));

    expect((await resposta.json()).data).toEqual({ resolved_count: 2 });
    expect(abertosDe(ORG)).toEqual(["a4"]);
    expect(abertosDe(OUTRA_ORG)).toEqual(["b1"]);
  });

  // O PDF de LGPD só escreve "Resolvido em" com a coluna preenchida.
  it("grava QUANDO resolveu, só nas linhas que o lote fechou", async () => {
    await POST();

    const quando = (id: string) => tabela.find((l) => l.id === id)!.resolved_at;
    expect(quando("a1")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(quando("a2")).toBe(quando("a1"));
    expect(quando("a3"), "a linha já resolvida ganhou data nova").toBe("2026-12-05T10:00:00+00:00");
    expect(quando("b1")).toBeNull();
  });

  // O perigo deste corpo é o ERRO VIRAR "TODOS": um recorte que a rota não
  // entende não pode cair no lote sem recorte, que fecha a clínica inteira.
  it.each([
    ["chave desconhecida", JSON.stringify({ kinds: ["handoff"] }), 422],
    ["tipo que não é texto", JSON.stringify({ kind: 5 }), 422],
    ["tipo sem cara de tipo", JSON.stringify({ kind: "handoff; drop" }), 422],
    ["JSON quebrado", '{"kind":"handoff"', 400],
    // Assunto sem a data do aviso mais novo da tela fecharia também o que chegou depois.
    ["assunto sem o corte da tela", JSON.stringify({ kind: "handoff" }), 422],
    ["corte que não é data", JSON.stringify({ kind: "handoff", ate: "ontem" }), 422],
    ["corte sem fuso", JSON.stringify({ kind: "handoff", ate: "2026-12-06 12:00:00" }), 422],
  ])("recorte inválido (%s) é recusado e não fecha nada", async (_nome, corpo, status) => {
    const resposta = await POST(corpo);

    expect(resposta.status).toBe(status);
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
    expect(abertosDe(ORG)).toEqual(["a1", "a2"]);
  });

  it("audita UMA vez, com a contagem, sem resource_id e correlacionado ao X-Request-Id", async () => {
    const resposta = await POST();
    const requestId = resposta.headers.get("X-Request-Id");

    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(audit).toHaveBeenCalledExactlyOnceWith({
      action: "ai.inbox_item_status_changed",
      actorUserId: ATOR,
      organizationId: ORG,
      resourceType: "agent_inbox_items",
      // `uuid` no banco: um rótulo aqui derruba o insert e a trilha some em silêncio.
      resourceId: null,
      requestId,
      metadata: { status: "resolved", bulk: true, count: 2 },
    });
  });

  it("rodada sem nada aberto responde zero e NÃO audita (não houve mutação)", async () => {
    tabela = tabela.map((l) => ({ ...l, status: "resolved" as const }));
    const resposta = await POST();

    expect((await resposta.json()).data).toEqual({ resolved_count: 0 });
    expect(audit).not.toHaveBeenCalled();
  });

  it("erro do banco vira 500 e não afirma que resolveu nada", async () => {
    erroDoBanco = { message: "boom" };
    const resposta = await POST();

    expect(resposta.status).toBe(500);
    expect((await resposta.json()).error.code).toBe("internal_error");
    expect(audit).not.toHaveBeenCalled();
    expect(abertosDe(ORG)).toEqual(["a1", "a2"]);
  });

  it("acompanhamento somente-leitura é barrado ANTES de o service role existir", async () => {
    vi.mocked(requireSupportWrite).mockResolvedValue(
      new Response(null, { status: 403 }) as Awaited<ReturnType<typeof requireSupportWrite>>,
    );
    const resposta = await POST();

    expect(resposta.status).toBe(403);
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(abertosDe(ORG)).toEqual(["a1", "a2"]);
  });

  it.each([401, 403])("sem papel suficiente (%i) o banco não é tocado", async (status) => {
    vi.mocked(requireRole).mockResolvedValue({
      ok: false,
      response: new Response(null, { status }),
    } as Awaited<ReturnType<typeof requireRole>>);
    const resposta = await POST();

    expect(resposta.status).toBe(status);
    expect(requireRole).toHaveBeenCalledWith("agent", expect.any(Object));
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(abertosDe(ORG)).toEqual(["a1", "a2"]);
  });
});
