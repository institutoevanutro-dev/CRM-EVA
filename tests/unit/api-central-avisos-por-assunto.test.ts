/**
 * A CENTRAL POR ASSUNTO, DO LADO DA ROTA.
 *
 * A tela mostra um assunto por linha e só busca os avisos do assunto que a
 * pessoa abre. Duas coisas moram na rota e não aparecem espiando argumento:
 *
 * - os assuntos contam TODOS os abertos da organização, e não a página que a
 *   lista traz (com `limit=1` a soma dos assuntos continua sendo a clínica);
 * - o recorte por `kind` é predicado da consulta, somado ao da organização —
 *   o `admin` é service role, então o que a rota não filtra, ninguém filtra.
 *
 * Por isso a tabela de mentira APLICA os `.eq()`, como em
 * `central-avisos-resolver-em-lote.test.ts`: o que se mede é o que voltou.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { GET } from "@/app/api/v1/ai/inbox/route";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const ORG = "11111111-1111-4111-8111-111111111111";
const OUTRA_ORG = "99999999-9999-4999-8999-999999999999";

type Linha = Record<string, string | null>;
const linha = (id: string, organization_id: string, kind: string, severity: string, status: string, dia: number): Linha => ({
  id,
  organization_id,
  kind,
  severity,
  status,
  title: `Aviso ${id}`,
  body: null,
  ref_kind: null,
  ref_id: null,
  created_at: `2026-12-${String(dia).padStart(2, "0")}T10:00:00Z`,
});

let tabela: Linha[];
let tabelasDaSessao: string[];
/** Cada ida do service role à tabela de avisos: as colunas pedidas, ou "contagem". */
let leiturasDoAdmin: string[];

/** Service role de mentira: aplica os filtros, ordena do mais novo e corta no `limit`. */
function adminFalso() {
  return {
    from(nome: string) {
      expect(nome).toBe("agent_inbox_items");
      const filtros: Array<[string, unknown]> = [];
      let limite = Infinity;
      let soContagem = false;
      const cadeia = {
        select(colunas: string, opcoes?: { head?: boolean }) {
          soContagem = Boolean(opcoes?.head);
          leiturasDoAdmin.push(soContagem ? "contagem" : colunas);
          return cadeia;
        },
        eq(coluna: string, valor: unknown) {
          filtros.push([coluna, valor]);
          return cadeia;
        },
        order: () => cadeia,
        limit(n: number) {
          limite = n;
          return cadeia;
        },
        then(resolve: (r: unknown) => unknown) {
          const alvo = tabela
            .filter((l) => filtros.every(([c, v]) => l[c] === v))
            .sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
          return Promise.resolve({
            data: soContagem ? null : alvo.slice(0, limite),
            error: null,
            count: alvo.length,
          }).then(resolve);
        },
      };
      return cadeia;
    },
  };
}

/** Cliente de sessão: não devolve linha nenhuma, só registra o que lhe pediram. */
function sessaoFalsa() {
  return {
    from(nome: string) {
      tabelasDaSessao.push(nome);
      const cadeia = {
        select: () => cadeia,
        eq: () => cadeia,
        in: () => cadeia,
        order: () => cadeia,
        limit: () => cadeia,
        then: (resolve: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
      };
      return cadeia;
    },
  };
}

const pedir = (query = "") => GET(new NextRequest(`http://localhost/api/v1/ai/inbox${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  tabelasDaSessao = [];
  leiturasDoAdmin = [];
  tabela = [
    linha("h1", ORG, "handoff", "warn", "open", 6),
    linha("h2", ORG, "handoff", "warn", "open", 5),
    linha("h3", ORG, "handoff", "warn", "open", 1),
    linha("j1", ORG, "job_dead", "critical", "open", 4),
    linha("h4", ORG, "handoff", "warn", "resolved", 3),
    linha("v1", OUTRA_ORG, "handoff", "warn", "open", 6),
    linha("v2", OUTRA_ORG, "qr_rescan", "critical", "open", 6),
  ];
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    org: { orgId: ORG, role: "manager", name: "Org" },
    user: { id: "ator", idioma: "pt-BR" },
  } as Awaited<ReturnType<typeof requireRole>>);
  vi.mocked(createAdminClient).mockReturnValue(adminFalso() as unknown as ReturnType<typeof createAdminClient>);
  vi.mocked(createClient).mockResolvedValue(sessaoFalsa() as unknown as Awaited<ReturnType<typeof createClient>>);
});

describe("GET /api/v1/ai/inbox — os assuntos", () => {
  it("contam todos os abertos da organização, não a página da lista nem a organização vizinha", async () => {
    const resposta = await pedir("?status=open&limit=1");
    const { data } = await resposta.json();

    expect(resposta.status).toBe(200);
    expect(data.items.map((i: Linha) => i.id)).toEqual(["h1"]);
    expect(data.open_count).toBe(4);
    expect(data.groups).toEqual([
      { kind: "job_dead", label: "Uma tarefa do assistente falhou e parou de tentar", total: 1, severity: "critical", oldest_at: "2026-12-04T10:00:00Z", newest_at: "2026-12-04T10:00:00Z" },
      { kind: "handoff", label: "Paciente pediu para falar com uma pessoa", total: 3, severity: "warn", oldest_at: "2026-12-01T10:00:00Z", newest_at: "2026-12-06T10:00:00Z" },
    ]);
  });

  it("com `kind`, a lista traz só os abertos daquele assunto, da organização de quem pede", async () => {
    const { data } = await (await pedir("?status=open&kind=handoff&limit=10")).json();

    expect(data.items.map((i: Linha) => i.id)).toEqual(["h1", "h2", "h3"]);
    // A lista de um assunto não refaz a conta da tela: os assuntos e o recorte
    // "para você" vêm só na leitura sem `kind`, que é a do sino.
    expect(data.groups).toBeNull();
    expect(data.my_open_count).toBeNull();
    expect(tabelasDaSessao).not.toContain("agent_inbox_items");
    // Nem a conta da organização: cada assunto aberto relê a sua lista a cada
    // 30 s, e a tela não usa esse número — `null` diz que ele não foi contado.
    expect(data.open_count).toBeNull();
    expect(leiturasDoAdmin, "a lista de um assunto é UMA ida ao banco").toHaveLength(1);
  });

  it("`kind` que não tem cara de tipo é recusado antes de o banco ser tocado", async () => {
    const resposta = await pedir("?kind=handoff%3Bdrop");

    expect(resposta.status).toBe(422);
    expect((await resposta.json()).error.code).toBe("validation_failed");
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("fora da aba de abertos não há assunto a mostrar", async () => {
    const { data } = await (await pedir("?status=resolved")).json();

    expect(data.items.map((i: Linha) => i.id)).toEqual(["h4"]);
    expect(data.groups).toBeNull();
    // A aba "Abertos" segue com o número dela mesmo vista da aba ao lado.
    expect(data.open_count).toBe(4);
  });
});
