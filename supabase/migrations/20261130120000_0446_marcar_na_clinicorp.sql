-- 0446: o agendamento que o CRM marca vai também para a agenda da Clinicorp.
--
-- ─── O caso ──────────────────────────────────────────────────────────────────
--
-- Uma clínica usa a Clinicorp como agenda oficial e o CRM só LIA de lá (0433:
-- a ocupação, por `GET /appointment/list`). Quando a IA ou a equipe marcava no
-- CRM, alguém precisava lançar a mesma consulta na Clinicorp à mão. A API tem a
-- escrita documentada (https://sistema.clinicorp.com/api-docs/):
-- `POST /appointment/create_appointment_by_api` e `POST /appointment/cancel_appointment`.
--
-- ─── O que entra ─────────────────────────────────────────────────────────────
--
-- (1) `calendar_clinicorp_integrations.push_enabled_at`: "Marcar também na
--     Clinicorp", ligado por organização. null = desligado, o padrão. É data e
--     não booleano porque decide QUAIS agendamentos vão: só os marcados depois de
--     ligar. Os de antes a equipe já lançou à mão, e mandá-los duplicaria.
-- (2) `calendar_units.clinicorp_business_id` e
--     `calendar_event_types.clinicorp_category_id`: a clínica (`Clinic_BusinessId`)
--     de cada unidade e a categoria (`CategoryId`) de cada tipo. O profissional
--     (`Dentist_PersonId`) já tem casa: o "Quem é quem" da 0433
--     (`calendar_clinicorp_professionals.user_id`).
-- (3) O ESPELHO no agendamento: `clinicorp_appointment_id` (o id lá) e o horário
--     que foi para lá (`clinicorp_starts_at`/`clinicorp_ends_at`). É por ele que o
--     consumidor sabe se precisa remarcar e o que desmarcar. 1:1, então mora aqui
--     (DIRC: duplicar), como o espelho do Google. Único por organização.
-- (4) Só o SERVIÇO grava o espelho. A policy de UPDATE de `calendar_appointments`
--     deixa a sessão de um atendente mudar qualquer coluna; com o espelho
--     editável, ele apontaria o agendamento para o id de OUTRA consulta da
--     Clinicorp e, ao desmarcar aqui, o CRM desmarcaria aquela lá. O gatilho
--     `fn_agenda_clinicorp_espelho_so_do_servico` recusa a sessão (anon e
--     authenticated) mexendo nessas três colunas.
-- (5) O PEDIDO: `fn_agenda_clinicorp_pedir_sincronia`, gatilho AFTER que grava
--     `agenda.clinicorp_sincronizar` no `event_log` quando o agendamento nasce,
--     muda de horário, de situação ou é excluído — e só com a marcação ligada.
--     NUNCA faz HTTP (CLAUDE.md, anti-pattern 9): quem fala com a Clinicorp é o
--     consumidor `lib/agenda/clinicorp/sincronia.handler.ts`, pelo dreno. Gatilho,
--     e não os eventos da rota, porque excluir e o pendente que expira não emitem
--     `appointment.cancelled`: sem ele, sobraria consulta fantasma na Clinicorp.
--     `security definer` só para inserir no `event_log` (que nega INSERT à sessão).
-- (6) O MESMO HORÁRIO NÃO CONTA DUAS VEZES. A cópia (cron, 0433) e o webhook
--     (0438) trazem de volta a consulta que o CRM criou lá, com o id dela. O
--     agendamento do CRM já ocupa o horário; a cópia dele sairia na tela como um
--     segundo bloco "Ocupado (Clinicorp)" e, na remarcação, o espelho velho
--     ocuparia o horário até a cópia seguinte. `fn_agenda_ocupacao_externa_do_dono`
--     deixa de fora a ocupação copiada cujo id é o espelho de um agendamento do
--     CRM que ainda ocupa (a régua de `lib/agenda/ocupados.ts`: tudo menos
--     desmarcado e falta, e não excluído). Se o CRM desmarcou e a Clinicorp não,
--     a cópia volta a ocupar: é o que a agenda oficial diz.
--
-- Idempotente: colunas `if not exists`, índice `if not exists`, funções `create or
-- replace` (a de ocupação com a mesma assinatura e o mesmo retorno da 0435),
-- gatilhos `create or replace`. Nenhum dado a curar: tudo nasce vazio/desligado.

-- ─── (1) liga/desliga ────────────────────────────────────────────────────────
alter table public.calendar_clinicorp_integrations
  add column if not exists push_enabled_at timestamptz;

comment on column public.calendar_clinicorp_integrations.push_enabled_at is
  'Migration 0446: "Marcar também na Clinicorp". null = desligado (padrão). Ligado, vão para a Clinicorp os agendamentos que o CRM marcar a partir deste instante.';

-- ─── (2) clínica por unidade, categoria por tipo ─────────────────────────────
alter table public.calendar_units
  add column if not exists clinicorp_business_id text
    check (clinicorp_business_id is null or clinicorp_business_id ~ '^[0-9]{1,30}$');
alter table public.calendar_event_types
  add column if not exists clinicorp_category_id text
    check (clinicorp_category_id is null or clinicorp_category_id ~ '^[0-9]{1,30}$');

comment on column public.calendar_units.clinicorp_business_id is
  'Migration 0446: a clínica da Clinicorp (Clinic_BusinessId) onde cai o agendamento desta unidade.';
comment on column public.calendar_event_types.clinicorp_category_id is
  'Migration 0446: a categoria da Clinicorp (CategoryId) do agendamento deste tipo. null = sem categoria.';

-- ─── (3) o espelho no agendamento ────────────────────────────────────────────
alter table public.calendar_appointments
  add column if not exists clinicorp_appointment_id text
    check (clinicorp_appointment_id is null or clinicorp_appointment_id ~ '^[0-9]{1,30}$'),
  add column if not exists clinicorp_starts_at timestamptz,
  add column if not exists clinicorp_ends_at timestamptz;

create unique index if not exists calendar_appointments_clinicorp_key
  on public.calendar_appointments (organization_id, clinicorp_appointment_id)
  where clinicorp_appointment_id is not null;

comment on column public.calendar_appointments.clinicorp_appointment_id is
  'Migration 0446: o id na Clinicorp do agendamento que o CRM criou lá. null = não está lá. Só o serviço grava.';
comment on column public.calendar_appointments.clinicorp_starts_at is
  'Migration 0446: o início que foi para a Clinicorp. Diferente de starts_at = remarcar lá.';

-- ─── (4) só o serviço grava o espelho ────────────────────────────────────────
create or replace function public.fn_agenda_clinicorp_espelho_so_do_servico()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
begin
  -- `current_user` é o papel que executa a instrução (security invoker): a
  -- sessão do PostgREST é `authenticated`; o service role e as funções
  -- `security definer` do produto passam.
  if current_user in ('anon', 'authenticated')
     and (
       (tg_op = 'INSERT' and (new.clinicorp_appointment_id, new.clinicorp_starts_at, new.clinicorp_ends_at)
                              is distinct from (null::text, null::timestamptz, null::timestamptz))
       or (tg_op = 'UPDATE' and (new.clinicorp_appointment_id, new.clinicorp_starts_at, new.clinicorp_ends_at)
                                 is distinct from (old.clinicorp_appointment_id, old.clinicorp_starts_at, old.clinicorp_ends_at))
     ) then
    raise exception 'clinicorp_espelho_so_do_servico' using errcode = '42501';
  end if;
  return new;
end
$fn$;

-- Função nova em `public` nasce EXPOSTA — as DUAS origens de EXECUTE (CLAUDE.md).
revoke execute on function public.fn_agenda_clinicorp_espelho_so_do_servico() from public, anon, authenticated;
grant execute on function public.fn_agenda_clinicorp_espelho_so_do_servico() to service_role;

create or replace trigger trg_calendar_appointments_clinicorp_espelho
  before insert or update on public.calendar_appointments
  for each row execute function public.fn_agenda_clinicorp_espelho_so_do_servico();

-- ─── (5) o pedido de sincronia ───────────────────────────────────────────────
create or replace function public.fn_agenda_clinicorp_pedir_sincronia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_desde timestamptz;
begin
  if tg_op = 'UPDATE'
     and (new.starts_at, new.ends_at, new.status, new.excluded_at)
         is not distinct from (old.starts_at, old.ends_at, old.status, old.excluded_at) then
    return null;
  end if;
  select i.push_enabled_at into v_desde
    from public.calendar_clinicorp_integrations i
   where i.organization_id = new.organization_id
     and i.api_token_encrypted is not null;
  if v_desde is null then
    return null;
  end if;
  -- O que já está lá, ou o que o CRM marcou depois de ligar (nunca o lido do Google
  -- nem o importado do histórico). O consumidor confere de novo: o evento é dica.
  if new.clinicorp_appointment_id is null
     and (new.source in ('google_sync', 'historical_import') or new.created_at < v_desde) then
    return null;
  end if;
  insert into public.event_log (organization_id, event_type, entity_kind, entity_id)
  values (new.organization_id, 'agenda.clinicorp_sincronizar', 'calendar_appointment', new.id);
  return null;
end
$fn$;

revoke execute on function public.fn_agenda_clinicorp_pedir_sincronia() from public, anon, authenticated;
grant execute on function public.fn_agenda_clinicorp_pedir_sincronia() to service_role;

create or replace trigger trg_calendar_appointments_clinicorp_sincronia
  after insert or update on public.calendar_appointments
  for each row execute function public.fn_agenda_clinicorp_pedir_sincronia();

-- ─── (6) a ocupação externa sem contar duas vezes ────────────────────────────
create or replace function public.fn_agenda_ocupacao_externa_do_dono(
  p_org uuid,
  p_owner uuid,
  p_de timestamptz,
  p_ate timestamptz
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz,
  transparency text,
  status text,
  connection_status text,
  fonte text
)
language sql
stable
security definer
set search_path = public
as $$
  -- O Google, como a 0260 o entrega: a mesma função, sem nenhuma mudança.
  select g.starts_at, g.ends_at, g.transparency, g.status, g.connection_status, 'google'::text
    from public.fn_agenda_ocupacao_google_do_dono(p_org, p_owner, p_de, p_ate) g
  union all
  -- A Clinicorp: só o que está mapeado para ESTE dono. A cópia que falhou na
  -- última tentativa segue ocupando (o compromisso continua existindo lá) e
  -- avisa como fonte defasada.
  select o.starts_at, o.ends_at, 'opaque'::text, o.status,
         case when i.last_sync_error is null then 'healthy' else 'error' end,
         'clinicorp'::text
    from public.calendar_clinicorp_events o
    join public.calendar_clinicorp_professionals p
      on p.organization_id = o.organization_id
     and p.professional_id = o.professional_id
    join public.calendar_clinicorp_integrations i
      on i.organization_id = o.organization_id
   where (auth.uid() is null
          or p_org in (select public.fn_user_org_ids())
          or public.fn_is_platform_admin())
     and o.organization_id = p_org
     and p.user_id = p_owner
     and o.status <> 'cancelled'
     -- Cruzamento ESTRITO, a régua de `colide`: encostar não é ocupar.
     and o.starts_at < p_ate
     and o.ends_at > p_de
     -- (0446) A consulta que o próprio CRM criou lá: o agendamento daqui já ocupa.
     and not exists (
       select 1 from public.calendar_appointments a
        where a.organization_id = o.organization_id
          and a.clinicorp_appointment_id = o.external_id
          and a.status not in ('cancelled', 'no_show')
          and a.excluded_at is null
     )
  union all
  -- A foto importada do relatório da Clinicorp (0435): já ligada à pessoa.
  select m.starts_at, m.ends_at, 'opaque'::text, 'confirmed'::text, 'healthy'::text, 'clinicorp'::text
    from public.calendar_clinicorp_imported_events m
   where (auth.uid() is null
          or p_org in (select public.fn_user_org_ids())
          or public.fn_is_platform_admin())
     and m.organization_id = p_org
     and m.user_id = p_owner
     and m.starts_at < p_ate
     and m.ends_at > p_de;
$$;

-- `create or replace` mantém os grants; reafirmados para o banco que chegar aqui
-- sem eles (as DUAS origens de EXECUTE, CLAUDE.md).
revoke execute on function public.fn_agenda_ocupacao_externa_do_dono(uuid, uuid, timestamptz, timestamptz) from public, anon;
grant  execute on function public.fn_agenda_ocupacao_externa_do_dono(uuid, uuid, timestamptz, timestamptz) to authenticated, service_role;

notify pgrst, 'reload schema';
