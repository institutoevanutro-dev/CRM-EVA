/**
 * O que a Meta entrega como `type: "unsupported"` (no Instituto Letícia: o vídeo
 * com link que vem de anúncio/Instagram) não tem conteúdo nenhum para o CRM. O
 * corpo cru `[unsupported]` não diz nada à recepção nem ao agente; este aviso diz.
 *
 * Módulo sem dependência de servidor: o ingest grava o aviso e a bolha da Inbox
 * traduz as linhas antigas que ficaram com `[unsupported]`.
 */
export const AVISO_MENSAGEM_NAO_REPASSADA =
  "Mensagem que o WhatsApp oficial não repassa ao CRM (costuma ser vídeo ou link de anúncio do Instagram). Peça para a pessoa escrever de novo.";

/** A bolha mostra o aviso (traduzido) para as linhas novas e para as antigas, que guardaram `[unsupported]`. */
export function ehMensagemNaoRepassada(body: string | null | undefined): boolean {
  return body === "[unsupported]" || body === AVISO_MENSAGEM_NAO_REPASSADA;
}
