"use client";

import { useAuth } from "@/hooks/auth/AuthProvider";
import { roleAtLeast } from "@/lib/auth/types";
import { VendasDoNegocio } from "@/components/vendas/VendasDoNegocio";
import { MOEDA_PADRAO } from "@/lib/money";
import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";

import type { Locale } from "date-fns";
import Link from "next/link";
import { useT } from "@/hooks/i18n/useT";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { ChipDeEtiqueta } from "@/components/tags/ChipDeEtiqueta";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Sanfona } from "@/components/ui/sanfona";
import { camposVisiveis, presente } from "@/lib/schemas/mostrar-quando";
import { Tag, Users, CalendarPlus, ArrowRight, CaretDown, CaretDoubleLeft, CaretDoubleRight } from "@/lib/ui/icons";
import { apiClient } from "@/lib/api/client";
import { marcarReleitura } from "@/lib/audit/releitura";
import { toast } from "sonner";
import type { ConversationWithContact } from "@/hooks/inbox/useConversationsRealtime";
import { activityLabel, actorLabel, actorShape } from "@/lib/leads/activity-vocabulary";
import { soChavesAlteradas } from "@/lib/leads/custom-fields-so-diff";
import { ConversationTagsEditor } from "./ConversationTagsEditor";
import { ContactTagsEditor } from "./ContactTagsEditor";
import { TarefasDoAtendimento } from "./TarefasDoAtendimento";
import { useDefaultPipeline } from "@/hooks/pipelines/useDefaultPipeline";
import { NewLeadDialog } from "@/components/kanban/NewLeadDialog";
import { LoseLeadDialog } from "@/components/kanban/LoseLeadDialog";
import { CustomFieldsEditor, type CustomFieldDef } from "@/components/contacts/CustomFieldsEditor";
import { useEditLead } from "@/hooks/kanban/useUpdateLead";
import { useBulkAction } from "@/hooks/kanban/useBulkAction";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { telefoneLegivel } from "@/lib/channels/phone-variants";

interface Props {
  conversation: ConversationWithContact | null;
  /**
   * O painel inteiro recolhido (porte do original #3043): desenha só o trilho
   * com o botão de expandir, e a grade (`InboxLayout`) devolve a largura à
   * conversa.
   */
  recolhido?: boolean;
  /**
   * O clique do controle de recolher. Só a coluna do desktop o passa: o painel
   * do celular abre num `Sheet`, que já tem o próprio gesto de fechar, e por
   * isso o controle é OPCIONAL (como o `showCollapseControl` da barra lateral).
   */
  onAlternarRecolhido?: () => void;
}

interface LeadRow {
  id: string;
  title: string;
  status: string;
  value_cents: number | null;
  currency: string | null;
  updated_at: string;
  pipeline_id: string;
  custom_fields: Record<string, unknown> | null;
  field_defs: CustomFieldDef[];
  funil_nome: string | null;
  etapa_nome: string | null;
  stage_id?: string;
  /** As etapas ativas do funil, na ordem do quadro (rota crm-summary). */
  etapas_do_funil?: Array<{ id: string; name: string; is_won: boolean; is_lost: boolean }>;
  /** Motivos de perda cadastrados neste funil (rota crm-summary). */
  motivos_de_perda?: string[];
}

interface ActivityRow {
  id: string;
  type: string;
  source_module: string;
  performed_at: string;
  payload: Record<string, unknown> | null;
  /** 0071 — o porquê legível e quem agiu. */
  reason: string | null;
  actor_kind: string | null;
  /**
   * O NOME de quem agiu. `actor_kind` responde "uma pessoa ou o agente?"; esta
   * responde "qual pessoa?" — e é a diferença entre "Transferiu a conversa ·
   * Você/time" e "Transferiu a conversa · Maria Silva", que é a pergunta que o
   * painel existe para responder. `null` é estado declarado (sem service role),
   * e aí a linha volta ao rótulo genérico.
   */
  performed_by_name?: string | null;
}

/**
 * Passo 4 do cap. 5 — a demanda no lugar onde o humano atende.
 *
 * As outras três listas contam o que já aconteceu (negócio, pedido, histórico).
 * Esta conta o que **ainda não acabou**, que é a pergunta que a pessoa do outro
 * lado está fazendo. Sem ela, o atendente encerra a conversa sem saber que a
 * demanda continua aberta e sem próximo passo — e o vazamento só reaparece
 * depois, como número numa métrica que ele não abre.
 */
interface DemandaRow {
  id: string;
  revision: number;
  aberta_em: string;
  origem: string;
  estado: string;
  proximo_passo: string | null;
  proximo_passo_em: string | null;
  prazo_em: string | null;
}

interface DesfechoDraft {
  conversationId: string;
  contactId: string;
  demandaId: string;
  revision: number;
  desfecho: string;
  salvando: boolean;
}

function EncerrarDemanda({ draft, onAbrir, onAlterar, onFechar, onPronto }: {
  draft: DesfechoDraft | null;
  onAbrir: () => void;
  onAlterar: (patch: Partial<Pick<DesfechoDraft, "desfecho" | "salvando">>) => void;
  onFechar: () => void;
  onPronto: () => void;
}) {
  const t = useT();
  if (!draft) return <Button size="sm" variant="ghost" onClick={onAbrir}>{t("Encerrar demanda")}</Button>;
  return <form className="mt-2 space-y-2" onSubmit={async (event) => {
    event.preventDefault(); onAlterar({ salvando: true });
    try {
      await apiClient.patch(`/api/v1/demandas/${draft.demandaId}`, { action: "encerrar", desfecho: draft.desfecho, expected_revision: draft.revision });
      toast.success(t("Desfecho registrado.")); onFechar(); onPronto();
    } catch { toast.error(t("Não foi possível encerrar. Cancele esta edição e abra novamente para revisar o desfecho.")); onPronto(); }
    finally { onAlterar({ salvando: false }); }
  }}>
    <label className="block">{t("Desfecho")}
      <select aria-label={t("Desfecho da demanda")} className="mt-1 w-full rounded-md border bg-background p-2" value={draft.desfecho} onChange={(e) => onAlterar({ desfecho: e.target.value })}>
        <option value="resolvida">{t("Resolvida")}</option><option value="convertida">{t("Convertida")}</option>
        <option value="nao_procede">{t("Não procede")}</option><option value="encerrada_pelo_cliente">{t("Encerrada pelo cliente")}</option>
        <option value="perdida">{t("Perdida")}</option><option value="expirada_sem_resposta">{t("Expirada sem resposta")}</option>
      </select>
    </label>
    <p>{t("Registra o resultado desta demanda. As conversas dos outros canais permanecem disponíveis.")}</p>
    <Button size="sm" disabled={draft.salvando} type="submit">{t("Confirmar desfecho")}</Button>
    <Button size="sm" variant="ghost" type="button" disabled={draft.salvando} onClick={onFechar}>{t("Cancelar")}</Button>
  </form>;
}

const DESFECHO_LEGIVEL: Record<string, string> = {
  resolvida: "Resolvida", convertida: "Convertida", nao_procede: "Não procede",
  encerrada_pelo_cliente: "Encerrada pelo cliente", perdida: "Perdida", expirada_sem_resposta: "Expirada sem resposta",
};

/** Vocabulário de quem atende, não o do banco. */
const ESTADO_LEGIVEL: Record<string, string> = {
  aberta: "Aberta",
  em_atendimento: "Em atendimento",
  aguardando_cliente: "Aguardando o cliente",
};

function horasDesde(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000));
}

/**
 * Marcar o próximo passo, no lugar onde o atendente já está.
 *
 * Fica FECHADO por padrão: a lista costuma ter mais de uma demanda, e um campo
 * de texto aberto em cada uma transformaria a seção de contexto em formulário.
 * O botão é a promessa; o campo aparece quando alguém aceita.
 *
 * Sem data de propósito nesta superfície. Obrigar hora aqui faria o atendente
 * inventar uma para se livrar do campo — e data inventada é pior que ausente,
 * porque o Radar passa a cobrar no dia errado. A rota aceita
 * `proximo_passo_em`; quem precisa de compromisso datado usa o retorno.
 */
function MarcarProximoPasso({ demandaId, onPronto }: { demandaId: string; onPronto: () => void }) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    const passo = texto.trim();
    if (passo.length < 3) return;
    setSalvando(true);
    try {
      await apiClient.patch(`/api/v1/demandas/${demandaId}`, { proximo_passo: passo });
      setAberto(false);
      setTexto("");
      onPronto();
    } catch {
      // Falha NÃO fecha o campo: fechar devolveria a tela ao estado de sucesso
      // e o texto se perderia sem que ninguém tivesse gravado nada.
      toast.error(t("Não consegui salvar o próximo passo. Tente de novo."));
    } finally {
      setSalvando(false);
    }
  }

  if (!aberto) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="mt-1.5 h-7 text-xs"
        data-testid="marcar-proximo-passo"
        onClick={() => setAberto(true)}
      >
        {t("Marcar próximo passo")}
      </Button>
    );
  }

  return (
    <div className="mt-1.5 space-y-1.5">
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void salvar();
          if (e.key === "Escape") setAberto(false);
        }}
        maxLength={500}
        placeholder={t("O que acontece a seguir?")}
        aria-label={t("Próximo passo desta demanda")}
        data-testid="campo-proximo-passo"
        // 16px no celular (porte do #3191): com menos, o iPhone amplia a página no foco.
        className="w-full rounded-md border border-input bg-background px-2 py-1 text-base focus:outline-hidden focus:ring-1 focus:ring-ring md:text-sm"
      />
      <div className="flex gap-1.5">
        <Button
          size="sm"
          className="h-7 text-xs"
          disabled={salvando || texto.trim().length < 3}
          data-testid="salvar-proximo-passo"
          onClick={() => void salvar()}
        >
          {salvando ? t("Salvando…") : t("Salvar")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => setAberto(false)}
        >
          {t("Cancelar")}
        </Button>
      </div>
    </div>
  );
}

function formatMoney(cents: number | null, currency: string | null): string {
  if (cents == null) return "—";
  const cur = currency ?? "BRL";
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: cur }).format(
      cents / 100,
    );
  } catch {
    return `${(cents / 100).toFixed(2)} ${cur}`;
  }
}

function shortDate(iso: string, locale: Locale): string {
  return format(new Date(iso), "dd/MM/yy HH:mm", { locale: locale });
}

/**
 * O que cada seção mostra quando não tem lista para mostrar.
 *
 * Peça única porque são TRÊS seções tomando a MESMA decisão — e foi por essa
 * decisão viver repetida em três lugares que as três mentiam juntas.
 *
 * Fora do componente de propósito: declarada dentro do corpo, ela vira um tipo
 * novo a cada render e o React remonta a peça inteira. O linter reprovou, com
 * razão — e eu tinha notado o cheiro e seguido em frente.
 *
 * Erro sem saída também é beco, por isso o botão.
 */
function SemLista({
  vazio,
  erro,
  onTentarDeNovo,
}: {
  vazio: string;
  erro: boolean;
  onTentarDeNovo: () => void;
}) {
  const t = useT();
  if (!erro) return <p className="mt-2 text-xs text-muted-foreground">{t(vazio)}</p>;
  return (
    <div className="mt-2 space-y-1">
      <p className="text-xs text-error-fg">{t("Não consegui ler estes dados.")}</p>
      <Button size="sm" variant="outline" onClick={onTentarDeNovo}>
        {t("Tentar de novo")}
      </Button>
    </div>
  );
}

/**
 * Só os campos do funil, no lugar onde a conversa acontece.
 *
 * Título, valor e tags já têm casa no dossiê. Quem atende descobre o dado
 * customizado (CPF, plano, endereço) aqui — e tinha de ir no Kanban gravar.
 */
/**
 * O banco guarda `open`/`won`/`lost`; a tela mostrava a palavra crua (#943).
 *
 * ⚠️ NÃO troque "Ganho"/"Perdido" por `crm_pipelines.vocabulary` sem antes
 * mudar o que essa coluna guarda. O DEFAULT dela é o de e-commerce (`won:
 * Pago`, `lost: Cancelado`, supabase/baseline.sql) e nenhum caminho normal a
 * reescreve: o onboarding troca só as ETAPAS pelo quadro do ramo
 * (`fn_aplicar_quadro_do_onboarding` atualiza nome e slug do funil), e
 * `POST /api/v1/pipelines` não a preenche — quem escreve é só a tela Etapas do
 * funil, à mão. Lida daqui, ela faria uma clínica recém-instalada ver "Pago"
 * ao lado de "Consulta marcada". Guardado em
 * tests/unit/inbox-leads-recentes-com-funil.test.tsx.
 */
const STATUS_DO_LEAD: Record<string, string> = { open: "Aberto", won: "Ganho", lost: "Perdido" };

/** "Funil · Etapa" — sem isto dois leads de mesmo título ficam idênticos (#943). */
function ondeEstaOLead(l: LeadRow): string {
  return [l.funil_nome, l.etapa_nome].filter(Boolean).join(" · ");
}

/**
 * `line-clamp-2`, não `truncate` — e a diferença não depende de medir pixel.
 *
 * `truncate` corta numa linha só, e corte de texto some pela DIREITA: a metade
 * perdida é sempre a ETAPA, que é justamente a que diz onde o negócio está.
 * "Funil de Vendas Consultivas B2B · Proposta enviada" nesta coluna de 296px
 * viraria "Funil de Vendas Consul…" — o operador lê o funil, que ele já sabia,
 * e perde a etapa, que é o dado novo. A medida por ferramenta diria a partir de
 * QUE largura isso acontece; não muda QUAL metade morre, que é o defeito.
 *
 * Duas linhas dobram o orçamento sem mexer no texto (mesmo uso que
 * `Composer.tsx:259` e `MessageBubble.tsx:193` já fazem), e o `title` devolve a
 * frase inteira no hover para o resto — com o nome do funil cortado não há
 * outro lugar na tela onde lê-lo.
 *
 * ⚠️ NÃO medido: a largura em que a segunda linha também estoura, e o
 * comportamento em tela de celular (onde não há hover). Fica para quem rodar a
 * spec de tela com `getBoundingClientRect`.
 */
const CLASSES_DE_ONDE_ESTA = "line-clamp-2 text-muted-foreground";

/** A seção "Vendas" do negócio ativo no painel do Inbox. */
function VendasDoInbox({
  lead,
  somenteLeitura,
  aoMudar,
}: {
  lead: LeadRow;
  somenteLeitura: boolean;
  aoMudar: () => void;
}) {
  const t = useT();
  return (
    <div className="mt-3" data-testid="inbox-vendas">
      <h4 className="mb-1 text-xs font-semibold text-text">{t("Vendas")}</h4>
      <VendasDoNegocio
        key={lead.id}
        leadId={lead.id}
        titulo={lead.title}
        moeda={(lead.currency ?? MOEDA_PADRAO).toUpperCase()}
        somenteLeitura={somenteLeitura}
        aoMudar={aoMudar}
      />
    </div>
  );
}

function InboxLeadEditor({
  leads,
  selecionadoId,
  onSelecionar,
  onSalvo,
}: {
  leads: LeadRow[];
  selecionadoId: string | null;
  onSelecionar: (id: string) => void;
  onSalvo: () => void;
}) {
  const t = useT();
  const ativo = leads.find((l) => l.id === selecionadoId) ?? leads[0]!;
  const status = (l: LeadRow) => t(STATUS_DO_LEAD[l.status] ?? l.status);

  return (
    <div className="mt-2 space-y-2">
      {leads.length > 1 && (
        <ul className="space-y-1">
          {leads.map((l) => {
            const marcado = l.id === ativo.id;
            return (
              <li key={l.id}>
                <button
                  type="button"
                  data-testid={`inbox-lead-${l.id}`}
                  aria-pressed={marcado}
                  onClick={() => onSelecionar(l.id)}
                  className={cn(
                    "w-full rounded-md border p-2 text-left text-xs",
                    marcado ? "border-accent bg-accent/10" : "border-border",
                  )}
                >
                  <div className="truncate font-medium">{l.title}</div>
                  <div className={CLASSES_DE_ONDE_ESTA} title={ondeEstaOLead(l)}>
                    {ondeEstaOLead(l)}
                  </div>
                  <div className="text-muted-foreground">
                    {status(l)} · {formatMoney(l.value_cents, l.currency)}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {leads.length === 1 && (
        <div data-testid="inbox-lead-unico" className="text-xs text-muted-foreground">
          <p>{ativo.title} · {status(ativo)}</p>
          <p className={CLASSES_DE_ONDE_ESTA} title={ondeEstaOLead(ativo)}>
            {ondeEstaOLead(ativo)}
          </p>
        </div>
      )}
      <EtapaDoNegocio key={`etapa-${ativo.id}`} lead={ativo} onMovido={onSalvo} />
      <AcoesDoNegocio key={`acoes-${ativo.id}`} lead={ativo} onPronto={onSalvo} />
      <CamposDoFunil
        key={ativo.id}
        leadId={ativo.id}
        pipelineId={ativo.pipeline_id}
        fieldDefs={ativo.field_defs ?? []}
        valores={ativo.custom_fields ?? {}}
        onSalvo={onSalvo}
      />
    </div>
  );
}

/**
 * Mover o negócio de etapa SEM sair da conversa — ex.: passar a "Pedido
 * confirmado" quando o cliente confirma pelo WhatsApp. Antes só dava pelo quadro
 * do funil: quem atendia tinha de sair da conversa, achar o card e arrastá-lo.
 *
 * Usa o MESMO caminho do "Mover para…" do quadro (`/api/v1/leads/bulk`, que
 * posiciona o card no banco e emite atividade, evento e auditoria), então a
 * etapa que avisa na Central avisa igual. Etapa de PERDA fica de fora: ela pede
 * o motivo, e esse diálogo mora no quadro.
 */
function EtapaDoNegocio({ lead, onMovido }: { lead: LeadRow; onMovido: () => void }) {
  const t = useT();
  const mover = useBulkAction(lead.pipeline_id);
  const etapas = (lead.etapas_do_funil ?? []).filter((e) => !e.is_lost || e.id === lead.stage_id);
  if (!lead.stage_id || etapas.length === 0) return null;

  async function escolher(stageId: string) {
    if (stageId === lead.stage_id) return;
    try {
      await mover.mutateAsync({ action: "move", lead_ids: [lead.id], params: { stage_id: stageId } });
      toast.success(t("Etapa atualizada."));
      onMovido();
    } catch {
      // o hook já mostrou o erro
    }
  }

  return (
    <div className="space-y-1" data-testid="inbox-etapa-do-negocio">
      <label className="block text-xs font-medium text-text" htmlFor={`etapa-${lead.id}`}>
        {t("Etapa do funil")}
      </label>
      <Select value={lead.stage_id} onValueChange={(v) => void escolher(v)} disabled={mover.isPending}>
        <SelectTrigger id={`etapa-${lead.id}`} className="h-8 w-full" data-testid="inbox-etapa-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {etapas.map((e) => (
            <SelectItem key={e.id} value={e.id}>
              {e.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * Fechar o negócio SEM sair da conversa: "Ganhou" leva à etapa de ganho do funil
 * pelo mesmo caminho do "Mover para…" do quadro; "Perdeu" abre o MESMO diálogo
 * do quadro, que pede o motivo (o banco recusa perda sem motivo). Só para negócio
 * aberto — fechado se reabre movendo a etapa acima.
 */
function AcoesDoNegocio({ lead, onPronto }: { lead: LeadRow; onPronto: () => void }) {
  const t = useT();
  const mover = useBulkAction(lead.pipeline_id);
  const [perdendo, setPerdendo] = useState(false);
  const etapaDeGanho = (lead.etapas_do_funil ?? []).find((e) => e.is_won);
  if (lead.status !== "open") return null;

  async function ganhou() {
    if (!etapaDeGanho) return;
    try {
      await mover.mutateAsync({ action: "move", lead_ids: [lead.id], params: { stage_id: etapaDeGanho.id } });
      toast.success(t("Negócio marcado como ganho."));
      onPronto();
    } catch {
      // o hook já mostrou o erro
    }
  }

  return (
    <div className="flex flex-wrap gap-2" data-testid="inbox-acoes-do-negocio">
      {etapaDeGanho && (
        <Button size="sm" className="h-8 flex-1" disabled={mover.isPending} onClick={() => void ganhou()}>
          {t("Ganhou")}
        </Button>
      )}
      <Button size="sm" variant="outline" className="h-8 flex-1" onClick={() => setPerdendo(true)}>
        {t("Perdeu")}
      </Button>
      {perdendo && (
        <LoseLeadDialog
          open
          onOpenChange={(aberto) => {
            setPerdendo(aberto);
            if (!aberto) onPronto();
          }}
          leadId={lead.id}
          pipelineId={lead.pipeline_id}
          motivosDoFunil={lead.motivos_de_perda}
        />
      )}
    </div>
  );
}

/**
 * Até quantos campos o formulário já nasce aberto. Com poucos, a linha fechada
 * esconderia dois ou três campos e cobraria um clique para nada; com muitos,
 * abertos eles tomam a coluna: 26 campos de prova, um embaixo do outro, medem
 * 2.110 px numa coluna de 296.
 */
const CAMPOS_ABERTOS_ATE = 4;

/** Quantas atividades o painel mostra antes do "Ver mais" (a rota devolve até 12). */
const ATIVIDADES_A_VISTA = 3;

function CamposDoFunil({
  leadId,
  pipelineId,
  fieldDefs,
  valores,
  onSalvo,
}: {
  leadId: string;
  pipelineId: string;
  fieldDefs: CustomFieldDef[];
  valores: Record<string, unknown>;
  onSalvo: () => void;
}) {
  const t = useT();
  const edit = useEditLead(pipelineId);
  const [customFields, setCustomFields] = useState(valores);
  // A régua do diff: o valor carregado quando o painel abriu. Só o que a pessoa
  // mudar daqui viaja — reenviar o objeto inteiro desfazia o que a IA ou um
  // colega gravou com o painel aberto (porte do original 4bf4202ca).
  const [camposCarregados, setCamposCarregados] = useState(valores);

  if (fieldDefs.length === 0) {
    return <p className="text-xs text-muted-foreground">{t("Este funil não tem campos extras.")}</p>;
  }

  async function salvar() {
    try {
      await edit.mutateAsync({
        leadId,
        patch: { custom_fields: soChavesAlteradas(camposCarregados, customFields) },
      });
      // O que acabou de gravar vira a nova régua do próximo salvamento.
      setCamposCarregados({ ...customFields });
      toast.success(t("Campos atualizados"));
      onSalvo();
    } catch {
      // toast already shown
    }
  }

  // A conta olha o que a pessoa VÊ: campo escondido pela condição não é campo por preencher.
  const visiveis = camposVisiveis(fieldDefs, customFields);
  const preenchidos = visiveis.filter((campo) => presente(customFields[campo.key])).length;
  // Fechado, o formulário segue montado com o que foi digitado. Sem este aviso
  // daria para digitar, fechar e ir embora achando que gravou.
  const naoSalvo = Object.keys(soChavesAlteradas(camposCarregados, customFields)).length > 0;

  return (
    <Sanfona
      data-testid="inbox-campos-do-funil"
      abertaDeInicio={fieldDefs.length <= CAMPOS_ABERTOS_ATE}
      classeDoConteudo="space-y-3 px-3 pb-3"
      // A coluna tem 296 px e a linha, 224: com o respiro e a letra de página
      // inteira a conta ("9 de 26 preenchidos") descia para a segunda linha.
      classeDoResumo="min-h-8 gap-2 px-3 py-2 text-xs pointer-coarse:min-h-11"
      titulo={
        <span className="flex flex-wrap items-baseline gap-x-1.5">
          {t("Campos")}
          {/* Os números ficam FORA do `t()`: frase montada não casa chave do dicionário. */}
          <span className="text-xs font-normal text-muted-foreground">
            {preenchidos} {t("de")} {visiveis.length} {t("preenchidos")}
          </span>
          {/* A região fica na tela mesmo vazia: leitor de tela só anuncia o
              texto que ENTRA numa região viva que já existia. */}
          <span aria-live="polite" className="text-xs font-medium text-warning-fg">
            {naoSalvo ? t("não salvo") : null}
          </span>
        </span>
      }
    >
      <CustomFieldsEditor
        fields={fieldDefs}
        value={customFields}
        onChange={setCustomFields}
        mode="lead"
        className="gap-3 md:grid-cols-1"
      />
      {/* Sem `h-7`: ele vencia a altura de toque do botão pequeno e o Salvar
          media 28 px na folha do celular. */}
      <Button size="sm" className="w-full" disabled={edit.isPending} onClick={() => void salvar()}>
        {edit.isPending ? t("Salvando…") : t("Salvar")}
      </Button>
    </Sanfona>
  );
}

/**
 * A Atividade mostra só o começo (varredura visual de 01/12: os 12 cartões
 * abertos eram um quarto da altura do painel). O que responde "o que acabou de
 * acontecer aqui?" são os últimos; o resto fica a um clique.
 *
 * Quem troca de contato recomeça do começo: o painel monta esta peça com o
 * contato na `key`.
 */
function AtividadesDoContato({ activities, localeDaData }: { activities: ActivityRow[]; localeDaData: Locale }) {
  const t = useT();
  const [todas, setTodas] = useState(false);
  const primeiraQueEntrou = useRef<HTMLLIElement | null>(null);
  // O botão some quando tudo aparece: sem levar o foco para a primeira linha
  // nova, quem navega pelo teclado ficaria sem lugar na tela.
  useEffect(() => {
    if (todas) primeiraQueEntrou.current?.focus();
  }, [todas]);
  const aVista = todas ? activities : activities.slice(0, ATIVIDADES_A_VISTA);

  return (
    <>
      <ul className="mt-2 space-y-1.5">
        {aVista.map((a, i) => (
          <li
            key={a.id}
            ref={i === ATIVIDADES_A_VISTA ? primeiraQueEntrou : undefined}
            tabIndex={i === ATIVIDADES_A_VISTA ? -1 : undefined}
            className="rounded-md border border-border p-2 text-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* Rótulo do vocabulário único (activity-vocabulary), nunca o
                tipo cru: a tela e o banco divergiram justamente por manter
                duas listas. Marcador por ator, forma e não cor (§5). */}
            <div className="flex items-center gap-1.5 font-medium">
              <span
                className={cn(
                  "h-2 w-2 shrink-0",
                  actorShape(a.actor_kind) === "filled" && "rounded-full bg-accent",
                  actorShape(a.actor_kind) === "ring" &&
                    "rounded-full border border-accent bg-surface",
                  actorShape(a.actor_kind) === "dashed" &&
                    "rounded-full border border-dashed border-border-strong",
                )}
                aria-hidden
              />
              {t(activityLabel(a.type, a.payload))}
            </div>
            {a.reason && <div className="mt-0.5 truncate text-muted-foreground">{t(a.reason)}</div>}
            <div className="text-muted-foreground">
              {a.performed_by_name ?? t(actorLabel(a.actor_kind))} · {shortDate(a.performed_at, localeDaData)}
            </div>
          </li>
        ))}
      </ul>
      {activities.length > aVista.length && (
        <div className="mt-2 flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setTodas(true)}>
            {t("Ver mais")} {activities.length - aVista.length}
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * O CONTROLE DE RECOLHER O PAINEL INTEIRO (porte do original #3043).
 *
 * Mesmo ícone e mesmo verbo do recolher do menu da esquerda
 * (`components/shell/Sidebar.tsx`): `CaretDoubleLeft` recolhe,
 * `CaretDoubleRight` expande, "Recolher"/"Expandir" no rótulo. O que muda é o
 * ALVO na frase: são dois recolhedores na mesma tela, e um leitor de tela que
 * ouvisse "Recolher" nos dois não saberia qual.
 */
function BotaoDeRecolherDoPainel({ recolhido, onAlternar }: { recolhido: boolean; onAlternar: () => void }) {
  const t = useT();
  const rotulo = recolhido ? t("Expandir painel do contato") : t("Recolher painel do contato");
  return (
    <button
      type="button"
      onClick={onAlternar}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground",
        "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-inset",
        // Recolhido é o padrão desde 18/11/2026, então o trilho é a PORTA da
        // ficha e não pode ser só um ícone: a palavra "Contato" em pé diz o
        // que abre (e está dentro do rótulo, para quem fala com o leitor de
        // tela). Ocupa a largura toda do trilho: 44px, alvo de dedo.
        recolhido ? "w-11 flex-col gap-2 py-3" : "size-8 pointer-coarse:size-11",
      )}
      aria-label={rotulo}
      aria-expanded={!recolhido}
      title={rotulo}
      data-testid="inbox-recolher-painel"
    >
      {recolhido ? <CaretDoubleRight size={16} aria-hidden /> : <CaretDoubleLeft size={16} aria-hidden />}
      {recolhido && (
        <span className="text-xs font-medium [writing-mode:vertical-rl]">
          {t("Contato")}
        </span>
      )}
    </button>
  );
}

export function CRMSidePanel({ conversation, recolhido = false, onAlternarRecolhido }: Props) {
  // RECOLHIDO (porte do #3043): só o trilho, com a porta de volta. Sem o
  // controle (o `Sheet` do celular) o trilho não teria saída, então ali o
  // painel desenha inteiro, como sempre.
  //
  // O trilho fica AQUI, antes de montar o painel, e não dentro dele: recolhido
  // é o padrão desde 18/11/2026, e o painel montado buscava o resumo do contato
  // a cada conversa e gravava na auditoria que a ficha foi aberta, com ninguém
  // vendo a ficha (a mesma classe do item 36 da auditoria de 17/11).
  if (recolhido && onAlternarRecolhido) {
    return (
      <aside
        // O fio da borda como sombra interna, não `border-l`: a borda comeria
        // 1px dos 44px do trilho e o botão não caberia inteiro.
        className="flex h-full flex-col items-center bg-surface py-2 shadow-[inset_1px_0_0_var(--border)]"
        data-testid="inbox-painel-recolhido"
      >
        <BotaoDeRecolherDoPainel recolhido onAlternar={onAlternarRecolhido} />
      </aside>
    );
  }
  return <PainelDoContato conversation={conversation} onAlternarRecolhido={onAlternarRecolhido} />;
}

function PainelDoContato({ conversation, onAlternarRecolhido }: Omit<Props, "recolhido">) {
  const { user, activeOrg } = useAuth();
  const readonly = user.support?.access_mode === "support_readonly";
  // O piso de `/api/v1/vendas` (registrar e apagar): `agent`+, como
  // `usePermission("vendas.registrar")`, lido do mesmo `useAuth` do painel.
  const podeRegistrarVenda =
    (user.is_platform_admin && !user.support) || roleAtLeast(activeOrg?.role, "agent");
  const localeDaData = useLocaleDeData();
  const t = useT();
  const contact = conversation?.contacts ?? null;
  const contactId = contact?.id ?? null;
  const [desfechoDraft, setDesfechoDraft] = useState<DesfechoDraft | null>(null);
  const [demandasFixas, setDemandasFixas] = useState(false);
  const [demandasSobMouse, setDemandasSobMouse] = useState(false);
  const esperaDoMouse = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Cada conversa começa com as demandas recolhidas: fixar vale só para a
  // conversa em que a pessoa clicou.
  // A lacuna transitória (conversa `null` entre duas leituras da MESMA
  // conversa) não conta como troca: só um id diferente do último recolhe.
  const ultimaConversaDasDemandas = useRef<string | null>(null);
  useEffect(() => {
    const id = conversation?.id ?? null;
    if (!id) return;
    if (ultimaConversaDasDemandas.current !== null && ultimaConversaDasDemandas.current !== id) {
      setDemandasFixas(false);
      setDemandasSobMouse(false);
    }
    ultimaConversaDasDemandas.current = id;
  }, [conversation?.id]);
  useEffect(() => () => { if (esperaDoMouse.current) clearTimeout(esperaDoMouse.current); }, []);
  // A saída do filtro produz null enquanto o detalhe carrega. O rascunho não
  // some nessa lacuna; outra conversa/contato real o descarta, sem expô-lo.
  useEffect(() => {
    if (conversation && desfechoDraft && (conversation.id !== desfechoDraft.conversationId || contactId !== desfechoDraft.contactId)) setDesfechoDraft(null);
  }, [conversation, contactId, desfechoDraft]);


  const [leads, setLeads] = useState<LeadRow[] | null>(null);
  const [activities, setActivities] = useState<ActivityRow[] | null>(null);
  const [demandas, setDemandas] = useState<DemandaRow[] | null>(null);
  const [fatos, setFatos] = useState<Array<{ id: string; headline: string; body: string }>>([]);
  const [historico, setHistorico] = useState<Array<{ id: string; desfecho: string; fechada_em: string }>>([]);
  const [summaryContactId, setSummaryContactId] = useState<string | null>(null);
  // Ref, e não o estado acima: o efeito recarrega a cada troca de comando, e a
  // recarga do MESMO contato não é "abrir a ficha" (lib/audit/releitura.ts).
  const resumoCarregadoDe = useRef<string | null>(null);
  /**
   * O TERCEIRO ESTADO. Antes existiam dois — carregando e "tem N itens" — e a
   * falha era traduzida para lista vazia, virando "Sem leads.": uma afirmação
   * sobre o NEGÓCIO feita em cima de um erro de leitura. Distinguir "não tem"
   * de "não consegui ler" é a diferença entre informar e mentir.
   */
  const [erro, setErro] = useState(false);
  /**
   * A RELEITURA QUE FALHA NÃO APAGA A LEITURA QUE DEU CERTO.
   *
   * O efeito abaixo relê o resumo por motivos que NÃO trocam de contato
   * (mensagem nova, troca de responsável, pausa do robô, "Tentar de novo").
   * Com a REST lenta essa releitura estoura, e o `catch` zerava todas as
   * seções: o dado que estava na mão de quem atende ia embora e cada bloco
   * virava "Não consegui ler estes dados.". `desatualizado` mantém a última
   * leitura DESTE contato e avisa que ela é velha. `erro` segue sendo o único
   * caso sem nada a mostrar.
   *
   * Portado do projeto original (DeskcommCRM, PR #5691 de webtecnica).
   */
  const [desatualizado, setDesatualizado] = useState(false);
  /**
   * De quem é o dado que está NA TELA agora. Não é `resumoCarregadoDe`: aquele
   * sobrevive à lacuna sem contato (o painel apaga as seções, mas a volta à
   * mesma pessoa não deve virar nova linha de auditoria) e à falha que apaga.
   * Este morre nos dois casos, senão o aviso de "leitura anterior" cairia
   * sobre seções vazias. Ref, e não estado: é lido no `catch` do efeito, e como
   * dependência faria o efeito reler só porque a leitura terminou.
   */
  const contatoNaTela = useRef<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [leadDialogOpen, setLeadDialogOpen] = useState(false);
  const [leadAtivoId, setLeadAtivoId] = useState<string | null>(null);
  const defaultPipeline = useDefaultPipeline(leadDialogOpen);

  useEffect(() => {
    if (leadDialogOpen && defaultPipeline.isError) {
      toast.error(t("Nenhum funil configurado nesta organização."));
      setLeadDialogOpen(false);
    }
  }, [leadDialogOpen, defaultPipeline.isError, t]);

  useEffect(() => {
    if (!contactId) {
      setLeads(null);
      setActivities(null);
      setDemandas(null);
      setFatos([]); setHistorico([]);
      setLeadAtivoId(null);
      contatoNaTela.current = null;
      setDesatualizado(false);
      return;
    }
    let cancelled = false;

    setErro(false);
    setDesatualizado(false);

    // Pela ROTA, não pelo cliente de navegador: o cookie de sessão é httpOnly,
    // então o supabase-js do browser não vê a sessão e consultava como `anon`
    // (medido: role=anon com gerente logado). Ver o cabeçalho da rota.
    async function load() {
      try {
        const r = await apiClient.get<{
          data: {
            leads: LeadRow[];
            activities: ActivityRow[];
            demandas: DemandaRow[];
            fatos?: Array<{ id: string; headline: string; body: string }>;
            historico?: Array<{ id: string; desfecho: string; fechada_em: string }>;
          };
        }>(
          `/api/v1/contacts/${contactId}/crm-summary?${marcarReleitura(new URLSearchParams(), resumoCarregadoDe.current === contactId)}`,
        );
        if (cancelled) return;
        resumoCarregadoDe.current = contactId;
        contatoNaTela.current = contactId;
        setSummaryContactId(contactId);
        setLeads(r.data.leads);
        setActivities(r.data.activities);
        // `?? []` e não `?? null`: aqui a leitura DEU CERTO. Cair em `null`
        // faria a lista vazia se disfarçar do terceiro estado e o painel
        // mostraria esqueleto para sempre num contato sem demanda aberta —
        // que é o caso saudável.
        setDemandas(r.data.demandas ?? []);
        setFatos(r.data.fatos ?? []); setHistorico(r.data.historico ?? []);
      } catch {
        if (cancelled) return;
        // Releitura do MESMO contato: o que está na tela é dele e veio de uma
        // leitura que deu certo. Mantém e avisa.
        if (contatoNaTela.current === contactId) {
          setDesatualizado(true);
          return;
        }
        // Falha NÃO vira lista vazia. Os dados ficam `null` e o painel diz que
        // não conseguiu ler — nunca que não há. Sem leitura anterior deste
        // contato, apagar é o certo: é o que impede o CRM de um cliente de
        // aparecer na conversa de outro.
        contatoNaTela.current = null;
        setErro(true);
        setLeads(null);
        setActivities(null);
        setDemandas(null);
        setFatos([]); setHistorico([]);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
    // AS DUAS DEPS NOVAS SÃO O REFETCH DA TROCA DE COMANDO.
    //
    // Este painel não usa react-query: ele busca num `useEffect` e guarda em
    // `useState`, então `invalidateQueries` não o alcança — e os hooks de
    // claim/transfer/release/pausar invalidam só as chaves de conversa. Resultado
    // medido: as quatro atividades novas ("Assumiu a conversa" e irmãs) nasciam no
    // banco e a seção "Atividade" ao lado NUNCA as mostrava, porque `contactId` não
    // muda quando o dono muda e o painel fica montado o tempo todo.
    //
    // Depender do DADO que muda é mais honesto que um contador de invalidação:
    // `assigned_to_user_id` cobre assumir/transferir/liberar e `bot_silenced_until`
    // cobre pausar e devolver — que são exatamente os quatro gestos que geram linha.
  }, [contactId, tentativa, conversation?.assigned_to_user_id, conversation?.bot_silenced_until, conversation?.service_revision, conversation?.current_demanda_id]);

  // Recarrega o resumo pelo MESMO caminho do "Tentar de novo": o efeito depende
  // de `tentativa`, então a demanda recém-marcada volta do servidor em vez de
  // ser apagada da lista no cliente. Sumir no otimismo esconderia uma escrita
  // que falhou depois — e escrita que parece ter dado certo é o defeito que
  // esta tela inteira combate.
  const recarregar = useCallback(() => setTentativa((n) => n + 1), []);

  const tags = contact?.tags ?? [];
  const displayName = rotuloDoContato(contact, t);
  const desfechoEmCurso = Boolean(conversation && desfechoDraft?.conversationId === conversation.id);
  const demandasVisiveis = demandasFixas || demandasSobMouse || desfechoEmCurso;

  // `erro` PRIMEIRO, e não é detalhe: as três listas voltam a `null` quando a
  // leitura falha, e este derivado lê `null` como "ainda não chegou". Sem esta
  // guarda o painel mostraria esqueleto para sempre e o estado de falha nunca
  // apareceria — o mesmo colapso de significados que criou o defeito original,
  // só que trocando "erro→vazio" por "erro→carregando".
  const sectionsLoading = useMemo(
    () =>
      !erro &&
      (summaryContactId !== contactId || (leads === null && activities === null && demandas === null)),
    [erro, summaryContactId, contactId, leads, activities, demandas],
  );

  if (!conversation) {
    return (
      <aside className="relative flex h-full items-center justify-center border-l border-border p-4 text-center text-xs text-muted-foreground">
        {onAlternarRecolhido && (
          <div className="absolute top-2 right-2">
            <BotaoDeRecolherDoPainel recolhido={false} onAlternar={onAlternarRecolhido} />
          </div>
        )}
        {t("Selecione uma conversa para ver detalhes do contato.")}
      </aside>
    );
  }

  return (
    // `*:shrink-0`: coluna flex que ROLA não pode encolher os filhos. O conteúdo
    // passa da altura do painel, e sem isto o navegador tirava a diferença de
    // quem podia ceder: "Marcar consulta" ficava com 20px de altura em vez de
    // 40 (medido em produção, 01/12/2026).
    <aside className="flex h-full flex-col gap-4 overflow-y-auto border-l border-border bg-surface p-4 *:shrink-0">
      {/* O controle de recolher, no alto (porte do #3043). `sticky` para não
          rolar junto com o conteúdo; `-mx-4 -mt-4` encostam a faixa nas bordas
          cancelando o padding do <aside>. O `-top-4` é o par do `-mt-4`: o
          `sticky` mede a partir de DENTRO do padding, então com `top-0` a faixa
          descia 16px, colava no botão de baixo e o conteúdo rolado aparecia por
          cima dela. */}
      {onAlternarRecolhido && (
        <div className="sticky -top-4 z-10 -mx-4 -mt-4 flex shrink-0 justify-end border-b border-border bg-surface px-2 py-1">
          <BotaoDeRecolherDoPainel recolhido={false} onAlternar={onAlternarRecolhido} />
        </div>
      )}
      {/* A AÇÃO PRINCIPAL NUMA CLÍNICA, NO TOPO (item 211 da auditoria de 17/11):
          era um link sublinhado pequeno no meio do cartão do contato. */}
      {contactId && (
        <Button asChild className="w-full">
          <Link href={`/app/agenda?contato=${contactId}&conversa=${conversation.id}`}>
            <CalendarPlus size={16} className="mr-1.5" weight="regular" aria-hidden />
            {t("Marcar consulta")}
          </Link>
        </Button>
      )}
      {/* O aviso da releitura que falhou: `role="status"`, e não `alert`,
          porque convive com o conteúdo em vez de substituí-lo. O botão relê
          pelo mesmo caminho do "Tentar de novo" das seções. */}
      {desatualizado && (
        <div
          data-testid="painel-desatualizado"
          role="status"
          aria-live="polite"
          className="flex flex-col gap-1 rounded-md border border-warning-border bg-warning-bg/40 p-2 text-xs"
        >
          <p className="text-foreground">
            {t("A última leitura deste contato falhou. Os dados abaixo são da leitura anterior.")}
          </p>
          <Button size="sm" variant="outline" className="mt-1 self-start" onClick={recarregar}>
            {t("Tentar de novo")}
          </Button>
        </div>
      )}
      {/* RECOLHIDA por padrão (pedido da clínica, 22/10): abre quando o mouse
          PARA sobre o título (300 ms) e fecha ao sair da seção; o clique no
          título abre e fecha de verdade. Fica aberta enquanto houver um
          desfecho sendo escrito, para o formulário não sumir. Sem abrir por
          foco: o foco do próprio clique a prendia aberta (relato de 23/10). */}
      <section
        data-testid="inbox-demandas"
        onMouseLeave={() => {
          if (esperaDoMouse.current) clearTimeout(esperaDoMouse.current);
          setDemandasSobMouse(false);
        }}
      >
        <h3 className="text-xs font-semibold text-text">
          <button
            type="button"
            aria-expanded={demandasVisiveis}
            aria-controls="inbox-demandas-lista"
            onMouseEnter={() => {
              if (esperaDoMouse.current) clearTimeout(esperaDoMouse.current);
              esperaDoMouse.current = setTimeout(() => setDemandasSobMouse(true), 300);
            }}
            onClick={() => {
              if (esperaDoMouse.current) clearTimeout(esperaDoMouse.current);
              const abrir = !demandasVisiveis;
              setDemandasFixas(abrir);
              setDemandasSobMouse(false);
            }}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <span>
              {t("Demandas abertas")}
              {demandas && demandas.length > 0 ? ` (${demandas.length})` : ""}
              {demandas?.some((d) => !d.proximo_passo) ? ` · ${t("sem próximo passo")}` : ""}
            </span>
            <span aria-hidden className="text-muted-foreground">{demandasVisiveis ? "▴" : "▾"}</span>
          </button>
        </h3>
        {/* `hidden` em vez de desmontar: o rascunho de próximo passo e de
            desfecho sobrevive ao recolher. */}
        <div id="inbox-demandas-lista" hidden={!demandasVisiveis}>
        {sectionsLoading ? (
          <Skeleton className="mt-2 h-14 w-full" />
        ) : demandas && demandas.length > 0 ? (
          <ul className="mt-2 space-y-1.5">
            {demandas.map((d) => {
              const semPasso = !d.proximo_passo;
              return (
                <li
                  key={d.id}
                  data-testid={semPasso ? "demanda-sem-proximo-passo" : "demanda-com-proximo-passo"}
                  className={cn(
                    "rounded-md border p-2 text-xs",
                    semPasso ? "border-warning-border bg-warning-bg/40" : "border-border",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">
                      {t(ESTADO_LEGIVEL[d.estado] ?? d.estado)}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {t("há")} {horasDesde(d.aberta_em)}h
                    </span>
                  </div>
                  {/* O invariante 4 na frase, não só na cor: quem enxerga mal
                      cor precisa ler a mesma informação. */}
                  <div className={cn("mt-0.5", semPasso ? "font-medium" : "text-muted-foreground")}>
                    {d.proximo_passo ?? t("Sem próximo passo definido")}
                  </div>
                  {/* A SAÍDA. Sem ela esta seção só denunciava: o atendente via o
                      vazamento e tinha de sair da tela para resolver — peça que
                      só recebe é ilha pelo invariante 1, e foi o gate dos mapas
                      de arquitetura que apontou isso. */}
                  {d.id === conversation.current_demanda_id && <Badge variant="outline">{t("Demanda vigente neste canal")}</Badge>}
                  {!readonly && <EncerrarDemanda
                    draft={desfechoDraft?.conversationId === conversation.id && desfechoDraft.contactId === contactId && desfechoDraft.demandaId === d.id ? desfechoDraft : null}
                    onAbrir={() => { if (contactId) setDesfechoDraft({ conversationId: conversation.id, contactId, demandaId: d.id, revision: d.revision, desfecho: "resolvida", salvando: false }); }}
                    onAlterar={(patch) => setDesfechoDraft((current) => current?.conversationId === conversation.id && current.contactId === contactId && current.demandaId === d.id ? { ...current, ...patch } : current)}
                    onFechar={() => setDesfechoDraft((current) => current?.conversationId === conversation.id && current.contactId === contactId && current.demandaId === d.id ? null : current)}
                    onPronto={recarregar}
                  />}
                  {semPasso && !readonly ? <MarcarProximoPasso demandaId={d.id} onPronto={recarregar} /> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <SemLista
            vazio="Nenhuma demanda aberta."
            erro={erro}
            onTentarDeNovo={() => setTentativa((n) => n + 1)}
          />
        )}
        </div>
      </section>

      {/* O COMBINADO DO ATENDIMENTO (porte do upstream #2842): a tarefa nasce
          aqui, presa ao contato e ao negócio ativo, sem sair do Inbox. */}
      {contactId && (
        <TarefasDoAtendimento
          contactId={contactId}
          leadId={leadAtivoId ?? leads?.[0]?.id ?? null}
          readonly={readonly}
        />
      )}

      {/* O NEGÓCIO LOGO DEPOIS DA DEMANDA. A demanda vem antes (a unidade é ela, cap. 5),
          e quando não há nenhuma ocupa uma linha só. O CRM é de vendas: quem abre a conversa precisa ver
          de cara em que etapa o paciente está e fechar o próximo passo (agendar,
          ganhou, perdeu) sem sair do Inbox. Memória, pedidos e atividade ficam
          recolhidos — continuam a um clique. */}
      <section data-testid="inbox-campos-lead" className="rounded-xl border border-border bg-surface p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-accent-hover">
          {t("Negócio")}
        </h3>
        {sectionsLoading ? (
          <Skeleton className="mt-2 h-14 w-full" />
        ) : leads && leads.length > 0 ? (
          <>
          <fieldset disabled={readonly}><InboxLeadEditor
            leads={leads}
            selecionadoId={leadAtivoId}
            onSelecionar={setLeadAtivoId}
            onSalvo={recarregar}
          /></fieldset>
          {/* As VENDAS do negócio ativo (porte do original #5087): registrar a
              compra daqui, sem sair da conversa. Mesma lista do negócio aberto
              no funil; registrar e apagar são `agent`+, o piso da rota. */}
          <VendasDoInbox
            lead={leads.find((l) => l.id === leadAtivoId) ?? leads[0]!}
            somenteLeitura={readonly || !podeRegistrarVenda}
            aoMudar={recarregar}
          />
          </>
        ) : (
          <SemLista vazio="Nenhum negócio aberto." erro={erro} onTentarDeNovo={() => setTentativa((n) => n + 1)} />
        )}
      </section>

      <section>
        <h3 className="text-xs font-semibold text-text">
          {t("Contato")}
        </h3>
        <Card className="mt-2 space-y-2 p-3 text-sm">
          <div className="font-medium">{displayName}</div>
          {contact?.phone_number && (
            <div className="text-muted-foreground">{telefoneLegivel(contact.phone_number)}</div>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tags.map((t) => (
                <ChipDeEtiqueta key={t} tag={t} className="h-5 px-1.5 text-xs" />
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={readonly || !contactId}
              aria-pressed={tagEditorOpen}
              onClick={() => setTagEditorOpen((v) => !v)}
            >
              <Tag size={12} className="mr-1" weight="regular" aria-hidden /> {t("Etiquetas do contato")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={readonly || !contactId || (leadDialogOpen && defaultPipeline.isLoading)}
              onClick={() => setLeadDialogOpen(true)}
            >
              <Users size={12} className="mr-1" weight="regular" aria-hidden />
              {leadDialogOpen && defaultPipeline.isLoading ? t("Carregando…") : t("Novo negócio")}
            </Button>
            {contactId && (
              <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                <Link href={`/app/contacts/${contactId}`}>
                  {t("Ver contato")}
                  <ArrowRight size={12} className="ml-1" weight="regular" aria-hidden />
                </Link>
              </Button>
            )}
          </div>
          {tagEditorOpen && contactId && <ContactTagsEditor contactId={contactId} orgId={conversation.organization_id} tags={tags} />}
        </Card>
      </section>

      {contactId && defaultPipeline.data && (
        <NewLeadDialog
          titulo={t("Novo negócio")}
          open={leadDialogOpen}
          onOpenChange={setLeadDialogOpen}
          pipelineId={defaultPipeline.data.pipeline.id}
          stages={defaultPipeline.data.stages}
          contactId={contactId}
          onCreated={() => {
            setLeadAtivoId(null);
            recarregar();
          }}
        />
      )}

      <Separator />

      {!readonly && <ConversationTagsEditor
        conversationId={conversation.id}
        orgId={conversation.organization_id}
        tags={conversation.tags ?? []}
      />}

      <Separator />

      {/* ANTES dos negócios de propósito (doutrina cap. 5): lead é o negócio,
          conversa é o canal, demanda é o que precisa acabar. Quem abre esta
          conversa está atendendo alguém que pediu alguma coisa — a primeira
          pergunta a responder é o que ainda está pendente, não quanto vale. */}


      <details data-testid="inbox-memoria" className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-text [&::-webkit-details-marker]:hidden">
          {t("Memória do contato")}
          <CaretDown size={12} className="text-text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <p className="mt-1 text-xs text-muted-foreground">{t("O que vale guardar sobre a pessoa, tirado das notas.")}</p>
        {!sectionsLoading && fatos.map((f) => <details key={f.id} className="mt-2 text-xs"><summary>{f.headline}</summary><p className="mt-1 whitespace-pre-wrap">{f.body}</p></details>)}
        {!sectionsLoading && fatos.length === 0 && <p className="mt-2 text-xs text-muted-foreground">{t("Nada guardado ainda.")}</p>}
        {!sectionsLoading && historico.length > 0 && <div className="mt-3 text-xs"><h4>{t("Histórico encerrado — sem tarefas pendentes")}</h4>{historico.map((h) => <p key={h.id}>{t(DESFECHO_LEGIVEL[h.desfecho] ?? h.desfecho)}{h.fechada_em ? ` · ${shortDate(h.fechada_em, localeDaData)}` : ""}</p>)}</div>}
      </details>

      <Separator />

      <details className="group" open data-testid="inbox-atividade">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-text [&::-webkit-details-marker]:hidden">
          {t("Atividade")}
          <CaretDown size={12} className="text-text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        {sectionsLoading ? (
          <Skeleton className="mt-2 h-14 w-full" />
        ) : activities && activities.length > 0 ? (
          <AtividadesDoContato key={contactId ?? ""} activities={activities} localeDaData={localeDaData} />
        ) : (
          <SemLista vazio="Sem atividade." erro={erro} onTentarDeNovo={() => setTentativa((n) => n + 1)} />
        )}
      </details>
    </aside>
  );
}
