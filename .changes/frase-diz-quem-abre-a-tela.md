---
impacto: nada_mudou
secao: corrigido
titulo: A frase que manda a uma tela restrita diz quem pode abri-la
---

Só texto: nenhuma tela mudou de lugar e nenhuma permissão mudou.

Várias mensagens mandavam quem as lê a uma tela que essa pessoa não abre, ou a uma ação que ela não pode fazer. O atendente via na conversa "Reconecte em Configurações › Conexões", ia até lá e caía em "Sem permissão", porque Conexões é tela de administrador. Agora a frase diz quem pode: "um administrador pode reconectá-lo em Configurações › Conexões". Quando a ação é de gerente, diz "um gerente pode".

Onde mudou:

- **Na conversa**: o motivo da mensagem que não saiu (número desconectado, credencial que não pôde ser lida, envio recusado, falta de permissão, modelo fora da lista, conexão excluída, perfil do Instagram caído), o aviso de janela fechada sem modelo aprovado, a sugestão de resposta sem agente publicado e o motivo de perda que não está na lista (cadastrar motivo é de administrador).
- **Na Central de avisos**: conexão caída (por QR, oficial e Instagram), mensagens chegando com atraso ou que não chegam, conversão que falha, aviso e parada da IA por orçamento (o título do aviso dizia "que você definiu" e agora diz "o aviso definido"), foto ou áudio que a IA não conseguiu ler, material que não pôde ser indexado, chave do provedor recusada, agente que precisa concluir a configuração e passo de follow-up com modelo que não existe no número. Quem não pode abrir o orçamento de IA, ou o provedor de leitura de fotos e áudios, agora lê "Peça a quem administra", e não "Peça ao gestor".
- **Nas telas de gerente**: Campanhas (número desconectado, ritmo do número, modelo sem aprovação, envio de teste que falhou), Follow-ups, Formulários e automações (agente sem versão publicada), Anúncios da Meta (o token se gera na Meta e se cola em Configurações › Conexão do Meta Ads), Roteadores, Materiais, o formulário do agente sem número conectado e a tela de Execuções.
- **Na agenda e no Funil**: a jornada de atendimento ainda não configurada diz que um gerente pode configurá-la; o rodapé de "Clientes pela agenda" diz que um administrador pode ligá-la.

Três frases mudam mais que isso:

- Quatro motivos de falha diziam "WhatsApp Oficial" também quando a conversa era de Instagram (acesso expirado, falta de permissão, limite de pedidos). Agora dizem "esta conexão".
- Ao tentar reiniciar uma conexão que não é por QR, a recusa dizia "Este canal é o oficial" mesmo para Instagram, provedor parceiro e chamada de voz. Agora diz "Esta conexão não é por QR: não há sessão para reiniciar. Se parou de funcionar, reconecte ou pareie de novo na aba dela em Configurações › Conexões."
- O aviso de Instagram desconectado trazia a instrução no título; o título agora é só `Instagram "…" desconectado` e a instrução fica no texto.

O motivo da falha na conversa é montado na hora, então as mensagens antigas já aparecem com a frase nova. Os avisos já abertos na Central e a explicação das execuções antigas na aba Atividade das automações continuam com o texto de antes; na aba Atividade, quem usa em espanhol continua vendo a tradução.

Fica para outra atualização: os dois avisos escritos pelo banco ("Uma conversa aguarda um responsável" e o da pausa antiga de IA), os botões que ainda levam quem não pode à tela "Sem permissão" e os outros lugares em que o Instagram é chamado de WhatsApp.
