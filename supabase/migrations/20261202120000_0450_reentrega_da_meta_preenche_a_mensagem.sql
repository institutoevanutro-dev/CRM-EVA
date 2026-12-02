-- 0450 — A reentrega da Meta preenche a mensagem que chegou sem o conteúdo.
--
-- O DEFEITO. Num número oficial em COEXISTÊNCIA (o mesmo número no WhatsApp
-- Business do celular e na Cloud API), a Meta costuma entregar a mensagem do
-- cliente duas vezes com o MESMO `wamid`: primeiro sem o conteúdo (`type:
-- "unsupported"`, erro 131060 "This message is unavailable"), e de 0 a 8 s
-- depois (já se viu ~9 min) inteira, com o `referral` do anúncio quando a
-- pessoa veio de um. A primeira entrava como `[unsupported]` e acordava IA,
-- automação, demanda, sentimento e push; a segunda batia no unique de
-- `external_id`, caía em 23505 e era descartada como duplicata. O texto do
-- cliente e a origem do anúncio sumiam sem rastro, e a equipe respondia sem
-- saber o que a pessoa escreveu. Medido numa instalação real: 6 mensagens
-- `[unsupported]` em 3 de 17 conversas de um número em coexistência.
--
-- O DESENHO. A mensagem do 131060 nasce SEGURADA (`metadata.aguarda_conteudo =
-- true`) e nada reage a ela: os três AFTER INSERT de `messages` a ignoram, com
-- o mesmo freio que a 0297 pôs para o histórico importado. Dois caminhos a
-- soltam, e soltar dispara os MESMOS três gatilhos, uma vez, pelo UPDATE:
--   * a reentrega PREENCHE a linha (`lib/channels/meta/ingest.ts`), o caso comum;
--   * o prazo de 2 min vence (`lib/channels/conteudo-aguardado.ts`, pelo cron
--     `recover-stuck-messages`) e ela vira `conteudo_indisponivel`: a IA ganha o
--     turno sabendo que o conteúdo não chegou, e a Central avisa a recepção.
-- Se o conteúdo chega DEPOIS do prazo, sair de `conteudo_indisponivel` também
-- dispara: aí o que se reage é o conteúdo, que ninguém viu.
--
-- O que muda aqui:
--   1. o WHEN dos três AFTER INSERT (as funções não mudam);
--   2. três AFTER UPDATE OF metadata, com as MESMAS funções. `message.received`
--      continua nascendo só no banco, com o mesmo payload, e
--      `fn_service_inbound` é idempotente por mensagem (`service_revision`);
--   3. índice parcial para a varredura do prazo, que roda a cada minuto: só as
--      linhas seguradas, quase sempre zero;
--   4. o aviso `mensagem_indisponivel` na Central, um aberto por conversa.
--
-- Nenhum gatilho faz HTTP. Nenhuma função nova, nenhum GRANT. Nenhum dado
-- reescrito: as linhas `[unsupported]` antigas ficam como estão (a tela as
-- mostra pelo rótulo novo).

-- 1. A linha segurada não acorda ninguém no INSERT.
create or replace trigger trg_messages_emit_event
  after insert on public.messages
  for each row
  when (coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')
  execute function public.fn_emit_message_event();

create or replace trigger trg_demanda_abre_no_inbound
  after insert on public.messages
  for each row
  when (coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')
  execute function public.fn_demanda_abre_no_inbound();

create or replace trigger trg_reply_inbound_revision
  after insert on public.messages
  for each row
  when (coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')
  execute function public.fn_reply_inbound_revision();

-- 2. Os mesmos três, no UPDATE que solta a mensagem. A ordem de disparo é a
--    alfabética, a mesma do INSERT: demanda, evento, revisão.
create or replace trigger trg_demanda_abre_ao_soltar_o_conteudo
  after update of metadata on public.messages
  for each row
  when (new.direction = 'inbound' and (
    (coalesce(old.metadata->>'aguarda_conteudo', '') = 'true'
      and coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')
    or (coalesce(old.metadata->>'conteudo_indisponivel', '') = 'true'
      and coalesce(new.metadata->>'conteudo_indisponivel', '') <> 'true'
      and coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')))
  execute function public.fn_demanda_abre_no_inbound();

create or replace trigger trg_messages_emit_event_ao_soltar_o_conteudo
  after update of metadata on public.messages
  for each row
  when (new.direction = 'inbound' and (
    (coalesce(old.metadata->>'aguarda_conteudo', '') = 'true'
      and coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')
    or (coalesce(old.metadata->>'conteudo_indisponivel', '') = 'true'
      and coalesce(new.metadata->>'conteudo_indisponivel', '') <> 'true'
      and coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')))
  execute function public.fn_emit_message_event();

create or replace trigger trg_reply_inbound_revision_ao_soltar_o_conteudo
  after update of metadata on public.messages
  for each row
  when (new.direction = 'inbound' and (
    (coalesce(old.metadata->>'aguarda_conteudo', '') = 'true'
      and coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')
    or (coalesce(old.metadata->>'conteudo_indisponivel', '') = 'true'
      and coalesce(new.metadata->>'conteudo_indisponivel', '') <> 'true'
      and coalesce(new.metadata->>'aguarda_conteudo', '') <> 'true')))
  execute function public.fn_reply_inbound_revision();

-- 3. A varredura do prazo (a cada minuto) lê só as linhas seguradas.
create index if not exists messages_aguarda_conteudo_idx
  on public.messages (created_at)
  where (metadata->>'aguarda_conteudo') = 'true';

-- 4. O aviso na Central: o kind entra na lista, e um aberto por conversa.
alter table public.agent_inbox_items
  drop constraint if exists agent_inbox_items_kind_check;

alter table public.agent_inbox_items
  add constraint agent_inbox_items_kind_check check (kind in (
    'appointment_outcome_required',
    'appointment_recovery_review',
    'qr_rescan',
    'routing_unassigned',
    'job_dead',
    'event_dead',
    'budget_exceeded',
    'handoff',
    'promotion_review',
    'judge_unaligned',
    'followup_dead',
    'snooze_expired',
    'next_action_ambiguous',
    'risk_backlog_seeded',
    'reactivation_expired',
    'capabilities_missing',
    'message_send_stuck',
    'midia_nao_lida',
    'channel_template_review',
    'channel_number_alert',
    'promise_unfulfilled',
    'contact_proposal_expired',
    'budget_warning',
    'conhecimento_nao_indexado',
    'voice_call_missed',
    'case_stale',
    'supervision_review',
    'sinal_revisao_humana',
    'instagram_comment_stuck',
    'jev_pedido_de_humano',
    'jev_parar_de_receber',
    'ad_conversion_failing',
    'followup_notify_team',
    'contact_data_divergent',
    'mensagem_indisponivel',
    'other'
  ));

create unique index if not exists agent_inbox_mensagem_indisponivel_aberta
  on public.agent_inbox_items (organization_id, ref_id)
  where kind = 'mensagem_indisponivel' and status = 'open';
