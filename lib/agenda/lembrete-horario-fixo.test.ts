import { describe, expect, it } from "vitest";

import {
  alvoDoPasso,
  lerPassosFixos,
  passosFixosPendentes,
  type PassoDoLembreteFixo,
} from "./lembrete-horario-fixo";

const FUSO = "America/Sao_Paulo";
// Segunda 30/11/2026, 10:00 em São Paulo (UTC-3) = 13:00 UTC.
const COMECA = new Date("2026-11-30T13:00:00Z");

const VESPERA: PassoDoLembreteFixo = { days_before: 1, time: "09:00", asks_confirmation: true };
const NO_DIA: PassoDoLembreteFixo = { days_before: 0, time: "07:00", asks_confirmation: false };
const QUINZE: PassoDoLembreteFixo = { days_before: 15, time: "09:00", asks_confirmation: false };
const PASSOS = [QUINZE, VESPERA, NO_DIA];

describe("alvoDoPasso", () => {
  it("véspera às 9h é domingo 09:00 no fuso da clínica", () => {
    expect(alvoDoPasso(COMECA, VESPERA, FUSO).toISOString()).toBe("2026-11-29T12:00:00.000Z");
  });
  it("no dia às 7h é a própria segunda 07:00", () => {
    expect(alvoDoPasso(COMECA, NO_DIA, FUSO).toISOString()).toBe("2026-11-30T10:00:00.000Z");
  });
  it("15 dias antes atravessa o mês", () => {
    expect(alvoDoPasso(COMECA, QUINZE, FUSO).toISOString()).toBe("2026-11-15T12:00:00.000Z");
    const dia3 = new Date("2026-12-03T13:00:00Z");
    expect(alvoDoPasso(dia3, QUINZE, FUSO).toISOString()).toBe("2026-11-18T12:00:00.000Z");
  });
  it("a data da consulta é a do fuso, não a do UTC", () => {
    // Segunda 30/11 às 22:30 em SP = terça 01:30 UTC: a véspera é domingo 29.
    const noite = new Date("2026-12-01T01:30:00Z");
    expect(alvoDoPasso(noite, VESPERA, FUSO).toISOString()).toBe("2026-11-29T12:00:00.000Z");
  });
});

describe("passosFixosPendentes", () => {
  const base = { comeca: COMECA, passos: PASSOS, fuso: FUSO, marcadoEm: new Date("2026-11-01T12:00:00Z"), enviadoEm: null };

  it("antes de qualquer horário, nada sai", () => {
    expect(passosFixosPendentes({ ...base, agora: new Date("2026-11-15T11:59:00Z") })).toEqual([]);
  });

  it("às 9h do dia -15 sai o de 15 dias, sem pedir SIM", () => {
    const r = passosFixosPendentes({ ...base, agora: new Date("2026-11-15T12:02:00Z") });
    expect(r.map((p) => p.passo)).toEqual([QUINZE]);
    expect(r[0]?.antecedenciaMin).toBe(21_660);
  });

  it("o de 15 dias já carimbado não volta; a véspera sai às 9h de domingo", () => {
    const enviadoEm = new Date("2026-11-15T12:02:00Z");
    expect(passosFixosPendentes({ ...base, enviadoEm, agora: new Date("2026-11-20T12:00:00Z") })).toEqual([]);
    const r = passosFixosPendentes({ ...base, enviadoEm, agora: new Date("2026-11-29T12:03:00Z") });
    expect(r.map((p) => p.passo)).toEqual([VESPERA]);
    expect(r[0]?.antecedenciaMin).toBe(1_500);
  });

  it("no dia às 7h sai o lembrete curto", () => {
    const r = passosFixosPendentes({
      ...base,
      enviadoEm: new Date("2026-11-29T12:03:00Z"),
      agora: new Date("2026-11-30T10:01:00Z"),
    });
    expect(r.map((p) => p.passo)).toEqual([NO_DIA]);
  });

  it("depois que a consulta começou, nada sai", () => {
    expect(passosFixosPendentes({ ...base, agora: new Date("2026-11-30T13:00:00Z") })).toEqual([]);
  });

  it("cron parado por pouco: os vencidos voltam juntos, do mais antecipado ao mais próximo, e um carimbo cobre todos", () => {
    const doisNoMesmoDia: PassoDoLembreteFixo[] = [NO_DIA, { days_before: 0, time: "08:00", asks_confirmation: true }];
    const r = passosFixosPendentes({ ...base, passos: doisNoMesmoDia, agora: new Date("2026-11-30T11:05:00Z") });
    expect(r.map((p) => p.passo.time)).toEqual(["07:00", "08:00"]);
    const depois = passosFixosPendentes({
      ...base,
      passos: doisNoMesmoDia,
      enviadoEm: new Date("2026-11-30T11:05:00Z"),
      agora: new Date("2026-11-30T11:10:00Z"),
    });
    expect(depois).toEqual([]);
  });

  it("aviso vencido há mais de 6 horas não sai: ligar '15 dias antes' não dispara para quem já está a menos de 15 dias", () => {
    // Configurado no domingo 29/11 às 08h: a consulta é segunda; o de 15 dias
    // (15/11) e nada mais devem sair agora. A véspera das 9h ainda vai sair.
    expect(passosFixosPendentes({ ...base, agora: new Date("2026-11-29T11:00:00Z") })).toEqual([]);
    const r = passosFixosPendentes({ ...base, agora: new Date("2026-11-29T14:00:00Z") });
    expect(r.map((p) => p.passo)).toEqual([VESPERA]);
  });

  it("horário que passou antes de a consulta ser marcada nunca sai", () => {
    // Marcada domingo às 15h para segunda às 10h: a véspera (domingo 9h) não existiu.
    const r = passosFixosPendentes({
      ...base,
      marcadoEm: new Date("2026-11-29T18:00:00Z"),
      agora: new Date("2026-11-29T18:05:00Z"),
    });
    expect(r).toEqual([]);
    const manha = passosFixosPendentes({
      ...base,
      marcadoEm: new Date("2026-11-29T18:00:00Z"),
      agora: new Date("2026-11-30T10:01:00Z"),
    });
    expect(manha.map((p) => p.passo)).toEqual([NO_DIA]);
  });

  it("marcada no próprio dia do aviso, mais cedo, não recebe aviso de véspera logo depois", () => {
    // Marcada domingo às 8h para segunda: a véspera das 9h sairia uma hora depois.
    const r = passosFixosPendentes({
      ...base,
      marcadoEm: new Date("2026-11-29T11:00:00Z"),
      agora: new Date("2026-11-29T12:02:00Z"),
    });
    expect(r).toEqual([]);
  });

  it("troca de regra no meio do caminho: o aviso de 24h já saído cobre a véspera das 9h", () => {
    // O lembrete antigo saiu domingo às 10h; a véspera das 9h não pode sair de novo.
    const r = passosFixosPendentes({
      ...base,
      enviadoEm: new Date("2026-11-29T13:00:00Z"),
      agora: new Date("2026-11-29T15:00:00Z"),
    });
    expect(r).toEqual([]);
  });

  it("remarcada para mais longe depois do envio: a véspera da data nova sai", () => {
    const novaData = new Date("2026-12-01T13:00:00Z"); // terça 10h
    const r = passosFixosPendentes({
      ...base,
      comeca: novaData,
      enviadoEm: new Date("2026-11-29T12:02:00Z"),
      marcadoEm: new Date("2026-11-29T15:00:00Z"),
      agora: new Date("2026-11-30T12:01:00Z"),
    });
    expect(r.map((p) => p.passo)).toEqual([VESPERA]);
  });
});

describe("lerPassosFixos", () => {
  it("lista inválida vira vazia, sem lançar", () => {
    expect(lerPassosFixos(null)).toEqual([]);
    expect(lerPassosFixos("x")).toEqual([]);
    expect(lerPassosFixos([{ days_before: 1, time: "25:00", asks_confirmation: true }])).toEqual([]);
  });
  it("ordena do mais antecipado ao mais próximo e tira repetido", () => {
    expect(lerPassosFixos([NO_DIA, VESPERA, QUINZE, { ...VESPERA }])).toEqual([QUINZE, VESPERA, NO_DIA]);
  });
});

describe("troca de regra numa consulta cedo (revisão do #614)", () => {
  it("o aviso de 24h que saiu às 07:30 da véspera cobre a véspera das 9h; o das 7h do dia ainda sai", () => {
    const cedo = new Date("2026-11-30T10:30:00Z"); // segunda 07:30 em SP
    const base = {
      comeca: cedo,
      passos: PASSOS,
      fuso: FUSO,
      marcadoEm: new Date("2026-11-01T12:00:00Z"),
      enviadoEm: new Date("2026-11-29T10:30:00Z"), // domingo 07:30, regra antiga
    };
    expect(passosFixosPendentes({ ...base, agora: new Date("2026-11-29T12:02:00Z") })).toEqual([]);
    const manha = passosFixosPendentes({ ...base, agora: new Date("2026-11-30T10:01:00Z") });
    expect(manha.map((p) => p.passo)).toEqual([NO_DIA]);
  });

  it("dois avisos no mesmo dia, com horas de distância: o segundo sai", () => {
    const passos: PassoDoLembreteFixo[] = [NO_DIA, { days_before: 0, time: "09:00", asks_confirmation: false }];
    const r = passosFixosPendentes({
      agora: new Date("2026-11-30T12:01:00Z"),
      comeca: COMECA,
      passos,
      fuso: FUSO,
      marcadoEm: new Date("2026-11-01T12:00:00Z"),
      enviadoEm: new Date("2026-11-30T10:02:00Z"),
    });
    expect(r.map((p) => p.passo.time)).toEqual(["09:00"]);
  });

  it("29 dias é o teto: 30 não passa no schema", () => {
    expect(lerPassosFixos([{ days_before: 30, time: "09:00", asks_confirmation: false }])).toEqual([]);
    expect(lerPassosFixos([{ days_before: 29, time: "09:00", asks_confirmation: false }])).toHaveLength(1);
  });
});
