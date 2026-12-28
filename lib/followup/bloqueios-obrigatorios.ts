/**
 * Bloqueios OBRIGATÓRIOS do executor de follow-up — conferidos imediatamente
 * antes de cada envio de um fluxo (migration 0265).
 *
 * ═══ POR QUE AQUI, E NÃO NA SUPERVISÃO ═══
 *
 * A supervisão pode DETECTAR que um lembrete saiu para quem já mandou
 * comprovante. Detectar depois não desfaz a mensagem. Quem impede é o executor,
 * no último instante antes do canal, e sem depender de o auditor ter rodado ou
 * de ter rodado rápido. A reatividade (`reactivity.ts`) já invalida sequências
 * quando o evento chega; esta conferência é a segunda camada, para o evento que
 * atrasou, falhou ou ainda não foi drenado.
 *
 * ═══ AS DUAS CLASSES DE BLOQUEIO ═══
 *
 * SEMPRE VALEM (corretos em qualquer nicho, sem configuração):
 *   - opt-out (`contacts.is_blocked`) e contato anonimizado;
 *   - atendimento humano em curso: bot silenciado, conversa atribuída a uma
 *     pessoa (`assignee_kind='user'`) ou uma pessoa da equipe que respondeu
 *     depois da última mensagem do contato (composer ou celular). O gate de
 *     elegibilidade já barrava `assignee_kind='user'` no modo IA e no atalho; o
 *     texto fixo e o modelo pelo worker passaram a barrar também. Com
 *     `handoff_policy='allow'` ("Seguir mesmo com a equipe atendendo"),
 *     atribuição e resposta humana não barram, e nem o bot silenciado barra a
 *     mensagem FIXA: o passo de IA é pulado e o fluxo segue
 *     (`fixasIgnoramAPausaDaIA`; decisão do dono, 21/10/2026 para o
 *     pós-consulta e 02/12/2026 para todo gatilho);
 *   - `force_human` ("sempre atendimento humano", que `ai_opt_out` mantém
 *     ligado) cala SÓ A IA (decisão do dono, 18-19/10/2026). Passo de texto
 *     fixo, modelo de mensagem e mídia da biblioteca saem para esse contato; o
 *     passo que chama o modelo (`ai_message`) é PULADO — visível no histórico —
 *     e o fluxo segue para o próximo nó. Pular, e não encerrar: encerrar
 *     levaria junto as mensagens fixas que vêm depois (ex.: a sequência
 *     pós-consulta de 7/15/30/45/75 dias), que é exatamente o que o dono quer
 *     que chegue. Ver `TipoDoPasso`;
 *   - caso aberto esperando a equipe (`agent_cases` `awaiting_human` NESTA
 *     conversa) há menos de 2 dias úteis: a IA já disse ao contato que a
 *     equipe responde, e nenhuma retomada sai por cima disso. O passo de IA é
 *     PULADO, como o do `force_human`; o de texto fixo é ADIADO para o fim do
 *     prazo (pular perderia a mensagem do dia). Com prazo porque, na prática,
 *     caso quase nunca é fechado no CRM: sem ele, um caso esquecido calaria o
 *     follow-up para sempre. Lembrete de compromisso fica de fora (ver
 *     `ehLembreteDeCompromisso`). Ver `fimDosDiasUteis`;
 *   - negócio em etapa que invalida follow-up (`crm_stages.blocks_followups`,
 *     ex.: comprovante em conferência);
 *   - negócio MAIS RECENTE do contato numa etapa de perda (`crm_stages.is_lost`
 *     — perdido/desqualificado). Pela marca da etapa, nunca pelo nome;
 *   - resposta do contato depois do último envio, quando o fluxo cancela na
 *     resposta (`trigger_config.cancel_on_reply`);
 *   - inscrição que já não está viva.
 *
 * LIGADOS POR ORGANIZAÇÃO (`organizations.settings.followups.bloqueios`),
 * porque dependem do negócio: janela de envio, etapa do gatilho ainda vigente,
 * consulta já confirmada e uma sequência por contato. A etapa do gatilho também
 * é ligada pelo próprio fluxo que ignora a resposta (`trigger_config.ignore_reply`):
 * sem a resposta para encerrá-lo, sair da etapa é o fim dele.
 *
 * ═══ FALHA FECHADA ═══
 *
 * Se um bloqueio obrigatório não pode ser verificado — consulta que falhou,
 * configuração ilegível —, NÃO se envia, e o impedimento fica registrado. É o
 * oposto deliberado de `janela-de-atendimento.ts` (que falha aberta para não
 * calar o atendimento): lá o custo do erro é não responder a quem escreveu;
 * aqui é mandar cobrança a quem pediu para parar.
 */
import type pg from 'pg';
import { z } from 'zod';

import { decidirElegibilidade, montarEstadoDeElegibilidade, ttlDaAutorizacaoMs } from '@/lib/ai/elegibilidade/gate';
import { RECHECAGEM_DA_PAUSA_MS, iaPausadaNaOrganizacao } from '@/lib/ai/pausa-geral';
import { silencioDoBotEhRoteamento } from '@/lib/channels/capabilities';
import { fimDaJanelaAutomatica } from '@/lib/channels/janela';
import { fusoUtilizavel } from '@/lib/tempo/fusos';

import { intervaloSchema, lerJanelaDoFluxo, minutos, type JanelaComFuso } from './janela-do-fluxo';

// ─── configuração da organização ─────────────────────────────────────────────

const janelaSchema = z
  .object({
    timezone: z.string().min(1),
    /** 0 = domingo … 6 = sábado. */
    dias: z.array(z.number().int().min(0).max(6)).min(1),
    intervalos: z.array(intervaloSchema).min(1),
  })
  .strict();

/**
 * O que a tela manda: a janela SEM o fuso. O fuso sai da própria organização
 * (`organizations.timezone`), nunca do corpo — um fuso digitado à mão que
 * discordasse do da organização faria "8h" significar outra hora.
 * `null` = sem janela (envia a qualquer hora).
 */
export const janelaDaTelaSchema = janelaSchema.omit({ timezone: true }).nullable();
export type JanelaDaTela = z.infer<typeof janelaDaTelaSchema>;

export const configDosBloqueiosSchema = z
  .object({
    janela: janelaSchema.nullable().default(null),
    exigir_etapa_do_gatilho: z.boolean().default(false),
    bloquear_com_consulta_confirmada: z.boolean().default(false),
    uma_sequencia_por_contato: z.boolean().default(false),
  })
  .strict();
export type ConfigDosBloqueios = z.infer<typeof configDosBloqueiosSchema>;

export const CONFIG_SEM_BLOQUEIOS_OPCIONAIS: ConfigDosBloqueios = {
  janela: null,
  exigir_etapa_do_gatilho: false,
  bloquear_com_consulta_confirmada: false,
  uma_sequencia_por_contato: false,
};

/**
 * `undefined` (a organização nunca configurou) = só os bloqueios que sempre
 * valem. Configuração PRESENTE e ilegível = `null`, que o chamador trata como
 * "não verificável" e não envia.
 */
export function lerConfigDosBloqueios(settings: unknown): ConfigDosBloqueios | null {
  const bruto = (settings as { followups?: { bloqueios?: unknown } } | null)?.followups?.bloqueios;
  if (bruto === undefined) return CONFIG_SEM_BLOQUEIOS_OPCIONAIS;
  const parsed = configDosBloqueiosSchema.safeParse(bruto);
  if (!parsed.success) return null;
  if (parsed.data.janela !== null && !fusoValido(parsed.data.janela.timezone)) return null;
  return parsed.data;
}

/**
 * Os `settings` da organização com a janela trocada — e SÓ ela. As outras chaves
 * de `settings` e os outros bloqueios sobrevivem: quem só mexeu no horário não
 * pode desligar, sem ver, "uma sequência por contato".
 *
 * Bloqueios ilegíveis (`lerConfigDosBloqueios` → `null`) hoje calam TODO envio
 * de fluxo. Salvar a janela os reescreve com os padrões — é o conserto, não uma
 * perda: o que estava lá já não valia nada.
 */
export function settingsComJanela(
  settings: unknown,
  janela: JanelaDaTela,
  timezone: string,
): Record<string, unknown> {
  const atual = (settings as Record<string, unknown> | null) ?? {};
  const followups = (atual.followups as Record<string, unknown> | undefined) ?? {};
  const base = lerConfigDosBloqueios(atual) ?? CONFIG_SEM_BLOQUEIOS_OPCIONAIS;
  const bloqueios: ConfigDosBloqueios = { ...base, janela: janela && { timezone, ...janela } };
  return { ...atual, followups: { ...followups, bloqueios } };
}

function fusoValido(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// ─── janela semanal ──────────────────────────────────────────────────────────

// Um formatador por fuso: `proximaAbertura` varre até 8 dias minuto a minuto,
// e criar o `Intl.DateTimeFormat` a cada minuto custava segundos por decisão.
const FORMATADORES = new Map<string, Intl.DateTimeFormat>();

function partesLocais(agora: Date, tz: string): { dia: number; minuto: number } {
  let fmt = FORMATADORES.get(tz);
  if (fmt === undefined) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    FORMATADORES.set(tz, fmt);
  }
  const partes = Object.fromEntries(fmt.formatToParts(agora).map((p) => [p.type, p.value]));
  const dias: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dia: dias[partes.weekday!]!, minuto: Number(partes.hour) * 60 + Number(partes.minute) };
}

/**
 * O instante em que se completam `dias` dias úteis depois de `desde`. Conta só
 * o tempo corrido de segunda a sexta no fuso dado; sábado e domingo valem zero.
 * Sexta 20h + 2 dias úteis = terça 20h (4h de sexta, 24h de segunda, 20h de
 * terça); sábado 10h + 2 = quarta 0h. Feriado conta como dia útil.
 *
 * ponytail: anda de meia-noite em meia-noite local lida por `partesLocais`;
 * no dia de troca de horário de verão erra até 1h. Brasil não tem horário de
 * verão desde 2019; trocar por aritmética de calendário se um fuso com ele
 * passar a importar.
 */
export function fimDosDiasUteis(desde: Date, dias: number, fuso: string): Date {
  let restanteMs = dias * 24 * 3_600_000;
  let t = desde.getTime();
  for (;;) {
    const { dia, minuto } = partesLocais(new Date(t), fuso);
    const meiaNoite = t + (1440 - minuto) * 60_000 - (t % 60_000);
    if (dia !== 0 && dia !== 6) {
      if (meiaNoite - t >= restanteMs) return new Date(t + restanteMs);
      restanteMs -= meiaNoite - t;
    }
    t = meiaNoite;
  }
}

/** Quantos dias úteis um caso aberto segura as retomadas do follow-up. */
export const DIAS_UTEIS_DO_CASO_ABERTO = 2;

export function dentroDaJanela(janela: JanelaComFuso, agora: Date): boolean {
  const { dia, minuto } = partesLocais(agora, janela.timezone);
  if (!janela.dias.includes(dia)) return false;
  // Fim EXCLUSIVO: "até 12h" não envia às 12:00.
  return janela.intervalos.some((i) => minuto >= minutos(i.inicio) && minuto < minutos(i.fim));
}

/**
 * Próxima abertura da janela, com precisão de minuto. Varre até 8 dias à frente
 * (uma semana inteira mais folga): janela válida sempre tem uma abertura nesse
 * horizonte, e a varredura por minuto evita aritmética de fuso/horário de verão.
 */
export function proximaAbertura(janela: JanelaComFuso | JanelaComFuso[], agora: Date): Date | null {
  const janelas = Array.isArray(janela) ? janela : [janela];
  const inicio = new Date(Math.ceil(agora.getTime() / 60_000) * 60_000);
  for (let passo = 0; passo <= 8 * 24 * 60; passo += 1) {
    const t = new Date(inicio.getTime() + passo * 60_000);
    if (dentroDeAlguma(janelas, t)) return t;
  }
  return null;
}

/** Dentro de ALGUMA das faixas (o horário próprio do fluxo é a união delas). */
export function dentroDeAlguma(janelas: JanelaComFuso[], agora: Date): boolean {
  return janelas.some((j) => dentroDaJanela(j, agora));
}

// ─── a decisão ───────────────────────────────────────────────────────────────

export interface FatosDoEnvio {
  enrollment: { id: string; status: string; started_at: string; pointer_id: string };
  /** `trigger_config` cru do pointer. */
  trigger_config: unknown;
  /**
   * `send_window` cru do pointer (migration 0444): o horário próprio do fluxo.
   * Nulo/ausente = segue o horário da organização. Ver `lib/followup/janela-do-fluxo.ts`.
   */
  janela_do_fluxo?: unknown;
  /** `oculto`: a equipe tirou o contato do Inbox (migration 0372). Opcional para fatos antigos. */
  contato: { is_blocked: boolean; force_human: boolean; is_anonymized: boolean; oculto?: boolean };
  /** `handoff_policy` do pointer: com `allow`, atribuição e resposta humana não barram. */
  handoff_policy: 'pause' | 'cancel' | 'allow';
  conversa: {
    bot_silenciado: boolean;
    /** `conversations.assignee_kind = 'user'`. */
    atribuida_a_pessoa: boolean;
    /**
     * Mensagem de saída de uma pessoa da equipe (`sent_via` `user`/`external_device`)
     * depois do último marco: a última mensagem recebida nesta conversa, a última
     * retomada desta inscrição (`handoff_resumed`) e o início dela. Fora do gatilho
     * de silêncio, só conta se o contato falou depois do início ou o fluxo já
     * enviou um passo antes; a resposta automática do WhatsApp Business (celular
     * até 10 s depois de um inbound) não conta. Ver a consulta.
     */
    humano_respondeu: boolean;
  };
  /**
   * Liberação do NÚMERO para mensagem automática (o gate de elegibilidade do
   * canal: modo de teste/pré-go-live e autorização por origem). Os vetos
   * humanos do gate (`force_human`, silêncio, atribuição) são os campos acima,
   * com a `handoff_policy`; daqui só vem o que é do canal.
   */
  liberacao: {
    ai_gate: unknown;
    ai_gate_mode: unknown;
    ai_test_phone_numbers: unknown;
    telefone: string | null;
    ai_autorizado_em: string | null;
    ttl_ms: number;
  };
  /** Negócios ABERTOS do contato, com a etapa atual. */
  negocios_abertos: Array<{ stage_id: string; stage_blocks_followups: boolean }>;
  /**
   * O negócio mais recente do contato (por criação, fora os arquivados) está
   * numa etapa `is_lost`. O mais recente, e não "algum": um perdido antigo não
   * cala o contato que voltou e abriu (ou ganhou) negócio novo.
   */
  negocio_mais_recente_em_perda?: boolean;
  /** Última mensagem recebida do contato e último envio desta inscrição. */
  ultima_recebida_em: string | null;
  ultimo_envio_da_inscricao_em: string | null;
  /** Consultas futuras confirmadas. */
  consultas_confirmadas_futuras: number;
  /** Outras inscrições vivas do contato, com início. */
  outras_inscricoes_vivas: Array<{ id: string; started_at: string }>;
  /**
   * A RESERVA que originou a inscrição, só nos fluxos
   * amarrados a uma reserva específica (sinal ou recuperação de falta). `null` em
   * todo fluxo disparado por etapa ou manualmente sem reserva — o
   * comportamento de hoje não muda para eles.
   */
  reserva: { criada_em: string; consulta_em: string; sujeita_a_sinal: boolean; status: string } | null;
  /**
   * Até quando o canal DESTA conversa aceita envio automático (ISO). `null` =
   * canal sem essa regra (WhatsApp). Passou dele, o passo é pulado e o fluxo
   * segue: não há o que adiar, só quem escreve de novo reabre a janela.
   */
  fim_da_janela_automatica: string | null;
  /**
   * Início da espera (`espera_desde`, ou `opened_at`) do caso `awaiting_human`
   * mais recente DESTA conversa. `null`/ausente = nenhum caso esperando a equipe.
   */
  caso_aguardando_equipe_desde?: string | null;
  /** `organizations.timezone`, para contar os dias úteis do caso. Ausente = fuso padrão. */
  fuso?: string;
  /** "Pausar a IA" do Início (`lib/ai/pausa-geral.ts`). Ausente = ligada. */
  ia_pausada_na_organizacao?: boolean;
}

export type MotivoDoBloqueio =
  | 'nao_verificavel'
  | 'ia_pausada_na_organizacao'
  | 'caso_aguardando_equipe'
  | 'configuracao_invalida'
  | 'inscricao_encerrada'
  | 'opt_out'
  | 'contato_anonimizado'
  | 'contato_oculto'
  | 'atendimento_humano'
  | 'conversa_nao_liberada'
  | 'etapa_bloqueia_followup'
  | 'negocio_em_etapa_de_perda'
  | 'resposta_do_contato'
  | 'fora_da_etapa_do_gatilho'
  | 'consulta_confirmada'
  | 'sequencia_concorrente'
  | 'fora_da_janela'
  | 'consulta_nao_sujeita_a_sinal'
  | 'reserva_encerrada'
  | 'prazo_do_sinal_vencido'
  | 'fora_da_janela_sem_encaixe'
  | 'fora_das_24h_do_instagram';

/**
 * T+60 (medido a partir da CRIAÇÃO da reserva, nunca da entrada no fluxo — é
 * essa distinção que corrige o node "T+40min | Contar da reserva real" do
 * fluxo publicado, que contava da entrada). Também usado pela revisão humana
 * de T+60 (`lib/followup/revisao-do-sinal.ts`) — mesmo prazo, duas
 * consequências: aqui pára de mandar mensagem; lá abre um item para gente
 * olhar. Nenhum dos dois libera horário, cancela consulta ou marca falta.
 */
export const PRAZO_DO_SINAL_MINUTOS = 60;

/**
 * Quem escreve o passo: `fixo` = texto do operador (texto fixo, modelo de
 * mensagem, mídia da biblioteca, confirmação do `match_reply`, modelo de
 * reserva); `ia` = o modelo escreve (`ai_message`). Só muda uma coisa: o
 * `force_human` do contato barra `ia` e deixa passar `fixo`.
 */
export type TipoDoPasso = 'fixo' | 'ia';

/**
 * O tipo do passo pelo payload do `followup_turn` (`turnPayloadExtras` em
 * `engine.ts`): qualquer corpo pronto é `fixo`; sem corpo pronto, o modelo
 * escreve.
 */
export function tipoDoPassoDoFluxo(payload: {
  fixed_body?: unknown;
  template_id?: unknown;
  media_id?: unknown;
}): TipoDoPasso {
  return typeof payload.fixed_body === 'string' ||
    typeof payload.template_id === 'string' ||
    typeof payload.media_id === 'string'
    ? 'fixo'
    : 'ia';
}

/**
 * O job é um passo de FLUXO com texto do operador? Só `followup_turn` de uma
 * inscrição, de envio, com corpo pronto. A re-entrada legada (sem inscrição) e
 * o passo de IA ficam de fora.
 */
export function ehPassoFixoDoFluxo(kind: string | undefined, payload: Record<string, unknown> | null | undefined): boolean {
  return (
    kind === 'followup_turn' &&
    payload != null &&
    typeof payload.followup_enrollment_id === 'string' &&
    payload.purpose === 'send_message' &&
    tipoDoPassoDoFluxo(payload) === 'fixo'
  );
}

/**
 * A mesma pergunta relendo o job no banco — para quem recebe só um aviso de
 * quem chama (`runBeforeSend`) e não pode confiar num booleano para soltar uma
 * trava.
 */
export async function jobEhPassoFixoDoFluxo(
  db: Pick<pg.Pool, 'query'>,
  input: { organizationId: string; contactId: string; jobId: string },
): Promise<boolean> {
  const { rows } = await db.query<{ kind: string; payload: Record<string, unknown> | null }>(
    'select kind, payload from job_queue where organization_id = $1 and id = $2 and contact_id = $3',
    [input.organizationId, input.jobId, input.contactId],
  );
  return rows[0] !== undefined && ehPassoFixoDoFluxo(rows[0].kind, rows[0].payload);
}

/**
 * As mensagens FIXAS deste fluxo continuam saindo com a IA pausada na conversa
 * (`bot_silenced_until` no futuro: o `infinity` do handoff da IA ou do
 * "Assumir", e a pausa depois da resposta de uma pessoa)? Sim quando o
 * operador escolheu `handoff_policy = 'allow'` ("Seguir mesmo com a equipe
 * atendendo"), qualquer que seja o gatilho. Lido do pointer no banco, nunca de
 * quem chama.
 *
 * Decisão do dono em dois tempos: 21/10/2026, o pós-consulta; 02/12/2026, todo
 * gatilho. Antes da segunda, o follow-up de lead (silêncio, etapa, manual,
 * webhook, caso, fim de conversa) com `allow` acabava na primeira resposta da
 * equipe: a resposta grava a pausa (`prazoDaPausa`, até a meia-noite de D+2 com
 * `ia_volta_apos_equipe = 'fim_do_dia_seguinte'`), e o antirresfriamento de
 * quem a clínica atende à mão nunca saía. `allow` já é a escolha explícita de
 * seguir com a equipe atendendo; não há campo novo.
 *
 * Com `pause` ou `cancel` o operador escolheu parar durante o atendimento
 * humano (a pessoa no comando adia ou encerra antes de chegar aqui,
 * `pessoa-no-comando-no-turno.ts`). O passo de IA continua calado na pausa: é
 * pulado e a sequência segue.
 */
export function fixasIgnoramAPausaDaIA(handoffPolicy: unknown): boolean {
  return handoffPolicy === 'allow';
}

/**
 * O job é passo FIXO de um fluxo cujas mensagens fixas ignoram a pausa da IA?
 * O tipo do passo sai do job (lido sob a trava por quem chama); a política sai
 * do pointer da inscrição, relida aqui. Para as portas que não
 * recebem os fatos de `decidirEnvio`: o topo de `sendFixedOutbound` e o envio
 * bolha a bolha (`sendTurnMessage`).
 */
export async function passoFixoIgnoraPausaDaIA(
  // Só `query`: o envio bolha a bolha chama com o que tiver na mão (`Queryable`).
  db: { query<R extends pg.QueryResultRow>(text: string, values?: unknown[]): Promise<pg.QueryResult<R>> },
  input: { organizationId: string; contactId: string | null; kind: string | undefined; payload: Record<string, unknown> | null | undefined },
): Promise<boolean> {
  if (input.contactId === null || !ehPassoFixoDoFluxo(input.kind, input.payload)) return false;
  const { rows } = await db.query<{ handoff_policy: string | null }>(
    `select p.handoff_policy
       from followup_enrollments e
       join followup_flow_pointers p on p.id = e.pointer_id and p.organization_id = e.organization_id
      where e.organization_id = $1 and e.id = $2 and e.contact_id = $3`,
    [input.organizationId, input.payload!.followup_enrollment_id, input.contactId],
  );
  return rows[0] !== undefined && fixasIgnoramAPausaDaIA(rows[0].handoff_policy);
}

/** Motivos que pulam ESTE passo e deixam o fluxo seguir. */
export type MotivoDoPulo = 'fora_das_24h_do_instagram' | 'atendimento_humano' | 'ia_pausada' | 'caso_aguardando_equipe';

/** O texto do passo pulado, gravado no evento `action_pulado`. */
export const TEXTO_DO_PULO: Record<MotivoDoPulo, string> = {
  fora_das_24h_do_instagram: 'Passo pulado: fora das 24h do Instagram.',
  atendimento_humano:
    "Passo pulado: o contato está marcado como 'sempre atendimento humano', e a IA não escreve para ele. As mensagens fixas da sequência seguem.",
  ia_pausada:
    'Passo pulado: a IA está pausada nesta conversa (uma pessoa da equipe está no atendimento). As mensagens fixas da sequência seguem.',
  caso_aguardando_equipe: 'Passo pulado: a equipe ainda vai responder um caso aberto nesta conversa.',
};

/** Motivos que não enviam AGORA e reagendam o passo para `adiarPara`. */
export type MotivoDoAdiamento = 'fora_da_janela' | 'caso_aguardando_equipe' | 'ia_pausada_na_organizacao';

export type DecisaoDoEnvio =
  | { envia: true }
  /** Não envia AGORA e reagenda: abertura da janela, ou fim do prazo do caso aberto. */
  | { envia: false; motivo: MotivoDoAdiamento; adiarPara: Date }
  /**
   * Não envia. `invalida`: a sequência não tem mais razão de seguir e é
   * cancelada com o motivo (e o desfecho de `OUTCOME_DO_BLOQUEIO`). Sem
   * `invalida` (não verificável, configuração inválida, inscrição encerrada),
   * nada muda na inscrição.
   */
  | { envia: false; motivo: Exclude<MotivoDoBloqueio, MotivoDoAdiamento | 'fora_das_24h_do_instagram'>; invalida: boolean }
  /**
   * Não envia ESTE passo e o fluxo segue para o próximo nó. Nem cancela (a
   * sequência ainda faz sentido) nem adia (esperar não reabre a janela).
   */
  | { envia: false; motivo: MotivoDoPulo; pula: true };

/**
 * Lembrete de COMPROMISSO: fluxo amarrado a uma reserva (sinal) ou cujo
 * gatilho é um evento da agenda (`appointment_*` — hoje presença e falta; o
 * prefixo pega o gatilho de consulta que vier, sem depender de lembrar desta
 * lista). Um caso aberto nunca barra isto: não é retomada de conversa, é aviso
 * sobre um horário marcado.
 */
export function ehLembreteDeCompromisso(fatos: Pick<FatosDoEnvio, 'trigger_config' | 'reserva'>): boolean {
  if (fatos.reserva !== null) return true;
  const kind = (fatos.trigger_config as { kind?: unknown } | null)?.kind;
  return typeof kind === 'string' && kind.startsWith('appointment_');
}

function cancelaNaResposta(triggerConfig: unknown): boolean {
  if (typeof triggerConfig !== 'object' || triggerConfig === null) return false;
  const t = triggerConfig as { kind?: unknown; cancel_on_reply?: unknown };
  // Falta confirmada: ausente vale `true` (mesma regra de `parseCancelOnReply`
  // em `reactivity.ts`, porte do DeskcommCRM #3755).
  if (t.kind === 'appointment_no_show') return t.cancel_on_reply !== false;
  return t.cancel_on_reply === true;
}

/** O fluxo que ignora a resposta precisa de outro fim: sair da etapa do gatilho. */
function respostaNaoMudaOFluxo(triggerConfig: unknown): boolean {
  return (triggerConfig as { ignore_reply?: unknown } | null)?.ignore_reply === true;
}

function etapaDoGatilho(triggerConfig: unknown): string | null {
  if (typeof triggerConfig !== 'object' || triggerConfig === null) return null;
  const t = triggerConfig as { kind?: unknown; params?: { stage_id?: unknown } };
  return t.kind === 'stage_change' && typeof t.params?.stage_id === 'string' ? t.params.stage_id : null;
}

/**
 * A ordem é de gravidade, e a primeira que casar decide: irrevogáveis (opt-out,
 * anonimizado) antes de tudo; a janela por último, porque só ela adia em vez de
 * impedir — adiar um envio que outra regra proíbe só empurraria o veto.
 *
 * `passo` ausente vale `ia`: quem não diz o que envia é tratado como a IA, e o
 * `force_human` cala — o erro barato é pular, não falar.
 */
export function decidirEnvio(
  fatos: FatosDoEnvio,
  config: ConfigDosBloqueios | null,
  agora: Date,
  passo: TipoDoPasso = 'ia',
): DecisaoDoEnvio {
  if (config === null) return { envia: false, motivo: 'configuracao_invalida', invalida: false };
  if (fatos.enrollment.status !== 'active' && fatos.enrollment.status !== 'waiting_reply') {
    return { envia: false, motivo: 'inscricao_encerrada', invalida: false };
  }
  if (fatos.contato.is_anonymized) return { envia: false, motivo: 'contato_anonimizado', invalida: true };
  if (fatos.contato.is_blocked) return { envia: false, motivo: 'opt_out', invalida: true };
  // O contato oculto do Inbox não recebe mensagem automática: a sequência acaba
  // aqui, qualquer que seja o fluxo e o jeito como ele começou.
  if (fatos.contato.oculto === true) return { envia: false, motivo: 'contato_oculto', invalida: true };
  // "Pausar a IA" do Início: nenhum passo sai e nada é descartado — o passo
  // confere de novo daqui a pouco e, religada a IA, segue com todas as regras
  // reavaliadas. Exceção: o TEXTO FIXO de lembrete de compromisso (fluxo da
  // agenda ou do sinal) segue saindo, como a tela promete ("os lembretes da
  // agenda continuam saindo") — e adiar o do sinal o faria vencer o prazo.
  // Depois do que ENCERRA por fato do contato (opt-out, anonimizado, oculto).
  if (fatos.ia_pausada_na_organizacao === true && !(passo === 'fixo' && ehLembreteDeCompromisso(fatos))) {
    return {
      envia: false,
      motivo: 'ia_pausada_na_organizacao',
      adiarPara: new Date(agora.getTime() + RECHECAGEM_DA_PAUSA_MS),
    };
  }
  // Humano ativo ENCERRA (outcome `handoff`): seguir adiante acabava cancelado
  // com motivo errado no worker, ou rechecando até morrer no atalho.
  const humanoSemPedido =
    fatos.handoff_policy !== 'allow' && (fatos.conversa.atribuida_a_pessoa || fatos.conversa.humano_respondeu);
  // `force_human` sozinho NÃO entra aqui: ele cala só a IA, e é decidido no
  // fim (pula o passo de IA). O handoff de verdade grava também o silêncio.
  // Com `allow`, o silêncio também só cala a IA (`fixasIgnoramAPausaDaIA`):
  // decidido no fim, como o `force_human`.
  const pausaSoCalaAIA = fixasIgnoramAPausaDaIA(fatos.handoff_policy);
  if ((fatos.conversa.bot_silenciado && !pausaSoCalaAIA) || humanoSemPedido) {
    return { envia: false, motivo: 'atendimento_humano', invalida: true };
  }
  // O gate do canal (modo de teste, autorização por origem): a MESMA regra pura
  // do drain e do turno. Os vetos humanos já foram decididos acima, com a
  // `handoff_policy` — por isso entram neutros aqui. Antes, só o atalho o
  // conferia (e deixava a inscrição rechecando até morrer); o worker enviava.
  const liberacao = decidirElegibilidade(
    montarEstadoDeElegibilidade({
      aiGate: fatos.liberacao.ai_gate,
      aiGateMode: fatos.liberacao.ai_gate_mode,
      aiTestPhoneNumbers: fatos.liberacao.ai_test_phone_numbers,
      contactPhoneNumber: fatos.liberacao.telefone,
      forceHuman: false,
      assigneeKind: null,
      botSilencedUntil: null,
      aiAuthorizedAt: fatos.liberacao.ai_autorizado_em,
      agora,
      ttlMs: fatos.liberacao.ttl_ms,
    }),
  );
  if (!liberacao.permite) return { envia: false, motivo: 'conversa_nao_liberada', invalida: true };
  if (fatos.negocios_abertos.some((n) => n.stage_blocks_followups)) {
    return { envia: false, motivo: 'etapa_bloqueia_followup', invalida: true };
  }
  if (fatos.negocio_mais_recente_em_perda === true) {
    return { envia: false, motivo: 'negocio_em_etapa_de_perda', invalida: true };
  }
  if (cancelaNaResposta(fatos.trigger_config) && fatos.ultima_recebida_em !== null) {
    const referencia = fatos.ultimo_envio_da_inscricao_em ?? fatos.enrollment.started_at;
    if (Date.parse(fatos.ultima_recebida_em) > Date.parse(referencia)) {
      return { envia: false, motivo: 'resposta_do_contato', invalida: true };
    }
  }
  // A reserva (migration 0266) é o segundo grupo que SEMPRE vale, sem
  // configuração: mandar cobrança de sinal fora do prazo ou de um tipo que não
  // usa sinal é errado em qualquer nicho, do mesmo jeito que opt-out é.
  let prazoDoSinal: number | null = null;
  const recuperacaoDeFalta = (fatos.trigger_config as { kind?: unknown } | null)?.kind === 'appointment_no_show';
  if (fatos.reserva !== null && !recuperacaoDeFalta) {
    if (!['pending', 'confirmed'].includes(fatos.reserva.status)) {
      return { envia: false, motivo: 'reserva_encerrada', invalida: true };
    }
    if (!fatos.reserva.sujeita_a_sinal) {
      return { envia: false, motivo: 'consulta_nao_sujeita_a_sinal', invalida: true };
    }
    prazoDoSinal = Math.min(
      Date.parse(fatos.reserva.criada_em) + PRAZO_DO_SINAL_MINUTOS * 60_000,
      Date.parse(fatos.reserva.consulta_em),
    );
    if (agora.getTime() >= prazoDoSinal) {
      return { envia: false, motivo: 'prazo_do_sinal_vencido', invalida: true };
    }
  }
  if (config.exigir_etapa_do_gatilho || respostaNaoMudaOFluxo(fatos.trigger_config)) {
    const etapa = etapaDoGatilho(fatos.trigger_config);
    if (etapa !== null && !fatos.negocios_abertos.some((n) => n.stage_id === etapa)) {
      return { envia: false, motivo: 'fora_da_etapa_do_gatilho', invalida: true };
    }
  }
  if (config.bloquear_com_consulta_confirmada && fatos.consultas_confirmadas_futuras > 0) {
    return { envia: false, motivo: 'consulta_confirmada', invalida: true };
  }
  if (config.uma_sequencia_por_contato) {
    // A MAIS ANTIGA segue; as posteriores param. Empate de instante: menor id.
    const minha = Date.parse(fatos.enrollment.started_at);
    const anterior = fatos.outras_inscricoes_vivas.some((o) => {
      const t = Date.parse(o.started_at);
      return t < minha || (t === minha && o.id < fatos.enrollment.id);
    });
    if (anterior) return { envia: false, motivo: 'sequencia_concorrente', invalida: true };
  }
  // Caso aberto esperando a equipe, no prazo: a IA já prometeu que a equipe
  // responde, e retomada nenhuma desmente isso. Não encerra: a IA é PULADA
  // (como no `force_human`); o texto fixo é ADIADO para o fim do prazo — se
  // o prazo cair fora da janela da organização, a janela adia de novo lá.
  // Lembrete de compromisso não é retomada e passa.
  if (fatos.caso_aguardando_equipe_desde != null && !ehLembreteDeCompromisso(fatos)) {
    const fimDoPrazo = fimDosDiasUteis(
      new Date(fatos.caso_aguardando_equipe_desde),
      DIAS_UTEIS_DO_CASO_ABERTO,
      fusoUtilizavel(fatos.fuso),
    );
    if (agora.getTime() < fimDoPrazo.getTime()) {
      return passo === 'ia'
        ? { envia: false, motivo: 'caso_aguardando_equipe', pula: true }
        : { envia: false, motivo: 'caso_aguardando_equipe', adiarPara: fimDoPrazo };
    }
  }
  // Depois de tudo que encerra a sequência (ela não deve seguir, pulando ou
  // não) e antes da janela da organização: a IA não escreve para quem é
  // "sempre atendimento humano", e adiar não muda isso.
  if (passo === 'ia' && fatos.contato.force_human) {
    return { envia: false, motivo: 'atendimento_humano', pula: true };
  }
  // Só chega aqui silenciada quando `pausaSoCalaAIA`: a mensagem fixa segue, a IA não.
  if (passo === 'ia' && fatos.conversa.bot_silenciado) {
    return { envia: false, motivo: 'ia_pausada', pula: true };
  }
  // Mesmo lugar: o canal já não aceita o envio, e adiar não resolve.
  const fimAuto = fatos.fim_da_janela_automatica === null ? null : Date.parse(fatos.fim_da_janela_automatica);
  if (fimAuto !== null && agora.getTime() >= fimAuto) {
    return { envia: false, motivo: 'fora_das_24h_do_instagram', pula: true };
  }
  // O horário próprio do fluxo (0444), quando existe, SUBSTITUI o da
  // organização: é ele que deixa o fluxo de marcação sair no fim de semana
  // enquanto o de acompanhamento segue a régua da clínica. Lido do pointer no
  // banco, nunca de quem chama. Ilegível não envia (falha fechada).
  const doFluxo = lerJanelaDoFluxo(fatos.janela_do_fluxo, fusoUtilizavel(fatos.fuso));
  if (doFluxo === null) return { envia: false, motivo: 'configuracao_invalida', invalida: false };
  const janelas = doFluxo ?? (config.janela === null ? [] : [config.janela]);
  if (janelas.length > 0 && !dentroDeAlguma(janelas, agora)) {
    const abre = proximaAbertura(janelas, agora);
    if (abre === null) return { envia: false, motivo: 'configuracao_invalida', invalida: false };
    // Reserva com prazo: adiar só é correto se o lembrete ainda CABE antes do
    // vencimento. Adiar para depois do prazo não é "atrasar" — é mandar uma
    // cobrança de sinal a quem já devia ter sido liberado dela. Suprime.
    if (prazoDoSinal !== null && abre.getTime() >= prazoDoSinal) {
      return { envia: false, motivo: 'fora_da_janela_sem_encaixe', invalida: true };
    }
    // Mesma lógica para as 24h: adiar para depois do fim é adiar para um envio
    // que o canal vai recusar. Pula agora.
    if (fimAuto !== null && abre.getTime() >= fimAuto) {
      return { envia: false, motivo: 'fora_das_24h_do_instagram', pula: true };
    }
    return { envia: false, motivo: 'fora_da_janela', adiarPara: abre };
  }
  return { envia: true };
}

/** O texto que vai ao `cancel_reason` e ao evento da inscrição. Sem jargão. */
export const TEXTO_DO_BLOQUEIO: Record<MotivoDoBloqueio, string> = {
  nao_verificavel: 'Envio não feito: não foi possível conferir as regras obrigatórias antes do envio.',
  ia_pausada_na_organizacao: 'Envio adiado: a IA está pausada na organização (botão no Início). Sai quando ela for religada.',
  configuracao_invalida:
    'Envio não feito: a configuração de bloqueios de follow-up (da organização ou o horário de envio do fluxo) está inválida.',
  inscricao_encerrada: 'Envio não feito: a sequência já tinha sido encerrada.',
  caso_aguardando_equipe: 'Envio adiado: a equipe ainda vai responder um caso aberto nesta conversa.',
  opt_out: 'Sequência encerrada: o contato pediu para não receber mensagens.',
  contato_anonimizado: 'Sequência encerrada: o contato foi anonimizado.',
  contato_oculto: 'Sequência encerrada: o contato foi ocultado das Conversas pela equipe.',
  atendimento_humano: 'Sequência encerrada: uma pessoa da equipe está atendendo esta conversa.',
  conversa_nao_liberada:
    'Sequência encerrada: este número não está liberado para mensagens automáticas a este contato (modo de teste ou sem autorização).',
  etapa_bloqueia_followup: 'Sequência encerrada: o negócio está numa etapa que interrompe follow-ups.',
  negocio_em_etapa_de_perda: 'Sequência encerrada: o negócio do contato está numa etapa de perda (perdido ou desqualificado).',
  resposta_do_contato: 'Sequência encerrada: o contato respondeu.',
  fora_da_etapa_do_gatilho: 'Sequência encerrada: o negócio saiu da etapa que iniciou o fluxo.',
  consulta_confirmada: 'Sequência encerrada: o contato já tem consulta confirmada.',
  sequencia_concorrente: 'Sequência encerrada: outra sequência já está em andamento para este contato.',
  fora_da_janela: 'Envio adiado para a próxima janela permitida.',
  consulta_nao_sujeita_a_sinal: 'Sequência encerrada: este tipo de consulta não cobra sinal.',
  reserva_encerrada: 'Sequência encerrada: a reserva foi cancelada, concluída ou deixou de estar ativa.',
  prazo_do_sinal_vencido: 'Sequência encerrada: o prazo do lembrete de sinal (T+60 ou início da consulta) venceu.',
  fora_da_janela_sem_encaixe:
    'Sequência encerrada: a próxima janela comercial só abre depois do prazo do sinal — não adiado, suprimido.',
  fora_das_24h_do_instagram: TEXTO_DO_PULO.fora_das_24h_do_instagram,
};

/**
 * O texto do passo era só variável (`{{primeiro_nome}}`, `{{email}}`, uma que
 * não existe) e nenhuma teve valor: elas saem e não sobra mensagem. O passo é
 * pulado — mandar `""` falharia no canal e mataria a inscrição por tentativa
 * esgotada.
 */
export const MOTIVO_TEXTO_VAZIO_SEM_VALOR =
  'Passo pulado: as variáveis ficaram sem valor e a mensagem ficaria vazia.';

/**
 * O desfecho gravado em `followup_enrollments.outcome` quando o bloqueio encerra
 * a sequência. Motivo sem entrada encerra sem desfecho (só o `cancel_reason`).
 */
export const OUTCOME_DO_BLOQUEIO: Partial<Record<MotivoDoBloqueio, 'handoff' | 'replied' | 'opted_out'>> = {
  atendimento_humano: 'handoff',
  resposta_do_contato: 'replied',
  opt_out: 'opted_out',
};

// ─── leitura (pg) ────────────────────────────────────────────────────────────

export type LeituraDosBloqueios =
  | { ok: true; fatos: FatosDoEnvio; config: ConfigDosBloqueios | null }
  | { ok: false };

/**
 * Lê TUDO que a decisão precisa, filtrando `organization_id` em cada consulta.
 * Qualquer falha devolve `{ ok: false }` — nunca fatos parciais.
 */
/**
 * `true` quando o negócio MAIS RECENTE do contato ($2, org $1) está numa etapa
 * `is_lost`. Ver `negocio_mais_recente_em_perda`.
 */
const SQL_ULTIMO_NEGOCIO_EM_PERDA = `coalesce((
  select s.is_lost
    from crm_leads l
    join crm_stages s on s.id = l.stage_id and s.organization_id = l.organization_id
   where l.organization_id = $1 and l.contact_id = $2 and l.status <> 'archived'
   order by l.created_at desc, l.id desc
   limit 1), false)`;

export async function lerFatosDoEnvio(
  pool: Pick<pg.Pool, 'query'>,
  input: { organizationId: string; contactId: string; conversationId: string; enrollmentId: string },
): Promise<LeituraDosBloqueios> {
  const { organizationId: org, contactId, conversationId, enrollmentId } = input;
  try {
    const [insc, contato, conversa, negocios, perda, recebida, enviada, consultas, outras, organizacao, caso] = await Promise.all([
      pool.query<{
        id: string;
        status: string;
        started_at: Date;
        pointer_id: string;
        trigger_config: unknown;
        send_window: unknown;
        handoff_policy: string | null;
        appointment_id: string | null;
        appointment_revision: string | null;
        reserva_criada_em: Date | null;
        reserva_consulta_em: Date | null;
        reserva_sujeita_a_sinal: boolean | null;
        reserva_status: string | null;
      }>(
        `select e.id, e.status, e.started_at, e.pointer_id, p.trigger_config, p.send_window, p.handoff_policy, e.appointment_id, e.appointment_revision,
                a.created_at as reserva_criada_em, a.starts_at as reserva_consulta_em, a.status as reserva_status,
                coalesce(t.requires_signal, false) as reserva_sujeita_a_sinal
           from followup_enrollments e
           join followup_flow_pointers p on p.id = e.pointer_id and p.organization_id = e.organization_id
           left join calendar_appointments a on a.id = e.appointment_id and a.organization_id = e.organization_id and a.contact_id = e.contact_id
           left join calendar_event_types t on t.id = a.event_type_id and t.organization_id = e.organization_id
          where e.organization_id = $1 and e.id = $2 and e.contact_id = $3`,
        [org, enrollmentId, contactId],
      ),
      pool.query<{
        is_blocked: boolean;
        force_human: boolean;
        is_anonymized: boolean;
        oculto: boolean;
        phone_number: string | null;
        ai_authorized_at: Date | null;
      }>(
        `select is_blocked, force_human, is_anonymized, (inbox_hidden_at is not null) as oculto,
                phone_number, ai_authorized_at
           from contacts where organization_id = $1 and id = $2`,
        [org, contactId],
      ),
      pool.query<{
        bot_silenciado: boolean;
        provider: string | null;
        canal_metadata: Record<string, unknown> | null;
        last_inbound_at: Date | null;
        atribuida_a_pessoa: boolean | null;
        humano_respondeu: boolean | null;
      }>(
        // Humano respondeu: saída de pessoa (composer grava `user`, celular grava
        // `external_device`; IA, automação e o próprio follow-up gravam `ai`)
        // depois do MAIOR destes marcos (lateral `m`):
        //   - a última mensagem recebida nesta conversa (`sent_at`, a ordem em
        //     que as mensagens foram ditas);
        //   - a última retomada desta inscrição (`handoff_resumed`): "devolver
        //     ao agente" limpa o silêncio e volta a inscrição pausada para
        //     `active`, e as respostas do atendimento não podem encerrá-la depois;
        //   - o início da inscrição: o fluxo que cobra DEPOIS de uma mensagem
        //     humana (gatilho de etapa, inscrição manual) não morre no 1º envio.
        //     EXCETO no gatilho de silêncio: ele nasce depois do inbound a que
        //     reage, e uma resposta humana nesse meio é o atendimento em curso.
        // Fora do silêncio, a pessoa só conta se estava RESPONDENDO a algo desta
        // inscrição: o contato falou depois do início, ou o fluxo já tinha
        // enviado um passo antes dela. "Move para Proposta enviada e manda a
        // proposta" é a ordem comum do funil, e a proposta não pode matar a cobrança.
        // A saída do celular até 10 s depois de uma mensagem recebida não conta:
        // é a saudação ou a ausência automática do WhatsApp Business, disparada
        // pelo próprio inbound. Uma pessoa que responde em menos de 10 s passa;
        // o passo seguinte já a enxerga.
        // O eco do nosso próprio envio pode sobrar como `external_device` quando
        // a remoção dele falha (`removerEcoDoProprioEnvio`, `removeRedriveEcho`):
        // não conta a linha cujo id "bare" (a cauda depois do último `_`, ver
        // `bareWaMessageId`) coincide com uma saída nossa da mesma conversa.
        `select (c.bot_silenced_until is not null and c.bot_silenced_until > now()) as bot_silenciado,
                cs.provider, cs.metadata as canal_metadata, c.last_inbound_at,
                (c.assignee_kind = 'user') as atribuida_a_pessoa,
                exists (
                  select 1 from messages h
                   where h.organization_id = c.organization_id and h.conversation_id = c.id
                     and h.direction = 'outbound' and h.sent_via in ('user', 'external_device')
                     and h.sent_at > greatest(m.ultimo_inbound, m.retomada, case when m.silencio then null else m.inicio end)
                     and (m.silencio or m.ultimo_inbound > m.inicio or exists (
                           select 1 from followup_enrollment_events s
                            where s.organization_id = c.organization_id and s.enrollment_id = $4
                              and s.event_type = 'action_sent' and s.created_at < h.sent_at))
                     and not (h.sent_via = 'external_device' and exists (
                           select 1 from messages a
                            where a.organization_id = c.organization_id and a.conversation_id = c.id
                              and a.direction = 'inbound'
                              and a.sent_at <= h.sent_at and a.sent_at > h.sent_at - interval '10 seconds'))
                     and not (h.sent_via = 'external_device' and h.external_id is not null and exists (
                           select 1 from messages eco
                            where eco.organization_id = c.organization_id and eco.conversation_id = c.id
                              and eco.direction = 'outbound' and eco.sent_via in ('ai', 'user')
                              and eco.id <> h.id and eco.external_id is not null
                              and regexp_replace(eco.external_id, '^.*_', '') = regexp_replace(h.external_id, '^.*_', '')))
                ) as humano_respondeu
           from conversations c
           left join channel_sessions cs on cs.id = c.channel_session_id and cs.organization_id = c.organization_id
           left join lateral (
             select (select max(i.sent_at) from messages i
                      where i.organization_id = c.organization_id and i.conversation_id = c.id
                        and i.direction = 'inbound') as ultimo_inbound,
                    (select max(ev.created_at) from followup_enrollment_events ev
                      where ev.organization_id = c.organization_id and ev.enrollment_id = $4
                        and ev.event_type = 'handoff_resumed') as retomada,
                    fe.started_at as inicio,
                    coalesce(fp.trigger_config->>'kind' = 'silence', false) as silencio
               from followup_enrollments fe
               join followup_flow_pointers fp on fp.id = fe.pointer_id and fp.organization_id = fe.organization_id
              where fe.organization_id = c.organization_id and fe.id = $4
           ) m on true
          where c.organization_id = $1 and c.id = $2 and c.contact_id = $3`,
        [org, conversationId, contactId, enrollmentId],
      ),
      pool.query<{ stage_id: string; stage_blocks_followups: boolean }>(
        `select l.stage_id, coalesce(s.blocks_followups, false) as stage_blocks_followups
           from crm_leads l
           join crm_stages s on s.id = l.stage_id and s.organization_id = l.organization_id
          where l.organization_id = $1 and l.contact_id = $2 and l.status = 'open'`,
        [org, contactId],
      ),
      pool.query<{ em_perda: boolean }>(
        `select ${SQL_ULTIMO_NEGOCIO_EM_PERDA} as em_perda`,
        [org, contactId],
      ),
      pool.query<{ em: Date | null }>(
        `select max(created_at) as em from messages
          where organization_id = $1 and contact_id = $2 and direction = 'inbound'`,
        [org, contactId],
      ),
      pool.query<{ em: Date | null }>(
        `select max(created_at) as em from followup_enrollment_events
          where organization_id = $1 and enrollment_id = $2 and event_type = 'action_sent'`,
        [org, enrollmentId],
      ),
      pool.query<{ n: string }>(
        `select count(*)::text as n from calendar_appointments
          where organization_id = $1 and contact_id = $2 and status = 'confirmed' and starts_at > now()`,
        [org, contactId],
      ),
      pool.query<{ id: string; started_at: Date }>(
        `select id, started_at from followup_enrollments
          where organization_id = $1 and contact_id = $2 and id <> $3
            and status in ('active', 'waiting_reply', 'paused_handoff')`,
        [org, contactId, enrollmentId],
      ),
      pool.query<{ settings: unknown; timezone: string | null }>(
        `select settings, timezone from organizations where id = $1`,
        [org],
      ),
      // `agent_cases` não tem contato: o vínculo é a conversa (a da inscrição).
      pool.query<{ em: Date | null }>(
        `select max(coalesce(espera_desde, opened_at)) as em from agent_cases
          where organization_id = $1 and conversation_id = $2 and status = 'awaiting_human'`,
        [org, conversationId],
      ),
    ]);
    const e = insc.rows[0];
    const c = contato.rows[0];
    const v = conversa.rows[0];
    const o = organizacao.rows[0];
    if (e === undefined || c === undefined || v === undefined || o === undefined) return { ok: false };
    const iso = (d: Date | null | undefined): string | null => (d ? new Date(d).toISOString() : null);
    // Recuperação real de falta carrega appointment_revision (0224); não é sinal,
    // mesmo se o pointer for editado depois da matrícula.
    // `appointment_id` presente mas a reserva sumiu (apagada) é "não
    // verificável" para o QUE a reserva diria — trata como sujeita a sinal já
    // vencido, porque a alternativa (agir como se não houvesse reserva)
    // deixaria passar um lembrete que a reserva original devia ter barrado.
    const reserva =
      e.appointment_id === null || e.appointment_revision != null
        ? null
        : e.reserva_criada_em !== null && e.reserva_consulta_em !== null
          ? {
              criada_em: iso(e.reserva_criada_em)!,
              consulta_em: iso(e.reserva_consulta_em)!,
              sujeita_a_sinal: e.reserva_sujeita_a_sinal ?? false,
              status: e.reserva_status ?? 'unknown',
            }
          : { criada_em: new Date(0).toISOString(), consulta_em: new Date(0).toISOString(), sujeita_a_sinal: true, status: 'unknown' };
    return {
      ok: true,
      config: lerConfigDosBloqueios(o.settings),
      fatos: {
        enrollment: { id: e.id, status: e.status, started_at: iso(e.started_at)!, pointer_id: e.pointer_id },
        trigger_config: e.trigger_config,
        janela_do_fluxo: e.send_window,
        handoff_policy: e.handoff_policy === 'allow' || e.handoff_policy === 'cancel' ? e.handoff_policy : 'pause',
        contato: {
          is_blocked: c.is_blocked,
          force_human: c.force_human,
          is_anonymized: c.is_anonymized,
          oculto: c.oculto === true,
        },
        // Silêncio em canal sem IA é roteamento (a conversa cai na Fila), não
        // uma pessoa que assumiu: lá ele não bloqueia o follow-up.
        conversa: {
          bot_silenciado: v.bot_silenciado && !silencioDoBotEhRoteamento(v.provider),
          atribuida_a_pessoa: v.atribuida_a_pessoa === true,
          humano_respondeu: v.humano_respondeu === true,
        },
        liberacao: {
          ai_gate: v.canal_metadata?.ai_gate,
          ai_gate_mode: v.canal_metadata?.ai_gate_mode,
          ai_test_phone_numbers: v.canal_metadata?.ai_test_phone_numbers,
          telefone: c.phone_number ?? null,
          ai_autorizado_em: iso(c.ai_authorized_at),
          ttl_ms: ttlDaAutorizacaoMs(process.env),
        },
        negocios_abertos: negocios.rows,
        negocio_mais_recente_em_perda: perda.rows[0]?.em_perda === true,
        ultima_recebida_em: iso(recebida.rows[0]?.em),
        ultimo_envio_da_inscricao_em: iso(enviada.rows[0]?.em),
        consultas_confirmadas_futuras: Number(consultas.rows[0]?.n ?? '0'),
        outras_inscricoes_vivas: outras.rows.map((r) => ({ id: r.id, started_at: iso(r.started_at)! })),
        reserva,
        fim_da_janela_automatica: fimDaJanelaAutomatica(v.provider, iso(v.last_inbound_at))?.toISOString() ?? null,
        caso_aguardando_equipe_desde: iso(caso.rows[0]?.em),
        fuso: fusoUtilizavel(o.timezone),
        ia_pausada_na_organizacao: iaPausadaNaOrganizacao(o.settings),
      },
    };
  } catch {
    return { ok: false };
  }
}

/**
 * A decisão de envio inteira (leitura + regra), a MESMA nos dois caminhos que
 * enviam passo de fluxo: o worker (`runFlowDrivenTurn`) e o atalho do texto
 * fixo (`enviarTextoFixoPendente`). Leitura que falha não envia.
 */
export async function conferirAntesDoEnvio(
  pool: Pick<pg.Pool, 'query'>,
  input: { organizationId: string; contactId: string; conversationId: string; enrollmentId: string },
  agora: Date,
  passo: TipoDoPasso = 'ia',
): Promise<DecisaoDoEnvio> {
  const leitura = await lerFatosDoEnvio(pool, input);
  if (!leitura.ok) return { envia: false, motivo: 'nao_verificavel', invalida: false };
  return decidirEnvio(leitura.fatos, leitura.config, agora, passo);
}
