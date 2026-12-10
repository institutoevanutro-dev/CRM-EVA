/**
 * O vocabulário do módulo de Campanhas — os dois conjuntos de estado e os
 * motivos de exclusão, num lugar só.
 *
 * Os valores de estado são os mesmos do CHECK da migration 0374. Quem mudar um
 * lado muda o outro: `tests/invariants/vocabulario-banco-x-typescript.test.ts`
 * varre as colunas que têm CHECK e reprova divergência. `exclusion_reason` NÃO
 * tem CHECK (vocabulário aberto): o motivo novo entra só aqui.
 */

export const STATUS_DA_CAMPANHA = [
  "draft",
  "preparing",
  "ready",
  "scheduled",
  "running",
  "paused",
  "completed",
  "cancelled",
  "failed",
] as const;

export type StatusDaCampanha = (typeof STATUS_DA_CAMPANHA)[number];

export const STATUS_DO_DESTINATARIO = [
  "pending",
  "queued",
  "sending",
  "sent",
  "delivered",
  "read",
  "replied",
  "failed",
  "skipped",
  "cancelled",
  "opted_out",
] as const;

export type StatusDoDestinatario = (typeof STATUS_DO_DESTINATARIO)[number];

/**
 * Estados dos quais o despacho não tira mais ninguém.
 *
 * `sent` está aqui e continua evoluindo para `delivered`/`read`/`replied`: a
 * campanha conclui quando não há mais o que DESPACHAR, não quando todo mundo
 * leu — esperar leitura deixaria campanha aberta para sempre por causa de quem
 * nunca abre o WhatsApp.
 */
export const TERMINAIS_DE_DESPACHO: ReadonlySet<StatusDoDestinatario> = new Set([
  "sent",
  "delivered",
  "read",
  "replied",
  "failed",
  "skipped",
  "cancelled",
  "opted_out",
]);

/**
 * Por que alguém do recorte não vai receber.
 *
 * Código, não frase: a frase é traduzida na borda (`TEXTO_DA_EXCLUSAO`), e
 * gravar frase no banco impede contar "quantos por motivo" sem `like`.
 */
export const MOTIVOS_DE_EXCLUSAO = [
  "sem_telefone",
  "telefone_invalido",
  "opt_out",
  "anonimizado",
  "contato_oculto",
  "recusou_marketing",
  "excluido_manualmente",
  "duplicado",
  "variavel_ausente",
  "ja_em_campanha",
  "suprimido",
  "ja_recebeu_a_original",
] as const;

export type MotivoDeExclusao = (typeof MOTIVOS_DE_EXCLUSAO)[number];

/** O que o operador lê na tela. Espanhol entra pelo `traduzir()` da borda. */
export const TEXTO_DA_EXCLUSAO: Record<MotivoDeExclusao, string> = {
  sem_telefone: "Sem telefone no cadastro",
  telefone_invalido: "Telefone fora do formato de envio",
  opt_out: "Pediu para não receber mensagens",
  anonimizado: "Contato anonimizado (LGPD)",
  contato_oculto: "Oculto das Conversas pela equipe",
  recusou_marketing: "Recusou receber contato comercial",
  excluido_manualmente: "Excluído à mão desta campanha",
  duplicado: "Mesmo telefone de outro contato da lista",
  variavel_ausente: "Falta um dado que a mensagem usa",
  // "Pausada também conta": quem duplica a campanha precisa saber POR QUE o
  // contato não entra; sem isso conclui que o sistema travou (upstream #5445).
  ja_em_campanha: "Já está em outra campanha ainda não concluída (pausada também conta)",
  suprimido: "Está na lista de exclusão de campanhas",
  ja_recebeu_a_original: "Já recebeu a campanha original",
};

/** A campanha viva que prende um contato — o que a legenda precisa nomear. */
export interface CampanhaQuePrende {
  id: string;
  nome: string;
  status: StatusDaCampanha;
}

/**
 * O estado da campanha como entra na legenda, já no idioma de quem lê.
 *
 * Cada ramo escreve o LITERAL: `t(estado)` sobre a variável monta uma chave que
 * não está no dicionário e a cerca `i18n-espanhol-cobre-a-tela` reprova.
 */
function rotuloDoEstadoNaLegenda(status: StatusDaCampanha, t: (texto: string) => string): string {
  switch (status) {
    case "draft":
      return t("Rascunho");
    case "preparing":
      return t("Preparando");
    case "ready":
      return t("Pronta");
    case "scheduled":
      return t("Agendada");
    case "running":
      return t("Enviando");
    case "paused":
      return t("Pausada");
    case "completed":
      return t("Concluída");
    case "cancelled":
      return t("Cancelada");
    case "failed":
      return t("Falhou");
  }
}

/**
 * A legenda de `ja_em_campanha` COM o nome de quem prende (upstream #5445).
 *
 * "Já está em outra campanha" mandava o operador procurar à mão qual era. A
 * frase é UMA chave com marcadores: o nome (dado de quem opera) e o estado
 * entram no `replace`, nunca na chave, e o espanhol existe inteiro no dicionário.
 */
export function legendaDaCampanhaQuePrende(
  prende: CampanhaQuePrende,
  t: (texto: string) => string = (texto) => texto,
): string {
  return t(
    "Já está na campanha “{campanha}” ({estado}) — conclua ou cancele essa campanha para liberar o contato",
  )
    // Uma passada só, com função: um "$&" ou um "{estado}" dentro do nome da
    // campanha não pode virar padrão nem marcador da frase.
    .replace(/\{(campanha|estado)\}/g, (_m, chave: string) =>
      chave === "campanha" ? prende.nome : rotuloDoEstadoNaLegenda(prende.status, t).toLowerCase(),
    );
}
