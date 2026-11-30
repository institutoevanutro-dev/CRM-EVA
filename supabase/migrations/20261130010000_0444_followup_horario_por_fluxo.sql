-- 0444 — HORÁRIO DE ENVIO PRÓPRIO POR FLUXO DE FOLLOW-UP.
--
-- Pedido da clínica (29/11/2026): o "Horário de envio" da organização
-- (organizations.settings.followups.bloqueios.janela) vale para todos os fluxos
-- juntos. O fluxo de marcação de consulta (silêncio de 30 min) precisa sair no
-- sábado e no domingo, enquanto o acompanhamento de paciente continua fora do
-- fim de semana. Medido: 124 adiamentos em 7 dias, 31 inscrições presas na
-- mesma fila de segunda 9h.
--
-- followup_flow_pointers.send_window: o horário DESTE fluxo, em faixas
-- [{dias 0-6, intervalos [{inicio,fim} HH:MM]}], no fuso da organização. Cada
-- faixa tem os seus dias e horários (ex.: seg-sex 9-20 + sáb-dom 0-23:59), o
-- que a janela da organização não separa. null (padrão) = segue o horário da
-- organização: nada muda para quem não configurar. Com faixas, elas SUBSTITUEM
-- a janela da organização para este fluxo. A janela do número (channel_knobs)
-- continua valendo por cima.
--
-- Sem CHECK: a forma é do Zod na escrita (PATCH do fluxo) e de
-- lerJanelaDoFluxo na leitura (lib/followup/janela-do-fluxo.ts), que trata
-- forma ilegível como configuração inválida e não envia (falha fechada).
--
-- Idempotente; sem BEGIN/COMMIT (o runner envolve em transação).

alter table public.followup_flow_pointers
  add column if not exists send_window jsonb;

comment on column public.followup_flow_pointers.send_window is
  '0444: horário de envio próprio do fluxo {faixas:[{dias 0-6, intervalos [{inicio,fim} HH:MM]}]}, no fuso da organização. null = segue o horário da organização. Schema em lib/followup/janela-do-fluxo.ts.';
