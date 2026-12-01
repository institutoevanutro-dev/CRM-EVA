---
impacto: nada_mudou
secao: corrigido
titulo: Contato novo com número sem WhatsApp não deixa mais uma conversa vazia na Inbox
---
Ao cadastrar um contato pelo "Novo contato" com um número que não tem WhatsApp, a ficha era salva e uma conversa vazia nascia na fila da Inbox. Agora o CRM pergunta ao WhatsApp antes de abrir a conversa: se a resposta for que o número não existe, a ficha é salva e a conversa não é criada. Se o WhatsApp não responder (fora do ar, sem conexão) ou o número escolhido for o oficial, a conversa abre como antes. Portado do projeto original (DeskcommCRM PR #5438, de @webtecnica).
