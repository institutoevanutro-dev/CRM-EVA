/**
 * ATENDIMENTO MANUAL PELO CANAL — o dono pegou o celular e respondeu o cliente
 * direto no WhatsApp (ou por outra plataforma ligada à mesma conta). A IA para
 * NESSA conversa, para não responder junto — e volta sozinha quando o prazo
 * vence.
 *
 * ## Por que existe
 *
 * `app/api/v1/messages/_handler.ts` (composer) já silencia o bot quando o ATOR é
 * uma pessoa — mas por uma janela deslizante de 5 min. O envio feito do celular
 * do operador NÃO passa por ali: ele entra pela ingestão de saída do canal (o
 * caminho `fromMe` do webhook, mensagem enviada fora do CRM) e era gravado como
 * histórico sem tocar em trava nenhuma. Resultado: a IA continuava respondendo
 * por cima de quem estava atendendo à mão.
 *
 * A lacuna foi medida em produção (tenant YADEA): um humano negociou preço e
 * pagamento de peça direto no WhatsApp, e a IA, sem saber disso, se meteu de
 * volta na conversa afirmando que "os dados do PIX estão sendo confirmados" —
 * algo que ela não tem nenhuma ferramenta para saber.
 *
 * ## O prazo: um ajuste da organização, padrão 5 minutos
 *
 * O silêncio EXPIRA sozinho. Não é `'infinity'`: `'infinity'` é o handoff
 * FORMAL, aquele em que alguém clicou "assumir" na tela e assumiu junto a
 * responsabilidade de devolver. Aqui ninguém clicou em nada — a pessoa só
 * respondeu uma mensagem pelo celular. Silêncio durável nesse gesto significa
 * que um "oi" do próprio dono testando o número desliga o atendimento
 * automático daquela conversa para sempre, e ninguém fica sabendo: a conversa
 * some do robô sem aparecer para nenhum humano.
 *
 * O prazo já foi constante (60 min, depois 5) e virou AJUSTE em 2026-10-10,
 * por decisão do dono do produto: cada organização escolhe, de 5 minutos a 24
 * horas, em Configurações › Distribuição de atendimento. O valor mora em
 * `organizations.settings.atendimento.pausa_ia_resposta_humana_min` e é lido
 * por `lib/escalacao/pausa-por-resposta-humana.ts`, o MESMO resolvedor que o
 * composer (`app/api/v1/messages/_handler.ts`) usa: responder pelo celular e
 * responder pela tela valem o mesmo tempo, sempre.
 *
 * O PADRÃO segue 5 minutos, e não 60, porque o prazo longo pressupõe uma
 * operação em que responder pelo celular é a EXCEÇÃO. Onde ele é a REGRA —
 * recepção que atende pelo aparelho o dia inteiro — 60 minutos não é uma rede,
 * é um desligamento: medido numa clínica em 2026-09-24, as 13 conversas do dia
 * estavam TODAS silenciadas, cada uma até exatamente uma hora depois da última
 * fala humana, e o agente não pegou uma única conversa. O prazo renovava antes
 * de vencer. Quem aumenta o ajuste escolhe isso sabendo; quem não mexe não
 * herda.
 *
 * Com o padrão, um atendimento humano longo volta a ter a IA por perto depois
 * do quinto minuto. Quem atende demorado aumenta o ajuste ou usa o handoff
 * FORMAL (botão "assumir"), que é `'infinity'` e não vence.
 *
 * A leitura do ajuste nunca derruba a pausa: falhou, vale o padrão.
 *
 * ## Cada mensagem nova do humano RENOVA o prazo
 *
 * O relógio conta a partir da ÚLTIMA fala humana, não da primeira. Sem isso, um
 * atendimento de uma hora e meia veria a IA voltar a falar no meio — que é o
 * pior desfecho possível, porque é justamente quando há uma pessoa na conversa.
 * Na prática: cada chamada propõe `agora + PRAZO` e grava se isso for MAIS
 * TARDE que o silêncio em vigor.
 *
 * ## O que NUNCA encurta
 *
 * Um silêncio maior já em vigor fica: handoff formal (`'infinity'`, que
 * `normalizarInstante` devolve como `Infinity`) e qualquer janela mais longa
 * que a nossa. A pausa por resposta manual é o silêncio mais FRACO da casa —
 * ela estende, nunca regride.
 *
 * ## O que grava, e o que NÃO grava
 *
 *   - `bot_silenced_until = agora + a pausa da organização`
 *   - `last_handoff_at` / `last_handoff_reason` — rastro visível de que uma
 *     pessoa assumiu por fora.
 *
 * **NÃO toca `contacts.ai_authorized_at`.** A origem/autorização do lead é
 * estado SEPARADO (elegibilidade), não handoff. Uma resposta manual pausa a
 * conversa; não apaga que o lead veio do Respondi. Quando o prazo vence, a
 * autorização ainda está lá.
 *
 * **NÃO toca `contacts.force_human`** (trava do CONTATO inteiro — pausar uma
 * conversa não é bloquear o cliente) nem `assignee_kind` (exige um
 * `assigned_to_user_id`, e o celular do dono não é necessariamente um usuário do
 * CRM) nem `status` (mandar para `pending` diria "na fila esperando atendente",
 * o oposto de "estou atendendo").
 *
 * Fire-and-forget: a ingestão da mensagem do cliente não pode cair porque a
 * pausa falhou.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { normalizarInstante } from "@/lib/ai/elegibilidade/gate";
import { PAUSA_PADRAO_MIN, carregarPrazoDaPausa } from "./pausa-por-resposta-humana";

/**
 * O PADRÃO da pausa, para quem não escolheu outro valor na tela. O prazo em
 * vigor é o da organização (`carregarPrazoDaPausa`): minutos, ou o fim do
 * dia seguinte quando `atendimento.ia_volta_apos_equipe` está ligado.
 */
export const PRAZO_DO_SILENCIO_MS = PAUSA_PADRAO_MIN * 60 * 1000;

/** Motivo gravado quando uma pessoa responde pelo canal, fora do CRM. */
export const MOTIVO_ATENDIMENTO_MANUAL = "Atendimento manual pelo canal (resposta fora do CRM)";

/**
 * Motivo gravado quando o operador manda `#off` do celular
 * (`lib/escalacao/comando-de-canal.ts`). Separado do de cima: a trilha distingue
 * "alguém respondeu à mão" de "alguém desligou o automático com o comando".
 */
export const MOTIVO_COMANDO_OFF = "Comando #off enviado pelo celular";

/**
 * A marca de devolução ao automático (`metadata.ia_retomada.em`, gravada por
 * toda devolução — `lib/escalacao/retomada.ts`), como caminho do PostgREST.
 */
const CAMINHO_DA_RETOMADA = "metadata->ia_retomada->>em";
const COLUNAS_DA_LEITURA = `id, bot_silenced_until, retomada_em:${CAMINHO_DA_RETOMADA}`;
type LinhaDaPausa = { bot_silenced_until: string | null; retomada_em?: string | null };

/**
 * O silêncio lido, em ms. Instante ilegível vira "sem silêncio" — a leitura
 * conservadora seria não pausar, e ela deixaria a IA falando por cima do
 * humano, que é o defeito que este módulo existe para não ter.
 */
function instanteDoSilencioMs(valor: string | null): number {
  const s = normalizarInstante(valor);
  return s === null ? Number.NEGATIVE_INFINITY : s instanceof Date ? s.getTime() : s;
}

export interface PausaPorAtendimentoManualInput {
  organizationId: string;
  conversationId: string;
  /** Rótulo da origem do evento, só para log (o adapter que chamou se identifica). */
  canal?: string;
  /** Texto gravado em `last_handoff_reason`. Default = `MOTIVO_ATENDIMENTO_MANUAL`. */
  motivo?: string;
  /**
   * `true` grava `'infinity'` (só `#on` pelo celular ou "devolver ao automático"
   * na tela religam) em vez do prazo. Só vale para o agente que ligou "Comandos
   * pelo celular" (`ai_agents.config.aceita_comandos_celular`): sem o `#on` à
   * mão, silêncio durável por um "oi" no celular seria a conversa morta descrita
   * acima.
   */
  duravel?: boolean;
  /**
   * O instante da fala humana. INJETADO para o teste não depender do relógio
   * real: o `now()` do banco e o `Date.now()` do processo são dois relógios, e
   * comparar um com o outro produz falha intermitente. Default = agora.
   */
  agora?: Date;
}

/**
 * Pausa a IA numa conversa porque uma pessoa respondeu por fora do CRM, pelo
 * prazo da organização (padrão `PRAZO_DO_SILENCIO_MS`) a contar de `agora`. Devolve `true` se gravou (pausa
 * nova ou prazo renovado), `false` se havia silêncio mais longo em vigor ou se
 * falhou.
 */
export async function pausarIaPorAtendimentoManual(
  admin: SupabaseClient,
  input: PausaPorAtendimentoManualInput,
): Promise<boolean> {
  const agora = input.agora ?? new Date();
  const motivo = input.motivo ?? MOTIVO_ATENDIMENTO_MANUAL;

  try {
    // As duas leituras em paralelo: o ajuste não acrescenta ida e volta em série
    // ao caminho da ingestão, e a dele nunca falha (cai no padrão).
    const [proposto, { data: atual, error: readErr }] = await Promise.all([
      input.duravel
        ? Promise.resolve(null)
        : carregarPrazoDaPausa(admin, input.organizationId, agora, (detail) =>
            logger.warn("[atendimento-manual] ajuste da pausa ilegível — usando o padrão", {
              organization_id: input.organizationId,
              detail,
            }),
          ),
      admin
        .from("conversations")
        .select(COLUNAS_DA_LEITURA)
        .eq("organization_id", input.organizationId)
        .eq("id", input.conversationId)
        .maybeSingle(),
    ]);

    if (readErr) {
      logger.warn("[atendimento-manual] leitura da conversa falhou — IA não pausada", {
        organization_id: input.organizationId,
        conversation_id: input.conversationId,
        detail: readErr.message.slice(0, 160),
      });
      return false;
    }
    if (atual == null) return false;

    // NUNCA encurta um silêncio maior já em vigor. `Infinity` (handoff formal)
    // vence qualquer prazo finito; uma janela mais longa que a nossa também.
    const lida = atual as LinhaDaPausa;
    // `null` = pausa DURÁVEL: proposta infinita, gravada como `'infinity'`.
    const propostoMs = proposto === null ? Number.POSITIVE_INFINITY : proposto.getTime();
    const gravado = proposto === null ? "infinity" : proposto.toISOString();
    const log = { organization_id: input.organizationId, conversation_id: input.conversationId };
    if (instanteDoSilencioMs(lida.bot_silenced_until) >= propostoMs) {
      logger.info("[atendimento-manual] pausa não gravada — silêncio maior já em vigor", {
        ...log,
        motivo: "silencio_maior_em_vigor",
      });
      return false;
    }

    // A LINHA VOLTA (#534 do original). Um UPDATE pode devolver `error: null` sem
    // ter tocado em nada (corrida com um DELETE entre a leitura acima e esta
    // escrita). Sem ler de volta, a função dizia "pausei" com o banco intacto, e a
    // IA voltava a falar por cima de quem atende. `select("id")` torna a pausa
    // OBSERVÁVEL: sem linha afetada, não houve pausa.
    //
    // E a escrita é CONDICIONAL ao estado lido (portado do original, PRs #5964
    // e #5981). Entre a leitura e esta escrita há idas ao banco, e no meio:
    //  - outro caminho pode gravar uma pausa SEM PRAZO (`'infinity'` de uma
    //    integração por token, de um "Assumir"): só gravamos se o silêncio ATUAL
    //    ainda for nulo ou menor que o nosso. `'infinity'` do nosso lado não leva
    //    esse filtro — nada é maior que ele;
    //  - alguém pode clicar em "Devolver": a devolução grava `bot_silenced_until
    //    = null` (passaria pelo `is.null`) e uma marca nova em
    //    `metadata.ia_retomada.em`. Só gravamos se a marca ainda for a que
    //    lemos — a devolução é a decisão humana mais nova, e vale também contra
    //    o `'infinity'`.
    // `last_handoff_at`/`last_handoff_reason` andam junto com o silêncio: quando
    // a pausa em vigor é de outro caminho, o motivo dela também não é nosso.
    const escrever = (retomadaLida: string | null) => {
      let escrita = admin
        .from("conversations")
        .update({
          bot_silenced_until: gravado,
          last_handoff_at: agora.toISOString(),
          last_handoff_reason: motivo,
        })
        .eq("organization_id", input.organizationId)
        .eq("id", input.conversationId);
      if (gravado !== "infinity") {
        escrita = escrita.or(`bot_silenced_until.is.null,bot_silenced_until.lt."${gravado}"`);
      }
      escrita =
        retomadaLida === null
          ? escrita.is(CAMINHO_DA_RETOMADA, null)
          : escrita.eq(CAMINHO_DA_RETOMADA, retomadaLida);
      return escrita.select("id");
    };

    const primeira = await escrever(lida.retomada_em ?? null);
    if (primeira.error) {
      logger.warn("[atendimento-manual] pausa da IA não gravada", {
        ...log,
        detail: primeira.error.message.slice(0, 160),
      });
      return false;
    }

    // Zero linhas tem DOIS motivos, que pedem tratamentos opostos (PR #4296 do
    // original): CORRIDA (a linha existe, a escrita não pegou — repetir UMA vez
    // resolve) e CONVERSA INEXISTENTE (repetir nunca resolve). RELER separa os
    // dois. Nunca um laço: no máximo duas escritas.
    if ((primeira.data?.length ?? 0) === 0) {
      logger.warn("[atendimento-manual] pausa da IA não gravada — nenhuma linha afetada; relendo", {
        ...log,
        rows: 0,
      });
      const { data: relida, error: relErr } = await admin
        .from("conversations")
        .select(COLUNAS_DA_LEITURA)
        .eq("organization_id", input.organizationId)
        .eq("id", input.conversationId)
        .maybeSingle();
      if (relErr || relida == null) {
        logger.error("[atendimento-manual] PAUSA NÃO GARANTIDA — IA pode responder por cima do atendente", {
          ...log,
          canal: input.canal ?? "desconhecido",
          motivo: relErr ? "leitura_falhou" : "conversa_inexistente",
        });
        return false;
      }
      // A releitura passa pela MESMA guarda antes de repetir: zero linhas pode
      // ser alguém que devolveu a conversa ou gravou um silêncio maior no meio.
      const r = relida as LinhaDaPausa;
      if ((r.retomada_em ?? null) !== (lida.retomada_em ?? null)) {
        logger.info("[atendimento-manual] pausa não gravada — a conversa foi devolvida ao automático no meio", {
          ...log,
          motivo: "devolvida_no_meio",
        });
        return false;
      }
      if (instanteDoSilencioMs(r.bot_silenced_until) >= propostoMs) {
        logger.info("[atendimento-manual] pausa não repetida — o silêncio mudou entre a leitura e a escrita", {
          ...log,
          motivo: "silencio_mudou_no_meio",
        });
        return false;
      }
      const segunda = await escrever(r.retomada_em ?? null);
      if (segunda.error || (segunda.data?.length ?? 0) === 0) {
        logger.error("[atendimento-manual] PAUSA NÃO GARANTIDA — IA pode responder por cima do atendente", {
          ...log,
          canal: input.canal ?? "desconhecido",
          motivo: segunda.error ? "escrita_falhou" : "corrida_persistente",
          tentativas: 2,
        });
        return false;
      }
    }

    logger.info("[atendimento-manual] IA pausada — pessoa respondeu pelo canal", {
      organization_id: input.organizationId,
      conversation_id: input.conversationId,
      canal: input.canal ?? "desconhecido",
      silenciada_ate: gravado,
      motivo,
    });
    return true;
  } catch (err) {
    logger.warn("[atendimento-manual] pausa da IA lançou", {
      organization_id: input.organizationId,
      conversation_id: input.conversationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
    return false;
  }
}

/**
 * Pausa DURÁVEL (`'infinity'`) — o `#off` do celular, e a resposta manual de quem
 * ligou "Comandos pelo celular". A regra é a mesma de cima; só o prazo muda.
 */
export async function pausarIaDuravelmente(
  admin: SupabaseClient,
  input: Omit<PausaPorAtendimentoManualInput, "duravel">,
): Promise<boolean> {
  return pausarIaPorAtendimentoManual(admin, { ...input, duravel: true });
}
