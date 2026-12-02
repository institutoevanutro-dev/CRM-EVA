"use client";

import { memo, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";
import { format } from "date-fns";
import { useT } from "@/hooks/i18n/useT";
import { ArrowBendUpLeft, ArrowBendUpRight, CalendarX, Check, Checks, Clock, DotsThree, PencilSimple, Robot, Trash, WarningOctagon } from "@/lib/ui/icons";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApiError } from "@/lib/api/types";
import { reenvioDaMensagem } from "@/lib/messaging/reenvio";
import { motivoDaFalhaDaMensagem } from "@/lib/inbox/motivo-da-falha";
import { hrefDoCompromisso, puloDaAgendaDaMensagem } from "@/lib/inbox/pulo-da-agenda";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { Message } from "@/lib/types/messaging";
import { CitationButton } from "@/components/ai/CitationButton";
import { MediaRenderer } from "@/components/inbox/media/MediaRenderer";
import { ExameNoProntuario } from "@/components/inbox/ExameNoProntuario";
import { MediaUnavailable } from "@/components/inbox/media/MediaUnavailable";
import { ContactCard } from "@/components/inbox/media/ContactCard";
import { TextoComLinks } from "@/components/inbox/TextoComLinks";
import { resolveSharedContact } from "@/lib/messaging/contact-card";
import {
  AVISO_DE_CONTEUDO_A_CAMINHO,
  AVISO_DE_CONTEUDO_INDISPONIVEL,
  aguardaConteudo,
  ehConteudoIndisponivel,
  rotuloDoMarcador,
} from "@/lib/messaging/marcador-de-tipo";
import {
  extractCitations,
  isAiGeneratedMessage,
} from "@/lib/ai/citations/types";

interface Props {
  message: Message;
  /** A bolha casa com a busca dentro da conversa. */
  searchMatch?: boolean;
  debugCitations?: boolean;
  /** Escolher esta mensagem para responder "em cima" dela. */
  onResponder?: (m: Message) => void;
  /**
   * Escolher esta mensagem para ENCAMINHAR a outra conversa (DeskcommCRM
   * #2835). O gesto abre a escolha de destino; quem executa é o hook da tela.
   */
  onEncaminhar?: (m: Message) => void;
  /** A mensagem citada por ESTA, quando houver — desenha o fio. */
  citada?: Message | null;
  /**
   * O fio acabou de ser alcançado: o balão pisca por um instante. Quem liga e
   * desliga é o `ChatThread` (dono do scroller). Porte do DeskcommCRM #4583.
   */
  destacada?: boolean;
  /**
   * Tocar no trecho citado leva à mensagem original. A rolagem (e o carregamento
   * do histórico até ela) é do `ChatThread`. Sem este callback o fio continua
   * desenhado, só não é clicável — é a leitura do super-admin.
   */
  onIrParaCitada?: (id: string) => void;
  /**
   * QUEM está lendo a conversa. É o que separa "Você" de "Atendente": a coluna
   * `sent_via='user'` só diz *"um humano digitou no CRM"*, nunca QUAL humano.
   *
   * Sem este id, uma organização com dois atendentes mostrava "Você" nas
   * mensagens do colega — cada um lia o atendimento do outro como se fosse o
   * seu. Por isso a ausência do id NÃO cai em "Você": quem não sabe quem está
   * lendo (a leitura do super-admin em `AdminThread`, por exemplo) rotula
   * "Atendente", que é verdadeiro para todo mundo.
   */
  viewerUserId?: string | null;
  /** Nome de quem da equipe enviou, quando a lista da equipe o conhece. */
  nomeDoAutor?: string | null;
  /**
   * Enviar de novo uma mensagem que falhou ou ficou parada. Só quem tem a
   * conversa na mão passa (o `ChatThread`); a leitura do super-admin não
   * passa, e a bolha não desenha o botão. Quem decide SE a mensagem pode ser
   * reenviada é `reenvioDaMensagem`, a mesma regra da rota. Recebe a mensagem
   * para o `ChatThread` passar UMA função estável e o `memo` seguir valendo.
   */
  onReenviar?: (m: Message, confirmado: boolean) => Promise<void>;
  /** Gerente para cima reenvia mensagem de colega — a mesma régua da rota. */
  podeReenviarDeOutros?: boolean;
  /**
   * Exames do WhatsApp → Prontuário. Desligado por padrão: sem
   * `onEnviarAoProntuario` não há botão nem dica (a leitura do super-admin não
   * passa); o selo aparece para qualquer papel. Valores estáveis para o `memo`.
   */
  onEnviarAoProntuario?: (m: Message) => void;
  enviandoAoProntuario?: boolean;
  quemEnviouAoProntuario?: string | null;
  erroAoProntuario?: string | null;
  /**
   * Posição no turno (I8, `lib/inbox/turnos.ts`): o rótulo de quem falou e a
   * PONTA do balão só na PRIMEIRA bolha da sequência, como num app de mensagem.
   * Sem quem calcule (a leitura do super-admin), cada bolha é um turno.
   */
  inicioDoTurno?: boolean;
  /**
   * Editar e apagar para todos a mensagem que ESTE atendente enviou pelo CRM
   * (DeskcommCRM #1626). Só o `ChatThread` passa, e só quando o canal sabe
   * fazer e a mensagem é de quem lê; a rota confere tudo de novo.
   */
  onEditar?: (m: Message, text: string) => Promise<void>;
  onApagar?: (m: Message) => Promise<void>;
}

/** A janela do WhatsApp para editar: 15 minutos depois do envio (a rota usa a mesma). */
const JANELA_DE_EDICAO_MS = 15 * 60 * 1000;

/**
 * O botão de "Encaminhar" ao lado da bolha, com o mesmo desenho do "Responder":
 * visível por padrão e escondido só onde EXISTE hover (ver o comentário do
 * "Responder" abaixo).
 */
const GESTO_AO_LADO_DA_BOLHA = cn(
  "rounded-md p-1 text-muted-foreground transition-opacity hover:bg-muted",
  "opacity-100 [@media(hover:hover)]:opacity-0",
  "[@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100",
);

function AckIndicator({ status, paradaSemConexao, saiSozinha, corDaLida, t }: {
  status: string; paradaSemConexao: boolean; saiSozinha: boolean; corDaLida: string; t: (texto: string) => string;
}) {
  // Só a linha que o envio PAROU por falta de conexão (`queued_reason`). Todo
  // envio nasce `queued` por um instante; mostrar o relógio nele diria
  // "aguardando" a cada mensagem que sai normalmente.
  if (paradaSemConexao) {
    // "Aguardando" só promete o que acontece: o watchdog reenvia sozinho só a
    // linha da IA quando o número volta; a de pessoa fica com o botão.
    return saiSozinha ? (
      <span className="inline-flex items-center gap-0.5 font-semibold">
        <Clock size={10} weight="bold" aria-hidden /> {t("Aguardando conexão")}
      </span>
    ) : (
      <span className="inline-flex items-center gap-0.5 font-semibold">
        <WarningOctagon size={10} weight="bold" aria-hidden /> {t("Não enviada: sem conexão")}
      </span>
    );
  }
  if (status === "read") {
    return <Checks size={12} weight="bold" className={corDaLida} aria-label={t("Lida")} />;
  }
  if (status === "delivered") {
    return <Checks size={12} weight="bold" className="text-current/70" aria-label={t("Entregue")} />;
  }
  if (status === "sent") {
    return <Check size={12} weight="bold" className="text-current/70" aria-label={t("Enviada")} />;
  }
  return null;
}

/**
 * O trecho da citação: BOTÃO quando o fio sabe rolar até a original, TEXTO
 * quando não sabe (a leitura do super-admin não tem fio rolável). Onde não há
 * para onde ir, não há botão. Porte do DeskcommCRM #4583.
 */
function CitacaoDaBolha({
  aoTocar,
  rotulo,
  className,
  children,
}: {
  aoTocar?: () => void;
  rotulo: string;
  className?: string;
  children: ReactNode;
}) {
  // O aria-label dá o nome da AÇÃO; o trecho citado volta como descrição.
  const idDoTrecho = useId();
  if (!aoTocar) return <div className={className}>{children}</div>;
  return (
    <button type="button" onClick={aoTocar} aria-label={rotulo} aria-describedby={idDoTrecho} className={className}>
      <span id={idDoTrecho} className="contents">
        {children}
      </span>
    </button>
  );
}

/**
 * Memorizado: o inbox redesenha a cada 30s (relógio da janela de 24h) e a cada
 * releitura da conversa. Sem `memo`, toda bolha da conversa se redesenhava junto.
 * As props chegam estáveis — o react-query preserva a identidade das mensagens
 * que não mudaram — e a bolha tem o próprio relógio para o que depende de hora.
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  searchMatch = false,
  debugCitations,
  onResponder,
  onEncaminhar,
  citada,
  destacada = false,
  onIrParaCitada,
  viewerUserId,
  nomeDoAutor,
  onReenviar,
  podeReenviarDeOutros = false,
  onEnviarAoProntuario,
  enviandoAoProntuario = false,
  quemEnviouAoProntuario = null,
  erroAoProntuario = null,
  inicioDoTurno = true,
  onEditar,
  onApagar,
}: Props) {
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState(false);
  const [textoEditado, setTextoEditado] = useState("");
  const [confirmandoApagar, setConfirmandoApagar] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  // O Radix devolve o foco ao gatilho ao fechar o menu; quando o item escolhido
  // foi "Editar", o foco vai para o editor.
  const abrindoEdicao = useRef(false);
  const [confirmandoReenvio, setConfirmandoReenvio] = useState(false);
  // Relógio de 60s: tira da tela o "Transcrevendo…" vencido sem chamar
  // `Date.now()` no render (DeskcommCRM e5216e26a).
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const localeDaData = useLocaleDeData();
  const t = useT();
  const isOutbound = message.direction === "outbound";
  const time = format(new Date(message.sent_at), "HH:mm", { locale: localeDaData });
  const isFailed = message.status === "failed";
  const hasMedia = Boolean(
    message.media_url || message.media_storage_path || message.media_library_item_id,
  );
  // Item da biblioteca apagado depois do envio: a FK zera e só a variante resta.
  const semMidiaDaBiblioteca =
    !hasMedia &&
    (message.type === "image" || message.type === "video") &&
    Boolean((message.metadata as { media_variant?: unknown } | null)?.media_variant);
  // A retenção marcou `metadata.media_status = 'expired'` (migration 0341) e a
  // poda anulou os DOIS campos — a partir daí `hasMedia` é false e esta mensagem
  // de mídia perde o render. O aviso é o do issue #1534.
  const mediaExpirada = (message.metadata as Record<string, unknown> | null)?.media_status === "expired";
  // O texto do aviso carrega os DIAS que a organização configurou — a 0341
  // guarda `media_retention_days` (já com o piso de 30) junto do marcador,
  // porque a bolha não tem acesso à configuração da organização e "por política"
  // sem o número é uma promessa sem medida. Sem o campo (mensagem marcada por
  // uma versão anterior), o aviso genérico.
  const diasDaRetencao = (() => {
    const meta = message.metadata as Record<string, unknown> | null;
    return typeof meta?.media_retention_days === "number" ? meta.media_retention_days : null;
  })();
  const avisoDeExpiracao =
    diasDaRetencao !== null
      ? t("Mídia apagada pela política de retenção ({n} dias)").replace("{n}", String(diasDaRetencao))
      : t("Mídia apagada pela política de retenção.");
  const isContact = message.type === "contact";
  // O `[tipo]` que a ingestão grava para o tipo que o CRM não sabe mostrar é
  // vocabulário do banco: na bolha sai o rótulo em português. A mensagem cujo
  // conteúdo não chegou ganha o aviso inteiro, que diz o que fazer.
  const marcador = message.type === "system" ? rotuloDoMarcador(message.body) : null;
  // O aviso inteiro é da RECEBIDA: o eco de um envio do celular que não veio
  // fica com o rótulo curto ("peça para a pessoa reenviar" não cabe ali).
  const textoDoMarcador =
    marcador === null
      ? null
      : ehConteudoIndisponivel(message) && !isOutbound
        ? aguardaConteudo(message.metadata)
          ? AVISO_DE_CONTEUDO_A_CAMINHO
          : AVISO_DE_CONTEUDO_INDISPONIVEL
        : marcador;
  // O número oficial deixa `status` em sent | failed de propósito e grava a
  // entrega e a leitura em `delivered_at` / `read_at` (`status-update.ts` do
  // canal): lido só pelo status, todo envio dele mostrava 1 tique, mesmo lido.
  const statusDoTique = message.read_at
    ? "read"
    : message.delivered_at && message.status !== "read"
      ? "delivered"
      : message.status;
  // Figurinha sem caption: sem moldura de bolha (padrão WhatsApp).
  const isBareSticker = hasMedia && message.type === "sticker" && !message.body;
  // Apagada pelo autor ("apagar para todos"). A linha continua no histórico —
  // sumir com ela deixaria a resposta seguinte respondendo ao nada —, mas o
  // texto não aparece: mostrá-lo seria expor justamente o que o cliente pediu
  // para tirar do ar.
  const apagada = Boolean(message.revoked_at);
  const editada = Boolean(message.edited_at) && !apagada;
  const reenvio = onReenviar
    ? reenvioDaMensagem(message, { userId: viewerUserId, podeReenviarDeOutros, agora })
    : "nenhum";
  // PULO DA AGENDA (#3848, portado do original): o fluxo escolheu não enviar
  // porque o contato tem compromisso marcado. A linha carrega `failed` + o
  // código do pulo; aqui os dois desfechos se separam: falha de verdade segue
  // com "Falhou" e botão; pulo ganha selo próprio e NÃO oferece reenvio (a
  // regra é `reenvioDaMensagem`, a mesma da rota).
  const pulo = puloDaAgendaDaMensagem(message);
  // O pulo da agenda não é falha: o vermelho diria o contrário.
  const falhou = isFailed && !pulo;
  // "Lida" com cor própria por aparência (I1). O balão do automático e o
  // apagado não usam a cor da equipe: são claros, e o tom de info lê neles.
  const corDaLida = message.sent_via === "ai" || apagada
    ? "text-info"
    : "text-[var(--bolha-enviada-lida,currentColor)]";
  const puloHref = pulo ? hrefDoCompromisso(pulo) : null;
  const fraseDoPulo =
    pulo?.motivo === "em_atendimento"
      ? t("O contato está na agenda agora; o fluxo está configurado para não enviar quando isso acontece.")
      : pulo?.motivo === "presenca_pendente"
        ? t("O compromisso do contato já terminou e a presença ainda não foi confirmada; o fluxo está configurado para não enviar quando isso acontece.")
        : t("O contato tem compromisso marcado na agenda; o fluxo está configurado para não enviar quando isso acontece.");
  const paradaSemConexao = message.status === "queued" && Boolean(message.metadata?.queued_reason)
    && !message.metadata?._optimistic;
  // O MOTIVO à vista, e não só no Tooltip: o dedo não abre Tooltip. O texto
  // cru do canal fica fora daqui — ele pode trazer endereço interno do serviço.
  const motivoDaFalha = motivoDaFalhaDaMensagem(message, t);
  // Encaminhar vale para qualquer mensagem com conteúdo — recebida ou enviada.
  // Não se encaminha o que foi apagado (o conteúdo saiu do ar de propósito), o
  // cartão de contato (o servidor recusa, ver `motivoParaNaoEncaminhar`) nem a
  // bolha otimista, que ainda não tem linha no banco para ser lida.
  // O marcador `[tipo]` também não: encaminhá-lo mandaria `[unsupported]` a outra pessoa.
  const podeEncaminhar = Boolean(onEncaminhar) && !apagada && !isContact && marcador === null
    && !message.metadata?._optimistic;
  // Editar e apagar: só o que já chegou ao WhatsApp (tem id do canal) e não
  // foi apagado. Editar, só texto e dentro da janela de 15 minutos.
  const alteravel = isOutbound && !apagada && Boolean(message.external_id)
    && ["sent", "delivered", "read"].includes(message.status);
  const podeEditar = alteravel && Boolean(onEditar) && message.type === "text" && Boolean(message.body)
    && agora - new Date(message.sent_at).getTime() <= JANELA_DE_EDICAO_MS;
  const podeApagar = alteravel && Boolean(onApagar);
  const aiGenerated = isAiGeneratedMessage(message.metadata);
  const citations = extractCitations(message.metadata);
  const showCitationButton =
    isOutbound && aiGenerated && (debugCitations ?? false);
  // De quem saiu esta linha. `external_device` é a resposta pelo CELULAR — o
  // operador atendeu pelo WhatsApp do telefone, fora do CRM, e o ingest carimba
  // aqui. Antes isto voltava null para tudo que não fosse IA, e a bolha ficava
  // sem nome: o dono lia a conversa como se tudo tivesse sido digitado no CRM.
  // Os rótulos passam por t() no render (ver dicionario.ts para o espanhol).
  //
  // NÃO HÁ RAMO PARA `'automation'`. O CHECK do banco aceita o valor e o union
  // de `Message` o declara, mas nenhuma linha de app/, lib/ ou workers/ o
  // grava: as ações de automação chamam `sendMessageHandler` com
  // `actor.type === "webhook_source"`, e `_handler.ts` carimba `'ai'` em tudo
  // que não é `"user"`. Um ramo aqui seria controle decorativo — a tela
  // prometendo uma distinção que o motor não faz. Carimbar `'automation'` na
  // origem é decisão de produto com efeito colateral medido (o dedup de eco da
  // ingestão de canal filtra `sent_via in ('ai','user')`, e o valor novo
  // duplicaria a mensagem na conversa), então fica para uma issue própria.
  // Vigiado nas duas direções por tests/unit/rotulo-de-origem-tem-emissor.
  const senderLabel = (() => {
    if (!isOutbound) return null;
    if (message.sent_via === "ai") {
      // Texto escrito pela organização e enviado SEM modelo
      // (`lib/agent-engine/agent/resposta-pronta.ts` carimba a metadata). O
      // atendente precisa saber que não foi a IA nem uma pessoa.
      // "Automático", não "IA" (I7/I11): a mesma palavra do selo da lista e do
      // dono da conversa (OwnerBadge) — uma palavra por coisa.
      return typeof message.metadata?.resposta_pronta_id === "string" ? "Resposta pronta" : "Automático";
    }
    if (message.sent_via === "external_device") return "WhatsApp (fora do CRM)";
    if (message.sent_via === "user" || message.sent_via === "crm") {
      // "Você" exige as DUAS pontas: saber quem lê e saber quem enviou. Falta
      // qualquer uma, o rótulo cai para "Atendente" — que continua dizendo o
      // que `sent_via` de fato garante (um humano, pelo CRM) sem afirmar uma
      // identidade que o dado não sustenta.
      return viewerUserId != null && message.sent_by_user_id === viewerUserId
        ? "Você"
        : "Atendente";
    }
    return null;
  })();
  // #3649 (portado): o nome do agente vem GRAVADO na linha pelo envio, que
  // descarta o que o chamador mandar nessa chave. Só `ai_actor_name`: outro
  // apelido em metadata é entrada de quem chamou a API. Só no rótulo "Automático": a
  // "Resposta pronta" é texto da clínica, não do modelo. O nome sai como
  // cadastrado, sem t() (#1046).
  const gravado = message.metadata?.ai_actor_name;
  const nomeDoAgente = senderLabel === "Automático" && typeof gravado === "string" ? gravado.trim() : "";

  const tentarDeNovo = () => (reenvio === "confirmar" ? setConfirmandoReenvio(true) : void reenviar(false));

  async function salvarEdicao() {
    const novo = textoEditado.trim();
    if (!onEditar || !novo || ocupado) return;
    setOcupado(true);
    try { await onEditar(message, novo); setEditando(false); }
    catch { /* O hook mostra o erro; o texto fica para nova tentativa. */ }
    finally { setOcupado(false); }
  }

  async function apagarParaTodos() {
    if (!onApagar || ocupado) return;
    setOcupado(true);
    try { await onApagar(message); setConfirmandoApagar(false); }
    catch { /* O hook mostra o erro; a confirmação fica aberta. */ }
    finally { setOcupado(false); }
  }

  async function reenviar(confirmado: boolean) {
    if (!onReenviar || ocupado) return;
    setOcupado(true);
    try { await onReenviar(message, confirmado); setConfirmandoReenvio(false); }
    catch (err) {
      // A rota viu "pode ter chegado" onde a bolha viu "nada saiu": pergunta antes.
      // Os outros erros o hook mostra; a bolha continua com o botão.
      if (err instanceof ApiError && err.code === "confirmacao_necessaria") setConfirmandoReenvio(true);
    }
    finally { setOcupado(false); }
  }

  // Quem é a citada mesmo quando ela não está carregada (ficou fora da página):
  // o fio continua desenhado com rótulo genérico e o clique carrega até ela.
  const idDaCitada = citada?.id ?? message.reply_to_message_id ?? null;

  /** A cor da ponta (só na primeira bolha do turno): a do fundo, ou a do contorno nos balões com anel. */
  const pontaDaBolha =
    !inicioDoTurno || isBareSticker
      ? null
      : apagada
        ? "bg-muted/60"
        : falhou
          ? "bg-error"
          : !isOutbound
            ? "bg-[var(--bolha-recebida-fundo,var(--color-surface))]"
            : message.sent_via === "ai"
              ? "bg-accent"
              : "bg-[var(--bolha-enviada-fundo,var(--primary))]";

  return (
    <div
      data-search-match={searchMatch || undefined}
      // A linha da mensagem no DOM: é por ela que o clique na citação acha o alvo.
      // Atributo próprio, não `data-message-id`: esse já é da bolha, e repetir o
      // mesmo nos dois elementos quebra quem localiza a bolha pelo id (e2e).
      data-linha-da-mensagem={message.id}
      data-destacada={destacada || undefined}
      className={cn(
        // 12px entre turnos, 2px dentro da sequência (I8).
        "group flex w-full min-w-0 items-center gap-1 px-4",
        inicioDoTurno ? "pt-3" : "pt-0.5",
        isOutbound ? "justify-end" : "justify-start",
      )}
    >
      {/*
        RESPONDER — aparece ao passar o mouse, como no WhatsApp Web.
        Fica FORA da bolha para não disputar espaço com o texto, e do lado de
        dentro da conversa (à esquerda no que sai, à direita no que entra), que
        é onde a mão já está.

        `opacity` e não `hidden`: esconder de verdade faria o layout pular
        quando o mouse entra. Em telas de toque não há hover — por isso
        `focus-visible` também revela, e o teclado alcança.
      */}
      {(podeEditar || podeApagar) && !editando && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={t("Opções da mensagem")} disabled={ocupado}
              className={cn(GESTO_AO_LADO_DA_BOLHA, "data-[state=open]:opacity-100")}>
              <DotsThree size={14} weight="bold" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            onCloseAutoFocus={(event) => {
              if (!abrindoEdicao.current) return;
              event.preventDefault();
              abrindoEdicao.current = false;
              editorRef.current?.focus({ preventScroll: true });
              editorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
            }}
          >
            {podeEditar && (
              <DropdownMenuItem onSelect={() => {
                abrindoEdicao.current = true;
                setTextoEditado(message.body ?? "");
                setEditando(true);
              }}>
                <PencilSimple size={16} aria-hidden />{t("Editar mensagem")}
              </DropdownMenuItem>
            )}
            {podeApagar && (
              <DropdownMenuItem onSelect={() => setConfirmandoApagar(true)}
                className="text-destructive focus:text-destructive">
                <Trash size={16} aria-hidden />{t("Apagar para todos")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {podeEncaminhar && isOutbound && (
        <button type="button" onClick={() => onEncaminhar?.(message)} aria-label={t("Encaminhar")}
          className={GESTO_AO_LADO_DA_BOLHA}>
          <ArrowBendUpRight size={14} />
        </button>
      )}
      {onResponder && isOutbound && (
        <button
          type="button"
          onClick={() => onResponder(message)}
          aria-label={t("Responder a esta mensagem")}
          className={cn(
            "rounded-md p-1 text-muted-foreground transition-opacity hover:bg-muted",
            // VISÍVEL POR PADRÃO, e escondido só onde EXISTE hover.
            //
            // A primeira versão era `opacity-0` + `group-hover`, copiando o
            // WhatsApp Web. No celular isso deixa o botão invisível para
            // sempre: não há como passar o mouse, e `focus-visible` só chega
            // por teclado. Ou seja, a função sumia exatamente onde o dono
            // deste CRM mais atende.
            //
            // `@media (hover: hover)` pergunta pelo DISPOSITIVO, não pela
            // largura: um tablet largo com toque continua mostrando, e um
            // desktop estreito continua escondendo. Largura não é a pergunta.
            "opacity-100 [@media(hover:hover)]:opacity-0",
            "[@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          <ArrowBendUpLeft size={14} />
        </button>
      )}
      {/* Coluna da bolha: a linha "Não enviada" (I1) fica FORA da bolha, logo abaixo. */}
      <div className={cn("relative flex min-w-0 max-w-[75%] flex-col gap-1", isOutbound ? "items-end" : "items-start")}>
      {/* A PONTA do balão: irmã da bolha, não pseudo-elemento dela — dentro da
          bolha ela entrava no `scrollWidth` e a régua de "nada vaza do balão"
          (e2e `inbox-rotulo-de-origem`) lia a ponta como texto vazando. A cor é
          a do fundo da bolha (ou a do contorno, nos balões com anel). */}
      {pontaDaBolha && (
        <span
          aria-hidden
          data-ponta-da-bolha=""
          className={cn("bolha-ponta", isOutbound ? "bolha-ponta-enviada" : "bolha-ponta-recebida", pontaDaBolha)}
        />
      )}
      <div
        // Identidade, não aparência: specs contam bolhas por este id, não pela classe.
        data-testid="message-bubble"
        data-message-id={message.id}
        className={cn(
          "max-w-full min-w-0 text-sm",
          isBareSticker
            ? "px-0 py-0"
            : cn(
                "rounded-lg px-3 py-1.5 shadow-xs",
                // A ponta só na PRIMEIRA bolha do turno (I8): o canto de cima do
                // lado de quem falou fica reto, e a `pontaDaBolha` encosta nele.
                pontaDaBolha && (isOutbound ? "rounded-tr-none" : "rounded-tl-none"),
                // Três vozes — quem lê a conversa precisa saber de relance se
                // foi o paciente, o automático ou alguém da equipe: paciente em
                // branco sobre o fundo creme; equipe CHEIA na cor escolhida; o
                // automático em ANEL — contorno inteiro na cor da marca, o mesmo
                // desenho do automático no OwnerBadge (I7). Pela FORMA, e não só
                // pela cor: com "Verde claro" ou "Azul" a cor da IA ficava quase
                // igual à da equipe. Nunca tracejado: no produto o tracejado diz
                // "ainda não" ou "vazio", e esta mensagem foi entregue.
                //
                // Paciente e equipe aceitam a cor que CADA PESSOA escolheu em
                // "Aparência da conversa" (variáveis postas pelo ChatThread); o
                // segundo termo do `var()` é o desenho de sempre, para quem
                // nunca escolheu e para onde a bolha é usada fora do Inbox. O
                // automático fica fixo: é a terceira voz, e trocá-lo junto
                // apagaria a diferença entre robô e gente.
                //
                // Falhou (I1): a bolha INTEIRA em tons de erro. A borda fina de
                // antes media 1,03:1 — falha dita só por cor, e mal.
                falhou
                  ? "border border-error bg-error-bg text-error-fg"
                  : !isOutbound
                  ? "bg-[var(--bolha-recebida-fundo,var(--color-surface))] text-[var(--bolha-recebida-texto,var(--color-text))]"
                  : message.sent_via === "ai"
                    ? "border-[1.5px] border-accent bg-surface text-text"
                    : "bg-[var(--bolha-enviada-fundo,var(--primary))] text-[var(--bolha-enviada-texto,var(--primary-foreground))]",
              ),
          // Apagada sai das cores da DIREÇÃO e vai para o CINZA: a diferença
          // entre o que foi apagado e o que está vivo tem de ser vista de
          // relance, e o fundo é justamente o que diz de quem é a mensagem —
          // trocá-lo é o ponto. (Porte do DeskcommCRM #3279.)
          apagada && "bg-muted/60 text-muted-foreground ring-1 ring-border",
          // A marca da busca é ANEL, não cor de fundo: o fundo já diz de quem é
          // a mensagem, e trocá-lo apagaria essa leitura justo na bolha achada.
          searchMatch && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
          // O "achei" do clique na citação: o mesmo anel da busca, em cor de destaque.
          destacada && "ring-2 ring-primary ring-offset-2 ring-offset-background",
        )}
      >
        {/*
          A CITAÇÃO, dentro da bolha e acima do texto — o fio.

          Mostra de quem era e um trecho. `line-clamp-2` porque serve para
          reconhecer, não para reler: a original está logo acima no histórico.
        */}
        {idDaCitada && (
          <CitacaoDaBolha
            aoTocar={onIrParaCitada ? () => onIrParaCitada(idDaCitada) : undefined}
            rotulo={t("Ir para a mensagem citada")}
            className={cn(
              "mb-1 block w-full rounded-md border-l-2 px-2 py-1 text-left text-xs",
              // `current`, e não a cor da marca: o texto da bolha da equipe agora
              // muda com a aparência escolhida, e a citação acompanha.
              isOutbound
                ? "border-current/50 bg-current/10"
                : "border-primary bg-background/60",
              onIrParaCitada
                ? "cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-1"
                : "",
            )}
          >
            <span className="block font-medium opacity-80">
              {citada
                ? citada.direction === "outbound" ? t("Você") : t("Cliente")
                : t("Mensagem citada")}
            </span>
            {/*
              A CITADA PODE TER SIDO APAGADA — e aí o texto dela não volta aqui.

              A bolha principal já trata isto (`apagada`, acima): "mostrá-lo
              seria expor justamente o que o cliente pediu para tirar do ar". A
              citação é o mesmo texto, num segundo lugar da tela — sem esta
              linha, o "apagar para todos" do cliente sumia da bolha original e
              continuava legível dentro de cada resposta que a citou. O fio
              permanece (a citação some, não a resposta); o conteúdo, não.
            */}
            <span className={cn("line-clamp-2 wrap-anywhere opacity-70", citada?.revoked_at && "italic")}>
              {!citada
                ? t("Toque para carregar a original")
                : citada.revoked_at
                ? t("Esta mensagem foi apagada")
                : citada.type === "contact"
                  ? resolveSharedContact(citada)?.name || t("Contato")
                  : citada.type === "system" && rotuloDoMarcador(citada.body)
                  ? t(rotuloDoMarcador(citada.body)!)
                  : citada.body?.trim()
                    ? // Link dentro do <button> da citação é controle aninhado:
                      // com botão, o endereço sai como texto; sem, continua link.
                      onIrParaCitada
                      ? citada.body.trim()
                      : <TextoComLinks texto={citada.body.trim()} />
                    : t("(sem texto)")}
            </span>
          </CitacaoDaBolha>
        )}
        {senderLabel && inicioDoTurno && (
          <div className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold opacity-80">
            {senderLabel === "Automático" ? (
              <Robot size={10} weight="duotone" aria-hidden />
            ) : null}
            {senderLabel && t(senderLabel)}
            {/* O NOME de quem respondeu, ao lado do papel: "Atendente" sozinho
                não dizia quem da equipe falou com o paciente. */}
            {senderLabel === "Atendente" && nomeDoAutor ? ` · ${nomeDoAutor}` : null}
            {nomeDoAgente ? ` · ${nomeDoAgente}` : null}
          </div>
        )}

        {editando ? (
          <div className="w-72 max-w-full space-y-2">
            <textarea
              ref={editorRef}
              aria-label={t("Editar mensagem")}
              value={textoEditado}
              onChange={(event) => setTextoEditado(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void salvarEdicao();
                }
                if (event.key === "Escape") setEditando(false);
              }}
              maxLength={4096}
              className="min-h-20 w-full rounded-md border border-border bg-background p-2 text-foreground"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setEditando(false)}>{t("Cancelar")}</Button>
              <Button size="sm" variant="secondary" disabled={ocupado || !textoEditado.trim()} onClick={() => void salvarEdicao()}>{t("Salvar")}</Button>
            </div>
          </div>
        ) : apagada ? (
          // Nem corpo nem mídia: o anexo apagado também sai. Em itálico e
          // esmaecido porque não é texto de ninguém — é o CRM narrando o que
          // aconteceu com aquele lugar da conversa.
          // O marcador diz QUEM apagou: a recebida, o contato; a enviada, a
          // equipe (pelo celular do número). O texto continua fora da tela nos
          // dois sentidos.
          <p className="whitespace-pre-wrap wrap-anywhere italic leading-snug opacity-80">
            {isOutbound ? t("Esta mensagem foi apagada pelo atendente") : t("Esta mensagem foi apagada pelo contato")}
          </p>
        ) : (
          <>
            {hasMedia && (
              <div className={cn(message.body && "mb-1")}>
                <MediaRenderer message={message} agora={agora} />
                <ExameNoProntuario
                  message={message}
                  agora={agora}
                  onEnviar={onEnviarAoProntuario}
                  enviando={enviandoAoProntuario}
                  quemEnviou={quemEnviouAoProntuario}
                  erro={erroAoProntuario}
                />
              </div>
            )}

            {semMidiaDaBiblioteca && (
              <p className="text-xs italic text-muted-foreground">{t("Mídia removida da biblioteca")}</p>
            )}

            {!hasMedia && mediaExpirada && (
              <div className={cn(message.body && "mb-1")}>
                <MediaUnavailable kind={avisoDeExpiracao} />
              </div>
            )}

            {isContact && !hasMedia && !mediaExpirada && (
              <div className={cn(message.body && isContact && "mb-1")}>
                <ContactCard message={message} />
              </div>
            )}

            {textoDoMarcador !== null ? (
              // Em itálico, como a apagada: não é texto de ninguém, é o CRM
              // dizendo o que aconteceu com aquele lugar da conversa.
              <p data-testid="marcador-do-canal" className="whitespace-pre-wrap wrap-anywhere italic leading-snug opacity-80">
                {t(textoDoMarcador)}
              </p>
            ) : message.body && !isContact && (
              <p className="whitespace-pre-wrap wrap-anywhere leading-snug"><TextoComLinks texto={message.body} /></p>
            )}
          </>
        )}

        <div
          className={cn(
            "mt-1 flex items-center justify-end gap-1 text-xs",
            // Só o balão da equipe é escuro; o do automático é claro e pede texto escuro.
            // A apagada é cinza: o carimbo claro da equipe sumiria nela.
            falhou
              ? "text-error-fg"
              : !apagada && isOutbound && message.sent_via !== "ai"
                ? "text-[var(--bolha-enviada-texto,var(--primary-foreground))]"
                : "text-muted-foreground",
          )}
        >
          {editada && (
            // Ao lado da hora, não no corpo: o texto mostrado JÁ é o novo, e o
            // que falta é avisar que ele mudou. Sem isso, um combinado de preço
            // ou endereço é lido como se sempre tivesse dito aquilo — e a
            // divergência só aparece quando alguém cobra o que não foi.
            <span title={t("O autor editou esta mensagem")}>{t("editada")}</span>
          )}
          <span>{time}</span>
          {showCitationButton && (
            <CitationButton citations={citations} messageId={message.id} />
          )}
          {isOutbound && !isFailed && <AckIndicator status={statusDoTique} paradaSemConexao={paradaSemConexao}
            saiSozinha={message.sent_via === "ai"} corDaLida={corDaLida} t={t} />}
          {pulo && (
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    data-testid="selo-pulada-pela-agenda"
                    className="inline-flex items-center gap-0.5 font-semibold"
                  >
                    <CalendarX size={10} weight="bold" aria-hidden /> {t("Pulada pela agenda")}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{fraseDoPulo}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        {(pulo || (reenvio !== "nenhum" && !falhou)) && (
          <div className="mt-1.5 space-y-1.5 border-t border-current/20 pt-1.5">
            {pulo && (
              // Sem botão de reenvio: quem decidiu não enviar foi a escolha do
              // fluxo. A saída é abrir a agenda, mudar a escolha do fluxo ou
              // escrever pelo campo de resposta, e a tela diz isso.
              <div data-testid="pulo-da-agenda" className="space-y-1">
                <p className="text-xs leading-snug">{fraseDoPulo}</p>
                {pulo.titulo && (
                  <p className="text-xs leading-snug opacity-80">
                    {t("Compromisso: {titulo}").replace("{titulo}", pulo.titulo)}
                  </p>
                )}
                {puloHref && (
                  <Link href={puloHref} className="inline-flex text-xs underline">
                    {t("Abrir agenda")}
                  </Link>
                )}
                <p className="text-[10px] leading-snug opacity-70">
                  {t("Para mandar mesmo assim, mude a escolha do fluxo ou escreva pelo campo de resposta.")}
                </p>
              </div>
            )}
            {reenvio !== "nenhum" && (
              <Button size="sm" variant="secondary" disabled={ocupado} onClick={tentarDeNovo}>
                {t("Tentar de novo")}
              </Button>
            )}
          </div>
        )}
      </div>
      {falhou && (
        // FORA da bolha (I1): o motivo à vista — o dedo não abre Tooltip — e a
        // saída na mesma linha. O texto cru do canal nunca chega aqui
        // (`motivoDaFalhaDaMensagem`).
        <p data-testid="falha-da-mensagem" className="flex flex-wrap items-center gap-x-1 px-1 text-xs leading-snug text-error-fg">
          <WarningOctagon size={14} weight="fill" className="shrink-0 text-error" aria-hidden />
          <span className="font-semibold">{t("Não enviada")}</span>
          <span aria-hidden>{" · "}</span>
          <span data-testid="motivo-da-falha">{motivoDaFalha}</span>
          {reenvio !== "nenhum" && (
            <>
              <span aria-hidden>{" · "}</span>
              <button type="button" disabled={ocupado} onClick={tentarDeNovo}
                className="-my-1 py-1 font-semibold underline underline-offset-2 hover:no-underline disabled:opacity-60">
                {t("Tentar de novo")}
              </button>
            </>
          )}
        </p>
      )}
      </div>
      {onResponder && !isOutbound && (
        <button
          type="button"
          onClick={() => onResponder(message)}
          aria-label={t("Responder a esta mensagem")}
          className={cn(
            "rounded-md p-1 text-muted-foreground transition-opacity hover:bg-muted",
            // VISÍVEL POR PADRÃO, e escondido só onde EXISTE hover.
            //
            // A primeira versão era `opacity-0` + `group-hover`, copiando o
            // WhatsApp Web. No celular isso deixa o botão invisível para
            // sempre: não há como passar o mouse, e `focus-visible` só chega
            // por teclado. Ou seja, a função sumia exatamente onde o dono
            // deste CRM mais atende.
            //
            // `@media (hover: hover)` pergunta pelo DISPOSITIVO, não pela
            // largura: um tablet largo com toque continua mostrando, e um
            // desktop estreito continua escondendo. Largura não é a pergunta.
            "opacity-100 [@media(hover:hover)]:opacity-0",
            "[@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          <ArrowBendUpLeft size={14} />
        </button>
      )}
      {podeEncaminhar && !isOutbound && (
        <button type="button" onClick={() => onEncaminhar?.(message)} aria-label={t("Encaminhar")}
          className={GESTO_AO_LADO_DA_BOLHA}>
          <ArrowBendUpRight size={14} />
        </button>
      )}
      <AlertDialog open={confirmandoApagar} onOpenChange={setConfirmandoApagar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Apagar esta mensagem para todos?")}</AlertDialogTitle>
            <AlertDialogDescription>{t("O WhatsApp tira a mensagem também do celular do cliente. Aqui no CRM ela fica marcada como apagada.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={ocupado}>{t("Cancelar")}</AlertDialogCancel>
            <Button variant="destructive" disabled={ocupado} onClick={() => void apagarParaTodos()}>{t("Apagar para todos")}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmandoReenvio} onOpenChange={setConfirmandoReenvio}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Enviar esta mensagem de novo?")}</AlertDialogTitle>
            <AlertDialogDescription>{t("Pode ser que esta mensagem já tenha chegado. Confira no WhatsApp do cliente antes de enviar de novo.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={ocupado}>{t("Cancelar")}</AlertDialogCancel>
            <Button disabled={ocupado} onClick={() => void reenviar(true)}>{t("Enviar de novo")}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
});
