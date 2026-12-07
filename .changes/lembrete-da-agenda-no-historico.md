---
impacto: nada_mudou
secao: corrigido
titulo: O lembrete de consulta enviado aparece no Histórico da clínica
---

O Histórico de alterações passa a mostrar a linha "enviou lembrete de consulta". Ela era gravada sem a organização, e o Histórico só mostra o que é da organização: a linha existia no banco e não aparecia para clínica nenhuma.

Em servidor com mais de uma clínica, a linha também somava os envios de todas. Agora cada clínica que teve lembrete enviado na rodada ganha a sua linha, com a contagem dela (enviados, pulados e os motivos), sem nada das outras.

As linhas antigas continuam sem organização e não aparecem: não há como saber de quem eram. Vem na atualização, sem precisar fazer nada.
