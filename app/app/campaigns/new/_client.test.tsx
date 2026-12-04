/**
 * Nova campanha — auditoria de 17/11/2026, lote 2.
 *
 *  - item 16: a campanha nova nasce com os padrões da organização;
 *  - item 18: meia janela é dita na tela e não deixa salvar;
 *  - item 20: os textos salvos aparecem na hora de escrever;
 *  - item 25: a variável entra onde está o cursor, não no fim;
 *  - item 26: etiquetas são escolhidas das que os contatos têm, não digitadas.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NovaCampanha } from "./_client";

const criar = vi.fn();
let padroes: Record<string, unknown> | undefined;
let modelos: Array<Record<string, unknown>> = [];

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/auth/AuthProvider", () => ({ useActiveOrg: () => ({ orgId: "org" }) }));
vi.mock("@/hooks/contacts/useContactTagVocabulary", () => ({
  useContactTagVocabulary: () => ({ data: ["retorno", "vip"] }),
}));
vi.mock("@/hooks/campanhas/useConfiguracao", () => ({
  useConfiguracaoDeCampanhas: () => ({ data: padroes ? { configuracao: padroes, padrao: {} } : undefined }),
  useTextosSalvos: () => ({
    data: [{ id: "t1", name: "Retorno de consulta", body: "Oi! Vamos marcar seu retorno?", created_at: "" }],
  }),
}));
vi.mock("@/hooks/channels/useChannelSessions", () => ({
  useChannelSessions: () => ({ data: [{ id: "canal" }] }),
  channelLabel: () => "Número da clínica",
}));
vi.mock("@/hooks/channels/useTemplates", () => ({
  useTemplates: () => ({ data: { data: { waba: null, templates: modelos } }, isPending: false, isSuccess: true }),
}));
vi.mock("@/hooks/campanhas/useDestinoDaCampanha", () => ({
  useFunis: () => ({ data: [] }),
  useEtapas: () => ({ data: [] }),
  useAgentesPublicados: () => ({ data: [] }),
}));
vi.mock("@/hooks/campanhas/useCampanhas", () => ({
  useCriarCampanha: () => ({ mutate: criar, isPending: false }),
  usePreviaDaAudiencia: () => ({ isPending: false, mutate: vi.fn() }),
}));

// Radix abre o menu no `pointerdown`, não no `click`.
const abrir = (el: HTMLElement) => fireEvent.pointerDown(el, { button: 0, ctrlKey: false, pointerId: 1 });

const valor = (rotulo: string) => (screen.getByLabelText(rotulo) as HTMLInputElement).value;

beforeEach(() => {
  vi.clearAllMocks();
  padroes = undefined;
  modelos = [];
});

describe("padrões da organização (item 16)", () => {
  it("a campanha nova já vem com o ritmo padrão", () => {
    padroes = {
      atribuicao_horas: 72,
      intervalo_segundos: 90,
      janela_inicio_hora: 9,
      janela_fim_hora: 18,
      teto_diario: 40,
      teto_horario: null,
    };
    render(<NovaCampanha />);

    expect(valor("Intervalo mínimo entre mensagens (segundos)")).toBe("90");
    expect(valor("Enviar só a partir das (hora)")).toBe("9");
    expect(valor("Parar de enviar às (hora)")).toBe("18");
    expect(valor("Máximo por dia")).toBe("40");
    expect(valor("Máximo por hora")).toBe("");
  });
});

describe("ritmo (item 18)", () => {
  it("só o início da janela: avisa e não deixa salvar", () => {
    render(<NovaCampanha />);
    fireEvent.change(screen.getByLabelText("Enviar só a partir das (hora)"), { target: { value: "9" } });

    expect(screen.getByText("Preencha as duas horas, ou deixe as duas em branco.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Salvar rascunho" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("mensagem (itens 20 e 25)", () => {
  it("usar um texto salvo preenche a mensagem", () => {
    render(<NovaCampanha />);
    abrir(screen.getByRole("button", { name: "Usar texto salvo" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Retorno de consulta" }));

    expect(valor("Texto da mensagem")).toBe("Oi! Vamos marcar seu retorno?");
  });

  it("a variável entra onde está o cursor", () => {
    render(<NovaCampanha />);
    const campo = screen.getByLabelText("Texto da mensagem") as HTMLTextAreaElement;
    fireEvent.change(campo, { target: { value: "Oi, tudo bem?" } });
    campo.setSelectionRange(4, 4);
    fireEvent.click(screen.getByRole("button", { name: "{{primeiro_nome}}" }));

    expect(campo.value).toBe("Oi, {{primeiro_nome}}tudo bem?");
  });
});

describe("etiquetas do público (item 26)", () => {
  it("são escolhidas das que os contatos têm — não há campo de digitar", () => {
    render(<NovaCampanha />);
    expect(screen.queryByPlaceholderText("separe por vírgula")).toBeNull();

    abrir(screen.getByRole("button", { name: /Com alguma destas etiquetas/ }));
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "vip" }));
    // O menu fica aberto para escolher a segunda; Esc fecha (modal esconde o resto).
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

    expect(screen.getByRole("button", { name: /Com alguma destas etiquetas/ }).textContent).toContain("vip");
  });
});

describe("modelo aprovado no número oficial (migration 0454)", () => {
  const promo = {
    name: "promo_dezembro",
    language: "pt_BR",
    status: "APPROVED",
    channelSessionId: "canal",
    parameterFormat: "NAMED",
    components: [{ type: "BODY", text: "Olá {{nome}}! Dezembro tem avaliação gratuita." }],
    slots: [{ key: "nome", expects: "text", onde: "corpo", valueKey: "nome" }],
    previews: [],
  };
  const comFoto = {
    ...promo,
    name: "promo_foto",
    parameterFormat: "POSITIONAL",
    components: [
      { type: "HEADER", format: "IMAGE" },
      { type: "BODY", text: "Olá {{1}}!" },
    ],
    slots: [
      { key: "1", expects: "image", onde: "cabeçalho", valueKey: "header:1" },
      { key: "1", expects: "text", onde: "corpo", valueKey: "1" },
    ],
  };

  it("⭐ escolhe o modelo, o nome vem com a reserva, o balão mostra o exemplo e o rascunho leva o modelo", () => {
    modelos = [promo, comFoto, { ...promo, name: "de_outro_numero", channelSessionId: "outro" }];
    render(<NovaCampanha />);
    fireEvent.change(screen.getByLabelText("Nome da campanha"), { target: { value: "Dezembro" } });
    fireEvent.change(screen.getByLabelText("Enviar pelo número"), { target: { value: "canal" } });

    // Número com modelo: o modelo é o padrão, e o texto livre continua à mão.
    expect((screen.getByRole("radio", { name: /Modelo aprovado/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText("Texto da mensagem")).toBeNull();

    const seletor = screen.getByLabelText("Modelo aprovado") as HTMLSelectElement;
    const opcoes = [...seletor.options].map((o) => ({ texto: o.text, desligada: o.disabled }));
    // Só os modelos DESTE número; o com imagem aparece desligado, com o motivo.
    expect(opcoes.map((o) => o.texto).join("|")).not.toContain("de_outro_numero");
    expect(opcoes.find((o) => o.texto.startsWith("promo_foto"))).toEqual({
      texto: "promo_foto (pt_BR) — ainda não suportado na campanha",
      desligada: true,
    });
    expect(screen.getByText("Modelo com imagem, vídeo ou documento ainda não é suportado na campanha.")).toBeTruthy();

    fireEvent.change(seletor, { target: { value: "promo_dezembro::pt_BR" } });
    expect((screen.getByLabelText("Preencher com") as HTMLSelectElement).value).toBe("primeiro_nome");
    expect(valor("Se o contato não tiver nome, usar")).toBe("cliente");
    expect(screen.getByText("Olá Ana! Dezembro tem avaliação gratuita.")).toBeTruthy();

    // Público mínimo para poder salvar.
    abrir(screen.getByRole("button", { name: /Com alguma destas etiquetas/ }));
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "vip" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    expect(criar).toHaveBeenCalledTimes(1);
    const corpo = criar.mock.calls[0]![0] as Record<string, unknown>;
    expect(corpo).toMatchObject({
      channel_session_id: "canal",
      template_name: "promo_dezembro",
      template_language: "pt_BR",
      template_values: { nome: '{{primeiro_nome|"cliente"}}' },
      channel_session_ids: [],
    });
    expect(corpo).not.toHaveProperty("message_body");
  });

  it("texto fixo no lugar do nome; reserva em branco avisa que quem não tem nome fica de fora", () => {
    modelos = [promo];
    render(<NovaCampanha />);
    fireEvent.change(screen.getByLabelText("Enviar pelo número"), { target: { value: "canal" } });
    fireEvent.change(screen.getByLabelText("Modelo aprovado"), { target: { value: "promo_dezembro::pt_BR" } });

    fireEvent.change(screen.getByLabelText("Se o contato não tiver nome, usar"), { target: { value: "" } });
    expect(screen.getByText(/quem não tiver nome no cadastro fica de fora da campanha/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Preencher com"), { target: { value: "fixo" } });
    fireEvent.change(screen.getByLabelText("Texto fixo"), { target: { value: "amigo" } });
    expect(screen.getByText("Olá amigo! Dezembro tem avaliação gratuita.")).toBeTruthy();
  });

  it("número sem modelo (QR) segue com o texto livre, sem a escolha", () => {
    modelos = [{ ...promo, channelSessionId: "outro" }];
    render(<NovaCampanha />);
    fireEvent.change(screen.getByLabelText("Enviar pelo número"), { target: { value: "canal" } });
    expect(screen.queryByRole("radio", { name: /Modelo aprovado/ })).toBeNull();
    expect(screen.getByLabelText("Texto da mensagem")).toBeTruthy();
  });
});
