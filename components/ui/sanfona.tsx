import type { ComponentProps, ReactNode } from "react";

import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Bloco recolhido (regra do André: cartões em sanfona).
 * `<details>` nativo: abre sem JS, funciona no Safari e o conteúdo continua
 * montado, então um formulário aberto e fechado não perde o que foi digitado.
 *
 * `titulo` pode ser um nó (miniatura, título de seção) e `aoLado` fica antes da
 * seta (situação, contagem). Nada que se clica entra no resumo: o resumo
 * inteiro já é o botão de abrir. E nada de bloco (`div`, `p`, `h2`): o
 * `<summary>` só aceita conteúdo de frase. Título de seção entra como
 * `<span role="heading" aria-level={n}>`.
 *
 * A seta gira pelo `[open]` da PRÓPRIA sanfona, e não por `group-open`: com uma
 * sanfona dentro da outra, a de dentro giraria junto com a de fora.
 */
export function Sanfona({
  titulo,
  aoLado,
  abertaDeInicio,
  className,
  classeDoConteudo = "space-y-2 px-2 pb-2",
  classeDoResumo,
  children,
  ...resto
}: {
  titulo: ReactNode;
  aoLado?: ReactNode;
  abertaDeInicio?: boolean;
  classeDoConteudo?: string;
  /** Para coluna estreita (o painel do contato das Conversas): menos respiro e letra menor na linha. */
  classeDoResumo?: string;
} & Omit<ComponentProps<"details">, "title" | "open">) {
  return (
    <details
      open={abertaDeInicio}
      className={cn(
        "group max-w-3xl rounded-md border border-border [&[open]>summary>[data-seta]]:rotate-180",
        className,
      )}
      {...resto}
    >
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden",
          classeDoResumo,
        )}
      >
        <span className="block min-w-0 flex-1">{titulo}</span>
        {aoLado}
        <CaretDown size={16} aria-hidden data-seta className="shrink-0 transition-transform" />
      </summary>
      <div className={classeDoConteudo}>{children}</div>
    </details>
  );
}
