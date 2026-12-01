-- 0449: o escopo de leitura do negócio é avaliado UMA VEZ por consulta.
--
-- Porte do DeskcommCRM original, migration 9313 de lá (issue #4323), no molde
-- da 0420 deste fork, que fez o mesmo para `conversations`.
--
-- O defeito, medido numa clínica em 01/12/2026 (Postgres 17, como usuário
-- administrador da organização, sem ser admin de plataforma):
--
--   tabela                  linhas   count(*)   por linha
--   conversations            1.828      5 ms       3 µs   <- já usa o escopo (0420)
--   crm_leads                1.472    228 ms     155 µs
--   crm_lead_activities        731    204 ms     279 µs
--   crm_tasks                   41      9 ms     217 µs
--
-- A policy `crm_leads_select` chamava `fn_can_view_lead(organization_id,
-- owner_user_id)` em TODA linha candidata. A função é `stable security definer
-- set search_path = public`, o Postgres não a inlina, e dentro dela rodam
-- `fn_is_platform_admin()` e `fn_user_role_in_org()` a cada linha. As filhas
-- repetiam o custo dentro de um `EXISTS` sobre `crm_leads`, que por sua vez
-- passava pela policy do negócio: duas chamadas por linha.
--
-- Na tela isso era o relatório de Atividades estourando os 8 s do
-- `statement_timeout`, o Radar somando uma dezena de consultas de 0,3 a 0,7 s e
-- o funil lento para quem tem muitos negócios.
--
-- O conserto: `fn_lead_scope()` resolve, por organização do usuário, se ele vê a
-- organização inteira (`org_wide_read`) e se vê a fila sem responsável
-- (`sees_unassigned`). A policy compara a LINHA com esse conjunto, calculado uma
-- vez por consulta (hashed SubPlan), sem nenhuma chamada de função por linha.
--
-- ═══ VISIBILIDADE IDÊNTICA (a policy não afrouxa nem aperta) ═══
--
-- A escada de `fn_can_view_lead` é preservada degrau por degrau:
--
--   1. admin de plataforma ⇒ tudo (primeira disjunção, um InitPlan);
--   2. não é membro da organização ⇒ nada. O conjunto só traz organizações em
--      que o papel NÃO é nulo (vínculo não revogado, ou a organização da sessão
--      de suporte ativa). É por isso que o `and organization_id in (...)`
--      acompanha o ramo do responsável: sem ele, um negócio de organização
--      alheia atribuído ao usuário vazaria;
--   3. `provider` ⇒ só o negócio atribuído a ele. É A DIFERENÇA DESTE FORK para
--      o original: o profissional nunca entra em `org_wide_read` nem em
--      `sees_unassigned`, nem com `visibility_mode = 'all'`;
--   4. viewer/manager/admin ⇒ a organização inteira;
--   5. responsável = `auth.uid()` ⇒ vê;
--   6. resto ⇒ `visibility_mode`: `'all'` entra em `org_wide_read`;
--      `'own_and_unassigned'` é o ÚNICO valor que entra em `sees_unassigned` (um
--      valor inválido no JSON não abre a fila); a chave ausente cai no default
--      `own_and_unassigned`, pelo mesmo `coalesce` da função.
--
-- O invariante `tests/invariants/escopo-do-negocio-avaliado-uma-vez.test.ts`
-- roda as DUAS formulações sobre a mesma fixture e compara o conjunto linha a
-- linha, pessoa por pessoa — inclusive o `provider`, o vínculo revogado, a
-- sessão de suporte e quem tem papéis diferentes em duas organizações.
--
-- ═══ O QUE NÃO MUDOU, E POR QUÊ ═══
--
-- · `fn_can_view_lead` continua existindo com o MESMO contrato e os MESMOS
--   grants. As policies de ESCRITA de `crm_leads` (insert/update/delete) e as
--   rotas que conferem a visibilidade continuam chamando-a: escrever toca um
--   negócio por vez, e é ali que o piso de papel mora.
-- · As policies de `conversations` e `fn_conversation_scope()` não são tocadas.
-- · Em `crm_tasks_select` o ramo "tarefa sem negócio" continua perguntando o
--   papel por linha (`fn_user_role_in_org`): ele só é avaliado para a tarefa
--   solta e sem responsável, e não há conjunto pronto para "qualquer papel menos
--   provider". Fica como está.
--
-- Diferença para a 9313 do original: o módulo opcional de cadências de e-mail
-- não existe neste fork, então as duas policies de lá não entram.
--
-- Idempotente: `create or replace` + `drop policy if exists` com o `create` no
-- mesmo bloco. Função nova revogada de public e de anon.

create or replace function public.fn_lead_scope()
returns table (organization_id uuid, org_wide_read boolean, sees_unassigned boolean)
language sql stable security definer
set search_path = public
as $$
  -- Membro = a mesma regra de fn_user_org_ids(), escrita aqui para só chamar
  -- fn_support_context() quando HÁ sessão de suporte aberta (como
  -- fn_user_role_in_org e fn_conversation_scope; vigiado por
  -- rls-sem-custo-por-linha.test.ts).
  select x.organization_id,
         x.papel in ('viewer','manager','admin')
           or (x.papel <> 'provider' and x.modo = 'all'),
         x.papel <> 'provider' and x.modo = 'own_and_unassigned'
  from (
    select o.organization_id,
           public.fn_user_role_in_org(o.organization_id) as papel,
           coalesce((select z.settings->>'visibility_mode' from public.organizations z
                     where z.id = o.organization_id), 'own_and_unassigned') as modo
      from (
        select u.organization_id from public.user_organizations u
         where u.user_id = auth.uid() and u.revoked_at is null
        union
        select (c.s->>'organization_id')::uuid
          from (select public.fn_support_context() as s
                 where exists (select 1 from public.platform_support_sessions p
                                where p.actor_user_id = auth.uid() and p.ended_at is null)) c
         where c.s->>'status' = 'active'
      ) o
  ) x;
$$;

do $janela$ begin
  revoke all on function public.fn_lead_scope() from public, anon;
  grant execute on function public.fn_lead_scope() to authenticated, service_role;
end $janela$;

-- `drop` e `create` no MESMO bloco: se a criação falhasse depois do drop, a
-- tabela ficaria sem policy de leitura num `update.sh` (que roda sem
-- ON_ERROR_STOP).
do $crm_leads_select$ begin
  drop policy if exists "crm_leads_select" on public.crm_leads;
  create policy "crm_leads_select" on public.crm_leads
    for select using (
      (select public.fn_is_platform_admin())
      or organization_id in (
           select s.organization_id from public.fn_lead_scope() s where s.org_wide_read
         )
      or (
           owner_user_id = auth.uid()
           and organization_id in (select s.organization_id from public.fn_lead_scope() s)
         )
      or (
           owner_user_id is null
           and organization_id in (
                select s.organization_id from public.fn_lead_scope() s where s.sees_unassigned
              )
         )
    );
end $crm_leads_select$;

-- As filhas seguem o MESMO conjunto, cada uma dentro do `EXISTS` no negócio-pai.
-- A estrutura é a de hoje: o `EXISTS` é o que fecha o caso do negócio oculto; só
-- a régua dentro dele muda.
do $crm_lead_activities_select$ begin
  drop policy if exists "crm_lead_activities_select" on public.crm_lead_activities;
  create policy "crm_lead_activities_select" on public.crm_lead_activities
    for select using (
      exists (
        select 1 from public.crm_leads l
        where l.id = crm_lead_activities.lead_id
          and (
            (select public.fn_is_platform_admin())
            or l.organization_id in (
                 select s.organization_id from public.fn_lead_scope() s where s.org_wide_read
               )
            or (
                 l.owner_user_id = auth.uid()
                 and l.organization_id in (select s.organization_id from public.fn_lead_scope() s)
               )
            or (
                 l.owner_user_id is null
                 and l.organization_id in (
                      select s.organization_id from public.fn_lead_scope() s where s.sees_unassigned
                    )
               )
          )
      )
    );
end $crm_lead_activities_select$;

do $crm_lead_links_select$ begin
  drop policy if exists "crm_lead_links_select" on public.crm_lead_links;
  create policy "crm_lead_links_select" on public.crm_lead_links
    for select using (
      exists (
        select 1 from public.crm_leads l
        where l.id = crm_lead_links.lead_id
          and (
            (select public.fn_is_platform_admin())
            or l.organization_id in (
                 select s.organization_id from public.fn_lead_scope() s where s.org_wide_read
               )
            or (
                 l.owner_user_id = auth.uid()
                 and l.organization_id in (select s.organization_id from public.fn_lead_scope() s)
               )
            or (
                 l.owner_user_id is null
                 and l.organization_id in (
                      select s.organization_id from public.fn_lead_scope() s where s.sees_unassigned
                    )
               )
          )
      )
    );
end $crm_lead_links_select$;

-- A tarefa (0359, só deste fork): os três ramos de antes, com o do negócio-pai
-- na forma por conjunto e o ramo de plataforma como InitPlan.
do $crm_tasks_select$ begin
  drop policy if exists crm_tasks_select on public.crm_tasks;
  create policy crm_tasks_select on public.crm_tasks
    for select using (
      (select public.fn_is_platform_admin())
      or ((organization_id in (select public.fn_user_org_ids()))
          and (assigned_to = (select auth.uid())
               or (lead_id is null and public.fn_user_role_in_org(organization_id) <> 'provider')
               or exists (
                    select 1 from public.crm_leads l
                     where l.id = crm_tasks.lead_id
                       and l.organization_id = crm_tasks.organization_id
                       and (
                         (select public.fn_is_platform_admin())
                         or l.organization_id in (
                              select s.organization_id from public.fn_lead_scope() s where s.org_wide_read
                            )
                         or (
                              l.owner_user_id = auth.uid()
                              and l.organization_id in (select s.organization_id from public.fn_lead_scope() s)
                            )
                         or (
                              l.owner_user_id is null
                              and l.organization_id in (
                                   select s.organization_id from public.fn_lead_scope() s where s.sees_unassigned
                                 )
                            )
                       ))))
    );
end $crm_tasks_select$;
