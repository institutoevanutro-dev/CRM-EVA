import { beforeAll, describe, expect, it } from "vitest";

import { GOV_AGENT_A, GOV_AGENT_B, GOV_ORG, GOV_SESSION, lastLine, seedGov, sql } from "./gov-helpers";

/**
 * A DEVOLUÇÃO AUTOMÁTICA SOLTA O DONO SÓ SE A CONVERSA AINDA ESTIVER PARADA
 * (migration 0436, `fn_conversation_release_if_idle`; porte do upstream #5183).
 *
 * O cron `handoff-devolucao` decide sobre a leitura da varredura e escreve
 * depois. A função confere, sob o lock da linha e na mesma transação do
 * release, o dono lido e que nenhum sinal humano é posterior ao corte. Aqui ela
 * roda no Postgres do harness, com o `fn_conversation_assign` de verdade.
 *
 * ─── SABOTAGEM ──────────────────────────────────────────────────────────────
 *   - tirar a linha de `last_outbound_at` do `where` da função: o caso
 *     "respondeu depois do corte" solta o dono e fica vermelho.
 *   - tirar a de `assigned_at`: fica vermelho "assumiu de novo depois do corte".
 *   - tirar a de `last_handoff_at`: fica vermelho "nova passagem depois do corte".
 */

const CONTATO = "cccccccc-3333-4000-8000-000000000436";
const CONVERSA = "cccccccc-4444-4000-8000-000000000436";
const CORTE = "now() - interval '1 hour'";

const HA_3_HORAS = "now() - interval '3 hours'";

/**
 * A conversa com dono A e a última saída quando o caso mandar. Atribuição e
 * passagem ficam há 3 h, a menos que o caso mova uma delas para depois do corte.
 */
function conversaComDono(
  ultimaSaida: string,
  { assumidaEm = HA_3_HORAS, passagemEm = HA_3_HORAS }: { assumidaEm?: string; passagemEm?: string } = {},
): void {
  sql(`
    insert into public.contacts (id, organization_id, display_name)
      values ('${CONTATO}', '${GOV_ORG}', 'Invariante 0436')
      on conflict do nothing;
    insert into public.conversations
      (id, organization_id, contact_id, channel_session_id, status,
       assigned_to_user_id, assignee_kind, assigned_at, last_handoff_at, last_outbound_at,
       bot_silenced_until)
      values ('${CONVERSA}', '${GOV_ORG}', '${CONTATO}', '${GOV_SESSION}', 'claimed',
              '${GOV_AGENT_A}', 'user', ${assumidaEm}, ${passagemEm},
              ${ultimaSaida}, 'infinity')
      on conflict (id) do update set
        status = excluded.status,
        assigned_to_user_id = excluded.assigned_to_user_id,
        assignee_kind = excluded.assignee_kind,
        assigned_at = excluded.assigned_at,
        last_handoff_at = excluded.last_handoff_at,
        last_outbound_at = excluded.last_outbound_at,
        bot_silenced_until = excluded.bot_silenced_until;
  `);
}

function soltar(esperado: string): string {
  return lastLine(
    sql(`select public.fn_conversation_release_if_idle(
           '${GOV_ORG}', '${CONVERSA}', '${esperado}', ${CORTE});`),
  );
}

const donoAtual = (): string =>
  lastLine(sql(`select coalesce(assigned_to_user_id::text, 'nenhum') from public.conversations where id = '${CONVERSA}';`));

beforeAll(() => {
  seedGov();
});

describe("fn_conversation_release_if_idle (0436)", () => {
  it("parada desde antes do corte, mesmo dono: solta", () => {
    conversaComDono("now() - interval '2 hours'");
    expect(soltar(GOV_AGENT_A)).toBe("t");
    expect(donoAtual()).toBe("nenhum");
  });

  it("o atendente respondeu depois do corte: não solta, o dono fica", () => {
    conversaComDono("now() - interval '1 minute'");
    expect(soltar(GOV_AGENT_A)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("assumiu de novo depois do corte: não solta, o dono fica", () => {
    conversaComDono("now() - interval '2 hours'", { assumidaEm: "now() - interval '1 minute'" });
    expect(soltar(GOV_AGENT_A)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("nova passagem depois do corte: não solta, o dono fica", () => {
    conversaComDono("now() - interval '2 hours'", { passagemEm: "now() - interval '1 minute'" });
    expect(soltar(GOV_AGENT_A)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("outro atendente é o dono agora: não solta", () => {
    conversaComDono("now() - interval '2 hours'");
    expect(soltar(GOV_AGENT_B)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("só o service_role executa", () => {
    const sig = "public.fn_conversation_release_if_idle(uuid, uuid, uuid, timestamptz)";
    expect(
      lastLine(
        sql(`select has_function_privilege('anon', '${sig}', 'execute')::text || ','
                 || has_function_privilege('authenticated', '${sig}', 'execute')::text || ','
                 || has_function_privilege('service_role', '${sig}', 'execute')::text;`),
      ),
    ).toBe("false,false,true");
  });
});

/**
 * A DEVOLUÇÃO INTEIRA NUMA TRANSAÇÃO, E A RESPOSTA EM VOO (migration 0461,
 * `fn_conversation_return_to_ai`; porte do upstream #6077).
 *
 * A mensagem da equipe nasce em `messages` antes do envio ao canal; o carimbo
 * `last_outbound_at` só vem depois. A função reconfere `messages` sob o lock.
 *
 * ─── SABOTAGEM ──────────────────────────────────────────────────────────────
 *   - tirar o `exists` de `messages`: "resposta em voo" devolve e fica vermelho.
 *   - tirar `status in (...)`: "encerrada depois da varredura" é reaberta.
 */
describe("fn_conversation_return_to_ai (0461)", () => {
  const MARCA = `jsonb_build_object('em', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'por', 'automatica')`;

  function devolver(esperado: string | null): string {
    return lastLine(
      sql(`select public.fn_conversation_return_to_ai(
             '${GOV_ORG}', '${CONVERSA}', ${esperado ? `'${esperado}'` : "null"}, ${CORTE}, ${MARCA});`),
    );
  }

  /** Uma saída na conversa AGORA, sem carimbo na conversa (a resposta em voo). */
  function saidaEmVoo(sentVia: string, extra: { type?: string; metadata?: string } = {}): void {
    sql(`insert into public.messages
           (organization_id, conversation_id, channel_session_id, contact_id, type, direction, status, sent_via, body, metadata)
         values ('${GOV_ORG}', '${CONVERSA}', '${GOV_SESSION}', '${CONTATO}', '${extra.type ?? "text"}',
                 'outbound', 'sending', '${sentVia}', 'resposta', ${extra.metadata ?? "'{}'::jsonb"});`);
  }

  function preparar(dono: string | null, status = "claimed"): void {
    conversaComDono("now() - interval '2 hours'");
    sql(`delete from public.messages where conversation_id = '${CONVERSA}';
         update public.conversations
            set assigned_to_user_id = ${dono ? `'${dono}'` : "null"},
                assignee_kind = ${dono ? "'user'" : "null"},
                status = '${status}',
                metadata = jsonb_build_object('outra_regra', 'fica')
          where id = '${CONVERSA}';`);
  }

  const estado = (): string =>
    lastLine(
      sql(`select coalesce(assigned_to_user_id::text, 'nenhum') || ',' || coalesce(assignee_kind, '-') || ','
                 || status || ',' || coalesce(bot_silenced_until::text, 'nulo') || ','
                 || coalesce(metadata->>'outra_regra', '-') || ',' || coalesce(metadata->'ia_retomada'->>'por', '-')
            from public.conversations where id = '${CONVERSA}';`),
    );

  it.each([
    ["com dono", GOV_AGENT_A],
    ["sem dono", null],
  ])("%s, parada: devolve numa escrita só e grava só a chave da marca", (_nome, dono) => {
    preparar(dono);
    expect(devolver(dono)).toBe("t");
    expect(estado()).toBe("nenhum,ai,ai_handling,nulo,fica,automatica");
  });

  it.each([
    ["com dono", GOV_AGENT_A],
    ["sem dono", null],
  ])("%s: resposta da equipe em voo (em `messages`, sem carimbo) segura a conversa", (_nome, dono) => {
    for (const via of ["crm", "user", "external_device"]) {
      preparar(dono);
      saidaEmVoo(via);
      expect(devolver(dono)).toBe("f");
      expect(estado().startsWith(`${dono ?? "nenhum"},`)).toBe(true);
    }
  });

  it("controles: IA, eco nosso, reação, aviso de sistema e histórico importado não seguram", () => {
    const casos: Array<[string, { type?: string; metadata?: string }]> = [
      ["ai", {}],
      ["crm", { metadata: `jsonb_build_object('eco_de_envio_nosso', true)` }],
      ["crm", { type: "reaction" }],
      ["crm", { type: "system" }],
      ["external_device", { metadata: `jsonb_build_object('importada_do_historico', true)` }],
    ];
    for (const [via, extra] of casos) {
      preparar(GOV_AGENT_A);
      saidaEmVoo(via, extra);
      expect(devolver(GOV_AGENT_A)).toBe("t");
    }
  });

  it("encerrada depois da varredura: não é reaberta", () => {
    preparar(null, "closed");
    expect(devolver(null)).toBe("f");
    expect(estado().split(",")[2]).toBe("closed");
  });

  it("dono diferente do lido: não devolve", () => {
    preparar(GOV_AGENT_A);
    expect(devolver(GOV_AGENT_B)).toBe("f");
    expect(devolver(null)).toBe("f");
    expect(estado().split(",")[0]).toBe(GOV_AGENT_A);
  });

  it("só o service_role executa", () => {
    const sig = "public.fn_conversation_return_to_ai(uuid, uuid, uuid, timestamptz, jsonb)";
    expect(
      lastLine(
        sql(`select has_function_privilege('anon', '${sig}', 'execute')::text || ','
                 || has_function_privilege('authenticated', '${sig}', 'execute')::text || ','
                 || has_function_privilege('service_role', '${sig}', 'execute')::text;`),
      ),
    ).toBe("false,false,true");
  });
});
