"use client";
/**
 * Horário de envio PRÓPRIO do fluxo (migration 0444, `send_window`).
 *
 * Desligado, o fluxo segue o "Horário de envio" da organização (tela de
 * Follow-ups). Ligado, as faixas daqui substituem aquele horário só para este
 * fluxo — é o que deixa o fluxo de marcação de consulta sair no fim de semana
 * enquanto o acompanhamento de paciente segue a régua da clínica. Cada faixa tem
 * os seus dias e horários; fora de todas, a mensagem espera a próxima abertura
 * (`proximaAbertura`). A janela do número, em Conexões, continua valendo.
 */
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useUpdateSendWindow } from "@/hooks/followup/useFollowupFlow";
import { useT } from "@/hooks/i18n/useT";
import type { JanelaDaTela } from "@/lib/followup/bloqueios-obrigatorios";
import { janelaDoFluxoSchema, type JanelaDoFluxo } from "@/lib/followup/janela-do-fluxo";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
const MAX_FAIXAS = 7;

interface Faixa {
  dias: number[];
  inicio: string;
  fim: string;
}

/** O que veio do banco, conferido: valor ilegível abre como "segue a organização" para poder ser consertado. */
function lido(janela: unknown): JanelaDoFluxo | null {
  const r = janelaDoFluxoSchema.safeParse(janela);
  return r.success ? r.data : null;
}

function dasFaixas(janela: JanelaDoFluxo | null): Faixa[] {
  return (janela?.faixas ?? []).map((f) => ({ dias: f.dias, inicio: f.intervalos[0]!.inicio, fim: f.intervalos[0]!.fim }));
}

function paraSalvar(ligado: boolean, faixas: Faixa[]): JanelaDoFluxo | null {
  if (!ligado) return null;
  return {
    faixas: faixas.map((f) => ({ dias: [...f.dias].sort((a, b) => a - b), intervalos: [{ inicio: f.inicio, fim: f.fim }] })),
  };
}

type Traduz = (texto: string) => string;
const SEM_TRADUCAO: Traduz = (x) => x;

/** "Seg a Sex" para dias seguidos, "Sáb, Dom" para soltos. */
function nomeDosDias(dias: number[], t: Traduz): string {
  const d = [...dias].sort((a, b) => a - b);
  const seguidos = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1]! + 1);
  // " a " vale igual em espanhol ("Lun a Vie").
  if (seguidos) return `${t(DIAS[d[0]!]!)} a ${t(DIAS[d[d.length - 1]!]!)}`;
  // Sábado e domingo lidos na ordem da semana em que se fala deles.
  const ordem = d.includes(0) && d.includes(6) ? [...d.filter((x) => x !== 0), 0] : d;
  return ordem.map((x) => t(DIAS[x]!)).join(", ");
}

export function resumoDasFaixas(faixas: Faixa[], t: Traduz = SEM_TRADUCAO): string {
  return faixas.map((f) => `${nomeDosDias(f.dias, t)} ${f.inicio}–${f.fim}`).join(" · ");
}

export function HorarioDoFluxoControl({
  flowId,
  sendWindow,
  horarioDaOrganizacao,
}: {
  flowId: string;
  sendWindow: unknown;
  /** Para o texto "segue o da organização" e para começar a primeira faixa igual a ele. */
  horarioDaOrganizacao?: JanelaDaTela;
}) {
  const t = useT();
  const update = useUpdateSendWindow(flowId);
  const salvo = lido(sendWindow);
  const [open, setOpen] = useState(false);
  const [ligado, setLigado] = useState(salvo !== null);
  const [faixas, setFaixas] = useState<Faixa[]>(() => dasFaixas(salvo));

  const daOrganizacao: Faixa | null = horarioDaOrganizacao
    ? {
        dias: horarioDaOrganizacao.dias,
        inicio: horarioDaOrganizacao.intervalos[0]!.inicio,
        fim: horarioDaOrganizacao.intervalos[0]!.fim,
      }
    : null;

  // Valor ilegível no banco conta como sujo: desligar e salvar é o conserto.
  const sujo =
    JSON.stringify(paraSalvar(ligado, faixas)) !== JSON.stringify(paraSalvar(salvo !== null, dasFaixas(salvo))) ||
    (salvo === null && sendWindow != null);
  const erro = !ligado
    ? null
    : faixas.some((f) => f.dias.length === 0)
      ? t("Escolha pelo menos um dia em cada faixa.")
      : faixas.some((f) => f.fim <= f.inicio)
        ? t("O fim precisa ser depois do início.")
        : null;

  function ligar(v: boolean) {
    setLigado(v);
    if (v && faixas.length === 0) {
      setFaixas([daOrganizacao ?? { dias: [1, 2, 3, 4, 5], inicio: "09:00", fim: "20:00" }]);
    }
  }

  function adicionarFaixa() {
    // A faixa nova começa com os dias que nenhuma outra cobre, o dia inteiro:
    // o caso comum é "e no fim de semana, a qualquer hora".
    const usados = new Set(faixas.flatMap((f) => f.dias));
    const livres = [0, 1, 2, 3, 4, 5, 6].filter((d) => !usados.has(d));
    setFaixas((fs) => [...fs, { dias: livres.length > 0 ? livres : [0, 6], inicio: "00:00", fim: "23:59" }]);
  }

  function mudar(i: number, parcial: Partial<Faixa>) {
    setFaixas((fs) => fs.map((f, j) => (j === i ? { ...f, ...parcial } : f)));
  }

  function salvar() {
    update.mutate(paraSalvar(ligado, faixas), { onSuccess: () => setOpen(false) });
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        // Abrir parte do que vale AGORA (outra aba ou o refetch podem ter mudado);
        // o rascunho de antes não sobrevive para sobrescrever o valor novo.
        if (v) {
          setLigado(salvo !== null);
          setFaixas(dasFaixas(salvo));
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="horario-do-fluxo-button"
          title={salvo ? resumoDasFaixas(dasFaixas(salvo), t) : undefined}
        >
          {salvo ? t("Horário: próprio") : t("Horário: da organização")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="max-h-[min(80vh,var(--radix-popover-content-available-height))] w-80 overflow-y-auto"
        align="end"
        data-testid="horario-do-fluxo-panel"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <Label htmlFor="horario-do-fluxo-ligado">{t("Horário próprio deste fluxo")}</Label>
              <p className="text-xs text-muted-foreground">
                {ligado
                  ? t("Este fluxo só envia nestas faixas, e não no horário da organização.")
                  : daOrganizacao
                    ? `${t("Segue o horário da organização")}: ${resumoDasFaixas([daOrganizacao], t)}.`
                    : t("Segue o horário da organização, que hoje não limita o envio.")}
              </p>
            </div>
            <Switch id="horario-do-fluxo-ligado" checked={ligado} onCheckedChange={ligar} />
          </div>

          {ligado &&
            faixas.map((f, i) => (
              <fieldset key={i} className="space-y-2 rounded-md border border-border/60 p-2" data-testid="horario-do-fluxo-faixa">
                <legend className="sr-only">
                  {t("Faixa")} {i + 1}
                </legend>
                <div className="flex flex-wrap gap-1">
                  {DIAS.map((nome, d) => {
                    const ativo = f.dias.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => mudar(i, { dias: ativo ? f.dias.filter((x) => x !== d) : [...f.dias, d] })}
                        className={`min-h-8 rounded-md border px-2 py-1 text-xs ${
                          ativo ? "border-primary bg-primary/10 text-primary" : "border-border/60 text-muted-foreground"
                        }`}
                      >
                        {t(nome)}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-end gap-2">
                  <div className="space-y-1">
                    <Label htmlFor={`faixa-${i}-inicio`} className="text-xs">
                      {t("Início")}
                    </Label>
                    <Input id={`faixa-${i}-inicio`} type="time" value={f.inicio} onChange={(e) => mudar(i, { inicio: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`faixa-${i}-fim`} className="text-xs">
                      {t("Fim")}
                    </Label>
                    <Input id={`faixa-${i}-fim`} type="time" value={f.fim} onChange={(e) => mudar(i, { fim: e.target.value })} />
                  </div>
                  {faixas.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFaixas((fs) => fs.filter((_, j) => j !== i))}
                      aria-label={`${t("Remover faixa")} ${i + 1}`}
                    >
                      {t("Remover")}
                    </Button>
                  )}
                </div>
              </fieldset>
            ))}

          {ligado && faixas.length < MAX_FAIXAS && (
            <Button type="button" variant="outline" size="sm" className="w-full" onClick={adicionarFaixa} data-testid="horario-do-fluxo-adicionar">
              {t("Adicionar faixa")}
            </Button>
          )}

          {erro ? <p className="text-xs text-error-fg">{erro}</p> : null}

          <Button
            type="button"
            size="sm"
            className="w-full"
            disabled={!sujo || erro !== null || update.isPending}
            onClick={salvar}
            data-testid="horario-do-fluxo-save"
          >
            {update.isPending ? t("Salvando…") : t("Salvar horário")}
          </Button>
          <p className="text-xs text-muted-foreground">
            {t("Vale na hora para os próximos envios do fluxo que está no ar; mensagem que já estava esperando sai no horário em que foi marcada. Fora destes horários a mensagem espera a próxima abertura, e a janela do número, que um administrador ajusta em Configurações › Conexões › Proteção de envio, continua valendo.")}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
