import { describe, expect, it } from "vitest";

import { DICIONARIO } from "@/lib/i18n/dicionario";

import {
  ASSUNTO_PADRAO,
  ERRO_CANAL_DESCONECTADO,
  ERRO_CANAL_SEM_SUPORTE,
  ERRO_ENVIO_INCERTO,
  ERRO_EXPIRADO,
  ERRO_NUMERO_SEM_WHATSAPP,
  ERRO_ORIGEM_ENCERRADA,
  TITULO_DO_HANDOFF,
  encurtar,
  escolherResponsavel,
  haQuantoTempo,
  horaCurta,
  linkDaConversa,
  linkDaTarefa,
  linkDoCaso,
  primeiroNome,
  rotuloDaEntrega,
  statusDaTarefaPeloDesfecho,
  textoDoCasoNovo,
  textoDoHandoff,
  textoDoLembrete,
  tituloDaTarefaDoCaso,
} from "./regras";

describe("quem recebe", () => {
  const donos = new Map([
    ["clinico", "erick"],
    [ASSUNTO_PADRAO, "padrao"],
  ]);

  it("o dono do assunto", () => {
    expect(escolherResponsavel({ assunto: "clinico", donos, permitidos: null })).toBe("erick");
  });
  it("assunto sem dono cai no padrão", () => {
    expect(escolherResponsavel({ assunto: "financeiro", donos, permitidos: null })).toBe("padrao");
  });
  it("dono que não enxerga o número cai no padrão", () => {
    expect(escolherResponsavel({ assunto: "clinico", donos, permitidos: new Set(["padrao"]) })).toBe("padrao");
  });
  it("número que ninguém enxerga: ninguém recebe", () => {
    expect(escolherResponsavel({ assunto: "clinico", donos, permitidos: new Set() })).toBeNull();
  });
  it("sem dono e sem padrão: ninguém (fica como hoje)", () => {
    expect(escolherResponsavel({ assunto: "duvida", donos: new Map(), permitidos: null })).toBeNull();
  });
});

describe("como a tarefa fecha quando o caso fecha", () => {
  it.each<[string, "done" | "cancelled" | null]>([
    ["resolved", "done"],
    ["escalated", "done"],
    ["cancelled", "cancelled"],
    ["awaiting_lead", null],
    ["awaiting_human", null],
  ])("%s → %s", (status, esperado) => {
    expect(statusDaTarefaPeloDesfecho(status)).toBe(esperado);
  });
});

describe("os textos do WhatsApp (spec, ao pé da letra)", () => {
  const link = "https://crm.clinica.test/app/ai/cases?caso=c1";

  it("caso novo: quatro linhas", () => {
    expect(textoDoCasoNovo({ assunto: "Clínico", titulo: "Pedido de receita", paciente: "Vagner", link })).toBe(
      "Atendimento para você (Clínico)\nPedido de receita\nPaciente: Vagner\nAbrir: https://crm.clinica.test/app/ai/cases?caso=c1",
    );
  });

  it("a tarefa do caso tem título neutro: o assunto, nunca o título do caso (LGPD)", () => {
    const titulo = tituloDaTarefaDoCaso("Clínico");
    expect(titulo).toBe("Atendimento para você (Clínico)");
    // A mesma frase abre o WhatsApp, que vai só ao número do responsável e esse sim leva o título.
    const zap = textoDoCasoNovo({ assunto: "Clínico", titulo: "Dúvida sobre endometriose", paciente: "Vagner", link });
    expect(zap.split("\n")[0]).toBe(titulo);
    expect(titulo).not.toContain("endometriose");
  });

  it("pedido de atendente: título fixo, sem dado além do primeiro nome", () => {
    expect(textoDoHandoff({ paciente: "Vagner", link: "https://crm.clinica.test/app/inbox/v1" })).toBe(
      `${TITULO_DO_HANDOFF}\nPaciente: Vagner\nAbrir: https://crm.clinica.test/app/inbox/v1`,
    );
  });

  it("pedido de atendente: o título não afirma quem pediu nem por quê", () => {
    // O motor usa este título para TODA passagem da IA para a equipe: pedido do
    // paciente, mas também resposta sem confiança, cliente insatisfeito e teto de
    // gasto com IA (`HandoffReason`, lib/ai/handoff/orchestrator.ts). "Um paciente
    // pediu para falar com uma pessoa" era falso em todas menos uma, na Tarefa e
    // no WhatsApp do responsável.
    expect(TITULO_DO_HANDOFF).not.toMatch(/pediu|solicitou|quer falar/i);
    expect(TITULO_DO_HANDOFF).toBe("Uma conversa precisa de uma pessoa");
  });

  it("lembrete: contagem, título encurtado e há quanto tempo", () => {
    expect(
      textoDoLembrete({ n: 2, teto: 3, titulo: "Pedido de receita e exames laboratoriais", horas: 49, link }),
    ).toBe(
      'Lembrete (2 de 3): o atendimento "Pedido de receita e exames…" espera sua decisão há 2 dias.\nAbrir: https://crm.clinica.test/app/ai/cases?caso=c1',
    );
  });

  it("só o primeiro nome, e nunca vazio", () => {
    expect(primeiroNome("  Vagner Fictício da Silva ")).toBe("Vagner");
    expect(primeiroNome(null)).toBe("sem nome");
    expect(primeiroNome("   ")).toBe("sem nome");
  });

  it("primeiro nome nunca vaza telefone nem identificador técnico", () => {
    for (const v of ["5527999998888", "+5527999998888", "543134@lid", "Contato 543134", "🌸"]) {
      expect(primeiroNome(v)).toBe("sem nome");
    }
    expect(primeiroNome("Cliente Anonimizado #12")).toBe("Cliente");
  });

  it("encurtar corta na palavra e não mexe no que já é curto", () => {
    expect(encurtar("Pedido de receita e exames laboratoriais")).toBe("Pedido de receita e exames…");
    expect(encurtar("Curto")).toBe("Curto");
  });

  it("encurtar não parte emoji ao meio", () => {
    const saida = encurtar("🌸".repeat(40));
    expect(saida).toBe(`${"🌸".repeat(30)}…`);
    expect(saida).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    // Limite ímpar: contando por unidade UTF-16, o corte cairia no meio do par.
    expect(encurtar("🌸".repeat(40), 31)).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it("há quanto tempo", () => {
    expect(haQuantoTempo(0.2)).toBe("há uma hora");
    expect(haQuantoTempo(5)).toBe("há 5 horas");
    expect(haQuantoTempo(24)).toBe("há um dia");
    expect(haQuantoTempo(49)).toBe("há 2 dias");
  });

  it("há quanto tempo: arredonda coerente e aguenta entrada inválida", () => {
    expect(haQuantoTempo(23.5)).toBe("há um dia");
    expect(haQuantoTempo(47)).toBe("há 2 dias");
    expect(haQuantoTempo(NaN)).toBe(haQuantoTempo(0));
    expect(haQuantoTempo(-3)).toBe(haQuantoTempo(0));
    expect(haQuantoTempo(0)).toBe("há uma hora");
    expect(haQuantoTempo(1)).toBe("há uma hora");
    expect(haQuantoTempo(23)).toBe("há 23 horas");
    expect(haQuantoTempo(48)).toBe("há 2 dias");
  });

  it("os links valem com e sem barra no fim da URL do CRM", () => {
    expect(linkDoCaso("https://crm.clinica.test/", "c1")).toBe("https://crm.clinica.test/app/ai/cases?caso=c1");
    expect(linkDaConversa("https://crm.clinica.test", "v1")).toBe("https://crm.clinica.test/app/inbox/v1");
  });
});

describe("rótulo da entrega em Atendimentos", () => {
  it("avisado às HHhMM", () => {
    const quando = new Date(2026, 11, 5, 14, 2);
    expect(horaCurta(quando)).toBe("14h02");
    expect(rotuloDaEntrega({ status: "enviado", enviado_em: quando.toISOString(), erro: null })).toEqual({
      chave: "avisado às {hora}",
      hora: "14h02",
    });
  });

  it("cada situação diz o estado real da fila", () => {
    expect(rotuloDaEntrega({ status: "sem_whatsapp", enviado_em: null, erro: null })?.chave).toBe(
      "não avisado: sem WhatsApp",
    );
    expect(rotuloDaEntrega({ status: "pendente", enviado_em: null, erro: null })?.chave).toBe(
      "aviso na fila do WhatsApp",
    );
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_CANAL_DESCONECTADO })?.chave).toBe(
      "não avisado: o WhatsApp falhou",
    );
  });

  it("envio incerto não diz 'falhou': a mensagem pode ter saído", () => {
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_ENVIO_INCERTO })?.chave).toBe(
      "aviso talvez enviado: o WhatsApp não confirmou",
    );
  });

  it("número sem conta no WhatsApp é diferente de pessoa sem número cadastrado", () => {
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_NUMERO_SEM_WHATSAPP })?.chave).toBe(
      "não avisado: o número não tem WhatsApp",
    );
  });

  it("canal que não envia aviso e aviso expirado dizem a verdade (o expirado pode ter saído)", () => {
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_CANAL_SEM_SUPORTE })?.chave).toBe(
      "não avisado: este canal não envia avisos",
    );
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_EXPIRADO })?.chave).toBe(
      "aviso não confirmado: expirou na fila",
    );
  });

  it("todo rótulo tem espanhol (a tela passa a chave por t() dinâmico, que a varredura de i18n não lê)", () => {
    const entregas = [
      { status: "enviado", enviado_em: null, erro: null },
      { status: "sem_whatsapp", enviado_em: null, erro: null },
      { status: "pendente", enviado_em: null, erro: null },
      { status: "falhou", enviado_em: null, erro: ERRO_CANAL_DESCONECTADO },
      { status: "falhou", enviado_em: null, erro: ERRO_ENVIO_INCERTO },
      { status: "falhou", enviado_em: null, erro: ERRO_NUMERO_SEM_WHATSAPP },
      { status: "falhou", enviado_em: null, erro: ERRO_CANAL_SEM_SUPORTE },
      { status: "falhou", enviado_em: null, erro: ERRO_EXPIRADO },
    ] as const;
    for (const e of entregas) {
      const chave = rotuloDaEntrega(e)!.chave;
      expect(DICIONARIO[chave]?.es, `'${chave}' sem espanhol`).toBeTruthy();
    }
  });

  it("origem encerrada e caso sem aviso não têm rótulo", () => {
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_ORIGEM_ENCERRADA })).toBeNull();
    expect(rotuloDaEntrega(null)).toBeNull();
  });
});

describe("de onde a tarefa veio", () => {
  const doPedido = { case_id: null, avisos_ao_responsavel: [{ origem: "handoff", conversation_id: "v1" }] };
  it("a tarefa do caso abre o atendimento", () => {
    expect(linkDaTarefa({ case_id: "c1" }, "agent")).toEqual({ href: "/app/ai/cases?caso=c1", rotulo: "Abrir atendimento" });
  });
  it("a tarefa do pedido de atendente abre a conversa", () => {
    expect(linkDaTarefa(doPedido, "manager")).toEqual({ href: "/app/inbox/v1", rotulo: "Abrir conversa" });
  });
  it("tarefa solta não ganha link", () => {
    expect(linkDaTarefa({ case_id: null, avisos_ao_responsavel: [] }, "admin")).toBeNull();
    expect(linkDaTarefa({}, "admin")).toBeNull();
  });
  it("quem não abre casos nem conversas (viewer, provider, papel desconhecido) não ganha o link", () => {
    for (const papel of ["viewer", "provider", null, undefined, "inventado"]) {
      expect(linkDaTarefa({ case_id: "c1" }, papel)).toBeNull();
      expect(linkDaTarefa(doPedido, papel)).toBeNull();
    }
  });
});
