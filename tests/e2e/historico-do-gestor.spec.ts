/**
 * O gestor vê o Histórico de alterações (migration 0458), pela tela.
 *
 * O menu e a tela já aceitavam o gestor ("Visível para gestores e
 * administradores"), mas a policy do banco só entregava as linhas ao
 * administrador: o gestor abria /app/audit e via a lista vazia, sem erro.
 *
 * A prova é a do usuário: o `manager` do seed entra com e-mail e senha, abre
 * o Histórico e acha a linha gravada na organização dele. O isolamento entre
 * organizações e o veto a atendente e leitor ficam provados no banco, em
 * tests/invariants/historico-visivel-ao-gestor.test.ts.
 */
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";
import { esquecerOrganizacaoAtiva } from "./helpers/esquecer-organizacao-ativa";

interface Creds {
  password: string;
  org_id: string;
  users: Record<string, { id: string; email: string } | undefined>;
}

const RAIZ = process.cwd();
const EVIDENCIA = path.join(RAIZ, ".superpowers/evidence/historico-do-gestor");
const ACAO = `e2e.historico_do_gestor.${randomUUID().slice(0, 8)}`;

function lerCreds(): Creds {
  const p = path.join(RAIZ, ".e2e-creds.json");
  if (!fs.existsSync(p)) throw new Error("`.e2e-creds.json` ausente — rode `scripts/seed-e2e-credentials.ts`");
  return JSON.parse(fs.readFileSync(p, "utf8")) as Creds;
}

test.describe("Histórico de alterações — o gestor vê", () => {
  test("o gestor entra, abre o Histórico e vê a linha da própria clínica", async ({ page }, info) => {
    const creds = lerCreds();
    const gestor = creds.users.manager;
    if (!gestor) throw new Error(".e2e-creds.json sem o usuário `manager`");

    // O `manager` do seed é compartilhado: outra spec pode tê-lo deixado na
    // segunda organização. Volta ao estado do seed, que abre na org do creds.
    await esquecerOrganizacaoAtiva(gestor.id);

    const c = credenciaisSupabaseDeTeste();
    const servico = createClient(c.url, c.serviceRole, { auth: { persistSession: false } });
    const { error } = await servico
      .from("api_audit_log")
      .insert({ organization_id: creds.org_id, action: ACAO, actor_user_id: gestor.id });
    expect(error, error?.message).toBeNull();

    await page.goto("/login");
    await page.getByLabel(/e-?mail/i).fill(gestor.email);
    await page.getByLabel(/senha/i).fill(creds.password);
    await page.getByRole("button", { name: /entrar/i }).click();
    await page.waitForURL(/\/app(\/|$)/, { timeout: 20_000 });

    await page.goto("/app/audit");
    await expect(page.getByRole("heading", { name: "Histórico de alterações" })).toBeVisible({ timeout: 20_000 });
    // A ação de teste não tem frase traduzida, então a tela mostra o código.
    const linha = page.getByRole("row").filter({ hasText: ACAO });
    await expect(linha).toHaveCount(1, { timeout: 20_000 });
    await expect(page.getByText("Nenhuma alteração no período.")).toHaveCount(0);

    fs.mkdirSync(EVIDENCIA, { recursive: true });
    const arquivo = path.join(EVIDENCIA, "gestor-ve-o-historico.png");
    await page.screenshot({ path: arquivo, fullPage: true });
    await info.attach("gestor-ve-o-historico", { path: arquivo, contentType: "image/png" });
  });
});
