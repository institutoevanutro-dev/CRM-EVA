"use client";

import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { SeletorDeCorDaEtiqueta } from "@/components/tags/SeletorDeCorDaEtiqueta";
import { useT } from "@/hooks/i18n/useT";
import { useEditarFunil } from "@/hooks/pipelines/usePipelines";
import { PALETA_DE_FUNIS, estiloDoFunil } from "@/lib/pipelines/cor-do-funil";

import type { PipelineRow } from "./_client";

/**
 * A COR do funil (migration 0371). Ela se escolhe com o MESMO seletor da etapa
 * e da etiqueta, e grava pela rota de funis (manager+, a régua desta página).
 * Otimista: o ponto muda na hora e volta se a rota recusar.
 *
 * É um gancho, e não um componente só, porque a cor aparece em dois lugares da
 * linha do funil: o ponto ao lado do nome, no resumo da sanfona, e o seletor,
 * que fica dentro dela (nada que se clica entra no resumo).
 */
export function useCorDoFunil(pipeline: PipelineRow) {
  const t = useT();
  const editar = useEditarFunil();
  const [cor, setCor] = useState<string | null>(pipeline.color ?? null);

  function mudarCor(nova: string | null) {
    const anterior = cor;
    setCor(nova);
    editar.mutate(
      { id: pipeline.id, patch: { color: nova } },
      {
        onSuccess: () => toast.success(t("Cor do funil atualizada.")),
        onError: (e) => {
          setCor(anterior);
          showApiError(e);
        },
      },
    );
  }

  return { cor, mudarCor, ocupado: editar.isPending };
}

/** O nome do funil com o ponto da cor: o resumo da linha. */
export function NomeDoFunil({ pipeline, cor }: { pipeline: PipelineRow; cor: string | null }) {
  const estilo = estiloDoFunil(cor);
  return (
    // `span` com papel de título, e não `<h2>`: ele mora no resumo da sanfona, que só aceita conteúdo de frase.
    <span
      role="heading"
      aria-level={2}
      className="flex items-center gap-2 text-base font-semibold"
      data-cor-do-funil={cor ?? undefined}
    >
      {estilo ? <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={estilo.ponto} /> : null}
      <span className="truncate">{pipeline.name}</span>
    </span>
  );
}

/** O seletor da cor, dentro da linha aberta. */
export function CorDoFunil({
  cor,
  mudarCor,
  ocupado,
}: {
  cor: string | null;
  mudarCor: (nova: string | null) => void;
  ocupado: boolean;
}) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span className="text-xs text-muted-foreground">{t("Cor do funil")}</span>
      <SeletorDeCorDaEtiqueta cor={cor} onChange={mudarCor} paleta={PALETA_DE_FUNIS} rotulo="Cor do funil" disabled={ocupado} />
    </div>
  );
}
