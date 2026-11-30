-- 0445 — item da biblioteca de mídias fora da conversa da IA.
--
-- O turno do agente põe no prompt as mídias prontas da biblioteca (até um
-- limite, em ordem de título) e só deixa a ferramenta send_media mandar as que
-- estão nessa lista. Uma biblioteca pode guardar itens que NÃO são para a IA
-- escolher (ex.: imagens que só um fluxo de follow-up ou uma resposta rápida
-- manda). Sem um critério explícito, eles disputavam as vagas do limite e
-- empurravam para fora, sem aviso, itens que eram para a conversa.
--
-- `offered_to_ai = false` tira o item do prompt e da send_media; fluxos e
-- respostas rápidas continuam podendo mandá-lo. Padrão `true`: nada muda para
-- quem já tem biblioteca.
alter table public.media_library_items
  add column if not exists offered_to_ai boolean not null default true;

comment on column public.media_library_items.offered_to_ai is
  'false = a IA não vê nem manda este item na conversa (prompt e send_media); fluxos e respostas rápidas continuam podendo usá-lo. Migration 0445.';
