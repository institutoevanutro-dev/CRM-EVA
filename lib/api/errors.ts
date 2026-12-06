/**
 * Códigos de erro canônicos da API DeskcommCRM.
 *
 * Adicionar novo código:
 *  1. Adicionar à enum/constante abaixo
 *  2. Documentar em docs/specs/<spec>.md
 *  3. Sem renomear código existente — versionar em /api/v2/ se precisar quebrar
 */

export const ApiErrorCodes = {
  // 400 — body / params
  invalid_request: "invalid_request",
  validation_failed: "validation_failed", // Zod retornou erros de schema (422 também aceita)
  invalid_cursor: "invalid_cursor",

  // 401 — auth
  unauthorized: "unauthorized", // segredo interno inválido/ausente (rotas host↔app, ex. system/agent)
  unauthenticated: "unauthenticated",
  token_expired: "token_expired",
  token_revoked: "token_revoked",
  invalid_credentials: "invalid_credentials",
  mfa_required: "mfa_required",
  auth_in_query_forbidden: "auth_in_query_forbidden",

  // 403 — authz
  forbidden: "forbidden",
  forbidden_role: "forbidden_role",
  forbidden_scope: "forbidden_scope", // platform admin `support_readonly` tentando escrever
  forbidden_tenant: "forbidden_tenant",
  lgpd_anonymization_irreversible: "lgpd_anonymization_irreversible",

  // 404
  not_found: "not_found",

  // ⚠️ AGENDA — declarados AQUI, e não no `fail()`, porque `fail()` NÃO protege.
  //
  // A assinatura é `code: ApiErrorCode | (string & {})`, e o segundo ramo aceita
  // qualquer string: um `"slot_taken"` inventado no call site vira contrato de
  // wire sem passar por lista nenhuma, e o consumidor do outro lado nunca sabe
  // que ele existe. Quem confia que a união protege está lendo o arquivo errado.
  agenda_horario_indisponivel: "agenda_horario_indisponivel",
  agenda_fora_da_jornada: "agenda_fora_da_jornada",
  agenda_tipo_desativado: "agenda_tipo_desativado",
  agenda_sem_responsavel: "agenda_sem_responsavel",
  agenda_disponibilidade_invalida: "agenda_disponibilidade_invalida",
  agenda_ja_cancelado: "agenda_ja_cancelado",
  // 422: mudar só a duração para um fim que já passou (a borda do card na grade).
  agenda_horario_passado: "agenda_horario_passado",
  agenda_listagem_sem_recorte: "agenda_listagem_sem_recorte",
  // 422: o profissional escolhido não atende este procedimento (o tipo tem outro
  // dono) ou não atende nesta unidade (a jornada dele diz onde atende). A tela
  // já não oferece nenhum dos dois; a rota recusa para a REST e a IA também.
  agenda_procedimento_de_outro_profissional: "agenda_procedimento_de_outro_profissional",
  agenda_unidade_fora_da_jornada: "agenda_unidade_fora_da_jornada",
  // 422: "Quem converteu" (migration 0422) aponta para alguém que não é membro
  // ativo da organização. O id vem do corpo do pedido.
  agenda_quem_converteu_fora_da_equipe: "agenda_quem_converteu_fora_da_equipe",
  // 422: tipo com `requires_patient` (migration 0411) marcado sem `contact_id`.
  patient_required: "patient_required",
  // Código PRÓPRIO, e não o `unprocessable_entity` genérico: quem recebe isto
  // precisa saber que o `lead_id` mandado não é um negócio do funil (é quase
  // sempre um id de CONTATO — ver #509/#540) e que a correção é trocar o
  // parâmetro, não tratar como indisponibilidade.
  //
  // Quem recebe é a TELA da agenda: a rota só aceita sessão (`requireRole`), e
  // nenhum Bearer a alcança — o proxy devolve 401 antes. Se um dia ela passar a
  // aceitar token, este comentário ganha o integrador de volta.
  agenda_listagem_alvo_nao_e_lead: "agenda_listagem_alvo_nao_e_lead",

  // 409 — conflito
  idempotency_conflict: "idempotency_conflict",
  // PATCH /api/v1/agenda/agendamentos com `patient_confirmed: true` (migration
  // 0441): o compromisso não aceita "Paciente confirmou" — sem paciente, fora de
  // "Agendado", já começou ou mudou de revisão desde que a tela o leu.
  appointment_patient_confirmation_not_applicable: "appointment_patient_confirmation_not_applicable",
  state_conflict: "state_conflict",
  invalid_state: "invalid_state", // resposta a um agent_case que saiu de awaiting_human (spec 15 §7)
  tenant_already_exists: "tenant_already_exists",
  // POST /api/v1/contacts com telefone já cadastrado na mesma organização
  // (índice uniq_contacts_org_phone). O corpo traz `details.contact_id` para a
  // tela oferecer o contato existente em vez de só mostrar que deu erro.
  contact_exists: "contact_exists",
  // POST /api/v1/contacts/merge cuja ficha que FICA está ligada ao prontuário,
  // sem `confirmar_ficha_do_prontuario: true`: as mensagens (e os exames) da
  // outra ficha passariam a ser deste paciente. A tela mostra o aviso e a caixa.
  prontuario_confirmar_juncao: "prontuario_confirmar_juncao",
  // Mover ou reabrir um card bate no índice único `crm_leads_clone_aberto_no_funil_uidx`
  // (migration 0440; porte de DeskcommCRM PR #5294): o mesmo negócio de origem já
  // tem uma cópia ABERTA neste funil. Régua em `lib/leads/copia-aberta-no-funil.ts`.
  copia_aberta_no_funil: "copia_aberta_no_funil",
  duplicate_external_id: "duplicate_external_id",
  event_gone: "event_gone", // resend de run cujo event_log original foi apagado (on delete set null)
  no_actions_to_resend: "no_actions_to_resend", // resend de regra que não tem mais nenhuma ação de webhook — reenviar nada não é sucesso
  next_action_absent: "next_action_absent", // decisão sobre proposta que não existe (mais) [wave 4]
  next_action_changed: "next_action_changed", // o agente reescreveu a proposta entre o render e o clique
  channel_archived: "channel_archived", // ação sobre canal que o usuário excluiu (a linha só sobrevive como âncora das FKs)
  knowledge_source_type_in_use: "knowledge_source_type_in_use", // já existe fonte ATIVA daquele tipo para o agente (índice ai_knowledge_sources_unique_per_agent)
  voice_already_paired: "voice_already_paired", // POST /voice/sessions/pair com aparelho já vinculado — a saída é DELETE /voice/sessions, nunca re-parear por cima (ver a rota)

  // 422 — semântica
  unprocessable_entity: "unprocessable_entity",
  channel_without_session: "channel_without_session", // operação de sessão (reiniciar, parear) pedida a canal que não tem sessão no transporte — o oficial
  janela_fechada: "janela_fechada", // POST /messages por token/agente com texto livre fora das 24h do canal oficial (131047) — a saída é modelo aprovado (porte do original #1677)
  numero_sem_whatsapp: "numero_sem_whatsapp", // abrir conversa: o canal respondeu que nenhuma grafia do telefone tem conta (porte do original #5298)
  // POST /api/v1/messages/{id}/retry (lib/messaging/reenvio.ts): a regra não permite reenviar (403),
  // a mensagem pode ter chegado e falta a confirmação (409), ou outro toque já travou a linha (409).
  reenvio_indisponivel: "reenvio_indisponivel",
  confirmacao_necessaria: "confirmacao_necessaria",
  reenvio_em_curso: "reenvio_em_curso",
  // POST /api/v1/messages/{id}/forward (lib/inbox/encaminhar-mensagem.ts): a origem não tem o que
  // encaminhar (apagada, sem conteúdo, cartão de contato, mídia que não chegou) ou o destino não é desta organização.
  nao_encaminhavel: "nao_encaminhavel",
  destino_invalido: "destino_invalido",
  // GET /api/v1/messages/{id}/media?formato=aac: o conversor do processo está cheio (503 com Retry-After)
  // ou o ffmpeg não converteu (502).
  conversor_ocupado: "conversor_ocupado",
  conversao_indisponivel: "conversao_indisponivel",
  invalid_state_transition: "invalid_state_transition",
  invalid_owner: "invalid_owner", // novo dono não é membro ativo agent+ da org (bulk assign, G3-04)
  // PATCH /api/v1/team/{id}/whatsapp-avisos com número para quem não atende (viewer, provider):
  // ele nunca recebe aviso, e a ingestão descartaria as mensagens desse número. Limpar é permitido.
  membro_nao_atende: "membro_nao_atende",
  // POST /api/v1/team/{id}/whatsapp-avisos/teste ("Enviar teste"): o membro ainda não salvou número
  // (422), nenhum WhatsApp da clínica conectado (409), janela de envio fechada agora (409) ou o canal
  // não confirmou o envio (502). Cada um pede uma ação diferente de quem clicou.
  sem_whatsapp_de_avisos: "sem_whatsapp_de_avisos",
  canal_de_avisos_indisponivel: "canal_de_avisos_indisponivel",
  fora_da_janela_de_envio: "fora_da_janela_de_envio",
  envio_nao_confirmado: "envio_nao_confirmado",
  not_dismissable: "not_dismissable", // POST /contacts/duplicates/dismiss: par de mesmo telefone ou e-mail não se dispensa — junta-se (porte do #3640)
  trigger_kind_not_implemented: "trigger_kind_not_implemented", // publish de followup-flow com kind sem motor de enrollment (stage_change/conversation_end)

  // 415 — tipo de mídia
  unsupported_media_type: "unsupported_media_type",
  // SVG recusado como logo. Código PRÓPRIO e não o genérico acima porque a pessoa
  // que sobe um SVG fez a coisa mais natural do mundo (é o formato em que um
  // designer entrega logo) e precisa ler "mande PNG ou JPG", não "tipo de mídia
  // não suportado". A razão da recusa está em lib/branding/logo-arquivo.ts.
  logo_svg_recusado: "logo_svg_recusado",

  // 413
  payload_too_large: "payload_too_large",

  // 429
  rate_limited: "rate_limited",

  // ─── ANÚNCIOS, eixo de LEITURA (0214) ───
  //
  // Declarados aqui pelo mesmo motivo que os da Agenda: `fail()` aceita
  // `(string & {})`, então um código inventado no call site vira contrato de
  // wire sem passar por lista nenhuma. E estes precisam ser distinguíveis pelo
  // cliente — a tela mostra uma frase DIFERENTE para cada um, porque cada um
  // pede uma ação diferente de quem lê (colar token novo, refazer o token com
  // `ads_read`, esperar a cota, ou avisar quem mantém o sistema).
  ads_sem_conexao: "ads_sem_conexao",
  ads_token_invalido: "ads_token_invalido",
  ads_permissao_insuficiente: "ads_permissao_insuficiente",
  ads_limite_de_chamadas: "ads_limite_de_chamadas",
  ads_campo_invalido: "ads_campo_invalido",
  ads_cifra_indisponivel: "ads_cifra_indisponivel",

  // ─── CHAMADA DE VOZ (spec 18, migration 0234) ───
  //
  // Três recusas que pedem TRÊS ações diferentes de quem lê, e por isso não
  // podem colapsar num genérico. A tela e a IA precisam distinguir:
  //
  //   • a organização não ligou a feature      → um admin liga em Segurança;
  //   • o admin tentou ligar sem aceitar o risco → ler o aviso e confirmar;
  //   • a instalação não oferece o serviço      → falar com quem administra a
  //     VPS; nenhum clique na tela resolve.
  //
  // O terceiro é 503 (dependência de instalação, como `waha_not_configured`);
  // os dois primeiros são 422 (recurso desligado por configuração da própria
  // organização, como `agenda_tipo_desativado`).
  voice_desligada_na_organizacao: "voice_desligada_na_organizacao",
  voice_risco_nao_aceito: "voice_risco_nao_aceito",
  voice_indisponivel_na_instalacao: "voice_indisponivel_na_instalacao",
  // 503: a leitura do estado não voltou. Separado dos dois acima de propósito —
  // "não sei" não pode se disfarçar de "está desligada", que mandaria a pessoa
  // procurar um interruptor quando o problema é o banco.
  voice_estado_indeterminado: "voice_estado_indeterminado",

  // ─── NEGÓCIOS E FUNIL (issues #917 e #922) ───
  //
  // Onze códigos de wire que a família de `/api/v1/leads` já emitia — alguns há
  // meses — sem passar por esta lista. Pelo mesmo motivo dos blocos acima:
  // `fail()` aceita `(string & {})`, então o código nasce no call site e vira
  // contrato sem ninguém decidir que virou. `grep` de cada um contra este
  // arquivo devolvia zero, inclusive para `lead_stage_changed_concurrent` e
  // `pipeline_immutable_use_clone`, que são contrato de wire em produção.
  //
  // Registrados JUNTOS, e não só os dois que o lote acrescentou, porque corrigir
  // por instância deixa as irmãs de fora — e elas não se parecem por fora.
  //
  // 409: a trava otimista do arrasto (`expected_updated_at` não bate).
  lead_stage_changed_concurrent: "lead_stage_changed_concurrent",
  // 422, o motivo da perda: exigido quando a escrita fecharia o negócio como
  // perdido, e recusado quando não está no vocabulário do funil. Um pede
  // informar, o outro pede escolher da lista — colapsá-los mandaria quem já
  // informou um motivo digitar outra vez.
  lost_reason_required: "lost_reason_required",
  lost_reason_invalid: "lost_reason_invalid",
  // 422, a fronteira do funil (P-01): a etapa é de outro funil, e o caminho para
  // levar o negócio até lá é o clone, não o arrasto.
  pipeline_immutable_use_clone: "pipeline_immutable_use_clone",
  stage_pipeline_mismatch: "stage_pipeline_mismatch",
  // 422, as recusas do clone — cada uma pede uma ação diferente de quem lê:
  // escolher outro funil, reabrir o negócio, escolher outra etapa, configurar
  // uma etapa de entrada, ou configurar uma etapa de perda no funil de origem.
  pipeline_unchanged: "pipeline_unchanged",
  lead_not_open: "lead_not_open",
  stage_destino_terminal: "stage_destino_terminal",
  pipeline_without_initial_stage: "pipeline_without_initial_stage",
  pipeline_no_lost_stage: "pipeline_no_lost_stage",
  // 404: o funil de destino não existe (ou não é desta organização).
  pipeline_not_found: "pipeline_not_found",

  // ─── Módulo CAMPANHAS (migration 0264, Spec 12 §17) ───
  campanha_nao_encontrada: "campanha_nao_encontrada", // 404
  // 409: a ação não cabe no estado atual. A mensagem diz os DOIS estados, porque
  // "estado inválido" sem dizer qual manda o operador adivinhar.
  campanha_estado_invalido: "campanha_estado_invalido",
  campanha_nao_editavel: "campanha_nao_editavel", // 409: só rascunho aceita edição
  campanha_preparando: "campanha_preparando", // 409: preparação em andamento
  campanha_sem_audiencia: "campanha_sem_audiencia", // 422: o recorte não achou ninguém
  // 422: achou gente, e nenhuma pode receber (todos bloqueados/sem telefone). É
  // diferente de audiência vazia: o filtro está certo e a lista é que não presta.
  campanha_sem_elegiveis: "campanha_sem_elegiveis",
  campanha_canal_indisponivel: "campanha_canal_indisponivel", // 409: conexão fora do ar ou de outra org
  campanha_agenda_invalida: "campanha_agenda_invalida", // 422: data no passado
  campanha_conteudo_invalido: "campanha_conteudo_invalido", // 422: texto vazio ou variável que não existe
  campanha_base_legal_invalida: "campanha_base_legal_invalida", // 422: interesse legítimo sem referência da LIA

  // ─── Exames do WhatsApp → Prontuário ───
  // 409: a mídia ainda não foi guardada pelo CRM (o worker de persistência não terminou).
  midia_ainda_nao_disponivel: "midia_ainda_nao_disponivel",
  // Desfechos do botão "Enviar ao prontuário" (POST /api/v1/messages/{id}/prontuario).
  // Nunca 429/503 ao navegador: o apiClient repetiria o POST sozinho.
  paciente_nao_vinculado: "paciente_nao_vinculado", // 409
  vinculo_nao_confirmado: "vinculo_nao_confirmado", // 409: o Prontuário ainda não confirmou o vínculo
  midia_em_outro_paciente: "midia_em_outro_paciente", // 409: o arquivo já está no prontuário de outro paciente
  contato_com_varios_pacientes: "contato_com_varios_pacientes", // 409
  midia_nao_encontrada: "midia_nao_encontrada", // 422
  formato_nao_aceito: "formato_nao_aceito", // 422
  grande_demais: "grande_demais", // 422: acima de 10 MiB
  fora_do_prontuario: "fora_do_prontuario", // 422: não é PDF/foto recebida pelo WhatsApp nos últimos 60 dias
  prontuario_desligado: "prontuario_desligado", // 409: a integração não está ligada nesta organização
  prontuario_configuracao: "prontuario_configuracao", // 502: configuração inválida aqui ou lá
  prontuario_indisponivel: "prontuario_indisponivel", // 502
  prontuario_sem_acesso_ao_crm: "prontuario_sem_acesso_ao_crm", // 502: o Prontuário não conseguiu ler o arquivo no CRM

  // ─── Marca central (Plano 6) ───
  // 409: com `CONTA_URL`, nome, cor e logo da clínica são escritos na Conta Eva Link, não aqui.
  marca_na_conta: "marca_na_conta",

  // 500 / upstream
  internal_error: "internal_error",
  upstream_unavailable: "upstream_unavailable",
  unavailable: "unavailable", // 503: dependência de config ausente (ex.: pool do engine sem SUPABASE_DB_URL)
  waha_error: "waha_error",
  wacalls_error: "wacalls_error", // 502: o serviço de chamada de voz recusou ou não respondeu
  wacalls_not_connected: "wacalls_not_connected", // 503 + Retry-After: sessão pareada cujo socket com o WhatsApp caiu por um instante (ver `wacallsSemConexao`)
  ai_provider_error: "ai_provider_error",
  nuvemshop_error: "nuvemshop_error",
  // Jev (System One): ligar sem a chave da instalação, ou sem o aceite do administrador.
  jev_sem_chave: "jev_sem_chave",
  jev_aceite_ausente: "jev_aceite_ausente",
} as const;

export type ApiErrorCode = (typeof ApiErrorCodes)[keyof typeof ApiErrorCodes];
