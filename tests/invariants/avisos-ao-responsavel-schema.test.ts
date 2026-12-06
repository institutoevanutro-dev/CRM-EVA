/**
 * Avisos ao responsável (migration 0456) — o que o schema garante.
 *
 * - isolamento entre duas organizações nas duas tabelas novas;
 * - authenticated só lê; anon nem lê; nenhum dos dois tem privilégio de escrita;
 * - o segundo fator vale nas duas tabelas já na instalação nova (`mfa_provada`);
 * - um responsável por assunto; uma tarefa por caso e uma por aviso (idempotência);
 * - só o serviço pendura a tarefa num caso ou num aviso;
 * - o WhatsApp de aviso é só dígitos; o erro do aviso é só código;
 * - LGPD: o título da tarefa acompanha o do caso (a anonimização reescreve o caso),
 *   e excluir o caso tira o título dele da tarefa;
 * - as funções dos gatilhos não são alcançáveis pela REST.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 3,
});
afterAll(() => pool.end());

const TABELAS_NOVAS = ["responsaveis_por_assunto", "avisos_ao_responsavel"];

const ORG = randomUUID();
const OUTRA = randomUUID();
const ADMIN = randomUUID();
const ADMIN_DA_OUTRA = randomUUID();
const CONTATO = randomUUID();
const CONVERSA = randomUUID();
const CONVERSA_DA_OUTRA = randomUUID();

async function como<T extends pg.QueryResultRow>(uid: string, sql: string, params: unknown[] = []) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: uid, role: "authenticated", aal: "aal1" }),
    ]);
    const r = await c.query<T>(sql, params);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

async function comoServico<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role service_role");
    const r = await c.query<T>(sql, params);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

async function comoAnon(sql: string) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role anon");
    return await c.query(sql);
  } finally {
    await c.query("rollback");
    c.release();
  }
}

async function novoCaso(org = ORG, conversa = CONVERSA): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, 'Pedido de receita', 'resumo', 'bloqueio', 'clinico') returning id`,
    [org, conversa],
  );
  return rows[0]!.id;
}

async function novaTarefa(org: string, titulo: string, caso: string | null = null): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    "insert into crm_tasks(organization_id, title, case_id) values ($1, $2, $3) returning id",
    [org, titulo, caso],
  );
  return rows[0]!.id;
}

async function tarefa(id: string) {
  const { rows } = await pool.query<{ title: string; case_id: string | null; aviso_id: string | null }>(
    "select title, case_id, aviso_id from crm_tasks where id = $1",
    [id],
  );
  return rows[0];
}

async function novoItemDaCentral(): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
     values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
    [ORG, CONTATO],
  );
  return rows[0]!.id;
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Avisos"],
    [OUTRA, "Outra"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  for (const [uid, org] of [
    [ADMIN, ORG],
    [ADMIN_DA_OUTRA, OUTRA],
  ]) {
    await pool.query("insert into auth.users(id,email) values($1,$2)", [uid, `${uid}@avisos.test`]);
    await pool.query(
      "insert into user_organizations(user_id,organization_id,role,accepted_at) values($1,$2,'admin',now())",
      [uid, org],
    );
    await pool.query(
      "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, 'padrao', $2)",
      [org, uid],
    );
    await pool.query(
      `insert into avisos_ao_responsavel(organization_id, origem, origem_id, responsavel_user_id, status)
       values ($1, 'caso', $2, $3, 'sem_whatsapp')`,
      [org, randomUUID(), uid],
    );
  }
  for (const [org, contato, conversa, telefone] of [
    [ORG, CONTATO, CONVERSA, "+5527990009901"],
    [OUTRA, randomUUID(), CONVERSA_DA_OUTRA, "+5527990009902"],
  ]) {
    const canal = randomUUID();
    await pool.query(
      `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
       values ($1, $2, 'waha', $3, 'WORKING', '\\x00'::bytea)`,
      [canal, org, `avisos-${canal.slice(0, 8)}`],
    );
    await pool.query(
      "insert into contacts(id, organization_id, name, phone_number) values ($1, $2, 'Vagner Fictício', $3)",
      [contato, org, telefone],
    );
    await pool.query(
      `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
       values ($1, $2, $3, $4, 'open', false)`,
      [conversa, org, contato, canal],
    );
  }
});

describe("avisos ao responsável — schema (0456)", () => {
  it("cada organização só lê as próprias linhas nas duas tabelas novas", async () => {
    for (const tabela of TABELAS_NOVAS) {
      const { rows } = await como<{ organization_id: string }>(ADMIN, `select organization_id from ${tabela}`);
      expect(rows.length, `${tabela}: a própria linha sumiu`).toBeGreaterThan(0);
      expect(new Set(rows.map((r) => r.organization_id)), `${tabela} vazou outra organização`).toEqual(new Set([ORG]));
    }
  });

  it("authenticated não escreve nas tabelas novas — quem escreve é o servidor", async () => {
    await expect(
      como(ADMIN, "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, 'clinico', $2)", [ORG, ADMIN]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      como(ADMIN, "update avisos_ao_responsavel set status = 'enviado' where organization_id = $1", [ORG]),
    ).rejects.toThrow(/permission denied/);
  });

  it("anon e authenticated não têm privilégio de escrita nenhum nas tabelas novas", async () => {
    const { rows } = await pool.query<{ alvo: string }>(
      `select t || ' ' || r || ' ' || p as alvo
         from unnest($1::text[]) t,
              unnest(array['anon', 'authenticated']) r,
              unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p
        where has_table_privilege(r, 'public.' || t, p)`,
      [TABELAS_NOVAS],
    );
    expect(rows.map((r) => r.alvo)).toEqual([]);
  });

  it("anon não lê nenhuma das tabelas novas", async () => {
    for (const tabela of TABELAS_NOVAS) {
      await expect(comoAnon(`select 1 from ${tabela}`), tabela).rejects.toThrow(/permission denied/);
    }
  });

  it("o segundo fator vale nas duas tabelas novas (mfa_provada restritiva)", async () => {
    const { rows } = await pool.query<{ tablename: string }>(
      `select tablename from pg_policies
        where policyname = 'mfa_provada' and permissive = 'RESTRICTIVE'
          and tablename in ('responsaveis_por_assunto', 'avisos_ao_responsavel')
        order by tablename`,
    );
    expect(rows.map((r) => r.tablename)).toEqual(["avisos_ao_responsavel", "responsaveis_por_assunto"]);
  });

  it("updated_at anda sozinho nas duas tabelas novas", async () => {
    for (const tabela of TABELAS_NOVAS) {
      await pool.query(`update ${tabela} set updated_at = '2000-01-01' where organization_id = $1`, [OUTRA]);
      await pool.query(`update ${tabela} set created_at = created_at where organization_id = $1`, [OUTRA]);
      const { rows } = await pool.query<{ mexeu: boolean }>(
        `select bool_and(updated_at > '2000-01-02') as mexeu from ${tabela} where organization_id = $1`,
        [OUTRA],
      );
      expect(rows[0]!.mexeu, tabela).toBe(true);
    }
  });

  it("um responsável por assunto em cada organização", async () => {
    await expect(
      pool.query("insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, 'padrao', $2)", [ORG, ADMIN]),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("uma tarefa por caso e uma por aviso; tarefa solta continua livre", async () => {
    const caso = await novoCaso();
    await pool.query("insert into crm_tasks(organization_id, title, case_id) values ($1, 'A', $2)", [ORG, caso]);
    await expect(
      pool.query("insert into crm_tasks(organization_id, title, case_id) values ($1, 'B', $2)", [ORG, caso]),
    ).rejects.toMatchObject({ code: "23505" });
    const item = await novoItemDaCentral();
    await pool.query("insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'H', $2)", [ORG, item]);
    await expect(
      pool.query("insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'H2', $2)", [ORG, item]),
    ).rejects.toMatchObject({ code: "23505" });
    await pool.query("insert into crm_tasks(organization_id, title) values ($1, 'solta 1'), ($1, 'solta 2')", [ORG]);
  });

  it("a sessão não pendura tarefa em caso nem em aviso, nem troca o vínculo; o serviço pode", async () => {
    const caso = await novoCaso();
    const outroCaso = await novoCaso();
    const item = await novoItemDaCentral();
    const NEGADO = /crm_tasks_vinculo_so_do_servico/;

    // A sessão cria e edita tarefa solta: a recusa abaixo é a guarda, não a RLS.
    const { rows: solta } = await como<{ id: string }>(
      ADMIN,
      "insert into crm_tasks(organization_id, title) values ($1, 'da sessão') returning id",
      [ORG],
    );
    await expect(
      como(ADMIN, "insert into crm_tasks(organization_id, title, case_id) values ($1, 'X', $2)", [ORG, caso]),
    ).rejects.toThrow(NEGADO);
    await expect(
      como(ADMIN, "insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'X', $2)", [ORG, item]),
    ).rejects.toThrow(NEGADO);
    await expect(
      como(ADMIN, "update crm_tasks set case_id = $2 where id = $1", [solta[0]!.id, caso]),
    ).rejects.toThrow(NEGADO);
    await expect(
      como(ADMIN, "update crm_tasks set aviso_id = $2 where id = $1", [solta[0]!.id, item]),
    ).rejects.toThrow(NEGADO);

    // O serviço pendura e troca.
    const { rows: doServico } = await comoServico<{ id: string }>(
      "insert into crm_tasks(organization_id, title, case_id, aviso_id) values ($1, 'do serviço', $2, $3) returning id",
      [ORG, caso, item],
    );
    await comoServico("update crm_tasks set case_id = $2 where id = $1", [doServico[0]!.id, outroCaso]);
    expect((await tarefa(doServico[0]!.id))!.case_id).toBe(outroCaso);

    // A sessão edita a tarefa vinculada sem mexer no vínculo, mas não o tira.
    const { rowCount } = await como(ADMIN, "update crm_tasks set title = 'renomeada' where id = $1", [doServico[0]!.id]);
    expect(rowCount).toBe(1);
    await expect(
      como(ADMIN, "update crm_tasks set case_id = null where id = $1", [doServico[0]!.id]),
    ).rejects.toThrow(NEGADO);
    expect(await tarefa(doServico[0]!.id)).toEqual({ title: "renomeada", case_id: outroCaso, aviso_id: item });
  });

  it("o WhatsApp de aviso é só dígitos", async () => {
    await expect(
      pool.query("update user_organizations set whatsapp_avisos = '(27) 99000-2201' where user_id = $1", [ADMIN]),
    ).rejects.toMatchObject({ code: "23514" });
    await pool.query("update user_organizations set whatsapp_avisos = '5527990002201' where user_id = $1", [ADMIN]);
  });

  it("o erro do aviso é só código, nunca texto livre", async () => {
    await expect(
      pool.query("update avisos_ao_responsavel set erro = 'o paciente Vagner não respondeu' where organization_id = $1", [ORG]),
    ).rejects.toMatchObject({ code: "23514" });
    await pool.query("update avisos_ao_responsavel set erro = 'envio_falhou' where organization_id = $1", [ORG]);
  });

  it("o título da tarefa acompanha o do caso — e só o da tarefa daquele caso", async () => {
    const caso = await novoCaso();
    const daqui = await novaTarefa(ORG, "Pedido de receita", caso);
    const deOutroCaso = await novaTarefa(ORG, "Pedido de receita", await novoCaso());
    const daOutraOrg = await novaTarefa(OUTRA, "Pedido de receita", await novoCaso(OUTRA, CONVERSA_DA_OUTRA));

    await pool.query("update agent_cases set title = 'Cliente Anonimizado #abcd1234' where id = $1", [caso]);

    expect((await tarefa(daqui))!.title).toBe("Cliente Anonimizado #abcd1234");
    expect((await tarefa(deOutroCaso))!.title).toBe("Pedido de receita");
    expect((await tarefa(daOutraOrg))!.title).toBe("Pedido de receita");
  });

  it("excluir o caso não deixa o título dele na tarefa — a tarefa fica, sem o vínculo", async () => {
    const caso = await novoCaso();
    const outroCaso = await novoCaso();
    const daqui = await novaTarefa(ORG, "Pedido de receita", caso);
    const deOutroCaso = await novaTarefa(ORG, "Pedido de receita", outroCaso);

    await pool.query("delete from agent_cases where id = $1", [caso]);

    expect(await tarefa(daqui)).toEqual({ title: "Atendimento excluído", case_id: null, aviso_id: null });
    expect(await tarefa(deOutroCaso)).toEqual({ title: "Pedido de receita", case_id: outroCaso, aviso_id: null });
  });

  it("as funções dos gatilhos não são alcançáveis pela REST", async () => {
    for (const fn of [
      "fn_tarefa_acompanha_titulo_do_caso()",
      "fn_tarefa_do_caso_excluido()",
      "fn_crm_tasks_vinculo_so_do_servico()",
    ]) {
      for (const papel of ["anon", "authenticated"]) {
        const { rows } = await pool.query<{ pode: boolean }>(
          "select has_function_privilege($1, $2, 'execute') as pode",
          [papel, `public.${fn}`],
        );
        expect(rows[0]!.pode, `${papel} → ${fn}`).toBe(false);
      }
    }
  });
});
