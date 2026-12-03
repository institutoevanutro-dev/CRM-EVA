"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/hooks/auth/AuthProvider";
import { useT } from "@/hooks/i18n/useT";
import { usePrefetchPorIntencao } from "@/hooks/navigation/prefetchPorIntencao";
import { abasDaTela } from "@/lib/navigation/menu";
import { cn } from "@/lib/utils";

/**
 * A faixa de abas no topo das telas que dividem uma entrada do menu (`FAMILIAS` em
 * `lib/navigation/menu.ts`). Cada aba é um link para a tela irmã: nenhuma tela mudou por
 * dentro, e o endereço de cada uma continua o mesmo. Fora de família não desenha nada.
 *
 * A altura dela (abas de 44 px, a linha e a margem de baixo) é publicada pelo <main> da casca em
 * `--altura-das-abas`, que acha a faixa pelo `data-abas-da-tela`: mudou a altura aqui, mude lá.
 */
export function AbasDaTela() {
  const t = useT();
  const pathname = usePathname();
  const { user, activeOrg } = useAuth();
  const intencao = usePrefetchPorIntencao();
  const onde = abasDaTela(pathname, user.is_platform_admin && !user.support, activeOrg?.role ?? null, activeOrg?.interface_settings);
  if (!onde) return null;
  return (
    // Rola de lado na tela estreita em vez de quebrar em duas linhas; a margem negativa dos lados
    // leva a linha de baixo até as bordas do conteúdo. Em cima a margem da tela FICA: colada no
    // topo, a faixa entraria embaixo do gatilho da barra de cima escondida (8 px) e da alça do toque.
    // A barra de rolagem não é desenhada: onde ela ocupa lugar, mudaria a altura que a casca publica.
    <nav
      data-abas-da-tela
      aria-label={`${t("Abas de")} ${t(onde.familia)}`}
      className="-mx-(--margem-do-conteudo) mb-(--margem-do-conteudo) flex overflow-x-auto overflow-y-hidden border-b border-border px-(--margem-do-conteudo) [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {onde.abas.map((aba) => {
        const ligada = aba.href === onde.atual;
        return (
          <Link
            key={aba.href}
            href={aba.href}
            {...intencao(aba.href)}
            aria-current={ligada ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
              ligada ? "border-gold font-medium text-accent" : "border-transparent text-text-muted hover:border-border-strong hover:text-text",
            )}
          >
            {t(aba.label)}
          </Link>
        );
      })}
    </nav>
  );
}
