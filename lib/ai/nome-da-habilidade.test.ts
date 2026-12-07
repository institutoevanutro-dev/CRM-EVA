import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";

import { nomeDaHabilidade, nomeDaHabilidadeNaTela } from "./nome-da-habilidade";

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

  // Ressalva da revisão do #713: o catálogo era um objeto simples, e
  // `objeto["constructor"]` devolve a função `Object`: a tela recebia uma função
  // onde esperava o nome.
  it("identificador que é nome de coisa do JavaScript vira frase, não uma função", () => {
    expect(nomeDaHabilidade("constructor")).toBe("Constructor");
    expect(nomeDaHabilidade("toString")).toBe("ToString");
    expect(nomeDaHabilidade("__proto__")).toBe("Proto");
  });

  // O nome do catálogo é NOSSO (chave do dicionário) e passa pelo tradutor; o que
  // a clínica enviou é dado dela e sai como é: se coincidir com uma chave do
  // dicionário ("agenda"), não pode ser traduzido como se fosse texto do sistema.
  it("na tela, só o nome do catálogo passa pelo tradutor", () => {
    const t = (chave: string) => `ES:${chave}`;
    expect(nomeDaHabilidadeNaTela("objecao-preco", t)).toBe("ES:Objeção de preço");
    expect(nomeDaHabilidadeNaTela("agenda", t)).toBe("Agenda");
    expect(nomeDaHabilidadeNaTela("constructor", t)).toBe("Constructor");
  });

  it("sem letra para mostrar, devolve o identificador como veio", () => {
    expect(nomeDaHabilidade("--")).toBe("--");
    expect(nomeDaHabilidade("")).toBe("");
  });
});
