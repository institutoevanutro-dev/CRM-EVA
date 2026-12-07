/**
 * Tipos de mensagem cujo conteúdo vira TEXTO antes de o agente responder
 * (áudio → transcrição, imagem → descrição, documento → extração).
 *
 * Vive fora do worker porque três peças precisam da MESMA resposta e não podem
 * discordar: o worker que deriva, o drain que decide se vale esperar a
 * derivação antes de despachar o turno e a espera do handler de `inbound_turn`
 * (`agent/espera-da-midia.ts`), que faz a mesma pergunta antes de rotear. Duas
 * listas separadas divergiriam no primeiro tipo novo, e o sintoma seria o agente
 * respondendo "não consigo ouvir" só para um formato.
 */
export const TIPOS_DERIVAVEIS: ReadonlySet<string> = new Set([
  "audio",
  "image",
  "document",
  "video",
]);

/**
 * Estados finais de `messages.media_derived_status` — não há o que esperar.
 *
 * `skipped` é a mídia que o worker desiste de ler DE PROPÓSITO (vídeo com a
 * leitura desligada, que é o padrão; mensagem sem arquivo no storage). Sem ele
 * a linha ficava null para sempre, e o drain — que espera a mídia da CONVERSA —
 * segurava a resposta do texto seguinte até o teto.
 */
export const DERIVACAO_TERMINADA: ReadonlySet<string> = new Set(["ready", "failed", "skipped"]);

/**
 * Quanto o drain espera a derivação de uma mídia antes de despachar o turno sem
 * ela (o racional e as medições estão em `edge/crm/drain.ts`). Mora aqui porque
 * a anotação do turno (`agent/turno-ja-respondido.ts`) usa a mesma régua para
 * saber o que o turno pôde ler, e a espera do handler de `inbound_turn`
 * (`agent/espera-da-midia.ts`) lê o mesmo teto.
 */
export const TETO_ESPERA_DERIVACAO_MS = 120_000;

/**
 * Predicado SQL: a mídia `m` ainda VAI virar texto — só por ela vale esperar.
 * Fora dele, a que nunca será lida e que só ganha estado final depois de uma
 * fila inteira (download + derivação), segurando o texto seguinte até o teto:
 *
 *  - vídeo sem nenhuma versão publicada com `video_frames_enabled` (a mesma
 *    pergunta do worker de derivação, que então a marca `skipped`);
 *  - mídia importada do histórico do número oficial (`importada_do_historico`),
 *    que o worker de download guarda sem derivar.
 *
 * Usado pelo drain e pela espera do handler de `inbound_turn` (os dois por
 * `edge/crm/midia-derivavel.ts`) e pela anotação do turno (o que ele pôde ler):
 * as réguas não podem discordar.
 */
export function sqlMidiaVaiSerLida(m: string): string {
  return `(coalesce(${m}.metadata->>'importada_do_historico', '') <> 'true'
          and (${m}.type <> 'video' or exists (
                select 1 from ai_agent_versions vv
                 where vv.organization_id = ${m}.organization_id
                   and vv.status = 'published' and vv.video_frames_enabled)))`;
}

/**
 * O texto que substitui a string vazia quando a mídia não pôde ser lida.
 *
 * Não é cosmético: o agente recebe este texto como derivado da mensagem, então
 * ele passa a SABER que chegou algo que não conseguiu interpretar, em vez de
 * concluir que a mensagem veio vazia. A diferença aparece na resposta ao
 * cliente — "não consegui abrir sua foto, pode me dizer o que é?" no lugar de
 * um silêncio que parece descaso.
 *
 * O worker grava este texto também com status `ready`, então o balão da inbox
 * o compara para não mostrá-lo como se fosse a transcrição. Por isso ele mora
 * aqui, num módulo sem import que pode ir para o cliente, e não no worker.
 * (Porte do DeskcommCRM 4d85120b8.)
 */
export const MARCADOR_NAO_LIDA = "[o cliente enviou uma mídia que não consegui interpretar]";

/**
 * O áudio que a EQUIPE grava e envia pela Inbox também vira texto.
 *
 * Até aqui só a mídia que a ingestão recebe pedia derivação: a do cliente e a
 * que a equipe manda pelo celular (`external_device`, que volta como eco). O
 * áudio gravado no CRM nunca passava pelo worker: a conversa ficava com o lado
 * do cliente em texto e o da equipe em player mudo, e a IA que retoma depois da
 * equipe não sabia o que foi dito. Portado do projeto original (DeskcommCRM,
 * PR #5585 de mbiero).
 *
 * Só PESSOA (`sent_via = 'user'`): IA, automação e integração não são fala da
 * equipe. Sem arquivo no bucket não há o que ler; com texto pronto, nada a pedir.
 *
 * Não atrasa resposta nenhuma: a espera do turno só olha mídia de ENTRADA
 * (`lib/agent-engine/edge/crm/midia-derivavel.ts`), e o aviso de pedido falado
 * do worker já exclui o áudio de quem é pessoa.
 */
export function pedeTranscricaoDoAudioEnviado(m: {
  type: string;
  mediaStoragePath: string | null | undefined;
  sentVia: string | null | undefined;
  jaTemTexto: boolean;
}): boolean {
  return m.type === "audio" && !!m.mediaStoragePath && m.sentVia === "user" && !m.jaTemTexto;
}
