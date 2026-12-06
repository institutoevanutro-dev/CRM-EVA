/**
 * A CENTRAL POR ASSUNTO, PELA TELA, NUMA ORGANIZAÇÃO COM MAIS DE CEM ABERTOS.
 *
 * O unitário prende cada peça com uma rota de mentira. O que só a tela com
 * banco prova, porque mora entre o clique e a linha gravada:
 *
 * - acima de 20 abertos os assuntos chegam FECHADOS, e nenhum aviso entra na
 *   página antes de a pessoa abrir a linha;
 * - o sino escreve o número de verdade com três algarismos (antes parava em
 *   "99+"), sem passar da borda da tela estreita;
 * - "Resolver os N deste assunto" fecha os avisos DAQUELE tipo, DAQUELA
 *   organização, e grava quando resolveu;
 * - o aviso que chegou depois da leitura da tela FICA ABERTO: o "N" do botão
 *   vem de uma leitura que pode ter 30 s, e sem o corte o pedido de pessoa que
 *   entrou nesse meio era resolvido sem nunca ter aparecido.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";
import { test, expect, type Page, type Route, type TestInfo } from "@playwright/test";

import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

const credentials = credenciaisSupabaseDeTeste();
const db = createClient(credentials.url, credentials.serviceRole, {
  auth: { persistSession: false },
});
const password = `Local-${randomUUID()}!`;

const TAREFAS = 104;
const PEDIDOS = 26;
const TITULO_DO_PEDIDO = (n: number) => `Marina Teste ${n} pediu para falar com uma pessoa`;
const TITULO_ATRASADO = "Chegou depois da leitura da tela";
const ASSUNTO_DOS_PEDIDOS = "Paciente pediu para falar com uma pessoa";
const ASSUNTO_DAS_TAREFAS = "Uma tarefa do assistente falhou e parou de tentar";

let usuario = { id: "", email: "" };
const orgs: string[] = [];

async function gravar(table: string, value: Record<string, unknown> | Record<string, unknown>[]) {
  const { data, error } = await db.from(table).insert(value).select("id");
  if (error) throw error;
  return data.map((l) => l.id as string);
}

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(usuario.email);
  await page.getByLabel(/senha/i).fill(password);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app(?:\/|$)/, { timeout: 60_000 });
}

async function evidencia(page: Page, info: TestInfo, nome: string) {
  const diretorio = info.outputPath(nome);
  mkdirSync(diretorio, { recursive: true });
  await page.screenshot({ path: `${diretorio}/central.png`, fullPage: true });
}

const abertosDe = async (org: string, kind: string) => {
  const r = await db
    .from("agent_inbox_items")
    .select("title")
    .eq("organization_id", org)
    .eq("kind", kind)
    .eq("status", "open");
  if (r.error) throw r.error;
  return r.data.map((l) => l.title as string);
};

test.beforeAll(async () => {
  const email = `assunto-${randomUUID()}@invariant.test`;
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw error;
  usuario = { id: data.user.id, email };

  for (const n of [0, 1]) {
    const [org] = await gravar("organizations", {
      slug: `assunto-${randomUUID()}`,
      legal_name: `Assunto ${n}`,
      display_name: `Assunto ${n}`,
      onboarded_at: new Date().toISOString(),
    });
    orgs.push(org!);
  }
  // Gerente: o aviso da operação (sem dono) chega a ele, então o sino conta todos.
  const membro = await db.from("user_organizations").insert({
    organization_id: orgs[0],
    user_id: usuario.id,
    role: "manager",
    accepted_at: new Date().toISOString(),
  });
  if (membro.error) throw membro.error;

  await gravar(
    "agent_inbox_items",
    Array.from({ length: TAREFAS }, (_, i) => ({
      organization_id: orgs[0],
      kind: "job_dead",
      severity: i === 0 ? "critical" : "warn",
      title: `Tarefa ${i} falhou`,
      status: "open",
    })),
  );
  await gravar(
    "agent_inbox_items",
    Array.from({ length: PEDIDOS }, (_, i) => ({
      organization_id: orgs[0],
      kind: "handoff",
      severity: "warn",
      title: TITULO_DO_PEDIDO(i),
      status: "open",
    })),
  );
  await gravar("agent_inbox_items", {
    organization_id: orgs[1],
    kind: "handoff",
    severity: "warn",
    title: "Pedido da organização vizinha",
    status: "open",
  });
});

test.afterAll(async () => {
  for (const id of orgs) {
    const r = await db.from("organizations").delete().eq("id", id);
    if (r.error) throw r.error;
  }
  const r = await db.auth.admin.deleteUser(usuario.id);
  if (r.error) throw r.error;
});

test("130 abertos: assuntos fechados, sino com três algarismos, e o lote fecha só o que a tela mostrava daquele assunto", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page);
  await page.goto("/app/ai/inbox");

  await expect(page.getByRole("tab", { name: `Abertos (${TAREFAS + PEDIDOS})` })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("alerts-bell-count")).toHaveText(String(TAREFAS + PEDIDOS));

  // Um assunto por linha, o mais grave em cima, todos fechados e sem aviso na página.
  const assuntos = page.getByTestId("inbox-assunto");
  await expect(assuntos).toHaveCount(2);
  await expect(assuntos.nth(0)).toContainText(ASSUNTO_DAS_TAREFAS);
  await expect(assuntos.nth(0).locator("summary")).toContainText(String(TAREFAS));
  await expect(assuntos.nth(1)).toContainText(ASSUNTO_DOS_PEDIDOS);
  for (const i of [0, 1]) await expect(assuntos.nth(i)).toHaveJSProperty("open", false);
  await expect(page.getByTestId("inbox-item")).toHaveCount(0);
  await evidencia(page, info, "fechados");

  // Abrir um assunto traz 10 avisos dele, e só dele.
  const pedidos = assuntos.nth(1);
  await pedidos.locator("summary").click();
  await expect(pedidos.getByTestId("inbox-item")).toHaveCount(10);
  await expect(pedidos.getByTestId("inbox-contagem")).toHaveText(`Mostrando 10 de ${PEDIDOS}`);
  await expect(page.getByTestId("inbox-item")).toHaveCount(10);

  // O crítico se distingue DENTRO do assunto: a linha de cima só diz a pior gravidade.
  const tarefas = assuntos.nth(0);
  await tarefas.locator("summary").click();
  await expect(tarefas.getByTestId("inbox-item")).toHaveCount(10);
  await expect(tarefas.getByTestId("inbox-item").filter({ hasText: "crítico" })).toHaveCount(1);
  await tarefas.locator("summary").click();

  // Um pedido chega DEPOIS da leitura da tela: o botão ainda diz 26.
  // As releituras ficam presas daqui até a confirmação. Sem isto a prova dependeria
  // de a releitura de 30 s não cair neste intervalo: numa máquina lenta a tela
  // releria, mostraria 27, e o botão que a prova procura não existiria.
  const presas: Route[] = [];
  let prender = true;
  await page.route(/\/api\/v1\/ai\/inbox(\?|$)/, (route) => {
    if (prender) presas.push(route);
    else void route.fallback();
  });
  await gravar("agent_inbox_items", {
    organization_id: orgs[0],
    kind: "handoff",
    severity: "warn",
    title: TITULO_ATRASADO,
    status: "open",
  });
  await pedidos.getByRole("button", { name: `Resolver os ${PEDIDOS} deste assunto` }).click();
  const confirmacao = page.getByRole("alertdialog");
  await expect(confirmacao).toContainText(`Marcar ${PEDIDOS} avisos como resolvidos?`);
  await confirmacao.getByRole("button", { name: "Marcar resolvidos" }).click();
  prender = false;
  // A leitura que a página já desistiu de esperar não tem para onde continuar.
  await Promise.all(presas.map((route) => route.continue().catch(() => {})));

  // A tela relê: do assunto sobra o pedido que ela não tinha mostrado, e o sino acompanha.
  await expect(pedidos.getByTestId("inbox-item")).toHaveCount(1, { timeout: 30_000 });
  await expect(pedidos.getByTestId("inbox-item")).toContainText(TITULO_ATRASADO);
  await expect(page.getByRole("tab", { name: `Abertos (${TAREFAS + 1})` })).toBeVisible();
  await expect(page.getByTestId("alerts-bell-count")).toHaveText(String(TAREFAS + 1));
  await evidencia(page, info, "depois-do-lote");

  // No banco: só aquele tipo, só aquela organização, e com a data de quando resolveu.
  expect(await abertosDe(orgs[0]!, "handoff")).toEqual([TITULO_ATRASADO]);
  expect(await abertosDe(orgs[0]!, "job_dead")).toHaveLength(TAREFAS);
  expect(await abertosDe(orgs[1]!, "handoff")).toEqual(["Pedido da organização vizinha"]);
  const resolvidos = await db
    .from("agent_inbox_items")
    .select("resolved_at")
    .eq("organization_id", orgs[0])
    .eq("status", "resolved");
  if (resolvidos.error) throw resolvidos.error;
  expect(resolvidos.data).toHaveLength(PEDIDOS);
  expect(resolvidos.data.every((l) => typeof l.resolved_at === "string")).toBe(true);
});

test("em 375 px nada passa da borda: nem os assuntos, nem o sino de três algarismos", async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 800 });
  await login(page);
  await page.goto("/app/ai/inbox");

  const selo = page.getByTestId("alerts-bell-count");
  await expect(selo).toHaveText(/^\d{3}$/, { timeout: 30_000 });
  await expect(page.getByTestId("inbox-assunto").first()).toBeVisible();
  await page.getByTestId("inbox-assunto").first().locator("summary").click();
  await expect(page.getByTestId("inbox-item").first()).toBeVisible();

  const medida = await page.evaluate(() => {
    const selo = document.querySelector('[data-testid="alerts-bell-count"]')!.getBoundingClientRect();
    return {
      tela: window.innerWidth,
      pagina: document.documentElement.scrollWidth,
      seloEsquerda: selo.left,
      seloDireita: selo.right,
    };
  });
  await evidencia(page, info, "estreita");
  expect(medida.pagina, "a página ganhou rolagem para o lado").toBeLessThanOrEqual(medida.tela);
  expect(medida.seloEsquerda).toBeGreaterThanOrEqual(0);
  expect(medida.seloDireita, "o selo do sino passou da borda").toBeLessThanOrEqual(medida.tela);
});
