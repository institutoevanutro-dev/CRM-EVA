---
impacto: capacidade_nova
secao: adicionado
titulo: Follow-up envia as imagens da Resposta rápida, e o áudio que a equipe grava vira texto
---

Duas melhorias trazidas do projeto original (DeskcommCRM). Vêm na atualização, sem precisar fazer nada.

- Follow-up: o passo que usa uma Resposta rápida passa a enviar também as imagens dela, como no Inbox. Cada imagem sai numa mensagem, na ordem da Resposta rápida, com o texto como legenda da primeira e a pausa de segurança do número entre uma e outra. Antes só o texto saía e as imagens ficavam de fora, sem aviso. Se uma imagem não puder sair (termo de uso vencido ou arquivo apagado na Biblioteca), a sequência para e a Central avisa, como já acontece no passo de imagem. Resposta rápida só com texto continua igual. Portado do projeto original (DeskcommCRM, PR #5540 de webtecnica).
- Inbox: o áudio que a equipe grava no CRM passa a ser transcrito, como o áudio do paciente. A transcrição aparece no balão, e a IA, quando volta a atender depois da equipe, sabe o que foi dito. A fala da equipe entra no histórico da IA como mensagem da clínica, não do paciente. A transcrição não é enviada ao paciente. Cada áudio da equipe conta uma transcrição a mais no custo de IA da clínica. Portado do projeto original (DeskcommCRM, PR #5585 de mbiero).
