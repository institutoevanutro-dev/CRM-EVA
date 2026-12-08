/**
 * Um PostgREST de mentira, com estado, para testar rota contra dado que muda.
 *
 * Só o que as rotas de pedido LGPD, de campanha e a cópia da Clinicorp usam: `select/eq/neq/in/gt/gte/lt/order/limit/range`,
 * `not(…, "is", null)`, a contagem `select(…, { count, head })`, `maybeSingle/single`, `insert`,
 * `update`, `upsert`, `delete` e `rpc` (espionado). `from` também é espionado: é como o teste conta
 * quantas consultas uma rota faz por tabela (N+1). Embutidos do `select` são
 * ignorados, com uma exceção: filtro em relação (`or(..., { referencedTable })`)
 * lê o `select` para saber se a relação está embutida e se é `!inner`. Os filtros são
 * aplicados de verdade: é o que deixa o teste de isolamento entre organizações
 * falhar quando a rota esquece o `organization_id`.
 */
import { vi } from "vitest";

export type Linha = Record<string, unknown>;
type Resposta = {
  data: unknown;
  error: { code: string; message: string; details?: string } | null;
  count?: number;
};

/** Bytes que cada uuid ocupa na URL de um `.in()` (36 + a vírgula codificada). */
const BYTES_POR_ID = 39;

export function supabaseEmMemoria(
  tabelas: Record<string, Linha[]>,
  /**
   * `maxRows` imita o corte do PostgREST (1.000 no Supabase): a resposta com
   * linhas para nesse número em silêncio, e só a contagem (`head`) é exata.
   */
  /**
   * `tetoDoHeader` imita o que acontece com um `.in()` grande demais: o PostgREST
   * devolve a query no header `Content-Location`, o Node recusa header acima de
   * 16 KB e o postgrest-js entrega um erro de REDE (`code` vazio, a causa só em
   * `details`). Ver `lib/supabase/em-lotes.ts`.
   */
  opcoes: { maxRows?: number; tetoDoHeader?: number } = {},
) {
  let seq = 0;
  /** Erro devolvido pela próxima gravação nessa tabela (simula recusa do banco). */
  const recusar: Record<string, { code: string; message: string } | undefined> = {};
  const rpc = vi.fn(async () => ({ data: null, error: null }));

  function from(tabela: string) {
    const linhas = (tabelas[tabela] ??= []);
    const filtros: Array<(l: Linha) => boolean> = [];
    let acao:
      | { tipo: "select" }
      | { tipo: "insert"; linha: Linha | Linha[] }
      | { tipo: "update"; patch: Linha }
      | { tipo: "upsert"; linha: Linha | Linha[]; chaves: string[]; ignorar?: boolean }
      | { tipo: "delete" } = {
      tipo: "select",
    };
    let limite = Infinity;
    let inicio = 0;
    let soContar = false;
    let comContagem = false;
    let estourouOHeader = false;
    let descPor: string | null = null;
    let colunas = "";
    /** Filtros de `or(..., { referencedTable })`: o efeito depende do `!inner` no `select`. */
    const filtrosDeRelacao: Array<{ relacao: string; casa: (l: Linha) => boolean }> = [];

    function executar(): Resposta {
      if (acao.tipo !== "select" && recusar[tabela]) return { data: null, error: recusar[tabela]! };
      if (acao.tipo === "insert") {
        const criadas = (Array.isArray(acao.linha) ? acao.linha : [acao.linha]).map((linha) => ({
          id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
          ...linha,
        }));
        linhas.push(...criadas);
        return { data: criadas, error: null };
      }
      if (acao.tipo === "upsert") {
        const { chaves, ignorar } = acao;
        const gravadas = (Array.isArray(acao.linha) ? acao.linha : [acao.linha]).map((linha) => {
          const existente = linhas.find((l) => chaves.every((c) => l[c] === linha[c]));
          if (existente) return ignorar ? existente : Object.assign(existente, linha);
          const nova = { ...linha };
          linhas.push(nova);
          return nova;
        });
        return { data: gravadas, error: null };
      }
      if (estourouOHeader) {
        return {
          data: null,
          error: {
            code: "",
            message: "TypeError: fetch failed",
            details:
              "TypeError: fetch failed\n\nCaused by: HeadersOverflowError: Headers Overflow Error (UND_ERR_HEADERS_OVERFLOW)\n    at Parser.trackHeader (node:internal/deps/undici/undici:1:1)",
          },
        };
      }
      let todas = linhas.filter((l) => filtros.every((f) => f(l)));
      // Como no PostgREST: com `!inner` a linha-pai some quando o embutido não
      // casa; sem ele a linha fica e só o embutido vem nulo. Cortar sempre
      // deixaria verde a rota que perdesse o `!inner`.
      for (const { relacao, casa } of filtrosDeRelacao) {
        if (acao.tipo !== "select") throw new Error("dublê: filtro em relação só em leitura");
        const embute = new RegExp(`(?:^|[\\s,])${relacao}\\s*(?::[^(,!]*)?((?:![A-Za-z_0-9]+)*)\\s*\\(`).exec(colunas);
        if (!embute) throw new Error(`dublê: o select não embute "${relacao}" (referencedTable)`);
        todas = embute[1]!.includes("!inner")
          ? todas.filter(casa)
          : todas.map((l) => (casa(l) ? l : { ...l, [relacao]: null }));
      }
      if (descPor) {
        const c = descPor;
        todas.sort((a, b) => (String(a[c]) < String(b[c]) ? 1 : String(a[c]) > String(b[c]) ? -1 : 0));
      }
      if (soContar) return { data: null, error: null, count: todas.length };
      if (acao.tipo === "delete") {
        for (const l of todas) linhas.splice(linhas.indexOf(l), 1);
        return { data: todas, error: null, count: todas.length };
      }
      const achadas = todas.slice(inicio, inicio + Math.min(limite, opcoes.maxRows ?? Infinity));
      if (acao.tipo === "update") for (const l of achadas) Object.assign(l, acao.patch);
      return comContagem ? { data: achadas, error: null, count: todas.length } : { data: achadas, error: null };
    }
    const uma = (obrigatoria: boolean) => async (): Promise<Resposta> => {
      const r = executar();
      if (r.error) return r;
      const [primeira] = r.data as Linha[];
      if (!primeira && obrigatoria) return { data: null, error: { code: "PGRST116", message: "no rows" } };
      return { data: primeira ?? null, error: null };
    };

    const q = {
      select: (doSelect?: string, opcoes?: { count?: string; head?: boolean }) => (
        (colunas = doSelect ?? ""),
        (soContar = !!(opcoes?.count && opcoes.head)),
        (comContagem = !!(opcoes?.count && !opcoes.head)),
        q
      ),
      eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
      in: (c: string, vs: unknown[]) => {
        if (opcoes.tetoDoHeader !== undefined && vs.length * BYTES_POR_ID > opcoes.tetoDoHeader) estourouOHeader = true;
        filtros.push((l) => vs.includes(l[c]));
        return q;
      },
      // Só `coluna.ilike.%termo%` separados por vírgula — a busca por nome ou telefone.
      // Com `referencedTable`, o filtro vale para a relação embutida; o que ele
      // faz com a linha-pai depende do `!inner` (ver `executar`).
      or: (filtro: string, daRelacao?: { referencedTable?: string }) => {
        const termos = filtro.split(",").map((parte) => {
          const m = /^([a-z_]+)\.ilike\.%(.*)%$/.exec(parte);
          if (!m) throw new Error(`or() não suportado no dublê: ${parte}`);
          return { coluna: m[1]!, termo: m[2]!.toLowerCase() };
        });
        const relacao = daRelacao?.referencedTable;
        const casa = (l: Linha) => {
          const embutido = relacao ? l[relacao] : l;
          const alvo = (Array.isArray(embutido) ? embutido[0] : embutido) as Linha | null | undefined;
          return !!alvo && termos.some((t) => String(alvo[t.coluna] ?? "").toLowerCase().includes(t.termo));
        };
        if (relacao) filtrosDeRelacao.push({ relacao, casa });
        else filtros.push(casa);
        return q;
      },
      gt: (c: string, v: unknown) => (filtros.push((l) => String(l[c]) > String(v)), q),
      neq: (c: string, v: unknown) => (filtros.push((l) => l[c] !== v), q),
      // Só `not(coluna, "is", null)` — "o carimbo existe".
      not: (c: string, _op: "is", _v: null) => (filtros.push((l) => l[c] !== null && l[c] !== undefined), q),
      gte: (c: string, v: unknown) => (filtros.push((l) => String(l[c]) >= String(v)), q),
      lt: (c: string, v: unknown) => (filtros.push((l) => String(l[c]) < String(v)), q),
      // Só `is(coluna, null)` — "o carimbo não existe". `coluna->>chave` lê a
      // chave do jsonb, como o PostgREST.
      is: (c: string, _v: null) => {
        const [coluna, chave] = c.split("->>");
        const valor = (l: Linha) => (chave === undefined ? l[coluna!] : (l[coluna!] as Linha | null | undefined)?.[chave]);
        filtros.push((l) => valor(l) === null || valor(l) === undefined);
        return q;
      },
      // Só a ordem descendente reordena: as rotas LGPD contam com a ordem de
      // inserção nas consultas ascendentes, e ela continua igual.
      order: (c: string, o?: { ascending?: boolean }) => ((descPor = o?.ascending === false ? c : descPor), q),
      limit: (n: number) => ((limite = n), q),
      range: (de: number, ate: number) => ((inicio = de), (limite = ate - de + 1), q),
      insert: (linha: Linha | Linha[]) => ((acao = { tipo: "insert", linha }), q),
      update: (patch: Linha) => ((acao = { tipo: "update", patch }), q),
      // `onConflict` = as colunas da chave; sem ele, `id`.
      upsert: (linha: Linha | Linha[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) => (
        (acao = { tipo: "upsert", linha, chaves: o?.onConflict?.split(",") ?? ["id"], ignorar: !!o?.ignoreDuplicates }), q
      ),
      delete: () => ((acao = { tipo: "delete" }), q),
      maybeSingle: uma(false),
      single: uma(true),
      then: (ok: (r: Resposta) => unknown, falha?: (e: unknown) => unknown) =>
        Promise.resolve(executar()).then(ok, falha),
    };
    return q;
  }

  return { cliente: { from: vi.fn(from), rpc }, tabelas, recusar, rpc };
}
