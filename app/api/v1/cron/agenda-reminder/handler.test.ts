/**
 * O CAMINHO DO CRON ATÉ O TEXTO QUE SAI — com o handler de verdade.
 *
 * `route.test.ts` prende o que a rota PEDE ao banco lendo a fonte, e
 * `texto-do-lembrete.test.ts` prende a função pura. Nenhum dos dois via se a
 * rota PASSA o molde e a unidade para a função: na revisão, trocar `molde` e
 * `unidade` por `null` na chamada deixou a suíte inteira verde, e o paciente
 * voltaria a receber a frase padrão sem ninguém perceber.
 *
 * Aqui o banco é um dublê que só devolve linhas — a decisão é toda da rota — e
 * o que se confere é o `body` que chega a `sendMessageHandler`.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { INTERNAL_SECRET: "segredo", INTERNAL_CRON_SECRET: "" } }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock("@/app/api/v1/messages/_handler", () => ({ sendMessageHandler: vi.fn(async () => ({})) }));
vi.mock("@/lib/automation/start-conversation", () => ({ ensureConversation: vi.fn(async () => "conversa-1") }));
vi.mock("@/lib/automation/janela-do-canal", () => ({ adiarAteAJanelaAbrir: vi.fn(async () => false) }));
vi.mock("@/lib/automation/throttle", () => ({ espacarEnvio: vi.fn(async () => undefined) }));
vi.mock("@/lib/users/nome-do-atendente", () => ({ nomesDosAtendentes: vi.fn(async () => new Map()) }));

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { ensureConversation } from "@/lib/automation/start-conversation";
import { audit } from "@/lib/audit";
import { providersDeEnvioAutomatico } from "@/lib/channels";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

import { CHAVE_DO_CARIMBO_DO_LEMBRETE, FRASE_PEDIDO_DE_CONFIRMACAO } from "@/lib/agenda/confirmacao-do-lembrete";

import { GET } from "./route";

const AGORA = new Date("2026-10-12T15:00:00Z"); // 11:00 em Manaus, 12:00 em São Paulo
const ORG = "11111111-1111-4111-8111-111111111111";

type Linha = Record<string, unknown>;

/**
 * Um construtor de consulta que aceita qualquer encadeamento e responde pela
 * tabela. `update` marca a consulta como o carimbo.
 */
function dubleDoAdmin(opts: {
  linha: Linha;
  /** A rodada inteira, quando o caso precisa de mais de um compromisso (de mais de uma organização). */
  linhas?: Linha[];
  carimbaLinha?: boolean;
  modeloLegado?: string | null;
  sessoes?: Array<{ id: string; provider: string }>;
  conversas?: Array<Record<string, unknown>>;
  settings?: unknown;
}) {
  const carimbos: Array<Record<string, unknown>> = [];
  const responder = (tabela: string, update: Record<string, unknown> | undefined) => {
    switch (tabela) {
      case "calendar_appointments":
        if (update) {
          carimbos.push(update);
          return { data: opts.carimbaLinha === false ? [] : [{ id: opts.linha.id }], error: null };
        }
        return { data: opts.linhas ?? [opts.linha], error: null };
      case "contacts":
        return {
          data: { id: "contato-1", name: "Maria Silva", display_name: null, phone_number: "+5592999990000", is_blocked: false },
          error: null,
        };
      case "channel_sessions":
        return { data: opts.sessoes ?? [{ id: "zap-1", provider: providersDeEnvioAutomatico()[0] }], error: null };
      case "conversations":
        return { data: opts.conversas ?? [], error: null };
      case "organizations":
        return { data: { locale: "pt-BR", settings: opts.settings ?? null }, error: null };
      case "message_templates":
        return { data: opts.modeloLegado ? { body: opts.modeloLegado } : null, error: null };
      default:
        throw new Error(`tabela inesperada: ${tabela}`);
    }
  };
  const admin = {
    from(tabela: string) {
      let update: Record<string, unknown> | undefined;
      const fim = () => Promise.resolve(responder(tabela, update));
      const q: Record<string, unknown> = new Proxy(
        {},
        {
          get(_alvo, prop) {
            if (prop === "then") return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => fim().then(ok, ko);
            if (prop === "maybeSingle") return fim;
            return (...args: unknown[]) => {
              if (prop === "update") update = args[0] as Record<string, unknown>;
              return q;
            };
          },
        },
      );
      return q;
    },
  };
  return { admin, carimbos };
}

function linhaDoCompromisso(tipo: Record<string, unknown>): Linha {
  return {
    id: "compromisso-1",
    organization_id: ORG,
    contact_id: "contato-1",
    title: "Consulta — Dr. Otávio",
    starts_at: "2026-10-12T15:30:00.000Z", // 11:30 em Manaus
    time_zone: "America/Manaus",
    owner_user_id: null,
    created_at: "2026-10-10T10:00:00.000Z",
    starts_at_marked_at: null,
    revision: 3,
    location_details: null,
    reminder_sent_offsets_minutes: null,
    reminder_sent_at: null,
    calendar_units: { name: "Centro" },
    calendar_event_types: {
      name: "Consulta",
      reminder_enabled: true,
      reminder_minutes_before: 60,
      reminder_extra_offsets_minutes: null,
      reminder_template_name: null,
      reminder_body: null,
      reminder_asks_confirmation: false,
      location_details: null,
      ...tipo,
    },
  };
}

function rodar(opts: Parameters<typeof dubleDoAdmin>[0]) {
  const duble = dubleDoAdmin(opts);
  vi.mocked(createAdminClient).mockReturnValue(duble.admin as never);
  const req = new NextRequest("http://localhost/api/v1/cron/agenda-reminder", {
    headers: { authorization: "Bearer segredo" },
  });
  return { resposta: GET(req), carimbos: duble.carimbos };
}

function corpoEnviado(): string | undefined {
  const chamada = vi.mocked(sendMessageHandler).mock.calls[0];
  return (chamada?.[2] as { body?: string } | undefined)?.body;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AGORA);
});
afterEach(() => vi.useRealTimers());

describe("o cron manda o texto do TIPO, com a unidade e o fuso DO COMPROMISSO", () => {
  it("reminder_body preenchido: sai o molde, com a unidade embutida e a hora de Manaus", async () => {
    const { resposta, carimbos } = rodar({
      linha: linhaDoCompromisso({ reminder_body: "Oi {{primeiro_nome}}, {{quando}} às {{hora}} na {{unidade}}" }),
    });
    const corpo = (await (await resposta).json()) as { data: { enviados: number } };

    expect(corpo.data.enviados).toBe(1);
    expect(corpoEnviado()).toBe("Oi Maria, hoje às 11:30 na Centro");
    expect(carimbos[0]?.reminder_sent_offsets_minutes).toEqual([60]);
  });

  it("sem reminder_body e com o modelo legado: o modelo sai CRU, como sempre saiu", async () => {
    const { resposta } = rodar({
      linha: linhaDoCompromisso({ reminder_template_name: "lembrete" }),
      modeloLegado: "Modelo {{nome}} cru",
    });
    await resposta;

    expect(corpoEnviado()).toBe("Modelo {{nome}} cru");
  });

  it("controle: sem molde e sem modelo, a frase padrão — no fuso do compromisso", async () => {
    const { resposta } = rodar({ linha: linhaDoCompromisso({}) });
    await resposta;

    expect(corpoEnviado()).toContain("Passando pra lembrar");
    expect(corpoEnviado()).toContain("11:30");
  });
});

describe("a linha mudou entre a leitura e o carimbo (mudou_na_rodada)", () => {
  it("não envia, não audita — e deixa rastro no log", async () => {
    // O UPDATE condicional que não casa nenhuma linha. Se isso passar a
    // acontecer sempre (um filtro que o PostgREST lê diferente do dublê), os
    // lembretes param todos; sem envio não há audit, então o log é o único
    // rastro.
    const { resposta } = rodar({ linha: linhaDoCompromisso({}), carimbaLinha: false });
    const corpo = (await (await resposta).json()) as { data: { enviados: number; motivos: Record<string, number> } };

    expect(corpo.data.enviados).toBe(0);
    expect(corpo.data.motivos).toEqual({ mudou_na_rodada: 1 });
    expect(sendMessageHandler).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("mudou_na_rodada"),
      expect.objectContaining({ appointmentId: "compromisso-1" }),
    );
  });
});

describe("o número fixo do lembrete (settings.agenda_lembrete.channel_session_id)", () => {
  const ZAP = providersDeEnvioAutomatico()[0] as string;
  const MEDICO = "22222222-2222-4222-8222-222222222222";
  const CLINICA = "33333333-3333-4333-8333-333333333333";
  const sessoes = [
    { id: MEDICO, provider: ZAP },
    { id: CLINICA, provider: ZAP },
  ];
  // O paciente só conversou pelo número do médico.
  const conversas = [{ id: "conv-medico", channel_session_id: MEDICO }];
  const canalUsado = () => vi.mocked(ensureConversation).mock.calls[0]?.[3];

  it("a rota lê o ajuste da organização e manda pelo número fixo", async () => {
    const { resposta } = rodar({
      linha: linhaDoCompromisso({}),
      sessoes,
      conversas,
      settings: { agenda_lembrete: { channel_session_id: CLINICA } },
    });
    await resposta;
    expect(canalUsado()).toBe(CLINICA);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("controle: sem o ajuste, vale a conversa do paciente", async () => {
    const { resposta } = rodar({ linha: linhaDoCompromisso({}), sessoes, conversas });
    await resposta;
    expect(canalUsado()).toBe(MEDICO);
  });

  it("número fixo desconectado: o lembrete sai pela regra de sempre, e o motivo fica no log", async () => {
    const { resposta } = rodar({
      linha: linhaDoCompromisso({}),
      sessoes: [sessoes[0]!],
      conversas,
      settings: { agenda_lembrete: { channel_session_id: CLINICA } },
    });
    await resposta;
    expect(canalUsado()).toBe(MEDICO);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("número fixo"),
      expect.objectContaining({ motivo: "canal_fixo_desconectado_ou_inexistente", organizationId: ORG }),
    );
  });
});

describe("o lembrete carimba o compromisso e, com a chave do tipo, pede confirmação", () => {
  const FIM = `\n\n${FRASE_PEDIDO_DE_CONFIRMACAO}`;
  const metadataEnviada = () =>
    (vi.mocked(sendMessageHandler).mock.calls[0]?.[2] as { metadata?: Record<string, unknown> } | undefined)
      ?.metadata;

  it.each([
    ["texto próprio", { reminder_body: "Oi {{primeiro_nome}}" }, undefined, `Oi Maria${FIM}`],
    ["modelo legado cru", { reminder_template_name: "lembrete" }, "Modelo {{nome}} cru", `Modelo {{nome}} cru${FIM}`],
  ])("chave ligada, %s: a frase sai no fim, num parágrafo só dela", async (_caso, tipo, modeloLegado, esperado) => {
    const { resposta } = rodar({
      linha: linhaDoCompromisso({ ...tipo, reminder_asks_confirmation: true }),
      modeloLegado,
    });
    await resposta;
    expect(corpoEnviado()).toBe(esperado);
  });

  it("chave ligada, frase padrão: a frase sai no fim", async () => {
    const { resposta } = rodar({ linha: linhaDoCompromisso({ reminder_asks_confirmation: true }) });
    await resposta;
    expect(corpoEnviado()).toContain("Passando pra lembrar");
    expect(corpoEnviado()?.endsWith(FIM)).toBe(true);
  });

  it("chave desligada: o texto não ganha frase nenhuma", async () => {
    const { resposta } = rodar({ linha: linhaDoCompromisso({ reminder_body: "Oi {{primeiro_nome}}" }) });
    await resposta;
    expect(corpoEnviado()).toBe("Oi Maria");
  });

  it("chave ligada e paciente já confirmou: sem a frase, mas com o carimbo", async () => {
    const { resposta } = rodar({
      linha: {
        ...linhaDoCompromisso({ reminder_body: "Oi {{primeiro_nome}}", reminder_asks_confirmation: true }),
        patient_confirmed_at: "2026-10-12T09:00:00.000Z",
      },
    });
    await resposta;
    expect(corpoEnviado()).toBe("Oi Maria");
    expect(metadataEnviada()).toEqual({
      [CHAVE_DO_CARIMBO_DO_LEMBRETE]: { appointment_id: "compromisso-1", revision: 3 },
    });
  });

  it("chave ligada, modelo legado e paciente já confirmou: o modelo sai sem a frase", async () => {
    const { resposta } = rodar({
      linha: {
        ...linhaDoCompromisso({ reminder_template_name: "lembrete", reminder_asks_confirmation: true }),
        patient_confirmed_at: "2026-10-12T09:00:00.000Z",
      },
      modeloLegado: "Modelo {{nome}} cru",
    });
    await resposta;
    expect(corpoEnviado()).toBe("Modelo {{nome}} cru");
  });

  it.each([true, false])("chave %s: a mensagem leva o carimbo {appointment_id, revision} da linha lida", async (chave) => {
    const { resposta } = rodar({ linha: linhaDoCompromisso({ reminder_asks_confirmation: chave }) });
    await resposta;
    expect(metadataEnviada()).toEqual({
      [CHAVE_DO_CARIMBO_DO_LEMBRETE]: { appointment_id: "compromisso-1", revision: 3 },
    });
  });
});

describe("lembrete em dia e horário fixos (0443)", () => {
  const FIM = `\n\n${FRASE_PEDIDO_DE_CONFIRMACAO}`;
  // AGORA = 11:00 em Manaus; a consulta é às 11:30 do mesmo dia.

  it("o passo que só lembra não pede o SIM nem acende o 'Sem confirmação'", async () => {
    const { resposta, carimbos } = rodar({
      linha: linhaDoCompromisso({
        reminder_body: "Oi {{primeiro_nome}}",
        reminder_asks_confirmation: true,
        reminder_fixed_steps: [{ days_before: 0, time: "11:00", asks_confirmation: false }],
      }),
    });
    await resposta;
    expect(corpoEnviado()).toBe("Oi Maria");
    expect(carimbos[0]?.reminder_sent_offsets_minutes).toEqual([30]);
    expect(carimbos[0]).not.toHaveProperty("reminder_confirmation_asked_at");
  });

  it("o passo que pede o SIM termina com a frase e grava quando pediu", async () => {
    const { resposta, carimbos } = rodar({
      linha: linhaDoCompromisso({
        reminder_body: "Oi {{primeiro_nome}}",
        reminder_asks_confirmation: true,
        reminder_fixed_steps: [{ days_before: 0, time: "10:00", asks_confirmation: true }],
      }),
    });
    await resposta;
    expect(corpoEnviado()).toBe(`Oi Maria${FIM}`);
    expect(carimbos[0]?.reminder_sent_offsets_minutes).toEqual([90]);
    expect(typeof carimbos[0]?.reminder_confirmation_asked_at).toBe("string");
  });

  it("com passos, a antecedência em minutos não vale: o aviso de 60 min não sai antes da hora fixa", async () => {
    const { resposta, carimbos } = rodar({
      linha: linhaDoCompromisso({
        reminder_fixed_steps: [{ days_before: 0, time: "11:15", asks_confirmation: false }],
      }),
    });
    const corpo = (await (await resposta).json()) as { data: { enviados: number } };
    expect(corpo.data.enviados).toBe(0);
    expect(carimbos).toEqual([]);
    expect(sendMessageHandler).not.toHaveBeenCalled();
  });

  it("controle: sem passos, vale a antecedência; com a chave ligada também grava quando pediu", async () => {
    const { resposta, carimbos } = rodar({ linha: linhaDoCompromisso({ reminder_asks_confirmation: true }) });
    await resposta;
    expect(carimbos[0]?.reminder_sent_offsets_minutes).toEqual([60]);
    expect(typeof carimbos[0]?.reminder_confirmation_asked_at).toBe("string");
  });
});

/**
 * O LEMBRETE ENVIADO APARECE NO HISTÓRICO DA CLÍNICA.
 *
 * A rodada auditava uma linha só, sem organização: `enviados` somava as clínicas
 * todas, e o Histórico, que lê por `organization_id`, nunca mostrava
 * "enviou lembrete de consulta" a ninguém. A linha agora é por organização que
 * teve envio, e leva só a contagem DELA: `pulados` e `motivos` são da rodada
 * inteira, e gravá-los na linha de uma clínica mostraria no "Ver" do Histórico
 * dela o que aconteceu na de outra.
 */
describe("o lembrete enviado entra no Histórico da clínica (auditoria por organização)", () => {
  const OUTRA = "22222222-2222-4222-8222-222222222222";
  const TERCEIRA = "33333333-3333-4333-8333-333333333333";
  const doLembrete = () =>
    vi
      .mocked(audit)
      .mock.calls.map(([linha]) => linha)
      .filter((l) => l.action === "agenda.lembrete_enviado");

  it("uma clínica, um lembrete: a linha leva a organização", async () => {
    const { resposta } = rodar({ linha: linhaDoCompromisso({}) });
    await resposta;
    expect(doLembrete()).toEqual([
      expect.objectContaining({
        organizationId: ORG,
        resourceType: "calendar_appointment",
        metadata: { enviados: 1, pulados: 0, motivos: {} },
      }),
    ]);
  });

  it("três clínicas na rodada: uma linha para cada uma que enviou, com a contagem dela e nada das outras", async () => {
    const base = linhaDoCompromisso({});
    const { resposta } = rodar({
      linha: base,
      linhas: [
        { ...base, id: "compromisso-1" },
        { ...base, id: "compromisso-2" },
        { ...base, id: "compromisso-3", calendar_event_types: null },
        { ...base, id: "compromisso-4", organization_id: OUTRA },
        { ...base, id: "compromisso-5", organization_id: TERCEIRA, calendar_event_types: null },
      ],
    });
    const corpo = (await (await resposta).json()) as { data: { enviados: number; pulados: number } };
    expect(corpo.data, "controle: a resposta da rodada continua somando tudo").toMatchObject({
      enviados: 3,
      pulados: 2,
    });

    const linhas = doLembrete();
    // A terceira só pulou: rodada sem envio não é mutação e não audita. O que ela e a
    // primeira pularam não aparece na linha da segunda.
    expect(linhas.map((l) => [l.organizationId, l.metadata])).toEqual([
      [ORG, { enviados: 2, pulados: 1, motivos: { sem_tipo: 1 } }],
      [OUTRA, { enviados: 1, pulados: 0, motivos: {} }],
    ]);
    expect(
      linhas.filter((l) => !l.organizationId),
      "linha sem organização não aparece no Histórico de ninguém",
    ).toEqual([]);
  });
});
