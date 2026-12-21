/**
 * Alterar uma unidade grava só o que veio no corpo. No Zod 4 o `.partial()`
 * mantém o `.default()` do fuso, e desativar a unidade a punha em São Paulo.
 */
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const capturado: { patch?: Record<string, unknown> } = {};
const ORG = "11111111-1111-4111-8111-111111111111";
const UNIDADE = "22222222-2222-4222-8222-222222222222";

vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async () => ({ ok: true, org: { orgId: ORG }, user: { id: "u" } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: (patch: Record<string, unknown>) => {
        capturado.patch = patch;
        const api = { eq: () => api, select: () => api, maybeSingle: async () => ({ data: { id: UNIDADE }, error: null }) };
        return api;
      },
    }),
  }),
}));

import { PATCH } from "./route";

describe("PATCH /api/v1/agenda/unidades", () => {
  it("desativar não mexe no fuso", async () => {
    const res = await PATCH(
      new NextRequest("http://x/api/v1/agenda/unidades", {
        method: "PATCH",
        body: JSON.stringify({ id: UNIDADE, active: false }),
      }),
    );
    expect(res.status).toBe(200);
    expect(capturado.patch).toEqual({ active: false });
  });
});
