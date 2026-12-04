---
impacto: capacidade_nova
secao: adicionado
titulo: A Agenda mostra o paciente, a cor e a agenda de cada horário da Clinicorp
---
Quem copia a agenda da Clinicorp (pela API ou pelo webhook) passa a ver na grade da Agenda, em cada horário de lá, o nome do paciente, a cor da categoria como na Clinicorp e o nome da agenda, em vez de um bloco cinza "Ocupado (Clinicorp)". O nome de cada agenda se dá em Configurações › Agenda › Quem é quem. Vale para o que chegar depois da atualização; o que já estava copiado ganha os detalhes no próximo aviso daquele horário. A IA continua vendo só que o horário está ocupado, e quem tem o papel de Prestador vê o paciente só da própria agenda. Os campos de telefone, e-mail e observação do paciente na Clinicorp não são copiados. O horário que o próprio CRM marcou na Clinicorp não guarda nome nenhum na cópia, nem depois de desmarcado ou remarcado: ele já aparece como agendamento daqui. Horário desmarcado também não guarda nome, venha de onde vier. A cópia de um horário, com o nome, é apagada pela faxina diária 30 dias depois que ele termina, também em quem recebe só pelo webhook.
