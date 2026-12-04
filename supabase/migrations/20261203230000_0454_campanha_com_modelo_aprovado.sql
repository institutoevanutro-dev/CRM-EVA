-- Migration 0454: a campanha pode sair como MODELO APROVADO da Meta.
--
-- Pedido da clínica que usa o número oficial (03/12/2026): a campanha mandava
-- texto livre, e o canal oficial recusa texto livre para quem não escreveu nas
-- últimas 24h (131047). Na prática, o disparo pelo número oficial não chegava
-- a ninguém. O envio de modelo já existe (Inbox, follow-up, agente — todos pelo
-- `sendMessageHandler` com `type: "template"`); faltava a campanha guardar
-- QUAL modelo e o que vai em cada campo.
--
-- Três colunas, todas nulas = campanha de texto livre, como toda campanha que
-- já existe (nada a curar, nada reescrito):
--
--   template_name / template_language — o modelo, como a Meta o identifica e
--     como `messages.template_name` já guarda. Texto e não FK para
--     `meta_templates`: o espelho é refeito pela sincronização, e a identidade
--     do modelo na plataforma é nome + idioma. O envio confere a definição
--     aprovada no espelho a cada mensagem (`conferirDefinicao`).
--   template_values — campo do modelo (chave `slotKey`, a mesma do envio) →
--     texto no vocabulário da campanha (`{{primeiro_nome|"cliente"}}` ou texto
--     fixo). As variáveis do contato são resolvidas no ENVIO, por pessoa.
--
-- `message_body` continua sendo o texto que a tela e a conversa mostram: numa
-- campanha com modelo ele é DERIVADO no servidor (o texto aprovado com o que
-- vai em cada campo), nunca digitado.
--
-- CHECK de coerência: nome e idioma andam juntos. Sem função nova, sem GRANT
-- novo (a 0374 concede por tabela). Idempotente.

alter table public.campaigns add column if not exists template_name text;
alter table public.campaigns add column if not exists template_language text;
alter table public.campaigns add column if not exists template_values jsonb;

do $c$ begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'campaigns_modelo_coerente'
       and conrelid = 'public.campaigns'::regclass
  ) then
    alter table public.campaigns
      add constraint campaigns_modelo_coerente
      check ((template_name is null) = (template_language is null));
  end if;
end $c$;

comment on column public.campaigns.template_name is
  'Migration 0454: o modelo aprovado da Meta com que a campanha sai (com template_language). null = texto livre.';
comment on column public.campaigns.template_language is
  'Migration 0454: idioma do modelo aprovado (pt_BR e pt são modelos distintos). null = texto livre.';
comment on column public.campaigns.template_values is
  'Migration 0454: campo do modelo (slotKey) → texto no vocabulário da campanha ({{primeiro_nome|"cliente"}} ou fixo), resolvido por contato no envio.';
