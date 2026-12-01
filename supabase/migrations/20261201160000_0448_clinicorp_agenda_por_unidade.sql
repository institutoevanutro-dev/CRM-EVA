-- Migration 0448: a agenda da Clinicorp de cada unidade.
--
-- Na Clinicorp, a mesma pessoa pode ter uma agenda por lugar de atendimento
-- (ex.: "Dra X" e "Norte - Dra X"). Em "Quem é quem" as
-- duas se ligam à mesma pessoa do CRM — e a "Marcar também na Clinicorp" (0446)
-- não sabia em qual das duas criar: com duas agendas para quem atende, toda
-- consulta virava aviso de "lance à mão". Medido no primeiro teste em clínica
-- real, com a marcação ligada por 3 minutos e nada criado lá.
--
-- `unit_id` diz a unidade do CRM de cada agenda da Clinicorp. A consulta vai
-- para a agenda da pessoa na unidade dela; sem unidade escolhida, a agenda vale
-- para as outras unidades. null = como antes (a ocupação não muda: ela continua
-- contando para a pessoa, de qualquer unidade).
--
-- Mesma FK composta (organização, unidade) das outras tabelas da Agenda: a
-- unidade não pode ser de outra organização, e unidade se desativa, não se apaga.
-- Idempotente; não cria função.

alter table public.calendar_clinicorp_professionals
  add column if not exists unit_id uuid;

do $c$ begin
  if not exists (select 1 from pg_constraint where conname = 'calendar_clinicorp_professionals_unit_fk') then
    alter table public.calendar_clinicorp_professionals
      add constraint calendar_clinicorp_professionals_unit_fk foreign key (organization_id, unit_id)
      references public.calendar_units (organization_id, id) on delete restrict;
  end if;
end $c$;

comment on column public.calendar_clinicorp_professionals.unit_id is
  'Migration 0448: a unidade do CRM desta agenda da Clinicorp. A "Marcar também na Clinicorp" cria a consulta na agenda da pessoa na unidade da consulta; null = vale para as outras unidades.';
