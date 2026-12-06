/**
 * Avisos ao responsável (migration 0456) — o que o schema garante.
 *
 * - isolamento entre duas organizações nas duas tabelas novas;
 * - authenticated só lê; anon nem lê;
 * - um responsável por assunto; uma tarefa por caso e uma por aviso (idempotência);
 * - o WhatsApp de aviso é só dígitos;
 * - LGPD: o título da tarefa acompanha o do caso (a anonimização reescreve o caso);
 * - a função do gatilho não é alcançável pela REST.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 3,
});
afterAll(() => pool.end());

const ORG = randomUUID();
const OUTRA = randomUUID();
const ADMIN = randomUUID();
const ADMIN_DA_OUTRA = randomUUID();
const CANAL = randomUUID();
const CONTATO = randomUUID();
const CONVERSA = randomUUID();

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

async function novoCaso(): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, 'Pedido de receita', 'resumo', 'bloqueio', 'clinico') returning id`,
    [ORG, CONVERSA],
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
  await pool.query(
    `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
     values ($1, $2, 'waha', $3, 'WORKING', '\\x00'::bytea)`,
    [CANAL, ORG, `avisos-${CANAL.slice(0, 8)}`],
  );
  await pool.query(
    "insert into contacts(id, organization_id, name, phone_number) values ($1, $2, 'Vagner Fictício', '+5527990009901')",
    [CONTATO, ORG],
  );
  await pool.query(
    `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1, $2, $3, $4, 'open', false)`,
    [CONVERSA, ORG, CONTATO, CANAL],
  );
});

describe("avisos ao responsável — schema (0456)", () => {
  it("cada organização só lê as próprias linhas nas duas tabelas novas", async () => {
    for (const tabela of ["responsaveis_por_assunto", "avisos_ao_responsavel"]) {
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

  it("anon não lê a fila de avisos", async () => {
    await expect(comoAnon("select 1 from avisos_ao_responsavel")).rejects.toThrow(/permission denied/);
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
    const { rows } = await pool.query<{ id: string }>(
      `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
       values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
      [ORG, CONTATO],
    );
    await pool.query("insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'H', $2)", [ORG, rows[0]!.id]);
    await expect(
      pool.query("insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'H2', $2)", [ORG, rows[0]!.id]),
    ).rejects.toMatchObject({ code: "23505" });
    await pool.query("insert into crm_tasks(organization_id, title) values ($1, 'solta 1'), ($1, 'solta 2')", [ORG]);
  });

  it("o WhatsApp de aviso é só dígitos", async () => {
    await expect(
      pool.query("update user_organizations set whatsapp_avisos = '(27) 99000-2201' where user_id = $1", [ADMIN]),
    ).rejects.toMatchObject({ code: "23514" });
    await pool.query("update user_organizations set whatsapp_avisos = '5527990002201' where user_id = $1", [ADMIN]);
  });

  it("o título da tarefa acompanha o do caso — anonimizar o caso anonimiza a tarefa", async () => {
    const caso = await novoCaso();
    const { rows } = await pool.query<{ id: string }>(
      "insert into crm_tasks(organization_id, title, case_id) values ($1, 'Pedido de receita', $2) returning id",
      [ORG, caso],
    );
    await pool.query("update agent_cases set title = 'Cliente Anonimizado #abcd1234' where id = $1", [caso]);
    const { rows: depois } = await pool.query<{ title: string }>("select title from crm_tasks where id = $1", [rows[0]!.id]);
    expect(depois[0]!.title).toBe("Cliente Anonimizado #abcd1234");
  });

  it("a função do gatilho não é alcançável pela REST", async () => {
    for (const papel of ["anon", "authenticated"]) {
      const { rows } = await pool.query<{ pode: boolean }>(
        "select has_function_privilege($1, 'public.fn_tarefa_acompanha_titulo_do_caso()', 'execute') as pode",
        [papel],
      );
      expect(rows[0]!.pode, papel).toBe(false);
    }
  });
});
