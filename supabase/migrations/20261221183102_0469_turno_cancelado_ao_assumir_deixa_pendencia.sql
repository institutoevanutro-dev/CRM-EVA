-- manifest: **A mensagem cujo turno foi cancelado por "Assumir" é respondida quando a conversa volta ao automático** (porte do DeskcommCRM #6249 + #5593).
-- 0469 — o turno cancelado na fila ao assumir deixa pendência.
--
-- `fn_interromper_turnos_ao_assumir` (corpo da 0425) passa a gravar
-- `conversations.metadata.inbound_pendente_na_pausa` quando cancela um
-- `inbound_turn` ainda `pending`, no formato de `marcarPendenciaNaPausa`. A
-- retomada ao devolver lê o marcador; com `resume_on_handback` desligado (padrão)
-- nada muda. Não marca quando houve passagem depois da última mensagem do cliente
-- (`last_handoff_at`) nem quando quem atribui é o próprio turno. Mesma assinatura,
-- mesmo gatilho e mesmos grants; nenhum dado é reescrito. Reaplicável.

create or replace function public.fn_interromper_turnos_ao_assumir()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_contact uuid;
  v_turno uuid;
  v_ultima timestamptz;
begin
  -- Distribuir pelo rodízio não é assumir; o handoff é decisão do próprio turno.
  if new.reason not in ('claim', 'transfer') or new.to_user_id is null then return new; end if;
  -- O evento tem de corresponder ao dono real, na MESMA organização.
  select c.contact_id into v_contact from public.conversations c
   where c.organization_id = new.organization_id and c.id = new.conversation_id
     and c.assigned_to_user_id = new.to_user_id;
  if v_contact is null then return new; end if;
  -- O turno que PEDIU esta atribuição não perde o próprio comando (0425): só
  -- ele é poupado, e só quando quem atribuiu é o runtime (sem pessoa logada).
  -- A marca vem de fn_conversation_assign_pelo_turno, na mesma transação.
  if new.changed_by is null then
    v_turno := nullif(current_setting('app.turno_que_atribui', true), '')::uuid;
  end if;

  -- O fato vem ANTES do update: ele guarda o estado em que o job estava.
  insert into public.event_log (organization_id, event_type, entity_kind, entity_id, payload, status)
  select new.organization_id, 'conversation.autonomous_turn_revoked', 'job', j.id,
         jsonb_build_object('conversation_id', new.conversation_id, 'assignment_event_id', new.id,
                            'motivo', new.reason, 'kind', j.kind, 'status_anterior', j.status),
         'done'
    from public.job_queue j
   where j.organization_id = new.organization_id and j.contact_id = v_contact
     and j.payload->'service_boundary'->>'conversation_id' = new.conversation_id::text
     and j.payload->'service_boundary'->>'organization_id' = new.organization_id::text
     and j.id is distinct from v_turno
     and ((j.kind in ('inbound_turn', 'case_reply_turn') and j.status in ('pending', 'running'))
       or (j.kind = 'followup_turn' and j.status = 'running'));

  -- 0469 (porte do upstream #6249): o turno que ainda esperava na fila morre sem
  -- responder. Deixa na conversa o MESMO marcador do turno pulado pela pausa
  -- (`marcarPendenciaNaPausa`, lib/escalacao/pendencia-na-pausa.ts), e a
  -- devolução ao automático o responde. Vem ANTES do update abaixo, que tira os
  -- turnos de `pending`. `clock_timestamp()`: o marcador só vale se for posterior
  -- à última mensagem, e a desta transação pode ter entrado depois de ela começar.
  select max(m.created_at) into v_ultima from public.messages m
   where m.organization_id = new.organization_id and m.conversation_id = new.conversation_id
     and m.direction = 'inbound' and m.type <> 'reaction';
  update public.conversations c
     set metadata = coalesce(c.metadata, '{}'::jsonb) || jsonb_build_object(
           'inbound_pendente_na_pausa', jsonb_build_object(
             'inbound_message_id', p.payload->>'inbound_message_id',
             'crm_event_id', p.payload->>'crm_event_id',
             'at', clock_timestamp()))
    from (select j.payload
            from public.job_queue j
            join public.messages m on m.organization_id = j.organization_id
             and m.conversation_id = new.conversation_id
             and m.id::text = j.payload->>'inbound_message_id'
           where j.organization_id = new.organization_id and j.contact_id = v_contact
             and j.payload->'service_boundary'->>'conversation_id' = new.conversation_id::text
             and j.payload->'service_boundary'->>'organization_id' = new.organization_id::text
             and j.id is distinct from v_turno
             and j.kind = 'inbound_turn' and j.status = 'pending'
           -- Mais de um na fila: o da mensagem mais nova, que é a que a retomada confere.
           order by m.created_at desc limit 1) p
   where c.organization_id = new.organization_id and c.id = new.conversation_id
     -- A mensagem que CAUSOU a passagem não é pendência: marcada, a IA passaria a
     -- conversa de novo logo depois da devolução. Na dúvida, nada é marcado:
     --  · houve passagem depois da última mensagem do cliente (`last_handoff_at`);
     --  · quem atribui é um turno (`v_turno`).
     and v_turno is null
     and v_ultima is not null
     and (c.last_handoff_at is null or c.last_handoff_at < v_ultima);

  update public.job_queue j
     set status = 'failed', locked_by = null, locked_at = null,
         last_error = 'conversation_command_taken'
   where j.organization_id = new.organization_id and j.contact_id = v_contact
     and j.payload->'service_boundary'->>'conversation_id' = new.conversation_id::text
     and j.payload->'service_boundary'->>'organization_id' = new.organization_id::text
     and j.id is distinct from v_turno
     and j.kind in ('inbound_turn', 'case_reply_turn')
     and j.status in ('pending', 'running');
  return new;
end;
$$;
revoke execute on function public.fn_interromper_turnos_ao_assumir() from public, anon, authenticated, service_role;
