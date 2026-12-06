/**
 * O PEDIDO DE FOCO ESPERA A LINHA CHEGAR.
 *
 * Em lista que busca mais no servidor, as linhas antigas ficam na tela enquanto
 * a resposta não vem: a lista existe, a linha pedida ainda não. O pedido era
 * gasto nesse primeiro desenho, e quando o "Ver mais" sumia com a resposta o
 * foco ficava sem dono — o Tab seguinte recomeçava do topo da página.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useFocoNaPrimeiraNova } from "./useFocoNaPrimeiraNova";

function Lista({ linhas }: { linhas: number }) {
  const [ref, pedirFoco] = useFocoNaPrimeiraNova<HTMLUListElement>();
  return (
    <>
      <button onClick={() => pedirFoco(2)}>pedir</button>
      <ul ref={ref}>
        {Array.from({ length: linhas }, (_, i) => (
          <li key={i}>linha {i}</li>
        ))}
      </ul>
    </>
  );
}

describe("useFocoNaPrimeiraNova", () => {
  it("a linha pedida ainda não chegou: o pedido espera por ela", () => {
    const tela = render(<Lista linhas={2} />);
    fireEvent.click(screen.getByRole("button"));
    // O servidor ainda não respondeu: a lista é redesenhada com as linhas de antes.
    tela.rerender(<Lista linhas={2} />);
    expect(document.activeElement).toBe(document.body);

    tela.rerender(<Lista linhas={4} />);
    expect(document.activeElement).toBe(screen.getByText("linha 2"));
  });

  it("um pedido vale uma vez: depois de atendido, lista nova não puxa o foco de novo", () => {
    const tela = render(<Lista linhas={2} />);
    fireEvent.click(screen.getByRole("button"));
    tela.rerender(<Lista linhas={4} />);
    (document.activeElement as HTMLElement).blur();

    tela.rerender(<Lista linhas={6} />);
    expect(document.activeElement).toBe(document.body);
  });

  it("se o foco ganhou dono enquanto a linha não chegava, o pedido é esquecido", () => {
    const tela = render(<Lista linhas={2} />);
    const botao = screen.getByRole("button");
    fireEvent.click(botao);
    tela.rerender(<Lista linhas={2} />);
    botao.focus();

    tela.rerender(<Lista linhas={4} />);
    expect(document.activeElement).toBe(botao);
    botao.blur();
    tela.rerender(<Lista linhas={6} />);
    expect(document.activeElement).toBe(document.body);
  });
});
