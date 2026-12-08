/**
 * R1 — o envio INLINE de texto fixo do follow-up (`enviarTextoFixoPendente`, o
 * atalho "sem cron e sem agent-worker") BYPASSA `executarTurnoDoAgente`, então
 * precisa do gate de elegibilidade por conta própria. Sem isto, um fluxo de
 * follow-up com nó de texto fixo mandaria mensagem para uma conversa que o gate
 * `allowlist` barra.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as Bloqueios from "@/lib/followup/bloqueios-obrigatorios";

const sendMessageHandler = vi.fn(async (..._a: unknown[]) => ({ id: "msg-1",status:"sent" }));
const completeTurnForEnrollment = vi.fn(async (..._a: unknown[]) => {});

vi.mock("@/app/api/v1/messages/_handler", () => ({ sendMessageHandler: (...a: unknown[]) => sendMessageHandler(...a) }));
vi.mock("@/lib/automation/start-conversation", () => ({
  ensureConversation: async () => "conv-1",
  sessaoProntaParaEnvio: async () => "sess-1",
}));
vi.mock("@/lib/followup/turn-bridge", () => ({
  completeTurnForEnrollment: (...a: unknown[]) => completeTurnForEnrollment(...a),
}));
vi.mock("@/lib/followup/engine", () => ({ createSupabaseAdminClient: () => ({}) }));
vi.mock("@/lib/logger", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

// A decisão de envio é a MESMA do worker (`conferirAntesDoEnvio`); aqui ela é
// controlada, e os textos/desfechos são os reais.
const conferir = vi.fn();
/** A resposta do banco a `porteiroPendente` (primeiro envio de um follow-up de silêncio). */
let porteiroPendente = false;
/** O `next_run_at` do retorno do agente que segura o contato (`retornoQueSeguraOPasso`); `null` = nenhum. */
let retornoQueSegura: string | null = null;
const consultas: Array<{ sql: string; params: unknown[] }> = [];
vi.mock("@/lib/agent-engine/db/request-pool", () => ({
  getRequestPool: () => ({
    query: async (sql: string, params: unknown[]) => {
      consultas.push({ sql, params });
      if (sql.includes("envio_comecado")) {
        return {
          rows: retornoQueSegura === null
            ? []
            : [{ trigger_config: { kind: "silence", params: { threshold_minutes: 60 } }, contact_id: "contact-1", envio_comecado: false }],
        };
      }
      if (sql.includes("max(next_run_at)")) return { rows: [{ quando: retornoQueSegura }] };
      return { rows: sql.includes("porteiro_pendente") ? [{ porteiro_pendente: porteiroPendente }] : [] };
    },
  }),
}));
vi.mock("@/lib/followup/bloqueios-obrigatorios", async (importOriginal) => ({
  ...(await importOriginal<typeof Bloqueios>()),
  conferirAntesDoEnvio: (...a: unknown[]) => conferir(...a),
}));
const adiarAteAJanelaAbrir = vi.fn();
vi.mock("@/lib/automation/janela-do-canal", () => ({
  adiarAteAJanelaAbrir: (...a: unknown[]) => adiarAteAJanelaAbrir(...a),
}));
const espacarEnvio = vi.fn(async (..._a: unknown[]) => {});
vi.mock("@/lib/automation/throttle", () => ({ espacarEnvio: (...a: unknown[]) => espacarEnvio(...a) }));

import { enviarTextoFixoPendente } from "./enviar-texto-fixo";
import { logger } from "@/lib/logger";
import { CHANNEL_PROVIDER_INSTAGRAM } from "@/lib/channels/capabilities";
import { TEXTO_DO_BLOQUEIO } from "@/lib/followup/bloqueios-obrigatorios";

/** A conversa do follow-up, como o banco a devolve (canal + última mensagem do cliente). */
let conversa: Record<string, unknown> | null = null;
/** O contato do job, como `contacts` o devolve (nome escolhido + nome do perfil). */
let contato: Record<string, unknown> | null = null;
/** O negócio mais recente do contato (`crm_leads.title`). */
let negocio: Record<string, unknown> | null = null;
/** A organização do job (fuso e idioma da `{{saudacao}}`). */
let organizacao: Record<string, unknown> | null = null;
/** As tabelas que o envio leu, para provar que o negócio não é mais consultado. */
const tabelasLidas: string[] = [];

const boundary = { organization_id: "org-1", contact_id: "contact-1", conversation_id: "conv-1", service_revision: 1, demanda_id: null, demanda_revision: null };
const JOB = {
  id: "job-1",
  organization_id: "org-1",
  contact_id: "contact-1",
  payload: { service_boundary: boundary, fixed_body: "Oi, tudo bem?", followup_enrollment_id: "enr-1", node_id: "node-1" } as Record<string, unknown> & { fixed_body: string },
};

const statusUpdates: string[] = [];
/** Os argumentos de cada `fn_followup_inline_settle`, na ordem. */
const settles: Array<Record<string, unknown>> = [];

/** Admin stub: job_queue (select pending / claim / status) + followup_enrollments. */
function admin() {
  const make = (table: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chain: any = {
      _table: table,
      _upd: null as Record<string, unknown> | null,
      select: () => chain,
      eq: () => chain,
      lte: () => chain,
      in: () => chain,
      single: () => Promise.resolve({data:table==="send_ledger"?{id:"ledger-1"}:{settings:{}},error:null}),
      insert: () => chain,
      order: () => chain,
      limit: () => chain,
      update: (p: Record<string, unknown>) => {
        chain._upd = p;
        if (table === "job_queue" && typeof p.status === "string") statusUpdates.push(p.status);
        return chain;
      },
      maybeSingle: () => {
        if (table === "job_queue" && chain._upd) return Promise.resolve({ data: { id: JOB.id, locked_by:chain._upd.locked_by, locked_at:chain._upd.locked_at }, error: null });
        if (table === "conversations") return Promise.resolve({ data: conversa, error: null });
        if (table === "contacts") return Promise.resolve({ data: contato, error: null });
        if (table === "crm_leads") return Promise.resolve({ data: negocio, error: null });
        if (table === "organizations") return Promise.resolve({ data: organizacao, error: null });
        if (table === "followup_enrollments")
          return Promise.resolve({ data: { current_node_id: "node-1",status:"active",revision:1 }, error: null });
        return Promise.resolve({ data: null, error: null });
      },
      then: (r: (v: unknown) => unknown) => {
        if (table === "job_queue" && !chain._upd) {
          return Promise.resolve({ data: [JOB], error: null }).then(r);
        }
        return Promise.resolve({ data: null, error: null }).then(r);
      },
    };
    return chain;
  };
  return { from: (t: string) => { tabelasLidas.push(t); return make(t); }, rpc: async (name:string,args:Record<string,unknown>) => {
    if(name==="fn_followup_inline_settle") {statusUpdates.push(args.p_done?"done":"pending");settles.push(args);return {data:true,error:null};}
    if(name==="fn_appointment_enrollment_current" || name==="fn_followup_job_current") return {data:true,error:null};
    return {data:{...boundary,status:"open",demanda_fechada_em:null},error:null};
  }} as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  statusUpdates.length = 0;
  settles.length = 0;
  conversa = { last_inbound_at: null, channel_session_id: "sess-1", channel_sessions: { provider: null } };
  contato = { name: null, display_name: null };
  negocio = null;
  organizacao = null;
  tabelasLidas.length = 0;
  JOB.payload.fixed_body = "Oi, tudo bem?";
  conferir.mockResolvedValue({ envia: true });
  adiarAteAJanelaAbrir.mockResolvedValue(null);
  porteiroPendente = false;
  retornoQueSegura = null;
  consultas.length = 0;
});

describe("enviarTextoFixoPendente · liberação do número (gate do canal)", () => {
  // O gate do canal mora na decisão compartilhada (`conferirAntesDoEnvio`), não
  // num segundo veredito só do atalho: a inscrição encerra com motivo legível em
  // vez de ficar rechecando até morrer, e "Permitir durante handoff" vale igual
  // nos dois caminhos.
  it("canal não liberado → NÃO envia; encerra a inscrição com o motivo e o job vira 'done'", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "conversa_nao_liberada", invalida: true });
    const enviados = await enviarTextoFixoPendente(admin());
    expect(enviados).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(completeTurnForEnrollment.mock.calls[0]?.[4]).toEqual({
      kind: "skipped",
      reason: TEXTO_DO_BLOQUEIO.conversa_nao_liberada,
    });
    expect(statusUpdates).toContain("done");
  });

  it("decisão libera (inclusive 'allow' com conversa atribuída) → envia; nenhum outro gate no meio", async () => {
    const enviados = await enviarTextoFixoPendente(admin());
    expect(enviados).toBe(1);
    expect(sendMessageHandler).toHaveBeenCalledOnce();
    // A marca que deixa o follow-up sair no Instagram dentro das 24h.
    expect(sendMessageHandler.mock.calls[0]?.[1]).toMatchObject({ origemDoEnvio: "followup" });
    // A marca que a varredura de silêncio lê como "mensagem automática" (#3729 do original).
    expect(sendMessageHandler.mock.calls[0]?.[2]).toMatchObject({ metadata: { texto_fixo_do_fluxo: "true" } });
  });

  it("erro ao conferir → NÃO envia, job volta pra 'pending' (fail-closed)", async () => {
    conferir.mockRejectedValue(new Error("db down"));
    const enviados = await enviarTextoFixoPendente(admin());
    expect(enviados).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(statusUpdates).toContain("pending");
  });
});

it.each(["queued","failed"])("%s não conta envio nem avança o fluxo",async status=>{
 sendMessageHandler.mockResolvedValueOnce({id:"msg-1",status});
 expect(await enviarTextoFixoPendente(admin())).toBe(0);
 expect(completeTurnForEnrollment).not.toHaveBeenCalled();expect(statusUpdates).toContain("pending");
});

it("o servidor recusa com numero_sem_whatsapp: pula o passo com o motivo, sem voltar para a fila (#5298)",async()=>{
 sendMessageHandler.mockResolvedValueOnce({id:"msg-1",status:"failed",error_code:"numero_sem_whatsapp"} as never);
 expect(await enviarTextoFixoPendente(admin())).toBe(0);
 expect(completeTurnForEnrollment).toHaveBeenCalledWith(
  expect.anything(),"org-1","enr-1","node-1",{kind:"pulado",reason:"Passo pulado: este número não tem WhatsApp."},undefined,"job-1",expect.anything(),
 );
 expect(statusUpdates).toContain("done");expect(statusUpdates).not.toContain("pending");
});

describe("enviarTextoFixoPendente · 24h do Instagram", () => {
  const RAZAO = "Passo pulado: fora das 24h do Instagram.";
  const horasAtras = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

  it("última mensagem há 30h: não envia, o passo é pulado e o fluxo segue", async () => {
    conversa = { last_inbound_at: horasAtras(30), channel_session_id: "sess-1", channel_sessions: { provider: CHANNEL_PROVIDER_INSTAGRAM } };
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(completeTurnForEnrollment).toHaveBeenCalledWith(
      expect.anything(), "org-1", "enr-1", "node-1", { kind: "pulado", reason: RAZAO }, undefined, "job-1", expect.anything(),
    );
    expect(statusUpdates).toContain("done");
  });

  it("última mensagem há 2h: envia", async () => {
    conversa = { last_inbound_at: horasAtras(2), channel_session_id: "sess-1", channel_sessions: { provider: CHANNEL_PROVIDER_INSTAGRAM } };
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(sendMessageHandler).toHaveBeenCalledOnce();
  });

  it("o servidor recusa com fora_das_24h_do_instagram: pulo, não falha", async () => {
    conversa = { last_inbound_at: horasAtras(2), channel_session_id: "sess-1", channel_sessions: { provider: CHANNEL_PROVIDER_INSTAGRAM } };
    sendMessageHandler.mockResolvedValueOnce({ id: "msg-1", status: "failed", error_code: "fora_das_24h_do_instagram" } as never);
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(completeTurnForEnrollment).toHaveBeenCalledWith(
      expect.anything(), "org-1", "enr-1", "node-1", { kind: "pulado", reason: RAZAO }, undefined, "job-1", expect.anything(),
    );
    expect(statusUpdates).toContain("done");
    expect(statusUpdates).not.toContain("pending");
  });
});

describe("enviarTextoFixoPendente · a mesma decisão de envio do worker", () => {
  const ABRE = "2026-10-07T10:00:00.000Z";
  const fechou = (resultado: Record<string, unknown>) =>
    expect(completeTurnForEnrollment).toHaveBeenCalledWith(
      expect.anything(), "org-1", "enr-1", "node-1", resultado, undefined, "job-1", expect.anything(),
    );


  it("a decisão é pedida com a inscrição e a conversa do job", async () => {
    await enviarTextoFixoPendente(admin());
    expect(conferir).toHaveBeenCalledWith(
      expect.anything(),
      { organizationId: "org-1", contactId: "contact-1", conversationId: "conv-1", enrollmentId: "enr-1" },
      expect.any(Date),
      // Só texto fixo é drenado aqui: "sempre atendimento humano" não o barra.
      "fixo",
    );
  });

  it("o contato respondeu (cancel_on_reply) → não envia; encerra com 'replied'", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "resposta_do_contato", invalida: true });
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    fechou({ kind: "skipped", reason: TEXTO_DO_BLOQUEIO.resposta_do_contato, outcome: "replied" });
    expect(settles.at(-1)).toMatchObject({ p_done: true });
  });

  it("humano ativo → não envia; encerra com 'handoff'", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "atendimento_humano", invalida: true });
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    fechou({ kind: "skipped", reason: TEXTO_DO_BLOQUEIO.atendimento_humano, outcome: "handoff" });
    expect(settles.at(-1)).toMatchObject({ p_done: true });
  });

  it("etapa que bloqueia → encerra sem desfecho", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "etapa_bloqueia_followup", invalida: true });
    await enviarTextoFixoPendente(admin());
    expect(sendMessageHandler).not.toHaveBeenCalled();
    fechou({ kind: "skipped", reason: TEXTO_DO_BLOQUEIO.etapa_bloqueia_followup });
  });

  // O adiamento VOLTA para o enrollment, e ANTES do settle: o settle solta o
  // job, e a ponte confere que o job ainda é deste worker. Sem o aviso, o motor
  // lia a espera como worker morto e marcava `dead` em ~11h.
  const settlesAoFechar: number[] = [];
  const contaSettlesAoFechar = () =>
    completeTurnForEnrollment.mockImplementation(async () => void settlesAoFechar.push(settles.length));

  it("fora da janela da organização → adia para a abertura, sem gastar tentativa, e avisa o enrollment", async () => {
    contaSettlesAoFechar();
    settlesAoFechar.length = 0;
    conferir.mockResolvedValue({ envia: false, motivo: "fora_da_janela", adiarPara: new Date(ABRE) });
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    fechou({ kind: "deferred", until: new Date(ABRE), reason: "fora_da_janela" });
    expect(settlesAoFechar).toEqual([0]);
    expect(settles.at(-1)).toMatchObject({ p_done: false, p_hold: true, p_retry_at: ABRE });
  });

  it("não verificável → não envia; volta à fila gastando tentativa (falha fechada)", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "nao_verificavel", invalida: false });
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(settles.at(-1)).toMatchObject({ p_done: false, p_hold: false });
  });

  it("inscrição já encerrada → não envia; job encerrado sem fechar o turno", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "inscricao_encerrada", invalida: false });
    await enviarTextoFixoPendente(admin());
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(completeTurnForEnrollment).not.toHaveBeenCalled();
    expect(settles.at(-1)).toMatchObject({ p_done: true });
  });

  it("fora das 24h do Instagram pela decisão → pula o passo", async () => {
    conferir.mockResolvedValue({ envia: false, motivo: "fora_das_24h_do_instagram", pula: true });
    await enviarTextoFixoPendente(admin());
    expect(sendMessageHandler).not.toHaveBeenCalled();
    fechou({ kind: "pulado", reason: TEXTO_DO_BLOQUEIO.fora_das_24h_do_instagram });
  });

  it("janela anti-ban do canal fechada → adia para a abertura do canal e avisa o enrollment", async () => {
    contaSettlesAoFechar();
    settlesAoFechar.length = 0;
    adiarAteAJanelaAbrir.mockResolvedValue(ABRE);
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(adiarAteAJanelaAbrir).toHaveBeenCalledWith(expect.anything(), "org-1", "sess-1");
    expect(sendMessageHandler).not.toHaveBeenCalled();
    fechou({ kind: "deferred", until: new Date(ABRE), reason: "outside_window" });
    expect(settlesAoFechar).toEqual([0]);
    expect(settles.at(-1)).toMatchObject({ p_done: false, p_hold: true, p_retry_at: ABRE });
  });

  it("janela do canal aberta → espaça o envio pelo número e envia", async () => {
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(espacarEnvio).toHaveBeenCalledWith("sess-1");
    expect(espacarEnvio.mock.invocationCallOrder[0]!).toBeLessThan(sendMessageHandler.mock.invocationCallOrder[0]!);
  });
});

describe("enviarTextoFixoPendente · {{nome}} e {{primeiro_nome}}", () => {
  beforeEach(() => {
    JOB.payload.fixed_body = "Oi {{primeiro_nome}}!";
  });
  const corpo = () => (sendMessageHandler.mock.calls[0]?.[2] as { body?: string } | undefined)?.body;

  it("o nome do perfil (display_name) preenche quando não há name", async () => {
    contato = { name: null, display_name: "Bia Ramos" };
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(corpo()).toBe("Oi Bia!");
  });

  it("sem nome nenhum, a variável sai do texto", async () => {
    contato = { name: null, display_name: null };
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(corpo()).toBe("Oi!");
  });

  it("texto que era só a variável, sem nome: não envia '' — pula o passo, como o worker", async () => {
    JOB.payload.fixed_body = "{{primeiro_nome}}";
    contato = { name: null, display_name: null };
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(completeTurnForEnrollment.mock.calls[0]?.[4]).toEqual({
      kind: "pulado",
      reason: "Passo pulado: as variáveis ficaram sem valor e a mensagem ficaria vazia.",
    });
    expect(statusUpdates).toContain("done");
  });

  it("telefone e e-mail saem preenchidos; o título do negócio NÃO sai, mesmo existindo", async () => {
    JOB.payload.fixed_body = "{{primeiro_nome}}, falo no {{telefone}} ou em {{email}} sobre {{lead.title}}?";
    contato = { name: "Bia Ramos", display_name: null, phone_number: "+5527999990000", email: "bia@exemplo.com" };
    negocio = { title: "Avaliação" };
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(corpo()).toBe("Bia, falo no +5527999990000 ou em bia@exemplo.com sobre?");
    expect(tabelasLidas).not.toContain("crm_leads");
  });

  it("variável sem valor sai do texto, sem chaves, 'null' nem 'undefined'", async () => {
    JOB.payload.fixed_body = "Oi {{nome}}, seu e-mail é {{email}}?";
    contato = { name: "Bia Ramos", display_name: null, phone_number: null, email: null };
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(corpo()).toBe("Oi Bia Ramos, seu e-mail é?");
  });

  it("variável desconhecida ou sensível sai do texto e vira aviso no log", async () => {
    JOB.payload.fixed_body = "Oi {{nomee}}, tudo bem? {{contact.birthdate}}";
    contato = { name: "Bia Ramos", display_name: null, birthdate: "1990-01-02" };
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(corpo()).toBe("Oi, tudo bem?");
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("variável desconhecida"),
      expect.objectContaining({ variaveis: ["{{nomee}}", "{{contact.birthdate}}"] }),
    );
  });
});

describe("enviarTextoFixoPendente · {{saudacao}} e variante", () => {
  const corpo = () => (sendMessageHandler.mock.calls[0]?.[2] as { body?: string } | undefined)?.body;

  it("{{saudacao}} no fuso e idioma da organização, no instante do envio", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-09-18T13:00:00.000Z")); // 10h em SP, 22h em Tóquio
      JOB.payload.fixed_body = "{{saudacao}}, {{primeiro_nome}}!";
      contato = { name: "Bia Ramos", display_name: null };
      organizacao = { timezone: "America/Sao_Paulo", locale: "pt-BR" };
      expect(await enviarTextoFixoPendente(admin())).toBe(1);
      expect(corpo()).toBe("Bom dia, Bia!");
      sendMessageHandler.mockClear();
      organizacao = { timezone: "Asia/Tokyo", locale: "es" };
      expect(await enviarTextoFixoPendente(admin())).toBe(1);
      expect(corpo()).toBe("Buenas noches, Bia!");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a variante do payload volta no 'sent'; sem ela, o 'sent' segue sem o campo", async () => {
    JOB.payload.variante = 3;
    try {
      expect(await enviarTextoFixoPendente(admin())).toBe(1);
      expect(completeTurnForEnrollment.mock.calls.at(-1)?.[4]).toEqual({ kind: "sent", variante: 3 });
    } finally {
      delete JOB.payload.variante;
    }
    expect(await enviarTextoFixoPendente(admin())).toBe(1);
    expect(completeTurnForEnrollment.mock.calls.at(-1)?.[4]).toEqual({ kind: "sent" });
  });
});

it("passo com modelo para fora das 24h fica com o worker: o atalho não reivindica nem envia", async () => {
  const payload = JOB.payload as Record<string, unknown>;
  payload.modelo_fora_da_janela = { name: "retomada_generica", language: "pt_BR", values: {} };
  try {
    expect(await enviarTextoFixoPendente(admin())).toBe(0);
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(statusUpdates).toEqual([]);
  } finally {
    delete payload.modelo_fora_da_janela;
  }
});

it("primeiro envio de um follow-up de silêncio fica com o worker: só ele lê a conversa antes (o porteiro)", async () => {
  porteiroPendente = true;
  expect(await enviarTextoFixoPendente(admin())).toBe(0);
  expect(sendMessageHandler).not.toHaveBeenCalled();
  expect(statusUpdates).toEqual([]);
  expect(consultas.find((c) => c.sql.includes("porteiro_pendente"))?.params).toEqual(["org-1", "enr-1", "job-1"]);
});

it("passo que um retorno do agente segura fica com o worker: só ele re-agenda a volta e fecha como adiado", async () => {
  retornoQueSegura = "2026-12-10T08:00:00.000Z";
  expect(await enviarTextoFixoPendente(admin())).toBe(0);
  expect(sendMessageHandler).not.toHaveBeenCalled();
  expect(statusUpdates).toEqual([]);
  expect(consultas.find((c) => c.sql.includes("envio_comecado"))?.params).toEqual(["org-1", "enr-1", "job-1"]);
});
