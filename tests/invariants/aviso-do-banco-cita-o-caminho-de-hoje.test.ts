import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { emPortugues } from "../unit/helpers/caminho-do-menu";
import { seedGov, GOV_ORG as org, GOV_CONV_UNASSIGNED as conv } from "./gov-helpers";

/**
 * O AVISO QUE O BANCO ESCREVE CITA O CAMINHO QUE O MENU MOSTRA HOJE.
 *
 * A Central de avisos mostra `agent_inbox_items.body` como está gravado. Texto
 * escrito por função do banco ou por bloco do baseline não passa pelo
 * dicionário nem pela cerca de `tests/unit/caminho-citado-existe-no-menu.test.ts`,
 * que só lê `.ts`/`.tsx`. Dois avisos ficaram com o menu de antes do
 * reagrupamento:
 *  - "Uma conversa aguarda um responsável" (`fn_routing_unassigned_notice`,
 *    0228) mandava a "Configurações → Atendimento"; a tela se chama
 *    "Distribuição de atendimento". A outra frase da mesma função dizia só
 *    "nas Conexões", tela que o menu não mostra: abre pela página de
 *    Configurações;
 *  - "A pausa antiga de IA por gasto foi desligada" (INSERT da 0159) mandava a
 *    "Uso de IA › Orçamento"; a tela está em Análise › Assistente em números ›
 *    Uso de IA.
 *
 * O que se mede é o texto que SAI do banco, pela mesma conferência das frases
 * do código (`../unit/helpers/caminho-do-menu`, lida do menu). Se um rótulo do
 * menu mudar, este arquivo reprova: o texto do banco pede migration nova, e os
 * caminhos escritos por extenso aqui mudam junto (o caso da pausa de IA mede o
 * bloco da 0460 sozinho contra o menu do dia). E o conserto do que já estava
 * gravado, lido do bloco que o `update.sh` reaplica.
 *
 * O que este arquivo NÃO confere: os outros avisos escritos pelo banco
 * (compromisso, acompanhamento, sinal, link de reunião). Em 10/12/2026 nenhum
 * deles citava caminho de menu.
 */
const pool = new Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT}/postgres`,
  max: 3,
});
const query = (text: string, args: unknown[] = []) => pool.query(text, args);

const BASELINE = readFileSync(join(process.cwd(), "supabase", "baseline.sql"), "utf8");
/** O arquivo da 0228, que não se edita: é nele que está o que a função gravava. */
const MIGRATION_0228 = readFileSync(
  join(process.cwd(), "supabase", "migrations", "20260907040000_0228_roteamento_por_canal_e_reservas.sql"),
  "utf8",
);
const ROTULO = "-- ---- o aviso do banco cita o caminho de hoje (migration 0460) ----";

/** O texto que o `update.sh` de quem já instalou reaplica: lido do baseline, não copiado para cá. */
function blocoDoBaseline(): string {
  const inicio = BASELINE.indexOf(ROTULO);
  if (inicio === -1) throw new Error("o bloco da 0460 não está no baseline.sql");
  return BASELINE.slice(inicio, BASELINE.indexOf("\n-- ---- fim:", inicio));
}

/** O INSERT da 0159 como o baseline o roda a cada passada: é dele que sai o texto antigo da pausa de IA. */
function insertDaPausaAntiga(): string {
  const titulo = BASELINE.indexOf("'A pausa antiga de IA por gasto foi desligada'");
  if (titulo === -1) throw new Error("o INSERT da pausa antiga de IA (0159) não está no baseline.sql");
  const inicio = BASELINE.lastIndexOf("insert into public.agent_inbox_items", titulo);
  return BASELINE.slice(inicio, BASELINE.indexOf(");", titulo) + 2);
}

// O que a função da 0228 gravava em quem instalou antes da 0460. O controle abaixo confere a cópia contra a migration.
const ANTES = {
  semResponsavel:
    "Confira os responsáveis do canal em Configurações → Atendimento e a disponibilidade da equipe. A distribuição continuará tentando.",
  canalInvalido: "Confira o canal de origem desta conversa nas Conexões.",
};
const HOJE = {
  semResponsavel:
    "Confira os responsáveis do canal em Configurações › Distribuição de atendimento e a disponibilidade da equipe. A distribuição continuará tentando.",
  canalInvalido: "Confira o canal de origem desta conversa em Configurações › Conexões.",
};

async function avisoGravado(kind: string, body: string, status = "open"): Promise<string> {
  const r = await query(
    "insert into agent_inbox_items(organization_id,kind,severity,title,body,ref_kind,ref_id,status) values($1,$2,'warn','Uma conversa aguarda um responsável',$3,'conversation',gen_random_uuid(),$4) returning id",
    [org, kind, body, status],
  );
  return r.rows[0].id;
}
const corpo = async (id: string): Promise<string> =>
  (await query("select body from agent_inbox_items where id=$1", [id])).rows[0].body;

async function avisoDaConversa(motivo: string): Promise<string> {
  await query("select fn_routing_unassigned_notice($1,$2,$3)", [org, conv, motivo]);
  const r = await query(
    "select body from agent_inbox_items where organization_id=$1 and ref_id=$2 and kind='routing_unassigned'",
    [org, conv],
  );
  return r.rows[0].body;
}

beforeAll(() => seedGov());
afterAll(() => pool.end());
beforeEach(() => query("delete from agent_inbox_items where organization_id=$1", [org]));

describe("o aviso de conversa sem responsável, como o banco o escreve", () => {
  it("sem ninguém disponível, manda a Configurações › Distribuição de atendimento", async () => {
    const texto = await avisoDaConversa("no_eligible");
    expect(texto).toContain("Configurações › Distribuição de atendimento");
    expect(emPortugues(texto)).toEqual([]);
  });

  it("com o canal de origem inválido, manda a Configurações › Conexões", async () => {
    const texto = await avisoDaConversa("invalid_channel");
    expect(texto).toContain("Configurações › Conexões");
    expect(emPortugues(texto)).toEqual([]);
  });
});

describe("quem atualiza: o apêndice conserta o aviso que já estava gravado", () => {
  it("o texto antigo da conversa sem responsável é o que a 0228 gravava, e a conferência o reprova", () => {
    expect(MIGRATION_0228).toContain(`'${ANTES.semResponsavel}'`);
    expect(MIGRATION_0228).toContain(`'${ANTES.canalInvalido}'`);
    expect(emPortugues(ANTES.semResponsavel)).toHaveLength(1);
  });

  it("aviso aberto ou visto ganha o caminho de hoje; resolvido e aviso de outro tipo ficam como estavam", async () => {
    const aberto = await avisoGravado("routing_unassigned", ANTES.semResponsavel);
    const visto = await avisoGravado("routing_unassigned", ANTES.semResponsavel, "ack");
    const canal = await avisoGravado("routing_unassigned", ANTES.canalInvalido);
    const resolvido = await avisoGravado("routing_unassigned", ANTES.semResponsavel, "resolved");
    const deOutroTipo = await avisoGravado("other", ANTES.semResponsavel);

    const bloco = blocoDoBaseline();
    await query(bloco);
    await query(bloco);

    expect(await corpo(aberto)).toBe(HOJE.semResponsavel);
    expect(await corpo(visto)).toBe(HOJE.semResponsavel);
    expect(await corpo(canal)).toBe(HOJE.canalInvalido);
    expect(await corpo(resolvido)).toBe(ANTES.semResponsavel);
    expect(await corpo(deOutroTipo)).toBe(ANTES.semResponsavel);
  });

  it("a pausa antiga de IA sai do bloco mandando a Análise › Assistente em números › Uso de IA; resolvida e de outro tipo ficam como estavam", async () => {
    await query(
      "insert into ai_budgets(organization_id,is_disabled) values($1,true) on conflict (organization_id) do update set is_disabled=true",
      [org],
    );
    await query(insertDaPausaAntiga());
    const pausa = () =>
      query("select id, body from agent_inbox_items where organization_id=$1 and kind='budget_warning'", [org]);
    // Controle: o INSERT lido do baseline rodou, e o que ele grava é reprovado pela conferência.
    const antes = (await pausa()).rows;
    expect(antes).toHaveLength(1);
    expect(emPortugues(antes[0].body)).toHaveLength(1);
    const textoAntigo: string = antes[0].body;
    const vista = await avisoGravado("budget_warning", textoAntigo, "ack");
    const resolvida = await avisoGravado("budget_warning", textoAntigo, "resolved");
    const deOutroTipo = await avisoGravado("other", textoAntigo);

    const bloco = blocoDoBaseline();
    await query(bloco);
    await query(bloco);

    const hoje = await corpo(antes[0].id);
    expect(hoje).toContain(
      "abra Análise › Assistente em números › Uso de IA e, no cartão “Orçamento mensal de IA”, use “Editar limite” e escolha “Parar a IA”.",
    );
    expect(emPortugues(hoje)).toEqual([]);
    expect(await corpo(vista)).toBe(hoje);
    expect(await corpo(resolvida)).toBe(textoAntigo);
    expect(await corpo(deOutroTipo)).toBe(textoAntigo);
  });
});
