/**
 * O balão diz de quem saiu a mensagem.
 *
 * `external_device` é a resposta dada pelo WhatsApp do CELULAR (fora do CRM) —
 * antes ela chegava à bolha sem rótulo, indistinguível do que foi digitado no
 * CRM. Este teste prende cada valor de `sent_via` ao rótulo certo, mais o caso
 * que NÃO leva rótulo (mensagem recebida).
 *
 * `sent_via='user'` não diz QUAL humano digitou — só que um humano digitou. Por
 * isso "Você" depende de duas pontas: `viewerUserId` (quem lê) e
 * `sent_by_user_id` (quem enviou). Faltando qualquer uma, o rótulo é
 * "Atendente"; os casos abaixo prendem as três combinações (sou eu, é o colega,
 * não se sabe).
 *
 * Não há caso para `'automation'`: nenhum emissor grava esse valor, e o
 * componente deixou de nomeá-lo. Quem guarda essa propriedade — nas duas
 * direções — é tests/unit/rotulo-de-origem-tem-emissor.test.ts.
 *
 * Sem provider de idioma o `t()` degrada para a chave (pt-BR), então o texto
 * esperado é o português — o espanhol é coberto por i18n-espanhol-cobre-a-tela.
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
    external_id: null,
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
    sent_at: "2026-09-08T12:00:00.000Z",
    delivered_at: null,
    read_at: null,
    metadata: {},
    edited_at: null,
    revoked_at: null,
    reply_to_message_id: null,
    created_at: "2026-09-08T12:00:00.000Z",
    ...over,
  };
}

describe("MessageBubble — rótulo de origem", () => {
  it("resposta pelo celular (external_device) mostra 'WhatsApp (fora do CRM)'", () => {
    render(<MessageBubble message={msg({ sent_via: "external_device" })} />);
    expect(screen.getByText("WhatsApp (fora do CRM)")).toBeInTheDocument();
  });

  it("resposta pronta (ai + metadata.resposta_pronta_id) mostra 'Resposta pronta', não 'Automático'", () => {
    render(
      <MessageBubble message={msg({ sent_via: "ai", metadata: { resposta_pronta_id: "item-1" } })} />,
    );
    expect(screen.getByText("Resposta pronta")).toBeInTheDocument();
    expect(screen.queryByText("Automático")).not.toBeInTheDocument();
  });

  it("a marca só vale para o que saiu pelo motor: digitado por humano continua 'Atendente'", () => {
    render(
      <MessageBubble message={msg({ sent_via: "user", metadata: { resposta_pronta_id: "item-1" } })} />,
    );
    expect(screen.getByText("Atendente")).toBeInTheDocument();
    expect(screen.queryByText("Resposta pronta")).not.toBeInTheDocument();
  });

  it("automação não inventa rótulo — ninguém grava esse valor", () => {
    render(<MessageBubble message={msg({ sent_via: "automation" })} />);
    expect(screen.queryByText("Automação")).not.toBeInTheDocument();
  });

  it("digitada no CRM por QUEM ESTÁ LENDO mostra 'Você'", () => {
    render(
      <MessageBubble
        message={msg({ sent_via: "user", sent_by_user_id: "u-eu" })}
        viewerUserId="u-eu"
      />,
    );
    expect(screen.getByText("Você")).toBeInTheDocument();
  });

  it("digitada no CRM pelo COLEGA mostra 'Atendente', nunca 'Você'", () => {
    render(
      <MessageBubble
        message={msg({ sent_via: "user", sent_by_user_id: "u-colega" })}
        viewerUserId="u-eu"
      />,
    );
    expect(screen.getByText("Atendente")).toBeInTheDocument();
    expect(screen.queryByText("Você")).not.toBeInTheDocument();
  });

  it("sem emissor gravado (sent_by_user_id nulo) mostra 'Atendente'", () => {
    // Os dois nulos se equivalem em `===`. Sem a guarda de `viewerUserId != null`
    // este caso voltaria a dizer "Você" para uma mensagem de dono desconhecido.
    render(<MessageBubble message={msg({ sent_via: "user", sent_by_user_id: null })} />);
    expect(screen.getByText("Atendente")).toBeInTheDocument();
    expect(screen.queryByText("Você")).not.toBeInTheDocument();
  });

  it("crm (o DEFAULT da coluna) segue a mesma regra de 'user'", () => {
    render(
      <MessageBubble
        message={msg({ sent_via: "crm", sent_by_user_id: "u-eu" })}
        viewerUserId="u-eu"
      />,
    );
    expect(screen.getByText("Você")).toBeInTheDocument();
  });

  // I7/I11: a IA se diz "Automático" (a palavra do OwnerBadge) e a bolha é ANEL:
  // contorno inteiro na cor da marca, nunca tracejado.
  it("IA mostra 'Automático', com o robô, numa bolha em anel", () => {
    render(<MessageBubble message={msg({ sent_via: "ai" })} />);
    expect(screen.getByText("Automático").querySelectorAll("svg")).toHaveLength(1);
    expect(screen.queryByText("IA")).not.toBeInTheDocument();
    const bolha = screen.getByTestId("message-bubble");
    expect(bolha.className).toContain("border-[1.5px]");
    expect(bolha.className).toContain("border-accent");
    expect(bolha.className).toContain("bg-surface");
    expect(bolha.className).not.toContain("border-dashed");
  });

  // Portado do projeto original (DeskcommCRM, PR #3665 de @webtecnica).
  it("#3649: IA com o nome do agente gravado mostra 'Automático · <nome>', com o robô", () => {
    render(<MessageBubble message={msg({ sent_via: "ai", metadata: { ai_actor_name: " Bia da Locação " } })} />);
    expect(screen.getByText("Automático · Bia da Locação").querySelectorAll("svg")).toHaveLength(1);
  });

  it("#3649: só `ai_actor_name` vale — apelido em metadata é entrada do cliente e não vira nome", () => {
    render(<MessageBubble message={msg({ sent_via: "ai", metadata: { agent_name: "Forjado", ai_agent_name: "Forjado" } })} />);
    expect(screen.getByText("Automático")).toBeInTheDocument();
    expect(screen.queryByText(/Forjado/)).not.toBeInTheDocument();
  });

  it("resposta pronta com nome gravado continua 'Resposta pronta', sem nome e sem robô", () => {
    render(<MessageBubble message={msg({ sent_via: "ai", metadata: { resposta_pronta_id: "item-1", ai_actor_name: "Agente X" } })} />);
    expect(screen.getByText("Resposta pronta").querySelector("svg")).toBeNull();
    expect(screen.queryByText(/Agente X/)).not.toBeInTheDocument();
  });

  it("mensagem recebida (inbound) não leva rótulo de origem", () => {
    render(
      <MessageBubble message={msg({ sent_via: "external_device", direction: "inbound" })} />,
    );
    expect(screen.queryByText("WhatsApp (fora do CRM)")).not.toBeInTheDocument();
  });

  it("system não inventa rótulo", () => {
    render(<MessageBubble message={msg({ sent_via: "system" })} />);
    for (const rotulo of ["WhatsApp (fora do CRM)", "Automação", "Você", "Atendente", "Automático"]) {
      expect(screen.queryByText(rotulo)).not.toBeInTheDocument();
    }
  });
});

// Portado do projeto original (DeskcommCRM, PR #2712).
describe("MessageBubble — citação de contato compartilhado", () => {
  it("mostra o nome do contato em vez do vCard bruto", () => {
    const vcard = "BEGIN:VCARD\nFN:Rafa Baldin\nTEL;type=CELL:+5511999999999\nEND:VCARD";
    render(
      <MessageBubble
        message={msg({ body: "Resposta" })}
        citada={msg({ id: "c2", type: "contact", body: vcard })}
      />,
    );
    expect(screen.getByText("Rafa Baldin")).toBeInTheDocument();
    expect(screen.queryByText(/BEGIN:VCARD/)).toBeNull();
  });
});

describe("MessageBubble — contenção de layout e quebra de palavras", () => {
  // Portado do projeto original (DeskcommCRM, issue #1802, commits f7b1ef40 e
  // 8e6220a6): link longo ou código Pix sem espaço estufava a bolha para além
  // da coluna e a conversa inteira ganhava rolagem horizontal.
  it("texto longo sem espaços (ex: chave Pix) tem quebra forçada wrap-anywhere e bolha tem min-w-0", () => {
    const pixLongo =
      "00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890520400005303986540510.005802BR5913TESTE TESTE6008BRASILIA62070503***6304ABCD";
    const { container } = render(<MessageBubble message={msg({ body: pixLongo })} />);

    const p = screen.getByText(pixLongo);
    expect(p).toBeInTheDocument();
    expect(p.className).toContain("wrap-anywhere");
    // O Tailwind 4 gera `.break-words` (overflow-wrap: break-word) DEPOIS da
    // classe arbitrária `[overflow-wrap:anywhere]`, com a mesma especificidade:
    // juntas, vence o break-word e a quebra forçada fica sem efeito.
    expect(p.className).not.toContain("break-words");

    const bolha = p.closest(".max-w-\\[75\\%\\]");
    expect(bolha).not.toBeNull();
    expect(bolha?.className).toContain("min-w-0");

    const linha = container.firstElementChild as HTMLElement;
    expect(linha.className).toContain("min-w-0");
  });
});

describe("MessageBubble — mídia da biblioteca removida", () => {
  it("imagem da biblioteca cujo item foi apagado mostra o aviso, não um balão vazio", () => {
    render(
      <MessageBubble
        message={msg({ type: "image", body: null, metadata: { media_variant: "A" } })}
      />,
    );
    expect(screen.getByText("Mídia removida da biblioteca")).toBeInTheDocument();
  });

  it("texto comum não leva o aviso", () => {
    render(<MessageBubble message={msg()} />);
    expect(screen.queryByText("Mídia removida da biblioteca")).not.toBeInTheDocument();
  });
});

describe("MessageBubble — mensagem que a Meta não repassa", () => {
  it("linha antiga com [unsupported] aparece como aviso legível", () => {
    render(<MessageBubble message={msg({ type: "system", direction: "inbound", body: "[unsupported]" })} />);
    expect(screen.getByText(/WhatsApp oficial não repassa ao CRM/)).toBeInTheDocument();
    expect(screen.queryByText("[unsupported]")).not.toBeInTheDocument();
  });
  it("outro corpo de sistema não muda", () => {
    render(<MessageBubble message={msg({ type: "system", direction: "inbound", body: "[button]" })} />);
    expect(screen.getByText("[button]")).toBeInTheDocument();
  });
});
