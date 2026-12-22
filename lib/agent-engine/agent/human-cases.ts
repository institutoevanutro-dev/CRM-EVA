import { currentExecutionBoundary, guardServiceEffect } from "@/lib/atendimento/fronteira-server";
import { TIPOS_DE_CASO, type TipoDeCaso } from "@/lib/ai/case-copy";
/**
 * Casos humanos (spec 15) — o loop assíncrono IA↔humano quando o agente esbarra
 * num bloqueio que só um humano resolve (aprovar desconto, confirmar política,
 * decidir algo fora do playbook). Duas tools nativas do engine:
 *   - open_human_case: o agente abre um caso (status='awaiting_human') com o
 *     bloqueio explicado — vira item na inbox humana (wiring da Wave 3+).
 *   - provide_case_update: quando o caso está 'awaiting_lead' (humano pediu algo
 *     ao lead) e o lead responde, o agente repassa a info e o caso volta a
 *     'awaiting_human'.
 * As transições disparadas pela RESPOSTA do humano (resolver/pedir info ao
 * lead/escalar) são chamadas pela rota API da Wave 5 — aqui só a mecânica de
 * estado, sempre idempotente.
 *
 * Disciplina (mesma dos irmãos schedule-followup/human-handoff): ids SEMPRE do
 * closure/args confiáveis, nunca do payload do modelo; toda transição é UPDATE
 * condicional (WHERE status = <precondição>) que nunca pisa em estado terminal;
 * UPDATE + INSERT do(s) evento(s) na MESMA transação — aqui via um único
 * statement (WITH ... INSERT ... SELECT FROM <cte>), que é atômico por natureza
 * e dispensa BEGIN/COMMIT explícito, então funciona tanto com pg.Pool quanto
 * com pg.PoolClient (Queryable).
 *
 * `agent_cases.lead_id` é FK para `crm_leads` (o lead do pipeline do CRM) — uma
 * entidade DIFERENTE do `contact_id`/`leadId` usado no resto do agent-engine (ver
 * draft-reply.ts). O espelho de estágio (mirrorLeadStageToCrm) já resolve o
 * negócio do contato para MOVER o card, mas nada aqui lê esse id, então
 * `agent_cases.lead_id` fica NULL sempre — o caso ancora em `conversation_id`
 * (CaseIds não carrega o contact_id: nada aqui o lê).
 */
import { z } from 'zod';
import type pg from 'pg';

import type { Queryable } from '../queue/queue';

export interface CaseIds {
  tenantId: string;
  conversationId: string;
  agentId?: string | null;
}

/**
 * O vocabulário de `agent_case_events.kind`, do lado do TypeScript.
 *
 * Existe para ser comparado com o CHECK do banco em
 * `tests/invariants/vocabulario-banco-x-typescript.test.ts` — é a única classe de
 * divergência que o compilador não enxerga, e o sintoma seria um `23514` num
 * INSERT de caminho pouco exercitado (o registro do agente no chamado é
 * exatamente um desses).
 */
export type CaseEventKind =
  | 'opened'
  | 'human_replied'
  | 'lead_asked'
  | 'lead_provided'
  | 'lead_unresponsive'
  | 'resolved'
  | 'escalated'
  | 'cancelled'
  | 'agent_noted';

/**
 * A tupla que o `z.enum` exige, derivada de `TIPOS_DE_CASO` — a fonte única do
 * vocabulário. Escrever a lista de novo aqui criaria a segunda cópia, e é assim
 * que o seletor da tela e o que a IA pode escolher divergem.
 */
const TIPOS_DE_CASO_KEYS = Object.keys(TIPOS_DE_CASO) as [TipoDeCaso, ...TipoDeCaso[]];

/** Whitelist EXATA do payload de open_human_case — mesmo padrão .strict() da F2-10/F3-02. */
export const openHumanCaseInputSchema = z.strictObject({
  title: z.string().min(1).max(200),
  summary: z.string().min(1).max(4_000),
  blocker: z.string().min(1).max(1_000),
  /**
   * Do que o caso trata. OPCIONAL e com default: um modelo antigo, um clone com
   * prompt diferente ou o fail-safe do `case_promise` continuam abrindo caso sem
   * ele, e o caso cai em `outro` em vez de ser recusado (o fail-safe de afirmação
   * clínica é a exceção: nasce `clinico`). Classificação é conveniência
   * de triagem — nunca pode ser motivo para o pedido do cliente não chegar.
   */
  kind: z.enum(TIPOS_DE_CASO_KEYS).optional(),
});
export type OpenHumanCaseInput = z.infer<typeof openHumanCaseInputSchema>;

/** Whitelist EXATA do payload de provide_case_update. */
export const provideCaseUpdateInputSchema = z.strictObject({
  case_id: z.string().uuid(),
  info: z.string().min(1).max(4_000),
});
export type ProvideCaseUpdateInput = z.infer<typeof provideCaseUpdateInputSchema>;

const OPEN_STATUSES = ['awaiting_human', 'awaiting_lead'] as const;

/**
 * True se há um caso 'awaiting_human'|'awaiting_lead' aberto para a conversa.
 * Checa UMA conversa (conversation_id), não o contato inteiro — um contato pode
 * ter >1 conversa por channel_session; o caso pertence a uma conversa.
 */
export async function hasOpenCaseForContact(
  db: Queryable,
  tenantId: string,
  conversationId: string,
): Promise<boolean> {
  const { rows } = await db.query<{ open: boolean }>(
    `select exists (
       select 1 from agent_cases
        where organization_id = $1 and conversation_id = $2
          and status = any($3::text[])
     ) as open`,
    [tenantId, conversationId, OPEN_STATUSES],
  );
  return rows[0]?.open === true;
}

export interface CaseAwaitingLead {
  id: string;
  /** O que o HUMANO pediu ao lead (body do evento need_lead_info mais recente) —
   * NÃO `agent_cases.blocker` (motivo original da IA travar; `markAwaitingLead`
   * nunca o atualiza — usá-lo aqui daria ao modelo a pergunta ERRADA). */
  ask: string;
}

/**
 * Os casos 'awaiting_lead' da conversa (humano pediu algo ao lead), do mais
 * antigo ao mais novo. Usado no turno normal (inbound_turn) para dar ao modelo o
 * `case_id` real que `provide_case_update` exige; sem isso o modelo nunca tem como
 * chamar a tool quando o lead simplesmente responde a mensagem (o caminho comum;
 * case_reply_turn só cobre a ação do HUMANO, não a resposta do lead).
 *
 * LISTA, não um: `openCase` deduplica por assunto (`kind`), então uma conversa
 * pode ter mais de um caso aberto, e dois deles podem estar esperando o cliente.
 * Com `limit 1` o segundo pedido da equipe nunca chegaria ao modelo.
 */
export async function getCasesAwaitingLead(
  db: Queryable,
  tenantId: string,
  conversationId: string,
): Promise<CaseAwaitingLead[]> {
  const { rows } = await db.query<CaseAwaitingLead>(
    `select c.id, e.body as ask
       from agent_cases c
       join lateral (
         select body from agent_case_events
          where case_id = c.id and kind = 'human_replied' and human_action = 'need_lead_info'
          order by created_at desc
          limit 1
       ) e on true
      where c.organization_id = $1 and c.conversation_id = $2 and c.status = 'awaiting_lead'
      order by c.opened_at, c.id`,
    [tenantId, conversationId],
  );
  return rows;
}

export type OpenCaseResult =
  /**
   * `merged`: já havia um caso do MESMO assunto (`kind`) aguardando a equipe, e a
   * pendência entrou nele como registro do agente em vez de abrir outro. Para quem
   * chama é sucesso: a equipe recebeu a informação no caso que já está tratando.
   */
  | { ok: true; caseId: string; merged?: true }
  | { ok: false; error: { code: string; message: string } };

/**
 * A FRASE AO CLIENTE quando o pedido novo entra num caso que JÁ estava aberto
 * (#3097 do original).
 *
 * Ela existe porque a alternativa era a IA improvisar, e o que ela improvisava
 * era "a equipe foi acionada", que é FALSO neste caminho: a nota (`agent_noted`)
 * entra na linha do tempo do caso antigo e não avisa ninguém. Quando a equipe já
 * resolveu o assunto direto na conversa sem fechar o caso, ninguém volta a olhar
 * para ele, e o cliente ficava esperando quem nunca foi chamado. A frase diz só o
 * que é verdade: o pedido foi anotado. Sem prazo, sem "alguém vai responder".
 */
export const FRASE_AO_CLIENTE_EM_PEDIDO_SOBRE_CASO_ABERTO =
  'anotei seu pedido aqui na nossa conversa; por enquanto não consigo te dar um prazo.';

/**
 * O que o modelo lê no resultado de `open_human_case` quando a pendência entrou
 * num caso do mesmo assunto que já aguardava a equipe (`merged`).
 *
 * No original a guarda RECUSAVA o pedido novo e a recusa virou instrução (#3097).
 * Aqui o pedido não é recusado: entra no caso aberto como nota. O efeito é o mesmo
 * (ninguém é avisado AGORA), então a instrução é a mesma. Antes, este caminho
 * levava junto a frase de disponibilidade (`expectativaDeAtendimento`), que com
 * alguém online autoriza "alguém continua o atendimento em seguida": a promessa
 * que o relato flagrou.
 */
export function instrucaoDePedidoNoCasoAberto(): string {
  return (
    'já havia um caso deste assunto aguardando a equipe, e a pendência foi anotada nele (nenhum caso novo). ' +
    'A equipe NÃO foi avisada deste pedido novo: nada saiu para ninguém agora. NÃO diga ao cliente que a ' +
    'equipe foi acionada, avisada ou que o pedido foi encaminhado, e não prometa prazo nem que alguém vai ' +
    'responder por causa dele. Responda ao cliente apenas neste espírito: ' +
    `"${FRASE_AO_CLIENTE_EM_PEDIDO_SOBRE_CASO_ABERTO}" e continue a conversa normalmente.`
  );
}

/**
 * Abre o caso: INSERT agent_cases(status='awaiting_human') + INSERT
 * agent_case_events(kind='opened') em UM statement atômico.
 *
 * DUPLICADO = caso aberto da MESMA conversa e do MESMO `kind`. Até 14/10/2026 a
 * guarda era "qualquer caso aberto na conversa", e o comprovante de Pix de uma
 * paciente não virou caso porque havia um de ontem, de outro assunto: a pendência
 * nova não chegou a ninguém (medido em produção). O `kind` é o assunto que o próprio
 * agente declara, então um retry do turno ou o agente insistindo no que já está
 * aberto cai no mesmo `kind` e não duplica, e uma pendência de outro assunto abre
 * o seu caso.
 *
 * Mesmo `kind` não quer dizer mesma pendência (comprovante e exceção de pagamento
 * são os dois `financeiro`), por isso o duplicado NÃO é descartado:
 *   - caso do mesmo `kind` em `awaiting_human`: a pendência entra nele como
 *     `agent_noted` (título, resumo e bloqueio), e a equipe a lê na linha do tempo
 *     do caso que já está tratando;
 *   - caso do mesmo `kind` em `awaiting_lead`: recusa (`case_already_open`) com o
 *     `case_id` e o caminho certo, `provide_case_update`, que devolve o caso à
 *     equipe com a informação. Uma nota ali ficaria num caso cuja bola está com o
 *     cliente, e ninguém da equipe a leria.
 *
 * EXCEÇÃO, `kind` = `outro`: é o "não se encaixa", e os fail-safes dos gates
 * abrem sem `kind` (cai em `outro`), exceto o de afirmação clínica, que nasce
 * `clinico`. Deduplicar por `outro` esconderia, por exemplo, um comprovante
 * classificado como `outro` dentro de um caso sem relação. Ali só conta como
 * duplicado um caso aberto `outro` com o MESMO título (o retry da mesma pendência).
 *
 * Checagem e escrita são o mesmo statement (CTEs), e jobs do mesmo contato são
 * serializados pelo job_queue (uniq_job_queue_one_running_per_contact). Isso não
 * cobre as ferramentas de um mesmo passo do modelo, que rodam juntas (dois
 * `open_human_case`, ou um deles e o fail-safe do envio): cada uma leria "nenhum
 * caso" no seu snapshot. Por isso a trava por conversa (advisory xact lock),
 * pedida num comando ANTES do statement: a foto do INSERT é tirada com a trava
 * na mão (porte do upstream #6247). Não é índice único porque duas conversas do
 * mesmo contato, cada uma com seu caso, viram uma só na correção do nono dígito
 * (migration 0198, reaplicada pelo update.sh).
 */
export async function openCase(
  db: pg.Pool,
  ids: CaseIds,
  input: {
    title: string;
    summary: string;
    blocker: string;
    contextSnapshot?: Record<string, unknown>;
    source?: 'agent' | 'guardrail_autofallback';
    kind?: string;
  },
): Promise<OpenCaseResult> {
  await guardServiceEffect();
  const source = input.source ?? 'agent';
  const actorKind = source === 'agent' ? 'agent' : 'system';
  // O default mora aqui e no banco: se um caminho novo esquecer de passar, a
  // linha nasce classificada como 'outro' em vez de nula.
  const kind = input.kind ?? 'outro';

  type Linha = {
    opened_id: string | null;
    existing_id: string | null;
    existing_status: string | null;
    noted: boolean;
  };
  const client = await db.connect();
  let erroNaTransacao: Error | undefined;
  let rows: Linha[];
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
      `agent_case:${ids.tenantId}:${ids.conversationId}`,
    ]);
    const res = await client.query<Linha>(
      `with existente as (
         select id, status from agent_cases
          where organization_id = $1 and conversation_id = $2
            and status = any($9::text[]) and kind = $11
            -- 'outro' é "não se encaixa": duas pendências 'outro' quase nunca são a
            -- mesma, então ali só o MESMO título (retry) conta como duplicado.
            and ($11 <> 'outro' or title = $4)
          order by opened_at desc
          limit 1
       ),
       new_case as (
         insert into agent_cases
           (organization_id, conversation_id, agent_id, title, summary, blocker, context_snapshot, source, kind)
         select $1, $2, $3, $4, $5, $6, $7::jsonb, $8, $11
          where not exists (select 1 from existente)
         returning id
       ),
       aberto as (
         insert into agent_case_events (organization_id, case_id, kind, actor_kind)
         select $1, id, 'opened', $10 from new_case
         returning case_id
       ),
       nota as (
         insert into agent_case_events (organization_id, case_id, kind, actor_kind, body)
         select $1, id, 'agent_noted', $10, $12 from existente where status = 'awaiting_human'
         returning case_id
       )
       select (select case_id from aberto) as opened_id,
              (select id from existente) as existing_id,
              (select status from existente) as existing_status,
              exists (select 1 from nota) as noted`,
      [
        ids.tenantId,
        ids.conversationId,
        ids.agentId ?? null,
        input.title,
        input.summary,
        input.blocker,
        JSON.stringify({ ...(input.contextSnapshot ?? {}), ...(currentExecutionBoundary() ? { service_boundary: currentExecutionBoundary() } : {}) }),
        source,
        OPEN_STATUSES,
        actorKind,
        kind,
        buildCaseSummary(input),
      ],
    );

    await client.query('commit');
    rows = res.rows;
  } catch (err) {
    erroNaTransacao = err instanceof Error ? err : new Error(String(err));
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    // Cliente que falhou no meio da transação é destruído, não devolvido ao pool.
    client.release(erroNaTransacao);
  }

  const row = rows[0];
  if (row?.opened_id) return { ok: true, caseId: row.opened_id };
  if (row?.noted && row.existing_id) return { ok: true, caseId: row.existing_id, merged: true };
  return {
    ok: false,
    error: {
      code: 'case_already_open',
      message:
        row?.existing_status === 'awaiting_lead'
          ? `já existe um caso deste assunto (case_id: ${row.existing_id}) esperando uma informação do cliente; ` +
            'nenhum caso novo foi aberto. Se a mensagem do cliente traz essa informação, chame provide_case_update ' +
            'com este case_id. Não prometa ao cliente que você ou a equipe vai verificar sem isso. Se a pendência não pode ' +
            'ficar sem dono, chame request_human_handoff (se disponível) ANTES de escrever ao cliente: o sistema ' +
            'avisa o cliente sozinho.'
          : 'o caso não foi aberto. Não prometa ao cliente que você ou a equipe vai verificar. Se a pendência não pode ' +
            'ficar sem dono, chame request_human_handoff (se disponível) ANTES de escrever ao cliente: o sistema ' +
            'avisa o cliente sozinho.',
    },
  };
}

export type ProvideCaseUpdateResult = { ok: true } | { ok: false; error: { code: string; message: string } };

/**
 * awaiting_lead -> awaiting_human (o lead respondeu o que o humano pediu) +
 * evento 'lead_provided' (actor_kind='lead' — a info veio do lead, não do
 * agente nem do humano). De qualquer outro estado é no-op: {ok:false,
 * error.code:'invalid_case_state'}.
 *
 * O caso tem de ser DA CONVERSA do turno (`ids.conversationId`): o `case_id`
 * vem do modelo, e caso de outra conversa (outro paciente) cai na mesma
 * resposta de estado errado — sem alterar nada e sem distinguir os dois.
 */
export async function provideCaseUpdate(
  db: pg.Pool,
  ids: CaseIds,
  input: { caseId: string; info: string },
): Promise<ProvideCaseUpdateResult> {
  const { rows } = await db.query<{ case_id: string }>(
    `with updated as (
       update agent_cases
          set status = 'awaiting_human', updated_at = now()
        where organization_id = $1 and id = $2 and status = 'awaiting_lead'
          and conversation_id = $4
        returning id
     )
     insert into agent_case_events (organization_id, case_id, kind, actor_kind, body)
     select $1, id, 'lead_provided', 'lead', $3
       from updated
     returning case_id`,
    [ids.tenantId, input.caseId, input.info, ids.conversationId],
  );

  if (rows.length === 0) {
    return {
      ok: false,
      error: {
        code: 'invalid_case_state',
        message: 'o caso não está aguardando informação do lead (awaiting_lead); nada foi alterado.',
      },
    };
  }
  return { ok: true };
}

/**
 * As transições abaixo guardam o estado de entrada no próprio `where`, então o
 * statement insere os 2 eventos APENAS quando o update casou. `rowCount` é o
 * número de eventos inseridos: 0 = a corrida foi perdida (outro atendente já
 * respondeu) e nada mudou. Quem chama precisa saber disso para não reportar
 * sucesso de um no-op — daí o boolean em vez de void.
 */
function transitioned(rowCount: number | null): boolean {
  return (rowCount ?? 0) > 0;
}

/**
 * awaiting_human -> resolved (closed_at=now). Dois eventos no mesmo statement:
 * 'human_replied' (human_action='resolved', o registro da AÇÃO do humano) e
 * 'resolved' (o registro da transição do CASO). De qualquer outro estado é
 * no-op — nunca pisa em caso já resolvido/escalado/cancelado.
 */
export async function resolveCaseFromHuman(
  db: Queryable,
  tenantId: string,
  caseId: string,
  actorUserId: string,
  note: string,
): Promise<boolean> {
  const { rowCount } = await db.query(
    `with updated as (
       update agent_cases
          set status = 'resolved', closed_at = now(), updated_at = now()
        where organization_id = $1 and id = $2 and status = 'awaiting_human'
        returning id
     )
     insert into agent_case_events (organization_id, case_id, kind, actor_kind, actor_user_id, human_action, body)
     select $1::uuid, id, 'human_replied', 'human', $3::uuid, 'resolved', $4::text from updated
     union all
     select $1::uuid, id, 'resolved', 'human', $3::uuid, null::text, null::text from updated`,
    [tenantId, caseId, actorUserId, note],
  );
  return transitioned(rowCount);
}

/**
 * awaiting_human -> awaiting_lead (o humano precisa de mais info do lead).
 * Eventos: 'human_replied' (human_action='need_lead_info') + 'lead_asked'.
 */
export async function markAwaitingLead(
  db: Queryable,
  tenantId: string,
  caseId: string,
  actorUserId: string,
  ask: string,
): Promise<boolean> {
  const { rowCount } = await db.query(
    `with updated as (
       update agent_cases
          set status = 'awaiting_lead', updated_at = now()
        where organization_id = $1 and id = $2 and status = 'awaiting_human'
        returning id
     )
     insert into agent_case_events (organization_id, case_id, kind, actor_kind, actor_user_id, human_action, body)
     select $1::uuid, id, 'human_replied', 'human', $3::uuid, 'need_lead_info', $4::text from updated
     union all
     select $1::uuid, id, 'lead_asked', 'human', $3::uuid, null::text, null::text from updated`,
    [tenantId, caseId, actorUserId, ask],
  );
  return transitioned(rowCount);
}

/**
 * awaiting_human -> escalated (closed_at=now). Eventos: 'human_replied'
 * (human_action='escalate') + 'escalated'. O handoff humano em si (force_human
 * etc.) é acionado pela ROTA (Wave 5), não aqui — este só fecha o caso.
 */
export async function escalateCase(
  db: Queryable,
  tenantId: string,
  caseId: string,
  actorUserId: string,
  reason: string,
): Promise<boolean> {
  const { rowCount } = await db.query(
    `with updated as (
       update agent_cases
          set status = 'escalated', closed_at = now(), updated_at = now()
        where organization_id = $1 and id = $2 and status = 'awaiting_human'
        returning id
     )
     insert into agent_case_events (organization_id, case_id, kind, actor_kind, actor_user_id, human_action, body)
     select $1::uuid, id, 'human_replied', 'human', $3::uuid, 'escalate', $4::text from updated
     union all
     select $1::uuid, id, 'escalated', 'human', $3::uuid, null::text, null::text from updated`,
    [tenantId, caseId, actorUserId, reason],
  );
  return transitioned(rowCount);
}

/**
 * O AGENTE registrando o que aconteceu num chamado ABERTO.
 *
 * Ator `agent` e kind `agent_noted` (0100) porque a alternativa seria reusar
 * 'lead_provided'/'human_replied' — e aí a linha do tempo do chamado diria que
 * quem falou foi o lead ou a pessoa. Timeline que mente sobre o autor é pior que
 * timeline curta: ela é OBEDECIDA.
 *
 * A guarda de estado mora no `where exists` do próprio INSERT (mesma disciplina
 * do `openCase`): registrar em chamado já fechado seria escrever história depois
 * do fato, e checar antes num statement separado abriria corrida entre a
 * checagem e a escrita.
 *
 * @returns false quando o chamado não existe, é de outra organização ou já fechou.
 */
export async function registrarNotaDoAgente(
  db: Queryable,
  tenantId: string,
  caseId: string,
  body: string,
): Promise<boolean> {
  const { rowCount } = await db.query(
    `insert into agent_case_events (organization_id, case_id, kind, actor_kind, body)
     select $1::uuid, c.id, 'agent_noted', 'agent', $3::text
       from agent_cases c
      where c.organization_id = $1 and c.id = $2 and c.status = any($4::text[])`,
    [tenantId, caseId, body, OPEN_STATUSES],
  );
  return transitioned(rowCount);
}

/**
 * O retorno da equipe NÃO chegou ao cliente — e quem abre o caso precisa ver.
 *
 * O `case_reply_turn` termina sem enviar quando o caso já não está onde a
 * resposta o deixou, ou quando o atendimento mudou. O aviso na Central
 * (`avisarRespostaDeCasoObsoleto`) cobre só o segundo; aqui o motivo vira LINHA
 * NA TIMELINE do caso (`agent_noted`, ator `system`), que é onde o atendente lê
 * o que aconteceu com a resposta dele.
 *
 * Não reusa `registrarNotaDoAgente`: aquele exige caso ABERTO, e o desfecho mais
 * comum deste caminho é o caso `resolved` cuja resposta não pôde sair.
 * Portado do projeto original (DeskcommCRM PR #5399, de @webtecnica).
 */
const STATUS_COM_RETORNO_PENDENTE = ['awaiting_human', 'awaiting_lead', 'resolved'] as const;

export async function registrarRetornoNaoEnviado(
  db: Queryable,
  tenantId: string,
  caseId: string,
  motivo: string,
): Promise<boolean> {
  const { rowCount } = await db.query(
    `insert into agent_case_events (organization_id, case_id, kind, actor_kind, body)
     select $1::uuid, c.id, 'agent_noted', 'system', $3::text
       from agent_cases c
      where c.organization_id = $1 and c.id = $2 and c.status = any($4::text[])`,
    [tenantId, caseId, `Retorno ao cliente NÃO enviado: ${motivo}`, STATUS_COM_RETORNO_PENDENTE],
  );
  return transitioned(rowCount);
}

/** Como um chamado pode terminar pela mão do agente. */
export type DesfechoDoChamado = 'resolvido' | 'sem_necessidade';

const STATUS_DO_DESFECHO: Record<DesfechoDoChamado, string> = {
  resolvido: 'resolved',
  sem_necessidade: 'cancelled',
};

const EVENTO_DO_DESFECHO: Record<DesfechoDoChamado, CaseEventKind> = {
  resolvido: 'resolved',
  sem_necessidade: 'cancelled',
};

/**
 * awaiting_human|awaiting_lead -> resolved|cancelled, pela mão do AGENTE.
 *
 * Separado de `resolveCaseFromHuman` de propósito: aquela grava
 * `actor_kind='human'` + `human_action='resolved'`, que é a afirmação de que uma
 * PESSOA decidiu. Chamá-la a partir do agente colocaria uma decisão humana
 * inventada no registro do chamado — e é desse registro que sai o resumo entregue
 * ao próximo atendente.
 *
 * Aceita os DOIS estados abertos (diferente das transições do humano, que só
 * saem de `awaiting_human`): o caso comum é o chamado ficar `awaiting_lead`, o
 * lead resolver sozinho, e ninguém ter como fechar aquilo — chamado imortal na
 * fila de outra pessoa.
 */
export async function encerrarChamadoPeloAgente(
  db: Queryable,
  tenantId: string,
  caseId: string,
  input: { desfecho: DesfechoDoChamado; nota: string },
): Promise<boolean> {
  return encerrarChamadoComAutor(db, tenantId, caseId, {
    ...input,
    autor: { kind: 'agent' },
  });
}

/**
 * Quem assina o encerramento. `human` carrega o `auth.users.id`, porque a
 * timeline do chamado tem de dizer QUAL pessoa decidiu — `agent` não tem autor
 * humano (`actor_user_id` fica null, como sempre ficou).
 *
 * ⚠️ O valor do banco é `'human'`, não `'user'`: o CHECK de
 * `agent_case_events.actor_kind` aceita `('agent','human','system','lead')`
 * (supabase/baseline.sql:7887) e `fn_atrito_metrics` conta toque humano por
 * `actor_kind='human'` (migration 0281). Escrever `'user'` daria `23514` num
 * UPDATE que já teria fechado o caso — o pior desfecho possível, porque a
 * transição viaja no mesmo statement da nota.
 */
type AutorDoEncerramento = { kind: 'agent' } | { kind: 'human'; userId: string };

/**
 * O encerramento com AUTOR explícito — a mecânica única dos dois caminhos
 * (`crm_close_human_case` do agente e a porta da pessoa na rota API).
 *
 * Um statement por autor, e não um com o ator parametrizado: o caminho do
 * agente grava DOIS eventos (a nota em `agent_noted`, que a tela rotula "A IA
 * registrou o que aconteceu", e a transição), enquanto o da pessoa grava UM —
 * o `cancelled` com a nota no corpo. `agent_noted` assinado por gente faria a
 * timeline dizer que a IA agiu, e `human_replied` com `human_action` nulo
 * (o CHECK de `human_action` só conhece resolved/need_lead_info/escalate)
 * apareceria na tela como "Você respondeu" — mentira nos dois casos. A nota
 * continua em `agent_case_events`, que é o que o próximo atendente lê.
 */
async function encerrarChamadoComAutor(
  db: Queryable,
  tenantId: string,
  caseId: string,
  input: { desfecho: DesfechoDoChamado; nota: string; autor: AutorDoEncerramento },
): Promise<boolean> {
  if (input.autor.kind === 'agent') {
    const { rowCount } = await db.query(
      `with updated as (
         update agent_cases
            set status = $3, closed_at = now(), updated_at = now()
          where organization_id = $1 and id = $2 and status = any($6::text[])
          returning id
       )
       insert into agent_case_events (organization_id, case_id, kind, actor_kind, body)
       select $1::uuid, id, 'agent_noted', 'agent', $5::text from updated
       union all
       select $1::uuid, id, $4::text, 'agent', null::text from updated`,
      [
        tenantId,
        caseId,
        STATUS_DO_DESFECHO[input.desfecho],
        EVENTO_DO_DESFECHO[input.desfecho],
        input.nota,
        OPEN_STATUSES,
      ],
    );
    return transitioned(rowCount);
  }

  const { rowCount } = await db.query(
    `with updated as (
       update agent_cases
          set status = $3, closed_at = now(), updated_at = now()
        where organization_id = $1 and id = $2 and status = any($6::text[])
        returning id
     )
     insert into agent_case_events (organization_id, case_id, kind, actor_kind, actor_user_id, body)
     select $1::uuid, id, $4::text, 'human', $7::uuid, $5::text from updated`,
    [
      tenantId,
      caseId,
      STATUS_DO_DESFECHO[input.desfecho],
      EVENTO_DO_DESFECHO[input.desfecho],
      input.nota,
      OPEN_STATUSES,
      input.autor.userId,
    ],
  );
  return transitioned(rowCount);
}

/**
 * A PORTA DA PESSOA para o caso que a vida já resolveu (#3810).
 *
 * Até aqui o único caminho humano era `POST .../reply`, e as TRÊS ações dele
 * mandam mensagem ao cliente: `resolved`/`need_lead_info` enfileiram
 * `case_reply_turn` (a IA volta a falar) e `escalate` chama o handoff. Um caso
 * que perdeu o objeto — o cliente comprou em outro lugar, o problema se
 * resolveu sozinho — só podia ser fechado MENTINDO para o cliente, ou ficava
 * imortal na fila de alguém.
 *
 * O desfecho certo já existia para o agente (`crm_close_human_case` com
 * `outcome: 'sem_necessidade'` grava `cancelled` e não enfileira nada). Esta
 * função é o MESMO caminho — a mesma `encerrarChamadoComAutor`, mudando só o
 * ator — mais o que a pessoa espera que aconteça quando fecha um caso: os
 * avisos do sino que apontam para ele deixam de existir.
 *
 * Não enfileira job, não faz handoff e não avisa o cliente de propósito: quem
 * escolhe "encerrar sem avisar" está dizendo que o cliente NÃO precisa de
 * mensagem. Qualquer efeito colateral aqui seria o defeito de volta.
 *
 * @returns false quando o caso não é da organização ou já não está aberto (a
 * corrida com outro atendente é perdida sem efeito nenhum).
 */
export async function encerrarChamadoPelaPessoa(
  db: Queryable,
  tenantId: string,
  caseId: string,
  actorUserId: string,
  nota: string,
): Promise<boolean> {
  const encerrado = await encerrarChamadoComAutor(db, tenantId, caseId, {
    desfecho: 'sem_necessidade',
    nota,
    autor: { kind: 'human', userId: actorUserId },
  });
  if (!encerrado) return false;
  await resolverAvisosDoCaso(db, tenantId, caseId);
  return true;
}

/**
 * Fecha os avisos do sino (`agent_inbox_items`) que apontam para o caso.
 *
 * O fechamento normal passa pelo barramento (`ai.case_closed` →
 * `escalacao.caso-na-central`), que só resolve os itens `kind='other'` — e é
 * assíncrono: entre fechar o caso e o dreno rodar, o sino segue cobrando uma
 * decisão que já foi tomada. Os itens `case_stale` (o lembrete de caso parado
 * da 0397), que também nascem com `ref_kind='agent_case'`, nem passam por
 * aquele consumidor. Aqui a pessoa vê o sino limpo no mesmo
 * commit em que fechou o caso.
 *
 * Casa por `ref_id` (o id do caso), que é o que o issue pede, e não por
 * `ref_kind`: o id é uuid de caso e nenhum outro aviso aponta para ele.
 */
export async function resolverAvisosDoCaso(
  db: Queryable,
  tenantId: string,
  caseId: string,
): Promise<number> {
  const { rowCount } = await db.query(
    `update agent_inbox_items
        set status = 'resolved', resolved_at = now()
      where organization_id = $1 and ref_id = $2 and status in ('open','ack')`,
    [tenantId, caseId],
  );
  return rowCount ?? 0;
}

/** Resumo curto do caso para o inbox de escalação (mesmo espírito de buildHandoffSummary). */
export function buildCaseSummary(caseRow: { title: string; summary: string; blocker: string }): string {
  return `${caseRow.title}\n${caseRow.summary}\nBloqueio: ${caseRow.blocker}`;
}
