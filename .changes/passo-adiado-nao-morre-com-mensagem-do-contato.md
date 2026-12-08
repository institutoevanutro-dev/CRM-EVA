---
impacto: nada_mudou
secao: corrigido
titulo: O passo de follow-up que espera a janela de horário não morre mais quando o contato escreve, nem aparece na fila como promessa
---

Quando um passo de follow-up esperava a janela de horário abrir, uma mensagem do contato nessa espera fazia o sistema conferir o envio de novo a cada poucos minutos. Depois de algumas horas, ou de algumas mensagens seguidas, ele dava o passo como travado: encerrava a inscrição e abria na Central o aviso de que o fluxo parou de tentar, e a mensagem nunca saía. Agora a inscrição volta a esperar a hora marcada, e o passo sai quando ela chega. A fila de follow-ups também mostrava esse passo uma segunda vez, como "promessa", e cancelar essa linha travava a inscrição do mesmo jeito. Agora ele aparece só pela inscrição.
