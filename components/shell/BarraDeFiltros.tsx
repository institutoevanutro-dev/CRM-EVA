"use client";

import { useRef, type ComponentPropsWithoutRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/hooks/i18n/useT";
import { cn } from "@/lib/utils";

/**
 * A barra de filtros de toda tela: uma caixa logo abaixo do título, cada filtro
 * um botão "Nome: valor", e "Limpar filtros" só quando há o que limpar. Filtro
 * aplica sozinho: a tela não tem botão "Aplicar".
 *
 * Existe porque eram sete jeitos (rótulo em cima ou ao lado, lista do navegador
 * ou do sistema, campo de data cru). É o desenho que Contatos e o quadro do
 * funil já tinham. A cerca é `tests/unit/barra-de-filtros.test.tsx`.
 */
export function BarraDeFiltros({
  children,
  aoLimpar,
  noFim,
  className,
}: {
  children: ReactNode;
  /** Passe só quando há filtro ligado: é o que faz o botão aparecer. */
  aoLimpar?: () => void;
  /**
   * O que fica no fim da caixa, depois de "Limpar filtros" (um total, um
   * "Exportar"); leva `ml-auto`. Entra por aqui, e não como filho com
   * `order-last`, para a ordem do Tab ser a que se vê.
   */
  noFim?: ReactNode;
  className?: string;
}) {
  const t = useT();
  const grupo = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={grupo}
      // Recebe o foco quando "Limpar filtros" some (ver abaixo); fora da ordem do Tab.
      tabIndex={-1}
      role="group"
      aria-label={t("Filtros")}
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-2",
        className,
      )}
    >
      {children}
      {aoLimpar ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            aoLimpar();
            // O botão some ao limpar: sem isto o foco do teclado cairia no <body>.
            grupo.current?.focus();
          }}
        >
          {t("Limpar filtros")}
        </Button>
      ) : null}
      {noFim}
    </div>
  );
}

export interface OpcaoDeFiltro {
  valor: string;
  rotulo: string;
}

/** O Radix não aceita item de valor vazio: "todos" viaja com este por dentro. */
const SEM_FILTRO = "__todos";

// A altura e a letra do `Button` `sm`, que é o filtro de Contatos e do quadro.
const CLASSE_DO_FILTRO =
  "h-11 w-auto max-w-full gap-1.5 border-border bg-transparent px-3 text-xs font-medium hover:border-accent hover:text-accent lg:h-8";
const CLASSE_DA_DATA = "h-11 w-auto md:text-xs lg:h-8";

/**
 * A busca dentro da barra, o primeiro item da caixa. A altura e a letra dos
 * filtros ao lado; `md:text-xs` porque abaixo disso a letra fica em 16 px, o
 * piso que impede o Safari do iPhone de dar zoom no campo.
 */
export function FiltroDeBusca({ className, ...campo }: ComponentPropsWithoutRef<typeof Input>) {
  return (
    <Input
      type="search"
      className={cn("h-11 w-full md:text-xs lg:h-8 sm:w-64", className)}
      {...campo}
    />
  );
}

/** Um filtro de escolha única: o botão mostra "Nome: valor" e abre a lista. */
export function FiltroDeEscolha({
  rotulo,
  valor,
  aoMudar,
  opcoes,
  todos,
  vazio,
  className,
  ...gatilho
}: {
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  opcoes: OpcaoDeFiltro[];
  /** O nome da opção "sem filtro". Com ele, `valor` vazio é essa opção. */
  todos?: string;
  /** O que o botão mostra enquanto não há valor (lista ainda carregando). */
  vazio?: string;
} & Omit<ComponentPropsWithoutRef<typeof SelectTrigger>, "children" | "value">) {
  return (
    <Select
      value={valor === "" && todos ? SEM_FILTRO : valor}
      onValueChange={(v) => aoMudar(v === SEM_FILTRO ? "" : v)}
    >
      <SelectTrigger aria-label={rotulo} className={cn(CLASSE_DO_FILTRO, className)} {...gatilho}>
        <span>
          {rotulo}: <SelectValue placeholder={vazio} />
        </span>
      </SelectTrigger>
      <SelectContent>
        {todos ? <SelectItem value={SEM_FILTRO}>{todos}</SelectItem> : null}
        {opcoes.map((o) => (
          <SelectItem key={o.valor} value={o.valor}>
            {o.rotulo}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const OUTRO_PERIODO = "outro";

/**
 * O período: os atalhos da tela num botão só e, em "Outro período", as duas
 * datas ao lado. Quem guarda o estado é a tela; aqui só o desenho.
 */
export function FiltroDePeriodo({
  valor,
  aoMudar,
  opcoes,
  de,
  ate,
  aoMudarDatas,
  max,
  ...gatilho
}: {
  /** O atalho em vigor, ou `OUTRO_PERIODO`. */
  valor: string;
  aoMudar: (valor: string) => void;
  /** Os atalhos da tela; "Outro período" entra sozinho no fim. */
  opcoes: OpcaoDeFiltro[];
  de: string;
  ate: string;
  aoMudarDatas: (periodo: { de: string; ate: string }) => void;
  /** O último dia que a tela aceita (onde hoje ainda não fechou, ontem). */
  max?: string;
} & Omit<ComponentPropsWithoutRef<typeof SelectTrigger>, "children" | "value">) {
  const t = useT();
  return (
    <>
      <FiltroDeEscolha
        rotulo={t("Período")}
        valor={valor}
        aoMudar={aoMudar}
        opcoes={[...opcoes, { valor: OUTRO_PERIODO, rotulo: t("Outro período") }]}
        {...gatilho}
      />
      {valor === OUTRO_PERIODO ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Campo vazio não sobe: no meio da digitação o navegador entrega ""
              e a tela ficaria sem período. */}
          <Input
            type="date"
            aria-label={t("Data inicial")}
            className={CLASSE_DA_DATA}
            value={de}
            max={ate}
            onChange={(e) => e.target.value && aoMudarDatas({ de: e.target.value, ate })}
          />
          <span className="text-text-muted">{t("até")}</span>
          <Input
            type="date"
            aria-label={t("Data final")}
            className={CLASSE_DA_DATA}
            value={ate}
            min={de}
            max={max}
            onChange={(e) => e.target.value && aoMudarDatas({ de, ate: e.target.value })}
          />
        </div>
      ) : null}
    </>
  );
}
