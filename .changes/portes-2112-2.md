---
impacto: nada_mudou
secao: corrigido
titulo: A IA não repete a resposta quando o cliente escreve com o turno em andamento
---
Quando o cliente manda uma mensagem nova enquanto a IA ainda prepara a resposta anterior, o turno confere de novo, imediatamente antes da primeira bolha, se chegou mensagem nova. Se chegou, a resposta que ainda não saiu é descartada (sem enviar nem parte dela) e o turno da mensagem nova lê a conversa inteira e responde a tudo. Depois da primeira bolha a resposta segue inteira. Porte do DeskcommCRM (#6477).
