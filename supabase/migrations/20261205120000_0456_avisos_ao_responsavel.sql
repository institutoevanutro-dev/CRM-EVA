-- 0456 — Avisos ao responsável pelo WhatsApp.
--
-- Spec: docs/superpowers/specs/2026-12-05-avisos-ao-responsavel-design.md
-- Plano: docs/superpowers/plans/2026-12-05-avisos-ao-responsavel.md
--
-- O caso aberto pela IA, o pedido de atendente e o lembrete de caso parado
-- passam a ter DONO: uma pessoa escolhida por assunto recebe uma tarefa e um
-- WhatsApp pelo número da clínica. A Central fica só com o que não foi entregue.
--
-- Idempotente: `if not exists`, `drop ... if exists` antes de `add constraint`,
-- policy só recriada quando diverge, `create or replace`. O mesmo texto vai ao
-- apêndice do baseline.sql (o kit self-host aplica só o baseline).

-- ---- 1. o WhatsApp de aviso da pessoa NESTA organização ----
alter table public.user_organizations
  add column if not exists whatsapp_avisos text;
alter table public.user_organizations
  drop constraint if exists user_organizations_whatsapp_avisos_digitos,
  add constraint user_organizations_whatsapp_avisos_digitos
    check (whatsapp_avisos is null or whatsapp_avisos ~ '^[0-9]{10,15}$');
comment on column public.user_organizations.whatsapp_avisos is
  'Celular que recebe os avisos de atendimento, só dígitos com DDI (ex.: 5527990002201). A ingestão do WhatsApp ignora este número. Migration 0456.';

-- ---- 2. quem ficou com o caso ----
alter table public.agent_cases
  add column if not exists responsavel_user_id uuid references auth.users(id) on delete set null;
comment on column public.agent_cases.responsavel_user_id is
  'Quem recebeu o caso (dono do assunto ou responsável padrão). Nulo = ninguém configurado. Migration 0456.';
create index if not exists agent_cases_responsavel_idx
  on public.agent_cases (responsavel_user_id);

-- ---- 3. a tarefa sabe de onde veio; a unicidade é a idempotência ----
alter table public.crm_tasks
  add column if not exists case_id uuid references public.agent_cases(id) on delete set null,
  add column if not exists aviso_id uuid references public.agent_inbox_items(id) on delete set null;
create unique index if not exists crm_tasks_case_id_unico
  on public.crm_tasks (case_id) where case_id is not null;
create unique index if not exists crm_tasks_aviso_id_unico
  on public.crm_tasks (aviso_id) where aviso_id is not null;
comment on column public.crm_tasks.aviso_id is
  'item da Central (agent_inbox_items) que originou a tarefa do handoff — não é avisos_ao_responsavel';

-- Só o serviço grava os vínculos: a sessão (PostgREST) cria e edita tarefa, mas
-- não pode pendurá-la num caso ou num aviso, nem trocar o vínculo — a unicidade
-- é a idempotência do servidor. Mesmo molde da 0446 (security invoker).
create or replace function public.fn_crm_tasks_vinculo_so_do_servico()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
begin
  -- `current_user` é o papel que executa a instrução (security invoker): a
  -- sessão do PostgREST é `authenticated`; o service role, as funções
  -- `security definer` e a ação `on delete set null` das FKs passam.
  if current_user in ('anon', 'authenticated')
     and (
       (tg_op = 'INSERT' and (new.case_id, new.aviso_id) is distinct from (null::uuid, null::uuid))
       or (tg_op = 'UPDATE' and (new.case_id, new.aviso_id) is distinct from (old.case_id, old.aviso_id))
     ) then
    raise exception 'crm_tasks_vinculo_so_do_servico' using errcode = '42501';
  end if;
  return new;
end
$fn$;

-- Função nova em `public` nasce EXPOSTA — as DUAS origens de EXECUTE (CLAUDE.md).
revoke execute on function public.fn_crm_tasks_vinculo_so_do_servico() from public, anon, authenticated;
grant execute on function public.fn_crm_tasks_vinculo_so_do_servico() to service_role;

create or replace trigger trg_crm_tasks_vinculo_so_do_servico
  before insert or update on public.crm_tasks
  for each row execute function public.fn_crm_tasks_vinculo_so_do_servico();

-- ---- 4. quem resolve cada assunto ('padrao' = responsável padrão) ----
create table if not exists public.responsaveis_por_assunto (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Vocabulário aberto, sem CHECK (como agent_cases.kind): chaves de TIPOS_DE_CASO + 'padrao'.
  assunto text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint responsaveis_por_assunto_unico unique (organization_id, assunto)
);
alter table public.responsaveis_por_assunto enable row level security;

-- Só leitura, como a de job_queue: policy ALL só-tenancy em tabela nova reprova
-- rbac-config-ia-canais.test.ts, e quem escreve aqui é o servidor (service_role).
do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'responsaveis_por_assunto' and policyname = 'tenant_isolation_responsaveis_por_assunto_select'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = '09d682226978b5d533d1ce157ece22a5') then
drop policy if exists tenant_isolation_responsaveis_por_assunto_select on public.responsaveis_por_assunto;
create policy tenant_isolation_responsaveis_por_assunto_select on public.responsaveis_por_assunto
  for select to authenticated
  using (organization_id in (select public.fn_user_org_ids()));
end if;
end $politica$;
-- A restritiva do segundo fator nasce aqui também: o laço da 0301 só cobre tabela
-- que JÁ tem policy permissiva, e numa instalação nova a desta tabela nasce depois dele.
do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'responsaveis_por_assunto' and policyname = 'mfa_provada'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = 'ab0fa06ce55c36b1e73a0bcdeb77ed4f') then
drop policy if exists mfa_provada on public.responsaveis_por_assunto;
create policy mfa_provada on public.responsaveis_por_assunto as restrictive for all to authenticated
  using ((select public.fn_session_mfa_proven())) with check ((select public.fn_session_mfa_proven()));
end if;
end $politica$;

do $janela$ begin
revoke all on public.responsaveis_por_assunto from public, anon, authenticated;
grant select on public.responsaveis_por_assunto to authenticated;
grant all on public.responsaveis_por_assunto to service_role;
end $janela$;

create or replace trigger trg_responsaveis_por_assunto_updated_at
  before update on public.responsaveis_por_assunto
  for each row execute function public.fn_set_updated_at();

-- ---- 5. a fila de saída e o registro do que foi entregue a quem ----
-- O TEXTO da mensagem não é guardado: é remontado no envio, para a anonimização
-- valer também para o que ainda espera a janela. `erro` guarda só código.
create table if not exists public.avisos_ao_responsavel (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  origem text not null,
  origem_id uuid not null,
  responsavel_user_id uuid references auth.users(id) on delete set null,
  tarefa_id uuid references public.crm_tasks(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  status text not null default 'pendente',
  tentativas smallint not null default 0,
  -- Agenda a espera da janela / a nova tentativa, e reserva por 10 min contra envio duplo.
  proxima_tentativa_em timestamptz not null default now(),
  enviado_em timestamptz,
  erro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint avisos_ao_responsavel_origem_unica unique (organization_id, origem, origem_id)
);
alter table public.avisos_ao_responsavel
  drop constraint if exists avisos_ao_responsavel_origem_check,
  add constraint avisos_ao_responsavel_origem_check check (origem in ('caso', 'handoff', 'lembrete')),
  drop constraint if exists avisos_ao_responsavel_status_check,
  add constraint avisos_ao_responsavel_status_check check (status in ('pendente', 'enviado', 'sem_whatsapp', 'falhou')),
  drop constraint if exists avisos_ao_responsavel_erro_codigo,
  add constraint avisos_ao_responsavel_erro_codigo check (erro is null or erro ~ '^[a-z0-9_.:-]{1,64}$');
create index if not exists avisos_ao_responsavel_pendentes
  on public.avisos_ao_responsavel (proxima_tentativa_em) where status = 'pendente';
create index if not exists avisos_ao_responsavel_tarefa
  on public.avisos_ao_responsavel (tarefa_id) where tarefa_id is not null;
-- Completo, não parcial: serve ao `on delete set null` de conversations e à
-- busca do handoff por conversa (conversation_id já é seletivo o bastante).
create index if not exists avisos_ao_responsavel_conversa
  on public.avisos_ao_responsavel (conversation_id);
create index if not exists avisos_ao_responsavel_responsavel
  on public.avisos_ao_responsavel (responsavel_user_id);
alter table public.avisos_ao_responsavel enable row level security;

-- Só leitura, como a de job_queue: policy ALL só-tenancy em tabela nova reprova
-- rbac-config-ia-canais.test.ts, e quem escreve aqui é o servidor (service_role).
do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'avisos_ao_responsavel' and policyname = 'tenant_isolation_avisos_ao_responsavel_select'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = '09d682226978b5d533d1ce157ece22a5') then
drop policy if exists tenant_isolation_avisos_ao_responsavel_select on public.avisos_ao_responsavel;
create policy tenant_isolation_avisos_ao_responsavel_select on public.avisos_ao_responsavel
  for select to authenticated
  using (organization_id in (select public.fn_user_org_ids()));
end if;
end $politica$;
-- A restritiva do segundo fator nasce aqui também: o laço da 0301 só cobre tabela
-- que JÁ tem policy permissiva, e numa instalação nova a desta tabela nasce depois dele.
do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'avisos_ao_responsavel' and policyname = 'mfa_provada'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = 'ab0fa06ce55c36b1e73a0bcdeb77ed4f') then
drop policy if exists mfa_provada on public.avisos_ao_responsavel;
create policy mfa_provada on public.avisos_ao_responsavel as restrictive for all to authenticated
  using ((select public.fn_session_mfa_proven())) with check ((select public.fn_session_mfa_proven()));
end if;
end $politica$;

do $janela$ begin
revoke all on public.avisos_ao_responsavel from public, anon, authenticated;
grant select on public.avisos_ao_responsavel to authenticated;
grant all on public.avisos_ao_responsavel to service_role;
end $janela$;

create or replace trigger trg_avisos_ao_responsavel_updated_at
  before update on public.avisos_ao_responsavel
  for each row execute function public.fn_set_updated_at();

-- ---- 6. LGPD: o título da tarefa acompanha o título do caso ----
-- crm_tasks está fora da cascata de anonimização; agent_cases.title está dentro.
-- AFTER + return null: não altera a linha do caso. Nenhum HTTP.
create or replace function public.fn_tarefa_acompanha_titulo_do_caso()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.crm_tasks
     set title = new.title
   where organization_id = new.organization_id
     and case_id = new.id
     and title is distinct from new.title;
  return null;
end;
$$;

alter function public.fn_tarefa_acompanha_titulo_do_caso() owner to postgres;

-- As DUAS origens de EXECUTE (doutrina de migrations, item 9). Função de
-- gatilho: ninguém a chama pela REST, então não há `grant` a ninguém.
revoke execute on function public.fn_tarefa_acompanha_titulo_do_caso() from public, anon, authenticated;

create or replace trigger trg_tarefa_acompanha_titulo_do_caso
  after update of title on public.agent_cases
  for each row
  when (old.title is distinct from new.title)
  execute function public.fn_tarefa_acompanha_titulo_do_caso();

-- Excluir o caso (chega por cascata da exclusão do contato) não deixa o título
-- dele na tarefa. BEFORE: a ação `set null` da FK é um gatilho AFTER que roda
-- antes de qualquer AFTER nosso, e depois dela a tarefa já não aponta o caso.
create or replace function public.fn_tarefa_do_caso_excluido()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.crm_tasks
     set title = 'Atendimento excluído'
   where organization_id = old.organization_id
     and case_id = old.id
     and title is distinct from 'Atendimento excluído';
  return old;
end;
$$;

alter function public.fn_tarefa_do_caso_excluido() owner to postgres;

revoke execute on function public.fn_tarefa_do_caso_excluido() from public, anon, authenticated;

create or replace trigger trg_tarefa_do_caso_excluido
  before delete on public.agent_cases
  for each row
  execute function public.fn_tarefa_do_caso_excluido();

-- ---- 7. "Avisar a equipe" do follow-up deixou de existir ----
-- O que ficou aberto na Central é resolvido uma vez. Reaplicar não acha linha:
-- o código novo não cria mais este kind.
update public.agent_inbox_items
   set status = 'resolved', resolved_at = now()
 where kind = 'followup_notify_team'
   and status in ('open', 'ack');

notify pgrst, 'reload schema';
