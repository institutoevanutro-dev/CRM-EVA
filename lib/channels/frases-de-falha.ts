/**
 * O QUE DIZER À PESSOA quando o canal recusou a mensagem.
 *
 * Mora em `lib/channels/` pelo mesmo motivo que `adapter.codes` mora: as
 * chaves CARREGAM NOME DE PROVIDER (`waha_error`, `meta_not_configured`), e a
 * doutrina de restrição de canal (`docs/doctrine/restricao-de-canal.md`,
 * invariante 1) proíbe esse nome fora daqui — `scripts/lint-channels.ts`
 * reprova, e reprovou este arquivo quando o mapa nasceu dentro de
 * `lib/automation/`.
 *
 * A regra não é burocracia: quem chama não pode ramificar por provider, senão o
 * quarto canal exige editar N lugares espalhados. Aqui a tradução é uma função
 * pura que aceita o código VINDO do adapter e devolve texto de tela — quem
 * chama nunca precisa saber de quem é o código.
 *
 * Texto de TELA, não de log: quem lê é o dono do negócio na aba Atividade, e a
 * frase tem que dizer o que ele faz a respeito. "waha_error" não diz.
 */

/**
 * Exportada para a bolha da conversa poder escrever `t(FRASES_DE_FALHA[codigo])`.
 * A cerca de i18n deste fork não resolve tabela importada de outro módulo, então
 * quem cobra o espanhol de cada frase é `lib/channels/frases-de-falha.test.ts`.
 */
export const FRASES_DE_FALHA: Record<string, string> = {
  // Sessão do canal fora de WORKING — o número está desconectado.
  channel_session_not_working:
    "O número escolhido não está conectado no momento. A mensagem sai sozinha quando ele voltar; um administrador pode reconectá-lo em Configurações › Conexões.",
  // Credencial do transporte ausente no ambiente da instalação.
  waha_not_configured: "A conexão de WhatsApp ainda não foi configurada nesta instalação.",
  meta_not_configured: "A conexão de WhatsApp ainda não foi configurada nesta instalação.",
  zernio_not_configured: "A conexão de WhatsApp ainda não foi configurada nesta instalação.",
  // Credencial da sessão gravada, mas que não decifra (chave mestra trocada, GUC ausente).
  meta_creds_decrypt_failed:
    "A credencial desta conexão não pôde ser lida nesta instalação. A mensagem sai sozinha quando a conexão voltar; um administrador pode reconectá-la em Configurações › Conexões.",
  // Canal excluído da Central de Conexões (migration 0106).
  channel_archived:
    "Esse número foi excluído. Escolha outro número nesta automação.",
  missing_phone_number: "O contato não tem telefone para receber a mensagem.",
  // O transporte não respondeu, ou respondeu erro.
  waha_error: "Não conseguimos falar com o serviço de WhatsApp. Confira se ele está no ar.",
  meta_error: "O WhatsApp Oficial recusou o envio. Um administrador pode conferir a conexão em Configurações › Conexões.",
  zernio_error: "O canal recusou o envio. Um administrador pode conferir a conexão em Configurações › Conexões.",
  // Falha do NOSSO Storage ao preparar a mídia — não é do canal.
  storage_sign_failed: "Não conseguimos preparar o arquivo para envio.",
  // O watchdog desistiu de uma linha parada em `sending`: o canal pode ter
  // aceitado sem confirmar, então a frase não promete que não saiu.
  send_timeout: "O WhatsApp não confirmou o envio a tempo. Pode ser que a mensagem tenha chegado.",
  // O canal aceitou a mensagem e DEPOIS devolveu erro no aviso de entrega
  // (ack = -1). A frase não promete que não saiu: o aparelho pode ter recebido.
  ack_error:
    "O WhatsApp devolveu um erro para esta mensagem depois de aceitá-la. Pode ser que ela tenha chegado; confira na conversa antes de reenviar.",
  // Recusas assíncronas da plataforma oficial, gravadas pelo código numérico.
  "131026": "Este número não tem WhatsApp.",
  // O check-exists respondeu que nenhuma grafia do telefone tem conta (#5298).
  numero_sem_whatsapp: "Este número não tem WhatsApp.",
  "131047": "A janela de 24 horas fechou. Envie um modelo aprovado ou aguarde o cliente escrever.",
};

/**
 * `null` quando o código não tem tradução — e o `null` é deliberado: quem
 * chama decide o texto de reserva, e uma frase genérica inventada aqui
 * ("houve um erro") apagaria a mensagem original do provedor, que às vezes é a
 * única pista real.
 */
export function fraseDaFalhaDeCanal(codigo: string | null | undefined): string | null {
  if (!codigo) return null;
  return Object.hasOwn(FRASES_DE_FALHA, codigo) ? FRASES_DE_FALHA[codigo]! : null;
}
