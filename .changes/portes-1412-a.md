---
impacto: nada_mudou
secao: corrigido
titulo: Passagem para a equipe, devolução à IA e rodízio não atropelam mais quem está atendendo
---

- O aviso de que a conversa passou para a equipe só sai para o cliente que está esperando resposta e escreveu nas últimas 24 horas; vindo do MCP ou de um caso escalado, respeita a janela de envio do número (portado do projeto original, PRs #4804 de webtecnica e #5859 de yunshu0909).
- A pausa da IA de quem responde sem ser o dono da conversa não encurta mais um silêncio sem prazo (portado do projeto original, PR #5950 de angelusbr).
- A pausa do atendimento manual não encurta um silêncio maior que mudou no meio nem desfaz um "Devolver ao automático" feito no mesmo instante (portado do projeto original, PRs #5964 de webtecnica e #5981 de angelusbr).
- Depois do "Devolver ao automático", um turno da IA que já estava rodando não consegue calar a IA de novo (portado do projeto original, PR #6114 de webtecnica).
- Uma mensagem do cliente que chega enquanto a conversa está sendo distribuída não deixa mais o pedido de distribuição travado (portado do projeto original, PR #6023 de angelusbr).
- A devolução automática à IA por prazo vencido não passa por cima de quem está com a resposta a caminho do cliente (portado do projeto original, PR #6077 de angelusbr).
- A devolução ao rodízio não tira a conversa de quem acabou de responder, e grava só a marca dela, sem apagar o que outras partes do sistema guardaram na conversa (portado do projeto original, PRs #6032 e #6041 de angelusbr).

Nada a fazer na atualização.
