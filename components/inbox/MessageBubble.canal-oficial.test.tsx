/**
 * A bolha no número oficial: os tiques e a mensagem que o CRM não sabe mostrar.
 *
 * 1. TIQUES. O canal oficial deixa `status` em `sent | failed` de propósito
 *    (`lib/channels/meta/status-update.ts`) e grava a entrega e a leitura em
 *    `delivered_at` / `read_at`. A bolha lia só `status`: toda mensagem do número
 *    oficial mostrava 1 tique, mesmo lida (medido numa instalação real: 148
 *    saídas, todas `sent`, 84 com `read_at`).
 * 2. MARCADOR. O `[tipo]` que a ingestão grava para tipo exótico (`[unsupported]`,
 *    `[edit]`, …) aparecia cru, e a equipe respondia sem saber que o conteúdo
 *    nem tinha chegado.
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { MessageBubble } from "./MessageBubble";
import type { Message } from "@/lib/types/messaging";

function msg(over: Partial<Message> = {}): Message {
  return {
    id: "m1",
    organization_id: "org1",
    conversation_id: "c1",
    channel_session_id: "s1",
    contact_id: "ct1",
    external_id: "wamid.X",
    type: "text",
    direction: "outbound",
    status: "sent",
    ack: null,
    error_code: null,
    error_message: null,
    body: "corpo da mensagem",
    media_url: null,
    media_mime: null,
    media_size_bytes: null,
    media_storage_path: null,
    sent_via: "user",
    sent_by_user_id: null,
    sent_at: "2026-12-02T12:00:00.000Z",
    delivered_at: null,
    read_at: null,
    metadata: {},
    edited_at: null,
    revoked_at: null,
    reply_to_message_id: null,
    created_at: "2026-12-02T12:00:00.000Z",
    ...over,
  };
}

describe("MessageBubble — tiques do número oficial", () => {
  it("⭐ status `sent` com `read_at`: Lida", () => {
    render(<MessageBubble message={msg({ delivered_at: "2026-12-02T12:00:02Z", read_at: "2026-12-02T12:01:00Z" })} />);
    expect(screen.getByLabelText("Lida")).toBeInTheDocument();
    expect(screen.queryByLabelText("Enviada")).not.toBeInTheDocument();
  });

  it("⭐ status `sent` com `delivered_at`: Entregue", () => {
    render(<MessageBubble message={msg({ delivered_at: "2026-12-02T12:00:02Z" })} />);
    expect(screen.getByLabelText("Entregue")).toBeInTheDocument();
  });

  it("controle: sem carimbo é Enviada, e o status do outro canal segue valendo", () => {
    const { unmount } = render(<MessageBubble message={msg()} />);
    expect(screen.getByLabelText("Enviada")).toBeInTheDocument();
    unmount();
    render(<MessageBubble message={msg({ status: "read" })} />);
    expect(screen.getByLabelText("Lida")).toBeInTheDocument();
  });
});

describe("MessageBubble — o marcador do tipo que o CRM não mostra", () => {
  const recebida = (over: Partial<Message>) => msg({ direction: "inbound", status: "delivered", type: "system", ...over });

  it("⭐ `[unsupported]` vira o aviso que diz o que fazer, nunca o marcador cru", () => {
    render(<MessageBubble message={recebida({ body: "[unsupported]", metadata: { conteudo_indisponivel: true } })} />);
    expect(screen.getByTestId("marcador-do-canal")).toHaveTextContent(
      "O WhatsApp oficial não entregou o conteúdo desta mensagem ao CRM. Leia no WhatsApp Business do celular ou peça para a pessoa reenviar.",
    );
    expect(screen.queryByText("[unsupported]")).not.toBeInTheDocument();
  });

  it("o eco do celular sem conteúdo (enviada) fica com o rótulo curto, sem mandar pedir reenvio", () => {
    render(<MessageBubble message={msg({ type: "system", body: "[unsupported]", sent_via: "external_device" })} />);
    expect(screen.getByTestId("marcador-do-canal")).toHaveTextContent("Mensagem que não chegou ao CRM");
  });

  it("enquanto espera a reentrega, diz que está recebendo", () => {
    render(<MessageBubble message={recebida({ body: "[unsupported]", metadata: { aguarda_conteudo: true } })} />);
    expect(screen.getByTestId("marcador-do-canal")).toHaveTextContent("Recebendo a mensagem do WhatsApp…");
  });

  it("os outros tipos ganham rótulo em português; o desconhecido, um rótulo genérico", () => {
    const { unmount } = render(<MessageBubble message={recebida({ body: "[edit]" })} />);
    expect(screen.getByTestId("marcador-do-canal")).toHaveTextContent("Mensagem editada pelo contato");
    unmount();
    render(<MessageBubble message={recebida({ body: "[canal_novo]" })} />);
    expect(screen.getByTestId("marcador-do-canal")).toHaveTextContent("Mensagem de um tipo que o CRM não mostra");
  });

  it("controle: texto de cliente que parece marcador continua sendo texto", () => {
    render(<MessageBubble message={recebida({ type: "text", body: "[ok]" })} />);
    expect(screen.getByText("[ok]")).toBeInTheDocument();
    expect(screen.queryByTestId("marcador-do-canal")).not.toBeInTheDocument();
  });
});
