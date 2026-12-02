import { guardServiceEffect } from "@/lib/atendimento/fronteira-server";
import { randomUUID } from "node:crypto";
import type { Json } from "@/lib/database.types";
/**
 * A REGRA de marcar, remarcar e cancelar — fora da rota, de propósito.
 *
 * ⚠️ UMA FERRAMENTA MCP NÃO CHAMA ROTA NEXT. Não há `request`, não há cookie, e
 * a rota devolve `Response` em vez de dado. Por isso este repo tem o padrão do
 * `_handler` — messages, conversations, contacts, leads e pipelines já o usam: a
 * regra mora aqui, e a ROTA e a TOOL chamam a mesma função. A agenda era a
 * exceção, com a regra inline na rota, e por isso as três ferramentas de escrita
 * do agente não tinham o que embrulhar.
 *
 * ⚠️ A ORGANIZAÇÃO ENTRA POR PARÂMETRO (`ctx.organization_id`), nunca resolvida
 * aqui. Quem chama é que sabe de onde ela vem: a rota tira do cookie validado, a
 * tool tira do contexto do agente. Se este arquivo lesse cookie, deixaria de
 * servir à tool — que é o motivo de ele existir.
 *
 * ⚠️ E O `organization_id` VAI EM TODA QUERY. Pelo MCP o client é service-role e
 * a RLS não vale: sem o filtro explícito, a leitura entregaria ao modelo
 * compromisso de outra organização — e ler não devolve erro, então nada
 * quebraria; o agente só passaria a "saber" coisas que não são da casa dele.
 *
 * A recusa sai como `ApiError`: a rota a traduz em `fail()`, a tool a traduz
 * para o modelo, e nenhum dos dois reimplementa a decisão.
 */
import {
  payloadDoAviso,
  type RecorteDoCompromisso,
  type TipoDoAtendimento,
} from "@/lib/agenda/aviso-do-compromisso";
import { coletaOQueOcupa, horariosLivresDaOrg, resolverDuracaoDoTipo } from "@/lib/agenda/consulta";
import {
  DURACAO_MAXIMA_MIN,
  DURACAO_MINIMA_MIN,
  duracaoDoBloco,
  duracaoEscolhidaValida,
} from "@/lib/agenda/duracao-escolhida";
import { colide, type Slot } from "@/lib/agenda/horarios-livres";
import { lerJornadaDoBanco } from "@/lib/agenda/jornada";
import { atendeOProcedimento, unidadesDaJornada } from "@/lib/agenda/marcacao-simples";
import { diaLocalISO } from "@/lib/agenda/fuso";
import { leadAtivoDoContato } from "@/lib/agenda/lead-ativo-do-contato";
import { registrarPresencaConfirmada } from "@/lib/agenda/confirmacao-do-lembrete";
import { registrarChegada, registrarEmAtendimento } from "@/lib/agenda/chegada-na-recepcao";
import { idsForaDaOrg } from "@/lib/tenancy/pertence-a-org";
import {
  atividadeDaTransicao,
  autorParaTimeline,
  gatilhoDaTransicao,
  type SituacaoAnterior,
  type Transicao,
} from "@/lib/agenda/laco";
import {
  ALVO_DE_VINCULO_DO_AGENDAMENTO,
  type CanalDaMarcacao,
  ENTIDADE_DO_AGENDAMENTO,
  type QuemConverteu,
  NOME_GENERICO_DO_TIPO,
  type OrigemDaConfirmacaoDoPaciente,
  VINCULO_DE_AGENDAMENTO,
} from "@/lib/agenda/tipos";
import { ApiError } from "@/lib/api/types";
import { comIdempotencia, hashDoCorpo } from "@/lib/api/idempotency";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import { emitLeadActivity } from "@/lib/leads/activity-emitter";
import { registraFalhaDeAtividade } from "@/lib/leads/activity-write-failure";
import { leadParaEspelharNaAgenda, moverLeadParaEtapaDeAgendamento } from "@/lib/leads/appointment-stage-move";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

type SB = SupabaseClient;

/** A recusa da coleta vira código de wire — um mapa, não `if` espalhado. */
const CODIGO_DA_RECUSA = {
  tipo_desconhecido: { status: 404, code: "not_found" },
  tipo_desativado: { status: 422, code: "agenda_tipo_desativado" },
  servico_sem_duracao: { status: 422, code: "agenda_servico_sem_duracao" },
  sem_responsavel: { status: 422, code: "agenda_sem_responsavel" },
  jornada_mal_configurada: { status: 422, code: "agenda_disponibilidade_invalida" },
  erro_interno: { status: 500, code: "internal_error" },
} as const;

export interface MarcarInput {
  event_type_id: string;
  starts_at: string;
  unit_id?: string;
  owner_user_id?: string;
  contact_id?: string;
  conversation_id?: string;
  title?: string;
  notes?: string;
  /**
   * Observação do compromisso, o `description` do calendário externo (porte
   * do upstream #1123). Distinto de `notes`, que é anotação interna.
   */
  description?: string;
  /**
   * Endereço/local DESTE compromisso. Ausente herda o do tipo; `""` grava
   * vazio: quem apagou o que o tipo sugeria quis apagar, não herdar de novo.
   */
  location_details?: string;
  /**
   * Convidado externo, digitado na tela. `""` limpa; ausente não mexe.
   *
   * NÃO é `contact_id`, e a distinção é o motivo de a coluna existir: o contato
   * é quem recebe o atendimento, e quem precisa entrar na sala pode ser outra
   * pessoa. Quem transforma isto em convite do Google é o worker de push.
   */
  guest_email?: string;
  /**
   * A duração DESTE atendimento, em minutos (porte do upstream #3714) —
   * ausente, a do tipo. Vira o `ends_at`; fora de 5…1440 é recusa nomeada, não
   * troca silenciosa pelo padrão. A ferramenta da IA não manda este campo.
   */
  duration_minutes?: number;
  /**
   * Como a equipe marcou: mensagem ou ligação (migration 0417, base do bônus
   * por comparecimento). Só vale quando quem marca é pessoa; da IA é ignorado.
   */
  booking_channel?: CanalDaMarcacao;
  /**
   * Quem converteu o lead (migration 0422): pessoa da equipe (`user`, com
   * `converted_by_user_id`) ou a IA (`ai`). Ausente = quem está marcando.
   * `null` = não houve conversão (paciente antigo, 27/11/2026): as duas colunas
   * ficam nulas. Da IA, é sempre `ai`.
   */
  converted_by_kind?: QuemConverteu | null;
  converted_by_user_id?: string;
}

export interface AlterarInput {
  id: string;
  revision?: number;
  outcome_message_id?: string;
  confirmation_next_at?: string;
  starts_at?: string;
  /**
   * A duração nova, em minutos. Sozinha, só o fim muda (a borda do card na
   * grade): não é remarcação. Com `starts_at`, é o comprimento do bloco no
   * horário novo. Ausente = o comprimento que o bloco já tem (porte de
   * melgarafael/DeskcommCRM#5082).
   */
  duration_minutes?: number;
  status?: "confirmed" | "completed" | "no_show";
  notes?: string;
  /** Igual ao de `MarcarInput`: `""` desconvida, ausente não mexe. */
  guest_email?: string;
  /** Correção do canal da marcação (só pessoa). Não é remarcação nem muda a revisão. */
  booking_channel?: CanalDaMarcacao;
  /**
   * "Paciente confirmou" (migration 0441): a recepção marca que o paciente
   * confirmou a presença, por exemplo por telefone. Ação própria: vem só com
   * `id` e `revision` (a rota recusa misturar), e não muda status nem horário.
   */
  patient_confirmed?: true;
  /**
   * "Chegou" (migration 0447): a recepção marca (true) ou desfaz (false) a chegada
   * do paciente. Ação própria, como `patient_confirmed`: vem só com `id` e `revision`.
   */
  arrived?: boolean;
}

export interface CancelarInput {
  id: string;
  revision?: number;
  reason: string;
}

const ENDPOINT_IDEMPOTENCIA_AGENDA = "/api/v1/agenda/agendamentos";

/**
 * Marcar é idempotente (porte do upstream melgarafael/DeskcommCRM#1735,
 * contribuição de @lucasa15): a IA que repete a chamada da tool, ou o cliente
 * que reenvia o POST com a mesma `Idempotency-Key`, recebe o compromisso já
 * criado em vez de um segundo (ou de um 409 de horário ocupado por ele mesmo).
 *
 * A chave vem do header (REST/MCP externo) ou, no runtime do agente, do job de
 * origem mais o hash do pedido: duas intenções diferentes no mesmo job seguem
 * criando dois compromissos. Sem nenhuma das duas, nada muda.
 *
 * Limite conhecido: o helper do fork grava o recibo DEPOIS do efeito, então
 * duas chamadas SIMULTÂNEAS com a mesma chave ainda não são barradas (ver
 * `lib/api/idempotency.ts`). O caso medido, retry em sequência, é coberto.
 */
export async function marcarAgendamentoHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: MarcarInput,
): Promise<Record<string, unknown>> {
  const chave =
    ctx.idempotencyKey ??
    (ctx.sourceJobId ? `agent-job:${ctx.sourceJobId}:${hashDoCorpo(input)}` : null);
  if (chave === null) return executarCriacaoDeAgendamento(supabase, ctx, input);

  const desfecho = await comIdempotencia({
    db: supabase,
    organizationId: ctx.organization_id,
    endpoint: ENDPOINT_IDEMPOTENCIA_AGENDA,
    chave,
    corpo: input,
    executar: async () => ({
      resposta: await executarCriacaoDeAgendamento(supabase, ctx, input),
      status: 201,
    }),
  });
  if (desfecho.tipo === "conflito") {
    throw new ApiError(
      409,
      "idempotency_conflict",
      undefined,
      ctx.requestId,
      "Esta chave de idempotência já foi usada com outro conteúdo.",
    );
  }
  return desfecho.resposta;
}

async function executarCriacaoDeAgendamento(
  supabase: SB,
  ctx: HandlerCtx,
  input: MarcarInput,
): Promise<Record<string, unknown>> {
  const inicio = new Date(input.starts_at);

  if (input.duration_minutes !== undefined && !duracaoEscolhidaValida(input.duration_minutes)) {
    throw new ApiError(
      422,
      "agenda_duracao_invalida",
      undefined,
      ctx.requestId,
      `A duração precisa ser um número inteiro de minutos entre ${DURACAO_MINIMA_MIN} e ${DURACAO_MAXIMA_MIN}.`,
    );
  }

  const { data: tipo, error: erroTipo } = await supabase
    .from("calendar_event_types")
    .select(
      "id, name, is_active, duration_minutes, catalog_product_id, default_owner_user_id, requires_confirmation, location_kind, location_details, required_room_kind, requires_patient",
    )
    .eq("organization_id", ctx.organization_id)
    .eq("id", input.event_type_id)
    .maybeSingle();
  if (erroTipo) throw new ApiError(500, "internal_error", undefined, ctx.requestId, erroTipo.message);
  if (!tipo) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Tipo de agendamento não encontrado.");
  }
  if (!tipo.is_active) {
    throw new ApiError(422, "agenda_tipo_desativado", undefined, ctx.requestId, `"${tipo.name}" está desativado.`);
  }

  // Consulta sem paciente vira "Paciente não informado" no Prontuário (0411).
  // Aqui, e não na tela: tela, REST e ferramenta da IA passam por este handler.
  if (tipo.requires_patient && !input.contact_id) {
    throw new ApiError(
      422,
      "patient_required",
      undefined,
      ctx.requestId,
      "Escolha o paciente para marcar uma consulta.",
    );
  }

  const donoId = input.owner_user_id ?? tipo.default_owner_user_id;
  if (!donoId) {
    throw new ApiError(
      422,
      "agenda_sem_responsavel",
      undefined,
      ctx.requestId,
      `"${tipo.name}" não tem responsável definido, e sem responsável não há agenda.`,
    );
  }

  // O PROCEDIMENTO É DO PROFISSIONAL: tipo com dono só se marca na agenda do
  // dono; sem dono, na de qualquer um. A tela já não oferece o de outro
  // (`procedimentosDoProfissional`); a recusa aqui vale para a REST e a IA, que
  // passam pelo mesmo handler. Remarcar não passa por aqui (não troca dono nem tipo).
  if (input.owner_user_id && !atendeOProcedimento(tipo.default_owner_user_id, input.owner_user_id)) {
    throw new ApiError(
      422,
      "agenda_procedimento_de_outro_profissional",
      undefined,
      ctx.requestId,
      `"${tipo.name}" não está cadastrado para este profissional. Escolha um procedimento dele.`,
    );
  }
  if (input.unit_id) await exigeUnidadeDaJornada(supabase, ctx, donoId, input.unit_id, input.starts_at);
  const conversao = await quemConverteu(supabase, ctx, input);

  // O `contact_id` É INPUT EXTERNO E PRECISA SER RESOLVIDO, não repassado.
  //
  // ⚠️ Ele atravessava a borda cru: `lib/mcp/tools/agendamento.ts:259` aceita
  // `z.string().uuid()` livre do modelo, e o INSERT abaixo o gravava sem
  // perguntar de quem é. Este handler roda com service role e filtra
  // `organization_id` em toda query — `contact_id` era o ÚNICO campo de entrada
  // que não era resolvido. Pela rota HTTP bastava um `agent` da org A.
  //
  // Hoje não vaza PII (a tela lê contatos com a sessão do usuário, sob RLS, e
  // volta nulo) e não permite enumerar (o par 201/404 só confirma um uuid que
  // quem chamou já tem). O que preocupa é o DEPOIS: o cabeçalho da migration
  // 0177 diz que `contact_id` é "quem recebe o LEMBRETE". No dia em que o worker
  // de lembrete nascer, esta linha vira a organização A mandando WhatsApp para o
  // cliente da B — e `on delete restrict` faz a linha ficar presa numa org que
  // não a enxerga nem consegue soltá-la.
  //
  // O molde é o de `app/api/v1/messages/_handler.ts:333` — resolver contra a org
  // e recusar com 404, sem dizer se o id existe noutro lugar.
  if (input.contact_id) {
    const { data: contato, error: erroContato } = await supabase
      .from("contacts")
      .select("id")
      .eq("id", input.contact_id)
      .eq("organization_id", ctx.organization_id)
      .maybeSingle();
    if (erroContato) {
      throw new ApiError(500, "internal_error", undefined, ctx.requestId, erroContato.message);
    }
    if (!contato) {
      throw new ApiError(404, "not_found", undefined, ctx.requestId, "Contato não encontrado.");
    }
  }

  // B4: mesma borda do `contact_id` acima — a FK aceita conversa de outra org.
  const conversasFora = await idsForaDaOrg(supabase, ctx.organization_id, "conversations", [input.conversation_id]);
  if (conversasFora === null) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, "Falha ao conferir a conversa.");
  }
  if (conversasFora.length > 0) {
    throw new ApiError(422, "validation_failed", undefined, ctx.requestId, "Conversa não encontrada nesta organização.");
  }

  let produto: { appointment_duration_minutes: number | null } | null = null;
  if (tipo.catalog_product_id) {
    const { data, error } = await supabase
      .from("catalog_products")
      .select("appointment_duration_minutes")
      .eq("organization_id", ctx.organization_id)
      .eq("id", tipo.catalog_product_id)
      .maybeSingle();
    if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
    produto = data;
  }
  const duracaoDoTipo = resolverDuracaoDoTipo(tipo, produto);
  if (duracaoDoTipo === null) {
    throw new ApiError(
      422,
      "agenda_servico_sem_duracao",
      undefined,
      ctx.requestId,
      `O serviço vinculado a "${tipo.name}" não tem duração de agenda configurada no catálogo.`,
    );
  }
  // A duração ESCOLHIDA na marcação manda; sem ela, a do tipo (upstream #3714).
  const duracaoMin = input.duration_minutes ?? duracaoDoTipo;
  const fim = new Date(inicio.getTime() + duracaoMin * 60_000);
  const consulta = await exigeHorarioLivre(supabase, ctx, {
    eventTypeId: tipo.id,
    donoId,
    inicio,
    fim,
    duracaoMin,
    unitId: input.unit_id ?? null,
  });
  const unitId =
    input.unit_id ??
    (tipo.required_room_kind ? await unidadeDaJornada(supabase, ctx, inicio, consulta.slots) : null);

  const booking = tipo.location_kind === "google_meet" ? ctx.meetingBooking : undefined;
  if (booking && (booking.boundary.organization_id !== ctx.organization_id || booking.boundary.contact_id !== input.contact_id || ctx.actor.type !== "ai_agent")) {
    throw new ApiError(403,"forbidden",undefined,ctx.requestId,"A conversa deste atendimento mudou.");
  }
  const delivery = booking ? { state:"waiting_for_link",generation:randomUUID(),service_boundary:booking.boundary,source_operation_id:booking.sourceJobId,
    booking_claim:booking.claim,authorized_by:{kind:ctx.actor.type,id:ctx.actor.id} } : {state:"none"};
  // A consulta da agenda pode esperar rede: revalida o turno da IA antes de gravar (#2541).
  await guardServiceEffect();
  const { data: criado, error: erroInsert } = await supabase
    .from("calendar_appointments")
    .insert({
      organization_id: ctx.organization_id,
      event_type_id: tipo.id,
      title: input.title ?? tipo.name,
      starts_at: inicio.toISOString(),
      ends_at: fim.toISOString(),
      duration_minutes_snapshot: duracaoMin,
      unit_id: unitId,
      // O fuso do compromisso é campo de primeira classe: é o da JORNADA, onde
      // o horário foi decidido, e ele viaja até o lembrete (ACHADO 09).
      time_zone: consulta.fusoDaRegra,
      status: tipo.requires_confirmation ? "pending" : "confirmed",
      owner_user_id: donoId,
      contact_id: input.contact_id ?? null,
      conversation_id: booking?.boundary.conversation_id ?? input.conversation_id ?? null,
      meeting_delivery: delivery as unknown as Json,
      location_kind: tipo.location_kind,
      location_details:
        input.location_details !== undefined
          ? input.location_details.trim() || null
          : tipo.location_details,
      description: input.description !== undefined ? input.description.trim() || null : null,
      notes: input.notes ?? null,
      // `|| null` e não `?? null`: a rota deixa passar `""` (o campo limpo na
      // tela), e string vazia gravada seria um convidado sem e-mail — que faz o
      // Google recusar o EVENTO INTEIRO, não só o convidado.
      guest_email: input.guest_email || null,
      created_by_kind: autorParaCriacao(ctx.actor),
      created_by_user_id: ctx.actor.type === "user" ? ctx.actor.id : null,
      // Canal só de pessoa: consulta marcada pela IA não entra no bônus.
      booking_channel: ctx.actor.type === "user" ? (input.booking_channel ?? null) : null,
      converted_by_kind: conversao.kind,
      converted_by_user_id: conversao.userId,
      source: ctx.actor.type === "user" ? "ui" : "mcp",
    })
    .select("id, starts_at, ends_at, status, time_zone, revision, meeting_state, meeting_url")
    .single();
  if (erroInsert) {
    const recurso = erroInsert.message.match(/agenda_(unidade_obrigatoria|sem_sala_compativel|sala_incompativel|sala_ocupada|capacidade_excedida)/)?.[0];
    if (recurso) throw new ApiError(409, recurso, undefined, ctx.requestId, erroInsert.message);
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, erroInsert.message);
  }

  const transicao: Transicao = criado.status === "pending" ? "pending" : "confirmed";
  await fecharOLaco(supabase, ctx, {
    appointmentId: criado.id,
    contactId: input.contact_id ?? null,
    atividade: atividadeDaTransicao(null, transicao),
    gatilho: gatilhoDaTransicao(null, transicao),
    transicao,
    fusoDoCompromisso: criado.time_zone,
    nomeDoTipo: tipo.name,
  });

  void audit({
    action: "agenda.appointment_created",
    actorUserId: ctx.actor.type === "user" ? ctx.actor.id : null,
    organizationId: ctx.organization_id,
    resourceType: "calendar_appointment",
    resourceId: criado.id,
    requestId: ctx.requestId,
    metadata: {
      event_type_id: tipo.id,
      owner_user_id: donoId,
      time_zone: criado.time_zone,
      booking_channel: ctx.actor.type === "user" ? (input.booking_channel ?? null) : null,
      converted_by_kind: conversao.kind,
      converted_by_user_id: conversao.userId,
    },
  });

  return criado as Record<string, unknown>;
}

/**
 * ⚠️ REMARCAR NÃO É CANCELAR MAIS CRIAR — é a MESMA linha mudando de horário.
 *
 * 1. A TIMELINE conta a história certa. Cancelar+criar emitiria
 *    `appointment_cancelled` seguido de `appointment_scheduled`: duas linhas
 *    dizendo que o cliente desistiu e voltou, quando ele só mudou de horário.
 * 2. O ESPELHO NO GOOGLE é atualizado, não destruído e refeito — recriar exigiria
 *    casar o evento antigo lá fora, e casar por janela de horário erra nos dois
 *    sentidos (barrado até haver identificador próprio no espelho).
 * 3. O `id` que o cliente já recebeu continua valendo.
 *
 * `rescheduled_from_id` fica VAZIO: ele é do fluxo em que a remarcação gera
 * compromisso NOVO (auto-agendamento), que não existe. Usá-lo aqui seria
 * inventar encadeamento onde há uma linha só.
 */
export async function alterarAgendamentoHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: AlterarInput,
): Promise<Record<string, unknown>> {
  if (input.patient_confirmed) return pacienteConfirmouPelaEquipe(supabase, ctx, input.id, input.revision);
  if (input.arrived !== undefined) return chegadaPelaRecepcao(supabase, ctx, input.id, input.revision, input.arrived);

  const atual = await exigeAgendamento(supabase, ctx, input.id, [
    "id",
    "revision",
    "event_type_id",
    "owner_user_id",
    "contact_id",
    "starts_at",
    // Remarcar PRESERVA o comprimento do bloco (upstream #3714): sem `ends_at`
    // um atendimento de 90 minutos voltava a ter a duração do tipo no arrasto.
    "ends_at",
    "status",
    "time_zone",
  ]);

  if (input.revision !== undefined && input.revision !== Number(atual.revision)) throw new ApiError(409,"conflict",undefined,ctx.requestId,"O compromisso mudou. Recarregue antes de confirmar.");
  if (atual.status === "cancelled") {
    throw new ApiError(
      422,
      "agenda_ja_cancelado",
      undefined,
      ctx.requestId,
      "Este agendamento foi cancelado. Marque um novo em vez de reabrir este.",
    );
  }

  const mudanca: Record<string, unknown> = {};
  if (input.status === "completed" || input.status === "no_show") {
    if (ctx.actor.type !== "user") throw new ApiError(403,"forbidden",undefined,ctx.requestId,"Peça à equipe para confirmar a presença no compromisso. Uma interpretação de texto não registra o fato.");
    if (input.outcome_message_id) mudanca.outcome_message_id=input.outcome_message_id;
  }
  if(input.confirmation_next_at) mudanca.confirmation_next_at=input.confirmation_next_at;
  if (input.notes !== undefined) mudanca.notes = input.notes;
  // Trocar SÓ o convidado não é remarcação nem mudança de situação, então não
  // produz `transicao` — e não deveria: a timeline do lead não ganha notícia
  // por causa de um e-mail digitado. Quem leva a mudança ao Google é a coluna
  // gerada `needs_google_push` (migration 0225), que compara a revisão
  // publicável com o último aceite; notes e metadata não criam intenção.
  if (input.guest_email !== undefined) mudanca.guest_email = input.guest_email || null;
  let transicao: Transicao | null = null;

  if (input.duration_minutes !== undefined && !duracaoEscolhidaValida(input.duration_minutes)) {
    throw new ApiError(
      422,
      "agenda_duracao_invalida",
      undefined,
      ctx.requestId,
      `A duração precisa ser um número inteiro de minutos entre ${DURACAO_MINIMA_MIN} e ${DURACAO_MAXIMA_MIN}.`,
    );
  }

  // REMARCAR (início novo) E MUDAR O TEMPO (duração nova) são a mesma pergunta:
  // quanto do horário o compromisso ocupa, a partir de quando (porte de
  // melgarafael/DeskcommCRM#5082). Sem `duration_minutes`, o comprimento que o
  // bloco já tem viaja com o horário, como antes.
  if (input.starts_at || input.duration_minutes !== undefined) {
    const novoInicio = input.starts_at ? new Date(input.starts_at) : new Date(atual.starts_at as string);
    const { data: tipo } = await supabase
      .from("calendar_event_types")
      .select("id, duration_minutes")
      .eq("organization_id", ctx.organization_id)
      .eq("id", (atual.event_type_id as string | null) ?? "")
      .maybeSingle();
    if (!tipo) {
      throw new ApiError(404, "not_found", undefined, ctx.requestId, "O tipo deste agendamento não existe mais.");
    }

    const duracaoAtualMin = duracaoDoBloco(
      atual.starts_at as string,
      atual.ends_at as string | null,
      Number(tipo.duration_minutes),
    );
    // A escolha da tela vence o que o bloco tinha; ausente, o bloco é a régua.
    const duracaoDoBlocoMin = input.duration_minutes ?? duracaoAtualMin;
    const novoFim = new Date(novoInicio.getTime() + duracaoDoBlocoMin * 60_000);
    // ⚠️ O PRÓPRIO COMPROMISSO OCUPA O HORÁRIO DELE. Remarcar para o mesmo
    // instante, com o mesmo comprimento, é no-op — sem esta guarda ele se veria
    // como conflito e recusaria a si mesmo.
    const mesmoHorario = new Date(atual.starts_at as string).getTime() === novoInicio.getTime();
    const mesmaDuracao = duracaoDoBlocoMin === duracaoAtualMin;
    if (!mesmoHorario || !mesmaDuracao) {
      // Mudar o tempo para um fim que já passou não muda agenda nenhuma: é
      // reescrever o histórico do atendimento.
      if (!input.starts_at && novoFim.getTime() <= Date.now()) {
        throw new ApiError(
          422,
          "agenda_horario_passado",
          undefined,
          ctx.requestId,
          "O novo fim deste compromisso já passou. Escolha um fim depois de agora.",
        );
      }
      // REMARCAR segue a mesma assimetria de marcar (`exigeHorarioLivre`): a
      // pessoa que combinou o encaixe por fora da grade precisa poder movê-lo
      // também, senão o compromisso nasce possível e fica preso.
      const consulta = await exigeHorarioLivre(supabase, ctx, {
        eventTypeId: tipo.id,
        donoId: atual.owner_user_id as string,
        inicio: novoInicio,
        fim: novoFim,
        duracaoMin: duracaoDoBlocoMin,
        ignorarAgendamentoId: atual.id as string,
      });
      // O INÍCIO só é reescrito quando o pedido trouxe início: mudar só o
      // tempo não é remarcação (nem aviso, nem notícia na timeline).
      if (input.starts_at) {
        mudanca.starts_at = novoInicio.toISOString();
        mudanca.time_zone = consulta.fusoDaRegra;
        transicao = "rescheduled";
      }
      mudanca.ends_at = novoFim.toISOString();
    }
  }

  if (input.status && input.status !== atual.status) {
    // ⚠️ DESFECHO É SOBRE O PASSADO. `completed` e `no_show` respondem "o que
    // aconteceu?", e num compromisso que ainda não começou não aconteceu nada.
    //
    // Isto não era guardado, e o buraco ficou barato enquanto só gente marcava
    // pela tela — os botões Realizado/Faltou vivem no histórico. Deixa de ser
    // barato agora que `crm_set_appointment_outcome` põe a mesma escrita na mão
    // de um modelo, que decide por texto e não por onde clicou.
    //
    // O dano do `no_show` prematuro é concreto e não é só um registro errado:
    // `no_show` está em `LIBERAM_O_HORARIO` (`lib/agenda/ocupados.ts`), então
    // ele DEVOLVE ao pool um horário que o cliente ainda espera. Outro cliente
    // pega, e os dois aparecem na mesma hora.
    //
    // O `completed` prematuro tem outro dano: grava `appointment_completed` na
    // timeline e some com os botões da tela, tirando de quem atendeu a chance de
    // registrar o que de fato aconteceu.
    //
    // A guarda é AQUI, no handler, e não na ferramenta: a regra não é sobre quem
    // chama. Recusa de negócio com o código do repo — a tool a traduz em resposta
    // ao modelo, sem derrubar o turno.
    if (
      (input.status === "completed" || input.status === "no_show") &&
      new Date(atual.starts_at as string).getTime() > Date.now()
    ) {
      throw new ApiError(
        422,
        "agenda_ainda_nao_aconteceu",
        undefined,
        ctx.requestId,
        "Este compromisso ainda não começou — não dá para registrar se a pessoa veio ou faltou. " +
          "Se ela avisou que não vem, desmarque em vez de registrar falta.",
      );
    }
    mudanca.status = input.status;
    // Remarcar vence: se vieram os dois, a notícia da timeline é a remarcação.
    transicao = transicao ?? input.status;
  }

  // O canal é dado do bônus, não do compromisso: não passa pelo núcleo de
  // revisão (`fn_appointment_change`), não cancela acompanhamento nem vai ao
  // Google. UPDATE pela sessão (RLS `calendar_appointments_update`), org filtrada.
  let canalCorrigido = false;
  if (input.booking_channel !== undefined && ctx.actor.type === "user") {
    await guardServiceEffect();
    const { error } = await supabase
      .from("calendar_appointments")
      .update({ booking_channel: input.booking_channel })
      .eq("organization_id", ctx.organization_id)
      .eq("id", atual.id as string);
    if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
    canalCorrigido = true;
    void audit({
      action: "agenda.appointment_updated",
      actorUserId: ctx.actor.id,
      organizationId: ctx.organization_id,
      resourceType: "calendar_appointment",
      resourceId: input.id,
      requestId: ctx.requestId,
      metadata: { booking_channel: input.booking_channel },
    });
  }

  if (Object.keys(mudanca).length === 0) {
    return canalCorrigido ? { id: atual.id, booking_channel: input.booking_channel } : { id: atual.id, inalterado: true };
  }

  const salvo = await alteraComRevisao(supabase,ctx,input.id,input.revision ?? Number(atual.revision),mudanca);

  if (transicao) {
    await fecharOLaco(supabase, ctx, {
      appointmentId: atual.id as string,
      contactId: (atual.contact_id as string | null) ?? null,
      atividade: atividadeDaTransicao(atual.status as SituacaoAnterior, transicao),
      gatilho: gatilhoDaTransicao(atual.status as SituacaoAnterior, transicao),
      transicao,
      fusoDoCompromisso: String(salvo.time_zone),
      nomeDoTipo: await nomeDoTipoDoCompromisso(supabase, ctx, atual.event_type_id as string | null),
      outcome: {revision:salvo.revision,source_kind:salvo.outcome_source_kind,message_id:salvo.outcome_message_id,recorded_at:salvo.outcome_recorded_at},
    });

    void audit({action: transicao === "rescheduled" ? "agenda.appointment_rescheduled" : transicao === "completed" || transicao === "no_show" ? "agenda.appointment_outcome_recorded" : "agenda.appointment_updated",
      actorUserId:ctx.actor.type === "user" ? ctx.actor.id : null,organizationId:ctx.organization_id,
      resourceType:"calendar_appointment",resourceId:input.id,requestId:ctx.requestId,
      metadata:{status:salvo.status,revision:salvo.revision,outcome_source_kind:salvo.outcome_source_kind,outcome_message_id:salvo.outcome_message_id}});

  }

  if (!transicao) void audit({action:"agenda.appointment_updated",actorUserId:ctx.actor.type==="user"?ctx.actor.id:null,
    organizationId:ctx.organization_id,resourceType:"calendar_appointment",resourceId:input.id,requestId:ctx.requestId,
    metadata:{revision:salvo.revision,confirmation_next_at:salvo.confirmation_next_at}});
  return salvo as Record<string, unknown>;
}

/**
 * Uma marca da recepção que o BANCO grava: "Paciente confirmou" (0441) e
 * "Chegou" (0447). As duas funções NÃO recebem a organização e só
 * `service_role` as executa; ao desfazer o "Chegou", a 0447 não confere nem
 * organização nem pessoa. Por isso a ordem daqui É a guarda de isolamento entre
 * organizações, e mora num lugar só: primeiro o compromisso é lido pela SESSÃO
 * com a organização do contexto (cookie validado, nunca o corpo) — outra
 * organização é 404 e a função nem é chamada —, e só então ela roda pelo client
 * de serviço.
 *
 * Quem decide se a marca cabe (situação, dia, revisão) é o banco. A revisão vem
 * do pedido: se o compromisso foi remarcado depois que a recepção abriu o
 * painel, a marca não cai no horário novo.
 */
async function marcaDaRecepcaoPeloBanco(
  supabase: SB,
  ctx: HandlerCtx,
  id: string,
  revision: number | undefined,
  m: {
    /** Completa "Só alguém da equipe marca que …". */
    oQue: string;
    funcao: "fn_appointment_patient_confirm" | "fn_appointment_arrival";
    /** Os argumentos próprios da função, além de compromisso, revisão e pessoa. */
    args: Record<string, unknown>;
    naoSeAplica: { codigo: string; mensagem: string };
    /** Desfechos que gravaram agora (rodam `efeito`) e os que já estavam gravados (`ja_estava`). */
    gravou: readonly string[];
    jaEstava: readonly string[];
    efeito: (contactId: string) => Promise<void>;
    campos: string[];
  },
): Promise<Record<string, unknown>> {
  if (ctx.actor.type !== "user") {
    throw new ApiError(403, "forbidden", undefined, ctx.requestId, `Só alguém da equipe marca que ${m.oQue}.`);
  }
  if (revision === undefined) {
    throw new ApiError(422, "validation_failed", undefined, ctx.requestId, "Informe a revisão do compromisso.");
  }
  const naoSeAplica = () => new ApiError(409, m.naoSeAplica.codigo, undefined, ctx.requestId, m.naoSeAplica.mensagem);

  const atual = await exigeAgendamento(supabase, ctx, id, ["id", "contact_id"]);
  if (!atual.contact_id) throw naoSeAplica();

  await guardServiceEffect();
  const { data, error } = await createAdminClient().rpc(m.funcao, {
    p_appointment_id: id,
    p_expected_revision: revision,
    p_user_id: ctx.actor.id,
    ...m.args,
  });
  if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  const desfecho = data as string;
  if (desfecho === "nao_se_aplica") throw naoSeAplica();

  // Os efeitos ANTES da releitura: se ela falhar, a marca já gravada não fica
  // sem auditoria nem timeline (o retry cairia num `ja_*`, que não grava).
  if (m.gravou.includes(desfecho)) await m.efeito(atual.contact_id as string);
  const salvo = await exigeAgendamento(supabase, ctx, id, m.campos);
  return m.jaEstava.includes(desfecho) ? { ...salvo, ja_estava: true } : salvo;
}

/**
 * "Paciente confirmou", marcado pela equipe (migration 0441, decisão 8 da spec).
 * O banco recusa o que não está `confirmed`, já começou ou mudou de revisão. A
 * chave "Pedir confirmação no lembrete" do tipo não é consultada: o botão vale
 * com ela desligada.
 */
function pacienteConfirmouPelaEquipe(supabase: SB, ctx: HandlerCtx, id: string, revision: number | undefined) {
  return marcaDaRecepcaoPeloBanco(supabase, ctx, id, revision, {
    oQue: "o paciente confirmou",
    funcao: "fn_appointment_patient_confirm",
    args: { p_source: "equipe" satisfies OrigemDaConfirmacaoDoPaciente, p_message_id: null },
    naoSeAplica: {
      codigo: "appointment_patient_confirmation_not_applicable",
      mensagem:
        "Não dá para marcar a presença: o compromisso precisa ter paciente, estar Agendado, ainda não ter começado " +
        "e não ter mudado desde que você o abriu. Recarregue e confira.",
    },
    gravou: ["confirmado"],
    jaEstava: ["ja_confirmado"],
    efeito: (contactId) =>
      registrarPresencaConfirmada(supabase, {
        organizationId: ctx.organization_id,
        appointmentId: id,
        contactId,
        source: "equipe",
        actor: ctx.actor,
        requestId: ctx.requestId,
      }),
    // O id da pessoa fica no detalhe.
    campos: ["id", "revision", "patient_confirmed_at", "patient_confirmed_source"],
  });
}

/**
 * "Chegou" marcado ou desfeito pela recepção (migration 0447). O banco recusa o
 * que não está Agendado, não é de hoje, mudou de revisão ou, ao desfazer, já
 * está "Em atendimento".
 */
function chegadaPelaRecepcao(supabase: SB, ctx: HandlerCtx, id: string, revision: number | undefined, chegou: boolean) {
  return marcaDaRecepcaoPeloBanco(supabase, ctx, id, revision, {
    oQue: "o paciente chegou",
    funcao: "fn_appointment_arrival",
    args: { p_chegou: chegou },
    naoSeAplica: {
      codigo: "appointment_arrival_not_applicable",
      mensagem: chegou
        ? "Não dá para marcar a chegada: o compromisso precisa ter paciente, estar Agendado, ser de hoje e não ter mudado desde que você o abriu. Recarregue e confira."
        : "Não dá para desfazer: o paciente já está em atendimento, ou o compromisso mudou. Recarregue e confira.",
    },
    gravou: ["marcado", "desfeito"],
    jaEstava: ["ja_marcado", "ja_desfeito"],
    efeito: (contactId) =>
      registrarChegada(supabase, {
        organizationId: ctx.organization_id,
        appointmentId: id,
        contactId,
        chegou,
        actor: ctx.actor,
        requestId: ctx.requestId,
      }),
    campos: ["id", "revision", "arrived_at", "arrived_user_id", "attending_at"],
  });
}

/**
 * "Realizado" informado pela integração do prontuário (escopo `agenda:outcome`,
 * migration 0401). Porta estreita de propósito: só `completed`, só compromisso
 * desta organização que já começou, idempotente, e quem informou (token e nome
 * do profissional) vai para a auditoria. Falta, remarcação e cancelamento
 * continuam com a equipe. Quem confere o escopo é a tool MCP antes de chamar.
 */
export async function registrarRealizadoPelaIntegracaoHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: { id: string; apiTokenId: string; performedByName?: string },
): Promise<Record<string, unknown>> {
  if (ctx.actor.type !== "api_token") throw new ApiError(403, "forbidden", undefined, ctx.requestId, "Só a integração do prontuário usa este caminho.");
  const atual = await exigeAgendamento(supabase, ctx, input.id, ["id", "revision", "event_type_id", "contact_id", "starts_at", "status", "time_zone"]);
  if (atual.status === "completed") return { id: atual.id, status: "completed", inalterado: true };
  if (atual.status === "cancelled") throw new ApiError(422, "agenda_ja_cancelado", undefined, ctx.requestId, "Este compromisso foi cancelado; não dá para registrar que aconteceu.");
  if (atual.status === "no_show") throw new ApiError(409, "conflict", undefined, ctx.requestId, "A equipe já registrou falta neste compromisso. Peça para revisarem na Agenda.");
  if (new Date(atual.starts_at as string).getTime() > Date.now()) throw new ApiError(422, "agenda_ainda_nao_aconteceu", undefined, ctx.requestId, "Este compromisso ainda não começou.");

  await guardServiceEffect();
  const { data, error } = await supabase.rpc("fn_appointment_complete_by_integration", { p_org: ctx.organization_id, p_id: input.id, p_revision: Number(atual.revision) });
  if (error) {
    const conflito = error.code === "PT409" || error.code === "40001";
    throw new ApiError(conflito ? 409 : error.code === "P0002" ? 404 : 422, conflito ? "conflict" : error.code === "P0002" ? "not_found" : "validation_failed", undefined, ctx.requestId,
      conflito ? "Este compromisso mudou. Tente de novo." : "Não foi possível registrar que a consulta aconteceu.");
  }
  const salvo = data as Record<string, unknown>;
  await fecharOLaco(supabase, ctx, {
    appointmentId: atual.id as string,
    contactId: (atual.contact_id as string | null) ?? null,
    atividade: atividadeDaTransicao(atual.status as SituacaoAnterior, "completed"),
    gatilho: gatilhoDaTransicao(atual.status as SituacaoAnterior, "completed"),
    transicao: "completed",
    fusoDoCompromisso: String(salvo.time_zone),
    nomeDoTipo: await nomeDoTipoDoCompromisso(supabase, ctx, atual.event_type_id as string | null),
    outcome: { revision: salvo.revision, source_kind: salvo.outcome_source_kind, message_id: null, recorded_at: salvo.outcome_recorded_at },
  });
  void audit({
    action: "agenda.appointment_outcome_recorded",
    actorUserId: null,
    organizationId: ctx.organization_id,
    resourceType: "calendar_appointment",
    resourceId: input.id,
    requestId: ctx.requestId,
    metadata: {
      status: salvo.status,
      revision: salvo.revision,
      outcome_source_kind: salvo.outcome_source_kind,
      via: "integracao_prontuario",
      api_token_id: input.apiTokenId,
      performed_by_name: input.performedByName ?? null,
    },
  });
  return salvo;
}

/**
 * "Em atendimento" informado pela integração do Prontuário (escopo
 * `agenda:outcome`, migration 0447): o profissional clicou "Atender". Só
 * compromisso desta organização com "Chegou". Quem confere o escopo é a tool MCP.
 */
export async function emAtendimentoPelaIntegracaoHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: { id: string; apiTokenId: string },
): Promise<Record<string, unknown>> {
  if (ctx.actor.type !== "api_token") throw new ApiError(403, "forbidden", undefined, ctx.requestId, "Só a integração do prontuário usa este caminho.");
  await exigeAgendamento(supabase, ctx, input.id, ["id"]);
  await guardServiceEffect();
  const { data, error } = await supabase.rpc("fn_appointment_attending", { p_org: ctx.organization_id, p_appointment_id: input.id });
  if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, "Não foi possível marcar Em atendimento.");
  const desfecho = data as "em_atendimento" | "ja_em_atendimento" | "nao_se_aplica";
  if (desfecho === "nao_se_aplica") {
    throw new ApiError(409, "appointment_attending_not_applicable", undefined, ctx.requestId,
      "O paciente não está marcado como chegou neste compromisso, ou o compromisso mudou.");
  }
  if (desfecho === "em_atendimento") {
    registrarEmAtendimento({ organizationId: ctx.organization_id, appointmentId: input.id, apiTokenId: input.apiTokenId, requestId: ctx.requestId });
  }
  return { id: input.id, em_atendimento: true, ...(desfecho === "ja_em_atendimento" ? { ja_estava: true } : {}) };
}

/**
 * Cancela de verdade (status), não apaga a linha: o histórico do que foi marcado
 * e desmarcado é o que deixa o Radar distinguir lead que desistiu de lead que
 * nunca marcou, e o agente não reoferecer o horário que a pessoa recusou.
 *
 * ⚠️ O MOTIVO É OBRIGATÓRIO — é o que a equipe lê ao ver o horário vago. Sem ele,
 * alguém liga para o cliente perguntando o que houve, ou não liga e o lead esfria
 * sem ninguém saber por quê.
 */
export async function cancelarAgendamentoHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: CancelarInput,
  // ⚠️ Quarto argumento, e não campo de `CancelarInput`, de propósito: o input
  // vem do corpo da requisição (REST) ou do modelo (MCP), e nenhum dos dois pode
  // escolher estas opções. Só código de servidor as passa. Hoje o único
  // chamador é o cron `agenda-expira-pendentes`.
  opcoes: {
    /** Recusa (409) se o compromisso não estiver mais neste status. */
    apenasSeStatus?: "pending";
    /** Não emite `appointment.cancelled` para o motor de regras: a expiração
     *  não fala com o cliente, e uma regra de "avise quem foi desmarcado" falaria. */
    semGatilho?: boolean;
  } = {},
): Promise<Record<string, unknown>> {
  const atual = await exigeAgendamento(supabase, ctx, input.id, [
    "id",
    "revision",
    "contact_id",
    "event_type_id",
    "status",
    "time_zone",
  ]);

  // Idempotente: cancelar o que já está cancelado devolve o estado, não erro —
  // quem chamou queria o compromisso desmarcado, e ele está.
  if (input.revision !== undefined && input.revision !== Number(atual.revision)) throw new ApiError(409,"conflict",undefined,ctx.requestId,"O compromisso mudou. Recarregue antes de confirmar.");
  if (atual.status === "cancelled") {
    return { id: atual.id, status: "cancelled", ja_estava: true };
  }
  if (opcoes.apenasSeStatus && atual.status !== opcoes.apenasSeStatus) {
    throw new ApiError(409, "conflict", undefined, ctx.requestId, "O compromisso mudou de situação.");
  }

  const salvo = await alteraComRevisao(supabase,ctx,input.id,input.revision ?? Number(atual.revision),{
    status:"cancelled",cancellation_reason:input.reason,
  });

  await fecharOLaco(supabase, ctx, {
    appointmentId: atual.id as string,
    contactId: (atual.contact_id as string | null) ?? null,
    atividade: atividadeDaTransicao(atual.status as SituacaoAnterior, "cancelled"),
    gatilho: opcoes.semGatilho ? null : gatilhoDaTransicao(atual.status as SituacaoAnterior, "cancelled"),
    transicao: "cancelled",
    fusoDoCompromisso: atual.time_zone as string,
    nomeDoTipo: await nomeDoTipoDoCompromisso(supabase, ctx, atual.event_type_id as string | null),
  });

  void audit({
    action: "agenda.appointment_cancelled",
    actorUserId: ctx.actor.type === "user" ? ctx.actor.id : null,
    organizationId: ctx.organization_id,
    resourceType: "calendar_appointment",
    resourceId: atual.id as string,
    requestId: ctx.requestId,
    metadata: { reason: input.reason },
  });

  return salvo as Record<string, unknown>;
}

export interface ExcluirInput {
  id: string;
  reason: string;
}

/**
 * Exclui o compromisso lançado POR ENGANO ou DE TESTE (migration 0364).
 *
 * Não apaga a linha: ela fica para auditoria, com quem excluiu, quando e por
 * quê, e some de toda tela, relatório e ferramenta da IA. Para compromisso de
 * verdade o caminho é cancelar, que conta a história ao negócio.
 *
 * O banco faz o trabalho numa transação (`fn_appointment_exclude`): cancela pelo
 * mesmo núcleo do cancelar (o Google tira o evento, o horário fica livre, os
 * follow-ups do compromisso fecham) e marca. Quem pode é decidido lá também:
 * gerente ou admin. Aqui sobram o laço da timeline e a auditoria, e o que NÃO se
 * faz: o gatilho `appointment.cancelled` não sai, porque uma regra "avise quem
 * foi desmarcado" falaria com o paciente sobre um horário que nunca existiu.
 */
export async function excluirAgendamentoHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: ExcluirInput,
): Promise<Record<string, unknown>> {
  const atual = await exigeAgendamento(supabase, ctx, input.id, [
    "id",
    "contact_id",
    "event_type_id",
    "status",
    "time_zone",
    "excluded_at",
  ]);
  // Idempotente: excluir o que já foi excluído devolve o estado, sem segunda
  // linha de timeline nem de auditoria.
  if (atual.excluded_at) {
    return { id: atual.id, status: "cancelled", excluded_at: atual.excluded_at, ja_estava: true };
  }

  const { data, error } = await supabase.rpc("fn_appointment_exclude", {
    p_org: ctx.organization_id,
    p_id: input.id,
    p_reason: input.reason,
  });
  if (error) {
    const recusa =
      error.code === "42501"
        ? { status: 403, code: "forbidden", msg: "Só gerente ou admin pode excluir um agendamento." }
        : error.code === "P0002"
          ? { status: 404, code: "not_found", msg: "Agendamento não encontrado." }
          : error.code === "PT409" || error.code === "40001"
            ? { status: 409, code: "conflict", msg: "O compromisso mudou. Recarregue antes de confirmar." }
            : { status: 422, code: "validation_failed", msg: "Não foi possível excluir este agendamento." };
    throw new ApiError(recusa.status, recusa.code, undefined, ctx.requestId, recusa.msg);
  }

  await fecharOLaco(supabase, ctx, {
    appointmentId: atual.id as string,
    contactId: (atual.contact_id as string | null) ?? null,
    atividade: "appointment_excluded",
    gatilho: null,
    transicao: "cancelled",
    fusoDoCompromisso: atual.time_zone as string,
    nomeDoTipo: await nomeDoTipoDoCompromisso(supabase, ctx, atual.event_type_id as string | null),
  });

  void audit({
    action: "agenda.appointment_excluded",
    actorUserId: ctx.actor.type === "user" ? ctx.actor.id : null,
    organizationId: ctx.organization_id,
    resourceType: "calendar_appointment",
    resourceId: atual.id as string,
    requestId: ctx.requestId,
    metadata: { reason: input.reason, status_anterior: atual.status },
  });

  return data as Record<string, unknown>;
}

/** O compromisso, ou 404 — sempre com o filtro de organização. */
/**
 * O NOME DO TIPO DE ATENDIMENTO — lido da linha, nunca digitado aqui.
 *
 * Ele viaja no payload do gatilho de automação (`event.event_type_name`) e é o
 * ÚNICO campo por onde uma regra distingue "Limpeza" de "Avaliação": a linha do
 * compromisso guarda `event_type_id`, um uuid que ninguém digita numa condição.
 * O editor de regras oferece exatamente essa condição ("Tipo de atendimento
 * contém …").
 *
 * ⚠️ ISTO JÁ FOI UM LITERAL, e o literal é o defeito. `alterar` e `cancelar`
 * passavam `"Agendamento"` cravado, então três dos quatro gatilhos
 * (`confirmed`, `rescheduled`, `cancelled`) emitiam sempre a mesma palavra —
 * a condição aparecia na tela, o operador a salvava, e ela não casava nunca.
 * Controle decorativo é pior que controle ausente: a pessoa acredita que
 * configurou.
 *
 * Uma consulta a mais por transição, e só quando há transição. `marcar` não
 * chama esta função porque já tem a linha do tipo em mãos.
 */
async function nomeDoTipoDoCompromisso(
  supabase: SB,
  ctx: HandlerCtx,
  eventTypeId: string | null,
): Promise<string> {
  if (!eventTypeId) return NOME_GENERICO_DO_TIPO;
  const { data } = await supabase
    .from("calendar_event_types")
    .select("name")
    .eq("organization_id", ctx.organization_id)
    .eq("id", eventTypeId)
    .maybeSingle();
  const nome = (data as { name?: string | null } | null)?.name;
  // O tipo apagado depois do compromisso é o único caminho até aqui. Falhar a
  // leitura NÃO pode desfazer um cancelamento já gravado.
  return nome?.trim() ? nome : NOME_GENERICO_DO_TIPO;
}

async function exigeAgendamento(
  supabase: SB,
  ctx: HandlerCtx,
  id: string,
  colunas: string[],
): Promise<Record<string, unknown>> {
  const { data, error } = await supabase
    .from("calendar_appointments")
    .select(colunas.join(", "))
    .eq("organization_id", ctx.organization_id)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  if (!data) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Agendamento não encontrado.");
  }
  return data as unknown as Record<string, unknown>;
}

/**
 * Quem pode marcar FORA da grade de horários.
 *
 * A grade (início da jornada + múltiplos da duração) é o que o sistema OFERECE.
 * Uma pessoa da equipe precisa poder marcar o que combinou por fora dela — o
 * cliente que só pode 10:30, o encaixe, o atendimento que começa mais cedo. Era
 * o que o sistema anterior deste negócio permitia, e a falta disso obrigaria a
 * equipe a mudar o horário do cliente para caber numa régua interna.
 *
 * ⚠️ A IA NÃO PODE, e essa é a assimetria inteira. Ela oferece o que a agenda
 * publicou; escolher um horário que ninguém publicou é decisão de quem responde
 * pelo negócio. É a mesma separação que o envio já faz — pessoa passa por cima
 * do modo de teste do canal, agente não.
 *
 * Integração por token também não: `deriveActor` (`lib/mcp/auth.ts`) devolve
 * `api_token` para token sem escopo de agente, e `webhook_source` não é gente.
 * Só `"user"` — a sessão de alguém da equipe — escolhe o encaixe.
 */
export function podeMarcarForaDaGrade(actor: Actor): boolean {
  return actor.type === "user";
}

/**
 * O horário pedido pode ser marcado por QUEM está pedindo?
 *
 * ⚠️ Pela MESMA coleta que responde o GET e as ferramentas de leitura
 * (`horariosLivresDaOrg`), nunca por uma segunda. Duas coletas divergem no
 * primeiro ajuste: se a regra do que OCUPA mudar, uma muda e a outra não — e aí
 * a tela oferece horário que a escrita recusa, ou a escrita aceita um que a tela
 * não ofereceu e alguém chega numa hora que já tinha dono.
 *
 * Duas perguntas, conforme o ator (`podeMarcarForaDaGrade`):
 *
 * - **A grade** (IA, token, webhook): o horário é um dos slots que
 *   `horariosLivres` calcula para a janela `[inicio, fim]` DO PRÓPRIO PEDIDO —
 *   não para o dia. Essa conta segura o alinhamento ao expediente, o aviso
 *   mínimo, a janela de reserva e a ocupação que CRUZA o pedido.
 *
 *   ⚠️ Ela NÃO segura tudo o que o GET do dia esconde, porque a coleta de
 *   OCUPAÇÃO acompanha a janela estreita. Dois furos, anteriores ao encaixe,
 *   foram medidos em 2026-09-15 chamando este handler com a coleta de verdade
 *   sobre o banco em memória de `tests/unit/pessoa-marca-fora-da-grade.test.ts`
 *   (sonda não versionada). Os três estão fechados:
 *   · **buffer contra vizinho** (DeskcommCRM #876, PR #1027) — `coletaOQueOcupa`
 *     só trazia o que cruza `[inicio, fim]`, e com `buffer_before_minutes = 30` o
 *     pedido de 13:00Z não via o vizinho que termina 12:45Z. `horariosLivresDaOrg`
 *     agora alarga a coleta por `buffer_before`/`buffer_after`. Vigiado pelos
 *     casos de intervalo antes do atendimento no mesmo arquivo de teste.
 *
 *   · **remarcar contando a si mesmo** (DeskcommCRM #1084, PR #1140) — o efeito
 *     colateral do alargamento acima: a coleta passou a ver também o PRÓPRIO
 *     compromisso de saída. Com 30 min de intervalo antes, a IA remarcando
 *     13:00Z → 14:00Z levava 422 `agenda_horario_indisponivel`; sem intervalo, o
 *     mesmo movimento era aceito. A grade agora repassa `ignorarAgendamentoId` a
 *     `horariosLivresDaOrg`. Vigiado pelos casos de remarcação com intervalo no
 *     mesmo arquivo de teste — inclusive um CONTROLE de que o intervalo segue
 *     valendo contra OUTRO compromisso.
 *
 *   O outro, a EXCEÇÃO DE DATA à noite, foi fechado (issue #878, PR #882): era colhida
 *   pela data UTC de `inicio`/`fim`, e em São Paulo 21:00 do dia 07 é 00:00Z do
 *   dia 08 — o pedido era ACEITO num dia inteiro bloqueado. `horariosLivresDaOrg`
 *   agora a busca no dia LOCAL do fuso da jornada, com um dia de margem de cada
 *   lado. Vigiado por "a exceção de data é do dia LOCAL" em
 *   `tests/unit/pessoa-marca-fora-da-grade.test.ts`.
 * - **O encaixe** (pessoa): as regras da grade são dispensadas — é a escolha
 *   explícita de quem atende —, mas a OCUPAÇÃO REAL não
 *   (`exigeSemSobreposicao`).
 *
 * ⚠️ A decisão mora AQUI DENTRO, e não em quem chama, de propósito: quando cada
 * chamador relaxava a grade e lembrava de chamar a sobreposição ao lado, nada
 * impedia um terceiro caminho de relaxar e esquecer. Um chamador novo desta
 * função não tem como dispensar a grade sem levar a conferência junto.
 *
 * A leitura de `horariosLivresDaOrg` acontece nos dois ramos porque é dela que
 * sai `fusoDaRegra`, que vira `time_zone` do compromisso e viaja até o lembrete.
 */
async function exigeHorarioLivre(
  supabase: SB,
  ctx: HandlerCtx,
  args: {
    eventTypeId: string;
    donoId: string;
    inicio: Date;
    fim: Date;
    /** O comprimento que o pedido exige livre (upstream #3714); ausente = o do tipo. */
    duracaoMin?: number;
    unitId?: string | null;
    /**
     * O compromisso sendo remarcado: ocupa o horário de ONDE SAI, não o de DESTINO.
     *
     * Vale para os DOIS ramos. A pergunta é a mesma nos dois — "o que já está
     * tomado?" — e a resposta tem de excluir este compromisso. No encaixe quem
     * exclui é `exigeSemSobreposicao`; na grade o id vai a `horariosLivresDaOrg`,
     * que o repassa à coleta. Sem isso, com intervalo configurado, o próprio
     * compromisso cruzava a janela alargada e a IA remarcando para logo depois do
     * próprio fim levava 422 `agenda_horario_indisponivel` por causa de si mesma
     * (DeskcommCRM #1084).
     */
    ignorarAgendamentoId?: string;
  },
): Promise<{ fusoDaRegra: string; slots: Slot[] }> {
  const consulta = await horariosLivresDaOrg(supabase, ctx.organization_id, {
    eventTypeId: args.eventTypeId,
    ownerUserId: args.donoId,
    de: args.inicio,
    ate: args.fim,
    agora: new Date(),
    unitId: args.unitId ?? null,
    ignorarAgendamentoId: args.ignorarAgendamentoId,
    duracaoMin: args.duracaoMin ?? null,
  });

  if (!consulta.ok) {
    const { status, code } = CODIGO_DA_RECUSA[consulta.codigo];
    throw new ApiError(status, code, undefined, ctx.requestId, consulta.motivoParaOperador);
  }
  if (!consulta.publicouHorarios) {
    throw new ApiError(
      422,
      "agenda_fora_da_jornada",
      undefined,
      ctx.requestId,
      "Este responsável ainda não publicou horários de atendimento.",
    );
  }

  const foraDaGrade = podeMarcarForaDaGrade(ctx.actor);
  if (foraDaGrade) {
    await exigeSemSobreposicao(supabase, ctx, args);
  } else if (!consulta.slots.some((s) => s.inicio.getTime() === args.inicio.getTime())) {
    throw new ApiError(
      422,
      "agenda_horario_indisponivel",
      undefined,
      ctx.requestId,
      "Este horário não está disponível. Consulte os horários livres e escolha outro.",
    );
  }
  return { fusoDaRegra: consulta.fusoDaRegra, slots: consulta.slots };
}

/**
 * A unidade pedida é uma das que a JORNADA do profissional declara
 * (`windows[].unit_id`)? Jornada que não declara unidade nenhuma não restringe:
 * é a instalação que nunca ligou unidade à jornada, e recusar ali travaria toda
 * marcação com unidade. É a mesma régua da tela (`ofertaDeUnidades`).
 *
 * Jornada ilegível ou ausente também não decide aqui: quem recusa esse caso, com
 * o motivo certo, é `exigeHorarioLivre` logo depois.
 */
async function exigeUnidadeDaJornada(
  supabase: SB,
  ctx: HandlerCtx,
  donoId: string,
  unitId: string,
  startsAt: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("attendant_availability")
    .select("schedule")
    .eq("organization_id", ctx.organization_id)
    .eq("user_id", donoId)
    .maybeSingle();
  if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  const leitura = lerJornadaDoBanco(data?.schedule);
  if (!leitura.ok) return;
  const { unidades } = unidadesDaJornada(leitura.jornada.windows);
  if (unidades.length > 0 && !unidades.includes(unitId)) {
    // O DIA ABERTO nesta unidade também vale (migration 0433): ele substitui a
    // jornada daquele dia, e é de lá que o motor tirou o horário. Sem isto o
    // "dia em outra unidade" oferecia horário que a marcação recusava.
    const { data: diaAberto, error: erroDoDia } = await supabase
      .from("calendar_availability_exceptions")
      .select("id")
      .eq("organization_id", ctx.organization_id)
      .eq("user_id", donoId)
      .eq("unit_id", unitId)
      .eq("is_unavailable", false)
      .eq("exception_date", diaLocalISO(new Date(startsAt), leitura.jornada.timezone))
      .maybeSingle();
    if (erroDoDia) throw new ApiError(500, "internal_error", undefined, ctx.requestId, erroDoDia.message);
    if (diaAberto) return;
    throw new ApiError(
      422,
      "agenda_unidade_fora_da_jornada",
      undefined,
      ctx.requestId,
      "Este profissional não atende nesta unidade. Escolha uma das unidades da jornada dele.",
    );
  }
}

/**
 * Tipo que exige sala e pedido sem `unit_id`: a unidade é a da janela da
 * jornada que gerou o horário pedido, quando há UMA só.
 *
 * O gatilho do compromisso recusa sem unidade (`agenda_unidade_obrigatoria`),
 * e a IA não sabe a unidade de cabeça: ela marca a partir da grade, e a grade
 * já sabe de que janela cada horário saiu. Com duas unidades possíveis (ou
 * nenhuma, no encaixe fora da grade) a escolha não é desta função: a recusa
 * leva a lista em `details.unidades`, que a ferramenta repassa ao modelo.
 */
async function unidadeDaJornada(
  supabase: SB,
  ctx: HandlerCtx,
  inicio: Date,
  slots: Slot[],
): Promise<string> {
  const possiveis = [
    ...new Set(
      slots.flatMap((s) => (s.inicio.getTime() === inicio.getTime() && s.unitId ? [s.unitId] : [])),
    ),
  ];
  if (possiveis.length === 1) return possiveis[0]!;

  let q = supabase
    .from("calendar_units")
    .select("id, name")
    .eq("organization_id", ctx.organization_id)
    .eq("active", true);
  if (possiveis.length > 1) q = q.in("id", possiveis);
  const { data } = await q.order("name");
  throw new ApiError(
    409,
    "agenda_unidade_obrigatoria",
    { unidades: (data ?? []).map((u) => ({ id: String(u.id), nome: String(u.name) })) },
    ctx.requestId,
    "Este atendimento precisa de uma unidade. Informe a unidade em que ele acontece.",
  );
}

/**
 * O encaixe não cruza a OCUPAÇÃO REAL do dono — a metade da grade que vale para
 * todo mundo.
 *
 * Ocupação real é o que `coletaOQueOcupa` devolve, a mesma coleta da grade:
 * outro agendamento que não liberou o horário (`LIBERAM_O_HORARIO`, em
 * `lib/agenda/ocupados.ts`) e evento do Google Agenda selecionado que ocupa. SEM
 * buffer, sem exceção de data e sem expediente — essas são regras de oferta, e o
 * encaixe existe para passar por cima delas. Ignorar a ocupação, ao contrário,
 * produz duas pessoas na mesma cadeira.
 *
 * Existe porque não há nada no schema que impeça a sobreposição: sem `exclude`
 * com `tstzrange` nem índice, a única guarda do produto é esta leitura.
 *
 * O GOOGLE QUE ELA VÊ NÃO DEPENDE DE QUEM PERGUNTA (issue #879, PR #883). Até
 * aqui dependia: a coleta chegava aos eventos pelo embed
 * `calendar_connections!inner`, tabela cuja RLS só mostra a conexão ao próprio
 * dono e a `manager`+, e para um `agent` marcando na agenda de OUTRA pessoa o
 * Google dela ficava fora da conta — medido num Postgres descartável com o
 * `baseline.sql`: dono 1 evento, gerente 1, atendente 0. `coletaOQueOcupa` lê
 * agora por `fn_agenda_ocupacao_google_do_dono` (migration 0260), `security
 * definer` que confere o pertencimento e devolve só ocupação — e a rota continua
 * passando o client de SESSÃO. Vigiado no banco por
 * `tests/invariants/agenda-ocupacao-google-do-dono.test.ts` e aqui por "o
 * ENCAIXE do atendente em cima do Google do dono é RECUSADO".
 */
async function exigeSemSobreposicao(
  supabase: SB,
  ctx: HandlerCtx,
  args: { donoId: string; inicio: Date; fim: Date; ignorarAgendamentoId?: string },
): Promise<void> {
  const oQueOcupa = await coletaOQueOcupa(supabase, ctx.organization_id, {
    donoId: args.donoId,
    de: args.inicio,
    ate: args.fim,
    ignorarAgendamentoId: args.ignorarAgendamentoId,
  });
  if (!oQueOcupa.ok) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, "Não foi possível conferir a agenda.");
  }
  const pedido = { inicio: args.inicio.getTime(), fim: args.fim.getTime() };
  const cruza = oQueOcupa.ocupados.some((o) => colide(o.inicio.getTime(), o.fim.getTime(), pedido));
  if (cruza) {
    throw new ApiError(
      422,
      "agenda_horario_indisponivel",
      undefined,
      ctx.requestId,
      "Este horário já está ocupado na agenda de quem atende — por outro compromisso ou pelo Google Agenda.",
    );
  }
}

/**
 * QUEM CONVERTEU O LEAD (migration 0422), resolvido de fonte confiável.
 *
 * Marcação da IA é sempre `ai`: o corpo do modelo não escolhe pessoa. De pessoa,
 * o padrão é ela mesma; outra pessoa só se for MEMBRO ATIVO DESTA organização —
 * o id vem do corpo do pedido, e gravar o de alguém de fora seria creditar a
 * conversão a quem não é da equipe (e vazar a existência do id).
 */
export async function quemConverteu(
  supabase: SB,
  ctx: HandlerCtx,
  input: MarcarInput,
): Promise<{ kind: QuemConverteu | null; userId: string | null }> {
  // Chave de integração (o Prontuário marcando as datas de um tratamento já pago): o paciente converteu antes, na
  // consulta em que fechou. Não é conversão nova nem da IA (revisão do CRM-EVA#604, 28/11/2026).
  if (ctx.actor.type === "api_token") return { kind: null, userId: null };
  if (ctx.actor.type !== "user") return { kind: "ai", userId: null };
  // Paciente antigo: a conversão foi na primeira consulta, não nesta marcação.
  if (input.converted_by_kind === null) return { kind: null, userId: null };
  if (input.converted_by_kind === "ai") return { kind: "ai", userId: null };
  const userId = input.converted_by_user_id ?? ctx.actor.id;
  if (userId === ctx.actor.id) return { kind: "user", userId };
  const { data: membro, error } = await supabase
    .from("user_organizations")
    .select("user_id, revoked_at")
    .eq("organization_id", ctx.organization_id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  // Revogado também é "de fora": não está mais na equipe.
  if (!membro || membro.revoked_at) {
    throw new ApiError(
      422,
      "agenda_quem_converteu_fora_da_equipe",
      undefined,
      ctx.requestId,
      "Quem converteu precisa ser alguém da equipe. Escolha outra pessoa.",
    );
  }
  return { kind: "user", userId };
}

/**
 * `Actor` → o vocabulário de `calendar_appointments.created_by_kind`. Chave de integração vira `system` ("o próprio
 * produto", já no CHECK): não é IA, e a conversão "Agendou" não conta o que ela marca.
 */
export function autorParaCriacao(actor: Actor): string {
  if (actor.type === "user") return "user";
  return actor.type === "api_token" ? "system" : "ai";
}

/**
 * Vínculo e atividade no mesmo fluxo da mutação.
 *
 * `crm_lead_links` faz o compromisso PERTENCER ao negócio (é por ele que o
 * dossiê o lista); `crm_lead_activities` aparece na timeline. A pendência Google
 * vem da revisão publicável persistida. Só o vínculo e nada aparece na tela; só
 * a atividade e o dossiê não acha o compromisso.
 *
 * ⚠️ `crm_lead_activities.lead_id` é NOT NULL: agendamento de contato que ainda
 * não virou lead não tem onde ancorar, e o rastro vira `event_log` por
 * `registraFalhaDeAtividade` em vez de sumir. Não se inventa um terceiro caminho.
 */
async function fecharOLaco(
  supabase: SB,
  ctx: HandlerCtx,
  args: {
    appointmentId: string;
    contactId: string | null;
    atividade: string | null;
    /** Gatilho de automação, ou `null` quando a transição não é notícia para uma regra. */
    gatilho: string | null;
    transicao: Transicao;
    fusoDoCompromisso: string;
    nomeDoTipo: string;
    outcome?: Record<string,unknown>;
  },
): Promise<void> {
  // Pendência Google é derivada da revisão publicável; não emite evento sem consumer.

  // O gatilho de automação, ANTES de qualquer early-return. Ele não depende de
  // haver negócio aberto: uma regra de "avise a cliente que confirmou" vale
  // igual para quem não tem lead nenhum — e todo o resto desta função é sobre a
  // timeline do lead, que é outra pergunta.
  //
  // Fire-and-forget, como a atividade: falhar em emitir NÃO pode desfazer um
  // compromisso que já está gravado. O consumidor é o motor de regras
  // (`lib/automation/engine.ts`), que casa por `trigger_event`.
  //
  // POR `emit_event`, E NUNCA POR INSERT EM `event_log` (issue #877). O
  // `event_log` não tem policy PERMISSIVA de INSERT para `authenticated` — a
  // `support_write_insert` é RESTRITIVA, só estreita. Pela tela o `supabase`
  // daqui é o cliente da SESSÃO, então o INSERT direto voltava `new row
  // violates row-level security policy` em TODA marcação e confirmação, o
  // compromisso era gravado e nenhuma automação da Agenda rodava. A tool MCP
  // não via o defeito porque chega com service role.
  //
  // `emit_event` é o caminho de evento de domínio do produto: security definer,
  // executável por `authenticated`, e confere que quem chama é membro da
  // organização (`fn_role_at_least`, que também cobre a sessão de suporte).
  // Serve igual aos dois chamadores — o mesmo `registraFalhaDeAtividade` logo
  // abaixo já emite assim. A organização vem do contexto autenticado.
  // O negócio do contato, lido ANTES do emit: é o mesmo que a timeline ancora
  // logo abaixo, e `lead_ids` no corpo do aviso quer exatamente ele.
  const leadId = args.contactId ? await leadAtivoDoContato(supabase, ctx.organization_id, args.contactId) : null;

  if (args.gatilho) {
    // O corpo do aviso carrega horário, situação, tipo e negócios (porte de
    // DeskcommCRM #1709): a linha é LIDA aqui, depois de gravada — o banco é a
    // fonte, não o recorte que cada chamador devolve.
    const compromisso = await compromissoParaOAviso(supabase, ctx, args.appointmentId);
    const tipo = compromisso?.event_type_id
      ? await tipoDoCompromisso(supabase, ctx, compromisso.event_type_id)
      : null;
    const leadIds = await leadIdsDoCompromisso(supabase, ctx, args.appointmentId, leadId);

    const { error } = await supabase.rpc("emit_event", {
      p_organization_id: ctx.organization_id,
      p_event_type: args.gatilho,
      p_entity_kind: ENTIDADE_DO_AGENDAMENTO,
      p_entity_id: args.appointmentId,
      p_payload: payloadDoAviso({
        appointmentId: args.appointmentId,
        contactId: args.contactId,
        transicao: args.transicao,
        fuso: args.fusoDoCompromisso,
        nomeDoTipo: args.nomeDoTipo,
        compromisso,
        tipo,
        leadIds,
      }) as Json,
      // `request_id` sem o prefixo `rule:` de propósito: ele correlaciona com o
      // audit log e NÃO aciona o anti-loop do motor, que só barra o que uma
      // regra causou.
      p_metadata: { request_id: ctx.requestId },
    });
    if (error) {
      logger.error("[agenda] gatilho de automação não foi emitido", {
        appointment_id: args.appointmentId,
        organization_id: ctx.organization_id,
        gatilho: args.gatilho,
        error: error.message,
      });
    }
  }

  // ⚠️ ANTES do early-return de `!args.atividade`. Confirmar um agendamento
  // pendente é `atividade: null` (nada novo pra timeline — `atividadeDaTransicao`
  // já contou "foi marcado" quando ele nasceu), mas é EXATAMENTE a transição que
  // move o card de "Agendamento solicitado" pra "Agendado". Um early-return
  // antes disto pularia o mirror no caso que mais importa para ele.
  // O card espelhado pode não ser o da timeline: é o que está num funil que tem
  // a etapa da transição (ver `leadParaEspelharNaAgenda`).
  const leadDoEspelho = args.contactId
    ? await leadParaEspelharNaAgenda(supabase, {
        organizationId: ctx.organization_id,
        contactId: args.contactId,
        transicao: args.transicao,
        leadAtivo: leadId,
      }).catch(() => leadId)
    : leadId;
  if (leadDoEspelho) {
    await moverLeadParaEtapaDeAgendamento(supabase, {
      organizationId: ctx.organization_id,
      leadId: leadDoEspelho,
      transicao: args.transicao,
    }).catch((err) => {
      logger.error("[agenda] mirror de estágio falhou", {
        lead_id: leadDoEspelho,
        organization_id: ctx.organization_id,
        transicao: args.transicao,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }

  if (!args.atividade) return;

  if (!leadId) {
    if (args.contactId) {
      await registraFalhaDeAtividade(supabase, {
        organizationId: ctx.organization_id,
        // Sem negócio não há âncora; o contato é o que se sabe, e vai no lugar
        // do id para o alerta não sair mudo sobre QUEM ficou sem rastro.
        leadId: args.contactId,
        tipo: args.atividade,
        origem: "agenda (sem negócio aberto para ancorar)",
        erro: undefined,
      });
    }
    return;
  }

  // `ignoreDuplicates` (on conflict do nothing, upstream #5373): o vínculo nasce
  // na marcação e as transições seguintes (remarcar, concluir, faltar, cancelar)
  // não o reescrevem nem estouram `uniq_crm_lead_links_lead_target_link` (23505)
  // no log do Postgres. Falha de verdade vai ao logger, sem derrubar a marcação.
  const { error: erroDoVinculo } = await supabase.from("crm_lead_links").upsert(
    {
      organization_id: ctx.organization_id,
      lead_id: leadId,
      target_kind: ALVO_DE_VINCULO_DO_AGENDAMENTO,
      target_id: args.appointmentId,
      link_kind: VINCULO_DE_AGENDAMENTO,
      created_by_user_id: ctx.actor.type === "user" ? ctx.actor.id : null,
    },
    { onConflict: "lead_id,target_kind,target_id,link_kind", ignoreDuplicates: true },
  );
  if (erroDoVinculo) {
    logger.error("[agenda] falha ao vincular compromisso ao negócio", {
      appointment_id: args.appointmentId,
      lead_id: leadId,
      organization_id: ctx.organization_id,
      error: erroDoVinculo.message,
    });
  }

  await emitLeadActivity(supabase, {
    organizationId: ctx.organization_id,
    leadId,
    contactId: args.contactId,
    type: args.atividade as never,
    sourceModule: "agenda",
    sourceId: args.appointmentId,
    actor: ctx.actor,
    reason: `${args.nomeDoTipo} — ${args.atividade}`,
    payload: args.outcome ? {outcome:args.outcome} : {},
    // ⚠️ `sync` não existe no CHECK de `actor_kind`; `autorParaTimeline` mapeia.
    actorKind: autorParaTimeline(ctx.actor.type),
  } as never);
}

/**
 * O recorte da linha que o corpo do aviso carrega — lido DEPOIS da gravação.
 * Falha não é erro: os campos novos saem `null` e o evento sai mesmo assim.
 */
async function compromissoParaOAviso(
  supabase: SB,
  ctx: HandlerCtx,
  appointmentId: string,
): Promise<RecorteDoCompromisso | null> {
  const { data } = await supabase
    .from("calendar_appointments")
    .select("starts_at, ends_at, status, location_kind, event_type_id")
    .eq("organization_id", ctx.organization_id)
    .eq("id", appointmentId)
    .maybeSingle();
  return (data as RecorteDoCompromisso | null) ?? null;
}

/** O tipo de atendimento — `slug` (estável) e `name` de `calendar_event_types`. */
async function tipoDoCompromisso(
  supabase: SB,
  ctx: HandlerCtx,
  eventTypeId: unknown,
): Promise<TipoDoAtendimento | null> {
  if (typeof eventTypeId !== "string" || !eventTypeId) return null;
  const { data } = await supabase
    .from("calendar_event_types")
    .select("slug, name")
    .eq("organization_id", ctx.organization_id)
    .eq("id", eventTypeId)
    .maybeSingle();
  return (data as TipoDoAtendimento | null) ?? null;
}

/**
 * Os negócios do compromisso: os vínculos já gravados e o negócio ativo do
 * contato (no nascer do compromisso o vínculo ainda não existe — é escrito
 * depois do emit). Sem duplicata.
 */
async function leadIdsDoCompromisso(
  supabase: SB,
  ctx: HandlerCtx,
  appointmentId: string,
  leadAtivo: string | null,
): Promise<string[]> {
  const { data } = await supabase
    .from("crm_lead_links")
    .select("lead_id")
    .eq("organization_id", ctx.organization_id)
    .eq("target_kind", ALVO_DE_VINCULO_DO_AGENDAMENTO)
    .eq("target_id", appointmentId);
  const vinculados = (Array.isArray(data) ? data : [])
    .map((linha) => (linha as { lead_id?: unknown }).lead_id)
    .filter((id): id is string => typeof id === "string" && !!id);
  const todos = leadAtivo ? [...vinculados, leadAtivo] : vinculados;
  return todos.filter((id, i) => todos.indexOf(id) === i);
}

async function alteraComRevisao(supabase:SB,ctx:HandlerCtx,id:string,revision:number,patch:Record<string,unknown>):Promise<Record<string,unknown>> {
  await guardServiceEffect();
  const {data,error}=await supabase.rpc("fn_appointment_change",{p_org:ctx.organization_id,p_id:id,p_revision:revision,p_patch:patch});
  // PT409: compromisso obsoleto (migration 0358). 40001: banco anterior à 0358.
  const conflito=error?.code === "PT409" || error?.code === "40001";
  if(error) throw new ApiError(conflito ? 409 : error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 422,
    conflito ? "conflict" : error.code === "42501" ? "forbidden" : error.code === "P0002" ? "not_found" : "validation_failed",undefined,ctx.requestId,
    conflito ? "Este compromisso mudou. Atualize os dados antes de confirmar novamente." : "Não foi possível alterar este compromisso. Confira a presença, o horário e a mensagem vinculada.");
  return data as Record<string,unknown>;
}
