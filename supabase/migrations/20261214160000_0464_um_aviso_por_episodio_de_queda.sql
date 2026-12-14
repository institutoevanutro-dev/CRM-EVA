-- 0464 — Um aviso por EPISÓDIO de queda, não um por transição.
--
-- Porte do DeskcommCRM #6098 (issue #5895 de lá).
--
-- ─── O defeito ──────────────────────────────────────────────────────────────
--
-- O episódio era o próprio status (`channel_session_health.escalated_status`):
-- `FAILED` e depois `SCAN_QR_CODE` eram "episódios diferentes" e cada um INSERIA
-- um item na Central, e o primeiro `WORKING` já fechava tudo. Medido numa
-- instalação do original: 18 avisos em 52 minutos para a MESMA conexão.
--
-- ─── O episódio, agora ─────────────────────────────────────────────────────
--
-- Começa quando a conexão SAI de `WORKING` e termina quando ela completa dez
-- minutos SEGUIDOS em `WORKING` (medidos pelo `last_status_change_at` da
-- sessão, na varredura de 5 em 5 minutos). Dentro dele, cada nova queda
-- ATUALIZA o item aberto ("N quedas desde HH:MM") em vez de inserir outro.
--
-- Três colunas, porque "3 quedas desde 13:19" precisa de dois números e um
-- instante e a linha não tinha onde guardá-los:
--   - `episode_started_at`: quando a conexão saiu de `WORKING` (nula = nenhum
--     episódio aberto);
--   - `episode_drops`: quedas contadas dentro dele;
--   - `episode_origin`: quem o abriu — `varredura` (o vigia que pergunta),
--     `empurrao` (evento do provedor) ou `renovacao` (quem troca a chave do
--     Instagram; só no fork). A varredura não fecha o que o empurrão abriu.
--
-- Backfill: o episódio JÁ aberto (`escalated_status` não nulo) nasce com o
-- começo no `updated_at` da linha e uma queda contada; a origem sai do prefixo
-- `PUSH:` (empurrão) ou do aviso de reconectar do Instagram (renovação). Nenhuma coluna existente
-- muda de significado e nenhuma linha é apagada.
--
-- Reaplicável: `add column if not exists`, constraint com `drop ... if exists`
-- antes (no mesmo bloco), e backfill que só age em linha ainda não preenchida.

alter table public.channel_session_health
  add column if not exists episode_started_at timestamptz,
  add column if not exists episode_drops integer not null default 0,
  add column if not exists episode_origin text;

comment on column public.channel_session_health.episode_started_at is
  'Quando a conexão saiu de WORKING — o começo do episódio de queda. Nulo = nenhum episódio aberto. Migration 0464.';

comment on column public.channel_session_health.episode_drops is
  'Quedas contadas dentro do episódio aberto; a primeira queda é 1. Zero fora de episódio. Migration 0464.';

comment on column public.channel_session_health.episode_origin is
  'Quem abriu o episódio: varredura (o vigia), empurrao (evento do provedor) ou renovacao (troca da chave). A varredura não fecha o que o empurrão abriu. Migration 0464.';

do $episodio_origem$
begin
  alter table public.channel_session_health
    drop constraint if exists channel_session_health_episode_origin_check;
  alter table public.channel_session_health
    add constraint channel_session_health_episode_origin_check
    check (episode_origin is null or episode_origin in ('varredura', 'empurrao', 'renovacao'));
end
$episodio_origem$;

update public.channel_session_health
   set episode_started_at = coalesce(episode_started_at, updated_at),
       episode_drops = greatest(episode_drops, 1),
       episode_origin = coalesce(
         episode_origin,
         case
           when escalated_status like 'PUSH:%' then 'empurrao'
           -- O aviso de reconectar do Instagram é aberto pela renovação da chave.
           when escalated_status = 'TOKEN_DE_RENOVACAO_VENCIDO' then 'renovacao'
           else 'varredura'
         end
       )
 where escalated_status is not null
   and (episode_started_at is null or episode_drops = 0 or episode_origin is null);
