import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";

import { FRASES_DE_FALHA, fraseDaFalhaDeCanal } from "./frases-de-falha";

describe("FRASES_DE_FALHA", () => {
  // A bolha da conversa mostra estas frases por `t(FRASES_DE_FALHA[codigo])`, e a
  // cerca de i18n não enxerga tabela importada de outro módulo: sem esta conta,
  // uma frase nova sem espanhol aparecia em português para quem escolheu espanhol.
  it("toda frase tem espanhol no dicionário", () => {
    const semEspanhol = Object.values(FRASES_DE_FALHA).filter((frase) => !DICIONARIO[frase]?.es);
    expect(semEspanhol).toEqual([]);
  });

  it("código herdado do Object não vira frase", () => {
    expect(fraseDaFalhaDeCanal("constructor")).toBeNull();
    expect(fraseDaFalhaDeCanal("send_timeout")).toMatch(/^O WhatsApp não confirmou o envio a tempo/);
  });

  // A aba Atividade das automações traduz o texto GRAVADO na execução
  // (`detail.explicacao`): a frase de antes da troca do caminho segue no banco.
  it("a frase já gravada em execuções antigas continua com espanhol", () => {
    for (const antiga of [
      "O número escolhido não está conectado no momento. Reconecte em Conexões: a mensagem sai sozinha quando ele voltar.",
      "A credencial desta conexão não pôde ser lida nesta instalação. Reconecte em Conexões: a mensagem sai sozinha quando ela voltar.",
      // As que as versões até a 6.6.1 gravaram, antes de a frase dizer quem pode abrir Conexões.
      "O número escolhido não está conectado no momento. Reconecte em Configurações › Conexões: a mensagem sai sozinha quando ele voltar.",
      "A credencial desta conexão não pôde ser lida nesta instalação. Reconecte em Configurações › Conexões: a mensagem sai sozinha quando ela voltar.",
      "Esse número foi excluído de Configurações › Conexões. Escolha outro número nesta automação.",
      "O WhatsApp Oficial recusou o envio. Confira a conexão em Configurações › Conexões.",
      "O canal recusou o envio. Confira a conexão em Configurações › Conexões.",
    ]) {
      expect(DICIONARIO[antiga]?.es, antiga).toBeTruthy();
    }
  });
});
