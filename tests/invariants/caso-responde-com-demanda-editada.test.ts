import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { seedGov, GOV_ORG, GOV_SESSION, GOV_AGENT_A } from "./gov-helpers";
import {
  readCurrentServiceBoundary,
  requireCurrentServiceBoundary,
} from "@/lib/atendimento/fronteira-server";

/**
 * A regra `caso` da fronteira contra o gatilho DE VERDADE (`fn_demanda_revision`).
 *
 * O teste unitário (`tests/unit/caso-responde-mesmo-com-demanda-editada.test.ts`)
 * supõe que editar o próximo passo sobe só `demandas.revision` e deixa
 * `service_revision` e o ID da demanda onde estavam. Se o schema mudar essa
 * suposição, o retorno da equipe volta a sumir com a suíte unitária verde — é
 * isso que este arquivo mede. Encerrar a demanda continua vencendo a fronteira
 * nas duas regras. Portado do projeto original (DeskcommCRM PR #5399, de
 * @webtecnica); o teste no banco é do fork.
 */

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 3,
});
const contact = randomUUID();
const conversation = randomUUID();

beforeAll(async () => {
  seedGov();
  await pool.query("insert into contacts(id,organization_id,display_name) values($1,$2,$3)", [
    contact,
    GOV_ORG,
    "Contato de prova",
  ]);
  await pool.query(
    `insert into conversations(id,organization_id,contact_id,channel_session_id,status) values($1,$2,$3,$4,'open')`,
    [conversation, GOV_ORG, contact, GOV_SESSION],
  );
  // A entrada do contato abre a demanda — é o atendimento em que o caso nasce.
  await pool.query(
    `insert into messages(id,organization_id,conversation_id,channel_session_id,contact_id,type,direction,status,sent_via,body,sent_at)
     values($1,$2,$3,$4,$5,'text','inbound','received','ai','Mensagem de teste',clock_timestamp())`,
    [randomUUID(), GOV_ORG, conversation, GOV_SESSION, contact],
  );
  await pool.query("select fn_mark_conversation_message($1,'inbound','Mensagem de teste',clock_timestamp())", [
    conversation,
  ]);
});
afterAll(async () => {
  await pool.end();
});

it("editar próximo passo e prazo não vence o retorno do caso; encerrar a demanda vence", async () => {
  const doCaso = await readCurrentServiceBoundary(pool, GOV_ORG, conversation);
  if (!doCaso?.demanda_id) throw new Error("a entrada não abriu demanda");

  await pool.query(
    "update demandas set proximo_passo='Ligar para confirmar', proximo_passo_em=now() + interval '1 day' where id=$1",
    [doCaso.demanda_id],
  );
  const depois = await readCurrentServiceBoundary(pool, GOV_ORG, conversation);
  expect(Number(depois!.demanda_revision)).toBeGreaterThan(Number(doCaso.demanda_revision));
  expect(depois!.service_revision).toBe(doCaso.service_revision);
  expect(depois!.demanda_id).toBe(doCaso.demanda_id);

  await expect(requireCurrentServiceBoundary(pool, doCaso, "caso")).resolves.toBeUndefined();
  await expect(requireCurrentServiceBoundary(pool, doCaso)).rejects.toThrow("service_boundary_stale");

  await pool.query("select fn_demanda_encerrar($1,$2,$3,'perdida',$4)", [
    GOV_ORG,
    depois!.demanda_id,
    depois!.demanda_revision,
    GOV_AGENT_A,
  ]);
  await expect(requireCurrentServiceBoundary(pool, doCaso, "caso")).rejects.toThrow(
    "service_boundary_stale",
  );
});
