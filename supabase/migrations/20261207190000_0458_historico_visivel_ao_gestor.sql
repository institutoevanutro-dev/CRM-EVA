-- 0458 — O gestor vê o Histórico de alterações.
--
-- Pedido do André (07/12/2026), a partir de um achado da revisão do PR 724.
-- A tela /app/audit, a rota GET /api/v1/audit e a exportação já aceitavam o
-- papel `manager`: `requireRole("manager")` nas duas rotas, `minRole:
-- "manager"` no catálogo de navegação, e a própria página diz "Visível para
-- gestores e administradores". Só que as duas rotas leem pela sessão do
-- usuário, e a policy `audit_log_select` (Spec 01) só entregava linha a
-- `admin`. O gestor abria a tela e via a lista vazia, sem erro nenhum.
--
-- A régua do banco passa a ser a mesma das rotas: `manager` ou acima, na
-- própria organização. O super-admin da plataforma continua vendo, e `agent`,
-- `provider` e `viewer` continuam sem ver. Ninguém vê linha de outra
-- organização.
--
-- O QUE O GESTOR PASSA A VER, sem rodeio: tudo o que o administrador já via,
-- e isso inclui dado pessoal. A auditoria guarda valores e a anonimização da
-- LGPD não a reescreve (só acrescenta `lgpd.redact_executed`). Medido no
-- banco do Instituto em 07/12/2026:
--   - ~25 mil linhas `mcp.tool_called` com os argumentos crus das ferramentas
--     da IA (texto da mensagem, telefone, nome e nota do paciente), gravadas
--     até 30/09/2026;
--   - 229 `contact.updated`, 50 delas com e-mail, telefone ou nome antigos;
--     `contact.field_confirmed` e `contact.field_rejected` com o valor;
--   - os pedidos LGPD (`lgpd.*`), que nas outras telas só o administrador vê;
--   - o IP e o navegador de quem fez, inclusive do suporte da plataforma.
-- Vale também para paciente já anonimizado, e a exportação em CSV leva junto.
-- A revisão independente apontou isso, e o André decidiu (07/12/2026) que o
-- gestor vê tudo, igual ao administrador. Para restringir de novo, filtre por
-- ação NA POLICY: a REST com o JWT do usuário lê a tabela direto, e filtrar só
-- na rota não protege nada.
--
-- Efeito colateral: `fn_agent_tool_usage` (0103) é `security invoker`, e o
-- comentário dela ("por usuário autenticado, audit_log_select continua
-- exigindo admin") passa a valer para `manager`. A rota que a chama usa o
-- service role, então nada muda na tela.
--
-- Muda só a leitura. Inserir continua só pelo servidor, e UPDATE, DELETE e
-- TRUNCATE continuam negados aos papéis do PostgREST (migration 0258).
--
-- Idempotente e sem lock à toa: `drop policy` pede lock exclusivo na tabela
-- de escrita mais quente do banco. Por isso a troca só acontece quando a
-- definição em vigor não é esta, conferida pela impressão digital, como nos
-- outros blocos `do $politica$` (tests/invariants/
-- reaplicar-o-baseline-nao-abre-janela.test.ts). O mesmo texto vai ao apêndice
-- do baseline.sql, que é o que o kit self-host aplica. No corpo do baseline a
-- policy já nasce com `manager` para quem instala do zero. Quem ATUALIZA tem a
-- policy antiga, que o corpo não toca (só a cria quando falta), e é este bloco
-- que a troca.
do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'api_audit_log' and policyname = 'audit_log_select'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = 'b035083873811584619ae1731f003438') then
drop policy if exists audit_log_select on public.api_audit_log;
create policy audit_log_select on public.api_audit_log
  for select
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );
end if;
end $politica$;
