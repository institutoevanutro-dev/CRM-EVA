/**
 * Navegação agrupada — prova pela TELA (DoD item 12).
 *
 * Os testes unitários provam que o registro e os componentes fazem o que
 * dizem. Isto prova o que o usuário reclamou: que dá para *achar* as coisas.
 * O caso que originou a mudança é o primeiro — chegar em Funis sem saber que
 * ele morava em Configurações.
 *
 * Pré-requisito: `.e2e-creds.json` (gerado por scripts/seed-e2e-credentials.ts).
 */
import { mkdirSync } from "node:fs";
import * as path from "node:path";

import { test, expect, type Page } from "@playwright/test";

import { lerCreds, loginComoAdmin } from "./helpers/login-admin";
import { afirmarAdminDeTenantPuro } from "./utils/precondicao";
import { abasDaTela, abrirMenuLateral, abrirPorConfiguracoes } from "./utils/menu-lateral";
import { mostrarBarraDeCima } from "./helpers/barra-de-cima";

let creds = lerCreds();
const EVIDENCE = path.join(process.cwd(), ".superpowers", "evidence");

mkdirSync(EVIDENCE, { recursive: true });

// ── Precondição de identidade ────────────────────────────────────────────────
// O menu é `sidebarGroups(isPlatformAdmin, role)` (`registry.ts:510-519`), então
// a suspeita natural é que promover o `e2e-admin` a dono do servidor inflasse o
// sidebar que esta spec mede item a item.
//
// ⚠️ MEDIDO, e a suspeita não se confirma: `canSee` (`registry.ts:503-507`) é
// `isPlatformAdmin || ROLE_RANK[role] >= ROLE_RANK[minRole]`; `ROLE_RANK.admin`
// é 5, o TETO, e o maior `minRole` do registro é `"admin"`. Para um admin de
// tenant o menu é IDÊNTICO promovido ou não — as asserções de `toHaveText`
// abaixo não mudariam. Guardar a identidade aqui continua valendo (é a spec de
// navegação; qualquer destino futuro exclusivo do dono apareceria primeiro
// nela), mas registrar a diferença entre "muda" e "poderia mudar" é o ponto.
test.beforeAll(async () => {
  await afirmarAdminDeTenantPuro(creds.users.admin!.email);
});

async function login(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(creds.password);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app\//);
}

async function loginAdmin(page: Page): Promise<void> {
  creds = await loginComoAdmin(page, creds);
}

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Navegação principal" });
const configuracoes = (page: Page) => page.getByTestId("barra-lateral").getByRole("link", { name: "Configurações", exact: true });

async function expectSemOverflowHorizontal(page: Page, contexto: string): Promise<void> {
  const m = await page.evaluate(() => ({
    // ⚠️ `body.scrollWidth`, NÃO `documentElement`. `app/globals.css` põe
    // `overflow-x: clip` em `html` E em `body` (é `clip` e não `hidden` porque
    // `hidden` derruba o sticky da barra — ver barra-lateral-nao-flutua).
    // Com `hidden`, o `scrollWidth` do `documentElement` era GRAMPEADO no
    // `clientWidth`: a conta dava zero mesmo com um filho de 3000px dentro.
    // Medido com o chromium do repo, viewport 390x844, filho de 3000px —
    // `visible` → 2610, `hidden` → 0, e `body.scrollWidth` = 3000 nos DOIS
    // casos. A medida fica no `body` para não voltar a ser incapaz de falhar.
    //
    // A asserção existia e era incapaz de falhar. Trocar a medida é o conserto;
    // o caso de sabotagem ao lado é o que prova que a nova consegue.
    scrollWidth: document.body.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(
    m.scrollWidth,
    `${contexto}: documentElement.scrollWidth (${m.scrollWidth}) não pode passar do clientWidth (${m.clientWidth})`,
  ).toBeLessThanOrEqual(m.clientWidth + 1);
}

// `loginComoAdmin` espera a virada da janela TOTP entre logins consecutivos
// (o servidor recusa código repetido), e essa espera sozinha pode consumir os
// 30 s do teto global do playwright.config.ts. Toda spec da casa que usa o
// helper sobe o teto — 240 s em `agente-novo-e-uso`, `agente-papeis-operador`,
// `escopo-de-funil-do-agente` e `capacidades-do-agente`; 90 s em
// `prova-painel-provedores`. Esta era a única que faltava, e por isso dois
// testes que já estavam verdes passaram a estourar 30 s.
test.describe.configure({ timeout: 120_000 });

test.describe("navegação por área (spec 2026-10-07-cores-e-menu)", () => {
  // O menu lateral lista ÁREAS; as telas de cada área abrem dentro do próprio menu.
  const abas = (page: Page, area: string) => page.getByRole("navigation", { name: `Telas de ${area}` });

  test("o menu lateral mostra as telas do dia e depois os grupos, na ordem de uso", async ({ page }) => {
    await loginAdmin(page);
    // As telas do dia e as Pendências são links soltos, sempre à vista (03/12/2026); o resto vem em
    // grupos pelo que a pessoa veio fazer (11/10/2026). Na tela Início nenhum grupo está aberto, e desde
    // a D1.10 o nome do grupo é um botão que só abre e fecha.
    await abrirMenuLateral(page);
    await expect(sidebar(page).getByRole("link")).toHaveText(["Início", "Conversas", "Agenda", "Funis", "Contatos", "Pendências"]);
    await expect(sidebar(page).getByRole("button")).toHaveText(["Atendimento e vendas", "Assistente", "Análise"]);
    await page.screenshot({ path: path.join(EVIDENCE, "nav-sidebar-areas.png"), fullPage: true });
  });

  test("chega nas Etapas do funil pela página de Configurações", async ({ page }) => {
    await loginAdmin(page);
    await abrirPorConfiguracoes(page, "Etapas do funil");
    await page.waitForURL(/settings\/tenant\/pipelines/);
    await expect(page.getByRole("heading", { name: "Etapas do funil", level: 1 })).toBeVisible();
  });

  test("a tela aberta tem o nome que o menu deu a ela", async ({ page }) => {
    // Quatro telas tinham um nome no menu e outro no título (dezembro de 2026): quem lia
    // "confira em Credenciais" procurava uma tela que, aberta, se chamava "Chaves de acesso à IA".
    await loginAdmin(page);
    for (const [nome, rota] of [
      ["Chaves de acesso à IA", /\/app\/ai\/credentials/],
      ["Conexão do Meta Ads", /\/app\/settings\/meta-ads/],
    ] as const) {
      await abrirPorConfiguracoes(page, nome);
      await page.waitForURL(rota);
      await expect(page.getByRole("heading", { name: nome, level: 1, exact: true })).toBeVisible();
      await expect(page).toHaveTitle(new RegExp(`^${nome}`));
    }
    for (const [familia, aba, rota] of [
      ["Conhecimento", "Materiais", "/app/ai/knowledge/sources"],
      ["Assistente em números", "Uso de IA", "/app/ai/usage"],
    ] as const) {
      await page.goto(rota);
      await expect(abasDaTela(page, familia).getByRole("link", { name: aba, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("heading", { name: aba, level: 1, exact: true })).toBeVisible();
    }
    await page.screenshot({ path: path.join(EVIDENCE, "nav-nome-da-tela.png"), fullPage: true });
  });

  test("Produtos abre por Configurações (o preço vem do PrecificaEva, não se vende por ela)", async ({ page }) => {
    await loginAdmin(page);
    await abrirPorConfiguracoes(page, "Produtos");
    await page.waitForURL(/\/app\/products/);
    // Nenhum grupo abre: quem fica aceso é a porta de Configurações.
    await abrirMenuLateral(page);
    await expect(page.getByRole("navigation", { name: /^Telas de / })).toHaveCount(0);
    await expect(configuracoes(page)).toHaveAttribute("aria-current", "page");
  });

  test("Funis fica a um clique, fora de grupo", async ({ page }) => {
    await loginAdmin(page);
    await abrirMenuLateral(page);
    await sidebar(page).getByRole("link", { name: "Funis", exact: true }).click();
    await page.waitForURL(/\/app\/kanban/);
    // Escolher a tela recolhe o menu; para ver a marcação, abre de novo.
    await abrirMenuLateral(page);
    await expect(sidebar(page).getByRole("link", { name: "Funis", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Funis", level: 1 })).toBeVisible();
  });

  test("chega em Conhecimento pelo grupo Assistente", async ({ page }) => {
    await loginAdmin(page);
    await abrirMenuLateral(page);
    await sidebar(page).getByRole("button", { name: "Assistente", exact: true }).click();
    await abas(page, "Assistente").getByRole("link", { name: "Conhecimento" }).click();
    await page.waitForURL(/knowledge\/sources/);
    // As telas irmãs viraram abas no topo; a do menu continua acesa em qualquer uma delas.
    await expect(abasDaTela(page, "Conhecimento").getByRole("link")).toHaveText(["Materiais", "Perguntas frequentes", "Mídias", "Memória", "Habilidades"]);
    await abasDaTela(page, "Conhecimento").getByRole("link", { name: "Memória", exact: true }).click();
    await page.waitForURL(/\/app\/ai\/memory/);
    await abrirMenuLateral(page);
    await expect(abas(page, "Assistente").getByRole("link", { name: "Conhecimento" })).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: path.join(EVIDENCE, "nav-abas-ia.png"), fullPage: true });
  });

  /** Conexões abre pela página de Configurações (03/12/2026). */
  test("chega ao canal oficial por Configurações → Conexões", async ({ page }) => {
    await loginAdmin(page);
    await abrirPorConfiguracoes(page, "Conexões");
    await page.waitForURL(/\/app\/connections/);
    // Escolher a tela recolhe o menu; para ver a marcação, abre de novo.
    await abrirMenuLateral(page);
    await expect(configuracoes(page)).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("tab", { name: /oficial/i })).toBeVisible();
  });

  test("o ⌘K acha o canal oficial por nome, mesmo sem tela própria", async ({ page }) => {
    await loginAdmin(page);

    // Ninguém procura por "Conexões" quando quer o número oficial da Meta —
    // procura por "oficial". A busca varre a descrição além do rótulo.
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox").fill("oficial");
    await expect(page.getByRole("option", { name: /Conexões/ })).toBeVisible();
  });

  test("⌘K abre, filtra e navega", async ({ page }) => {
    await loginAdmin(page);

    await page.keyboard.press("ControlOrMeta+k");
    const busca = page.getByRole("combobox");
    await expect(busca).toBeVisible();

    await busca.fill("conhec");
    await expect(page.getByRole("option", { name: /Conhecimento/ })).toBeVisible();

    await page.screenshot({ path: path.join(EVIDENCE, "nav-command-palette.png") });

    await page.keyboard.press("Enter");
    await page.waitForURL(/knowledge\/sources/);
  });

  /**
   * Agrupar cria um risco que a lista plana não tinha: o menu cresce e passa a
   * exigir scroll. Na primeira versão desta mudança, medido em 1280×768, o
   * conteúdo dava 1019px contra 663px visíveis — SETE links e os grupos Análise
   * e Organização ficavam fora da dobra. Trocar "17 itens sem hierarquia" por
   * "20 itens que não cabem" seria recriar o problema em outra forma.
   *
   * Medido por ferramenta, nunca a olho.
   */
  test("nenhum grupo fica fora da dobra, e em 900px o menu não rola", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await loginAdmin(page);
    await abrirMenuLateral(page);

    const m = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Navegação principal"]')!;
      const r = nav.getBoundingClientRect();
      return {
        rola: nav.scrollHeight > Math.round(r.height) + 1,
        titulosFora: [...nav.querySelectorAll("a, button")].filter(
          (h) => h.getBoundingClientRect().bottom > r.bottom,
        ).length,
      };
    });

    expect(m.titulosFora, "grupo inteiro invisível é o problema que viemos resolver").toBe(0);
    expect(m.rola, "em 900px o menu inteiro tem de caber sem scroll").toBe(false);
  });

  test.describe("mobile", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("em 390px, o sidebar vira gaveta e não cria overflow horizontal", async ({ page }) => {
      await loginAdmin(page);

      await expect(sidebar(page), "o sidebar desktop fica fora da árvore acessível no mobile").toHaveCount(0);
      await expectSemOverflowHorizontal(page, "shell mobile após login");

      await mostrarBarraDeCima(page);
      await page.getByRole("button", { name: "Abrir navegação" }).click();
      await expect(sidebar(page)).toBeVisible();
      await expectSemOverflowHorizontal(page, "shell mobile com drawer aberto");
      await page.screenshot({
        path: path.join(EVIDENCE, "nav-mobile-390-drawer-aberta.png"),
        fullPage: true,
      });

      await sidebar(page).getByRole("link", { name: "Funis", exact: true }).click();
      await page.waitForURL(/\/app\/kanban/);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expectSemOverflowHorizontal(page, "shell mobile após navegar pelo drawer");

      await page.screenshot({
        path: path.join(EVIDENCE, "nav-mobile-390-sem-overflow.png"),
        fullPage: true,
      });
    });
  });

  test("Minha conta abre pelo cartão de quem está logado, e Nuvemshop e Plano e cobrança não estão no menu", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 768 });
    await loginAdmin(page);
    for (const fora of ["Perfil", "Segurança", "Notificações", "Nuvemshop", "Plano e cobrança"]) {
      await expect(sidebar(page).getByRole("link", { name: fora, exact: true })).toHaveCount(0);
    }
    // Configurações continua com porta fixa, fora da área que rola: lista o que não tem tela no menu.
    const config = page.getByRole("link", { name: "Configurações", exact: true });
    await expect(config).toBeVisible();
    expect(await config.evaluate((a) => !!a.closest('nav[aria-label="Navegação principal"]'))).toBe(false);
    await page.getByRole("button", { name: "Minha conta" }).click();
    await page.getByRole("menuitem", { name: "Segurança" }).click();
    await page.waitForURL(/\/app\/settings\/security/);
  });

  test("um agent não vê grupo nem tela que a permissão fecha", async ({ page }) => {
    await login(page, creds.users.agent!.email);
    // Assistente inteiro é manager+: o grupo não aparece para o agent.
    await abrirMenuLateral(page);
    await expect(sidebar(page).getByRole("button", { name: "Assistente", exact: true })).toHaveCount(0);
    await expect(sidebar(page).getByRole("link", { name: "Pendências", exact: true })).toBeVisible();
    // Conexões é admin: a página de Configurações também não a oferece ao agent.
    await page.goto("/app/settings");
    await expect(page.getByRole("heading", { level: 3, name: "Equipe", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Conexões", exact: true })).toHaveCount(0);
  });
});
