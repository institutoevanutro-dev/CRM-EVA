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
import { recebeAviso } from "@/lib/avisos-ao-responsavel/regras";
import { telefoneLegivel } from "@/lib/channels/phone-variants";

/**
 * O celular que recebe os avisos de atendimento pelo WhatsApp da clínica
 * (spec 2026-12-05). Vazio apaga. O servidor normaliza e recusa sem DDD.
 *
 * "Enviar teste" manda uma frase fixa ao número JÁ SALVO (nunca ao digitado):
 * número errado mandaria aviso com nome de paciente a um estranho. Papel que
 * não atende não recebe aviso — para ele o diálogo só serve para apagar.
 */
export function WhatsAppDeAvisosDialog({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [valor, setValor] = useState(member.whatsapp_avisos ? telefoneLegivel(`+${member.whatsapp_avisos}`) : "");
  const atende = recebeAviso(member.role);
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
  const testar = useMutation({
    mutationFn: () => apiClient.post(`/api/v1/team/${member.user_id}/whatsapp-avisos/teste`, {}),
    onSuccess: () => toast.success(t("Mensagem de teste enviada. Confira no celular.")),
    onError: (erro) => {
      const code = erro instanceof ApiError ? erro.code : null;
      toast.error(
        code === "rate_limited"
          ? t("Já foram três testes nesta hora. Tente mais tarde.")
          : code === "numero_sem_whatsapp"
            ? t("Este número não tem WhatsApp.")
            : code === "sem_whatsapp_de_avisos"
              ? t("Salve o número antes de enviar o teste.")
              : code === "canal_de_avisos_indisponivel"
                ? t("Nenhum WhatsApp da clínica conectado para enviar o teste.")
                : code === "fora_da_janela_de_envio"
                  ? t("O WhatsApp da clínica não pode enviar agora (horário ou ritmo do número). Tente mais tarde.")
                  : code === "envio_nao_confirmado"
                    ? t("O WhatsApp não confirmou o envio. Confira no celular antes de tentar de novo.")
                    : code === "membro_nao_atende"
                      ? t("Este papel não recebe avisos. Aqui só dá para apagar o número.")
                      : code === "mfa_required"
                        ? t("Confirme o segundo fator nesta sessão e tente de novo.")
                        : code === "not_found"
                          ? t("Esta pessoa não está mais na equipe.")
                          : t("Não foi possível enviar o teste. Tente de novo."),
      );
    },
  });
  const ocupado = salvar.isPending || testar.isPending;
  return (
    <Dialog open onOpenChange={(open) => !open && !ocupado && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("WhatsApp para avisos")}</DialogTitle>
          <DialogDescription>
            {t(
              "Celular que recebe os avisos de atendimento pelo WhatsApp da clínica. Quem cadastrar o próprio número não consegue mais testar a clínica como paciente com ele: as mensagens desse número deixam de entrar no CRM.",
            )}
          </DialogDescription>
        </DialogHeader>
        {!atende && (
          <p className="text-sm text-muted-foreground" data-testid="whatsapp-avisos-so-apagar">
            {t("Este papel não recebe avisos. Aqui só dá para apagar o número.")}
          </p>
        )}
        <Label htmlFor="whatsapp-avisos-numero">{member.full_name ?? member.email ?? t("membro")}</Label>
        <Input
          id="whatsapp-avisos-numero"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="(27) 99000-2201"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          disabled={ocupado}
        />
        <Button disabled={ocupado} onClick={() => salvar.mutate()}>
          {salvar.isPending ? t("Salvando…") : t("Salvar")}
        </Button>
        {atende && member.whatsapp_avisos && (
          <Button variant="outline" disabled={ocupado} onClick={() => testar.mutate()}>
            {testar.isPending ? t("Enviando…") : t("Enviar teste")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
