"use client";
import { useEffect, useRef } from "react";

/**
 * O "Ver mais" some quando a lista chega ao fim, e leva junto o foco de quem
 * navega pelo teclado: o Tab seguinte recomeça do topo da página. Devolve
 * `[listaRef, pedirFoco]`: a ref vai no elemento que contém as linhas, e
 * `pedirFoco(i)` vai no clique que faz o botão sumir. A linha `i` recebe o foco no
 * primeiro desenho em que a lista existe (na hora, ou quando o servidor
 * responder). Um pedido vale uma vez: se a linha não veio, ele é esquecido, e
 * uma releitura de mais tarde não rouba o foco de quem já está em outro lugar.
 *
 * `linhas` é o seletor das linhas dentro da lista (padrão: os filhos diretos).
 * Linha que não recebe foco por natureza (`tr`, cartão) ganha `tabindex="-1"`:
 * aceita o foco por código e segue fora da ordem do Tab.
 */
export function useFocoNaPrimeiraNova<L extends HTMLElement>(linhas = ":scope > *") {
  const lista = useRef<L | null>(null);
  const pedido = useRef<number | null>(null);
  // Sem lista de dependências de propósito: o pedido espera o desenho em que a lista existe.
  useEffect(() => {
    if (pedido.current === null || !lista.current) return;
    const linha = lista.current.querySelectorAll<HTMLElement>(linhas)[pedido.current];
    pedido.current = null;
    if (!linha) return;
    if (linha.tabIndex < 0) linha.tabIndex = -1;
    linha.focus();
  });
  const pedirFoco = (indice: number) => {
    pedido.current = indice;
  };
  return [lista, pedirFoco] as const;
}
