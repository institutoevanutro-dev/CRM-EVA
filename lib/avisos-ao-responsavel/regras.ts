/**
 * AVISOS AO RESPONSÁVEL — vocabulário e regras puras (spec 2026-12-05).
 *
 * ⚠️ ESTAS CONSTANTES SÃO A FONTE. `responsaveis_por_assunto.assunto` é texto
 * SEM CHECK (vocabulário aberto, como `agent_cases.kind`): os assuntos são as
 * chaves de `TIPOS_DE_CASO` mais `ASSUNTO_PADRAO`. `origem` e `status` de
 * `avisos_ao_responsavel` TÊM CHECK (migration 0456) e são vigiados por
 * `tests/invariants/vocabulario-banco-x-typescript.test.ts`.
 */

import { REFERENCIAS_DE_AVISO } from "@/lib/ai/inbox-destino";
import { ApiErrorCodes } from "@/lib/api/errors";
import { roleAtLeast } from "@/lib/auth/types";
import { ehIdentificadorTecnico } from "@/lib/contacts/rotulo-do-contato";

/** O responsável padrão: pedido de atendente e todo assunto sem dono. */
export const ASSUNTO_PADRAO = "padrao";

/**
 * Quem atende e por isso pode receber aviso — o critério ÚNICO da feature: o
 * motor (escolha do dono, número na hora do envio, fila), a ingestão
 * (`numero-da-equipe`), a rota do número e a tela leem esta lista. A mesma de
 * `loadChannelRoutingSettings`. Número salvo de outro papel (alguém rebaixado)
 * não recebe aviso e não é descartado na ingestão.
 */
export const PAPEIS_QUE_RECEBEM_AVISO = ["agent", "manager", "admin"] as const;
export function recebeAviso(role: string): boolean {
  return (PAPEIS_QUE_RECEBEM_AVISO as readonly string[]).includes(role);
}

/** CHECK `avisos_ao_responsavel_origem_check`. */
export const ORIGENS_DO_AVISO = ["caso", "handoff", "lembrete"] as const;
export type OrigemDoAviso = (typeof ORIGENS_DO_AVISO)[number];

/** CHECK `avisos_ao_responsavel_status_check`. */
export const SITUACOES_DO_AVISO = ["pendente", "enviado", "sem_whatsapp", "falhou"] as const;
export type SituacaoDoAviso = (typeof SITUACOES_DO_AVISO)[number];

/**
 * Título fixo da tarefa da passagem para a equipe: nenhum dado do paciente, e
 * nenhuma afirmação sobre QUEM pediu. O motor o usa para toda passagem (pedido
 * do paciente, resposta sem confiança, cliente insatisfeito, teto de gasto com
 * IA) e não lê o motivo: "Um paciente pediu para falar com uma pessoa" era
 * falso em todas menos uma. O motivo está na Central.
 */
export const TITULO_DO_HANDOFF = "Uma conversa precisa de uma pessoa";

/**
 * Título da tarefa do caso: só o assunto, NUNCA o título do caso (LGPD). A
 * tarefa sem negócio é lida por quase todo papel (`crm_tasks_select`), e o caso
 * só por quem vê a conversa (RLS de `agent_cases`, 0319) — copiar "Dúvida sobre
 * … endometriose" para a tarefa mostrava a todo atendente o que a RLS esconde.
 * É também a primeira linha do WhatsApp, que vai só ao número do responsável.
 * Guardado em pt, como `TITULO_DO_HANDOFF`.
 */
export function tituloDaTarefaDoCaso(assunto: string): string {
  return `Atendimento para você (${assunto})`;
}

/**
 * Título do aviso da Central quando uma PESSOA passa o caso para atendimento
 * humano ("Não consigo — passar pra humano", `cases/[id]/reply`). O motor não
 * cria tarefa nem WhatsApp para ele: quem passou já está no atendimento, e o
 * item segue na Central para quem for assumir. É o único sinal da origem que o
 * item carrega (`agent_inbox_items` não tem ator), por isso o emissor usa esta
 * constante, nunca o texto literal.
 */
export const TITULO_DO_PEDIDO_DA_EQUIPE = "Uma pessoa da equipe passou este atendimento — assumir a conversa";

/** O "Enviar teste" de Equipe: texto fixo, sem dado de paciente e sem link. */
export const TEXTO_DO_TESTE = "Teste: este número foi cadastrado para receber os avisos de atendimento da equipe.";

/** A tarefa nasce com prazo de 24 h (Decisão do plano 17). */
export const PRAZO_DA_TAREFA_HORAS = 24;

/** Códigos de `avisos_ao_responsavel.erro`. Só código, nunca texto livre. */
export const ERRO_ORIGEM_ENCERRADA = "origem_encerrada";
export const ERRO_CANAL_SEM_SUPORTE = "canal_sem_suporte";
export const ERRO_CANAL_DESCONECTADO = "canal_desconectado";
/** O canal devolveu erro sem forma de código (ou com número dentro): não se grava o texto dele. */
export const ERRO_ENVIO_FALHOU = "envio_falhou";
/** O envio lançou: pode ter saído. Não se repete — envio em dobro é pior que não-envio. */
export const ERRO_ENVIO_INCERTO = "envio_incerto";
/** Pendente há mais de 48 h (canal arquivado, ritmo ilegível): sai da fila; a Central segue aberta. */
export const ERRO_EXPIRADO = "expirado";
/**
 * A pessoa da equipe não tem conta no WhatsApp: não-entrega certa, o canal
 * recusa antes de enviar. Uma fonte só, a mesma do `send-ledger` e da API —
 * `ApiErrorCodes` não importa nada e pode ir ao bundle do navegador.
 */
export const ERRO_NUMERO_SEM_WHATSAPP = ApiErrorCodes.numero_sem_whatsapp;

/**
 * Quem recebe: o dono do assunto; sem dono, ou dono que não enxerga o número,
 * o responsável padrão; sem padrão, ninguém. `permitidos` nulo = o número não
 * tem restrição (`channel_routing_policies` sem linha).
 */
export function escolherResponsavel(i: {
  assunto: string;
  donos: ReadonlyMap<string, string>;
  permitidos: ReadonlySet<string> | null;
}): string | null {
  for (const assunto of [i.assunto, ASSUNTO_PADRAO]) {
    const dono = i.donos.get(assunto);
    if (dono && (i.permitidos === null || i.permitidos.has(dono))) return dono;
  }
  return null;
}

/** Como a tarefa do caso fecha quando o caso fecha. Nulo = continua aberta. */
export function statusDaTarefaPeloDesfecho(status: string): "done" | "cancelled" | null {
  if (status === "resolved" || status === "escalated") return "done";
  if (status === "cancelled") return "cancelled";
  return null;
}

/** Só o primeiro nome, e só se for nome: telefone, id técnico ou emoji viram "sem nome". */
export function primeiroNome(nome: string | null | undefined): string {
  const v = (nome ?? "").trim();
  const p = ehIdentificadorTecnico(v) ? "" : (v.split(/\s+/)[0] ?? "");
  return /\p{L}/u.test(p) ? p : "sem nome";
}

/** Conta por code point: o corte nunca parte emoji ao meio. */
export function encurtar(texto: string, max = 30): string {
  const limpo = texto.trim();
  const letras = Array.from(limpo);
  if (letras.length <= max) return limpo;
  const corte = letras.slice(0, max);
  const espaco = corte.lastIndexOf(" ");
  return `${(espaco > 0 ? corte.slice(0, espaco) : corte).join("").replace(/[\s,.;:-]+$/, "")}…`;
}

/** Arredonda as horas primeiro; entrada inválida ou negativa conta como agora. */
export function haQuantoTempo(horas: number): string {
  const h = Number.isFinite(horas) && horas > 0 ? Math.round(horas) : 0;
  if (h < 24) return h <= 1 ? "há uma hora" : `há ${h} horas`;
  const d = Math.round(h / 24);
  return d === 1 ? "há um dia" : `há ${d} dias`;
}

function semBarraNoFim(urlDoApp: string): string {
  return urlDoApp.replace(/\/+$/, "");
}

export function linkDoCaso(urlDoApp: string, caseId: string): string {
  return `${semBarraNoFim(urlDoApp)}${REFERENCIAS_DE_AVISO.agent_case.href(caseId)}`;
}

export function linkDaConversa(urlDoApp: string, conversationId: string): string {
  return `${semBarraNoFim(urlDoApp)}${REFERENCIAS_DE_AVISO.conversation.href(conversationId)}`;
}

/** LGPD: só o primeiro nome e o título do caso; nunca o resumo nem o histórico. */
export function textoDoCasoNovo(i: { assunto: string; titulo: string; paciente: string; link: string }): string {
  return [tituloDaTarefaDoCaso(i.assunto), i.titulo, `Paciente: ${i.paciente}`, `Abrir: ${i.link}`].join("\n");
}

export function textoDoHandoff(i: { paciente: string; link: string }): string {
  return [TITULO_DO_HANDOFF, `Paciente: ${i.paciente}`, `Abrir: ${i.link}`].join("\n");
}

export function textoDoLembrete(i: { n: number; teto: number; titulo: string; horas: number; link: string }): string {
  return [
    `Lembrete (${i.n} de ${i.teto}): o atendimento "${encurtar(i.titulo)}" espera sua decisão ${haQuantoTempo(i.horas)}.`,
    `Abrir: ${i.link}`,
  ].join("\n");
}

/** O que Atendimentos lê de `avisos_ao_responsavel` para dizer se a pessoa foi avisada. */
export interface EntregaDoAviso {
  status: SituacaoDoAviso;
  enviado_em: string | null;
  erro: string | null;
}

/** "14h02", na hora local de quem vê a tela. */
export function horaCurta(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * O rótulo diz o estado REAL da fila (Decisão do plano 7). `chave` é chave do
 * dicionário: a tela passa por `t()` e troca `{hora}`.
 */
export function rotuloDaEntrega(e: EntregaDoAviso | null): { chave: string; hora: string | null } | null {
  if (!e) return null;
  switch (e.status) {
    case "enviado":
      return { chave: "avisado às {hora}", hora: e.enviado_em ? horaCurta(new Date(e.enviado_em)) : "" };
    case "sem_whatsapp":
      return { chave: "não avisado: sem WhatsApp", hora: null };
    case "pendente":
      return { chave: "aviso na fila do WhatsApp", hora: null };
    case "falhou":
      if (e.erro === ERRO_ORIGEM_ENCERRADA) return null;
      // O canal não respondeu: a mensagem PODE ter saído (e não se reenvia).
      if (e.erro === ERRO_ENVIO_INCERTO) return { chave: "aviso talvez enviado: o WhatsApp não confirmou", hora: null };
      // O número existe na equipe, mas não tem conta no WhatsApp (≠ `sem_whatsapp`: sem número cadastrado).
      if (e.erro === ERRO_NUMERO_SEM_WHATSAPP) return { chave: "não avisado: o número não tem WhatsApp", hora: null };
      // Nenhum número pôde levar o aviso (conversa no Instagram, ou no oficial sem número de texto livre): nada saiu.
      if (e.erro === ERRO_CANAL_SEM_SUPORTE) return { chave: "não avisado: este canal não envia avisos", hora: null };
      // Saiu da fila por tempo. Inclui o aviso reservado por um worker que morreu
      // no meio do envio — então PODE ter saído; o rótulo não promete que não.
      if (e.erro === ERRO_EXPIRADO) return { chave: "aviso não confirmado: expirou na fila", hora: null };
      return { chave: "não avisado: o WhatsApp falhou", hora: null };
  }
}

/**
 * O link "de onde veio" da tela de Tarefas. Os rótulos são chaves do dicionário.
 * Só aparece para quem tem o papel do destino (`REFERENCIAS_DE_AVISO[...].papel`,
 * a mesma régua da Central): a tarefa é lida por quase todo papel, e um link que
 * dá em tela proibida não serve a ninguém. Papel desconhecido = sem link.
 */
export function linkDaTarefa(
  t: {
    case_id?: string | null;
    avisos_ao_responsavel?: ReadonlyArray<{ origem: string; conversation_id: string | null }> | null;
  },
  papel: string | null | undefined,
): { href: string; rotulo: string } | null {
  if (t.case_id) {
    const alvo = REFERENCIAS_DE_AVISO.agent_case;
    return roleAtLeast(papel, alvo.papel) ? { href: alvo.href(t.case_id), rotulo: alvo.rotulo } : null;
  }
  const conversa = t.avisos_ao_responsavel?.find((a) => a.origem === "handoff" && a.conversation_id)?.conversation_id;
  const alvo = REFERENCIAS_DE_AVISO.conversation;
  return conversa && roleAtLeast(papel, alvo.papel) ? { href: alvo.href(conversa), rotulo: alvo.rotulo } : null;
}
