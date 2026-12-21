/**
 * A conexão caiu — e alguém precisa SABER.
 *
 * ─── O defeito, medido ──────────────────────────────────────────────────────
 *
 * A sessão do canal saiu de `WORKING` às 13:19. O estado foi gravado na coluna,
 * o operador não recebeu nada, e a descoberta aconteceu horas depois, quando ele
 * foi olhar por conta própria — depois de estranhar que ninguém escrevia. Não
 * havia bug em lugar nenhum: o webhook chegou, a coluna atualizou. O que faltava
 * era a única parte que importa para quem atende — o aviso.
 *
 * ─── Por que este arquivo existe, se o mecanismo já estava desenhado ────────
 *
 * Estava: `channel_session_health.escalated_status` nasceu com o comentário
 * "Status já escalado (agent_inbox_items kind='qr_rescan') no EPISÓDIO corrente
 * — dedup do 'exatamente 1×'. Volta a null quando a sessão volta a WORKING", e
 * `SESSION_ESCALATION_STATUSES` foi declarada em `edge/crm/session-watchdog.ts`.
 * A coluna, a constante e o kind existiam; o código que escala nunca foi
 * escrito. `git grep` achava os três e nenhum consumidor — promessa de esqueleto,
 * sem músculo. Este arquivo é o músculo, e usa a peça desenhada em vez de
 * inventar uma paralela.
 *
 * ─── Dois gatilhos, porque falham de formas diferentes ─────────────────────
 *
 * O webhook de status avisa em segundos — e emudece justamente quando o
 * transporte morre, que é o pior caso. O vigia PERGUNTA, e por isso enxerga o
 * silêncio. Um sem o outro deixa um buraco: só webhook não vê o transporte
 * morto; só vigia demora até a próxima rodada. Os dois chamam esta mesma
 * função, então a regra de quando avisar existe uma vez só.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { tagDeIdioma } from "@/lib/i18n/datas";
import { IDIOMA_PADRAO } from "@/lib/i18n/idiomas";
import { FUSO_PADRAO } from "@/lib/tempo/fusos";

import { CHANNEL_PROVIDER_WAHA, nomeDoCanal, PROVIDERS_DE_MENSAGEM } from "./capabilities";
import {
  INTERVALO_DEPOIS_DE_ESGOTAR_MS,
  limitesDoStartingPreso,
  startingPresoHa,
  type LimitesDoStartingPreso,
} from "./starting-preso";
import { ehAvisoDeAtraso } from "./vigia-de-atraso";
// Ciclo de import inofensivo: os dois lados só usam o que importam dentro de
// função, nunca no carregamento do módulo.
import { ehAvisoDoVigiaDeSurdez } from "./vigia-de-surdez";

/** Único estado em que mensagem entra e sai. Contrato do CRM (uppercase). */
export const STATUS_SAUDAVEL = "WORKING";

/**
 * Estados que merecem aviso.
 *
 * `SCAN_QR_CODE` e `FAILED` vêm de `SESSION_ESCALATION_STATUSES`, declarada
 * quando o mecanismo foi desenhado. `STOPPED` foi ACRESCENTADO aqui: para quem
 * atende, uma sessão parada é indistinguível de uma quebrada — em ambos os casos
 * ninguém recebe mensagem, que é a única coisa que o operador sente. Parar de
 * propósito e não ser avisado é um incômodo pequeno; não ser avisado de uma
 * parada que ninguém pediu é o defeito que motivou este arquivo.
 *
 * `STARTING` NÃO entra NESTA LISTA: é o estado normal de todo boot, e avisar
 * nele faria o sistema gritar a cada reinício — o caminho mais curto para o
 * operador aprender a ignorar o aviso. Ele tem um caminho próprio, por IDADE:
 * `STARTING` acima do prazo de `starting-preso.ts` (o mesmo que o vigia usa
 * para reiniciar) avisa em `avisoDaConexao`. Trinta segundos de boot continuam
 * em silêncio; três dias, não. (Porte do DeskcommCRM #4875.)
 */
export const STATUS_QUE_AVISAM = ["SCAN_QR_CODE", "FAILED", "STOPPED"] as const;

/** Marca os avisos desta origem, para resolver o do canal CERTO depois. */
export const REF_KIND_SESSAO = "channel_session";

/**
 * O transporte respondeu, e a resposta foi "sua credencial não vale".
 *
 * Vive aqui, e não no adapter, porque quem lê este código é a regra de aviso
 * logo abaixo: é um contrato entre os dois, e um literal repetido nas duas
 * pontas divergiria no primeiro renomeio — com o gate verde, porque nenhum
 * `includes` reclama de string que ninguém mais escreve.
 */
export const DETALHE_CREDENCIAL_RECUSADA = "credencial_recusada_pelo_transporte";

/**
 * A renovação automática de um token de canal (ex.: Instagram, 60 dias) falhou.
 * Vive aqui, e não só no chamador, pelo mesmo motivo de `DETALHE_CREDENCIAL_RECUSADA`:
 * é o contrato entre quem observa (o cron de renovação) e a regra de aviso logo
 * abaixo — `lib/channels/instagram/renovacao.ts` é o único chamador hoje, mas o
 * detalhe é genérico o bastante para qualquer canal com token que expira.
 */
export const DETALHE_TOKEN_DE_RENOVACAO_VENCIDO = "token_de_renovacao_vencido";

/**
 * O episódio que a renovação abre ("precisa ser reconectado"). A varredura NÃO
 * o fecha nem empilha outro por cima: a sonda de saúde responder bem prova que
 * a chave vale HOJE, não que ela vai ser renovada antes de vencer — e com a
 * chave recusada o aviso de reconectar já diz o que fazer. Só quem troca a
 * chave (renovação que deu certo, reconexão) fecha.
 */
export const EPISODIO_TOKEN_DE_RENOVACAO = "TOKEN_DE_RENOVACAO_VENCIDO";

/**
 * Coexistência: o número foi desconectado pelo WhatsApp Business do celular
 * (`PARTNER_REMOVED` / `ACCOUNT_OFFBOARDED`). O detalhe é `${DETALHE}:<motivo da
 * Meta>`; `STATUS_REASON_...` é a marca em `channel_sessions.status_reason` que a
 * varredura respeita (não promove `FAILED` → `WORKING` enquanto ela existir).
 */
export const DETALHE_DESCONECTADO_NO_APP = "desconectado_no_aplicativo";
export const EPISODIO_DESCONECTADO_NO_APP = "DESCONECTADO_NO_APP";
export const STATUS_REASON_DESCONECTADO_NO_APP = "coexistencia_desconectada";

/**
 * Marca do episódio aberto por um EMPURRÃO do provedor.
 *
 * A varredura não fecha episódio com esta marca: ela mede credencial e conta,
 * não o estado do número, e um número suspenso continua aparecendo na lista de
 * contas. Sem a marca, o crítico de suspensão sumia da Central em ≤5 minutos.
 */
export const PREFIXO_EMPURRAO = "PUSH:";

/**
 * As tentativas rápidas acabaram e o vigia segue religando a cada 30 min.
 * Serve ao `STARTING` preso e aos estados por onde a sessão passa entre uma
 * tentativa e outra (`STOPPED` do restart, `FAILED` do boot que o WAHA
 * abandona): é o MESMO episódio, e o operador precisa ler que ainda se tenta.
 */
function avisoDeTentativasEsgotadas(apelido: string, limites: LimitesDoStartingPreso): AvisoDeConexao {
  const minutos = Math.round(INTERVALO_DEPOIS_DE_ESGOTAR_MS / 60_000);
  return {
    kind: "channel_number_alert",
    severity: "critical",
    title: `WhatsApp "${apelido}" não voltou depois das tentativas automáticas de religar`,
    body: `As ${limites.limite} tentativas rápidas de religar não trouxeram a conexão de volta, e nenhuma mensagem entra nem sai por este número. O sistema segue tentando sozinho a cada ${minutos} minutos. Um administrador pode abrir Configurações › Conexões e usar Reconectar para tentar na hora; no modo padrão ele não pede o QR de novo.`,
    episodio: "STARTING_PRESO_ESGOTADO",
  };
}

export interface AvisoDeConexao {
  kind: "qr_rescan" | "channel_number_alert";
  severity: "warn" | "critical";
  title: string;
  body: string | null;
  /** O que grava em `escalated_status` — o episódio já escalado. */
  episodio: string;
}

export interface SaudeObservada {
  reachable: boolean;
  status: string | null;
  detail: string | null;
  /**
   * Há quantos SEGUNDOS a sessão está no status observado (`last_status_change_at`
   * do espelho). Só o `STARTING` usa: os outros status avisam pelo estado, e
   * `undefined` (quem não leu o carimbo) mantém o comportamento de sempre —
   * nenhum aviso por idade, para não acusar um boot normal.
   */
  segundosNoStatus?: number | null;
  /**
   * O vigia do worker já gastou as tentativas de restart deste episódio
   * (`metadata.vigia_starting.esgotado`). É o que transforma "presa" em "presa e
   * sem tentativas" — o segundo nível do aviso.
   */
  restartsEsgotados?: boolean;
}

/**
 * O que foi observado merece aviso? `null` quando está tudo bem.
 *
 * `apelido` é como o operador chama esta conexão na tela. Entra no título porque
 * com dois números ligados "WhatsApp desconectado" não diz QUAL — e a primeira
 * pergunta de quem lê o aviso é exatamente essa.
 *
 * `provider` decide o NOME do canal no título (`nomeDoCanal`) — sem ele (ou com
 * um provider que não seja Instagram) o texto continua igual ao de sempre
 * ("WhatsApp"), porque este mecanismo nasceu para o WAHA e é o comportamento
 * que o resto da matriz (Cloud, BSP) ainda reconhece.
 */
export function avisoDaConexao(
  saude: SaudeObservada,
  apelido: string,
  provider?: string | null,
): AvisoDeConexao | null {
  const canal = nomeDoCanal(provider);
  if (!saude.reachable) {
    // "Não deu para perguntar" tem DOIS motivos que pedem ações opostas, e
    // tratá-los igual foi o defeito medido: numa VPS real a chave do WAHA foi
    // trocada por uma segunda cópia do repo, TUDO parou, e por três dias a
    // Central mostrou apenas um `warn` dizendo "não foi possível verificar" —
    // a frase que se usa para descrever um soluço de rede. O dono só descobriu
    // ao tentar conectar um número e ver o 401 na cara.
    //
    // Quando o transporte RESPONDE recusando a credencial, não há incerteza
    // sobre a causa nem sobre o que fazer — e escanear o QR, que é o reflexo de
    // quem lê "conexão caída", não resolve nada.
    if (saude.detail === DETALHE_CREDENCIAL_RECUSADA) {
      return {
        kind: "channel_number_alert",
        severity: "critical",
        title: `Conexão "${apelido}": o servidor de ${canal} recusou a chave de acesso`,
        body:
          "Escanear o QR não resolve: a chave que o CRM usa para falar com o servidor de WhatsApp não confere com a que o servidor espera. Enquanto isso durar, nenhuma mensagem entra nem sai por NENHUMA conexão. Quem cuida do servidor precisa conferir a WAHA_API_KEY do .env e recriar o contêiner do WhatsApp.",
        episodio: "CREDENCIAL_RECUSADA",
      };
    }

    // A renovação automática do token falhou — ação é RECONECTAR pela tela, não
    // escanear QR (este canal não usa QR). `apelido` aqui já vem com o nome do
    // canal embutido (ex.: "Instagram @conta"), porque o título não tem aspas
    // nem a palavra genérica "Conexão": é a frase pronta que o operador lê.
    if (saude.detail === DETALHE_TOKEN_DE_RENOVACAO_VENCIDO) {
      return {
        kind: "channel_number_alert",
        severity: "critical",
        title: `${apelido} precisa ser reconectado`,
        body: "A renovação automática da chave falhou. Um administrador pode reconectar em Configurações › Conexões.",
        episodio: EPISODIO_TOKEN_DE_RENOVACAO,
      };
    }

    if (saude.detail?.startsWith(`${DETALHE_DESCONECTADO_NO_APP}:`)) {
      const motivo = saude.detail.slice(DETALHE_DESCONECTADO_NO_APP.length + 1);
      return {
        kind: "channel_number_alert",
        severity: "critical",
        title: `${canal} "${apelido}" foi desconectado pelo celular`,
        body: `Alguém removeu a conexão no WhatsApp Business do aparelho (motivo da Meta: ${motivo || "não informado"}). Nenhuma mensagem entra nem sai até um administrador reconectar em Configurações › Conexões › API Oficial (Meta).`,
        episodio: EPISODIO_DESCONECTADO_NO_APP,
      };
    }

    // Não deu para perguntar mesmo. NÃO é o mesmo que estar caído, e o aviso
    // não pode afirmar o que não sabe: a ação aqui é olhar o serviço, não
    // escanear um QR. `warn` e não `critical` porque uma oscilação de rede cabe
    // neste ramo, e gritar por ela ensinaria o operador a ignorar a cor.
    return {
      kind: "channel_number_alert",
      severity: "warn",
      title: `Não foi possível verificar a conexão "${apelido}"`,
      body: saude.detail,
      episodio: "UNREACHABLE",
    };
  }

  const status = (saude.status ?? "").toUpperCase();
  if (!status || status === STATUS_SAUDAVEL) return null;
  // ─── `STARTING` PRESO (#4870) ─────────────────────────────────────────────
  //
  // `STARTING` sai em silêncio enquanto é boot. O defeito é quando ele NÃO
  // acaba: a sessão fica dias sem receber mensagem e o único sinal é a pausa da
  // campanha, que só existe para quem tem campanha ativa. A régua é a IDADE —
  // a mesma do vigia que reinicia (`starting-preso.ts`), para os dois nunca
  // discordarem sobre o que é "preso".
  //
  // Sem idade lida (`undefined`), nada muda: é o boot normal e é o que o
  // webhook vê quando acabou de receber o evento.
  if (status === "STARTING") {
    const limites = limitesDoStartingPreso();
    const segundos = saude.segundosNoStatus;
    const msNoStatus = typeof segundos === "number" && Number.isFinite(segundos) ? segundos * 1000 : null;
    if (!startingPresoHa(msNoStatus, limites.prazoMs)) return null;
    const minutos = Math.max(1, Math.round(limites.prazoMs / 60_000));
    if (saude.restartsEsgotados) return avisoDeTentativasEsgotadas(apelido, limites);
    return {
      kind: "channel_number_alert",
      severity: "warn",
      title: `WhatsApp "${apelido}" está preso em "Conectando…"`,
      body: `A conexão está nesse estado há mais de ${minutos} minutos, e nesse estado nenhuma mensagem entra nem sai. O sistema vai tentar religá-la sozinho; se as tentativas acabarem sem volta, este aviso sobe para crítico.`,
      episodio: "STARTING_PRESO",
    };
  }

  if (!(STATUS_QUE_AVISAM as readonly string[]).includes(status)) return null;

  // Entre uma tentativa lenta e outra a sessão passa por `STOPPED` e `FAILED`;
  // sem isto o item virava "fora do ar (FAILED)" e escondia que o sistema segue
  // tentando.
  if (saude.restartsEsgotados && (status === "FAILED" || status === "STOPPED")) {
    return avisoDeTentativasEsgotadas(apelido, limitesDoStartingPreso());
  }

  if (status === "SCAN_QR_CODE") {
    // O Instagram não usa QR (a conexão é OAuth) — se algum dia reportar este
    // status, "escaneie o QR" seria uma instrução que não existe na tela dele.
    if (canal === "Instagram") {
      return {
        kind: "channel_number_alert",
        severity: "critical",
        title: `Instagram "${apelido}" desconectado`,
        body: "Um administrador pode reconectar em Configurações › Conexões. Enquanto isso não acontecer, nenhuma mensagem entra nem sai por esta conexão.",
        episodio: status,
      };
    }
    return {
      kind: "qr_rescan",
      severity: "critical",
      title: `WhatsApp "${apelido}" desconectado — precisa escanear o QR de novo`,
      body: "Enquanto isso não acontecer, nenhuma mensagem entra nem sai por esta conexão.",
      episodio: status,
    };
  }

  return {
    kind: "channel_number_alert",
    severity: "critical",
    title: `${canal} "${apelido}" fora do ar (${status})`,
    body: "Nenhuma mensagem entra nem sai por esta conexão até ela voltar.",
    episodio: status,
  };
}

/** O que a faixa do topo mostra: conexão caída, com nome. */
export interface ConexaoCaida {
  id: string;
  apelido: string;
  status: string;
}

/**
 * A conexão por QR que NUNCA pareou: alguém começou a conectar e não escaneou.
 *
 * O número só é gravado quando o transporte fala do aparelho em `WORKING`
 * (`numero-observado.ts`), então conexão por QR sem número é conexão que nunca
 * esteve no ar. Anunciá-la na faixa fazia a clínica inteira ler "WhatsApp sem
 * nome está desconectado — nenhuma mensagem entra nem sai" com o número de
 * verdade funcionando (auditoria 17/11, item 58). Ela continua em Conexões,
 * aguardando o QR. Os outros transportes nascem com o número (ou não têm um,
 * como o Instagram) e ficam fora desta regra.
 */
export function nuncaPareou(s: { provider?: string | null; phone_number?: string | null }): boolean {
  return (s.provider ?? CHANNEL_PROVIDER_WAHA) === CHANNEL_PROVIDER_WAHA && !s.phone_number;
}

/**
 * A regra da faixa, uma só para o servidor (primeira pintura, no layout) e para
 * a tela (a cada 30 s, pela mesma lista da bolinha do menu): estado que avisa e
 * conexão que já pareou alguma vez.
 */
export function conexoesCaidasDe(
  sessoes: ReadonlyArray<{
    id: string;
    display_name?: string | null;
    phone_number?: string | null;
    status?: string | null;
    nunca_pareou?: boolean;
  }>,
): ConexaoCaida[] {
  return sessoes
    .filter((s) => (STATUS_QUE_AVISAM as readonly string[]).includes(s.status ?? "") && !s.nunca_pareou)
    .map((s) => ({
      id: s.id,
      apelido: s.display_name ?? s.phone_number ?? "sem nome",
      status: s.status ?? "",
    }));
}

/**
 * As conexões desta organização que estão fora do ar AGORA.
 *
 * Mora aqui, e não na tela, por duas razões que o repo já pagou caro: telas que
 * montam a consulta de `channel_sessions` à mão foram o que deixou três
 * seletores oferecendo canal arquivado (vigiado por `canais-selecionaveis`); e o
 * filtro de estados precisa ser LITERALMENTE o mesmo que decide o aviso — uma
 * segunda lista divergiria com o tempo, e a faixa deixaria de aparecer para um
 * estado que a Central considera grave.
 *
 * Arquivada fica de fora: foi desligada de propósito, e anunciar que uma conexão
 * aposentada está parada é o ruído que ensina a ignorar a faixa.
 */
export async function listarConexoesCaidas(
  admin: SupabaseClient,
  organizationId: string,
): Promise<ConexaoCaida[]> {
  const { data } = await admin
    .from("channel_sessions")
    .select("id, display_name, phone_number, status, provider")
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    // A faixa diz "nenhuma mensagem entra nem sai por esta conexão" e leva a
    // Conexões. A linha de chamada de voz (spec 18) não é vigiada pelo cron de
    // saúde (nenhum adapter a consulta), então o `status` dela envelhece parado:
    // anunciá-la aqui seria a faixa permanente que ensina a ignorar a faixa.
    .in("provider", [...PROVIDERS_DE_MENSAGEM])
    .in("status", [...STATUS_QUE_AVISAM]);

  return conexoesCaidasDe(
    (data ?? []).map((s) => ({
      id: s.id as string,
      display_name: s.display_name as string | null,
      phone_number: s.phone_number as string | null,
      status: s.status as string | null,
      nunca_pareou: nuncaPareou(s as { provider?: string | null; phone_number?: string | null }),
    })),
  );
}

interface SessaoParaVigiar {
  id: string;
  organization_id: string;
  status: string | null;
  /** Decide o NOME do canal no título do aviso (`nomeDoCanal`). Omitido = WhatsApp. */
  provider?: string | null;
  /**
   * `null` EXPLÍCITO só quando a conexão está no PRIMEIRO pareamento por QR
   * (`numeroNoPareamentoInicial`): cala o aviso. `undefined` (quem não leu a
   * coluna, ou conexão que já esteve no ar) não muda nada.
   */
  phone_number?: string | null;
}

/**
 * O número a passar para `sincronizarSaudeDaConexao` quando a conexão por QR
 * está no PRIMEIRO pareamento (porte do upstream #5720).
 *
 * Abre o QR e não lê: a sessão nasce `SCAN_QR_CODE` e o WAHA a derruba em
 * `FAILED` quando o código expira. Sem esta guarda, o webhook e o vigia abriam o
 * crítico "precisa escanear o QR de novo" (e depois o "fora do ar (FAILED)")
 * para quem está com o celular na mão olhando PARA o QR, sem número nenhum no
 * ar para perder.
 *
 * Só vale para o transporte por QR, alcançável, em `SCAN_QR_CODE`/`FAILED`, e
 * sem sinal DURÁVEL de que a sessão já esteve em `WORKING`. São dois:
 *
 *   - `phone_number` gravado — o número só é espelhado em `WORKING`
 *     (`numeroObservadoDaSessao`), pela tela de Conexões e pelo assistente;
 *   - alguma mensagem com `external_id` por esta conexão — o id é do WhatsApp:
 *     a recebida e a do celular já chegam com ele, e a enviada pelo CRM só o
 *     ganha quando o transporte a aceitou. Conversa NÃO serve: o
 *     `fn_service_begin` abre conversa no canal mais antigo mesmo sem nenhum
 *     no ar, e o envio que falha deixa a mensagem com `external_id` nulo.
 *
 * O segundo existe porque o número pode faltar num canal que já atendeu: a
 * trava de número único (23505) recusa o espelho, ou ninguém abriu a tela que
 * espelha depois do pareamento. Neste fork o aquecimento NÃO serve de sinal —
 * nada grava `warmup_started_at`. A consulta só roda no caso raro (sem número,
 * QR aberto ou expirado); erro nela avisa como sempre.
 *
 * Devolve `null` (cala o aviso) ou `undefined` (o aviso segue como sempre —
 * inclusive `STARTING` preso, que nunca passa aqui).
 */
export async function numeroNoPareamentoInicial(
  admin: SupabaseClient,
  s: { id: string; organization_id: string; provider?: string | null; phone_number: string | null },
  saude: Pick<SaudeObservada, "reachable" | "status">,
): Promise<null | undefined> {
  if (
    !nuncaPareou(s) ||
    !saude.reachable ||
    (saude.status !== "SCAN_QR_CODE" && saude.status !== "FAILED")
  ) {
    return undefined;
  }
  // `idx_messages_channel_session_id` (0247) responde mesmo quando não há
  // nenhuma: é o caso comum aqui, a conexão abandonada no QR.
  const { data, error } = await admin
    .from("messages")
    .select("id")
    .eq("organization_id", s.organization_id)
    .eq("channel_session_id", s.id)
    .not("external_id", "is", null)
    .limit(1);
  return error || (data ?? []).length > 0 ? undefined : null;
}

/**
 * QUANTO TEMPO em `WORKING`, sem interrupção, encerra um episódio de queda.
 *
 * ─── O defeito que isto fecha (porte do DeskcommCRM #6098) ─────────────────
 *
 * Numa instalação real a conexão oscilou por 52 minutos e a Central recebeu 18
 * avisos do mesmo número: o episódio ERA o status, então cada transição
 * (`FAILED → WORKING → SCAN_QR_CODE → FAILED`) inseria um item novo, e o
 * `qr_rescan` do mesmo tropeço contava como um segundo problema.
 *
 * O episódio passa a ser UM: começa na saída de `WORKING` e só termina quando a
 * conexão completa esta janela em `WORKING`. Dentro dele, cada nova queda
 * ATUALIZA o item aberto (estado atual e "N quedas desde HH:MM").
 *
 * Quem fecha pela janela é a VARREDURA de 5 em 5 minutos, pelo
 * `last_status_change_at` (que só anda quando o status muda de fato): depois do
 * `WORKING` a sessão emudece, e não há evento dizendo "já faz dez minutos". Na
 * prática o item fecha entre 10 e 15 minutos depois da volta.
 */
export const MINUTOS_DE_PE_QUE_FECHAM_O_EPISODIO = 10;

const SEGUNDOS_DE_PE_QUE_FECHAM_O_EPISODIO = MINUTOS_DE_PE_QUE_FECHAM_O_EPISODIO * 60;

/**
 * Quem pode abrir um episódio — o vocabulário do CHECK de
 * `channel_session_health.episode_origin` (migration 0464), vigiado por
 * `tests/invariants/vocabulario-banco-x-typescript.test.ts`.
 */
export const ORIGENS_DO_EPISODIO = ["varredura", "empurrao", "renovacao"] as const;
type OrigemDoEpisodio = (typeof ORIGENS_DO_EPISODIO)[number];

/**
 * A origem gravada, quando é uma das que o código conhece. O CHECK da coluna
 * já fecha o vocabulário; isto é para a linha que entrou por fora (restore,
 * escrita à mão) não atravessar o tipo.
 */
function origemConhecida(valor: string | null): OrigemDoEpisodio | null {
  return (ORIGENS_DO_EPISODIO as readonly string[]).includes(valor ?? "") ? (valor as OrigemDoEpisodio) : null;
}

/**
 * Os itens ABERTOS desta sessão que pertencem ao episódio de queda.
 *
 * Os vigias de surdez e de atraso (só no fork) gravam com a MESMA chave
 * (`ref_kind`/`ref_id`) e são reconhecidos pelo título. Eles têm fechamento
 * próprio (o "voltou" da surdez, o "normal" do atraso, com a trava de 3 h que
 * conta os resolvidos): fechá-los pela janela do episódio, ou reescrevê-los com
 * o texto da queda, apagaria um aviso que ainda vale.
 */
async function itensDoEpisodio(admin: SupabaseClient, sessao: SessaoParaVigiar): Promise<string[]> {
  const { data } = await admin
    .from("agent_inbox_items")
    .select("id, title")
    .eq("organization_id", sessao.organization_id)
    .eq("ref_kind", REF_KIND_SESSAO)
    .eq("ref_id", sessao.id)
    .eq("status", "open");
  return ((data ?? []) as { id: string; title: string | null }[])
    .filter((i) => !ehAvisoDoVigiaDeSurdez(i.title) && !ehAvisoDeAtraso(i.title))
    .map((i) => i.id);
}

/** O corpo do item ABERTO: o estado de agora e quantas quedas desde o começo. */
function corpoComAsQuedas(aviso: AvisoDeConexao, quedas: number, inicio: string): string {
  // Início ilegível não vira "Invalid Date" na cara do operador.
  if (!Number.isFinite(Date.parse(inicio))) return aviso.body ?? "";
  // O texto do aviso de queda é em português; a hora sai pelo idioma padrão.
  const hora = new Intl.DateTimeFormat(tagDeIdioma(IDIOMA_PADRAO), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23", // sem "24:00" na meia-noite
    timeZone: FUSO_PADRAO,
  }).format(new Date(inicio));
  const desde = `${quedas === 1 ? "1 queda" : `${quedas} quedas`} desde ${hora}.`;
  return aviso.body ? `${aviso.body} ${desde}` : desde;
}

/** O que a linha de saúde guarda de UM episódio. */
interface EpisodioDaConexao {
  /** O último aviso que está no item aberto; `null` = a conexão não está caída agora. */
  assinatura: string | null;
  /** Quando a conexão saiu de `WORKING`; `null` = nenhum episódio aberto. */
  inicio: string | null;
  /** Quedas contadas neste episódio. */
  quedas: number;
  /** Quem abriu o episódio — é o que decide quem pode fechá-lo. */
  origem: OrigemDoEpisodio | null;
}

/**
 * Escala uma vez por episódio e RESOLVE quando a conexão completa a janela.
 *
 * O "uma vez" mora em `escalated_status`: sem ele, um vigia de 5 em 5 minutos
 * abriria doze avisos por hora do mesmo problema, e a Central viraria uma lista
 * do mesmo aviso — que é a forma mais rápida de tornar a Central inútil. As
 * colunas `episode_*` guardam o começo, a contagem e quem abriu.
 *
 * Resolver na volta é a outra metade, e a menos óbvia: aviso que não fecha
 * sozinho ensina que a Central mostra coisa velha, e aí o operador para de
 * confiar no que está aberto. Só fecha os avisos DESTA sessão (`ref_id`) —
 * fechar por organização apagaria o alerta de um outro canal que segue caído.
 */
export async function sincronizarSaudeDaConexao(
  admin: SupabaseClient,
  sessao: SessaoParaVigiar,
  saude: SaudeObservada,
  apelido: string,
  /**
   * QUEM observou — e é o que decide se esta observação pode FECHAR o aviso.
   *
   * ─── O defeito que isto existe para impedir ───────────────────────────────
   *
   * As duas fontes medem coisas DIFERENTES:
   *
   *   - o empurrão do provedor fala do NÚMERO ("suspenso", "desconectado");
   *   - a varredura fala da CREDENCIAL e da conta ("a chave responde, a conta
   *     está na lista").
   *
   * Um número suspenso continua aparecendo na lista de contas. Então a
   * varredura via `WORKING`, `avisoDaConexao` devolvia `null`, e o ramo de
   * baixo marcava como resolvido o crítico que o empurrão tinha aberto minutos
   * antes — com o número ainda suspenso. O aviso sumia da Central em ≤5 min e
   * o provedor não reenvia o evento, então ninguém ficava sabendo.
   *
   * Trocar "aviso que nunca fecha" por "aviso que fecha sozinho sem o problema
   * ter acabado" é o pior dos dois, porque o segundo parece que funciona.
   *
   * Regra: só fecha quem sabe do que está falando. O empurrão fecha qualquer
   * episódio (ele é a autoridade sobre o número); a varredura fecha só o que
   * ela mesma poderia ter aberto.
   *
   * `renovacao` é quem TROCA a chave de um canal com token que expira (o cron
   * de renovação e a reconexão). É a autoridade sobre o episódio
   * `EPISODIO_TOKEN_DE_RENOVACAO`, que a varredura não fecha.
   */
  origem: OrigemDoEpisodio = "varredura",
): Promise<"avisado" | "ja_avisado" | "resolvido" | "sem_mudanca" | "episodio_aberto"> {
  // Sem número no primeiro pareamento por QR não há conexão fora do ar
  // (`numeroNoPareamentoInicial`). Cair no ramo `!aviso` abaixo também fecha o
  // aviso que a própria sessão tenha aberto antes — e ali segue valendo que só
  // o empurrão fecha o episódio aberto pelo provedor.
  const semNumero = sessao.phone_number === null;
  const aviso = semNumero ? null : avisoDaConexao(saude, apelido, sessao.provider);

  const { data: linha } = await admin
    .from("channel_session_health")
    .select("escalated_status, episode_started_at, episode_drops, episode_origin")
    .eq("organization_id", sessao.organization_id)
    .eq("channel_session_id", sessao.id)
    .maybeSingle();
  const jaEscalado = (linha?.escalated_status as string | null) ?? null;
  const quedasGravadas = Number(linha?.episode_drops ?? 0) || 0;
  const origemGravada = origemConhecida((linha?.episode_origin as string | null) ?? null);
  const inicioGravado = (linha?.episode_started_at as string | null) ?? null;

  // O aviso de reconectar pertence a quem troca a chave: a varredura não o
  // fecha (a chave ainda vale hoje não prova que vai ser renovada) nem abre um
  // segundo aviso por cima (com a chave recusada, "reconecte" já é a ação).
  if (origem === "varredura" && jaEscalado === EPISODIO_TOKEN_DE_RENOVACAO) {
    return aviso ? "ja_avisado" : "sem_mudanca";
  }

  // Aberto é ter o começo do episódio. A linha de antes da migration 0464
  // (`escalated_status` sem as colunas novas) é adotada com o início de agora:
  // a migration preenche as existentes, e adotar aqui evita que um aviso aberto
  // por um caminho antigo fique sem episódio e nunca feche.
  const episodioAberto = inicioGravado !== null || jaEscalado !== null;
  const inicio = inicioGravado ?? (episodioAberto ? new Date().toISOString() : null);
  const abriuPeloProvedor =
    origemGravada === "empurrao" || (jaEscalado?.startsWith(PREFIXO_EMPURRAO) ?? false);

  if (!aviso) {
    if (!episodioAberto) return "sem_mudanca";
    // O episódio veio do provedor e quem está observando é outra fonte: ela não
    // tem como saber se o número deixou de estar suspenso. Não fecha.
    if (origem !== "empurrao" && abriuPeloProvedor) return "sem_mudanca";

    // Sessão sem número (o QR que ninguém leu) fecha no primeiro `!aviso`: não
    // há mensagem a perder, e é o que impede o crítico de ficar eterno. A
    // renovação também fecha na hora: ela observa sem status (`status: null`),
    // e trocar a chave com sucesso é a palavra dela sobre o episódio.
    if (!semNumero && origem !== "renovacao") {
      // `STARTING` no meio do episódio é boot, não volta: não fecha nada.
      const dePe = saude.reachable && (saude.status ?? "").toUpperCase() === STATUS_SAUDAVEL;
      if (!dePe) return "sem_mudanca";

      const idade = saude.segundosNoStatus;
      const completou =
        typeof idade === "number" && Number.isFinite(idade) && idade >= SEGUNDOS_DE_PE_QUE_FECHAM_O_EPISODIO;
      // O empurrão (autoridade sobre o número) fecha na hora; só a VARREDURA
      // espera a janela.
      if (origem === "varredura" && !completou) {
        // Voltou, mas o episódio segue aberto. A marca de "não está caída
        // agora" é o que faz a próxima queda contar NESTE item.
        if (jaEscalado === null) return "episodio_aberto";
        await gravarEpisodio(admin, sessao, {
          assinatura: null,
          inicio,
          quedas: quedasGravadas,
          origem: origemGravada ?? "varredura",
        });
        return "episodio_aberto";
      }
    }

    const doEpisodio = await itensDoEpisodio(admin, sessao);
    if (doEpisodio.length > 0) {
      await admin
        .from("agent_inbox_items")
        .update({ status: "resolved" })
        .eq("organization_id", sessao.organization_id)
        .eq("ref_kind", REF_KIND_SESSAO)
        .eq("ref_id", sessao.id)
        .eq("status", "open")
        .in("id", doEpisodio);
    }
    await gravarEpisodio(admin, sessao, { assinatura: null, inicio: null, quedas: 0, origem: null });
    return "resolvido";
  }

  // O episódio carrega QUEM o observou. Sem isso, a varredura não teria como
  // saber que aquele crítico veio do provedor — e voltaria a fechá-lo.
  const assinatura =
    origem === "empurrao" ? `${PREFIXO_EMPURRAO}${aviso.episodio}` : aviso.episodio;
  const origemDoEpisodio: OrigemDoEpisodio =
    origem === "empurrao" ? "empurrao" : (origemGravada ?? origem);

  if (!episodioAberto) {
    await admin.from("agent_inbox_items").insert({
      organization_id: sessao.organization_id,
      kind: aviso.kind,
      severity: aviso.severity,
      title: aviso.title,
      body: aviso.body,
      ref_kind: REF_KIND_SESSAO,
      ref_id: sessao.id,
    });
    await gravarEpisodio(admin, sessao, {
      assinatura,
      inicio: new Date().toISOString(),
      quedas: 1,
      origem: origemDoEpisodio,
    });
    return "avisado";
  }

  // O MESMO aviso já está na Central e o episódio não voltou no meio: repetir é
  // ruído, e um UPDATE por rodada de um canal caído não muda nada na tela.
  if (jaEscalado === assinatura) return "ja_avisado";
  // A sonda já avisou que a chave foi recusada (FAILED): a renovação que falha
  // em seguida é o MESMO problema, e mexer no item só trocaria o texto.
  if (origem === "renovacao" && jaEscalado === "FAILED") return "ja_avisado";

  // Queda nova é a que chega com o item em "de pé". Mudar de `FAILED` para
  // `SCAN_QR_CODE` é o MESMO episódio: atualiza o estado, sem contar outra queda.
  const quedas = jaEscalado === null ? quedasGravadas + 1 : quedasGravadas;
  const body = quedas >= 1 && inicio !== null ? corpoComAsQuedas(aviso, quedas, inicio) : aviso.body;

  // O episódio diz "já avisei", mas o ITEM pode ter sido resolvido à mão na
  // Central entre uma queda e outra. Sem saber quantas linhas mudaram, a queda
  // seguinte ficaria muda para sempre.
  const doEpisodio = await itensDoEpisodio(admin, sessao);
  const { data: atualizados } =
    doEpisodio.length > 0
      ? await admin
          .from("agent_inbox_items")
          // `kind` junto: FAILED que virou `SCAN_QR_CODE` muda a AÇÃO que o
          // operador precisa tomar, e a Central rotula pelo kind.
          .update({ kind: aviso.kind, severity: aviso.severity, title: aviso.title, body })
          .eq("organization_id", sessao.organization_id)
          .eq("ref_kind", REF_KIND_SESSAO)
          .eq("ref_id", sessao.id)
          .eq("status", "open")
          .in("id", doEpisodio)
          .select("id")
      : { data: [] };

  if (!atualizados || atualizados.length === 0) {
    await admin.from("agent_inbox_items").insert({
      organization_id: sessao.organization_id,
      kind: aviso.kind,
      severity: aviso.severity,
      title: aviso.title,
      body,
      ref_kind: REF_KIND_SESSAO,
      ref_id: sessao.id,
    });
  }

  await gravarEpisodio(admin, sessao, { assinatura, inicio, quedas, origem: origemDoEpisodio });
  return "avisado";
}

/**
 * A CONEXÃO FOI REMOVIDA — o aviso dela não pode ficar aberto para sempre.
 *
 * ─── O defeito que isto fecha (#1023) ───────────────────────────────────────
 *
 * `sincronizarSaudeDaConexao` é o ÚNICO lugar que fecha um episódio, e ela roda
 * quando a sessão MANDA um status novo (`handleSessionStatus`). Arquivar ou
 * excluir uma conexão tira o único emissor que existia: o arquivamento a remove
 * do WAHA e a rota de webhook recusa evento de canal arquivado, por desenho. O
 * crítico ficava aberto apontando para uma linha que a tela já não carrega —
 * "Este contexto não está disponível para você" —, um alarme permanente sobre
 * algo que o próprio operador já resolveu, enquanto a conexão NOVA, com o mesmo
 * número, aparecia `WORKING` nos dois lados.
 *
 * ─── O que este caminho fecha, e o que ele NÃO faz ──────────────────────────
 *
 * Fecha os avisos ABERTOS desta sessão (`ref_kind`/`ref_id`), que é a MESMA
 * chave do caminho de volta — e mais ninguém: fechar por organização apagaria o
 * alerta de outro canal que segue caído.
 *
 * E devolve `escalated_status` a null sem criar a linha de saúde: `upsert` aqui
 * inventaria episódio para um canal que nunca avisou e, no ramo do delete, a
 * linha já caiu com a sessão (`channel_session_health.channel_session_id` é
 * `on delete cascade`) — um insert morreria com violação de FK e derrubaria uma
 * exclusão que o operador já pediu e que já aconteceu.
 *
 * ─── Por que LER antes de escrever ──────────────────────────────────────────
 *
 * Não é economia de bytes: é contrato da rota. O teste dela afirma a contagem
 * EXATA de escritas do arquivamento, e o canal virgem — o caso mais comum de
 * exclusão — nunca teve aviso nem linha de saúde. Sem nada aberto, nada é
 * escrito.
 */
export async function resolverSaudeDaConexaoRemovida(
  admin: SupabaseClient,
  sessao: SessaoParaVigiar,
): Promise<"resolvido" | "sem_mudanca"> {
  const { data: abertos } = await admin
    .from("agent_inbox_items")
    .select("id")
    .eq("organization_id", sessao.organization_id)
    .eq("ref_kind", REF_KIND_SESSAO)
    .eq("ref_id", sessao.id)
    .eq("status", "open");

  let fechou = false;

  if ((abertos ?? []).length > 0) {
    // Pelo FILTRO, e não pela lista de ids lida acima: a sessão já não existe,
    // nada mais pode abrir aviso para ela, e um `in (ids)` deixaria de fora
    // justamente o item que aparecesse entre a leitura e a escrita.
    await admin
      .from("agent_inbox_items")
      .update({ status: "resolved" })
      .eq("organization_id", sessao.organization_id)
      .eq("ref_kind", REF_KIND_SESSAO)
      .eq("ref_id", sessao.id)
      .eq("status", "open");
    fechou = true;
  }

  const { data: linha } = await admin
    .from("channel_session_health")
    .select("escalated_status, episode_started_at")
    .eq("organization_id", sessao.organization_id)
    .eq("channel_session_id", sessao.id)
    .maybeSingle();

  const temEpisodio =
    ((linha?.escalated_status as string | null) ?? null) !== null ||
    ((linha?.episode_started_at as string | null) ?? null) !== null;

  if (temEpisodio) {
    await admin
      .from("channel_session_health")
      .update({
        escalated_status: null,
        // O episódio inteiro vai junto: deixar contagem e início de pé faria a
        // conexão seguinte, com o mesmo par (org, sessão), herdar um episódio.
        episode_started_at: null,
        episode_drops: 0,
        episode_origin: null,
        updated_at: new Date().toISOString(),
      })
      .eq("organization_id", sessao.organization_id)
      .eq("channel_session_id", sessao.id);
    fechou = true;
  }

  return fechou ? "resolvido" : "sem_mudanca";
}

/**
 * A linha de saúde pode não existir ainda — `upsert` pelo par único, e não
 * `update`, porque um `update` que não acha linha não escreve nada e o dedup
 * silenciosamente pararia de funcionar: avisaria de novo a cada rodada.
 *
 * O episódio vai INTEIRO em cada escrita: são quatro campos do mesmo fato, e
 * gravar um sem os outros faria "3 quedas desde 13:19" apontar para outra queda.
 */
async function gravarEpisodio(
  admin: SupabaseClient,
  sessao: SessaoParaVigiar,
  episodio: EpisodioDaConexao,
): Promise<void> {
  await admin.from("channel_session_health").upsert(
    {
      organization_id: sessao.organization_id,
      channel_session_id: sessao.id,
      status: sessao.status ?? "UNKNOWN",
      escalated_status: episodio.assinatura,
      episode_started_at: episodio.inicio,
      episode_drops: episodio.quedas,
      episode_origin: episodio.origem,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id,channel_session_id" },
  );
}
