import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { traduzir } from "@/lib/i18n/dicionario";
import { ROLE_RANK } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { clientePelaAgendaLigado, pacientePeloCadastroLigado } from "@/lib/schemas/settings";
import { lerCanalDoLembrete } from "@/lib/agenda/canal-do-lembrete";
import { listSelectableChannels } from "@/lib/channels/selectable";
import { nomesDosAtendentes } from "@/lib/users/nome-do-atendente";

import { Sanfona, TiposDeAgendamentoClient, type TipoRow } from "./_client";
import { CanalDoLembrete } from "./_canal-do-lembrete";
import { AgendaDaClinicorp } from "./_clinicorp";
import { RecursosDaAgenda, type SalaRow, type UnidadeRow } from "./_resources";

export const metadata = { title: "Tipos de agendamento" };

export const dynamic = "force-dynamic";

/**
 * TIPOS DE AGENDAMENTO — a configuração que o produto prometia e não tinha.
 *
 * ─── Por que aqui, e não dentro da Agenda ────────────────────────────────
 *
 * O comentário do `lib/navigation/registry.ts` já dizia, antes de esta tela
 * existir: *"Os TIPOS de agendamento e a disponibilidade — que são configuração
 * de verdade — vão para Configurações quando existirem."* A Agenda é onde o dia
 * ACONTECE; aqui é onde ele se configura.
 *
 * ─── O que estava faltando ───────────────────────────────────────────────
 *
 * A `calendar_event_types` tem dez categorias no CHECK, duração, buffers,
 * antecedência mínima, janela de agendamento e local — e não havia como criar ou
 * editar um tipo por lugar nenhum. Toda organização recebia três tipos semeados
 * (`fn_semear_tipos_de_agendamento`) e ficava com eles para sempre; uma clínica
 * que quisesse "Retorno de 15 minutos" não tinha caminho.
 */
export default async function TiposDeAgendamentoPage() {
  const user = await requireAuth();
  // `t` local em vez do hook: esta página é componente de SERVIDOR, e lá o
  // idioma vem resolvido em `user.idioma` (a cadeia pessoa → organização →
  // padrão vive em `lib/auth/server.ts`).
  const t = (texto: string) => traduzir(texto, user.idioma);
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  // `viewer` vê a lista (é informação de operação: quanto dura uma consulta);
  // criar e alterar é `manager`, e a rota cobra de novo — a tela esconder não é
  // autorização, é cortesia.
  const podeEditar = (user.is_platform_admin && !user.support) || ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;

  const supabase = await createClient();
  // ⚠️ O `error` NÃO é descartável, e descartá-lo já mentiu para quem opera.
  //
  // Medido em 2026-09-16: esta consulta pedia `reminder_extra_offsets_minutes`,
  // coluna que o banco daquela instalação não tinha (migration 0254 nunca
  // aplicada). O PostgREST recusava a consulta INTEIRA, `data` vinha `null`, e
  // a tela dizia "Nenhum tipo de agendamento ainda" — com QUATRO tipos ativos
  // no banco, um deles o "Retirada de pedido" que a API recusava recriar por
  // duplicidade. Erro de leitura virou afirmação sobre os dados, e as duas
  // telas passaram a discordar sem que nenhuma estivesse "quebrada" aos olhos
  // de quem olhava.
  //
  // Lista vazia e falha de leitura são fatos diferentes, e a tela tem de
  // dizer qual dos dois aconteceu.
  const [{ data: tipos, error: erroTipos }, { data: pessoas }, { data: org }, { data: unidades }, { data: salas }, { data: produtos }] = await Promise.all([
    supabase
      .from("calendar_event_types")
      .select(
        "id, name, slug, description, category, duration_minutes, catalog_product_id, required_room_kind, concurrency_key, location_kind, location_details, default_owner_user_id, requires_confirmation, requires_patient, is_active, reminder_enabled, reminder_minutes_before, reminder_extra_offsets_minutes, reminder_body, reminder_asks_confirmation, reminder_fixed_steps",
      )
      .eq("organization_id", activeOrg.orgId)
      .order("is_active", { ascending: false })
      .order("name"),
    supabase
      .from("user_organizations")
      .select("user_id, role")
      .eq("organization_id", activeOrg.orgId)
      .is("revoked_at", null),
    // A regra "Clientes pela agenda" mora em `organizations.settings.crm`. LER
    // pela sessão funciona (a policy de leitura é de membro); gravar é só pela
    // RPC, que a action chama.
    supabase.from("organizations").select("settings").eq("id", activeOrg.orgId).maybeSingle(),
    supabase.from("calendar_units").select("id,name,timezone,active").eq("organization_id", activeOrg.orgId).order("name"),
    supabase.from("calendar_rooms").select("id,unit_id,name,kind,active").eq("organization_id", activeOrg.orgId).order("name"),
    supabase.from("catalog_products").select("id,nome,appointment_duration_minutes").eq("organization_id", activeOrg.orgId).eq("ativo", true).order("nome"),
  ]);

  // O NOME DE GENTE, e não o fragmento de UUID.
  //
  // O seletor de "quem atende" oferecia `0c4f9a1e · admin` — a página lia só
  // `user_id, role` e nunca resolvia nome. Escolher responsável entre pedaços de
  // identificador não é escolha: é adivinhação, e o dono do produto tinha de
  // acertar qual dos fragmentos era ele.
  //
  // `nomesDosAtendentes` expõe SÓ `full_name`, de propósito. Não trocar por
  // `/api/v1/team`, que devolve e-mail e último acesso — PII a mais numa tela de
  // configuração que não precisa dela.
  //
  // Numa VPS sem `SUPABASE_SERVICE_ROLE_KEY` ele devolve Map vazio por decisão
  // declarada, e o fallback abaixo volta ao rótulo de hoje. Degrada, não some.
  // Os números para o "Número que envia os lembretes". Falha de leitura vira
  // lista vazia: o seletor fica só com o automático, que é o comportamento de
  // sempre, em vez de derrubar a tela de configuração inteira.
  const canais = await listSelectableChannels(supabase, activeOrg.orgId).catch(() => []);

  const nomes = await nomesDosAtendentes((pessoas ?? []).map((p) => String(p.user_id)));

  return (
    <div className="flex h-full flex-col gap-6">
      <header>
        <h1 className="titulo-tela">{t("Tipos de agendamento")}</h1>
        <p className="mt-1 text-sm text-text-muted">
          {t("O que se pode marcar, quanto dura e quem atende. É isto que a tela de marcar e o agente de IA oferecem ao cliente.")}
        </p>
      </header>
      <TiposDeAgendamentoClient
        tiposIniciais={(tipos ?? []) as TipoRow[]}
        erroDeLeitura={erroTipos ? erroTipos.message : null}
        pessoas={(pessoas ?? []).map((p) => ({
          id: String(p.user_id),
          papel: String(p.role),
          nome:
            nomes.get(String(p.user_id)) ?? `${String(p.user_id).slice(0, 8)} · ${String(p.role)}`,
        }))}
        produtos={(produtos ?? []).map((p) => ({ id: String(p.id), nome: String(p.nome), duracao: p.appointment_duration_minutes === null ? null : Number(p.appointment_duration_minutes) }))}
        usuarioAtualId={user.id}
        podeConfigurarGoogle={ROLE_RANK[activeOrg.role] >= ROLE_RANK.agent}
        podeEditar={podeEditar}
        clientePelaAgendaLigado={clientePelaAgendaLigado(org?.settings)}
        pacientePeloCadastroLigado={pacientePeloCadastroLigado(org?.settings)}
        // `admin`, e não `manager` como os prazos ao lado: ligar reescreve as
        // etiquetas de todo contato com histórico. A RPC cobra de novo.
        podeLigarClientePelaAgenda={ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin}
        unidades={(unidades ?? []).filter((u) => u.active).map((u) => ({ id: String(u.id), nome: String(u.name) }))}
      />
      {/* Depois da lista e fechados (item 126): a lista é o que se procura aqui. */}
      {canais.length > 0 ? (
        <Sanfona titulo={t("Número que envia os lembretes")}>
          <CanalDoLembrete
            canais={canais.map((c) => ({ id: c.id, nome: c.display_name }))}
            inicial={lerCanalDoLembrete(org?.settings)}
            podeEditar={podeEditar}
          />
        </Sanfona>
      ) : null}
      <Sanfona titulo={t("Unidades e salas")}>
        <RecursosDaAgenda unidades={(unidades ?? []) as UnidadeRow[]} salas={(salas ?? []) as SalaRow[]} podeEditar={podeEditar} />
      </Sanfona>
      {/* Só gestor: a seção guarda credencial, e a rota cobra manager+ de novo. */}
      {podeEditar ? (
        <Sanfona titulo={t("Agenda da Clinicorp")}>
          <AgendaDaClinicorp
            pessoas={(pessoas ?? [])
              .filter((p) => p.role !== "viewer")
              .map((p) => ({ id: String(p.user_id), nome: nomes.get(String(p.user_id)) ?? `${String(p.user_id).slice(0, 8)} · ${String(p.role)}` }))}
          />
        </Sanfona>
      ) : null}
    </div>
  );
}
