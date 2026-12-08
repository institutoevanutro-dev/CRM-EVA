/**
 * O gestor vê o Histórico de alterações (migration 0458).
 *
 * A tela /app/audit e as rotas GET /api/v1/audit e /api/v1/audit/export já
 * aceitavam `manager`, mas leem pela sessão do usuário, e a policy
 * `audit_log_select` só entregava linha a `admin`: o gestor via a lista vazia.
 * Este arquivo prova a régua nova pela sessão simulada (`set local role
 * authenticated` + JWT), contando linhas:
 *   - gestor e administrador leem a própria organização, e só ela;
 *   - atendente, prestador e leitor continuam sem ler;
 *   - o super-admin da plataforma continua lendo;
 *   - o gestor continua sem escrever;
 *   - quem ATUALIZA de um banco com a policy antiga recebe a nova, e
 *     reaplicar não recria a policy (sem lock exclusivo à toa na tabela).
 *
 * É também a prova comportamental de `api_audit_log` que
 * `rls-completude-varredura.test.ts` cita em `PROVA_PROPRIA`.
 */
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 3,
});
afterAll(() => pool.end());

const RAIZ = join(__dirname, "..", "..");
const INICIO = "-- ---- o gestor vê o Histórico de alterações (migration 0458) ----\n";
const FIM = "-- ---- fim: o gestor vê o Histórico de alterações (migration 0458) ----\n";

function blocoDoBaseline(): string {
  const baseline = readFileSync(join(RAIZ, "supabase", "baseline.sql"), "utf-8");
  const i = baseline.indexOf(INICIO);
  const f = baseline.indexOf(FIM);
  expect(i, "o bloco da 0458 sumiu do apêndice do baseline").toBeGreaterThan(-1);
  expect(f, "o fim do bloco da 0458 sumiu do baseline").toBeGreaterThan(i);
  return baseline.slice(i + INICIO.length, f);
}

const ORG = randomUUID();
const OUTRA = randomUUID();
const ADMIN = randomUUID();
const GESTOR = randomUUID();
const ATENDENTE = randomUUID();
const PRESTADOR = randomUUID();
const LEITOR = randomUUID();
const GESTOR_DA_OUTRA = randomUUID();
const SUPER_ADMIN = randomUUID();

const ACAO_DA_ORG = `inv.0458.${ORG}`;
const ACAO_DA_OUTRA = `inv.0458.${OUTRA}`;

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

/** As linhas deste arquivo que `uid` enxerga, por organização. */
async function enxerga(uid: string): Promise<string[]> {
  const { rows } = await como<{ action: string }>(
    uid,
    "select action from api_audit_log where action in ($1, $2) order by action",
    [ACAO_DA_ORG, ACAO_DA_OUTRA],
  );
  return rows.map((r) => r.action);
}

async function policyAtual(): Promise<{ oid: number; qual: string }> {
  const { rows } = await pool.query<{ oid: number; qual: string }>(
    `select p.oid::int as oid, pg_get_expr(p.polqual, p.polrelid) as qual
       from pg_policy p
      where p.polname = 'audit_log_select'
        and p.polrelid = 'public.api_audit_log'::regclass`,
  );
  expect(rows, "audit_log_select tem de existir, e uma só").toHaveLength(1);
  return rows[0]!;
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Historico"],
    [OUTRA, "Vizinha"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  for (const [uid, org, papel] of [
    [ADMIN, ORG, "admin"],
    [GESTOR, ORG, "manager"],
    [ATENDENTE, ORG, "agent"],
    [PRESTADOR, ORG, "provider"],
    [LEITOR, ORG, "viewer"],
    [GESTOR_DA_OUTRA, OUTRA, "manager"],
  ]) {
    await pool.query("insert into auth.users(id,email) values($1,$2)", [uid, `${uid}@historico.test`]);
    await pool.query(
      "insert into user_organizations(user_id,organization_id,role,accepted_at) values($1,$2,$3,now())",
      [uid, org, papel],
    );
  }
  await pool.query("insert into auth.users(id,email) values($1,$2)", [SUPER_ADMIN, `${SUPER_ADMIN}@historico.test`]);
  await pool.query(
    "insert into platform_admins(user_id,granted_by,scope,mfa_required,reason) values($1,$1,'full',false,'Teste 0458')",
    [SUPER_ADMIN],
  );
  await pool.query(
    "insert into api_audit_log(organization_id, action, actor_user_id) values ($1, $2, $3), ($4, $5, $6)",
    [ORG, ACAO_DA_ORG, ADMIN, OUTRA, ACAO_DA_OUTRA, GESTOR_DA_OUTRA],
  );
});

describe("Histórico de alterações: quem lê (migration 0458)", () => {
  it("o gestor lê o histórico da própria organização, e só dela", async () => {
    expect(await enxerga(GESTOR)).toEqual([ACAO_DA_ORG]);
  });

  it("o administrador continua lendo a própria organização, e só ela", async () => {
    expect(await enxerga(ADMIN)).toEqual([ACAO_DA_ORG]);
  });

  it("atendente, prestador e leitor continuam sem ler", async () => {
    for (const uid of [ATENDENTE, PRESTADOR, LEITOR]) {
      expect(await enxerga(uid)).toEqual([]);
    }
  });

  it("o gestor da outra organização lê a dele e não a desta", async () => {
    expect(await enxerga(GESTOR_DA_OUTRA)).toEqual([ACAO_DA_OUTRA]);
  });

  it("o super-admin da plataforma continua lendo as duas", async () => {
    expect(await enxerga(SUPER_ADMIN)).toEqual([ACAO_DA_ORG, ACAO_DA_OUTRA].sort());
  });

  it("o gestor continua sem escrever no histórico", async () => {
    await expect(
      como(GESTOR, "insert into api_audit_log(organization_id, action) values ($1, 'inv.0458.escrita')", [ORG]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      como(GESTOR, "update api_audit_log set action = 'x' where organization_id = $1", [ORG]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      como(GESTOR, "delete from api_audit_log where organization_id = $1", [ORG]),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("Histórico de alterações: o apêndice do baseline (migration 0458)", () => {
  it("a migration e o apêndice do baseline são o mesmo texto", () => {
    const dir = join(RAIZ, "supabase", "migrations");
    const nome = readdirSync(dir).find((n) => n.includes("_0458_historico_visivel_ao_gestor"));
    expect(nome, "o arquivo da migration 0458 sumiu").toBeDefined();
    expect(blocoDoBaseline()).toBe(readFileSync(join(dir, nome!), "utf-8"));
  });

  it("quem ATUALIZA de um banco com a policy antiga recebe a do gestor", async () => {
    // O estado de quem instalou antes da 0458: a policy da Spec 01, só admin.
    await pool.query(`
      drop policy audit_log_select on public.api_audit_log;
      create policy audit_log_select on public.api_audit_log for select using (
        public.fn_is_platform_admin()
        or (organization_id in (select public.fn_user_org_ids())
            and public.fn_role_at_least(organization_id, 'admin'))
      );`);
    // Controle: com a policy antiga o gestor não lê nada (é o defeito).
    expect(await enxerga(GESTOR)).toEqual([]);

    await pool.query(blocoDoBaseline());

    expect(await enxerga(GESTOR)).toEqual([ACAO_DA_ORG]);
    expect(await enxerga(ATENDENTE)).toEqual([]);
    expect(await enxerga(GESTOR_DA_OUTRA)).toEqual([ACAO_DA_OUTRA]);
  });

  it("reaplicar o bloco não recria a policy (sem lock exclusivo à toa)", async () => {
    await pool.query(blocoDoBaseline());
    const antes = await policyAtual();
    expect(antes.qual).toContain("'manager'");
    expect(antes.qual).not.toContain("'admin'");

    await pool.query(blocoDoBaseline());
    const depois = await policyAtual();
    expect(depois.oid, "a segunda passada recriou a policy").toBe(antes.oid);
  });
});
