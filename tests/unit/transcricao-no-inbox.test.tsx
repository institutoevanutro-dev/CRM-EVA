import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MediaRenderer } from "@/components/inbox/media/MediaRenderer";
import { MessageBubble } from "@/components/inbox/MessageBubble";
import type { Message } from "@/lib/types/messaging";

/**
 * A transcrição do áudio no balão do Inbox (DeskcommCRM #2133 e #2154).
 * Porte do 790dd8765 (autor original: webtecnica) e do e5216e26a (melgarafael).
 *
 * `media_derived_status === "ready"` com texto aparece abaixo do player. O
 * meio do caminho: o worker não grava "pending", a linha nasce `null` e só o
 * worker muda, então `null` é "ainda processando" (DERIVACAO_TERMINADA).
 * Sem isto o atendente vê o player e não sabe se vai existir texto.
 *
 * Os casos são montados como em tests/unit/inbox-media-renderer.test.tsx:
 * o balão renderizado é o MediaRenderer (dispatcher por message.type) e o
 * MessageBubble só para provar que mensagem sem áudio não muda nada.
 */
function msg(over: Partial<Message>): Message {
  return {
    id: "m1",
    conversation_id: "c1",
    contact_id: "ct1",
    channel_session_id: "s1",
    external_id: "x1",
    type: "text",
    direction: "inbound",
    status: "delivered",
    ack: null,
    body: null,
    media_url: "http://waha/file",
    media_mime: null,
    media_size_bytes: null,
    media_storage_path: "p1",
    sent_via: "external_device",
    sent_at: "2026-10-02T20:00:00.000Z",
    delivered_at: null,
    read_at: null,
    error_code: null,
    error_message: null,
    metadata: {},
    created_at: "2026-10-02T20:00:00.000Z",
    ...over,
  } as Message;
}

// O relógio do balão é prop (o tick do MessageBubble): 30s depois de a
// mensagem chegar, dentro do teto do aviso.
const CHEGADA = Date.parse("2026-10-02T20:00:00.000Z");
const audio = (over: Partial<Message>, agora = CHEGADA + 30_000) =>
  render(<MediaRenderer message={msg({ type: "audio", ...over })} agora={agora} />);

describe("Transcrição do áudio no balão do Inbox (#2133)", () => {
  it("derived pronto mostra a transcrição, identificada, abaixo do player", () => {
    audio({ media_derived_status: "ready", media_derived_text: "  quero agendar amanhã  " });
    expect(screen.getByTestId("transcricao-de-audio")).toHaveTextContent("quero agendar amanhã");
    expect(screen.getByTestId("rotulo-transcricao")).toHaveTextContent("Transcrição");
    const player = screen.getByRole("button", { name: /reproduzir/i });
    const texto = screen.getByTestId("transcricao-de-audio");
    // Abaixo do player: o nó do texto vem DEPOIS do player na ordem do DOM.
    expect(player.compareDocumentPosition(texto) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("enquanto processando, mostra o carregamento discreto e NÃO o texto da transcrição", () => {
    audio({ media_derived_status: null, media_derived_text: null });
    expect(screen.getByTestId("transcricao-de-audio-pendente")).toHaveTextContent("Transcrevendo…");
    expect(screen.queryByTestId("transcricao-de-audio")).not.toBeInTheDocument();
  });

  // Revisão do PR #134: o inbox do super-admin usa o mesmo balão, e a rota
  // dele não seleciona as colunas da transcrição. Coluna AUSENTE (undefined)
  // não é "processando" — é "não sei", e "não sei" não promete texto.
  it("leitura sem as colunas da transcrição não mostra 'Transcrevendo…'", () => {
    audio({});
    expect(screen.queryByTestId("transcricao-de-audio-pendente")).not.toBeInTheDocument();
  });

  it("áudio de saída que ninguém manda derivar (sent_via crm) não promete transcrição", () => {
    audio({ direction: "outbound", sent_via: "crm", media_derived_status: null, media_derived_text: null });
    expect(screen.queryByTestId("transcricao-de-audio-pendente")).not.toBeInTheDocument();
  });

  // DeskcommCRM PR #5585: o envio pela Inbox pede a transcrição do áudio da equipe.
  it("áudio gravado pela equipe na Inbox (sent_via user) mostra 'Transcrevendo…' enquanto processa", () => {
    audio({ direction: "outbound", sent_via: "user", media_derived_status: null, media_derived_text: null });
    expect(screen.getByTestId("transcricao-de-audio-pendente")).toHaveTextContent("Transcrevendo…");
  });

  it("áudio da equipe em grupo nasce `skipped` e não promete transcrição", () => {
    audio({ direction: "outbound", sent_via: "user", media_derived_status: "skipped", media_derived_text: null });
    expect(screen.queryByTestId("transcricao-de-audio-pendente")).not.toBeInTheDocument();
  });

  it("áudio recebido há 10 min ainda sem status não sustenta o aviso para sempre", () => {
    audio({ media_derived_status: null, media_derived_text: null }, CHEGADA + 10 * 60_000);
    expect(screen.queryByTestId("transcricao-de-audio-pendente")).not.toBeInTheDocument();
  });

  it("controle — status final falho não mostra nem transcrição nem carregamento", () => {
    audio({ media_derived_status: "failed", media_derived_text: "[o cliente enviou uma mídia que não consegui interpretar]" });
    expect(screen.queryByTestId("transcricao-de-audio")).not.toBeInTheDocument();
    expect(screen.queryByTestId("transcricao-de-audio-pendente")).not.toBeInTheDocument();
  });

  it("controle — mensagem sem áudio não ganha bloco nenhum de transcrição", () => {
    render(<MessageBubble message={msg({ type: "text", body: "oi, tudo bem", media_url: null })} />);
    expect(screen.getByText("oi, tudo bem")).toBeInTheDocument();
    expect(document.querySelector('[data-testid^="transcricao"]')).toBeNull();
    expect(document.querySelector('[data-testid="rotulo-transcricao"]')).toBeNull();
  });
});
