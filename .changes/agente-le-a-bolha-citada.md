---
impacto: nada_mudou
secao: corrigido
titulo: O agente entende a resposta dada em cima de uma mensagem
---
Quando o paciente responde citando uma bolha no WhatsApp (por exemplo, um "esse" em cima de "Hoje, 15:30"), o agente passa a ler o texto da bolha citada junto com a resposta. Entra só a bolha citada, nunca a conversa em volta, e com teto de 240 caracteres. Antes, o agente recebia o "esse" solto e podia escolher o horário errado. As verificações que olham o que o paciente digitou (pedido de atendente, caso humano, valores comerciais, confirmação curta) continuam lendo só o texto dele, sem a bolha citada. Mensagem sem citação segue exatamente como era. Portado do projeto original (DeskcommCRM PR #5415, de @webtecnica).
