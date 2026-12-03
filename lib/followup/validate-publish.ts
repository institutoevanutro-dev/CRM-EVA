import type { FlowGraph, FlowEdge, FlowNode, NodeType } from './graph-schema';
import { actionConfigSchema, branchIdForCondition, nodeBranches } from './graph-schema';
import { rotuloDoRamo } from './rotulo-do-ramo';
import { CUSTO_NO_MOTOR, TETO_DE_PASSOS_DO_MOTOR } from './custo-no-motor';
import { camposSemValor, nomesDosCampos, valoresDoModelo } from './modelo-fora-da-janela';
import { isStatusSendable } from '@/lib/channels/meta/template-binding';
import { deriveTemplateContract } from '@/lib/channels/meta/template-contract';

/**
 * Structural publish validator for follow-up flow graphs.
 * Checks are purely structural (reachability, coverage, cycles) — no DB access.
 */

export const PUBLISH_ERROR_CODES = [
  'no_trigger',
  'multiple_triggers',
  'unreachable_node',
  'no_end_path',
  'missing_class_edge',
  'missing_branch_edge',
  'missing_no_reply_edge',
  'missing_always_fallback',
  'grace_too_short',
  'long_wait_needs_template',
  'cycle_without_wait',
  'max_steps_exceeded',
  // O teto do MOTOR (`steps_taken`/`MAX_STEPS`, ver `custo-no-motor.ts`): o
  // caminho linear que ele não conseguiria terminar.
  'max_engine_steps_exceeded',
  'invalid_text_variant',
  // Ações sem mensagem (portado do projeto original, DeskcommCRM PR #2181).
  'etapa_destino_ausente',
  'etapa_destino_arquivada',
  'tag_ausente',
  'texto_do_aviso_ausente',
  // O modelo aprovado de fora das 24h (passos de texto e mídia).
  'modelo_inexistente',
  'modelo_nao_aprovado',
  'modelo_sem_valor',
] as const;
export type PublishErrorCode = (typeof PUBLISH_ERROR_CODES)[number];

export type PublishValidationError = {
  node_id: string | null;
  code: PublishErrorCode;
  message: string;
  /** Qual saída do nó ficou descoberta — o editor ancora o aviso na bolinha certa, não no nó inteiro. */
  branch_id?: string;
};

export type PublishValidationResult =
  | { ok: true }
  | { ok: false; errors: PublishValidationError[] };

const LONG_WAIT_THRESHOLD_MS = 86_400_000; // 24h
const MIN_CYCLE_WAIT_MS = 300_000; // 5min
const MAX_PATH_STEPS = 30;
/**
 * O QUE o teto de passos conta: o que o CLIENTE sente, não o que a tela desenha.
 *
 * Portado do projeto original (DeskcommCRM, PR #2965 de @webtecnica).
 *
 * O teto limita o tamanho da cadência — quantas vezes o cliente é tocado e
 * quanto ele espera entre os toques. Contar TODO nó com o mesmo peso fazia a
 * medida mentir: gatilho, condição e fim valiam uma mensagem cada, e uma
 * cadência que decide algo a cada toque estourava com poucos toques.
 *
 * Conta quem fala com o cliente (`action`) ou quem o faz esperar (`wait`, e as
 * caixas que ficam paradas esperando a resposta com prazo — `ai_classify` e
 * `match_reply`). Roteamento (`condition`, `repeat`), a entrada e o fim não
 * contam.
 *
 * O `Record` é exaustivo DE PROPÓSITO: um tipo de nó novo quebra o typecheck
 * até alguém dizer se ele conta.
 */
export const CONTA_NO_TETO: Record<NodeType, boolean> = {
  action: true, // mensagem: texto, IA, modelo ou mídia
  wait: true,
  ai_classify: true, // parado esperando a resposta para classificar
  match_reply: true, // parado esperando a resposta casar o texto
  trigger: false, // entrada do fluxo
  condition: false, // decide o caminho
  repeat: false, // conta as voltas
  end: false, // desfecho
  move_lead: false, // mexe no card, o cliente não sente
  edit_lead_tag: false, // mexe na etiqueta, o cliente não sente
  notify_team: false, // avisa a equipe, o cliente não sente
};

function waitMs(config: Extract<FlowNode, { type: 'wait' }>['config']): number {
  return config.mode === 'fixed' ? config.duration_ms : config.max_ms;
}

/** A wait node whose duration meets the 5min floor required to break a cycle. */
function isSufficientWaitNode(node: FlowNode): boolean {
  if (node.type === 'match_reply') return node.config.grace_timeout_ms >= MIN_CYCLE_WAIT_MS;
  if (node.type !== 'wait') return false;
  return node.config.mode === 'fixed'
    ? node.config.duration_ms >= MIN_CYCLE_WAIT_MS
    : node.config.min_ms >= MIN_CYCLE_WAIT_MS;
}

function buildOutEdges(edges: FlowEdge[]): Map<string, FlowEdge[]> {
  const map = new Map<string, FlowEdge[]>();
  for (const edge of edges) {
    const list = map.get(edge.source);
    if (list) list.push(edge);
    else map.set(edge.source, [edge]);
  }
  return map;
}

function bfsReachable(startIds: string[], outEdges: Map<string, FlowEdge[]>): Set<string> {
  const visited = new Set<string>(startIds);
  const queue = [...startIds];
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const edge of outEdges.get(id) ?? []) {
      if (!visited.has(edge.target)) {
        visited.add(edge.target);
        queue.push(edge.target);
      }
    }
  }
  return visited;
}

/**
 * Tarjan strongly-connected-components. Returned components are in the
 * algorithm's natural finishing order, which is the REVERSE of a topological
 * order of the condensation DAG (a component finishes only after every
 * component reachable from it has already finished). Callers that need a
 * source-to-sink sweep should iterate the result back-to-front.
 */
function stronglyConnectedComponents(
  nodeIds: string[],
  outEdges: Map<string, FlowEdge[]>
): string[][] {
  let index = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const components: string[][] = [];

  function strongconnect(v: string) {
    indices.set(v, index);
    lowlink.set(v, index);
    index++;
    stack.push(v);
    onStack.add(v);

    for (const edge of outEdges.get(v) ?? []) {
      const w = edge.target;
      if (!indices.has(w)) {
        strongconnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const component: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        component.push(w);
      } while (w !== v);
      components.push(component);
    }
  }

  for (const id of nodeIds) {
    if (!indices.has(id)) strongconnect(id);
  }
  return components;
}

/**
 * Whether a component (as returned by stronglyConnectedComponents) is an
 * actual cycle in `outEdges`: more than one node, or a single node with a
 * self-loop.
 */
function isCycleComponent(component: string[], outEdges: Map<string, FlowEdge[]>): boolean {
  if (component.length > 1) return true;
  const onlyId = component[0]!; // Tarjan never yields an empty component
  return (outEdges.get(onlyId) ?? []).some((e) => e.target === onlyId);
}

/**
 * SCC condensation + topological forward sweep from the trigger, computing —
 * per component reachable from it — the MAX accumulated wait (fixed ->
 * duration_ms, smart -> max_ms) and MAX accumulated step count over any path
 * from the trigger. A component's own internal wait/step total is counted
 * once no matter how many original-graph cycles loop inside it (implements
 * "cycles count 1 iteration"). Polynomial (O(V+E)): no per-path enumeration,
 * so branching/reconverging DAGs can't blow it up.
 *
 * ponytail: dentro de um SCC multi-ramo o total soma TODOS os waits/nós do
 * componente — upper bound conservador (nunca aceita grafo ruim; pode gerar
 * 422 a mais num SCC com sub-loops independentes). Máximo exato por caminho
 * simples é NP-difícil; upgrade só se 422 falso-positivo aparecer na prática.
 */
function analyzeCondensedPaths(
  startId: string,
  nodes: FlowNode[],
  nodesById: Map<string, FlowNode>,
  outEdges: Map<string, FlowEdge[]>
): { longWaitNodeIds: Set<string>; maxStepsExceeded: boolean } {
  const longWaitNodeIds = new Set<string>();
  let maxStepsExceeded = false;

  const components = stronglyConnectedComponents(
    nodes.map((n) => n.id),
    outEdges
  );
  const componentIndexById = new Map<string, number>();
  components.forEach((comp, idx) => comp.forEach((id) => componentIndexById.set(id, idx)));

  const waitWeight = components.map((comp) =>
    comp.reduce((sum, id) => {
      const node = nodesById.get(id);
      return node && node.type === 'wait' ? sum + waitMs(node.config) : sum;
    }, 0)
  );
  // O passo do teto é o que o cliente sente — ver `CONTA_NO_TETO`.
  const stepWeight = components.map((comp) =>
    comp.reduce((sum, id) => {
      const node = nodesById.get(id);
      return node !== undefined && CONTA_NO_TETO[node.type] ? sum + 1 : sum;
    }, 0)
  );

  const condOut = new Map<number, Set<number>>();
  for (const edgeList of outEdges.values()) {
    for (const edge of edgeList) {
      const cu = componentIndexById.get(edge.source);
      const cv = componentIndexById.get(edge.target);
      if (cu === undefined || cv === undefined || cu === cv) continue;
      const succs = condOut.get(cu);
      if (succs) succs.add(cv);
      else condOut.set(cu, new Set([cv]));
    }
  }

  const startComp = componentIndexById.get(startId);
  if (startComp === undefined) return { longWaitNodeIds, maxStepsExceeded };

  const arriveWait = new Map<number, number>([[startComp, 0]]);
  const arriveSteps = new Map<number, number>([[startComp, 0]]);

  // components[] is in reverse-topological (Tarjan finishing) order; walking
  // it back-to-front visits every predecessor component before its successors.
  for (let idx = components.length - 1; idx >= 0; idx--) {
    const arrivedWait = arriveWait.get(idx);
    if (arrivedWait === undefined) continue; // not reachable from the trigger
    const arrivedSteps = arriveSteps.get(idx)!;

    const totalWait = arrivedWait + waitWeight[idx]!;
    const totalSteps = arrivedSteps + stepWeight[idx]!;

    if (totalSteps > MAX_PATH_STEPS) maxStepsExceeded = true;

    for (const id of components[idx]!) {
      const node = nodesById.get(id);
      if (
        node &&
        node.type === 'action' &&
        node.config.mode === 'ai_message' &&
        !node.config.fallback_template_id &&
        totalWait >= LONG_WAIT_THRESHOLD_MS
      ) {
        longWaitNodeIds.add(id);
      }
    }

    for (const succ of condOut.get(idx) ?? []) {
      arriveWait.set(succ, Math.max(arriveWait.get(succ) ?? -Infinity, totalWait));
      arriveSteps.set(succ, Math.max(arriveSteps.get(succ) ?? -Infinity, totalSteps));
    }
  }

  return { longWaitNodeIds, maxStepsExceeded };
}

function byId(a: { id: string }, b: { id: string }): number {
  return a.id.localeCompare(b.id);
}

/**
 * Trava da multiplicação das voltas de um ciclo com `repeat`. O número EXATO não
 * muda veredito nenhum (qualquer coisa acima do teto do motor já recusa), e sem a
 * trava muitos `repeat` no MESMO ciclo poriam `Infinity` na mensagem da recusa.
 */
const TETO_DAS_VOLTAS = 1_000_000;

export interface CustoNoMotorDoFluxo {
  /** Ticks que o motor gasta no caminho mais caro a partir do gatilho. */
  total: number;
  /** O ciclo com `repeat` que mais pesa no caminho MAIS CARO, o que a recusa nomeia. `null` se esse caminho não passa por `repeat`. */
  cicloDeRepeat: { node_id: string; voltas: number; peso: number } | null;
}

/**
 * O custo, em ticks do MOTOR (ver `custo-no-motor.ts`), do caminho mais caro a
 * partir do gatilho: o que o `steps_taken` gasta até o fim do fluxo.
 *
 * O ciclo entra na soma (porte do upstream #3022), de duas formas:
 *
 * - todo ciclo vale no MÍNIMO uma volta completa, e a soma SEGUE pelos
 *   sucessores dele. Antes a aresta que entrava num ciclo era descartada, e tudo
 *   o que só se alcançava DEPOIS dele nunca era somado: `repeat` + cauda de 86
 *   ticks publicava, porque o custo dava 1;
 * - o ciclo com `repeat` vale as voltas que ele permite. Quem decide quantas é a
 *   resposta do lead (`node-handlers.ts`, caso `repeat`), limitada por
 *   `max_count`, e o teto tem de aguentar o PIOR caso: `max_count` voltas vezes o
 *   peso do ciclo, mais UMA passada pelo próprio `repeat` (a que acha
 *   `taken >= total` e sai pela saída `done`). Dois `repeat` no mesmo ciclo
 *   multiplicam as voltas entre si.
 *
 * O peso de uma volta é a soma dos nós do componente: upper bound, a mesma
 * doutrina do `ponytail` de `analyzeCondensedPaths` (nunca aceita grafo que
 * morre; pode recusar um a mais). Ciclo SEM `repeat` vale só o piso: quantas
 * voltas ele dá não está declarado em lugar nenhum.
 */
export function custoNoMotorDoFluxo(graph: FlowGraph): CustoNoMotorDoFluxo {
  const semCiclo: CustoNoMotorDoFluxo = { total: 0, cicloDeRepeat: null };
  const nodesById = new Map(graph.nodes.map((n) => [n.id, n]));
  const outEdges = buildOutEdges(graph.edges);
  const trigger = graph.nodes.find((n) => n.type === 'trigger');
  if (!trigger) return semCiclo;

  const components = stronglyConnectedComponents(graph.nodes.map((n) => n.id), outEdges);
  const componentIndexById = new Map<string, number>();
  components.forEach((comp, idx) => comp.forEach((id) => componentIndexById.set(id, idx)));
  const emCiclo = components.map((comp) => isCycleComponent(comp, outEdges));

  const repeatsDe = (comp: string[]) =>
    comp.flatMap((id) => {
      const node = nodesById.get(id);
      return node?.type === 'repeat' ? [node] : [];
    });

  const custoDoComponente: number[] = [];
  const detalheDoCiclo: CustoNoMotorDoFluxo['cicloDeRepeat'][] = [];
  components.forEach((comp, idx) => {
    const peso = comp.reduce((sum, id) => {
      const node = nodesById.get(id);
      return sum + (node ? CUSTO_NO_MOTOR[node.type] : 0);
    }, 0);
    const repeats = emCiclo[idx] ? repeatsDe(comp) : [];
    const voltas = repeats.reduce((v, r) => Math.min(v * r.config.max_count, TETO_DAS_VOLTAS), 1);
    // A passada EXTRA de cada `repeat`: a que decide `taken >= total` e sai pelo `done`.
    custoDoComponente.push(peso * voltas + repeats.length * CUSTO_NO_MOTOR.repeat);
    const repeatId = repeats.map((r) => r.id).sort()[0];
    detalheDoCiclo.push(repeatId === undefined ? null : { node_id: repeatId, voltas, peso });
  });

  const condOut = new Map<number, Set<number>>();
  for (const edgeList of outEdges.values()) {
    for (const edge of edgeList) {
      const cu = componentIndexById.get(edge.source);
      const cv = componentIndexById.get(edge.target);
      if (cu === undefined || cv === undefined || cu === cv) continue;
      const succs = condOut.get(cu);
      if (succs) succs.add(cv);
      else condOut.set(cu, new Set([cv]));
    }
  }

  const startComp = componentIndexById.get(trigger.id);
  // Gatilho DENTRO de um ciclo: o editor não produz esse desenho (o gatilho é a entrada).
  if (startComp === undefined || emCiclo[startComp]) return semCiclo;

  const chegaEm = new Map<number, number>([[startComp, 0]]);
  // O ciclo com `repeat` que mais pesa no caminho MAIS CARO até cada componente:
  // a recusa cita o repeat do caminho que estoura, não o de um ramo paralelo.
  const cicloNoCaminho = new Map<number, CustoNoMotorDoFluxo['cicloDeRepeat']>([[startComp, null]]);
  let total = 0;
  let cicloDeRepeat: CustoNoMotorDoFluxo['cicloDeRepeat'] = null;

  // components[] está em ordem topológica reversa (fim do Tarjan): varrer de
  // trás para frente visita todo componente ANTES dos seus sucessores.
  for (let idx = components.length - 1; idx >= 0; idx--) {
    const chegou = chegaEm.get(idx);
    if (chegou === undefined) continue; // não é alcançável a partir do gatilho
    const custoAqui = chegou + custoDoComponente[idx]!;
    const herdado = cicloNoCaminho.get(idx) ?? null;
    const detalhe = detalheDoCiclo[idx] ?? null;
    const cicloAqui =
      detalhe && (herdado === null || detalhe.peso * detalhe.voltas > herdado.peso * herdado.voltas)
        ? detalhe
        : herdado;
    if (custoAqui > total) {
      total = custoAqui;
      cicloDeRepeat = cicloAqui;
    }
    for (const succ of condOut.get(idx) ?? []) {
      if (custoAqui > (chegaEm.get(succ) ?? -Infinity)) {
        chegaEm.set(succ, custoAqui);
        cicloNoCaminho.set(succ, cicloAqui);
      }
    }
  }

  return { total, cicloDeRepeat };
}


/**
 * Toda saída declarada do nó precisa levar a algum lugar, e a mensagem nomeia
 * QUAL ficou solta. Serve tanto ao `condition` por regra quanto ao
 * `ai_classify` migrado: a pergunta é a mesma — "existe aresta para este
 * ramo?" — e escrevê-la duas vezes é como a cobertura de classes ficou para
 * trás quando os ramos nasceram.
 */
function cobrirRamos(
  node: FlowNode,
  outgoing: FlowEdge[],
  errors: PublishValidationError[]
): void {
  for (const branch of nodeBranches(node)) {
    if (outgoing.some((e) => branchIdForCondition(node, e.condition) === branch.id)) continue;
    if (branch.kind === 'fallback') {
      errors.push({
        node_id: node.id,
        code: 'missing_always_fallback',
        branch_id: branch.id,
        message: `Nó "${node.id}" não tem a saída de escape: um lead que não se encaixar em nenhuma saída fica parado aqui.`,
      });
      continue;
    }
    errors.push({
      node_id: node.id,
      code: 'missing_branch_edge',
      branch_id: branch.id,
      message: `Nó "${node.id}": a saída "${rotuloDoRamo(branch)}" não está ligada a nada.`,
    });
  }
}

/**
 * O que só o banco sabe, injetado por quem publica (a rota) — nunca adivinhado.
 * `etapas`: as etapas citadas por nós `move_lead`, da organização, por id.
 * Ausente, a conferência de etapa existente/ativa não roda (recusa o visível,
 * não o incerto).
 */
export interface ContextoDoPublish {
  etapas?: ReadonlyMap<string, { nome: string; arquivada: boolean }>;
  /**
   * As linhas de `meta_templates` com os nomes que os passos citam
   * (`nomesDeModeloCitados`). Ausente = a rota não leu, e a conferência do modelo
   * não roda (como `etapas`).
   */
  modelos?: ReadonlyArray<ModeloDoNumero>;
}

/** Uma definição aprovada (ou não) de um número — o que a conferência precisa saber. */
export interface ModeloDoNumero {
  name: string;
  language: string;
  status: string;
  channel_session_id: string | null;
  components: unknown;
  parameter_format: string | null;
  saved_values: unknown;
}

/** Os nomes de modelo que os passos usam fora das 24h — o que a rota precisa ler do banco. */
export function nomesDeModeloCitados(nodes: readonly FlowNode[]): string[] {
  const nomes = new Set<string>();
  for (const n of nodes) {
    if (n.type === 'action' && (n.config.mode === 'text' || n.config.mode === 'media') && n.config.modelo_fora_da_janela) {
      nomes.add(n.config.modelo_fora_da_janela.name);
    }
  }
  return [...nomes];
}

/**
 * O modelo de fora das 24h existe, está aprovado e tem valor em todo campo?
 * Com número fixo no passo, confere naquele número; sem, basta um número da
 * conta (o envio confere de novo no número da conversa e, se faltar lá, a
 * sequência para com aviso na Central).
 */
function conferirModeloForaDaJanela(
  node: Extract<FlowNode, { type: 'action' }>,
  contexto: ContextoDoPublish,
  errors: PublishValidationError[],
): void {
  if (node.config.mode !== 'text' && node.config.mode !== 'media') return;
  const modelo = node.config.modelo_fora_da_janela;
  if (!modelo || contexto.modelos === undefined) return;
  const numero = node.config.channel_session_id;
  const nome = `«${modelo.name}» (${modelo.language})`;
  const candidatos = contexto.modelos.filter(
    (m) => m.name === modelo.name && m.language === modelo.language && (!numero || m.channel_session_id === numero),
  );
  if (candidatos.length === 0) {
    errors.push({
      node_id: node.id,
      code: 'modelo_inexistente',
      message: `A caixa "${node.label}" usa o modelo ${nome} fora das 24h, e ele não existe ${numero ? 'no número escolhido para o passo' : 'em nenhum número da conta'} — sincronize os modelos ou escolha outro.`,
    });
    return;
  }
  const aprovados = candidatos.filter((m) => isStatusSendable(m.status));
  if (aprovados.length === 0) {
    errors.push({
      node_id: node.id,
      code: 'modelo_nao_aprovado',
      message: `A caixa "${node.label}" usa o modelo ${nome} fora das 24h, e ele está ${candidatos[0]!.status} — só modelo aprovado pode sair.`,
    });
    return;
  }
  const faltas = aprovados.map((m) => {
    const contrato = deriveTemplateContract({
      name: m.name,
      language: m.language,
      ...(m.parameter_format ? { parameter_format: m.parameter_format } : {}),
      components: m.components as never,
    });
    return camposSemValor(contrato, valoresDoModelo(contrato, m.saved_values, modelo.values), node.config.mode === 'media');
  });
  if (faltas.some((f) => f.length === 0)) return;
  errors.push({
    node_id: node.id,
    code: 'modelo_sem_valor',
    message: `A caixa "${node.label}" usa o modelo ${nome} fora das 24h e falta valor em: ${nomesDosCampos(faltas[0]!)}.`,
  });
}

/** Os `stage_id` que nós `move_lead` citam — o que a rota precisa ler do banco. */
export function idsDeEtapaCitados(nodes: readonly FlowNode[]): string[] {
  const ids = new Set<string>();
  for (const n of nodes) if (n.type === 'move_lead' && n.config.stage_id.trim() !== '') ids.add(n.config.stage_id.trim());
  return [...ids];
}

function conferirEtapaDestino(
  node: Extract<FlowNode, { type: 'move_lead' }>,
  contexto: ContextoDoPublish,
  errors: PublishValidationError[],
): void {
  const destino = node.config.stage_id.trim();
  if (destino === '') {
    errors.push({
      node_id: node.id,
      code: 'etapa_destino_ausente',
      message: `A caixa "${node.label}" não tem etapa de destino — escolha para onde o card vai.`,
    });
    return;
  }
  if (contexto.etapas === undefined) return;
  const etapa = contexto.etapas.get(destino);
  if (etapa === undefined) {
    errors.push({
      node_id: node.id,
      code: 'etapa_destino_ausente',
      message: `A caixa "${node.label}" aponta para uma etapa que não existe mais — escolha a etapa na lista.`,
    });
    return;
  }
  if (etapa.arquivada) {
    errors.push({
      node_id: node.id,
      code: 'etapa_destino_arquivada',
      message: `A caixa "${node.label}" move para a etapa arquivada "${etapa.nome}" — escolha uma etapa ativa.`,
    });
  }
}

function conferirTags(node: Extract<FlowNode, { type: 'edit_lead_tag' }>, errors: PublishValidationError[]): void {
  const tags = node.config.tags.map((t) => t.trim());
  if (tags.length === 0 || tags.some((t) => t === '')) {
    errors.push({
      node_id: node.id,
      code: 'tag_ausente',
      message: `A caixa "${node.label}" não tem etiqueta — escreva ao menos uma.`,
    });
  }
}

function conferirTextoDoAviso(node: Extract<FlowNode, { type: 'notify_team' }>, errors: PublishValidationError[]): void {
  if (node.config.texto.trim() === '') {
    errors.push({
      node_id: node.id,
      code: 'texto_do_aviso_ausente',
      message: `A caixa "${node.label}" não tem texto — escreva o que a equipe vai ler no aviso.`,
    });
  }
}

export function validateFlowForPublish(graph: FlowGraph, contexto: ContextoDoPublish = {}): PublishValidationResult {
  const { nodes, edges } = graph;
  const errors: PublishValidationError[] = [];
  // Ações sem mensagem nascem sem destino (o rascunho valida só a forma); é aqui
  // que a escolha passa a ser obrigatória.
  for (const node of [...nodes].sort(byId)) {
    if (node.type === 'move_lead') conferirEtapaDestino(node, contexto, errors);
    if (node.type === 'edit_lead_tag') conferirTags(node, errors);
    if (node.type === 'notify_team') conferirTextoDoAviso(node, errors);
    if (node.type === 'action') conferirModeloForaDaJanela(node, contexto, errors);
  }
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const outEdges = buildOutEdges(edges);
  const inEdges = buildOutEdges(edges.map((e) => ({ ...e, source: e.target, target: e.source })));

  const triggers = nodes.filter((n) => n.type === 'trigger');
  if (triggers.length === 0) {
    errors.push({
      node_id: null,
      code: 'no_trigger',
      message: 'O fluxo precisa de exatamente um nó trigger.',
    });
  }
  if (triggers.length > 1) {
    for (const extra of triggers.slice(1)) {
      errors.push({
        node_id: extra.id,
        code: 'multiple_triggers',
        message: `Nó trigger duplicado: "${extra.id}".`,
      });
    }
  }

  const startTrigger = triggers[0];
  if (startTrigger) {
    const reachable = bfsReachable([startTrigger.id], outEdges);
    for (const node of [...nodes].sort(byId)) {
      if (!reachable.has(node.id)) {
        errors.push({
          node_id: node.id,
          code: 'unreachable_node',
          message: `Nó "${node.id}" não é alcançável a partir do trigger.`,
        });
      }
    }

    const endNodes = nodes.filter((n) => n.type === 'end');
    const canReachEnd = bfsReachable(endNodes.map((n) => n.id), inEdges);
    for (const node of [...nodes].sort(byId)) {
      if (reachable.has(node.id) && !canReachEnd.has(node.id)) {
        errors.push({
          node_id: node.id,
          code: 'no_end_path',
          message: `Nó "${node.id}" não tem caminho até um nó de fim.`,
        });
      }
    }

    const { longWaitNodeIds, maxStepsExceeded } = analyzeCondensedPaths(
      startTrigger.id,
      nodes,
      nodesById,
      outEdges
    );
    for (const id of [...longWaitNodeIds].sort()) {
      errors.push({
        node_id: id,
        code: 'long_wait_needs_template',
        message: `Nó "${id}" acumula ≥24h de espera e precisa de fallback_template_id.`,
      });
    }
    if (maxStepsExceeded) {
      errors.push({
        node_id: null,
        code: 'max_steps_exceeded',
        message: `O caminho mais longo a partir do trigger passa de ${MAX_PATH_STEPS} passos que o cliente sente (mensagem e espera) — tire um toque da cadência.`,
      });
    }

    // A SEGUNDA ponta do teto: o do MOTOR. Contando só o que o cliente sente,
    // um caminho cheio de caixas internas poderia publicar e morrer no meio —
    // a inscrição fecha com `max_steps` sem chegar ao fim. O ciclo do `repeat`
    // entra com as voltas que ele permite (`custoNoMotorDoFluxo`).
    const { total: custoNoMotor, cicloDeRepeat } = custoNoMotorDoFluxo(graph);
    if (custoNoMotor > TETO_DE_PASSOS_DO_MOTOR) {
      // A caixa é nomeada pelo RÓTULO que a pessoa vê no editor. E só se cita o
      // repeat que dá mais de uma volta: com 1 volta, "reduza as voltas" é um
      // conselho impossível — quem estoura é a cadência.
      const repeatQuePesa = cicloDeRepeat && cicloDeRepeat.voltas > 1 ? cicloDeRepeat : null;
      const rotuloDoRepeat = repeatQuePesa
        ? (graph.nodes.find((n) => n.id === repeatQuePesa.node_id)?.label ?? repeatQuePesa.node_id)
        : null;
      errors.push({
        node_id: null,
        code: 'max_engine_steps_exceeded',
        message: `O caminho mais longo deste fluxo custa ${custoNoMotor} passos no motor (o relógio conta cada caixa: gatilho, condição, mensagem e espera) e ele desiste da inscrição depois de ${TETO_DE_PASSOS_DO_MOTOR} — o acompanhamento morreria no meio, sem chegar ao fim.${
          repeatQuePesa
            ? ` O trecho que a caixa "${rotuloDoRepeat}" repete custa ${repeatQuePesa.peso} passos por volta e ela permite até ${repeatQuePesa.voltas} voltas — reduza as voltas ou tire um toque de dentro do repetir.`
            : ' Encurte a cadência.'
        }`,
      });
    }
  }

  // Cobertura por ramo — SÓ no modo 'per_check'. É deliberado que o modo
  // combinado fique de fora: hoje nenhuma regra exige aresta por resultado num
  // nó de condição, e passar a exigir reprovaria no publish fluxos v1 que estão
  // rodando. Regra nova só vale para a forma nova.
  for (const node of [...nodes].sort(byId)) {
    if (node.type !== 'condition' || node.config.branching !== 'per_check') continue;
    const outgoing = outEdges.get(node.id) ?? [];

    cobrirRamos(node, outgoing, errors);
  }

  for (const node of [...nodes].sort(byId)) {
    if (node.type !== 'ai_classify' && node.type !== 'match_reply' && node.type !== 'repeat') continue;
    const outgoing = outEdges.get(node.id) ?? [];

    if (node.type === 'match_reply' || node.type === 'repeat' || node.config.branches !== undefined) {
      cobrirRamos(node, outgoing, errors);
      if (node.type === 'repeat') continue;
      if (node.config.grace_timeout_ms < 900_000) {
        errors.push({
          node_id: node.id,
          code: 'grace_too_short',
          message: `Nó "${node.id}" tem grace_timeout_ms abaixo do mínimo de 15min.`,
        });
      }
      continue;
    }

    for (const cls of node.config.classes) {
      const hasEdge = outgoing.some(
        (e) => e.condition.type === 'class_match' && e.condition.value === cls
      );
      if (!hasEdge) {
        errors.push({
          node_id: node.id,
          code: 'missing_class_edge',
          message: `Nó "${node.id}" não tem edge class_match para a classe "${cls}".`,
        });
      }
    }

    const hasNoReply = outgoing.some(
      (e) => e.condition.type === 'class_match' && e.condition.value === 'no_reply'
    );
    if (!hasNoReply) {
      errors.push({
        node_id: node.id,
        code: 'missing_no_reply_edge',
        message: `Nó "${node.id}" não tem edge class_match para "no_reply".`,
      });
    }

    const hasAlways = outgoing.some((e) => e.condition.type === 'always');
    if (!hasAlways) {
      errors.push({
        node_id: node.id,
        code: 'missing_always_fallback',
        message: `Nó "${node.id}" não tem edge "always" de fallback.`,
      });
    }

    if (node.config.grace_timeout_ms < 900_000) {
      errors.push({
        node_id: node.id,
        code: 'grace_too_short',
        message: `Nó "${node.id}" tem grace_timeout_ms abaixo do mínimo de 15min.`,
      });
    }
  }

  // cycle_without_wait — exact, not an approximation: a directed cycle with no
  // sufficient-wait node exists IFF removing every sufficient-wait node still
  // leaves a cycle (SCC with >1 node, or a self-loop) in the remaining
  // subgraph. Runs independently of trigger reachability — a node can carry
  // both unreachable_node and cycle_without_wait at once; that's intentional,
  // each signal is independently actionable for the editor UI.
  const sufficientWaitIds = new Set(nodes.filter(isSufficientWaitNode).map((n) => n.id));
  const remainingIds = nodes.map((n) => n.id).filter((id) => !sufficientWaitIds.has(id));
  const remainingEdges = edges.filter(
    (e) => !sufficientWaitIds.has(e.source) && !sufficientWaitIds.has(e.target)
  );
  const remainingOutEdges = buildOutEdges(remainingEdges);
  const cycleComponents = stronglyConnectedComponents(remainingIds, remainingOutEdges);
  for (const component of cycleComponents) {
    if (!isCycleComponent(component, remainingOutEdges)) continue;
    const nodeId = [...component].sort()[0]!;
    errors.push({
      node_id: nodeId,
      code: 'cycle_without_wait',
      message: `Ciclo sem espera mínima de 5min detectado (contém "${nodeId}").`,
    });
  }

  // invalid_text_variant — o publish lê o rascunho sem re-parsear; as variantes
  // de um passo `text` passam pela MESMA régua do schema (vazia após trim, teto
  // de 4000, de 2 a 5) antes de virar versão que envia.
  for (const node of nodes) {
    if (node.type !== 'action' || node.config.mode !== 'text' || node.config.variants === undefined) continue;
    const parsed = actionConfigSchema.safeParse(node.config);
    if (parsed.success) continue;
    errors.push({
      node_id: node.id,
      code: 'invalid_text_variant',
      message: `Nó "${node.id}": ${parsed.error.issues[0]?.message ?? 'variante inválida'}`,
    });
  }

  if (errors.length === 0) return { ok: true };

  errors.sort((a, b) => {
    const rankDiff = PUBLISH_ERROR_CODES.indexOf(a.code) - PUBLISH_ERROR_CODES.indexOf(b.code);
    if (rankDiff !== 0) return rankDiff;
    return (a.node_id ?? '').localeCompare(b.node_id ?? '');
  });

  return { ok: false, errors };
}
