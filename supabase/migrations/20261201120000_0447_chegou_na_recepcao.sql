-- Migration 0447 : CHEGOU NA RECEPÇÃO E EM ATENDIMENTO.
--
-- Pedido do dono em 01/12/2026: a recepção marca que o paciente chegou e o
-- médico vê, no Prontuário, quem dele está esperando. Design em
-- ~/organizacao-eva/specs/checkin-recepcao/2026-12-01-checkin-recepcao-design.md.
--
-- * calendar_appointments ganha 3 colunas anuláveis: arrived_at (quando a
--   recepção marcou "Chegou"), arrived_user_id (quem marcou) e attending_at
--   (quando o profissional clicou "Atender" no Prontuário). O status não muda:
--   o compromisso segue `confirmed` até Realizado ou Faltou, e as marcas ficam
--   como histórico depois disso.
-- * fn_appointment_stamp (corpo da 0441 com três acréscimos):
--   - INSERT com as colunas e UPDATE que as mude são recusados com 42501
--     `arrival_rpc_only`, salvo com a marca local `crm.chegada_na_recepcao`
--     ligada e sem sessão, e salvo o SET NULL da FK de arrived_user_id;
--   - quando starts_at muda de DIA no fuso do compromisso (remarcação para outro dia),
--     as 3 voltam a null. Mudar o horário no mesmo dia as mantém: o paciente já está na
--     clínica (decisão do André em 02/12). A presença da 0441 segue zerando a cada mudança.
--     A data só é comparada quando starts_at muda e há marca (mudar só o fuso não as
--     apaga), e um fuso gravado que o Postgres não reconhece cai em America/Sao_Paulo.
-- * fn_appointment_arrival: a recepção, pela rota (a rota lê o compromisso pela
--   sessão antes). Só `confirmed`, com contato, de hoje no fuso do compromisso (com
--   a mesma reserva de São Paulo do gatilho) e na revisão esperada; desfazer só sem
--   attending_at. Marca quem é membro ativo ou o suporte da plataforma com UMA sessão
--   aberta de escrita liberada nesta organização (fn_support_callback_write_allowed
--   por sessão, a régua sem auth.uid(); uma sessão velha esquecida aberta não trava).
-- * fn_appointment_attending: a integração do Prontuário (escopo agenda:outcome),
--   com a organização do token. Exige arrived_at.
-- * Nenhuma das duas muda starts_at, ends_at, status, contact_id ou
--   conversation_id: a revisão não muda.
--
-- Idempotente: add column if not exists, create or replace, revoke/grant.
alter table public.calendar_appointments
 add column if not exists arrived_at timestamptz,
 add column if not exists arrived_user_id uuid references auth.users(id) on delete set null,
 add column if not exists attending_at timestamptz;

create or replace function public.fn_appointment_stamp()
returns trigger language plpgsql security definer set search_path=public as $$
declare changed boolean; actor uuid; v_tz text;
begin
 if new.contact_id is not null and not exists(select 1 from public.contacts where id=new.contact_id and organization_id=new.organization_id) then
  raise exception 'appointment_contact_scope' using errcode='23503'; end if;
 if new.conversation_id is not null and not exists(select 1 from public.conversations where id=new.conversation_id and organization_id=new.organization_id and contact_id=new.contact_id and not is_group and (auth.uid() is null or public.fn_can_view_conversation(organization_id,assigned_to_user_id))) then
  raise exception 'appointment_conversation_scope' using errcode='23503'; end if;
 if tg_op='INSERT' then
  new.revision:=1;
  -- Legado importado sem autoria não vira fato certificado.
  new.outcome_source_kind:=null; new.outcome_user_id:=null; new.outcome_message_id:=null;
  new.outcome_recorded_at:=null;
  -- 0441: compromisso não nasce com a presença confirmada; só fn_appointment_patient_confirm a grava.
  if num_nonnulls(new.patient_confirmed_at,new.patient_confirmed_source,new.patient_confirmed_message_id,new.patient_confirmed_user_id)>0 then
   raise exception 'patient_confirmation_rpc_only' using errcode='42501',
    detail='A presença confirmada pelo paciente só é gravada por fn_appointment_patient_confirm.'; end if;
  -- 0447: compromisso não nasce com "Chegou" nem "Em atendimento".
  if num_nonnulls(new.arrived_at,new.arrived_user_id,new.attending_at)>0 then
   raise exception 'arrival_rpc_only' using errcode='42501',
    detail='"Chegou" e "Em atendimento" só são gravados por fn_appointment_arrival e fn_appointment_attending.'; end if;
  return new;
 end if;
 changed:=row(new.starts_at,new.ends_at,new.status,new.contact_id,new.conversation_id) is distinct from row(old.starts_at,old.ends_at,old.status,old.contact_id,old.conversation_id);
 new.revision:=old.revision+case when changed then 1 else 0 end;
 new.revision_started_at:=case when changed then clock_timestamp() else old.revision_started_at end;
 if changed then new.confirmation_next_at:=null; end if;
 -- 0441: só fn_appointment_patient_confirm grava a presença confirmada (marca local da
 -- transação, sem sessão, como na 0401). Única exceção: o SET NULL da FK quando a
 -- mensagem ou a pessoa é apagada, que é erosão de referência e não nova escrita.
 if row(new.patient_confirmed_at,new.patient_confirmed_source,new.patient_confirmed_message_id,new.patient_confirmed_user_id)
    is distinct from row(old.patient_confirmed_at,old.patient_confirmed_source,old.patient_confirmed_message_id,old.patient_confirmed_user_id)
  and not (auth.uid() is null and current_setting('crm.confirmacao_do_paciente',true)='on')
  and not (row(new.patient_confirmed_at,new.patient_confirmed_source) is not distinct from row(old.patient_confirmed_at,old.patient_confirmed_source)
   and (new.patient_confirmed_message_id is not distinct from old.patient_confirmed_message_id
    or (new.patient_confirmed_message_id is null and not exists(select 1 from public.messages where id=old.patient_confirmed_message_id)))
   and (new.patient_confirmed_user_id is not distinct from old.patient_confirmed_user_id
    or (new.patient_confirmed_user_id is null and not exists(select 1 from auth.users where id=old.patient_confirmed_user_id)))) then
  raise exception 'patient_confirmation_rpc_only' using errcode='42501',
   detail='A presença confirmada pelo paciente só é gravada por fn_appointment_patient_confirm.'; end if;
 -- 0447: só fn_appointment_arrival e fn_appointment_attending gravam a chegada (marca local da
 -- transação, sem sessão, como na 0441). Única exceção: o SET NULL da FK quando a pessoa que
 -- marcou é apagada.
 if row(new.arrived_at,new.arrived_user_id,new.attending_at) is distinct from row(old.arrived_at,old.arrived_user_id,old.attending_at)
  and not (auth.uid() is null and current_setting('crm.chegada_na_recepcao',true)='on')
  and not (row(new.arrived_at,new.attending_at) is not distinct from row(old.arrived_at,old.attending_at)
   and new.arrived_user_id is null and not exists(select 1 from auth.users where id=old.arrived_user_id)) then
  raise exception 'arrival_rpc_only' using errcode='42501',
   detail='"Chegou" e "Em atendimento" só são gravados por fn_appointment_arrival e fn_appointment_attending.'; end if;
 -- 0441: a presença confirmada pelo paciente vale para o horário que ele confirmou.
 if new.starts_at is distinct from old.starts_at then
  new.patient_confirmed_at:=null; new.patient_confirmed_source:=null;
  new.patient_confirmed_message_id:=null; new.patient_confirmed_user_id:=null;
  -- 0447: "Chegou" e "Em atendimento" valem para o dia, não para o horário (decisão do André
  -- em 02/12): mudar a hora no mesmo dia não as apaga, porque o paciente já está na clínica.
  -- Só remarcar para outro dia, no fuso do compromisso, as zera. Só aqui dentro, quando o
  -- horário muda E há marca: pg_timezone_names relê os arquivos de fuso a cada consulta.
  -- time_zone não tem CHECK (a validação é do Intl) e um nome que o Postgres não conhece
  -- faria o `at time zone` lançar e derrubar a escrita; cai no fuso de reserva, como em
  -- fn_crm_tasks_encerramento_e_prazo e fn_appointment_arrival.
  if old.arrived_at is not null or old.attending_at is not null then
   v_tz:=coalesce(nullif(btrim(new.time_zone),''),'America/Sao_Paulo');
   if not exists(select 1 from pg_catalog.pg_timezone_names where name=v_tz) then v_tz:='America/Sao_Paulo'; end if;
   if (old.starts_at at time zone v_tz)::date is distinct from (new.starts_at at time zone v_tz)::date then
    new.arrived_at:=null; new.arrived_user_id:=null; new.attending_at:=null;
   end if;
  end if;
 end if;
 if new.status is distinct from old.status and new.status in ('completed','no_show') then
  actor:=auth.uid();
  -- 0401: "Realizado" informado pela integração do prontuário. Só chega aqui por
  -- fn_appointment_complete_by_integration (service_role), que liga a marca
  -- local da transação; sem sessão, só `completed`, e sem mensagem como prova.
  if actor is null and new.status='completed' and new.outcome_message_id is null
     and current_setting('crm.realizado_pela_integracao',true)='on' then
   if new.starts_at>now() then raise exception 'appointment_not_started' using errcode='22023'; end if;
   new.outcome_user_id:=null; new.outcome_recorded_at:=clock_timestamp();
   new.outcome_source_kind:='integration';
   return new;
  end if;
  if actor is null or not public.fn_role_at_least(new.organization_id,'agent') or not public.fn_support_write_allowed(new.organization_id) then
   raise exception 'appointment_human_confirmation_required' using errcode='42501'; end if;
  if new.starts_at>now() then raise exception 'appointment_not_started' using errcode='22023'; end if;
  new.outcome_user_id:=actor; new.outcome_recorded_at:=clock_timestamp();
  new.outcome_source_kind:=case when new.outcome_message_id is null then 'user' else 'contact_message' end;
  if new.outcome_message_id is not null and not exists(
   select 1 from public.messages m join public.conversations c on c.id=m.conversation_id and c.organization_id=m.organization_id
   where m.id=new.outcome_message_id and m.organization_id=new.organization_id and m.contact_id=new.contact_id
    and (new.conversation_id is null or m.conversation_id=new.conversation_id)
    and m.direction='inbound' and m.service_revision is not null and m.service_revision=c.service_revision
    and m.demanda_id is not distinct from c.current_demanda_id and m.created_at>=old.revision_started_at
    and not c.is_group and public.fn_can_view_conversation(c.organization_id,c.assigned_to_user_id)
  ) then raise exception 'appointment_message_not_evidence' using errcode='42501'; end if;
 elsif changed then
  new.outcome_source_kind:=null; new.outcome_user_id:=null; new.outcome_message_id:=null;
  new.outcome_recorded_at:=null;
 else
  new.outcome_source_kind:=old.outcome_source_kind;
  -- SET NULL por retenção da FK é erosão de referência, não nova autoria.
  new.outcome_user_id:=case when new.outcome_user_id is null and not exists(select 1 from auth.users where id=old.outcome_user_id) then null else old.outcome_user_id end;
  new.outcome_message_id:=case when new.outcome_message_id is null and not exists(select 1 from public.messages where id=old.outcome_message_id and organization_id=old.organization_id) then null else old.outcome_message_id end;
  new.outcome_recorded_at:=old.outcome_recorded_at;
 end if;
 return new;
end; $$;
revoke all on function public.fn_appointment_stamp() from public,anon,authenticated;

create or replace function public.fn_appointment_arrival(
 p_appointment_id uuid, p_expected_revision bigint, p_user_id uuid, p_chegou boolean)
returns text language plpgsql security definer set search_path=public as $$
declare a public.calendar_appointments; v_org uuid; v_contact uuid; v_tz text;
begin
 if p_chegou is null or (p_chegou and p_user_id is null) then
  raise exception 'arrival_invalid_args' using errcode='22023'; end if;
 -- A ordem de trava de fn_appointment_change_core (a mesma da 0441): o mutex do contato
 -- PRIMEIRO, a linha depois. O UPDATE abaixo dispara fn_meet_delivery_enqueue.
 select organization_id, contact_id into v_org, v_contact from public.calendar_appointments where id=p_appointment_id;
 if not found or v_contact is null then return 'nao_se_aplica'; end if;
 perform public.fn_service_lock(v_org,v_contact);
 select * into a from public.calendar_appointments where id=p_appointment_id for update;
 if not found or a.contact_id is distinct from v_contact or a.status<>'confirmed' or a.excluded_at is not null
  or a.revision is distinct from p_expected_revision then
  return 'nao_se_aplica'; end if;
 if p_chegou then
  -- Membro ativo, ou o suporte da plataforma com escrita liberada NESTA organização (o
  -- acompanhamento que passa no requireRole da rota sem ser membro). Sem auth.uid() aqui:
  -- a régua é a do callback OAuth, fn_support_callback_write_allowed, pela pessoa, pela
  -- organização e por SESSÃO; só leitura, vencido ou revogado não passa. Basta UMA sessão
  -- aberta liberada: o signOut não chama fn_end_support e nada varre as velhas, então uma
  -- sessão vencida esquecida aberta não pode travar a recepção para sempre.
  if not exists(select 1 from public.user_organizations u where u.user_id=p_user_id and u.organization_id=a.organization_id
   and u.revoked_at is null and u.accepted_at is not null)
   and not exists(select 1 from public.platform_support_sessions s where s.actor_user_id=p_user_id
    and s.organization_id=a.organization_id and s.ended_at is null
    and public.fn_support_callback_write_allowed(a.organization_id,p_user_id,s.auth_session_id)) then
   raise exception 'arrival_user_not_member' using errcode='42501'; end if;
  -- "Hoje" é o dia no fuso do compromisso. Pode ser antes do horário (paciente que chega cedo).
  -- Fuso vazio ou que o Postgres não conhece cai em São Paulo, a mesma reserva de
  -- fn_appointment_stamp: as duas regras de dia concordam e o clique não vira erro.
  v_tz:=coalesce(nullif(btrim(a.time_zone),''),'America/Sao_Paulo');
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=v_tz) then v_tz:='America/Sao_Paulo'; end if;
  if (a.starts_at at time zone v_tz)::date <> (now() at time zone v_tz)::date then
   return 'nao_se_aplica'; end if;
  if a.arrived_at is not null then return 'ja_marcado'; end if;
 else
  if a.attending_at is not null then return 'nao_se_aplica'; end if;
  if a.arrived_at is null then return 'ja_desfeito'; end if;
 end if;
 perform set_config('crm.chegada_na_recepcao','on',true);
 update public.calendar_appointments
  set arrived_at=case when p_chegou then now() end,
      arrived_user_id=case when p_chegou then p_user_id end
  where id=a.id;
 perform set_config('crm.chegada_na_recepcao','',true);
 return case when p_chegou then 'marcado' else 'desfeito' end;
end; $$;
comment on function public.fn_appointment_arrival(uuid,bigint,uuid,boolean) is
 'Marca ou desfaz "Chegou" (migration 0447). Só em compromisso confirmed, com contato, de hoje no fuso dele e na revisão esperada; desfazer só sem attending_at. Devolve marcado, ja_marcado, desfeito, ja_desfeito ou nao_se_aplica. Só service_role.';
revoke execute on function public.fn_appointment_arrival(uuid,bigint,uuid,boolean) from public,anon,authenticated;
grant execute on function public.fn_appointment_arrival(uuid,bigint,uuid,boolean) to service_role;

create or replace function public.fn_appointment_attending(p_org uuid, p_appointment_id uuid)
returns text language plpgsql security definer set search_path=public as $$
declare a public.calendar_appointments; v_contact uuid;
begin
 if auth.uid() is not null then raise exception 'appointment_integration_only' using errcode='42501'; end if;
 select contact_id into v_contact from public.calendar_appointments where id=p_appointment_id and organization_id=p_org;
 if not found or v_contact is null then return 'nao_se_aplica'; end if;
 perform public.fn_service_lock(p_org,v_contact);
 select * into a from public.calendar_appointments where id=p_appointment_id and organization_id=p_org for update;
 if not found or a.contact_id is distinct from v_contact or a.status<>'confirmed' or a.excluded_at is not null
  or a.arrived_at is null then
  return 'nao_se_aplica'; end if;
 if a.attending_at is not null then return 'ja_em_atendimento'; end if;
 perform set_config('crm.chegada_na_recepcao','on',true);
 update public.calendar_appointments set attending_at=now() where id=a.id;
 perform set_config('crm.chegada_na_recepcao','',true);
 return 'em_atendimento';
end; $$;
comment on function public.fn_appointment_attending(uuid,uuid) is
 'Marca "Em atendimento" pela integração do Prontuário (escopo agenda:outcome, migration 0447). Exige confirmed e arrived_at. Devolve em_atendimento, ja_em_atendimento ou nao_se_aplica. Só service_role.';
revoke execute on function public.fn_appointment_attending(uuid,uuid) from public,anon,authenticated;
grant execute on function public.fn_appointment_attending(uuid,uuid) to service_role;

comment on column public.calendar_appointments.arrived_at is
 'Quando a recepção marcou "Chegou". Marca separada do status. Gravada só por fn_appointment_arrival; zerada por fn_appointment_stamp quando starts_at muda de dia no fuso do compromisso. Migration 0447.';
comment on column public.calendar_appointments.arrived_user_id is
 'Quem da equipe marcou "Chegou". Migration 0447.';
comment on column public.calendar_appointments.attending_at is
 'Quando o profissional clicou "Atender" no Prontuário. Gravada só por fn_appointment_attending. Migration 0447.';
