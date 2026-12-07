---
impacto: capacidade_nova
secao: adicionado
titulo: Importar planilhas grandes de contatos e leads, e três melhorias no Inbox
---

Quatro melhorias trazidas do projeto original (DeskcommCRM). Vêm na atualização, sem precisar fazer nada.

- Importação: as telas de importar contatos e de importar leads aceitam planilhas com mais de 500 linhas. O sistema divide o arquivo em partes de 500 linhas e envia uma de cada vez, com uma barra de progresso. O resumo soma todas as partes, e cada erro aparece com a linha da planilha original. Dá para parar depois da parte atual e continuar depois. Se uma parte falhar, a importação para e diz a partir de que linha; nos leads, confira o funil antes de importar o que faltou, porque aquela parte pode ter entrado pela metade. As linhas com erro podem ser baixadas em CSV. O arquivo pode ter até 50 MB. Portado do projeto original (DeskcommCRM, PR #5617 de rrfj10).
- Inbox: quando o painel do contato tenta reler os dados e a leitura falha (sistema lento, por exemplo), ele não apaga mais o que já mostrava. Os dados ficam na tela, com um aviso de que são da leitura anterior e um botão "Tentar de novo". Portado do projeto original (DeskcommCRM, PR #5691 de webtecnica).
- Inbox: na janela "Encaminhar mensagem", dá para achar o destino pelo telefone (a partir de 4 dígitos, com ou sem DDD) mesmo quando o contato tem nome salvo. Ajuda quando duas pessoas têm o mesmo nome. Portado do projeto original (DeskcommCRM, PR #5698 de samirhvbr).
- Inbox: os números das abas passam a se atualizar quando chega mensagem ou a conversa muda, em até 10 segundos, em vez de esperar o relógio de 30 segundos. Com a tela parada, o sistema faz menos consultas ao banco. Portado do projeto original (DeskcommCRM, PR #5403 de webtecnica).
