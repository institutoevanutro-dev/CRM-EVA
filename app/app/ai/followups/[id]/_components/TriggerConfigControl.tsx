"use client";

import { useT } from "@/hooks/i18n/useT";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { normalizarTag, TAMANHO_MAXIMO_DA_TAG } from "@/lib/contacts/tag-normalizada";
import { soDepoisDaEquipeSemSeguir } from "@/lib/followup/api-schemas";
import { useUpdateTriggerConfig } from "@/hooks/followup/useFollowupFlow";
import { useEtapasDeGatilho } from "@/hooks/followup/useEtapasDeGatilho";
import { canaisQueEnviam, channelLabel, useChannelSessions } from "@/hooks/channels/useChannelSessions";

/**
 * Controle de `trigger_config` do pointer (Task 8.5) — como o fluxo começa.
 *
 * ⚠️ SÓ APARECE AQUI O QUE TEM MOTOR VIVO, e essa disciplina é a razão de o
 * controle ser confiável: `manual` (POST manual), `silence` (silence-sweep) e
 * `stage_change` (`lib/followup/gatilho-etapa.ts`, consumidor de
 * `lead.stage_changed` no `event_log`). `conversation_end` continua no schema
 * sem produtor — não é oferecido, e o publish o recusa se chegar por API crua.
 * Dado antigo com um kind que não sabemos armar é mostrado como
 * «(indisponível)» em vez de mentir «Manual».
 *
 * ⚠️ A ETAPA É ESCOLHIDA PELO NOME, NUNCA POR UUID. O `trigger_config` guarda
 * `stage_id`; a tela resolve id → nome com `useEtapasDeGatilho`.
 *
 * ⚠️ E O NOME DA ETAPA SOZINHO NÃO IDENTIFICA A ETAPA. Todo funil nasce com
 * «Novo / Em andamento / Ganho / Perdido» (`ETAPAS_INICIAIS`), então DOIS funis
 * já bastam para quatro pares homônimos — não é caso de borda, é o default. Por
 * isso o funil viaja junto do nome da etapa em TODA superfície: no item da
 * lista, no seletor fechado e no rótulo do botão. O agrupamento por funil ficou,
 * mas ele sozinho não resolvia: o cabeçalho só existe DENTRO da lista aberta, e
 * some nas duas superfícies que duram. Quem armasse a homônima do funil errado
 * via `Gatilho: entrou em «Em andamento»` — idêntico ao certo — e o motor então
 * saía por `pointers_armados = 0`, calado (`lib/followup/gatilho-etapa.ts`):
 * fluxo `active` que nunca dispara, sem um sinal. É o invariante 6 do Sistema
 * Vivo, que proíbe exatamente o `return` mudo em cima de estado configurável.
 *
 * ⚠️ O RÓTULO DIZ QUANDO, NÃO SÓ O QUÊ. O disparo depende de dois crons de um
 * minuto (o dreno do `event_log` e o tick do motor), então a tela promete
 * «poucos minutos», não «na hora» — prometer instantâneo seria o controle
 * mentindo sobre a própria função.
 */
type TriggerKind = "appointment_no_show" | "appointment_attended" | "manual" | "silence" | "stage_change" | "case_opened" | "webhook";

interface TriggerFormState {
  kind: TriggerKind;
  thresholdMinutes: number;
  segments: string;
  /** `params.reentrada_minima_horas` como texto do campo; "" = sem limite. */
  reentradaHoras: string;
  /** `params.publico`: para quem o fluxo é; "" = sem público (o porteiro não julga). */
  publico: string;
  /** `params.etiqueta_fora_do_publico`; só vai ao banco com público. */
  etiquetaForaDoPublico: string;
  /** `params.so_depois_da_equipe`: só entra quem a equipe atendeu por último. Desligado = a chave sai. */
  soDepoisDaEquipe: boolean;
  stageId: string;
  cancelOnReply: boolean;
  /** `ignore_reply`: a resposta não encerra nem adianta; exclusivo com `cancelOnReply`. */
  ignoreReply: boolean;
  eventTypeIds: string[];
  /** "" = canal da conversa da consulta (padrão). Migration 0377. */
  channelSessionId: string;
}

/** Valor do Select para "sem canal fixado" — o Radix não aceita item com value vazio. */
const CANAL_DA_CONSULTA = "__canal_da_consulta__";

const DEFAULT_THRESHOLD_MINUTES = 60;
const MIN_THRESHOLD_MINUTES = 5;
/** Mesmo teto do schema (`reentrada_minima_horas`, api-schemas.ts). */
const MAX_REENTRADA_HORAS = 720;
/** Mesmo teto do schema (`PUBLICO_MAX`, api-schemas.ts). */
const MAX_PUBLICO = 300;

const KIND_LABEL: Record<TriggerKind, string> = {
  appointment_no_show:"Falta confirmada pela equipe",
  appointment_attended: "Depois que o paciente compareceu",
  manual: "Manual",
  silence: "Silêncio",
  stage_change: "Etapa do funil",
  // "Agente pediu ajuda", e não "Pedido de ajuda": numa lista ao lado de
  // "Manual", "Silêncio" e "Etapa do funil", o rótulo sem sujeito não diz
  // QUEM pediu. O resumo do botão (`resumoDoGatilho`) e o vocabulário
  // (`lib/followup/vocabulario.ts`) já falam de "o agente pede ajuda" —
  // esta era a única das três grafias sem sujeito, e as duas specs que
  // cercam o gatilho procuram por ela com `exact: true`.
  case_opened: "Agente pediu ajuda",
  webhook: "Automação",
};

function parseTriggerConfig(raw: Record<string, unknown>): TriggerFormState {
  // ⚠️ RECONHECER É DIFERENTE DE ACEITAR. Esta função degradava QUALQUER kind
  // desconhecido para "manual" — e o formulário então salvava `{kind:"manual"}`,
  // destruindo a configuração com um toast de sucesso. Bastava o operador abrir
  // o painel de um fluxo `case_opened` numa versão antiga do app e mexer no
  // botão de cancelar-na-resposta. Agora só os kinds que este painel sabe EDITAR
  // caem no formulário; o resto é preservado (ver `open` no componente).
  const kind: TriggerKind =
    raw.kind === "appointment_no_show" ? "appointment_no_show" : raw.kind === "appointment_attended" ? "appointment_attended" : raw.kind === "silence"
      ? "silence"
      : raw.kind === "stage_change"
        ? "stage_change"
        : raw.kind === "case_opened"
          ? "case_opened"
          : raw.kind === "webhook"
            ? "webhook"
            : "manual";
  const params =
    (raw.params as {
      threshold_minutes?: number; segments?: string[]; reentrada_minima_horas?: number; publico?: string;
      etiqueta_fora_do_publico?: string; so_depois_da_equipe?: boolean; stage_id?: string; event_type_ids?: string[];
      channel_session_id?: string;
    } | undefined) ?? {};
  return {
    kind,
    eventTypeIds: Array.isArray(params.event_type_ids) ? params.event_type_ids : [],
    channelSessionId: typeof params.channel_session_id === "string" ? params.channel_session_id : "",
    thresholdMinutes:
      kind === "silence" && typeof params.threshold_minutes === "number"
        ? params.threshold_minutes
        : DEFAULT_THRESHOLD_MINUTES,
    segments: kind === "silence" && Array.isArray(params.segments) ? params.segments.join(", ") : "",
    reentradaHoras:
      kind === "silence" && typeof params.reentrada_minima_horas === "number" ? String(params.reentrada_minima_horas) : "",
    publico: kind === "silence" && typeof params.publico === "string" ? params.publico : "",
    etiquetaForaDoPublico:
      kind === "silence" && typeof params.etiqueta_fora_do_publico === "string" ? params.etiqueta_fora_do_publico : "",
    soDepoisDaEquipe: kind === "silence" && params.so_depois_da_equipe === true,
    stageId: kind === "stage_change" && typeof params.stage_id === "string" ? params.stage_id : "",
    cancelOnReply: raw.cancel_on_reply === true,
    ignoreReply: raw.cancel_on_reply !== true && raw.ignore_reply === true,
  };
}

function toTriggerConfig(form: TriggerFormState): Record<string, unknown> {
  const cancelOnReply = form.cancelOnReply
    ? { cancel_on_reply: true }
    : form.ignoreReply
      ? { ignore_reply: true }
      : {};
  const canal = form.channelSessionId ? { channel_session_id: form.channelSessionId } : {};
  // Grava o interruptor LIGADO, sempre: a tela o mostra ligado e travado neste
  // gatilho, e o valor visível precisa estar no `trigger_config` (porte do
  // DeskcommCRM #3755). Literal, não `form.cancelOnReply`, de propósito.
  if (form.kind === "appointment_no_show") return {kind:"appointment_no_show",params:{event_type_ids:form.eventTypeIds,...canal},cancel_on_reply:true};
  if (form.kind === "appointment_attended") return { kind: "appointment_attended", params: { event_type_ids: form.eventTypeIds, ...canal }, ...cancelOnReply };
  if (form.kind === "manual") return { kind: "manual", ...cancelOnReply };

  if (form.kind === "stage_change") {
    return { kind: "stage_change", params: { stage_id: form.stageId }, ...cancelOnReply };
  }

  // Sem `params`: não há o que casar. Todo caso aberto da organização dispara
  // todo fluxo armado assim.
  if (form.kind === "case_opened") return { kind: "case_opened", ...cancelOnReply };
  if (form.kind === "webhook") return { kind: "webhook", ...cancelOnReply };

  const segments = form.segments
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const publico = form.publico.trim();
  // Normalizada como o contato a guarda: é com ela que os segmentos casam.
  const etiqueta = publico ? normalizarTag(form.etiquetaForaDoPublico) : "";
  return {
    kind: "silence",
    params: {
      threshold_minutes: form.thresholdMinutes,
      ...(segments.length > 0 ? { segments } : {}),
      ...(form.reentradaHoras.trim() ? { reentrada_minima_horas: Number(form.reentradaHoras) } : {}),
      ...(publico ? { publico } : {}),
      ...(etiqueta ? { etiqueta_fora_do_publico: etiqueta } : {}),
      ...(form.soDepoisDaEquipe ? { so_depois_da_equipe: true } : {}),
    },
    ...cancelOnReply,
  };
}

function summaryLabel(
  cfg: Record<string, unknown>,
  etapa: { stageName: string; pipelineName: string } | null,
  t: (texto: string) => string = (texto) => texto,
): string {
  if(cfg.kind === "appointment_no_show") return t("Gatilho: falta confirmada pela equipe");
  if (cfg.kind === "appointment_attended") return t("Gatilho: depois que o paciente compareceu");
  if (cfg.kind === "silence") {
    const minutes = (cfg.params as { threshold_minutes?: number } | undefined)?.threshold_minutes;
    return `Gatilho: Silêncio${typeof minutes === "number" ? ` (${minutes} min)` : ""}`;
  }
  if (cfg.kind === "stage_change") {
    // Enquanto os nomes não chegaram (ou a etapa sumiu do funil) o rótulo diz o
    // TIPO em vez de vazar o uuid — que é justamente o que esta tela não faz.
    // Com o funil junto, este rótulo passa a distinguir as homônimas: é a única
    // superfície que o dono lê uma semana depois, sem abrir nada.
    return etapa ? `Gatilho: entrou em «${etapa.stageName}» em ${etapa.pipelineName}` : "Gatilho: Etapa do funil";
  }
  if (cfg.kind === "case_opened") return `${t("Gatilho")}: ${t("quando o agente pede ajuda")}`;
  if (cfg.kind === "webhook") return t("Disparado por uma automação");
  if (cfg.kind === "manual" || cfg.kind === undefined) return `${t("Gatilho")}: ${t("Manual")}`;
  // conversation_end de dados antigos (API crua) — sem UI própria, mas mostrado
  // com transparência em vez de mentir "Manual".
  return `Gatilho: ${String(cfg.kind)} (indisponível)`;
}

interface Props {
  flowId: string;
  triggerConfig: Record<string, unknown>;
  /** `handoff_policy` do fluxo: o "só depois da equipe" só envia com `allow`. Ausente = sem o aviso. */
  handoffPolicy?: "pause" | "cancel" | "allow";
}

export function TriggerConfigControl({ flowId, triggerConfig, handoffPolicy }: Props) {
  const t = useT();
  const update = useUpdateTriggerConfig(flowId);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<TriggerFormState>(() => parseTriggerConfig(triggerConfig));
  const [form, setForm] = useState<TriggerFormState>(saved);
  const ehConsulta = form.kind === "appointment_no_show" || form.kind === "appointment_attended";
  // Só canal que envia e não foi excluído: a rota já tira os arquivados, e
  // `canaisQueEnviam` tira o que não é número de WhatsApp.
  const canais = useChannelSessions({ enabled: open && ehConsulta });
  const opcoesDeCanal = canaisQueEnviam(canais.data) ?? [];
  const eventTypes=useQuery({queryKey:["agenda","tipos"],enabled:open&&(form.kind==="appointment_no_show"||form.kind==="appointment_attended"),queryFn:async()=>
    (await apiClient.get<{data:Array<{id:string;name:string}>}>("/api/v1/agenda/tipos")).data});
  // A leitura das etapas acompanha o botão, não o popover: o rótulo fechado
  // precisa do nome da etapa para não exibir «Etapa do funil» genérico num
  // fluxo já configurado.
  const { etapas, carregando: etapasCarregando } = useEtapasDeGatilho();
  const etapaSalva = etapas.find((e) => e.stageId === parseTriggerConfig(triggerConfig).stageId);

  // Re-sincroniza com o valor persistido quando o popover está FECHADO — nunca
  // no meio de uma edição em andamento (mesma doutrina do `savedGraph` do canvas).
  useEffect(() => {
    if (open) return;
    const next = parseTriggerConfig(triggerConfig);
    setSaved(next);
    setForm(next);
  }, [triggerConfig, open]);

  const thresholdInvalid =
    form.kind === "silence" && (!Number.isFinite(form.thresholdMinutes) || form.thresholdMinutes < MIN_THRESHOLD_MINUTES);
  const reentrada = form.reentradaHoras.trim();
  const reentradaInvalid =
    form.kind === "silence" &&
    reentrada !== "" &&
    !(/^\d+$/.test(reentrada) && Number(reentrada) >= 1 && Number(reentrada) <= MAX_REENTRADA_HORAS);
  // Gatilho de etapa sem etapa escolhida não é rascunho: é um fluxo que ficaria
  // ativo sem nunca disparar. O publish recusa; o Salvar recusa antes.
  const stageInvalid = form.kind === "stage_change" && form.stageId.trim().length === 0;
  const dirty =
    form.kind !== saved.kind ||
    ((form.kind === "appointment_no_show" || form.kind === "appointment_attended") &&
      (form.eventTypeIds.join() !== saved.eventTypeIds.join() || form.channelSessionId !== saved.channelSessionId)) ||
    form.cancelOnReply !== saved.cancelOnReply ||
    form.ignoreReply !== saved.ignoreReply ||
    (form.kind === "silence" && (form.thresholdMinutes !== saved.thresholdMinutes ||
        form.segments !== saved.segments ||
        form.reentradaHoras !== saved.reentradaHoras ||
        form.publico !== saved.publico ||
        form.etiquetaForaDoPublico !== saved.etiquetaForaDoPublico ||
        form.soDepoisDaEquipe !== saved.soDepoisDaEquipe)) ||
    (form.kind === "stage_change" && form.stageId !== saved.stageId);

  // Com o filtro «só depois da equipe» e pausar/cancelar, o PATCH recusa o
  // gatilho sozinho, e ir ao seletor da barra fecha o painel e descarta a
  // edição. O botão leva a regra junto, numa chamada só.
  const passaASeguir = handoffPolicy !== undefined && soDepoisDaEquipeSemSeguir(toTriggerConfig(form), handoffPolicy);

  const onSave = () => {
    if (thresholdInvalid || stageInvalid || reentradaInvalid) return;
    update.mutate(
      { trigger_config: toTriggerConfig(form), ...(passaASeguir ? { handoff_policy: "allow" as const } : {}) },
      {
        onSuccess: () => {
          setSaved(form);
          setOpen(false);
        },
      },
    );
  };

  // Agrupa por funil preservando a ordem em que as etapas chegaram (ordem do
  // funil) — duas etapas homônimas em funis diferentes precisam do cabeçalho
  // para serem distinguíveis.
  const funis: Array<{ id: string; nome: string; etapas: typeof etapas }> = [];
  for (const etapa of etapas) {
    let grupo = funis.find((f) => f.id === etapa.pipelineId);
    if (!grupo) {
      grupo = { id: etapa.pipelineId, nome: etapa.pipelineName, etapas: [] };
      funis.push(grupo);
    }
    grupo.etapas.push(etapa);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" data-testid="trigger-config-button">
          {summaryLabel(triggerConfig, etapaSalva ?? null, t)}
        </Button>
      </PopoverTrigger>
      {/* Teto de altura com rolagem: com muitos tipos de compromisso, o "Salvar
          gatilho" saía da tela (pior no iPhone). */}
      <PopoverContent
        className="max-h-[min(80vh,var(--radix-popover-content-available-height))] w-80 overflow-y-auto"
        align="end"
        data-testid="trigger-config-panel"
      >
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="trigger-kind">{t("Tipo de gatilho")}</Label>
            <Select value={form.kind} onValueChange={(v) => setForm((f) => ({ ...f, kind: v as TriggerKind }))}>
              <SelectTrigger id="trigger-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">{t(KIND_LABEL.manual)}</SelectItem>
                <SelectItem value="silence">{t(KIND_LABEL.silence)}</SelectItem>
                <SelectItem value="stage_change">{t(KIND_LABEL.stage_change)}</SelectItem>
                <SelectItem value="appointment_no_show">{t(KIND_LABEL.appointment_no_show)}</SelectItem>
                <SelectItem value="appointment_attended">{t(KIND_LABEL.appointment_attended)}</SelectItem>
                <SelectItem value="case_opened">{t(KIND_LABEL.case_opened)}</SelectItem>
                <SelectItem value="webhook">{t(KIND_LABEL.webhook)}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.kind === "stage_change" && (
            <div className="space-y-2">
              <Label htmlFor="trigger-stage">{t("Etapa que dispara o fluxo")}</Label>
              <Select
                value={form.stageId}
                onValueChange={(v) => setForm((f) => ({ ...f, stageId: v }))}
                disabled={etapasCarregando || etapas.length === 0}
              >
                <SelectTrigger id="trigger-stage" data-testid="trigger-stage-select" aria-invalid={stageInvalid}>
                  <SelectValue placeholder={etapasCarregando ? "Carregando etapas…" : "Escolha a etapa"} />
                </SelectTrigger>
                <SelectContent>
                  {funis.map((funil) => (
                    <SelectGroup key={funil.id}>
                      <SelectLabel>{funil.nome}</SelectLabel>
                      {funil.etapas.map((etapa) => (
                        // O funil vai no TEXTO do item, não só no cabeçalho do
                        // grupo: é o texto do item que vira o nome acessível da
                        // opção e o que o seletor mostra depois de fechado. Sem
                        // isto, escolher entre duas «Em andamento» é adivinhação
                        // — e escolher errado falha calado no motor.
                        <SelectItem key={etapa.stageId} value={etapa.stageId}>
                          {etapa.stageName} · {etapa.pipelineName}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              {!etapasCarregando && etapas.length === 0 && (
                <p className="text-xs text-error-fg">
                  {t("Nenhuma etapa ativa encontrada — crie o funil antes de armar este gatilho.")}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {t("O fluxo começa quando um negócio entra nesta etapa, por arrasto no quadro ou por automação. A entrada na fila leva poucos minutos, não é instantânea.")}
              </p>
            </div>
          )}

          {(form.kind === "appointment_no_show" || form.kind === "appointment_attended") && <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{form.kind === "appointment_no_show"
              ? t("Só começa após falta confirmada pela equipe. Remarcação, cancelamento ou nova resposta interrompem a recuperação. Outro acompanhamento ativo impede o início.")
              : t("Começa quando a equipe marca que o paciente compareceu. Para contar os dias a partir da consulta, use esperas contadas «Da data da consulta». Se a presença for desfeita, o acompanhamento é cancelado. Outro acompanhamento ativo impede o início.")}</p>
            <p className="text-xs">{t("Tipos de compromisso (nenhum selecionado = todos)")}</p>
            <div className="max-h-40 space-y-1 overflow-y-auto">
            {eventTypes.data?.map(type=><label key={type.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.eventTypeIds.includes(type.id)} onChange={e=>setForm(f=>({...f,eventTypeIds:e.target.checked?[...f.eventTypeIds,type.id]:f.eventTypeIds.filter(id=>id!==type.id)}))}/>{type.name}</label>)}
            </div>
            {eventTypes.isError?<p role="alert">{t("Não foi possível carregar os tipos de compromisso.")}</p>:null}
            <Label htmlFor="trigger-channel">{t("Enviar pelo número/canal")}</Label>
            <Select
              value={form.channelSessionId || CANAL_DA_CONSULTA}
              onValueChange={(v) => setForm((f) => ({ ...f, channelSessionId: v === CANAL_DA_CONSULTA ? "" : v }))}
            >
              <SelectTrigger id="trigger-channel" data-testid="trigger-channel-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={CANAL_DA_CONSULTA}>{t("Mesmo canal da conversa da consulta (padrão)")}</SelectItem>
                {opcoesDeCanal.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{channelLabel(c, t)}</SelectItem>
                ))}
                {/* Canal salvo que sumiu da lista (excluído): mostrado como tal,
                    para o Select não ficar em branco nem fingir o padrão. */}
                {form.channelSessionId && canais.data && !opcoesDeCanal.some((c) => c.id === form.channelSessionId) && (
                  <SelectItem value={form.channelSessionId} disabled>{t("Número excluído — escolha outro")}</SelectItem>
                )}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t("Se o paciente ainda não tem conversa neste número, ela é criada no envio. Se o número for excluído, o acompanhamento volta a sair pelo canal da consulta.")}</p>
            {canais.isError ? <p role="alert">{t("Não foi possível carregar os números.")}</p> : null}
          </div>}
          {form.kind === "case_opened" && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                {t("O fluxo começa quando o agente abre um caso — o momento em que ele diz que precisa de uma pessoa. Não há o que escolher aqui: vale para qualquer caso desta conta.")}
              </p>
              {/* ⚠️ ESTA FRASE NÃO É DICA, É A DEFESA PRINCIPAL. Abrir um caso não
                  cala o agente: ele continua conversando. Um fluxo que fale no mesmo
                  instante põe duas vozes na mesma conversa. O atraso é do FLUXO, e
                  quem monta precisa saber disso antes de publicar. */}
              <p className="text-xs text-muted-foreground">
                <strong className="font-medium">{t("Comece o fluxo por uma espera.")}</strong> {t("O agente continua conversando depois de abrir o caso — sem espera, o cliente recebe duas mensagens ao mesmo tempo.")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("Se o caso for resolvido antes, o follow-up é cancelado sozinho.")}
              </p>
            </div>
          )}

          {form.kind === "webhook" && (
            <p className="text-xs text-muted-foreground">
              {t(
                "O fluxo começa quando uma automação em Configurações › Formulários e automações usa a ação «Iniciar fluxo de mensagem» apontando para este fluxo publicado.",
              )}
            </p>
          )}

          {form.kind === "silence" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="trigger-threshold">{t("Minutos de silêncio")}</Label>
                <Input
                  id="trigger-threshold"
                  type="number"
                  min={MIN_THRESHOLD_MINUTES}
                  value={form.thresholdMinutes}
                  onChange={(e) => setForm((f) => ({ ...f, thresholdMinutes: Number(e.target.value) }))}
                  aria-invalid={thresholdInvalid}
                />
                {thresholdInvalid && (
                  <p className="text-xs text-error-fg">{t("Mínimo de")} {MIN_THRESHOLD_MINUTES} {t("minutos.")}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="trigger-segments">Segmentos (tags, opcional)</Label>
                <Input
                  id="trigger-segments"
                  placeholder={t("ex: vip, carrinho-abandonado")}
                  value={form.segments}
                  onChange={(e) => setForm((f) => ({ ...f, segments: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="trigger-so-depois-da-equipe">{t("Só quando a última mensagem foi de alguém da equipe")}</Label>
                  <Switch
                    id="trigger-so-depois-da-equipe"
                    checked={form.soDepoisDaEquipe}
                    onCheckedChange={(checked) => setForm((f) => ({ ...f, soDepoisDaEquipe: checked }))}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("Conta a mensagem que uma pessoa da equipe escreveu pela tela de Conversas ou pelo celular. Mensagem da IA, de outro fluxo, lembrete, campanha e resposta automática não contam.")}
                </p>
                {/* Com pausar/cancelar, a mesma fala da equipe que inscreve o
                    contato barra o primeiro envio (`humano_respondeu` em
                    bloqueios-obrigatorios.ts). O aviso diz o que o botão faz. */}
                {passaASeguir && (
                  <p className="text-xs text-warning-fg" data-testid="aviso-so-depois-da-equipe">
                    {t("Ao salvar, o fluxo passa a «Seguir mesmo com a equipe atendendo»: nos outros modos, a própria mensagem da equipe interromperia o fluxo antes do primeiro envio.")}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="trigger-reentrada">{t("Recomeçar no máximo a cada __ horas")}</Label>
                <Input
                  id="trigger-reentrada"
                  type="number"
                  min={1}
                  max={MAX_REENTRADA_HORAS}
                  step={1}
                  placeholder={t("vazio = sem limite")}
                  value={form.reentradaHoras}
                  onChange={(e) => setForm((f) => ({ ...f, reentradaHoras: e.target.value }))}
                  aria-invalid={reentradaInvalid}
                />
                {reentradaInvalid && (
                  <p className="text-xs text-error-fg">
                    {t("Número inteiro de horas, de 1 a")} {MAX_REENTRADA_HORAS}.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="trigger-publico">{t("Público deste fluxo (opcional)")}</Label>
                <Textarea
                  id="trigger-publico"
                  rows={2}
                  maxLength={MAX_PUBLICO}
                  placeholder={t("ex.: empresas, não pessoas físicas")}
                  value={form.publico}
                  onChange={(e) => setForm((f) => ({ ...f, publico: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">
                  {t("Antes da primeira mensagem, o agente lê a conversa e não envia a quem está fora deste público.")}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="trigger-etiqueta-fora">{t("Etiqueta para quem está fora do público (opcional)")}</Label>
                <Input
                  id="trigger-etiqueta-fora"
                  maxLength={TAMANHO_MAXIMO_DA_TAG}
                  disabled={!form.publico.trim()}
                  placeholder={t("ex.: outro-fluxo")}
                  value={form.etiquetaForaDoPublico}
                  // Uma etiqueta só: o campo de segmentos do outro fluxo separa por vírgula.
                  onChange={(e) => setForm((f) => ({ ...f, etiquetaForaDoPublico: e.target.value.replace(/,/g, "") }))}
                />
                <p className="text-xs text-muted-foreground">
                  {t("O contato recebe esta etiqueta. Um fluxo de silêncio ativo com ela nos segmentos, escolhido num agente publicado com follow-up habilitado, o pega quando o silêncio do contato está entre o tempo desse fluxo e 24 horas a mais, e só se o contato calou depois de esse fluxo entrar no ar. Dê a ele um tempo igual ou maior que o deste. Se nenhum fluxo assim usar a etiqueta, o motivo na fila avisa.")}
                </p>
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="trigger-cancel-on-reply">{t("Cancelar se o lead responder")}</Label>
            <Switch
              id="trigger-cancel-on-reply"
              checked={form.kind === "appointment_no_show" || form.cancelOnReply}
              disabled={form.kind === "appointment_no_show"}
              onCheckedChange={(checked) => setForm((f) => ({ ...f, cancelOnReply: checked, ignoreReply: checked ? false : f.ignoreReply }))}
            />
          </div>

          {form.kind !== "appointment_no_show" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="trigger-ignore-reply">{t("Seguir no horário mesmo se o lead responder")}</Label>
                <Switch
                  id="trigger-ignore-reply"
                  checked={form.ignoreReply}
                  onCheckedChange={(checked) => setForm((f) => ({ ...f, ignoreReply: checked, cancelOnReply: checked ? false : f.cancelOnReply }))}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {t("A resposta não encerra o fluxo nem adianta as esperas. No gatilho de etapa, ele para quando o negócio sai da etapa.")}
              </p>
            </div>
          )}

          {/* Altura automática com piso: o rótulo longo quebra em duas linhas
              em vez de vazar do painel de 320 px. */}
          <Button
            type="button"
            size="sm"
            className="h-auto min-h-11 w-full whitespace-normal py-2 text-center lg:h-auto lg:min-h-8"
            disabled={(!dirty && !passaASeguir) || thresholdInvalid || stageInvalid || reentradaInvalid || update.isPending}
            onClick={onSave}
            data-testid="trigger-config-save"
          >
            {update.isPending
              ? t("Salvando…")
              : passaASeguir
                ? t("Salvar e passar a «Seguir mesmo com a equipe atendendo»")
                : t("Salvar gatilho")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("Vale na hora, no fluxo que está no ar.")}</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
