import { describe, expect, it } from "vitest";

import { linhaDoAvisoNaCentral } from "./aviso-na-central";

describe("linhaDoAvisoNaCentral — a frase do item da Central", () => {
  it("o cliente já respondido não é descrito como 'esperando sem saber', nem com o código cru", () => {
    const linha = linhaDoAvisoNaCentral({ avisado: false, porque: "sem_mensagem_nova_do_cliente" });
    expect(linha).not.toContain("esperando sem saber");
    expect(linha).not.toContain("sem_mensagem_nova_do_cliente");
    expect(linha).toContain("não há mensagem dele esperando resposta");
  });

  it.each([
    ["cliente_sem_mensagem_recente", "mais de 24 h"],
    ["fora_da_janela_de_envio", "fora do horário de envio"],
    ["espera_do_cliente_nao_lida", "não deu para conferir"],
  ])("%s vira frase legível, sem o código", (porque, trecho) => {
    const linha = linhaDoAvisoNaCentral({ avisado: false, porque });
    expect(linha).toContain(trecho);
    expect(linha).not.toContain(porque);
  });

  it("os motivos antigos seguem como eram, com o código entre parênteses", () => {
    expect(linhaDoAvisoNaCentral({ avisado: false, porque: "canal_falhou" })).toBe(
      "⚠️ O cliente NÃO foi avisado (canal_falhou) — ele está esperando sem saber.",
    );
    expect(linhaDoAvisoNaCentral({ avisado: false })).toContain("(motivo desconhecido)");
    expect(linhaDoAvisoNaCentral({ avisado: true })).toBe("O cliente JÁ FOI avisado de que uma pessoa vai assumir.");
  });
});
