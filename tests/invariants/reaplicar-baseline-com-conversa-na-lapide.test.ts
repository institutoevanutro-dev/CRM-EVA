/**
 * ATUALIZAR DEPOIS DE JUNTAR CONTATOS NÃO DÁ ERRO — provado re-aplicando o
 * `baseline.sql` INTEIRO, SEM `ON_ERROR_STOP`, que é o que o `update.sh` faz.
 *
 * ## O defeito (medido em produção em 07/12/2026, deploy 6.2.1)
 *
 * `fn_mesclar_contatos` deixa DE PROPÓSITO na lápide (contato com
 * `is_merged_into`) o registro que colidiria com o do principal num índice único
 * — a conversa 1:1 no mesmo `channel_session_id`, a proposta pendente do mesmo
 * campo, o acompanhamento vivo — e o conta em `nao_repontado`. Os blocos das
 * migrations 0027, 0122 e 0198 no baseline repontam TUDO de lápide num `update`
 * só, sem prever esse estado: o `update` inteiro falhava (e era desfeito) a cada
 * re-aplicação, com `ERROR: duplicate key value violates unique constraint
 * "uniq_conversations_1to1_per_contact_session"` três vezes no log do update.
 *
 * ## O que se afirma
 *
 * Com o índice de conversas de pé (toda instalação de hoje):
 *   - zero `ERROR` na re-aplicação;
 *   - a conversa que colidiria continua na lápide; a que não colide vai para o
 *     principal; de duas lápides no mesmo canal sem conversa do principal nele,
 *     uma vai e a outra fica;
 *   - o mesmo para propostas pendentes (`uq_contact_field_proposals_uma_viva`);
 *   - acompanhamento (`idx_followup_enrollments_one_live`, quatro status vivos):
 *     `active` na lápide com `paused_manual` no principal é cancelado; duas
 *     lápides vivas sem nada no principal deixam UM vivo.
 *
 * Clone de antes da 0027 (sem o índice): a guarda não vale, e o bloco faz o que
 * a migration 0027 faz — reponta tudo e o B2 junta as conversas duplicadas.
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
const PRINCIPAL_2 = "b1a70000-0000-4000-8000-0000000000a4";
const LAPIDE_Z = "b1a70000-0000-4000-8000-0000000000a5";
const LAPIDE_W = "b1a70000-0000-4000-8000-0000000000a6";
const PRINCIPAL_3 = "b1a70000-0000-4000-8000-0000000000aa";
const LAPIDE_V = "b1a70000-0000-4000-8000-0000000000ab";
const CONV_DO_PRINCIPAL = "b1a70000-0000-4000-8000-0000000000d0";
const CONV_QUE_COLIDE = "b1a70000-0000-4000-8000-0000000000d1";
const CONV_QUE_NAO_COLIDE = "b1a70000-0000-4000-8000-0000000000d2";
const CONV_X = "b1a70000-0000-4000-8000-0000000000d3";
const CONV_Y = "b1a70000-0000-4000-8000-0000000000d4";
const PROP_DO_PRINCIPAL = "b1a70000-0000-4000-8000-0000000000b0";
const PROP_QUE_COLIDE = "b1a70000-0000-4000-8000-0000000000b1";
const PROP_QUE_NAO_COLIDE = "b1a70000-0000-4000-8000-0000000000b2";
const PROP_X = "b1a70000-0000-4000-8000-0000000000b3";
const PROP_Y = "b1a70000-0000-4000-8000-0000000000b4";
const VERSAO = "b1a70000-0000-4000-8000-0000000000f0";
const PONTEIRO = "b1a70000-0000-4000-8000-0000000000f1";
const ACOMP_PAUSADO_NO_PRINCIPAL = "b1a70000-0000-4000-8000-0000000000e0";
const ACOMP_ATIVO_NA_LAPIDE = "b1a70000-0000-4000-8000-0000000000e1";
const ACOMP_Z = "b1a70000-0000-4000-8000-0000000000e2";
const ACOMP_W = "b1a70000-0000-4000-8000-0000000000e3";
const ACOMP_ATIVO_NO_PRINCIPAL_3 = "b1a70000-0000-4000-8000-0000000000e4";
const ACOMP_PAUSADO_NA_LAPIDE_V = "b1a70000-0000-4000-8000-0000000000e5";

// Clone de antes da 0027: outra org, contatos duplicados ainda não fundidos.
const ORG_ANTIGA = "b1a70000-0000-4000-8000-000000000002";
const CANAL_ANTIGO = "b1a70000-0000-4000-8000-0000000000c9";
const CONTATO_ANTIGO = "b1a70000-0000-4000-8000-0000000000a8";
const CONTATO_NOVO = "b1a70000-0000-4000-8000-0000000000a9";
const CONV_ANTIGA = "b1a70000-0000-4000-8000-0000000000d8";
const CONV_NOVA = "b1a70000-0000-4000-8000-0000000000d9";
const MSG_ANTIGA = "b1a70000-0000-4000-8000-000000000098";
const MSG_NOVA = "b1a70000-0000-4000-8000-000000000099";

/** Uma passada do `update.sh`: o arquivo inteiro, numa sessão, SEM `ON_ERROR_STOP`. */
function reaplicarComoOUpdate(): string[] {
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
  return r.stderr.split("\n").filter((l) => /\bERROR\b/.test(l));
}

const donoDa = (conv: string) =>
  sql(`select contact_id from public.conversations where id = '${conv}';`);
const donoDaProposta = (p: string) =>
  sql(`select contact_id from public.contact_field_proposals where id = '${p}';`);
const acomp = (e: string) =>
  sql(`select contact_id || ':' || status from public.followup_enrollments where id = '${e}';`);

describe("re-aplicar o baseline com registros deixados na lápide pela fusão", () => {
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
             ('${LAPIDE_Y}', '${ORG}', 'Lapide Y'),
             ('${PRINCIPAL_2}', '${ORG}', 'Principal 2'),
             ('${LAPIDE_Z}', '${ORG}', 'Lapide Z'),
             ('${LAPIDE_W}', '${ORG}', 'Lapide W'),
             ('${PRINCIPAL_3}', '${ORG}', 'Principal 3'),
             ('${LAPIDE_V}', '${ORG}', 'Lapide V');
      insert into public.conversations (id, organization_id, contact_id, channel_session_id, status)
      values ('${CONV_DO_PRINCIPAL}', '${ORG}', '${PRINCIPAL}', '${CANAL_1}', 'open'),
             ('${CONV_QUE_COLIDE}', '${ORG}', '${LAPIDE}', '${CANAL_1}', 'open'),
             ('${CONV_QUE_NAO_COLIDE}', '${ORG}', '${LAPIDE}', '${CANAL_2}', 'open'),
             ('${CONV_X}', '${ORG}', '${LAPIDE_X}', '${CANAL_3}', 'open'),
             ('${CONV_Y}', '${ORG}', '${LAPIDE_Y}', '${CANAL_3}', 'open');
      insert into public.contact_field_proposals (id, organization_id, contact_id, campo, valor_proposto, expires_at)
      values ('${PROP_DO_PRINCIPAL}', '${ORG}', '${PRINCIPAL}', 'email', 'a@exemplo.test', now() + interval '7 days'),
             ('${PROP_QUE_COLIDE}', '${ORG}', '${LAPIDE}', 'email', 'b@exemplo.test', now() + interval '7 days'),
             ('${PROP_QUE_NAO_COLIDE}', '${ORG}', '${LAPIDE}', 'name', 'Fulano', now() + interval '7 days'),
             ('${PROP_X}', '${ORG}', '${LAPIDE_X}', 'birthdate', '1990-01-01', now() + interval '7 days'),
             ('${PROP_Y}', '${ORG}', '${LAPIDE_Y}', 'birthdate', '1991-01-01', now() + interval '7 days');
      insert into public.followup_flow_versions (id, organization_id, graph)
      values ('${VERSAO}', '${ORG}', '{"nodes":[],"edges":[]}');
      insert into public.followup_flow_pointers (id, organization_id, name, status, active_version_id)
      values ('${PONTEIRO}', '${ORG}', 'inv-lapide', 'active', '${VERSAO}');
      insert into public.followup_enrollments
        (id, organization_id, pointer_id, version_id, contact_id, current_node_id, status, next_eval_at)
      values ('${ACOMP_PAUSADO_NO_PRINCIPAL}', '${ORG}', '${PONTEIRO}', '${VERSAO}', '${PRINCIPAL}', 'inicio', 'paused_manual', null),
             ('${ACOMP_ATIVO_NA_LAPIDE}', '${ORG}', '${PONTEIRO}', '${VERSAO}', '${LAPIDE}', 'inicio', 'active', now()),
             ('${ACOMP_Z}', '${ORG}', '${PONTEIRO}', '${VERSAO}', '${LAPIDE_Z}', 'inicio', 'active', now()),
             ('${ACOMP_W}', '${ORG}', '${PONTEIRO}', '${VERSAO}', '${LAPIDE_W}', 'inicio', 'waiting_reply', now()),
             -- O pausado à mão do lado da LÁPIDE: a fusão o deixa lá quando o principal
             -- já tem um vivo, e sem cancelá-lo o repontamento estoura o índice de um vivo.
             ('${ACOMP_ATIVO_NO_PRINCIPAL_3}', '${ORG}', '${PONTEIRO}', '${VERSAO}', '${PRINCIPAL_3}', 'inicio', 'active', now()),
             ('${ACOMP_PAUSADO_NA_LAPIDE_V}', '${ORG}', '${PONTEIRO}', '${VERSAO}', '${LAPIDE_V}', 'inicio', 'paused_manual', null);
      update public.contacts set is_merged_into = '${PRINCIPAL}', merged_at = now()
       where id in ('${LAPIDE}', '${LAPIDE_X}', '${LAPIDE_Y}');
      update public.contacts set is_merged_into = '${PRINCIPAL_2}', merged_at = now()
       where id in ('${LAPIDE_Z}', '${LAPIDE_W}');
      update public.contacts set is_merged_into = '${PRINCIPAL_3}', merged_at = now()
       where id = '${LAPIDE_V}';
    `);
  });

  it(
    "zero erro; o que colidiria fica na lápide (ou é cancelado, se é acompanhamento) e o resto vai para o principal",
    () => {
      // Ponto de partida: o estado que a fusão deixa — nada repontado ainda.
      expect(donoDa(CONV_QUE_COLIDE)).toBe(LAPIDE);
      expect(donoDa(CONV_QUE_NAO_COLIDE)).toBe(LAPIDE);

      expect(reaplicarComoOUpdate(), "o update.sh acusaria erro depois de juntar contatos").toEqual([]);

      // Conversas.
      expect(donoDa(CONV_DO_PRINCIPAL)).toBe(PRINCIPAL);
      expect(donoDa(CONV_QUE_COLIDE), "a conversa que colidiria tinha de ficar na lápide").toBe(LAPIDE);
      expect(donoDa(CONV_QUE_NAO_COLIDE), "a conversa de lápide que não colide não foi repontada").toBe(
        PRINCIPAL,
      );
      const noCanal3 = [donoDa(CONV_X), donoDa(CONV_Y)];
      expect(noCanal3.filter((c) => c === PRINCIPAL)).toHaveLength(1);
      expect(noCanal3.filter((c) => c === LAPIDE_X || c === LAPIDE_Y)).toHaveLength(1);

      // Propostas pendentes: a mesma regra.
      expect(donoDaProposta(PROP_DO_PRINCIPAL)).toBe(PRINCIPAL);
      expect(donoDaProposta(PROP_QUE_COLIDE), "a proposta que colidiria tinha de ficar na lápide").toBe(LAPIDE);
      expect(donoDaProposta(PROP_QUE_NAO_COLIDE)).toBe(PRINCIPAL);
      const nascimento = [donoDaProposta(PROP_X), donoDaProposta(PROP_Y)];
      expect(nascimento.filter((c) => c === PRINCIPAL)).toHaveLength(1);
      expect(nascimento.filter((c) => c === LAPIDE_X || c === LAPIDE_Y)).toHaveLength(1);

      // Acompanhamento: um vivo por pessoa, e o pausado à mão no principal manda.
      expect(acomp(ACOMP_PAUSADO_NO_PRINCIPAL)).toBe(`${PRINCIPAL}:paused_manual`);
      expect(acomp(ACOMP_ATIVO_NA_LAPIDE)).toBe(`${PRINCIPAL}:cancelled`);
      const doPrincipal2 = [acomp(ACOMP_Z), acomp(ACOMP_W)];
      expect(doPrincipal2.every((a) => a.startsWith(`${PRINCIPAL_2}:`))).toBe(true);
      expect(doPrincipal2.filter((a) => a.endsWith(":cancelled"))).toHaveLength(1);
      expect(acomp(ACOMP_ATIVO_NO_PRINCIPAL_3)).toBe(`${PRINCIPAL_3}:active`);
      expect(acomp(ACOMP_PAUSADO_NA_LAPIDE_V)).toBe(`${PRINCIPAL_3}:cancelled`);
    },
    TEMPO_DE_UM_UPDATE,
  );
});

describe("clone de antes da 0027 (sem o índice de conversas): o bloco ainda junta as conversas duplicadas", () => {
  beforeAll(() => {
    // O estado de um banco anterior à 0027: sem os índices que ela cria, com a
    // mesma pessoa em dois contatos e uma conversa de cada no mesmo canal.
    sql(`
      drop index public.uniq_conversations_1to1_per_contact_session;
      drop index public.uniq_contacts_org_wa_identity;
      drop index public.uniq_contacts_org_wa_lid;
      insert into public.organizations (id, slug, legal_name, display_name)
      values ('${ORG_ANTIGA}', 'inv-antes-da-0027', 'Antiga LTDA', 'Antiga');
      insert into public.channel_sessions (id, organization_id, waha_session_name, webhook_secret_encrypted)
      values ('${CANAL_ANTIGO}', '${ORG_ANTIGA}', 'inv-antes-da-0027', '\\x00'::bytea);
      insert into public.contacts (id, organization_id, display_name, source_metadata, created_at)
      values ('${CONTATO_ANTIGO}', '${ORG_ANTIGA}', 'Antigo', '{"waha_lid":"77001@lid"}', '2026-01-01'),
             ('${CONTATO_NOVO}', '${ORG_ANTIGA}', 'Novo', '{"waha_lid":"77001@lid"}', '2026-02-01');
      insert into public.conversations (id, organization_id, contact_id, channel_session_id, status, created_at)
      values ('${CONV_ANTIGA}', '${ORG_ANTIGA}', '${CONTATO_ANTIGO}', '${CANAL_ANTIGO}', 'open', '2026-01-01'),
             ('${CONV_NOVA}', '${ORG_ANTIGA}', '${CONTATO_NOVO}', '${CANAL_ANTIGO}', 'open', '2026-02-01');
      insert into public.messages (id, organization_id, conversation_id, channel_session_id, contact_id, type, direction)
      values ('${MSG_ANTIGA}', '${ORG_ANTIGA}', '${CONV_ANTIGA}', '${CANAL_ANTIGO}', '${CONTATO_ANTIGO}', 'text', 'inbound'),
             ('${MSG_NOVA}', '${ORG_ANTIGA}', '${CONV_NOVA}', '${CANAL_ANTIGO}', '${CONTATO_NOVO}', 'text', 'inbound');
    `);
  });

  it(
    "zero erro; sobra uma conversa com as duas mensagens, e o índice volta",
    () => {
      expect(reaplicarComoOUpdate(), "o update.sh acusaria erro num clone de antes da 0027").toEqual([]);

      expect(sql(`select is_merged_into from public.contacts where id = '${CONTATO_NOVO}';`)).toBe(CONTATO_ANTIGO);
      expect(
        sql(`select string_agg(id || ':' || contact_id, ',') from public.conversations where organization_id = '${ORG_ANTIGA}';`),
        "as duas conversas da mesma pessoa no mesmo canal tinham de virar uma",
      ).toBe(`${CONV_ANTIGA}:${CONTATO_ANTIGO}`);
      expect(
        sql(`
          select string_agg(distinct conversation_id || ':' || contact_id, ',')
            from public.messages where id in ('${MSG_ANTIGA}', '${MSG_NOVA}');
        `),
      ).toBe(`${CONV_ANTIGA}:${CONTATO_ANTIGO}`);
      expect(sql(`select to_regclass('public.uniq_conversations_1to1_per_contact_session') is not null;`)).toBe("t");
    },
    TEMPO_DE_UM_UPDATE,
  );
});
