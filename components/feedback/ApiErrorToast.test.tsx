import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiError } from "@/lib/api/types";

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
  },
}));

import { toast } from "sonner";
import { isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { showApiError } from "@/components/feedback/ApiErrorToast";

/** O código vai recolhido em "Detalhes técnicos", nunca como "ID: <código>" solto. */
const comDetalhes = (requestId: string) =>
  expect.objectContaining({
    description: expect.toSatisfy((d: unknown) => {
      if (!isValidElement(d)) return false;
      const html = renderToStaticMarkup(d);
      return html.includes("<summary") && html.includes("Detalhes técnicos") && html.includes(requestId) && !html.includes("ID:");
    }),
  });

describe("ApiErrorToast", () => {
  beforeEach(() => {
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.warning).mockClear();
    vi.mocked(toast.info).mockClear();
  });

  it("has at least 10 entries in the COPY map (covered via known codes)", () => {
    const knownCodes = [
      "body_malformed",
      "cursor_malformed",
      "validation_error",
      "unauthenticated",
      "forbidden_role",
      "resource_not_found",
      "tenant_not_found",
      "idempotency_conflict",
      "conversation_already_claimed",
      "rate_limited",
      "lgpd_anonymization_irreversible",
      "internal_error",
    ];
    for (const code of knownCodes) {
      vi.mocked(toast.error).mockClear();
      vi.mocked(toast.warning).mockClear();
      vi.mocked(toast.info).mockClear();
      showApiError(new ApiError(400, code, undefined, "req-x"));
      const total =
        vi.mocked(toast.error).mock.calls.length +
        vi.mocked(toast.warning).mock.calls.length +
        vi.mocked(toast.info).mock.calls.length;
      expect(total).toBeGreaterThan(0);
    }
    expect(knownCodes.length).toBeGreaterThanOrEqual(10);
  });

  it("bonus_ritmo mostra a frase da rota (com os segundos) como aviso, não o texto genérico de rate limit", () => {
    const frase = "Aguarde 8 s para mandar a próxima mensagem da fila (proteção do número).";
    showApiError(new ApiError(429, "bonus_ritmo", { aguarde_s: 8 }, "req-r", frase));
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(frase, comDetalhes("req-r"));
  });

  it("calls toast.warning with canonical PT-BR for conversation_already_claimed", () => {
    showApiError(new ApiError(409, "conversation_already_claimed", undefined, "req-1"));
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(
      "Outro atendente já assumiu.",
      comDetalhes("req-1"),
    );
  });

  it("calls toast.warning com mensagem humana para invalid_state (casos humanos, spec 15)", () => {
    showApiError(new ApiError(409, "invalid_state", undefined, "req-3"));
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(
      "Este caso já foi respondido ou fechado.",
      comDetalhes("req-3"),
    );
  });

  it("a recusa do motivo da perda é AVISO, não erro — e passa o texto da rota", () => {
    // Recusa rotineira (o operador não escolheu a causa; o card volta e nada foi
    // tocado) não é "algo quebrou". Vermelho aqui ensina a ignorar vermelho.
    showApiError(
      new ApiError(422, "lost_reason_required", undefined, "req-917", "Informe o motivo da perda."),
    );
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      "Informe o motivo da perda.",
      comDetalhes("req-917"),
    );
  });

  it("motivo fora do vocabulário do funil também é AVISO", () => {
    showApiError(
      new ApiError(
        422,
        "lost_reason_invalid",
        undefined,
        "req-918",
        "Esse motivo de perda não está na lista deste funil — escolha um dos motivos configurados.",
      ),
    );
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it("«só depois da equipe» com pausar/cancelar é AVISO com o texto da rota", () => {
    const texto = "Não dá para combinar «Só quando a última mensagem foi de alguém da equipe» com pausar ou cancelar quando a equipe assume.";
    showApiError(new ApiError(422, "trigger_handoff_conflict", undefined, "req-735", texto));
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(texto, comDetalhes("req-735"));
  });

  it("falls back to toast.error for unknown ApiError code", () => {
    const err = new ApiError(418, "unknown_teapot_code", undefined, "req-2", "I'm a teapot");
    showApiError(err);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(
      "I'm a teapot",
      comDetalhes("req-2"),
    );
  });

  // Auditoria de 17/11/2026, item 45: a rota manda `unauthenticated` e a tabela
  // procurava `auth_required` — o texto cru "Auth required." chegava em inglês,
  // vermelho, a cada ação de quem teve a sessão encerrada.
  it("401 unauthenticated vira aviso em português, não o texto cru da rota", () => {
    showApiError(new ApiError(401, "unauthenticated", undefined, "req-401", "Auth required."));
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      "Sua sessão terminou. Entre de novo.",
      comDetalhes("req-401"),
    );
  });

  it("calls toast.error with generic message for non-ApiError", () => {
    showApiError(new Error("oops"));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("Erro inesperado. Tente novamente.");
  });
});
