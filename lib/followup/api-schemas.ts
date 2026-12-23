/**
 * Zod "shape" schemas for the follow-up flows REST API (Task 3.1).
 * Structural graph validation (min nodes, node/edge shape) lives in
 * `graph-schema.ts`; publish-time semantic checks (reachability, coverage)
 * live in `validate-publish.ts`. This file only covers request bodies.
 */
import { z } from "zod";
import { flowGraphSchema } from "./graph-schema";
import { janelaDoFluxoSchema } from "./janela-do-fluxo";
import { TAMANHO_MAXIMO_DA_TAG } from "@/lib/contacts/tag-normalizada";

/** Teto do texto do público do fluxo: vai inteiro na leitura do porteiro. */
export const PUBLICO_MAX = 300;

/** Vocabulário da coluna `surface` (0167). A UI não recorta mais por ela. */
export const FOLLOWUP_FLOW_SURFACES = ["followup", "crm_automation"] as const;
export type FollowupFlowSurface = (typeof FOLLOWUP_FLOW_SURFACES)[number];

export const createFollowupFlowSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
});

// `cancel_on_reply` (Task 5.2 — reatividade): se true, um enrollment `waiting_reply`
// desse fluxo cancela (outcome='replied') na 1ª resposta do contato em vez de
// acordar o classify. Sibling de `kind` (não dentro de `params`) porque é uma
// política de REAÇÃO À RESPOSTA, ortogonal a como o fluxo foi disparado — vale
// pros kinds igualmente. Default false quando ausente, EXCETO em
// `appointment_no_show`, em que ausente vale true (ver `parseCancelOnReply` em
// `lib/followup/reactivity.ts`).
//
// `ignore_reply`: a terceira política. A resposta não cancela nem corta a
// espera por tempo (o nó `wait` segue no horário); um nó que espera a resposta
// (`waiting_reply`) continua lendo-a. Quem encerra é o fato do negócio: no
// gatilho de etapa, sair da etapa (`decidirEnvio`). Com as duas gravadas,
// cancelar vence; a tela não deixa ligar as duas.
const CANCEL_ON_REPLY = { cancel_on_reply: z.boolean().optional(), ignore_reply: z.boolean().optional() };

// `channel_session_id` (migration 0377): por qual número o acompanhamento da
// consulta sai. Ausente = o canal da conversa da consulta. A existência e o
// arquivamento são conferidos no servidor (lib/followup/canal-do-gatilho.ts);
// o banco ainda volta ao canal da consulta se o canal sumir depois.
const APPOINTMENT_PARAMS = z.strictObject({
  event_type_ids: z.array(z.string().uuid()).optional(),
  channel_session_id: z.string().uuid().optional(),
});

export const triggerConfigSchema = z.discriminatedUnion("kind", [
  z.strictObject({kind:z.literal("appointment_no_show"),params:APPOINTMENT_PARAMS.optional(),...CANCEL_ON_REPLY}),
  // Irmão de `appointment_no_show` (migration 0373): presença (`completed`)
  // confirmada pela equipe. Mesmo consumidor, mesmo filtro de tipo.
  z.strictObject({kind:z.literal("appointment_attended"),params:APPOINTMENT_PARAMS.optional(),...CANCEL_ON_REPLY}),
  z.strictObject({ kind: z.literal("manual"), ...CANCEL_ON_REPLY }),
  z.strictObject({ kind: z.literal("webhook"), ...CANCEL_ON_REPLY }),
  z.strictObject({
    kind: z.literal("stage_change"),
    params: z.strictObject({ stage_id: z.string().uuid() }),
    ...CANCEL_ON_REPLY,
  }),
  z.strictObject({
    kind: z.literal("silence"),
    params: z.strictObject({
      threshold_minutes: z.number().int().min(5).max(10_080),
      segments: z.array(z.string()).optional(),
      // Teto de recomeço: inscrição deste fluxo que mandou algo nas últimas N
      // horas barra a próxima (silence-sweep.ts). Ausente = sem teto. Máx. 30 dias.
      reentrada_minima_horas: z.number().int().positive().max(720).optional(),
      // Para quem é o fluxo, em palavras do dono. O porteiro do primeiro envio
      // (`followup-porteiro.ts`) lê a conversa e não envia a quem está fora.
      publico: z.string().trim().min(1).max(PUBLICO_MAX).optional(),
      // A etiqueta que o contato fora do público recebe. Outro fluxo de silêncio
      // com ela nos segmentos só o pega nas condições da varredura (ver "O
      // PÚBLICO DO FLUXO" em `followup-porteiro.ts`); se nenhum fluxo armado a
      // usa, o motivo da recusa avisa. Só vale com `publico`.
      etiqueta_fora_do_publico: z.string().trim().min(1).max(TAMANHO_MAXIMO_DA_TAG).optional(),
      // Só inscreve quem a equipe atendeu por último: a nossa última mensagem
      // depois da última do contato foi escrita por uma pessoa
      // (silencio-depois-da-equipe.ts). Ausente = todo silencioso, como antes.
      so_depois_da_equipe: z.boolean().optional(),
    }),
    ...CANCEL_ON_REPLY,
  }),
  z.strictObject({
    kind: z.literal("case_opened"),
    // ⚠️ `optional`, e não ausente. Um cliente que mande `params: {}` — o
    // formato dos outros kinds — tem de PARSEAR: `strictObject` sem a chave
    // reprovaria esse jsonb, o pointer ficaria `active` sem armar nada, e a
    // falha seria muda. Sem params porque não há o que casar: todo caso aberto
    // da organização dispara todo fluxo armado por caso.
    params: z.strictObject({}).optional(),
    ...CANCEL_ON_REPLY,
  }),
  z.strictObject({
    kind: z.literal("conversation_end"),
    params: z.strictObject({}),
    ...CANCEL_ON_REPLY,
  }),
]);
export type TriggerConfig = z.infer<typeof triggerConfigSchema>;

export const patchFollowupFlowSchema = z.strictObject({
  name: z.string().trim().min(1).max(80).optional(),
  draft_graph: flowGraphSchema.optional(),
  handoff_policy: z.enum(["pause", "cancel", "allow"]).optional(),
  trigger_config: triggerConfigSchema.optional(),
  // Horário de envio próprio do fluxo (0444). `null` volta a seguir o da organização.
  send_window: janelaDoFluxoSchema.nullable().optional(),
});

/**
 * «Só depois da equipe» com pausar ou cancelar quando a equipe assume nunca
 * envia: a fala da equipe que inscreve o contato é a mesma que
 * `humano_respondeu` (bloqueios-obrigatorios.ts) usa para encerrar a inscrição
 * no primeiro envio. O PATCH recusa o estado final com essa combinação; a tela
 * avisa antes.
 */
export function soDepoisDaEquipeSemSeguir(triggerConfig: unknown, handoffPolicy: unknown): boolean {
  const cfg = triggerConfig as { kind?: unknown; params?: { so_depois_da_equipe?: unknown } } | null | undefined;
  return cfg?.kind === "silence" && cfg.params?.so_depois_da_equipe === true && handoffPolicy !== "allow";
}

export const rollbackFollowupFlowSchema = z.strictObject({
  version_id: z.string().uuid(),
});

export const createFollowupEnrollmentSchema = z.strictObject({
  pointer_id: z.string().uuid(),
  contact_id: z.string().uuid(),
  appointment_id: z.string().uuid().optional(),
  // Task 8.6: agente a fixar no enrollment (persona + fila). Opcional — se
  // ausente, resolve-se do próprio pointer (agentes que o armam). Validado
  // contra a org antes de gravar.
  agent_id: z.string().uuid().optional(),
});
