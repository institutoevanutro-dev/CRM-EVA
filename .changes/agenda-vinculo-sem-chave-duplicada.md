---
impacto: nada_mudou
secao: corrigido
titulo: Remarcar, concluir ou cancelar consulta ligada a um negócio não deixa mais erro de chave duplicada no banco
---
Cada mudança de situação de um compromisso da Agenda ligado a um negócio tentava gravar de novo o vínculo entre o compromisso e o negócio, que já existia. O CRM seguia funcionando, mas o banco registrava um erro de chave duplicada a cada remarcação, conclusão, falta ou cancelamento, e uma falha de verdade no vínculo sumia sem aviso. Agora o vínculo é gravado uma vez só, e se gravá-lo falhar a falha aparece no log da aplicação, sem derrubar a marcação. Portado do projeto original (DeskcommCRM PR #5376, de @Yshuro).
