"use client";
import { BarraDeFiltros, FiltroDeBusca, FiltroDeEscolha } from "@/components/shell/BarraDeFiltros";
import { useT } from "@/hooks/i18n/useT";
import type { AgentStatus } from "./AgentStatusBadge";

export type StatusFilter = AgentStatus | "all";

interface Props {
  status: StatusFilter;
  onStatusChange: (s: StatusFilter) => void;
  query: string;
  onQueryChange: (q: string) => void;
  showArchived: boolean;
  onShowArchivedChange: (v: boolean) => void;
}

export function AgentsListFilters({
  status,
  onStatusChange,
  query,
  onQueryChange,
  showArchived,
  onShowArchivedChange,
}: Props) {
  const t = useT();
  return (
    <BarraDeFiltros
      // "Incluir arquivados" alarga a lista em vez de estreitar: não entra no limpar.
      aoLimpar={
        status !== "all" || query !== ""
          ? () => {
              onStatusChange("all");
              onQueryChange("");
            }
          : undefined
      }
    >
      <FiltroDeBusca
        placeholder={t("Buscar por nome…")}
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        aria-label={t("Buscar agentes")}
      />
      <FiltroDeEscolha
        rotulo={t("Situação")}
        todos={t("Todas")}
        valor={status === "all" ? "" : status}
        aoMudar={(v) => onStatusChange((v || "all") as StatusFilter)}
        opcoes={[
          { valor: "published", rotulo: t("Publicado") },
          { valor: "paused", rotulo: t("Pausado") },
          { valor: "draft", rotulo: t("Rascunho") },
          { valor: "archived", rotulo: t("Arquivado") },
        ]}
      />
      <label className="flex h-11 items-center gap-2 px-1 text-xs text-muted-foreground lg:h-8">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(e) => onShowArchivedChange(e.target.checked)}
          className="size-4"
        />
        {t("Incluir arquivados")}
      </label>
    </BarraDeFiltros>
  );
}
