"use client";
import { type ReactNode } from "react";
import { AbasDaTela } from "@/components/shell/AbasDaTela";
import { Sidebar } from "@/components/shell/Sidebar";
import { TopBar } from "@/components/shell/TopBar";
import { BarraDeProgressoNavegacao } from "@/components/shell/BarraDeProgressoNavegacao";
import { useInboundMessageAlerts } from "@/hooks/notifications/useInboundMessageAlerts";
import { useCrmAlerts } from "@/hooks/notifications/useCrmAlerts";
import { useNotifyOpenFromServiceWorker } from "@/lib/notifications/notify_open";
import { useT } from "@/hooks/i18n/useT";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  useInboundMessageAlerts();
  useCrmAlerts();
  useNotifyOpenFromServiceWorker();
  const t = useT();
  return (
    // Menos `--faixas-de-cima` (publicada por `FaixasDeCima`, porte do original
    // #3190): as faixas do topo ficam ACIMA da casca, e sem o desconto o
    // documento media a tela mais a faixa, rolável justo quando o WhatsApp está
    // desconectado. `dvh` acompanha a barra do navegador do celular.
    //
    // As medidas da casca moram AQUI, como variável, e não em cada tela:
    // `--altura-do-topo` (o lugar que a barra de cima OCUPA na linha: zero desde
    // que ela fica escondida e aparece por cima, pedido do André de 18/11),
    // `--altura-da-barra` (a altura da própria barra quando aparece; mais baixa
    // a partir de md) e `--margem-do-conteudo` (o padding do <main>, a ÚNICA
    // margem das telas). O Inbox e o quadro do funil descontam o topo e a
    // margem da altura da tela; com a conta lendo a mesma variável, mudar uma
    // não deixa a outra para trás.
    <div className="flex min-h-[calc(100dvh-var(--faixas-de-cima,0px))] w-full bg-background [--altura-do-topo:0px] [--altura-da-barra:3.5rem] [--margem-do-conteudo:var(--space-4)] md:[--altura-da-barra:3rem] md:[--margem-do-conteudo:var(--space-6)]">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-text"
      >
        {t("Pular para o conteúdo")}
      </a>
      <BarraDeProgressoNavegacao />
      <div className="hidden md:block">
        <Sidebar />
      </div>
      {/*
        `min-w-0` é o que permite a coluna de conteúdo ENCOLHER. Um flex item
        nasce com `min-width: auto`, ou seja, nunca fica menor que o conteúdo —
        então qualquer bloco largo (uma fila de abas, uma tabela) empurrava a
        PÁGINA INTEIRA para o lado em vez de rolar dentro da própria caixa, e o
        conteúdo sumia sem nada indicando que existia.

        Medido em 390x844 no detalhe do agente, que tem seis abas: a página
        estourava 476px na horizontal; com esta classe, 212px — o que sobra é o
        cabeçalho, presente também em telas que não têm abas (a lista de agentes
        estoura 236px). Isolado ancestral por ancestral: é este o que decide.
      */}
      {/*
        Sem `md:ml-*`: a barra voltou a ocupar lugar na linha (ver o comentário
        em `Sidebar.tsx`), então o que sobra para esta coluna é exatamente o que
        ela não usou. A margem existia para compensar uma barra `fixed`, e era a
        SEGUNDA medida da mesma coisa — a que discordava e deixava a barra por
        cima da lista.
      */}
      <div className="flex min-h-[calc(100dvh-var(--faixas-de-cima,0px))] min-w-0 flex-1 flex-col">
        <TopBar />
        <main id="conteudo" tabIndex={-1} className="flex-1 overflow-auto p-(--margem-do-conteudo) focus:outline-hidden has-[[data-abas-da-tela]]:[--altura-das-abas:calc(2.75rem+1px+var(--margem-do-conteudo))]">
          {/* Dentro do <main>: rola junto com a tela. Quando a faixa existe, o <main> publica quanto
              ela ocupa (abas de 44 px, a linha e a margem de baixo) em `--altura-das-abas`; as telas
              que sangram até as bordas e ocupam a altura toda (Painel do funil, Meta Ads) descontam,
              senão rolam a altura da faixa mesmo vazias. */}
          <AbasDaTela />
          {children}
        </main>
      </div>
    </div>
  );
}
