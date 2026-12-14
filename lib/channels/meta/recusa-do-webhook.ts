/**
 * A ENTREGA DA META QUE RESPONDEU 200 SEM ENTRAR FICA GUARDADA.
 *
 * Quando a ingestão falha de um jeito que tentar de novo NÃO conserta (erro de
 * dado, de integridade, de schema — `lib/waha/falha-transitoria.ts`), a rota do
 * webhook responde 200: a Meta reentregaria em backoff um corpo que nunca
 * melhora. Só que, com o 200, a Meta não manda mais nada, e o corpo cru era a
 * única cópia da mensagem do cliente. Esta função o guarda em
 * `webhook_events_log` como `error`, com o motivo começando por `ingestao:`
 * (o `webhook-replay` só relê linhas do canal por QR com o prefixo
 * `transitoria:`, então esta não volta sozinha).
 *
 * No original (DeskcommCRM, PR #6100) este arquivo também guarda a recusa de
 * contrato do webhook (issue #290, item 3), que o fork ainda não tem: aqui a
 * rota segue respondendo 400 para corpo fora do contrato. Por isso só a parte do
 * arquivo vive aqui, montada sobre `abrirArquivoDoWebhook`/`fecharArquivoDoWebhook`
 * — o mesmo arquivo da rota genérica de canal.
 *
 * Nunca lança: perder a linha de arquivo é ruim, derrubar a resposta é pior.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { abrirArquivoDoWebhook, fecharArquivoDoWebhook } from "../arquivo-de-webhook";
import { CHANNEL_PROVIDER_META } from "../capabilities";
import type { MetaWebhookSession } from "./session";

export async function arquivarEntregaDaMeta(
  admin: SupabaseClient,
  entrada: { sessao: MetaWebhookSession; rawBody: string; headers: Headers },
  motivo: string,
): Promise<void> {
  const id = await abrirArquivoDoWebhook(admin, {
    organizationId: entrada.sessao.organizationId,
    channelSessionId: entrada.sessao.id,
    provider: CHANNEL_PROVIDER_META,
    rawBody: entrada.rawBody,
    headers: entrada.headers,
  });
  // A assinatura CONFERIU (a rota só chega aqui depois do HMAC).
  await fecharArquivoDoWebhook(admin, id, {
    status: "error",
    validSignature: true,
    erro: motivo.slice(0, 500),
  });
}
