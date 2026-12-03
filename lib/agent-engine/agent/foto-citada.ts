/**
 * "👆" numa bolha aponta para a foto que saiu logo antes dela. Medido em
 * produção (02/12/2026): em 10 dias, 30 bolhas com o dedo e só 18 com foto no
 * mesmo turno — o modelo escreve "olha esses resultados aqui 👆🏼" e não chama
 * `send_media`. O prompt pede a foto; esta é a rede para quando ele não obedece.
 */

// O dedo com qualquer tom de pele (U+1F3FB..U+1F3FF) e o espaço que o antecede.
const DEDO = /\s*\u{1F446}[\u{1F3FB}-\u{1F3FF}]?/gu;

export const MAX_VETOS_DE_FOTO_CITADA = 2;

export function apontaParaFoto(body: string): boolean {
  return body.includes('\u{1F446}');
}

export function tirarDedo(body: string): string {
  return body.replace(DEDO, '').trim();
}

export const MENSAGEM_DE_FOTO_CITADA =
  'Este texto aponta (👆) para uma foto, e nenhuma foto saiu nesta resposta. ' +
  'Chame send_media com a foto ANTES e depois envie este texto de novo. ' +
  'Se não há foto que sirva, reescreva sem 👆 e sem citar imagem.';
