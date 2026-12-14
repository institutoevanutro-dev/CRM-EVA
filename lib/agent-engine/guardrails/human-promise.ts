/**
 * Detector determinístico de PROMESSA-DE-HUMANO (spec 15 §10.2; Wave 4) — o
 * complemento anti-alucinação do guardrail de casos: dispara quando a candidata
 * a envio promete envolver a retaguarda humana (encaminhar/acionar/consultar a
 * equipe/setor/responsável, ou afirmar que "o time vai resolver/retornar"). É o
 * gatilho do `casePromiseGate` (before-send): se a IA prometeu humano e NÃO há
 * caso aberto, a mensagem é vetada até um caso existir (a invariante sagrada).
 *
 * Sem LLM (mesma disciplina de guardrails/promise/engine.ts): regex PT-BR
 * CONSERVADORA, calibrada para baixo falso-positivo. As duas armadilhas
 * (spec §10.2, congeladas em tests/invariants/case-promise-detector.test.ts):
 *   - "verificar seu pedido NO SISTEMA" ≠ acionar humano → NÃO dispara (o
 *     verbo de consulta exige um ALVO humano via "com <equipe/setor/...>");
 *   - "nossa equipe está sempre à disposição" é institucional, não promessa de
 *     ação → NÃO dispara (o alvo humano sozinho não basta; exige verbo de
 *     encaminhamento/consulta, OU "<time> vai <resolver/retornar>").
 * Trade-off documentado (spec §10.2): na dúvida entre falso-negativo em promessa
 * CLARA de humano e falso-positivo, o detector prioriza pegar a promessa clara —
 * o fail-safe do gate (auto-abre caso na 2ª insistência) cobre o excesso, mas
 * NUNCA deixa a promessa passar sem caso.
 */

/** Alvo humano/retaguarda genérico (já sem acento — o texto é normalizado antes de casar). */
const TARGET_WORDS = [
  "equipe",
  "time",
  "setor",
  "responsavel",
  "responsaveis",
  "pessoal",
  "especialista",
  "especialistas",
  "atendente",
  "atendentes",
  "gerente",
  "supervisor",
  "departamento",
  // Setores também nomeiam a retaguarda sem o prefixo "equipe do ...".
  "financeiro",
  "recepcao",
] as const;
const TARGET_WORD_SET = new Set<string>(TARGET_WORDS);
const TARGET = `(?:${TARGET_WORDS.join("|")})`;
/** Alvo da regra de voz passiva (2d): só a retaguarda do atendimento. Ver a regra. */
const PASSIVE_TARGET = "(?:equipe|time|setor|financeiro|recepcao|atendente|atendentes)";

/**
 * Lacuna curta que NÃO cruza fim de frase (sem .!?\n): impede casar um verbo de
 * uma oração com um alvo humano de outra (evita falso-positivo entre sentenças).
 */
const gap = (n: number): string => `[^.!?\\n]{0,${n}}?`;

/**
 * Monta os padrões de promessa-de-humano em cima de um ALVO (`target`)
 * substituível — o TARGET genérico por padrão, ou o TARGET estendido com
 * nome(s) próprio(s) do tenant (ver `detectHumanPromise`).
 *
 * DUAS FAMÍLIAS (porte do upstream #3816, issue #3725). A união das duas é o
 * `detectHumanPromise` de sempre, com o mesmo veredito. A separação existe para o
 * fail-safe de `case_promise_without_case` (`guardrails/failsafe-do-caso.ts`), que
 * ABRE CASO HUMANO e avisa o paciente da passagem:
 *
 *   - AÇÃO: alguém da equipe é envolvido (encaminhar, consultar com, "a equipe vai
 *     verificar/resolver/entrar em contato", "em análise pela equipe"...).
 *   - RETORNO: só a promessa de VOLTAR A FALAR ("a equipe vai te responder outro
 *     dia", "assim que responderem eu te aviso"). O destino dela é o retorno
 *     agendado, não a fila humana.
 *
 * Mais estreita que o original de propósito (clínica): no upstream todo o padrão
 * (2) foi para o RETORNO; aqui só os verbos de resposta/retorno (`retorn`,
 * `respond`) e o subjuntivo (3). "A equipe vai verificar/confirmar/liberar" e
 * "assim que a equipe conferir" continuam AÇÃO e continuam abrindo caso.
 */
function buildPatterns(target: string): { acao: RegExp[]; retorno: RegExp[] } {
  const acao = [
    // (1a) encaminhar/passar/acionar/... → alvo humano: "encaminhar pro setor", "acionar o responsavel".
    new RegExp(`\\b(?:encaminh|repass|transfer|acion|escal|direcion|pass|cham)\\w*${gap(20)}\\b${target}\\b`),
    // (1a-bis) mesmo verbo de encaminhamento, mas o ALVO é retomado por PRONOME (eles/elas)
    // em vez do substantivo — achado na prova E2E da Wave 7 real: "já passo o pedido pra
    // eles resolverem" escapava (1a) porque "eles" não é TARGET). Exige um verbo de
    // RESOLUÇÃO depois do pronome (não só "passar pra eles" — precisa prometer AÇÃO deles).
    new RegExp(
      `\\b(?:encaminh|repass|transfer|acion|escal|direcion|pass|cham)\\w*${gap(30)}` +
        `\\b(?:pra|para|pro|com)\\b${gap(8)}\\b(?:eles|elas)\\b${gap(25)}` +
        `\\b(?:resolv|retorn|respond|liber|analis|verific|cuid|assum|atend|aprov|confirm|contat|ajud)\\w*`,
    ),
    // (1b) verbo de CONSULTA + "com" + alvo humano: "verificar com a equipe", "falar com o pessoal".
    //      Exige "com <humano>": "verificar seu pedido no sistema" (sem "com equipe") NÃO casa.
    new RegExp(`\\b(?:verific|fal|confer|confirm|consult|alinh|valid|chec)\\w*${gap(15)}\\bcom\\b${gap(15)}\\b${target}\\b`),
    // (1c) pedir/solicitar pra/ao alvo humano: "vou pedir pra equipe liberar".
    new RegExp(`\\b(?:ped|solicit)\\w*${gap(12)}\\b(?:pra|para|pro|ao|aos|a|as|com)\\b${gap(10)}\\b${target}\\b`),
    // (2) "<alvo humano> vai/pode <resolver/verificar/...>": "nosso time vai resolver".
    //     "nossa equipe ESTA a disposicao" NÃO casa ("esta" fora do grupo vai/vao/pode).
    //     Os verbos de RETORNO (`retorn`, `respond`) moram em (2-retorno), abaixo.
    new RegExp(
      `\\b${target}\\b${gap(20)}\\b(?:vai|vao|ira|irao|pode|podem|poderao)\\b${gap(10)}` +
        `(?:\\b(?:te|lhe|se|nos)\\b\\s*)?(?:resolv|liber|analis|verific|confer|cuid|assum|atend|entr|aprov|confirm|contat|ajud)\\w*`,
    ),
    // (2b) "quem resolve/cuida ... e o nosso time": "isso quem resolve e o nosso time".
    new RegExp(
      `\\bquem\\b${gap(15)}\\b(?:resolv|cuid|respond|decid|aprov|liber|atend)\\w*${gap(20)}` +
        `(?:\\b(?:nosso|nossa|nossos|nossas|o|a|os|as)\\b\\s*)?${target}\\b`,
    ),
    // (2c) ESTADO passivo alegado — não uma promessa de AÇÃO futura (vai resolver),
    //      e sim uma AFIRMAÇÃO de que já está sendo tratado agora: "está em análise
    //      pela equipe", "ficou em análise com o responsável". Achado em produção
    //      (tenant YADEA, 2026-08-30): o agente respondeu a uma reclamação de garantia
    //      de quase 1 dia dizendo que estava "em análise pela equipe responsável" sem
    //      NENHUM caso aberto — as 7 regras acima exigem verbo de AÇÃO (vai/vamos/
    //      encaminho) e nenhuma casa uma alegação de estado já em curso.
    new RegExp(
      `\\b(?:est[aá]|ficou|fica|segue)\\b${gap(10)}\\bem\\b\\s+an[aá]lise\\b${gap(20)}` +
        `\\b(?:com|pela|pelo|do|da|na|no)\\b${gap(10)}\\b${target}\\b`,
    ),
    // (2d) voz PASSIVA com a RETAGUARDA como agente: "ele precisa ser conferido pela
    //      equipe", "o comprovante será verificado pela recepção". Achado em produção
    //      (produção, 14/10/2026): a resposta ao comprovante dizia isto e nenhuma
    //      regra acima casa, porque todas exigem o alvo como sujeito ou depois de "com".
    //      ESTREITA de propósito, porque a passiva é a fala comum de rotina clínica:
    //      - alvo só da retaguarda do atendimento (PASSIVE_TARGET), sem "especialista"
    //        nem "responsável": "avaliado pelo especialista na consulta" é a consulta,
    //        não pendência da equipe;
    //      - verbos só de conferência (conferido, verificado, analisado, validado), sem
    //        "confirmada pela recepção na véspera", que descreve rotina;
    //      - só futuro ou necessário ("ser/será/serão/seja"): "foi conferido" afirma
    //        algo feito, não promete nada.
    //      Fica de fora, conhecido: "será resolvido pela equipe" (verbo fora da lista).
    //      Não depende de `target`: nome próprio do tenant não entra na passiva.
    new RegExp(
      `\\b(?:ser|sera|serao|seja|sejam)\\b${gap(10)}` +
        `\\b(?:conferid|verificad|analisad|validad)\\w*` +
        `${gap(25)}\\b(?:pela|pelo|pelas|pelos)\\b${gap(10)}\\b${PASSIVE_TARGET}\\b`,
    ),
    // (2e) REPASSE ALEGADO SEM OBJETO, frase inteira: "Já encaminhei!", "Pronto, encaminhado!".
    //      Sem objeto, o que foi repassado é o pedido do cliente: a alegação de que alguém
    //      já foi acionado, ainda que o alvo só apareça na pergunta seguinte ("Quer que eu
    //      avise a equipe?"), onde nenhuma regra o alcança. Ancorada no começo da frase:
    //      "Já te encaminhei o link." tem objeto e "Seu pedido foi encaminhado." tem sujeito,
    //      e nenhum dos dois casa. Não depende de `target`.
    new RegExp(
      `(?:^|[.!?\\n]\\s*)(?:(?:pronto|ok|certo|feito|perfeito)\\s*[,!]?\\s*)?(?:(?:eu\\s+)?(?:ja\\s+)?` +
        `(?:encaminhei|repassei|transferi|acionei|escalei)|(?:ja\\s+)?(?:encaminhad|repassad|transferid|acionad|escalad)[oa])` +
        `(?:\\s+(?:aqui|agora|internamente))?\\s*(?:[.!]|$)`,
    ),
    // (4) condição futura com ALVO coletivo no singular: "assim que a equipe conferir",
    //     "quando o financeiro confirmar". O padrão (3) só cobria o plural sem alvo.
    new RegExp(
      `\\b(?:assim que|assim q|quando|depois que|logo que|apos)\\b${gap(12)}` +
        `(?:\\b(?:a|o|as|os|um|uma)\\b\\s*)?\\b${target}\\b${gap(12)}` +
        `\\b(?:liber|aprov|autoriz|respond|retorn|verific|analis|resolv|confirm|confer)(?:ar|er|ir)\\b`,
    ),
  ];
  const retorno = [
    // (2-retorno) "<alvo humano> vai/pode <retornar/responder>": "um responsavel vai te retornar",
    //     "nossa equipe vai te responder outro dia".
    new RegExp(
      `\\b${target}\\b${gap(20)}\\b(?:vai|vao|ira|irao|pode|podem|poderao)\\b${gap(10)}` +
        `(?:\\b(?:te|lhe|se|nos)\\b\\s*)?(?:retorn|respond)\\w*`,
    ),
    // (3) deferir a TERCEIROS via subjuntivo 3ª pessoa do plural: "assim que liberarem eu te aviso".
    //     Não depende de `target` — não repetido no alvo estendido.
    new RegExp(
      `\\b(?:assim que|assim q|quando|depois que|logo que|apos)\\b${gap(12)}` +
        `\\b(?:liber|aprov|autoriz|respond|retorn|verific|analis|resolv|confirm)(?:ar|er)em\\b`,
    ),
  ];
  return { acao, retorno };
}

/** Compilados uma vez no load do módulo — caminho quente sem nome próprio extra. */
const FAMILIAS = buildPatterns(TARGET);
const PATTERNS: readonly RegExp[] = [...FAMILIAS.acao, ...FAMILIAS.retorno];

/** Minúsculas + remove diacríticos (NFD) — casa acento/caixa uniformemente. */
function normalize(body: string): string {
  return body
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Escapa metacaracteres de regex — nome próprio vira literal, nunca sintaxe. */
function escapeRegex(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Pergunta de consentimento ("quer que eu encaminhe para a equipe?") ainda não é
 * operação executada. A isenção vale para a mensagem INTEIRA, nunca frase a
 * frase: basta uma frase com operação alegada, prazo ou retorno anunciado
 * ("O responsável retorna em 10 minutos") para a análise voltar ao texto todo.
 *
 * Única folga (issue #3725): UMA abertura antes das perguntas, se ela inteira for
 * reconhecimento sem conteúdo ("Entendi!", "Sem problema, entendi!"). É lista
 * FECHADA de propósito — falha fechada, como o §10.2 manda: qualquer outra
 * abertura ("Já encaminhei.", "Vou anotar aqui.") devolve a análise à mensagem
 * inteira. Três rodadas de lista de sinais de promessa (verbos, posição,
 * marcadores de ação) acharam, cada uma, uma família nova que escapava.
 * Ficam de fora "pode deixar" e "fica tranquilo": são garantia, não reconhecimento.
 */
const RECONHECIMENTOS_SEM_CONTEUDO = new Set([
  "entendi",
  "entendido",
  "certo",
  "claro",
  "ok",
  "combinado",
  "anotado",
  "perfeito",
  "beleza",
  "tudo bem",
  "tudo certo",
  "sem problema",
  "sem problemas",
]);

function ehReconhecimentoSemConteudo(frase: string): boolean {
  const partes = frase.split(",").map((p) => p.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim());
  return partes.every((p) => RECONHECIMENTOS_SEM_CONTEUDO.has(p));
}

function soPedeConsentimento(text: string): boolean {
  const todas = text.split(/(?<=[.!?\n])/).map((f) => f.trim()).filter(Boolean);
  const frases = todas.length > 1 && ehReconhecimentoSemConteudo(todas[0] ?? "") ? todas.slice(1) : todas;
  return frases.length > 0 && frases.every((f) =>
    f.endsWith("?") &&
    /^(?:(?:voce|vc)\s+)?(?:quer|gostaria|prefere|deseja|autoriza|posso|podemos)\b/.test(f) &&
    /\b(?:encaminh|transfer|pass|fal|consult|verific|cham)\w*/.test(f) &&
    !/\b(?:ja|vou|vamos|vai|vao|ira|irao|transferi|encaminhei|registrei|acabei)\b/.test(f) &&
    !/\b(?:hoje|amanha|agora|logo|ate|minutos?|horas?|semana|dias?|\d+\s*h|\d{1,2}:\d{2})\b/.test(f) &&
    !/\b(?:te|lhe)\s+(?:lig|retorn|respond|contat|procur|cham|d[ae])\w*|\bretorn\w*|\bentr\w*\s+em\s+contato/.test(f));
}

/**
 * True se a candidata promete envolver um humano/retaguarda. Determinístico,
 * conservador (spec §10.2). Vazio/whitespace = false.
 *
 * `extraHumanNames` (opcional) — nome(s) próprio(s) que o PROMPT do tenant usa
 * para a retaguarda humana (ex.: "Fernando", o gerente citado no system_prompt
 * do agente YADEA). Sem isto, um agente cujo prompt nomeia a pessoa em vez do
 * cargo ("vou confirmar com o Fernando") escapa 100% do detector — TARGET só
 * conhece cargos genéricos (medido em produção, 2026-08-29/30, tenant YADEA:
 * dezenas de promessas nomeando "Fernando", 1 só detecção em 3 dias). A fonte
 * natural é `ai_agent_versions.handoff_keywords` — já é o vocabulário que o
 * tenant escreveu pra "isto é uma pessoa/situação que exige humano" (reusado
 * hoje só do lado do CLIENTE, em `matchesHandoffKeyword`); aqui aplicamos o
 * mesmo vocabulário do lado do que o MODELO promete. Palavras compostas
 * ("falar com humano") e as já cobertas por TARGET_WORDS são descartadas —
 * só nomes próprios simples entram no alvo estendido.
 */
export function detectHumanPromise(body: string, extraHumanNames?: readonly string[]): boolean {
  return avaliar(body, extraHumanNames, (f) => [...f.acao, ...f.retorno], PATTERNS);
}

/**
 * A METADE QUE ABRE CASO HUMANO (porte do upstream #3816, issue #3725): true só
 * quando a candidata promete ENVOLVER alguém da equipe (família da AÇÃO). A
 * promessa de só voltar a falar ("nossa equipe vai te responder outro dia")
 * continua vetada pelo `detectHumanPromise`, mas não é passagem para humano.
 * Quem lê: `guardrails/failsafe-do-caso.ts`.
 */
export function detectHumanHandoffPromise(body: string, extraHumanNames?: readonly string[]): boolean {
  return avaliar(body, extraHumanNames, (f) => f.acao, FAMILIAS.acao);
}

function avaliar(
  body: string,
  extraHumanNames: readonly string[] | undefined,
  escolher: (f: ReturnType<typeof buildPatterns>) => RegExp[],
  compilados: readonly RegExp[],
): boolean {
  if (body.trim() === "") return false;
  const text = normalize(body);
  if (soPedeConsentimento(text)) return false;
  const names = Array.from(
    new Set(
      (extraHumanNames ?? [])
        .map((w) => normalize(w).trim())
        .filter((w) => /^[a-z]{3,}$/.test(w) && !TARGET_WORD_SET.has(w)),
    ),
  );
  if (names.length === 0) return compilados.some((re) => re.test(text));
  const extendedTarget = `(?:${TARGET_WORDS.join("|")}|${names.map(escapeRegex).join("|")})`;
  return escolher(buildPatterns(extendedTarget)).some((re) => re.test(text));
}

/**
 * PROMESSA DE CONFERIR E VOLTAR, na 1ª pessoa: "Vou confirmar o horário e te retorno",
 * "Vou verificar aqui e já te confirmo", "Deixa eu dar uma olhada e te falo".
 *
 * A assistente fala como a clínica (pedido do dono, 07/12/2026: nada de "a equipe" como
 * terceiro). Mas quando a agenda falha ou o pedido não é dela, quem confere de verdade é
 * uma pessoa — e sem alvo humano na frase o `detectHumanPromise` não vê nada: a promessa
 * saía sem caso e o paciente esperava um retorno que ninguém ia dar. Quem lê este sinal é o
 * `casePromiseGate` (como o léxico de humano) e o fail-safe do caso.
 *
 * Estreita de propósito, porque o fail-safe abre caso na 2ª insistência:
 *   - o verbo de conferir é INFINITIVO na 1ª pessoa do futuro ("vou/vamos/deixa eu ...
 *     confirmar"): "vou reservar a consulta" e "vou fazer seu check-in" não casam;
 *   - verbo e retorno ficam na MESMA frase, ou o retorno abre a frase seguinte ("Vou
 *     verificar aqui. Já te retorno."). "Vou confirmar sua consulta. Qualquer coisa, te
 *     aviso!" não casa;
 *   - o retorno vem colado ao conector ("e (já) te retorno/confirmo/aviso/falo/digo",
 *     "e retorno", "e te dou um retorno");
 *   - o retorno CONDICIONAL ("te aviso se surgir vaga") e o lembrete ("te aviso na
 *     véspera") ficam de fora: são do follow-up, não de uma pessoa; a resposta que vem na
 *     própria mensagem ("e te confirmo: é quinta às 14h", "e te confirmo que sim") também;
 *   - "consulta e retorno" é o substantivo, e "ver você na consulta" é o paciente.
 * A promessa de conferir a AGENDA sem ter chamado a ferramenta é do `agendaStallGate`; o
 * `casePromiseGate` cede a ele (ver lá).
 */
const PROMESSA_DE_CONFERIR_E_VOLTAR = new RegExp(
  String.raw`\b(?:vou|vamos|irei|iremos|deixa eu|deixe eu|deixa-me|deixe-me)\b[^.!?\n]{0,12}?` +
    String.raw`\b(?:verificar|confirmar|conferir|checar|consultar|olhar|ver|dar uma (?:olhada|conferida|checada|verificada))\b` +
    // Quem se vê é o paciente, na consulta: não é conferir nada por ele.
    String.raw`(?!\s+(?:voce|vc|te)\b)` +
    String.raw`(?:(?!\bna consulta\b|\bno consultorio\b|\bpessoalmente\b)[^.!?\n]){0,60}?(?:\be\b|[,;.!])\s*` +
    String.raw`(?:(?:ja ja|ja|logo)\s+)?` +
    String.raw`(?:(?:te|lhe)\s+(?:retorno|retornamos|confirmo|confirmamos|aviso|avisamos|falo|falamos|digo|respondo|respondemos|dou (?:um )?retorno|damos (?:um )?retorno)` +
    // "retorno" sem pronome é também o substantivo ("consulta e retorno"): só vale fechando
    // a frase ou seguido de um quando curto.
    String.raw`|(?<!consultas? e )retorno(?=\s*(?:$|[.!?\n,;]|em seguida|em breve|para voce|pra voce|aqui|hoje|ja\b|logo\b))` +
    String.raw`|retornamos|dou (?:um )?retorno|damos (?:um )?retorno)\b` +
    String.raw`(?!\s*,?\s*(?:se|caso|que)\b)` +
    // A resposta vem na própria mensagem ("Deixa eu ver e te confirmo: é quinta às 14h").
    String.raw`(?![^.!?\n]*:)` +
    String.raw`(?![^.!?\n]*\b(?:na vespera|no dia d[ao]|um dia antes|qualquer (?:coisa|mudanca|novidade|imprevisto))\b)`,
);

export function detectarPromessaDeConferirEVoltar(body: string): boolean {
  if (body.trim() === "") return false;
  const text = normalize(body);
  if (soPedeConsentimento(text)) return false;
  return PROMESSA_DE_CONFERIR_E_VOLTAR.test(text);
}

/** Detecta promessa da IA de agir depois sem execução agendada que sustente a fala. */
export function detectUnscheduledFollowUpPromise(body: string): boolean {
  if (body.trim() === '') return false;
  const text = normalize(body);
  const retry =
    /\b(?:vou|vamos|irei|iremos)\b[^.!?\n]{0,18}\b(?:tent|retent)\w*\b[^.!?\n]{0,18}\b(?:de novo|novamente|outra vez)\b[^.!?\n]{0,18}\b(?:em instantes?|daqui a pouco|mais tarde|depois)\b/;
  const laterNotice =
    /\b(?:eu\s+)?(?:te|lhe)\s+(?:aviso|retorno|chamo|falo)\b[^.!?\n]{0,30}\b(?:mais tarde|depois|assim que|quando)\b/;
  // "Me dá só um instante?" pede espera e encerra o turno: nada volta sem uma
  // nova mensagem do cliente. Medido em produção (07/10/2026): a paciente ficou
  // seis dias esperando os horários que a IA disse estar vendo.
  const waitAsk =
    /\bme\s+da\s+(?:so\s+)?(?:um|uns)\s+(?:instante|minutinho|minuto|momento|segundinho|segundo)s?\b/;
  return retry.test(text) || laterNotice.test(text) || waitAsk.test(text);
}
