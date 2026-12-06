import { beforeEach, describe, expect, it, vi } from "vitest";

const emit = vi.hoisted(() => vi.fn(async (_s: unknown, _i: Record<string, unknown>) => ({ ok: true })));
vi.mock("@/lib/leads/activity-emitter", () => ({ emitLeadActivity: emit }));

import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";

const tarefa = {
  id: "t1",
  title: "Pedido de receita",
  due_date: "2026-12-06T12:00:00Z",
  priority: "high" as const,
  lead_id: "l1",
  contact_id: "c1",
};

beforeEach(() => emit.mockClear());

describe("registraAtividadeDaTarefa — quem fez", () => {
  it("pessoa: o ator é o usuário", async () => {
    await registraAtividadeDaTarefa({} as never, { organizationId: "o1", tarefa, tipo: "task_created", actorUserId: "u1" });
    expect(emit.mock.calls[0]![1]).toMatchObject({ actor: { type: "user", id: "u1" } });
  });

  it("sistema (avisos ao responsável): sem usuário, o ator é o próprio produto", async () => {
    await registraAtividadeDaTarefa({} as never, { organizationId: "o1", tarefa, tipo: "task_created", actorUserId: null });
    expect(emit.mock.calls[0]![1]).toMatchObject({ actor: { type: "webhook_source", id: "sistema" } });
  });
});
