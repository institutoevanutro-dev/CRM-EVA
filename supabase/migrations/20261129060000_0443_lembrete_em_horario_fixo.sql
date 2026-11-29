-- 0443 — LEMBRETE EM DIA E HORÁRIO FIXOS.
--
-- Pedido da clínica (29/11/2026): a confirmação sai às 9h da véspera, um
-- lembrete curto às 7h do próprio dia e, na consulta de acompanhamento, um
-- aviso 15 dias antes. O lembrete por antecedência (reminder_minutes_before)
-- acompanha a hora da consulta e não alcança isso.
--
-- 1. calendar_event_types.reminder_fixed_steps: a lista de avisos
--    [{days_before, time "HH:MM", asks_confirmation}], lida e validada por
--    lib/agenda/lembrete-horario-fixo.ts. Vazia (padrão) = nada muda: vale a
--    antecedência de sempre. Com passos, eles substituem a antecedência.
--    O CHECK prende só a forma (array, até 4 itens); o conteúdo é do Zod.
--
-- 2. calendar_appointments.reminder_confirmation_asked_at: quando um lembrete
--    PEDIU o SIM. Com horário fixo, nem todo aviso pede (o das 7h só lembra), e
--    o "Sem confirmação" da agenda não pode acender por um aviso que só
--    lembrou. Gravada pelo cron no mesmo UPDATE do carimbo. Não muda a revisão
--    (fn_appointment_stamp só olha horário, status, contato e conversa).
--    Preenchimento UMA vez, na criação da coluna: até aqui todo lembrete de
--    tipo com "Pedir confirmação" ligado pedia o SIM. Só compromissos futuros
--    confirmados, que são os que a agenda sinaliza.
--
-- Idempotente; sem BEGIN/COMMIT (o runner envolve em transação).

alter table public.calendar_event_types
  add column if not exists reminder_fixed_steps jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'calendar_event_types_reminder_fixed_steps_check'
       and conrelid = 'public.calendar_event_types'::regclass
  ) then
    update public.calendar_event_types set reminder_fixed_steps = '[]'::jsonb
     where jsonb_typeof(reminder_fixed_steps) is distinct from 'array'
        or (case when jsonb_typeof(reminder_fixed_steps) = 'array'
                 then jsonb_array_length(reminder_fixed_steps) > 4 else false end);
    alter table public.calendar_event_types
      add constraint calendar_event_types_reminder_fixed_steps_check
      check (case when jsonb_typeof(reminder_fixed_steps) = 'array'
                  then jsonb_array_length(reminder_fixed_steps) <= 4 else false end);
  end if;
end $$;

comment on column public.calendar_event_types.reminder_fixed_steps is
  '0443: avisos em dia e hora fixos [{days_before 0-30, time HH:MM, asks_confirmation}], no fuso do compromisso. Vazia = vale reminder_minutes_before. Schema em lib/agenda/lembrete-horario-fixo.ts.';

do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'calendar_appointments'
       and column_name = 'reminder_confirmation_asked_at'
  ) then
    alter table public.calendar_appointments add column reminder_confirmation_asked_at timestamptz;
    update public.calendar_appointments a
       set reminder_confirmation_asked_at = a.reminder_sent_at
      from public.calendar_event_types t
     where t.id = a.event_type_id
       and t.organization_id = a.organization_id
       and t.reminder_asks_confirmation
       and a.reminder_sent_at is not null
       and a.status = 'confirmed'
       and a.starts_at > now();
  end if;
end $$;

comment on column public.calendar_appointments.reminder_confirmation_asked_at is
  '0443: quando um lembrete pediu o SIM ao paciente (régua do "Sem confirmação" da agenda). Gravada pelo cron agenda-reminder.';
