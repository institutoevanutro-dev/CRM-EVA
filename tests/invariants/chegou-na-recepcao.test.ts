/**
 * Chegou na recepção e Em atendimento (migration 0447).
 *
 * Marcas separadas do status, gravadas só por fn_appointment_arrival (equipe,
 * pela rota) e fn_appointment_attending (integração do Prontuário). "Chegou" só
 * em compromisso Agendado, com paciente, de hoje no fuso do compromisso e na
 * revisão esperada. Desfazer só sem "Em atendimento". Remarcar para outro dia (no fuso do
 * compromisso) apaga as três; mudar o horário no mesmo dia as mantém.
 */
import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
});
const ORG = randomUUID();
const OUTRA_ORG = randomUUID();
const RECEPCAO = randomUUID();
const CHEGADA = "public.fn_appointment_arrival(uuid,bigint,uuid,boolean)";
const ATENDIMENTO = "public.fn_appointment_attending(uuid,uuid)";

// Fuso em que agora é perto do meio-dia: os casos de "só hoje" (+3h, -20min) não viram o dia
// em hora nenhuma em que o CI rode. Sinal POSIX: Etc/GMT+3 é UTC-3.
const DESVIO = new Date().getUTCHours() - 12;
const FUSO_MEIO_DIA = DESVIO === 0 ? "Etc/GMT" : DESVIO > 0 ? `Etc/GMT+${DESVIO}` : `Etc/GMT${DESVIO}`;

async function como(role: "authenticated" | "service_role", user: string | null, query: string, values: unknown[] = [], comMarca = false) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(`set local role ${role}`);
    await client.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify({ role, aal: "aal1", ...(user ? { sub: user } : {}) }),
    ]);
    if (comMarca) await client.query("select set_config('crm.chegada_na_recepcao','on',true)");
    const r = await client.query(query, values);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
const servico = (query: string, values: unknown[] = []) => como("service_role", null, query, values);

async function paciente(org = ORG) {
  return (await pool.query("insert into contacts(organization_id,display_name) values($1,'Paciente Teste') returning id", [org]))
    .rows[0].id as string;
}

/** `inicio` é SQL. Padrão: daqui a 1 hora, no fuso em que agora é meio-dia (hoje, a qualquer hora). */
async function compromisso(contato: string | null, inicio = "now()+interval '1 hour'", status = "confirmed", org = ORG, fuso = FUSO_MEIO_DIA) {
  const id = randomUUID();
  await pool.query(
    `insert into calendar_appointments(id,organization_id,contact_id,title,starts_at,ends_at,status,time_zone,cancelled_at)
     values($1,$2,$3,'Consulta',${inicio},${inicio}+interval '30 minutes',$4,$5,case when $4::text='cancelled' then now() end)`,
    [id, org, contato, status, fuso],
  );
  return id;
}

const chegou = (id: string, revisao: number, sim = true, pessoa: string | null = RECEPCAO) =>
  servico("select fn_appointment_arrival($1,$2,$3,$4) r", [id, revisao, pessoa, sim]).then((q) => q.rows[0].r as string);
const atender = (id: string, org = ORG) =>
  servico("select fn_appointment_attending($1,$2) r", [org, id]).then((q) => q.rows[0].r as string);

async function marcas(id: string) {
  const { rows } = await pool.query(
    "select revision::int, status, arrived_at, arrived_user_id, attending_at from calendar_appointments where id=$1",
    [id],
  );
  return rows[0];
}

/** Uma pessoa do suporte da plataforma com UMA sessão aberta em `alvo`, pelo fn_start_support. */
async function suporte(modo: "full" | "support_readonly", alvo = ORG) {
  const pessoa = randomUUID();
  const sessao = randomUUID();
  await pool.query("insert into auth.users(id,email) values($1,$2)", [pessoa, `${pessoa}@invariant.test`]);
  await pool.query("insert into auth.sessions(id,user_id,aal) values($1,$2,'aal1')", [sessao, pessoa]);
  await pool.query(
    "insert into platform_admins(user_id,granted_by,scope,mfa_required,reason) values($1,$1,'full',false,'Teste')",
    [pessoa],
  );
  await pool.query("select fn_start_support($1,$2,$3,null,$4,3600)", [pessoa, sessao, alvo, modo]);
  return pessoa;
}

/** Sessão de suporte vencida e órfã (sem auth.sessions) que ficou aberta: o signOut não chama fn_end_support. */
const sessaoEsquecida = (pessoa: string) =>
  pool.query(
    `insert into platform_support_sessions(organization_id,actor_user_id,auth_session_id,access_mode,expires_at)
     values($1,$2,$3,'full',now()-interval '1 minute')`,
    [ORG, pessoa, randomUUID()],
  );

beforeAll(async () => {
  for (const [org, nome] of [[ORG, "Chegou"], [OUTRA_ORG, "Outra"]] as const) {
    await pool.query("insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)", [org, nome]);
  }
  await pool.query("insert into auth.users(id,email) values($1,$2)", [RECEPCAO, `${RECEPCAO}@invariant.test`]);
  await pool.query("insert into user_organizations(user_id,organization_id,role,accepted_at) values($1,$2,'agent',now())", [RECEPCAO, ORG]);
});
afterAll(() => pool.end());

describe("chegou na recepção (0447)", () => {
  it("marca uma vez, grava quem marcou e não mexe na revisão nem no status", async () => {
    const id = await compromisso(await paciente());
    expect(await chegou(id, 1)).toBe("marcado");
    const depois = await marcas(id);
    expect(depois).toMatchObject({ revision: 1, status: "confirmed", arrived_user_id: RECEPCAO, attending_at: null });
    expect(depois.arrived_at).not.toBeNull();
    expect(await chegou(id, 1), "clicar duas vezes não regrava").toBe("ja_marcado");
    expect((await marcas(id)).arrived_at).toEqual(depois.arrived_at);
  });

  it("pode marcar antes do horário e depois do início, mas só no dia de hoje", async () => {
    const contato = await paciente();
    expect(await chegou(await compromisso(contato, "now()+interval '3 hours'"), 1), "chegou cedo").toBe("marcado");
    expect(await chegou(await compromisso(contato, "now()-interval '20 minutes'"), 1), "chegou atrasado").toBe("marcado");
    expect(await chegou(await compromisso(contato, "now()+interval '2 days'"), 1), "outro dia").toBe("nao_se_aplica");
    expect(await chegou(await compromisso(contato, "now()-interval '2 days'"), 1), "ontem").toBe("nao_se_aplica");
  });

  it("'hoje' é o dia no fuso do compromisso", async () => {
    // Fuso escolhido para o compromisso cair HOJE nele e em OUTRO dia em UTC sempre que possível:
    // o início é a meia-noite de hoje no fuso + 23h50.
    const contato = await paciente();
    const id = await compromisso(
      contato,
      "((now() at time zone 'Pacific/Kiritimati')::date::timestamp + interval '23 hours 50 minutes') at time zone 'Pacific/Kiritimati'",
      "confirmed",
      ORG,
      "Pacific/Kiritimati",
    );
    expect(await chegou(id, 1)).toBe("marcado");
  });

  it("só Agendado, com paciente e na revisão esperada", async () => {
    const contato = await paciente();
    expect(await chegou(await compromisso(contato, undefined, "pending"), 1)).toBe("nao_se_aplica");
    expect(await chegou(await compromisso(contato, undefined, "cancelled"), 1)).toBe("nao_se_aplica");
    expect(await chegou(await compromisso(null), 1), "sem paciente").toBe("nao_se_aplica");
    expect(await chegou(await compromisso(contato), 7), "revisão velha").toBe("nao_se_aplica");
  });

  it("desfazer apaga a chegada; repetir devolve ja_desfeito", async () => {
    const id = await compromisso(await paciente());
    await chegou(id, 1);
    expect(await chegou(id, 1, false, null)).toBe("desfeito");
    expect(await marcas(id)).toMatchObject({ arrived_at: null, arrived_user_id: null, revision: 1 });
    expect(await chegou(id, 1, false, null)).toBe("ja_desfeito");
  });

  it("Em atendimento exige Chegou, grava uma vez e bloqueia o desfazer", async () => {
    const id = await compromisso(await paciente());
    expect(await atender(id), "sem chegada").toBe("nao_se_aplica");
    await chegou(id, 1);
    expect(await atender(id)).toBe("em_atendimento");
    expect((await marcas(id)).attending_at).not.toBeNull();
    expect(await atender(id)).toBe("ja_em_atendimento");
    expect(await chegou(id, 1, false, null), "não desfaz depois de Em atendimento").toBe("nao_se_aplica");
    expect((await marcas(id)).arrived_at).not.toBeNull();
  });

  it("Em atendimento de outra organização não grava", async () => {
    const id = await compromisso(await paciente());
    await chegou(id, 1);
    expect(await atender(id, OUTRA_ORG)).toBe("nao_se_aplica");
    expect((await marcas(id)).attending_at).toBeNull();
  });

  // Decisão do André em 02/12: o paciente já está na clínica; mudar o horário no mesmo dia
  // mantém as marcas. Só remarcar para outro dia (no fuso do compromisso) as apaga.
  const mover = (id: string, intervalo: string) =>
    pool.query(
      `update calendar_appointments set starts_at=starts_at+interval '${intervalo}', ends_at=ends_at+interval '${intervalo}' where id=$1`,
      [id],
    );
  const SP = "America/Sao_Paulo";
  const hojeEmSP = (hora: string) =>
    `((now() at time zone '${SP}')::date::timestamp + interval '${hora}') at time zone '${SP}'`;

  it("remarcar para outro dia apaga as três marcas", async () => {
    const id = await compromisso(await paciente());
    expect(await chegou(id, 1)).toBe("marcado");
    expect(await atender(id)).toBe("em_atendimento");
    await mover(id, "1 day");
    expect(await marcas(id)).toMatchObject({ arrived_at: null, arrived_user_id: null, attending_at: null, revision: 2 });
  });

  it("mudar o horário no mesmo dia mantém Chegou e Em atendimento; a presença confirmada (0441) cai", async () => {
    const id = await compromisso(await paciente());
    expect(await chegou(id, 1)).toBe("marcado");
    expect(await atender(id)).toBe("em_atendimento");
    const confirmar = "select fn_appointment_patient_confirm($1,1,'equipe',null,$2) r";
    expect((await servico(confirmar, [id, RECEPCAO])).rows[0].r).toBe("confirmado");
    const presenca = "select patient_confirmed_at, patient_confirmed_source, patient_confirmed_user_id from calendar_appointments where id=$1";
    expect((await pool.query(presenca, [id])).rows[0].patient_confirmed_at).not.toBeNull();
    const antes = await marcas(id);
    await mover(id, "30 minutes");
    expect(await marcas(id)).toEqual({ ...antes, revision: 2 });
    expect((await pool.query(presenca, [id])).rows[0]).toEqual({
      patient_confirmed_at: null,
      patient_confirmed_source: null,
      patient_confirmed_user_id: null,
    });
  });

  it("23h30 → 0h30 em São Paulo é outro dia, mesmo caindo na mesma data UTC: apaga", async () => {
    const id = await compromisso(await paciente(), hojeEmSP("23 hours 30 minutes"), "confirmed", ORG, SP);
    expect(await chegou(id, 1)).toBe("marcado");
    expect(await atender(id)).toBe("em_atendimento");
    await mover(id, "1 hour");
    const { rows } = await pool.query(
      `select (starts_at at time zone 'UTC')::date = ((starts_at - interval '1 hour') at time zone 'UTC')::date mesma_utc
       from calendar_appointments where id=$1`,
      [id],
    );
    expect(rows[0].mesma_utc, "o caso só prova algo se as duas pontas caem no mesmo dia UTC").toBe(true);
    expect(await marcas(id)).toMatchObject({ arrived_at: null, arrived_user_id: null, attending_at: null, revision: 2 });
  });

  it("9h → 21h30 em São Paulo é o mesmo dia, mesmo virando a data UTC: mantém", async () => {
    const id = await compromisso(await paciente(), hojeEmSP("9 hours"), "confirmed", ORG, SP);
    expect(await chegou(id, 1)).toBe("marcado");
    expect(await atender(id)).toBe("em_atendimento");
    const antes = await marcas(id);
    await mover(id, "12 hours 30 minutes");
    expect(await marcas(id)).toEqual({ ...antes, revision: 2 });
  });

  it("mudar só o fuso não apaga as marcas (a data só é comparada quando o horário muda)", async () => {
    // 23h30 de hoje em São Paulo é amanhã em UTC: se o fuso trocado contasse, as marcas cairiam.
    const id = await compromisso(await paciente(), hojeEmSP("23 hours 30 minutes"), "confirmed", ORG, SP);
    expect(await chegou(id, 1)).toBe("marcado");
    expect(await atender(id)).toBe("em_atendimento");
    const antes = await marcas(id);
    await pool.query("update calendar_appointments set time_zone='UTC' where id=$1", [id]);
    expect(await marcas(id)).toEqual(antes);
  });

  it("fuso que o Postgres não conhece não derruba o UPDATE: a remarcação usa o fuso de reserva", async () => {
    // time_zone não tem CHECK (a validação é do Intl): um nome gravado que o Postgres não
    // reconhece não pode travar toda escrita da linha.
    for (const fuso of ["Fuso/Inexistente", ""]) {
      const id = await compromisso(await paciente(), hojeEmSP("9 hours"), "confirmed", ORG, SP);
      expect(await chegou(id, 1)).toBe("marcado");
      expect(await atender(id)).toBe("em_atendimento");
      await pool.query("update calendar_appointments set time_zone=$2 where id=$1", [id, fuso]);
      await pool.query("update calendar_appointments set description='Obs' where id=$1", [id]);
      const antes = await marcas(id);
      await mover(id, "30 minutes");
      expect(await marcas(id), `fuso ${JSON.stringify(fuso)}: mesmo dia em São Paulo, ficam`).toEqual({ ...antes, revision: 2 });
      await mover(id, "1 day");
      expect(await marcas(id), `fuso ${JSON.stringify(fuso)}: outro dia, caem`).toMatchObject({
        arrived_at: null,
        arrived_user_id: null,
        attending_at: null,
        revision: 3,
      });
    }
  });

  it("a marca já gravada fica depois de Realizado (vira histórico)", async () => {
    const id = await compromisso(await paciente(), "now()-interval '10 minutes'");
    await chegou(id, 1);
    await atender(id);
    await servico("select fn_appointment_complete_by_integration($1,$2,1)", [ORG, id]);
    const depois = await marcas(id);
    expect(depois.status).toBe("completed");
    expect(depois.arrived_at).not.toBeNull();
    expect(depois.attending_at).not.toBeNull();
  });

  it("só as funções gravam: sessão e service_role direta são recusadas, mesmo com a marca", async () => {
    const id = await compromisso(await paciente());
    const direto = "update calendar_appointments set arrived_at=now(), arrived_user_id=$2 where id=$1";
    await expect(como("authenticated", RECEPCAO, direto, [id, RECEPCAO])).rejects.toThrow(/arrival_rpc_only/);
    await expect(como("authenticated", RECEPCAO, direto, [id, RECEPCAO], true)).rejects.toThrow(/arrival_rpc_only/);
    await expect(servico(direto, [id, RECEPCAO])).rejects.toThrow(/arrival_rpc_only/);
    await expect(servico("update calendar_appointments set attending_at=now() where id=$1", [id])).rejects.toThrow(/arrival_rpc_only/);
  });

  it("compromisso não nasce com chegada", async () => {
    const contato = await paciente();
    await expect(
      pool.query(
        `insert into calendar_appointments(organization_id,contact_id,title,starts_at,ends_at,status,arrived_at)
         values($1,$2,'Consulta',now()+interval '1 hour',now()+interval '90 minutes','confirmed',now())`,
        [ORG, contato],
      ),
    ).rejects.toThrow(/arrival_rpc_only/);
  });

  it("apagar a pessoa que marcou não trava: o SET NULL da FK passa e a marca fica", async () => {
    const id = await compromisso(await paciente());
    const pessoa = randomUUID();
    await pool.query("insert into auth.users(id,email) values($1,$2)", [pessoa, `${pessoa}@invariant.test`]);
    await pool.query("insert into user_organizations(user_id,organization_id,role,accepted_at) values($1,$2,'agent',now())", [pessoa, ORG]);
    expect(await chegou(id, 1, true, pessoa)).toBe("marcado");
    await pool.query("delete from auth.users where id=$1", [pessoa]);
    const depois = await marcas(id);
    expect(depois.arrived_user_id).toBeNull();
    expect(depois.arrived_at).not.toBeNull();
  });

  it("pessoa de fora da organização não marca; marcar sem pessoa é argumento inválido", async () => {
    const id = await compromisso(await paciente());
    const estranho = randomUUID();
    await pool.query("insert into auth.users(id,email) values($1,$2)", [estranho, `${estranho}@invariant.test`]);
    await expect(chegou(id, 1, true, estranho)).rejects.toThrow(/arrival_user_not_member/);
    await expect(chegou(id, 1, true, null)).rejects.toThrow(/arrival_invalid_args/);
  });

  it("membro revogado da organização não marca", async () => {
    const id = await compromisso(await paciente());
    const revogado = randomUUID();
    await pool.query("insert into auth.users(id,email) values($1,$2)", [revogado, `${revogado}@invariant.test`]);
    await pool.query(
      "insert into user_organizations(user_id,organization_id,role,accepted_at,revoked_at) values($1,$2,'agent',now(),now())",
      [revogado, ORG],
    );
    await expect(chegou(id, 1, true, revogado)).rejects.toThrow(/arrival_user_not_member/);
    expect((await marcas(id)).arrived_at).toBeNull();
  });

  it("suporte com escrita liberada nesta organização marca; só leitura, outra organização e estranho não", async () => {
    // O acompanhamento da plataforma passa no requireRole('agent') da rota sem ser membro;
    // a função tem de aceitar o mesmo suporte, e só ele (fn_support_callback_write_allowed).
    const contato = await paciente();
    const comEscrita = await compromisso(contato);
    expect(await chegou(comEscrita, 1, true, await suporte("full"))).toBe("marcado");

    const soLeitura = await compromisso(contato);
    await expect(chegou(soLeitura, 1, true, await suporte("support_readonly"))).rejects.toThrow(/arrival_user_not_member/);
    const deOutra = await compromisso(contato);
    await expect(chegou(deOutra, 1, true, await suporte("full", OUTRA_ORG))).rejects.toThrow(/arrival_user_not_member/);
    const estranho = randomUUID();
    await pool.query("insert into auth.users(id,email) values($1,$2)", [estranho, `${estranho}@invariant.test`]);
    await expect(chegou(soLeitura, 1, true, estranho)).rejects.toThrow(/arrival_user_not_member/);
    expect((await marcas(soLeitura)).arrived_at).toBeNull();
    expect((await marcas(deOutra)).arrived_at).toBeNull();
  });

  it("sessão de suporte velha esquecida aberta não trava quem tem outra sessão válida", async () => {
    const contato = await paciente();
    const comVelha = await suporte("full");
    await sessaoEsquecida(comVelha);
    expect(await chegou(await compromisso(contato), 1, true, comVelha)).toBe("marcado");

    // Só com a esquecida (admin da plataforma, sem sessão válida), não marca.
    const soVelha = randomUUID();
    await pool.query("insert into auth.users(id,email) values($1,$2)", [soVelha, `${soVelha}@invariant.test`]);
    await pool.query(
      "insert into platform_admins(user_id,granted_by,scope,mfa_required,reason) values($1,$1,'full',false,'Teste')",
      [soVelha],
    );
    await sessaoEsquecida(soVelha);
    const id = await compromisso(contato);
    await expect(chegou(id, 1, true, soVelha)).rejects.toThrow(/arrival_user_not_member/);
    expect((await marcas(id)).arrived_at).toBeNull();
  });

  it("fuso que o Postgres não conhece: 'hoje' é o dia de São Paulo, sem erro", async () => {
    for (const fuso of ["Fuso/Inexistente", ""]) {
      const contato = await paciente();
      const hoje = await compromisso(contato, hojeEmSP("9 hours"), "confirmed", ORG, fuso);
      expect(await chegou(hoje, 1), `fuso ${JSON.stringify(fuso)}`).toBe("marcado");
      const amanha = await compromisso(contato, hojeEmSP("33 hours"), "confirmed", ORG, fuso);
      expect(await chegou(amanha, 1), `fuso ${JSON.stringify(fuso)}, amanhã`).toBe("nao_se_aplica");
    }
  });

  it("Em atendimento recusa sessão de usuário", async () => {
    const id = await compromisso(await paciente());
    await chegou(id, 1);
    await expect(
      como("authenticated", RECEPCAO, "select fn_appointment_attending($1,$2)", [ORG, id]),
    ).rejects.toThrow(/permission denied|appointment_integration_only/);
  });

  it("trava o mutex do contato ANTES da linha, nas duas funções", async () => {
    for (const assinatura of [CHEGADA, ATENDIMENTO]) {
      const corpo = (await pool.query("select pg_get_functiondef($1::regprocedure) d", [assinatura])).rows[0].d as string;
      const mutex = corpo.indexOf("fn_service_lock(");
      expect(mutex, assinatura).toBeGreaterThan(-1);
      expect(mutex, assinatura).toBeLessThan(corpo.indexOf("for update"));
    }
  });

  it("anon e authenticated não executam; service_role executa", async () => {
    for (const assinatura of [CHEGADA, ATENDIMENTO]) {
      const { rows } = await pool.query(
        `select has_function_privilege('anon',$1,'execute') a, has_function_privilege('authenticated',$1,'execute') b,
                has_function_privilege('service_role',$1,'execute') s`,
        [assinatura],
      );
      expect(rows[0], assinatura).toEqual({ a: false, b: false, s: true });
    }
  });
});
