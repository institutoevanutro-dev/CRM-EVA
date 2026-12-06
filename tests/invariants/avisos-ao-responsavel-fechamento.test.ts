/**
 * Avisos ao responsável — como a tarefa FECHA (spec 2026-12-05).
 *
 * A tarefa do caso acompanha o desfecho do caso; a do pedido de atendente fecha
 * quando a conversa volta para a IA ou quando a equipe escreve ao paciente
 * (Decisão do plano 4). O contrário não vale: concluir a tarefa NÃO fecha o caso.
 *
 * E duas redes da entrega que só a rodada de hora em hora exercita: o erro de
 * registrar o ritmo depois de um envio bom não reenvia, e nenhum aviso fica
 * `pendente` para sempre (24 h e expira).
 *
 * Arquivo próprio, e não mais casos no do motor: `tests/invariants/**` existente
 * é congelado pela cerca `freeze-invariants`; acrescentar arquivo é permitido.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  entregar,
  esvaziarAvisosPendentes,
  fecharTarefaDoCaso,
  fecharTarefasDeHandoffRespondidas,
  fecharTarefasDoHandoff,
  processarCasoAberto,
  processarHandoff,
  type DecisaoDeRitmo,
  type DepsDoAviso,
} from "@/lib/avisos-ao-responsavel/motor";
import { ERRO_EXPIRADO, ERRO_ORIGEM_ENCERRADA } from "@/lib/avisos-ao-responsavel/regras";
import type { Queryable } from "@/lib/agent-engine/queue/queue";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 4,
});
afterAll(() => pool.end());

const ORG = randomUUID();
const OUTRA = randomUUID();
const DONO = randomUUID();
const CANAL = randomUUID();

function deps(
  o: { ritmo?: DecisaoDeRitmo; registrarLanca?: boolean; travaLanca?: boolean; db?: Queryable; adiantarMs?: number } = {},
) {
  const registros: string[] = [];
  const envios: string[] = [];
  const d: DepsDoAviso = {
    db: o.db ?? pool,
    agora: () => new Date(Date.now() + (o.adiantarMs ?? 0)),
    urlDoApp: "https://crm.clinica.test",
    esperar: async () => {},
    ritmo: {
      comTrava: async (_org, _canalId, acao) => {
        if (o.travaLanca) throw new Error("trava fora");
        return acao({
          decidir: async () => o.ritmo ?? { liberado: true, esperaMs: 0 },
          registrar: async () => {
            if (o.registrarLanca) throw new Error("ledger fora");
          },
        });
      },
    },
    enviar: async (_org, _canal, _digitos, texto) => {
      envios.push(texto);
      return { ok: true };
    },
    registro: {
      tarefaCriada: async () => {},
      tarefaFechada: async (_org, t, status) => {
        registros.push(`fechada:${t.id}:${status}`);
      },
      avisoEntregue: async () => {},
    },
  };
  return { d, registros, envios };
}

async function conversa(): Promise<{ contato: string; conversa: string }> {
  const contato = randomUUID();
  const id = randomUUID();
  await pool.query(
    "insert into contacts(id, organization_id, name, phone_number) values ($1, $2, 'Vagner Fictício', $3)",
    [contato, ORG, `+55279${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`],
  );
  await pool.query(
    `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1, $2, $3, $4, 'open', false)`,
    [id, ORG, contato, CANAL],
  );
  return { contato, conversa: id };
}

async function casoComTarefa(
  d: DepsDoAviso = deps().d,
  titulo = "Pedido de receita",
): Promise<{ caso: string; conversa: string }> {
  const { conversa: cv } = await conversa();
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, $3, 'resumo', 'bloqueio', 'clinico') returning id`,
    [ORG, cv, titulo],
  );
  await processarCasoAberto(d, ORG, rows[0]!.id);
  return { caso: rows[0]!.id, conversa: cv };
}

async function handoffComTarefa(d: DepsDoAviso = deps().d): Promise<{ contato: string; conversa: string; item: string }> {
  const { contato, conversa: cv } = await conversa();
  await pool.query("update conversations set last_handoff_at = now() where id = $1", [cv]);
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
     values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
    [ORG, contato],
  );
  await processarHandoff(d, ORG, rows[0]!.id, contato);
  return { contato, conversa: cv, item: rows[0]!.id };
}

async function statusDaTarefa(coluna: "case_id" | "aviso_id", id: string): Promise<string> {
  const { rows } = await pool.query<{ status: string }>(
    `select status from crm_tasks where organization_id = $1 and ${coluna} = $2`,
    [ORG, id],
  );
  return rows[0]!.status;
}

async function avisoDoCaso(origemId: string) {
  const { rows } = await pool.query<{ id: string; status: string; erro: string | null; proxima_tentativa_em: Date }>(
    `select id, status, erro, proxima_tentativa_em from avisos_ao_responsavel
      where organization_id = $1 and origem_id = $2`,
    [ORG, origemId],
  );
  return rows[0]!;
}

const UMA_HORA = 3_600_000;
const janelaFechada = () => deps({ ritmo: { liberado: false, proximaEm: new Date(Date.now() + UMA_HORA) } }).d;

/** Deixa o aviso vencido agora (sai da espera da janela). */
async function vencer(origemId: string, idadeHoras = 0) {
  await pool.query(
    `update avisos_ao_responsavel
        set created_at = now() - make_interval(hours => $3), proxima_tentativa_em = now() - interval '1 minute'
      where organization_id = $1 and origem_id = $2`,
    [ORG, origemId, idadeHoras],
  );
}

async function mensagem(contato: string, cv: string, m: { direction: string; sent_via: string; sent_by_user_id: string | null }) {
  await pool.query(
    `insert into messages(organization_id, conversation_id, channel_session_id, contact_id, type, direction,
                          status, body, sent_via, sent_by_user_id)
     values ($1, $2, $3, $4, 'text', $5, 'sent', 'oi', $6, $7)`,
    [ORG, cv, CANAL, contato, m.direction, m.sent_via, m.sent_by_user_id],
  );
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Avisos fechamento"],
    [OUTRA, "Outra fechamento"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  await pool.query("insert into auth.users(id,email) values($1,$2)", [DONO, `${DONO}@fechamento.test`]);
  await pool.query(
    `insert into user_organizations(user_id, organization_id, role, accepted_at, whatsapp_avisos)
     values ($1, $2, 'agent', now(), '5527990001301')`,
    [DONO, ORG],
  );
  await pool.query(
    `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
     values ($1, $2, 'waha', $3, 'WORKING', '\\x00'::bytea)`,
    [CANAL, ORG, `fechamento-${CANAL.slice(0, 8)}`],
  );
  for (const assunto of ["clinico", "padrao"]) {
    await pool.query(
      "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, $2, $3)",
      [ORG, assunto, DONO],
    );
  }
});

describe("avisos ao responsável — a tarefa fecha", () => {
  it("o desfecho do caso fecha a tarefa: resolvido e escalado → done, cancelado → cancelled, esperando o cliente → continua aberta", async () => {
    for (const [statusDoCaso, esperado] of [
      ["resolved", "done"],
      ["escalated", "done"],
      ["cancelled", "cancelled"],
      ["awaiting_lead", "pending"],
    ] as const) {
      const { caso } = await casoComTarefa();
      const { d, registros } = deps();
      const fechadas = await fecharTarefaDoCaso(d, ORG, caso, statusDoCaso);
      expect(await statusDaTarefa("case_id", caso), statusDoCaso).toBe(esperado);
      expect(fechadas).toBe(esperado === "pending" ? 0 : 1);
      expect(registros).toHaveLength(fechadas);
    }
  });

  it("concluir a tarefa na tela de Tarefas não fecha o caso", async () => {
    const { caso } = await casoComTarefa();
    await pool.query("update crm_tasks set status = 'done' where organization_id = $1 and case_id = $2", [ORG, caso]);
    const { rows } = await pool.query<{ status: string }>("select status from agent_cases where id = $1", [caso]);
    expect(rows[0]!.status).toBe("awaiting_human");
  });

  it("a conversa que volta para a IA fecha a tarefa do pedido de atendente", async () => {
    const { conversa: cv, item } = await handoffComTarefa();
    expect(await fecharTarefasDoHandoff(deps().d, ORG, cv)).toBe(1);
    expect(await statusDaTarefa("aviso_id", item)).toBe("done");
  });

  it("mensagem do paciente ou da IA não fecha a tarefa; a primeira da equipe fecha na rodada de hora em hora", async () => {
    const { contato, conversa: cv, item } = await handoffComTarefa();
    await mensagem(contato, cv, { direction: "inbound", sent_via: "crm", sent_by_user_id: null });
    await mensagem(contato, cv, { direction: "outbound", sent_via: "ai", sent_by_user_id: null });
    await fecharTarefasDeHandoffRespondidas(deps().d);
    expect(await statusDaTarefa("aviso_id", item)).toBe("pending");

    await mensagem(contato, cv, { direction: "outbound", sent_via: "user", sent_by_user_id: DONO });
    expect(await fecharTarefasDeHandoffRespondidas(deps().d)).toBeGreaterThanOrEqual(1);
    expect(await statusDaTarefa("aviso_id", item)).toBe("done");
  });

  it("id de outra organização não fecha nada", async () => {
    const { caso } = await casoComTarefa();
    const { conversa: cv, item } = await handoffComTarefa();
    expect(await fecharTarefaDoCaso(deps().d, OUTRA, caso, "resolved")).toBe(0);
    expect(await fecharTarefasDoHandoff(deps().d, OUTRA, cv)).toBe(0);
    expect(await statusDaTarefa("case_id", caso)).toBe("pending");
    expect(await statusDaTarefa("aviso_id", item)).toBe("pending");
  });
});

describe("avisos ao responsável — redes da entrega", () => {
  it("registrar o ritmo falha depois de um envio bom: o aviso fica enviado e a rodada seguinte não reenvia", async () => {
    const titulo = "Retorno do exame fictício A";
    const { d, envios } = deps({ registrarLanca: true });
    const { caso } = await casoComTarefa(d, titulo);
    const aviso = await avisoDoCaso(caso);
    expect(aviso.status).toBe("enviado");
    expect(envios.filter((t) => t.includes(titulo))).toHaveLength(1);

    await esvaziarAvisosPendentes(d);
    expect(await entregar(d, ORG, aviso.id)).toBe("ocupado");
    expect(envios.filter((t) => t.includes(titulo))).toHaveLength(1);
  });

  it("aviso pendente há mais de 48 h expira sem sair; o de 47 h segue o caminho normal", async () => {
    const velho = await casoComTarefa(janelaFechada(), "Aviso fictício de 49 horas");
    const novo = await casoComTarefa(janelaFechada(), "Aviso fictício de 47 horas");
    for (const [caso, horas] of [
      [velho.caso, 49],
      [novo.caso, 47],
    ] as const) {
      await vencer(caso, horas);
      expect((await avisoDoCaso(caso)).status).toBe("pendente");
    }

    const { d, envios } = deps();
    await esvaziarAvisosPendentes(d);

    expect(await avisoDoCaso(velho.caso)).toMatchObject({ status: "falhou", erro: ERRO_EXPIRADO });
    expect(envios.some((t) => t.includes("49 horas"))).toBe(false);
    expect((await avisoDoCaso(novo.caso)).status).toBe("enviado");
    expect(envios.filter((t) => t.includes("47 horas"))).toHaveLength(1);
  });

  it("envio bom com o 'enviado' perdido: a rodada seguinte, 2 h depois, não envia de novo", async () => {
    const titulo = "Retorno do exame fictício B";
    const { caso } = await casoComTarefa(janelaFechada(), titulo);
    await vencer(caso);
    const aviso = await avisoDoCaso(caso);

    const db: Queryable = {
      query: (async (text: string, values?: unknown[]) => {
        if (text.includes("status = 'enviado'")) throw new Error("update perdido");
        return pool.query(text, values);
      }) as Queryable["query"],
    };
    const falho = deps({ db });
    await expect(entregar(falho.d, ORG, aviso.id)).rejects.toThrow("update perdido");
    expect(falho.envios.filter((t) => t.includes(titulo))).toHaveLength(1);

    const depois = deps({ adiantarMs: 2 * UMA_HORA });
    await esvaziarAvisosPendentes(depois.d);
    expect(depois.envios.filter((t) => t.includes(titulo))).toHaveLength(0);
  });

  it("trava que falha antes do envio devolve o aviso à fila em 10 min, não em 49 h", async () => {
    const { caso } = await casoComTarefa(janelaFechada(), "Retorno do exame fictício C");
    await vencer(caso);
    const aviso = await avisoDoCaso(caso);

    await expect(entregar(deps({ travaLanca: true }).d, ORG, aviso.id)).rejects.toThrow("trava fora");
    const depois = await avisoDoCaso(caso);
    expect(depois.status).toBe("pendente");
    expect(depois.proxima_tentativa_em.getTime()).toBeLessThanOrEqual(Date.now() + 11 * 60_000);
  });

  it("handoff fechado não avisa: pedido adiado + equipe responde → a rodada fecha a tarefa e o aviso não sai", async () => {
    const { contato, conversa: cv, item } = await handoffComTarefa(janelaFechada());
    expect((await avisoDoCaso(item)).status).toBe("pendente");
    await vencer(item);
    await mensagem(contato, cv, { direction: "outbound", sent_via: "user", sent_by_user_id: DONO });

    const { d, envios } = deps();
    await fecharTarefasDeHandoffRespondidas(d);
    await esvaziarAvisosPendentes(d);

    expect(await statusDaTarefa("aviso_id", item)).toBe("done");
    expect(await avisoDoCaso(item)).toMatchObject({ status: "falhou", erro: ERRO_ORIGEM_ENCERRADA });
    expect(envios.some((t) => t.includes(cv))).toBe(false);
  });

  it("handoff fechado não avisa: pedido adiado + conversa devolvida à IA → o aviso não sai", async () => {
    const { conversa: cv, item } = await handoffComTarefa(janelaFechada());
    await vencer(item);

    const { d, envios } = deps();
    expect(await fecharTarefasDoHandoff(d, ORG, cv)).toBe(1);
    await esvaziarAvisosPendentes(d);

    expect(await avisoDoCaso(item)).toMatchObject({ status: "falhou", erro: ERRO_ORIGEM_ENCERRADA });
    expect(envios.some((t) => t.includes(cv))).toBe(false);
  });
});
