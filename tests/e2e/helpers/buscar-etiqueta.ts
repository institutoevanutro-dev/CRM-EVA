import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Acha uma etiqueta pela busca, como quem usa (a lista mostra 25 por vez).
 *
 * O campo já vem no HTML do servidor. Texto digitado antes de a tela ligar pode
 * se perder: a lista segue nas 25 primeiras e a linha nunca aparece, com a
 * prova esperando o teto inteiro. Por isso o preenchimento é repetido até a
 * linha estar à vista.
 */
export async function buscarEtiqueta(page: Page, termo: string, linha: Locator, teto = 60_000): Promise<void> {
  await expect(async () => {
    await page.getByRole("searchbox", { name: "Buscar etiqueta" }).fill(termo);
    await expect(linha).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: teto });
}
