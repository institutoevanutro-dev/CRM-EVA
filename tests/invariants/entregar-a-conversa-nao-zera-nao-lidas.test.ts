import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";

import {
  GOV_AGENT_A as ana,
  GOV_AGENT_B as bruno,
  GOV_CONV_UNASSIGNED as conv,
  GOV_ORG as org,
  countAs,
  seedGov,
} from "./gov-helpers";

/**
 * ENTREGAR A CONVERSA NÃO É LER (migration 0453, pedido do dono em 04/12/2026).
 *
 * Não lida = mensagem do cliente que nenhuma PESSOA viu. O rodízio, o handoff,
 * a transferência, o "Assumir", o "Soltar" e a revogação de um membro mudam QUEM
 * cuida da conversa, não que alguém a leu: o contador fica como estava. Quem zera
 * é abrir a conversa ou responder como pessoa (controle no fim do arquivo).
 *
 * Arquivo próprio porque `gov-3-assignment-events` e `gov-5d-queue-assign-unread`
 * afirmavam a regra antiga (zerava) e foram virados no mesmo commit.
 */
const pool = new Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT}/postgres`,
  max: 3,
});
const query = (text: string, args: unknown[] = []) => pool.query(text, args);

const NAO_LIDAS = 4;

async function estado() {
  const r = await query(
    "select unread_count_for_assignee as n, assigned_to_user_id as dono, status from conversations where organization_id=$1 and id=$2",
    [org, conv],
  );
  return r.rows[0] as { n: number; dono: string | null; status: string };
}

const atribuir = (para: string | null, motivo: string) =>
  query("select count(*)::int n from fn_conversation_assign($1,$2,$3,$4,null,false)", [org, conv, para, motivo]);

beforeAll(() => seedGov());
afterAll(() => pool.end());
beforeEach(async () => {
  await query("update user_organizations set revoked_at=null where organization_id=$1", [org]);
  await query(
    "update conversations set assigned_to_user_id=null, assigned_to_user_name=null, assignee_kind=null, assigned_at=null, status='open', unread_count_for_assignee=$3 where organization_id=$1 and id=$2",
    [org, conv, NAO_LIDAS],
  );
});

describe("o rodízio (fn_channel_routing_claim, a RPC que o worker chama)", () => {
  it("⭐ a conversa entregue pelo rodízio chega com as não lidas", async () => {
    await query("delete from channel_routing_policies where organization_id=$1", [org]);
    await query(
      "insert into attendant_availability(organization_id,user_id,is_available,capacity,schedule) values($1,$2,true,5,'{}') on conflict(organization_id,user_id) do update set is_available=true,capacity=5,schedule='{}'",
      [org, ana],
    );
    const canal = (
      await query("select channel_session_id from conversations where organization_id=$1 and id=$2", [org, conv])
    ).rows[0].channel_session_id;

    const r = await query("select fn_channel_routing_claim($1,$2,$3,$4,'{}') resultado", [org, conv, canal, ana]);

    expect(r.rows[0].resultado).toBe("assigned");
    const depois = await estado();
    expect(depois.dono).toBe(ana);
    expect(depois.n, "o rodízio entregou a conversa já 'lida' — ninguém viu as mensagens").toBe(NAO_LIDAS);
  });
});

describe("cada motivo da porta única de atribuição mantém o contador", () => {
  for (const motivo of ["routing", "handoff", "claim"]) {
    it(`${motivo}: atribuir não zera`, async () => {
      expect((await atribuir(ana, motivo)).rows[0].n).toBe(1);
      expect(await estado()).toMatchObject({ dono: ana, n: NAO_LIDAS });
    });
  }

  it("transfer: passar de uma pessoa para outra não zera", async () => {
    await atribuir(ana, "claim");
    await atribuir(bruno, "transfer");
    expect(await estado()).toMatchObject({ dono: bruno, n: NAO_LIDAS });
  });

  it("release: soltar a conversa de volta para a fila não zera", async () => {
    await atribuir(ana, "claim");
    await atribuir(null, "release");
    expect(await estado()).toMatchObject({ dono: null, status: "open", n: NAO_LIDAS });
  });

  it("assumir pela sessão (o botão da tela, como o atendente) não zera", () => {
    const linhas = countAs(
      ana,
      `select count(*) from public.fn_conversation_assign('${org}'::uuid, '${conv}'::uuid, '${ana}'::uuid, 'claim', null::uuid, true)`,
    );
    expect(linhas).toBe(1);
    return estado().then((e) => expect(e).toMatchObject({ dono: ana, n: NAO_LIDAS }));
  });
});

describe("revogar um membro devolve a conversa à fila com as não lidas", () => {
  it("fn_routing_member_revoked não zera", async () => {
    await atribuir(ana, "claim");
    await query("update user_organizations set revoked_at=now() where organization_id=$1 and user_id=$2", [org, ana]);
    expect(await estado()).toMatchObject({ dono: null, status: "open", n: NAO_LIDAS });
  });
});

describe("CONTROLE: responder continua zerando", () => {
  it("a resposta pelo celular (saída em fn_mark_conversation_message) zera", async () => {
    await atribuir(ana, "routing");
    await query("select fn_mark_conversation_message($1,'outbound','resposta',now())", [conv]);
    expect((await estado()).n).toBe(0);
  });
});
