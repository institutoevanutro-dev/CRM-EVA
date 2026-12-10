-- 0460 — O aviso que o banco escreve cita o caminho que o menu mostra hoje.
--
-- A Central de avisos mostra `agent_inbox_items.body` como está gravado: texto
-- escrito pelo banco não passa pelo dicionário nem pela cerca dos caminhos, que
-- só lê `.ts`/`.tsx`. O PR 740 (09/12/2026) acertou as frases do TypeScript e
-- declarou estes dois avisos como sobra:
--   - "Uma conversa aguarda um responsável" (`fn_routing_unassigned_notice`,
--     0228) mandava a "Configurações → Atendimento". A tela se chama
--     "Distribuição de atendimento", e caminho de menu se escreve com "›". A
--     outra frase da mesma função dizia só "nas Conexões", tela que o menu não
--     mostra: abre pela página de Configurações.
--   - "A pausa antiga de IA por gasto foi desligada" (INSERT da 0159) mandava a
--     "Uso de IA › Orçamento". A tela está em Análise › Assistente em números ›
--     Uso de IA; o que se procura nela é o cartão "Orçamento mensal de IA",
--     botão "Editar limite", opção "Parar a IA".
--
-- Só texto. Nenhuma coluna, constraint, gatilho ou permissão muda.
--
-- (1) A função: o corpo da 0228, com as duas frases trocadas. `create or
--     replace` mantém as permissões; o revoke e o grant vão repetidos para o
--     bloco valer sozinho. No baseline, a primeira definição (bloco da 0228)
--     leva o mesmo corpo: a reaplicação nunca instala o corpo antigo no banco
--     vivo (tests/invariants/reaplicar-o-baseline-nao-abre-janela.test.ts).
-- (2) O que já está gravado: o aviso aberto ou visto ganha o caminho de hoje.
--     O resolvido fica como foi lido. Idempotente: depois da primeira passada
--     nenhuma linha casa com o texto antigo. No baseline, este bloco roda
--     depois do bloco da 0159, cujo INSERT segue igual ao da migration, com o
--     texto antigo: o que ele gravar numa passada é acertado aqui, na mesma
--     passada. Só o corpo muda: atualizar o corpo não dispara gatilho nenhum
--     da tabela (os de data olham o estado; o de anúncio, a criação).
--
-- Medido em tests/invariants/aviso-do-banco-cita-o-caminho-de-hoje.test.ts.

create or replace function public.fn_routing_unassigned_notice(p_org uuid,p_conversation uuid,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.conversations where organization_id=p_org and id=p_conversation and assigned_to_user_id is null
  and status in('open','pending','claimed','ai_handling')) then return;end if;
 insert into public.agent_inbox_items(organization_id,kind,severity,title,body,ref_kind,ref_id)
 values(p_org,'routing_unassigned','warn','Uma conversa aguarda um responsável',
  case when p_reason='invalid_channel' then 'Confira o canal de origem desta conversa em Configurações › Conexões.'
   else 'Confira os responsáveis do canal em Configurações › Distribuição de atendimento e a disponibilidade da equipe. A distribuição continuará tentando.' end,
  'conversation',p_conversation)
 on conflict(organization_id,ref_id,kind) where kind='routing_unassigned'
 do update set status='open',body=excluded.body;
end;
$$;
revoke all on function public.fn_routing_unassigned_notice(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.fn_routing_unassigned_notice(uuid,uuid,text) to service_role;

update public.agent_inbox_items
   set body = replace(replace(body,
         'Configurações → Atendimento', 'Configurações › Distribuição de atendimento'),
         'desta conversa nas Conexões.', 'desta conversa em Configurações › Conexões.')
 where kind = 'routing_unassigned'
   and status <> 'resolved'
   and (body like '%Configurações → Atendimento%' or body like '%desta conversa nas Conexões.%');

update public.agent_inbox_items
   set body = replace(body,
         'use Uso de IA › Orçamento e escolha "Parar a IA ao chegar no limite".',
         'abra Análise › Assistente em números › Uso de IA e, no cartão “Orçamento mensal de IA”, use “Editar limite” e escolha “Parar a IA”.')
 where kind = 'budget_warning'
   and status <> 'resolved'
   and body like '%use Uso de IA › Orçamento e escolha "Parar a IA ao chegar no limite".%';
