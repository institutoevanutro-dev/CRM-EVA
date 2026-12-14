import { readWebhookBody } from "@/lib/http/limited-body";
/**
 * GET|POST /api/v1/webhooks/meta/[token] — webhook da WhatsApp Cloud API.
 *
 * `GET` é o handshake de verificação: a Meta só começa a entregar eventos depois
 * que o endpoint devolve `hub.challenge` **em texto puro**. Envelopar em
 * `{data:...}` (o wrapper padrão da nossa API) faz a verificação falhar com uma
 * mensagem inútil no dashboard — por isso esta é a única rota do repo que
 * responde texto cru, e está aqui escrito o motivo.
 *
 * `POST` verifica HMAC **SHA-256** com o App Secret, e só então age. O outro canal
 * do repo usa SHA-512 com segredo por sessão — não reaproveite a verificação dele;
 * o detalhe está em `lib/channels/meta/webhook.ts`.
 *
 * Por que ainda existe token no path se o App Secret é global: o segredo é do APP,
 * e um app serve N WABAs de N organizações. O token amarra o payload a UMA org
 * antes de qualquer escrita — sem ele, quem conhecesse o App Secret escreveria em
 * qualquer tenant.
 *
 * ─── De onde vêm as duas credenciais (issue #850, migration 0257) ─────────────
 *
 * Do BANCO (`platform_meta_app`), não do ambiente: as duas são da INSTALAÇÃO
 * inteira, não da organização — é isto que faz o 2º número conectar sem ninguém
 * voltar na VPS para editar `.env` e reiniciar. O `.env` continua sendo o PISO
 * (rollback, e clone que ainda não aplicou a migration) e as duas fontes NÃO se
 * misturam: segredo de um lado com verify token do outro é um app que não existe,
 * e a falha é um 401 calado que ninguém liga a configuração. A precedência, o TTL
 * e esse motivo estão escritos em `lib/channels/meta/app.ts`.
 */
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { fail } from "@/lib/api/wrappers";
import { appDaMeta } from "@/lib/channels/meta/app";
import { lerEnvelopeMeta } from "@/lib/channels/meta/envelope";
import { parseMetaWebhook, verificationChallenge, verifyMetaSignature } from "@/lib/channels/meta/webhook";
import { ingestMetaEcho, ingestMetaInbound, type IngestOutcome } from "@/lib/channels/meta/ingest";
import { arquivarEntregaDaMeta } from "@/lib/channels/meta/recusa-do-webhook";
import { aplicarEventoDaConta } from "@/lib/channels/meta/saude-da-conta";
import { statusUpdate } from "@/lib/channels/meta/status-update";
import { metaSessionByWebhookToken } from "@/lib/channels/meta/session";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteCtx {
  params: Promise<{ token: string }>;
}

export async function GET(req: NextRequest, ctx: RouteCtx): Promise<NextResponse> {
  const { token } = await ctx.params;
  const session = await metaSessionByWebhookToken(token);
  if (!session) return new NextResponse("not found", { status: 404 });

  // Do BANCO (platform_meta_app, migration 0257), com o `.env` como piso: é a
  // credencial da INSTALAÇÃO inteira, não da organização — e um clone que ainda
  // não aplicou a migration continua verificado pelo ambiente. Não lança nunca;
  // a precedência e o porquê estão em `lib/channels/meta/app.ts`.
  const { verifyToken } = await appDaMeta();
  const challenge = verificationChallenge(req.nextUrl.searchParams, verifyToken ?? "");
  if (challenge === null) return new NextResponse("forbidden", { status: 403 });

  // Texto puro, sem wrapper — ver o cabeçalho.
  return new NextResponse(challenge, {
    status: 200,
    headers: { "content-type": "text/plain" },
  });
}

export async function POST(req: NextRequest, ctx: RouteCtx): Promise<NextResponse> {
  const requestId = randomUUID();
  const { token } = await ctx.params;

  const session = await metaSessionByWebhookToken(token);
  if (!session) return fail("not_found", "unknown webhook token", 404, { requestId });

  const rawBody = await readWebhookBody(req, requestId);
  if (typeof rawBody !== "string") return rawBody;
  // Do mesmo lugar que o handshake: BANCO primeiro, `.env` como piso (0257). Sem
  // segredo nenhum configurado a verificação devolve `false` e a entrega morre em
  // 401 — que é o desfecho de hoje, e não um 500.
  const { appSecret } = await appDaMeta();
  if (!verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"), appSecret ?? "")) {
    return fail("unauthorized", "invalid_signature", 401, { requestId });
  }

  // ─── O contrato do fio, ANTES do parser ───────────────────────────────────
  //
  // Isto era `JSON.parse(rawBody)` seguido de um `as`: cast, que não confere
  // nada em execução. `parseMetaWebhook` então faz `for (const entry of
  // envelope.entry ?? [])` — e `for...of` sobre um número LANÇA. Não há
  // try/catch em volta: a exceção subia sem ninguém tratá-la (o framework
  // responde 5xx) e a Meta reentregava em backoff um corpo que nunca melhora.
  //
  // 400 e não 200: o 200 generoso desta rota existe para EVENTO QUE NÃO NOS
  // INTERESSA (a Meta reentrega o que não recebe 2xx), e um payload fora do
  // contrato não é isso — é o fio ter mudado, que ninguém pode descobrir tarde.
  // O schema é loose e todo campo é opcional, então chegar aqui exige um campo
  // que a gente LÊ vir com o tipo errado. Ver lib/channels/meta/envelope.ts.
  const leitura = lerEnvelopeMeta(rawBody);
  if (!leitura.ok) {
    if (leitura.motivo === "json_invalido") {
      return fail("invalid_request", "invalid_json", 400, { requestId });
    }
    logger.error("[meta.webhook] payload fora do contrato do canal", {
      request_id: requestId,
      campos: leitura.campos,
    });
    return fail("validation_failed", "payload fora do contrato do canal", 400, {
      requestId,
      details: { campos: leitura.campos },
    });
  }

  const eventos = parseMetaWebhook(leitura.envelope);
  const admin = createAdminClient();
  const now = new Date().toISOString();
  /**
   * Desfecho de cada ingestão. Existe porque a versão anterior fazia
   * `await ingestMetaInbound(...)` e DESCARTAVA o retorno: um insert que falhava
   * virava `{"received": 1}` com nada gravado, e "chegou e falhou" ficava
   * indistinguível de "não chegou". Custou uma hora de diagnóstico no lugar errado.
   */
  const desfechos: string[] = [];
  /**
   * O que fazer com a entrega quando um evento dela não entrou (DeskcommCRM
   * #6076). O 200 diz à Meta "guardei", e ela não manda de novo: responder 200
   * com o banco fora por um instante apagava a mensagem do cliente. Decide no
   * FIM do lote, para um evento que falhou não segurar os outros; a repetição do
   * lote é segura, porque `unique (organization_id, external_id)` devolve
   * `duplicate` para o que já entrou.
   */
  let pedirReentrega = false;
  const falhasPermanentes: string[] = [];
  const anotarFalha = (tipo: string, r: IngestOutcome) => {
    if (r.status !== "failed") return;
    if (r.transitoria) pedirReentrega = true;
    else falhasPermanentes.push(`${tipo}: ${r.reason}`);
  };

  for (const e of eventos) {
    // O evento chega carimbado com a WABA; se não for a desta sessão, ignoramos.
    // Confiar no `entry.id` para escolher a org seria aceitar o corpo como fonte.
    if (session.wabaId && e.wabaId && e.wabaId !== session.wabaId) continue;

    if (e.kind === "inbound_message") {
      // A metade que faltava: mensagem do contato vira linha no inbox, move lead,
      // acorda o agente — e carimba `last_inbound_at`, que é o que ABRE a janela
      // de 24h que o gate da Fase 4 calcula.
      // A organização vem do TOKEN DO PATH, nunca do corpo: é a mesma fonte que
      // decide onde os dois updates abaixo escrevem. Sem ela a ingestão
      // resolvia a sessão só pelo `phone_number_id` do payload — e duas
      // organizações com o mesmo número faziam a mensagem ser descartada para
      // as duas, com 200 na resposta (issue #236).
      const r = await ingestMetaInbound(admin, e, { organizationId: session.organizationId });
      desfechos.push(r.status);
      anotarFalha("mensagem", r);
      if (r.status === "failed" || r.status === "no_session") {
        // A falha NÃO fica muda: vai ao log estruturado aqui, e `anotarFalha`
        // decide entre pedir a reentrega e arquivar. `no_session` segue 2xx: é
        // número que não administramos, e reentregar não muda isso.
        logger.error("[meta.ingest] inbound não ingerido", {
          status: r.status,
          reason: r.status === "failed" ? r.reason : undefined,
          external_id: e.externalId,
          phone_number_id: e.phoneNumberId,
        });
      }
      continue;
    }

    if (e.kind === "echo_message") {
      // Resposta dada pelo CELULAR da clínica (coexistência): entra como
      // "WhatsApp (fora do CRM)" e pausa a IA, sem acordar nada de entrada (`ingestMetaEcho`).
      const r = await ingestMetaEcho(admin, e, { organizationId: session.organizationId });
      desfechos.push(`echo:${r.status}`);
      anotarFalha("eco", r);
      if (r.status === "failed" || r.status === "no_session") {
        logger.error("[meta.ingest] eco do celular não ingerido", {
          status: r.status,
          reason: r.status === "failed" ? r.reason : undefined,
          external_id: e.externalId,
          phone_number_id: e.phoneNumberId,
        });
      }
      continue;
    }

    if (e.kind === "account_event") {
      // Número desconectado/reconectado pelo celular: derruba a sessão e abre o
      // aviso na Central, ou o fecha.
      try {
        desfechos.push(`conta:${await aplicarEventoDaConta(admin, session, e)}`);
      } catch (err) {
        // 200 mesmo assim: a Meta re-entregaria em loop; o rastro fica no log.
        logger.error("[meta.conta] evento da conta falhou", { evento: e.evento, detail: err instanceof Error ? err.message : String(err) });
        desfechos.push("conta:failed");
      }
      continue;
    }

    if (e.kind === "history_chunk") {
      // Histórico do celular (coexistência): o pedaço cru vai para a fila e o
      // worker `meta.history_chunk` grava sem acordar IA, lead nem automação.
      // Gravar aqui estouraria o prazo da resposta com 180 dias de conversa.
      const { error } = await admin.rpc("emit_event" as never, {
        p_event_type: "meta.history_chunk",
        p_entity_kind: "channel_session",
        p_entity_id: session.id,
        p_payload: { phone_number_id: e.phoneNumberId, fase: e.fase, progresso: e.progresso, chunk_order: e.chunkOrder, erro_codigo: e.erroCodigo, value: e.bruto },
        p_metadata: { source: "meta_webhook", request_id: requestId },
        p_organization_id: session.organizationId,
      } as never);
      desfechos.push(error ? "history:falhou_enfileirar" : "history:enfileirado");
      if (error) logger.error("[meta.webhook] history_chunk não enfileirado", { request_id: requestId, error: error.message });
      continue;
    }

    if (e.kind === "state_sync") {
      // Agenda do celular: só enfileira (agenda grande não segura a resposta). O
      // worker `meta.state_sync` aplica quando o histórico já criou os contatos.
      const { error } = await admin.rpc("emit_event" as never, {
        p_event_type: "meta.state_sync",
        p_entity_kind: "channel_session",
        p_entity_id: session.id,
        p_payload: { phone_number_id: e.phoneNumberId, contatos: e.contatos },
        p_metadata: { source: "meta_webhook", request_id: requestId },
        p_organization_id: session.organizationId,
      } as never);
      desfechos.push(error ? "contatos:falhou_enfileirar" : "contatos:enfileirado");
      if (error) logger.error("[meta.webhook] state_sync não enfileirado", { request_id: requestId, error: error.message });
      continue;
    }

    if (e.kind === "template_status") {
      await admin
        .from("meta_templates")
        .update({ status: e.event, rejected_reason: e.reason, updated_at: now })
        .eq("organization_id", session.organizationId)
        .eq("waba_id", e.wabaId)
        .eq("name", e.templateName)
        .eq("language", e.templateLanguage);
    } else if (e.kind === "message_status") {
      // O evento inteiro vira colunas, não só `status`: quando a Meta ACEITA o
      // template e reprova a entrega depois, o motivo só existe aqui. Ver
      // `lib/channels/meta/status-update.ts`.
      await admin
        .from("messages")
        .update(statusUpdate(e, now))
        .eq("organization_id", session.organizationId)
        .eq("external_id", e.externalId);
    } else {
      desfechos.push("ignorado");
    }
  }

  const reentregar = pedirReentrega || desfechos.some((d) => d.endsWith(":falhou_enfileirar"));

  // Tentar de novo NÃO conserta: 200, e o corpo cru fica no arquivo com o
  // motivo — com o 200 a Meta não manda de novo, e esta linha é a única cópia.
  // Com reentrega pedida não arquiva: a própria reentrega traz o corpo de volta.
  if (falhasPermanentes.length > 0 && !reentregar) {
    await arquivarEntregaDaMeta(
      admin,
      { sessao: session, rawBody, headers: req.headers },
      `ingestao: ${falhasPermanentes.join("; ")}`,
    );
  }

  // 200 quando a assinatura confere, inclusive para evento que não nos
  // interessa: a Meta re-entrega tudo que não recebe 2xx, e recusar o que
  // ignoramos vira re-tentativa em backoff por horas.
  // As exceções pedem a reentrega com 503, e tudo a jusante é idempotente por
  // external_id: enfileiramento que falhou (histórico/agenda), onde o pedaço só
  // existe neste corpo; e mensagem que o banco recusou de forma TRANSITÓRIA
  // (`statement timeout`, conexão, trava — `anotarFalha`), que entra na
  // reentrega. A Meta reentrega o que não recebe 2xx por até 7 dias.
  // `outcomes` no corpo: quem depura vê o que aconteceu com cada evento em vez de
  // ler um contador que não distingue sucesso de falha.
  return NextResponse.json(
    { received: eventos.length, outcomes: desfechos },
    { status: reentregar ? 503 : 200 },
  );
}
