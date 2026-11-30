/**
 * "PAUSAR A IA" GRAVA NUMA INSTRUÇÃO SÓ — e não apaga ajuste de ninguém.
 *
 * `gravarPausaGeral` troca só `settings.atendimento.ia_pausada` com `jsonb_set`
 * e só grava quando o estado muda. A SABOTAGEM que este arquivo pega: voltar a
 * ler o `settings` inteiro, mesclar no app e regravar. Com isso, um ajuste
 * salvo entre a leitura e a gravação some sem erro (segundo caso), e dois
 * cliques ao mesmo tempo gravam e auditam duas vezes (terceiro caso).
 *
 * Roda só no CI e em `pnpm test:db` (precisa de Postgres).
 */
import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { lerPausaGeralDaIA } from "@/lib/ai/pausa-geral";
import { gravarPausaGeral } from "@/lib/ai/pausa-geral-pg";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 4,
});
const ORG = randomUUID();
const PAUSA = { desde: "2026-11-30T14:00:00.000Z", por_user_id: null, por_nome: "Gestora" };

const settings = async () =>
  (await pool.query<{ settings: Record<string, unknown> }>("select settings from organizations where id = $1", [ORG])).rows[0]!
    .settings;

beforeAll(async () => {
  await pool.query(
    "insert into organizations (id, slug, display_name, legal_name, settings) values ($1, $2, 'Pausa', 'Pausa', $3::jsonb)",
    [ORG, `pausa-${ORG.slice(0, 8)}`, JSON.stringify({ branding: { cor: "#123456" }, atendimento: { pausa_ia_resposta_humana_min: 30 } })],
  );
});
afterAll(async () => {
  await pool.query("delete from organizations where id = $1", [ORG]);
  await pool.end();
});

describe("gravarPausaGeral", () => {
  it("pausa e religa trocando só a chave; pedir o estado que já vale não grava", async () => {
    expect(await gravarPausaGeral(pool, ORG, PAUSA)).toEqual({ mudou: true, antes: null });
    let s = await settings();
    expect(s.branding).toEqual({ cor: "#123456" });
    expect(s.atendimento).toEqual({ pausa_ia_resposta_humana_min: 30, ia_pausada: PAUSA });
    expect(lerPausaGeralDaIA(s)).toEqual(PAUSA);

    expect(await gravarPausaGeral(pool, ORG, { ...PAUSA, por_nome: "Outra" })).toEqual({ mudou: false, antes: null });
    expect(lerPausaGeralDaIA(await settings())?.por_nome).toBe("Gestora");

    expect(await gravarPausaGeral(pool, ORG, null)).toEqual({ mudou: true, antes: PAUSA });
    s = await settings();
    expect(s.atendimento).toEqual({ pausa_ia_resposta_humana_min: 30, ia_pausada: null });
    expect(await gravarPausaGeral(pool, ORG, null)).toEqual({ mudou: false, antes: null });
  });

  it("um ajuste salvo por outra tela ENQUANTO a pausa espera a linha sobrevive", async () => {
    const outro = await pool.connect();
    try {
      await outro.query("begin");
      await outro.query(
        `update organizations set settings = jsonb_set(settings, '{routing}', '{"modo":"fila"}'::jsonb, true) where id = $1`,
        [ORG],
      );
      // A pausa precisa da linha que a outra transação segura: espera o commit.
      const pausando = gravarPausaGeral(pool, ORG, PAUSA);
      await new Promise((r) => setTimeout(r, 150));
      await outro.query("commit");
      expect((await pausando).mudou).toBe(true);
    } finally {
      outro.release();
    }
    const s = await settings();
    expect(s.routing).toEqual({ modo: "fila" });
    expect(lerPausaGeralDaIA(s)).toEqual(PAUSA);
    await gravarPausaGeral(pool, ORG, null);
  });

  it("dois cliques ao mesmo tempo: uma gravação só (uma auditoria)", async () => {
    const r = await Promise.all([gravarPausaGeral(pool, ORG, PAUSA), gravarPausaGeral(pool, ORG, PAUSA)]);
    expect(r.filter((x) => x.mudou)).toHaveLength(1);
    await gravarPausaGeral(pool, ORG, null);
  });
});
