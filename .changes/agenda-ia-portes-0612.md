---
impacto: nada_mudou
secao: corrigido
titulo: A IA não diz mais "reservado" para data que já passou e fala o dia com a data completa
---

Quando o paciente dizia só o dia e o mês de uma data do ano seguinte (por exemplo
"09/01", dito em dezembro), a IA podia consultar a agenda com o ano errado,
receber a lista vazia e responder que a data estava reservada. Agora a consulta
avisa a IA que a data já passou, diz qual é o dia de hoje e sugere a próxima vez
que aquele dia chega. O mesmo vale na consulta que já marca o horário.

Cada horário que a IA recebe passa a trazer a data completa, com o ano, para ela
não falar um dia solto. Quando o modelo de IA manda um campo vazio na consulta de
horários, a consulta não é mais recusada.

A agenda também deixou de oferecer um horário que batia num compromisso logo
depois do fim da busca (do Google Agenda, da Clinicorp ou do próprio CRM), o que
fazia a marcação ser recusada. E uma hora repetida na volta do horário de verão
passa a contar desde a primeira vez que o relógio a marca (preventivo: o Brasil
hoje não tem horário de verão).

Portado do projeto original (DeskcommCRM, PRs #5663 de samirhvbr, #5673 e #5692
de webtecnica, #5645 de deskcomm-bot).

Vem na atualização, sem precisar fazer nada.
