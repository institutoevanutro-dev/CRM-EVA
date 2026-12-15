/**
 * Vocabulário canônico de ações de auditoria — a ÚNICA lista.
 *
 * Acrescente código novo no fim; nunca renomeie. Cada código casa 1:1 com uma
 * linha de `api_audit_log.action`.
 *
 * ─── Por que isto é um ARRAY, e o tipo é derivado dele ──────────────────────
 *
 * Até 2026-08-14 este arquivo declarava um union de tipo e
 * `components/admin/audit/action-codes.ts` declarava, à mão, a cópia em runtime
 * que virava o filtro do painel de auditoria — com o comentário "keep in sync
 * manually" e nenhum gate cobrando. Medido no SHA 66924aad: **209 códigos aqui,
 * 89 lá, 120 emitidos e não-filtráveis na tela** (o inverso era 0). Auditoria
 * cega exatamente sobre o que foi acrescentado depois, e o modo de falha é mudo
 * dos dois lados: o typecheck passa, a linha entra no banco, e a ausência de uma
 * opção no filtro lê-se como "isso não acontece" em vez de "isso não está lá".
 *
 * A cópia foi APAGADA. O array é o valor em runtime, `AuditAction` é derivado
 * dele, e o painel mapeia o array. Código novo aqui aparece no filtro sem
 * ninguém lembrar de nada — que é a única forma de sincronia que não depende de
 * memória humana.
 *
 * ─── PROIBIDO importar qualquer coisa neste arquivo ────────────────────────
 *
 * `AuditFiltersAdmin.tsx` é `"use client"` e importa este módulo. Enquanto ele
 * não tiver `import`/`require`, o que vai para o bundle do browser são só as 209
 * strings. Um `import { env } from "@/lib/env"` aqui arrastaria a validação de
 * env — e o que ela lê — para dentro do JavaScript entregue ao cliente.
 * `tests/unit/audit-lista-do-painel-e-derivada.test.tsx` reprova quem tentar.
 */
export const AUDIT_ACTIONS = [
  "agenda.historico_importado",
  "auth.login_success",
  "auth.login_failed",
  /** Teto de tentativas barrou antes de chegar ao provedor (issue #64). */
  "auth.login_rate_limited",
  "auth.logout",
  "auth.mfa_enrolled",
  "auth.mfa_success",
  "auth.mfa_failed",
  "auth.recovery_code_used",
  "nuvemshop.connected",
  "nuvemshop.disconnected",
  "nuvemshop.oauth_failed",
  "nuvemshop.webhook_received",
  "nuvemshop.webhook_invalid_signature",
  "lead.created",
  "lead.updated",
  "lead.deleted",
  "lead.moved",
  "lead.won",
  "lead.lost",
  "lead.bulk_action",
  // A importação de planilha (extração do PR #418). O GESTO é auditado além dos
  // N `lead.created`: "quem despejou 300 negócios neste funil, e quando" é a
  // pergunta que se faz depois, e ela não se responde contando linhas soltas.
  "lead.imported",
  "contact.created",
  "contact.updated",
  // LER o CPF de alguém não é alterar a ficha, e a LGPD pergunta justamente
  // quem consultou o dado sensível. Enquanto esta consulta era gravada como
  // `contact.updated`, a resposta ficava afogada no meio das edições de
  // cadastro — e não dava para distinguir uma da outra depois.
  "contact.cpf_viewed",
  "contacts.imported",
  "contact.anonymized",
  "contact.merge_pending",
  "contact.merged",
  "contact.aniversario_emitido",
  "lgpd.anonymize_executed",
  // A cascata retomando o que uma execução interrompida não terminou (#310).
  "lgpd.anonymize_catchup",
  "member.invited",
  "team.interface_changed",
  "member.accepted",
  "member.role_changed",
  "member.revoked",
  // O inverso de `member.revoked`. Auditável pelo mesmo motivo que ela: a
  // pergunta "quem devolveu o acesso desta pessoa, e quando?" só tem resposta
  // aqui — a coluna `revoked_at` volta a NULL e não guarda histórico.
  "member.reactivated",
  // Um convite PENDENTE cancelado na tela de Equipe (migration 0238). Distinto
  // de `member.revoked` (tira acesso de quem já entrou): aqui ninguém chegou a
  // ser membro. O REENVIO de um convite audita como `member.invited` — é uma
  // nova emissão do mesmo convite.
  "member.invite_revoked",
  "token.created",
  "token.revoked",
  "profile.updated",
  "org.updated",
  "pipeline.config_updated",
  "mfa.recovery_codes_regenerated",
  "notification_prefs.changed",
  "onboarding.welcome_completed",
  "onboarding.whatsapp_configured",
  "onboarding.whatsapp_skipped",
  "onboarding.nuvemshop_skipped",
  "onboarding.ai_configured",
  "onboarding.team_invited",
  "onboarding.completed",
  "tenant.onboarded",
  "conversation.created",
  "conversation.claimed",
  "conversation.transferred",
  "conversation.released",
  "conversation.closed",
  // O arquivamento é terminal como o fechamento, e o evento é separado de
  // propósito: quem audita precisa distinguir "encerrou o atendimento" de
  // "mandou para o arquivo". Ver o corpo da issue #923.
  "conversation.archived",
  // O par que faltava do `ai.reactivated_by_agent`: pausar o atendimento
  // automático numa conversa não tinha rota e, portanto, não tinha ação de
  // auditoria. Desligar uma automação é decisão auditável tanto quanto religá-la.
  "conversation.ai_paused",
  "conversation.tags_changed",
  "contact.tags_changed",
  // Fila de confirmação (spec 17 §4b): a IA PROPÕE, uma pessoa decide. As três
  // entram porque a proposta é intenção auditável mesmo quando nunca vira
  // escrita — e "ninguém confirmou" é informação, não ausência dela.
  "contact.field_proposed",
  "contact.field_confirmed",
  "contact.field_rejected",
  "lead.tags_changed",
  "message.sent",
  "message.received",
  // Uma rodada do cron `recover-stuck-messages` que de fato marcou mensagem
  // como falha (rodada vazia não vira linha — varredura não é mutação).
  "message.recover_stuck_run",
  // Reenvio de mensagem que falhou, na mesma linha (POST /api/v1/messages/{id}/retry).
  "message.retried",
  // A revogação chegou pelo CANAL: o autor apagou no aplicativo do WhatsApp.
  // É a única trilha de quem apaga sem passar por tela nenhuma (DeskcommCRM #3277).
  "message.revoked_in_channel",
  // O atendente editou ou apagou para todos a mensagem que enviou pelo CRM
  // (PATCH/DELETE /api/v1/messages/{id}). O corpo não entra na trilha.
  "message.edited",
  "message.revoked",
  "contact.blocked",
  // O pedido de descadastro é do cliente e o padrão é irreversível — mas a
  // regra W-02 do catálogo de negócio prevê o override: admin desbloqueia à
  // mão. Sem esta linha, a ação existiria sem rastro de QUEM a desfez, que é
  // o dado que importa quando alguém pergunta "por que este cliente voltou a
  // receber?". Código novo entra no FIM, nunca renomeia o de cima.
  "contact.unblocked",
  "ai.handoff_triggered",
  "ai.reactivated_by_agent",
  "conversation.usable_for_rag_toggled",
  "rag.conversations_batch_run",
  "lgpd.redact_received",
  "lgpd.data_request_received",
  "lgpd.store_redact_received",
  "lgpd.export_generated",
  "lgpd.export_delivered",
  "lgpd.export_failed",
  "lgpd.redact_executed",
  "lgpd.redact_skipped_already_anonymized",
  "lgpd.redact_no_local_footprint",
  "lgpd.redact_completed",
  "lgpd.redact_failed",
  "lgpd.tenant_redacted",
  "lgpd.consent_changed",
  "lgpd.manually_approved",
  "webhook.hmac_invalid",
  // Uma rodada do cron `webhook-replay` que reprocessou ou desistiu de algum
  // arquivo de webhook do canal por QR (rodada vazia não vira linha).
  "webhook.replay_run",
  "lgpd.sla_alarm_triggered",
  "lgpd.sla_watcher_run",
  "platform_admin.inbox_listed",
  "platform_admin.conversation_viewed",
  "platform_admin.tenants_listed",
  "platform_admin.tenant_viewed",
  "tenant.created_by_platform_admin",
  "platform_admin.tenant_health_viewed",
  "platform_admin.impersonate_started",
  "platform_admin.impersonate_ended",
  "platform_admin.impersonate_misconfigured",
  "tenant.suspended",
  "tenant.reactivated",
  "platform_admin.audit_listed",
  "platform_admin.audit_entry_viewed",
  "platform_admin.lgpd_listed",
  "platform_admin.lgpd_request_viewed",
  "platform_admin.incidents_listed",
  "platform_admin.incident_viewed",
  "incident.resolved",
  "platform_admin.usage_viewed",
  "platform_admin.users_listed",
  "platform_admin.user_viewed",
  "platform_admin.platform_admins_listed",
  "mcp.tool_called",
  "ai.credential_created",
  "ai.credential_deleted",
  "ai.credential_revalidated",
  // A chave de IA girada NO LUGAR (PATCH /ai/credentials/:id). Distinto de
  // `ai.credential_created` e `ai.credential_revalidated`: aqui o id não muda, e
  // "quando esta chave foi trocada, e por quem" é a pergunta que só esta linha
  // responde — a coluna `updated_at` se move por qualquer motivo.
  "ai.credential_updated",
  "ai_agent.created",
  "ai_agent.updated",
  "ai_agent.archived",
  "ai_agent.duplicated",
  "ai_agent.paused",
  // A declaração de em quais números o agente atende mudou (migration 0380).
  "ai_agent.numbers_changed",
  "ai_agent.published",
  "ai_agent.version_created",
  "ai_agent.version_updated",
  "ai_agent.tested",
  "ai_agent.reconciled",
  "ai_reply.generated",
  "ai_reply.approved",
  "ai_reply.rejected",
  "ai_agent.reverted",
  "ai.dispatcher_run",
  "ai.pacing_knobs_updated",
  "ai.inbox_item_status_changed",
  "ai.flywheel_proposal_applied",
  "ai.org_memory_published",
  "ai.org_memory_entry_created",
  "ai.org_memory_entry_updated",
  /** Provedor/modelo de um ponto do sistema que usa IA foi trocado no painel. */
  "ai.purpose_binding_updated",
  "ai.org_default_updated",
  // Ligar/desligar uma das duas verificações que consultam modelo. Auditável
  // porque muda o que o sistema confere antes de falar com o cliente — e porque
  // custa dinheiro por mensagem.
  "ai.guardrail_layer_changed",
  // O Jev (System One, TypeSafe AI) ligado, desligado, aceito ou com uma
  // tarefa mudada. Auditável porque decide se mensagem de cliente sai para um
  // processador estrangeiro.
  "ai.jev_settings_updated",
  "ai_agent.run_started",
  "ai_agent.run_completed",
  "ai_agent.run_failed",
  "channel.connected",
  // Conexão do canal oficial pelo Cadastro Incorporado (botão da Meta), com ou
  // sem coexistência; e o novo pedido de sincronização dentro das 24 h.
  "channel.official_connected_es",
  "channel.official_sync_requested",
  "channel.ai_access_updated",
  // Upstream #4683: o interruptor "conversas novas criam negócio" do cartão da
  // conexão. Por CONEXÃO — nunca da organização inteira.
  "channel.negocio_da_conversa_updated",
  "channel.reconnected",
  // Duas ações distintas de propósito: `deleted` apagou a linha (canal virgem),
  // `archived` só a escondeu porque conversas/mensagens ainda a referenciam.
  // A auditoria precisa distinguir o que sumiu do que continua no banco.
  "channel.deleted",
  "channel.archived",
  // Contraparte de `archived`: a linha escondida voltou à vida (reconexão do
  // canal oficial, retomada do pareamento). Sem ela o histórico registra a
  // exclusão e cala sobre o canal ter voltado a receber e enviar. Emitida por
  // `lib/channels/reactivate.ts` — o único caminho de volta, e é o que faz a
  // frase acima valer para os DOIS casos em vez de para o que lembraram.
  "channel.reactivated",
  // Rótulo interno do canal (channel_sessions.display_name); nada vai ao
  // provedor. Emitida por app/api/v1/channel-sessions/[id]/name.
  "channel.renamed",
  // Chamada de voz WhatsApp (WaCalls, spec 18) — pareamento do segundo
  // dispositivo vinculado, opt-in por org. Admin only.
  //
  // `voice.session_prepared` NÃO é mais emitida: era o passo "preparar" que
  // antecedia o `/pair` do upstream, e o `/pair` foi embora (ver
  // `app/api/v1/voice/sessions/pair/route.ts`). Fica na lista porque a trilha
  // de quem pareou entre 2026-09-14 e a remoção tem linhas com esse nome, e o
  // painel rotula a partir daqui.
  "voice.session_prepared",
  "voice.session_pair_started",
  // As mutações da chamada em si. Todas auditadas porque todas têm efeito no
  // mundo: uma ligação sai do CRM para o telefone de uma pessoa, alguém a
  // atende ou a recusa, e alguém a derruba. Um registro em `voice_calls` diz o
  // QUE aconteceu; a trilha diz QUEM mandou acontecer, e são perguntas
  // diferentes quando o time inteiro compartilha o mesmo número.
  "voice.call_started",
  "voice.call_accepted",
  "voice.call_rejected",
  "voice.call_ended",
  // Troca de SDP: é o que abre o ÁUDIO de uma ligação para um navegador. Sem
  // esta linha não há como responder "quem estava ouvindo esta conversa".
  "voice.call_media_attached",
  "authz.denied",
  "team.role_changed",
  "leads.bulk_assigned",
  "attendant.availability_changed",
  "routing.config_changed",
  // Mudar a régua do abandono (spec 16 §5.2) muda como TODO período passa a ser
  // lido — é mutação relevante, não preferência de exibição.
  "metrics.atrito_regua_changed",
  // O invariante 4 deixando de ser só leitura: quem marcou o próximo passo de
  // uma demanda, e qual. Sem isto, a única mutação que fecha o vazamento seria
  // a única sem rastro.
  "demanda.proximo_passo_definido",
  "demanda.encerrada",
  "routing.worker_run",
  "attendant.heartbeat_swept",
  "webhook.source_created",
  "webhook.source_updated",
  "webhook.source_deleted",
  "webhook.lead_received",
  "webhook.inbound_invalid_signature",
  "webhook.inbound_secret_unavailable",
  "automation.rule_created",
  "automation.rule_updated",
  "automation.rule_deleted",
  "automation.rule_executed",
  "automation.run_resent",
  "ai.skill_imported",
  "ai.skill_installed",
  "ai.skill_uninstalled",
  "ai.router_created",
  "ai.router_updated",
  "ai.router_deleted",
  "ai.router_members_updated",
  "followup_flow.created",
  "followup_flow.updated",
  "followup_flow.published",
  "followup_flow.disabled",
  "followup_flow.deleted",
  "followup_flow.duplicated",
  "followup_flow.rolled_back",
  "followup.worker_run",
  "followup.silence_sweep_run",
  "followup_enrollment.created",
  "followup_enrollment.cancelled",
  // As quatro intervenções humanas num follow-up em andamento (0145). São
  // mutações, e mutação sem audit é decisão sem dono: "quem segurou este fluxo
  // por dois dias?" é pergunta que se faz depois, quando a linha do tempo já
  // não basta.
  "followup_enrollment.paused",
  "followup_enrollment.resumed",
  "followup_enrollment.snoozed",
  "followup_enrollment.step_skipped",
  "followup_enrollment.reactivated",
  "template.created",
  "template.updated",
  "template.deleted",
  // A reordenação (porte do #3261) é um ato próprio, e não `template.updated`:
  // "quem mudou este texto?" não pode receber junto "quem mudou de lugar".
  "template.reordered",
  "auth.signup_requested",
  "auth.signup_failed",
  "auth.signup_confirmed",
  "auth.signup_provision_failed",
  "auth.signup_provision_recovery_failed",
  "auth.email_link_rejected",
  "auth.password_reset_requested",
  "auth.password_reset_request_failed",
  "auth.password_reset_completed",
  "auth.password_reset_failed",
  "tenant.created_by_signup",
  "tenant.created_by_recovery",
  "conversation.snoozed",
  "conversation.snooze_cancelled",
  "conversation.snooze_watcher_run",
  // Rodada do cron que devolve ao agente o atendimento parado além do prazo da
  // organização — só quando devolveu (ou falhou) alguma.
  "conversation.handoff_auto_return_run",
  // A devolução AO RODÍZIO (#2985 do original, fatia 1): a conversa que o rodízio
  // entregou e ninguém respondeu volta para a fila, e a pessoa fica fora dela
  // por 24 h. Uma linha por conversa devolvida e uma por rodada com efeito.
  "conversation.returned_to_routing_queue",
  "conversation.routing_return_run",
  "conversation.note_added",
  "conversation.note_deleted",
  "ai.case_replied",
  // O agente participando do chamado — separado de `ai.case_replied` (a pessoa
  // respondendo) porque juntar os dois apagaria justamente quem agiu.
  "ai.case_noted_by_agent",
  "ai.case_closed_by_agent",
  // (#3810) A pessoa encerrou o caso SEM avisar o cliente — o desfecho que não
  // manda mensagem nenhuma (status `cancelled`). Separado de `ai.case_replied`
  // porque nada foi respondido: quem lê a auditoria não pode concluir que o
  // cliente recebeu alguma coisa.
  "ai.case_closed_without_reply",
  "pipeline.agent_mapping_updated",
  "pipeline.stage_created",
  "pipeline.stage_updated",
  "pipeline.stage_archived",
  "pipeline.created",
  "pipeline.updated",
  "pipeline.archived",
  // O funil que VOLTOU do arquivo (DeskcommCRM #979). Espelha `pipeline.archived`:
  // sem um código próprio, tirar do arquivo cairia em `pipeline.updated` e
  // sumiria no meio dos renames — e "quem trouxe este funil de volta, e quando"
  // é a pergunta que o painel de auditoria só responde filtrando por `action`.
  "pipeline.unarchived",
  // Só existe para o funil que nunca recebeu negócio: com histórico, a operação
  // vira `pipeline.archived` e a linha continua no banco.
  "pipeline.deleted",
  "system.update_requested",
  "system.update_finished",
  // IA 360 · wave 2 — o retorno agendado deixou de ser exclusividade do motor e
  // virou capacidade configurável. `followup_enrollment.*` é o motor de FLUXOS;
  // estas duas são a PROMESSA avulsa (cron_jobs), que é outra coisa e precisava
  // de código próprio para não somar duas grandezas no mesmo relatório.
  "followup.scheduled",
  "followup.cancelled",
  // Ações sem mensagem de um fluxo de follow-up: o card mudou de etapa ou a
  // etiqueta foi posta/tirada pelo fluxo (só quando houve mudança).
  "followup.flow_lead_moved",
  "followup.flow_tags_changed",
  "lead.reactivation_proposed",
  // A marca da INSTALAÇÃO (nome, logo, cor, selo) trocada em `platform_branding`
  // — mutação de plataforma, não de tenant, e por isso sem `organization_id`.
  // Auditável porque muda a fachada que TODOS os clientes daquela instalação
  // veem, e a pergunta "quem repintou isto?" só tem resposta aqui: não há
  // event_log (nenhum handler consumiria o tipo — ver register-handlers.ts).
  "platform_branding.updated",
  // A política de cadastro da INSTALAÇÃO trocada em `platform_settings`
  // (migration 0233) — mutação de plataforma, sem `organization_id`. Auditável
  // porque decide quem consegue ENTRAR no sistema inteiro, e "por que ninguém
  // mais cria conta?" só tem resposta aqui: não há event_log que cubra o tipo
  // (nenhum handler o consumiria — ver register-handlers.ts) e a troca não
  // deixa rastro em nenhuma outra tabela.
  "platform.signup_mode_updated",
  "platform_google_oauth.updated",
  // A credencial do APP da Meta da INSTALAÇÃO (migration 0257): o App Secret que
  // assina a entrega do webhook e o verify token que responde ao handshake.
  // Auditável pelo mesmo motivo da linha acima, e com alcance maior — quem tem o
  // App Secret assina uma entrega de webhook VÁLIDA com dados que ele inventar,
  // movendo contato e lead no funil de QUALQUER cliente daquela instalação.
  // Sem `organization_id`: não é credencial de tenant. `"platform_meta_app.
  // verify_token_rotated"` é uma ação separada porque a rotação derruba a
  // verificação de URL que estava valendo até alguém colar o valor novo na Meta.
  "platform_meta_app.updated",
  "platform_meta_app.verify_token_rotated",
  // A conexão da ORGANIZAÇÃO com a conta de anúncios (migration 0213).
  // Auditável porque o token gravado aqui escreve conversões na conta de
  // mídia do cliente: "quem apontou minhas vendas para este destino?" só tem
  // resposta nesta trilha. COM `organization_id`, diferente das duas linhas
  // acima — é mutação de tenant, e cada organização tem a sua conta.
  //
  // O `metadata` carrega o dataset (identificador, não segredo) e um booleano
  // dizendo se o token foi trocado. O token, nem em metadata.
  "ad_platform_connection.updated",
  // (migration 0391) A preferência da ORGANIZAÇÃO para os avisos de
  // agendamento: "só quem veio de anúncio". Separada da conexão porque vale
  // para as duas plataformas e decide QUEM sai, não para onde.
  "ad_conversion_settings.updated",
  // A conexão de LEITURA da organização com a conta de anúncios (0214).
  // Ação SEPARADA da de cima, e não um `metadata.purpose` na mesma: a pergunta
  // que cada trilha responde é diferente. "Quem apontou minhas vendas para este
  // destino?" é sobre dinheiro saindo; "quem deu a alguém acesso de leitura ao
  // meu orçamento de mídia?" é sobre dado comercial vazando. Fundi-las
  // obrigaria a ler o metadata para saber qual das duas aconteceu — o mesmo
  // motivo pelo qual `branding.updated` não virou `org.updated`.
  //
  // O `metadata` carrega o id da conta padrão (identificador, não segredo) e um
  // booleano dizendo se o token foi trocado. O token, nem em metadata.
  "ad_insights_connection.updated",
  // Desconectar APAGA o token (a 0205 não tem `enabled`, e o porquê está no
  // cabeçalho dela). Auditada à parte de `.updated` porque some uma credencial:
  // a tela de Meta Ads para de funcionar para todo mundo da organização, e a
  // trilha precisa dizer quem fez isso e quando.
  "ad_insights_connection.deleted",
  // A marca da ORGANIZAÇÃO (nome + cor) trocada em `organizations.settings.branding`
  // — mutação de TENANT, e por isso COM `organization_id` e com `resource_id` =
  // o uuid da org. É outra ação, e não `org.updated`, porque a pergunta que a
  // trilha responde é diferente: "quem repintou a marca desta empresa?" contra
  // "quem mexeu no cadastro dela?". Fundir as duas obrigaria a ler o metadata
  // para saber qual das duas coisas aconteceu.
  "org.branding_updated",

  // ── Vindos da `main` durante a continuação do épico ──────────────────
  // Chegaram pelo painel (`action-codes.ts`) no mesmo intervalo em que este
  // arquivo virou a fonte única. O merge pediu COMBINAÇÃO, não escolha de
  // lado: `ours` perderia estes oito; `theirs` perderia a derivação.
  "onboarding.quadro_montado",
  "onboarding.quadro_pulado",
  // O passo de ver o funcionário responder antes de terminar o wizard.
  "onboarding.agente_testado",
  "onboarding.agente_teste_pulado",
  "security.mfa_exigida",
  "security.mfa_dispensada",
  "security.mfa_desativada",
  // Havia convite no signup e ele não valia (expirado, ou emitido para outro
  // e-mail). Não é falha de sistema: é a recusa deliberada de abrir organização
  // nova para quem estava tentando entrar numa existente.
  "auth.signup_provision_recusado",

  // ── O teto de gasto de IA (migration 0159) ──────────────────────────────
  // Até aqui `PATCH /api/v1/ai/budget` não emitia NENHUMA linha de auditoria —
  // `grep -c "lib/audit" app/api/v1/ai/budget/route.ts` devolvia 0, e nenhum
  // dos códigos acima falava de orçamento. Um endpoint que mexe em dinheiro e
  // decide se a IA para de responder não deixava rastro de quem mexeu.
  //
  // São TRÊS e não um: "quem armou a parada" e "quem a desarmou" viram filtro
  // único e permanente no painel de auditoria. Efeito colateral que fecha uma
  // porta para sempre: a partir daqui, "este teto foi escolhido por um humano?"
  // é uma query em `api_audit_log` — nenhuma sessão futura precisa inventar um
  // `limit_set_at` para adivinhar intenção a partir do valor.
  //
  // Uma mutação = UMA linha: a transição para/de `bloquear` escolhe entre
  // `armed`/`disarmed`, e todo o resto (teto, limiar, off↔avisar) cai em
  // `limit_changed`. O metadata carrega antes/depois dos três campos, então o
  // que mudou está sempre na linha, qualquer que seja o código.
  "ai.budget_limit_changed",
  "ai.budget_enforcement_armed",
  "ai.budget_enforcement_disarmed",
  "contact.deleted",

  // A poda do histórico (issue #261). UMA linha por rodada que de fato
  // apagou algo — rodada que não apagou nada não é mutação e não ocupa
  // trilha (o mesmo critério do snooze-watcher e do recover-stuck-messages).
  //
  // Esta linha é o que impede o expurgo de virar apagamento silencioso de
  // auditoria: ela guarda quantas linhas saíram, sob que retenção, e é NOVA
  // demais para a chamada seguinte do expurgo alcançar — a trilha registra
  // a própria erosão em vez de encolher sem deixar marca.
  "retention.sweep_run",

  // A verificação diária da cadeia de hash da trilha (migration 0305) achou
  // linha alterada, removida ou fora de ordem. Só existe quando há problema.
  "audit.chain_broken",

  // ── A agenda conectada do Google (frente 3 do Calendário Vivo) ───────────
  // TRÊS e não uma, e a razão é a mesma das três do teto de gasto: cada uma
  // responde a uma pergunta diferente que alguém vai fazer ao painel meses
  // depois.
  //
  // `conexao_iniciada` é o único registro de que a pessoa CHEGOU a ir ao
  // Google — sem ela, uma conexão que morre no meio do caminho não deixa
  // rastro nenhum e o relato que chega é "cliquei e não aconteceu nada".
  //
  // `conexao_falhou` carrega o motivo em `metadata.reason`, e ele é o que
  // separa causas com desfechos opostos: `state_invalido` é retorno que não
  // dá para verificar, `scope_missing` é a pessoa tendo desmarcado permissão
  // na tela do Google, `cifra_indisponivel` é a instalação sem chave. As três
  // aparecem iguais para quem clicou; só a trilha distingue.
  //
  // ⚠️ Desistir NÃO é falha e não entra aqui: quem clica "Cancelar" na tela do
  // Google volta pelo callback, e auditar isso encheria a trilha de gente que
  // apenas mudou de ideia — o mesmo critério do cron que não fez nada.
  "agenda.google.conexao_iniciada",
  "agenda.google.conexao_falhou",
  "agenda.google.conexao_concluida",
  "agenda.google.conexao_desconectada",
  // Tipos de agendamento: mudar duração, categoria ou responsável muda o que a
  // IA oferece ao cliente, então é mutação de configuração e audita.
  "agenda.tipo_criado",
  "agenda.unidade_criada",
  "agenda.unidade_alterada",
  "agenda.sala_criada",
  "agenda.sala_alterada",
  "agenda.tipo_alterado",
  "agenda.tipo_desativado",
  // Número fixo por onde o lembrete do compromisso sai
  // (`settings.agenda_lembrete.channel_session_id`). Metadata: de/para (ids).
  "agenda.canal_do_lembrete_changed",
  // Ligar de volta um tipo que alguém desligou é ato de gestão e tem verbo
  // próprio: como `agenda.tipo_alterado { campos: ["is_active"] }` ele seria,
  // na trilha, indistinguível de "mudaram a duração".
  "agenda.tipo_reativado",
  // A rodada que AVISOU alguém do próprio compromisso. Mensagem que saiu para o
  // telefone de um cliente é efeito, e efeito audita — mas só a rodada que
  // enviou: a que varreu e não achou ninguém a avisar não é mutação.
  "agenda.lembrete_enviado",
  // Fechar ou abrir um dia muda quem consegue marcar, e a pergunta que aparece
  // depois é sempre "quem fechou esse dia?". O bloqueio em si pode ser apagado
  // (é regra vigente, não fato histórico); estas linhas é que guardam a autoria.
  "agenda.dia_bloqueado",
  "agenda.dia_aberto",
  "agenda.bloqueio_removido",
  // A cobrança de um caso parado. Audita a RODADA que avisou, não cada caso:
  // o que se quer responder depois é "o sistema cobrou?", e uma linha por caso
  // faria do audit log a própria fila.
  "ai.caso_parado_cobrado",
  // A cadência do lembrete de caso parado (migration 0397): ligado, intervalo e
  // teto, escolhidos na Central por quem administra. Audita porque desligar
  // cala a cobrança da organização inteira, e "quem desligou, e quando" só tem
  // resposta na trilha — a coluna guarda só o valor de agora.
  "ai.lembrete_de_caso_configurado",
  // Um pedido não confirmado soltou o horário que estava segurando. Audita
  // porque é CANCELAMENTO — o compromisso deixa de existir para quem o pediu —,
  // e sem esta linha a única explicação para o horário ter voltado a aparecer
  // seria "sumiu". Só a rodada que expirou alguma coisa; varredura vazia não é
  // mutação.
  "agenda.pendente_expirado",
  // T+60 do sinal abriu item de revisão humana — nunca libera horário, cancela
  // consulta ou marca falta; só audita quando ABRIU algum item na rodada
  // (mesma lei do cron acima: rodada sem efeito não audita).
  "followup.sinal_revisao_humana_aberta",
  // A rodada de renovação — e ela só audita quando FEZ algo, como manda a regra
  // do cron desta base. Uma linha por rodada com efeito, carregando a contagem:
  // é o que permite responder "quantas agendas precisaram reconectar esta
  // semana" sem varrer log de worker.
  "agenda.google.renovacao_executada",
  // A rodada da VOLTA. Também só audita quando fez algo, e a contagem carrega
  // `nossos_ignorados` de propósito: é o número que prova o anti-eco
  // funcionando — sem ele, esses eventos teriam virado compromisso fantasma.
  "agenda.google.sync_executado",
  "agenda.google_selection_updated",
  "agenda.google_catalog_updated",
  "agenda.meet_action_requested",
  "agenda.google_resolution_requested",

  // ── O compromisso em si (frentes 1 e 5 do Calendário Vivo) ──────────────
  // Marcar, remarcar e cancelar são mutações de um compromisso com hora e
  // pessoa. Cancelar em especial: é a única das três que alguém pode querer
  // negar ter feito.
  //
  "agenda.appointment_created",
  "agenda.appointment_outcome_recorded",
  "agenda.appointment_updated",
  "agenda.confirmation_sweep_run",
  "agenda.settings_updated",
  "agenda.appointment_rescheduled",
  "agenda.appointment_cancelled",
  // Lançado por engano ou de teste: a linha fica, some das telas. O motivo vai
  // no metadata, que é o que se lê quando alguém pergunta onde foi parar.
  "agenda.appointment_excluded",
  // Relógio HTTP (Hobby / sem contêiner scheduler): uma batida que alguém
  // de fora chama. Só audita quando alguma tarefa mexeu em dado.
  "relogio.tick_run",

  // Zona de perigo de Configurações › Organização: o admin zera os dados de
  // atendimento da própria organização para recomeçar os testes. Um DELETE não
  // deixa rastro sozinho — esta linha é o único registro de que a organização
  // foi esvaziada, por quem, e de quanto (as contagens vão no metadata).
  "org.dados_operacionais_apagados",

  // O catálogo da loja (migration 0204). Preço de venda é dado que a equipe
  // disputa — quem mudou e quando precisa ficar registrado.
  "catalog_product.created",
  "catalog_product.updated",
  "catalog_product.deleted",
  "catalog_product.imported",
  // Sincronização com o PrecificaEva (fonte única de preço da clínica): uma linha por rodada com efeito.
  "catalog_product.synced",

  // As tarefas do CRM (migration 0210). Tarefa é combinado de trabalho entre
  // pessoas do time — quem a criou, quem mudou o prazo e quem a apagou é
  // exatamente o que se disputa depois de um cliente ficar sem retorno.
  "crm_task.created",
  "crm_task.updated",
  "crm_task.deleted",
  "organization.switched",

  // Chamada de voz WhatsApp (spec 18, migration 0234). Ligá-la vincula um
  // SEGUNDO aparelho ao número que já atende, por um caminho que não é o
  // oficial — o risco é a conta ser bloqueada. Estas duas linhas são a resposta
  // a "quem autorizou isso" e a "quando isso foi desfeito"; sem elas, depois de
  // um bloqueio não há como saber nem uma coisa nem outra.
  "voice.opt_in_changed",
  "voice.session_unpaired",

  // A exclusão de contato que NÃO completou (issue #752). A ausência de
  // `contact.deleted` não distinguia "ninguém excluiu" de "tentei, um vínculo
  // RESTRICT barrou e o contato ficou de pé" — e as duas coisas contam a mesma
  // história incompleta quando a única linha que o painel tem para olhar é a do
  // sucesso. `metadata.motivo` separa `vinculo_restrict` de `falha_ao_apagar` e
  // `metadata.apagados` diz o que já tinha saído quando parou — que é
  // exatamente o que faltou no incidente: o histórico foi destruído ANTES do
  // erro, sem rastro de nada.
  "contact.delete_blocked",
  // Visão de plataforma sobre o agente de um cliente (fase A da spec 19). Entra
  // porque toda leitura de `admin/` é auditada neste repo — e porque aqui o
  // operador enxerga o agente publicado na organização de outra pessoa.
  "platform_admin.tenant_agents_viewed",
  // "Cliente pela agenda" ligada ou desligada (migration 0262). Ligar reescreve
  // etiquetas de toda a organização; metadata leva as contagens.
  "crm.cliente_pela_agenda_alterado",
  // A lista de etiquetas de contato INTERNO (#2353 do original) mudou: muda o que
  // vira card no funil e o que a IA responde. "Desde quando a equipe parou de
  // virar lead?" só tem resposta aqui.
  "crm.tags_internas_alteradas",
  // "Paciente pelo cadastro" ligada ou desligada (migration 0360). Não reescreve
  // contato nenhum, mas muda em que funil nasce o card de quem tem cadastro de
  // paciente; metadata leva quantos contatos a regra alcançava naquele momento.
  "crm.paciente_pelo_cadastro_alterado",
  // A etiqueta da ORGANIZAÇÃO renomeada, juntada ou excluída na tela de Tags
  // (issue #852, fatia S4). É um código só porque a linha já carrega
  // `metadata.acao` (renomear/juntar/excluir) e o alcance da operação (contatos,
  // leads, conversas, regras). Três códigos para a mesma decisão deixariam o
  // filtro do painel com três opções onde houve UMA escolha do operador.
  "tag_vocabulary.changed",
  // Mover um card para OUTRO funil (issue #922) clona o negócio no destino e
  // encerra o original: é a escrita que mexe em DOIS funis de uma vez.
  "lead.moved_to_pipeline",
  // Horário de envio dos follow-ups (`settings.followups.bloqueios.janela`).
  "followup.horario_de_envio_changed",
  // Quanto tempo a IA fica fora da conversa depois que uma pessoa responde
  // (`settings.atendimento.pausa_ia_resposta_humana_min`). Metadata leva o
  // valor anterior e o novo, em minutos.
  "atendimento.pausa_da_ia_changed",
  // Conta do Instagram conectada pelo login da Meta, desconectada, e o token de
  // 60 dias renovado. Metadata leva só o username, nunca o token.
  "channel.instagram_connected",
  "channel.instagram_disconnected",
  "channel.instagram_token_refreshed",
  // Origem padrão da conta (campo + valor gravados no contato novo) trocada ou limpa.
  "channel.instagram_origem_changed",
  // A regra de comentário respondeu: privado (Direct pelo comment_id, único e
  // com prazo de 7 dias) e a resposta pública, sempre. São dois códigos porque
  // a privada pode falhar sem impedir a pública — juntar os dois num só
  // esconderia justamente esse desfecho parcial.
  "comment.private_reply_sent",
  "comment.replied",
  // A IA escreveu e publicou sozinha um comentário seguro, sem regra que
  // casasse — Task 7, worker de comentários. Só existe perfil de voz o
  // suficiente para publicar; sem ele o comentário cai em `esperando_voce`.
  "comment.replied_by_ai",
  // Uma rodada do worker de comentários (`comentarios-worker`) que atendeu ou
  // deixou algum comentário esperando — mesmo critério do
  // `message.recover_stuck_run`/`conversation.snooze_watcher_run`: rodada
  // vazia não vira linha.
  "comment.worker_run",
  // Aviso anti-morte: comentário `situacao='novo'` (reivindicado ou não)
  // parado há mais de 1h sem desfecho — webhook perdido ou escrita que falhou
  // não pode sumir em silêncio.
  "comment.stuck_alert_opened",
  // Task 8 — um humano publicou pela tela a sugestão da IA (editada ou não)
  // para um comentário `esperando_voce`. Distinto de `comment.replied_by_ai`:
  // ali o worker publica sozinho, sem ninguém olhar; aqui alguém apertou o
  // botão. `resourceId` é o id de `instagram_comments`.
  "comment.replied_manually",
  // Task 8 — uma regra nova em `instagram_comment_rules`, criada pela tela
  // (palavra-gatilho → resposta pública + Direct, por mídia).
  "instagram_comment_rule.created",
  // As frases que o Direct manda quando a trava barra por preço ou
  // agendamento mudaram. O TEXTO não entra no metadata: é conteúdo editorial,
  // e a trilha responde "quem mudou e quando". `resourceId` é a organização.
  "comment.frases_updated",
  // O dono liberou ou recusou uma palavra para a IA usar sozinha. Régua de
  // segurança que afrouxa precisa dizer quem afrouxou. `resourceId` é a
  // organização; a palavra e a decisão vão no metadata.
  "comment.vocabulary_decided",
  // IMPORTANTE 5 (revisão final) — um humano descartou (`situacao='ignorado'`)
  // um comentário `esperando_voce` pela tela. Sem isto a fila só cresce.
  "comment.discarded",
  // IMPORTANTE 6 (revisão final) — um comentário caiu para revisão humana
  // (`situacao='esperando_voce'`), por qualquer um dos caminhos do worker ou
  // da regra casada. É o "laço de retorno" que a spec §9 promete: sem esta
  // trilha não dá pra medir quanto o classificador erra.
  "comment.waiting_human",
  // Tarefa 5 (consumidores): login aceito pela Conta EvaLink, usuário existente
  // ou recém-criado. `resourceId` é o `user_id` do CRM.
  "auth.evalink_login",
  // Tarefa 5 (consumidores): entrada pela Conta recusada (conflito, sem
  // organização, último admin ou falha de infraestrutura).
  "auth.evalink_recusado",
  // Tarefa 5 (consumidores): aviso da Conta aplicado (desligado, acesso
  // removido, papel mudou). Reentrega com o mesmo id não gera segunda linha.
  "auth.evalink_aviso",
  "prontuario.contact_linked",
  "prontuario.contact_created",
  "prontuario.contact_updated",
  // O Prontuário preencheu campos VAZIOS do contato vinculado (migration 0467).
  // `metadata.campos`/`em_uso` levam só os NOMES dos campos, nunca o valor.
  "prontuario.contact_filled",
  // Vínculo ficha do Prontuário × contato desfeito (DELETE
  // /api/v1/contacts/[id]/prontuario-link). `metadata.vinculo_removido` guarda
  // a cópia da linha apagada de `prontuario_contact_links`.
  "prontuario.contact_unlinked",
  // LEITURA de dado de paciente (achado A8, auditoria 2026-09-29). Para dado de
  // saúde a LGPD (arts. 37 e 46) espera saber quem consultou, não só quem
  // alterou. Emitidas por `lib/audit/leitura.ts`, com `metadata.acesso =
  // "leitura"`; listagens gravam 1 linha por página, com os ids em `metadata.ids`.
  "contact.viewed",
  "contact.listed",
  "conversation.viewed",
  // O histórico de UMA conversa baixado em PDF (porte do DeskcommCRM #2229).
  // É saída de dado de paciente: a linha diz quem, qual conversa e QUANTAS
  // mensagens saíram, nunca o texto delas.
  "conversation.exported",
  "message.media_viewed",
  "prontuario.contact_read",
  "lgpd.request_previewed",
  // B6 — mutações que não deixavam linha: o arquivo que o atendente sobe para
  // mandar numa conversa, e a exportação da própria trilha (quem levou 10 mil
  // linhas de auditoria para fora, e com que filtro).
  "conversation.media_uploaded",
  "audit.exported",
  // Respostas prontas antes da IA (migration 0306). Mutações da tela de
  // Perguntas frequentes; o ENVIO da resposta é auditado pelo handler de
  // mensagens como qualquer envio do motor.
  "resposta_pronta.created",
  "resposta_pronta.updated",
  "resposta_pronta.config_changed",
  "resposta_pronta.embeddings_calculated",
  // Campanhas (migration 0316). Toda mudança de ESTADO da campanha audita: são
  // as ações que fazem mensagem sair para gente que não pediu, e "quem mandou
  // isso, e quando?" precisa de resposta. Edição de rascunho não audita — não
  // saiu nada dela.
  "campaign.created",
  "campaign.prepared",
  "campaign.test_sent",
  "campaign.scheduled",
  "campaign.started",
  "campaign.paused",
  "campaign.resumed",
  "campaign.cancelled",
  "campaign.duplicated",
  // Rodada do cron que MEXEU em alguma campanha (enviou, pulou, concluiu,
  // promoveu agendada). Rodada vazia não audita — o critério do `CLAUDE.md`.
  "cron.campaign_worker",
  // Lista de exclusão da operação (migration 0316). Audita porque é decisão que
  // tira alguém de todo envio futuro — "quem tirou este número, e quando?"
  // precisa de resposta. O telefone NÃO entra no payload: só os últimos dígitos.
  "campaign.suppression_added",
  "campaign.suppression_removed",
  // Padrões de campanha da organização (janela de atribuição de resposta e o
  // ritmo que campanha nova herda). Auditável porque muda o comportamento de
  // TODA campanha futura, e a de atribuição muda a métrica das já enviadas.
  "campaign.settings_updated",
  // ── Sons dos avisos da Central (migration 0313) ─────────────────────────
  // O arquivo de som que a organização escolheu para o pedido de pessoa — e a
  // volta ao bipe do produto.
  "settings.notification_sound_updated",
  "settings.notification_sound_removed",
  // Importador de clínicas (scripts/importar-clinicas.ts): vínculo criado pela
  // planilha da agência, sem convite. O convite, quando pedido com --convidar,
  // audita `member.invited` pelo caminho de sempre.
  "member.added_by_import",
  // Biblioteca de mídias (migration 0326). Envio é auditado pelo handler de mensagens.
  "media_library.item_created",
  "media_library.item_updated",
  "media_library.file_replaced",
  "media_library.file_removed",
  "media_library.consent_recorded",
  "media_library.consent_revoked",
  "media_library.item_deleted",
  // migration 0351: reinício do teste de um número da lista de teste do canal.
  "contact.teste_reiniciado",
  // Negócio ganho abriu o card de pós-venda por automação (porte do upstream PR 2787).
  "lead.post_sale_opened",
  // migration 0366: a marca "sempre atendimento humano" do contato (porte do upstream PR 2671).
  "contact.always_human_set",
  "contact.always_human_cleared",
  // migration 0370: o administrador recomeçou o radar de risco a partir de um
  // instante (`settings.radar.desde`), ou desfez o recomeço. Metadata: desde e antes.
  "radar.recomecado",
  "radar.recomeco_desfeito",
  // migration 0372: o contato saiu do Inbox (ou voltou). Metadata: origem
  // (tela_do_contato | inbox) e, pelo Inbox, a conversa de onde veio o gesto.
  "contact.inbox_hidden",
  "contact.inbox_unhidden",
  // migration 0381: o administrador ligou ou desligou a regra do RQE dos
  // comentários do Instagram (`settings.medico_sem_rqe`). `resourceId` é a
  // organização; metadata: ligada.
  "comment.regra_do_rqe_alterada",
  // Assinatura do emissor (portado do DeskcommCRM, PR #2079): quem ligou ou
  // desligou o nome de quem fala nas mensagens ao cliente. Metadata: humanos,
  // ia, nome_ia.
  "settings.message_signature_updated",
  // #2593: o TELEFONE de uma ficha SEM número foi GRAVADO na hora, sem decisão
  // humana, quando o agente ouviu o número na conversa — `proporDadoDoContato`
  // só toma este caminho com `phone_number` vazio e valor em E.164, e a trava
  // é o `phone_number is null` no UPDATE. Também os campos de cadastro vazios
  // (`origem: "cadastro_de_ficha_vazia"`, sem o valor no metadata). Distinguir de `field_proposed` é o
  // que permite responder "quantos números entraram sozinhos, e de quem".
  "contact.field_auto_applied",
  // #2593, item 1 do CR: um administrador ligou ou desligou a escrita
  // automática do telefone de ficha vazia (`organizations.settings.crm
  // .telefone_de_ficha_vazia`). Precisa de código próprio porque é a DECISÃO
  // que passa a permitir escrita sem decisão humana: quem auditar a ficha de um
  // cliente precisa encontrar o ato administrativo que abriu a porta, e não só
  // as gravações que ela deixou passar.
  "crm.telefone_de_ficha_vazia_alterado",
  // Irmã da de cima: ligou/desligou a escrita automática do cadastro de ficha
  // vazia (`settings.crm.cadastro_de_ficha_vazia` — nome completo, CPF,
  // e-mail, nascimento, endereço). As gravações saem como
  // `contact.field_auto_applied` com `origem: "cadastro_de_ficha_vazia"`.
  "crm.cadastro_de_ficha_vazia_alterado",
  // Migration 0407: um administrador ligou ou desligou a extração silenciosa
  // de cadastro (`organizations.settings.crm.extracao_silenciosa`). Mesmo
  // motivo do código acima: é o ato que abre a escrita sem decisão humana. As
  // gravações que ela faz saem como `contact.field_auto_applied` (com
  // `origem: "extracao_silenciosa"`), e as divergências como
  // `contact.field_proposed`.
  "crm.extracao_silenciosa_alterada",
  /** Bônus da equipe (migration 0392). A metadata NUNCA leva valores, metas ou nomes. */
  "bonus.programa_criado",
  "bonus.regras_alteradas",
  "bonus.aprovador_transferido",
  "bonus.fila_montada",
  "bonus.ligacao_registrada",
  "bonus.stories_lidos",
  "bonus.stories_lancados",
  /** O dono ou o platform admin assumiu a aprovação de quem saiu da equipe. Metadata: só o UUID anterior. */
  "bonus.aprovador_assumido",
  /**
   * "Não são a mesma pessoa" (porte do #3640): o par sugerido pelo nome saiu da
   * lista de Duplicados. A trilha guarda só os dois ids, nunca nome nem telefone.
   */
  "contact.duplicate_dismissed",
  // Exames do WhatsApp → Prontuário. LEITURA pela chave de mídia do Prontuário
  // (lib/audit/leitura.ts): a lista (ids, quantidade, dias) e o arquivo (mime,
  // tamanho, contato). Nunca nome do arquivo nem conteúdo.
  "prontuario.media_listed",
  "prontuario.media_downloaded",
  // O botão "Enviar ao prontuário": o envio confirmado (metadata: contact_id,
  // ja_existia) e TODA tentativa sem sucesso (contact_id, codigo, status e
  // código do Prontuário, tentativas). Nunca exam_id, nome nem conteúdo.
  "prontuario.exam_sent",
  "prontuario.exam_send_failed",
  // Inscrições vivas levadas para a versão ativa do fluxo (metadata: totais e
  // contagem por versão de origem). O dry-run não muda nada e não audita.
  "followup_flow.enrollments_migrated",
  // Mensagem de texto agendada na conversa (porte do DeskcommCRM #4131, envio
  // único). `dispatched` é o cron entregando ao envio, não "enviada": a mensagem
  // pode ficar em `queued`. Nunca o texto no metadata.
  "scheduled_message.created",
  "scheduled_message.updated",
  "scheduled_message.cancelled",
  "scheduled_message.dispatched",
  "scheduled_message.failed",
  // Campanha preparada que voltou a rascunho para corrigir texto ou público: a
  // lista montada foi DESCARTADA (metadata: quantos). Só vale antes de qualquer
  // envio — mas tira gente de uma lista conferida, e isso pede rastro.
  "campaign.reverted_to_draft",
  // Venda registrada à mão num negócio (Vendas registradas, migration 0423):
  // conta no painel de vendas pela DATA dela, em qualquer etapa. Metadata com
  // lead, valor e data — nunca a observação, que é texto livre.
  "venda.registrada",
  "venda.apagada",
  "marketing.resumo_enviado",
  // A agenda da Clinicorp (migration 0433). A credencial registra QUE mudou
  // (primeira_vez, token_trocado), nunca o valor; a cópia registra contagens e o
  // motivo da falha, nunca a resposta da Clinicorp (traz paciente).
  "agenda.clinicorp_credencial_salva",
  "agenda.clinicorp_profissionais_mapeados",
  "agenda.clinicorp_desligada",
  "agenda.clinicorp_copiada",
  // Endereço do webhook gerado (migration 0434): registra se TROCOU um anterior,
  // nunca o token nem o hash.
  "agenda.clinicorp_webhook_gerado",
  // Importação do relatório exportado (migration 0435): só contagens (recebidos,
  // gravados, passados), nunca horário, pessoa ou nada do arquivo.
  "agenda.clinicorp_importada",
  // Marcar também na Clinicorp (migration 0446). A configuração registra ligada e
  // contagens; cada ida à Clinicorp registra o resultado (criada, remarcada,
  // desmarcada, falhou) e o motivo NOSSO, nunca nome, telefone ou e-mail do paciente.
  "agenda.clinicorp_marcacao_configurada",
  "agenda.clinicorp_marcacao",
  // O paciente confirmou a presença respondendo ao lembrete (migration 0441).
  // Ator sistema; metadata com appointment_id e source, nunca o texto dele.
  "agenda.paciente_confirmou",
  // "Chegou" marcado e desfeito pela recepção, e "Em atendimento" pela integração
  // do Prontuário (migration 0447). Metadata só com appointment_id (e o token, no
  // "Em atendimento"), nunca dado do paciente.
  "agenda.appointment_arrived",
  "agenda.appointment_arrival_undone",
  "agenda.appointment_attending",
  // "Pausar a IA" do Início: a IA da organização inteira para e volta (lib/ai/pausa-geral.ts).
  "ai.organization_paused",
  "ai.organization_resumed",
  // Avisos ao responsável (migration 0456, spec 2026-12-05). O metadata do
  // primeiro diz só `preenchido`, nunca o número.
  "team.whatsapp_avisos_changed",
  // "Enviar teste" do mesmo número; metadata só `user_id`, nunca o número.
  "team.whatsapp_avisos_testado",
  "ai.responsaveis_por_assunto_configurados",
  "ai.aviso_ao_responsavel_entregue",
] as const;

/** Um código de auditoria. Derivado de `AUDIT_ACTIONS` — não redigite a lista. */
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
