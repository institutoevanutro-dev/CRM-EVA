-- 0451: a tela Uso & Custo (/admin/usage) agrega no banco.
--
-- A rota GET /api/v1/admin/usage baixava uma linha por mensagem, conversa e
-- chamada de IA de todas as organizações do período e somava em JS. O PostgREST
-- devolve no máximo 1.000 linhas (max_rows), sem ordem definida: os totais, o
-- custo de IA e os gráficos por dia saíam menores que o real e mudavam entre
-- um carregamento e outro, sem aviso. Achado da varredura de 01/12/2026
-- (~/organizacao-eva/specs/varredura-noite-0112/auditoria-in-confirmados.md).
--
-- Mesmo molde da 0352 (fn_uso_de_ia): uma função sql stable, security
-- invoker, que devolve jsonb. Aqui só service_role executa, porque a rota é de
-- administrador da plataforma e cruza organizações; nenhuma sessão de usuário
-- precisa dela. Nenhum dado muda.
create or replace function public.fn_uso_da_plataforma(
  p_orgs uuid[],
  p_desde timestamptz,
  p_ate timestamptz
)
returns jsonb
  language sql
  stable
  security invoker
  set search_path to 'public', 'pg_temp'
as $$
  with msgs as (
    select m.organization_id as org, (m.created_at at time zone 'UTC')::date as dia, count(*) as n
      from public.messages m
     where m.organization_id = any(p_orgs)
       and m.created_at >= p_desde and m.created_at <= p_ate
     group by 1, 2
  ),
  convs as (
    select c.organization_id as org, count(*) as n
      from public.conversations c
     where c.organization_id = any(p_orgs)
       and c.created_at >= p_desde and c.created_at <= p_ate
     group by 1
  ),
  ia as (
    select l.organization_id as org, (l.created_at at time zone 'UTC')::date as dia,
           count(*) as chamadas,
           coalesce(sum(coalesce(l.input_tokens, 0) + coalesce(l.output_tokens, 0)), 0) as tokens,
           coalesce(sum(l.cost_cents), 0) as custo_cents
      from public.llm_calls l
     where l.organization_id = any(p_orgs)
       and l.created_at >= p_desde and l.created_at <= p_ate
     group by 1, 2
  ),
  orgs as (select distinct unnest(p_orgs) as org),
  por_org as (
    select o.org,
           coalesce((select sum(n) from msgs where msgs.org = o.org), 0) as mensagens,
           coalesce((select n from convs where convs.org = o.org), 0) as conversas,
           coalesce((select sum(chamadas) from ia where ia.org = o.org), 0) as chamadas,
           coalesce((select sum(tokens) from ia where ia.org = o.org), 0) as tokens,
           coalesce((select sum(custo_cents) from ia where ia.org = o.org), 0) as custo_cents
      from orgs o
  ),
  dias as (
    select dia,
           coalesce(sum(mensagens), 0) as mensagens,
           coalesce(sum(tokens), 0) as tokens,
           coalesce(sum(custo_cents), 0) as custo_cents
      from (
        select dia, n as mensagens, 0::bigint as tokens, 0::numeric as custo_cents from msgs
        union all
        select dia, 0, tokens, custo_cents from ia
      ) u
     group by dia
  )
  select jsonb_build_object(
    'por_org', coalesce((select jsonb_object_agg(p.org::text, to_jsonb(p) - 'org') from por_org p), '{}'::jsonb),
    'dias', coalesce((select jsonb_object_agg(d.dia::text, to_jsonb(d) - 'dia') from dias d), '{}'::jsonb)
  );
$$;

comment on function public.fn_uso_da_plataforma(uuid[], timestamptz, timestamptz) is
  'Uso & Custo da plataforma (/api/v1/admin/usage), agregado no banco: por organização (mensagens, conversas, chamadas de IA, tokens, custo) e por dia em UTC (mensagens, tokens, custo). Devolve jsonb para não passar pelo max_rows do PostgREST (a rota somava em JS e parava em 1.000 linhas). Só service_role: a rota é de administrador da plataforma e cruza organizações. Migration 0451.';

revoke execute on function public.fn_uso_da_plataforma(uuid[], timestamptz, timestamptz)
  from public, anon, authenticated;
grant  execute on function public.fn_uso_da_plataforma(uuid[], timestamptz, timestamptz)
  to service_role;

notify pgrst, 'reload schema';
