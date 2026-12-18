---
impacto: nada_mudou
secao: corrigido
titulo: O follow-up com espera adaptativa sai na hora do dia que a orientação pede
---

Quando a orientação de uma espera adaptativa pedia uma hora do dia ("no dia
seguinte, entre 11h e 13h"), o agente calculava a espera a partir do momento em
que a pessoa entrava no fluxo, e não de quando a espera de fato começava. Com
esperas fixas e envios adiados pela janela de horário no meio, a sequência
inteira escorregava: passos planejados para o meio-dia e o fim da tarde saíam às
7h, 10h30 e 14h, e uma sequência de três dias virava quatro ou cinco. Agora o
agente indica a hora do dia, e o sistema calcula quanto esperar no momento em que
a espera começa, no fuso da organização, sempre dentro do mínimo e do máximo da
espera. O dossiê do follow-up mostra "até 12:00 ou 19:30" nessas esperas. Vale
para os follow-ups que começarem depois da atualização.
