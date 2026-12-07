import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { seedGov, GOV_AGENT_A as atendente, GOV_ORG as org, GOV_CONV_UNASSIGNED as conv } from "./gov-helpers";

/**
 * A DATA DE RESOLUÇÃO DO AVISO ACOMPANHA O ESTADO — PARA QUALQUER ESCRITOR.
 *
 * Quem lê `agent_inbox_items.resolved_at` é o relatório de dados do titular
 * (LGPD), que escreve "Resolvido em" quando a coluna está preenchida. Até a
 * migration 0457 a data dependia de cada escritor lembrar: uma função do banco
 * (`fn_routing_assignment_changed`) e oito pontos do TypeScript resolviam sem
 * gravá-la, e `fn_routing_unassigned_notice` reabria o aviso sem limpá-la — o
 * relatório saía "Aberto · Resolvido em…".
 *
 * Havia um segundo leitor, `workers/rag-indexer.ts`, que tomava `resolved_at is
 * null` por "aviso aberto". Ele passou a perguntar pelo estado; quem o vigia é
 * `tests/unit/rag-indexer-aviso-resolvido-nao-bloqueia.test.ts`.
 *
 * Por que aqui e não em tests/unit: a regra mora num gatilho. Um dublê devolve
 * o que o teste mandou; só um Postgres com o `baseline.sql` aplicado diz se o
 * gatilho existe, se dispara no `on conflict do update` e se a cura do apêndice
 * roda duas vezes sem estragar nada.
 */
const pool = new Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT}/postgres`,
  max: 3,
});
const query = (text: string, args: unknown[] = []) => pool.query(text, args);

type Linha = { status: string; resolved_at: Date | null };
type Campos = { status?: string; resolved_at?: string | null };

const ROTULO = "-- ---- a data de resolução do aviso acompanha o estado (migration 0457) ----";

/** O texto que o `update.sh` de quem já instalou reaplica: lido do baseline, não copiado para cá. */
function blocoDoBaseline(): string {
  const baseline = readFileSync(join(process.cwd(), "supabase", "baseline.sql"), "utf8");
  const inicio = baseline.indexOf(ROTULO);
  if (inicio === -1) throw new Error("o bloco da 0457 não está no baseline.sql");
  return baseline.slice(inicio, baseline.indexOf("\n-- ---- fim:", inicio));
}

let n = 0;
const INSERIR =
  "insert into agent_inbox_items(organization_id,kind,severity,title,status,resolved_at) values($1,'other','warn',$2,$3,$4) returning id";

async function aviso(campos: Campos = {}): Promise<string> {
  const r = await query(INSERIR, [org, `Aviso ${++n}`, campos.status ?? "open", campos.resolved_at ?? null]);
  return r.rows[0].id;
}

/** A linha como um banco de antes da 0457 a guardava: gravada sem gatilho nenhum. */
async function avisoLegado(campos: Campos): Promise<string> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local session_replication_role = replica");
    const r = await c.query(INSERIR, [org, `Aviso antigo ${++n}`, campos.status, campos.resolved_at ?? null]);
    await c.query("commit");
    return r.rows[0].id;
  } catch (erro) {
    await c.query("rollback");
    throw erro;
  } finally {
    c.release();
  }
}

/** Uma escrita com o papel que o PostgREST assume; para `authenticated`, com o JWT de um atendente da organização. */
async function escreverComo(papel: "service_role" | "authenticated", comando: string, args: unknown[]) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query(`set local role ${papel}`);
    if (papel === "authenticated") {
      await c.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: atendente, role: "authenticated", aal: "aal1" }),
      ]);
    }
    const r = await c.query(comando, args);
    await c.query("commit");
    return r.rows;
  } catch (erro) {
    await c.query("rollback");
    throw erro;
  } finally {
    c.release();
  }
}

const ler = async (id: string): Promise<Linha> =>
  (await query("select status, resolved_at from agent_inbox_items where id=$1", [id])).rows[0];

const semResponsavel = async (): Promise<Linha> =>
  (
    await query(
      "select status, resolved_at from agent_inbox_items where organization_id=$1 and ref_id=$2 and kind='routing_unassigned'",
      [org, conv],
    )
  ).rows[0];

// Só a conversa que este arquivo usa, e de volta ao que a semente gravou: o
// `seedGov` é `on conflict do nothing`, não conserta o que um teste deixou.
const conversaComoASemente = () =>
  query(
    "update conversations set assigned_to_user_id=null,assignee_kind=null,status='open' where organization_id=$1 and id=$2",
    [org, conv],
  );

beforeAll(() => seedGov());
afterAll(async () => {
  await conversaComoASemente();
  await pool.end();
});
beforeEach(async () => {
  await query("delete from agent_inbox_items where organization_id=$1", [org]);
  await conversaComoASemente();
});

describe("a data segue o estado, escreva quem escrever", () => {
  it("resolver sem dizer quando grava a data", async () => {
    const id = await aviso();
    await query("update agent_inbox_items set status='resolved' where id=$1", [id]);
    expect((await ler(id)).resolved_at).toBeInstanceOf(Date);
  });

  it("a escrita do aplicativo (service_role) passa pelo gatilho", async () => {
    const id = await aviso();
    await escreverComo("service_role", "update agent_inbox_items set status='resolved' where id=$1", [id]);
    expect((await ler(id)).resolved_at).toBeInstanceOf(Date);
  });

  // Disparar um gatilho não pede EXECUTE a quem escreve na tabela. `authenticated`
  // é o papel de quem resolve pela Central, e é dele que a função está revogada.
  it("quem não pode chamar a função (authenticated) resolve pela RLS e ganha a data", async () => {
    const id = await aviso();
    const { rows } = await query(
      "select has_function_privilege('authenticated','public.fn_agent_inbox_resolved_at()','execute') as pode",
    );
    expect(rows[0].pode).toBe(false);

    const escritas = await escreverComo(
      "authenticated",
      "update agent_inbox_items set status='resolved' where id=$1 returning resolved_at",
      [id],
    );

    // Uma linha: a RLS deixou o atendente escrever. Zero seria este teste medindo nada.
    expect(escritas).toHaveLength(1);
    expect(escritas[0].resolved_at).toBeInstanceOf(Date);
  });

  it.each(["open", "ack"])("voltar para %s limpa a data", async (estado) => {
    const id = await aviso();
    await query("update agent_inbox_items set status='resolved', resolved_at=now() where id=$1", [id]);
    await query("update agent_inbox_items set status=$2 where id=$1", [id, estado]);
    expect(await ler(id)).toEqual({ status: estado, resolved_at: null });
  });

  it("resolver de novo sem dizer quando mantém a data que já tinha", async () => {
    const id = await aviso();
    await query("update agent_inbox_items set status='resolved', resolved_at='2026-12-01T10:00:00Z' where id=$1", [id]);
    await query("update agent_inbox_items set status='resolved' where id=$1", [id]);
    expect((await ler(id)).resolved_at?.toISOString()).toBe("2026-12-01T10:00:00.000Z");
  });

  // Duas abas, dois caminhos: quem RESOLVE um aviso já resolvido escreve o estado,
  // e a data que vier junto não desloca a primeira.
  it("resolver de novo mandando outra data não muda a data: a primeira vale", async () => {
    const id = await aviso();
    await query("update agent_inbox_items set status='resolved', resolved_at='2026-12-01T10:00:00Z' where id=$1", [id]);
    await query("update agent_inbox_items set status='resolved', resolved_at=now() where id=$1", [id]);
    expect((await ler(id)).resolved_at?.toISOString()).toBe("2026-12-01T10:00:00.000Z");
  });

  // Quem escreve SÓ a data está corrigindo, não resolvendo: o gatilho não engole a
  // correção. É a forma do semeador de `lgpd-caso-anonimiza.test.ts` (nasce
  // resolvido, a data vem num segundo comando) e de qualquer conserto de dados.
  it("num aviso já resolvido, a data escrita sozinha, de propósito, é obedecida", async () => {
    const id = await aviso({ status: "resolved" });
    await query("update agent_inbox_items set resolved_at='2026-01-15T12:00:00Z' where id=$1", [id]);
    expect((await ler(id)).resolved_at?.toISOString()).toBe("2026-01-15T12:00:00.000Z");
  });

  it("num aviso aberto, a data escrita sozinha não fica", async () => {
    const id = await aviso();
    await query("update agent_inbox_items set resolved_at=now() where id=$1", [id]);
    expect(await ler(id)).toEqual({ status: "open", resolved_at: null });
  });

  it("nasce aberto sem data, mesmo que o escritor mande uma", async () => {
    const id = await aviso({ status: "open", resolved_at: "2026-12-01T10:00:00Z" });
    expect(await ler(id)).toEqual({ status: "open", resolved_at: null });
  });

  it.each([
    ["corrigir o texto", "update agent_inbox_items set body='texto corrigido' where id=$1"],
    ["resolver de novo sem dizer quando", "update agent_inbox_items set status='resolved' where id=$1"],
  ])("aviso antigo, resolvido sem data: %s não inventa data", async (_nome, comando) => {
    const id = await avisoLegado({ status: "resolved", resolved_at: null });
    await query(comando, [id]);
    expect((await ler(id)).resolved_at).toBeNull();
  });

  it("aviso antigo, resolvido sem data, recebe a data que um escritor mandar de propósito", async () => {
    const id = await avisoLegado({ status: "resolved", resolved_at: null });
    await query("update agent_inbox_items set status='resolved', resolved_at=coalesce(resolved_at,'2026-12-05T08:00:00Z') where id=$1", [id]);
    expect((await ler(id)).resolved_at?.toISOString()).toBe("2026-12-05T08:00:00.000Z");
  });
});

describe("o aviso de conversa sem responsável, quando o sistema o reabre", () => {
  it("volta aberto e sem data; resolvido pelo fim da conversa, ganha data", async () => {
    await query("select fn_routing_unassigned_notice($1,$2,'no_eligible')", [org, conv]);
    // A equipe resolve pela Central: o lote e o "Marcar resolvido" gravam a data.
    await query(
      "update agent_inbox_items set status='resolved', resolved_at=now() where organization_id=$1 and ref_id=$2 and kind='routing_unassigned'",
      [org, conv],
    );
    // A conversa continua sem responsável: a distribuição tenta de novo e reabre.
    await query("select fn_routing_unassigned_notice($1,$2,'no_eligible')", [org, conv]);
    expect(await semResponsavel()).toEqual({ status: "open", resolved_at: null });

    // A conversa sai da fila: o gatilho dela resolve o aviso sem dizer quando.
    await query("update conversations set status='closed' where organization_id=$1 and id=$2", [org, conv]);
    const fim = await semResponsavel();
    expect(fim.status).toBe("resolved");
    expect(fim.resolved_at).toBeInstanceOf(Date);
  });
});

describe("quem atualiza: o apêndice cura o que já estava contraditório", () => {
  it("aberto com data perde a data, resolvido mantém a sua, e o bloco roda duas vezes", async () => {
    const aberto = await avisoLegado({ status: "open", resolved_at: "2026-11-30T12:00:00Z" });
    const visto = await avisoLegado({ status: "ack", resolved_at: "2026-11-30T12:00:00Z" });
    const resolvido = await avisoLegado({ status: "resolved", resolved_at: "2026-11-30T12:00:00Z" });
    const semData = await avisoLegado({ status: "resolved", resolved_at: null });

    const bloco = blocoDoBaseline();
    await query(bloco);
    await query(bloco);

    expect(await ler(aberto)).toEqual({ status: "open", resolved_at: null });
    expect(await ler(visto)).toEqual({ status: "ack", resolved_at: null });
    expect((await ler(resolvido)).resolved_at?.toISOString()).toBe("2026-11-30T12:00:00.000Z");
    // Sem data continua sem: não há de onde tirar a verdadeira.
    expect(await ler(semData)).toEqual({ status: "resolved", resolved_at: null });
  });
});
