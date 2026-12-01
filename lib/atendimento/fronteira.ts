/** Identidade capturada na origem do trabalho; nunca recompor com o estado atual. */
export interface ServiceBoundary {
  organization_id: string;
  contact_id: string;
  conversation_id: string;
  service_revision: number;
  demanda_id: string | null;
  demanda_revision: number | null;
}
export interface CurrentServiceBoundary extends ServiceBoundary {
  status: string;
  demanda_fechada_em: string | null;
}
export class StaleServiceBoundaryError extends Error {
  constructor() {
    super("service_boundary_stale");
    this.name = "StaleServiceBoundaryError";
  }
}
/** `followup_stale` deixou de ser 40001 (serialization_failure): o cliente retentava para sempre. */
export function isFollowupCasRecusado(error: { code?: string; message?: string } | null | undefined): boolean {
  return error?.code === "PT409" || error?.code === "40001" || error?.message === "followup_stale";
}
/**
 * ABRIR A PRIMEIRA DEMANDA NÃO É ATENDIMENTO NOVO — e quem diz isso é o schema.
 *
 * A migration 0222 só incrementa `service_revision` quando TROCA de demanda
 * (`current_demanda_id is not null and current_demanda_id <> d.id`); ir de
 * "nenhuma demanda" para a primeira mantém a revisão de propósito, porque é o
 * mesmo atendimento. Comparar `demanda_id` por igualdade crua fazia o
 * TypeScript discordar do SQL sobre o que é "o mesmo atendimento".
 *
 * O custo disso não era só um teste vermelho: o gatilho de silêncio captura a
 * fronteira de um contato CALADO — que, por definição, não tem demanda aberta —
 * e o nó `ai_classify` fica em `waiting_reply` esperando o inbound do lead. Era
 * exatamente essa resposta que abria a primeira demanda e, pelo predicado
 * estrito, vencia o acompanhamento que ela acabara de acordar. O nó ficava
 * morto por construção, em produção e não só no e2e.
 *
 * O que continua vetando quando `expected.demanda_id` é nulo: a demanda fechar
 * (`current.demanda_fechada_em`), a conversa virar terminal (`status`), e
 * TROCAR de demanda ou reabrir — os dois incrementam `service_revision`. E o
 * estado sucessor admitido é exatamente UM: uma segunda demanda na mesma
 * revisão é impossível pela regra da 0222 acima.
 */
function demandaTrocou(expected: ServiceBoundary, current: CurrentServiceBoundary): boolean {
  if (expected.demanda_id === null) return false;
  return (
    expected.demanda_id !== current.demanda_id ||
    expected.demanda_revision !== current.demanda_revision
  );
}
/** Por que o retorno de um caso já não pode tocar o atendimento atual. */
export type MotivoForaDoCaso =
  | "sem_fronteira"
  | "atendimento_encerrado"
  | "demanda_fechada"
  | "conversa_trocada"
  | "atendimento_trocado"
  | "demanda_trocada";

/**
 * A REFERÊNCIA ESTÁVEL DO RETORNO HUMANO.
 *
 * Mesma pergunta que `assertCurrentServiceBoundary` faz, com UMA diferença: a
 * demanda é comparada por ID, nunca por `demandas.revision`. O gatilho
 * `fn_demanda_revision` (0222) sobe a revisão quando alguém edita próximo passo,
 * prazo, estado ou desfecho — rotina de retaguarda que NÃO troca o atendimento.
 * E o `case_reply_turn` carrega a fronteira gravada na ABERTURA do caso
 * (`fn_job_service_boundary` lê `agent_cases.context_snapshot`): comparar a
 * revisão como snapshot matava a resposta da equipe a qualquer edição da
 * demanda entre abrir o caso e responder, e o paciente ficava sem retorno.
 *
 * O que continua vetando: conversa terminal, demanda fechada, troca de conversa,
 * atendimento novo (`service_revision`) e troca de demanda — todos estáveis.
 * Devolve o motivo (null = pode enviar) para quem recusa poder registrar por quê.
 * Portado do projeto original (DeskcommCRM PR #5399, de @webtecnica).
 */
export function motivoDoCasoForaDaFronteira(
  expected: ServiceBoundary | null,
  current: CurrentServiceBoundary | null,
): MotivoForaDoCaso | null {
  if (!expected || !current) return "sem_fronteira";
  if (["closed", "resolved", "archived"].includes(current.status)) return "atendimento_encerrado";
  if (current.demanda_fechada_em) return "demanda_fechada";
  if (
    expected.organization_id !== current.organization_id ||
    expected.contact_id !== current.contact_id ||
    expected.conversation_id !== current.conversation_id
  )
    return "conversa_trocada";
  if (expected.service_revision !== current.service_revision) return "atendimento_trocado";
  if (expected.demanda_id !== null && expected.demanda_id !== current.demanda_id) return "demanda_trocada";
  return null;
}

/**
 * Regra de comparação da fronteira. `caso` é a do retorno humano
 * (`motivoDoCasoForaDaFronteira`); `snapshot` é a dos demais turnos e entregas
 * (follow-up, agenda, resposta aprovada), onde a revisão da demanda faz parte da
 * identidade do trabalho. Mora aqui, e não em `fronteira-server`, porque o
 * envio (`send-message.ts`) também a usa e os testes dele substituem
 * `fronteira-server` por um dublê.
 */
export type RegraDaFronteira = "snapshot" | "caso";
export function regraDaFronteiraDoJob(kind: string | null | undefined): RegraDaFronteira {
  return kind === "case_reply_turn" ? "caso" : "snapshot";
}

export function assertCurrentServiceBoundary(
  expected: ServiceBoundary | null,
  current: CurrentServiceBoundary | null,
  regra: RegraDaFronteira = "snapshot",
): void {
  if (regra === "caso") {
    if (motivoDoCasoForaDaFronteira(expected, current) !== null) throw new StaleServiceBoundaryError();
    return;
  }
  if (
    !expected ||
    !current ||
    (expected.demanda_id !== null && !Number.isSafeInteger(expected.demanda_revision)) ||
    (current.demanda_id !== null && !Number.isSafeInteger(current.demanda_revision)) ||
    ["closed", "resolved", "archived"].includes(current.status) ||
    current.demanda_fechada_em ||
    expected.organization_id !== current.organization_id ||
    expected.contact_id !== current.contact_id ||
    expected.conversation_id !== current.conversation_id ||
    expected.service_revision !== current.service_revision ||
    demandaTrocou(expected, current)
  ) {
    throw new StaleServiceBoundaryError();
  }
}
export function parseServiceBoundary(value: unknown): ServiceBoundary | null {
  if (!value || typeof value !== "object") return null;
  const b = value as Record<string, unknown>;
  if (
    typeof b.organization_id !== "string" ||
    typeof b.contact_id !== "string" ||
    typeof b.conversation_id !== "string" ||
    !Number.isSafeInteger(b.service_revision) ||
    Number(b.service_revision) < 1 ||
    !(b.demanda_id === null || typeof b.demanda_id === "string") ||
    !(b.demanda_revision === null || Number.isSafeInteger(b.demanda_revision))
  )
    return null;
  return b as unknown as ServiceBoundary;
}
