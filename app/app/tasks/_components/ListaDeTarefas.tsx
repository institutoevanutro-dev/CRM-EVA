"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { linkDaTarefa } from "@/lib/avisos-ao-responsavel/regras";
import {
  agrupaPorPrazo,
  estaAtrasada,
  estaEncerrada,
  type FaixaDePrazo,
  type PrioridadeDaTarefa,
  type Tarefa,
} from "@/lib/tarefas/tipos";
import { Check, Kanban, PencilSimple, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

interface Props {
  tarefas: Tarefa[];
  podeEditar: boolean;
  aoAlternarConcluida: (tarefa: Tarefa) => Promise<unknown>;
  aoEditar: (tarefa: Tarefa) => void;
  aoApagar: (tarefa: Tarefa) => Promise<unknown>;
  /** Nome de quem faz a tarefa; `null` = sem responsável (ou lista da equipe indisponível). */
  nomeDoResponsavel: (userId: string | null) => string | null;
  /**
   * Mostrar de qual negócio é cada tarefa, com o atalho para ele. A tela de
   * Tarefas mostra; o dossiê não: lá dentro todas são do mesmo negócio.
   */
  mostrarNegocio?: boolean;
  /** Dentro do dossiê do negócio: sem a moldura de cada faixa, que o painel estreito não comporta. */
  compacta?: boolean;
  /**
   * Papel de quem vê, na organização ativa. Decide o link "de onde veio"
   * (`linkDaTarefa`): sem papel, nenhum link — falha fechada.
   */
  papel?: string | null;
}

const SEGUNDOS_PARA_DESARMAR = 5;

/** Reabrir uma concluída de prazo vencido muda a conta do bônus ao concluir de novo. */
export function reabrirMudaOBonus(tarefa: Tarefa, agora = new Date()): boolean {
  return tarefa.status === "done" && Boolean(tarefa.due_date) && new Date(tarefa.due_date!).getTime() < agora.getTime();
}

/** A cor é do TEMA, nunca um hex: ela tem de sobreviver ao claro e ao escuro. */
const COR_DA_PRIORIDADE: Record<PrioridadeDaTarefa, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-primary/10 text-primary",
  high: "bg-warning-bg text-warning-fg",
  urgent: "bg-destructive/15 text-destructive",
};

function Linha({
  tarefa,
  podeEditar,
  aoAlternarConcluida,
  aoEditar,
  aoApagar,
  responsavel,
  mostrarNegocio,
  papel,
}: {
  tarefa: Tarefa;
  responsavel: string | null;
  mostrarNegocio: boolean;
  papel: string | null;
  podeEditar: boolean;
  aoAlternarConcluida: (t: Tarefa) => Promise<unknown>;
  aoEditar: (t: Tarefa) => void;
  aoApagar: (t: Tarefa) => Promise<unknown>;
}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const [ocupada, setOcupada] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [confirmandoReabrir, setConfirmandoReabrir] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // O "Confirmar" de apagar desarma sozinho (item 190): armado e esquecido,
  // ele apagava a tarefa no próximo toque distraído, minutos depois.
  useEffect(() => {
    if (!confirmando) return;
    const timer = setTimeout(() => setConfirmando(false), SEGUNDOS_PARA_DESARMAR * 1000);
    return () => clearTimeout(timer);
  }, [confirmando]);

  const encerrada = estaEncerrada(tarefa);
  const atrasada = estaAtrasada(tarefa);
  const origem = linkDaTarefa(tarefa, papel);

  const rotuloDaPrioridade: Record<PrioridadeDaTarefa, string> = {
    low: t("Baixa"),
    medium: t("Média"),
    high: t("Alta"),
    urgent: t("Urgente"),
  };

  // Falha à vista (item 191): antes a caixa só não marcava, sem dizer nada.
  async function comBloqueio(acao: () => Promise<unknown>) {
    setOcupada(true);
    setErro(null);
    try {
      await acao();
    } catch (e) {
      setErro(t(e instanceof Error && e.message ? e.message : "Não foi possível salvar a tarefa."));
    } finally {
      setOcupada(false);
    }
  }

  return (
    <div
      data-testid="linha-da-tarefa"
      className={cn(
        "group flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/40",
        encerrada && "opacity-60",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={encerrada}
        aria-label={encerrada ? t("Reabrir a tarefa") : t("Marcar como concluída")}
        disabled={ocupada || !podeEditar}
        onClick={() =>
          reabrirMudaOBonus(tarefa) ? setConfirmandoReabrir(true) : comBloqueio(() => aoAlternarConcluida(tarefa))
        }
        className={cn(
          // O `before` estende a área de toque a 44px sem crescer o desenho de 16px.
          "relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors pointer-coarse:before:absolute pointer-coarse:before:-inset-3.5 pointer-coarse:before:content-['']",
          encerrada
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/40 hover:border-primary",
        )}
      >
        {encerrada ? <Check size={12} weight="bold" aria-hidden /> : null}
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-sm font-medium",
            encerrada && "text-muted-foreground line-through",
          )}
        >
          {tarefa.title}
        </p>
        {tarefa.description ? (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{tarefa.description}</p>
        ) : null}
        {responsavel ? (
          <p className="mt-0.5 text-xs text-muted-foreground" data-testid="responsavel-da-tarefa">
            {t("Responsável")}: <span className="font-medium text-foreground">{t(responsavel)}</span>
          </p>
        ) : null}

        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-medium",
              COR_DA_PRIORIDADE[tarefa.priority],
            )}
          >
            {rotuloDaPrioridade[tarefa.priority]}
          </span>
          <span className={cn("text-muted-foreground", atrasada && "font-semibold text-destructive")}>
            {tarefa.due_date
              ? new Date(tarefa.due_date).toLocaleString(tag, {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : t("Sem prazo")}
          </span>
          {mostrarNegocio && tarefa.lead ? (
            <Link
              href={`/app/leads/${tarefa.lead.id}`}
              data-testid="negocio-da-tarefa"
              className="flex min-w-0 max-w-[16rem] items-center gap-1 rounded-md text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              title={tarefa.lead.title}
            >
              <Kanban size={12} aria-hidden className="shrink-0" />
              <span className="truncate">{tarefa.lead.title}</span>
            </Link>
          ) : null}
          {origem ? (
            <Link
              href={origem.href}
              data-testid="origem-da-tarefa"
              className="rounded-md text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t(origem.rotulo)}
            </Link>
          ) : null}
        </div>
        {confirmandoReabrir ? (
          // Item 194: concluir de novo grava a data de HOJE, e a tarefa de prazo
          // vencido passa a contar como atrasada no bônus.
          <div role="alert" className="mt-2 rounded-md border border-warning-fg/30 bg-warning-bg p-2 text-xs text-warning-fg">
            <p>{t("Se reabrir, ao concluir de novo a data de conclusão vira a de hoje e a tarefa passa a contar como atrasada no bônus.")}</p>
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="text-xs md:h-7"
                disabled={ocupada}
                onClick={() => {
                  setConfirmandoReabrir(false);
                  void comBloqueio(() => aoAlternarConcluida(tarefa));
                }}
              >
                {t("Reabrir mesmo assim")}
              </Button>
              <Button size="sm" variant="ghost" className="text-xs md:h-7" onClick={() => setConfirmandoReabrir(false)}>
                {t("Cancelar")}
              </Button>
            </div>
          </div>
        ) : null}
        {erro ? (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {erro}
          </p>
        ) : null}
      </div>

      {podeEditar ? (
        // Em tela de toque não existe hover: sem a última classe, editar e
        // apagar ficavam invisíveis no celular.
        <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          <Button
            variant="ghost"
            size="icon"
            className="md:h-7 md:w-7"
            aria-label={t("Editar a tarefa")}
            onClick={() => aoEditar(tarefa)}
          >
            <PencilSimple size={14} aria-hidden />
          </Button>
          {/*
            Confirmação em DOIS TOQUES no lugar de `confirm()`, que era o do
            original: `window.confirm` é bloqueado em iframe, ignora o tema e
            não passa por `t()` — o texto sai no idioma do navegador, não no da
            organização.
          */}
          {confirmando ? (
            <Button
              variant="destructive"
              size="sm"
              className="px-2 text-xs md:h-7"
              disabled={ocupada}
              autoFocus
              onClick={() => comBloqueio(() => aoApagar(tarefa))}
              onBlur={() => setConfirmando(false)}
            >
              {t("Confirmar")}
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="md:h-7 md:w-7"
              aria-label={t("Apagar a tarefa")}
              onClick={() => setConfirmando(true)}
              onBlur={() => setConfirmando(false)}
            >
              <Trash size={14} aria-hidden />
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function ListaDeTarefas({
  tarefas,
  podeEditar,
  aoAlternarConcluida,
  aoEditar,
  aoApagar,
  nomeDoResponsavel,
  mostrarNegocio = true,
  compacta = false,
  papel = null,
}: Props) {
  const t = useT();
  const grupos = agrupaPorPrazo(tarefas);

  const rotuloDaFaixa: Record<FaixaDePrazo, string> = {
    atrasada: t("Atrasadas"),
    hoje: t("Hoje"),
    esta_semana: t("Esta semana"),
    mais_tarde: t("Mais tarde"),
    sem_prazo: t("Sem prazo"),
    encerrada: t("Encerradas"),
  };

  if (grupos.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <p className="text-sm font-medium">{t("Nenhuma tarefa por aqui")}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Enquanto isto estiver vazio, o que foi combinado vive só na memória de alguém.")}
        </p>
      </div>
    );
  }

  return (
    <div className={compacta ? "-mx-3 space-y-3" : "space-y-6"}>
      {grupos.map((grupo) => (
        <section key={grupo.faixa}>
          <h2
            className={cn(
              "mb-1 px-3 text-xs font-semibold uppercase tracking-wider",
              grupo.faixa === "atrasada" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {rotuloDaFaixa[grupo.faixa]}
          </h2>
          <div className={compacta ? undefined : "rounded-xl border bg-card py-1"}>
            {grupo.tarefas.map((tarefa) => (
              <Linha
                key={tarefa.id}
                tarefa={tarefa}
                podeEditar={podeEditar}
                aoAlternarConcluida={aoAlternarConcluida}
                aoEditar={aoEditar}
                aoApagar={aoApagar}
                responsavel={nomeDoResponsavel(tarefa.assigned_to)}
                mostrarNegocio={mostrarNegocio}
                papel={papel}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
