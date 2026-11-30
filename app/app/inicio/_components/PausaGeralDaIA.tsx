"use client";
/**
 * "Pausar a IA" do Início — a alavanca de emergência da organização inteira
 * (`lib/ai/pausa-geral.ts`, rota `POST /api/v1/ai/pausa-geral`).
 *
 * Ligada: gerente/admin vê a faixa discreta com o botão; os demais não veem
 * nada. Pausada: TODO mundo vê o aviso (quem atende precisa saber que a IA não
 * vai responder), e gerente/admin religa dali. Pausar pede confirmação porque
 * cala todas as conversas; religar não, porque só devolve o que já era.
 */
import { PauseCircle, PlayCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { ConfirmarNaTela } from "@/components/inbox/ConfirmarNaTela";
import { Button } from "@/components/ui/button";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import type { PausaGeralDaIA as Pausa } from "@/lib/ai/pausa-geral";
import { apiClient } from "@/lib/api/client";

export function PausaGeralDaIA({
  pausa,
  podeMudar,
  fuso = "America/Sao_Paulo",
}: {
  pausa: Pausa | null;
  podeMudar: boolean;
  /** Fuso da organização: o servidor (UTC) e o navegador formatam igual, sem erro de hidratação. */
  fuso?: string;
}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function mudar(pausada: boolean) {
    setEnviando(true);
    try {
      await apiClient.post("/api/v1/ai/pausa-geral", { pausada });
      toast.success(pausada ? t("IA pausada em todas as conversas.") : t("IA religada."));
      router.refresh();
    } catch (err) {
      showApiError(err);
    } finally {
      setEnviando(false);
    }
  }

  if (pausa === null) {
    if (!podeMudar) return null;
    return (
      <div
        data-testid="pausa-geral-ligada"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-surface px-5 py-3"
      >
        <p className="text-sm text-text-muted">{t("A IA está atendendo normalmente.")}</p>
        <Button variant="outline" size="sm" disabled={enviando} onClick={() => setConfirmando(true)} data-testid="pausar-a-ia">
          <PauseCircle aria-hidden className="size-4" />
          {t("Pausar a IA")}
        </Button>
        <ConfirmarNaTela
          aberto={confirmando}
          onAbertoChange={setConfirmando}
          titulo={t("Pausar a IA em todas as conversas?")}
          descricao={t(
            "Nenhum agente responde e nenhum follow-up sai até você religar. As mensagens ficam na Caixa de entrada para a equipe, e os lembretes da agenda continuam saindo.",
          )}
          acao={t("Pausar a IA")}
          destrutiva
          onConfirmar={() => void mudar(true)}
        />
      </div>
    );
  }

  const quando = pausa.desde
    ? new Date(pausa.desde).toLocaleString(tag, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: fuso })
    : null;
  const quem = pausa.por_nome ? ` ${t("por")} ${pausa.por_nome}` : "";
  return (
    <div
      role="status"
      data-testid="pausa-geral-pausada"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-fg/30 bg-warning-bg px-5 py-4 text-warning-fg"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">
          {quando ? `${t("A IA está pausada desde")} ${quando}${quem}.` : `${t("A IA está pausada")}${quem}.`}
        </p>
        <p className="text-sm">
          {t("Nenhum agente responde e os follow-ups esperam. As mensagens que chegarem ficam na Caixa de entrada para a equipe.")}
        </p>
      </div>
      {podeMudar && (
        <Button size="sm" disabled={enviando} onClick={() => void mudar(false)} data-testid="religar-a-ia">
          <PlayCircle aria-hidden className="size-4" />
          {t("Religar a IA")}
        </Button>
      )}
    </div>
  );
}
