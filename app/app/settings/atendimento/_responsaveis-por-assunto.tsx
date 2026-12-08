"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { salvarResponsaveisPorAssunto } from "@/app/actions/settings/salvarResponsaveisPorAssunto";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/hooks/i18n/useT";
import { TIPOS_DE_CASO } from "@/lib/ai/case-copy";
import { ASSUNTO_PADRAO } from "@/lib/avisos-ao-responsavel/regras";

/** O Select do sistema não aceita valor vazio: "Ninguém" é esta sentinela. */
const NINGUEM = "ninguem";
const ASSUNTOS = [ASSUNTO_PADRAO, ...Object.keys(TIPOS_DE_CASO)] as const;

/**
 * "Quem resolve cada assunto" (spec 2026-12-05). Mora em Distribuição de
 * atendimento, ao lado do lembrete de caso parado, com a mesma régua
 * (`podeAdministrarEmpresa`, decidida pela página). O padrão recebe a conversa
 * que a IA passa para uma pessoa (a tarefa `TITULO_DO_HANDOFF`; só um dos motivos
 * é pedido do cliente) e todo assunto sem dono. A linha NÃO leva o rótulo da
 * Central ("Conversa que precisa de uma pessoa"): lá o tipo inclui a passagem
 * feita pela equipe, a mensagem atrasada e a urgência represada, que não geram
 * tarefa nem WhatsApp para o padrão (`processarHandoff`).
 */
export function ResponsaveisPorAssunto({
  inicial,
  membros,
  donoSaiu = [],
}: {
  inicial: Record<string, string | null>;
  membros: Array<{ id: string; name: string; temWhatsApp: boolean }>;
  /** Assuntos cujo dono gravado não atende mais (o motor já o ignora). Sem nome. */
  donoSaiu?: string[];
}) {
  const t = useT();
  const [valor, setValor] = useState<Record<string, string | null>>(inicial);
  const [isPending, startTransition] = useTransition();

  function rotulo(assunto: string): string {
    return assunto === ASSUNTO_PADRAO
      ? t("Conversa que a IA passa para uma pessoa e o que não tiver dono")
      : t((TIPOS_DE_CASO as Record<string, string>)[assunto] ?? assunto);
  }

  function salvar() {
    startTransition(async () => {
      const r = await salvarResponsaveisPorAssunto(ASSUNTOS.map((assunto) => ({ assunto, user_id: valor[assunto] ?? null })));
      if (r.ok) {
        toast.success(t("Responsáveis salvos."));
        return;
      }
      if (r.error === "mfa_required") {
        toast.error(t("Confirme o segundo fator nesta sessão e tente de novo."));
        return;
      }
      toast.error(t("Não foi possível salvar os responsáveis."));
    });
  }

  return (
    <Card className="space-y-3 p-4" data-testid="responsaveis-por-assunto">
      <h2 className="text-sm font-medium">{t("Quem resolve cada assunto")}</h2>
      <p className="text-xs text-muted-foreground">
        {t(
          "Quando a IA abre um atendimento, a pessoa do assunto recebe a tarefa e um aviso no WhatsApp dela, enviado pelo número da clínica.",
        )}
      </p>
      <div className="space-y-3">
        {ASSUNTOS.map((assunto) => {
          const escolhido = membros.find((m) => m.id === valor[assunto]);
          return (
            <div key={assunto} className="space-y-1 text-sm">
              <span id={`assunto-${assunto}`}>{rotulo(assunto)}</span>
              <Select
                value={valor[assunto] ?? NINGUEM}
                onValueChange={(v) => setValor({ ...valor, [assunto]: v === NINGUEM ? null : v })}
              >
                <SelectTrigger aria-labelledby={`assunto-${assunto}`} className="w-64 max-md:w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NINGUEM}>{t("Ninguém")}</SelectItem>
                  {membros.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {escolhido && !escolhido.temWhatsApp ? (
                <p className="text-xs text-muted-foreground">{t("sem WhatsApp: não recebe aviso no celular")}</p>
              ) : null}
              {!valor[assunto] && donoSaiu.includes(assunto) ? (
                <p className="text-xs text-muted-foreground">
                  {assunto === ASSUNTO_PADRAO
                    ? t("A pessoa escolhida antes não atende mais; ninguém recebe estes avisos.")
                    : t("A pessoa escolhida antes não atende mais; este assunto vai para o padrão.")}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      <Button type="button" size="sm" disabled={isPending} onClick={salvar}>
        {t("Salvar")}
      </Button>
    </Card>
  );
}
