"use client";
import { useEffect, useRef } from "react";

/**
 * O "Ver mais" some quando a lista chega ao fim, e leva junto o foco de quem
 * navega pelo teclado: o Tab seguinte recomeça do topo da página. Devolve
 * `[listaRef, pedirFoco]`: a ref vai no elemento que contém as linhas, e
 * `pedirFoco(i)` vai no clique que faz o botão sumir. A linha `i` recebe o foco no
 * primeiro desenho em que ELA existe (na hora, ou quando o servidor responder —
 * com as linhas de antes ainda na tela, o pedido espera), e um pedido vale uma vez.
 *
 * Só recebe o foco quem ficou sem ele. Se nesse desenho o foco já é de outro
 * elemento, o pedido é esquecido: a lista pode voltar bem depois do clique (o
 * pedido falhou e a releitura deu certo), com a pessoa já em outro lugar.
 * No caminho comum o foco está mesmo sem dono: o botão some com ele (teclado,
 * e mouse no Chromium), e no WebKit o clique do mouse já o deixa no `<body>`.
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
    if (!linha) return;
    pedido.current = null;
    const comFoco = document.activeElement;
    if (comFoco && comFoco !== document.body) return;
    if (linha.tabIndex < 0) linha.tabIndex = -1;
    linha.focus();
  });
  const pedirFoco = (indice: number) => {
    pedido.current = indice;
  };
  return [lista, pedirFoco] as const;
}
