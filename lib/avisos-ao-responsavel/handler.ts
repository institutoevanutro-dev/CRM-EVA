/**
 * AVISOS AO RESPONSÁVEL — o consumidor do event_log e as portas de produção
 * (spec 2026-12-05).
 *
 * Escuta quatro eventos que JÁ existem — nenhum gatilho novo, nenhum HTTP em
 * transação de banco:
 *   - `ai.case_opened`       → tarefa + WhatsApp ao dono do assunto;
 *   - `ai.case_closed`       → a tarefa do caso acompanha o desfecho;
 *   - `central.aviso_criado` → pedido de atendente (handoff de contato) e
 *                              lembrete de caso parado (`case_stale`);
 *   - `ai.handoff_resolved`  → a tarefa do pedido de atendente fecha.
 *
 * O envio fala com o canal SÓ por `getAdapter` (nenhum nome de provider aqui,
 * `pnpm lint:channels`) e NUNCA por `sendMessageHandler`, que criaria conversa
 * e mensagem com o número da equipe.
 */
import type pg from "pg";
import { z } from "zod";

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { decidePacing } from "@/lib/agent-engine/pacing/engine";
import { loadChannelKnobs, loadPacingState, recordSend } from "@/lib/agent-engine/pacing/store";
import type { Queryable } from "@/lib/agent-engine/queue/queue";
import { audit } from "@/lib/audit";
import { getAdapter } from "@/lib/channels";
import { capabilitiesOf } from "@/lib/channels/capabilities";
import type { ChannelProvider } from "@/lib/channels/types";
import { env } from "@/lib/env";
import type { EventHandler, EventRow } from "@/lib/event-log/dispatcher";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";

import {
  esvaziarAvisosPendentes,
  fecharTarefaDoCaso,
  fecharTarefasDeHandoffRespondidas,
  fecharTarefasDoHandoff,
  processarCasoAberto,
  processarHandoff,
  processarLembrete,
  type CanalDoAviso,
  type DecisaoDeRitmo,
  type DepsDoAviso,
  type PortaDoRitmo,
  type ResultadoDoEnvio,
} from "./motor";
import { ERRO_ENVIO_INCERTO, ERRO_NUMERO_SEM_WHATSAPP } from "./regras";

export const CHAVE_DOS_AVISOS = "avisos-ao-responsavel";
export const EVENTOS_DOS_AVISOS = [
  "ai.case_opened",
  "ai.case_closed",
  "central.aviso_criado",
  "ai.handoff_resolved",
] as const;

const UMA_HORA_MS = 3_600_000;
const uuid = z.string().uuid();

/** O id do payload só segue se for uuid: o motor o passa a `$n::uuid`. */
function idDe(valor: unknown): string | null {
  return uuid.safeParse(valor).success ? (valor as string) : null;
}

/** Só para erro de banco/auditoria. O do envio nunca passa por aqui: texto de provedor pode trazer telefone. */
function mensagemDe(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 200);
}

function nomeDe(err: unknown): string {
  return err instanceof Error ? err.name : "desconhecido";
}

/** Para log: o código do Postgres/rede, ou o nome do erro. Nunca a mensagem (pode trazer telefone). */
function codigoDe(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" && code ? code : nomeDe(err);
}

/** Nulo = nada a fazer com este evento. A organização vem SEMPRE da linha do event_log. */
export async function tratarEvento(deps: DepsDoAviso, row: EventRow): Promise<string | null> {
  const org = row.organization_id;
  const p = row.payload;
  switch (row.event_type) {
    case "ai.case_opened": {
      const caseId = idDe(p.case_id);
      return caseId ? processarCasoAberto(deps, org, caseId) : null;
    }
    case "ai.case_closed": {
      const caseId = idDe(p.case_id);
      if (!caseId || typeof p.status !== "string") return null;
      const fechadas = await fecharTarefaDoCaso(deps, org, caseId, p.status);
      return fechadas > 0 ? `tarefas_fechadas:${fechadas}` : null;
    }
    case "central.aviso_criado": {
      const itemId = idDe(p.item_id);
      if (!itemId) return null;
      // Só o pedido de atendente de `performHumanHandoff` (ref no contato); o
      // alerta de urgência (ref na conversa) fica só na Central (Decisão do plano 5).
      // O payload só escolhe a porta: o contato o motor relê do PRÓPRIO item —
      // qualquer `agent` grava aviso pela REST, e o evento não prova nada.
      if (p.kind === "handoff" && p.ref_kind === "contact") return processarHandoff(deps, org, itemId);
      // O lembrete confere no banco que o item aponta mesmo para este caso.
      const caseId = idDe(p.ref_id);
      if (p.kind === "case_stale" && p.ref_kind === "agent_case" && caseId)
        return processarLembrete(deps, org, itemId, caseId);
      return null;
    }
    case "ai.handoff_resolved": {
      const conversationId = idDe(p.conversation_id);
      if (!conversationId) return null;
      const fechadas = await fecharTarefasDoHandoff(deps, org, conversationId);
      return fechadas > 0 ? `tarefas_fechadas:${fechadas}` : null;
    }
    default:
      return null;
  }
}

/**
 * O ritmo do número com a MESMA trava de `runBeforeSend`
 * (`pg_advisory_xact_lock(hashtext(<canal>))`): o aviso à equipe e a fala da IA
 * entram na mesma fila do número e não furam o intervalo um do outro.
 * ponytail: o envio HTTP acontece com a transação aberta, como no runBeforeSend;
 * separar pede reservar o horário e soltar a trava antes do envio.
 */
async function comTravaDoNumero<T>(
  pool: pg.Pool,
  org: string,
  canalId: string,
  acao: (porta: PortaDoRitmo) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let resultado: T;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [canalId]);
    resultado = await acao({
      decidir: (agora) => decidirRitmo(client, org, canalId, agora),
      // RESPOSTA, como a decisão: não gasta o teto de prospecção (Decisão do plano 11).
      registrar: (quando) => recordSend(client, org, canalId, quando, { resposta: true }),
    });
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    // Descartada, nunca devolvida ao pool: consulta que estoura o query_timeout
    // rejeita sem destruir o socket, e o cliente voltaria com a transação aberta
    // (mesma regra do runBeforeSend, #2506).
    client.release(err instanceof Error ? err : true);
    throw err;
  }
  // Depois da ação o envio pode ter saído. O commit só guarda a linha do ritmo:
  // se ele falhar (conexão caiu), virar exceção devolveria o aviso à fila e ele
  // sairia em dobro. A conexão suspeita é descartada, não devolvida ao pool.
  try {
    await client.query("commit");
    client.release();
  } catch (err) {
    logger.warn("[avisos-ao-responsavel] commit do ritmo falhou após a ação", {
      organization_id: org,
      error: nomeDe(err),
    });
    client.release(err instanceof Error ? err : true);
  }
  return resultado;
}

/** Mesmo cálculo de `aviso-fora-do-horario.ts`. Sem ritmo legível, não sai e volta em 1 h. */
async function decidirRitmo(db: Queryable, org: string, canalId: string, agora: Date): Promise<DecisaoDeRitmo> {
  try {
    const cfg = await loadChannelKnobs(db, org, canalId);
    const { rows } = await db.query<{ provider: string; daily_message_limit: number | null }>(
      "select provider, daily_message_limit from channel_sessions where organization_id = $1 and id = $2",
      [org, canalId],
    );
    const state = await loadPacingState(db, org, canalId, {
      now: agora,
      timezone: cfg.knobs.timezone,
      numberActivatedAt: cfg.numberActivatedAt,
    });
    const decisao = decidePacing({
      now: agora,
      knobs: cfg.knobs,
      state,
      crmDailyLimit: rows[0]?.daily_message_limit ?? null,
      banRisk: rows[0] ? capabilitiesOf(rows[0].provider as ChannelProvider).banRisk : true,
      resposta: true,
    });
    return decisao.allow
      ? { liberado: true, esperaMs: decisao.waitMs }
      : { liberado: false, proximaEm: decisao.nextAllowedAt };
  } catch (err) {
    logger.warn("[avisos-ao-responsavel] ritmo indisponível — aviso adiado", {
      organization_id: org,
      error: codigoDe(err),
    });
    return { liberado: false, proximaEm: new Date(agora.getTime() + UMA_HORA_MS) };
  }
}

/**
 * O texto vai ao celular da pessoa pelo número da clínica, pela costura de
 * `lib/channels`. Sem timeout próprio: cada chamada HTTP do adapter já tem teto
 * (15 s no único canal elegível), muito abaixo da reserva do aviso durante o
 * envio (49 h, além da expiração).
 */
export async function enviarPeloCanal(
  org: string,
  canal: CanalDoAviso,
  digitos: string,
  texto: string,
): Promise<ResultadoDoEnvio> {
  const adapter = getAdapter(canal.provider);
  if (!adapter.isConfigured()) return { ok: false, erro: adapter.codes.notConfigured, definitivo: false };
  const to = adapter.resolveRecipient({ isGroup: false, groupChatId: null, phoneNumber: `+${digitos}`, waIdentity: null });
  if (!to) return { ok: false, erro: adapter.codes.sendFailed, definitivo: true };
  try {
    await adapter.send({ organizationId: org, sessionRef: canal.sessionRef, to, kind: "text", body: texto });
    return { ok: true };
  } catch (err) {
    // O canal recusou ANTES de enviar (a pessoa não tem conta): não-entrega certa.
    if (err instanceof Error && err.message === ERRO_NUMERO_SEM_WHATSAPP) {
      logger.warn("[avisos-ao-responsavel] número da equipe sem WhatsApp", { organization_id: org, error: err.name });
      return { ok: false, erro: ERRO_NUMERO_SEM_WHATSAPP, definitivo: true };
    }
    // INCERTO: o provedor pode ter entregue e só a resposta falhou. Envio em
    // dobro é pior que não-envio (regra do recover-stuck-messages). Só o nome
    // do erro: a mensagem do provedor pode trazer o telefone.
    logger.warn("[avisos-ao-responsavel] envio lançou; desfecho incerto", {
      organization_id: org,
      error: nomeDe(err),
    });
    return { ok: false, erro: ERRO_ENVIO_INCERTO, definitivo: true };
  }
}

async function semLancar(nome: string, org: string, efeito: () => Promise<unknown>): Promise<void> {
  try {
    await efeito();
  } catch (err) {
    logger.warn(`[avisos-ao-responsavel] ${nome} falhou`, { organization_id: org, error: codigoDe(err) });
  }
}

/** Auditoria e linha do tempo. A tarefa do sistema não tem ator (Decisão do plano 14). */
export function registroDeProducao(): DepsDoAviso["registro"] {
  return {
    tarefaCriada: (org, tarefa) =>
      semLancar("registro da tarefa criada", org, async () => {
        await audit({
          action: "crm_task.created",
          organizationId: org,
          resourceType: "crm_tasks",
          resourceId: tarefa.id,
          metadata: { origem: "avisos_ao_responsavel", due_date: tarefa.due_date, priority: tarefa.priority },
        });
        await registraAtividadeDaTarefa(createAdminClient(), {
          organizationId: org,
          tarefa,
          tipo: "task_created",
          actorUserId: null,
        });
      }),
    tarefaFechada: (org, tarefa, status) =>
      semLancar("registro da tarefa fechada", org, async () => {
        await audit({
          action: "crm_task.updated",
          organizationId: org,
          resourceType: "crm_tasks",
          resourceId: tarefa.id,
          metadata: { origem: "avisos_ao_responsavel", campos: ["status"], status },
        });
        if (status === "done") {
          await registraAtividadeDaTarefa(createAdminClient(), {
            organizationId: org,
            tarefa,
            tipo: "task_completed",
            actorUserId: null,
          });
        }
      }),
    avisoEntregue: (org, aviso) =>
      semLancar("registro do aviso entregue", org, () =>
        audit({
          action: "ai.aviso_ao_responsavel_entregue",
          organizationId: org,
          resourceType: "avisos_ao_responsavel",
          resourceId: aviso.id,
          metadata: {
            origem: aviso.origem,
            responsavel_user_id: aviso.responsavel_user_id,
            channel_session_id: aviso.channel_session_id,
          },
        }),
      ),
  };
}

export function depsDeProducao(): DepsDoAviso {
  const pool = getRequestPool();
  return {
    db: pool,
    agora: () => new Date(),
    urlDoApp: env.NEXT_PUBLIC_APP_URL,
    esperar: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    ritmo: { comTrava: (org, canalId, acao) => comTravaDoNumero(pool, org, canalId, acao) },
    enviar: enviarPeloCanal,
    registro: registroDeProducao(),
  };
}

export const avisosAoResponsavelHandler: EventHandler = {
  key: CHAVE_DOS_AVISOS,
  events: [...EVENTOS_DOS_AVISOS],
  async handle(row) {
    try {
      const detalhe = await tratarEvento(depsDeProducao(), row);
      return detalhe === null
        ? { consumer_key: CHAVE_DOS_AVISOS, status: "skipped" }
        : { consumer_key: CHAVE_DOS_AVISOS, status: "ok", detail: detalhe };
    } catch (err) {
      // O motor é idempotente (índices únicos + reserva em `proxima_tentativa_em`:
      // 10 min para montar, 49 h a partir do envio): o retry do dreno é seguro.
      return { consumer_key: CHAVE_DOS_AVISOS, status: "error", detail: mensagemDe(err) };
    }
  },
};

/**
 * A rodada do cron de hora em hora (`case-stale-watcher`). As duas partes são
 * independentes: uma que lança não impede a outra, e devolve nulo no lugar do
 * número dela.
 */
export async function rodadaDeHoraEmHora(
  deps: DepsDoAviso = depsDeProducao(),
): Promise<{ tentados: number | null; enviados: number | null; tarefas_fechadas: number | null }> {
  const tarefas_fechadas = await parteDaRodada("fechar tarefas de pedido respondidas", () =>
    fecharTarefasDeHandoffRespondidas(deps),
  );
  const pendentes = await parteDaRodada("esvaziar avisos pendentes", () => esvaziarAvisosPendentes(deps));
  return { tentados: pendentes?.tentados ?? null, enviados: pendentes?.enviados ?? null, tarefas_fechadas };
}

async function parteDaRodada<T>(parte: string, efeito: () => Promise<T>): Promise<T | null> {
  try {
    return await efeito();
  } catch (err) {
    logger.error("[avisos-ao-responsavel] parte da rodada falhou", { parte, error: codigoDe(err) });
    return null;
  }
}
