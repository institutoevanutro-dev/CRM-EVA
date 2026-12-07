/**
 * ATUALIZAR DEPOIS DE JUNTAR CONTATOS NÃO DÁ ERRO — provado re-aplicando o
 * `baseline.sql` INTEIRO, SEM `ON_ERROR_STOP`, que é o que o `update.sh` faz.
 *
 * ## O defeito (medido em produção em 07/12/2026, deploy 6.2.1)
 *
 * `fn_mesclar_contatos` deixa DE PROPÓSITO na lápide (contato com
 * `is_merged_into`) a conversa 1:1 que colidiria com a do principal no mesmo
 * `channel_session_id` (`uniq_conversations_1to1_per_contact_session`) e a conta
 * em `nao_repontado`. Os blocos das migrations 0027, 0122 e 0198 no baseline
 * repontam TODA conversa de lápide num `update` só, sem prever esse estado: o
 * `update` inteiro falhava (e era desfeito) a cada re-aplicação, com
 * `ERROR: duplicate key value violates unique constraint
 * "uniq_conversations_1to1_per_contact_session"` três vezes no log do update —
 * e as conversas de lápide que NÃO colidiam também ficavam para trás.
 *
 * ## O que se afirma
 *
 *   - zero `ERROR` na re-aplicação;
 *   - a conversa que colidiria continua na lápide (a mesma decisão da fusão);
 *   - a conversa de lápide que não colide vai para o principal;
 *   - duas lápides do mesmo principal no mesmo canal, sem conversa do principal
 *     nele: uma vai, a outra fica (mover as duas colidiria entre si).
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { sql } from "./psql-transporte";

const BASELINE = join(process.cwd(), "supabase", "baseline.sql");
const TEMPO_DE_UM_UPDATE = 300_000;

const ORG = "b1a70000-0000-4000-8000-000000000001";
const CANAL_1 = "b1a70000-0000-4000-8000-0000000000c1";
const CANAL_2 = "b1a70000-0000-4000-8000-0000000000c2";
const CANAL_3 = "b1a70000-0000-4000-8000-0000000000c3";
const PRINCIPAL = "b1a70000-0000-4000-8000-0000000000a0";
const LAPIDE = "b1a70000-0000-4000-8000-0000000000a1";
const LAPIDE_X = "b1a70000-0000-4000-8000-0000000000a2";
const LAPIDE_Y = "b1a70000-0000-4000-8000-0000000000a3";
const CONV_DO_PRINCIPAL = "b1a70000-0000-4000-8000-0000000000d0";
const CONV_QUE_COLIDE = "b1a70000-0000-4000-8000-0000000000d1";
const CONV_QUE_NAO_COLIDE = "b1a70000-0000-4000-8000-0000000000d2";
const CONV_X = "b1a70000-0000-4000-8000-0000000000d3";
const CONV_Y = "b1a70000-0000-4000-8000-0000000000d4";

/** Uma passada do `update.sh`: o arquivo inteiro, numa sessão, SEM `ON_ERROR_STOP`. */
function reaplicarComoOUpdate(): string {
  const psqlLocal = process.env.TEST_DB_PSQL;
  const container = process.env.TEST_DB_CONTAINER;
  const argsPsql = ["-q", "-f", "-"];
  const [bin, args] = psqlLocal
    ? [psqlLocal, [process.env.TEST_DB_CONN ?? "postgres://postgres@localhost/postgres", ...argsPsql]]
    : ["docker", ["exec", "-i", container as string, "psql", "-U", "postgres", "-d", "postgres", ...argsPsql]];

  const r = spawnSync(bin, args, {
    input: readFileSync(BASELINE),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  expect(r.error, "não consegui executar o psql").toBeUndefined();
  expect(r.status, `o psql saiu com erro:\n${r.stderr.slice(-2000)}`).toBe(0);
  return r.stderr;
}

const donoDa = (conv: string) =>
  sql(`select contact_id from public.conversations where id = '${conv}';`);

describe("re-aplicar o baseline com conversa deixada na lápide pela fusão", () => {
  beforeAll(() => {
    sql(`
      insert into public.organizations (id, slug, legal_name, display_name)
      values ('${ORG}', 'inv-conversa-na-lapide', 'Lapide LTDA', 'Lapide');
      insert into public.channel_sessions (id, organization_id, waha_session_name, webhook_secret_encrypted)
      values ('${CANAL_1}', '${ORG}', 'inv-lapide-1', '\\x00'::bytea),
             ('${CANAL_2}', '${ORG}', 'inv-lapide-2', '\\x00'::bytea),
             ('${CANAL_3}', '${ORG}', 'inv-lapide-3', '\\x00'::bytea);
      insert into public.contacts (id, organization_id, display_name)
      values ('${PRINCIPAL}', '${ORG}', 'Principal'),
             ('${LAPIDE}', '${ORG}', 'Lapide'),
             ('${LAPIDE_X}', '${ORG}', 'Lapide X'),
             ('${LAPIDE_Y}', '${ORG}', 'Lapide Y');
      insert into public.conversations (id, organization_id, contact_id, channel_session_id, status)
      values ('${CONV_DO_PRINCIPAL}', '${ORG}', '${PRINCIPAL}', '${CANAL_1}', 'open'),
             ('${CONV_QUE_COLIDE}', '${ORG}', '${LAPIDE}', '${CANAL_1}', 'open'),
             ('${CONV_QUE_NAO_COLIDE}', '${ORG}', '${LAPIDE}', '${CANAL_2}', 'open'),
             ('${CONV_X}', '${ORG}', '${LAPIDE_X}', '${CANAL_3}', 'open'),
             ('${CONV_Y}', '${ORG}', '${LAPIDE_Y}', '${CANAL_3}', 'open');
      update public.contacts set is_merged_into = '${PRINCIPAL}', merged_at = now()
       where id in ('${LAPIDE}', '${LAPIDE_X}', '${LAPIDE_Y}');
    `);
  });

  it(
    "zero erro; a conversa que colidiria fica na lápide e as outras vão para o principal",
    () => {
      // Ponto de partida: o estado que a fusão deixa — nada repontado ainda.
      expect(donoDa(CONV_QUE_COLIDE)).toBe(LAPIDE);
      expect(donoDa(CONV_QUE_NAO_COLIDE)).toBe(LAPIDE);

      const stderr = reaplicarComoOUpdate();

      const erros = stderr.split("\n").filter((l) => /\bERROR\b/.test(l));
      expect(erros, "o update.sh acusaria erro depois de juntar contatos").toEqual([]);

      expect(donoDa(CONV_DO_PRINCIPAL)).toBe(PRINCIPAL);
      expect(donoDa(CONV_QUE_COLIDE), "a conversa que colidiria tinha de ficar na lápide").toBe(LAPIDE);
      expect(donoDa(CONV_QUE_NAO_COLIDE), "a conversa de lápide que não colide não foi repontada").toBe(
        PRINCIPAL,
      );

      // Duas lápides, mesmo canal, principal sem conversa nele: uma vai, uma fica.
      const noCanal3 = sql(`
        select string_agg(contact_id::text, ',' order by contact_id)
          from public.conversations where id in ('${CONV_X}', '${CONV_Y}');
      `).split(",");
      expect(noCanal3.filter((c) => c === PRINCIPAL)).toHaveLength(1);
      expect(noCanal3.filter((c) => c === LAPIDE_X || c === LAPIDE_Y)).toHaveLength(1);
    },
    TEMPO_DE_UM_UPDATE,
  );
});
