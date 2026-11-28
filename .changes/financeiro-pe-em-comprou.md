---
impacto: capacidade_nova
secao: adicionado
titulo: Chave de integração do Financeiro para pôr em "Comprou" o card de quem pagou
---

Em Configurações › Chaves de API há um escopo novo, `financeiro:funil`. Com ele, uma integração (o Financeiro)
pode achar o contato pelo telefone, listar os negócios desse contato, ler funis e etapas, criar um negócio e
mover um negócio de etapa. Ela não atualiza negócio, não lê conversa nem agenda e não manda mensagem.

A listagem de negócios por integração (`crm_list_leads`) aceita agora o filtro `contact_id`. No atendimento da
IA nada muda: ela continua vendo só os negócios do paciente da conversa, e pedir outro paciente é recusado.

O escopo `prontuario:funil` passa a ler um negócio pelo id (`crm_get_lead`) e a listar os negócios de um contato
(`crm_list_leads`). O Prontuário precisa disso para não tirar de "Comprou" um card que o Financeiro moveu e para
adotar o card que o contato já tem em vez de criar outro. Uma chave que já existe não muda.
