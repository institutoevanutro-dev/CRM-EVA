---
impacto: nada_mudou
secao: corrigido
titulo: Ligar ou pausar uma regra de automação não apaga mais as condições dela
---
O botão de ligar e pausar regra em Webhooks › Regras gravava a regra sem condições, e ela passava a disparar para todo evento do gatilho. Agora só muda o que foi enviado. Regra que já perdeu as condições por esse defeito continua sem elas: confira as suas regras ativas e reponha as condições onde faltarem. O mesmo defeito voltava o fuso de uma unidade da agenda para São Paulo quando ela era desativada ou renomeada; também corrigido.
