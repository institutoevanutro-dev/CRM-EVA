/**
 * O período que a grade da Agenda DESENHA — e, portanto, o que ela tem de BUSCAR.
 *
 * Uma função só para as duas coisas. Enquanto a visão Mês desenhava 6 semanas a
 * partir do domingo da semana do dia 1 e a busca pedia só "de 1 a 30", os dias
 * vizinhos (1º de outubro na grade de setembro) apareciam na tela vazios, mesmo
 * com compromisso marcado.
 */
import { addDays, addMonths, startOfDay, startOfMonth, startOfWeek } from "date-fns";

import type { VisaoDaAgenda } from "@/components/agenda/tipos";

import { instanteDe } from "./fuso";

// SEIS semanas sempre, mesmo quando o mês cabe em cinco: uma grade que ora tem
// 5 linhas, ora 6, muda a altura da célula ao virar o mês e quem olhava um dia
// perde a referência.
export const SEMANAS_DA_GRADE_DO_MES = 6;

/** A segunda da semana do dia 1 — a primeira célula da visão Mês (27/11/2026: semana de segunda a sábado). */
export function inicioDaGradeDoMes(ancora: Date): Date {
  return startOfWeek(startOfMonth(ancora), { weekStartsOn: 1 });
}

/** `[de, ate)` da grade, em instantes do fuso do browser: QUAIS DIAS ela desenha. Para buscar, `recorteNoFuso`. */
export function recorteDaVisao(visao: VisaoDaAgenda, ancora: Date): { de: Date; ate: Date } {
  if (visao === "mes") {
    const de = inicioDaGradeDoMes(ancora);
    return { de, ate: addDays(de, SEMANAS_DA_GRADE_DO_MES * 7) };
  }
  if (visao === "semana") {
    const de = startOfWeek(ancora, { weekStartsOn: 1 });
    return { de, ate: addDays(de, 7) };
  }
  const de = startOfDay(ancora);
  return { de, ate: addDays(de, 1) };
}

/**
 * A âncora do período vizinho: para onde as setas do topo levam.
 *
 * Mês anda por MÊS, não por 30 dias: de 31 de janeiro, 30 dias depois é 2 de
 * março, e fevereiro não aparecia. `addMonths` segura o dia no último do mês
 * de chegada (31/01 vira 28/02).
 */
export function ancoraDoPeriodoVizinho(visao: VisaoDaAgenda, ancora: Date, sentido: 1 | -1): Date {
  if (visao === "mes") return addMonths(ancora, sentido);
  return addDays(ancora, sentido * (visao === "semana" ? 7 : 1));
}

/**
 * `[de, ate)` que a tela BUSCA: os mesmos dias da grade, de meia-noite a
 * meia-noite no fuso da ORGANIZAÇÃO.
 *
 * `recorteDaVisao` responde QUAIS DIAS a grade desenha, em hora local do
 * navegador — é assim que ela rotula as colunas. Mas cada compromisso cai na
 * coluna do dia em que acontece no fuso da organização (#1362), então pedir de
 * meia-noite a meia-noite do NAVEGADOR busca um período deslocado: com o
 * navegador em UTC e a organização em São Paulo, o compromisso de domingo às
 * 22h (01h de segunda em UTC) ficava fora da semana, e a coluna saía sem ele.
 *
 * O que atravessa de um fuso para o outro é a DATA de cada borda, nunca o
 * instante: a mesma regra de `semanaSemente`, com a qual esta conta passa a
 * coincidir na semana que a Agenda abre.
 */
export function recorteNoFuso(visao: VisaoDaAgenda, ancora: Date, fuso: string): { de: string; ate: string } {
  const { de, ate } = recorteDaVisao(visao, ancora);
  const meiaNoite = (d: Date) =>
    instanteDe({ ano: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate() }, fuso).toISOString();
  return { de: meiaNoite(de), ate: meiaNoite(ate) };
}
