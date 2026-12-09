"use client";

import { useT } from "@/hooks/i18n/useT";

/**
 * O nó `notify_team` está desativado (spec 2026-12-05): o aviso de atendimento
 * vai ao responsável do assunto, pelo WhatsApp. A caixa de um fluxo antigo
 * continua aberta no editor, só com esta nota.
 */
export function NotifyTeamForm() {
  const t = useT();
  return (
    <p className="text-xs text-text-muted" data-testid="notify-team-desativado">
      {t(
        "Este passo foi desativado e só avança para o próximo. Os avisos de atendimento agora vão ao responsável de cada assunto, pelo WhatsApp: configure em Configurações › Distribuição de atendimento.",
      )}
    </p>
  );
}
