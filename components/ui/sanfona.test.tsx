import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Sanfona } from "./sanfona";

/**
 * O `<summary>` só aceita conteúdo de frase. Um `<div>` ali é HTML inválido, e
 * o resumo inteiro é o botão de abrir: bloco dentro de botão é o que o leitor
 * de tela do Safari lê pior.
 */
describe("Sanfona", () => {
  it("o resumo não leva elemento de bloco: o título vai num span", () => {
    const { container } = render(<Sanfona titulo="Campos">conteúdo</Sanfona>);
    const resumo = container.querySelector("summary")!;

    expect(resumo.querySelector("div, p, h1, h2, h3, h4, h5, h6")).toBeNull();
    expect(resumo.firstElementChild?.tagName).toBe("SPAN");
    expect(resumo.firstElementChild?.textContent).toBe("Campos");
  });
});
