import { followupGatilhoPresencaHandler } from "@/lib/followup/gatilho-presenca.handler";
/**
 * Centralised handler registration for the event_log dispatcher.
 *
 * Imported by the cron drain route (and the workers entry point) so a single
 * call wires every consumer. Keep it lightweight — no DB calls at import time.
 */

import { aiResponseHandler } from "@/workers/ai-response-worker.handler";
import { aiSentimentHandler } from "@/workers/ai-sentiment-worker.handler";
import { extracaoSilenciosaHandler } from "@/workers/extracao-silenciosa.handler";
import { aiHandoffFromSentimentHandler } from "@/workers/ai-handoff-from-sentiment.handler";
import { ragIndexerHandler } from "@/workers/rag-indexer.handler";
import { lgpdExportHandler } from "@/workers/lgpd-export-worker.handler";
import { lgpdRedactHandler } from "@/workers/lgpd-redact-worker.handler";
import { automationRulesHandler } from "@/lib/automation/engine.handler";
import { followupReactivityHandler } from "@/lib/followup/reactivity.handler";
import { campanhaRespostaHandler } from "@/lib/campanhas/resposta.handler";
import { retomadaAoDevolverHandler } from "@/lib/escalacao/retomada-ao-devolver.handler";
import { followupGatilhoEtapaHandler } from "@/lib/followup/gatilho-etapa.handler";
import { avisoDeEtapaHandler } from "@/lib/leads/aviso-de-etapa.handler";
import { followupGatilhoCasoHandler } from "@/lib/followup/gatilho-caso.handler";
import { mediaPersistHandler } from "@/workers/media-persist-worker.handler";
import { mediaDeriveHandler } from "@/workers/media-derive-worker.handler";
import { metaHistoryHandler } from "@/workers/meta-history-worker.handler";
import { metaStateSyncHandler } from "@/workers/meta-state-sync-worker.handler";
import { webPushInboundHandler } from "@/lib/notifications/push.handler";
import { conversaoDeAgendamentoHandler } from "@/lib/conversoes/agendamento.handler";
import { conversaoDeSinalPagoHandler } from "@/lib/conversoes/sinal-pago.handler";
import { supervisaoAcionamentoHumanoHandler } from "@/lib/supervisao/acionamento-humano.handler";
import { clinicorpSincroniaHandler } from "@/lib/agenda/clinicorp/sincronia.handler";
import { avisosAoResponsavelHandler } from "@/lib/avisos-ao-responsavel/handler";
import { registerHandler } from "@/lib/event-log/dispatcher";

let _registered = false;

export function ensureHandlersRegistered(): void {
  if (_registered) return;
  // Follow-up de inbound ANTES do LLM: no Hobby o drain da mensagem
  // estourava no worker de IA e o match_reply nunca lia a resposta.
  registerHandler(followupReactivityHandler);
  // Atribuição de resposta da campanha: logo depois da reatividade e ANTES do
  // LLM, pelo mesmo motivo dela — é escrita curta no banco, sem rede de
  // terceiro, e não pode ficar atrás de um consumidor que pode estourar.
  registerHandler(campanhaRespostaHandler);
  // Retomar ao devolver (porte do upstream #5105): escrita curta no banco (um
  // job na fila do agente). DEPOIS da reatividade, que consome o MESMO
  // `ai.handoff_resolved` e retoma o follow-up pausado — a decisão cede a vez a
  // ele (uma voz só).
  registerHandler(retomadaAoDevolverHandler);
  registerHandler(aiResponseHandler);
  registerHandler(aiSentimentHandler);
  // Migration 0407: lê o cadastro (CPF, e-mail, nascimento, endereço) das
  // conversas atendidas pela equipe. Não responde nada; desligada por padrão.
  registerHandler(extracaoSilenciosaHandler);
  registerHandler(aiHandoffFromSentimentHandler);
  registerHandler(ragIndexerHandler);
  registerHandler(lgpdExportHandler);
  registerHandler(lgpdRedactHandler);
  registerHandler(automationRulesHandler);
  registerHandler(followupGatilhoEtapaHandler);
  // Um item na Central quando o negócio entra numa etapa marcada (0387).
  registerHandler(avisoDeEtapaHandler);
  registerHandler(followupGatilhoCasoHandler);
  registerHandler(followupGatilhoPresencaHandler);
  // Migration 0263 — ação humana concluída aciona a revisão de supervisão. Depois
  // dos gatilhos de follow-up: a revisão lê o estado que eles já deixaram.
  registerHandler(supervisaoAcionamentoHumanoHandler);
  registerHandler(mediaPersistHandler);
  registerHandler(mediaDeriveHandler);
  // Histórico do celular (coexistência): grava sem acordar ninguém (0297).
  registerHandler(metaHistoryHandler);
  registerHandler(metaStateSyncHandler);
  registerHandler(webPushInboundHandler);
  // Por último: avisar o anúncio de que um paciente agendou é o consumidor
  // mais externo da Agenda — depende de rede de terceiro e não pode atrasar
  // quem escreve no banco. Falha dele nunca segura os handlers acima.
  registerHandler(conversaoDeAgendamentoHandler);
  registerHandler(conversaoDeSinalPagoHandler);
  // Marcar também na Clinicorp (migration 0446): rede de terceiro, por isso no fim.
  // Consome só `agenda.clinicorp_sincronizar`, que o gatilho do agendamento grava.
  registerHandler(clinicorpSincroniaHandler);
  // Avisos ao responsável (migration 0456): tarefa + WhatsApp a quem resolve o
  // assunto. Por último: manda mensagem pela rede, como a Clinicorp acima.
  registerHandler(avisosAoResponsavelHandler);
  _registered = true;
}
