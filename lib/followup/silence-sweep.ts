import { protecaoAgendaSupabase } from "@/lib/agenda/protecao-followup";
import { contatoEstaOculto } from "@/lib/inbox/contato-oculto";
import { lerTagsInternas } from "@/lib/contacts/tags-internas";
import { normalizarTag } from "@/lib/contacts/tag-normalizada";
import { assertServiceBoundarySupabase } from "@/lib/atendimento/origem";
import { StaleServiceBoundaryError, parseServiceBoundary, assertCurrentServiceBoundary, type ServiceBoundary } from "@/lib/atendimento/fronteira";
/**
 * Gatilho de SILÊNCIO (Task 8.1) — TIME-DRIVEN, não event-driven. Roda como
 * uma varredura periódica dentro do MESMO tick do cron
 * `app/api/v1/cron/followup-flow-worker/route.ts`, lado a lado com
 * `runFollowupTick` (lib/followup/engine.ts) — decisão de arquitetura já
 * tomada (ver HANDOFF): silêncio não tem um EVENTO que o dispare (é ausência
 * de evento por um período), então não pertence a `reactivity.ts` (que reage
 * a linhas de `event_log`).
 *
 * Fluxo por tick: acha pointers `status='active'` com `trigger_config.kind=
 * 'silence'` (de TODAS as orgs — mesmo design cross-org do
 * `fn_claim_due_followup_enrollments`) → GATEIA cada um via
 * `isPointerEnabledForAutomaticTrigger` (Task 7.2 — só enrolla se algum
 * agente PUBLICADO da org tem esse pointer habilitado) → acha contatos
 * silenciosos da org (sem inbound há >= threshold_minutes) → cria 1
 * enrollment por (pointer, contato) qualificado, nascendo no nó `trigger` do
 * grafo pinado com `next_eval_at=now`. Como `runSilenceSweep` roda DEPOIS de
 * `runFollowupTick` no MESMO tick do cron (route.ts), esse enrollment recém-
 * criado só é reclamado no PRÓXIMO tick (~1min depois), não neste.
 *
 * Idempotência + exclusividade: o índice único `idx_followup_enrollments_one_live`
 * é ORG-WIDE `(organization_id, contact_id)` (migration 0062, Task 8.6) — um
 * contato já vivo em QUALQUER fluxo da org barra novo enrollment (1 follow-up
 * vivo por lead), 23505 vira skip silencioso (`insertEnrollment` devolve
 * `inserted:false`), nunca erro.
 *
 * Episódio (migration 0324, spec docs/superpowers/specs/2026-10-06-followup-
 * nao-recomeca-design.md): um contato entra num ponteiro no máximo UMA vez por
 * silêncio — inscrição deste ponteiro, em qualquer status, com started_at >= a
 * última mensagem recebida (created_at) barra a próxima. Só uma resposta abre
 * episódio novo. Antes disto, quem COMPLETOU ou foi cancelado era reinscrito
 * no tick seguinte e a sequência recomeçava para sempre. Vigência: silêncio
 * anterior a `followup_flow_pointers.active_since` não conta (ligar o fluxo
 * não cobra quem calou antes). Portados do DeskcommCRM original: o pré-filtro
 * de inscrição viva (8e50867db), o índice da consulta (0411) e o cooldown
 * pela CONCLUSÃO (2240b215e). O episódio não basta sozinho: com
 * cancel_on_reply desligado (o padrão), a resposta durante a inscrição só a
 * acorda, o fluxo segue até o End, e essa resposta — posterior ao started_at —
 * abria episódio novo na conclusão, com a mensagem 1 encostada na última da
 * sequência anterior. O cooldown conta o limiar a partir do FIM.
 *
 * Sem retroativo (migration 0418, incidente da clínica Rosa em 17/11/2026: abrir
 * o acesso da IA ao canal inscreveu 80 conversas paradas desde 02/11 e saíram
 * 68 mensagens): o silêncio só conta se a última mensagem do contato é
 * POSTERIOR ao mais recente entre (1) `active_since` do ponteiro, (2) a
 * publicação da versão ativa (`followup_flow_versions.created_at` — a 0324 não
 * avançava a vigência ao trocar de versão) e (3) `channel_sessions.
 * ai_access_since` do canal da conversa (trigger: qualquer mudança do alcance da
 * IA). Segunda trava: silêncio mais velho que limiar + `FOLLOWUP_SILENCIO_
 * ATRASO_MAXIMO_HORAS` (padrão 24 h) não entra (`skipped_silencio_antigo`) —
 * cobre canal sem marca (anterior à 0418) e rollback para versão antiga. Não há
 * marco por contato: `contacts.ai_authorized_at` é renovado a cada turno e pela
 * origem na própria ingestão, então usá-lo barraria o silêncio legítimo.
 *
 * Teto de recomeço (opcional, `trigger_config.params.reentrada_minima_horas`):
 * o episódio e o cooldown deixam cada resposta abrir uma sequência nova — medido
 * em produção, um contato recebeu 8 mensagens em 4 dias. Com o parâmetro, uma
 * inscrição DESTE ponteiro iniciada nas últimas N horas que mandou pelo menos
 * uma mensagem (`action_sent`) barra a próxima, em qualquer status
 * (`skipped_reentrada`). A cancelada sem envio não conta. Sem o parâmetro,
 * nada muda.
 *
 * Trava extra (item texto fixo com travas): a inscrição encerrada por
 * atendimento humano depois da última mensagem do contato também barra a
 * próxima (`encerradaPorHumanoNesteSilencio`).
 *
 * Resposta a mensagem automática não é lead frio (#3729 do original): quem só
 * respondeu com emoji a uma mensagem que a clínica mandou por conta própria —
 * regra de automação, lembrete, campanha, texto fixo de fluxo — sem nada com
 * conteúdo nas 48 h antes dela, não é inscrito (`skipped_resposta_a_automacao`).
 * A pergunta é a última antes do insert, só para quem iria a ele, e falha
 * ABERTA: erro de leitura vira log e a varredura segue como antes. Régua e
 * marcas de autoria em `resposta-a-automacao.ts`.
 *
 * Reação a caso aberto não abre silêncio novo: quem só mandou emoji, reação ou
 * figurinha enquanto um caso da conversa esperava a equipe (no prazo de 2 dias
 * úteis) não é inscrito (`skipped_reacao_a_caso_aberto`). Mesma posição e mesma
 * falha aberta da guarda acima; régua em `reacao-a-caso-aberto.ts`.
 *
 * O silêncio conta da NOSSA última fala: quem ainda espera a nossa resposta
 * (escreveu de madrugada, a IA só responde às 7h) ou ouviu a nossa última
 * mensagem há menos que o limiar não é inscrito
 * (`skipped_silencio_desde_a_nossa_resposta`). Mesma posição e mesma falha
 * aberta; régua em `silencio-desde-a-nossa-resposta.ts`.
 *
 * Só depois da equipe (opcional, `trigger_config.params.so_depois_da_equipe`):
 * só entra quem a equipe atendeu por último — a nossa última mensagem depois da
 * última do contato foi escrita por uma pessoa (`skipped_sem_fala_da_equipe`).
 * Pergunta por quem passou pelas guardas acima e, ao contrário delas, falha
 * FECHADA: sem a prova, ninguém do ponteiro entra naquele tick. Régua em
 * `silencio-depois-da-equipe.ts`. Nesses ponteiros a segunda trava mede da fala
 * decisiva da EQUIPE, não da entrada: quem escreveu no sábado e foi respondido
 * na segunda ainda entra. A fala só vale como resposta até
 * `PRAZO_DA_RESPOSTA_DA_EQUIPE_MS` (7 dias) depois da entrada; fora disso,
 * `skipped_silencio_antigo`. O limiar também mede da fala da equipe, sem
 * depender da guarda anterior, que falha aberta
 * (`skipped_silencio_desde_a_nossa_resposta`). A primeira trava (vigência,
 * versão, acesso da IA) segue medindo a entrada. Os outros ponteiros não mudam.
 *
 * agent_id: cada pointer é gateado por `resolveAgentForAutomaticTrigger`, que
 * devolve o agente publicado que ARMA o pointer (menor uuid se >1) — esse
 * agent_id é PINADO no enrollment (persona + exibição na fila). `null` = gate-out.
 *
 * `segments`: única primitiva de segmentação já modelada no schema é
 * `contacts.tags` (GIN index `idx_contacts_tags_gin` já existe) — interpretado
 * como overlap entre `trigger_config.params.segments` e `contacts.tags`.
 * `segments` vazio/ausente = todos os contatos silenciosos da org. A etiqueta do
 * contato é gravada normalizada (migration 0324) e o segmento não era: um
 * segmento "VIP" nunca casava com a etiqueta "vip". O segmento é lido pela MESMA
 * `normalizarTag`, item a item, para valer também o que já está gravado; sem
 * descartar o que vira vazio, que encurtaria a lista e, no limite, faria uma
 * lista só de espaços virar "todos".
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { CONVERSATION_TERMINAL_STATUSES } from "@/lib/schemas";
import {
  decidirElegibilidade,
  montarEstadoDeElegibilidade,
  ttlDaAutorizacaoMs,
} from "@/lib/ai/elegibilidade/gate";
import { flowGraphSchema } from "./graph-schema";
import { triggerConfigSchema } from "./api-schemas";
import { resolveAgentForAutomaticTrigger, type FollowupGateDb } from "./agent-followup-gate";
import { contatosComNegocioEmPerda } from "./negocio-em-perda";
import { contatosQueORetornoSegura, folgaDepoisDoRetorno } from "./retorno-segura-o-fluxo";
import { contatosQueSoResponderamAAutomacao, type CandidatoDoSilencio } from "./resposta-a-automacao";
import { contatosQueSoReagiramACasoAberto } from "./reacao-a-caso-aberto";
import { contatosSemSilencioDesdeANossaResposta } from "./silencio-desde-a-nossa-resposta";
import { PRAZO_DA_RESPOSTA_DA_EQUIPE_MS, contatosCujaUltimaFalaFoiDaEquipe } from "./silencio-depois-da-equipe";
import { logger } from "@/lib/logger";

/**
 * Status que ocupam a vaga do índice único `idx_followup_enrollments_one_live`
 * — mesma lista usada em `gatilho-retorno.ts`, `gatilho-caso.ts` e
 * `ceder-turno-ao-retorno.ts` (não há constante exportada compartilhada; cada
 * consumidor já repete a própria cópia).
 */
const STATUS_VIVOS = ["active", "waiting_reply", "paused_handoff", "paused_manual"] as const;

/**
 * Um contato calado e os fatos da mensagem recebida que define o silêncio
 * dele (a mais nova por `sent_at`, entre as carimbadas de conversas abertas).
 * `ultima_entrada_em` é o `sent_at` (relógio do WhatsApp — mede o limiar);
 * `ultima_entrada_gravada_em` é o `created_at` (relógio do banco, na ingestão).
 */
export interface ContatoEmSilencio {
  contact_id: string;
  ultima_entrada_em: string;
  ultima_entrada_gravada_em: string;
  /**
   * Quando o acesso da IA ao canal da conversa foi aberto ou mudou
   * (`channel_sessions.ai_access_since`, migration 0418). Ausente ou nulo =
   * canal sem marca (legado), sem piso por canal.
   */
  acesso_da_ia_desde?: string | null;
}

export interface SilencePointer {
  id: string;
  organization_id: string;
  active_version_id: string;
  threshold_minutes: number;
  segments: string[];
  /** Desde quando o ponteiro vale com o status e o gatilho atuais (migration 0324). */
  active_since: string;
  /** Publicação da versão ativa (`followup_flow_versions.created_at`). Ausente = sem piso por versão. */
  version_since?: string;
  /** Teto de recomeço em horas (`params.reentrada_minima_horas`). Ausente = sem teto. */
  reentrada_minima_horas?: number;
  /** Só quem a equipe atendeu por último (`params.so_depois_da_equipe`). Ausente = todo silencioso. */
  so_depois_da_equipe?: boolean;
}

/** DB surface o sweep precisa — narrow por consumidor (mesma doutrina de `AdminClient`/`ReactivityAdminClient`/`FollowupGateDb`). */
export interface SilenceSweepDb {
  /** Pointers ativos com trigger_config.kind='silence', de TODAS as orgs. */
  loadActiveSilencePointers(): Promise<SilencePointer[]>;
  /**
   * Contatos da org sem inbound desde `cutoffIso` (inclusive); `segments` vazio = todos.
   * `desdeIso` (a vigência do ponteiro) é um piso aplicado NO SERVIDOR sobre
   * `last_inbound_at`, só para a leitura não crescer com toda conversa aberta
   * da org; a regra da vigência continua em `runSilenceSweep`. Omitido = sem piso.
   */
  loadSilentContacts(
    orgId: string,
    cutoffIso: string,
    segments: string[],
    desdeIso?: string,
  ): Promise<ContatoEmSilencio[]>;
  /** id do nó `trigger` do grafo pinado da version; `null` se version/nó não existir (defensivo — não deveria acontecer, validate-publish garante 1 trigger). */
  loadTriggerNodeId(orgId: string, versionId: string): Promise<string | null>;
  /**
   * Dos `contactIds`, os que JÁ têm um enrollment VIVO (qualquer fluxo da org —
   * o índice único `idx_followup_enrollments_one_live` é por organização e
   * contato). Lido ANTES do insert para não tentar à toa: a tentativa que bate
   * no índice ainda passa pela fronteira de atendimento, pela proteção da agenda
   * e por um INSERT que o banco recusa — e cada recusa é uma tupla morta, uma
   * linha de erro no log do Postgres e um 409 no gateway. Medido numa instalação
   * real (02/10/2026): 86 contatos parados na espera longa de um remarketing,
   * tentados a cada minuto em dois fluxos → ~124 mil recusas por dia, 100.854
   * erros no log de 24 h, num banco que já estava sem fôlego de CPU. O 23505
   * continua tratado no insert: ele cobre a corrida, não o caso comum.
   */
  loadContatosComInscricaoViva(orgId: string, contactIds: string[]): Promise<Set<string>>;
  /**
   * Contatos que um RETORNO segura (agendado, ou saído há menos de um dia): o
   * fluxo de silêncio não fala por cima. Ver `retorno-segura-o-fluxo.ts`.
   */
  loadContatosComRetornoVivo(orgId: string, folgaMs: number): Promise<Set<string>>;
  /**
   * Dos contatos que iriam ao insert, os que só responderam a uma mensagem
   * automática nossa, sem nada com conteúdo (ver `resposta-a-automacao.ts`).
   * Recebe os MESMOS `ContatoEmSilencio` que a varredura mediu. Opcional: sem o
   * método ninguém é barrado, o comportamento de antes. Pode lançar.
   */
  loadContatosQueSoResponderamAAutomacao?(orgId: string, contatos: ContatoEmSilencio[]): Promise<Set<string>>;
  /**
   * Dos contatos que iriam ao insert, os que só reagiram (emoji, reação,
   * figurinha) enquanto um caso da conversa esperava a equipe (ver
   * `reacao-a-caso-aberto.ts`). Opcional, pode lançar — como o de cima.
   */
  loadContatosQueSoReagiramACasoAberto?(orgId: string, contatos: ContatoEmSilencio[]): Promise<Set<string>>;
  /**
   * Dos contatos que iriam ao insert, os cujo negócio mais recente está numa
   * etapa de perda (`crm_stages.is_lost`; ver `negocio-em-perda.ts`). Opcional,
   * pode lançar — falha aberta aqui porque o envio confere de novo e fecha.
   */
  loadContatosComNegocioEmPerda?(orgId: string, contatos: ContatoEmSilencio[]): Promise<Set<string>>;
  /**
   * Dos contatos que iriam ao insert, os que ainda esperam a nossa resposta ou
   * ouviram a nossa última mensagem depois de `cutoffIso` (ver
   * `silencio-desde-a-nossa-resposta.ts`). Opcional, pode lançar — como os de cima.
   */
  loadContatosSemSilencioDesdeANossaResposta?(
    orgId: string,
    contatos: ContatoEmSilencio[],
    cutoffIso: string,
  ): Promise<Set<string>>;
  /**
   * Com `so_depois_da_equipe`: dos contatos que passaram pelas guardas acima, os
   * que a equipe atendeu por último, com o `sent_at` dessa fala (ver
   * `silencio-depois-da-equipe.ts`). Devolve só os PROVADOS e pode lançar. Sem o
   * método, ninguém prova: a varredura não inscreve ninguém do ponteiro (falha
   * fechada).
   */
  loadContatosComUltimaFalaDaEquipe?(orgId: string, contatos: ContatoEmSilencio[]): Promise<Map<string, string>>;
  /**
   * Dentre `contactIds`, quais têm um enrollment TERMINAL (completed,
   * cancelled ou dead) deste pointer CONCLUÍDO depois de `cutoffIso` — ainda
   * em cooldown, não podem ser reinscritos agora. Enrollment VIVO fica de fora
   * de propósito: esse caso é do pré-filtro e do índice único
   * (`skipped_existing`). Porte do 2240b215e do original.
   */
  loadContactIdsEmCooldown(
    orgId: string,
    pointerId: string,
    contactIds: string[],
    cutoffIso: string,
  ): Promise<Set<string>>;
  /**
   * Por contato, o maior `started_at` de inscrição DESTE ponteiro, em qualquer
   * status, com `started_at >= desdeIso` (a menor última entrada do lote — o
   * filtro limita a leitura ao episódio corrente, mesmo em contatos com
   * centenas de linhas deixadas pelo laço antigo). Só fatos: a regra de
   * episódio mora em `runSilenceSweep`, onde o invariante a executa.
   */
  loadUltimaInscricaoNoPonteiro(
    orgId: string,
    pointerId: string,
    contactIds: string[],
    desdeIso: string,
  ): Promise<Map<string, string>>;
  /**
   * Dos `contactIds`, os que têm inscrição DESTE ponteiro com
   * `started_at >= desdeIso`, em qualquer status, que mandou pelo menos uma
   * mensagem (evento `action_sent`). Só chamado quando o ponteiro tem
   * `reentrada_minima_horas`. Opcional só para os dublês de teste: sem o
   * método, o teto não barra ninguém.
   */
  loadContatosComInscricaoRecenteQueEnviou?(
    orgId: string,
    pointerId: string,
    contactIds: string[],
    desdeIso: string,
  ): Promise<Set<string>>;
  /** Insere o enrollment nascendo no nó trigger; `inserted:false` = 23505 (já vivo nesse pointer) → skip. */
  insertEnrollment(input: {
    organization_id: string;
    pointer_id: string;
    version_id: string;
    contact_id: string;
    current_node_id: string;
    next_eval_at: string;
    agent_id: string | null;
  }): Promise<{ inserted: boolean }>;
}

export interface SilenceSweepSummary {
  pointers_scanned: number;
  pointers_gated_out: number;
  enrolled: number;
  skipped_existing: number;
  /**
   * Calou antes de o fluxo valer para a conversa (vigência do ponteiro,
   * publicação da versão ou abertura do acesso da IA no canal) — "nada
   * aconteceu", fora da auditoria.
   */
  skipped_before_activation: number;
  /**
   * Silêncio mais velho que limiar + atraso máximo (segunda trava). Com
   * `so_depois_da_equipe`, medido da fala da equipe, e também a fala que saiu
   * mais de 7 dias depois da entrada. Fora da auditoria.
   */
  skipped_silencio_antigo: number;
  /** Já inscrito neste ponteiro neste silêncio — "nada aconteceu", fora da auditoria. */
  skipped_same_episode: number;
  /** Episódio novo, mas a inscrição anterior terminou há menos que o limiar — fora da auditoria (2240b215e). */
  skipped_cooldown: number;
  /**
   * Episódio novo e fora do cooldown, mas uma inscrição deste ponteiro que
   * mandou algo começou há menos de `reentrada_minima_horas`. Fora da auditoria,
   * como o cooldown.
   */
  skipped_reentrada: number;
  /** Silenciosos de fora porque um retorno ainda os segura (agendado ou recém-saído, #2907). */
  skipped_pending_return: number;
  /**
   * Só responderam a uma automática nossa (#3729 do original). Não audita
   * sozinho: a exclusão se repete a cada tick e não é mutação.
   */
  skipped_resposta_a_automacao: number;
  /** Só reagiu a um caso que esperava a equipe. Não audita sozinho, como o de cima. */
  skipped_reacao_a_caso_aberto: number;
  /** Ainda espera a nossa resposta, ou a nossa última fala é mais nova que o limiar. Não audita sozinho. */
  skipped_silencio_desde_a_nossa_resposta: number;
  /**
   * Com `so_depois_da_equipe`: a nossa última fala não foi de uma pessoa da
   * equipe, ou não deu para provar (falha fechada). Não audita sozinho.
   */
  skipped_sem_fala_da_equipe: number;
  /** Negócio mais recente numa etapa de perda (perdido/desqualificado). */
  skipped_negocio_em_perda: number;
}

export interface SilenceSweepDeps {
  db: SilenceSweepDb;
  gateDb: FollowupGateDb;
  clock: () => Date;
  /** Atraso máximo depois do limiar. Omitido = `atrasoMaximoDoSilencioMs(process.env)`. */
  atrasoMaximoMs?: number;
}

const ATRASO_MAXIMO_HORAS_PADRAO = 24;

/**
 * Segunda trava do "sem retroativo": silêncio mais velho que limiar + N horas
 * não é inscrito, mesmo que todos os marcos de vigência o deixassem passar
 * (canal sem marca, versão antiga reativada por rollback). Knob
 * `FOLLOWUP_SILENCIO_ATRASO_MAXIMO_HORAS`; vazio, zero ou lixo = 24 h.
 */
export function atrasoMaximoDoSilencioMs(env: Record<string, string | undefined>): number {
  const horas = Number(env.FOLLOWUP_SILENCIO_ATRASO_MAXIMO_HORAS);
  return (Number.isFinite(horas) && horas > 0 ? horas : ATRASO_MAXIMO_HORAS_PADRAO) * 3_600_000;
}

export async function runSilenceSweep(deps: SilenceSweepDeps): Promise<SilenceSweepSummary> {
  const { db, gateDb, clock } = deps;
  const atrasoMaximoMs = deps.atrasoMaximoMs ?? atrasoMaximoDoSilencioMs(process.env);
  const summary: SilenceSweepSummary = {
    pointers_scanned: 0,
    pointers_gated_out: 0,
    enrolled: 0,
    skipped_existing: 0,
    skipped_before_activation: 0,
    skipped_silencio_antigo: 0,
    skipped_same_episode: 0,
    skipped_cooldown: 0,
    skipped_reentrada: 0,
    skipped_pending_return: 0,
    skipped_resposta_a_automacao: 0,
    skipped_reacao_a_caso_aberto: 0,
    skipped_silencio_desde_a_nossa_resposta: 0,
    skipped_sem_fala_da_equipe: 0,
    skipped_negocio_em_perda: 0,
  };

  const pointers = await db.loadActiveSilencePointers();
  summary.pointers_scanned = pointers.length;

  // Memoiza a resolução do agente por pointer dentro desta varredura — nada
  // impede 2 pointers silence na mesma org, e a query do gate já é 1 por org
  // (não precisa repetir). `null` = gate-out (nenhum agente publicado arma o
  // pointer); qualquer agent_id = habilitado E já pinado (o mesmo id que vai
  // pro enrollment). Colapsa gate + pick numa chamada só (Task 8.6).
  const agentCache = new Map<string, Promise<string | null>>();
  const resolveAgent = (orgId: string, pointerId: string): Promise<string | null> => {
    const key = `${orgId}:${pointerId}`;
    let hit = agentCache.get(key);
    if (!hit) {
      hit = resolveAgentForAutomaticTrigger(gateDb, orgId, pointerId);
      agentCache.set(key, hit);
    }
    return hit;
  };

  for (const pointer of pointers) {
    const agentId = await resolveAgent(pointer.organization_id, pointer.id);
    if (agentId === null) {
      summary.pointers_gated_out++;
      continue;
    }

    const triggerNodeId = await db.loadTriggerNodeId(pointer.organization_id, pointer.active_version_id);
    if (!triggerNodeId) continue;

    const cutoffIso = new Date(clock().getTime() - pointer.threshold_minutes * 60_000).toISOString();
    // Sem retroativo: só conta silêncio cuja última mensagem (pelo `sent_at`)
    // é POSTERIOR a todo marco de "desde quando o fluxo vale para esta
    // conversa" — vigência do ponteiro, publicação da versão ativa e abertura
    // do acesso da IA no canal. Ligar o fluxo, publicar versão ou abrir o
    // canal não cobra quem calou antes (incidente de 17/11/2026: 80 conversas
    // paradas desde 02/11 inscritas de uma vez). O teto (limiar + atraso
    // máximo) é a segunda trava, para o que nenhum marco cobre.
    const teto = Date.parse(cutoffIso) - atrasoMaximoMs;
    // Só depois da equipe: o teto mede da fala da equipe (no laço), e ela só é
    // resposta até o prazo depois da entrada — então a entrada pode ser até o
    // prazo mais velha que o teto. Os outros ponteiros medem da entrada.
    const tetoDaEntrada = pointer.so_depois_da_equipe ? teto - PRAZO_DA_RESPOSTA_DA_EQUIPE_MS : teto;
    const vigencia = Math.max(Date.parse(pointer.active_since), Date.parse(pointer.version_since ?? "") || -Infinity);
    const piso = new Date(Math.max(vigencia, tetoDaEntrada)).toISOString();
    const contatos = (
      await db.loadSilentContacts(pointer.organization_id, cutoffIso, pointer.segments, piso)
    ).filter((c) => {
      const em = Date.parse(c.ultima_entrada_em);
      if (em < tetoDaEntrada) {
        summary.skipped_silencio_antigo++;
        return false;
      }
      if (em > vigencia && em > (Date.parse(c.acesso_da_ia_desde ?? "") || -Infinity)) return true;
      summary.skipped_before_activation++;
      return false;
    });
    if (contatos.length === 0) continue;
    // Episódio: um contato entra neste ponteiro no máximo UMA vez por
    // silêncio. Já existe inscrição deste ponteiro (qualquer status: viva,
    // completed, dead, cancelled) com started_at >= a última mensagem
    // recebida → mesmo episódio, pula. A resposta do contato é posterior ao
    // started_at e abre episódio novo. Relógio do banco nos dois lados
    // (started_at e messages.created_at). Comparado por instante, não texto.
    const desde = contatos.reduce(
      (m, c) => (Date.parse(c.ultima_entrada_gravada_em) < Date.parse(m) ? c.ultima_entrada_gravada_em : m),
      contatos[0]!.ultima_entrada_gravada_em,
    );
    const ultimaInscricao = await db.loadUltimaInscricaoNoPonteiro(
      pointer.organization_id,
      pointer.id,
      contatos.map((c) => c.contact_id),
      desde,
    );
    const episodioNovo = contatos
      .filter((c) => {
        const inscrita = ultimaInscricao.get(c.contact_id);
        if (inscrita === undefined || Date.parse(inscrita) < Date.parse(c.ultima_entrada_gravada_em)) return true;
        summary.skipped_same_episode++;
        return false;
      })
      .map((c) => c.contact_id);
    if (episodioNovo.length === 0) continue;
    // Cooldown pela conclusão: o limiar conta também a partir do FIM da
    // inscrição anterior deste ponteiro, não só da última mensagem.
    const emCooldown = await db.loadContactIdsEmCooldown(pointer.organization_id, pointer.id, episodioNovo, cutoffIso);
    const foraDoCooldown = episodioNovo.filter((id) => {
      if (!emCooldown.has(id)) return true;
      summary.skipped_cooldown++;
      return false;
    });
    if (foraDoCooldown.length === 0) continue;
    // Teto de recomeço: só com o parâmetro, e só pergunta por quem sobrou.
    const horas = pointer.reentrada_minima_horas;
    const recentes =
      horas !== undefined && db.loadContatosComInscricaoRecenteQueEnviou
        ? await db.loadContatosComInscricaoRecenteQueEnviou(
            pointer.organization_id,
            pointer.id,
            foraDoCooldown,
            new Date(clock().getTime() - horas * 3_600_000).toISOString(),
          )
        : new Set<string>();
    const contactIds = foraDoCooldown.filter((id) => {
      if (!recentes.has(id)) return true;
      summary.skipped_reentrada++;
      return false;
    });
    if (contactIds.length === 0) continue;
    const nextEvalAt = clock().toISOString();
    const comInscricaoViva = await db.loadContatosComInscricaoViva(pointer.organization_id, contactIds);
    const comRetorno = await db.loadContatosComRetornoVivo(
      pointer.organization_id,
      folgaDepoisDoRetorno(pointer.threshold_minutes),
    );
    // Resposta a automática: pergunta só por quem iria ao insert. Cooldown, vivo
    // e retorno já decidiram os outros, cada pergunta lê mensagens a cada minuto,
    // e a auditoria do cron segue disparando pelos mesmos contadores.
    const vaoAoInsert = new Set(contactIds.filter((id) => !comInscricaoViva.has(id) && !comRetorno.has(id)));
    const guarda = async (
      nome: string,
      ler: ((orgId: string, contatos: ContatoEmSilencio[]) => Promise<Set<string>>) | undefined,
    ): Promise<Set<string>> => {
      if (!ler || vaoAoInsert.size === 0) return new Set();
      try {
        return await ler(pointer.organization_id, contatos.filter((c) => vaoAoInsert.has(c.contact_id)));
      } catch (err) {
        // Falha ABERTA: sem a guarda é o comportamento de antes. Lançar
        // derrubaria a varredura de todos os ponteiros, e o cron só loga.
        logger.error(`[followup.silence-sweep] ${nome} falhou; segue sem a guarda`, {
          organization_id: pointer.organization_id,
          pointer_id: pointer.id,
          error: err instanceof Error ? err.message : String(err),
        });
        return new Set();
      }
    };
    const soReagiram = await guarda("resposta_a_automacao", db.loadContatosQueSoResponderamAAutomacao?.bind(db));
    const reagiuACaso = await guarda("reacao_a_caso_aberto", db.loadContatosQueSoReagiramACasoAberto?.bind(db));
    const emPerda = await guarda("negocio_em_perda", db.loadContatosComNegocioEmPerda?.bind(db));
    const lerNossaResposta = db.loadContatosSemSilencioDesdeANossaResposta?.bind(db);
    const semSilencioDesdeANossa = await guarda(
      "silencio_desde_a_nossa_resposta",
      lerNossaResposta && ((orgId: string, cs: ContatoEmSilencio[]) => lerNossaResposta(orgId, cs, cutoffIso)),
    );
    // Só depois da equipe: pergunta por quem passou pelas guardas acima e, ao
    // contrário delas, falha FECHADA. O parâmetro estreita o público que o dono
    // escolheu; sem provar que a nossa última fala foi de uma pessoa, ninguém
    // deste ponteiro entra, e o tick seguinte pergunta de novo.
    let daEquipe: Map<string, string> | null = null;
    const entradaDe = new Map<string, number>();
    if (pointer.so_depois_da_equipe) {
      const barrados = [soReagiram, reagiuACaso, semSilencioDesdeANossa, emPerda];
      const perguntar = contatos.filter((c) => vaoAoInsert.has(c.contact_id) && !barrados.some((b) => b.has(c.contact_id)));
      for (const c of perguntar) entradaDe.set(c.contact_id, Date.parse(c.ultima_entrada_em));
      daEquipe = new Map();
      if (perguntar.length > 0) {
        try {
          // Adapter sem o método (dublê de teste) também não prova.
          daEquipe = (await db.loadContatosComUltimaFalaDaEquipe?.(pointer.organization_id, perguntar)) ?? daEquipe;
        } catch (err) {
          logger.error("[followup.silence-sweep] so_depois_da_equipe falhou; ninguém deste ponteiro entra neste tick", {
            organization_id: pointer.organization_id,
            pointer_id: pointer.id,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }

    for (const contactId of contactIds) {
      // O mesmo contador do 23505: quem já está vivo é `skipped_existing`,
      // só que agora sem a tentativa que o banco recusaria.
      if (comInscricaoViva.has(contactId)) {
        summary.skipped_existing++;
        continue;
      }
      if (comRetorno.has(contactId)) {
        summary.skipped_pending_return++;
        continue;
      }
      if (emPerda.has(contactId)) {
        summary.skipped_negocio_em_perda++;
        continue;
      }
      if (soReagiram.has(contactId)) {
        summary.skipped_resposta_a_automacao++;
        continue;
      }
      if (reagiuACaso.has(contactId)) {
        summary.skipped_reacao_a_caso_aberto++;
        continue;
      }
      if (semSilencioDesdeANossa.has(contactId)) {
        summary.skipped_silencio_desde_a_nossa_resposta++;
        continue;
      }
      if (daEquipe) {
        const falaDaEquipe = daEquipe.get(contactId);
        if (falaDaEquipe === undefined) {
          summary.skipped_sem_fala_da_equipe++;
          continue;
        }
        const falaEm = Date.parse(falaDaEquipe);
        // O limiar também mede da fala da equipe: a guarda do silêncio desde a
        // nossa resposta falha aberta, e sem isto quem a equipe respondeu há
        // 10 minutos entraria.
        if (falaEm > Date.parse(cutoffIso)) {
          summary.skipped_silencio_desde_a_nossa_resposta++;
          continue;
        }
        // A segunda trava medida da fala da equipe, que só é resposta até o prazo.
        if (!(falaEm >= teto && falaEm - (entradaDe.get(contactId) ?? NaN) <= PRAZO_DA_RESPOSTA_DA_EQUIPE_MS)) {
          summary.skipped_silencio_antigo++;
          continue;
        }
      }
      const { inserted } = await db.insertEnrollment({
        organization_id: pointer.organization_id,
        pointer_id: pointer.id,
        version_id: pointer.active_version_id,
        contact_id: contactId,
        current_node_id: triggerNodeId,
        next_eval_at: nextEvalAt,
        agent_id: agentId,
      });
      if (inserted) summary.enrolled++;
      else summary.skipped_existing++;
    }
  }

  return summary;
}

type ContactEmbed =
  | {
      tags: string[] | null;
      is_blocked: boolean | null;
      is_anonymized: boolean | null;
      ai_authorized_at: string | null;
      phone_number: string | null;
      /** Oculto do Inbox (migration 0372): o gate recusa, e ele não é inscrito. */
      inbox_hidden_at?: string | null;
    }
  | null;

/**
 * A inscrição deste ponteiro foi encerrada por atendimento humano (`outcome`
 * `handoff`, ver `bloqueios-obrigatorios.ts`) DEPOIS da última mensagem do
 * contato? Então o silêncio é o mesmo, e reinscrever recomeçaria o laço
 * inscreve → planeja → encerra a cada tick. Só uma mensagem nova do contato
 * abre a próxima. É o recorte mínimo da deduplicação por episódio do item
 * silêncio (migration 0324), que o cobre por inteiro.
 */
export async function encerradaPorHumanoNesteSilencio(
  admin: SupabaseClient,
  input: { organization_id: string; pointer_id: string; contact_id: string },
): Promise<boolean> {
  const { data: encerrada, error } = await admin
    .from("followup_enrollments")
    .select("started_at")
    .eq("organization_id", input.organization_id)
    .eq("pointer_id", input.pointer_id)
    .eq("contact_id", input.contact_id)
    .eq("outcome", "handoff")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!encerrada) return false;
  const { data: ultima, error: ultimaErr } = await admin
    .from("messages")
    .select("sent_at")
    .eq("organization_id", input.organization_id)
    .eq("contact_id", input.contact_id)
    .eq("direction", "inbound")
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultimaErr) throw new Error(ultimaErr.message);
  if (!ultima) return true;
  return Date.parse(encerrada.started_at) >= Date.parse(ultima.sent_at);
}

/** Página dos keysets (conversas, inscrições): abaixo do `max_rows` padrão (1000) do PostgREST. */
const TAMANHO_DA_PAGINA = 500;

/** Lote do `in(contact_id, …)`: a lista vai na URL do PostgREST. */
const LOTE_DE_CONTATOS = 100;

/**
 * Decisões da resposta a automática por (organização, conversa, inbound vencedor).
 * ponytail: memória do processo, teto de 5_000 chaves; some no restart e cada
 * contato calado é recalculado uma vez (uma rajada curta de leituras).
 */
const DECISOES_DA_RESPOSTA_A_AUTOMACAO = new Map<string, boolean>();
/** Idem, para a reação a caso aberto. */
const DECISOES_DA_REACAO_A_CASO_ABERTO = new Map<string, boolean>();

/** Production adapter: `SilenceSweepDb` sobre o client service-role real. */
export function createSupabaseSilenceSweepDb(admin: SupabaseClient): SilenceSweepDb {
  const origins = new Map<string, ServiceBoundary>();
  return {
    async loadActiveSilencePointers() {
      const { data, error } = await admin
        .from("followup_flow_pointers")
        .select(
          "id, organization_id, active_version_id, trigger_config, active_since, versao:followup_flow_versions!followup_flow_pointers_active_version_id_fkey(created_at)",
        )
        .eq("status", "active")
        .not("active_version_id", "is", null);
      if (error) throw new Error(error.message);

      const pointers: SilencePointer[] = [];
      for (const row of (data ?? []) as unknown as Array<{
        id: string;
        organization_id: string;
        active_version_id: string | null;
        trigger_config: unknown;
        active_since: string;
        versao?: { created_at: string } | null;
      }>) {
        if (!row.active_version_id) continue;
        const parsed = triggerConfigSchema.safeParse(row.trigger_config);
        if (!parsed.success || parsed.data.kind !== "silence") continue;
        pointers.push({
          id: row.id,
          organization_id: row.organization_id,
          active_version_id: row.active_version_id,
          threshold_minutes: parsed.data.params.threshold_minutes,
          segments: (parsed.data.params.segments ?? []).map(normalizarTag),
          active_since: row.active_since,
          ...(row.versao?.created_at ? { version_since: row.versao.created_at } : {}),
          ...(parsed.data.params.reentrada_minima_horas !== undefined
            ? { reentrada_minima_horas: parsed.data.params.reentrada_minima_horas }
            : {}),
          ...(parsed.data.params.so_depois_da_equipe ? { so_depois_da_equipe: true } : {}),
        });
      }
      return pointers;
    },

    async loadSilentContacts(orgId, cutoffIso, segments, desdeIso) {
      // last_inbound_at é POR CONVERSA; o enrollment é POR CONTATO — reduz
      // client-side pro MAIS RECENTE `last_inbound_at` entre as conversas do
      // contato (um contato com 2+ channel_sessions não pode ser marcado
      // silencioso por causa da conversa mais antiga se a mais nova respondeu).
      //
      // `.not("status", "in", ...)` exclui conversas CLOSED/ARCHIVED — um humano
      // que encerrou a conversa não deveria ver um follow-up automático chegar
      // depois. Sem isto, o sweep contava `last_inbound_at` de QUALQUER
      // conversa, inclusive uma que um humano já fechou de propósito — medido
      // ao desenhar o primeiro fluxo de silêncio real (tenant YADEA): o gatilho
      // só faz sentido enquanto "o fluxo da conversa ainda está ativo".
      type Row = {
        id: string; service_revision: number; current_demanda_id: string | null; demandas: { revision: number; fechada_em: string | null } | null;
        status: string; messages: Array<ServiceBoundary & { sent_at: string; created_at: string }>;
        contact_id: string;
        last_inbound_at: string;
        contacts: ContactEmbed;
        sessao: { metadata: Record<string, unknown> | null; ai_access_since?: string | null } | null;
      };
      // Keyset por conversations.id: sem ordem nem página, o PostgREST cortava
      // em max_rows (1000) e cada tick via um recorte que o banco escolhia.
      // Uma página bem-sucedida pode ter sido truncada pelo max_rows (que o
      // dono da instalação ajusta no painel) — só página VAZIA prova que a
      // leitura terminou, como em lib/agenda/protecao-followup.ts.
      const rows: Row[] = [];
      let depois: string | undefined;
      for (;;) {
        let consulta = admin
          .from("conversations")
          .select(
            "id, service_revision, current_demanda_id, demandas!conversations_current_demanda_id_fkey(revision,fechada_em), status, messages!messages_conversation_id_fkey(organization_id,contact_id,conversation_id,service_revision,demanda_id,demanda_revision,sent_at,created_at), contact_id, last_inbound_at, contacts:contact_id(tags, is_blocked, is_anonymized, ai_authorized_at, phone_number, inbox_hidden_at), sessao:channel_session_id(metadata, ai_access_since)",
          )
          .eq("organization_id", orgId).eq("demandas.organization_id", orgId)
          .eq("contacts.organization_id", orgId).eq("sessao.organization_id", orgId)
          .eq("messages.organization_id", orgId).eq("messages.direction", "inbound")
          .not("messages.service_revision", "is", null)
          .order("sent_at", { referencedTable: "messages", ascending: false })
          .limit(1, { referencedTable: "messages" })
          .not("last_inbound_at", "is", null)
          .not("status", "in", `(${CONVERSATION_TERMINAL_STATUSES.join(",")})`)
          .order("id", { ascending: true })
          .limit(TAMANHO_DA_PAGINA);
        if (depois) consulta = consulta.gt("id", depois);
        // Piso da vigência no servidor. Seguro: fn_mark_conversation_message
        // grava last_inbound_at = greatest(last_inbound_at, p_at), então ele é
        // >= o sent_at de toda entrada marcada; conversa com last_inbound_at
        // <= vigência só traria entrada que a regra "sem passado" recusa.
        // ponytail: ainda lê uma vez por ponteiro; memoizar por (org, piso)
        // dentro do tick se 2+ ponteiros de silêncio na mesma org pesarem.
        if (desdeIso) consulta = consulta.gt("last_inbound_at", desdeIso);
        const { data, error } = await consulta;
        if (error) throw new Error(error.message);
        const pagina = (data ?? []) as unknown as Row[];
        if (pagina.length === 0) break;
        const ultimo = pagina[pagina.length - 1]!.id;
        if (depois && ultimo <= depois) throw new Error("silence_page_did_not_advance");
        rows.push(...pagina);
        depois = ultimo;
      }

      const cutoff = new Date(cutoffIso).getTime();
      const agora = new Date();
      const ttlMs = ttlDaAutorizacaoMs(process.env);
      // Contato interno não é inscrito (#2353 do original). A lista é da
      // organização: lida UMA vez, e só quando algum contato TEM etiqueta.
      const tagsInternas = rows.some((r) => (r.contacts?.tags?.length ?? 0) > 0)
        ? await lerTagsInternas(admin, orgId)
        : [];
      const latest = new Map<
        string,
        {
          boundary: ServiceBoundary; at: number; sentAt: string; createdAt: string; acessoDesde: string | null;
          tags: string[]; blocked: boolean; anonymized: boolean; permitidoPeloGate: boolean;
        }
      >();
      for (const row of rows) {
        const source = row.messages?.[0];
        const boundary = parseServiceBoundary(source);
        if (!source || !boundary) continue;
        try {
          assertCurrentServiceBoundary(boundary, { organization_id: orgId, contact_id: row.contact_id,
            conversation_id: row.id, service_revision: row.service_revision, demanda_id: row.current_demanda_id,
            demanda_revision: row.demandas?.revision ?? null, status: row.status, demanda_fechada_em: row.demandas?.fechada_em ?? null });
        } catch { continue; }
        const at = new Date(source.sent_at).getTime();
        const prev = latest.get(row.contact_id);
        if (!prev || at > prev.at) {
          const metadata = row.sessao?.metadata ?? {};
          const acesso = decidirElegibilidade(
            montarEstadoDeElegibilidade({
              contatoOculto: contatoEstaOculto(row.contacts),
              aiGate: metadata.ai_gate,
              aiGateMode: metadata.ai_gate_mode,
              aiTestPhoneNumbers: metadata.ai_test_phone_numbers,
              contactPhoneNumber: row.contacts?.phone_number ?? null,
              forceHuman: false,
              contactTags: row.contacts?.tags ?? null,
              tagsInternas,
              assigneeKind: null,
              botSilencedUntil: null,
              aiAuthorizedAt: row.contacts?.ai_authorized_at ?? null,
              agora,
              ttlMs,
            }),
          );
          latest.set(row.contact_id, {
            boundary, at, sentAt: source.sent_at, createdAt: source.created_at,
            acessoDesde: row.sessao?.ai_access_since ?? null,
            tags: row.contacts?.tags ?? [],
            blocked: row.contacts?.is_blocked ?? false,
            anonymized: row.contacts?.is_anonymized ?? false,
            permitidoPeloGate: acesso.permite,
          });
        }
      }

      const silentes: ContatoEmSilencio[] = [];
      for (const [contactId, v] of latest) {
        // Anonimizado (LGPD) sai aqui e não no envio: o envio cancela
        // (`contato_anonimizado`), mas a conversa segue aberta e calada, e o
        // contato voltava a ser inscrito no tick seguinte.
        if (v.blocked || v.anonymized) continue;
        // A mesma regra do atendimento de entrada vale antes de criar o
        // enrollment: no pré-go-live só testadores avançam; no allowlist comum
        // continua valendo a autorização temporária da origem.
        if (!v.permitidoPeloGate) continue;
        if (v.at > cutoff) continue; // conversou depois do corte — não é silêncio
        if (segments.length > 0 && !segments.some((s) => v.tags.includes(s))) continue;
        silentes.push({
          contact_id: contactId, ultima_entrada_em: v.sentAt, ultima_entrada_gravada_em: v.createdAt,
          acesso_da_ia_desde: v.acessoDesde,
        });
        origins.set(`${orgId}:${contactId}`, v.boundary);
      }
      return silentes;
    },

    async loadContatosComInscricaoViva(orgId, contactIds) {
      const vivos = new Set<string>();
      for (let i = 0; i < contactIds.length; i += LOTE_DE_CONTATOS) {
        const { data, error } = await admin
          .from("followup_enrollments")
          .select("contact_id")
          .eq("organization_id", orgId)
          .in("status", [...STATUS_VIVOS])
          .in("contact_id", contactIds.slice(i, i + LOTE_DE_CONTATOS));
        if (error) throw new Error(error.message);
        for (const row of (data ?? []) as Array<{ contact_id: string }>) vivos.add(row.contact_id);
      }
      return vivos;
    },

    async loadContactIdsEmCooldown(orgId, pointerId, contactIds, cutoffIso) {
      const emCooldown = new Set<string>();
      for (let i = 0; i < contactIds.length; i += LOTE_DE_CONTATOS) {
        // updated_at de inscrição TERMINAL: o commit que grava completed_at
        // (ou o cancelamento) regrava updated_at junto.
        const { data, error } = await admin
          .from("followup_enrollments")
          .select("contact_id")
          .eq("organization_id", orgId)
          .eq("pointer_id", pointerId)
          .in("contact_id", contactIds.slice(i, i + LOTE_DE_CONTATOS))
          .not("status", "in", `(${STATUS_VIVOS.join(",")})`)
          .gte("updated_at", cutoffIso);
        if (error) throw new Error(error.message);
        for (const row of (data ?? []) as Array<{ contact_id: string }>) emCooldown.add(row.contact_id);
      }
      return emCooldown;
    },

    async loadUltimaInscricaoNoPonteiro(orgId, pointerId, contactIds, desdeIso) {
      const ultima = new Map<string, string>();
      for (let i = 0; i < contactIds.length; i += LOTE_DE_CONTATOS) {
        let depois: string | undefined;
        // Keyset por id; só página VAZIA prova o fim (max_rows ajustável).
        for (;;) {
          let consulta = admin
            .from("followup_enrollments")
            .select("id, contact_id, started_at")
            .eq("organization_id", orgId)
            .eq("pointer_id", pointerId)
            .in("contact_id", contactIds.slice(i, i + LOTE_DE_CONTATOS))
            .gte("started_at", desdeIso)
            .order("id", { ascending: true })
            .limit(TAMANHO_DA_PAGINA);
          if (depois) consulta = consulta.gt("id", depois);
          const { data, error } = await consulta;
          if (error) throw new Error(error.message);
          const pagina = (data ?? []) as Array<{ id: string; contact_id: string; started_at: string }>;
          if (pagina.length === 0) break;
          const ultimo = pagina[pagina.length - 1]!.id;
          if (depois && ultimo <= depois) throw new Error("silence_episode_page_did_not_advance");
          for (const row of pagina) {
            const atual = ultima.get(row.contact_id);
            if (atual === undefined || Date.parse(row.started_at) > Date.parse(atual)) {
              ultima.set(row.contact_id, row.started_at);
            }
          }
          depois = ultimo;
        }
      }
      return ultima;
    },

    async loadContatosComInscricaoRecenteQueEnviou(orgId, pointerId, contactIds, desdeIso) {
      // Índices: idx_followup_enrollments_pointer_contact_cooldown
      // (organization_id, pointer_id, contact_id, …) para as inscrições — o
      // started_at filtra sobre poucas linhas por contato — e
      // idx_followup_events_enrollment_tempo (enrollment_id, created_at) para o
      // !inner do evento.
      const recentes = new Set<string>();
      for (let i = 0; i < contactIds.length; i += LOTE_DE_CONTATOS) {
        let depois: string | undefined;
        // Keyset por id; só página VAZIA prova o fim (max_rows ajustável).
        for (;;) {
          let consulta = admin
            .from("followup_enrollments")
            .select("id, contact_id, followup_enrollment_events!inner(id)")
            .eq("organization_id", orgId)
            .eq("pointer_id", pointerId)
            .in("contact_id", contactIds.slice(i, i + LOTE_DE_CONTATOS))
            .gte("started_at", desdeIso)
            .eq("followup_enrollment_events.event_type", "action_sent")
            .limit(1, { referencedTable: "followup_enrollment_events" })
            .order("id", { ascending: true })
            .limit(TAMANHO_DA_PAGINA);
          if (depois) consulta = consulta.gt("id", depois);
          const { data, error } = await consulta;
          if (error) throw new Error(error.message);
          const pagina = (data ?? []) as Array<{ id: string; contact_id: string }>;
          if (pagina.length === 0) break;
          const ultimo = pagina[pagina.length - 1]!.id;
          if (depois && ultimo <= depois) throw new Error("silence_reentry_page_did_not_advance");
          for (const row of pagina) recentes.add(row.contact_id);
          depois = ultimo;
        }
      }
      return recentes;
    },

    loadContatosComRetornoVivo(orgId, folgaMs) {
      return contatosQueORetornoSegura(admin, orgId, folgaMs);
    },

    loadContatosComNegocioEmPerda(orgId, contatos) {
      return contatosComNegocioEmPerda(admin, orgId, contatos.map((c) => c.contact_id));
    },

    loadContatosQueSoResponderamAAutomacao(orgId, contatos) {
      // A conversa do inbound vencedor (`origins`) e o instante dele
      // (`ultima_entrada_em`) nasceram na MESMA iteração de `loadSilentContacts`.
      const candidatos: CandidatoDoSilencio[] = [];
      for (const c of contatos) {
        const boundary = origins.get(`${orgId}:${c.contact_id}`);
        if (!boundary) continue;
        candidatos.push({ contactId: c.contact_id, conversationId: boundary.conversation_id, inboundAt: c.ultima_entrada_em });
      }
      return contatosQueSoResponderamAAutomacao(admin, orgId, candidatos, DECISOES_DA_RESPOSTA_A_AUTOMACAO);
    },

    loadContatosQueSoReagiramACasoAberto(orgId, contatos) {
      const candidatos: CandidatoDoSilencio[] = [];
      for (const c of contatos) {
        const boundary = origins.get(`${orgId}:${c.contact_id}`);
        if (!boundary) continue;
        candidatos.push({ contactId: c.contact_id, conversationId: boundary.conversation_id, inboundAt: c.ultima_entrada_em });
      }
      return contatosQueSoReagiramACasoAberto(admin, orgId, candidatos, DECISOES_DA_REACAO_A_CASO_ABERTO);
    },

    loadContatosSemSilencioDesdeANossaResposta(orgId, contatos, cutoffIso) {
      const candidatos: CandidatoDoSilencio[] = [];
      for (const c of contatos) {
        const boundary = origins.get(`${orgId}:${c.contact_id}`);
        if (!boundary) continue;
        candidatos.push({ contactId: c.contact_id, conversationId: boundary.conversation_id, inboundAt: c.ultima_entrada_em });
      }
      return contatosSemSilencioDesdeANossaResposta(admin, orgId, candidatos, cutoffIso);
    },

    loadContatosComUltimaFalaDaEquipe(orgId, contatos) {
      const candidatos: CandidatoDoSilencio[] = [];
      for (const c of contatos) {
        const boundary = origins.get(`${orgId}:${c.contact_id}`);
        if (!boundary) continue;
        candidatos.push({ contactId: c.contact_id, conversationId: boundary.conversation_id, inboundAt: c.ultima_entrada_em });
      }
      return contatosCujaUltimaFalaFoiDaEquipe(admin, orgId, candidatos);
    },

    async loadTriggerNodeId(orgId, versionId) {
      const { data, error } = await admin
        .from("followup_flow_versions")
        .select("graph")
        .eq("organization_id", orgId)
        .eq("id", versionId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const graph = flowGraphSchema.parse(data.graph);
      return graph.nodes.find((n) => n.type === "trigger")?.id ?? null;
    },

    async insertEnrollment(input) {
      // 23505 aqui agora é o índice ORG-WIDE (organization_id, contact_id) —
      // um contato já vivo em QUALQUER fluxo da org barra este insert (Task
      // 8.6: 1 follow-up vivo por lead). Vira skip silencioso, nunca erro.
      const boundary = origins.get(`${input.organization_id}:${input.contact_id}`);
      if (!boundary) return { inserted: false };
      if (await encerradaPorHumanoNesteSilencio(admin, input)) return { inserted: false };
      try { await assertServiceBoundarySupabase(admin, boundary); } catch (error) {
        if (error instanceof StaleServiceBoundaryError) return { inserted: false }; throw error;
      }
      const protection=(await protecaoAgendaSupabase(admin,input.organization_id,[input.contact_id])).get(input.contact_id);
      if(protection?.motivo==="leitura_indisponivel") throw new Error("agenda_read_failed");
      if(protection?.adiar) return {inserted:false};
      const { error } = await admin.from("followup_enrollments").insert({ ...input, conversation_id: boundary.conversation_id, service_boundary: boundary });
      if (error) {
        if (error.code === "23505") return { inserted: false };
        throw new Error(error.message);
      }
      return { inserted: true };
    },
  };
}
