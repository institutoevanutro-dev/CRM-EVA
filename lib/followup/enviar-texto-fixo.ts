import {sendWithLedger,supabaseSendLedger} from "@/lib/agent-engine/edge/crm/send-ledger";
import { randomUUID } from "node:crypto";
import { assertAgendaEffectSupabase } from "@/lib/agenda/efeito";
import { AgendaDeferredError } from "@/lib/agenda/protecao-followup";
import { AgendaPuladoError, MOTIVO_DO_PULO } from "@/lib/agenda/escolha-no-envio";
import { escolhaDoFluxo } from "@/lib/agenda/escolha-no-envio-leitura";
import { parseServiceBoundary, StaleServiceBoundaryError } from "@/lib/atendimento/fronteira";
import { assertServiceBoundarySupabase } from "@/lib/atendimento/origem";
import type { SupabaseClient } from "@supabase/supabase-js";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { ApiError } from "@/lib/api/types";
import { createSupabaseAdminClient, type FollowupJobRequest } from "@/lib/followup/engine";
import type { EnrollmentRow } from "@/lib/followup/node-handlers";
import { completeTurnForEnrollment, type TurnBridgeAdminClient } from "@/lib/followup/turn-bridge";
import { logger } from "@/lib/logger";
import { automaticoPodeEnviar } from "@/lib/channels/janela";
import { ERRO_FORA_DAS_24H, ERRO_NUMERO_SEM_WHATSAPP, PULO_NUMERO_SEM_WHATSAPP } from "@/lib/agent-engine/edge/crm/send-ledger";
import {
  MOTIVO_TEXTO_VAZIO_SEM_VALOR,
  OUTCOME_DO_BLOQUEIO,
  TEXTO_DO_BLOQUEIO,
  TEXTO_DO_PULO,
  conferirAntesDoEnvio,
} from "@/lib/followup/bloqueios-obrigatorios";
import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { porteiroPendente } from "@/lib/agent-engine/agent/followup-porteiro";
import { adiarAteAJanelaAbrir } from "@/lib/automation/janela-do-canal";
import { espacarEnvio } from "@/lib/automation/throttle";
import { interpolateTemplate, variaveisDesconhecidas } from "@/lib/inbox/template-vars";
import { trocarSaudacao, usaSaudacao } from "@/lib/campanhas/renderizador";
import { normalizarIdioma } from "@/lib/i18n/idiomas";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { MARCA_DO_TEXTO_FIXO_DO_FLUXO } from "@/lib/followup/resposta-a-automacao";
import { retornoQueSeguraOPasso } from "@/lib/followup/retorno-segura-o-fluxo";

function ponteSupabase(admin: SupabaseClient): TurnBridgeAdminClient {
  const base = createSupabaseAdminClient(admin);
  return {
    ...base,
    async assertFollowupJob(orgId,jobId,enrollmentId,nodeId,claim){
      if(!claim)throw new StaleServiceBoundaryError();
      const held=await admin.rpc("fn_followup_claim_current",{p_org:orgId,p_job:jobId,p_worker:claim.worker_id,p_acquired_at:claim.acquired_at});
      if(held.error)throw held.error;if(!held.data)throw new StaleServiceBoundaryError();
      const {data,error}=await admin.rpc("fn_followup_job_current",{p_org:orgId,p_job:jobId,p_enrollment:enrollmentId,p_node:nodeId});
      if(error) throw error;
      if(!data) throw new StaleServiceBoundaryError();
    },
    async loadEnrollmentById(orgId, id) {
      const { data, error } = await admin
        .from("followup_enrollments")
        .select("*")
        .eq("id", id)
        .eq("organization_id", orgId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return data as EnrollmentRow;
    },
  };
}

/**
 * Envia o texto fixo do fluxo neste request — sem cron e sem agent-worker.
 *
 * Disputa o mesmo job com o worker, então decide o envio com a MESMA função
 * (`conferirAntesDoEnvio`: janela da organização, resposta com cancel_on_reply,
 * humano ativo, liberação do número (gate do canal), etapa que bloqueia,
 * anonimizado…) e respeita a janela anti-ban
 * do canal e o ritmo da automação. O resto da cadeia `runBeforeSend` (caps,
 * repetição, LGPD, promessas) continua só no worker.
 */
export async function enviarTextoFixoPendente(
  admin: SupabaseClient,
  somenteContactIds?: string[],
): Promise<number> {
  const { data: jobs, error } = await admin
    .from("job_queue")
    .select("id, organization_id, contact_id, payload, attempts, max_attempts")
    .eq("kind", "followup_turn")
    .eq("status", "pending")
    .lte("run_after",new Date().toISOString())
    .order("created_at", { ascending: true })
    .limit(5);
  if (error) throw new Error(error.message);

  const workerId=`inline-followup:${randomUUID()}`;
  // `adiarPara`: o job volta a `pending` na abertura da janela, sem gastar tentativa.
  async function settle(org:string,id:string,acquiredAt:string,done:boolean,error?:string,deferred?:AgendaDeferredError,adiarPara?:string){
    const {data:held,error:failure}=await admin.rpc("fn_followup_inline_settle",{p_org:org,p_id:id,p_worker:workerId,p_acquired_at:acquiredAt,p_done:done,p_error:error??null,p_retry_at:adiarPara??deferred?.protection.reavaliar_em??null,p_hold:!!adiarPara||(!!deferred&&deferred.protection.motivo!=="leitura_indisponivel")});
    if(failure) throw failure;
    if(!held) throw new StaleServiceBoundaryError();
  }
  let enviados = 0;
  const ponte = ponteSupabase(admin);
  for (const job of jobs ?? []) {
    const payload = (job.payload ?? {}) as FollowupJobRequest["payload"];
    const body = payload.fixed_body;
    const enrollmentId = payload.followup_enrollment_id;
    const nodeId = payload.node_id;
    const contactId = job.contact_id as string | null;
    // ponytail: só texto fixo é drenado aqui; passo de mídia (`media_id`, sem fixed_body)
    // fica com o agent-worker, presente em toda instalação self-host. Drenar mídia aqui
    // exige o envio com `media_library_item_id` e o tratamento da 422 de mídia recusada.
    if (typeof body !== "string" || !body || !enrollmentId || !nodeId || !contactId) continue;
    // Passo com modelo para fora das 24h também fica com o worker: só ele decide
    // entre o texto e o modelo pela janela do número (`followup-turn.ts`). Aqui o
    // texto sairia livre e a plataforma recusaria a entrega depois.
    if (payload.modelo_fora_da_janela) continue;
    if (somenteContactIds && !somenteContactIds.includes(contactId)) continue;
    // O primeiro envio de um follow-up de silêncio também fica com o worker: só
    // ele lê a conversa antes (o porteiro, `followup-porteiro.ts`).
    if (await porteiroPendente(getRequestPool(), { organizationId: job.organization_id as string, enrollmentId, jobId: job.id as string })) continue;
    // O passo que um retorno do agente segura também: a volta do passo adiado
    // chega aqui pelo cron, sem o `held_by_return` do motor, e só o worker sabe
    // re-agendá-la e fechar o passo como adiado (`retorno-segura-o-fluxo.ts`).
    if ((await retornoQueSeguraOPasso(getRequestPool(), { organizationId: job.organization_id as string, enrollmentId, jobId: job.id as string }, new Date())) !== null) continue;

    const { data: claimed, error: claimErr } = await admin
      .from("job_queue")
      .update({ status: "running",attempts:Number(job.attempts??0)+1,locked_by:workerId,locked_at:new Date().toISOString() })
      .eq("id", job.id)
      .eq("organization_id",job.organization_id)
      .eq("status", "pending")
      .lte("run_after",new Date().toISOString())
      .select("id,locked_by,locked_at")
      .maybeSingle();
    if (claimErr) throw new Error(claimErr.message);
    if (!claimed) continue;
    const jobClaim={worker_id:claimed.locked_by as string,acquired_at:claimed.locked_at as string};

    try {
      const { data: enr } = await admin
        .from("followup_enrollments")
        .select("current_node_id,status,revision")
        .eq("id", enrollmentId)
        .eq("organization_id", job.organization_id as string)
        .maybeSingle();
      if (!enr || enr.current_node_id !== nodeId || !["active","waiting_reply"].includes(enr.status)) {
        await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
        continue;
      }
      const boundary = parseServiceBoundary((job.payload as Record<string, unknown>).service_boundary);
      await assertServiceBoundarySupabase(admin, boundary);
      const conversationId = boundary!.conversation_id;

      // A MESMA decisão do worker (`runFlowDrivenTurn`), com a mesma tradução.
      const decisao = await conferirAntesDoEnvio(
        getRequestPool(),
        { organizationId: job.organization_id as string, contactId, conversationId, enrollmentId },
        new Date(),
        // Só texto fixo chega aqui (o `continue` acima): o `force_human` não o barra.
        "fixo",
      );
      if (!decisao.envia) {
        logger.info("[followup] texto fixo barrado por bloqueio obrigatório", {
          organization_id: job.organization_id,
          enrollment_id: enrollmentId,
          motivo: decisao.motivo,
        });
        if ("pula" in decisao) {
          await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
            kind: "pulado", reason: TEXTO_DO_PULO[decisao.motivo],
          },undefined,job.id,jobClaim);
          await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
          continue;
        }
        if ("adiarPara" in decisao) {
          // O adiamento volta para o enrollment ANTES do settle (que solta o
          // job): sem isto o motor lia a espera como worker morto e marcava `dead`.
          await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
            kind: "deferred", until: decisao.adiarPara, reason: decisao.motivo,
          },undefined,job.id,jobClaim);
          await settle(job.organization_id,job.id,jobClaim.acquired_at,false,TEXTO_DO_BLOQUEIO[decisao.motivo],undefined,decisao.adiarPara.toISOString());
          continue;
        }
        if (decisao.invalida) {
          const outcome = OUTCOME_DO_BLOQUEIO[decisao.motivo];
          await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
            kind: "skipped", reason: TEXTO_DO_BLOQUEIO[decisao.motivo], ...(outcome ? { outcome } : {}),
          },undefined,job.id,jobClaim);
          await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
          continue;
        }
        if (decisao.motivo === "inscricao_encerrada") {
          await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
          continue;
        }
        // Não verificável / configuração inválida: falha fechada, como o throw do worker.
        throw new Error(TEXTO_DO_BLOQUEIO[decisao.motivo]);
      }
      // Fora das 24h do Instagram o passo é PULADO e o fluxo segue: nem
      // cancela, nem reagenda, nem reenvia. Mesma porta da recusa do servidor.
      const pular = async (reason: string = TEXTO_DO_BLOQUEIO.fora_das_24h_do_instagram) => {
        await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
          kind: "pulado", reason,
        },undefined,job.id,jobClaim);
        await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
      };
      const { data: canal, error: canalErr } = await admin
        .from("conversations")
        .select("last_inbound_at, channel_session_id, channel_sessions:channel_session_id(provider)")
        .eq("organization_id", job.organization_id as string)
        .eq("id", conversationId)
        .maybeSingle();
      if (canalErr) throw new Error(canalErr.message);
      const linha = canal as { last_inbound_at: string | null; channel_session_id: string | null; channel_sessions: { provider: string | null } | null } | null;
      if (!linha?.channel_session_id) throw new Error("followup_conversa_sem_canal");
      if (!automaticoPodeEnviar(linha.channel_sessions?.provider, linha.last_inbound_at ?? null, new Date())) {
        await pular();
        continue;
      }
      // Janela anti-ban DO NÚMERO (Conexões → `channel_knobs`; 7h–22h por padrão).
      const abreEm = await adiarAteAJanelaAbrir(admin, job.organization_id as string, linha.channel_session_id);
      if (abreEm !== null) {
        await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
          kind: "deferred", until: new Date(abreEm), reason: "outside_window",
        },undefined,job.id,jobClaim);
        await settle(job.organization_id,job.id,jobClaim.acquired_at,false,"Envio adiado: fora da janela de envio do número.",undefined,abreEm);
        continue;
      }

      const proactiveContext={organizationId:job.organization_id as string,contactId,enrollmentId,nodeId,jobId:job.id,jobClaim};
      // #3813 (portado do original) — a escolha do FLUXO quando o contato tem
      // horário marcado. `nao_enviar` encerra o passo como pulo com motivo, e
      // não como falha (que o dead-man leria como worker morto).
      const escolhaDaAgenda = await escolhaDoFluxo(admin, job.organization_id as string, enrollmentId);
      try {
        await assertAgendaEffectSupabase(admin, {...proactiveContext, escolhaNoEnvio: escolhaDaAgenda});
      } catch (err) {
        if (!(err instanceof AgendaPuladoError)) throw err;
        logger.info("[followup] texto fixo pulado: contato com horário marcado", {
          organization_id: job.organization_id,
          enrollment_id: enrollmentId,
          motivo: MOTIVO_DO_PULO,
          appointment_id: err.protection.appointment_id,
        });
        await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, { kind: "skipped", reason: MOTIVO_DO_PULO }, undefined, job.id, jobClaim);
        await settle(job.organization_id, job.id, jobClaim.acquired_at, true, MOTIVO_DO_PULO);
        continue;
      }
      await espacarEnvio(linha.channel_session_id);
      // As variáveis do texto com o contato de AGORA, a mesma regra do worker
      // (`interpolarVariaveisDoContato`). O ledger guarda o texto que saiu.
      let texto = body;
      if (usaSaudacao(texto)) {
        // A MESMA regra do worker: fuso e idioma da organização, no instante do envio.
        const { data: org, error: orgErr } = await admin
          .from("organizations")
          .select("timezone, locale")
          .eq("id", job.organization_id as string)
          .maybeSingle();
        if (orgErr) throw new Error(orgErr.message);
        const o = org as { timezone?: string | null; locale?: string | null } | null;
        texto = trocarSaudacao(texto, new Date(), fusoUtilizavel(o?.timezone), normalizarIdioma(o?.locale));
      }
      if (texto.includes("{{")) {
        const desconhecidas = variaveisDesconhecidas(texto);
        if (desconhecidas.length > 0) {
          logger.warn("[followup] variável desconhecida no texto do follow-up: saiu da mensagem", {
            organization_id: job.organization_id,
            enrollment_id: enrollmentId,
            variaveis: desconhecidas,
          });
        }
        const { data: pessoa, error: pessoaErr } = await admin
          .from("contacts")
          .select("name, display_name, phone_number, email")
          .eq("organization_id", job.organization_id as string)
          .eq("id", contactId)
          .maybeSingle();
        if (pessoaErr) throw new Error(pessoaErr.message);
        texto = interpolateTemplate(texto, pessoa ?? {}, { semValor: "remover" });
      }
      if (texto === "") {
        await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
          kind: "pulado", reason: MOTIVO_TEXTO_VAZIO_SEM_VALOR,
        },undefined,job.id,jobClaim);
        await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
        continue;
      }
      let erroDoServidor: string | null = null;
      const resultado=await sendWithLedger(supabaseSendLedger(admin),{tenantId:job.organization_id,leadId:contactId,jobId:job.id,seq:1,body:texto},async(key,messageId)=>{
        const m=await sendMessageHandler(
          admin,
          {organization_id:job.organization_id,actor:{type:"webhook_source",id:enrollmentId},serviceBoundary:boundary,proactiveContext,origemDoEnvio:"followup",internalMessageId:messageId,requestId:key},
          {conversation_id:conversationId,type:"text",body:texto,metadata:{idempotency_key:key,[MARCA_DO_TEXTO_FIXO_DO_FLUXO]:"true"}},
        );
        erroDoServidor=(m as { error_code?: string | null }).error_code ?? null;
        return m;
      });
      if(resultado.kind==="failed" && erroDoServidor===ERRO_FORA_DAS_24H){ await pular(); continue; }
      // Número sem WhatsApp: repetir dá a mesma recusa e outra bolha vermelha (#5298).
      if(resultado.kind==="failed" && erroDoServidor===ERRO_NUMERO_SEM_WHATSAPP){ await pular(PULO_NUMERO_SEM_WHATSAPP); continue; }
      if(resultado.kind!=="sent" && resultado.kind!=="already_sent") throw new Error(`message_${resultado.kind}`);
      enviados++;
      await completeTurnForEnrollment(ponte, job.organization_id, enrollmentId, nodeId, {
        kind: "sent", ...(typeof payload.variante === "number" ? { variante: payload.variante } : {}),
      },undefined,job.id,jobClaim);
      await settle(job.organization_id,job.id,jobClaim.acquired_at,true);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : err instanceof Error ? err.message : String(err);
      logger.warn("[dev.pipeline] envio inline falhou", { error: message });
      await settle(job.organization_id,job.id,jobClaim.acquired_at,err instanceof StaleServiceBoundaryError,message,err instanceof AgendaDeferredError?err:undefined);
    }
  }
  return enviados;
}
