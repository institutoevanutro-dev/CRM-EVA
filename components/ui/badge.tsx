import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Badge — Sage design system.
 * Variants: default (accent soft), neutral, success, warning, error, info.
 * Compat aliases: secondary -> neutral, destructive -> error, outline -> neutral.
 */
const badgeVariants = cva(
  [
    // `whitespace-nowrap`: pílula não quebra linha. Sem isto, "Janela 23h 59m"
    // espremido num cabeçalho estreito quebrava em três linhas DENTRO de uma
    // caixa de 16px de altura — o texto saía da pílula (print de 16/10/2026).
    "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-3 py-0.5",
    "text-xs font-medium leading-5",
    "transition-colors duration-fast ease-out",
    "focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          // No escuro, `accent` (400) sobre o fundo suave fica no limite; o 300
          // é o que o selo "Confirmado" da Agenda pede (A12).
          "border-transparent bg-accent-soft text-accent dark:text-accent-300",
        neutral:
          "border-border bg-surface-elevated text-text-muted",
        success:
          "border-transparent bg-success-bg text-success-fg",
        warning:
          "border-transparent bg-warning-bg text-warning-fg",
        error:
          "border-transparent bg-error-bg text-error-fg",
        info:
          "border-transparent bg-info-bg text-info-fg",
        // shadcn aliases
        secondary:
          "border-border bg-surface-elevated text-text-muted",
        destructive:
          "border-transparent bg-error-bg text-error-fg",
        outline:
          "border-border bg-transparent text-text",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    // `span`, e não `div`: o selo entra em resumo de sanfona, botão e parágrafo, que só aceitam conteúdo de frase.
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
