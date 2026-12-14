/**
 * A linha do item da Central que responde "o cliente sabe que uma pessoa vai
 * assumir?". Uma só para os dois lados da passagem (o orquestrador do CRM e o
 * motor da IA), sem dependência.
 *
 * Os motivos das guardas 3 e 4 do aviso (`lib/ai/handoff/aviso-ao-lead.ts`,
 * portes dos PRs #4804/#5859 do original) ganham frase própria, porque o
 * "esperando sem saber" dos outros motivos é falso para eles: quem não tem
 * mensagem esperando resposta não está esperando. Os demais seguem com o código
 * entre parênteses, como sempre foram.
 */
const FRASE_DO_MOTIVO = new Map<string, string>(Object.entries({
  sem_mensagem_nova_do_cliente:
    "O cliente não foi avisado porque não há mensagem dele esperando resposta da equipe.",
  cliente_sem_mensagem_recente:
    "⚠️ O cliente NÃO foi avisado: a última mensagem dele, ainda sem resposta da equipe, tem mais de 24 h, e o aviso só sai dentro desse prazo.",
  fora_da_janela_de_envio:
    "⚠️ O cliente NÃO foi avisado: está fora do horário de envio deste número, e o aviso não sai depois — ele está esperando sem saber.",
  espera_do_cliente_nao_lida:
    "⚠️ O cliente NÃO foi avisado: não deu para conferir se ele esperava resposta (falha ao ler a conversa).",
}));

export function linhaDoAvisoNaCentral(aviso: { avisado: boolean; porque?: string }): string {
  if (aviso.avisado) return "O cliente JÁ FOI avisado de que uma pessoa vai assumir.";
  const frase = aviso.porque !== undefined ? FRASE_DO_MOTIVO.get(aviso.porque) : undefined;
  return frase ?? `⚠️ O cliente NÃO foi avisado (${aviso.porque ?? "motivo desconhecido"}) — ele está esperando sem saber.`;
}
