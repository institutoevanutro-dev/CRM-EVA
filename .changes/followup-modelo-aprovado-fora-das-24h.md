---
impacto: capacidade_nova
secao: adicionado
titulo: Passo de texto ou mídia do follow-up sai como modelo aprovado depois das 24h no número oficial
---
No editor de follow-up, o passo de texto e o de mídia ganharam o campo "Fora das 24h, enviar este modelo aprovado". Dentro das 24h desde a última mensagem do contato nada muda: sai o texto ou a foto do passo, sem IA. Depois delas, num número oficial (que só aceita modelo aprovado fora da janela), sai o modelo escolhido, com os campos preenchidos no passo — que aceitam `{{primeiro_nome}}` e as outras variáveis do contato. No passo de mídia, a foto do passo vai no cabeçalho do modelo; no de texto, o cabeçalho de mídia usa o link salvo no modelo. A publicação recusa modelo que não existe, que não está aprovado ou que ficou com campo sem valor. Se, na hora do envio, o modelo não puder sair (foi pausado, sumiu do número, o contato não tem o dado da variável), a sequência daquele contato para e abre um aviso na Central — nunca sai texto livre no lugar. Sem modelo no passo, tudo segue como antes, e números não oficiais não mudam.
