/**
 * PLANILHA GRANDE ENTRA INTEIRA, EM LOTES.
 *
 * A rota de contatos recusa mais de 500 linhas por requisição, e quem opera com
 * volume tinha de dividir a planilha à mão no Excel. Aqui roda o diálogo de
 * VERDADE sobre o hook de verdade, com o `fetch` devolvendo o corpo da rota:
 * quantas requisições, quantas linhas em cada uma, a soma do resumo e a linha
 * do erro (e do aviso de CPF) na numeração da planilha original.
 *
 * Portado do projeto original (DeskcommCRM, PR #5617 de rrfj10).
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseCsv } from "@/lib/contacts/csv";
import { ImportContactsDialog } from "./ImportContactsDialog";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));

function planilha(n: number): File {
  const linhas = ["nome,telefone"];
  for (let i = 1; i <= n; i += 1) linhas.push(`Pessoa ${i},1199${String(i).padStart(7, "0")}`);
  return new File([linhas.join("\n")], "contatos.csv", { type: "text/csv" });
}

async function linhasDoLote(init: RequestInit | undefined): Promise<string[][]> {
  const arquivo = (init!.body as FormData).get("file") as File;
  return parseCsv(await arquivo.text());
}

function resposta(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status });
}

const ok = (dados: number, extra: Record<string, unknown> = {}) =>
  resposta({
    data: { total_linhas: dados, imported: dados, skipped_duplicates: 0, errors: [], avisos: [], ...extra },
  });

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ImportContactsDialog open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
}

describe("ImportContactsDialog — planilha em lotes", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("⭐ 1.201 linhas: três requisições de 500, 500 e 201, e o resumo soma as três", async () => {
    const tamanhos: number[] = [];
    fetchMock.mockImplementation(async (_url, init) => {
      const dados = (await linhasDoLote(init)).length - 1;
      tamanhos.push(dados);
      // O terceiro lote recusa a SUA linha 2 (a 1.002 da planilha) e avisa a
      // SUA linha 3 (a 1.003).
      if (tamanhos.length === 3) {
        return ok(dados, {
          imported: dados - 1,
          errors: [{ linha: 2, motivo: "telefone inválido" }],
          avisos: [{ linha: 3, motivo: "CPF sem cifra" }],
        });
      }
      return ok(dados);
    });

    montar();
    await userEvent.upload(screen.getByLabelText("Arquivo CSV"), planilha(1201));
    await userEvent.click(screen.getByRole("button", { name: "Importar" }));

    await waitFor(() => expect(screen.getByText("Concluir")).toBeInTheDocument());
    expect(tamanhos).toEqual([500, 500, 201]);
    expect(screen.getByTestId("resumo-dos-contatos")).toHaveTextContent("1201 linha(s) lidas");
    expect(screen.getByTestId("resumo-dos-contatos")).toHaveTextContent("1200 importado(s)");
    expect(screen.getByText(/Linha 1002: telefone inválido/)).toBeInTheDocument();
    expect(screen.getByTestId("import-avisos")).toHaveTextContent("Linha 1003: CPF sem cifra");
  });

  it("duplo clique em Importar não abre uma segunda importação em paralelo", async () => {
    fetchMock.mockImplementation(async (_url, init) => ok((await linhasDoLote(init)).length - 1));

    montar();
    await userEvent.upload(screen.getByLabelText("Arquivo CSV"), planilha(3));
    const importar = screen.getByRole("button", { name: "Importar" });
    // Os dois cliques chegam antes de o arquivo ser lido: `enviando` ainda está desligado.
    fireEvent.click(importar);
    fireEvent.click(importar);

    await waitFor(() => expect(screen.getByText("Concluir")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("resumo-dos-contatos")).toHaveTextContent("3 importado(s)");
  });

  it("lote que não volta: os anteriores ficam, a tela diz a linha e continua dali", async () => {
    let chamada = 0;
    fetchMock.mockImplementation(async (_url, init) => {
      chamada += 1;
      const dados = (await linhasDoLote(init)).length - 1;
      if (chamada === 2) return resposta({ error: { message: "Gateway Timeout" } }, 504);
      return ok(dados);
    });

    montar();
    await userEvent.upload(screen.getByLabelText("Arquivo CSV"), planilha(1000));
    await userEvent.click(screen.getByRole("button", { name: "Importar" }));

    const aviso = await screen.findByRole("alert", {}, { timeout: 10_000 });
    expect(aviso).toHaveTextContent("a partir da linha 502");
    expect(screen.getByRole("status")).toHaveTextContent(
      "totais de importados e já existentes podem não refletir",
    );
    expect(screen.getByTestId("resumo-dos-contatos")).toHaveTextContent("500 importado(s)");
    expect(fetchMock).toHaveBeenCalledTimes(2); // não reenviou sozinho

    await userEvent.click(screen.getByRole("button", { name: "Continuar de onde parou" }));
    await waitFor(() =>
      expect(screen.getByTestId("resumo-dos-contatos")).toHaveTextContent("1000 importado(s)"),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("recusa da rota mostra o recado dela, sem aviso de resultado incerto nem Continuar", async () => {
    fetchMock.mockResolvedValue(resposta({ error: { message: "Cabeçalho inválido." } }, 422));

    montar();
    await userEvent.upload(screen.getByLabelText("Arquivo CSV"), planilha(10));
    await userEvent.click(screen.getByRole("button", { name: "Importar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Cabeçalho inválido.");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("button", { name: "Continuar de onde parou" })).toBeNull();
  });
});
