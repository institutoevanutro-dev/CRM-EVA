// @vitest-environment node
//
// Multipart real (File/FormData) precisa do realm do Node — jsdom (default do
// projeto) tem seu próprio File/FormData que corrompe o corpo ao passar pelo
// parser de multipart do NextRequest (undici). Mesmo achado documentado em
// app/api/v1/ai/skills/import/route.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { requireRole } from "@/lib/auth/require-role";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ORG_ID = "22222222-2222-4222-8222-222222222222";

/** Cada chamada a `.upsert()` em `catalog_products`, na ordem em que aconteceu. */
let upserts: Array<Array<Record<string, unknown>>> = [];

/**
 * ⚠️ POR QUE DOIS LOTES SEPARADOS, E NÃO UM SÓ COM SHAPES DIFERENTES.
 *
 * O upsert do PostgREST monta UMA sentença `... ON CONFLICT (...) DO UPDATE
 * SET col = EXCLUDED.col` para o lote inteiro — o SET não é recalculado linha
 * a linha. Um array com produto novo carregando `moeda` e produto existente
 * sem ela arriscaria a coluna ausente virar `NULL` explícito no UPDATE em vez
 * de simplesmente não ser tocada — pior que o defeito que se está corrigindo.
 * Por isso o fake abaixo espera duas chamadas distintas a `.upsert()`, uma por
 * grupo, e é isso que os testes verificam.
 */
/**
 * Erro de rede como o postgrest-js entrega: `code` VAZIO, e o código da causa só
 * em `details`, na linha "Caused by: ... (CODIGO)", seguida da pilha com a URL.
 */
const ERRO_DE_REDE = {
  code: "",
  message: "TypeError: fetch failed",
  details:
    "TypeError: fetch failed\n\nCaused by: HeadersOverflowError: Headers Overflow Error (UND_ERR_HEADERS_OVERFLOW)\n" +
    "    at fetch (https://banco.example/rest/v1/catalog_products?codigo=in.(...))",
};

function supabaseCom(
  moedaDaOrg: string,
  codigosExistentes: string[],
  /**
   * `tetoDoHeader`: um `.in()` grande demais falha como no banco de verdade
   * (`lib/supabase/em-lotes.ts`). `conferenciaFalha`: a leitura falha sempre.
   */
  opcoes: { tetoDoHeader?: number; conferenciaFalha?: boolean } = {},
) {
  return {
    from: (tabela: string) => {
      if (tabela === "organizations") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { currency: moedaDaOrg }, error: null }),
            }),
          }),
        };
      }
      // catalog_products
      return {
        select: () => ({
          eq: () => ({
            // Bytes de verdade: o que pesa no header é a lista como vai na URL.
            in: async (_coluna: string, valores: string[]) =>
              opcoes.conferenciaFalha ||
              (opcoes.tetoDoHeader && encodeURIComponent(valores.join(",")).length > opcoes.tetoDoHeader)
                ? { data: null, error: ERRO_DE_REDE }
                : {
                    data: codigosExistentes.filter((c) => valores.includes(c)).map((codigo) => ({ codigo })),
                    error: null,
                  },
          }),
        }),
        upsert: (linhas: Array<Record<string, unknown>>) => {
          upserts.push(linhas);
          return Promise.resolve({ error: null });
        },
      };
    },
  };
}

function csv(linhas: string): File {
  const conteudo = `codigo,nome,preco\n${linhas}`;
  return new File([conteudo], "catalogo.csv", { type: "text/csv" });
}

function pedido(arquivo: File): NextRequest {
  const form = new FormData();
  form.set("file", arquivo);
  return new NextRequest("http://localhost/api/v1/products/import", { method: "POST", body: form });
}

beforeEach(() => {
  vi.clearAllMocks();
  upserts = [];
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: USER_ID },
    org: { orgId: ORG_ID },
  } as never);
});

describe("POST /api/v1/products/import — reimportar não pisa a moeda de quem já existia", () => {
  it("produto NOVO herda a moeda da organização", async () => {
    vi.mocked(createClient).mockResolvedValue(supabaseCom("MXN", []) as never);
    const { POST } = await import("./route");

    await POST(pedido(csv("IP15,iPhone 15,5499,00")));

    expect(upserts).toHaveLength(1);
    expect(upserts[0]![0]).toMatchObject({ codigo: "IP15", moeda: "MXN" });
  });

  /**
   * ⚠️ O CASO QUE O REVISOR ACHOU. Quatro textos do próprio PR afirmam que "o
   * produto guarda a moeda com que nasceu" — mas o upsert incluía `moeda` para
   * TODA linha, então reimportar a mesma planilha depois de trocar a moeda da
   * organização reescrevia produto já cadastrado. Este teste reprova esse
   * comportamento: para um código que já existe, a linha enviada ao upsert não
   * pode carregar a chave `moeda` — é o MESMO cuidado que o comentário do
   * arquivo já declara para `descricao`, `imagem_url` e `ativo`.
   */
  it("produto EXISTENTE não tem a moeda tocada, mesmo se a organização mudou de moeda", async () => {
    vi.mocked(createClient).mockResolvedValue(supabaseCom("MXN", ["AND-01"]) as never);
    const { POST } = await import("./route");

    await POST(pedido(csv("AND-01,Galaxy S24,3999,00")));

    const linhaExistente = upserts.flat().find((l) => l.codigo === "AND-01");
    expect(linhaExistente).toBeDefined();
    expect(linhaExistente).not.toHaveProperty("moeda");
  });

  it("planilha com os dois casos grava cada grupo no shape certo", async () => {
    vi.mocked(createClient).mockResolvedValue(supabaseCom("USD", ["AND-01"]) as never);
    const { POST } = await import("./route");

    await POST(
      pedido(csv("IP15,iPhone 15,5499,00\nAND-01,Galaxy S24,3999,00")),
    );

    const todas = upserts.flat();
    const novo = todas.find((l) => l.codigo === "IP15");
    const existente = todas.find((l) => l.codigo === "AND-01");
    expect(novo).toMatchObject({ moeda: "USD" });
    expect(existente).not.toHaveProperty("moeda");
  });
});

describe("POST /api/v1/products/import — conferência do que já existe em planilha grande", () => {
  // Código é texto livre de até 60 letras. O lote de 300 foi medido com uuid
  // (39 bytes); 300 códigos deste tamanho estouram o mesmo header. Por isso 100.
  const codigo = (i: number) => `CATALOGO-2026-LINHA-PREMIUM-TAMANHO-UNICO-COR-GRAFITE-${String(i).padStart(4, "0")}`;
  const planilha = Array.from({ length: 450 }, (_, i) => `${codigo(i)},Produto ${i},10,00`).join("\n");

  /**
   * A conferência ia num `.in()` só, com até 500 códigos. Quando o pedido
   * falhava, o erro era descartado e TODO produto virava "novo": o resumo
   * mentia ("450 criados") e, pior, a moeda de quem já existia era reescrita,
   * que é exatamente o que o bloco de cima existe para impedir.
   */
  it("reimportar 450 produtos de código comprido não toca a moeda de nenhum e diz que foram atualizados", async () => {
    const todos = Array.from({ length: 450 }, (_, i) => codigo(i));
    vi.mocked(createClient).mockResolvedValue(supabaseCom("MXN", todos, { tetoDoHeader: 16_000 }) as never);
    const { POST } = await import("./route");

    const resposta = await POST(pedido(csv(planilha)));
    const { data } = (await resposta.json()) as { data: { criados: number; atualizados: number } };

    expect(upserts.flat().filter((l) => "moeda" in l)).toEqual([]);
    expect(data).toMatchObject({ criados: 0, atualizados: 450 });
  });

  describe("quando não dá para conferir", () => {
    let log: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      log = vi.spyOn(logger, "error").mockImplementation(() => {});
      vi.mocked(createClient).mockResolvedValue(supabaseCom("MXN", [], { conferenciaFalha: true }) as never);
    });
    afterEach(() => {
      vi.unstubAllEnvs();
      log.mockRestore();
    });

    it("nada é gravado", async () => {
      const { POST } = await import("./route");
      const resposta = await POST(pedido(csv("IP15,iPhone 15,5499,00")));

      expect(resposta.ok).toBe(false);
      expect(upserts).toHaveLength(0);
    });

    /**
     * Em produção o wrapper troca a mensagem de TODO 500 por "Erro interno.
     * Tente de novo." (`lib/api/wrappers.ts`). A frase daqui é a única que diz
     * que nada foi gravado, e a tela mostra `message` no aviso: por isso 503.
     */
    it("a tela recebe a frase que diz que nada foi importado, também em produção", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const { POST } = await import("./route");
      const resposta = await POST(pedido(csv("IP15,iPhone 15,5499,00")));
      const corpo = (await resposta.json()) as { error: { message: string } };

      expect(resposta.status).toBe(503);
      expect(corpo.error.message).toContain("Nada foi importado");
    });

    it("o log leva o código da causa, sem a URL e sem a pilha", async () => {
      const { POST } = await import("./route");
      await POST(pedido(csv("IP15,iPhone 15,5499,00")));

      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0]?.[1]).toMatchObject({ codigo: "UND_ERR_HEADERS_OVERFLOW" });
      expect(JSON.stringify(log.mock.calls)).not.toContain("banco.example");
    });
  });
});

// Este teste isola o handler; autoridade de suporte é exercitada na suíte própria.
vi.mock("@/lib/impersonate/support", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/impersonate/support")>(),
  requireSupportWrite: vi.fn(async () => null),
  authenticatedSessionId: vi.fn(async () => "f2200000-0000-4000-8000-000000000099"),
}));
