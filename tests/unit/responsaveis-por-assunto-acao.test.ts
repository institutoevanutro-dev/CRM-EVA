/**
 * A action de "Quem resolve cada assunto" (spec 2026-12-05).
 *
 * Mede: só quem administra grava; só membro ativo desta organização vira
 * responsável; assunto fora do vocabulário (ou repetido) nem chega ao banco;
 * "Ninguém" apaga a linha; a organização é a da SESSÃO e a mudança fica na trilha.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "22222222-2222-4222-8222-222222222222";
const ERICK = "33333333-3333-4333-8333-333333333333";

interface Op {
  tabela: string;
  op: string;
  arg?: unknown;
  filtros: Array<[string, unknown]>;
}

const h = vi.hoisted(() => ({
  papel: "admin" as string,
  mfa: false,
  membros: [] as string[],
  ops: [] as Op[],
  auditou: vi.fn(async (_: Record<string, unknown>) => undefined),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/audit", () => ({ audit: h.auditou }));
vi.mock("@/lib/impersonate/support", () => ({ supportWriteError: () => null }));
vi.mock("@/lib/auth/server", () => ({
  loadAuthUser: async () => ({
    id: "11111111-1111-4111-8111-111111111111",
    is_platform_admin: false,
    platform_admin_scope: null,
    support: null,
  }),
  resolveActiveOrg: async () => ({ orgId: ORG, role: h.papel }),
  mfaEmDivida: async () => h.mfa,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      const registro: Op = { tabela, op: "select", filtros: [] };
      h.ops.push(registro);
      const q = {
        select: () => q,
        delete: () => ((registro.op = "delete"), q),
        upsert: async (linhas: unknown, opcoes: unknown) => {
          registro.op = "upsert";
          registro.arg = { linhas, opcoes };
          return { error: null };
        },
        eq: (c: string, v: unknown) => (registro.filtros.push([c, v]), q),
        is: (c: string, v: unknown) => (registro.filtros.push([c, v]), q),
        in: (c: string, v: unknown) => (registro.filtros.push([c, v]), q),
        then: (ok: (r: unknown) => unknown) =>
          Promise.resolve(
            tabela === "user_organizations"
              ? { data: h.membros.map((user_id) => ({ user_id })), error: null }
              : { error: null },
          ).then(ok),
      };
      return q;
    },
  }),
}));

import { salvarResponsaveisPorAssunto } from "@/app/actions/settings/salvarResponsaveisPorAssunto";

beforeEach(() => {
  h.papel = "admin";
  h.mfa = false;
  h.membros = [];
  h.ops = [];
  h.auditou.mockClear();
});

describe("salvarResponsaveisPorAssunto", () => {
  it("grava o dono, apaga o 'Ninguém', na organização da sessão, e deixa a trilha", async () => {
    h.membros = [ERICK];
    const r = await salvarResponsaveisPorAssunto([
      { assunto: "clinico", user_id: ERICK },
      { assunto: "padrao", user_id: null },
    ]);

    expect(r).toEqual({ ok: true });
    expect(h.ops[0]).toMatchObject({ tabela: "user_organizations", op: "select" });
    expect(h.ops[0]!.filtros).toContainEqual(["organization_id", ORG]);
    expect(h.ops[0]!.filtros).toContainEqual(["revoked_at", null]);
    expect(h.ops.find((o) => o.op === "delete")).toMatchObject({
      tabela: "responsaveis_por_assunto",
      filtros: [
        ["organization_id", ORG],
        ["assunto", ["padrao"]],
      ],
    });
    expect(h.ops.find((o) => o.op === "upsert")!.arg).toEqual({
      linhas: [{ organization_id: ORG, assunto: "clinico", user_id: ERICK, updated_at: expect.any(String) }],
      opcoes: { onConflict: "organization_id,assunto" },
    });
    expect(h.auditou).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ai.responsaveis_por_assunto_configurados", organizationId: ORG }),
    );
  });

  it("quem não é membro ativo desta organização é recusado e nada é gravado", async () => {
    h.membros = [];
    expect(await salvarResponsaveisPorAssunto([{ assunto: "clinico", user_id: ERICK }])).toEqual({
      ok: false,
      error: "validation_failed",
    });
    expect(h.ops.filter((o) => o.op !== "select")).toEqual([]);
  });

  it("assunto inventado, ou repetido, nem chega ao banco", async () => {
    for (const ruim of [
      [{ assunto: "inventado", user_id: null }],
      [
        { assunto: "clinico", user_id: null },
        { assunto: "clinico", user_id: null },
      ],
    ]) {
      expect(await salvarResponsaveisPorAssunto(ruim)).toEqual({ ok: false, error: "validation_failed" });
    }
    expect(h.ops).toEqual([]);
  });

  it("atendente recebe forbidden_role; dívida de MFA, mfa_required; nada é gravado", async () => {
    h.papel = "agent";
    expect(await salvarResponsaveisPorAssunto([])).toEqual({ ok: false, error: "forbidden_role" });
    h.papel = "admin";
    h.mfa = true;
    expect(await salvarResponsaveisPorAssunto([])).toEqual({ ok: false, error: "mfa_required" });
    expect(h.ops).toEqual([]);
  });
});
