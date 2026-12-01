---
impacto: nada_mudou
secao: corrigido
titulo: O CRM avisa "Este número não tem WhatsApp" ao iniciar conversa, em vez de deixar a mensagem parada
---
Ao iniciar uma conversa com um número que não tem WhatsApp, o CRM abria a conversa e a primeira mensagem ficava parada num tique, sem explicação. Agora ele pergunta ao WhatsApp antes de abrir: se a resposta for que o número não existe, aparece o aviso "Este número não tem WhatsApp." e a conversa não é criada. No envio para celular, a mensagem fica como falha com esse mesmo motivo, em vez de presa, e a IA ou o follow-up não insistem: o passo do fluxo é pulado com o motivo "Passo pulado: este número não tem WhatsApp.", sem repetir a mensagem nem abrir aviso de tarefa que falhou na Central. Se a consulta falhar (WhatsApp fora do ar, sem resposta), tudo segue como antes, e quem já mandou mensagem nesta conexão não é consultado. Portado do projeto original (DeskcommCRM PR #5298, de @LukasWyver).
