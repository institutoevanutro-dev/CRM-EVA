/**
 * Renderiza o texto que o LEAD vai ler — os componentes de texto do template com os
 * `{{n}}` já substituídos pelos valores.
 *
 * Existe por causa de uma consequência boa do desenho da cadeia: `runBeforeSend`
 * recebe `body: string` e o entrega aos gates de promessa, spinning e disclosure.
 * Passando o template RENDERIZADO como `body`, esses gates avaliam **exatamente o
 * que o contato vai ler** — em vez de o template ser um ponto cego onde a IA poderia
 * prometer o que a tabela de promessas proíbe.
 *
 * Sem isto, "usar template" viraria a forma de escapar dos guardrails de conteúdo.
 */
import { slotKey } from "./build-components";

interface ComponenteTexto {
  type?: string;
  text?: string;
}

/**
 * Junta os textos de HEADER e BODY (nessa ordem) com os valores aplicados.
 *
 * FOOTER fica de fora: é rodapé fixo da marca, nunca carrega parâmetro, e incluí-lo
 * poluiria a análise dos gates com texto que não é da conversa.
 */
export function renderTemplateBody(
  components: unknown,
  values: Record<string, string>,
  _meta: { name: string; language: string; parameterFormat?: string },
): string {
  // O valor é buscado pela chave COMPLETA do componente (`slotKey`), a mesma que o
  // formulário e o montador usam. Pela chave crua, o {{1}} do cabeçalho, o {{1}} do
  // corpo e o "1" de um botão colidiam e o último vencia: o texto gravado divergia
  // do que ia à Meta.
  const lista = Array.isArray(components) ? (components as ComponenteTexto[]) : [];
  const partes: string[] = [];
  for (const c of lista) {
    const tipo = String(c.type ?? "").toUpperCase();
    if (tipo !== "HEADER" && tipo !== "BODY") continue;
    if (typeof c.text !== "string" || c.text.length === 0) continue;
    const kind = tipo === "HEADER" ? "header" : "body";
    partes.push(
      c.text.replace(/\{\{(\w+)\}\}/g, (inteiro, chave: string) => values[slotKey({ kind }, chave)] ?? inteiro),
    );
  }
  return partes.join("\n\n");
}
