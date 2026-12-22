/**
 * «SEGUIR NO HORÁRIO MESMO SE O LEAD RESPONDER» (`trigger_config.ignore_reply`).
 *
 * Até aqui a resposta do contato tinha dois destinos, e nenhum servia a um
 * lembrete de pagamento: com `cancel_on_reply` a sequência morria na primeira
 * mensagem ("ok, vou pagar", o nome completo); sem ele, a resposta cortava a
 * espera e o lembrete saía na hora, colado na resposta. Medido numa clínica:
 * 11 lembretes de comprovante em duas semanas, 6 cancelados pela própria
 * resposta em 1 a 3 minutos.
 *
 * A terceira política: a resposta não encerra nem adianta a espera por tempo.
 * Quem encerra é o fato do negócio: no gatilho de etapa, o negócio sair da
 * etapa (o mesmo bloqueio `fora_da_etapa_do_gatilho` que a organização liga
 * para todos, aqui ligado pelo próprio fluxo).
 */
import { describe, expect, it } from "vitest";

import type { EventRow } from "@/lib/event-log/dispatcher";
import { triggerConfigSchema } from "./api-schemas";
import { CONFIG_SEM_BLOQUEIOS_OPCIONAIS, decidirEnvio, type FatosDoEnvio } from "./bloqueios-obrigatorios";
import type { EnrollmentPatch } from "./engine";
import { applyReactivityEvent, type LiveEnrollmentRef, type ReactivityAdminClient } from "./reactivity";

const ORG = "11111111-1111-4111-8111-111111111111";
const CONTATO = "22222222-2222-4222-8222-222222222222";
const ETAPA_DO_GATILHO = "a0000000-0000-4000-8000-000000000005";
const OUTRA_ETAPA = "a0000000-0000-4000-8000-000000000006";
const AGORA = "2026-12-22T12:00:00.000Z";

const SEGUE_NO_HORARIO = { kind: "stage_change", params: { stage_id: ETAPA_DO_GATILHO }, ignore_reply: true };
const ADIANTA = { kind: "stage_change", params: { stage_id: ETAPA_DO_GATILHO } };

function montarDb(inscricoes: LiveEnrollmentRef[]) {
  const eventos: string[] = [];
  const patches: EnrollmentPatch[] = [];
  const db: ReactivityAdminClient = {
    loadConversationContactId: async () => CONTATO,
    loadContactBlocked: async () => false,
    loadLiveEnrollmentsForContact: async (_o, _c, statuses) =>
      inscricoes.filter((e) => (statuses ?? ["active", "waiting_reply", "paused_handoff"]).includes(e.status)),
    insertEnrollmentEvent: async (e) => {
      eventos.push(e.event_type);
      return { inserted: true };
    },
    updateEnrollment: async (_id, _org, patch) => {
      patches.push(patch);
    },
    agoraNoBanco: async () => AGORA,
  };
  return { db, eventos, patches };
}

function inscricao(over: Partial<LiveEnrollmentRef>): LiveEnrollmentRef {
  return {
    id: "enr-1",
    status: "active",
    current_node_id: "w1",
    steps_taken: 1,
    pointer_id: "ptr-1",
    handoff_policy: "pause",
    trigger_config: null,
    ...over,
  };
}

const inbound: EventRow = {
  id: "33333333-3333-4333-8333-333333333333",
  organization_id: ORG,
  event_type: "message.received",
  entity_kind: "message",
  entity_id: null,
  payload: { contact_id: CONTATO, direction: "inbound" },
  metadata: {},
  consumed_by: [],
  attempts: 0,
};

const relogio = () => new Date(AGORA);

describe("reatividade — a resposta não muda a espera por tempo", () => {
  it("controle: sem a opção, a resposta acorda a espera (corta o timer)", async () => {
    const { db, eventos, patches } = montarDb([inscricao({ trigger_config: ADIANTA })]);
    const s = await applyReactivityEvent(db, relogio, inbound);
    expect(s.reacted).toBe(1);
    expect(eventos).toEqual(["inbound_woke"]);
    expect(patches[0]?.next_eval_at).toBe(AGORA);
  });

  it("com a opção, a espera segue no horário: nem cancela nem acorda", async () => {
    const { db, eventos, patches } = montarDb([inscricao({ trigger_config: SEGUE_NO_HORARIO })]);
    const s = await applyReactivityEvent(db, relogio, inbound);
    expect(s).toEqual({ matched: true, reacted: 0 });
    expect(eventos).toEqual([]);
    expect(patches).toEqual([]);
  });

  it("nó que espera a resposta (`waiting_reply`) continua lendo a resposta", async () => {
    const { db, eventos } = montarDb([inscricao({ status: "waiting_reply", trigger_config: SEGUE_NO_HORARIO })]);
    const s = await applyReactivityEvent(db, relogio, inbound);
    expect(s.reacted).toBe(1);
    expect(eventos).toEqual(["inbound_woke"]);
  });

  it("com as duas gravadas (API), cancelar vence", async () => {
    const { db, patches } = montarDb([inscricao({ trigger_config: { ...SEGUE_NO_HORARIO, cancel_on_reply: true } })]);
    await applyReactivityEvent(db, relogio, inbound);
    expect(patches[0]?.status).toBe("cancelled");
  });

  it("o opt-out continua cancelando tudo", async () => {
    const { db, patches } = montarDb([inscricao({ trigger_config: SEGUE_NO_HORARIO })]);
    db.loadContactBlocked = async () => true;
    await applyReactivityEvent(db, relogio, inbound);
    expect(patches[0]?.outcome).toBe("opted_out");
  });
});

function fatos(p: Partial<FatosDoEnvio>): FatosDoEnvio {
  return {
    enrollment: { id: "e1", status: "active", started_at: "2026-12-22T10:00:00.000Z", pointer_id: "p1" },
    trigger_config: SEGUE_NO_HORARIO,
    contato: { is_blocked: false, force_human: false, is_anonymized: false },
    handoff_policy: "pause",
    conversa: { bot_silenciado: false, atribuida_a_pessoa: false, humano_respondeu: false },
    liberacao: {
      ai_gate: null,
      ai_gate_mode: null,
      ai_test_phone_numbers: null,
      telefone: "+5585987654321",
      ai_autorizado_em: null,
      ttl_ms: 21 * 24 * 60 * 60 * 1000,
    },
    negocios_abertos: [{ stage_id: ETAPA_DO_GATILHO, stage_blocks_followups: false }],
    ultima_recebida_em: "2026-12-22T11:00:00.000Z",
    ultimo_envio_da_inscricao_em: null,
    consultas_confirmadas_futuras: 0,
    outras_inscricoes_vivas: [],
    reserva: null,
    fim_da_janela_automatica: null,
    ...p,
  };
}

describe("antes do envio — quem encerra é sair da etapa", () => {
  it("ainda na etapa, envia mesmo com resposta depois do início", () => {
    expect(decidirEnvio(fatos({}), CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date(AGORA))).toEqual({ envia: true });
  });

  it("fora da etapa, encerra mesmo com a opção da organização desligada", () => {
    const f = fatos({ negocios_abertos: [{ stage_id: OUTRA_ETAPA, stage_blocks_followups: false }] });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date(AGORA))).toEqual({
      envia: false,
      motivo: "fora_da_etapa_do_gatilho",
      invalida: true,
    });
  });

  it("controle: sem a opção, fora da etapa ainda envia (como sempre foi)", () => {
    const f = fatos({ trigger_config: ADIANTA, negocios_abertos: [{ stage_id: OUTRA_ETAPA, stage_blocks_followups: false }] });
    expect(decidirEnvio(f, CONFIG_SEM_BLOQUEIOS_OPCIONAIS, new Date(AGORA))).toEqual({ envia: true });
  });
});

describe("schema", () => {
  it("aceita `ignore_reply` em todo gatilho", () => {
    expect(triggerConfigSchema.safeParse(SEGUE_NO_HORARIO).success).toBe(true);
    expect(triggerConfigSchema.safeParse({ kind: "manual", ignore_reply: true }).success).toBe(true);
  });
});
