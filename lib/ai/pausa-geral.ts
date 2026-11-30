/**
 * A IA PAUSADA NA ORGANIZAÇÃO INTEIRA — o botão "Pausar a IA" do Início.
 *
 * Mora em `organizations.settings.atendimento.ia_pausada`:
 * `{ desde, por_user_id, por_nome }` quando pausada; ausente ou `null` quando
 * ligada. Sem coluna nova: o gate de elegibilidade e os fatos do follow-up já
 * leem `organizations.settings`, e a publicação não pede reaplicar o banco.
 *
 * O que a pausa cala (cada um lê `iaPausadaNaOrganizacao` daqui):
 *  - o turno do agente: `decidirElegibilidade` (drain, começo do turno, envio
 *    bolha a bolha, runtime antigo) — a mensagem fica na Caixa de entrada;
 *  - os follow-ups: `decidirEnvio` ADIA o passo (nunca descarta) e o retorno
 *    agendado espera, rechecando a cada `RECHECAGEM_DA_PAUSA_MS`;
 *  - a automação "Mensagem escrita pela IA": adia pelo `postponeUntil`.
 * Lembretes da agenda e envios que uma pessoa mandou seguem.
 *
 * Valor presente e torto conta como PAUSADA: é alavanca de segurança, e quem
 * a vê pausada na tela religa com um clique (que grava `null`).
 *
 * Módulo puro (só Zod): a tela, o gate e as rotas importam daqui.
 */
import { z } from "zod";

import { settingsComAtendimento } from "@/lib/escalacao/pausa-por-resposta-humana";

/** De quanto em quanto tempo o que esperou a pausa confere de novo se a IA voltou. */
export const RECHECAGEM_DA_PAUSA_MS = 10 * 60_000;

export interface PausaGeralDaIA {
  /** ISO-8601; `null` só quando o valor gravado estava torto. */
  desde: string | null;
  por_user_id: string | null;
  /** Nome de quem pausou, guardado no clique: é o registro do que aconteceu, não um espelho do perfil. */
  por_nome: string | null;
}

const gravadaSchema = z
  .object({
    desde: z.string().datetime({ offset: true }),
    por_user_id: z.string().uuid().nullable(),
    por_nome: z.string().max(200).nullable(),
  })
  .strict();

/** `null` = IA ligada. Nunca lança. */
export function lerPausaGeralDaIA(settings: unknown): PausaGeralDaIA | null {
  const bruto = (settings as { atendimento?: { ia_pausada?: unknown } } | null | undefined)?.atendimento?.ia_pausada;
  if (bruto === undefined || bruto === null || bruto === false) return null;
  const r = gravadaSchema.safeParse(bruto);
  return r.success ? r.data : { desde: null, por_user_id: null, por_nome: null };
}

export function iaPausadaNaOrganizacao(settings: unknown): boolean {
  return lerPausaGeralDaIA(settings) !== null;
}

/** Os `settings` com a pausa trocada, e SÓ ela: o resto do jsonb sobrevive. `null` religa. */
export function settingsComPausaGeral(
  settings: unknown,
  pausa: { desde: string; por_user_id: string | null; por_nome: string | null } | null,
): Record<string, unknown> {
  return settingsComAtendimento(settings, "ia_pausada", pausa);
}
