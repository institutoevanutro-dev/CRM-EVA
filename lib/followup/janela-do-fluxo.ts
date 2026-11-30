/**
 * O horário de envio PRÓPRIO de um fluxo de follow-up (migration 0444,
 * `followup_flow_pointers.send_window`).
 *
 * O "Horário de envio" da organização vale para todos os fluxos juntos e usa os
 * mesmos horários em todos os dias escolhidos. Um fluxo pode precisar de outra
 * régua: o de marcação de consulta sai no fim de semana, o acompanhamento de
 * paciente não. Por isso o horário do fluxo é uma lista de FAIXAS, cada uma com
 * os seus dias e horários (ex.: seg–sex 9h–20h + sáb–dom 0h–23h59).
 *
 * `null` = segue o horário da organização. Com faixas, elas substituem a janela
 * da organização para este fluxo; a janela do número (`channel_knobs`) continua
 * valendo por cima. O fuso é o da organização, nunca do corpo.
 *
 * Módulo puro (só Zod): a tela importa daqui sem levar o `pg` junto.
 */
import { z } from 'zod';

export const HORA = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

export function minutos(hhmm: string): number {
  const m = HORA.exec(hhmm)!;
  return Number(m[1]) * 60 + Number(m[2]);
}

export const intervaloSchema = z
  .object({ inicio: z.string().regex(HORA), fim: z.string().regex(HORA) })
  .strict()
  .refine((i) => minutos(i.fim) > minutos(i.inicio), { message: 'fim deve ser depois do início' });

/**
 * Uma faixa: dias (0 = domingo … 6 = sábado) com UM horário. Dois horários no
 * mesmo dia (ex.: almoço fora) são duas faixas — é o que a tela edita, e um
 * segundo intervalo aceito aqui seria apagado em silêncio no próximo salvar.
 * `intervalos` continua lista para ter a mesma forma da janela da organização.
 */
export const faixaDeEnvioSchema = z
  .object({
    dias: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    intervalos: z.array(intervaloSchema).min(1).max(1),
  })
  .strict();

export const janelaDoFluxoSchema = z.object({ faixas: z.array(faixaDeEnvioSchema).min(1).max(7) }).strict();
export type JanelaDoFluxo = z.infer<typeof janelaDoFluxoSchema>;

/** A forma da janela que `dentroDaJanela`/`proximaAbertura` entendem. */
export interface JanelaComFuso {
  timezone: string;
  dias: number[];
  intervalos: Array<{ inicio: string; fim: string }>;
}

/**
 * `undefined` = o fluxo segue o horário da organização (coluna nula).
 * `null` = valor presente e ilegível: quem chama não envia (falha fechada).
 * Lista = as faixas do fluxo, já com o fuso da organização.
 */
export function lerJanelaDoFluxo(bruto: unknown, fuso: string): JanelaComFuso[] | null | undefined {
  if (bruto === null || bruto === undefined) return undefined;
  const parsed = janelaDoFluxoSchema.safeParse(bruto);
  if (!parsed.success) return null;
  return parsed.data.faixas.map((f) => ({ timezone: fuso, dias: f.dias, intervalos: f.intervalos }));
}
