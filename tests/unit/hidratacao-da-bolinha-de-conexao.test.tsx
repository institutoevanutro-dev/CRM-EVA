/**
 * A BOLINHA DE CONEXÃO DO MENU NÃO DIVERGE NA HIDRATAÇÃO (DeskcommCRM #5996).
 *
 * Mesma família do #3736 (`hidratacao-do-badge-das-abas.test.tsx`): a bolinha ao
 * lado de "Conexões" é alimentada por react-query, que **não existe no
 * servidor**. O HTML do SSR saía com a cor de "nenhuma conexão"; se a resposta
 * chegava DURANTE a hidratação, o primeiro render do cliente já trazia outra cor
 * e outro rótulo, e o React refazia a árvore (React #418).
 *
 * No original o mesmo conserto cobriu três contadores do menu (fila, casos,
 * tarefas) que este fork não tem; aqui só a bolinha existe.
 *
 * O componente é o de produção; só a consulta é dublê. O HTML do servidor vem de
 * `renderToString` de verdade e a hidratação é `hydrateRoot` de verdade — o erro
 * perseguido só aparece nesse caminho.
 *
 * Portado do projeto original (DeskcommCRM, PR #6046 de webtecnica).
 */
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let sessoesDeCanal: { status: string }[] | undefined = undefined;
vi.mock("@/hooks/channels/useChannelSessions", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/hooks/channels/useChannelSessions")>();
  return {
    ...real,
    useChannelSessions: () => ({ data: sessoesDeCanal, isError: false }),
  };
});
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (chave: string) => chave }));

import { ConnectionHealthDot } from "@/components/connections/ConnectionHealthDot";

beforeEach(() => {
  sessoesDeCanal = undefined;
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("shell › a bolinha de conexão do menu hidrata sem divergir", () => {
  it("controle: no servidor a bolinha não entra no HTML (ausência não é 'nenhuma conexão')", () => {
    expect(renderToString(<ConnectionHealthDot />)).toBe("");
  });

  it("a saúde que chega durante a hidratação não troca a classe nem o rótulo do HTML", async () => {
    const html = renderToString(<ConnectionHealthDot />);
    sessoesDeCanal = [{ status: "WORKING" }];

    const erros: unknown[] = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);

    await act(async () => {
      hydrateRoot(container, <ConnectionHealthDot />, {
        onRecoverableError: (erro) => erros.push(erro),
      });
    });
    erros.push(...consoleError.mock.calls.filter((c) => /hydrat/i.test(String(c[0]))));

    expect(erros, "o React teve de recuperar a árvore: a bolinha de saúde divergiu do HTML").toEqual([]);
    expect(container.querySelector(".bg-success"), "a bolinha não ficou verde depois de montar").not.toBeNull();
  });
});
