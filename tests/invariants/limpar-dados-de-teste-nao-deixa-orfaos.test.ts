import { execFileSync } from "node:child_process";

import { beforeAll, describe, expect, it } from "vitest";

import { RAIZES_DO_APAGAMENTO } from "@/lib/settings/apagar-dados-operacionais";

/**
 * "LIMPAR DADOS DE TESTE" NÃO DEIXA ÓRFÃO NEM PARA NO MEIO.
 *
 * O reset (`apagarDadosOperacionaisDaOrg`) é um DELETE por raiz, na ordem de
 * `RAIZES_DO_APAGAMENTO`, sempre com `organization_id`. Este arquivo roda a
 * MESMA lista, na MESMA ordem, contra o Postgres do baseline, com uma linha
 * semeada em cada tabela que liga ao contato por SET NULL e não tinha raiz
 * própria — e que, por isso, sobrava na organização depois do reset.
 *
 * O controle é a organização vizinha, que não pode perder uma linha.
 *
 * Portado do projeto original (DeskcommCRM, PRs #5881 e #5885 de xofrd).
 */

const container = process.env.TEST_DB_CONTAINER;
if (!container) throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db`");
const containerName: string = container;

function sql(script: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", containerName, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-tA", "-f", "-"],
    { input: script, encoding: "utf8" },
  ).trim();
}

const ORG = "58810000-0000-4000-8000-000000000001";
const VIZINHA = "58810000-0000-4000-8000-000000000002";

function semear(org: string, tag: string): void {
  const id = (n: string) => `58810000-${n}-4000-8000-0000000000${tag}`;
  sql(`
    insert into public.organizations (id, slug, legal_name, display_name)
      values ('${org}', 'limpar-orfaos-${tag}', 'Limpar ${tag}', 'Limpar ${tag}')
      on conflict (id) do nothing;
    insert into public.contacts (id, organization_id, display_name)
      values ('${id("3333")}', '${org}', 'Contato ${tag}') on conflict (id) do nothing;
    -- A tarefa liga ao contato com SET NULL; sem raiz própria ela sobrava órfã.
    insert into public.crm_tasks (id, organization_id, title, contact_id)
      values ('${id("5555")}', '${org}', 'Tarefa ${tag}', '${id("3333")}') on conflict (id) do nothing;
  `);
}

function contar(tabela: string, org: string): number {
  return Number(sql(`select count(*) from public.${tabela} where organization_id = '${org}';`));
}

const TABELAS_SEMEADAS = ["contacts", "crm_tasks"];

describe("limpar dados de teste: nada sobra órfão, a vizinha fica", () => {
  beforeAll(() => {
    semear(ORG, "01");
    semear(VIZINHA, "02");
  });

  it("controle positivo: a semente existe nas duas organizações antes do reset", () => {
    for (const tabela of TABELAS_SEMEADAS) {
      expect(contar(tabela, ORG), `${tabela} da organização`).toBe(1);
      expect(contar(tabela, VIZINHA), `${tabela} da vizinha`).toBe(1);
    }
  });

  it("o DELETE por raiz, na ordem declarada, passa sem violar FK nem CHECK e zera a organização", () => {
    const script = RAIZES_DO_APAGAMENTO.map(
      ({ tabela }) => `delete from public.${tabela} where organization_id = '${ORG}';`,
    ).join("\n");
    // ON_ERROR_STOP=1: uma FK RESTRICT (23503) ou um CHECK (23514) derruba o script inteiro.
    sql(script);

    for (const tabela of TABELAS_SEMEADAS) {
      expect(contar(tabela, ORG), `${tabela} sobrou depois do reset`).toBe(0);
    }
  });

  it("a organização VIZINHA continua inteira, linha por linha", () => {
    for (const tabela of TABELAS_SEMEADAS) {
      expect(contar(tabela, VIZINHA), `${tabela} da vizinha foi tocada`).toBe(1);
    }
  });

  it("a configuração não é raiz: a própria organização continua de pé", () => {
    expect(Number(sql(`select count(*) from public.organizations where id = '${ORG}';`))).toBe(1);
  });
});
