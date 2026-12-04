/**
 * AS ABAS DA INBOX MOSTRAM QUEM MANDA — PELA TELA.
 *
 * ## O defeito, medido na VPS de um usuário em 2026-08-30
 *
 * As abas descreviam quem estava no comando lendo `conversations.status`, coluna
 * que o motor de IA nunca consulta:
 *
 *     aba "IA"   (?status=ai_handling)              ->  2 conversas
 *     aba "Fila" (sem dono + status open|pending)   -> 83 conversas
 *     o motor realmente atenderia                   -> 49 conversas
 *
 * O dono abria a Inbox, via 83 pessoas "aguardando atendente" e concluía que
 * tinha uma montanha de trabalho parado — quando 47 daquelas estavam sendo
 * respondidas pelo robô naquele instante. E a aba que deveria mostrar o robô
 * trabalhando ficava vazia, sugerindo que a IA tinha parado.
 *
 * ## Por que uma spec de tela, e não só o invariante
 *
 * `tests/invariants/comando-da-conversa-espelha-o-ts.test.ts` prova que o banco e
 * o TypeScript concordam sobre o COMANDO. Nada nele prova que a ABA pede o
 * filtro certo, que o hook o serializa na query string, que a rota o aceita e
 * que a lista renderiza o resultado. Entre a regra e a linha na tela há um
 * `tabToFilter`, um `qs.set`, um Zod e um `.in()` — e o `qs.set` esquecido é
 * exatamente o defeito que passa por todo gate de tipo: a aba pediria filtro
 * nenhum e mostraria a lista inteira, parecendo funcionar.
 */
import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { carregarEnvLocal } from "../../scripts/lib/env-de-teste";
import { lerCreds, loginComoAdmin } from "./helpers/login-admin";

const env = carregarEnvLocal();
const admin: SupabaseClient = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL!,
  env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

/** Nomes próprios e improváveis: a org de teste é compartilhada entre specs. */
const ESPERANDO = "Zoraide Fila-Humana";
const ROBO = "Xisto Robo-Conduzindo";
const SESSAO = "aaaaaaaa-e2e0-4000-8000-00000000ab01";

async function limpar(orgId: string) {
  for (const nome of [ESPERANDO, ROBO]) {
    const { data } = await admin
      .from("contacts")
      .select("id")
      .eq("organization_id", orgId)
      .eq("display_name", nome);
    for (const c of data ?? []) {
      await admin
        .from("conversations")
        .delete()
        .eq("contact_id", (c as { id: string }).id);
      await admin
        .from("contacts")
        .delete()
        .eq("id", (c as { id: string }).id);
    }
  }
  await admin.from("channel_sessions").delete().eq("id", SESSAO);
}

async function semear(orgId: string) {
  await limpar(orgId);
  const { error: eSess } = await admin.from("channel_sessions").insert({
    id: SESSAO,
    organization_id: orgId,
    waha_session_name: `abas-comando-${Date.now()}`,
    webhook_secret_encrypted: "\\x00",
    status: "WORKING",
  });
  if (eSess) throw new Error(`fixture de canal falhou: ${eSess.message}`);

  const agora = new Date().toISOString();
  for (const [nome, silencio] of [
    // Escalada: o silêncio é o que a põe esperando uma pessoa — e não o status.
    [ESPERANDO, "infinity"],
    // Aberta e sem trava: é o robô que responde a próxima mensagem dela.
    [ROBO, null],
  ] as const) {
    const { data: ct, error: eCt } = await admin
      .from("contacts")
      .insert({ organization_id: orgId, display_name: nome })
      .select("id")
      .single();
    if (eCt) throw new Error(`fixture de contato falhou: ${eCt.message}`);
    const { error: eConv } = await admin.from("conversations").insert({
      organization_id: orgId,
      contact_id: (ct as { id: string }).id,
      channel_session_id: SESSAO,
      status: "open",
      assigned_to_user_id: null,
      bot_silenced_until: silencio,
      last_inbound_at: agora,
      last_message_at: agora,
      // A prévia NÃO repete o nome: `getByText(NOME)` casaria o título E a
      // prévia, e uma contagem de 2 onde se espera 1 vira ruído no diagnóstico.
      last_message_preview: "mensagem de teste",
    });
    if (eConv) throw new Error(`fixture de conversa falhou: ${eConv.message}`);
  }
}

test.describe("Inbox: as abas perguntam quem manda", () => {
  // O teto global é 30 s e não cabe: só o login com MFA já consome uma boa parte
  // dele. Mesmo número da spec irmã `inbox-quem-manda.spec.ts`.
  test.describe.configure({ timeout: 180_000 });

  let orgId = "";

  test.beforeEach(async () => {
    orgId = (lerCreds() as unknown as { org_id: string }).org_id;
    await semear(orgId);
  });

  test.afterEach(async () => {
    if (orgId) await limpar(orgId);
  });

  /**
   * AS ABAS TÊM DE CABER — e isto só se mede num navegador de verdade.
   *
   * A faixa tinha `justify-between` e nenhum `overflow`: o que não cabia
   * sumia. Medido na coluna de 299px de uma clínica, ela pedia 359px e
   * "Automático" ficava fora da vista, com 267 conversas atrás. Nada na tela
   * dizia que a aba existia.
   *
   * A asserção é sobre GEOMETRIA (`scrollWidth` contra `clientWidth`), não
   * sobre a classe CSS: trocar `flex-wrap` por rolagem continuaria correto, e
   * um teste preso à classe reprovaria uma solução melhor. Em jsdom isto não
   * tem valor nenhum — lá todo elemento mede zero.
   */
  test("as abas cabem na coluna, nenhuma fica cortada fora da vista", async ({ page }) => {
    await loginComoAdmin(page, lerCreds());
    await page.goto("/app/inbox");

    const faixa = page.getByRole("tablist").first();
    await expect(faixa).toBeVisible({ timeout: 30_000 });

    const medida = await faixa.evaluate((el) => {
      const caixa = el.getBoundingClientRect();
      const fora = [...el.querySelectorAll('[role="tab"]')]
        .map((t) => ({ nome: (t.textContent ?? "").trim(), r: t.getBoundingClientRect() }))
        .filter((t) => t.r.right > caixa.right + 1 || t.r.left < caixa.left - 1)
        .map((t) => t.nome);
      return { transborda: el.scrollWidth > el.clientWidth + 1, fora };
    });

    expect(medida.fora, "abas fora da caixa da faixa").toEqual([]);
    expect(medida.transborda, "a faixa de abas transborda a coluna").toBe(false);
  });

  /**
   * A CONTAGEM DAS ABAS ENTRA DEPOIS DA HIDRATAÇÃO — e continua entrando (#3736).
   *
   * Portado do projeto original (DeskcommCRM, PR #3832 de @webtecnica), adaptado:
   * o original não tinha prova pela tela.
   *
   * `InboxFilters` só desenha a pílula da contagem e o seletor de número depois
   * de montar (`useDepoisDeMontar`): o HTML do servidor e o primeiro render do
   * cliente saem sem eles, idênticos por construção. O risco do conserto é o
   * contrário do defeito — a contagem sumir para sempre —, e é isso que este caso
   * mede pela tela: em três cargas, a aba Todas termina com o número no nome
   * acessível (o `beforeEach` semeia duas conversas abertas). Era a aba Fila até
   * ela sair da tela, em 04/12/2026.
   *
   * O #418 em si é uma corrida rara (0,55% das cargas, medida no original), que
   * três cargas não pegam: a prova determinística é
   * `tests/unit/hidratacao-do-badge-das-abas.test.tsx`, com HTML do servidor e
   * `hydrateRoot` de verdade. Aqui os erros de hidratação vão para o LOG; a
   * asserção sobre eles só entra depois de ~10 rodadas limpas contra a main sem
   * o conserto, para um aviso de hidratação alheio a esta tela não reprovar o
   * gate.
   */
  test("a contagem de Todas aparece depois de carregar, nas três cargas", async ({ page }) => {
    const errosDeHidratacao: string[] = [];
    const ehHidratacao = (texto: string) => /#418|hydrat/i.test(texto);
    page.on("pageerror", (e) => {
      if (ehHidratacao(e.message)) errosDeHidratacao.push(`pageerror: ${e.message}`.slice(0, 300));
    });
    page.on("console", (m) => {
      if (m.type() === "error" && ehHidratacao(m.text())) {
        errosDeHidratacao.push(`console: ${m.text()}`.slice(0, 300));
      }
    });

    await loginComoAdmin(page, lerCreds());
    for (let carga = 1; carga <= 3; carga += 1) {
      await page.goto("/app/inbox");
      await expect(
        page.getByRole("tab", { name: /Todas\s*\d+/ }).first(),
        `carga ${carga}: a aba Todas terminou sem a contagem`,
      ).toBeVisible({ timeout: 30_000 });
    }
    console.info("[inbox-abas] erros de hidratação nas 3 cargas:", JSON.stringify(errosDeHidratacao));
  });

  /**
   * A ABA FILA SAIU (pedido do dono do produto, 04/12/2026): a Central abre em
   * Todas, depois Minhas, e as demais em "Mais". O link antigo da Fila
   * (`?filter=unassigned`: favorito, notificação, aba aberta antes do deploy)
   * abre em Todas em vez de uma tela sem aba.
   */
  test("a faixa é Todas, Minhas, Mais; sem Fila; o link antigo da Fila abre em Todas", async ({ page }) => {
    await loginComoAdmin(page, lerCreds());
    await page.goto("/app/inbox?filter=unassigned");

    const faixa = page.getByRole("tablist").first();
    await expect(faixa).toBeVisible({ timeout: 30_000 });
    const nomes = await faixa
      .locator('[role="tab"]')
      .evaluateAll((abas) => abas.map((a) => (a.textContent ?? "").replace(/\d+/g, "").trim()));
    expect(nomes).toEqual(["Todas", "Minhas"]);
    await expect(page.getByRole("tab", { name: /Fila/i })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Todas/ }).first()).toHaveAttribute("data-state", "active");
    await expect(page.getByRole("button", { name: "Mais abas" })).toBeVisible();
    // Todas lista a escalada E a do robô: é o lugar de quem não tem responsável.
    await expect(page.getByText(ESPERANDO).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(ROBO).first()).toBeVisible({ timeout: 15_000 });
  });

  test("Automático mostra só o que o robô conduz", async ({ page }) => {
    await loginComoAdmin(page, lerCreds());
    await page.goto("/app/inbox");
    await expect(page.getByText(ESPERANDO).first()).toBeVisible({ timeout: 30_000 });

    // A aba do automático pede exatamente `comando=automatico`: a separação vale
    // com ou sem agente no ar. "Automático" mora no menu "Mais".
    await page.getByRole("button", { name: "Mais abas" }).click();
    await page.getByRole("menuitem", { name: /Autom/i }).click();
    await expect(page.getByText(ROBO).first()).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText(ESPERANDO),
      "a aba do automático listou uma conversa escalada para humano",
    ).toHaveCount(0);
  });
});
