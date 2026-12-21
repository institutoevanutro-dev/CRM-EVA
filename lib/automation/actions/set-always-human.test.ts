/**
 * `set_always_human` liga a mesma trava do botão da ficha do contato
 * (`ai_opt_out` + `force_human` no MESMO update), só no contato do evento, só
 * na organização do evento, e audita só quando mudou alguma coisa.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const auditado = vi.hoisted(() => [] as Array<Record<string, unknown>>);
vi.mock("@/lib/audit", () => ({
  audit: vi.fn(async (entrada: Record<string, unknown>) => {
    auditado.push(entrada);
  }),
}));

import { getAction } from "@/lib/automation/actions";
import "@/lib/automation/actions/set-always-human";
import { actionSchema } from "@/lib/schemas/webhooks";
import type { ActionCtx } from "@/lib/automation/types";

type Resposta = { data: { id: string } | null; error: { message: string } | null };

function banco(resposta: Resposta) {
  const chamadas: Array<{ tabela: string; patch: unknown; filtros: Array<[string, ...unknown[]]> }> = [];
  const admin = {
    from(tabela: string) {
      const chamada = { tabela, patch: undefined as unknown, filtros: [] as Array<[string, ...unknown[]]> };
      chamadas.push(chamada);
      const q = {
        update(patch: unknown) {
          chamada.patch = patch;
          return q;
        },
        eq(col: string, val: unknown) {
          chamada.filtros.push(["eq", col, val]);
          return q;
        },
        or(expr: string) {
          chamada.filtros.push(["or", expr]);
          return q;
        },
        select() {
          return q;
        },
        async maybeSingle() {
          return resposta;
        },
      };
      return q;
    },
  };
  return { admin, chamadas };
}

function ctx(admin: unknown, context: Record<string, unknown>): ActionCtx {
  return {
    admin: admin as ActionCtx["admin"],
    organizationId: "org-1",
    ruleId: "regra-1",
    ruleName: "Mentoria",
    event: {} as ActionCtx["event"],
    context,
    requestId: "req-1",
  };
}

const acao = () => {
  const a = getAction("set_always_human");
  if (!a) throw new Error("ação não registrada");
  return a;
};

describe("set_always_human", () => {
  beforeEach(() => {
    auditado.length = 0;
  });

  it("liga ai_opt_out e force_human no contato do evento, filtrando a organização", async () => {
    const { admin, chamadas } = banco({ data: { id: "contato-1" }, error: null });
    const r = await acao().execute(ctx(admin, { contact: { id: "contato-1" } }), {});

    expect(r).toEqual({ type: "set_always_human", status: "success", detail: { contact_id: "contato-1" } });
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.tabela).toBe("contacts");
    expect(chamadas[0]!.patch).toEqual({ ai_opt_out: true, force_human: true });
    expect(chamadas[0]!.filtros).toEqual(
      expect.arrayContaining([
        ["eq", "organization_id", "org-1"],
        ["eq", "id", "contato-1"],
        ["eq", "is_anonymized", false],
        ["or", "ai_opt_out.eq.false,force_human.eq.false"],
      ]),
    );
    expect(auditado).toHaveLength(1);
    expect(auditado[0]).toMatchObject({
      action: "contact.always_human_set",
      organizationId: "org-1",
      resourceType: "contact",
      resourceId: "contato-1",
      metadata: { origem: "automacao", rule_id: "regra-1" },
    });
  });

  it("prefere o contato do lead ao do contexto", async () => {
    const { admin, chamadas } = banco({ data: { id: "do-lead" }, error: null });
    await acao().execute(ctx(admin, { lead: { contact_id: "do-lead" }, contact: { id: "outro" } }), {});
    expect(chamadas[0]!.filtros).toContainEqual(["eq", "id", "do-lead"]);
  });

  it("sem contato no evento, pula sem tocar no banco", async () => {
    const { admin, chamadas } = banco({ data: null, error: null });
    const r = await acao().execute(ctx(admin, {}), {});
    expect(r).toMatchObject({ status: "skipped", detail: { reason: "no_contact" } });
    expect(chamadas).toHaveLength(0);
    expect(auditado).toHaveLength(0);
  });

  it("já marcado: é sucesso (o motor conta pulo como falha), sem gravar auditoria", async () => {
    const { admin } = banco({ data: null, error: null });
    const r = await acao().execute(ctx(admin, { contact: { id: "contato-1" } }), {});
    expect(r).toEqual({
      type: "set_always_human",
      status: "success",
      detail: { contact_id: "contato-1", ja_estava: true },
    });
    expect(auditado).toHaveLength(0);
  });

  it("erro do banco vira falha da ação", async () => {
    const { admin } = banco({ data: null, error: { message: "indisponível" } });
    const r = await acao().execute(ctx(admin, { contact: { id: "contato-1" } }), {});
    expect(r).toMatchObject({ status: "failed", error: "indisponível" });
    expect(auditado).toHaveLength(0);
  });

  it("a porta da API aceita a ação sem configuração", () => {
    expect(actionSchema.parse({ type: "set_always_human" })).toEqual({ type: "set_always_human", config: {} });
    expect(actionSchema.parse({ type: "set_always_human", config: {} }).type).toBe("set_always_human");
  });
});
