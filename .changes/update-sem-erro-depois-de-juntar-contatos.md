---
impacto: nada_mudou
secao: corrigido
titulo: A atualização deixa de acusar erro depois de juntar contatos
---

Depois de juntar dois contatos que tinham conversa no mesmo número de WhatsApp, toda atualização mostrava "Apareceram avisos no banco que NÃO são os esperados", com três linhas `duplicate key value violates unique constraint "uniq_conversations_1to1_per_contact_session"`.

Nada se perdia: a conversa repetida fica guardada no cadastro antigo, como a tela avisa ao juntar ("continuaram no cadastro antigo"). A atualização tentava movê-la de novo, falhava, e com isso também deixava de mover as outras conversas do cadastro antigo que podiam ir. Agora ela pula a conversa repetida, move as demais e termina sem erro. Vem na atualização, sem precisar fazer nada.
