import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";

import { nomeDaHabilidade } from "./nome-da-habilidade";

describe("nomeDaHabilidade", () => {
  it("as do catálogo têm nome escrito à mão, com acento, e tradução", () => {
    expect(nomeDaHabilidade("objecao-preco")).toBe("Objeção de preço");
    expect(nomeDaHabilidade("agendamento")).toBe("Agendamento");
    expect(DICIONARIO["Objeção de preço"]?.es).toBeTruthy();
    expect(DICIONARIO["Agendamento"]?.es).toBeTruthy();
  });

  it("a que a clínica enviou vira frase: sem hífen e com maiúscula", () => {
    expect(nomeDaHabilidade("retorno-pos_consulta")).toBe("Retorno pos consulta");
  });

  it("sem letra para mostrar, devolve o identificador como veio", () => {
    expect(nomeDaHabilidade("--")).toBe("--");
    expect(nomeDaHabilidade("")).toBe("");
  });
});
