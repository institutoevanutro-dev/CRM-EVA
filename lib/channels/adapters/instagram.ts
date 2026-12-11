/**
 * Adapter do Instagram. Etapa 1 recebe (webhook → lib/channels/instagram/ingest.ts).
 * Etapa 2 (esta) envia texto e foto pela Graph API (spec §5.5).
 */
import { graphVersion } from "@/lib/graph-version";
import { assertDestinoResolvidoSeguro } from "@/lib/automation/outbound-ip";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptWebhookSecret } from "@/lib/webhooks/secrets";
import { MAX_MEDIA_BYTES, MediaTooLargeError, type FetchedMedia } from "@/lib/messaging/media/types";
import { logger } from "@/lib/logger";

import { capabilitiesOf, CHANNEL_PROVIDER_INSTAGRAM } from "../capabilities";
import { baseDoInstagram } from "../instagram/graph";
import type { ChannelAdapter, ChannelHealth, ChannelTenantScope } from "../types";

/**
 * Fonte única do limite: `capabilities.ts` já declara `limiteDeTexto: 1000`
 * para `meta_instagram` — duplicar o número aqui como constante local
 * divergiria em silêncio no dia em que só um dos dois lugares mudasse.
 */
const LIMITE_DE_TEXTO = capabilitiesOf(CHANNEL_PROVIDER_INSTAGRAM).limiteDeTexto ?? 1000;
/** Tipos aceitos por FOTO — a capability só diz `midiaDeEnvio: "so_foto"` (o QUE), não os mimes exatos (o COMO). */
const TIPOS_DE_FOTO = new Set(["image/jpeg", "image/png"]);

function erroDoInstagram(codigo: number | string, detalhe: string): Error {
  const frases: Record<string, string> = {
    "190": "A chave deste perfil venceu ou foi revogada. Um administrador pode reconectar o Instagram em Configurações › Conexões.",
    "551": "Essa pessoa não pode receber mensagens deste perfil.",
  };
  return new Error(`instagram_${codigo}: ${frases[String(codigo)] ?? detalhe}`);
}

/**
 * O token em claro da sessão — organização + `ig_account_id` (= `sessionRef`,
 * ver `resolveSessionRef`) ativa, nunca arquivada. `null` quando não há
 * credencial (sessão sem token, cifra indisponível, linha arquivada): o
 * chamador trata como "não deu para perguntar", nunca como "caiu".
 */
async function resolveInstagramToken(
  input: ChannelTenantScope & { sessionRef: string },
): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("channel_sessions")
    .select("ig_token_encrypted")
    .eq("organization_id", input.organizationId)
    .eq("provider", "meta_instagram")
    .eq("ig_account_id", input.sessionRef)
    .is("archived_at", null)
    .maybeSingle();
  const cifrado = (data as { ig_token_encrypted?: string | null } | null)?.ig_token_encrypted;
  if (error || !cifrado) return null;
  return decryptWebhookSecret(admin, cifrado);
}

/**
 * Hosts de onde o Instagram serve mídia de mensagem — por SUFIXO, nunca host
 * exato, e SEM MEDIR contra uma conta real (não há uma nesta casa; mesma
 * lacuna que `meta-cloud.ts:227-230` já declara para o WhatsApp oficial).
 *
 * O que sustenta a lista:
 * - `lookaside.fbsbx.com` — o host relatado em payload real de webhook de
 *   mensagem do Instagram por integradores terceiros (Manychat, CM.com):
 *   anexos chegam como `https://lookaside.fbsbx.com/ig_messaging_cdn/?asset_id=…`.
 *   A doc oficial da Meta (`developers.facebook.com/documentation/business-
 *   messaging/instagram-messaging/webhooks`) não publica o host — só mostra
 *   `payload.url` como placeholder —, então este item vem de payload
 *   observado, não de contrato documentado.
 * - `.cdninstagram.com` — CDN de foto de perfil (`scontent.cdninstagram.com`),
 *   já em uso por `perfilDoRemetente` (`../instagram/graph.ts`, campo
 *   `profile_pic`); um anexo de mensagem pode sair do mesmo CDN.
 * - `.fbcdn.net` — CDN geral da Meta, o MESMO sufixo que `meta-cloud.ts` já
 *   allowlista para mídia do WhatsApp oficial.
 *
 * Um host legítimo recusado faz a mídia nunca chegar, com um erro que parece
 * problema de segurança e manda quem opera investigar o lugar errado — por
 * isso a lista cresce por SUFIXO da Meta antes de cresce por host solto, e só
 * com o mesmo tipo de evidência (payload real, não achismo).
 */
const HOSTS_DE_MIDIA_DO_INSTAGRAM = [".cdninstagram.com", ".fbcdn.net", ".fbsbx.com"] as const;

function hostDeMidiaPermitido(hostname: string): boolean {
  return HOSTS_DE_MIDIA_DO_INSTAGRAM.some(
    (sufixo) => hostname === sufixo.slice(1) || hostname.endsWith(sufixo),
  );
}

const FETCH_TIMEOUT_MS = 30_000;

export const instagramAdapter: ChannelAdapter = {
  provider: "meta_instagram",
  resolveRecipient: (input) => (input.isGroup ? null : input.providerConversationId ?? null),
  isConfigured: () => true,
  async send(envelope) {
    let message: Record<string, unknown>;
    if (envelope.kind === "text") {
      const texto = envelope.body ?? "";
      if (texto.length > LIMITE_DE_TEXTO) {
        throw new Error(`instagram_texto_longo: O Instagram aceita até ${LIMITE_DE_TEXTO} caracteres por mensagem.`);
      }
      message = { text: texto };
    } else if (envelope.kind === "image" && envelope.media && TIPOS_DE_FOTO.has(envelope.media.mime ?? "")) {
      message = { attachment: { type: "image", payload: { url: envelope.media.url } } };
    } else {
      throw new Error("instagram_tipo_nao_suportado: Por enquanto o Instagram aceita só texto e foto pelo CRM.");
    }

    const token = await resolveInstagramToken(envelope);
    if (!token) throw erroDoInstagram(190, "sem chave");

    await envelope.beforeSend?.();
    const res = await fetch(`${baseDoInstagram()}/${graphVersion()}/${encodeURIComponent(envelope.sessionRef)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: envelope.to },
        message,
        ...(envelope.etiquetaHumana ? { messaging_type: "MESSAGE_TAG", tag: "HUMAN_AGENT" } : {}),
      }),
      // Mesmo teto do checkHealth: Graph pendurada não segura o envio.
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { message_id?: string; error?: { code?: number; message?: string } };
    if (!res.ok || body.error) throw erroDoInstagram(body.error?.code ?? `http_${res.status}`, body.error?.message ?? `http_${res.status}`);
    return { externalId: body.message_id ?? null };
  },
  /**
   * Direct endereçado pelo `comment_id` — não pelo IGSID, que é o que `send`
   * usa. Mesmo tratamento de credencial e erro do `send` (reusa
   * `resolveInstagramToken`/`erroDoInstagram`); a decisão de janela de 7 dias
   * e "uma por comentário" é de `lib/comentarios/acao.ts`, não daqui.
   */
  async respostaPrivadaAoComentario(input) {
    const token = await resolveInstagramToken(input);
    if (!token) throw erroDoInstagram(190, "sem chave");
    const res = await fetch(`${baseDoInstagram()}/${graphVersion()}/${encodeURIComponent(input.sessionRef)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ recipient: { comment_id: input.commentId }, message: { text: input.texto } }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { message_id?: string; error?: { code?: number; message?: string } };
    if (!res.ok || body.error) throw erroDoInstagram(body.error?.code ?? `http_${res.status}`, body.error?.message ?? `http_${res.status}`);
    return { messageId: body.message_id ?? null };
  },
  /** Reply público, visível no post — endereçado pelo `comment_id`. */
  async responderComentario(input) {
    const token = await resolveInstagramToken(input);
    if (!token) throw erroDoInstagram(190, "sem chave");
    const res = await fetch(`${baseDoInstagram()}/${graphVersion()}/${encodeURIComponent(input.commentId)}/replies`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: input.texto }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; error?: { code?: number; message?: string } };
    if (!res.ok || body.error) throw erroDoInstagram(body.error?.code ?? `http_${res.status}`, body.error?.message ?? `http_${res.status}`);
    return { replyId: body.id ?? null };
  },
  /**
   * As respostas públicas que o DONO já deu a comentários da própria conta —
   * matéria-prima de `lib/comentarios/voz.ts` (Task 7). Não há endpoint da
   * Graph que devolva "minhas respostas" direto: a rota real é por mídia —
   * `GET /{ig-user-id}/media?fields=comments{replies{text,from}}` — e o que
   * conta é a REPLY cujo `from.id` é a própria conta (`sessionRef`), nunca a
   * do comentarista original.
   *
   * NÃO MEDIDO contra uma conta real (mesma lacuna que `checkHealth` e
   * `fetchInboundMedia` já declaram nesta casa): a forma exata da resposta
   * (paginação em `comments`/`replies`, presença de `from.id`) é inferida da
   * documentação pública da Graph API de Comments, não de um payload
   * observado. Se a Meta devolver formato diferente ou a chamada falhar, isto
   * degrada para lista vazia (nunca lança) — `perfilDeVoz` já trata "sem
   * histórico" como `null`, e o worker recusa publicar sozinho nesse caso,
   * que é o lado seguro.
   */
  async respostasAnterioresDoDono(input) {
    const token = await resolveInstagramToken(input);
    if (!token) {
      // Config ausente, não "sem histórico" — distinto de propósito (I-5 da
      // revisão da Tarefa 7): sem isto, os dois casos eram o MESMO `[]` e o
      // log não dizia qual dos dois aconteceu.
      logger.warn("[instagram] sem credencial para buscar respostas anteriores do dono", {
        sessionRef: input.sessionRef,
      });
      return [];
    }
    const limite = input.limite ?? 25;
    const res = await fetch(
      `${baseDoInstagram()}/${graphVersion()}/${encodeURIComponent(input.sessionRef)}/media` +
        `?fields=comments.limit(20){replies.limit(20){text,from}}&limit=${limite}`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) },
    );
    const body = (await res.json().catch(() => ({}))) as {
      data?: Array<{ comments?: { data?: Array<{ replies?: { data?: Array<{ text?: string; from?: { id?: string } }> } }> } }>;
      error?: { code?: number; message?: string };
    };
    if (!res.ok || body.error) {
      // A GRAPH RECUSOU (429, 401, 5xx…) — não é "o dono nunca respondeu
      // nada", é "não deu para perguntar". Quem lê o log precisa distinguir
      // as duas, porque a primeira é a feature funcionando (perfil ainda não
      // existe) e a segunda é uma configuração ou uma cota para investigar.
      logger.warn("[instagram] a Graph recusou a consulta de respostas anteriores do dono", {
        sessionRef: input.sessionRef,
        status: res.status,
        erro: body.error?.message ?? null,
      });
      return [];
    }

    const frases: string[] = [];
    for (const media of body.data ?? []) {
      for (const comentario of media.comments?.data ?? []) {
        for (const reply of comentario.replies?.data ?? []) {
          if (reply.from?.id === input.sessionRef && typeof reply.text === "string" && reply.text.trim() !== "") {
            frases.push(reply.text);
          }
        }
      }
    }
    return frases;
  },
  async listarPublicacoes(input) {
    const token = await resolveInstagramToken(input);
    if (!token) {
      logger.warn("[instagram] sem credencial para listar publicações", { sessionRef: input.sessionRef });
      return null;
    }
    const limite = Math.min(Math.max(input.limite ?? 30, 1), 50);
    const res = await fetch(
      `${baseDoInstagram()}/${graphVersion()}/${encodeURIComponent(input.sessionRef)}/media` +
        `?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=${limite}`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) },
    ).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as {
      data?: Array<{
        id?: string; caption?: string; media_type?: string; media_url?: string;
        thumbnail_url?: string; permalink?: string; timestamp?: string;
      }>;
      error?: { message?: string };
    } | undefined;
    if (!res?.ok || !body || body.error) {
      logger.warn("[instagram] a Graph recusou a lista de publicações", {
        sessionRef: input.sessionRef,
        status: res?.status ?? null,
        erro: body?.error?.message ?? null,
      });
      return null;
    }
    return (body.data ?? [])
      .filter((m): m is typeof m & { id: string } => typeof m.id === "string" && m.id !== "")
      .map((m) => ({
        id: m.id,
        legenda: m.caption ?? null,
        tipo: m.media_type ?? null,
        miniatura: m.thumbnail_url ?? (m.media_type === "VIDEO" ? null : m.media_url ?? null),
        link: m.permalink ?? null,
        publicadaEm: m.timestamp ?? null,
      }));
  },
  /**
   * Baixa a mídia recebida — consumido por `workers/media-persist-worker.ts`,
   * que chama `url: msg.media_url` (a URL do CDN gravada em
   * `lib/channels/instagram/ingest.ts`, que EXPIRA). Sem este método a URL
   * nunca é seguida (o worker pula com `canal_sem_midia_de_entrada`) e a mídia
   * se perde para sempre quando o link vence.
   *
   * ⚠️ ALLOWLIST DE HOST, fail-closed, ANTES de qualquer fetch: a URL veio do
   * PAYLOAD do webhook, e segui-la cegamente é SSRF — mesmo que hoje ela
   * costume vir de um host da Meta. https exigido sempre (não só em produção):
   * mídia de paciente não tem por que aceitar downgrade.
   *
   * Depois do host, a mesma resolução de DNS que os outros canais com mídia
   * externa usam (`zernio`, `call-webhook`): um host público pode resolver
   * para IP privado NO MOMENTO do fetch (rede do compose, metadado de nuvem),
   * e só pagar o DNS de novo pega isso.
   */
  async fetchInboundMedia(
    input: ChannelTenantScope & { sessionRef: string; url: string; hintMime?: string | null },
  ): Promise<FetchedMedia> {
    let alvo: URL;
    try {
      alvo = new URL(input.url);
    } catch {
      throw new Error("instagram_media_invalid_url");
    }
    if (alvo.protocol !== "https:") {
      throw new Error(`instagram_media_host_nao_permitido: esquema ${alvo.protocol}`);
    }
    if (!hostDeMidiaPermitido(alvo.hostname)) {
      throw new Error(`instagram_media_host_nao_permitido: ${alvo.hostname}`);
    }
    await assertDestinoResolvidoSeguro(alvo.hostname);

    const res = await fetch(alvo.toString(), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error(`instagram_media_download_failed: ${res.status} ${res.statusText}`.trim());
    }

    // Mesmo par de checagem do irmão WAHA (`lib/messaging/media/waha-source.ts`):
    // o `content-length` declarado corta cedo, sem baixar o corpo inteiro; o
    // tamanho real do buffer é a prova, porque o header pode mentir ou faltar.
    const declarado = Number(res.headers.get("content-length") ?? 0);
    if (declarado > MAX_MEDIA_BYTES) throw new MediaTooLargeError();

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength > MAX_MEDIA_BYTES) throw new MediaTooLargeError();

    const mime =
      res.headers.get("content-type")?.split(";")[0]?.trim() ||
      input.hintMime ||
      "application/octet-stream";
    return { buffer, mime };
  },
  /**
   * `checkHealth` é OBRIGATÓRIO para todo provider de MENSAGEM (o cron de
   * saúde pula, sem log, quem não implementa — `tests/unit/saude-dos-canais-
   * oficiais.test.ts`).
   *
   * Sonda REAL: `GET /me` com o token da sessão. Sem isso, toda sessão do
   * Instagram conectada abria um aviso "não sei" na Central e nunca resolvia
   * — `reachable:false` incondicional é indistinguível de "nunca perguntei" e
   * de "não consigo perguntar", e a Central não tinha como saber a diferença.
   *
   * Mesmo contrato do canal oficial (`meta-cloud.ts`): `status` é o
   * VOCABULÁRIO de `channel_sessions.status`, porque o cron de saúde grava o
   * valor na coluna e `avisoDaConexao` o lê. Qualquer resposta HTTP prova que a
   * chamada chegou (`reachable: true`): 2xx → `WORKING`; recusa → `FAILED`,
   * com o motivo em português. Só o erro de REDE (`fetch` lança: timeout, DNS,
   * TLS) é "não sei", sem status. O token NUNCA entra no `detail` nem em log.
   *
   * Devolver o código HTTP cru ("200") foi o defeito: violava o CHECK da
   * coluna a cada rodada e, lido como "sem problema", fechava o aviso de
   * renovação vencida que o cron de renovação tinha acabado de abrir.
   */
  async checkHealth(
    input: ChannelTenantScope & { sessionRef: string },
  ): Promise<ChannelHealth> {
    const token = await resolveInstagramToken(input);
    if (!token) return { reachable: false, status: null, detail: "sem_credencial_para_a_sessao" };

    let res: Response;
    try {
      // Teto de espera: sem ele, uma Graph pendurada pendura o cron de saúde
      // inteiro, não só esta sessão.
      res = await fetch(`${baseDoInstagram()}/${graphVersion()}/me?fields=user_id,username`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      return { reachable: false, status: null, detail: "Instagram não respondeu" };
    }

    if (res.ok) return { reachable: true, status: "WORKING", detail: null };

    const detail =
      res.status === 400 || res.status === 401 || res.status === 403
        ? "chave do Instagram vencida ou revogada"
        : `Instagram recusou a chamada (${res.status})`;
    return { reachable: true, status: "FAILED", detail };
  },
  codes: {
    notConfigured: "instagram_nao_configurado",
    sendFailed: "instagram_erro_de_envio",
    unknownError: "instagram_erro_desconhecido",
  },
};
