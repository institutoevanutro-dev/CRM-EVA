import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it } from "vitest";
import pg from "pg";

import { algumFluxoUsaAEtiqueta, etiquetarForaDoPublico, porteiroDaInscricao, porteiroPendente } from "@/lib/agent-engine/agent/followup-porteiro";
import { criarOrigemDeFollowup } from "./followup-service-origin";

/**
 * QUANDO O PORTEIRO LÊ A CONVERSA, CONTRA O SCHEMA DE VERDADE.
 *
 * `porteiroPendente` é uma coluna booleana calculada no banco, e os testes de
 * unidade a respondem com banco falso: um nome de coluna errado passaria verde
 * lá e deixaria o porteiro calado (falso) em toda instalação. Aqui a pergunta
 * roda no `baseline.sql`:
 *
 *  - silêncio, nada enviado pela inscrição, nada começado pelo job → lê;
 *  - um `action_sent` na inscrição → não é mais o primeiro envio;
 *  - o job já começou um envio (`send_ledger`) → retentativa depois de queda:
 *    a decisão já foi tomada, reler registraria "não enviou" sobre o que saiu;
 *  - outro gatilho → não lê;
 *  - a inscrição de outra organização → não responde (tenant explícito);
 *  - o público do fluxo sai do `trigger_config` como o dono gravou;
 *  - a etiqueta de quem está fora do público entra pela junção atômica, com UM
 *    `contact.tag_added` (a retentativa não duplica), e não alcança contato de
 *    outra organização;
 *  - "algum outro fluxo usa a etiqueta?" segue a régua da varredura: só fluxo
 *    de silêncio ativo, com gatilho válido, da mesma organização, que não seja
 *    o da inscrição, com o segmento normalizado como etiqueta.
 */

const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({ connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`, max: 4 });

afterAll(async () => {
  await pool.end();
});

const SILENCIO = { kind: "silence", params: { threshold_minutes: 180 } };

/** Outro fluxo da organização; `armado`: um agente publicado com follow-up habilitado o escolhe (o gate da varredura). */
async function outroFluxo(org: string, trigger: unknown, status = "active", armado = true) {
  const versao = (await pool.query<{ id: string }>(
    `insert into followup_flow_versions (organization_id, graph) values ($1, $2) returning id`,
    [org, JSON.stringify({ nodes: [], edges: [] })],
  )).rows[0]!.id;
  const ponteiro = (await pool.query<{ id: string }>(
    `insert into followup_flow_pointers (organization_id, name, status, active_version_id, trigger_config) values ($1, $2, $3, $4, $5) returning id`,
    [org, `Outro ${randomUUID()}`, status, versao, JSON.stringify(trigger)],
  )).rows[0]!.id;
  if (!armado) return;
  const canal = (await pool.query<{ id: string }>(
    `insert into channel_sessions (organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
     values ($1, 'waha', $2, 'WORKING', '\\x00'::bytea) returning id`,
    [org, `porteiro-${randomUUID()}`],
  )).rows[0]!.id;
  const agente = (await pool.query<{ id: string }>(
    `insert into ai_agents (organization_id, name, system_prompt) values ($1, $2, 'Prompt') returning id`,
    [org, `Agente ${randomUUID()}`],
  )).rows[0]!.id;
  await pool.query(
    `insert into ai_agent_versions (organization_id, agent_id, version_number, system_prompt, provider, model, channel_session_id, status, followup)
     values ($1, $2, 1, 'Prompt', 'anthropic', 'claude-sonnet-4-6', $3, 'published', $4)`,
    [org, agente, canal, { enabled: true, flow_pointer_ids: [ponteiro] }],
  );
}

async function cenario(trigger: unknown) {
  const nome = `porteiro-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const org = (await pool.query<{ id: string }>(
    `insert into organizations (slug, legal_name, display_name) values ($1, $2, $3) returning id`,
    [nome, nome, nome],
  )).rows[0]!.id;
  const contato = (await pool.query<{ id: string }>(
    `insert into contacts (organization_id, display_name) values ($1, 'Contato Exemplo') returning id`,
    [org],
  )).rows[0]!.id;
  const versao = (await pool.query<{ id: string }>(
    `insert into followup_flow_versions (organization_id, graph) values ($1, $2) returning id`,
    [org, JSON.stringify({ nodes: [], edges: [] })],
  )).rows[0]!.id;
  const ponteiro = (await pool.query<{ id: string }>(
    `insert into followup_flow_pointers (organization_id, name, status, active_version_id, trigger_config)
     values ($1, $2, 'active', $3, $4) returning id`,
    [org, `Fluxo ${nome}`, versao, JSON.stringify(trigger)],
  )).rows[0]!.id;
  const boundary = await criarOrigemDeFollowup(pool, org, contato);
  const inscricao = (await pool.query<{ id: string }>(
    `insert into followup_enrollments
       (organization_id, contact_id, pointer_id, version_id, current_node_id, status, next_eval_at, steps_taken, conversation_id, service_boundary)
     values ($1, $2, $3, $4, 'primeiro', 'active', now(), 0, $5, $6) returning id`,
    [org, contato, ponteiro, versao, boundary.conversation_id, boundary],
  )).rows[0]!.id;
  const job = (await pool.query<{ id: string }>(
    `insert into job_queue (organization_id, contact_id, kind, payload) values ($1, $2, 'followup_turn', $3) returning id`,
    [org, contato, { service_boundary: boundary, followup_enrollment_id: inscricao, node_id: "primeiro" }],
  )).rows[0]!.id;
  return { org, contato, inscricao, job, boundary, ids: { organizationId: org, enrollmentId: inscricao, jobId: job } };
}

describe("porteiroPendente — contra o baseline", () => {
  it("silêncio, nada enviado e nada começado: lê a conversa", async () => {
    const c = await cenario(SILENCIO);
    expect(await porteiroPendente(pool, c.ids)).toBe(true);
  });

  it("devolve o started_at da inscrição: é dele que conta o teto das esperas por promessa", async () => {
    const c = await cenario(SILENCIO);
    await pool.query(`update followup_enrollments set started_at = '2026-11-20T12:00:00Z' where organization_id = $1 and id = $2`, [c.org, c.inscricao]);
    expect(await porteiroDaInscricao(pool, c.ids)).toEqual({
      inscritaEm: new Date("2026-11-20T12:00:00Z"),
      esperas: 0,
      publico: null,
      etiquetaForaDoPublico: null,
    });
  });

  it("conta só as esperas do porteiro: o adiamento da janela de horário não gasta o teto de esperas", async () => {
    const c = await cenario(SILENCIO);
    const adiamento = (chave: string, reason: string) =>
      pool.query(
        `insert into followup_enrollment_events (organization_id, enrollment_id, node_id, event_type, payload, idempotency_key)
         values ($1, $2, 'primeiro', 'action_deferred', $3, $4)`,
        [c.org, c.inscricao, { reason, until: "2026-12-10T12:00:00Z" }, chave],
      );
    await adiamento("primeiro:0:adiado:job-a", "porteiro_espera");
    await adiamento("primeiro:0:adiado:job-b", "porteiro_espera");
    await adiamento("primeiro:0:adiado:job-c", "outside_window");
    expect((await porteiroDaInscricao(pool, c.ids))?.esperas).toBe(2);
    // As esperas de outra inscrição não contam.
    const outra = await cenario(SILENCIO);
    expect((await porteiroDaInscricao(pool, outra.ids))?.esperas).toBe(0);
  });

  it("depois do primeiro action_sent da inscrição, não lê mais", async () => {
    const c = await cenario(SILENCIO);
    await pool.query(
      `insert into followup_enrollment_events (organization_id, enrollment_id, node_id, event_type, idempotency_key)
       values ($1, $2, 'primeiro', 'action_sent', 'primeiro:0')`,
      [c.org, c.inscricao],
    );
    expect(await porteiroPendente(pool, c.ids)).toBe(false);
  });

  it("o job já começou um envio (retentativa depois de queda): não relê", async () => {
    const c = await cenario(SILENCIO);
    await pool.query(
      `insert into send_ledger (organization_id, contact_id, job_id, seq, body_hash, status) values ($1, $2, $3, 1, 'h', 'requested')`,
      [c.org, c.contato, c.job],
    );
    expect(await porteiroPendente(pool, c.ids)).toBe(false);
    // Controle: o envio começado por OUTRO job não conta.
    expect(await porteiroPendente(pool, { ...c.ids, jobId: randomUUID() })).toBe(true);
  });

  it("outro gatilho não lê", async () => {
    const c = await cenario({ kind: "manual" });
    expect(await porteiroPendente(pool, c.ids)).toBe(false);
  });

  it("a inscrição de outra organização não responde", async () => {
    const a = await cenario(SILENCIO);
    const b = await cenario(SILENCIO);
    expect(await porteiroPendente(pool, { ...a.ids, organizationId: b.org })).toBe(false);
  });
});

describe("o público do fluxo — contra o baseline", () => {
  const COM_PUBLICO = {
    kind: "silence",
    params: { threshold_minutes: 180, publico: "adultos que procuram tratamento de pele", etiqueta_fora_do_publico: "infantil" },
  };

  async function eventos(org: string, contato: string) {
    return (await pool.query<{ payload: Record<string, unknown>; metadata: Record<string, unknown> }>(
      `select payload, metadata from event_log
        where organization_id = $1 and event_type = 'contact.tag_added' and entity_id = $2`,
      [org, contato],
    )).rows;
  }

  it("o porteiro lê o público e a etiqueta que o dono gravou", async () => {
    const c = await cenario(COM_PUBLICO);
    expect(await porteiroDaInscricao(pool, c.ids)).toEqual({
      inscritaEm: expect.any(Date),
      esperas: 0,
      publico: "adultos que procuram tratamento de pele",
      etiquetaForaDoPublico: "infantil",
    });
  });

  it("a etiqueta entra no contato com um contact.tag_added, e a retentativa não duplica", async () => {
    const c = await cenario(COM_PUBLICO);
    const input = { organizationId: c.org, contactId: c.contato, enrollmentId: c.inscricao, etiqueta: "infantil", boundary: c.boundary };
    expect(await etiquetarForaDoPublico(pool, input)).toBe(true);
    const tags = (await pool.query<{ tags: string[] }>(`select tags from contacts where id = $1`, [c.contato])).rows[0]!.tags;
    expect(tags).toEqual(["infantil"]);
    const [evento, ...resto] = await eventos(c.org, c.contato);
    expect(resto).toHaveLength(0);
    expect(evento!.payload).toMatchObject({
      added_tags: ["infantil"],
      tags: ["infantil"],
      service_origin: { kind: "continuation", boundary: { conversation_id: c.boundary.conversation_id } },
    });
    expect(evento!.metadata).toMatchObject({ source: "followup_porteiro", enrollment_id: c.inscricao });

    expect(await etiquetarForaDoPublico(pool, input)).toBe(true);
    expect(await eventos(c.org, c.contato)).toHaveLength(1);
  });

  it("não alcança o contato de outra organização", async () => {
    const a = await cenario(COM_PUBLICO);
    const b = await cenario(COM_PUBLICO);
    const input = { organizationId: b.org, contactId: a.contato, enrollmentId: b.inscricao, etiqueta: "infantil", boundary: null };
    expect(await etiquetarForaDoPublico(pool, input)).toBe(false);
    const tags = (await pool.query<{ tags: string[] | null }>(`select tags from contacts where id = $1`, [a.contato])).rows[0]!.tags;
    expect(tags ?? []).toEqual([]);
    expect(await eventos(b.org, a.contato)).toHaveLength(0);
  });

  it("algum OUTRO fluxo de silêncio ativo usa a etiqueta? a régua da varredura", async () => {
    const c = await cenario({ ...COM_PUBLICO, params: { ...COM_PUBLICO.params, segments: ["infantil"] } });
    const input = { organizationId: c.org, enrollmentId: c.inscricao, etiqueta: "infantil" };
    const comAEtiqueta = (segments: string[], extra: Record<string, unknown> = {}) => ({
      kind: "silence",
      params: { threshold_minutes: 240, segments, ...extra },
    });
    // Não contam: o próprio fluxo (acima), fluxo desligado, gatilho que a
    // varredura recusa, fluxo que nenhum agente publicado arma e fluxo de outra
    // organização.
    await outroFluxo(c.org, comAEtiqueta(["infantil"]), "disabled");
    await outroFluxo(c.org, comAEtiqueta(["infantil"]), "active", false);
    await outroFluxo(c.org, comAEtiqueta(["infantil"], { campo_que_nao_existe: true }));
    const outra = await cenario(SILENCIO);
    await outroFluxo(outra.org, comAEtiqueta(["infantil"]));
    expect(await algumFluxoUsaAEtiqueta(pool, input)).toBe(false);
    // Conta, com o segmento gravado em maiúscula, como a varredura passou a ler.
    await outroFluxo(c.org, comAEtiqueta([" Infantil "]));
    expect(await algumFluxoUsaAEtiqueta(pool, input)).toBe(true);
  });
});
