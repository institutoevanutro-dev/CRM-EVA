"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { emitNotification } from "@/lib/notifications/emit";
import {
  areAlertsEnabled,
  assinarPermissao,
  getPermission,
  requestPermission,
  setAlertsEnabled,
  type NotificationPermissionState,
} from "@/lib/notifications/permission";
import { syncPushSubscription } from "@/lib/notifications/push_client";
import { ensureNotifyServiceWorker } from "@/lib/notifications/service_worker";
import { resumeAudio } from "@/lib/notifications/sounds";

function confirmOnOs(on: boolean): void {
  emitNotification({
    kind: "alerts_toggle",
    title: on ? "Avisos ligados" : "Avisos desligados",
    body: on
      ? "Este navegador vai mostrar os avisos na bandeja do sistema."
      : "Este navegador não vai mais avisar na bandeja.",
    force: true,
    sound: on ? "success" : "failure",
  });
}

const permissaoNoServidor = (): NotificationPermissionState => "unsupported";

export function useNotificationPermission(): {
  permission: NotificationPermissionState;
  enabled: boolean;
  request: () => Promise<NotificationPermissionState>;
  setEnabled: (on: boolean) => void;
} {
  /**
   * ⚠️ LIDA NO RENDER, NÃO NUM EFEITO — e isso conserta uma tela, não um teste.
   *
   * Isto era `useState("default")` + `useEffect(() => setPermission(...))`, e o
   * `"default"` é um CHUTE: ele significa "o navegador ainda não perguntou",
   * que é uma das três respostas possíveis, escolhida antes de olhar. Como
   * `denied` desabilita o interruptor de Push em `_client.tsx`, a sequência era:
   *
   *   1. primeiro render → `"default"` → interruptor HABILITADO;
   *   2. o efeito roda DEPOIS do paint, lê `denied`, e ele desabilita sozinho.
   *
   * Quem tem a notificação bloqueada no navegador via, por um instante, um
   * controle pronto para uso que sumia na frente dele — e um clique naquela
   * janela ia parar num `request()` que já estava decidido.
   *
   * `useSyncExternalStore` lê o valor no PRÓPRIO render e reconcilia logo
   * depois da hidratação, sem chute e sem janela.
   *
   * ⚠️ O TERCEIRO ARGUMENTO É `"unsupported"` FIXO, NÃO `getPermission`. Ele é o
   * valor da HIDRATAÇÃO, e precisa ser o mesmo do HTML do servidor — onde não
   * existe `Notification`, então é `"unsupported"`. Com `getPermission` ali, o
   * navegador hidratava com `granted`/`denied` contra um HTML `unsupported`, e
   * o React acusava o erro #418 toda vez que a tela abria. Logo depois da
   * hidratação o React troca para o valor real. O único flash é o seguro, de
   * desabilitado para habilitado, que nunca oferece o que talvez não funcione.
   *
   * O custo dessa janela não foi teórico: ela deixou
   * `tests/e2e/notificacoes-diz-o-que-falta.spec.ts` passando por SORTE, e o
   * primeiro PR a mudar o timing o bastante para perder a corrida ficou vermelho
   * sem ter quebrado nada.
   */
  const permission = useSyncExternalStore(assinarPermissao, getPermission, permissaoNoServidor);
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    setEnabledState(areAlertsEnabled());
  }, []);

  const request = useCallback(async () => {
    await resumeAudio();
    const next = await requestPermission();
    if (next === "granted") {
      // A permissão NÃO liga "Nova mensagem": quem pede pela linha "Conversa
      // que precisa de uma pessoa" quer só os avisos que pedem gente. O botão de mensagem
      // grava a escolha dele (`gravarCanal`), e a inscrição leva o que estiver lá.
      setEnabledState(areAlertsEnabled());
      void ensureNotifyServiceWorker().then(() => syncPushSubscription());
      confirmOnOs(true);
    }
    return next;
  }, []);

  const setEnabled = useCallback((on: boolean) => {
    setAlertsEnabled(on);
    setEnabledState(on);
    if (on) void resumeAudio();
    // Nos dois sentidos: desligar também avisa o servidor (`recebe_mensagens`).
    void ensureNotifyServiceWorker().then(() => syncPushSubscription());
    confirmOnOs(on);
  }, []);

  return { permission, enabled, request, setEnabled };
}
