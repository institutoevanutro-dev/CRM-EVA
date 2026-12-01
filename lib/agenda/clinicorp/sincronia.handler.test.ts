import { beforeEach, describe, expect, it, vi } from "vitest";

import { supabaseEmMemoria } from "@/tests/helpers/supabase-em-memoria";

/**
 * O consumidor de `agenda.clinicorp_sincronizar` contra um banco em memória e uma
 * Clinicorp falsa (paciente fictício). Mede a decisão (criar, remarcar, desmarcar,
 * não fazer nada), que falha nunca desfaz o CRM e abre aviso, a corrida entre
 * duas drenagens — e que nome, telefone e e-mail do paciente só aparecem no
 * corpo do pedido à Clinicorp: nunca em log, auditoria, aviso nem no `detail`
 * que o dreno grava em `event_log.last_error`.
 */
const auditados: unknown[] = [];
const logados: unknown[] = [];
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async (e: unknown) => void auditados.push(e)) }));
vi.mock("@/lib/logger", () => {
  const registrar = (...args: unknown[]) => void logados.push(args);
  return { logger: { info: registrar, warn: registrar, error: registrar, debug: registrar } };
});
vi.mock("@/lib/webhooks/secrets", () => ({ decryptWebhookSecret: vi.fn(async () => "token-ficticio") }));
let db: ReturnType<typeof montar>;
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => db.cliente }));

const { clinicorpSincroniaHandler, TITULO_DESMARCAR, TITULO_LANCAR } = await import("./sincronia.handler");

const ORG = "aaaaaaaa-0000-4000-8000-000000000001";
const OUTRA = "bbbbbbbb-0000-4000-8000-000000000002";
const DRA = "cccccccc-0000-4000-8000-000000000003";
const AG = "dddddddd-0000-4000-8000-000000000004";
const CONTATO = "eeeeeeee-0000-4000-8000-000000000005";
const TIPO = "ffffffff-0000-4000-8000-000000000006";
const UNIDADE = "99999999-0000-4000-8000-000000000007";
const LIGADA_EM = "2030-01-01T00:00:00.000Z";

const NOME = "Carla Teste";
const TELEFONE = "+5527999990000";
const EMAIL = "carla@exemplo.test";
const RASTROS_DO_PACIENTE = ["Carla", "99999", "carla@", "5527999990000"];

const agendamento = (over: Record<string, unknown> = {}) => ({
  id: AG,
  organization_id: ORG,
  status: "confirmed",
  excluded_at: null,
  starts_at: "2030-12-05T13:00:00.000Z",
  ends_at: "2030-12-05T14:30:00.000Z",
  owner_user_id: DRA,
  unit_id: UNIDADE,
  event_type_id: TIPO,
  contact_id: CONTATO,
  created_at: "2030-11-30T12:00:00.000Z",
  source: "mcp",
  clinicorp_appointment_id: null,
  clinicorp_starts_at: null,
  clinicorp_ends_at: null,
  ...over,
});

function montar(ag: Record<string, unknown> = agendamento(), integracao: Record<string, unknown> = {}) {
  return supabaseEmMemoria({
    calendar_appointments: [ag],
    calendar_clinicorp_integrations: [
      { organization_id: ORG, api_user: "usuario-ficticio", api_token_encrypted: "\\x01", subscriber_id: null, push_enabled_at: LIGADA_EM, ...integracao },
    ],
    organizations: [{ id: ORG, timezone: "America/Sao_Paulo" }],
    calendar_clinicorp_professionals: [
      { organization_id: ORG, professional_id: "9001", user_id: DRA },
      // Outra organização com a mesma pessoa: não pode contar.
      { organization_id: OUTRA, professional_id: "9002", user_id: DRA },
    ],
    calendar_units: [
      { id: UNIDADE, organization_id: ORG, clinicorp_business_id: "7001", active: true },
      { id: "88888888-0000-4000-8000-000000000008", organization_id: ORG, clinicorp_business_id: "7002", active: true },
    ],
    calendar_event_types: [{ id: TIPO, organization_id: ORG, name: "Avaliação", clinicorp_category_id: "3001" }],
    contacts: [{ id: CONTATO, organization_id: ORG, name: NOME, phone_number: TELEFONE, email: EMAIL, is_anonymized: false }],
    calendar_clinicorp_events: [],
    agent_inbox_items: [],
  });
}

type Pedido = { caminho: string; corpo: string | null; url: string };
let pedidos: Pedido[];
let responder: (p: Pedido) => Response;
const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status });
const padrao = (p: Pedido) =>
  p.caminho === "patient/get"
    ? resposta({}, 400)
    : p.caminho === "appointment/create_appointment_by_api"
      ? resposta([{ Status: "CREATED", id: 555001 }])
      : resposta([{ Id: 1, PatientName: NOME }]);

beforeEach(() => {
  auditados.length = 0;
  logados.length = 0;
  pedidos = [];
  responder = padrao;
  vi.stubGlobal("fetch", (async (entrada: URL | string, init?: RequestInit) => {
    const url = new URL(String(entrada));
    const p = { caminho: url.pathname.split("/").slice(-2).join("/"), corpo: (init?.body as string) ?? null, url: url.toString() };
    pedidos.push(p);
    return responder(p);
  }) as typeof fetch);
});

const evento = (attempts = 0) => ({
  id: "evt-1",
  organization_id: ORG,
  event_type: "agenda.clinicorp_sincronizar",
  entity_kind: "calendar_appointment",
  entity_id: AG,
  payload: {},
  metadata: {},
  consumed_by: [],
  attempts,
});
const rodar = (attempts = 0) => clinicorpSincroniaHandler.handle(evento(attempts));
const linha = () => db.tabelas.calendar_appointments![0]!;
const avisos = () => db.tabelas.agent_inbox_items!;

/** Tudo o que sai do consumidor e não é o pedido à Clinicorp. */
function semPaciente(detail: string | undefined) {
  const fora = JSON.stringify({ auditados, logados, avisos: avisos(), detail });
  for (const rastro of RASTROS_DO_PACIENTE) expect(fora).not.toContain(rastro);
}

describe("criar", () => {
  it("cria na Clinicorp com profissional, clínica da unidade, categoria e o paciente no corpo; guarda o espelho", async () => {
    db = montar();
    const r = await rodar();
    expect(r).toMatchObject({ status: "ok", detail: "criada" });
    const criar = pedidos.find((p) => p.caminho === "appointment/create_appointment_by_api")!;
    expect(JSON.parse(criar.corpo!)).toMatchObject({
      Dentist_PersonId: 9001,
      Clinic_BusinessId: 7001,
      CategoryId: 3001,
      Procedures: "Avaliação",
      fromTime: "10:00",
      toTime: "11:30",
      PatientName: NOME,
      MobilePhone: "(27) 99999-0000",
      Email: EMAIL,
    });
    expect(linha()).toMatchObject({
      clinicorp_appointment_id: "555001",
      clinicorp_starts_at: "2030-12-05T13:00:00.000Z",
      clinicorp_ends_at: "2030-12-05T14:30:00.000Z",
    });
    expect(auditados).toEqual([expect.objectContaining({ action: "agenda.clinicorp_marcacao", metadata: { resultado: "criada" } })]);
    // O teste não é vazio: o nome FOI à Clinicorp, e só para lá.
    expect(criar.corpo).toContain(NOME);
    semPaciente(r.detail);
  });

  it("em dia, não pede nada", async () => {
    db = montar(agendamento({ clinicorp_appointment_id: "555001", clinicorp_starts_at: "2030-12-05T13:00:00+00:00", clinicorp_ends_at: "2030-12-05T14:30:00.000Z" }));
    expect(await rodar()).toMatchObject({ status: "skipped", detail: "em_dia" });
    expect(pedidos).toHaveLength(0);
  });

  it.each([
    ["desligada", agendamento(), { push_enabled_at: null }],
    ["desligada", agendamento(), { api_user: null, api_token_encrypted: null }],
    ["fora_da_marcacao", agendamento({ created_at: "2029-12-31T23:59:00.000Z" }), {}],
    ["fora_da_marcacao", agendamento({ source: "google_sync" }), {}],
    ["nada_a_desfazer", agendamento({ status: "cancelled" }), {}],
    ["nada_a_desfazer", agendamento({ status: "completed", clinicorp_appointment_id: "555001" }), {}],
  ])("%s: não fala com a Clinicorp", async (detail, ag, integracao) => {
    db = montar(ag, integracao);
    expect(await rodar()).toMatchObject({ status: "skipped", detail });
    expect(pedidos).toHaveLength(0);
  });

  it("acha o paciente pelo telefone e manda só o id dele", async () => {
    db = montar();
    responder = (p) => (p.caminho === "patient/get" ? resposta({ PatientId: 333, Name: "Carla Souza", Status: "ACTIVE" }) : padrao(p));
    await rodar();
    const corpo = JSON.parse(pedidos.find((p) => p.caminho === "appointment/create_appointment_by_api")!.corpo!);
    expect(corpo.Patient_PersonId).toBe(333);
    expect(corpo).not.toHaveProperty("PatientName");
  });

  it("sem unidade, cai na única clínica ligada; com duas ligadas e nenhuma da unidade, avisa", async () => {
    db = montar(agendamento({ unit_id: null }));
    db.tabelas.calendar_units!.pop();
    await rodar();
    expect(JSON.parse(pedidos.find((p) => p.caminho === "appointment/create_appointment_by_api")!.corpo!).Clinic_BusinessId).toBe(7001);

    pedidos = [];
    db = montar(agendamento({ unit_id: null }));
    expect(await rodar()).toMatchObject({ status: "skipped", detail: "falhou:sem_clinica" });
    expect(avisos()).toEqual([expect.objectContaining({ title: TITULO_LANCAR, ref_kind: "appointment", ref_id: AG })]);
  });

  it("nenhuma unidade ligada: usa a clínica, se a Clinicorp só tem uma", async () => {
    db = montar(agendamento({ unit_id: null }));
    db.tabelas.calendar_units = [];
    responder = (p) => (p.caminho === "business/list" ? resposta([{ id: 7009, Name: "Única" }]) : padrao(p));
    await rodar();
    expect(JSON.parse(pedidos.find((p) => p.caminho === "appointment/create_appointment_by_api")!.corpo!).Clinic_BusinessId).toBe(7009);
  });
});

describe("remarcar e desmarcar", () => {
  it("remarcado: cria no horário novo, troca o espelho e desmarca o antigo", async () => {
    db = montar(agendamento({ clinicorp_appointment_id: "555000", clinicorp_starts_at: "2030-12-04T13:00:00.000Z", clinicorp_ends_at: "2030-12-04T14:30:00.000Z" }));
    expect(await rodar()).toMatchObject({ status: "ok", detail: "remarcada" });
    expect(pedidos.map((p) => p.caminho)).toEqual(["patient/get", "appointment/create_appointment_by_api", "appointment/cancel_appointment"]);
    expect(JSON.parse(pedidos[2]!.corpo!)).toEqual({ subscriber_id: "usuario-ficticio", id: "555000" });
    expect(linha().clinicorp_appointment_id).toBe("555001");
  });

  it("remarcado e o antigo não sai: o novo fica e o aviso pede para desmarcar o antigo à mão", async () => {
    db = montar(agendamento({ clinicorp_appointment_id: "555000", clinicorp_starts_at: "2030-12-04T13:00:00.000Z", clinicorp_ends_at: "2030-12-04T14:30:00.000Z" }));
    responder = (p) => (p.caminho === "appointment/cancel_appointment" ? resposta({}, 400) : padrao(p));
    const r = await rodar();
    expect(r).toMatchObject({ status: "ok", detail: "remarcada_antigo_ficou" });
    expect(linha().clinicorp_appointment_id).toBe("555001");
    expect(avisos()).toEqual([expect.objectContaining({ title: TITULO_DESMARCAR, ref_id: AG })]);
    expect(avisos()[0]!.body).toContain("04/12 às 10:00");
    semPaciente(r.detail);
  });

  it.each([
    ["desmarcado", { status: "cancelled" }],
    ["excluído", { status: "cancelled", excluded_at: "2030-12-01T00:00:00.000Z" }],
  ])("%s no CRM: desmarca lá e limpa o espelho", async (_nome, over) => {
    db = montar(agendamento({ ...over, clinicorp_appointment_id: "555001", clinicorp_starts_at: "2030-12-05T13:00:00.000Z" }));
    expect(await rodar()).toMatchObject({ status: "ok", detail: "desmarcada" });
    expect(pedidos.map((p) => p.caminho)).toEqual(["appointment/cancel_appointment"]);
    expect(linha().clinicorp_appointment_id).toBeNull();
  });

  it("a Clinicorp recusa desmarcar o que ela mesma já desmarcou: não é falha", async () => {
    db = montar(agendamento({ status: "cancelled", clinicorp_appointment_id: "555001", clinicorp_starts_at: "2030-12-05T13:00:00.000Z" }));
    db.tabelas.calendar_clinicorp_events!.push({ organization_id: ORG, external_id: "555001", status: "cancelled" });
    responder = () => resposta({}, 400);
    expect(await rodar()).toMatchObject({ status: "ok", detail: "desmarcada" });
    expect(avisos()).toHaveLength(0);
  });
});

describe("falha nunca desfaz o CRM", () => {
  it("recusa: aviso na Central com o botão do compromisso, sem dado do paciente; o agendamento fica", async () => {
    db = montar();
    responder = (p) => (p.caminho === "appointment/create_appointment_by_api" ? resposta({ erro: `paciente ${NOME}` }, 400) : padrao(p));
    const r = await rodar();
    expect(r).toMatchObject({ status: "skipped", detail: "falhou:recusada" });
    expect(linha()).toMatchObject({ status: "confirmed", clinicorp_appointment_id: null });
    expect(avisos()).toEqual([
      expect.objectContaining({ kind: "other", severity: "warn", title: TITULO_LANCAR, ref_kind: "appointment", ref_id: AG }),
    ]);
    expect(avisos()[0]!.body).toContain("05/12 às 10:00");
    expect(auditados).toEqual([expect.objectContaining({ metadata: { resultado: "falhou", pedido: "lancar", motivo: "recusada" } })]);
    semPaciente(r.detail);

    // A segunda falha do mesmo agendamento não duplica o aviso aberto.
    avisos()[0]!.status = "open";
    await rodar();
    expect(avisos()).toHaveLength(1);
  });

  it("fora do ar: tenta de novo pelo dreno, e na última tentativa avisa", async () => {
    db = montar();
    responder = (p) => (p.caminho === "appointment/create_appointment_by_api" ? resposta({}, 503) : padrao(p));
    expect(await rodar(0)).toMatchObject({ status: "error", detail: "clinicorp_indisponivel" });
    expect(avisos()).toHaveLength(0);
    const r = await rodar(2);
    expect(r).toMatchObject({ status: "skipped", detail: "falhou:indisponivel" });
    expect(avisos()).toHaveLength(1);
    semPaciente(r.detail);
  });

  it("quem atende sem profissional ligado: avisa sem falar com a Clinicorp", async () => {
    db = montar(agendamento({ owner_user_id: "12345678-0000-4000-8000-000000000000" }));
    expect(await rodar()).toMatchObject({ detail: "falhou:sem_profissional" });
    expect(pedidos).toHaveLength(0);
  });

  it("sucesso depois de falhar resolve o aviso de lançar", async () => {
    db = montar();
    db.tabelas.agent_inbox_items!.push({ organization_id: ORG, kind: "other", ref_kind: "appointment", ref_id: AG, title: TITULO_LANCAR, status: "open" });
    await rodar();
    expect(avisos()[0]).toMatchObject({ status: "resolved" });
  });
});

describe("duas drenagens ao mesmo tempo", () => {
  it("quem perde o compare-and-set desmarca o que criou e pede nova rodada", async () => {
    db = montar();
    // Outra drenagem gravou o espelho entre a leitura e a gravação desta.
    responder = (p) => {
      if (p.caminho === "appointment/create_appointment_by_api") linha().clinicorp_appointment_id = "555999";
      return padrao(p);
    };
    expect(await rodar()).toMatchObject({ status: "retry", detail: "outra_sincronia" });
    expect(pedidos.map((p) => p.caminho).slice(-1)).toEqual(["appointment/cancel_appointment"]);
    expect(JSON.parse(pedidos.at(-1)!.corpo!).id).toBe("555001");
    expect(linha().clinicorp_appointment_id).toBe("555999");
  });
});

describe("o banco recusa guardar o espelho", () => {
  it("desmarca o que criou, conta tentativa e, no limite, avisa: nunca cria e desmarca sem fim", async () => {
    db = montar();
    db.recusar.calendar_appointments = { code: "XX000", message: "banco fora" };
    expect(await rodar(0)).toMatchObject({ status: "error", detail: "gravacao" });
    expect(pedidos.map((p) => p.caminho).slice(-1)).toEqual(["appointment/cancel_appointment"]);
    expect(await rodar(2)).toMatchObject({ status: "skipped", detail: "falhou:gravacao" });
    expect(avisos()).toEqual([expect.objectContaining({ title: TITULO_LANCAR })]);
  });

  it("não conseguiu ler o paciente: espera, sem criar consulta sem nome", async () => {
    db = montar();
    const de = db.cliente.from;
    db.cliente.from = vi.fn((tabela: string) => {
      const q = de(tabela);
      if (tabela !== "contacts") return q;
      return { ...q, select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { code: "08006", message: "x" } }) }) }) }) };
    }) as never;
    expect(await rodar()).toMatchObject({ status: "retry", detail: "leitura" });
    expect(pedidos).toHaveLength(0);
  });
});

describe("contato anonimizado", () => {
  it("falha sem aviso: o titular pediu para ser esquecido; a auditoria registra", async () => {
    db = montar();
    db.tabelas.contacts![0]!.is_anonymized = true;
    responder = (p) => (p.caminho === "appointment/create_appointment_by_api" ? resposta({}, 400) : padrao(p));
    expect(await rodar()).toMatchObject({ detail: "falhou:recusada" });
    expect(avisos()).toHaveLength(0);
    expect(auditados).toHaveLength(1);
    // E o pedido à Clinicorp não levou o nome guardado no contato anonimizado.
    expect(pedidos.find((p) => p.caminho === "appointment/create_appointment_by_api")!.corpo).not.toContain(NOME);
  });
});

describe("uma agenda da Clinicorp por unidade (0448)", () => {
  const OUTRA_UNIDADE = "88888888-0000-4000-8000-000000000008";
  const dentista = () => JSON.parse(pedidos.find((p) => p.caminho === "appointment/create_appointment_by_api")!.corpo!).Dentist_PersonId;
  /** A mesma pessoa com duas agendas na Clinicorp, como na clínica real que achou o defeito. */
  const duasAgendas = (daOutra: string | null, daUnidade: string | null) => {
    db.tabelas.calendar_clinicorp_professionals = [
      { organization_id: ORG, professional_id: "9001", user_id: DRA, unit_id: daOutra },
      { organization_id: ORG, professional_id: "9003", user_id: DRA, unit_id: daUnidade },
    ];
  };

  it("vale a agenda da unidade da consulta", async () => {
    db = montar();
    duasAgendas(OUTRA_UNIDADE, UNIDADE);
    expect(await rodar()).toMatchObject({ status: "ok", detail: "criada" });
    expect(dentista()).toBe(9003);
  });

  it("sem agenda dessa unidade, vale a única sem unidade", async () => {
    db = montar();
    duasAgendas(null, OUTRA_UNIDADE);
    await rodar();
    expect(dentista()).toBe(9001);
  });

  it("duas em Qualquer unidade e nenhuma da unidade: aviso com o porquê, sem chute e sem falar com a Clinicorp", async () => {
    db = montar();
    duasAgendas(null, null);
    const r = await rodar();
    expect(r).toMatchObject({ status: "skipped", detail: "falhou:agendas_em_qualquer_unidade" });
    expect(pedidos).toHaveLength(0);
    expect(avisos()).toEqual([expect.objectContaining({ title: TITULO_LANCAR, ref_id: AG })]);
    expect(JSON.stringify(avisos())).toContain("deixe só uma assim e escolha a unidade das outras");
    semPaciente(r.detail);
  });

  it("duas agendas na unidade da consulta: o aviso manda escolher unidades diferentes", async () => {
    db = montar();
    duasAgendas(UNIDADE, UNIDADE);
    expect(await rodar()).toMatchObject({ detail: "falhou:agenda_ambigua" });
    expect(pedidos).toHaveLength(0);
    expect(JSON.stringify(avisos())).toContain("escolha uma unidade diferente para cada uma");
  });

  it("todas com unidade e nenhuma é a da consulta: o aviso manda deixar uma em Qualquer unidade", async () => {
    db = montar(agendamento({ unit_id: null }));
    duasAgendas(OUTRA_UNIDADE, OUTRA_UNIDADE);
    expect(await rodar()).toMatchObject({ detail: "falhou:agenda_fora_da_unidade" });
    expect(pedidos).toHaveLength(0);
    expect(JSON.stringify(avisos())).toContain('deixe uma delas em \\"Qualquer unidade\\"');
  });

  it("sem unidade ativa na organização, o aviso não manda escolher unidade", async () => {
    db = montar();
    duasAgendas(null, null);
    for (const u of db.tabelas.calendar_units!) u.active = false;
    expect(await rodar()).toMatchObject({ detail: "falhou:agenda_ambigua_sem_unidades" });
    expect(pedidos).toHaveLength(0);
    const texto = JSON.stringify(avisos());
    expect(texto).toContain("deixe só uma ligada a essa pessoa, ou ative ou cadastre uma unidade");
    expect(texto).not.toContain("escolha uma unidade");
  });
});
