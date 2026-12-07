"use client";
import { hashKey, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { useInvalidacaoAgrupada } from "@/hooks/realtime/useInvalidacaoAgrupada";
import { useRealtimeChannel } from "@/hooks/realtime/useRealtimeChannel";
import { useRefetchDeSeguranca } from "@/hooks/realtime/useRefetchDeSeguranca";
import { aplicarAtualizacaoNaLista } from "@/lib/inbox/atualizacao-da-lista";
import { apiClient } from "@/lib/api/client";
import { avisarFalhaDeLeitura, conexaoVoltou } from "@/hooks/inbox/avisoSemConexao";
import {
  type ModoDeEtiqueta,
  marcadoresEscolhidos,
} from "@/lib/inbox/marcador-da-conversa";
import type { Conversation } from "@/lib/types/messaging";
import { ehAFila, type ComandoDoBanco } from "@/lib/inbox/comando-da-conversa";
import type { IdentidadeDeCanal } from "@/lib/contacts/rotulo-do-contato";

export interface ContactSummary {
  id: string;
  display_name: string | null;
  name: string | null;
  phone_number: string | null;
  tags: string[];
  is_blocked: boolean;
  is_anonymized: boolean;
  /** Caminho da foto no bucket privado. A tela nunca usa este valor como src —
   *  só para saber SE existe foto; a imagem vem de /api/v1/contacts/{id}/avatar,
   *  que assina a URL. Opcional: conversas em cache de antes do campo existir. */
  avatar_storage_path?: string | null;
  /**
   * A trava irrevogável pelo agente: ligada, NENHUM envio automático sai (o
   * guard de before-send lê esta coluna). É o sinal mais honesto de "a pessoa
   * está no comando desta conversa" — e o que decide se o botão de devolver o
   * atendimento aparece. Opcional: conversas em cache de antes do campo existir.
   */
  force_human?: boolean | null;
  /** Identidades por canal (o @ do Instagram): rótulo de quem não tem telefone. */
  contact_channel_identities?: IdentidadeDeCanal[] | null;
}

/**
 * O número POR ONDE a conversa entrou.
 *
 * Não é o número do cliente — é o da empresa. Com um canal só a distinção não
 * existe; com dois, saber por qual linha a pessoa escreveu é o que decide o tom
 * da resposta e qual número ela vai ver respondendo.
 */
export interface ChannelSummary {
  phone_number: string | null;
  display_name: string | null;
  /**
   * Quem impõe a regra deste número. A tela NÃO interpreta este valor — ela o
   * entrega a `estadoDaJanela` (lib/channels), que decide se há relógio a
   * mostrar. Ler o campo não é nomear o provider; o `if (provider === ...)` é
   * que a doutrina proíbe, e ele mora atrás do seam.
   */
  provider: string | null;
}

export type ConversationWithContact = Conversation & {
  contacts?: ContactSummary | null;
  channel_sessions?: ChannelSummary | null;
  /**
   * O nome de quem atende, resolvido no servidor.
   *
   * Opcional e nulável, e as duas coisas significam algo diferente: ausente é
   * resposta em cache de antes deste campo existir; `null` é um estado DECLARADO
   * — self-host sem service role, ou lookup que falhou (ver
   * `lib/users/nome-do-atendente.ts`). Nenhum dos dois quer dizer "sem
   * responsável": o dono é o `assigned_to_user_id`, o nome é a cortesia.
   */
  assigned_to_user_name?: string | null;
  /**
   * A etapa do funil do negócio ABERTO mais recente do contato, resolvida no
   * servidor para a lista mostrar quem está perto de fechar. Ausente/nulo = sem
   * negócio aberto (ou resposta em cache de antes do campo existir).
   */
  etapa_atual?: string | null;
};

/** O vocabulário de LEITURA (7), que inclui os dois estados que só o motor escreve. */
export type StatusDeConversa =
  | "open"
  | "pending"
  | "resolved"
  | "claimed"
  | "ai_handling"
  | "closed"
  | "archived";

export interface ConversationsFilters {
  /** Um status ou vários — a aba Fila precisa de dois (open + pending). */
  status?: StatusDeConversa | readonly StatusDeConversa[];
  /** Esconde fechadas/arquivadas — ver `exclude_finished` no schema da rota. */
  exclude_finished?: boolean;
  assigned_to?: "me" | "unassigned" | string;
  /**
   * QUEM MANDA na conversa — o filtro que as abas Fila e Automático passaram a
   * usar (migration 0203). Pergunta diferente de `status`: aquele é ciclo de
   * vida, este é quem responde a próxima mensagem do cliente.
   */
  comando?: readonly ComandoDoBanco[];
  search?: string;
  /**
   * Só as que têm mensagem não lida para o dono. Vai ao BANCO — migration nenhuma,
   * a coluna `unread_count_for_assignee` já existe.
   */
  unread?: boolean;
  channel_session_id?: string;
  /** "Só Instagram" / "Só WhatsApp" — mutuamente exclusivo com channel_session_id. */
  canal?: "instagram" | "whatsapp";
  /**
   * A etiqueta, ou VÁRIAS (#1274).
   *
   * `string` continua aceito porque é o que o resto da tela (e qualquer chamada
   * antiga) produz. A lista sai na URL por `append`, nunca por `set` — com
   * `set`, a segunda etiqueta substituiria a primeira e a tela mostraria duas
   * escolhas filtrando por uma.
   */
  tag?: string | readonly string[];
  /** E ou OU entre as etiquetas escolhidas (#1274). `e` é o padrão. */
  tagMode?: ModoDeEtiqueta;
  /** A aba "Ocultos" (migration 0372): só as conversas de contato oculto do Inbox. */
  ocultos?: boolean;
}

/** A janela que agrupa as entregas do canal numa contagem só das abas. */
export const JANELA_DAS_CONTAGENS_MS = 10_000;

interface ListResponse {
  data: ConversationWithContact[];
  meta?: { cursor?: string | null; has_more?: boolean };
}

/**
 * A TROCA DE CHAVE QUE É A MESMA LISTA: os dois lados são a Fila e só o
 * `comando` mudou — é o `automatico-ativo` respondendo (`comandosDaFila`), não
 * uma escolha de quem usa a tela. Qualquer outra troca (aba, busca, etiqueta,
 * canal) é OUTRA lista, e mostrar a anterior enquanto a nova carrega poria na
 * tela linhas que não são da aba.
 *
 * Portado do projeto original (DeskcommCRM, PR #2414 de @webtecnica).
 */
export function soMudouOAutomaticoDaFila(
  anterior: ConversationsFilters,
  atual: ConversationsFilters,
): boolean {
  const { comando: _comandoAnterior, ...restoAnterior } = anterior;
  const { comando: _comandoAtual, ...restoAtual } = atual;
  return ehAFila(anterior) && ehAFila(atual) && hashKey([restoAnterior]) === hashKey([restoAtual]);
}

export function useConversationsRealtime(
  filters: ConversationsFilters,
  orgId: string | null,
) {
  const queryKey = useMemo(() => ["conversations", filters] as const, [filters]);

  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const qs = new URLSearchParams();
      // Lista vira `open,pending`; valor único continua saindo como antes.
      if (filters.status) {
        const lista: readonly StatusDeConversa[] =
          typeof filters.status === "string" ? [filters.status] : filters.status;
        qs.set("status", lista.join(","));
      }
      // O `qs.set` é metade do trabalho, e é a metade que o typecheck NÃO pega:
      // com o campo no tipo e sem esta linha, a aba Fila pediria filtro nenhum e
      // mostraria a lista inteira — parecendo funcionar.
      if (filters.comando && filters.comando.length > 0) {
        qs.set("comando", filters.comando.join(","));
      }
      if (filters.exclude_finished) qs.set("exclude_finished", "true");
      if (filters.ocultos) qs.set("ocultos", "true");
      if (filters.assigned_to) qs.set("assigned_to", filters.assigned_to);
      if (filters.search) qs.set("search", filters.search);
      if (filters.unread) qs.set("unread", "true");
      if (filters.channel_session_id) qs.set("channel_session_id", filters.channel_session_id);
      if (filters.canal) qs.set("canal", filters.canal);
      // `append`, e não `set` (#1274): o filtro aceita várias etiquetas e cada
      // uma viaja como um `tag` repetido — que é o que a rota lê com `getAll`.
      for (const marcador of marcadoresEscolhidos(
        typeof filters.tag === "string" ? [filters.tag] : (filters.tag ?? []),
      ))
        qs.append("tag", marcador);
      // O `modo` só sai quando é `ou`: `e` é o padrão e não precisa viajar, e um
      // `&modo=e` colado num link de hoje mudaria a URL sem mudar o sentido.
      if (filters.tagMode === "ou") qs.set("modo", "ou");
      if (pageParam) qs.set("cursor", pageParam);
      qs.set("limit", "50");
      try {
        const resposta = await apiClient.get<ListResponse>(`/api/v1/conversations?${qs.toString()}`);
        conexaoVoltou();
        return resposta;
      } catch (err) {
        avisarFalhaDeLeitura(err);
        throw err;
      }
    },
    getNextPageParam: (last) =>
      last.meta?.has_more && last.meta.cursor ? last.meta.cursor : undefined,
    // Mesma razão do hilo de mensagens: o inbox é a tela em que a informação
    // chega de fora enquanto ninguém olha, e voltar para a aba é quando a
    // defasagem aparece. Segunda rede — a primeira é o Realtime.
    refetchOnWindowFocus: true,
    // A LISTA NÃO VOLTA AO SKELETON NUM REFETCH. Quando `/ai/automatico-ativo`
    // responde "não há automático", `comandosDaFila` troca a chave e o
    // react-query abre uma query NOVA, sem dado: a primeira resposta era
    // descartada e a tela piscava no skeleton. A lista anterior fica na tela
    // SÓ nessa troca; nas outras o skeleton volta, porque ali ele diz algo.
    placeholderData: (anterior, queryAnterior) =>
      queryAnterior && soMudouOAutomaticoDaFila(queryAnterior.queryKey[1], filters)
        ? anterior
        : undefined,
  });

  /**
   * O EVENTO DE UMA CONVERSA NÃO DECLARA A LISTA INTEIRA VELHA (#2366).
   *
   * `aplicarAtualizacaoNaLista` resolve o `UPDATE` de uma conversa que está na
   * tela mesclando a linha no lugar, sem rede e sem estado de carregamento. Vai
   * para a recarga agrupada, como antes, tudo o que o evento não responde:
   * INSERT/DELETE, conversa fora da lista, a entrega sintética do canal que
   * voltou (`{ tipo: "reassinado" }`), busca da lista em voo, busca/etiqueta/
   * Ocultos, mudança de ordem, de contato, de canal ou de silêncio, linha de
   * contato com a equipe ou descadastrado, e a pausa curta perto do fim na Fila.
   *
   * O `try` é a rede da mescla: `useRealtimeChannel` chama `onChange` sem
   * proteção, e um erro aqui perderia o evento inteiro. Com ele o evento cai na
   * recarga e o erro vai para `reportError` (console e o Sentry do navegador,
   * que escuta os erros globais).
   *
   * Portado do projeto original (DeskcommCRM, PR #3806 de @webtecnica), adaptado.
   */
  const qc = useQueryClient();
  const invalidar = useInvalidacaoAgrupada(600);
  /**
   * AS CONTAGENS DAS ABAS SEGUEM O EVENTO, NÃO O RELÓGIO.
   *
   * O badge das abas era o único número desta tela refeito por tempo: um
   * `refetchInterval` de 30 s, com o operador parado, e nada no caminho do
   * Realtime o tocava, então a mensagem nova esperava o próximo tique. Agora
   * TODA entrega do canal agenda a contagem, inclusive a que só mescla a linha
   * (mensagem lida, dono, fila mudam o número sem pedir recarga da lista).
   *
   * Janela própria de 10 s, maior que a da lista: a lista mostra a mensagem que
   * acabou de chegar, o badge é contexto. Com 600 ms, um Inbox movimentado
   * pagaria mais contagens que o polling que isto substitui. O relógio virou
   * rede de segurança de 5 min (`useConversationCounts`), o que só é seguro
   * porque o único consumidor das contagens, `InboxFilters`, mora no mesmo
   * `InboxLayout` que monta este canal.
   *
   * Portado do projeto original (DeskcommCRM, PR #5403 de webtecnica), reduzido:
   * o fork não tem o badge da fila no shell, então não precisa do registro de
   * montagem do canal que o original usa para manter 30 s fora do Inbox.
   */
  const invalidarContagens = useInvalidacaoAgrupada(JANELA_DAS_CONTAGENS_MS, JANELA_DAS_CONTAGENS_MS);
  const onChange = useCallback(
    (payload: unknown) => {
      invalidarContagens(["conversation-counts"]);
      try {
        if (aplicarAtualizacaoNaLista(qc, queryKey, filters, payload)) return;
      } catch (erro) {
        globalThis.reportError?.(erro);
      }
      invalidar(["conversations"]);
    },
    [qc, queryKey, filters, invalidar, invalidarContagens],
  );

  // G4-01 (visibility_mode): a subscription postgres_changes HERDA a RLS de
  // SELECT de `conversations` — o Supabase Realtime avalia as policies do usuário
  // autenticado antes de entregar cada change (docs: "Realtime respects RLS
  // policies"; requer a tabela na publication `supabase_realtime` + REPLICA
  // IDENTITY, já configurados na migration 0025). Como a policy `conversations_select`
  // (migration 0035) agora aplica fn_can_view_conversation(role + visibility_mode +
  // assigned_to), um agent NÃO recebe changes de conversa fora do seu escopo, mesmo
  // com o filtro amplo `organization_id=eq.<org>` abaixo. Prova do filtro em
  // tests/invariants/gov-5-visibility-scope.test.ts (SELECT sob role agent = 0 rows
  // para conversa de outro atendente — o mesmo SELECT que o Realtime executa).
  const { status: realtimeStatus, ultimaEntrega } = useRealtimeChannel({
    name: orgId ? `inbox-${orgId}` : "inbox-disabled",
    postgresChanges: orgId
      ? {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `organization_id=eq.${orgId}`,
        }
      : undefined,
    onChange,
    enabled: !!orgId,
  });

  /**
   * A REDE DE SEGURANÇA — o inbox era a única tela viva que não tinha.
   *
   * O board e a linha do tempo do lead já a usavam; a lista de conversas só
   * tinha `refetchOnWindowFocus`, que exige a pessoa TROCAR DE ABA para
   * ressincronizar. Só que o inbox é a tela em que se fica parado olhando: com
   * o canal morto e a aba em foco, ela ficava congelada indefinidamente num
   * passado que parece presente — e o único conserto era o F5, que foi
   * exatamente o sintoma relatado.
   *
   * A assinatura é a contagem de conversas mais o maior `last_message_at`: é
   * sensível a tudo que o canal deveria ter trazido (conversa nova, mensagem
   * nova numa existente) e barata de calcular. `updated_at` não serviria
   * sozinho — o que muda a ordem da lista é a última mensagem.
   */
  const seguranca = useRefetchDeSeguranca<{ pages: ListResponse[] }>({
    queryKey,
    assinatura: (d) => {
      const conversas = d?.pages.flatMap((p) => p.data) ?? [];
      let maior = "";
      for (const c of conversas) {
        const t = c.last_message_at ?? "";
        if (t > maior) maior = t;
      }
      return `${conversas.length}:${maior}`;
    },
    ultimaEntrega,
    enabled: !!orgId,
  });

  // Canal morto em silêncio: quem descobre é a rede de segurança da lista, e a
  // contagem se cura no MESMO tique, sem esperar os 5 min do relógio dela.
  const divergencias = seguranca.divergencias;
  useEffect(() => {
    if (divergencias > 0) void qc.invalidateQueries({ queryKey: ["conversation-counts"] });
  }, [divergencias, qc]);

  return { ...query, realtimeStatus, seguranca };
}
