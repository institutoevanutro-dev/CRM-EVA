/**
 * NÚMERO SEM WHATSAPP, PELA TELA (porte do upstream #5298, de @LukasWyver,
 * mais os vizinhos #5438 e #5314 que mexem no mesmo cadastro).
 *
 * 1. #5298 — "Iniciar conversa" com um telefone que o canal diz não ter conta:
 *    a tela avisa "Este número não tem WhatsApp." e a conversa NÃO nasce. Numa
 *    conversa antiga (que não passou pela abertura nova), o envio fica `failed`
 *    com o motivo escrito embaixo da bolha, sem nada sair ao transporte. Uma
 *    consulta que FALHA (503) não prova ausência: a conversa abre e a primeira
 *    mensagem sai.
 * 2. #5438 — "Novo contato" com esse tipo de número salva a ficha e não abre
 *    conversa vazia na Inbox.
 * 3. #5314 — "Editar contato" de quem só tem o nome do WhatsApp oferece "Usar
 *    este nome"; o nome só entra no cadastro com o clique e o Salvar.
 *
 * O transporte é dublado como nas vizinhas (`encerramento-atendimento`,
 * `agenda-paciente-confirma`): um servidor HTTP local na porta do
 * `WAHA_API_BASE_URL` do `.env.e2e` (127.0.0.1:3999). Nada vai ao WhatsApp real.
 *
 * Adaptado ao fork: os telefones são CELULARES BR. Aqui o envio só consulta o
 * check-exists quando o número tem duas grafias (com e sem o nono dígito);
 * fixo e estrangeiro seguem sem consulta no envio, como antes. E o fork não
 * grava `metadata.falha_de_envio.natureza`, então a prova é `status` +
 * `error_code` + o texto na tela.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createServer, type Server } from "node:http";

import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

const credentials = credenciaisSupabaseDeTeste();
const db = createClient(credentials.url, credentials.serviceRole, {
  auth: { persistSession: false },
});
const EVIDENCE = ".superpowers/evidence/numero-sem-whatsapp";

/** O fim do número decide a resposta do check-exists (as duas grafias terminam igual). */
const SEM_CONTA = "(27) 99000-1101"; // Iniciar conversa → "não existe"
const INCONCLUSIVO = "(27) 99000-1102"; // Iniciar conversa → 503
const SEM_CONTA_NO_CADASTRO = "+5527990001104"; // Novo contato → "não existe"
const RESPOSTA_DO_CHECK: Record<string, "nao" | "falha"> = {
  "1101": "nao",
  "1102": "falha",
  "1104": "nao",
};

const suffix = randomUUID().slice(0, 8);
const password = `Local-${randomUUID()}!`;
const email = `numero-sem-whatsapp-${suffix}@invariant.test`;
const NOME_DO_WHATSAPP = `Lívia Fictícia ${suffix}`;

let org = "";
let user = "";
let session = "";
let contatoSemNome = "";
let server: Server | undefined;
const envios: string[] = [];
const consultas: string[] = [];

async function insert(table: string, values: Record<string, unknown>): Promise<string> {
  const { data, error } = await db.from(table).insert(values).select("id").single();
  if (error) throw error;
  return data.id as string;
}

async function entrar(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(email);
  await page.getByLabel(/senha/i).fill(password);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app(?:\/|$)/);
}

async function contatoPeloFim(fim: string): Promise<string> {
  const { data, error } = await db
    .from("contacts")
    .select("id")
    .eq("organization_id", org)
    .like("phone_number", `%${fim}`)
    .single();
  if (error) throw error;
  return data.id as string;
}

async function conversasDo(contactId: string): Promise<number> {
  const { count, error } = await db
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("contact_id", contactId);
  if (error) throw error;
  return count ?? 0;
}

test.describe("número sem WhatsApp", () => {
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async () => {
    const base = new URL(process.env.WAHA_API_BASE_URL ?? "");
    expect(["127.0.0.1", "localhost"], "o transporte dublado só sobe em loopback").toContain(
      base.hostname,
    );
    server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", base);
      res.setHeader("content-type", "application/json");
      if (url.pathname === "/api/contacts/check-exists") {
        const phone = url.searchParams.get("phone") ?? "";
        consultas.push(phone);
        const resposta = RESPOSTA_DO_CHECK[phone.slice(-4)];
        if (resposta === "falha") {
          res.statusCode = 503;
          res.end("{}");
          return;
        }
        res.end(
          JSON.stringify(
            resposta === "nao" ? { numberExists: false } : { numberExists: true, chatId: `${phone}@c.us` },
          ),
        );
        return;
      }
      if (url.pathname === "/api/sendText" && req.method === "POST") {
        envios.push(url.pathname);
        res.end(JSON.stringify({ id: `fixture-${randomUUID()}` }));
        return;
      }
      res.end("{}");
    });
    await new Promise<void>((resolve, reject) => {
      server!.once("error", reject);
      server!.listen(Number(base.port), base.hostname, resolve);
    });

    const auth = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (auth.error || !auth.data.user) throw auth.error ?? new Error("auth_user_missing");
    user = auth.data.user.id;
    org = await insert("organizations", {
      slug: `numero-sem-whatsapp-${suffix}`,
      legal_name: "Empresa de teste",
      display_name: "Empresa de teste",
      onboarded_at: new Date().toISOString(),
    });
    await insert("user_organizations", {
      organization_id: org,
      user_id: user,
      role: "admin",
      accepted_at: new Date().toISOString(),
    });
    session = await insert("channel_sessions", {
      organization_id: org,
      waha_session_name: `numero-sem-whatsapp-${suffix}`,
      display_name: "Canal de teste",
      status: "WORKING",
      webhook_secret_encrypted: "\\x00",
    });
    // #5314: chegou pelo WhatsApp, tem só o nome que o canal mostra.
    contatoSemNome = await insert("contacts", {
      organization_id: org,
      display_name: NOME_DO_WHATSAPP,
      phone_number: "+5527990001105",
    });
    mkdirSync(EVIDENCE, { recursive: true });
  });

  test.afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (org) {
      const r = await db.from("organizations").delete().eq("id", org);
      if (r.error) throw r.error;
    }
    if (user) await db.auth.admin.deleteUser(user);
  });

  test("#5298: a tela avisa, a conversa não nasce e o envio antigo falha com motivo", async ({
    page,
  }) => {
    await entrar(page);
    await page.goto("/app/inbox");
    await page.getByRole("button", { name: "Iniciar conversa", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Para quem", { exact: true }).fill(SEM_CONTA);
    await dialog.getByRole("button", { name: "Criar conversa", exact: true }).click();

    await expect(page.getByText("Este número não tem WhatsApp.", { exact: true })).toBeVisible();
    await expect(dialog).toBeVisible();
    await page.screenshot({ path: `${EVIDENCE}/aviso-antes-de-abrir.png`, fullPage: true });
    const semConta = await contatoPeloFim("0001101");
    expect(await conversasDo(semConta)).toBe(0);
    expect(envios).toHaveLength(0);
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();

    // Conversa antiga: não passou pela abertura nova. O envio protege este caminho também.
    const antiga = await insert("conversations", {
      organization_id: org,
      contact_id: semConta,
      channel_session_id: session,
      status: "open",
      assigned_to_user_id: user,
      assignee_kind: "user",
    });
    await page.goto(`/app/inbox/${antiga}`);
    await page.waitForURL(new RegExp(`/app/inbox\\?id=${antiga}`));
    await page.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Teste de recusa definitiva");
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(page.getByTestId("motivo-da-falha")).toContainText("Este número não tem WhatsApp.");
    await expect
      .poll(async () => {
        const { data } = await db
          .from("messages")
          .select("status, error_code")
          .eq("organization_id", org)
          .eq("conversation_id", antiga)
          .eq("direction", "outbound");
        return data ?? [];
      })
      .toEqual([{ status: "failed", error_code: "numero_sem_whatsapp" }]);
    expect(envios).toHaveLength(0);
    await page.screenshot({ path: `${EVIDENCE}/falha-visivel-no-envio.png`, fullPage: true });

    // 503 do check não prova ausência: a conversa abre e a primeira mensagem sai.
    await page.goto("/app/inbox");
    await page.getByRole("button", { name: "Iniciar conversa", exact: true }).click();
    await dialog.getByLabel("Para quem", { exact: true }).fill(INCONCLUSIVO);
    await dialog.getByLabel("Primeira mensagem", { exact: true }).fill("Teste sem confirmação de cadastro");
    await dialog.getByRole("button", { name: "Criar conversa", exact: true }).click();
    await page.waitForURL(/\/app\/inbox\?id=/, { timeout: 30_000 });
    const aberta = new URL(page.url()).searchParams.get("id")!;
    await expect
      .poll(async () => {
        const { data } = await db
          .from("messages")
          .select("status")
          .eq("organization_id", org)
          .eq("conversation_id", aberta)
          .eq("direction", "outbound");
        return (data ?? []).map((m) => m.status as string);
      }, { timeout: 15_000 })
      .toEqual(["sent"]);
    expect(envios).toHaveLength(1);
    expect(consultas.some((p) => p.endsWith("1102"))).toBe(true);
  });

  test("#5438: Novo contato com número sem WhatsApp salva a ficha e não abre conversa", async ({
    page,
  }) => {
    const nome = `Contato sem WhatsApp ${suffix}`;
    await entrar(page);
    await page.goto("/app/contacts");
    await page.getByRole("button", { name: "Novo contato", exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nome", { exact: true }).fill(nome);
    await dialog.getByLabel("Telefone (DDD + número)", { exact: true }).fill(SEM_CONTA_NO_CADASTRO);
    await dialog.getByRole("button", { name: "Criar contato", exact: true }).click();
    await expect(page.getByText("Contato criado", { exact: true })).toBeVisible();

    const { data: contato, error } = await db
      .from("contacts")
      .select("id")
      .eq("organization_id", org)
      .eq("name", nome)
      .single();
    if (error) throw error;
    expect(await conversasDo(contato.id as string)).toBe(0);
    expect(consultas.some((p) => p.endsWith("1104"))).toBe(true);
    await page.screenshot({ path: `${EVIDENCE}/novo-contato-sem-conversa.png`, fullPage: true });
  });

  test("#5314: Editar contato oferece o nome do WhatsApp e só grava com o clique", async ({
    page,
  }) => {
    await entrar(page);
    await page.goto(`/app/contacts/${contatoSemNome}`);
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await page.getByTestId("menu-da-ficha").getByRole("button", { name: "Editar", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const campoNome = dialog.getByLabel("Nome", { exact: true });
    await expect(dialog.getByText("Este contato ainda não tem nome no cadastro.")).toBeVisible();
    await expect(campoNome).toHaveValue("");
    await page.screenshot({ path: `${EVIDENCE}/editar-oferece-nome.png`, fullPage: true });

    await dialog.getByRole("button", { name: `Usar este nome: ${NOME_DO_WHATSAPP}` }).click();
    await expect(campoNome).toHaveValue(NOME_DO_WHATSAPP);
    // Oferecer não grava: até o Salvar, o cadastro segue sem nome.
    const antes = await db.from("contacts").select("name").eq("id", contatoSemNome).single();
    expect(antes.data?.name ?? null).toBeNull();

    await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect
      .poll(async () => (await db.from("contacts").select("name").eq("id", contatoSemNome).single()).data?.name)
      .toBe(NOME_DO_WHATSAPP);
  });
});
