import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ActionForm } from "./ActionForm";

const M1 = "44444444-4444-4444-8444-444444444444";
const M2 = "55555555-5555-4555-8555-555555555555";

vi.mock("@/hooks/ai/useMidias", () => ({
  useMidias: () => ({
    isLoading: false,
    isError: false,
    data: [
      { id: M1, title: "Antes e depois", situacao: "pronta" },
      { id: M2, title: "Foto da clínica", situacao: "sem_termo" },
    ],
  }),
}));
const NUMERO = "66666666-6666-4666-8666-666666666666";
vi.mock("@/hooks/channels/useChannelSessions", () => ({
  useChannelSessions: () => ({ isError: false, data: [{ id: NUMERO, display_name: "Número antigo", phone_number: null }] }),
  canaisQueEnviam: (s: unknown[] | undefined) => s,
  channelLabel: (c: { display_name: string }) => c.display_name,
}));
vi.mock("@/hooks/inbox/useMessageTemplates", () => ({
  useMessageTemplates: () => ({ isLoading: false, isError: false, data: [] }),
}));
// Os modelos aprovados do número (o de fora das 24h): um aprovado com foto no
// cabeçalho e {{1}} no corpo, e um pendente, que não pode aparecer na lista.
vi.mock("@/hooks/channels/useTemplates", () => ({
  useTemplates: () => ({
    isPending: false,
    isError: false,
    data: {
      data: {
        templates: [
          {
            name: "retomada_generica",
            language: "pt_BR",
            status: "APPROVED",
            slots: [
              { key: "1", expects: "image", onde: "cabeçalho", valueKey: "header:1" },
              { key: "1", expects: "text", onde: "corpo", valueKey: "1" },
            ],
            previews: [],
          },
          { name: "ainda_em_analise", language: "pt_BR", status: "PENDING", slots: [], previews: [] },
        ],
      },
    },
  }),
}));

// jsdom não tem o que o Radix Select pede para abrir.
Object.assign(Element.prototype, {
  hasPointerCapture: () => false,
  setPointerCapture: () => {},
  releasePointerCapture: () => {},
  scrollIntoView: () => {},
});

describe("ActionForm — modo mídia", () => {
  it("escolher a mídia e a legenda chama onChange com o config media", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<ActionForm config={{ mode: "media", media_id: M1 }} onChange={onChange} />);

    await user.type(screen.getByLabelText("Legenda (opcional)"), "Oi");

    expect(onChange).toHaveBeenLastCalledWith({ mode: "media", media_id: M1, caption: "Oi" });
  });

  it("item não pronto aparece marcado com a situação", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ActionForm config={{ mode: "media", media_id: M1 }} onChange={() => {}} />);

    await user.click(screen.getByRole("combobox", { name: "Imagem ou vídeo" }));

    expect(
      await screen.findByText("Foto da clínica (não pode ser enviada agora: sem termo de uso de imagem)"),
    ).toBeTruthy();
  });
});

describe("ActionForm — Enviar pelo número", () => {
  it("padrão é o da conversa; escolher outro número entra no config", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<ActionForm config={{ mode: "media", media_id: M1 }} onChange={onChange} />);

    await user.click(screen.getByRole("combobox", { name: "Enviar pelo número" }));
    await user.click(await screen.findByRole("option", { name: "Número antigo" }));

    expect(onChange).toHaveBeenLastCalledWith({ mode: "media", media_id: M1, channel_session_id: NUMERO });
  });
});

describe("ActionForm — modelo aprovado de fora das 24h", () => {
  it("passo de mídia: escolher o modelo e preencher o {{1}} entra no config; a foto do passo é o cabeçalho", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup({ delay: null });
    render(<ActionForm config={{ mode: "media", media_id: M1 }} onChange={onChange} />);

    await user.click(screen.getByRole("combobox", { name: "Fora das 24h, enviar este modelo aprovado" }));
    expect(screen.queryByRole("option", { name: "ainda_em_analise (pt_BR)" })).toBeNull();
    await user.click(await screen.findByRole("option", { name: "retomada_generica (pt_BR)" }));

    expect(onChange).toHaveBeenLastCalledWith({
      mode: "media",
      media_id: M1,
      modelo_fora_da_janela: { name: "retomada_generica", language: "pt_BR", values: {} },
    });
    // O cabeçalho de imagem não pede link: vai a foto do próprio passo.
    expect(screen.getByTestId("modelo-cabecalho-com-a-foto")).toBeTruthy();
    expect(screen.queryByTestId("modelo-valor-header:1")).toBeNull();

    await user.type(screen.getByTestId("modelo-valor-1"), "Maria");
    expect(onChange).toHaveBeenLastCalledWith({
      mode: "media",
      media_id: M1,
      modelo_fora_da_janela: { name: "retomada_generica", language: "pt_BR", values: { "1": "Maria" } },
    });
  });

  it("passo de texto: o cabeçalho de imagem pede o link num campo próprio", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ActionForm config={{ mode: "text", body: "Oi" }} onChange={() => {}} />);

    await user.click(screen.getByRole("combobox", { name: "Fora das 24h, enviar este modelo aprovado" }));
    await user.click(await screen.findByRole("option", { name: "retomada_generica (pt_BR)" }));

    expect(screen.getByTestId("modelo-valor-header:1")).toBeTruthy();
    expect(screen.queryByTestId("modelo-cabecalho-com-a-foto")).toBeNull();
  });
});
