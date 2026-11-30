---
impacto: capacidade_nova
secao: adicionado
titulo: "Marcar também na Clinicorp": a consulta marcada no CRM entra na agenda da Clinicorp
---
Em Configurações › Tipos de agendamento › Agenda da Clinicorp, quem tem o módulo API da Clinicorp pode ligar "Marcar também na Clinicorp" (desligado por padrão). Ligado, a consulta que a IA ou a equipe marcar no CRM é criada na Clinicorp, com nome, telefone e e-mail do paciente, no profissional do "Quem é quem", na clínica escolhida para a unidade e na categoria escolhida para o tipo; remarcar aqui remarca lá, e desmarcar ou excluir aqui desmarca lá. Só vai o que for marcado depois de ligar. Se a Clinicorp recusar ou ficar fora do ar, a consulta continua no CRM e abre um aviso na Central, com o botão do compromisso, para a equipe lançar à mão. A cópia da agenda da Clinicorp deixa de mostrar duas vezes a consulta que o próprio CRM criou lá. Os dados do paciente vão só no pedido à Clinicorp, nunca em log, auditoria ou aviso. A atualização aplica a migration 0446 pelo `update.sh` e não pede ação de quem opera a VPS.
