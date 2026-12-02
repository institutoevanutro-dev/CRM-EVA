/**
 * In-process MCP-tool bridge for the agent runtime (S-13.08).
 *
 * The agent runtime does NOT round-trip through `/api/mcp`; instead it pulls
 * tool definitions from the same catalog (`lib/mcp/tools/index.ts`) and wraps
 * each as an AI SDK `Tool`. Audit, role/scope checks, and PII redaction stay
 * identical because we reuse `auditMcpToolCall` and `ensureRole/ensureScope`.
 *
 * The handoff tool (`crm_request_human_handoff`) is special: when the agent
 * calls it, the runtime needs to know mid-flight so it can short-circuit the
 * loop. We wrap that tool's execute to publish a one-shot signal via
 * `runtimeHandoffSignal`, which `runAgent` checks after each step.
 */
import { tool, type Tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

import { auditMcpToolCall } from "@/lib/mcp/audit";
import { McpAuthError, ensureRole, ensureScope } from "@/lib/mcp/auth";
import type { McpAuthResult } from "@/lib/mcp/auth";
import { logger } from "@/lib/logger";
import { allTools, getToolByName } from "@/lib/mcp/tools";
import { catalogEntry } from "@/lib/mcp/tools/catalog";
import { higienizarUuidsDeAterro } from "@/lib/mcp/uuid-de-aterro";
import { recusaDeCapacidadeParaOModelo } from "@/lib/mcp/recusa-para-o-modelo";
import type { McpContext, McpToolDefinition } from "@/lib/mcp/types";
import { resolveActiveLeadForContact, type LeadCandidate } from "@/lib/leads/active-lead";
import { podeChamarFerramenta, recusaParaOModelo } from "@/lib/leads/escopo-de-funil";
import { escritaCabeNoTurno } from "./escopo-das-escritas";
import {
  chaveDaEscritaDoNegocio,
  criarFilaDeEscritasDoNegocio,
  EscritaDoNegocioSemDesfechoError,
  PRAZO_ESCRITA_NEGOCIO_MS,
} from "./escritas-do-negocio";
import { guardServiceEffect } from "@/lib/atendimento/fronteira-server";

export interface RuntimeHandoffSignal {
  triggered: boolean;
  reason?: string;
  urgency?: string;
}

export interface PickToolsInput {
  supabase: SupabaseClient;
  ctx: McpContext;
  auth: McpAuthResult;
  toolIds: string[];
  handoffToolEnabled: boolean;
  /**
   * Funis em que ESTE agente pode escrever (`ai_agent_versions.pipeline_ids`).
   *
   * `?? []` no chamador, e vazio significa NENHUM: o clone que ainda não aplicou
   * a migration 0125 nasce fechado, pela mesma razão de `operator_tool_ids` — a
   * direção segura é agir de menos.
   */
  pipelineIds?: readonly string[];
  /** Mutable signal — runtime checks after each step. */
  handoffSignal: RuntimeHandoffSignal;
  /**
   * O CONTATO que este turno atende, quando o turno é de uma conversa.
   *
   * No motor do agente, "lead" é o CONTATO (`job.contact_id`), e é esse id que o
   * modelo vê rotulado como lead. As ferramentas do catálogo chamam de
   * `lead_id` o NEGÓCIO (`crm_leads.id`). Medido em produção (no projeto
   * original): o assistente fechou um pedido e chamou `crm_update_lead` duas
   * vezes com o id do contato — as duas recusadas. Com o contato do turno à
   * mão, esse id é traduzido para o negócio aberto dele, e toda escrita por
   * `lead_id` é conferida contra os negócios DESTE contato.
   *
   * Contexto de CONFIANÇA: nasce de quem monta o turno (`job.contact_id`),
   * nunca dos argumentos da tool. Ausente fora de uma conversa (rota HTTP, MCP
   * externo, automação) — e a ausência é o que mantém esses caminhos intactos.
   */
  contatoDoTurno?: string;
}

/**
 * `lead_id` que é o id do CONTATO do turno → o negócio ABERTO desse contato.
 *
 * Só o contato do turno, e só quando o negócio aberto é um só: com dois
 * abertos a escolha não é do runtime e o id segue como veio, para a recusa de
 * sempre. Quem recusa é o guarda abaixo, não `resolveActiveLeadForContact` —
 * ela só chama de ambíguo o EMPATE de atividade; fora dele, escolhe o mais
 * recente, e uma escrita (valor, ganho/perdido) cairia num cartão por palpite.
 * Falha de leitura também devolve o id intacto.
 */
export async function leadIdDoContatoDoTurno(
  supabase: SupabaseClient,
  organizationId: string,
  contatoDoTurno: string | undefined,
  leadId: unknown,
): Promise<string | null> {
  if (!contatoDoTurno || leadId !== contatoDoTurno) return null;
  const { data, error } = await supabase
    .from("crm_leads")
    .select("id, organization_id, pipeline_id, status, last_activity_at, created_at")
    .eq("organization_id", organizationId)
    .eq("contact_id", contatoDoTurno);
  if (error) return null;
  const candidatos = (data ?? []) as LeadCandidate[];
  if (candidatos.filter((l) => l.status === "open").length !== 1) return null;
  const r = resolveActiveLeadForContact(candidatos);
  return r.routed ? r.leadId : null;
}

/**
 * Uma ESCRITA do agente numa conversa só mira um negócio DO CONTATO desta
 * conversa.
 *
 * `leadIdDoContatoDoTurno`, logo acima, conserta a confusão contato × negócio.
 * Ficavam dois casos de fora, e o segundo é o que faz dano calado:
 *
 *  1. o id INVENTADO: o escopo de funil recusa, e a resposta do cliente se
 *     perde;
 *  2. o id REAL de OUTRO paciente, no mesmo funil. O escopo aprova (o funil é
 *     do agente), a escrita acontece, a auditoria grava sucesso — e o dado de
 *     um paciente vai para a ficha de outro, sem erro para ninguém investigar.
 *
 * A regra segue a de `leadIdDoContatoDoTurno`: o runtime não escolhe por
 * palpite. Um negócio deste contato segue como veio; fora dele, só se troca
 * quando o contato tem UM negócio aberto; com nenhum ou vários, recusa com o
 * motivo, em texto, para o modelo seguir a conversa.
 */
export async function negocioDaEscritaDoTurno(
  supabase: SupabaseClient,
  organizationId: string,
  contatoDoTurno: string,
  leadId: string,
): Promise<
  | { ok: true; leadId: string; trocado: boolean }
  | { ok: false; motivo: "indisponivel" | "sem_negocio" | "negocio_ambiguo"; mensagem: string }
> {
  const { data, error } = await supabase
    .from("crm_leads")
    .select("id, status")
    .eq("organization_id", organizationId)
    .eq("contact_id", contatoDoTurno);
  if (error) {
    // Falha de leitura nunca vira "não é seu negócio": o modelo leria como
    // veredito e pararia de tentar. Mesma disciplina do escopo de funil.
    return {
      ok: false,
      motivo: "indisponivel",
      mensagem: "não consegui conferir o negócio desta conversa agora; tente de novo.",
    };
  }
  const negocios = (data ?? []) as Array<{ id: string; status: string }>;
  if (negocios.some((n) => n.id === leadId)) return { ok: true, leadId, trocado: false };
  const abertos = negocios.filter((n) => n.status === "open");
  if (abertos.length === 1) return { ok: true, leadId: abertos[0]!.id, trocado: true };
  if (abertos.length === 0) {
    return {
      ok: false,
      motivo: "sem_negocio",
      mensagem: "esta pessoa ainda não tem um negócio aberto — siga a conversa normalmente.",
    };
  }
  return {
    ok: false,
    motivo: "negocio_ambiguo",
    mensagem:
      "esta pessoa tem mais de um negócio aberto e o id enviado não é de nenhum deles — " +
      "siga a conversa e deixe que alguém da equipe registre.",
  };
}

const HANDOFF_TOOL_NAME = "crm_request_human_handoff";

function shapeToZodObject(shape: Record<string, z.ZodTypeAny>): z.ZodTypeAny {
  // The MCP tool inputSchema is a Zod *raw shape* (object of zod types).
  return z.object(shape);
}

function wrapMcpTool(
  def: McpToolDefinition,
  input: PickToolsInput,
  executarEscrita: ReturnType<typeof criarFilaDeEscritasDoNegocio>,
): Tool {
  const inputSchema = shapeToZodObject(def.inputSchema as Record<string, z.ZodTypeAny>);

  return tool({
    description: def.description,
    inputSchema,
    execute: async (args: unknown) => {
      const startedAt = Date.now();
      // ── O UUID QUE O MODELO INVENTA PARA "NÃO SEI" ────────────────────────
      //
      // Aqui, na fronteira, e não em cada handler. Medido em produção: um
      // agente mandou `owner_user_id: "00000000-…"` num campo OPCIONAL, o
      // `?? tipo.default_owner_user_id` do outro lado não caiu no default
      // porque o valor não era `undefined`, e a agenda de um usuário que não
      // existe voltou vazia. A paciente ficou sem consulta e a chamada está no
      // audit com `success: true` — não havia erro para investigar.
      //
      // O catálogo tem 28 campos de uuid que aceitam ausência, e todos vazavam
      // a mesma sentinela. Consertar por handler seria consertar por instância:
      // o 29º nasceria fora. Ver `lib/mcp/uuid-de-aterro.ts`.
      const higiene = higienizarUuidsDeAterro(
        def.inputSchema as Record<string, z.ZodTypeAny>,
        (args ?? {}) as Record<string, unknown>,
      );
      const argsRecord = higiene.limpos;
      // Só ESCRITA traduz. Na leitura, o handler trata `lead_id` igual ao
      // contato do turno como o CONTATO (`crm_list_appointments` e irmãs):
      // trocado aqui pelo negócio aberto, a agenda saía filtrada pelos vínculos
      // desse negócio, e a consulta marcada sem vínculo sumia — a IA dizia ao
      // paciente que ele não tinha nada marcado.
      if (def.category !== "read" && "lead_id" in argsRecord) {
        const traduzido = await leadIdDoContatoDoTurno(
          input.supabase,
          input.ctx.organizationId,
          input.contatoDoTurno,
          argsRecord.lead_id,
        );
        if (traduzido) {
          logger.info("lead_id era o contato do turno — traduzido para o negócio aberto", {
            tool: def.name,
          });
          argsRecord.lead_id = traduzido;
        }
      }
      if (higiene.descartados.length > 0) {
        // Não é cosmético: sem esta linha o defeito passa a se curar em
        // silêncio e ninguém descobre que um modelo faz isso o tempo todo.
        logger.info("uuid de aterro descartado do payload da tool", {
          tool: def.name,
          campos: higiene.descartados.join(","),
        });
      }
      try {
        ensureScope(input.auth.scopes, def.requiresScope);
        ensureRole(input.auth.role, def.requiresRole);

        // ── DE QUEM É O REGISTRO QUE ESTA ESCRITA ALCANÇA — do contato do turno
        //
        // `write` E `handoff`: a passagem também age sobre uma conversa. A regra
        // e o mapa campo → dono moram em `escopo-das-escritas.ts`; o `lead_id`
        // segue com a guarda logo abaixo. Sem contato do turno, nada muda.
        if (input.contatoDoTurno && def.category !== "read") {
          const escopo = await escritaCabeNoTurno(
            input.supabase,
            input.ctx.organizationId,
            input.contatoDoTurno,
            def.name,
            argsRecord,
          );
          if (!escopo.permitido) {
            void auditMcpToolCall({
              ctx: input.ctx,
              toolName: def.name,
              args: argsRecord,
              durationMs: Date.now() - startedAt,
              success: false,
              errorMessage: `contato_da_conversa:${escopo.motivo}`,
            });
            return escopo;
          }
        }

        // ── DE QUE NEGÓCIO É ESTA ESCRITA — do contato da conversa ──────────
        //
        // Só ESCRITA (`write` e `handoff`): `crm_list_followups`, `crm_list_appointments` e irmãs têm
        // `lead_id` e são leituras; trocar ali faria o modelo perguntar por um
        // negócio e receber outro. Só com contato do turno — que o turno de
        // atendimento E o do Operador recebem (`operator-turn.ts` passa
        // `contactId`); a rota HTTP e as automações seguem com o `lead_id` de
        // quem chamou. Antes do escopo, para o escopo julgar o negócio que de
        // fato vai ser escrito.
        if (
          input.contatoDoTurno &&
          def.category !== "read" &&
          typeof argsRecord.lead_id === "string"
        ) {
          const alvo = await negocioDaEscritaDoTurno(
            input.supabase,
            input.ctx.organizationId,
            input.contatoDoTurno,
            argsRecord.lead_id,
          );
          // `lead_id` OPCIONAL com o `contact_id` ao lado (`crm_schedule_followup`):
          // sem negócio a trocar, a escrita segue pelo contato, como se o modelo
          // tivesse mandado só ele — recusar perdia o retorno prometido ao
          // paciente. O `contact_id` já foi conferido acima: é o do turno.
          const peloContato =
            !alvo.ok &&
            alvo.motivo !== "indisponivel" &&
            typeof argsRecord.contact_id === "string" &&
            (def.inputSchema as Record<string, z.ZodTypeAny>).lead_id?.safeParse(undefined).success === true;
          if (peloContato) {
            logger.info("lead_id fora do contato do turno — segue pelo contato", { tool: def.name });
            delete argsRecord.lead_id;
          } else if (!alvo.ok) {
            void auditMcpToolCall({
              ctx: input.ctx,
              toolName: def.name,
              args: argsRecord,
              durationMs: Date.now() - startedAt,
              success: false,
              errorMessage: `negocio_da_conversa:${alvo.motivo}`,
            });
            return { permitido: false, motivo: alvo.motivo, mensagem: alvo.mensagem };
          } else if (alvo.trocado) {
            // Não é cosmético: é a única forma de saber que o modelo chuta, e
            // com que frequência.
            logger.info("lead_id fora do contato do turno — trocado pelo negócio aberto dele", {
              tool: def.name,
            });
            argsRecord.lead_id = alvo.leadId;
          }
        }

        // ── ESCOPO DE FUNIL (spec 17 passo 3) ────────────────────────────────
        //
        // Aqui, e não dentro de cada handler: `moveLeadHandler` e irmãos servem
        // o agente, a rota HTTP sob sessão E as automações. Um gate lá dentro
        // cobraria de uma regra de automação cujo funil foi escolhido por um
        // humano de propósito, e de um atendente fazendo o trabalho dele.
        //
        // Este ponto sabe que quem age é o AGENTE — é o que torna a restrição
        // aplicável sem atingir quem não deve ser atingido.
        const veredito = await podeChamarFerramenta({
          ferramenta: def.name,
          argumentos: argsRecord,
          escopo: input.pipelineIds,
          ehEscrita: def.category === "write",
          resolvePipelineDoLead: async (leadId) => {
            const { data, error } = await input.supabase
              .from("crm_leads")
              .select("pipeline_id")
              .eq("organization_id", input.ctx.organizationId)
              .eq("id", leadId)
              .maybeSingle();
            // `throw` e não `null`: erro de consulta precisa virar
            // `indisponivel` lá dentro, nunca "fora do escopo". Traduzir falha
            // de banco em recusa de permissão ensinaria ao modelo que o card
            // não é dele, e ele pararia de tentar para sempre.
            if (error) throw new Error(error.message);
            return (data as { pipeline_id: string } | null)?.pipeline_id ?? null;
          },
          /**
           * O negócio ABERTO de um contato — para `funil_vem_do_contato`.
           *
           * A agenda opera por CONTATO (quem é atendido), não por lead. Sem este
           * resolvedor, `crm_book_appointment` só poderia ser `sem_funil` e o escopo
           * não valeria para ela em caso nenhum.
           *
           * ⚠️ A DECISÃO de qual negócio é do contato NÃO nasce aqui: é de
           * `resolveActiveLeadForContact`, a MESMA que o roteamento de atividade usa.
           * Reimplementar "qual negócio da pessoa está em jogo" faria o escopo e a
           * timeline discordarem sobre o mesmo cliente.
           */
          resolveLeadDoContato: async (contactId) => {
            const { data, error } = await input.supabase
              .from("crm_leads")
              .select("id, organization_id, pipeline_id, status, last_activity_at, created_at")
              .eq("organization_id", input.ctx.organizationId)
              .eq("contact_id", contactId);
            // `throw` e não desfecho: erro de consulta vira `indisponivel` lá dentro,
            // nunca "fora do escopo" — a mesma razão do irmão acima.
            if (error) throw new Error(error.message);

            const r = resolveActiveLeadForContact((data ?? []) as LeadCandidate[]);
            if (r.routed) return { tipo: "lead" as const, leadId: r.leadId };
            return r.reason === "ambiguous_open_leads"
              ? { tipo: "ambiguo" as const, quantos: r.candidateIds.length }
              : { tipo: "sem_lead" as const };
          },
        });

        if (!veredito.permitido) {
          const explicacao = recusaParaOModelo(veredito) ?? "ação não permitida.";
          void auditMcpToolCall({
            ctx: input.ctx,
            toolName: def.name,
            args: argsRecord,
            durationMs: Date.now() - startedAt,
            success: false,
            errorMessage: `escopo_de_funil:${veredito.motivo}`,
          });
          // Devolve TEXTO em vez de lançar: o modelo lê, entende por que foi
          // recusado e segue a conversa. Uma exceção viraria erro de execução e
          // o turno morreria — para o cliente, o assistente teria emudecido.
          return { permitido: false, motivo: veredito.motivo, mensagem: explicacao };
        }

        // O contato do turno como CONTEXTO ao lado de `ctx.organizationId`, e
        // não como argumento que o modelo escreve: é o handler que precisa
        // saber com quem a conversa está, e quem sabe é o runtime. Injetado
        // aqui, no único ponto que tem `input`, para valer para todo chamador
        // de `pickToolsFromMcp` — quem não tem contato de turno (rota HTTP,
        // MCP externo, agente sem conversa) continua com o ctx de antes.
        //
        // ESCRITAS NO MESMO NEGÓCIO, UMA DE CADA VEZ (porte do upstream #2540).
        // O modelo pede duas ferramentas no mesmo passo e o SDK as roda juntas:
        // editar e mover o mesmo card disputavam o `updated_at`, e a segunda era
        // recusada como conflito. A fila é por organização + negócio, DEPOIS da
        // tradução contato -> negócio, e espera o handler inteiro (inclusive a
        // atividade, que troca o `updated_at`). Leitura e outro negócio seguem
        // em paralelo. A trava otimista continua recusando edição de pessoa.
        const result = await executarEscrita(
          chaveDaEscritaDoNegocio(input.ctx.organizationId, def, argsRecord),
          async () => {
            // A escrita pode ter esperado na fila: a guarda de antes da chamada
            // não autoriza começar o handler depois disso.
            if (def.category === "write") await guardServiceEffect();
            return def.handler(
              argsRecord as never,
              input.contatoDoTurno ? { ...input.ctx, contatoDoTurno: input.contatoDoTurno } : input.ctx,
            );
          },
        );

        // Capture handoff signal so the runtime can short-circuit the loop.
        if (def.name === HANDOFF_TOOL_NAME) {
          input.handoffSignal.triggered = true;
          input.handoffSignal.reason = String(argsRecord.reason ?? "requested_human");
          input.handoffSignal.urgency = String(argsRecord.urgency ?? "normal");
        }

        // Recusa devolvida PELO HANDLER também não é sucesso: a ficha de outro
        // paciente recusada em `crm_get_contact` (e irmãs) volta no mesmo
        // formato da recusa de escrita acima, e entra no audit como ela —
        // `success: false` e o motivo em `error` —, senão a recusa some
        // contada como acerto.
        const recusa = recusaDoHandler(result);
        if (recusa !== null) {
          void auditMcpToolCall({
            ctx: input.ctx,
            toolName: def.name,
            args: argsRecord,
            durationMs: Date.now() - startedAt,
            success: false,
            errorMessage: `contato_da_conversa:${recusa}`,
          });
          return result;
        }

        void auditMcpToolCall({
          ctx: input.ctx,
          toolName: def.name,
          args: argsRecord,
          durationMs: Date.now() - startedAt,
          success: true,
        });
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "unknown_error";
        void auditMcpToolCall({
          ctx: input.ctx,
          toolName: def.name,
          args: argsRecord,
          durationMs: Date.now() - startedAt,
          success: false,
          errorMessage: message,
        });
        if (err instanceof EscritaDoNegocioSemDesfechoError) {
          logger.error("escrita do negócio sem desfecho; novas escritas recusadas", {
            tool_name: def.name,
            organization_id: input.ctx.organizationId,
            request_id: input.ctx.requestId,
            prazo_ms: PRAZO_ESCRITA_NEGOCIO_MS,
          });
          return {
            error: message,
            resultado_incerto: true,
            mensagem: "Há uma escrita deste negócio ainda sem desfecho confirmado. Não confirme sucesso, não repita nem tente outra escrita: peça à equipe para conferir. A operação em andamento não foi cancelada.",
          };
        }
        // Recusa por papel/scope NAO e erro de execucao — e defeito de
        // configuracao: o humano ligou a capacidade na tela e ela nao existe na
        // pratica. Devolver so ao modelo faz a promessa quebrada sumir sem
        // alarme (o modelo le o erro, segue conversando, e ninguem fica
        // sabendo). Emite sinal proprio para que apareca na observabilidade.
        if (err instanceof McpAuthError) {
          logger.error("capacidade ligada na tela e inalcancavel em execucao", {
            tool_name: def.name,
            requires_role: def.requiresRole,
            requires_scope: def.requiresScope,
            actor_role: input.auth.role,
            organization_id: input.ctx.organizationId,
            request_id: input.ctx.requestId,
          });
        }
        // ⚠️ O QUE VOLTA AO MODELO NÃO É A MENSAGEM TÉCNICA quando a recusa é de
        // papel. Medido com LLM real: `Role 'agent' insufficient (required:
        // 'manager')` virou "SEU perfil atual é agent" na cara de quem perguntou
        // — o modelo não tinha como saber que o papel era DELE, não do leitor. A
        // mensagem original continua no log e na observabilidade acima, onde
        // serve; para o modelo vai uma instrução que já sabe o que é.
        if (err instanceof McpAuthError) {
          return { error: recusaDeCapacidadeParaOModelo(def.name) };
        }
        // Return error to the model rather than throwing — keeps the loop alive.
        return { error: message };
      }
    },
  });
}

/** O `motivo` de uma recusa `{ permitido: false, motivo }` devolvida pelo handler, ou `null`. */
function recusaDoHandler(result: unknown): string | null {
  if (typeof result !== "object" || result === null) return null;
  const r = result as { permitido?: unknown; motivo?: unknown };
  return r.permitido === false && typeof r.motivo === "string" ? r.motivo : null;
}

export function pickToolsFromMcp(input: PickToolsInput): Record<string, Tool> {
  const result: Record<string, Tool> = {};
  const executarEscrita = criarFilaDeEscritasDoNegocio();

  for (const id of input.toolIds) {
    const def = getToolByName(id);
    if (!def) continue;
    if (def.name === HANDOFF_TOOL_NAME && !input.handoffToolEnabled) continue;

    // Capacidade `apenasHumano` NÃO é montada no turno do agente.
    //
    // Medido com IA real: `crm_create_stage` aparecia no painel como "1
    // tentativa, 1 falha". O que acontecia: o dono liga na tela, a ponte monta
    // a tool, o modelo GASTA uma chamada, e só então o servidor recusa por
    // papel. A trava existia (requiresRole acima do papel do agente) mas só
    // agia DEPOIS da tentativa — o modelo aprendia o limite errando, e o painel
    // registrava falha onde não havia defeito.
    //
    // A marca era declaração sem efeito no runtime: eu a criei no catálogo e
    // não a apliquei aqui. Não montar é o que faz a declaração valer.
    // `apenasIntegracao` pelo mesmo motivo: o handler só atende o token da
    // integração, e o agente só levaria a recusa.
    const entrada = catalogEntry(def.name);
    if (entrada?.apenasHumano || entrada?.apenasIntegracao) continue;

    result[def.name] = wrapMcpTool(def, input, executarEscrita);
  }

  // Auto-inject handoff tool when enabled even if not in tool_ids — Spec 10
  // §6 step 8 has it conditional on `handoff_tool_enabled` only.
  if (input.handoffToolEnabled && !result[HANDOFF_TOOL_NAME]) {
    const handoff = allTools.find((t) => t.name === HANDOFF_TOOL_NAME);
    if (handoff) {
      result[HANDOFF_TOOL_NAME] = wrapMcpTool(handoff, input, executarEscrita);
    }
  }

  return result;
}
