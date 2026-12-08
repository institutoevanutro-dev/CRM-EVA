-- 0459 — A volta do passo morre com a inscrição.
--
-- Quarta revisão da pilha do follow-up (08/12/2026, PR 729). O passo adiado
-- (espera do porteiro, horário fechado, teto do número, retorno do agente) volta
-- por uma linha de `cron_jobs` `kind='at'` com `payload.followup_enrollment_id`.
-- Quando a inscrição encerrava (cancelada pela equipe, concluída, morta,
-- anonimizada), essa linha seguia ligada até o `next_run_at`, até 7 dias, e era
-- lida como "envio a caminho":
--   - a reativação aprovada não agendava ("o contato já tem um follow-up
--     pendente"), e a retomada se perdia;
--   - o Radar mostrava o contato "em voo".
-- Na hora marcada o job ainda disparava, e o turno o descartava.
--
-- Quem encerra a inscrição são muitos escritores, no TypeScript e em funções do
-- banco. Em vez de lembrar em cada um, a regra mora na tabela: quando a
-- inscrição passa a um estado final (`completed`, `cancelled`, `dead`), as voltas
-- dela que ainda estão ligadas são desligadas, com `cancelled_at` e o motivo.
-- Pausar (`paused_handoff`, `paused_manual`) não desliga: a inscrição continua
-- viva e a volta continua valendo.
--
-- `security definer`: a regra vale qualquer que seja quem encerra (a rota de
-- cancelar escreve pela sessão do gestor). Ela só alcança as voltas da inscrição
-- que disparou o gatilho (a organização e o id vêm da própria linha, não de
-- parâmetro), e ninguém a chama: o EXECUTE sai de todos. Banco só, sem HTTP.
--
-- Idempotente: `create or replace function`, `create or replace trigger` e uma
-- cura que não acha mais nada na segunda passada. O mesmo texto vai ao apêndice
-- do baseline.sql (o kit self-host aplica só o baseline).
create or replace function public.fn_followup_volta_morre_com_a_inscricao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.cron_jobs
     set enabled = false,
         cancelled_at = now(),
         cancel_reason = 'Inscrição do follow-up encerrada',
         updated_at = now()
   where organization_id = new.organization_id
     and enabled
     and job_kind = 'followup_turn'
     and payload->>'followup_enrollment_id' = new.id::text;
  return null;
end;
$$;
revoke all on function public.fn_followup_volta_morre_com_a_inscricao() from public, anon, authenticated;

-- Sem lista de colunas, de propósito: `after update of status` só dispara
-- quando `status` está no SET do UPDATE, e dois gatilhos BEFORE encerram a
-- inscrição sem isso: `fn_followup_revision` (o compromisso sumiu ou o contato
-- mudou) e `followup_reserva_desvinculada` (a FK zerou a reserva). A volta
-- ficaria ligada. O WHEN olha a linha final e só deixa passar a transição.
create or replace trigger trg_followup_volta_morre_com_a_inscricao
  after update on public.followup_enrollments
  for each row
  when (new.status in ('completed', 'cancelled', 'dead')
        and old.status not in ('completed', 'cancelled', 'dead'))
  execute function public.fn_followup_volta_morre_com_a_inscricao();

-- Cura: as voltas que já tinham ficado ligadas depois de a inscrição encerrar.
update public.cron_jobs c
   set enabled = false,
       cancelled_at = now(),
       cancel_reason = 'Inscrição do follow-up encerrada',
       updated_at = now()
  from public.followup_enrollments e
 where c.enabled
   and c.job_kind = 'followup_turn'
   and c.payload->>'followup_enrollment_id' = e.id::text
   and e.organization_id = c.organization_id
   and e.status in ('completed', 'cancelled', 'dead');
