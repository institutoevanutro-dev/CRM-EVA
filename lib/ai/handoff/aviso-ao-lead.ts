import type { ServiceBoundary } from "@/lib/atendimento/fronteira";
/**
 * O ENVIO do aviso de escalação — lado do CRM (`supabase-js`).
 *
 * ## Por que existe um segundo emissor
 *
 * O repo tem DOIS motores de passagem para humano, e eles não se falam:
 *
 *   - `performHumanHandoff` (`lib/agent-engine/agent/human-handoff.ts`) roda no
 *     motor de conversa, sobre `pg.Pool`, dentro de um turno com job e canal;
 *   - `triggerHandoff` (`./orchestrator.ts`) roda no mundo do CRM, sobre
 *     `supabase-js`, disparado por evento (sentimento) ou por tool MCP — sem
 *     job, sem `pg.Pool`, às vezes dentro de uma requisição Next.
 *
 * Consertar só o primeiro conserta metade do defeito. A conversa `b934ba2d`
 * medida em produção em 2026-08-26 — a que ficou muda depois que a IA PERGUNTOU
 * o e-mail do cliente — foi silenciada por ESTE lado, com
 * `last_handoff_reason='low_sentiment'`.
 *
 * ## Por que o texto é o mesmo e o encanamento não
 *
 * O texto é `lib/escalacao/aviso-ao-lead.ts`, compartilhado — duas redações
 * envelheceriam separadas. O encanamento não pode ser: `runBeforeSend` exige
 * `pg.Pool` e um `job_id` para o ledger, e aqui não há nem um nem outro. Abrir
 * um pool dentro de uma rota Next para mandar uma frase seria pagar caro por
 * simetria de fachada.
 *
 * O que se perde sem a cadeia, dito com todas as letras: janela/throttle
 * anti-ban, spinning, disclosure e o gate de LGPD. O que NÃO se perde é o que
 * mais importa aqui — `sendMessageHandler` recusa contato `is_blocked` com 403
 * (`app/api/v1/messages/_handler.ts`), que é a trava irrevogável (regra dura
 * nº 2). E o aviso do lado do motor, esse sim, passa pela cadeia inteira.
 *
 * ## As quatro guardas, e a ordem delas
 *
 * 1. a IA precisa ter FALADO nesta conversa (só para o sentimento);
 * 2. um aviso por conversa a cada 24 h;
 * 3. o CLIENTE precisa estar esperando resposta, e a última mensagem dele tem
 *    de ter menos de 24 h — a frase responde a uma mensagem dele, não a um
 *    relógio (original #4797/#4804 e #5793/#5859);
 * 4. fora de turno, a HORA é a da janela do canal (original #4797 — 22h soa
 *    como robô).
 *
 * O porquê de cada uma está no ponto onde ela mora.
 *
 * ## Ordem
 *
 * Chamado ANTES do UPDATE que silencia. Do lado do motor a ordem é obrigatória
 * (o `force_human` que ele grava arma o `stopGate` e mata o envio seguinte);
 * deste lado ela é apenas honesta — `triggerHandoff` não grava `force_human`, e
 * o silêncio que ele grava não é lido pelo caminho de envio. Mantê-la igual nos
 * dois evita que alguém "otimize" um deles sem perceber que no outro isso apaga
 * a mensagem.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import {
  motivoDoAviso,
  textoDoAviso,
  type MotivoDoAviso,
} from "@/lib/escalacao/aviso-ao-lead";
import { MARCA_DO_TEXTO_FIXO_DO_FLUXO } from "@/lib/followup/resposta-a-automacao";
import { comecaComPalavraDeSaida } from "@/lib/opt-out/deteccao";
import { carregarRosterDeAtendimento, podeAssumirAgora } from "@/lib/escalacao/atendentes";
import type { QuemPodeAssumir } from "@/lib/escalacao/disponibilidade";
import { logger } from "@/lib/logger";
import { adiarAteAJanelaAbrir } from "@/lib/automation/janela-do-canal";
import { windowRemainingMs } from "@/lib/agent-engine/guardrails/messaging-window";
import { MARCA_DE_ECO_NOSSO, SENT_VIA_DA_EQUIPE } from "@/lib/escalacao/fala-da-equipe";

/** Ator do envio — é o automático falando, não uma pessoa. */
const ATOR_DO_AVISO = "handoff-orchestrator";

/** Um aviso por conversa dentro desta janela (ver as guardas em `avisarLeadDoCrm`). */
const JANELA_DO_AVISO_MS = 24 * 60 * 60 * 1000;

/** Status de `messages` que significam "chegou ao cliente". */
const STATUS_ENTREGUE = new Set(["sent", "delivered", "read"]);

/**
 * Motivos cuja passagem pode nascer SEM agente atendendo a conversa — só o
 * worker de sentimento, que roda para toda mensagem. Os demais emissores
 * (ferramenta `crm_request_human_handoff`, runtime nativo, worker de resposta)
 * só disparam de dentro de um atendimento de IA, mesmo antes da primeira fala.
 */
const MOTIVOS_QUE_EXIGEM_FALA_PREVIA = new Set(["low_sentiment"]);

type LinhaDeFala = { metadata: Record<string, unknown> | null; created_at: string; status: string | null };

/**
 * A linha é FALA da IA: escrita por agente. Neste fork `sent_via='ai'` não
 * basta — `_handler.ts` grava assim todo ator que não é pessoa, e campanha,
 * lembrete da Agenda e automação enviam como `webhook_source`. Quem marca a
 * autoria: `ai_actor_id` (ator `ai_agent`, o motor e o runtime nativo),
 * `ai_generated` (worker legado) e `texto_escrito_pela_ia` (automação "mensagem
 * escrita pela IA"). O próprio aviso nunca conta, e o texto fixo do fluxo de
 * follow-up (pós-consulta) também não: o turno do worker grava `ai_actor_id` ao
 * lado da marca, e a marca vence, como em `ehEnvioAutomatico`. Medido em 25/11:
 * sem isto o pós-consulta legitimava o aviso num canal sem agente.
 */
function ehFalaDaIa(m: LinhaDeFala): boolean {
  const meta = m.metadata ?? {};
  if (meta.aviso_de_escalacao === true) return false;
  if (meta[MARCA_DO_TEXTO_FIXO_DO_FLUXO] === "true") return false;
  return typeof meta.ai_actor_id === "string" || meta.ai_generated === true || meta.texto_escrito_pela_ia === true;
}

export interface AvisoDoCrmInput {
  serviceBoundary?: ServiceBoundary;
  organizationId: string;
  conversationId: string;
  /** `contacts.id` — semente da variante do texto (nada dele aparece na frase). */
  contactId: string;
  /** `conversations.last_handoff_reason` que está sendo gravado agora. */
  reason: string;
  /**
   * De onde vem a passagem, quando ela nasce FORA de um turno: o agente externo
   * por MCP (`mcp_externo`) ou uma pessoa escalando o caso pela Central
   * (`caso_escalado`). Só esses dois consultam a janela de horário do canal
   * (guarda 4). Ausente = dentro de um turno, que nasce de uma entrada do
   * cliente — e quem acabou de escrever recebe o aviso a qualquer hora.
   */
  origem?: "mcp_externo" | "caso_escalado";
}

/**
 * Avisa o lead. NUNCA lança: o orquestrador inteiro é fire-and-forget por
 * contrato ("nunca propaga exceção pro caller"), e um erro aqui não pode impedir
 * a passagem que ele antecede.
 */
export async function avisarLeadDoCrm(
  admin: SupabaseClient,
  input: AvisoDoCrmInput,
): Promise<{ avisado: boolean; porque?: string }> {
  try {
    // ═══ GUARDAS 1 E 2, ANTES DE QUALQUER TEXTO ═══
    //
    // 1. A IA precisa ter FALADO nesta conversa. O aviso existe para o cliente
    //    não ficar falando com o vazio quando a IA se retira; numa conversa em
    //    que ela nunca falou, não há retirada a anunciar. O worker de sentimento
    //    roda para TODA mensagem, com ou sem agente, e no original mandou "Já
    //    acionei o time" a clientes que nunca tinham falado com IA. O próprio
    //    aviso NÃO conta como fala (`aviso_de_escalacao`): sem essa distinção,
    //    o primeiro aviso indevido legitimaria o segundo.
    //
    //    Fala é o que o AGENTE escreveu (`ehFalaDaIa`): lembrete e campanha
    //    também gravam `sent_via='ai'` neste fork e não contam.
    //
    //    A guarda só vale para o sentimento (`MOTIVOS_QUE_EXIGEM_FALA_PREVIA`):
    //    a passagem pedida pelo agente — inclusive o externo por MCP, que chama
    //    a ferramenta antes de enviar qualquer coisa — avisa mesmo sem fala
    //    prévia. Sem isso o paciente ficaria sem resposta nenhuma.
    //
    // 2. UM aviso por conversa por janela de 24 h, contado no BANCO. Quando o
    //    envio trava (canal fora do ar) e o disparo é refeito, cada tentativa
    //    virava mensagem nova (no original, quatro avisos em cinco minutos). O
    //    `requestId` não segura, porque cada disparo é uma chamada nova. Aviso
    //    seguido de fala da IA é episódio encerrado: a pessoa devolveu a conversa
    //    e a IA voltou a atender, então a passagem seguinte avisa de novo.
    //
    // Leitura que falha não avisa (fail-closed): mandar a frase para quem nunca
    // falou com IA é o defeito que estas guardas existem para impedir.
    const { data: falas, error: erroDasFalas } = await admin
      .from("messages")
      .select("metadata, created_at, status")
      .eq("organization_id", input.organizationId)
      .eq("conversation_id", input.conversationId)
      .eq("direction", "outbound")
      .eq("sent_via", "ai")
      .order("created_at", { ascending: false })
      .limit(20);
    if (erroDasFalas) {
      logger.warn("[handoff-orchestrator] falas da IA não lidas — aviso não enviado", {
        conversation_id: input.conversationId,
        error: erroDasFalas.message.slice(0, 200),
      });
      return { avisado: false, porque: "falas_da_ia_nao_lidas" };
    }
    const linhas = (falas ?? []) as LinhaDeFala[];
    const ultimaFala = linhas.find(ehFalaDaIa);
    if (ultimaFala === undefined && MOTIVOS_QUE_EXIGEM_FALA_PREVIA.has(input.reason)) {
      return { avisado: false, porque: "ia_nunca_falou_nesta_conversa" };
    }
    // Aviso `failed` não conta: ele nunca chegou. `queued`/`sending` contam: o
    // `session-reconciler` reenvia o que está preso, e era isso que repetia.
    const corte = Math.max(
      Date.now() - JANELA_DO_AVISO_MS,
      ultimaFala ? new Date(ultimaFala.created_at).getTime() : 0,
    );
    const avisosRecentes = linhas.filter(
      (m) =>
        m.metadata?.aviso_de_escalacao === true &&
        m.status !== "failed" &&
        new Date(m.created_at).getTime() > corte,
    );
    // Quem é barrado por um aviso já ENTREGUE foi avisado: a Central não pode
    // escrever "o cliente NÃO foi avisado" para quem recebeu o aviso há minutos.
    if (avisosRecentes.some((m) => STATUS_ENTREGUE.has(m.status ?? ""))) return { avisado: true };
    if (avisosRecentes.length > 0) return { avisado: false, porque: "aviso_ja_enviado_na_janela" };

    // ═══ GUARDA 3 — O AVISO RESPONDE A UMA MENSAGEM DO CLIENTE, E TEM PRAZO ═══
    //
    // A frase existe para o cliente que FALOU e ficou sem resposta não achar que
    // fala com o vazio. Medido no original (#4797): cliente calado desde 13/11,
    // já respondido pela IA e por um atendente, e em 16/11 22:19 saiu "deixei
    // com uma pessoa da equipe" — as guardas 1 e 2 não tinham o que dizer (a IA
    // JÁ tinha falado, a passagem anterior tinha mais de 24 h).
    //
    // ⚠️ "Respondido" é por uma PESSOA (o Step 0 do orquestrador: "a pessoa
    // falou e NINGUÉM respondeu"). `conversations.last_outbound_at` mistura o
    // atendente com o automático que está justamente SAINDO de campo; usá-lo
    // repetiria a conversa `b934ba2d` — a IA perguntou o e-mail, o envio dela
    // moveu a saída, e o aviso não sairia. Fecha a espera a última saída de
    // gente (`SENT_VIA_DA_EQUIPE`, sem o eco do nosso próprio envio) ou o aviso
    // de passagem JÁ ENTREGUE.
    //
    // E o prazo (original #5793/#5859): além de esperar, a última mensagem do
    // cliente tem de ter menos de 24 h. Sem isso, um cliente calado há dias e
    // respondido só pela automação recebia o aviso do nada quando a passagem
    // vinha do MCP externo ou de uma execução retomada. A régua é a MESMA da
    // janela de atendimento (`windowRemainingMs`), não um segundo número.
    //
    // Vale para TODA origem. Isto não bloqueia a passagem, só o aviso: o
    // orquestrador trata `avisado: false` como desfecho e segue silenciando a
    // IA e abrindo o item na Central.
    const ultimoAvisoEntregue =
      linhas.find((m) => m.metadata?.aviso_de_escalacao === true && STATUS_ENTREGUE.has(m.status ?? ""))
        ?.created_at ?? null;
    const conversa = await lerConversa(admin, input);
    // Leitura que falha não avisa (fail-closed, como as guardas acima).
    if (conversa.tipo === "indeterminado") return { avisado: false, porque: "espera_do_cliente_nao_lida" };
    if (
      conversa.entrada === null ||
      !esperandoResposta(conversa.entrada, [conversa.respostaHumana, ultimoAvisoEntregue])
    ) {
      return { avisado: false, porque: "sem_mensagem_nova_do_cliente" };
    }
    if (windowRemainingMs(new Date(), new Date(Date.parse(conversa.entrada))) <= 0) {
      return { avisado: false, porque: "cliente_sem_mensagem_recente" };
    }

    // ═══ GUARDA 4 — FORA DE TURNO, A HORA É A DA JANELA DO CANAL ═══
    //
    // Este lado não passa por `runBeforeSend` (ver o cabeçalho), então nada
    // perguntava que horas são para quem vai receber — a outra metade do #4797.
    // A janela é a MESMA que a automação e o follow-up já respeitam
    // (`channel_knobs`, fuso da organização), do número por onde ESTA conversa
    // sai. Só para quem está fora de turno: o cliente que acabou de escrever
    // recebe o aviso a qualquer hora — deixá-lo no escuro até as 8h seria
    // trocar um incômodo por um abandono.
    if (input.origem !== undefined && conversa.canal !== null) {
      const proxima = await adiarAteAJanelaAbrir(admin, input.organizationId, conversa.canal, new Date());
      if (proxima !== null) {
        logger.info("[handoff-orchestrator] aviso fora da janela de envio — não enviado", {
          conversation_id: input.conversationId,
          proxima_abertura: proxima,
        });
        return { avisado: false, porque: "fora_da_janela_de_envio" };
      }
    }

    const body = textoDoAviso(
      await motivoDaFrase(admin, input),
      await quemPodeAssumir(admin, input.organizationId),
      input.contactId,
    );
    await sendMessageHandler(
      admin,
      {
        organization_id: input.organizationId,
        serviceBoundary: input.serviceBoundary,
        actor: { type: "ai_agent", id: ATOR_DO_AVISO, role: "manager" },
        requestId: `handoff-aviso-${input.conversationId}`,
      },
      {
        conversation_id: input.conversationId,
        type: "text",
        body,
        // A linha se DECLARA. Sem isto, no banco e na tela, este aviso é
        // indistinguível de uma fala do agente — e ele não é: é texto de
        // sistema, escrito em código, que sai no instante em que a IA se
        // retira. Quem audita a conversa depois precisa saber a diferença, e
        // quem escreve teste sobre este caminho também.
        metadata: { aviso_de_escalacao: true, handoff_reason: input.reason },
      },
    );
    return { avisado: true };
  } catch (err) {
    // PII fora do log: só o motivo da falha.
    const porque = err instanceof Error ? err.name : "erro_desconhecido";
    logger.warn("[handoff-orchestrator] aviso ao lead não saiu", {
      conversation_id: input.conversationId,
      error: err instanceof Error ? err.message.slice(0, 200) : String(err),
    });
    return { avisado: false, porque };
  }
}


/**
 * Qual frase o cliente lê. Parte do motivo gravado (`last_handoff_reason`) e só
 * o troca num caso: o motivo é o GENÉRICO ("outro" — clima ruim, baixa
 * confiança…) e a última coisa que o cliente escreveu COMEÇA com a palavra de
 * saída ("Parar não é daqui"). Aí a frase é a de suspeita de opt-out ("Entendi.
 * Vou parar de te enviar mensagens automáticas por aqui.") e não "passei seu
 * pedido para um atendente humano", que promete atendimento a quem acabou de
 * dizer que não quer mais mensagens. `pediu_humano` e `orcamento_de_ia` têm
 * frase própria e não são reavaliados.
 *
 * Leitura que falha devolve o motivo gravado: errar para o lado de como era antes.
 */
async function motivoDaFrase(
  admin: SupabaseClient,
  input: AvisoDoCrmInput,
): Promise<MotivoDoAviso> {
  const gravado = motivoDoAviso(input.reason);
  if (gravado !== "outro") return gravado;
  try {
    const { data } = await admin
      .from("messages")
      .select("body")
      .eq("organization_id", input.organizationId)
      .eq("conversation_id", input.conversationId)
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const ultima = (data as { body?: string | null } | null)?.body ?? null;
    return comecaComPalavraDeSaida(ultima) ? "suspeita_de_opt_out" : gravado;
  } catch {
    return gravado;
  }
}

/**
 * Quantos podem assumir agora, no vocabulário que o texto espera.
 *
 * Reusa `carregarRosterDeAtendimento` + `podeAssumirAgora` — o par supabase-js
 * que a rota do painel e a capacidade do agente já usam. Não é um terceiro
 * leitor: é o MESMO predicado (`isAttendantEligible`) que o motor lê por `pg` em
 * `quemPodeAssumirAgora`. Duas portas, uma régua.
 *
 * `null` quando a leitura falha — e `textoDoAviso` lê `null` como "não prometa
 * prazo", que é a direção certa do erro.
 */
async function quemPodeAssumir(
  admin: SupabaseClient,
  organizationId: string,
): Promise<QuemPodeAssumir | null> {
  try {
    const roster = await carregarRosterDeAtendimento(admin, organizationId);
    const agora = new Date();
    return {
      total: roster.length,
      disponiveis: roster.filter((a) => podeAssumirAgora(a, agora)).length,
    };
  } catch (err) {
    logger.warn("[handoff-orchestrator] disponibilidade não lida — aviso sem prazo", {
      organization_id: organizationId,
      error: err instanceof Error ? err.message.slice(0, 200) : String(err),
    });
    return null;
  }
}

/**
 * O cliente falou e ainda não foi respondido? `respostas` são as datas que
 * fecham a espera (última saída de gente, último aviso entregue). Empate de
 * relógio não é espera, e data ilegível também não (fail-closed).
 */
function esperandoResposta(entrada: string, respostas: (string | null)[]): boolean {
  const entradaEm = Date.parse(entrada);
  if (Number.isNaN(entradaEm)) return false;
  return respostas.every((data) => data === null || Number.isNaN(Date.parse(data)) || entradaEm > Date.parse(data));
}

/**
 * A conversa, nas perguntas das guardas 3 e 4. `indeterminado` (linha ausente
 * ou leitura que falhou) NÃO vira "sem espera": a guarda 3 não avisa e o
 * `porque` nomeia a leitura. `canal` é o `channel_session_id` da MESMA linha.
 */
type ConversaDoAviso =
  | { tipo: "ok"; entrada: string | null; respostaHumana: string | null; canal: string | null }
  | { tipo: "indeterminado" };

async function lerConversa(admin: SupabaseClient, input: AvisoDoCrmInput): Promise<ConversaDoAviso> {
  try {
    const { data, error } = await admin
      .from("conversations")
      .select("last_inbound_at, channel_session_id")
      .eq("organization_id", input.organizationId)
      .eq("id", input.conversationId)
      .maybeSingle();
    const c = data as { last_inbound_at?: string | null; channel_session_id?: string | null } | null;
    if (error || !c) {
      logger.warn("[handoff-orchestrator] conversa não lida — aviso não enviado", {
        conversation_id: input.conversationId,
        error: error?.message.slice(0, 200) ?? "conversa_ausente",
      });
      return { tipo: "indeterminado" };
    }
    const { data: respostas, error: erroDasRespostas } = await admin
      .from("messages")
      .select("created_at, type, metadata")
      .eq("organization_id", input.organizationId)
      .eq("conversation_id", input.conversationId)
      .eq("direction", "outbound")
      .in("sent_via", [...SENT_VIA_DA_EQUIPE])
      .order("created_at", { ascending: false })
      .limit(10);
    if (erroDasRespostas) {
      logger.warn("[handoff-orchestrator] resposta humana não lida — aviso não enviado", {
        conversation_id: input.conversationId,
        error: erroDasRespostas.message.slice(0, 200),
      });
      return { tipo: "indeterminado" };
    }
    return {
      tipo: "ok",
      entrada: c.last_inbound_at ?? null,
      // O eco do NOSSO envio (inclusive da IA) que a ingestão gravou como
      // `external_device` não é gente: marcado com `MARCA_DE_ECO_NOSSO`, como na
      // régua da equipe (`fala-da-equipe.ts`) e no cron `handoff-devolucao`.
      // ponytail: 10 linhas, como o cron; dez ecos seguidos leem "sem resposta"
      // e o aviso sai — o lado seguro. Reação, aviso de sistema e histórico
      // importado também não são resposta (a mesma exclusão da 0461): um 👍 da
      // equipe pelo app não cala o aviso.
      respostaHumana:
        ((respostas ?? []) as { created_at: string; type?: string | null; metadata?: Record<string, unknown> | null }[]).find(
          (m) =>
            m.metadata?.[MARCA_DE_ECO_NOSSO] !== true &&
            m.type !== "reaction" &&
            m.type !== "system" &&
            String(m.metadata?.importada_do_historico ?? "") !== "true",
        )?.created_at ?? null,
      canal: c.channel_session_id || null,
    };
  } catch (err) {
    logger.warn("[handoff-orchestrator] conversa não lida — aviso não enviado", {
      conversation_id: input.conversationId,
      error: err instanceof Error ? err.message.slice(0, 200) : String(err),
    });
    return { tipo: "indeterminado" };
  }
}
