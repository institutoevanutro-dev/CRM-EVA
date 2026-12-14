---
impacto: nada_mudou
secao: corrigido
titulo: Correções trazidas do projeto original (convite, campos, campanhas, prazo LGPD, limpeza de testes, junção de fichas)
---

Oito correções do DeskcommCRM, o projeto de que este CRM deriva:

- Quem abre de novo o link de um convite que já aceitou vai direto para o app, em vez de ver o botão "Aceitar convite" outra vez (PR #5877 de gabrielkashimarki).
- Campo personalizado de número mostra o valor gravado como texto (por exemplo, vindo de importação), em vez de aparecer vazio (PR #6075 de faru1983).
- Na campanha, métrica que não chegou aparece como "—" com o aviso "Não foi possível atualizar as métricas da campanha." e o botão "Tentar novamente", em vez de zero (PR #5787 de samirhvbr).
- O alarme de prazo dos pedidos de LGPD conta dias úteis no fuso da organização, como o próprio prazo, e não avisa antes da hora num fim de semana ou feriado (PR #5986 de webtecnica).
- "Limpar dados de teste" também apaga as tarefas (PR #5881 de xofrd).
- "Limpar dados de teste" não para mais quando há venda registrada, captação de lead ou ligação: elas saem junto (PR #5885 de xofrd).
- O fechamento da entrega do link da reunião não trava mais com quem edita o compromisso logo depois de juntar duas fichas (PR #6034 de angelusbr).
- Juntar duas fichas volta a funcionar quando a ficha absorvida já teve follow-up; o follow-up que estava para sair dela não é enviado (PR #6045 de angelusbr).
