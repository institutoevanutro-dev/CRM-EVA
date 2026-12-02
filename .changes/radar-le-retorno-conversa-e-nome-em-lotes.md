---
impacto: nada_mudou
secao: corrigido
titulo: Radar de risco abre em cerca de um segundo e volta a enxergar os retornos agendados
---
Numa organização com algumas centenas de contatos no Radar, a tela levava 9 segundos para abrir e mostrava quase todo mundo como "crítico": de 499 negócios, 495. Três leituras feitas por contato (os retornos agendados, a conversa e o nome) iam num pedido só, grande demais; o pedido falhava, era repetido sozinho por 7 segundos e, no fim, o Radar seguia sem as três respostas, sem avisar. Por isso ele não enxergava o retorno que o assistente já tinha agendado, não levava até a conversa e não mostrava o nome do contato. Agora essas leituras vão em lotes. Se uma delas falhar de verdade, o Radar mostra o erro e registra o motivo no log, em vez de exibir uma lista errada. O mesmo cuidado vale para a conferência de visibilidade do atendente, que nas mesmas condições deixava o Radar dele fora do ar. Vem na atualização, sem precisar fazer nada.
