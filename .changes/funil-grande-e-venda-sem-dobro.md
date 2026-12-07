---
impacto: nada_mudou
secao: corrigido
titulo: O quadro de um funil grande responde mais rápido, e registrar venda não grava mais em dobro
---

Numa etapa aberta do funil com muitos negócios, o quadro desenhava todos os
cards de uma vez, e marcar um card chegava a travar a tela. Agora a etapa aberta
mostra 100 negócios por vez, com o botão "Ver mais", como ganho e perda já
faziam de 50 em 50. Uma etapa com até 100 negócios continua inteira. O contador,
o total, a busca e "selecionar a etapa" seguem contando a etapa inteira, e
arrastar um card para logo abaixo do último mostrado continua deixando ele no
lugar certo.

Se a conexão caísse logo depois de uma venda ser registrada, a tela mostrava
erro e a nova tentativa gravava a mesma venda outra vez, somando em dobro no
valor do negócio e no painel de vendas. Agora a nova tentativa, mesmo fechando e
reabrindo a janela com os mesmos dados, devolve a venda já gravada, e dois
cliques no mesmo instante registram uma vez só. Depois de um erro, a lista de
vendas é relida. Registrar de novo uma compra já confirmada continua criando uma
venda nova.

Portado do projeto original (DeskcommCRM, PRs #5628 de Jutaosorio e #5508 de
tec7alex).

Vem na atualização, sem precisar fazer nada.
