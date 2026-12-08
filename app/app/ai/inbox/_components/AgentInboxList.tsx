"use client";

import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";
import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sanfona } from "@/components/ui/sanfona";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AVISOS_POR_PAGINA,
  useAgentInbox,
  useResolveAllInboxItems,
  useUpdateInboxItem,
  type AgentInboxItem,
} from "@/hooks/ai/useAgentInbox";
import {
  kindLabel,
  motivoDoHandoffEmFrase,
  SEVERITY_LABEL,
  textoDeGenteDoAviso,
  type AgentInboxSeverity,
} from "@/lib/ai/agent-inbox-copy";
import { Bell, Check } from "@/lib/ui/icons";
import { useT } from "@/hooks/i18n/useT";
import { useFocoNaPrimeiraNova } from "@/hooks/ui/useFocoNaPrimeiraNova";
import { ApiError } from "@/lib/api/types";
import { dataMaisNova, type AssuntoDaCentral } from "@/lib/inicio/meu-dia";

const SEVERITY_VARIANT: Record<AgentInboxSeverity, "info" | "warning" | "error"> = {
  info: "info",
  warn: "warning",
  critical: "error",
};

/**
 * Até aqui a Central inteira cabe em poucas telas, e esconder atrapalharia mais
 * do que ajuda: os assuntos já vêm abertos. Acima disso cada assunto é uma linha
 * fechada (medido numa clínica com 421 abertos: 50 avisos soltos davam 6.825 px,
 * e um mesmo título se repetia 44 vezes).
 */
const ABRE_SOZINHA_ATE = 20;
/** Quantos avisos um assunto mostra ao abrir; o "Ver mais" soma `AVISOS_POR_PAGINA`. */
const AVISOS_POR_ASSUNTO = 10;

type Atualizar = (args: { id: string; status: "open" | "resolved" }) => void;

export function AgentInboxList({ canResolve }: { canResolve: boolean }) {
  const t = useT();
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [limite, setLimite] = useState(AVISOS_POR_PAGINA);
  const { data: cachedData, error, isLoading, isError, refetch, isFetching } = useAgentInbox(tab, limite);
  const acessoNegado = error instanceof ApiError && (error.status === 401 || error.status === 403);
  const data = acessoNegado ? undefined : cachedData;
  const update = useUpdateInboxItem();
  const resolveAll = useResolveAllInboxItems();
  const abertos = data?.open_count ?? 0;

  // A ordem em que os assuntos chegaram vale enquanto a aba está aberta. A rota
  // ordena por gravidade e por total, e o total muda a cada leitura (30 s) e a
  // cada aviso resolvido: sem isto a linha trocava de lugar debaixo de quem está
  // lendo. Assunto novo entra no fim; sair da aba e voltar refaz a ordem.
  const [ordem, setOrdem] = useState<string[]>([]);
  const grupos = (tab === "open" && data?.groups) || [];
  const ordemAgora = [
    ...ordem.filter((kind) => grupos.some((g) => g.kind === kind)),
    ...grupos.filter((g) => !ordem.includes(g.kind)).map((g) => g.kind),
  ];
  if (ordemAgora.join() !== ordem.join()) setOrdem(ordemAgora);
  const assuntos = ordemAgora.flatMap((kind) => grupos.find((g) => g.kind === kind) ?? []);

  // O aviso mais novo que a tela mostra: o lote fecha até ele, e o que chegar
  // depois da última leitura (até 30 s atrás) fica aberto.
  const maisNovo = grupos.length ? grupos.map((g) => g.newest_at).reduce(dataMaisNova) : undefined;
  // Enquanto os abertos da clínica cabem na leitura da tela (a mesma do sino),
  // os avisos de cada assunto já estão nela: nenhum assunto busca a sua lista.
  const todosNaTela = data && abertos <= data.items.length ? data.items : null;
  // `""` é o lote geral; um `kind`, o lote daquele assunto.
  const loteQueFalhou = resolveAll.isError ? (resolveAll.variables?.kind ?? "") : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as "open" | "resolved");
            setLimite(AVISOS_POR_PAGINA);
          }}
        >
          <TabsList>
            <TabsTrigger value="open">
              {t("Abertos")}{data ? ` (${abertos})` : ""}
            </TabsTrigger>
            <TabsTrigger value="resolved">{t("Resolvidos")}</TabsTrigger>
          </TabsList>
        </Tabs>
        {canResolve && tab === "open" && data && data.items.length > 0 ? (
          // Resolve TODOS os abertos (não só os da tela): a confirmação diz quantos.
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={resolveAll.isPending}>
                <Check size={14} aria-hidden />
                {t("Marcar todos resolvidos")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {abertos === 1
                    ? t("Marcar 1 aviso como resolvido?")
                    : t("Marcar {n} avisos como resolvidos?").replace("{n}", String(abertos))}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("Todos os avisos em aberto saem da lista, inclusive os que não aparecem na tela.")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
                <AlertDialogAction onClick={() => resolveAll.mutate(maisNovo ? { ate: maisNovo } : {})}>
                  {t("Marcar resolvidos")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>

      {isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-4 text-sm">
          <p className="min-w-0 flex-1">{t(acessoNegado ? "Seu acesso aos avisos não está disponível. Confira sua sessão e tente novamente." : data ? "Não foi possível atualizar os avisos. A lista abaixo pode estar desatualizada." : "Não foi possível carregar os avisos. Tente novamente.")}</p>
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>{t("Tentar novamente")}</Button>
        </div>
      ) : null}
      {update.isError ? <p role="alert" className="text-sm text-destructive">{t("Não foi possível atualizar este aviso. Tente novamente.")}</p> : null}
      {/* O lote pode falhar depois de resolver PARTE dos avisos: a mensagem manda
          conferir a lista em vez de afirmar que nada mudou. Sem isto o clique em
          "Marcar todos resolvidos" não deixaria rastro nenhum quando errasse.
          O lote de UM assunto avisa dentro da linha dele. */}
      {loteQueFalhou === "" ? <p role="alert" className="text-sm text-destructive">{t("Não foi possível resolver todos os avisos. Confira a lista e tente novamente.")}</p> : null}

      {/* O Início e o sino contam o que chega à pessoa; a aba conta a clínica.
          A frase só aparece quando os dois números diferem. */}
      {tab === "open" && data && data.my_open_count != null && data.my_open_count < abertos ? (
        <p data-testid="inbox-numeros" className="text-xs text-muted-foreground">
          {t("Abertos na clínica: {total} · Para você: {meus} · De outras pessoas da equipe: {outros}")
            .replace("{total}", String(abertos))
            .replace("{meus}", String(data.my_open_count))
            .replace("{outros}", String(abertos - data.my_open_count))}
        </p>
      ) : null}

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError && !data ? null : !data || data.items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
          <Bell size={28} className="text-muted-foreground" aria-hidden />
          <p className="text-sm font-medium">
            {tab === "open" ? t("Nenhum aviso em aberto") : t("Nenhum aviso resolvido")}
          </p>
          <p className="text-xs text-muted-foreground">
            {tab === "open"
              ? t("Quando algo precisar da atenção da equipe, o aviso aparece aqui.")
              : t("Avisos que você marcar como resolvidos ficam aqui.")}
          </p>
        </div>
      ) : tab === "open" ? (
        // Um assunto por linha. A lista de cada um só é buscada quando ele abre.
        <div className="space-y-2">
          {assuntos.map((assunto) => (
            <LinhaDoAssunto
              key={assunto.kind}
              assunto={assunto}
              abertoDeInicio={abertos <= ABRE_SOZINHA_ATE}
              locais={todosNaTela?.filter((item) => item.kind === assunto.kind)}
              canResolve={canResolve}
              pending={update.isPending}
              onToggle={update.mutate}
              resolvendoLote={resolveAll.isPending}
              falhouOLote={loteQueFalhou === assunto.kind}
              onResolverTodos={() => resolveAll.mutate({ kind: assunto.kind, ate: assunto.newest_at })}
            />
          ))}
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {data.items.map((item) => (
              <InboxRow
                key={item.id}
                item={item}
                canResolve={canResolve}
                pending={update.isPending}
                onToggle={(status) => update.mutate({ id: item.id, status })}
              />
            ))}
          </ul>
          <RodapeDaLista
            mostrando={data.items.length}
            total={null}
            podeVerMais={data.items.length >= limite && limite < LIMITE_DA_ROTA}
            onVerMais={() => setLimite((l) => Math.min(l + AVISOS_POR_PAGINA, LIMITE_DA_ROTA))}
          />
        </>
      )}
    </div>
  );
}

/** A linha de um assunto: gravidade, frase, quantos e desde quando. Aberta, mostra os avisos dele. */
function LinhaDoAssunto({
  assunto,
  abertoDeInicio,
  ...lista
}: {
  assunto: AssuntoDaCentral;
  abertoDeInicio: boolean;
  locais?: AgentInboxItem[];
  canResolve: boolean;
  pending: boolean;
  onToggle: Atualizar;
  resolvendoLote: boolean;
  falhouOLote: boolean;
  onResolverTodos: () => void;
}) {
  const t = useT();
  const localeDaData = useLocaleDeData();
  // O valor de chegada vale uma vez: se a conta cruzar o limite com a tela
  // aberta, nenhum assunto fecha debaixo da mão de quem está lendo.
  const [deInicio] = useState(abertoDeInicio);
  const [aberto, setAberto] = useState(abertoDeInicio);
  const haQuanto = formatDistanceToNowStrict(new Date(assunto.oldest_at), {
    addSuffix: true,
    locale: localeDaData,
  });
  return (
    <Sanfona
      data-testid="inbox-assunto"
      className="max-w-none"
      classeDoConteudo="px-4 pb-3"
      abertaDeInicio={deInicio}
      onToggle={(e) => setAberto(e.currentTarget.open)}
      titulo={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Badge variant={SEVERITY_VARIANT[assunto.severity]} className="w-24 shrink-0 justify-center">
            {t(SEVERITY_LABEL[assunto.severity])}
          </Badge>
          <span className="min-w-0 break-words">{t(assunto.label)}</span>
        </span>
      }
      aoLado={
        <span className="shrink-0 text-xs font-normal text-muted-foreground">
          <span className="tabular-nums">{assunto.total}</span>
          <span className="hidden sm:inline">
            {" · "}
            {assunto.total === 1 ? haQuanto : `${t("o mais antigo")} ${haQuanto}`}
          </span>
        </span>
      }
    >
      {aberto ? <AvisosDoAssunto assunto={assunto} inteiro={deInicio} {...lista} /> : null}
    </Sanfona>
  );
}

function AvisosDoAssunto({
  assunto,
  locais,
  inteiro,
  canResolve,
  pending,
  onToggle,
  resolvendoLote,
  falhouOLote,
  onResolverTodos,
}: {
  assunto: AssuntoDaCentral;
  /** Os avisos deste assunto, quando todos os abertos já vieram na leitura da tela. */
  locais?: AgentInboxItem[];
  /** Lista curta (a que já chega aberta) vem inteira; a comprida abre de 10 em 10. */
  inteiro: boolean;
  canResolve: boolean;
  pending: boolean;
  onToggle: Atualizar;
  resolvendoLote: boolean;
  falhouOLote: boolean;
  onResolverTodos: () => void;
}) {
  const t = useT();
  const [limite, setLimite] = useState(inteiro ? ABRE_SOZINHA_ATE : AVISOS_POR_ASSUNTO);
  const lida = useAgentInbox("open", limite, assunto.kind, !locais);
  // Com a lista anterior na tela a resposta ainda está a caminho: o pedido de foco espera por ela.
  const [listaRef, pedirFoco] = useFocoNaPrimeiraNova<HTMLUListElement>(undefined, lida.isPlaceholderData);

  const itens = locais ? locais.slice(0, limite) : lida.data?.items;
  if (!itens) {
    if (lida.isLoading) return <Skeleton className="h-16 w-full" />;
    return lida.isError ? (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        <p className="min-w-0 flex-1">{t("Não foi possível carregar os avisos. Tente novamente.")}</p>
        <Button variant="outline" size="sm" disabled={lida.isFetching} onClick={() => void lida.refetch()}>
          {t("Tentar novamente")}
        </Button>
      </div>
    ) : null;
  }
  const teto = Math.min(assunto.total, LIMITE_DA_ROTA);
  return (
    <div className="space-y-3">
      {/* O lote pode falhar depois de resolver PARTE dos avisos: a frase manda conferir a lista. */}
      {falhouOLote ? (
        <p role="alert" className="text-sm text-destructive">
          {t("Não foi possível resolver os avisos deste assunto. Confira a lista e tente novamente.")}
        </p>
      ) : null}
      {canResolve && assunto.total > 1 ? (
        // Fecha os abertos do assunto que a tela contou (não só os da lista): a confirmação diz quantos.
        <div className="flex justify-end">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" disabled={resolvendoLote}>
                <Check size={14} aria-hidden />
                {t("Resolver os {n} deste assunto").replace("{n}", String(assunto.total))}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("Marcar {n} avisos como resolvidos?").replace("{n}", String(assunto.total))}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("Todos os avisos deste assunto saem da lista, inclusive os que não aparecem na tela.")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
                <AlertDialogAction onClick={onResolverTodos}>{t("Marcar resolvidos")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : null}
      <ul ref={listaRef} className="divide-y divide-border rounded-lg border border-border">
        {itens.map((item) => (
          <InboxRow
            key={item.id}
            item={item}
            noAssunto
            canResolve={canResolve}
            pending={pending}
            onToggle={(status) => onToggle({ id: item.id, status })}
          />
        ))}
      </ul>
      <RodapeDaLista
        mostrando={itens.length}
        total={assunto.total}
        podeVerMais={itens.length < assunto.total && limite < LIMITE_DA_ROTA}
        onVerMais={() => {
          // Último clique: o botão some, e o foco vai para o primeiro aviso que entrar.
          // Nos outros o botão continua na tela, com o foco de quem clicou.
          if (limite + AVISOS_POR_PAGINA >= teto) pedirFoco(itens.length);
          setLimite((l) => Math.min(l + AVISOS_POR_PAGINA, LIMITE_DA_ROTA));
        }}
      />
    </div>
  );
}

/** Teto do `limit` em `app/api/v1/ai/inbox/route.ts`. */
const LIMITE_DA_ROTA = 200;

/**
 * "10 de 60" e "Ver mais": o assunto conta todos os seus abertos, a lista traz um pedaço.
 * O botão não desliga enquanto a lista é lida: a leitura se repete a cada 30 s,
 * e botão desligado solta o foco de quem está nele.
 */
function RodapeDaLista({
  mostrando,
  total,
  podeVerMais,
  onVerMais,
}: {
  mostrando: number;
  total: number | null;
  podeVerMais: boolean;
  onVerMais: () => void;
}) {
  const t = useT();
  const cortado = total !== null && total > mostrando;
  if (!cortado && !podeVerMais) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      {cortado ? (
        <span data-testid="inbox-contagem">
          {t("Mostrando {n} de {total}").replace("{n}", String(mostrando)).replace("{total}", String(total))}
        </span>
      ) : null}
      {podeVerMais ? (
        <Button size="sm" variant="outline" onClick={onVerMais}>
          {t("Ver mais")}
        </Button>
      ) : null}
    </div>
  );
}

function InboxRow({
  item,
  noAssunto,
  canResolve,
  pending,
  onToggle,
}: {
  item: AgentInboxItem;
  /**
   * Dentro da linha de um assunto: a frase do tipo já está escrita em cima. A
   * gravidade fica em cada aviso — a da linha é a PIOR do assunto, e sem ela o
   * aviso crítico não se distinguia dos outros.
   */
  noAssunto?: boolean;
  canResolve: boolean;
  pending: boolean;
  onToggle: (status: "open" | "resolved") => void;
}) {
  const localeDaData = useLocaleDeData();
  const t = useT();
  const when = formatDistanceToNowStrict(new Date(item.created_at), {
    addSuffix: true,
    locale: localeDaData,
  });
  const deGente = textoDeGenteDoAviso(item.title);
  // A passagem para uma pessoa grava "Motivo: <código>. …": a frase do motivo é nossa
  // e vai por t(); o resto (aviso ao cliente, resumo da conversa) sai como foi gravado.
  const motivo = item.kind === "handoff" && item.body ? motivoDoHandoffEmFrase(item.body) : null;
  return (
    <li className="flex flex-wrap items-start gap-3 px-4 py-3" data-testid="inbox-item">
      {/* Largura fixa: com o selo do tamanho da palavra, os títulos ficavam desalinhados. */}
      <Badge variant={SEVERITY_VARIANT[item.severity]} className="mt-0.5 w-24 shrink-0 justify-center">
        {t(SEVERITY_LABEL[item.severity])}
      </Badge>
      <div className="min-w-0 flex-1 basis-48 break-words">
        {/* TÍTULO E CORPO SAEM COMO VIERAM — nunca por t().
            São LINHAS de `agent_inbox_items`, escritas pelo runtime no momento do
            evento e recheadas com dado de gente: nome do cliente, número, motivo do
            handoff, o que o operador cadastrou. É a mesma regra que já vale para nome
            de funil, rótulo de etapa e conteúdo de mensagem — e a mesma que o PR #600
            aplicou à Agenda. Passar isso pelo dicionário não traduz nada (a chave é a
            frase inteira, que nunca casa) e, quando casa, troca a palavra que a pessoa
            cadastrou por outra que ela não sabe procurar.
            O que continua traduzido é o que é NOSSO: severidade, rótulo do kind,
            orientação e rótulo do destino.
            A EXCEÇÃO é o título que é uma constante nossa escrita para quem programa
            ("Job descartado…"): `textoDeGenteDoAviso` dá a frase, que vai por t(); o
            corpo gravado, quando é técnico, fica inteiro em "Detalhes técnicos". */}
        <p className="text-sm font-medium">{deGente ? t(deGente.titulo) : item.title}</p>
        <p className="text-xs text-muted-foreground">
          {noAssunto ? when : `${kindLabel(item.kind, t)} · ${when}`}
        </p>
        {deGente?.corpo ? (
          <>
            <p className="mt-1 text-xs text-muted-foreground">{t(deGente.corpo)}</p>
            {item.body ? (
              <details className="mt-1 text-xs text-muted-foreground">
                <summary className="cursor-pointer">{t("Detalhes técnicos")}</summary>
                <p className="mt-1 whitespace-pre-wrap break-all font-mono">{item.body}</p>
              </details>
            ) : null}
          </>
        ) : item.body ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {motivo ? `${t(motivo.frase)} ${motivo.resto}` : item.body}
          </p>
        ) : null}
        {item.destination.orientacao ? <p className="mt-2 text-xs text-muted-foreground">{t(item.destination.orientacao)}</p> : null}
        {item.destination.estado === "disponivel" ? (
          <Button asChild size="sm" variant="link" className="mt-1 h-auto whitespace-normal px-0 text-left">
            <Link href={item.destination.href}>{t(item.destination.rotulo)}</Link>
          </Button>
        ) : null}
      </div>
      {canResolve ? (
        item.status === "resolved" ? (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => onToggle("open")}>
            {t("Reabrir")}
          </Button>
        ) : (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => onToggle("resolved")}>
            <Check size={14} aria-hidden />
            {t("Marcar resolvido")}
          </Button>
        )
      ) : null}
    </li>
  );
}
