-- 0461 — a devolução por prazo vencido é uma transação só, e enxerga a resposta em voo.
--
-- Porte de melgarafael/DeskcommCRM #6077 (migration 9698 lá), na forma do fork.
--
-- O envio pela tela grava a mensagem em `messages` antes de chamar o canal e só
-- depois carimba `conversations.last_outbound_at`; o eco do celular faz o mesmo.
-- Nesse intervalo o cron `handoff-devolucao` via a conversa como parada e a
-- devolvia à IA, com ou sem dono.
--
-- Por que não só um `exists` na 0436: ela só atende a conversa COM dono. A
-- conversa sem dono era devolvida por um UPDATE do app, que não olha `messages`.
-- E com dono a devolução eram duas escritas: uma resposta entre soltar o dono e
-- entregar à IA passava; recusar só a segunda deixaria a conversa sem ninguém.
--
-- `fn_conversation_return_to_ai` trava a linha, confere dono (nulo é uma
-- precondição), status e os três relógios, reconfere em `messages` que não há
-- fala da equipe depois do corte e só então solta o dono
-- (`fn_conversation_release_if_idle`, 0436) e devolve o comando, tudo na MESMA
-- transação. Grava só a chave `ia_retomada` de `metadata` (a marca chega pronta
-- do app, `marcaDeRetomada`); antes o app regravava a coluna inteira a partir da
-- leitura. A conversa encerrada depois da varredura deixa de ser devolvida.
--
-- Devolve `true` quando devolveu e `false` quando a conversa mudou. Security
-- invoker, EXECUTE só para `service_role`. Nenhuma tabela, coluna ou dado muda.

create or replace function public.fn_conversation_return_to_ai(
  p_organization_id uuid,
  p_conversation_id uuid,
  p_expected_assignee uuid,
  p_sem_sinal_humano_desde timestamptz,
  p_retomada jsonb
) returns boolean
language plpgsql
set search_path = public
as $$
begin
  -- O que a varredura decidiu tem de valer AGORA: mesmo dono (nulo é uma
  -- precondição), conversa não encerrada e nenhum sinal humano depois do corte.
  perform 1
    from public.conversations
   where id = p_conversation_id
     and organization_id = p_organization_id
     and assigned_to_user_id is not distinct from p_expected_assignee
     and status in ('open', 'pending', 'claimed', 'ai_handling')
     and coalesce(last_handoff_at, '-infinity') <= p_sem_sinal_humano_desde
     and coalesce(assigned_at, '-infinity') <= p_sem_sinal_humano_desde
     and coalesce(last_outbound_at, '-infinity') <= p_sem_sinal_humano_desde
   for no key update;
  if not found then
    return false;
  end if;

  -- A resposta em voo: a linha em `messages` nasce antes do envio ao canal, e o
  -- carimbo na conversa só vem depois dele. "Da equipe" é a régua do fork
  -- (`SQL_FALA_DA_EQUIPE`, lib/escalacao/fala-da-equipe.ts), sem reação, aviso
  -- de sistema e histórico importado, que não movem o relógio da devolução.
  if exists (
    select 1
      from public.messages m
     where m.organization_id = p_organization_id
       and m.conversation_id = p_conversation_id
       and m.direction = 'outbound'
       and m.sent_via in ('crm', 'user', 'external_device')
       and coalesce(m.metadata ->> 'eco_de_envio_nosso', '') <> 'true'
       and m.type not in ('reaction', 'system')
       and coalesce(m.metadata ->> 'importada_do_historico', '') <> 'true'
       and m.created_at > p_sem_sinal_humano_desde
  ) then
    return false;
  end if;

  if p_expected_assignee is not null and not public.fn_conversation_release_if_idle(
    p_organization_id, p_conversation_id, p_expected_assignee, p_sem_sinal_humano_desde) then
    return false;
  end if;

  update public.conversations
     set assignee_kind = 'ai',
         status = 'ai_handling',
         status_changed_at = now(),
         bot_silenced_until = null,
         last_handoff_at = null,
         last_handoff_reason = null,
         -- Só a chave desta regra. As outras são de outros módulos.
         metadata = case when jsonb_typeof(metadata) = 'object' then metadata else '{}'::jsonb end
                    || jsonb_build_object('ia_retomada', p_retomada)
   where id = p_conversation_id
     and organization_id = p_organization_id;
  return true;
end;
$$;

revoke execute on function public.fn_conversation_return_to_ai(uuid, uuid, uuid, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.fn_conversation_return_to_ai(uuid, uuid, uuid, timestamptz, jsonb)
  to service_role;

notify pgrst, 'reload schema';
