---
impacto: nada_mudou
secao: corrigido
titulo: Correções do projeto original — WhatsApp, avisos de conexão, fila de eventos e segurança
---

Correções trazidas do DeskcommCRM, o projeto de onde o CRM nasceu:

- A queda do WhatsApp gera um aviso só na Central, atualizado a cada nova queda ("3 quedas desde 13:19"), em vez de um aviso por oscilação; ele fecha depois de 10 minutos com a conexão de pé (PR #6098 de webtecnica).
- A versão padrão do WhatsApp (WAHA) em instalação nova passa a ser a 2026.11.1, que não para de receber mensagens; quem já escolheu a versão no `.env` continua nela (PR #5796 de deskcomm-bot).
- Mensagem que chega pela API oficial da Meta e não pode ser gravada por um problema passageiro do banco volta a ser pedida à Meta, em vez de se perder (PR #6100 de angelusbr).
- A fila de eventos não grava mais o resultado de um evento que outra rodada já assumiu, e não devolve à fila um evento que ainda está sendo processado (PR #5961 de angelusbr).
- Endereços IPv6 que escondem um endereço interno são recusados nos webhooks de saída, como os IPv4 já eram (PR #5845 de melgarafael).
- A tela não fica presa esperando quando o servidor pede para tentar de novo só daqui a muito tempo: o aviso de limite aparece na hora (PR #5776 de melgarafael).
- A página que abre o CRM a partir de um link de fora não pisca um texto antes de seguir; o texto só aparece para quem está sem JavaScript (PR #6001 de julioptdev).
- A bolinha de saúde da conexão não provoca mais erro de montagem da página ao carregar (PR #6046 de webtecnica).

Nada a fazer na atualização.
