/**
 * A LINHA "CONVERSA QUE PRECISA DE UMA PESSOA" PEDE A PERMISSÃO SEM LIGAR "NOVA MENSAGEM".
 *
 * (A linha se chamava "Conversa passada pela IA", e o arquivo guarda esse nome.
 * O aviso `handoff` que ela liga no celular não é só a passagem da IA: junta a de
 * alguém da equipe e avisos em que ninguém passou nada. O nome da linha é o do
 * aviso que chega, `KIND_LABEL.handoff`.)
 *
 * A única forma de o navegador pedir permissão era ligar o Push de "Nova
 * mensagem" — justamente o que a equipe não quer (centenas de avisos por dia).
 * O passo a passo agora é: ligar esta linha, tocar em Permitir, e "Nova
 * mensagem" fica como estava. E o iPhone fora da Tela de Início, que não tem
 * push nenhum, ouve como resolver em vez de ver um interruptor travado e mudo.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sync = vi.fn(async () => undefined);
vi.mock("@/lib/notifications/push_client", () => ({ syncPushSubscription: () => sync() }));
vi.mock("@/lib/notifications/service_worker", () => ({ ensureNotifyServiceWorker: vi.fn(async () => null) }));
vi.mock("@/lib/notifications/sounds", () => ({ resumeAudio: vi.fn(async () => undefined) }));
vi.mock("@/lib/notifications/emit", () => ({ emitNotification: vi.fn() }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { is_platform_admin: false, support: null }, activeOrg: { role: "agent" } }),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: undefined }), useQueryClient: () => ({}) }));

import { KIND_LABEL } from "@/lib/ai/agent-inbox-copy";

const original = Reflect.getOwnPropertyDescriptor(globalThis, "Notification");

function comNotification(valor: { permission: string; requestPermission: () => Promise<string> } | null): void {
  if (valor === null) Reflect.deleteProperty(globalThis, "Notification");
  else Object.defineProperty(globalThis, "Notification", { configurable: true, writable: true, value: valor });
}

async function tela() {
  vi.resetModules();
  const { NotificationPrefsClient } = await import("@/app/app/settings/notifications/_client");
  return render(<NotificationPrefsClient />);
}

beforeEach(() => {
  sync.mockClear();
  window.localStorage.clear();
});

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "Notification", original);
  else Reflect.deleteProperty(globalThis, "Notification");
});

describe("Configurações › Notificações — Conversa que precisa de uma pessoa", () => {
  it("ligar a linha pede a permissão, inscreve o aparelho e NÃO liga 'Nova mensagem'", async () => {
    // Quem já tinha desligado "Nova mensagem" neste navegador.
    window.localStorage.setItem("alerts.enabled", "0");
    const notif = {
      permission: "default",
      requestPermission: vi.fn(async () => {
        notif.permission = "granted";
        return "granted";
      }),
    };
    comNotification(notif);
    await tela();

    // O nome da linha é o do aviso que chega ao celular (`push-dos-avisos.ts`).
    const linha = screen.getByRole("switch", { name: `${KIND_LABEL.handoff}: notificação` });
    expect(screen.queryByText(/passada pela IA/)).toBeNull();
    // Ligada por padrão, mas sem permissão ainda aparece desligada: é ligando
    // que a pessoa chega ao "Permitir".
    expect(linha.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(linha);
    await waitFor(() => expect(sync).toHaveBeenCalled());
    expect(notif.requestPermission).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("alerts.enabled")).toBe("0");
    expect(screen.getByRole("switch", { name: "Nova mensagem: notificação" }).getAttribute("aria-checked")).toBe("false");
  });

  it("navegador sem notificação (iPhone fora da Tela de Início): explica como resolver", async () => {
    comNotification(null);
    await tela();
    expect(screen.getByTestId("push-sem-suporte").textContent).toMatch(/Tela de Início.*iOS 16\.4/);
  });

  it("o som 'Precisa de uma pessoa' não diz que foi o assistente quem passou", async () => {
    // Toca para todo aviso `handoff` (`somDoAviso`), inclusive a passagem feita por
    // alguém da equipe e a mensagem que chegou atrasada.
    const { SonsDosAvisos } = await import("@/app/app/settings/notifications/_sons");
    render(<SonsDosAvisos />);
    const som = screen.getByTestId("som-pessoa").textContent ?? "";
    expect(som).toMatch(/Quando uma conversa precisa de uma pessoa/);
    expect(som).not.toMatch(/assistente passa|IA passa/i);
  });
});
