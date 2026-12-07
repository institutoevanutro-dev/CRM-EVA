-- 0457 — A data de resolução do aviso acompanha o estado.
--
-- Ressalva da revisão do PR 703 (Central de avisos): o relatório de dados do
-- titular (LGPD) podia mostrar um aviso "Aberto · Resolvido em…".
--
-- Idempotente: `create or replace function`, `create or replace trigger` e uma
-- cura que não acha mais nada na segunda passada. O mesmo texto vai ao apêndice
-- do baseline.sql (o kit self-host aplica só o baseline).
--
-- A data de resolução do aviso acompanha o estado, para QUALQUER escritor.
--
-- `agent_inbox_items.resolved_at` (migration 0216) era gravada por quem lembrava.
-- Medido em 06/12/2026: uma função do banco (`fn_routing_assignment_changed`) e
-- 8 pontos do TypeScript resolviam sem gravar a data, e outra função
-- (`fn_routing_unassigned_notice`) reabria o aviso `routing_unassigned` com
-- `status='open'` SEM limpar a data.
--
-- Dois leitores dependiam da coluna:
--   - o relatório de dados do titular (LGPD), que escreve "Resolvido em" quando
--     ela está preenchida: o aviso reaberto saía "Aberto · Resolvido em…";
--   - `workers/rag-indexer.ts`, que perguntava "já há aviso aberto para esta
--     fonte?" por `resolved_at is null`: um aviso resolvido sem data impedia
--     para sempre o aviso novo. No mesmo PR ele passa a perguntar pelo estado
--     (`open` ou `ack`), porque a cura daqui não inventa a data que falta.
--
-- Em vez de consertar escritor por escritor (e esperar o próximo esquecer), a
-- regra passa a morar na tabela:
--   - resolvido            -> tem data; quem não disse quando recebe `now()`;
--   - resolvido de novo    -> a primeira data vale (duas abas, dois caminhos);
--   - qualquer outro estado -> sem data.
--
-- Um aviso resolvido que continua resolvido fica com o que tinha: quem já tinha
-- data não a perde, e o aviso antigo, resolvido antes de a coluna existir, não
-- ganha uma data inventada (só a que um escritor mandar de propósito).
--
-- Muda o resultado de dois escritores que já existiam, sem tocar neles:
-- `fn_meet_redact_contact` e o bloco de cura que vem logo depois de
-- `fn_lgpd_anonymize_contact` (reaplicado a cada atualização) gravam
-- `status='resolved', resolved_at=now()` sem olhar o estado. Num aviso que já
-- estava resolvido, a data da resolução era trocada pela da anonimização (ou
-- pela da atualização); agora a primeira data fica.
--
-- Quem escreve o ESTADO está resolvendo; quem escreve SÓ a data está corrigindo.
-- Por isso são dois gatilhos sobre a mesma função. O do estado aplica a regra
-- inteira. O da data só age quando o aviso não está resolvido, onde a data não
-- pode existir; num aviso resolvido, o `update` só da data é obedecido: é a
-- correção feita de propósito, e um gatilho que a engolisse calado seria armadilha.
create or replace function public.fn_agent_inbox_resolved_at()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from 'resolved' then
    new.resolved_at := null;
    return new;
  end if;
  -- `old` só existe no UPDATE: o INSERT nunca chega a lê-lo.
  if tg_op = 'UPDATE' then
    if old.status = 'resolved' then
      -- escreveu o estado num aviso já resolvido: a primeira data vale; sem data,
      -- só a que o escritor mandar
      new.resolved_at := coalesce(old.resolved_at, new.resolved_at);
      return new;
    end if;
  end if;
  new.resolved_at := coalesce(new.resolved_at, now());
  return new;
end;
$$;
-- Função de gatilho, sem `security definer`: ninguém a chama, e disparar um
-- gatilho não pede EXECUTE a quem escreve na tabela.
revoke execute on function public.fn_agent_inbox_resolved_at() from public, anon, authenticated;

-- Quem escreve o estado (insert, update, `on conflict do update`): a regra inteira.
create or replace trigger trg_agent_inbox_resolved_at
  before insert or update of status on public.agent_inbox_items
  for each row execute function public.fn_agent_inbox_resolved_at();

-- Quem escreve só a data: fora do resolvido ela não pode existir, e a função a limpa.
create or replace trigger trg_agent_inbox_resolved_at_so_a_data
  before update of resolved_at on public.agent_inbox_items
  for each row when (new.status is distinct from 'resolved')
  execute function public.fn_agent_inbox_resolved_at();

-- Cura do que já estava contraditório: aberto (ou visto) com data de resolução.
-- Resolvido sem data fica como está: não há de onde tirar a data verdadeira.
update public.agent_inbox_items
   set resolved_at = null
 where status <> 'resolved'
   and resolved_at is not null;
