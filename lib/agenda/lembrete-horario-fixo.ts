/**
 * LEMBRETE EM DIA E HORÁRIO FIXOS (migration 0443).
 *
 * O lembrete por antecedência (`reminder_minutes_before` e degraus extras) sai
 * "N minutos antes", e a hora do aviso acompanha a hora da consulta: consulta
 * às 16h recebe a véspera às 16h. A clínica pediu outra régua (André, 29/11):
 * a confirmação sai às 9h da véspera, um lembrete curto às 7h do próprio dia e,
 * na consulta de acompanhamento, um aviso 15 dias antes. É dia e hora de
 * PAREDE, no fuso do compromisso, e não distância.
 *
 * `calendar_event_types.reminder_fixed_steps` guarda a lista. Vazia = vale a
 * antecedência de sempre; com passos, eles SUBSTITUEM a antecedência.
 *
 * ─── Por que não reaproveita `degrausPendentes` ────────────────────────────
 *
 * Aquela regra pergunta "qual degrau já saiu?" a uma lista de minutos, e em
 * horário fixo a distância de cada passo muda com a hora da consulta. Aqui a
 * pergunta é feita ao CARIMBO (`reminder_sent_at`, gravado antes do envio na
 * mesma rodada em que o alvo venceu): passo cujo alvo é anterior ao último
 * carimbo já saiu, ou foi coberto por um aviso mais próximo. Isso cobre de uma
 * vez as três situações que aquela função resolve com três guardas:
 *
 * - **cron parado:** os vencidos voltam juntos, o chamador manda UMA mensagem,
 *   e o carimbo daquela rodada é posterior a todos eles;
 * - **remarcação para mais longe:** o alvo novo fica depois do carimbo e volta
 *   a ser candidato;
 * - **troca de regra** (o aviso de 24h já saiu e o tipo passa para horário
 *   fixo): a véspera das 9h tem alvo anterior ao carimbo e não sai de novo.
 *   Envio em dobro é pior que não-envio.
 *
 * As outras duas guardas são as de sempre: alvo que passou ANTES de a data ser
 * marcada nunca sai (#2223/#2230), e aviso de véspera ou mais longe que cairia
 * no MESMO DIA da marcação também não (#2349): quem marcou às 8h para amanhã
 * não precisa de "lembrando da sua consulta" às 9h.
 */
import { z } from "zod";

import { instanteDe, partesNoFuso } from "@/lib/agenda/fuso";

/** Até 4 avisos: a antecedência aceita 1 principal + 3 extras, a mesma conta. */
export const MAXIMO_DE_PASSOS_FIXOS = 4;
/** O teto da varredura do cron é 30 dias (`MAIOR_ANTECEDENCIA_MS`). */
export const MAXIMO_DE_DIAS_ANTES = 30;

export const passoDoLembreteFixoSchema = z.object({
  /** 0 = no próprio dia da consulta; 1 = véspera. */
  days_before: z.number().int().min(0).max(MAXIMO_DE_DIAS_ANTES),
  /** Hora de parede, `HH:MM` em 24h, no fuso do compromisso. */
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Horário inválido: use HH:MM." }),
  /**
   * Este aviso pede o SIM. Só vale com "Pedir confirmação no lembrete" ligado
   * no tipo: aquela chave é a que faz o SIM do paciente valer
   * (`lib/agenda/confirmacao-do-lembrete.ts`).
   */
  asks_confirmation: z.boolean(),
});

export type PassoDoLembreteFixo = z.infer<typeof passoDoLembreteFixoSchema>;

/** Do mais antecipado ao mais próximo da consulta, sem repetidos. */
export function ordenarPassos(passos: readonly PassoDoLembreteFixo[]): PassoDoLembreteFixo[] {
  const vistos = new Set<string>();
  return [...passos]
    .sort((a, b) => b.days_before - a.days_before || a.time.localeCompare(b.time))
    .filter((p) => {
      const chave = `${p.days_before}@${p.time}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
}

/**
 * A lista do banco, validada. Nunca lança: lista que não confere vira vazia, e
 * o tipo volta à antecedência de sempre em vez de derrubar a rodada de todas as
 * organizações. O CHECK da 0443 garante a forma de array; o resto é daqui.
 */
export function lerPassosFixos(bruto: unknown): PassoDoLembreteFixo[] {
  const lido = z.array(passoDoLembreteFixoSchema).max(MAXIMO_DE_PASSOS_FIXOS).safeParse(bruto);
  return lido.success ? ordenarPassos(lido.data) : [];
}

/** O instante em que o passo vence: N dias antes da DATA da consulta (no fuso), à hora pedida. */
export function alvoDoPasso(comeca: Date, passo: PassoDoLembreteFixo, fuso: string): Date {
  const dia = partesNoFuso(comeca, fuso);
  // A conta do dia em UTC puro só para atravessar mês e ano; a hora é da parede.
  const data = new Date(Date.UTC(dia.ano, dia.mes - 1, dia.dia - passo.days_before));
  const [hora, minuto] = passo.time.split(":").map(Number);
  return instanteDe(
    { ano: data.getUTCFullYear(), mes: data.getUTCMonth() + 1, dia: data.getUTCDate(), hora, minuto },
    fuso,
  );
}

function mesmoDiaNoFuso(a: Date, b: Date, fuso: string): boolean {
  const x = partesNoFuso(a, fuso);
  const y = partesNoFuso(b, fuso);
  return x.ano === y.ano && x.mes === y.mes && x.dia === y.dia;
}

export interface PassoPendente {
  passo: PassoDoLembreteFixo;
  alvo: Date;
  /**
   * Distância do alvo à consulta, em minutos. É o que entra em
   * `reminder_sent_offsets_minutes`: a coluna continua dizendo "a quantos
   * minutos da consulta saiu cada aviso", nos dois modos.
   */
  antecedenciaMin: number;
}

/**
 * Quais passos venceram e ainda não saíram, do mais antecipado ao mais próximo.
 * Quem chama manda UMA mensagem e carimba todos (a mesma regra dos degraus).
 */
export function passosFixosPendentes(input: {
  agora: Date;
  comeca: Date;
  passos: readonly PassoDoLembreteFixo[];
  fuso: string;
  /** Quando ESTA data foi marcada: `starts_at_marked_at ?? created_at`. */
  marcadoEm: Date | null;
  /** `reminder_sent_at`: o último carimbo de envio. */
  enviadoEm: Date | null;
}): PassoPendente[] {
  if (input.comeca.getTime() <= input.agora.getTime()) return [];
  return input.passos
    .map((passo) => {
      const alvo = alvoDoPasso(input.comeca, passo, input.fuso);
      return { passo, alvo, antecedenciaMin: Math.round((input.comeca.getTime() - alvo.getTime()) / 60_000) };
    })
    .filter(({ passo, alvo }) => {
      if (alvo.getTime() > input.agora.getTime()) return false;
      if (alvo.getTime() >= input.comeca.getTime()) return false;
      if (input.enviadoEm && alvo.getTime() <= input.enviadoEm.getTime()) return false;
      if (input.marcadoEm && alvo.getTime() <= input.marcadoEm.getTime()) return false;
      if (input.marcadoEm && passo.days_before >= 1 && mesmoDiaNoFuso(alvo, input.marcadoEm, input.fuso)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.alvo.getTime() - b.alvo.getTime());
}
