"use client";

import { useT } from "@/hooks/i18n/useT";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updatePipelineConfig } from "@/app/actions/settings/updatePipelineConfig";
import type { PipelineConfigPatch } from "@/lib/schemas/settings";
import { camposDoFunil } from "@/lib/leads/campos-do-funil";
import {
  SEM_CATEGORIA,
  categoriasDoFunil,
  motivosComCategoriaDoFunil,
  motivosDoFunil,
} from "@/lib/leads/motivos-de-perda-do-funil";
import { customFieldSchema, type CustomFieldDef } from "@/lib/schemas/settings";
import {
  mostrarQuandoSchema,
  OPERADORES_DE_MOSTRA,
  type OperadorDeMostra,
} from "@/lib/schemas/mostrar-quando";
import { Plus, Trash } from "@/lib/ui/icons";
import { AgentMappingSection, ancoraDoMapeamento } from "./_mapping";
import { StagesSection, ancoraDasEtapas } from "./_stages";
import { CabecalhoDoFunil } from "./_cor";

export interface PipelineRow {
  id: string;
  name: string;
  slug: string;
  vocabulary: Record<string, string> | null;
  settings: Record<string, unknown> | null;
  /** A cor do funil (migration 0371), ou `null`. */
  color?: string | null;
}

/**
 * Os tipos de campo que esta tela oferece — DERIVADOS do schema, nunca
 * reescritos à mão.
 *
 * Quando a lista era digitada aqui, ela encolheu sem ninguém ver: `multiselect`
 * existia em `customFieldSchema`, era gravado pela API e aparecia no dossiê
 * (`components/contacts/CustomFieldsEditor.tsx`), mas faltava nesta lista. O
 * efeito para quem abria a tela era um campo que parecia corrompido — o
 * `<Select>` recebia `value="multiselect"`, nenhum `SelectItem` casava, e o
 * seletor ficava EM BRANCO. Pior: as opções do campo só apareciam para
 * `select`, então um multiselect ficava sem como ser editado, e a saída óbvia
 * (escolher um tipo para "consertar" o branco) transformava a escolha múltipla
 * em escolha única.
 *
 * Derivar do schema faz a divergência deixar de ser possível: tipo novo lá
 * nasce oferecido aqui.
 */
export const TIPOS_DE_CAMPO = customFieldSchema.shape.type.options;

/** Tipos cujo valor sai de uma lista fechada — são os que mostram o campo de opções. */
/**
 * Valores do `<Select>` que significam "sem condição" e "ainda não escolhi"
 * (porte do upstream #2793): Radix recusa `value=""` em `<SelectItem>`.
 */
export const SEM_CONDICAO = "__sem_condicao__";
export const SEM_VALOR_DA_CONDICAO = "__sem_valor_da_condicao__";

/** O operador da condição, nas duas formas gravadas; sem condição, `igual`. */
export function operadorDaCondicao(condicao: CustomFieldDef["mostrar_quando"]): OperadorDeMostra {
  if (condicao?.operador) return condicao.operador;
  return OPERADORES_DE_MOSTRA.find((op) => condicao?.[op] !== undefined) ?? "igual";
}

/** O valor da condição como TEXTO, que é o que o input devolve. */
export function valorDaCondicao(condicao: CustomFieldDef["mostrar_quando"]): string {
  const valor =
    condicao?.operador !== undefined ? condicao?.valor : condicao?.[operadorDaCondicao(condicao)];
  return valor === undefined || valor === null ? "" : String(valor);
}

/**
 * Monta a condição de volta na forma gravável. Sem campo não há condição; com
 * campo e sem valor ela fica meio montada (estado de quem digita) e
 * `normalizaMostrarQuando` a descarta no save.
 */
export function escreveMostrarQuando(
  condicao: CustomFieldDef["mostrar_quando"],
  mudanca: { campo?: string; operador?: OperadorDeMostra; valor?: string },
): CustomFieldDef["mostrar_quando"] {
  const proximo = {
    campo: mudanca.campo ?? condicao?.campo ?? "",
    operador: mudanca.operador ?? operadorDaCondicao(condicao),
    valor: mudanca.valor ?? valorDaCondicao(condicao),
  };
  const campo = proximo.campo.trim();
  if (campo.length === 0) return undefined;
  // O item "ainda não escolhi" não é valor: gravá-lo deixaria a condição
  // casando com nada, e o campo sumiria para sempre.
  const valor = proximo.valor === SEM_VALOR_DA_CONDICAO ? "" : proximo.valor.trim();
  return { campo, operador: proximo.operador, ...(valor.length > 0 ? { valor } : {}) };
}

/** A condição só grava quando está COMPLETA: meio montada é ausência. */
export function normalizaMostrarQuando(
  condicao: CustomFieldDef["mostrar_quando"],
): CustomFieldDef["mostrar_quando"] {
  return mostrarQuandoSchema.safeParse(condicao).success ? condicao : undefined;
}

export function tipoTemOpcoes(tipo: CustomFieldDef["type"]): boolean {
  return tipo === "select" || tipo === "multiselect";
}

/** Contador das linhas novas de campo: só é lido no clique, nunca no render. */
let proximaLinha = 0;

/**
 * Os RÓTULOS cadastrados: `lost_reasons` aceita texto puro E
 * `{ label, categoria }` (DeskcommCRM #1717), e a caixa é sempre rótulo — o
 * objeto é montado na hora de salvar.
 */
function readLostReasons(settings: Record<string, unknown> | null): string[] {
  return motivosDoFunil(settings);
}

/** Rótulo → categoria gravada. Sem categoria é ausência, não "". */
function readCategorias(settings: Record<string, unknown> | null): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const m of motivosComCategoriaDoFunil(settings)) {
    if (m.categoria) saida[m.valor.trim()] = m.categoria;
  }
  return saida;
}

/** A caixa de motivos vira lista: separada por vírgula, aparada, sem vazios. */
function motivosDaCaixa(texto: string): string[] {
  return texto.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
}

export function PipelinesClient({
  pipelines,
  podeEditarConfig,
}: {
  pipelines: PipelineRow[];
  /** Vocabulário/custom fields são admin (a server action recusa o resto). */
  podeEditarConfig: boolean;
}) {
  const t = useT();
  if (pipelines.length === 0) {
    // O caminho para criar funil é Funis › Novo funil (`app/app/kanban`). O
    // texto antigo dizia "direto no banco", de quando esse botão não existia.
    return (
      <Card className="p-6 text-sm leading-relaxed text-muted-foreground">
        {t("Você ainda não tem nenhum funil. Enquanto for assim, o agente atende normalmente, mas não tem para onde levar o card de ninguém.")}{" "}
        <a href="/app/kanban" className="font-medium text-accent-strong underline">
          {t("Criar em Funis › Novo funil")}
        </a>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {pipelines.map((p) => (
        <Card key={p.id} className="space-y-6 p-6">
          <CabecalhoDoFunil pipeline={p} />
          {/* As ETAPAS vêm primeiro, e a ordem é a do raciocínio de quem
              configura: primeiro o quadro existe do jeito da sua operação,
              depois se decide o que o assistente faz com ele. Invertido, a
              primeira coisa que o dono da clínica vê é um mapeamento sobre
              colunas de e-commerce que ele nem sabia que dava para trocar. */}
          <StagesSection pipelineId={p.id} ancoraMapeamento={ancoraDoMapeamento(p.id)} />
          <div className="border-t border-border pt-6">
            <AgentMappingSection pipelineId={p.id} ancoraEtapas={ancoraDasEtapas(p.id)} />
          </div>
          {podeEditarConfig && <PipelineEditor pipeline={p} />}
        </Card>
      ))}
    </div>
  );
}

function PipelineEditor({ pipeline }: { pipeline: PipelineRow }) {
  const t = useT();
  const v = pipeline.vocabulary ?? {};
  // Prefixo dos ids: a tela desenha um editor por funil, e id fixo se repetiria.
  const idBase = useId();
  const [lead, setLead] = useState(v.lead ?? "Lead");
  const [deal, setDeal] = useState(v.deal ?? "Deal");
  const [won, setWon] = useState(v.won ?? "Ganho");
  const [lost, setLost] = useState(v.lost ?? "Perdido");
  const [reasonsText, setReasonsText] = useState(readLostReasons(pipeline.settings).join(", "));
  const [categorias, setCategorias] = useState(readCategorias(pipeline.settings));
  const camposIniciais = camposDoFunil(pipeline.settings);
  const [fields, setFields] = useState<CustomFieldDef[]>(camposIniciais);
  // A `key` de cada linha é um id que nasce com ela, nunca a chave digitada:
  // com `f.key` na `key`, cada letra remontava a linha e o campo perdia o foco.
  const [idsDasLinhas, setIdsDasLinhas] = useState<string[]>(() => fields.map((_, i) => `inicial-${i}`));
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    const ok: CustomFieldDef[] = [];
    for (const f of fields) {
      // O item vazio que a vírgula deixou no input segue vivo até aqui — é o
      // preço de NÃO descartá-lo durante a digitação (ver o `onChange` das
      // opções). Ele nunca foi uma opção: `customFieldSchema` exige
      // `label.min(1)`, então filtrá-lo ANTES de validar é o que separa "acabei
      // de digitar uma vírgula" de "quero gravar uma opção em branco". É aqui
      // também que o espaço do FIM de cada opção é aparado: o `onChange` só
      // apara o início, para não apagar o espaço que a pessoa está digitando.
      const limpo = tipoTemOpcoes(f.type)
        ? {
            ...f,
            options: (f.options ?? [])
              .map((o) => ({ value: o.value.trim(), label: o.label.trim() }))
              .filter((o) => o.label !== ""),
          }
        : f;
      // A condição de exibição meio montada é ausência, e não um save recusado.
      const { mostrar_quando: condicaoBruta, ...semCondicao } = limpo;
      const condicao = normalizaMostrarQuando(condicaoBruta);
      const parsed = customFieldSchema.safeParse(condicao ? { ...semCondicao, mostrar_quando: condicao } : semCondicao);
      if (!parsed.success) {
        toast.error(parsed.error.issues[0]?.message ?? t("Campo inválido."));
        return;
      }
      ok.push(parsed.data);
    }
    // Motivo com categoria vira `{ label, categoria }`; sem categoria continua
    // texto puro — o formato que todo funil já tem.
    const reasons = motivosDaCaixa(reasonsText).map((rotulo) => {
      const categoria = categorias[rotulo];
      return categoria ? { label: rotulo, categoria } : rotulo;
    });

    const patch: PipelineConfigPatch = {
      vocabulary: { lead, deal, won, lost },
      fields: ok,
      lost_reasons: reasons,
    };
    startTransition(async () => {
      const r = await updatePipelineConfig(pipeline.id, patch);
      if (r.ok) toast.success(`${pipeline.name} ${t("atualizado.")}`);
      else toast.error(`${t("Erro:")} ${r.error}`);
    });
  }


  return (
    <div className="space-y-4 border-t border-border pt-6">
      <h3 className="text-sm font-semibold">{t("Vocabulário e campos")}</h3>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor={`${idBase}-lead`} className="text-xs">Lead</Label>
          <Input id={`${idBase}-lead`} value={lead} onChange={(e) => setLead(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${idBase}-deal`} className="text-xs">Deal</Label>
          <Input id={`${idBase}-deal`} value={deal} onChange={(e) => setDeal(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${idBase}-won`} className="text-xs">Won</Label>
          <Input id={`${idBase}-won`} value={won} onChange={(e) => setWon(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${idBase}-lost`} className="text-xs">Lost</Label>
          <Input id={`${idBase}-lost`} value={lost} onChange={(e) => setLost(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${idBase}-motivos`} className="text-xs">{t("Motivos de perda (separados por vírgula)")}</Label>
        <Input id={`${idBase}-motivos`} value={reasonsText} onChange={(e) => setReasonsText(e.target.value)} />
        {/* A categoria de CADA motivo escrito acima: é ela que o relatório
            "Perdas" e o filtro do quadro agrupam. `__sem__` porque o Select
            recusa value="". */}
        {motivosDaCaixa(reasonsText).length > 0 && (
          <p className="pt-1 text-xs text-muted-foreground">{t("Categoria de cada motivo, para o relatório de perdas:")}</p>
        )}
        {motivosDaCaixa(reasonsText).map((motivo) => (
          <div key={motivo} className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-xs">{motivo}</span>
            <Select
              value={categorias[motivo] ?? "__sem__"}
              onValueChange={(valor) =>
                setCategorias((atual) => {
                  const proximo = { ...atual };
                  if (valor === "__sem__") delete proximo[motivo];
                  else proximo[motivo] = valor;
                  return proximo;
                })
              }
            >
              <SelectTrigger aria-label={`${t("Categoria do motivo")} ${motivo}`} className="h-8 w-48 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__sem__">{t(SEM_CATEGORIA)}</SelectItem>
                {categoriasDoFunil(pipeline.settings)
                  .concat(categorias[motivo] ? [categorias[motivo]] : [])
                  .filter((c, i, a) => a.indexOf(c) === i)
                  .map((categoria) => (
                    <SelectItem key={categoria} value={categoria}>
                      {t(categoria)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Label className="text-xs">{t("Campos do lead neste funil")}</Label>
        <p className="text-xs text-muted-foreground">
          {t("Aparecem no dossiê do negócio. No follow-up, você escolhe em qual campo gravar a resposta.")}
        </p>
        {fields.map((f, i) => (
          <div key={idsDasLinhas[i]} className="grid gap-2 rounded-md border border-border p-2 md:grid-cols-[1fr_1fr_8rem_auto]">
            <Input
              aria-label={`${t("Chave do campo")} ${i + 1}`}
              placeholder={t("chave (endereco)")}
              value={f.key}
              onChange={(e) => {
                const next = [...fields];
                next[i] = { ...f, key: e.target.value };
                setFields(next);
              }}
            />
            <Input
              aria-label={`${t("Rótulo do campo")} ${i + 1}`}
              placeholder={t("Rótulo (Endereço)")}
              value={f.label}
              onChange={(e) => {
                const next = [...fields];
                next[i] = { ...f, label: e.target.value };
                setFields(next);
              }}
            />
            <Select
              value={f.type}
              onValueChange={(type) => {
                const next = [...fields];
                next[i] = { ...f, type: type as CustomFieldDef["type"] };
                setFields(next);
              }}
            >
              <SelectTrigger aria-label={`${t("Tipo do campo")} ${i + 1}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_DE_CAMPO.map((tipo) => (
                  <SelectItem key={tipo} value={tipo}>
                    {tipo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`${t("Remover campo")} ${f.label || i + 1}`}
              onClick={() => {
                setFields(fields.filter((_, j) => j !== i));
                setIdsDasLinhas(idsDasLinhas.filter((_, j) => j !== i));
              }}
            >
              <Trash size={14} aria-hidden />
            </Button>
            {tipoTemOpcoes(f.type) && (
              <Input
                className="md:col-span-3"
                aria-label={`${t("Opções do campo")} ${i + 1}`}
                placeholder={t("Opções, separadas por vírgula")}
                value={(f.options ?? []).map((o) => o.label).join(", ")}
                onChange={(e) => {
                  // SEM `.filter(Boolean)` aqui, de propósito. O item vazio do
                  // fim é o que a vírgula acabou de criar, e ele precisa
                  // sobreviver até a pessoa digitar a palavra seguinte.
                  // Descartá-lo no mesmo instante apaga o separador da tela —
                  // digitar "Dor," some com a vírgula — e a tecla seguinte cola
                  // na palavra anterior ("Dor" + "O" vira "DorO"). Com o item
                  // vazio preservado, o `join(", ")` reescreve "Dor, " e o
                  // cursor continua onde a pessoa parou. O vazio só é descartado
                  // no `handleSave`, quando deixa de ser útil. Pelo mesmo
                  // motivo só o INÍCIO é aparado (o espaço que o `join(", ")`
                  // põe): aparar o fim apagaria o espaço recém-digitado, e
                  // "Clareamento" + " " + "D" viraria "ClareamentoD".
                  const options = e.target.value
                    .split(",")
                    .map((s) => s.trimStart())
                    .map((label) => ({ value: label, label }));
                  const next = [...fields];
                  next[i] = { ...f, options };
                  setFields(next);
                }}
              />
            )}
            {/* A IA pode ler (porte do upstream #4684). Ausência é LIGADO
                (ver `ia_pode_ler` no schema): desmarcar grava `false`, marcar
                apaga a chave e o campo volta ao padrão. */}
            <label className="flex items-center gap-1 text-xs md:col-span-4">
              <input
                type="checkbox"
                aria-label={`${t("A IA pode ler este campo")} — ${f.label || i + 1}`}
                checked={f.ia_pode_ler !== false}
                onChange={(ev) => {
                  const next = [...fields];
                  const { ia_pode_ler: _apagada, ...semOpcao } = f;
                  next[i] = ev.target.checked ? semOpcao : { ...f, ia_pode_ler: false };
                  setFields(next);
                }}
              />
              {t("A IA pode ler este campo")}
              <span className="text-muted-foreground">
                {t("(desligado, o valor fica só no card e o assistente de IA não o recebe)")}
              </span>
            </label>
            {/* Quando este campo aparece (porte do upstream #2793). Os
                operadores são os três que `campoVisivel` aplica. */}
            <div className="space-y-1 md:col-span-4">
              <p className="text-xs font-medium">{t("Mostrar só quando:")}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Select
                  value={f.mostrar_quando?.campo || SEM_CONDICAO}
                  onValueChange={(campo) => {
                    const next = [...fields];
                    next[i] = {
                      ...f,
                      mostrar_quando:
                        campo === SEM_CONDICAO ? undefined : escreveMostrarQuando(f.mostrar_quando, { campo }),
                    };
                    setFields(next);
                  }}
                >
                  <SelectTrigger aria-label={`${t("Campo da condição")} ${f.label || i + 1}`}>
                    <SelectValue placeholder={t("Sempre mostrar")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_CONDICAO}>{t("Sempre mostrar")}</SelectItem>
                    {fields
                      .filter((outra, j) => j !== i && outra.key.trim().length > 0)
                      .map((outra) => (
                        <SelectItem key={outra.key} value={outra.key}>
                          {outra.label || outra.key}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {f.mostrar_quando?.campo && (
                  <>
                    <Select
                      value={operadorDaCondicao(f.mostrar_quando)}
                      onValueChange={(op) => {
                        const next = [...fields];
                        next[i] = {
                          ...f,
                          mostrar_quando: escreveMostrarQuando(f.mostrar_quando, { operador: op as OperadorDeMostra }),
                        };
                        setFields(next);
                      }}
                    >
                      <SelectTrigger aria-label={`${t("Operador da condição")} ${f.label || i + 1}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="igual">{t("é igual a")}</SelectItem>
                        <SelectItem value="contem">{t("contém")}</SelectItem>
                        <SelectItem value="maior_que">{t("é maior que")}</SelectItem>
                      </SelectContent>
                    </Select>
                    {/* Campo que manda de lista fechada: valor de lista, para
                        não deixar a condição casando com nada por erro de digitação. */}
                    {tipoTemOpcoes(fields.find((o) => o.key === f.mostrar_quando?.campo)?.type ?? "text") ? (
                      <Select
                        value={valorDaCondicao(f.mostrar_quando) || SEM_VALOR_DA_CONDICAO}
                        onValueChange={(valor) => {
                          const next = [...fields];
                          next[i] = { ...f, mostrar_quando: escreveMostrarQuando(f.mostrar_quando, { valor }) };
                          setFields(next);
                        }}
                      >
                        <SelectTrigger aria-label={`${t("Valor da condição")} ${f.label || i + 1}`}>
                          <SelectValue placeholder={t("Valor da condição")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={SEM_VALOR_DA_CONDICAO}>{t("Valor da condição")}</SelectItem>
                          {fields
                            .find((o) => o.key === f.mostrar_quando?.campo)
                            ?.options?.filter((o) => o.value.trim().length > 0)
                            .map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        className="w-40"
                        aria-label={`${t("Valor da condição")} ${f.label || i + 1}`}
                        value={valorDaCondicao(f.mostrar_quando)}
                        onChange={(ev) => {
                          const next = [...fields];
                          next[i] = {
                            ...f,
                            mostrar_quando: escreveMostrarQuando(f.mostrar_quando, { valor: ev.target.value }),
                          };
                          setFields(next);
                        }}
                      />
                    )}
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("Escondido, o campo não aparece no formulário, e o valor já gravado continua no registro.")}
              </p>
            </div>
          </div>
        ))}
        {fields.length < 50 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFields([
                ...fields,
                { key: `campo_${fields.length + 1}`, label: t("Novo campo"), type: "text" },
              ]);
              setIdsDasLinhas([...idsDasLinhas, `nova-${proximaLinha++}`]);
            }}
          >
            <Plus size={14} aria-hidden className="mr-1" /> {t("Adicionar campo")}
          </Button>
        )}
      </div>

      <div className="flex sm:justify-end">
        <Button onClick={handleSave} disabled={isPending} className="w-full sm:w-auto">
          {isPending ? t("Salvando…") : t("Salvar vocabulário e campos")}
        </Button>
      </div>
    </div>
  );
}
