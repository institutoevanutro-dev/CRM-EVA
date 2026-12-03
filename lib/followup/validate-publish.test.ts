import { describe, it, expect } from 'vitest';
import {
  CONTA_NO_TETO,
  custoNoMotorDoFluxo,
  nomesDeModeloCitados,
  validateFlowForPublish,
  type ModeloDoNumero,
} from './validate-publish';
import { CUSTO_NO_MOTOR, TETO_DE_PASSOS_DO_MOTOR } from './custo-no-motor';
import { NODE_TYPES, type FlowGraph, type FlowNode, type FlowEdge } from './graph-schema';

const pos = { x: 0, y: 0 };
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000000';

function trigger(id: string): FlowNode {
  return { id, type: 'trigger', label: id, position: pos, config: {} };
}
function wait(id: string, config: Extract<FlowNode, { type: 'wait' }>['config']): FlowNode {
  return { id, type: 'wait', label: id, position: pos, config };
}
function condition(id: string): FlowNode {
  return {
    id,
    type: 'condition',
    label: id,
    position: pos,
    config: { combinator: 'and', checks: [{ field: 'steps_taken', op: 'gte', value: 0 }] },
  };
}
function classify(id: string, classes: string[], graceMs = 900_000): FlowNode {
  return {
    id,
    type: 'ai_classify',
    label: id,
    position: pos,
    config: { classes, grace_timeout_ms: graceMs, target: 'last_reply' },
  };
}
function actionTemplate(id: string, templateId = TEMPLATE_ID): FlowNode {
  return { id, type: 'action', label: id, position: pos, config: { mode: 'template', template_id: templateId } };
}
function actionAiMessage(id: string, opts: { fallback?: string } = {}): FlowNode {
  return {
    id,
    type: 'action',
    label: id,
    position: pos,
    config: { mode: 'ai_message', prompt_hint: 'hint', fallback_template_id: opts.fallback },
  };
}
function end(id: string, outcome: 'converted' | 'exhausted' | 'custom' = 'exhausted'): FlowNode {
  return { id, type: 'end', label: id, position: pos, config: { outcome } };
}

let edgeSeq = 0;
function edge(source: string, target: string, condition: FlowEdge['condition']): FlowEdge {
  edgeSeq++;
  return { id: `e${edgeSeq}`, source, target, priority: 0, condition };
}
const always = (): FlowEdge['condition'] => ({ type: 'always' });
const classMatch = (value: string): FlowEdge['condition'] => ({ type: 'class_match', value });
const condResult = (value: boolean): FlowEdge['condition'] => ({ type: 'cond_result', value });

function graph(nodes: FlowNode[], edges: FlowEdge[]): FlowGraph {
  return { nodes, edges };
}

describe('validateFlowForPublish', () => {
  it('flags no_trigger when there is no trigger node', () => {
    const g = graph(
      [wait('w1', { mode: 'fixed', duration_ms: 300_000 }), end('e1')],
      [edge('w1', 'e1', always())]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['no_trigger']);
      expect(result.errors[0]!.node_id).toBeNull();
    }
  });

  it('flags multiple_triggers for every trigger beyond the first', () => {
    const g = graph(
      [trigger('t1'), trigger('t2'), end('e1')],
      [edge('t1', 't2', always()), edge('t2', 'e1', always())]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['multiple_triggers']);
      expect(result.errors[0]!.node_id).toBe('t2');
    }
  });

  it('flags unreachable_node for nodes not reachable from the trigger', () => {
    const g = graph([trigger('t1'), end('e1'), end('orphan')], [edge('t1', 'e1', always())]);
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['unreachable_node']);
      expect(result.errors[0]!.node_id).toBe('orphan');
    }
  });

  it('flags no_end_path for reachable nodes that cannot reach an end', () => {
    const g = graph(
      [trigger('t1'), end('e1'), actionTemplate('deadend')],
      [edge('t1', 'e1', always()), edge('t1', 'deadend', always())]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['no_end_path']);
      expect(result.errors[0]!.node_id).toBe('deadend');
    }
  });

  it('flags missing_class_edge when a declared class has no outgoing edge', () => {
    const g = graph(
      [trigger('t1'), classify('c1', ['hot', 'cold']), end('e1')],
      [
        edge('t1', 'c1', always()),
        edge('c1', 'e1', classMatch('hot')),
        edge('c1', 'e1', classMatch('no_reply')),
        edge('c1', 'e1', always()),
      ]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['missing_class_edge']);
      expect(result.errors[0]!.node_id).toBe('c1');
    }
  });

  it('flags missing_no_reply_edge when there is no class_match "no_reply" edge', () => {
    const g = graph(
      [trigger('t1'), classify('c1', ['hot']), end('e1')],
      [edge('t1', 'c1', always()), edge('c1', 'e1', classMatch('hot')), edge('c1', 'e1', always())]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['missing_no_reply_edge']);
    }
  });

  it('flags missing_always_fallback when there is no always edge', () => {
    const g = graph(
      [trigger('t1'), classify('c1', ['hot']), end('e1')],
      [edge('t1', 'c1', always()), edge('c1', 'e1', classMatch('hot')), edge('c1', 'e1', classMatch('no_reply'))]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['missing_always_fallback']);
    }
  });

  it('flags grace_too_short when grace_timeout_ms is below the 15min floor', () => {
    const g = graph(
      [trigger('t1'), classify('c1', ['hot'], 500_000), end('e1')],
      [
        edge('t1', 'c1', always()),
        edge('c1', 'e1', classMatch('hot')),
        edge('c1', 'e1', classMatch('no_reply')),
        edge('c1', 'e1', always()),
      ]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['grace_too_short']);
    }
  });

  it('flags long_wait_needs_template when accumulated wait reaches 24h before an ai_message action without fallback', () => {
    const g = graph(
      [trigger('t1'), wait('w1', { mode: 'fixed', duration_ms: 86_400_000 }), actionAiMessage('a1'), end('e1')],
      [edge('t1', 'w1', always()), edge('w1', 'a1', always()), edge('a1', 'e1', always())]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['long_wait_needs_template']);
      expect(result.errors[0]!.node_id).toBe('a1');
    }
  });

  it('does not flag long_wait_needs_template when a fallback_template_id is set', () => {
    const g = graph(
      [
        trigger('t1'),
        wait('w1', { mode: 'fixed', duration_ms: 86_400_000 }),
        actionAiMessage('a1', { fallback: TEMPLATE_ID }),
        end('e1'),
      ],
      [edge('t1', 'w1', always()), edge('w1', 'a1', always()), edge('a1', 'e1', always())]
    );
    expect(validateFlowForPublish(g).ok).toBe(true);
  });

  it('flags cycle_without_wait for a cycle containing no sufficient wait node', () => {
    const g = graph(
      [trigger('t1'), condition('c1'), condition('c2'), end('e1')],
      [
        edge('t1', 'c1', always()),
        edge('c1', 'c2', condResult(true)),
        edge('c2', 'c1', condResult(true)),
        edge('c1', 'e1', condResult(false)),
        edge('c2', 'e1', condResult(false)),
      ]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['cycle_without_wait']);
    }
  });

  it('does not flag cycle_without_wait when the cycle contains a sufficient wait node', () => {
    const g = graph(
      [trigger('t1'), condition('c1'), wait('w1', { mode: 'fixed', duration_ms: 300_000 }), end('e1')],
      [
        edge('t1', 'c1', always()),
        edge('c1', 'w1', condResult(true)),
        edge('w1', 'c1', always()),
        edge('c1', 'e1', condResult(false)),
      ]
    );
    expect(validateFlowForPublish(g).ok).toBe(true);
  });

  // A regression fixture for the SCC-based cycle_without_wait check: A and B
  // form a cycle with no wait in it; C is a *separate* cycle with A that DOES
  // have a sufficient wait. A naive "does the whole component contain a wait"
  // check would merge A/B/C into one component (since C links back into A)
  // and wrongly conclude the component is safe. Removing sufficient-wait
  // nodes before computing SCCs (the actual algorithm) keeps A<->B a cycle on
  // its own and correctly flags it.
  it('flags cycle_without_wait when a wait-free cycle shares a node with a wait-guarded one', () => {
    const g = graph(
      [trigger('t1'), condition('A'), condition('B'), wait('C', { mode: 'fixed', duration_ms: 300_000 }), end('end1')],
      [
        edge('t1', 'A', always()),
        edge('A', 'B', condResult(true)),
        edge('B', 'A', condResult(true)),
        edge('A', 'C', condResult(false)),
        edge('C', 'A', always()),
        edge('B', 'end1', condResult(false)),
      ]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['cycle_without_wait']);
    }
  });

  it('does not flag max_steps_exceeded for 28 waits (30 boxes) — the wait counts, the trigger and the end do not', () => {
    const waitNodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    let prev = 't1';
    for (let i = 1; i <= 28; i++) {
      const id = `w${i}`;
      waitNodes.push(wait(id, { mode: 'fixed', duration_ms: 300_000 }));
      edges.push(edge(prev, id, always()));
      prev = id;
    }
    edges.push(edge(prev, 'e1', always()));
    const g = graph([trigger('t1'), ...waitNodes, end('e1')], edges); // 30 boxes, 28 counted steps
    expect(validateFlowForPublish(g).ok).toBe(true);
  });

  it('also publishes 29 waits (31 boxes): the trigger and the end are not a step the client feels', () => {
    // Este fixture ERA o limite: 29 esperas + gatilho + fim davam 31 passos e
    // reprovavam, embora só as esperas cheguem ao cliente (DeskcommCRM #2965).
    const waitNodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    let prev = 't1';
    for (let i = 1; i <= 29; i++) {
      const id = `w${i}`;
      waitNodes.push(wait(id, { mode: 'fixed', duration_ms: 300_000 }));
      edges.push(edge(prev, id, always()));
      prev = id;
    }
    edges.push(edge(prev, 'e1', always()));
    const g = graph([trigger('t1'), ...waitNodes, end('e1')], edges);
    expect(validateFlowForPublish(g).ok).toBe(true);
  });

  /**
   * O teto de passos conta o que o CLIENTE sente — portado do projeto original
   * (DeskcommCRM, PR #2965 de @webtecnica). A régua antiga dava o mesmo peso a
   * todo nó do caminho: gatilho, condição e fim valiam uma mensagem cada.
   */
  describe('o teto conta o que o cliente sente', () => {
    const codigos = (r: ReturnType<typeof validateFlowForPublish>) => (r.ok ? [] : r.errors.map((e) => e.code));

    /** `n` mensagens em linha: o caminho mais longo conta exatamente `n` passos. */
    function mensagens(n: number): FlowGraph {
      const nodes: FlowNode[] = [trigger('t1')];
      const edges: FlowEdge[] = [];
      let anterior = 't1';
      for (let i = 1; i <= n; i++) {
        nodes.push(actionTemplate(`a${i}`));
        edges.push(edge(anterior, `a${i}`, always()));
        anterior = `a${i}`;
      }
      nodes.push(end('fim'));
      edges.push(edge(anterior, 'fim', always()));
      return graph(nodes, edges);
    }

    it('publica com 30 passos contados, e reprova no 31º — o teto continua sendo 30', () => {
      expect(validateFlowForPublish(mensagens(30))).toEqual({ ok: true });

      const r = validateFlowForPublish(mensagens(31));
      expect(codigos(r)).toEqual(['max_steps_exceeded']);
      if (r.ok) return;
      expect(r.errors[0]!.message).toMatch(/30 passos que o cliente sente/);
    });

    it('a espera pesa igual à mensagem: 16 toques com espera (32 passos) reprovam', () => {
      const nodes: FlowNode[] = [trigger('t1')];
      const edges: FlowEdge[] = [];
      let anterior = 't1';
      for (let toque = 1; toque <= 16; toque++) {
        nodes.push(actionTemplate(`a${toque}`), wait(`w${toque}`, { mode: 'fixed', duration_ms: 300_000 }));
        edges.push(edge(anterior, `a${toque}`, always()), edge(`a${toque}`, `w${toque}`, always()));
        anterior = `w${toque}`;
      }
      nodes.push(end('fim'));
      edges.push(edge(anterior, 'fim', always()));

      expect(codigos(validateFlowForPublish(graph(nodes, edges)))).toContain('max_steps_exceeded');
    });

    it('publica 10 toques com uma condição em cada (32 caixas, 20 passos sentidos)', () => {
      // Antes: 32 caixas = 32 passos, recusado. A condição decide o caminho e
      // não chega ao cliente.
      const nodes: FlowNode[] = [trigger('t1')];
      const edges: FlowEdge[] = [];
      let anterior = 't1';
      for (let toque = 1; toque <= 10; toque++) {
        nodes.push(
          actionTemplate(`msg${toque}`),
          wait(`espera${toque}`, { mode: 'fixed', duration_ms: 300_000 }),
          condition(`confere${toque}`),
        );
        edges.push(
          edge(anterior, `msg${toque}`, always()),
          edge(`msg${toque}`, `espera${toque}`, always()),
          edge(`espera${toque}`, `confere${toque}`, always()),
        );
        if (toque < 10) edges.push(edge(`confere${toque}`, 'fim', condResult(true)));
        anterior = `confere${toque}`;
      }
      nodes.push(end('fim'));
      edges.push(edge(anterior, 'fim', always()));

      expect(nodes.length).toBe(32);
      expect(validateFlowForPublish(graph(nodes, edges))).toEqual({ ok: true });
    });

    it('classifica todo tipo de nó: contam a mensagem e o que faz esperar', () => {
      expect(Object.keys(CONTA_NO_TETO).sort()).toEqual([...NODE_TYPES].sort());
      expect(NODE_TYPES.filter((tipo) => CONTA_NO_TETO[tipo]).sort()).toEqual(
        ['action', 'ai_classify', 'match_reply', 'wait'].sort(),
      );
    });
  });

  /**
   * O SEGUNDO teto: o do MOTOR (DeskcommCRM, PR #2965). O relógio conta TICKS e
   * mata a inscrição acima de 80. Contando só o que o cliente sente, um caminho
   * cheio de condições publicaria e morreria no meio.
   */
  describe('o motor também tem teto', () => {
    const codigos = (r: ReturnType<typeof validateFlowForPublish>) => (r.ok ? [] : r.errors.map((e) => e.code));

    /** `n` toques, cada um mensagem → condição → condição → espera. */
    function toques(n: number): FlowGraph {
      const nodes: FlowNode[] = [trigger('t1')];
      const edges: FlowEdge[] = [];
      let anterior = 't1';
      for (let i = 1; i <= n; i++) {
        nodes.push(
          actionTemplate(`msg${i}`),
          condition(`c${i}a`),
          condition(`c${i}b`),
          wait(`espera${i}`, { mode: 'fixed', duration_ms: 300_000 }),
        );
        edges.push(
          edge(anterior, `msg${i}`, always()),
          edge(`msg${i}`, `c${i}a`, always()),
          edge(`c${i}a`, `c${i}b`, always()),
          edge(`c${i}b`, `espera${i}`, always()),
        );
        anterior = `espera${i}`;
      }
      nodes.push(end('fim'));
      edges.push(edge(anterior, 'fim', always()));
      return graph(nodes, edges);
    }

    it('diz quanto cada tipo de nó custa em ticks — a régua é completa', () => {
      expect(Object.keys(CUSTO_NO_MOTOR).sort()).toEqual([...NODE_TYPES].sort());
      expect(CUSTO_NO_MOTOR.trigger).toBe(1);
      expect(CUSTO_NO_MOTOR.wait).toBe(2);
      expect(CUSTO_NO_MOTOR.end).toBe(1);
      expect(CUSTO_NO_MOTOR.action).toBe(2);
      expect(CUSTO_NO_MOTOR.condition).toBe(1);
    });

    it('recusa 14 toques: 86 ticks no motor, com só 28 passos sentidos', () => {
      const g = toques(14);
      // 1 gatilho + 14 × (mensagem 2 + condição 1 + condição 1 + espera 2) + 1 fim = 86.
      expect(custoNoMotorDoFluxo(g).total).toBe(86);
      expect(custoNoMotorDoFluxo(g).total).toBeGreaterThan(TETO_DE_PASSOS_DO_MOTOR);
      expect(codigos(validateFlowForPublish(g))).toEqual(['max_engine_steps_exceeded']);
    });

    it('publica 13 toques, que cabem no orçamento do motor (80 ticks)', () => {
      const g = toques(13);
      expect(custoNoMotorDoFluxo(g).total).toBe(80);
      expect(validateFlowForPublish(g)).toEqual({ ok: true });
    });

    /**
     * O ciclo do `repeat` no teto do motor (porte do upstream #3022). A régua
     * antiga parava na primeira aresta que entra num ciclo: o `repeat` (até 20
     * voltas) não era multiplicado por nada, e o que só se alcança DEPOIS do
     * ciclo nunca era somado. O fluxo publicava e morria no motor com `max_steps`.
     */
    describe('o ciclo do repeat entra no teto do motor', () => {
      const corpo = { type: 'branch', branch_id: 'body' } as const;
      const feito = { type: 'branch', branch_id: 'done' } as const;

      /** `trigger → repeat(max_count) → [mensagem → espera] → repeat → fim`. */
      function repeatComVoltas(maxCount: number, label = 'r1'): FlowGraph {
        return graph(
          [
            trigger('t1'),
            { id: 'r1', type: 'repeat', label, position: pos, config: { max_count: maxCount } },
            actionTemplate('msg1'),
            wait('w1', { mode: 'fixed', duration_ms: 300_000 }),
            end('fim'),
          ],
          [
            edge('t1', 'r1', always()),
            edge('r1', 'msg1', corpo),
            edge('msg1', 'w1', always()),
            edge('w1', 'r1', always()),
            edge('r1', 'fim', feito),
            edge('r1', 'fim', always()),
          ],
        );
      }

      /** O `repeat` de UMA volta com `n` toques (mensagem → condição → condição → espera) depois do `done`. */
      function repeatComCauda(n: number): FlowGraph {
        const nodes: FlowNode[] = [
          trigger('t1'),
          { id: 'r1', type: 'repeat', label: 'r1', position: pos, config: { max_count: 1 } },
          actionTemplate('msg1'),
          wait('w1', { mode: 'fixed', duration_ms: 300_000 }),
        ];
        const edges: FlowEdge[] = [
          edge('t1', 'r1', always()),
          edge('r1', 'msg1', corpo),
          edge('msg1', 'w1', always()),
          edge('w1', 'r1', always()),
          edge('r1', 'fim', always()),
        ];
        let anterior = 'r1';
        for (let i = 1; i <= n; i++) {
          nodes.push(
            actionTemplate(`cauda${i}`),
            condition(`c${i}a`),
            condition(`c${i}b`),
            wait(`espera${i}`, { mode: 'fixed', duration_ms: 300_000 }),
          );
          edges.push(
            edge(anterior, `cauda${i}`, i === 1 ? feito : always()),
            edge(`cauda${i}`, `c${i}a`, always()),
            edge(`c${i}a`, `c${i}b`, always()),
            edge(`c${i}b`, `espera${i}`, always()),
          );
          anterior = `espera${i}`;
        }
        nodes.push(end('fim'));
        edges.push(edge(anterior, 'fim', always()));
        return graph(nodes, edges);
      }

      it('⭐ recusa o repeat de 20 voltas: 103 ticks no motor (antes publicava)', () => {
        const g = repeatComVoltas(20);
        // 1 gatilho + 20 × (repeat 1 + mensagem 2 + espera 2) + 1 passada do `done` + 1 fim.
        expect(custoNoMotorDoFluxo(g)).toEqual({ total: 103, cicloDeRepeat: { node_id: 'r1', voltas: 20, peso: 5 } });
        expect(codigos(validateFlowForPublish(g))).toEqual(['max_engine_steps_exceeded']);
      });

      it('a recusa nomeia a caixa pelo rótulo do editor, o custo da volta e as voltas', () => {
        const r = validateFlowForPublish(repeatComVoltas(20, 'Lembretes semanais'));
        expect(r.ok).toBe(false);
        if (r.ok) return;
        expect(r.errors[0]!.message).toContain('a caixa "Lembretes semanais" repete custa 5 passos por volta');
        expect(r.errors[0]!.message).toContain('até 20 voltas');
      });

      it('a fronteira é a volta: 15 voltas publicam (78 ticks), 16 recusam (83)', () => {
        expect(custoNoMotorDoFluxo(repeatComVoltas(15)).total).toBe(78);
        expect(validateFlowForPublish(repeatComVoltas(15))).toEqual({ ok: true });
        expect(custoNoMotorDoFluxo(repeatComVoltas(16)).total).toBe(83);
        expect(codigos(validateFlowForPublish(repeatComVoltas(16)))).toEqual(['max_engine_steps_exceeded']);
      });

      it('⭐ a cauda depois do ciclo volta a contar; com 1 volta a culpa é da cadência', () => {
        const g = repeatComCauda(13);
        // 1 gatilho + 5 (a volta) + 1 (o `done`) + 13 × 6 (a cauda) + 1 fim = 86.
        expect(custoNoMotorDoFluxo(g).total).toBe(86);
        const r = validateFlowForPublish(g);
        expect(codigos(r)).toEqual(['max_engine_steps_exceeded']);
        if (r.ok) return;
        expect(r.errors[0]!.message).not.toContain('reduza as voltas');
        expect(r.errors[0]!.message).toContain('Encurte a cadência.');
      });

      it('controle: o repeat de 1 volta com a saída `done` publica', () => {
        expect(validateFlowForPublish(repeatComVoltas(1))).toEqual({ ok: true });
      });
    });
  });

  // Regression for the old per-path DFS: a width-2 "diamond" DAG re-converges
  // every layer, so the number of distinct trigger->leaf paths is 2^layers —
  // astronomically more than the old MAX_DFS_CALLS cap could enumerate for a
  // schema-legal 60-node graph, which silently truncated and could miss a
  // violation. The SCC-condensation sweep is O(V+E) regardless of path count,
  // so this must both finish fast and still catch the violator correctly.
  it('flags long_wait_needs_template in a wide reconverging DAG without blowing up', () => {
    // 27 wait layers + the action = 28 counted steps (the trigger and the end
    // do not count), so this exercises long_wait_needs_template in isolation
    // without also crossing the max_steps_exceeded boundary.
    const LAYERS = 27;
    const LAYER_WAIT_MS = 3_200_000; // 27 * 3.2M = 86.4M ms == 24h threshold
    const nodes: FlowNode[] = [trigger('t1')];
    const edges: FlowEdge[] = [];

    const layerId = (layer: number, branch: 'a' | 'b') => `d${layer}_${branch}`;

    for (let layer = 1; layer <= LAYERS; layer++) {
      nodes.push(wait(layerId(layer, 'a'), { mode: 'fixed', duration_ms: LAYER_WAIT_MS }));
      nodes.push(wait(layerId(layer, 'b'), { mode: 'fixed', duration_ms: LAYER_WAIT_MS }));

      const sources =
        layer === 1 ? (['t1', 't1'] as const) : ([layerId(layer - 1, 'a'), layerId(layer - 1, 'b')] as const);
      for (const source of sources) {
        edges.push(edge(source, layerId(layer, 'a'), always()));
        edges.push(edge(source, layerId(layer, 'b'), always()));
      }
    }

    nodes.push(actionAiMessage('act_bad')); // violator: no fallback_template_id
    nodes.push(actionTemplate('act_ok'));
    nodes.push(end('end_diamond'));
    for (const source of [layerId(LAYERS, 'a'), layerId(LAYERS, 'b')] as const) {
      edges.push(edge(source, 'act_bad', always()));
      edges.push(edge(source, 'act_ok', always()));
    }
    edges.push(edge('act_bad', 'end_diamond', always()));
    edges.push(edge('act_ok', 'end_diamond', always()));

    expect(nodes.length).toBe(58); // well within the schema's 60-node cap

    const start = performance.now();
    const result = validateFlowForPublish(graph(nodes, edges));
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(1000); // polynomial, not exponential
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(['long_wait_needs_template']);
      expect(result.errors[0]!.node_id).toBe('act_bad');
    }
  });

  it('passes a well-formed flow using all six node types', () => {
    const g = graph(
      [
        trigger('t1'),
        wait('w1', { mode: 'fixed', duration_ms: 300_000 }),
        condition('cond1'),
        classify('cl1', ['hot', 'cold']),
        actionTemplate('a_hot'),
        actionAiMessage('a_cold', { fallback: TEMPLATE_ID }),
        end('end_won', 'converted'),
        end('end_lost', 'exhausted'),
      ],
      [
        edge('t1', 'w1', always()),
        edge('w1', 'cond1', always()),
        edge('cond1', 'cl1', condResult(true)),
        edge('cond1', 'end_lost', condResult(false)),
        edge('cl1', 'a_hot', classMatch('hot')),
        edge('cl1', 'a_cold', classMatch('cold')),
        edge('cl1', 'end_lost', classMatch('no_reply')),
        edge('cl1', 'end_lost', always()),
        edge('a_hot', 'end_won', always()),
        edge('a_cold', 'end_won', always()),
      ]
    );
    const result = validateFlowForPublish(g);
    expect(result.ok).toBe(true);
  });
});

/**
 * Cobertura por ramo no modo 'per_check'. A regra é NOVA e vale só para a forma
 * nova: um nó de condição combinado continua publicando sob as mesmas exigências
 * de sempre, senão o publish passaria a reprovar fluxo que já está rodando.
 */
describe('validateFlowForPublish — cobertura por ramo (per_check)', () => {
  const VIP = { id: 'chk_vip', label: 'Cliente VIP', field: 'tag' as const, op: 'contains' as const, value: 'vip' };
  const FRIO = { id: 'chk_frio', field: 'steps_taken' as const, op: 'gte' as const, value: 3 };
  const branch = (branchId: string): FlowEdge['condition'] => ({ type: 'branch', branch_id: branchId });

  function perCheck(id: string): FlowNode {
    return {
      id,
      type: 'condition',
      label: id,
      position: pos,
      config: { combinator: 'and', branching: 'per_check', checks: [VIP, FRIO] },
    };
  }

  /** trigger -> c1 -> (ramos) -> end. `extra` são as arestas de saída do nó de condição. */
  function comRamos(extra: FlowEdge[]): FlowGraph {
    return graph(
      [trigger('t1'), perCheck('c1'), end('fim')],
      [edge('t1', 'c1', always()), ...extra]
    );
  }

  it('publica quando toda saída, inclusive a de "nenhuma delas", tem destino', () => {
    const result = validateFlowForPublish(
      comRamos([
        edge('c1', 'fim', branch('chk_vip')),
        edge('c1', 'fim', branch('chk_frio')),
        edge('c1', 'fim', always()),
      ])
    );
    expect(result).toEqual({ ok: true });
  });

  it('reprova nomeando a REGRA que ficou sem saída, não "o nó está incompleto"', () => {
    const result = validateFlowForPublish(
      comRamos([edge('c1', 'fim', branch('chk_vip')), edge('c1', 'fim', always())])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const semSaida = result.errors.filter((e) => e.code === 'missing_branch_edge');
    expect(semSaida).toHaveLength(1);
    expect(semSaida[0]!.branch_id).toBe('chk_frio');
    expect(semSaida[0]!.node_id).toBe('c1');
  });

  it('usa o rótulo que o usuário escreveu na mensagem', () => {
    const result = validateFlowForPublish(
      comRamos([edge('c1', 'fim', branch('chk_frio')), edge('c1', 'fim', always())])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.find((e) => e.branch_id === 'chk_vip')!.message).toContain('Cliente VIP');
  });

  it('sem rótulo, quem descreve a regra é o vocabulário — nunca o id cru', () => {
    const result = validateFlowForPublish(
      comRamos([edge('c1', 'fim', branch('chk_vip')), edge('c1', 'fim', always())])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const msg = result.errors.find((e) => e.branch_id === 'chk_frio')!.message;
    expect(msg).not.toContain('chk_frio');
    expect(msg).not.toContain('steps_taken');
    expect(msg).toMatch(/passos/i);
  });

  it('reprova quando falta a saída "nenhuma delas" — é ela que impede lead parado', () => {
    const result = validateFlowForPublish(
      comRamos([edge('c1', 'fim', branch('chk_vip')), edge('c1', 'fim', branch('chk_frio'))])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const semEscape = result.errors.filter((e) => e.code === 'missing_always_fallback');
    expect(semEscape).toHaveLength(1);
    expect(semEscape[0]!.branch_id).toBe('else');
  });

  it('NÃO aplica a regra nova a um nó combinado — fluxo v1 publica como sempre publicou', () => {
    // Mesmas duas regras, modo de hoje, e só a saída do "sim" ligada: sob a regra
    // do per_check isto teria 2 erros. Em combinado tem que continuar passando.
    const combinado: FlowNode = {
      id: 'c1',
      type: 'condition',
      label: 'c1',
      position: pos,
      config: { combinator: 'and', checks: [VIP, FRIO] },
    };
    const g = graph(
      [trigger('t1'), combinado, end('fim')],
      [edge('t1', 'c1', always()), edge('c1', 'fim', condResult(true))]
    );
    expect(validateFlowForPublish(g)).toEqual({ ok: true });
  });
});

/**
 * Terceira ocorrência da mesma classe de defeito, apontada pelo DevVivo: a
 * cobertura de classes exigia aresta `class_match` por classe e para
 * `no_reply`. Num nó já migrado para ramos nomeados as arestas são `branch` —
 * então um grafo VÁLIDO era reprovado no publish, e o operador ficava sem
 * conseguir publicar sem entender por quê.
 */
describe('validateFlowForPublish — cobertura por ramo num ai_classify migrado', () => {
  const RAMOS = [
    { id: 'br_quente', label: 'quente' },
    { id: 'br_frio', label: 'frio' },
  ];
  const branch = (branchId: string): FlowEdge['condition'] => ({ type: 'branch', branch_id: branchId });

  function classifyV2(id: string): FlowNode {
    return {
      id,
      type: 'ai_classify',
      label: id,
      position: pos,
      config: { classes: ['quente', 'frio'], branches: RAMOS, grace_timeout_ms: 900_000, target: 'last_reply' },
    };
  }

  function grafo(saidas: FlowEdge[]): FlowGraph {
    return graph(
      [trigger('t1'), classifyV2('ac1'), end('fim')],
      [edge('t1', 'ac1', always()), ...saidas]
    );
  }

  it('publica um grafo v2 com uma aresta por ramo — sem exigir class_match nenhum', () => {
    const result = validateFlowForPublish(
      grafo([
        edge('ac1', 'fim', branch('br_quente')),
        edge('ac1', 'fim', branch('br_frio')),
        edge('ac1', 'fim', branch('no_reply')),
        edge('ac1', 'fim', always()),
      ])
    );
    expect(result).toEqual({ ok: true });
  });

  it('reprova nomeando a CLASSE que ficou sem saída', () => {
    const result = validateFlowForPublish(
      grafo([
        edge('ac1', 'fim', branch('br_quente')),
        edge('ac1', 'fim', branch('no_reply')),
        edge('ac1', 'fim', always()),
      ])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const semSaida = result.errors.filter((e) => e.code === 'missing_branch_edge');
    expect(semSaida).toHaveLength(1);
    expect(semSaida[0]!.branch_id).toBe('br_frio');
    expect(semSaida[0]!.message).toContain('frio');
  });

  it('reprova quando falta a saída de quem não respondeu', () => {
    const result = validateFlowForPublish(
      grafo([
        edge('ac1', 'fim', branch('br_quente')),
        edge('ac1', 'fim', branch('br_frio')),
        edge('ac1', 'fim', always()),
      ])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.branch_id === 'no_reply')).toBe(true);
  });
});

describe('validateFlowForPublish — cobertura por ramo num match_reply', () => {
  const RAMOS = [
    { id: 'br_sim', label: 'Sim', op: 'eq' as const, pattern: 'sim' },
    { id: 'br_nao', label: 'Não', op: 'contains' as const, pattern: 'nao' },
  ];
  const branch = (branchId: string): FlowEdge['condition'] => ({ type: 'branch', branch_id: branchId });

  function matchV2(id: string): FlowNode {
    return {
      id,
      type: 'match_reply',
      label: id,
      position: pos,
      config: { branches: RAMOS, grace_timeout_ms: 900_000 },
    };
  }

  function grafo(saidas: FlowEdge[]): FlowGraph {
    return graph(
      [trigger('t1'), matchV2('mr1'), end('fim')],
      [edge('t1', 'mr1', always()), ...saidas]
    );
  }

  it('publica com uma aresta por ramo + no_reply + always', () => {
    const result = validateFlowForPublish(
      grafo([
        edge('mr1', 'fim', branch('br_sim')),
        edge('mr1', 'fim', branch('br_nao')),
        edge('mr1', 'fim', branch('no_reply')),
        edge('mr1', 'fim', always()),
      ])
    );
    expect(result).toEqual({ ok: true });
  });

  it('reprova ramo declarado sem saída', () => {
    const result = validateFlowForPublish(
      grafo([
        edge('mr1', 'fim', branch('br_sim')),
        edge('mr1', 'fim', branch('no_reply')),
        edge('mr1', 'fim', always()),
      ])
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const semSaida = result.errors.filter((e) => e.code === 'missing_branch_edge');
    expect(semSaida).toHaveLength(1);
    expect(semSaida[0]!.branch_id).toBe('br_nao');
  });
});

describe('validateFlowForPublish — cobertura por ramo num repeat', () => {
  const branch = (branchId: string): FlowEdge['condition'] => ({ type: 'branch', branch_id: branchId });

  function repeatNode(id: string): FlowNode {
    return { id, type: 'repeat', label: id, position: pos, config: { max_count: 12 } };
  }

  it('publica com body + done + always e um wait no ciclo', () => {
    const result = validateFlowForPublish(
      graph(
        [
          trigger('t1'),
          repeatNode('rp1'),
          wait('w1', { mode: 'fixed', duration_ms: 300_000 }),
          end('fim'),
        ],
        [
          edge('t1', 'rp1', always()),
          edge('rp1', 'w1', branch('body')),
          edge('rp1', 'fim', branch('done')),
          edge('rp1', 'fim', always()),
          edge('w1', 'rp1', always()),
        ]
      )
    );
    expect(result).toEqual({ ok: true });
  });

  it('reprova sem a saída de próxima volta', () => {
    const result = validateFlowForPublish(
      graph(
        [trigger('t1'), repeatNode('rp1'), end('fim')],
        [
          edge('t1', 'rp1', always()),
          edge('rp1', 'fim', branch('done')),
          edge('rp1', 'fim', always()),
        ]
      )
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.branch_id === 'body')).toBe(true);
  });
});

describe('validateFlowForPublish — modelo aprovado de fora das 24h (passo de texto/mídia)', () => {
  const NUMERO_A = '11111111-1111-4111-8111-111111111111';
  const NUMERO_B = '22222222-2222-4222-8222-222222222222';
  const MIDIA = '33333333-3333-4333-8333-333333333333';
  const COM_FOTO = [
    { type: 'HEADER', format: 'IMAGE' },
    { type: 'BODY', text: 'Oi {{1}}, tudo bem?' },
  ];
  const modelo = (o: Partial<ModeloDoNumero> = {}): ModeloDoNumero => ({
    name: 'retomada_generica',
    language: 'pt_BR',
    status: 'APPROVED',
    channel_session_id: NUMERO_A,
    components: COM_FOTO,
    parameter_format: 'POSITIONAL',
    saved_values: {},
    ...o,
  });
  const usa = { name: 'retomada_generica', language: 'pt_BR', values: { '1': '{{primeiro_nome}}' } };
  function fluxo(config: Extract<FlowNode, { type: 'action' }>['config']): FlowGraph {
    return graph(
      [trigger('t1'), { id: 'a1', type: 'action', label: 'Passo', position: pos, config }, end('e1')],
      [edge('t1', 'a1', always()), edge('a1', 'e1', always())],
    );
  }
  const midia = (extra: object = {}) => fluxo({ mode: 'media', media_id: MIDIA, modelo_fora_da_janela: usa, ...extra });
  const codigos = (r: ReturnType<typeof validateFlowForPublish>) => (r.ok ? [] : r.errors.map((e) => e.code));

  it('passo de mídia com modelo aprovado: a foto do passo preenche o cabeçalho, publica', () => {
    expect(codigos(validateFlowForPublish(midia(), { modelos: [modelo()] }))).toEqual([]);
  });

  it('modelo que não existe na conta: modelo_inexistente', () => {
    expect(codigos(validateFlowForPublish(midia(), { modelos: [] }))).toEqual(['modelo_inexistente']);
  });

  it('modelo pendente: modelo_nao_aprovado', () => {
    expect(codigos(validateFlowForPublish(midia(), { modelos: [modelo({ status: 'PENDING' })] }))).toEqual([
      'modelo_nao_aprovado',
    ]);
  });

  it('campo do corpo em branco: modelo_sem_valor, nomeando o campo', () => {
    const r = validateFlowForPublish(
      fluxo({ mode: 'media', media_id: MIDIA, modelo_fora_da_janela: { ...usa, values: { '1': '  ' } } }),
      { modelos: [modelo()] },
    );
    expect(codigos(r)).toEqual(['modelo_sem_valor']);
    if (!r.ok) expect(r.errors[0]!.message).toContain('corpo {{1}}');
  });

  it('passo de TEXTO com modelo de cabeçalho de imagem e sem link: modelo_sem_valor no cabeçalho', () => {
    const r = validateFlowForPublish(fluxo({ mode: 'text', body: 'Oi', modelo_fora_da_janela: usa }), {
      modelos: [modelo()],
    });
    expect(codigos(r)).toEqual(['modelo_sem_valor']);
    if (!r.ok) expect(r.errors[0]!.message).toContain('cabeçalho {{1}}');
  });

  it('passo de texto: o link salvo no modelo preenche o cabeçalho, publica', () => {
    const r = validateFlowForPublish(fluxo({ mode: 'text', body: 'Oi', modelo_fora_da_janela: usa }), {
      modelos: [modelo({ saved_values: { 'header:1': 'https://exemplo.test/foto.jpg' } })],
    });
    expect(codigos(r)).toEqual([]);
  });

  it('número fixo no passo: o modelo tem de existir NAQUELE número', () => {
    expect(
      codigos(validateFlowForPublish(midia({ channel_session_id: NUMERO_B }), { modelos: [modelo()] })),
    ).toEqual(['modelo_inexistente']);
    expect(
      codigos(
        validateFlowForPublish(midia({ channel_session_id: NUMERO_B }), {
          modelos: [modelo(), modelo({ channel_session_id: NUMERO_B })],
        }),
      ),
    ).toEqual([]);
  });

  it('sem o que a rota lê do banco, a conferência não roda (recusa o visível, não o incerto)', () => {
    expect(codigos(validateFlowForPublish(midia()))).toEqual([]);
  });

  it('nomesDeModeloCitados devolve só os modelos dos passos de texto/mídia', () => {
    expect(nomesDeModeloCitados(midia().nodes)).toEqual(['retomada_generica']);
    expect(nomesDeModeloCitados(fluxo({ mode: 'text', body: 'Oi' }).nodes)).toEqual([]);
  });
});
