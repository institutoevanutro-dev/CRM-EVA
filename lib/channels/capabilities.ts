/**
 * O ÚNICO lugar do sistema que pode conhecer a diferença entre os canais.
 *
 * Feature nenhuma pergunta *com quem* falamos — pergunta *o que o canal permite*
 * (invariante 1 de `docs/doctrine/restricao-de-canal.md`). Cada capability abaixo
 * nasce de uma diferença real e medida entre WAHA e Meta Cloud; capability que
 * ninguém consome é código morto, e o teste de matriz reprova.
 */
import { WINDOW_MS } from "@/lib/agent-engine/guardrails/messaging-window";
import type { ChannelCapabilities, ChannelProvider, ProviderDeMensagem } from "./types";

export type { ChannelProvider, ChannelCapabilities, ProviderDeMensagem };

/**
 * A matriz descreve o que um canal de MENSAGEM permite — por isso a chave é
 * `ProviderDeMensagem`, não `ChannelProvider`. Perguntar a uma linha de voz se
 * ela manda texto fora da janela de 24h é erro de categoria, e responder
 * qualquer coisa (inclusive tudo `false`) faria a pergunta parecer legítima.
 * `capabilitiesOf` segue falhando fechado para quem não está aqui.
 */
export const CHANNEL_CAPABILITIES: Record<ProviderDeMensagem, ChannelCapabilities> = {
  // Auto-restrição: falo quando quiser, mas o WhatsApp me bane se eu abusar.
  waha: {
    freeformOutsideWindow: true,
    requiresTemplates: false,
    // Não há WABA por trás: não existe definição aprovada para gerir.
    canManageTemplates: false,
    banRisk: true,
    minIntervalMs: null,
    voiceNote: "server-convert",
    groups: "full",
    costPerMessage: false,
    canSend: true,
    iaResponde: true,
    janelaHumanaMs: null,
    janelaAutomaticaMs: null,
    limiteDeTexto: null,
    midiaDeEnvio: "completa",
    // O NOWEB sem store só marca leitura por id (porte de melgarafael/DeskcommCRM#5047).
    marcaLidasPorMensagem: true,
    confirmaAckPorMensagem: true,
    // Editar e apagar para todos o que o atendente enviou (DeskcommCRM #1626).
    alteraMensagemEnviada: true,
  },
  // Hetero-restrição: não me banem, mas a Meta me proíbe e me cobra.
  meta_cloud: {
    freeformOutsideWindow: false,
    requiresTemplates: true,
    // A Graph API cria e edita definições; o repo hoje só ESPELHA, e é essa
    // lacuna que a capability torna visível em vez de deixar implícita.
    canManageTemplates: true,
    banRisk: false,
    minIntervalMs: 6000,
    voiceNote: "opus-only",
    groups: "limited",
    costPerMessage: true,
    canSend: true,
    iaResponde: true,
    janelaHumanaMs: null,
    janelaAutomaticaMs: null,
    limiteDeTexto: null,
    midiaDeEnvio: "completa",
    marcaLidasPorMensagem: false,
    confirmaAckPorMensagem: false,
    alteraMensagemEnviada: false,
  },
  // Mesma hetero-restrição do canal oficial, por baixo: é um BSP: a WABA é da
  // Meta, os templates são aprovados pela Meta e a janela de 24h é da Meta. O
  // intermediário muda o TRANSPORTE (quem endereça, como se autentica), não o
  // que o WhatsApp permite — e capability descreve o permitido, não o encanamento.
  //
  // As duas diferenças reais, medidas na doc do provider, não na intuição:
  //
  //  - `voiceNote: "opus-only"`. O provider tem um `voiceNote: true` no envio,
  //    mas exige ogg/opus mono explicitamente e NÃO converte — mesma restrição
  //    do canal oficial. Ler o campo booleano como "ele resolve para mim" é o
  //    erro que manda mp3 e entrega anexo de música.
  //  - `groups: "limited"`. Existe API de grupos, mas só em plano de uso e só
  //    para números fora de coexistência. Capability é o que a instalação MÉDIA
  //    pode fazer; prometer "full" aqui quebraria em quem não paga o plano.
  // `freeformOutsideWindow: false` está MEDIDO, não deduzido. A API aceita o
  // envio livre (200 + wamid) e a Meta recusa a ENTREGA depois, pelo webhook:
  //
  //   131047 Re-engagement message — "The 24-hour customer service window for
  //   this contact is closed. Send an approved template to re-open the
  //   conversation, or wait for the contact to message you first."
  //
  // O detalhe que engana: mandar um template NÃO abre a janela. Só o cliente
  // abre, respondendo. Quem ler o 200 como "enviado" acha que funciona.
  zernio: {
    freeformOutsideWindow: false,
    requiresTemplates: true,
    canManageTemplates: true,
    banRisk: false,
    minIntervalMs: 6000,
    voiceNote: "opus-only",
    groups: "limited",
    costPerMessage: true,
    canSend: true,
    iaResponde: true,
    janelaHumanaMs: null,
    janelaAutomaticaMs: null,
    limiteDeTexto: null,
    midiaDeEnvio: "completa",
    marcaLidasPorMensagem: false,
    confirmaAckPorMensagem: false,
    alteraMensagemEnviada: false,
  },
  // O Direct não tem template aprovado nem janela de 24h formal como o
  // WhatsApp — a restrição real da API é a janela de 24h desde a última
  // mensagem do cliente, imposta pela PLATAFORMA (hetero-restrição), não
  // auto-restrição por volume como o `waha`. Sem grupos, sem gestão de
  // template — por isso `costPerMessage: false` é o único valor honesto hoje.
  //
  // Etapa 2: GENTE passa a poder responder, até 7 dias desde a última mensagem
  // do cliente (a tag HUMAN_AGENT da Meta) — `janelaHumanaMs`. A IA continua
  // fora (`iaResponde: false`): a extensão é para o humano, não para automação.
  // `limiteDeTexto: 1000` e `midiaDeEnvio: "so_foto"` são limites medidos da
  // API do Direct, não do WhatsApp.
  meta_instagram: {
    freeformOutsideWindow: false,
    requiresTemplates: false,
    canManageTemplates: false,
    banRisk: false,
    minIntervalMs: 1000,
    voiceNote: "opus-only",
    groups: "none",
    costPerMessage: false,
    // Etapa 2: a EQUIPE responde pelo Inbox (texto e foto). A IA não
    // (`iaResponde: false`); quem escolhe sessão para automação lê os dois.
    canSend: true,
    iaResponde: false,
    janelaHumanaMs: 7 * 24 * 60 * 60 * 1000,
    // Etapa 3: o FOLLOW-UP sai sozinho, mas só dentro das 24h desde a última
    // mensagem do cliente (a janela padrão da Meta, sem etiqueta humana).
    janelaAutomaticaMs: WINDOW_MS,
    limiteDeTexto: 1000,
    midiaDeEnvio: "so_foto",
    marcaLidasPorMensagem: false,
    confirmaAckPorMensagem: false,
    alteraMensagemEnviada: false,
  },
};

/**
 * O que assumir quando o banco NÃO diz qual é o canal — só quando a linha de
 * `channel_sessions` não pôde ser lida (a coluna é `not null default 'waha'`,
 * então uma sessão que existe sempre responde).
 *
 * Espelha o default da coluna de propósito: é o que mantém o comportamento
 * idêntico ao dos literais que as Tasks 4b/5 deixaram no código. E é o canal
 * CONSERVADOR dos dois — banRisk armado, throttle e warm-up ligados; errar para
 * o lado do meta_cloud desarmaria o anti-ban num número que pode ser banido.
 */
export const DEFAULT_CHANNEL_PROVIDER: ChannelProvider = "waha";

/**
 * Constantes nomeadas dos providers. Existem para que nenhum arquivo fora deste
 * módulo precise escrever a string — é o que o `scripts/lint-channels.ts` cobra.
 */
export const CHANNEL_PROVIDER_WAHA: ChannelProvider = "waha";
export const CHANNEL_PROVIDER_META: ChannelProvider = "meta_cloud";
export const CHANNEL_PROVIDER_ZERNIO: ChannelProvider = "zernio";
/** Chamada de voz WhatsApp (spec 18). Não transporta mensagem — ver abaixo. */
export const CHANNEL_PROVIDER_WACALLS: ChannelProvider = "wacalls";
/** Instagram Direct (etapa 1 recebe; envio chega na etapa 2 — spec §5.5). */
export const CHANNEL_PROVIDER_INSTAGRAM: ChannelProvider = "meta_instagram";

/**
 * Os providers por onde MENSAGEM entra e sai — a única lista que responde
 * "este canal serve para conversar?".
 *
 * Existe porque `channel_sessions` deixou de ser só a tabela dos transportes de
 * texto quando a voz entrou nela, e ~39 leituras daquela tabela não filtram
 * provider nenhum: elas dizem "canal" e querem dizer "canal de mensagem". Sem
 * esta lista, uma organização que pareia voz vê a linha de voz virar opção no
 * seletor "Número conectado", nascer amarrada ao primeiro agente publicado,
 * contar como canal conectado no retrato da instalação e ser escolhida por uma
 * automação para mandar texto — por um canal que não manda texto.
 *
 * `satisfies` e não anotação solta: um provider novo que não seja de mensagem
 * precisa ser DECIDIDO aqui, não esquecido.
 */
export const PROVIDERS_DE_MENSAGEM = [
  "waha",
  "meta_cloud",
  "zernio",
  "meta_instagram",
] as const satisfies readonly ProviderDeMensagem[];

/**
 * `true` quando a linha de `channel_sessions` é um canal de mensagem.
 *
 * Aceita `string | null | undefined` de propósito: quem chama está lendo uma
 * coluna do banco, que pode trazer um provider mais novo que este código (um
 * clone que atualizou o schema antes da imagem). Provider desconhecido responde
 * `false` — falhar fechado aqui significa "não use este canal para mandar
 * recado", que é o erro barato; o caro é mandar por um canal que não entrega.
 * A coluna é `not null default 'waha'`, então `null` só aparece quando a linha
 * não pôde ser lida, e aí também não há canal a usar.
 */
export function transportaMensagem(provider: string | null | undefined): boolean {
  return (PROVIDERS_DE_MENSAGEM as readonly string[]).includes(provider ?? "");
}

/**
 * Os providers que ESTE código conhece e que, sabidamente, não conversam.
 *
 * A diferença para `!transportaMensagem(p)` é a que separa "categoria" de
 * "falha", e ela decide o que o vigia de conexão faz com a linha:
 *
 *   - `wacalls` está aqui: ignorar em silêncio é o certo, e um aviso por sessão
 *     de voz a cada minuto seria ruído perpétuo.
 *   - um provider que o CHECK do banco já aceita e esta imagem ainda não conhece
 *     (o clone que aplicou o baseline antes de puxar a imagem nova) NÃO está
 *     aqui — ele tem de fazer barulho, porque uma conexão sem vigia e sem
 *     rastro é exatamente o buraco mudo que ninguém descobre.
 *
 * `transportaMensagem` responde `false` para os dois, e é o que se quer lá: na
 * hora de escolher por onde mandar recado, o desconhecido é tão inútil quanto a
 * voz. Aqui a pergunta é outra.
 */
export const PROVIDERS_SEM_MENSAGEM = ["wacalls"] as const;

/**
 * Erro de COMPILAÇÃO enquanto sobrar provider fora das duas listas. Provider
 * novo obriga a decidir se ele conversa — esquecer não é uma opção disponível.
 */
type ProviderNaoClassificado = Exclude<
  ChannelProvider,
  (typeof PROVIDERS_DE_MENSAGEM)[number] | (typeof PROVIDERS_SEM_MENSAGEM)[number]
>;
const _todoProviderFoiClassificado: ProviderNaoClassificado extends never ? true : never = true;
void _todoProviderFoiClassificado;

/** `true` só para provider conhecido cuja natureza não é mensagem. */
export function canalConhecidoSemMensagem(provider: string | null | undefined): boolean {
  return (PROVIDERS_SEM_MENSAGEM as readonly string[]).includes(provider ?? "");
}

/**
 * A TELA pode oferecer "responder" nesta conversa? `false` só para canal de
 * mensagem conhecido com `canSend: false` (nenhum hoje; o Instagram foi até a
 * etapa 2). Provider
 * ainda não lido (`null`) ou desconhecido responde `true`: travar o composer
 * por falta de dado seria pior, e quem decide o envio de fato é o handler, que
 * falha fechado (`capabilitiesOf`).
 */
export function canalRespondePeloCrm(provider: string | null | undefined): boolean {
  const caps = CHANNEL_CAPABILITIES[(provider ?? "") as ProviderDeMensagem];
  return caps ? caps.canSend : true;
}

/**
 * O canal grava o `ack` de entrega POR MENSAGEM? Pergunta do sinal de envio sem
 * ack (`./sinal-do-envio-sem-ack.ts`, porte do upstream #5405). Desconhecido =
 * `false`: na dúvida, nada de falso alarme.
 */
export function canalConfirmaAckPorMensagem(provider: string | null | undefined): boolean {
  return CHANNEL_CAPABILITIES[(provider ?? "") as ProviderDeMensagem]?.confirmaAckPorMensagem ?? false;
}

/**
 * O envio deve ler a conversa atrás dos ids que o canal marca como lidos? Só
 * canal de mensagem conhecido com `marcaLidasPorMensagem`. Desconhecido ou
 * `null` responde `false`: o visto é enfeite e não justifica leitura no caminho
 * da resposta (porte de melgarafael/DeskcommCRM#5047).
 */
export function canalMarcaLidasPorMensagem(provider: string | null | undefined): boolean {
  return CHANNEL_CAPABILITIES[(provider ?? "") as ProviderDeMensagem]?.marcaLidasPorMensagem ?? false;
}

/**
 * O canal serve de destino para AUTOMAÇÃO (as listas de "número de WhatsApp":
 * Conexões › Números, destino das automações)? Precisa enviar E a IA poder
 * falar por ele: o Instagram envia desde a etapa 2, mas só a equipe, pelo
 * Inbox. Desconhecido ou `null` responde `true`, pelo mesmo motivo de cima.
 */
export function canalDeEnvioAutomatico(provider: string | null | undefined): boolean {
  const caps = CHANNEL_CAPABILITIES[(provider ?? "") as ProviderDeMensagem];
  return caps ? caps.canSend && caps.iaResponde : true;
}

/**
 * O nome do TRANSPORTE, para aviso e log lidos por gente — nunca confundir com
 * `nomeDoCanal` de `./estado.ts` (o APELIDO da conexão, ex.: "Vendas"). Só o
 * Instagram diverge; todo o resto (WAHA, Cloud, BSP) fala como "WhatsApp"
 * porque é o que o operador reconhece.
 */
export function nomeDoCanal(provider: string | null | undefined): "WhatsApp" | "Instagram" {
  return provider === CHANNEL_PROVIDER_INSTAGRAM ? "Instagram" : "WhatsApp";
}

/**
 * Os canais de mensagem de WhatsApp 1:1: os de `PROVIDERS_DE_MENSAGEM` menos o
 * Instagram. É a lista por onde um acompanhamento pode SAIR quando o gatilho
 * fixa o número (migration 0377, `fn_appointment_recover`), e o espelho do
 * `s.provider in (...)` daquela função.
 */
export const PROVIDERS_WHATSAPP_DE_MENSAGEM = PROVIDERS_DE_MENSAGEM.filter(
  (p) => p !== CHANNEL_PROVIDER_INSTAGRAM,
) as readonly ProviderDeMensagem[];

export function capabilitiesOf(provider: ChannelProvider): ChannelCapabilities {
  const caps = CHANNEL_CAPABILITIES[provider as ProviderDeMensagem];
  // Fail-closed: provider fora da matriz não herda o default do WAHA. O tipo
  // barra em compilação; isto barra o que vem do banco em runtime.
  if (!caps) throw new Error(`unknown_channel_provider: ${provider}`);
  return caps;
}

/**
 * O silêncio do bot nesta conversa é ROTEAMENTO, e não uma pessoa que assumiu?
 * `true` em canal onde a IA nunca responde (`iaResponde: false`): lá a conversa
 * nasce com `bot_silenced_until = 'infinity'` para cair na Fila da equipe
 * (Instagram, etapa 2). Os bloqueios do FOLLOW-UP perguntam isto antes de ler o
 * silêncio como atendimento humano; o resto (atribuição, `force_human`,
 * opt-out) segue valendo. Desconhecido ou `null` responde `false`: na dúvida, o
 * silêncio vale como sempre valeu.
 */
export function silencioDoBotEhRoteamento(provider: string | null | undefined): boolean {
  const caps = CHANNEL_CAPABILITIES[(provider ?? "") as ProviderDeMensagem];
  return caps ? !caps.iaResponde : false;
}

/** Os providers onde `silencioDoBotEhRoteamento` vale — para filtrar em SQL. */
export const PROVIDERS_COM_SILENCIO_DE_ROTEAMENTO: readonly string[] =
  PROVIDERS_DE_MENSAGEM.filter(silencioDoBotEhRoteamento);
