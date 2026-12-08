import { describe, expect, it } from "vitest";

import {
  descreveEvento,
  duracaoLegivel,
  refDoNo,
  resumoDoNo,
  rotuloDaAresta,
  rotuloDoStatus,
  type NoDoDossie,
} from "./eventos-legiveis";
import type { FlowNode } from "./graph-schema";
import { EVENTO_ACAO_ADIADA, EVENTO_CLASSIFICACAO_ESPERANDO, EVENTO_TURNO_DESCARTADO } from "./node-handlers";
import { DICIONARIO } from "@/lib/i18n/dicionario";

const espera: FlowNode = {
  id: "wait-1",
  type: "wait",
  label: "Deixa esfriar",
  position: { x: 0, y: 0 },
  config: { mode: "fixed", duration_ms: 14_400_000 },
};

const nos: Record<string, NoDoDossie> = {
  "wait-1": resumoDoNo(espera),
  "action-1": resumoDoNo({
    id: "action-1",
    type: "action",
    label: "Primeira cutucada",
    position: { x: 0, y: 0 },
    config: { mode: "ai_message", prompt_hint: "lembre do orçamento enviado" },
  }),
};

function evento(over: Partial<Parameters<typeof descreveEvento>[0]> = {}) {
  return {
    id: "e1",
    node_id: "wait-1",
    event_type: "wait_started",
    payload: {} as Record<string, unknown>,
    created_at: "2026-08-10T12:00:00.000Z",
    ...over,
  };
}

describe("duracaoLegivel", () => {
  it("fala em minutos, horas e dias — a unidade que a pessoa usaria", () => {
    expect(duracaoLegivel(1_800_000)).toBe("30 minutos");
    expect(duracaoLegivel(3_600_000)).toBe("1 hora");
    expect(duracaoLegivel(14_400_000)).toBe("4 horas");
    expect(duracaoLegivel(172_800_000)).toBe("2 dias");
  });

  it("valor impossível não vira número esquisito na tela", () => {
    expect(duracaoLegivel(Number.NaN)).toBe("tempo indefinido");
    expect(duracaoLegivel(-1)).toBe("tempo indefinido");
  });
});

describe("resumoDoNo", () => {
  it("descreve o que o nó faz sem entregar a instrução do prompt", () => {
    const r = resumoDoNo({
      id: "a",
      type: "action",
      label: "Cutucada",
      position: { x: 0, y: 0 },
      config: { mode: "ai_message", prompt_hint: "SEGREDO DO PROMPT" },
    });
    expect(r.resumo).not.toContain("SEGREDO DO PROMPT");
    expect(r.resumo).toContain("agente escreve");
  });

  it("texto fixo não menciona o agente", () => {
    const r = resumoDoNo({
      id: "a",
      type: "action",
      label: "Saudação",
      position: { x: 0, y: 0 },
      config: { mode: "text", body: "Olá, qual é o seu nome?" },
    });
    expect(r.resumo).toBe("envia um texto fixo");
  });

  it("a espera adaptativa mostra a faixa que o dono do fluxo configurou", () => {
    const r = resumoDoNo({
      id: "w",
      type: "wait",
      label: "Espera",
      position: { x: 0, y: 0 },
      config: { mode: "smart", min_ms: 3_600_000, max_ms: 86_400_000 },
    });
    expect(r.resumo).toBe("espera adaptativa, entre 1 hora e 1 dia");
  });
});

describe("refDoNo — o alvo nunca some", () => {
  it("usa o nome que a pessoa deu ao passo", () => {
    expect(refDoNo("wait-1", nos)).toBe("Deixa esfriar");
  });

  it("passo fora do grafo pinado aparece DITO como id, não escondido", () => {
    // Registro sem o dono é indiagnosticável: "falhou" sem onde não serve para
    // nada. Feio e verdadeiro ganha de bonito e mudo.
    expect(refDoNo("wait-99", nos)).toContain("wait-99");
    expect(refDoNo("wait-99", nos)).toContain("não existe mais");
  });

  it("evento sem nó não inventa um", () => {
    expect(refDoNo(null, nos)).toBe("sem passo associado");
  });
});

describe("descreveEvento", () => {
  it("traduz o passo do motor e diz onde ele aconteceu", () => {
    const r = descreveEvento(
      evento({ event_type: "node_advanced", payload: { next_node_id: "action-1" } }),
      nos, "pt-BR",
    );
    expect(r.titulo).toBe("Seguiu em frente");
    expect(r.detalhe).toBe("foi para Primeira cutucada");
    expect(r.onde).toBe("Deixa esfriar");
    expect(r.autor).toBe("motor");
  });

  it("envio pelo modelo de reserva é dito no detalhe; envio da IA não tem detalhe", () => {
    const reserva = descreveEvento(evento({ event_type: "action_sent", payload: { via: "modelo_de_reserva" } }), nos, "pt-BR");
    expect(reserva.detalhe).toBe("pelo modelo de reserva: a IA não escreveu a mensagem");
    expect(descreveEvento(evento({ event_type: "action_sent", payload: {} }), nos, "pt-BR").detalhe).toBeNull();
  });

  it("primeiro envio que saiu sem a leitura da conversa (porteiro) é dito no detalhe, nos dois idiomas", () => {
    const semLeitura = evento({ event_type: "action_sent", payload: { porteiro: "sem_leitura" } });
    expect(descreveEvento(semLeitura, nos, "pt-BR").detalhe).toBe(
      "sem ler a conversa antes: a leitura falhou e a mensagem saiu mesmo assim",
    );
    expect(descreveEvento(semLeitura, nos, "es").detalhe).toBe(
      "sin leer la conversación antes: la lectura falló y el mensaje salió igual",
    );
    const juntas = evento({ event_type: "action_sent", payload: { via: "modelo_de_reserva", porteiro: "sem_leitura" } });
    expect(descreveEvento(juntas, nos, "pt-BR").detalhe).toBe(
      "pelo modelo de reserva: a IA não escreveu a mensagem; sem ler a conversa antes: a leitura falhou e a mensagem saiu mesmo assim",
    );
  });

  it("primeiro envio que saiu porque a promessa já esperou o limite (porteiro) é dito no detalhe, nos dois idiomas", () => {
    const teto = evento({ event_type: "action_sent", payload: { porteiro: "teto_da_espera" } });
    expect(descreveEvento(teto, nos, "pt-BR").detalhe).toBe("a promessa já tinha esperado o limite, e a mensagem saiu");
    expect(descreveEvento(teto, nos, "es").detalhe).toBe("la promesa ya había esperado el límite, y el mensaje salió");
  });

  it("a espera do porteiro (promessa no prazo) diz quando relê e por quê, nos dois idiomas", () => {
    const espera = evento({
      event_type: "action_deferred",
      payload: { until: "2026-12-09T12:00:00.000Z", reason: "porteiro_espera", motivo: "o contato ficou de pagar amanhã" },
    });
    const pt = descreveEvento(espera, nos, "pt-BR");
    expect(pt.titulo).toBe("Esperou: o agente leu a conversa e viu uma promessa no prazo");
    expect(pt.detalhe).toMatch(/^lê a conversa de novo em .+; o contato ficou de pagar amanhã$/);
    expect(descreveEvento(espera, nos, "es").detalhe).toMatch(/^vuelve a leer la conversación el .+; o contato ficou de pagar amanhã$/);
    // Não é a janela de horário: a frase da janela não aparece.
    expect(pt.detalhe).not.toContain("janela");
  });

  it("segurar pelo retorno agendado é dito como espera, não como falha", () => {
    const r = descreveEvento(
      evento({ event_type: "held_by_return", payload: { next_eval_at: "2026-10-03T12:00:00.000Z" } }),
      nos,
      "pt-BR",
    );
    expect(r.titulo).toBe("Segurou o fluxo por causa de um retorno agendado");
    expect(r.detalhe).toMatch(/^volta a andar em .+, depois do retorno$/);
  });

  it("o passo de IA segurado pelo teto de envios do número diz o teto e quando tenta de novo, com espanhol", () => {
    for (const reason of ["warmup_cap", "daily_cap"]) {
      for (const idioma of ["pt-BR", "es"] as const) {
        const r = descreveEvento(
          evento({ event_type: EVENTO_ACAO_ADIADA, payload: { until: "2026-12-11T07:00:00.000Z", reason } }),
          nos,
          idioma,
        );
        expect(r.titulo).toBe("Segurou o envio: o número atingiu o limite de mensagens de hoje");
        expect(DICIONARIO[r.titulo]?.es).toBeTruthy();
        expect(r.detalhe).not.toContain("{ate}");
        expect(r.detalhe).not.toContain("janela");
        if (idioma === "pt-BR") expect(r.detalhe).toMatch(/^tenta de novo em /);
      }
    }
  });

  it("o passo adiado que um retorno segurou na volta é dito como o held_by_return, com espanhol", () => {
    for (const idioma of ["pt-BR", "es"] as const) {
      const r = descreveEvento(
        evento({ event_type: EVENTO_ACAO_ADIADA, payload: { until: "2026-12-10T11:30:00.000Z", reason: "retorno" } }),
        nos,
        idioma,
      );
      expect(r.titulo).toBe("Segurou o fluxo por causa de um retorno agendado");
      expect(DICIONARIO[r.titulo]?.es).toBeTruthy();
      expect(r.detalhe).not.toContain("{ate}");
      expect(r.detalhe).not.toContain("janela");
      if (idioma === "pt-BR") expect(r.detalhe).toMatch(/^volta a andar em .+, depois do retorno$/);
      else expect(r.detalhe).not.toContain("volta a andar");
    }
  });

  it("a falha carrega a mensagem E o passo — nunca uma sem a outra", () => {
    const r = descreveEvento(
      evento({ event_type: "node_failed", payload: { error: "flow_version_not_found" } }),
      nos, "pt-BR",
    );
    expect(r.detalhe).toBe("flow_version_not_found");
    expect(r.onde).toBe("Deixa esfriar");
  });

  it("intervenção humana é marcada como humana — é o que separa decisão de automatismo", () => {
    expect(descreveEvento(evento({ event_type: "paused_manual" }), nos, "pt-BR").autor).toBe("pessoa");
    expect(descreveEvento(evento({ event_type: "reactivity_replied" }), nos, "pt-BR").autor).toBe("cliente");
  });

  it("adiar por janela fechada é lido como ESPERA, não como defeito — e com a data", () => {
    // Porte do upstream a1c6c4d1e. Sem esta linha o passo mais longo do dossiê
    // cai no `default` e o operador lê defeito onde houve obediência ao horário.
    const r = descreveEvento(
      evento({
        node_id: "action-1",
        event_type: EVENTO_ACAO_ADIADA,
        payload: { until: "2026-08-11T12:00:00.000Z", reason: "outside_window" },
      }),
      nos,
      "pt-BR",
    );
    expect(r.titulo).toBe("Segurou o envio até o horário permitido");
    expect(r.detalhe).toContain("envia em");
    expect(r.autor).toBe("motor");
  });

  it("adiamento por caso aberto diz que a equipe ainda vai responder (não fala em janela)", () => {
    for (const idioma of ["pt-BR", "es"] as const) {
      const r = descreveEvento(
        evento({
          event_type: EVENTO_ACAO_ADIADA,
          payload: { until: "2026-11-10T23:22:00.000Z", reason: "caso_aguardando_equipe" },
        }),
        nos,
        idioma,
      );
      expect(r.titulo).toBe("Adiado: a equipe ainda vai responder um caso aberto");
      expect(DICIONARIO[r.titulo]?.es).toBeTruthy();
      expect(r.detalhe).not.toContain("{ate}");
      expect(r.detalhe).not.toContain("janela");
    }
  });

  it("o adiamento com data sai traduzido em espanhol (a frase interpolada não acha o dicionário na tela)", () => {
    // O dossiê chama t(lido.detalhe) com a frase JÁ montada; uma frase com data
    // nunca bate numa chave do dicionário. A tradução tem de acontecer aqui.
    const r = descreveEvento(
      evento({
        node_id: "action-1",
        event_type: EVENTO_ACAO_ADIADA,
        payload: { until: "2026-08-11T12:00:00.000Z", reason: "outside_window" },
      }),
      nos,
      "es",
    );
    expect(r.detalhe).toMatch(/^la ventana estaba cerrada; envía el /);
    expect(r.detalhe).not.toContain("{ate}");
  });

  it("o turno descartado pela PAUSA da inscrição aponta a pausa (#2262), com espanhol", () => {
    const r = descreveEvento(
      evento({ node_id: "action-1", event_type: EVENTO_TURNO_DESCARTADO, payload: { motivo: "inscricao_pausada" } }),
      nos,
      "pt-BR",
    );
    expect(r.titulo).toBe("O envio deste passo foi descartado porque a inscrição está pausada");
    expect(r.detalhe).toBe("sai num envio novo quando a inscrição for retomada");
    for (const frase of [r.titulo, r.detalhe ?? ""]) expect(DICIONARIO[frase]?.es, `sem espanhol: ${frase}`).toBeTruthy();
  });

  it("o classificar que espera a resposta diz que ESPERA, e até quando: não parece travado", () => {
    const r = descreveEvento(
      evento({ node_id: "action-1", event_type: EVENTO_CLASSIFICACAO_ESPERANDO, payload: { until: "2026-08-11T12:00:00.000Z" } }),
      nos,
      "pt-BR",
    );
    expect(r.titulo).toBe("Esperando a resposta do cliente");
    expect(r.detalhe).toMatch(/^se ele não responder até .+, o fluxo segue sem a resposta$/);
    expect(r.autor).toBe("motor");
  });

  it("a carência vencida sem resposta diz POR QUE seguiu, não só que seguiu", () => {
    const r = descreveEvento(
      evento({ event_type: "node_advanced", payload: { next_node_id: "action-1", class: "no_reply" } }),
      nos,
      "pt-BR",
    );
    expect(r.titulo).toBe("O cliente não respondeu dentro do prazo");
    expect(r.detalhe).toBe("foi para Primeira cutucada");
  });

  it("tipo desconhecido não vira jargão disfarçado de frase, mas também não some", () => {
    const r = descreveEvento(evento({ event_type: "passo_que_ainda_nao_existe" }), nos, "pt-BR");
    expect(r.titulo).toBe("Passo registrado pelo motor");
    // O código aparece porque é EXATAMENTE aqui que quem diagnostica precisa dele.
    expect(r.detalhe).toContain("passo_que_ainda_nao_existe");
  });
});

describe("rotuloDaAresta", () => {
  it("diz QUANDO o caminho é seguido, em português", () => {
    expect(rotuloDaAresta({ id: "e", source: "a", target: "b", priority: 0, condition: { type: "always" } })).toBe(
      "caminho normal",
    );
    expect(
      rotuloDaAresta({
        id: "e",
        source: "a",
        target: "b",
        priority: 0,
        condition: { type: "class_match", value: "no_reply" },
      }),
    ).toBe("quando ninguém responde");
    expect(
      rotuloDaAresta({
        id: "e",
        source: "a",
        target: "b",
        priority: 0,
        condition: { type: "cond_result", value: false },
      }),
    ).toBe("quando a condição é falsa");
    // v1 e v2 leem a MESMA classe com a MESMA frase — é o risco que centralizar
    // o dicionário mata: o mesmo fluxo lido de dois jeitos conforme a versão.
    expect(
      rotuloDaAresta({
        id: "e",
        source: "a",
        target: "b",
        priority: 0,
        condition: { type: "class_match", value: "quente" },
      }),
    ).toBe("quando a IA classifica a resposta como “quente”");
  });
});

describe("rotuloDoStatus", () => {
  it("as duas pausas NÃO se chamam igual — decisões diferentes dependem disso", () => {
    expect(rotuloDoStatus("paused_manual")).toBe("Pausado por uma pessoa");
    expect(rotuloDoStatus("paused_handoff")).toBe("Pausado (atendimento humano)");
  });
});

describe("rotuloDaAresta — o ramo nomeado do grafo v2", () => {
  const classify: FlowNode = {
    id: "ac1",
    type: "ai_classify",
    label: "Interpreta",
    position: { x: 0, y: 0 },
    config: {
      classes: ["quente", "frio"],
      branches: [
        { id: "b-quente", label: "quente" },
        { id: "b-frio", label: "frio" },
      ],
      grace_timeout_ms: 900_000,
      target: "last_reply",
    },
  };
  const aresta = (branchId: string) => ({
    id: "e",
    source: "ac1",
    target: "x",
    priority: 0,
    condition: { type: "branch" as const, branch_id: branchId },
  });

  it("usa o NOME que a pessoa deu ao ramo, que só existe no nó — e diz que quem julgou foi a IA", () => {
    expect(rotuloDaAresta(aresta("b-quente"), classify)).toBe(
      "quando a IA classifica a resposta como “quente”",
    );
  });

  it("sem o nó de origem, NÃO ecoa o branch_id — ele é identificador interno", () => {
    // A distinguibilidade entre duas opções vem do rótulo do DESTINO, que a
    // lista de saídas do dossiê mostra ao lado da frase.
    expect(rotuloDaAresta(aresta("b-quente"))).toBe("por um caminho sem nome");
  });

  it("ramo que o nó não declara mais também não vira id na tela", () => {
    expect(rotuloDaAresta(aresta("b-sumiu"), classify)).toBe("por um caminho sem nome");
  });

  it("regra do negócio não se lê como resposta de ninguém", () => {
    const condicao: FlowNode = {
      id: "c1",
      type: "condition",
      label: "Confere o negócio",
      position: { x: 0, y: 0 },
      config: {
        branching: "per_check",
        combinator: "and",
        checks: [
          { id: "r-quente", label: "Lead quente", field: "tag", op: "eq", value: "quente" },
          { id: "r-passos", field: "steps_taken", op: "gte", value: 3 },
        ],
      },
    };
    const paraRamo = (id: string) => ({
      id: "e",
      source: "c1",
      target: "x",
      priority: 0,
      condition: { type: "branch" as const, branch_id: id },
    });

    expect(rotuloDaAresta(paraRamo("r-quente"), condicao)).toBe("quando vale a regra “Lead quente”");
    // Regra sem nome vira a condição POR EXTENSO — `regra-2` na tela é o que o
    // vocabulário existe para impedir.
    expect(rotuloDaAresta(paraRamo("r-passos"), condicao)).not.toContain("r-passos");
    expect(rotuloDaAresta(paraRamo("r-passos"), condicao)).toMatch(/^quando /);
  });

  it("os ramos reservados do contrato viram frase sem depender do nó", () => {
    expect(rotuloDaAresta(aresta("no_reply"))).toBe("quando ninguém responde");
    expect(rotuloDaAresta(aresta("true"))).toBe("quando a condição é verdadeira");
    expect(rotuloDaAresta(aresta("false"))).toBe("quando a condição é falsa");
  });
});

describe("os eventos que o plano de tempo trouxe", () => {
  it("o pedido de PLANEJAMENTO não se disfarça de pedido de mensagem", () => {
    // Os dois são `turn_enqueued`; só o `purpose` os separa. Uma linha que
    // descreve o passo errado é pior que uma genérica: não parece errada.
    const planejar = descreveEvento(
      evento({ node_id: null, event_type: "turn_enqueued", payload: { purpose: "plan_timing" } }),
      nos, "pt-BR",
    );
    expect(planejar.titulo).toBe("Pediu ao agente para planejar os tempos de espera");

    const mensagem = descreveEvento(
      evento({ event_type: "turn_enqueued", payload: { purpose: "send_message" } }),
      nos, "pt-BR",
    );
    expect(mensagem.titulo).toBe("Pediu ao agente para escrever a mensagem");

    // O passo de mídia não pede nada ao agente.
    const midia = descreveEvento(
      evento({ event_type: "turn_enqueued", payload: { purpose: "send_message", mode: "media" } }),
      nos, "pt-BR",
    );
    expect(midia.titulo).toBe("Agendou o envio da mídia");
  });

  it("o plano decidido vira frase, não `código: timing_plan_decidido`", () => {
    const r = descreveEvento(
      evento({ event_type: "timing_plan_decidido", payload: { esperas: { "wait-1": {}, "wait-2": {} } } }),
      nos, "pt-BR",
    );
    expect(r.titulo).toBe("O agente decidiu quanto esperar em cada passo");
    expect(r.detalhe).toBe("2 esperas planejadas");
  });

  it("desistir do plano é um FATO na timeline, não silêncio", () => {
    const r = descreveEvento(evento({ event_type: "timing_plan_desistido" }), nos, "pt-BR");
    expect(r.titulo).toBe("Seguiu sem o plano de tempo");
    expect(r.detalhe).toContain("máximo configurado");
  });
});

describe("passo pulado pelas 24h do Instagram", () => {
  it("mostra que o passo foi pulado e a razão, sem falar em encerramento", () => {
    const lido = descreveEvento(
      evento({ node_id: "action-1", event_type: "action_pulado", payload: { reason: "Passo pulado: fora das 24h do Instagram." } }),
      nos,
      "pt-BR",
    );
    expect(lido.titulo).toBe("Passo pulado, o fluxo seguiu");
    expect(lido.detalhe).toBe("Passo pulado: fora das 24h do Instagram.");
  });
});

describe("prazo vencido (presença marcada semanas depois da consulta)", () => {
  it("a espera vencida e a mensagem pulada viram frases, com o prazo devido", () => {
    const payload = { reason: "prazo_vencido", devido_em: "2026-10-08T03:00:00.000Z", atraso_ms: 20 * 86_400_000 };
    const espera = descreveEvento(evento({ event_type: "node_advanced", payload: { ...payload, next_node_id: "action-1" } }), nos, "pt-BR");
    expect(espera.titulo).toBe("O prazo desta espera já tinha passado");
    expect(espera.detalhe).toContain("a mensagem seguinte não será enviada");
    const pulada = descreveEvento(
      evento({ node_id: "action-1", event_type: "action_skipped_overdue", payload: { ...payload, reason: "acao_vencida" } }),
      nos,
      "pt-BR",
    );
    expect(pulada.titulo).toBe("Mensagem não enviada: o prazo já tinha passado");
    expect(pulada.detalhe).toContain("o fluxo seguiu até a próxima espera");
    expect(pulada.detalhe).not.toContain("{quando}");
    const junto = descreveEvento(evento({ node_id: "action-1", event_type: "node_skipped_overdue", payload }), nos, "pt-BR");
    expect(junto.titulo).toBe("Passo pulado: a mensagem antes dele não foi enviada");
    const trocada = descreveEvento(evento({ event_type: "superseded_by_newer_appointment", payload: {} }), nos, "pt-BR");
    expect(trocada.titulo).toBe("Encerrado: o paciente compareceu a uma consulta mais recente");
  });
});
