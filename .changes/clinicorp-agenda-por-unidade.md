---
impacto: capacidade_nova
secao: corrigido
titulo: "Marcar também na Clinicorp" funciona quando a mesma pessoa tem uma agenda por unidade lá
---
Na Clinicorp, a mesma profissional pode ter uma agenda por lugar de atendimento, e as duas ficavam ligadas à mesma pessoa em Quem é quem. Com a marcação ligada, o CRM não sabia em qual delas criar a consulta, e toda consulta virava aviso na Central para lançar à mão. Agora, com pelo menos uma unidade cadastrada, cada agenda da Clinicorp em Quem é quem ganha a escolha da unidade: a consulta vai para a agenda da pessoa na unidade dela, e, se não houver agenda daquela unidade, vai para a única sem unidade escolhida. Se ainda assim não der para saber qual agenda usar, o aviso na Central diz o que fazer. A atualização aplica a migration 0448 pelo `update.sh` e não pede ação de quem opera a VPS.
