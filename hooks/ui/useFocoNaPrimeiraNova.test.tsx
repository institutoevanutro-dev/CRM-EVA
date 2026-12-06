/**
 * O PEDIDO DE FOCO ESPERA A LINHA CHEGAR.
 *
 * Em lista que busca mais no servidor, as linhas antigas ficam na tela enquanto
 * a resposta não vem: a lista existe, a linha pedida ainda não. O pedido era
 * gasto nesse primeiro desenho, e quando o "Ver mais" sumia com a resposta o
 * foco ficava sem dono — o Tab seguinte recomeçava do topo da página.
 *
 * Esperar tem fim: quem usa o hook diz se a resposta ainda está a caminho
 * (`esperando`). Resposta que chegou SEM a linha encerra o pedido. Pendurado,
 * ele era atendido pela releitura de 30 s seguinte: o foco saltava e a página
 * rolava sozinha, bem depois do clique.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useFocoNaPrimeiraNova } from "./useFocoNaPrimeiraNova";

/** `linhas: null` é a lista fora da tela (o esqueleto de quem recarrega tudo, como o Radar). */
function Lista({ linhas, esperando = false }: { linhas: number | null; esperando?: boolean }) {
  const [ref, pedirFoco] = useFocoNaPrimeiraNova<HTMLUListElement>(undefined, esperando);
  return (
    <>
      <button onClick={() => pedirFoco(2)}>pedir</button>
      {linhas === null ? null : (
        <ul ref={ref}>
          {Array.from({ length: linhas }, (_, i) => (
            <li key={i}>linha {i}</li>
          ))}
        </ul>
      )}
    </>
  );
}

describe("useFocoNaPrimeiraNova", () => {
  it("a linha pedida ainda não chegou: o pedido espera por ela", () => {
    const tela = render(<Lista linhas={2} />);
    fireEvent.click(screen.getByRole("button"));
    // O servidor ainda não respondeu: a lista é redesenhada com as linhas de antes.
    tela.rerender(<Lista linhas={2} esperando />);
    expect(document.activeElement).toBe(document.body);

    tela.rerender(<Lista linhas={4} />);
    expect(document.activeElement).toBe(screen.getByText("linha 2"));
  });

  it("a resposta chegou SEM a linha pedida: o pedido acaba ali, e a releitura seguinte não puxa o foco", () => {
    const tela = render(<Lista linhas={2} />);
    fireEvent.click(screen.getByRole("button"));
    tela.rerender(<Lista linhas={2} esperando />);
    // Respondeu com as mesmas duas: alguém resolveu os avisos que faltavam.
    tela.rerender(<Lista linhas={2} />);

    // 30 s depois a releitura traz avisos novos, e a pessoa já está lendo outra coisa.
    tela.rerender(<Lista linhas={4} />);
    expect(document.activeElement).toBe(document.body);
  });

  it("lista fora da tela enquanto recarrega: o pedido espera ela voltar, sem ninguém avisar", () => {
    const tela = render(<Lista linhas={2} />);
    fireEvent.click(screen.getByRole("button"));
    tela.rerender(<Lista linhas={null} />);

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
    tela.rerender(<Lista linhas={2} esperando />);
    botao.focus();

    tela.rerender(<Lista linhas={4} />);
    expect(document.activeElement).toBe(botao);
    botao.blur();
    tela.rerender(<Lista linhas={6} />);
    expect(document.activeElement).toBe(document.body);
  });
});
