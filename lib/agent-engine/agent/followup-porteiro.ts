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
 * Provedor sem crédito também não melhora tentando: sem a leitura, o passo sai
 * na hora, em vez de a fila segurá-lo horas esperando a recarga.
 *
 * ═══ FECHADO × PROMESSA (revisão de 08/12/2026) ═══
 *
 * A recusa ENCERRA a inscrição, e nada mais vai atrás do contato naquele
 * silêncio (o episódio é por ponteiro). Por isso só recusa o que está FECHADO:
 * horário marcado, pagamento feito ou comprovante enviado. Promessa ("vou dar
 * retorno", "te pago amanhã", "a equipe vai ligar", "me chama outro dia") é o
 * lead que o antirresfriamento existe para retomar: no prazo, o porteiro ADIA o
 * envio (o mesmo adiamento da janela de horário) e lê a conversa de novo no
 * momento combinado, ou 24 h depois da promessa sem data; vencida, é silêncio
 * comum e a mensagem sai. Cada espera vai de 1 h a 7 dias, e o porteiro não
 * espera além de 30 dias desde a inscrição nem mais de 5 vezes (cada espera é
 * uma leitura paga): passado isso, a mensagem sai, marcada `teto_da_espera`.
 *
 * ═══ O PÚBLICO DO FLUXO (opcional) ═══
 *
 * O dono pode dizer, no gatilho de silêncio, para quem o fluxo é
 * (`params.publico`) e que etiqueta recebe quem está fora dele
 * (`params.etiqueta_fora_do_publico`). A MESMA leitura julga o público: fora
 * dele, nada sai (fora do público vence a promessa e o `enviar`, e vale mesmo
 * sem `enviar` na resposta), o contato recebe a etiqueta e a inscrição encerra
 * com o motivo. Um fluxo de silêncio ativo com essa etiqueta nos segmentos o
 * pega numa varredura seguinte, se o silêncio dele ainda couber no tempo desse
 * fluxo (até `FOLLOWUP_SILENCIO_ATRASO_MAXIMO_HORAS` além do limiar dele, sem
 * retroativo) e se um agente publicado com follow-up habilitado o escolheu (o
 * gate da varredura). Quando nenhum outro fluxo assim usa a etiqueta, o motivo
 * diz isso: a passagem é configuração do dono, e a falha dela aparece. Se a
 * consulta desse aviso falhar, a recusa segue sem ele.
 * Falha ao pôr a etiqueta NÃO é falha de leitura: a leitura já disse "fora do
 * público", e sair o passo seria o defeito que o campo existe para evitar. Ela
 * lança como qualquer erro de banco do turno, e a fila tenta de novo.
 */
import type pg from 'pg';

import type { Logger } from '../obs/logger';
import type { ProviderRegistry } from '../edge/llm/providers';
import { runModelCall, type LlmEdgeConfig } from '../edge/llm/run-model-call';
import type { LeadContext } from '../edge/crm/get-lead-context';
import type { Queryable } from '../queue/queue';
import { extrairObjetoJsonDoTexto } from '@/lib/agent-engine/texto/extrair-json-do-texto';
import type { ServiceBoundary } from '@/lib/atendimento/fronteira';
import { normalizarTag } from '@/lib/contacts/tag-normalizada';
import { triggerConfigSchema } from '@/lib/followup/api-schemas';
import { renderAgora } from '@/lib/tempo/agora';

/**
 * O primeiro envio desta inscrição precisa do porteiro? Fluxo de silêncio,
 * nenhuma mensagem do fluxo enviada ainda e nenhum envio começado por ESTE job.
 * O último termo é a retentativa depois de uma queda: a mensagem pode ter saído
 * sem a conclusão gravada, e reler agora registraria "não enviou" sobre o que
 * saiu — a decisão já foi tomada na tentativa que começou o envio. Uma coluna
 * booleana calculada no banco: quem não responde a esta pergunta (inscrição
 * sumida, outro gatilho) cai em `false`, o comportamento de antes.
 *
 * O custo, declarado: nessa retentativa o envio sai sem reler, e o
 * `action_sent` perde a marca da tentativa que decidiu (`sem_leitura` ou
 * `teto_da_espera`), que não é guardada em lugar nenhum antes do envio. Perde-se
 * só o rastro no histórico; mensagem em dobro não sai (o `send_ledger` segura).
 */
export async function porteiroPendente(
  db: Queryable,
  input: { organizationId: string; enrollmentId: string; jobId: string },
): Promise<boolean> {
  return (await porteiroDaInscricao(db, input)) !== null;
}

/** O que o porteiro lê da inscrição e do gatilho, quando é a vez dele. */
export interface FluxoDoPorteiro {
  /** `started_at`: conta o teto das esperas por promessa. */
  inscritaEm: Date | null;
  /** Quantas vezes o porteiro já adiou o envio nesta inscrição. */
  esperas: number;
  publico: string | null;
  /** Já normalizada como etiqueta de contato; só existe com `publico`. */
  etiquetaForaDoPublico: string | null;
}

/** `porteiroPendente` com o que o turno precisa: `null` quando o porteiro não lê. */
export async function porteiroDaInscricao(
  db: Queryable,
  input: { organizationId: string; enrollmentId: string; jobId: string },
): Promise<FluxoDoPorteiro | null> {
  const { rows } = await db.query<{
    porteiro_pendente: boolean | null;
    inscrita_em?: string | Date | null;
    esperas?: number | string | null;
    publico?: string | null;
    etiqueta_fora_do_publico?: string | null;
  }>(
    `select p.trigger_config->>'kind' = 'silence'
            and not exists (select 1 from followup_enrollment_events ev
                             where ev.organization_id = e.organization_id
                               and ev.enrollment_id = e.id
                               and ev.event_type = 'action_sent')
            and not exists (select 1 from send_ledger l
                             where l.organization_id = e.organization_id
                               and l.job_id = $3) as porteiro_pendente,
            e.started_at as inscrita_em,
            (select count(*) from followup_enrollment_events ev
              where ev.organization_id = e.organization_id
                and ev.enrollment_id = e.id
                and ev.event_type = 'action_deferred'
                and ev.payload->>'reason' = '${MOTIVO_DA_ESPERA_DO_PORTEIRO}')::int as esperas,
            p.trigger_config->'params'->>'publico' as publico,
            p.trigger_config->'params'->>'etiqueta_fora_do_publico' as etiqueta_fora_do_publico
       from followup_enrollments e
       join followup_flow_pointers p on p.id = e.pointer_id and p.organization_id = e.organization_id
      where e.organization_id = $1 and e.id = $2`,
    [input.organizationId, input.enrollmentId, input.jobId],
  );
  const linha = rows[0];
  if (linha?.porteiro_pendente !== true) return null;
  const publico = linha.publico?.trim() || null;
  const etiqueta = publico && linha.etiqueta_fora_do_publico ? normalizarTag(linha.etiqueta_fora_do_publico) : '';
  return {
    inscritaEm: linha.inscrita_em ? new Date(linha.inscrita_em) : null,
    esperas: Number(linha.esperas ?? 0),
    publico,
    etiquetaForaDoPublico: etiqueta || null,
  };
}

/**
 * A leitura do porteiro tem janela própria, no mínimo esta: a confirmação do
 * horário pode estar umas mensagens atrás, e o contexto do turno (20 mensagens,
 * 1.000 tokens por padrão) a cortava. Uma instalação com contexto maior fica com o dela.
 */
export const PORTEIRO_HISTORICO_MINIMO = 40;
export const PORTEIRO_TOKENS_MINIMOS = 4_000;

/** Cada espera por promessa: de 1 h (não reler em laço) a 7 dias. */
export const ESPERA_MINIMA_HORAS = 1;
export const ESPERA_MAXIMA_HORAS = 7 * 24;
/** Teto de todas as esperas, contado da inscrição: depois dele, a mensagem sai. */
export const ESPERA_TOTAL_MAXIMA_DIAS = 30;
/** Teto de esperas por inscrição: cada uma é uma leitura paga, e 30 dias de esperas de 1 h davam ~720. */
export const ESPERAS_MAXIMAS = 5;
/** O `reason` do adiamento (`action_deferred`) quando quem adia é o porteiro. */
export const MOTIVO_DA_ESPERA_DO_PORTEIRO = 'porteiro_espera';

/**
 * Quando ler de novo: daqui a `esperarHoras`, sem passar do teto contado da
 * inscrição. `null` = um dos tetos venceu (30 dias ou `ESPERAS_MAXIMAS`), e a mensagem sai.
 */
export function quandoLerDeNovo(esperarHoras: number, inscritaEm: Date | null, agora: Date, esperas = 0): Date | null {
  if (esperas >= ESPERAS_MAXIMAS) return null;
  const teto = (inscritaEm ?? agora).getTime() + ESPERA_TOTAL_MAXIMA_DIAS * 24 * 3_600_000;
  if (teto <= agora.getTime()) return null;
  return new Date(Math.min(agora.getTime() + esperarHoras * 3_600_000, teto));
}

const INSTRUCAO = [
  'Você é o porteiro de um follow-up automático (NÃO responde ao contato).',
  'A conversa abaixo ficou em silêncio, e um follow-up de retomada vai mandar agora a PRIMEIRA mensagem dele.',
  'Essa mensagem foi preparada de antemão (texto, imagem ou modelo) para reaquecer quem parou de responder: ela não sabe nada do que foi conversado.',
  'Decida se ela faz sentido agora. Nas mensagens, "inbound" é o contato e "outbound" é a empresa (a equipe, pelo celular ou por outra plataforma, ou o assistente). Compare a hora de cada mensagem com o "Agora" abaixo.',
  '',
  'NÃO envie só quando a conversa mostra algo FECHADO:',
  '- o contato já marcou um horário (a empresa confirmou data e hora, ou o contato aceitou um horário oferecido);',
  '- o contato já pagou ou já mandou o comprovante.',
  '',
  'ESPERE quando há uma PROMESSA que ainda não venceu: o contato ficou de pagar, de mandar o comprovante, de dar retorno ou de passar no local, pediu para falar em outro dia, ou a equipe ficou de ligar ou de responder.',
  '- com dia ou hora combinados, espere até passar esse momento;',
  '- sem data, espere até completar 24 horas desde a promessa.',
  'Promessa que já venceu sem acontecer é silêncio comum: envie.',
  '',
  'Envie quando o contato só parou de responder, sem nada fechado nem promessa no prazo: é para isso que o follow-up existe. Na dúvida, envie.',
].join('\n');

const MOTIVO = '"motivo": "<frase curta em português para a equipe ler, sem nomes, telefones nem valores>"';

function formato(publico: string | null): string {
  return [
    'Responda SOMENTE com JSON, sem explicação, em uma destas formas:',
    `- enviar: {"enviar": true, ${MOTIVO}}`,
    `- algo fechado: {"enviar": false, ${MOTIVO}}`,
    `- promessa no prazo: {"enviar": false, "esperar_horas": <horas a partir de agora até ler de novo>, ${MOTIVO}}`,
    ...(publico ? [`- fora do público: {"enviar": false, "fora_do_publico": true, ${MOTIVO}}`] : []),
  ].join('\n');
}

/** O texto do público é do DONO do fluxo (configuração), nunca do contato. */
function secaoDoPublico(publico: string): string {
  return [
    '## O público deste follow-up',
    `A empresa preparou este follow-up para este público: ${publico}`,
    'Se a conversa mostrar que o contato NÃO faz parte desse público, não envie e marque "fora_do_publico": true (vale mais que qualquer promessa). Conclua só pelo que a conversa mostra; na dúvida, o contato faz parte do público.',
  ].join('\n');
}

export function buildPorteiroMessage(context: LeadContext, now: Date, fuso: string, publico: string | null = null): string {
  return [
    INSTRUCAO,
    ...(publico ? ['', secaoDoPublico(publico)] : []),
    '',
    formato(publico),
    '',
    renderAgora(now, fuso),
    '',
    '## A conversa (contato + últimas mensagens)',
    JSON.stringify(context),
  ].join('\n');
}

export interface VereditoDoPorteiro {
  enviar: boolean;
  /** Promessa no prazo: horas até ler de novo, já entre o mínimo e o máximo. `null` = sem espera. */
  esperarHoras: number | null;
  /** Só com público configurado; fora do público vence `enviar` e a espera. */
  foraDoPublico: boolean;
  motivo: string;
}

/** Teto do motivo: ele vai ao `cancel_reason` e à fila, não é redação. */
const MOTIVO_MAX = 200;

/**
 * `enviar` tem de ser booleano de verdade: "false" em texto, ou nada, é `null`
 * e o turno tenta de novo (nunca adivinha um veredito). `esperar_horas` só vale
 * com `enviar: false`: ausente, nulo ou zero é "algo fechado"; número positivo é
 * a espera, trazida para o intervalo aceito; qualquer outra coisa é ilegível,
 * como o `enviar` em texto. Com público configurado (`comPublico`),
 * `"fora_do_publico": true` vale sozinho, mesmo sem `enviar`: é a resposta que
 * importa, e lê-la como ilegível levaria à falha aberta, que envia. Sem
 * público, a marca não tem a que se referir e é ignorada. O motivo é
 * acessório: ausente, o veredito vale com uma frase genérica.
 */
export function parseVereditoDoPorteiro(text: string, comPublico = false): VereditoDoPorteiro | null {
  const obj = extrairObjetoJsonDoTexto(text);
  if (obj === null) return null;
  const motivo = (typeof obj.motivo === 'string' ? obj.motivo.trim().slice(0, MOTIVO_MAX) : '') || 'o agente não explicou';
  if (comPublico && obj.fora_do_publico === true) return { enviar: false, esperarHoras: null, foraDoPublico: true, motivo };
  if (typeof obj.enviar !== 'boolean') return null;
  const esperarHoras = obj.enviar ? null : horasDeEspera(obj.esperar_horas);
  if (esperarHoras === undefined) return null;
  return { enviar: obj.enviar, esperarHoras, foraDoPublico: false, motivo };
}

/** `null` = sem espera; `undefined` = ilegível; número = horas no intervalo aceito. */
function horasDeEspera(cru: unknown): number | null | undefined {
  if (cru === undefined || cru === null || cru === 0) return null;
  if (typeof cru !== 'number' || !Number.isFinite(cru) || cru < 0) return undefined;
  return Math.min(Math.max(cru, ESPERA_MINIMA_HORAS), ESPERA_MAXIMA_HORAS);
}

/** O que a inscrição recusada mostra: `cancel_reason`, evento `turn_skipped` e a fila. */
export function textoDaRecusaDoPorteiro(motivo: string): string {
  return `O agente leu a conversa e não enviou: ${motivo}`;
}

/**
 * A recusa por público: o motivo do agente e, quando houve, a etiqueta que o
 * contato recebeu. `semFluxo`: nenhum outro fluxo que a varredura arme usa a
 * etiqueta, e a equipe precisa saber que ela não leva o contato a lugar nenhum.
 */
export function textoForaDoPublico(motivo: string, etiqueta: string | null, semFluxo = false): string {
  const base = textoDaRecusaDoPorteiro(`o contato está fora do público deste fluxo (${motivo})`);
  if (!etiqueta) return `${base}.`;
  return semFluxo
    ? `${base}; recebeu a etiqueta "${etiqueta}", mas nenhum outro fluxo de silêncio ativo, escolhido num agente publicado com follow-up habilitado, usa essa etiqueta nos segmentos.`
    : `${base}; recebeu a etiqueta "${etiqueta}".`;
}

/**
 * Algum OUTRO fluxo de silêncio ativo da organização tem esta etiqueta nos
 * segmentos? Lido com a MESMA régua da varredura (`loadActiveSilencePointers`):
 * ponteiro ativo com versão, gatilho que passa no `triggerConfigSchema`, cada
 * segmento pela `normalizarTag`, e o gate do agente (um agente publicado com
 * follow-up habilitado escolheu o fluxo). O gate é a regra do adaptador
 * `loadEnabledPublishedFollowupAgents` (`createSupabaseFollowupGateDb`, em
 * `agent-followup-gate.ts`), que a varredura consulta por
 * `resolveAgentForAutomaticTrigger`; aqui ela é replicada em SQL, não chamada:
 * mudar as duas juntas. Não garante a passagem (o silêncio
 * ainda tem de caber no tempo do outro fluxo), mas o "não" é certo: sem nenhum,
 * a etiqueta não leva o contato a lugar nenhum.
 */
export async function algumFluxoUsaAEtiqueta(
  db: Queryable,
  input: { organizationId: string; enrollmentId: string; etiqueta: string },
): Promise<boolean> {
  const { rows } = await db.query<{ trigger_config: unknown }>(
    `select p.trigger_config
       from followup_flow_pointers p
      where p.organization_id = $1
        and p.status = 'active'
        and p.active_version_id is not null
        and p.id is distinct from (select e.pointer_id from followup_enrollments e
                                    where e.organization_id = $1 and e.id = $2)
        -- O gate da varredura: a regra do adaptador loadEnabledPublishedFollowupAgents
        -- (agent-followup-gate.ts), que ela consulta por resolveAgentForAutomaticTrigger,
        -- replicada aqui em SQL: mudar os dois juntos.
        -- Sem agente publicado com follow-up habilitado escolhendo o fluxo, ele não arma.
        and exists (select 1 from ai_agent_versions v
                     where v.organization_id = p.organization_id
                       and v.status = 'published'
                       and v.followup->'enabled' = 'true'::jsonb
                       and jsonb_typeof(v.followup->'flow_pointer_ids') = 'array'
                       and v.followup->'flow_pointer_ids' ? p.id::text)`,
    [input.organizationId, input.enrollmentId],
  );
  return rows.some((r) => {
    const gatilho = triggerConfigSchema.safeParse(r.trigger_config);
    return (
      gatilho.success &&
      gatilho.data.kind === 'silence' &&
      (gatilho.data.params.segments ?? []).some((s) => normalizarTag(s) === input.etiqueta)
    );
  });
}

/**
 * Põe no contato a etiqueta de quem está fora do público, pela MESMA junção
 * atômica do `add_tag` (`fn_contato_adicionar_etiquetas`, migration 0386), e
 * emite `contact.tag_added` quando ela é nova, para automações e webhooks que
 * escutam etiqueta reagirem igual. Uma instrução só: a etiqueta e o evento
 * entram juntos ou nenhum entra. A retentativa não duplica o evento (a
 * etiqueta já está lá, `adicionadas` vem vazia). `false` = contato sumido.
 */
export async function etiquetarForaDoPublico(
  db: Queryable,
  input: { organizationId: string; contactId: string; enrollmentId: string; etiqueta: string; boundary: ServiceBoundary | null },
): Promise<boolean> {
  // Sem fronteira, a chave fica de fora e o `emit_event` carimba a origem.
  const origem = input.boundary ? { service_origin: { kind: 'continuation', boundary: input.boundary } } : {};
  const { rows } = await db.query<{ resultado: unknown }>(
    `select r.j as resultado,
            case when jsonb_array_length(r.j->'adicionadas') > 0 then
              public.emit_event('contact.tag_added', 'contact', $2::uuid,
                jsonb_build_object('added_tags', r.j->'adicionadas', 'tags', r.j->'tags') || $4::jsonb,
                $5::jsonb, $1::uuid)
            end as evento
       from (select public.fn_contato_adicionar_etiquetas($1::uuid, $2::uuid, $3::text[]) as j) r`,
    [
      input.organizationId,
      input.contactId,
      [input.etiqueta],
      JSON.stringify(origem),
      JSON.stringify({ actor_kind: 'system', source: 'followup_porteiro', enrollment_id: input.enrollmentId }),
    ],
  );
  return rows[0]?.resultado != null;
}

/**
 * Lê a conversa e devolve o veredito. Lança quando o modelo falha ou responde
 * sem veredito; quem chama decide entre tentar de novo e sair sem a leitura.
 */
export async function lerAConversaAntesDoEnvio(
  db: pg.Pool,
  cfg: LlmEdgeConfig,
  ids: { tenantId: string; leadId: string; jobId: string },
  args: { context: LeadContext; fuso: string; model?: string; publico?: string | null },
  deps: { registry?: ProviderRegistry; log: Logger; clock: () => Date },
): Promise<VereditoDoPorteiro> {
  const publico = args.publico ?? null;
  const call = await runModelCall(
    db,
    cfg,
    {
      tenantId: ids.tenantId,
      leadId: ids.leadId,
      jobId: ids.jobId,
      purpose: 'followup_porteiro',
      ...(args.model !== undefined ? { model: args.model } : {}),
      messages: [{ role: 'user', content: buildPorteiroMessage(args.context, deps.clock(), args.fuso, publico) }],
    },
    { registry: deps.registry, log: deps.log },
  );
  const veredito = parseVereditoDoPorteiro(call.result.text, publico !== null);
  if (veredito === null) {
    throw new Error('porteiro do follow-up: saída do modelo sem veredito reconhecível — turno re-tentado pela fila');
  }
  return veredito;
}
