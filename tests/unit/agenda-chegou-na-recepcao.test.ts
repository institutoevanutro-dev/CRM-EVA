/**
 * "CHEGOU" PELA RECEPÇÃO — o PATCH `/api/v1/agenda/agendamentos` com
 * `arrived: true | false` (migration 0447).
 *
 * Mesmo dublê de `agenda-paciente-confirmou-pela-equipe.test.ts`: a ROTA inteira
 * (papel, organização da sessão lida ANTES do RPC, revisão, RPC pelo client de
 * serviço) com o RPC devolvendo o desfecho. A regra do banco (Agendado, hoje,
 * revisão, "Em atendimento") mora nos invariantes da 0447.
 *
 *     npx vitest run tests/unit/agenda-chegou-na-recepcao.test.ts
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "aaaaaaaa-0000-4000-8000-00000000000a";
const OUTRA_ORG = "aaaaaaaa-0000-4000-8000-00000000000b";
const USUARIO = "bbbbbbbb-0000-4000-8000-00000000000b";
const CONTATO = "dddddddd-0000-4000-8000-00000000000d";
const NEGOCIO = "eeeeeeee-0000-4000-8000-00000000000e";
const ID = "ffffffff-0000-4000-8000-00000000000f";
const ID_ALHEIO = "ffffffff-0000-4000-8000-0000000000ff";

type Linha = Record<string, unknown>;
const RANK = { viewer: 1, agent: 2, manager: 3, admin: 4 } as const;
type Papel = keyof typeof RANK;

const estado = vi.hoisted(() => ({
  papel: "agent" as string,
  idioma: "pt-BR" as string,
  linhas: [] as Record<string, unknown>[],
  leads: [] as Record<string, unknown>[],
  desfecho: "marcado" as string,
  erroDoRpc: null as { code: string; message: string } | null,
  rpcDeServico: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  rpcDaSessao: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  inserido: {} as Record<string, Record<string, unknown>[]>,
  /** A releitura de `calendar_appointments` falha DEPOIS que o RPC já gravou. */
  releituraQuebra: false,
}));

vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: vi.fn(async () => null) }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined), isServiceRoleConfigured: () => true }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: vi.fn(async (min: Papel) => {
    if (RANK[estado.papel as Papel] < RANK[min]) {
      return { ok: false, response: Response.json({ error: { code: "forbidden_role" } }, { status: 403 }) };
    }
    return { ok: true, org: { orgId: ORG, role: estado.papel }, user: { id: USUARIO, idioma: estado.idioma } };
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => sessao()) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => servico()) }));

const { PATCH } = await import("@/app/api/v1/agenda/agendamentos/route");
const { alterarAgendamentoHandler } = await import("@/app/api/v1/agenda/agendamentos/_handler");
const { audit } = await import("@/lib/audit");
const { traduzir } = await import("@/lib/i18n/dicionario");
const { activityLabel } = await import("@/lib/leads/activity-vocabulary");

/** O client da SESSÃO: lê com o filtro de organização aplicado de verdade. Não executa o RPC (como no banco). */
function sessao() {
  return {
    from: (tabela: string) => {
      const filtros: Array<[string, unknown]> = [];
      const casa = (l: Linha) => filtros.every(([c, v]) => l[c] === v);
      const daTabela = () =>
        tabela === "calendar_appointments"
          ? ((l) => (l ? { ...l } : null))(estado.linhas.find(casa))
          : tabela === "crm_lead_activities"
            ? ((estado.inserido.crm_lead_activities ?? []).filter(casa).at(-1) ?? null)
            : null;
      const cadeia: Record<string, unknown> = {
        select: () => cadeia,
        order: () => cadeia,
        limit: () => cadeia,
        eq: (coluna: string, valor: unknown) => {
          filtros.push([coluna, valor]);
          return cadeia;
        },
        maybeSingle: async () =>
          estado.releituraQuebra && tabela === "calendar_appointments" && estado.rpcDeServico.length > 0
            ? { data: null, error: { message: "boom na releitura" } }
            : { data: daTabela(), error: null },
        then: (r: (v: unknown) => unknown) =>
          r({ data: tabela === "crm_leads" ? estado.leads : daTabela(), error: null }),
        insert: (linha: Linha) => {
          (estado.inserido[tabela] ??= []).push(linha);
          return { then: (r: (v: unknown) => unknown) => r({ data: null, error: null }) };
        },
      };
      return cadeia;
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      estado.rpcDaSessao.push({ fn, args });
      return fn === "fn_appointment_arrival"
        ? { data: null, error: { code: "42501", message: "permission denied for function" } }
        : { data: null, error: null };
    },
  };
}

/** O client de SERVIÇO: o único que executa `fn_appointment_arrival`. */
function servico() {
  return {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      estado.rpcDeServico.push({ fn, args });
      if (estado.erroDoRpc) return { data: null, error: estado.erroDoRpc };
      if (estado.desfecho === "marcado") {
        Object.assign(estado.linhas.find((l) => l.id === args.p_appointment_id) ?? {}, {
          arrived_at: "2026-12-01T17:05:00.000Z",
          arrived_user_id: args.p_user_id,
        });
      }
      if (estado.desfecho === "desfeito") {
        Object.assign(estado.linhas.find((l) => l.id === args.p_appointment_id) ?? {}, { arrived_at: null, arrived_user_id: null });
      }
      return { data: estado.desfecho, error: null };
    },
  };
}

function linha(extra: Linha = {}): Linha {
  return {
    id: ID,
    organization_id: ORG,
    contact_id: CONTATO,
    status: "confirmed",
    revision: 4,
    arrived_at: null,
    arrived_user_id: null,
    attending_at: null,
    ...extra,
  };
}

async function marcar(corpo: unknown) {
  const res = await PATCH(
    new NextRequest("http://x/api/v1/agenda/agendamentos", { method: "PATCH", body: JSON.stringify(corpo) }),
  );
  return { status: res.status, corpo: (await res.json()) as { data?: Linha; error?: { code: string; message: string } } };
}

beforeEach(() => {
  vi.mocked(audit).mockClear();
  estado.papel = "agent";
  estado.idioma = "pt-BR";
  estado.linhas = [linha(), linha({ id: ID_ALHEIO, organization_id: OUTRA_ORG })];
  estado.leads = [
    { id: NEGOCIO, organization_id: ORG, pipeline_id: "p-1", status: "open", last_activity_at: null, created_at: "2026-11-01T10:00:00Z" },
  ];
  estado.desfecho = "marcado";
  estado.erroDoRpc = null;
  estado.rpcDeServico = [];
  estado.rpcDaSessao = [];
  estado.inserido = {};
  estado.releituraQuebra = false;
});

describe("Chegou pela recepção (0447)", () => {
  it("marca pelo client de serviço, com a revisão e a pessoa da sessão", async () => {
    const r = await marcar({ id: ID, revision: 4, arrived: true });
    expect(r.status).toBe(200);
    expect(estado.rpcDeServico).toEqual([
      { fn: "fn_appointment_arrival", args: { p_appointment_id: ID, p_expected_revision: 4, p_user_id: USUARIO, p_chegou: true } },
    ]);
    expect(estado.rpcDaSessao).toEqual([]);
    expect(r.corpo.data).toMatchObject({ id: ID, arrived_user_id: USUARIO });
    expect(vi.mocked(audit)).toHaveBeenCalledWith(expect.objectContaining({ action: "agenda.appointment_arrived", resourceId: ID }));
  });

  it("desfazer manda p_chegou false, audita e conta 'Chegada desfeita' na linha do tempo", async () => {
    // A linha "Paciente chegou à clínica" não é apagada: a nova diz que ela foi engano.
    estado.desfecho = "desfeito";
    const r = await marcar({ id: ID, revision: 4, arrived: false });
    expect(r.status).toBe(200);
    expect(estado.rpcDeServico[0]?.args.p_chegou).toBe(false);
    expect(vi.mocked(audit)).toHaveBeenCalledWith(expect.objectContaining({ action: "agenda.appointment_arrival_undone" }));
    expect(estado.inserido.crm_lead_activities ?? []).toEqual([
      expect.objectContaining({ type: "appointment_patient_arrival_undone", source_id: ID }),
    ]);
    expect(activityLabel("appointment_patient_arrival_undone")).toBe("Chegada desfeita (marcada por engano)");
    expect(traduzir("Chegada desfeita (marcada por engano)", "es")).not.toBe("Chegada desfeita (marcada por engano)");
  });

  it("'Chegada desfeita' vai para o negócio em que a chegada foi contada, não para o aberto agora", async () => {
    const NEGOCIO_B = "eeeeeeee-0000-4000-8000-0000000000eb";
    await marcar({ id: ID, revision: 4, arrived: true });
    // O negócio A fechou e o B abriu entre a chegada e o desfazer.
    estado.leads = [
      { ...estado.leads[0], status: "won" },
      { id: NEGOCIO_B, organization_id: ORG, pipeline_id: "p-1", status: "open", last_activity_at: null, created_at: "2026-12-01T10:00:00Z" },
    ];
    estado.desfecho = "desfeito";
    await marcar({ id: ID, revision: 4, arrived: false });
    expect(estado.inserido.crm_lead_activities ?? []).toEqual([
      expect.objectContaining({ type: "appointment_patient_arrived", lead_id: NEGOCIO }),
      expect.objectContaining({ type: "appointment_patient_arrival_undone", lead_id: NEGOCIO, source_id: ID }),
    ]);
  });

  it("ja_desfeito não conta outra vez na linha do tempo", async () => {
    estado.desfecho = "ja_desfeito";
    await marcar({ id: ID, revision: 4, arrived: false });
    expect(estado.inserido.crm_lead_activities ?? []).toEqual([]);
  });

  it("ja_marcado devolve ja_estava e não audita de novo", async () => {
    estado.desfecho = "ja_marcado";
    const r = await marcar({ id: ID, revision: 4, arrived: true });
    expect(r.status).toBe(200);
    expect(r.corpo.data?.ja_estava).toBe(true);
    expect(vi.mocked(audit)).not.toHaveBeenCalled();
  });

  it("nao_se_aplica vira 409 com código próprio", async () => {
    estado.desfecho = "nao_se_aplica";
    const r = await marcar({ id: ID, revision: 4, arrived: true });
    expect(r.status).toBe(409);
    expect(r.corpo.error?.code).toBe("appointment_arrival_not_applicable");
  });

  it("compromisso de outra organização é 404 e a função nem é chamada", async () => {
    const r = await marcar({ id: ID_ALHEIO, revision: 4, arrived: true });
    expect(r.status).toBe(404);
    expect(estado.rpcDeServico).toEqual([]);
  });

  it("sem paciente é 409 sem chamar a função", async () => {
    estado.linhas = [linha({ contact_id: null })];
    const r = await marcar({ id: ID, revision: 4, arrived: true });
    expect(r.status).toBe(409);
    expect(estado.rpcDeServico).toEqual([]);
  });

  it("exige a revisão e não se mistura com outros campos", async () => {
    expect((await marcar({ id: ID, arrived: true })).status).toBe(422);
    expect((await marcar({ id: ID, revision: 4, arrived: true, notes: "x" })).status).toBe(422);
    expect((await marcar({ id: ID, revision: 4, arrived: true, patient_confirmed: true })).status).toBe(422);
    expect(estado.rpcDeServico).toEqual([]);
  });

  it("viewer não marca", async () => {
    estado.papel = "viewer";
    expect((await marcar({ id: ID, revision: 4, arrived: true })).status).toBe(403);
  });

  it("erro da função vira 500 sem auditoria", async () => {
    estado.erroDoRpc = { code: "XX000", message: "boom" };
    const r = await marcar({ id: ID, revision: 4, arrived: true });
    expect(r.status).toBe(500);
    expect(vi.mocked(audit)).not.toHaveBeenCalled();
  });

  it("marcado e a releitura falha: a auditoria e a linha do tempo saem mesmo assim", async () => {
    // O retry cairia em `ja_marcado`, que não grava: sem isto a chegada ficava sem rastro.
    estado.releituraQuebra = true;
    const r = await marcar({ id: ID, revision: 4, arrived: true });
    expect(r.status).toBe(500);
    expect(vi.mocked(audit)).toHaveBeenCalledWith(expect.objectContaining({ action: "agenda.appointment_arrived", resourceId: ID }));
    expect(estado.inserido.crm_lead_activities ?? []).toEqual([
      expect.objectContaining({ type: "appointment_patient_arrived", source_id: ID }),
    ]);
  });

  it("marcar emite 'Paciente chegou' na linha do tempo do negócio aberto", async () => {
    await marcar({ id: ID, revision: 4, arrived: true });
    expect(estado.inserido.crm_lead_activities ?? []).toEqual([
      expect.objectContaining({ type: "appointment_patient_arrived", source_id: ID }),
    ]);
  });
});

/**
 * As recusas desta ação FALAM ESPANHOL. A rota traduz a mensagem do handler
 * (`t(err.message)`) com o idioma de quem chama; frase sem par no dicionário
 * volta em português pelo fallback. As frases são tiradas da RESPOSTA, provocando
 * cada ramo, e não copiadas aqui: mudar a frase e esquecer o par deixa isto vermelho.
 */
describe("Chegou pela recepção, em espanhol", () => {
  async function mensagemNasDuasLinguas(corpo: Linha) {
    const pt = (await marcar(corpo)).corpo.error?.message ?? "";
    estado.idioma = "es";
    const es = (await marcar(corpo)).corpo.error?.message ?? "";
    return { pt, es };
  }

  it.each([
    ["marcar", true],
    ["desfazer", false],
  ])("a recusa de %s (409) volta traduzida", async (_, chegou) => {
    estado.desfecho = "nao_se_aplica";
    const { pt, es } = await mensagemNasDuasLinguas({ id: ID, revision: 4, arrived: chegou });
    expect(pt).toMatch(/^Não dá para/);
    expect(es).not.toBe(pt);
    expect(es).toMatch(/^No se puede/);
  });

  it("a recusa a quem não é da equipe (403) tem par em espanhol", async () => {
    // Pela rota o ator é sempre `user`; o ramo só é alcançável chamando o handler.
    const erro = await alterarAgendamentoHandler(
      {} as never,
      { organization_id: ORG, actor: { type: "api_token", id: "tok" }, requestId: "r" },
      { id: ID, revision: 4, arrived: true },
    ).catch((e: Error) => e);
    const pt = (erro as Error).message;
    expect(pt).toMatch(/^Só alguém da equipe/);
    expect(traduzir(pt, "es")).not.toBe(pt);
  });
});
