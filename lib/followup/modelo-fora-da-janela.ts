/**
 * O modelo aprovado que um passo fixo (texto ou mídia) usa fora das 24h —
 * QUAIS valores ele leva e O QUE fica faltando.
 *
 * Uma regra só, usada pelos dois lados que precisam dela: a publicação
 * (`validate-publish.ts`, com o operador na tela) e o envio (`followup-turn.ts`,
 * sem ninguém olhando). Se cada lado montasse os valores do seu jeito, o fluxo
 * publicaria verde e o envio recusaria — ou o contrário.
 *
 * Ordem dos valores: o que o PASSO define vence o link salvo no modelo
 * (`meta_templates.saved_values`, só mídia — migration 0382). Valor em branco
 * não conta: variável do contato que não teve valor deixa o campo vazio, e a
 * plataforma recusa campo vazio.
 *
 * O cabeçalho de mídia do passo de MÍDIA é a foto do próprio passo: quem a põe
 * é o envio (`app/api/v1/messages/_handler.ts`, URL assinada curta), então ele
 * não conta como faltando aqui.
 */
import { missingSlots } from "@/lib/channels/meta/build-components";
import { describeAddress, type ParamSlot, type TemplateContract } from "@/lib/channels/meta/template-contract";
import { mesclarValoresSalvos } from "@/lib/channels/meta/valores-salvos";

const MIDIA = new Set(["image", "video", "document"]);

/** Valores do envio: links salvos no modelo + valores (não vazios) do passo, que vencem. */
export function valoresDoModelo(
  contrato: TemplateContract,
  salvos: unknown,
  doPasso: Record<string, string>,
): Record<string, string> {
  const base = mesclarValoresSalvos(contrato, (salvos ?? {}) as Record<string, unknown>, {});
  const valores: Record<string, string> = base.ok ? { ...base.valores } : {};
  for (const [chave, valor] of Object.entries(doPasso)) {
    if (valor.trim() !== "") valores[chave] = valor.trim();
  }
  return valores;
}

/** Campos do modelo sem valor. `midiaDoPasso`: o cabeçalho de mídia vem da foto do passo. */
export function camposSemValor(
  contrato: TemplateContract,
  valores: Record<string, string>,
  midiaDoPasso: boolean,
): ParamSlot[] {
  return missingSlots(contrato, valores).filter(
    (s) => !(midiaDoPasso && s.address.kind === "header" && MIDIA.has(s.expects)),
  );
}

/** "corpo {{1}}, cabeçalho {{1}}" — o nome de cada buraco, para o operador saber qual preencher. */
export function nomesDosCampos(slots: readonly ParamSlot[]): string {
  return slots.map((s) => `${describeAddress(s.address)} {{${s.key}}}`).join(", ");
}
