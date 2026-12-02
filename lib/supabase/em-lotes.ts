/**
 * Consulta com `.in(coluna, ids)` quebrada em lotes — para listas que crescem
 * com o tamanho da organização.
 *
 * O PostgREST DEVOLVE a query inteira no header `Content-Location` da resposta.
 * Com ~400 uuids num `.in()` esse header passa de 16 KB, que é o teto padrão de
 * header do Node (`--max-http-header-size`): o `fetch` do supabase-js falha com
 * `UND_ERR_HEADERS_OVERFLOW` ANTES de ler o corpo, e o erro chega como
 * "TypeError: fetch failed" — sem dizer que o problema é tamanho. Foi assim que
 * o quadro de um funil com 415 leads parou de abrir.
 *
 * Cada uuid custa 39 bytes na URL (36 + a vírgula codificada `%2C`).
 * 300 uuids ≈ 11,7 KB: cabem com ~4 KB de folga para o resto do header e os
 * outros filtros. Medido em produção em 07/10/2026: um `.in()` com 404 uuids
 * (~16 KB de URL) respondeu 200 em 0,15 s — mas isso é o TETO, colado nos
 * 16 KB do Node, e não lugar para morar. Era 100 até o incidente de 07/10: o
 * quadro de ~800 negócios fazia 8 idas ao banco por tabela, ~44 por abertura.
 *
 * A ordem do resultado é a de cada lote, concatenada. Quem depende de ordem
 * GLOBAL tem que reordenar; ordem DENTRO de um mesmo valor da coluna do `.in()`
 * (ex.: conversas de um contato) sobrevive, porque cada valor cai num lote só.
 */
export const IDS_POR_LOTE = 300;

/**
 * `porLote` existe para lista que NÃO é de uuid. O teto de 300 foi medido com
 * uuids (39 bytes cada na URL); um e-mail ou um código de produto pode ter o
 * dobro disso, e 300 deles estouram o mesmo header. Quem passa texto livre
 * escolhe um lote menor.
 */
export async function buscaEmLotes<T>(
  ids: readonly string[],
  consulta: (lote: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  porLote: number = IDS_POR_LOTE,
): Promise<{ data: T[]; error: { message: string } | null }> {
  if (ids.length === 0) return { data: [], error: null };
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += porLote) {
    lotes.push(ids.slice(i, i + porLote));
  }
  const respostas = await Promise.all(lotes.map((lote) => consulta(lote)));
  const data: T[] = [];
  for (const r of respostas) {
    if (r.error) return { data: [], error: r.error };
    data.push(...(r.data ?? []));
  }
  return { data, error: null };
}

/**
 * O código de uma leitura que falhou, para o log.
 *
 * Em erro de REDE o postgrest-js devolve `code` vazio; o código da causa (ex.:
 * `UND_ERR_HEADERS_OVERFLOW`) só existe em `details`, na linha
 * "Caused by: ... (CODIGO)". Dali sai o código, e mais nada: a URL do pedido
 * carrega os valores do `.in()` e os `details` trazem a pilha inteira.
 */
export function codigoDaFalha(erro: { message: string; code?: unknown; details?: unknown }): string | null {
  if (erro.code) return String(erro.code);
  return typeof erro.details === "string" ? (/\(([A-Z][A-Z0-9_]+)\)/.exec(erro.details)?.[1] ?? null) : null;
}
