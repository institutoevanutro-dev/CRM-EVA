-- 0453: Entregar a conversa a alguém não a marca como lida.
--
-- Pedido do dono do produto (04/12/2026), na sequência da 5.57.6 (PR 669, a
-- conversa que a IA atendeu continua não lida). Ficou uma pergunta de fora:
-- quando o rodízio, o handoff da IA, uma transferência ou o "Assumir" entregam a
-- conversa a alguém, `fn_conversation_assign` gravava
-- `unread_count_for_assignee = 0`. A pessoa recebia a conversa já "lida", sem
-- ter visto nada. Decisão: manter como não lida. Só zeram as não lidas:
--   · abrir a conversa (`mark-read`, `markConversationReadHandler`);
--   · responder como pessoa pelo CRM (`sendMessageHandler`, ator `user`);
--   · o envio do rascunho aprovado (`fn_reply_record_receipt`: a pessoa aprovou);
--   · responder pelo celular (`fn_mark_conversation_message`, saída).
--
-- Os dois caminhos de ATRIBUIÇÃO que zeravam, e que deixam de zerar:
--   1. `fn_conversation_assign` — a porta única de claim, transfer, release,
--      routing (rodízio, rodízio por canal e devolução ao rodízio) e handoff.
--      As rotas (`claim`, `transfer`, `release`, `pause-ai` e o atalho
--      `PATCH status=claimed`), o worker do rodízio, o MCP, a retomada da
--      escalação e o turno da IA (`fn_conversation_assign_pelo_turno`) passam
--      por ela.
--   2. `fn_routing_member_revoked` — a revogação de um membro devolve as
--      conversas dele à fila (0346).
--
-- Corpos iguais aos vigentes (0319 e 0346), sem a linha que zerava. Assinatura,
-- `security definer`, `search_path` e grants preservados; os revokes repetem os
-- das duas origens (regra 9 da doutrina de migrations). Nenhum dado muda: o
-- contador de quem já recebeu a conversa zerado continua zerado.

CREATE OR REPLACE FUNCTION public.fn_conversation_assign(p_organization_id uuid, p_conversation_id uuid, p_to_user_id uuid, p_reason text, p_expected_assignee uuid DEFAULT NULL::uuid, p_enforce_expected boolean DEFAULT false)
 RETURNS SETOF conversations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_from uuid;
  v_conv public.conversations%rowtype;
begin
  if not public.fn_support_write_allowed(p_organization_id) then raise exception 'support_readonly' using errcode='42501'; end if;
  if auth.uid() is not null
     and not public.fn_role_at_least(p_organization_id, 'agent') then
    raise exception 'caller_not_authorized_for_org'
      using hint = 'caller must be an active agent+ member of the organization';
  end if;

  if p_to_user_id is not null then
    if coalesce(public.fn_member_role_in_org(p_to_user_id, p_organization_id), 'none')
         not in ('agent','manager','admin') then
      raise exception 'assignee_not_eligible_member'
        using hint = 'target must be an active agent+ member of the organization';
    end if;
  end if;

  select assigned_to_user_id into v_from
    from public.conversations
   where id = p_conversation_id
     and organization_id = p_organization_id
   for no key update;

  if not found then
    return;
  end if;

  -- (0319) QUEM CHAMA PELA SESSÃO TEM DE VER A CONVERSA COMO ELA ESTÁ. A regra é
  -- a mesma da tela (`conversations_select`): o dono atual é o que decide. Zero
  -- linhas, igual a "conversa não encontrada": a função não confirma a
  -- existência dela para quem não a enxerga. O servidor (roteador, MCP, motor),
  -- sem `auth.uid()`, não passa por esta pergunta.
  if auth.uid() is not null
     and not public.fn_can_view_conversation(p_organization_id, v_from) then
    return;
  end if;

  if p_enforce_expected and v_from is distinct from p_expected_assignee then
    return;
  end if;

  update public.conversations
     set assigned_to_user_id = p_to_user_id,
         -- Desnormalizado JUNTO com o dono, na mesma transação: nunca existe
         -- uma janela em que id e nome discordam. NULL junto com o id quando
         -- a atribuição é removida (release) — nunca sobra um nome órfão de
         -- dono nenhum. Lido de auth.users porque quem chama esta função
         -- (RPC) não necessariamente tem acesso ao Admin API — a definer
         -- resolve por dentro.
         assigned_to_user_name = case
           when p_to_user_id is null then null
           else (select raw_user_meta_data ->> 'full_name' from auth.users where id = p_to_user_id)
         end,
         assigned_at = case when p_to_user_id is null then null else now() end,
         assignee_kind = case when p_to_user_id is null then null else 'user' end,
         status = case when p_to_user_id is null then 'open' else 'claimed' end,
         status_changed_at = now(),
         -- (0453) ENTREGAR NÃO É LER. Rodízio, transferência, handoff, assumir e
         -- soltar não tocam nas não lidas: quem zera é abrir a conversa
         -- (`mark-read`) ou responder como pessoa (`sendMessageHandler`).
         bot_silenced_until = case
           when p_reason = 'routing'  then bot_silenced_until
           when p_to_user_id is null  then (case when last_handoff_at is null
                                                 then null
                                                 else bot_silenced_until end)
           else 'infinity'::timestamptz
         end,
         updated_at = now()
   where id = p_conversation_id
   returning * into v_conv;

  insert into public.conversation_assignment_events
    (organization_id, conversation_id, from_user_id, to_user_id, changed_by, reason)
  values
    (p_organization_id, p_conversation_id, v_from, p_to_user_id, auth.uid(), p_reason);

  return next v_conv;
end;
$function$;
revoke execute on function public.fn_conversation_assign(uuid, uuid, uuid, text, uuid, boolean) from public, anon;
grant execute on function public.fn_conversation_assign(uuid, uuid, uuid, text, uuid, boolean)
  to authenticated, service_role;

create or replace function public.fn_routing_member_revoked()
returns trigger language plpgsql security definer set search_path=public as $$
declare
 v_conv record;
begin
 if new.revoked_at is not null or new.role not in('agent','manager','admin') then
  delete from public.channel_routing_responsibles where organization_id=new.organization_id and user_id=new.user_id;

  for v_conv in
    select id from public.conversations
     where organization_id=new.organization_id
       and assigned_to_user_id=new.user_id
       and status in('open','pending','claimed','ai_handling')
     order by id
  loop
    update public.conversations
       set assigned_to_user_id=null,
           assigned_to_user_name=null,
           assigned_at=null,
           assignee_kind=null,
           status='open',
           status_changed_at=now(),
           -- (0453) Soltar não é ler: as não lidas ficam para quem pegar a conversa.
           -- Mesma regra do release de fn_conversation_assign: a conversa que a IA
           -- passou a um humano (last_handoff_at) continua com a IA calada.
           bot_silenced_until=case when last_handoff_at is null then null else bot_silenced_until end,
           updated_at=now()
     where id=v_conv.id;

    insert into public.conversation_assignment_events
      (organization_id,conversation_id,from_user_id,to_user_id,changed_by,reason)
    values
      (new.organization_id,v_conv.id,new.user_id,null,auth.uid(),'member_revoked');
  end loop;
 end if;
 perform public.fn_wake_channel_routing(new.organization_id);
 return new;
end;
$$;
revoke all on function public.fn_routing_member_revoked() from public,anon,authenticated;
