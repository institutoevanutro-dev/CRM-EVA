---
impacto: capacidade_nova
secao: adicionado
titulo: "Chegou" na Agenda: a recepção marca a chegada do paciente e o Prontuário mostra quem está esperando
---
No compromisso de hoje, Agendado e com paciente, a recepção clica "Chegou" (e "Desfazer", se errou). A grade mostra uma porta no canto do bloco e, depois que o profissional chama o paciente pelo Prontuário, um estetoscópio ("Em atendimento"). Mudar o horário no mesmo dia mantém as marcas (o paciente já está na clínica); remarcar para outro dia as apaga; Realizado e Faltou continuam como antes. A integração do Prontuário passa a ler a chegada em `crm_list_appointments` e marca "Em atendimento" pela ferramenta nova `crm_start_appointment_attendance`, com a mesma chave de "Realizado" (escopo `agenda:outcome`). A atualização aplica a migration 0447 pelo `update.sh` e não pede ação de quem opera a VPS.
