import { beforeAll, describe, expect, it } from "vitest";

import { GOV_AGENT_A, GOV_AGENT_B, GOV_ORG, GOV_SESSION, lastLine, seedGov, sql } from "./gov-helpers";

/**
 * A DEVOLUÇÃO AO RODÍZIO SOLTA O DONO SÓ SE NINGUÉM RESPONDEU
 * (migration 0462, `fn_conversation_release_if_unanswered`; porte do upstream
 * #6032 de angelusbr).
 *
 * O cron `rodizio-devolucao` decide sobre a leitura da varredura e solta o dono
 * depois. A função confere, sob o lock da linha e na mesma transação do release,
 * o dono lido, a mesma entrega (`assigned_at`) e que não há saída humana em
 * `messages` depois dela — a linha nasce antes do envio ao canal, e o carimbo da
 * conversa só vem depois. Aqui ela roda com o `fn_conversation_assign` real.
 *
 * ─── SABOTAGEM ──────────────────────────────────────────────────────────────
 *   - sem a reconferência de `messages`: tela e celular ficam vermelhos;
 *   - sem `assigned_at <= entrega`: A → B → A fica vermelho;
 *   - sem `direction = 'outbound'`: o controle do cliente fica vermelho;
 *   - sem `created_at > entrega`: o controle da resposta de antes fica vermelho.
 */

const CONTATO = "cccccccc-3333-4000-8000-000000000462";
const CONVERSA = "cccccccc-4444-4000-8000-000000000462";
const ENTREGA = "now() - interval '1 hour'";

function entregueA(dono: string, assumidaEm = ENTREGA): void {
  sql(`
    insert into public.contacts (id, organization_id, display_name)
      values ('${CONTATO}', '${GOV_ORG}', 'Invariante 0462')
      on conflict do nothing;
    insert into public.conversations
      (id, organization_id, contact_id, channel_session_id, status, assigned_to_user_id, assignee_kind, assigned_at)
      values ('${CONVERSA}', '${GOV_ORG}', '${CONTATO}', '${GOV_SESSION}', 'claimed', '${dono}', 'user', ${assumidaEm})
      on conflict (id) do update set
        status = excluded.status,
        assigned_to_user_id = excluded.assigned_to_user_id,
        assignee_kind = excluded.assignee_kind,
        assigned_at = excluded.assigned_at;
    delete from public.messages where conversation_id = '${CONVERSA}';
  `);
}

function mensagem(direcao: "inbound" | "outbound", sentVia: string, quando: string): void {
  sql(`insert into public.messages
         (organization_id, conversation_id, channel_session_id, contact_id, type, direction, status, sent_via, body, created_at)
       values ('${GOV_ORG}', '${CONVERSA}', '${GOV_SESSION}', '${CONTATO}', 'text', '${direcao}',
               '${direcao === "inbound" ? "received" : "sending"}', '${sentVia}', 'oi', ${quando});`);
}

function soltar(esperado: string): string {
  return lastLine(
    sql(`select public.fn_conversation_release_if_unanswered('${GOV_ORG}', '${CONVERSA}', '${esperado}', ${ENTREGA});`),
  );
}

const donoAtual = (): string =>
  lastLine(sql(`select coalesce(assigned_to_user_id::text, 'nenhum') from public.conversations where id = '${CONVERSA}';`));

beforeAll(() => {
  seedGov();
});

describe("fn_conversation_release_if_unanswered (0462)", () => {
  it("sem resposta desde a entrega: solta", () => {
    entregueA(GOV_AGENT_A);
    expect(soltar(GOV_AGENT_A)).toBe("t");
    expect(donoAtual()).toBe("nenhum");
  });

  it.each([
    ["pela tela", "user"],
    ["pelo celular", "external_device"],
  ])("resposta %s depois da entrega, ainda sem carimbo: não solta", (_nome, via) => {
    entregueA(GOV_AGENT_A);
    mensagem("outbound", via, "now()");
    expect(soltar(GOV_AGENT_A)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("controles: cliente escreveu, IA falou ou a resposta é de antes da entrega — solta", () => {
    const casos: Array<[direcao: "inbound" | "outbound", via: string, quando: string]> = [
      ["inbound", "external_device", "now()"],
      ["outbound", "ai", "now()"],
      ["outbound", "user", "now() - interval '2 hours'"],
    ];
    for (const [direcao, via, quando] of casos) {
      entregueA(GOV_AGENT_A);
      mensagem(direcao, via, quando);
      expect(soltar(GOV_AGENT_A)).toBe("t");
    }
  });

  it("A → B → A depois da entrega (assigned_at regravado): não solta", () => {
    entregueA(GOV_AGENT_A, "now() - interval '1 minute'");
    expect(soltar(GOV_AGENT_A)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("outro dono agora: não solta", () => {
    entregueA(GOV_AGENT_A);
    expect(soltar(GOV_AGENT_B)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
  });

  it("só o service_role executa", () => {
    const sig = "public.fn_conversation_release_if_unanswered(uuid, uuid, uuid, timestamptz)";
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
 * A MARCA GRAVA SÓ A CHAVE DELA, NA TRANSAÇÃO DO RELEASE (migration 0463,
 * `fn_conversation_return_to_routing`; porte do upstream #6041 de angelusbr).
 *
 * ─── SABOTAGEM ──────────────────────────────────────────────────────────────
 *   - gravar o objeto inteiro (`metadata = jsonb_build_object(...)`): "a outra
 *     chave fica" fica vermelho;
 *   - marcar antes de conferir: "recusada não deixa marca" fica vermelho.
 */
describe("fn_conversation_return_to_routing (0463)", () => {
  const MARCA = `'{"devolucoes": 1, "exclusoes": [], "ultima_devolucao_em": "2026-12-14T12:00:00.000Z"}'::jsonb`;

  function devolver(esperado: string): string {
    return lastLine(
      sql(`select public.fn_conversation_return_to_routing('${GOV_ORG}', '${CONVERSA}', '${esperado}', ${ENTREGA}, ${MARCA});`),
    );
  }

  /** O que outro módulo gravou depois da leitura da varredura. */
  function outraChaveNoMeio(): void {
    sql(`update public.conversations set metadata = jsonb_build_object('outro_modulo', 'fica') where id = '${CONVERSA}';`);
  }

  const metadata = (): string =>
    lastLine(
      sql(`select coalesce(metadata->>'outro_modulo', '-') || ',' || coalesce(metadata->'devolucao_ao_rodizio'->>'devolucoes', '-')
             from public.conversations where id = '${CONVERSA}';`),
    );

  it("devolve: solta o dono, grava a marca e a outra chave fica", () => {
    entregueA(GOV_AGENT_A);
    outraChaveNoMeio();
    expect(devolver(GOV_AGENT_A)).toBe("t");
    expect(donoAtual()).toBe("nenhum");
    expect(metadata()).toBe("fica,1");
  });

  it("recusada (resposta em voo): não deixa marca e a outra chave fica", () => {
    entregueA(GOV_AGENT_A);
    outraChaveNoMeio();
    mensagem("outbound", "user", "now()");
    expect(devolver(GOV_AGENT_A)).toBe("f");
    expect(donoAtual()).toBe(GOV_AGENT_A);
    expect(metadata()).toBe("fica,-");
  });

  it("só o service_role executa", () => {
    const sig = "public.fn_conversation_return_to_routing(uuid, uuid, uuid, timestamptz, jsonb)";
    expect(
      lastLine(
        sql(`select has_function_privilege('anon', '${sig}', 'execute')::text || ','
                 || has_function_privilege('authenticated', '${sig}', 'execute')::text || ','
                 || has_function_privilege('service_role', '${sig}', 'execute')::text;`),
      ),
    ).toBe("false,false,true");
  });
});
