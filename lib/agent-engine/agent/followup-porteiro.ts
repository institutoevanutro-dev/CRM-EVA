/**
 * O PORTEIRO DO FOLLOW-UP DE SILÊNCIO — lê a conversa antes do primeiro envio.
 *
 * ═══ O DEFEITO (medido numa clínica em 07/12/2026) ═══
 *
 * O silêncio conta da nossa última fala, inclusive a da equipe, e com "Seguir
 * mesmo com a equipe atendendo" (`handoff_policy='allow'`) o antirresfriamento
 * continua quando a equipe responde (decisão do dono, 02/12/2026). Numa clínica
 * que agenda fora do CRM, nada no banco diz que a pessoa já marcou: o negócio
 * fica na primeira etapa, a agenda não tem compromisso para a proteção segurar,
 * e as condições do fluxo só leem etapa, etiqueta, compromissos, passos e
 * desfecho. A primeira mensagem do antirresfriamento saiu para quem a equipe
 * tinha acabado de agendar e para quem estava pagando a taxa. O único lugar
 * onde esse fato existe é a CONVERSA.
 *
 * ═══ ONDE ═══
 *
 * No último instante antes do canal, no turno do worker (`runFlowDrivenTurn`,
 * `send_message`), depois dos bloqueios obrigatórios e da agenda, que custam
 * zero modelo. É a doutrina de `bloqueios-obrigatorios.ts`: detectar depois não
 * desfaz a mensagem. NÃO no acionamento (`plan_timing`): ele só roda em fluxo
 * com espera adaptativa, e o envio pode sair horas depois dele (horário de envio
 * fechado, trava de repetição); a leitura tem de ser da conversa de agora. O
 * atalho inline do texto fixo (`enviar-texto-fixo.ts`) não chama modelo: deixa
 * o job para o worker quando `porteiroPendente`.
 *
 * Vale para todo fluxo de silêncio, com ou sem espera adaptativa, e para todo
 * tipo de passo: o defeito é do gatilho, não do passo.
 *
 * Só o PRIMEIRO envio (nenhum `action_sent` na inscrição): é ele que supõe a
 * conversa fria sem ter falado nada. Ler antes de cada passo é um laço a mais
 * por passo para um caso que o primeiro já cobre na maioria das vezes.
 *
 * ═══ FALHA ABERTA ═══
 *
 * Leitura que falha (modelo fora do ar, orçamento esgotado, resposta ilegível):
 * a fila tenta de novo enquanto houver tentativa; na última, ou com erro que
 * não melhora tentando (`terminal`), o passo SAI como saía antes e o evento do
 * envio registra que saiu sem a leitura (`porteiro: 'sem_leitura'`). O oposto
 * deliberado dos bloqueios obrigatórios, que falham fechados:
 *  1. os bloqueios protegem uma regra (opt-out, pessoa no comando); o porteiro
 *     é um julgamento a mais sobre um envio que o dono decidiu manter;
 *  2. o passo fixo nunca dependeu de IA: fechar faria uma falta de crédito ou
 *     uma queda do provedor calar todo antirresfriamento da organização;
 *  3. o pior caso da falha aberta é o comportamento de antes, e visível.
 */
import type pg from 'pg';

import type { Logger } from '../obs/logger';
import type { ProviderRegistry } from '../edge/llm/providers';
import { runModelCall, type LlmEdgeConfig } from '../edge/llm/run-model-call';
import type { LeadContext } from '../edge/crm/get-lead-context';
import type { Queryable } from '../queue/queue';
import { extrairObjetoJsonDoTexto } from '@/lib/agent-engine/texto/extrair-json-do-texto';
import { renderAgora } from '@/lib/tempo/agora';

/**
 * O primeiro envio desta inscrição precisa do porteiro? Fluxo de silêncio,
 * nenhuma mensagem do fluxo enviada ainda e nenhum envio começado por ESTE job.
 * O último termo é a retentativa depois de uma queda: a mensagem pode ter saído
 * sem a conclusão gravada, e reler agora registraria "não enviou" sobre o que
 * saiu — a decisão já foi tomada na tentativa que começou o envio. Uma coluna
 * booleana calculada no banco: quem não responde a esta pergunta (inscrição
 * sumida, outro gatilho) cai em `false`, o comportamento de antes.
 */
export async function porteiroPendente(
  db: Queryable,
  input: { organizationId: string; enrollmentId: string; jobId: string },
): Promise<boolean> {
  const { rows } = await db.query<{ porteiro_pendente: boolean | null }>(
    `select p.trigger_config->>'kind' = 'silence'
            and not exists (select 1 from followup_enrollment_events ev
                             where ev.organization_id = e.organization_id
                               and ev.enrollment_id = e.id
                               and ev.event_type = 'action_sent')
            and not exists (select 1 from send_ledger l
                             where l.organization_id = e.organization_id
                               and l.job_id = $3) as porteiro_pendente
       from followup_enrollments e
       join followup_flow_pointers p on p.id = e.pointer_id and p.organization_id = e.organization_id
      where e.organization_id = $1 and e.id = $2`,
    [input.organizationId, input.enrollmentId, input.jobId],
  );
  return rows[0]?.porteiro_pendente === true;
}

const INSTRUCAO = [
  'Você é o porteiro de um follow-up automático (NÃO responde ao contato).',
  'A conversa abaixo ficou em silêncio, e um follow-up de retomada vai mandar agora a PRIMEIRA mensagem dele.',
  'Essa mensagem foi preparada de antemão (texto, imagem ou modelo) para reaquecer quem parou de responder: ela não sabe nada do que foi conversado.',
  'Decida se ela ainda faz sentido. Nas mensagens, "inbound" é o contato e "outbound" é a empresa (a equipe, pelo celular ou por outra plataforma, ou o assistente).',
  '',
  'NÃO envie quando a conversa mostra que:',
  '- o contato já marcou um horário (a empresa confirmou data e hora, ou o contato aceitou um horário oferecido);',
  '- o contato está no meio de um pagamento (pediu ou recebeu link, chave Pix ou dados para pagar; mandou ou ficou de mandar o comprovante);',
  '- o contato e a empresa combinaram o próximo passo (a equipe vai ligar ou responder, o contato vai dar retorno, vai passar no local, pediu para falar outro dia).',
  'Envie quando o contato só parou de responder sem nada fechado nem combinado: é para isso que o follow-up existe. Na dúvida, envie.',
  '',
  'Responda SOMENTE com JSON, sem explicação: {"enviar": true ou false, "motivo": "<frase curta em português para a equipe ler, sem nomes, telefones nem valores>"}.',
].join('\n');

export function buildPorteiroMessage(context: LeadContext, now: Date, fuso: string): string {
  return [INSTRUCAO, '', renderAgora(now, fuso), '', '## A conversa (contato + últimas mensagens)', JSON.stringify(context)].join('\n');
}

export interface VereditoDoPorteiro {
  enviar: boolean;
  motivo: string;
}

/** Teto do motivo: ele vai ao `cancel_reason` e à fila, não é redação. */
const MOTIVO_MAX = 200;

/**
 * `enviar` tem de ser booleano de verdade: "false" em texto, ou nada, é `null`
 * e o turno tenta de novo (nunca adivinha um veredito). O motivo é acessório:
 * ausente, o veredito vale com uma frase genérica.
 */
export function parseVereditoDoPorteiro(text: string): VereditoDoPorteiro | null {
  const obj = extrairObjetoJsonDoTexto(text);
  if (obj === null || typeof obj.enviar !== 'boolean') return null;
  const motivo = typeof obj.motivo === 'string' ? obj.motivo.trim().slice(0, MOTIVO_MAX) : '';
  return { enviar: obj.enviar, motivo: motivo || 'o agente não explicou' };
}

/** O que a inscrição recusada mostra: `cancel_reason`, evento `turn_skipped` e a fila. */
export function textoDaRecusaDoPorteiro(motivo: string): string {
  return `O agente leu a conversa e não enviou: ${motivo}`;
}

/**
 * Lê a conversa e devolve o veredito. Lança quando o modelo falha ou responde
 * sem veredito; quem chama decide entre tentar de novo e sair sem a leitura.
 */
export async function lerAConversaAntesDoEnvio(
  db: pg.Pool,
  cfg: LlmEdgeConfig,
  ids: { tenantId: string; leadId: string; jobId: string },
  args: { context: LeadContext; fuso: string; model?: string },
  deps: { registry?: ProviderRegistry; log: Logger; clock: () => Date },
): Promise<VereditoDoPorteiro> {
  const call = await runModelCall(
    db,
    cfg,
    {
      tenantId: ids.tenantId,
      leadId: ids.leadId,
      jobId: ids.jobId,
      purpose: 'followup_porteiro',
      ...(args.model !== undefined ? { model: args.model } : {}),
      messages: [{ role: 'user', content: buildPorteiroMessage(args.context, deps.clock(), args.fuso) }],
    },
    { registry: deps.registry, log: deps.log },
  );
  const veredito = parseVereditoDoPorteiro(call.result.text);
  if (veredito === null) {
    throw new Error('porteiro do follow-up: saída do modelo sem veredito reconhecível — turno re-tentado pela fila');
  }
  return veredito;
}
