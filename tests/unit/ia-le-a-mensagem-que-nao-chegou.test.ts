/**
 * A IA E A MENSAGEM CUJO CONTEÚDO NÃO CHEGOU.
 *
 * O `[unsupported]` chegava ao prompt como fala do cliente — `{"texto":
 * "[unsupported]"}` sob "Responda a ESTA mensagem agora" e "como ela contém
 * texto, NUNCA diga que veio vazia". O modelo então respondia a uma pergunta que
 * ele mesmo inventava. Agora ele lê o que aconteceu e recebe a instrução de
 * pedir que a pessoa reenvie (ou passar para a equipe), e as barreiras que
 * existem para mensagem COM texto não se armam sobre ela.
 */
import { describe, expect, it } from "vitest";

import { buildOpeningMessage, claimsCurrentInboundIsEmpty } from "@/lib/agent-engine/agent/inbound-turn";
import { corpoTemTexto } from "@/lib/agent-engine/agent/palavra-chave-do-gatilho";
import { corpoDaMensagem, type LeadContext } from "@/lib/agent-engine/edge/crm/get-lead-context";
import { CORPO_INDISPONIVEL_NO_PROMPT } from "@/lib/messaging/marcador-de-tipo";

const semConteudo = { type: "system", body: "[unsupported]", media_url: null, media_storage_path: null, media_derived_text: null };

const contexto = (corpo: string): LeadContext => ({
  lead_id: "11111111-1111-4111-8111-111111111111",
  contact: { name: "Cliente", phone: null, email: null, tags: [], is_blocked: false },
  conversation_id: "22222222-2222-4222-8222-222222222222",
  last_human_decision: null,
  messages: [{ direction: "inbound", body: corpo, sent_at: "2026-12-02T09:00:00-03:00" }],
});

describe("o que a IA lê no lugar do conteúdo que não chegou", () => {
  it("⭐ corpoDaMensagem descreve o que aconteceu, nunca o marcador cru", () => {
    expect(corpoDaMensagem(semConteudo)).toBe(CORPO_INDISPONIVEL_NO_PROMPT);
    expect(corpoDaMensagem(semConteudo)).not.toContain("unsupported");
  });

  it("controle: os outros marcadores e o texto seguem como eram", () => {
    expect(corpoDaMensagem({ ...semConteudo, body: "[edit]" })).toBe("[edit]");
    expect(corpoDaMensagem({ ...semConteudo, type: "text", body: "[unsupported]" })).toBe("[unsupported]");
  });
});

describe("a abertura do turno", () => {
  it("⭐ troca o bloco da mensagem atual: pede para reenviar, não manda responder ao texto", () => {
    const abertura = buildOpeningMessage(
      null, null, contexto(CORPO_INDISPONIVEL_NO_PROMPT), "sem notas", false, [], "", CORPO_INDISPONIVEL_NO_PROMPT,
    );
    expect(abertura).toContain("## Mensagem atual do cliente — o conteúdo não chegou");
    expect(abertura).toContain("Peça com gentileza que a pessoa escreva de novo o que mandou.");
    expect(abertura).toContain("request_human_handoff");
    expect(abertura).not.toContain("NUNCA diga que veio vazia");
    expect(abertura).not.toContain("— fonte prioritária");
  });

  it("controle: mensagem com texto continua com o bloco de sempre", () => {
    const abertura = buildOpeningMessage(null, null, contexto("quero marcar"), "sem notas", false, [], "", "quero marcar");
    expect(abertura).toContain("## Mensagem atual do cliente — fonte prioritária");
    expect(abertura).not.toContain("o conteúdo não chegou");
  });
});

describe("as barreiras de mensagem com texto não se armam", () => {
  it("dizer que a mensagem não chegou não é vetado como falso vazio", () => {
    expect(claimsCurrentInboundIsEmpty("Sua mensagem chegou em branco aqui, pode mandar de novo?", CORPO_INDISPONIVEL_NO_PROMPT)).toBe(false);
    // Controle: sobre texto de verdade, a barreira segue armada.
    expect(claimsCurrentInboundIsEmpty("Sua mensagem chegou em branco aqui, pode mandar de novo?", "quero marcar")).toBe(true);
  });

  it("o filtro de palavra-chave trata o conteúdo que não chegou como sem texto (falha aberta)", () => {
    expect(corpoTemTexto(CORPO_INDISPONIVEL_NO_PROMPT)).toBe(false);
    expect(corpoTemTexto("quero marcar")).toBe(true);
  });
});
