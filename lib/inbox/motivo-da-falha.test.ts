/**
 * O motivo da falha numa frase só — a régua da bolha, do reenvio, do
 * encaminhamento e do envio de modelo. Portado do projeto original
 * (DeskcommCRM, PR #3336), com os códigos que o envio deste fork grava.
 */
import { describe, expect, it } from "vitest";

import { FRASES_DA_PLATAFORMA } from "@/lib/channels/erro-da-plataforma";
import { DICIONARIO } from "@/lib/i18n/dicionario";

import { FRASES_DA_CONVERSA, motivoDaFalhaDaMensagem } from "./motivo-da-falha";

const t = (s: string) => s;
const motivo = (error_code: string | null, error_message: string | null) =>
  motivoDaFalhaDaMensagem({ error_code, error_message }, t);
const GENERICA = "Não foi possível enviar esta mensagem.";

describe("motivoDaFalhaDaMensagem: a frase nossa aparece", () => {
  it.each([
    ["pre_go_live", "Envio automático bloqueado pelo modo de teste do canal."],
    ["pre_go_live_indisponivel", "Não foi possível verificar o acesso da IA. Nenhuma mensagem foi enviada."],
  ])("%s mostra a frase que o envio grava", (codigo, texto) => {
    expect(motivo(codigo, texto)).toBe(texto);
  });

  it("canal excluído: a frase do envio, sem falar de automação", () => {
    const m = motivo("channel_archived", "Este número foi excluído de Configurações › Conexões.");
    // A frase é montada na hora: a mensagem antiga, com o texto antigo gravado, já sai com a nova.
    expect(m).toBe("Esta conexão foi excluída, e a mensagem não vai sair. Um administrador pode conectar outra em Configurações › Conexões.");
    expect(m).not.toMatch(/automação/);
  });

  it("título de um código que nenhum mapa conhece é a única pista: aparece", () => {
    expect(motivo("131999", "Some new platform failure title.")).toBe("Some new platform failure title.");
  });

  it("o texto de tela gravado para um código sem frase nossa passa por t(): sai no idioma de quem lê", () => {
    const emMaiusculas = (s: string) => s.toUpperCase();
    expect(
      motivoDaFalhaDaMensagem({ error_code: "codigo_sem_frase", error_message: "O envio parou por um motivo novo." }, emMaiusculas),
    ).toBe("O ENVIO PAROU POR UM MOTIVO NOVO.");
  });

  // Até a 6.6.1 o envio gravava "Reconecte o Instagram…", que o atendente não pode fazer:
  // a frase sai do código, então a mensagem antiga também diz quem pode reconectar.
  it("Instagram caído: a mensagem gravada pela 6.6.1 mostra a frase de hoje", () => {
    const m = motivoDaFalhaDaMensagem(
      {
        error_code: "instagram_desconectado",
        error_message: "A conexão deste perfil do Instagram caiu. Reconecte o Instagram em Configurações › Conexões e envie de novo.",
      },
      (x) => x,
    );
    expect(m).toBe(
      "A conexão deste perfil do Instagram caiu. Um administrador pode reconectar o Instagram em Configurações › Conexões; depois, envie de novo.",
    );
  });
});

// O envio de modelo grava o código GENÉRICO do adapter e põe a causa no texto.
// A frase genérica do canal ("confira a conexão") mentiria: em 21/09 um modelo
// com cabeçalho de imagem virou `template_missing_values: 1` (JanelaFechadaAviso).
describe("motivoDaFalhaDaMensagem: a recusa do modelo diz a causa", () => {
  it.each([
    ["template_missing_values: 1", "Falta o valor de uma variável do modelo para este contato."],
    ["canal_x_template_failed: 400 bad [plataforma:132000]", "Os valores enviados não batem com as variáveis do modelo."],
  ])("código genérico do adapter + %s", (texto, frase) => {
    expect(motivo("canal_x_error", texto)).toBe(frase);
  });

  it("código numérico da plataforma com frase própria: a frase em português, não o título", () => {
    expect(motivo("131049", "This message was not delivered to maintain healthy ecosystem engagement."))
      .toMatch(/^O WhatsApp limitou quantas promoções/);
  });
});

describe("motivoDaFalhaDaMensagem: o prefixo do envio de modelo", () => {
  const CONEXAO = /Confira a conexão/;

  it("código da plataforma com frase nossa: a frase (132000)", () => {
    expect(motivo("meta_error", "meta_132000: (#132000) Number of parameters does not match the expected number of params"))
      .toBe("Os valores enviados não batem com as variáveis do modelo.");
  });

  it("código sem frase nossa: o texto do provedor, com o código à vista (100)", () => {
    const m = motivo("meta_error", "meta_100: Parameter name is missing or empty");
    expect(m).toBe("(#100) Parameter name is missing or empty");
    expect(m).not.toMatch(CONEXAO);
  });

  it("o código já no texto do provedor não sai repetido", () => {
    expect(motivo("meta_error", "meta_131009: (#131009) Parameter value is not valid")).toBe("(#131009) Parameter value is not valid");
  });

  it.each([
    ["template_missing: promo (pt_BR) não está no espelho", /^Este modelo não está na lista de modelos do número/],
    ["template_stale: promo mudou na Meta desde a configuração", /^O modelo mudou na plataforma depois de configurado/],
  ])("conferência contra o espelho: %s tem frase própria", (texto, frase) => {
    const m = motivo("meta_error", texto);
    expect(m).toMatch(frase);
    expect(m).not.toMatch(CONEXAO);
  });

  // `erro` só nasce do montador dos parâmetros (defeito nosso, nada saiu).
  it.each([
    "meta_erro: buildComponents: slot body espera 'currency', que este montador ainda não sabe montar",
    "meta_erro: build_failed",
  ])("recusa sem código (%s): frase própria, sem o texto interno", (texto) => {
    const m = motivo("meta_error", texto);
    expect(m).toBe("Não conseguimos montar os valores do modelo para este envio. Nada foi enviado.");
    expect(m).not.toMatch(/buildComponents|build_failed|Confira a conexão/);
  });

  it.each([
    ["meta_190: Error validating access token: Session has expired", /^O acesso desta conexão expirou ou foi revogado\. Um administrador pode reconectar em Configurações › Conexões\.$/],
    ["meta_10: Application does not have permission for this action", /^Falta permissão para este envio nesta conexão\. Um administrador pode/],
    ["meta_200: Permissions error", /^Falta permissão para este envio nesta conexão\. Um administrador pode/],
  ])("acesso: %s manda reconectar/rever permissões", (texto, frase) => {
    expect(motivo("meta_error", texto)).toMatch(frase);
  });

  it.each([
    "instagram_190: A chave deste perfil venceu ou foi revogada. Um administrador pode reconectar o Instagram em Configurações › Conexões.",
    "instagram_10: Application does not have permission for this action",
    "instagram_200: Permissions error",
  ])("a recusa de acesso não cita aba: o mesmo código chega do Instagram (%s)", (texto) => {
    const m = motivo("instagram_erro_de_envio", texto);
    expect(m).toMatch(/Um administrador pode .* em Configurações › Conexões[.,]/);
    expect(m).not.toMatch(/API Oficial/);
    // A conversa é de Instagram: a frase não chama a conexão de WhatsApp.
    expect(m).not.toMatch(/WhatsApp/);
  });

  it("código de UM dígito (4, limite de pedidos): frase própria, não a do canal", () => {
    const m = motivo("meta_error", "meta_4: (#4) Application request limit reached");
    expect(m).toBe("Esta conexão atingiu o limite de pedidos por agora. Tente de novo mais tarde.");
    expect(m).not.toMatch(CONEXAO);
  });

  it("código de um dígito sem frase nossa: o texto do provedor com o código", () => {
    expect(motivo("meta_error", "meta_1: An unknown error occurred")).toBe("(#1) An unknown error occurred");
  });

  it("o texto do provedor sai com no máximo 300 caracteres", () => {
    const m = motivo("meta_error", `meta_131009: ${"x ".repeat(400)}`);
    expect(m.startsWith("(#131009) x x")).toBe(true);
    expect(m.length).toBeLessThanOrEqual(300);
  });

  it("o título da plataforma para código sem frase também sai com no máximo 300 caracteres", () => {
    expect(motivo("131999", "Long title ".repeat(60)).length).toBeLessThanOrEqual(300);
  });

  it("recusa com código e texto do provedor barrado pelo filtro: a genérica", () => {
    expect(motivo("meta_error", "meta_500: connect ECONNREFUSED 10.0.0.5:443")).toBe(GENERICA);
  });

  it.each([
    ["131026", "Não foi possível entregar: o número não tem WhatsApp ou o aplicativo está desatualizado."],
    ["131047", "Passaram mais de 24 horas da última mensagem do cliente: fora da janela, só modelo aprovado."],
  ])("webhook %s: a frase da plataforma", (codigo, frase) => {
    expect(motivo(codigo, "Message undeliverable")).toBe(frase);
  });
});

describe("motivoDaFalhaDaMensagem: o texto cru do canal não aparece", () => {
  it("código com frase própria: a frase, não o texto do transporte", () => {
    expect(motivo("storage_sign_failed", "fetch failed http://servico-interno:3000/storage/v1/object/sign"))
      .toBe("Não conseguimos preparar o arquivo para envio.");
  });

  it("a linha que o watchdog desistiu: a frase, não o texto do cron", () => {
    expect(motivo("send_timeout", "Envio não confirmado em 5 min — marcada como falha por recover-stuck-messages."))
      .toBe("O WhatsApp não confirmou o envio a tempo. Pode ser que a mensagem tenha chegado.");
  });

  it.each([
    "fetch failed http://servico-interno:3000/api/sendText",
    "connect ECONNREFUSED 10.0.0.5:3000",
    "getaddrinfo ENOTFOUND servico-interno",
    "request to servico-interno:3000 timed out",
    "canal_x_400: invalid token",
    "canal_x_unknown",
    "Error: boom\n    at enviar (/app/lib/x.ts:10:5)",
  ])("código sem frase + texto cru (%s) cai na genérica", (texto) => {
    expect(motivo("canal_x_error", texto)).toBe(GENERICA);
  });

  it("sem nada gravado: a genérica", () => {
    expect(motivo(null, null)).toBe(GENERICA);
  });
});

describe("toda frase que esta régua pode devolver tem espanhol", () => {
  // A cerca de i18n não enxerga tabela importada de outro módulo: sem esta
  // conta, uma frase nova sem espanhol aparecia em português.
  it("as frases da conversa, as da plataforma e as soltas", () => {
    const frases = [
      ...Object.values(FRASES_DA_CONVERSA),
      ...Object.values(FRASES_DA_PLATAFORMA),
      "Não conseguimos montar os valores do modelo para este envio. Nada foi enviado.",
      GENERICA,
    ];
    expect(frases.filter((f) => !DICIONARIO[f]?.es)).toEqual([]);
  });
});
