/**
 * A lista de execuções mostra 25 por vez (varredura visual de 01/12: a tela
 * media 11.644 px com as 100 execuções abertas de uma vez).
 *
 * O corte é só da TELA: a rota segue devolvendo as últimas 100 e o resumo conta
 * todas. O que se mede aqui é o que a pessoa vê e o que o botão faz.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExecucoesDeIa } from "./ExecucoesDeIa";

function execucao(i: number, status = "ok") {
  return {
    id: `e${i}`,
    purpose: "operator_turn",
    pontoRotulo: "Atendimento",
    provider: "anthropic",
    model: "modelo-de-prova",
    status,
    error_code: null,
    error_message: null,
    http_status: null,
    consequencia: null,
    oQueFazer: null,
    porQueEsteModelo: null,
    input_tokens: 10,
    output_tokens: 10,
    cost_cents: 1,
    latency_ms: 1200,
    created_at: "2026-12-01T12:00:00.000Z",
  };
}

/** A rota de enchimento: `todas` sem filtro, `falhas` com `?status=erro`. */
function servir(todas: number, falhas = 0) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const soErros = String(url).includes("status=erro");
      const quantas = soErros ? falhas : todas;
      const execucoes = Array.from({ length: quantas }, (_, i) => execucao(i, soErros ? "erro" : "ok"));
      return new Response(
        JSON.stringify({ data: { execucoes, resumo: { total: todas, erros: falhas, porCodigo: [] } } }),
        { status: 200 },
      );
    }),
  );
}

const linhas = () => document.querySelectorAll('[data-testid^="execucao-"]').length;
const verMais = () => screen.queryByRole("button", { name: /^Ver mais/ });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Execuções de IA — 25 por vez", () => {
  it("com 60 execuções mostra 25 e o botão diz quantas vêm", async () => {
    servir(60);
    render(<ExecucoesDeIa />);
    await waitFor(() => expect(linhas()).toBe(25));
    expect(verMais()?.textContent).toBe("Ver mais 25");
  });

  it("cada clique traz mais 25, e o botão some quando acabam", async () => {
    servir(60);
    render(<ExecucoesDeIa />);
    await waitFor(() => expect(linhas()).toBe(25));

    fireEvent.click(verMais()!);
    expect(linhas()).toBe(50);
    expect(verMais()?.textContent).toBe("Ver mais 10");

    fireEvent.click(verMais()!);
    expect(linhas()).toBe(60);
    expect(verMais()).toBeNull();
  });

  it("quando o botão some, o foco vai para a primeira execução que entrou", async () => {
    servir(60);
    render(<ExecucoesDeIa />);
    await waitFor(() => expect(linhas()).toBe(25));

    fireEvent.click(verMais()!);
    fireEvent.click(verMais()!);
    expect(verMais()).toBeNull();
    expect(document.activeElement).toBe(document.querySelectorAll('[data-testid^="execucao-"]')[50]);
  });

  it("com 25 ou menos não há botão", async () => {
    servir(25);
    render(<ExecucoesDeIa />);
    await waitFor(() => expect(linhas()).toBe(25));
    expect(verMais()).toBeNull();
  });

  it("o resumo continua contando todas, não só as que estão à vista", async () => {
    servir(60);
    render(<ExecucoesDeIa />);
    await waitFor(() => expect(linhas()).toBe(25));
    expect(screen.getByTestId("resumo").textContent).toContain("60");
  });

  it("trocar para 'só as falhas' volta a mostrar 25", async () => {
    servir(60, 40);
    render(<ExecucoesDeIa />);
    await waitFor(() => expect(linhas()).toBe(25));
    fireEvent.click(verMais()!);
    expect(linhas()).toBe(50);

    fireEvent.click(screen.getByTestId("filtro-erros"));
    await waitFor(() => expect(screen.getAllByText("falhou").length).toBe(25));
    expect(linhas()).toBe(25);
    expect(verMais()?.textContent).toBe("Ver mais 15");
  });
});
