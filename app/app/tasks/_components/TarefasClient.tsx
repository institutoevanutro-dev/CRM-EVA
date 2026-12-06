"use client";

import { useState } from "react";

import { BarraDeFiltros, FiltroDeEscolha } from "@/components/shell/BarraDeFiltros";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { CalendarBlank, ListChecks, Plus } from "@/lib/ui/icons";
import { CabecalhoDaPagina } from "@/components/shell/CabecalhoDaPagina";
import { cn } from "@/lib/utils";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useTasks } from "@/hooks/tasks/useTasks";
import { responsavelDoFiltro, type FiltroDeResponsavel } from "@/lib/tarefas/filtro-de-responsavel";
import { nomeDoResponsavel } from "@/lib/tarefas/rotulo-do-responsavel";
import type { NovaTarefa, SituacaoDaTarefa, Tarefa } from "@/lib/tarefas/tipos";

import { CalendarioDeTarefas } from "./CalendarioDeTarefas";
import { FormularioDeTarefa } from "./FormularioDeTarefa";
import { ListaDeTarefas } from "./ListaDeTarefas";

/** "aberto" não é uma situação do banco: é o filtro que a tela abre por padrão. */
type FiltroDeSituacao = "aberto" | SituacaoDaTarefa;

export function TarefasClient({
  podeEditar,
  papel,
  usuarioId,
  minhasDeInicio = false,
}: {
  podeEditar: boolean;
  /** Papel na organização ativa: decide o link "de onde veio" de cada tarefa. */
  papel: string | null;
  usuarioId: string;
  minhasDeInicio?: boolean;
}) {
  const t = useT();
  // A equipe que pode receber tarefa. A rota exige `agent`: para o visualizador
  // ela não carrega, e a lista simplesmente não mostra o nome.
  const equipe = useAssignableMembers(true);
  const membros = equipe.data;
  const rotuloDoResponsavel = (userId: string | null) =>
    membros ? nomeDoResponsavel(membros, userId) : null;
  const [modo, setModo] = useState<"lista" | "calendario">("lista");
  const [situacao, setSituacao] = useState<FiltroDeSituacao>("aberto");
  const [responsavel, setResponsavel] = useState<FiltroDeResponsavel>(minhasDeInicio ? "eu" : "todos");
  const [emEdicao, setEmEdicao] = useState<Tarefa | null>(null);
  const [formAberto, setFormAberto] = useState(false);
  const [prazoSugerido, setPrazoSugerido] = useState<string | undefined>();
  // A CHAVE DE REMONTAGEM do formulário. Ele lê o estado inicial das props
  // (nada de `useEffect` sincronizando), então abrir duas vezes seguidas o
  // "Nova tarefa" precisa de uma chave NOVA — senão a segunda abertura traz o
  // que ficou digitado na primeira.
  const [aberturas, setAberturas] = useState(0);

  const {
    tarefas,
    carregando,
    falhou,
    recarregar,
    criarTarefa,
    editarTarefa,
    apagarTarefa,
    alternarConcluida,
  } = useTasks({
    ...(situacao === "aberto" ? { aberto: true } : { status: situacao }),
    assigned_to: responsavelDoFiltro(responsavel),
  });

  function abrirNova(dia?: string) {
    setEmEdicao(null);
    setPrazoSugerido(dia);
    setAberturas((n) => n + 1);
    setFormAberto(true);
  }

  function abrirEdicao(tarefa: Tarefa) {
    setEmEdicao(tarefa);
    setPrazoSugerido(undefined);
    setAberturas((n) => n + 1);
    setFormAberto(true);
  }

  async function salvar(entrada: NovaTarefa) {
    if (emEdicao) await editarTarefa(emEdicao.id, entrada);
    else await criarTarefa(entrada);
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <CabecalhoDaPagina
        titulo={t("Tarefas")}
        descricao={t(
          "O que ficou combinado, com prazo. Tarefa presa a um negócio aparece na linha do tempo dele.",
        )}
        acoes={
          // Sem "Atualizar": a lista relê ao voltar para a aba e depois de cada
          // mudança. O botão sugeria que ela ficava velha sozinha.
          podeEditar ? (
            <Button onClick={() => abrirNova()}>
              <Plus size={16} weight="bold" aria-hidden />
              <span>{t("Nova tarefa")}</span>
            </Button>
          ) : null
        }
      />

      <BarraDeFiltros>
        <FiltroDeEscolha
          rotulo={t("Situação")}
          valor={situacao}
          aoMudar={(v) => setSituacao(v as FiltroDeSituacao)}
          // "Em aberto" já inclui as pendentes: as duas opções lado a lado
          // eram indistinguíveis para quem usa a tela.
          opcoes={[
            { valor: "aberto", rotulo: t("Em aberto") },
            { valor: "in_progress", rotulo: t("Em andamento") },
            { valor: "done", rotulo: t("Concluída") },
            { valor: "cancelled", rotulo: t("Cancelada") },
          ]}
        />
        <FiltroDeEscolha
          rotulo={t("Responsável")}
          aria-label={t("Filtrar por responsável")}
          data-testid="tarefas-filtro-responsavel"
          valor={responsavel}
          aoMudar={(v) => setResponsavel(v as FiltroDeResponsavel)}
          opcoes={[
            { valor: "todos", rotulo: t("Todos") },
            { valor: "eu", rotulo: t("Minhas") },
            ...(membros ?? [])
              .filter((m) => m.user_id !== usuarioId)
              .map((m) => ({ valor: m.user_id, rotulo: m.full_name ?? m.user_id.slice(0, 8) })),
            { valor: "ninguem", rotulo: t("Sem responsável") },
          ]}
        />

        {/* O calendário tem 7 colunas: a 390px não cabe, e no celular fica a lista.
            Em tela larga tem a altura dos filtros (32 px), para a caixa não crescer. */}
        <div className="ml-auto hidden items-center gap-0.5 rounded-md border bg-muted p-0.5 md:flex lg:h-8">
          <button
            type="button"
            onClick={() => setModo("lista")}
            aria-pressed={modo === "lista"}
            className={cn(
              "flex min-h-11 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors lg:h-full lg:min-h-0 lg:py-0",
              modo === "lista"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ListChecks size={14} aria-hidden />
            {t("Lista")}
          </button>
          <button
            type="button"
            onClick={() => setModo("calendario")}
            aria-pressed={modo === "calendario"}
            className={cn(
              "flex min-h-11 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors lg:h-full lg:min-h-0 lg:py-0",
              modo === "calendario"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <CalendarBlank size={14} aria-hidden />
            {t("Calendário")}
          </button>
        </div>
      </BarraDeFiltros>

      {falhou ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="text-sm font-medium text-destructive">
            {t("Não foi possível carregar as tarefas.")}
          </p>
          <Button variant="outline" size="sm" className="mt-3 text-xs" onClick={() => recarregar()}>
            {t("Tentar novamente")}
          </Button>
        </div>
      ) : carregando ? (
        <div className="space-y-3" aria-busy>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg border bg-card" />
          ))}
        </div>
      ) : (
        <>
          {/* A MESMA régua `md` que esconde o seletor esconde o calendário:
              escolhido no tablet deitado e girado para o celular, ele não pode
              ficar preso na tela sem o botão de voltar para a lista. */}
          {modo === "calendario" && (
            <div data-testid="tarefas-calendario" className="hidden md:block">
              <CalendarioDeTarefas
                tarefas={tarefas}
                podeEditar={podeEditar}
                aoAbrirTarefa={abrirEdicao}
                aoClicarNoDia={abrirNova}
                nomeDoResponsavel={rotuloDoResponsavel}
              />
            </div>
          )}
          <div data-testid="tarefas-lista" className={cn(modo === "calendario" && "md:hidden")}>
            <ListaDeTarefas
              tarefas={tarefas}
              podeEditar={podeEditar}
              aoAlternarConcluida={alternarConcluida}
              aoEditar={abrirEdicao}
              aoApagar={(tarefa) => apagarTarefa(tarefa.id)}
              nomeDoResponsavel={rotuloDoResponsavel}
              papel={papel}
            />
          </div>
        </>
      )}

      <FormularioDeTarefa
        key={aberturas}
        aberto={formAberto}
        aoMudarAbertura={setFormAberto}
        tarefa={emEdicao}
        prazoSugerido={prazoSugerido}
        aoSalvar={salvar}
        membros={membros ?? []}
        usuarioId={usuarioId}
        // Filtrando por alguém, a tarefa nova nasce DESSA pessoa: a lista que
        // está na tela filtra por ela, e outra pessoa sumiria logo depois de
        // salva. "Sem responsável" nasce sem dono; "Todos" e "Minhas", de quem cria.
        responsavelPadrao={
          responsavel === "todos" || responsavel === "eu"
            ? undefined
            : responsavel === "ninguem"
              ? null
              : responsavel
        }
      />
    </div>
  );
}
