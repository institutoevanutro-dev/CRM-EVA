/**
 * Configurações → Distribuição de atendimento (issue #144).
 *
 * A TELA QUE FALTAVA. O rodízio entre atendentes (`settings.routing.mode =
 * round_robin`, worker em `lib/routing/`) e a restrição de visibilidade por
 * atendente (`settings.visibility_mode`, RLS em `fn_can_view_lead` /
 * `fn_can_view_conversation`) existem inteiros no backend desde a fase G4/G5 —
 * e não havia UMA tela no produto que os ligasse. Medido antes de escrever:
 * nenhum arquivo de `app/` ou `components/` consumia `/api/v1/settings/routing`,
 * e `visibility_mode` só aparecia sendo LIDO em `app/app/layout.tsx`.
 *
 * Num produto self-host isso equivale a a feature não existir: a única forma de
 * ligar era `UPDATE` à mão no Postgres. É o anti-exemplo literal de "toda
 * configuração tem superfície" (`docs/doctrine/restricao-de-canal.md`).
 *
 * Gate = manager+, que é o que a matriz da spec 13 §4 dá para
 * "atendimento/routing" — a mesma linha cobre as duas chaves.
 */
import { ErroDeLeitura } from "@/components/empty/ErroDeLeitura";
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import {
  lerClienteSemRespostaMaxHoras,
  lerClienteSemRespostaMin,
  lerIaVoltaAposEquipe,
  lerPausaPorRespostaHumanaMin,
} from "@/lib/escalacao/pausa-por-resposta-humana";
import { DEFAULT_VISIBILITY_MODE, ROLE_RANK, type VisibilityMode } from "@/lib/auth/types";
import { routingConfigSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { loadChannelRoutingSettings } from "@/lib/routing/channel-policies";
import { configAssinatura } from "@/lib/messaging/assinatura";
import { podeAdministrarEmpresa } from "@/lib/auth/pode-administrar-empresa";
import { cadastroDeFichaVaziaLigado, extracaoSilenciosaLigada, telefoneDeFichaVaziaLigado } from "@/lib/schemas/settings";
import { AssinaturaForm } from "./_assinatura-form";
import { ChannelRoutingForm } from "./_channels-form";
import { AtendimentoForm } from "./_form";
import { PausaDaIaForm } from "./_pausa-form";
import { CadastroDeFichaVazia } from "./_cadastroDeFichaVazia";
import { ExtracaoSilenciosa } from "./_extracaoSilenciosa";
import { TelefoneDeFichaVazia } from "./_telefoneDeFichaVazia";
import { LembreteDeCasoParado } from "./_lembrete-caso-parado";
import { ResponsaveisPorAssunto } from "./_responsaveis-por-assunto";
import { traduzir } from "@/lib/i18n/dicionario";
import { Sanfona } from "@/components/ui/sanfona";
import { CabecalhoDaPagina } from "@/components/shell/CabecalhoDaPagina";

export const metadata = { title: "Distribuição de atendimento" };

export const dynamic = "force-dynamic";

export default async function AtendimentoSettingsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!(user.is_platform_admin && !user.support) && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("settings, lembrete_caso_ligado, lembrete_caso_intervalo_horas, lembrete_caso_teto")
    .eq("id", activeOrg.orgId)
    .maybeSingle();

  const settings = ((data?.settings as Record<string, unknown> | null) ?? {}) as {
    routing?: unknown;
    visibility_mode?: VisibilityMode;
    crm?: unknown;
  };
  // `.catch(...)`: config antiga ou corrompida no jsonb não pode derrubar a
  // tela que serve justamente para consertá-la.
  const routing = routingConfigSchema.catch(routingConfigSchema.parse({})).parse(settings.routing ?? {});
  const idioma = user.idioma;
  const channels = await loadChannelRoutingSettings(supabase, activeOrg.orgId);
  // Avisos ao responsável (spec 2026-12-05). `authenticated` lê as duas pela RLS.
  const [{ data: donos, error: erroDosDonos }, { data: zaps, error: erroDosZaps }] = await Promise.all([
    supabase.from("responsaveis_por_assunto").select("assunto, user_id").eq("organization_id", activeOrg.orgId),
    supabase
      .from("user_organizations")
      .select("user_id, whatsapp_avisos")
      .eq("organization_id", activeOrg.orgId)
      .is("revoked_at", null),
  ]);
  const comWhatsApp = new Set((zaps ?? []).filter((z) => z.whatsapp_avisos).map((z) => String(z.user_id)));
  // Dono que deixou de atender (revogado, virou viewer) o motor já ignora: aqui
  // aparece como "Ninguém" com um aviso embaixo, e salvar apaga a linha morta.
  // Mostrá-lo como valor fora da lista deixava o Select em branco e o Salvar recusado.
  const atendem = new Set(channels.members.map((m) => m.id));
  const donosAtivos = (donos ?? []).filter((d) => atendem.has(String(d.user_id)));
  const donoSaiu = (donos ?? []).filter((d) => !atendem.has(String(d.user_id))).map((d) => String(d.assunto));
  const assinatura = configAssinatura(data?.settings);
  // #2593: a opção lida pela MESMA régua que o servidor aplica
  // (`telefoneDeFichaVaziaLigado`): a tela não pode mostrar ligado o que o
  // `proporDadoDoContato` lê como desligado.
  const telefoneDeFichaVazia = telefoneDeFichaVaziaLigado({ crm: settings.crm });
  const cadastroDeFichaVazia = cadastroDeFichaVaziaLigado({ crm: settings.crm });
  // 0407: mesma régua que a extração aplica no worker.
  const extracaoSilenciosa = extracaoSilenciosaLigada({ crm: settings.crm });

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto">
      <CabecalhoDaPagina
        titulo={traduzir("Distribuição de atendimento", idioma)}
        descricao={traduzir(
            "Quem recebe cada cliente novo, e o que cada atendente enxerga. As duas decisões andam juntas: distribuir sem restringir deixa todo mundo vendo a carteira do colega; restringir sem distribuir deixa o funil de cada um vazio.",
            idioma,
          )}
      />

      {error ? (
        // Falha de leitura NÃO pode virar o formulário com o padrão: "Salvar"
        // ali gravaria o padrão por cima da configuração real.
        <ErroDeLeitura texto={traduzir("Não foi possível carregar a configuração. Recarregue a página antes de mudar algo.", idioma)} />
      ) : (
        <>
          {/* Cada bloco numa sanfona fechada: eram seis cartões abertos, um
              embaixo do outro, cada um com o seu Salvar. */}
          <Sanfona titulo={traduzir("Quem recebe o cliente novo e o que cada atendente enxerga", idioma)}>
            <AtendimentoForm
              initial={{ ...routing, visibility_mode: settings.visibility_mode ?? DEFAULT_VISIBILITY_MODE }}
            />
          </Sanfona>
          <Sanfona titulo={traduzir("Quando uma pessoa responde o cliente", idioma)}>
            <PausaDaIaForm
              initial={lerPausaPorRespostaHumanaMin(data?.settings)}
              initialEspera={lerClienteSemRespostaMin(data?.settings)}
              initialMaxHoras={lerClienteSemRespostaMaxHoras(data?.settings)}
              initialFimDoDiaSeguinte={lerIaVoltaAposEquipe(data?.settings) !== null}
            />
            {/* Mesma régua da action que grava (0397): a quem ela recusa, não se oferece o formulário. */}
            {data && podeAdministrarEmpresa(user, activeOrg) ? (
              <LembreteDeCasoParado
                inicial={{
                  ligado: data.lembrete_caso_ligado,
                  intervaloHoras: data.lembrete_caso_intervalo_horas,
                  teto: data.lembrete_caso_teto,
                }}
              />
            ) : null}
            {/* Sem a leitura dos donos, "Salvar" gravaria "Ninguém" por cima de todos;
                sem a dos números, o selo "sem WhatsApp" mentiria. */}
            {podeAdministrarEmpresa(user, activeOrg) ? (
              erroDosDonos || erroDosZaps ? (
                <ErroDeLeitura texto={traduzir("Não foi possível carregar a configuração. Recarregue a página antes de mudar algo.", idioma)} />
              ) : (
                <ResponsaveisPorAssunto
                  inicial={Object.fromEntries(donosAtivos.map((d) => [String(d.assunto), String(d.user_id)]))}
                  membros={channels.members.map((m) => ({ ...m, temWhatsApp: comWhatsApp.has(m.id) }))}
                  donoSaiu={donoSaiu}
                />
              )
            ) : null}
          </Sanfona>
          <Sanfona titulo={traduzir("Responsáveis por número", idioma)}>
            <ChannelRoutingForm initial={channels} />
          </Sanfona>
          <Sanfona titulo={traduzir("Quem fala aparece na mensagem?", idioma)}>
            <AssinaturaForm initial={{ humanos: assinatura.humanos, ia: assinatura.ia, nome_ia: assinatura.nomeIa }} />
          </Sanfona>
          <Sanfona titulo={traduzir("Dados que o cliente manda na conversa", idioma)}>
          <TelefoneDeFichaVazia
            ligada={telefoneDeFichaVazia}
            idioma={idioma}
            podeMudar={podeAdministrarEmpresa(user, activeOrg)}
          />
          <CadastroDeFichaVazia
            ligada={cadastroDeFichaVazia}
            idioma={idioma}
            podeMudar={podeAdministrarEmpresa(user, activeOrg)}
          />
          <ExtracaoSilenciosa
            ligada={extracaoSilenciosa}
            idioma={idioma}
            podeMudar={podeAdministrarEmpresa(user, activeOrg)}
          />
          </Sanfona>
        </>
      )}
    </div>
  );
}
