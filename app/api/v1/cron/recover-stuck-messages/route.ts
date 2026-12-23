/**
 * GET/POST /api/v1/cron/recover-stuck-messages — issue #129.
 *
 * Mensagem outbound nasce com `status='sending'` e só sai desse estado quando
 * quem envia confirma (ack do canal, resposta do worker). Quando o envio nunca
 * acontece, a linha fica `sending` PARA SEMPRE — e o que o self-hoster vê no
 * inbox é uma mensagem eternamente "enviando": um sinal de progresso para algo
 * que não vai acontecer.
 *
 * Essa é a pior forma de falha num produto que a pessoa instala sozinha numa
 * VPS: não há ninguém monitorando, então ela conclui que o produto é lento, não
 * que está quebrado, e nunca abre um chamado. O `CLAUDE.md` e o PRD 03 prometem
 * este cron desde o começo (regra de negócio W-12); ele simplesmente não
 * existia — o `git grep` só achava a promessa, nunca a rota.
 *
 * O que ele faz, e o que deliberadamente NÃO faz:
 *
 *   - marca `failed` toda outbound `sending` mais velha que 5 min (o prazo do
 *     `CLAUDE.md`) — e a `queued` SEM marca de espera parada há 5 min (envio
 *     que morreu antes do provedor, mexida nas últimas 24 h; ver a consulta) —, gravando `error_code`/`error_message` para quem investigar;
 *   - emite `message.failed` por mensagem, como manda a regra W-12. Não dá para
 *     contar com o trigger: `trg_messages_emit_event` é AFTER **INSERT**, então
 *     mudança de status não emite nada — o evento que a regra promete só existe
 *     se este cron o emitir;
 *   - abre UM aviso por organização por rodada na Central de avisos
 *     (`agent_inbox_items`, kind `message_send_stuck`), porque marcar `failed`
 *     em silêncio troca uma falha invisível por outra: a bolha muda de ícone
 *     numa conversa que ninguém tem motivo para reabrir;
 *   - **não reenvia nada.** Reenviar exigiria saber POR QUE não foi, e o envio
 *     em dobro é pior que o não-envio: o cliente recebe a mesma mensagem duas
 *     vezes. Retry é decisão de quem lê o aviso.
 *
 * Auth: mesmo contrato dos demais crons (Bearer INTERNAL_CRON_SECRET|
 * INTERNAL_SECRET, fail-closed).
 *
 * NOTA DE DEPLOY: não há `vercel.json` neste repo (self-host). O agendamento
 * vive no serviço `scheduler` do `docker-compose.prod.yml`.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { liberarConteudosVencidos } from "@/lib/channels/conteudo-aguardado";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Prazo do `CLAUDE.md` (seção de canal) e da regra W-12. Não é chute: é maior que
 * qualquer envio legítimo (o throttle anti-ban trabalha em segundos) e menor
 * que a paciência de quem está olhando a tela.
 */
export const STUCK_AFTER_MS = 5 * 60 * 1000;

/**
 * Piso de idade da `queued` órfã (R4 do #774): parada há mais que isto é
 * histórico, não envio de hoje. Sem o piso, o primeiro deploy numa base antiga
 * falharia de uma vez linhas de meses e abriria aviso de "não chegou" sobre elas.
 *
 * O piso é por `updated_at`, não por `created_at`: a resposta que esperou o
 * canal por um fim de semana inteiro e morreu no redrive de segunda foi MEXIDA
 * agora (o vigia tirou o motivo ao travá-la), e é exatamente o caso que o aviso
 * existe para mostrar.
 */
export const PISO_DA_QUEUED_MS = 24 * 60 * 60 * 1000;

/** Teto por invocação — a rodada seguinte pega o resto. */
const SCAN_LIMIT = 500;

interface StuckMessage {
  id: string;
  organization_id: string;
  conversation_id: string;
  created_at: string;
  sent_via: string;
}

export interface RecoverResult {
  scanned: number;
  failed: number;
  organizations: number;
}

/**
 * Separado do handler HTTP para o teste poder exercitar a REGRA sem montar
 * request/auth — e para o handler ficar sendo só borda.
 */
export async function recoverStuckMessages(
  admin: ReturnType<typeof createAdminClient>,
  now: Date,
  requestId: string,
): Promise<RecoverResult> {
  const cutoff = new Date(now.getTime() - STUCK_AFTER_MS).toISOString();
  const piso = new Date(now.getTime() - PISO_DA_QUEUED_MS).toISOString();

  // O corte é por `created_at`, como a regra W-12 escreve — e não por `sent_at`,
  // que é o campo que o caminho de envio reescreve. Medir a idade pela coluna
  // que outro código atualiza faria a mensagem rejuvenescer e escapar do cron.
  const { data, error } = await admin
    .from("messages")
    .select("id, organization_id, conversation_id, created_at, sent_via")
    .eq("direction", "outbound")
    .eq("status", "sending")
    .lt("created_at", cutoff)
    .limit(SCAN_LIMIT);

  if (error) throw new Error(`query_failed: ${error.message}`);

  // `queued` SEM marca de espera (`queued_reason`/`adiado_sem_envio`) e sem
  // `external_id` não tem dono: é o envio que morreu entre o INSERT e o
  // provedor (worker reiniciou, timeout ambíguo do redrive). O vigia só lê a
  // linha COM motivo, e o replay do handler só trava a que tem marca — então
  // ninguém mais a leva. Idade por `updated_at`: a trava do vigia tira o
  // motivo num UPDATE, e uma linha antiga em pleno redrive tem `updated_at`
  // fresco — falhá-la no meio do envio acusaria o que pode ter saído.
  const { data: dataQueued, error: errQueued } = await admin
    .from("messages")
    .select("id, organization_id, conversation_id, created_at, sent_via")
    .eq("direction", "outbound")
    .eq("status", "queued")
    .is("external_id", null)
    .is("metadata->>queued_reason", null)
    .is("metadata->>adiado_sem_envio", null)
    .lt("updated_at", cutoff)
    .gt("updated_at", piso)
    .limit(SCAN_LIMIT);

  if (errQueued) throw new Error(`query_failed: ${errQueued.message}`);

  const stuck = [
    ...((data ?? []) as StuckMessage[]).map((m) => ({ ...m, status: "sending" as const })),
    ...((dataQueued ?? []) as StuckMessage[]).map((m) => ({ ...m, status: "queued" as const })),
  ];
  if (stuck.length === 0) return { scanned: 0, failed: 0, organizations: 0 };

  const porOrg = new Map<string, typeof stuck>();
  for (const m of stuck) porOrg.set(m.organization_id, [...(porOrg.get(m.organization_id) ?? []), m]);

  let marcadas = 0;
  const orgsComAviso: string[] = [];

  for (const [orgId, mensagens] of porOrg) {
    // O `.eq("status","sending")` no UPDATE É o claim atômico: se o envio
    // concluiu entre o SELECT e o UPDATE (corrida real — o ack pode chegar a
    // qualquer momento), a linha já não está `sending` e não é tocada. Sem
    // isso, este cron marcaria como falha uma mensagem que o cliente recebeu.
    const marcar = (ids: string[]) =>
      admin
        .from("messages")
        .update({
          status: "failed",
          error_code: "send_timeout",
          error_message: `Envio não confirmado em ${STUCK_AFTER_MS / 60000} min — marcada como falha por recover-stuck-messages.`,
          updated_at: now.toISOString(),
        })
        .in("id", ids)
        .eq("organization_id", orgId);
    const idsDe = (st: "sending" | "queued") => mensagens.filter((m) => m.status === st).map((m) => m.id);
    // O claim da `queued` repete as condições da leitura: se o vigia a travou
    // ou o envio concluiu entre o SELECT e o UPDATE, ela não é tocada.
    const [rSending, rQueued] = await Promise.all([
      idsDe("sending").length
        ? marcar(idsDe("sending")).eq("status", "sending").select("id")
        : Promise.resolve({ data: [], error: null }),
      idsDe("queued").length
        ? marcar(idsDe("queued"))
            .eq("status", "queued")
            .is("external_id", null)
            .is("metadata->>queued_reason", null)
            .is("metadata->>adiado_sem_envio", null)
            .lt("updated_at", cutoff)
            .gt("updated_at", piso)
            .select("id")
        : Promise.resolve({ data: [], error: null }),
    ]);
    const updErr = rSending.error ?? rQueued.error;
    const updated = [...(rSending.data ?? []), ...(rQueued.data ?? [])];

    if (updErr) {
      logger.error("[recover-stuck-messages] update falhou", {
        error: updErr.message,
        organization_id: orgId,
        requestId,
      });
      // As que o OUTRO update marcou ainda precisam de evento e aviso.
    }

    const marcadasAgora = updated as { id: string }[];
    const n = marcadasAgora.length;
    if (n === 0) continue; // outra rodada (ou o ack) chegou primeiro
    marcadas += n;
    orgsComAviso.push(orgId);

    // W-12 promete o evento `message.failed`. O trigger não serve: ele é AFTER
    // INSERT, então mudar o status não emite nada. Só as linhas que ESTE tick
    // realmente marcou — emitir pelas que a corrida levou seria evento de uma
    // falha que não houve.
    const porMensagem = new Map(mensagens.map((m) => [m.id, m]));
    await Promise.all(
      marcadasAgora.map(({ id }) =>
        admin
          .rpc("emit_event" as never, {
            p_event_type: "message.failed",
            p_entity_kind: "message",
            p_entity_id: id,
            p_payload: {
              message_id: id,
              conversation_id: porMensagem.get(id)?.conversation_id ?? null,
              reason: "send_timeout",
              stuck_after_ms: STUCK_AFTER_MS,
            },
            p_metadata: { source: "recover-stuck-messages", request_id: requestId },
            p_organization_id: orgId,
          } as never)
          .then(({ error: emitErr }: { error: { message: string } | null }) => {
            if (emitErr) {
              logger.warn("[recover-stuck-messages] emit message.failed falhou", {
                error: emitErr.message,
                message_id: id,
                requestId,
              });
            }
          }),
      ),
    );

    // Um aviso por org por rodada, não um por mensagem: quando um worker cai, o
    // que trava não é uma mensagem, é o envio inteiro — N avisos idênticos
    // enterrariam a Central de avisos exatamente no dia em que ela mais precisa
    // ser lida.
    const { error: inboxErr } = await admin.from("agent_inbox_items").insert({
      organization_id: orgId,
      kind: "message_send_stuck",
      severity: "critical",
      title:
        n === 1
          ? "Uma resposta não chegou ao cliente"
          : `${n} respostas não chegaram ao cliente`,
      body:
        `Ficaram mais de ${STUCK_AFTER_MS / 60000} minutos aguardando envio e foram marcadas como falha. ` +
        `Verifique se a conexão do WhatsApp está ativa e se o worker de envio está rodando. ` +
        `Nada foi reenviado automaticamente — reenviar sem saber a causa arrisca mandar a mesma mensagem duas vezes.`,
      ref_kind: "conversation",
      ref_id: mensagens[0]?.conversation_id ?? null,
    });
    if (inboxErr) {
      // O aviso é o que torna a falha visível; perdê-lo em silêncio recriaria o
      // defeito que este cron existe para consertar.
      logger.error("[recover-stuck-messages] aviso na Central falhou", {
        error: inboxErr.message,
        organization_id: orgId,
        requestId,
      });
    }
  }

  return { scanned: stuck.length, failed: marcadas, organizations: orgsComAviso.length };
}

async function handle(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();

  const auth = req.headers.get("authorization") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const accepted = [env.INTERNAL_CRON_SECRET, env.INTERNAL_SECRET].filter(Boolean);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }

  let result: RecoverResult & { conteudos_liberados: number };
  try {
    const admin = createAdminClient();
    const agora = new Date();
    // A outra mensagem parada é a de ENTRADA: a que chegou sem o conteúdo e
    // ficou segurada esperando a reentrega (`lib/channels/conteudo-aguardado.ts`).
    // Vencido o prazo, ela é solta como indisponível — sem isto, a mensagem do
    // cliente ficaria invisível para a IA e para a Central para sempre.
    const recuperados = await recoverStuckMessages(admin, agora, requestId);
    // Falha aqui não apaga o que a parte de cima já fez (e precisa auditar):
    // vai ao log, e a rodada seguinte tenta de novo.
    const conteudosLiberados = await liberarConteudosVencidos(admin, agora).catch((err: unknown) => {
      logger.error("[recover-stuck-messages] mensagens seguradas não liberadas", {
        error: err instanceof Error ? err.message : String(err),
        requestId,
      });
      return 0;
    });
    result = { ...recuperados, conteudos_liberados: conteudosLiberados };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    logger.error("[recover-stuck-messages] falhou", { error: detail, requestId });
    return fail("internal_error", "Failed to recover stuck messages.", 500, { requestId });
  }

  // Varredura que não marcou nada não é mutação e não ocupa linha de auditoria
  // (mesmo critério do snooze-watcher e do followup-flow-worker).
  if (result.failed > 0 || result.conteudos_liberados > 0) {
    void audit({
      action: "message.recover_stuck_run",
      organizationId: null,
      bypassedRls: true,
      metadata: result as unknown as Record<string, unknown>,
      requestId,
    });
  }

  return ok(result, { requestId });
}

export async function GET(req: NextRequest): Promise<Response> {
  return handle(req);
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(req);
}
