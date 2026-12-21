"use client";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash, CaretUp, CaretDown } from "@/lib/ui/icons";
import { createAutomationRuleSchema, TRIGGER_EVENTS } from "@/lib/schemas/webhooks";
import {
  OPERADORES_SEM_VALOR,
  type ConditionNode,
  type ConditionOp,
  type Conditions,
} from "@/lib/automation/conditions";
import {
  useCreateAutomationRule,
  useUpdateAutomationRule,
  type AutomationRuleRow,
} from "@/hooks/webhooks/useAutomationRules";
import { useEtapasPorFunil } from "@/hooks/webhooks/useWebhookSources";
import {
  TRIGGER_LABELS,
  ACTION_LABELS,
  mensagemDoErroDaAutomacao,
  type TriggerEvent,
  type ActionType,
} from "./labels";
import { ActionConfigForm, defaultActionConfig, type ActionItem } from "./ActionConfigForm";
import { useT } from "@/hooks/i18n/useT";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule: AutomationRuleRow | null;
}

export type Op = ConditionOp;

interface ConditionRow {
  field: string;
  op: Op;
  value: string;
}

/**
 * Como o grupo do TOPO combina as condições (#2727). O motor guarda a lista
 * simples ou um grupo `{all:…}`/`{any:…}` do TOPO (a porta recusa aninhamento;
 * ver `conditionGroupSchema`); a tela expõe esse grupo e serializa
 * `todas` como a lista simples (o formato antigo, ≡ `all`) e `qualquer` como
 * `{any:[…]}`. Grupos ANINHADOS são do modelo/avaliador, não desta tela.
 */
type ModoDoGrupo = "todas" | "qualquer";

export interface CuratedField {
  value: string;
  label: string;
  op: Op;
  kind?: "stage";
  /**
   * O campo guarda uma LISTA (tags). Em lista, `contains` é pertinência — a tag
   * inteira, sem diferenciar caixa (decisão do dono, #956) —, e chamar isso de
   * "contém" na tela promete o que o motor não faz: quem lê "contém Google"
   * espera pegar `Google Ads`. O rótulo vira "tem a etiqueta" só nesses campos.
   */
  lista?: true;
}

const LEAD_FIELDS: CuratedField[] = [
  { value: "lead.title", label: "Nome do lead", op: "eq" },
  { value: "lead.tags", label: "Etiquetas do lead", op: "contains", lista: true },
  // utm_* entram pelo webhook em source_metadata (decisão da rota inbound),
  // não em custom_fields — o path aqui tem que apontar pra onde o dado mora.
  { value: "lead.source_metadata.utm_source", label: "Origem (utm_source)", op: "eq" },
];
const STAGE_FIELD: CuratedField = {
  value: "event.to_stage_id",
  label: "Etapa de destino",
  op: "eq",
  kind: "stage",
};
const MESSAGE_FIELDS: CuratedField[] = [
  { value: "event.body_preview", label: "Texto da mensagem", op: "contains" },
  { value: "contact.tags", label: "Etiquetas do contato", op: "contains", lista: true },
];
const CONTACT_FIELDS: CuratedField[] = [
  { value: "contact.tags", label: "Etiquetas do contato", op: "contains", lista: true },
  { value: "contact.name", label: "Nome do contato", op: "contains" },
];
const TAG_ADDED_FIELD: CuratedField = {
  value: "event.added_tags",
  label: "Etiqueta adicionada",
  op: "contains",
  lista: true,
};

/**
 * O tipo vem do PAYLOAD, não da linha do compromisso, e é de propósito: a linha
 * guarda `event_type_id`, um uuid que ninguém digita numa condição. O nome
 * viajou no evento justamente para caber aqui, e `contém` resolve o caso real
 * ("Manutenção" pega as três).
 */
const AGENDAMENTO_FIELDS: CuratedField[] = [
  { value: "event.event_type_name", label: "Tipo de atendimento", op: "contains" },
  { value: "contact.tags", label: "Etiquetas do contato", op: "contains", lista: true },
];

const CURATED_FIELDS: Record<TriggerEvent, CuratedField[]> = {
  "lead.created": LEAD_FIELDS,
  "lead.stage_changed": [...LEAD_FIELDS, STAGE_FIELD],
  "message.received": MESSAGE_FIELDS,
  "message.sent": MESSAGE_FIELDS,
  "lead.tag_added": [...LEAD_FIELDS, TAG_ADDED_FIELD],
  "lead.won": LEAD_FIELDS,
  "contact.tag_added": [TAG_ADDED_FIELD],
  "appointment.created": AGENDAMENTO_FIELDS,
  "appointment.confirmed": AGENDAMENTO_FIELDS,
  "appointment.rescheduled": AGENDAMENTO_FIELDS,
  "appointment.cancelled": AGENDAMENTO_FIELDS,
  // A situação não vira condição: ela É o gatilho.
  "appointment.completed": AGENDAMENTO_FIELDS,
  "appointment.no_show": AGENDAMENTO_FIELDS,
  // O aniversário não tem campo próprio para filtrar: o que a organização quer
  // decidir é sobre QUEM faz aniversário, e não sobre a data. Por isso os campos
  // são os do contato — "só quem tem a tag cliente", tipicamente.
  "contact.birthday": CONTACT_FIELDS,
  "contact.phone_added": CONTACT_FIELDS,
};

export const OP_LABELS: Record<Op, string> = {
  eq: "é",
  neq: "não é",
  contains: "contém",
  not_contains: "não contém",
  is_empty: "está vazio",
  is_not_empty: "está preenchido",
  gt: "maior que",
  gte: "maior ou igual a",
  lt: "menor que",
  lte: "menor ou igual a",
};

/**
 * Operadores que NÃO pedem valor: "está vazio" e "está preenchido" perguntam
 * pelo campo, não por um texto. A lista é a MESMA do desenho e do avaliador
 * (`OPERADORES_SEM_VALOR`, #2727) — enquanto cada tela tinha a sua cópia, o
 * desenho descartava a condição `is_empty` no save e a regra ia vazia.
 */
const OPS_SEM_VALOR = OPERADORES_SEM_VALOR;

/** Um nó de linha é uma condição de campo (tem `field`), não um grupo. */
function ehLinha(no: ConditionNode): no is { field: string; op: Op; value: string } {
  return typeof no === "object" && no !== null && "field" in no;
}

function emptyCondition(): ConditionRow {
  return { field: "", op: "eq", value: "" };
}

export function RuleEditor({ open, onOpenChange, rule }: Props) {
  const t = useT();
  const isEdit = !!rule;
  const [name, setName] = React.useState("");
  const [triggerEvent, setTriggerEvent] = React.useState<TriggerEvent | "">("");
  const [conditions, setConditions] = React.useState<ConditionRow[]>([]);
  const [modoDasCondicoes, setModoDasCondicoes] = React.useState<ModoDoGrupo>("todas");
  const [advancedRows, setAdvancedRows] = React.useState<Record<number, boolean>>({});
  const [actions, setActions] = React.useState<ActionItem[]>([]);

  const create = useCreateAutomationRule();
  const update = useUpdateAutomationRule();
  const saving = create.isPending || update.isPending;

  // Etapas de todos os funis, agrupadas: antes só o funil padrão aparecia, e a
  // regra com etapa de outro funil abria com a condição em branco.
  const etapasPorFunil = useEtapasPorFunil();

  React.useEffect(() => {
    if (!open) return;
    setName(rule?.name ?? "");
    setTriggerEvent((rule?.trigger_event as TriggerEvent) ?? "");
    // O guardado é a lista simples (formato antigo, ≡ "todas") ou um grupo
    // `{all|any}` (§#2727). A tela lê o grupo do TOPO; um grupo aninhado dentro
    // dele é do modelo, não desta tela, e não é desenhado aqui.
    const guardadas: Conditions = rule?.conditions ?? [];
    const listaDoTopo = Array.isArray(guardadas) ? guardadas : (guardadas.any ?? guardadas.all ?? []);
    setModoDasCondicoes(!Array.isArray(guardadas) && Array.isArray(guardadas.any) ? "qualquer" : "todas");
    setConditions(
      listaDoTopo
        .filter(ehLinha)
        .map((c) => ({ field: c.field, op: c.op as Op, value: c.value })),
    );
    setAdvancedRows({});
    setActions((rule?.actions as ActionItem[] | undefined) ?? []);
  }, [open, rule]);

  const curatedFields = triggerEvent ? CURATED_FIELDS[triggerEvent] : [];

  const updateCondition = (idx: number, patch: Partial<ConditionRow>) => {
    setConditions((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const removeCondition = (idx: number) => {
    setConditions((prev) => prev.filter((_, i) => i !== idx));
  };

  const addCondition = () => {
    setConditions((prev) => [...prev, emptyCondition()]);
  };

  const addAction = (type: ActionType) => {
    setActions((prev) => [...prev, defaultActionConfig(type)]);
  };

  const removeAction = (idx: number) => {
    setActions((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveAction = (idx: number, dir: -1 | 1) => {
    setActions((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      const a = next[idx];
      const b = next[target];
      if (!a || !b) return prev;
      next[idx] = b;
      next[target] = a;
      return next;
    });
  };

  const onSubmit = async () => {
    const payload = {
      name,
      trigger_event: triggerEvent,
      // Serializa o grupo do topo: "todas" ⇒ a lista simples (formato antigo,
      // compatível) e "qualquer" ⇒ `{any:[…]}`. Operador sem valor não exige o
      // campo de valor. Regra sem condição nenhuma vai como `[]` nos dois modos.
      conditions: (() => {
        const linhas = conditions
          .filter((c) => c.field.trim() && (OPS_SEM_VALOR.has(c.op) || c.value.trim()))
          .map((c) => ({
            field: c.field.trim(),
            op: c.op,
            value: OPS_SEM_VALOR.has(c.op) ? "" : c.value.trim(),
          }));
        const resultado: Conditions =
          linhas.length === 0 || modoDasCondicoes === "todas" ? linhas : { any: linhas };
        return resultado;
      })(),
      actions,
    };
    const parsed = createAutomationRuleSchema.safeParse(payload);
    if (!parsed.success) {
      // A mensagem do Zod é técnica e em inglês ("Too small…", "Invalid UUID");
      // quem monta a regra precisa saber QUAL campo falta.
      toast.error(t(mensagemDoErroDaAutomacao(parsed.error.issues[0])));
      return;
    }
    try {
      if (rule) {
        await update.mutateAsync({ id: rule.id, ...parsed.data });
        toast.success(t("Automação atualizada."));
      } else {
        await create.mutateAsync(parsed.data);
        toast.success(t("Automação criada — ligue quando estiver pronta."));
      }
      onOpenChange(false);
    } catch {
      /* showApiError já mostrou o toast */
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>{isEdit ? t("Editar automação") : t("Nova automação")}</SheetTitle>
          <SheetDescription>
            {t(
              "Monte a regra em três passos: quando algo acontece, opcionalmente confira uma condição, e então dispare uma ou mais ações.",
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-8">
          <div className="space-y-2">
            <Label htmlFor="rule-name">{t("Nome da automação")}</Label>
            <Input
              id="rule-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("Boas-vindas a contato novo")}
              maxLength={120}
            />
          </div>

          <section className="space-y-2">
            <h3 className="text-lg font-semibold text-text">{t("QUANDO")}</h3>
            <Select
              value={triggerEvent}
              onValueChange={(v) => {
                setTriggerEvent(v as TriggerEvent);
                setConditions([]);
                setModoDasCondicoes("todas");
                setAdvancedRows({});
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("Escolha quando a automação roda")} />
              </SelectTrigger>
              <SelectContent>
                {TRIGGER_EVENTS.map((ev) => (
                  <SelectItem key={ev} value={ev}>
                    {t(TRIGGER_LABELS[ev])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-text">{t("SE (opcional)")}</h3>
            {/* #2727 — o grupo do TOPO: "todas" combina por E (a lista simples,
                o formato de sempre) e "qualquer uma" grava `{any:[…]}`. */}
            {conditions.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <Label className="text-sm text-muted-foreground">
                  {t("Combinar as condições por")}
                </Label>
                <Select
                  value={modoDasCondicoes}
                  onValueChange={(v) => setModoDasCondicoes(v as ModoDoGrupo)}
                >
                  <SelectTrigger className="w-56">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">{t("Todas as condições")}</SelectItem>
                    <SelectItem value="qualquer">{t("Qualquer uma das condições")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {conditions.map((cond, idx) => {
              // Linha nova (campo vazio) começa no modo curado — o avançado é
              // escape p/ quem sabe o path; só cai nele sozinho ao EDITAR uma
              // regra cujo campo salvo não está na lista curada.
              const isAdvanced =
                advancedRows[idx] ??
                (cond.field !== "" && !curatedFields.some((f) => f.value === cond.field));
              const curated = curatedFields.find((f) => f.value === cond.field);
              return (
                <div key={idx} className="space-y-1 rounded-sm border border-border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdvanced ? (
                      <Input
                        className="flex-1 basis-40"
                        value={cond.field}
                        onChange={(e) => updateCondition(idx, { field: e.target.value })}
                        placeholder={t("ex: lead.custom_fields.minha_chave")}
                      />
                    ) : (
                      <Select
                        value={cond.field}
                        onValueChange={(v) => {
                          const f = curatedFields.find((cf) => cf.value === v);
                          updateCondition(idx, { field: v, op: f?.op ?? "eq" });
                        }}
                      >
                        <SelectTrigger className="flex-1 basis-40">
                          <SelectValue placeholder={t("Campo")} />
                        </SelectTrigger>
                        <SelectContent>
                          {curatedFields.map((f) => (
                            <SelectItem key={f.value} value={f.value}>
                              {t(f.label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Select
                      value={cond.op}
                      onValueChange={(v) => updateCondition(idx, { op: v as Op })}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(OP_LABELS) as Op[]).map((op) => (
                          <SelectItem key={op} value={op}>
                            {/* Em campo de lista, `contains` é pertinência: o
                                rótulo diz o que o motor faz. No modo avançado
                                (path digitado à mão) não há campo curado, então
                                o rótulo genérico continua. */}
                            {t(curated?.lista && op === "contains" ? "tem a etiqueta" : OP_LABELS[op])}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {OPS_SEM_VALOR.has(cond.op) ? null : curated?.kind === "stage" ? (
                      <Select
                        value={cond.value}
                        onValueChange={(v) => updateCondition(idx, { value: v })}
                      >
                        <SelectTrigger className="flex-1 basis-40">
                          <SelectValue placeholder={t("Etapa")} />
                        </SelectTrigger>
                        <SelectContent>
                          {etapasPorFunil.map(({ pipeline, stages }) => (
                            <SelectGroup key={pipeline.id}>
                              <SelectLabel>{pipeline.name}</SelectLabel>
                              {stages.map((s) => (
                                <SelectItem key={s.id} value={s.id}>
                                  {s.name}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        className="flex-1 basis-40"
                        value={cond.value}
                        onChange={(e) => updateCondition(idx, { value: e.target.value })}
                        placeholder={t("Valor")}
                      />
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeCondition(idx)}
                      aria-label={t("Remover condição")}
                    >
                      <Trash />
                    </Button>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline underline-offset-4"
                    onClick={() =>
                      setAdvancedRows((prev) => ({ ...prev, [idx]: !isAdvanced }))
                    }
                  >
                    {isAdvanced ? t("usar campo da lista") : t("usar campo avançado")}
                  </button>
                </div>
              );
            })}
            <Button
              type="button"
              variant="secondary"
              onClick={addCondition}
              disabled={!triggerEvent || conditions.length >= 10}
            >
              <Plus /> {t("Adicionar condição")}
            </Button>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-text">{t("ENTÃO")}</h3>
            {actions.map((action, idx) => (
              <div key={idx} className="space-y-3 rounded-sm border border-border p-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-text">{t(ACTION_LABELS[action.type])}</p>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={idx === 0}
                      onClick={() => moveAction(idx, -1)}
                      aria-label={t("Mover ação para cima")}
                    >
                      <CaretUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={idx === actions.length - 1}
                      onClick={() => moveAction(idx, 1)}
                      aria-label={t("Mover ação para baixo")}
                    >
                      <CaretDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeAction(idx)}
                      aria-label={t("Remover ação")}
                    >
                      <Trash />
                    </Button>
                  </div>
                </div>
                <ActionConfigForm
                  action={action}
                  onChange={(next) =>
                    setActions((prev) => prev.map((a, i) => (i === idx ? next : a)))
                  }
                />
              </div>
            ))}
            <Select
              value=""
              onValueChange={(v) => addAction(v as ActionType)}
              disabled={actions.length >= 10}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("Adicionar ação")} />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ACTION_LABELS) as ActionType[]).map((actionType) => (
                  <SelectItem key={actionType} value={actionType}>
                    {t(ACTION_LABELS[actionType])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          {!isEdit ? (
            <p className="rounded-sm border border-border bg-muted p-3 text-sm text-muted-foreground">
              {t("A automação nasce pausada. Revise e ligue quando estiver pronta.")}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("Cancelar")}
            </Button>
            <Button type="button" onClick={onSubmit} disabled={saving}>
              {saving ? t("Salvando…") : isEdit ? t("Salvar alterações") : t("Criar automação")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
