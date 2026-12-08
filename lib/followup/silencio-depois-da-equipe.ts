/**
 * SÓ DEPOIS DA EQUIPE — o filtro opcional do gatilho de silêncio
 * (`trigger_config.params.so_depois_da_equipe`).
 *
 * ─── Para que serve ──────────────────────────────────────────────────────────
 *
 * Um fluxo de silêncio que retoma quem a EQUIPE atendeu e deixou parado. Os
 * segmentos casam etiquetas do contato, e a etiqueta não diz quem falou por
 * último: quem esgotou outro fluxo de silêncio do mesmo segmento (umas 12
 * mensagens automáticas, sem resposta) entraria no novo, contado da última
 * delas. Com o parâmetro, a varredura só inscreve quando a NOSSA última
 * mensagem antes do silêncio foi escrita por uma pessoa da equipe.
 *
 * ─── A régua ────────────────────────────────────────────────────────────────
 *
 * Na conversa do inbound vencedor (a mesma que o silêncio mediu), a última
 * mensagem que saiu e chegou ao contato DEPOIS desse inbound. Ela é da equipe
 * quando o `sent_via` é `user` (Inbox) ou `external_device` (celular) — a régua
 * de `humano_respondeu` em `bloqueios-obrigatorios.ts` — e não carrega marca de
 * autoria da IA ou de automação (`texto_fixo_do_fluxo` e a família de
 * `ehFalaDaIa`): a marca vence o `sent_via`. IA, texto fixo de fluxo, lembrete,
 * campanha e regra de automação gravam `ai` e não contam.
 *
 * Não são fala de ninguém, e a régua passa para a mensagem anterior:
 *  - a saída do celular até 10 s depois do inbound: a saudação ou a ausência
 *    automática do WhatsApp Business (a régua de `silencio-desde-a-nossa-resposta.ts`);
 *  - o eco do nosso próprio envio gravado como `external_device`: marcado pela
 *    ingestão (`eco_de_envio_nosso`) ou com o mesmo id bare (a cauda depois do
 *    último `_`) de uma saída `ai`/`user` da conversa — o casamento de
 *    `bloqueios-obrigatorios.ts`.
 *
 * ─── Falha FECHADA ──────────────────────────────────────────────────────────
 *
 * As outras guardas da varredura falham abertas: sem elas, é o comportamento
 * de antes. Esta estreita o público que o dono escolheu, então devolve só quem
 * ela PROVOU. Nada depois do inbound, só mensagens que não contam até o teto da
 * leitura, ou eco que não deu para descartar: fica de fora, e o tick seguinte
 * pergunta de novo. Erro de leitura LANÇA; a varredura não inscreve ninguém do
 * ponteiro naquele tick e loga.
 *
 * ─── O teto ──────────────────────────────────────────────────────────────────
 *
 * Devolve também o horário da fala decisiva: com o parâmetro, a varredura mede
 * o teto do silêncio dela, e não da entrada do contato (a equipe que responde na
 * segunda o que chegou no sábado ainda retoma). A fala só é RESPOSTA até
 * `PRAZO_DA_RESPOSTA_DA_EQUIPE_MS` depois da entrada; a regra mora em
 * `silence-sweep.ts`.
 *
 * ─── Custo ──────────────────────────────────────────────────────────────────
 *
 * Uma leitura por candidato, de trás para frente em
 * `idx_messages_conversation_sent`, com LIMIT; mais uma só quando a decisiva é
 * do celular (a conferência do eco). Sem memo: a varredura só pergunta por
 * quem passou pelas outras guardas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { MARCA_DO_AVISO } from "@/lib/agent-engine/agent/aviso-fora-do-horario";
import { MARCA_DE_ECO_NOSSO } from "@/lib/escalacao/fala-da-equipe";

import { MARCA_DO_TEXTO_FIXO_DO_FLUXO, type CandidatoDoSilencio } from "./resposta-a-automacao";
import { ECO_AUTOMATICO_DO_CELULAR_MS } from "./silencio-desde-a-nossa-resposta";

/**
 * Até quando, depois da última mensagem do contato, a fala da equipe ainda é
 * RESPOSTA a ela. Mais que isso é mensagem nova para contato frio — lista de
 * transmissão, campanha pelo celular — e contar o silêncio dela rearmaria o
 * fluxo para quem não falou com ninguém.
 */
export const PRAZO_DA_RESPOSTA_DA_EQUIPE_MS = 7 * 24 * 3_600_000;

/** "Chegou ao contato" — o mesmo conjunto das outras guardas. Fila e falha ninguém leu. */
const STATUS_ENTREGUE = ["sent", "delivered", "read"];

/** Linhas lidas por consulta. Mensagens que não contam até aqui, sem uma decisiva: não provado. */
const TETO_DA_LEITURA = 10;

/** Autoria lida por caminho JSON, como em `resposta-a-automacao.ts`; `->>` devolve texto. */
const SELECT_DA_SAIDA = [
  "id",
  "sent_via",
  "sent_at",
  "external_id",
  "ai_actor_id:metadata->>ai_actor_id",
  "ai_generated:metadata->>ai_generated",
  "texto_escrito_pela_ia:metadata->>texto_escrito_pela_ia",
  `aviso_fora_do_horario:metadata->>${MARCA_DO_AVISO}`,
  `texto_fixo_do_fluxo:metadata->>${MARCA_DO_TEXTO_FIXO_DO_FLUXO}`,
  "aviso_de_escalacao:metadata->>aviso_de_escalacao",
  `eco_de_envio_nosso:metadata->>${MARCA_DE_ECO_NOSSO}`,
].join(", ");

interface Saida {
  id: string;
  sent_via: string | null;
  sent_at: string;
  external_id: string | null;
  ai_actor_id: string | null;
  ai_generated: string | null;
  texto_escrito_pela_ia: string | null;
  aviso_fora_do_horario: string | null;
  texto_fixo_do_fluxo: string | null;
  aviso_de_escalacao: string | null;
  eco_de_envio_nosso: string | null;
}

function ehFalaDaEquipe(s: Saida): boolean {
  if (s.sent_via !== "user" && s.sent_via !== "external_device") return false;
  if (typeof s.ai_actor_id === "string") return false;
  return ![s.ai_generated, s.texto_escrito_pela_ia, s.aviso_fora_do_horario, s.texto_fixo_do_fluxo, s.aviso_de_escalacao].includes(
    "true",
  );
}

/** O `regexp_replace(external_id, '^.*_', '')` de `bloqueios-obrigatorios.ts`. */
const idBare = (externalId: string) => externalId.slice(externalId.lastIndexOf("_") + 1);

/** A linha do celular é eco de uma saída nossa (`ai`/`user`) da mesma conversa? */
async function ehEcoDeSaidaNossa(admin: SupabaseClient, orgId: string, conversationId: string, s: Saida): Promise<boolean> {
  if (s.eco_de_envio_nosso === "true") return true;
  if (s.external_id === null) return false;
  const bare = idBare(s.external_id);
  // LIKE pelo fim, fora de `or` (que pediria escapar o `.` e a `,` do id de
  // outro canal); a cauda exata quem confere é o JS.
  const { data, error } = await admin
    .from("messages")
    .select("external_id")
    .eq("organization_id", orgId)
    .eq("conversation_id", conversationId)
    .eq("direction", "outbound")
    .in("sent_via", ["ai", "user"])
    .neq("id", s.id)
    .like("external_id", `%${bare}`)
    .limit(TETO_DA_LEITURA);
  if (error) throw new Error(`silencio_depois_da_equipe_query_failed: ${error.message}`);
  const linhas = (data ?? []) as Array<{ external_id: string | null }>;
  // Teto batido: o eco não foi descartado, e o que não se prova não conta.
  if (linhas.length >= TETO_DA_LEITURA) return true;
  return linhas.some((l) => l.external_id !== null && idBare(l.external_id) === bare);
}

/**
 * Dos candidatos do silêncio, os contatos cuja última mensagem nossa depois da
 * última deles foi de uma pessoa da equipe, com o `sent_at` dessa fala. Devolve
 * só os provados. Erro de leitura LANÇA `silencio_depois_da_equipe_query_failed`;
 * a varredura falha fechada.
 */
export async function contatosCujaUltimaFalaFoiDaEquipe(
  admin: SupabaseClient,
  orgId: string,
  candidatos: CandidatoDoSilencio[],
): Promise<Map<string, string>> {
  const daEquipe = new Map<string, string>();
  for (const candidato of candidatos) {
    const inboundMs = Date.parse(candidato.inboundAt);
    if (!Number.isFinite(inboundMs)) continue;
    const { data, error } = await admin
      .from("messages")
      .select(SELECT_DA_SAIDA)
      .eq("organization_id", orgId)
      .eq("conversation_id", candidato.conversationId)
      .eq("direction", "outbound")
      .in("status", STATUS_ENTREGUE)
      .gt("sent_at", candidato.inboundAt)
      .order("sent_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(TETO_DA_LEITURA);
    if (error) throw new Error(`silencio_depois_da_equipe_query_failed: ${error.message}`);
    for (const s of (data ?? []) as unknown as Saida[]) {
      if (s.sent_via === "external_device") {
        if (Date.parse(s.sent_at) <= inboundMs + ECO_AUTOMATICO_DO_CELULAR_MS) continue;
        if (await ehEcoDeSaidaNossa(admin, orgId, candidato.conversationId, s)) continue;
      }
      if (ehFalaDaEquipe(s)) daEquipe.set(candidato.contactId, s.sent_at);
      break;
    }
  }
  return daEquipe;
}
