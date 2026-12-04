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

create or replace function public.fn_agenda_clinicorp_gravar(p_org uuid, p_itens jsonb)
returns integer
language sql
volatile
set search_path = public
as $$
  -- (0455) Horário que o próprio CRM marcou lá (0446) não guarda o nome: ele veio
  -- do contato (ou do telefone, sem nome), e a anonimização do contato não alcança
  -- esta cópia. Limpa também o que chegou antes do vínculo (o aviso pode correr
  -- na frente da resposta da marcação).
  update public.calendar_clinicorp_events e
     set patient_name = null, updated_at = now()
   where e.organization_id = p_org
     and e.patient_name is not null
     and exists (select 1 from public.calendar_appointments a where a.organization_id = p_org and a.clinicorp_appointment_id = e.external_id);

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
           case when exists (select 1 from public.calendar_appointments a where a.organization_id = p_org and a.clinicorp_appointment_id = i.external_id) then null else i.patient_name end,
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
      patient_name = case when exists (select 1 from public.calendar_appointments a where a.organization_id = p_org and a.clinicorp_appointment_id = e.external_id) then null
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
           case when exists (select 1 from public.calendar_appointments a where a.organization_id = p_org and a.clinicorp_appointment_id = e.external_id) then null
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

notify pgrst, 'reload schema';
