import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SupabaseClient } from "@supabase/supabase-js";

import type * as AgendaConsulta from "@/lib/agenda/consulta";
import type { ResultadoDaConsulta } from "@/lib/agenda/consulta";
import type { McpContext } from "@/lib/mcp/types";

/**
 * `crm_find_free_slots` — o COMPORTAMENTO, não a declaração.
 *
 * ## Por que este arquivo existe
 *
 * Dez gates provam que esta ferramenta está bem DECLARADA: bijeção handler↔catálogo,
 * jargão de leigo, coerência category↔risco, alcance pelo papel, teto do pacote. Nenhum
 * deles prova que ela FUNCIONA quando a IA a chama — são coisas diferentes, e por um
 * tempo eu tratei a primeira como se fosse a segunda.
 *
 * ## O que é da TOOL e o que é da COLETA
 *
 * A coleta (`horariosLivresDaOrg`) tem teste próprio, de outro dono. Aqui a fronteira é
 * deliberada: este arquivo cobre a camada que a tool acrescenta — a tradução do pedido
 * do modelo em janela de tempo, os limites, e **qual das duas faces da recusa sai**.
 * Mockar a coleta não é atalho: é o que mantém as duas suítes medindo coisas diferentes.
 */
vi.mock("@/app/api/v1/agenda/agendamentos/_handler", () => ({
  marcarAgendamentoHandler: vi.fn(),
  alterarAgendamentoHandler: vi.fn(),
  cancelarAgendamentoHandler: vi.fn(),
}));

vi.mock("@/lib/agenda/consulta", async (original) => {
  const real = await original<typeof AgendaConsulta>();
  return { ...real, horariosLivresDaOrg: vi.fn(), listaAgendamentos: vi.fn(), idDoTipoPorSlug: vi.fn() };
});

const { horariosLivresDaOrg, listaAgendamentos, idDoTipoPorSlug } = await import("@/lib/agenda/consulta");
const {
  crmFindFreeSlots,
  crmListAppointments,
  crmBookAppointment,
  crmRescheduleAppointment,
  crmCancelAppointment,
} = await import("@/lib/mcp/tools/agendamento");
const handlers = await import("@/app/api/v1/agenda/agendamentos/_handler");
const { ApiError } = await import("@/lib/api/types");

// O dublê do client existe só para satisfazer o contrato: `horariosLivresDaOrg` está
// mockada, então nada aqui toca banco. `as never` NÃO servia — `never` não é atribuível
// a `SupabaseClient`, e esse erro ficou ESCONDIDO atrás do erro de input enquanto o
// primeiro parâmetro não compilava. Dois defeitos, um mascarando o outro.
const ctx: McpContext = {
  organizationId: "org-1",
  role: "agent",
  // `role` é obrigatório na variante `ai_agent` do `Actor` — foi o TERCEIRO defeito
  // desta constante, e cada um só apareceu depois de o anterior ser corrigido.
  actor: { type: "ai_agent", id: "ag-1", role: "ai_operator" },
  apiTokenId: "tok-1",
  requestId: "req-1",
  supabase: {} as unknown as SupabaseClient,
};

function respondeCom(r: ResultadoDaConsulta) {
  vi.mocked(horariosLivresDaOrg).mockResolvedValue(r);
}

const SUCESSO: ResultadoDaConsulta = {
  ok: true,
  slots: [{ inicio: new Date("2026-09-01T14:00:00Z"), fim: new Date("2026-09-01T14:30:00Z") }],
  fusoDaRegra: "America/Sao_Paulo",
  publicouHorarios: true,
  fusoSuposto: false,
  fontesDefasadas: [],
  agendaExternaNuncaLida: false,
    googleCoberturaParcial: false,
};

describe("crm_find_free_slots", () => {
  // Sem isto, `mock.calls[0]` é sempre a chamada do PRIMEIRO teste que rodou — e os
  // casos seguintes passariam a medir um argumento que não é o deles. Foi o que
  // aconteceu ao escrever este arquivo: dois testes leram a janela de 7 dias do caso
  // anterior e acusaram o código de estar errado.
  beforeEach(() => vi.clearAllMocks());

  it("o caminho PADRÃO é relativo — o modelo não sabe que dia é hoje", async () => {
    // A lição está medida em `lib/mcp/tools/retencao.ts`: num turno real o modelo
    // mandou a data do TREINO dele quando pedimos um instante absoluto. Por isso
    // `dias_a_frente` existe e é o caminho que a `description` manda usar.
    respondeCom(SUCESSO);
    await crmFindFreeSlots.handler({ event_type_slug: "consulta", dias_a_frente: 7 }, ctx);

    const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
    const dias = (params.ate.getTime() - params.de.getTime()) / 86_400_000;
    expect(Math.round(dias)).toBe(7);
    // E o relógio é INJETADO na coleta, não lido lá dentro.
    expect(params.agora).toBeInstanceOf(Date);
  });

  it("sem período nenhum, assume 14 dias — não estoura nem devolve vazio", async () => {
    respondeCom(SUCESSO);
    await crmFindFreeSlots.handler({ event_type_slug: "consulta" }, ctx);
    const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
    expect(Math.round((params.ate.getTime() - params.de.getTime()) / 86_400_000)).toBe(14);
  });

  it("a ferramenta fala SLUG, não uuid — o modelo não inventa slug", async () => {
    // `calendar_event_types.slug` existe, nas palavras do próprio schema, para "dar à
    // IA um handle que ela não alucina, ao contrário de um uuid".
    respondeCom(SUCESSO);
    await crmFindFreeSlots.handler({ event_type_slug: "consulta-inicial" }, ctx);
    expect(vi.mocked(horariosLivresDaOrg).mock.calls[0]![2].eventTypeSlug).toBe("consulta-inicial");
  });

  it("um dia civil inclui a noite em Manaus, sem pedir que o modelo calcule UTC", async () => {
    respondeCom({
      ...SUCESSO,
      fusoDaRegra: "America/Manaus",
      slots: [
        // 21h do dia 12 em Manaus: a faixa larga o alcança, e ele é do dia
        // ANTERIOR ao pedido. Sem o filtro pelo dia LOCAL ele vazaria para dentro
        // de uma resposta sobre o dia 13 — a mesma troca de fuso, na outra borda.
        { inicio: new Date("2026-09-13T01:00:00.000Z"), fim: new Date("2026-09-13T01:30:00.000Z") },
        // 21h do dia 13 em Manaus: este foi o horário que o agente perdeu ao
        // consultar 00:00–23:59 UTC, que termina às 19:59 no fuso da regra.
        { inicio: new Date("2026-09-14T01:00:00.000Z"), fim: new Date("2026-09-14T01:30:00.000Z") },
        // Já é madrugada do dia 14 local; a faixa larga pode vê-lo, mas a
        // resposta de um pedido pelo dia 13 não pode oferecê-lo.
        { inicio: new Date("2026-09-14T05:00:00.000Z"), fim: new Date("2026-09-14T05:30:00.000Z") },
      ],
    });
    const r = (await crmFindFreeSlots.handler(
      { event_type_slug: "c", dia: "2026-09-13" },
      ctx,
    )) as { horarios: { inicio: string }[]; total_de_horarios: number };
    expect(r.horarios.map((h) => h.inicio)).toEqual(["2026-09-14T01:00:00.000Z"]);
    expect(r.total_de_horarios).toBe(1);

    const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
    expect(params.de.toISOString()).toBe("2026-09-12T10:00:00.000Z");
    expect(params.ate.toISOString()).toBe("2026-09-14T14:00:00.000Z");
  });

  describe("dia e dias_a_frente juntos: o período COMEÇA no dia (#2889)", () => {
    // O relógio é fixado: o handler lê `new Date()`, e a janela depende de agora.
    const AGORA = new Date("2026-08-20T15:00:00.000Z");
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(AGORA);
    });
    afterEach(() => vi.useRealTimers());

    it("⚠️ dia = HOJE com dias_a_frente — o caso dos modelos GPT — devolve o período, não só hoje", async () => {
      // Auditoria da issue: `{"dia":"<hoje>","dias_a_frente":62}`. Com a precedência
      // do dia (#1436) a janela era só hoje e a resposta saía vazia.
      respondeCom(SUCESSO);
      const r = (await crmFindFreeSlots.handler(
        { event_type_slug: "c", dia: "2026-08-20", dias_a_frente: 62 },
        ctx,
      )) as { horarios: { inicio: string }[]; total_de_horarios: number };
      expect(r.horarios.map((h) => h.inicio)).toEqual(["2026-09-01T14:00:00.000Z"]);
      const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
      expect(params.de.toISOString()).toBe(AGORA.toISOString());
      expect(Math.round((params.ate.getTime() - params.de.getTime()) / 86_400_000)).toBe(62);
    });

    it("⚠️ dia futuro com dias_a_frente = 1 ainda traz o dia pedido inteiro", async () => {
      // "Tem vaga dia 05?" — a janela relativa a agora (o head antigo do #2921)
      // nem chegava ao dia 05; um `ate = de + 1 dia` cortava a tarde de São Paulo.
      respondeCom({
        ...SUCESSO,
        slots: [{ inicio: new Date("2026-09-05T20:00:00.000Z"), fim: new Date("2026-09-05T20:30:00.000Z") }],
      });
      const r = (await crmFindFreeSlots.handler(
        { event_type_slug: "c", dia: "2026-09-05", dias_a_frente: 1 },
        ctx,
      )) as { horarios: { inicio: string }[] };
      expect(r.horarios.map((h) => h.inicio)).toEqual(["2026-09-05T20:00:00.000Z"]);
      const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
      // A faixa larga do dia, igual à de `dia` sozinho.
      expect(params.de.toISOString()).toBe("2026-09-04T10:00:00.000Z");
      expect(params.ate.toISOString()).toBe("2026-09-06T14:00:00.000Z");
    });

    it("dia futuro com dias_a_frente = 7: do dia pedido em diante, sem a véspera", async () => {
      respondeCom({
        ...SUCESSO,
        slots: [
          // 04/09 às 21h em São Paulo: véspera, a faixa larga alcança mas não é do período.
          { inicio: new Date("2026-09-05T00:00:00.000Z"), fim: new Date("2026-09-05T00:30:00.000Z") },
          { inicio: new Date("2026-09-05T14:00:00.000Z"), fim: new Date("2026-09-05T14:30:00.000Z") },
          { inicio: new Date("2026-09-11T20:00:00.000Z"), fim: new Date("2026-09-11T20:30:00.000Z") },
        ],
      });
      const r = (await crmFindFreeSlots.handler(
        { event_type_slug: "c", dia: "2026-09-05", dias_a_frente: 7 },
        ctx,
      )) as { horarios: { inicio: string }[] };
      expect(r.horarios.map((h) => h.inicio)).toEqual([
        "2026-09-05T14:00:00.000Z",
        "2026-09-11T20:00:00.000Z",
      ]);
      const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
      expect(params.de.toISOString()).toBe("2026-09-04T10:00:00.000Z");
      // 7 dias civis a partir de 05/09: até o fim da faixa larga de 11/09.
      expect(params.ate.toISOString()).toBe("2026-09-12T14:00:00.000Z");
    });
  });

  it("`livres_por_dia` conta o que sobra em cada dia ANTES do corte do limite", async () => {
    // Três horários num dia e um no outro, com limite 2: a lista cortada não deixa
    // comparar os dias; a contagem deixa (o dia que está acabando e o mais perto).
    respondeCom({
      ...SUCESSO,
      slots: [
        { inicio: new Date("2026-09-01T13:00:00.000Z"), fim: new Date("2026-09-01T14:30:00.000Z") },
        { inicio: new Date("2026-09-01T14:30:00.000Z"), fim: new Date("2026-09-01T16:00:00.000Z") },
        { inicio: new Date("2026-09-01T16:00:00.000Z"), fim: new Date("2026-09-01T17:30:00.000Z") },
        { inicio: new Date("2026-09-03T13:00:00.000Z"), fim: new Date("2026-09-03T14:30:00.000Z") },
      ],
    });
    const r = (await crmFindFreeSlots.handler({ event_type_slug: "c", limite: 2 }, ctx)) as {
      horarios: unknown[];
      livres_por_dia: Record<string, number>;
    };
    expect(r.horarios).toHaveLength(2);
    expect(r.livres_por_dia).toEqual({ "2026-09-01": 3, "2026-09-03": 1 });
  });

  it("o pedido legítimo de dia único NÃO muda: `dia` sozinho ainda recorta naquele dia", async () => {
    // O trade-off do fix #2889, na outra perna: `dia` sem `dias_a_frente` é o
    // caminho de "o cliente pediu dia 13", e ele segue recortando pelo dia
    // civil (o teste de Manaus acima é a outra perna do mesmo contrato).
    respondeCom(SUCESSO);
    const r = (await crmFindFreeSlots.handler(
      { event_type_slug: "c", dia: "2026-09-05" },
      ctx,
    )) as { horarios: unknown[]; total_de_horarios: number };
    // O único slot do mock é de 2026-09-01: recortado no dia 05, a resposta é
    // vazia mesmo — e vazio AQUI é a resposta certa (dia sem vaga).
    expect(r.total_de_horarios).toBe(0);
    expect(r.horarios).toEqual([]);
    const params = vi.mocked(horariosLivresDaOrg).mock.calls[0]![2];
    // A janela segue sendo a faixa ampla do dia (2026-09-04T10:00Z → 2026-09-06T14:00Z).
    expect(params.de.toISOString()).toBe("2026-09-04T10:00:00.000Z");
    expect(params.ate.toISOString()).toBe("2026-09-06T14:00:00.000Z");
  });

  it("⚠️ a recusa que sai é a do CLIENTE, nunca a do OPERADOR", async () => {
    // DECISÃO 20, e é o teste mais importante deste arquivo. `motivoParaOperador`
    // nomeia CAMPO e PESSOA; o modelo repassa o que recebe, e quem ouve é o paciente.
    // Foi o defeito que gerou `lib/mcp/recusa-para-o-modelo.ts`, cujo cabeçalho conta
    // o caso do "seu perfil atual é agent" chegando ao cliente final.
    respondeCom({
      ok: false,
      codigo: "jornada_mal_configurada",
      motivoParaOperador: "fuso horário inválido (em `timezone`) — agenda de Marina Alves",
      motivoParaCliente: "Os horários ainda não estão disponíveis. Avise que a equipe confirma.",
    });
    const r = (await crmFindFreeSlots.handler({ event_type_slug: "c" }, ctx)) as {
      motivo: string;
      mensagem: string;
    };
    expect(r.motivo).toBe("jornada_mal_configurada");
    expect(r.mensagem).toBe("Os horários ainda não estão disponíveis. Avise que a equipe confirma.");
    expect(r.mensagem).not.toMatch(/timezone|Marina|campo/i);
  });

  it("os dois sinais que a lista vazia esconde chegam ao MODELO", async () => {
    // `publicou_horarios` distingue "não publiquei" de "não tenho vaga" (DECISÃO 1.1);
    // `fuso_suposto` avisa que ninguém escolheu o fuso (DECISÃO 20.2). A IA OFERECE
    // horário — se a marca ficasse só na tela, ela afirmaria com confiança um horário
    // que ninguém confirmou.
    respondeCom({ ...SUCESSO, slots: [], publicouHorarios: false, fusoSuposto: true });
    const r = (await crmFindFreeSlots.handler({ event_type_slug: "c" }, ctx)) as {
      horarios: unknown[];
      publicou_horarios: boolean;
      fuso_suposto: boolean;
    };
    expect(r.horarios).toEqual([]);
    expect(r.publicou_horarios).toBe(false);
    expect(r.fuso_suposto).toBe(true);
  });

  it("CONTROLE: o sucesso devolve os horários em ISO — senão os casos acima passariam por vazio", async () => {
    respondeCom(SUCESSO);
    const r = (await crmFindFreeSlots.handler({ event_type_slug: "c" }, ctx)) as {
      horarios: { inicio: string; fim: string }[];
    };
    expect(r.horarios).toHaveLength(1);
    expect(r.horarios[0]!.inicio).toBe("2026-09-01T14:00:00.000Z");
  });
});


describe("crm_list_appointments", () => {
  beforeEach(() => vi.clearAllMocks());

  it("preserva o nome do contato na resposta consumida pelo prontuário", async () => {
    vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [
      // Datas e fuso são obrigatórios desde o porte do #2523: a resposta carrega
      // também o horário local (`quando`, `fim_quando`).
      { id: "com-contato", contatoId: "contato", contatoNome: "Paciente de teste", titulo: "Consulta",
        iniciaEm: "2026-10-07T17:00:00Z", terminaEm: "2026-10-07T18:00:00Z", fuso: "America/Sao_Paulo" },
      { id: "sem-contato", contatoId: null, contatoNome: null, titulo: "Bloqueio",
        iniciaEm: "2026-10-07T19:00:00Z", terminaEm: "2026-10-07T20:00:00Z", fuso: "America/Sao_Paulo" },
    ] } as never);
    const result = await crmListAppointments.handler({ dia: "2026-10-07" }, ctx);
    expect(result).toMatchObject({ compromissos: [
      { id: "com-contato", contato_id: "contato", contato_nome: "Paciente de teste", titulo: "Consulta" },
      { id: "sem-contato", contato_id: null, contato_nome: null, titulo: "Bloqueio" },
    ] });
  });

  it("⚠️ 'não sei de quem' NÃO vira lista vazia — vira pergunta", async () => {
    // O caso mais importante deste bloco. Lista vazia faria o modelo concluir e dizer
    // ao cliente que ele não tem nada marcado, quando a verdade é que a chamada não
    // tinha recorte. É o mesmo defeito da DECISÃO 1.1 num lugar novo: "não sei" e
    // "não tem" chegando como a mesma resposta.
    vi.mocked(listaAgendamentos).mockResolvedValue({
      ok: false,
      codigo: "sem_alvo",
      motivoParaOperador: "listagem sem recorte: informe contato, lead, dia ou responsável.",
      motivoParaCliente:
        "Preciso saber de quem ou de que dia. Pergunte de qual cliente ou de qual data você quer ver os compromissos.",
    });
    const r = (await crmListAppointments.handler({}, ctx)) as {
      compromissos: unknown[];
      motivo: string;
      mensagem: string;
    };
    expect(r.motivo).toBe("sem_alvo");
    expect(r.mensagem).toMatch(/Pergunte de qual cliente/);
    // E a face do operador não vaza: nada de nome de campo na mensagem do cliente.
    expect(r.mensagem).not.toMatch(/contato, lead, dia ou responsável|recorte/);
  });

  it("lead SEM compromisso devolve lista vazia — e aqui vazio é a resposta certa", async () => {
    // Contraste com o caso acima, e é o que dá sentido a ele: quando o recorte EXISTE
    // e não há nada, vazio é verdade. Sem este par, o teste de cima passaria mesmo se
    // a tool recusasse tudo.
    vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [] });
    const r = (await crmListAppointments.handler(
      { lead_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    )) as { compromissos: unknown[]; motivo?: string };
    expect(r.compromissos).toEqual([]);
    expect(r.motivo).toBeUndefined();
  });

  it("o recorte chega inteiro à regra, e o limite tem padrão", async () => {
    vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [] });
    await crmListAppointments.handler({ contact_id: "22222222-2222-4222-8222-222222222222", dia: "2026-09-01" }, ctx);
    const params = vi.mocked(listaAgendamentos).mock.calls[0]![2];
    expect(params.contactId).toBe("22222222-2222-4222-8222-222222222222");
    expect(params.dia).toBe("2026-09-01");
    expect(params.limite).toBe(20);
  });

  it("a situação vem do vocabulário do banco, não de literais inventados", async () => {
    // Escrevi `scheduled|done|cancelled` no contrato antes de ler a fonte, e os três
    // estavam errados. O shape usa `SITUACOES_DO_AGENDAMENTO`, então um valor fora dela
    // é recusado pelo Zod antes de chegar ao handler.
    const shape = crmListAppointments.inputSchema;
    expect(() => shape.situacao.parse("no_show")).not.toThrow();
    expect(() => shape.situacao.parse("done")).toThrow();
  });
});


describe("crm_list_appointments com período (de/ate)", () => {
  beforeEach(() => vi.clearAllMocks());
  const vazio = () => vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [] });

  it("período vira instantes da parede de São Paulo, ate inclusivo, sem `dia`", async () => {
    vazio();
    await crmListAppointments.handler({ de: "2026-10-12", ate: "2026-10-18" }, ctx);
    const [, org, params] = vi.mocked(listaAgendamentos).mock.calls[0]!;
    expect(org).toBe("org-1");
    expect(params.de).toBe("2026-10-12T03:00:00.000Z");
    expect(params.ate).toBe("2026-10-19T03:00:00.000Z");
    expect(params.dia).toBeNull();
    expect(params.limite).toBe(350); // 7 dias × 50
  });

  it("limite padrão é 50 por dia, e o pedido acima de 50 é aceito até 350", async () => {
    vazio();
    await crmListAppointments.handler({ de: "2026-10-12", ate: "2026-10-13" }, ctx);
    expect(vi.mocked(listaAgendamentos).mock.calls[0]![2].limite).toBe(100);
    await crmListAppointments.handler({ de: "2026-10-12", ate: "2026-10-12", limite: 300 }, ctx);
    expect(vi.mocked(listaAgendamentos).mock.calls[1]![2].limite).toBe(300);
    expect(crmListAppointments.inputSchema.limite.safeParse(350).success).toBe(true);
    expect(crmListAppointments.inputSchema.limite.safeParse(351).success).toBe(false);
  });

  it("devolve os mesmos campos, na ordem de início que a coleta entrega", async () => {
    vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [
      { id: "seg", titulo: "A", iniciaEm: "2026-10-12T12:00:00Z", terminaEm: "2026-10-12T13:00:00Z",
        fuso: "America/Sao_Paulo", situacao: "confirmed", contatoId: "c", contatoNome: "X", donoId: "u" },
      { id: "qua", titulo: "B", iniciaEm: "2026-10-14T12:00:00Z", terminaEm: "2026-10-14T13:00:00Z",
        fuso: "America/Sao_Paulo", situacao: "pending", contatoId: null, contatoNome: null, donoId: "u" },
    ] } as never);
    const r = (await crmListAppointments.handler({ de: "2026-10-12", ate: "2026-10-18" }, ctx)) as {
      compromissos: Array<Record<string, unknown>>;
    };
    expect(r.compromissos.map((c) => c.id)).toEqual(["seg", "qua"]);
    expect(Object.keys(r.compromissos[0]!).sort()).toEqual([
      "atendente_id", "atendente_nome", "atendente_trilha", "chegou_em", "contato_id", "contato_nome", "em_atendimento_em", "fim",
      "fim_quando", "fuso", "id", "inicio", "meet_state", "meeting_url", "quando", "situacao", "titulo",
    ]);
  });

  it.each([
    [{ de: "2026-10-12", ate: "2026-10-19" }, /8 dias; o máximo é 7/],
    [{ de: "2026-10-18", ate: "2026-10-12" }, /antes de `de`/],
    [{ de: "2026-10-12" }, /juntos/],
    [{ ate: "2026-10-12" }, /juntos/],
    [{ dia: "2026-10-12", de: "2026-10-12", ate: "2026-10-12" }, /OU/],
    [{ de: "2026-02-30", ate: "2026-03-01" }, /datas reais/],
  ])("período inválido %o é recusado com erro claro, sem consultar", async (input, msg) => {
    await expect(crmListAppointments.handler(input, ctx)).rejects.toThrow(msg);
    expect(listaAgendamentos).not.toHaveBeenCalled();
  });

  it("sem período, nada muda: dia, limite padrão 20 e teto 50", async () => {
    vazio();
    await crmListAppointments.handler({ dia: "2026-10-12", limite: 50 }, ctx);
    const params = vi.mocked(listaAgendamentos).mock.calls[0]![2];
    expect(params).toEqual({
      contactId: null, leadId: null, dia: "2026-10-12", ownerUserId: null, situacao: null, limite: 50,
    });
    await expect(crmListAppointments.handler({ dia: "2026-10-12", limite: 51 }, ctx)).rejects.toThrow(/máximo é 50/);
  });

  it("o escopo continua obrigatório: agenda:read alcança, token sem escopo não", async () => {
    const { hasMcpToolScope } = await import("@/lib/mcp/agenda-scope");
    expect(crmListAppointments.requiresScope).toBe("mcp:read");
    expect(hasMcpToolScope(["agenda:read"], crmListAppointments.name, crmListAppointments.requiresScope)).toBe(true);
    expect(hasMcpToolScope(["outro:read"], crmListAppointments.name, crmListAppointments.requiresScope)).toBe(false);
  });
});

describe("crm_list_appointments: nome e trilha de quem atende (Prontuário)", () => {
  beforeEach(() => vi.clearAllMocks());

  const A = "aaaaaaaa-0000-4000-8000-000000000001"; // escolheu a trilha 5
  const B = "bbbbbbbb-0000-4000-8000-000000000002"; // usa a derivada
  const C = "cccccccc-0000-4000-8000-000000000003"; // colega sem compromisso
  const X = "dddddddd-0000-4000-8000-000000000004"; // só de OUTRA organização
  const linhas = [
    { organization_id: "org-1", user_id: A, calendar_trilha: 5, revoked_at: null },
    { organization_id: "org-1", user_id: B, calendar_trilha: null, revoked_at: null },
    { organization_id: "org-1", user_id: C, calendar_trilha: null, revoked_at: null },
    { organization_id: "org-2", user_id: B, calendar_trilha: 3, revoked_at: null },
    { organization_id: "org-2", user_id: X, calendar_trilha: null, revoked_at: null },
  ];
  const nomes: Record<string, string> = { [A]: "Dra. Ana", [B]: "Dr. Bruno" };

  // Dublê mínimo do service role: aplica os filtros de verdade, para o teste
  // reprovar se o filtro de organização sumir.
  function clienteFalso() {
    const filtros: Array<[string, unknown]> = [];
    const builder = {
      select: () => builder,
      eq: (col: string, v: unknown) => (filtros.push([col, v]), builder),
      is: (col: string, v: unknown) => (filtros.push([col, v]), builder),
      then: (res: (r: { data: unknown[]; error: null }) => unknown) =>
        res({
          data: linhas.filter((l) => filtros.every(([c, v]) => (l as Record<string, unknown>)[c] === v)),
          error: null,
        }),
    };
    const from = vi.fn(() => builder);
    const supabase = {
      from,
      auth: { admin: { getUserById: async (id: string) => ({
        data: { user: { email: `${id}@exemplo.com`, user_metadata: { full_name: nomes[id] } } },
      }) } },
    } as unknown as SupabaseClient;
    return { supabase, from, filtros };
  }

  const comp = (id: string, donoId: string | null) => ({
    id, titulo: "Consulta", iniciaEm: "2026-11-09T12:00:00Z", terminaEm: "2026-11-09T13:00:00Z",
    fuso: "America/Sao_Paulo", situacao: "confirmed", contatoId: null, contatoNome: null, donoId,
  });

  it("escolhida vence, derivada é a da tela, sem dono é null — e só a equipe desta organização conta", async () => {
    vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [
      comp("a", A), comp("b", B), comp("b2", B), comp("livre", null),
    ] } as never);
    const { supabase, from, filtros } = clienteFalso();
    const r = (await crmListAppointments.handler({ dia: "2026-11-09" }, { ...ctx, supabase })) as {
      compromissos: Array<Record<string, unknown>>;
    };
    const { trilhasEfetivasDaEquipe } = await import("@/lib/agenda/tipos");
    // A MESMA regra da tela, sobre a equipe da org-1 (A, B, C) — X e a trilha 3 de B
    // na org-2 não entram.
    const daTela = trilhasEfetivasDaEquipe(linhas.filter((l) => l.organization_id === "org-1"));
    expect(r.compromissos.map((c) => [c.id, c.atendente_nome, c.atendente_trilha])).toEqual([
      ["a", "Dra. Ana", 5],
      ["b", "Dr. Bruno", daTela.get(B)],
      ["b2", "Dr. Bruno", daTela.get(B)],
      ["livre", null, null],
    ]);
    expect(daTela.get(B)).not.toBe(3);
    expect(filtros).toContainEqual(["organization_id", "org-1"]);
    expect(from).toHaveBeenCalledTimes(1); // uma consulta só, não N+1
    expect(JSON.stringify(r)).not.toContain("@exemplo.com");
  });

  it("sem nenhum dono, não consulta nada", async () => {
    vi.mocked(listaAgendamentos).mockResolvedValue({ ok: true, agendamentos: [comp("livre", null)] } as never);
    const { supabase, from } = clienteFalso();
    const r = (await crmListAppointments.handler({ dia: "2026-11-09" }, { ...ctx, supabase })) as {
      compromissos: Array<Record<string, unknown>>;
    };
    expect(r.compromissos[0]).toMatchObject({ atendente_id: null, atendente_nome: null, atendente_trilha: null });
    expect(from).not.toHaveBeenCalled();
  });
});

describe("as escritas de agenda", () => {
  beforeEach(() => vi.clearAllMocks());

  it("⚠️ ApiError do handler vira RESPOSTA — exceção mataria o turno", async () => {
    // O caso que dá nome a este bloco. Numa rota HTTP lançar é certo: o wrapper
    // traduz em status. Numa ferramenta MCP a exceção sobe pela ponte e o assistente
    // EMUDECE na frente do cliente, no meio de uma conversa sobre marcar consulta.
    vi.mocked(idDoTipoPorSlug).mockResolvedValue({ id: "t-1", nome: "Consulta" });
    vi.mocked(handlers.marcarAgendamentoHandler).mockRejectedValue(
      new ApiError(409, "agenda_horario_indisponivel", undefined, "req-1", "slot tomado"),
    );

    const r = (await crmBookAppointment.handler(
      { event_type_slug: "consulta", starts_at: "2026-09-01T14:00:00Z", contact_id: "c-1" },
      ctx,
    )) as { marcado: boolean; motivo: string; mensagem: string };

    expect(r.marcado).toBe(false);
    expect(r.motivo).toBe("agenda_horario_indisponivel");
    // E a recusa ENSINA o próximo passo — não só nega.
    expect(r.mensagem).toMatch(/crm_find_free_slots/);
  });

  it("cada código traz o ensino DELE, não uma frase genérica", async () => {
    // Recusa que só nega faz o modelo tentar de novo IGUAL — é o caso medido em
    // `retencao.ts`, onde ele repetiu a mesma data de 2023 e queimou o turno.
    vi.mocked(handlers.cancelarAgendamentoHandler).mockRejectedValue(
      new ApiError(409, "agenda_ja_cancelado", undefined, "req-1"),
    );
    const r = (await crmCancelAppointment.handler(
      { appointment_id: "11111111-1111-4111-8111-111111111111", reason: "cliente avisou" },
      ctx,
    )) as { cancelado: boolean; mensagem: string };
    expect(r.cancelado).toBe(false);
    expect(r.mensagem).toMatch(/não é erro|siga sem desmarcar/i);
  });

  it("CONTROLE: erro de INFRA sobe — a distinção é o ponto", async () => {
    // Sem este caso, `semDerrubarOTurno` poderia engolir TUDO e o teste acima
    // continuaria verde. Limite de negócio vira resposta; infra quebrada tem de
    // subir, senão o worker acha que funcionou e a linha morre em silêncio.
    vi.mocked(handlers.alterarAgendamentoHandler).mockRejectedValue(new Error("conexão caiu"));
    await expect(
      crmRescheduleAppointment.handler(
        { appointment_id: "22222222-2222-4222-8222-222222222222", new_starts_at: "2026-09-02T10:00:00Z" },
        ctx,
      ),
    ).rejects.toThrow("conexão caiu");
  });

  it("slug desconhecido é recusado ANTES de chamar o handler", async () => {
    vi.mocked(idDoTipoPorSlug).mockResolvedValue(null);
    const r = (await crmBookAppointment.handler(
      { event_type_slug: "nao-existe", starts_at: "2026-09-01T14:00:00Z", contact_id: "c-1" },
      ctx,
    )) as { marcado: boolean; motivo: string; mensagem: string };
    expect(r.motivo).toBe("tipo_desconhecido");
    expect(r.mensagem).toMatch(/nao-existe|não existe atendimento/);
    expect(handlers.marcarAgendamentoHandler).not.toHaveBeenCalled();
  });

  it("remarcar chama ALTERAR, nunca cancelar+marcar", async () => {
    // O contrato do DevVivo e a DECISÃO 25: é o MESMO compromisso mudando de hora.
    // Cancelar e recriar faria a timeline contar que o cliente desistiu e voltou.
    vi.mocked(handlers.alterarAgendamentoHandler).mockResolvedValue({ id: "a-1" });
    await crmRescheduleAppointment.handler(
      { appointment_id: "33333333-3333-4333-8333-333333333333", new_starts_at: "2026-09-02T10:00:00Z" },
      ctx,
    );
    expect(handlers.alterarAgendamentoHandler).toHaveBeenCalledTimes(1);
    expect(handlers.cancelarAgendamentoHandler).not.toHaveBeenCalled();
    expect(handlers.marcarAgendamentoHandler).not.toHaveBeenCalled();
  });

  it("a organização vem do CONTEXTO do agente, nunca do argumento", async () => {
    // O handler recebe `organization_id` por parâmetro justamente para servir à tool,
    // e pelo MCP o client é service-role: a RLS não filtra. Se isto vier do input, é
    // vazamento entre organizações.
    vi.mocked(handlers.cancelarAgendamentoHandler).mockResolvedValue({ id: "a-1" });
    await crmCancelAppointment.handler(
      { appointment_id: "44444444-4444-4444-8444-444444444444", reason: "cliente pediu" },
      ctx,
    );
    expect(vi.mocked(handlers.cancelarAgendamentoHandler).mock.calls[0]![1].organization_id).toBe("org-1");
  });
});

describe('Meet no contrato do atendimento',()=>{
 it('booking pendente transporta contexto interno e não promete link pronto/enviado',async()=>{
  vi.mocked(idDoTipoPorSlug).mockResolvedValue({id:'tipo'} as never);
  vi.mocked(handlers.marcarAgendamentoHandler).mockResolvedValue({id:'appointment',meeting_state:'pending',meeting_url:null});
  const meetingBooking={sourceJobId:'job',claim:{worker_id:'worker',acquired_at:'2026-09-06 10:00:00.123456+00'},boundary:{organization_id:ctx.organizationId,contact_id:'contact',conversation_id:'conversation',service_revision:1,demanda_id:null,demanda_revision:null}};
  const result=await crmBookAppointment.handler({event_type_slug:'meet',starts_at:'2030-01-01T12:00:00Z',contact_id:'contact'},{...ctx,meetingBooking});
  expect(handlers.marcarAgendamentoHandler).toHaveBeenCalledWith(ctx.supabase,expect.objectContaining({meetingBooking}),expect.anything());
  expect(result).toMatchObject({marcado:true,compromisso:{meeting_state:'pending',meeting_url:null},mensagem:expect.stringContaining('link ainda está sendo criado')});
  expect(crmBookAppointment.inputSchema).not.toHaveProperty('meetingBooking');expect(crmBookAppointment.inputSchema).not.toHaveProperty('authorized');
 });
 it('lista retorna URL pronta utilizável, mas não URL quando pendente',async()=>{
  vi.mocked(listaAgendamentos).mockResolvedValue({ok:true,agendamentos:[{id:'ready',iniciaEm:'2030-01-01T12:00:00Z',terminaEm:'2030-01-01T13:00:00Z',fuso:'UTC',meetingState:'ready',meetingUrl:'https://meet.google.com/abc-defg-hij'},{id:'pending',iniciaEm:'2030-01-01T12:00:00Z',terminaEm:'2030-01-01T13:00:00Z',fuso:'UTC',meetingState:'pending',meetingUrl:'https://meet.google.com/old-link'}]} as never);
  const result=await crmListAppointments.handler({contact_id:'contact'},ctx);
  expect(JSON.stringify(result)).toContain('https://meet.google.com/abc-defg-hij');expect(JSON.stringify(result)).not.toContain('old-link');
 });
});

describe("idempotência da marcação", () => {
  it("encaminha a chave externa e o job estável ao handler compartilhado", async () => {
    vi.clearAllMocks();
    vi.mocked(idDoTipoPorSlug).mockResolvedValue({ id: "t-1", nome: "Consulta" });
    vi.mocked(handlers.marcarAgendamentoHandler).mockResolvedValue({
      id: "a-1",
      status: "confirmed",
      meeting_state: "none",
      meeting_url: null,
    });

    await crmBookAppointment.handler(
      {
        event_type_slug: "consulta",
        starts_at: "2026-09-01T14:00:00Z",
        contact_id: "11111111-1111-4111-8111-111111111111",
      },
      {
        ...ctx,
        idempotencyKey: "00000000-0000-4000-8000-0000000000cc",
        sourceJobId: "00000000-0000-4000-8000-0000000000bb",
      },
    );

    expect(vi.mocked(handlers.marcarAgendamentoHandler).mock.calls[0]?.[1]).toMatchObject({
      idempotencyKey: "00000000-0000-4000-8000-0000000000cc",
      sourceJobId: "00000000-0000-4000-8000-0000000000bb",
    });
  });
});

describe("a unidade do horário chega ao modelo, e a falta dela ensina", () => {
  const VITORIA = "ea730000-0000-4000-8000-000000000001";
  const SERRA = "ea730000-0000-4000-8000-000000000002";

  it("cada horário livre traz `unit_id` e o nome da unidade, para o modelo copiar e falar", async () => {
    vi.clearAllMocks();
    respondeCom({
      ...SUCESSO,
      slots: [
        { inicio: new Date("2026-09-01T14:00:00Z"), fim: new Date("2026-09-01T14:50:00Z"), unitId: VITORIA },
        { inicio: new Date("2026-09-01T15:00:00Z"), fim: new Date("2026-09-01T15:50:00Z"), unitId: null },
      ],
      nomesDasUnidades: { [VITORIA]: "Vitória" },
    });
    const r = (await crmFindFreeSlots.handler({ event_type_slug: "c" }, ctx)) as {
      horarios: { unit_id: string | null; unidade: string | null }[];
    };
    expect(r.horarios.map((h) => [h.unit_id, h.unidade])).toEqual([
      [VITORIA, "Vitória"],
      [null, null],
    ]);
  });

  it("sem unidade possível, a recusa lista as unidades com o id, em vez do 409 cru", async () => {
    vi.clearAllMocks();
    vi.mocked(idDoTipoPorSlug).mockResolvedValue({ id: "t-1", nome: "Drenagem" });
    vi.mocked(handlers.marcarAgendamentoHandler).mockRejectedValue(
      new ApiError(
        409,
        "agenda_unidade_obrigatoria",
        { unidades: [{ id: VITORIA, nome: "Vitória" }, { id: SERRA, nome: "Serra" }] },
        "req-1",
      ),
    );
    const r = (await crmBookAppointment.handler(
      { event_type_slug: "drenagem", starts_at: "2026-09-01T14:00:00Z", contact_id: "c-1" },
      ctx,
    )) as { marcado: boolean; motivo: string; mensagem: string };
    expect(r.marcado).toBe(false);
    expect(r.motivo).toBe("agenda_unidade_obrigatoria");
    expect(r.mensagem).toContain(`Vitória (unit_id ${VITORIA})`);
    expect(r.mensagem).toContain(`Serra (unit_id ${SERRA})`);
    expect(r.mensagem).not.toContain("—");
  });
});
