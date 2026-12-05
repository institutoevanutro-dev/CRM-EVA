import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Abre uma sanfona (`<details>`) clicando no resumo, como a pessoa faz. Se já
 * está aberta (o funil único, a mídia recém-criada), não mexe.
 */
export async function abrirSanfona(sanfona: Locator): Promise<Locator> {
  if ((await sanfona.getAttribute("open")) === null) await sanfona.locator(":scope > summary").click();
  await expect(sanfona).toHaveAttribute("open", "");
  return sanfona;
}

/**
 * Configurações › Etapas do funil abre dobrada: uma linha por funil e, dentro
 * dela, um bloco por assunto. Sem `pipelineId`, abre o primeiro funil da tela.
 */
export async function abrirBlocoDoFunil(
  page: Page,
  bloco: "etapas" | "mapeamento" | "campos",
  pipelineId?: string,
): Promise<Locator> {
  const funil = pipelineId
    ? page.locator(`details[data-funil="${pipelineId}"]`)
    : page.locator("details[data-funil]").first();
  await abrirSanfona(funil);
  return abrirSanfona(funil.locator(`details[data-bloco="${bloco}"]`));
}
