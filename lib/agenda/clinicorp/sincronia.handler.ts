/**
 * MARCAR TAMBÉM NA CLINICORP (migration 0446): o agendamento que o CRM marca vai
 * para a agenda da Clinicorp, e o desmarcado sai de lá.
 *
 * ─── De onde vem o pedido ───────────────────────────────────────────────────
 *
 * Um gatilho em `calendar_appointments` grava `agenda.clinicorp_sincronizar` no
 * `event_log` quando um agendamento nasce, muda de horário, muda de situação ou é
 * excluído, e só em organização com a marcação ligada. O gatilho NÃO faz HTTP
 * (CLAUDE.md, anti-pattern 9): quem fala com a Clinicorp é este consumidor, pelo
 * dreno do `event_log`. Gatilho, e não os eventos da rota, porque excluir e o
 * pendente que expira não emitem `appointment.cancelled`: escutar a rota deixaria
 * consulta fantasma na Clinicorp.
 *
 * ─── O evento é DICA, o banco é verdade ─────────────────────────────────────
 *
 * O consumidor relê o agendamento e compara com o espelho guardado nele
 * (`clinicorp_appointment_id` e o horário que foi para lá):
 *
 * - deve existir (pendente ou confirmado, não excluído) e não há espelho: CRIA;
 * - deve existir e o espelho está noutro horário: cria o novo e desmarca o antigo
 *   (a API não tem "alterar");
 * - desmarcado ou excluído com espelho: DESMARCA lá;
 * - realizado ou falta: nada (aconteceu; a Clinicorp tem a própria situação).
 *
 * Só entra o que o CRM marcou DEPOIS de ligar (`push_enabled_at`), ou o que já tem
 * espelho: o que foi marcado antes a equipe já lançou à mão, e mandar de novo
 * duplicaria. Agendamento lido do Google nunca vai.
 *
 * ─── Duas drenagens ao mesmo tempo ──────────────────────────────────────────
 *
 * O cron e o laço do worker drenam juntos, e dois eventos do mesmo agendamento
 * podem rodar em paralelo. Gravar o espelho é compare-and-set: só grava se o
 * espelho ainda é o que foi lido. Quem perde desmarca o que acabou de criar e
 * pede nova rodada, que encontra o estado já resolvido.
 *
 * ─── Falha NUNCA desfaz o CRM ───────────────────────────────────────────────
 *
 * O agendamento do CRM já está gravado quando isto roda. A Clinicorp fora do ar
 * tenta de novo (o backoff do dreno); recusa, credencial, mapeamento que falta ou
 * tentativas esgotadas abrem um aviso na Central, com o botão do compromisso, para
 * a equipe lançar (ou desmarcar) à mão.
 *
 * ⚠️ PACIENTE: nome, telefone e e-mail só vão no corpo do pedido à Clinicorp. Nada
 * deles chega a log, Sentry, `event_log.last_error`, auditoria nem ao aviso
 * (`./sincronia.handler.test.ts`, `semPaciente`).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { partesNoFuso } from "@/lib/agenda/fuso";
import { audit } from "@/lib/audit";
import type { EventHandler, EventRow, HandlerResult } from "@/lib/event-log/dispatcher";
import { createAdminClient } from "@/lib/supabase/admin";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { decryptWebhookSecret } from "@/lib/webhooks/secrets";

import { type CredencialDaClinicorp, FalhaDaClinicorp, type MotivoDaFalha, pedirAClinicorp } from "./cliente";
import { criarNaClinicorp, desmarcarNaClinicorp, lerClinicasDaClinicorp, pacienteDaClinicorp } from "./marcacao";

export const CONSUMER_KEY = "agenda.clinicorp_sincronia";
export const EVENTO_DA_SINCRONIA = "agenda.clinicorp_sincronizar";

/** Tentativas com a Clinicorp fora do ar antes do aviso (o dreno espera 2, 4, 8 min). */
const TENTATIVAS_ANTES_DO_AVISO = 3;
const ESPERA_MS = 60_000;

export const TITULO_LANCAR = "Lance esta consulta na Clinicorp à mão";
export const TITULO_DESMARCAR = "Desmarque esta consulta na Clinicorp à mão";

/** O porquê, em texto NOSSO. Nunca a resposta da Clinicorp. */
export const MOTIVOS = {
  credencial: "A Clinicorp recusou o Usuário API ou o Token API.",
  recusada: "A Clinicorp recusou o pedido. Confira a clínica, o profissional e a categoria ligados.",
  indisponivel: "A Clinicorp não respondeu depois de várias tentativas.",
  formato: "A Clinicorp respondeu num formato que o CRM não reconhece.",
  token_ilegivel: "Não consegui ler o Token API guardado. Salve a credencial de novo.",
  sem_profissional: "Quem atende não está ligado a um profissional da Clinicorp (em Quem é quem).",
  agenda_ambigua:
    "Mais de uma agenda de quem atende na Clinicorp está na unidade desta consulta. Em Quem é quem, escolha uma unidade diferente para cada uma.",
  agendas_em_qualquer_unidade:
    'Quem atende tem mais de uma agenda da Clinicorp em "Qualquer unidade". Em Quem é quem, deixe só uma assim e escolha a unidade das outras.',
  agenda_fora_da_unidade:
    'Nenhuma agenda de quem atende na Clinicorp é da unidade desta consulta. Em Quem é quem, deixe uma delas em "Qualquer unidade".',
  agenda_ambigua_sem_unidades:
    "Quem atende tem mais de uma agenda na Clinicorp, e não há unidade ativa. Em Quem é quem, deixe só uma ligada a essa pessoa, ou ative ou cadastre uma unidade.",
  sem_clinica: "A unidade da consulta não está ligada a uma clínica da Clinicorp.",
  gravacao: "Não consegui guardar no CRM o id da consulta criada na Clinicorp.",
} as const;
export type MotivoDoAviso = keyof typeof MOTIVOS;

const DEVEM_EXISTIR = new Set(["pending", "confirmed"]);
const JA_ACONTECERAM = new Set(["completed", "no_show"]);
/** Lido do Google ou importado do histórico: não foi o CRM que marcou. */
const ORIGENS_DE_FORA = new Set(["google_sync", "historical_import"]);

interface Agendamento {
  id: string;
  status: string;
  excluded_at: string | null;
  starts_at: string;
  ends_at: string;
  owner_user_id: string | null;
  unit_id: string | null;
  event_type_id: string | null;
  contact_id: string | null;
  created_at: string;
  source: string | null;
  clinicorp_appointment_id: string | null;
  clinicorp_starts_at: string | null;
  clinicorp_ends_at: string | null;
}

const COLUNAS =
  "id, status, excluded_at, starts_at, ends_at, owner_user_id, unit_id, event_type_id, contact_id, created_at, source, clinicorp_appointment_id, clinicorp_starts_at, clinicorp_ends_at";

const resultado = (status: HandlerResult["status"], detail: string, retryAt?: number): HandlerResult => ({
  consumer_key: CONSUMER_KEY,
  status,
  detail,
  ...(retryAt ? { retry_at: new Date(retryAt).toISOString() } : {}),
});

const mesmoInstante = (a: string | null, b: string | null) =>
  a !== null && b !== null && new Date(a).getTime() === new Date(b).getTime();

/** "05/12 às 10:00", no relógio da clínica. Nunca o nome de ninguém. */
function quando(instante: string, fuso: string): string {
  const p = partesNoFuso(new Date(instante), fuso);
  const dd = (n: number) => String(n).padStart(2, "0");
  return `${dd(p.dia)}/${dd(p.mes)} às ${dd(p.hora)}:${dd(p.minuto)}`;
}

/**
 * Um aviso aberto por agendamento e por pedido (lançar ou desmarcar). Contato
 * anonimizado não ganha aviso: o titular pediu para ser esquecido, e o aviso
 * religaria o compromisso dele (issue #701, `aviso-de-compromisso-checa-anonimizacao`).
 */
async function abrirAviso(
  admin: SupabaseClient,
  org: string,
  agendamento: { id: string; contact_id: string | null },
  titulo: string,
  corpo: string,
): Promise<void> {
  const agendamentoId = agendamento.id;
  if (agendamento.contact_id) {
    const { data: contato } = await admin
      .from("contacts")
      .select("is_anonymized")
      .eq("organization_id", org)
      .eq("id", agendamento.contact_id)
      .maybeSingle();
    if ((contato as { is_anonymized?: boolean } | null)?.is_anonymized) return;
  }
  const { data: aberto } = await admin
    .from("agent_inbox_items")
    .select("id")
    .eq("organization_id", org)
    .eq("kind", "other")
    .eq("ref_kind", "appointment")
    .eq("ref_id", agendamentoId)
    .eq("title", titulo)
    .eq("status", "open")
    .limit(1)
    .maybeSingle();
  if (aberto) return;
  // `other` já leva o botão "Abrir compromisso" (POLITICAS_DE_AVISO.other.refs).
  await admin.from("agent_inbox_items").insert({
    organization_id: org,
    kind: "other",
    severity: "warn",
    title: titulo,
    body: corpo,
    ref_kind: "appointment",
    ref_id: agendamentoId,
  });
}

async function resolverAvisos(admin: SupabaseClient, org: string, agendamentoId: string, titulos: string[]) {
  await admin
    .from("agent_inbox_items")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("organization_id", org)
    .eq("kind", "other")
    .eq("ref_kind", "appointment")
    .eq("ref_id", agendamentoId)
    .eq("status", "open")
    .in("title", titulos);
}

function registrar(org: string, agendamentoId: string, metadata: Record<string, string>) {
  void audit({
    action: "agenda.clinicorp_marcacao",
    organizationId: org,
    resourceType: "calendar_appointment",
    resourceId: agendamentoId,
    metadata,
  });
}

/**
 * A agenda da Clinicorp de quem atende (0448). Na Clinicorp a mesma pessoa pode
 * ter uma agenda por lugar ("Dra X" e "Norte - Dra X"), as duas ligadas a ela em
 * "Quem é quem": vale a da unidade da consulta; sem nenhuma dessa unidade, a única
 * sem unidade. Duas que servem igualmente é ambíguo: aviso, nunca chute.
 */
async function profissionalDe(
  admin: SupabaseClient,
  org: string,
  dono: string | null,
  unidade: string | null,
): Promise<
  | { id: string }
  | { falta: "sem_profissional" | "agenda_ambigua" | "agendas_em_qualquer_unidade" | "agenda_fora_da_unidade" | "agenda_ambigua_sem_unidades" }
> {
  if (!dono) return { falta: "sem_profissional" };
  const { data } = await admin
    .from("calendar_clinicorp_professionals")
    .select("professional_id, unit_id")
    .eq("organization_id", org)
    .eq("user_id", dono)
    .limit(50);
  const agendas = (data ?? []) as Array<{ professional_id: string; unit_id: string | null }>;
  if (agendas.length === 0) return { falta: "sem_profissional" };
  if (agendas.length === 1) return { id: String(agendas[0]!.professional_id) };
  const daUnidade = unidade ? agendas.filter((a) => a.unit_id === unidade) : [];
  if (daUnidade.length === 1) return { id: String(daUnidade[0]!.professional_id) };
  // Cada caso tem o seu conserto, e o aviso diz qual.
  if (daUnidade.length > 1) return { falta: "agenda_ambigua" };
  const semUnidade = agendas.filter((a) => !a.unit_id);
  if (semUnidade.length === 1) return { id: String(semUnidade[0]!.professional_id) };
  if (semUnidade.length === 0) return { falta: "agenda_fora_da_unidade" };
  // Sem unidade ativa o seletor nem aparece: o aviso não pode mandar escolher unidade.
  // Erro na contagem cai no texto que aponta para Quem é quem, que vale nos dois casos.
  const { count, error } = await admin
    .from("calendar_units")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("active", true);
  return { falta: error || (count ?? 0) > 0 ? "agendas_em_qualquer_unidade" : "agenda_ambigua_sem_unidades" };
}

/**
 * A clínica da Clinicorp: a da unidade do agendamento; sem unidade (ou unidade
 * sem clínica), a única ligada na organização; sem nenhuma ligada, a única que a
 * Clinicorp tem (conta de uma clínica só não precisa configurar nada).
 */
async function clinicaDe(
  admin: SupabaseClient,
  org: string,
  unidade: string | null,
  credencial: CredencialDaClinicorp,
): Promise<string | null> {
  const { data } = await admin
    .from("calendar_units")
    .select("id, clinicorp_business_id")
    .eq("organization_id", org)
    .not("clinicorp_business_id", "is", null);
  const ligadas = (data ?? []) as Array<{ id: string; clinicorp_business_id: string }>;
  const daUnidade = ligadas.find((u) => u.id === unidade)?.clinicorp_business_id;
  if (daUnidade) return daUnidade;
  const distintas = [...new Set(ligadas.map((u) => u.clinicorp_business_id))];
  if (distintas.length > 0) return distintas.length === 1 ? distintas[0]! : null;
  const clinicas = lerClinicasDaClinicorp(
    await pedirAClinicorp(credencial, "/business/list", {
      parametros: { subscriber_id: credencial.assinante ?? credencial.usuario },
    }),
  );
  return clinicas.length === 1 ? clinicas[0]!.id : null;
}

async function handle(row: EventRow): Promise<HandlerResult> {
  if (!row.entity_id) return resultado("skipped", "sem_entidade");
  const admin = createAdminClient() as unknown as SupabaseClient;
  const org = row.organization_id;
  const agora = Date.now();

  // ⚠️ Organização junto do id em toda leitura: o client é service role.
  const [lidoAgendamento, lidaIntegracao, { data: organizacao }] = await Promise.all([
    admin.from("calendar_appointments").select(COLUNAS).eq("organization_id", org).eq("id", row.entity_id).maybeSingle(),
    admin
      .from("calendar_clinicorp_integrations")
      .select("api_user, api_token_encrypted, subscriber_id, push_enabled_at")
      .eq("organization_id", org)
      .maybeSingle(),
    admin.from("organizations").select("timezone").eq("id", org).maybeSingle(),
  ]);
  if (lidoAgendamento.error || lidaIntegracao.error) return resultado("retry", "leitura", agora + ESPERA_MS);
  const ag = lidoAgendamento.data as Agendamento | null;
  const integracao = lidaIntegracao.data as {
    api_user: string | null;
    api_token_encrypted: string | null;
    subscriber_id: string | null;
    push_enabled_at: string | null;
  } | null;
  if (!ag) return resultado("skipped", "compromisso_inexistente");
  if (!integracao?.api_token_encrypted || !integracao.push_enabled_at) return resultado("skipped", "desligada");

  const espelho = ag.clinicorp_appointment_id;
  // Lido AGORA: depois do compare-and-set, o espelho já é o horário novo.
  const inicioDoEspelho = ag.clinicorp_starts_at ?? ag.starts_at;
  const marcadoDepoisDeLigar =
    !ORIGENS_DE_FORA.has(ag.source ?? "") &&
    new Date(ag.created_at).getTime() >= new Date(integracao.push_enabled_at).getTime();
  if (!espelho && !marcadoDepoisDeLigar) return resultado("skipped", "fora_da_marcacao");

  const deveExistir = DEVEM_EXISTIR.has(ag.status) && !ag.excluded_at;
  if (deveExistir && espelho && mesmoInstante(ag.clinicorp_starts_at, ag.starts_at) && mesmoInstante(ag.clinicorp_ends_at, ag.ends_at)) {
    return resultado("skipped", "em_dia");
  }
  if (!deveExistir && (!espelho || JA_ACONTECERAM.has(ag.status))) return resultado("skipped", "nada_a_desfazer");

  const fuso = fusoUtilizavel((organizacao as { timezone?: string | null } | null)?.timezone);
  const falhar = async (motivo: MotivoDoAviso, pedido: "lancar" | "desmarcar", horario: string) => {
    await abrirAviso(
      admin,
      org,
      ag,
      pedido === "lancar" ? TITULO_LANCAR : TITULO_DESMARCAR,
      pedido === "lancar"
        ? `Consulta de ${quando(horario, fuso)}. ${MOTIVOS[motivo]} A consulta continua marcada no CRM. Nenhum dado do paciente aparece neste aviso.`
        : `Consulta de ${quando(horario, fuso)}. ${MOTIVOS[motivo]} No CRM ela já não ocupa este horário, mas continua na agenda da Clinicorp. Nenhum dado do paciente aparece neste aviso.`,
    );
    registrar(org, ag.id, { resultado: "falhou", pedido, motivo });
    return resultado("skipped", `falhou:${motivo}`);
  };

  const token = await decryptWebhookSecret(admin, String(integracao.api_token_encrypted));
  if (!token) return falhar("token_ilegivel", deveExistir ? "lancar" : "desmarcar", deveExistir ? ag.starts_at : inicioDoEspelho);
  const credencial: CredencialDaClinicorp = {
    usuario: String(integracao.api_user),
    token,
    assinante: integracao.subscriber_id ?? null,
  };

  /** Desmarcar o que a própria Clinicorp já desmarcou não é falha: a cópia sabe. */
  const desmarcar = async (id: string) => {
    try {
      await desmarcarNaClinicorp(credencial, id);
    } catch (erro) {
      if (erro instanceof FalhaDaClinicorp && erro.motivo === "recusada") {
        const { data: copia } = await admin
          .from("calendar_clinicorp_events")
          .select("status")
          .eq("organization_id", org)
          .eq("external_id", id)
          .maybeSingle();
        if ((copia as { status?: string } | null)?.status === "cancelled") return;
      }
      throw erro;
    }
  };

  const transitoria = (erro: unknown): erro is FalhaDaClinicorp =>
    erro instanceof FalhaDaClinicorp && erro.motivo === "indisponivel" && row.attempts + 1 < TENTATIVAS_ANTES_DO_AVISO;
  const motivoDe = (erro: unknown): MotivoDaFalha => {
    if (erro instanceof FalhaDaClinicorp) return erro.motivo;
    throw erro;
  };

  // ─── desmarcado ou excluído no CRM: sai da Clinicorp ───────────────────────
  if (!deveExistir) {
    try {
      await desmarcar(espelho!);
    } catch (erro) {
      if (transitoria(erro)) return resultado("error", "clinicorp_indisponivel");
      return falhar(motivoDe(erro), "desmarcar", inicioDoEspelho);
    }
    await admin
      .from("calendar_appointments")
      .update({ clinicorp_appointment_id: null, clinicorp_starts_at: null, clinicorp_ends_at: null })
      .eq("organization_id", org)
      .eq("id", ag.id)
      .eq("clinicorp_appointment_id", espelho!);
    await resolverAvisos(admin, org, ag.id, [TITULO_LANCAR, TITULO_DESMARCAR]);
    registrar(org, ag.id, { resultado: "desmarcada" });
    return resultado("ok", "desmarcada");
  }

  // ─── deve existir: cria (e, se remarcou, desmarca o antigo) ────────────────
  const [lidoTipo, lidoContato] = await Promise.all([
    ag.event_type_id
      ? admin
          .from("calendar_event_types")
          .select("name, clinicorp_category_id")
          .eq("organization_id", org)
          .eq("id", ag.event_type_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    ag.contact_id
      ? admin
          .from("contacts")
          .select("name, phone_number, email, is_anonymized")
          .eq("organization_id", org)
          .eq("id", ag.contact_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  // Sem ler o paciente, a consulta iria para lá sem nome: melhor esperar.
  if (lidoTipo.error || lidoContato.error) return resultado("retry", "leitura", agora + ESPERA_MS);
  const contato = lidoContato.data;
  const tipo = lidoTipo.data;
  const c = contato as { name?: string | null; phone_number?: string | null; email?: string | null; is_anonymized?: boolean } | null;
  const paciente =
    c && !c.is_anonymized
      ? { nome: c.name ?? null, telefone: c.phone_number ?? null, email: c.email ?? null }
      : { nome: null, telefone: null, email: null };
  const t = tipo as { name?: string | null; clinicorp_category_id?: string | null } | null;

  let novo: string;
  try {
    const profissional = await profissionalDe(admin, org, ag.owner_user_id, ag.unit_id);
    if ("falta" in profissional) return falhar(profissional.falta, "lancar", ag.starts_at);
    const clinica = await clinicaDe(admin, org, ag.unit_id, credencial);
    if (!clinica) return falhar("sem_clinica", "lancar", ag.starts_at);
    const pacienteId = await pacienteDaClinicorp(credencial, paciente);
    novo = await criarNaClinicorp(credencial, {
      inicio: new Date(ag.starts_at),
      fim: new Date(ag.ends_at),
      fuso,
      profissionalId: profissional.id,
      clinicaId: clinica,
      categoriaId: t?.clinicorp_category_id ?? null,
      procedimento: t?.name ?? null,
      paciente,
      pacienteId,
    });
  } catch (erro) {
    if (transitoria(erro)) return resultado("error", "clinicorp_indisponivel");
    return falhar(motivoDe(erro), "lancar", ag.starts_at);
  }

  const gravar = admin
    .from("calendar_appointments")
    .update({ clinicorp_appointment_id: novo, clinicorp_starts_at: ag.starts_at, clinicorp_ends_at: ag.ends_at })
    .eq("organization_id", org)
    .eq("id", ag.id);
  const { data: gravado, error: erroAoGravar } = await (espelho
    ? gravar.eq("clinicorp_appointment_id", espelho)
    : gravar.is("clinicorp_appointment_id", null)
  ).select("id");
  if (erroAoGravar || !gravado?.length) {
    // O que criei sai: sem o id guardado, ninguém o desmarcaria depois.
    await desmarcarNaClinicorp(credencial, novo).catch(() => undefined);
    // Outra drenagem chegou antes: a próxima rodada encontra o estado resolvido.
    if (!erroAoGravar) return resultado("retry", "outra_sincronia", agora + ESPERA_MS);
    // O banco recusou: conta tentativa (cada uma cria e desmarca lá) e, no limite, avisa.
    if (row.attempts + 1 < TENTATIVAS_ANTES_DO_AVISO) return resultado("error", "gravacao");
    return falhar("gravacao", "lancar", ag.starts_at);
  }

  if (espelho) {
    try {
      await desmarcar(espelho);
    } catch (erro) {
      const motivo = erro instanceof FalhaDaClinicorp ? erro.motivo : "indisponivel";
      await abrirAviso(
        admin,
        org,
        ag,
        TITULO_DESMARCAR,
        `A consulta foi remarcada e já está na Clinicorp no horário novo, mas o horário antigo (${quando(inicioDoEspelho, fuso)}) continua lá. ${MOTIVOS[motivo]} Nenhum dado do paciente aparece neste aviso.`,
      );
      registrar(org, ag.id, { resultado: "remarcada", antigo: "ficou", motivo });
      return resultado("ok", "remarcada_antigo_ficou");
    }
  }
  await resolverAvisos(admin, org, ag.id, [TITULO_LANCAR]);
  registrar(org, ag.id, { resultado: espelho ? "remarcada" : "criada" });
  return resultado("ok", espelho ? "remarcada" : "criada");
}

export const clinicorpSincroniaHandler: EventHandler = {
  key: CONSUMER_KEY,
  events: [EVENTO_DA_SINCRONIA],
  handle,
};
