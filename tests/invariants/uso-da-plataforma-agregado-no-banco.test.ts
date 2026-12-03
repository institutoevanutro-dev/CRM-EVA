/**
 * A TELA "USO & CUSTO" (/admin/usage) SOMA TUDO (migration 0451).
 *
 * A rota baixava uma linha por mensagem, conversa e chamada de IA de todas as
 * organizações e somava em JS; o PostgREST corta em 1000 linhas sem ordem.
 * `fn_uso_da_plataforma` soma no banco e devolve um jsonb só.
 *
 * Prova num Postgres real com o baseline aplicado:
 *   1. Com MAIS de 1000 linhas por fonte, os números por organização e por dia
 *      batem com a soma direta em SQL, inclusive o dia mais recente.
 *   2. Organização fora da lista não entra; organização sem dado volta zerada.
 *   3. Só service_role executa (anon e authenticated, não).
 */
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sql } from "./psql-transporte";

const ORG_A = randomUUID();
const ORG_B = randomUUID();
const ORG_VAZIA = randomUUID();
const DESDE = "2026-08-01T00:00:00.000Z";
const ATE = "2026-08-03T23:59:59.999Z";
const ASSINATURA = "public.fn_uso_da_plataforma(uuid[], timestamptz, timestamptz)";
const MENSAGENS_A = 1100;
const CHAMADAS_A = 1200;
const CONVERSAS_A = 1050;

interface Uso {
  por_org: Record<string, { mensagens: number; conversas: number; chamadas: number; tokens: number; custo_cents: number }>;
  dias: Record<string, { mensagens: number; tokens: number; custo_cents: number }>;
}

function ultimaLinha(saida: string): string {
  return saida.split("\n").filter(Boolean).at(-1) ?? "";
}

function uso(orgs: string[]): Uso {
  const lista = `array[${orgs.map((o) => `'${o}'::uuid`).join(",")}]`;
  return JSON.parse(
    ultimaLinha(sql(`select public.fn_uso_da_plataforma(${lista}, '${DESDE}', '${ATE}')::text;`)),
  ) as Uso;
}

beforeAll(() => {
  const sessao = randomUUID();
  const contato = randomUUID();
  const conversa = randomUUID();
  sql(`
    insert into organizations (id, slug, legal_name, display_name) values
      ('${ORG_A}', 'uso-plat-a-${ORG_A}', 'A', 'A'),
      ('${ORG_B}', 'uso-plat-b-${ORG_B}', 'B', 'B'),
      ('${ORG_VAZIA}', 'uso-plat-v-${ORG_VAZIA}', 'V', 'V');

    insert into llm_calls (organization_id, purpose, provider, model, input_tokens, output_tokens, cost_cents, latency_ms, created_at)
    select '${ORG_A}', 'classify', 'anthropic', 'claude-x', 100 + g % 50, 20, case when g % 10 = 0 then null else (g % 7) * 0.5 end, 200,
           '${DESDE}'::timestamptz + make_interval(secs => (g - 1) * 215)
      from generate_series(1, ${CHAMADAS_A}) g;
    insert into llm_calls (organization_id, purpose, provider, model, cost_cents, latency_ms, created_at)
    select '${ORG_B}', 'agent_turn', 'anthropic', 'claude-x', 999, 100, '2026-08-02T10:00:00Z'
      from generate_series(1, 5);

    insert into channel_sessions (id, organization_id, waha_session_name, webhook_secret_encrypted)
      values ('${sessao}', '${ORG_A}', 'uso-plat-${sessao}', '\\x00'::bytea);
    insert into contacts (id, organization_id, display_name) values ('${contato}', '${ORG_A}', 'Contato');
    insert into conversations (id, organization_id, contact_id, channel_session_id, created_at)
      values ('${conversa}', '${ORG_A}', '${contato}', '${sessao}', '${DESDE}');
    insert into messages (organization_id, conversation_id, channel_session_id, contact_id, type, direction, created_at)
    select '${ORG_A}', '${conversa}', '${sessao}', '${contato}', 'text',
           case when g % 2 = 0 then 'inbound' else 'outbound' end,
           '${DESDE}'::timestamptz + make_interval(secs => g * 230)
      from generate_series(1, ${MENSAGENS_A}) g;
    insert into contacts (id, organization_id, display_name)
    select gen_random_uuid(), '${ORG_A}', 'C' || g from generate_series(1, ${CONVERSAS_A - 1}) g;
    insert into conversations (organization_id, contact_id, channel_session_id, created_at)
    select '${ORG_A}', c.id, '${sessao}', '2026-08-02T08:00:00Z'
      from contacts c where c.organization_id = '${ORG_A}' and c.id <> '${contato}';
  `);
});

afterAll(() => {
  sql(`delete from organizations where id in ('${ORG_A}', '${ORG_B}', '${ORG_VAZIA}');`);
});

describe("fn_uso_da_plataforma soma tudo: mais de 1000 linhas por fonte", () => {
  it("por organização bate com a soma direta em SQL", () => {
    const u = uso([ORG_A, ORG_B, ORG_VAZIA]);
    const [custo, tokens] = ultimaLinha(
      sql(`select sum(cost_cents), sum(input_tokens + output_tokens) from llm_calls where organization_id = '${ORG_A}';`),
    ).split("|");

    expect(u.por_org[ORG_A]).toEqual({
      mensagens: MENSAGENS_A,
      conversas: CONVERSAS_A,
      chamadas: CHAMADAS_A,
      tokens: Number(tokens),
      custo_cents: Number(custo),
    });
    expect(u.por_org[ORG_B]?.chamadas).toBe(5);
    expect(u.por_org[ORG_B]?.custo_cents).toBe(5 * 999);
    expect(u.por_org[ORG_VAZIA]).toEqual({ mensagens: 0, conversas: 0, chamadas: 0, tokens: 0, custo_cents: 0 });
  });

  it("os dias somam o total, e o dia mais recente está lá", () => {
    const u = uso([ORG_A]);
    expect(Object.keys(u.dias).sort()).toEqual(["2026-08-01", "2026-08-02", "2026-08-03"]);
    expect(Object.values(u.dias).reduce((s, d) => s + d.mensagens, 0)).toBe(MENSAGENS_A);
    const recentes = ultimaLinha(
      sql(`select count(*) from messages where organization_id = '${ORG_A}' and created_at >= '2026-08-03T00:00:00Z';`),
    );
    expect(u.dias["2026-08-03"]?.mensagens).toBe(Number(recentes));
  });

  it("organização fora da lista não entra", () => {
    const u = uso([ORG_A]);
    expect(Object.keys(u.por_org)).toEqual([ORG_A]);
    const soA = ultimaLinha(
      sql(`select coalesce(sum(cost_cents), 0) from llm_calls where organization_id = '${ORG_A}'
             and created_at >= '2026-08-02T00:00:00Z' and created_at < '2026-08-03T00:00:00Z';`),
    );
    expect(u.dias["2026-08-02"]?.custo_cents).toBe(Number(soA));
  });

  it("só service_role executa", () => {
    const [anon, autenticado, servico] = ultimaLinha(
      sql(`select has_function_privilege('anon', '${ASSINATURA}', 'execute'),
                  has_function_privilege('authenticated', '${ASSINATURA}', 'execute'),
                  has_function_privilege('service_role', '${ASSINATURA}', 'execute');`),
    ).split("|");
    expect([anon, autenticado, servico]).toEqual(["f", "f", "t"]);
  });
});
