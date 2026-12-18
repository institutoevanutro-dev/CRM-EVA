"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useT } from "@/hooks/i18n/useT";
import { usePermission } from "@/hooks/auth/AuthProvider";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { chaveDoQuadro, useBoard } from "@/hooks/kanban/useBoard";
import { useMoveCard } from "@/hooks/kanban/useMoveCard";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useAtRiskLeads } from "@/hooks/leads/useAtRiskLeads";
import { useReactivations } from "@/hooks/leads/useReactivations";
import { ordenaPorDataDoCartao } from "@/lib/kanban/card-state";
import { posicaoAoSoltar, proximoNaEtapaInteira } from "@/lib/kanban/vizinho-na-etapa";
import type { Lead } from "@/lib/types/leads";
import type { BoardData, Pipeline, Stage } from "@/lib/kanban/types";
import { StageColumn } from "./StageColumn";
import { LeadDossier } from "./LeadDossier";
import { camposDoFunil } from "@/lib/leads/campos-do-funil";

interface KanbanBoardProps {
  pipelineId: string;
  /** Optional override: if provided, skips internal useBoard fetch. */
  stages?: Stage[];
  leads?: Lead[];
  pipeline?: Pipeline;
  selectedIds?: string[];
  /**
   * Ids que chegaram por evento remoto, quando o board recebe os dados de fora.
   *
   * Quem assina o realtime é quem chama `useBoard` com o pipeline — e nesta
   * página é o _client, não este componente (aqui `useBoard(null)` fica
   * desligado por causa do `useExternal`). Sem esta prop o pulso nasce no lugar
   * certo e morre na fronteira: o dado vem por prop e o sinal ficava para trás.
   */
  pulses?: Map<string, number>;
  onSelectionChange?: (ids: string[]) => void;
  /** Lead a abrir já na montagem (deep link `?lead=` — ver o dossiê abaixo). */
  leadInicial?: string | null;
}

function groupLeadsByStage(stages: Stage[], leads: Lead[]): Map<string, Lead[]> {
  const map = new Map<string, Lead[]>();
  for (const stage of stages) map.set(stage.id, []);
  for (const lead of leads) {
    const bucket = map.get(lead.stage_id);
    if (bucket) bucket.push(lead);
  }
  // Mais recente em cima, pela MESMA data do "há X dias" do card. A ordem
  // manual (`position_in_stage`) deixou de valer na tela.
  for (const list of map.values()) {
    list.sort(ordenaPorDataDoCartao);
  }
  return map;
}

/** O quadro antes de chegar: colunas e cards de 120 px, sem salto quando ele entra. */
export function BoardSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-4" aria-busy="true">
      {[0, 1, 2].map((c) => (
        <div
          key={c}
          className="flex w-80 shrink-0 flex-col gap-2 rounded-lg border border-border bg-surface-muted/40 p-3"
        >
          <Skeleton className="h-5 w-32" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[120px] w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function KanbanBoard({
  pipelineId,
  stages: stagesProp,
  leads: leadsProp,
  pipeline: pipelineProp,
  selectedIds,
  pulses: pulsesProp,
  onSelectionChange,
  leadInicial,
}: KanbanBoardProps) {
  const t = useT();
  const useExternal = stagesProp !== undefined && leadsProp !== undefined;
  const queryResult = useBoard(useExternal ? null : pipelineId);
  // O funil INTEIRO, sem o filtro da página: com `leads` vindo de fora esse
  // `data.leads` é a lista já filtrada, e é do cache `chaveDoQuadro(pipelineId)`
  // — preenchido pela página sem filtro — que o `after` do arrasto é lido.
  const qc = useQueryClient();
  const moveCard = useMoveCard(pipelineId);
  // `mutate` é estável; o objeto `moveCard` muda a cada render.
  const mutarMove = moveCard.mutate;
  const { data: members } = useAssignableMembers(true);
  const ownerNames = useMemo(
    () => new Map((members ?? []).map((m) => [m.user_id, m.full_name])),
    [members],
  );
  // Esfriando vem do MESMO radar que alimenta /app/radar — o board não
  // reclassifica nada (contrato §3.3). `em_voo` fica de fora: a IA já prometeu
  // voltar, então não há decisão pendente para o humano.
  const { data: atRisk } = useAtRiskLeads();
  // As propostas vivas vêm da MESMA forma que o risco: uma lista por org, que o
  // card consome sem saber de onde veio. Ver o cabeçalho da rota.
  const { data: propostasVivas } = useReactivations();
  const reactivations = useMemo(() => {
    const m = new Map<string, { proposalId: string; expiresAt: string }>();
    for (const p of propostasVivas ?? []) {
      m.set(p.lead_id, { proposalId: p.proposal_id, expiresAt: p.expires_at });
    }
    return m;
  }, [propostasVivas]);
  const coolingIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of atRisk?.items ?? []) {
      if (item.pipeline_id !== pipelineId) continue;
      if (item.risk === "em_risco" || item.risk === "critico") ids.add(item.id);
    }
    return ids;
  }, [atRisk, pipelineId]);
  // A tag canônica do pipeline é a ÚNICA que fica no card (como ponto de 6px);
  // as outras saem para o hover. Já existe em settings — não inventa campo.
  const canonicalTags = useMemo(() => {
    const raw = (pipelineProp ?? queryResult.data?.pipeline)?.settings?.canonical_tags;
    return Array.isArray(raw) ? raw.filter((t): t is string => typeof t === "string") : [];
  }, [pipelineProp, queryResult.data?.pipeline]);

  // O dossiê é do BOARD e não da página: ele precisa do lead inteiro e do nome
  // do estágio, que só existem aqui depois do agrupamento.
  //
  // `leadInicial` é o deep link: até aqui o dossiê SÓ abria por clique, então
  // nenhuma outra tela do produto conseguia apontar para um lead específico —
  // o histórico de captação tinha o id e nenhum lugar para levá-lo. Uma vez
  // aberto, o estado local manda (fechar não reabre pela URL).
  const [dossieId, setDossieId] = useState<string | null>(leadInicial ?? null);
  const [internalSelected, setInternalSelected] = useState<Set<string>>(new Set());
  const selectedLeadIds = useMemo(
    () => (selectedIds ? new Set(selectedIds) : internalSelected),
    [selectedIds, internalSelected],
  );

  // `useMemo` (porte do #4801 do original): um objeto novo a cada render
  // invalidava o `grouped` e as etapas que chegam aos cards — o quadro inteiro
  // redesenhava.
  const data = useMemo(
    () =>
      useExternal
        ? {
            pipeline: pipelineProp ?? ({} as Pipeline),
            stages: stagesProp,
            leads: leadsProp,
          }
        : queryResult.data,
    [useExternal, pipelineProp, stagesProp, leadsProp, queryResult.data],
  );
  // A seleção chega ao `handleSelectMany` por ref: com ela nas dependências,
  // cada clique de seleção trocava a função de todos os cards e redesenhava o
  // quadro.
  const selecaoAtual = useRef(selectedLeadIds);
  useEffect(() => {
    selecaoAtual.current = selectedLeadIds;
  }, [selectedLeadIds]);
  // O último card solto pelo arraste fica visível mesmo além do corte da
  // coluna (`lib/kanban/limite-da-coluna.ts`).
  const [soltoId, setSoltoId] = useState<string | null>(null);
  const isLoading = useExternal ? false : queryResult.isLoading;
  const isError = useExternal ? false : queryResult.isError;
  const error = useExternal ? null : queryResult.error;

  const leadDoDossie = dossieId
    ? (data?.leads.find((l) => l.id === dossieId) ?? null)
    : null;

  const grouped = useMemo(() => {
    if (!data) return null;
    return groupLeadsByStage(data.stages, data.leads);
  }, [data]);

  // Um conjunto por vez, e não um card por vez: o board recebe o resultado do
  // gesto já resolvido pela coluna (um card, um intervalo, a etapa inteira). A
  // versão anterior só sabia alternar UM id, e é por isso que "selecionar tudo"
  // não existia — cada card exigia uma volta pelo estado.
  const handleSelectMany = useCallback(
    (leadIds: string[], marcar: boolean) => {
      const apply = (prev: Set<string>): Set<string> => {
        const next = new Set(prev);
        for (const id of leadIds) {
          if (marcar) next.add(id);
          else next.delete(id);
        }
        return next;
      };
      if (onSelectionChange) {
        onSelectionChange(Array.from(apply(selecaoAtual.current)));
      } else {
        setInternalSelected((prev) => apply(prev));
      }
    },
    [onSelectionChange],
  );

  const handleDragEnd = useCallback(
    (result: DropResult) => {
      if (!data || !grouped) return;
      const { source, destination, draggableId } = result;
      if (!destination) return;
      // Dentro da mesma etapa não há o que gravar: a coluna é ordenada por data,
      // e o card voltaria ao mesmo lugar.
      if (source.droppableId === destination.droppableId) return;

      const lead = data.leads.find((l) => l.id === draggableId);
      if (!lead) return;

      const destStageId = destination.droppableId;
      const destList = (grouped.get(destStageId) ?? []).filter(
        (l) => l.id !== draggableId,
      );

      const before = destination.index > 0 ? destList[destination.index - 1] : null;
      // `destList` sai do `grouped`, que a página já FILTROU. O de cima é o
      // vizinho visível; o de baixo tem de ser o próximo card da etapa INTEIRA,
      // senão a posição empata com um card escondido e o arrasto seguinte é
      // cancelado em silêncio (upstream #2545).
      const etapaInteira =
        qc
          .getQueryData<BoardData>(chaveDoQuadro(pipelineId))
          ?.leads.filter((l) => l.stage_id === destStageId) ?? null;
      const after = proximoNaEtapaInteira(
        before ?? null,
        destList[destination.index] ?? null,
        etapaInteira,
        draggableId,
      );

      // Empate já gravado entre os dois vizinhos não cancela mais o arrasto em
      // silêncio (achado 27): o card cai logo depois do grupo empatado, e a
      // tela diz por que não ficou exatamente onde foi solto.
      const { posicao: newPosition, ajustada } = posicaoAoSoltar(
        before ?? null,
        after,
        etapaInteira,
        draggableId,
      );
      if (ajustada) {
        toast.info(t("Havia cartões na mesma posição nesta etapa: este ficou logo depois deles."));
      }

      setSoltoId(lead.id);
      mutarMove({
        leadId: lead.id,
        stageId: destStageId,
        positionInStage: newPosition,
        expectedUpdatedAt: lead.updated_at,
      });
    },
    [data, grouped, mutarMove, qc, pipelineId, t],
  );

  if (isLoading) {
    return <BoardSkeleton />;
  }

  if (isError) {
    return (
      <Card className="m-4 p-6 text-sm text-text-muted" title={error instanceof Error ? error.message : undefined}>
        {t("Não foi possível carregar o quadro.")}
      </Card>
    );
  }

  if (!data || !grouped) {
    return null;
  }

  if (data.stages.length === 0) {
    return (
      <Card className="m-4 p-6 text-sm text-text-muted">
        {/* Este estado é "o funil não tem etapas" (`stages.length === 0`), não
            "não tem negócio": a frase antiga mandava esperar por algo que nunca viria. */}
        {t("Este funil ainda não tem etapas.")}{" "}
        <CaminhoParaCriarEtapas />
      </Card>
    );
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      {/* UM contêiner de rolagem só, nos dois eixos: o @hello-pangea/dnd não
          suporta Droppable rolável dentro de outro contêiner rolável, então
          coluna rolável por conta própria quebraria a rolagem do arraste. O
          cabeçalho de cada etapa fica preso em cima (`sticky` em StageColumn).
          Sem padding no ALTO de propósito: o sticky prende na borda do
          conteúdo, e um `pt-4` deixava uma faixa de 16px por onde os cards
          apareciam rolando. Porte do original b0ade1e44 (jmpo). */}
      <div
        className="flex min-h-0 flex-1 items-start gap-3 overflow-auto px-4 pb-4"
        data-quadro-do-funil
      >
        {data.stages.map((stage) => (
          <StageColumn
            key={stage.id}
            stage={stage}
            stages={data.stages}
            leads={grouped.get(stage.id) ?? []}
            pipelineId={pipelineId}
            ownerNames={ownerNames}
            coolingIds={coolingIds}
            reactivations={reactivations}
            pulses={pulsesProp ?? queryResult.pulses}
            canonicalTags={canonicalTags}
            selectedLeadIds={selectedLeadIds}
            onSelectMany={handleSelectMany}
            onOpen={setDossieId}
            soltoId={soltoId}
            abertoId={dossieId}
          />
        ))}
      </div>
      {leadDoDossie && (
        <LeadDossier
          open
          onOpenChange={(v: boolean) => !v && setDossieId(null)}
          lead={leadDoDossie}
          pipelineId={pipelineId}
          fieldDefs={camposDoFunil(data.pipeline.settings ?? null)}
          stageName={
            data.stages.find((s) => s.id === leadDoDossie.stage_id)?.name ?? "—"
          }
          ownerNames={ownerNames}
        />
      )}
    </DragDropContext>
  );
}

/**
 * Mesmo piso da tela de etapas (manager+): para quem não alcança, o link
 * levava a um 403. Componente à parte para a permissão só ser lida no quadro
 * vazio.
 */
function CaminhoParaCriarEtapas() {
  const t = useT();
  if (!usePermission("pipeline.create")) return <>{t("Peça a quem gerencia os funis para criar as etapas.")}</>;
  return (
    <a href="/app/settings/tenant/pipelines" className="font-medium text-accent-strong underline">
      {t("Criar etapas")}
    </a>
  );
}
