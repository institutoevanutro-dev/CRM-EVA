import { describe, expect, it } from "vitest";

import { FalhaDaClinicorp } from "./cliente";
import {
  corpoDoAgendamento,
  criarNaClinicorp,
  desmarcarNaClinicorp,
  jsonComInteiros,
  lerCategoriasDaClinicorp,
  lerClinicasDaClinicorp,
  pacienteDaClinicorp,
  telefoneParaAClinicorp,
} from "./marcacao";

/**
 * A escrita na Clinicorp contra o formato do Swagger oficial
 * (https://sistema.clinicorp.com/api-docs/), com receptor falso e paciente
 * fictício. Nenhuma chamada real.
 */
const CREDENCIAL = { usuario: "usuario-ficticio", token: "token-ficticio", assinante: null };
const PACIENTE = { nome: "Carla Teste", telefone: "+5527999990000", email: "carla@exemplo.test" };
// Acima de 2^53: no `number` do JavaScript perderia o último dígito.
const ID_GRANDE = "9007199254740993";

const AGENDAMENTO = {
  // 05/12/2030, 10:00 às 11:30 em São Paulo (UTC-3).
  inicio: new Date("2030-12-05T13:00:00.000Z"),
  fim: new Date("2030-12-05T14:30:00.000Z"),
  fuso: "America/Sao_Paulo",
  profissionalId: ID_GRANDE,
  clinicaId: "5759793708400640",
  categoriaId: "1234567890125",
  procedimento: "Avaliação",
  paciente: PACIENTE,
  pacienteId: null,
};

type Pedido = { url: URL; metodo: string; cabecalhos: Headers; corpo: string | null };

function receptor(responder: (p: Pedido) => Response) {
  const pedidos: Pedido[] = [];
  const fetchImpl = (async (entrada: URL | string, init?: RequestInit) => {
    const p = {
      url: new URL(String(entrada)),
      metodo: init?.method ?? "GET",
      cabecalhos: new Headers(init?.headers),
      corpo: typeof init?.body === "string" ? init.body : null,
    };
    pedidos.push(p);
    return responder(p);
  }) as typeof fetch;
  return { pedidos, fetchImpl };
}
const resposta = (corpo: unknown, status = 200) =>
  new Response(typeof corpo === "string" ? corpo : JSON.stringify(corpo), { status });

describe("corpoDoAgendamento", () => {
  it("monta o corpo de create_appointment_by_api: o dia à meia-noite local, horas da clínica, ids exatos", () => {
    const texto = corpoDoAgendamento(AGENDAMENTO);
    // O id acima de 2^53 vai como NÚMERO e sem perder dígito.
    expect(texto).toContain(`"Dentist_PersonId":${ID_GRANDE}`);
    expect(JSON.parse(texto)).toEqual({
      // O exemplo do Swagger: "2025-04-12T03:00:00.000Z" = meia-noite de São Paulo.
      date: "2030-12-05T03:00:00.000Z",
      fromTime: "10:00",
      toTime: "11:30",
      Dentist_PersonId: Number(ID_GRANDE),
      Clinic_BusinessId: 5759793708400640,
      CategoryId: 1234567890125,
      Procedures: "Avaliação",
      PatientName: "Carla Teste",
      MobilePhone: "(27) 99999-0000",
      Email: "carla@exemplo.test",
    });
  });

  it("com o paciente achado na Clinicorp, vai só o id dele: nome, telefone e e-mail não saem", () => {
    const corpo = JSON.parse(corpoDoAgendamento({ ...AGENDAMENTO, pacienteId: "333333333333", categoriaId: null }));
    expect(corpo.Patient_PersonId).toBe(333333333333);
    expect(corpo).not.toHaveProperty("PatientName");
    expect(corpo).not.toHaveProperty("MobilePhone");
    expect(corpo).not.toHaveProperty("Email");
    expect(corpo).not.toHaveProperty("CategoryId");
  });

  it("sem nome no CRM, o nome vira o telefone (a agenda de lá não fica com linha em branco)", () => {
    const corpo = JSON.parse(corpoDoAgendamento({ ...AGENDAMENTO, paciente: { nome: null, telefone: "+5527999990000", email: null } }));
    expect(corpo.PatientName).toBe("(27) 99999-0000");
    expect(corpo).not.toHaveProperty("Email");
  });
});

describe("telefoneParaAClinicorp e jsonComInteiros", () => {
  it("formata celular e fixo do Brasil e deixa o estrangeiro como veio", () => {
    expect(telefoneParaAClinicorp("+5527999990000")).toBe("(27) 99999-0000");
    expect(telefoneParaAClinicorp("552733330000")).toBe("(27) 3333-0000");
    expect(telefoneParaAClinicorp("+351912345678")).toBe("+351912345678");
    expect(telefoneParaAClinicorp(null)).toBeNull();
  });

  it("só vira número o que é inteiro declarado; texto com dígitos em outra chave segue texto", () => {
    expect(jsonComInteiros({ a: "123", b: "123", c: "12a" }, ["a", "c"])).toBe('{"a":123,"b":"123","c":"12a"}');
  });
});

describe("criarNaClinicorp", () => {
  it("POST com Basic e JSON; lê o id de [{Status: CREATED, id}] sem arredondar", async () => {
    const { pedidos, fetchImpl } = receptor(() => resposta(`[{"Status":"CREATED","id":${ID_GRANDE}}]`));
    expect(await criarNaClinicorp(CREDENCIAL, AGENDAMENTO, fetchImpl)).toBe(ID_GRANDE);
    const [p] = pedidos;
    expect(p!.metodo).toBe("POST");
    expect(p!.url.pathname.endsWith("/appointment/create_appointment_by_api")).toBe(true);
    expect(p!.cabecalhos.get("content-type")).toBe("application/json");
    expect(p!.cabecalhos.get("authorization")).toBe(
      `Basic ${Buffer.from("usuario-ficticio:token-ficticio").toString("base64")}`,
    );
    // O paciente vai no CORPO; nunca na URL.
    expect(p!.url.toString()).not.toMatch(/Carla|99999/);
  });

  it("conta de grupo leva o subscriber_id", async () => {
    const { pedidos, fetchImpl } = receptor(() => resposta([{ Status: "CREATED", id: 1 }]));
    await criarNaClinicorp({ ...CREDENCIAL, assinante: "grupo-ficticio" }, AGENDAMENTO, fetchImpl);
    expect(pedidos[0]!.url.searchParams.get("subscriber_id")).toBe("grupo-ficticio");
  });

  it.each([
    [400, "recusada"],
    [401, "credencial"],
    [403, "credencial"],
    [500, "indisponivel"],
  ])("HTTP %i vira %s, sem a resposta de lá no erro", async (status, motivo) => {
    const { fetchImpl } = receptor(() => resposta({ PatientName: "Carla Teste" }, status));
    const erro = await criarNaClinicorp(CREDENCIAL, AGENDAMENTO, fetchImpl).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(FalhaDaClinicorp);
    expect((erro as FalhaDaClinicorp).motivo).toBe(motivo);
    expect(String((erro as Error).message)).not.toContain("Carla");
  });

  it("sem id na resposta é formato; Status diferente de CREATED é recusa; rede caída é indisponível", async () => {
    const semId = receptor(() => resposta([{ Status: "CREATED" }]));
    await expect(criarNaClinicorp(CREDENCIAL, AGENDAMENTO, semId.fetchImpl)).rejects.toMatchObject({ motivo: "formato" });
    const outro = receptor(() => resposta([{ Status: "ERROR", id: 5 }]));
    await expect(criarNaClinicorp(CREDENCIAL, AGENDAMENTO, outro.fetchImpl)).rejects.toMatchObject({ motivo: "recusada" });
    const caiu = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await expect(criarNaClinicorp(CREDENCIAL, AGENDAMENTO, caiu)).rejects.toMatchObject({ motivo: "indisponivel" });
  });
});

describe("desmarcarNaClinicorp", () => {
  it("POST cancel_appointment com {subscriber_id, id}; sem assinante salvo, vai o Usuário API", async () => {
    const { pedidos, fetchImpl } = receptor(() => resposta([{ Id: 1, PatientName: "Carla Teste" }]));
    await desmarcarNaClinicorp(CREDENCIAL, ID_GRANDE, fetchImpl);
    await desmarcarNaClinicorp({ ...CREDENCIAL, assinante: "grupo-ficticio" }, "7", fetchImpl);
    expect(pedidos.map((p) => [p.metodo, p.url.pathname.split("/").slice(-2).join("/"), JSON.parse(p.corpo!)])).toEqual([
      ["POST", "appointment/cancel_appointment", { subscriber_id: "usuario-ficticio", id: ID_GRANDE }],
      ["POST", "appointment/cancel_appointment", { subscriber_id: "grupo-ficticio", id: "7" }],
    ]);
  });
});

describe("pacienteDaClinicorp", () => {
  const achado = (corpo: unknown, status = 200) => receptor(() => resposta(corpo, status));

  it("acha pelo telefone (só dígitos) e usa o id quando o primeiro nome bate, sem acento nem caixa", async () => {
    const { pedidos, fetchImpl } = achado({ PatientId: 333333333333, Name: "CÁRLA de Souza Teste", Status: "ACTIVE" });
    expect(await pacienteDaClinicorp(CREDENCIAL, PACIENTE, fetchImpl)).toBe("333333333333");
    expect(pedidos[0]!.url.pathname.endsWith("/patient/get")).toBe(true);
    expect(pedidos[0]!.url.searchParams.get("Phone")).toBe("5527999990000");
  });

  it("telefone de outra pessoa da família, paciente inativo ou não achado: sem id", async () => {
    expect(await pacienteDaClinicorp(CREDENCIAL, PACIENTE, achado({ PatientId: 1, Name: "Joana Teste", Status: "ACTIVE" }).fetchImpl)).toBeNull();
    expect(await pacienteDaClinicorp(CREDENCIAL, PACIENTE, achado({ PatientId: 1, Name: "Carla", Status: "INACTIVE" }).fetchImpl)).toBeNull();
    expect(await pacienteDaClinicorp(CREDENCIAL, PACIENTE, achado({ message: "Not found" }, 400).fetchImpl)).toBeNull();
    expect(await pacienteDaClinicorp(CREDENCIAL, PACIENTE, achado({}, 500).fetchImpl)).toBeNull();
  });

  it("credencial recusada interrompe; sem nome ou telefone, nem pergunta", async () => {
    await expect(pacienteDaClinicorp(CREDENCIAL, PACIENTE, achado({}, 401).fetchImpl)).rejects.toMatchObject({
      motivo: "credencial",
    });
    const { pedidos, fetchImpl } = achado({ PatientId: 1, Name: "Carla" });
    expect(await pacienteDaClinicorp(CREDENCIAL, { ...PACIENTE, nome: null }, fetchImpl)).toBeNull();
    expect(await pacienteDaClinicorp(CREDENCIAL, { ...PACIENTE, telefone: null }, fetchImpl)).toBeNull();
    expect(pedidos).toHaveLength(0);
  });
});

describe("as opções da tela", () => {
  it("clínicas: id e nome, sem endereço nem e-mail (o formato de /business/list)", () => {
    expect(
      lerClinicasDaClinicorp([
        { id: 5759793708400640, CompanyId: 1, BusinessName: "Razão Fictícia", Name: "Unidade Fictícia", Address: "Rua X", Email: "u@exemplo.test" },
        { id: "nao-e-id", Name: "fora" },
      ]),
    ).toEqual([{ id: "5759793708400640", nome: "Unidade Fictícia" }]);
  });

  it("categorias: id e descrição (o formato de /appointment/list_categories)", () => {
    expect(lerCategoriasDaClinicorp([{ id: 1234567890125, Description: "Avaliação", Color: "#FF5733" }])).toEqual([
      { id: "1234567890125", nome: "Avaliação" },
    ]);
  });

  it("resposta que não é lista é erro de formato", () => {
    expect(() => lerClinicasDaClinicorp({})).toThrow(FalhaDaClinicorp);
  });
});
