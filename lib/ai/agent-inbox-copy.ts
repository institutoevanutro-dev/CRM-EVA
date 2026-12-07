/**
 * Tradução leiga (pt-br) dos itens da inbox do runtime do agente (Operação
 * Visível F1). `kind` é contrato do engine (agent_inbox_items.kind, migration
 * 0050) — a central de avisos mostra o que aconteceu sem jargão.
 */

import type { InboxKind } from "@/lib/agent-engine/db/repository";
import type { HandoffReason } from "@/lib/ai/handoff/orchestrator";

export type AgentInboxSeverity = "info" | "warn" | "critical";

/**
 * `satisfies Record<InboxKind, string>` é o que faz o compilador cobrar: kind
 * novo no tipo sem rótulo aqui = erro de build. Antes isto era
 * `Record<string, string>`, que aceita qualquer chave e **não exige nenhuma** —
 * uma anotação que parecia tipagem e era o oposto dela. Foi assim que
 * `next_action_ambiguous` chegou à tela caindo no genérico "Aviso do
 * assistente": o item existia para pedir uma escolha e se anunciava sem dizer
 * de quê.
 */
export const KIND_LABEL = {
  // Diz que ALGUÉM ESPERA, não que um registro envelheceu. "Caso parado há
  // 24h" descreve a tabela; do lado de lá existe uma pessoa que pediu algo e
  // não teve resposta, e é isso que faz quem lê a Central abrir o item.
  case_stale: "Um atendimento espera decisão da equipe",
  appointment_outcome_required:"Confirme a presença no compromisso",
  appointment_recovery_review:"A recuperação precisa de uma decisão da equipe",
  routing_unassigned: "Conversa aguardando responsável",
  qr_rescan: "Conexão do WhatsApp caiu — precisa escanear o QR de novo",
  job_dead: "Uma tarefa do assistente falhou e parou de tentar",
  event_dead: "Um evento recebido não pôde ser processado",
  budget_exceeded: "O orçamento de IA foi atingido",
  // Não diz quem passou nem quem pediu: o tipo junta a passagem do assistente, a
  // de alguém da equipe e avisos em que ninguém passou nada (mensagem atrasada,
  // urgência represada). É o singular do assunto (`ROTULO_DO_ASSUNTO.handoff`).
  handoff: "Conversa que precisa de uma pessoa",
  promotion_review: "Proposta de melhoria do assistente aguardando sua revisão",
  judge_unaligned: "O avaliador de qualidade precisa de recalibragem",
  followup_dead: "Um fluxo de follow-up precisa de atenção",
  snooze_expired: "O lead não respondeu no prazo que você definiu",
  next_action_ambiguous: "Próxima ação sem negócio definido — precisa da sua escolha",
  risk_backlog_seeded: "Negócios que já estavam parados — precisam de uma decisão",
  reactivation_expired: "A sugestão de retomar contato venceu — decida",
  // Diz o que ACONTECEU com o cliente, não o que falhou por dentro: o dono do
  // negócio precisa saber que um atendimento saiu capado, não que um token
  // colidiu. O motivo técnico fica no corpo do aviso, para quem for investigar.
  capabilities_missing: "Um atendimento saiu sem as ferramentas que você ligou",
  // Diz o que o CLIENTE viu, não o que o worker registrou: uma resposta que
  // ficou "enviando" para sempre é, do lado de lá, uma mensagem que nunca
  // chegou. O motivo técnico fica no corpo do aviso.
  message_send_stuck: "Uma resposta ficou presa e não chegou ao cliente",
  midia_nao_lida: "O agente não conseguiu ler uma foto ou áudio que o cliente enviou",
  // Diz o que o CLIENTE está esperando, não o que o sistema deixou de gravar.
  // "Promessa não cumprida" é a única frase que faz o dono do negócio agir: do
  // lado de lá existe uma pessoa que ouviu um compromisso e está aguardando.
  // O que a PLATAFORMA decidiu, não o assistente. O texto diz o que mudou e
  // por que importa agora — quem lê a Central quer saber se pode trabalhar, não
  // qual evento chegou.
  channel_template_review: "Um modelo de mensagem mudou de situação na revisão",
  channel_number_alert: "Seu número de WhatsApp precisa de atenção",
  // "ninguém cumpriu" é um veredito que NENHUMA linha de código apura — o
  // sistema não sabe se a promessa foi cumprida, e agendar um retorno não é
  // cumprir. "ninguém ficou responsável" é exatamente o que `apuraDonoDaPromessa`
  // mede: houve ferramenta neste turno? há retorno vivo? Se não, ninguém assumiu.
  promise_unfulfilled: "O assistente prometeu algo a um cliente e ninguém ficou responsável",
  contact_proposal_expired:
    "Uma informação que o assistente ouviu de um cliente venceu sem ninguém conferir",
  // Diz o que ACONTECEU, e nunca que algo parou — contraste deliberado com
  // `budget_exceeded` ("foi atingido"). Quem lê este aviso ainda tem a IA
  // respondendo; confundir os dois faria o dono do negócio correr atrás de uma
  // parada que não houve, ou ignorar a que houve.
  budget_warning: "O gasto de IA passou do aviso que você definiu",
  // Diz o que ACONTECEU com o material, e nunca "a indexação falhou": quem
  // subiu um PDF quer saber que o agente ainda não sabe o que está nele.
  conhecimento_nao_indexado: "Um material que você enviou não entrou na base de conhecimento",
  // Diz o que ficou por fazer, não o que o sistema registrou: "chamada perdida"
  // é o fato, e o que a pessoa precisa saber é que alguém tentou falar e não
  // conseguiu. O motivo cru do upstream (`user_ended`, `do_not_disturb`) nunca
  // chega à tela — vira frase de gente no corpo do aviso, escrito pelo worker.
  voice_call_missed: "Alguém ligou e ninguém atendeu",
  // Diz que há uma DECISÃO esperando pessoa, não que "o supervisor rodou".
  supervision_review: "A supervisão deixou um ponto para a equipe decidir",
  sinal_revisao_humana: "Uma reserva sem sinal confirmado precisa de revisão da equipe",
  // Diz que o comentário está PARADO, não que "o worker rodou" — é o mesmo
  // gênero de aviso anti-morte de `message_send_stuck` acima, só que para o
  // Instagram.
  instagram_comment_stuck: "Um comentário do Instagram está parado sem resposta",
  jev_pedido_de_humano: "Um cliente pediu para falar com uma pessoa",
  jev_parar_de_receber: "Um cliente pediu para parar de receber mensagens",
  ad_conversion_failing: "O aviso de agendamento para a plataforma de anúncio não está saindo",
  followup_notify_team: "Um fluxo de follow-up pediu a atenção da equipe",
  contact_data_divergent: "Um cliente informou um dado diferente do cadastro",
  // Diz o que a EQUIPE não viu, não o código da Meta: do lado de lá há uma
  // pessoa que escreveu e espera resposta sobre algo que ninguém aqui leu.
  mensagem_indisponivel: "Uma mensagem de cliente não chegou ao CRM",
  other: "Aviso do assistente",
} as const satisfies Record<InboxKind, string>;

export const SEVERITY_LABEL: Record<AgentInboxSeverity, string> = {
  info: "informativo",
  warn: "atenção",
  critical: "crítico",
};

/**
 * O parâmetro segue `string` (não `InboxKind`) de propósito: o kind chega do
 * banco em runtime, e um clone com engine mais novo pode trazer um valor que
 * este build não conhece. O genérico é a defesa para ESSE caso — não para
 * cobrir esquecimento, que agora o compilador pega acima.
 */
export function kindLabel(kind: string, t: (texto: string) => string = (texto) => texto): string {
  return t((KIND_LABEL as Record<string, string>)[kind] ?? "Aviso do assistente");
}

/**
 * Os avisos que o motor grava com título de quem programa, e a frase que quem lê
 * a Central vê no lugar.
 *
 * A chave é o TÍTULO exato do emissor (constante nossa, sem dado de gente), não o
 * `kind`: o mesmo `job_dead` também sai com título escrito para gente, e esse
 * fica como veio. Por ser na leitura, vale também para os avisos já gravados.
 *
 * `corpo` presente = o corpo gravado é técnico e a tela o guarda em "Detalhes
 * técnicos", inteiro. `corpo` ausente = o corpo gravado é para gente (motivo e
 * resumo da conversa) e continua à vista; só o código do motivo, quando há, vira
 * frase (`motivoDoHandoffEmFrase`).
 *
 * `Map`, não objeto: o título é dado de runtime, e "constructor" num objeto
 * devolveria uma função.
 */
export const AVISOS_EM_LINGUAGEM_DE_GENTE: ReadonlyMap<string, { titulo: string; corpo?: string }> = new Map([
  [
    "Job descartado após esgotar tentativas",
    {
      titulo: "O sistema desistiu de uma tarefa depois de várias tentativas",
      corpo: "O sistema tentou de novo algumas vezes e parou. O motivo está nos detalhes técnicos, para quem administra.",
    },
  ],
  [
    "Cron desabilitado após falha de disparo",
    {
      titulo: "Uma rotina agendada foi desligada depois de falhar",
      // Não promete o motivo: o corpo gravado diz QUAL rotina e quantas tentativas; o
      // erro em si fica em `cron_jobs.last_error`, fora do aviso.
      corpo: "Ela não volta a rodar sozinha. Os detalhes técnicos dizem qual rotina foi, para quem administra.",
    },
  ],
  // Neutro de propósito: o emissor grava este título quando o CLIENTE pede uma pessoa
  // e quando o assistente decide passar. Quem diz qual dos dois é o motivo, no corpo.
  ["Handoff humano solicitado — assumir a conversa", { titulo: "Uma pessoa precisa assumir esta conversa" }],
  [
    "Cache hit de prompt abaixo do alvo — custo por run acima do esperado",
    {
      titulo: "O custo de IA por resposta está acima do esperado",
      corpo:
        "O assistente não está reaproveitando as instruções que já leu, e cada resposta sai mais cara. " +
        "Os detalhes técnicos dizem quanto, para quem administra.",
    },
  ],
]);

export function textoDeGenteDoAviso(titulo: string): { titulo: string; corpo?: string } | null {
  return AVISOS_EM_LINGUAGEM_DE_GENTE.get(titulo) ?? null;
}

/**
 * O motivo da passagem para uma pessoa, em frase.
 *
 * Os dois emissores do aviso (`performHumanHandoff` e `triggerHandoff`) começam o
 * corpo por "Motivo: <motivo>. ", e o motivo costuma ser um destes códigos. O
 * `Record` é sobre o tipo do emissor: código novo lá sem frase aqui não compila.
 *
 * `requested_human` sai também pela palavra que quem opera o agente cadastrou em
 * "Palavras que chamam uma pessoa na hora" (`matchesHandoffKeyword`), sem o cliente
 * ter pedido ninguém; por isso a frase não afirma só o pedido.
 */
const FRASE_DO_MOTIVO: Record<HandoffReason, string> = {
  requested_human: "O cliente pediu uma pessoa ou escreveu uma das palavras que chamam uma pessoa.",
  low_confidence: "O assistente achou melhor passar a conversa para uma pessoa.",
  critical_stage: "O atendimento chegou a uma etapa que precisa de uma pessoa para ser concluída.",
  low_sentiment: "O cliente parece chateado ou insatisfeito.",
  legal_mention: "A conversa tocou em assunto jurídico.",
  refund_mention: "A conversa tocou em reembolso.",
  orcamento_de_ia: "O limite de gasto com IA foi atingido.",
};

/** `Map`, não o objeto: o código chega do banco, e "constructor" num objeto devolveria uma função. */
export const MOTIVO_DO_HANDOFF_EM_FRASE: ReadonlyMap<string, string> = new Map(Object.entries(FRASE_DO_MOTIVO));

/**
 * Separa o código do motivo do resto do corpo gravado. `null` quando o motivo não é
 * um código nosso (a IA ou a equipe o escreveram): aí o corpo sai como veio.
 */
export function motivoDoHandoffEmFrase(corpo: string): { frase: string; resto: string } | null {
  const achado = /^Motivo: ([a-z_]+)\. /.exec(corpo);
  const frase = achado ? MOTIVO_DO_HANDOFF_EM_FRASE.get(achado[1]!) : undefined;
  return achado && frase ? { frase, resto: corpo.slice(achado[0].length) } : null;
}

/** Por que ninguém ficou responsável — o que muda é a AÇÃO que cabe a quem lê. */
export type PromessaSemDono =
  | "operador_sem_ferramentas"
  | "operador_nao_agiu"
  | "operador_nao_rodou";

/**
 * O texto do aviso de promessa sem responsável.
 *
 * ═══ A REGRA DE ESCRITA, E POR QUE ELA É ESTREITA ═══
 *
 * Nenhuma frase daqui afirma que a promessa foi ou não foi CUMPRIDA. O sistema
 * não sabe: agendar um retorno não é cumprir, e mandar uma mensagem depois
 * também não. O que ele apura é se **alguém ficou responsável**, e é só isso que
 * o texto pode dizer. A versão anterior afirmava "o sistema ainda não registrou
 * o cumprimento" — um veredito que nenhuma linha de código tinha apurado, no
 * único item que esta feature mostra ao dono do negócio.
 *
 * As três variantes dizem o MESMO fato e mudam só a ação: sem capacidade
 * marcada, o caminho é a tela do assistente; com capacidade e sem ação, é
 * decidir sobre este cliente. Um texto único mandaria metade das pessoas para o
 * lugar errado.
 */
export function copyDaPromessaSemDono(
  quantas: number,
  porque: PromessaSemDono,
): { title: string; body: string } {
  const title =
    quantas === 1
      ? "O assistente prometeu algo ao cliente e ninguém ficou responsável"
      : `${quantas} promessas ao cliente sem ninguém responsável`;

  const CORPO: Record<PromessaSemDono, string> = {
    operador_sem_ferramentas:
      "Nesta conversa o assistente combinou algo com o cliente. Ele ainda não tem nenhuma " +
      "capacidade marcada para registrar isso no sistema, então nada foi agendado nem anotado. " +
      "Abra a conversa para ver o que foi combinado — e, na tela do assistente, marque o que ele " +
      "pode fazer.",
    operador_nao_agiu:
      "Nesta conversa o assistente combinou algo com o cliente e não registrou nenhum próximo " +
      "passo para isso — não há retorno agendado. Abra a conversa, veja o que foi combinado e " +
      "decida quem faz.",
    operador_nao_rodou:
      "Nesta conversa o assistente combinou algo com o cliente, e a parte que organiza o sistema " +
      "não rodou neste atendimento. Nada foi agendado. Abra a conversa para ver o que foi " +
      "combinado e decida quem faz.",
  };

  return { title, body: CORPO[porque] };
}
