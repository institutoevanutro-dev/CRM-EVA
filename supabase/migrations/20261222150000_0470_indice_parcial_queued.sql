-- 0470 — índice parcial da mensagem `queued` de saída (R5 da revisão do #774).
--
-- O `recover-stuck-messages` (1×/min) e o vigia (`redriveQueued`) leem
-- `messages` por `direction='outbound' and status='queued'`. Sem índice, cada
-- rodada varre a tabela inteira; o predicado parcial deixa o índice do tamanho
-- da fila, que é quase sempre vazia. Só importa em instalação grande.
-- Idempotente; nenhum dado muda.
create index if not exists idx_messages_outbound_queued
  on public.messages (organization_id, updated_at)
  where direction = 'outbound' and status = 'queued';
