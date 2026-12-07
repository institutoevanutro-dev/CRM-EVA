---
impacto: nada_mudou
secao: corrigido
titulo: Aviso reaberto pelo sistema não sai mais aberto e com data de resolução
---

O relatório de dados do titular (LGPD) mostra, em cada aviso da Central ligado à
pessoa, quando ele foi resolvido. O aviso "Uma conversa aguarda um responsável"
podia sair como aberto e com data de resolução ao mesmo tempo: quando a equipe o
resolvia e a conversa continuava sem responsável, o sistema o reabria sem apagar
a data.

Agora a data acompanha o estado do aviso, seja quem for que o mude: resolvido
tem data, aberto não tem, e resolver de novo um aviso já resolvido mantém a
primeira data. Os avisos que já estavam nessa situação são corrigidos na
atualização. Avisos antigos resolvidos sem data continuam sem ela.

Junto vem um acerto no aviso "Um material que você enviou não entrou na base de
conhecimento": ele só era aberto quando não havia outro, do mesmo material, sem
data de resolução. Um aviso antigo, resolvido sem data, impedia o aviso novo para
sempre. Agora vale o estado: aviso resolvido não impede o novo.

Vem na atualização, sem precisar fazer nada.
