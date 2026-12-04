"use client";
import { useT } from "@/hooks/i18n/useT";
import { useEffect, useMemo, useRef, useState, type WheelEvent as ReactWheelEvent } from "react";
import { CaretDown, MagnifyingGlass } from "@/lib/ui/icons";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type ModoDeEtiqueta,
  marcadoresEscolhidos,
} from "@/lib/inbox/marcador-da-conversa";
import { termoSemAcento } from "@/lib/inbox/termo-de-busca";
import { PontoDaEtiqueta } from "@/components/tags/PontoDaEtiqueta";
import { channelLabel, useChannelSessions } from "@/hooks/channels/useChannelSessions";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useContactTagVocabulary } from "@/hooks/contacts/useContactTagVocabulary";
import { useConversationTagVocabulary } from "@/hooks/inbox/useConversationTags";
import { useConversationCounts } from "@/hooks/inbox/useConversationCounts";
import { useDepoisDeMontar } from "@/hooks/ui/useDepoisDeMontar";
import { roleAtLeast, type Role } from "@/lib/auth/types";
import { SeletorDeAtendente } from "@/components/inbox/SeletorDeAtendente";

export type InboxTab =
  | "all"
  | "mine"
  | "closed"
  | "archived"
  | "ai"
  | "comentarios"
  | "ocultos";

/**
 * UMA aba, um desenho — as duas da faixa e o "Mais" usam a mesma classe. A ativa
 * se distingue por TRÊS sinais, não só pela cor: sublinhado de 2px, peso da
 * letra e cor do texto. Altura fixa (32px; 44px no toque, item 208) para a faixa não dançar quando a
 * contagem aparece ou some.
 */
/** Abas em PÍLULA, como os filtros de um app de mensagem: a ativa no tom da marca. */
const CLASSE_DA_ABA =
  "h-8 pointer-coarse:h-11 shrink-0 gap-1 rounded-full bg-surface-elevated px-3 text-xs font-medium text-text-muted transition-colors hover:text-text focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:bg-accent-soft data-[state=active]:font-semibold data-[state=active]:text-accent-hover data-[state=active]:shadow-none";

/** A contagem da aba em pílula: número solto ao lado do rótulo parecia parte dele ("Todas6"). */
function Contagem({ n }: { n: number }) {
  return (
    <span className="rounded-full bg-surface px-1.5 text-[11px] leading-4 font-medium tabular-nums text-text-muted">
      {n}
    </span>
  );
}

/**
 * As abas sempre à vista: Todas e Minhas, nesta ordem. As demais vão para "Mais".
 *
 * A aba "Fila" saiu (pedido do dono do produto, 04/12/2026): a Central abre em
 * Todas, e a conversa sem responsável aparece ali, com o selo de quem está no
 * comando. A fila do rodízio continua no servidor; só a aba saiu da tela. Link
 * antigo com `?filter=unassigned` cai em Todas (`parseFilterParam`, InboxLayout).
 */
const ABAS_PRINCIPAIS: readonly InboxTab[] = ["all", "mine"];

const INBOX_TABS: { value: InboxTab; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "mine", label: "Minhas" },
  { value: "closed", label: "Fechadas" },
  // "Arquivadas" fica ao lado de "Fechadas" porque as duas são passado — e
  // separada dela porque são passados diferentes (#923): fechada é atendimento
  // encerrado, arquivada é o que saiu da fila de trabalho sem ser destruído.
  { value: "archived", label: "Arquivadas" },
  // "Automático", não "IA": a palavra deste ator já é contrato em quatro arquivos
  // e no dicionário, e `handoff-por-orcamento.test.ts` usa literalmente "Voltar
  // para a IA" como a sabotagem que deve reprovar. A aba era a última fora do
  // padrão — e ela mudou de significado junto (deixou de filtrar `ai_handling` e
  // passou a perguntar a régua do motor), então o rótulo velho descreveria outra
  // coisa.
  { value: "ai", label: "Automático" },
  // A fila de `instagram_comments` que espera um toque humano (Task 8 de
  // "comentários no CRM"). Não é conversa — `tabToFilter` (InboxLayout) não
  // ganha um case pra ela; a aba troca o CORPO inteiro pelo painel próprio.
  { value: "comentarios", label: "Comentários" },
  // O que a equipe tirou do Inbox (migration 0372): o amigo do perfil pessoal,
  // por exemplo. Só gerente e administrador, os mesmos que trazem de volta.
  { value: "ocultos", label: "Ocultos" },
];

/**
 * Visões visíveis por papel (G4-02).
 *
 * 'Todas' é de TODOS os papéis desde que a aba Fila saiu (04/12/2026): é a aba
 * em que a Central abre, e para o `agent` em `own`/`own_and_unassigned` ela é a
 * única que mostra a conversa sem responsável. O que cada um vê ali é o escopo
 * dele — a RLS (G4-01) recorta a lista e a contagem (`gov-5b-inbox-scope-counts`).
 * Esconder a aba era só cosmético, e com a Fila fora deixaria o atendente sem
 * a aba de abertura e sem a fila.
 */
export function visibleInboxTabs(role: Role): InboxTab[] {
  // "Ocultos" segue a rota (`?ocultos=true` exige manager): esconder aqui é não
  // oferecer o que o servidor recusa.
  const veOcultos = role === "manager" || role === "admin";
  return INBOX_TABS.filter((t) => t.value !== "ocultos" || veOcultos).map((t) => t.value);
}

export interface InboxFiltersValue {
  tab: InboxTab;
  search: string;
  onlyUnread: boolean;
  channel_session_id?: string;
  /** "Só Instagram" / "Só WhatsApp" — mutuamente exclusivo com channel_session_id. */
  canal?: "instagram" | "whatsapp";
  /**
   * A etiqueta escolhida, ou VÁRIAS (#1274).
   *
   * `string` continua aceito e continua significando a MESMA coisa: é o que o
   * `InboxLayout`, o deep-link e qualquer chamada antiga produzem. Uma etiqueta
   * só nunca tem dois sentidos, porque o caminho singular da régua
   * (`aplicarMarcador`) é o mesmo de antes — byte a byte.
   */
  tag?: string | readonly string[];
  /** E ou OU entre as etiquetas escolhidas (#1274). `e` é o padrão. */
  tagMode?: ModoDeEtiqueta;
  /**
   * Só as conversas deste atendente (id do usuário). Filtro de GERENTE para cima;
   * ausente = todas. A aba Minhas já é "as minhas", então ali ele não vale.
   */
  assigned_to?: string;
}

/**
 * Trocar de aba, por QUALQUER caminho (a faixa ou o menu "Mais"). Minhas já é
 * "só as minhas": um atendente escolhido antes não vale ali, e seguir com ele
 * deixaria as outras abas contando o atendente com o seletor escondido.
 *
 * Portado do projeto original (DeskcommCRM, PR #2982 de @wellpelomundo).
 */
export function comAba(value: InboxFiltersValue, tab: InboxTab): InboxFiltersValue {
  return { ...value, tab, ...(tab === "mine" ? { assigned_to: undefined } : {}) };
}

interface Props {
  value: InboxFiltersValue;
  onChange: (next: InboxFiltersValue) => void;
}

export function InboxFilters({ value, onChange }: Props) {
  const t = useT();
  const [searchInput, setSearchInput] = useState(value.search);
  /**
   * O campo escuta o valor de FORA — e só ele.
   *
   * O estado do campo é próprio porque o debounce mora nele. O preço era não
   * saber quando o filtro morria por outro caminho: "Limpar filtros" zerava a
   * busca aplicada e deixava o termo escrito na tela, mostrando uma busca que
   * não valia mais — a mesma mentira de tela que esta entrega existe para matar.
   *
   * A ref guarda o que ESTE campo propagou. Valor de fora diferente dela = a
   * mudança veio de outro lugar, e o campo adota. Igual = foi o próprio campo, e
   * adotar atropelaria quem continuou digitando.
   *
   * ⚠️ O QUE O TESTE ALCANÇA, E O QUE NÃO. Tirar este efeito reprova o primeiro
   * caso de `tests/unit/limpar-filtros-limpa-o-campo.test.tsx` — medido. Já a
   * marca lá embaixo, no timer, NÃO é alcançada por teste determinístico: ela
   * defende a corrida entre o timer disparar e este efeito rodar, e nessa fresta
   * o teste nunca consegue digitar. Medido também: sabotá-la deixa os dois casos
   * verdes. Está escrito aqui em vez de fingir cobertura que não existe.
   */
  const propagado = useRef(value.search);
  useEffect(() => {
    if (value.search !== propagado.current) {
      propagado.current = value.search;
      setSearchInput(value.search);
    }
  }, [value.search]);
  const { data: channels } = useChannelSessions({ refetchInterval: 30_000 });
  const { activeOrg } = useAuth();
  /**
   * As opções são a UNIÃO das duas caixas — as mesmas que o filtro consulta
   * (`conversations.tags` ou `contacts.tags`, no handler da lista).
   *
   * Vinham só do vocabulário de CONVERSA: o marcador escrito no contato nem
   * aparecia para ser escolhido. Quem oferece e quem filtra lendo fontes
   * diferentes é o defeito espelhado — ou a opção existe e devolve vazio, ou o
   * marcador que funciona nunca é oferecido.
   */
  const orgId = activeOrg?.orgId ?? null;
  const { data: tagsDeConversa } = useConversationTagVocabulary(orgId);
  const { data: tagsDeContato } = useContactTagVocabulary(orgId);
  const tagVocabulary = useMemo(
    () =>
      tagsDeConversa == null && tagsDeContato == null
        ? undefined
        : [...new Set([...(tagsDeConversa ?? []), ...(tagsDeContato ?? [])])].sort((a, b) =>
            a.localeCompare(b),
          ),
    [tagsDeConversa, tagsDeContato],
  );
  // A lista de etiquetas escolhida, normalizada pelo MESMO caminho do servidor
  // (`marcadoresEscolhidos`): sem vazio, sem repetido, com a ordem da primeira
  // aparição. Duas fontes de verdade para "quantas etiquetas estão escolhidas"
  // fariam a tela mostrar um filtro e a lista aplicar outro.
  const etiquetas = useMemo(
    () => marcadoresEscolhidos(typeof value.tag === "string" ? [value.tag] : (value.tag ?? [])),
    [value.tag],
  );
  // #3736 — a contagem das abas e o seletor de número NÃO entram no HTML do
  // servidor nem no primeiro render da hidratação: os dois vêm de react-query e,
  // quando a resposta chegava no meio da hidratação, o nó aparecia num render que
  // o React comparava com um HTML sem ele (React #418, `isText=false`).
  // `depoisDeMontar` é `false` no servidor E no snapshot de servidor do cliente,
  // então o primeiro render do cliente é idêntico ao HTML por construção; os dois
  // entram na re-renderização seguinte. Ver `hooks/ui/useDepoisDeMontar.ts`.
  // Portado do projeto original (DeskcommCRM, PR #3832 de @webtecnica).
  const depoisDeMontar = useDepoisDeMontar();
  // Os MESMOS filtros que a lista aplicou. Badge que conta o que a aba não mostra
  // manda o atendente procurar trabalho que não existe — a regra já estava escrita
  // na rota; faltava alcançar os filtros ao lado da aba.
  const { data: counts } = useConversationCounts(activeOrg?.orgId ?? null, {
    assigned_to: value.assigned_to,
    unread: value.onlyUnread,
    tag: etiquetas,
    tagMode: value.tagMode,
    channel_session_id: value.channel_session_id,
    canal: value.canal,
  });

  // Filtro por ATENDENTE: só para gerente ou acima (a lista de quem atende é da
  // gestão; o atendente comum continua vendo só o escopo dele, que a RLS impõe).
  const mostrarSeletorDeAtendente = roleAtLeast(activeOrg?.role, "manager") && value.tab !== "mine";

  const tabs = activeOrg
    ? visibleInboxTabs(activeOrg.role)
    : INBOX_TABS.map((t) => t.value);
  const countFor: Partial<Record<InboxTab, number>> = {
    // A aba do automático ganhou contador junto com o significado: ela deixou de
    // filtrar `ai_handling` (2 conversas) e passou a mostrar o que o robô conduz
    // (47, na instalação onde isto foi medido). Um número que existe na API e não
    // aparece na tela é trabalho feito que ninguém vê.
    ai: counts?.automatico,
    mine: counts?.mine,
    all: counts?.all,
    closed: counts?.closed,
    archived: counts?.archived,
    ocultos: counts?.ocultos,
  };
  // Filtrar por um número que saiu da lista (o operador acabou de excluir o
  // canal) deixa o inbox mostrando um subconjunto — às vezes vazio — sem nada na
  // tela dizendo que há filtro. O número some do dropdown junto com o canal, e o
  // alternador inteiro sumiria com ele se sobrasse menos de dois.
  const filtroForaDaLista =
    value.channel_session_id != null &&
    channels != null &&
    !channels.some((c) => c.id === value.channel_session_id);
  // Alternador só aparece com 2+ números — com um só não há o que alternar. E só
  // depois de montar: a lista de canais também chega por react-query (#3736).
  const showChannelSwitch = depoisDeMontar && ((channels?.length ?? 0) >= 2 || filtroForaDaLista);
  // O MESMO tratamento, agora para a etiqueta. Sem ele, o seletor inteiro some
  // com o filtro AINDA APLICADO — a lista fica num subconjunto, às vezes vazio,
  // e nada na tela diz que há filtro nem oferece como tirá-lo.
  /**
   * O SELETOR NÃO PODE SUMIR DEBAIXO DO MENU ABERTO.
   *
   * A condicional abaixo decide a EXISTÊNCIA do `<Select>`, e ela lê uma query
   * em voo — com `orgId` na chave e `enabled: !!orgId`. Um único render em que
   * o vocabulário volte a indefinido ou vazio (chave nova, refetch, organização
   * piscando) não escondia só o controle: DESMONTAVA o Select, e o menu que o
   * operador tinha acabado de abrir fechava sozinho, com o gatilho de volta em
   * "Todas as etiquetas". Era o filtro fechando na cara de quem ia escolher.
   *
   * Por isso o seletor passa a usar o último vocabulário NÃO-VAZIO que esta
   * tela conheceu: enquanto o de agora oscila, o de antes segura o controle
   * montado. O quadro nunca teve o defeito pelo mesmo motivo por outro caminho
   * — `components/kanban/FilterBar.tsx` mantém o gatilho montado e só o desliga
   * (`disabled`) sem opções. A lembrança faz o mesmo serviço sem estrear um
   * controle morto para a organização que ainda não tem etiqueta nenhuma: essa
   * continua sem o seletor, que é o que a condicional sempre quis dizer.
   *
   * Portado do projeto original (DeskcommCRM, issue #1336, PR #1385).
   * Medido em `tests/unit/inbox-filtro-de-tag-nao-desmonta.test.tsx`.
   */
  const [ultimoVocabulario, setUltimoVocabulario] = useState<string[]>([]);
  if (tagVocabulary != null && tagVocabulary.length > 0 && tagVocabulary !== ultimoVocabulario) {
    // Ajuste de estado DURANTE a renderização (o padrão que a documentação do
    // React chama de "adjusting state when props change"): o React reinicia o
    // render deste componente com o valor novo antes de pintar, então o seletor
    // nunca chega à tela com o vocabulário velho. Efeito aqui não serviria —
    // ele roda DEPOIS da pintura, e a janela de um frame é exatamente a que
    // desmonta o Select.
    setUltimoVocabulario(tagVocabulary);
  }
  const vocabularioDoSeletor =
    tagVocabulary != null && tagVocabulary.length > 0 ? tagVocabulary : ultimoVocabulario;
  // "Conhecido" e "não-vazio" são coisas diferentes, e é o primeiro que vale
  // aqui: a organização cuja ÚLTIMA etiqueta acabou de ser apagada responde
  // vocabulário vazio, e é justamente ela que precisa do seletor de volta para
  // desfazer o filtro que continua valendo.
  const vocabularioConhecido = tagVocabulary != null || ultimoVocabulario.length > 0;
  // ⚠️ A VALIDAÇÃO DO FILTRO ÓRFÃO PASSOU A SER SOBRE A LISTA (#1274). Com uma
  // etiqueta só, "está no vocabulário" é uma pergunta; com VÁRIAS, é outra: basta
  // uma das escolhidas ter sumido do vocabulário para o operador precisar da
  // válvula. O sintoma sem isto seria o pior dos dois: um filtro de duas
  // etiquetas, uma delas apagada, e a tela sem dizer que há filtro nenhum.
  // ⚠️ `&&` AQUI DEVOLVERIA `false | string[]`, e `false.length` não existe. A
  // forma é um ternário que devolve SEMPRE lista: o resto do componente só
  // precisa do comprimento, e um `false` no meio obrigaria cada uso a checar.
  const etiquetasForaDoVocabulario =
    etiquetas.length > 0 && vocabularioConhecido
      ? etiquetas.filter((tag) => !vocabularioDoSeletor.includes(tag))
      : [];
  const mostrarSeletorDeTag =
    vocabularioDoSeletor.length > 0 || etiquetasForaDoVocabulario.length > 0;
  // O menu não fecha a cada clique: quem escolhe duas etiquetas não pode ter de
  // reabrir o menu entre a primeira e a segunda, e o `DropdownMenuCheckboxItem`
  // é o item que NÃO fecha (o `Select` de hoje fecha). A regra é do componente,
  // e por isso o gatilho é um botão com `aria-expanded` em vez de um `Select`.
  const opcoesDoSeletor = [
    ...vocabularioDoSeletor,
    ...etiquetasForaDoVocabulario,
  ];
  /**
   * A busca dentro do seletor, de propósito SEM consulta: o vocabulário inteiro
   * já está no navegador, então filtrar custa um `filter` em memória. Ela não
   * mexe em `value` (`tag`/`tagMode` são a chave da contagem e da lista, e cada
   * tecla viraria uma ida ao servidor) e é zerada ao fechar o menu, para o
   * seletor não reabrir filtrado sem dizer que há filtro.
   *
   * Portado do projeto original (DeskcommCRM, issue #2498, PR #2701).
   */
  const [buscaDeEtiqueta, setBuscaDeEtiqueta] = useState("");
  // Os DOIS lados pela régua de acento (`termoSemAcento`): `toLocaleLowerCase`
  // dobra CAIXA e não ACENTO, então `orcamento` não achava "Orçamento enviado".
  // Portado do projeto original (DeskcommCRM, PR #4622 de @webtecnica).
  const termoDaEtiqueta = termoSemAcento(buscaDeEtiqueta.trim());
  const opcoesVisiveis = termoDaEtiqueta
    ? opcoesDoSeletor.filter((tag) => termoSemAcento(tag).includes(termoDaEtiqueta))
    : opcoesDoSeletor;
  const alternaEtiqueta = (tag: string) => {
    const escolhida = etiquetas.includes(tag);
    const proximas = escolhida ? etiquetas.filter((t) => t !== tag) : [...etiquetas, tag];
    onChange({
      ...value,
      tag: proximas.length === 0 ? undefined : proximas,
      // O `modo` só faz sentido com DUAS: ao voltar para uma etiqueta só, ele
      // sai, porque `?tag=vip&modo=ou` é um link que não significa nada e
      // polui a URL (e a chave de cache do react-query) à toa.
      tagMode: proximas.length > 1 ? value.tagMode : undefined,
    });
  };

  // O timer lê o valor MAIS RECENTE, não o do render em que foi agendado.
  //
  // Antes, o efeito dependia só de `[searchInput]` e a closure capturava `value`
  // inteiro — `tab` incluso. Digitar e trocar de aba em menos de 250 ms fazia o
  // timer disparar com a aba VELHA e devolver o operador à aba anterior, sem ele
  // ter pedido. Some em teste manual: quem sabe do defeito digita devagar.
  //
  // As refs são o que permite manter `[searchInput]` como única dependência (pôr
  // `value`/`onChange` ali reagendaria o timer a cada render e a busca nunca
  // fecharia) SEM pagar o preço da closure velha.
  const valorRef = useRef(value);
  const onChangeRef = useRef(onChange);
  // A atualização vai num efeito, e não no corpo do render: escrever em ref
  // durante a renderização é proibido pela regra `react-hooks/refs` — o React
  // pode renderizar sem efetivar, e aí a ref passa a apontar para um estado que
  // nunca chegou à tela. O efeito roda depois do commit, quando `value` é real.
  useEffect(() => {
    valorRef.current = value;
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const t = setTimeout(() => {
      const atual = valorRef.current;
      if (searchInput !== atual.search) {
        // Marca ANTES de propagar: se o efeito de sincronização rodar depois de
        // a pessoa ter digitado mais uma tecla, ele veria o valor que ESTE campo
        // acabou de mandar e o adotaria por cima do que já está na tela. Sem
        // teste que alcance — ver o aviso no efeito lá em cima.
        propagado.current = searchInput;
        onChangeRef.current({ ...atual, search: searchInput });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  /** A roda do mouse (vertical) anda a faixa de abas e filtros de lado, quando ela transborda. */
  const rolarDeLado = (e: ReactWheelEvent<HTMLDivElement>) => {
    const faixa = e.currentTarget;
    if (faixa.scrollWidth <= faixa.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    faixa.scrollLeft += e.deltaY;
  };

  const secundarias = tabs.filter((tab) => !ABAS_PRINCIPAIS.includes(tab));
  const abaSecundariaAtiva = secundarias.includes(value.tab);

  return (
    <div className="border-b border-border bg-surface">
      {/* Busca, não-lidos e os seletores de canal/tag são filtros de CONVERSA — a
          aba Comentários troca o corpo inteiro por `ComentariosPainel` (não é
          conversa, não tem busca nem canal), e mostrar esta linha ali prometeria
          um filtro que não filtra nada. */}
      {value.tab !== "comentarios" && (
      <div className="px-3 pt-2 pb-0.5">
        <div className="relative min-w-0">
          <MagnifyingGlass
            size={15}
            weight="regular"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle"
            aria-hidden
          />
          {/* "última msg.", e não "mensagem": a busca alcança apenas
              `conversations.last_message_preview` — a ÚLTIMA mensagem, truncada em 200
              caracteres já na ingestão (`grep -rn 'slice(0, 200)' lib/channels/` mostra onde).
              Medido numa conversa real de 32 mensagens: buscar o que o cliente pediu na
              3ª devolve ZERO. Alcançar o histórico é projeto próprio (índice trigram +
              retenção + LGPD); até lá, a tela não promete o que o backend não faz.
              Curto de propósito: a frase longa de antes era cortada em "Buscar por nom"
              na coluna de 272px, e a parte honesta ("última") nunca aparecia. A frase
              inteira fica no `title`. */}
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("Nome, telefone ou última msg.")}
            title={t("Buscar por nome, telefone ou última mensagem…")}
            // 16px no celular (porte do #3190): com menos, o iPhone amplia a
            // página ao focar a busca. A partir do `md`, os 13px de antes.
            className="h-9 rounded-full border-transparent bg-surface-elevated pl-9 text-base shadow-none focus-visible:border-border focus-visible:bg-background md:text-[13px]"
            aria-label={t("Buscar conversas")}
          />
        </div>

      </div>
      )}

      {/* ⚠️ ABAS E FILTROS NUMA LINHA SÓ, QUE ROLA PARA O LADO (16/11/2026).

          Eram três linhas de pílulas antes da primeira conversa (filtros, abas
          e a quebra das abas), e o dono pediu a lista enxuta de um app de
          mensagem. Nenhum filtro saiu: as abas vêm primeiro (são o trabalho),
          depois um fio e os filtros de conversa.

          A quebra de linha existia porque a faixa antiga ESCONDIA o que não
          cabia ("Automático", com 267 conversas, sumia sem rastro). Aqui nada
          some: a faixa declara `overflow-x-auto`, o foco do teclado rola até o
          item, a barra fina aparece onde o sistema mostra barra, e a roda do
          mouse (vertical) anda a faixa de lado (`rolarDeLado`). A ponta direita
          esmaece (máscara) para dizer que há mais; o `pr-6` e o `scroll-pe-6`
          tiram do esmaecido a última pílula e a que recebe foco. O `py-1.5` é
          para o anel de foco das pílulas não ser cortado pelo `overflow`. */}
      <div
        data-faixa-de-filtros=""
        onWheel={rolarDeLado}
        className="flex scroll-pe-6 items-center gap-1.5 overflow-x-auto py-1.5 pr-6 pl-3 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] [scrollbar-width:thin]"
      >
        <Tabs
          value={value.tab}
          onValueChange={(v) => onChange(comAba(value, v as InboxTab))}
          className="shrink-0"
        >
          <TabsList className="h-auto flex-nowrap justify-start gap-1.5 rounded-none bg-transparent p-0">
            {tabs.filter((tab) => ABAS_PRINCIPAIS.includes(tab)).map((tab) => {
              const meta = INBOX_TABS.find((t) => t.value === tab)!;
              const count = countFor[tab];
              return (
                <TabsTrigger
                  key={tab}
                  value={tab}
                  className={CLASSE_DA_ABA}
                >
                  {t(meta.label)}
                  {depoisDeMontar && typeof count === "number" && count > 0 && <Contagem n={count} />}
                </TabsTrigger>
              );
            })}
            {/* As abas de consulta (Automático, Fechadas, Arquivadas, Comentários)
                moram em "Mais": são lugares que se visita, não a fila de trabalho.
                Com as sete numa faixa só, ela quebrava em duas linhas na coluna da
                lista (print de 07/10/2026). Quando a aba ativa é uma delas, o
                gatilho mostra o NOME dela — senão a pessoa perderia onde está. */}
            {secundarias.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      CLASSE_DA_ABA,
                      "inline-flex items-center",
                      abaSecundariaAtiva && "bg-accent-soft font-semibold text-accent-hover",
                    )}
                    // Mostrando o nome da aba ativa, o nome visível é o certo (item 215).
                    aria-label={abaSecundariaAtiva ? undefined : t("Mais abas")}
                  >
                    {abaSecundariaAtiva
                      ? t(INBOX_TABS.find((x) => x.value === value.tab)!.label)
                      : t("Mais")}
                    {depoisDeMontar && abaSecundariaAtiva && typeof countFor[value.tab] === "number" && countFor[value.tab]! > 0 && (
                      <Contagem n={countFor[value.tab]!} />
                    )}
                    <CaretDown size={11} aria-hidden />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {secundarias.map((tab) => {
                    const meta = INBOX_TABS.find((x) => x.value === tab)!;
                    const count = countFor[tab];
                    return (
                      <DropdownMenuItem
                        key={tab}
                        onSelect={() => onChange(comAba(value, tab))}
                        className="justify-between gap-6 text-xs"
                      >
                        {t(meta.label)}
                        {typeof count === "number" && count > 0 && (
                          <span className="tabular-nums text-text-subtle">{count}</span>
                        )}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </TabsList>
        </Tabs>
        {value.tab !== "comentarios" && (
          <>
            <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
            <button
              type="button"
              aria-pressed={value.onlyUnread}
              onClick={() => onChange({ ...value, onlyUnread: !value.onlyUnread })}
              className={cn(
                "h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors",
                "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                value.onlyUnread
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-transparent text-text-muted hover:bg-surface-elevated",
              )}
            >
              {t("Não lidos")}
            </button>
              {showChannelSwitch && (
                <Select
                  value={value.canal ? `canal:${value.canal}` : value.channel_session_id ?? "all"}
                  onValueChange={(v) => {
                    if (v === "all") {
                      onChange({ ...value, channel_session_id: undefined, canal: undefined });
                    } else if (v.startsWith("canal:")) {
                      onChange({
                        ...value,
                        channel_session_id: undefined,
                        canal: v.slice(6) as "instagram" | "whatsapp",
                      });
                    } else {
                      onChange({ ...value, channel_session_id: v, canal: undefined });
                    }
                  }}
                >
                  <SelectTrigger
                    className={cn(
                      "h-8 w-auto max-w-44 shrink-0 gap-1 rounded-full border-transparent bg-surface-elevated px-3 text-xs shadow-none",
                      (value.channel_session_id != null || value.canal != null) &&
                        "border-accent bg-accent-soft text-accent",
                    )}
                    aria-label={t("Filtrar por número de WhatsApp")}
                  >
                    <SelectValue placeholder={t("Todos os números")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("Todos os números")}</SelectItem>
                    <SelectItem value="canal:instagram">{t("Só Instagram")}</SelectItem>
                    <SelectItem value="canal:whatsapp">{t("Só WhatsApp")}</SelectItem>
                    {filtroForaDaLista && value.channel_session_id != null && (
                      <SelectItem value={value.channel_session_id}>{t("Número removido")}</SelectItem>
                    )}
                    {channels?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {channelLabel(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {mostrarSeletorDeTag && (
                <DropdownMenu
                  onOpenChange={(aberto) => {
                    if (!aberto) setBuscaDeEtiqueta("");
                  }}
                >
                  {/*
                    ⚠️ POR QUE ISTO DEIXOU DE SER UM `Select` (#1274).
                    O `Select` do Radix é de escolha ÚNICA e — o que mata a
                    multi-seleção — FECHA o menu a cada item escolhido. Para uma
                    etiqueta só isso era certo; para duas, o operador teria de
                    reabrir o menu entre a primeira e a segunda. O
                    `DropdownMenuCheckboxItem` marca e NÃO fecha, que é a
                    diferença entre um filtro de duas etiquetas e um formulário.

                    O gatilho continua com `aria-label="Filtrar por tag"` e a MESMA
                    aparência de cápsula, porque quem procura este controle no
                    Inbox (e o teste `inbox-filtro-de-tag-nao-desmonta`, que
                    vigia a desmontagem) não pode ver o filtro mudar de figura.
                  */}
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        "h-8 max-w-44 shrink-0 truncate rounded-full border border-transparent bg-surface-elevated px-3 text-left text-xs shadow-none",
                        "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                        etiquetas.length > 0 && "border-accent bg-accent-soft text-accent",
                      )}
                      aria-label={t("Filtrar por tag")}
                    >
                      {etiquetas[0] ? (
                        <PontoDaEtiqueta tag={etiquetas[0]} className="mr-1.5" />
                      ) : null}
                      {etiquetas.length === 0
                        ? t("Todas as etiquetas")
                        : etiquetas.length === 1
                          ? etiquetas[0]
                          : `${etiquetas[0]} +${etiquetas.length - 1}`}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    <DropdownMenuLabel>{t("Todas as etiquetas")}</DropdownMenuLabel>
                    {/* Acima dos itens: "Todas as etiquetas" (que limpa o filtro) e o
                        E/OU continuam alcançáveis com a lista toda filtrada. */}
                    <div className="px-2 pb-1">
                      <Input
                        value={buscaDeEtiqueta}
                        onChange={(e) => setBuscaDeEtiqueta(e.target.value)}
                        onKeyDown={(e) => {
                          // O menu lê qualquer tecla imprimível e salta o foco para
                          // o item que começa com ela, roubando a segunda letra.
                          // Só as de caractere param aqui: Escape ainda fecha.
                          if (e.key.length === 1) e.stopPropagation();
                        }}
                        placeholder={t("Buscar etiqueta")}
                        aria-label={t("Buscar etiqueta")}
                        className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs shadow-none focus-visible:border-border"
                      />
                    </div>
                    <DropdownMenuItem
                      onClick={() => onChange({ ...value, tag: undefined, tagMode: undefined })}
                    >
                      {t("Todas as etiquetas")}
                    </DropdownMenuItem>
                    {/*
                      O E/OU só aparece havendo DUAS etiquetas. Com uma só o parâmetro
                      não muda o resultado, e um botão que não muda nada é um
                      controle morto.
                    */}
                    {etiquetas.length > 1 && (
                      <>
                        <DropdownMenuSeparator />
                        {/* Rádio, e não item comum: marca o modo ATIVO (e só ele) e
                            expõe `aria-checked` a quem usa leitor de tela. */}
                        <DropdownMenuRadioGroup
                          value={value.tagMode === "ou" ? "ou" : "e"}
                          onValueChange={(modo) =>
                            onChange({ ...value, tagMode: modo === "ou" ? "ou" : undefined })
                          }
                        >
                          <DropdownMenuRadioItem value="e">{t("Todas (E)")}</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="ou">
                            {t("Qualquer uma (OU)")}
                          </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    {/* As órfãs entram na lista: sem elas o gatilho mostraria o
                        resumo de um filtro cujas opções não estão mais lá, e o
                        operador não teria como tirá-las. */}
                    {opcoesVisiveis.map((tag) => (
                      <DropdownMenuCheckboxItem
                        key={tag}
                        checked={etiquetas.includes(tag)}
                        onCheckedChange={() => alternaEtiqueta(tag)}
                        onSelect={(e) => e.preventDefault()}
                      >
                        <span className="inline-flex items-center gap-2">
                          <PontoDaEtiqueta tag={tag} />
                          {tag}
                        </span>
                      </DropdownMenuCheckboxItem>
                    ))}
                    {/* Dizer que nada casou é diferente de um menu em branco. */}
                    {termoDaEtiqueta !== "" && opcoesVisiveis.length === 0 && (
                      <p className="px-2 py-1.5 text-xs text-text-subtle">
                        {t("Nenhuma etiqueta com esse texto")}
                      </p>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {mostrarSeletorDeAtendente && (
                <SeletorDeAtendente
                  value={value.assigned_to}
                  onChange={(atendente) => onChange({ ...value, assigned_to: atendente })}
                />
              )}
          </>
        )}
      </div>
    </div>
  );
}
