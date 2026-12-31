import { beforeAll, describe, expect, it } from "vitest";

import { GOV_ORG, GOV_PIPELINE, GOV_SESSION, GOV_STAGE, lastLine, seedGov, sql } from "./gov-helpers";

/**
 * 0471 — `message.sent` alcança a origem do atendimento.
 *
 * A 0468 deixou a automação ver a mensagem ENVIADA, e a regra "mensagem enviada
 * contém X → mover o card" passou a mover. Só que o `lead.stage_changed` desse
 * movimento aponta para o evento da mensagem como origem, e
 * `fn_service_event_contact` não conhecia o par (`message.sent`, `message`):
 * `fn_service_event_origin` recusava com `service_event_origin_unsupported`
 * (`PT409`), `serviceForEvent` lia como origem velha, e o follow-up "quando
 * entrar na etapa" não nascia. O card andava e o lembrete não começava.
 *
 * ─── SABOTAGEM ──────────────────────────────────────────────────────────────
 *   - tirar o ramo de `message.sent` de `fn_service_event_contact`: caem os
 *     casos 1, 2 e 3.
 *   - tirar o canal da mensagem de `fn_service_event_origin`: cai só o caso 2 (o
 *     acompanhamento sairia pelo outro número).
 *   - tirar `direction='outbound'` ou `not c.is_group`: cai o caso 4.
 */

const CONTATO = "cccccccc-3333-4000-8000-000000000471";
const NEGOCIO = "cccccccc-6666-4000-8000-000000000471";
const CANAL_2 = "cccccccc-7777-4000-8000-000000000471";
const CONVERSA_1 = "cccccccc-4444-4000-8000-000000004711";
const CONVERSA_2 = "cccccccc-4444-4000-8000-000000004712";
const GRUPO = "cccccccc-4444-4000-8000-000000004713";

/** Mensagem gravada já com o desfecho, como o eco do celular; devolve o evento que o GATILHO emitiu. */
function mensagem(conversa: string, canal: string, direcao: "outbound" | "inbound" = "outbound"): { id: string; evento: string } {
  const id = lastLine(
    sql(`with m as (
        insert into public.messages
          (organization_id, contact_id, conversation_id, channel_session_id, type, direction, status, sent_via, body, sent_at)
        values ('${GOV_ORG}', '${CONTATO}', '${conversa}', '${canal}', 'text', '${direcao}',
                '${direcao === "outbound" ? "sent" : "received"}', 'external_device', 'me manda o comprovante', clock_timestamp())
        returning id
      ) select id from m;`),
  );
  const evento = lastLine(
    sql(`select id from public.event_log where organization_id = '${GOV_ORG}' and entity_id = '${id}'
          and event_type = '${direcao === "outbound" ? "message.sent" : "message.received"}';`),
  );
  return { id, evento };
}

/** O `lead.stage_changed` que a regra emite ao mover o card: a origem é o evento da mensagem. */
function cardMovidoPelaRegra(eventoDaMensagem: string): string {
  return lastLine(
    sql(`select public.emit_event('lead.stage_changed', 'crm_lead', '${NEGOCIO}',
      jsonb_build_object('service_origin', jsonb_build_object('kind', 'event', 'event_id', '${eventoDaMensagem}',
        'organization_id', '${GOV_ORG}', 'contact_id', '${CONTATO}')),
      '{"request_id":"rule:0471"}'::jsonb, '${GOV_ORG}');`),
  );
}

/** Sem canal pedido, como faz `insereEnrollment` do gatilho de etapa. */
function conversaDaOrigem(evento: string): string | undefined {
  const fronteira = JSON.parse(
    lastLine(sql(`select public.fn_service_event_origin('${GOV_ORG}', '${evento}', '${CONTATO}');`)),
  ) as { conversation_id?: string };
  return fronteira.conversation_id;
}

function suportado(tipo: string, mensagemId: string): string {
  return lastLine(
    sql(`select suportado::text from public.fn_service_event_contact('${GOV_ORG}', '${tipo}', 'message', '${mensagemId}');`),
  );
}

beforeAll(() => {
  seedGov();
  sql(`
    insert into public.contacts (id, organization_id, display_name)
      values ('${CONTATO}', '${GOV_ORG}', 'Mensagem enviada 0471');
    insert into public.channel_sessions (id, organization_id, waha_session_name, webhook_secret_encrypted)
      values ('${CANAL_2}', '${GOV_ORG}', 'canal-0471', '\\x00');
    -- A conversa do canal 1 é a mais recente: é ela que o retrato escolhe por padrão.
    insert into public.conversations (id, organization_id, contact_id, channel_session_id, status, is_group, group_chat_id, last_message_at) values
      ('${CONVERSA_1}', '${GOV_ORG}', '${CONTATO}', '${GOV_SESSION}', 'open', false, null, now() + interval '1 day'),
      ('${CONVERSA_2}', '${GOV_ORG}', '${CONTATO}', '${CANAL_2}', 'open', false, null, now() - interval '1 day'),
      ('${GRUPO}', '${GOV_ORG}', '${CONTATO}', '${GOV_SESSION}', 'open', true, '0471@g.us', now() - interval '2 days');
    insert into public.crm_leads (id, organization_id, pipeline_id, stage_id, title, contact_id)
      values ('${NEGOCIO}', '${GOV_ORG}', '${GOV_PIPELINE}', '${GOV_STAGE}', 'Negócio 0471', '${CONTATO}');
  `);
});

describe("0471 — message.sent alcança a origem do atendimento", () => {
  it("1. o card movido pela regra de mensagem enviada resolve a conversa da mensagem", () => {
    const { evento } = mensagem(CONVERSA_1, GOV_SESSION);
    // Sem o conserto: service_event_origin_unsupported (PT409), e nenhum follow-up nasce.
    expect(conversaDaOrigem(cardMovidoPelaRegra(evento))).toBe(CONVERSA_1);
    // O próprio evento também resolve: é o que a ação de WhatsApp da regra consulta.
    expect(conversaDaOrigem(evento)).toBe(CONVERSA_1);
  });

  it("2. com dois números, vale o número por onde a mensagem saiu, não o da conversa mais recente", () => {
    const { evento } = mensagem(CONVERSA_2, CANAL_2);
    expect(conversaDaOrigem(cardMovidoPelaRegra(evento))).toBe(CONVERSA_2);
  });

  it("3. o cliente que responde antes do dreno não derruba a origem", () => {
    // A resposta abre uma demanda nova quando não havia nenhuma: o retrato do
    // evento já não bate com o de agora. É recusa (PT409) de propósito, a mesma
    // do card movido à mão; com demanda já aberta, a resposta não muda nada.
    mensagem(CONVERSA_1, GOV_SESSION, "inbound");
    const { evento } = mensagem(CONVERSA_1, GOV_SESSION);
    mensagem(CONVERSA_1, GOV_SESSION, "inbound");
    expect(conversaDaOrigem(cardMovidoPelaRegra(evento))).toBe(CONVERSA_1);
  });

  it("4. LADO OPOSTO: mensagem recebida e mensagem de grupo não passam por mensagem enviada", () => {
    expect(suportado("message.sent", mensagem(CONVERSA_1, GOV_SESSION).id)).toBe("true");
    expect(suportado("message.sent", mensagem(CONVERSA_1, GOV_SESSION, "inbound").id)).toBe("false");
    expect(suportado("message.sent", mensagem(GRUPO, GOV_SESSION).id)).toBe("false");
    expect(suportado("message.failed", mensagem(CONVERSA_1, GOV_SESSION).id)).toBe("false");
  });
});
