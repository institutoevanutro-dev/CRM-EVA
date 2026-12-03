"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { rotuloDoSlot } from "@/components/inbox/JanelaFechadaAviso";
import { useTemplates, type TemplateView } from "@/hooks/channels/useTemplates";
import { useT } from "@/hooks/i18n/useT";
import type { ModeloForaDaJanela as Modelo } from "@/lib/followup/graph-schema";

const NENHUM = "__nenhum__";
const SEP = "::";
const MIDIA = new Set(["image", "video", "document"]);

/**
 * "Fora das 24h, enviar este modelo aprovado" — no passo de texto e de mídia.
 *
 * Dentro da janela o passo sai como sempre (texto ou mídia fixos, sem IA); fora
 * dela, num número que só aceita modelo, sai o modelo escolhido aqui. Os campos
 * aceitam as variáveis do contato (`{{primeiro_nome}}`), resolvidas no envio. No
 * passo de mídia, o cabeçalho de mídia do modelo leva a foto do próprio passo.
 *
 * Sem número que trabalhe com modelo aprovado (nenhum modelo sincronizado), o
 * bloco some — a não ser que o passo já tenha um modelo, para poder tirá-lo.
 */
export function ModeloForaDaJanela({
  valor,
  passoDeMidia,
  onChange,
}: {
  valor: Modelo | undefined;
  passoDeMidia: boolean;
  onChange: (modelo: Modelo | undefined) => void;
}) {
  const t = useT();
  const { data, isPending, isError } = useTemplates();
  const lista = data?.data.templates ?? [];
  // Um por (nome, idioma): dois números com o mesmo modelo aparecem uma vez só.
  const aprovados = lista
    .filter((m) => m.status === "APPROVED")
    .filter((m, i, todos) => todos.findIndex((o) => o.name === m.name && o.language === m.language) === i);

  if (isPending) return null;
  if (!valor && (isError || aprovados.length === 0)) return null;

  const escolhido: TemplateView | undefined = valor
    ? aprovados.find((m) => m.name === valor.name && m.language === valor.language)
    : undefined;

  return (
    <div className="space-y-2 rounded-md border border-border p-3" data-testid="modelo-fora-da-janela">
      <Label htmlFor="action-modelo-fora-da-janela">{t("Fora das 24h, enviar este modelo aprovado")}</Label>
      <Select
        value={valor ? `${valor.name}${SEP}${valor.language}` : NENHUM}
        onValueChange={(v) => {
          if (v === NENHUM) return onChange(undefined);
          const [name = "", language = ""] = v.split(SEP);
          onChange({ name, language, values: {} });
        }}
      >
        <SelectTrigger id="action-modelo-fora-da-janela" data-testid="modelo-fora-da-janela-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NENHUM}>{t("Nenhum")}</SelectItem>
          {aprovados.map((m) => (
            <SelectItem key={`${m.name}${SEP}${m.language}`} value={`${m.name}${SEP}${m.language}`}>
              {`${m.name} (${m.language})`}
            </SelectItem>
          ))}
          {valor && !escolhido ? (
            <SelectItem value={`${valor.name}${SEP}${valor.language}`} disabled>
              {`${valor.name} (${valor.language}) — ${t("não está aprovado")}`}
            </SelectItem>
          ) : null}
        </SelectContent>
      </Select>
      <p className="text-xs text-text-muted">
        {t("Dentro das 24h sai o passo como está, sem modelo. Fora delas, o número oficial só aceita modelo aprovado: sem modelo aqui, o passo não sai.")}
      </p>
      {valor && escolhido
        ? escolhido.slots.map((slot) =>
            passoDeMidia && slot.valueKey.startsWith("header:") && MIDIA.has(slot.expects) ? (
              <p key={slot.valueKey} className="text-xs text-text-muted" data-testid="modelo-cabecalho-com-a-foto">
                {t("A imagem ou vídeo do passo vai no cabeçalho do modelo.")}
              </p>
            ) : (
              <label key={slot.valueKey} className="flex flex-col gap-1 text-xs">
                <span>{rotuloDoSlot(slot, t)}</span>
                <Input
                  data-testid={`modelo-valor-${slot.valueKey}`}
                  value={valor.values[slot.valueKey] ?? ""}
                  placeholder={escolhido.savedValues?.[slot.valueKey] ?? (slot.expects === "text" ? "{{primeiro_nome}}" : "")}
                  onChange={(e) => onChange({ ...valor, values: { ...valor.values, [slot.valueKey]: e.target.value } })}
                />
              </label>
            ),
          )
        : null}
    </div>
  );
}
