import { semConteudoVisivel } from "./conteudo-visivel";

/**
 * Quebra o texto da resposta em "bolhas" curtas (Onda 4). Puro. Usado no send
 * do agente quando split_messages está on; o pacing anti-ban espaça cada bolha.
 * Nunca devolve bolha vazia nem (salvo palavra atômica gigante) > maxChars.
 *
 * O PARÁGRAFO É A FRONTEIRA DA BOLHA. Quem escreve em bolhas no WhatsApp decide
 * onde uma termina e a outra começa, e o modelo diz isso com a linha em branco
 * (é o que `instrucaoDeBolhas` pede). Cada parágrafo sai como bolha própria, na
 * ordem do texto; `maxChars` só entra para partir o parágrafo que sozinho
 * estoura — por sentença, depois por palavra —, juntando dentro DELE os
 * pedaços que caibam.
 *
 * Antes, parágrafos vizinhos eram juntados enquanto coubessem em maxChars, e o
 * texto inteiro abaixo do teto saía numa bolha só: as "bolhas" que o cliente
 * via eram o modelo chamando send_message várias vezes, em paralelo e fora de
 * ordem (medido no original, 26/09/2026).
 */
export function splitIntoBubbles(text: string, maxChars: number): string[] {
  const trimmed = (text ?? "").trim();
  // Vazio, ou só com caractere invisível: não há bolha a mandar.
  if (semConteudoVisivel(trimmed)) return [];

  const bubbles: string[] = [];
  for (const para of trimmed.split(/\n{2,}/)) {
    const p = para.trim();
    if (p === "" || semConteudoVisivel(p)) continue;
    if (p.length <= maxChars) {
      bubbles.push(p);
      continue;
    }
    // Parágrafo que estoura: sentenças (palavra como último recurso), juntando
    // as vizinhas DESTE parágrafo enquanto couberem.
    const units: string[] = [];
    for (const sentence of splitSentences(p)) {
      if (sentence.length <= maxChars) units.push(sentence);
      else units.push(...splitWords(sentence, maxChars));
    }
    let cur = "";
    for (const u of units) {
      if (semConteudoVisivel(u)) continue;
      const joined = cur === "" ? u : `${cur} ${u}`;
      if (joined.length <= maxChars) {
        cur = joined;
      } else {
        if (cur !== "") bubbles.push(cur);
        cur = u;
      }
    }
    if (cur !== "") bubbles.push(cur);
  }
  return bubbles;
}

/**
 * O QUE O TURNO DIZ AO MODELO quando `split_messages` está ligado.
 *
 * A instrução antiga — "Prefira várias mensagens curtas a um texto único e
 * longo" — fazia o modelo chamar `send_message` VÁRIAS vezes no mesmo passo.
 * Essas chamadas rodam em paralelo e disputam o envio, e o cliente recebia as
 * mensagens fora de ordem. Quem parte em bolhas, EM ORDEM e no ritmo de quem
 * digita, é `sendInBubbles`; o modelo só precisa escrever UM envio em
 * parágrafos curtos — e só quando a resposta tem mais de uma ideia (pedir
 * parágrafos sempre partia até a resposta de uma frase).
 */
export function instrucaoDeBolhas(ligado: boolean): string {
  return ligado
    ? "Escreva cada resposta numa ÚNICA chamada de send_message. Resposta curta vai num parágrafo só; quando ela tiver mais de uma ideia (apresentar uma opção, pedir dados, resumir o que foi combinado), use parágrafos curtos separados por uma linha em branco — o sistema entrega cada parágrafo como uma mensagem, em ordem e com a pausa de quem digita, como uma pessoa no WhatsApp. Nunca chame send_message mais de uma vez no mesmo turno: mensagens enviadas juntas podem chegar fora de ordem."
    : "";
}

/**
 * Divide em sentenças mantendo a pontuação final (. ! ?).
 *
 * O "." NÃO conta como fim de frase quando está entre dois dígitos — separador
 * de milhar/decimal brasileiro ("R$ 10.990,00", "12.990"). Sem esta guarda,
 * TODO preço em reais virava duas "sentenças" ("R$ 10." e "990 no cartão…"),
 * que a bolha seguinte às vezes junta com espaço espúrio ("R$ 7. 990") e às
 * vezes manda em bolhas do WhatsApp SEPARADAS — e um cliente que só via a
 * primeira lia "R$ 10" como preço fechado de um produto de R$ 10.990.
 * Medido em produção (YADEA, 2026-09-04): a moto DT3 (R$ 10.990) anunciada
 * como "R$ 10" reais.
 *
 * A guarda cresceu para o ponto COLADO no que vem depois, dígito ou não: é a
 * mesma regra, e sem ela "clinica.com.br/agenda" saía "clinica. com. br/agenda"
 * (link morto). Fim de frase tem espaço, ou o fim do texto, depois do ponto.
 * Vale para "?" e "!" também: "https://exemplo.com/pagina/?campo=1" saía
 * ".../pagina/? campo=1", ou partido entre duas bolhas.
 *
 * E o ponto de ABREVIAÇÃO também não fecha frase. Medido em produção
 * (clínica, 2026-10-12, teto 200): "…começar com o Dr. Otávio: a consulta de
 * R$490…" saiu em dois balões, "…com o Dr." e "Otávio: a consulta…". Duas
 * regras, as duas só para o "." sozinho:
 *   - palavra antes do ponto em `ABREVIACOES` (tratamento, título e endereço, pt + es);
 *   - minúscula depois do ponto ("etc. no dia", "p. ex. o RG"): frase nova
 *     começa com maiúscula.
 * ponytail: lista curta de propósito. "etc." seguido de maiúscula ainda fecha
 * frase (é ambíguo de verdade), e abreviação fora da lista seguida de nome
 * próprio ainda parte; acrescente à lista quando uma aparecer medida.
 *
 * O plural ("os Drs. Paulo e André") e os títulos profissionais (Eng., Arq.,
 * Adv.; Lic. e Ing. em espanhol) vieram da lista do original
 * (melgarafael/DeskcommCRM#5186).
 */
// tratamento (e plural) · título profissional · endereço · "p. ex." · espanhol
// (Dr./Dra./Sr./Sra. são as mesmas)
const ABREVIACOES = new Set(
  (
    "dr dra drs dras sr sra srs sras srta srtas prof profa profs eng enga arq adv " +
    "av r n nº ex ud uds lic ing"
  ).split(" "),
);

function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  const re = /[.!?]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const end = m.index + m[0].length;
    const nextChar = text[end];
    // Colada no que vem depois, nenhuma pontuação fecha frase: "10.990", "18.30", endereço
    // web, o "?" da query string e o "!" de "#!/rota" (porte do #5915 do original).
    if (nextChar !== undefined && !/\s/.test(nextChar)) continue;
    if (m[0] === "." && nextChar !== undefined) {
      const palavra = /\p{L}+$/u.exec(text.slice(start, m.index))?.[0].toLowerCase();
      if (palavra !== undefined && ABREVIACOES.has(palavra)) continue;
      if (/^\s+\p{Ll}/u.test(text.slice(end))) continue;
    }
    out.push(text.slice(start, end).trim());
    start = end;
  }
  const resto = text.slice(start).trim();
  if (resto !== "") out.push(resto);
  return out.length > 0 ? out.filter((s) => s !== "") : [text];
}

/** Última linha de defesa: agrupa palavras até maxChars; palavra atômica > max vai sozinha. */
function splitWords(text: string, maxChars: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    if (w === "") continue;
    const joined = cur === "" ? w : `${cur} ${w}`;
    if (joined.length <= maxChars) cur = joined;
    else {
      if (cur !== "") out.push(cur);
      cur = w;
    }
  }
  if (cur !== "") out.push(cur);
  return out;
}

/**
 * Outcome mínimo que o send do canal devolve (subconjunto usado aqui).
 * messageId casa com o shape real de ChannelSendResult (string | null | undefined
 * conforme o kind) — não apenas string opcional.
 */
export interface BubbleOutcome {
  kind: string;
  messageId?: string | null;
}

export interface SendInBubblesOpts<T extends BubbleOutcome = BubbleOutcome> {
  enabled: boolean;
  maxChars: number;
  send: (body: string) => Promise<T>;
  sleep: (ms: number) => Promise<void>;
  /** ms de jitter humano entre bolhas (só entre, não antes da 1ª). */
  jitter: () => number;
  /**
   * Roda UMA vez, antes do 1º envio, recebendo a 1ª bolha — é o gancho do
   * atraso humano do turno ("digitando…" + espera proporcional; ver
   * `atraso-humano.ts`).
   *
   * Recebe a 1ª BOLHA, não o corpo inteiro, e a diferença é a que se vê no
   * aparelho: quem escreve em bolhas manda a primeira assim que ela fica
   * pronta, não depois de digitar as cinco. Dimensionar a espera pelo corpo
   * todo faria uma resposta longa e picotada ficar parada no teto antes da
   * primeira palavra aparecer.
   *
   * UMA vez, e não por bolha, porque entre bolhas já existe o jitter anti-ban:
   * chamá-lo a cada uma somaria duas esperas na mesma pausa.
   *
   * OPCIONAL — sem ele o comportamento é exatamente o de antes, que é o que
   * mantém os testes existentes intactos. Chamador de produção há UM só
   * (`inbound-turn.ts`); o turno de follow-up NÃO passa por aqui — ele fala com
   * `channel.send` direto (`followup-turn.ts:604`), então a mensagem proativa
   * segue saindo sem pausa humana. É escopo deliberado: o "rápido demais" que
   * este gancho conserta é o da RESPOSTA que chega junto com o "✓✓" do cliente,
   * e um follow-up não responde a nada que ele acabou de mandar.
   */
  antesDaPrimeira?: (primeiraBolha: string) => Promise<void>;
  /**
   * Quantas bolhas ainda cabem no teto de mensagens do turno (MAX_SENDS_PER_TURN).
   * Um parágrafo = uma bolha, então sem isto um único send_message de 7 parágrafos
   * sairia em 7 mensagens físicas, passando do teto que existe para barrar isso.
   * Ausente = sem teto.
   */
  maxBubbles?: number;
}

/**
 * Envia o corpo em bolhas quando `enabled`; senão um envio só. Cada bolha passa
 * pelo mesmo `send` (que no runtime é o channel.send pós-guardrails, com seq++).
 * Para no 1º outcome que não seja de sucesso ('sent'/'already_sent'/'queued')
 * e o devolve — não segue mandando bolha após veto/bloqueio/falha.
 *
 * LIMITAÇÃO CONHECIDA: o contador de cap diário do pacing anti-ban (recordSend)
 * conta o send lógico UMA vez por turno, então um turno de N bolhas avança o cap
 * em 1, não N — aceitável por ora (doutrina: "anti-ban gateia uma vez"); revisitar
 * se o warm-up precisar de precisão por mensagem física.
 */
const OK_KINDS = new Set(["sent", "already_sent", "queued"]);

/**
 * A decisão de fatiamento do `sendInBubbles`, exposta separadamente.
 *
 * O turno precisa saber QUAL é a primeira bolha ANTES de o guardrail tomar o
 * lock do número: a pausa humana é paga fora da transação (no
 * `esperaForaDoLock` do turno) e é medida pela primeira bolha, não pelo corpo
 * todo. Duas cópias desta lógica fariam a pausa medir um texto e o canal
 * mandar outro.
 *
 * Pura: sem I/O, sem relógio, sem canal. Devolve `[]` para corpo vazio (quem
 * chama decide; o `sendInBubbles` passa o corpo original ao `send`).
 */
export function splitForSend(
  body: string,
  enabled: boolean,
  maxChars: number,
  maxBubbles?: number,
): string[] {
  return enabled ? limitarBolhas(splitIntoBubbles(body, maxChars), maxBubbles) : [body];
}

export async function sendInBubbles<T extends BubbleOutcome>(
  body: string,
  opts: SendInBubblesOpts<T>,
): Promise<T> {
  const bubbles = splitForSend(body, opts.enabled, opts.maxChars, opts.maxBubbles);
  if (bubbles.length === 0) return opts.send(body); // corpo vazio: deixa o canal decidir
  let last: T | undefined;
  for (let i = 0; i < bubbles.length; i++) {
    // Antes da 1ª: o atraso humano do turno. Entre as demais: o jitter anti-ban
    // que já existia. Nunca os dois na mesma pausa.
    if (i === 0) await opts.antesDaPrimeira?.(bubbles[0]!);
    else await opts.sleep(opts.jitter());
    last = await opts.send(bubbles[i]!);
    if (!OK_KINDS.has(last.kind)) return last; // veto/bloqueio/falha: para aqui
  }
  return last!;
}

/**
 * Teto de mensagens FÍSICAS do turno ("bolhas incluídas"): o que passa dele segue
 * junto na última bolha, na ordem — nada do texto se perde.
 * ponytail: a última bolha pode passar de maxChars; é o preço de não picotar além do teto.
 */
function limitarBolhas(bubbles: string[], maxBubbles = Number.POSITIVE_INFINITY): string[] {
  if (bubbles.length <= maxBubbles || maxBubbles < 1) return bubbles;
  return [...bubbles.slice(0, maxBubbles - 1), bubbles.slice(maxBubbles - 1).join("\n\n")];
}

/**
 * Quantas bolhas UM send_message pode usar do teto do turno (MAX_SENDS_PER_TURN).
 *
 * Bug medido de cabeça (sem isto): com o parágrafo como bolha, um "Oi!" + "Vou
 * ver a agenda." + "Um instante." gastava as 3 vagas do teto padrão, e o envio
 * seguinte do mesmo turno — a confirmação depois de chamar a Agenda — era
 * recusado. Enquanto sobra mais de uma vaga, uma fica reservada para o próximo
 * envio; o excedente vai junto na última bolha (`limitarBolhas`), nada se perde.
 * Nunca menos de 1: quem chega aqui já passou pela checagem do teto.
 */
export function bolhasQueCabemNoEnvio(maxSendsPerTurn: number, seq: number): number {
  const restantes = maxSendsPerTurn - seq;
  return restantes > 1 ? restantes - 1 : 1;
}
