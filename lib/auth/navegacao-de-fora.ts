/**
 * A navegação de DOCUMENTO cujo initiator NÃO é o nosso site — a única em que o
 * cookie de sessão `SameSite=Strict` some.
 *
 * Fonte única da regra. Neste fork quem a usa é o `proxy.ts`, para as TELAS: o
 * link do aviso que chega pelo WhatsApp Web abre numa aba nova "de fora" (porte
 * do upstream em 11/12/2026; lá a rota de mídia da mensagem também a usa, #5466).
 *
 * Sem `Sec-Fetch-*` (navegador antigo) não há como distinguir: devolve `false` e
 * quem chamou segue o caminho de sempre (401/redirect), que é o conservador.
 * `fetch`/`cors` também não entram: só navegação de topo (`mode: navigate`),
 * porque é só nela que o navegador retém o cookie e é só ela que o usuário vê.
 */
export function navegacaoDeFora(request: {
  method: string;
  headers: { get(nome: string): string | null };
}): boolean {
  if (request.method !== "GET") return false;
  if (request.headers.get("sec-fetch-mode") !== "navigate") return false;
  const site = request.headers.get("sec-fetch-site");
  return site === "none" || site === "cross-site";
}
