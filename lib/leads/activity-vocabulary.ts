/**
 * O vocabulário da timeline — fonte ÚNICA, escrita e leitura.
 *
 * Esta é a terceira vez, nesta entrega, que duas listas de strings que
 * precisavam concordar viviam em arquivos diferentes: o LGPD dizia
 * `customer_redact` e o banco exigia `redact`; os workers filtravam pelo
 * vocabulário errado; e aqui a tela conhecia 13 rótulos com ponto
 * (`lead.stage_changed`) enquanto o banco grava 5 com underscore
 * (`stage_changed`). Interseção: ZERO. Toda linha que já existiu caiu no
 * fallback e mostrou o nome cru do tipo.
 *
 * O gate é o compilador: `ACTIVITY_LABELS` é `Record<ActivityType, string>`
 * EXAUSTIVO. Tipo novo sem rótulo não compila — não existe caminho para
 * divergir em silêncio de novo.
 *
 * Deliberadamente SEM check constraint no banco: um clone com tipo legado que
 * não conhecemos quebraria no `update.sh` (doutrina de migrations). O banco
 * aceita; quem escreve daqui é que fica preso ao vocabulário.
 */
export type ActivityType =
  // Spec 17: o lead nasceu da primeira mensagem. Sem esta linha na timeline, o
  // card aparece no kanban sem que ninguém saiba de onde veio — e "apareceu
  // sozinho" é como se perde a confiança num automatismo.
  | "lead_created"
  | "stage_changed"
  /** Um humano desfez ou redirecionou o que a IA tinha movido (spec 17 passo 5). */
  | "agent_move_corrected"
  | "note"
  | "ai_turn"
  | "send_vetoed"
  | "handoff_triggered"
  | "handoff_resolved"
  | "next_action_approved"
  | "next_action_dismissed"
  | "lead_edited"
  | "lead_cooled"
  | "lead_reactivated"
  | "reactivation_accepted"
  | "reactivation_dismissed"
  | "reactivation_expired"
  | "followup_scheduled"
  // DECISÃO 22 — a agenda na timeline do lead. `appointment_completed` e
  // `appointment_no_show` são o PAR que a DECISÃO 17 exige: sem os dois,
  // "aconteceu" e "faltou" não chegam à timeline, e o Radar não distingue lead
  // atendido de lead que sumiu. A lista-espelho vive em `lib/agenda/tipos.ts`
  // (`ATIVIDADES_DA_AGENDA`), e o compilador amarra as duas lá.
  | "appointment_scheduled"
  | "appointment_rescheduled"
  | "appointment_cancelled"
  | "appointment_completed"
  | "appointment_no_show"
  /** Lançado por engano ou de teste (migration 0364): sai da Agenda, a linha fica. */
  | "appointment_excluded"
  /** O paciente respondeu SIM ao lembrete (migration 0441). O status não muda: é marca à parte. */
  | "appointment_patient_confirmed"
  /** A recepção marcou que o paciente chegou (migration 0447). O status não muda: é marca à parte. */
  | "appointment_patient_arrived"
  /**
   * A recepção desfez o "Chegou" marcado por engano (0447). A linha da chegada
   * fica: esta diz que ela foi engano, sem apagar o que a timeline já contou.
   */
  | "appointment_patient_arrival_undone"
  | "followup_cancelled"
  /**
   * As quatro formas de INTERVIR num follow-up em andamento, sem matá-lo.
   * Antes delas, a única saída era cancelar — e quem lesse a timeline via o
   * fluxo sumir sem saber se alguém desistiu ou se ele terminou.
   */
  | "followup_paused"
  | "followup_resumed"
  | "followup_snoozed"
  | "followup_step_skipped"
  | "demand_closed"
  | "promise_unowned"
  /**
   * O respondente disse NÃO no formulário de captação (ex.: Respondi). A
   * recusa é sinal, não ausência de sinal — sem linha na timeline, "por que
   * ninguém mandou WhatsApp pra este lead" fica sem resposta visível, e é
   * justamente esse silêncio que a automação de 1º toque precisa respeitar.
   */
  | "consent_declined"
  /**
   * Classificação inicial (ver `lib/leads/classificacao-inicial.ts`) bateu um
   * dos 3 motivos exatos de desqualificação. Igual a `consent_declined`: o
   * "não" é sinal — sem esta linha, um lead que some do funil comercial de
   * primeiro toque parece esquecido, não desqualificado por regra.
   */
  | "lead_disqualified"
  /**
   * Classificação inicial pediu olho humano antes de classificar. São TRÊS
   * motivos possíveis — conflito de identidade (o nome do envio diverge do já
   * gravado no contato casado por telefone/e-mail), sinal de spam, ou
   * contradição entre o que a empresa diz investir hoje e o que diz ser
   * viável. Qual deles foi vai no `reason` da atividade; o rótulo não nomeia
   * um só, porque nomear um dos três seria descrever errado os outros dois.
   * Sem linha, ninguém sabe que o lead está parado esperando alguém decidir.
   */
  | "lead_needs_review"
  /**
   * A TROCA DE COMANDO ENTRE PESSOAS. A ida e a volta IA↔humano já estavam aqui
   * (`handoff_triggered`/`handoff_resolved`); assumir, transferir e liberar não
   * geravam linha nenhuma — grep nas três rotas devolvia zero. O efeito era uma
   * timeline em que o cliente saía do automático, alguém resolvia, e a conversa
   * reaparecia com outro dono sem nada explicando a passagem.
   *
   * Não vieram como tabela nova de propósito: a auditoria de atribuição
   * (`conversation_assignment_events`) existe, é append-only e serve ao
   * roteamento — mas uma SEGUNDA linha do tempo ao lado desta, no mesmo painel,
   * seria dois lugares contando a mesma história.
   */
  | "conversation_claimed"
  | "conversation_transferred"
  | "conversation_released"
  | "conversation_ai_paused"
  /**
   * Chamada de voz WhatsApp (WaCalls, spec 18) encerrada — gravada na timeline
   * junto com mensagens/notas. Emitida pela ponte de eventos do worker
   * (`lib/wacalls/events-bridge.ts`) ao receber `call-ended`, via
   * `emitAgentActivityForContact` (mesmo roteador contato→lead que o resto do
   * sistema usa, `sourceModule: 'voice_calls'`).
   */
  | "voice_call"
  /**
   * Chamada de voz que TOCOU e ninguém atendeu.
   *
   * Tipo próprio, e não um campo dentro de `voice_call`, porque quem decide o
   * que fazer com esta linha é um TRIGGER que só enxerga `new.type`:
   * `fn_update_last_activity_at` (migration 0079) carimba `last_activity_at`
   * pela lista positiva de tipos. Uma ligação atendida quebra o silêncio do
   * negócio; um telefone que tocou sem resposta é constatação de silêncio, e
   * carimbar ali esfriaria o Radar de Risco por um contato com quem ninguém
   * falou. Os dois desfechos precisam ser distinguíveis lá dentro.
   */
  | "voice_call_missed"
  /**
   * Ligação FEITA pelo CRM que ninguém atendeu. Não é "perdida": quem discou
   * sabe que ninguém pegou, e o rótulo da linha do tempo sai do TIPO — gravar
   * `voice_call_missed` aqui escrevia "Chamada de voz perdida" no negócio de
   * quem acabou de ligar. Fora da lista positiva de `fn_update_last_activity_at`
   * pelo mesmo motivo de `voice_call_missed`: ninguém falou com ninguém.
   */
  | "voice_call_unanswered"
  /**
   * A TAREFA COMBINADA, na linha do tempo do negócio (migration 0210).
   *
   * "Ligar de volta na terça" só existe por causa de um negócio. Sem estas duas
   * linhas, quem abre o card vê a conversa parar e não sabe que há um retorno
   * marcado — e "por que ninguém falou com este cliente?" fica sem resposta
   * visível, que é o modo de morte que `consent_declined` já documenta aqui.
   *
   * São DUAS e não uma pelo mesmo motivo de `appointment_completed`/
   * `appointment_no_show`: "foi combinado" e "foi feito" são fatos diferentes, e
   * só o par permite distinguir o que ainda está pendurado do que já fechou.
   */
  | "task_created"
  | "task_completed"
  /**
   * DOIS CADASTROS DA MESMA PESSOA VIRARAM UM. Emitido por
   * `fn_mesclar_contatos` (migration 0215) em cada negócio que o contato
   * vencedor passou a ter — inclusive nos que ELE não tinha e herdou do
   * perdedor, que é justamente onde a linha explica por que o negócio mudou de
   * dono sem ninguém o ter movido.
   *
   * ⚠️ O emissor é SQL, e é a única linha deste vocabulário que o compilador
   * não amarra ao escritor: a função grava o literal `'contacts_merged'`. Se
   * alguém renomear a constante daqui, renomeie no corpo da função também — a
   * coluna `crm_lead_activities.type` é de vocabulário ABERTO (sem CHECK, por
   * doutrina de migrations), então o banco aceitaria a divergência calado e a
   * timeline cairia no fallback.
   */
  | "contacts_merged"
  /**
   * UMA REVISÃO DE SUPERVISÃO TERMINOU (migration 0265). Um agente supervisor
   * conferiu o que outro agente — ou uma pessoa da equipe — acabou de concluir
   * nesta conversa. A linha diz o desfecho em códigos (EXE/RECOM/BLOQ) e aponta
   * para o registro da revisão; nunca carrega o que o paciente disse. Quando a
   * revisão MOVE o card, a linha de `stage_changed` sai também, como em
   * qualquer outra mão que move.
   */
  | "supervision_review"
  /**
   * O negócio nasceu da TROCA DE FUNIL (`POST /api/v1/leads/[id]/clone`).
   *
   * ⚠️ Não é `lead_created`: aquele rótulo diz "Entrou pelo WhatsApp", e este
   * negócio não entrou por canal nenhum — ele veio de outro funil, e é isso que
   * quem abre o card no destino precisa ler. O outro lado da troca é a
   * `demand_closed` da origem, com a razão "Levado para o funil X".
   */
  | "moved_from_pipeline"
  /**
   * O AGENTE PASSOU A CONVERSA PARA OUTRO ASSUNTO DO ROTEADOR
   * (`transfer_to_subject`, `lib/agent-engine/agent/passagem-de-assunto.ts`).
   * Sem esta linha a recepção via o agente da conversa mudar e mais nada: a
   * decisão ficava só em `ai_router_decisions`, que tela nenhuma lê. A razão
   * diz os dois assuntos, os dois agentes e o motivo que o agente informou.
   */
  | "subject_transferred"
  /**
   * A ETIQUETA DE CIDADE SEGUIU O ENDEREÇO (migration 0362). Emitido por
   * `fn_contato_etiqueta_de_cidade` quando a cidade do endereço estruturado
   * muda e as etiquetas "cidade: …" do contato mudam com ela. É a linha que
   * explica por que a etiqueta posta pela IA ou à mão foi trocada: o endereço
   * vence. Como `contacts_merged`, o emissor é SQL e grava o literal.
   */
  | "contact_city_tag_changed"
  /**
   * A VENDA GANHA ABRIU O CARD DE PÓS-VENDA (automação `lead.won` →
   * `create_or_move_lead` noutro funil, porte do upstream PR 2787). Fica na
   * linha do tempo da VENDA; o card novo recebe `moved_from_pipeline`. Fora da
   * lista positiva de `fn_update_last_activity_at`: ninguém falou com o cliente.
   */
  | "post_sale_opened"
  /**
   * O TELEFONE ENTROU SOZINHO NA FICHA (#2593).
   *
   * A exceção da spec 17 §4b — o dado ouvido é proposto, não gravado — só vale
   * para o telefone de um cadastro SEM número, e só com a opção da organização
   * ligada (`organizations.settings.crm.telefone_de_ficha_vazia`). Sem esta
   * linha, o número apareceria no cadastro e o ÚNICO registro seria a auditoria
   * (`contact.field_auto_applied`), que não tem tela: quem opera lê a timeline,
   * e "isso entrou sozinho" é exatamente o que ele precisa saber para não
   * achar que alguém digitou.
   *
   * Também o cadastro de ficha vazia (`settings.crm.cadastro_de_ficha_vazia`:
   * nome completo, CPF mascarado, e-mail, nascimento, endereço) e a extração
   * silenciosa, pelo `registrarDadoAplicadoNaTimeline`.
   *
   * Emitida por `registrarTelefoneAplicadoNaTimeline` — junto e não dentro do
   * UPDATE do telefone, porque a linha é rastro: falhar nela não pode desfazer
   * a escrita que ela descreve.
   */
  /** Ligação registrada pela fila do bônus da equipe (migration 0392). O resumo fica no item da fila. */
  | "call_logged"
  | "contact_field_auto_applied"
  /**
   * PÓS-CONSULTA E PRESENÇA (migration 0410). Emitidos por
   * `fn_appointment_recover` quando a presença encontra o contato já no mesmo
   * fluxo pós-consulta: `followup_superseded` — a consulta nova é mais recente
   * e o acompanhamento recomeçou por ela; `followup_not_reopened` — a consulta
   * é mais antiga (ou igual) que a do acompanhamento vivo ou recém-enviado, e
   * nada foi aberto. Sem a linha, "por que o pós-consulta mudou / não abriu"
   * fica sem resposta na tela.
   *
   * ⚠️ O emissor é SQL: a função grava o literal (constantes
   * `c_tl_trocado`/`c_tl_mantido` no corpo dela). Renomear aqui exige renomear
   * lá; `tests/invariants/agenda-presenca-pos-consulta.test.ts` lê as linhas
   * pelas constantes abaixo e reprova a divergência.
   */
  | "followup_superseded"
  | "followup_not_reopened";

/** Tipos que `fn_appointment_recover` grava (migration 0410). */
export const ATIVIDADE_POS_CONSULTA_TROCADO = "followup_superseded" satisfies ActivityType;
export const ATIVIDADE_POS_CONSULTA_NAO_REABERTO = "followup_not_reopened" satisfies ActivityType;

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  lead_created: "Entrou pelo WhatsApp",
  stage_changed: "Mudou de estágio",
  agent_move_corrected: "Correção do que o assistente tinha feito",
  note: "Anotação",
  ai_turn: "Atendimento da IA",
  send_vetoed: "Envio bloqueado",
  handoff_triggered: "Passou para humano",
  // A IDA existia e a VOLTA não: a linha do tempo mostrava o cliente saindo para
  // uma pessoa e nunca voltando, como se o atendimento tivesse parado ali. Meia
  // continuidade lida como continuidade — e é justamente na volta que quem lê
  // precisa saber que o combinado com a pessoa foi repassado ao agente.
  handoff_resolved: "Voltou para o atendimento automático",
  // A RECUSA é sinal, não ausência de sinal: "o humano viu e disse não" é o que
  // impede o agente de repropor o mesmo. Ignorar sem registro faz a IA insistir
  // no que já foi negado — por isso os dois lados geram atividade.
  next_action_approved: "Próxima ação aprovada",
  next_action_dismissed: "Próxima ação descartada",
  // Editar campo era INVISÍVEL na timeline: a IA deixava rastro e o humano não.
  // Não era "falta um emissor" — era meia continuidade vendida como
  // continuidade, e o dossiê teria mostrado só metade da vida do lead.
  lead_edited: "Dados do negócio alterados",
  // O NEGÓCIO ESFRIANDO É ACONTECIMENTO, não telemetria: é o sistema dizendo
  // "ninguém falou com esta pessoa dentro do prazo deste estágio". Sem linha na
  // timeline, o card mudaria de cor e o dossiê não teria explicação — e o
  // usuário concluiria que a timeline está incompleta, não que o negócio esfriou.
  lead_cooled: "Negócio esfriou",
  lead_reactivated: "Negócio voltou a andar",
  // As três decisões sobre a proposta de reativação. VENCER é uma delas: a
  // ausência de decisão humana é informação sobre o negócio, e a proposta some
  // do card justamente para não simular atenção — a timeline é onde isso fica
  // dito, senão o botão sumiria sem explicação.
  reactivation_accepted: "Retomada de contato aprovada",
  reactivation_dismissed: "Retomada de contato descartada",
  reactivation_expired: "Sugestão de retomada venceu sem decisão",
  // O RETORNO É O ANTI-MORTE (invariante 4): marcar e desmarcar são os dois
  // acontecimentos que decidem se a demanda continua viva. Sem as duas linhas,
  // o negócio some do radar (ou volta a ele) e a timeline não sabe explicar por
  // quê — e é justamente o cancelamento que o agente precisa enxergar ao
  // retomar, para não repropor o que uma pessoa já desmarcou.
  followup_scheduled: "Retorno agendado",
  // ⚠️ "Agendamento", não "Consulta". O produto é MULTI-NICHO por design:
  // imobiliária faz visita, agência faz call, obra faz vistoria. "Consulta
  // marcada" seria o vocabulário de UM nicho imposto aos outros quatro, que é o
  // que o `VISION.md` proíbe. Quem quiser a palavra do próprio ramo tem o
  // `vocabulary` do pipeline para isso — o rótulo padrão fica neutro.
  appointment_scheduled: "Agendamento marcado",
  appointment_rescheduled: "Agendamento remarcado",
  appointment_cancelled: "Agendamento cancelado",
  appointment_completed: "Agendamento realizado",
  appointment_no_show: "Não compareceu",
  // Neutro de propósito: "cancelado" diria que o cliente desmarcou, e aqui
  // ninguém desmarcou nada, alguém da equipe lançou errado.
  appointment_excluded: "Agendamento excluído (lançado por engano)",
  appointment_patient_confirmed: "Paciente confirmou presença",
  appointment_patient_arrived: "Paciente chegou à clínica",
  appointment_patient_arrival_undone: "Chegada desfeita (marcada por engano)",
  followup_cancelled: "Retorno cancelado",
  // PAUSAR NÃO É CANCELAR, e a diferença importa para quem pega o atendimento
  // depois: cancelado é decisão fechada, pausado é o fluxo parado esperando uma
  // pessoa. Sem as duas linhas, quem lê a timeline não sabe se o silêncio do
  // agente é desistência ou espera — e, no caso do adiamento, nem que existe
  // uma data combinada.
  followup_paused: "Follow-up pausado",
  followup_resumed: "Follow-up retomado",
  followup_snoozed: "Follow-up adiado",
  followup_step_skipped: "Passo do follow-up pulado",
  // PROMESSA SEM RESPONSÁVEL. Entra na timeline pelo mesmo critério do
  // `diffCheckpoint`: só o que muda o que alguém faria a seguir. Turno em que o
  // Operador AGIU não gera linha própria — as ferramentas dele já geram as delas
  // (`stage_changed`, `followup_scheduled`), e uma segunda linha dizendo "o
  // Operador trabalhou" é o ruído que o diff existe para matar.
  //
  // O rótulo não diz "não cumprida": o sistema não apura cumprimento, apura se
  // alguém assumiu.
  promise_unowned: "Promessa sem responsável",
  // ENCERRAR É O OUTRO LADO do invariante 4: uma demanda aberta precisa de
  // próximo passo OU de desfecho registrado. Fechar como ganho ou perdido era
  // invisível na timeline — só existia em audit e event_log, que ninguém lê na
  // tela — e o dossiê de um negócio fechado terminava sem dizer que fechou.
  demand_closed: "Demanda encerrada",
  consent_declined: "Consentimento de contato recusado no formulário",
  lead_disqualified: "Desqualificado na triagem inicial",
  lead_needs_review: "Aguardando revisão humana",
  // Rótulos com OBJETO, nunca verbo nu: "Liberou" sozinho não diz o quê, e numa
  // clínica "liberar" é o que se faz com um exame. O resto do arquivo já segue
  // essa régua ("Retorno agendado", "Demanda encerrada").
  conversation_claimed: "Assumiu a conversa",
  conversation_transferred: "Transferiu a conversa",
  conversation_released: "Liberou a conversa",
  // "automático" e não "IA": a palavra do estado já é contrato em quatro
  // arquivos e o controle NEGATIVO de `handoff-por-orcamento.test.ts` usa
  // literalmente "Voltar para a IA" como a sabotagem que deve reprovar.
  conversation_ai_paused: "Pausou o automático",
  voice_call: "Chamada de voz",
  voice_call_missed: "Chamada de voz perdida",
  voice_call_unanswered: "Chamada de voz sem resposta",
  task_created: "Tarefa combinada",
  task_completed: "Tarefa concluída",
  // Rótulo com OBJETO e sem jargão de banco: "Mesclado" sozinho é palavra de
  // engenheiro. O que aconteceu, para quem lê a timeline do negócio, é que dois
  // cadastros da mesma pessoa viraram um — e é por isso que este negócio pode
  // ter mudado de contato sem ninguém tê-lo movido.
  contacts_merged: "Contatos duplicados juntados",
  supervision_review: "Revisão da supervisão",
  moved_from_pipeline: "Veio de outro funil",
  subject_transferred: "Atendimento passou para outro assunto",
  contact_city_tag_changed: "Etiqueta de cidade atualizada pelo endereço",
  post_sale_opened: "Pós-venda aberto",
  // Rótulo que diz DUAS coisas de uma vez: que entrou sozinho (e não por
  // digitação de alguém) e de onde veio. Só assim quem lê a linha do tempo não
  // vai procurar quem foi que digitou o número.
  // Genérico desde a 0407: a extração silenciosa grava CPF, e-mail, nascimento
  // e endereço pela mesma linha — o `reason` diz qual campo.
  contact_field_auto_applied: "Dado informado pelo cliente aplicado automaticamente",
  call_logged: "Ligação registrada",
  followup_superseded: "Pós-consulta recomeçou pela consulta mais recente",
  followup_not_reopened: "Pós-consulta não foi aberto de novo",
};

/** Quando o tipo é legado/desconhecido, a linha ainda é honesta — sem jargão. */
export const ACTIVITY_LABEL_FALLBACK = "Atividade registrada";

/**
 * O nome do CANAL (`conversations.channel`: 'whatsapp' | 'instagram'), nunca
 * do provider — quem sabe o provider é `lib/channels/`, e nomeá-lo aqui
 * reprovaria o `lint:channels`. Fonte única: quem grava `lead_created`
 * (`lib/leads/nascimento-do-lead.ts`) e quem lê (`activityLabel` abaixo)
 * apontam para o mesmo lugar, para não divergirem como "Entrou pelo WhatsApp"
 * já divergiu de "stage_changed" antes deste arquivo existir.
 */
export const ROTULO_DE_CANAL: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
};

/** Canal desconhecido ou ausente (linha antiga, sem `payload.canal`) cai em WhatsApp — o canal que sempre existiu. */
export function rotuloDoCanal(canal: string | null | undefined): string {
  return ROTULO_DE_CANAL[canal ?? ""] ?? ROTULO_DE_CANAL.whatsapp!;
}

/**
 * O `crm_leads.source` do negócio que nasce de uma conversa deste canal: o
 * próprio canal (`instagram`), e WhatsApp para o que o vocabulário não conhece.
 * Sem isto o negócio do direct do Instagram nascia com `source = 'whatsapp'` e
 * todo relatório por origem o contava no lugar errado (migration 0379).
 *
 * Portado do projeto original (DeskcommCRM, PR #2199 de @paulolimajr77).
 */
export function sourceDoCanal(canal: string | null | undefined): string {
  return canal != null && Object.hasOwn(ROTULO_DE_CANAL, canal) ? canal : "whatsapp";
}

/**
 * Rótulo para exibir. Aceita `string` porque o banco tem histórico anterior a
 * este vocabulário — o que não se pode é ESCREVER fora dele.
 *
 * O fallback NÃO devolve o identificador cru: era exatamente isso que punha
 * "stage_changed" no rosto do usuário, e reintroduzir aqui seria trazer de
 * volta, pelo lado da leitura, o defeito que este arquivo existe para matar.
 * Nenhum teste pegaria: "stage_changed" não é uuid, então a asserção que caça
 * uuid na tela continuaria verde.
 *
 * `lead_created` é o ÚNICO rótulo que depende de dado da linha (o canal por
 * onde o contato entrou) em vez de ser fixo por tipo — por isso não é uma
 * entrada estática em `ACTIVITY_LABELS` (que é `Record<ActivityType, string>`
 * de propósito, para o compilador cobrar rótulo de tipo novo): ele lê
 * `payload.canal`, que `garantirLeadDaConversa` grava na própria linha.
 */
export function activityLabel(type: string, payload?: Record<string, unknown> | null): string {
  if (type === "lead_created") {
    const canal = typeof payload?.canal === "string" ? payload.canal : undefined;
    return `Entrou pelo ${rotuloDoCanal(canal)}`;
  }
  return ACTIVITY_LABELS[type as ActivityType] ?? ACTIVITY_LABEL_FALLBACK;
}

/** Como o marcador do ator é desenhado (BRIEFING §5: forma, nunca cor). */
export type ActivityActorShape = "filled" | "ring" | "dashed";

/**
 * TRÊS desenhos, os mesmos do card: preenchido = gente, anel = agente,
 * tracejado = nem um nem outro.
 *
 * A forma carrega a leitura GROSSA (foi gente / foi agente / não foi nenhum dos
 * dois); a distinção fina entre "Automação" e "Autor não registrado" já está no
 * TEXTO, que fica ao lado. Um quarto desenho obrigaria o usuário a decorar um
 * alfabeto no kanban e outro na timeline, para dizer o que a palavra já diz.
 */
export function actorShape(actorKind: string | null): ActivityActorShape {
  if (actorKind === "user" || actorKind === "contact") return "filled";
  if (actorKind === "ai") return "ring";
  return "dashed";
}

/**
 * QUEM agiu, com nome quando se sabe o nome.
 *
 * "Agente" e "Você/time" respondem o TIPO de ator; numa org com três agentes e
 * cinco atendentes, isso não responde a pergunta que o humano faz olhando a
 * timeline, que é "quem fez isso?". O genérico vira último recurso — e continua
 * existindo porque nome pode faltar (agente apagado, usuário sem full_name).
 */
export function actorName(
  actorKind: string | null,
  nomes: { agente?: string | null; usuario?: string | null } = {},
  t: (texto: string) => string = (texto) => texto,
): string {
  if (actorKind === "ai" && nomes.agente) return nomes.agente;
  if ((actorKind === "user" || actorKind === "contact") && nomes.usuario) return nomes.usuario;
  return t(actorLabel(actorKind));
}

/**
 * Quem agiu, em uma palavra — vai ao lado do rótulo na linha.
 *
 * SEMPRE devolve texto, porque `actorShape` sempre desenha: marcador sem
 * legenda é ruído que o leitor não consegue decifrar. As duas funções têm de
 * concordar, inclusive no caso desconhecido.
 */
export function actorLabel(actorKind: string | null): string {
  switch (actorKind) {
    case "user":
      return "Você/time";
    case "ai":
      return "Agente";
    case "contact":
      return "Cliente";
    case "rule":
      return "Automação";
    case "system":
      return "Sistema";
    default:
      return "Autor não registrado";
  }
}

/** Como os campos do lead se chamam para quem lê — nunca o nome da coluna. */
const NOME_DO_CAMPO: Record<string, string> = {
  title: "o título",
  description: "a descrição",
  value_cents: "o valor",
  currency: "a moeda",
  owner_user_id: "o responsável",
  owner_agent_id: "o agente responsável",
  expected_close_date: "a data prevista de fechamento",
  tags: "as tags",
  custom_fields: "os campos personalizados",
  lost_reason: "o motivo da perda",
};

/**
 * "o título e o valor" — a lista de campos alterados, legível.
 *
 * ⚠️ NOMES, NUNCA VALORES. Esta função existe para dizer O QUE mudou sem dizer
 * PARA QUÊ. Acrescentar o conteúdo aqui vazaria PII para uma linha que aparece
 * na tela, em captura e em exportação — e a tentação é real, porque "mostrar o
 * valor" parece só deixar a timeline mais informativa. Quem precisa do valor
 * tem o `api_audit_log`, sob controle de acesso.
 *
 * Campo desconhecido cai no próprio nome em vez de sumir: uma coluna nova
 * apareceria na timeline como `expected_close_date`, feio mas honesto — some
 * seria pior, porque a frase diria menos do que aconteceu.
 */
export function listaLegivel(campos: string[]): string {
  const nomes = campos.map((c) => NOME_DO_CAMPO[c] ?? c);
  if (nomes.length === 0) return "nada";
  if (nomes.length === 1) return nomes[0]!;
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]!}`;
}
