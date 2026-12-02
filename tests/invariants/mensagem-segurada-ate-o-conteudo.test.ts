/**
 * Migration 0450 — a mensagem que chega SEM o conteúdo (o 131060 da Meta, na
 * coexistência) nasce segurada e não acorda ninguém; soltá-la dispara os MESMOS
 * três gatilhos de entrada, uma vez.
 *
 * Antes, a primeira entrega (`[unsupported]`) acordava IA, automação e demanda,
 * e a reentrega com o conteúdo batia no unique de `external_id` e sumia. Aqui se
 * mede o lado do banco: o que reage é a mensagem com o conteúdo (ou a que foi
 * dada por indisponível no prazo), nunca o placeholder em si. Cada caso que
 * afirma "zero" tem ao lado o caso que prova que a régua conta.
 */
import { randomUUID } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";

import { GOV_CONTACT_1, GOV_CONV_UNASSIGNED, GOV_ORG, GOV_SESSION, seedGov, sql } from "./gov-helpers";

const n = (q: string) => Number(sql(q).trim());
const recebidos = (id: string) =>
  n(`select count(*) from public.event_log where organization_id = '${GOV_ORG}'
       and event_type = 'message.received' and payload->>'message_id' = '${id}'`);
const servico = (id: string) =>
  sql(`select coalesce(service_revision::text, 'nulo') from public.messages where id = '${id}'`).trim();
const revisao = () =>
  n(`select reply_context_revision from public.conversations where id = '${GOV_CONV_UNASSIGNED}'`);
const demandas = () => n(`select count(*) from public.demandas where organization_id = '${GOV_ORG}'`);

/** Insere uma inbound na conversa do seed; devolve o id. */
function inserir(metadata: string, corpo = "[unsupported]", tipo = "system"): string {
  const id = randomUUID();
  sql(`insert into public.messages
         (id, organization_id, conversation_id, channel_session_id, contact_id, direction, status, type, body, external_id, sent_at, metadata)
       values ('${id}', '${GOV_ORG}', '${GOV_CONV_UNASSIGNED}', '${GOV_SESSION}', '${GOV_CONTACT_1}', 'inbound', 'delivered',
               '${tipo}', '${corpo}', 'wamid.${id}', now(), '${metadata}'::jsonb);`);
  return id;
}

const atualizar = (id: string, set: string) => sql(`update public.messages set ${set} where id = '${id}';`);

describe("mensagem segurada até o conteúdo chegar (0450)", () => {
  beforeAll(() => seedGov());

  it("controle: a inbound comum dispara evento, demanda e revisão no INSERT (a régua conta)", () => {
    const [d0, r0] = [demandas(), revisao()];
    const id = inserir("{}", "oi", "text");
    expect(recebidos(id)).toBe(1);
    expect(servico(id)).not.toBe("nulo");
    expect(demandas()).toBe(d0 + 1);
    expect(revisao()).toBeGreaterThan(r0);
  });

  it("segurada no INSERT: zero evento, nenhum atendimento ligado, revisão intacta", () => {
    const r0 = revisao();
    const id = inserir('{"tipo_da_meta":"unsupported","aguarda_conteudo":true}');
    expect(recebidos(id)).toBe(0);
    expect(servico(id)).toBe("nulo");
    expect(revisao()).toBe(r0);
  });

  it("a reentrega preenche: UM evento, com o corpo novo, o atendimento ligado e a revisão andando", () => {
    const id = inserir('{"tipo_da_meta":"unsupported","aguarda_conteudo":true}');
    const r0 = revisao();
    atualizar(id, `type = 'text', body = 'quero marcar uma consulta',
                   metadata = '{"tipo_da_meta":"text","conteudo_reentregue_em":"2026-12-02T12:00:00Z"}'::jsonb`);
    expect(recebidos(id)).toBe(1);
    expect(
      sql(`select payload->>'body_preview' from public.event_log
            where event_type = 'message.received' and payload->>'message_id' = '${id}'`).trim(),
    ).toBe("quero marcar uma consulta");
    expect(servico(id)).not.toBe("nulo");
    expect(revisao()).toBeGreaterThan(r0);
  });

  it("UPDATE que não solta a marca não dispara nada: outra coluna, ou a metadata de quem já foi solta", () => {
    const segurada = inserir('{"tipo_da_meta":"unsupported","aguarda_conteudo":true}');
    atualizar(segurada, "status = 'read', read_at = now()");
    atualizar(segurada, `metadata = metadata || '{"outra":"chave"}'::jsonb`);
    expect(recebidos(segurada)).toBe(0);
    expect(servico(segurada)).toBe("nulo");

    const solta = inserir('{"tipo_da_meta":"unsupported","aguarda_conteudo":true}');
    atualizar(solta, `type = 'text', body = 'oi', metadata = '{"tipo_da_meta":"text"}'::jsonb`);
    atualizar(solta, `metadata = metadata || '{"outra":"chave"}'::jsonb`);
    atualizar(solta, `metadata = '{"tipo_da_meta":"text","aguarda_conteudo":false}'::jsonb`);
    expect(recebidos(solta)).toBe(1);
  });

  it("o prazo vence: solta como indisponível (um evento); o conteúdo atrasado reage uma vez mais, e para", () => {
    const id = inserir('{"tipo_da_meta":"unsupported","aguarda_conteudo":true}');
    atualizar(id, `metadata = '{"tipo_da_meta":"unsupported","conteudo_indisponivel":true}'::jsonb`);
    expect(recebidos(id)).toBe(1);
    expect(servico(id)).not.toBe("nulo");

    atualizar(id, `type = 'text', body = 'chegou depois', metadata = '{"tipo_da_meta":"text"}'::jsonb`);
    expect(recebidos(id)).toBe(2);
    atualizar(id, `body = 'chegou depois de novo', metadata = '{"tipo_da_meta":"text"}'::jsonb`);
    expect(recebidos(id)).toBe(2);
  });

  it("a indisponível que entra direto (131051) acorda no INSERT, como qualquer inbound", () => {
    const id = inserir('{"tipo_da_meta":"unsupported","conteudo_indisponivel":true}');
    expect(recebidos(id)).toBe(1);
    expect(servico(id)).not.toBe("nulo");
  });

  it("os três AFTER INSERT têm a guarda e os três de soltar existem, com as mesmas funções", () => {
    const def = (t: string) =>
      sql(`select pg_get_triggerdef(oid) from pg_trigger
            where tgrelid = 'public.messages'::regclass and tgname = '${t}'`).trim();
    for (const t of ["trg_messages_emit_event", "trg_demanda_abre_no_inbound", "trg_reply_inbound_revision"]) {
      expect(def(t), t).toContain("aguarda_conteudo");
    }
    expect(def("trg_messages_emit_event_ao_soltar_o_conteudo")).toContain("fn_emit_message_event");
    expect(def("trg_demanda_abre_ao_soltar_o_conteudo")).toContain("fn_demanda_abre_no_inbound");
    expect(def("trg_reply_inbound_revision_ao_soltar_o_conteudo")).toContain("fn_reply_inbound_revision");
  });
});

describe("o aviso da Central não duplica (0450)", () => {
  beforeAll(() => seedGov());

  const avisar = () =>
    sql(`insert into public.agent_inbox_items (organization_id, kind, severity, title, body, ref_kind, ref_id)
         values ('${GOV_ORG}', 'mensagem_indisponivel', 'warn', 'Uma mensagem de cliente não chegou ao CRM', 'x',
                 'conversation', '${GOV_CONV_UNASSIGNED}');`);
  const abertos = () =>
    n(`select count(*) from public.agent_inbox_items where organization_id = '${GOV_ORG}'
         and kind = 'mensagem_indisponivel' and status = 'open'`);

  it("o kind é aceito; o segundo aberto da mesma conversa bate no índice; resolvido, abre outro", () => {
    avisar();
    expect(abertos()).toBe(1);
    expect(() => avisar()).toThrow(/agent_inbox_mensagem_indisponivel_aberta/);
    sql(`update public.agent_inbox_items set status = 'resolved'
          where organization_id = '${GOV_ORG}' and kind = 'mensagem_indisponivel';`);
    avisar();
    expect(abertos()).toBe(1);
  });
});
