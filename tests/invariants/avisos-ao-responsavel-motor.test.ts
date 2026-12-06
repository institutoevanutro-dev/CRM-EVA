/**
 * Avisos ao responsável — o motor contra um Postgres real (spec 2026-12-05).
 *
 * O relógio, o ritmo do canal e o envio são injetados (`DepsDoAviso`), para
 * cada desfecho ser dirigido: janela fechada, canal caído, envio que falha.
 * Os fatos que importam são do banco: uma tarefa por origem, um aviso por
 * origem, o aviso da Central resolvido só quando o WhatsApp saiu.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  ESPERA_MAXIMA_NO_ENVIO_MS,
  entregar,
  esvaziarAvisosPendentes,
  processarCasoAberto,
  processarHandoff,
  processarLembrete,
  type CanalDoAviso,
  type DecisaoDeRitmo,
  type DepsDoAviso,
  type ResultadoDoEnvio,
} from "@/lib/avisos-ao-responsavel/motor";
import { TITULO_DO_HANDOFF } from "@/lib/avisos-ao-responsavel/regras";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 6,
});
afterAll(() => pool.end());

const ORG = randomUUID();
const OUTRA = randomUUID();
const ERICK = randomUUID();
const PADRAO = randomUUID();
const SEM_ZAP = randomUUID();
const SAIU = randomUUID();
const DA_OUTRA = randomUUID();
const CANAL = randomUUID();
const CANAL_RESTRITO = randomUUID();
const CANAL_VAZIO = randomUUID();
const CANAL_CAIDO = randomUUID();
const ZAP_ERICK = "5527990001201";
const ZAP_PADRAO = "5527990001202";
const URL = "https://crm.clinica.test";
const TITULO = "Pedido de receita e exames laboratoriais";

interface Envio {
  org: string;
  canal: CanalDoAviso;
  digitos: string;
  texto: string;
}

function deps(
  opcoes: { ritmo?: DecisaoDeRitmo; envio?: ResultadoDoEnvio; lanca?: Error; agora?: Date } = {},
) {
  const envios: Envio[] = [];
  const registros: string[] = [];
  const d: DepsDoAviso = {
    db: pool,
    agora: () => opcoes.agora ?? new Date(),
    urlDoApp: URL,
    esperar: async () => {},
    ritmo: {
      comTrava: async (_org, _canalId, acao) =>
        acao({
          decidir: async () => opcoes.ritmo ?? { liberado: true, esperaMs: 0 },
          registrar: async () => {},
        }),
    },
    enviar: async (org, canal, digitos, texto) => {
      envios.push({ org, canal, digitos, texto });
      if (opcoes.lanca) throw opcoes.lanca;
      return opcoes.envio ?? { ok: true };
    },
    registro: {
      tarefaCriada: async (_org, t) => {
        registros.push(`criada:${t.id}`);
      },
      tarefaFechada: async (_org, t, status) => {
        registros.push(`fechada:${t.id}:${status}`);
      },
      avisoEntregue: async (_org, a) => {
        registros.push(`entregue:${a.origem}`);
      },
    },
  };
  return { d, envios, registros };
}

async function conversa(
  canal = CANAL,
  nome: { name: string | null; display_name: string | null } = {
    name: "Vagner Fictício",
    display_name: null,
  },
): Promise<{ contato: string; conversa: string }> {
  const contato = randomUUID();
  const id = randomUUID();
  const telefone = `+55279${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  await pool.query(
    "insert into contacts(id, organization_id, name, display_name, phone_number) values ($1, $2, $3, $4, $5)",
    [contato, ORG, nome.name, nome.display_name, telefone],
  );
  await pool.query(
    `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1, $2, $3, $4, 'open', false)`,
    [id, ORG, contato, canal],
  );
  return { contato, conversa: id };
}

async function caso(conversaId: string, kind = "clinico"): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, $3, 'RESUMO-SIGILOSO', 'BLOQUEIO-SIGILOSO', $4) returning id`,
    [ORG, conversaId, TITULO, kind],
  );
  return rows[0]!.id;
}

async function avisoDeHandoff(contato: string, conversaId: string): Promise<string> {
  await pool.query("update conversations set last_handoff_at = now() where id = $1", [conversaId]);
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
     values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
    [ORG, contato],
  );
  return rows[0]!.id;
}

async function statusDoItem(id: string): Promise<string> {
  const { rows } = await pool.query<{ status: string }>(
    "select status from agent_inbox_items where id = $1",
    [id],
  );
  return rows[0]!.status;
}

async function avisoDa(origemId: string) {
  const { rows } = await pool.query<{
    id: string;
    status: string;
    erro: string | null;
    tentativas: number;
    responsavel_user_id: string | null;
    tarefa_id: string | null;
    proxima_tentativa_em: Date;
  }>(
    `select id, status, erro, tentativas, responsavel_user_id, tarefa_id, proxima_tentativa_em
       from avisos_ao_responsavel where organization_id = $1 and origem_id = $2`,
    [ORG, origemId],
  );
  return rows;
}

async function itemDeLembrete(caseId: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
     values ($1, 'case_stale', 'warn', 'Atendimento parado', 'agent_case', $2) returning id`,
    [ORG, caseId],
  );
  return rows[0]!.id;
}

async function tarefasDo(coluna: "case_id" | "aviso_id", id: string) {
  const { rows } = await pool.query<{
    id: string;
    title: string;
    assigned_to: string | null;
    status: string;
    priority: string;
    contact_id: string | null;
    case_id: string | null;
  }>(
    `select id, title, assigned_to, status, priority, contact_id, case_id
       from crm_tasks where organization_id = $1 and ${coluna} = $2`,
    [ORG, id],
  );
  return rows;
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Avisos motor"],
    [OUTRA, "Outra motor"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  const membros: Array<[string, string, string | null]> = [
    [ERICK, ORG, ZAP_ERICK],
    [PADRAO, ORG, ZAP_PADRAO],
    [SEM_ZAP, ORG, null],
    [DA_OUTRA, OUTRA, "5527990001209"],
    [SAIU, ORG, "5527990001203"],
  ];
  for (const [uid, org, zap] of membros) {
    await pool.query("insert into auth.users(id,email) values($1,$2)", [uid, `${uid}@motor.test`]);
    await pool.query(
      `insert into user_organizations(user_id, organization_id, role, accepted_at, whatsapp_avisos)
       values ($1, $2, 'agent', now(), $3)`,
      [uid, org, zap],
    );
  }
  // SAIU: era da equipe e foi removido (o vínculo fica, revogado).
  await pool.query(
    "update user_organizations set revoked_at = now() where user_id = $1 and organization_id = $2",
    [SAIU, ORG],
  );
  const canais: Array<[string, string]> = [
    [CANAL, "WORKING"],
    [CANAL_RESTRITO, "WORKING"],
    [CANAL_VAZIO, "WORKING"],
    [CANAL_CAIDO, "FAILED"],
  ];
  for (const [id, status] of canais) {
    await pool.query(
      `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
       values ($1, $2, 'waha', $3, $4, '\\x00'::bytea)`,
      [id, ORG, `motor-${id.slice(0, 8)}`, status],
    );
  }
  // CANAL_RESTRITO: só o PADRAO enxerga. CANAL_VAZIO: policy sem ninguém.
  const { rows: politica } = await pool.query<{ id: string }>(
    "insert into channel_routing_policies(organization_id, channel_session_id) values ($1, $2) returning id",
    [ORG, CANAL_RESTRITO],
  );
  await pool.query(
    "insert into channel_routing_responsibles(organization_id, policy_id, user_id) values ($1, $2, $3)",
    [ORG, politica[0]!.id, PADRAO],
  );
  await pool.query(
    "insert into channel_routing_policies(organization_id, channel_session_id) values ($1, $2)",
    [ORG, CANAL_VAZIO],
  );
  // `acesso` aponta para quem NÃO é membro desta organização (só o banco aceita; a tela barra).
  for (const [assunto, uid] of [
    ["clinico", ERICK],
    ["padrao", PADRAO],
    ["agendamento", SEM_ZAP],
    ["acesso", DA_OUTRA],
  ]) {
    await pool.query(
      "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, $2, $3)",
      [ORG, assunto, uid],
    );
  }
});

describe("avisos ao responsável — motor", () => {
  it("caso novo: tarefa para o dono do assunto e o WhatsApp com as quatro linhas", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d, envios, registros } = deps();

    expect(await processarCasoAberto(d, ORG, id)).toBe("registrado");

    const tarefas = await tarefasDo("case_id", id);
    expect(tarefas).toHaveLength(1);
    expect(tarefas[0]).toMatchObject({
      title: TITULO,
      assigned_to: ERICK,
      status: "pending",
      priority: "high",
    });
    expect(envios).toHaveLength(1);
    expect(envios[0]!.digitos).toBe(ZAP_ERICK);
    expect(envios[0]!.canal.sessionRef).toBe(`motor-${CANAL.slice(0, 8)}`);
    expect(envios[0]!.texto).toBe(
      [
        "Atendimento para você (Clínico)",
        TITULO,
        "Paciente: Vagner",
        `Abrir: ${URL}/app/ai/cases?caso=${id}`,
      ].join("\n"),
    );
    expect((await avisoDa(id))[0]).toMatchObject({
      status: "enviado",
      responsavel_user_id: ERICK,
      tarefa_id: tarefas[0]!.id,
    });
    const { rows } = await pool.query<{ responsavel_user_id: string }>(
      "select responsavel_user_id from agent_cases where id = $1",
      [id],
    );
    expect(rows[0]!.responsavel_user_id).toBe(ERICK);
    expect(registros).toEqual([`criada:${tarefas[0]!.id}`, "entregue:caso"]);
  });

  it("contato do WhatsApp só com o nome do perfil: 'Paciente: Maria' no caso e no pedido de atendente", async () => {
    // fn_upsert_wa_contact grava só display_name (o pushName) e deixa name nulo.
    const perfil = { name: null, display_name: "Maria Fictícia" };
    const doCaso = await conversa(CANAL, perfil);
    const id = await caso(doCaso.conversa);
    const doHandoff = await conversa(CANAL, perfil);
    const item = await avisoDeHandoff(doHandoff.contato, doHandoff.conversa);
    const { d, envios } = deps();

    await processarCasoAberto(d, ORG, id);
    await processarHandoff(d, ORG, item, doHandoff.contato);

    expect(envios.map((e) => e.texto.split("\n").find((l) => l.startsWith("Paciente:")))).toEqual([
      "Paciente: Maria",
      "Paciente: Maria",
    ]);
  });

  it("o WhatsApp nunca leva o resumo nem o bloqueio", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect(envios[0]!.texto).not.toMatch(/SIGILOSO/);
  });

  it("o mesmo evento duas vezes, e duas execuções ao mesmo tempo, dão uma tarefa e um WhatsApp", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d, envios } = deps();

    await Promise.all([processarCasoAberto(d, ORG, id), processarCasoAberto(d, ORG, id)]);
    await processarCasoAberto(d, ORG, id);

    expect(await tarefasDo("case_id", id)).toHaveLength(1);
    expect(await avisoDa(id)).toHaveLength(1);
    expect(envios).toHaveLength(1);
  });

  it("assunto sem dono cai no responsável padrão", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv, "financeiro");
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await tarefasDo("case_id", id))[0]!.assigned_to).toBe(PADRAO);
    expect(envios[0]!.digitos).toBe(ZAP_PADRAO);
    expect(envios[0]!.texto.split("\n")[0]).toBe("Atendimento para você (Pagamento)");
  });

  it("responsável que não enxerga o número cai no padrão; número que ninguém enxerga não tem dono", async () => {
    const { d } = deps();
    const restrito = await conversa(CANAL_RESTRITO);
    const casoRestrito = await caso(restrito.conversa);
    expect(await processarCasoAberto(d, ORG, casoRestrito)).toBe("registrado");
    expect((await tarefasDo("case_id", casoRestrito))[0]!.assigned_to).toBe(PADRAO);

    const vazio = await conversa(CANAL_VAZIO);
    const casoVazio = await caso(vazio.conversa);
    expect(await processarCasoAberto(d, ORG, casoVazio)).toBe("sem_responsavel");
    expect(await tarefasDo("case_id", casoVazio)).toHaveLength(0);
    expect(await avisoDa(casoVazio)).toHaveLength(0);
  });

  it("dono que não é membro desta organização é ignorado", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv, "acesso");
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await tarefasDo("case_id", id))[0]!.assigned_to).toBe(PADRAO);
    expect(envios.map((e) => e.digitos)).toEqual([ZAP_PADRAO]);
  });

  it("sem WhatsApp: a tarefa nasce, o aviso fica sem_whatsapp e nada é enviado", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv, "agendamento");
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await tarefasDo("case_id", id))[0]!.assigned_to).toBe(SEM_ZAP);
    expect((await avisoDa(id))[0]!.status).toBe("sem_whatsapp");
    expect(envios).toHaveLength(0);
  });

  it("pedido de atendente: tarefa de título fixo, WhatsApp com o link da conversa, e o aviso sai da Central", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const { d, envios } = deps();

    expect(await processarHandoff(d, ORG, item, contato)).toBe("registrado");

    const [tarefa] = await tarefasDo("aviso_id", item);
    expect(tarefa).toMatchObject({
      title: TITULO_DO_HANDOFF,
      assigned_to: PADRAO,
      contact_id: contato,
      case_id: null,
    });
    expect(envios[0]!.texto).toBe(
      [TITULO_DO_HANDOFF, "Paciente: Vagner", `Abrir: ${URL}/app/inbox/${cv}`].join("\n"),
    );
    expect(await statusDoItem(item)).toBe("resolved");
  });

  it("fora da janela: a tarefa sai na hora, o aviso espera, e a Central só resolve quando o WhatsApp sai", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const abre = new Date(Date.now() + 8 * 3_600_000);
    const fechado = deps({ ritmo: { liberado: false, proximaEm: abre } });

    expect(await processarHandoff(fechado.d, ORG, item, contato)).toBe("registrado");
    expect(await tarefasDo("aviso_id", item)).toHaveLength(1);
    expect((await avisoDa(item))[0]!.status).toBe("pendente");
    expect(fechado.envios).toHaveLength(0);
    expect(await statusDoItem(item)).toBe("open");

    const aberto = deps({ agora: new Date(abre.getTime() + 60_000) });
    const rodada = await esvaziarAvisosPendentes(aberto.d);
    expect(rodada.enviados).toBeGreaterThanOrEqual(1);
    expect(aberto.envios.filter((e) => e.texto.includes(cv))).toHaveLength(1);
    expect((await avisoDa(item))[0]!.status).toBe("enviado");
    expect(await statusDoItem(item)).toBe("resolved");
  });

  it("número da clínica desconectado: o aviso fica pendente, com o erro, para tentar de novo", async () => {
    const { conversa: cv } = await conversa(CANAL_CAIDO);
    const id = await caso(cv);
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await avisoDa(id))[0]).toMatchObject({
      status: "pendente",
      erro: "canal_desconectado",
      tentativas: 1,
    });
    expect(envios).toHaveLength(0);
  });

  it("envio que falha 3 vezes vira falhou, e o aviso da Central continua aberto", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const falha = (agora: Date) =>
      deps({ agora, envio: { ok: false, erro: "send_failed", definitivo: false } }).d;

    let agora = new Date();
    await processarHandoff(falha(agora), ORG, item, contato);
    const [aviso] = await avisoDa(item);
    for (let i = 0; i < 2; i++) {
      agora = new Date(agora.getTime() + 61 * 60_000);
      await entregar(falha(agora), ORG, aviso!.id);
    }

    expect((await avisoDa(item))[0]).toMatchObject({
      status: "falhou",
      tentativas: 3,
      erro: "send_failed",
    });
    expect(await statusDoItem(item)).toBe("open");
  });

  it("erro em texto livre do provedor nunca é gravado: vira código", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const livre = "Request failed: 500 Internal Server Error para 5527990001201";
    const { d } = deps({ envio: { ok: false, erro: livre, definitivo: false } });

    await processarCasoAberto(d, ORG, id);

    const [aviso] = await avisoDa(id);
    expect(aviso).toMatchObject({ status: "pendente", tentativas: 1 });
    expect(aviso!.erro).toMatch(/^[a-z0-9_.:-]{1,64}$/);
    expect(aviso!.erro).not.toContain("5527990001201");
  });

  it("lembrete: 'Lembrete (2 de 3)… há 2 dias', sem tarefa nova, e o aviso sai da Central", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    await processarCasoAberto(deps().d, ORG, id);
    await pool.query(
      "update agent_cases set espera_desde = now() - interval '49 hours' where id = $1",
      [id],
    );
    await itemDeLembrete(id);
    const segundo = await itemDeLembrete(id);
    const { d, envios } = deps();

    expect(await processarLembrete(d, ORG, segundo, id)).toBe("registrado");

    expect(envios[0]!.digitos).toBe(ZAP_ERICK);
    expect(envios[0]!.texto).toBe(
      [
        'Lembrete (2 de 3): o atendimento "Pedido de receita e exames…" espera sua decisão há 2 dias.',
        `Abrir: ${URL}/app/ai/cases?caso=${id}`,
      ].join("\n"),
    );
    const tarefas = await tarefasDo("case_id", id);
    expect(tarefas).toHaveLength(1);
    expect((await avisoDa(segundo))[0]!.tarefa_id).toBe(tarefas[0]!.id);
    expect(await statusDoItem(segundo)).toBe("resolved");
  });

  it("caso fechado antes do envio: o aviso termina sem mandar nada", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const espera = deps({ ritmo: { liberado: false, proximaEm: new Date(Date.now() + 60_000) } });
    await processarCasoAberto(espera.d, ORG, id);
    await pool.query(
      "update agent_cases set status = 'resolved', closed_at = now() where id = $1",
      [id],
    );
    const [aviso] = await avisoDa(id);

    const depois = deps({ agora: new Date(Date.now() + 120_000) });
    expect(await entregar(depois.d, ORG, aviso!.id)).toBe("falhou");

    expect((await avisoDa(id))[0]).toMatchObject({ status: "falhou", erro: "origem_encerrada" });
    expect(depois.envios).toHaveLength(0);
  });

  it("envio que lança é incerto: falhou/envio_incerto, a Central fica aberta e nada se repete", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const agora = new Date();
    const lanca = deps({ agora, lanca: new Error("timeout para 5527990001201") });

    expect(await processarHandoff(lanca.d, ORG, item, contato)).toBe("registrado");

    expect(lanca.envios).toHaveLength(1);
    expect(await tarefasDo("aviso_id", item)).toHaveLength(1);
    expect((await avisoDa(item))[0]).toMatchObject({ status: "falhou", erro: "envio_incerto" });
    expect(await statusDoItem(item)).toBe("open");

    const depois = deps({ agora: new Date(agora.getTime() + 2 * 3_600_000) });
    await esvaziarAvisosPendentes(depois.d);
    expect(depois.envios.filter((e) => e.texto.includes(cv))).toHaveLength(0);
  });

  it("recusa definitiva do canal termina falhou e não se repete", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const agora = new Date();
    const recusa = deps({ agora, envio: { ok: false, erro: "numero_invalido", definitivo: true } });

    await processarHandoff(recusa.d, ORG, item, contato);

    expect((await avisoDa(item))[0]).toMatchObject({ status: "falhou", erro: "numero_invalido" });
    expect(await statusDoItem(item)).toBe("open");
    const depois = deps({ agora: new Date(agora.getTime() + 2 * 3_600_000) });
    await esvaziarAvisosPendentes(depois.d);
    expect(depois.envios.filter((e) => e.texto.includes(cv))).toHaveLength(0);
  });

  it("código de erro com número de telefone dentro vira envio_falhou", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d } = deps({
      envio: { ok: false, erro: "nao_tem_whatsapp:5527990001201", definitivo: true },
    });
    await processarCasoAberto(d, ORG, id);
    expect((await avisoDa(id))[0]).toMatchObject({ status: "falhou", erro: "envio_falhou" });
  });

  it("canal caído com a janela fechada (21h30): nenhuma tentativa gasta, o aviso espera a abertura", async () => {
    const { conversa: cv } = await conversa(CANAL_CAIDO);
    const id = await caso(cv);
    const noite = new Date();
    const abertura = new Date(noite.getTime() + 9.5 * 3_600_000);
    const fechado = deps({ agora: noite, ritmo: { liberado: false, proximaEm: abertura } });

    await processarCasoAberto(fechado.d, ORG, id);

    const [aviso] = await avisoDa(id);
    expect(aviso).toMatchObject({ status: "pendente", tentativas: 0, erro: null });
    expect(aviso!.proxima_tentativa_em.getTime()).toBe(abertura.getTime());
  });

  it("espera do ritmo acima do teto remarca o aviso sem enviar", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const agora = new Date();
    const esperaMs = ESPERA_MAXIMA_NO_ENVIO_MS + 1_000;
    const lento = deps({ agora, ritmo: { liberado: true, esperaMs } });

    await processarCasoAberto(lento.d, ORG, id);

    expect(lento.envios).toHaveLength(0);
    const [aviso] = await avisoDa(id);
    expect(aviso).toMatchObject({ status: "pendente", tentativas: 0 });
    expect(aviso!.proxima_tentativa_em.getTime()).toBe(agora.getTime() + esperaMs);
  });

  it("entregar com outra organização devolve ocupado e não envia", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const espera = deps({ ritmo: { liberado: false, proximaEm: new Date(Date.now() + 60_000) } });
    await processarCasoAberto(espera.d, ORG, id);
    const [aviso] = await avisoDa(id);

    const intrusa = deps({ agora: new Date(Date.now() + 120_000) });
    expect(await entregar(intrusa.d, OUTRA, aviso!.id)).toBe("ocupado");

    expect(intrusa.envios).toHaveLength(0);
    expect((await avisoDa(id))[0]).toMatchObject({ status: "pendente", tentativas: 0 });
  });

  it("a tarefa do pedido de atendente vence em 24 h", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const agora = new Date();
    await processarHandoff(deps({ agora }).d, ORG, item, contato);

    const { rows } = await pool.query<{ due_date: Date }>(
      "select due_date from crm_tasks where organization_id = $1 and aviso_id = $2",
      [ORG, item],
    );
    expect(rows[0]!.due_date.getTime()).toBe(agora.getTime() + 24 * 3_600_000);
  });

  it("lembrete de caso cujo responsável saiu da equipe vai para o dono do assunto", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    await pool.query("update agent_cases set responsavel_user_id = $2 where id = $1", [id, SAIU]);
    const item = await itemDeLembrete(id);
    const { d, envios } = deps();

    expect(await processarLembrete(d, ORG, item, id)).toBe("registrado");

    expect(envios.map((e) => e.digitos)).toEqual([ZAP_ERICK]);
    expect((await avisoDa(item))[0]!.responsavel_user_id).toBe(ERICK);
  });

  it("lembrete de um caso não serve a outro caso", async () => {
    const um = await caso((await conversa()).conversa);
    const outro = await caso((await conversa()).conversa);
    const item = await itemDeLembrete(um);
    const { d, envios } = deps();

    expect(await processarLembrete(d, ORG, item, outro)).not.toBe("registrado");

    expect(await avisoDa(item)).toHaveLength(0);
    expect(envios).toHaveLength(0);
  });
});
