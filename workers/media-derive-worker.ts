/**
 * Consome `media.derive_requested`: baixa a mídia persistida (Onda 0), gera o
 * derivado textual model-agnóstico (transcrição/visão/pdf) e grava em
 * messages.media_derived_text. Camada UNIVERSAL da Onda 3 — o texto alimenta
 * qualquer modelo de chat. Retry/backoff delegados ao drain (padrão do repo).
 */
import { generateText } from "ai";
import type pg from "pg";

import { extractPdfText } from "@/lib/ai/rag/extractors/pdf";
import { visaoEmVigor } from "@/lib/ai/pontos/capacidade-em-vigor";
import { PONTO_TRANSCRICAO_DE_AUDIO, PONTO_VISAO_DE_IMAGEM } from "@/lib/ai/pontos/registro";
import { costCents } from "@/lib/agent-engine/edge/llm/pricing";
import {
  aplicarOrcamento,
  LlmBudgetExceededError,
  normalizarErro,
} from "@/lib/agent-engine/edge/llm/run-model-call";
import {
  resolveOrgLlmConfig,
  type LlmEdgeConfig,
  type OrgLlmConfig,
} from "@/lib/agent-engine/edge/llm/credentials";
import { normalizarChaveDeOrcamento, type ChaveDeOrcamento } from "@/lib/agent-engine/edge/llm/orcamento";
import { createDefaultRegistry } from "@/lib/agent-engine/edge/llm/providers";
import { createPool } from "@/lib/agent-engine/db/pool";
import { env } from "@/lib/env";
import type { EventRow, HandlerResult } from "@/lib/event-log/dispatcher";
import { deriveMediaText, type DeriveDeps } from "@/lib/messaging/media/derive";
import { MARCADOR_NAO_LIDA, TIPOS_DERIVAVEIS } from "@/lib/messaging/media/derivable";
import { deriveVideoText } from "@/lib/messaging/media/video-derive";
import { idiomaDaTranscricao } from "@/lib/messaging/media/idioma-da-transcricao";
import {
  apiTranscriptionProvider,
  type OrigemDaTranscricao,
  type TranscriptionProvider,
} from "@/lib/messaging/media/transcription";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { MENSAGEM_REDIGIDA } from "@/lib/lgpd/cascata";
import { avisarPedidosFalados } from "@/workers/media-derive-worker.pedidos";
import { assertDestinoResolvidoSeguro } from "@/lib/automation/outbound-ip";
import { assertSafeOutboundUrl } from "@/lib/automation/outbound-url";
import { DETALHE_TECNICO } from "@/lib/event-log/aviso-de-evento-morto";

export const MEDIA_DERIVE_CONSUMER_KEY = "media_derive_v1";
const DRAIN_MAX_ATTEMPTS = 5; // espelho de lib/event-log/drain.ts

/**
 * Sem credencial de IA, imagem e documento não têm quem os leia, e tentar de novo não
 * muda isso (porte do #5865 do original). Antes o erro virava `error`, o dreno
 * reagendava em 2^n minutos e só na 5ª tentativa a linha ganhava `failed` e aviso;
 * nesse meio-tempo o status nulo contava como pendente e TODA resposta a uma foto da
 * organização esperava o teto de 120 s, com a Central vazia.
 *
 * Pelo `name` (o de `LlmNotConfiguredError` em `credentials.ts`), não por `instanceof`:
 * os testes do worker trocam esse módulo por um dublê sem a classe.
 */
const semCredencialDeIa = (err: unknown): boolean =>
  typeof err === "object" && err !== null && (err as { name?: unknown }).name === "llm_not_configured";
export const MOTIVO_SEM_CREDENCIAL =
  "a organização não tem credencial de IA ativa e válida, e sem ela não há como ler o arquivo — repetir a leitura não muda o resultado";
export const CONSEQUENCIA_SEM_CREDENCIAL =
  "A resposta desta conversa não espera mais pela leitura, e este arquivo não é lido depois: configurada a credencial, o próximo já sai com a leitura.";

// Lista compartilhada com o drain do turno — ver lib/messaging/media/derivable.ts.

// ponytail: singleton lazy — o drain só nos dá o admin client; resolveOrgLlmConfig
// exige pg.Pool direto. Sem pool global no processo Next.js, então criamos um sob
// demanda (nunca no import). `pg.Pool` só conecta na primeira query — se
// SUPABASE_DB_URL faltar, o erro aparece ali (capturado pelo try/catch abaixo),
// não na construção.
let _pool: pg.Pool | null = null;
function derivePool(): pg.Pool {
  if (!_pool) _pool = createPool(process.env.SUPABASE_DB_URL ?? "");
  return _pool;
}

interface MessageRow {
  id: string;
  organization_id: string;
  type: string;
  media_mime: string | null;
  media_storage_path: string | null;
  media_derived_status: string | null;
  /**
   * O marcador da retenção (migration 0341): `media_status='expired'` separa
   * "arquivo que ainda vai chegar" de "arquivo que a política já retirou".
   */
  metadata: Record<string, unknown> | null;
  /** Os quatro abaixo servem só ao pedido falado (`./media-derive-worker.pedidos.ts`). */
  conversation_id?: string | null;
  direction?: string | null;
  /** Áudio do atendente não é pedido: `user` e `external_device` são gente. */
  sent_via?: string | null;
  created_at?: string | null;
}

/** Os `sent_via` de quem é PESSOA: áudio mandado pelo atendente não é pedido de nada. */
const ENVIADO_POR_PESSOA: ReadonlySet<string> = new Set(["user", "external_device"]);

export async function deriveMessageMedia(row: EventRow): Promise<HandlerResult> {
  const consumer_key = MEDIA_DERIVE_CONSUMER_KEY;
  const messageId = (row.payload.message_id as string | undefined) ?? row.entity_id;
  if (!messageId) return { consumer_key, status: "skipped", detail: "no message_id" };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("messages")
    .select(
      "id, organization_id, type, media_mime, media_storage_path, media_derived_status, metadata, conversation_id, direction, sent_via, created_at",
    )
    .eq("id", messageId)
    .eq("organization_id", row.organization_id)
    .maybeSingle();
  if (error) return { consumer_key, status: "error", detail: error.message };

  const msg = data as MessageRow | null;
  if (!msg) return { consumer_key, status: "skipped", detail: "no media" };

  // O aviso da Central diz "o cliente enviou" e "o agente responde avisando":
  // nenhuma das duas vale para a mídia que NÓS enviamos (o áudio que a equipe
  // grava na Inbox, DeskcommCRM PR #5585). A falha dela fica no status da linha.
  const avisar: typeof avisarMidiaNaoLida = msg.direction === "outbound" ? async () => {} : avisarMidiaNaoLida;

  // Desistir DE PROPÓSITO grava `skipped` (terminal em DERIVACAO_TERMINADA).
  // Sem a marca, a linha ficava com status null para sempre e o drain do turno,
  // que espera a mídia da CONVERSA, segurava a resposta do texto seguinte até o
  // teto de 120s por uma leitura que nunca ia acontecer.
  const markSkipped = async (detail: string): Promise<HandlerResult> => {
    await admin.from("messages")
      .update({ media_derived_status: "skipped" })
      .eq("id", msg.id).eq("organization_id", msg.organization_id);
    return { consumer_key, status: "skipped", detail };
  };

  // A retenção já retirou esta mídia (migration 0341, #1534): não há o que
  // derivar e, principalmente, nada a baixar do provedor — o `media_storage_path`
  // foi anulado junto, mas o DETALHE tem de dizer o motivo real, senão o turno
  // seguinte esperaria 120s por uma leitura que a política proibiu.
  if (msg.metadata?.media_status === "expired") return markSkipped("expired by retention");

  if (!msg.media_storage_path) return markSkipped("no media");
  if (msg.media_derived_status === "ready") return { consumer_key, status: "skipped", detail: "already derived" };
  if (!TIPOS_DERIVAVEIS.has(msg.type)) return { consumer_key, status: "skipped", detail: `type ${msg.type}` };
  // Vídeo é opt-in (custo: ffmpeg + N chamadas de visão): só deriva se algum agente
  // publicado da org tem video_frames_enabled=true (flag da migration 0058).
  if (msg.type === "video") {
    const { data: flag } = await admin
      .from("ai_agent_versions")
      .select("id")
      .eq("organization_id", row.organization_id)
      .eq("status", "published")
      .eq("video_frames_enabled", true)
      .limit(1)
      .maybeSingle();
    if (!flag) return markSkipped("video_frames_disabled");
  }

  /** O que o operador chama de "isto" — o aviso não pode falar em `msg.type`. */
  const rotuloDoTipo =
    ({ image: "imagem", audio: "áudio", document: "documento", video: "vídeo" } as Record<
      string,
      string
    >)[msg.type] ?? "mídia";

  // Grava o MARCADOR junto do `failed`, e é o que separa "o agente não sabe que
  // existe arquivo" de "o agente sabe que não conseguiu ler".
  //
  // Sem ele, `get-lead-context` cai no marcador de tipo — `[documento]` — que
  // diz que veio um arquivo e não diz que a leitura falhou. Medido numa VPS em
  // produção (17/09): um PDF de catálogo, sem camada de texto, falhou no
  // extrator; o agente recebeu `[documento]` e respondeu ao cliente que o
  // material "parece ser de distribuidora/promocional" — uma afirmação sobre um
  // conteúdo que ele nunca leu. As RECUSAS já entregavam este marcador há
  // tempos (`MARCADOR_NAO_LIDA`, seis caminhos); só a falha permanente não
  // entregava, e é justamente a que erra por invenção em vez de silêncio.
  //
  // O turno que já rodou não volta atrás — o dreno tem teto de espera. O que
  // isto conserta é todo turno seguinte da conversa, que lê o histórico.
  const markFailed = async () =>
    admin.from("messages")
      .update({ media_derived_text: MARCADOR_NAO_LIDA, media_derived_status: "failed" })
      .eq("id", msg.id).eq("organization_id", msg.organization_id)
      // A mesma guarda LGPD do caminho `ready`: a anonimização que acontecer no
      // meio da leitura zera o texto derivado, e gravar o marcador aqui
      // devolveria conteúdo à linha que a cascata redigiu.
      .filter("body", "isdistinct", MENSAGEM_REDIGIDA);

  try {
    const dl = await admin.storage.from("whatsapp-media").download(msg.media_storage_path);
    if (dl.error || !dl.data) throw new Error(`storage_download_failed: ${dl.error?.message ?? "no_data"}`);
    const buffer = Buffer.from(await dl.data.arrayBuffer());

    // Credencial BYOK da org p/ visão (imagem).
    const llmCfg: LlmEdgeConfig = {
      anthropicApiKey: process.env.ANTHROPIC_API_KEY,
      openaiApiKey: process.env.OPENAI_API_KEY,
      // Sem esta linha, a instalação que escolheu OpenRouter no install.sh (a
      // primeira opção do menu) não tem chave nenhuma que este seam aceite:
      // toda derivação de mídia lança LlmNotConfiguredError ANTES de chegar ao
      // aviso, e o desfecho é 5 tentativas, media_derived_status='failed' e
      // ZERO avisos na Central — só um logger.error no log do contêiner.
      openrouterApiKey: process.env.OPENROUTER_API_KEY,
      cacheTtl: "1h",
    };
    let llm = await resolveOrgLlmConfig(derivePool(), llmCfg, row.organization_id);

    // ─── O painel de provedores manda AQUI também ────────────────────────────
    //
    // `visao_de_imagem` está no registro de pontos, sem `fixo`, e fora dos
    // pontos governados pela versão publicada — ou seja, a tela o oferece como
    // editável. Enquanto este worker resolvia só pela config da organização, o
    // operador escolhia um modelo com visão, a tela dizia "salvo", a linha
    // entrava em `ai_purpose_bindings` e a descrição de imagem seguia usando o
    // modelo padrão. É textualmente a classe de defeito que
    // `lib/ai/gateway-binding.ts` declara ter vindo matar — três pontos foram
    // fechados e este ficou igual.
    const bindingDaVisao = await lerBindingDoPonto(admin, row.organization_id, "visao_de_imagem");
    // A `base_url` do binding de visão, para descer até o factory do provedor.
    //
    // ⚠️ O ponto `visao_de_imagem` aceita um endpoint próprio (é o que o painel
    // de Provedores oferece), e o TURNO DO AGENTE já o honra: `run-model-call`
    // chama `factory(config.apiKey, model, decisao.baseUrl ?? undefined)`. Aqui
    // a chamada era `factory(llm.apiKey, llm.defaultModel ?? "")`, sem o
    // terceiro argumento — então quem apontava o binding para um gateway
    // compatível via o factory cair no OPENROUTER_ENDPOINT e a derivação falhar
    // (ou pior: ir para a internet com a chave do operador), enquanto o mesmo
    // binding funcionava no chat. Um caminho só: a base_url lida aqui é a mesma
    // que o turno usa.
    let baseUrlDaVisao: string | null = null;
    let origemDaVisao = "padrao";
    if (bindingDaVisao) {
      try {
        const comBinding = await resolveOrgLlmConfig(derivePool(), llmCfg, row.organization_id, {
          provider: bindingDaVisao.provider,
          credentialId: bindingDaVisao.credential_id,
        });
        llm = { ...comBinding, defaultModel: bindingDaVisao.model_id };
        // Só vale se a credencial do binding resolveu: no catch abaixo o worker
        // volta para o padrão da org, e aí o endpoint do padrão é o correto.
        baseUrlDaVisao = bindingDaVisao.base_url;
        origemDaVisao = "binding";
      } catch (err) {
        // Binding apontando para provedor sem chave não pode derrubar a
        // derivação inteira: cai no padrão da organização e AVISA, que é o
        // desfecho que deixa rastro em vez de silêncio.
        logger.warn("[media-derive] binding de visão sem credencial utilizável; usando o padrão da org", {
          organization_id: row.organization_id,
          provider: bindingDaVisao.provider,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // A transcrição é SEMPRE do Whisper (api.openai.com), então precisa de uma
    // chave OpenAI — não da chave do provedor de chat da org. O comentário
    // antigo já dizia isso ("senão exige credencial openai dedicada"), mas o
    // código passava `llm.apiKey` direto: numa org com Anthropic, a chave da
    // Anthropic era enviada para a OpenAI e voltava 401 em toda tentativa
    // (visto nesta VPS: media.derive_requested preso com transcription_401,
    // e o cliente ouvindo "não consigo ouvir áudio" com a chave certa no .env).
    let openaiKey: string | null = null;
    if (llm.provider === "openai") {
      openaiKey = llm.apiKey;
    } else {
      try {
        const oa = await resolveOrgLlmConfig(derivePool(), llmCfg, row.organization_id, {
          provider: "openai",
        });
        openaiKey = oa.apiKey;
      } catch {
        openaiKey = null; // sem credencial e sem OPENAI_API_KEY: áudio fica sem transcrição
      }
    }

    // ─── A chave de QUEM vai para o endereço de QUEM ────────────────────────
    //
    // `resolveOrgLlmConfig` cai na chave da INSTALAÇÃO (`.env`) quando a
    // organização não tem credencial própria ativa e validada — é o último
    // degrau da escada em `credentials.ts`. O endereço, por outro lado, é
    // escolhido por quem administra a ORGANIZAÇÃO, no painel de Provedores.
    // Juntando os dois, a chave que paga a conta de todas as empresas da
    // instalação sai para um endereço que uma delas escolheu. `motivoDaRecusaDeDestino`
    // não tem nada a dizer sobre isso: ele recusa destino INTERNO, e este caso é
    // um destino externo perfeitamente público.
    //
    // Enquanto o dono do produto não decide a regra (documento de decisão 22),
    // a triagem escolhe o desfecho conservador: com endereço da organização e
    // chave da instalação, a leitura é RECUSADA com aviso na Central, em vez de
    // a chave sair. Quem cadastra a credencial da própria empresa segue
    // funcionando — que é o caminho que o produto já oferece na mesma tela.
    const chaveEhDaInstalacao = [llmCfg.anthropicApiKey, llmCfg.openaiApiKey, llmCfg.openrouterApiKey]
      .some((k) => typeof k === "string" && k !== "" && k === llm.apiKey);

    // O 5º argumento é a `base_url` do binding: o factory precisa dela para não
    // cair no endpoint padrão do provedor (ver o comentário lá em cima).
    // O idioma da ORGANIZAÇÃO vai junto com o áudio: sem ele o Whisper adivinha,
    // e em áudio curto adivinha mal (ver `idioma-da-transcricao.ts`).
    const { data: orgDoAudio } = await admin
      .from("organizations")
      .select("locale")
      .eq("id", row.organization_id)
      .maybeSingle();
    const idioma = idiomaDaTranscricao(orgDoAudio?.locale ?? null);

    const deps = buildDeriveDeps(
      llm,
      openaiKey,
      row.organization_id,
      admin,
      baseUrlDaVisao,
      chaveEhDaInstalacao,
      idioma,
      origemDaVisao,
      // A mesma chave efetiva do turno do agente (`credentials.ts`): o `.env` desliga.
      normalizarChaveDeOrcamento(env.AI_BUDGET_ENFORCEMENT),
      avisar,
    );

    const text = await deriveMediaText(msg.type, buffer, msg.media_mime ?? "application/octet-stream", deps);

    // ─── LGPD: nunca gravar transcrição em mensagem já redigida ────────────
    //
    // Portado do DeskcommCRM PR 2030 (@webtecnica). A anonimização apaga o body
    // (vira `'[mensagem anonimizada]'`) e zera a mídia. Se ela acontece ENTRE a
    // leitura desta mensagem e esta gravação, a linha já está redigida — e este
    // UPDATE regravaria o `media_derived_text` que a cascata LGPD mandou zerar
    // (a varredura diária de `lib/lgpd/cascata.ts` só alcança em D+1). A guarda
    // `body IS DISTINCT FROM '[...]'` faz o PostgREST casar ZERO linhas;
    // conferimos o resultado para não devolver "ok" sobre uma escrita recusada.
    //
    // `isdistinct`, nunca `neq`: áudio sem legenda tem body NULL, e
    // `NULL <> '...'` é NULL — o `neq` recusaria TODA nota de voz.
    const { data: gravados, error: erroDaGravacao } = await admin
      .from("messages")
      .update({ media_derived_text: text, media_derived_status: "ready" })
      .eq("id", msg.id)
      .eq("organization_id", msg.organization_id)
      .filter("body", "isdistinct", MENSAGEM_REDIGIDA)
      .select("id");
    if (erroDaGravacao) return { consumer_key, status: "error", detail: erroDaGravacao.message };
    if (!gravados || gravados.length === 0) {
      return { consumer_key, status: "skipped", detail: "message_redacted" };
    }
    // O pedido DITO no áudio que chegou tarde demais para o turno (porte do
    // upstream #2246). Só ÁUDIO, só ENTRADA, nunca do atendente: imagem e
    // documento derivam descrição, não fala. Só abre aviso; ver o arquivo.
    if (
      msg.type === "audio" &&
      msg.direction === "inbound" &&
      typeof msg.conversation_id === "string" &&
      !ENVIADO_POR_PESSOA.has(msg.sent_via ?? "") &&
      text.trim() !== ""
    ) {
      await avisarPedidosFalados(admin, {
        organizationId: msg.organization_id,
        messageId: msg.id,
        conversationId: msg.conversation_id,
        transcricao: text,
        recebidaEm: msg.created_at ?? null,
      });
    }
    return { consumer_key, status: "ok" };
  } catch (err) {
    // Áudio e vídeo seguem como antes, como no original.
    if (semCredencialDeIa(err) && msg.type !== "audio" && msg.type !== "video") {
      logger.warn("[media-derive] org sem credencial LLM utilizavel: derivacao encerrada na primeira tentativa", {
        organization_id: msg.organization_id,
        media_type: msg.type,
      });
      // Sem a marca não há desfecho terminal: devolve erro e o dreno tenta de novo.
      const { error: erroDaMarca } = await markFailed();
      if (erroDaMarca) return { consumer_key, status: "error", detail: "failed_status_update_failed" };
      await avisar(msg.organization_id, rotuloDoTipo, MOTIVO_SEM_CREDENCIAL, CONSEQUENCIA_SEM_CREDENCIAL);
      // `skipped` é o que diz ao dreno para não reagendar.
      return { consumer_key, status: "skipped", detail: "credencial_ausente" };
    }
    const detail = err instanceof Error ? err.message : String(err);
    if (row.attempts >= DRAIN_MAX_ATTEMPTS - 1) {
      logger.error("[media-derive] failed permanently", { message_id: msg.id, detail });
      await markFailed();
      // ─── E AVISA. Desistir calado era o desfecho mais comum ────────────────
      //
      // As recusas que este worker já sabia explicar — modelo sem visão,
      // provedor indisponível, falta de chave da OpenAI para transcrever —
      // abrem `midia_nao_lida` lá embaixo, e por isso pareciam cobrir o
      // assunto. Não cobriam: o que estoura como EXCEÇÃO (credencial recusada,
      // modelo que a conta não pode usar, tempo esgotado, e também o download
      // do Storage que falhou) cai aqui, marcava `failed` e não dizia nada.
      //
      // Medido numa VPS em produção (org real, 14/09): quatro imagens JPEG com
      // `media_derived_status='failed'`, os quatro eventos mortos em
      // `event_log` com "The model `claude-sonnet-5` does not exist or you do
      // not have access to it" — e a Central com ZERO avisos de mídia.
      //
      // O QUE A CENTRAL MOSTRA NESTA TENTATIVA: dois avisos, não um. Este
      // handler devolve `error` na tentativa em que `drainEventLog` desiste
      // (`row.attempts + 1 >= 5`, o mesmo limiar de `DRAIN_MAX_ATTEMPTS`), e o
      // dreno abre `event_dead` para o evento morto. Cada um só abre se não
      // houver outro da mesma família aberto na organização — então, numa pane,
      // são no máximo um de cada. O `event_dead` diz que um processamento
      // parou; este diz o que fazer (a orientação da política aponta
      // Provedores de IA).
      //
      // O marcador de "não consegui interpretar" agora É gravado por
      // `markFailed` — a consequência é a mesma das recusas dali em diante. O
      // que continua valendo é o turno que já correu: ele seguiu sem o texto,
      // dentro do teto de espera do dreno do agent-engine, e por isso a frase
      // fala do PRÓXIMO turno, não do que passou.
      //
      // O `detail` entra porque é a frase do PROVEDOR, e é ela que distingue
      // "chave errada" de "modelo que sua conta não assina" — duas ações
      // diferentes para quem opera. Mas entra no FIM, como detalhe técnico:
      // é inglês de API, e quem lê a Central não programa.
      await avisar(
        msg.organization_id,
        rotuloDoTipo,
        "a leitura deu erro em todas as tentativas, ao abrir o arquivo ou ao chamar o provedor de IA",
        "O conteúdo do arquivo não chegou ao agente. Da próxima mensagem em diante ele sabe que houve um arquivo que não deu para ler, e responde avisando em vez de supor o que estava nele.",
        detail.slice(0, 200),
      );
    }
    return { consumer_key, status: "error", detail };
  }
}

/**
 * Lê o binding de um ponto. Fora do `gateway-binding.ts` de propósito: aquele
 * módulo devolve um `LanguageModel` pronto do SDK, e aqui o que se precisa é do
 * par provider/modelo/credencial para alimentar `resolveOrgLlmConfig`, que é
 * quem sabe decifrar a chave BYOK desta organização.
 */
async function lerBindingDoPonto(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  purpose: string,
): Promise<{
  provider: string;
  model_id: string;
  credential_id: string | null;
  base_url: string | null;
} | null> {
  const { data, error } = await admin
    .from("ai_purpose_bindings")
    .select("provider, model_id, credential_id, base_url")
    .eq("organization_id", organizationId)
    .eq("purpose", purpose)
    .eq("is_enabled", true)
    .maybeSingle();
  if (error) {
    logger.warn("[media-derive] não consegui ler o binding do ponto", {
      organization_id: organizationId,
      purpose,
      error: error.message,
    });
    return null;
  }
  return (
    (data as {
      provider: string;
      model_id: string;
      credential_id: string | null;
      base_url: string | null;
    } | null) ?? null
  );
}

function buildDeriveDeps(
  llm: Pick<OrgLlmConfig, "provider" | "apiKey" | "defaultModel" | "orcamento" | "orcamentoIndisponivelPorque">,
  openaiKey: string | null,
  orgId: string,
  admin: ReturnType<typeof createAdminClient>,
  // Endpoint próprio do binding de visão, quando houver. `null` = usa o padrão
  // do provedor, que é o comportamento do turno do agente sem `baseUrl`.
  baseUrlDaVisao: string | null = null,
  chaveEhDaInstalacao = false,
  /** ISO-639-1 do áudio (idioma da organização). */
  idioma = "pt",
  /** Quem escolheu o modelo da visão — vai para `origem_da_escolha`. */
  origemDoModelo = "padrao",
  /** A chave efetiva do teto de gasto (a mesma do turno do agente). */
  chaveDoOrcamento: ChaveDeOrcamento = "on",
  /** Quem abre o aviso na Central; calado na mídia que nós enviamos. */
  avisar: typeof avisarMidiaNaoLida = avisarMidiaNaoLida,
): DeriveDeps {
  const registry = createDefaultRegistry();
  // O gate de orçamento do seam, não uma cópia: mesmo veredito, mesmo item
  // `budget_exceeded` na Central, mesma linha `orcamento_esgotado`. Só a visão
  // passa por aqui — a transcrição tem custo desconhecido (serviço com preço
  // próprio), então nunca entra na soma que o teto compara. Portado do
  // DeskcommCRM (PR #2129 de @melgarafael).
  const barradoPeloTeto = async (rotulo: string, model: string): Promise<boolean> => {
    try {
      await aplicarOrcamento({
        db: derivePool(),
        organizationId: orgId,
        orcamentoDaConfig: llm.orcamento,
        orcamentoIndisponivelPorque: llm.orcamentoIndisponivelPorque,
        chave: chaveDoOrcamento,
        purpose: PONTO_VISAO_DE_IMAGEM,
        provider: llm.provider,
        model,
        origem: origemDoModelo,
        input: { tenantId: orgId },
        log: logger,
      });
      return false;
    } catch (err) {
      if (!(err instanceof LlmBudgetExceededError)) throw err;
      await avisar(
        orgId,
        rotulo,
        "o limite de gasto com IA deste mês foi atingido e a IA está configurada para parar nele, então o arquivo não foi enviado ao provedor",
        "Enquanto o limite valer, a IA também não responde: as conversas vão para a fila de atendimento humano.",
        undefined,
        "Para resolver, um administrador pode subir o limite ou desligar a parada em Análise › Assistente em números › Uso de IA, no cartão “Orçamento mensal de IA”.",
      );
      return true;
    }
  };
  // Thunk, não consulta: nada vai ao banco até a visão ser de fato perguntada,
  // e num provedor direto `visaoEmVigor` nem pergunta.
  //
  // ⚠️ Por que a consulta é escrita aqui, e também em `media-parts.ts`, em vez de
  // morar num helper compartilhado: casar o client do Supabase contra a interface
  // estreita de um helper faz o checador estourar em TS2589 ("type instantiation
  // is excessively deep") — é o parser de colunas do PostgREST, não uma
  // incompatibilidade real. E ele estoura de forma DESIGUAL: `tsc --noEmit`
  // passava e o `next build` reprovava, no mesmo arquivo e na mesma linha, o que
  // torna o helper uma armadilha que só aparece no CI. O que precisava ser único
  // é a REGRA, e ela é: `visaoEmVigor` decide, aqui e em `media-parts.ts`.
  const catalogo = async (): Promise<boolean | null> => {
    const { data } = await admin
      .from("ai_models")
      .select("supports_vision")
      .eq("provider", llm.provider)
      .eq("model_id", llm.defaultModel ?? "")
      .is("deprecated_at", null)
      .maybeSingle();
    return data?.supports_vision ?? null;
  };
  const describeImage: DeriveDeps["describeImage"] = async (buffer, mime) => {
    // O MESMO caminho serve à foto e ao PDF escaneado (derive.ts manda o PDF
    // para cá quando ele não tem texto). O rótulo acompanha o arquivo: dizer
    // "não li a imagem" de um PDF manda o operador procurar a coisa errada.
    const ehPdf = mime.split(";")[0]!.trim().toLowerCase() === "application/pdf";
    const rotulo = ehPdf ? "documento" : "imagem";
    // ⚠️ A resposta é resolvida AQUI, não na montagem das deps, porque num
    // roteador ela depende do catálogo e a consulta é assíncrona. Antes disto
    // a pergunta ia direto ao registro, que num roteador responde pelo prefixo
    // do fabricante: `openai/gpt-3.5-turbo` era dado como capaz de ver, a
    // chamada de visão saía e o aviso ao operador nunca abria.
    const visao = await visaoEmVigor({
      provider: llm.provider,
      modelId: llm.defaultModel ?? "",
      catalogo,
    });
    const visionCapable = visao.enxerga;
    // ─── Falha VISÍVEL, não string vazia ────────────────────────────────────
    //
    // Antes daqui, modelo sem visão devolvia "" e pronto: o cliente mandava a
    // foto do produto ou o comprovante, o agente respondia como se nada tivesse
    // chegado, e não havia erro, log nem aviso em lugar nenhum. Para quem
    // instalou, o produto parecia estar ignorando o cliente de propósito.
    //
    // Agora o texto derivado DIZ que a mídia não pôde ser lida — o agente passa
    // a saber que recebeu algo que não consegue interpretar, em vez de achar
    // que a mensagem veio vazia — e um aviso abre na Central para o operador
    // poder agir (invariante 7 da doutrina do Sistema Vivo: todo laço se fecha).
    if (!visionCapable) {
      // "não sei" e "não consegue" são estados diferentes, e o aviso precisa
      // dizer qual é. Um modelo que este registro não conhece cai em
      // `{image:false}` por conservadorismo — afirmar ao operador que ele "não
      // enxerga imagens" seria gravar uma alegação que ninguém verificou (e
      // era o que acontecia com todo modelo da OpenRouter).
      const motivo = visao.sabemos
        ? `o modelo ${llm.defaultModel ?? "configurado"} não enxerga imagens`
        : `não sei se o modelo ${llm.defaultModel ?? "configurado"} enxerga imagens, ` +
          `então não arrisquei enviar a foto — um administrador pode escolher um modelo do catálogo em Configurações › Provedores`;
      await avisar(orgId, rotulo, motivo);
      return MARCADOR_NAO_LIDA;
    }
    // O endereço é escolhido por quem administra a instalação (o campo de
    // endereço do binding) e a chamada leva a chave do provedor no cabeçalho:
    // sem esta recusa, um destino interno — o metadata da nuvem, o Postgres do
    // compose — recebe credencial da instalação e ainda pode devolver resposta
    // forjada ao agente. Mesma recusa das saídas de webhook, e antes de a
    // chave sair daqui.
    // Endereço escolhido pela organização + chave da instalação: a recusa vem
    // ANTES da checagem de destino, porque aqui nem o endereço mais público do
    // mundo torna a saída aceitável — o que está errado é de quem é a chave.
    if (baseUrlDaVisao && chaveEhDaInstalacao) {
      await avisar(
        orgId,
        rotulo,
        "o endereço de IA configurado para esta empresa só é usado com a credencial dela: um administrador pode cadastrar a chave da empresa em Configurações › Chaves de acesso à IA, ou tirar o endereço próprio em Configurações › Provedores para voltar ao provedor padrão da instalação",
      );
      return MARCADOR_NAO_LIDA;
    }
    if (baseUrlDaVisao) {
      const recusa = await motivoDaRecusaDeDestino(baseUrlDaVisao);
      if (recusa) {
        await avisar(
          orgId,
          rotulo,
          "o endereço configurado para a visão não foi aceito como destino, então não enviei a imagem nem a chave para lá — um administrador pode conferir o endereço do provedor em Configurações › Provedores",
          undefined,
          recusa,
        );
        return MARCADOR_NAO_LIDA;
      }
    }
    const factory = registry[llm.provider];
    if (!factory) {
      await avisar(orgId, rotulo, `o provedor ${llm.provider} não está disponível nesta instalação`);
      return MARCADOR_NAO_LIDA;
    }
    const modelo = llm.defaultModel ?? "";
    // O teto de gasto ANTES de sair byte: a visão chama o provedor fora do
    // `runModelCall`, e o "parar a IA no limite" barrava o atendimento e
    // deixava a foto seguir saindo, paga.
    if (await barradoPeloTeto(rotulo, modelo)) return MARCADOR_NAO_LIDA;
    const inicio = Date.now();
    let res: Awaited<ReturnType<typeof generateText>>;
    try {
      res = await generateText({
        model: factory(llm.apiKey, modelo, baseUrlDaVisao ?? undefined),
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: ehPdf
                  ? "Este documento é um PDF sem texto (digitalizado ou fotografado). Descreva objetivamente o que ele mostra em 1-3 frases, em português, incluindo valores, datas e nomes visíveis, para um atendente entender o que o cliente enviou."
                  : "Descreva objetivamente esta imagem em 1-2 frases, em português, para um atendente de vendas entender o que o cliente enviou.",
              },
              // AI SDK v7: file part com mediaType (o antigo image part é deprecated).
              { type: "file", data: buffer, mediaType: mime.split(";")[0]! },
            ],
          },
        ],
      });
    } catch (err) {
      registrarChamadaDeMidia(admin, orgId, () =>
        linhaDeFalha(err, { purpose: PONTO_VISAO_DE_IMAGEM, provider: llm.provider, model: modelo, inicio, origem: origemDoModelo }),
      );
      throw err;
    }
    registrarChamadaDeMidia(admin, orgId, () => {
      const uso = {
        inputTokens: res.usage.inputTokens ?? 0,
        outputTokens: res.usage.outputTokens ?? 0,
        cacheReadTokens: res.usage.inputTokenDetails.cacheReadTokens ?? 0,
        cacheWriteTokens: res.usage.inputTokenDetails.cacheWriteTokens ?? 0,
      };
      return {
        purpose: PONTO_VISAO_DE_IMAGEM,
        provider: llm.provider,
        model: modelo,
        origem_da_escolha: origemDoModelo,
        input_tokens: uso.inputTokens,
        output_tokens: uso.outputTokens,
        cache_read_tokens: uso.cacheReadTokens,
        cache_write_tokens: uso.cacheWriteTokens,
        cost_cents: costCents(modelo, uso),
        latency_ms: Date.now() - inicio,
      };
    });
    return res.text;
  };
  // Sem chave OpenAI não há como transcrever: devolver string vazia é honesto
  // (o derivado fica vazio e o marcador "[áudio]" continua valendo) e evita o
  // loop de 401 que retentava a cada drain.
  const semTranscricao: DeriveDeps["transcriber"] = {
    transcribe: async () => {
      // Mesma razão da visão: devolver "" fazia o agente responder ao áudio
      // como se ele não existisse. O aviso é o que dá ao operador a chance
      // de cadastrar a chave — sem ele, o sintoma é indistinguível de "o
      // agente é ruim".
      await avisar(orgId, "áudio", "falta uma chave da OpenAI para transcrever");
      return MARCADOR_NAO_LIDA;
    },
  };
  // Serviço de transcrição: a chave da OpenAI continua sendo o padrão, porque é
  // o que toda instalação já tem. Mas o ponto "Ouvir o áudio" promete aceitar
  // outro serviço compatível — o provedor por trás já aceita `baseUrl` e
  // `model`, e o worker nunca os passava: quem tinha Groq/Whisper próprio
  // continuava batendo em api.openai.com com `whisper-1`. Sem
  // `TRANSCRIPTION_API_KEY` o comportamento é exatamente o de antes.
  const transcricaoPadrao: DeriveDeps["transcriber"] = openaiKey
    ? comCustoRegistrado(apiTranscriptionProvider({ apiKey: openaiKey, language: idioma }), {
        admin,
        orgId,
        provider: "openai",
        model: "whisper-1",
        origem: "padrao_openai_compativel",
      })
    : semTranscricao;
  // O endereço do serviço de transcrição vem do .env da instalação e a chamada
  // leva a chave no cabeçalho: mesma recusa do endereço da visão, e antes de a
  // chave sair daqui.
  const transcriberDeServico = (
    servico: NonNullable<DeriveDeps["transcriber"]>,
  ): DeriveDeps["transcriber"] => ({
    transcribe: async (audio, mime) => {
      const enderecoDoServico = env.TRANSCRIPTION_BASE_URL;
      const recusa = enderecoDoServico
        ? await motivoDaRecusaDeDestino(enderecoDoServico)
        : null;
      if (recusa) {
        await avisar(
          orgId,
          "áudio",
          "o endereço configurado para a transcrição não foi aceito como destino, então não enviei o áudio nem a chave para lá — confira TRANSCRIPTION_BASE_URL",
          undefined,
          recusa,
        );
        return MARCADOR_NAO_LIDA;
      }
      return servico.transcribe(audio, mime);
    },
  });
  // As três chaves da transcrição vêm do `env` — a MESMA régua do app
  // (`lib/env.ts`), não do `process.env` cru: o schema é quem dá o default e
  // quem recusa valor malformado, e uma leitura paralela aqui divergiria no dia
  // em que a régua mudasse — sem ninguém ver, porque este arquivo roda no
  // worker, não no Next. Não é dependência nova: o worker já carrega o módulo
  // por `lib/supabase/admin`.
  const chaveDeTranscricao = env.TRANSCRIPTION_API_KEY;
  const transcriber: DeriveDeps["transcriber"] = chaveDeTranscricao
    ? transcriberDeServico(
        // A recusa de destino fica FORA do embrulho de custo: recusa não grava linha.
        comCustoRegistrado(
          apiTranscriptionProvider({
            apiKey: chaveDeTranscricao,
            baseUrl: env.TRANSCRIPTION_BASE_URL || undefined,
            model: env.TRANSCRIPTION_MODEL || undefined,
            language: idioma,
          }),
          {
            admin,
            orgId,
            // Serviço com endereço próprio: o provedor não é sabido — chute viraria estatística.
            provider: env.TRANSCRIPTION_BASE_URL ? "desconhecido" : "openai",
            model: env.TRANSCRIPTION_MODEL || "whisper-1",
            origem: "servico_da_instalacao",
          },
        ),
      )
    : transcricaoPadrao;
  return {
    transcriber,
    describeImage,
    extractPdf: extractPdfText,
    // Onda 3.1: vídeo → ffmpeg (áudio+frames) reusando transcrição e visão da org.
    deriveVideo: (buffer) => deriveVideoText(buffer, { transcriber, describeImage }),
  };
}

/** A linha de `llm_calls` de uma chamada deste worker, sem a organização. */
interface ChamadaDeMidia {
  purpose: typeof PONTO_VISAO_DE_IMAGEM | typeof PONTO_TRANSCRICAO_DE_AUDIO;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  /** null = preço desconhecido; 0 diria "grátis" à tela de uso e ao teto. */
  cost_cents: number | null;
  latency_ms: number;
  /** Quem escolheu o modelo (visão) ou o serviço que ouviu o áudio (transcrição). */
  origem_da_escolha?: string;
  /** Ausente = `ok`. */
  status?: "erro";
  error_code?: string;
  error_message?: string;
  http_status?: number | null;
}

/** A linha de uma chamada que SAIU e falhou no provedor (mesma classificação do seam). */
function linhaDeFalha(
  err: unknown,
  d: { purpose: ChamadaDeMidia["purpose"]; provider: string; model: string; inicio: number; origem?: string },
): ChamadaDeMidia {
  return {
    purpose: d.purpose,
    provider: d.provider,
    model: d.model,
    ...(d.origem ? { origem_da_escolha: d.origem } : {}),
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
    cost_cents: null,
    latency_ms: Date.now() - d.inicio,
    status: "erro",
    ...normalizarErro(err),
  };
}

/**
 * Grava em `llm_calls` uma chamada que JÁ saiu — visão, transcrição e os quadros
 * de vídeo, que passam pelas mesmas deps —, deu certo ou falhou. Sem esta linha
 * o gasto de mídia ficava fora da tela de Uso de IA e do teto de orçamento, que
 * leem `llm_calls`. Fire-and-forget: a linha de custo nunca derruba a derivação.
 * Sem conteúdo de mídia nem texto do cliente — só contagem, custo e tempo.
 */
function registrarChamadaDeMidia(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  montar: () => ChamadaDeMidia,
): void {
  try {
    const linha = montar();
    void Promise.resolve(
      admin.from("llm_calls").insert({ organization_id: orgId, status: "ok", ...linha }),
    ).then(
      ({ error }) => {
        if (error) {
          logger.warn("[media-derive] o banco recusou a linha de custo", {
            organization_id: orgId,
            purpose: linha.purpose,
            error: error.message,
          });
        }
      },
      (err: unknown) => {
        logger.warn("[media-derive] não consegui gravar a linha de custo", {
          organization_id: orgId,
          purpose: linha.purpose,
          error: err instanceof Error ? err.message : String(err),
        });
      },
    );
  } catch (err) {
    logger.warn("[media-derive] não consegui montar a linha de custo", {
      organization_id: orgId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Embrulha o serviço de transcrição que de fato é chamado. O serviço
 * `/v1/audio/transcriptions` tem preço próprio, que o sistema não conhece, e não
 * devolve tokens: custo nulo, nunca 0. As recusas (sem chave, destino não
 * aceito) ficam FORA deste embrulho e não gravam linha.
 */
function comCustoRegistrado(
  servico: TranscriptionProvider,
  ctx: {
    admin: ReturnType<typeof createAdminClient>;
    orgId: string;
    provider: string;
    model: string;
    origem: OrigemDaTranscricao;
  },
): TranscriptionProvider {
  return {
    transcribe: async (audio, mime) => {
      const inicio = Date.now();
      let texto: string;
      try {
        texto = await servico.transcribe(audio, mime);
      } catch (err) {
        registrarChamadaDeMidia(ctx.admin, ctx.orgId, () =>
          linhaDeFalha(err, {
            purpose: PONTO_TRANSCRICAO_DE_AUDIO,
            provider: ctx.provider,
            model: ctx.model,
            inicio,
            origem: ctx.origem,
          }),
        );
        throw err;
      }
      registrarChamadaDeMidia(ctx.admin, ctx.orgId, () => ({
        purpose: PONTO_TRANSCRICAO_DE_AUDIO,
        provider: ctx.provider,
        model: ctx.model,
        origem_da_escolha: ctx.origem,
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        cost_cents: null,
        latency_ms: Date.now() - inicio,
      }));
      return texto;
    },
  };
}

// Mora em lib/messaging/media/derivable.ts (sem import nenhum) porque o balão
// da inbox também precisa dele para não exibir o aviso como transcrição.
export { MARCADOR_NAO_LIDA };

/**
 * Abre UM aviso na Central por organização enquanto o problema durar.
 *
 * Um aviso por mensagem inundaria a Central numa operação com volume — e
 * Central inundada é Central que ninguém abre, que é como o alerta morre. A
 * condição de não-duplicar é a mesma que `budget_exceeded` já usa: enquanto
 * houver item aberto do mesmo kind, recusas novas não criam outro.
 *
 * Fire-and-forget: falhar ao avisar não pode derrubar a derivação da mídia.
 */
/**
 * O título e o corpo do aviso `midia_nao_lida`. Primeiro o que houve e o que
 * fazer, em português; a frase crua do provedor, quando existe, no fim e
 * rotulada (`DETALHE_TECNICO`) — mesma regra do aviso de evento morto.
 */
export function textoDoAvisoDeMidiaNaoLida(aviso: {
  tipo: string;
  motivo: string;
  consequencia: string;
  detalheTecnico?: string;
  /** Quando a saída não é modelo nem chave (ex.: o teto de gasto), o padrão mandaria o operador ao lugar errado. */
  paraResolver?: string;
}): { title: string; body: string } {
  return {
    title: `O agente não conseguiu ler ${aviso.tipo} que o cliente enviou`,
    body:
      `Motivo: ${aviso.motivo}. ${aviso.consequencia} ` +
      (aviso.paraResolver ??
        `Para resolver, um administrador pode ajustar o modelo desse ponto em Configurações › Provedores, ou cadastrar a chave necessária em Configurações › Chaves de acesso à IA.`) +
      (aviso.detalheTecnico ? ` ${DETALHE_TECNICO} ${aviso.detalheTecnico}` : ""),
  };
}

/**
 * O motivo pelo qual um endereço configurado pela instalação não pode receber
 * a mídia — e a credencial da instalação que a acompanha —, ou null quando
 * pode.
 *
 * São os MESMOS dois guardas que as saídas de webhook já aplicam, na mesma
 * ordem: o textual julga de graça o que dá para julgar sem rede, e o de DNS
 * paga a resolução para julgar o IP por trás do nome.
 */
async function motivoDaRecusaDeDestino(endereco: string): Promise<string | null> {
  try {
    assertSafeOutboundUrl(endereco);
    await assertDestinoResolvidoSeguro(new URL(endereco).hostname);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

async function avisarMidiaNaoLida(
  organizationId: string,
  tipo: string,
  motivo: string,
  /**
   * O que aconteceu com o atendimento. O padrão vale para as recusas, que
   * entregam o marcador ao agente; a falha permanente não entrega nada.
   */
  consequencia = "Enquanto isso, o agente responde avisando que não conseguiu abrir o arquivo.",
  /** A frase crua do provedor ou do armazenamento, quando houver — vai no fim, rotulada. */
  detalheTecnico?: string,
  paraResolver?: string,
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: jaAberto } = await admin
      .from("agent_inbox_items")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("kind", "midia_nao_lida")
      .eq("status", "open")
      .limit(1)
      .maybeSingle();
    if (jaAberto) return;

    // `warn`, não `warning`: o CHECK de `agent_inbox_items.severity` aceita
    // info|warn|critical. Com o valor errado o INSERT era recusado com 23514 —
    // e o aviso NUNCA abria. A Central ficava vazia exatamente no caso que esta
    // função existe para tornar visível.
    const { error } = await admin.from("agent_inbox_items").insert({
      organization_id: organizationId,
      kind: "midia_nao_lida",
      severity: "warn",
      ...textoDoAvisoDeMidiaNaoLida({ tipo, motivo, consequencia, detalheTecnico, paraResolver }),
    });
    // E o retorno é CONFERIDO. O supabase-js devolve `{ error }` em vez de
    // lançar, então o `catch` abaixo era inalcançável para erro de banco: a
    // recusa era engolida, o worker devolvia "ok" e nada era logado. Um aviso
    // que falha em silêncio é pior que aviso nenhum — ele faz o próximo
    // diagnóstico começar da premissa errada.
    if (error) {
      logger.warn("[media-derive] o banco recusou o aviso de mídia não lida", {
        organization_id: organizationId,
        error: error.message,
      });
    }
  } catch (err) {
    logger.warn("[media-derive] não consegui abrir o aviso de mídia não lida", {
      organization_id: organizationId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
