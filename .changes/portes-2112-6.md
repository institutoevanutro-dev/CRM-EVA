---
impacto: nada_mudou
secao: corrigido
titulo: O vigia do WhatsApp e a nova tentativa do agente não mandam a mesma mensagem duas vezes
---
O vigia que reenvia, a cada minuto, as mensagens da IA paradas na fila do WhatsApp passa a pegar só a mensagem que de fato esperava o canal voltar, e a reserva antes de enviar. A nova tentativa do próprio agente reserva a mensagem do mesmo jeito, e só quem a reservou envia. Antes, em casos raros, o cliente podia receber a mesma mensagem duas vezes. Se o envio falhar antes de chegar ao WhatsApp, a mensagem volta para a fila; se não houver como saber se ela chegou, ela não é reenviada. O reenvio manual pela tela não muda. Porte do DeskcommCRM (#6722).
