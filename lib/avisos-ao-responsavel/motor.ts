/**
 * AVISOS AO RESPONSÁVEL — o motor (spec 2026-12-05).
 *
 * SQL puro sobre `Queryable`, que é o pool de serviço e ignora a RLS. Por isso
 * TODA query filtra `organization_id` à mão, com o id vindo do evento, nunca de
 * um corpo de requisição. O que é de fora (relógio, ritmo do canal, envio,
 * auditoria) chega por `DepsDoAviso`: o invariante dirige cada desfecho, e
 * `handler.ts` monta a versão de produção.
 *
 * A idempotência é do BANCO, não deste arquivo:
 *   - uma tarefa por caso e uma por aviso da Central (`crm_tasks_case_id_unico`,
 *     `crm_tasks_aviso_id_unico`);
 *   - um aviso por origem (`avisos_ao_responsavel_origem_unica`);
 *   - a reserva em `proxima_tentativa_em`, contra dois envios do mesmo aviso
 *     (o dreno e o cron podem chegar juntos): 10 min para montar o envio e,
 *     logo antes dele, 49 h — além da expiração de 48 h, para um `enviado`
 *     que se perca não sair de novo.
 *
 * O texto do WhatsApp é remontado na hora do envio e nunca guardado: o que
 * espera a janela também passa pela anonimização LGPD.
 */
import type { Queryable } from "@/lib/agent-engine/queue/queue";
import { tipoDeCasoLabel } from "@/lib/ai/case-copy";
import { capabilitiesOf, transportaMensagem } from "@/lib/channels/capabilities";
import {
  CHANNEL_SESSION_REF_COLUMNS,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels/session-ref";
import type { ChannelProvider } from "@/lib/channels/types";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { logger } from "@/lib/logger";
import type { Tarefa } from "@/lib/tarefas/tipos";

import {
  ASSUNTO_PADRAO,
  ERRO_CANAL_DESCONECTADO,
  ERRO_CANAL_SEM_SUPORTE,
  ERRO_ENVIO_FALHOU,
  ERRO_ENVIO_INCERTO,
  ERRO_EXPIRADO,
  ERRO_ORIGEM_ENCERRADA,
  PAPEIS_QUE_RECEBEM_AVISO,
  PRAZO_DA_TAREFA_HORAS,
  TEXTO_DO_TESTE,
  TITULO_DO_HANDOFF,
  TITULO_DO_PEDIDO_DA_EQUIPE,
  escolherResponsavel,
  linkDaConversa,
  primeiroNome,
  recebeAviso,
  statusDaTarefaPeloDesfecho,
  textoDoCasoNovo,
  textoDoHandoff,
  textoDoLembrete,
  tituloDaTarefaDoCaso,
  type OrigemDoAviso,
  type SituacaoDoAviso,
} from "./regras";

export interface CanalDoAviso {
  provider: ChannelProvider;
  sessionRef: string;
}

/** `definitivo` = tentar de novo não adianta (ex.: número inválido). */
export type ResultadoDoEnvio = { ok: true } | { ok: false; erro: string; definitivo: boolean };

export type DecisaoDeRitmo =
  { liberado: true; esperaMs: number } | { liberado: false; proximaEm: Date };

export interface PortaDoRitmo {
  decidir(agora: Date): Promise<DecisaoDeRitmo>;
  registrar(quando: Date): Promise<void>;
}

export type TarefaGravada = Pick<
  Tarefa,
  "id" | "title" | "due_date" | "priority" | "lead_id" | "contact_id"
>;

export interface DepsDoAviso {
  db: Queryable;
  agora(): Date;
  /** Origem pública do CRM (`NEXT_PUBLIC_APP_URL`); com ou sem barra no fim. */
  urlDoApp: string;
  esperar(ms: number): Promise<void>;
  /**
   * As portas de ritmo do número da clínica (throttle, jitter, janela). `acao`
   * roda com a trava do número na mão: decidir → enviar → registrar é um passo
   * só, como em `runBeforeSend`, para dois envios não furarem o intervalo.
   */
  ritmo: {
    comTrava<T>(
      org: string,
      canalId: string,
      acao: (porta: PortaDoRitmo) => Promise<T>,
    ): Promise<T>;
  };
  enviar(
    org: string,
    canal: CanalDoAviso,
    digitos: string,
    texto: string,
  ): Promise<ResultadoDoEnvio>;
  /** Auditoria e linha do tempo. Nunca lança (quem implementa engole e registra). */
  registro: {
    tarefaCriada(org: string, tarefa: TarefaGravada): Promise<void>;
    tarefaFechada(org: string, tarefa: TarefaGravada, status: "done" | "cancelled"): Promise<void>;
    avisoEntregue(
      org: string,
      /** `channel_session_id`: o número que ENVIOU, que pode não ser o da conversa. */
      aviso: { id: string; origem: OrigemDoAviso; responsavel_user_id: string | null; channel_session_id: string },
    ): Promise<void>;
  };
}

export const TENTATIVAS_MAXIMAS = 3;
/** Espera do throttle até este tamanho acontece no próprio processo; acima, o aviso é reagendado. */
export const ESPERA_MAXIMA_NO_ENVIO_MS = 5_000;
const UMA_HORA_MS = 3_600_000;
/** Pendente há mais que isto sai da fila (`expirado`): cobre o domingo fechado (sábado 22h → segunda 7h). */
const EXPIRA_EM_HORAS = 48;
/** A reserva curta, contra dois envios do mesmo aviso (o dreno e o cron podem chegar juntos). */
const RESERVA_MS = 10 * 60_000;
/** A forma do CHECK `avisos_ao_responsavel_erro_codigo`. */
const FORMA_DO_CODIGO = /^[a-z0-9_.:-]{1,64}$/;
/** 6+ dígitos seguidos é telefone ou id do provedor, não código. */
const TEM_NUMERO = /\d{6,}/;
/**
 * Membro ativo desta organização com papel de atender (alias `uo`). Gerado de
 * `PAPEIS_QUE_RECEBEM_AVISO` (constantes do código, não entrada): um critério só.
 */
const MEMBRO_QUE_ATENDE = `uo.revoked_at is null and uo.role in (${PAPEIS_QUE_RECEBEM_AVISO.map((p) => `'${p}'`).join(", ")})`;
const PAPEIS = [...PAPEIS_QUE_RECEBEM_AVISO];
/** Teto do "Enviar teste": a tela espera a resposta, não pode pendurar. */
const TETO_DO_TESTE_MS = 15_000;

export type ResultadoDaAbertura =
  "registrado" | "origem_encerrada" | "sem_conversa" | "sem_responsavel" | "aberto_pela_equipe";

const CASO_VIVO: readonly string[] = ["awaiting_human", "awaiting_lead"];
const ITEM_ABERTO: readonly string[] = ["open", "ack"];
const COLUNAS_DA_TAREFA = `id, title, to_json(due_date) #>> '{}' as due_date, priority, lead_id, contact_id`;

interface AvisoReservado {
  id: string;
  origem: OrigemDoAviso;
  origem_id: string;
  responsavel_user_id: string | null;
  conversation_id: string | null;
}

type CanalDaConversa =
  | { tipo: "pronto"; id: string; canal: CanalDoAviso }
  | { tipo: "sem_suporte" }
  | { tipo: "caido"; id: string };

type PassoDoEnvio =
  | { tipo: "adiar"; quando: Date }
  | { tipo: "caido" }
  | { tipo: "tentou"; envio: ResultadoDoEnvio; enviadoEm: Date };

// ---------------------------------------------------------------- abrir

/** `ai.case_opened`: o dono do assunto recebe a tarefa e o WhatsApp. */
export async function processarCasoAberto(
  deps: DepsDoAviso,
  org: string,
  caseId: string,
): Promise<ResultadoDaAbertura> {
  const { rows } = await deps.db.query<{
    kind: string;
    status: string;
    lead_id: string | null;
    conversation_id: string;
    channel_session_id: string;
    contact_id: string;
  }>(
    `select c.kind, c.status, c.lead_id, c.conversation_id, cv.channel_session_id, cv.contact_id
       from agent_cases c
       join conversations cv on cv.organization_id = c.organization_id and cv.id = c.conversation_id
      where c.organization_id = $1 and c.id = $2`,
    [org, caseId],
  );
  const caso = rows[0];
  if (!caso) return "sem_conversa";
  if (!CASO_VIVO.includes(caso.status)) return "origem_encerrada";

  const dono = await escolherDono(deps.db, org, caso.kind, caso.channel_session_id);
  if (!dono) return "sem_responsavel";

  await deps.db.query(
    `update agent_cases set responsavel_user_id = $3
      where organization_id = $1 and id = $2 and responsavel_user_id is null`,
    [org, caseId, dono],
  );
  const { tarefa, nova } = await criarTarefa(deps, org, {
    // Neutro: o título do caso só vai no WhatsApp, ao número do responsável (LGPD).
    titulo: tituloDaTarefaDoCaso(tipoDeCasoLabel(caso.kind)),
    leadId: caso.lead_id,
    contactId: caso.contact_id,
    responsavel: dono,
    caseId,
    avisoId: null,
  });
  if (nova) await deps.registro.tarefaCriada(org, tarefa);
  await registrarAviso(deps, org, {
    origem: "caso",
    origemId: caseId,
    responsavel: dono,
    tarefaId: tarefa.id,
    conversationId: caso.conversation_id,
  });
  return "registrado";
}

/**
 * `central.aviso_criado` de `kind='handoff'` e `ref_kind='contact'` (Decisão do
 * plano 5): o responsável padrão recebe a tarefa e o WhatsApp.
 *
 * O contato sai do PRÓPRIO item, nunca do payload do evento: qualquer `agent`
 * grava aviso na Central pela REST, e o evento não é prova de nada.
 *   - item aberto por uma pessoa (`TITULO_DO_PEDIDO_DA_EQUIPE`): nada — quem
 *     passou já está no atendimento;
 *   - conversa já atribuída a quem atende: é dessa pessoa, não do padrão (o
 *     padrão receberia um link de conversa que talvez nem abra).
 */
export async function processarHandoff(
  deps: DepsDoAviso,
  org: string,
  itemId: string,
): Promise<ResultadoDaAbertura> {
  const { rows: itens } = await deps.db.query<{
    status: string;
    kind: string;
    title: string;
    ref_kind: string | null;
    ref_id: string | null;
  }>(
    "select status, kind, title, ref_kind, ref_id from agent_inbox_items where organization_id = $1 and id = $2",
    [org, itemId],
  );
  const item = itens[0];
  if (!item || item.kind !== "handoff" || item.ref_kind !== "contact" || !item.ref_id || !ITEM_ABERTO.includes(item.status))
    return "origem_encerrada";
  if (item.title === TITULO_DO_PEDIDO_DA_EQUIPE) return "aberto_pela_equipe";
  const contactId = item.ref_id;

  const { rows: conversas } = await deps.db.query<{
    id: string;
    channel_session_id: string;
    atribuida_a: string | null;
  }>(
    `select cv.id, cv.channel_session_id,
            (select uo.user_id from user_organizations uo
              where uo.organization_id = cv.organization_id and uo.user_id = cv.assigned_to_user_id
                and ${MEMBRO_QUE_ATENDE}) as atribuida_a
       from conversations cv
      where cv.organization_id = $1 and cv.contact_id = $2
      order by cv.last_handoff_at desc nulls last, cv.created_at desc
      limit 1`,
    [org, contactId],
  );
  const conversa = conversas[0];
  if (!conversa) return "sem_conversa";

  const dono =
    conversa.atribuida_a ?? (await escolherDono(deps.db, org, ASSUNTO_PADRAO, conversa.channel_session_id));
  if (!dono) return "sem_responsavel";

  const { tarefa, nova } = await criarTarefa(deps, org, {
    titulo: TITULO_DO_HANDOFF,
    leadId: null,
    contactId,
    responsavel: dono,
    caseId: null,
    avisoId: itemId,
  });
  if (nova) await deps.registro.tarefaCriada(org, tarefa);
  await registrarAviso(deps, org, {
    origem: "handoff",
    origemId: itemId,
    responsavel: dono,
    tarefaId: tarefa.id,
    conversationId: conversa.id,
  });
  return "registrado";
}

/**
 * `central.aviso_criado` de `kind='case_stale'`: o lembrete vai para quem tem o
 * caso, sem tarefa nova; aponta para a tarefa do caso, se houver.
 */
export async function processarLembrete(
  deps: DepsDoAviso,
  org: string,
  itemId: string,
  caseId: string,
): Promise<ResultadoDaAbertura> {
  const { rows } = await deps.db.query<{
    item_status: string;
    item_kind: string;
    status: string;
    kind: string;
    responsavel_user_id: string | null;
    conversation_id: string;
    channel_session_id: string;
    tarefa_id: string | null;
  }>(
    `select i.status as item_status, i.kind as item_kind, c.status, c.kind,
            -- quem saiu da equipe não segura o caso: cai na escolha do dono
            (select uo.user_id from user_organizations uo
              where uo.organization_id = c.organization_id and uo.user_id = c.responsavel_user_id
                and ${MEMBRO_QUE_ATENDE}) as responsavel_user_id,
            c.conversation_id, cv.channel_session_id,
            (select t.id from crm_tasks t where t.organization_id = $1 and t.case_id = c.id) as tarefa_id
       from agent_inbox_items i
       join agent_cases c on c.organization_id = i.organization_id and c.id = $3
                         and i.ref_kind = 'agent_case' and i.ref_id = c.id
       join conversations cv on cv.organization_id = c.organization_id and cv.id = c.conversation_id
      where i.organization_id = $1 and i.id = $2`,
    [org, itemId, caseId],
  );
  const l = rows[0];
  if (!l) return "sem_conversa";
  if (
    l.item_kind !== "case_stale" ||
    !ITEM_ABERTO.includes(l.item_status) ||
    l.status !== "awaiting_human"
  ) {
    return "origem_encerrada";
  }
  const dono =
    l.responsavel_user_id ?? (await escolherDono(deps.db, org, l.kind, l.channel_session_id));
  if (!dono) return "sem_responsavel";

  await registrarAviso(deps, org, {
    origem: "lembrete",
    origemId: itemId,
    responsavel: dono,
    tarefaId: l.tarefa_id,
    conversationId: l.conversation_id,
  });
  return "registrado";
}

// ---------------------------------------------------------------- entregar

/**
 * Entrega UM aviso pendente. Reserva a linha por 10 min antes de qualquer
 * efeito (quem não consegue a reserva devolve "ocupado" e não envia) e, logo
 * antes do envio, por 49 h: passa da expiração, então um envio cujo desfecho
 * se perca termina `expirado` em vez de sair de novo.
 */
export async function entregar(
  deps: DepsDoAviso,
  org: string,
  avisoId: string,
): Promise<SituacaoDoAviso | "ocupado"> {
  const agora = deps.agora();
  const { rows } = await deps.db.query<AvisoReservado>(
    `update avisos_ao_responsavel
        set proxima_tentativa_em = $3::timestamptz + interval '10 minutes', updated_at = now()
      where organization_id = $1 and id = $2
        and status = 'pendente' and proxima_tentativa_em <= $3::timestamptz
     returning id, origem, origem_id, responsavel_user_id, conversation_id`,
    [org, avisoId, agora.toISOString()],
  );
  const aviso = rows[0];
  if (!aviso) return "ocupado";

  const texto = await textoDoAviso(deps, org, aviso);
  if (texto === null) return encerrar(deps.db, org, aviso.id, ERRO_ORIGEM_ENCERRADA);

  const digitos = await numeroDoResponsavel(deps.db, org, aviso.responsavel_user_id);
  if (!digitos) {
    await deps.db.query(
      `update avisos_ao_responsavel set status = 'sem_whatsapp', updated_at = now()
        where organization_id = $1 and id = $2`,
      [org, aviso.id],
    );
    return "sem_whatsapp";
  }

  const canal = await canalDaConversa(deps.db, org, aviso.conversation_id);
  if (canal.tipo === "sem_suporte") return encerrar(deps.db, org, aviso.id, ERRO_CANAL_SEM_SUPORTE);

  // A reserva passa da expiração ANTES do envio: um envio bom cujo `enviado` se
  // perca não sai de novo (a expiração o encerra antes). Todo desfecho abaixo
  // remarca. Fica fora da trava porque lá dentro só se fala pela conexão dela:
  // tomar outra do pool com a trava na mão pode esgotá-lo com quem espera a
  // mesma trava. E a trava só lança antes do envio — então volta a reserva curta.
  // ponytail: se o banco piscar DEPOIS do envio (o `enviado` não grava), o aviso
  // fica reservado até expirar e termina `expirado` sem sair de novo — troca
  // aceita contra o envio em dobro.
  await adiar(deps.db, org, aviso.id, new Date(agora.getTime() + (EXPIRA_EM_HORAS + 1) * UMA_HORA_MS));
  const passo = await enviarNaVez(deps, org, canal, digitos, texto, { aviso_id: aviso.id }).catch(
    async (err: unknown) => {
      await adiar(deps.db, org, aviso.id, new Date(agora.getTime() + RESERVA_MS));
      throw err;
    },
  );
  if (passo.tipo === "adiar") return adiar(deps.db, org, aviso.id, passo.quando);
  if (passo.tipo === "caido") {
    return falhar(deps.db, org, aviso.id, ERRO_CANAL_DESCONECTADO, agora);
  }

  const { envio, enviadoEm } = passo;
  if (!envio.ok) {
    // Só código vai ao banco: texto do provedor pode trazer o número ou o corpo.
    const erro =
      FORMA_DO_CODIGO.test(envio.erro) && !TEM_NUMERO.test(envio.erro)
        ? envio.erro
        : ERRO_ENVIO_FALHOU;
    return envio.definitivo
      ? encerrar(deps.db, org, aviso.id, erro)
      : falhar(deps.db, org, aviso.id, erro, agora);
  }

  await deps.db.query(
    `update avisos_ao_responsavel
        set status = 'enviado', enviado_em = $3::timestamptz, tentativas = tentativas + 1,
            erro = null, updated_at = now()
      where organization_id = $1 and id = $2`,
    [org, aviso.id, enviadoEm.toISOString()],
  );
  // Entregue no WhatsApp sai da Central. O caso novo não tem aviso na Central.
  if (aviso.origem !== "caso") {
    await deps.db.query(
      `update agent_inbox_items set status = 'resolved', resolved_at = now()
        where organization_id = $1 and id = $2 and status in ('open', 'ack')`,
      [org, aviso.origem_id],
    );
  }
  await deps.registro.avisoEntregue(org, {
    id: aviso.id,
    origem: aviso.origem,
    responsavel_user_id: aviso.responsavel_user_id,
    channel_session_id: canal.id,
  });
  return "enviado";
}

/** A rodada de hora em hora: tenta os pendentes vencidos de todas as organizações. */
export async function esvaziarAvisosPendentes(
  deps: DepsDoAviso,
  limite = 50,
): Promise<{ tentados: number; enviados: number }> {
  const agora = deps.agora().toISOString();
  // Rede de segurança: canal arquivado ou ritmo ilegível adiam sem gastar
  // tentativa, para sempre. Com 48 h o aviso sai da fila; o item da Central
  // segue aberto (ela só resolve quando o WhatsApp sai).
  const expirados = await deps.db.query(
    `update avisos_ao_responsavel set status = 'falhou', erro = $2, updated_at = now()
      where status = 'pendente' and created_at < $1::timestamptz - interval '${EXPIRA_EM_HORAS} hours'`,
    [agora, ERRO_EXPIRADO],
  );
  if (expirados.rowCount) {
    logger.warn("[avisos-ao-responsavel] avisos expirados na fila", { expirados: expirados.rowCount });
  }

  const { rows } = await deps.db.query<{ organization_id: string; id: string }>(
    `select organization_id, id from avisos_ao_responsavel
      where status = 'pendente' and proxima_tentativa_em <= $1::timestamptz
      order by proxima_tentativa_em
      limit $2`,
    [agora, limite],
  );
  let enviados = 0;
  for (const r of rows) {
    try {
      if ((await entregar(deps, r.organization_id, r.id)) === "enviado") enviados += 1;
    } catch (err) {
      // Um aviso quebrado não segura os outros. Erro antes do envio volta à
      // fila em 10 min; depois do envio, a reserva de 49 h o segura até expirar.
      logger.warn("[avisos-ao-responsavel] entrega falhou na rodada", {
        aviso_id: r.id,
        organization_id: r.organization_id,
        error: err instanceof Error ? err.name : "desconhecido",
      });
    }
  }
  return { tentados: rows.length, enviados };
}

export type ResultadoDoTeste =
  | { tipo: "enviado" }
  | { tipo: "sem_membro" }
  | { tipo: "nao_atende" }
  | { tipo: "sem_numero" }
  | { tipo: "sem_canal" }
  | { tipo: "adiado" }
  | { tipo: "falhou"; erro: string };

/**
 * O "Enviar teste" de Equipe: o mesmo caminho do aviso (canal elegível, trava e
 * ritmo do número), SÓ ao número já salvo do membro — nunca a um número vindo
 * da tela, ou a rota viraria relé para qualquer telefone. Texto fixo, sem dado
 * de paciente. Sem conversa, o canal é o primeiro número da clínica que o
 * motor aceitaria. `userId` e `org` vêm da rota (sessão), não do corpo.
 */
export async function enviarTeste(deps: DepsDoAviso, org: string, userId: string): Promise<ResultadoDoTeste> {
  const { rows } = await deps.db.query<{ role: string; whatsapp_avisos: string | null }>(
    `select role, whatsapp_avisos from user_organizations
      where organization_id = $1 and user_id = $2 and revoked_at is null`,
    [org, userId],
  );
  const membro = rows[0];
  if (!membro) return { tipo: "sem_membro" };
  if (!recebeAviso(membro.role)) return { tipo: "nao_atende" };
  if (!membro.whatsapp_avisos) return { tipo: "sem_numero" };

  const canal = await primeiroNumeroDeTextoLivre(deps.db, org);
  if (canal.tipo !== "pronto") return { tipo: "sem_canal" };
  // Estourar o teto é desfecho incerto (pode ter saído), como o envio que lança.
  const comTeto: DepsDoAviso["enviar"] = async (o, c, d, t) => {
    let relogio: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        deps.enviar(o, c, d, t),
        new Promise<never>((_, falha) => {
          relogio = setTimeout(() => falha(new Error("teto_do_teste")), TETO_DO_TESTE_MS);
        }),
      ]);
    } finally {
      clearTimeout(relogio);
    }
  };
  const passo = await enviarNaVez({ ...deps, enviar: comTeto }, org, canal, membro.whatsapp_avisos, TEXTO_DO_TESTE, {
    teste: "sim",
  });
  if (passo.tipo === "adiar") return { tipo: "adiado" };
  if (passo.tipo === "caido") return { tipo: "sem_canal" };
  return passo.envio.ok ? { tipo: "enviado" } : { tipo: "falhou", erro: passo.envio.erro };
}

// ---------------------------------------------------------------- fechar

/**
 * `ai.case_closed`: a tarefa do caso acompanha o desfecho (Decisão do plano 4).
 * Só fecha tarefa ainda aberta. O caminho inverso não existe de propósito:
 * concluir a tarefa na tela de Tarefas NÃO fecha o caso.
 */
export async function fecharTarefaDoCaso(
  deps: DepsDoAviso,
  org: string,
  caseId: string,
  statusDoCaso: string,
): Promise<number> {
  const novo = statusDaTarefaPeloDesfecho(statusDoCaso);
  if (!novo) return 0;
  const { rows } = await deps.db.query<TarefaGravada>(
    `update crm_tasks set status = $3
      where organization_id = $1 and case_id = $2 and status in ('pending', 'in_progress')
     returning ${COLUNAS_DA_TAREFA}`,
    [org, caseId, novo],
  );
  for (const tarefa of rows) await deps.registro.tarefaFechada(org, tarefa, novo);
  return rows.length;
}

/**
 * `ai.handoff_resolved`: a conversa voltou para a IA, e a tarefa do pedido de
 * atendente fecha. O aviso ainda `pendente` daquela tarefa morre no mesmo
 * statement: avisar de um pedido já atendido é ruído.
 */
export async function fecharTarefasDoHandoff(
  deps: DepsDoAviso,
  org: string,
  conversationId: string,
): Promise<number> {
  const { rows } = await deps.db.query<TarefaGravada>(
    `with fechadas as (
       update crm_tasks set status = 'done'
        where organization_id = $1 and status in ('pending', 'in_progress')
          and id in (select tarefa_id from avisos_ao_responsavel
                      where organization_id = $1 and origem = 'handoff' and conversation_id = $2)
       returning ${COLUNAS_DA_TAREFA}
     ), avisos as (
       update avisos_ao_responsavel a set status = 'falhou', erro = $3, updated_at = now()
         from fechadas f
        where a.organization_id = $1 and a.tarefa_id = f.id and a.origem = 'handoff' and a.status = 'pendente'
     )
     select * from fechadas`,
    [org, conversationId, ERRO_ORIGEM_ENCERRADA],
  );
  for (const tarefa of rows) await deps.registro.tarefaFechada(org, tarefa, "done");
  return rows.length;
}

/**
 * A rodada de hora em hora: fecha a tarefa do pedido de atendente quando a
 * EQUIPE já escreveu ao paciente depois do aviso — mensagem `outbound` com
 * autor humano (`sent_by_user_id`) ou digitada no celular da clínica
 * (`sent_via` 'user'/'external_device'). A IA e o paciente não contam. Não há
 * evento drenável de "primeira mensagem" (Decisão do plano 4), por isso a
 * varredura. Todas as organizações, cada uma casando só consigo mesma. O aviso
 * ainda `pendente` da tarefa fechada morre junto, como em `fecharTarefasDoHandoff`.
 */
export async function fecharTarefasDeHandoffRespondidas(deps: DepsDoAviso): Promise<number> {
  const { rows } = await deps.db.query<TarefaGravada & { organization_id: string }>(
    `with fechadas as (
       update crm_tasks t set status = 'done'
        where t.status in ('pending', 'in_progress')
          and exists (
            select 1 from avisos_ao_responsavel a
             where a.organization_id = t.organization_id and a.tarefa_id = t.id
               and a.origem = 'handoff' and a.conversation_id is not null
               and exists (
                 select 1 from messages m
                  where m.organization_id = a.organization_id and m.conversation_id = a.conversation_id
                    and m.direction = 'outbound' and m.created_at > a.created_at
                    and (m.sent_by_user_id is not null or m.sent_via in ('user', 'external_device'))))
       returning organization_id, ${COLUNAS_DA_TAREFA}
     ), avisos as (
       update avisos_ao_responsavel a set status = 'falhou', erro = $1, updated_at = now()
         from fechadas f
        where a.organization_id = f.organization_id and a.tarefa_id = f.id
          and a.origem = 'handoff' and a.status = 'pendente'
     )
     select * from fechadas`,
    [ERRO_ORIGEM_ENCERRADA],
  );
  for (const { organization_id, ...tarefa } of rows) {
    await deps.registro.tarefaFechada(organization_id, tarefa, "done");
  }
  return rows.length;
}

// ---------------------------------------------------------------- internos

async function escolherDono(
  db: Queryable,
  org: string,
  assunto: string,
  canalId: string,
): Promise<string | null> {
  // Só conta quem ainda é membro ativo DESTA organização, com papel de atender.
  const { rows: donos } = await db.query<{ assunto: string; user_id: string }>(
    `select r.assunto, r.user_id
       from responsaveis_por_assunto r
       join user_organizations uo
         on uo.organization_id = r.organization_id and uo.user_id = r.user_id
        and ${MEMBRO_QUE_ATENDE}
      where r.organization_id = $1 and r.assunto = any($2::text[])`,
    [org, [assunto, ASSUNTO_PADRAO]],
  );
  // A mesma régua de loadEligibleAttendants: sem policy, sem restrição;
  // policy sem ninguém, ninguém.
  const { rows: politica } = await db.query<{ user_id: string | null }>(
    `select rr.user_id
       from channel_routing_policies p
       left join channel_routing_responsibles rr
         on rr.organization_id = p.organization_id and rr.policy_id = p.id
      where p.organization_id = $1 and p.channel_session_id = $2`,
    [org, canalId],
  );
  const permitidos =
    politica.length === 0 ? null : new Set(politica.flatMap((l) => (l.user_id ? [l.user_id] : [])));
  return escolherResponsavel({
    assunto,
    donos: new Map(donos.map((d) => [d.assunto, d.user_id])),
    permitidos,
  });
}

async function criarTarefa(
  deps: DepsDoAviso,
  org: string,
  t: {
    titulo: string;
    leadId: string | null;
    contactId: string | null;
    responsavel: string;
    caseId: string | null;
    avisoId: string | null;
  },
): Promise<{ tarefa: TarefaGravada; nova: boolean }> {
  const prazo = new Date(
    deps.agora().getTime() + PRAZO_DA_TAREFA_HORAS * UMA_HORA_MS,
  ).toISOString();
  // lead e contato relidos filtrando a organização (Decisão do plano 17).
  const { rows } = await deps.db.query<TarefaGravada>(
    `insert into crm_tasks
       (organization_id, title, due_date, priority, status, lead_id, contact_id,
        assigned_to, created_by, case_id, aviso_id)
     values ($1, $2, $3::timestamptz, 'high', 'pending',
             (select id from crm_leads where organization_id = $1 and id = $4),
             (select id from contacts where organization_id = $1 and id = $5),
             $6, null, $7, $8)
     on conflict do nothing
     returning ${COLUNAS_DA_TAREFA}`,
    [org, t.titulo, prazo, t.leadId, t.contactId, t.responsavel, t.caseId, t.avisoId],
  );
  if (rows[0]) return { tarefa: rows[0], nova: true };

  const { rows: existentes } = await deps.db.query<TarefaGravada>(
    `select ${COLUNAS_DA_TAREFA} from crm_tasks
      where organization_id = $1
        and (($2::uuid is not null and case_id = $2::uuid) or ($3::uuid is not null and aviso_id = $3::uuid))
      limit 1`,
    [org, t.caseId, t.avisoId],
  );
  if (!existentes[0]) throw new Error("avisos_ao_responsavel: tarefa não gravada e não encontrada");
  return { tarefa: existentes[0], nova: false };
}

async function registrarAviso(
  deps: DepsDoAviso,
  org: string,
  a: {
    origem: OrigemDoAviso;
    origemId: string;
    responsavel: string;
    tarefaId: string | null;
    conversationId: string;
  },
): Promise<void> {
  const { rows } = await deps.db.query<{ id: string; status: SituacaoDoAviso }>(
    `insert into avisos_ao_responsavel
       (organization_id, origem, origem_id, responsavel_user_id, tarefa_id, conversation_id,
        status, proxima_tentativa_em)
     values ($1, $2, $3, $4, $5, $6,
             case when exists (select 1 from user_organizations
                                where organization_id = $1 and user_id = $4
                                  and revoked_at is null and whatsapp_avisos is not null
                                  and role = any($8::text[]))
                  then 'pendente' else 'sem_whatsapp' end,
             $7::timestamptz)
     on conflict (organization_id, origem, origem_id) do update set updated_at = now()
     returning id, status`,
    [
      org,
      a.origem,
      a.origemId,
      a.responsavel,
      a.tarefaId,
      a.conversationId,
      deps.agora().toISOString(),
      PAPEIS,
    ],
  );
  const aviso = rows[0];
  if (aviso?.status === "pendente") await entregar(deps, org, aviso.id);
}

/** O texto remontado agora. Nulo = a origem já terminou e nada deve sair. */
async function textoDoAviso(
  deps: DepsDoAviso,
  org: string,
  aviso: AvisoReservado,
): Promise<string | null> {
  if (aviso.origem === "caso") {
    const { rows } = await deps.db.query<{
      title: string;
      kind: string;
      status: string;
      conversation_id: string;
      name: string | null;
      display_name: string | null;
    }>(
      `select c.title, c.kind, c.status, c.conversation_id, ct.name, ct.display_name
         from agent_cases c
         join conversations cv on cv.organization_id = c.organization_id and cv.id = c.conversation_id
         left join contacts ct on ct.organization_id = c.organization_id and ct.id = cv.contact_id
        where c.organization_id = $1 and c.id = $2`,
      [org, aviso.origem_id],
    );
    const c = rows[0];
    if (!c || !CASO_VIVO.includes(c.status)) return null;
    return textoDoCasoNovo({
      assunto: tipoDeCasoLabel(c.kind),
      titulo: c.title,
      paciente: primeiroNome(nomeDoContato(c)),
      link: linkDaConversa(deps.urlDoApp, c.conversation_id),
    });
  }

  if (aviso.origem === "lembrete") {
    // N = lembretes desta espera até este (Decisão do plano 12).
    const { rows } = await deps.db.query<{
      item_status: string;
      conversation_id: string;
      title: string;
      status: string;
      teto: number;
      n: number;
      horas: number;
    }>(
      `select i.status as item_status, c.conversation_id, c.title, c.status,
              o.lembrete_caso_teto::int as teto,
              (select count(*)::int from agent_inbox_items x
                where x.organization_id = i.organization_id and x.kind = 'case_stale'
                  and x.ref_kind = 'agent_case' and x.ref_id = c.id
                  and x.created_at >= coalesce(c.espera_desde, c.opened_at)
                  and x.created_at <= i.created_at) as n,
              (extract(epoch from ($3::timestamptz - coalesce(c.espera_desde, c.opened_at))) / 3600)::float8 as horas
         from agent_inbox_items i
         join agent_cases c on c.organization_id = i.organization_id and c.id = i.ref_id
         join organizations o on o.id = i.organization_id
        where i.organization_id = $1 and i.id = $2`,
      [org, aviso.origem_id, deps.agora().toISOString()],
    );
    const l = rows[0];
    if (!l || !ITEM_ABERTO.includes(l.item_status) || l.status !== "awaiting_human") return null;
    return textoDoLembrete({
      n: l.n,
      teto: l.teto,
      titulo: l.title,
      horas: l.horas,
      link: linkDaConversa(deps.urlDoApp, l.conversation_id),
    });
  }

  if (!aviso.conversation_id) return null;
  const { rows } = await deps.db.query<{
    item_status: string;
    name: string | null;
    display_name: string | null;
  }>(
    `select i.status as item_status, ct.name, ct.display_name
       from agent_inbox_items i
       left join contacts ct on ct.organization_id = i.organization_id and ct.id = i.ref_id
      where i.organization_id = $1 and i.id = $2`,
    [org, aviso.origem_id],
  );
  const h = rows[0];
  if (!h || !ITEM_ABERTO.includes(h.item_status)) return null;
  return textoDoHandoff({
    paciente: primeiroNome(nomeDoContato(h)),
    link: linkDaConversa(deps.urlDoApp, aviso.conversation_id),
  });
}

async function numeroDoResponsavel(
  db: Queryable,
  org: string,
  userId: string | null,
): Promise<string | null> {
  if (!userId) return null;
  // O papel é relido no envio: quem foi rebaixado depois do aviso não recebe.
  const { rows } = await db.query<{ whatsapp_avisos: string | null }>(
    `select whatsapp_avisos from user_organizations
      where organization_id = $1 and user_id = $2 and revoked_at is null and role = any($3::text[])`,
    [org, userId, PAPEIS],
  );
  return rows[0]?.whatsapp_avisos ?? null;
}

/**
 * Decidir → esperar → enviar → registrar, com a trava do número na mão, como
 * em `runBeforeSend`: dois envios não furam o intervalo um do outro.
 * ponytail: roda síncrono dentro do laço serial do event_log — o teto por aviso
 * é a espera da trava + 5 s de ritmo + 15 s de HTTP. Se começar a atrasar mídia
 * e transcrição na mesma fila, o envio vai para uma fila própria.
 */
async function enviarNaVez(
  deps: Pick<DepsDoAviso, "agora" | "esperar" | "ritmo" | "enviar">,
  org: string,
  canal: Exclude<CanalDaConversa, { tipo: "sem_suporte" }>,
  digitos: string,
  texto: string,
  contexto: Record<string, string>,
): Promise<PassoDoEnvio> {
  return deps.ritmo.comTrava(org, canal.id, async (porta): Promise<PassoDoEnvio> => {
    const naTrava = deps.agora();
    // A janela vem antes do canal caído: fora dela não se gasta tentativa.
    const ritmo = await porta.decidir(naTrava);
    if (!ritmo.liberado) return { tipo: "adiar", quando: ritmo.proximaEm };
    if (canal.tipo === "caido") return { tipo: "caido" };
    if (ritmo.esperaMs > ESPERA_MAXIMA_NO_ENVIO_MS) {
      return { tipo: "adiar", quando: new Date(naTrava.getTime() + ritmo.esperaMs) };
    }
    if (ritmo.esperaMs > 0) await deps.esperar(ritmo.esperaMs);
    let envio: ResultadoDoEnvio;
    try {
      envio = await deps.enviar(org, canal.canal, digitos, texto);
    } catch (err) {
      // Desfecho incerto: pode ter saído. Envio em dobro é pior que não-envio
      // (a regra de recover-stuck-messages), então termina sem repetir.
      logger.warn("[avisos-ao-responsavel] envio lançou; não será repetido", {
        ...contexto,
        organization_id: org,
        error: err instanceof Error ? err.name : "desconhecido",
      });
      envio = { ok: false, erro: ERRO_ENVIO_INCERTO, definitivo: true };
    }
    const enviadoEm = deps.agora();
    if (envio.ok) {
      try {
        await porta.registrar(enviadoEm);
      } catch (err) {
        // O envio JÁ aconteceu: a linha do ritmo que não gravou não pode
        // devolver o aviso à fila, ou ele sairia em dobro.
        logger.warn("[avisos-ao-responsavel] ritmo não registrado após envio", {
          ...contexto,
          organization_id: org,
          error: err instanceof Error ? err.name : "desconhecido",
        });
      }
    }
    return { tipo: "tentou", envio, enviadoEm };
  });
}

type LinhaDoCanal = Record<string, unknown> & { id: string; status: string; arquivado: boolean; provider: string };
const COLUNAS_DO_CANAL = `id, status, archived_at is not null as arquivado, ${CHANNEL_SESSION_REF_COLUMNS}`;

/**
 * O número da clínica por onde o aviso sai. Só sai por canal que manda texto
 * livre sem modelo (Decisão do plano 6). A conversa num número de texto livre
 * usa o próprio número. A conversa num número que só manda modelo usa o
 * primeiro número de texto livre da organização (decisão do André, 08/12/2026:
 * na clínica que atende pelo número oficial, nenhum aviso chegava ao celular).
 * O ritmo, a janela e a trava são os do número que envia; quem RECEBE continua
 * decidido pelo número da conversa (`escolherDono`). Sem número de texto livre,
 * `canal_sem_suporte` e o aviso fica na Central.
 */
async function canalDaConversa(
  db: Queryable,
  org: string,
  conversationId: string | null,
): Promise<CanalDaConversa> {
  if (!conversationId) return { tipo: "sem_suporte" };
  const { rows } = await db.query<LinhaDoCanal>(
    `select ${COLUNAS_DO_CANAL}
       from channel_sessions
      where organization_id = $1
        and id = (select channel_session_id from conversations where organization_id = $1 and id = $2)`,
    [org, conversationId],
  );
  const linha = rows[0];
  if (!linha) return { tipo: "sem_suporte" };
  const soModelo =
    transportaMensagem(linha.provider) &&
    capabilitiesOf(linha.provider as ChannelProvider).requiresTemplates;
  return soModelo ? primeiroNumeroDeTextoLivre(db, org) : canalDaLinha(linha);
}

/**
 * O primeiro número de texto livre da organização, não arquivado: o de pé antes
 * do caído, depois por ordem de criação. Serve ao "Enviar teste" e à conversa
 * num número que só manda modelo. Só caídos: caído (o aviso espera e tenta de novo).
 */
async function primeiroNumeroDeTextoLivre(db: Queryable, org: string): Promise<CanalDaConversa> {
  const { rows } = await db.query<LinhaDoCanal>(
    `select ${COLUNAS_DO_CANAL}
       from channel_sessions
      where organization_id = $1 and archived_at is null
      order by status = 'WORKING' desc, created_at, id`,
    [org],
  );
  for (const linha of rows) {
    const canal = canalDaLinha(linha);
    if (canal.tipo !== "sem_suporte") return canal;
  }
  return { tipo: "sem_suporte" };
}

function canalDaLinha(linha: LinhaDoCanal): CanalDaConversa {
  if (!transportaMensagem(linha.provider)) return { tipo: "sem_suporte" };
  const provider = linha.provider as ChannelProvider;
  const caps = capabilitiesOf(provider);
  if (!caps.canSend || !caps.iaResponde || caps.requiresTemplates) return { tipo: "sem_suporte" };
  if (linha.arquivado || linha.status !== "WORKING") return { tipo: "caido", id: linha.id };
  try {
    return {
      tipo: "pronto",
      id: linha.id,
      canal: { provider, sessionRef: resolveSessionRef(linha as unknown as ChannelSessionRef) },
    };
  } catch {
    return { tipo: "sem_suporte" };
  }
}

async function encerrar(
  db: Queryable,
  org: string,
  avisoId: string,
  erro: string,
): Promise<SituacaoDoAviso> {
  await db.query(
    `update avisos_ao_responsavel set status = 'falhou', erro = $3, updated_at = now()
      where organization_id = $1 and id = $2`,
    [org, avisoId, erro],
  );
  return "falhou";
}

async function falhar(
  db: Queryable,
  org: string,
  avisoId: string,
  erro: string,
  agora: Date,
): Promise<SituacaoDoAviso> {
  const { rows } = await db.query<{ status: SituacaoDoAviso }>(
    `update avisos_ao_responsavel
        set tentativas = tentativas + 1,
            status = case when tentativas + 1 >= $4 then 'falhou' else 'pendente' end,
            proxima_tentativa_em = $5::timestamptz,
            erro = $3,
            updated_at = now()
      where organization_id = $1 and id = $2 and status = 'pendente'
     returning status`,
    [org, avisoId, erro, TENTATIVAS_MAXIMAS, new Date(agora.getTime() + UMA_HORA_MS).toISOString()],
  );
  // Sem linha = outro já encerrou o aviso durante o envio (caso fechado,
  // expirado): ele não volta a `pendente`.
  return rows[0]?.status ?? "falhou";
}

async function adiar(
  db: Queryable,
  org: string,
  avisoId: string,
  quando: Date,
): Promise<SituacaoDoAviso> {
  await db.query(
    `update avisos_ao_responsavel set proxima_tentativa_em = $3::timestamptz, updated_at = now()
      where organization_id = $1 and id = $2`,
    [org, avisoId, quando.toISOString()],
  );
  return "pendente";
}
