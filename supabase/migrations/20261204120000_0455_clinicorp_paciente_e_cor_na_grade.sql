-- 0455: a grade da Agenda mostra o horário da Clinicorp como a Clinicorp mostra.
--
-- ─── O caso ──────────────────────────────────────────────────────────────────
--
-- Até aqui a cópia da Clinicorp (0433, 0438) guardava só intervalo, e a grade
-- desenhava todo horário de lá como "Ocupado (Clinicorp)", cinza e igual. A
-- recepção abria a Clinicorp para saber QUEM vinha e de que tipo era a consulta.
-- Pedido do André em 04/12/2026: "Pode gravar o nome do paciente também", com a
-- cor e o profissional, como lá. Medido antes na clínica (só nomes de campo e
-- tipos): em 84 avisos do webhook, a cor da categoria veio preenchida em 75 e o
-- nome do paciente em todos.
--
-- ─── O que muda ──────────────────────────────────────────────────────────────
--
-- * `calendar_clinicorp_events` ganha `patient_name`, `category_color` e
--   `category_description`. Telefone, e-mail, observação, id do paciente e
--   motivo do desmarque continuam de fora (lib/agenda/clinicorp/item.ts).
-- * `fn_agenda_clinicorp_gravar` grava os três. Aviso que não traz o campo
--   (null) mantém o que já se sabia: o aviso de status não traz a cor. Cor ''
--   = categoria sem cor, que é como a Clinicorp marca o paciente novo.
-- * `fn_agenda_clinicorp_detalhes_do_dono` (nova) é o que a GRADE lê. A ocupação
--   que o motor e a IA leem (`fn_agenda_ocupacao_externa_do_dono`) não muda: o
--   nome do paciente nunca chega a um prompt.
--
-- Mesmas tranca da 0433: as tabelas negam tudo a anon e authenticated, e o
-- membro só alcança o detalhe pela função, da própria organização.
-- Idempotente; nenhum dado é apagado.

alter table public.calendar_clinicorp_events
  add column if not exists patient_name text check (patient_name is null or (btrim(patient_name) <> '' and length(patient_name) <= 200)),
  add column if not exists category_color text check (category_color is null or category_color = '' or category_color ~ '^#[0-9a-f]{3,8}$'),
  add column if not exists category_description text check (category_description is null or length(category_description) <= 200);

comment on table public.calendar_clinicorp_events is
  'Migrations 0433 e 0455: a ocupação copiada da Clinicorp. Início, fim, profissional, clínica, situação, id externo e, desde a 0455, o nome do paciente e a categoria (cor e descrição) para a grade da equipe. Telefone, e-mail e observação do paciente nunca entram.';
comment on column public.calendar_clinicorp_events.patient_name is
  'Migration 0455: o nome do paciente, para a grade da equipe. Nunca vai a log, auditoria nem à IA (a ocupação que o motor lê não o devolve).';
comment on column public.calendar_clinicorp_events.category_color is
  'Migration 0455: a cor da categoria na Clinicorp, em hex. Vazio = categoria sem cor; null = ainda não veio.';

-- (0455) Os ids que o PRÓPRIO CRM criou na Clinicorp. Marca permanente: o vínculo
-- no agendamento (`clinicorp_appointment_id`) é apagado ao desmarcar ou remarcar
-- (sincronia.handler), e a cópia e o webhook seguem trazendo aquele documento,
-- com o nome do contato (ou o telefone) como PatientName. Só o id: nada do
-- paciente. Fica AQUI, antes da primeira definição de fn_agenda_clinicorp_gravar,
-- que a lê (reaplicar-o-baseline-nao-abre-janela).
create table if not exists public.calendar_clinicorp_crm_ids (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  external_id text not null check (external_id ~ '^[0-9]{1,30}$'),
  created_at timestamptz not null default now(),
  primary key (organization_id, external_id)
);

comment on table public.calendar_clinicorp_crm_ids is
  'Migration 0455: ids de agendamento que o CRM criou na Clinicorp. A cópia não guarda o nome do paciente desses horários (ele veio do contato daqui, que a anonimização alcança). Só o id; nenhum dado do paciente.';

alter table public.calendar_clinicorp_crm_ids enable row level security;
revoke all on table public.calendar_clinicorp_crm_ids from anon, authenticated;
grant select, insert, update, delete on table public.calendar_clinicorp_crm_ids to service_role;

do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'calendar_clinicorp_crm_ids' and policyname = 'tenant_isolation_calendar_clinicorp_crm_ids_select'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = 'ee7e7ff06c35a294715a7034954149bb') then
drop policy if exists tenant_isolation_calendar_clinicorp_crm_ids_select on public.calendar_clinicorp_crm_ids;
create policy tenant_isolation_calendar_clinicorp_crm_ids_select on public.calendar_clinicorp_crm_ids
  for select to authenticated using (
    (organization_id in (select public.fn_user_org_ids())) or public.fn_is_platform_admin()
  );
end if;
end $politica$;

create or replace function public.fn_agenda_clinicorp_gravar(p_org uuid, p_itens jsonb)
returns integer
language sql
volatile
set search_path = public
as $$
  -- (0455) Horário que o próprio CRM marcou lá não guarda o nome: ele veio do
  -- contato (ou do telefone, sem nome), e a anonimização do contato não alcança
  -- esta cópia. A marca é permanente (calendar_clinicorp_crm_ids): sobrevive ao
  -- desmarcar e ao remarcar, que apagam o vínculo no agendamento. E horário
  -- desmarcado não guarda nome nenhum (a grade não o mostra): fecha o id que
  -- perdeu o vínculo antes da marca existir ou nunca chegou a ela.
  with itens as (
    select distinct on (x.external_id) x.*
      from jsonb_to_recordset(coalesce(p_itens, '[]'::jsonb)) as x(
        external_id text, professional_id text, clinic_id text,
        starts_at timestamptz, ends_at timestamptz, status text, external_updated_at timestamptz,
        patient_name text, category_color text, category_description text)
     order by x.external_id, x.external_updated_at desc nulls last
  ),
  profissionais as (
    insert into public.calendar_clinicorp_professionals (organization_id, professional_id)
    select distinct p_org, i.professional_id from itens i
    on conflict (organization_id, professional_id) do nothing
    returning 1
  ),
  gravados as (
    insert into public.calendar_clinicorp_events as e
      (organization_id, external_id, professional_id, clinic_id, starts_at, ends_at, status, external_updated_at,
       patient_name, category_color, category_description)
    select p_org, i.external_id, i.professional_id, i.clinic_id, i.starts_at, i.ends_at, i.status, i.external_updated_at,
           case when exists (select 1 from public.calendar_clinicorp_crm_ids m where m.organization_id = p_org and m.external_id = i.external_id)
                     or i.status = 'cancelled' then null else i.patient_name end,
           i.category_color, i.category_description
      from itens i
    on conflict (organization_id, external_id) do update set
      professional_id = excluded.professional_id,
      clinic_id = excluded.clinic_id,
      starts_at = excluded.starts_at,
      ends_at = excluded.ends_at,
      status = excluded.status,
      external_updated_at = excluded.external_updated_at,
      -- (0455) null = este aviso não trouxe o campo (o de status não traz a
      -- cor): fica o que já se sabia. '' = veio vazio (categoria sem cor).
      patient_name = case when exists (select 1 from public.calendar_clinicorp_crm_ids m where m.organization_id = p_org and m.external_id = e.external_id)
                               or excluded.status = 'cancelled' then null
                          else coalesce(excluded.patient_name, e.patient_name) end,
      category_color = coalesce(excluded.category_color, e.category_color),
      category_description = coalesce(excluded.category_description, e.category_description),
      updated_at = now()
    -- Só grava o que MUDOU (a contagem é o efeito real, e o cron só audita
    -- rodada com efeito), e nunca uma versão mais velha por cima da nova.
    where (e.professional_id, e.clinic_id, e.starts_at, e.ends_at, e.status,
           e.patient_name, e.category_color, e.category_description)
          is distinct from
          (excluded.professional_id, excluded.clinic_id, excluded.starts_at, excluded.ends_at, excluded.status,
           case when exists (select 1 from public.calendar_clinicorp_crm_ids m where m.organization_id = p_org and m.external_id = e.external_id)
                               or excluded.status = 'cancelled' then null
                else coalesce(excluded.patient_name, e.patient_name) end,
           coalesce(excluded.category_color, e.category_color),
           coalesce(excluded.category_description, e.category_description))
      and (e.external_updated_at is null
           or excluded.external_updated_at is null
           or excluded.external_updated_at >= e.external_updated_at)
    returning 1
  )
  -- `profissionais` roda mesmo sem ser lido: CTE que escreve sempre executa.
  select count(*)::integer from gravados;
$$;

revoke execute on function public.fn_agenda_clinicorp_gravar(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.fn_agenda_clinicorp_gravar(uuid, jsonb) to service_role;

-- O que a GRADE da equipe mostra de cada horário da Clinicorp (0455): nome do
-- paciente, cor e descrição da categoria, e o nome que o gestor deu à agenda de
-- lá em "Quem é quem". É uma função À PARTE de propósito: a ocupação que o motor
-- de disponibilidade e a IA leem (`fn_agenda_ocupacao_externa_do_dono`) segue
-- devolvendo só intervalo, e nenhum nome chega a um prompt. Quem chama casa o
-- detalhe com o bloco pelo dono, começo e fim (lib/agenda/ocupacao-externa.ts).
-- Mesmo desenho de segurança da ocupação: `security definer` só para atravessar
-- a RLS, pertencimento conferido no corpo, dono como filtro, cruzamento estrito.
create or replace function public.fn_agenda_clinicorp_detalhes_do_dono(
  p_org uuid,
  p_owner uuid,
  p_de timestamptz,
  p_ate timestamptz
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz,
  patient_name text,
  category_color text,
  category_description text,
  professional_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select o.starts_at, o.ends_at, o.patient_name, nullif(o.category_color, ''),
         nullif(btrim(o.category_description), ''), p.name
    from public.calendar_clinicorp_events o
    join public.calendar_clinicorp_professionals p
      on p.organization_id = o.organization_id
     and p.professional_id = o.professional_id
   where (auth.uid() is null
          or public.fn_is_platform_admin()
          or (p_org in (select public.fn_user_org_ids())
              -- (0455) A régua de `calendar_appointments_select`: o Prestador só
              -- vê o paciente da PRÓPRIA agenda.
              and (public.fn_user_role_in_org(p_org) <> 'provider' or p_owner = auth.uid())))
     and o.organization_id = p_org
     and p.user_id = p_owner
     and o.status <> 'cancelled'
     and o.starts_at < p_ate
     and o.ends_at > p_de
     -- Mesma exclusão da ocupação (0446): o horário que o CRM marcou lá já é um
     -- agendamento daqui, e o detalhe casaria com o bloco errado.
     and not exists (
       select 1 from public.calendar_appointments a
        where a.organization_id = o.organization_id
          and a.clinicorp_appointment_id = o.external_id
          and a.status not in ('cancelled', 'no_show')
          and a.excluded_at is null
     )
   order by o.starts_at, o.ends_at, o.external_id;
$$;

revoke execute on function public.fn_agenda_clinicorp_detalhes_do_dono(uuid, uuid, timestamptz, timestamptz) from public, anon;
grant  execute on function public.fn_agenda_clinicorp_detalhes_do_dono(uuid, uuid, timestamptz, timestamptz) to authenticated, service_role;

-- (0455) Quando o agendamento ganha o id da Clinicorp, o id vira marca
-- permanente e o nome que a cópia já tivesse guardado sai. Gatilho sem HTTP.
create or replace function public.fn_agenda_clinicorp_marca_id_do_crm()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.clinicorp_appointment_id is null then
    return new;
  end if;
  insert into public.calendar_clinicorp_crm_ids (organization_id, external_id)
  values (new.organization_id, new.clinicorp_appointment_id)
  on conflict (organization_id, external_id) do nothing;
  update public.calendar_clinicorp_events
     set patient_name = null, updated_at = now()
   where organization_id = new.organization_id
     and external_id = new.clinicorp_appointment_id
     and patient_name is not null;
  return new;
end;
$$;

revoke execute on function public.fn_agenda_clinicorp_marca_id_do_crm() from public, anon, authenticated;

create or replace trigger calendar_appointments_marca_id_da_clinicorp
  after insert or update of clinicorp_appointment_id on public.calendar_appointments
  for each row execute function public.fn_agenda_clinicorp_marca_id_do_crm();

-- O que já foi marcado antes desta migration (idempotente).
insert into public.calendar_clinicorp_crm_ids (organization_id, external_id)
select distinct a.organization_id, a.clinicorp_appointment_id
  from public.calendar_appointments a
 where a.clinicorp_appointment_id is not null
on conflict (organization_id, external_id) do nothing;

update public.calendar_clinicorp_events e
   set patient_name = null, updated_at = now()
 where e.patient_name is not null
   and exists (select 1 from public.calendar_clinicorp_crm_ids m
                where m.organization_id = e.organization_id and m.external_id = e.external_id);

-- (0455) Prazo da cópia da Clinicorp, que agora guarda o nome do paciente. Roda no
-- cron diário data-retention, que alcança também a clínica só de webhook (a
-- cópia pela API nunca passa por ela). Corta por `ends_at`: horário futuro não
-- envelhece. Sem seletor de linha: o único predicado é a idade, e o piso mora
-- no corpo.
create or replace function public.fn_expurgar_ocupacao_da_clinicorp(
  p_retencao_dias int default null,
  p_limite int default null
) returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- 30 dias de passado; piso de 7 porque é cópia que a Clinicorp repõe.
  v_dias int := greatest(coalesce(p_retencao_dias, 30), 7);
  v_limite int := least(greatest(coalesce(p_limite, 1000), 1), 10000);
  v_apagadas int;
begin
  with vencidos as (
    select e.id
      from public.calendar_clinicorp_events e
     where e.ends_at < now() - make_interval(days => v_dias)
     order by e.ends_at
     limit v_limite
  )
  delete from public.calendar_clinicorp_events e
   using vencidos v
   where e.id = v.id;
  get diagnostics v_apagadas = row_count;
  return v_apagadas;
end;
$$;

revoke execute on function public.fn_expurgar_ocupacao_da_clinicorp(int, int) from public, anon, authenticated;
grant  execute on function public.fn_expurgar_ocupacao_da_clinicorp(int, int) to service_role;

notify pgrst, 'reload schema';
