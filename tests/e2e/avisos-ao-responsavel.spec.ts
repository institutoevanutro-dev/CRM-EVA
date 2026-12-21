import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";

import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { TEXTO_DO_TESTE, TITULO_DO_HANDOFF, tituloDaTarefaDoCaso } from "../../lib/avisos-ao-responsavel/regras";
import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

/**
 * AVISOS AO RESPONSÁVEL — pela tela (spec 2026-12-05, migration 0456).
 *
 *   1. o gerente cadastra o WhatsApp do atendente em Equipe e o confirma com
 *      "Enviar teste" (o receptor recebe a frase fixa);
 *   2. escolhe o atendente para o assunto Clínico e como responsável padrão
 *      (que recebe o pedido de atendente) em Distribuição de atendimento;
 *   3. a IA abre um caso clínico (linha em `agent_cases`, como o motor grava;
 *      a IA não roda no e2e) e o dreno do event_log manda o WhatsApp — o
 *      RECEPTOR na porta do WAHA prova o texto que saiu;
 *   4. Atendimentos diz "Responsável: … · avisado às HHhMM";
 *   5. Tarefas mostra a tarefa, de título neutro, para o atendente, com o link
 *      "Abrir atendimento";
 *   6. o pedido de atendente (linha em `agent_inbox_items`, como o handoff
 *      grava) vira WhatsApp, sai da Central e Tarefas mostra "Abrir conversa" —
 *      o link que depende do embed `avisos_ao_responsavel(...)` a partir de
 *      `crm_tasks`, aqui contra o PostgREST de verdade;
 *   7. o atendente responde "ok" pelo webhook de produção, e o número dele não
 *      vira contato nem mensagem — e, como controle, a mensagem do PACIENTE pelo
 *      mesmo webhook chega à conversa (senão o verde mediria o vazio);
 *   8. o caso resolvido fecha a tarefa.
 *
 * Organização própria, criada aqui e apagada no fim. Receptor como em
 * `agenda-paciente-confirma.spec.ts`: o `.env.e2e` aponta o WAHA para
 * `127.0.0.1:3999`, onde não há ninguém. Nomes e números são fictícios.
 */
const credenciais = credenciaisSupabaseDeTeste();
const db = createClient(credenciais.url, credenciais.serviceRole, { auth: { persistSession: false } });
const senha = `Local-${randomUUID()}!`;
const ATENDENTE = "Rubens Avisos Fictício";
const ZAP_ATENDENTE = "5527990001401";
const TITULO = "Pedido de receita e exames laboratoriais";
// A tarefa do caso NÃO leva o título do caso (LGPD: tarefa é lida por quase todo papel).
const TAREFA_DO_CASO = tituloDaTarefaDoCaso("Clínico");

test.describe.configure({ timeout: 240_000 });

const orgs: string[] = [];
const usuarios: string[] = [];

async function inserir(tabela: string, valor: Record<string, unknown>): Promise<string> {
  const { data, error } = await db.from(tabela).insert(valor).select("id").single();
  if (error) throw new Error(`${tabela}: ${error.message}`);
  return (data as { id: string }).id;
}

async function usuario(nome: string, email: string): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { full_name: nome },
  });
  if (error || !data.user) throw error ?? new Error("usuário não criado");
  usuarios.push(data.user.id);
  return data.user.id;
}

async function fixture() {
  const gerenteEmail = `avisos-gerente-${randomUUID()}@invariant.test`;
  const gerente = await usuario("Gerente Avisos Fictício", gerenteEmail);
  const atendente = await usuario(ATENDENTE, `avisos-atendente-${randomUUID()}@invariant.test`);
  const org = await inserir("organizations", {
    slug: `avisos-${randomUUID()}`,
    display_name: "Clínica Avisos ao Responsável",
    legal_name: "Clínica Avisos ao Responsável",
    onboarded_at: new Date().toISOString(),
  });
  orgs.push(org);
  for (const [user_id, role] of [
    [gerente, "admin"],
    [atendente, "agent"],
  ]) {
    await inserir("user_organizations", { organization_id: org, user_id, role, accepted_at: new Date().toISOString() });
  }
  const webhookToken = `e2e-avisos-${randomUUID()}`;
  const sessao = `e2e-avisos-${randomUUID()}`;
  const canal = await inserir("channel_sessions", {
    organization_id: org,
    waha_session_name: sessao,
    display_name: "Número da clínica E2E",
    status: "WORKING",
    webhook_secret_encrypted: "\\x00",
    webhook_path_token: webhookToken,
  });
  // Janela 0h–24h: a hora do CI não pode decidir a spec.
  const janela = await db
    .from("channel_knobs")
    .upsert(
      { organization_id: org, channel_session_id: canal, window_start_hour: 0, window_end_hour: 24, allow_sunday: true },
      { onConflict: "organization_id,channel_session_id" },
    );
  if (janela.error) throw janela.error;
  const contato = await inserir("contacts", { organization_id: org, name: "Otávio Fictício", phone_number: "+5527990009901" });
  const conversa = await inserir("conversations", {
    organization_id: org,
    contact_id: contato,
    channel_session_id: canal,
    status: "open",
    is_group: false,
  });
  return { org, gerenteEmail, webhookToken, sessao, contato, conversa };
}

interface Receptor {
  envios: Array<{ chatId: string; text: string }>;
  fechar: () => Promise<void>;
}

async function subirReceptor(numeros: string[]): Promise<Receptor> {
  const base = new URL(process.env.WAHA_API_BASE_URL ?? "");
  expect(["127.0.0.1", "localhost"], "o receptor só sobe em loopback").toContain(base.hostname);
  const envios: Receptor["envios"] = [];
  const server: Server = createServer((req, res) => {
    let corpo = "";
    req.on("data", (c: Buffer) => (corpo += c.toString("utf8")));
    req.on("end", () => {
      const url = new URL(req.url ?? "/", base);
      let resposta: unknown = {};
      if (url.pathname === "/api/contacts/check-exists") {
        const fone = url.searchParams.get("phone") ?? "";
        resposta = numeros.includes(fone) ? { numberExists: true, chatId: `${fone}@c.us` } : { numberExists: false };
      } else if (url.pathname === "/api/sendText" && req.method === "POST") {
        const { chatId, text } = JSON.parse(corpo || "{}") as { chatId?: string; text?: string };
        envios.push({ chatId: chatId ?? "", text: text ?? "" });
        resposta = { id: `3EB0E2E${randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}` };
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(resposta));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(base.port), base.hostname, resolve);
  });
  return { envios, fechar: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

function segredoDoCron(): string {
  const s = process.env.INTERNAL_CRON_SECRET || process.env.INTERNAL_SECRET;
  if (!s) throw new Error("O e2e precisa da credencial local do cron (INTERNAL_SECRET).");
  return s;
}

async function drenar(page: Page) {
  const r = await page.request.post("/api/v1/cron/event-log-drain", {
    headers: { authorization: `Bearer ${segredoDoCron()}` },
  });
  expect(r.status(), await r.text()).toBe(200);
}

/** O que o receptor guardou para o número do atendente, na ordem em que chegou. */
function paraOAtendente(receptor: Receptor): string[] {
  return receptor.envios.filter((e) => e.chatId.startsWith(ZAP_ATENDENTE)).map((e) => e.text);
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

test.afterAll(async () => {
  test.setTimeout(120_000);
  for (const org of orgs) {
    const r = await db.from("organizations").delete().eq("id", org);
    if (r.error) throw r.error;
  }
  for (const id of usuarios) {
    const r = await db.auth.admin.deleteUser(id);
    if (r.error) throw r.error;
  }
});

test("o caso clínico e o pedido de atendente viram tarefa e WhatsApp para quem resolve o assunto", async ({
  page,
}, info) => {
  const f = await fixture();
  const receptor = await subirReceptor([ZAP_ATENDENTE]);
  try {
    await entrar(page, f.gerenteEmail);

    await test.step("1 · o gerente cadastra o WhatsApp do atendente em Equipe", async () => {
      await page.goto("/app/team");
      await page.getByRole("button", { name: `WhatsApp para avisos: ${ATENDENTE}` }).click();
      const dialogo = page.getByRole("dialog");
      await dialogo.getByLabel(ATENDENTE, { exact: true }).fill("(27) 99000-1401");
      await dialogo.getByRole("button", { name: "Salvar" }).click();
      await expect(page.getByText("WhatsApp salvo.")).toBeVisible();
      await expect(page.getByText("WhatsApp para avisos: (27) 99000-1401")).toBeVisible();
      await evidencia(page, info, "1-whatsapp-para-avisos");

      // "Enviar teste" vai ao número SALVO, pelo número da clínica.
      await page.getByRole("button", { name: `WhatsApp para avisos: ${ATENDENTE}` }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Enviar teste" }).click();
      await expect(page.getByText("Mensagem de teste enviada. Confira no celular.")).toBeVisible();
      expect(paraOAtendente(receptor)).toEqual([TEXTO_DO_TESTE]);
      await evidencia(page, info, "1-enviar-teste");
      await page.keyboard.press("Escape");
      // Daqui em diante o receptor conta só os avisos.
      receptor.envios.length = 0;
    });

    await test.step("2 · escolhe o atendente para o assunto Clínico e como responsável padrão", async () => {
      await page.goto("/app/settings/atendimento");
      // A sanfona: o mesmo título também é o cabeçalho de um formulário dentro dela.
      await page.locator("summary").filter({ hasText: "Quando uma pessoa responde o cliente" }).click();
      const cartao = page.getByTestId("responsaveis-por-assunto");
      for (const assunto of ["Clínico", "Conversa que a IA passa para uma pessoa e o que não tiver dono"]) {
        await cartao.getByRole("combobox", { name: assunto }).click();
        await page.getByRole("option", { name: ATENDENTE }).click();
      }
      await cartao.getByRole("button", { name: "Salvar" }).click();
      await expect(page.getByText("Responsáveis salvos.")).toBeVisible();
      await evidencia(page, info, "2-quem-resolve-cada-assunto");
    });

    const caso = await inserir("agent_cases", {
      organization_id: f.org,
      conversation_id: f.conversa,
      title: TITULO,
      summary: "Resumo que não pode sair no WhatsApp",
      blocker: "Bloqueio que não pode sair no WhatsApp",
      kind: "clinico",
    });

    await test.step("3 · a IA abre o caso, e o WhatsApp do atendente recebe as quatro linhas", async () => {
      await expect
        .poll(
          async () => {
            await drenar(page);
            return paraOAtendente(receptor).length;
          },
          { timeout: 60_000, intervals: [1_000, 2_000, 5_000] },
        )
        .toBe(1);
      const linhas = paraOAtendente(receptor)[0]!.split("\n");
      expect(linhas.slice(0, 3)).toEqual(["Atendimento para você (Clínico)", TITULO, "Paciente: Otávio"]);
      // O link abre a CONVERSA (pedido do dono, 21/12/2026), não a tela do caso.
      expect(linhas[3]).toMatch(new RegExp(`^Abrir: https?://.+/app/inbox/${f.conversa}$`));
      expect(linhas.join("\n")).not.toContain("não pode sair");
    });

    await test.step("3b · o link do aviso abre a conversa com o resumo do caso no topo", async () => {
      await page.goto(`/app/inbox/${f.conversa}`);
      const cartao = page.getByRole("region", { name: "Aguardando você" });
      await expect(cartao).toBeVisible();
      await expect(cartao.getByText("Resumo que não pode sair no WhatsApp")).toBeVisible();
      await expect(cartao.getByText("Bloqueio que não pode sair no WhatsApp")).toHaveCount(0);
      await expect(cartao.getByRole("link", { name: "Mais opções" })).toHaveAttribute("href", `/app/ai/cases?caso=${caso}`);
      await evidencia(page, info, "3b-caso-no-topo-da-conversa");
    });

    await test.step("4 · Atendimentos diz quem ficou com o caso e que foi avisado", async () => {
      await page.goto("/app/ai/cases");
      const linha = page.getByTestId("case-item").filter({ hasText: TITULO });
      await expect(linha.getByTestId("responsavel-do-caso")).toHaveText(
        new RegExp(`^Responsável: ${ATENDENTE} · avisado às \\d{2}h\\d{2}$`),
      );
      await evidencia(page, info, "4-atendimentos");
    });

    await test.step("5 · Tarefas mostra a tarefa e o caminho para o atendimento", async () => {
      await page.goto("/app/tasks");
      const linha = page.getByTestId("linha-da-tarefa").filter({ hasText: TAREFA_DO_CASO });
      await expect(linha).toBeVisible();
      await expect(linha).not.toContainText(TITULO);
      await expect(linha.getByTestId("responsavel-da-tarefa")).toContainText(ATENDENTE);
      const origem = linha.getByTestId("origem-da-tarefa");
      await expect(origem).toHaveText("Abrir atendimento");
      await expect(origem).toHaveAttribute("href", `/app/ai/cases?caso=${caso}`);
      await evidencia(page, info, "5-tarefas");
    });

    await test.step("6 · o pedido de atendente vira WhatsApp, sai da Central e mostra 'Abrir conversa'", async () => {
      // A mesma linha que `performHumanHandoff` grava: ref no CONTATO.
      const pedido = await inserir("agent_inbox_items", {
        organization_id: f.org,
        kind: "handoff",
        severity: "critical",
        title: "Handoff humano solicitado — assumir a conversa",
        body: "Resumo que não pode sair no WhatsApp",
        ref_kind: "contact",
        ref_id: f.contato,
      });
      await expect
        .poll(
          async () => {
            await drenar(page);
            return paraOAtendente(receptor).length;
          },
          { timeout: 60_000, intervals: [1_000, 2_000, 5_000] },
        )
        .toBe(2);
      const linhas = paraOAtendente(receptor)[1]!.split("\n");
      expect(linhas.slice(0, 2)).toEqual([TITULO_DO_HANDOFF, "Paciente: Otávio"]);
      expect(linhas[2]).toMatch(new RegExp(`^Abrir: https?://.+/app/inbox/${f.conversa}$`));
      expect(linhas.join("\n")).not.toContain("não pode sair");

      // Entregue, o pedido sai da Central.
      const { data: item, error } = await db.from("agent_inbox_items").select("status").eq("id", pedido).single();
      if (error) throw error;
      expect((item as { status: string }).status).toBe("resolved");

      await page.goto("/app/tasks");
      const linha = page.getByTestId("linha-da-tarefa").filter({ hasText: TITULO_DO_HANDOFF });
      await expect(linha).toBeVisible();
      const origem = linha.getByTestId("origem-da-tarefa");
      await expect(origem).toHaveText("Abrir conversa");
      await expect(origem).toHaveAttribute("href", `/app/inbox/${f.conversa}`);
      // A tarefa do caso continua com o link dela na mesma lista.
      await expect(
        page.getByTestId("linha-da-tarefa").filter({ hasText: TAREFA_DO_CASO }).getByTestId("origem-da-tarefa"),
      ).toHaveText("Abrir atendimento");
      await evidencia(page, info, "6-tarefas-com-pedido-de-atendente");
    });

    await test.step("7 · o 'ok' do atendente não vira contato", async () => {
      const r = await page.request.post(`/api/v1/webhooks/waha/${f.webhookToken}`, {
        data: {
          event: "message",
          session: f.sessao,
          payload: {
            id: `e2e-avisos-${randomUUID()}`,
            from: `${ZAP_ATENDENTE}@c.us`,
            fromMe: false,
            body: "ok",
            timestamp: Math.floor(Date.now() / 1000),
            _data: { notifyName: "Rubens" },
          },
        },
      });
      expect(r.status(), await r.text()).toBe(200);
      const { count } = await db
        .from("contacts")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", f.org)
        .like("phone_number", "%990001401");
      expect(count, "o número de aviso da equipe virou contato").toBe(0);
      const { count: doAtendente } = await db
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", f.org)
        .eq("direction", "inbound")
        .eq("body", "ok");
      expect(doAtendente, "o 'ok' da equipe virou mensagem").toBe(0);

      // Controle positivo: o MESMO webhook, com o número do paciente, entra.
      const doPaciente = `Ainda preciso da receita ${randomUUID().slice(0, 8)}`;
      const rp = await page.request.post(`/api/v1/webhooks/waha/${f.webhookToken}`, {
        data: {
          event: "message",
          session: f.sessao,
          payload: {
            id: `e2e-avisos-${randomUUID()}`,
            from: "5527990009901@c.us",
            fromMe: false,
            body: doPaciente,
            timestamp: Math.floor(Date.now() / 1000),
            _data: { notifyName: "Otávio" },
          },
        },
      });
      expect(rp.status(), await rp.text()).toBe(200);
      await expect
        .poll(
          async () => {
            const { data } = await db
              .from("messages")
              .select("conversation_id")
              .eq("organization_id", f.org)
              .eq("body", doPaciente);
            return (data as Array<{ conversation_id: string }> | null)?.map((m) => m.conversation_id) ?? [];
          },
          { timeout: 30_000, intervals: [500, 1_000, 2_000] },
        )
        .toEqual([f.conversa]);
    });

    await test.step("8 · o caso resolvido fecha a tarefa", async () => {
      const fim = await db
        .from("agent_cases")
        .update({ status: "resolved", closed_at: new Date().toISOString() })
        .eq("id", caso);
      if (fim.error) throw fim.error;
      await expect
        .poll(
          async () => {
            await drenar(page);
            const { data } = await db.from("crm_tasks").select("status").eq("organization_id", f.org).eq("case_id", caso).single();
            return (data as { status: string } | null)?.status;
          },
          { timeout: 60_000, intervals: [1_000, 2_000, 5_000] },
        )
        .toBe("done");
    });
  } finally {
    await receptor.fechar();
  }
});
