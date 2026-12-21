-- `message.sent` deixa de ser só REGISTRO: a automação passa a consumi-lo
-- (gatilho "Quando uma mensagem for enviada", `lib/schemas/webhooks.ts`).
--
-- Por quê: a equipe manda a taxa pelo celular e não move o card; o lembrete do
-- comprovante (fluxo que começa quando o card entra em "Aguardando taxa") nunca
-- começa. Uma regra "mensagem enviada contém X → mover o card" cobre o celular,
-- o CRM e a IA — mas só se o evento chegar ao motor.
--
-- `fn_event_log_e_registro` (migration 0239) faz o tipo nascer `done`, e o
-- drain só seleciona `pending`: com `message.sent` na lista, o handler da
-- automação ficaria no registry sem nunca rodar. A lista abaixo é a mesma da
-- 0239 sem `message.sent`. As linhas antigas, já `done`, ficam como estão:
-- reprocessar mensagem velha dispararia regra sobre o passado.

create or replace function public.fn_event_log_e_registro(p_event_type text)
returns boolean
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select p_event_type = any (array[
    -- IA e agente
    'ai.responded',
    'ai_agent.created',
    'ai_agent.published',
    'ai_agent.run_completed',
    'ai_agent.run_failed',
    'ai_agent.run_started',
    -- agente (harness) — o motor registra quando não há negócio para pendurar
    'agent.activity_unrouted',
    -- canal e conversa
    'channel_session.status_changed',
    'conversation.claimed',
    'conversation.transferred',
    'whatsapp.chat_id_not_recognized',
    'whatsapp.conversation_mark_failed',
    -- contato, lead, organização e plataforma
    'contact.anonymized',
    'contact.created',
    'contact.deleted',
    'contact.updated',
    'crm.activity_write_failed',
    'incident.resolved',
    'lead.bulk_assigned',
    'lead.bulk_deleted',
    'lead.bulk_tagged',
    'lead.reopened',
    'lead.risk_backlog_seeded',
    'lead.updated',
    'org.updated',
    'tenant.onboarded',
    'tenant.reactivated',
    'tenant.suspended',
    'user.profile_updated',
    -- mensagem
    'message.failed',
    'message.outbound',
    'message.sending',
    -- LGPD
    'lgpd.export_delivered',
    'lgpd.export_generated',
    'lgpd.redact_applied',
    'lgpd.redact_failed'
  ]::text[]);
$$;

-- Mesma ACL de `fn_log_event` (migration 0034): função pura de leitura, útil no
-- SQL editor de uma instalação, e nunca alcançável pela anon key.
revoke all on function public.fn_event_log_e_registro(text) from public, anon;
grant execute on function public.fn_event_log_e_registro(text) to authenticated, service_role;
