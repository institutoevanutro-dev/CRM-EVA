"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/hooks/i18n/useT";
import type { TeamMember } from "@/hooks/team/useTeamMembers";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { telefoneLegivel } from "@/lib/channels/phone-variants";

/**
 * O celular que recebe os avisos de atendimento pelo WhatsApp da clínica
 * (spec 2026-12-05). Vazio apaga. O servidor normaliza e recusa sem DDD.
 */
export function WhatsAppDeAvisosDialog({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [valor, setValor] = useState(member.whatsapp_avisos ? telefoneLegivel(`+${member.whatsapp_avisos}`) : "");
  const salvar = useMutation({
    mutationFn: () =>
      apiClient.patch(`/api/v1/team/${member.user_id}/whatsapp-avisos`, {
        whatsapp_avisos: valor.trim() === "" ? null : valor,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["team"] });
      toast.success(t("WhatsApp salvo."));
      onClose();
    },
    onError: (erro) => {
      const code = erro instanceof ApiError ? erro.code : null;
      toast.error(
        code === "validation_error"
          ? t("Não foi possível salvar o WhatsApp. Confira o número com DDD.")
          : code === "membro_nao_atende"
            ? t("Só quem atende (atendente, gerente ou administrador) recebe avisos. Mude o papel da pessoa antes de cadastrar o número.")
            : code === "mfa_required"
              ? t("Confirme o segundo fator nesta sessão e tente de novo.")
              : code === "not_found"
                ? t("Esta pessoa não está mais na equipe.")
                : t("Não foi possível salvar. Tente de novo."),
      );
    },
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !salvar.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("WhatsApp para avisos")}</DialogTitle>
          <DialogDescription>
            {t(
              "Celular que recebe os avisos de atendimento pelo WhatsApp da clínica. Quem cadastrar o próprio número não consegue mais testar a clínica como paciente com ele: as mensagens desse número deixam de entrar no CRM.",
            )}
          </DialogDescription>
        </DialogHeader>
        <Label htmlFor="whatsapp-avisos-numero">{member.full_name ?? member.email ?? t("membro")}</Label>
        <Input
          id="whatsapp-avisos-numero"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="(27) 99000-2201"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          disabled={salvar.isPending}
        />
        <Button disabled={salvar.isPending} onClick={() => salvar.mutate()}>
          {salvar.isPending ? t("Salvando…") : t("Salvar")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
