"use client";
import { useEffect, useRef } from "react";

/**
 * O "Ver mais" some quando a lista chega ao fim, e leva junto o foco de quem
 * navega pelo teclado: o Tab seguinte recomeça do topo da página. Devolve
 * `[listaRef, pedirFoco]`: a ref vai no elemento que contém as linhas, e
 * `pedirFoco(i)` vai no clique que faz o botão sumir. A linha `i` recebe o foco no
 * primeiro desenho em que ELA existe (na hora, ou quando o servidor responder),
 * e um pedido vale uma vez.
 *
 * Esperar tem fim. Com a lista fora da tela (o esqueleto de quem recarrega tudo),
 * o pedido espera ela voltar. Com as linhas de antes ainda na tela, quem usa o
 * hook diz se a resposta está a caminho (`esperando`); resposta que chegou sem a
 * linha encerra o pedido. Pendurado, ele seria atendido pela releitura seguinte,
 * e o foco saltaria bem depois do clique.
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
export function useFocoNaPrimeiraNova<L extends HTMLElement>(linhas = ":scope > *", esperando = false) {
  const lista = useRef<L | null>(null);
  const pedido = useRef<number | null>(null);
  // Sem lista de dependências de propósito: o pedido espera o desenho em que a lista existe.
  useEffect(() => {
    if (pedido.current === null || !lista.current) return;
    const linha = lista.current.querySelectorAll<HTMLElement>(linhas)[pedido.current];
    if (!linha && esperando) return;
    pedido.current = null;
    const comFoco = document.activeElement;
    if (!linha || (comFoco && comFoco !== document.body)) return;
    if (linha.tabIndex < 0) linha.tabIndex = -1;
    linha.focus();
  });
  const pedirFoco = (indice: number) => {
    pedido.current = indice;
  };
  return [lista, pedirFoco] as const;
}
