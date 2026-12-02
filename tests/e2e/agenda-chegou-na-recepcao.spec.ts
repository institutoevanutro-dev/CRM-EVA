import { randomInt, randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";
import { esperarAgenda } from "./helpers/tela-agenda";

/**
 * A RECEPÇÃO MARCA "CHEGOU" E DESFAZ — pela tela (0447).
 *
 * No compromisso de hoje, Agendado e com paciente, a recepção abre o painel,
 * clica "Chegou", vê "Chegou às … · marcado por …", fecha o painel e a grade
 * mostra a porta no canto do bloco. Reabre, clica "Desfazer" e o botão volta.
 *
 * Organização própria, criada aqui e apagada no fim, como em
 * `agenda-paciente-confirma` (de onde vêm a fixture e os ajudantes).
 */
// O `.env.e2e` chega ao `process.env` pelo `playwright.config.ts` (`publicarNoProcesso`).
const credenciais = credenciaisSupabaseDeTeste();
const db = createClient(credenciais.url, credenciais.serviceRole, { auth: { persistSession: false } });
const senha = `Local-${randomUUID()}!`;

test.describe.configure({ timeout: 180_000 });

const orgs: string[] = [];
const usuarios: string[] = [];

async function inserir(tabela: string, valor: Record<string, unknown>): Promise<string> {
  const { data, error } = await db.from(tabela).insert(valor).select("id").single();
  if (error) throw new Error(`${tabela}: ${error.message}`);
  return (data as { id: string }).id;
}

/** Telefone móvel de SP com o nono dígito: 13 dígitos, como o WhatsApp o manda. */
const telefone = () => `55119${randomInt(10_000_000, 99_999_999)}`;

async function organizacaoDeTeste() {
  const email = `chegou-recepcao-${randomUUID()}@invariant.test`;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { full_name: "Recepção Chegou Teste" },
  });
  if (error || !data.user) throw error ?? new Error("usuário não criado");
  const usuario = data.user.id;
  usuarios.push(usuario);
  const org = await inserir("organizations", {
    slug: `chegou-recepcao-${randomUUID()}`,
    display_name: "Clínica Chegou na Recepção",
    legal_name: "Clínica Chegou na Recepção",
    onboarded_at: new Date().toISOString(),
  });
  orgs.push(org);
  await inserir("user_organizations", {
    organization_id: org,
    user_id: usuario,
    role: "admin",
    accepted_at: new Date().toISOString(),
  });

  const canal = await inserir("channel_sessions", {
    organization_id: org,
    waha_session_name: `e2e-chegou-${randomUUID()}`,
    display_name: "Número da clínica E2E",
    status: "WORKING",
    webhook_secret_encrypted: "\\x00",
    webhook_path_token: `e2e-chegou-${randomUUID()}`,
  });
  const disponibilidade = await db.from("attendant_availability").upsert(
    {
      organization_id: org,
      user_id: usuario,
      is_available: true,
      schedule: {
        timezone: "America/Sao_Paulo",
        windows: [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, start: "07:00", end: "21:00" })),
      },
    },
    { onConflict: "organization_id,user_id" },
  );
  if (disponibilidade.error) throw disponibilidade.error;

  const tipo = await inserir("calendar_event_types", {
    organization_id: org,
    name: `Consulta Chegou ${randomUUID().slice(0, 6)}`,
    slug: `consulta-chegou-${randomUUID().slice(0, 8)}`,
    duration_minutes: 30,
    minimum_notice_minutes: 60,
    booking_window_days: 60,
    is_active: true,
    default_owner_user_id: usuario,
  });

  async function paciente(nome: string) {
    const digitos = telefone();
    const contato = await inserir("contacts", {
      organization_id: org,
      name: nome,
      display_name: nome,
      phone_number: `+${digitos}`,
    });
    const conversa = await inserir("conversations", {
      organization_id: org,
      contact_id: contato,
      channel_session_id: canal,
      status: "open",
      assigned_to_user_id: usuario,
    });
    return { contato, conversa, digitos };
  }

  /** Compromisso Agendado que começa daqui a `minutos` (negativo: já começou). */
  async function compromisso(p: Awaited<ReturnType<typeof paciente>>, titulo: string, minutos: number) {
    const inicio = Date.now() + minutos * 60_000;
    return inserir("calendar_appointments", {
      organization_id: org,
      contact_id: p.contato,
      conversation_id: p.conversa,
      event_type_id: tipo,
      owner_user_id: usuario,
      title: titulo,
      status: "confirmed",
      starts_at: new Date(inicio).toISOString(),
      ends_at: new Date(inicio + 30 * 60_000).toISOString(),
    });
  }

  return { org, usuario, email, paciente, compromisso };
}

async function entrar(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(email);
  await page.getByLabel(/senha/i).fill(senha);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app(?:\/|$)/, { timeout: 60_000 });
}

async function evidencia(page: Page, info: TestInfo, nome: string) {
  await page.screenshot({ path: info.outputPath(`${nome}.png`), fullPage: true });
}

/**
 * O cartão na grade. A semana desenhada é a de hoje; um compromisso daqui a
 * 40 min que cai na segunda-feira seguinte (domingo à noite) está na próxima.
 */
async function cartaoNaGrade(page: Page, id: string) {
  await page.goto("/app/agenda");
  await esperarAgenda(page, 30_000);
  const cartao = page.getByTestId(`agendamento-${id}`);
  const nestaSemana = await cartao.waitFor({ state: "visible", timeout: 15_000 }).then(
    () => true,
    () => false,
  );
  if (!nestaSemana) {
    await page.getByTestId("periodo-seguinte").click();
    await expect(cartao, "o compromisso não apareceu nem na semana seguinte").toBeVisible({ timeout: 20_000 });
  }
  return cartao;
}

/** O dia (`YYYY-MM-DD`) no fuso padrão do compromisso (`calendar_appointments.time_zone`). */
const diaEmSaoPaulo = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(ms);

test.afterAll(async () => {
  test.setTimeout(120_000);
  for (const org of orgs) {
    const r = await db.from("organizations").delete().eq("id", org);
    if (r.error) throw r.error;
  }
  for (const usuario of usuarios) {
    const r = await db.auth.admin.deleteUser(usuario);
    if (r.error) throw r.error;
  }
});

test("a recepção marca Chegou e desfaz pela Agenda; a grade mostra a porta", async ({ page }, info) => {
  const f = await organizacaoDeTeste();
  const p = await f.paciente("Maria Fictícia Teste");
  // Daqui a 40 min: é de hoje e ainda não começou (a marca vale antes do horário).
  // Depois das 23h20 em São Paulo, +40 cairia amanhã e o botão não apareceria:
  // aí o compromisso começou há 30 min, ainda hoje (a marca vale o dia inteiro).
  const minutos = diaEmSaoPaulo(Date.now()) === diaEmSaoPaulo(Date.now() + 40 * 60_000) ? 40 : -30;
  const id = await f.compromisso(p, "Consulta de teste", minutos);

  await entrar(page, f.email);
  const cartao = await cartaoNaGrade(page, id);
  await cartao.click();

  await page.getByTestId("acao-chegou").click();
  await expect(page.getByTestId("chegada-do-paciente")).toContainText("Chegou às", { timeout: 20_000 });
  await expect(page.getByTestId("acao-chegou")).toHaveCount(0);
  await evidencia(page, info, "chegou-marcado");

  await page.keyboard.press("Escape");
  await expect(page.getByTestId(`chegou-${id}`)).toBeVisible({ timeout: 20_000 });

  await cartao.click();
  await page.getByTestId("acao-desfazer-chegada").click();
  await expect(page.getByTestId("chegada-do-paciente")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("acao-chegou")).toBeVisible({ timeout: 20_000 });
  await evidencia(page, info, "chegou-desfeito");
});
