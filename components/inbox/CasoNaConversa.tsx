"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCases, useReplyCase, type CaseListItem } from "@/hooks/ai/useCases";
import { useT } from "@/hooks/i18n/useT";
import { REFERENCIAS_DE_AVISO } from "@/lib/ai/inbox-destino";

/**
 * O caso que espera a equipe, no topo da conversa.
 *
 * Pedido do dono do produto (21/12/2026): o aviso no WhatsApp abria a tela do
 * caso, longe da conversa, e quem respondia decidia sem ver o que o cliente
 * escreveu. Agora o aviso abre a conversa, e aqui fica SÓ o resumo e a caixa.
 * Enviar = "Concluí" (a IA repassa ao cliente e encerra o assunto), que é o que
 * "escrever a resposta" quer dizer; pedir algo ao cliente, passar para humano e
 * encerrar sem avisar seguem na tela do caso, atrás de "Mais opções".
 *
 * A lista dos abertos é a mesma da tela de Atendimentos (mesma chave de cache,
 * uma página só), filtrada aqui: o cartão some sozinho quando o caso fecha.
 */
export function CasoNaConversa({ conversationId }: { conversationId: string }) {
  const { data } = useCases("open");
  // `c?.`: resposta fora do formato (proxy, versão antiga da rota) não pode
  // derrubar a conversa inteira por causa de um cartão acessório.
  const casos = (data?.cases ?? []).filter(
    (c) => c?.conversation_id === conversationId && c.status === "awaiting_human",
  );
  if (casos.length === 0) return null;
  return (
    <div className="max-h-[45%] shrink-0 overflow-y-auto border-b border-warning-border bg-warning-bg">
      {casos.map((c) => (
        <Cartao key={c.id} caso={c} />
      ))}
    </div>
  );
}

function Cartao({ caso }: { caso: CaseListItem }) {
  const t = useT();
  const [texto, setTexto] = useState("");
  const reply = useReplyCase();
  const podeEnviar = texto.trim().length > 0 && !reply.isPending;

  function enviar() {
    reply.mutate(
      { id: caso.id, action: "resolved", body: texto.trim() },
      {
        onSuccess: (r) => {
          if (r.delivery === "service_stale") {
            toast.info(t("Resposta registrada; não repassada porque o atendimento mudou. Revise a conversa."));
          } else toast.success(t("Resposta registrada para processamento."));
          setTexto("");
        },
        onError: (err) => showApiError(err),
      },
    );
  }

  return (
    <section aria-label={t("Aguardando você")} className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-warning-fg">{t("Aguardando você")}</h3>
        <Link href={REFERENCIAS_DE_AVISO.agent_case.href(caso.id)} className="text-xs underline underline-offset-4">
          {t("Mais opções")}
        </Link>
      </div>
      <p className="whitespace-pre-line text-sm">{caso.summary}</p>
      <Textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={t("Escreva sua resposta para a IA...")}
        rows={2}
        className="bg-background"
      />
      <Button size="sm" className="self-end" onClick={enviar} disabled={!podeEnviar}>
        {reply.isPending ? t("Enviando...") : t("Enviar")}
      </Button>
    </section>
  );
}
