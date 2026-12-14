/**
 * A conexão diz `WORKING`, as mensagens CHEGAM, mas chegam horas depois.
 *
 * ─── O defeito, medido (02/12/2026, Instituto) ──────────────────────────────
 *
 * Da noite de 01/12 até a tarde de 02/12 o número da clínica ficou `WORKING`
 * recebendo em lotes de ~25 mensagens a cada reconexão (~50 min), com atraso
 * de até ~18 h entre o paciente enviar e o CRM gravar. A IA respondeu às 08h38
 * uma mensagem escrita 16 h antes. O vigia de surdez
 * (`lib/channels/vigia-de-surdez.ts`) não viu nada: a regra dele é "nada
 * entrou desde a queda", e aqui entrava. O reinício suave também não curou;
 * só re-parear com QR curou.
 *
 * ─── A regra ────────────────────────────────────────────────────────────────
 *
 * O atraso de uma mensagem é `created_at − sent_at` (`sent_at` vem do
 * WhatsApp; o normal medido é 1–2 s). Suspeita: nas últimas 2 h, pelo menos 3
 * mensagens chegaram com mais de 15 min de atraso, e elas vieram em mais de um
 * lote (gravadas com 20 min ou mais de distância). Um lote só é o que uma
 * queda comum do servidor também produz, e para isso não há o que reconectar.
 *
 * Ação: só aviso (Central + celular), nunca reinício: o reinício não cura esse
 * defeito, e reiniciar não faz o aviso desnecessário. O aviso sai uma vez a
 * cada 3 h por número e fecha sozinho quando as mensagens voltam a chegar na
 * hora.
 *
 * Custo: dentro da janela de horário do canal, uma leitura das inbound das
 * últimas 2 h por sessão a cada rodada (5 min), pelo índice de
 * `messages.channel_session_id`. Fora da janela, nenhuma.
 *
 * A outra metade, a IA não responder mensagem velha, mora no drain
 * (`lib/agent-engine/edge/crm/drain.ts`) e usa `IA_ATRASO_MAXIMO_MS`.
 */

/** Atraso a partir do qual a mensagem conta como atrasada para o vigia. */
export const ATRASO_SUSPEITO_MS = 15 * 60_000;
/** Quanto para trás o vigia olha (pelo `created_at`). */
export const ATRASO_JANELA_MS = 2 * 60 * 60_000;
/** Mensagens atrasadas mínimas na janela. */
export const ATRASO_MINIMO_DE_MENSAGENS = 3;
/** Distância mínima entre a primeira e a última atrasada: dois lotes, não um. */
export const ATRASO_ESPALHAMENTO_MINIMO_MS = 20 * 60_000;
/** Um aviso por número dentro deste intervalo, aberto ou já fechado. */
export const ATRASO_INTERVALO_DO_AVISO_MS = 3 * 60 * 60_000;

/** Acima disto a IA não responde a mensagem: a equipe é avisada. */
export const IA_ATRASO_MAXIMO_MS = 2 * 60 * 60_000;

export interface EntradaAtrasada {
  created_at: string;
  sent_at: string | null;
}

/** `created_at − sent_at` em ms; `null` quando uma das datas falta ou é ilegível. */
export function atrasoDaEntrega(createdAt: string | null | undefined, sentAt: string | null | undefined): number | null {
  if (!createdAt || !sentAt) return null;
  const d = Date.parse(createdAt) - Date.parse(sentAt);
  return Number.isFinite(d) ? d : null;
}

export type DecisaoDeAtraso =
  | { acao: "avisar"; atrasadas: number; maiorAtrasoMs: number }
  | { acao: "normal" }
  | { acao: "sem_dado" };

/**
 * `mensagens`: as inbound da sessão gravadas na janela. "normal" quer dizer
 * que entrou mensagem e nenhuma atrasada, e é o que fecha um aviso aberto.
 */
export function decidirVigiaDeAtraso(mensagens: EntradaAtrasada[]): DecisaoDeAtraso {
  const comAtraso = mensagens
    .map((m) => ({ gravada: Date.parse(m.created_at), atraso: atrasoDaEntrega(m.created_at, m.sent_at) }))
    .filter((m): m is { gravada: number; atraso: number } => m.atraso !== null && Number.isFinite(m.gravada));
  if (comAtraso.length === 0) return { acao: "sem_dado" };

  const atrasadas = comAtraso.filter((m) => m.atraso > ATRASO_SUSPEITO_MS);
  if (atrasadas.length === 0) return { acao: "normal" };
  if (atrasadas.length < ATRASO_MINIMO_DE_MENSAGENS) return { acao: "sem_dado" };

  const gravadas = atrasadas.map((m) => m.gravada);
  if (Math.max(...gravadas) - Math.min(...gravadas) < ATRASO_ESPALHAMENTO_MINIMO_MS) return { acao: "sem_dado" };
  return { acao: "avisar", atrasadas: atrasadas.length, maiorAtrasoMs: Math.max(...atrasadas.map((m) => m.atraso)) };
}

const TITULO_DO_ATRASO = '" está recebendo mensagens com atraso';

/** O título é do aviso de atraso? É por ele que o celular e o fechamento o reconhecem. */
export function ehAvisoDeAtraso(titulo: string | null | undefined): boolean {
  return Boolean(titulo?.startsWith('WhatsApp "') && titulo.endsWith(TITULO_DO_ATRASO));
}

function duracao(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto === 0 ? `${h} h` : `${h} h ${resto} min`;
}

export function avisoDeAtraso(a: { apelido: string; atrasadas: number; maiorAtrasoMs: number }): { title: string; body: string } {
  return {
    title: `WhatsApp "${a.apelido}${TITULO_DO_ATRASO}`,
    body:
      `Um administrador pode reconectar em Configurações › Conexões lendo o QR no celular do número: reiniciar não resolve. ` +
      `Nas últimas 2 h, ${a.atrasadas} mensagens chegaram ao CRM com atraso, a maior com ${duracao(a.maiorAtrasoMs)}. ` +
      `A IA não responde mensagem que chega com mais de ${duracao(IA_ATRASO_MAXIMO_MS)}: essas conversas aparecem na Central para a equipe responder.`,
  };
}

/** O aviso por conversa quando a IA fica calada. Sem dado do cliente: só a idade. */
export function avisoDeMensagemAtrasada(atrasoMs: number): { title: string; body: string } {
  return {
    title: "Mensagem chegou atrasada e a IA não respondeu",
    body:
      `O WhatsApp entregou ao CRM uma mensagem enviada há ${duracao(atrasoMs)}. ` +
      `A IA ficou calada para não responder fora de hora. Responda você e confira no celular se há outras mensagens desta pessoa que não chegaram.`,
  };
}
