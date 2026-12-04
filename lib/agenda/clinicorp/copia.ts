/**
 * A CÓPIA da ocupação da Clinicorp para a Agenda — um lugar só, que o cron e o
 * botão "Copiar agora" chamam.
 *
 * Lê `GET /appointment/list` (HTTP Basic: "Usuário API" e "Token API") do dia de
 * hoje até `DIAS_COPIADOS` à frente, em blocos, com agendamentos, compromissos,
 * desmarcados e excluídos — os dois últimos para LIBERAR o horário que já tinha
 * sido copiado. Reduz cada item a intervalo (`lerAgendaDaClinicorp`) e grava por
 * `fn_agenda_clinicorp_gravar` (migration 0433).
 *
 * ⚠️ DADO DE PACIENTE. A resposta traz nome, telefone, e-mail e observação. Este
 * arquivo nunca registra o corpo, nunca o põe em erro, e o que guarda de falha é
 * texto NOSSO (`MOTIVOS`). O token também nunca sai daqui: vai só no cabeçalho.
 *
 * ⚠️ SERVICE ROLE. O `admin` vem de quem chama (cron ou rota de gestor); toda
 * consulta filtra `organization_id`, resolvido de fonte confiável por quem chama.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { diaLocalISO } from "@/lib/agenda/fuso";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { decryptWebhookSecret } from "@/lib/webhooks/secrets";

import { type CredencialDaClinicorp, FalhaDaClinicorp, pedirAClinicorp } from "./cliente";
import { lerAgendaDaClinicorp, lerProfissionaisDaClinicorp } from "./item";

/** Quantos dias à frente a cópia cobre. Acima do teto de uma consulta do motor (62). */
export const DIAS_COPIADOS = 90;
/** O tamanho de cada pedido à Clinicorp. A API não documenta limite de período. */
const DIAS_POR_PEDIDO = 30;
/** A cópia do passado não serve ao motor; some depois disto. */
const GUARDA_DO_PASSADO_DIAS = 30;

export const MOTIVOS = {
  credencial: "A Clinicorp recusou o Usuário API ou o Token API. Confira e salve de novo.",
  indisponivel: "A Clinicorp não respondeu. A cópia tenta de novo sozinha.",
  formato: "A Clinicorp respondeu num formato que o CRM não reconhece.",
  token_ilegivel: "Não consegui ler o Token API guardado. Salve a credencial de novo.",
  gravacao: "Não consegui gravar a cópia no banco.",
} as const;

export type ResultadoDaCopia =
  | { ok: true; itens: number; gravados: number; profissionais: number }
  | { ok: false; motivo: keyof typeof MOTIVOS | "nao_configurada"; erroAnterior: string | null };

/** O pedido mora em `./cliente`; aqui só o que a cópia sabe dizer da falha. */
async function pedir(
  credencial: CredencialDaClinicorp,
  caminho: string,
  parametros: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  try {
    return await pedirAClinicorp(credencial, caminho, { parametros, fetchImpl });
  } catch (erro) {
    // Recusa que não é de credencial (outro 4xx) a cópia sempre tratou como fora do ar.
    if (erro instanceof FalhaDaClinicorp && erro.motivo === "recusada") throw new FalhaDaClinicorp("indisponivel");
    throw erro;
  }
}

/** `YYYY-MM-DD` somado de `dias` — aritmética de DIAS, ancorada ao meio-dia UTC. */
const somarDias = (dia: string, dias: number): string => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/**
 * Apaga o horário que terminou há mais de GUARDA_DO_PASSADO_DIAS — e com ele o
 * nome do paciente (0455). Sem `organizationId` é a varredura do cron, que
 * alcança também a clínica só de webhook (sem credencial, ela nunca passa pela
 * cópia). Devolve quantas linhas saíram.
 */
export async function apagarPassadoDaClinicorp(
  admin: SupabaseClient,
  agora: Date,
  organizationId?: string,
): Promise<number> {
  let q = admin
    .from("calendar_clinicorp_events")
    .delete({ count: "exact" })
    .lt("ends_at", new Date(agora.getTime() - GUARDA_DO_PASSADO_DIAS * 86_400_000).toISOString());
  if (organizationId) q = q.eq("organization_id", organizationId);
  const { count } = await q;
  return count ?? 0;
}

export async function copiarDaClinicorp(
  admin: SupabaseClient,
  organizationId: string,
  opcoes: { agora?: Date; fetchImpl?: typeof fetch } = {},
): Promise<ResultadoDaCopia> {
  const agora = opcoes.agora ?? new Date();
  const fetchImpl = opcoes.fetchImpl ?? fetch;

  const [{ data: integracao }, { data: org }] = await Promise.all([
    admin
      .from("calendar_clinicorp_integrations")
      .select("api_user, api_token_encrypted, subscriber_id, last_sync_error")
      .eq("organization_id", organizationId)
      .maybeSingle(),
    admin.from("organizations").select("timezone").eq("id", organizationId).maybeSingle(),
  ]);
  // Só de webhook (0434): a linha existe, mas sem credencial não há o que pedir à API.
  if (!integracao?.api_token_encrypted) return { ok: false, motivo: "nao_configurada", erroAnterior: null };
  const erroAnterior = (integracao.last_sync_error as string | null) ?? null;

  const registrarFalha = async (motivo: keyof typeof MOTIVOS): Promise<ResultadoDaCopia> => {
    await admin
      .from("calendar_clinicorp_integrations")
      .update({ last_sync_error: MOTIVOS[motivo], updated_at: new Date().toISOString() })
      .eq("organization_id", organizationId);
    return { ok: false, motivo, erroAnterior };
  };

  const token = await decryptWebhookSecret(admin, String(integracao.api_token_encrypted));
  if (!token) return registrarFalha("token_ilegivel");
  const credencial = {
    usuario: String(integracao.api_user),
    token,
    assinante: (integracao.subscriber_id as string | null) ?? null,
  };
  const fuso = fusoUtilizavel((org as { timezone?: string | null } | null)?.timezone);

  try {
    const hoje = diaLocalISO(agora, fuso);
    const ocupacoes = [];
    for (let desde = 0; desde < DIAS_COPIADOS; desde += DIAS_POR_PEDIDO) {
      const resposta = await pedir(
        credencial,
        "/appointment/list",
        {
          from: somarDias(hoje, desde),
          to: somarDias(hoje, Math.min(desde + DIAS_POR_PEDIDO, DIAS_COPIADOS) - 1),
          includeAssigns: "X",
          includeCanceled: "X",
          includeDeleted: "X",
        },
        fetchImpl,
      );
      try {
        ocupacoes.push(...lerAgendaDaClinicorp(resposta, fuso).ocupacoes);
      } catch {
        throw new FalhaDaClinicorp("formato");
      }
    }

    // O nome do profissional é conforto da tela de mapeamento: falhar aqui não
    // derruba a cópia, que já tem o id de quem ocupa.
    let profissionais: Array<{ professional_id: string; name: string | null }> = [];
    try {
      profissionais = lerProfissionaisDaClinicorp(
        await pedir(credencial, "/professional/list_all_professionals", {}, fetchImpl),
      );
    } catch {
      profissionais = [];
    }

    let gravados = 0;
    for (let i = 0; i < ocupacoes.length; i += 500) {
      const { data, error } = await admin.rpc("fn_agenda_clinicorp_gravar", {
        p_org: organizationId,
        p_itens: ocupacoes.slice(i, i + 500),
      });
      if (error) return registrarFalha("gravacao");
      gravados += Number(data ?? 0);
    }
    if (profissionais.length > 0) {
      // O nome da Clinicorp só PREENCHE: depois que o gestor dá o "Nome na
      // Agenda" (0455), a cópia não o desfaz a cada rodada.
      const { error } = await admin.from("calendar_clinicorp_professionals").upsert(
        profissionais.map((p) => ({ organization_id: organizationId, ...p })),
        { onConflict: "organization_id,professional_id", ignoreDuplicates: true },
      );
      if (error) return registrarFalha("gravacao");
      for (const p of profissionais.filter((x) => x.name)) {
        await admin
          .from("calendar_clinicorp_professionals")
          .update({ name: p.name })
          .eq("organization_id", organizationId)
          .eq("professional_id", p.professional_id)
          .is("name", null);
      }
    }

    await apagarPassadoDaClinicorp(admin, agora, organizationId);
    await admin
      .from("calendar_clinicorp_integrations")
      .update({ last_sync_at: agora.toISOString(), last_sync_error: null, updated_at: agora.toISOString() })
      .eq("organization_id", organizationId);

    return { ok: true, itens: ocupacoes.length, gravados, profissionais: profissionais.length };
  } catch (erro) {
    if (erro instanceof FalhaDaClinicorp) return registrarFalha(erro.motivo === "recusada" ? "indisponivel" : erro.motivo);
    throw erro;
  }
}
