-- 0471 — a mensagem enviada alcança a origem do atendimento: `message.sent`
-- entra na tabela de pares `(tipo, entidade) → contato`, e a origem segue o
-- número por onde a mensagem saiu.
--
-- ─── O defeito ─────────────────────────────────────────────────────────────
--
-- A 0468 deixou a automação ver a mensagem enviada. A regra "mensagem enviada
-- contém X → mover o card para a etapa Y" move o card e termina em "Sucesso",
-- mas o follow-up que começa "quando o card entra na etapa Y" não nasce. O
-- `lead.stage_changed` que a regra emite aponta para o evento da mensagem como
-- origem (`service_origin.kind='event'`); `fn_service_event_origin` pergunta o
-- contato a `fn_service_event_contact`, que não conhecia o par (`message.sent`,
-- `message`), e recusa com `service_event_origin_unsupported` (`PT409`). A
-- aplicação lê como origem velha e segue calada. Medido numa instalação: nove
-- cards movidos pela regra em três dias, nenhum follow-up. A mesma família da
-- 0345, da 0369 e da 0437.
--
-- ─── Por que o canal ───────────────────────────────────────────────────────
--
-- O gatilho de etapa resolve a origem sem pedir canal, e aí vale o
-- `default_session_id` do retrato: o da conversa mais recente do contato. Quem
-- tem dois números falaria pelo número errado sempre que a conversa mais recente
-- fosse a do outro. A mensagem enviada já diz por onde saiu.
--
-- ─── O que NÃO muda ────────────────────────────────────────────────────────
--
-- O contato e o canal vêm da LINHA de `messages`, nunca do payload. Mensagem
-- recebida e mensagem de grupo seguem sem suporte (`PT409`, como antes), e as
-- outras regras de recusa de `fn_service_event_origin` são as mesmas. Evento
-- `message.sent` anterior a esta migration não tem retrato gravado e continua
-- recusado: nada é disparado sobre o passado.
--
-- ─── Reaplicação ───────────────────────────────────────────────────────────
--
-- `create or replace function` de assinatura inalterada, `revoke`/`grant`
-- idênticos. Os corpos partem da ÚLTIMA definição de cada uma (0437 e 0358). No
-- baseline a troca foi feita NO LUGAR, em todas as definições.

create or replace function public.fn_service_event_contact(p_org uuid,p_event_type text,p_entity_kind text,p_entity_id uuid)
returns table(contact_id uuid,suportado boolean) language plpgsql stable security definer set search_path=public as $$
begin
 if p_event_type in ('lead.created','lead.stage_changed','lead.tag_added') and p_entity_kind='crm_lead' then
   return query select (select l.contact_id from public.crm_leads l where l.organization_id=p_org and l.id=p_entity_id),true;
 elsif p_event_type in ('lead.won','lead.lost') and p_entity_kind in ('crm_lead','lead') then
   -- 0437: desfecho do negócio (o gatilho de crm_leads grava entity_kind='lead').
   return query select (select l.contact_id from public.crm_leads l where l.organization_id=p_org and l.id=p_entity_id),true;
 elsif p_event_type in ('contact.tag_added','contact.birthday','contact.phone_added') and p_entity_kind='contact' then
   return query select (select c.id from public.contacts c where c.organization_id=p_org and c.id=p_entity_id),true;
 elsif p_event_type in ('appointment.created','appointment.confirmed','appointment.rescheduled','appointment.cancelled','appointment.completed','appointment.no_show') and p_entity_kind='calendar_appointment' then
   return query select (select a.contact_id from public.calendar_appointments a where a.organization_id=p_org and a.id=p_entity_id),true;
 elsif p_event_type='appointment.attended' and p_entity_kind='appointment' then
   -- 0373: presença confirmada pela equipe (emitida por fn_appointment_change_core).
   return query select (select a.contact_id from public.calendar_appointments a where a.organization_id=p_org and a.id=p_entity_id and a.status='completed'),true;
 elsif p_event_type='message.sent' and p_entity_kind='message' then
   -- 0471: mensagem que saiu numa conversa 1:1. Lê a linha, nunca o payload.
   return query select m.contact_id,true from public.messages m
     join public.conversations c on c.organization_id=m.organization_id and c.id=m.conversation_id
    where m.organization_id=p_org and m.id=p_entity_id and m.direction='outbound' and not c.is_group;
   if not found then return query select null::uuid,false; end if;
 else
   return query select null::uuid,false;
 end if;
end $$;
revoke all on function public.fn_service_event_contact(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.fn_service_event_contact(uuid,text,text,uuid) to service_role;

create or replace function public.fn_service_event_origin(p_org uuid,p_event uuid,p_contact uuid,p_session uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare e public.event_log; origin jsonb; boundary jsonb; current_boundary jsonb; entity_contact uuid; v_suportado boolean; cid uuid; sid uuid; observed jsonb; root_event uuid:=p_event; visited uuid[]:=array[]::uuid[];
begin
 -- O drain faz claim otimista em outra transação; não conserva row lock.
 -- Não travar event_log: advisory contato antecede os locks de conversa/FKs.
 perform public.fn_service_lock(p_org,p_contact);
 loop
 if root_event = any(visited) or cardinality(visited)>=32 then raise exception 'service_origin_cycle' using errcode='PT409'; end if;
 visited:=array_append(visited,root_event);
 boundary:=null;
 entity_contact:=null;
 select * into e from public.event_log where organization_id=p_org and id=root_event;
 if not found then raise exception 'service_event_not_found' using errcode='P0002'; end if;
 if e.event_type='appointment.outcome_confirmed' and e.entity_kind='appointment' then
   select contact_id into entity_contact from public.calendar_appointments where organization_id=p_org and id=e.entity_id and revision=(e.payload->>'appointment_revision')::bigint and status='no_show' and outcome_recorded_at is not null;
 elsif e.event_type='message.received' and e.entity_kind='message' then
   select contact_id,jsonb_build_object('organization_id',organization_id,'contact_id',contact_id,
     'conversation_id',conversation_id,'service_revision',service_revision,'demanda_id',demanda_id,'demanda_revision',demanda_revision)
     into entity_contact,boundary from public.messages where organization_id=p_org and id=e.entity_id and direction='inbound';
 else
   -- O par (tipo, entidade) -> contato vem da MESMA tabela que o carimbo
   -- (`fn_service_event_contact`); se ela nao conhecer o par, segue sendo recusa.
   select f.contact_id, f.suportado into entity_contact, v_suportado
     from public.fn_service_event_contact(p_org,e.event_type,e.entity_kind,e.entity_id) f;
   if not v_suportado then raise exception 'service_event_origin_unsupported' using errcode='PT409'; end if;
 end if;
 if entity_contact is distinct from p_contact or not exists(select 1 from public.contacts where organization_id=p_org and id=p_contact and not is_anonymized and is_merged_into is null) then
   raise exception 'service_scope_mismatch' using errcode='23503'; end if;
 origin:=e.payload->'service_origin';
 if origin->>'kind'='event' then
   if origin->>'organization_id' is distinct from p_org::text or origin->>'contact_id' is distinct from p_contact::text then raise exception 'service_scope_mismatch' using errcode='23503'; end if;
   root_event:=(origin->>'event_id')::uuid;
   if root_event is null then raise exception 'service_stale' using errcode='PT409'; end if;
   continue;
 end if;
 exit;
 end loop;
 if boundary is not null or origin->>'kind'='continuation' then
   boundary:=coalesce(boundary,origin->'boundary');
   select channel_session_id into sid from public.conversations where organization_id=p_org and contact_id=p_contact and id=(boundary->>'conversation_id')::uuid;
   if p_session is not null and p_session is distinct from sid then raise exception 'service_channel_mismatch' using errcode='23503'; end if;
 elsif origin->>'kind'='command' then
   observed:=origin->'observed';
   if observed->>'organization_id' is distinct from p_org::text or observed->>'contact_id' is distinct from p_contact::text then raise exception 'service_scope_mismatch' using errcode='23503'; end if;
   if jsonb_typeof(observed->'destinations')='array' then
     -- 0471: a mensagem enviada já escolheu o número; o padrão do retrato é a conversa
     -- mais recente, e com dois números a continuação sairia pelo outro.
     sid:=coalesce(p_session,
       (select m.channel_session_id from public.messages m where e.event_type='message.sent' and m.organization_id=p_org and m.id=e.entity_id),
       (observed->>'default_session_id')::uuid);
     select item->'observed' into observed from jsonb_array_elements(observed->'destinations') item where item->>'channel_session_id'=sid::text;
   else
     -- Compatibilidade com snapshot anterior: prova somente sua conversa, nunca ausência de outro canal.
     select channel_session_id into sid from public.conversations where organization_id=p_org and contact_id=p_contact and id=(observed->>'conversation_id')::uuid;
     if p_session is not null and p_session is distinct from sid then raise exception 'service_channel_mismatch' using errcode='23503'; end if;
   end if;
 else raise exception 'service_stale' using errcode='PT409'; end if;
 if sid is null then raise exception 'service_stale' using errcode='PT409'; end if;
 if not exists(select 1 from public.channel_sessions where id=sid and organization_id=p_org and archived_at is null) then raise exception 'service_channel_mismatch' using errcode='23503'; end if;
 if boundary is null and observed is null then raise exception 'service_stale' using errcode='PT409'; end if;
 select service_boundary into current_boundary from public.event_service_origins where organization_id=p_org and event_id=root_event and channel_session_id=sid;
 if found then boundary:=current_boundary;
 elsif boundary is null then
   -- PARA UM EVENTO, `absent` E PROCEDENCIA — NAO REIVINDICACAO DE ESTADO.
   --
   -- O CAS de `fn_service_begin` existe para que dois ATORES com a mesma
   -- observacao "ausente" nao ajam os dois: o segundo tem de perder, e o
   -- invariante de `fn_service_begin` guarda isso. Um evento e outra coisa: o
   -- retrato `absent` diz "quando este evento foi EMITIDO nao havia
   -- atendimento", e a resolucao de cada evento ja e idempotente pelo memo
   -- `event_service_origins` logo acima — nao ha corrida a arbitrar aqui.
   --
   -- Sem esta distincao o caminho ORDINARIO morria: um lead criado e depois
   -- movido de etapa gera DOIS eventos, cada um com seu retrato `absent`;
   -- resolver o primeiro cria a conversa e o segundo levantava 40001 — que
   -- `serviceForEvent` engole como `stale_origin`, entao o follow-up de etapa
   -- simplesmente nao nascia, sem erro em lugar nenhum.
   --
   -- Zerar `observed` so quando a conversa JA existe mantem o CAS de pe para o
   -- retrato que descreve uma fronteira concreta (esse continua sendo conferido
   -- contra a vigente) e para todo chamador direto de `fn_service_begin`.
   if observed->>'absent' = 'true' and exists(
        select 1 from public.conversations
         where organization_id=p_org and contact_id=p_contact
           and channel_session_id=sid and not is_group) then
     observed:=null;
   end if;
   boundary:=public.fn_service_begin(p_org,p_contact,sid,observed) - 'status' - 'demanda_fechada_em' - 'service_started_at';
 end if;
 if boundary->>'organization_id' is distinct from p_org::text or boundary->>'contact_id' is distinct from p_contact::text then
   raise exception 'service_scope_mismatch' using errcode='23503'; end if;
 cid:=(boundary->>'conversation_id')::uuid;
 if p_session is not null and not exists(select 1 from public.conversations where organization_id=p_org and id=cid and contact_id=p_contact and channel_session_id=p_session) then
   raise exception 'service_channel_mismatch' using errcode='23503'; end if;
 current_boundary:=public.fn_service_boundary(p_org,cid);
 if current_boundary is null or current_boundary->>'status' in ('closed','resolved','archived')
   or current_boundary->>'demanda_fechada_em' is not null
   or (current_boundary - 'status' - 'demanda_fechada_em' - 'service_started_at') is distinct from boundary then
   raise exception 'service_stale' using errcode='PT409'; end if;
 insert into public.event_service_origins(event_id,channel_session_id,organization_id,service_boundary) values(root_event,sid,p_org,boundary)
 on conflict(event_id,channel_session_id) do nothing;
 return boundary;
end; $$;
revoke all on function public.fn_service_event_origin(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.fn_service_event_origin(uuid,uuid,uuid,uuid) to service_role;
