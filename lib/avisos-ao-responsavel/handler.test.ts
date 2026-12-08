import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://crm.clinica.test" } }));
vi.mock("@/lib/agent-engine/db/request-pool", () => ({ getRequestPool: vi.fn(() => ({ query: vi.fn() })) }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/tarefas/atividade", () => ({ registraAtividadeDaTarefa: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/channels", () => ({ getAdapter: vi.fn() }));
vi.mock("@/lib/avisos-ao-responsavel/motor", () => ({
  processarCasoAberto: vi.fn(async () => "registrado"),
  processarHandoff: vi.fn(async () => "registrado"),
  processarLembrete: vi.fn(async () => "registrado"),
  fecharTarefaDoCaso: vi.fn(async () => 1),
  fecharTarefasDoHandoff: vi.fn(async () => 1),
  fecharTarefasDeHandoffRespondidas: vi.fn(async () => 0),
  esvaziarAvisosPendentes: vi.fn(async () => ({ tentados: 0, enviados: 0 })),
}));

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { audit } from "@/lib/audit";
import { getAdapter } from "@/lib/channels";
import type { EventRow } from "@/lib/event-log/dispatcher";
import { logger } from "@/lib/logger";
import {
  avisosAoResponsavelHandler,
  depsDeProducao,
  enviarPeloCanal,
  registroDeProducao,
  rodadaDeHoraEmHora,
  tratarEvento,
} from "@/lib/avisos-ao-responsavel/handler";
import {
  esvaziarAvisosPendentes,
  fecharTarefaDoCaso,
  fecharTarefasDeHandoffRespondidas,
  fecharTarefasDoHandoff,
  processarCasoAberto,
  processarHandoff,
  processarLembrete,
  type DepsDoAviso,
} from "@/lib/avisos-ao-responsavel/motor";
import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";

const ORG = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const REF = "33333333-3333-4333-8333-333333333333";
const deps = {} as DepsDoAviso;

function linha(event_type: string, payload: Record<string, unknown>): EventRow {
  return {
    id: "ev-1",
    organization_id: ORG,
    event_type,
    entity_kind: "x",
    entity_id: null,
    payload,
    metadata: {},
    consumed_by: [],
    attempts: 0,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("tratarEvento — cada evento vai à sua porta, com a organização da linha", () => {
  it("caso aberto chama o motor com o id do caso", async () => {
    expect(await tratarEvento(deps, linha("ai.case_opened", { case_id: ID }))).toBe("registrado");
    expect(processarCasoAberto).toHaveBeenCalledWith(deps, ORG, ID);
  });

  it("aviso da Central: handoff de contato e lembrete de caso entram; urgência de conversa e outros kinds não", async () => {
    await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "handoff", ref_kind: "contact", ref_id: REF }));
    await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "case_stale", ref_kind: "agent_case", ref_id: REF }));
    expect(
      await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "handoff", ref_kind: "conversation", ref_id: REF })),
    ).toBeNull();
    expect(
      await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "routing_unassigned", ref_kind: "conversation", ref_id: REF })),
    ).toBeNull();
    expect(processarHandoff).toHaveBeenCalledTimes(1);
    expect(processarLembrete).toHaveBeenCalledWith(deps, ORG, ID, REF);
  });

  it("pedido de atendente: o ref do payload não chega ao motor — o contato sai do próprio item", async () => {
    const DE_OUTRO_CONTATO = "44444444-4444-4444-8444-444444444444";
    await tratarEvento(
      deps,
      linha("central.aviso_criado", { item_id: ID, kind: "handoff", ref_kind: "contact", ref_id: DE_OUTRO_CONTATO }),
    );
    expect(vi.mocked(processarHandoff).mock.calls).toEqual([[deps, ORG, ID]]);
  });

  it("caso fechado e conversa devolvida à IA fecham as tarefas", async () => {
    expect(await tratarEvento(deps, linha("ai.case_closed", { case_id: ID, status: "resolved" }))).toBe("tarefas_fechadas:1");
    expect(fecharTarefaDoCaso).toHaveBeenCalledWith(deps, ORG, ID, "resolved");
    expect(await tratarEvento(deps, linha("ai.handoff_resolved", { conversation_id: REF }))).toBe("tarefas_fechadas:1");
    expect(fecharTarefasDoHandoff).toHaveBeenCalledWith(deps, ORG, REF);
  });

  it("id que não é uuid não chega ao banco", async () => {
    expect(await tratarEvento(deps, linha("ai.case_opened", { case_id: "1; drop table x" }))).toBeNull();
    expect(processarCasoAberto).not.toHaveBeenCalled();
  });
});

describe("o handler do event_log", () => {
  it("nulo vira skipped; erro vira error com a mensagem curta", async () => {
    expect(await avisosAoResponsavelHandler.handle(linha("ai.case_opened", {}))).toMatchObject({
      consumer_key: "avisos-ao-responsavel",
      status: "skipped",
    });
    vi.mocked(processarCasoAberto).mockRejectedValueOnce(new Error("x".repeat(500)));
    const r = await avisosAoResponsavelHandler.handle(linha("ai.case_opened", { case_id: ID }));
    expect(r.status).toBe("error");
    expect(r.detail!.length).toBeLessThanOrEqual(200);
  });
});

describe("a rodada de hora em hora — cada parte com o próprio try/catch", () => {
  it("fechar tarefas que lança não impede esvaziar os avisos pendentes; o log leva só o código", async () => {
    const erro = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.mocked(fecharTarefasDeHandoffRespondidas).mockRejectedValueOnce(
      Object.assign(new Error("texto do banco com 5527990001234"), { code: "57P01" }),
    );
    vi.mocked(esvaziarAvisosPendentes).mockResolvedValueOnce({ tentados: 3, enviados: 2 });

    expect(await rodadaDeHoraEmHora(deps)).toEqual({ tentados: 3, enviados: 2, tarefas_fechadas: null });
    expect(esvaziarAvisosPendentes).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(erro.mock.calls)).not.toContain("5527990001234");
    expect(erro.mock.calls[0]![1]).toMatchObject({ error: "57P01" });
    erro.mockRestore();
  });

  it("esvaziar que lança devolve nulo só na parte dele", async () => {
    const erro = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.mocked(fecharTarefasDeHandoffRespondidas).mockResolvedValueOnce(4);
    vi.mocked(esvaziarAvisosPendentes).mockRejectedValueOnce(new Error("x"));
    expect(await rodadaDeHoraEmHora(deps)).toEqual({ tentados: null, enviados: null, tarefas_fechadas: 4 });
    erro.mockRestore();
  });
});

describe("enviarPeloCanal — fala com o canal só pela costura de lib/channels", () => {
  const canal = { provider: "x" as never, sessionRef: "sessao-1" };
  function adaptador(o: { configurado?: boolean; destino?: string | null; envio?: () => Promise<unknown> } = {}) {
    const send = vi.fn(o.envio ?? (async () => ({ externalId: "e1" })));
    const resolveRecipient = vi.fn(() => (o.destino === undefined ? "destino-1" : o.destino));
    vi.mocked(getAdapter).mockReturnValue({
      isConfigured: () => o.configurado ?? true,
      resolveRecipient,
      send,
      codes: { notConfigured: "nao_configurado", sendFailed: "envio_falhou", unknownError: "desconhecido" },
    } as never);
    return { send, resolveRecipient };
  }

  it("envia texto para o número em E.164 pela sessão da clínica", async () => {
    const { send, resolveRecipient } = adaptador();
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: true });
    expect(resolveRecipient).toHaveBeenCalledWith({
      isGroup: false,
      groupChatId: null,
      phoneNumber: "+5527990001201",
      waIdentity: null,
    });
    expect(send).toHaveBeenCalledWith({ organizationId: ORG, sessionRef: "sessao-1", to: "destino-1", kind: "text", body: "oi" });
  });

  it("canal não configurado tenta de novo; destino que não resolve, não", async () => {
    adaptador({ configurado: false });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: false, erro: "nao_configurado", definitivo: false });
    adaptador({ destino: null });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: false, erro: "envio_falhou", definitivo: true });
  });

  it("envio que lança é INCERTO (pode ter saído): não se repete, e o log não leva a mensagem do provedor", async () => {
    const { logger } = await import("@/lib/logger");
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined as never);
    adaptador({ envio: async () => Promise.reject(new Error("timeout ao enviar para 5527990001201")) });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({
      ok: false,
      erro: "envio_incerto",
      definitivo: true,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("5527990001201");
    warn.mockRestore();
  });

  it("número da pessoa sem conta no WhatsApp é não-entrega certa (lançado antes do envio), não incerta", async () => {
    const { logger } = await import("@/lib/logger");
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined as never);
    adaptador({ envio: async () => Promise.reject(new Error("numero_sem_whatsapp")) });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({
      ok: false,
      erro: "numero_sem_whatsapp",
      definitivo: true,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("5527990001201");
    warn.mockRestore();
  });
});

describe("a trava do número em produção", () => {
  function poolFalso(commit: () => Promise<unknown>) {
    const release = vi.fn();
    const query = vi.fn(async (sql: string) => (sql === "commit" ? commit() : { rows: [] }));
    vi.mocked(getRequestPool).mockReturnValue({ connect: async () => ({ query, release }) } as never);
    return { query, release };
  }

  it("commit que falha depois da ação não vira exceção: o envio pode ter saído e o aviso não volta à fila", async () => {
    const { release } = poolFalso(async () => Promise.reject(new Error("conexão caiu")));
    const r = await depsDeProducao().ritmo.comTrava(ORG, ID, async () => "enviado");
    expect(r).toBe("enviado");
    expect(release).toHaveBeenCalledTimes(1);
    expect(release.mock.calls[0]![0]).toBeInstanceOf(Error);
  });

  it("ação que lança desfaz a transação e propaga", async () => {
    const { query, release } = poolFalso(async () => ({ rows: [] }));
    await expect(
      depsDeProducao().ritmo.comTrava(ORG, ID, async () => Promise.reject(new Error("antes do envio"))),
    ).rejects.toThrow("antes do envio");
    expect(query).toHaveBeenCalledWith("rollback");
    expect(release).toHaveBeenCalledTimes(1);
    // Descartada, não devolvida ao pool (#2506): a conexão pode estar com a transação aberta.
    expect(release.mock.calls[0]![0]).toBeInstanceOf(Error);
  });
});

describe("registroDeProducao — a tarefa do sistema audita sem ator", () => {
  const tarefa = { id: ID, title: "Pedido", due_date: "2026-12-06T12:00:00Z", priority: "high", lead_id: REF, contact_id: null } as never;

  it("tarefa criada: crm_task.created sem ator e a linha do tempo como sistema", async () => {
    await registroDeProducao().tarefaCriada(ORG, tarefa);
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "crm_task.created", organizationId: ORG, resourceType: "crm_tasks", resourceId: ID }),
    );
    expect(vi.mocked(audit).mock.calls[0]![0]).not.toHaveProperty("actorUserId");
    expect(registraAtividadeDaTarefa).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ tipo: "task_created", actorUserId: null }),
    );
  });

  it("aviso entregue: a auditoria diz por qual número da clínica saiu", async () => {
    await registroDeProducao().avisoEntregue(ORG, {
      id: ID,
      origem: "caso",
      responsavel_user_id: null,
      channel_session_id: REF,
    });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "ai.aviso_ao_responsavel_entregue",
        resourceId: ID,
        metadata: { origem: "caso", responsavel_user_id: null, channel_session_id: REF },
      }),
    );
  });

  it("tarefa cancelada audita, mas não vira 'tarefa concluída' na linha do tempo", async () => {
    await registroDeProducao().tarefaFechada(ORG, tarefa, "cancelled");
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "crm_task.updated" }));
    expect(registraAtividadeDaTarefa).not.toHaveBeenCalled();
  });
});
