import { expect, type Page } from "@playwright/test";

/**
 * A Central mostra um assunto por linha, e acima de 20 abertos as linhas vêm
 * FECHADAS — os avisos de um assunto só entram na página quando ele abre.
 *
 * Prova que procura um aviso pelo título numa organização compartilhada entre
 * specs (a do `.e2e-creds.json`) não sabe quantos abertos ela tem: abre tudo
 * antes de procurar. Sem isto, "o aviso não está na tela" ficaria verdadeiro
 * só porque a linha estava fechada.
 */
export async function abrirAssuntosDaCentral(page: Page): Promise<void> {
  // A aba só escreve o número depois que a lista chegou.
  await expect(page.getByRole("tab", { name: /^Abertos \(\d+\)/ })).toBeVisible({ timeout: 30_000 });
  const fechada = page.locator('[data-testid="inbox-assunto"]:not([open]) > summary');
  while ((await fechada.count()) > 0) await fechada.first().click();
  // Acima de 50 abertos cada assunto busca a sua lista ao abrir. Todo assunto tem
  // ao menos um aviso: enquanto algum aberto está sem nenhum, a lista ainda não
  // chegou — e um "não está na tela" medido aí passaria vazio.
  await expect(
    page.locator('[data-testid="inbox-assunto"][open]:not(:has([data-testid="inbox-item"]))'),
  ).toHaveCount(0, { timeout: 30_000 });
}
