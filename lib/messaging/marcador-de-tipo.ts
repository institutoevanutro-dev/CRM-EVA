/**
 * O MARCADOR `[tipo]` — a mensagem que o CRM guardou sem saber mostrar.
 *
 * Quando o canal entrega um tipo que `messages_type_check` não conhece
 * (`edit`, `interactive`, `unsupported`, …), a ingestão grava `type = 'system'`
 * com o corpo `[tipo]`: o INSERT nunca cai por um tipo exótico, e o tipo cru
 * fica registrado. Esse corpo é VOCABULÁRIO DO BANCO, não texto de tela — a
 * bolha e a lista mostravam `[unsupported]` literal, e a equipe respondia sem
 * saber que a mensagem do cliente nem tinha chegado.
 *
 * Este módulo é o único lugar que traduz o marcador: a bolha, a prévia da lista
 * e o prompt da IA leem daqui. O banco não muda (nem as linhas antigas, que a
 * mesma leitura alcança).
 */

/**
 * O corpo da mensagem cujo CONTEÚDO o canal não entregou. É o `[unsupported]`
 * que a Cloud API manda com o erro 131051 (tipo sem suporte) ou 131060
 * (mensagem indisponível, que costuma ser reentregue com o conteúdo).
 */
export const CORPO_SEM_CONTEUDO = "[unsupported]";

/** O marcador que a ingestão grava para um tipo fora do vocabulário do CRM. */
export function marcadorDoTipo(tipo: string): string {
  return `[${tipo || "unknown"}]`;
}

/** O rótulo curto (prévia da lista) da mensagem cujo conteúdo não chegou. */
export const ROTULO_SEM_CONTEUDO = "Mensagem que não chegou ao CRM";

/**
 * O rótulo de cada marcador conhecido, em português. As palavras saem no idioma
 * de quem lê pelo `t()` de quem mostra (todas têm espanhol no dicionário).
 */
export const ROTULO_DO_MARCADOR: Record<string, string> = {
  unsupported: ROTULO_SEM_CONTEUDO,
  // Histórico importado do celular: a Meta manda `errors` no lugar do item que
  // não conseguiu entregar.
  errors: "Mensagem do histórico que não chegou ao CRM",
  edit: "Mensagem editada pelo contato",
  interactive: "Resposta a botão ou lista",
  button: "Resposta a botão",
  order: "Pedido pelo catálogo",
};

/** Tipo cru que ninguém mapeou ainda: diz o que é, sem o inglês do canal. */
export const ROTULO_DE_TIPO_DESCONHECIDO = "Mensagem de um tipo que o CRM não mostra";

/**
 * O aviso inteiro, na bolha, da mensagem cujo conteúdo não chegou. A prévia da
 * lista usa o rótulo curto; aqui cabe dizer o que fazer.
 */
export const AVISO_DE_CONTEUDO_INDISPONIVEL =
  "O WhatsApp oficial não entregou o conteúdo desta mensagem ao CRM. Leia no WhatsApp Business do celular ou peça para a pessoa reenviar.";

/**
 * Enquanto o CRM espera a reentrega (o 131060 costuma ser seguido do conteúdo
 * em segundos): nada reagiu à mensagem ainda, e a bolha diz isso.
 */
export const AVISO_DE_CONTEUDO_A_CAMINHO = "Recebendo a mensagem do WhatsApp…";

/**
 * O que a IA lê no lugar da mensagem cujo CONTEÚDO o canal não entregou. Lido
 * cru, `[unsupported]` chegava ao prompt como fala do cliente, sob a instrução
 * "como ela contém texto, NUNCA diga que veio vazia" — e o modelo respondia a
 * uma pergunta que ele mesmo inventava. A abertura do turno reconhece ESTE texto
 * e troca o bloco da mensagem atual por uma instrução própria.
 */
export const CORPO_INDISPONIVEL_NO_PROMPT = "[o WhatsApp não entregou o conteúdo desta mensagem]";

const MARCADOR = /^\[([a-z_]+)\]$/;

/** O tipo cru de um corpo `[tipo]`, ou `null` quando o corpo é texto de gente. */
export function tipoDoMarcador(corpo: string | null | undefined): string | null {
  const m = MARCADOR.exec((corpo ?? "").trim());
  return m ? m[1]! : null;
}

/** O rótulo em português de um corpo `[tipo]`, ou `null` quando não é marcador. */
export function rotuloDoMarcador(corpo: string | null | undefined): string | null {
  const tipo = tipoDoMarcador(corpo);
  if (tipo === null) return null;
  // `hasOwn`, não `?? `: `[constructor]` casa o padrão e leria o protótipo.
  return Object.hasOwn(ROTULO_DO_MARCADOR, tipo) ? ROTULO_DO_MARCADOR[tipo]! : ROTULO_DE_TIPO_DESCONHECIDO;
}

/**
 * A linha é a mensagem cujo conteúdo o canal não entregou? Pelo par tipo +
 * corpo, que é o que toda linha tem (a antiga inclusive): não depende da
 * metadata que só a ingestão nova grava.
 */
export function ehConteudoIndisponivel(m: { type: string; body: string | null }): boolean {
  return m.type === "system" && (m.body ?? "").trim() === CORPO_SEM_CONTEUDO;
}

/**
 * As marcas da metadata que seguram e soltam os gatilhos de entrada (migration
 * 0450). `aguarda_conteudo`: a linha existe e NADA reagiu a ela ainda — os três
 * AFTER INSERT de `messages` a ignoram. Quando a marca sai (o conteúdo chegou,
 * ou o prazo venceu e ela vira `conteudo_indisponivel`), os mesmos gatilhos
 * disparam uma vez, pelo UPDATE.
 */
export const MARCA_AGUARDA_CONTEUDO = "aguarda_conteudo";
export const MARCA_CONTEUDO_INDISPONIVEL = "conteudo_indisponivel";

/** A linha está segurada à espera do conteúdo? */
export function aguardaConteudo(metadata: Record<string, unknown> | null | undefined): boolean {
  return metadata?.[MARCA_AGUARDA_CONTEUDO] === true;
}
