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

-- ---- 3. a tarefa sabe de onde veio; a unicidade é a idempotência ----
alter table public.crm_tasks
  add column if not exists case_id uuid references public.agent_cases(id) on delete set null,
  add column if not exists aviso_id uuid references public.agent_inbox_items(id) on delete set null;
create unique index if not exists crm_tasks_case_id_unico
  on public.crm_tasks (case_id) where case_id is not null;
create unique index if not exists crm_tasks_aviso_id_unico
  on public.crm_tasks (aviso_id) where aviso_id is not null;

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

do $janela$ begin
revoke all on public.responsaveis_por_assunto from public, anon, authenticated;
grant select on public.responsaveis_por_assunto to authenticated;
grant all on public.responsaveis_por_assunto to service_role;
end $janela$;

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
  add constraint avisos_ao_responsavel_status_check check (status in ('pendente', 'enviado', 'sem_whatsapp', 'falhou'));
create index if not exists avisos_ao_responsavel_pendentes
  on public.avisos_ao_responsavel (proxima_tentativa_em) where status = 'pendente';
create index if not exists avisos_ao_responsavel_tarefa
  on public.avisos_ao_responsavel (tarefa_id) where tarefa_id is not null;
create index if not exists avisos_ao_responsavel_handoff_por_conversa
  on public.avisos_ao_responsavel (organization_id, conversation_id) where origem = 'handoff';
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

do $janela$ begin
revoke all on public.avisos_ao_responsavel from public, anon, authenticated;
grant select on public.avisos_ao_responsavel to authenticated;
grant all on public.avisos_ao_responsavel to service_role;
end $janela$;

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

-- ---- 7. "Avisar a equipe" do follow-up deixou de existir ----
-- O que ficou aberto na Central é resolvido uma vez. Reaplicar não acha linha:
-- o código novo não cria mais este kind.
update public.agent_inbox_items
   set status = 'resolved', resolved_at = now()
 where kind = 'followup_notify_team'
   and status in ('open', 'ack');

notify pgrst, 'reload schema';
