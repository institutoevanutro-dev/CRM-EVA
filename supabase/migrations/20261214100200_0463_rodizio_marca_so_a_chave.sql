-- 0463 — a marca da devolução ao rodízio nasce na transação que solta o dono.
--
-- Porte de melgarafael/DeskcommCRM #6041 (migration 9692 lá), na forma do fork.
--
-- O cron `rodizio-devolucao` marcava a conversa regravando
-- `conversations.metadata` INTEIRO a partir da cópia lida no começo da
-- varredura, e desfazia a marca do mesmo jeito quando a devolução não
-- acontecia. O que outro processo gravou na coluna depois daquela leitura era
-- apagado, e o que a anonimização apagou voltava.
--
-- `fn_conversation_return_to_routing` chama
-- `fn_conversation_release_if_unanswered` (0462), que trava a linha e confere
-- dono, entrega e resposta humana, e grava só a chave `devolucao_ao_rodizio`,
-- na MESMA transação: sem devolução não há marca, e não há marca a desfazer. O
-- pedido de rodízio que o release dispara (`trg_routing_assignment_changed`)
-- entra no mesmo commit que a marca, então o `routing-worker` nunca o vê sem a
-- exclusão de 24 h.
--
-- Por que um invólucro e não um parâmetro novo na 0462: outra lista de
-- argumentos criaria uma sobrecarga ao lado da função de 4 argumentos.
--
-- A marca chega pronta do app (`registrarDevolucaoAoRodizio`), que segue dono da
-- regra. Ela é calculada da cópia da varredura, e isso é seguro para ESTA chave:
-- só este cron a escreve, e só quando solta o dono. Se outra rodada tivesse
-- soltado antes, o dono ou `assigned_at` já não confeririam.
--
-- Diferença do original: lá a função também confere o modo "IA com dono"
-- (`metadata.ai_com_dono`), que este fork não tem; a conferência não veio.
--
-- Devolve `true` quando soltou e marcou, e `false` quando a conversa mudou.
-- Security invoker, EXECUTE só para `service_role`. Nenhuma tabela, coluna ou
-- dado muda.

create or replace function public.fn_conversation_return_to_routing(
  p_organization_id uuid,
  p_conversation_id uuid,
  p_expected_assignee uuid,
  p_entregue_em timestamptz,
  p_marca jsonb
) returns boolean
language plpgsql
set search_path = public
as $$
begin
  -- Dono, entrega e resposta humana conferidos sob o lock da linha (0462).
  if not public.fn_conversation_release_if_unanswered(
    p_organization_id, p_conversation_id, p_expected_assignee, p_entregue_em) then
    return false;
  end if;

  -- Só a chave desta regra. As outras são de outros módulos.
  update public.conversations
     set metadata = case when jsonb_typeof(metadata) = 'object' then metadata else '{}'::jsonb end
                    || jsonb_build_object('devolucao_ao_rodizio', p_marca)
   where id = p_conversation_id
     and organization_id = p_organization_id;
  return true;
end;
$$;

revoke execute on function public.fn_conversation_return_to_routing(uuid, uuid, uuid, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.fn_conversation_return_to_routing(uuid, uuid, uuid, timestamptz, jsonb)
  to service_role;

notify pgrst, 'reload schema';
