// @vitest-environment node
/**
 * O WATCHER DE SLA CONTA O MESMO TIPO DE DIA QUE O `due_at` (#2346).
 *
 * O cron `app/api/v1/cron/lgpd-sla-watcher` selecionava por
 * `received_at <= agora − 5 dias` (data_request) e `− 10 dias` (redact): DIAS
 * CORRIDOS. O prazo que ele antecipa (`due_at`) é contado em DIAS ÚTEIS
 * (`computeDueAt`), então o alarme chegava SEMPRE antes do marco: com o
 * calendário brasileiro, um data_request recebido em 2026-11-10 disparava em
 * 2026-11-15, dois dias antes do D+5 útil (2026-11-17); um redact recebido em
 * 2026-09-14 disparava em 2026-09-24, quatro dias antes (2026-09-28).
 *
 * O conserto não muda o NÚMERO do limiar (5 e 10): muda a UNIDADE, e a régua
 * passa a ser a do escritor de `due_at` — no fork, o dia do recebimento no fuso
 * da organização (`diaDoRecebimento`) + `computeDueAt`.
 *
 * Portado do projeto original (DeskcommCRM, PR #5986 de webtecnica), sem os
 * casos de Portugal: o fork só tem o calendário brasileiro.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { HOLIDAYS_BR_ISO } from "@/lib/lgpd/holidays-br";
import { computeDueAt, diaDoRecebimento, limiarDeDiasUteisAtingido } from "@/lib/lgpd/sla";

const DIA_MS = 86_400_000;
const RAIZ = process.cwd();
const ROTA = "app/api/v1/cron/lgpd-sla-watcher/route.ts";
const FERIADOS_BR = new Set(HOLIDAYS_BR_ISO);

/** O dia civil do instante, no eixo em que `computeDueAt` conta. */
const civil = (instante: Date): string => instante.toISOString().slice(0, 10);

/** `YYYY-MM-DD` → meia-noite UTC daquele dia. */
const dia = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

/** A CONTA ANTIGA, transcrita: limiar em DIAS CORRIDOS desde o recebimento. */
const limiarEmDiasCorridos = (recebido: string, dias: number): string =>
  civil(new Date(dia(recebido).getTime() + dias * DIA_MS));

/** O dia do limiar em DIAS ÚTEIS, pela régua do `due_at`. */
const limiarEmDiasUteis = (recebido: string, dias: number): string =>
  civil(computeDueAt(dia(recebido), dias));

/**
 * Dispara naquele dia? O pedido chega ao meio-dia de São Paulo e o cron roda
 * na `hora` local de São Paulo.
 */
const disparaEm = (recebido: string, dias: number, quando: string, hora = 9): boolean =>
  limiarDeDiasUteisAtingido(
    `${recebido}T12:00:00-03:00`,
    dias,
    new Date(`${quando}T${String(hora).padStart(2, "0")}:00:00-03:00`),
  );

/** O arquivo SEM comentários — o gate mede código, não a prosa sobre o código. */
function codigoSemComentario(arquivo: string): string {
  return readFileSync(join(RAIZ, arquivo), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
}

/** Os números de um mapa `const NOME ... = { chave: N, ... }` do fonte. */
function numerosDoMapa(fonte: string, nome: string): Record<string, number> {
  const bloco = new RegExp(`${nome}[^=]*=\\s*\\{([\\s\\S]*?)\\}`).exec(fonte)?.[1] ?? "";
  const mapa: Record<string, number> = {};
  for (const m of bloco.matchAll(/(\w+)\s*:\s*(\d+)/g)) {
    if (m[1] && m[2]) mapa[m[1]] = Number(m[2]);
  }
  return mapa;
}

describe("o limiar do watcher conta DIAS ÚTEIS, como o due_at (#2346)", () => {
  it("o alarme de D+5 chegava 2 dias cedo: 15/11 corrido × 17/11 útil", () => {
    expect(limiarEmDiasCorridos("2026-11-10", 5)).toBe("2026-11-15"); // a conta antiga
    expect(limiarEmDiasUteis("2026-11-10", 5)).toBe("2026-11-17"); // a régua do due_at
    expect(disparaEm("2026-11-10", 5, "2026-11-15")).toBe(false);
    expect(disparaEm("2026-11-10", 5, "2026-11-17")).toBe(true);
  });

  it("o alarme de D+10 chegava 4 dias cedo: 24/09 corrido × 28/09 útil", () => {
    expect(limiarEmDiasCorridos("2026-09-14", 10)).toBe("2026-09-24");
    expect(limiarEmDiasUteis("2026-09-14", 10)).toBe("2026-09-28");
    expect(disparaEm("2026-09-14", 10, "2026-09-24")).toBe(false);
    expect(disparaEm("2026-09-14", 10, "2026-09-28")).toBe(true);
  });

  it("não dispara ANTES do limiar — dispara no dia dele e nos seguintes", () => {
    const limiar = "2026-11-17";
    for (const quando of ["2026-11-14", "2026-11-15", "2026-11-16"]) {
      expect(disparaEm("2026-11-10", 5, quando), quando).toBe(false);
    }
    for (const quando of [limiar, "2026-11-18", "2026-11-19", "2026-12-31"]) {
      expect(disparaEm("2026-11-10", 5, quando), quando).toBe(true);
    }
    // O dia do limiar dispara do primeiro ao último minuto dele, no fuso da clínica.
    for (const hora of [0, 6, 12, 18, 23]) {
      expect(disparaEm("2026-11-10", 5, limiar, hora), `${hora}h`).toBe(true);
    }
  });

  it("o dia ANTERIOR ao limiar, no último minuto, ainda não dispara", () => {
    expect(disparaEm("2026-11-10", 5, "2026-11-16", 23)).toBe(false);
    expect(disparaEm("2026-11-10", 5, "2026-11-17", 0)).toBe(true);
  });

  it("o recebimento é lido no fuso da organização, como o due_at", () => {
    // Quinta 12/11/2026, 22h30 em São Paulo = sexta 01h30 em UTC. O escritor de
    // `due_at` conta da QUINTA; lido em UTC, o limiar passaria a sexta 20/11
    // (feriado) e cairia em 23/11.
    const recebido = "2026-11-13T01:30:00.000Z";
    const doDueAt = civil(computeDueAt(diaDoRecebimento(new Date(recebido), "America/Sao_Paulo"), 5));
    expect(doDueAt).toBe("2026-11-19");
    expect(limiarDeDiasUteisAtingido(recebido, 5, new Date("2026-11-19T12:00:00.000Z"))).toBe(true);
    expect(limiarDeDiasUteisAtingido(recebido, 5, new Date("2026-11-18T12:00:00.000Z"))).toBe(false);
    // O mesmo instante em Tóquio já é sexta: o limiar anda junto com o fuso.
    expect(
      limiarDeDiasUteisAtingido(recebido, 5, new Date("2026-11-19T12:00:00.000Z"), "Asia/Tokyo"),
    ).toBe(false);
  });

  it("o feriado móvel entra na conta do limiar (Sexta-feira Santa de 2031)", () => {
    // Recebido segunda 07/04/2031, D+5 úteis: 08, 09, 10, [11 = Sexta-feira
    // Santa], 14, 15 → o 5.º dia útil é 15/04, não 14/04.
    expect(FERIADOS_BR.has("2031-04-11")).toBe(true);
    expect(limiarEmDiasUteis("2031-04-07", 5)).toBe("2031-04-15");
    expect(disparaEm("2031-04-07", 5, "2031-04-14")).toBe(false);
    expect(disparaEm("2031-04-07", 5, "2031-04-15")).toBe(true);
    // A conta antiga disparava no sábado 12/04 — três dias antes.
    expect(limiarEmDiasCorridos("2031-04-07", 5)).toBe("2031-04-12");
  });

  it("pedido recebido na sexta com D+1 vence na segunda, e o limiar não cai em fim de semana", () => {
    expect(limiarEmDiasUteis("2026-11-13", 1)).toBe("2026-11-16");
    expect(disparaEm("2026-11-13", 1, "2026-11-14")).toBe(false); // sábado
    expect(disparaEm("2026-11-13", 1, "2026-11-15")).toBe(false); // domingo
    expect(disparaEm("2026-11-13", 1, "2026-11-16")).toBe(true); // segunda
  });

  it("os prazos de 2026 continuam os mesmos valores de antes (o conserto não mexe no prazo)", () => {
    expect(limiarEmDiasUteis("2026-09-14", 15)).toBe("2026-10-05");
    expect(limiarEmDiasUteis("2026-04-29", 15)).toBe("2026-05-21"); // pula 01/05
    expect(limiarEmDiasUteis("2026-12-23", 15)).toBe("2027-01-15"); // Natal + Ano Novo
    expect(limiarEmDiasUteis("2026-02-13", 15)).toBe("2026-03-10"); // pula Carnaval
  });

  it("a rota conta o limiar por `limiarDeDiasUteisAtingido`, com o fuso da organização", () => {
    const fonte = codigoSemComentario(ROTA);
    expect(fonte).toContain("limiarDeDiasUteisAtingido(");
    expect(fonte).toContain("timezone");
    // A conta antiga: `5 * 86_400_000` / `10 * 86_400_000` no filtro.
    expect(fonte).not.toMatch(/[45]\s*\*\s*86_400_000/);
    expect(fonte).not.toMatch(/10\s*\*\s*86_400_000/);
    // E o limiar por tipo continua sendo 5 e 10 — o número não mudou.
    expect(numerosDoMapa(fonte, "LIMIAR_EM_DIAS_UTEIS")).toEqual({
      data_request: 5,
      redact: 10,
      store_redact: 10,
    });
  });

  it("o piso do prefiltro é um SUPERCONJUNTO do limiar em dias úteis", () => {
    const fonte = codigoSemComentario(ROTA);
    const pisos = numerosDoMapa(fonte, "PISO_EM_DIAS_CORRIDOS");
    expect(Object.keys(pisos).sort()).toEqual(["data_request", "redact", "store_redact"]);

    /** O MENOR intervalo em dias corridos que N dias úteis podem ocupar. */
    const menorIntervalo = (diasUteis: number): number => {
      let menor = Number.POSITIVE_INFINITY;
      for (let ms = dia("2026-01-01").getTime(); ms <= dia("2027-12-31").getTime(); ms += DIA_MS) {
        const inicio = new Date(ms);
        const fim = computeDueAt(inicio, diasUteis);
        menor = Math.min(menor, Math.round((fim.getTime() - inicio.getTime()) / DIA_MS));
      }
      return menor;
    };

    for (const [tipo, dias] of Object.entries({ data_request: 5, redact: 10, store_redact: 10 })) {
      const piso = pisos[tipo]!;
      expect(piso, `${tipo} sem piso`).toBeGreaterThan(0);
      // −2: o prefiltro compara instantes, e o fuso pode puxar o dia do
      // recebimento um dia para trás.
      expect(piso, `${tipo}: piso ${piso} alto demais`).toBeLessThanOrEqual(menorIntervalo(dias) - 2);
    }
  });

  it("data ilegível não vira alarme — o silêncio é o lado seguro", () => {
    const agora = new Date("2026-11-20T12:00:00.000Z");
    for (const invalido of [null, undefined, "", "não-é-data"]) {
      expect(limiarDeDiasUteisAtingido(invalido, 5, agora)).toBe(false);
    }
  });
});
