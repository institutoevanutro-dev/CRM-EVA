/**
 * POR QUE A CAMPANHA EM ANDAMENTO NÃO ENVIA — o que a tela pode dizer sem
 * inventar (upstream #5445).
 *
 * O motivo fino da rodada (sem número livre, ritmo, teto do dia) só existe na
 * memória do worker; gravá-lo seria coluna nova. O que a tela TEM é o estado de
 * cada conexão (`useChannelSessions`). Com ele dá para afirmar uma coisa só, e
 * verdadeira: nenhum número da campanha está `WORKING`, então nada sai. Com os
 * números no ar, a tela não adivinha: aponta onde conferir o ritmo.
 *
 * Diferença do fork: o card de Progresso já diz "Aguardando o horário de envio"
 * quando a janela está fechada (auditoria de 17/11, item 23). Com a janela
 * fechada, o aviso de ritmo não sai — seria o mesmo aviso dito duas vezes, e
 * errado (quem segura é o horário, não o ritmo).
 */

/** O número da campanha como a tela o conhece. */
export interface NumeroDaCampanhaParaDiagnostico {
  id: string;
  /** Já resolvido por `channelLabel`. */
  rotulo: string;
  /** `channel_sessions.status`: só `WORKING` entra no rodízio da rodada. */
  status: string | null;
}

export type DiagnosticoDaEspera =
  /** Nenhum número da campanha pode falar agora. */
  | { tipo: "sem_numero_conectado"; numeros: string[] }
  /** Os números estão no ar e o horário está aberto: o que segura é o ritmo. */
  | { tipo: "conectado_sem_envio" }
  | null;

/**
 * `null` = não há o que dizer: a campanha não está enviando, já saiu algo, ou a
 * tela ainda não sabe quais são os números (lista vazia). Diagnóstico em cima de
 * lista vazia diria "nenhum número conectado" para quem só não carregou.
 */
export function oQueSegura(entrada: {
  status: string;
  /** Destinatários ainda não enviados (`contagem.pendentes`). */
  pendentes: number;
  /** Já enviados (`contagem.enviados`): com algo na rua, a fila anda. */
  enviados: number;
  numeros: readonly NumeroDaCampanhaParaDiagnostico[];
  /** A janela de envio está fechada agora — o card já diz "aguardando o horário". */
  janelaFechada?: boolean;
}): DiagnosticoDaEspera {
  if (entrada.status !== "running" && entrada.status !== "scheduled") return null;
  if (entrada.pendentes <= 0) return null;
  if (entrada.enviados > 0) return null;
  if (entrada.numeros.length === 0) return null;

  const fora = entrada.numeros.filter((n) => n.status !== "WORKING");
  if (fora.length === entrada.numeros.length) {
    return { tipo: "sem_numero_conectado", numeros: fora.map((n) => n.rotulo) };
  }
  // Agendada com número no ar espera o horário do agendamento, não o ritmo.
  if (entrada.status !== "running" || entrada.janelaFechada) return null;
  return { tipo: "conectado_sem_envio" };
}
