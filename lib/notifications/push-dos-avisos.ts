/**
 * Push para o CELULAR dos avisos que pedem gente.
 *
 * O som da Central (`sons-da-org.ts`) só toca com o CRM aberto na tela. Quem
 * atende pelo WhatsApp passa o dia com o CRM fechado no bolso, e os avisos que
 * pedem uma pessoa esperavam sem ninguém saber. Vai ao celular a conversa que
 * precisa de uma pessoa (aviso `handoff`: a passagem da IA, a de alguém da equipe
 * e avisos em que ninguém passou nada, como a mensagem que chegou atrasada; por
 * isso o título é o rótulo do tipo, e não "a IA passou") e o momento em que a
 * IA ficou sem crédito ou com a chave recusada no provedor, e a caixa "Avisar a
 * equipe" de um fluxo de follow-up (`followup_notify_team`). E os avisos do vigia
 * de conexão surda, por regra própria logo abaixo (esses sem som).
 *
 * É o MESMO que tem som próprio: a regra de quais avisos pedem gente é uma só
 * (`somDoAviso`). Todo aviso chega pelo barramento como `central.aviso_criado`
 * (migration 0314); o resto da Central fica só na tela.
 *
 * Porte do DeskcommCRM original (PR #1815): lá também vai ao celular o negócio
 * que entrou numa etapa que avisa, aviso que não existe neste fork. Quando
 * chegar, entra em `somDoAviso` e aqui.
 *
 * O texto sai no idioma da ORGANIZAÇÃO — ninguém está logado quando o push sai
 * — e não carrega dado do cliente: o push aparece na tela bloqueada, e quem
 * precisa do nome toca e abre o contexto com a permissão que tem. O destino é o
 * mesmo que a Central daria ao aviso (`REFERENCIAS_DE_AVISO`).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { ehAvisoDoProvedor } from "@/lib/agent-engine/edge/llm/aviso-do-provedor";
import { KIND_LABEL } from "@/lib/ai/agent-inbox-copy";
import { REFERENCIAS_DE_AVISO } from "@/lib/ai/inbox-destino";
import { ehAvisoDeAtraso } from "@/lib/channels/vigia-de-atraso";
import { ehAvisoDoVigiaDeSurdez } from "@/lib/channels/vigia-de-surdez";
import { traduzir } from "@/lib/i18n/dicionario";
import { normalizarIdioma, type Idioma } from "@/lib/i18n/idiomas";

import { truncar, type PushPayload } from "./push_payload";
import { somDoAviso } from "./sons-da-org";

/** Sem destino próprio, o push abre a Central — onde o aviso está. */
const CENTRAL = "/app/ai/inbox";

async function idiomaDaOrganizacao(admin: SupabaseClient, orgId: string): Promise<Idioma> {
  const { data } = await admin.from("organizations").select("locale").eq("id", orgId).maybeSingle();
  return normalizarIdioma((data as { locale?: string | null } | null)?.locale ?? null);
}

type Aviso = {
  id: string;
  kind: string;
  ref_kind: string | null;
  ref_id: string | null;
  title: string;
  body: string | null;
};

function destinoDaPassagem(item: Aviso): string {
  if (!item.ref_id) return CENTRAL;
  if (item.ref_kind === "conversation") return REFERENCIAS_DE_AVISO.conversation.href(item.ref_id);
  if (item.ref_kind === "contact") return REFERENCIAS_DE_AVISO.contact.href(item.ref_id);
  return CENTRAL;
}

/**
 * O push de um aviso da Central, ou `null` quando o aviso não vai ao celular.
 * Lê o aviso do banco em vez de confiar no payload: o evento carrega só o id.
 */
export async function pushDoAvisoDaCentral(
  admin: SupabaseClient,
  orgId: string,
  itemId: string,
): Promise<PushPayload | null> {
  // ⚠️ Organização junto do id: o client é service-role e ignora RLS.
  const { data } = await admin
    .from("agent_inbox_items")
    .select("id, kind, ref_kind, ref_id, title, body")
    .eq("organization_id", orgId)
    .eq("id", itemId)
    .maybeSingle();
  const item = data as Aviso | null;
  if (!item) return null;

  // O WhatsApp conectado e surdo (`lib/channels/vigia-de-surdez.ts`): o CRM
  // reiniciou, as mensagens voltaram, ou não voltaram e é preciso reconectar.
  // Em outubro/2026 este aviso ficou aberto ~15 h na Central sem ninguém ver.
  // Vai inteiro: título e começo do corpo falam do número da clínica e da hora,
  // nunca de cliente. Só celular, sem som na Central: o pedido foi o bolso.
  // O de atraso (`lib/channels/vigia-de-atraso.ts`) vai pelo mesmo caminho: é o
  // número da clínica, e a ação (reconectar com QR) pede alguém com o celular.
  if (item.kind === "channel_number_alert" && (ehAvisoDoVigiaDeSurdez(item.title) || ehAvisoDeAtraso(item.title))) {
    return {
      title: item.title,
      body: truncar(item.body ?? ""),
      tag: `aviso:${item.id}`,
      href: REFERENCIAS_DE_AVISO.channel_session.href(),
    };
  }

  if (somDoAviso(item) !== "pessoa") return null;
  const idioma = await idiomaDaOrganizacao(admin, orgId);
  // IA sem crédito ou com a chave recusada: o título do aviso já diz o que
  // houve (gravado no idioma da organização, sem dado de cliente nem chave), e
  // o que fazer está na Central.
  if (ehAvisoDoProvedor(item.title)) {
    return {
      title: item.title,
      body: traduzir("Abra a Central de avisos para ver o que fazer.", idioma),
      tag: `aviso:${item.id}`,
      href: CENTRAL,
    };
  }
  // A caixa "Avisar a equipe" do follow-up (desativada em 2026-12-05): só
  // sobram os avisos antigos, cujo título é o texto que quem montou o fluxo escreveu.
  if (item.kind === "followup_notify_team") {
    return {
      title: item.title,
      body: traduzir("Abra a conversa para falar com o cliente.", idioma),
      tag: `aviso:${item.id}`,
      href: destinoDaPassagem(item),
    };
  }
  return {
    title: traduzir(KIND_LABEL.handoff, idioma),
    body: traduzir("Abra a conversa para responder o cliente.", idioma),
    tag: `aviso:${item.id}`,
    href: destinoDaPassagem(item),
  };
}
