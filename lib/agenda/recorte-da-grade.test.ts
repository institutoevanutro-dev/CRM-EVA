/**
 * O PERÍODO QUE A AGENDA BUSCA É O DA ORGANIZAÇÃO, não o do navegador.
 *
 * A grade desenha cada compromisso no dia do fuso da organização (#1362), mas a
 * busca pedia de meia-noite a meia-noite do NAVEGADOR. Quem abre a Agenda de
 * outro fuso perdia a ponta da semana: com o navegador em UTC e a organização
 * em São Paulo, o compromisso de domingo às 22h (01h de segunda em UTC) ficava
 * fora da semana pedida, e a coluna de domingo saía sem ele. Medido em
 * 06/12/2026, domingo, 22h18: `agenda-chegou-na-recepcao.spec.ts` vermelha no
 * CI, que roda o navegador em UTC.
 *
 * Os fusos daqui são Tóquio e Honolulu de propósito: nenhuma máquina está nos
 * dois, então o teste fica vermelho em qualquer lugar se a conta voltar a usar
 * o relógio de quem roda.
 */
import { describe, expect, it } from "vitest";

import { ancoraDoPeriodoVizinho, recorteNoFuso } from "./recorte-da-grade";
import { ancoraLocalDoDia } from "./semana-semente";

// Domingo, 06/12/2026 — a semana desenhada vai de segunda 30/11 a domingo 06/12.
const DOMINGO = ancoraLocalDoDia("2026-12-06");

describe("o período que a agenda busca", () => {
  it("a semana começa e termina à meia-noite da ORGANIZAÇÃO", () => {
    expect(recorteNoFuso("semana", DOMINGO, "Asia/Tokyo")).toEqual({
      de: "2026-11-29T15:00:00.000Z", // segunda 30/11, 00:00 em Tóquio
      ate: "2026-12-06T15:00:00.000Z", // segunda 07/12, 00:00 em Tóquio
    });
    expect(recorteNoFuso("semana", DOMINGO, "Pacific/Honolulu")).toEqual({
      de: "2026-11-30T10:00:00.000Z",
      ate: "2026-12-07T10:00:00.000Z",
    });
  });

  it("o compromisso de domingo às 22h em São Paulo está na semana daquele domingo", () => {
    const { de, ate } = recorteNoFuso("semana", DOMINGO, "America/Sao_Paulo");
    const domingoAs22h = "2026-12-07T01:00:00.000Z"; // em UTC já é segunda
    expect(de <= domingoAs22h && domingoAs22h < ate).toBe(true);
  });

  it("o dia e o mês seguem a mesma régua", () => {
    expect(recorteNoFuso("dia", DOMINGO, "Asia/Tokyo")).toEqual({
      de: "2026-12-05T15:00:00.000Z",
      ate: "2026-12-06T15:00:00.000Z",
    });
    // 1º de dezembro de 2026 é terça: a grade do mês abre na segunda 30/11 e desenha 6 semanas.
    expect(recorteNoFuso("mes", DOMINGO, "Asia/Tokyo")).toEqual({
      de: "2026-11-29T15:00:00.000Z",
      ate: "2027-01-10T15:00:00.000Z",
    });
  });

  it("a semana que atravessa a virada do horário de verão tem 169 horas, não 168", () => {
    // Nova York sai do horário de verão no domingo 01/11/2026.
    const { de, ate } = recorteNoFuso("semana", ancoraLocalDoDia("2026-10-28"), "America/New_York");
    expect(de).toBe("2026-10-26T04:00:00.000Z");
    expect(ate).toBe("2026-11-02T05:00:00.000Z");
  });
});

/**
 * AS SETAS DO TOPO. Na visão Mês elas andavam 30 DIAS: de 31 de janeiro caíam em
 * 2 de março, e fevereiro não aparecia nunca para quem navegava a partir do fim
 * do mês (ressalva da revisão do #709).
 */
describe("o período vizinho", () => {
  const mesDe = (d: Date) => [d.getFullYear(), d.getMonth() + 1];

  it("no mês, anda um MÊS: de 31/01 vai a fevereiro, e de 31/03 volta a fevereiro", () => {
    expect(mesDe(ancoraDoPeriodoVizinho("mes", ancoraLocalDoDia("2026-01-31"), 1))).toEqual([2026, 2]);
    expect(mesDe(ancoraDoPeriodoVizinho("mes", ancoraLocalDoDia("2026-03-31"), -1))).toEqual([2026, 2]);
  });

  it("doze passos a partir do dia 31 mostram os doze meses, sem pular nem repetir", () => {
    let d = ancoraLocalDoDia("2026-01-31");
    const meses: number[] = [];
    for (let i = 0; i < 12; i++) {
      d = ancoraDoPeriodoVizinho("mes", d, 1);
      meses.push(d.getMonth() + 1);
    }
    expect(meses).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1]);
  });

  it("na semana anda 7 dias e no dia anda 1, para os dois lados", () => {
    const quarta = ancoraLocalDoDia("2026-12-09");
    expect(ancoraDoPeriodoVizinho("semana", quarta, 1)).toEqual(ancoraLocalDoDia("2026-12-16"));
    expect(ancoraDoPeriodoVizinho("semana", quarta, -1)).toEqual(ancoraLocalDoDia("2026-12-02"));
    expect(ancoraDoPeriodoVizinho("dia", quarta, 1)).toEqual(ancoraLocalDoDia("2026-12-10"));
    expect(ancoraDoPeriodoVizinho("dia", quarta, -1)).toEqual(ancoraLocalDoDia("2026-12-08"));
  });
});
