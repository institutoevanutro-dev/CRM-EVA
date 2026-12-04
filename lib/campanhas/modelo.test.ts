/**
 * O mapeamento dos campos do modelo aprovado na campanha (migration 0454):
 * nomeado e posicional, a reserva de quem não tem nome, o modelo com mídia
 * recusado, e o conteúdo que vai ao `sendMessageHandler`.
 */
import { describe, expect, it } from "vitest";

import { deriveTemplateContract } from "@/lib/channels/meta/template-contract";

import {
  RESERVA_PADRAO,
  LIMITE_DO_CABECALHO,
  campoPadrao,
  campoParaValor,
  conferirValores,
  conteudoDoEnvio,
  corpoDoModelo,
  limparReserva,
  motivoDoModeloNaoSuportado,
  valorParaCampo,
  valoresParaOContato,
} from "./modelo";

const QUANDO = { agora: new Date("2026-12-03T13:00:00.000Z"), fuso: "America/Sao_Paulo" }; // 10h

/** Como a Ilha tem: MARKETING, pt_BR, um parâmetro NOMEADO "nome". */
const NOMEADO = {
  name: "promo_dezembro",
  language: "pt_BR",
  parameterFormat: "NAMED",
  components: [
    {
      type: "BODY",
      text: "Olá {{nome}}! Dezembro tem avaliação gratuita na clínica.",
      example: { body_text_named_params: [{ param_name: "nome", example: "Ana" }] },
    },
    { type: "FOOTER", text: "Responda SAIR para não receber" },
  ],
};

const POSICIONAL = {
  name: "retorno",
  language: "pt_BR",
  parameterFormat: "POSITIONAL",
  components: [
    { type: "BODY", text: "{{1}}, {{2}}! Já faz 6 meses da sua limpeza.", example: { body_text: [["Bom dia", "Ana"]] } },
  ],
};

const COM_IMAGEM = {
  name: "promo_foto",
  language: "pt_BR",
  parameterFormat: "POSITIONAL",
  components: [
    { type: "HEADER", format: "IMAGE", example: { header_handle: ["https://exemplo/foto.jpg"] } },
    { type: "BODY", text: "Olá {{1}}!", example: { body_text: [["Ana"]] } },
  ],
};

/** Cabeçalho {{1}}, corpo {{1}} e {{2}}, e botão de cupom: três chaves "1". */
const CABECALHO_E_CUPOM = {
  name: "promo_cupom",
  language: "pt_BR",
  parameterFormat: "POSITIONAL",
  components: [
    { type: "HEADER", format: "TEXT", text: "Promo de {{1}}", example: { header_text: ["Dezembro"] } },
    { type: "BODY", text: "Olá {{1}}, sua avaliação em {{2}}.", example: { body_text: [["Ana", "05/12"]] } },
    { type: "BUTTONS", buttons: [{ type: "COPY_CODE", example: "EVA10" }] },
  ],
};

const contrato = (d: { name: string; language: string; parameterFormat: string; components: unknown }) =>
  deriveTemplateContract({
    name: d.name,
    language: d.language,
    parameter_format: d.parameterFormat,
    components: d.components as never,
  });

describe("o campo da tela ↔ o texto guardado", () => {
  it("nome com reserva vira a variável da campanha com a reserva, e volta igual", () => {
    const valor = campoParaValor({ fonte: "primeiro_nome", texto: "cliente" });
    expect(valor).toBe('{{primeiro_nome|"cliente"}}');
    expect(valorParaCampo(valor)).toEqual({ fonte: "primeiro_nome", texto: "cliente" });
  });

  it("reserva em branco = a variável sozinha (quem não tem nome fica de fora)", () => {
    expect(campoParaValor({ fonte: "nome", texto: "  " })).toBe("{{nome}}");
    expect(valorParaCampo("{{nome}}")).toEqual({ fonte: "nome", texto: "" });
  });

  it("saudação e texto fixo", () => {
    expect(campoParaValor({ fonte: "saudacao", texto: "x" })).toBe("{{saudacao}}");
    expect(campoParaValor({ fonte: "fixo", texto: " Avaliação grátis " })).toBe("Avaliação grátis");
    expect(valorParaCampo("Avaliação grátis")).toEqual({ fonte: "fixo", texto: "Avaliação grátis" });
    // Texto que só CONTÉM uma variável não é a variável: é texto fixo.
    expect(valorParaCampo("Oi {{nome}}").fonte).toBe("fixo");
  });

  it("o campo chamado nome nasce com o primeiro nome e a reserva; o resto, em branco", () => {
    expect(campoPadrao({ key: "nome", expects: "text" })).toEqual({ fonte: "primeiro_nome", texto: RESERVA_PADRAO });
    expect(campoPadrao({ key: "customer_name", expects: "text" })).toEqual({ fonte: "primeiro_nome", texto: RESERVA_PADRAO });
    expect(campoPadrao({ key: "1", expects: "text" })).toEqual({ fonte: "fixo", texto: "" });
  });

  it("a reserva não aceita o que quebraria a sintaxe", () => {
    expect(limparReserva('a"b{c}“d”')).toBe("abcd");
    expect(limparReserva("x".repeat(150))).toHaveLength(100);
  });
});

describe("modelo que a campanha não envia", () => {
  it("cabeçalho com imagem: recusado com o motivo", () => {
    expect(motivoDoModeloNaoSuportado(contrato(COM_IMAGEM))).toMatch(/imagem/);
  });
  it("só texto: aceito", () => {
    expect(motivoDoModeloNaoSuportado(contrato(NOMEADO))).toBeNull();
    expect(motivoDoModeloNaoSuportado(contrato(POSICIONAL))).toBeNull();
  });
});

describe("conferência dos valores", () => {
  it("parâmetro NOMEADO: a chave é o nome do parâmetro", () => {
    const r = conferirValores(contrato(NOMEADO), { nome: '{{primeiro_nome|"cliente"}}', sobra: "x" });
    expect(r).toEqual({ ok: true, valores: { nome: '{{primeiro_nome|"cliente"}}' } });
  });

  it("parâmetro POSICIONAL: as chaves são 1, 2…", () => {
    const r = conferirValores(contrato(POSICIONAL), { "1": "{{saudacao}}", "2": "{{primeiro_nome}}" });
    expect(r.ok).toBe(true);
  });

  it("campo sem valor é recusado com o nome do campo", () => {
    const r = conferirValores(contrato(POSICIONAL), { "1": "{{saudacao}}", "2": "  " });
    expect(r).toEqual({ ok: false, mensagem: "Preencha o campo {{2}} do modelo." });
  });

  it("variável que a campanha não conhece, ou reserva quebrada, é recusada", () => {
    expect(conferirValores(contrato(NOMEADO), { nome: "{{cidade}}" }).ok).toBe(false);
    expect(conferirValores(contrato(NOMEADO), { nome: '{{primeiro_nome|"a"b"}}' }).ok).toBe(false);
  });

  it("quebra de linha é recusada (regra da plataforma)", () => {
    expect(conferirValores(contrato(NOMEADO), { nome: "linha 1\nlinha 2" }).ok).toBe(false);
  });
});

describe("o texto da campanha e os valores de uma pessoa", () => {
  it("o corpo é o texto aprovado com o que vai em cada campo (sem rodapé)", () => {
    expect(corpoDoModelo(NOMEADO, { nome: '{{primeiro_nome|"cliente"}}' })).toBe(
      'Olá {{primeiro_nome|"cliente"}}! Dezembro tem avaliação gratuita na clínica.',
    );
  });

  it("os valores resolvem para a pessoa: nome, reserva, saudação na hora do envio, fixo", () => {
    const valores = { "1": "{{saudacao}}", "2": '{{primeiro_nome|"cliente"}}', "3": "Avaliação" };
    expect(valoresParaOContato(valores, { nome: "Bia Lima" }, QUANDO)).toEqual({ "1": "Bom dia", "2": "Bia", "3": "Avaliação" });
    expect(valoresParaOContato(valores, { nome: null }, QUANDO)["2"]).toBe("cliente");
  });

  it("⭐ sem nome e sem reserva o campo sai VAZIO, nunca com {{…}} cru", () => {
    expect(valoresParaOContato({ nome: "{{primeiro_nome}}" }, { nome: null }, QUANDO)).toEqual({ nome: "" });
  });
});

describe("o conteúdo que vai ao sendMessageHandler", () => {
  it("campanha de texto livre continua type text, sem campo de modelo", () => {
    const c = conteudoDoEnvio(
      { template_name: null, template_language: null, template_values: null },
      "Oi Bia",
      { nome: "Bia" },
      QUANDO,
    );
    expect(c).toEqual({ type: "text", body: "Oi Bia" });
  });

  it("campanha com modelo vai type template, com nome, idioma e os valores da pessoa", () => {
    const c = conteudoDoEnvio(
      { template_name: "promo_dezembro", template_language: "pt_BR", template_values: { nome: '{{primeiro_nome|"cliente"}}' } },
      "Olá Bia! Dezembro tem avaliação gratuita na clínica.",
      { nome: "Bia Lima" },
      QUANDO,
    );
    expect(c).toEqual({
      type: "template",
      body: "Olá Bia! Dezembro tem avaliação gratuita na clínica.",
      template_name: "promo_dezembro",
      template_language: "pt_BR",
      template_values: { nome: "Bia" },
    });
  });
});

describe("cabeçalho, corpo e botão com a mesma chave (revisão do PR 668)", () => {
  const valores = { "header:1": "Dezembro", "1": '{{primeiro_nome|"cliente"}}', "2": "05/12", "button0:1": "EVA10" };

  it("o texto da campanha usa o valor de CADA componente — o cupom não vaza", () => {
    expect(corpoDoModelo(CABECALHO_E_CUPOM, valores)).toBe(
      'Promo de Dezembro\n\nOlá {{primeiro_nome|"cliente"}}, sua avaliação em 05/12.',
    );
  });

  it("botão aceita só texto fixo", () => {
    expect(conferirValores(contrato(CABECALHO_E_CUPOM), valores).ok).toBe(true);
    expect(conferirValores(contrato(CABECALHO_E_CUPOM), { ...valores, "button0:1": "{{primeiro_nome}}" })).toEqual({
      ok: false,
      mensagem: "O campo {{1}} do botão aceita só texto fixo.",
    });
  });

  it("texto fixo do cabeçalho acima de 60 caracteres é recusado", () => {
    const r = conferirValores(contrato(CABECALHO_E_CUPOM), { ...valores, "header:1": "x".repeat(61) });
    expect(r).toEqual({ ok: false, mensagem: "O campo {{1}} do cabeçalho passa de 60 caracteres." });
  });

  it("no envio: espaços do cadastro viram um só, e o cabeçalho é cortado em 60", () => {
    const longo = "Maria ".repeat(20).trim();
    const r = valoresParaOContato({ "header:1": "{{nome}}", "1": "{{nome}}" }, { nome: "Bia \n\t  Lima" }, QUANDO);
    expect(r["1"]).toBe("Bia Lima");
    const corte = valoresParaOContato({ "header:1": "{{nome}}" }, { nome: longo }, QUANDO)["header:1"]!;
    expect(corte.length).toBeLessThanOrEqual(LIMITE_DO_CABECALHO);
    expect(longo.startsWith(corte)).toBe(true);
  });
});
