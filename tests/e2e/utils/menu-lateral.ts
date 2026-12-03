import { expect, type Page } from "@playwright/test";

/**
 * Desde 14/11 a barra lateral nasce recolhida e só abre com o mouse em cima
 * (pedido do André). Quem usa o menu pela tela faz o mesmo: passa o mouse.
 */
export async function abrirMenuLateral(page: Page): Promise<void> {
  // Sai antes de entrar: depois de escolher uma tela o menu recolhe com o mouse
  // ainda em cima, e só uma nova chegada (mouseenter) o abre de novo.
  const tela = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.mouse.move(tela.width - 5, tela.height / 2);
  await page.getByTestId("barra-lateral").hover();
  await expect(page.getByTestId("barra-lateral").locator("button[aria-expanded]").first()).toBeVisible();
  // A largura anima em 200 ms: medir no meio da animação mede outra coisa.
  await expect
    .poll(() => page.getByTestId("barra-lateral").locator(":scope > div").evaluate((el) => el.getBoundingClientRect().width))
    .toBe(256);
}

/**
 * Telas parecidas dividem uma entrada do menu e aparecem como abas no topo de cada uma
 * (03/12/2026): a entrada abre a primeira, e as irmãs ficam a um clique na faixa.
 */
export function abasDaTela(page: Page, familia: string) {
  return page.getByRole("navigation", { name: `Abas de ${familia}`, exact: true });
}

/**
 * Equipe, Conexões, Etiquetas, Produtos e o resto do que se ajusta de vez em quando não têm
 * linha no menu (03/12/2026): a porta é a página de Configurações, no rodapé do menu.
 */
export async function abrirPorConfiguracoes(page: Page, tela: string): Promise<void> {
  await abrirMenuLateral(page);
  await page.getByTestId("barra-lateral").getByRole("link", { name: "Configurações", exact: true }).click();
  await page.waitForURL(/\/app\/settings$/);
  await page.getByRole("heading", { level: 3, name: tela, exact: true }).click();
}
