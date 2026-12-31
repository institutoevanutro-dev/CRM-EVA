# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o versionamento segue [SemVer](https://semver.org/lang/pt-BR/).

Se você roda o DeskcommCRM numa VPS, **leia a seção da versão para a qual está atualizando antes de rodar `bash update.sh`**. Mudanças que exigem ação manual aparecem sob **⚠️ Requer atenção**.

## [Não lançado]

## [6.13.1] — 2026-12-31

### Corrigido

- **O follow-up da etapa começa também quando a automação move o card por uma mensagem enviada** A regra "Quando uma mensagem for enviada" movia o card, mas o follow-up que começa quando o card entra na etapa não nascia, e nada na tela avisava. Agora ele começa como no card movido à mão, e sai pelo mesmo número que mandou a mensagem. As outras ações de WhatsApp dessa regra (mandar mensagem, iniciar fluxo) também paravam no mesmo ponto e passam a sair. Cards que já mudaram de etapa antes da atualização não são refeitos.

## [6.13.0] — 2026-12-31

### Adicionado

- **Apagar o CPF de uma ficha** A edição do contato ganhou o botão "Apagar CPF", que aparece quando a ficha tem CPF. Ele marca o CPF para sair, e o CPF é apagado ao clicar em Salvar; "Manter o CPF" desfaz a marca. Serve para o CPF gravado na ficha errada, que antes só podia ser trocado por outro e não podia ser levado à ficha certa. A auditoria registra que o CPF foi apagado, sem o número. Pela API, `PATCH /api/v1/contacts/{id}` aceita `"cpf": null`.

### Corrigido

- **Menos avisos falsos de "resposta não chegou" e retomada que não se repete** A Central deixa de avisar que uma resposta "não chegou" quando o WhatsApp já tinha aceitado a mensagem, ou quando o envio foi cancelado de propósito porque o atendimento mudou; a primeira fica como enviada e a segunda como não enviada, sem aviso. Envios parados há mais de 24 horas não entram mais no aviso. Com a retomada ao devolver ligada, a mesma mensagem do cliente não volta mais à fila a cada devolução quando o roteador, o modo assistido ou a pausa do agente passam a conversa à equipe. A fila de envio ganhou um índice para a varredura de minuto em minuto.

## [6.12.0] — 2026-12-22

### Adicionado

- **Follow-up que segue no horário mesmo quando o lead responde** O gatilho do follow-up ganhou a opção «Seguir no horário mesmo se o lead responder». Até aqui a resposta do contato ou encerrava o fluxo («Cancelar se o lead responder») ou cortava a espera e mandava o passo seguinte na hora. Nenhuma das duas servia a um lembrete de pagamento: um "ok, vou pagar" matava o lembrete, ou o fazia sair colado na resposta. Com a opção ligada, a resposta não encerra nem adianta as esperas por tempo; no gatilho de etapa do funil, o fluxo para quando o negócio sai da etapa. As duas opções são exclusivas, e a falta confirmada continua cancelando na resposta.

## [6.11.0] — 2026-12-22

### Adicionado

- **Número que parece conectado mas não entrega abre um aviso na Central e segura os agendamentos** Uma conexão do WhatsApp pode aparecer como ativa e mesmo assim deixar de entregar: as mensagens saem do CRM e nunca chegam ao servidor de mensagens. Agora, quando um número junta cinco envios sem nenhuma confirmação depois de 20 minutos, a Central abre um aviso para esse número e as mensagens agendadas dele ficam retidas em vez de virarem mais envios perdidos. Nada é cancelado: quando o número volta a entregar, o aviso fecha e os agendamentos seguem. Porte do DeskcommCRM (#5405).

### Corrigido

- **A IA deixa de abrir dois casos para a mesma conversa** Quando a IA pedia ajuda da equipe duas vezes na mesma resposta, ou pedia ajuda e a proteção do envio também abria um caso, a conversa podia ficar com dois casos para o mesmo pedido. Agora as aberturas de uma mesma conversa esperam uma pela outra: a primeira abre o caso e a segunda entra nele. Casos repetidos que já estejam na fila continuam lá e podem ser encerrados pela tela. Porte do DeskcommCRM (#6247).

- **A IA não repete a resposta quando o cliente escreve com o turno em andamento** Quando o cliente manda uma mensagem nova enquanto a IA ainda prepara a resposta anterior, o turno confere de novo, imediatamente antes da primeira bolha, se chegou mensagem nova. Se chegou, a resposta que ainda não saiu é descartada (sem enviar nem parte dela) e o turno da mensagem nova lê a conversa inteira e responde a tudo. Depois da primeira bolha a resposta segue inteira. Porte do DeskcommCRM (#6477).

- **Assumir e devolver sem escrever não deixa mais a mensagem do cliente sem resposta** Com "Continuar a conversa assim que a equipe devolver ao automático" ligada, o agente agora responde à mensagem que o cliente mandou enquanto a conversa estava com a equipe, ou pouco antes de alguém clicar em "Assumir", quando a conversa é devolvida sem resposta da equipe. Antes, ninguém respondia até o cliente escrever de novo. Vale para mensagens de até 24 horas. Com a opção desligada, que é o padrão, nada muda. Porte do DeskcommCRM (#5593 e #6249).

- **O caso avisa quando a resposta da equipe não chegou ao cliente** Quando a equipe concluía um caso, ou pedia uma informação ao cliente, e a conversa já estava com uma pessoa, a IA não escrevia ao cliente, mas a linha do tempo do caso mostrava só "Concluído". O mesmo acontecia com um contato que a IA não está liberada para atender. Agora a linha do tempo diz que o retorno não foi enviado, por quê, e pede para responder ao cliente pela conversa. Porte do DeskcommCRM (#6435).

- **O vigia do WhatsApp e a nova tentativa do agente não mandam a mesma mensagem duas vezes** O vigia que reenvia, a cada minuto, as mensagens da IA paradas na fila do WhatsApp passa a pegar só a mensagem que de fato esperava o canal voltar, e a reserva antes de enviar. A nova tentativa do próprio agente reserva a mensagem do mesmo jeito, e só quem a reservou envia. Antes, em casos raros, o cliente podia receber a mesma mensagem duas vezes. Se o envio falhar antes de chegar ao WhatsApp, a mensagem volta para a fila; se não houver como saber se ela chegou, ela não é reenviada. O reenvio manual pela tela não muda. Porte do DeskcommCRM (#6722).

## [6.10.1] — 2026-12-21

### Alterado

- **Funil mostra o negócio mais recente em cima** Em cada etapa do funil os cartões agora seguem a mesma data do "há X dias" do cartão (a última atividade do negócio, ou a criação quando ainda não houve nenhuma), do mais recente para o mais antigo. Arrastar para outra etapa continua igual; arrastar dentro da mesma etapa não muda mais a ordem, porque a coluna é ordenada por data. Vem na atualização, sem precisar fazer nada.

## [6.10.0] — 2026-12-21

### Adicionado

- **Automação "Quando uma mensagem for enviada", inclusive pelo celular** As regras de automação ganham o gatilho "Quando uma mensagem for enviada no WhatsApp". Ele vale para o que sai pelo CRM (equipe, IA, follow-up, campanha) e para o que a equipe manda direto pelo celular, e aceita a condição "Texto da mensagem contém". Exemplo: quando alguém da equipe mandar a mensagem com o pedido do comprovante, mover o card para a etapa de aguardar pagamento, e o lembrete daquela etapa começa sozinho. A mensagem que a própria automação envia não dispara o gatilho de novo, e mensagem que falhou não conta como enviada.

### Corrigido

- **Follow-up e antirresfriamento não falam com negócio perdido** Quem tem o negócio mais recente numa etapa de perda do funil (perdido ou desqualificado, pela marca da etapa e não pelo nome) não entra mais em follow-up nem no antirresfriamento. Se já estava numa sequência, ela é encerrada antes do próximo envio, com o motivo escrito no histórico. Um negócio perdido antigo não cala o contato que voltou e abriu um negócio novo. Vem na atualização, sem precisar fazer nada.

## [6.9.0] — 2026-12-21

### Alterado

- **O aviso de atendimento no WhatsApp abre a conversa, com o caso no topo** O link do aviso ao responsável (caso novo e lembrete) abria a tela do caso, longe do que o cliente escreveu. Agora abre a conversa: no topo aparece o resumo do caso e uma caixa para escrever a resposta, que a IA repassa ao cliente antes de encerrar o assunto. Pedir algo ao cliente, passar para atendimento humano e encerrar sem avisar continuam na tela do caso, pelo link "Mais opções". O cartão aparece em qualquer conversa com caso esperando a equipe, mesmo aberta pela lista.

### Corrigido

- **Ligar ou pausar uma regra de automação não apaga mais as condições dela** O botão de ligar e pausar regra em Webhooks › Regras gravava a regra sem condições, e ela passava a disparar para todo evento do gatilho. Agora só muda o que foi enviado. Regra que já perdeu as condições por esse defeito continua sem elas: confira as suas regras ativas e reponha as condições onde faltarem. O mesmo defeito voltava o fuso de uma unidade da agenda para São Paulo quando ela era desativada ou renomeada; também corrigido.

## [6.8.0] — 2026-12-18

### Adicionado

- **A automação pode tirar o contato da IA** Nova ação nas Automações, "Tirar da IA (sempre atendimento humano)": marca o contato como sempre atendimento humano, o mesmo botão da ficha do contato. A IA para de responder aquela pessoa e os passos de follow-up escritos pela IA são pulados; os de texto fixo, modelo e mídia continuam saindo. Com o gatilho "Quando chegar mensagem no WhatsApp" e a condição "Texto da mensagem contém", quem escreve sobre um assunto que a equipe atende sai da IA na própria mensagem. A ação não avisa a pessoa nem a equipe: para responder na hora, ponha na mesma regra uma mensagem fixa. Só liga: para devolver à IA, tire a marca na ficha do contato e clique em Devolver ao automático.

### Corrigido

- **O follow-up com espera adaptativa sai na hora do dia que a orientação pede** Quando a orientação de uma espera adaptativa pedia uma hora do dia ("no dia
  seguinte, entre 11h e 13h"), o agente calculava a espera a partir do momento em
  que a pessoa entrava no fluxo, e não de quando a espera de fato começava. Com
  esperas fixas e envios adiados pela janela de horário no meio, a sequência
  inteira escorregava: passos planejados para o meio-dia e o fim da tarde saíam às
  7h, 10h30 e 14h, e uma sequência de três dias virava quatro ou cinco. Agora o
  agente indica a hora do dia, e o sistema calcula quanto esperar no momento em que
  a espera começa, no fuso da organização, sempre dentro do mínimo e do máximo da
  espera. O dossiê do follow-up mostra "até 12:00 ou 19:30" nessas esperas. Vale
  para os follow-ups que começarem depois da atualização.

## [6.7.0] — 2026-12-15

### Adicionado

- **O Prontuário completa os dados vazios do contato vinculado** Quando uma ficha do Prontuário está ligada a um contato do CRM, o Prontuário
  pode preencher o que está vazio no contato: nascimento, telefone, e-mail, CPF e
  endereço. Nada que já está no CRM é trocado, e o nome nunca muda. Se o telefone,
  o e-mail ou o CPF já é de outra ficha da clínica, ele não entra: são fichas
  duplicadas, para juntar em Contatos. O celular entra sempre com o nono dígito.
  O Histórico de alterações registra, com o contato como alvo, quais campos
  entraram e quais ficaram de fora por já serem de outra ficha, sem os valores.
  Por enquanto isso não aparece na Central de avisos.

## [6.6.7] — 2026-12-15

### Corrigido

- **WhatsApp caído não fica mais a noite toda fora** - Quando a conexão do WhatsApp cai e as três tentativas rápidas de religar não bastam, o sistema não desiste mais: segue tentando sozinho a cada 30 minutos até a conexão voltar, sem pedir o QR de novo. Antes ele parava depois da terceira tentativa, e a conexão marcada como falha nunca era religada; numa queda de madrugada isso deixou dois números dez horas fora, até alguém clicar em Reconectar.
  - O aviso na Central diz que o sistema segue tentando, em vez de trocar para "fora do ar (FAILED)" no meio da queda.
  - Conexão que nunca chegou a escanear o QR continua de fora: não há número para trazer de volta.

  Nada a fazer na atualização.

## [6.6.6] — 2026-12-14

### Corrigido

- **Passagem para a equipe, devolução à IA e rodízio não atropelam mais quem está atendendo** - O aviso de que a conversa passou para a equipe só sai para o cliente que está esperando resposta e escreveu nas últimas 24 horas; vindo do MCP ou de um caso escalado, respeita a janela de envio do número (portado do projeto original, PRs #4804 de webtecnica e #5859 de yunshu0909).
  - A pausa da IA de quem responde sem ser o dono da conversa não encurta mais um silêncio sem prazo (portado do projeto original, PR #5950 de angelusbr).
  - A pausa do atendimento manual não encurta um silêncio maior que mudou no meio nem desfaz um "Devolver ao automático" feito no mesmo instante (portado do projeto original, PRs #5964 de webtecnica e #5981 de angelusbr).
  - Depois do "Devolver ao automático", um turno da IA que já estava rodando não consegue calar a IA de novo (portado do projeto original, PR #6114 de webtecnica).
  - Uma mensagem do cliente que chega enquanto a conversa está sendo distribuída não deixa mais o pedido de distribuição travado (portado do projeto original, PR #6023 de angelusbr).
  - A devolução automática à IA por prazo vencido não passa por cima de quem está com a resposta a caminho do cliente (portado do projeto original, PR #6077 de angelusbr).
  - A devolução ao rodízio não tira a conversa de quem acabou de responder, e grava só a marca dela, sem apagar o que outras partes do sistema guardaram na conversa (portado do projeto original, PRs #6032 e #6041 de angelusbr).

  Nada a fazer na atualização.

- **Agente de IA, mídia e follow-up — oito correções trazidas do projeto original** Oito correções trazidas do projeto original (DeskcommCRM). Vêm na atualização, sem precisar fazer nada.

  - Agente: uma duração como "sessão de 1h30" não é mais lida como horário de agenda. Antes, o agente podia ser barrado por "citar horário sem consultar a agenda" ao falar só da duração. Portado do projeto original (DeskcommCRM, PR #5890 de yunshu0909).
  - Agente: um link com "?" (por exemplo, um link de agendamento com parâmetros) sai inteiro, sem ser partido em duas mensagens curtas. Portado do projeto original (DeskcommCRM, PR #5915 de angelusbr).
  - Mídia: sem a credencial de IA configurada, a leitura da foto ou do documento que o paciente manda falha na primeira tentativa, em vez de tentar cinco vezes, e a Central avisa o que falta. O áudio segue como antes. Portado do projeto original (DeskcommCRM, PR #5865 de webtecnica).
  - Inbox: uma imagem que o navegador entrega sem tipo (comum em print colado ou arquivo vindo de outro app) é reconhecida pela extensão: aparece na prévia e sai como imagem, também na nota interna. Portado do projeto original (DeskcommCRM, PR #5880 de julioptdev).
  - IA: no agente que responde pela OpenAI e fecha o turno no Claude, o resumo do turno com ferramenta não falha mais (a OpenAI devolvia um texto vazio que o Claude recusava). A resposta ao paciente já saía; o que falhava era o fechamento. Portado do projeto original (DeskcommCRM, PR #6074 de jmpo).
  - Follow-up: a espera que começa logo depois de uma classificação não é mais encurtada pela mensagem seguinte da mesma conversa. Antes, duas mensagens seguidas do paciente podiam fazer sair duas mensagens do fluxo em menos de 1 minuto. A resposta ao que o paciente acabou de receber continua cortando a espera, como antes. Portado do projeto original (DeskcommCRM, PR #5759 de webtecnica).
  - Inbox: o áudio que o aparelho precisa preparar para tocar não toca mais depois que você sai da conversa, e o aviso de "muitas conversões" não aparece na conversa seguinte. Portado do projeto original (DeskcommCRM, PR #5914 de samirhvbr).
  - Inbox: o arquivo acima de 50 MB é recusado na hora de escolher, com o aviso do limite, em vez de abrir a prévia e falhar só no "Enviar". Portado do projeto original (DeskcommCRM, PR #5487 de webtecnica).

- **Correções do projeto original — WhatsApp, avisos de conexão e segurança** Correções trazidas do DeskcommCRM, o projeto de onde o CRM nasceu:

  - A queda do WhatsApp gera um aviso só na Central, atualizado a cada nova queda ("3 quedas desde 13:19"), em vez de um aviso por oscilação; ele fecha depois de 10 minutos com a conexão de pé (PR #6098 de webtecnica).
  - A versão padrão do WhatsApp (WAHA) em instalação nova passa a ser a 2026.11.1, que não para de receber mensagens; quem já escolheu a versão no `.env` continua nela (PR #5796 de deskcomm-bot).
  - Mensagem que chega pela API oficial da Meta e não pode ser gravada por um problema passageiro do banco volta a ser pedida à Meta, em vez de se perder (PR #6100 de angelusbr).
  - Endereços IPv6 que escondem um endereço interno são recusados nos webhooks de saída, como os IPv4 já eram (PR #5845 de melgarafael).
  - A tela não fica presa esperando quando o servidor pede para tentar de novo só daqui a muito tempo: o aviso de limite aparece na hora (PR #5776 de melgarafael).
  - A página que abre o CRM a partir de um link de fora não pisca um texto antes de seguir; o texto só aparece para quem está sem JavaScript (PR #6001 de julioptdev).
  - A bolinha de saúde da conexão não provoca mais erro de montagem da página ao carregar (PR #6046 de webtecnica).

  Nada a fazer na atualização.

- **Correções trazidas do projeto original (convite, campos, campanhas, prazo LGPD, limpeza de testes, junção de fichas)** Oito correções do DeskcommCRM, o projeto de que este CRM deriva:

  - Quem abre de novo o link de um convite que já aceitou vai direto para o app, em vez de ver o botão "Aceitar convite" outra vez (PR #5877 de gabrielkashimarki).
  - Campo personalizado de número mostra o valor gravado como texto (por exemplo, vindo de importação), em vez de aparecer vazio (PR #6075 de faru1983).
  - Na campanha, métrica que não chegou aparece como "—" com o aviso "Não foi possível atualizar as métricas da campanha." e o botão "Tentar novamente", em vez de zero (PR #5787 de samirhvbr).
  - O alarme de prazo dos pedidos de LGPD conta dias úteis no fuso da organização, como o próprio prazo, e não avisa antes da hora num fim de semana ou feriado (PR #5986 de webtecnica).
  - "Limpar dados de teste" também apaga as tarefas (PR #5881 de xofrd).
  - "Limpar dados de teste" não para mais quando há venda registrada, captação de lead ou ligação: elas saem junto (PR #5885 de xofrd).
  - O fechamento da entrega do link da reunião não trava mais com quem edita o compromisso logo depois de juntar duas fichas (PR #6034 de angelusbr).
  - Juntar duas fichas volta a funcionar quando a ficha absorvida já teve follow-up; o follow-up que estava para sair dela não é enviado (PR #6045 de angelusbr).

## [6.6.5] — 2026-12-14

### Corrigido

- **O aviso ao paciente quando a IA passa a conversa não fala mais em "respostas automáticas"** Quando a IA passava a conversa para a clínica, o paciente lia frases como
  "Pausei as respostas automáticas para tratar disso com cuidado", que contavam
  com todas as letras que um robô respondia até ali. Agora a abertura é a de
  quem atende ("Deixa eu olhar isso com cuidado.", "Entendi! Quero conferir isso
  direitinho."), seguida do mesmo fecho de antes, que diz se há gente livre ou
  quando voltamos. O aviso de quem pediu para parar de receber mensagens não
  mudou. Nada a fazer na atualização.

## [6.6.4] — 2026-12-11

### Corrigido

- **Link do CRM aberto pelo WhatsApp não pede mais login de novo** Quem clicava num link do CRM recebido no WhatsApp Web (por exemplo, o aviso de
  um atendimento para resolver) caía na tela de entrar, mesmo já logado em outra
  aba. O mesmo acontecia ao abrir o app instalado pelo ícone no celular.

  O cookie de sessão é SameSite=Strict, e o navegador não o envia quando a
  navegação começa em outro site. Agora essa abertura passa por uma página-ponte
  do próprio CRM, que refaz a navegação de dentro do site. Com sessão, a pessoa
  cai direto na tela do link; sem sessão, vai ao login como antes. O cookie
  continua Strict.

  Nada a fazer na atualização.

## [6.6.3] — 2026-12-11

### Corrigido

- **A frase que manda a uma tela restrita diz quem pode abri-la** Só texto: nenhuma tela mudou de lugar e nenhuma permissão mudou.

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

## [6.6.2] — 2026-12-10

### Corrigido

- **Quando a assistente promete conferir e voltar, alguém da equipe recebe o caso** Quando a agenda falhava, a assistente era instruída a dizer "alguém da equipe confirma o horário". A trava que exige um caso aberto antes de uma promessa só reconhecia "a equipe vai confirmar". No presente, a frase saía sem caso e ninguém recebia a pendência.

  Agora as instruções pedem a frase na primeira pessoa, como o resto da conversa ("Vou confirmar o horário e te retorno"). A trava reconhece essa promessa: antes de enviar, a assistente abre o caso e o responsável é avisado. Se insistir sem abrir, o sistema abre o caso sozinho. Com os casos desligados no agente, a promessa continua barrada, e a assistente é orientada a passar a conversa para uma pessoa quando puder.

  Quando a assistente tem a ferramenta de agenda e ainda não a usou, "vou verificar a agenda e te confirmo" continua levando à consulta da agenda, e não a um caso.

  O horário reservado que espera aprovação não vira caso: a assistente diz que separou o horário e que ele ainda depende de aprovação, sem prometer retorno, e a aprovação segue na Agenda como antes. Lembretes ("te aviso na véspera") e avisos condicionais ("te aviso se abrir vaga") também não abrem caso. Nada muda na instalação.

## [6.6.1] — 2026-12-10

### Corrigido

- **Os avisos escritos pelo banco citam o caminho que o menu mostra hoje** Só texto: nenhuma tela mudou de lugar nem de funcionamento.

  Dois avisos da Central são escritos pelo banco e continuavam com o menu antigo. "Uma conversa aguarda um responsável" mandava a "Configurações → Atendimento" e agora manda a "Configurações › Distribuição de atendimento", que é onde se escolhem os responsáveis por número; quando o problema é o canal de origem da conversa, dizia só "nas Conexões" e agora diz "em Configurações › Conexões". "A pausa antiga de IA por gasto foi desligada" mandava a "Uso de IA › Orçamento" e agora manda a Análise › Assistente em números › Uso de IA, no cartão "Orçamento mensal de IA", botão "Editar limite", opção "Parar a IA".

  Desta vez o que já estava gravado também muda: os avisos desses dois tipos que ainda estão abertos ou vistos na Central ganham o caminho novo na atualização. Aviso já resolvido fica como foi lido.

  Duas frases citavam o cartão "Orçamento mensal de IA" entre parênteses e passam a citá-lo como as outras ("… Uso de IA, no cartão “Orçamento mensal de IA”"): o resumo entregue a quem assume a conversa quando a IA para por gasto e o aviso dessa parada. No importador de clínicas, o aviso de convite criado sem e-mail mandava a "Configurações › Equipe › Convites", como se Convites fosse uma aba; agora diz "Configurações › Equipe, na lista de Convites". O comentário da chave `AI_BUDGET_ENFORCEMENT` nos arquivos de exemplo (`.env.example` e `.env.hostgator.example`) também citava "Uso de IA › Orçamento" e foi acertado. Nos mesmos arquivos de exemplo e no kit de instalação (`hostgator-setup-kit/README.md` e `CLAUDE.md`), "IA › Credenciais" virou "Configurações › Chaves de acesso à IA" e "IA › Provedores" virou "Configurações › Provedores", os nomes que o instalador já usa. O guia do importador (`scripts/README.md`) ganhou o mesmo caminho dos Convites. O `.env` de quem já instalou não muda.

## [6.6.0] — 2026-12-10

### Adicionado

- **Guia do CRM, passo a passo, dentro do próprio CRM** Uma tela nova, "Guia do CRM", abre pelo cartão Minha conta, no rodapé do menu, para todo papel (inclusive Somente leitura) e também com a interface simplificada. São 12 capítulos para a recepção, os atendentes, a gerência e os profissionais: como tudo se liga, primeiros passos, conversas, assistente, funis, agenda, follow-ups, pendências, contatos, gestão, rotina do dia e o que fazer quando algo dá errado. Cada passo diz quem pode, para que serve, onde clicar e o que acontece depois, com os nomes dos botões como a tela mostra. O texto vale para qualquer clínica: os funis, etapas, agentes e assuntos de cada instalação são os que ela cadastrou. Em espanhol para quem usa o CRM em espanhol. Vem na atualização, sem precisar fazer nada.

### Alterado

- **A assistente fala pela empresa, sem citar "a equipe" como alguém de fora** Quando a IA sai de campo, a mensagem automática ao cliente deixou de dizer "chamei alguém da equipe", "passei para um atendente humano" ou "o time volta a atender". Agora ela fala na primeira pessoa, como a própria empresa, e diz só o que aconteceu: "Claro! Já te passei para o nosso atendimento.", "seu pedido ficou registrado e retornamos amanhã". Nenhuma frase promete que as respostas automáticas acabaram de vez, porque a devolução automática pode trazer a IA de volta. O prazo continua o de antes: sem ninguém configurado, nenhum prazo; com ninguém livre, nada de prazo curto; fora do horário, a volta conhecida.

  As instruções que o sistema dá à IA depois de passar a conversa ou de anotar um dado do cliente seguem a mesma voz. O dado anotado continua sem ser dito como atualizado no cadastro ("anotei para conferir antes de atualizar"), e só quando a proposta foi mesmo registrada. Como a frase não cita mais a equipe, anotar um telefone ou e-mail novo não esbarra mais na trava de promessa de humano, que nos agentes com casos ligados podia abrir um caso e passar a conversa para a fila. A passagem pedida por um agente externo não promete mais "em instantes" e, quando não é registrada, não é anunciada. Vem na atualização, sem precisar fazer nada.

## [6.5.1] — 2026-12-09

### Alterado

- **Cada tela tem um nome só, e as frases mandam pelo caminho que o menu mostra hoje** Só texto: nenhuma tela mudou de lugar nem de funcionamento.

  A tela de conversas se chama "Conversas" em toda frase (botões, avisos e mensagens ainda diziam "Inbox" ou "Caixa de entrada"; "Ocultar do Inbox" virou "Ocultar das Conversas").

  Três telas tinham um nome no menu ou na aba e outro no título, e duas telas diferentes se chamavam "Meta Ads". Agora cada uma tem um nome só: "Credenciais" passa a se chamar "Chaves de acesso à IA" (a busca continua achando por "credenciais"); "Uso e orçamento" passa a se chamar "Uso de IA" (a busca continua achando por "orçamento"); a aba "Materiais" abre a tela "Materiais" (o título dizia "O que o agente sabe"); e, das duas telas chamadas "Meta Ads", a de Configurações passa a se chamar "Conexão do Meta Ads".

  As mensagens que dizem onde resolver uma coisa citavam caminhos do menu antigo, como "IA › Agentes", "Configurações › Funis", "Canais › Conexões" e "Ajustes → Modelos", ou só o nome de uma tela que o menu não mostra ("reconecte em Conexões", "no painel de Provedores"). Agora citam o caminho de hoje, começando pelo que o menu mostra: "Assistente › Agentes", "Configurações › Etapas do funil", "Configurações › Conexões", "Configurações › Provedores", "Atendimento e vendas › Respostas rápidas", "Análise › Assistente em números › Uso de IA". Nos follow-ups, a tela de automações ainda era chamada de "Webhooks": agora é "Configurações › Formulários e automações", e o gatilho se chama só "Automação". O link "Ver no Kanban" passa a ser "Ver em Funis". O instalador também: a tela final manda cadastrar a chave em "Configurações › Chaves de acesso à IA".

  Algumas dessas mensagens mudam mais que o caminho, porque o lugar citado não fazia o que a frase mandava. O aviso de número de voz sem conexão mandava desconectar e parear em "Configurações › Canais"; agora diz que um administrador pode desligar e ligar de novo a chamada de voz em Configurações › Segurança e parear em Configurações › Conexões › Chamada de voz. O aviso de número sem modelo aprovado, na conversa, citava "Conexões → Templates", que não existe; agora diz onde se cria e onde se sincroniza: no número oficial, cria-se no Gerenciador do WhatsApp e sincroniza-se em Configurações › Conexões › API Oficial (Meta) › Templates da Meta; no provedor parceiro, em Configurações › Conexões › Provedor parceiro › Modelos do parceiro. Na campanha, que aceita os dois tipos de número, o aviso manda criar um modelo e sincronizar em Configurações › Conexões. Na aba Atividade das automações, o aviso de IA não configurada mandava cadastrar uma chave em "Provedores de IA"; a causa é configuração do servidor, e a frase agora manda pedir a quem administra o servidor. O aviso de reinício da conexão que não deu certo passa a abrir por "Reconecte em Configurações › Conexões", para a instrução caber na notificação do celular. E em Configurações › Etapas do funil, sem funil nenhum, o link "Criar em Funis › Novo funil" passa a ser "Criar em Funis".

  Em Análise › Histórico › Histórico de alterações, ocultar um contato das Conversas e trazê-lo de volta aparecem em frase ("ocultou um contato das Conversas" e "trouxe um contato de volta às Conversas"), também nas linhas antigas; antes aparecia o código da ação.

  O que já estava gravado antes da atualização não é reescrito: avisos já abertos na Central e o motivo de follow-ups já encerrados continuam com o texto antigo. O aviso "Conversa aguardando responsável" ainda cita "Configurações → Atendimento" (a tela é Configurações › Distribuição de atendimento); ele é escrito pelo banco e fica para outra atualização.

## [6.5.0] — 2026-12-08

### Alterado

- **O aviso ao responsável chega ao celular também quando a conversa é no número oficial** Quando a conversa com o paciente era no número oficial do WhatsApp (o que só manda mensagem por modelo aprovado), o aviso ao responsável não saía: a tarefa nascia, mas o WhatsApp não chegava ao celular, e Casos dizia "não avisado: este canal não envia avisos".

  Agora o aviso sai pelo primeiro WhatsApp da clínica conectado por QR, no horário e no ritmo desse número. Quem recebe o aviso continua decidido pelo número da conversa. O texto do aviso (o título do caso, o primeiro nome do paciente e o link) fica também no histórico desse WhatsApp por QR, no celular e no WhatsApp Web dele, que em geral são os da recepção. A conversa num número conectado por QR continua avisando pelo próprio número. Com um número por QR desconectado e outro conectado, o aviso sai pelo conectado; se nenhum estiver conectado, ele espera e tenta de novo; sem nenhum número por QR, nada muda. Vem na atualização, sem precisar fazer nada.

## [6.4.0] — 2026-12-08

### Adicionado

- **O follow-up de silêncio pode dizer para quem é, e quem está fora recebe uma etiqueta** No gatilho de silêncio entram dois campos opcionais: "Público deste fluxo" e "Etiqueta para quem está fora do público". Com o público preenchido, a mesma leitura da conversa que o agente faz antes da primeira mensagem julga também se o contato é desse público. Se não for, nada sai (vale mais que uma promessa de retorno), o contato recebe a etiqueta configurada e a inscrição encerra com o motivo na fila de follow-ups. Sem o público, nada muda.

  Um fluxo de silêncio ativo com essa etiqueta nos segmentos, escolhido num agente publicado com follow-up habilitado, pega o contato quando o silêncio dele está entre o tempo desse outro fluxo e 24 horas a mais, e só se o contato calou depois de esse fluxo entrar no ar: dê a ele um tempo de silêncio igual ou maior que o do primeiro. Se nenhum outro fluxo assim usar a etiqueta, o motivo na fila diz isso.

- **O follow-up de silêncio pode chamar só quem a equipe atendeu e deixou parado** No gatilho de silêncio entra o interruptor "Só quando a última mensagem foi de alguém da equipe". Ligado, o fluxo só começa quando a última mensagem enviada ao contato, depois da última dele, foi escrita por uma pessoa da equipe, pelo Inbox ou pelo celular. Mensagem da IA, de outro fluxo, lembrete, campanha, regra de automação, resposta automática do WhatsApp Business e o eco do próprio envio não contam. Serve para retomar quem a equipe atendeu e deixou parado, sem chamar de novo quem já recebeu a sequência de outro fluxo do mesmo segmento. O tempo de silêncio conta da mensagem da equipe, e não da mensagem do contato: quem escreveu no sábado e foi respondido na segunda ainda entra. A mensagem da equipe só vale como resposta até 7 dias depois da última do contato; depois disso é mensagem nova e não conta. Se não der para conferir a conversa, o contato não entra naquele minuto e a varredura tenta de novo no seguinte. O interruptor só funciona com "Seguir mesmo com a equipe atendendo". Num fluxo em "Pausar" ou "Cancelar quando a equipe assume", o botão do gatilho vira "Salvar e passar a «Seguir mesmo com a equipe atendendo»" e grava as duas mudanças de uma vez; por outro caminho, a combinação é recusada com explicação. Desligado, nada muda.

### Alterado

- **O follow-up de silêncio lê a conversa antes da primeira mensagem** Antes da primeira mensagem de um follow-up de silêncio, o agente lê a conversa. Não envia quando ela mostra algo fechado: o contato já marcou horário, já pagou ou já mandou o comprovante. Quando há uma promessa ainda no prazo (o contato ficou de pagar ou de dar retorno, pediu para falar outro dia, a equipe ficou de ligar), ele espera e lê a conversa de novo na hora combinada, ou 24 horas depois da promessa quando não há data; promessa vencida é silêncio comum, e a mensagem sai. Cada espera vai até 7 dias; o agente espera no máximo 5 vezes e nunca além de 30 dias desde a inscrição, e depois disso a mensagem sai (o histórico diz que a promessa já tinha esperado o limite). Se o contato escrever durante a espera, a inscrição continua esperando a hora combinada (com "Cancelar se o lead responder" desligado, o padrão). Serve sobretudo a quem atende pelo celular ou por outra plataforma e agenda fora do CRM: nesses casos, a conversa é o único lugar onde isso aparece. Quem só parou de responder recebe a mensagem como antes.

  A inscrição que não enviou encerra com o motivo, que aparece na fila de follow-ups (coluna "Nó atual / Motivo") e no histórico da inscrição; a espera também aparece no histórico, com a hora em que o agente lê de novo. A fila passa a mostrar o motivo de toda inscrição cancelada, no lugar do passo em que ela parou.

  A leitura é uma chamada de IA a mais por follow-up de silêncio, só no primeiro envio (e mais uma a cada espera), e tem ponto próprio na tela de provedores ("Ler a conversa antes do primeiro follow-up"). Se a leitura falhar de vez (provedor fora do ar ou sem crédito, orçamento de IA esgotado), a mensagem sai como saía antes, e o histórico da inscrição diz que ela saiu sem a leitura. Vem na atualização, sem precisar fazer nada.

### Corrigido

- **O passo de follow-up que espera a janela de horário não morre mais quando o contato escreve, nem aparece na fila como promessa** Quando um passo de follow-up esperava a janela de horário abrir, uma mensagem do contato nessa espera fazia o sistema conferir o envio de novo a cada poucos minutos. Depois de algumas horas, ou de algumas mensagens seguidas, ele dava o passo como travado: encerrava a inscrição e abria na Central o aviso de que o fluxo parou de tentar, e a mensagem nunca saía. Agora a inscrição volta a esperar a hora marcada, e o passo sai quando ela chega. Isso vale quando "Cancelar se o lead responder" está desligado, como vem na maioria dos fluxos; no fluxo de falta confirmada ele fica sempre ligado, e a mensagem do contato encerra a recuperação, como antes. O passo escrito pela IA, quando a janela de envio do número estava fechada ou o número já tinha atingido o limite de mensagens do dia, nem registrava a espera, e numa espera longa a inscrição também era encerrada; agora ele espera como os outros, e o histórico da inscrição diz por quê. Num fluxo de silêncio, o passo que esperava também passa a respeitar o retorno que o agente agendou com o contato, como os outros passos já respeitavam: segura o fluxo até depois do retorno. Quando a inscrição termina (cancelada pela equipe, concluída ou encerrada pelo sistema) ou o fluxo é excluído, a volta agendada do passo é desligada junto; antes ela ficava ligada até a hora marcada, e o contato aparecia no Radar como "em voo". A fila de follow-ups também mostrava esse passo uma segunda vez, como "promessa", e cancelar essa linha travava a inscrição do mesmo jeito. Agora ele aparece só pela inscrição. O mesmo engano valia para os retornos do agente: enquanto o passo esperava, o agente ouvia que já havia um retorno marcado e não agendava o dele, e a lista e o cancelamento de retornos pelo MCP mostravam e cancelavam o passo. Agora só o retorno de verdade aparece ali.

- **"Retomar" num negócio parado não segue mais às cegas quando o sistema não consegue conferir o contato ou o que já está agendado** Ao clicar em "Retomar" no card de um negócio que parou de responder, o sistema confere o contato e se já existe mensagem agendada para ele. Se a conferência do contato falhava, a sugestão era dada como aceita sem agendar nada e sem aviso, e um segundo clique dizia que ela já tinha sido decidida: a retomada nunca saía. Se a dos envios falhava, a retomada saía mesmo assim, às vezes por cima de outra mensagem. Agora, nos dois casos, aparece um erro, a sugestão continua no card e dá para clicar de novo. Quando o contato tinha ao mesmo tempo um retorno do agente e um passo de follow-up esperando, a conferência dos envios também falhava, e a retomada saía junto deles; agora ela não sai por cima.

- **Segmento do gatilho de silêncio escrito com maiúscula passa a casar com a etiqueta** As etiquetas do contato são gravadas em minúsculas, e os segmentos do gatilho de silêncio eram comparados como foram digitados: um segmento "VIP" nunca casava com a etiqueta "vip", e o fluxo não pegava ninguém. Agora o segmento é comparado do mesmo jeito que a etiqueta, inclusive nos fluxos já salvos. Um fluxo que tinha segmento com maiúscula passa a pegar os contatos com essa etiqueta, como pega os outros, sem ir atrás de silêncio antigo.

## [6.3.3] — 2026-12-08

### Corrigido

- **Os avisos de conversa que precisa de uma pessoa não dizem mais quem pediu nem quem passou, quando não foi isso** No Início e na Central de avisos, os avisos vêm separados por assunto. O assunto das conversas que precisam de uma pessoa aparecia como "Paciente pediu para falar com uma pessoa" para todas elas, inclusive quando o paciente não pediu nada: a IA não tinha confiança na resposta, percebeu o cliente insatisfeito, o teto de gasto com IA foi atingido, alguém da própria equipe passou a conversa, ou a mensagem chegou com atraso. O assunto passa a ser "Conversas que precisam de uma pessoa".

  Na aba Resolvidos da Central, cada um desses avisos trazia "O assistente passou um atendimento para um humano", também quando quem passou foi alguém da equipe. Passa a ser "Conversa que precisa de uma pessoa".

  O aviso que chega ao celular dizia "A IA passou uma conversa para a equipe" nesses mesmos casos, e passa a dizer "Conversa que precisa de uma pessoa". Em Configurações › Notificações, a linha que liga esse aviso no celular se chamava "Conversa passada pela IA" e ganha o mesmo nome; a descrição do som "Precisa de uma pessoa" também deixa de dizer que foi o assistente quem passou.

  Três outras telas descreviam esses avisos do mesmo jeito e foram ajustadas: o subtítulo da Central de avisos ("O que o assistente passou para a equipe…") passa a ser "O que precisa da atenção da equipe…"; em Configurações › Distribuição de atendimento, a linha "Pedido de atendente e o que não tiver dono" passa a ser "Conversa que a IA passa para uma pessoa e o que não tiver dono" (o pedido do paciente é só um dos motivos); e em Análise › Evolução da IA, a explicação do número "Casos que precisaram de uma pessoa" deixa de dizer que foi o agente quem passou.

  Três descrições da Central de avisos também diziam que tudo ali vinha do assistente, quando a Central traz ainda a conexão que caiu e a conversa que alguém da equipe passou: a frase da Central sem aviso aberto ("Quando o assistente precisar de você…"), a descrição dela na busca ("O que a IA encontrou e precisa de uma decisão sua.") e o cartão dela no fim da configuração inicial ("Quando ele pede ajuda"). As três passam a falar do que precisa da atenção da equipe. O cartão dizia ainda que, depois da sua decisão, o assistente "volta a andar com a sua resposta"; na conversa que precisa de uma pessoa ele fica de fora até ela ser devolvida ao automático, e o cartão passa a dizer isso.

  O aviso sem tipo próprio aparecia como "Aviso do assistente", mesmo quando não vinha dele (um aviso da agenda, por exemplo). Passa a ser "Aviso do sistema".

  Em Análise › Desempenho, no bloco "Custo do atendimento", o número "Passagens para atendente" trazia a nota "Confiança perdida na automação.". O número conta as passagens registradas no negócio do cliente, por qualquer motivo, também as feitas pela própria equipe e as que acontecem quando o limite de gasto com IA é atingido (a de contato sem negócio não entra), e a nota passa a dizer isso. O número não muda.

  O título e o motivo de cada aviso continuam como eram. Para quem usa o sistema em espanhol, a frase que diz o tipo de três avisos (presença a confirmar, recuperação que precisa de decisão e comentário do Instagram parado) aparecia em português e ganhou tradução. Vem na atualização, sem precisar fazer nada.

## [6.3.2] — 2026-12-08

### Corrigido

- **O gestor passa a ver o Histórico de alterações** O menu já mostrava "Histórico de alterações" para quem tem o papel de gestor, e a tela dizia "Visível para gestores e administradores", mas a lista abria vazia para o gestor: só o administrador recebia as linhas. Agora o gestor vê o mesmo que o administrador, sempre só da própria clínica, e a exportação em CSV passa a funcionar para ele. Isso inclui o que o histórico guarda de dados pessoais: valores antigos de contatos (também de pacientes já anonimizados), o que a IA recebeu nas ferramentas, os pedidos da LGPD e o IP de quem fez cada alteração. Atendente e leitor continuam sem acesso. Vem na atualização, sem precisar fazer nada.

## [6.3.1] — 2026-12-07

### Corrigido

- **A atualização deixa de acusar erro depois de juntar contatos** Depois de juntar dois contatos que tinham conversa no mesmo número de WhatsApp, toda atualização mostrava "Apareceram avisos no banco que NÃO são os esperados", com três linhas `duplicate key value violates unique constraint "uniq_conversations_1to1_per_contact_session"`.

  Nada se perdia: a conversa repetida fica guardada no cadastro antigo, como a tela avisa ao juntar ("continuaram no cadastro antigo"). A atualização tentava movê-la de novo, falhava, e com isso também deixava de mover as outras conversas do cadastro antigo que podiam ir. Agora ela pula a conversa repetida, move as demais e termina sem erro. O mesmo vale para a sugestão de dado do contato ainda não decidida (fica no cadastro antigo quando o principal já tem uma do mesmo campo) e para o follow-up: se o principal já tem um em andamento ou pausado, o do cadastro antigo é encerrado, para a pessoa nunca ficar com dois. Vem na atualização, sem precisar fazer nada.

## [6.3.0] — 2026-12-07

### Adicionado

- **Importar planilhas grandes de contatos e leads, e três melhorias no Inbox** Quatro melhorias trazidas do projeto original (DeskcommCRM). Vêm na atualização, sem precisar fazer nada.

  - Importação: as telas de importar contatos e de importar leads aceitam planilhas com mais de 500 linhas. O sistema divide o arquivo em partes de 500 linhas e envia uma de cada vez, com uma barra de progresso. O resumo soma todas as partes, e cada erro aparece com a linha da planilha original. Dá para parar depois da parte atual e continuar depois. Se uma parte falhar, a importação para e diz a partir de que linha; nos leads, confira o funil antes de importar o que faltou, porque aquela parte pode ter entrado pela metade. As linhas com erro podem ser baixadas em CSV. O arquivo pode ter até 50 MB. Portado do projeto original (DeskcommCRM, PR #5617 de rrfj10).
  - Inbox: quando o painel do contato tenta reler os dados e a leitura falha (sistema lento, por exemplo), ele não apaga mais o que já mostrava. Os dados ficam na tela, com um aviso de que são da leitura anterior e um botão "Tentar de novo". Portado do projeto original (DeskcommCRM, PR #5691 de webtecnica).
  - Inbox: na janela "Encaminhar mensagem", dá para achar o destino pelo telefone (a partir de 4 dígitos, com ou sem DDD) mesmo quando o contato tem nome salvo. Ajuda quando duas pessoas têm o mesmo nome. Portado do projeto original (DeskcommCRM, PR #5698 de samirhvbr).
  - Inbox: os números das abas passam a se atualizar quando chega mensagem ou a conversa muda, em até 10 segundos, em vez de esperar o relógio de 30 segundos. Com a tela parada, o sistema faz menos consultas ao banco. Portado do projeto original (DeskcommCRM, PR #5403 de webtecnica).

### Corrigido

- **O aviso ao responsável não diz mais que o paciente pediu uma pessoa quando não foi isso** Quando a IA passa uma conversa para a equipe, o responsável recebe uma tarefa e uma mensagem no WhatsApp. As duas diziam "Um paciente pediu para falar com uma pessoa" em toda passagem, inclusive quando o paciente não pediu nada: a IA não tinha confiança na resposta, percebeu o cliente insatisfeito, ou o teto de gasto com IA foi atingido.

  O título passa a ser "Uma conversa precisa de uma pessoa", verdadeiro em todos os casos. O motivo da passagem continua na Central de avisos. As tarefas já criadas ficam com o título antigo. Vem na atualização, sem precisar fazer nada.

- **O quadro de um funil grande responde mais rápido, e registrar venda não grava mais em dobro** Numa etapa aberta do funil com muitos negócios, o quadro desenhava todos os
  cards de uma vez, e marcar um card chegava a travar a tela. Agora a etapa aberta
  mostra 100 negócios por vez, com o botão "Ver mais", como ganho e perda já
  faziam de 50 em 50. Uma etapa com até 100 negócios continua inteira. O contador,
  o total, a busca e "selecionar a etapa" seguem contando a etapa inteira, e
  arrastar um card para logo abaixo do último mostrado continua deixando ele no
  lugar certo.

  Se a conexão caísse logo depois de uma venda ser registrada, a tela mostrava
  erro e a nova tentativa gravava a mesma venda outra vez, somando em dobro no
  valor do negócio e no painel de vendas. Agora a nova tentativa, mesmo fechando e
  reabrindo a janela com os mesmos dados, devolve a venda já gravada, e dois
  cliques no mesmo instante registram uma vez só. Depois de um erro, a lista de
  vendas é relida. Registrar de novo uma compra já confirmada continua criando uma
  venda nova.

  Portado do projeto original (DeskcommCRM, PRs #5628 de Jutaosorio e #5508 de
  tec7alex).

  Vem na atualização, sem precisar fazer nada.

- **O lembrete de consulta enviado aparece no Histórico da clínica** O Histórico de alterações passa a mostrar a linha "enviou lembrete de consulta". Ela era gravada sem a organização, e o Histórico só mostra o que é da organização: a linha existia no banco e não aparecia para clínica nenhuma.

  Em servidor com mais de uma clínica, a linha também somava os envios de todas. Agora cada clínica que teve lembrete enviado na rodada ganha a sua linha, com a contagem dela (enviados, pulados e os motivos), sem nada das outras.

  As linhas antigas continuam sem organização e não aparecem: não há como saber de quem eram. Vem na atualização, sem precisar fazer nada.

## [6.2.1] — 2026-12-07

### Corrigido

- **Agenda anda mês a mês e leva ao dia certo; avisos de Habilidades com o nome de gente** Acertos pequenos em telas que já existiam:

  - **Agenda, visão Mês**: as setas andavam 30 dias em vez de um mês. De 31 de
    janeiro a seta seguinte caía em março, e fevereiro não aparecia. Agora anda
    mês a mês.
  - **Agenda, "Ver na agenda" e fechar depois de marcar**: a grade ia para o dia
    do relógio do computador de quem marca. Quem usa o sistema de outro fuso era
    levado ao dia vizinho do compromisso. Agora vai para o dia em que ele
    acontece na clínica.
  - **Novo agendamento**: enquanto a lista de profissionais ainda não chegou, a
    tela não diz mais que a jornada do profissional "não diz em que unidade ele
    atende".
  - **Habilidades**: os avisos de instalar, desinstalar e enviar mostram o mesmo
    nome que a lista mostra ("Objeção de preço"), não o identificador
    ("objecao-preco").
  - **Histórico**: bloquear ou abrir um horário da agenda aparecia como "um dia";
    a frase agora diz "um dia ou um horário", e a remoção diz "um bloqueio ou
    uma abertura".

  Vem na atualização, sem precisar fazer nada.

- **Aviso reaberto pelo sistema não sai mais aberto e com data de resolução** O relatório de dados do titular (LGPD) mostra, em cada aviso da Central ligado à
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

- **Avisos técnicos da Central em linguagem de gente** Quatro avisos que a Central mostrava com o texto de quem programa passam a aparecer em frase: "Job descartado após esgotar tentativas" vira "O sistema desistiu de uma tarefa depois de várias tentativas", e o mesmo vale para a rotina agendada desligada, o pedido de que uma pessoa assuma a conversa e o custo de IA acima do esperado. O texto técnico não se perde: fica guardado em "Detalhes técnicos", na mesma linha, para quem administra. No aviso de que uma pessoa precisa assumir a conversa, o motivo deixa de aparecer como código ("requested_human") e passa a dizer o que houve ("O cliente pediu uma pessoa ou escreveu uma das palavras que chamam uma pessoa."). Vale também para os avisos antigos. Os avisos que já vinham em frase, e os que trazem nome de paciente ou o que a equipe escreveu, continuam como vieram.

## [6.2.0] — 2026-12-07

### Adicionado

- **Follow-up envia as imagens da Resposta rápida, e o áudio que a equipe grava vira texto** Duas melhorias trazidas do projeto original (DeskcommCRM). Vêm na atualização, sem precisar fazer nada.

  - Follow-up: o passo que usa uma Resposta rápida passa a enviar também as imagens dela, como no Inbox. Cada imagem sai numa mensagem, na ordem da Resposta rápida, com o texto como legenda da primeira e a pausa de segurança do número entre uma e outra. Antes só o texto saía e as imagens ficavam de fora, sem aviso. Se uma imagem não puder sair (termo de uso vencido ou arquivo apagado na Biblioteca), a sequência para e a Central avisa, como já acontece no passo de imagem. Resposta rápida só com texto continua igual. Portado do projeto original (DeskcommCRM, PR #5540 de webtecnica).
  - Inbox: o áudio que a equipe grava no CRM passa a ser transcrito, como o áudio do paciente. A transcrição aparece no balão, e a IA, quando volta a atender depois da equipe, sabe o que foi dito. A fala da equipe entra no histórico da IA como mensagem da clínica, não do paciente. A transcrição não é enviada ao paciente. Cada áudio da equipe conta uma transcrição a mais no custo de IA da clínica. Portado do projeto original (DeskcommCRM, PR #5585 de mbiero).

## [6.1.1] — 2026-12-07

### Corrigido

- **A IA não diz mais "reservado" para data que já passou e fala o dia com a data completa** Quando o paciente dizia só o dia e o mês de uma data do ano seguinte (por exemplo
  "09/01", dito em dezembro), a IA podia consultar a agenda com o ano errado,
  receber a lista vazia e responder que a data estava reservada. Agora a consulta
  avisa a IA que a data já passou, diz qual é o dia de hoje e sugere a próxima vez
  que aquele dia chega. O mesmo vale na consulta que já marca o horário.

  Cada horário que a IA recebe passa a trazer a data completa, com o ano, para ela
  não falar um dia solto. Quando o modelo de IA manda um campo vazio na consulta de
  horários, a consulta não é mais recusada.

  A agenda também deixou de oferecer um horário que batia num compromisso logo
  depois do fim da busca (do Google Agenda, da Clinicorp ou do próprio CRM), o que
  fazia a marcação ser recusada. E uma hora repetida na volta do horário de verão
  passa a contar desde a primeira vez que o relógio a marca (preventivo: o Brasil
  hoje não tem horário de verão).

  Portado do projeto original (DeskcommCRM, PRs #5663 de samirhvbr, #5673 e #5692
  de webtecnica, #5645 de deskcomm-bot).

  Vem na atualização, sem precisar fazer nada.

- **Clicar num horário logo que a Agenda abre não perde mais o profissional** A lista de pessoas da Agenda chega um instante depois da tela. Quem clicava num
  horário livre nesse instante via o "Novo agendamento" abrir sem o profissional
  do horário clicado, e portanto sem os horários livres; às vezes aparecia também
  o aviso de que nenhum profissional tinha procedimento cadastrado, que não era
  verdade.

  Agora o formulário espera a lista chegar antes de decidir que o profissional
  não está nela: o profissional do horário clicado fica, e o aviso só aparece
  quando de fato ninguém tem procedimento.

  Vem na atualização, sem precisar fazer nada.

- **Agenda aberta de outro fuso não perde mais os compromissos da ponta da semana** A Agenda desenha cada compromisso no dia em que ele acontece no fuso da
  organização, mas buscava o período de meia-noite a meia-noite do navegador de
  quem abria a tela. Quem abria de outro fuso perdia a ponta do período: com o
  navegador três horas à frente, o compromisso de domingo às 22h não aparecia na
  semana daquele domingo, e o mesmo valia para a visão de um dia e a do mês.

  Agora o período buscado é o mesmo que a tela desenha, no fuso da organização,
  seja qual for o fuso do navegador. Para quem usa a Agenda no mesmo fuso da
  organização nada muda.

  Vem na atualização, sem precisar fazer nada.

- **O aviso de "carregando" é igual em todas as telas de análise** Enquanto os números chegam, Desempenho, Atividades, Painel do funil e Por
  etiqueta mostravam a palavra "Carregando…" solta no canto da tela, e o Radar
  mostrava faixas cinza. Agora todas mostram as faixas cinza, que ocupam o lugar
  do conteúdo e não fazem a tela pular quando ele chega.

  Para quem usa leitor de tela nada se perde: as faixas avisam "Carregando…" do
  mesmo jeito, e o Radar, que não avisava, passa a avisar.

  Vem na atualização, sem precisar fazer nada.

- **Histórico de alterações e Habilidades com frases no lugar de códigos** Duas telas mostravam o nome interno das coisas:

  - No Histórico de alterações, o que acontece todo dia aparecia em código
    (`mcp.tool_called`, `agenda.appointment_arrived`). Agora vem em frase: "usou
    uma ferramenta do CRM", "marcou a chegada de um paciente", "passou o
    atendimento para uma pessoa", "bloqueou um dia da agenda", "registrou uma
    venda" e outras do dia a dia da agenda e das conversas. O código continua
    guardado em "Ver", para quem investiga com o suporte.
  - Em Habilidades, o título era o identificador (`objecao-preco`). Agora é o
    nome ("Objeção de preço"); o identificador aparece ao passar o mouse.

  O que é rodada automática do sistema ou configuração rara continua aparecendo
  em código no Histórico: uma frase inventada ali seria pior que o código.

  Vem na atualização, sem precisar fazer nada.

- **Nomes que apareciam cortados e abas que mudavam de lugar** Ajustes de tela da varredura visual:

  - As abas de dentro das telas (Equipe, Follow-ups, Conexões, o editor do agente e
    as demais) ficam sempre à esquerda, do tamanho das abas. Em algumas telas elas
    apareciam no meio de uma barra larga.
  - O nome da etapa no Painel do funil e em Métricas, e o nome do follow-up no
    cartão, quebram em até duas linhas em vez de serem cortados com reticências.
  - Na Equipe, o papel "Somente leitura" cabe inteiro no seletor.
  - No Início, a coluna "Faltas" não fica mais colada em "Comparecimento".
  - Na lista de contatos, o nome não é mais espremido quando o contato tem muitas
    etiquetas.

  Vem na atualização, sem precisar fazer nada.

## [6.1.0] — 2026-12-07

### Corrigido

- **Portes do projeto original de 06/12 — WhatsApp, base de conhecimento, passagem para humano e painel da plataforma** Um lote de correções pequenas trazidas do projeto original (DeskcommCRM). Vem na atualização, sem precisar fazer nada.

  - Conexão do WhatsApp presa em "Conectando…" volta a gerar aviso na Central e a ser religada sozinha. Antes, cada novo sinal da conexão zerava o relógio, e o prazo de 5 minutos nunca vencia. Portado do projeto original (DeskcommCRM, PR #5528 de webtecnica).
  - Conectar um número novo pelo QR não abre mais o aviso crítico falso de "escaneie o QR de novo" enquanto o código espera leitura ou expira. Número que já esteve conectado (com o número gravado ou com alguma mensagem que passou por ele) continua avisando, e o número conectado pelo assistente de primeiro acesso passa a ficar gravado na conexão. Portado do projeto original (DeskcommCRM, PR #5720 de samirhvbr).
  - Nota de voz gravada no Chrome do celular deixa de chegar com dezenas de segundos de silêncio antes da fala. Portado do projeto original (DeskcommCRM, PR #5681 de webtecnica).
  - Nos números da API oficial da Meta, mensagem com link (começando com http:// ou https://) passa a chegar com a prévia: miniatura, título e o vídeo do YouTube tocando dentro do WhatsApp. Texto sem link sai como antes. Portado do projeto original (DeskcommCRM, PR #5609 de felipedelvan).
  - Cartão de contato enviado pelo WhatsApp com nome que tem ";" ou "," chega inteiro na agenda do celular, sem cortar nem trocar a ordem. Portado do projeto original (DeskcommCRM, PR #5682 de webtecnica).
  - Base de conhecimento: documento salvo no Windows passa a ser dividido por parágrafo, e nenhum trecho passa do limite que o serviço de busca aceita. Antes, um trecho gigante fazia o lote inteiro não entrar. Portado do projeto original (DeskcommCRM, PR #5671 de lgdrews).
  - Base de conhecimento: se o banco falha ao ler o material, a atualização volta para a fila e é tentada de novo, em vez de ser descartada como se o material tivesse sido apagado. Portado do projeto original (DeskcommCRM, PR #5709 de samirhvbr).
  - Quando o paciente só menciona "atendimento humano" numa frase, a conversa não vai mais direto para a fila humana: a IA lê e decide. Pedido de verdade ("quero atendimento humano", "me passa para o atendimento humano") continua passando na hora. Portado do projeto original (DeskcommCRM, PR #5643 de deskcomm-bot).
  - Painel da plataforma: textos que apareciam em inglês passam a aparecer em português (Escopo, Papel, E-mail, Ação, Quem fez). Portado do projeto original (DeskcommCRM, PRs #5550 de abedinm, #5579 de sanketpatel32, #5597 e #5685 de Mittalnew, #5651 de starflowerH e #5655 de melgarafael).
  - Com a barra lateral recolhida, aparece o ícone da aba da clínica (o enviado em Marca ou o que vem da Conta) no lugar da inicial. Sem ícone, a inicial continua. Portado do projeto original (DeskcommCRM, PR #5740 de webtecnica).
  - Duas dependências internas (cross-spawn e terser) sobem para versões sem os avisos de segurança. Nenhum código muda. Portado do projeto original (DeskcommCRM, PR #5577 de melgarafael).
  - LGPD: a limpeza agendada de mídia passa a conferir se registrou cada remoção. Se o registro falha, a rodada aparece como falha em vez de "deu certo", e o item é tentado de novo. Portado do projeto original (DeskcommCRM, PR #5699 de samirhvbr).

## [6.0.1] — 2026-12-07

### Corrigido

- **Aviso resolvido um a um na Central passa a guardar a data** Na Central de avisos, o "Marcar resolvido" de um aviso só não guardava quando ele
  foi resolvido, e por isso o relatório de dados do titular (LGPD) saía sem a data
  nesses avisos. Agora a data é gravada ao resolver e apagada quando alguém usa o
  "Reabrir" da Central. Avisos resolvidos um a um antes desta versão continuam sem a data.

  Ainda não corrigido: o aviso "Uma conversa aguarda um responsável", quando é o
  próprio sistema que o reabre, pode aparecer no relatório como aberto e com data
  de resolução ao mesmo tempo. A correção vem em outra atualização.

  O "Marcar todos resolvidos" também deixou de poder esquecer um aviso quando dois
  assuntos recebiam o aviso mais novo no mesmo milésimo de segundo.

  Vem na atualização, sem precisar fazer nada.

## [6.0.0] — 2026-12-06

### ⚠️ Requer atenção

- **Cada assunto tem um responsável, que recebe a tarefa e um WhatsApp** O passo "Avisar a equipe" dos follow-ups deixou de existir, e **nada o substitui**:
  ele não cria mais aviso na Central. Nos fluxos que o usam, o passo
  aparece como "Avisar a equipe (desativado)" e só avança para o próximo. Os
  avisos desse tipo que estavam abertos na Central são resolvidos sozinhos na
  atualização. A atualização não pede nada no servidor.

  A novidade é outra coisa e é opcional: para a pessoa de cada assunto receber a
  tarefa e o WhatsApp, cadastre em Equipe o "WhatsApp para avisos" de quem
  atende (o botão "Enviar teste" confirma o número) e escolha os responsáveis em
  Configurações › Distribuição de atendimento, dentro da sanfona "Quando uma
  pessoa responde o cliente".

### Adicionado

- **Cada assunto tem um responsável, que recebe a tarefa e um WhatsApp** Em Configurações › Distribuição de atendimento, "Quem resolve cada assunto"
  escolhe a pessoa de cada assunto (Horário, Pagamento, Clínico…) e o responsável
  padrão, que recebe os pedidos de atendente e o que não tiver dono. Em Equipe, o
  campo "WhatsApp para avisos" guarda o celular de cada pessoa. Quando a IA abre
  um atendimento, a pessoa do assunto recebe uma tarefa e uma mensagem pelo
  WhatsApp da clínica, dentro da janela de envio do número. O pedido de atendente
  e o lembrete de caso parado também chegam pelo WhatsApp, e o que foi entregue
  sai da Central. O passo "Avisar a equipe" dos follow-ups foi desativado: os
  fluxos que o usam continuam funcionando, e ele só avança para o próximo passo.
  Sem ninguém configurado, o resto não muda.

## [5.60.0] — 2026-12-06

### Alterado

- **Central de avisos mostra um assunto por linha** A Central era uma lista corrida: com muitos avisos abertos, o mesmo assunto se repetia dezenas de vezes, cada um com o seu botão. Agora cada assunto ocupa uma linha, com a gravidade, quantos avisos tem e desde quando; um clique abre os avisos dele, 10 de cada vez, com "Ver mais". Dentro do assunto cada aviso mostra a própria gravidade, e há um botão novo que resolve todos os avisos daquele assunto de uma vez, depois de confirmar. Os botões de lote (o do assunto e o "Marcar todos resolvidos") fecham o que a tela mostrava: um aviso que chega enquanto você decide continua aberto, e os resolvidos em lote passam a guardar a data em que foram resolvidos. Quem tem até 20 avisos abertos continua vendo tudo aberto, como antes. Quando o número da aba (os abertos da organização) é maior que o do sino e do Início (os que chegam a você), uma frase em cima da lista mostra a conta. O sino passou a mostrar o número de verdade até 999, em vez de parar em "99+". Nada foi tirado: "Marcar todos resolvidos" e a aba Resolvidos continuam lá. Vem na atualização, sem precisar fazer nada.

## [5.59.9] — 2026-12-06

### Corrigido

- **O "Ver mais" do Radar não tira mais o foco de quem já está em outro lugar** Quando o "Ver mais" some, porque a lista chegou ao fim, o foco do teclado vai
  para a primeira linha que entrou. Agora isso só acontece se o foco ficou sem
  dono.

  No Radar, se o pedido da lista inteira falhava e a lista voltava sozinha depois,
  o foco pulava para ela, mesmo com a pessoa já em outro ponto da tela. Nas outras
  listas (Etiquetas, Execuções de IA e quadro) nada muda no uso.

  Vem na atualização, sem precisar fazer nada.

## [5.59.8] — 2026-12-06

### Corrigido

- **Acertos nas telas em sanfona e nas listas com "Ver mais"** Pequenos acertos nas telas que passaram a abrir dobradas e a mostrar a lista
  aos poucos.

  - **Painel do contato, nas Conversas:** o aviso "não salvo" não aparece mais
    quando se digita num campo que estava em branco e se apaga em seguida. O botão
    Salvar dos campos fica mais alto no celular e no tablet (44 px, eram 28), e o
    aviso passa a ser anunciado por leitor de tela.
  - **Etapas do funil:** o tipo de cada campo aparece em português ("Várias
    opções", "Sim ou não") no lugar do nome técnico ("multiselect", "boolean").
  - **"Ver mais" igual em todas as listas:** no quadro, as colunas de ganho e
    perda diziam "Mostrar mais 50" e os fechados antigos, "Ver mais (12)". Agora
    todas dizem "Ver mais" e o número.
  - **Teclado e leitor de tela:** quando o "Ver mais" some, porque a lista chegou
    ao fim, o foco vai para a primeira linha que entrou (Etiquetas, Execuções de
    IA, quadro e Radar). Antes o foco se perdia e o Tab recomeçava do topo.

  Vem na atualização, sem precisar fazer nada.

## [5.59.7] — 2026-12-05

### Corrigido

- **Etiquetas e Etapas do funil cabem em celular e tablet** Em Configurações, duas telas não cabiam em tela estreita.

  Em **Etiquetas**, no celular e no tablet só o nome aparecia: as contagens e os
  botões (Cor, Renomear, Juntar, Excluir) ficavam fora da tela, sem rolagem de
  lado. Agora, quando falta largura, cada etiqueta vira um bloco com o nome, as
  contagens com o rótulo ao lado e os quatro botões. Um nome comprido quebra de
  linha em vez de empurrar a tabela, e em tela larga os quatro botões ficam numa
  linha só.

  Em **Etapas do funil**, no tablet o campo do nome da etapa sumia e o botão
  "Arquivar" passava da borda. Agora, quando falta largura, a linha empilha os
  controles, como já fazia no celular; empilhada, Ordem e Cor ficam lado a lado.

  Em tela larga nada sai do lugar. Vem na atualização, sem precisar fazer nada.

## [5.59.6] — 2026-12-05

### Alterado

- **Painel do contato das Conversas ficou mais curto** O painel do contato, ao lado da conversa, era uma coluna muito comprida: todos os campos do funil ficavam abertos, um embaixo do outro, e a Atividade mostrava todos os cartões. Agora os campos ficam numa linha fechada, que diz quantos estão preenchidos ("Campos · 9 de 26 preenchidos") e abre o formulário de sempre com um clique; se alguém mexer num campo e não salvar, a linha avisa "não salvo". Funil com até 4 campos continua abrindo com eles à vista. A Atividade mostra as 3 últimas e um botão "Ver mais" traz o resto. Nada foi tirado. Vem na atualização, sem precisar fazer nada.

### Corrigido

- **Campos do funil não ficam mais um em cima do outro no painel do contato** No painel do contato das Conversas, quando o funil tinha um campo de texto longo
  ou de "sim/não", os outros campos se espremiam em duas colunas tortas, com um
  rótulo em cima do outro, em janelas a partir de 768 px de largura. Agora cada
  campo ocupa a sua linha, um embaixo do outro. Funil sem esses dois tipos de
  campo não tinha o defeito e não muda.

## [5.59.5] — 2026-12-05

### Alterado

- **Execuções de IA e Etiquetas mostram 25 itens por vez** As duas listas abriam inteiras: até 100 execuções e todas as etiquetas da organização, uma embaixo da outra. Agora cada tela mostra 25 e um botão "Ver mais" traz as 25 seguintes. Em Etiquetas entrou uma busca em cima da lista, que procura em todas (não só nas que estão à vista) e ignora acento e maiúscula. Nada foi tirado: o resumo das execuções continua contando todas, e "Juntar" continua oferecendo todas as etiquetas como destino. Vem na atualização, sem precisar fazer nada.

## [5.59.4] — 2026-12-05

### Alterado

- **A Biblioteca de mídias e as Etapas do funil abrem dobradas** As duas telas mais compridas mostravam tudo aberto ao mesmo tempo: cada mídia com os arquivos, o termo de uso e os botões; cada funil com as etapas, o mapeamento e todos os campos. Agora cada mídia é uma linha fechada (miniatura, título e situação) e cada funil é uma linha (nome, quantas etapas e quantos campos); clicar abre só o que se vai mexer. Dentro do funil ficam três blocos (etapas, para onde o card vai, vocabulário e campos), e cada campo também é uma linha que abre. Nada saiu da tela nem mudou de ordem. A mídia recém-criada e o campo novo já vêm abertos, e quando há um funil só ele vem aberto. Vem na atualização, sem precisar fazer nada.

## [5.59.3] — 2026-12-05

### Alterado

- **Os números de destaque usam a mesma letra em todas as telas** O número grande dos cartões aparecia com a letra dos títulos no Início e com a letra do texto, em outros tamanhos, em Vendas, Painel do funil, Uso de IA, Bônus e nas demais telas com cartão de número. Agora todas usam a letra do Início, em tamanho 28. Onde o cartão é estreito (o Painel do funil no celular e em telas de 1024 a 1279 px de largura, e os valores em reais do Bônus em telas de 768 a 1023 px) o número aparece em 20, para o valor não partir no meio. Vem na atualização, sem precisar fazer nada.

## [5.59.2] — 2026-12-05

### Alterado

- **Nenhum texto das telas fica menor que 12** Os textos que apareciam em letra de 10 e 11 no quadro do funil, na Agenda, na linha do tempo do negócio, nas Conversas e nas telas de configuração passam a aparecer em 12, o menor tamanho do sistema daqui em diante; os eixos dos gráficos também. No painel do contato, ao lado da conversa, o que se preenche (etapa do funil e próximo passo) e o telefone passam de 12 para 14, e os rótulos continuam em 12. As iniciais dentro das bolinhas de foto e o nome da clínica sob a marca, no menu, continuam do tamanho que tinham. Nomes compridos em espaço apertado, como um compromisso na visão de mês da Agenda, podem ganhar reticências um pouco antes. Vem na atualização, sem precisar fazer nada.

## [5.59.1] — 2026-12-04

### Alterado

- **As cores de etapa, funil e etiqueta ficam mais fechadas** As oito cores que o sistema oferece para etapas, funis e etiquetas continuam as mesmas oito, com os mesmos nomes e na mesma ordem, mas em tons mais fechados, que combinam com o resto da tela. As etapas, os funis e as etiquetas que já tinham cor passam a aparecer no tom novo sozinhos: ninguém precisa escolher a cor de novo. Os gráficos de Uso de IA, da Evolução da IA e do Uso no painel de administração passam a usar as cores do tema (as da marca da instalação), e não mais o verde-vivo e o roxo; a caixinha que aparece ao passar o mouse neles acompanha o tema, em vez de sair sempre branca. Os tons foram escolhidos por medição, para continuarem distinguíveis entre si também por quem tem daltonismo. Vem na atualização, sem precisar fazer nada.

### Corrigido

- **Na barra de filtros, o teclado segue a ordem que se vê** Em Histórico de alterações, quem anda pela tela com a tecla Tab passa por "Limpar filtros" antes de "Exportar CSV", na mesma ordem em que os dois aparecem. Na Fila de follow-ups, o filtro "Situação" passa a ser anunciado pelos leitores de tela como "Filtrar por situação" (era "Filtrar por status"). O desenho das telas e os números não mudam. Vem na atualização, sem precisar fazer nada.

## [5.59.0] — 2026-12-04

### Adicionado

- **A Agenda mostra o paciente, a cor e a agenda de cada horário da Clinicorp** Quem copia a agenda da Clinicorp (pela API ou pelo webhook) passa a ver na grade da Agenda, em cada horário de lá, o nome do paciente, a cor da categoria como na Clinicorp e o nome da agenda, em vez de um bloco cinza "Ocupado (Clinicorp)". O nome de cada agenda se dá em Configurações › Agenda › Quem é quem. Vale para o que chegar depois da atualização; o que já estava copiado ganha os detalhes no próximo aviso daquele horário. A IA continua vendo só que o horário está ocupado, e quem tem o papel de Prestador vê o paciente só da própria agenda. Os campos de telefone, e-mail e observação do paciente na Clinicorp não são copiados. O horário que o próprio CRM marcou na Clinicorp não guarda nome nenhum na cópia, nem depois de desmarcado ou remarcado: ele já aparece como agendamento daqui. Horário desmarcado também não guarda nome, venha de onde vier. A cópia de um horário, com o nome, é apagada pela faxina diária 30 dias depois que ele termina, também em quem recebe só pelo webhook.

## [5.58.2] — 2026-12-04

### Alterado

- **Mais nove telas passam a usar a mesma barra de filtros** Histórico de alterações, LGPD, a Fila de follow-ups, Uso de IA, Leads recebidos, Atividades, Por etiqueta, Evolução da IA e Agentes ganham a mesma barra de filtros das outras telas: uma caixa logo abaixo do título, cada filtro um botão com o nome e o valor, e "Limpar filtros" só quando há filtro ligado. A busca fica dentro da caixa. Onde havia os campos "De" e "Até" soltos, o período virou um botão com atalhos, e "Outro período" abre as duas datas. Em Histórico de alterações e em Leads recebidos a data passa a ser só o dia, sem a hora, e vale o dia inteiro; em Leads recebidos a busca passa a aplicar sozinha, sem o botão da lupa. Em Agentes, "Novo agente" sobe para a linha do título. Nenhum número mudou. Vem na atualização, sem precisar fazer nada.

- **Acabamento da tela Conversas depois da aba Fila sair (teste mais firme e documentação atualizada)** Nada muda para quem usa o CRM: é só um teste que ficava frágil com a máquina sobrecarregada e três textos de documentação que ainda falavam da aba Fila e do contador de não lidas zerado na transferência.

## [5.58.1] — 2026-12-04

### Alterado

- **Conversas abre em "Todas", sem a aba "Fila", e a conversa entregue a alguém continua não lida** Na tela Conversas, a faixa de abas passa a ser "Todas", "Minhas" e "Mais", nesta ordem; a aba "Fila" saiu. Ao abrir a tela, a aba é "Todas", e é ali que aparece a conversa sem responsável (vale também para o atendente que só vê as próprias conversas e as sem responsável: ele passa a ver a aba "Todas", com o que já podia ver). Links antigos para a Fila (favoritos, abas abertas antes da atualização) abrem em "Todas". A numeração de posição na fila e o "Aguardando há…", que só existiam na aba Fila, deixam de aparecer na lista; o rodízio continua distribuindo as conversas como antes. E entregar a conversa a alguém não a marca mais como lida: quando o rodízio, a IA, uma transferência ou o "Assumir" passam a conversa para uma pessoa, ou quando ela volta para a fila, o número de não lidas fica como estava. Só abrir a conversa ou responder como pessoa zera. Vem na atualização, sem precisar fazer nada.

## [5.58.0] — 2026-12-04

### Adicionado

- **A campanha pelo número oficial sai como modelo aprovado da Meta** No número oficial, texto livre só chega a quem escreveu nas últimas 24 horas; para o resto, a Meta recusa. Por isso a campanha pelo número oficial não chegava a ninguém. Agora, em Nova campanha, quando o número escolhido tem modelos sincronizados, a mensagem sai como um modelo aprovado: você escolhe o modelo e diz o que vai em cada campo (o primeiro nome ou o nome completo do contato, a saudação ou um texto fixo), e o balão mostra como a mensagem chega, com um nome de exemplo. Quem não tem nome no cadastro recebe a palavra de reserva, que já vem como "cliente" e pode ser trocada; com a reserva em branco, essa pessoa fica de fora, com o motivo na lista. Modelo com imagem, vídeo ou documento ainda não pode ser usado na campanha, e a tela diz isso. A campanha com modelo sai só pelo número principal. A lista de exclusão, o pedido para parar, o horário, o ritmo e o modo de teste do número valem como antes. A campanha pelo WhatsApp por QR não muda. Vem na atualização, sem precisar fazer nada.

## [5.57.7] — 2026-12-04

### Alterado

- **Os filtros têm o mesmo desenho em todas as telas** Vendas, Painel do funil, Meta Ads, Desempenho, Campanhas e Tarefas tinham cada uma o seu jeito de filtrar. Agora é um só, o que Contatos e o quadro do funil já usavam: uma caixa logo abaixo do título, cada filtro é um botão com o nome e o valor (por exemplo "Situação: Em aberto"), e a tela se atualiza assim que o filtro muda. "Limpar filtros" só aparece quando há filtro ligado. O período virou um botão: os atalhos ficam dentro dele, e "Outro período" abre as duas datas ao lado. No Painel do funil o botão "Aplicar" saiu e o período ganhou atalhos (últimos 7, 14, 30 e 90 dias). Em Vendas os atalhos de período, que ficavam lado a lado, passam para dentro do botão "Período". Em Tarefas os filtros descem da linha do título para a caixa, e "Nova tarefa" fica sozinho na linha do título. O Meta Ads é a única tela que mantém o botão "Atualizar", porque lá cada leitura gasta a cota da plataforma de anúncios. Nenhum número mudou. Vem na atualização, sem precisar fazer nada.

## [5.57.6] — 2026-12-04

### Alterado

- **A conversa que a IA atendeu continua em "Não lidas" até alguém da equipe abrir** Até aqui, toda resposta enviada tirava a conversa de "Não lidas" — inclusive a resposta da IA. A conversa que a IA atendeu sozinha sumia do filtro e ninguém da equipe chegava a olhar. Agora só uma pessoa tira a conversa de "Não lidas": respondendo pelo CRM, abrindo a conversa, marcando como lida ou respondendo pelo WhatsApp do celular. A resposta da IA, do follow-up, das automações, das campanhas e das integrações deixa o contador como estava. Nenhuma delas acrescenta não lida por conta própria: quem soma é a mensagem do cliente, então follow-up e campanha não enchem a aba sozinhos. A Fila (tempo de espera) segue como antes. Vem na atualização, sem precisar fazer nada.

### Corrigido

- **A Agenda avisa quando o período tem compromissos demais para mostrar** Num período com mais de 5.000 compromissos, a grade mostrava os primeiros e
  deixava os últimos dias vazios, como se estivessem livres. Agora aparece um
  aviso acima da grade pedindo a visão Semana ou Dia. E, numa instalação com o
  limite de linhas do banco abaixo do padrão, a grade não pula mais compromissos.

## [5.57.5] — 2026-12-03

### Alterado

- **Todas as telas abrem com o mesmo cabeçalho e nenhuma fica mais numa coluna no centro** O topo das telas tinha três versões e a largura tinha três. Agora toda tela de lista, relatório e configuração abre igual: o título, o traço dourado, uma frase dizendo para que a tela serve e o botão principal à direita, na linha do título. Na prática, umas 40 telas ganham o traço; Vendas passa a ter o título do tamanho das outras; em Funis, Roteadores e Follow-ups o botão de criar sobe para a linha do título (em Follow-ups ele deixa de se repetir dentro da lista vazia); a frase de abertura quebra na mesma largura em todas. Produtos, Execuções e Provedores deixam de ficar numa coluna no centro e passam a começar da esquerda, como as outras listas. Os formulários de Perfil, Organização e Plano ficam com a mesma largura dos outros. Conversas, Agenda e o quadro do funil continuam como estavam, porque usam a tela toda. Nenhuma tela mudou por dentro nem de endereço. Vem na atualização, sem precisar fazer nada.

## [5.57.4] — 2026-12-03

### Alterado

- **Telas parecidas passam a dividir uma entrada do menu e aparecem como abas no topo** Os grupos Assistente e Análise do menu lateral tinham 8 e 9 telas e precisavam de rolagem quando abertos. Agora as telas parecidas dividem uma entrada só, e dentro de cada uma há uma faixa de abas no topo para ir de uma à outra. Pendências deixa de ser um grupo e vira a sexta entrada sempre à vista, com as abas Central de avisos, Casos, Radar, Tarefas e Propostas. Em Assistente ficam Agentes, Roteadores, Follow-ups e Conhecimento (abas Materiais, Perguntas frequentes, Mídias, Memória e Habilidades). Em Análise ficam Desempenho (abas Desempenho, Painel do funil, Meta Ads e Por etiqueta), Assistente em números (Evolução da IA, Execuções e Uso e orçamento) e Histórico (Atividades e Histórico de alterações). Cada pessoa só vê as abas que o papel dela permite, e a entrada do menu abre a primeira delas. Nenhuma tela mudou por dentro nem de endereço, e a busca de telas continua achando cada uma pelo nome. Vem na atualização, sem precisar fazer nada.

## [5.57.3] — 2026-12-03

### Corrigido

- **No número oficial, follow-up e IA deixam de ser barrados por texto repetido** A trava que veta a terceira mensagem igual em pouco tempo existe para o número não oficial não ser banido, e passou a valer só nele. No número oficial (WhatsApp Cloud API, e também o número oficial por intermediário e o Instagram, que não têm esse risco), mensagem idêntica é o normal — um modelo aprovado é igual para todos —, e a trava só atrapalhava: o passo fixo de um fluxo, como a mesma foto com a mesma legenda para cada lead novo, era adiado três vezes e cancelado com "O envio foi recusado pelas regras do atendimento". Agora ele sai na primeira tentativa, e o mesmo vale para as respostas da IA e para o botão Testar. No número não oficial nada muda: a terceira cópia igual continua vetada. Inscrições já canceladas por esse motivo não voltam sozinhas com esta versão.

## [5.57.2] — 2026-12-03

### Corrigido

- **Frase da IA que aponta para uma foto (👆) só sai depois da foto** O agente às vezes escrevia "olha esses resultados aqui 👆🏼" sem enviar a imagem da biblioteca. Agora, se a frase tem o dedo e nenhuma mídia saiu naquela resposta, o envio é recusado uma vez para o agente mandar a foto antes (ou reescrever sem citar imagem); se ele insistir, a frase sai sem o dedo. O cliente nunca fica sem resposta.

## [5.57.1] — 2026-12-03

### Alterado

- **O menu lateral deixa as telas do dia sempre à vista e leva as configurações para um lugar só** O menu tinha 46 telas em seis grupos, e para chegar em Conversas, Agenda, Funis ou Contatos era preciso abrir um grupo. Agora Início, Conversas, Agenda, Funis e Contatos ficam sempre à vista no alto do menu, na mesma posição com a barra recolhida (só o ícone) ou aberta, então o que está embaixo do mouse não muda quando ela abre. O que espera decisão de alguém (Central de avisos, Casos, Radar, Tarefas e Propostas) fica junto no grupo Pendências; Respostas rápidas, Campanhas, Vendas e Bônus ficam em Atendimento e vendas; Assistente e Análise continuam como estavam. Os grupos Clínica e Integrações saem do menu: as telas deles (Equipe, Etiquetas, Conexões, Etapas do funil, Produtos e as demais) abrem pela página de Configurações, no rodapé do menu, que passa a listar todas e fica acesa quando se está em qualquer uma. A busca de telas continua achando tudo. Nenhuma tela mudou de endereço. Vem na atualização, sem precisar fazer nada.

## [5.57.0] — 2026-12-03

### Adicionado

- **Passo de texto ou mídia do follow-up sai como modelo aprovado depois das 24h no número oficial** No editor de follow-up, o passo de texto e o de mídia ganharam o campo "Fora das 24h, enviar este modelo aprovado". Dentro das 24h desde a última mensagem do contato nada muda: sai o texto ou a foto do passo, sem IA. Depois delas, num número oficial (que só aceita modelo aprovado fora da janela), sai o modelo escolhido, com os campos preenchidos no passo — que aceitam `{{primeiro_nome}}` e as outras variáveis do contato. No passo de mídia, a foto do passo vai no cabeçalho do modelo; no de texto, o cabeçalho de mídia usa o link salvo no modelo. A publicação recusa modelo que não existe, que não está aprovado ou que ficou com campo sem valor. Se, na hora do envio, o modelo não puder sair (foi pausado, sumiu do número, o contato não tem o dado da variável), a sequência daquele contato para e abre um aviso na Central — nunca sai texto livre no lugar. Sem modelo no passo, tudo segue como antes, e números não oficiais não mudam.

## [5.56.1] — 2026-12-03

### Corrigido

- **A tela Uso & Custo do administrador soma tudo, não só as primeiras 1.000 linhas** A tela Uso & Custo (/admin/usage) somava mensagens, conversas e custo de IA de no máximo 1.000 linhas por consulta. Por isso os totais e os gráficos por dia ficavam menores que o real, e um erro de leitura aparecia como zero. Agora a soma é feita no banco (migration 0451), e uma falha aparece como erro.

## [5.56.0] — 2026-12-02

### Adicionado

- **O CRM avisa quando o WhatsApp recebe com atraso, e a IA não responde mensagem velha** Quando o número fica conectado mas recebe as mensagens em lotes, com mais de 15 minutos de atraso em duas levas seguidas, o vigia de conexão abre um aviso urgente na Central e no celular pedindo para reconectar com QR. O reinício automático não resolve esse defeito e não é tentado. O aviso fecha sozinho quando as mensagens voltam a chegar na hora. Mensagem que chega ao CRM mais de 2 horas depois de o cliente enviar não recebe resposta da IA: a conversa aparece na Central para a equipe responder.

## [5.55.1] — 2026-12-02

### Alterado

- **"Seguir mesmo com a equipe atendendo" vale para todo fluxo de follow-up** Um fluxo com "Seguir mesmo com a equipe atendendo" não é mais encerrado quando alguém da equipe responde o cliente, qualquer que seja o gatilho (silêncio, etapa, manual, webhook, caso, fim de conversa). Antes só o acompanhamento de consulta seguia; nos outros, a pausa da IA que a resposta da equipe grava encerrava a sequência, e um antirresfriamento numa conversa atendida à mão nunca saía. Agora, com a IA pausada na conversa, os passos fixos (texto, modelo de mensagem, mídia da biblioteca) saem e o passo escrito pela IA é pulado, com o motivo no histórico da sequência. "Pausar quando a equipe assume" e "Cancelar quando a equipe assume" continuam como estavam, e opt-out, contato oculto, "Pausar a IA" do Início, etapa que interrompe follow-up, "Cancelar se o lead responder" e o horário de envio seguem valendo. Quem quer o comportamento antigo troca o fluxo para "Pausar quando a equipe assume". No gatilho de silêncio, a sequência que a equipe já encerrou antes desta versão não recomeça sozinha: a próxima abre quando o contato voltar a escrever e calar de novo.

### Corrigido

- **No número oficial, a mensagem que o WhatsApp entrega em duas partes chega inteira, e os tiques mostram entregue e lida** Num número oficial que também está no WhatsApp Business do celular, o WhatsApp às vezes entrega a mensagem do cliente primeiro sem o conteúdo e, segundos depois, de novo com o texto. O CRM guardava só a primeira, como `[unsupported]`, e descartava a segunda: a equipe via a conversa sem saber o que a pessoa escreveu, a IA respondia às cegas e a origem do anúncio se perdia. Agora a primeira entrega espera alguns segundos pela segunda e é preenchida no mesmo lugar, com o texto, a mídia e o anúncio; a IA, as automações, o funil e as notificações reagem ao conteúdo real uma vez só. Se o conteúdo não chegar em 2 minutos, a conversa mostra "O WhatsApp oficial não entregou o conteúdo desta mensagem ao CRM. Leia no WhatsApp Business do celular ou peça para a pessoa reenviar", a recepção recebe um aviso na Central e a IA pede para a pessoa reenviar em vez de adivinhar. Os outros tipos que o CRM ainda não mostra (mensagem editada, resposta a botão, item do histórico que não veio) aparecem com um nome em português na conversa e na lista, no lugar do código entre colchetes. E as mensagens enviadas pelo número oficial passam a mostrar os dois tiques de entregue e de lida, que antes ficavam sempre em um. A atualização aplica a migration 0450 pelo `update.sh` e não pede ação de quem opera a VPS.

## [5.55.0] — 2026-12-02

### Adicionado

- **"Chegou" na Agenda: a recepção marca a chegada do paciente e o Prontuário mostra quem está esperando** No compromisso de hoje, Agendado e com paciente, a recepção clica "Chegou" (e "Desfazer", se errou). A grade mostra uma porta no canto do bloco e, depois que o profissional chama o paciente pelo Prontuário, um estetoscópio ("Em atendimento"). Mudar o horário no mesmo dia mantém as marcas (o paciente já está na clínica); remarcar para outro dia as apaga; Realizado e Faltou continuam como antes. A integração do Prontuário passa a ler a chegada em `crm_list_appointments` e marca "Em atendimento" pela ferramenta nova `crm_start_appointment_attendance`, com a mesma chave de "Realizado" (escopo `agenda:outcome`). A atualização aplica a migration 0447 pelo `update.sh` e não pede ação de quem opera a VPS.

### Corrigido

- **A aba do navegador mostra o nome da tela, e o filtro de funil do Painel deixa de abrir em branco** Quatro acertos pequenos que não mudam o jeito de usar. Em 35 telas (entre elas Agenda, Central de avisos, Agentes, Follow-ups, Etapas do funil e LGPD) a aba do navegador mostrava a frase genérica do sistema; agora mostra o nome da tela, o mesmo do menu, e quem trabalha com várias abas abertas volta a distingui-las. No Painel do funil, a caixa "Funil" abria sem texto mesmo com um funil em vigor; agora mostra o funil escolhido — e o mesmo conserto vale para qualquer seletor dentro de formulário cujo valor chega junto com as opções. Em Etapas do funil, os campos Lead, Deal, Won, Lost e Motivos de perda passam a responder pelo próprio rótulo (clicar no rótulo leva ao campo, e o leitor de tela diz o nome). E a lista vazia de LGPD troca o triângulo de alerta por um escudo: não ter pedido pendente não é problema. Vem na atualização, sem precisar fazer nada.

- **Agenda mostra o período inteiro, mesmo em mês com mais de 200 compromissos** A grade da Agenda (semana e mês) recebia no máximo 200 compromissos por vez, do mais antigo para o mais novo. Num mês mais cheio que isso, os últimos dias apareciam vazios ou com menos gente do que tinham, sem aviso nenhum. Agora a grade recebe todos os compromissos do período que está desenhando. As outras consultas à agenda, como a lista de um contato ou a que o assistente faz antes de marcar, continuam com o limite que já tinham. Vem na atualização, sem precisar fazer nada.

- **Importar planilha grande de contatos ou de produtos não cria duplicado nem troca a moeda do que já existia** Antes de gravar, a importação confere o que já existe: os telefones e e-mails, no caso dos contatos; os códigos, no caso dos produtos. Essa conferência ia num pedido só e, numa planilha com algumas centenas de linhas, falhava sem avisar. A importação seguia como se nada existisse. Nos contatos, quem já estava cadastrado com a outra grafia do nono dígito entrava de novo, duplicado. Nos produtos, o resumo dizia "criados" para o que era atualização e a moeda dos produtos já cadastrados era reescrita. Agora a conferência vai em lotes, e se ela não puder ser feita a importação para com um aviso e não grava nada, em vez de gravar errado. Vem na atualização, sem precisar fazer nada.

- **Propostas e a busca da Fila de follow-ups deixam de falhar ou perder itens em organização grande** Duas telas de IA tinham limites que não apareciam em lugar nenhum. Em Propostas, com mais de mil negócios abertos, a lista "Aguardando decisão" perdia em silêncio a proposta dos negócios que ficavam além do milésimo; e com algumas centenas de propostas pendentes a tela ficava 7 segundos carregando e caía em "Não foi possível carregar as propostas". Na Fila de follow-ups, buscar um termo comum (um nome como "ana", um pedaço de telefone) que casasse com mais de 400 contatos fazia a busca esperar 7 segundos e terminar em erro. Agora as leituras de Propostas são paginadas e em lotes, e a busca da Fila filtra direto pelo contato de cada linha, sem limite de quantos contatos o termo pode casar. Vem na atualização, sem precisar fazer nada.

- **Prévia e preparo de campanha deixam de falhar ou de perder gente em organização grande** Ao escolher um funil com muitos negócios como público de uma campanha, a prévia ficava 7 segundos parada e terminava em erro. Havia outros três limites escondidos no mesmo cálculo: só os primeiros mil negócios do recorte eram considerados; o público sem filtro de funil parava em mil contatos, mesmo com o limite da campanha em cinco mil; e a lista de quem "já está em outra campanha" parava em mil destinatários, de modo que alguém já comprometido com outra campanha podia entrar de novo. Agora todas essas leituras vão em páginas e em lotes, e o limite da campanha é aplicado depois de juntar tudo, do cadastro mais antigo para o mais novo, como antes. Vem na atualização, sem precisar fazer nada.

- **Quadro do funil deixa de esconder cartões quando o funil passa de mil negócios** O quadro do funil lia os negócios num pedido só, e o banco entrega no máximo mil linhas por pedido, sem avisar. Num funil com mais de mil negócios no quadro (os abertos mais os fechados dos últimos 30 dias), os cartões além do milésimo simplesmente não apareciam, começando pelos últimos de cada coluna. Agora o quadro lê em páginas e mostra todos. Nada muda para funis menores. Vem na atualização, sem precisar fazer nada.

## [5.54.0] — 2026-12-02

### Corrigido

- **A tela da campanha diz qual campanha prende o contato e avisa quando nenhum número dela está conectado** Na lista de destinatários, o contato que fica de fora por já estar em outra campanha agora traz o nome e o estado dessa campanha, por exemplo `Já está na campanha “Promo de novembro” (pausada) — conclua ou cancele essa campanha para liberar o contato`; quando o nome não pode ser lido, a frase genérica avisa que campanha pausada também conta. No card de Progresso, a campanha enviando que ainda não mandou nada diz o que segura a fila: se nenhum número dela está conectado, a tela nomeia os números e manda reconectar em Conexões; se os números estão no ar e o horário está aberto, aponta o ritmo do número em Conexões › Proteção de envio. Fora do horário continua só o aviso «Aguardando o horário de envio». Portado do projeto original (DeskcommCRM PR #5445, de @webtecnica).

- **As dependências transitivas hono e @hono/node-server sobem para versões sem avisos de segurança** O `hono` e o `@hono/node-server` não são dependências diretas do CRM: entram por transitiva, pelo SDK do MCP, e nenhum arquivo do repositório os importa. As versões que o lock resolvia (hono 4.13.13 e @hono/node-server 2.1.5) tinham avisos de segurança corrigidos em 4.13.16 e 2.1.6. O piso do `overrides` do `package.json` sobe para `^4.13.16` no hono e ganha `^2.1.6` no node-server, e o lock passa a resolver hono 4.13.23 e @hono/node-server 2.1.11. Nada muda para quem opera: sem código, sem migração, sem passo extra na atualização. Portado do projeto original (DeskcommCRM PR #5480, de @webtecnica).

- **O WAHA passa a buscar sozinho a versão atual do WhatsApp Web ao ligar** O WAHA traz embutida uma versão do WhatsApp Web, e o WhatsApp para de aceitar as antigas sem aviso: foi o que derrubou as conexões por QR Code na noite de 30/11/2026. Agora o compose repassa ao WAHA a variável `WAHA_NOWEB_WA_VERSION`, que vale `auto-web` quando não está no `.env`: ao ligar, o WAHA busca a versão atual do WhatsApp Web e, se a busca falhar, segue com a embutida. Na próxima vez que o WhatsApp subir o mínimo, basta reiniciar o contêiner do WAHA, sem esperar uma versão nova do CRM. Quem precisar fixar uma versão põe `WAHA_NOWEB_WA_VERSION=2.3000.x` no `.env` (e `WAHA_NOWEB_WA_VERSION_FORCE=true` para usá-la mesmo se for mais antiga que a embutida). Um `.env` antigo, sem as duas variáveis, não precisa de edição. Portado do projeto original (DeskcommCRM PR #5549, de @Jutaosorio, que inclui o PR #5529, de @lebaneseforas-byte).

## [5.53.1] — 2026-12-02

### Corrigido

- **Radar de risco abre em cerca de um segundo e volta a enxergar os retornos agendados** Numa organização com algumas centenas de contatos no Radar, a tela levava 9 segundos para abrir e mostrava quase todo mundo como "crítico": de 499 negócios, 495. Três leituras feitas por contato (os retornos agendados, a conversa e o nome) iam num pedido só, grande demais; o pedido falhava, era repetido sozinho por 7 segundos e, no fim, o Radar seguia sem as três respostas, sem avisar. Por isso ele não enxergava o retorno que o assistente já tinha agendado, não levava até a conversa e não mostrava o nome do contato. Agora essas leituras vão em lotes. Se uma delas falhar de verdade, o Radar mostra o erro e registra o motivo no log, em vez de exibir uma lista errada. O mesmo cuidado vale para a conferência de visibilidade do atendente, que nas mesmas condições deixava o Radar dele fora do ar. Vem na atualização, sem precisar fazer nada.

## [5.53.0] — 2026-12-01

### Corrigido

- **Remarcar, concluir ou cancelar consulta ligada a um negócio não deixa mais erro de chave duplicada no banco** Cada mudança de situação de um compromisso da Agenda ligado a um negócio tentava gravar de novo o vínculo entre o compromisso e o negócio, que já existia. O CRM seguia funcionando, mas o banco registrava um erro de chave duplicada a cada remarcação, conclusão, falta ou cancelamento, e uma falha de verdade no vínculo sumia sem aviso. Agora o vínculo é gravado uma vez só, e se gravá-lo falhar a falha aparece no log da aplicação, sem derrubar a marcação. Portado do projeto original (DeskcommCRM PR #5376, de @Yshuro).

- **O agente entende a resposta dada em cima de uma mensagem** Quando o paciente responde citando uma bolha no WhatsApp (por exemplo, um "esse" em cima de "Hoje, 15:30"), o agente passa a ler o texto da bolha citada junto com a resposta. Entra só a bolha citada, nunca a conversa em volta, e com teto de 240 caracteres. Antes, o agente recebia o "esse" solto e podia escolher o horário errado. As verificações que olham o que o paciente digitou (pedido de atendente, caso humano, valores comerciais, confirmação curta) continuam lendo só o texto dele, sem a bolha citada. Mensagem sem citação segue exatamente como era. Portado do projeto original (DeskcommCRM PR #5415, de @webtecnica).

- **Ao passar o paciente para a equipe, o aviso sai pelo sistema e não abre caso duplicado** A ferramenta de passagem para a equipe mandava o agente avisar o paciente antes ("vou chamar alguém da equipe"), e a proteção que impede prometer atendimento humano sem que ele exista barrava exatamente esse aviso. O agente obedecia, era barrado e tentava de novo; com casos humanos ligados, na segunda tentativa o sistema ainda abria um caso além da passagem, os dois para o mesmo atendimento. Agora a ferramenta diz para não escrever o aviso: o agente faz a passagem e encerra, e o sistema avisa o paciente. Se o agente ainda escrever a promessa sem fazer a passagem, a mensagem continua barrada, mas a orientação passa a ser fazer a passagem, e nenhum caso é aberto ao lado dela. Sem a ferramenta de passagem no agente, nada muda. Portado do projeto original (DeskcommCRM PR #5194, de @webtecnica).

- **"Marcar também na Clinicorp" funciona quando a mesma pessoa tem uma agenda por unidade lá** Na Clinicorp, a mesma profissional pode ter uma agenda por lugar de atendimento, e as duas ficavam ligadas à mesma pessoa em Quem é quem. Com a marcação ligada, o CRM não sabia em qual delas criar a consulta, e toda consulta virava aviso na Central para lançar à mão. Agora, com pelo menos uma unidade cadastrada, cada agenda da Clinicorp em Quem é quem ganha a escolha da unidade: a consulta vai para a agenda da pessoa na unidade dela, e, se não houver agenda daquela unidade, vai para a única sem unidade escolhida. Se ainda assim não der para saber qual agenda usar, o aviso na Central diz o que fazer. A atualização aplica a migration 0448 pelo `update.sh` e não pede ação de quem opera a VPS.

- **Aviso de erro ao aceitar convite aparece em vermelho** Na tela de aceitar convite de equipe, o aviso de falha aparecia como texto comum, sem destaque. Agora usa a cor de erro, em vermelho, igual ao login. Portado do projeto original (DeskcommCRM PR #5297, de @Yshuro).

- **O "Editar contato" oferece o nome do WhatsApp quando o contato ainda não tem nome no cadastro** Num contato que chegou pelo WhatsApp sem nome cadastrado, a ficha mostrava o nome do WhatsApp no topo, mas o formulário de edição abria com o campo Nome vazio, como se não tivesse carregado. Agora o formulário avisa que o cadastro ainda não tem nome e mostra o nome do WhatsApp com o botão "Usar este nome". Nada é gravado sem o clique. Portado do projeto original (DeskcommCRM PR #5314, de @allisonwilliancandido).

- **Quem só visualiza o funil não vê mais botões de lote que não pode usar** Na barra que aparece ao selecionar vários cards do funil, o usuário com papel de visualização via "Mover para…", "Etiqueta…", "Marcar como perdido…" e "Excluir", clicava e recebia erro de permissão, porque o servidor já recusava essas ações para esse papel. Agora esses quatro botões só aparecem para atendente, gestor e administrador; quem só visualiza continua podendo selecionar e cancelar a seleção. Portado do projeto original (DeskcommCRM PR #5235, de @webtecnica).

- **O CRM avisa "Este número não tem WhatsApp" ao iniciar conversa, em vez de deixar a mensagem parada** Ao iniciar uma conversa com um número que não tem WhatsApp, o CRM abria a conversa e a primeira mensagem ficava parada num tique, sem explicação. Agora ele pergunta ao WhatsApp antes de abrir: se a resposta for que o número não existe, aparece o aviso "Este número não tem WhatsApp." e a conversa não é criada. No envio para celular, a mensagem fica como falha com esse mesmo motivo, em vez de presa, e a IA ou o follow-up não insistem: o passo do fluxo é pulado com o motivo "Passo pulado: este número não tem WhatsApp.", sem repetir a mensagem nem abrir aviso de tarefa que falhou na Central. Se a consulta falhar (WhatsApp fora do ar, sem resposta), tudo segue como antes, e quem já mandou mensagem nesta conexão não é consultado. Portado do projeto original (DeskcommCRM PR #5298, de @LukasWyver).

- **Contato novo com número sem WhatsApp não deixa mais uma conversa vazia na Inbox** Ao cadastrar um contato pelo "Novo contato" com um número que não tem WhatsApp, a ficha era salva e uma conversa vazia nascia na fila da Inbox. Agora o CRM pergunta ao WhatsApp antes de abrir a conversa: se a resposta for que o número não existe, a ficha é salva e a conversa não é criada. Se o WhatsApp não responder (fora do ar, sem conexão) ou o número escolhido for o oficial, a conversa abre como antes. Portado do projeto original (DeskcommCRM PR #5438, de @webtecnica).

- **O painel do contato na conversa deixa de cortar os campos** Com o painel do contato aberto ao lado da conversa, os campos do negócio passavam da borda da tela e o painel ganhava uma rolagem para o lado: o bloco de campos não encolhia abaixo do nome da etapa do funil, que não quebra linha. No mesmo painel, o botão "Marcar consulta" aparecia espremido, com metade da altura, e a faixa do botão de recolher ficava um pouco abaixo do topo, deixando o conteúdo rolado aparecer por cima dela. Agora os campos acompanham a largura do painel, o botão volta ao tamanho normal e a faixa fica presa ao topo. Não pede ação de quem opera a VPS.

- **Funil, linha do tempo, tarefas e relatório de Atividades deixam de ficar lentos por causa da regra de permissão** Para decidir quem pode ver cada negócio, o banco refazia a conta de permissão linha por linha: uma vez para cada negócio, duas para cada atividade da linha do tempo. Numa clínica com 1.472 negócios, só contar os negócios levava 228 milésimos de segundo, e o relatório de Atividades chegava a estourar o tempo limite e mostrar erro. Agora a permissão é resolvida uma vez por consulta e comparada com cada linha, do mesmo jeito que as conversas já faziam. Ninguém passa a ver mais nem menos do que via: administrador, gerente e leitor continuam vendo a organização inteira, o atendente continua seguindo a regra de visibilidade escolhida em Distribuição de atendimento, e o profissional continua vendo só o que está no nome dele. A mudança vem na atualização do banco, sem precisar fazer nada.

- **O radar de risco não inventa "esfriou" quando a leitura das etapas falha** Cada etapa do funil pode ter o seu prazo para um negócio esfriar. Quando a leitura desses prazos falhava uma vez, o observador de risco seguia em frente com o prazo padrão do sistema (24 horas), e negócios que estavam dentro do prazo da etapa ganhavam uma linha "Negócio esfriou" na linha do tempo. Na passada seguinte, com a leitura de volta, ganhavam outra, "Voltou a ter movimento". As duas eram falsas. Agora, sem os prazos das etapas, o observador não classifica ninguém naquela passada e tenta de novo na próxima. Não pede ação de quem opera a VPS.

- **O radar de risco para de repetir "Negócio esfriou" a cada 15 minutos** O observador de risco lia a tabela de estados inteira, e o banco devolve no máximo 1.000 linhas por leitura, sem avisar. Quando a organização passava de 1.000 negócios acompanhados (contando os já fechados), os que ficavam depois do corte pareciam nunca ter sido vistos e ganhavam uma linha "Negócio esfriou" na linha do tempo a cada passada do agendador, de 15 em 15 minutos. Numa clínica isso somou 41 mil linhas em 7 dias e fez o relatório de Atividades parar de abrir. Agora o observador lê o estado só dos negócios que está avaliando, em lotes, e avalia todos os negócios abertos, não os 1.000 primeiros. A leitura de retorno agendado também passou a ser feita em lotes: com centenas de contatos ela falhava calada e quem a IA já tinha prometido retomar aparecia como abandonado. As linhas repetidas que já foram gravadas continuam no banco; a limpeza é um passo à parte. Não pede ação de quem opera a VPS.

- **Reordenar um card dentro da mesma etapa não inicia mais o follow-up de entrada** Arrastar um card para outra posição na mesma etapa do funil fazia o contato entrar no follow-up de entrada daquela etapa, como se o negócio tivesse acabado de chegar, e o paciente podia receber de novo a mensagem de entrada. Agora só a mudança de etapa inicia o follow-up. A reordenação continua aparecendo no histórico do negócio. Portado do projeto original (DeskcommCRM PR #5339, de @franklinferre).

- **A resposta da equipe a um caso chega ao cliente mesmo quando o próximo passo ou o prazo da demanda mudam antes do envio** Quando a equipe respondia a um caso pela tela e alguém tinha editado o próximo passo, o prazo ou o estado da demanda depois que o caso foi aberto, a resposta era descartada e o cliente ficava sem retorno. Agora só barram o envio as mudanças que trocam o atendimento de verdade: outra demanda, conversa encerrada ou atendimento novo. Quando o retorno não pode sair, além do aviso que já aparecia na Central, o motivo fica registrado na linha do tempo do caso. Portado do projeto original (DeskcommCRM PR #5399, de @webtecnica).

- **Avisos de erro das vendas e do ranking voltam a aparecer em vermelho** O aviso de que o Financeiro não respondeu e as mensagens de erro do painel de vendas, do ranking de negócios ganhos e das vendas do negócio usavam uma cor que não existe no tema e apareciam como texto comum. Agora usam a cor de erro, em vermelho. Um teste passa a reprovar qualquer classe de cor sem token no tema. Portado do projeto original (DeskcommCRM PR #5188, de @webtecnica).

- **WhatsApp volta a conectar: o WAHA sobe para 2026.10.1** Desde 01/12/2026 o WhatsApp recusa o login do WAHA 2026.7.2, que era a versão padrão do kit: o número aparece desconectado, a sessão entra num laço de "Connection Failure" e termina em FAILED, sem voltar sozinha. Reiniciar a sessão não resolve. Agora a versão padrão é a 2026.10.1. O `update.sh` troca o `WAHA_IMAGE` antigo do `.env` sozinho e recria o WAHA, e os números já pareados voltam a funcionar sem ler o QR de novo, porque o pareamento fica no volume `waha-data`. Quem escolheu outra imagem no `.env` (por exemplo `waha-plus`) não tem a escolha alterada. Não pede ação de quem opera a VPS.

## [5.52.0] — 2026-12-01

### Adicionado

- **"Marcar também na Clinicorp": a consulta marcada no CRM entra na agenda da Clinicorp** Em Configurações › Tipos de agendamento › Agenda da Clinicorp, quem tem o módulo API da Clinicorp pode ligar "Marcar também na Clinicorp" (desligado por padrão). Ligado, a consulta que a IA ou a equipe marcar no CRM é criada na Clinicorp, com nome, telefone e e-mail do paciente, no profissional do "Quem é quem", na clínica escolhida para a unidade e na categoria escolhida para o tipo; remarcar aqui remarca lá, e desmarcar ou excluir aqui desmarca lá. Só vai o que for marcado depois de ligar. Se a Clinicorp recusar ou ficar fora do ar, a consulta continua no CRM e abre um aviso na Central, com o botão do compromisso, para a equipe lançar à mão. A cópia da agenda da Clinicorp deixa de mostrar duas vezes a consulta que o próprio CRM criou lá. Os dados do paciente vão só no pedido à Clinicorp, nunca em log, auditoria ou aviso. A atualização aplica a migration 0446 pelo `update.sh` e não pede ação de quem opera a VPS.

## [5.51.0] — 2026-11-30

### Adicionado

- **Botão "Pausar a IA" no Início, para a organização inteira** No Início, gerente e administrador têm o botão "Pausar a IA". Com a IA pausada, nenhum agente responde e nenhum passo de follow-up sai (eles esperam e saem quando a IA for religada), e a "Mensagem escrita pela IA" das automações também espera. As mensagens que chegarem ficam na Caixa de entrada para a equipe, e os lembretes da agenda continuam saindo. Todos veem o aviso "A IA está pausada desde … por …"; quem pode, religa dali. Fica registrado no Audit Log. A atualização não mexe no banco e não pede ação de quem opera a VPS.

## [5.50.0] — 2026-11-30

### Adicionado

- **Mídia da biblioteca pode ficar fora da conversa da IA, e a tela diz quantas a IA vê** Na Biblioteca de mídias, cada item ganhou "A IA pode escolher esta mídia na conversa", ligado por padrão. Desligado, a IA não vê nem manda o item, e fluxos de follow-up e respostas rápidas continuam podendo usá-lo; o cartão mostra "Fora da IA". A IA passa a ver até 60 mídias prontas (eram 30), e a tela diz quantas ela enxerga e quantas ficaram de fora quando passar disso: antes, o que excedia o teto sumia da conversa sem aviso. A atualização acrescenta uma coluna ao banco, com valor padrão, e não pede ação de quem opera a VPS.

## [5.49.0] — 2026-11-30

### Adicionado

- **Cada fluxo de follow-up pode ter o próprio horário de envio** Na tela do fluxo, ao lado do gatilho, o botão "Horário" mostra se o fluxo segue o horário de envio da organização (o padrão, que não muda nada para quem não mexer) ou tem horário próprio. Com horário próprio, o fluxo envia só nas faixas escolhidas, cada uma com os seus dias e horários. Assim, por exemplo, o fluxo de marcação de consulta pode sair no fim de semana enquanto o acompanhamento de paciente segue a régua da clínica. Fora das faixas, a mensagem espera a próxima abertura, e a janela do número em Conexões continua valendo. A atualização acrescenta uma coluna vazia ao banco e não pede ação de quem opera a VPS.

## [5.48.1] — 2026-11-29

### Corrigido

- **Quem escreveu durante a pausa da IA é respondido quando a pausa acaba** Com "Se o cliente escrever durante a pausa e ninguém responder, a IA volta em (minutos)" ligado, a IA só voltava se esses minutos vencessem com a pausa ainda valendo. Quando a pausa acabava antes, a IA voltava apenas para a próxima mensagem e o cliente que tinha escrito durante a pausa ficava sem resposta. Agora a IA responde a essa mensagem no fim da pausa, o que vier primeiro, com os mesmos filtros de sempre (mensagem velha demais ou só despedida não é retomada). Quem deixou o ajuste desligado ou usa "a IA só volta no fim do dia seguinte" não percebe diferença.

## [5.48.0] — 2026-11-29

### Adicionado

- **O lembrete da agenda pode sair em dia e horário fixos** Em Configurações › Agenda, cada tipo de agendamento com lembrete ligado tem agora a opção "Em dia e
  horário fixos": até 4 avisos, cada um com quantos dias antes (0 = no próprio dia, até 29), a hora e se
  pede o SIM. Exemplo: a confirmação às 9h da véspera, um lembrete às 7h do dia e um aviso 15 dias antes.
  Com avisos fixos, os "minutos antes" daquele tipo deixam de valer; voltar para "Minutos antes do
  compromisso" restaura o que estava guardado.

  Aviso cujo horário já tinha passado quando a consulta foi marcada não sai, e quem marcou no mesmo dia
  não recebe aviso de véspera logo depois. Trocar de regra não repete um lembrete que já saiu, e um aviso
  novo não sai atrasado: ligar "15 dias antes" não manda nada a quem já está a menos de 15 dias da consulta
  (aviso vencido há mais de 6 horas é descartado).

  Na agenda, "Sem confirmação" agora acende só depois de um aviso que pediu o SIM: o aviso que só lembra
  não conta. Quem não mexer na configuração continua exatamente como antes.

## [5.47.1] — 2026-11-28

### Corrigido

- **O follow-up de silêncio espera a nossa resposta antes de cobrar** O fluxo de follow-up com gatilho de silêncio contava o tempo a partir da última mensagem do
  contato, mesmo quando ninguém tinha respondido ainda. Quem escrevia de madrugada recebia às 7h a
  resposta da IA e a primeira mensagem do fluxo no mesmo minuto. Agora o silêncio conta a partir da
  nossa última mensagem entregue depois da dele: enquanto a resposta ainda é devida, ou enquanto ela
  é mais nova que o tempo de silêncio do fluxo, o contato não entra na sequência.

## [5.47.0] — 2026-11-28

### Adicionado

- **Chave de integração do Financeiro para pôr em "Comprou" o card de quem pagou** Em Configurações › Chaves de API há um escopo novo, `financeiro:funil`. Com ele, uma integração (o Financeiro)
  pode achar o contato pelo telefone, listar os negócios desse contato, ler funis e etapas, criar um negócio e
  mover um negócio de etapa. Ela não atualiza negócio, não lê conversa nem agenda e não manda mensagem.

  A listagem de negócios por integração (`crm_list_leads`) aceita agora o filtro `contact_id`. No atendimento da
  IA nada muda: ela continua vendo só os negócios do paciente da conversa, e pedir outro paciente é recusado.

  O escopo `prontuario:funil` passa a ler um negócio pelo id (`crm_get_lead`) e a listar os negócios de um contato
  (`crm_list_leads`). O Prontuário precisa disso para não tirar de "Comprou" um card que o Financeiro moveu e para
  adotar o card que o contato já tem em vez de criar outro. Uma chave que já existe não muda.

## [5.46.0] — 2026-11-28

### Adicionado

- **Chave de integração que só marca as datas do tratamento** Em Configurações › Chaves de API há um escopo novo, `agenda:book`. Ele deixa uma integração
  (o Prontuário) marcar compromissos e ler os tipos de atendimento e a equipe, e nada além disso.
  Ele também exige o Operador de agenda. Até agora, marcar pela integração pedia `mcp:write`, que
  libera todas as escritas. Uma chave que já existe não muda.

  O compromisso marcado por uma chave de integração aparece como "do sistema", não da IA, e fica sem "quem converteu".
  Ele também não dispara a conversão "Agendou" para Meta e Google: o paciente já converteu antes, na consulta em que
  fechou o tratamento.

## [5.45.0] — 2026-11-28

### Adicionado

- **O paciente confirma a presença respondendo SIM ao lembrete** Em Configurações › Tipos de agendamento, o lembrete do tipo ganhou a chave "Pedir confirmação no
  lembrete", desligada por padrão. Ligada, a mensagem termina com "Para confirmar sua presença,
  responda SIM.", e a prévia já mostra o texto final. Quando o paciente responde só "SIM" (ou
  "confirmo", "👍"…) logo depois do lembrete, o compromisso continua "Agendado" e ganha a marca
  "Presença confirmada". O CRM não responde nada: só lê. Qualquer outra resposta ("sim, mas…",
  "não", "remarcar") segue para o agente ou a equipe como antes, e um "sim" depois de outra mensagem
  da clínica não conta. Quem já confirmou não recebe o pedido de novo nos lembretes seguintes. Remarcar o horário apaga a
  confirmação, e o lembrete seguinte pede de novo.
  Na Agenda, o cartão mostra um check duplo para quem confirmou e um sino "Sem confirmação"
  para quem recebeu o pedido e não respondeu; cada um entra na legenda quando aparece na tela. O painel do paciente
  diz "Presença confirmada · pelo WhatsApp em 26/11 às 14:32" ou "· pela equipe", com o nome de quem
  marcou, e ganhou o botão "Paciente confirmou" para a confirmação por telefone, que aparece só em
  compromisso agendado, com paciente e antes do horário. A confirmação entra na timeline do negócio
  e na auditoria (`agenda.paciente_confirmou`), e o agente de IA passa a ver no bloco de
  compromissos que o paciente já confirmou.
  Para integrações: o `PATCH /api/v1/agenda/agendamentos` aceita `{ id, revision, patient_confirmed:
  true }` (papel `agent` ou acima) e responde 409 `appointment_patient_confirmation_not_applicable`
  quando o compromisso não aceita a marca; a API dos tipos aceita `reminder_asks_confirmation`. A
  atualização aplica a migration 0441 pelo caminho de sempre, sem passo manual.

## [5.44.1] — 2026-11-28

### Corrigido

- **Integrações conseguem mover um negócio para a etapa de perda** A ferramenta MCP `crm_move_lead_stage` não aceitava o motivo da perda, que o CRM exige
  para etapas de perda. Por isso nenhuma integração conseguia levar um card para "Não comprou".
  Agora ela aceita `lost_reason` (código do vocabulário do funil, ex.: `other`).

## [5.44.0] — 2026-11-28

### Alterado

- **Agenda redesenhada — hora com relógio, painel do paciente e semana de segunda a sábado** No "Novo agendamento", a hora ganhou um campo com relógio embaixo do calendário, com os horários
  livres logo abaixo como atalho. Uma hora digitada que não está entre os horários livres mostra o
  aviso "Fora dos horários livres". Há também um seletor "Paciente novo / Paciente antigo": em
  paciente antigo, "Quem converteu" e "Origem do lead" somem e nenhuma conversão é gravada.
  O topo da Agenda cabe numa linha só. A fileira de profissionais fica ao lado de "Horários livres
  de", mostra só quem tem atendimento na semana e escolhe uma pessoa por vez. A semana e o mês vão
  de segunda a sábado; o domingo aparece só quando tem algo marcado ou quando é hoje. Os cartões ficaram mais limpos: a cor do profissional numa faixa, o nome do paciente e
  "hora · procedimento". As linhas da grade ficaram mais leves, e os horários bloqueados aparecem
  listrados, com o nome de quem bloqueou quando a grade mostra mais de uma pessoa. Clicar numa consulta abre o painel do paciente, com Remarcar e Cancelar enquanto ela está
  agendada (consulta realizada ou com falta não se cancela); "Confirmar" só aparece enquanto a
  consulta espera confirmação, e cada decisão confirma num aviso curto. "Compareceu" e "Faltou" também ficam nesse
  painel, depois do horário de início. Google, Meet, contato e anotações ficam em "Mais detalhes", que
  abre sozinho quando a sincronização com o Google ou o link do Meet falham. A lista de baixo da Agenda, que tinha o "Faltou", saiu.
  Para integrações: o `POST /api/v1/agenda/agendamentos` agora aceita `converted_by_kind: null`
  (sem conversão); ausente continua gravando quem marca. Nada muda no banco nem na instalação.

## [5.43.3] — 2026-11-27

### Corrigido

- **A tela de segurança do agente mostra ligadas as verificações que o agente já roda** Quando a organização nunca tinha escolhido, o painel de segurança do agente
  mostrava a verificação de promessa e a de manipulação como desligadas, mas o
  agente rodava as duas: a de promessa vem ligada por padrão
  (`PROMISE_SEMANTIC_ENABLED` ausente = ligada, só `false` desliga) e a de
  manipulação roda mesmo sem `JAILBREAK_CLASSIFIER_MODEL`, que só escolhe o modelo.
  Quem testava o agente via a mensagem vetada por uma verificação que a tela dizia
  estar desligada. Agora a tela lê o padrão pela mesma regra do agente e diz
  "Ligada — vem da configuração do servidor". O comportamento do agente não muda.
  Nada a fazer na atualização.

## [5.43.2] — 2026-11-27

### Corrigido

- **Com o EvaLink ligado, Sair encerra também a sessão da Conta neste navegador** Antes, o "Sair" do CRM apagava só a sessão do CRM. Num computador compartilhado, a próxima pessoa
  que clicasse em "Entrar com EvaLink" entrava como a anterior, sem senha. Agora o CRM manda o
  navegador ao `/sair` da Conta, que encerra a sessão dela só neste navegador e devolve para o login
  do CRM. Sem o EvaLink configurado, nada muda. Requer a Conta com a rota `/sair` (evalink-conta 2996743).

## [5.43.1] — 2026-11-27

### Corrigido

- **O follow-up volta mais cedo quando o compromisso que o segurava é cancelado** Quando um compromisso futuro adia um follow-up ou uma automação, a agenda agora é consultada de
  novo em até uma hora, em vez de esperar até o horário original do compromisso. Se ele foi
  cancelado e não há outro bloqueio, o envio volta a seguir as regras normais. Adiamentos já
  gravados mantêm o horário que estava na fila.

  Na Atividade das automações, as novas consultas da mesma regra para o mesmo evento atualizam a
  linha de espera que já existia, que continua mostrando quando a espera começou.

  Portado do projeto original (DeskcommCRM PR #5099, de @yunshu0909).

- **Levar para outro funil reaproveita a cópia aberta em vez de duplicar o negócio** Confirmar o mesmo negócio em duas abas, clicar duas vezes ou repetir o pedido depois de uma falha devolve o mesmo card aberto no funil de destino, sem criar outro. A criação do card, o vínculo entre os dois e o encerramento do negócio de origem passam a ser gravados juntos: se algo falha, nada fica pela metade. Negócios já ganhos ou perdidos continuam no histórico. Porte de melgarafael/DeskcommCRM#5268, contribuição de @yunshu0909.

- **Um negócio tem uma só cópia aberta em cada funil de destino** O banco passa a recusar um segundo card aberto do mesmo negócio no mesmo funil, venha de onde vier. O pós-venda automático usa o card que já existe, e reabrir ou mover um card que viraria a segunda cópia aberta mostra o aviso "Este negócio já tem uma cópia aberta neste funil", em vez de um erro do sistema.

  Se a sua instalação já tinha cópias abertas repetidas de um mesmo negócio no mesmo funil, a atualização mantém a mais antiga e encerra as outras como perda, com o motivo "Outro". O histórico, as tarefas e os vínculos dessas cópias passam para o card que ficou. Nenhum card é apagado, e essa limpeza não dispara automações. Porte de melgarafael/DeskcommCRM#5294; achado de @webtecnica.

## [5.43.0] — 2026-11-26

### Adicionado

- **Instalação que só entra pelo EvaLink (EVALINK_SO_EVALINK)** Nova chave opcional `EVALINK_SO_EVALINK=true`. Com o EvaLink ligado, a tela de entrar mostra só o
  botão do EvaLink: somem a senha, o "Esqueci minha senha" e o "Ainda não tenho conta" do convite, e
  o cadastro pelo CRM é recusado no servidor. Vazia (padrão), nada muda; sem o EvaLink configurado,
  a chave não tem efeito.

## [5.42.1] — 2026-11-26

### Corrigido

- **O aviso de reativação vencida de um só negócio leva direto a ele** Quando a sugestão de retomar contato vence em um único negócio, o aviso na Central agora tem o botão "Abrir negócio", que abre o card no funil. Com dois ou mais negócios, o aviso continua levando ao Radar, e um aviso aberto de um negócio só passa a apontar para o Radar quando outro negócio vence. O texto do aviso mostra apenas a contagem. Porte de melgarafael/DeskcommCRM#5243.

- **O "Editar" do card não grava mais o Valor por cima da soma das vendas** Num negócio com venda registrada, o Valor é a soma das vendas. Antes, salvar pelo "Editar" do card, pelo MCP ou pela API gravava um número digitado por cima dessa soma, e o card passava a mostrar um valor diferente do painel de vendas. Agora o "Editar" mostra a soma só para leitura, e o servidor ignora o valor enviado enquanto o negócio tiver venda registrada. Os outros campos da edição seguem gravando normalmente. Porte de melgarafael/DeskcommCRM#5231.

## [5.42.0] — 2026-11-26

### Adicionado

- **A agenda leva o card para "Compareceu" e nunca mais o devolve a uma etapa anterior** Quando a recepção registra que o paciente compareceu, o card passa a ir sozinho para a etapa
  "Compareceu" do funil (a etapa criada com esse nome; o código dela é `compareceu`). Se essa
  etapa for de ganho, o card que já estava ganho no sinal também segue para ela; um card ganho
  nunca é reaberto pela agenda, e um card perdido não se mexe. Marcar ou confirmar uma consulta
  continua levando o card às etapas `agendamento-solicitado` e `agendado`, mas agora só para
  frente: o card que já passou dessa etapa fica onde está. A agenda também passou a achar o card
  certo quando o paciente tem mais de um, por exemplo um de protocolo aberto ao lado do de
  atendimento. Funil sem essas etapas segue sem mudança nenhuma.

## [5.41.1] — 2026-11-25

### Corrigido

- **O pós-consulta não faz mais sair "chamei alguém da equipe" num número sem IA** Quando o paciente respondia ao texto fixo de um follow-up (como o pós-consulta) com uma mensagem
  de tom negativo, o detector de sentimento passava a conversa para a equipe e mandava ao paciente
  o aviso "chamei alguém da equipe", mesmo num número onde nenhum agente atende. O aviso só deve
  sair onde a IA de fato conversou, e o texto fixo do fluxo passou a não contar como conversa da
  IA. Onde um agente já falou com o paciente, o aviso continua saindo como antes.

## [5.41.0] — 2026-11-25

### Adicionado

- **A agenda da Clinicorp chega pelo webhook, sem o módulo API Externa** Com o endereço do webhook cadastrado na Clinicorp (Gestão de Webhook, eventos de
  agendamento), cada agendamento criado, alterado ou desmarcado lá passa a ocupar ou liberar o
  horário na Agenda do CRM e na IA, na hora. Do evento entram só o início, o fim, o profissional,
  a clínica, a situação e o id; nada do paciente. O nome do profissional não vem pelo webhook:
  em **Quem é quem** ele aparece pelo número e pelo próximo horário dele, para você achá-lo na
  Clinicorp e ligá-lo a uma pessoa da Agenda. Quando o webhook fala de um horário que veio pela
  importação do relatório, esse horário sai da importação e não conta duas vezes; um desmarcado
  volta a ficar livre. Fica uma exceção: se o primeiro evento de um horário importado for uma
  remarcação, o horário antigo segue ocupado até a próxima importação.

## [5.40.1] — 2026-11-25

### Corrigido

- **A leitura da agenda diz qual evento do sistema ficou sem compromisso** Quando um evento que o CRM publicou no Google Agenda continua ocupando horário,
  mas o compromisso dele não existe mais no CRM, a leitura da agenda parava com a
  frase genérica "A leitura não terminou". Agora a tela diz o dia e a hora do
  evento e pede para corrigir ou remover esse evento no Google Agenda, e o
  registro da leitura passa a levar a mesma frase. O evento cancelado que ficou
  sem compromisso continua sendo descartado sem travar a leitura, agora também
  quando o cancelamento chega escrito em maiúsculas. Porte de
  melgarafael/DeskcommCRM#5136 (contribuição de @yunshu0909).

- **A resposta em mensagens curtas não parte mais no meio de "Drs.", "Sras." ou "Eng."** Com **Responder em várias mensagens curtas** ligado, o parágrafo que passa do
  limite de caracteres é dividido por frases. "Dr.", "Dra.", "Sr.", "Sra." e
  "Prof." já não terminavam a frase; o plural e os títulos profissionais ainda
  terminavam, e o cliente recebia duas mensagens cortadas no meio, como "Atendem
  os Drs." e "Paulo e André às terças". Agora "Drs.", "Dras.", "Srs.", "Sras.",
  "Srtas.", "Profs.", "Eng.", "Enga.", "Arq.", "Adv." e, em espanhol, "Lic." e
  "Ing." também não terminam a frase. Porte de melgarafael/DeskcommCRM#5186
  (contribuição de @AlecsanderAbreu).

- **A devolução automática ao agente não toma mais a conversa que alguém da equipe acabou de assumir ou responder** Com a devolução automática ligada, a rotina lê as conversas e, logo depois,
  devolve ao agente de IA as que passaram do prazo sem resposta da equipe, ou
  aquelas em que o cliente escreveu durante a pausa e ninguém respondeu. Se nesse
  intervalo alguém da equipe assumisse a conversa ou respondesse o cliente, a
  rotina não via a mudança e devolvia a conversa à IA mesmo assim, logo depois de
  a pessoa entrar nela.

  Agora a devolução confere, na hora de gravar, que a conversa continua com o
  mesmo responsável e que ninguém da equipe assumiu ou respondeu depois da
  leitura. Se mudou, a conversa fica com a pessoa e a rodada segue para a
  próxima, sem contar como falha. O banco ganha uma função de apoio (migration
  0436), aplicada pela atualização normal. Nada a fazer. Porte de
  melgarafael/DeskcommCRM#5183.

- **Os campos da regra por regex nos guardrails aparecem no idioma escolhido** No agente › Guardrails, as regras por regex (de saída e de entrada) mostravam os
  campos "Pattern (regex)" e "Flags" em inglês. Agora eles aparecem como "Padrão
  (regex)" e "Opções da regex" em português e como "Patrón (regex)" e "Opciones
  de la regex" em espanhol. Porte de melgarafael/DeskcommCRM#5218 (contribuição
  de @Yshuro, com o caso da regra de entrada de @sniwas).

- **O horário do atendente cabe na tela do celular e fala o idioma escolhido** Em Equipe › Atendimento › Horário, numa tela de celular, o diálogo rolava um
  pouco para o lado por causa do botão "Copiar estes horários para os outros dias
  úteis". Agora esse botão quebra a linha quando falta espaço, e o diálogo cabe
  na largura da tela. Os botões "Adicionar janela", "Salvar" e "Cancelar", e os
  nomes que o leitor de tela lê nos campos da janela, passam a seguir o idioma
  escolhido. Porte de melgarafael/DeskcommCRM#5202 (contribuição de
  @ningsiyuan1024).

- **Regra «Quando um negócio for ganho» volta a enviar WhatsApp e iniciar fluxo de mensagens** Uma regra «Quando um negócio for ganho» com uma ação de WhatsApp (enviar
  mensagem, iniciar fluxo de mensagens ou mensagem da IA) terminava pela metade:
  o card criado pela regra aparecia, mas a mensagem falhava por dentro e a
  execução ficava parcial. A causa era o resolvedor que liga o evento ao contato da
  conversa: ele conhecia a criação, a mudança de etapa e a etiqueta do negócio,
  mas não o ganho nem a perda.

  Agora o ganho e a perda do negócio também resolvem o contato, e a ação de
  mensagem sai como qualquer outra. Regras que já funcionavam continuam iguais, e
  a reabertura do negócio segue fora. Vale para os negócios ganhos depois da
  atualização (migration 0437), aplicada sozinha. Nada a fazer. Porte de
  melgarafael/DeskcommCRM#5163 (contribuição de @webtecnica).

## [5.40.0] — 2026-11-25

### Adicionado

- **O que já está marcado na Clinicorp entra pela importação do relatório exportado** Na seção **Agenda da Clinicorp** (Configurações › Agenda) há agora o bloco
  **Importar o que já está marcado**. Na Clinicorp, em Relatórios › Agendamentos › Geral,
  escolha o período, clique em Listar e depois em Exportar; no CRM, escolha o arquivo. Ele é
  lido no próprio navegador e não é enviado: ao CRM vão só dia, horário e quem atende. A tela
  mostra quantos horários leu, quantas faltas ou desmarcações deixou de fora, e pede para ligar
  cada profissional da Clinicorp a uma pessoa da Agenda; quem fica sem pessoa fica de fora, e a
  tela diz quantos horários são. A partir daí, a Agenda e a IA deixam de oferecer esses horários.
  Cada importação substitui a anterior, e um horário importado que depois for desmarcado segue
  ocupado até a próxima importação.

## [5.39.0] — 2026-11-24

### Adicionado

- **A Clinicorp sem o módulo API Externa pode mandar a agenda por webhook (em teste)** Na seção **Agenda da Clinicorp** (Configurações › Agenda), o botão **Gerar endereço do webhook**
  cria um endereço para cadastrar na Clinicorp, em Gerenciar Assinatura › Acesso Externo e
  integrações › Gestão de Webhook. Serve a qualquer plano, inclusive a clínica que não tem o
  módulo API Externa. O endereço aparece uma vez só, para copiar; gerar outro desliga o anterior.
  Por enquanto o CRM só registra o formato do que a Clinicorp manda (nomes dos campos e tipos,
  nenhum valor do paciente) e mostra na própria seção a última batida e os formatos recebidos.
  A Agenda passa a descontar esses horários numa próxima versão, depois que o formato for
  conferido. A parte do "Usuário API" e do "Token API" agora diz que só vale com o módulo
  API Externa da Clinicorp.

## [5.38.0] — 2026-11-24

### Adicionado

- **A Agenda desconta o que já está ocupado na Clinicorp, e o dia aberto diz em que unidade** Quem marca as consultas na Clinicorp ganha, em Configurações › Tipos de agendamento,
  a seção **Agenda da Clinicorp**, onde se cola o "Usuário API" e o "Token API" da Clinicorp.
  O CRM copia dali só a ocupação (início, fim e profissional, sem nada do paciente) a cada
  10 minutos ou no botão **Copiar agora**, e cada profissional da Clinicorp é ligado a uma
  pessoa da Agenda. A partir daí a tela da Agenda mostra esses horários como
  **Ocupado (Clinicorp)** e a IA deixa de oferecê-los. O token é guardado cifrado e nunca
  volta à tela. Em **Dias fora da rotina**, abrir um dia agora pergunta **Onde** (a unidade)
  e aceita várias datas de uma vez: lançar os dias do mês em outra unidade já fecha a
  unidade de sempre naqueles dias. Quem não usa a Clinicorp não precisa fazer nada, e a
  agenda ligada ao Google responde como antes (migration 0433).

## [5.37.0] — 2026-11-24

### Adicionado

- **O agente pode continuar a conversa assim que a equipe devolver ao automático** Até aqui, quando alguém da equipe atendia um cliente, mandava a última mensagem
  (um orçamento, por exemplo) e clicava em "Devolver ao automático", o agente só
  voltava a falar quando o cliente escrevesse de novo. Agora há uma opção por
  agente, na seção "Quando ele entra em ação" do editor: "Continuar a conversa
  assim que a equipe devolver ao automático". Ligada, o agente continua dali em
  poucos segundos, lendo o que a equipe enviou e o resumo do atendimento, sem
  repetir o que já foi dito. Ele não fala se o cliente já respondeu, se a IA já
  falou depois da equipe, se o contato tem um follow-up em andamento (o follow-up
  fala, uma voz só), se o contato está marcado para atendimento humano ou
  bloqueado, ou se o número ainda não foi liberado (go-live). O envio respeita o
  horário de envio de follow-up da empresa. Vem desligada: quem não ligar não vê
  mudança. Porte de melgarafael/DeskcommCRM#5105 (contribuição de @Lucas-BritoDev).

### Corrigido

- **O rodízio não tira mais da IA a conversa devolvida ao automático** Com a distribuição em rodízio, depois de alguém clicar em
  **Devolver ao automático**, a conversa voltava para a fila e era entregue a um
  atendente em menos de um minuto, com a IA atendendo. Agora a conversa devolvida
  ao automático só volta para a distribuição quando a IA passar o atendimento para
  uma pessoa (ou se a IA estiver pausada ou sem agente no número). No modo manual
  nada muda. Porte de melgarafael/DeskcommCRM#5176 (contribuição de @fcostamil-hub).

- **A resposta do responsável pela conversa cala a IA até a devolução** Quando o responsável pela conversa responde pela tela, a IA fica calada até
  alguém clicar em **Devolver ao automático**, e não só pela janela da pausa
  (5 minutos, ou o ajuste da empresa). A resposta de quem não é o responsável
  continua pausando a IA só pela janela de sempre. A opção «Devolver ao agente
  sozinho depois de um tempo sem resposta da equipe», em Configurações ›
  Distribuição de atendimento, continua funcionando como antes. Porte de
  melgarafael/DeskcommCRM#5176 (contribuição de @fcostamil-hub).

## [5.36.0] — 2026-11-23

### Adicionado

- **Cada conexão escolhe se as conversas novas criam negócio no funil** O cartão de cada número em **Conexões** ganha o interruptor
  **Conversas novas criam negócio no funil**. Desligado, a conversa nova que chega
  por aquele número continua aparecendo no Inbox, o contato é criado e a IA atende
  normalmente; só o card no funil não nasce. Criar o negócio à mão continua igual.
  Ligado é o padrão e é o comportamento de hoje: quem só atualiza não precisa abrir
  tela nenhuma. Só quem administra muda a opção, e cada mudança fica na auditoria.
  Porte de melgarafael/DeskcommCRM#4683 (migration 0432).

- **Um passo de follow-up pode sair por outro número de WhatsApp** No editor de follow-up, o passo de envio ganhou "Enviar pelo número": o
  padrão continua sendo o número da conversa; escolhendo outro, aquele passo
  sai por ele. Se o contato ainda não tem conversa nesse número, ela é criada no
  envio, e valem as travas e a janela de envio desse número. Num número com
  risco de banimento (WhatsApp não oficial), o follow-up abre no máximo 20
  conversas novas por dia com quem nunca falou com ele; acima disso o passo volta
  no dia seguinte. O teto se ajusta em `FOLLOWUP_PRIMEIRO_CONTATO_TETO_DIA`
  (opcional; nenhuma edição de `.env` é necessária). Fluxos já publicados não
  mudam.

### Corrigido

- **Mensagens seguidas do mesmo contato viram uma resposta só, e a espera para de crescer sem fim** Quando o cliente escreve em várias bolhas, o CRM já juntava as mensagens do
  mesmo contato numa resposta só, mas a janela dessa junção era fixa: nascia com
  a primeira mensagem e não andava. Bolhas com 10 a 20 segundos de intervalo
  caíam fora dela, e o agente respondia uma vez para cada bolha. Agora a janela
  anda a cada mensagem nova e para num teto contado da primeira: 45 s por padrão,
  na variável `INBOUND_BURST_MAX_MS` do worker (`0` volta à janela fixa de antes).
  Quem escreveu uma mensagem só recebe a resposta no mesmo tempo de antes. Nada a
  fazer na atualização. Porte de melgarafael/DeskcommCRM#4977.

## [5.35.0] — 2026-11-22

### Adicionado

- **O painel de Marketing pode mandar o resumo semanal em PDF pelo WhatsApp da clínica** Duas rotas novas de integração com o painel de Marketing: os números da
  semana (contatos novos por origem, atendimento, mensagens, agenda e quem
  marcou, mais as vendas do Financeiro quando ele está ligado) e o envio do
  PDF semanal pelo WhatsApp da clínica, uma vez por semana para cada número
  cadastrado no painel. Quem recebe e ainda não é contato entra com a
  atendente virtual desligada. Sem o painel de Marketing configurado, nada
  muda.

## [5.34.0] — 2026-11-22

### Alterado

- **Painel de vendas puxa as vendas do Financeiro quando ele está ligado** Com o Financeiro ligado (`FINANCEIRO_URL`, `FINANCEIRO_TOKEN` e
  `FINANCEIRO_ORGANIZATION_ID`), Análise › Vendas mostra, para gestor e admin,
  Vendas, Valor vendido, Ticket médio, o gráfico e "Clientes que mais compram"
  a partir do vendido no Financeiro no período. A conversão continua vindo do
  funil. Funil e tag passam a filtrar só a conversão e a lista do CRM, e os
  rankings de tags e funis somem nesse modo. Vendas registradas no CRM não
  entram nos cartões, para não contar em dobro. Se o Financeiro não responder,
  a tela avisa e deixa esses cartões em branco. Precisa do Financeiro com a
  rota `vendas-do-periodo` (eva-financeiro, migration 0088). Sem o Financeiro,
  nada muda.

## [5.33.0] — 2026-11-22

### Adicionado

- **Gatilhos "compareceu" e "faltou" nas automações, e o aviso de compromisso mais completo** Em Automações há dois gatilhos novos: "Quando alguém comparecer ao compromisso"
  e "Quando alguém faltar ao compromisso". Eles disparam uma vez quando a equipe
  marca Realizado ou Faltou no compromisso. Os avisos de compromisso que saem por
  webhook passam a levar o horário de início e fim, a situação, o tipo, o local e
  os negócios ligados ao compromisso. O link da reunião vai junto quando houver.
  As chaves antigas continuam iguais. A ação "Chamar webhook" ganha a opção
  "Incluir o responsável no corpo", que vem desligada. Porte de
  melgarafael/DeskcommCRM#1709.

- **Cada campo do negócio ganha a opção "A IA pode ler este campo"** Em Configurações › Funis, cada campo personalizado do negócio tem agora a
  caixa "A IA pode ler este campo". Desmarcada, o valor fica só no card: o
  agente de IA não o recebe quando consulta o negócio durante o atendimento.
  Ela vem MARCADA em todo campo que já existe, então nada some do atendimento
  de hoje; desmarque os campos que a IA não deve ver (documento, dado de saúde,
  observação interna). Porte de melgarafael/DeskcommCRM#4684, com o padrão
  invertido de propósito (lá a caixa nasce desmarcada).

- **Editar e apagar para todos a mensagem enviada pelo Inbox** No WhatsApp por QR, a mensagem de texto que você enviou pelo CRM ganha o botão
  de opções (os três pontinhos ao lado do balão): "Editar mensagem" vale por 15
  minutos depois do envio, e "Apagar para todos" pede confirmação na tela antes de
  tirar a mensagem também do celular do cliente. Só quem enviou vê o botão. No CRM
  a mensagem editada mostra "editada" e a apagada fica marcada como apagada pelo
  atendente; as duas ações entram na auditoria, sem o texto da mensagem. Porte de
  melgarafael/DeskcommCRM#1626.

- **"Levar para outro funil" no menu do card** O menu do card no quadro do funil ganha "Levar para outro funil": escolha o
  funil de destino e, se quiser, a etapa de entrada (sem escolha, o negócio entra
  na primeira etapa aberta). O negócio é recriado lá e este fica encerrado aqui,
  com a troca registrada na linha do tempo dos dois. Com um funil só, a janela
  explica que é preciso criar outro. Porte de melgarafael/DeskcommCRM#1585 e #3655.

- **Ligar e desligar o agente pelo celular (#on/#off), opcional por agente** Na tela do agente há uma seção nova, **Comandos pelo celular**, com um
  interruptor (desligado por padrão). Ligado, quem atende pelo WhatsApp do
  celular vinculado pode mandar `#off` no chat do cliente para pausar a IA
  naquela conversa e `#on` para devolvê-la ao automático. Só vale quando a
  mensagem inteira é o comando, e o comando é apagado do WhatsApp do cliente
  logo depois de aplicado. Com o recurso ligado, qualquer resposta pelo celular
  pausa a IA até alguém mandar `#on` ou devolver pela tela; desligado, nada muda
  (`#on`/`#off` são texto comum e a pausa vence sozinha no prazo da empresa).

  Também corrigido: salvar um ajuste só da configuração do agente não regrava
  mais os outros ajustes (temperatura, busca na base) com o padrão.

  Porte de melgarafael/DeskcommCRM#1631 (contribuição de @vgamkt).

- **Motivos de perda com categoria, filtro no quadro e relatório de perdas** Em Configurações › Funis, cada motivo de perda pode ganhar uma categoria
  (Cliente, Concorrência, Mérito, Nós ou Ausência). Os motivos padrão já vêm com
  categoria, então funil sem cadastro também aparece agrupado. O CRM passa a
  guardar em que etapa o negócio estava quando foi perdido, a partir desta
  versão; perdas antigas ficam como "Etapa desconhecida". Na aba Desempenho, o
  gerente vê o novo quadro "Perdas", com os últimos 30 dias por motivo, por
  categoria e por etapa de saída, e o valor separado por moeda. A troca de funil
  não conta como perda. No quadro do funil, com a situação em "Perdidos",
  aparecem os filtros de motivo e de categoria. Porte de
  melgarafael/DeskcommCRM#1717.

- **Proteção opcional "Não fazer afirmação clínica" no agente** Em Segurança, na configuração do agente, há uma nova proteção: "Não fazer
  afirmação clínica". Ligada, ela impede que o assistente envie mensagens que
  digam o que a pessoa tem (diagnóstico), indiquem remédio, pomada ou dose,
  garantam resultado ou digam que uma lesão é câncer. O assistente recebe a
  orientação de reescrever oferecendo consulta; se insistir, a mensagem continua
  barrada e um caso é aberto para a equipe (se o agente tiver casos ligados).
  Não consulta modelo nem tem custo, reconhece português e espanhol, e vem
  DESLIGADA: quem quer, liga em Segurança. Porte de melgarafael/DeskcommCRM#2321
  e #2323 (crédito: `hampikamayuq` e `Tong-bit-art`).

### Corrigido

- **A IA que atribui a conversa a alguém não interrompe o próprio atendimento** Quando o agente atribuía a conversa a uma pessoa da equipe no mesmo turno em
  que passava o atendimento ou mudava a etapa, a atribuição encerrava o próprio
  turno: a mensagem saía, mas o aviso de passagem e a mudança de etapa não
  aconteciam. Agora só o turno que pediu a atribuição continua; Assumir ou
  Transferir feito por uma pessoa segue interrompendo a IA como antes. Porte de
  melgarafael/DeskcommCRM#3953 (migration 0425).

- **O assistente não confirma como condição da clínica um valor ou uma concessão que só o paciente citou** O assistente não confirma como condição da empresa um preço, uma parcela, um
  percentual ou uma concessão (aprovação, liberação, gratuidade, cortesia,
  isenção, brinde) que só aparece no que o paciente escreveu. Valem como
  registro da empresa: as mensagens que ela enviou antes, o prompt do agente, a
  memória da organização, as skills da organização, a tabela de promessa e o que
  o agente consultou no turno (conhecimento, catálogo, pedidos); sob suspeita, o
  sistema ainda busca a frase no conhecimento do agente e lê a conversa inteira.
  Quando barra, o assistente reescreve sem repetir o número ou a palavra e, se
  não achou o registro, oferece confirmar com a equipe. Não exige configuração e
  aparece na lista de Segurança do agente. Porte de melgarafael/DeskcommCRM#3965
  e #3995.

- **O desligamento do worker cabe no prazo que o Docker dá** O prazo que o worker se dá para terminar o que está em andamento (30 s)
  passa a contar a partir do aviso de parada, e o Docker passa a esperar 40 s
  antes de forçar o encerramento (antes eram 10 s, metade do prazo do worker).
  Nenhum passo manual: o novo prazo já vem no `docker-compose.prod.yml`, e quem
  quiser outro valor usa `WORKER_STOP_GRACE_PERIOD` no `.env`.

  Porte de melgarafael/DeskcommCRM#3237.

- **Excluir um contato com negócio aberto no funil pede para fechar o negócio antes** Antes, excluir um contato deixava o card aberto no funil, sem contato e sem
  ninguém a quem ligar. Agora a exclusão é recusada enquanto o contato tiver
  negócio aberto: o aviso diz quantos negócios barram e leva ao funil, para
  fechar ou mover cada um com o motivo real. Nada é fechado automaticamente, então
  nenhuma perda entra nas métricas e nenhuma automação dispara por engano.
  Negócios ganhos ou perdidos não barram.

  Porte de melgarafael/DeskcommCRM#4896.

- **Follow-up de falta confirmada para quando o paciente responde, como a tela mostrava** No gatilho **Falta confirmada pela equipe**, o interruptor "Cancelar se o lead
  responder" aparecia ligado e travado, mas o valor não era gravado: o paciente
  respondia "quero remarcar" e a mensagem seguinte da sequência saía mesmo assim.
  Agora a tela grava o valor, e os fluxos de falta já salvos sem ele também
  passam a parar na primeira resposta, sem precisar abrir nem salvar de novo.
  Quem gravou `cancel_on_reply: false` de propósito (pela API ou importação)
  continua com o que escolheu.

  Porte de melgarafael/DeskcommCRM#3755.

- **O filtro de palavras do agente decide a entrada na conversa, não cada mensagem** Com o campo "Só responder quando a mensagem falar de algo específico"
  preenchido, o filtro valia em cada mensagem: o agente perguntava algo e a
  resposta do paciente, sem nenhuma das palavras, deixava a IA calada no meio da
  conversa. Agora, se o mesmo agente já respondeu neste atendimento, as mensagens
  seguintes passam sem filtro. A primeira mensagem de um atendimento continua
  precisando de uma das palavras. Porte de melgarafael/DeskcommCRM#3240.

- **Abrir a janela de resposta solta na hora o atendimento que estava esperando** Quando o paciente escrevia fora da janela de resposta do canal, o turno da IA
  ficava agendado para a abertura, e isso continua igual. Se a clínica abrisse a
  janela depois, o turno seguia dormindo até o horário antigo, e a mensagem
  seguinte do mesmo paciente entrava junto nele. Agora, ao salvar uma janela que
  já está aberta, os turnos que esperavam rodam na hora; e a mensagem nova que
  chega com a janela aberta acorda o turno adiado, que responde já. Com a janela
  fechada nada muda. Porte de melgarafael/DeskcommCRM#3419.

- **Anonimizar um contato alcança também o que a IA grava logo depois** Se o atendimento da IA estava no meio de uma resposta quando o contato foi
  anonimizado, o registro das ferramentas, a memória e o próximo passo que esse
  turno gravava depois ficavam com o nome da pessoa. Agora essa escrita já é
  gravada anonimizada. Quem volta a falar depois da anonimização (conversa nova)
  não é afetado. Porte de melgarafael/DeskcommCRM#1958.

- **Parar ou atualizar o worker não o mata mais à força aos 5 segundos** Quando a VPS parava o worker (atualização, reinício ou `docker stop`), o
  processo era morto à força uns 5 segundos depois. Se havia uma mensagem
  saindo nesse momento, ela podia chegar ao WhatsApp sem que o worker anotasse
  o envio: aparecia como presa e depois como falha, embora tivesse saído. Agora
  o worker recebe o aviso de parada, não começa trabalho novo e termina o que
  estava em andamento. Nenhuma configuração nova: a atualização leva a correção.

  Porte de melgarafael/DeskcommCRM#2826 (contribuição de @webtecnica).

## [5.32.0] — 2026-11-22

### Adicionado

- **Painel de vendas e registro de venda em qualquer negócio** Nova tela Análise › Vendas (`/app/vendas`): cartões de Vendas, Valor
  vendido, Ticket médio e Conversão, o gráfico do período com atalhos (este
  mês, mês passado…), a lista das vendas e os rankings de negócios ganhos por
  funil, tag e cliente, com filtro por funil e tag.

  Agora dá para registrar uma venda em qualquer negócio, em qualquer etapa do
  card: pelo "+" ao lado do Valor no negócio aberto, pelo "+" no card do funil
  ou na seção Vendas do painel da conversa no Inbox. O mesmo negócio aceita
  várias vendas (recompra); cada uma tem valor, data, tags e observação, e
  conta no painel pela data dela. Com venda registrada, o Valor do negócio
  passa a ser a soma das vendas; apagar a última devolve o valor digitado
  antes. Registrar é para atendente para cima; apagar, para quem registrou ou
  gestor. Anonimizar o contato apaga a observação e as tags das vendas dele.

## [5.31.1] — 2026-11-22

### Corrigido

- **O agendamento de quem veio do anúncio da Meta para o WhatsApp chega à Meta** Quando o paciente veio de um anúncio clique-para-WhatsApp, o aviso de
  agendamento e o de sinal pago saíam com os nomes `Schedule` e
  `CompleteRegistration`, e a Meta recusa esses nomes em conversa
  (código 100, subcódigo 2804066). Nenhum aviso desse caminho chegava.
  Agora o agendamento vai como `QualifiedLead` e o sinal pago como
  `InitiateCheckout`, os dois sem valor, como antes. Quem não tem o clique do
  anúncio segue com os nomes de antes.

## [5.31.0] — 2026-11-22

### Adicionado

- **Mude o tempo de um compromisso puxando a borda do card na agenda** Na visão de dia e de semana, com mouse, trackpad ou caneta, puxe a borda de
  baixo de um compromisso para mudar quanto tempo ele dura. O fim anda de 15 em
  15 minutos e o fim original continua disponível para voltar atrás. Antes de
  gravar, a agenda pergunta e mostra o novo intervalo; o início não muda e não há
  aviso de remarcação. Pelo teclado, `Alt+Shift+↑/↓` faz o mesmo, e `Esc` desfaz
  o ajuste (também no meio do gesto com o mouse). Compromissos já realizados, com
  falta, do Google, bloqueios e fins que já passaram não mudam pela borda. No
  toque, o dedo continua arrastando o card inteiro.

  Porte de melgarafael/DeskcommCRM#5082 e #5110.

### Corrigido

- **O visto azul chega ao cliente nas conexões por QR Code** Depois da resposta do agente ou do atendente, o cliente ficava nos dois tiques
  cinza nas conexões por QR Code (WAHA NOWEB). O pedido de "li a conversa" saía
  sem dizer quais mensagens, e o WAHA sem histórico guardado recusava o pedido.
  Agora a resposta diz ao canal quais mensagens do cliente ela está lendo (as que
  chegaram depois do último envio que saiu, sem reações, até 30) e só do número
  que está sendo respondido. Grupos continuam sem visto.

  Porte de melgarafael/DeskcommCRM#5047.

## [5.30.0] — 2026-11-21

### Alterado

- **Agenda mais limpa, com cor por profissional, e o agendamento diz quem converteu e a origem do lead** A grade da Agenda desenha só as horas das jornadas de atendimento (sem a
  madrugada), com uma linha na meia hora e o horário dentro de cada vaga. O
  bloqueio aparece uma vez só, como faixa "Bloqueado" com cadeado, os nomes e o
  motivo; um feriado de vários profissionais vira uma faixa única. Cada consulta
  tem a cor do profissional, mais forte, e a legenda diz de quem é cada cor.

  No "Novo agendamento": só aparece quem tem procedimento cadastrado; "Marcada
  por" já vem em Mensagem; a janela ficou mais larga; escolhido o paciente, a
  busca some e um X desfaz a escolha. Dois campos novos: "Quem converteu" (alguém
  da equipe ou a IA do atendimento; padrão: quem marca), gravado no agendamento e
  mostrado no detalhe, e "Origem do lead", lida pela mesma regra do funil do
  Marketing — mudar ali grava o "Como chegou" da ficha. Migration 0422 (colunas
  novas em `calendar_appointments`); o `update.sh` reaplica o baseline.

## [5.29.0] — 2026-11-21

### Alterado

- **Novo agendamento mostra só o que é do profissional e confere o paciente** Escolhido o profissional, o "Novo agendamento" lista só os procedimentos
  cadastrados para ele (o grupo "de outros profissionais" saiu) e só as unidades
  da jornada dele — a única já vem escolhida. Profissional sem procedimento ganha
  um aviso que aponta Tipos de agendamento. Ao escolher o paciente, um cartão
  mostra telefone, e-mail, nascimento e idade, CPF mascarado e a última consulta,
  e a busca separa homônimos pela idade. A rota de marcar passou a recusar
  procedimento de outro profissional e unidade fora da jornada. Visual do modal
  refinado (campos, calendário, rodapé), claro e escuro.

## [5.28.3] — 2026-11-21

### Corrigido

- **Clínica nova nasce com o quadro "Agendamentos" e etiquetas de clínica** Toda organização nova nascia com o funil de loja "Pedidos" (Carrinho abandonado,
  Enviado) e etiquetas de loja. Agora nasce com o quadro "Agendamentos" e
  etiquetas de clínica. No onboarding, quem escreveu antes de o quadro ser
  montado vai para a primeira coluna nova, em vez de travar a troca. O "Pedidos"
  que ninguém usou vira "Agendamentos" sozinho; quadro em uso não muda.

## [5.28.2] — 2026-11-21

### Alterado

- **Menu mostra "CRM" e o nome da clínica ao lado da logo** Com logo enviada, o topo do menu mostrava só a imagem, sem dizer que aquele
  sistema é o CRM. Agora aparece "CRM" ao lado da logo e o nome da clínica
  embaixo, como nos outros módulos.

## [5.28.1] — 2026-11-20

### Corrigido

- **Desempenho mostra um funil por vez, só com os cartões abertos agora** O quadro "Funil" de Desempenho juntava as etapas de todos os funis e mostrava
  "Ganho" e "Perdido" sempre zerados. Agora há um seletor de funil (o padrão vem
  primeiro), as etapas de ganho e perda saíram e o título diz "abertos agora".

## [5.28.0] — 2026-11-20

### Alterado

- **Retorno agendado pela IA respeita o horário de envio dos follow-ups** O "Horário de envio" (IA › Follow-ups) passa a valer também para o retorno que a
  IA agenda com o contato, e não só para os fluxos. Fora dos dias e horas marcados,
  o retorno espera e sai na próxima abertura; nunca é descartado. Sem horário
  configurado, nada muda.

## [5.27.0] — 2026-11-20

### Adicionado

- **WhatsApp preso em "Conectando…" é religado, agenda do Google não trava em evento sem duração, e a IA tem teto de respostas por conversa** Três correções trazidas do projeto original:

  - A conexão de WhatsApp que fica presa em "Conectando…" passa a ser religada sozinha (até 3 tentativas, sem pedir o QR de novo), e a Central avisa quando ela não volta. Ajustável por `WHATSAPP_STARTING_PRAZO_MS`, `WHATSAPP_STARTING_INTERVALO_MS` e `WHATSAPP_STARTING_LIMITE`; sem eles valem 5 min, 5 min e 3.
  - Um evento de duração zero no Google Agenda (início igual ao fim) deixa de travar a sincronização para sempre: ele é ignorado. Quando um evento for recusado, a tela diz o dia e a hora dele.
  - A IA para de responder uma conversa que recebeu 50 respostas dela em uma hora e abre um aviso na Central, para a equipe conferir se do outro lado é um robô ou um paciente. Ajustável por `BOT_LOOP_REPLY_CAP` e `BOT_LOOP_REPLY_CAP_WINDOW_MS`.

  Nenhuma ação é necessária: sem as variáveis novas no `.env`, valem os padrões.

### Alterado

- **O quadro do funil abre e arrasta mais rápido em funis com muitos negócios** Arrastar um card não recarrega mais o funil inteiro: a tela usa a resposta do
  servidor para aquele card. As colunas de ganho e de perda mostram os negócios
  de 50 em 50, com o botão "Mostrar mais" no fim; o contador e o total continuam
  contando todos. Marcar ou mover um card redesenha só aquele card. Nenhuma ação
  é necessária na atualização.

### Corrigido

- **Seis correções trazidas do projeto original** - A reação com emoji do paciente não faz mais a IA deixar de responder ao texto que veio antes.
  - Mensagem agendada continua agendada quando o sistema não consegue ler o estado da conexão, em vez de ser cancelada.
  - Quando a fila de remoção de mídias (LGPD) não pode ser lida, o agendador registra a rodada como falha, e não como sucesso vazio.
  - No WhatsApp oficial, a resposta que cita uma mensagem chega citando.
  - A nota de voz gravada no Chrome do celular não é mais recusada pelo número oficial.
  - O painel passa a exigir HTTPS (HSTS) e a recusar ser embutido em outro site também pela CSP.

## [5.26.5] — 2026-11-20

### Corrigido

- **Caixa de entrada carrega mais rápido** A permissão de ver cada conversa passa a ser calculada uma vez por consulta, não
  uma vez por conversa. A lista e os contadores do inbox deixam de ficar mais lentos
  à medida que as conversas se acumulam. Quem vê o quê não muda.

- **Tela de chaves de integração carrega de verdade** A limpeza das chaves temporárias da IA, que entrou na 5.26.2, estourava o tempo
  do banco e não apagava nada. Um índice novo faz ela concluir, e a tela de chaves
  volta a carregar.

## [5.26.4] — 2026-11-20

### Corrigido

- **Tela de chaves de integração carrega de verdade** A limpeza das chaves temporárias da IA, que entrou na 5.26.2, estourava o tempo
  do banco e não apagava nada. Um índice novo faz ela concluir, e a tela de chaves
  volta a carregar.

## [5.26.3] — 2026-11-19

### Corrigido

- **A IA para de responder a robô que só devolve menu** Quando o outro lado manda a segunda mensagem com cara de menu automático em 30 minutos
  ("selecione uma das opções", "opção inválida", lista "1 - … 2 - …"), a IA para de responder
  naquela conversa, sem avisar o contato, e abre aviso na Central. Uma lista numerada escrita
  uma vez por paciente não dispara. Se for uma pessoa, a equipe devolve a conversa à IA.

## [5.26.2] — 2026-11-19

### Corrigido

- **Tela de chaves de integração volta a carregar** Cada execução da IA cria uma chave temporária de 5 minutos, e elas nunca eram apagadas. Com
  milhares acumuladas, a tela Chaves de integração passava de 18 segundos e mostrava "Não foi
  possível carregar as chaves". Agora as temporárias vencidas há mais de um dia são apagadas na
  próxima execução da IA da organização.

## [5.26.1] — 2026-11-19

### Alterado

- **Seções da tela do agente começam abertas** Na Configuração do agente, todas as sanfonas começam abertas, também na edição. Fechar uma seção
  continua sendo escolha de quem está mexendo.

## [5.26.0] — 2026-11-19

### Adicionado

- **Vendido do Financeiro por anúncio no resumo do Marketing** Com o Financeiro ligado, o resumo que o painel Marketing lê passa a trazer, para cada anúncio da Meta,
  o valor vendido no período e quantos pacientes daquele anúncio compraram. É o que permite mostrar o
  ROAS de cada vídeo. Sem o Financeiro, o resumo continua como antes.

## [5.25.0] — 2026-11-19

### Alterado

- **Conversas mais seguras de usar e mais fáceis de ler** - Os atalhos de uma letra que agiam sozinhos (a, e, j, k) saíram; ao abrir uma conversa o cursor já está no campo.
  - Abrir uma conversa de outra pessoa só para conferir não a marca como lida; sem responsável, quem abrir marca. Com a aba escondida, nada é marcado.
  - Painel do contato: "Marcar consulta" é o botão do topo e "Pedidos recentes" saiu.
  - "Lembrar" diz a hora e confirma; "Liberar" virou "Deixar com o automático".
  - A sugestão da IA mostra as ações em português e pede "O que melhorar".
  - No celular, botões com 44 px e "Sugerir resposta" dentro do "+"; na Fila o tempo aparece uma vez só.

- **Tela do agente de IA mais clara** A tela do agente mostra o nome, a situação e "← Agentes" acima das abas. A Configuração virou uma
  coluna só, em sanfonas: na edição, o que se mexe pouco começa fechado. O selo de risco das ações
  fica discreto e só ganha cor forte quando a ação está ligada. O custo aparece em US$, o comparar
  do Histórico usa os nomes da tela (e passa a mostrar materiais, funis e horário), e saíram termos
  em inglês como dry-run, tokens, steps e revert. Botões pequenos ganharam 44 px no toque.

- **Menu e busca — atalhos do dia no menu recolhido e busca de contatos e conversas** O menu recolhido mostra direto Início, Agenda, Conversas, Contatos e Central de avisos. "Inbox"
  passa a se chamar "Conversas" e "Alertas", "Central de avisos", como nas telas. A busca (⌘K) acha
  também contatos e conversas pelo nome ou telefone, respeitando organização e papel; as setas rolam
  a lista, a linha escolhida fica legível e escolher fecha a gaveta do celular. Campanhas só aparece
  para gerente. A página de Configurações não mostra mais Nuvemshop nem Plano e cobrança. Nova
  variável opcional `ESCONDER_ATUALIZAR_AGORA=true` esconde o botão "Atualizar agora" (vazia, nada muda).

### Corrigido

- **Produtos da Precificação travados e Respostas rápidas melhores no celular** Em Produtos, item que vem da Precificação não deixa mais mudar código, nome, categoria, preço, custo nem desativar: altere na Precificação (antes dizia "salvo" e a sincronização desfazia). A lista mostra "Da Precificação" no lugar do código técnico e as ações ficam num menu "⋯". Editar um produto desativado não o reativa mais. Em Respostas rápidas, a alça de arrastar e o "X" da imagem ficaram maiores no toque, e o formulário fala "Textos prontos", com exemplo "paciente".

- **Início, Tarefas e Radar mais claros** No Início, recepção e gerência veem a agenda do dia da clínica inteira (a profissional segue vendo
  só a dela), o compromisso abre direto, as seções recolhem e lembram o que ficou aberto, os plurais
  seguem o número e o quadro Sistema diz qual serviço caiu. Em Tarefas, apagar desarma sozinho, erro
  aparece na linha, concluídas vêm das mais recentes, reabrir uma tarefa vencida avisa do efeito no
  bônus e o calendário funciona com teclado e para quem só lê. O Radar diz "mostrando N de total",
  busca mais e cada demanda sem próximo passo abre o contato.

- **Central de avisos, sino e notificações mais certos** A Central mostra só os avisos: o "Lembrete de caso parado" foi para Configurações › Distribuição
  de atendimento. A lista diz "Mostrando 50 de 144" com "Ver mais", e "Marcar todos resolvidos"
  confirma com a contagem. O sino conta só os avisos de quem está logado, como o Início. Em
  Notificações, o aviso do sistema só aparece ligado com a permissão do navegador, a tela não dá mais
  erro ao abrir, diz que as escolhas valem neste aparelho, tirou a coluna de e-mail e fala português;
  o passo a passo do servidor fica recolhido para quem administra. Quem ganha, perde ou assume um
  lead não é mais avisado da própria ação; com a aba em foco sai só o aviso na tela; conversa do
  atendimento automático não avisa a equipe; e "Abrir conversa" não recarrega o sistema.

- **Avisos seguem o tema escuro e a marca; cores fixas viram tokens** Os avisos (toasts) passam a seguir o tema escuro e as cores da marca, e os de erro não mostram mais
  "ID: <código>": o código fica recolhido em "Detalhes técnicos". As últimas cores fixas (painel da
  plataforma, faixas de aviso) passam a usar os tokens de aviso, perigo e sucesso.

- **Abas, interruptores, campos e nomes de papel mais consistentes** No celular, a fila de abas que não cabe começa na primeira aba em vez de cortar o começo. Os interruptores ganharam área de toque de 44 px, sem mudar o desenho. O texto de exemplo dos campos ficou mais legível. O menu mostra o papel com o mesmo nome da Equipe ("Atendente" no lugar de "Colaborador"). O lembrete de caso parado usa a lista do sistema, que o Safari desenha igual.

## [5.24.0] — 2026-11-19

### Adicionado

- **Dados de cadastro ditos ao assistente podem entrar sozinhos na ficha vazia** Nova opção em Configurações › Distribuição de atendimento, ao lado da do telefone: quando o
  cliente diz ao assistente o nome completo, o CPF, o e-mail, a data de nascimento ou o endereço, o
  dado é gravado na hora se aquele campo da ficha estiver vazio, e aparece na linha do tempo do
  contato. O que já está preenchido nunca é trocado: continua como sugestão para alguém conferir.
  Vem desligada; quem não ligar não vê mudança nenhuma.

### Alterado

- **Ficha do paciente com "Marcar consulta" e as consultas no topo** A ficha do paciente mostra as próximas e as últimas consultas logo no topo, e a ação principal é
  "Marcar consulta" (abre a Agenda com o paciente já escolhido). "Conversar" fica ao lado; Editar,
  Juntar, Sempre humano, Reiniciar teste e Ocultar do Inbox foram para "Mais". A ficha fala português
  ("Linha do tempo", "E-mail", origem legível) e mostra as etiquetas num lugar só. A nota da linha do
  tempo mostra 3 linhas com "Ver mais". No Financeiro do contato, propostas mostram "vale até", vendas
  "Vendida em", proposta enviada e vencida aparece "Vencida", venda atrasada fica em destaque e
  "Atualizar" não apaga o quadro. Na lista de Contatos, o celular vê cartões em vez de tabela, a linha
  inteira abre a ficha, os botões têm 44 px no toque e o telefone aparece como "(27) 99981-0001" (também
  no painel do inbox). No funil, limpar o filtro não traz de volta cartões desmarcados, a caixa de
  seleção tem 44 px no toque e os avisos não dizem mais "lead" nem "pipeline".

### Corrigido

- **Bônus da equipe — meta vazia não paga, mês do placar e campos no Safari** Critério sem meta deixa de contar como meta batida (meta alta 0 nunca paga). O placar mostra o mês
  e tem setas para os anteriores. O mês da meta vira lista (funciona no Safari), valores aceitam
  "1.500,00", trocar de aba não apaga a configuração, feriados por calendário, e os stories mostram
  o número que um novo lançamento substitui. No iPhone, botão "Ligar" maior e placar em cartões.

- **IA mais segura em Casos, Conhecimento, Follow-ups e Roteador** Casos: lista em cima e caso na largura toda; o texto de um caso não vai mais
  para o paciente de outro. Conhecimento: arquivar pede confirmação dizendo quem
  deixa de consultar, e agora dá para desarquivar; a edição da FAQ não abre vazia
  se a leitura falhar. Follow-ups: Publicar, Desativar, Voltar à versão anterior e
  Excluir bloco pedem confirmação; sair sem salvar pergunta antes; textos sem
  jargão. Roteador: o interruptor grava na hora (com confirmação). Perguntas
  frequentes: o interruptor grava na hora e o rigor virou "mais solto / mais
  rígido". Uso de IA mostra erro com "Tentar de novo". Cartão do Jev escondido.

- **Configurações gerais pedem confirmação antes do que não tem volta e salvam do mesmo jeito** Revogar uma chave de integração, desconectar a Meta Ads, excluir um funil de vez e salvar um número
  sem responsáveis agora pedem confirmação. Os interruptores de Conversões, da pausa da IA e da limpeza
  de mídia salvam no toque; o texto em edição mostra "Há mudanças não salvas". Distribuição e
  Conversões vêm em sanfonas fechadas. A janela da chave nova só fecha em "Já copiei", e a lista mostra
  o último uso. Também: digitar a chave de um campo do lead não perde mais o foco, dois Enter não criam
  duas etapas, fuso aparece como "Brasília", Perfil e Organização ficam em uma coluna no celular, e a
  hora dos avisos de conversão sai no fuso da clínica.

- **"Webhooks" vira "Formulários e automações", e o lead de teste não dispara nada** A tela "Webhooks" passa a se chamar "Formulários e automações" no menu e no título (o endereço
  continua o mesmo). "Enviar lead de teste" cria o lead com a etiqueta "teste" e sem disparar
  automação nem mensagem. O interruptor "Fonte ativa" segue o que o servidor gravou; com a assinatura
  ligada, o formulário pronto some e ligar a assinatura avisa antes. Formulário sem página de
  agradecimento mostra uma página simples em vez de código. A condição "etapa" das automações mostra
  as etapas de todos os funis, os erros ao salvar dizem o campo em português, a Atividade ganhou
  "Carregar mais" e a tela ficou acessível pelo teclado.

- **Conexões do WhatsApp avisam o que antes ficava calado** Fechar o QR de um número novo sem escanear pergunta "Cancelar esta conexão?" e apaga o pendente,
  em vez de deixá-lo na lista acendendo a faixa vermelha. Celular já ligado em outro número e
  verificação de saúde que falha agora avisam. "Gerar novo QR" virou "Desconectar e gerar novo QR",
  com aviso. Quando uma aba não carrega (API Oficial, Provedor parceiro, Instagram, Templates),
  aparece o erro com "Tentar de novo". Estados e nomes técnicos foram traduzidos, e os nomes das
  variáveis do servidor só aparecem para quem administra a instalação. Na API Oficial já conectada,
  o recebimento e a troca de credencial ficam em sanfonas fechadas, com os IDs preenchidos. No
  "Teto diário", vazio mantém o teto atual, e isso está escrito.

- **Tipos de agendamento mostram a duração do serviço e a lista vem primeiro** Tipo ligado a serviço do catálogo mostra "dura X min (do serviço Y)" e avisa quando o serviço não tem duração; o Editar agora troca serviço, sala, categoria, local e chave de simultaneidade. A lista de tipos fica no topo e os outros blocos em sanfonas fechadas. O segundo tipo criado na mesma visita também nasce com responsável. Em "Dias fora da rotina", um dia aberto mostra "Cancelar abertura" com confirmação, e uma repetição que falha no meio não duplica ao tentar de novo. Unidades e salas ganham Renomear e Desativar, rótulos nos campos e atualização sem recarregar a página.

- **Agenda no celular rola com o dedo e abre com um aviso só** No celular, deslizar o dedo sobre uma consulta rola a agenda; para arrastar, segure a consulta um
  instante. Ao abrir, a agenda mostra um aviso só quando os horários não carregam (sem o aviso vermelho
  com "ID"), com "Configurar horários" para quem marca. O cartão do Google sem credenciais aparece só
  para quem administra, recolhido. "Próximos" quebra em duas linhas no celular, "Semana" sai do celular
  (lá a grade mostra um dia), o filtro de profissionais mostra os nomes (até 5) sem sobrepor, e os
  botões de visão e de procedimento têm 44 px no toque. Arrastar a consulta de outra agenda oferece
  "Remarcar" na própria recusa, e a janela de horas não pula ao trocar o filtro de pessoas.

- **LGPD — pedido concluído para o relógio, nome do titular e filtro de prazo certo** Pedido concluído não aparece mais "Vencido": a lista mostra "Concluído em dd/mm" e a linha do
  tempo para. O pedido mostra de quem é, e apagar dados pede a mesma confirmação da ficha
  (justificativa + digitar ANONIMIZAR). Depois de aprovar, a tela se atualiza sozinha e o erro diz o
  motivo. O filtro de prazo e o aviso do topo contam todos os pedidos abertos, não só a página.
  Textos simples ("Prazo", "Situação", "Apagar dados do paciente"), cores do tema e cartões no celular.

- **Relatórios e Histórico de alterações mais fáceis de ler** O Histórico de alterações mostra o nome de quem fez e uma frase ("Ana criou um negócio"), com
  filtros por lista (Quem, O quê) e "Exportar CSV" que avisa quando falha. Tempo e porcentagem saem
  iguais em todos os relatórios ("2 h 5 min", "60,0%"), sem jargão ("assistente (IA)" e
  "atendente", nomes de colunas da Meta em português com a sigla ao lado). Meta Ads conta "ontem"
  no fuso da clínica e mostra datas em dd/mm/aaaa. Atividades escreve o número de cada dia no
  gráfico, os erros têm "Tentar de novo" e o Painel do funil fica em duas colunas no celular, com a
  explicação de cada número recolhida.

- **Convite da equipe vale 7 dias e diz a verdade sobre o e-mail** O convite passou a valer 7 dias (eram 24 horas). Quem abre o convite logado com outra conta
  agora consegue sair e volta direto para o convite depois do login (antes caía numa página que não
  existia). O convite mostra o papel em português e o nome da empresa. Convite vencido não oferece
  mais "Copiar link" de um link morto: "Reenviar" renova o prazo e avisa se o e-mail saiu ou se é
  preciso copiar o link. A tela de convidar ficou em uma coluna, com botão "Copiar link", aponta qual
  e-mail está errado antes de enviar e não mostra aviso verde quando nada saiu. No celular, as
  tabelas de membros e convites mostram só o essencial, com o menu de ações à vista. Em
  Atendimento, "Editar horário" tem tamanho de botão e os campos de distribuição usam nomes simples.

- **Assistente da clínica nova e login com o EvaLink** O assistente de primeiro acesso conclui sozinho ao fim do último passo, e quem é da equipe não cai
  mais nele enquanto o dono termina. Os erros viram frases simples, os "Pular" avisam quando falham,
  os passos feitos viram links para voltar e o assistente ganhou "Sair". Com o EvaLink ligado, o
  login por senha fica recolhido em "Entrar com senha", embaixo do botão do EvaLink
  (`EVALINK_SENHA_ABERTA=1` deixa aberto).

## [5.23.0] — 2026-11-19

### Adicionado

- **Campo "Como chegou" na ficha do contato** A ficha do contato (Editar) ganhou o campo "Como chegou": Anúncio Meta, Anúncio Google, Indicação
  ou Orgânico. O funil por origem do Marketing usa essa escolha quando o contato não tem a marca
  automática do anúncio, e ela vale acima das etiquetas do lead.

## [5.22.1] — 2026-11-18

### Alterado

- **Mensagem enviada fora do CRM agora diz "WhatsApp (fora do CRM)"** No Inbox, a resposta digitada direto no WhatsApp (celular ou WhatsApp Web) aparecia com o rótulo
  "Celular", que confundia quem respondia pelo computador e parecia mensagem da IA. O rótulo passa a
  ser "WhatsApp (fora do CRM)". Nada muda no comportamento: a IA continua pausando nessa conversa.

## [5.22.0] — 2026-11-18

### Adicionado

- **Etiquetas Meta e Google corrigem a origem no Marketing** No funil por origem do Marketing, um lead sem a marca automática do anúncio conta como Meta ou
  Google quando tem a etiqueta "Meta" ou "Google" (ou "Anúncio Meta"/"Anúncio Google"). A recepção
  usa isso para quem disse que veio do anúncio; as vendas dele passam para aquele canal no CAC e ROAS.

## [5.21.0] — 2026-11-18

### Alterado

- **No Inbox, o painel do contato começa fechado** O painel da direita (demandas, tarefas, negócio, contato, etiquetas e memória)
  agora começa fechado, e a conversa ganha a largura. Para abrir, clique no trilho
  "Contato" à direita; quem abre fica com o painel aberto das próximas vezes, e
  quem fecha volta a vê-lo fechado. As ações da conversa continuam no "⋯" do
  cabeçalho.

  Fechado, o painel não lê mais a ficha do contato por trás: a auditoria só
  registra a abertura da ficha quando alguém de fato a abre.

### Corrigido

- **O editor do agente de IA não perde mais o que foi escrito** Trocar de aba (por exemplo, para o Teste) apagava sem aviso o prompt que ainda
  não tinha sido salvo, e o Teste rodava a versão salva como se fosse o texto da
  tela. Agora a Configuração guarda o texto, e Teste, Propostas e Histórico avisam
  quando há mudança não salva em vez de agir por cima dela. Sair da tela com
  mudança não salva (fechar a aba ou clicar num link do menu) pergunta antes.

  "Aplicar como versão nova" pergunta antes, mostrando o trecho que entra no ar, e
  a tela passa a mostrar a versão nova (salvar depois não desfaz mais a
  melhoria). "Pausar" e a troca entre Automático e Assistido também pedem
  confirmação, dizendo o que muda para os pacientes. "Reverter" avisa quando tira
  do editor um rascunho em andamento, e esse rascunho abre de novo pelo Histórico.

  Também: número fora da faixa nos freios mostra a faixa certa embaixo do campo;
  "Publicar" lista o que muda pelo conteúdo, com materiais, funis e horário;
  "Novo agente" mostra os materiais e funis que já existem; o agente legado
  conclui a configuração no editor, com as instruções dele; gestor vê por que não
  pode editar; a lista de agentes muda logo depois de pausar, renomear, duplicar
  ou arquivar, e o diálogo aberto pelo menu da lista não deixa mais a página sem
  clique; Execuções sem aviso duplo, com a situação em português e "Ver mais"; e
  a tela do agente não baixa mais o texto inteiro de todas as versões.

- **Sessão, entrada e casca do app — sair só deste aparelho, faixa do WhatsApp ao vivo e barra de cima escondida** Correções da auditoria de 17/11 (lotes 4 e 5) e a barra de cima escondida:

  - Quando a sessão termina no meio do uso, a tela leva ao login e, depois de entrar, volta para onde a pessoa estava. Antes cada ação mostrava "Auth required." em inglês.
  - "Sair" encerra só este aparelho. "Sair de todos os dispositivos" continua em Configurações › Segurança.
  - Com o EvaLink ligado, o login por senha fica como porta da administração (sem cursor no e-mail, botão secundário) e a recusa lembra o botão do EvaLink. "Criar conta" some quando o cadastro é só por convite ou o EvaLink está ligado. Quem entra pelo EvaLink volta à tela de onde veio.
  - E-mail não confirmado e servidor de login fora do ar têm mensagem própria e não gastam tentativa.
  - O link de troca de senha só troca a senha da conta do link e mostra o e-mail dela; link vencido num navegador com outra pessoa logada é recusado.
  - Código de 6 dígitos preenchido automaticamente (Senhas do iPhone/Mac) entra inteiro. "Baixar .txt" dos códigos de recuperação funciona no Safari.
  - Conta suspensa, primeiro acesso e a janela obrigatória de duas etapas ganharam "Sair"; a conta suspensa oferece as outras organizações.
  - A faixa "WhatsApp desconectado" aparece e some sozinha (a cada 30 s), ocupa uma linha, e não aparece mais para número que nunca foi pareado.
  - "Tentar de novo" nas telas de erro busca de novo. Trocar de organização numa aba recarrega as outras. Ícone neutro no seletor de organização, barrinha de carregamento não trava em links de baixar arquivo, e lupa de busca no topo do celular.
  - A barra de cima (organização, avisos, idioma e tema) fica escondida e aparece ao levar o mouse ao alto da tela, pelo Tab, ou pela alça no celular e no iPad. A faixa de WhatsApp desconectado continua sempre visível.

- **Campanhas mantêm o público ao editar e explicam o envio** Salvar a edição de um rascunho apagava do público o critério "com negócio no funil / na etapa", e a
  campanha podia sair para muito mais gente. A edição agora mostra esses campos e o servidor só troca
  o que foi enviado.

  Também nas campanhas:

  - "Voltar para rascunho" depois de preparar a lista, para corrigir o texto ou o público.
  - Duplicar abre a cópia, com funil, etapa, agente e números do rodízio, e a cópia não fala de novo
    com quem já recebeu a original ("N pessoas que já receberam a original ficam de fora").
  - O envio de teste só lista contatos depois da busca e pede confirmação com o nome.
  - A campanha nova já vem com o ritmo padrão da organização; hora de envio sem a de parada é avisada
    na tela.
  - Enviadas, entregues e respostas certas acima de 1.000 pessoas; a lista anda durante o envio.
  - Fora do horário aparece "Aguardando o horário de envio" com a hora de volta.
  - Etiquetas escolhidas das que os contatos têm, textos salvos na hora de escrever e prévia da
    mensagem com nome de exemplo.

- **Inbox — mensagem certa para o paciente certo, e cara de WhatsApp** O texto digitado, o áudio em gravação e o modelo da janela de 24 h não passam mais para a próxima
  conversa aberta: cada conversa guarda o seu rascunho. Ao abrir uma conversa o cursor vai para o
  campo; os atalhos de uma letra (a, e, r, j, k) só valem com o cursor na lista, e a confirmação de
  fechar começa no "Cancelar". Também: a conversa que sai da aba não pisca, só vira lida com a aba à
  vista, o lote limpa a seleção e pergunta antes de fechar ou arquivar, encaminhar mostra o telefone e
  pede confirmação, agendar limpa o campo, o áudio mostra o envio e guarda a gravação se falhar, sem
  internet aparece um aviso só, a lista não pula sob o mouse, e "Nota interna" fica sempre à vista.

  O cabeçalho da conversa e a linha da lista ficaram como no WhatsApp: foto, nome, número (e, na
  lista, hora, prévia e não lidas). Nenhuma ação sumiu: Assumir, Transferir, Lembrar, Fechar e as
  demais moram no menu "⋯" da conversa, com a situação (quem responde, estado, janela) no alto dele.

## [5.20.1] — 2026-11-18

### Corrigido

- **Vendido por origem não some com contato de id antigo** O funil por origem do Marketing deixava de trazer o vendido do período inteiro quando algum contato
  tinha id fora do formato que o Financeiro aceita (contatos antigos). Agora esses poucos ficam fora
  da soma e o resto aparece normalmente.

## [5.20.0] — 2026-11-17

### Adicionado

- **Vendido por origem no funil do Marketing** Com o Financeiro ligado, a integração do Marketing (`/api/v1/integrations/marketing/funil-por-origem`)
  passa a devolver, em cada origem, `vendido_cents` (o vendido no período, parcelado inclusive) e
  `compradores` (contatos com venda no período), lidos do Financeiro pelos contatos do funil. O painel
  de anúncios usa isso para mostrar CAC e ROAS por canal. Sem o Financeiro, os campos não vêm.

## [5.19.2] — 2026-11-17

### Corrigido

- **Follow-up de silêncio não manda mais mensagem para conversa antiga** Publicar um fluxo de silêncio, ativá-lo ou abrir o acesso da IA ao canal não inscreve mais conversas que já
  estavam paradas antes disso: só conta o silêncio que começou depois de o fluxo valer para aquela conversa.
  Como segunda trava, ninguém calado há mais que o limiar do fluxo + 24 horas é inscrito (ajustável em
  `FOLLOWUP_SILENCIO_ATRASO_MAXIMO_HORAS`, sem precisar editar o `.env`). Quem já roda não precisa fazer nada.

## [5.19.1] — 2026-11-17

### Corrigido

- **Agenda remarca na agenda certa e se atualiza sozinha** Remarcar passou a oferecer os horários do procedimento e do profissional do
  próprio compromisso, e não os do tipo escolhido na grade; arrastar um
  compromisso de outra agenda para a grade é recusado com o motivo. A grade se
  atualiza sem recarregar quando a IA ou um colega marca, remarca ou cancela, e a
  linha do agora, os horários passados e o botão Hoje acompanham o relógio.

  Também: "Ver na agenda" não deixa o horário antigo pronto na remarcação
  seguinte; o Confirmar da remarcação trava durante o envio; cancelar pelo
  detalhe pede o mínimo de 3 letras e só trata como conflito a resposta 409;
  bloqueio acima de 62 dias é recusado com aviso em vez de gravar só o começo; a
  marcação diz quando falta escolher "Marcada por"; o histórico mostra o
  procedimento; e a grade cresce para mostrar compromissos antes das 07:00 e
  depois das 22:00.

- **Funil — arrastar pelo nome, "Salvar e iniciar conversa" e seleção em lote** Correções no quadro do funil (auditoria de 16/11, lote L3):

  - "Salvar e iniciar conversa" volta a abrir a conversa depois de criar o negócio.
  - O cartão agora arrasta também quando é pego pelo nome (antes abria o dossiê).
  - Cancelar um menu ou diálogo com Esc não apaga mais a seleção em lote.
  - A seleção em lote só leva os cartões que o filtro deixa na tela.
  - A busca acompanha "Limpar filtros" e o voltar do navegador, e trocar a Situação logo depois de digitar não é mais desfeito.
  - Arrastar entre dois cartões com a mesma posição não é mais cancelado em silêncio: o cartão fica logo depois deles e a tela avisa.
  - A barra de rolagem do quadro não cai mais abaixo da tela quando há faixa de aviso no topo.
  - No iPhone e no iPad as caixas de seleção do cartão e da etapa aparecem sem precisar de mouse.
  - Cartão mais limpo (título alinhado, sem repetir a etapa), filtros com a mesma altura, busca "por nome", e o botão de criar usa o vocabulário do funil (ex.: "Adicionar paciente").

- **O dossiê do negócio não desfaz mais o que a IA ou um colega gravou** Salvar o dossiê de um negócio aberto há algum tempo devolvia ao valor antigo o
  que a IA ou um colega tinha gravado nesse meio-tempo. Agora o dossiê acompanha o
  negócio ao vivo e o Salvar grava só os campos que você mudou; as etiquetas do
  negócio usam o mesmo seletor dos contatos. Na ficha do contato, apagar e-mail,
  telefone, nascimento ou nome passa a funcionar; o Esc no campo de etiqueta limpa
  só o texto; o filtro de etiquetas oferece todas as etiquetas da organização; o
  "Juntar" dos duplicados só aparece para quem pode juntar; e o erro ao abrir a
  ficha ganhou o botão "Tentar de novo".

## [5.19.0] — 2026-11-17

### Adicionado

- **Comparecimentos no funil por origem** A integração do Marketing (`/api/v1/integrations/marketing/funil-por-origem`) passa a devolver
  `comparecimentos` em cada origem, com a mesma régua do resumo do Início (consultas concluídas pela
  data da consulta). O cartão "Compareceram" do painel de anúncios deixa de mostrar "—".

### Alterado

- **Conversas com visual de app de mensagem** A tela de Conversas ganhou o desenho de um app de mensagem: na lista, foto maior, linhas sem borda,
  hora e bolinha de não lidas na cor da marca e abas em pílula; na conversa, fundo com um desenho
  suave nosso, balões com ponta, separador de dia centralizado e campo de digitar arredondado. As
  cores seguem a marca da instalação e funcionam nos temas claro e escuro. Quem já tinha escolhido
  outra aparência da conversa continua com a sua; nada muda em dados, envio ou atribuição.

### Corrigido

- **Next.js atualizado para 16.4.6 (correção de segurança)** O Next.js passou da 16.4.2 para a 16.4.6. A 16.4.2 tinha uma falha conhecida (GHSA-mfr8-8qww-v76h / CVE-2026-119790) que podia vazar dados guardados em cache entre parâmetros de rota, e o `next build` já recusava compilar com ela. Nada muda na tela nem no `.env`.

## [5.18.0] — 2026-11-16

### Adicionado

- **Várias instalações no mesmo servidor, atrás de uma portaria** Novo valor `REVERSE_PROXY=portaria`, para servidor que recebe mais de uma instalação. Uma portaria (nginx
  L4) fica com as portas 80 e 443 e repassa cada conexão, ainda cifrada e com o IP de quem visita, ao Caddy
  da instalação certa. Quem não usa o modo não muda nada: o padrão continua `caddy`.

### Corrigido

- **A dica "Suba com" do diagnóstico leva o arquivo do proxy desta instalação** Quando não achava o worker, o `diagnostico.sh` sugeria subir a stack só com o `docker-compose.prod.yml`. Numa
  instalação com Traefik, Nginx Proxy Manager ou portaria, seguir a dica recriava o Caddy pedindo as portas 80 e
  443 e tirava o site do ar. Agora a dica lê o `REVERSE_PROXY` do `.env` e inclui o arquivo do modo.

## [5.17.1] — 2026-11-16

### Corrigido

- **Sinal fora do padrão não esconde o quadro Financeiro do contato** Se o Financeiro mandar um sinal com situação desconhecida, mais de 100 sinais ou uma data com hora, o quadro do contato continua aparecendo: o sinal inválido fica de fora, a lista é cortada em 100 e a data aparece certa (ou como veio, nunca "Invalid Date").

## [5.17.0] — 2026-11-16

### Adicionado

- **Sinais do paciente no quadro Financeiro do contato** Na ficha do contato, o quadro "Propostas, vendas e pagamentos" ganha a lista "Sinais": data, situação (em aberto, usado numa venda, retido ou estornado) e valor de cada sinal registrado no Financeiro. O sinal entra no faturamento no dia em que o paciente paga.

  Precisa do Financeiro com a migration 0087 (eva-financeiro#94). Com um Financeiro mais antigo a lista fica vazia, sem erro. Sem migration no CRM e sem nada a fazer à mão.

## [5.16.1] — 2026-11-16

### Corrigido

- **O agente não responde duas vezes quando o cliente manda a segunda mensagem no mesmo segundo do envio** Quando o cliente mandava uma segunda mensagem bem no instante em que o agente começava a responder à primeira, a resposta desatualizada saía e a segunda mensagem ganhava outra resposta, às vezes com um novo cumprimento. Agora, antes de enviar, o agente espera alguns segundos a mensagem nova terminar de ser registrada e responde às duas de uma vez.

  A espera tem teto (`RESPOSTA_OBSOLETA_ESPERA_INGESTAO_MS`, padrão 5000 ms; 0 desliga) e não exige nada à mão na atualização.

## [5.16.0] — 2026-11-16

### Adicionado

- **Bônus da equipe por comparecimento, com o canal da marcação na Agenda** Ao marcar uma consulta pela Agenda, a atendente escolhe se ela foi marcada por "Mensagem" ou por "Ligação". Dá para corrigir depois, no detalhe do compromisso. Consultas marcadas pela IA não pedem nada.

  No Bônus da equipe há um bloco novo, "Comparecimentos (por pessoa)": um valor por consulta em que o paciente veio (um para mensagem, outro para ligação) e faixas do mês que se acumulam (por exemplo, ao chegar a 10, 15 e 20). Tudo começa zerado até a organização preencher. O placar da equipe e o "Meu bônus" mostram, por pessoa, quantos vieram por mensagem e por ligação, o valor, a faixa atingida e quanto falta para a próxima. Consultas antigas, sem canal, contam como mensagem.

  A atualização aplica a migration 0417 (coluna do canal da marcação) pelo baseline, sem nada a fazer à mão.

## [5.15.0] — 2026-11-16

### Adicionado

- **Mensagem agendada na conversa, origem do Google Ads na ficha, fechamentos na grade da Agenda e citação que leva à original** Na conversa, dá para agendar uma mensagem de texto para dia e hora marcados (botão ao lado do Enviar ou "Mensagens agendadas" no "+"). Ela sai uma vez, no horário; dá para editar ou cancelar enquanto não saiu, e o Relatório mostra se foi enviada. Se o WhatsApp estiver desconectado na hora, ela espera reconectar ou é cancelada, como você escolher.

  Quem chega por anúncio do Google Ads passa a ter campanha, grupo de anúncios, anúncio, palavra-chave e conta na ficha do contato e no negócio, lidos da página de destino do clique. A ação "Adicionar etiqueta" das automações pode transformar esses campos em etiquetas.

  O que foi fechado em "Dias fora da rotina" aparece na própria Agenda, como faixa cinza "Fechado" com o motivo; na lista, a faixa parcial diz "fechado nessas horas".

  No Inbox, tocar no trecho citado acima de uma resposta leva até a mensagem original e a destaca.

  A atualização aplica a migration 0416 (tabela das mensagens agendadas) pelo baseline, sem nada a fazer à mão.

  Portado do projeto original (DeskcommCRM, PRs #4131 de @DIOGRO83, #4631 de @SerusoNakamoto, #3888 de @jmpo e #4583 de @webtecnica).

## [5.14.7] — 2026-11-15

### Corrigido

- **Compromisso encerrado ou em agenda do Google que sumiu para de voltar à fila a cada cinco minutos** Compromissos que já aconteceram (compareceu, faltou ou cancelado no passado) voltavam à fila do Google a cada cinco minutos, para sempre, gastando uma leitura no Google sem mudar nada. Agora a fila só leva o que ainda pode mudar lá.

  Quando a agenda do Google de destino some da conta, o compromisso para de tentar e mostra o motivo certo ("A agenda de destino não aparece mais na conta Google…") em vez de "O compromisso mudou". Ele volta sozinho quando a agenda reaparece, ou pelo botão "Atualizar lista e sincronização".

  Portado do projeto original (DeskcommCRM, PRs #4453 e #4514 de @webtecnica).

- **Documento enviado pelo Inbox chega ao paciente com o nome original** O arquivo anexado no Inbox chegava ao WhatsApp do paciente com um nome interno (`out-<código>.pdf`). Agora vai com o nome que o arquivo tinha no computador, e o balão da conversa mostra o mesmo nome.

  Portado do projeto original (DeskcommCRM, PR #4484 de @webtecnica).

- **Busca na conversa e no seletor de etiquetas ignora acento** Procurar `orcamento` agora acha "orçamento", tanto na busca dentro da conversa quanto no filtro de etiquetas. Com acento ou sem acento, o resultado é o mesmo.

  Portado do projeto original (DeskcommCRM, PR #4622 de @webtecnica).

- **Endereço de site na conversa vira link clicável** Endereço mandado na conversa (`https://…`, `www.…` ou domínio conhecido) agora vira link que abre em outra aba, nas mensagens, na citação de resposta e nas notas internas. Só endereços de site viram link; o resto do texto aparece exatamente como foi escrito.

  Portado do projeto original (DeskcommCRM, PR #4582 de @webtecnica).

- **Responder "Cancelar" não bloqueia mais o paciente** Quem respondia só "Cancelar" a um lembrete de consulta ficava bloqueado: deixava de receber mensagens e os negócios abertos iam para perdido, sem aviso. Agora "Cancelar" sozinho é tratado como resposta normal e o atendimento segue.
  "Cancelar a inscrição" sem dizer de quê passa a chamar uma pessoa da equipe em vez de bloquear. Quem quer sair continua saindo com PARAR, SAIR ou STOP, e "cancelar a inscrição das mensagens" segue bloqueando.

  Portado do projeto original (DeskcommCRM, PR #4584 de @webtecnica).

## [5.14.6] — 2026-11-15

### Alterado

- **Menu lateral recolhido que abre com o mouse, e grupos em sanfona** O menu lateral fica sempre recolhido na faixa de ícones e abre por cima do
  conteúdo quando o mouse chega nele (ou o teclado entra), recolhendo ao sair.
  O botão de recolher saiu. Os grupos do menu funcionam em sanfona: abrir um
  fecha o que estava aberto. Pedido do dono para todos os sistemas.

## [5.14.5] — 2026-11-14

### Corrigido

- **Leitura do Google não trava mais em compromisso excluído; conta velha pode ser removida** Excluir um contato apaga o compromisso e cancela o evento no Google. A leitura
  seguinte encontrava esse evento cancelado, sem compromisso no CRM, e parava a
  agenda inteira com "A leitura não terminou", indefinidamente. Agora o evento
  cancelado é ignorado e a leitura segue.

  Quem reconecta escolhendo outra conta do Google ficava com a conta velha parada
  na lista, sem como tirá-la. Em Configurações › Agenda, a conta parada que está
  ao lado de outra ganha "Remover esta conta", que desconecta só ela.

## [5.14.4] — 2026-11-14

### Corrigido

- **Configurar suas agendas diz qual agenda impede o salvamento** Quando uma agenda marcada em "Conta como ocupado" deixava de ser entregue pelo
  Google (foi apagada ou deixou de ser compartilhada), "Salvar agendas" recusava
  tudo com "Escolha agendas disponíveis da sua própria conexão", sem dizer qual.
  Agora a própria agenda mostra que o Google não a entrega mais e pede para
  desmarcá-la, e o erro do salvamento diz o motivo (agenda marcada indisponível
  ou destino que não aceita publicação).

## [5.14.3] — 2026-11-14

### Corrigido

- **O compromisso mostra quando a conexão Google de quem o lançou precisa ser refeita** O aviso de "excluir contato" manda abrir o compromisso na Agenda para ver o
  motivo do travamento, mas o painel só dizia "Há alterações aguardando
  sincronização". Agora, quando a conexão Google de quem lançou o compromisso
  expirou, perdeu a permissão da agenda ou está com erro, o painel diz isso e que
  é preciso reconectar o Google em "Configurar suas agendas", e deixa de oferecer
  "Tentar sincronizar novamente", que não resolveria. Em "Configurar suas agendas",
  a conexão nessa situação ganha o botão "Reconectar Google".

## [5.14.2] — 2026-11-13

### Corrigido

- **Excluir contato não fica preso a compromisso que o Google não vai mais retirar** Um compromisso já excluído que tinha ido ao Google Agenda podia segurar a ficha
  para sempre, com o aviso mandando "tentar de novo em alguns minutos". Agora, se a
  conexão Google desse compromisso foi desligada ou removida, ele sai junto com a
  ficha (o identificador do evento fica na auditoria, para quem quiser apagá-lo no
  Google). Se o compromisso está travado por um conflito ou por uma conexão que
  precisa ser refeita, o aviso diz isso e "Abrir Agenda" leva ao compromisso, onde
  o motivo aparece. A exclusão também passa a guardar na auditoria o registro das
  conversões de anúncio já enviadas que saem com o compromisso.

## [5.14.1] — 2026-11-13

### Corrigido

- **Excluir contato não esbarra mais em compromisso já excluído da Agenda** Um contato com compromisso cancelado e excluído da Agenda não podia ser excluído:
  o aviso falava em "1 compromisso na Agenda" que ninguém via, e o botão "Abrir
  Agenda" ficava atrás da janela de confirmação, sem responder. Agora o compromisso
  já excluído sai junto com a ficha (e entra na auditoria da exclusão), a menos que
  ainda esteja sendo retirado do Google Agenda. Quando um compromisso visível segura
  a ficha, o aviso aparece dentro da própria janela, diz quantos são e em que
  situação, e oferece "Abrir Agenda" e "Abrir ficha" para juntar a ficha duplicada.

## [5.14.0] — 2026-11-13

### Adicionado

- **Dá para levar os follow-ups em andamento para a versão nova do fluxo** Uma inscrição de follow-up fica presa à versão do fluxo em que começou, então publicar textos novos (com `{{primeiro_nome}}`, por exemplo) só alcançava quem entrasse depois. A API ganhou `POST /api/v1/ai/followup-flows/{id}/migrar-inscricoes` (só administrador), com corpo `{ "dry_run": true | false }`: leva as inscrições vivas (ativas, aguardando resposta ou pausadas) para a versão ativa, mas só as seguras — o passo em que cada uma está precisa existir na versão nova com o mesmo tipo e, se for espera ou prazo de resposta, com o mesmo tempo. O status e a hora do próximo passo não mudam e nada é enviado na hora. Cada inscrição levada ganha o evento `version_migrated`, e a execução fica na auditoria (`followup_flow.enrollments_migrated`). Com `dry_run: true` só mostra a contagem por versão de origem, com o motivo das que não são seguras. Quem opera o servidor pode rodar o mesmo pelo contêiner do worker: `pnpm exec tsx scripts/migrar-inscricoes-de-versao.ts --org <uuid> --pointer <uuid> [--executar]`. Sem mudança no banco.

## [5.13.0] — 2026-11-13

### Adicionado

- **Dá para desfazer o vínculo errado entre um contato e a ficha do Prontuário** Quando o Prontuário ligava a ficha de um paciente ao contato errado (um duplicado, por exemplo), não havia como desfazer pela tela nem pela API, e ligar a ficha ao contato certo falhava com conflito. Agora a ficha do contato mostra a linha **Prontuário: Ficha vinculada** quando há vínculo, e gestores e administradores veem o botão **Desvincular do Prontuário**, com confirmação. Desvincular só apaga a ligação: nada é apagado no contato nem no Prontuário, e a ficha pode ser ligada ao contato certo em seguida. A ação fica no registro de auditoria (`prontuario.contact_unlinked`) com a cópia do vínculo removido. A API ganhou `DELETE /api/v1/contacts/{id}/prontuario-link`, que aceita sessão (gestor ou acima) ou token com o escopo `prontuario:contacts:write` — o mesmo que cria o vínculo, para o Prontuário poder corrigir a própria ligação. Sem mudança no banco.

## [5.12.0] — 2026-11-13

### Adicionado

- **A duração do atendimento pode ser escolhida na hora de marcar** No "Novo agendamento" da Agenda, depois do procedimento, aparece o campo **Duração (minutos)**, já preenchido com a duração do procedimento. Quem não mexer marca como sempre marcou. Mudando (por exemplo, 90 em vez de 45), a lista de horários passa a mostrar só os horários que têm esse tempo livre, o fim no resumo é recalculado e o compromisso nasce com essa duração. Os horários continuam nos mesmos pontos da grade; muda só quanto cada um precisa ter livre. Valores fora de 5 a 1440 minutos mostram o aviso e travam o Confirmar; trocar a duração limpa o horário escolhido. Remarcar mantém a duração que o compromisso já tinha. A IA continua marcando com a duração do procedimento. A API aceita `duration_minutes` no `POST /api/v1/agenda/agendamentos` e `duracao_minutos` em `GET /api/v1/agenda/horarios-livres`. Sem mudança no banco. Portado do projeto original (DeskcommCRM, PR #3714).

- **Opção por agente para não atender em feriado nacional** Em Agentes › (agente) › Horário de funcionamento há a nova opção **Não atender em feriado nacional**, desligada de fábrica. Desligada, nada muda: o agente atende no horário de sempre e o prompt dele é exatamente o de antes.

  Ligada, três coisas mudam juntas. Num feriado nacional o agente não responde: quem escrever recebe a mensagem de fora do horário (se ela estiver configurada) e a resposta da IA sai na abertura do próximo dia útil (no Carnaval, na quarta). O agente também passa a receber, a cada resposta, se hoje ou amanhã é feriado nacional, na data do fuso da clínica, e deixa de prometer atendimento nesses dias ou marcar compromisso neles sem confirmar com a equipe. O calendário é o mesmo do prazo da LGPD e conta segunda e terça de Carnaval e Corpus Christi como feriado; por isso a opção vem desligada, para não travar a marcação de quem abre nesses dias. Feriados estaduais e municipais não entram. Sem mudança no banco. Portado do projeto original (DeskcommCRM, PRs #3894 e #4469, este com o #4169 de @webtecnica).

- **O fluxo de silêncio pode ter um limite de recomeço, em horas** O fluxo disparado por silêncio recomeça cada vez que o contato responde e volta a ficar calado: com respostas curtas e frequentes, a mesma pessoa podia receber a sequência várias vezes na mesma semana. No gatilho de silêncio do fluxo há agora o campo "Recomeçar no máximo a cada __ horas". Preenchido, um contato que recebeu alguma mensagem deste fluxo numa sequência iniciada dentro desse prazo não começa outra; uma sequência cancelada antes de mandar qualquer mensagem não conta. Vazio, o fluxo funciona exatamente como antes. Os fluxos existentes ficam sem limite até alguém preencher o campo.

### Corrigido

- **As mensagens que o agente escreve num mesmo passo saem na ordem em que ele escreveu** Quando o agente de IA respondia em mais de uma mensagem de uma vez, as mensagens podiam chegar ao paciente embaralhadas: a que abria a resposta às vezes chegava por último. Agora as mensagens de texto, de mídia e de modelo, e a passagem para a equipe, saem uma depois da outra, na ordem em que o agente as escreveu. Com várias mensagens, cada uma passa pelas conferências de envio depois da anterior, um intervalo da mesma ordem do que o envio já espera entre mensagens. O texto das mensagens não muda. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #4288 de @maclevison).

- **A conversa encerrada volta a reabrir quando a mensagem do paciente chega atrasada** Quando a mensagem do paciente chegava depois de a conversa ter sido encerrada, mas
  com o horário de envio anterior ao encerramento (entrega atrasada do canal, lote do
  provedor, relógio do celular atrasado), a conversa continuava encerrada com a
  mensagem dentro: não aparecia na Fila e a equipe perdia o paciente sem erro em lugar
  nenhum. Agora a conversa reabre e volta para a Fila, seja qual for a ordem em que a
  mensagem chegou. O horário original continua ordenando a conversa, e o novo
  atendimento nunca começa antes do fim do anterior. Reenvio da mesma mensagem não
  abre atendimento novo, e uma segunda mensagem atrasada não reabre duas vezes. Na
  atualização não há nada a fazer (migration 0412). Portado do projeto original
  (DeskcommCRM, PR #3231 de @webtecnica).

- **A IA não diz mais que passou a conversa para um atendente quando o paciente só respondeu "Não"** Quando a IA prometia que "a equipe vai responder depois" sem deixar nada marcado, a
  proteção automática abria um caso para a equipe e o paciente lia o aviso de que foi
  passado para um atendente, mesmo tendo respondido só "Não" a uma pergunta de horário.
  Agora essa proteção só abre o caso quando o paciente pediu para falar com alguém,
  pediu ajuda, reclamou, relatou urgência ou sintoma (dor, sangramento, febre, alergia,
  inchaço, falta de ar e afins), ou quando a IA de fato envolveu a equipe ("já encaminhei
  para a recepção", "a equipe vai verificar"). Sem nenhum desses sinais, a promessa
  continua barrada e a IA reformula a resposta. Pedido de ligação ou retorno, remarcar ou desmarcar,
  "não gostei" e sintomas como passar mal, caroço, secreção, coceira e formigamento
  também contam como sinal. Se a IA tentar responder, for barrada e a correção
  automática terminar sem enviar nada, a Central recebe um aviso crítico para a equipe
  responder. O texto do aviso ao paciente não mudou.
  Na atualização não há nada a fazer. Portado do projeto original (DeskcommCRM, PR #3816
  de @webtecnica).

- **Depois de um retorno prometido, o follow-up de silêncio espera o próprio gatilho, com mínimo de 4 horas** Quando o agente promete um retorno ("te escrevo às 18h") e esse retorno sai, o follow-up de silêncio fica segurado para não mandar duas mensagens seguidas. Essa espera era fixa em 24 horas para qualquer fluxo: um fluxo de 1 hora ficava um dia inteiro parado, e um de 3 dias voltava a falar já no dia seguinte. Agora o retorno conta como a última conversa e o fluxo espera o próprio gatilho, nunca menos de 4 horas (fluxo de 40 min ou 1 h: 4 horas; fluxo de 3 dias: 3 dias). No histórico do fluxo, a linha "Segurou o fluxo por causa de um retorno agendado" passa a dizer "volta a andar em …, depois do retorno". Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #3808 de @melgarafael, que substitui o PR #3692 de @EduFkn).

- **A pausa da IA no atendimento manual tenta de novo uma vez quando a gravação não pega** Quando alguém da equipe responde pelo próprio WhatsApp, fora do CRM, a IA fica pausada naquela conversa. Se a gravação dessa pausa não pegasse (por uma disputa momentânea no banco), o CRM desistia na primeira tentativa e a IA podia responder por cima de quem atende. Agora ele confere se a conversa ainda existe e, se existir, tenta gravar a pausa mais uma vez. Se nem assim der certo, o registro de erro do servidor diz o motivo. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #4296 de @webtecnica).

- **O aviso "promessa sem responsável" deixa de disparar por promessas que não eram promessas** No fim de cada resposta, o agente de IA registra o que prometeu à pessoa, e cada promessa sem ninguém responsável vira um aviso "promessa sem responsável" na Central. O agente registrava como promessa coisas que não eram: o retorno que ele estava fazendo naquela mesma mensagem ("te chamei como combinado"), a próxima pergunta normal da conversa e o que a própria pessoa disse que ia fazer ("se eu não conseguir pelo plano, eu retorno"). Agora a instrução diz que promessa é só o que o agente se comprometeu a fazer depois da mensagem e ainda não fez, como "vou verificar e te aviso" ou "te chamo amanhã às 10h", e o que a pessoa disse que fará fica registrado como intenção dela. Os avisos já abertos na Central continuam lá. Não há nada a fazer.

- **Uma recusa de marketing registrada pela ficha do contato passa a bloquear os envios** Quando o consentimento de marketing de um contato era retirado pela ficha dele (`PATCH /api/v1/contacts/{id}`, no formato `{ "granted": false }`), essa recusa não era lida na hora de enviar: as automações (WhatsApp, mensagem escrita pela IA, e-mail) e as campanhas continuavam escrevendo para ele. Só a recusa recebida por um formulário era levada em conta. Agora a recusa é lida nos dois formatos e bloqueia esses envios. Lembretes de compromisso, que são transacionais, continuam saindo. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #4307 de @FabioMundoDigital).

- **O rodízio não entrega ao atendente conversa cujo caso já não pede uma pessoa** Uma conversa com caso aberto pela IA continuava na fila do rodízio mesmo quando o caso já não pedia ninguém: a bola estava com o paciente (caso "aguardando o cliente") ou o caso já tinha sido concluído ou cancelado sem que a conversa fosse fechada. Horas depois, o rodízio entregava essa conversa a um atendente que não tinha nada a fazer nela. Agora o rodízio confere o caso mais recente da conversa antes de distribuir: casos que pedem a equipe ("aguardando atendimento" ou "escalado") continuam sendo distribuídos como antes, e se o paciente escrever de novo depois do pedido ou da conclusão do caso, a conversa volta à fila normalmente. Conversas sem caso não mudam. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #3739 de @webtecnica).

## [5.11.1] — 2026-11-13

### Corrigido

- **As mensagens que o agente escreve num mesmo passo saem na ordem em que ele escreveu** Quando o agente de IA respondia em mais de uma mensagem de uma vez, as mensagens podiam chegar ao paciente embaralhadas: a que abria a resposta às vezes chegava por último. Agora as mensagens de texto, de mídia e de modelo, e a passagem para a equipe, saem uma depois da outra, na ordem em que o agente as escreveu. Com várias mensagens, cada uma passa pelas conferências de envio depois da anterior, um intervalo da mesma ordem do que o envio já espera entre mensagens. O texto das mensagens não muda. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #4288 de @maclevison).

- **Depois de um retorno prometido, o follow-up de silêncio espera o próprio gatilho, com mínimo de 4 horas** Quando o agente promete um retorno ("te escrevo às 18h") e esse retorno sai, o follow-up de silêncio fica segurado para não mandar duas mensagens seguidas. Essa espera era fixa em 24 horas para qualquer fluxo: um fluxo de 1 hora ficava um dia inteiro parado, e um de 3 dias voltava a falar já no dia seguinte. Agora o retorno conta como a última conversa e o fluxo espera o próprio gatilho, nunca menos de 4 horas (fluxo de 40 min ou 1 h: 4 horas; fluxo de 3 dias: 3 dias). No histórico do fluxo, a linha "Segurou o fluxo por causa de um retorno agendado" passa a dizer "volta a andar em …, depois do retorno". Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #3808 de @melgarafael, que substitui o PR #3692 de @EduFkn).

- **A pausa da IA no atendimento manual tenta de novo uma vez quando a gravação não pega** Quando alguém da equipe responde pelo próprio WhatsApp, fora do CRM, a IA fica pausada naquela conversa. Se a gravação dessa pausa não pegasse (por uma disputa momentânea no banco), o CRM desistia na primeira tentativa e a IA podia responder por cima de quem atende. Agora ele confere se a conversa ainda existe e, se existir, tenta gravar a pausa mais uma vez. Se nem assim der certo, o registro de erro do servidor diz o motivo. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #4296 de @webtecnica).

- **Uma recusa de marketing registrada pela ficha do contato passa a bloquear os envios** Quando o consentimento de marketing de um contato era retirado pela ficha dele (`PATCH /api/v1/contacts/{id}`, no formato `{ "granted": false }`), essa recusa não era lida na hora de enviar: as automações (WhatsApp, mensagem escrita pela IA, e-mail) e as campanhas continuavam escrevendo para ele. Só a recusa recebida por um formulário era levada em conta. Agora a recusa é lida nos dois formatos e bloqueia esses envios. Lembretes de compromisso, que são transacionais, continuam saindo. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #4307 de @FabioMundoDigital).

- **O rodízio não entrega ao atendente conversa cujo caso já não pede uma pessoa** Uma conversa com caso aberto pela IA continuava na fila do rodízio mesmo quando o caso já não pedia ninguém: a bola estava com o paciente (caso "aguardando o cliente") ou o caso já tinha sido concluído ou cancelado sem que a conversa fosse fechada. Horas depois, o rodízio entregava essa conversa a um atendente que não tinha nada a fazer nela. Agora o rodízio confere o caso mais recente da conversa antes de distribuir: casos que pedem a equipe ("aguardando atendimento" ou "escalado") continuam sendo distribuídos como antes, e se o paciente escrever de novo depois do pedido ou da conclusão do caso, a conversa volta à fila normalmente. Conversas sem caso não mudam. Não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #3739 de @webtecnica).

## [5.11.0] — 2026-11-12

### Adicionado

- **Consulta na agenda exige paciente** Um compromisso de tipo que é consulta passa a exigir o paciente: sem ele, a Agenda avisa ao lado do campo ("Escolha o paciente para marcar uma consulta.") e não marca, e a API (`POST /api/v1/agenda/agendamentos`) e a IA recebem a recusa `422 patient_required`. Isso evita consulta que abre no Prontuário como "Paciente não informado". Cada tipo ganhou o interruptor **Exige paciente** em Configurações › Agenda, ligado por padrão, inclusive nos tipos que já existem. O tipo **Reunião** que vem de fábrica (e todo tipo da categoria Reunião que já existe) fica com o interruptor desligado. **Outros tipos usados para reunião interna precisam ter "Exige paciente" desligado à mão**, senão deixam de poder ser marcados sem paciente. Bloquear horário não muda. A atualização cria só uma coluna nova no banco (migration 0411).

## [5.10.1] — 2026-11-12

### Corrigido

- **O menu lateral mostra a logo para fundo escuro da Conta** Com a marca vinda da Conta Eva Link (`CONTA_URL`), o menu lateral — que é verde — mostrava a logo feita para fundo **claro**, que ali aparecia como um retângulo quase branco. Agora o CRM guarda também a logo **escura** da Conta (no mesmo lugar e no mesmo formato da clara) e o menu passa a usá-la; a tela de login, o ícone da aba e os e-mails continuam com a logo clara. Se a Conta tiver só uma das duas logos, ela serve aos dois lugares, como antes. Não há nada a fazer: depois da atualização, o CRM baixa a logo escura na próxima leitura da Conta (até dois minutos). A logo da organização, quando existe, continua na frente. Sem `CONTA_URL`, nada muda.

## [5.10.0] — 2026-11-12

### Adicionado

- **Com a Conta Eva Link, a marca do CRM vem dela** Quando o `.env` tem `CONTA_URL` — a mesma variável do login pela Conta Eva Link —, o CRM passa a ler a marca da Conta: o nome passa a ser **CRM · <nome da clínica>** (só **CRM** quando a Conta não tem nome de clínica), e a **cor** e o **logo** da Conta valem no login, no menu, na aba do navegador, no ícone e nos e-mails, acima da marca da instalação e da marca da organização (a cor do menu lateral da organização continua). A leitura é feita no máximo uma vez por minuto, então uma troca feita na Conta aparece no CRM em até dois minutos. Se a Conta sair do ar, fica a última marca boa que o CRM guardou; logo fora de PNG/JPEG, maior que 1 MiB ou com o conteúdo adulterado é recusado e o anterior fica. Com a Conta em vigor, as telas de marca (`/admin/marca` e `Configurações › Marca`) mostram um aviso no lugar do formulário. A marca local não é apagada: para voltar a ela, esvazie `CONTA_URL` e reinicie o app. O **ícone da aba** vem do ícone quadrado da Conta (cartão "Ícone da aba" na tela Marca da Conta), acima do ícone enviado no CRM; sem ícone na Conta, vale o ícone do CRM, e a logo comprida nunca vai para a aba. Sem `CONTA_URL`, nada muda. A atualização cria só colunas novas no banco (migration 0409); enquanto ela não tiver sido aplicada numa instalação com `CONTA_URL`, a marca local continua aparecendo, mas salvar a marca pelas telas fica recusado até o `update.sh` aplicar o banco. Os e-mails de acesso (confirmação de conta e recuperação de senha) continuam saindo com a marca do `.env`, como antes.

## [5.9.0] — 2026-11-12

### Adicionado

- **A integração com o Financeiro passa a saber quem assumiu o cliente** A leitura de contato que o Financeiro faz no CRM agora traz também
  `assigned_email`: o e-mail da pessoa da equipe que assumiu a conversa mais
  recente do cliente. O Financeiro usa esse e-mail como vendedor das propostas
  que chegam do Prontuário. Quando ninguém assumiu, ou a conversa está com a IA,
  o campo vem vazio. Nada muda para quem não usa a integração.

### Corrigido

- **O agendamento de quem veio de anúncio clique-para-WhatsApp volta a chegar à Meta** Quando o paciente veio de um anúncio clique-para-WhatsApp, o aviso de agendamento ia para a Meta com o identificador do clique, mas sem o ID da Página do Facebook. A Meta recusa esse formato (erro 100), então nenhum desses agendamentos chegava lá. Agora, em **Configurações › Conversões**, há o campo **ID da Página do Facebook**: com ele preenchido, o aviso sai ligado ao clique no anúncio. Sem ele, o aviso sai só com o telefone criptografado, que a Meta aceita, em vez de ser recusado. A lista de avisos também passa a mostrar o subcódigo da recusa, para dizer o que faltou. Isso vale também para a conexão do WhatsApp por QR, que recebe o identificador do clique.

- **O pós-consulta não manda mais mensagens atrasadas nem repete a régua para quem já está nela** Quando a presença era marcada semanas depois da consulta, o acompanhamento pós-consulta mandava de uma vez as mensagens cujo prazo já tinha passado (por exemplo, a de 7 e a de 15 dias, minutos depois da marcação). Agora, se uma espera contada a partir da consulta já venceu há mais de um dia, a mensagem seguinte não é enviada: o fluxo segue até a próxima espera que ainda está no futuro, e o histórico da inscrição mostra "Mensagem não enviada: o prazo já tinha passado". Atrasos pequenos, como a janela de horário que solta o envio na manhã seguinte, continuam enviando. Pulada a mensagem, também não há espera pela resposta, nem etiqueta de "sem resposta", nem aviso na Central. Marcar presença também não abre mais uma segunda inscrição no mesmo fluxo pós-consulta para quem já está nele, ou recebeu mensagens dele nos últimos 30 dias: se a consulta marcada é mais antiga (ou do mesmo horário), nada abre; se é mais recente, o acompanhamento recomeça por ela e o anterior é encerrado. Nos dois casos a linha do tempo do negócio diz o que aconteceu. Você não precisa fazer nada: a atualização troca a função do banco sozinha.

## [5.8.0] — 2026-11-11

### Adicionado

- **Leitura do cadastro nas conversas atendidas pela equipe** Quando a equipe atende pelo celular e o cliente manda CPF, e-mail, data de nascimento ou endereço, o CRM pode ler esses dados sozinho e preencher a ficha do contato. Só preenche campo vazio: se a ficha já tem um valor diferente, nada é trocado, o dado vira uma sugestão na ficha (confirmar ou recusar) e aparece um aviso na Central. Nenhuma mensagem é enviada ao cliente e a IA continua parada na conversa. Grupos, contatos bloqueados e anonimizados ficam de fora. O que entra sozinho aparece na linha do tempo do contato (quando ele tem um negócio aberto) e na auditoria, sem o valor do dado. O CPF continua guardado só cifrado, inclusive na sugestão, que mostra apenas os dois últimos dígitos. O endereço usa uma chamada curta de IA, só quando a mensagem tem cara de endereço, e o custo aparece em IA › Uso como "Ler o endereço que o cliente mandou".

  Vem desligado. Para ligar: Configurações › Atendimento › "Ler o cadastro que o cliente manda nas conversas atendidas pela equipe" (só administrador). A atualização acrescenta ao banco a sugestão de CPF e endereço e um tipo de aviso (migration 0407), aplicados pelo `update.sh` como de costume.

## [5.7.0] — 2026-11-11

### Alterado

- **A página Início ficou mais clara — os números dizem o que parecem dizer** A página Início foi reorganizada para ser lida de relance. **Pacientes esperando resposta** agora conta as conversas que estão com você **e as que estão sem responsável**, só as que esperam há até 3 dias; as mais antigas aparecem à parte. **Avisos** vêm separados por assunto (por exemplo, "Paciente pediu para falar com uma pessoa"), em vez de um número só. Na **Visão da clínica**, cada bloco diz o período no título: a clínica hoje, o atendimento dos últimos 30 dias (com a frase "de cada 10 conversas novas…" e o tempo de resposta pela mediana, não pela média) e as vendas do mês somando todos os funis, comparadas com **os mesmos dias** do mês anterior. Em **Gestão**, Sistema, Gasto com IA e "Para arrumar" viraram três quadros pequenos; canal arquivado ou que só guarda histórico deixou de contar como pendência. Você não precisa fazer nada: a atualização troca as funções do banco sozinha.

## [5.6.0] — 2026-11-11

### Adicionado

- **Nova rota de resumo para o painel de anúncios (por anúncio da Meta)** O painel de anúncios ganha uma rota de leitura, `/api/v1/integrations/marketing/resumo`, com a mesma credencial do funil por origem. Ela devolve, no período, leads, agendamentos, comparecimentos, sinais, ganhos e receita, no total e por anúncio da Meta. Só saem números e o código do anúncio, nunca dados de contato. Nada muda para quem não usa o painel.

## [5.5.1] — 2026-11-11

### Corrigido

- **O vigia de surdez do WhatsApp não acorda mais a equipe de madrugada** De madrugada a conexão oscila e ninguém escreve, e o vigia de surdez tomava esse
  silêncio normal por número surdo: reiniciava a conexão (o que abria também o aviso
  "fora do ar"), avisava que ficou sem receber e depois que continuava sem receber,
  tudo no celular da equipe. Agora o silêncio só conta dentro da janela de horário do
  número (a mesma de Conexões, padrão 7h às 22h). Uma queda da madrugada sem mensagem
  é investigada de manhã, 45 minutos depois de a janela abrir.

## [5.5.0] — 2026-11-11

### Adicionado

- **Follow-up ganha a caixa "Avisar a equipe"** O construtor de follow-up tem uma caixa nova, "Avisar a equipe", com um texto curto (até 140 caracteres, obrigatório para publicar). Quando o fluxo passa por ela, abre um aviso na Central com link para a conversa do contato, e quem ligou o push no celular é avisado, como nos avisos em que a IA passa a conversa para uma pessoa. Nada é enviado ao cliente, e o fluxo segue para a próxima caixa. Uso típico: depois de "sem resposta" no pós-consulta, avisar a equipe para mandar um áudio ao paciente. O histórico da inscrição mostra o passo como "Avisou a equipe na Central".

  A atualização acrescenta um tipo de aviso ao banco (migration 0406), aplicado pelo `update.sh` como de costume.

## [5.4.0] — 2026-11-09

### Alterado

- **Agenda mostra a situação, o conflito e quem não recebe lembrete** Na grade da Agenda, a cor continua dizendo quem atende, e a forma do bloco passa a dizer a situação: "Aguardando confirmação" tem borda tracejada e relógio, "Realizado" tem o ícone de confirmação e o nome em cinza, "Não compareceu" tem um X; o nome da situação aparece ao passar o mouse e é lido pelo leitor de tela. Compromisso que cai em cima de um bloqueio, de um "Ocupado" do Google ou de outro compromisso do mesmo profissional ganha contorno vermelho e um aviso, e uma faixa acima da grade diz quantos pacientes precisam ser remarcados, com link para o primeiro. Uma legenda no rodapé da grade explica os ícones.

  Paciente que pediu para não receber mensagens ganha um sino cortado no bloco, e ao marcar ou remarcar para ele a tela avisa que o lembrete não será enviado e que é preciso combinar por telefone. Marcar continua permitido.

## [5.3.0] — 2026-11-09

### Adicionado

- **A lista de compromissos do MCP traz o nome e a cor de quem atende** A ferramenta `crm_list_appointments` passa a devolver, em cada compromisso,
  `atendente_nome` (o nome de exibição, sem e-mail) e `atendente_trilha` (a trilha
  de cor de 1 a 8 da pessoa na grade da Agenda). Com isso, quem lê a agenda por
  fora, como o Prontuário, desenha cada profissional com a mesma cor do CRM.
  Nenhum campo existente mudou.

## [5.2.0] — 2026-11-08

### Alterado

- **Botões do cabeçalho da conversa mudam de lugar** No Inbox, os botões do cabeçalho da conversa mudam de lugar, sem nada para configurar. Ao lado do nome do contato fica um botão principal que muda com a situação: "Assumir" quando a conversa está sem dono, "Devolver ao automático" quando o automático está pausado e "Reabrir" quando a conversa está fechada (nenhum quando a conversa já é sua). Transferir, Lembrar e Fechar ficam sempre à vista, sem precisar passar o mouse; em tela estreita aparecem só como ícone, com o nome na dica. Buscar, PDF, Ocultar, Arquivar, Aparência, Ficha, Liberar e Pausar o automático passaram para o menu ⋯, que abre com um clique. Em conversa fechada, o campo de texto dá lugar a "Conversa fechada." com o botão "Reabrir e responder", que reabre a conversa já com quem clicou como responsável. Os atalhos do Inbox continuam os mesmos.

## [5.1.0] — 2026-11-08

### Alterado

- **Inbox e Agenda mais fáceis de ler** Revisão visual do Inbox e da Agenda, sem nada para configurar e sem mudar nada de lugar. No Inbox, "Lida" tem cor própria e a mensagem que falhou fica toda em vermelho, com "Não enviada · motivo · Tentar de novo"; o Inbox ocupa a tela de ponta a ponta, com a conversa mais larga; as mensagens seguidas da mesma pessoa ficam agrupadas; a resposta automática tem contorno na cor da marca e o rótulo "Automático"; fechar e arquivar perguntam numa janela do próprio sistema (Enter continua confirmando) e excluir nota interna pede confirmação; "tag" virou "Etiqueta" e "IA" virou "Automático" no selo da lista; no celular, a conversa aberta por link mostra um esqueleto enquanto carrega. Na Agenda, o bloco mostra o nome do paciente (nos de 15 e 30 minutos, numa linha só com o horário); no Mês, clicar no dia abre o Dia e o chip abre o compromisso; ao remarcar, a pergunta diz quem, de quando para quando, e lembra de avisar o paciente quando não há automação de remarcação; as iniciais dos profissionais ficaram legíveis.

## [5.0.1] — 2026-11-08

### Corrigido

- **O follow-up não retoma a conversa enquanto um caso aberto espera a equipe** Quando o agente de IA abre um caso para a equipe e avisa o cliente de que alguém vai responder, o follow-up deixa de falar por cima disso durante 2 dias úteis contados do início da espera (segunda a sexta, no fuso da organização; sábado e domingo não contam). Nesse prazo, o passo em que a IA escreveria é pulado e o fluxo segue; o passo de texto fixo é adiado para o fim do prazo, sem perder a mensagem. A inscrição não é encerrada. Antes, um fluxo de silêncio podia mandar a IA dizer "a equipe já viu seu pedido" sem ninguém ter aberto o caso. No histórico da inscrição aparece "Passo pulado: a equipe ainda vai responder um caso aberto nesta conversa." ou "Adiado: a equipe ainda vai responder um caso aberto".

  Também deixa de abrir um silêncio novo quem só respondeu com emoji, reação ou figurinha (um "👍") enquanto um caso da conversa esperava a equipe: a varredura de silêncio não o inscreve por causa disso.

  Lembretes de compromisso não mudam: fluxos ligados a uma reserva ou disparados por consulta (presença, falta) seguem saindo mesmo com caso aberto. Não há configuração a mudar.

## [5.0.0] — 2026-11-07

### ⚠️ Requer atenção

- **Regra de automação e modelo de mensagem não leem o valor do CPF** Quem tinha uma regra comparando essas colunas pelo valor precisa trocá-la por "está preenchido" ou "está vazio", senão ela deixa de disparar. Modelo de mensagem que citava essas colunas passa a sair com o trecho em branco: tire a citação. Sem regra ou modelo assim, não há o que fazer.

  Portado do projeto original (DeskcommCRM, PR #4225 e PR #4202 de @melgarafael).

### Adicionado

- **Duplicados reconhecidos pelo CPF** A tela de duplicados passa a juntar duas fichas que têm o mesmo CPF, com o motivo "mesmo CPF", mesmo quando o nome e o telefone estão escritos de outro jeito. O CPF é comparado no servidor e nunca sai na resposta: a tela continua mostrando só nome, telefone e e-mail. Um par de mesmo CPF não pode ser dispensado como "não são a mesma pessoa"; o caminho é juntar as fichas. Ficha sem CPF não casa com outra sem CPF.

  Portado do projeto original (DeskcommCRM, PR #4104 de @webtecnica e PR #4225 de @melgarafael).

- **Pausa mínima entre uma resposta da IA e a próxima** Cada agente ganhou, no estilo de resposta, o campo "Pausa entre uma resposta e a próxima (segundos)". Depois que a IA responde uma conversa, ela só volta a responder essa mesma conversa passado esse tempo; o que o cliente escrever no meio-tempo é respondido junto, numa resposta só. Pedido de atendente humano e pedido para parar de receber mensagens continuam tratados na hora. Vazio ou 0 é sem pausa, que é o padrão: quem não preencher não nota diferença. Máximo de 600 segundos. A pausa vale para a versão publicada do agente, então é preciso publicar para ela entrar em vigor.

  Portado do projeto original (DeskcommCRM, PR #3940 de @vinicoretecnologia-svg).

### Alterado

- **Regra de automação e modelo de mensagem não leem o valor do CPF** Uma condição de regra sobre as colunas internas do CPF do contato (`contact.cpf_hash` ou `contact.cpf_encrypted`) passa a responder só a "está preenchido" e "está vazio"; com qualquer outro operador ela dá falso. Um modelo de mensagem ou automação que cite essas colunas sai com o trecho em branco.

- **O roteador de agentes também lê em que funil o contato está e as etiquetas dele** Para escolher o agente, o roteador já olhava a agenda do contato (se tem consulta passada ou marcada). Agora ele também vê em que funis e etapas o contato tem negócio aberto e quais etiquetas ele tem — só os nomes que a equipe configurou, nunca o título do card, telefone, e-mail ou valor. Assim um "bom dia" de quem já está no meio de um tratamento tende a ir para o agente certo, e não para o de primeiro contato. Se essa leitura falhar ou demorar, o roteador decide como antes. A regra que manda conversa de fornecedor e mensagem automática direto para a equipe continua olhando só a agenda.

  Portado do projeto original (DeskcommCRM, PR #4110 de @webtecnica).

### Corrigido

- **O agente confere nas mensagens da empresa antes de confirmar o que o cliente diz que a empresa já combinou** Quando o cliente afirma que a empresa já aprovou, ofereceu ou combinou alguma coisa (desconto, preço, reembolso, cortesia, prazo), o agente passa a conferir nas mensagens que a empresa de fato enviou, ou numa ferramenta, antes de confirmar. Se está lá, ele confirma como antes. Se não está, ele diz, sem acusar o cliente, que não encontrou esse combinado, informa as condições que valem e oferece confirmar com a equipe. Quem falou numa conversa é decidido pelo registro de cada mensagem, nunca pelo que está escrito dentro dela, e a regra vale também para as notas e o resumo que o agente guarda da conversa. Não há configuração a mudar.

  Portado do projeto original (DeskcommCRM, PR #3964 de @melgarafael).

- **A busca das respostas rápidas e da menção acha o nome mesmo quando o acento está só de um lado** No campo de mensagem da Inbox, a busca das respostas rápidas (pelo `/` e na barra de respostas) e a menção da nota interna tratavam acento como outra letra: `/orcamento` não achava a resposta "Orçamento", e `@andreia` não achava a colega "Andréia". Agora as duas comparam sem acento e sem caixa, nos dois sentidos: quem digita com acento também acha o nome cadastrado sem. O texto exibido não muda, e na nota continua gravado o nome como está cadastrado. A busca da barra de respostas passa a achar também pelo atalho, como o menu do `/` já fazia.

  Portado do projeto original (DeskcommCRM, PR #4079 de @webtecnica).

- **A busca da janela Encaminhar acha o contato digitado sem acento** Na janela **Encaminhar**, a busca ignorava maiúsculas, mas não acento: digitar `joao` não achava "João", e quem atendia rolava a lista inteira atrás do contato. Agora `joao` acha "João" e `conceicao` acha "Conceição", e letras como ñ, ü, ø e ß também caem para a letra base. O nome mostrado na lista não muda.

  Portado do projeto original (DeskcommCRM, PR #4078 de @bfs2021).

- **Atendimento humano numa conversa encerrada não cala mais as outras conversas do contato** Quando alguém da equipe assumia uma conversa, a IA ficava calada naquela conversa até alguém devolvê-la. O defeito era que esse silêncio valia para qualquer conversa do mesmo contato, inclusive depois de a conversa assumida ser encerrada ou arquivada, e inclusive em outro número da organização: o contato escrevia no outro número e a IA não respondia, sem ninguém ter assumido nada ali. Agora o silêncio vale só para a conversa em que a equipe assumiu, e conversa encerrada ou arquivada não cala mais ninguém. "Sempre atendimento humano" no contato continua valendo para todas as conversas dele.

  Portado do projeto original (DeskcommCRM, PR #4150 de @webtecnica).

- **Quando a resposta da IA é barrada de novo na correção automática, a equipe recebe um aviso em vez de o cliente ficar sem resposta** Quando o turno termina sem nenhuma mensagem ao cliente, o agente recebe uma correção automática. Se as regras de segurança barravam a resposta e barravam de novo a que a correção tentou mandar, o turno acabava calado: nenhuma mensagem saía e nada aparecia para a equipe. Agora a Central ganha um aviso crítico na conversa quando a correção tentou responder e nada saiu, ou quando ela gastou todas as etapas em consultas sem chegar a responder, como já acontecia com a resposta cortada no limite de tamanho. Continua sem aviso o silêncio que o próprio agente escolhe na correção e o silêncio pedido pelo contato (descadastro, contato interno, conversa com a equipe, LGPD).

  Portado do projeto original (DeskcommCRM, PR #4038 de @melgarafael).

## [4.52.0] — 2026-11-07

### Alterado

- **Aviso no celular só quando a IA passa a conversa, se a equipe quiser** Configurações › Notificações ganhou a linha "Conversa passada pela IA", com Push ligado por padrão. Ligar essa linha pede a permissão do navegador e inscreve o aparelho sem ligar o aviso de cada mensagem: o passo a passo é ligar a linha, tocar em Permitir e deixar "Nova mensagem" desligado. Desligar "Nova mensagem › Push" agora para de verdade o aviso de cada mensagem recebida, porque a escolha vai para o servidor junto com a inscrição do navegador; antes ficava só naquele navegador. Os avisos da Central que pedem alguém da equipe, como a IA chamando um atendente, e as menções continuam chegando a todos os inscritos. No navegador que não recebe avisos, a tela explica que no iPhone é preciso adicionar o site à Tela de Início e abrir por lá (iOS 16.4 ou mais novo). Quem já estava inscrito segue recebendo tudo até abrir o CRM de novo no navegador, que então sincroniza a escolha sozinho.

### Corrigido

- **Conversa devolvida à IA pelo prazo responde a mensagem que ficou parada** Quando o prazo de Distribuição de atendimento devolve ao agente de IA uma conversa que estava com a equipe, e o cliente escreveu nesse meio-tempo sem ninguém responder, a IA agora responde essa mensagem. Antes a conversa voltava ao agente, mas a mensagem ficava sem resposta até o cliente escrever de novo. Valem os mesmos filtros da retomada por cliente sem resposta: mensagem mais velha que o teto de horas configurado (4 horas por padrão) ou que seja só despedida ("obrigada", figurinha) não é respondida.

## [4.51.1] — 2026-11-07

### Corrigido

- **Reativar follow-up pós-consulta encerrado pela recusa do envio não dá mais erro** O botão "Reativar" do follow-up, que chegou na versão anterior, respondia erro interno nas sequências presas a uma consulta (pós-consulta), justamente as que mais precisavam dele. Agora elas voltam a andar. A volta só é aceita quando o encerramento foi a recusa do envio pelas regras do atendimento; se a presença na consulta foi desfeita, a sequência continua encerrada.

## [4.51.0] — 2026-11-07

### Adicionado

- **Reativar um follow-up encerrado porque o envio foi recusado** Um follow-up encerrado com o motivo "O envio foi recusado pelas regras do atendimento." agora mostra, na tela de detalhe, o botão "Reativar neste passo" e um botão para voltar já no passo seguinte. A inscrição volta para a mesma sequência, presa à mesma consulta e à mesma versão do fluxo. As esperas contadas a partir da consulta recalculam a data sozinhas, e o envio continua respeitando os horários do canal e da organização. Só gerentes e administradores veem o botão, e cada reativação fica registrada no histórico do follow-up e na auditoria. Follow-ups encerrados por qualquer outro motivo não podem ser reativados.

### Corrigido

- **Mensagem de follow-up barrada por repetição é adiada em vez de encerrar a sequência** Quando vários contatos recebiam o mesmo passo de texto fixo na mesma hora (por exemplo, um passo marcado para o dia da consulta, que sai para todos na abertura da janela), a trava contra mensagens repetidas barrava a terceira cópia quase igual, e o sistema encerrava a sequência inteira daquele contato, com todos os passos seguintes. Agora, quando só a trava de repetição barra o envio, o passo é adiado de 5 a 30 minutos e, se tiver variações de texto, a nova tentativa usa a variação seguinte. São até 3 adiamentos; depois disso a sequência é encerrada, como antes. Os horários de envio continuam valendo, e um envio barrado por qualquer outra regra continua encerrando a sequência como antes.

## [4.50.0] — 2026-11-07

### Alterado

- **Telas mais legíveis e funil sem precisar arrastar** Revisão visual em todas as telas, sem nada para configurar: diálogos e gavetas abrem com movimento curto (e param quando o sistema pede menos movimento), campos não ampliam a tela do iPhone, campos e botões têm a mesma altura e borda visível, cores de estado e o modo escuro ficaram legíveis, o menu lateral ficou liso, com grupos que só abrem e fecham e recolhem na hora, e os títulos usam a nova tipografia. No funil, o menu ⋯ do card ganhou "Mover para", para mudar a etapa sem arrastar. No Início, as conversas que ficaram sem resposta aparecem com número e link para o Radar. Agente pausado aparece como "Pausado", não "Rascunho". Erros de leitura mostram "Tentar de novo", e a margem das telas e a barra do topo ficaram iguais em todas as páginas.

## [4.49.2] — 2026-11-07

### Corrigido

- **O roteador de agentes lê o áudio que veio antes da última mensagem** Quando o cliente mandava um áudio e, logo depois, um emoji ou um "ok", o roteador escolhia o agente olhando só a última mensagem. O texto do áudio ficava de fora da escolha, e a conversa ia para o agente padrão em vez do assunto certo, mesmo com o agente respondendo depois ao conteúdo do áudio. Agora o roteador lê todas as mensagens do cliente que ainda não tiveram resposta, com a transcrição dos áudios já prontos, da mais antiga para a mais nova. A espera pela transcrição continua a mesma, com o mesmo teto: se o áudio não for transcrito a tempo, o roteador segue com o que tiver.

## [4.49.1] — 2026-11-06

### Corrigido

- **A IA não manda mais palavra de outro alfabeto no meio da resposta** O modelo às vezes mistura idiomas e solta uma palavra em russo, chinês, árabe ou outro alfabeto no meio de uma frase em português. A conferência que roda antes de cada envio da IA agora barra letra desses alfabetos e pede ao modelo que reescreva a mensagem no idioma da conversa. Se ele insistir, a mensagem sai mesmo assim, como já acontece com o vocabulário interno, para o cliente não ficar sem resposta. Português, espanhol, acentos, emoji e símbolos como µ passam normalmente.

## [4.49.0] — 2026-11-05

### Adicionado

- **A IA pode esperar até o fim do dia seguinte depois que a equipe responde, e ficar fora de conversa de negócio e de resposta automática** Em Configurações › Distribuição de atendimento há uma chave nova: "Depois que a equipe responde, a IA só volta no fim do dia seguinte". Ligada, a IA fica fora da conversa até a meia-noite do dia seguinte à última resposta da equipe (no fuso da organização), ou até alguém clicar em "Devolver ao automático". A devolução automática por prazo deixa de soltar a conversa em que a equipe escreveu, e o cliente que escreve durante a pausa sem ninguém responder vira um aviso na Central em vez de a IA voltar.

  No roteador de IA há opções novas, gravadas na configuração do roteador: `nao_reabre_apos_equipe` (lista de assuntos que a IA não reabre numa conversa em que a equipe falou nos últimos `nao_reabre_janela_dias` dias, padrão 7; "Devolver ao automático" libera de novo até a equipe voltar a escrever, e a devolução automática por prazo não libera; vale também para o agente de campanha e para a passagem de assunto) e `so_equipe` (conversa de negócio, como fornecedor e parceria, e resposta automática de outra empresa passam à equipe sem nenhuma mensagem da IA, com aviso na Central; com `"observar"` em vez de `true`, só registra no log, para medir antes de ligar).

  O eco de uma mensagem da IA que o WhatsApp devolve como se fosse do celular não conta mais como resposta da equipe.

  Tudo vem desligado. Quem não liga não vê diferença.

## [4.48.0] — 2026-11-04

### Adicionado

- **O Inbox envia ao Prontuário o exame em PDF ou foto que o paciente mandou pelo WhatsApp** Na conversa do WhatsApp, a mensagem recebida nos últimos 60 dias com PDF, JPG ou PNG de até 10 MB ganha o botão "Enviar ao prontuário" para atendente, gerente e administrador. O CRM avisa o Prontuário, que busca o arquivo por uma chave só de leitura, e a mensagem passa a mostrar o selo "No prontuário" com quem enviou e quando. WebP e HEIC mostram a dica para pedir ao paciente um PDF ou foto comum. Cada envio, cada falha e cada leitura feita pela chave ficam na auditoria sem o conteúdo nem o nome do arquivo; ao anonimizar o contato, o registro do envio é apagado.

  A tela de Chaves de integração ganha o escopo "Prontuário: baixar PDF e fotos que o paciente mandou pelo WhatsApp".

  Quem não configura o Prontuário não vê diferença. Para ligar: três variáveis no .env (PRONTUARIO_URL, PRONTUARIO_EXAMES_SEGREDO e PRONTUARIO_ORGANIZATION_ID) e uma chave nova com o escopo prontuario:media:read; o passo a passo está em docs/integrations/prontuario-exames.md.

  Juntar fichas ficou mais cuidadoso quando a ficha que fica está ligada a um paciente do Prontuário: as mensagens e os exames da outra ficha passam a ser desse paciente, então a tela mostra o aviso e só libera "Juntar contatos" depois de marcar "São a mesma pessoa". Isso vale para "Contatos duplicados", "Parecidos — confira" e "Juntar com outra ficha", e a auditoria registra que houve a confirmação. A junção automática de fichas com o mesmo @ do Instagram não junta mais quando alguma delas está ligada ao Prontuário: fica para alguém conferir.

## [4.47.0] — 2026-11-04

### Adicionado

- **Chave do Prontuário só para o funil** Novo escopo de chave `prontuario:funil` (Configurações › Chaves de API): abre só as cinco ferramentas que o Prontuário usa para alimentar o funil (listar funis e etapas, criar e atualizar o lead, mover de etapa). Assim a chave de remarcação do Prontuário deixa de precisar de `mcp:read` e `mcp:write`, que abrem o CRM inteiro. Chaves existentes não mudam.

## [4.46.1] — 2026-11-04

### Alterado

- **O menu pede a tela só quando alguém vai para ela** Cada item visível do menu lateral fazia o servidor montar aquela tela de antemão (conferir a sessão, carregar quem está logado e rodar as consultas da casca do sistema) a cada carga de página e depois de cada atualização, e esses pedidos disputavam o servidor com a tela que a pessoa de fato clicou. Agora o menu pede a tela só quando o ponteiro chega ao item, num toque ou no foco pelo teclado, uma vez por destino. Nada muda no que a tela mostra; muda quanto ela pede antes de alguém pedir.

  Portado do projeto original (DeskcommCRM, PR #3613 de @webtecnica).

### Corrigido

- **O limite de tentativas do código de verificação em duas etapas vale também na troca de senha** Errar o código de seis dígitos da verificação em duas etapas três vezes seguidas pausa novas tentativas por um minuto, e quinze erros no mesmo dia pausam até as 21h (horário de Brasília), quando a contagem do dia zera. Antes, a tela de entrada contava os erros só num cookie do navegador, que dava para contornar, e a troca de senha não tinha limite nenhum. Agora as duas telas contam juntas, no servidor, por usuário e autenticador, e todo erro fica na trilha de auditoria, inclusive o da troca de senha, dizendo qual pausa fechou. Quem cai na pausa do dia vê nas duas telas que ela vai até as 21h, e não uma contagem de um minuto que se repete. Para não esperar, a pessoa usa um código de recuperação em "Perdi acesso ao autenticador", ou quem administra o servidor remove o autenticador dela com `bash hostgator-setup-kit/reset-mfa.sh email-da-pessoa`. O código de recuperação sempre leva à tela de entrada, que agora avisa que o autenticador foi removido: quem estava entrando entra de novo (com a senha ou, onde houver, pelo EvaLink); quem estava trocando a senha pede um novo link em "Esqueci minha senha", como a tela de troca de senha também diz. O link aberto antes pode seguir pedindo o código do autenticador apagado, e o novo troca a senha sem código. O autenticador cadastrado de novo começa a contagem do zero. Nenhuma configuração muda.

  Portado do projeto original (DeskcommCRM, PR #3853 de @thinhnx128).

- **O worker procura acontecimento travado no máximo uma vez por minuto** O worker procurava acontecimento travado no meio do processamento (parado há mais de 10 minutos) em toda passada, numa consulta que não tinha como achar nada novo. Agora ele procura assim que sobe e depois no máximo uma vez por minuto. O ritmo com que ele pega acontecimentos novos não muda: o espaçamento das passadas sem movimento, que o original também trouxe, ficou de fora para não atrasar a primeira resposta depois de um silêncio. O cron de 1 minuto (`event-log-drain`, no serviço `scheduler`) continua fazendo a mesma procura. Ajuste opcional, com padrão, que não precisa ir para o `.env`: `EVENT_LOG_DRAIN_STALE_SWEEP_MS` (60000).

  Portado do projeto original (DeskcommCRM, PR #3701 de @webtecnica, a partir da medição de @DPalmercs na issue #3693; só a parte da procura por travados).

- **O vigia das sessões do WhatsApp deixa de pedir ao banco uma atualização que não muda nada** A cada rodada, o vigia que confere as sessões do WhatsApp mandava ao banco um pedido de atualização mesmo quando a sessão já estava com o status certo, e o banco não mudava nada. Agora o pedido só sai quando o status mudou de fato. A religação automática de sessão parada continua igual.

  Portado do projeto original (DeskcommCRM, PR #3706 de @webtecnica, issue #3695).

  Nada precisa ser feito na instalação.

## [4.46.0] — 2026-11-03

### Adicionado

- **Duplicados sugere nomes parecidos, e dá para juntar duas fichas pela ficha** Para gestor, Contatos › Duplicados ganha a seção "Parecidos — confira": pares de fichas
  com nome parecido, separados dos duplicados por telefone ou e-mail. Nome parecido não
  prova que é a mesma pessoa (pode ser alguém da mesma família), então nada acontece sem
  conferir: "Comparar" mostra as duas fichas lado a lado (nascimento, CPF cadastrado sem o
  número, endereço, vínculo com o prontuário, pedido para não receber mensagens, estado da
  IA, conversas e negócios), e só depois aparecem "Juntar" e "Não são a mesma pessoa", que
  tira a sugestão da lista para toda a equipe. Na ficha do contato, "Juntar com outra ficha"
  busca outra ficha por nome ou telefone, compara e junta com a mesma confirmação, que agora
  lista o que não passa para quem fica (telefone, CPF, endereço).

  Regras novas em toda junção, inclusive a dos duplicados por telefone: quem fica herda a
  pausa da IA e a marca "Sempre atendimento humano" da ficha absorvida, e a ficha ligada ao
  prontuário não pode ser a absorvida. Só em "Parecidos — confira" e em "Juntar com outra
  ficha" ela já começa marcada como a que fica. Nos duplicados por telefone ou e-mail a
  sugestão continua sendo a ficha de atividade mais recente, e o cartão não mostra o
  vínculo: se a ficha ligada ficar como absorvida, a junção é recusada com a explicação, e
  é só trocar qual ficha fica e juntar de novo. A seção "Parecidos — confira" não aparece
  para atendente.

  Portado do projeto original (DeskcommCRM, PR #3640 de @paulolimajr77).
  Nada a fazer na VPS.

- **O balão da IA no Inbox mostra qual agente respondeu, e o +N das etiquetas mostra as que não couberam** No Inbox, a mensagem enviada por um agente de IA passa a mostrar "IA · <nome do agente>" no balão, em vez de só "IA". Com o roteador e vários agentes no mesmo número, a recepção sabe qual deles respondeu sem abrir nada. O nome é gravado na mensagem no momento do envio: mensagens antigas, e as enviadas por caminhos que não identificam o agente, continuam mostrando "IA", e a resposta pronta continua dizendo "Resposta pronta". Renomear um agente não muda as mensagens já enviadas. O texto que o paciente recebe não muda. Na lista de conversas, passar o mouse sobre o "+N" das etiquetas mostra as que não couberam.

  Portado do projeto original (DeskcommCRM, PR #3665 de @webtecnica).

  Nada precisa ser feito na instalação.

- **Arrastar um arquivo para a conversa abre a mesma prévia do botão de anexar** No Inbox, soltar um arquivo sobre a caixa de mensagem abre a mesma prévia do botão "+" (nome do arquivo, legenda, Enviar e Cancelar), e nada sobe antes de confirmar. Enquanto o arquivo está sendo arrastado, a caixa se destaca com o aviso "Solte o arquivo para anexar".

  Um arquivo por vez: soltar vários juntos mostra um aviso e nenhum é anexado. Arquivo de áudio não vai na resposta, porque sairia como mensagem de voz e a legenda não chegaria ao cliente; na nota interna ele entra.

  Valem as travas do botão: conversa encerrada, envio em andamento, prévia já aberta e, nos canais que as têm, janela de atendimento fechada ou canal que só recebe. Contato bloqueado nem mostra a caixa.

  A prévia agora diz para onde o anexo vai, nos três jeitos de anexar (botão, Ctrl+V e arrastar): "Para:" com o nome do contato na resposta, "Nota interna · só o time vê" na nota. Na nota o arquivo fica com a equipe; na resposta ele vai ao cliente e pausa a IA, como qualquer resposta da equipe.

  Trocar de conversa com a prévia de anexo (ou a de resposta rápida com imagens) aberta a descarta, em vez de enviar para a conversa nova.

  Arquivo solto fora da caixa (lista de mensagens, cabeçalho, fundo da prévia) não troca mais a página pelo arquivo. Arrastar texto ou link segue como antes. Nada a configurar na VPS.

  Portado do projeto original (DeskcommCRM, PR #3713 de @webtecnica, issue #3708), adaptado.

### Corrigido

- **Duplicados varre além dos primeiros 1.000 contatos** A tela Contatos › Duplicados lia só os 1.000 contatos mais antigos e dizia que tinha
  varrido todos, porque o banco corta cada resposta em 1.000 linhas sem avisar. Agora a
  leitura é feita em páginas, até 2.000 contatos, e a tela avisa quando há mais do que isso.
  Nada era gravado errado antes: era a leitura que parava cedo.

  Portado do projeto original (DeskcommCRM, PR #2585 de @Tong-bit-art, issue #2561).
  Nada a fazer na VPS.

- **Follow-up de silêncio não insiste com quem só respondeu com emoji a uma mensagem automática** Quando a clínica manda uma mensagem por iniciativa própria — regra de automação
  (aniversário, pesquisa, aviso), lembrete da Agenda, campanha, envio por integração ou
  texto fixo de um fluxo de follow-up, como o pós-consulta — e o contato responde só com
  emoji (texto sem nenhuma letra nem dígito), o fluxo de follow-up por silêncio não o
  inscreve mais, desde que a resposta tenha chegado em até 48 horas e ele não tenha escrito
  nada com conteúdo nas 48 horas antes da mensagem automática. Antes, um "❤️" ao parabéns
  virava "lead frio" e recebia a sequência de venda.

  Continua no fluxo quem escreveu qualquer coisa com conteúdo nesse período — "quero,
  quanto custa?", "Obrigada!", uma foto, um áudio ou uma figurinha. Não contam como
  mensagem automática as respostas dos agentes de IA, a "Mensagem escrita pela IA" das
  automações, os passos do fluxo escritos pela IA, o aviso de fora do horário e o aviso de
  passagem para a equipe. A reação por toque do WhatsApp não chega ao CRM e por isso nunca
  reiniciou o fluxo. Fluxos por etapa, por caso e por retorno seguem iguais; nada a fazer
  na instalação.

  Portado do projeto original (DeskcommCRM, PR #3729 de @webtecnica).

- **A lista do Inbox atualiza a conversa no lugar, sem refazer a busca** Quando uma conversa muda sem mensagem nova (lida por outra pessoa, encerrada, etiquetada,
  ocultada), a linha dela muda no lugar, com a ordem, a seleção e a rolagem preservadas, e a
  lista não é buscada de novo. A conversa que deixa de pertencer à aba aberta sai na hora.

  Continuam recarregando a lista pelo servidor: mensagem nova, conversa nova, junção de fichas,
  pausa ou devolução do atendimento automático, conversas de cliente que está com a equipe ou
  pediu para não receber mensagens, e a conversa cuja pausa curta do automático está para
  acabar. Nada precisa ser feito na instalação.

  Portado do projeto original (DeskcommCRM, PR #3806 de @webtecnica), adaptado.

- **As abas do Inbox carregam sem erro de hidratação** O número ao lado das abas do Inbox e o seletor de número da empresa passam a aparecer logo
  depois que a página termina de carregar. Se esses dados chegassem no meio do carregamento, o
  navegador registraria um erro de hidratação e montaria a área de novo. A correção é
  preventiva: o caso só é provável para quem administra, que tem o indicador de conexões no
  menu. Nada precisa ser feito na instalação.

  Portado do projeto original (DeskcommCRM, PR #3832 de @webtecnica), adaptado.

## [4.45.0] — 2026-11-03

### Adicionado

- **Conferência de horário da agenda, em observação** Uma nova conferência antes do envio compara cada dia e horário que o assistente
  escreve ao cliente com o que a agenda devolveu. Numa resposta em que ele
  consultou a agenda, todo horário com data precisa ter vindo dessa consulta ou
  ser um compromisso que o cliente já tem. Sem consulta, só o horário que ele
  oferece ("tenho 05/11 às 10h") é conferido. A mesma conferência pega "está
  agendado" ou "está confirmado" quando nenhuma marcação foi gravada naquela
  resposta.

  Nesta versão ela entra em observação: não barra nada, e a mensagem sai como
  antes. O registro de cada envio (`before_send_traces`) anota o que ela teria
  barrado, como `observado:horario_sem_fonte` ou
  `observado:agenda_confirmou_sem_marcar`. A regra ainda erra em frases comuns de
  recusa, de lembrete e de duração, e o bloqueio só deve ser ligado depois de
  medir esses registros em conversas reais.

  Falar do compromisso que o cliente já tem não deveria contar. Duração, horário
  de chegada, horário de funcionamento, faixas como "das 8h às 18h" (e o fim de
  "14h às 15h"), término previsto, eventos, promoções, horário de remédio,
  resultados e confirmação de pagamento não deveriam ser conferidos, mas a regra
  depende de listas de palavras e ainda erra em frases comuns desses tipos, como
  "venha às 8h45" ou "encerramos às 12h". Recusar o horário que
  o cliente pediu ("às 15h não tenho vaga, mas tenho às 16h") passa, e o horário
  oferecido no lugar continua conferido. No repasse da resposta de um caso, só a
  afirmação de que está agendado é conferida: o horário que a equipe combinou fora
  da agenda pode ser repassado.

  Para ligar o bloqueio, ponha `HORARIO_DA_AGENDA_MODO=barrar` no `.env` e recrie o
  app e o worker. Barrando, o assistente refaz a resposta; se insistir, ela sai
  sem horário, ou só com o horário marcado naquela resposta, ou, na confirmação,
  só com o compromisso que o cliente já tem. O motivo aparece na linha do tempo
  do lead e no aviso do Inbox. A conferência aparece no painel Segurança do
  agente e só vale para agentes com ferramenta de agenda. Nada precisa ser feito
  na instalação para atualizar.

  Portado do projeto original (DeskcommCRM, PR #3596 de @fillipeagra-cyber), adaptado.

### Alterado

- **"Sugerir resposta" propõe um texto quando o agente ficaria em silêncio** No Inbox, quando alguém clica em "Sugerir resposta" numa conversa com mensagem do
  cliente ainda sem resposta e o agente, seguindo o próprio roteiro, ficaria em
  silêncio, ele agora recebe um pedido explícito: uma pessoa da equipe pediu um texto
  para essa conversa. A sugestão aparece para revisão, como qualquer outra.

  Isso custa uma chamada a mais ao modelo, e só no clique. Quando uma regra de
  conteúdo, de janela ou de ritmo recusa a resposta, quando a geração falha e quando
  a conversa já foi respondida, a sugestão continua vazia, como antes. O texto
  aprovado passa pelas mesmas conferências antes de sair, e nada é enviado sem a
  aprovação de quem pediu.

  O atendimento automático e os rascunhos que o agente escreve sozinho no modo
  "Assistido: revisar antes de enviar" não mudaram. Nada precisa ser feito na
  instalação.

  Portado do projeto original (DeskcommCRM, PR #3557 de @webtecnica, issue #3281), adaptado: só no clique, sem a correção de texto solto da prévia (PR #3093), que este fork ainda não tem.

### Corrigido

- **O agente espera a transcrição do áudio que chega logo depois da mensagem** Quando o paciente escrevia uma mensagem e mandava um áudio logo em seguida, a
  resposta ao texto podia começar antes de o áudio virar texto. O agente lia o
  áudio como "[audio]", e a resposta deixava de fora o que o paciente tinha dito.

  Agora, antes de escolher o agente e de escrever a resposta, o sistema confere se
  há áudio, foto ou documento da conversa ainda sendo transcrito e espera por ele,
  dentro do mesmo teto de 2 minutos que já valia. Assim o agente certo responde ao
  texto e ao áudio de uma vez.

  Passado o teto, a resposta sai sem o texto, como antes, e o registro do worker
  diz que a espera terminou no teto. Se a mídia que não ficou pronta tem a própria
  resposta a caminho, a resposta desatualizada é descartada e só uma sai.

  A primeira resposta pode demorar alguns segundos a mais numa conversa com áudio
  recém-chegado. Nada precisa ser feito na instalação.

  Portado do projeto original (DeskcommCRM, PR #3841 e PR #3846 de @webtecnica).

- **Confirmação sem agendar é conferida, remarcação não duplica e turno mudo se corrige** Uma resposta que abre a frase com "Confirmado", "Agendado" ou "Marcado", com dia e
  horário, agora é conferida antes do envio quando nada foi marcado naquela resposta,
  mesmo que o assistente tenha consultado a agenda — também quando o dia e o horário
  vêm no cartão das linhas de baixo (📅 e 🕒). O mesmo vale para "Remarcado", "troca
  feita" ou "foi alterada para" quando a remarcação não foi gravada. Confirmar a
  presença ou lembrar um horário que o cliente já tem deveria passar; lembrete
  com duração ou com oferta de retorno na mesma frase ainda é pego quando o
  bloqueio está ligado. A regra
  mora na conferência de horários da agenda, a mesma que aparece no painel
  Segurança do agente, e entra em observação junto com ela: só barra com
  `HORARIO_DA_AGENDA_MODO=barrar`.

  As descrições das ferramentas de agenda passam a mandar a remarcação mover o mesmo
  compromisso, em vez de marcar um segundo e deixar o antigo no lugar.

  Quando um envio é recusado por uma regra de texto e a resposta termina sem nenhuma
  mensagem ao cliente, o assistente recebe uma única nova tentativa, agora com passos
  suficientes para consultar a agenda e responder. Nada é tentado de novo quando o
  contato pediu para sair, é interno, está com a equipe ou foi anonimizado, quando a
  janela de envio fechou, quando a resposta ficou desatualizada porque o cliente
  escreveu de novo, ou quando a guarda de repetição barrou a mensagem. A orientação
  de remarcar dessa nova tentativa só vai aos agentes que listam e remarcam
  compromissos. Nada precisa ser feito na instalação.

  Portado do projeto original (DeskcommCRM, PR #3673 de @victor-will), adaptado.

- **"Sugerir resposta" escreve o rascunho na voz do atendente** No Inbox, o botão "Sugerir resposta" roda o agente da conversa para escrever o
  rascunho que o atendente revisa e envia. Até aqui o agente recebia a mesma
  instrução da aba "Teste" do agente e seguia o próprio roteiro de atendimento
  automático. Numa conversa já assumida, o rascunho saía como fala da assistente,
  em terceira pessoa ("vou avisar o atendente e ele já te responde"), e o
  atendente tinha de reescrever.

  Agora o rascunho é pedido em primeira pessoa, como o atendente que vai enviar,
  sem falar como IA e sem propor passar o atendimento a outra pessoa. Os
  rascunhos que o agente escreve sozinho no modo "Assistido: revisar antes de
  enviar" saem na mesma voz.

  A aba "Teste" do agente e o atendimento automático não mudaram. Nada precisa
  ser feito na instalação.

  Portado do projeto original (DeskcommCRM, PR #3763 de @webtecnica, issue #3757).

## [4.44.1] — 2026-11-02

### Corrigido

- **Tela de chaves avisa quando falta o Operador de agenda** Os escopos `agenda:reschedule` (remarcar) e `agenda:outcome` (marcar como realizado) só
  funcionam com o papel `role:ai_operator`. Sem ele, a chave era criada normalmente e cada
  chamada voltava "Role 'agent' insufficient". Agora a tela de criação de chave mostra um aviso
  assim que um desses escopos é marcado sem o Operador de agenda, e o aviso some quando ele é
  marcado. A chave continua podendo ser criada; o aviso só evita o tropeço.

## [4.44.0] — 2026-11-02

### Adicionado

- **Integração do prontuário pode marcar o compromisso como realizado** Quando o profissional finaliza a consulta no prontuário, a integração pode registrar o
  compromisso como "Realizado" na Agenda, sem alguém repetir o clique. Para isso há um escopo
  novo de chave, `agenda:outcome` ("Prontuário: marcar compromisso como realizado"), que abre
  só a ferramenta `crm_set_appointment_outcome` e só para o desfecho `completed`.

  A porta é estreita: não registra falta, não remarca, não cancela, só alcança compromisso da
  organização da chave que já começou, e repetir a chamada não muda nada. O compromisso fica
  com a origem "integração" (não finge ser uma pessoa), e a auditoria guarda a chave e o nome do
  profissional informado (`performed_by_name`). O acompanhamento pós-consulta dispara igual ao
  da presença confirmada pela equipe. Quem não cria uma chave com esse escopo não vê diferença.

## [4.43.1] — 2026-11-02

### Corrigido

- **O botão Testar do agente volta a consultar a lista de atendimentos** No botão Testar do agente, a lista de atendimentos da agenda ficava bloqueada por um nome
  escrito errado. Sem ela, a IA não descobria o atendimento pedido (por exemplo, um procedimento)
  e respondia sem consultar os horários livres. O atendimento real pelo WhatsApp não era afetado.
  Nada a fazer na instalação.

## [4.43.0] — 2026-11-02

### Adicionado

- **Chave de integração só para o Financeiro** Em Configurações › Chaves de integração há uma opção nova, `financeiro:contatos`. Uma chave
  criada só com ela deixa o Financeiro ler o nome, o telefone e o e-mail de um contato, e mais
  nada: ela não lê conversas, não lista contatos e não usa as ferramentas dos agentes de IA.

  Quem já tem uma chave do Financeiro com `mcp:read` não precisa fazer nada: ela continua
  funcionando. Para trocar pela chave nova, crie uma chave só com `financeiro:contatos`, coloque-a
  no Financeiro e depois revogue a antiga.

## [4.42.0] — 2026-11-02

### Adicionado

- **Conversões do Google Ads para quem chegou ao WhatsApp por anúncio do Google** Clique em anúncio do Google que abre o WhatsApp não carrega o `gclid` até o CRM, então
  nenhum contato nascia marcado como Google e a conexão de conversões do Google nunca tinha o
  que enviar. Agora o site pode gravar o id do clique (`gclid`, `gbraid` ou `wbraid`) com um
  código curto em `POST /api/v1/publico/clique-google/{token}` e terminar a mensagem
  pré-preenchida com "Cód. ABC123". Quando a mensagem chega, o CRM consome o código (uma vez,
  até 90 dias) e marca o contato como vindo do Google; o agendamento e o sinal pago desse
  contato passam a ser avisados ao Google Ads com o id do clique.

  Com id de clique, só ele vai ao Google: telefone e e-mail não saem. O `{token}` é a coluna
  `click_capture_token` da conexão do Google Ads. A variável opcional `CLIQUE_GOOGLE_ORIGENS`
  libera o CORS para o domínio do site; sem ela a rota grava do mesmo jeito. Quem não usa o
  site com código não vê diferença.

## [4.41.0] — 2026-11-02

### Adicionado

- **Regra de automação e follow-up escolhem o que fazer quando o contato tem horário marcado** Até aqui, todo envio automático para quem tinha um compromisso pendente ou confirmado na
  agenda ficava adiado até o horário, mesmo que o compromisso fosse daqui a meses. Agora as
  ações de enviar mensagem (texto e IA) de uma regra e a configuração de follow-up do agente
  aceitam `quando_ha_compromisso`: `adiar` (o padrão, igual a antes), `enviar` (a agenda não
  segura este envio) ou `nao_enviar` (o envio é pulado e registrado com o motivo
  `compromisso_na_agenda`).

  O pulo vale nos três caminhos de envio: regra de automação, texto fixo do follow-up e o
  worker do follow-up. Numa regra, a aba Atividade mostra o motivo; no follow-up, a inscrição
  é encerrada com esse motivo. Se o pulo acontecer com a mensagem já criada, ela aparece no
  Inbox com o selo "Pulada pela agenda", sem o botão "Tentar de novo", porque reenviar
  furaria a escolha.

  Opt-out, janela do número e limite diário continuam valendo sempre. A escolha ainda não tem
  controle na tela: por enquanto ela é gravada pela API da regra e pela configuração do
  agente. Quem não configura nada não vê diferença.

  Portado do projeto original (DeskcommCRM, PR #3818, #3840, #3850 de @webtecnica).

### Corrigido

- **Menos avisos falsos de promessa na Central, encerrar caso sem avisar o cliente e resposta ao paciente fora do limite do dia** Portado do projeto original (DeskcommCRM):

  - quando o agente só oferece atendimento humano ("Quer que eu encaminhe para a
    equipe?"), isso deixa de contar como promessa de humano, inclusive com uma
    abertura curta de reconhecimento antes ("Entendi! Quer que eu encaminhe para
    a equipe?"). Antes o envio era vetado e podia virar caso automático e aviso
    de promessa não cumprida na Central. Qualquer frase que prometa algo de fato
    continua sendo conferida (PR #2629 de @vitorlacerdadigital, a parte da
    pergunta de consentimento, e PR #3740 de @webtecnica);
  - "Já encaminhei!" ou "Pronto, encaminhado!" sem dizer o quê passa a contar
    como promessa de humano e só sai se alguém tiver sido acionado de fato.
    "Já te encaminhei o link" segue livre (PR #3786 de @melgarafael);
  - na tela do caso aparece a opção "Encerrar sem avisar o cliente", para o caso
    que perdeu o sentido. A nota é obrigatória e fica só no caso; o caso vira
    cancelado, os avisos da Central daquele caso (inclusive o lembrete de caso
    parado) somem na hora e nada é enviado ao cliente. A mesma ação existe em
    `POST /api/v1/ai/cases/{id}/close` (PR #3819 de @webtecnica);
  - o limite diário do número (aquecimento e Conexões, Proteção de envio) passa a
    contar só as mensagens que o número inicia: primeira mensagem, follow-up e
    campanha. A resposta a quem acabou de escrever não conta e não fica mais para
    o dia seguinte; a janela de resposta e o intervalo entre mensagens continuam
    valendo. Migration 0399, aplicada pela atualização normal (PR #3769 de
    @ZvisionAutomations).

  Nada precisa ser feito na instalação.

## [4.40.0] — 2026-10-28

### Adicionado

- **O Inbox lembra o número e o Não lidos que você escolheu** Quem atende um setor com um número só precisava escolher o número e ligar **Não lidos** toda vez que recarregava o Inbox. Agora os dois filtros ficam lembrados neste navegador, separados por organização: ao reabrir, o Inbox volta como você deixou. Desligar o filtro apaga a lembrança. Busca e etiqueta continuam valendo só para a visita. Não é preciso mexer em nada na VPS.

  Portado do projeto original (DeskcommCRM, PR #3535 de @melgarafael, a partir do #3402 de @xxfabioxx12).

- **O lembrete de caso parado vale para cada espera e tem cadência ajustável na Central** A Central já lembrava a equipe do caso que espera uma decisão: depois de 24 horas, até três avisos. Mas a conta era da vida inteira do caso, então um caso que já tinha recebido os três avisos, foi ao cliente e voltou para a equipe nunca mais era lembrado. Agora cada espera tem o seu próprio relógio: ele começa quando o caso chega à equipe, recomeça quando o cliente responde, e o limite de avisos vale para cada espera.

  Quem administra a conta encontra na **Central de avisos** o cartão **Lembrete de caso parado**, para desligar o lembrete ou escolher de quanto em quanto tempo ele chega (de 1 hora a 3 dias) e quantos avisos cada espera recebe. O padrão continua o de antes (ligado, a cada 24 horas, três avisos), então nada muda sozinho na atualização. Os casos que já estão esperando começam a contar a partir da atualização e não recebem de novo avisos que já receberam, para ninguém levar uma rajada de lembretes de uma vez. O lembrete continua só na Central, sem WhatsApp.

  Portado do projeto original (DeskcommCRM, PR #3399 de @melgarafael), a partir da ideia e da primeira versão de @Atlasads no pedido #2584.

- **Tarefas ganha o filtro "Minhas", e o Início abre direto nas suas tarefas** A tela de Tarefas ganha o seletor "Minhas | Todas". Os itens de tarefa do Início ("Meu dia") abrem a tela já em "Minhas". No celular, os botões e a caixa de concluir ficam do tamanho do dedo, e o calendário de tarefas não é oferecido (as sete colunas não cabem na tela; a lista segue igual), nem quando ele foi escolhido no tablet deitado e o aparelho é girado. No computador, a única mudança é o seletor. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3254 de @melgarafael). Lá o lembrete de prazo e o push de tarefa nova também abrem em "Minhas"; este fork ainda não tem esses avisos, então o endereço entrou no Início.

- **Cada resposta rápida escolhe se aparece na barra do Inbox** Cada resposta rápida agora tem **Mostrar na barra do Inbox**, ligado por padrão (toda resposta que já existe nasce marcada). Desmarcar tira o botão da barra "Respostas rápidas" do Inbox **sem** tirar a resposta do atalho `/`, que segue listando todas. A barra continua recolhida por padrão, com busca, e na ordem que a tela de respostas rápidas define ao arrastar. Nada a fazer na atualização: a coluna nova entra sozinha.

  Portado do projeto original (DeskcommCRM, PR #3311 de @webtecnica, issue #3282). O recolhimento da barra que vinha junto não foi portado: este fork já tinha a barra recolhida com busca.

- **Cadastrar contato ou negócio agora pode já abrir a conversa** Quem cadastra um contato ou um negócio e atende em seguida tinha de sair da tela, ir ao
  Inbox, clicar em "Iniciar conversa" e procurar o contato de novo. Agora os dois cadastros
  têm o botão **"Salvar e iniciar conversa"**: ele salva e cai direto na conversa daquele
  contato, já atribuída a quem cadastrou — o mesmo caminho do Inbox (`open-with-contact` e `claim`), então a conversa não nasce órfã.

  Quem só quer cadastrar continua com o botão de sempre, que não abre conversa nenhuma. E a
  permissão não muda de lado: sem papel de atendente o servidor recusa, a tela mostra o
  motivo e não navega. Contato sem telefone não abre conversa 1:1, e a tela diz por quê.

  Portado do projeto original (DeskcommCRM, PR #3547 de @melgarafael, a partir do #3528 de @webtecnica).

- **A tela de Tarefas filtra por responsável** O seletor "Minhas | Todas" da tela de Tarefas virou o seletor "Responsável": Todos, Minhas, cada pessoa da equipe e Sem responsável. Antes dava para ver só as suas ou as de todo mundo; agora dá para ver só as de um colega, ou as que ainda não têm dono. O filtro vale também para a visão de calendário e é aplicado na própria consulta (a lista não perde tarefas por causa do limite de 500). O Início continua abrindo a tela em "Minhas", e uma tarefa criada com uma pessoa escolhida no filtro já nasce com ela como responsável. A API `GET /api/v1/tasks` passa a aceitar, em `assigned_to`, além de `me`, o id de um membro ou `ninguem`.

  Portado do projeto original (DeskcommCRM, PR #3280 de @flaviosiq).

- **Texto de reserva para variáveis das mensagens** Agora dá para escrever `{{primeiro_nome|"aluno"}}` numa mensagem: se o contato não tiver o dado, sai o texto entre aspas ("Oi aluno!") em vez de a variável ficar vazia ou a pessoa ficar de fora. Vale nas respostas rápidas do Inbox, no WhatsApp e no e-mail das automações, no texto fixo do follow-up, nos modelos de mensagem da API de operação e na campanha de texto livre. Aspas retas ou curvas, de 1 a 100 caracteres, sem chaves nem aspas dentro. Com o dado preenchido, a reserva é ignorada; quem não usa `|` não percebe nenhuma mudança. Nada muda na VPS.

  Portado do projeto original (DeskcommCRM, PR #3535 de @melgarafael, a partir do #3405 de @xxfabioxx12).

### Corrigido

- **Criar contato durante outro cadastro preserva o rascunho** Ao criar um contato dentro de um negócio ou agendamento, o contato volta selecionado
  e os dados ainda em edição são preservados. No negócio, "Salvar e iniciar conversa"
  continua disponível depois de concluir o cadastro. O cadastro avulso de contato
  também conserva esse atalho.

  Portado do projeto original (DeskcommCRM, PR #3547 de @melgarafael, a partir do #3528 de @webtecnica).

- **O inbox acompanha novas mensagens no computador e no celular** Conversas abertas acompanham a última mensagem mesmo quando ela é longa, a página mantém a mesma quantidade de itens ou uma imagem termina de carregar. O próprio envio leva ao final; ao ler o histórico, novas mensagens exibem um aviso com acesso ao fim. Carregar mensagens antigas preserva a posição de leitura e o teclado móvel mantém a conversa visível.

  Portado do projeto original (DeskcommCRM, PR #3209 de @vitorlacerdadigital).

- **O card do negócio não mostra mais "Propõe: Responder o cliente"** A próxima ação que o agente escrevia sem dizer nada — "Responder o cliente", "Atender o lead" — não vira mais proposta no card do funil. O agente já responde a cada mensagem, então a frase ocupava a faixa do card no lugar de "esfriando", da proposta de retomada e da probabilidade, e aprovar aquilo contava como atividade do negócio no radar de risco. Essas frases genéricas são descartadas na gravação, preservando uma proposta anterior, e o agente recebe orientação para propor uma ação concreta. O filtro reconhece uma lista curta de expressões em português e espanhol; não avalia o conteúdo de toda proposta. A ação concreta e a limpeza da proposta continuam como antes, e nada a fazer na atualização. As propostas vazias que já estão gravadas seguem no card até alguém aprovar, ignorar ou o agente reescrever.

  Portado do projeto original (DeskcommCRM, PR #3535 de @melgarafael, a partir do #3458 de @webtecnica).

## [4.39.1] — 2026-10-27

### Corrigido

- **O custo do turno do agente de IA é registrado fracionado, não 1 centavo por chamada** Cada execução do agente arredondava o custo para cima, para o centavo inteiro. Numa
  chamada barata (frações de centavo) isso registrava até 12× o custo real, inflava o
  painel de custo e podia cortar o turno cedo pelo teto de gasto por chamada. Agora o
  custo é gravado como é.

  Portado do projeto original (DeskcommCRM, PR #3394 de @jmpo).

- **O status de entrega do WhatsApp não volta atrás, e a IA não manda bolha invisível** Avisos de entrega do WhatsApp que chegavam fora de ordem (por exemplo, numa reconexão)
  podiam fazer uma mensagem lida voltar a "entregue", ou uma enviada voltar a "enviando".
  Agora o status só anda para a frente, e um erro devolvido pelo WhatsApp depois de aceitar
  a mensagem aparece como falha com explicação, em vez de deixá-la presa em "enviando".
  A IA também deixa de mandar bolhas feitas só de caracteres invisíveis.

  Portado do projeto original (DeskcommCRM, PR #3475 de @melgarafael, parte de #3469 de @paulolimajr77).

- **As telas de entrar, cadastrar e verificar não ficam presas em "Entrando…"** Quando a resposta do servidor não chegava, os formulários de autenticação (entrar,
  verificação em duas etapas, cadastro, esqueci a senha, nova senha, código de
  recuperação, recuperar empresa e ativar a verificação) ficavam com o botão em
  "Entrando…"/"Verificando…" para sempre. Agora, depois de 20 segundos sem resposta, a
  tela avisa e oferece recarregar a página. O teto é uma defesa: a causa da demora não foi
  identificada.

  Portado do projeto original (DeskcommCRM, PR #3398 de @melgarafael, a partir do #2429 de @LeonardoMarcelo).

## [4.39.0] — 2026-10-27

### Adicionado

- **Cor do menu lateral por organização** Em Configurações › Marca há um campo novo, "Cor do menu lateral". Em branco, o menu continua
  com o verde de fábrica, qualquer que seja a cor da marca: quem não mexer não vê nada mudar.

  Com uma cor escolhida, o menu dessa organização passa a usá-la nos temas claro e escuro, e o
  degradê da base acompanha o mesmo matiz. O botão "Usar a cor da marca" sugere um tom escuro com
  o matiz da sua marca. Se a cor escolhida for clara demais, o sistema a escurece até o texto do
  menu passar de 4,5:1, e a tela avisa quando isso acontece.

### Corrigido

- **A resposta pronta registra por que não foi usada** Quando uma mensagem não recebe a resposta pronta, o log do atendimento agora diz o motivo (por exemplo, abaixo do limite de semelhança ou mais de um assunto) e a semelhança encontrada. Antes essas recusas eram silenciosas, e não havia como calibrar o limite. O texto do cliente nunca vai para o log. Nada a fazer na atualização.

## [4.38.1] — 2026-10-25

### Corrigido

- **O build não depende mais das fontes do Google** As fontes do sistema (Inter, Cormorant Garamond, IBM Plex Mono e as da vitrine de design) agora vão dentro da imagem, em vez de serem baixadas do Google durante a construção. A construção da imagem deixava de funcionar de vez em quando quando o Google demorava a responder; isso não acontece mais. A aparência das telas é a mesma. Nada a fazer na atualização.

## [4.38.0] — 2026-10-25

### Adicionado

- **Bônus da equipe: placar, fila do dia e registro de ligação** Nova tela em Análise › Bônus. O dono da organização liga o programa e
  escolhe quem participa, os valores e as metas; só essa pessoa vê a configuração,
  e pode passar a função a outra. Se quem aprova sair da equipe, o dono da
  organização assume a função pela própria tela. Cada participante vê o próprio
  placar do mês e a fila do dia (leads antigos para chamar pelo CRM e pacientes
  para ligar, com o registro do resultado). As tarefas passam a guardar a hora em
  que foram encerradas, e trocar o prazo de uma tarefa já vencida fica registrado.
  Nada muda para quem não liga o programa.

## [4.37.0] — 2026-10-25

### Alterado

- **O aviso de passagem para a equipe diz quando ela volta** Quando a IA passa a conversa para uma pessoa ou abre um caso fora do expediente, o cliente agora ouve quando a equipe retorna: "hoje a partir das 14h", "amanhã" ou o dia da semana ("na segunda-feira"). Antes ele lia só que não havia ninguém livre, sem saber se a resposta viria em minutos ou dias.

  O horário vem de "Atendentes e horários": vale o início mais cedo entre as jornadas de quem está ligado para receber conversas, no fuso da organização. Dentro do expediente, sem horário configurado ou com alguém que atende sem horário, o texto é o mesmo de antes. Feriados não são considerados. Nada a fazer na atualização.

## [4.36.0] — 2026-10-23

### Adicionado

- **Mensagem apagada fica cinza, diz quem apagou, e o apagamento pelo aplicativo entra na auditoria** Quando alguém apaga uma mensagem ("apagar para todos"), a bolha agora sai das cores da conversa e vira cinza, com o aviso dizendo quem apagou: o contato ou o atendente. Antes, a única diferença era o texto mais apagado. A auditoria passa a registrar quem apaga pelo aplicativo do WhatsApp (o contato, ou o próprio número da clínica pelo celular), que não deixava rastro nenhum. Um aviso repetido pelo WhatsApp não gera um segundo registro. A trilha guarda o evento, nunca o texto da mensagem. O texto apagado continua fora da conversa e do PDF da conversa, como antes.

  Portado do projeto original (DeskcommCRM, PR #3279 de @webtecnica).

- **Com o painel do contato recolhido, a lista de conversas pode ficar mais larga** Com o painel do contato recolhido, o divisor da lista de conversas passa a usar o espaço que o painel liberou: arrastando ou pelas setas do teclado, a lista chega à largura máxima dela. Ao abrir o painel de novo, a lista volta a respeitar o espaço mínimo da conversa. Com o painel aberto nada muda, e a largura que cada pessoa ajustou continua guardada do mesmo jeito.

  Portado do projeto original (DeskcommCRM, PR #3152 de @webtecnica).

- **O e-mail da automação pode ir para uma pessoa da equipe** Na ação "Enviar e-mail" das automações, o destinatário ganha a opção "E-mail de uma pessoa da equipe": você escolhe a pessoa na lista da equipe, e o e-mail vai para o endereço cadastrado no acesso dela, sem digitar endereço na regra. Com o gatilho "Quando um negócio for ganho", serve para avisar alguém da equipe da venda fechada. O vínculo com a empresa é conferido na hora do envio: quem foi removido da organização não recebe, e a aba Atividade diz por quê. Os limites de envio por regra e por organização valem igual. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #2834 de @webtecnica), só a parte do e-mail. A ação "Mensagem para a equipe" pelo WhatsApp de Avisos e a variável {{resumo}} dependem de peças que este CRM ainda não tem e ficaram para depois.

- **No chat, uma mensagem pode ser encaminhada para outra conversa** A bolha ganha o botão Encaminhar, ao lado do Responder: escolha a conversa de destino entre as conversas já carregadas na lista, e a mensagem vai para lá pelo mesmo caminho do envio normal, com texto e mídia (a mídia é copiada para a conversa de destino). Quando a mídia ainda não chegou ao CRM, a recusa pede para tentar de novo em instantes; a mídia que nunca poderá ser encaminhada, como a proposta em PDF ou a imagem que a retenção já apagou, recebe uma recusa própria. Dois toques seguidos encaminham uma vez só, e quando o envio para o destino falha o aviso diz isso, com o motivo. Mensagem apagada não se encaminha.

  Portado do projeto original (DeskcommCRM, PR #2841 de @webtecnica).

- **Escolha do número que envia os lembretes da Agenda** Em Configurações › Agenda há um novo campo, "Número que envia os lembretes". No padrão, "Automático (como hoje)", nada muda: o lembrete continua saindo pelo número da conversa em que o horário foi marcado, ou pelo da conversa mais recente do cliente, ou pelo primeiro número conectado.

  Com um número escolhido, todos os lembretes saem por ele, mesmo quando o cliente conversou por outro número da organização. Se o número escolhido estiver desconectado ou não puder enviar naquele momento, o lembrete sai pela regra automática, para o cliente não ficar sem aviso, e o motivo fica no log. A troca fica registrada na auditoria. Nada a fazer na atualização.

- **Recolher o painel do contato no Inbox** O painel do contato, à direita da conversa, ganhou o botão de recolher no alto, com o mesmo ícone do recolher do menu da esquerda. Recolhido, ele vira um trilho estreito com o botão de expandir, e a conversa fica com a largura que era do painel. A escolha fica lembrada neste navegador e já vale ao abrir o Inbox de novo. No celular nada muda: a ficha continua abrindo pelo botão Ficha.

  Portado do projeto original (DeskcommCRM, PR #3043 de @webtecnica).

- **Mensagem que falhou mostra o motivo e pode ser enviada de novo pela própria conversa** A bolha que falhou passa a dizer o motivo em frase legível (antes ficava só num balão que o toque não abre) e ganha o botão "Tentar de novo", também no celular. Quando a mensagem pode ter chegado ao cliente, a tela pede confirmação antes de enviar de novo; o reenvio usa a mesma mensagem, então dois toques nunca mandam duas vezes. Mensagem da IA parada sem conexão passa a dizer "Aguardando conexão", porque sai sozinha quando o número volta; a do atendente diz "Não enviada: sem conexão" e fica com o botão, porque ninguém a reenvia sozinho. Mensagens da IA continuam sem botão, porque já têm quem tente de novo. Cada reenvio fica registrado na auditoria. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3192 de @melgarafael).

- **Respostas rápidas na ordem que você define, por arrastar e soltar, e o Inbox segue a mesma ordem** Na tela de Respostas rápidas, cada resposta que você pode editar ganhou uma alça de arrastar: solte em outro lugar do mesmo assunto e a ordem nova fica gravada, inclusive ao recarregar a página. Editar o texto de uma resposta não a leva mais para o topo. No Inbox, a barra "Respostas rápidas" e a lista que abre ao digitar / no campo mostram a mesma ordem da tela. Na atualização, a ordem que a tela mostra hoje é preservada, assunto por assunto; por isso, no Inbox, as respostas passam a aparecer agrupadas como na tela, em vez da mais editada primeiro. Resposta nova entra no topo. Com uma busca ativa, a alça some até a busca ser limpa. Só a posição muda: título, texto, atalho e imagens ficam como estão. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3261 de @webtecnica).

- **Cadastro de contato aceita o telefone como o brasileiro escreve e grava o +55 sozinho** O Novo contato e a edição da ficha aceitam `(42) 99873-7374`, `42998737374`, fixo como `(42) 3333-4444` e o número colado com `55` sem o `+`, e gravam em formato internacional, como antes. DDD inválido e tamanho errado continuam recusados, com os dois exemplos na mensagem; número com `+` mantém o país digitado. Vale também para a API de contatos. O rótulo do campo vira "Telefone (DDD + número)". Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3305 de @webtecnica).

### Alterado

- **No celular, a conversa aberta ocupa a tela inteira e o voltar leva de volta à lista** No celular, a conversa aberta cobre a barra de cima e sobra mais altura para as mensagens; o aviso de WhatsApp desconectado continua visível. Com o teclado aberto, a fileira de ações sai da frente. Tocar em Conversas, ou o gesto de voltar, devolve a lista em vez de sair do Inbox. Assumir vem primeiro, os botões têm tamanho de dedo, o telefone fica só na ficha e os campos não ampliam a tela no iPhone. No computador o Inbox fica igual, mas em qualquer tela os avisos do topo ficam presos no alto, um abaixo do outro, e a página deixa de ficar maior que a tela.

  Portado do projeto original (DeskcommCRM, PR #3190 de @melgarafael).

- **Dossiê do negócio com os campos antes da linha do tempo e seções recolhíveis** O dossiê do negócio passa a mostrar Dados do negócio, Tarefas e Linha do tempo, nessa ordem. Os campos do funil deixam de ficar atrás de uma linha do tempo que só cresce com o uso. Dados do negócio e Linha do tempo podem ser recolhidas, e a escolha fica lembrada neste navegador (outro computador ou navegador abre tudo aberto). Com a linha do tempo recolhida aparecem as três entradas mais recentes e um "Ver tudo". Fechar Dados do negócio no meio de uma edição não perde o que foi digitado, e o atalho "Editar campos" abre a seção se ela estiver fechada.

  Portado do projeto original (DeskcommCRM, PR #3232 de @webtecnica).

- **Sugerir resposta fica à vista no Inbox, e o bloco da assistência só aparece com sugestão** No campo de resposta do Inbox, "Sugerir resposta" passou a ser um ícone na linha de ações, ao lado do emoji: um clique pede a sugestão ao agente, sem abrir a faixa de cima. O bloco "Assistência do agente" só aparece quando há sugestão para revisar, sendo preparada, aprovada ou enviando, e sai quando ela é enviada ou rejeitada. A confirmação de que a sugestão foi aprovada ou rejeitada aparece como aviso no canto da tela. O botão que abre a faixa com Responder e Nota interna ganhou o ícone de três pontos. Nada muda no que é enviado ao cliente.

  Portado do projeto original (DeskcommCRM, PR #3234 de @webtecnica).

### Corrigido

- **Quem não tem nome no cadastro aparece como "Atendente sem nome", e não como um código** Membro da equipe sem nome cadastrado aparecia no "Transferir para" e na lista de menções da nota interna como "Atendente" seguido dos oito primeiros caracteres do identificador interno, e esse código ia gravado na nota e na notificação de quem foi mencionado. Agora os dois lugares mostram "Atendente sem nome". Quem tem nome cadastrado continua aparecendo pelo nome. Dois membros sem nome mostram a mesma linha: no "Transferir para", o papel ao lado ajuda a escolher, e cadastrar o nome resolve de vez.

  Portado do projeto original (DeskcommCRM, PR #3298 de @webtecnica).

- **"Lead atribuído a você" só avisa quando o responsável muda de verdade** O aviso de negócio atribuído (e os de ganho e perdido) aparecia para quem já era o responsável a cada novidade do negócio. Agora ele sai só quando o responsável (ou o status) muda em relação ao que a sua tela viu; num negócio que a tela ainda não tinha visto, sai quando a própria atualização foi a atribuição a você, o ganho ou a perda. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3183 de @webtecnica). No CRM da clínica o negócio ainda não visto também avisa, pelo horário da atribuição gravado nele.

- **Códigos de recuperação passam a funcionar no login, e gerar novos leva ao código do aplicativo** Os códigos de recuperação da verificação em duas etapas nunca funcionaram: "Perdi acesso ao autenticador" recusava qualquer código. Agora cada código entra uma vez, aceita minúsculas, espaço e hífen, vale só na conta que o gerou e é protegido pelo segredo da instalação (`INTERNAL_SECRET`; trocá-lo invalida os códigos emitidos). Depois de 5 tentativas erradas na mesma conta em 15 minutos, a tela recusa até a janela passar. Quem guardou códigos antigos precisa gerar novos em Configurações › Segurança.

  Gerar códigos, e cadastrar outro autenticador numa conta que já tem um, pedem o código de 6 dígitos nesta sessão: sem ele, a tela leva ao código e volta para Segurança. Se os códigos não puderem ser gravados, a tela avisa em vez de mostrar códigos que não valem.

  Portado do projeto original (DeskcommCRM, PR #3339 de @melgarafael). No CRM da clínica o código fica preso à conta que o gerou, porque a mudança de banco do original ainda não entrou.

- **No celular, a tecla de retorno quebra linha e o áudio que o aparelho não toca é convertido na hora** Na tela de toque, a tecla de retorno quebra a linha e quem envia é o botão (Ctrl ou Cmd + Enter também envia). Os botões do compositor têm tamanho de dedo, o emoji sai da frente (o teclado já tem) e, com o teclado aberto, a sugestão do agente sai da frente, menos quando é ela que está sendo editada. A nota de voz gravada no iPhone chega como nota de voz também nos canais oficiais, e o áudio recebido que o iPhone não toca (sistema anterior ao iOS 18.4) é convertido na hora, sem ficar guardado. No computador nada muda. Nada a fazer na atualização: o conversor já vem na imagem.

  Portado do projeto original (DeskcommCRM, PR #3191 de @melgarafael).

- **CPF ou e-mail já usado por outro contato responde 409, não "erro interno"** Ao criar um contato com um CPF que já pertencia a outro contato da mesma organização, a API devolvia 500 com `duplicate key value violates unique constraint "uniq_contacts_org_cpf"` e a tela mostrava "Erro interno" para um simples duplicado. O mesmo acontecia ao editar um contato com o e-mail (ou o telefone) de outro. Agora o CPF, o e-mail e o telefone respondem igual, na criação e na edição: 409 `contact_exists` com o `contact_id` de quem já tem o dado, e a tela mostra "Já existe um contato com este CPF." (ou e-mail, ou telefone). Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3197 de @webtecnica).

- **As etiquetas sugeridas no Inbox filtram pelo que se digita, e as mais usadas vêm primeiro** Nos editores de etiquetas do Inbox (da conversa e do contato), as sugestões eram sempre as oito primeiras em ordem alfabética, e o que se digitava não entrava no filtro: quem procurava "retorno" não via "retorno-30-dias" e acabava criando uma etiqueta nova com outra grafia. Agora as sugestões filtram pelo texto digitado com a mesma régua da busca da ficha do contato, sem diferenciar maiúsculas e acentos e casando no meio da palavra, e com o campo vazio aparecem as etiquetas mais usadas na organização. A etiqueta que a conversa ou o contato já tem continua fora da lista. Na ficha do contato, as sugestões com o campo vazio também passam a começar pelas mais usadas.

  Portado do projeto original (DeskcommCRM, PR #3206 de @webtecnica).

- **Mensagem que falhou não mostra mais o texto técnico do canal, e a recusa de um modelo diz a causa** O motivo de uma mensagem que não saiu aparece igual nos cinco lugares (selo "Falhou", linha da bolha, "Tentar de novo", encaminhar e envio de modelo com a janela fechada), sem o texto técnico do canal, como o endereço interno do serviço. A recusa do WhatsApp Oficial mostra a causa em frase ("Os valores enviados não batem com as variáveis do modelo.") ou, sem frase nossa, o texto do WhatsApp com o código, em até 300 caracteres. Acesso expirado e falta de permissão mandam a Conexões; limite de pedidos, modelo fora da lista e modelo alterado ganharam frase própria. O texto original segue guardado na mensagem.

  Portado do projeto original (DeskcommCRM, PR #3336 de @melgarafael).

- **O telefone gravado sozinho na ficha também aciona a regra "Quando um contato ganhar um telefone"** Quando o cliente informa o telefone na conversa e a ficha está sem número, o número entra sozinho no cadastro (com a opção da organização ligada), mas a regra "Quando um contato ganhar um telefone" não rodava por esse caminho. Agora ela roda, com o mesmo conteúdo da edição da ficha e só depois de o número estar gravado. Quem já tinha número, a corrida perdida e o número de outro contato seguem sem disparar.

  Portado do projeto original (DeskcommCRM, PR #3307 de @webtecnica).

  **Para quem tem regras próprias:** se uma regra usa esse gatilho e a opção "Telefone informado pelo cliente entra sozinho na ficha sem número" está ligada, ela passa a disparar também por esse caminho. Antes de atualizar, confira o que ela faz.

- **Automação "contato ganhou telefone" passa a rodar também na ingestão do canal Zernio e no cron de telefones** O gatilho "Quando um contato ganhar um telefone" passa a sair também quando o número chega pela ingestão do canal Zernio e pelo cron que descobre o número por trás da identidade opaca do WhatsApp, uma vez e só se a ficha estava sem número. O cadastro feito pela ingestão do WhatsApp por QR ainda não emite nesta versão, e a junção de dois cadastros continua sem emitir, de propósito.

  Portado do projeto original (DeskcommCRM, PR #3317 de @webtecnica), só a parte que não muda o banco.

  **Para quem tem regras próprias:** uma regra com esse gatilho passa a disparar nesses caminhos, inclusive para contatos antigos sem telefone que o cron ainda vai encontrar. Antes de atualizar, confira o que ela faz.

## [4.35.0] — 2026-10-23

### Adicionado

- **A marcação pede o nome completo de quem só tem o nome do WhatsApp** O prontuário só abre o atendimento com o nome completo no cadastro do paciente, e muitas consultas eram marcadas para quem tinha apenas o nome do perfil do WhatsApp, que costuma ser o primeiro nome ou um apelido. No dia da consulta, o atendimento não abria.

  No "Novo agendamento" da Agenda, quando o paciente escolhido não tem nome completo no cadastro, aparece o campo "Nome completo do paciente", já preenchido com o nome do WhatsApp, para a recepção conferir e completar. Com uma palavra só, o Confirmar não libera. Ao confirmar, o nome vai para o cadastro do paciente, com o registro na auditoria como qualquer edição da ficha, e só depois o agendamento é criado. "Compromisso pessoal, sem cliente" continua igual.

  O que a IA, a API ou o Google marcam não passa por essa tela e continua sendo aceito, para não atrapalhar o atendimento. Esses compromissos aparecem na grade da Agenda com um sinal de atenção ("Falta o nome completo"), e o painel do compromisso mostra o aviso com o campo para completar o nome ali mesmo. Nada a fazer na atualização.

- **Etiquetas de contato interno, para equipe, família e fornecedor não virarem negócio nem receberem a IA** Em Configurações › Etiquetas há um bloco novo, "Etiquetas de contato interno". O contato com uma dessas etiquetas (por exemplo `equipe`, `familia`, `fornecedor`) não vira card no funil, não é atendido pela IA e não recebe as mensagens automáticas dos acompanhamentos. A conversa continua no Inbox, e a equipe responde por lá como sempre, inclusive com resposta aprovada e link de reunião. A lista nasce vazia: até alguém preencher, nada muda. Duas observações: quem já tinha card aberto continua com ele (a etiqueta só impede o próximo), e os acompanhamentos de consulta configurados como "Permitir durante handoff" continuam mandando as mensagens fixas, como fazem hoje para quem está em atendimento humano. As campanhas não olham esta lista. Só gerente ou administrador muda a lista, e cada mudança fica na auditoria.

  Portado do projeto original (DeskcommCRM, PR #2857 de @webtecnica).

### Corrigido

- **A mensagem que o CRM acabou de enviar não pausa mais a IA como se alguém tivesse respondido pelo celular** O WhatsApp devolve ao CRM uma cópia de cada mensagem que sai pelo número. Em dois casos essa cópia deixava de ser reconhecida como nossa e era lida como "uma pessoa respondeu pelo celular": a conversa ficava com "Automático pausado" pelo prazo configurado (5 minutos, por padrão) e ainda tentava nascer no funil como conversa começada pelo celular. O primeiro caso era a cópia que chega de novo depois que o envio já foi dado como enviado, mas sem o código da mensagem gravado. O segundo era a confirmação do envio chegar exatamente enquanto a cópia estava sendo processada. Agora as duas situações são reconhecidas como mensagem do próprio CRM. Mensagem digitada de verdade no aparelho continua pausando a IA, como antes. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3162 e PR #3208 de @webtecnica).

- **O menu automático de outra empresa não passa mais a conversa para uma pessoa** Quando do outro lado da conversa responde um atendimento automático com menu de opções, como "1 - Agendar consulta ... 4 - Falar com um atendente", a opção "Falar com um atendente" era lida como pedido de uma pessoa: a IA respondia ao robô que ia chamar a equipe, a conversa ia para a Fila e abria uma demanda à toa. Agora a mensagem segue para a IA, que reconhece o menu e responde como sempre. O mesmo vale para a mensagem que se apresenta como assistente virtual ou como mensagem automática, e para a resposta que chega no primeiro minuto depois de uma mensagem nossa que abriu a conversa (por exemplo, uma campanha): nesse caso a IA lê a mensagem e decide se chama alguém. Fora disso, o pedido de uma pessoa continua passando a conversa na hora, e a palavra-chave de passagem que você configurou no agente também. Se o robô do outro lado repetir a mesma mensagem, a proteção contra conversa com robô continua parando a IA, como antes. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3189 de @webtecnica).

- **O PARAR que vem depois de uma assinatura em negrito passa a bloquear o contato** Quando quem escreve para a clínica é outra empresa com vários atendentes no WhatsApp Business, a mensagem costuma chegar com a assinatura em negrito na primeira linha (por exemplo, `*Amanda:*`) e o texto na segunda. Se o texto era `PARAR`, o pedido não era reconhecido: o contato não era bloqueado e a IA continuava respondendo. Agora a primeira linha em negrito terminada em dois pontos é tratada como assinatura e o resto da mensagem é conferido pela mesma regra de sempre; a mensagem inteira também continua sendo conferida. As frases de paciente que não são pedido de parar (como "tem como parar a dor?") continuam sem bloquear ninguém, com ou sem assinatura. Limite conhecido: um rótulo em negrito com dois pontos seguido de uma palavra de saída (`*Remédio:*` e depois `parar?`) é lido como assinatura e bloqueia, porque não dá para distinguir de um nome. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3158 de @webtecnica).

- **Quem pede para parar de receber mensagens tem as demandas abertas encerradas** Quando o contato pedia para parar de receber mensagens, o CRM já bloqueava o contato e levava o negócio aberto para perdido com o motivo "Pediu para não receber mensagens". As demandas abertas dele, porém, continuavam abertas e seguiam aparecendo como pendência, convidando a equipe a retomar um atendimento que já tinha acabado. Agora o mesmo pedido também encerra as demandas abertas desse contato, com o desfecho "encerrada pelo cliente", pelo mesmo caminho do botão de encerrar da tela. Demandas já encerradas não são tocadas, e o encerramento fica registrado na auditoria como feito pelo sistema. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3309 de @webtecnica).

- **A conversa passada para a equipe não é mais registrada como opt-out nem como pedido do cliente** O aviso de resposta não enviada já dizia "a conversa está com a equipe" em vez de opt-out desde a versão de 11/10. Faltavam dois lugares. O primeiro era o link de reunião do Google Meet: quando a conversa estava com a equipe (inclusive para contatos marcados como "Sempre atendimento humano"), a entrega era registrada como barrada por uma "trava de segurança" genérica; agora fica registrada como barrada porque a conversa está com a equipe. O segundo era o motivo da passagem: quando a própria IA decidia passar a conversa para uma pessoa sem dizer por quê (faltou informação, ou a regra do prompt mandava), o motivo era gravado como "o cliente pediu uma pessoa", e era isso que aparecia no aviso da Central. Agora fica gravado como "a IA não resolveu sozinha", e o pedido do cliente continua aparecendo como pedido quando ele de fato pediu. O mesmo vale para agentes externos ligados pelo MCP. A IA continua parada nessas conversas exatamente como antes, até alguém usar "Devolver ao automático". Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3318 de @webtecnica), partes 1 e 2. No CRM da clínica a distinção da conversa com a equipe já existia com outro código (`conversa_com_humano`).

- **A IA não diz mais que a equipe foi acionada quando o pedido só foi anotado num caso já aberto** Quando o cliente fazia um pedido novo numa conversa que já tinha um caso do mesmo assunto esperando a equipe, o pedido era anotado nesse caso, sem avisar ninguém. Mesmo assim, se havia alguém da equipe disponível, a IA era autorizada a dizer que alguém continuaria o atendimento em seguida. Quando a equipe já tinha resolvido o assunto direto na conversa sem fechar o caso, ninguém voltava a olhar para ele, e o cliente ficava esperando por quem nunca foi chamado. Agora, nesse caminho, a IA é instruída a não dizer que a equipe foi acionada ou avisada e a não prometer prazo: ela diz que anotou o pedido. O pedido continua anotado no caso aberto, e o primeiro pedido de cada assunto continua abrindo o caso como antes. Para não perder esses pedidos, vale fechar na tela de casos o caso que a equipe já resolveu. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3173 de @webtecnica), adaptado ao caso por assunto do CRM da clínica.

- **Transferir a conversa leva junto o negócio aberto do contato, e assumir dá dono ao negócio sem responsável** Ao transferir uma conversa no Inbox para outra pessoa, só o responsável da conversa mudava: o negócio aberto daquele contato no funil continuava com o responsável antigo, ou sem nenhum, e quem recebeu o atendimento não achava o card no filtro "Responsável". Agora a transferência também passa o negócio aberto do contato para a nova pessoa, como se a troca fosse feita na tela do negócio. Se o contato tem mais de um negócio aberto, nenhum é alterado (escolher entre eles fica com a equipe); sem negócio aberto, nenhum card é criado; e se o card já era de quem passou a atender, nada é regravado. Assumir a conversa (inclusive por "Iniciar conversa" e "Continuar por outro número") só dá dono a um negócio aberto que ainda não tem responsável: nunca tira o card de um colega nem de um agente de IA. A regra de visibilidade do funil continua valendo: na visibilidade padrão (cada atendente vê os seus e os sem responsável), quando uma atendente transfere para outra, o negócio não vai junto, porque pela tela do funil ela também não poderia passá-lo; vai junto quando quem transfere é gerente ou administrador, ou quando todos veem tudo. Quando o negócio muda de responsável por aqui, sai o mesmo aviso e o mesmo evento de "negócio atribuído" da troca pela tela, inclusive para webhooks e automações que escutam esse evento. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3216 de @webtecnica).

- **A mensagem que chega fora do horário do agente não conta duas vezes no roteamento** Quando a mensagem do paciente chegava fora do horário de funcionamento do agente (por exemplo, 19h para um agente que atende das 8h às 18h), a resposta era adiada para a abertura, mas o roteador já tinha escolhido o agente e gravado essa decisão. Na abertura, o roteador escolhia de novo e a mesma mensagem aparecia duas vezes nos números de roteamento da tela de evolução da IA. Agora a decisão da primeira vez é reaproveitada: uma mensagem, uma decisão. A resposta ao paciente não muda. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3215 de @webtecnica).

## [4.34.2] — 2026-10-23

### Corrigido

- **A IA não reescreve a mesma frase depois de um "ok" do cliente** Quando o cliente só confirmava ("ok", "sim", "no aguardo", "obrigada"), a IA às vezes
  respondia de novo a mesma ideia com outras palavras, e a guarda de repetição não pegava
  porque o texto não era quase idêntico. Agora, se a última mensagem do cliente é só uma
  confirmação curta e a fala que ele confirmou não era uma pergunta de verdade ("posso marcar
  quinta às 10h?" → "sim" → "marquei quinta às 10h" segue saindo), a guarda compara com mais rigor e
  barra também a paráfrase; o que sai no
  lugar é o mesmo de antes (a frase curta e, se repetir, um caso para a equipe). Quando o
  cliente pergunta algo novo, vale a régua de sempre. O nível é ajustável por
  `AI_REPEAT_GUARD_SIMILARITY_APOS_CONFIRMACAO` (padrão 0.5); quem não mexe no `.env` não
  precisa fazer nada.

## [4.34.1] — 2026-10-23

### Corrigido

- **O funil por origem responde ao painel de anúncios** A rota do funil por origem, publicada na 4.34.0, era barrada pela checagem de sessão antes de conferir a chave do
  painel, como acontecia com qualquer rota fora da lista. Agora ela segue o mesmo caminho do relatório de totais: a chave
  é conferida dentro da rota, e nenhum caminho abaixo dela herda a passagem.

## [4.34.0] — 2026-10-23

### Adicionado

- **O painel de anúncios lê o funil por origem** Rota nova de integração, só de leitura e só com totais: quantos leads, agendamentos, sinais pagos e ganhos (com a receita)
  vieram de anúncio da Meta, do Google, de indicação e do orgânico num período. Usa a mesma chave do relatório de marketing;
  nada muda para quem não configurou essa chave.

## [4.33.2] — 2026-10-23

### Corrigido

- **As chaves temporárias da IA saem da lista de chaves de integração** Em Integrações, Chaves de integração, a lista mostra só as chaves criadas por pessoas. As chaves de 5 minutos que cada
  atendimento da IA cria ficam numa linha recolhida, "Chaves temporárias da IA", com a contagem; abrir mostra a lista,
  com o "Revogado" em cinza, porque é o fim normal delas. Nenhuma chave foi apagada: elas seguem guardadas para a auditoria.

- **"Demandas abertas" volta a fechar no Inbox** Depois do primeiro clique no título, a seção "Demandas abertas" não fechava mais: o foco que o
  próprio clique dava a mantinha aberta, e ela seguia aberta nas conversas seguintes. Agora ela
  abre quando o mouse para sobre o título e fecha ao sair; o clique no título abre e fecha de
  verdade; e cada conversa nova começa com a seção recolhida.

## [4.33.1] — 2026-10-23

### Corrigido

- **Correções de segurança no Next.js, no Sentry e no SDK do MCP** Atualiza três dependências com avisos de segurança publicados em 22/10/2026:

  - Next.js 16.3.8 → 16.4.2: requisições montadas podiam esgotar a CPU com App Router e Server
    Actions (GHSA-p3m5-59mp-jv5r), e a otimização de imagem tinha execução remota com SVG
    (GHSA-2464-fhr4-w9xw; o CRM usa `images.unoptimized`, mas a versão corrigida fecha a porta).
  - Sentry 10.74.0 → 10.76.2: desvio do middleware pela rota de túnel (GHSA-mchm-gjx6-7h55). O CRM
    usa a rota de túnel `/monitoring`.
  - SDK do MCP 1.31.0 → 1.32.1: quatro avisos no servidor e no cliente MCP, incluindo token de
    portador emitido para outro servidor sendo aceito (GHSA-rvq5-wwqv-78pq) e requisição que
    esgotava memória (GHSA-46jr-4wx8-v453).

  Nada muda na tela nem na configuração.

## [4.33.0] — 2026-10-22

### Adicionado

- **Paletas prontas na tela de marca** Nas telas de marca da instalação e da empresa, seis paletas prontas (Verde e dourado, Azul-petróleo, Vinho, Grafite,
  Terracota e Lavanda) preenchem a cor da marca com um clique. A cor livre continua: quem digita um código de cor vê
  "Cor livre". Nada muda para quem não abrir a tela.

### Alterado

- **Novo agendamento num modal simples, com aba para bloquear horário** O "Novo agendamento" da Agenda virou um modal compacto em duas colunas, que cabe na tela de um notebook sem rolar. A ordem é a da recepção: primeiro o profissional, depois o procedimento (a lista mostra só os procedimentos daquele profissional e os que não têm responsável, com a duração de cada um), depois o paciente, o dia e o horário livre. O fim do atendimento é calculado pela duração e aparece no resumo antes de confirmar. E-mail do convidado e endereço ficaram em "Mais opções". Clicar num horário vazio da grade abre o modal com profissional, procedimento, dia e hora já preenchidos.

  A segunda aba, "Bloquear horário", fecha uma faixa de horas ou o dia inteiro de um profissional, num dia ou num período de dias, com comentário opcional, e lista os bloqueios ativos dele com o botão Excluir. Ela grava no mesmo lugar da tela "Dias fora da rotina" das configurações da Agenda: o horário bloqueado deixa de ser oferecido pela tela e pela IA, e o que já estava marcado continua marcado. Quem não é gestor bloqueia só a própria agenda.

  Remarcar continua no painel lateral de antes. Para o filtro de procedimentos funcionar, cada procedimento precisa ter o profissional responsável preenchido em Configurações › Agenda; procedimento sem responsável aparece para todos. Nada a fazer na atualização.

## [4.32.1] — 2026-10-22

### Corrigido

- **A barra de respostas rápidas e as demandas abertas ficam recolhidas no Inbox** Com dezenas de respostas rápidas cadastradas, a barra de botões da 4.32.0 ocupava o Inbox
  inteiro e escondia a conversa. Agora ela nasce fechada, num botão "Respostas rápidas (N)":
  aberta, tem busca pelo título e altura limitada com rolagem, e fecha sozinha depois que você
  escolhe uma resposta.

  No painel da direita, "Demandas abertas" também nasce recolhida, com a contagem e o aviso
  "sem próximo passo" no título. Ela abre ao passar o mouse (ou com o teclado), e um clique no
  título a deixa fixa aberta. Enquanto um desfecho está sendo escrito, ela não fecha.

## [4.32.0] — 2026-10-22

### Adicionado

- **As etiquetas em "Editar contato" passam a sugerir as que já existem na empresa** O campo de etiquetas de "Editar contato" deixou de ser texto livre separado por vírgula. Vale na ficha e no atalho de edição da lista. Ao digitar, ele sugere as etiquetas já usadas na empresa, e na ficha também as etiquetas padrão do funil. Escolher uma sugestão grava a grafia que já existe: se a empresa já tem "são paulo", digitar "sao paulo" grava "são paulo" em vez de criar outra etiqueta. Texto que não casa com nenhuma etiqueta conhecida vira etiqueta nova, para qualquer papel, ao confirmar com Enter ou com "Criar etiqueta". Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #2831 de @webtecnica).

- **As condições das automações ganham "não contém", "está vazio", "está preenchido", comparação por número/data e o grupo "qualquer uma"** Uma regra de automação só sabia perguntar "é", "não é" e "contém", e sempre exigia TODAS as condições ao mesmo tempo. Agora a tela oferece, além desses, os operadores "não contém", "está vazio", "está preenchido", "maior que", "maior ou igual a", "menor que" e "menor ou igual a", e um seletor por grupo que combina por "todas as condições" ou "qualquer uma das condições". O recorte por número e por data funciona: em texto, a comparação de maior/menor usa a ordem do próprio texto, o que faz a data no formato ISO-8601 (`2026-09-14`) ordenar certo.

  A semântica de campo que a pessoa não preencheu ficou explícita: `neq` ("não é") deixou de ser verdade quando o campo está AUSENTE — era o defeito que fazia "crianças ≠ 0" disparar para quem nem tinha o campo preenchido. Quem quer "não preencheu" usa "está vazio"; quem quer "não é X e está preenchido" combina "está preenchido" com "não é". A lista simples que já estava gravada continua sendo lida como "todas", e nada muda no banco. O que NÃO é neutro: a regra que já existe com "não é" num campo que pode estar ausente passa a não disparar nesses casos — está no aviso abaixo.

  **Para quem tem regras ou agentes próprios:** Revise as regras que usam "não é" (`neq`) num campo que pode estar AUSENTE (nulo, ou nunca preenchido): elas disparavam quando o campo não estava preenchido e agora não disparam mais. Para voltar a pegar o "não preencheu", troque a condição por "está vazio"; para "não é X e está preenchido", use "está preenchido" junto do "não é X". Em campo cujo valor é texto vazio nada muda — ali o `neq` continua igual.

  Não volte para a versão anterior DEPOIS de gravar uma regra "qualquer uma": a versão antiga não conhece o formato de grupo e a leitura das condições dela estoura ao avaliar, o que derruba as automações daquele gatilho inteiro — não só a regra nova. Se precisar voltar, desfaça antes as regras "qualquer uma" pelo formulário.

  Portado do projeto original (DeskcommCRM, PR #2858 de @webtecnica, refs #2727). No CRM da clínica, as condições aparecem no formulário de regra de Automações (o editor visual de caixas do original não existe aqui).

- **Respostas rápidas viram botões de um clique no Inbox** O compositor do Inbox ganha uma barra com um botão por resposta rápida cadastrada. O clique não envia nada: o texto cai no campo para o atendente revisar, e a resposta com imagens da Biblioteca de mídia abre a mesma prévia do atalho `/`, com o texto como legenda. Nada a fazer na atualização.

  Portado e adaptado do projeto original (DeskcommCRM, PR #2847 de @webtecnica). No original a resposta rápida também pode ser de áudio, com arquivo próprio; aqui a mídia da resposta vem da Biblioteca de mídia, que guarda só imagem e vídeo, então a resposta de áudio ficou de fora.

- **O telefone que o cliente informa pode entrar sozinho na ficha sem número** Nova opção em Configurações › Distribuição de atendimento. Ligada, quando o cliente diz o telefone na conversa e a ficha dele está sem número, o número é gravado na hora, em formato internacional, sem esperar alguém conferir. Isso faz o lembrete de agendamento chegar a quem antes ficava sem ele. A opção vem desligada, e só um administrador da organização pode ligá-la. Ela nunca troca o número de quem já tem um, e os outros dados (e-mail, nome, data de nascimento) continuam indo para conferência. Toda gravação fica na auditoria e, quando o contato tem um negócio aberto, também aparece na linha do tempo dele. Na atualização não há nada a fazer.

  Portado do projeto original (DeskcommCRM, PR #2643 de @webtecnica), a partir do relato de @kristhianlumai-lgtm (#2593). Vale para contato vindo do Instagram sem telefone: o número que a pessoa escrever na conversa entra na ficha, se a opção estiver ligada. Se o número já for de outro contato, ele continua como proposta para conferência.

### Alterado

- **As telas do CRM abrem mais depressa, com menos esperas pelo banco a cada clique** Antes de desenhar qualquer tela, o CRM confere quem está logado e a política de verificação em duas etapas. Duas dessas leituras ao banco esperavam umas pelas outras sem precisar umas das outras; agora saem juntas. Com o banco fora da VPS (Supabase na nuvem), cada espera dessas custa de 100 a 250 ms. Nada muda no que a tela mostra.

  Portado do projeto original (DeskcommCRM, PR #3117 de @SrPascoa).

- **As telas do CRM deixam de consultar o login duas vezes só para conferir a verificação em duas etapas** Ao abrir uma tela, o CRM perguntava duas vezes ao servidor de autenticação quem está logado: uma para saber quem é a pessoa e outra para saber se ela tem a verificação em duas etapas cadastrada. A resposta era a mesma; agora a segunda pergunta reaproveita a primeira. Com o banco fora da VPS, é uma espera e um pedido a menos por tela, e a regra da verificação em duas etapas não muda.

  Portado do projeto original (DeskcommCRM, PR #3122 de @SrPascoa).

### Corrigido

- **As campanhas respeitam o intervalo do número também quando dividem números no rodízio** Quando duas campanhas compartilhavam um número no rodízio, esse número podia mandar duas mensagens de campanha no mesmo minuto, uma de cada campanha. E se o assistente tinha acabado de responder alguém por aquele número, a campanha podia sair logo em seguida, sem esperar o intervalo mínimo entre mensagens que você configurou para o número. Agora cada número manda no máximo uma mensagem de campanha por rodada, seja ele o principal ou um dos vinculados, e só depois de cumprido o intervalo dele. Um número que ainda está no intervalo, ou que já mandou nesta rodada por outra campanha, fica fora do rodízio só nessa rodada: a campanha usa outro número dela que esteja livre e, se não houver nenhum, tenta de novo na rodada seguinte. Isso vale também quando esse número é o principal da outra campanha. Duas campanhas com o mesmo número principal continuam como antes: a mais antiga tem a vez em cada rodada. Nada a fazer na atualização.

  Portado do projeto original (DeskcommCRM, PR #3136 de @melgarafael).

- **O filtro de palavras do agente passa a valer** Na tela do agente, o campo "Só responder quando a mensagem falar de algo específico" era gravado e nunca consultado: o agente respondia a tudo. Agora, no modo automático, a IA não responde a uma mensagem que não tenha nenhuma das palavras configuradas. Isso vale para cada mensagem, inclusive no meio de uma conversa que o agente já começou: se ele perguntou o produto e o cliente respondeu "camiseta azul" sem nenhuma das palavras, essa resposta fica sem retorno (a issue #3142 discute fazer o filtro valer só para a entrada do agente). A mensagem continua na conversa, mas não gera aviso na Central; só a vê quem abrir a conversa. Pedido de atendente, pedido para parar de receber mensagens e áudio ou imagem ainda sem transcrição continuam passando, mesmo sem a palavra. No modo assistido, nada muda.

  Fora do horário de funcionamento do agente, pedido de atendente e pedido para parar passam a ser tratados quando a mensagem chega, desde que a janela de envio do número esteja aberta (por padrão, das 7h às 22h). Fora dessa janela, eles esperam ela abrir, como antes.

  Portado do projeto original (DeskcommCRM, PR #2696 de @webtecnica), a partir do relato de @FelipeMartini (#2679). No CRM da clínica, a resposta pronta também só sai quando a mensagem passa no filtro.

  **Para quem tem regras ou agentes próprios:** Se algum agente seu tem esse campo preenchido, ele vai passar a ficar calado em toda mensagem sem uma das palavras, inclusive no meio da conversa. Antes de atualizar, confira o campo na tela de cada agente. Se não quiser o filtro, deixe-o em branco e publique a versão de novo.

## [4.31.1] — 2026-10-22

### Corrigido

- **Conversões do Google Ads sem o token de desenvolvedor** A tela de conversões exigia o token de desenvolvedor do Google Ads para salvar, e o
  envio falhava sem ele. O Google aposentou esse token em 09/09/2026: o acesso à API
  agora vem do projeto no Google Cloud que gerou o cliente OAuth. O campo virou
  opcional e o cabeçalho só vai quando houver um token gravado.

## [4.31.0] — 2026-10-21

### Corrigido

- **A IA não retoma mais conversa por causa de um "obrigada" ou de mensagem antiga** Quem ligou "a IA volta quando o cliente escreve durante a pausa e ninguém
  responde" via a IA voltar para conversas que já tinham terminado: na primeira
  rodada, 10 de 12 retomadas eram despedidas ("obrigada", "beleza", "ta bom",
  figurinha), algumas de 9 horas atrás. Agora a IA não volta quando tudo o que o
  cliente escreveu desde a última resposta é só agradecimento, despedida,
  figurinha, reação ou emoji, nem quando a última mensagem dele tem mais de 4
  horas. As 4 horas podem ser trocadas (de 1 a 24)
  no mesmo cartão de Configurações › Distribuição de atendimento. Pergunta,
  áudio e qualquer outra mensagem continuam fazendo a IA responder. Quem não
  ligou a retomada não vê diferença.

## [4.30.0] — 2026-10-21

### Adicionado

- **A IA retoma a conversa quando o cliente escreve durante a pausa e ninguém responde (vem desligado)** Quando alguém da equipe responde o cliente (pelo celular ou pela tela), a IA
  sai da conversa pelo tempo da pausa. Se o cliente escrevesse nesse meio-tempo e
  ninguém respondesse, ele ficava esperando até a pausa acabar — que pode durar
  horas. Em Configurações › Distribuição de atendimento há agora um campo novo:
  "Se o cliente escrever durante a pausa e ninguém responder, a IA volta em
  (minutos)", de 5 a 240. Passado esse tempo sem resposta, a IA devolve a
  conversa para si e responde a mensagem pendente. Vem em branco (desligado):
  quem não preencher continua como antes. Não vale para conversa assumida pelo
  botão de assumir, para ligação de voz em andamento, para contato bloqueado ou
  marcado como sempre atendimento humano, nem para número sem agente publicado.

### Corrigido

- **Pós-consulta continua com a IA pausada (só as mensagens fixas)** A sequência de acompanhamento de consulta (gatilho "presença confirmada" ou
  "falta") acabava inteira, com o aviso "uma pessoa da equipe está atendendo
  esta conversa", sempre que a IA estava pausada na conversa: depois de passar
  para atendimento humano, de alguém clicar em "Assumir" ou da pausa que vem
  depois da resposta de uma pessoa. As mensagens de 7, 15, 30, 45 e 75 dias
  nunca chegavam ao paciente.

  Agora, nos fluxos com gatilho de consulta e "Permitir durante handoff":

  - texto fixo, modelo de mensagem e mídia da biblioteca saem mesmo com a IA
    pausada;
  - o passo "mensagem da IA" é pulado, com o motivo no histórico da inscrição, e
    a sequência segue para o próximo passo;
  - continuam valendo como antes: pedido para não receber mensagens (STOP),
    contato anonimizado ou ocultado, janela de envio, ritmo anti-banimento e
    "cancelar quando o contato responder".

  Não muda nada para os outros fluxos: o follow-up de lead (silêncio, etapa,
  manual) continua parando quando uma pessoa assume a conversa, e os fluxos em
  "Pausar durante handoff" ou "Cancelar durante handoff" continuam pausando ou
  encerrando, também os de consulta.

  Não há mudança de banco nem nada a fazer na atualização.

## [4.29.0] — 2026-10-21

### Corrigido

- **Campanhas no mesmo número dividem o dia, foto do contato pelo número da conversa, custo de IA pelo cache real e outros consertos do original** Portado do projeto original (DeskcommCRM), sem mudança de banco:

  - com duas campanhas no mesmo número, a mais antiga que bate o limite do dia
    (ou espera o intervalo ou a janela dela) deixa de travar a seguinte, que
    passa a enviar no ritmo dela (PR #3107 de @RenanzitoIA);
  - ao passar a conversa para a equipe, a IA pode registrar que é uma etapa que
    precisa de uma pessoa (por exemplo, concluir um agendamento já coletado),
    sem afirmar que o paciente pediu um atendente. Sem essa informação, segue
    como pedido de atendente; as condições para passar não mudam (PR #3068 de
    @vitor-licassali);
  - no cadastro por convite, quando o e-mail de confirmação não pode sair por
    falta de e-mail configurado no login, a tela deixa de mandar "tente
    novamente" e pede para avisar quem convidou (PR #3060 de @rafaelcesardev);
  - "Sugerir resposta" deixa de culpar a configuração quando o agente termina
    sem propor resposta: explica que pode ter sido uma decisão e sugere gerar de
    novo (PR #3092 de @paulolimajr77);
  - o custo de IA cobra a gravação de cache pelo tempo que a Anthropic informa
    (5 minutos ou 1 hora) em vez de tudo a 1 hora. O gasto mostrado em Uso de IA
    pode ficar menor daqui em diante; o histórico não é recalculado (PR #3119 de
    @jmpo);
  - a foto do contato é pedida ao número de WhatsApp da conversa dele, não ao
    primeiro número ativo da clínica; contato sem conversa usa o número mais
    antigo (PR #3110 de @paulolimajr77);
  - conversa marcada como exemplo para a IA enquanto aberta e resolvida mais de
    um dia depois passa a entrar no lote que ensina o agente (PR #3071 de
    @Tong-bit-art);
  - o detalhe do caso ganha o link "Ver conversa", que abre a conversa na caixa
    de entrada (PR #3082 de @valterhjr).

## [4.28.1] — 2026-10-21

### Corrigido

- **A IA não responde a cada "ok" com a mesma frase** Quando o cliente mandava só uma confirmação ("ok", "no aguardo", "por
  gentileza"), às vezes várias seguidas, a IA respondia cada uma com quase a mesma
  mensagem, e o cliente desconfiava que falava com um robô. Agora, no turno de
  resposta, uma mensagem da IA quase igual a uma que ela mandou na mesma conversa
  nos últimos 30 minutos não sai. No lugar dela sai uma frase curta fixa ("Ficou
  alguma dúvida sobre isso?"), no máximo uma vez por conversa nesse intervalo; se
  a IA tentar repetir de novo, a conversa vai para a equipe com um caso aberto.
  A frase passa pelas mesmas proteções de qualquer envio (opt-out, anti-ban,
  janela). Mensagens curtas, como "Perfeito!", continuam saindo. Follow-ups,
  templates, mídias e o aviso de passagem para a equipe não mudam. Os limites e a
  frase têm padrão e podem ser ajustados no `.env` (`AI_REPEAT_GUARD_*`; a frase
  em `AI_REPEAT_GUARD_FALLBACK`, com variantes separadas por `|`, ou `off` para
  só calar), sem precisar mexer em nada para atualizar.

## [4.28.0] — 2026-10-19

### Adicionado

- **Avisar a Meta e o Google Ads quando um paciente agenda e quando paga o sinal (vem desligado)** Em Configurações › Conversões dá para ligar, por plataforma e cada um à parte,
  dois avisos: que um paciente agendou e que o sinal foi pago. O sinal pago é a
  entrada do negócio numa etapa do funil que quem administra marca na mesma tela
  (nenhuma vem marcada). Na Meta ele vai como `CompleteRegistration`, sem valor;
  no Google, para uma ação de conversão própria. Sai só isso: que o evento
  aconteceu, a hora, um código que não se reverte e o telefone (e o e-mail, se
  houver) embaralhado com SHA-256. Nome, procedimento, tipo de consulta,
  profissional, observação, etapa e valor nunca saem. Vem desligado; a opção "só
  pacientes que vieram de anúncio" vem ligada. Quem tinha o envio de vendas
  ligado encontra a conexão desligada depois da atualização: o envio de vendas
  saiu, e mandar estes avisos é uma decisão nova. Contato bloqueado, marcado como
  sempre atendimento humano, oculto ou anonimizado nunca sai. Cada aviso sai uma
  vez só; cancelar ou tirar da etapa depois não manda nada. Se o envio parar de
  sair, abre um aviso na Central.

### Corrigido

- **Mensagem fixa do follow-up chega a quem é "sempre atendimento humano"; só a IA fica calada** A marca "sempre atendimento humano" do contato passou a significar só uma
  coisa: a IA não conversa com ele. Antes ela também encerrava as sequências de
  follow-up, mesmo as que só têm mensagens fixas (por exemplo, a sequência
  pós-consulta de 7, 15, 30, 45 e 75 dias), com o aviso "uma pessoa da equipe
  está atendendo esta conversa" — inclusive quando o fluxo estava em "Permitir
  durante handoff".

  Agora:

  - texto fixo, modelo de mensagem e mídia da biblioteca saem normalmente para
    esse contato;
  - o passo "mensagem da IA" é pulado, com o motivo no histórico da inscrição, e
    a sequência segue para o próximo passo em vez de acabar;
  - continuam valendo como antes: pedido para não receber mensagens (STOP),
    contato anonimizado ou ocultado, janela de envio, ritmo anti-banimento, IA
    pausada na conversa e uma pessoa atendendo quando o fluxo não está em
    "Permitir durante handoff".

  Não há mudança de banco nem nada a fazer na atualização.

## [4.27.0] — 2026-10-19

### Adicionado

- **A etapa do funil pode avisar a equipe na Central e as Métricas ganham o relatório por número** Portado do projeto original (DeskcommCRM), com duas mudanças de banco
  (migrations 0387 e 0388):

  - em Configurações › Funis › Etapas, cada etapa ganhou a chave "Avisar a
    equipe na Central quando um negócio entrar aqui". Ligada, todo negócio que
    entra nela (arrasto no quadro, automação ou assistente de IA) abre um aviso
    na Central com o botão "Abrir negócio". O aviso diz só a etapa, nunca o nome
    ou o telefone do paciente, e não se repete enquanto o anterior do mesmo
    negócio estiver aberto. Vem desligada em todas as etapas (PR #1813 de @jmpo);
  - em Métricas, quem é gerente vê o quadro "Por canal": por número ou conexão,
    quantas conversas foram atribuídas no período, o tempo médio até a primeira
    resposta de uma pessoa (a IA fica de fora) e quantas ficaram sem resposta.
    São só totais, sem dado de paciente. A janela vai até 90 dias (PR #2504 de
    @webtecnica, com o conserto de desempenho do #2554 de @Tong-bit-art).

  A atualização reaplica o baseline: cria a coluna da etapa, a função do
  relatório e um índice novo em mensagens.

- **Assinatura de quem fala na mensagem, menção de colega na nota interna, cópia dos horários da semana e custo da mídia medido** Portado do projeto original (DeskcommCRM), sem mudança de banco:

  - a mensagem ao cliente pode levar, em negrito na linha de cima, o nome de
    quem fala: o atendente (com as iniciais em maiúscula) ou a IA (nome
    configurável, padrão "Assistente Virtual"). Liga em Configurações ›
    Distribuição de atendimento, separado para atendentes e para a IA, e nasce
    **desligado**. O histórico do CRM guarda o texto como foi escrito; automação,
    sequência de acompanhamento do CRM, integração por token e lembrete da
    agenda não assinam (PR #2079 de @webtecnica);
  - na nota interna, digitar `@` abre a lista de atendentes e quem é escolhido é
    o único avisado. O aviso no celular só sai se a pessoa pode ver a conversa
    (PR #2461 de @webtecnica, com os consertos #2489 e #2586 de @Tong-bit-art e
    #2592 de @melgarafael);
  - no horário do atendente (Equipe), um botão copia as faixas do primeiro dia
    para segunda a sexta, e depois de salvar o diálogo mostra o que ficou
    gravado (PR #2460 de @webtecnica);
  - a leitura de imagem e a transcrição de áudio passam a aparecer em Uso de IA.
    A imagem tem custo pela tabela de preços e passa a somar no gasto do
    mês: quem usa "parar a IA no limite" pode ver a parada chegar um pouco
    antes, e com o limite estourado a imagem também não é enviada ao provedor.
    A transcrição pelo serviço aparece com custo desconhecido. Cada atendimento
    grava o tempo de espera na fila e a duração (PR #2129 e #2617 de
    @melgarafael).

## [4.26.0] — 2026-10-18

### Adicionado

- **Resposta rápida com imagens da biblioteca, sincronização do Google que termina em agendas grandes e etiquetas de regras simultâneas que não se apagam** Portado do projeto original (DeskcommCRM), com três mudanças de banco
  (migrations 0383, 0385 e 0386):

  - a resposta rápida pode levar até 5 imagens da Biblioteca de mídia (a mesma
    dos agentes e dos acompanhamentos). Em Respostas rápidas, quem é gerente
    escolhe as imagens da biblioteca ou envia uma nova, que entra na biblioteca.
    No atendimento, ao escolher a resposta, as imagens aparecem em prévia com o
    texto como legenda e saem pelo envio de mídia da biblioteca, que confere o
    termo de uso de imagem: imagem sem termo válido é pulada com aviso e as
    outras seguem. Uma mídia em uso por resposta rápida não pode ser apagada da
    biblioteca até sair da resposta. Respostas só de texto não mudam (PR #2704
    de @webtecnica, adaptado para a biblioteca);
  - a sincronização com o Google Agenda termina em agendas grandes: cada página
    é gravada de uma vez, o cache guarda só os próximos 90 dias e a leitura da
    lista de agendas que falha espera 15 minutos antes de tentar de novo. A
    sincronização passa a rodar a cada minuto enquanto houver página pendente.
    Na primeira atualização a agenda do Google é relida do zero uma vez: até
    terminar, aparece o aviso "Ocupação do Google ainda não verificada neste
    período". A regra que barra horário em conflito com o Google não muda (PR
    #2978 de @melgarafael, que incorpora o #2866 de @omayklourenco);
  - duas regras automáticas que põem etiqueta no mesmo negócio ao mesmo tempo
    não apagam mais a etiqueta uma da outra (PR #2967 de @webtecnica).

### Corrigido

- **Restaurar um backup devolve as conexões do WhatsApp ao lugar que o sistema usa** O `restore.sh` gravava as sessões do WhatsApp num volume novo e vazio chamado
  `waha-data`, e não no volume que o contêiner do WhatsApp de fato usa
  (`<projeto>_waha-data`). O script dizia "✓", mas depois de restaurar os números
  continuavam desconectados. Agora ele descobre o volume pelo próprio contêiner,
  do mesmo jeito que o `backup.sh` já fazia. Nada muda para quem não restaura
  backup. Achado pela sessão "Eva Link" lendo o kit.

## [4.25.0] — 2026-10-18

### Adicionado

- **Espera do follow-up pode contar do dia da consulta** No passo de espera do follow-up, "Contar a partir de" ganhou a opção "Do dia
  da consulta (manhã do dia)". Com ela, uma espera de 7 dias termina à
  meia-noite do sétimo dia depois da consulta, no fuso da organização, e não no
  mesmo horário da consulta. Assim, se o número só envia de manhã, o check-in sai
  na manhã do dia 7, e não na manhã do dia 8. As opções que já existiam
  continuam iguais.

- **Conversa parada com uma pessoa pode voltar à IA sozinha, e o acompanhamento passa a mover o card no funil e pôr ou tirar etiqueta** Portado do projeto original (DeskcommCRM):

  - em Configurações › Distribuição de atendimento dá para ligar um prazo (de 5
    minutos a 24 horas) para a conversa que ficou com uma pessoa voltar ao
    agente de IA sozinha, quando ninguém da equipe deu mais sinal — nem assumiu,
    nem respondeu pela tela ou pelo celular. O tempo conta do último sinal. A
    volta é a mesma do botão "Devolver": as travas saem, o acompanhamento pausado
    retoma e a linha do tempo diz que foi o prazo. Só devolve onde há agente
    publicado que atenda naquele número (respeitando a lista de números de cada
    agente) e nunca devolve contato marcado como "sempre atendimento humano" nem
    quem pediu para parar. A devolução não manda mensagem: a IA só responde à
    próxima mensagem do cliente, com a janela de envio e o ritmo de sempre.
    **Desligado por padrão**, inclusive em quem já tem o sistema: nada muda até
    alguém ligar (PR #1133 de @Gervanno);
  - o acompanhamento ganhou duas caixas que não falam com o cliente: "Mover lead
    no funil" (leva o card para a etapa escolhida do mesmo funil, pelo mesmo
    caminho do quadro) e "Etiqueta do lead" (põe ou tira etiquetas do negócio;
    sem negócio, do contato). Tirar etiqueta é acréscimo nosso. A publicação
    recusa a caixa sem etapa ativa ou sem etiqueta. Fluxos já publicados não
    mudam (PR #2181 de @webtecnica).

## [4.24.0] — 2026-10-18

### Adicionado

- **O Caddy do kit serve outros sites pela pasta sites/, sem mexer no Caddyfile** Quem usa o Caddy do kit (`REVERSE_PROXY=caddy`) pode servir outro site no mesmo servidor gravando um arquivo `sites/<nome>.caddy` ao lado do `docker-compose.prod.yml`. O Caddyfile importa todo `*.caddy` dessa pasta, que fica fora do git: nenhuma atualização encosta no que está nela, ao contrário de um bloco escrito à mão no Caddyfile. Antes de recarregar, confira com `docker compose -f docker-compose.prod.yml exec caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`, porque um arquivo quebrado na pasta impede o Caddy de subir no próximo reinício. A atualização cria a pasta vazia e nada mais muda. Com o Traefik ou o Nginx Proxy Manager da hospedagem, a pasta não é usada.

- **O instalador cria a organização com o nome do cliente e, para clínica, com o funil de agendamentos** Quem instala para um cliente pode pôr no `.env` o nome da organização (`ORG_NAME`) e o nicho (`ORG_NICHO=clinica`) antes de rodar o `install.sh`. A organização nasce com esse nome, e o endereço interno sai sem acento (`Clínica D'Ávila` vira `clinica-d-avila`). Com o nicho de clínica, o funil "Agendamentos" do assistente de onboarding substitui o de pedidos e o dono entra direto no CRM, sem o assistente. Rodar o instalador de novo reencontra a mesma organização e não mexe num funil que já tem negócio. Sem as duas chaves nada muda: a organização continua nascendo "Minha Empresa", com o funil de pedidos. Chaves que o instalador não conhece, como `SIGNUP_MODE`, seguem preservadas quando ele roda de novo.

- **Comentários do Instagram ganham a chave Médico sem RQE** Na aba Comentários do Inbox, o administrador agora vê a chave "Médico sem
  RQE". Ligada, que é como toda organização já está, nada muda: a IA nunca chama
  ninguém de especialista ou nutrólogo nas respostas aos comentários, e
  comentário sobre especialidade continua esperando você. Desligue quando o
  médico da clínica tem RQE ou quando a clínica não é médica, como uma clínica
  odontológica: a IA deixa de evitar essas palavras, e você pode liberá-las em
  "Palavras da IA". Preço, saúde e agendamento continuam sempre com você.

### Alterado

- **Os rótulos do prontuário e da tabela de preços dizem só Prontuário e Precificação** Em Chaves de integração, os dois escopos do prontuário passam a se chamar "Prontuário: pesquisar cadastro de contatos" e "Prontuário: criar e atualizar cadastro de contatos", sem o nome de um sistema de outra instalação colado atrás. Em Produtos, o selo dos itens que vêm da tabela de preços passa a dizer "preço da Precificação", e o aviso da edição fala em Precificação. Só o texto mudou: os escopos, as permissões das chaves já criadas, a sincronização e as variáveis do `.env` continuam iguais.

## [4.23.1] — 2026-10-18

### Corrigido

- **Link de mídia e foto só do próprio dono, e mensagens só alteradas por quem vê a conversa** Correções de segurança da auditoria de 17/10:

  - o link da mídia de uma mensagem, da foto de um contato e do PDF de um pedido
    da LGPD só é gerado para o arquivo daquela mensagem, daquele contato ou
    daquele pedido, na organização de quem pede. Um endereço de arquivo de outra
    conversa ou de outra organização gravado na linha passa a responder
    "não encontrado". Mídia e foto de dados migrados de uma organização que já
    foi apagada continuam abrindo;
  - o banco recusa, na escrita feita com a sessão de um usuário, endereço de
    mídia fora da conversa da própria mensagem e qualquer foto de contato (quem
    grava a foto é o servidor);
  - uma pessoa da equipe só altera mensagem de conversa que ela consegue ver, e
    só apaga o eco do próprio envio, que é o que o sistema já fazia.

  Nada a fazer na VPS: a migration 0382 entra pelo baseline na atualização
  normal. Nenhuma variável nova.

## [4.23.0] — 2026-10-18

### Adicionado

- **O Inbox ganha o filtro por atendente, para gerentes e administradores** Quem gerencia a equipe agora escolhe, ao lado do filtro de etiquetas no Inbox, o
  atendente cujas conversas quer ver; a lista e o número das abas passam a mostrar
  só as conversas dele (Minhas continua contando as suas). O seletor aparece
  apenas para gerente ou administrador e some na aba Minhas, que já é só do
  próprio usuário. O atendente comum continua vendo apenas o que a visibilidade da
  organização permite. Você não precisa fazer nada.

  Portado do projeto original (DeskcommCRM, PR #2982 de @wellpelomundo).

### Corrigido

- **Aviso de mensagem só para quem vê a conversa, negócio do Instagram com a origem certa e agente que declara em quais números atende** Portado do projeto original (DeskcommCRM):

  - o aviso de mensagem nova no celular e na bandeja do computador vai só para
    quem pode ver a conversa, pela mesma regra do Inbox (Configurações ›
    Atendimento). Quem atende a conversa continua sendo avisado; o profissional
    que só vê as conversas dele deixa de receber o nome e o começo da mensagem de
    outros pacientes (PR #2590 de @melgarafael);
  - o negócio que nasce de uma conversa do Instagram passa a ter origem
    "instagram", e não "whatsapp". Os negócios que já nasceram assim são
    corrigidos na atualização; origem digitada, importada ou de anúncio não muda
    (PR #2199 de @paulolimajr77);
  - cada agente de IA pode declarar em quais números atende. Sem declaração, ele
    atende em todos, como hoje: nada muda até alguém configurar. Com declaração,
    o roteador e o número deixam de oferecê-lo nos outros números, e um número de
    onde a declaração tirou todos os agentes fica sem resposta da IA. A mudança
    fica registrada na auditoria (PR #2854 de @webtecnica, adaptado).

  Você não precisa fazer nada.

## [4.22.1] — 2026-10-17

### Corrigido

- **Nome do perfil do WhatsApp nas mensagens, resposta cortada da IA avisada na Central, prévias de mídia em português e outras correções** Portado do projeto original (DeskcommCRM):

  - `{{nome}}` e `{{primeiro_nome}}` nas automações (WhatsApp e e-mail) e nas
    respostas prontas do integrador usam o nome do perfil do WhatsApp quando o
    contato não tem nome cadastrado. Sem nome nenhum, a variável sai com a
    pontuação em volta, como no acompanhamento: "Olá, tudo bem?", nunca
    "Olá , tudo bem?" (PR #2374 de @melgarafael e PR #3017 de @webtecnica);
  - quando a resposta da IA passa do tamanho máximo, a mensagem cortada nunca é
    enviada ao paciente, e se nem a nova tentativa automática responder, abre um
    aviso na Central de avisos ligado à conversa, para alguém da equipe
    responder. Antes o paciente ficava sem resposta e ninguém sabia (PR #2938 de
    @guptasp82-jpg; o aviso na Central e o conserto da nova tentativa, que caía
    com erro quando o corte pegava a IA no meio de um envio, são adaptações
    nossas);
  - a publicação de um acompanhamento com a caixa Repetir conta as voltas que
    ela permite: um fluxo que morreria no meio (mais de 80 passos no motor) é
    recusado na publicação, com a caixa e as voltas nomeadas. Fluxos já
    publicados não mudam (PR #3022 de @webtecnica);
  - a condição "contém" das regras automáticas ignora acento e pontuação nos
    dois lados: "anúncio" casa "anuncio", "Olá!" casa "ola". "É igual a" segue
    exato (PR #3028 de @webtecnica);
  - a lista de conversas mostra "Imagem", "Áudio", "Vídeo", "Documento" no lugar
    de [image], [audio], [video], [document] quando a mensagem não tem texto.
    As prévias já gravadas mudam na próxima mensagem da conversa (PR #2850 de
    @webtecnica);
  - "cancelar a assinatura" (e "cancelar la suscripción") chama uma pessoa da
    equipe em vez de bloquear o contato, porque pode ser o plano e não as
    mensagens. Com o objeto ("cancelar a assinatura das mensagens") continua
    bloqueando na hora (PR #2971 de @webtecnica);
  - o CSV da auditoria e o CSV de uso da Administração neutralizam texto que
    começa com =, +, -, @, para não virar fórmula ao abrir no Excel (PR #3001 de
    @melgarafael).

  Correção nossa (CRM EvaLink): o prazo dos pedidos de titular da LGPD salta o
  20 de novembro (Dia Nacional de Zumbi e da Consciência Negra), feriado
  nacional desde 2024 pela Lei 14.759/2023.

  Nada a fazer na VPS: nenhuma migration, nenhuma variável nova.

## [4.22.0] — 2026-10-17

### Corrigido

- **Acompanhamento com limite de passos justo, datas certas perto da meia-noite, erros legíveis e outras correções portadas do original** Portado do projeto original (DeskcommCRM):

  - o limite de 30 passos de um fluxo de acompanhamento conta só o que o
    paciente sente: mensagem, espera e as caixas que esperam a resposta.
    Gatilho, condição, repetir e fim deixam de contar, então uma cadência com uma
    condição em cada toque passa a publicar. Para não publicar um fluxo que o
    motor abandonaria no meio, a publicação também recusa, explicando o motivo,
    o caminho que passa do limite do motor (80 passos). Fluxos já publicados não
    mudam (PR #2965 de @webtecnica);
  - das 21h à meia-noite, o filtro "Apenas atrasados" do funil não marca mais
    como atrasado o negócio que fecha hoje, e a linha do tempo do contato mostra
    sob "Hoje" o que aconteceu hoje, e não sob "Ontem" (PRs #2943 e #2944 de
    @webtecnica);
  - a aba Atividade das regras automáticas mostra o motivo da falha de uma ação
    (mensagem e código do erro) em vez de "[object Object]" ou só "erro" (PR
    #2986 de @webtecnica);
  - a lista de conversas do Inbox não pisca no carregamento quando a Fila troca
    de filtro sozinha, e um recarregamento que falha mantém a lista na tela em
    vez de trocá-la por "Erro ao carregar conversas." (PR #2414 de @webtecnica);
  - com a visibilidade "Só os seus", o Atendente que tenta salvar um negócio que
    ficaria fora do que ele vê recebe "sem permissão" com o motivo, e não mais
    "Erro interno. Tente de novo". A regra de visibilidade não mudou (PR #2556 de
    @webtecnica);
  - em Admin › Google, a chave secreta colada junto com o resto do arquivo de
    credenciais é recusada na hora, com a instrução do que copiar, em vez de
    falhar só depois, ao conectar a agenda (PR #2493 de @Aleshan-dev);
  - os feriados que o prazo de LGPD pula são calculados para qualquer ano, e não
    mais uma lista que terminava em 2030. As datas até 2030 não mudam (PRs #2410
    e #2420 de @Tong-bit-art).

  Nada a fazer na VPS: nenhuma migration, nenhuma variável nova.

## [4.21.0] — 2026-10-17

### Adicionado

- **O WhatsApp que fica conectado sem receber é reiniciado de novo até voltar, e o aviso chega ao celular** Quando a conexão do WhatsApp cai, volta sozinha e continua aparecendo como conectada mas sem receber mensagens, o CRM já reiniciava a conexão uma vez e abria um aviso na Central. Agora ele confere se o reinício adiantou: se em 45 minutos nenhuma mensagem chegar, reinicia de novo, até 2 vezes a cada 6 horas por conexão (ajustável em `CHANNEL_DEAF_RESTART_MAX` e `CHANNEL_DEAF_RESTART_WINDOW_HOURS`; `0` desliga o reinício e o CRM só avisa). O reinício passou a usar o reinício nativo do servidor do WhatsApp, a mesma chamada que resolve à mão, sem deslogar e sem QR. Quando as mensagens voltam, um aviso diz o intervalo em que algo pode não ter entrado no CRM, para conferir no celular; quando o CRM desiste, um aviso crítico pede para reconectar. Os três avisos vão também para o celular de quem ativou as notificações (a instalação precisa ter as chaves VAPID configuradas). O CRM não reinicia enquanto alguém está conectando o número nem durante uma atualização disparada pela tela, e cada tentativa fica na auditoria. Nada precisa ser feito ao atualizar.

## [4.20.0] — 2026-10-17

### Adicionado

- **O acompanhamento de consulta escolhe por qual número de WhatsApp sai** Nos fluxos disparados por "Depois que o paciente compareceu" e "Falta confirmada pela equipe", o gatilho ganhou o campo "Enviar pelo número/canal". O padrão continua sendo o canal da conversa da consulta; escolhendo outro número da conta (por exemplo, o pessoal do médico), o acompanhamento sai por ele, e a conversa com o paciente é criada nesse número se ainda não existir. A lista só mostra números de WhatsApp não excluídos, e salvar ou publicar com um número excluído ou de outra conta é recusado. Se o número escolhido for excluído depois, o acompanhamento volta a sair pelo canal da consulta. A atualização troca o corpo de uma função no banco pelo `update.sh`, sem nenhuma ação manual.

## [4.19.0] — 2026-10-17

### Adicionado

- **Conversas com fundo e cor dos balões de cada pessoa, e cabeçalho mais limpo** No Inbox, cada pessoa escolhe o fundo da conversa (liso, pontilhado ou tom suave) e a cor dos balões das suas mensagens e das mensagens do cliente, pelo botão "Aparência da conversa". A escolha fica no perfil e vale em qualquer computador em que a pessoa entrar; não muda a tela dos colegas.

  O cabeçalho da conversa mostra fixos só o nome, o telefone e quem responde. As ações (Assumir, Transferir, Lembrar, Fechar, Arquivar, PDF, busca e as demais) aparecem ao passar o mouse, ao navegar pelo teclado ou pelo botão "Ações", que também funciona no celular. A faixa "Assistência do agente" (Sugerir resposta, Responder, Nota interna) fica recolhida e abre do mesmo jeito, pelo botão de faísca ao lado do emoji; em Nota interna ela fica sempre aberta.

  Também: o selo "Janela 23h 59m" não quebra mais dentro da pílula, o topo da lista de conversas ficou com alturas iguais e a aba ativa mais clara, e o seletor de organização da barra de cima ficou mais organizado. Nada muda na instalação e nenhuma configuração é necessária.

## [4.18.0] — 2026-10-17

### Adicionado

- **Início mostra a cada pessoa só o que é dela, e a Visão da clínica vira painel de gestão** No "Meu dia", cada pessoa passa a ver só as próprias pendências: as conversas que ela atende esperando resposta, os compromissos dela de hoje, as tarefas dela e os avisos da Central ligados ao que é dela (conversa, compromisso, caso, follow-up ou contato). Avisos da operação (canal fora do ar, orçamento de IA, fila parada) e os que ninguém assumiu chegam só a gerente e admin. A "Visão da clínica", só para gerente e admin, ganhou indicadores no topo (esperando resposta agora, consultas hoje, comparecimento da semana, IA sozinha, leads novos e negócios ganhos com o mês anterior) e a agenda da semana por profissional. A atualização aplica uma função nova no banco pelo `update.sh`, sem nenhuma ação manual.

## [4.17.0] — 2026-10-17

### Adicionado

- **Passo de texto do follow-up com variantes por contato e a variável {{saudacao}}** No editor de follow-up, o passo «Texto enviado ao contato» ganhou «Adicionar
  variante»: além do texto principal, dá para escrever de 2 a 5 redações
  alternativas. Cada contato recebe uma só, e sempre a mesma naquele passo;
  contatos diferentes se espalham entre as redações, sem IA. Assim um envio para
  muitos pacientes não sai com a mesma mensagem idêntica para todos. A redação que
  saiu fica registrada no histórico da inscrição. Fluxos sem variantes continuam
  iguais.

  O texto (e a legenda de mídia) também aceita `{{saudacao}}`, que vira «Bom dia»
  das 5h às 11h59, «Boa tarde» das 12h às 17h59 e «Boa noite» no resto do dia, no
  fuso e no idioma da organização e na hora em que a mensagem de fato sai. A
  mesma variável das campanhas passou a dizer «Boa noite», e não «Bom dia», de
  madrugada (antes das 5h).

### Alterado

- **Comentários, testes e documentos internos deixam de citar pessoas e casos reais** Comentários de código, testes, documentos de desenho e exemplos que citavam nomes, números de telefone, identificadores e casos reais de atendimento passaram a usar descrições neutras e dados fictícios. Nada muda no funcionamento do sistema nem na instalação.

## [4.16.0] — 2026-10-16

### Corrigido

- **Eventos da agenda Google incluem o nome do contato do CRM** A sincronização passa a mostrar «Nome do contato — Título do compromisso» no Google
  Calendar. O nome segue a mesma regra do cadastro do CRM: nome preenchido pela equipe
  antes do nome de exibição do perfil. Bloqueios e compromissos sem contato mantêm o
  título original; nenhum telefone ou dado clínico é acrescentado.

  Eventos já vinculados são atualizados no mesmo identificador durante a reconciliação,
  sem criar outra reserva. Edições conflitantes feitas no Google continuam exigindo a
  decisão da equipe, e os checkpoints continuam armazenando apenas hashes dos títulos.

## [4.15.0] — 2026-10-16

### Adicionado

- **Quem escreve fora do horário de atendimento pode receber um aviso automático — uma vez por contato por período fechado (desligado por padrão)** Quem escrevia fora do horário de funcionamento do agente não recebia nada até a abertura: no sábado à noite, silêncio até segunda de manhã, e a pessoa sem saber se a mensagem chegou. Agora a tela de gatilho do agente (em "Só atender em horário de funcionamento") aceita um texto de aviso, e esse texto é enviado quando a mensagem chega fora do horário. Vale só para quem preencher o texto: o padrão é não enviar nada, e quem não mexer na tela não vê mudança nenhuma.

  O aviso sai no máximo uma vez por contato por período fechado (o período começa quando o horário fecha e só volta a valer quando ele abre e fecha de novo). Não recebem nunca: contato bloqueado ou que pediu para parar (inclusive quando a própria mensagem é um pedido para parar), contato com atendimento só humano, contato oculto do Inbox, titular anonimizado, conversa de grupo e número da própria clínica. O aviso respeita a janela de envio do número, o aquecimento, o teto diário e o espaçamento, e conta como uma mensagem enviada. Quando o horário abre, a IA responde normalmente.

  Porte de melgarafael/DeskcommCRM#2284.

- **Responder no WhatsApp (conexão por QR) marca a conversa como lida — o cliente vê o visto azul** Quando uma resposta sai pela conexão por QR (agente, atendente, campanha, follow-up ou aviso de escalação), o CRM agora marca a conversa como lida logo depois do envio, e a mensagem que o cliente mandou ganha o visto azul no celular dele. Antes, a resposta chegava e a mensagem do cliente ficava só como entregue, o que soava como "me respondeu sem ler". Se marcar como lida falhar, a resposta já saiu e não é afetada; a falha fica registrada no log. Ainda não há opção para desligar o visto por conexão, e a conexão pela API oficial da Meta não muda. Grupo não recebe visto. Nada a fazer na atualização.

  Porte de melgarafael/DeskcommCRM#2987 (contribuição de @webtecnica no upstream, a partir da issue #2981).

### Corrigido

- **Um agente pausado não cala mais o número quando há outro agente no ar nele** Com mais de um agente publicado no mesmo número, o atendimento escolhia o de maior prioridade sem olhar se ele estava pausado. Se o escolhido estivesse pausado, a mensagem do cliente ficava sem resposta, mesmo havendo outro agente ativo publicado no mesmo número. O contorno era mexer na prioridade à mão.

  Agora quem está no ar vem sempre antes de qualquer agente pausado, e a prioridade só desempata entre agentes no mesmo estado. Quando todos os agentes do número estão pausados, o número continua sem resposta automática, como antes. Nada muda na configuração.

- **Mensagem que o contato editou ou apagou para todos passa a aparecer assim na conversa** Quando o contato editava ou apagava para todos uma mensagem que tinha mandado, o CRM seguia mostrando o texto antigo, sem aviso nenhum: o evento chegava e era marcado como processado, mas não encontrava a mensagem, porque a recebida é guardada com o identificador completo e o aviso de edição traz só a parte final dele. Agora a edição atualiza o texto e o apagar marca a mensagem como apagada também nas mensagens recebidas; as enviadas pelo atendente seguem como antes. Nada a fazer na atualização.

  Contribuição de @webtecnica (#2956), a partir da issue #2939 de @el-barreto.

## [4.14.0] — 2026-10-16

### Adicionado

- **Fluxo de acompanhamento pós-consulta, que começa quando a equipe marca que o paciente compareceu** Até aqui só a falta confirmada pela equipe iniciava um fluxo de mensagens. Agora
  o editor de follow-up tem o gatilho «Depois que o paciente compareceu»: quando a
  equipe marca o compromisso como «compareceu» (pela Agenda ou pela ferramenta da
  IA), o paciente entra no fluxo publicado e armado em um assistente, preso àquela
  consulta. Dá para limitar a tipos de compromisso, como no gatilho de falta.

  A espera de tempo fixo ganhou «Contar a partir de: Da data da consulta». Toda
  espera com essa opção conta da mesma data. Para mandar mensagem 7, 15, 30 e 45
  dias depois da consulta, use quatro esperas de 7, 15, 30 e 45 dias, sem calcular
  a diferença entre elas. Se o paciente responder no meio, a próxima mensagem não
  é antecipada: ela continua saindo no dia marcado (a menos que o gatilho esteja com
  «Cancelar se o lead responder»).

  Se o paciente comparecer a uma nova consulta enquanto o acompanhamento anterior
  ainda corre, o anterior é encerrado e a contagem recomeça pela consulta nova. Para
  uma mensagem de reativação no fim da régua só para quem não marcou retorno, use o
  novo campo de condição «Consultas futuras marcadas é exatamente 0» antes dela.

  O paciente que já tem outro acompanhamento ativo não entra, e a Central de avisos
  mostra «O acompanhamento pós-consulta não foi iniciado». Se a equipe desfizer a
  presença (por exemplo, trocando para falta), o acompanhamento daquela consulta é
  cancelado. Quem não configurar o gatilho não vê diferença nenhuma: marcar presença
  sem fluxo armado não gera aviso.

## [4.13.0] — 2026-10-16

### Adicionado

- **A agenda pela integração (MCP) pode ser lida por semana numa chamada só** Quem lê a agenda pela integração — como o Prontuário — pode pedir um período
  de até 7 dias de uma vez, com `de` e `ate` (datas no horário de Brasília,
  inclusivas), em vez de uma chamada por dia. A resposta traz os mesmos campos
  de antes, em ordem de início, com até 350 compromissos. Quem continua pedindo
  dia a dia não percebe diferença nenhuma.

### Corrigido

- **A IA para de responder quando do outro lado é um robô** Quando o número do contato era um atendimento automático (um chatbot que devolve
  sempre o mesmo texto pronto), a IA respondia a cada mensagem dele, e os dois ficavam
  conversando entre si: em produção foram 37 mensagens da IA em 7 minutos. Isso gasta
  modelo e é risco de bloqueio do número no WhatsApp.

  Agora, antes de chamar o modelo, o atendimento confere a conversa. Se o contato mandou
  a mesma mensagem longa (20 caracteres ou mais) 3 vezes em 10 minutos, ou se a IA mandou
  mais de 20 mensagens em 5 minutos sem ninguém da equipe falar, a IA para de responder
  sem avisar o contato, a conversa vai para a fila humana e abre UM aviso na Central:
  "Possível robô do outro lado". Se for uma pessoa, devolva a conversa à IA pela tela.

  Quem repete "oi" ou reenvia a mesma pergunta duas vezes não é afetado. Os limites são
  ajustáveis por `BOT_LOOP_REPEAT_COUNT`, `BOT_LOOP_REPEAT_WINDOW_MS`,
  `BOT_LOOP_AI_BURST_MAX` e `BOT_LOOP_AI_BURST_WINDOW_MS`; sem nada no `.env`, valem os
  números acima.

## [4.12.1] — 2026-10-16

### Corrigido

- **Na marcação de horário, a busca de cliente mostra quem achou** Ao marcar um horário, digitar o nome em "Buscar cliente" não mudava nada que
  se visse: os nomes encontrados iam para dentro de uma caixa fechada que
  continuava dizendo "Compromisso pessoal, sem cliente", e parecia impossível
  marcar paciente. Agora quem a busca encontra aparece numa lista logo abaixo
  do campo, com o nome e o telefone, para escolher com um clique ou pelo
  teclado. Se só uma pessoa combina com o que foi digitado, ela já vem
  escolhida. Quem foi escolhido aparece com o nome e o botão "Trocar", e
  "Compromisso pessoal, sem cliente" continua disponível. Quando ninguém é
  encontrado, a tela diz "Nenhum paciente encontrado" e oferece criar o contato
  ali mesmo.

## [4.12.0] — 2026-10-16

### Adicionado

- **Recomeçar o radar, ocultar contatos do Inbox, cor de cada funil e quem consultou o acervo** O administrador pode recomeçar o Radar de risco a partir de agora: o que não teve
  atividade desde aquele momento sai do radar, nada é apagado, e o item volta sozinho
  se tiver atividade nova. A tela mostra desde quando o radar conta, e dá para desfazer.

  A equipe pode ocultar um contato do Inbox (pelo cabeçalho da conversa, pela ficha do
  contato ou pela seleção em lote), por exemplo um amigo que escreveu no Instagram
  pessoal. As conversas dele saem das listas, das contagens, da Fila, do radar e do
  Início; a IA não responde, follow-ups e automações não mandam mensagem e ele não
  ganha card novo. As mensagens continuam guardadas. Gerente e administrador veem os
  ocultos na aba Ocultos do Inbox e podem trazê-los de volta.

  Cada funil pode ter uma cor, mostrada na lista de Funis, no seletor do título do
  quadro e no cabeçalho do quadro. Funil sem cor fica como era.

  Na tela "O que o agente sabe", cada material passa a mostrar quais assistentes o
  consultaram de verdade nos últimos 30 dias e quando foi a última consulta (antes
  dizia "nenhum assistente ainda" em todos).

## [4.11.1] — 2026-10-16

### Corrigido

- **O repasse de caso resolvido respeita a janela de disparo e sai numa mensagem só** Quando alguém resolvia um caso na Central de madrugada, o agente avisava o
  cliente na mesma hora, porque o repasse lia a janela de resposta (a que vale
  quando o cliente escreve). Agora o repasse segue a janela de disparo do canal,
  como o follow-up: fora dela, fica agendado para a próxima abertura, sem se
  perder. E quando dois ou mais casos da mesma conversa são resolvidos em
  sequência, o cliente recebe uma mensagem só cobrindo todos, em vez de uma por
  caso.

## [4.11.0] — 2026-10-16

### Adicionado

- **Conexões com nome interno, gatilho "contato ganhou telefone", ação "Enviar e-mail" e campos condicionais** Portado do projeto original:

  - em Conexões, o botão "Renomear" dá à conexão um nome que só a equipe vê. O
    nome público do número no provedor não muda, e salvar de novo a credencial
    do canal oficial ou do parceiro mantém o nome escolhido. Reabrir o diálogo
    mostra sempre o nome atual;
  - as regras automáticas ganham o gatilho "Quando um contato ganhar um
    telefone": dispara só quando a ficha que estava sem número passa a ter um.
    Nenhuma regra é criada;
  - as regras automáticas ganham a ação "Enviar e-mail" (para o contato, para o
    responsável do negócio ou para um endereço fixo). Ela só roda numa regra que
    a use, sai pelo serviço de e-mail da instalação e, sem ele configurado,
    registra a recusa na aba Atividade sem enviar nada. Cada regra envia no
    máximo 50 e-mails por hora, e a empresa no máximo 200;
  - campos personalizados do funil podem aparecer só quando outro campo tem um
    valor ("Mostrar só quando"). Esconder não apaga o que já estava gravado.

  Nenhuma regra existente muda e nada é enviado sozinho. Nada a fazer na VPS: a
  atualização aplica a migration 0369.

### Corrigido

- **O follow-up de silêncio deixa de mandar mensagem por cima do retorno combinado** Quando o paciente pedia para ser procurado mais tarde, a IA agendava o retorno e
  prometia voltar no horário combinado. O fluxo de silêncio não sabia desse retorno:
  falava por cima dele enquanto estava agendado e, no minuto seguinte à mensagem do
  retorno, inscrevia o contato de novo e mandava o primeiro passo logo em seguida.
  Eram duas mensagens seguidas sem o paciente ter respondido.

  Agora, enquanto há um retorno agendado ou que saiu há menos de um dia, o fluxo de
  silêncio não inscreve o contato, e quem já estava no fluxo fica segurado até um dia
  depois do retorno, com a linha "Segurou o fluxo por causa de um retorno agendado"
  no histórico da inscrição. Se o paciente responder, vale o que o fluxo já fazia.
  Nada muda para quem não tem retorno agendado, nem para os fluxos por etapa, por
  caso, por falta ou manuais.

  Porte do DeskcommCRM original: parte de retorno do commit b94446a5c (jmpo) e o
  PR #2929 de @webtecnica (issue #2907).

## [4.10.0] — 2026-10-16

### Adicionado

- **Inbox com ações em lote e "Iniciar conversa", tarefas no atendimento e perdido em lote no quadro** Na lista do Inbox dá para marcar várias conversas e fechar, arquivar, marcar
  como lida, pausar a IA ou transferir todas de uma vez (até 100 por vez). Nenhuma
  dessas ações envia mensagem. O botão "Iniciar conversa", no topo da lista, abre
  uma conversa com um telefone ou contato, assume o atendimento para quem iniciou
  e, se houver, envia uma primeira mensagem pelo caminho de sempre.

  O painel da conversa ganha "Tarefas deste contato", para anotar o combinado
  com prazo e responsável sem sair do Inbox. No quadro do funil, a barra de
  seleção ganha "Marcar como perdido…", com um motivo para todos; quem já estava
  perdido mantém o motivo que tinha.

  Portes do upstream #2909, #2838, #2842, #2868 e #2922, de @webtecnica.

## [4.9.0] — 2026-10-16

### Adicionado

- **Contato pode ser marcado como "Sempre atendimento humano", e outras correções vindas do projeto original** Na ficha do contato há um botão novo, "Sempre atendimento humano". Com a marca
  ligada, a IA para na hora e nunca mais responde aquele contato: nem no
  atendimento, nem no roteador, nem por follow-up, nem pela automação que escreve
  com IA, nem mandando link da agenda. O botão "Devolver ao automático" passa a
  recusar esse contato. A equipe continua respondendo normalmente, e os lembretes
  de consulta continuam saindo. Tirar a marca não devolve o atendimento à IA:
  isso continua sendo o botão "Devolver ao automático". Quem marca ou desmarca
  fica registrado na auditoria.

  Também entram, portados do projeto original:

  - a resposta da IA depois de usar uma ferramenta deixa de falhar com
    "Invalid signature in thinking block" nos modelos que raciocinam;
  - as classificações que rodam antes de cada resposta (estágio da conversa e
    tentativa de manipulação) pedem ao modelo que não raciocine, e a resposta
    chega mais rápido;
  - "tem vaga dia 05?" com um período junto deixa de voltar vazio: o período
    começa no dia pedido;
  - a IA não confirma mais um retorno combinado ("retomamos daqui a duas horas")
    sem deixar o follow-up agendado;
  - Claude Haiku 5.5, Sonnet 5.5 e Opus 5.5 aparecem na lista de modelos, com o
    custo contado no orçamento. Nenhum agente troca de modelo sozinho;
  - na Inbox, `{{primeiro_nome}}` digitado à mão sai com o nome do cliente;
  - renomear uma etiqueta para um nome que já existe junta as duas sem perder a
    cor, e a tela avisa antes.

  Nada a fazer na VPS: a atualização aplica as migrations 0366, 0367 e 0368.

## [4.8.1] — 2026-10-15

### Corrigido

- **Agendamento excluído não dá mais acesso do profissional ao paciente** Quando um agendamento lançado por engano é excluído, o profissional (papel
  prestador) que estava nele deixa de ver o cadastro, as conversas e o negócio
  daquele paciente, a menos que tenha outro vínculo com ele: outro agendamento, o
  negócio ou a conversa atribuídos. Um agendamento cancelado do jeito normal
  continua como antes.

## [4.8.0] — 2026-10-15

### Adicionado

- **Excluir da Agenda um agendamento de teste ou lançado por engano** No detalhe de um agendamento, gerente e admin passam a ver "Excluir (lançado por
  engano)". Um diálogo pede o motivo e avisa que é só para teste ou engano; para
  paciente que desmarcou, o caminho continua sendo "Cancelar agendamento". O
  agendamento excluído sai da grade, das listas (Próximos, Aguardando confirmação,
  Passados e Cancelados), da visão do contato e do negócio, das ferramentas da IA,
  dos números de Início e do relatório de funil, e o horário fica livre. O evento do
  Google sai como num cancelamento, mas nenhuma automação de "agendamento cancelado"
  é disparada para o paciente. Nada é apagado: o registro fica no banco com quem
  excluiu, quando e por quê, e a auditoria ganha a linha `agenda.appointment_excluded`.

- **Negócio ganho pode abrir um card de pós-venda em outro funil** As automações ganham o gatilho "Quando um negócio for ganho". Com a ação "Criar/mover
  lead no funil" apontando para outro funil e etapa, cada venda ganha abre um card novo
  nesse funil, com título, descrição, contato, valor, responsável, tags e campos
  personalizados da venda. A venda continua ganha, na etapa dela, e segue contando nos
  relatórios. Cada venda abre um card só: o mesmo ganho reprocessado, a venda reaberta e
  ganha de novo ou a troca do funil da regra depois não abrem um segundo. Os dois cards
  recebem uma linha na linha do tempo e a abertura fica na auditoria. Nada é enviado ao
  cliente por causa disso. Contato bloqueado, anonimizado ou juntado a outro cadastro não
  ganha card, e apontar a regra para o mesmo funil da venda é recusado, com o motivo na
  aba Atividade.

  Você não precisa fazer nada: sem uma regra com esse gatilho, nada muda.

  Porte do projeto original (PR 2787 de @webtecnica, issue 2769 lá).

### Alterado

- **Política de privacidade explicita o Uso Limitado dos dados Google em recursos de IA** A política de privacidade explicita a proibição de treinar ou melhorar modelos generalizados com dados brutos ou derivados das APIs Google Workspace, descreve a inferência necessária ao agendamento e distingue APIs externas de execução local e retenção zero.

## [4.7.0] — 2026-10-15

### Adicionado

- **Marcar clicando em qualquer horário vazio da Agenda e filtrar um ou vários profissionais** Na Agenda, clicar num horário vazio do dia ou da semana abre o "Novo agendamento"
  já com o dia e a meia hora clicados, mesmo fora dos horários publicados (é o mesmo
  encaixe do "Outro horário"). Horário que já passou ou que tem compromisso em cima
  continua sem abrir. Os avatares no topo agora ligam e desligam cada profissional,
  "Todos" volta a mostrar a equipe inteira, e a escolha fica guardada no navegador de
  cada pessoa. Com um profissional só selecionado, os horários livres e o novo
  agendamento passam a ser dele.

### Corrigido

- **Etiquetas, automações, agente de IA e caixa de entrada mais confiáveis** Excluir uma etiqueta em Configurações › Etiquetas apagava todas as outras etiquetas dos contatos, negócios e conversas que a tinham, e esvaziava a lista de etiquetas com as cores. Agora sai só a etiqueta excluída. O que já foi apagado antes desta versão não volta sozinho: as etiquetas perdidas precisam ser colocadas de novo.

  Renomear, juntar ou excluir uma etiqueta atualiza a cor e o nome na caixa de entrada, no funil e nos filtros na hora, sem precisar recarregar a página. Nos editores de etiquetas do contato e da conversa, quem é gestor ou administrador encontra a paleta de cor ao lado de cada etiqueta.

  Duas regras de automação no mesmo evento que colocam etiquetas no mesmo negócio não apagam mais a etiqueta uma da outra.

  O "digitando…" do agente de IA fica aceso do começo do trabalho até a primeira resposta sair, em vez de sumir no meio de uma resposta mais demorada. O ritmo de envio e as proteções contra bloqueio do WhatsApp não mudaram.

  A gravação da auditoria do agente saiu de dentro da transação de envio, o que evita um travamento raro do processamento quando o banco está sendo atualizado.

  Na caixa de entrada: no celular, a barra de ações da conversa fica numa fileira só, que rola para o lado; a aba esquecida aberta não recarrega mais as conversas a cada 45 segundos; e uma resposta com {{nome}} ou {{primeiro_nome}} para um contato sem nome é barrada com um aviso, em vez de sair com a variável crua para o paciente.

  Nada a fazer para atualizar.

## [4.6.0] — 2026-10-15

### Adicionado

- **Cada etapa do funil pode ter uma cor, e a coluna inteira do quadro fica dessa cor** Em Configurações, na lista de etapas de cada funil, há agora um botão de cor em cada etapa. Ele abre a paleta com os oito tons que o quadro já usa (azul para entrada, roxo para em conversa, âmbar para esperando, rosa, laranja, verde para ganho, verde-água para acompanhamento e cinza para perdido) e a opção "Sem cor". A escolha é salva na hora. Uma etapa nova também pode nascer com cor.

  No quadro, a coluna da etapa com cor fica tingida: o cabeçalho leva uma faixa e um fundo mais forte, a coluna leva um fundo leve e uma borda no mesmo tom. Os cards continuam na cor normal, para seguir legíveis no tema claro e no escuro. Etapa sem cor fica exatamente como era.

  Só quem é gestor ou administrador vê o botão, a mesma regra que já valia para renomear e reordenar etapas. A mudança fica registrada no histórico de auditoria. Você não precisa fazer nada.

- **A etiqueta de cidade passa a seguir o endereço do contato** Quando a cidade do endereço estruturado de um contato muda (pelo prontuário ou por
  qualquer outra gravação), o contato passa a ter a etiqueta "cidade: X" que corresponde
  a ela, tirada do vocabulário de etiquetas da organização e gravada em caixa baixa, a
  mesma grafia que a IA usa. Etiqueta de cidade diferente da do endereço é trocada, e a
  troca aparece na linha do tempo dos negócios do contato. Cidade fora do vocabulário
  não cria etiqueta nova; contato sem cidade no endereço não é tocado. Só age em
  organizações que têm alguma etiqueta "cidade: ..." no vocabulário. Na atualização, os
  contatos que já têm cidade no endereço recebem a etiqueta uma vez, sem disparar
  automação. Migration 0362.

## [4.5.3] — 2026-10-14

### Corrigido

- **Observações do agendamento chegam à integração do Prontuário** A leitura protegida do compromisso passa a devolver `description`, a observação
  preenchida no formulário da agenda, separadamente de `notes`, as anotações internas.
  Os filtros de organização, contato e compromisso e as duas credenciais continuam
  obrigatórios. Não há migração nem variável nova.

## [4.5.2] — 2026-10-14

### Corrigido

- **A IA volta a marcar atendimento presencial em clínica com unidades, e o passo da grade pode ser mudado pela API** Em quem cadastrou unidades e tipos de atendimento que exigem sala, a IA não conseguia marcar: o horário livre chegava sem unidade, a marcação era recusada por falta dela, e a conversa terminava com um caso "confirmar unidade" ou com a IA dizendo ao paciente que tinha marcado sem ter marcado. Agora cada horário livre sai com a unidade da janela da jornada que o gerou, e a IA a recebe junto com o nome da unidade. Se a IA marcar sem dizer a unidade, o CRM usa a da jornada daquele horário; se o mesmo horário existir em duas unidades, nada é marcado e a IA recebe a lista para perguntar ao paciente onde ele prefere.

  A consulta de horários livres com uma unidade escolhida passa a mostrar só os horários daquela unidade. Antes ela ignorava a escolha e mostrava os de todas.

  Duas janelas encostadas de unidades diferentes no mesmo dia deixam de ser tratadas como um bloco só: cada uma começa a própria grade no próprio horário de início.

  O passo da grade de cada tipo de atendimento (de quanto em quanto tempo os horários são oferecidos) agora aparece na lista de tipos da API e pode ser mudado por ela, de 5 a 1440 minutos. Vazio volta ao padrão, que é a duração do atendimento.

  Quem não usa unidades nas janelas da jornada não vê diferença nenhuma. Você não precisa fazer nada.

## [4.5.1] — 2026-10-14

### Corrigido

- **A lista de pedidos LGPD mostra o nome de quem pediu e o prazo certo, e quatro pedidos de sair escritos como paciente passam a bloquear** Em Solicitações LGPD, a coluna que mostrava um código (`ctt:1a2b3c4d`) agora mostra o nome da pessoa. Contato anonimizado aparece só como "Cliente Anonimizado", nunca com o nome antigo. Pedido sem contato no CRM mostra o e-mail ou o telefone que veio no pedido, ou "Sem contato vinculado".

  A coluna Vence mostra a data do prazo e se ele vence hoje, falta quanto, ou está vencido há quantos dias. O dia conta no fuso da clínica: antes, às 21h do dia do prazo o pedido já aparecia como vencido, e às 21h da véspera a lista dizia "atrasado hoje". A linha do tempo do pedido usa a mesma conta, em dias úteis.

  Quatro frases que pedem para parar de receber mensagens não bloqueavam o contato: "chega dessas mensagens", "pode tirar meu número daí?", "não precisa mais me mandar mensagem" e "não quero mais ser avisada de nada". Agora bloqueiam. Frases parecidas que não são pedido de sair, como "chega de dor" ou "o resultado chega de manhã?", continuam sem efeito.

  Você não precisa fazer nada.

## [4.5.0] — 2026-10-14

### Adicionado

- **Bloquear um horário de um profissional sem fechar o dia todo** Em Configurações › Agenda, "Dias fora da rotina" agora fecha o dia todo ou só um horário (Das/Até), com repetição semanal. Quem gerencia escolhe de quem é a agenda; os demais bloqueiam só a própria. O horário bloqueado deixa de ser oferecido na tela de marcar e pela IA, só para aquele profissional, e aparece na Agenda como "Horário bloqueado". Consultas já marcadas nesse horário continuam marcadas, e a tela avisa.

  Você não precisa fazer nada.

### Corrigido

- **Assumir a conversa para de vez a resposta da IA que estava em andamento ou na fila** Quando alguém da equipe clica em "Assumir" (ou transfere a conversa para uma pessoa) enquanto a IA ainda está trabalhando, a IA não grava mais nada naquele atendimento: não marca nem cancela horário, não move o negócio, não põe etiqueta e não manda a mensagem que estava preparando. A resposta que esperava na fila também é cancelada, e não volta a sair se a conversa for devolvida ao automático depois. O que a IA já tinha feito antes do clique continua feito, e mensagem que já tinha saído para o WhatsApp não volta. A distribuição automática pelo rodízio e a passagem que a própria IA faz para um humano continuam como antes.

  Você não precisa fazer nada.

  Portado de melgarafael/DeskcommCRM#2541, de @ozzure, com o teste de melgarafael/DeskcommCRM#2741, de @melgarafael.

- **Uma pendência nova chega à equipe mesmo com outro caso aberto na conversa** Quando a conversa já tinha um caso aberto, a IA não conseguia abrir outro, nem de assunto diferente. Medido em produção: a paciente mandou o comprovante do Pix, havia um caso de ontem sobre outro assunto, o caso do comprovante não foi aberto e a IA respondeu que a equipe ia conferir. Ninguém foi avisado.

  Agora a IA abre um caso por assunto. Uma pendência de outro assunto vira um caso novo e aparece em IA › Casos ao lado do que já estava aberto. Uma pendência do mesmo assunto não abre caso repetido: se o caso desse assunto está aguardando a equipe, ela entra nele como registro da IA, visível na linha do tempo do caso; se está aguardando o cliente, a IA é orientada a devolver a informação nesse caso. Casos classificados como "Outro" só são considerados repetidos quando têm o mesmo título. Fechar um dos casos não cancela mais o follow-up da conversa enquanto outro caso continuar aberto.

  Quando a abertura de um caso é recusada, a IA não pode mais dizer ao cliente que a equipe vai verificar só porque existe outro caso aberto na conversa. Frases como "precisa ser conferido pela equipe" passaram a ser reconhecidas como promessa de ação da equipe. Nenhuma mudança de banco.

- **O teste "Veja ele atender" do onboarding deixa de chamar de erro uma resposta que deu certo** No último passo do onboarding, "Veja ele atender", o funcionário de IA respondia normalmente e a tela mostrava "Ele não conseguiu responder", com o motivo `o ensaio terminou como "ok"`. Agora a resposta aparece na tela. Falha de verdade continua aparecendo como erro.

  Você não precisa fazer nada.

  Portado de melgarafael/DeskcommCRM#2692, de @webtecnica (issue #2686, de @Abel-Odorico).

- **A atualização guarda os logs da versão anterior** Atualizar o CRM recria o app, o worker e o scheduler, e os logs da versão anterior eram apagados junto. Um "Erro interno" visto minutos antes da atualização ficava sem explicação. Agora o `update.sh` guarda as últimas 48 horas desses logs em `logs/` antes da troca, legíveis só pelo dono, e mantém as cinco atualizações mais recentes.

## [4.4.0] — 2026-10-13

### Adicionado

- **Apresentação pública do CRM para verificação OAuth do Google** A página `/legal/about` apresenta o aplicativo e a integração opcional com o Google Agenda, sem sessão ou dados de clientes, com links para acesso, privacidade e termos. A liberação pública é restrita a esse endereço. O contato é o encarregado já configurado pelo operador. A política sobre o Google Agenda também recebe suas traduções em espanhol e a referência oficial do Google é declarada no cadastro de fornecedores/documentação do repositório.

### Alterado

- **Política de privacidade explica a integração opcional com o Google Agenda** A política pública em `/legal/privacy` descreve os dados de agenda acessados, sua finalidade, o armazenamento de credenciais cifradas, o compartilhamento com a agenda escolhida e a revogação da conexão. Esclarece que a ocupação externa é armazenada sem título e que desconectar não apaga o histórico do CRM. Inclui a referência aos requisitos de Uso Limitado do Google. Nenhuma permissão, dado de paciente ou comportamento de sincronização é alterado.

## [4.3.0] — 2026-10-13

### Adicionado

- **Pacientes pelo cadastro, para quem já tem cadastro entrar pelo funil de clientes sem depender da agenda** Em Configurações › Tipos de agendamento, logo abaixo de "Clientes pela agenda", há uma segunda opção: **Pacientes pelo cadastro**. Ela nasce desligada, e nada muda até um administrador ligá-la. Ligada, o contato que já tem cadastro de paciente (está ligado a um paciente do prontuário, ou tem CPF guardado) é tratado como cliente quando escreve: o card dele nasce no funil marcado como funil de clientes, e não no de entrada, mesmo que ele nunca tenha tido horário marcado no CRM. Quem não tem cadastro continua entrando pelo funil padrão. Contato anonimizado ou juntado a outro fica de fora, e contato bloqueado continua sem card.

  Ao ligar, a tela primeiro conta e mostra quantos contatos têm cadastro, e só grava depois da confirmação. Nenhum contato é alterado: a opção não põe a etiqueta "cliente" em ninguém e não mexe em "Cliente desde", que continuam sendo só da regra da agenda. Por isso desligar não tem o que desfazer. Os cards que já existem não mudam de funil; a regra vale para os cards que nascem depois. Na lista de contatos, quem entra por essa regra aparece com o selo "Cliente", e a ficha diz "Pelo cadastro de paciente". A tela de Funis passa a oferecer "Funil de clientes" também quando só esta opção está ligada; sem um funil marcado, todos seguem entrando pelo funil padrão, e a tela avisa.

  O que a opção não resolve: paciente que escreve de um número que não está no cadastro chega como contato novo e entra pelo funil padrão. Ligar e desligar ficam na auditoria (`crm.paciente_pelo_cadastro_alterado`). A atualização aplica a migration 0360 sozinha; nada a fazer na VPS.

## [4.2.0] — 2026-10-13

### Adicionado

- **O histórico de uma conversa pode ser baixado em PDF pelo cabeçalho da conversa** No cabeçalho de cada conversa, ao lado da lupa, há um botão novo com o ícone de PDF. Um clique baixa o histórico daquela conversa em ordem cronológica: quem falou (o contato, a pessoa da equipe pelo nome, o assistente virtual ou uma mensagem automática), a data e a hora no fuso da organização e o texto. O cabeçalho do documento traz o nome da organização, o contato, o canal, o período, quem exportou e quando, e um aviso de que o arquivo contém dados pessoais.

  Quem pode baixar: Colaborador, Gerente e Administrador, e só de conversas que a pessoa já enxerga na Inbox. "Somente leitura" e "Prestador de serviço" não veem o botão.

  O que entra: mensagens de texto; imagens, áudios, vídeos e documentos citados pelo tipo e pelo nome do arquivo (o arquivo em si não vai dentro do PDF); a transcrição automática de áudio, dita como automática; mensagem apagada aparece como "apagada", sem o texto; envio que falhou aparece como não enviado.

  O que nunca entra: notas internas da equipe, rascunhos e dados internos da IA, CPF e outros campos protegidos do contato. Emojis não aparecem (a fonte do PDF não os desenha).

  Limites: cada arquivo leva as mensagens mais recentes, até 500 mensagens ou cerca de 150 mil caracteres de texto, o que vier primeiro (conversa maior sai com o corte avisado na tela e no documento); 5 exportações por minuto por pessoa e 20 por organização; uma geração por vez. Cada exportação fica registrada na auditoria (`conversation.exported`) com quem exportou, qual conversa e quantas mensagens, sem o texto delas. Nenhuma mudança de banco.

  Porte de melgarafael/DeskcommCRM #2229, contribuição de @webtecnica (refs #1982). O upstream entregou a rota; o botão, a autoria ajustada a este banco e os avisos são deste fork.

### Corrigido

- **O pedido de horário que ninguém confirmou agora expira de verdade e libera o horário** Quando um tipo de atendimento exige confirmação, o pedido fica "aguardando confirmação" e segura o horário. Se ninguém decidir dentro do prazo (24 horas por padrão, ajustável por organização), o sistema deveria cancelar o pedido e devolver o horário à agenda. Isso nunca funcionou: a rotina que roda a cada 15 minutos tentava cancelar de um jeito que o próprio banco recusava, e o pedido abandonado ficava segurando o horário para sempre.

  Agora o cancelamento passa pelo mesmo caminho de um cancelamento feito por uma pessoa da equipe: o horário é liberado, o compromisso some do Google Agenda, o follow-up preso àquele compromisso é encerrado e a linha "Agendamento cancelado" aparece no histórico do negócio, com o motivo "Pedido expirado: ninguém confirmou dentro do prazo."

  O prazo passou a contar do momento em que o compromisso ficou "aguardando confirmação", e não do momento em que foi criado. Com a regra antiga, uma consulta antiga que voltasse a "aguardando confirmação" já seria considerada vencida na mesma hora.

  Travas novas: só são expirados pedidos de horários que ainda vão acontecer (o que já passou e a agenda importada não são tocados); no máximo 20 pedidos por rodada, e o resto espera a rodada seguinte com um alerta no log; se alguém confirmar ou remarcar no meio do caminho, o pedido fica como a pessoa deixou.

  O sistema não manda WhatsApp ao cliente quando o pedido expira, e as automações de "quando um horário for cancelado" não disparam nesse caso. Uma exceção fora do CRM: se o pedido já estava no Google Agenda com o e-mail do cliente como convidado, o Google envia o aviso de cancelamento dele.

  Nada precisa ser feito ao atualizar. Não há mudança de banco.

## [4.1.0] — 2026-10-13

### Adicionado

- **O funil ganha a visão Calendário por campo de data, com mês e semana** No funil, ao lado do Quadro, há agora o botão Calendário. Ele mostra os mesmos negócios do quadro, cada um no dia de uma data: um campo de data do próprio funil, o fechamento previsto ou a data de criação. Você escolhe qual data usar e, se quiser, uma segunda data para mostrar o negócio do primeiro ao último dia. Dá para ver o mês ou a semana, e a busca e os filtros do funil valem nas duas visões. Um clique no negócio abre a mesma ficha do quadro. Quem não tem a data preenchida aparece numa lista "sem data neste campo", e o dia com muitos negócios diz quantos mostra de quantos e abre a lista inteira. O dia é sempre o do fuso da organização. A visão escolhida fica guardada no navegador de cada pessoa. O quadro continua sendo a tela padrão. Não dá para arrastar o negócio de um dia para outro: a data se muda pela ficha. Nada a fazer na VPS. Porte do upstream melgarafael/DeskcommCRM#2790 (contribuição de @webtecnica), adaptado a este fork.

- **Tarefas dentro do card do negócio, com responsável, e selo de pendências no quadro** Até aqui a tarefa só nascia na tela de Tarefas, que não pergunta de qual negócio ela é: toda tarefa feita à mão ficava avulsa. Agora o painel que abre ao clicar num card do funil tem a seção **Tarefas**, antes da linha do tempo. O botão **Nova tarefa** cria a tarefa já presa àquele negócio e ao contato dele, com quem criou como responsável (dá para trocar por qualquer pessoa da equipe e pôr prazo). Dali mesmo dá para concluir, reabrir, editar e apagar. No quadro, o card passa a mostrar um selo discreto com o número de tarefas em aberto daquele negócio; ele fica vermelho, com um aviso e o número das vencidas, quando alguma passou do prazo, e some quando não há nada em aberto. O card não cresce. Na tela de Tarefas, que continua igual e mostra as mesmas tarefas, cada linha ganha o nome do negócio, com atalho para ele. Editar uma tarefa não reenvia mais um responsável em que ninguém mexeu, então dá para corrigir o título de uma tarefa cujo responsável saiu da equipe. Em tela de toque, os botões de editar e apagar da linha ficam sempre à vista.

  Quem vê o quê mudou junto: a tarefa presa a um negócio passa a seguir a visibilidade do negócio. Gestor, administrador e somente leitura seguem vendo todas. O atendente vê as tarefas dos negócios que ele enxerga, as avulsas e as que são dele. O prestador de serviço vê só as tarefas dos negócios dele e as que foram dadas a ele (antes via todas). Criar e mexer em tarefa continua sendo de atendente para cima. A atualização aplica a migration 0359 sozinha; nada a fazer na VPS.

  Porte do upstream melgarafael/DeskcommCRM#2760 (contribuição de @profpeque), adaptado ao que este sistema já tinha (responsável na tarefa e tarefa na linha do tempo do negócio).

### Corrigido

- **As abas de Conversas não ficam mais cortadas quando a coluna da lista está estreita** Na tela de Conversas, com a coluna da lista estreita (do mínimo de 240 px até o padrão de 272 px de uma janela de 1280 px), a faixa "Fila, Minhas, Todas, Mais" não cabia quando as contagens cresciam ou quando uma aba do "Mais" estava aberta ("Automático 267"). A faixa rolava para o lado sem nada avisar, e o "Mais" ficava cortado na borda. Agora, quando não cabe numa linha, o último item desce para uma segunda linha e tudo fica à vista. Onde cabia, nada muda. Nada a fazer na VPS. Porte do upstream melgarafael/DeskcommCRM#2766 (contribuição de @webtecnica), adaptado às abas deste fork.

- **Credencial do Google Agenda, app da Meta e modo de cadastro não voltam ao valor antigo logo depois de gravados** Ao gravar a credencial do Google Agenda, o app da Meta ou o modo de cadastro no painel da instalação, a tela dizia "salvo" e, às vezes, o sistema seguia usando o valor antigo por até 30 segundos. Uma tela que estava sendo montada no mesmo instante da gravação reaproveitava a leitura feita antes dela e a guardava como se fosse a nova. A marca já tinha esse conserto neste fork; agora as três leituras irmãs vão sempre ao banco quando a memória está vazia. Nada a fazer na VPS. Porte do upstream melgarafael/DeskcommCRM#2795.

- **Recusa definitiva do atendimento e da agenda não é mais repetida sem fim pelo banco** Quando alguém tentava alterar um compromisso, encerrar uma demanda ou decidir um conflito do Google Agenda a partir de uma tela desatualizada, o banco recusava com um código que quer dizer "conflito passageiro, tente de novo". A recusa era definitiva (a tela precisava ser atualizada), mas a camada que fala com o banco acreditava no código e repetia a mesma operação sozinha, sem limite. No projeto original, uma única recusa dessas chegou a deixar o CRM inteiro fora do ar. Este sistema já tinha esse conserto para encerrar, arquivar e reabrir conversas e para o Google Meet; agora ele vale para as outras 16 funções do atendimento, do follow-up e da agenda (34 pontos). A recusa passa a sair como "409, conflito", que ninguém repete, e a tela segue mostrando a mesma mensagem ("Este compromisso mudou. Atualize os dados..."). A recuperação de falta continua registrando o desfecho e abrindo o aviso na Central quando o atendimento mudou no meio. Travas ocupadas de verdade, em que repetir resolve, continuam como estavam. A atualização aplica a migration 0358 sozinha; nada a fazer na VPS. Porte do upstream melgarafael/DeskcommCRM#2805 (diagnóstico de @paulolimajr77).

- **O pedido para parar de receber mensagens encerra também o follow-up pausado à mão** Quando o paciente pedia para parar de receber mensagens ("pare", "sair da lista"), o follow-up dele era encerrado como descadastro, mas só se estivesse andando, esperando resposta ou pausado por atendimento humano. O follow-up que alguém da equipe tinha pausado à mão ficava vivo. Nenhuma mensagem saía (o envio já confere o descadastro na hora), mas o follow-up continuava ocupando a vaga do contato: todo follow-up novo para essa pessoa falhava sem explicação, e o descadastro não entrava na contagem de resultados. Agora o pedido para parar encerra também o follow-up pausado à mão. Uma mensagem comum, de quem não pediu para parar, continua sem mexer na pausa: quem retoma é quem pausou. Nenhuma mudança de banco. Porte do upstream melgarafael/DeskcommCRM#2782 (contribuição de @FabioMundoDigital).

## [4.0.1] — 2026-10-13

### Corrigido

- **O agente não parte mais o balão em "Dr." nem no meio de um link** Com a divisão em balões ligada, a resposta "Temos duas formas de começar com o Dr. Otávio: a consulta de R$490..." chegava ao cliente em dois balões, o primeiro terminando em "Dr." e o segundo começando em "Otávio". O divisor tratava o ponto de uma abreviação como fim de frase. Agora o ponto de tratamento e de endereço (Dr., Dra., Sr., Sra., Prof., Profa., Av., R., nº, p. ex., e em espanhol Ud. e Uds.) não fecha balão, nem o ponto seguido de letra minúscula ("etc. no dia"), nem o ponto colado no que vem depois, o que também conserta o link que saía quebrado ("clinica. com. br"). Fim de frase de verdade e tamanho máximo do balão seguem valendo. Nada a fazer na VPS.

- **Paciente que escreve de novo enquanto uma resposta está sendo reenviada não fica mais sem resposta** Quando a IA manda uma resposta em mais de uma mensagem e o envio falha no meio (o WhatsApp recusa uma delas, ou o serviço reinicia), o sistema espera de 10 segundos a 2 minutos e tenta de novo. Se o paciente escrevesse outra mensagem exatamente nessa espera, ela era juntada à tentativa que já estava na fila. Na hora de reenviar, o sistema tratava a primeira mensagem da nova resposta como "já enviada" e não mandava: o paciente recebia só o começo da resposta antiga e nada sobre o que acabou de perguntar. Não aparecia erro nem aviso na Central.

  Agora a mensagem nova ganha o próprio atendimento, que lê a conversa inteira e responde. A tentativa antiga não fala por cima dela: se a resposta antiga ficou desatualizada, ela é descartada, como já acontecia quando o paciente escreve enquanto a IA está pensando.

  Nada muda no resto: mensagens seguidas mandadas antes de a IA responder continuam virando uma resposta só, o ritmo de envio é o mesmo, e conversa assumida por uma pessoa, silenciada ou de quem pediu para não receber continua sem resposta automática.

## [4.0.0] — 2026-10-13

### ⚠️ Requer atenção

- **Nenhum contato é anonimizado por pedido de LGPD sem a aprovação registrada de um administrador** Só para quem usa a integração com a loja Nuvemshop: os pedidos de apagamento que chegam da loja (de um cliente ou da loja inteira) deixam de ser executados sozinhos. Eles aparecem em LGPD › Solicitações como "Recebido", com prazo de 15 dias úteis, e precisam que um administrador abra o pedido e clique em "Aprovar anonimização", com justificativa. Passe a olhar essa tela, ou o prazo legal vence sem o apagamento. Quem não tem loja conectada não precisa fazer nada.

### Adicionado

- **O agente pode passar a conversa para outro assunto do roteador** Roteadores ganham um modo opcional em que a troca de agente no meio da conversa deixa de ser decidida mensagem a mensagem. Com ele ligado, o roteador escolhe quem começa a conversa e só interrompe um atendimento em andamento para os assuntos marcados como urgentes; fora disso, é o próprio agente que passa a conversa para outro assunto, e o agente de destino responde a mesma mensagem, sem o cliente precisar repetir. Nesse modo o classificador também vê as últimas mensagens da conversa, que passam a ser enviadas ao provedor de IA configurado para o roteador. O modo novo ainda não tem campo na tela: é ligado na configuração do roteador, pela API. Com ele ligado, a conversa permanece com o agente atual mesmo que a opção de permanência do roteador esteja desligada. O teste do roteador aceita uma conversa simulada pela API. Roteadores que não ligarem o modo novo continuam exatamente como estavam; nada precisa ser feito ao atualizar. A mensagem em que há passagem é processada por dois agentes, então custa e demora mais que uma mensagem comum. A passagem feita pelo agente aparece na linha do tempo do contato, e nesse modo a permanência com o agente atual expira depois de 24 horas sem atendimento (ajustável na configuração do roteador).

### Corrigido

- **Nenhum contato é anonimizado por pedido de LGPD sem a aprovação registrada de um administrador** Anonimizar um contato não tem volta. Até aqui, o que fazia o sistema anonimizar era a chegada de um aviso interno ("pedido de anonimização recebido"), e o sistema não conferia se alguém tinha aprovado aquele pedido. Duas consequências:

  - o pedido de apagamento que vinha da loja Nuvemshop era executado na hora, sem nenhuma pessoa decidir; o pedido de "apagar a loja inteira" anonimizava todos os contatos da organização do mesmo jeito;
  - um pedido registrado à mão ficava protegido só pelo fato de ninguém disparar esse aviso antes da hora. Uma automação, um reprocessamento ou uma função nova que o disparasse anonimizaria o paciente sem aprovação.

  Agora a aprovação fica gravada no próprio pedido: quem aprovou, quando, com qual justificativa, para qual pedido e qual contato. Antes de anonimizar, o sistema confere esse registro em dois pontos (no processo que executa o pedido e dentro do banco, na operação que apaga os dados) e exige que quem aprovou seja administrador daquela organização. Sem isso nada é apagado, venha o aviso de onde vier.

  O pedido sem aprovação não se perde e não vira "Falhou": continua "Recebido" em LGPD › Solicitações, com o prazo contando e o alarme de prazo valendo para ele, até um administrador abrir a página e aprovar.

  Também ficou mais firme o registro do desfecho. Se a anonimização acontecer e o sistema não conseguir gravar "Concluído" (banco fora do ar naquele instante), ele tenta de novo sem anonimizar duas vezes e sem marcar como "não feito" o que foi feito. Dois cliques em "Aprovar" não anonimizam duas vezes.

## [3.27.0] — 2026-10-12

### Adicionado

- **Registrar pela tela o pedido de dados ou de apagamento que o paciente fez por WhatsApp, e-mail, telefone ou pessoalmente, e marcar o relatório como entregue** Até aqui um pedido de titular (LGPD) só entrava no sistema pela integração com a loja Nuvemshop. Quem não tem loja não tinha como registrar o pedido que um paciente faz pelo WhatsApp, por e-mail, por telefone ou no balcão: sem registro, não havia prazo contando nem trilha de auditoria.

  Agora, em LGPD › Solicitações, o botão "Registrar pedido" abre um formulário: de quem é o pedido (um contato já cadastrado, ou criado ali mesmo), o que a pessoa pediu (cópia dos dados ou apagamento), como o pedido chegou, o dia em que ela pediu, o e-mail para enviar o relatório (opcional) e uma observação. O prazo legal é contado do dia em que a pessoa pediu, não do dia em que o pedido foi digitado: 7 dias úteis para a cópia dos dados, 15 dias úteis para o apagamento. Data no futuro é recusada, e um contato que já tem pedido igual em aberto não ganha um segundo: a tela avisa e leva ao pedido existente.

  Registrar não executa nada. O pedido nasce "Recebido" e só anda quando um administrador abre a página dele e aprova, com justificativa. Isso vale em especial para o apagamento: a anonimização não pode ser desfeita e nunca começa sozinha.

  O pedido de dados que termina em "Revisão pendente" (relatório pronto, sem e-mail para enviar) ganhou o botão "Marcar como entregue": depois de entregar o relatório à pessoa, você confirma como entregou, o pedido passa a "Concluído", o prazo para de contar e fica registrado quem entregou, quando e como. Antes, esse pedido nunca saía de "Revisão pendente" e o alarme de prazo tocava para sempre.

  As duas ações são só de administrador, como o resto da tela de LGPD. Você não precisa fazer nada na atualização.

## [3.26.1] — 2026-10-12

### Corrigido

- **Pedido de dados do titular (LGPD) sem e-mail para entrega passa a "Revisão pendente", com o PDF para você entregar, em vez de ficar em "Processando" para sempre** Quando o relatório de dados pessoais ficava pronto e não havia como entregar por e-mail (instalação sem envio de e-mail configurado, ou titular sem endereço cadastrado), o pedido nunca saía de "Processando": o banco recusava o estado "Revisão pendente" e o sistema seguia calado, registrando na trilha que o relatório tinha sido gerado. A tela não oferecia o PDF, e a limpeza automática de mídias antigas da organização ficava parada enquanto houvesse um pedido assim.

  Agora o pedido vai para "Revisão pendente", e a página do pedido, em LGPD › Solicitações, mostra o botão "Baixar PDF" para você entregar o relatório ao titular por um canal seu. O mesmo estado passa a valer para os pedidos de anonimização que caem em revisão (contato sem registro local, ou anonimização da organização com falha parcial).

  Além disso, o sistema deixa de engolir erro ao gravar o andamento do pedido. Se o banco recusar qualquer mudança de estado, o erro vai para o log, o pedido volta para a fila ou é marcado como "Falhou" com o motivo, e o relatório nunca é reenviado ao titular por causa disso. E aprovar um pedido quando o processamento não consegue ser iniciado responde erro e deixa o pedido como estava, para você aprovar de novo, em vez de deixá-lo em "Processando" sem ninguém processando.

  Você não precisa fazer nada: pedidos que já estavam presos em "Processando" por esse motivo são corrigidos na atualização, desde que a trilha de auditoria mostre que o relatório foi gerado.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2788, de @melgarafael), com a conferência de erro estendida às demais gravações.

## [3.26.0] — 2026-10-12

### Adicionado

- **A Central avisa quando a IA fica sem crédito ou com a chave recusada no provedor** Quando a conta do provedor de IA (OpenAI, Anthropic e os demais) fica sem crédito, ou quando o provedor recusa a chave, o assistente para de responder e antes ninguém era avisado: a falha ficava só na tela IA › Execuções, para quem fosse olhar. Agora abre um aviso crítico na Central de avisos, que conta na campainha do topo, toca o som de "pedido de pessoa" e chega ao celular de quem ativou as notificações. O aviso diz o que houve, desde quando, o que parou e o que fazer: colocar crédito na conta do provedor, ou trocar a chave em IA › Credenciais. Vale também para o Jev (TypeSafe), com o texto dele.

  É um aviso por provedor e por motivo, e não um por mensagem que falhou. Ele se fecha sozinho quando o provedor volta a aceitar uma chamada. Lentidão passageira do provedor (limite de ritmo, instabilidade, tempo esgotado) não abre aviso.

  O aviso antigo "A IA está sem saldo no provedor", que só aparecia depois de uma resposta cair da fila, dá lugar a este. A espera da recarga não mudou: as respostas na fila continuam saindo sozinhas quando o crédito volta, por até 6 horas.

  Você não precisa fazer nada.

### Corrigido

- **Criar um negócio direto numa etapa de perda sem motivo responde 422, não erro interno** Criar um negócio já numa etapa de perda e sem informar o motivo respondia erro interno (500) com o texto cru do banco. Agora a resposta é 422 `lost_reason_required`, com a mesma frase que a ação "marcar como perdido" devolve. Vale para a criação pela API, pela importação de planilha e pelas fontes de captação que apontam para uma etapa de perda. Outros erros do banco continuam como antes.

  Você não precisa fazer nada.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2762, de @webtecnica).

- **Na lista da Inbox, um contato compartilhado aparece com o nome, não como "[contact]"** Quando a última mensagem de uma conversa era um contato compartilhado (cartão do WhatsApp), a lista da Inbox mostrava o texto "[contact]". Agora mostra "Contato:" seguido do nome que está no cartão. Cartão sem nome legível continua como antes, e o texto técnico do cartão nunca aparece na lista. Vale para as mensagens que chegarem daqui em diante; a prévia das conversas antigas muda quando chegar a próxima mensagem.

  Você não precisa fazer nada.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2765, de @webtecnica).

- **Um pedido de dados do titular (LGPD) gera uma exportação só** Quando dois avisos internos do mesmo pedido de dados eram processados ao mesmo tempo (por exemplo, a aprovação e uma nova tentativa automática), o sistema podia montar o arquivo e enviar o e-mail ao titular duas vezes, e a trilha de auditoria registrava duas entregas para um pedido só. Agora cada pedido é reservado por quem começou a exportar: o segundo aviso é dispensado sem refazer nada. Se a exportação falhar ou o serviço cair no meio, a reserva é liberada e a próxima tentativa retoma o pedido, então nenhum pedido fica preso.

  A atualização acrescenta uma coluna ao banco (`lgpd_requests.export_claimed_at`), aplicada sozinha pelo deploy.

  Você não precisa fazer nada.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2752, de @Tong-bit-art).

## [3.25.0] — 2026-10-12

### Adicionado

- **No Inbox, a largura da lista de conversas e da ficha do contato agora se ajusta arrastando a divisória** A partir de telas de tablet e notebook, arrastar a divisória entre a lista e a conversa, ou entre a conversa e a ficha do contato, ajusta a largura de cada coluna, com limites que não deixam a conversa ficar estreita demais. A escolha fica guardada naquele navegador (não no banco), separada por tamanho de tela, e o duplo clique na divisória volta ao padrão. Dá para ajustar também pelo teclado, com as setas, e no toque a área de pegar é maior. No celular nada muda.

  Você não precisa fazer nada.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2604, contribuição de @webtecnica, a partir da issue #2579 de @brunno-soaress).

- **Jev pode avisar a equipe quando percebe um pedido que a regra não viu** No cartão do Jev (IA › Provedores), as tarefas "Pedido para falar com uma pessoa" e "Pedido para parar de receber mensagens" ganharam um terceiro estado, "Avisar a equipe". Com ele, quando a regra do sistema não viu o pedido e o Jev viu com confiança alta, abre um aviso na Central para alguém da equipe conferir, um por conversa. É só isso: o Jev não bloqueia contato, não transfere a conversa, não cala o assistente e não manda mensagem. Quem bloqueia e quem transfere continua sendo a regra de sempre. O clima da conversa segue só observando.

  Nada muda até um administrador trocar o estado de uma tarefa no cartão, e a troca pede confirmação. Para voltar, um clique em "Observando" na mesma linha. Toda troca fica na auditoria. Nada novo é enviado à TypeSafe: é a mesma última mensagem, limpa, que o Jev já recebia para observar.

  Entra também um teste de frases, sem dado de paciente: 80 frases escritas à mão, enviadas ao Jev de dentro do contêiner do worker, com o placar de acertos e erros por tarefa (`scripts/jev-teste-de-frases.ts`).

  Você não precisa fazer nada.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#1747).

- **Os registros que a IA grava a cada conversa passam a ter prazo de guarda** Sete tabelas que a IA preenche a cada mensagem nunca eram limpas e cresciam para sempre. A limpeza diária que já existia (`data-retention`) passa a cuidar delas também, em lotes pequenos, e cada rodada que apaga alguma coisa deixa uma linha `retention.sweep_run` na auditoria com a contagem de cada tabela.

  O que passa a ser apagado, com os prazos que valem sem você mexer em nada:
  - custo e tokens de cada chamada à IA, métricas dos turnos, ativações de skills e decisões do roteador: depois de 400 dias (`AI_TELEMETRY_RETENTION_DAYS`, mínimo 100). Não guardam texto de conversa. As telas Uso de IA e Evolução olham no máximo 90 dias e o orçamento olha o mês corrente, então nada some delas. Na tela Execuções, a lista para de voltar no tempo em 400 dias;
  - registro de horário dos envios, usado no ritmo anti-banimento: depois de 2 dias (`PACING_LEDGER_RETENTION_DAYS`, mínimo 2). O último envio de cada número nunca é apagado. Nenhuma tela mostra esse registro;
  - cópias do texto das mensagens enviadas, usadas pelo bloqueio de texto repetido: depois de 30 dias (`OUTBOUND_COPIES_RETENTION_DAYS`, mínimo 7). As últimas que o bloqueio compara (20 por número, ou o que estiver configurado) nunca são apagadas. Nenhuma tela mostra essas cópias, e as mensagens da conversa não são tocadas;
  - resumos de atendimento que o agente escreve ao fim de cada turno: depois de 180 dias (`LEAD_CHECKPOINT_RETENTION_DAYS`, mínimo 30), e só os resumos já substituídos por um mais novo. O resumo em vigor de cada atendimento, que é a memória que o agente lê para manter o contexto com a pessoa, nunca sai, nem o que um trabalho ainda na fila vai ler. Nenhuma tela mostra os resumos antigos; a exportação de dados de LGPD de um contato deixa de trazer os resumos substituídos com mais de 180 dias.

  **Se você quer guardar mais histórico do que o padrão, ponha a variável no `.env` ANTES de atualizar:** a primeira limpeza depois da atualização já apaga pelo prazo em vigor, e o que ela apagou não volta.

  Para mudar um prazo, ponha a variável no `.env` com o número de dias e recrie o app. Um valor abaixo do mínimo vira o mínimo, com aviso no log; um valor que não é número vira o padrão. Os mínimos moram dentro das funções de limpeza do banco, então nem chamando a limpeza à mão dá para apagar menos dias do que o mínimo. O mínimo vale para a limpeza: um `DELETE` digitado direto no banco não passa por ele.

  A primeira rodada depois da atualização pode ter bastante a apagar numa instalação antiga. Ela anda em lotes de 1.000 linhas, com teto de 20 lotes por tabela por noite, e termina ao longo de alguns dias sem travar o sistema. O espaço liberado volta a ser usado pelo banco, mas o tamanho do arquivo no disco só diminui com um `VACUUM FULL`, que o runbook `docs/runbooks/custo-e-cota-do-supabase.md` explica.

  Continuam sem limpeza, de propósito: a fila de gatilhos de tempo (`event_log`), que é o que impede o mesmo WhatsApp de ser enviado duas vezes, e as mensagens, notas e memórias do contato.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2140, de @melgarafael).

- **Troca rápida de funil dentro do quadro** O nome do funil no topo do quadro virou um seletor: dá para pular para outro funil sem voltar à lista de Funis. O endereço da página acompanha o funil escolhido, então recarregar ou colar o link abre o mesmo quadro. Com um funil só, nada muda.

  Você não precisa fazer nada.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2731, contribuição de @paulolimajr77).

### Alterado

- **O envio de mensagens deixa de reler o histórico inteiro do número a cada mensagem** Antes de cada mensagem sair, o atendimento fazia leituras no banco que ficavam mais lentas conforme o histórico crescia: procurava a mensagem por um campo sem índice mesmo quando ela acabava de ser criada, contava todos os envios do número desde sempre para saber quantos saíram hoje, e contava todos os envios ao contato só para saber se já existia algum. Essas leituras acontecem enquanto o número está reservado para aquele envio, então o tempo delas se somava à espera das próximas mensagens do mesmo número. Agora a busca da mensagem só acontece quando o envio está sendo retomado, a contagem do dia lê só as linhas de hoje pelo índice que o banco já tem, e a do contato para no primeiro envio que encontrar. As regras não mudaram: o espaçamento entre mensagens, o limite diário, a apresentação na primeira mensagem e a proteção contra envio em dobro continuam iguais. A verificação de saúde do worker (`/healthz`), que o Docker consulta a cada 30 segundos, também deixou de percorrer a fila inteira. Ela agora mostra só os trabalhos pendentes e em andamento; a contagem de trabalhos que desistiram (`dead`) continua no `/metrics`. Não é preciso fazer nada na instalação.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2127).

- **O banco ganha índices para as consultas que o agente e a limpeza diária repetem** Cinco consultas que rodam o tempo todo procuravam linha por linha em tabelas que crescem com o uso: a que confere se é a primeira mensagem do agente para um contato, a que impede o agente de responder duas vezes à mesma mensagem, a soma do custo de cada atendimento, a limpeza diária da fila de trabalhos e a busca por eventos travados. Agora cada uma tem o seu índice. Nada muda na tela nem no comportamento; essas consultas deixam de ficar mais lentas conforme o banco cresce.

  Na atualização, o banco cria os cinco índices, um por vez. Enquanto cada um é criado, gravar na tabela dele (envios do agente, chamadas de IA, memória do agente, etapas do funil ou eventos) espera; ler continua normal. Medido num banco de teste com 40 mil a 150 mil linhas por tabela: de 21 a 133 milésimos de segundo por índice, menos de meio segundo no total. Quanto mais histórico, mais demora. Nas atualizações seguintes nada é recriado. Não é preciso fazer nada na instalação.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2128).

- **O envio pelo WhatsApp para de perguntar ao WAHA, a cada mensagem, se o número existe** Antes de mandar uma mensagem a um celular brasileiro, o sistema pergunta ao WAHA qual grafia do número existe no WhatsApp (com ou sem o nono dígito). Essa pergunta era feita de novo a cada mensagem, até duas vezes por mensagem, mesmo quando o agente respondia em várias mensagens seguidas ao mesmo cliente. Agora a resposta positiva fica guardada por 10 minutos na memória do próprio sistema, separada por conexão de WhatsApp. Se a pergunta falhar, ou se o WAHA responder que o número não existe, nada fica guardado, e a próxima mensagem pergunta de novo. O que sai para o cliente e o ritmo de envio continuam os mesmos. Se o WhatsApp de um cliente trocar de grafia nesse meio-tempo, o sistema pode levar até esses 10 minutos para perceber. Não é preciso fazer nada na instalação.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2131).

### Corrigido

- **Paciente que recusa uma coisa específica não é mais bloqueada como se tivesse pedido para sair** A regra que decide quem pediu para parar de receber mensagens bloqueava a paciente que escrevia "não quero receber o resultado por e-mail, prefiro buscar aí" ou "não quero receber anestesia geral". Ela olhava só o verbo ("não quero receber") e não o que vinha depois. Bloqueada, a paciente deixava de receber lembrete e resposta sem ninguém ser avisado, e o negócio aberto dela era fechado como perdido. O mesmo valia para "não quero receber visita", "não quero receber e-mail", "para de me mandar o resultado por e-mail" e, em espanhol, para "no quiero molestar, pero tengo una duda".

  Agora só bloqueia quando o que a pessoa recusa é a mensagem da clínica ("não quero receber mensagens", "não quero receber propaganda", "não quero mais receber nada de vocês") ou quando ela não diz o quê mas diz que é para parar ("não quero mais receber", "quero parar de receber"). Esses pedidos seguem sendo respeitados na hora, como antes.

  O que fica no meio do caminho ("não quero receber" sem dizer o quê, "não quero receber lembrete", "não quero receber isso") não bloqueia mais sozinho. Quando há um agente de IA atendendo a conversa, ele para de responder, avisa a paciente de que os envios automáticos pararam e abre um aviso na Central ("Suspeita de opt-out") para uma pessoa decidir. Sem agente, a mensagem fica na conversa para quem atende.

  Nenhuma ação é necessária. Não havia contato bloqueado por esse engano quando a correção foi feita.

- **Editar um campo do rascunho do agente pela API não zera mais os outros** Uma edição parcial de rascunho pela API (`PATCH /api/v1/ai/agents/{id}/versions/{vid}`) com um campo só, por exemplo o prompt, gravava o valor padrão em tudo o que não foi enviado: a lista de ferramentas ficava vazia, casos, bolhas curtas e follow-up eram desligados e o limite de passos voltava a 10. Publicado assim, o agente atendia sem ferramenta nenhuma e dizia ter marcado consulta sem marcar. Agora só o que vem no corpo é gravado, e o resto do rascunho fica como estava. Um corpo vazio volta a ser recusado.

  A mesma rota aceitava os campos do papel Operador, dos funis e dos materiais, respondia com sucesso e não gravava nenhum. Agora grava, com a mesma conferência de organização que a criação de versão já fazia.

  Quem edita pela tela não foi afetado: o editor sempre envia o agente inteiro. Se você editou um rascunho por integração ou script e publicou, abra o agente e confira as ferramentas e o follow-up.

## [3.24.0] — 2026-10-12

### Adicionado

- **O roteador de agentes passa a considerar a agenda do contato** Ao escolher qual agente atende uma mensagem, o roteador agora também vê um resumo da agenda do contato: os compromissos passados que não foram cancelados e os compromissos futuros, só com tipo, situação e data. Com isso dá para descrever um assunto como "para quem já teve atendimento realizado" e outro como "para quem nunca consultou". Na tela do roteador, o teste de classificação aceita escolher um contato, mostra o que o roteador viu sobre ele e funciona com o roteador ainda inativo. Roteadores que já existem continuam funcionando e nada precisa ser feito ao atualizar, mas dois efeitos valem para todos: a escolha do agente pode mudar em alguns casos, porque o classificador agora vê a agenda do contato, e o tipo, a situação e a data dos compromissos passam a ser enviados ao provedor de IA configurado para o roteador.

## [3.23.0] — 2026-10-12

### Corrigido

- **O follow-up preenche telefone e e-mail e nunca mais envia a variável crua** As mensagens de follow-up (texto fixo, legenda de mídia e modelo de mensagem) já preenchiam `{{nome}}` e `{{primeiro_nome}}`. Agora preenchem também `{{telefone}}` e `{{email}}`, e aceitam `{{contact.name}}`, `{{contact.phone_number}}` e `{{contact.email}}` como sinônimos. Antes, qualquer variável fora do nome chegava ao contato do jeito que foi escrita, com as chaves.

  Variável sem valor sai da frase com a pontuação ajustada, como já acontecia com o nome. Variável que não existe (erro de digitação como `{{nomee}}`, ou um campo que não está na lista) também sai da mensagem em vez de chegar crua, e o editor do fluxo avisa na hora, embaixo do texto. Se a mensagem ficaria vazia, o passo é pulado e o fluxo segue.

  A lista é fechada de propósito: CPF, data de nascimento, observações, campos personalizados e dados do negócio (como o título) não podem ser colocados numa mensagem por variável.

  Você não precisa fazer nada. Vale revisar os textos dos seus fluxos: o editor mostra a lista de variáveis e aponta as que não existem.

  Portado do DeskcommCRM (melgarafael/DeskcommCRM#2695, contribuição de @webtecnica).

## [3.22.2] — 2026-10-11

### Alterado

- **Menu lateral reorganizado pelo que a pessoa veio fazer, com todas as telas de cada grupo à vista** Os grupos do menu lateral tinham tamanhos muito diferentes: IA com 15 telas, Configurações com 17 e Atendimento com 4. Agora são seis grupos, nenhum com mais de 9 telas: Atendimento (que ganhou Alertas, Casos e Propostas, o trabalho do dia que vinha da IA), Vendas, Assistente (montar e ensinar o agente), Análise (que ganhou Execuções e Uso e orçamento), Clínica (as regras do negócio: equipe, etiquetas, tipos de agendamento, etapas do funil, marca, produtos, LGPD) e Integrações (conexões, chaves, webhooks, Meta Ads, conversões, credenciais e provedores). Como os grupos ficaram pequenos, cada um mostra todas as suas telas e o "Ver tudo" saiu do menu. Perfil, Segurança e Notificações abrem clicando no nome de quem está logado, no rodapé do menu. Nuvemshop e Plano e cobrança saíram do menu, mas continuam na busca de telas (⌘K) e na página de Configurações, que segue com link fixo no rodapé do menu, porque é a porta para o que não tem tela própria (atualização do sistema, canal oficial, modelos e voz). Nenhum endereço e nenhuma permissão mudou: cada pessoa continua vendo só as telas do seu papel. Nada precisa ser feito ao atualizar.

## [3.22.1] — 2026-10-11

### Corrigido

- **O aviso de resposta não enviada deixa de chamar de opt-out a conversa que está com a equipe** Quando o assistente tentava escrever numa conversa já transferida para a equipe, o Inbox mostrava o aviso vermelho "Resposta bloqueada por conformidade: o contato pediu para não receber mensagens". O contato não tinha pedido nada: a trava era a da transferência. Agora o aviso diz "Resposta não enviada: a conversa está com a equipe" e lembra do botão Devolver ao automático. O aviso de opt-out continua aparecendo só para quem de fato pediu para sair. Nada precisa ser feito ao atualizar.

## [3.22.0] — 2026-10-11

### Adicionado

- **Busca dentro do filtro de etiquetas do Inbox, e automação que pode etiquetar o contato** O filtro de etiquetas do Inbox ganhou um campo de busca dentro do próprio menu. Quem tem muitas etiquetas digita um pedaço do nome e a lista encolhe na hora, sem esperar o servidor. As etiquetas já marcadas e a escolha entre "Todas (E)" e "Qualquer uma (OU)" continuam como estavam enquanto se digita, e a busca é limpa ao fechar o menu. Quando nada combina, o menu diz "Nenhuma etiqueta com esse texto".

  Na ação "Adicionar tag" das automações agora dá para escolher o destino: o card, que é o comportamento de sempre e continua sendo o padrão, ou o contato do lead, que é uma das caixas que o filtro do Inbox consulta. Com "Contato do lead", as etiquetas que o contato já tem são preservadas, e se o lead não tiver contato a ação é ignorada em vez de marcar o card no lugar.

  Nada precisa ser feito ao atualizar. As automações que já existem não têm o campo novo e continuam marcando o card.

  Portado do projeto original (DeskcommCRM #2701, de @webtecnica, a partir da issue #2498 de @vagnerrm122). A mudança de ordem das abas do Inbox que vinha no mesmo pacote não foi trazida: aqui as abas já foram reorganizadas em Fila, Minhas, Todas e "Mais".

- **Editar um contato direto da lista, sem abrir a ficha** Na tela de Contatos, cada linha ganhou um ícone de lápis entre o de conversa e o de excluir. Ele abre o mesmo formulário de edição da ficha, já preenchido, para corrigir nome, e-mail, telefone, nascimento e etiquetas sem sair da lista. A lista se atualiza ao salvar. Os campos personalizados do funil continuam na ficha. Contatos anonimizados não mostram o lápis, como já acontecia na ficha. Nada precisa ser feito ao atualizar.

  Portado do projeto original (DeskcommCRM #2717, de @webtecnica, a partir da issue #2715).

- **A etiqueta já pode nascer colorida no painel da conversa** Até aqui a cor de uma etiqueta só se escolhia depois, em Configurações, Etiquetas. Agora, ao criar uma etiqueta no painel da conversa (tanto nas etiquetas do contato quanto nas da conversa), um botão ao lado do campo "Nova tag…" abre a mesma paleta de oito tons de Configurações, com o nome de cada tom, a opção "Sem cor" e uma prévia. O "+" adiciona a etiqueta e grava a cor para a organização inteira.

  O botão aparece só para gerente e administrador, que são os papéis que podem mudar as etiquetas. Quem atende como agente continua criando a etiqueta sem cor, como antes. Escolher uma cor ao adicionar uma etiqueta que já existe troca a cor dela para todos, como em Configurações. Nada precisa ser feito ao atualizar.

  Portado do projeto original (DeskcommCRM #2720, de @webtecnica, a partir da issue #2718).

- **O cartão de documento da conversa mostra o nome original do arquivo** Quando um paciente mandava um PDF ou uma planilha, o cartão do documento na conversa mostrava só o tipo do arquivo ("PDF", "XLSX"), porque o nome que a pessoa deu ao arquivo não era guardado. Agora a entrada das mensagens guarda esse nome, tanto na conexão por QR code quanto na API oficial do WhatsApp, e o cartão mostra "exame.pdf" em vez de "PDF". Nome comprido é encurtado na tela e aparece inteiro ao passar o mouse. O nome é limpo de caracteres invisíveis e tem tamanho máximo.

  Vale para os documentos que chegarem depois da atualização: os que já estão nas conversas continuam mostrando o tipo do arquivo. Documentos enviados pela equipe a partir da tela do CRM também continuam mostrando o tipo. Nada precisa ser feito ao atualizar.

  Portado do projeto original (DeskcommCRM #2619, de @webtecnica, a partir da issue #2613 de @gleisaum).

### Alterado

- **Falha ao gerar o link de uma mídia do WhatsApp passa a sair no log estruturado** Quando o sistema não conseguia gerar o link temporário de uma foto, áudio ou vídeo guardado no armazenamento, o erro saía como uma linha solta no log, sem dizer de qual mensagem era. Agora sai no mesmo formato dos demais erros, com o identificador da mensagem. A tela não muda e nada precisa ser feito ao atualizar. Porte do original (melgarafael/DeskcommCRM#2740, recorte do #1921 de @mrmateussiilva).

### Corrigido

- **A IA deixa de perder uma alteração quando edita e move o mesmo negócio ao mesmo tempo** Quando a IA, na mesma resposta, editava um negócio e o movia de etapa (ou mexia nas etiquetas dele), as duas alterações rodavam juntas e uma podia ser recusada como conflito, deixando o card pela metade. Agora as alterações da IA no mesmo negócio entram em fila, uma depois da outra. Consultas e outros negócios continuam em paralelo, e a edição feita por uma pessoa no meio continua tendo prioridade. Se uma alteração demorar mais de 5 minutos sem resposta, a IA é avisada de que o resultado é incerto e orientada a pedir conferência da equipe, sem repetir. Nada precisa ser feito ao atualizar. Porte do original (melgarafael/DeskcommCRM#2540).

- **A IA deixa de marcar horário ou mover o negócio depois que uma pessoa assume a conversa** Quando alguém da equipe respondia o cliente enquanto a IA preparava a resposta, a mensagem da IA já era descartada, mas as outras ações do mesmo turno ainda aconteciam: a IA podia marcar um horário, mover o negócio de etapa ou trocar uma etiqueta sem que ninguém avisasse o cliente. Agora, antes de cada ação que grava no CRM, a IA confere de novo se uma pessoa está na conversa (pausa em vigor, conversa com dono humano ou contato travado para atendimento humano) e, se estiver, não executa e encerra o turno. Quando é a própria IA que passa a conversa para a equipe, o que ela ainda registra no mesmo turno continua valendo. Nada precisa ser feito ao atualizar. Parte que faltava do original (melgarafael/DeskcommCRM#2541), sem mudança de banco.

- **O lembrete de consulta sai pelo número de WhatsApp em que a consulta foi marcada** Em organização com mais de um número de WhatsApp conectado, o lembrete saía pelo número da conversa mais recente do paciente, que podia não ser o número em que a consulta foi marcada. Agora o lembrete prefere o número da conversa em que o horário foi marcado. Se esse número estiver desconectado, ou se a consulta foi marcada pela tela, vale a regra de antes (a conversa mais recente e, sem conversa, o número mais antigo), para o lembrete não deixar de sair. Com um número só, nada muda. Nada precisa ser feito ao atualizar. Porte parcial do original (melgarafael/DeskcommCRM#2669): a escolha de um número fixo por tipo de agendamento não veio neste pacote.

- **A tela "Uso de IA" passa a somar o período inteiro e separa chamadas de turnos do agente** Em organizações com mais de mil chamadas à IA no período, a tela "Uso de IA" somava só as mil mais antigas e deixava de fora justamente os dias mais recentes: o custo, o volume de texto e o tempo apareciam menores do que eram, e os gráficos acabavam antes do fim do período. A taxa de conversas passadas para uma pessoa também era calculada sobre um recorte de mil mensagens. Agora a conta é feita inteira no banco, para o período todo.

  Os cartões também passaram a dizer o que medem. "Atendimentos com IA" virou "Chamadas de IA", porque contava cada chamada ao modelo, e uma resposta do agente costuma fazer várias; quando alguma chamada falhou, o cartão diz quantas. Há um cartão novo, "Turnos do agente", com o custo médio de cada resposta. Uma tentativa em que a chamada à IA falhou não conta como turno, e ele conta só os turnos que a fila de tarefas ainda guarda. Outro cartão novo, "Taxa de cache", mostra quanto do texto enviado à IA veio do cache, que custa bem menos. "Tempo de resposta" virou "Tempo de uma chamada à IA": é o tempo de uma chamada ao modelo, não o tempo que o cliente esperou pela resposta inteira. O filtro "Tipo de uso" oferecia uma lista fixa de nomes que quase nunca existiam nas chamadas; agora ele lista só os tipos que aparecem no período, com o nome em português.

  O cartão de orçamento do mês não mudou e continua usando a mesma conta que decide o limite de gasto. A atualização traz uma função nova no banco (migration 0352), aplicada pelo `update.sh` de sempre. Não é preciso fazer nada na instalação. Porte de melgarafael/DeskcommCRM #2139.

- **Contato compartilhado pelo WhatsApp aparece certo na conversa e nas respostas** Quando o paciente compartilha um contato da agenda do celular, o WhatsApp às vezes manda o telefone num formato agrupado (`item1.TEL`). O cartão do contato na conversa não achava o telefone nesse formato, e por isso não oferecia abrir a conversa com aquele número. Agora acha. Ao responder a um contato compartilhado, a faixa de citação em cima do campo de texto e a citação dentro do balão mostram o nome da pessoa, e não mais o texto bruto do cartão (`BEGIN:VCARD...`). Nada precisa ser feito ao atualizar.

  Portado do projeto original (DeskcommCRM #2712, de @Natan2121).

## [3.21.0] — 2026-10-11

### Adicionado

- **O Prontuário pode importar o cadastro protegido do CRM com permissão exclusiva** O CRM passa a oferecer nome, nascimento, contato, CPF e endereço para o servidor do Prontuário, mediante uma permissão adicional escolhida em Configurações › Tokens de API. A leitura do CPF fica auditada, e contatos de outra organização ou cadastros alterados durante a consulta não são exportados. As integrações existentes continuam funcionando sem mudanças; a nova importação depende da atualização coordenada do Prontuário e de um token autorizado para essa finalidade.

- **O CRM percebe quando o WhatsApp fica conectado mas para de receber mensagens, e reinicia a conexão sozinho** Às vezes a conexão do WhatsApp cai por um instante, volta sozinha e continua aparecendo como conectada, mas deixa de entregar as mensagens que chegam. Antes ninguém era avisado. Agora o CRM confere isso a cada 5 minutos: se a conexão caiu e voltou há mais de 45 minutos (e há menos de 6 horas) e nenhuma mensagem chegou desde então, ele reinicia a conexão sozinho, sem deslogar o número e sem pedir QR, e abre um aviso na Central dizendo o que fez. Cada queda rende no máximo um reinício automático. Se as mensagens continuarem sem chegar, o aviso orienta a reconectar em Conexões. Nada precisa ser feito ao atualizar.

## [3.20.0] — 2026-10-11

### Adicionado

- **Você escolhe quanto tempo a IA fica fora da conversa depois que uma pessoa responde** Quando alguém da equipe responde o cliente, pelo celular ou pela tela, a IA sai daquela conversa por um tempo para não responder junto. Esse tempo era fixo em 5 minutos. Agora cada organização escolhe, de 5 minutos a 24 horas, em Configurações, Distribuição de atendimento, no campo "Quanto tempo a IA fica fora da conversa depois que uma pessoa responde". O valor vale para os dois jeitos de responder, cada nova resposta recomeça a contagem, e quem clicou em assumir a conversa continua com ela sem prazo. O padrão segue 5 minutos: quem não mexer não percebe diferença, e nada precisa ser feito ao atualizar.

### Corrigido

- **Atualizar deixa de reinstalar, por alguns instantes, versões antigas de funções e regras de acesso** A cada atualização o banco voltava, por alguns instantes, a versões antigas de 56 funções e de 21 regras de acesso, e só depois recebia as atuais. Nesse intervalo valiam regras mais frouxas: por exemplo, a função que registra eventos não conferia a organização de quem chamava, a busca na base de conhecimento não conferia que quem lia era da organização, e a anonimização de um contato apagava menos dados do que apaga hoje. Agora cada função e cada regra entra uma vez só, já na versão atual. A atualização também para de derrubar e recriar cerca de 700 regras de acesso que já estavam certas, de refazer a coluna da agenda que marca o que falta enviar ao Google (o que reescrevia a tabela de agendamentos toda vez) e de deixar tabelas um instante sem gatilho ou sem validação. O resultado final no banco é o mesmo de antes e nada precisa ser feito ao atualizar.

## [3.19.0] — 2026-10-10

### Adicionado

- **Reiniciar teste na página do contato** Na página de um contato que está na lista de teste do canal, o gestor pode clicar em Reiniciar teste: a próxima mensagem desse número é tratada pela IA como conversa nova. Mensagens, card e agendamentos não são apagados. Nada precisa ser feito ao atualizar.

### Corrigido

- **Atualizar o sistema deixa de causar erro 500 para quem está usando** Toda atualização reaplica o arquivo de estrutura do banco com o sistema no ar, um comando por vez. Num ponto desse arquivo a permissão de uma função usada em quase todas as tabelas era retirada de quem está logado, e só era devolvida milhares de linhas adiante. Nesse intervalo, que no banco real dura dezenas de segundos, qualquer tela ou ação de quem estava logado respondia erro 500: salvar um agendamento, abrir uma conversa, mover um card. Foi medido em 10/10/2026, num agendamento recusado no minuto exato de uma atualização.

  Agora a retirada e a devolução acontecem no mesmo comando, e ninguém de fora vê o meio. O mesmo conserto foi aplicado aos outros pontos do arquivo com esse formato: 7 funções, 15 tabelas, 1 view e as permissões por coluna de contatos, credenciais de IA, fila interna e eventos de agenda.

  A mesma medição achou o defeito no sentido contrário: permissões que não deveriam existir voltavam por um intervalo a cada atualização, como a leitura da tabela inteira de contatos (com o CPF protegido), da tabela de credenciais de IA (com a chave cifrada) e a escrita no registro de auditoria por quem está logado. Elas também deixam de voltar. E 18 regras de acesso antigas, do tipo "qualquer pessoa da organização vê e altera tudo" (em mensagens, conversas, contatos, funil e base de conhecimento, entre outras), deixam de ser recriadas e apagadas a cada atualização: enquanto existiam, o limite por papel e por responsável não valia dentro da própria organização.

  As permissões ao fim da atualização são as mesmas de antes. A proteção vale já na primeira atualização que trouxer esta versão. Você não precisa fazer nada.

  Continua existindo, e fica registrado para um próximo conserto: durante a atualização, 55 funções e 21 regras de acesso voltam por um intervalo à versão antiga antes de receber a atual, e a view que o sincronismo com o Google Agenda lê fica fora do ar por um instante. Enquanto isso não for resolvido, prefira atualizar fora do horário de atendimento.

- **"Início" não aparece mais cortado no menu lateral** Com um grupo grande aberto no menu lateral e a janela baixa, a lista rolava e o item "Início" ficava cortado embaixo da busca de telas. Agora o "Início" fica parado no topo do menu e só os grupos rolam. Nada precisa ser feito ao atualizar.

- **Separação entre organizações reforçada em nove consultas internas** Nove consultas internas do sistema buscavam ou alteravam um registro só pelo identificador dele, confiando que a leitura anterior já tinha conferido a organização. Em todas elas a conferência anterior existia, então nenhuma permitia hoje que uma organização alcançasse dado de outra. Agora cada uma também exige a organização de quem fez o pedido, e um teste automático reprova qualquer consulta nova que volte a esse formato.

  Você não precisa fazer nada, e nenhuma tela mudou.

## [3.18.0] — 2026-10-10

### Alterado

- **As classificações de etapa e de manipulação passam a usar o modelo mais econômico do mesmo provedor** Em todo atendimento, antes de responder, o agente faz duas classificações curtas da mensagem do cliente: em que etapa do funil ele está e se a mensagem tenta manipular a IA. Até aqui, quando ninguém escolhia um modelo para essas duas tarefas, elas usavam o mesmo modelo do agente. Agora, sem escolha explícita, usam o modelo mais econômico do mesmo provedor do agente (Anthropic, OpenAI ou Google), com a mesma chave. Quando o modelo do agente tem preço na tabela do produto, o econômico só é escolhido entre os que também têm, para o teto de gastos contar essas chamadas; se nenhum dos modelos permitidos à organização tiver, as duas tarefas ficam no modelo do agente. A economia depende do modelo do seu agente e do volume de mensagens: só essas duas chamadas ficam mais baratas, e a resposta do agente continua no modelo que você escolheu. Se o provedor recusar o modelo econômico, a mesma chamada se repete sozinha no modelo de antes, e a organização volta ao modelo de antes nessas tarefas por meia hora; em Execuções, essa falha aparece marcada como coberta. A conferência de promessas, a memória do atendimento e a escolha do agente que vai responder continuam no modelo do agente. Em IA › Provedores, as duas tarefas mostram o modelo que está valendo e o motivo, e quem preferir outro modelo pode escolher ali, como antes: a escolha feita na tela ou na variável de ambiente sempre vence a automática. Quem usa OpenRouter ou provedor personalizado não vê mudança. Não é preciso fazer nada na instalação.

### Corrigido

- **Worker de IA parado deixa de responder "saudável" em silêncio** O processamento que transforma as mensagens recebidas em respostas da IA roda num laço dentro do serviço do worker. Se esse laço travasse no meio de uma volta, as mensagens continuavam chegando, nenhuma resposta era enfileirada e o healthz do serviço continuava respondendo "ok". Agora o worker carimba cada volta concluída, o healthz responde não saudável quando esse carimbo passa de cinco minutos, e a Central da equipe abre o aviso "As respostas automáticas da IA estão paradas" (o aviso é gravado no mesmo banco, então depende de ele ainda atender). O aviso se resolve sozinho quando o processamento volta.

  Ficar sem mensagens não conta como parado: com a clínica em silêncio, com o canal pausado ou antes da estreia, o laço continua dando voltas vazias e carimbando.

  Você não precisa fazer nada. Quem acompanha o `docker compose ps` pode ver o worker como `unhealthy` enquanto o laço estiver parado; isso não reinicia o worker nem reverte uma atualização. O `/healthz` do worker ganhou o campo `ia_drain`.

## [3.17.4] — 2026-10-10

### Alterado

- **Menu lateral sem o "Mais": as outras telas de cada área ficam em "Ver tudo"** Cada grupo do menu lateral mostrava as telas principais, um "Mais" com as demais e um "Ver tudo" que levava à página da área, e os dois últimos repetiam a mesma coisa. O "Mais" saiu. "Ver tudo" abre a página da área com todas as telas, cada uma com a sua explicação, e Configurações ganhou o mesmo atalho. A busca de telas (⌘K) continua alcançando qualquer tela direto. Isso também corrige o menu lateral que subia junto com a página quando o "Mais" era aberto com a tela rolada. Nada precisa ser feito ao atualizar.

## [3.17.3] — 2026-10-10

### Alterado

- **Menu lateral com grupos que abrem e fecham, busca de telas e a pessoa logada** O menu lateral passa a seguir o mesmo desenho do PrecificaEva e do Eva Financeiro. Cada área (Atendimento, Vendas, IA, Análise e Configurações) é um grupo que abre e fecha mostrando as suas telas, e o grupo da tela atual já nasce aberto. As abas que ficavam no topo de cada área saíram, porque as mesmas telas agora estão no menu. A busca de telas (⌘K), o nome de quem está logado e o "Sair" foram para o menu; na barra do topo ficam o seletor de organização, o sino, o idioma e o tema. O botão de recolher o menu subiu para o topo dele, e o fundo ganhou o degradê verde. Nenhum endereço mudou. Nada precisa ser feito ao atualizar.

### Corrigido

- **A IA deixa de responder por cima de quem acabou de responder o cliente** Quando alguém da equipe respondia o cliente (pelo celular ou pela tela) enquanto a IA ainda estava escrevendo a resposta dela, a IA enviava assim mesmo, poucos segundos depois da pessoa, às vezes em duas ou três mensagens seguidas. A pausa da IA só era conferida no começo da resposta. Agora ela é conferida de novo logo antes de cada mensagem: se uma pessoa assumiu a conversa nesse meio-tempo, a IA não envia aquela mensagem nem as seguintes, e a conversa segue com a pessoa. Vale para as respostas e para as retomadas automáticas. Respostas aprovadas por alguém da equipe e o envio do link de reunião continuam saindo normalmente. Nada precisa ser feito ao atualizar.

## [3.17.2] — 2026-10-10

### Corrigido

- **Conexão com o banco que falha no meio de uma operação deixa de ser reaproveitada** Quando uma consulta estourava o tempo limite no meio de uma operação em várias etapas, a conexão voltava para o grupo de conexões como se estivesse limpa, e a próxima tarefa que a recebesse podia rodar dentro da operação de quem falhou. Isso já estava corrigido em parte do motor; agora vale também para a avaliação de saúde do número, a resposta a um caso que ficou obsoleto, o envio de campanha, a revisão e a movimentação de etapa feitas pela supervisão e a importação da agenda histórica. A conexão que falhou é descartada e uma nova é aberta para a tarefa seguinte. Nada muda para quem usa e nada precisa ser feito ao atualizar.

- **"Sugerir resposta" e "Testar" passam a respeitar o horário de resposta, não o de disparo** Fora do horário de disparo (por padrão, antes das 7h e depois das 22h), o botão "Sugerir resposta" da conversa e o "Testar" do agente falhavam por estarem fora da janela de envio, mesmo com a conexão configurada para responder 24 horas. A sugestão é resposta a uma mensagem que o cliente mandou, então agora vale o horário de resposta da conexão, o mesmo já usado quando a resposta aprovada é enviada. O horário de disparo de campanhas e de retomadas não muda. Nada precisa ser feito ao atualizar.

- **Aba Teste do agente mostra qual ação a IA propôs, em vez de "(sem nome)"** Na aba Teste do agente, cada passo do trace aparecia como "(sem nome)" e com os argumentos vazios, embora a lista "Ações propostas" logo abaixo mostrasse o nome certo. O trace agora mostra o nome real da ferramenta que a IA chamou e os argumentos que ela enviou. Nada muda no que é gravado nem no comportamento do agente, e nada precisa ser feito ao atualizar.

## [3.17.1] — 2026-10-10

### Corrigido

- **Next.js e bibliotecas internas sobem para versões com correção de segurança** O Next.js sobe de 16.3.4 para 16.3.8, que fecha uma falha grave de requisição forjada pelo servidor no otimizador de imagens e falhas de cache e de vazamento de conteúdo. Sobem também, para as versões corrigidas, as bibliotecas de imagem (`sharp`), de mapa de código (`source-map-js`) e as que atendem a porta MCP do CRM (`@modelcontextprotocol/sdk`, `hono`, `proxy-addr`, `ip-address`), além de `brace-expansion` e `fast-uri`. Com isso a auditoria de dependências de produção fica sem nenhum aviso aberto. Nada muda no uso: a atualização é interna e não pede ação de quem opera o servidor.

## [3.17.0] — 2026-10-10

### Adicionado

- **Pedido de parar ou de falar com uma pessoa dito em áudio que chegou tarde abre aviso na Central** Quando a transcrição de um áudio do cliente fica pronta depois de o assistente já ter respondido, um pedido para parar de receber mensagens ou para falar com uma pessoa abre um aviso na Central. Nada é bloqueado nem passado sozinho. O scrub da telemetria passa a apagar NIF, IBAN, código postal e CEP com hífen. Os classificadores de estágio e de manipulação só rodam quando chega mensagem nova do cliente, e o de estágio não recebe mais telefone nem e-mail.

- **Jev pode observar o clima e os pedidos do cliente, desligado por padrão** Novo cartão "Jev — decisões rápidas" em IA › Provedores. O Jev (System One, da TypeSafe AI) só funciona com a chave JEV_API_KEY no servidor e depois que um administrador o liga e aceita o aviso. Ligado, ele só observa: dá uma nota de clima e diz se o cliente pediu para falar com uma pessoa ou parar de receber mensagens onde a regra não reconheceu, e o cartão mostra quanto ele concordou com o sistema. Ele não bloqueia, não passa a conversa, não cala o assistente e não responde. A mensagem vai à TypeSafe, nos EUA, sem CPF, telefone e e-mail. Na área da saúde, confira o contrato antes de ligar.

### Corrigido

- **Vídeo e arquivo acima de 10 MB voltam a ser enviados pela conversa** Enviar pelo "+" da conversa um vídeo ou arquivo maior que 10 MB falhava com "Unable to read upload.", porque o servidor cortava o envio em 10 MB, embora o limite anunciado seja 50 MB. Agora o corte acompanha o limite de 50 MB.

## [3.16.1] — 2026-10-09

### Corrigido

- **Responder "Não" a uma pergunta da IA não passa mais a conversa para a equipe** O medidor de clima da conversa lia cada mensagem do cliente sozinha. Respostas curtas como "Não" ou "Negativo", dadas a uma pergunta da IA, recebiam nota de hostilidade e a conversa ia para a equipe no meio da qualificação. Agora o medidor lê também a última mensagem do atendimento, e resposta curta a uma pergunta conta como neutra.

## [3.16.0] — 2026-10-09

### Adicionado

- **O follow-up pode enviar imagem ou vídeo da Biblioteca de mídias** O passo de mensagem do follow-up pode enviar uma imagem ou vídeo da Biblioteca de mídias. Se a mídia não puder sair (sem termo, vencida ou revogada), a sequência é encerrada para aquele contato, com o motivo no histórico e um aviso na Central.

## [3.15.0] — 2026-10-09

### Adicionado

- **Limpeza automática de mídia antiga, desligada até alguém ligar, e a senha do dono do banco fora dos contêineres** Em Configurações, Organização, um interruptor novo liga a limpeza das fotos, áudios, vídeos e anexos de nota mais velhos que o prazo de guarda (mínimo de 30 dias). Ele vem desligado: depois da atualização nada é apagado. Ligado, a mensagem continua na conversa com o aviso "Mídia apagada pela política de retenção", e a limpeza pausa enquanto houver pedido LGPD em andamento. Também: o app e o worker deixam de receber a conexão do dono do banco.

### Corrigido

- **Segurança e dados: auditoria trancada, contato excluído por inteiro e assinatura do formulário pela tela** O registro de auditoria não pode mais ser alterado nem apagado por nenhum papel do banco além do dono, inclusive o do worker. A chave pública perde o TRUNCATE nos orçamentos de IA, e a atualização deixa de reabrir permissões no meio do caminho. Excluir um contato que já recebeu retorno automático apaga a ficha inteira, sem deixar histórico pela metade. Arquivar com a tela desatualizada mostra uma frase clara e não trava o banco. A porta de integração passa a barrar quem fica tentando adivinhar a chave (429). A edição do negócio registra o antes e o depois do valor e do responsável. Na captação por formulário, a assinatura de segurança pode ser ligada, trocada e removida pela tela.

## [3.14.0] — 2026-10-09

### Corrigido

- **Automações de aniversário e de agenda passam a enviar, e o WhatsApp oficial fica mais seguro** Atenção: automações de aniversário e de agendamento que mandam WhatsApp nunca enviavam e passam a enviar depois da atualização. Antes de atualizar, confira em Automações quais estão ligadas e desligue as que não quer. Também: o {{primeiro_nome}} sai nas automações; quem sai da equipe devolve as conversas abertas para a fila; etapa criada pela tela recebe o paciente no agendamento e no chamar humano; Esc na edição da etapa desiste; arrastar card com filtro ligado não trava mais; a etiqueta fica sempre em minúsculas (VIP = vip); excluir uma conexão fecha o aviso de conexão caída. No WhatsApp oficial, a recepção vê os modelos aprovados fora das 24h, o modelo pede os valores que exige (e guarda o link da imagem), o áudio gravado no Chrome toca e a integração que manda texto fora das 24h recebe a recusa na hora.

## [3.13.0] — 2026-10-09

### Adicionado

- **A IA manda mídia da Biblioteca** O agente de IA passa a mandar imagens e vídeos prontos da Biblioteca de mídias, uma por resposta, escolhendo pelo "quando usar". Mídia sem termo válido é recusada na hora.

- **Envio de mensagem aceita item da Biblioteca de mídias** A API de envio de mensagem passa a aceitar `media_library_item_id` e confere o termo de uso de imagem na hora do envio. A IA e os follow-ups passam a usar isso nas próximas versões.

### Alterado

- **Visual da clínica — títulos serifados, menu e abas novos, Início reorganizado** Os títulos de página passam para a letra serifada do site da clínica (Cormorant Garamond), sem caixa alta, e os números dos painéis ficam em Inter com dígitos de mesma largura. O menu lateral ganha mais respiro e ícones finos; as abas mostram a aba aberta em verde com sublinhado dourado e não repetem mais a frase da página. O Início abre com saudação e data, agrupa avisos iguais, mostra o texto inteiro dos itens, troca a agenda da semana por uma tabela e limpa o gráfico de conversas. Nenhum dado ou regra mudou.

### Corrigido

- **Agenda mais confiável: lembrete na hora certa, horário da clínica e marcação sem duplicar** O lembrete de véspera não sai mais no mesmo dia em que a consulta foi marcada, e o lembrete que o canal não pode entregar fica pendente em vez de ser dado como enviado. Repetir a mesma marcação devolve a consulta já criada. A agenda mostra sempre o horário da clínica. Agora dá para abrir um dia extra de atendimento pela tela e escrever observação e endereço ao marcar. Os erros do Google Agenda e do Meet dizem o motivo em português. Quem só pode ler não vê mais o botão de marcar. Nada precisa ser feito ao atualizar.

- **A IA não deixa mais o paciente sem resposta e não fala por cima da recepção** Quando a IA terminava a vez dela sem mandar nenhuma mensagem ao paciente (por exemplo, escrevia a pergunta mas não a enviava), o paciente ficava sem resposta. Agora a IA recebe um aviso e tem uma chance de enviar a resposta. Um passo de follow-up também não sai mais quando alguém da equipe assumiu a conversa: ele espera ou é encerrado, conforme a regra do fluxo. Também foram corrigidos: o pedido de resposta longa demais que o OpenRouter recusava, o gasto com Gemini que aparecia zerado em Uso e orçamento, e uma conexão com o banco que podia travar o atendimento depois de uma falha. Com o teto de gasto de IA ligado no modo que bloqueia, quem usa Gemini passa a ser barrado ao passar do teto, como já acontecia com os outros modelos. Nada precisa ser feito ao atualizar.

- **WhatsApp por QR não perde nem duplica mensagem, e o webhook passa a vir assinado** O eco de uma mensagem enviada pelo CRM não pausa mais a IA nem aparece duas vezes. Mensagem que chega com o banco fora do ar é reentregue e reprocessada a cada minuto; se não entrar, a Central avisa. Conversa iniciada pelo celular da clínica vira lead no funil padrão. Resposta citada pelo cliente fica ligada à mensagem original. A rota do webhook sem token só atende a rede interna.

  O `update.sh` recria o WAHA e o scheduler, e o WAHA passa a assinar as entregas. Quem atualiza só o app roda também `docker compose -f docker-compose.prod.yml --env-file .env up -d waha scheduler`. A exigência de assinatura segue desligada: ligue `WAHA_WEBHOOK_REQUIRE_SIGNATURE=true` só depois de ver `valid_signature = true` em `webhook_events_log`.

## [3.12.0] — 2026-10-09

### Adicionado

- **Catálogo de produtos lê os preços do PrecificaEva** Com PRECIFICAEVA_URL, PRECIFICAEVA_TOKEN e PRECIFICAEVA_ORGANIZATION_ID no .env, o CRM copia de hora em hora os preços dos serviços do PrecificaEva para Produtos (medicações não entram). Item da planilha com o mesmo nome é ligado, não duplicado. Sem as três variáveis, nada muda.

- **A IA pode responder quem escreve à noite, sem abrir follow-up e campanha** Em Conexões, na proteção de envio de cada número, há agora duas janelas. A janela de resposta vale quando o paciente escreve: a IA responde dentro dela. A janela de disparo vale para follow-up, campanha e mensagens que retomam conversa parada, que continuam só no horário comercial. Use 0 e 24 na janela de resposta para a IA responder a qualquer hora. Em branco, ela segue a janela de disparo, então nada muda até alguém configurar. O teto diário e o intervalo entre mensagens continuam valendo.

- **Prontuário sincroniza CPF protegido e endereço do paciente** A integração administrativa aceita CPF e endereço, mantendo campos vazios e bloqueando CPF divergente no contato vinculado. O CPF usa a criptografia existente da instalação; o endereço aparece na ficha de contato. Tentativas repetidas não duplicam cadastros, e nenhum conteúdo clínico é aceito.

### Corrigido

- **O aviso de transferência para a equipe não soa mais como recusa** Quando a IA passava a conversa para a equipe por um motivo genérico, um dos avisos ao cliente dizia "Prefiro não arriscar aqui", e isso soava como recusa mesmo quando o motivo era só concluir um cadastro. A frase foi trocada por "Para seguir com o seu pedido, chamei alguém da equipe."

- **IA mais rápida e telas do agente mais claras** O botão Publicar acende depois de salvar, e quando está apagado a tela escreve o motivo. Na lista, Despausar funciona para todo agente e o agente padrão não oferece Arquivar. O agente novo já vem com a empresa de IA da clínica, a lista de modelos só mostra os que conversam, e a confirmação de publicar fala português. A IA mostra "digitando..." enquanto pensa, responde mais rápido e o "Sugerir resposta" entrega o rascunho antes. Sem saldo no provedor, as respostas esperam a recarga e a Central avisa. O medidor de clima passa a usar a chave cadastrada pela tela, o roteador em "Automático" usa o modelo da clínica, a IA pode anotar a data de nascimento para a recepção confirmar, e integrações só leem as respostas prontas compartilhadas. Opcional: quem usa a OpenAI pode pôr OPENAI_REASONING_EFFORT=none no .env para respostas ainda mais rápidas.

## [3.11.0] — 2026-10-09

### Adicionado

- **Produtos agora podem ser editados pela tela** Cada produto ganhou um botão "Editar", que abre o formulário do cadastro já preenchido. Dá para corrigir nome, código, marca, categoria, preço, custo e estoque sem desativar e cadastrar de novo. Apagar a marca ou a categoria no formulário apaga o valor salvo.

### Alterado

- **Na lista de Funis, as ações de cada funil ficam num menu "⋯"** Renomear, Tornar padrão, Funil de clientes e Arquivar saíram da linha e foram para o menu "⋯" à direita de cada funil. A linha mostra só o nome, os selos e as setas de ordem, e o nome continua abrindo o quadro. Nenhuma ação mudou de comportamento.

### Corrigido

- **Os números das abas Automático e Aguardando do Inbox ficam cerca de quatro vezes mais rápidos** Para contar as conversas de cada aba, o sistema ainda consultava a ficha do contato de cada conversa. Agora a própria conversa guarda se o contato está bloqueado ou marcado para atendimento só por pessoa, e isso se atualiza sozinho quando a ficha muda. As abas mostram os mesmos números de antes.

- **Avisos e selos coloridos ficam legíveis no modo escuro** Avisos, faixas e selos de 27 telas usavam cores pensadas só para o fundo claro, como a faixa amarela de "Modo plataforma", o aviso azul de administradores e os pontos de saúde. No modo escuro eles viravam manchas claras com texto apagado. Agora usam as cores de aviso, erro, sucesso e informação do tema, que se ajustam sozinhas. Os QR codes e a prévia do logo continuam em fundo branco, porque o celular precisa dele para ler.

- **A IA pode dizer que volta a falar quando ela mesma agendou o retorno** Quando a IA agendava um retorno para o paciente e dizia "te retorno amanhã", uma das conferências de envio ainda barrava a frase como promessa sem retorno marcado. Agora a frase passa quando o retorno foi agendado na mesma resposta. Sem retorno agendado, continua barrada.

## [3.10.0] — 2026-10-08

### Adicionado

- **Conversas com visual novo, fotos e ações de venda na ficha** A lista diz por escrito quem atende e a etapa do funil; as abas menos usadas estão em "Mais". Paciente, IA e equipe têm balões diferentes, com o nome de quem respondeu. A ficha abre pelo botão "Ficha" em telas menores e traz "Ganhou" e "Perdeu". Fotos do Instagram passam a aparecer.

- **Prontuário consulta os detalhes do compromisso do paciente** A integração pode consultar tipo de atendimento, profissional e observações de um compromisso ao abrir o paciente. Exige as credenciais existentes de cadastro e agenda da mesma organização. Nenhuma migração ou configuração nova.

- **Início ganha a "Visão da clínica" para gestores** Quem é gestor ou administrador passa a ver no Início quatro painéis: conversas dos últimos 30 dias (quantas a IA resolveu sozinha, quantas tiveram a equipe e quantas ficaram sem resposta, com o tempo médio da primeira resposta), a agenda da semana por unidade com a taxa de comparecimento, o funil de vendas com os leads abertos por etapa e os ganhos e perdidos do mês comparados ao anterior, e a origem dos pacientes no mês. Lembretes automáticos e campanhas não contam como atendimento da IA. Atendentes continuam vendo só o "Meu dia".

### Corrigido

- **Os números das abas do Inbox e a lista de conversas voltam a carregar rápido** Para saber se uma conversa está com o robô ou esperando uma pessoa, o sistema consultava o contato duas vezes por conversa, cada vez passando pela regra de acesso. Com algumas centenas de conversas, os números das abas do Inbox chegavam a levar 8 segundos. Agora o contato é lido uma vez só, e cada contagem ficou cerca de duas vezes e meia mais rápida. As abas mostram os mesmos números de antes.

- **Conversas e Funil mais leves** O Funil passa a mostrar, nas etapas de ganho e perda, só os negócios fechados nos últimos 30 dias; os mais antigos aparecem com "Ver mais", logo abaixo dos filtros. Isso diminui o que a tela carrega a cada mudança, e o carregamento do quadro busca as informações complementares ao mesmo tempo em vez de uma depois da outra. Em Conversas, várias mudanças que chegam juntas viram uma atualização só da lista e da conversa aberta, e as mensagens da conversa não se redesenham mais a cada 30 segundos.

- **Follow-up, cada passo faz o que a tela promete** O passo "classificar a resposta" espera o cliente, as condições por resposta e por número de etapas passam a valer, o passo pausado por atendimento humano volta a andar e o histórico fala português claro. Na lista, cada fluxo ganhou Duplicar e Renomear. Confira os fluxos com a condição "não é": alguns contatos podem mudar de caminho.

- **IA no WhatsApp mais confiável: o paciente não fica sem resposta nem recebe resposta errada** A IA volta a responder sozinha depois de uma queda do banco, lê os horários da agenda no fuso certo e escreve sem "\n" nem asteriscos duplos. No modo assistido, o pedido de parar e o de falar com uma pessoa são atendidos na hora. Paciente que descreve o que sente não é tratado como irritado, e a IA não promete retorno sem ninguém responsável. Não é preciso fazer nada na instalação.

- **Menu "Ações" da Equipe não some para fora da tela** Em Configurações › Equipe, abrir o menu de um membro ou convite lá embaixo da lista fazia a página voltar ao topo e o menu ficar fora da tela, sem como alcançar "Revogar". O menu agora não trava a rolagem.

- **Configurações não abrem com valores padrão quando a leitura falha** Distribuição de atendimento e Marca não mostram mais o formulário com valores padrão quando a leitura falha — salvar ali sobrescreveria a configuração real. Nomes em português no menu: Histórico de alterações, Chaves de integração, Plano e cobrança, Etiquetas. Datas sem segundos.

- **Telas de IA dizem quando não conseguiram carregar, e falam português** Credenciais, Agentes, Follow-ups, Roteadores, Conhecimento, Memória, Habilidades, Casos, Propostas, Perguntas frequentes e Mídias passam a avisar quando a leitura falha, em vez de dizer que não há nada. "Skills" vira "Habilidades"; o gráfico de gasto diz a moeda certa (US$).

- **Funis, quadro, Produtos, Campanhas e Painel do funil mais claros** Menos termos técnicos (etiqueta, situação, contatos novos, retorno do anúncio). O card do funil diz "há 3 dias". Erro de leitura não aparece mais como lista vazia em Funis e Produtos, e desativar um produto pede confirmação.

- **Agenda, Contatos, Tarefas, Respostas rápidas e Radar mais claros** Menos jargão e menos ruído nas telas do dia a dia. Respostas rápidas ganham busca e grupos por assunto. O Radar mostra o tempo em dias e não diz "nenhum risco" quando falha. Na Agenda, o calendário vem primeiro e a linha dos dias não passa mais por cima do topo.

## [3.9.1] — 2026-10-08

### Corrigido

- **Agenda informa o nome do paciente às integrações** A listagem MCP da agenda preserva o nome do contato já resolvido pela consulta,
  permitindo que o Prontuário identifique o paciente em vez de exibir apenas o procedimento.

## [3.9.0] — 2026-10-08

### Adicionado

- **Biblioteca de mídias — imagens e vídeos com o termo de uso de imagem** Em Agente de IA › Biblioteca de mídias, o gestor sobe imagens e vídeos, diz quando usar, marca etiquetas e registra o termo de uso de imagem de quem aparece. A tela mostra se cada mídia está pronta para envio. O envio pelo agente e pelos follow-ups chega nas próximas versões.

- **Dá para marcar retorno daqui a 60 ou 90 dias pelo calendário de "Novo agendamento"** O calendário de "Novo agendamento" só mostrava horários dos próximos 30 dias, e
  o botão de próximo mês travava quando esses dias acabavam. Para marcar um
  retorno em 60 ou 90 dias, a recepção precisava procurar a data pela grade da
  Agenda.

  Agora o calendário busca os horários do mês que está na tela: é só avançar os
  meses pela seta e escolher o dia. O limite de quantos dias à frente cada tipo de
  consulta aceita (a janela de agendamento do tipo) continua valendo.

  E no fim do mês, quando o mês atual não tem mais nenhum horário livre, o
  calendário já abre no mês seguinte, em vez de mostrar um mês inteiro apagado.
  Quem precisar marcar um encaixe hoje ainda pode voltar ao mês atual pela seta.
  Nada para configurar.

- **Menu com seis áreas, abas no topo e as cores do Eva Financeiro** O menu lateral passa a mostrar só seis áreas (Início, Atendimento, Vendas, IA, Análise e Configurações). As telas de cada área aparecem como abas no topo, com uma frase dizendo para que serve cada uma, e "Ver tudo" leva à página com todas elas. O tema claro, em creme e verde, é o padrão; quem já tinha escolhido o escuro continua nele, agora em verde fechado. Nenhum endereço de tela mudou.

- **O texto do áudio do paciente aparece embaixo do áudio na conversa** Quando o paciente manda um áudio, a conversa passa a mostrar embaixo do áudio o texto do que ele falou, com o rótulo "Transcrição". É a mesma transcrição que a IA já usava para responder. Enquanto o texto fica pronto aparece "Transcrevendo…" por alguns minutos. A recepção pode ler a mensagem sem precisar ouvir. Se o áudio não pôde ser transcrito, nada aparece além do próprio áudio. Contatos anonimizados continuam sem o texto.

### Corrigido

- **Paciente que chega por anúncio do Facebook/Instagram no WhatsApp por QR ganha a origem do anúncio** Quando alguém clica num anúncio "Clique para o WhatsApp" e escreve para a clínica, a mensagem traz os dados do anúncio. No WhatsApp conectado por QR Code, o sistema procurava esses dados com um nome que não é o que chega, e o contato ficava sem a origem do anúncio. Agora o sistema reconhece os dois formatos. Vale para contatos novos: quem já estava cadastrado continua com a origem que tinha. Publicação comum compartilhada (que não é anúncio pago) continua sem marcar origem de anúncio.

- **Aplicar uma melhoria ou voltar uma versão não apaga mais a configuração do agente** Ao aplicar uma melhoria sugerida no texto do agente, o sistema publicava uma
  versão nova copiando só parte das configurações. Os materiais que o agente
  consulta, os follow-ups, os funis em que ele pode mexer, o papel de organizador
  e a divisão das respostas em mensagens curtas voltavam ao padrão, sem aviso.

  Do mesmo jeito, voltar o agente para uma versão antiga (ou criar um agente novo
  pela tela) não levava a configuração de follow-up.

  Agora a versão nova leva tudo o que a anterior tinha. Só muda o que a melhoria
  acrescenta ao texto.

  Portado do projeto original (DeskcommCRM, trabalho de webtecnica).

- **Automação "atribuir responsável" deixa de falhar em negócio que estava com a IA** Uma automação que passa o negócio para uma pessoa da equipe falhava quando o negócio estava com um agente de IA, e o negócio continuava com a IA. Agora a automação passa o negócio para a pessoa escolhida e tira a IA de dono, como acontece quando alguém faz isso pela tela.

- **O aviso de mensagem nova diz quem escreveu e abre a conversa** O aviso que aparece no canto da tela quando chega uma mensagem dizia sempre "Nova mensagem", sem dizer de quem era. Agora ele mostra o nome do paciente (ou o telefone, quando não há nome) e ganha o botão "Abrir conversa", que leva direto para a conversa. O mesmo nome aparece no aviso do sistema do computador, como já acontecia no aviso enviado ao celular.

- **A frase "já acionei o time" só sai quando faz sentido, e uma vez por dia** Quando o atendimento automático passa a conversa para uma pessoa, o paciente
  recebe um aviso como "Já acionei o time". Esse aviso saía em casos errados:

  - para quem nunca tinha recebido nenhuma mensagem automática naquela conversa
    (o detector de clima da conversa roda em toda mensagem, mesmo sem IA ligada);
  - repetido várias vezes seguidas quando o envio travava e era tentado de novo.

  Agora, quando é o detector de clima que passa a conversa, o aviso só sai se a
  IA já tinha conversado com o paciente ali. Lembrete da Agenda e campanha não
  contam como conversa com a IA. Quando é a própria IA (ou o agente conectado)
  que pede a passagem, o aviso sai mesmo que ela ainda não tenha respondido nada,
  para o paciente não ficar sem resposta.

  E o aviso sai no máximo uma vez a cada 24 horas por conversa. Se uma pessoa
  devolveu a conversa para a IA e a IA voltou a conversar, uma nova passagem avisa
  de novo. Um aviso que falhou e nunca chegou não conta, e o próximo sai
  normalmente.

  E quem responde começando com "parar" (por exemplo "Parar não é daqui") e cai
  nessa passagem recebe a confirmação de que as mensagens automáticas vão parar,
  e não a promessa de que um atendente vai responder. Perguntas como "tem como
  parar a dor?" ou "parar de tomar o remédio faz mal?", e frases como "pare de
  mandar o pedido nesse endereço", não mudam nada.

  As frases do aviso também perderam o travessão.

  Portado do projeto original (DeskcommCRM, trabalho de jmpo, melgarafael, Paulo
  Lima Jr e webtecnica).

- **A busca de contatos acha o paciente por nome e sobrenome** Em Contatos, digitar "Paulo Jr", "Paulo  Lima" (com dois espaços) ou "Silva Maria" passou a achar o cadastro "Paulo Lima Jr" ou "Silva, Maria". Antes, a busca só achava se as palavras estivessem juntas e na mesma ordem do cadastro. Digitar uma letra só, ou só sinais (parênteses, asteriscos), não traz mais a lista inteira como se fosse resultado: a lista fica vazia até haver pelo menos duas letras. A busca por nome e sobrenome vale também para procurar o paciente ao marcar na Agenda, e a regra das duas letras vale também para a busca de conversas.

- **Cartão do funil: o tempo na etapa só zera quando o negócio muda de etapa** No quadro do funil, o rodapé do cartão ("9d em Avaliação") mostrava, na verdade, o tempo desde a última conversa ou anotação. Bastava alguém escrever uma nota para o cartão voltar a "agora", mesmo com o paciente parado na mesma etapa há dias. Agora esse número conta desde que o negócio entrou na etapa e só zera quando ele muda de etapa. O aviso "Sem resposta há N dias" continua contando desde a última conversa.

- **A atualização diária da lista e dos preços dos modelos de IA voltou a rodar** Todo dia, de madrugada, o sistema deveria buscar a lista atualizada de modelos de inteligência
  artificial disponíveis pela OpenRouter, com os preços de cada um. Essa tarefa era recusada pelo
  próprio sistema e não fazia nada: o instalador cria dois segredos diferentes para as tarefas
  agendadas, e só essa tarefa aceitava um deles, enquanto o agendador manda o outro. Como a
  resposta dessas chamadas não era guardada, a recusa não aparecia em lugar nenhum.

  Agora ela aceita os mesmos segredos que as demais tarefas. Você não precisa fazer nada: nenhuma
  configuração muda e nenhum segredo precisa ser trocado.

- **Uma falha nos ajudantes da IA não deixa mais o paciente sem resposta** Antes de responder, a IA consulta dois ajudantes baratos: um dá um palpite de
  em que etapa do funil a conversa está, e o outro olha se a mensagem é uma
  tentativa de manipular o assistente. Os dois só aconselham, quem decide é a IA.

  Mesmo assim, se um deles falhasse (modelo que saiu do ar, chave de IA revogada,
  instabilidade do provedor), o atendimento inteiro parava e o paciente ficava
  sem resposta.

  Agora a IA responde do mesmo jeito, só sem o palpite daquele turno. A falha
  continua registrada em Uso de IA. O teto de gasto do mês segue interrompendo o
  atendimento de propósito: quando ele estoura, a conversa passa para uma pessoa,
  como já acontecia.

  Portado do projeto original (DeskcommCRM, trabalho de betoarts).

- **O gasto com a IA passa a ser contado também quando a clínica usa OpenAI ou OpenRouter** A tabela de preços que o sistema usa para calcular quanto custou cada resposta da IA só conhecia
  três modelos antigos da Anthropic. Quem usa OpenAI ou OpenRouter tinha o custo de cada resposta
  gravado como "desconhecido": a tela de Uso mostrava gasto zero e o limite de gasto mensal com IA
  nunca era alcançado, mesmo com o dinheiro saindo.

  Agora a tabela conhece os modelos atuais da OpenAI (linha GPT-4o e GPT-5.x) e da Anthropic
  (Claude 4.5 em diante e Claude 5), e reconhece o nome do modelo do jeito que a OpenRouter o
  escreve (por exemplo `openai/gpt-5.6-terra` ou `anthropic/claude-haiku-4.5`). Modelo que a tabela
  não conhece continua aparecendo como custo desconhecido, em vez de "de graça".

  Também deixou de ser arredondada para cima a conta de cada classificação de humor da mensagem:
  uma classificação que custa uma pequena fração de centavo era gravada como 1 centavo inteiro, e
  isso inflava o gasto que o limite mensal enxerga. A classificação de humor deixa de rodar quando
  nenhum agente de IA está no ar, e a mensagem "no credits remaining" da OpenAI passa a ser
  mostrada como falta de saldo, e não como erro desconhecido.

  As respostas antigas continuam sem custo; só as novas passam a ter.

  Vale uma olhada em "Uso e orçamento" depois de atualizar: se você definiu um limite mensal com a
  opção "Parar a IA", esse limite agora passa a ser alcançado de verdade e, quando for, a IA para de
  responder. Confira se o valor ainda faz sentido com o gasto real.

- **Tarefa da fila que derruba o robô deixa de ser repetida para sempre** O sistema guarda numa fila as tarefas que faz por trás da tela: preparar um material que você
  cadastrou, ler um áudio ou uma imagem, avisar outro sistema. Se uma dessas tarefas derrubava o
  robô no meio (por falta de memória, por exemplo), ela voltava para a fila sem contar como
  tentativa e derrubava o robô de novo, a cada 10 minutos, sem fim. Enquanto isso o robô podia
  deixar de responder os pacientes.

  Agora essa volta conta como tentativa. A primeira volta é imediata, porque quase sempre é só uma
  atualização do sistema que reiniciou o robô no meio de uma tarefa normal. Da segunda em diante
  ela espera cada vez mais antes de tentar de novo e, na quinta, o sistema desiste da tarefa e
  abre um aviso na Central dizendo qual tarefa parou.

- **O follow-up espera o horário de envio abrir sem desistir do paciente** Quando uma mensagem de follow-up caía fora do horário de envio — de noite, no fim de semana, ou fora do horário que a clínica escolheu —, o sistema já guardava a mensagem para a próxima abertura. O problema era que o fluxo não ficava sabendo disso: ficava perguntando "essa mensagem já saiu?" e, depois de umas onze horas, desistia do paciente e mostrava o aviso "Um fluxo de follow-up parou de tentar". Uma sexta à noite até a segunda de manhã já passava desse limite.

  Agora o fluxo sabe que está esperando o horário e até quando — tanto nos passos com texto pronto quanto nos passos em que a IA escreve a mensagem. Ele fica parado no mesmo passo até a abertura, manda a mensagem e segue normalmente. No histórico do follow-up aparece a linha "Segurou o envio até o horário permitido", com a data. Se o envio travar de verdade, sem sinal nenhum, o sistema continua desistindo e avisando como antes.

  Não é preciso fazer nada. Pacientes cujo fluxo já tinha parado por esse motivo não voltam sozinhos; a correção vale daqui para frente.

- **A IA lista os tipos de atendimento e já consulta os horários, na mesma resposta** Para oferecer um horário de verdade, a IA precisa fazer duas coisas: descobrir
  qual tipo de atendimento o paciente quer e, com isso, olhar os horários livres
  desse tipo. As instruções que a IA recebe só falavam do segundo passo. Na
  prática ela listava os tipos de atendimento, parava ali e respondia "vou
  verificar", sem nunca consultar a agenda.

  Agora, quando a IA tem as duas capacidades ligadas ("Ver o que a empresa
  atende" e "Ver horários livres na agenda"), ela recebe a instrução de fazer os
  dois passos na mesma resposta: escolher o tipo pelo que o paciente descreveu e
  consultar os horários desse tipo antes de responder. Se o tipo pedido não
  existe, ela diz isso e nomeia os que existem.

  Vale também no botão Testar do agente. Quem não tem as duas capacidades
  ligadas não percebe diferença.

  Portado do projeto original (DeskcommCRM, contribuição de webtecnica).

- **A IA espera a foto ou o PDF ser lido antes de responder, e sabe quando não conseguiu ler** Quando o paciente manda uma foto, um PDF ou um áudio e logo em seguida escreve
  a pergunta em outra mensagem, a IA agora espera a leitura do arquivo antes de
  responder. Antes ela respondia pela mensagem de texto e pedia "me conta o que
  aparece na foto?" sobre um arquivo que o sistema terminava de ler segundos
  depois.

  A espera tem limite: se a leitura travar, a IA responde mesmo assim depois de
  dois minutos. Vídeo que o sistema não lê (o padrão) e as fotos e áudios antigos trazidos
  quando se conecta o número oficial não seguram a resposta.

  E quando a leitura falha de vez, a IA fica sabendo que houve um arquivo que não
  deu para ler e avisa o paciente, em vez de comentar um documento que nunca
  abriu. Mensagens de quem pediu para ser anonimizado continuam sem nenhum texto
  regravado.

  Portado do projeto original (DeskcommCRM, trabalho de Opp4System, melgarafael
  e Felipe Oliveira).

- **A IA não ouve mais "não há vaga" quando pede um dia e um período ao mesmo tempo** Quando a IA procurava horários livres dizendo ao mesmo tempo o dia que o
  paciente pediu e quantos dias olhar para a frente, a busca era recusada e
  voltava vazia. A IA podia então dizer ao paciente que não havia vaga, mesmo
  com a agenda livre.

  Agora o dia pedido pelo paciente vale e a busca segue normalmente. Nada muda
  na tela nem na configuração da agenda.

  Portado do projeto original (DeskcommCRM, contribuição de webtecnica).

- **A IA não diz mais que está vendo os horários sem consultar a agenda, e a passagem para a equipe não soa como resposta a um pedido** A IA podia escrever "Estou vendo os horários" ou "Estou conferindo os horários" e terminar com "Me dá só um instante?" sem ter consultado a agenda. Como nada voltava sozinho, o paciente ficava esperando. Agora essas frases são barradas antes de sair: a IA precisa consultar a agenda e responder com os horários reais, ou dizer o que pode fazer agora.

  Quando a própria IA decide passar a conversa para alguém da equipe sem ter escrito nada antes, o aviso automático deixa de começar com "Sem problema", que soava como resposta a um pedido que o paciente não fez.

- **A IA para de responder duas vezes ou de mandar resposta atrasada** Quando o paciente escreve em várias mensagens seguidas ("Oi", "Boa tarde" e
  depois a pergunta), a IA às vezes mandava "Como posso ajudar?" com a pergunta
  já na conversa, e logo depois respondia de novo. Outras vezes a mesma
  mensagem do paciente recebia duas respostas quase iguais.

  Agora, se o paciente escreve de novo enquanto a IA ainda está preparando a
  resposta, essa resposta desatualizada não é enviada: a IA lê a conversa
  inteira e responde a tudo de uma vez. E se uma resposta já cobriu a última
  mensagem do paciente, a IA não responde a ela uma segunda vez.

  A resposta desatualizada só fica para trás quando o sistema confere que a
  mensagem nova já tem uma resposta a caminho. Se algo falhou no recebimento
  dela, a resposta preparada sai mesmo assim, para o paciente nunca ficar sem
  nenhuma. E quem conversa com a clínica por dois números recebe resposta em
  cada um deles.

  Para quem escreve sem parar não ficar sem resposta, essa espera vale só
  enquanto a mensagem mais antiga sem resposta tiver menos de 2 minutos. Depois
  disso a resposta sai mesmo assim. E nos últimos minutos antes de fechar o
  horário de envio (ou o horário de atendimento do agente), a resposta também sai
  mesmo assim, para o paciente não esperar até o dia seguinte. Nenhuma
  configuração é necessária.

  Portado do projeto original (DeskcommCRM, trabalho de Elias Gervanno,
  automatikpg-ux e melgarafael).

- **A IA só enxerga e mexe nos dados do paciente com quem está conversando** No meio de uma conversa, a IA conseguia buscar a ficha, o telefone, as conversas, o histórico de mensagens, os negócios, a agenda e os retornos de **outro** paciente da clínica, se alguém pedisse com jeito. E, quando anotava algo (um valor, uma etiqueta, uma marcação ou remarcação de consulta), podia gravar na ficha de outro paciente sem que ninguém percebesse.

  Agora, durante o atendimento, a IA só lê e altera o que é do paciente daquela conversa. Qualquer pedido sobre outra pessoa volta para ela como recusa, com o motivo, e a recusa fica registrada na auditoria. Pelo mesmo motivo, no atendimento a IA não lê mais as sugestões de melhoria do aprendizado automático, que nascem de conversas com outros pacientes. Se a IA informa o negócio errado ao anotar algo e o paciente tem um único negócio aberto, a anotação vai para esse negócio; com nenhum ou com vários, ela recusa em vez de escolher por palpite.

  O que a equipe faz pela tela, as automações e as integrações por chave continuam como antes. A marcação de consulta pela IA segue funcionando normalmente para o paciente da conversa.

  Porte do projeto original (DeskcommCRM), trabalho de Rafael Melgaço, webtecnica, Paulo Lima Jr e jmpo.

- **A IA não promete mais "vou ver os horários" sem olhar a agenda** Já existia uma trava que impede a IA de dizer "vou verificar os horários" e
  encerrar a conversa sem consultar a agenda. Ela só reconhecia algumas formas de
  falar. Frases como "vou chamar a responsável pra ver os horários", "vou
  organizar seu atendimento" ou "vou verificar sua consulta" passavam, e o
  paciente ficava esperando uma resposta que não vinha.

  Agora a trava reconhece essas formas também. Quando a IA promete olhar a agenda,
  ela é obrigada a consultar os horários de verdade na mesma conversa e responder
  com o que encontrou.

  Frases normais continuam passando, como "vou confirmar se o plano cobre a
  consulta", "vou verificar o valor da sessão", "vou verificar o atendimento pelo
  seu convênio" e o lembrete "estou confirmando sua consulta de amanhã às 9h,
  podemos contar com você?". E quando a IA confirma a presença do paciente na
  agenda, ela pode dizer "seu horário está confirmado" sem ser barrada. Mas confirmar a
  presença não libera dizer que outro horário "está agendado" ou "está marcado":
  para isso a IA continua tendo de marcar de verdade. Nada muda na tela.

  Portado do projeto original (DeskcommCRM, contribuições de webtecnica, Gyanu
  Mayank e Rafael Melgaço).

- **Na conversa, a resposta enviada não some e o texto que você começa a digitar não é apagado** Duas correções no campo de resposta das conversas. A mensagem que a recepção acabou de enviar passa a aparecer sempre no fim da conversa, mesmo quando a pessoa tinha rolado o histórico para cima. E o texto que a pessoa começa a digitar enquanto a mensagem anterior ainda está saindo não é mais apagado quando o envio termina, e a mensagem que ela escolheu citar nessa próxima resposta continua marcada; se o envio falhar, o texto que não saiu volta para o campo junto com o que já estava escrito.

- **A IA entende as respostas repetidas ou em lista dos seus ajudantes em todos os pontos** Alguns modelos de IA devolvem a resposta pedida duas vezes seguidas, ou dentro
  de uma lista. Em parte do sistema isso já era tratado; nos pontos que faltavam
  a resposta era lida como erro.

  Faltavam o resumo que a IA grava no fim de cada atendimento, a escolha do
  caminho do follow-up, o detector de tentativa de manipular a IA, o detector de
  promessa fora da tabela e a sugestão de funil do primeiro acesso. Neles, uma
  resposta perfeita, só que repetida, fazia o resumo ser refeito, o follow-up
  perder a classificação ou o detector deixar passar um aviso.

  Agora todos leem a primeira resposta válida. Quando não há resposta legível,
  o comportamento é o mesmo de antes.

  Portado do projeto original (DeskcommCRM, trabalho de webtecnica e melgarafael).

- **Mensagens da IA chegam em ordem e nunca em branco** A IA não manda mais mensagem em branco para o paciente. Quando a resposta que
  ela escreveu fica vazia, o sistema devolve para ela reescrever antes de enviar.

  Para quem liga a opção "responder em várias mensagens curtas": a IA parava de
  escrever uma resposta só e disparava várias mensagens ao mesmo tempo, que às
  vezes chegavam fora de ordem no WhatsApp. Agora ela escreve uma resposta só,
  em parágrafos curtos, e o sistema envia cada parágrafo como uma mensagem, na
  ordem e com a pausa de quem digita. O limite de mensagens por resposta continua
  valendo: o que passar dele vai junto na última mensagem, e sempre sobra espaço
  para a IA mandar mais uma mensagem na mesma resposta (por exemplo, confirmar um
  horário depois de olhar a agenda).

  Quem usa essa opção vai notar que a divisão agora segue os parágrafos da
  resposta, e não mais o tamanho.

  Portado do projeto original (DeskcommCRM, trabalho de jmpo, VANDER GUSTAVO
  ALVES e melgarafael).

- **O radar de negócios esfriando deixa de parar por causa de um negócio com consulta** O radar que marca os negócios "esfriando" no funil parava de funcionar para a clínica inteira quando encontrava um negócio com consulta adiada ou com presença vencida na Agenda: esse negócio travava a gravação e os outros nem chegavam a ser olhados. Agora um negócio problemático não atrapalha os demais, e, se alguma gravação falhar, isso fica contado no registro da tarefa.

- **Campos do funil: a lista de opções aceita vírgula e nomes com duas palavras** Em Configurações › Funis, ao criar um campo de lista (por exemplo "Procedimento"), a vírgula sumia logo depois de digitada e a palavra seguinte grudava na anterior. Também não dava para escrever uma opção de duas palavras, como "Limpeza de pele": o espaço sumia. Agora a lista aceita "Botox, Limpeza de pele, Peeling" digitada normalmente, e ao salvar os espaços sobrando nas pontas e as opções vazias são descartados.

- **"Marcar como perdido" com motivo "Outro" deixa de dar erro** Num funil sem motivos de perda cadastrados, escrever um motivo próprio em "Outro" (por exemplo, "Paciente escolheu outra clínica") parecia aceito, mas ao confirmar aparecia um erro técnico e o negócio não era fechado. Agora a janela avisa na hora que esse motivo não está na lista e mostra onde cadastrá-lo (Configurações › Funis). Deixar o detalhe em branco continua valendo e grava "Outro". Se mesmo assim o motivo chegar recusado, a mensagem passa a ser a explicação em português, e não o erro técnico.

- **O quadro do funil cabe na tela, com o nome da etapa sempre visível** No quadro do funil, quando uma etapa tinha muitos pacientes, a página inteira descia e a barra para andar para o lado só aparecia lá no fim da etapa mais comprida. No caminho, o nome da etapa sumia do alto. Agora o quadro ocupa a altura da tela: a barra para andar para o lado fica sempre embaixo, visível, e o nome e o total de cada etapa ficam presos no alto enquanto você desce pelos cartões.

- **A recepção vê na Agenda os horários ocupados no Google da médica e o nome de quem atende** Quem trabalha na recepção (papel Colaborador ou Somente leitura) abria a Agenda
  e não via os compromissos que a médica marcou no Google Agenda dela. O horário
  parecia livre, e quando a recepção clicava para marcar, a Agenda recusava com o
  aviso "fora dos horários que você publicou", que apontava para o motivo errado.
  Agora esses horários aparecem na grade como "Ocupado" para toda a equipe, do
  mesmo jeito que já apareciam para a própria médica e para o gerente. O nome do
  compromisso pessoal continua escondido: aparece só "Ocupado".

  Para o Colaborador, a barra com os nomes da equipe vinha vazia, com um aviso de
  "sem permissão" ao abrir a Agenda, e o painel de marcar escrevia "Você" e "Você
  ainda não publicou seus horários" sobre a agenda da médica. Agora a barra mostra
  os nomes, e o painel só diz "Você" quando a agenda é mesmo de quem está usando.
  Quem tem o papel Somente leitura continua sem os nomes, mas o aviso agora
  explica o motivo.

  O Prestador de serviço continua vendo só a própria agenda, como antes. Quando
  ele abre um tipo de atendimento que é de outra pessoa, o painel também não diz
  mais "com Você" sobre a agenda dela.

  Quem entrou pelo login EvaLink e ainda não preencheu o nome completo aparece
  para o gerente pelo começo do e-mail (por exemplo "dra.ana"), como antes, e não
  como "Sem nome". Em espanhol, o painel mostra "Tú" e "Sin nombre" no lugar das
  palavras em português. Nada para configurar.

- **Salvar o negócio não desfaz mais o que a IA ou um colega acabou de gravar** Quando a ficha de um negócio ficava aberta e, nesse meio tempo, a IA ou outra pessoa preenchia um campo do funil (por exemplo, o convênio ou a queixa do paciente), salvar a ficha devolvia esse campo ao valor antigo, sem aviso. Agora a ficha do negócio e o painel do funil na conversa enviam só os campos que você mudou. O que os outros gravaram continua lá.

- **Tarefa agendada que falha passa a aparecer no registro do agendador** O sistema tem um agendador que, minuto a minuto, dispara as tarefas automáticas: lembretes da
  agenda, campanhas, sincronização com o Google, limpeza de dados antigos e outras. Quando uma
  dessas tarefas falhava, o erro era jogado fora e ninguém ficava sabendo — foi assim que a
  atualização diária dos modelos de IA ficou recusada sem que ninguém visse.

  Agora, quando uma tarefa falha, o registro do agendador mostra qual tarefa falhou, o motivo que o
  servidor deu e o que conferir. Quando tudo dá certo, nada muda no registro. Não é preciso mudar
  nenhuma configuração: a mudança chega com a atualização normal do sistema.

- **Mensagem enviada pelo CRM não aparece mais em dobro na conversa do WhatsApp** Às vezes a mensagem que a recepção ou a IA enviava pelo CRM aparecia duas vezes na conversa, porque o WhatsApp (conexão por QR Code) devolve uma cópia da mensagem antes de o sistema terminar de registrar o envio. Agora as duas cópias recebem a mesma identificação e o sistema guarda só uma. Junto veio um acerto no "responder citando": citar uma mensagem que a própria clínica enviou (pelo CRM ou digitada no celular) volta a aparecer como citação no WhatsApp do paciente.

  E quando o mesmo paciente está cadastrado duas vezes (uma pelo número de telefone e outra pelo código interno do WhatsApp), a mensagem enviada pelo CRM continua mostrando os tiques de entregue e lida, e continua podendo ser citada.

- **Mensagem do WhatsApp com horário em formato diferente não se perde mais** Quando o WhatsApp (conexão por QR Code) enviava o horário da mensagem num formato diferente do esperado, o sistema dava erro e a mensagem do paciente não entrava na conversa. Agora o sistema reconhece o formato do horário e, se não conseguir entender, usa a hora em que a mensagem chegou. A mensagem sempre entra.

## [3.8.0] — 2026-10-07

### Adicionado

- **O texto do lembrete da agenda pode ser escrito por tipo de agendamento** Em Configurações › Agenda, cada tipo de agendamento com o lembrete ligado ganha
  um campo para o texto da mensagem, com a lista de variáveis e uma prévia que
  mostra exatamente o que o paciente vai receber.

  As variáveis são `{{primeiro_nome}}`, `{{nome}}`, `{{quando}}` (que vira "hoje",
  "amanhã" ou o dia da semana com a data), `{{data}}`, `{{hora}}`,
  `{{dia_semana}}`, `{{unidade}}`, `{{endereco}}`, `{{profissional}}` e `{{tipo}}`.
  Variável sem valor some do texto sem deixar chaves. Uma variável escrita errado,
  como `{nome}` ou `{{primeiro nome}}`, é recusada ao salvar.

  Em branco, o lembrete continua com a frase de sempre. Quem não mexer no campo
  não percebe diferença nenhuma.

  Portado e estendido do projeto original (DeskcommCRM, de Ian Couto).

- **Painel do funil — os números do período de um funil, juntos e com a régua de cada um** Em Análise › Ver tudo em Análise há uma tela nova, o Painel do funil, para quem
  é gestor ou administrador. Ela mostra, para o funil e o período escolhidos:
  quantos leads entraram, quantos interagiram (chegaram à etapa ligada ao passo
  "Primeiro contato" do agente), até onde cada um chegou no funil, os ganhos e a
  receita, os agendamentos com realizados, faltas e taxa de comparecimento, e —
  com a conta de anúncios da Meta conectada — o investimento, o custo por venda e
  o ROAS.

  Embaixo de cada número está o que ele conta. Quando um número não pode ser
  medido, a tela diz por quê e onde consertar, em vez de mostrar zero.

  Dá para recortar tudo por um campo de lista da ficha do contato (por exemplo,
  Origem), por um campo de lista do card, por etiquetas do contato que começam com
  um prefixo (por exemplo, `criativo-`) ou pela campanha de anúncio.

  Nenhuma ação é necessária. O investimento é o gasto da conta de anúncios
  inteira, não só do funil escolhido — a tela avisa isso ao lado do custo por
  venda e do ROAS.

### Alterado

- **Consulta marcada em cima da hora não recebe mais o lembrete que já tinha passado** Quando um compromisso era marcado (ou remarcado) para menos tempo do que a
  antecedência do lembrete, por exemplo às 18h30 para as 16h do dia seguinte com
  o aviso de 24 horas antes, o lembrete saía poucos minutos depois da marcação.
  Agora esse aviso não sai: a hora dele já tinha passado quando o compromisso foi
  marcado.

  Quem contava com esse aviso imediato deixa de recebê-lo. Para avisar também quem
  marca em cima da hora, dá para acrescentar um segundo aviso mais curto no tipo de
  agendamento (Configurações › Agenda, "E de novo, quantos minutos antes"). Isso
  vale para todos os compromissos do tipo: quem marca com antecedência passa a
  receber os dois avisos.

  Portado do projeto original (DeskcommCRM, de webtecnica).

### Corrigido

- **Quando a leitura da agenda falha, o registro diz o motivo** Quando o CRM não consegue ler a agenda antes de mandar um follow-up ou uma automação, ele adia o envio. Esse adiamento passa a registrar o motivo da falha, e um aviso só por falha, em vez de um por contato. Assim dá para achar e corrigir a causa em vez de os envios ficarem adiados sem explicação.

- **O editor de horário da equipe volta a caber na janela** Em Equipe › Atendimento › "Editar horário", cada janela da jornada voltou a ficar numa linha só: dia, início, "–", fim, unidade e lixeira, nessa ordem. Desde que o seletor de unidade entrou, a lixeira descia para baixo e o campo de fim e o botão Salvar ficavam cortados na borda direita.

- **A busca de nomes no financeiro espera 7 dias antes de perguntar de novo pelo mesmo contato** O CRM pergunta ao financeiro o nome dos contatos que chegam sem nome. Ele refazia a mesma pergunta pelos mesmos contatos o dia inteiro, regravando centenas de cadastros por hora. Agora só volta a perguntar por um contato depois de 7 dias, o que tira peso do banco.

- **O follow-up não dispara o fluxo inteiro numa só resposta** Num menu de follow-up (1/2/3), uma resposta que não casava o ramo fazia o
  fluxo reenviar o menu e, no mesmo instante, as mensagens seguintes e o
  aviso de “não respondeu”. Agora só avança o passo daquela resposta; a
  próxima pergunta espera o cliente de novo.

- **A sequência de retomada por silêncio não recomeça sozinha** O gatilho "contato em silêncio" manda uma sequência de mensagens para quem parou
  de responder. Antes, quando a sequência terminava sem resposta (ou era encerrada
  porque uma pessoa da equipe assumiu, a etapa do funil bloqueia ou o contato foi
  anonimizado), o contato continuava calado e, um minuto depois, a mesma sequência
  começava de novo, do primeiro toque, sem fim.

  Agora:

  - **Uma sequência por silêncio.** Depois que ela termina, o contato só recebe
    outra se responder e ficar calado de novo pelo tempo configurado, contado a
    partir da última mensagem dele ou do fim da sequência anterior, o que vier
    depois. Uma sequência nunca começa colada na anterior.
  - **Contato antigo não recebe nada ao ligar o fluxo.** Só conta quem mandou
    mensagem depois que o fluxo foi ativado. Antes, ativar um fluxo de silêncio
    mandava a sequência de uma vez para toda conversa aberta calada, inclusive de
    meses atrás. Isso vale também na atualização: quem já estava calado na hora de
    atualizar não recebe a sequência daquele silêncio.
  - **Contato anonimizado fica de fora.**
  - **Mais de mil conversas abertas** passam a ser todas consideradas, e não só um
    pedaço escolhido pelo banco.

  Para que **qualquer resposta encerre a sequência**, ligue "cancelar ao responder"
  no gatilho do fluxo. Essa opção vem desligada: sem ela, a resposta do contato
  segue para o próximo passo do fluxo.

  Armar o fluxo num agente também conta como ligar: quem ficou calado entre
  ativar o fluxo e publicar o agente que o arma não recebe a sequência de uma vez.
  Publicar de novo um agente que já armava o fluxo, publicar uma versão nova de um
  fluxo que já está ativo, mudar o tempo de silêncio ou o "cancelar ao responder"
  não mexem nisso.

  Nenhuma ação é necessária.

- **A resposta do follow-up sai depois que o lead responde** Num fluxo de follow-up que espera a resposta do cliente (menu 1/2/3), a
  primeira mensagem saía e a seguinte ficava parada depois do "1". O
  acompanhamento volta a avançar e enviar a mensagem do ramo escolhido.

- **O follow-up respeita as mesmas regras por qualquer caminho, não fala por cima da equipe e sai com o nome do contato** Um passo de texto fixo do follow-up podia sair por um atalho que não conferia
  as regras de envio. Agora ele passa pelas mesmas conferências da mensagem
  escrita pela IA:

  - respeita a janela de envio configurada para a organização e o horário de
    envio do número (por padrão, das 7h às 22h). Fora dela, o passo espera a
    abertura;
  - se o fluxo encerra quando o contato responde, a resposta encerra antes de o
    passo sair, também quando ela chega no meio de uma espera;
  - etapa do funil que interrompe follow-ups e contato anonimizado encerram a
    sequência;
  - número em modo de teste (ou contato sem autorização) encerra a sequência com
    o motivo escrito, em vez de deixá-la parada até expirar.

  O que continua só no envio feito pelo processo de segundo plano (worker), e
  não no atalho do texto fixo: o teto diário e o aquecimento do número, a trava
  de texto repetido em massa, a base legal da LGPD e a trava de promessas. Numa
  instalação com o worker ligado, ele pega quase todos os passos em segundos.

  O follow-up não fala mais por cima de quem está atendendo. A sequência é
  encerrada, com o motivo "uma pessoa da equipe está atendendo esta conversa",
  quando alguém da equipe respondeu ao contato depois da última mensagem dele
  (pela caixa de entrada ou pelo celular), quando a conversa está atribuída a uma
  pessoa ou quando o atendimento humano foi pedido. Nos fluxos marcados como
  "Permitir durante handoff", atribuição e resposta da equipe não encerram. Em
  fluxos disparados por etapa ou por inscrição manual, a mensagem da equipe só
  conta quando responde a algo da sequência: o contato falou depois que ela
  começou, ou o follow-up já tinha mandado um passo. Mover o negócio para
  "Proposta enviada" e depois mandar a proposta não encerra a cobrança. A
  saudação e a mensagem de ausência automáticas do WhatsApp Business (até 10
  segundos depois da mensagem do contato) não contam como resposta da equipe.
  O gatilho de silêncio não reinscreve, no mesmo silêncio, quem foi encerrado
  porque uma pessoa da equipe está atendendo.

  `{{nome}}` e `{{primeiro_nome}}` saem preenchidos nos passos de texto e de
  modelo. Quando o contato não tem nome cadastrado, vale o nome do perfil do
  WhatsApp. Sem nenhum dos dois, a variável sai do texto: "Ei, {{primeiro_nome}},
  tá por aí?" vira "Ei, tá por aí?". Se o texto era só a variável, o passo é
  pulado com o motivo escrito no histórico. Na caixa de entrada, os modelos
  também passam a usar o nome do perfil.

  Num menu de follow-up, um áudio ou uma imagem em resposta conta como resposta,
  como antes, e a espera não recomeça a contar quando nada chega.

  O "modelo de reserva" de uma mensagem escrita pela IA agora funciona. Ele sai,
  com as mesmas regras, quando a IA tentou enviar e foi barrada pelas regras do
  atendimento, ou quando falhou na última tentativa. Ele não sai quando a IA
  decidiu não escrever, nem com o agente pausado ou em modo assistido. O
  histórico do acompanhamento mostra quando a mensagem saiu pelo modelo de
  reserva. Nenhuma ação é necessária.

- **O lembrete da agenda sai pelo WhatsApp do paciente, na hora certa, e acompanha a remarcação** O lembrete do compromisso podia sair por qualquer conexão ativa da organização,
  inclusive o Instagram. Agora ele sai sempre por um número de WhatsApp, de
  preferência o da conversa em que o paciente já fala.

  A hora escrita no lembrete passa a ser a do fuso do compromisso (o da unidade em
  que ele foi marcado), e não a da organização. Para quem atende num fuso só, nada
  muda.

  Remarcar um compromisso para outra data passa a refazer o lembrete da data nova.
  Antes, o aviso que já tinha saído para a data antiga impedia o da data nova, e o
  paciente ficava sem lembrete.

  O mesmo lembrete também não sai mais duas vezes seguidas quando algo falha no
  meio do envio, nem quando o compromisso é cancelado ou remarcado enquanto a
  rodada de envio está em andamento.

  Portado do projeto original (DeskcommCRM, de webtecnica e melgarafael).

- **O quadro do funil abre fazendo menos consultas ao banco** Abrir o quadro do funil ficou mais leve para o banco. Num funil com cerca de 800
  negócios, cada abertura fazia uns 44 pedidos ao banco; agora faz uns 17. Como o
  quadro é recarregado toda vez que um negócio muda, a economia se repete o dia
  inteiro.

  O que mudou por dentro:

  - Os pedidos que buscam dados de muitos contatos de uma vez agora levam até 300
    contatos por vez, e não 100.
  - A próxima ação sugerida pela IA só procura os negócios abertos dos contatos que
    realmente têm uma sugestão, em vez de reler o funil inteiro.

  Nada muda na tela: os cartões, as colunas (inclusive as de ganho e perda), a
  nota da IA, a conversa e os marcadores aparecem como antes.

- **O Radar volta a abrir com centenas de negócios abertos** Com algumas centenas de contatos com negócio aberto, o Radar falhava sempre e a tela mostrava "Erro interno" a cada poucos segundos. A leitura da agenda que ele faz agora sai em lotes de 100 contatos.

- **Abrir o Inbox, as conversas e o quadro volta a ser rápido** Toda leitura de quem está logado ficou lenta — o Inbox chegava a dar erro ao abrir, e a lista de conversas e o quadro demoravam vários segundos. A regra que decide o que cada pessoa pode ver refazia, em cada linha, a checagem de "esta pessoa está em atendimento de suporte?", mesmo sem suporte nenhum em andamento. Agora essa checagem só roda quando existe uma sessão de suporte aberta. Ninguém passa a ver ou a fazer nada diferente do que via e fazia antes.

## [3.7.0] — 2026-10-07

### Adicionado

- **Importação administrativa de histórico de agenda** Comando com prévia e aplicação transacional para agendamentos passados com contatos conferidos. Preserva existentes, recusa conflitos e não dispara convites ou automações. Exige migração e ambiente administrativo da instalação.

## [3.6.1] — 2026-10-06

### Corrigido

- **Anonimizar um paciente passa a apagar também o que a IA e a equipe escreveram sobre ele quando o atendimento travou** Quando a IA não consegue resolver um atendimento, ela abre um "caso" para a equipe: escreve um
  título, um resumo do problema, o que está faltando e guarda um trecho das últimas mensagens do
  paciente. A equipe responde nesse caso, o pedido ganha um assunto e um próximo passo, e a Central
  recebe avisos — alguns com o resumo da conversa, e o de chamada perdida com o telefone no título.

  Nada disso era apagado ao anonimizar. O paciente aparecia como "Cliente Anonimizado", mas o relato
  sobre ele continuava legível nessas telas, com nome e tudo, e o sistema dizia que a anonimização
  tinha sido feita.

  Agora, ao anonimizar (pelo pedido formal ou pelo botão da ficha):

  - o caso fica sem título, resumo e trecho de conversa, e as respostas da equipe dentro dele somem;
  - o pedido fica sem assunto e sem o texto do próximo passo;
  - os avisos da Central sobre aquela pessoa são encerrados e ficam sem texto.

  O que é registro do trabalho da clínica continua: que houve um caso, quando foi aberto, em que
  situação estava, quem atendeu e quando. Assim as contagens de atendimento não mudam.

  O relatório de dados do titular (o que a clínica entrega quando o paciente pede os dados dele)
  passa a trazer esses mesmos registros.

  Quem já tinha sido anonimizado antes desta atualização é corrigido sozinho na hora de atualizar —
  inclusive os avisos de "atendimento parado" que o sistema continuou abrindo depois da
  anonimização, que repetiam o título antigo do caso.

- **O bloqueio de um contato só muda pelo pedido do paciente ou pelo botão do administrador** Quando um paciente pede para não receber mais mensagens, o contato fica
  bloqueado. Só o administrador pode desbloquear, pelo botão na ficha do contato,
  e isso fica registrado na auditoria.

  Essa regra valia na tela, mas não no banco: um atendente com algum conhecimento
  técnico conseguia desbloquear (ou bloquear) um contato por fora do sistema, sem
  ser administrador e sem deixar registro.

  Agora o próprio banco recusa. O bloqueio só é gravado quando o paciente pede
  para parar, e só é desfeito pelo botão Desbloquear. Editar os outros dados da
  ficha continua igual para todos. Nenhuma ação é necessária.

  Dois atalhos que desfaziam o bloqueio sem desbloquear também foram fechados:

  - O telefone de um contato bloqueado não pode mais ser trocado nem apagado pela
    ficha. Trocar o número fazia a próxima mensagem do paciente abrir um contato
    novo, sem bloqueio. Quem tentar vê o aviso "Este contato pediu para não
    receber mensagens" e precisa pedir ao administrador para desbloquear antes.
    Nome, e-mail e os outros campos continuam editáveis.
  - Ao juntar dois contatos da mesma pessoa, se um deles estava bloqueado, o
    contato que sobra fica bloqueado também. Antes, juntar um contato bloqueado a
    uma duplicata livre fazia o bloqueio sumir.

- **O botão "Anonimizar" da ficha passa a apagar tudo o que o pedido formal de LGPD apaga** Existem dois jeitos de anonimizar um paciente: pelo pedido formal (tela de pedidos de LGPD) e
  pelo botão "Anonimizar contato" na ficha. O botão apagava menos coisa. Depois de clicar, ainda
  ficavam guardados:

  - as etiquetas, os consentimentos e os "dados de origem" do contato — onde ficam o @ do
    Instagram, o telefone anotado como "em conflito" e o identificador do WhatsApp da pessoa;
  - a foto de perfil;
  - o @, o nome e a foto do perfil do Instagram ligado ao contato;
  - a descrição, os campos e as etiquetas do negócio, além das primeiras letras do título;
  - o telefone nas chamadas de voz e os dados pessoais dentro de pedidos de loja.

  Agora o botão usa a mesma rotina do pedido formal, e os dois apagam a mesma coisa. Essa rotina
  também passou a apagar, nos dois caminhos:

  - o identificador do Instagram da pessoa (o número interno que a Meta usa para ela). Antes ele
    ficava guardado mesmo depois de anonimizar. Com isso, se a pessoa voltar a escrever pelo
    Instagram, ela entra como um contato novo — como já acontece no WhatsApp;
  - os comentários que ela fez em posts da clínica: o texto, o @ e a sugestão de resposta somem; fica
    só o registro de que houve um comentário naquele post;
  - os cadastros antigos da mesma pessoa que tinham sido juntados ao dela (pela tela "Juntar
    duplicados" ou pela junção automática do Instagram). Ao juntar, o cadastro antigo ficava
    guardado por trás, com nome, e-mail, telefone e foto; agora ele é anonimizado junto.

  Quem já tinha sido anonimizado antes desta atualização é corrigido sozinho na hora de atualizar,
  sem precisar clicar de novo. Isso inclui um caso raro: se a pessoa, depois de anonimizada pelo
  botão antigo, voltou a escrever pelo WhatsApp, o telefone dela tinha voltado para o cadastro
  anonimizado e as mensagens novas continuavam caindo ali. A correção tira esse telefone, e a
  próxima mensagem dela abre um contato novo.

  O nome que aparece no lugar passa a ser "Cliente Anonimizado #…" nos dois caminhos (o botão
  gravava "Contato Anonimizado #…").

- **Casos da IA — só o sistema escreve, e cada atendente vê só os casos das conversas que pode ver** Quando a IA pede ajuda da equipe, ela abre um Caso com um resumo do atendimento.
  Dois problemas foram fechados:

  - Um usuário com algum conhecimento técnico conseguia, falando direto com o
    banco, reescrever o que a IA anotou num caso, incluir um registro falso na
    linha do tempo e até fazer o histórico dizer que alguém assumiu uma conversa
    que ninguém assumiu. Agora só o próprio sistema grava essas informações.
    Responder a um caso pela tela continua igual.
  - Na tela IA › Casos, o atendente via título, resumo, nome e telefone de casos
    de conversas que ele não pode abrir. Agora a lista, o detalhe e a resposta ao
    caso seguem a mesma regra das conversas, escolhida em Configurações ›
    Atendimento: quem não vê a conversa não vê nem responde o caso dela. Gestor e
    administrador continuam vendo todos.

  O que cada atendente passa a ver em IA › Casos depende dessa escolha:

  - "Todos veem tudo": nada muda.
  - "Os seus, mais os que ainda não têm dono" (o padrão): ele vê os casos das
    conversas dele e das que estão sem dono, como as que a IA atende sozinha.
    Deixa de ver os casos de conversas que já são de um colega.
  - "Só os seus": ele vê apenas os casos das conversas dele. Os casos das
    conversas que a IA atende sozinha aparecem só para gestor e administrador.

  Junto com isso:

  - Assumir, transferir ou soltar uma conversa só é aceito de quem enxerga essa
    conversa. Antes, por fora das telas, um atendente conseguia assumir a conversa
    de um colega e, com isso, passar a ler o caso e as notas dela.
  - O aviso "um atendimento espera decisão", que aparece na Central para toda a
    equipe, deixa de trazer o título do caso. Quem pode abrir o caso lê o título
    nele; quem não pode vê só o aviso.
  - A aba Concluídos de IA › Casos abre com os 200 casos mais recentes e tem o
    botão "Carregar mais" para ver os anteriores. Assim ela abre rápido mesmo em
    clínicas com muito histórico, e nenhum caso antigo fica de fora.

  Portado do projeto original (DeskcommCRM).

- **Nota interna só pode ser editada ou apagada por quem escreveu ou por um gestor** A tela já escondia o botão de apagar a nota de um colega, mas a regra só valia
  na tela. Um atendente com algum conhecimento técnico conseguia, falando direto
  com o banco, alterar ou apagar a nota interna que outra pessoa escreveu numa
  conversa, e até criar uma nota em nome de um colega.

  Agora o próprio banco recusa. Cada atendente cria as suas notas e só mexe nas
  suas; gestor e administrador continuam podendo editar e apagar qualquer nota das
  conversas que enxergam. O arquivo anexado a uma nota segue a mesma regra: não dá
  para trocar o anexo da nota de outra pessoa.

  O nome que aparece assinando a nota e a data dela também passam a ser gravados
  pelo próprio sistema, a partir do cadastro de quem escreveu. Antes dava para, por
  fora das telas, assinar uma nota com o nome de outra pessoa ou com uma data
  antiga, e um gestor conseguia passar a nota de um atendente para o nome de outro.

  O anexo de uma nota passa a ser sempre um arquivo da própria conversa. Antes,
  por fora das telas, dava para apontar uma nota para o arquivo que um colega
  anexou na conversa de outro paciente; quando o paciente da primeira nota pedia
  a remoção dos dados, o arquivo do colega era apagado junto.

  Apagar uma conversa inteira por fora das telas (o que levava junto as notas dos
  colegas) agora só é aceito de gestor ou administrador, a mesma regra de apagar um
  contato.

  Nada muda no uso do dia a dia e nenhuma ação é necessária.

  Portado do projeto original (DeskcommCRM, de webtecnica e melgarafael).

- **O relatório de dados do paciente passa a trazer o endereço, os campos personalizados e o que a IA sugeriu para o cadastro** Quando um paciente pede "quais dados vocês têm de mim", a clínica gera um relatório (um PDF, com
  um arquivo de dados guardado junto). Esse relatório deixava de fora duas coisas que o sistema
  guarda:

  - o endereço e os campos personalizados da ficha (convênio, como conheceu a clínica e o que mais
    a clínica tiver criado). O sistema lia esses campos e não colocava no relatório;
  - as sugestões de cadastro feitas pela IA: quando ela percebe na conversa um nome, e-mail ou
    telefone diferente do cadastrado, ela propõe a troca e guarda o trecho da conversa.

  Agora os dois aparecem no PDF e no arquivo de dados. Também passam a aparecer a descrição e os
  campos de cada negócio do paciente, o texto das atividades (só no arquivo de dados) e os
  cadastros antigos dele que foram juntados ao atual. Os campos saem com o nome que a clínica deu a
  eles (por exemplo "Convênio: Unimed"), e não com o código interno.

  Um cuidado com o CPF: se alguém digitou o CPF do paciente num campo personalizado ou numa
  observação, o número **não** sai no relatório. A linha do CPF só diz "Informado em campo
  personalizado (valor não exibido)", uma vez, do mesmo jeito que o CPF do cadastro já aparecia só
  como "Armazenado (criptografado)". Isso vale para o PDF e para o arquivo de dados, e também para
  os outros textos do relatório: o formulário de captação, o caso que a IA abriu, os pedidos, os
  avisos e os comentários do Instagram. O CPF é reconhecido com ou sem pontos, espaços e hífens.

## [3.6.0] — 2026-10-06

### Corrigido

- **Prestador de serviço aparece em Equipe › Atendimento para publicar a jornada da agenda** Quem tem o papel "Prestador de serviço" (fisioterapeuta, nutricionista, massoterapeuta) não aparecia na lista de Equipe › Atendimento, a única tela onde se publica a jornada semanal que a Agenda usa para oferecer horários. Agora ele aparece marcado como "Só agenda": o gerente edita os horários e as unidades dele normalmente, e ele continua fora da distribuição de conversas — a chave de plantão não se aplica e a API recusa ligá-la.

## [3.5.0] — 2026-10-06

### Adicionado

- **Importar clínicas de uma planilha, por comando** `pnpm tsx scripts/importar-clinicas.ts planilha.xlsx --destino <host>` lê uma
  planilha com as abas Clínicas, Perguntas frequentes e Atendentes e mostra o que
  faria. Com `--aplicar --ator <e-mail>`, cria ou atualiza cada clínica: empresa,
  funil de clínica, perguntas frequentes (a função continua desligada), agente
  "Recepção" em rascunho, regras da casa na memória e acesso dos atendentes, sem
  enviar e-mail. `--convidar` envia o convite aos atendentes novos. Rodar a mesma
  planilha de novo não duplica nada, e o comando recusa empresa que não criou.
  `--gerar-modelo modelo.xlsx` gera a planilha em branco com uma linha de exemplo.

## [3.4.0] — 2026-10-05

### Adicionado

- **Botão Desbloquear na ficha do contato que pediu para parar** Quem respondia PARAR, ou era bloqueado por engano, ficava bloqueado para
  sempre: não recebia lembrete, follow-up nem resposta, e não havia como desfazer
  pela tela. Agora a ficha do contato bloqueado mostra o botão Desbloquear.

  Só administrador vê o botão. Antes de desbloquear, o sistema pede confirmação e
  explica o que volta a acontecer. Quem usa a verificação em duas etapas precisa
  ter entrado com o código nesta sessão. O desbloqueio fica registrado na
  auditoria, com o nome de quem fez.

  Desbloquear não reabre o negócio que foi fechado como perdido quando o contato
  pediu para parar: se for o caso, reabra à mão.

  Portado do projeto original (DeskcommCRM, de @Opp4System e @melgarafael).

### Alterado

- **Sai a rota de Produtos para o financeiro** A rota `GET /api/v1/integrations/financeiro/products`, que entrou na 3.1.0, foi
  removida. Desde 04/10/2026 o financeiro recebe os serviços só do PrecificaEva e
  deixou de chamá-la; o caminho também saiu da lista dos que dispensam sessão de
  navegador. A exportação de contato para o financeiro e os totais para o painel
  de marketing seguem como estavam.

### Corrigido

- **A tela Execuções deixa de poder mostrar a chave do provedor de IA numa mensagem de erro** Quando um provedor de IA recusava uma chamada e repetia a chave de acesso no texto do
  erro, a tela IA › Execuções podia mostrar essa chave inteira. O filtro que deveria
  trocá-la por `[CHAVE]` existia, mas nunca funcionou: um caractere invisível no lugar
  errado fazia ele não reconhecer chave nenhuma (Anthropic, OpenAI, Google, OpenRouter,
  nem o cabeçalho de autorização).

  Agora a chave aparece como `[CHAVE]` nas falhas novas. As mensagens que já estavam
  gravadas não são reescritas; se você suspeita que alguma chave apareceu ali, gere uma
  nova no painel do provedor e troque em IA › Credenciais.

- **CPF e telefone somem das mensagens de erro em mais jeitos de escrever** As mensagens de erro que o sistema guarda (inclusive o erro da IA que aparece em IA › Execuções)
  passam por um filtro que troca CPF e telefone por `[CPF]` e `[PHONE]`. Esse filtro deixava
  passar inteiro:

  - telefone sem DDD (`98765-4321`), agrupado de três em três (`27 999 991 234`) ou de fora do
    Brasil com o `+` na frente (`+351 912 345 678`);
  - CPF com espaços, só com pontos, com barra ou com vírgula (`123 456 789 09`, `123.456.789.09`,
    `123.456.789/09`);
  - CPF ou telefone grudado numa palavra (`cpf12345678909`, `zap11987654321`);
  - o final de um e-mail que começa por número.

  Agora todos esses saem apagados. O que serve para investigar um erro continua aparecendo
  inteiro: identificadores e códigos longos, endereço de servidor (IP) e números soltos como um
  limite de uso. As mensagens que já
  estavam gravadas não são reescritas.

- **A faxina diária do sistema volta a rodar inteira** Toda madrugada o sistema faz uma faxina: apaga registros antigos, termina
  anonimizações de pacientes que ficaram pela metade e confere se o histórico de
  auditoria não foi adulterado. Um dos passos dessa faxina falhava todas as
  noites por um erro de nome entre o programa e o banco de dados.

  Agora esse passo funciona. E, se algum dia um passo voltar a falhar, os outros
  rodam mesmo assim, e a falha fica registrada na auditoria em vez de passar em
  silêncio. Na primeira noite depois da atualização a faxina limpa o que ficou
  acumulado. Você não precisa fazer nada.

  Baseado em correção do projeto original (DeskcommCRM, commit aec9edae0).

- **A IA não grava mais o texto do paciente em arquivos no servidor** Para ajudar a revisar a qualidade do atendimento, a IA anotava em arquivos no
  servidor alguns casos em que ela poderia ter respondido melhor. Junto da
  anotação ia a mensagem que o paciente escreveu. Esses arquivos ficavam fora do
  banco de dados, sem prazo para sair, e a anonimização de um paciente não os
  alcançava.

  Agora a anotação guarda só o tipo do caso e a referência da conversa. O texto
  do paciente não vai mais para arquivo nenhum; quem for revisar abre a conversa
  pela ficha, onde a anonimização funciona. Você não precisa fazer nada.

  Os arquivos gravados antes desta atualização continuam no servidor: a
  atualização não apaga nada sozinha. A remoção deles é um passo à parte.

  Baseado em correções do projeto original (DeskcommCRM PR 1708, de
  @hiro-nikaitou, e PR 1720, de @webtecnica).

- **A limpeza dos registros antigos de webhooks e de formulários passa a apagar de verdade** O sistema guarda por um tempo o registro técnico do que chega por webhook e o
  histórico dos formulários de captação (nome, telefone e mensagem de quem
  preencheu). Passado o prazo, uma limpeza automática deveria apagar esses
  registros. Dependendo da versão do banco de dados, o banco recusava o pedido de
  apagar e o erro não aparecia em lugar nenhum: os dados ficavam guardados além
  do prazo e o banco só crescia.

  Agora a limpeza apaga em lotes pequenos, em qualquer versão do banco de dados,
  para nunca travar a chegada de mensagens. Se um dia ela falhar, a falha fica
  registrada no log a cada tentativa e na auditoria uma vez por dia, em vez de
  passar em silêncio. A primeira limpeza depois da atualização
  pode ter bastante coisa acumulada e vai apagando aos poucos. Você não precisa
  fazer nada.

  Portado do projeto original (DeskcommCRM PRs 1721 e 1769, de @webtecnica).

- **A verificação em duas etapas não é dispensada quando a leitura dos fatores falha** Quando o serviço de login não responde no momento de conferir se a conta tem a verificação em duas etapas, a ação agora é recusada em vez de seguir como se a conta não tivesse o fator. Basta tentar de novo quando o serviço voltar.

- **O pedido de parar passa a entender "não me contate mais", e "sair da lista de espera" deixa de bloquear o paciente** Três jeitos comuns de pedir para não receber mais mensagens passavam batido, e
  a pessoa continuava recebendo: "não me contate mais", "não entrem mais em
  contato" e "pode me remover da lista". Agora eles bloqueiam o contato na hora,
  como o PARAR já fazia, e o negócio aberto dele é fechado como perdido do mesmo
  jeito.

  No sentido contrário, frases de rotina da clínica bloqueavam o paciente por
  engano, e ele deixava de receber lembrete sem ninguém perceber: "quero sair da
  lista de espera" e "meu filho não me liga mais". Elas deixam de bloquear.
  Perguntas como "parar de tomar o remédio faz mal?" continuam sem bloquear.

  Pedir para mudar o horário, o número ou o canal não é pedir para parar. Frases
  como "não me liguem mais de manhã, só à tarde", "não entre em contato antes das
  9h" e "não me contate mais por telefone, só whatsapp" não bloqueiam: o
  atendimento segue normalmente. "Não deixe de entrar em contato" também não.

  Quando a frase deixa dúvida (por exemplo "se eu não confirmar, não entre em
  contato", ou "me tira da lista" de uma lista que o sistema não conhece), o
  contato não é bloqueado sozinho: o robô para de responder e a conversa vai para
  uma pessoa da equipe decidir.

  Quem já foi bloqueado por engano antes desta versão não é desbloqueado sozinho.

  Portado do projeto original (DeskcommCRM, issues 1607 e 1825, de
  @deskcommopp4s-cmd, @webtecnica e @melgarafael).

- **Acesso de suporte "somente leitura" ao painel do dono deixa de conseguir alterar o sistema** O painel do dono tem dois níveis de acesso: o completo e o de suporte "somente leitura", que
  serve para alguém olhar sem poder mexer. Esse segundo nível ainda conseguia alterar várias
  coisas: trocar a marca, o logo e o ícone do sistema, mudar quem pode criar conta, trocar as
  chaves do Google e da Meta, disparar a atualização do servidor e, nas empresas em que a pessoa
  também era membro, mexer em configurações como se fosse administradora — inclusive apagar os
  dados da empresa.

  Agora toda alteração feita pelo painel do dono exige o acesso completo e a verificação em duas
  etapas confirmada na sessão. Quem tem o acesso "somente leitura" continua vendo as telas, e ao
  tentar salvar lê o motivo ("Seu acesso à administração da plataforma é somente leitura.") em vez
  de uma tela de erro.

  Para quem é o dono da instalação, com acesso completo, nada muda.

## [3.3.0] — 2026-10-04

### Adicionado

- **Busca dentro da conversa, nas mensagens já carregadas** Na Inbox, o botão de lupa no cabeçalho da conversa abre um campo que procura um
  termo nas mensagens que já estão na tela, sem diferenciar maiúsculas. As bolhas
  que batem ganham um contorno, a primeira vai para o campo de visão e um contador
  diz quantas foram achadas. A busca não consulta o servidor: mensagens mais
  antigas só entram depois de "Carregar mais antigas", e o rótulo diz isso para
  que "0" não seja lido como "não existe na conversa". Mensagens apagadas ou
  ocultas ficam de fora. Esc ou o botão de fechar encerram a busca, e trocar de
  conversa também.
  Contribuição de @gustavorodcruz96 (extraída do #1793).

- **Campanhas — falar com uma lista de contatos, no ritmo do número** O CRM passa a ter **Campanhas**: você escolhe um recorte dos contatos que já tem, escreve uma mensagem, confere quantas pessoas aquilo pega — e só então dispara. A tela fica em CRM › Ver tudo em CRM › Campanhas.

  O ritmo é o ponto. Uma campanha manda **uma mensagem por vez, pelo número escolhido**, respeitando o intervalo, a janela de horário e o teto diário que aquele número já tem configurado em Conexões › Proteção de envio. Se quiser ir ainda mais devagar nesta campanha específica, dá para apertar o intervalo, a janela e o teto — mas só para menos: campanha nenhuma consegue furar o limite do número. Quem dispara em rajada queima o número, e número queimado não volta em dias, volta em semanas.

  Antes de gravar a lista, a prévia mostra **quantos entram e quantos ficam de fora, com o motivo de cada um**: quem pediu para não receber, quem não tem telefone, quem tem o mesmo telefone de outro cadastro, quem já está em outra campanha ainda não concluída. Depois de preparada, a lista é congelada — mexer numa etiqueta não muda mais quem vai receber aquele envio, e o número que você conferiu é o número que sai.

  Quem pediu para parar não recebe, e isso é conferido **duas vezes**: quando a lista é montada e de novo no instante de cada envio. Entre uma coisa e outra podem passar horas, e honrar o pedido com um dia de atraso é o mesmo que não honrar.

  A campanha também exige que você declare **com base em quê** está falando com aquelas pessoas — consentimento ou interesse legítimo. No segundo caso, a referência da avaliação (LIA) é obrigatória: é ela que permite responder a quem perguntar por que recebeu a mensagem.

  Você acompanha pela tela: quantas saíram, chegaram, foram lidas e **responderam**, mais quem ficou de fora e por quê. Pode pausar e retomar a qualquer momento; cancelar é definitivo, e quem ainda não recebeu não recebe mais. Antes de iniciar, dá para mandar um **teste** para um contato à sua escolha, pelo mesmo número e com o mesmo texto do envio real.

  Entre duas mensagens do mesmo número passam **no mínimo 5 segundos**, com uma variação aleatória por cima — e na prática bem mais: a rodada roda uma vez por minuto e manda no máximo uma mensagem por número. Campanha e atendente automático disputam a mesma vez do número, então um não fura o ritmo do outro. Grupos nunca recebem campanha.

  Nada muda para quem não usar: nenhuma campanha existe até alguém criar a primeira, e nenhum arquivo de configuração precisa ser editado. Organização suspensa ou parada não dispara campanha.

  Crédito: porte do DeskcommCRM original — @lussandro (módulo), @melgarafael (organização parada, teto no fuso do cliente) e @JowaniOrantes (traduções).

- **As etiquetas ganham cor — e o filtro passa a mostrar a mesma cor que a lista** A tela Configurações › Tags passa a deixar você escolher a COR de cada etiqueta, numa paleta de oito tons. A paleta não foi escolhida a olho: cada tom foi medido contra os outros, inclusive para quem tem daltonismo, e o texto de dentro do marcador é escolhido pelo contraste — cor não deixa etiqueta ilegível.

  A cor aparece onde a etiqueta aparece: na lista de conversas, no painel lateral do atendimento, na lista e na ficha do contato, no funil e no filtro de etiqueta das três telas, que agora mostra um ponto da mesma cor antes do nome. Numa fila de duzentas conversas é a cor que faz achar "reclamação" antes de ler o texto — e é ela que denuncia a duplicata de vocabulário ("orçamento" e "orçamento novo" em dois tons do mesmo verde) que o número de uso sozinho não mostra.

  Nada muda para as etiquetas que você não pintar: elas continuam exatamente como estavam. E escolher cor para uma etiqueta que ainda não estava no vocabulário (uma que existe só porque alguém escreveu no contato, por exemplo) passa a trazê-la para o vocabulário curado — é o efeito de decidir como ela deve aparecer.

  Crédito: @webtecnica.

- **Mudar a etapa do negócio pela conversa, sem abrir o quadro do funil** O painel da conversa ganhou o seletor "Etapa do funil" no bloco "Leads
  recentes": quando o cliente confirma pelo WhatsApp, quem atende passa o negócio
  para a etapa seguinte (por exemplo, "Pedido confirmado") sem sair da conversa.
  É o mesmo caminho do "Mover para…" do quadro, então a atividade, a auditoria e
  o aviso da etapa na Central saem iguais. Etapa de perda continua pelo quadro,
  onde se informa o motivo.

- **Os avisos que pedem gente chegam ao celular** Com o push ligado no aparelho (Configurações › Notificações), o aviso de que a
  IA passou uma conversa para a equipe passa a chegar como notificação no
  celular, mesmo com o CRM fechado. É o mesmo aviso que toca som com o site
  aberto; o resto da Central continua só na tela. O texto sai no idioma da
  organização, sem o nome nem o telefone do cliente, e o toque abre a conversa.
  Precisa do par VAPID no `.env` (`VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`), como
  o push de mensagem nova; sem ele, nada muda. Porte do DeskcommCRM original;
  contribuição de @jmpo.

- **Os avisos que pedem gente tocam o som que a organização escolher** Em Configurações › Notificações, a seção «Sons dos avisos» deixa trocar o som
  do pedido de pessoa na Central (o assistente passou a conversa para alguém da
  equipe). MP3, OGG ou WAV de até 1 MB; sem arquivo, toca o som do sistema.
  Todo mundo ouve; trocar é de gestor para cima.

  O som toca com o site aberto, quando o aviso chega na Central — que passa a ser
  relida a cada 30 segundos, em vez de a cada minuto. Porte do DeskcommCRM
  original; contribuição de @jmpo.

- **Relatório por etiqueta ganha tela em Análise** Em Análise › Por etiqueta, cada etiqueta usada nas conversas aparece com as
  conversas iniciadas, abertas e encerradas no período, a espera média e a fatia
  de cada assunto, ordenadas por volume. O período vai de 7 a 90 dias.

## [3.2.0] — 2026-10-04

### Adicionado

- **A fila de comentários mostra o vídeo, não o número dele** Em Inbox › Comentários, cada comentário mostra a capa e o começo da legenda do vídeo onde foi feito, com link para abrir no Instagram. Vídeos mais antigos, fora das publicações recentes do perfil, continuam aparecendo pelo número.

- **Quem responde PARAR tem o negócio aberto fechado como perdido, com o motivo "Pediu para não receber mensagens"** Quando um contato respondia PARAR, o sistema já o bloqueava na hora, mas o
  negócio dele ficava aberto até alguém arrastá-lo à mão para Perdido. Agora,
  junto com o bloqueio, cada negócio aberto do contato é encerrado como perdido
  com um motivo próprio, que também aparece na janela de perder. Reabrir continua
  manual. Se o funil não tiver etapa de perdido, o negócio fica como estava e o
  motivo vai para o log. A atualização aplica a mudança no banco sozinha.

  Portado do projeto original (DeskcommCRM PR 2049, de @paulolimajr77).

### Corrigido

- **A anotação interna do compromisso aparece no painel de detalhe da Agenda** O assistente marcava a reunião e gravava o resumo do lead na anotação interna
  do compromisso, mas ela não aparecia em tela nenhuma. Agora o painel de detalhe
  mostra a anotação, com o rótulo "Anotação". Ela segue interna ao CRM.

- **Anonimizar pela ficha do contato apaga também as notas internas da conversa** Pelo botão Anonimizar, o texto das notas internas e o anexo delas continuavam
  guardados; só o pedido formal de LGPD os alcançava. Agora os dois caminhos
  redigem a nota e enviam o anexo para remoção. Na atualização, contatos já
  anonimizados recebem a mesma limpeza nas notas anteriores à anonimização.

- **Campos diferentes gravados ao mesmo tempo no mesmo negócio não se apagam mais** Quando duas gravações dos campos personalizados de um mesmo negócio chegavam
  juntas (quem atende salvando a ficha enquanto o assistente anotava outro campo
  pelo MCP), a segunda gravava por cima da primeira e um dos campos sumia, sem
  erro. Agora a soma dos campos acontece dentro do banco, numa única gravação, e
  os campos de cada uma ficam. A ficha do dossiê ainda reenvia os campos que
  mostrava ao abrir; esse ajuste do formulário segue à parte. Nada a configurar.

  Portado do projeto original (DeskcommCRM PR 2009, de @paulolimajr77).

- **Janelas com conteúdo alto rolam por dentro, e os botões ficam alcançáveis** A janela base ganhou teto de altura (a altura da tela menos uma margem) e rola por
  dentro quando o conteúdo passa disso. Antes, numa tela baixa, os botões Salvar e
  Cancelar podiam ficar abaixo da borda. Janelas que já tinham altura própria
  continuam com a delas.

- **Três auxiliares do agente leem o JSON do modelo mesmo com cerca de código, prosa ou repetição** Os auxiliares do agente pedem JSON no prompt e leem o texto de volta. A leitura
  antiga recortava do primeiro `{` ao último `}`, e quando o modelo repetia o
  objeto (comum via OpenRouter) o recorte pegava as duas cópias e o parse falhava.
  O novo `extrairJsonDoTexto` tenta o texto inteiro e, se não der, devolve o
  primeiro objeto que parsear, respeitando strings. Passam a usá-lo o roteador de
  intenções, a compactação e o flywheel de propostas.

  Portado do projeto original (DeskcommCRM PR 2096 de @webtecnica).

- **O roteador de intenções passa a classificar a transcrição do áudio** Num roteador com `sticky` ligado, um áudio do cliente nunca chegava ao
  classificador: o texto do turno vinha só da coluna `body`, que é vazia para
  áudio, e a conversa ficava presa no agente anterior. Agora o áudio já
  transcrito é classificado como qualquer texto; o áudio ainda sem transcrição
  segue como antes e mantém o agente atual. Não é preciso fazer nada na instalação.

  Portado do projeto original (DeskcommCRM PR 2082 de @webtecnica).

## [3.1.1] — 2026-10-04

### Corrigido

- **A rota de Produtos para o financeiro passa a responder ao token** A rota `GET /api/v1/integrations/financeiro/products`, que saiu na 3.1.0, era
  barrada com 401 antes de ler o token, porque faltava na lista de caminhos que
  dispensam sessão de navegador. O financeiro nunca chegava a receber a lista.

## [3.1.0] — 2026-10-03

### Adicionado

- **O financeiro passa a ler a tabela de Produtos** Nova rota só de leitura, `GET /api/v1/integrations/financeiro/products`, para o
  Catálogo do financeiro receber nome, categoria e preço dos serviços cadastrados
  em Produtos. Usa o mesmo token e a mesma organização da integração que já
  existe; quem não usa o financeiro não percebe diferença.

- **Regra de comentário escolhe o vídeo na lista, sem colar o id do post** Em Inbox › Comentários › Nova regra, o formulário mostra os vídeos e publicações mais recentes do perfil conectado. Basta clicar no vídeo, mesmo que ele ainda não tenha nenhum comentário. Colar o id do post continua possível, para publicações mais antigas que não aparecem na lista.

- **Perguntas frequentes respondidas sem gastar IA** Em Agente de IA › Perguntas frequentes, quem gerencia cadastra a resposta e as
  formas de perguntar de cada dúvida comum (preço, horário, endereço, convênio).
  Com a função ligada, a mensagem curta e de um assunto só que for claramente uma
  dessas perguntas recebe a resposta cadastrada sem chamar o modelo, marcada
  "Resposta pronta" na conversa. Na dúvida, a IA responde como antes. Começa
  desligada e usa a mesma chave da OpenAI da base de conhecimento.

### Corrigido

- **A anonimização de um contato não é mais desfeita por um worker de mídia ou de clima que estava no meio do trabalho** O worker que guarda a mídia recebida e o que mede o clima da conversa passam a
  aplicar, na própria gravação, a mesma guarda do worker de transcrição: mensagem
  já anonimizada não recebe dado de volta. Se a mídia terminar de subir depois da
  anonimização, o arquivo é removido do armazenamento e a transcrição não é pedida.
  Portado do DeskcommCRM PR 2191 (@melgarafael).

- **Anonimizar um contato passa a apagar também a memória da IA, o registro das ferramentas e a próxima ação da lead** A anonimização deixava intactas as anotações que a IA guarda sobre o contato, o
  texto e os argumentos das ferramentas que ela usou no atendimento e a próxima ação
  e a qualificação da lead. Agora tudo isso é apagado junto (fica só o nome de cada
  ferramenta usada), e a atualização corrige os contatos já anonimizados antes.
  Portado do DeskcommCRM PR 1973 (@webtecnica).

- **Anonimizar um contato pela ficha passa a apagar também o que ele escreveu nas conversas** O botão Anonimizar da ficha trocava o nome e os dados do contato, mas o texto das
  mensagens, a transcrição dos áudios, a prévia da última mensagem, o resumo que a IA
  guarda do atendimento e os arquivos enviados continuavam guardados. Agora a
  anonimização, por qualquer caminho, apaga tudo isso, e a atualização corrige os
  contatos já anonimizados antes. Portado do DeskcommCRM PR 1501 (@melgarafael).

- **Anonimizar um contato passa a apagar também a transcrição dos áudios e o texto lido das imagens dele** Pelo pedido formal de LGPD, o texto das mensagens virava "[mensagem anonimizada]",
  mas a transcrição automática dos áudios e o texto lido das imagens continuavam
  guardados e legíveis, inclusive para o agente de IA. Agora a anonimização apaga
  esse texto junto, e a atualização limpa também os contatos já anonimizados.
  Portado do DeskcommCRM PR 1989 (@melgarafael).

- **A exportação de dados do titular inclui a memória e os registros da IA sobre ele** O arquivo do direito de acesso (`data.json`) passa a trazer as notas de memória da IA
  (`lead_notes`), o nome e os argumentos das ferramentas que a IA chamou
  (`ai_agent_runs.tool_calls`) e a próxima ação e a qualificação do funil (`lead_state`).
  O resultado das ferramentas e o texto intermediário do modelo ficam de fora, porque podem
  trazer dado de outros contatos. Portado do DeskcommCRM PR 1969 de @webtecnica.

- **A exportação de dados do titular inclui a transcrição e o texto extraído da mídia** O arquivo do direito de acesso (`data.json` e `report.pdf`) dizia que a mensagem tinha
  mídia, mas não trazia a transcrição do áudio nem o texto extraído da imagem, que é o que
  a IA leu. Agora traz `media_derived_text` de cada mensagem do titular; o binário continua
  fora. Na prévia da solicitação a transcrição aparece mascarada, como o corpo da mensagem.
  Portado do DeskcommCRM PR 2020 de @webtecnica.

- **O MCP passa a ter teto de chamadas por token, por organização e para escrita** O endereço que as ferramentas de IA externas usam (`/api/mcp`) não limitava quantas vezes um token válido chamava as ferramentas; um agente em laço podia disparar mensagens de WhatsApp sem parar.

  Agora cada token faz até 60 chamadas por minuto, a organização até 600 e cada token até 30 nas ferramentas que alteram dados. Passando do teto, a chamada é recusada antes de a ferramenta rodar, a resposta diz quando tentar de novo e a recusa fica no log de auditoria. A IA do próprio sistema não passa por esse teto. Sem Redis, a contagem é feita na memória de cada processo.

  Portado do projeto original (DeskcommCRM PR 1446 de @Alencaf).

- **A transcrição de um áudio não volta para uma mensagem anonimizada enquanto ela era lida** Se o contato fosse anonimizado enquanto o áudio ou a imagem dele estava sendo
  transcrito, o resultado era gravado mesmo assim na mensagem já anonimizada. Agora
  a gravação recusa mensagem anonimizada e o trabalho termina como pulado.
  Portado do DeskcommCRM PR 2030 (@webtecnica).

- **O prazo de uma solicitação LGPD sai no dia certo no e-mail ao DPO, e a lista não marca "Vencido" na véspera** O prazo é gravado como a meia-noite UTC do dia útil contado, e quem lia esse valor
  redesenhava o instante no fuso de São Paulo, o que jogava o prazo um dia para trás. O
  e-mail de alerta ao DPO mostrava a data do dia anterior e dizia "1 dia(s) em atraso" no
  próprio dia do prazo; a lista de solicitações marcava "Vencido" a partir das 21h da
  véspera. Agora o e-mail traz o dia contado e o selo da lista lê o dia, não o instante.
  Nenhuma solicitação muda de prazo. As telas de detalhe, o painel da instalação e a lista
  da administração da plataforma ainda seguem a régua antiga e ficam para um próximo
  conserto. Portado do DeskcommCRM PR 2101 de @Tong-bit-art.

- **A gravação de sessão do diagnóstico de erros passa pelo mesmo filtro de URL do resto da telemetria** Para quem ligou o Sentry com o próprio DSN: a gravação de sessão (Replay) que acompanha os relatórios de erro passa a aplicar às URLs o mesmo filtro que o resto da telemetria já aplicava. Valores de parâmetro e segmentos de credencial no caminho saem redigidos, e o cabeçalho `Referer` e a origem e o destino das trocas de página também. Nas páginas que trazem credencial na própria URL, como o link de convite, a gravação de sessão não acontece. O relatório de erro dessas páginas continua sendo enviado. Com a telemetria desligada, que é o padrão, nada muda. Não é preciso fazer nada na instalação.

  Portado do projeto original (DeskcommCRM PR 2186 de @melgarafael).

- **Teto de escrita por token nas rotas que aceitam token de servidor** As rotas que aceitam token de servidor (Bearer `dsk_`) não tinham teto nenhum: envio de mensagem (`messages`), upload de mídia da conversa e abertura de conversa pelo contato compartilhado. Uma integração em laço podia mandar mensagens sem limite pelo número da operação. Agora cada uma dessas rotas aceita até 30 chamadas por minuto por token e 600 por minuto por organização, e responde 429 com `Retry-After` quando passa disso. O anexo de nota interna recebe o mesmo teto como defesa em profundidade. Quem usa pela tela do navegador não tem teto e não percebe diferença. Não é preciso fazer nada na instalação.

  Portado do projeto original (DeskcommCRM PR 2012 de @webtecnica).

## [3.0.0] — 2026-10-03

### ⚠️ Requer atenção

- **Destinos de IA, webhooks e recursos de processamento protegidos** Antes de publicar, confira o WAHA externo: a rota global exige HMAC válido ou `Authorization: Bearer <WAHA_HMAC_SECRET>`. O Compose deste pacote envia o header automaticamente ao recriar o WAHA; instalações externas precisam configurar o header no emissor. A exigência explícita de assinatura permanece válida. A rota por token mantém seu contrato.

  Gateways próprios de IA precisam corresponder ao `OPENROUTER_BASE_URL` ou `AI_GATEWAY_BASE_URL` autorizado pelo operador. Sem essa autorização, a chamada é recusada. Não alteramos essas variáveis em nenhuma instalação.

  Aplique a migração 0300 antes do novo app. Mantenha o scheduler de `storage-redaction` ativo: uploads novos abandonados expiram em 24h e contam na cota até serem removidos. Arquivos anteriores à migração não são apagados automaticamente. PDFs acima de 200 páginas ou 1 milhão de caracteres devem ser divididos.

### Adicionado

- **Anexo de imagem, arquivo, áudio ou vídeo dentro da nota interna** A nota interna passa a aceitar anexo (até 50 MB). O arquivo fica num espaço
  próprio, separado da mídia do WhatsApp, nunca vai para o cliente e só abre para
  quem pode ver a conversa. No pedido de exclusão de dados (LGPD), o texto da nota
  é redigido e o anexo vai para a fila de remoção; a exportação do titular passa a
  listar as notas. Portado do projeto original (DeskcommCRM #1883, de @webtecnica).

- **Conectar o WhatsApp oficial pelo botão, mantendo o número no celular** Em Conexões › API Oficial aparece o botão Conectar WhatsApp quando quem administra
  a instalação cadastra o App ID e o Configuration ID em Admin › API Oficial (Meta).
  O fluxo da Meta conecta o número sem colar token; o número pode continuar no
  WhatsApp Business do celular (coexistência). Resposta dada pelo celular aparece
  como Celular e pausa a IA por 5 minutos; desconectar pelo celular abre aviso na
  Central. Sem os dois valores nada muda: o formulário manual continua.

  Correção que vem junto: quando a credencial gravada na sessão do canal oficial
  não decifra (chave mestra trocada, GUC ausente), a mensagem fica na fila em vez
  de sair pela conta do `.env` da instalação, e o problema aparece no aviso de
  saúde do canal.

- **O histórico do celular entra no CRM depois de conectar em coexistência** Até 180 dias de conversas do WhatsApp Business do celular aparecem no Inbox depois
  da conexão pelo botão, com barra de progresso na aba Conexões. Nada disso acorda a
  IA, cria lead, dispara automação ou abre janela de 24 horas. Mídia só dos últimos
  14 dias. Os nomes dos contatos do celular preenchem apenas quem ainda não tinha nome.

- **Filtre a lista por várias etiquetas de uma vez — todas (E) ou qualquer uma (OU)** O filtro de etiqueta passa a aceitar mais de uma escolha nas três listas: Inbox, Funil e Contatos. Você marca quantas quiser no menu (o menu não fecha mais a cada clique) e escolhe o sentido:

  - **Todas (E)** — a lista mostra só quem tem todas as etiquetas escolhidas, juntas na mesma caixa (na conversa ou no contato), que era o sentido de filtrar por duas e comparar na cabeça.
  - **Qualquer uma (OU)** — a lista mostra quem tem pelo menos uma delas, em qualquer caixa.

  O modo aparece no menu só quando há duas ou mais etiquetas, porque com uma ele não muda nada. O gatilho do filtro resume a escolha ("vip +1") e "Limpar filtros" continua limpando tudo. Os filtros continuam nos endereços: `?tag=vip&tag=orçamento` com `&modo=ou`, e qualquer link salvo ou chamada de API com uma etiqueta só segue funcionando igual, sem mudança.

  Uma combinação ainda não é possível: "vip na conversa **e** orçamento no contato", misturando as caixas. Ela fica registrada como decisão de produto pendente — as duas caixas de hoje não a expressam, e o filtro não finge que expressa.

  Portado do projeto original (DeskcommCRM PR 1886 de @webtecnica).

- **O funil arquivado tem caminho de volta** A tela de Funis ganha a gaveta "Funis arquivados": de lá o funil volta para a
  lista de trabalho ou é excluído de vez. Antes, arquivar era caminho sem volta.
  Portado do DeskcommCRM (issue 979, PR 1295).

- **O filtro por marcador do funil enxerga também as "Tags da conversa"** O filtro por marcador do quadro do funil já olhava o marcador do negócio e o da pessoa. Agora olha também as "Tags da conversa", a caixa do painel do Inbox onde a equipe e a IA marcam a conversa: o seletor oferece as três caixas juntas, sem repetir, e filtrar por um marcador de conversa acha o negócio daquele contato. Vale para qualquer conversa do contato, não só a mais recente. A marcação em lote continua gravando no negócio. Decisão do dono, 19/09. Você não precisa fazer nada.

- **O ícone da aba pode ser a sua imagem** Em Administração › Marca, quem administra a instalação envia um PNG quadrado e ele passa a aparecer na aba do navegador e nos favoritos. Sem imagem enviada, a aba segue com o ícone desenhado pelo sistema. A atualização cria a coluna sozinha.

- **Relatório por etiqueta — volume, espera e desfecho de cada assunto no período** Quem opera agora pode perguntar à API **qual assunto ocupou a operação em um período e quanto tempo o cliente esperou**. `GET /api/v1/reports/tags` devolve, para cada etiqueta em uso, quantos atendimentos começaram no período, quantos ainda estão abertos e quantos foram encerrados, a espera média pela nossa resposta e a fatia de cada etiqueta sobre o total. A lista de etiquetas vem das que existem de fato nas conversas: uma etiqueta sem atendimento no período aparece com zero em vez de sumir, e um período sem dado nenhum diz isso na resposta em vez de devolver uma tabela de zeros. O pedido aceita `de`, `ate` (datas válidas, até 90 dias) e `tz`, porque a janela é contada no fuso de quem lê. Quando a janela tem mais conversas do que a leitura alcança, a resposta avisa que está cortada. É só leitura, sem migration e ainda sem tela: a tela vem depois. Portado do projeto original (DeskcommCRM PR 1888 de @webtecnica).

- **A chave de IA pode ser editada no lugar, sem excluir e recriar** Em IA › Credenciais, "Editar credencial" troca a chave ou o nome mantendo os
  agentes ligados nela. O contador "Em uso por" passa a contar toda versão que
  usa a chave, como o banco faz. Portado do DeskcommCRM (PR #1112).

- **A IA aprende quais palavras pode usar, com o seu aval** Comentário com @marcação não vai mais direto para a fila: a IA julga o resto da frase. Em Inbox › Comentários › "Palavras da IA" você libera, uma a uma, palavras dos comentários que respondeu. Preço, saúde e agendamento nunca aparecem lá.

### Alterado

- **Telemetria desligada por padrão; auditoria registra leituras** Com `SENTRY_DSN` vazio a telemetria fica desligada. A auditoria registra quem abre fichas e conversas.

### Corrigido

- **A IA volta a remarcar para logo depois do próprio fim quando há intervalo** Com intervalo configurado, remarcar um atendimento para o horário logo após o
  fim dele mesmo voltava "horário não disponível": o próprio atendimento contava
  como ocupação do destino. Portado do DeskcommCRM #1084 (PR #1140).

- **A Agenda abre na semana certa, no fuso da empresa** Na noite de sábado a Agenda abria na semana seguinte e só se corrigia depois.
  Servidor, tela e o botão "Hoje" passam a usar o fuso de Configurações ›
  Empresa. Portado do projeto original (DeskcommCRM #1350).

- **Agenda Google avisa quando a autorização precisa ser renovada** Quando o Google revoga ou expira a chave de renovação da agenda, o CRM deixa de
  mostrar a conexão como saudável e indica que é preciso reconectá-la. O erro
  deixa de repetir silenciosamente enquanto horários ocupados ficam sem leitura.

- **A trilha de auditoria denuncia linha alterada ou apagada** Cada registro novo da auditoria guarda uma assinatura que depende do registro anterior. Todo dia o sistema refaz a conta e, se alguém tiver alterado, apagado ou intercalado um registro direto no banco, isso aparece no log e na própria auditoria. Registros antigos, de antes desta versão, ficam como estavam.

- **O aviso de evento morto não abre mais em dobro na Central** Dois processos podiam abrir o mesmo aviso ao mesmo tempo. Agora o banco
  recusa o segundo, e reabrir um aviso quando já há um igual aberto responde
  com clareza em vez de erro interno. Portado do DeskcommCRM (issue 880,
  PR 1928).

- **O backup volta a salvar as sessões do WhatsApp — e falha alto quando não consegue** O `backup.sh` montava um volume `waha-data` vazio no lugar do volume real das
  sessões (`<projeto>_waha-data`) e mesmo assim dizia "✓": os arquivos `waha-*.tgz`
  tinham poucos bytes e não restauravam nada. Agora o nome vem do contêiner do
  WAHA, e volume inexistente ou snapshot vazio viram erro em vermelho (saída 3:
  banco salvo, sessões não) — sem trocar backups bons por arquivos vazios na
  retenção. A atualização automática segue com aviso nesse caso, porque só mexe
  no banco. O script também aponta o volume solto `waha-data` que a versão
  antiga deixou, para você remover se estiver vazio.

- **A contagem das abas do Inbox volta a mostrar número com um marcador filtrado** O Inbox tem um filtro por marcador, e ele enxerga tanto o marcador do contato
  quanto o da conversa. Com um marcador filtrado, as abas de cima perdiam o
  número: "Todas", "Fechadas" e "Arquivadas" ficavam sem contagem nenhuma, e o
  atendente perdia a referência de quantas conversas havia em cada visão.

  A lista de conversas sempre soube procurar o marcador nas duas caixas onde se
  marca. A contagem das abas pedia outra coisa — igualdade numa coluna de marcador
  que só existe dentro da conversa —, e o banco recusava a consulta inteira. Não
  era um número errado: era nenhum número, em todas as abas, sempre que o filtro
  por marcador estava ligado.

  Agora a contagem pergunta do mesmo jeito que a lista: o marcador vale se estiver
  no contato ou na conversa, e as abas voltam a estampar a contagem certa sob
  qualquer marcador. Sem marcador filtrado, a contagem é a que já era.

  Nada muda para quem opera: nenhuma variável nova, nenhum passo na atualização.

- **A credencial usada por versão antiga explica por que não sai e qual é a saída** Excluir uma chave usada só por versões antigas de agente dava um beco:
  "aponte a versão para outra chave", o que versão publicada não aceita. A
  recusa agora diz onde está o uso e aponta "Editar credencial". Portado do
  DeskcommCRM (issue 1142, PR 1215).

- **Excluir contato com compromisso avisa o que barra e como resolver** No lugar de "registros vinculados", a tela diz quantos compromissos o contato
  tem na Agenda, o que fazer, e oferece abrir a Agenda. Portado do
  DeskcommCRM #1925 (PR #1949).

- **A Fila para de empurrar para o fim quem insiste** A posição na Fila era pela última mensagem do cliente: quem cobrava de novo
  reiniciava a própria espera e descia. Agora conta da primeira mensagem sem
  resposta, na lista, na pílula "Aguardando há…" e na posição dita pela IA. A
  atualização preenche a coluna nova sozinha. Portado do DeskcommCRM #990.

- **O filtro de etiqueta do Inbox para de fechar sozinho** O menu "Filtrar por tag" fechava sozinho enquanto a lista de etiquetas era
  relida em segundo plano. Portado do projeto original (DeskcommCRM #1336).

- **Só gerente ou administrador altera ou apaga follow-up pelo acesso direto ao banco** Qualquer membro, inclusive Somente leitura, conseguia apagar ou alterar uma
  inscrição de follow-up, o fluxo, o histórico e as versões falando direto com o
  banco, sem passar pelas telas nem pela auditoria. Agora a escrita exige o
  mesmo papel das telas. Leitura e envios automáticos seguem iguais. Portado do
  DeskcommCRM (issues 1913 e 1915).

- **O filtro por marcador do funil enxerga também o marcador do contato** O produto tem mais de uma caixa de marcador, e duas delas importam para o
  funil. Uma é o marcador do negócio, o campo de texto dentro de "Editar lead". A
  outra é o marcador da pessoa, o que você escreve em "Tags do contato" no Inbox e
  na ficha do contato — o mesmo que a campanha lê, e o que a maioria usa no dia a
  dia.

  O filtro do funil só enxergava o primeiro. Quem marcava o cliente e depois
  tentava filtrar o quadro por esse marcador não achava o card, e o seletor nem
  oferecia a opção: ele montava a lista da mesma fonte, então só aparecia o que
  alguém tivesse digitado dentro de algum card. Quadros inteiros ficavam com uma
  ou duas etiquetas no seletor, nenhuma delas a que se usava.

  Agora o quadro traz os marcadores do contato junto dos cards, o seletor lista as
  duas caixas juntas, sem repetir, e filtrar por qualquer uma acha o negócio.

  Nada deixa de funcionar: o marcador escrito dentro do card continua filtrável
  como antes. As "Tags da conversa", a terceira caixa do Inbox, seguem fora do
  filtro do funil. Negócio sem contato — criado à mão ou por webhook — continua
  aparecendo normalmente. Nenhuma variável nova, nenhum passo na atualização.

- **Funil com algumas centenas de negócios volta a abrir** O quadro de um funil com cerca de 400 negócios ou mais parava de carregar. O servidor buscava os dados dos cards (score, próxima ação, contato, conversa) passando todos os ids numa consulta só, e a resposta do banco trazia um cabeçalho maior que o limite do Node — a busca falhava como "fetch failed" e o quadro não abria. Agora essas consultas saem em lotes de 100 ids, e o tamanho do funil não derruba mais o quadro.

- **Excluir um funil arquivado pede confirmação como no resto do produto** A exclusão pela gaveta de arquivados passa a usar o mesmo painel de
  confirmação do quadro, e a linha do funil arquivado pode ser aberta. Portado
  do DeskcommCRM (issue 1298, PR 1332).

- **O ícone novo da aba aparece também no Safari** O endereço do ícone muda quando o ícone é trocado, e o Safari, que guardava o antigo pelo endereço, passa a buscar o novo sozinho.

- **O filtro por marcador do Inbox procura nas duas caixas onde você marca** O Inbox tem duas caixas de marcadores no mesmo painel: a do contato — a mesma
  da ficha e a mesma que a campanha lê — e a da conversa, onde o atendimento
  automático também encosta os próprios marcadores. O filtro da lista de
  conversas procurava só na caixa da conversa.

  O efeito era marcar um cliente, filtrar por esse marcador e receber "nenhuma
  conversa". Sem erro, sem aviso — a leitura natural é que o CRM perdeu o
  marcador. E a lista de opções do filtro sofria do mesmo desencontro: oferecia
  só os marcadores da conversa, então o que você acabara de escrever no contato
  nem aparecia para ser escolhido.

  Agora o filtro encontra a conversa quando o marcador está em qualquer uma das
  duas caixas, e a lista de opções junta os marcadores das duas, sem repetir.
  Quem já filtrava por marcador de conversa continua achando o mesmo. Sem
  marcador filtrado, a lista é a mesma de antes.

  Nada muda para quem opera: nenhuma variável nova, nenhum passo na atualização.
  A atualização aplica sozinha a função nova do banco que o filtro usa.

- **Link ou código Pix comprido no Inbox não estoura mais a largura da tela** Texto sem espaço estufava a bolha e o Inbox ganhava rolagem horizontal. Agora
  quebra onde precisa. Portado do projeto original (DeskcommCRM #1802).

- **O intervalo antes do atendimento passa a valer também ao marcar** A grade escondia o horário que invadia o respiro do atendimento anterior, mas
  a marcação o aceitava. Agora recusa nos dois lugares. Portado do
  DeskcommCRM #876 (PR #1027).

- **O atalho na tela do celular leva o nome e o ícone da sua marca** Quem instala o sistema na tela inicial do celular passa a ver o nome e o ícone configurados na instalação, e não os do produto.

- **O marcador novo posto numa conversa aparece na hora no filtro do Inbox** Ao criar um marcador novo em "Tags da conversa", ele só aparecia no filtro por marcador do Inbox e nas sugestões depois de até cinco minutos, ou recarregando a página: a lista de marcadores ficava guardada e ninguém mandava relê-la. Agora gravar o marcador manda reler a lista, como o lado do contato já fazia. Nada muda para quem opera a instalação.

- **A verificação em duas etapas também protege o acesso direto ao banco** Quem ativou a verificação em duas etapas precisa confirmar o código também para ler dados pela API do banco, e não só pelas telas. Antes, só a senha bastava para ler contatos e conversas por esse caminho. Quem não ativou a verificação não percebe diferença. Quem ativou e ainda não digitou o código nesta sessão é levado direto à tela do código.

- **Na aba Atividade, o motivo de parada deixa de aparecer como código** Dezoito motivos que as automações emitem apareciam como código cru (por
  exemplo, user_not_in_org). Todos ganharam frase, em português e espanhol, e o
  detalhe técnico do erro passa a aparecer na linha. Portado do DeskcommCRM
  (issue 1090, PR 1216).

- **A nota interna chega na hora para quem pode ver a conversa, e some para quem não pode** A nota interna passa a aparecer em tempo real para os demais atendentes; antes
  só aparecia depois de recarregar a página. As notas também seguem a mesma regra
  de visibilidade da conversa: quem não pode abrir uma conversa deixa de ler e de
  escrever notas nela. Portado do projeto original (DeskcommCRM #1868, de @webtecnica).

- **O papel de cada pessoa vale também no banco** Quem só visualiza não altera fichas, o parceiro vê só o que é dele e o índice de CPF ganha chave da instalação. A atualização converte tudo sozinha.

- **Destinos de IA, webhooks e recursos de processamento protegidos** Endpoints de IA escolhidos pelo tenant só aceitam o provedor oficial ou o gateway autorizado pela instalação. O webhook global WAHA exige autenticação também com proxy externo. Atualizações recusam tags fora da main e downloads sem comprovação atual. Estados OAuth inválidos não geram auditoria persistente; assinaturas inválidas não consomem a cota do webhook. O segredo dos crons sai dos argumentos dos processos. PDFs têm limites e rodam em processo separado. Uploads abandonados expiram, com reserva atômica de espaço por organização.

- **Proteção das filas internas e da assinatura de formulários** As filas de processamento e exclusão de arquivos deixam de aceitar escrita direta por usuários autenticados. Formulários com segredo configurado recusam temporariamente o envio se a chave não puder ser decifrada; a recusa aparece no histórico de captação. Restaure a chave de criptografia da instalação e reenvie os eventos recusados nesse caso.

- **Permissões de escrita e limites de entrada reforçados** O perfil de visualização não grava mensagens, casos, avisos ou controles de envio, nem dispara eventos de negócio. O administrador com segundo fator cadastrado precisa verificá-lo. Webhooks e uploads recusam corpos acima dos limites antes de materializá-los; downloads de mídia Zernio recusam redirecionamentos e têm limite de tamanho e tempo. O backup das sessões do WhatsApp nasce com acesso exclusivo ao dono.

- **Recusas de webhook com teto e IA que não para por endereço antigo** Assinaturas inválidas no webhook de captação continuam recusadas, mas só as 30 primeiras por minuto geram registro, para que ninguém inunde a auditoria. Uma `base_url` de IA gravada antes da nova regra não para mais agente, follow-up nem RAG: ela é ignorada, a chamada usa o endpoint oficial e o log avisa. O envio de imagem de cabeçalho de modelo tem limite de 20 por hora por organização. Retornos OAuth inválidos aparecem no log.

- **Correções de segurança no onboarding, na verificação em duas etapas e na mídia** Só o administrador conclui o onboarding; códigos de recuperação exigem a verificação em duas etapas; anexo recebido que não é imagem, áudio, vídeo ou PDF só baixa.

- **Loja, buscas e vínculos presos à organização** Vínculos a registros de outra organização são recusados, e o backup não leva mais a chave de cifra.

## [2.0.0] — 2026-09-30

### ⚠️ Requer atenção

- **Segundo número oficial passa a receber mensagens** Reconecte o canal oficial uma vez (Conexões, "Trocar credencial") para o CRM registrar o endereço de recebimento.
- **Comentários do Instagram entram no CRM, com regras e resposta automática** O app do Instagram passa a pedir a permissão `instagram_business_manage_comments`:

  - Reconecte os dois perfis em Configurações › Conexões. Sem reconectar, a
    captura de comentário não funciona (o Direct continua normal).
  - A Meta precisa liberar Acesso Avançado para `comments`. Até lá a captura
    não roda em produção, mesmo com o código publicado.

### Adicionado

- **O agente confere e marca o horário na mesma chamada** Quando a pessoa já dizia o dia **e** a hora ("quinta às 14h"), o agente respondia
  que o horário estava livre e encerrava o turno: ninguém marcava nada, e o
  compromisso só existia na conversa.

  Agora as duas coisas acontecem juntas. Se o horário estiver livre, ele é marcado
  na mesma resposta, com as mesmas regras dos agendamentos que já existem. Se não
  estiver, nada é marcado e o agente recebe os horários daquele dia para oferecer
  uma alternativa.

  Em quem já usa o assistente a capacidade nasce desligada: abra o assistente, em
  "O que o agente pode fazer" ligue "Ver se o horário está livre e já marcar", e
  publique. Instalação nova já vem com ela.

- **A agenda passa a reservar unidades e salas** A agenda agora administra unidades e salas, usa a duração cadastrada no Catálogo de Produtos e bloqueia conflitos de sala e de profissional. Serviços diferentes podem ocorrer simultaneamente quando a unidade possui salas compatíveis livres e os tipos têm chaves de simultaneidade distintas.

- **O lembrete de cobrança de sinal respeita o prazo da reserva, e o que vencer vira revisão humana** Quando o fluxo está amarrado a uma reserva de agenda, o lembrete de sinal passa a
  respeitar o prazo real: contado da criação da reserva, encurtado se a consulta
  começar antes, e nunca enviado depois do prazo nem depois do início. Fora do
  horário comercial, se a próxima abertura já cair depois do prazo, o lembrete é
  suprimido em vez de adiado. Uma tentativa por reserva.

  Vencido o prazo sem comprovante tratado, um aviso de "revisão de sinal" chama a
  equipe na Central. Nada é liberado, cancelado ou marcado como falta sozinho.

  Nasce desligado: exige o tipo marcado como "exige sinal" e o fluxo amarrado à
  reserva.

- **Cadastro de contato com nascimento e endereço** O cadastro e a edição de contatos agora permitem informar data de nascimento e endereço. A edição também permite cadastrar ou substituir o CPF sem revelar o valor salvo.

- **Comentários do Instagram entram no CRM, com regras e resposta automática** Comentário num post vira fila no CRM. Casando uma palavra configurada, o
  sistema manda um Direct para quem comentou e responde no próprio comentário.
  Sem regra, um classificador decide: elogio recebe resposta da IA no jeito do
  dono; preço, sintoma, agendamento e reclamação caem na aba "Comentários"
  esperando revisão.

- **O CPF do contato pode ser visto na ficha, e quem viu fica registrado** A ficha do contato passa a mostrar o CPF: ele aparece mascarado, e um clique em "Ver CPF" revela o número. Quem atende, gerencia ou administra pode ver; quem só visualiza continua sabendo apenas que existe CPF cadastrado. O número não viaja para o navegador enquanto ninguém pedir, e cada consulta vira uma linha no registro de auditoria — a resposta para "quem viu o CPF desta pessoa", que a LGPD cobra. Nenhuma ação é necessária na VPS além da atualização normal.

- **Comentário que pergunta preço ou quer marcar recebe uma mensagem no Direct** O comentário continua na fila para você responder em público se quiser. O
  texto sai em Inbox › Comentários › "Frases do Direct".

- **Login pela Conta EvaLink, opcional** Botão "Entrar com o EvaLink" na tela de entrar, ligado por cinco variáveis no `.env`
  (`CONTA_URL`, `EVALINK_CLIENT_ID`, `EVALINK_CLIENT_SECRET`, `EVALINK_SEGREDO_AVISO`,
  `EVALINK_ORG_PADRAO`), explicadas no `.env.example`. Sem elas, nada muda. Quem já
  tem usuário é ligado por SQL (`insert into evalink_vinculos`). Com o EvaLink ligado,
  a senha fica só para admins e para quem não está ligado; é regra de uso, e quem a
  Conta desliga é banido no Supabase.

- **Cada etapa do funil escolhe em quantas horas o negócio esfria** O Radar marcava como "esfriou" quem ficasse 24 horas sem atividade, em qualquer
  etapa. A coluna que muda isso já existia no banco e era lida pelo radar, mas
  nenhuma tela escrevia nela.

  Agora Configurações → Etapas do funil tem, em cada etapa, o campo "Esfria em
  (horas)". Vazio segue o padrão global. Para uma clínica, três horas sem resposta
  já é lead perdido; numa negociação de contrato dois dias é normal.

  A etapa crítica continua sendo 3× a de esfriamento.

- **Etiquetas ganham tela própria para renomear, juntar e excluir** Configurações agora tem a tela de Etiquetas: a lista das etiquetas em uso, com quantos
  contatos, negócios, conversas e regras de agente cada uma alcança. De lá dá para renomear,
  juntar duas numa só e excluir. No renomear e no juntar, a regra de marcação dos agentes que
  escrevia a etiqueta é corrigida na mesma operação, numa transação só; no excluir, a tela avisa
  quantas regras continuam escrevendo a etiqueta e não mexe nelas.

  Era esse o defeito de origem: renomear a etiqueta sem corrigir a regra deixava o agente
  escrevendo a grafia velha na próxima conversa. Quem instala não precisa fazer nada: o
  `update.sh` aplica a migration e a tela aparece em Configurações para gerentes e
  administradores.

- **O fluxo de sinal pode acompanhar uma reserva específica** O início de um fluxo de mensagem pode vincular explicitamente a consulta ao follow-up do sinal. A inscrição manual também aceita a reserva, com validação de contato, organização, status e tipo sujeito a sinal. A espera fixa pode contar desde a criação da reserva, inclusive se a automação for processada depois; sem reserva válida, a espera falha sem enviar.

- **Horário de envio dos follow-ups na página de Follow-ups** Os fluxos de follow-up podiam mandar mensagem a qualquer hora, inclusive de madrugada, e o limite de horário só se ligava por UPDATE no banco. Agora a página de Follow-ups tem o quadro "Horário de envio": dias da semana, hora de início e de fim, no fuso da organização. Fora do horário a mensagem espera e sai na próxima abertura. Sem nada ligado, tudo continua como antes.

- **Instagram no contato único e no follow-up** Mesmo @ vira um contato só.

- **Instagram no Inbox** Conecte o Instagram em Conexões.

- **Responder o Instagram pelo Inbox** Até 7 dias depois da última mensagem.

- **Consultar propostas, vendas e pagamentos do financeiro no contato** Gerentes e administradores podem consultar o resumo do financeiro no dossiê do contato e abrir o cadastro correspondente para operar no sistema financeiro. A conexão é opcional, restrita à organização configurada e nasce desligada. Falhas de consulta aparecem na tela com opção de tentar novamente. Guia em docs/integrations/financeiro.md.

- **Ver contatos e vendas vinculadas ao Financeiro por campanha Meta** A tela Meta Ads relaciona anúncios à origem dos contatos e mostra vendas e recebimentos agregados do Financeiro por campanha, com cobertura de vínculos explícita. O painel Marketing pode consultar os mesmos totais por uma rota protegida entre servidores. A integração é opcional e permanece desligada sem configuração. Guia em docs/integrations/marketing-financeiro.md.

- **Levar um negócio aberto para outro funil** Negócio que começou no funil errado, ou que muda de natureza no meio do caminho,
  não tinha por onde sair: quem tentava pela API recebia "clone o negócio",
  apontando para um clone que não existia.

  Agora a troca existe, por enquanto pela API (`POST /api/v1/leads/[id]/clone`); o
  botão no quadro vem depois. O negócio é criado no funil de destino com os mesmos
  dados e a origem é encerrada como perdida. Os dois lados registram a troca na
  linha do tempo, em vez de aparecer como perda comum.

  Negócio já encerrado não é clonado, e trocar de etapa dentro do mesmo funil
  continua sendo o arrastar de sempre.

- **Painel Início na primeira tela** Ao entrar no CRM, cada pessoa vê seus avisos, pacientes esperando resposta, agenda
  e tarefas do dia. Gerentes e administradores veem também configuração pendente
  (ex.: tipo de atendimento sem responsável), números do dia, gasto com IA e se o
  sistema está no ar.

- **Equipe distingue colaboradores, gerentes, administradores e prestadores** Prestadores trabalham somente na própria agenda e nos pacientes ligados aos seus atendimentos; gerentes, colaboradores e administradores mantêm o alcance definido pela organização.

- **Um agente pode revisar o trabalho de outro, e o follow-up confere as regras obrigatórias antes de cada envio** Agora é possível ligar a **supervisão**: depois que um agente termina um
  atendimento, outro agente revisa o que foi feito, compara com as políticas do
  prompt dele e registra o resultado como executado, recomendado ou bloqueado.

  A revisão nunca fala com o cliente, não confirma pagamento, não cria
  agendamento, não marca falta e não classifica perda. O máximo que faz sozinha é
  mudar a etapa de um negócio, e só nas transições que você autorizar; o resto vira
  pendência na Central. Ela nasce **desligada** e ainda não tem tela de
  configuração.

  O executor de follow-up passou a conferir, antes de cada mensagem, se o contato
  pediu para parar, se há atendimento humano em curso, se o negócio está numa etapa
  que interrompe follow-ups e se o contato já respondeu. Se não conseguir conferir,
  não envia.

- **Tarefa com responsável** O formulário de tarefa ganha o campo "Responsável" (padrão: quem cria), e a lista
  e o calendário mostram de quem é cada tarefa. O responsável precisa ser alguém
  ativo da equipe da organização.

### Alterado

- **Com muitos tipos de atendimento, a agenda volta a caber na tela** O seletor de tipo, acima da grade, era uma fileira de botões: um por tipo. Numa
  clínica com 21 tipos ela ocupava quatro linhas e empurrava a grade da semana
  para 76% da altura da tela — quem abria a agenda não via a agenda.

  Acima de seis tipos a fileira vira uma lista fechada, que cabe em uma linha. Até
  seis os botões continuam, com todas as opções à vista.

  Nada muda no que se pode escolher nem em como a grade responde.

- **O botão que cria um lead no painel do Inbox passa a se chamar "Novo Lead"** No painel lateral do Inbox, o botão "Lead" passa a se chamar "Novo Lead". Ele sempre abriu o cadastro de uma negociação nova para o contato, mas o nome curto dava a entender que mostraria o lead que já existe. O lead existente continua sendo editado em "Leads recentes", no mesmo painel, e a ficha da pessoa continua em "Ver contato". Nada muda no que o botão faz. Crédito: @rafaelbatistazz.

- **A IA volta 5 minutos depois de alguém responder pelo celular, não 60** Quando alguém responde o cliente pelo WhatsApp do aparelho, a IA para naquela
  conversa. Esse silêncio durava 60 minutos e agora dura 5.

  Onde responder pelo celular é a regra, e não a exceção, 60 minutos desligava o
  agente: medido numa clínica, as 13 conversas do dia estavam silenciadas ao mesmo
  tempo, e cada mensagem nova renovava o prazo antes de ele vencer.

  Quem for atender demorado deve usar o handoff formal (botão "assumir"), que não
  tem prazo. Essa parte não mudou.

- **Na tela de Início, só o que espera alguém ganha cor de atenção** O total de cada bloco tinha sempre a mesma cor: "7" avisos abertos pesava o
  mesmo que "Tudo em dia".

  Agora ficam em âmbar os totais que contam coisas esperando alguém: avisos da
  Central, pacientes sem resposta e configuração pendente. Agenda do dia e tarefas
  não, porque ali um número alto é o dia dando certo.

### Corrigido

- **A janela de perder mostra os motivos que você cadastrou no funil** Quem cadastrava os próprios motivos de perda em Funis não os encontrava na hora de marcar um
  card como perdido: a janela oferecia sempre a lista padrão do produto. O operador escolhia
  "Outro", digitava o motivo à mão e só descobria no clique se aquele funil aceitava o texto —
  com erro na cara quando não aceitava.

  Agora a janela lê os motivos do funil do próprio card. Se você cadastrou "Sem orçamento" e
  "Fora do perfil", são esses dois que aparecem, com as suas palavras; sem nada cadastrado, a
  lista padrão continua valendo. Nos funis com motivos cadastrados, "Outro" passa a recusar ali na
  tela o texto que aquele funil não aceita — antes do clique, em vez de depois dele — e a dizer onde
  se cadastra um motivo novo. Deixar o detalhe em branco continua valendo em qualquer funil: grava
  "Outro", como sempre.

- **As abas do Inbox não somem mais quando não cabem** As abas que não coubessem na largura da coluna saíam da vista, sem rolagem e sem
  indício de que havia mais: numa coluna de 299px a aba "Automático" ficava fora,
  escondendo as conversas atrás dela. Agora elas quebram para uma segunda linha.

- **Compromissos antigos não bloqueiam a nova agenda por serviço** Compromissos criados antes da configuração de tipos de serviço continuam válidos sem impedir a sincronização e as operações da agenda. As novas marcações por serviço preservam as regras de unidade, sala e simultaneidade.

- **Na visão Mês da Agenda, os dias do mês vizinho mostram os compromissos** A visão Mês desenha seis semanas, incluindo os primeiros dias do mês seguinte e os últimos do anterior, mas só buscava os compromissos do mês da tela: o compromisso de 1º de outubro aparecia como um dia vazio na grade de setembro. Agora a busca cobre exatamente o que a grade desenha.

- **Nome de empresa com apóstrofo volta a ser lido corretamente no Mac** Quem desenvolve no macOS via a suíte do kit de instalação falhar ao ler um `.env` antigo cujo valor tinha apóstrofo (`Sant'Ana Odontologia` voltava como `Sant"'"Ana Odontologia`). Era diferença do bash 3.2 que a Apple ainda distribui; numa VPS, com bash 5, a leitura sempre esteve correta. Nada muda para quem já tem o CRM instalado.

- **Arrastar o mesmo card duas vezes seguidas no funil deixa de dar "modificado por outro usuário"** No funil, o primeiro arrastar de um card funcionava, mas arrastar o mesmo card de novo logo em seguida mostrava "Lead foi modificado por outro usuário. Recarregue e tente novamente.", sem ninguém mais usando, e só voltava a funcionar recarregando a página. O próprio movimento registra a mudança de etapa no histórico, e esse registro atualizava o card de novo depois que a tela já tinha guardado a versão anterior. Agora o servidor devolve a versão final do card e a tela a guarda na hora, então, assim que o primeiro movimento é confirmado, dá para mover o mesmo card de novo sem recarregar a página. Crédito: @rafaelbatistazz.

- **A busca de cliente na marcação acha quem veio do WhatsApp** Ao marcar um horário pela agenda, o campo "Buscar cliente" não encontrava ninguém: procurava só
  no nome cadastrado à mão, e todo contato que chega pelo WhatsApp tem o nome apenas no perfil do
  WhatsApp. O resultado era a lista vazia para qualquer termo — e sem cliente vinculado o
  agendamento não gerava lembrete para ninguém.

  Agora a busca procura pelo nome, pelo nome do WhatsApp, pelo e-mail e pelo telefone (também sem
  o 55 e com ou sem o nono dígito), a mesma busca da tela de Contatos. Na lista, a pessoa aparece
  com o nome que a tela de Contatos mostra, em vez de uma opção em branco. Contatos mesclados
  deixaram de ser oferecidos.

- **Segundo número oficial passa a receber mensagens** Ao conectar o canal oficial, o CRM agora informa à Meta o endereço de recebimento
  daquela conta. Antes, um segundo número em outra organização nunca recebia
  mensagens. Se a Meta recusar, a conexão fica salva e a tela avisa.

- **O compromisso do Google que atravessa a borda do período volta a aparecer na grade** Compromisso que começa antes do período desenhado e termina dentro dele, como das 23:30 às 00:30, passa a aparecer fatiado no pedaço que cai dentro: na virada da semana, na do mês e em toda meia-noite. Antes ele sumia da grade, e o horário que a tela mostrava livre era recusado na hora de marcar.

  Para quem lê pela API, o bloco do Google vem recortado no período pedido. A grade continua recebendo só identificador, dono e os dois instantes, nunca o conteúdo do evento.

- **O teste do agente não é mais cortado pelo proxy, e o e-mail de acesso aponta para o app** Três coisas que já estavam consertadas na instalação de um cliente, mas não no produto: o botão Testar de um agente era cortado pelo proxy depois de a resposta já ter sido gerada (e paga); o script que configura os e-mails de acesso mandava tudo num pedido só, e num projeto Supabase de plano gratuito o pedido inteiro era recusado — derrubando junto o endereço do app, que é o que faz o link de "esqueci minha senha" funcionar; e o teto de memória do worker agora é uma variável do .env (WORKER_MEM_LIMIT), em vez de exigir editar um arquivo que a próxima atualização desfaz.

- **A tela de Início volta a usar a cor da marca** A tela de Início nasceu com os links em cinza neutro, fora do padrão do resto do
  produto: em Contatos, Funis e no menu, o que se pode clicar é pintado com a cor
  da instalação, e ali não era. Quem abria a primeira tela do dia via um painel
  apagado, sem nada indicando onde clicar.

  Agora "Ver todos" e "Resolver" usam a cor da marca — a mesma que o revendedor
  troca em `platform_branding`, não um verde escrito no código —, e o "Tudo em dia"
  usa o verde de sucesso, que é o mesmo dos outros estados positivos do produto.

  Nada muda no comportamento nem na configuração: é a mesma tela, com as cores que
  ela já deveria ter.

- **Contatos com CPF voltam a ser importados e cadastrados** Importar uma planilha com a coluna CPF fazia quase todas as linhas falharem, e criar ou editar um contato com CPF pela tela dava erro: a proteção do CPF (cifra) que o sistema usava não existia no banco. A atualização cria essa proteção usando a chave de cifra que a instalação já tem, sem nenhum passo manual. Se a proteção ainda assim estiver indisponível, o import grava o contato sem o CPF e avisa linha por linha, e o cadastro unitário explica o motivo em vez de mostrar um erro genérico.

- **O valor de "esfria em (horas)" continua na tela depois de recarregar** O campo por etapa gravava e a tela voltava mostrando "padrão" — indistinguível
  de "não salvou". O valor ia para o banco e ficava lá, invisível: o Radar já o
  respeitava, mas ninguém tinha como conferir o que estava configurado.

  Quem grava é o PATCH da etapa; quem repõe a tela depois do recarregamento é
  outra leitura, com a lista de colunas escrita à mão — e o campo entrou só no
  primeiro.

  Agora a leitura devolve o valor, e um teste vigia as duas pontas do laço.

- **Mover um card para uma etapa de perda sem motivo deixa de dar erro 500** Mover um card para uma etapa que fecha o negócio como perdido sem informar o
  motivo respondia "Erro inesperado", e o card não se movia. Acontecia no arrasto,
  no movimento em lote e no movimento feito pelo assistente.

  O motivo da perda sempre foi exigência do banco; errada estava a tela, que
  devolvia a recusa como falha de servidor.

  Agora o arrasto devolve o card e pede o motivo pelo menu "Marcar como perdido"; o
  lote avisa antes de tentar, sem derrubar os outros cards; e o assistente não move
  o card, avisa na Central que a decisão é de quem está no negócio.

  Nada a fazer na instalação.

- **Dá para excluir um card do funil pelo menu do próprio card, inclusive no celular** Para excluir um card do funil era preciso selecioná-lo e usar a barra de ações em lote. No celular e no tablet isso era impossível: a caixa de seleção e o botão de menu do card só apareciam com o mouse em cima. Agora o menu de ações do card tem "Excluir", com confirmação que diz o nome do card e o que vai junto (o histórico de atividades; o contato e as conversas continuam), e o botão do menu fica visível em telas de toque. A opção aparece para quem já podia mexer no funil. Selecionar vários cards de uma vez continua só no computador: a caixa de seleção do card segue aparecendo apenas com o mouse em cima. Crédito: @rafaelbatistazz.

- **Conectar o Google Agenda deixa escolher qualquer conta do Google, não só a do e-mail de login** Ao conectar o Google Agenda, quem já tinha aberta no navegador a conta com o mesmo e-mail do login no CRM ia direto para ela, sem passar pela escolha de conta. Quem entra no CRM com um e-mail e tem a agenda em outro não conseguia vincular a agenda certa. Agora o CRM pede ao Google o seletor de contas em toda conexão, com a conta do login apenas sugerida — quem desenha essa tela é o Google. A conexão continua sem expirar sozinha. Crédito: @rafaelbatistazz e @webtecnica.

- **"Leads recentes" do Inbox diz o funil, a etapa e o status em português** No painel lateral do Inbox, a seção "Leads recentes" mostrava só título, status e valor. Dois leads de mesmo nome em funis diferentes ficavam idênticos ("open · —"), e o status aparecia em inglês. Agora cada lead mostra o funil e a etapa onde está e o status traduzido (Aberto, Ganho, Perdido). Leads de funil arquivado deixam de aparecer na lista. Arquivar um funil não fecha os leads dele, então eles continuavam na lista. Nenhum dado é alterado. Crédito: @rafaelbatistazz.

- **O CRM reabre na organização em que você estava** Quem pertence a mais de uma organização escolhia uma no seletor do topo e, no login seguinte, era devolvido para outra. A escolha vivia só num cookie, e sair da conta apagava esse cookie; sem ele o sistema reabria na organização mais antiga, ignorando toda troca já feita. Agora a escolha fica guardada na conta e sobrevive ao logout. Quem tem uma organização só não vê diferença.

- **O logo novo aparece na barra lateral logo depois de enviado** Às vezes, depois de enviar o logo em Marca e ver a mensagem "Logo atualizado.", a
  barra lateral continuava mostrando a marca padrão por até 30 segundos. Acontecia
  quando outra tela estava carregando no exato momento do envio: ela guardava a
  marca antiga e as telas seguintes a reaproveitavam.

  Agora a marca é relida do banco depois do envio, e o logo aparece na próxima tela.
  Nada a fazer na instalação.

- **O nome que você edita no contato passa a aparecer no lugar do nome do WhatsApp** O nome preenchido na ficha agora vem primeiro em todo lugar: Inbox, lista de contatos, notificações, radar, Agenda, agente de IA e lembretes. O nome do perfil do WhatsApp, que às vezes é apelido ou emoji, só aparece quando o contato não tem nome cadastrado. Nada precisa ser refeito.

  Um efeito fica gravado: o card de negócio criado a partir de agora leva esse nome no título. Os cards que já existem mantêm o título que receberam quando nasceram. Crédito: @rafaelbatistazz.

- **PDF escaneado que o cliente envia passa a ser lido** Um PDF sem texto (o comprovante fotografado ou digitalizado) falhava na extração,
  abria aviso crítico na Central e o agente não via nada. Agora ele vai para a
  visão, o mesmo caminho da foto; sem visão disponível, o aviso é de atenção e diz
  "documento", não "imagem".

- **Assistente não promete nova tentativa sem ação programada** Mensagens como "vou tentar de novo em instantes" e "te aviso mais tarde" são
  bloqueadas quando nenhuma nova ação foi programada. A conferência também reconhece
  promessas condicionais no singular, como "assim que a equipe conferir".

- **Prontuário encontra contatos pelo nome exibido** A busca do prontuário encontra contatos do CRM que só têm nome de exibição, como alguns vindos do Instagram. Nenhuma configuração adicional é necessária.

- **Promessas de encaminhamento sem execução são bloqueadas com casos desligados** O agente pede reformulação quando promete uma ação humana sem registro comprovado,
  mesmo com casos humanos desligados. Esse bloqueio não abre caso nem recomenda
  ferramentas. Com casos ligados, continua exigindo caso registrado. Avisos determinísticos
  de encaminhamento mantêm seu fluxo. A proteção também reconhece financeiro, recepção
  e promessas de conferir comprovantes.

- **A tela do QR não fica mais presa em "Preparando o código…"** Ao reconectar um número cuja credencial foi revogada pelo celular, o botão
  **Gerar novo QR** só aparecia se a sondagem pegasse a sessão num estado de falha.
  Quando o serviço entrava em laço, esse instante quase nunca era pego e a tela
  ficava em "Preparando o código…" para sempre, sem saída.

  Agora, passados 30 segundos sem o código aparecer, a tela oferece o novo
  pareamento de qualquer jeito e explica a causa provável. O relógio só corre
  enquanto o QR nunca apareceu: depois que ele está na tela, nada é forçado.

  Nada a fazer, vale assim que a atualização sobe.

- **O Radar de risco deixa de mostrar leads de funil arquivado** Depois de arquivar um funil, os leads dele continuavam aparecendo no Radar de risco, e na lista de demandas sem próximo passo, como se precisassem de atenção. Arquivar um funil não fecha os leads, e o radar lia todos os leads abertos da organização. Agora leads de funil arquivado e as demandas ligadas a eles ficam de fora do radar, tanto na tela quanto na consulta que o agente de IA faz. Nenhum dado é alterado: os leads e o histórico continuam guardados no funil arquivado. Um número ainda não acompanha: o contador "Demandas abertas sem próximo passo", na tela de Métricas, continua somando as demandas de funil arquivado — ele sai de outra consulta, e será alinhado em seguida. Até lá as duas telas mostram números diferentes para a mesma coisa, e o do Radar é o que já exclui o funil arquivado. Crédito: @rafaelbatistazz.

- **A supervisão respeita mudanças de autoridade e a revisão do sinal não duplica avisos** A supervisão confere novamente permissões e atendimento humano na transação que move o negócio, preservando a precisão do carimbo da etapa. A recuperação de faltas continua independente das cobranças de sinal. A revisão T60 alcança reservas novas mesmo com histórico longo, impede avisos para reservas encerradas ou contatos anonimizados e respeita avisos já resolvidos pela equipe.

- **Tag em lote no funil mostra as tags que já existem** No funil, ao selecionar vários cards, o menu "Tag…" da barra de ações só oferecia um campo para digitar uma tag nova, sem mostrar as tags que os leads já usam. Agora o menu lista até 10 tags já usadas pelos leads do funil, filtrando pelo que você digita, e clicar aplica a tag a todos os cards selecionados. Digitar uma tag nova continua funcionando. A atualização não muda nada no seu banco: a tela passa a mostrar tags que já existem. Crédito: @rafaelbatistazz.

- **Tags do contato no Inbox sugerem as tags que já existem** No painel lateral do Inbox, o editor de tags do contato não sugeria nada: cada pessoa digitava a tag do zero, e a mesma ideia virava várias tags diferentes ("google", "gogle", "google ads"). Agora ele mostra, como botões "+ tag", as tags que já existem nos contatos mais recentes da organização — até oito por vez —, do mesmo jeito que o editor de tags da conversa já fazia. Clicar aplica a tag, sempre em minúsculas — é a mesma forma com que o editor já gravava o que se digita, então o rótulo do botão diz exatamente o que vai ser gravado. A atualização não mexe em nenhum dado: as tags que já estão gravadas continuam como estão, e o que muda é a sugestão aparecendo na tela. Crédito: @rafaelbatistazz.

- **Áudio do cliente é transcrito no idioma da organização** O pedido de transcrição passa a levar o idioma de `organizations.locale`. Sem ele
  o provedor adivinhava, e em áudio curto errava: "testando 123 testando" voltava
  como "3102 reis 3101".

## [1.30.0] — 2026-09-16

### Adicionado

- **A conversa ganha "Arquivar" — sai da fila viva, fica guardada numa aba própria e volta sozinha quando o cliente escreve** Quem atende passa o dia na Fila, e nem tudo que acaba ali merece continuar à vista: conversa que o cliente abandonou, número que era trote, atendimento que já terminou e ninguém fechou. Até agora não havia nada a fazer com isso — a conversa ficava na lista para sempre, empurrando para baixo o que ainda é trabalho. Excluir de vez continua fora, porque o histórico é do cliente e não se apaga.

  Agora existe **Arquivar**. Tudo que já é do passado ruma para uma pasta própria: a conversa sai da Fila e das listas de conversas em andamento, aparece na aba **Arquivadas** (ao lado de "Fechadas", com o próprio número) e o histórico continua inteiro para quem for consultar. Arquivar **encerra o atendimento**, como um fechamento — a diferença é onde a conversa fica guardada e o rastro que fica na auditoria. Se o cliente escrever de novo, a conversa volta sozinha para a caixa de entrada — o banco já fazia essa volta, e agora a tela conta isso em vez de esconder.

  Quem pode arquivar é quem já podia encerrar: atendente para cima. O que passa a ficar registrado é o motivo da mudança: arquivar deixa o evento próprio `conversation.archived` na auditoria, em vez de se confundir com "devolvida" ou com o fechamento do atendimento. Fechar continua sendo fechar, e o número da aba "Fechadas" passa a contar só as fechadas — antes ele somava as arquivadas e mostrava mais do que a lista.

- **Os guias do assistente passam a funcionar em qualquer pasta, e dois deixam de ser descartados** Um comando só (`curl -fsSL https://raw.githubusercontent.com/melgarafael/DeskcommCRM/main/scripts/instalar-guias.sh | bash`) liga os guias `deskcomm-instalar`, `deskcomm-cliente-novo`, `deskcomm-metricas`, `deskcomm-prompt`, `deskcomm-contribuir` e `deskcomm-doutrina` nas pastas globais do Claude Code, Codex, Cursor, OpenCode e Antigravity — antes eles só existiam com o assistente aberto dentro de um clone atualizado, o que deixava de fora justamente quem ainda não instalou. Pedir o assunto em português aciona o guia em qualquer um deles. Os guias não se atualizam sozinhos: rodar o comando de novo traz a versão nova, e `curl -fsSL https://raw.githubusercontent.com/melgarafael/DeskcommCRM/main/scripts/instalar-guias.sh | bash -s -- --remover` desfaz. O cabeçalho de dois guias trazia um erro de formato que assistentes mais rigorosos descartavam sem avisar, e foi corrigido.

- **Quem ainda não tem conta já vê login, cadastro, convite e páginas legais em espanhol** O idioma da interface sempre dependeu de uma sessão: `preferência da pessoa → idioma da
  organização → padrão`. Fora dessa cadeia — login, cadastro, aceite de convite, política de
  privacidade e termos — não havia nenhum sinal para seguir, e a tela caía sempre em português,
  mesmo para quem nunca vai ler português.

  Agora essas telas também consultam o `Accept-Language` que o navegador já manda em toda
  requisição: se o visitante não tem preferência salva (é a primeira vez, ainda não tem conta),
  o idioma dele na lista de preferências decide. Uma preferência já salva continua vencendo
  sempre — isto só entra em jogo para quem a tela nunca viu antes.

### Corrigido

- **A ajuda de "esperar a resposta por" no follow-up voltava a português mesmo em espanhol** O texto de ajuda do campo "Esperar a resposta por (minutos)" (nos construtores de
  classificação e de resposta correspondida do fluxo de follow-up) era uma string pronta em
  português — composta uma vez, no idioma do arquivo, citando o rótulo da aresta e o mínimo em
  minutos. Com o idioma em espanhol, ela continuava aparecendo em português, porque nunca
  passava por `t()`: só existia como texto fixo.

  Virou uma função que compõe a frase no idioma de quem está olhando, citando o mesmo rótulo
  traduzido que a aresta mostra no canvas do fluxo. Nenhum comportamento muda para quem usa
  português.

- **O construtor de follow-up para de reaproveitar identificadores, e "cancelar se o lead responder" passa a valer na espera** Duas coisas que estavam quebradas no acompanhamento automático. A primeira: ao abrir um fluxo já salvo e acrescentar um passo ou uma ligação, o construtor recomeçava a contagem de identificadores do zero — o passo novo nascia com o mesmo identificador de um que já existia, e a ligação que você acabou de desenhar aparecia por cima de outra, ou o salvamento era recusado. Agora a contagem continua de onde o fluxo parou. A segunda: a chave "cancelar se o lead responder" só valia enquanto o fluxo esperava uma resposta; numa espera por tempo — "aguarde 2 dias" —, a resposta do cliente não cancelava nada e a próxima mensagem saía assim mesmo, como se ele não tivesse respondido. Agora cancela nos dois casos.

  Um aviso para quem já editou fluxos antes desta versão: um rascunho que ficou com identificadores repetidos **não se conserta sozinho**. Abra o fluxo, apague o passo ou a ligação duplicada pela tela e salve de novo — daí em diante o problema não volta.

- **O domínio de quem manda o PR não viaja mais dentro da imagem** Nada muda na sua VPS: nenhum endereço de terceiro foi encontrado no código que
  embarca hoje, e nada foi trocado em produção. O que muda é o portão do
  repositório. A catraca que já barrava o nome antigo do produto — "DeskcommCRM"
  escrito na tela de quem instalou com a marca dele — passou a barrar também
  domínio de terceiro: site pessoal, endereço de teste ou visão de alguém
  enterrado numa parte do código que vai para a imagem. Quando isso acontece, o PR
  é reprovado com o endereço e o arquivo na mensagem. Foi por esse buraco que a
  identificação enviada à OpenRouter levava o endereço pessoal de quem escreveu o
  PR: o consumo de cada instalação ficava creditado a um site que não é o seu nem
  o nosso.

  Crédito: @webtecnica.

- **A marca enviada deixa de sumir da barra lateral quando o banco não responde** Quem sobe o logo da instalação em Configurações › Marca recebe o aviso “Logo atualizado.” e, no render seguinte, o desenho da marca. Se a consulta ao banco falhasse exatamente nesse instante — uma resposta perdida, um pico de carga no banco —, o sistema tratava o silêncio como resposta e guardava “não há marca gravada” por 30 segundos: a barra lateral voltava a desenhar a marca do produto, sem logo, com o arquivo novo já gravado e sem nada na tela dizendo que algo tinha falhado. Agora a leitura que falha vale só para aquela tela: a tela seguinte pergunta ao banco de novo e mostra a marca enviada. Quando o banco responde, nada muda — a marca continua sendo lida uma vez a cada 30 segundos.

- **Material arquivado que ficou marcado no assistente volta para a tela, com o desmarcar a um clique** Arquivar um material do acervo não podia travar o assistente que o tinha marcado — mas travava: o
  acervo chegava na seção já sem os arquivados, o id continuava em `knowledge_source_ids`, e o salvar
  recusava a versão com "um dos materiais marcados não existe mais, ou foi arquivado" sem oferecer
  onde desmarcar. Agora o arquivado **e marcado** aparece na lista com o selo "arquivado no acervo" e
  com o desmarcar a um clique; o arquivado que ninguém marcou continua fora da lista, e arquivado não
  conta como material do assistente em nenhum aviso.

- **Material do tipo documento para de oferecer o editor de perguntas e respostas** Quem cadastrou um documento — uma política de troca, um manual, um contrato — clicava em
  "Editar conteúdo" no cartão dele e caía num editor de pergunta e resposta EM BRANCO, como se
  o material tivesse sido cadastrado vazio. O botão agora nasce do tipo do material: documento
  não guarda pergunta e resposta, então não oferece esse editor. O que ele continua oferecendo
  é preparar de novo, ver o que o agente aprendeu e arquivar.

- **Importar a planilha não perde mais o produto de nome longo** Quando a planilha não trazia a coluna de código, o nome do produto virava o código
  dele, cortado em 60 caracteres. Nome de importado passa disso e difere no fim — 100 ml
  e 200 ml, 128 e 256 GB —, então dois produtos diferentes chegavam com o MESMO código: a
  segunda linha era recusada como "código repetido na planilha", citando um código que
  não existe na planilha, e o produto não entrava no catálogo. Agora o corte leva junto
  uma assinatura curta do nome inteiro, o que mantém os 60 caracteres, continua
  distinguindo, e a reimportação continua atualizando em vez de duplicar.

  O corte também acontecia antes de colapsar os espaços, e um código terminado em espaço
  é uma identidade diferente da que a tela grava: editar esse produto pela tela mudava o
  código dele, e a importação seguinte criava uma segunda linha do mesmo produto. Isso
  acabou junto.

  Se o seu catálogo já tem produto de nome muito longo que entrou pela planilha, o código
  dele passa a terminar com essa assinatura. A próxima importação da mesma planilha cria
  uma linha nova ao lado da antiga, a de código cortado — a antiga pode ser apagada pela
  tela do catálogo. Nada a fazer antes de atualizar.

  Crédito: @webtecnica.

- **A tela de criar agente e alguns avisos de IA voltaram a português mesmo com o idioma em espanhol** O guarda de i18n (`tests/unit/i18n-espanhol-cobre-a-tela.test.ts`) varre o AST das telas
  atrás de prosa em português fora de `t()`, mas não alcança texto que mora fora da tela — em
  constantes importadas de `lib/`. Quatro pontos escapavam por essa lacuna:

  - Os pacotes de capacidade (Atender e responder, Vender e mover o funil, Não perder o
    cliente, Passar para um humano, Organizar a operação, Aprender e evoluir) na tela de criar
    ou editar agente, e o texto de cada um.
  - O prompt padrão de um agente novo — que também é o `system_prompt` de verdade se ninguém
    editar, por isso em espanhol ele já instrui a IA a responder em espanhol, não em pt-BR.
  - Os seis avisos de erro do cadastro da chave de inteligência artificial (onboarding).
  - No construtor de fluxo de resposta correspondida, duas opções ("Se a informação já
    existir" e as três alternativas dela) que a mesma tela de classificação já traduzia
    corretamente — só esta ficou para trás.

  Corrigido envolvendo cada ponto em `t()`/`useT()` no local de exibição (mesma convenção do
  resto do produto) e completando o dicionário. Nenhum comportamento muda para quem usa
  português.

- **O atendimento para de se desligar sozinho 15 minutos depois de ser ligado** Em Equipe › Atendimento, ligar a chave de um atendente durava
  **cerca de quinze minutos**. Passado esse tempo, o sistema desligava a chave
  sozinho e nada a religava — a pessoa aparecia como offline, deixava de receber conversas novas e
  sumia dos horários oferecidos na Agenda, sem ter feito nada. Quem percebia
  religava, e quinze minutos depois acontecia de novo.

  A causa: uma rotina automática desligava quem não desse "sinal de vida", e esse
  sinal **nunca foi implementado em lugar nenhum do sistema**. Como ninguém o
  emitia, todo atendente era considerado ausente logo depois de se declarar
  disponível — em toda instalação, sempre.

  A rotina foi removida, e a disponibilidade passou a ser calculada na hora:

  - chave **desligada** → indisponível, e ninguém religa por você
  - chave **ligada, sem jornada publicada** → disponível 24 horas por dia
  - chave **ligada, com jornada publicada** → disponível dentro dela, indisponível
    fora — e **volta sozinho** no início do próximo horário

  Essa última linha é a que não existia: a jornada só sabia restringir, nunca
  reativar. Agora a chave é a sua decisão ("eu atendo") e a jornada diz quando —
  sem ninguém precisar ligar nada todo dia.

  A coluna "Status" da tela passa a mostrar três estados em vez de dois:
  **De plantão**, **Fora do horário** e **Desligado**. Antes, quem estava com a chave
  ligada às 22h aparecia igual a quem tinha desligado — e ia procurar defeito onde
  só havia uma jornada que terminou.

  Você não precisa fazer nada para adotar. Se alguém da sua equipe estava
  aparecendo como offline sem explicação, volta ao normal nesta versão.

  Um detalhe que vale conferir na sua equipe: quem fica com a chave ligada e **sem jornada publicada** passa a contar como disponível 24 horas por dia, porque não há horário que o limite. Se não for isso que você quer para alguém, publique a jornada da pessoa em Equipe › Atendimento.

## [1.29.0] — 2026-09-16

### Adicionado

- **O "Novo Lead" do funil passa a escolher o contato** Pelo funil, o "Novo Lead" pedia título, etapa, valor e tags, mas não tinha onde pôr a pessoa: o negócio nascia sem contato, sem telefone e sem ligação com a base de contatos. Quem cadastrava pelo quadro ficava com um card que o WhatsApp não consegue responder e que as automações não conseguem casar com ninguém. A importação de planilha já fazia o certo — procura o contato pelo telefone, reaproveita e cria quando falta —, e as duas telas davam resultados diferentes para a mesma coisa.

  Agora o diálogo abre com um campo **Contato** no topo: procure pelo nome ou pelo telefone, escolha da base ou crie na hora, sem sair da tela. Escolher alguém com o título ainda vazio preenche o título com o nome do contato.

  O contato continua **opcional**: quem abre o card no meio da ligação e completa depois segue conseguindo. Sem contato escolhido, a tela diz o que o lead perde — não recebe WhatsApp nem entra nas automações. Aberto pelo Inbox, que já sabe de quem é a conversa, nada muda.

  Leads sem contato criados antes desta versão continuam como estão; vinculá-los pela tela é a próxima fatia da #852. Crédito: @rafaelbatistazz.

- **A tela de Contatos passa a filtrar quem veio de anúncio** A lista de Contatos oferecia filtrar por Manual, WhatsApp, Nuvemshop e Importado (CSV). Quem chegou por um clique em anúncio — do Meta ou do Google — ficava gravado com essa origem no sistema e não aparecia em filtro nenhum: para encontrá-lo era preciso abrir contato por contato. Agora as duas origens de anúncio estão na mesma lista de filtros, em português e em espanhol.

- **Dá para digitar o identificador do modelo quando o provedor não tem catálogo** Na tela do agente, o campo Modelo só oferecia uma lista. Quando o provedor escolhido não devolve catálogo — é o caso de quem usa um serviço compatível, um gateway próprio ou um modelo que acabou de sair —, a lista aparecia vazia e não havia como seguir: o agente ficava sem modelo, mesmo com a chave certa cadastrada. Agora, quando não há catálogo para aquele provedor, o campo vira um campo de digitação e aceita o identificador do modelo exatamente como o serviço o nomeia. Com catálogo, nada muda: a lista continua sendo a lista.

- **Áudio pode ser transcrito em outro serviço compatível, sem trocar a chave da conversa** Quem quiser transcrever áudio num serviço diferente do padrão — Groq, um Whisper próprio, qualquer endereço com o mesmo formato de transcrição da OpenAI — agora preenche `TRANSCRIPTION_API_KEY` no `.env`, e opcionalmente `TRANSCRIPTION_BASE_URL` (o endereço do serviço) e `TRANSCRIPTION_MODEL` (o modelo de transcrição). A chave vale só para a transcrição: a conversa com o cliente e a leitura de imagem continuam usando o provedor que já está configurado. Sem essas variáveis, nada muda — a transcrição segue usando a chave da OpenAI, e se ela também não existir, o comportamento é o de hoje, com o aviso na Central e a orientação para cadastrar a chave.

### Corrigido

- **Um aviso de atualização antiga que falhou não trava mais o botão de atualizar** Quando uma atualização feita pela tela falhava e o sistema voltava sozinho para
  a versão anterior, a tela de Atualização passava a mostrar "A atualização para a
  versão … não deu certo", sem o botão de atualizar. Se depois alguém atualizasse
  por outro caminho (o `update.sh` no terminal, por exemplo), o sistema subia
  normalmente, mas o aviso antigo continuava ali. Quando saía uma versão nova, a
  tela mostrava de novo a falha de dias atrás e não oferecia o botão, e o único
  jeito de sair desse aviso era justamente clicar nele. Isso foi medido numa
  instalação real: uma falha de 13/09 impedia atualizar para a 1.27.2 pela tela em
  15/09, com a 1.23.0 já no ar desde 14/09.

  Agora, quando o servidor informa uma versão diferente das duas envolvidas na
  tentativa que falhou, a tela entende que a falha foi superada e volta a oferecer
  a atualização normalmente. Uma falha que ainda é o estado atual do servidor
  continua sendo mostrada como antes, com o comando para voltar.

- **Automação com condição de tag passa a funcionar quando a caixa difere** Numa automação, a condição sobre tags só disparava quando o texto digitado era idêntico à tag, maiúsculas incluídas: a regra escrita para "Google" não rodava para a tag "google", que é exatamente como o Inbox grava toda tag de contato. A regra existia, aparecia ativa na tela e nunca acontecia. Agora a condição compara a tag inteira sem diferenciar maiúsculas — "Google" pega "google" e continua não pegando "Google Ads", que é outra tag. Nada que funcionava antes deixa de funcionar, e nenhuma regra passa a alcançar quem não alcançava. Na tela de regras, o operador desses campos passa a se chamar "tem a tag", que é o que ele faz.

- **Automação por tag do contato deixa de criar lead repetido** Uma regra com gatilho "quando um contato ganhar uma tag" e ação "criar/mover lead no funil" criava um negócio novo toda vez que rodava, mesmo quando o contato já tinha um negócio aberto naquele funil — o contato acabava com vários leads iguais. E as ações seguintes da mesma regra, como "atribuir a um atendente", ficavam sem lead para agir, então a execução aparecia como "Parcial" na aba Atividade. Agora a automação move o negócio que o contato já tem no funil de destino, cria só quando não existe nenhum, e as ações seguintes passam a agir sobre esse lead. Leads criados em duplicidade antes desta versão continuam onde estão. Uma consequência que vale saber: numa regra assim, a ação "adicionar tag" que vier depois passa a etiquetar o NEGÓCIO, não mais o contato — é o efeito de as ações seguintes enxergarem o lead. Crédito: @rafaelbatistazz.

- **Contato que veio de anúncio da Meta pelo número oficial passa a ter a origem do anúncio** Quem clicava num anúncio "Clique para o WhatsApp" e caía num número conectado pela API oficial da Meta ficava com a origem "whatsapp", como se tivesse escrito por conta própria. O anúncio de onde a pessoa veio não era gravado, e a venda desse contato não podia ser devolvida à Meta como conversão. Agora a origem passa a ser o anúncio da Meta, com o clique e o título do anúncio, como o canal intermediado já fazia. Vale para os cliques a partir desta versão: a Meta só envia esses dados na primeira mensagem, então os contatos que já entraram continuam como estão. Crédito: @rafaelbatistazz.

- **O CI volta a medir a instalação em PostgreSQL 17, além do 15** Nada muda na sua VPS: nenhuma variável nova, nenhuma migration, nenhuma imagem. O que muda é o que o pipeline mede antes de a release sair — o gate de banco do CI voltou a rodar nas duas majors do PostgreSQL (15 e 17) e passou a exercitar também o `update.sh` sobre um banco COM DADOS, que é o caso da sua instalação e não o de um banco vazio. Crédito: @webtecnica.

- **A spec do inbox em tempo real volta a medir o que conserta o canal, e não só a tela** Nada muda na sua VPS: nenhuma migration, nenhuma variável, nenhuma imagem. O que muda é o que o teste mede. A spec do inbox em tempo real olhava só a saída — o texto na tela, que chega por dois caminhos por causa do `refetchOnWindowFocus` — e por isso ficava verde com o canal de tempo real mudo. Agora ela assere o que trafega no socket (`phx_join` autenticado e o `postgres_changes` com o corpo da mensagem) e reprova quando o conserto do #327 não está no bundle. Crédito: @webtecnica.

- **A hora na linha da Fila passa a ser a do tempo de espera** Na aba Fila a lista ordena por quem espera resposta há mais tempo, mas a hora mostrada à direita de cada linha era a da última mensagem de qualquer lado: responder uma conversa fazia o horário dela pular para agora sem que ela saísse do lugar, e a coluna de horas saía fora de ordem. Agora a hora na Fila é a da última mensagem do cliente — a mesma que ordena a lista e a mesma que a pílula "Aguardando há…" já usava. Nas demais abas nada muda, e a ordem da Fila continua por tempo de espera, agora com teste que a prende. Crédito: @webtecnica.

- **A resposta da IA não aparece mais duplicada depois de o WhatsApp reconectar** Quando o WhatsApp caía e voltava, as respostas da IA que tinham ficado esperando
  eram reenviadas sozinhas — e a mesma frase podia aparecer duas vezes na conversa.
  O reenvio automático era o único caminho que não apagava a cópia criada pelo eco
  do WhatsApp. Agora ele apaga, do mesmo jeito que o envio normal já fazia.

  Quem usa o motor WEBJS tinha um problema pior no mesmo caminho: a mensagem podia
  ficar presa e ser mandada ao cliente de novo a cada minuto. Isso também foi
  corrigido.

- **Mídia recebida volta a usar o endereço do provedor configurado no ponto** Quando um ponto de IA era apontado para um serviço compatível — um endereço que não é o oficial do provedor, como um gateway interno —, o atendimento pelo chat funcionava, mas as imagens que os clientes enviavam continuavam sendo descritas pelo endereço oficial, e falhavam, porque a chave era daquele outro serviço. A leitura de mídia agora pega o endereço cadastrado no mesmo lugar em que o chat pega, então imagem e conversa usam o mesmo provedor. Quem nunca cadastrou endereço próprio não percebe diferença: vale o padrão do provedor, como antes. A transcrição de áudio não era afetada por este caminho.

  Duas recusas passam a existir nesse caminho, e as duas abrem aviso na Central em vez de falharem em silêncio: se o endereço cadastrado apontar para dentro do próprio servidor (endereço local, rede interna do Docker, metadados da nuvem), a imagem e a chave não saem para lá; e se a empresa tiver endereço próprio cadastrado mas estiver usando a chave de IA da instalação, a leitura é recusada com a instrução de cadastrar a chave da empresa — a chave que paga a conta da instalação inteira não viaja para um endereço escolhido por uma das empresas.

- **O worker passa a dizer se o laço do event_log carregou, e a publicação exige isso antes de marcar stable** Nada muda na sua VPS: nenhuma migration, nenhuma variável, nenhum comando. O `/healthz` do worker passa a publicar um campo a mais (`event_log_drain`, com o motivo quando o laço não carregou) e a falha ao carregar o laço deixa de ser um aviso de rotina para ser erro — era o aviso que fazia um drain parado parecer normal, e foi assim que a fila do `event_log` ficou dez dias sem drenar com o worker respondendo saudável. Do lado da publicação, o CI passa a executar as imagens do worker e do scheduler antes de publicá-las: worker que não sobe ou laço que não carrega não vira a versão `stable` de quem self-hospeda. Crédito: @webtecnica.

- **No Inbox, o botão de tags diz que a tag é do contato** No painel lateral do Inbox, o botão que abre as tags do contato dizia apenas "Tag", enquanto logo abaixo, no mesmo painel, fica a seção "Tags da conversa". Os dois lugares guardam tags diferentes, e quem atende não sabia em qual estava mexendo. Agora o botão se chama "Tags do contato". Nada muda no comportamento. Crédito: @rafaelbatistazz.

- **O provisionamento do Supabase lê as chaves em qualquer ordem e não perde mais a senha do banco** Na instalação, o passo que busca as chaves de API do projeto novo lia a resposta
  da Management API por POSIÇÃO: procurava `anon` e, só no que vinha depois dela,
  `api_key`. Quando a API do Supabase passou a devolver `api_key` antes de `name`,
  a leitura passou a voltar vazia e a instalação morria no passo 5 com "Não
  consegui ler anon/service_role" — num projeto que já estava criado e de pé. A
  leitura agora é por objeto, e a ordem dos campos deixou de importar.

  O estrago maior era o outro lado. A senha do banco é gerada no começo e a API
  não a devolve depois, então quem morria no passo 5 ficava com um projeto
  ocupando uma das duas vagas do plano grátis e sem a credencial à mão. A senha
  passa a ser gravada em `.env.supabase-provision` (só leitura pelo dono, 600)
  antes de o projeto ser criado; quando um passo falha, a mensagem diz onde ela
  está; e uma segunda tentativa reaproveita a mesma senha em vez de gerar outra.

## [1.28.0] — 2026-09-16

### Adicionado

- **O CRM pode reconhecer quem já é cliente pela agenda** Nova regra em Configurações › Tipos de agendamento, desligada em toda organização: quando um administrador liga “Clientes pela agenda”, todo contato com horário marcado ganha a etiqueta “cliente” e a data de “Cliente desde” na ficha — a data do primeiro horário que conta — o dia em que se combinou, ou o dia do atendimento quando ele for mais antigo —, nunca uma data futura —, e quem já tinha horário marcado ganha na hora de ligar. Horário cancelado, falta e horário apagado não contam: se não sobrar nenhum, sai a etiqueta que o sistema pôs, e a que a equipe pôs à mão fica. Se alguém da equipe tirar a etiqueta, ela não volta — e a etiqueta que a equipe puser à mão o sistema nunca tira. As automações “Quando um contato ganhar uma tag” disparam uma vez por contato, na primeira vez que o sistema acrescenta a etiqueta: não disparam para quem já era cliente ao ligar, para quem já tinha a etiqueta posta à mão, nem de novo para quem cancela e marca outra vez, nem ao juntar contatos duplicados. Com a regra ligada, a tela de Funis permite marcar um “funil de clientes”, onde abre o negócio de quem já é cliente e volta a escrever. Atualizar não muda nada em organização nenhuma até alguém ligar a regra. Contribuição de @423313 (PR #867).

### Corrigido

- **O nome do compromisso pessoal da agenda do Google deixa de ficar ao alcance dos colegas** Quem conecta a agenda pessoal do Google ao CRM costuma fazer isso só para os horários ocupados contarem na agenda da equipe. A tela nunca mostrou o nome desses compromissos, mas a permissão do banco deixava qualquer pessoa da organização, inclusive com acesso somente leitura, consultá-lo diretamente com o próprio login.

  Na prática, só havia nome para ler em agendas sincronizadas antes da versão 1.17.0. Desde ela, o serviço que sincroniza com o Google guarda só o horário, sem o nome, e apaga o nome que encontra quando atualiza o evento. O que sobra são compromissos gravados antes disso e que a sincronização não voltou a atualizar: os que já passaram, os cancelados, e os de agendas que ela deixou de ler — desmarcadas, removidas da conta do Google, de quem saiu da equipe ou com a conexão caída. Eles ficam até a limpeza automática removê-los, por padrão 90 dias depois de terminarem.

  Agora nenhum login de usuário lê esse nome — nem os colegas, nem a própria pessoa que conectou a agenda, já que nenhuma tela o exibia. Os horários ocupados continuam contando exatamente como antes. Esta versão não apaga os nomes que sobraram: ela fecha a leitura.

  Continua ao alcance de qualquer pessoa da organização o identificador de cada agenda sincronizada — que, na agenda principal do Google, é o e-mail da conta conectada. Dá para fechar isso sem mudar nenhuma tela — limitando a leitura dessas linhas a quem conectou a agenda e a quem gerencia a equipe, que já vê essa conta —, mas isso muda quem enxerga o quê e não entra nesta correção.

## [1.27.3] — 2026-09-15

### Corrigido

- **O áudio da chamada de voz sai e chega, e o painel some quando a ligação acaba** Quem ligava pelo CRM com o sistema aberto em mais de uma aba, ou em mais de um
  computador, ficava com a ligação muda dos dois lados: cada aba abria o próprio
  áudio, o serviço de voz ficava só com a última, e ela podia ser a aba que
  ninguém estava olhando. Agora o áudio abre só na aba onde você clicou em
  "Chamar" ou "Atender", já no clique. As outras abas avisam que o áudio está em
  outra aba e oferecem trazer para ela.

  Consertos que vinham junto:

  - Quando o cliente desligava, o painel da ligação podia continuar na tela, com
    o botão de encerrar ativo. Agora ele confere com o servidor e some sozinho.
  - O aviso de áudio passou a separar "o áudio não abriu" de "o áudio caiu", cada
    um com um botão para tentar de novo.
  - Clicar duas vezes em encerrar deixou de registrar dois encerramentos, e
    encerrar uma ligação que já tinha acabado não registra mais nada.
  - O canal que atualiza a tela em tempo real voltava de uma queda e, pouco
    depois, caía de novo sozinho. Isso afetava também a caixa de entrada.

## [1.27.2] — 2026-09-15

### Corrigido

- **A chamada de voz pelo WhatsApp liga de verdade depois de parear** Quem pareava o número de chamada de voz e clicava em "Chamar" recebia "Não foi
  possível completar a chamada. Tente novamente em instantes." e continuava
  recebendo, mesmo com o número pareado, até alguém reiniciar o serviço de voz. O
  pareamento pedia ao serviço para "re-parear" logo depois de criar a sessão, e
  isso deixava a ligação presa a uma conexão já descartada. Agora o pareamento
  cria a sessão uma vez só, e o código QR chega do mesmo jeito.

  Consertos que vinham no mesmo caminho:

  - Celulares brasileiros que o WhatsApp registrou sem o nono dígito eram
    discados com ele, e o telefone do outro lado nunca tocava: a tela ficava em
    "Chamando…" até desistir. O CRM agora pergunta ao WhatsApp qual é o número
    registrado antes de ligar.
  - A ligação feita pelo CRM era registrada como recebida. A que o cliente não
    atendia virava um aviso de "chamada perdida" na Central, pedindo para ligar
    de volta a quem você acabou de ligar. Agora ela aparece na linha do tempo
    como "Chamada de voz sem resposta", sem aviso.
  - Ao começar a ligação, a tela às vezes mostrava um erro enquanto o telefone
    do outro lado já tocava, e o painel da ligação podia sumir.
  - Desvincular o aparelho pelo celular deixava a tela dizendo "pareado" para
    sempre. Agora ela volta a "não pareado" e dá para parear de novo.
  - Clicar em "Parear" de novo, com o aparelho recém-vinculado e a tela ainda
    desatualizada, podia desconectar o aparelho. Agora o CRM confere com o
    serviço de voz antes de apagar qualquer coisa.
  - Desconectar o número quando o serviço de voz já tinha perdido a sessão dava
    erro sem fim. Agora desconecta.
  - O código QR que vencia continuava na tela sem funcionar. Agora a tela avisa
    que venceu e libera o botão para gerar outro.

## [1.27.1] — 2026-09-15

### Corrigido

- **O dia bloqueado também vale para o horário da noite** Em agendas com fuso diferente de UTC — no Brasil, os horários da noite —, a folga ou o feriado cadastrado para um dia não barrava o horário perto da virada: a lista de horários livres o oferecia, e a IA conseguia marcá-lo. As exceções de data passam a ser buscadas pelo dia local da jornada, e não pelo dia UTC do horário pedido — o mesmo dia que a lista de horários pergunta. A tela, a IA e a conferência da marcação feita pela IA usam a mesma leitura, então mudam juntas. O encaixe que uma pessoa marca fora da lista continua dispensando a exceção de data, como antes.

- **A ocupação do Google Agenda vale para quem marca na agenda de outra pessoa** Um Atendente que marca na agenda de outra pessoa passa a conferir a ocupação contra o Google Agenda dela, e não só contra os compromissos do sistema. Antes, a conexão de Google do dono não era visível para o Atendente, e com ela sumiam os compromissos pessoais do dono: a lista de horários livres os oferecia e a marcação era aceita por cima deles, tanto no horário da lista quanto no encaixe fora dela. A tela e a recusa dizem só ocupado ou livre; para conferir, o sistema lê o início e o fim de cada compromisso do Google de quem atende, nunca o título ou o conteúdo do evento. A grade da agenda ainda não desenha esses compromissos para o Atendente; quando ele escolhe um desses horários, a recusa avisa que o horário já está ocupado na agenda de quem atende.

## [1.27.0] — 2026-09-15

### Adicionado

- **Processamento que para de tentar agora aparece na Central de avisos** Quando um processamento em segundo plano falha cinco vezes e o sistema desiste dele — ler uma foto ou um áudio que o cliente mandou, rodar uma automação, preparar um material da base de conhecimento, ou fazer a IA responder uma mensagem de cliente —, a Central de avisos passa a receber um alerta crítico com o tipo do processamento e o motivo da falha. Antes isso acontecia em silêncio: o efeito não ocorria e nada indicava o problema em nenhuma tela. Quando o que não aconteceu foi a resposta da IA, o aviso tem título próprio ("A IA deixou de responder uma mensagem de cliente") e orienta a responder pelo Inbox. Para uma pane não inundar a Central, cada organização tem no máximo dois desses avisos abertos por vez — um para a IA que deixou de responder e um para os demais processamentos —, e um não esconde o outro: o aviso aberto de uma foto que não pôde ser lida não impede o da IA de aparecer. Depois de corrigir a causa, marque o aviso como resolvido para voltar a ser avisado.

### Alterado

- **Três índices redundantes saem do banco** O banco mantinha três índices cujo trabalho já era feito por outro índice da mesma tabela. Eles cobravam o preço em toda gravação e ocupavam espaço em disco. Foram removidos na atualização. As buscas que os usavam continuam atendidas por índice — o maior, da mesma tabela — e nenhuma proteção contra duplicidade foi perdida.

### Corrigido

- **Automações da Agenda voltam a disparar quando alguém marca ou confirma pela tela** Quando uma pessoa da equipe marcava, confirmava, remarcava ou cancelava um compromisso pela tela da Agenda, o compromisso era gravado normalmente, mas as automações ligadas a esses momentos — por exemplo "quando um agendamento for confirmado, avise o cliente" — não rodavam. O aviso para as regras era recusado pelo banco sem nada aparecer na tela. Agora ele é registrado pelo mesmo caminho que o resto do sistema usa, e as regras da Agenda disparam também para o que é feito pela equipe. Os compromissos marcados pelo assistente de IA não eram afetados.

- **O registro de auditoria não pode mais ser alterado nem apagado pela chave de serviço** Num projeto Supabase, a tabela de auditoria herdava do próprio Supabase a permissão de alterar, apagar e esvaziar registros — inclusive pela chave de serviço, que ignora as regras de acesso por organização. Na prática, quem tivesse essa chave conseguia apagar ou reescrever um registro escolhido da auditoria. Essas permissões foram removidas: a auditoria agora só recebe registros novos e é lida. A limpeza legítima, que apaga apenas registros mais antigos que o prazo de retenção configurado, continua funcionando como antes.

- **A falha ao atualizar a conversa depois de uma mensagem passa a ficar registrada nos três canais** Quando uma mensagem é gravada e a atualização da conversa falha logo em seguida, a mensagem existe, mas a conversa não sobe na lista do Inbox e, no canal oficial, a janela de resposta de 24 horas não abre. No canal oficial essa falha não era registrada em lugar nenhum; no canal intermediado ficava só no log do servidor, que se perde quando ele reinicia. Agora os três canais gravam a ocorrência no registro de eventos do banco, com a conversa, o sentido da mensagem e o motivo. Nenhuma tela mostra esse registro ainda: ele serve para quem investiga uma conversa que ficou para trás. O texto da mensagem do cliente não é copiado para ele.

- **Foto ou áudio que o provedor de IA recusou passa a abrir aviso na Central** O aviso "O agente não conseguiu ler uma foto ou áudio que o cliente enviou" já aparecia na Central quando o modelo escolhido não enxerga imagens, quando o provedor não está disponível nesta instalação ou quando falta a chave para transcrever áudio. Quando a falha vinha da própria chamada ao provedor — chave recusada, modelo que a conta não pode usar, tempo esgotado — ou do download do arquivo, o sistema tentava cinco vezes e desistia sem avisar ninguém. Agora essa desistência abre o mesmo aviso, com a frase de erro do provedor, que diferencia chave errada de modelo não liberado. No mesmo momento a Central recebe também o aviso de processamento que parou de tentar, se não houver um desses já aberto; numa pane, fica no máximo um de cada aberto por organização. Esses avisos não escondem o de que a IA deixou de responder um cliente, que abre por conta própria.

## [1.26.0] — 2026-09-15

### Adicionado

- **Quem opera a agenda agora pode confirmar um pedido de horário pela tela** Na agenda, a aba "Aguardando confirmação" e o painel de detalhe do compromisso ganharam o botão Confirmar. Em negócios que exigem aprovação de cada horário, o pedido que o assistente reservou só virava compromisso se o cliente respondesse no WhatsApp — caso contrário o prazo vencia e a reserva era cancelada automaticamente. Agora a decisão pode ser tomada por quem atende, com um clique.

- **O App da Meta passa a ser cadastrado pela tela de administração, sem editar o servidor** Para receber mensagens pelo número oficial da Meta, era preciso abrir o arquivo de configuração do servidor e escrever lá a chave secreta do aplicativo e um código de confirmação inventado por quem instalou.

  Agora quem administra a instalação faz isso em **Admin › API Oficial (Meta)**: cola a chave secreta do aplicativo e o sistema gera sozinho o token de verificação, mostrado uma única vez, pronto para copiar para o painel da Meta. A chave fica guardada cifrada e nunca volta a aparecer. Se o token se perder, dá para gerar outro na mesma tela — ela avisa antes que o novo precisa ser colado na Meta.

  A tela de Conexões e o primeiro acesso passam a apontar para esse lugar, em vez de mandar configurar o servidor.

  Você não precisa fazer nada. Quem já tem a chave e o token no arquivo de configuração continua funcionando como está: o arquivo segue valendo como reserva, e só deixa de ser usado quando alguém salvar pela tela.

  A guarda da credencial na instalação é contribuição de @webtecnica.

- **A agenda aceita encaixe fora da grade quando quem marca é da equipe** O sistema oferece horários numa grade fixa: a partir do começo de cada faixa do
  expediente, de duração em duração. Isso vale para o que o assistente oferece ao
  cliente — mas quem atende precisa poder marcar o que combinou por fora dela: o
  cliente que só pode 10:30, o encaixe, o atendimento que começa mais cedo.

  Antes, o servidor recusava todo horário fora da grade, viesse de quem viesse, e a
  saída era mudar o horário do cliente para caber numa régua interna.

  Agora, quando quem marca é **uma pessoa da equipe logada no sistema**, o servidor
  aceita horário fora da grade, até fora do expediente, desde que o responsável já
  tenha publicado seus horários de atendimento.

  Na tela, isso fica em **Agenda › Novo agendamento**: depois de escolher o dia, abaixo
  dos horários dele aparece **"Outro horário"**. A pessoa digita a hora e segue para a
  mesma confirmação de sempre. O dia sem nenhum horário publicado (um domingo, por
  exemplo) também pode ser escolhido — de hoje em diante, nos meses que o calendário
  do painel deixa abrir —, e ali o campo de hora já abre direto. A hora digitada vale
  no fuso que o painel mostra ("Horários no fuso …"). **Remarcar**, na lista de
  compromissos, abre o mesmo painel e tem a mesma opção.

  "Outro horário" não aparece para quem tem o papel **Somente leitura**, que não pode
  marcar, nem enquanto o responsável não publicou seus horários. Clicar num horário
  vazio da grade e arrastar um compromisso continuam oferecendo só os horários da
  grade.

  O assistente e as integrações por token não ganham o encaixe: para eles o horário
  continua tendo de ser um da grade do expediente, respeitando a antecedência mínima
  e a janela de reserva do tipo.

  Para os dois, o sistema recusa marcar em cima de outro agendamento do mesmo
  responsável (cancelado ou falta não contam), ou de um evento do Google Agenda dele
  numa agenda marcada como "Conta como ocupado" (evento marcado como "Disponível" no
  Google não conta). Quando a recusa acontece pelo painel, o motivo aparece logo acima
  do botão Confirmar, o painel continua aberto e, no encaixe, a hora digitada continua
  no campo. A conferência do Google tem dois limites.

  O primeiro: ela só conhece o que a sincronização já trouxe, que vai de um dia atrás
  até cerca de 90 dias à frente. Marcar depois desse período, ou em cima de um evento
  criado no Google e ainda não sincronizado, passa. Para períodos fora da
  sincronização, a tela de horários avisa "Ocupação do Google ainda não verificada
  neste período."

  O segundo: uma pessoa com papel de Atendente, marcando na agenda de outra pessoa,
  não enxerga o Google Agenda dela, e a marcação passa. O próprio responsável,
  gerentes e administradores enxergam.

### Alterado

- **A versão da Graph API passa a morar num lugar só** A versão da Graph API com que a instalação fala (hoje `v22.0`) deixa de estar copiada à mão em dez arquivos de produção e passa a viver num só, com uma catraca que reprova a suíte se alguém escrever a versão à mão em qualquer outro arquivo. Nada muda para quem opera: a instalação continua falando `v22.0`, e `META_GRAPH_VERSION` continua mandando quando existe — inclusive quando ela está preenchida com espaço ou vazia, que antes virava URL sem versão. O que muda é o dia do bump: subir de versão passa a ser uma edição deliberada num arquivo, em vez de dez edições com uma esquecível.

  Crédito: @webtecnica.

### Corrigido

- **Sincronizar modelos e enviar modelo usam a credencial salva na tela do canal** O envio de texto do canal oficial já resolvia a credencial da conexão (sessão primeiro, ambiente como reserva). O caminho do MODELO não: tanto o POST de `/api/v1/channels/templates` quanto o envio de modelo liam `META_SYSTEM_USER_TOKEN` e `META_PHONE_NUMBER_ID` do `.env`. Numa instalação que conectou o número pela tela, "Sincronizar modelos" respondia **400 `missing_meta_token`** para quem tinha a credencial salva e visível na própria tela, e o segundo número oficial da instalação não sincronizava nem enviava um modelo — logo o modelo, que é o que a janela fechada exige.

  Agora os dois caminhos resolvem pela sessão, com o ambiente só como reserva, pela mesma porta que o resto do canal usa. A ordem dos desfechos não muda: sem canal oficial a resposta continua `no_meta_channel`, e sem credencial nenhuma (nem na sessão, nem no ambiente) continua `missing_meta_token` e o envio segue o desfecho de "canal não conectado" (`meta_not_configured`, recuperável) em vez de virar falha.

  Nada muda para quem só tem o ambiente: a instalação continua sincronizando e enviando pelo `.env` como antes.

- **O botão Confirmar do painel de marcação volta a aparecer em telas de notebook** Em telas de notebook comuns, o painel de **Agenda › Novo agendamento** (e o de
  **Remarcar**) cortava a parte de baixo sem mostrar barra de rolagem. Depois de
  escolher o horário, o botão **Confirmar** ficava fora da área visível: inteiro
  escondido em 1280×800 e 1366×768, e cortado ao meio em 1440×900. Não havia como
  clicar nele com o mouse.

  Agora a coluna do calendário rola por conta própria quando não cabe, e escolher um
  horário leva a confirmação até a vista. O contexto à esquerda e a lista de horários
  à direita ficam parados, e em telas grandes e no celular nada muda.

- **Cadastrar um contato com telefone já usado explica o motivo, em vez de "Erro interno"** Criar pela tela um contato cujo telefone já pertencia a outro contato da mesma organização
  terminava num aviso de "Erro interno. Tente de novo em instantes." — e tentar de novo dava o
  mesmo erro, porque não havia nada de errado com o servidor: o telefone já estava em uso.

  Agora o aviso diz o que aconteceu: "Já existe um contato com este telefone." (em espanhol,
  "Ya existe un contacto con este teléfono."). O cadastro continua recusado, como antes; o que
  muda é a explicação.

  Por baixo, a resposta de `POST /api/v1/contacts` passou de 500 para 409, com o código
  `contact_exists` e o id do contato que já usa o telefone em `details.contact_id`. Por
  enquanto nenhuma tela usa esse id — ela só mostra a frase —, e essa rota aceita apenas a
  sessão de quem está logado, não token de integração. O e-mail e o CPF também não podem se
  repetir nessa tabela, e o 409 só sai quando já existe um contato ativo com aquele telefone:
  qualquer outra recusa continua como antes.

  Você não precisa fazer nada.

  Achado e corrigido por @webtecnica.

## [1.25.1] — 2026-09-15

### Corrigido

- **A agenda para de chamar de falha do servidor o erro de quem chamou errado** A listagem da agenda respondia "erro do servidor" para toda recusa que não fosse
  "falta um recorte". O caso que apareceu na prática é o id de um CONTATO enviado
  no lugar do id de um negócio — a mesma troca que a #509 mediu. A consulta era
  recusada corretamente, mas a resposta dizia que o problema era do servidor: a
  tela tratava como falha nossa, e o monitoramento de erros contava como incidente
  uma requisição que só estava com o parâmetro trocado.

  Agora essa recusa sai como erro de quem chamou, com um código próprio que diz que
  o id mandado não é um negócio do funil e que a correção é usar o do contato. O
  "erro do servidor" fica reservado para o que é falha de verdade, com teste que
  atravessa a rota para separar os dois.

  Você não precisa fazer nada.

  Achado e corrigido por @webtecnica.

- **Atualizar o CRM deixa de desligar os lembretes** Toda atualização desligava o lembrete de todos os tipos de agendamento em que
  alguém o tinha ligado. Sem erro e sem aviso: a tela mostrava o controle
  desmarcado como se ninguém o tivesse marcado, e o cliente deixava de receber o
  aviso do compromisso.

  A correção de histórico que fazia isso era certa quando foi escrita, numa época
  em que nada lia esse campo — só que ela voltava a ser aplicada a cada
  atualização, e o disparador nasceu no meio do caminho. Agora ela roda uma vez
  por banco e para de reescrever a sua escolha.

  **Se você já usou lembretes, confira se continuam ligados** em Configurações ›
  Agenda, no campo "Avisar o cliente antes do compromisso". Uma atualização
  anterior pode tê-los desligado, e esta versão não religa sozinha: religar por
  conta própria mandaria mensagem para clientes de quem desligou de propósito.

- **A IA deixa de afirmar o tamanho de um catálogo que não mediu** Quando a varredura do catálogo era cortada e a loja não informava o total, a resposta ao
  cliente saía com o número `null` no meio da frase — o agente dizia "o catálogo desta loja
  tem null". Era uma afirmação sobre um tamanho que ninguém mediu, justamente no lugar onde a
  regra é declarar a dúvida.

  O mesmo valia para a lista vazia: "não encontrei" podia ser ouvido como "a loja não tem",
  quando o que houve foi uma varredura que não chegou ao fim. Lista vazia só é ausência quando
  a varredura terminou.

  Agora o tamanho medido continua sendo dito — é ele que explica o corte a quem opera — e o que
  não foi medido é dito como desconhecido. Nada muda no que o operador precisa fazer: as mesmas
  ferramentas respondem, e a regra de não afirmar ausência sem varredura completa já valia.

- **Três mensagens seguidas deixam de virar três negócios** Quando alguém escrevia várias mensagens em sequência — "oi", "tudo bem?",
  "queria marcar" —, cada uma podia abrir um negócio novo no funil. O mesmo
  cliente aparecia duas ou três vezes, tudo no mesmo minuto, e quem organiza a
  fila tinha que limpar à mão.

  Agora a entrada é serializada por cliente: a segunda mensagem encontra o card
  que a primeira criou, em vez de criar outro.

  Continua possível ter mais de um negócio aberto para o mesmo cliente quando é
  você quem cria — o que mudou vale só para o card que o sistema abre sozinho.

- **Integração com token de servidor volta a conseguir escrever** Um token de servidor sem escopo de agente era tratado como se fosse uma pessoa
  logada, e o sistema tentava anotar o token como "quem fez". O banco recusava,
  porque token não é gente — então mandar mensagem ou marcar compromisso por
  token respondia **erro interno**, sem pista do motivo.

  Agora o token é reconhecido como integração, e essas escritas voltam a
  funcionar. Se você tem um sistema ligado por token, três coisas passam a valer
  para ele junto com isso:

  **O envio por token respeita o modo de teste do canal.** Enquanto o número
  estiver em teste, só os números da lista de teste recebem; para os outros a
  mensagem fica como falha, com o motivo "modo de teste do canal". É a mesma
  regra que já valia para a IA e para as automações. Para liberar, abra
  "Configurar acesso da IA" no número, em Conexões, e deixe-o como "IA aberta ao
  público".

  **Comparecimento e falta continuam sendo registrados pela equipe.** Por token, a
  API recusa com o pedido de confirmação humana na Agenda, em vez de devolver um
  erro genérico.

  **Mensagem enviada por token não pausa a IA** na conversa, ao contrário da
  resposta de um atendente pela tela.

  Token de agente de IA nunca foi afetado, e continua igual.

## [1.25.0] — 2026-09-15

### Adicionado

- **O aniversário do contato pode disparar uma automação** A data de nascimento já aparecia na ficha do contato e não acionava nada: para
  parabenizar alguém era preciso descobrir sozinho quem fazia aniversário.

  Em Automações, o gatilho "No aniversário de um contato" já pode ser escolhido, e
  a ação de mandar WhatsApp é a mesma das outras regras. A mensagem sai às 9h no
  fuso da organização, uma vez por pessoa, e só para quem configurou a regra.

- **A instalação pode aceitar só quem foi convidado** Em **Admin › Cadastro** há um interruptor novo: **cadastro apenas por convite**. Ligado, `/signup` deixa de aceitar quem chega sem convite — e quem chega com um convite válido entra igual.

  **Nada muda para quem não ligar.** O padrão é o comportamento de sempre: qualquer pessoa cria conta e abre a própria empresa. Instalações que já existem não precisam fazer nada.

  **Por que isto é do produto, e não do proxy.** Fechar `/signup` no nginx era a única saída até aqui, e ela erra por construção: proxy não sabe o que é um convite. Medido numa instalação real em 2026-09-10 — a regra que bloqueava `/signup` bloqueou junto o `/signup?invite=…`, ou seja, exatamente quem deveria passar, e o convidado ficou sem conseguir entrar.

  **A recusa tem tela.** Quem abre o cadastro sem convite numa instalação fechada vê uma página com a marca e o idioma da instalação, explicando que o acesso é por convite e oferecendo o login — não um `403 Forbidden` cru do servidor.

  **Fecha nas quatro portas, não só na tela.** A tela é adulterável e a server action é chamável direto, então a recusa acontece também em `signUp()`, em `/auth/confirm` (que é quem provisiona a organização, e pega inclusive conta nascida fora da tela) e na recuperação de organização. Uma porta só seria outro capacho.

  **Se o banco parar de responder, a instalação fechada continua fechada.** A leitura guarda o último valor conhecido em vez de cair no padrão — senão um soluço do banco reabriria o cadastro sem ninguém ver. E instalação que ainda não aplicou esta versão do schema continua aberta, como sempre esteve.

- **Automação externa agora consegue abrir a primeira conversa com um cliente novo** Até aqui, uma automação de prospecção (por exemplo, um fluxo que acabou de captar um lead) não
  tinha como abrir a primeira conversa com esse cliente pela chave de integração: só dava para
  mandar mensagem numa conversa que já existia. Agora existe uma nova capacidade de integração
  ("Iniciar conversa com cliente novo e enviar mensagem") que cadastra o cliente se precisar, abre
  a conversa no número de WhatsApp escolhido — o próprio fluxo decide qual, em vez de o sistema
  escolher sozinho — e manda a primeira mensagem. Crédito: @hamiltonviana.

- **O lembrete de compromisso pode avisar mais de uma vez** Um tipo de agendamento tinha um lembrete só. Quem queria avisar o cliente com um
  dia de antecedência **e de novo poucas horas antes** não tinha como: ligar o
  segundo aviso exigiria apagar o primeiro.

  Em Configurações › Agenda, cada tipo ganhou o campo "E de novo, quantos minutos
  antes", que aceita até três avisos adicionais. Vazio é o comportamento de
  sempre, um lembrete só — nada muda para quem não mexer no campo.

### Corrigido

- **O acompanhamento que já encerrou deixa de derrubar o banco** O banco da instalação podia ir a 100% de processador sem ninguém usando o produto. A causa era um acompanhamento (follow-up) que já tinha acabado: o sistema tentava atualizá-lo, o banco recusava, e o recuso era do tipo que o próprio banco pede "tente de novo". Ele tentava de novo — milhares de vezes por minuto — e o processador não saía do teto.

  Isso não muda tela, fluxo nem configuração. Na próxima atualização o recuso deixa de pedir retry, e o banco volta a respirar.

  Nada para fazer na VPS além de atualizar quando o aviso aparecer.

- **O primeiro pareamento de chamada de voz recebe o código QR** Com o serviço de voz configurado, a tela prepara a sessão antes de abrir a conexão de eventos e pedir o QR. A conexão do pareamento e a ponte que acompanha as chamadas passam a enviar a credencial já usada nas demais operações. Falhas ao receber o código aparecem na tela e permitem tentar novamente.

## [1.24.0] — 2026-09-14

### Adicionado

- **Você passa a ver, por cliente, qual agente está publicado** Se você administra a instalação, agora dá para saber se cada cliente está sendo atendido sem abrir cliente por cliente: a tela de Uso ganhou a coluna com o agente publicado (e o mesmo campo no CSV), e cada cliente ganhou a aba **Agente**, com a versão que o motor executa, o provedor e o modelo. A leitura fica registrada na auditoria com o seu usuário e a organização visitada. Nada precisa ser feito na VPS. Crédito: @jostoz.

### Corrigido

- **O agente para de dizer que a mensagem veio vazia quando ela tem texto** Quando chegava um áudio ou uma foto sem legenda, o agente lia a coluna crua da
  mensagem e recebia o corpo vazio — mesmo com a transcrição já gravada e o texto
  à vista na tela da conversa. Com isso ele respondia ao cliente dizendo que a
  mensagem tinha vindo em branco, e a trava que impede exatamente essa frase
  ficava desarmada, porque aos olhos dele não havia texto nenhum. Agora a
  mensagem que acorda o agente é lida pela mesma função que monta o histórico da
  conversa: com texto, com transcrição ou com o marcador da mídia, ele nunca mais
  anuncia vazio.

  Achado e corrigido por @webtecnica.

- **O hub de IA respeita o idioma escolhido** Ao abrir a área de IA em espanhol, títulos, seções e descrições agora acompanham o idioma escolhido em vez de aparecerem em português. Crédito: @alexneverland.

- **Grafo corrompido deixa de passar no schema** O schema do fluxo validava cada nó e cada aresta isoladamente, então um grafo corrompido passava no salvamento: aresta apontando para nó que não existe mais (o estrago que o editor produz ao excluir um nó), dois nós com o mesmo id e duas arestas com o mesmo id. O `flowGraphSchema` agora tem uma catraca de integridade que rejeita os três casos com mensagem explícita dizendo o id a corrigir — `aresta "e-3" aponta para nó inexistente: "no-9"`, `id de nó repetido: "no-1"`, `id de aresta repetido: "e-2"`.

  Esses grafos só quebravam longe do defeito: no meio de um disparo, quando uma aresta não resolvia para nó nenhum. Como salvar o rascunho e carregar a versão usam a mesma porta, o erro passa a aparecer na hora de salvar, com o id na mensagem, em vez de virar um caso de suporte.

  Quem já tem rascunho corrompido passa a ver o erro ao abrir e salvar o fluxo e precisa corrigir a aresta — não há migração automática, decisão registrada na issue #699. Grafo íntegro e campo desconhecido seguem como antes, com controle nos testes.

- **Material .txt e .md salvo no Windows entra na base de conhecimento sem mojibake** Arquivo de texto salvo no Bloco de Notas — que grava em cp1252 (ANSI) por padrão, e é assim que quem monta a base de conhecimento no Windows escreve os `.txt` e `.md` — entrava no conhecimento do agente com cada acento virando U+FFFD — "Ação" entrava como "A��o". Não dava erro, não dava aviso: o material aparecia como pronto na tela, o índice era construído, e o agente passava a citar o texto corrompido para o cliente.

  Agora a leitura dos bytes usa a mesma decisão de codificação que a importação de planilhas já usava (lê como UTF-8 e só troca para windows-1252 quando o arquivo prova não ser UTF-8), e material que não é texto — um `.xlsx` renomeado para `.md`, ou um `.txt` salvo como "Unicode" (UTF-16) — é recusado no envio com uma frase dizendo o que fazer, em vez de entrar como lixo. Material que já era UTF-8 entra exatamente como antes.

- **O canal não volta sozinho para o modo de teste depois de aberto ao público** O modo de acesso da IA de um canal mora em três chaves de metadata: uma diz se o
  canal está aberto, em allowlist por origem ou em lista de testadores; outra diz
  se ele está em pré-go-live. Ao abrir o canal ao público, a segunda chave era
  gravada sempre com o mesmo valor — "em teste" — mesmo quando o canal já não
  estava em teste. Sozinha, a chave errada não mudava nada. Na volta, sim: o script
  que liga o allowlist POR ORIGEM gravava só a primeira chave, então o canal
  reaparecia em modo de teste com a lista de testadores antiga, em vez de atender
  quem tem autorização por origem. A IA parava de responder a quem deveria atender
  sem erro nenhum na tela, e o próprio simulador do script prometia que o contato
  seria atendido.

  Agora as duas chaves andam juntas nas duas pontas: abrir ao público tira o canal
  do teste, e o script escreve o alvo nos dois campos — recusando a gravação se o
  motor continuaria lendo modo de teste. O simulador do script passou a prometer o
  mesmo veredito que o motor executa.

  Canais que hoje estão abertos com a chave velha continuam abertos: ela sai na
  próxima gravação da tela ou do script. Você não precisa fazer nada para adotar.

  Achado e corrigido por @webtecnica.

## [1.23.0] — 2026-09-14

### Adicionado

- **A navegação responde na hora, e a atualização para quando o backup falha** Clicar numa aba do menu deixou de parecer que a tela travou. Uma barra fina
  aparece no topo no instante do clique e acompanha o carregamento, então você
  sabe que o sistema ouviu — antes, entre o clique e a página aparecer não havia
  sinal nenhum, e a reação natural era clicar de novo.

  As telas de dentro do sistema também abrem mais rápido: as consultas que toda
  página precisa fazer (quem é você, de qual empresa, quais conexões estão fora do
  ar) passaram a ser feitas ao mesmo tempo em vez de uma esperando a outra, e
  deixaram de ser repetidas dentro da mesma página. No banco, as buscas de
  histórico por contato e por conexão ganharam índices — quem tem muita mensagem
  guardada sente a diferença nas telas de conversa e no expurgo de dados da LGPD.

  O `update.sh` ficou mais cuidadoso com os seus dados. Quando o backup preventivo
  falha, a atualização agora PARA: se você estiver acompanhando pelo terminal, ela
  pergunta e só segue se você digitar `CONTINUAR`; se for o agente do servidor
  atualizando sozinho, ela cancela e avisa. Antes ela esperava oito segundos e
  seguia sem backup. O `restore.sh` passou a devolver também as sessões do
  WhatsApp guardadas no backup, não só o banco — restaurar deixou de exigir parear
  o QR Code de novo.

  E duas portas ficaram mais firmes: subir imagem para cabeçalho de modelo do
  WhatsApp agora confere o conteúdo do arquivo, não o rótulo que o navegador
  mandou (um SVG renomeado para `.png` entrava e agora é recusado), e passou a
  exigir permissão de atendente; as rotas internas de manutenção comparam a senha
  de acesso em tempo constante.

  Contribuição de @maugarciasa.

- **As automações agora enxergam a agenda** O motor de automações já sabia mandar WhatsApp, esperar, checar condição e
  registrar o que fez. O que ele não enxergava era a agenda: nenhum dos gatilhos
  disponíveis vinha de um horário marcado. Quem queria avisar a cliente que o
  horário foi confirmado tinha o motor, tinha o envio, e não tinha o fato.

  Quatro gatilhos novos aparecem no seletor de automações:

  - Quando um horário for marcado
  - Quando um horário pendente for confirmado
  - Quando um horário for remarcado
  - Quando um horário for cancelado

  As condições podem filtrar pelo tipo de atendimento (com "contém", então
  "Manutenção" pega todas as manutenções) e pelas tags do contato. As ações são as
  mesmas de sempre, a de mandar mensagem no WhatsApp inclusive.

  Quem já tem automações não precisa fazer nada: as regras existentes continuam
  como estavam.

- **Outro sistema já pode enviar mensagem pelo seu WhatsApp, usando um token** Até agora, enviar uma mensagem pela API exigia estar logado no navegador. Um
  sistema externo não conseguia, mesmo com um token válido: a porta respondia
  "não autenticado" antes de olhar o token.

  Enviar uma mensagem e abrir uma conversa a partir de um telefone passam a
  aceitar também um token de servidor, o mesmo que já era usado para consultar
  contatos. A organização continua saindo do token, nunca do que foi enviado no
  pedido, então um token de uma empresa não alcança a conversa de outra. Token
  de leitura continua sem poder enviar.

  Quem usa o sistema pela tela não vê diferença nenhuma.

- **O atendimento aberto pelo assistente diz do que trata** Na lista de atendimentos, cada item agora começa dizendo o assunto: horário,
  dúvida, algo deu errado, pagamento, acesso. O assistente classifica ao abrir.

  Serve para quem abre a fila separar antes de ler — "alguém quer marcar horário"
  e "alguém está reclamando" pedem pessoas e pressas diferentes.

  A lista de assuntos é curta de propósito. O detalhe do pedido continua no título
  e no resumo, escritos com as palavras do próprio cliente; o assunto é só para
  triar.

  Atendimentos abertos antes desta versão aparecem como "Outro".

- **O pedido que ninguém confirmou solta o horário** Quando um tipo de atendimento pede confirmação, o pedido do cliente já reserva o
  horário: ele some da lista de horários livres e ninguém mais consegue marcar ali.
  É o que faz o modo "o cliente pede, uma pessoa confirma" funcionar.

  Faltava o outro lado disso. Um pedido que ninguém abriu segurava a agenda para
  sempre, e o efeito era igualzinho ao de agenda cheia: o próximo cliente ouvia
  "não tenho horário" por causa de um pedido esquecido.

  Agora existe um prazo. Passado ele sem decisão, o horário volta a ser oferecido.
  O padrão é 24 horas, e dá para mudar em Agenda, no mesmo lugar dos outros prazos.

  Duas coisas que **não** acontecem quando o prazo vence: o cliente não recebe
  nenhum aviso, e o pedido dele continua na fila para ser atendido. O que expira é
  a reserva do horário, não o pedido.

### Corrigido

- **"Novo agendamento" deixa de vir com o cliente da vez anterior, e a lista de horários volta a rolar** Duas coisas na tela de agendamento, medidas numa instalação real.

  **O compromisso podia nascer no nome da pessoa errada.** Quem abrisse "Marcar compromisso" de dentro de uma conversa e depois fosse à **Agenda pelo menu** encontrava o campo **Quem será atendido** já preenchido com aquele cliente. O campo parece preenchido de propósito; não há o que estranhar na tela. Agora o painel abre com o cliente que a **página** carrega: vindo do menu, ele abre em **"Compromisso pessoal, sem cliente"**; vindo do link da conversa, ele continua abrindo com aquele cliente, mesmo que você feche o painel para navegar o calendário até a semana certa.

  **A lista de horários voltou a rolar.** Numa correção anterior, o painel perdeu o limite de altura para que a janela parasse de **cortar os botões** em telas baixas — e, sem limite, a lista de horários passou a crescer sem fim: um tipo de 45 minutos rende treze horários e uma janela maior que a tela. Agora a lista tem limite próprio, proporcional à altura da janela, e rola dentro de si em telas de computador. No celular nada muda: quem rola continua sendo a janela inteira.

  Nada muda para quem opera: sem passo manual, sem mexer em configuração.

- **A agenda no celular abre no dia, e dá para criar cliente sem sair da marcação** Quem abre a agenda no celular via a semana inteira espremida: sete colunas em
  uma tela de 360 pixels davam cerca de 44 pixels por dia, e errar o toque era o
  normal. Agora o celular abre no dia, com a coluna ocupando a tela toda — o alvo
  do toque ficou quase cinco vezes mais largo. No computador nada muda: a semana
  continua inteira.

  Duas coisas que não funcionavam passam a funcionar:

  Tocar num compromisso abre o detalhe dele. Antes o toque não fazia nada, e só
  dava para abrir vindo do histórico ou do radar.

  Quando você busca um cliente que ainda não está cadastrado, aparece um "Criar"
  com o nome que você digitou. O cadastro abre ali mesmo e o cliente volta já
  escolhido. Antes era preciso abandonar a marcação, ir até Contatos, cadastrar,
  voltar e começar de novo.

- **Token de servidor não alcança mais a conversa de outra empresa** A porta de saída de mensagem do sistema conferia só o número da conversa, nunca
  a empresa dona dela. Para quem envia pela tela isso nunca foi problema: o banco
  já filtra por empresa nesse caminho. Mas quem envia por token de servidor — o
  agente de IA por MCP, e agora as integrações — entra por um caminho em que esse
  filtro do banco não existe, e o único cuidado possível é o do próprio sistema.
  Ele faltava.

  Na prática: um token de uma empresa, com o número de uma conversa de outra,
  gravava e disparava a mensagem pelo WhatsApp da segunda. Agora a conversa de
  outra empresa responde "não encontrada", e nada é gravado.

  Quem usa o sistema pela tela não vê diferença nenhuma.

- **Gravar espera o servidor em vez de dizer "Erro inesperado"** Ação que grava e passava de 10 segundos virava "Erro inesperado" na tela
  enquanto o servidor terminava e gravava. Agora espera 30. Leitura segue em 10.

- **O sistema não fica mais preso em "Algo deu errado" quando o Supabase repete requisições antigas** Uma instalação inteira ficou dois dias mostrando "Algo deu errado" em todas as
  telas. O banco estava saudável; o que travou foi a camada de API do Supabase: o
  gateway dela repetia sem parar oito requisições antigas do motor de follow-up
  que terminavam em erro, e essas repetições ocuparam todas as conexões da API.
  Sem conexão livre, a API não conseguia nem se preparar para atender, e passou a
  responder "indisponível" para tudo, inclusive para a tela inicial.

  Agora o banco reconhece uma requisição que o gateway está repetindo há mais de
  cinco minutos e a recusa de um jeito que o gateway não repete. O loop morre na
  hora e a API volta sozinha. Nada muda para quem usa o sistema, e você não
  precisa fazer nada ao atualizar: a proteção entra com o próprio `update.sh`.

- **Logo escuro/colorido não some mais no tema escuro** Um logo pensado para fundo claro (a maioria do que se sobe em `/admin/marca`
  e `/app/settings/marca`) ficava ilegível no tema escuro: o fundo da barra
  lateral e da tela de entrada é quase preto (`--color-surface` escuro), e um
  logo escuro sobre quase-preto não tem contraste nenhum.

  Agora a barra lateral, a tela de entrada e a prévia da própria tela de marca
  mostram o logo sobre um chip branco arredondado quando o tema é escuro — a
  mesma lógica que já existe para o texto dos botões, aplicada ao logo. No tema
  claro nada muda: o chip só aparece quando o fundo por trás dele é escuro.

  Quem já tinha um logo pensado para fundo escuro (raro, mas possível) passa a
  ver uma moldura branca de sobra em vez de nada — troca aceita, porque o pior
  caso "moldura desnecessária" é sempre melhor que o pior caso "logo invisível".

- **O identificador da conexão de WhatsApp nasce num lugar só e cabe no limite** O botão "Conectar novo WhatsApp", na Central de Conexões, falhava sempre com "Falha na comunicação
  com o WhatsApp (WAHA)". O identificador interno que o sistema manda para o WhatsApp saía com 69
  caracteres, e o WhatsApp recusa acima de 54, então a conexão nem chegava a ser criada do outro lado
  e o card ficava em "Parado" pedindo reparo. O onboarding escapava porque montava o identificador
  curto por conta própria, num segundo lugar do código.

  A versão anterior já corrigiu o identificador no banco e arrumou as conexões paradas que ainda
  tinham o nome longo. Agora o formato curto é um só, usado pelas duas telas — onboarding e
  Conexões —, e o sistema confere o limite antes de falar com o WhatsApp: se o identificador ainda
  estiver longo, ele é trocado na hora **apenas** quando o número nunca chegou a ser pareado; num
  número que já pareou, a conexão para com um aviso próprio em vez de trocar o identificador — trocar
  ali desligaria o sistema do WhatsApp que está no ar e exigiria um QR novo.

  Nada muda para quem já tem número conectado.

## [1.22.0] — 2026-09-14

### Adicionado

- **O atendimento que espera decisão volta a pedir passagem** Quando o assistente precisa que alguém da equipe destrave algo, ele abre um
  atendimento e continua conversando com o cliente. Se ninguém abre esse
  atendimento, ele ficava lá — e nada avisava. O cliente esperava, e a única
  evidência era uma linha numa tela que talvez ninguém tivesse aberto naquele dia.

  Agora, passado um dia sem ninguém encostar, aparece um aviso na Central (e no
  sino) dizendo que um atendimento espera decisão. Clicar no aviso abre o
  atendimento certo, não a lista.

  O aviso não se repete enquanto não for resolvido, e o sistema cobra no máximo
  três vezes: alarme que nunca cala ensina a ignorar o alarme certo.

- **Dá para fechar um dia da agenda** Feriado, férias, viagem: agora existe onde dizer "neste dia não atendo". Fica em
  Configurações › Agenda, e a partir dali o sistema deixa de oferecer horários
  naquele dia — para você, para o cliente que consulta e para o assistente de IA.

  O que já estava marcado **continua marcado**. Fechar o dia impede o novo; o que
  fazer com quem já tinha horário é decisão sua, compromisso por compromisso.

  Até agora a única saída era marcar um compromisso falso de dia inteiro, que
  suja a agenda, conta como atendimento e aparece no histórico do cliente.

### Alterado

- **Criar resposta rápida duas vezes com a mesma chave não cria duas** Quem chama a API pode repetir com segurança uma criação que não chegou a receber resposta: enviando o cabeçalho `Idempotency-Key` num `POST /api/v1/message-templates`, a segunda chamada com o mesmo conteúdo devolve a resposta da primeira em vez de criar outra resposta rápida, e a mesma chave com conteúdo diferente é recusada com `409`. Nada muda na tela e não há nada a fazer na VPS: a garantia alcança os clientes que mandam a chave, que o cliente HTTP do próprio produto já injeta em toda mutation.

  A corrida entre duas chamadas simultâneas com a mesma chave continua aberta — a tabela de recibos só sabe guardar resultado terminal, então fechar essa janela exige mudança de schema, levada como pergunta na issue #778.

### Corrigido

- **O agente para de se apresentar como assistente virtual contra as instruções dele** O texto de base que o sistema coloca antes das instruções de todo agente
  mandava ele "se apresentar como assistente virtual" na primeira interação. Quem
  escrevia na tela do agente um nome próprio e pedia para não usar esse termo via o
  agente repetir "assistente virtual" mesmo assim, porque as duas ordens chegavam
  juntas. A apresentação agora fica com as instruções do agente; continua valendo
  que ele nunca afirma ser humano e responde com honestidade se perguntarem.

  Vale para instalações novas. Em instalação existente o texto de base já gravado
  no banco não é trocado sozinho. Crédito: @rafaelbatistazz.

- **A proteção da agenda passa a valer para o agente que só consulta horários** O produto tem uma garantia dura: o agente não pode dizer "vou verificar o
  horário e te aviso" — nem "está confirmado" — sem ter consultado a agenda de
  fato. Ela estava armada só para agentes que podem MARCAR sozinhos.

  Quem configura o agente para apenas consultar, deixando a confirmação com uma
  pessoa da equipe — o arranjo normal de clínica, salão e consultório —, tinha um
  agente sem essa proteção e sem as instruções de agenda. Ele prometia verificar e
  não verificava, e nada no sistema acusava.

  Agora a proteção vale para qualquer agente com ferramenta de agenda, e o texto
  que corrige o agente nomeia só as ferramentas que ele realmente tem: mandar
  "chame crm_book_appointment" para quem não a tem fazia o modelo tentar uma
  ferramenta inexistente.

  Nada muda para quem já tinha o agente marcando sozinho.

- **O campo de busca do Inbox passa a dizer o que realmente procura** O campo de busca do Inbox dizia "Buscar por nome, telefone ou mensagem", mas
  procura apenas na ÚLTIMA mensagem de cada conversa — não no histórico. Quem
  buscava uma frase dita no meio do atendimento não encontrava nada, sem qualquer
  aviso de que aquela parte da conversa estava fora do alcance.

  O texto do campo agora diz "última mensagem". Nada mudou no que a busca encontra:
  ela continua achando por nome, por telefone (em qualquer formato) e pela última
  mensagem. O que mudou é que a tela parou de prometer o que não entrega.

  Buscar dentro do histórico inteiro está no plano, como melhoria à parte.

  Crédito: @paulolimajr77

- **A busca do Inbox acha o contato mesmo quando o nome é digitado diferente** Procurar um contato pelo nome exigia digitar exatamente como estava gravado. Num
  contato salvo como "Paulo Lima Jr", buscar "Paulo Jr" não achava nada — e
  "Paulo  Lima", com dois espaços por engano, também não. Só achava quem digitasse
  o nome inteiro e na ordem certa.

  Agora espaço, vírgula e ponto e vírgula são tratados igual: "Paulo Jr",
  "Paulo  Lima" e "Paulo, Jr" encontram o mesmo contato. Buscar pelo sobrenome
  primeiro ("Lima Paulo") continua não achando — isso é uma mudança maior, para
  outra versão.

  A busca por telefone não mudou: continua achando com ou sem DDD, com ou sem
  pontuação, e pelos últimos dígitos.

  Você não precisa fazer nada para adotar. Crédito: @paulolimajr77

- **O cabeçalho para de se sobrepor no celular** Em telas estreitas, o nome da organização ficava por baixo do campo de busca, e
  a busca por cima do sino de avisos. Quanto mais longo o nome, pior.

  No celular o seletor de organização passa a mostrar só o ícone da loja. O nome
  completo continua a um toque, dentro do menu que ele já abre, e quem usa leitor
  de tela continua ouvindo o nome normalmente.

  No computador nada muda.

- **Botões que dependem do banco param de travar a instalação inteira quando o atendimento está ocupado** Medido numa instalação real. O botão **Enviar link ao cliente** (do Google Meet) parecia não funcionar: aparecia *"Erro inesperado. Tente novamente."*, sem nenhuma pista, e clicar de novo não resolvia.

  O que acontecia por baixo: a operação pede uma reserva no banco para não atropelar um atendimento em curso — e essa espera **não tinha prazo**. O navegador desistia em 10 segundos e mostrava o erro, mas **o pedido continuava vivo no banco**, segurando a fila. Como o botão voltava a funcionar, cada clique empilhava mais um pedido atrás do anterior.

  Com dez pedidos empilhados, o banco de dados da instalação foi a **357% de processador** — e nada mais respondia bem, inclusive telas que não tinham nada a ver com aquilo.

  Agora toda chamada da aplicação desiste de esperar em 4 segundos e diz o motivo: *"Este atendimento está ocupado neste instante. Aguarde alguns segundos e tente de novo."* Nada fica pendurado, e a frase diz o que fazer.

  O conserto vale para **toda** a aplicação, não só para esse botão: sete operações tinham a mesma forma, incluindo **Aprovar e enviar** (da sugestão de resposta), **mesclar contatos**, **conectar canal** e **anonimizar contato** da LGPD. O trabalho de fundo (filas e agendadores) continua podendo esperar o tempo que precisar — lá não há ninguém olhando a tela.

  Nada muda para quem opera: sem passo manual, sem mexer em configuração.

- **Modelo padrão em IA → Provedores volta a ser salvável quando o catálogo do provedor ainda não sincronizou** O catálogo que alimenta o combo de modelo da tela IA → Provedores nasce de uma sincronização
  que só alguns provedores já têm semeada na instalação: quem escolhia um provedor cujo catálogo
  ainda não tinha sido baixado encontrava a lista vazia. Combo vazio, nada para escolher, e o
  botão de gravar o modelo padrão desabilitado — a tela existia justamente para configurar essa
  escolha, mas não oferecia nenhum caminho para fazê-lo, e não dizia por quê.

  Agora, quando não há nenhum modelo conhecido para o provedor selecionado, o campo deixa de ser
  uma lista e passa a aceitar o identificador digitado, com uma nota explicando que a lista
  completa aparece sozinha depois da primeira sincronização. A gravação avisa que não deu para
  conferir o identificador contra o catálogo, em vez de dizer apenas que salvou: com o catálogo
  presente, um nome de modelo errado continua sendo recusado como antes.

  Para quem opera uma VPS, nada muda: é conserto de tela, sem comando novo, sem variável nova e
  sem migração. Ninguém precisa fazer nada ao atualizar.

- **Os números das abas do Inbox passam a respeitar os filtros, e "Fechadas" ganha número** Os números ao lado das abas do Inbox ignoravam os filtros ligados na barra. Com
  "Não lidos" marcado, a lista podia mostrar nenhuma conversa enquanto a aba
  continuava estampando o total — mandando o atendente procurar um trabalho que
  não estava lá.

  Agora as contagens aplicam os mesmos filtros que a lista: etiqueta, número de
  WhatsApp e não lidos. E a aba "Fechadas", que não tinha número nenhum, passa a
  ter.

  A busca continua fora da conta: sob busca, o número da aba pode ficar maior que
  a lista. Contar a busca exigiria uma segunda maneira de procurar, e duas maneiras
  acabam discordando uma da outra.

  Você não precisa fazer nada para adotar. Crédito: @paulolimajr77

- **Importação de contatos contabiliza repetições sem perder linhas válidas** Ao importar contatos por CSV, cada linha repetida agora aparece no total de
  duplicados do relatório. Uma linha rejeitada na validação ou na gravação não
  impede a importação de outra linha válida com o mesmo telefone ou e-mail. Se
  uma linha é pulada por ter um e-mail já cadastrado, seu telefone ainda não
  gravado continua disponível para as linhas seguintes. Crédito: @Tong-bit-art.

- **Credencial ainda não configurada deixa de derrubar a leitura** Toda credencial que ainda não foi preenchida — o segredo de webhook de uma
  sessão nova, por exemplo — era gravada como um byte de enfeite só para
  satisfazer a coluna. E o CRM, ao ler qualquer credencial, tentava decifrar esse
  byte como se fosse uma cifra de verdade: a leitura estourava toda vez, no mesmo
  registro, sem parar.

  O efeito prático não estava na tela — quem lê uma credencial já tratava o erro
  como "não configurada". Estava no log, que enchia de erro permanente e
  indistinguível de uma chave mestra trocada, que é o único caso em que esse erro
  diz a verdade. Agora a leitura só tenta decifrar o que pode ser uma cifra: valor
  ausente, curto demais ou sem cara de pacote devolve "não configurada". Cifra de
  verdade que não abre continua aparecendo.

  Você não precisa fazer nada para adotar: aplicar a atualização basta, e as
  credenciais já gravadas seguem onde estão.

- **Quem cria uma organização para outra pessoa sai dela quando essa pessoa assume** Ao criar uma organização pelo painel de plataforma, quem cria entra nela como
  administrador. Isso é necessário: sem ninguém dentro, a organização nasceria
  inacessível e nem daria para configurá-la antes de entregar.

  O que faltava era a saída. Nada nunca tirava o criador de lá — a aba "Equipe" do
  painel de plataforma está desativada, a tela da organização recusa que alguém
  revogue o próprio acesso, e a jornada de convite não sabia da existência do
  criador.

  Na prática, quem instala o sistema para clientes ficava dentro da empresa de cada
  um deles, para sempre. O cliente abria Equipe › Membros e encontrava o e-mail
  pessoal de quem instalou listado como se fosse um colega da equipe: ocupando uma
  vaga, aparecendo como responsável possível na Agenda, e podendo ser removido por
  ele — enquanto quem estava lá não tinha como sair.

  Agora, quando a organização é criada para outra pessoa,
  **o vínculo de quem cria nasce marcado como provisório.** Ele existe só para a empresa não nascer vazia, e
  sai sozinho no momento em que a entrega se completa: quando o dono aceita o
  convite. Até lá o criador continua dentro, então a organização nunca fica sem
  ninguém.

  Quem cria uma organização **para si mesmo** não é afetado — nem quem criou
  a sua pelo cadastro normal. O vínculo dessas pessoas não recebe a marca e nada nesta
  versão volta a tocá-lo.

  **Organizações criadas antes desta versão não mudam.** Vínculos antigos não têm a
  marca, e o sistema não tenta adivinhá-la: se numa instalação existe um criador
  que deveria ter saído, a remoção é feita à mão, com alguém olhando o caso. Essa
  escolha é deliberada — uma versão anterior desta correção tentou deduzir quem
  deveria sair e acertou o alvo errado.

  Você não precisa fazer nada para adotar.

- **Excluir contato não destrói mais o histórico quando a ficha não sai** Excluir um contato que tinha compromisso na agenda nunca funcionava — e, na
  tentativa, levava junto as mensagens e as conversas dele. O CRM apagava o
  histórico primeiro e só então esbarrava no vínculo que barra a exclusão da
  ficha: a tela dizia "Erro interno", o contato continuava lá e as conversas
  tinham ido embora sem volta.

  Antes de apagar qualquer coisa, o CRM agora confere os vínculos que barram a
  exclusão e devolve o mesmo aviso de vínculo pendente, com o histórico intacto.
  E toda tentativa que não completa passa a ficar registrada na auditoria, com o
  que chegou a ser apagado antes do erro — "ninguém excluiu" e "tentei e barrou"
  deixam de ser a mesma linha em branco.

  Você não precisa fazer nada para adotar.

- **Excluir nó ou aresta no builder de follow-up agora pede confirmação** O botão de excluir a seleção no builder de follow-up dividia o mesmo assento da barra com o
  botão que apaga o fluxo inteiro: mesmo ícone de lixeira, mesma cor destrutiva, mesma posição.
  Os dois eram confundidos justamente porque só um deles perguntava antes — quem aprendeu que a
  lixeira daquele canto pede confirmação clicava no outro com a mesma confiança e perdia o
  trabalho do canvas sem aviso.

  Agora os dois se comportam igual: clicar em Excluir (nó ou aresta) abre uma confirmação que diz
  o que vai embora. O título nomeia o alvo — "Excluir este nó?" ou "Excluir esta aresta?", conforme
  a seleção — e a frase explica a consequência: apagar um nó leva junto as arestas ligadas a ele,
  e não há como desfazer. A exclusão só acontece no clique de confirmação; cancelar não muda nada.

  Para quem opera uma VPS, nada muda: é conserto de tela, sem comando novo, sem variável nova e
  sem migração. Ninguém precisa fazer nada ao atualizar.

- **O filtro de etiqueta do Inbox passa a oferecer as etiquetas que existem** O seletor de etiqueta do Inbox só listava as etiquetas cadastradas à mão em
  Configurações. Se alguém etiquetava uma conversa com algo fora daquela lista, a
  etiqueta aparecia na conversa mas não havia como filtrar por ela — e numa
  instalação recém-configurada o seletor oferecia oito etiquetas de exemplo,
  nenhuma delas em uso, todas devolvendo lista vazia.

  Agora o seletor mostra as duas coisas juntas: as etiquetas cadastradas e as que
  estão realmente em uso nas conversas. E se você já estiver filtrando por uma
  etiqueta que saiu da lista, o seletor continua na tela mostrando qual é, em vez
  de sumir deixando a lista filtrada sem explicação.

  O histórico de atendimentos encerrados, no painel lateral, passa a mostrar a data
  de cada um ao lado do desfecho.

  Você não precisa fazer nada para adotar. Crédito: @paulolimajr77

- **O gate que exige conferência de organização passa a cobrir todas as funções privilegiadas** Nada muda na tela nem na operação: é proteção do próprio desenvolvimento.

  O banco tem funções privilegiadas que rodam **por cima** das regras de isolamento entre organizações. Quando uma delas recebe a organização como argumento, ela precisa conferir se quem chamou pertence de fato àquela organização — senão um usuário logado numa organização a chama com o identificador de outra.

  O teste que cobrava isso verificava **duas** funções, escritas à mão numa lista. Função nova nascia fora da lista, e nenhum gate a alcançava: em 2026-09-12 uma função escrita nesta mesma semana nasceu exatamente com esse defeito e a suíte inteira ficou verde — só apareceu porque quem a escreveu sabotou o próprio código de propósito.

  Agora a pergunta é feita ao catálogo do Postgres, para **todas** as funções que têm a forma do risco: privilegiada, alcançável por usuário logado e recebendo a organização por argumento. Quem confere por delegação — chamando outra função que confere — é reconhecido, para o gate não acusar quem já faz a coisa certa.

  O mesmo caminho já tinha sido percorrido pela pergunta vizinha ("quem pode executar esta função?"): ela também era lista fixa, virou varredura, e naquele dia 8 de 25 funções estavam expostas com todos os gates obrigatórios verdes.

- **A régua de recuperação para de correr para o contato anonimizado** Quando alguém pedia para ser esquecido (anonimização por LGPD), os dados eram
  redigidos — mas a régua de recuperação de falta continuava correndo por baixo. As
  mensagens de reengajamento seguiam sendo enviadas, e, quando a régua esgotava,
  nascia um aviso novo na Central apontando justamente para o compromisso que a
  anonimização tinha desligado: o aviso ressuscitava o vínculo que a LGPD mandou
  cortar.

  Agora a cascata de anonimização cancela a régua do contato no mesmo movimento em
  que redige os dados — tanto pelo botão da tela quanto pelo varredor diário de
  retenção —, e a porta que abria aquele aviso passou a recusar contato
  anonimizado, como as outras três já faziam.

  Você não precisa fazer nada para adotar. Contatos anonimizados antes desta versão
  que ainda tenham resíduo de redação são alcançados pelo varredor diário, que
  agora corta a régua deles também.

- **O botão "Limpar filtros" agora limpa também a caixa de busca** No Atendimento, "Limpar filtros" desligava os filtros e a lista voltava — mas o texto digitado continuava escrito na caixa de busca. A lista voltava cheia com um termo visível que já não valia, e quem olhasse leria aquela lista como resultado daquela busca.

  Agora o botão limpa as duas coisas: o filtro e o campo.

- **O assistente para de dizer "confirmado" num horário que ainda espera aprovação** Quando um tipo de atendimento exige que alguém da equipe aprove, o horário
  marcado pelo assistente nasce **reservado**, não confirmado: ninguém mais
  consegue pegá-lo, mas ele ainda pode ser recusado.

  O assistente não sabia disso. As instruções que ele recebia mandavam dizer que o
  horário estava confirmado logo depois de marcar — então o cliente ouvia uma
  confirmação que ninguém tinha dado, e podia aparecer num horário que a equipe
  ainda ia recusar.

  Agora o assistente é avisado quando o horário apenas ficou reservado, e diz isso
  ao cliente: que separou o horário e que a equipe confirma.

  Nada muda em atendimentos que não exigem aprovação.

- **O filtro "Não lidos" do Inbox passa a procurar em todas as conversas** O botão "Não lidos" só escondia as conversas já lidas da parte da lista que
  estava carregada na tela — ele não consultava o sistema. Numa caixa com muitas
  conversas, se as primeiras estivessem todas lidas, a tela mostrava "Sem conversas
  por aqui" e nem oferecia carregar o resto, dando a entender que não havia nada
  não lido quando havia.

  Agora o filtro consulta todas as conversas da organização, e o botão passa a
  poder ser combinado com as abas e com os demais filtros.

  Você não precisa fazer nada para adotar. Crédito: @paulolimajr77

- **O painel do Google Meet para de dizer que o envio "não foi autorizado"** Com o link pronto e ainda não enviado, o painel dizia "O envio do link ainda não foi autorizado" — que lê como recusa, quando era só o estado inicial. E logo abaixo estava o botão "Enviar link ao cliente", ativo.

  Agora diz o fato: **"Link não enviado ainda."** O botão continua o mesmo.

  "Autorizar" ficou onde é verdade: quando o atendimento muda de conversa e o sistema precisa de uma nova decisão sua.

- **PDFs recebidos pelo WhatsApp voltam a ser lidos pela IA** Todo PDF recebido falhava na extração de texto com "Extração de PDF
  indisponível: o binário nativo @napi-rs/canvas não foi instalado nesta
  plataforma" — mesmo a dependência estando instalada. O `next build`
  gera o `.next/standalone` copiando só o que o file-tracing consegue seguir
  por `import`/`require` estático, e o `@napi-rs/canvas` resolve seu binário
  nativo com um `require()` computado em runtime (por `process.platform` e
  detecção de musl/glibc); o tracer não segue isso e o binário ficava de fora
  da imagem — o mesmo defeito que já havia sido corrigido para o
  `@swc/helpers`. `next.config.ts` agora inclui o `@napi-rs/canvas` (e suas
  variantes de plataforma) na mesma lista.

  De quebra, o log do cron `attendant-heartbeat` (AT-08) passou a registrar
  `code`/`details`/`hint` do erro do Postgres/PostgREST, não só a mensagem —
  uma falha observada em produção só mostrava "column ... does not exist"
  sem informação suficiente para diagnosticar a causa real.

- **Proteção de envio abre depois de mexer nos canais — e nunca mais em silêncio** Quem criava, reconectava ou excluía uma conexão e logo abria a **Proteção de envio** encontrava o painel sem os dados daquela conexão. A lista de conexões era atualizada, mas a ficha de limites anti-ban (`pacing-knobs`) ficava com o cache velho. As duas andam juntas — agora qualquer mexida nos canais invalida as duas, e o painel abre com os números certos.

  Pior era o outro lado: quando a conexão já não estava mais na lista (excluída em outra aba ou máquina), o painel simplesmente **não aparecia** e o botão morria mudo. Agora a mesma folha abre com uma mensagem honesta — a proteção desta conexão não pôde ser carregada, ela pode ter sido removida ou a lista está desatualizada — e duas saídas: **Tentar de novo**, que recarrega a lista (quando a conexão reaparece, o formulário volta sozinho), e **Fechar**.

  Nada muda para quem abre a proteção de uma conexão que está na lista: o painel é o mesmo de sempre.

- **O indexador RAG para de ativar versão com trechos faltando** Ao reindexar uma fonte de conhecimento (uma FAQ, um documento, o catálogo), cada
  trecho do material é gravado um a um. Quando a gravação de um trecho falhava, o
  erro ia só para o log do servidor e a indexação seguia em frente: bastava que
  algum outro trecho tivesse gravado para a versão nova ser dada como pronta e
  entrar no ar. Quem conversava com o agente passava a receber respostas apoiadas
  num acervo furado, e a versão anterior, completa, saía de cena sem aviso — a
  pessoa só descobria o buraco ao perguntar exatamente o que faltou.

  Agora falha de gravação derruba a indexação inteira. Se qualquer trecho não
  gravar, a versão nova é registrada como falha, com o motivo (quantos trechos
  faltaram e em quais posições), e a versão anterior continua ativa e respondendo.
  O registro da falha também aponta o detalhe `trechos_nao_gravados:N`, para a
  triagem dizer de bate-pronto se o problema foi parcial. Quando nada grava, o
  detalhe segue sendo o `nenhum_trecho_gravado` de sempre.

  Não muda nada quando tudo grava: a versão nova é marcada como pronta e ativada
  como antes, e o caminho de erro de embedding (chave ausente ou provedor
  recusando) continua igual, derrubando a indexação sem ativar. Quem nunca viu um
  buraco no índice não vê diferença nenhuma.

- **O rascunho do agente de IA salva antes de haver WhatsApp conectado** Numa instalação nova, quem escrevia o prompt do atendente e tentava salvar não conseguia: o
  editor exigia escolher "por qual número ele atende" — e, sem nenhum aparelho pareado, o seletor
  abria vazio. Não havia opção a escolher, e o texto recém-escrito não tinha como ser guardado.
  Escrever quem o agente é e conectar o celular são dois dias diferentes na vida de quem instala.

  Agora o número é requisito para PUBLICAR, não para rascunhar. Sem ele o rascunho salva, e o
  botão "Publicar" explica o que falta e para onde ir (Conexões). Publicar sem número continua
  recusado em três camadas independentes — o botão, a função do banco
  (`fn_publish_ai_agent_version`) e o próprio runtime, que só executa versão publicada.

  No mesmo passo, o botão "Publicar" deixa de travar para quem usa a chave de IA da instalação
  (a do `.env`): a régua pedia uma linha na tela de Credenciais, e essa escolha não é uma linha —
  quem instalou pelo kit via o botão desabilitado para sempre, mandando escolher a chave que
  tinha acabado de escolher.

- **O log de eventos para de encher de pendências que ninguém ia atender** O registro de eventos alimenta o painel de diagnóstico. Só que **parte dos eventos nasce só para ficar registrada** — mensagem enviada, lead alterado, sessão de canal mudou de estado — e nenhum consumidor de fila foi feito para eles: ninguém ia atendê-los mesmo.

  Esses eventos nasciam marcados como **pendentes** igual a um pedido que ainda não foi processado, e assim ficavam para sempre. Numa instalação real havia **626 linhas assim, em 8 tipos de evento**, todas com cara de trabalho parado na fila — e nenhuma delas ia sair dali, porque não existia quem as pegasse.

  Agora o evento que é só registro nasce já fechado, e o que era acúmulo antigo foi fechado de uma vez. O que continua aparecendo como pendente é o que realmente **precisa** ser atendido: pedido de envio, pedido de disparo, e qualquer evento de um tipo que espere um consumidor que não exista. A fila volta a significar fila.

  Não há nada a fazer na sua VPS: a correção entra junto com a atualização e o acúmulo antigo é limpo por ela.

- **\"Testar agente\" devolve a resposta, e para de gastar crédito em triplo** Testar um agente gastava crédito e não mostrava nada. O painel de resultado
  ficava em "Nenhum teste executado ainda" mesmo com o modelo tendo respondido.

  A espera do navegador era de 10 segundos, e um teste de agente leva mais que
  isso: ele roda o motor inteiro, com as ferramentas e as verificações. Passados
  os 10 segundos o navegador desistia — mas o servidor não: ele terminava o
  trabalho e devolvia para ninguém.

  Pior, ao desistir o navegador tentava de novo, até três vezes. Cada clique em
  "Executar teste" podia virar três execuções completas do modelo, as três
  cobradas, nenhuma aparecendo na tela.

  Agora o teste espera o tempo que precisa, e a resposta aparece.

  A regra vale para o produto inteiro, não só para essa tela: quando uma operação
  que ESCREVE fica sem resposta, o sistema não a repete mais. Ficar sem resposta
  não quer dizer que não aconteceu — quer dizer que não se sabe, e repetir uma
  escrita nessa dúvida é o que cobra duas vezes. Buscas e listagens continuam
  sendo tentadas de novo normalmente, porque ler de novo não custa nem duplica
  nada.

- **O teste do agente termina de verdade, e quando falha diz por quê** Cada execução da aba Teste de um agente deixava uma linha de execução presa em
  "rodando", para sempre. Numa instalação com 16 testes, eram 16 linhas paradas.
  O motivo era um estado que o banco não reconhecia, gravado sem ninguém conferir
  se a gravação tinha dado certo.

  Agora a execução fecha como concluída ou falhada, com o tempo que levou.

  E quando o teste falha, a causa passa a existir em algum lugar. Antes o erro era
  descartado sem deixar rastro: a tela dizia uma frase genérica sobre modelo e
  credencial, e não havia nada no log nem na execução para dizer o que realmente
  aconteceu. Agora o erro vai para o log do servidor e fica guardado na própria
  execução. A mensagem para quem opera continua a mesma, porque o texto do erro é
  técnico.

  Os contadores de passos e tokens da execução de teste seguem em zero: esse dado
  não chega até ali, e preenchê-lo com um palpite seria pior que o zero.

- **Trocar de aba logo depois de digitar na busca para de voltar à aba anterior** Quem digitava na busca do Inbox e trocava de aba em seguida, rápido, era devolvido
  à aba anterior sem ter pedido. A busca continuava a valer, mas a aba voltava
  sozinha — e quem não sabia do problema não tinha como adivinhar a causa.

  Acontecia porque o envio da busca esperava um instante depois da última tecla, e
  nesse instante ele guardava também qual aba estava aberta na hora da digitação.
  Ao ser enviado, levava a aba velha junto.

  Agora ele envia apenas o que foi digitado.

  Você não precisa fazer nada para adotar. Crédito: @paulolimajr77

## [1.21.0] — 2026-09-14

### Adicionado

- **Quem publica o CRM atrás de um Nginx Proxy Manager sobrevive a atualizações** Instalações que já tinham um Nginx Proxy Manager nas portas 80/443 (em vez do
  Caddy do próprio kit, ou de um Traefik) precisavam plugar o contêiner `app` na
  rede do NPM à mão (`docker network connect`). Isso sumia na primeira
  atualização: `update.sh` recria o `app`, a conexão manual se perde, e o
  domínio volta a responder 502 — foi o que aconteceu numa VPS real em
  2026-09-11.

  Agora `REVERSE_PROXY=npm` no `.env` (junto de `PROXY_NETWORK_NAME` e
  `PROXY_NETWORK_APP_IP`, se a rede ou o IP do seu Proxy Host não forem os
  padrões) mantém o `app` sempre na rede certa, entra automaticamente em toda
  atualização e no cron de auto-update, e nunca sobe o Caddy por engano por
  cima do NPM. Se a rede do NPM sumir (`docker network prune`, por exemplo), a
  atualização para com uma mensagem explicando o que fazer, em vez de travar no
  erro opaco do Docker.

  Configurar pela primeira vez continua sendo manual — o NPM não anuncia sua
  configuração como o Traefik faz por labels — mas está documentado no
  cabeçalho de `docker-compose.npm.yml`.

### Corrigido

- **A foto do contato volta a aparecer nos números com nono dígito** A tarefa que busca as fotos de perfil pedia a imagem pelo telefone. Em número
  de celular brasileiro com nono dígito, o telefone que o CRM guarda e o que o
  WhatsApp usa internamente podem divergir, e a busca voltava vazia — o contato
  ficava sem foto sem que nada indicasse erro. Agora a tarefa pede primeiro pela
  identidade interna do WhatsApp e só recorre ao telefone se ela não existir.

  Achado e corrigido por @HigorLira.

- **A tela de atualização passa a dizer em que pé está, do começo ao fim** Ao clicar em "Atualizar agora", a tela mostrava a lista dos quatro passos com
  todos eles vazios e o título "Atualizando para a versão X" — e ficava assim,
  sem mexer nada, por vários minutos. Não era travamento: o clique só registra o
  pedido, e o servidor confere se há algo a fazer de poucos em poucos minutos. Mas
  não havia como saber disso olhando, e a tela afirmava um trabalho que ainda nem
  tinha começado.

  Agora a espera tem nome próprio ("Pedido enviado — esperando o servidor pegar"),
  diz por que demora, avisa que ficar parada nesse tempo é normal e mostra um
  relógio contando desde o pedido. A lista de passos só aparece quando existe um
  passo de verdade. Você pode fechar a página: o pedido não se perde.

  Do outro lado acontecia o inverso, e era pior. Terminada a atualização, o
  sistema voltava e a tela oferecia de novo o botão "Atualizar agora" para a
  versão que **acabava de ser instalada** — quem clicava refazia tudo, ou concluía
  que não tinha funcionado. Isso durava até o servidor reportar a versão nova, o
  que leva alguns minutos. Agora a tela reconhece o fim na hora e diz "Pronto —
  você está na versão X", sem oferecer nada.

  Você não precisa fazer nada para adotar.

- **Cada tela passa a dizer o próprio nome na aba do navegador** Dezessete telas do aplicativo caíam no título padrão do produto, então quem
  trabalha com várias abas abertas via a mesma legenda em todas elas e só
  descobria qual era qual clicando. Agora cada uma nomeia a si mesma.

  Achado e corrigido por @AnditecDev.

- **O WhatsApp oficial conectado pela tela volta a enviar — sem depender do .env** Uma instalação que conectou o número oficial pela **Central de Conexões** guarda a credencial **cifrada no banco** e não escreve nada no `.env` — e as mensagens ficavam paradas na fila, sem erro, com o canal conectado e funcionando na tela.

  A pergunta "dá para tentar enviar?" era respondida só pelo `.env`, num ponto que não consegue consultar o banco. Agora quem decide é o próprio envio, que resolve a credencial da sessão primeiro — e o `.env` continua valendo como fallback para instalações antigas de número único. Sem credencial nenhuma, a mensagem fica na fila com o motivo nomeado (em vez de nunca ser tentada); falha na consulta da credencial vira erro visível na mensagem, em vez de silêncio.

  Quem já tinha a chave no `.env` não vê diferença nenhuma.

- **A instalação deixa de exigir chave de IA — dá para cadastrar depois pela tela** O instalador exigia uma chave de IA que **passasse numa chamada real** ao
  provedor: sem ela, a instalação morria na Fase 2/4. Só que a documentação
  (`docs/deploy-selfhost`) sempre prometeu outra coisa — *"deixe vazio e cadastre
  a chave depois"* —, e o próprio sistema concorda com a doc: faltar todas as
  chaves é um aviso, não um erro.

  Agora o campo é opcional de verdade: dá para instalar sem abrir conta em
  provedor de IA e cadastrar a chave depois pela tela, em **IA › Credenciais**,
  onde ela fica cifrada no banco. A tela final da instalação lembra quem pulou o
  passo, com o caminho exato.

  Quem digita uma chave continua com ela validada na hora — o que mudou é que
  pular deixou de ser erro.

- **As duas verificações opcionais de segurança agora ligam de verdade** Em Agentes › Confere antes de enviar, ligar "Detectar tentativa de manipular o
  assistente" ou "Conferir promessas em texto livre" não gravava nada: o pedido
  era recusado e o interruptor voltava sozinho, sem explicação na tela. As duas
  verificações ficavam no que o servidor definia, e quem quisesse ligá-las por
  organização não conseguia — em nenhuma instalação.

  Agora o interruptor grava a escolha. Se você tentou ligar alguma das duas e
  achou que o clique não pegava, era isto; tente de novo. Crédito: @rafaelbatistazz.

- **O botão "Reativar" de tipo de agendamento passa a funcionar** Em Configurações › Agenda, um tipo de agendamento desativado mostra o botão
  "Reativar" — e ele **nunca funcionou**, desde que a tela existe. Clicar devolvia
  sempre o mesmo erro: "Nenhum campo para alterar." Quem tinha desativado um tipo
  por engano ficava sem saída pela tela: só criando outro com nome diferente, já
  que o nome original continuava ocupado pelo tipo desligado.

  A causa era um campo que o servidor descartava em silêncio. A tela pedia para
  ligar o tipo de volta usando a mesma porta que altera nome, duração e
  responsável — e essa porta não conhece o campo "ativo", então recebia um pedido
  que, do lado dela, não mudava nada.

  Agora reativar tem porta própria no servidor, com a mesma exigência de papel do
  desativar (gerente ou administrador), e fica registrado na trilha de auditoria
  como "tipo reativado" — separado de uma alteração comum de campo, para que um
  tipo religado não se confunda com um tipo que teve a duração mudada.

  Você não precisa fazer nada para adotar. Desativar continua igual, e nenhum
  compromisso já marcado é afetado.

- **Revogar e devolver acesso aparecem na hora na lista de Equipe** Em Equipe, revogar o acesso de alguém — ou devolvê-lo — deixava a linha da
  pessoa parada até recarregar a página. Quem clicava não via nada acontecer e
  clicava de novo, sem saber se o primeiro clique tinha valido.

  O servidor sempre fez a parte dele; era a tela que só se atualizava depois. E o
  problema só apareceu agora porque antes o membro revogado sumia da lista: some
  ou não some era resposta suficiente. Desde que ele passa a ficar na lista com o
  estado mudado, uma linha que não muda é uma tela que mente sobre o que acabou de
  acontecer.

  Agora a linha muda no clique e, se o servidor recusar, ela volta ao que era e o
  erro aparece — nunca fica dizendo "ativo" para quem não foi reativado. Devolver
  acesso também passou a confirmar que deu certo, como revogar já fazia: é
  justamente a ação que se faz com receio de ter errado.

  Você não precisa fazer nada para adotar.

  Crédito: @paulolimajr77.

- **Sentry para de derrubar um coletor de Web Vitals no console de quem usa o DSN da comunidade** A integração `BrowserTracing` do Sentry instrumenta Web Vitals (CLS/LCP/TTFB) mesmo sem enviar
  nenhum trace — a amostragem decide se o dado é enviado, não se o coletor roda. Numa instalação
  real (2026-09-09), uma extensão do navegador mexendo na Performance API da página derrubava
  esse coletor com um erro no console (`TypeError: Cannot read properties of undefined (reading
  'startTime')`), sem nenhum trace chegando a existir para explicar o motivo. Quem está no DSN da
  comunidade não tinha telemetria nenhuma sendo enviada por essa integração — só o risco do
  crash. Ela deixa de ser carregada para essa população; quem aponta para o próprio Sentry
  mantém o tracing normalmente.

- **A sugestão de resposta diz por que falhou, e a rejeitada sai da tela** Duas coisas na caixa de entrada, medidas numa instalação real.

  **A sugestão rejeitada não saía da tela.** O painel mostrava a sugestão mais recente sem olhar a situação dela — e uma rejeitada continua sendo a mais recente. O texto ficava ali, numa caixa desabilitada, sem botão de fechar (não havia nenhum). Pior no caso comum: quem rejeita costuma pedir outra em seguida; se essa segunda falha, nada substitui a primeira e a tela **trava** naquele texto.

  Agora a sugestão rejeitada — e também a obsoleta e a já enviada — solta o painel, que volta ao botão **Sugerir resposta**. A sugestão que falhou continua aparecendo de propósito: a frase dela é a única pista que sobra.

  **O erro não dizia nada.** Qualquer falha ao gerar virava a mesma frase — "Confira a publicação e a configuração do agente" —, mesmo quando o problema era outro, e **o motivo real era descartado sem ser registrado**. A tela ainda mostrava o identificador da requisição junto, o que fazia a mensagem parecer rastreável: não era, porque não havia nada gravado para procurar.

  Agora a tela diz qual dos motivos foi — nenhum agente publicado atende o canal, ou a conversa não pode receber sugestão (contato que pediu para não receber mensagens, contato anonimizado, histórico ilegível) — e, quando a causa é outra, admite que é outra e **registra** no servidor, onde o identificador finalmente encontra alguma coisa.

  Nada muda para quem opera: sem passo manual, sem mexer em configuração.

## [1.20.0] — 2026-09-12

### Adicionado

- **Falta sem retorno depois da régua de recuperação vira aviso na Central** Quando um cliente falta a um compromisso e a equipe confirma a falta, o sistema já matricula
  esse contato num fluxo de recuperação — as mensagens de reengajamento que tentam remarcar. Até
  agora, se a régua inteira era enviada e o cliente **nunca respondia**, o fluxo simplesmente
  terminava: o card ficava parado na mesma etapa e ninguém era avisado de que a recuperação tinha
  esgotado.

  Agora, quando isso acontece, abre um aviso na Central de avisos apontando para o compromisso —
  "Cliente faltou e não respondeu à recuperação" —, para alguém decidir o próximo passo e mover o
  card no funil. É um aviso por falta (o mesmo compromisso remarcado gera uma falta nova, e um
  aviso novo); reprocessar não duplica.

  O construtor de fluxo não move etapa por conta própria de propósito — faltar a uma visita não é
  o negócio esfriando, e quem decide isso continua sendo uma pessoa.

- **A aba Membros mostra os convites enviados, com status e ações** A tela **Equipe › Membros** ganhou uma seção **Convites**. Antes, um convite pendente só aparecia numa lista efêmera dentro do modal "Convidar membros", que sumia ao fechar — não havia onde ver se um convite foi enviado, se o e-mail saiu, se expirou ou se foi ignorado.

  Agora cada convite mostra e-mail, papel e perfil de interface; o status (**Pendente / Aceito / Expirado / Revogado**); a data de envio e a de expiração; e quem enviou o convite. Quando o e-mail **não saiu** — instalação sem serviço de e-mail configurado, por exemplo — a linha avisa e oferece o link do convite para copiar ali mesmo, em vez de o admin achar que enviou.

  Administradores podem **reenviar**, **copiar o link** e **revogar** cada convite; gerentes veem a lista. Revogar passa a impedir o aceite mesmo com o link ainda dentro da validade.

  Tudo escopado por organização (RLS). Nada muda para quem já roda: a atualização cria a tabela `team_invites` sozinha, sem edição de `.env` nem de compose.

- **O modelo de IA padrão da organização passa a ter tela** O padrão de IA da organização decide o modelo de **todo ponto que não tem escolha própria** — numa instalação nova, 24 dos 25.

  Ele existia no banco e já era usado para decidir cada ponto, mas não aparecia em
  lugar nenhum: não dava para ver qual era, e muito menos trocar sem mexer no
  banco à mão.

  Agora ele aparece em **Agente de IA › Provedores**, junto com os pontos, e pode
  ser trocado ali. A troca confere se o modelo existe no catálogo daquele provedor
  antes de gravar — um erro de digitação viraria o padrão da organização e
  derrubaria todos os pontos que herdam dele de uma vez.

  A escrita preserva o resto das configurações da organização (a marca e a
  política de verificação em duas etapas moram no mesmo lugar) e fica registrada
  no histórico de auditoria.

  Você não precisa fazer nada para adotar. Quem nunca mexeu continua no padrão de
  sempre; o que muda é que agora dá para ver e escolher.

### Corrigido

- **O instalador não para mais em "Ativando as automações" numa VPS nova** Numa VPS recém-criada o root ainda não tem agendamento nenhum, e o instalador parava logo depois de **"chave de cifra ativa no banco"**, sem mensagem de erro, mostrando **"A instalação parou"** — com o CRM já no ar e os contêineres saudáveis. Rodar o instalador de novo contornava, o que fazia o problema parecer fantasma.

  O que acontecia: o comando que lê as tarefas agendadas "reclama" quando não há nenhuma, e essa reclamação derrubava o script inteiro. A ironia é que a tarefa **já tinha sido gravada** nesse ponto — a instalação estava correta e parecia ter quebrado.

  Agora ele agenda as automações e o agente de atualização direto, na primeira rodada. Quem já instalou não precisa fazer nada.

  **Achado por duas pessoas no mesmo dia, sem que uma soubesse da outra: @luiscgc91 e @rafaelbatistazz**, as duas instalando numa VPS limpa. As duas escreveram exatamente a mesma correção. A descrição acima é a do @rafaelbatistazz, que nomeia o que se vê na tela.

- **Áudio, foto, vídeo e documento recebidos pelo WhatsApp oficial agora aparecem** Quem usa o canal **oficial do WhatsApp** (a API da Meta) recebia a mensagem, mas
  **não o arquivo**: o áudio, a foto, o vídeo ou o documento simplesmente não
  apareciam na conversa — e nada na tela dizia que havia algo ali.

  A causa: o aviso que a Meta manda não traz o arquivo, traz um código para
  buscá-lo. O sistema guardava a mensagem e descartava o código, então não havia
  como ir atrás do arquivo depois.

  Agora o código é guardado, o arquivo é baixado em segundo plano e passa a
  aparecer na conversa como qualquer outra mídia. O download só aceita o endereço
  de mídia da própria Meta, por conexão segura.

  Você não precisa fazer nada para adotar. Mensagens novas passam a trazer a mídia
  a partir desta versão; as antigas, que perderam o código, não têm como ser
  recuperadas.

  Achado e corrigido por um contribuidor de fora.

- **O aviso de risco da chamada de voz deixa de ser pulável** A tela de **Configurações › Segurança** pede, com uma caixa obrigatória, que quem administra declare que leu o aviso e **aceita o risco de o WhatsApp bloquear a conta** antes de ligar a chamada de voz.

  Só que dava para pular: quem fosse direto a **Conexões** e escaneasse o código conectava o segundo aparelho **sem passar pelo aviso**. Desligar sempre funcionou de verdade — desconecta o aparelho na hora; o que não existia era a exigência de **ligar**.

  Agora conectar o aparelho e fazer uma ligação exigem que a chamada de voz esteja ligada para a empresa. Quem tentar antes recebe uma mensagem clara dizendo que um administrador precisa ligá-la na tela — e não um erro técnico.

  Quem já tinha ligado pela tela não vê diferença nenhuma.

## [1.19.0] — 2026-09-11

### Adicionado

- **Chamada de voz pelo WhatsApp — desligada por padrão, e com botão de desligar de verdade** O sistema passa a poder fazer e receber **chamadas de voz pelo WhatsApp**, e ela chega
  **desligada**. Atualizar não liga nada: nenhum número seu é conectado a nada, nenhum serviço
  novo sobe na sua VPS, e nada muda na sua tela até você decidir.

  A razão de tanto cuidado está escrita na própria tela, antes do botão: para fazer chamadas, o
  sistema precisa conectar **um segundo aparelho** ao mesmo número de WhatsApp que você já usa
  para atender — e essa conexão não é feita pelo caminho oficial do WhatsApp. Se ele entender
  isso como uso indevido, quem é bloqueada é a **conta**, não só a chamada: você perde também as
  mensagens desse número. Por isso ligar é decisão de quem administra a empresa, exige marcar
  que leu o aviso, e fica registrado quem aceitou e quando.

  E desligar desliga mesmo. Antes, o único botão que existia era o de conectar — não havia
  caminho de volta: apagar a configuração escondia a tela e deixava o aparelho vinculado ao seu
  número para sempre, do lado do WhatsApp. Agora, ao desligar, o sistema **desconecta o aparelho**
  de verdade e só então marca como desligado; se a desconexão falhar, ele avisa e mantém tudo
  como estava, em vez de dizer que acabou com o aparelho ainda lá.

  No servidor, o serviço de chamada de voz também nasce desligado: ele só é criado quando quem
  administra a instalação o liga no arquivo de configuração. Quem não usar a chamada de voz não
  paga por ela — nem em memória da VPS, nem em superfície exposta. O serviço usado é o oficial
  do projeto WaCalls, fixado por versão exata e com login obrigatório; ele não é acessível pela
  internet, apenas pelo próprio sistema.

  Trabalho original de @eudanielhenrique.

- **Os e-mails de acesso passam a funcionar (e a ter marca) num Supabase próprio** Quem roda **Supabase self-hosted** ganha o que só existia na nuvem: e-mail de confirmação de conta e de redefinição de senha com a marca da instalação, e — o que importa mais — com o link que **fecha a sessão**.

  O app passa a servir os dois moldes em `/email-templates/confirmation` e `/email-templates/recovery`. Aponte o GoTrue para eles:

  ```bash
  GOTRUE_MAILER_TEMPLATES_CONFIRMATION=https://SEU_DOMINIO/email-templates/confirmation
  GOTRUE_MAILER_TEMPLATES_RECOVERY=https://SEU_DOMINIO/email-templates/recovery
  GOTRUE_MAILER_SUBJECTS_CONFIRMATION="Confirme seu e-mail · SUA MARCA"
  GOTRUE_MAILER_SUBJECTS_RECOVERY="Redefinir sua senha · SUA MARCA"
  ```

  **Nada muda para quem não apontar**, e nada muda na nuvem do Supabase — lá o caminho continua sendo o `marca-emails.sh` pela Management API.

  **O kit ensina e confere, mas não escreve — e o motivo é honesto.** O GoTrue não é serviço deste compose: o kit sobe `app`, `worker`, `scheduler`, `waha`, `redis`, `srh` e `caddy`, e o Supabase próprio é outra stack, que pode nem estar na mesma máquina. Escrever nela seria o instalador editar instalação de terceiro. Então o `install.sh` passa a imprimir as quatro linhas exatas quando a topologia é própria (antes ele mandava o self-hoster para `supabase.com/dashboard`, que ele não tem), e `bash hostgator-setup-kit/healthcheck.sh` ganhou uma seção que **mede o estado**: se o app serve o molde, se algum GoTrue desta máquina aponta para ele, e se o valor configurado é URL — acusando em vermelho o caminho de arquivo que falha calado.

  **Por que isso conserta e não só embeleza.** O modelo padrão do GoTrue linka para `/auth/v1/verify`, que devolve um `code` PKCE. O verificador desse code vive num cookie `SameSite=Strict`, e clique vindo de webmail é navegação cross-site: o cookie não viaja e a sessão nunca fecha. A conta é confirmada, a pessoa entra pela senha, e fica sem organização e sem menu. Os moldes do app linkam com `token_hash`, que não depende de cookie nenhum.

  **A marca passa a seguir o banco.** O `marca-emails.sh` lê o `.env`, então trocar nome ou cor em **Configurações › Marca** não reescrevia os e-mails de acesso. Servindo pelo app, a marca é resolvida a cada busca e o GoTrue re-busca sozinho a cada 10 minutos (`GOTRUE_MAILER_TEMPLATE_MAX_AGE`) — sem reiniciar nada e sem rodar script.

  **Se você seguiu a receita antiga, troque as variáveis.** Até esta versão, `docs/deploy-selfhost/README.md` e o `marca-emails.sh` mandavam apontar `GOTRUE_MAILER_TEMPLATES_*` para um **caminho de arquivo**. Isso não funciona e falha calado: o GoTrue cola o que não começa com `http` no fim do `SITE_URL` e faz um GET, então ele busca `https://SEU_DOMINIO/opt/.../confirmation.html`, recebe o HTML da tela de login e manda **isso** para a caixa de entrada do cliente. Medido em 2026-09-09; o Gmail marcou como phishing.

  Achado instalando numa VPS com Supabase próprio, seguindo a documentação do produto do começo ao fim.

- **Guias do assistente para quem instala, opera e contribui com um CLI de IA** Com o repositório aberto no Claude Code, Codex, Cursor, OpenCode ou Antigravity, cinco guias carregam sozinhos na hora certa: instalar e consertar a instalação, montar um cliente por nicho (agentes, roteadores, follow-ups, base de conhecimento), analisar as métricas sem expor dado pessoal, afinar o prompt de um agente com dados, e contribuir com um PR que passa na triagem de primeira. O roteiro do kit de instalação foi corrigido (a verificação em duas etapas é opcional; três provedores de IA; token do Supabase) e o banner final do instalador passa a refletir a escolha de telemetria.

- **Chamada de voz pelo WhatsApp — ligar e atender de dentro do CRM** O CRM passa a fazer e receber ligações de voz pelo WhatsApp. Quem administra pareia um
  segundo aparelho no mesmo número, em **Configurações › Conexões**, e o botão **Chamar**
  aparece na ficha de todo contato com telefone. Chamada recebida toca para o time inteiro,
  como um telefone de escritório; o painel da ligação em andamento, com mudo e desligar, é só
  de quem está na linha.

  O que o sistema faz por conta própria enquanto isso acontece:

  - **O assistente se cala durante a ligação** naquela conversa e volta a falar quando você
    desliga. Ele não responde por cima de alguém que está ao telefone com o cliente.
  - **Ligação atendida conta como contato feito.** O negócio deixa de aparecer como parado no
    Radar de Risco, e o assistente para de propor "retomar contato" com quem você acabou de
    atender.
  - **Ligação atendida conta como trabalho seu** no relatório de atendentes.
  - **Chamada perdida vira aviso na Central**, com o número de quem ligou, o motivo em
    português e um botão para ligar de volta.
  - **A linha do tempo do negócio diz quem atendeu**, não "Sistema".

  Três recusas deliberadas, porque o certo é não fazer:

  - **Contato que pediu para não ser incomodado não recebe ligação.** Quem mandou "PARAR" já
    não recebia mensagem; agora também não recebe telefonema.
  - **Só quem está na linha desliga.** Ninguém derruba a ligação de um colega.
  - **Apagar o canal não apaga o histórico de ligações** — a exclusão vira arquivamento, e o
    diálogo diz quantas chamadas estão penduradas antes de você confirmar.

  Quem exercer o direito de ser esquecido tem o telefone das chamadas apagado junto com o
  resto; quem pedir seus dados recebe o registro das ligações no relatório.

  Nada muda para quem não parear o recurso: ele é opcional e nasce desligado.

  Trabalho original de @eudanielhenrique.

### Alterado

- **A marca do produto ganha símbolo e logotipo** Instalação que não configurou marca própria passa a mostrar o logotipo do
  Deskcomm no menu lateral, na tela de entrada e no ícone da aba do navegador —
  no lugar do nome em texto e da letra "D" sobre a cor de destaque. Quem já
  definiu nome ou logo próprio em Marca não vê nenhuma diferença: a marca
  configurada continua valendo em todos esses lugares.

- **No editor de follow-up, dá para organizar o fluxo e excluir um nó ou uma aresta** Montar um follow-up no canvas exigia arrastar cada bloco à mão, e o único botão de
  apagar era o do fluxo inteiro. Quem errava uma ligação tinha que desfazer o rascunho
  ou começar de novo.

  Agora, no editor, **Organizar** empilha o fluxo conectado de cima para baixo;
  **Excluir nó** e **Excluir aresta** saem no painel do item selecionado e na barra de
  cima — sem apagar o fluxo. As ligações passam a ser em degrau (não diagonais por
  cima dos blocos), e os botões de zoom do canvas seguem o tema escuro em vez de
  sumirem no fundo branco da biblioteca.

### Corrigido

- **Webhook de captação agora reconhece o formato de lead do RD Station** Ao apontar um webhook do RD Station para uma fonte de captação de leads, os
  envios reais não viravam lead: o RD Station empacota os dados dentro de uma
  lista (`leads: [...]`), e o leitor de campos do webhook só olhava o nível de
  cima, então nome, e-mail e telefone chegavam "em branco" e a captação era
  recusada. O botão interno "Enviar lead de teste" funcionava porque manda os
  campos soltos — o que escondia o problema.

  Agora o webhook reconhece esse formato: extrai o nome, o e-mail e o telefone
  (inclusive quando o telefone vem no campo de celular do RD, e não no campo de
  telefone comercial, que costuma vir vazio) e cria o lead na fonte/funil/etapa
  configurados. Reenvio do mesmo evento pelo RD Station não gera lead duplicado.

  Os formatos que já funcionavam (campos soltos, Respondi) continuam iguais. Você
  não precisa fazer nada para adotar — a partir desta versão os leads do RD
  Station passam a entrar sozinhos.

- **Preferências de aviso param de divergir entre o servidor e o navegador** A tela de configurações de notificação abria com o navegador discordando do HTML que o servidor tinha mandado. Quem havia desligado o push de mensagem via, por um instante, o interruptor ligado — e o React reagia a essa discordância descartando e refazendo a árvore da tela no cliente.

  O valor era lido dentro do inicializador de `useState`, que roda de novo na hidratação. Sem `window`, essa leitura devolve o padrão (tudo ligado); com `window`, devolve o que está no `localStorage`. Os dois lados não tinham como concordar para quem tivesse mudado qualquer preferência — em dez interruptores e no identificador que a tela de alertas procura.

  A tela passou a ler as preferências por `useSyncExternalStore`, o mesmo mecanismo que o seletor de tema já usa desde o #666: existe um valor determinístico para a comparação de hidratação, e só depois do commit o React troca para o valor real. O interruptor continua respondendo na hora, sem recarregar a página.

  Sem mudança de configuração: nada a editar no `.env` e nenhum passo a mais na atualização.

  Achado a partir do relato de que a divergência reaparecia a cada conserto — a leitura do navegador voltava para dentro de um inicializador novo. Junto vem a guarda que reprova esse padrão, para que a terceira instância não nasça igual.

- **Quem é convidado entra na empresa ao confirmar o e-mail, sem mais um clique** Confirmar o e-mail vindo de um convite passa a **criar o vínculo** e abrir o CRM já dentro da empresa. Antes, a confirmação levava a uma tela com um botão "Aceitar convite" — e quem não o apertava terminava autenticado, sem organização e sem menu, num CRM vazio.

  Três consertos, todos no ciclo de vida do vínculo:

  - **O convite é aceito na própria confirmação.** A rota já sabia tudo o que o botão exigia, e com garantia mais forte: o e-mail do convite é comparado com o que o provedor de autenticação acabou de confirmar. Se o vínculo falhar (convite revogado, banco fora), a tela de aceite continua existindo e recebe a pessoa — nada fica sem saída.
  - **Clicar duas vezes no link do e-mail não desloga mais ninguém.** O token é de uso único: o segundo clique falhava e mandava para a tela de login **quem já estava logado pelo primeiro**, com o cookie de sessão intacto. A pessoa reentrava pela senha e perdia o fio do convite. Agora a rota reconhece a sessão que já existe e segue.
  - **Acesso revogado deixa de virar convite para abrir empresa.** Quem tinha o vínculo retirado caía numa tela vazia oferecendo "Configure sua organização" — uma revogação virando criação de tenant. Agora vê uma tela que nomeia o que aconteceu, e a ação de recuperação recusa com o motivo certo, em vez da mensagem sobre convite pendente que aparecia por acaso.

  Nada muda na configuração: não há variável nova, passo de atualização nem mudança de schema.

  Achado instalando numa VPS com Supabase self-hosted, com dois convidados reais que não conseguiram entrar.

- **Conectar um número de WhatsApp voltou a funcionar** Conectar um número de WhatsApp novo — no onboarding ou pela Central de Conexões — e reconectar
  um número que caiu falhavam com "Falha na comunicação com o WhatsApp (WAHA)" (`waha_create_400`),
  e o canal ficava preso em "Parado" pedindo reparo.

  A causa: o identificador interno que o sistema gera para a sessão no WAHA tinha 69 caracteres, e
  a versão do WAHA que o kit usa recusa identificadores com mais de 54 — então nenhuma sessão nova
  chegava a ser criada do outro lado. O identificador passou a ter 45 caracteres.

  Canais que já ficaram presos por causa disso são consertados na atualização (o identificador é
  regravado no formato novo); nenhum número já pareado é tocado. Depois de atualizar, quem estava
  travado é só clicar em Conectar/Reconectar de novo.

- **Revogar um membro deixa de ser uma porta que só abre por fora** Revogar sumia com a pessoa. Ela desaparecia da lista de Equipe, e a única forma de devolver o acesso era emitir um convite novo — um caminho longo, com três becos, todos medidos numa instalação real com alguém de verdade preso neles.

  **O que muda:**

  - **O membro revogado continua na lista**, com o estado `Revogado`, e quem administra devolve o acesso pelo menu da própria linha. Antes ele simplesmente sumia.
  - **Quem já tem conta e clica num convite** deixa de receber *"Não foi possível criar a conta. Tente novamente."* — instrução impossível, porque tentar de novo nunca funciona. Passa a ler que já tem conta, com um botão que entra **e** cai direto no aceite.
  - **A tela de acesso revogado deixa de ser beco:** ela diz que, se chegou convite novo, o link do e-mail funciona mesmo dali.

  **Nada disso mudou o banco.** O comando que aceita convite já sabia reativar quem foi revogado, desde que o convite seja posterior à revogação — e foi exatamente isso que a prova em tela confirmou. O que faltava era caminho até ele.

  **Reativar não promove.** Ela devolve o papel que a pessoa tinha; trocar papel continua sendo outra ação, com outra rota. Juntar as duas faria uma reativação distraída virar promoção silenciosa.

  **Quem devolveu o acesso fica registrado** (`member.reactivated`). A coluna que guarda a revogação volta a ficar vazia e não conta história nenhuma — a trilha é a única resposta para "quem readmitiu esta pessoa, e quando?".

- **Uma requisição que demora demais não vira mais um erro genérico na tela** Quando uma chamada à API não respondia a tempo, o navegador mostrava um erro genérico ("signal is aborted without reason") em vez de dizer que foi um tempo esgotado. Agora o motivo do cancelamento vem explícito, com o mesmo nome que o resto do produto já usa para timeout — quem lida com o erro consegue reconhecê-lo, e quem só vê a tela entende o que aconteceu.

- **A chamada de voz avisa quando não há áudio, em vez de contar o tempo em silêncio** O painel da ligação em andamento mostrava o cronômetro correndo assim que o WhatsApp
  atendia — e o cronômetro continuava correndo mesmo quando o som não chegava ao navegador.
  Uma ligação muda tinha exatamente a mesma aparência de uma ligação perfeita: nenhum aviso,
  nenhum sinal, só o relógio. Quem instalou numa VPS ficava sem saber se o problema era o
  microfone, a rede do escritório ou o produto.

  Agora o painel escuta a conexão de áudio de verdade. Enquanto ela está abrindo, ele diz
  **"Abrindo o áudio…"**. Se ela não abrir, ele diz **"Sem áudio: o canal de voz não abriu"**
  — e o cronômetro continua, porque a ligação existe mesmo e o outro lado está esperando. O
  silêncio deixa de se disfarçar de normalidade.

  Se o servidor de voz demorar demais para responder, o aviso aparece em até 12 segundos, em
  vez de "Abrindo o áudio…" para sempre. E se a conexão se restabelecer depois de um soluço
  de rede, o aviso some sozinho.

  Nada muda para quem não usa chamada de voz.

  Trabalho original da chamada de voz de @eudanielhenrique.

- **O laço rápido do worker volta a montar o admin client** `@react-pdf/hyphenate` é ESM puro e não expunha a condição `require` no seu `exports`. Como o worker roda via `tsx` (CommonJS), qualquer import de `@react-pdf/renderer` (usado pela exportação de dados LGPD) derrubava `carregarDeps()` do drain loop com `ERR_PACKAGE_PATH_NOT_EXPORTED` — e como `register-handlers.ts` registra os 12 handlers do `event_log` num só import chain, isso tirava o laço rápido de TODOS eles, não só do LGPD, caindo pro cron de 1×/min como única rede de segurança.

  Patch (`patches/@react-pdf__hyphenate.patch`) acrescenta a condição `require` ao exports map — Node 22.12+/24 já sabe carregar ESM via `require()` quando o mapa permite. Provado no worker real: o warning "event-log drain OFF" some do log de boot.

## [1.18.1] — 2026-09-11

### Corrigido

- **Campo de múltipla escolha volta a ser editável nas configurações do funil** Um campo do funil do tipo "múltipla escolha" abria em Configurações → Funis com o seletor de tipo em branco e sem a lista de opções, como se estivesse corrompido — não dava para editá-lo, e trocar o tipo para tirar o branco rebaixava a escolha múltipla para escolha única. Agora a tela oferece todos os tipos que o sistema aceita e mostra as opções de qualquer campo de lista fechada.

- **A letra volta a aparecer sobre o destaque colorido da agenda** Na agenda, o que estava selecionado — a aba do histórico, o dia de hoje na grade, o horário escolhido na marcação — pintava o fundo com a cor da marca e deixava a letra na cor do texto da página. Em instalação com marca escura, isso era escuro sobre escuro. A letra agora recebe a cor de contraste que a marca calcula, nos dois temas.

- **O seletor de tema não gera mais erro de hidratação no console** Quem tinha o tema escuro (ou claro) salvo via, no console do navegador, um aviso de "hydration mismatch" ao abrir qualquer tela — o React reclamando que o HTML do servidor e o do navegador não batiam no ícone e no texto do botão de tema. O visual não quebrava, mas o erro aparecia sempre. Agora a primeira renderização do navegador bate com a do servidor, e o tema salvo é aplicado logo em seguida, sem gerar aviso nenhum.

## [1.18.0] — 2026-09-10

### Adicionado

- **A IA espera e mostra "digitando…" antes da primeira resposta** O atendimento automático deixa de responder no mesmo instante em que termina de pensar. Antes da primeira mensagem de cada resposta, ele acende o "digitando…" no WhatsApp do cliente e espera um tempo proporcional ao tamanho do texto — entre 1,2 e 7,5 segundos.

  A pausa acontece uma vez por resposta. O intervalo entre as mensagens seguintes continua sendo o mesmo de sempre, o que protege o número contra bloqueio.

  Nada muda na configuração: não há variável nova para preencher nem passo de atualização.

  Trabalho original de @w4rlockem, a partir do relato de um dono de instalação de que a IA "responde rápido demais, parece robô".

- **Central de avisos ganha o botão "Marcar todos resolvidos"** A Central de avisos (`/app/ai/inbox`) só resolvia aviso por aviso. Com a lista acumulando —
  144 abertos numa instalação real — a única saída era clicar item a item. Agora, na aba
  "Abertos", o botão **Marcar todos resolvidos** fecha todos de uma vez: uma única atualização
  escopada à sua organização, registrada na auditoria com a contagem. Se o lote falhar, a tela
  avisa e pede para conferir a lista — nada é fechado em silêncio.

  No mesmo passe, o título e o texto de cada aviso deixaram de passar pelo tradutor da
  interface. Eles são escritos no momento do evento e carregam nome de cliente, número e o que
  você cadastrou; quem usa o sistema em espanhol passa a ler o aviso exatamente como ele foi
  gravado. Os rótulos da tela seguem traduzidos.

  Trabalho original de @rafaelbatistazz.

- **A IA passa a preencher os campos que você criou no funil** Você pode declarar até 50 campos por funil — prescritor, metragem do imóvel,
  convênio, o que o seu negócio precisa — e a ficha do lead desenha todos eles.
  Só que nenhum agente de IA conseguia escrever num campo desses: ele lia a
  conversa, entendia o dado e não tinha onde guardar.

  Agora tem. Quando o agente descobre uma informação que você declarou como campo
  do funil, ele grava ali — e a mudança aparece na linha do tempo do lead como
  qualquer outra edição, com o autor identificado.

  Nada muda para quem não usa campos personalizados, e nada muda no que os agentes
  já faziam. Quem instrui o agente a preencher um campo passa a ser obedecido; quem
  não instrui, segue igual.

  Contribuição de **@rafaeskytrabalho**.

- **O balão do atendimento mostra de onde saiu cada mensagem** O balão de uma mensagem enviada agora identifica a origem dela: **Celular** para
  a resposta dada pelo WhatsApp do telefone (fora do CRM), **IA** para o agente,
  **Você** para o que você mesmo digitou no CRM e **Atendente** para o que outra
  pessoa da equipe digitou.

  Antes, só a IA era identificada. A resposta dada pelo celular chegava à conversa
  sem rótulo e parecia ter sido digitada no CRM — enquanto o painel de atividade já
  contava esse atendimento como feito por fora. Agora a conversa mostra o que o
  painel sempre soube.

- **O aviso de compromisso ganha quem o dispare — e quem o ligue** O tipo de agendamento sempre teve "avisar o cliente antes" e quantos minutos
  antes avisar. Não havia quem lesse nem quem ligasse: a configuração existia no
  banco, nenhuma parte do sistema olhava para ela, e não havia controle nenhum na
  tela.

  Agora existe o par inteiro. Em **Configurações › Tipos de agendamento**, cada
  tipo tem "Avisar o cliente antes do compromisso, pelo WhatsApp" e quantos
  minutos antes — de 15 minutos a 7 dias. A lista mostra quem está ligado, sem
  precisar abrir nada: quem olha a tela sabe de que tipo vai sair mensagem.

  A cada cinco minutos o sistema procura compromisso confirmado que está chegando,
  cuja antecedência já venceu e que ainda não foi avisado, e manda para a pessoa
  vinculada uma mensagem no WhatsApp com o que é, quando e onde.

  Só chega a quem está vinculado ao compromisso: agendamento sem pessoa vinculada
  continua sendo só uma linha na sua agenda, como era. O aviso respeita a janela
  de envio do canal — ninguém é acordado às seis da manhã por causa de uma
  retirada às dez —, e sai uma vez só por compromisso.

  Quem recusou receber campanha **continua recebendo** o aviso do próprio
  compromisso: dizer a alguém que o pedido dele está pronto não é propaganda.

  **Nada começa a sair sozinho.** O aviso nasce desligado em todo tipo de
  agendamento, e atualizar não liga nada em lugar nenhum: mandar mensagem para o
  telefone de um cliente é irreversível, e ninguém deve ser inscrito nisso por um
  valor padrão. Enquanto ninguém marcar a caixa, nenhuma instalação envia lembrete.

  Desligar o aviso guarda a antecedência escolhida — religar amanhã não faz
  começar de novo.

  Contribuição de **@rafaeskytrabalho**.

### Corrigido

- **A barra lateral volta a acompanhar a página** Em tela com conteúdo longo — a agenda, o kanban cheio, a lista de contatos — a
  barra de navegação rolava junto com a página: você descia, o menu subia e sumia,
  e sobrava uma faixa vazia no lugar dele. Para trocar de tela era preciso voltar
  ao topo.

  Ela agora fica parada enquanto o conteúdo rola, que é como sempre foi a intenção.

  Nada muda no que você faz nem na configuração; é comportamento de tela.

  Contribuição de **@rafaeskytrabalho**.

- **A IA não envia falso aviso de mensagem vazia** Antes de enviar uma resposta, o atendimento automático bloqueia a afirmação de que a mensagem chegou vazia quando o texto recebido está confirmado no CRM.

  Trabalho original de @CristianoFF43, medido na instalação dele.

- **Abrir uma conversa por link direto para de esperar a lista carregar** Quem chega ao Inbox por um link direto para uma conversa — `/app/inbox/<id>`, o clique num
  aviso, o retorno de uma tela de IA — via a coluna do contato (demandas, memória, negócios)
  demorar vários segundos a mais que o resto da tela, sobretudo quando a conversa não aparece na
  aba aberta (por exemplo, uma conversa já encerrada).

  A causa era ordem, não peso: a busca da conversa por id só começava depois de a lista de
  conversas terminar de carregar — e a lista carrega **duas vezes** por abertura de tela, porque
  o filtro da aba Fila muda quando o sistema descobre se a organização tem atendimento automático
  de pé. Eram quatro idas ao servidor em fila indiana antes de o painel do contato poder começar.

  Agora a busca da conversa sai junto com a lista, e não atrás dela.

- **A IA para de perder os horários da noite quando o cliente pede um dia** Quando o cliente nomeava uma data ("pode ser dia 13?"), o atendimento automático
  montava o dia de meia-noite a meia-noite no relógio de Londres. Em quem atende no
  Amazonas, esse dia terminava às 19h59 — e um horário das 21h que o próprio
  atendimento tinha acabado de oferecer sumia da consulta seguinte, como se a agenda
  estivesse cheia. Agora o dia pedido é o dia do fuso da agenda, do começo ao fim.

  Achado e corrigido por @CristianoFF43, na instalação dele, no PR #612.

- **A IA passa a responder à última mensagem recebida** O atendimento automático deixa de tratar como vazia uma mensagem que chegou com texto quando um resumo anterior estiver incorreto.

  Trabalho original de @CristianoFF43, medido na instalação dele.

- **Conectar um número de WhatsApp voltou a funcionar** Conectar um número de WhatsApp novo — no onboarding ou pela Central de Conexões — e reconectar
  um número que caiu falhavam com "Falha na comunicação com o WhatsApp (WAHA)" (`waha_create_400`),
  e o canal ficava preso em "Parado" pedindo reparo.

  A causa: o identificador interno que o sistema gera para a sessão no WAHA tinha 69 caracteres, e
  a versão do WAHA que o kit usa recusa identificadores com mais de 54 — então nenhuma sessão nova
  chegava a ser criada do outro lado. O identificador passou a ter 45 caracteres.

  Canais que já ficaram presos por causa disso são consertados na atualização (o identificador é
  regravado no formato novo); nenhum número já pareado é tocado. Depois de atualizar, quem estava
  travado é só clicar em Conectar/Reconectar de novo.

## [1.17.0] — 2026-09-08

### Adicionado

- **Acompanhar uma organização com acesso temporário de verdade** A administração abre a organização escolhida com a identidade real de quem
  presta suporte. É possível escolher edição ou somente leitura, sem adicionar
  um membro permanente à equipe. O banner identifica a organização e oferece a
  saída; ao encerrar, os dados da organização anterior são carregados novamente.

  O modo somente leitura também impede alterações feitas por chamadas diretas.
  Quando o prazo ou a permissão terminam, a tela pede encerrar o acompanhamento
  antes de continuar.

  As atualizações em tempo real aguardam a autenticação antes de abrir os canais,
  inclusive ao trocar de organização ou acompanhar em mais de uma aba.

- **Crie o Google Meet e acompanhe a entrega do link na conversa** Compromissos com local Google Meet solicitam o link na agenda Google escolhida. O detalhe mostra criação pendente, link pronto ou falha com nova verificação. Quando pronto, você pode abrir e copiar o link.

  O envio na conversa tem autorização e estado próprios. Escolha o atendimento e use “Enviar quando ficar pronto” ou “Enviar link ao cliente”. Marcar pelo assistente no atendimento atual agenda essa entrega. Se o atendimento mudar, a equipe recebe um aviso e pode autorizar uma nova entrega. Criar o link não significa que a mensagem já foi enviada.

  Autorizar somente o link em um atendimento humano não ativa a IA nem muda o responsável ou o silêncio configurado. Bloqueios de mensagens e restrições do canal continuam valendo, com orientação no detalhe.

  Depois de encerrar e reabrir o atendimento, uma nova entrega exige outro clique de autorização. Avisos da Central abrem o compromisso correspondente. O PDF de acesso aos dados também inclui entregas de links e avisos sobre compromissos, com seus estados e datas.

- **Escolha suas agendas e resolva mudanças entre a Agenda e o Google** Em Configurações → Agenda, escolha quais agendas Google ocupam seus horários e um destino gravável para novos compromissos. Os já publicados continuam na agenda original. Mudanças de horário e cancelamento são reconciliadas; quando ambos os lados mudam, o detalhe mostra a comparação e pede uma decisão. Alterar só o horário preserva os campos modificados diretamente no Google.

  A tela informa erro, última sincronização, leitura parcial e retentativa. Comparecimento e falta continuam sendo fatos registrados pela equipe; mudanças no Google preservam o contato, a conversa e o histórico daqui.

  Retentativas conservam a identidade do compromisso. Uma edição concorrente continua pendente até ser reconciliada; corrigir uma série no Google permite retomar a comparação. A anonimização encerra a sincronização daquele titular sem impedir outros compromissos.

- **Confirme presença e acompanhe faltas pela Agenda** Compromissos podem ser ligados ao contato e à conversa. A equipe registra comparecimento, falta ou cancelamento; a Central lembra quando falta confirmar, com prazos ajustáveis em Configurações. A agenda protege o cliente de cobranças de silêncio indevidas. Faltas confirmadas podem iniciar um fluxo configurado, e o compromisso mostra quando outro acompanhamento ou a configuração impedem o início. Resposta do cliente, cancelamento e remarcação interrompem a recuperação antiga.

  As datas do detalhe seguem o idioma escolhido e o fuso do compromisso, inclusive quando ele termina no dia seguinte.

- **Testar o agente e revisar suas respostas antes de enviar** O agente pode preparar sugestões automaticamente para revisão humana. É possível editar,
  aprovar ou rejeitar o texto na conversa, acompanhar o envio e informar o que deve melhorar.
  Uma conversa alterada exige nova revisão. A aprovação do texto não executa mudanças no CRM
  ou na agenda.

  Pausar o atendimento automático preserva a versão publicada e mantém a assistência
  à equipe. O teste usa o motor e o conhecimento do agente, apresenta propostas sem
  aplicá-las ao cliente e fica disponível antes da publicação. Agentes antigos podem
  concluir a configuração pela própria tela, preservando instruções e conhecimento.

- **Abra o contexto dos avisos sem perder o acompanhamento** A Central oferece acesso à conversa, ao contato, ao negócio ou à configuração correspondente quando seu acesso permite. Contextos removidos ou indisponíveis recebem orientação sem link quebrado. Abrir o contexto mantém o aviso aberto; resolver e reabrir continuam sendo escolhas separadas.

- **Encerre a conversa e registre o resultado da demanda separadamente** O atendimento agora diferencia fechar uma conversa de concluir a demanda do cliente. O painel mostra a demanda vigente, permite registrar seu resultado e mantém os fatos duráveis do contato e o histórico encerrado.

  Uma nova mensagem após o fechamento reabre a fila com uma nova demanda. Trabalhos automáticos de um atendimento encerrado deixam de executar ações ou enviar respostas antigas depois da reabertura.

- **Escolha as áreas visíveis para cada pessoa da equipe** Quem administra pode escolher uma interface completa, simplificada ou personalizada por membro, inclusive antes de enviar o convite. A escolha vale em cada organização e atualiza a navegação de quem já está trabalhando sem fechar sua tela.

  A interface simplificada mantém as áreas de trabalho e Conexões quando o papel permite. A seleção muda o menu, a busca e a página inicial; permissões e links das conversas continuam seguindo o papel da pessoa.

- **Criar organizações já entrega acesso e convite ao responsável** Quem administra a instalação encontra Gerenciar organizações no seletor, mesmo
  quando só participa de uma empresa. A nova organização já inclui seu criador
  como administrador e oferece um convite copiável ao responsável, inclusive sem
  e-mail configurado. Falhas de criação não deixam empresas sem administrador.

  A troca de empresa reinicia os dados da tela e aceita somente acessos ativos.
  Reabrir um convite antigo não restaura privilégios removidos.

  Se a resposta da criação se perder, tentar novamente recupera a mesma organização
  e o link. O recibo dessa operação é protegido contra alterações por membros.

- **Escolha quem atende cada número e recupere conexões com segurança** Em Configurações › Atendimento, escolha os responsáveis de cada número. A capacidade da pessoa continua compartilhada entre canais; uma lista vazia deixa as conversas na fila, com aviso e novas tentativas. Conexões mostra o resumo e o caminho para ajustar a equipe.

  Conectar um número preserva a identidade em falhas e permite reparar a tentativa. Conflitos do serviço só contam como sucesso depois da confirmação da sessão correta. A versão padrão mantém a possibilidade de mais de uma sessão sem bloqueio por tier; a prova local cobre duas sessões aguardando QR, sem pairing ou envio real.

### Corrigido

- **A instalação não para mais no passo de criar o primeiro administrador** Instalar numa VPS podia falhar bem no fim, ao criar o primeiro administrador,
  com uma mensagem de erro do banco de dados. Quando acontecia, o banco já estava
  montado e as configurações já estavam gravadas — a instalação parava com tudo
  quase pronto e a tela oferecendo recomeçar do zero.

  O passo foi corrigido e o instalador passa a verificar isso sozinho antes de
  publicar uma versão nova, para que a falha não volte.

- **O endereço responde mesmo quando a hospedagem usa nomes próprios de porta** Em hospedagens com painel próprio (EasyPanel, entre outras), a instalação podia
  terminar com tudo no ar por dentro e o endereço mostrando a página de erro do
  painel: o instalador supunha os nomes que a hospedagem dá às portas 80 e 443, e
  quando eles eram diferentes o roteamento simplesmente não acontecia — sem erro
  em lugar nenhum.

  Agora o instalador lê esses nomes da própria hospedagem e mostra quais
  encontrou. Quem já tinha escolhido os nomes à mão continua com a escolha; quem
  instalou antes e ficou com o endereço mudo pode rodar a instalação de novo para
  que ela os detecte.

## [1.16.1] — 2026-09-07

### Corrigido

- **A conferência de imagens do instalador passa a olhar o registro que a instalação usa** Antes de baixar as imagens, o instalador confere se as três existem e são
  públicas. Essa conferência olhava sempre para o registro do projeto, mesmo em
  instalações configuradas para usar outro — então ela dizia "está tudo publicado"
  depois de conferir pacotes que não eram os que a instalação ia baixar, e o erro
  só aparecia mais tarde, na hora de subir. Agora ela olha o mesmo registro que a
  instalação usa.

  Nada muda para quem não trocou o registro: continua conferindo os mesmos
  pacotes, com o mesmo resultado.

## [1.16.0] — 2026-09-07

### Adicionado

- **Teste a IA no WhatsApp antes de abrir o atendimento ao público** Em Conexões, administradores podem ativar o modo de teste e cadastrar números
  de confiança por canal. Lista vazia bloqueia respostas automáticas; as mensagens
  continuam chegando ao Inbox para atendimento humano. Após validar, a abertura
  ao público exige confirmação e preserva a lista para uma futura rodada de testes.

  Novos canais começam em teste, sem números autorizados. Canais existentes e
  reconexões preservam a configuração atual. A atualização inclui a migration
  0218 no baseline; não é preciso editar variáveis de ambiente.

  Muda também para quem não vai usar o modo de teste: o follow-up automático por
  silêncio passa a usar a mesma regra do atendimento de entrada, e num canal com
  acesso da IA restrito ele deixa de inscrever contato cuja autorização já venceu
  (o prazo é o de sempre, `AI_ALLOWLIST_TTL_DAYS`). Antes bastava ter sido
  autorizado um dia; agora a autorização precisa estar valendo.

### Corrigido

- **A avaliação automática do atendimento volta a rodar em quem não usa Anthropic** A rodada que revisa os atendimentos e sugere melhorias pedia um modelo pelo nome
  fixo `claude-haiku-4-5`. Esse nome só existe no vocabulário da Anthropic, então
  em instalação apontada para outro provedor (OpenRouter, por exemplo) o provedor
  recusava a chamada e a rodada morria a cada disparo, sem sugestão nenhuma
  chegando à tela de Propostas. Agora os dois pontos do flywheel usam o modelo
  escolhido no painel de provedores e, na falta dele, o padrão da organização — o
  mesmo caminho de todos os outros pontos de IA.

- **A chave de IA cadastrada pela organização passa a valer também na medição de clima e na resposta do bot** Dois pontos de IA — "Medir o clima da conversa" e a resposta do bot — só usavam
  a credencial cadastrada em IA › Credenciais quando havia uma escolha explícita
  no painel de provedores. Sem essa escolha, eles iam direto para a chave que veio
  na instalação (`.env`), ignorando a chave que a organização cadastrou e validou
  na tela. Numa instalação cuja chave de `.env` estava revogada, isso aparecia
  como classificação de clima falhando com erro de autenticação enquanto o agente,
  que já usava a credencial da organização, respondia normalmente no mesmo minuto.

  Agora os dois seguem a mesma ordem do resto do produto: a escolha do painel,
  depois a credencial ativa e validada do provedor da organização e, só então, a
  chave da instalação. Nada a fazer — quem já tem credencial cadastrada passa a
  usá-la na próxima chamada.

- **O rodapé volta a mostrar a versão que está no ar, e não a de um rollback antigo** Quando uma atualização pela tela falha e o app volta sozinho para a versão
  anterior, o sistema passa a mostrar essa versão anterior — o que está certo:
  naquele momento o código baixado no servidor já é o novo, mas o app que subiu é
  o velho, e quem sabe qual dos dois está no ar é o registro da tentativa.

  O que faltava era o fim dessa validade. O app troca de versão por outros
  caminhos que não passam por essa tela — um deploy automático, um comando no
  terminal, a atualização feita à mão —, e nenhum deles registra uma tentativa
  nova. Sem isso, a tentativa que falhou continuava sendo a última notícia, para
  sempre: numa instalação real, o rodapé anunciou por oito dias uma versão de 28
  de agosto, atravessando vários deploys, enquanto a versão no ar era outra.

  Agora a tentativa antiga só nomeia a versão no ar enquanto for a notícia mais
  recente. Se o servidor reportou a versão depois de a tentativa ter terminado, é
  o servidor que vale. Isso conserta junto duas coisas que bebiam da mesma fonte:
  o aviso de "atualização disponível", que comparava contra a versão errada, e as
  notas de versão, que começavam a listar de um ponto errado do histórico.

  Nada muda para quem opera: nenhuma configuração nova, nenhum passo de
  atualização, nenhuma mudança no banco.

- **O espanhol cobre mais telas e mais mensagens de erro** Várias telas e mensagens de erro apareciam em português mesmo com a
  organização configurada para espanhol: o badge de status de um agente de
  IA, o painel de Segurança (STOP, LGPD, ritmo de envio…), os avisos de
  provedores de IA, os erros de verificação em duas etapas, os avisos de
  número/conta do WhatsApp na Central, o resumo de impacto ao excluir um
  número, e toda a mensagem de erro do módulo de Tarefas. Numa tela de
  Agenda da organização, o nome que o próprio operador deu a um tipo de
  atendimento chegou a ser traduzido por engano, trocando "Retorno" por
  "Seguimiento". Todos os casos foram corrigidos.

- **O botão de importar planilha volta a funcionar, e os leads entram na primeira etapa aberta do funil** O botão *Importar planilha*, no quadro do funil, estava morto. Quem escolhia o
  funil e mandava a planilha recebia sempre o mesmo aviso de erro — *"Escolha o
  funil e a etapa de destino"* — mesmo tendo escolhido o funil. Nenhum lead era
  criado, e não havia nada que o operador pudesse fazer para contornar: a tela não
  tem, nem deveria ter, um campo de etapa. A capacidade foi anunciada na 1.14.0 e
  seguiu assim nas duas atualizações seguintes — quem instalou a 1.14.0, a 1.15.0
  ou a 1.15.1 nunca conseguiu importar uma planilha.

  A causa era essa incompatibilidade mesmo: a tela pergunta só o funil, porque
  planilha traz gente nova e gente nova entra no começo do funil; o servidor, por
  outro lado, exigia que a etapa viesse junto. Agora o servidor resolve a etapa
  sozinho, que é o que a tela sempre prometeu.

  E ele resolve a etapa **aberta** de menos avançada — pulando as etapas de ganho
  e as de perda. Isso importa para quem reorganizou o próprio funil: numa
  instalação onde uma etapa do tipo *Pago* ou *Cancelado* foi arrastada para a
  primeira coluna, a importação teria feito a planilha inteira nascer como negócio
  já ganho, ou teria recusado todas as linhas devolvendo *"0 leads criados"* sem
  explicar por quê. Quem nunca mexeu na ordem das etapas não estava exposto a
  isso, porque o funil que vem pronto já começa com uma etapa aberta.

  Nada muda no dia a dia de quem opera a instalação: nenhuma configuração nova,
  nenhum passo de atualização, e nenhum lead já importado é tocado.

  O achado é de @JowaniOrantes, que encontrou o problema usando o sistema pela
  tela enquanto conferia a tradução para o espanhol — não lendo código.

## [1.15.1] — 2026-09-05

### Corrigido

- **Quem se cadastra numa instalação que não pede confirmação de e-mail para de ser mandado esperar um e-mail que não chega** Quem administra a instalação pode desligar a confirmação de e-mail no provedor
  de autenticação — é uma escolha comum, e às vezes é o estado em que uma VPS
  recém-montada já vem. Nesse modo, criar a conta **já entra no sistema**: não
  existe link nenhum para clicar, porque e-mail nenhum é enviado.

  A tela do cadastro não sabia disso e dizia assim mesmo: *"Enviamos um link de
  confirmação para o seu e-mail. Abra o e-mail e clique no link para ativar sua
  conta."* A pessoa fazia o que a tela mandou — esperava. O e-mail nunca chegava.
  Ela estava, o tempo todo, do lado de dentro, com a conta pronta e sem empresa
  nenhuma configurada, sem nenhuma razão para descobrir sozinha que bastava
  continuar.

  Agora, quando o sistema percebe que a pessoa já entrou, ele a leva direto ao
  passo seguinte, em vez de mandá-la esperar: quem se cadastrou por conta própria
  vai concluir a configuração da empresa, com o nome que ela mesma digitou no
  cadastro já preenchido; quem se cadastrou a partir de um convite vai aceitar o
  convite, e continua sem ganhar uma empresa própria por engano.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização. Quem já usa o sistema com confirmação de
  e-mail ligada não vê diferença nenhuma — a tela do e-mail continua igual, porque
  nesse caso o e-mail realmente vai chegar.

  O achado é de @KIRAzinx566, que instalou o sistema para um cliente e o encontrou
  parado nessa tela.

## [1.15.0] — 2026-09-05

### Adicionado

- **Meta Ads — o desempenho das campanhas dentro do CRM** Análise ganhou uma tela de Meta Ads: as campanhas da conta de anúncios com
  resultado, custo por resultado, gasto, alcance, CPM, CTR, CPC e mais, lidos da
  plataforma quando se clica em Atualizar.

  Nada é armazenado — só a credencial de leitura, criptografada, conectada em
  Configurações › Meta Ads. A conexão é só de leitura: nada é alterado na conta de
  anúncios.

- **A venda fechada no CRM volta para o anúncio que a trouxe** Quem paga tráfego não tinha como contar à plataforma quais leads viraram
  dinheiro, então o algoritmo otimizava por conversa iniciada, não por venda.

  Agora, marcar um negócio como ganho reporta a venda, com o valor. Configura-se
  em Configurações › Conversões, com token criptografado, botão de pausa e a lista
  do que falhou. Sem credencial, nada muda.

- **O compromisso da agenda agora convida o cliente por e-mail** Não havia onde escrever o e-mail do cliente, então o convite do Google nunca era
  enviado a ninguém.

  O novo agendamento ganhou um campo de convidado: ele recebe o convite e a
  resposta aparece no evento. Em branco, tudo segue como antes.

- **Juntar contatos duplicados** A mesma pessoa cadastrada duas vezes agora vira uma só, pela tela. Em
  **Contatos**, o botão "Duplicados" mostra os cadastros que parecem ser da mesma
  pessoa, lado a lado; você escolhe qual fica e junta.

  O sistema encontra os pares que o cadastro sozinho não vê: o mesmo celular
  escrito de dois jeitos (com e sem o nono dígito), o mesmo e-mail, e o número que
  o WhatsApp encontrou repetido e deixou marcado esperando alguém decidir.

  **Nada de histórico se perde.** Mensagens, negócios do funil, atividades,
  tarefas e anexos passam todos para o cadastro que fica — inclusive o que ainda
  não existia quando isto foi escrito: a lista do que precisa ser movido é lida do
  próprio banco na hora, não de uma lista fixa. O WhatsApp do cadastro antigo passa
  a cair no que ficou, então a mensagem seguinte não recria a duplicata.

  Quando os dois cadastros já conversavam pelo **mesmo número de WhatsApp**, a
  *conversa* do cadastro antigo não pode ser transferida — o sistema guarda uma
  conversa por pessoa em cada número, e o cadastro que fica já tem a dele. As
  mensagens vão todas para quem ficou; a conversa antiga permanece registrada, e
  a tela avisa **quantos** registros ficaram para trás em vez de dizer só
  "pronto".

  O cadastro absorvido **não é apagado** — ele sai da lista de contatos e fica
  como registro da fusão, e é isso que libera o telefone e o e-mail para o
  cadastro que ficou herdar o que faltava nele. Campos que o cadastro vencedor já tinha preenchidos nunca são
  sobrescritos; CPF e consentimento de contato não são herdados de propósito, por
  serem registro legal de uma pessoa específica.

  Junção fica com quem tem papel de **gerente** ou acima, aparece no histórico do
  negócio e é registrada na auditoria. **Não há como desfazer**, então a escolha
  de qual cadastro fica é sempre sua — o sistema apenas sugere o de atividade mais
  recente — e antes de juntar aparece uma confirmação dizendo, pelo nome, qual
  cadastro fica e qual é absorvido. Contato anonimizado por pedido de LGPD nunca entra numa junção.

  Nada muda para quem não usar: sem clicar em "Duplicados", tudo segue como antes.

  Isto veio da contribuição de James, da Clínica Centro do Sorriso
  (**@clinicacentrodosorrisosc-code**), que resolvia o mesmo problema no nível do
  card do funil; aqui a peça é o contato, que é a mesma em todo tipo de negócio.

- **Selecionar vários cards do funil e agir neles de uma vez** Mover trinta negócios de etapa deixou de ser trinta arrastes. No quadro do
  funil, cada card ganhou uma caixa de seleção, e o cabeçalho de cada etapa ganhou
  outra que marca a etapa inteira de uma vez. Segurando **Shift**, um clique
  seleciona tudo entre o card anterior e o que você clicou; **Ctrl** (ou **⌘**)
  continua marcando um a um. O clique simples segue abrindo o negócio, como sempre.

  Com algo selecionado, a barra que aparece no rodapé faz o resto: mover para
  outra etapa, aplicar ou tirar etiqueta, excluir — e agora também
  **trocar o responsável para qualquer atendente da equipe**, não só para você.
  Redistribuir a carteira de quem saiu de férias virou uma operação de dois
  cliques.

  Três detalhes que só se percebe usando:

  - A contagem no alto da etapa mostra quantos você marcou dela ("7/23"), para não
    ser preciso conferir card a card.
  - Seleções grandes não esbarram mais num limite invisível: acima de cinquenta, o
    sistema divide sozinho. Se algo falhar no meio, ele diz **quantos** já haviam
    sido alterados, em vez de só "deu erro".
  - A ordem dos cards movidos é preservada na etapa de destino, e eles entram no
    fim dela. Antes, um lote inteiro caía na mesma posição — o quadro se
    reorganizava sozinho a cada atualização, e o primeiro arraste depois disso
    podia jogar um card para um lugar imprevisível. Isso acabou.

  A barra também passou a falar o vocabulário do funil: quem renomeou "Lead" para
  "Cliente" ou "Pedido" vê a própria palavra.

  Nada precisa ser ligado, e nada muda para quem prefere arrastar um por um.

  Isto veio da contribuição de James, da Clínica Centro do Sorriso
  (**@clinicacentrodosorrisosc-code**).

- **Relatório de atividades — o que aconteceu no período, e quem fez** Uma tela nova, **Atividades**, dentro de Análise: o que aconteceu na operação
  nos últimos 7, 30 ou 90 dias. Até aqui o histórico só existia dentro de cada
  negócio — responder "o que a equipe fez esta semana" obrigava a abrir negócio
  por negócio.

  A tela abre com a resposta em três números: quanto do trabalho foi **da equipe**,
  quanto foi **dos agentes de IA**, e quanto foi **automático** — regra, sistema,
  ou a própria pessoa atendida. Um mês inteiro atendido pela IA e um mês inteiro
  atendido pela equipe têm o mesmo resultado no funil e histórias opostas; esta é
  a tela que separa as duas.

  Abaixo, o período em barras por dia (dia parado aparece como buraco, que é a
  informação), o ranking de quem trabalhou, o ranking do que foi feito, e a lista
  dos acontecimentos mais recentes — cada linha com um atalho para o negócio de
  onde ela veio. Quando a lista é cortada, a tela diz que cortou e quantos houve
  no total: período movimentado não vai parecer calmo.

  O dia é agrupado no fuso de quem lê, não no do servidor: o atendimento das 21h
  conta no dia em que aconteceu.

  Cada pessoa vê o que já podia ver — quem atende em modo "só os meus" continua
  vendo só os próprios negócios, e o relatório de uma organização nunca conta a
  atividade de outra.

  Isto veio da contribuição de James, da Clínica Centro do Sorriso
  (**@clinicacentrodosorrisosc-code**).

- **Tarefas com prazo, no CRM** "Ligar de volta na terça" agora tem onde morar. Uma tela nova, em
  **CRM › Tarefas**, guarda o que o time combinou fazer — com prazo, prioridade
  e a opção de prender a tarefa a um negócio.

  A lista separa o que já venceu do que vence hoje, desta semana e mais tarde. E
  há um calendário do mês para quem prefere ver o prazo no lugar dele: clicar num
  dia abre a tarefa já com aquela data.

  Tarefa presa a um negócio deixa uma linha na história dele. Quem abre o card vê
  que há um retorno combinado, em vez de encontrar uma conversa que parou sem
  explicação — e a conclusão fica registrada também.

  Quem só acompanha (papel "visualizador") enxerga o que o time combinou; criar,
  editar e apagar é a partir do papel de atendente.

  Isto veio da contribuição de James, da Clínica Centro do Sorriso
  (**@clinicacentrodosorrisosc-code**), que usou o sistema numa operação real por
  seis semanas e construiu o módulo do zero.

- **Recomeçar do zero os dados de teste da organização** Quem passou dias experimentando — mandando mensagem para o próprio número,
  criando contato de mentira, arrastando negócio no funil — agora limpa tudo antes
  de atender cliente de verdade.

  Em **Configurações › Organização** há a **Zona de perigo**: ela apaga de vez as
  mensagens, conversas, negócios, contatos, agendamentos e pedidos daquela
  organização. Continuam de pé a equipe, as configurações, os funis, os agentes de
  IA e os canais de WhatsApp — o que deu trabalho para configurar não se refaz.

  Só quem administra enxerga o botão, e ele não dispara no clique: é preciso
  digitar o nome da empresa como está cadastrado. O sistema confere esse nome de
  novo no servidor e registra na auditoria quem apagou, quando e quanto.

  Contribuição de Mauricio Garcia (**@maugarciasa**).

### Alterado

- **Nuvemshop sai do menu lateral** A Nuvemshop saiu do menu, por decisão do dono do produto. Nada é apagado: quem
  tem a loja conectada continua conectado, e a tela segue alcançável pela busca.

- **Análise ganhou uma tela de visão geral, e o menu voltou a caber** Com a chegada de **Atividades**, o grupo Análise da barra lateral passou a ter
  cinco telas — e o menu inteiro deixou de caber num notebook comum, obrigando a
  rolar para ver o fim da lista. Grupo que só aparece se você rolar é grupo que
  ninguém sabe que existe. É a mesma história que o CRM viveu com a chegada de
  Tarefas, e tem a mesma resposta.

  Agora a Análise tem sua própria tela de visão geral, igual à que o CRM e o
  Agente de IA já tinham: **Análise › Ver tudo em Análise**. Ela lista as cinco
  telas do grupo com a frase que explica cada uma, separadas entre os números que
  se olham toda semana e o histórico que se consulta quando alguém pergunta por
  quê.

  No menu ficam **Desempenho**, **Meta Ads** e **Atividades** — as três perguntas
  que se refazem toda semana: como foi o mês, quanto custou trazer quem chegou, e
  o que a equipe e a IA fizeram no período. **Evolução da IA** e **Audit Log**
  passaram a morar dentro da visão geral: são visitas de propósito — revisar o
  agente, ou descobrir quem mexeu em quê depois que algo deu errado —, não telas
  de passagem. As duas continuam alcançáveis pela busca (Ctrl/⌘ + K) pelo nome de
  sempre, e nenhum endereço mudou: link salvo continua funcionando.

  Nada muda para quem opera a instalação: nenhuma configuração nova, nenhum passo
  de atualização.

- **O CRM ganhou uma tela de visão geral, e o menu voltou a caber** Com a chegada de **Tarefas**, o grupo CRM da barra lateral passou a ter cinco
  telas — e o menu inteiro deixou de caber num notebook comum, obrigando a rolar
  para ver os últimos grupos. Grupo que só aparece se você rolar é grupo que
  ninguém sabe que existe.

  Agora o CRM tem sua própria tela de visão geral, igual à que o Agente de IA já
  tinha: **CRM › Ver tudo em CRM**. Ela lista as cinco telas do grupo com a frase
  que explica cada uma, separadas entre o que se usa todo dia e o que se define
  uma vez.

  No menu ficam **Funis**, **Contatos** e **Tarefas** — o que se abre toda manhã.
  **Produtos** e **Etapas do funil** passaram a morar dentro da visão geral: são
  telas de montagem (cadastrar o catálogo, desenhar as colunas do funil), não de
  uso diário. As duas continuam alcançáveis pela busca (Ctrl/⌘ + K) pelo nome de
  sempre, e nenhum endereço mudou — link salvo continua funcionando.

  Nada muda para quem opera a instalação: nenhuma configuração nova, nenhum passo
  de atualização.

### Corrigido

- **O aviso de "canal calado" para de ficar preso aberto na Central** Quando a janela de envio do WhatsApp fechava (fora do horário anti-banimento,
  por padrão 7h–22h), a Central mostrava um aviso avisando que as respostas
  estavam esperando a janela abrir. O aviso deveria desaparecer sozinho assim
  que a janela reabrisse — e não desaparecia. Ele ficava aberto o dia inteiro,
  mesmo com o agente respondendo normalmente, dando a impressão de canal (ou
  loja) fechado quando não estava.

  A causa era uma coluna que o código esperava e o banco não tinha:
  `agent_inbox_items.resolved_at`. Toda tentativa de fechar o aviso falhava
  silenciosamente. Agora a coluna existe, e o aviso fecha sozinho no mesmo
  turno em que a janela é encontrada aberta, como sempre foi a intenção.

## [1.14.0] — 2026-09-04

### Adicionado

- **A organização escolhe a própria moeda** Até aqui, todo catálogo era em reais, sem essa escolha aparecer em lugar
  nenhum — mesmo para quem opera em outro país. Em **Configurações › Organização**,
  ao lado de Idioma e Fuso horário, agora há um campo Moeda com real brasileiro,
  peso mexicano e dólar americano.

  O que você escolher ali passa a valer para todo produto cadastrado a partir de
  agora — pelo formulário ou pela importação por planilha — e o preço aparece na
  tela exatamente como o comerciante daquela moeda espera ler: peso mexicano com
  ponto decimal e cifrão na frente, por exemplo, em vez de sair com vírgula e o
  código da moeda colado no número.

  Produto que já estava cadastrado mantém a moeda com que nasceu.

- **Conta confirmada que ficou sem empresa agora tem como terminar o cadastro** Quando a criação da empresa falhava após a confirmação do e-mail, a conta ficava
  sem saída e só destravava pelo banco. Agora cai numa tela que pede o nome da
  empresa e conclui o cadastro. Tela de @prevprocesso-maker.

- **A IA pode ser limitada a atender só leads de origem conhecida** Num número de WhatsApp que também é usado para falar com clientes, fornecedores
  e contatos pessoais, a IA respondia todo mundo assim que um agente era
  publicado. Agora dá para ligar, por canal, o modo "só atende quem eu autorizei":
  a IA fica em silêncio por padrão e só assume a conversa quando o lead veio de
  uma origem elegível — uma submissão nova de formulário, uma campanha
  identificada, ou uma liberação manual pela tela. Histórico antigo, existência do
  contato, conversa anterior ou reinício de um worker nunca autorizam sozinhos.

  Esse limite vale para TODOS os caminhos de resposta automática — o motor do
  agente, o follow-up, o texto fixo de fluxo, o worker de resposta legado e a
  passagem para humano por sentimento. Não há atalho: nenhum deles envia mensagem
  de IA para uma conversa não autorizada.

  Além disso, e independentemente desse modo: quando você responde um cliente à
  mão pelo próprio WhatsApp (celular, ou outra plataforma na mesma conta), a IA
  para naquela conversa para não responder junto.
  **Essa pausa dura uma hora, e se renova a cada mensagem sua.**
  Enquanto você estiver atendendo, a IA continua calada; quando você para, a hora
  corre e ela volta a atender aquela conversa sozinha. Você não precisa lembrar de
  religar nada.

  Se quiser a IA de volta antes da hora, é o botão "devolver ao automático" na
  conversa. E se quiser que ela fique parada por tempo indeterminado, é o mesmo de
  sempre: assumir a conversa pela tela — aí ela só volta quando você devolver.
  Nenhuma dessas coisas apaga a origem do lead.

  Quem não ligar o modo "só atende quem eu autorizei" mantém o comportamento de
  antes para todo o resto.

- **Importar leads de uma planilha** A lista de clientes que já está no Excel agora entra no funil sem digitação. Em
  **Funis**, o botão "Importar planilha" pede um arquivo CSV e cria um negócio por
  linha, na primeira etapa do funil escolhido.

  O importador reconhece os cabeçalhos usuais — nome, telefone, e-mail, valor,
  origem, tags, observação — em português, com ou sem acento, e aceita o
  ponto-e-vírgula que o Excel brasileiro usa. Valor escrito como "R$ 1.200,00"
  entra certo.

  Quando a planilha traz telefone, o contato é criado junto e ligado ao negócio —
  e o mesmo número repetido em várias linhas vira um contato só, não vários.

  Nada é aceito no escuro: ao terminar, a tela mostra quantos negócios entraram,
  quantos contatos foram criados, quais colunas o importador não reconheceu e
  quais linhas foram recusadas, com o motivo e o número da linha como você a vê na
  planilha. Uma linha com erro não derruba as outras.

  Há uma planilha modelo para baixar, para quem prefere começar do formato certo.

  Isto veio da contribuição de James, da Clínica Centro do Sorriso
  (**@clinicacentrodosorrisosc-code**).

- **O contato ganha campos personalizados do seu nicho** Os campos que você define em Funis › Campos personalizados passam a aparecer em
  Contatos › Editar, e são apagados quando o contato é anonimizado. Campos de
  @prevprocesso-maker.

### Alterado

- **A conferência de código que roda antes de cada versão para de ser interrompida pelo relógio** Nada muda na sua instalação: nenhuma configuração nova, nenhum passo de
  atualização, nenhuma tela diferente. O que mudou fica do nosso lado — e é o
  mesmo tipo de conserto que a conferência de tela já tinha recebido, agora feito
  onde ele ainda faltava.

  Antes de qualquer correção entrar no produto, uma bateria confere o código
  inteiro: tipos, estilo e sete mil verificações automáticas. Ela tem um tempo
  máximo, e vinha sendo **cortada no meio** — não porque a conferência tivesse
  crescido, mas porque o preparo da máquina que a roda ficava esperando um
  servidor de terceiros. Medido em 95 execuções: a conferência em si nunca passou
  de 10 minutos, e a espera do preparo chegou a 7.

  Corte por tempo não distingue "quebrou" de "demorou". Quando ele acontece, a
  correção não é reprovada nem aprovada: ela volta para a fila, e o conserto que
  você espera chega mais tarde sem que nada tivesse dado errado. Pior: quem
  contribui de fora vê a própria proposta marcada como reprovada sem ter feito
  nada errado.

  O preparo passa a guardar o que baixou e não depende mais daquele servidor no
  caminho normal. O limite de tempo continua onde estava — é ele que avisa, da
  próxima vez, que a conferência cresceu de verdade.

- **A conferência de tela que roda antes de cada versão para de ser interrompida pelo relógio** Nada muda na sua instalação: nenhuma configuração nova, nenhum passo de
  atualização, nenhuma tela diferente. O que mudou fica do nosso lado — e vale
  escrever porque é ele que decide quando um conserto chega até você.

  Antes de qualquer versão sair, uma bateria abre o sistema num navegador de
  verdade e refaz as telas uma a uma: login, funil, agenda, atendimento,
  follow-up. Ela roda em duas metades ao mesmo tempo, e as duas metades vinham
  crescendo desequilibradas — uma terminava com folga de sobra e a outra chegava
  ao tempo máximo e era **cortada no meio**.

  Corte por tempo não distingue "quebrou" de "demorou". Quando ele acontece, a
  correção não é reprovada nem aprovada: ela volta para a fila, e o conserto que
  você espera chega mais tarde sem que nada tivesse dado errado.

  As duas metades foram redistribuídas pelo tempo medido de cada teste, e não pelo
  número deles. A folga voltou, e o limite de tempo continua onde estava — é ele
  que avisa, da próxima vez, que a bateria cresceu de novo.

- **O Inbox e a barra lateral ficaram mais fáceis de ler** A coluna da esquerda do Inbox empilhava quatro controles em caixa — busca,
  filtro de número, filtro de tag, abas espremidas num quadro cinza e uma linha
  inteira só para o interruptor "Apenas não lidos". E cada conversa tinha uma
  altura diferente da vizinha, porque o contador de não lidas vivia numa terceira
  linha que às vezes existia e às vezes não.

  Agora a busca é uma pílula com o filtro "Não lidos" ao lado, na mesma linha; as
  abas viraram uma faixa sublinhada que cabe na largura da coluna; e cada conversa
  tem duas linhas fixas — nome e hora em cima, prévia e contador embaixo. A
  conversa não lida vem em negrito, e a que está aberta ganha uma barra lateral na
  cor da marca. Selos de tag, de bloqueado e de número de entrada só ocupam uma
  terceira linha quando existem de fato.

  O ícone de robô na prévia passou a seguir a mesma regra: só aparece quando
  distingue alguma coisa. Na aba "Automático", onde toda conversa já é do robô,
  ele parou de se repetir em cada linha.

  Os rótulos em CAIXA ALTA espalhados pelo Inbox — cabeçalhos do painel do
  contato, remetente na bolha, nota interna, divisor de dia — viraram texto normal
  em negrito. Mesma hierarquia, menos esforço para ler.

  Os filtros de número e de tag agora são pílulas na mesma linguagem da busca, e
  ganham cor de destaque quando estão filtrando alguma coisa. Antes eram duas
  caixas de formulário empilhadas, iguais entre "filtrando" e "sem filtro".

  A tela de quando nenhuma conversa está aberta ganhou um ícone e o lembrete de
  que dá para andar pela lista com as teclas J e K.

  Na barra lateral, cada grupo — Atendimento, CRM, Agente de IA, Canais, Análise —
  agora se recolhe clicando no título, e o navegador lembra quais você fechou.

  Nada muda para quem opera a instalação: nenhuma configuração nova, nenhum passo
  de atualização.

  Isto veio da contribuição de Maurilio Garcia (**@maugarciasa**), no PR #556.

### Corrigido

- **Buscar no Inbox por um nome com vírgula ou parêntese deixa de derrubar a tela** Quem tem clientes cadastrados como "Sobrenome, Nome" — que é como boa parte das
  agendas importadas vem — não conseguia buscá-los: a tela dava erro em vez de
  lista.

  E não era preciso ter a vírgula no cadastro. Bastava o atendente digitá-la na
  busca.

- **Buscar um nome comum no Inbox deixa de derrubar a tela** Numa base com muitos contatos, buscar um nome comum — "ana", "silva" — fazia o
  Inbox **parar de abrir**, com erro de servidor. Buscar por DDD tinha o mesmo
  efeito, porque quatro dígitos casam todos os celulares de uma cidade.

  Não era lentidão nem lista incompleta: era a tela quebrando, e justamente onde
  quem atende passa o dia.

  Agora a lista de contatos que casam é cortada pelo tamanho que cabe na consulta.
  Numa busca muito ampla o resultado pode não trazer todos — mas a tela **abre**,
  e a busca pelo conteúdo da conversa continua rodando ao lado.

- **A chave da OpenRouter passa a ser conferida de verdade antes de a tela dizer que está validada** Ao cadastrar uma chave da OpenRouter em **Agente de IA › Credenciais**, o sistema conferia
  a chave contra o catálogo de modelos do provedor — um endereço que responde a
  qualquer um, com chave errada ou sem chave nenhuma. Na prática, qualquer texto
  colado ali era gravado como credencial validada, e o cartão passava a mostrar
  "Validada" com o final da chave ao lado.

  O erro só aparecia depois, na primeira mensagem que o agente tentava responder,
  e aparecia como "User not found." — um texto que não fala em chave nem em
  credencial. Quem procurava a causa olhava o modelo, o provedor, o próprio
  atendimento; a tela, enquanto isso, afirmava que a peça quebrada estava boa.

  Agora a prova é feita contra o endereço que exige a credencial. O catálogo
  continua sendo lido em seguida, porque é dele que sai a lista de modelos que a
  tela mostra — ali ele é dado, não prova. E catálogo fora do ar não recusa mais
  uma chave que já provou ser válida: seria trocar um erro de credencial por um de
  indisponibilidade, e mandar quem opera caçar defeito na chave certa.

  Uma ressalva sobre em que versão isto entrou: a correção já está no ar desde a
  **1.13.0**. O que chega atrasado é esta nota — a mudança foi publicada sem ela,
  e por isso não apareceu na lista daquela versão.

  Chave boa continua sendo aceita do mesmo jeito, e não há passo de atualização.
  A única coisa que vale conferir é o que foi cadastrado antes: se a sua chave da
  OpenRouter é anterior à 1.13.0 e o atendimento falha sem motivo aparente, abra
  **Agente de IA › Credenciais** e use o botão de revalidar — as setas em círculo, no
  cartão da credencial. A resposta que ele dá agora é real.

  Isto veio da contribuição de **@Elevstudio-Dev**.

- **O aviso de erro da importação de planilha volta ao raio de borda do produto** A caixa de aviso da tela de importar leads estava com o canto arredondado pela
  metade — 4px em vez dos 8px que o resto do produto usa. É pequeno e é visível:
  ela fica ao lado de outros blocos com o raio certo.

  A causa é da migração para o Tailwind 4, que mudou o significado de `rounded`
  puro. Quem escreveu a tela usou o nome que valia antes.

- **O bloco "Ocupado" da agenda do Google sai da lista de próximos, onde os botões não funcionavam** Os horários ocupados na sua agenda pessoal do Google apareciam também na lista
  **Próximos**, com **Remarcar** e **Cancelar** ligados — como se fossem
  compromissos da empresa. Não eram, e os botões não tinham como funcionar:
  clicar em Cancelar dava erro e nada acontecia.

  Agora esses blocos aparecem **só na grade**, que é onde servem: mostram o
  horário tomado, não abrem e não arrastam. A lista de próximos volta a ter só o
  que sua equipe pode remarcar ou cancelar de verdade.

  O nome do compromisso particular continua não aparecendo em lugar nenhum.

- **A troca de senha pela linha de comando volta a encontrar o usuário** Quem perde o acesso a uma instalação sem SMTP — o estado normal de um self-host
  recém-instalado — só tem um caminho de volta: o `reset-password.sh` do kit. Ele
  não funcionava para **ninguém**. Não era intermitente nem dependia do e-mail:
  qualquer endereço, existente ou não, recebia a mesma resposta seca de "usuário
  não encontrado", e a pessoa ficava trancada do lado de fora do próprio sistema.

  A causa era uma consulta escrita na sintaxe errada. O script pedia ao servidor de
  autenticação um filtro no formato do banco (`email.eq.<endereço>`), e esse
  servidor não fala esse formato — ele usa a expressão inteira como texto de busca.
  Como nenhum e-mail contém o pedaço `email.eq.`, a busca não achava nada, sempre.

  Agora a consulta vai no formato que o servidor entende. E, como a busca dele é por
  trecho do endereço, o script passou a exigir o e-mail **inteiro** antes de aceitar
  o resultado: pedir `ana@empresa.com` também traz `mariana@empresa.com`, e entregar
  a pessoa errada a um comando que TROCA SENHA seria pior que não achar ninguém. Na
  dúvida ele não devolve nada — quem chama vê "não encontrado", que é ruim mas se
  resolve; a senha de outra pessoa trocada, não.

  Quem opera uma VPS não precisa fazer nada além de atualizar. Nenhuma configuração
  muda, nenhum arquivo precisa ser editado à mão.

- **O compromisso marcado aqui passa a aparecer na Agenda do Google — e o que está ocupado lá aparece aqui** Quem conectou a Agenda do Google tinha a integração **ligada e sem efeito nenhum**.
  Valia nas duas direções, e nada na tela dizia isso.

  **Nada saía daqui.** O compromisso era marcado, o sistema tentava criá-lo lá a
  cada cinco minutos, e o Google recusava todas as vezes — por um detalhe de
  formato. O erro era registrado só como "HTTP 400", sem o motivo que o Google
  mandava junto. Por isso a falha durou tanto: dava para ver que não funcionava, e
  não dava para saber por quê. Isso nunca funcionou em instalação nenhuma; os
  compromissos já marcados sobem na próxima sincronização.

  **E o que estava ocupado lá não era desenhado aqui.** O horário já era
  respeitado — ninguém conseguia marcar em cima —, mas o bloco não aparecia na
  grade. O dono via a agenda vazia e o horário indisponível ao mesmo tempo. Agora o
  bloco aparece, marcado como *Ocupado*.

  O **nome** do evento particular continua não aparecendo, de propósito: a agenda
  conectada é pessoal de quem atende, e esta tela é vista pela gestão.

  **Quando o Google recusa o acesso**, a tela deixa de mandar "tente de novo" —
  conselho que não funcionaria, porque a causa costuma ser a API do Google Agenda
  desligada no projeto do Google Cloud. Agora ela diz onde ligar.

  Para quem opera, nada muda no dia a dia.

  O conserto é de @Clalber, que diagnosticou os três defeitos e provou a correção
  com tráfego real.

- **Anonimizar um contato retoma de onde parou, em vez de dizer que já foi** A anonimização de um contato remove os dados pessoais em três lugares: o
  cadastro do contato, os títulos dos negócios dele e o histórico de atividades.
  Se a operação era interrompida no meio — o navegador desistindo, o servidor
  reiniciando —, o primeiro lugar ficava pronto e os outros dois não.

  E não havia como terminar: clicar em "Anonimizar" de novo respondia **"já anonimizado"**
  e não fazia mais nada. O contato ficava para sempre com nome de
  cliente visível dentro dos negócios e do histórico — que é exatamente o dado que
  a anonimização existe para remover, e que a lei dá prazo para remover.

  Pior: nesse estado a tela **não mostra botão nenhum** — assim que o contato
  consta como anonimizado, o botão dá lugar a um aviso. Não havia como pedir a
  retomada nem sabendo que ela era necessária.

  Agora a verificação diária do sistema encontra sozinha as anonimizações que
  ficaram pela metade e termina o serviço, sem ninguém precisar procurar contato
  por contato. Como a lei dá prazo, esse conserto não podia depender de alguém
  lembrar de clicar. Rodar de novo num contato já inteiro não escreve nada, e o
  registro de auditoria mostra o que foi realmente feito, em qual contato e em que
  dia — separado da execução original, para a data em que o titular exerceu o
  direito não ser sobrescrita.

- **Configuração de fila malformada deixa de ser confundida com serviço fora do ar** Aspas coladas no endereço da fila eram acusadas como "serviço fora do ar",
  mandando reiniciar um serviço que estava de pé. A página de saúde agora aponta a
  configuração. Achado de @prevprocesso-maker.

- **O agente para de achar que está fechado por causa do fuso** O agente recebia o horário de cada mensagem do histórico em UTC, e não no fuso
  da sua organização — três horas à frente, para quem está no horário de
  Brasília. Uma mensagem enviada às 15:45 chegava até ele como 18:45.

  Isso só doía em agentes instruídos a conferir o relógio antes de responder:
  eles concluíam que já era fora do expediente e respondiam "estamos fechados",
  citando na mesma frase o horário de atendimento dentro do qual o cliente ainda
  estava. O erro passou despercebido porque o resto do agente já mostrava a hora
  certa — só o horário das mensagens do histórico saía errado. Foi visto em
  produção em dois dias diferentes, com clientes reais recebendo "estamos
  fechados" em pleno horário comercial.

  Agora o horário de cada mensagem chega ao agente já no fuso da sua organização,
  o mesmo que ele usa para saber que dia e que horas são.

- **A proteção de envio volta a aceitar a data de hoje** Em **Conexões › Proteção de envio**, informar hoje em "este número é usado
  desde" era recusado durante a manhã inteira: até as 9h no relógio de quem
  opera no Brasil, salvar devolvia *"Campos inválidos."* e não gravava nada — nem
  a janela de horário, nem o intervalo entre envios, nem o teto diário que você
  tinha acabado de mudar na mesma tela.

  O motivo: o campo pergunta um DIA, mas a verificação o comparava com a hora
  exata em Londres. Um dia não tem hora — ele começa em horários diferentes em
  cada parte do mundo —, e por isso "hoje" só era aceito depois do meio-dia
  londrino. Agora a verificação compara dias com dias, e só recusa a data que
  ainda não chegou em canto nenhum do planeta.

  O calendário do campo também parou de oferecer o dia errado: depois das 21h ele
  mostrava amanhã como escolha possível.

  Data futura continua recusada, e data antiga continua sendo o caso normal — é
  informando a data antiga que um número usado há meses deixa de ser tratado como
  recém-criado e sai do teto de 20 envios por dia.

- **A mensagem de erro do WhatsApp deixa de repetir a resposta crua do serviço** Ela vinha com um pedaço da resposta crua do WhatsApp colado no fim — texto de
  outro programa, que pode trazer telefone de cliente ou o endereço do servidor.
  Agora diz só a operação e o código do erro. Achado de @prevprocesso-maker.

- **O painel de IA para de avisar que um modelo não enxerga imagens quando ele enxerga** Duas informações erradas no painel de provedores, e as duas faziam quem opera
  tomar decisão contra o que o sistema realmente faz.

  **A primeira:** o painel avisava que um modelo "não enxerga imagens" e que fotos
  e comprovantes do cliente seriam ignorados — sobre modelos que enxergam, e num
  sistema onde a leitura estava funcionando. Na mesma instalação em que o aviso
  aparecia, o print que o cliente enviou virou descrição correta para o atendente.

  O painel lia uma tabela de catálogo; o atendimento lia outra coisa. Agora os
  dois respondem pela mesma fonte, e o painel não pode mais discordar do que
  acontece de verdade. Onde o sistema não conhece o modelo — o seu, ou um de um
  serviço próprio —, o catálogo continua sendo a resposta, e a falta de informação
  continua sendo dita como falta de informação, não como "não funciona".

  **A segunda:** quem usa a OpenRouter tinha o problema INVERTIDO — e ele é pior,
  porque não tem sintoma. Ali o sistema não sabia dizer se um modelo enxerga: ele
  olhava só o começo do nome. Como `openai/gpt-4o` enxerga e `openai/gpt-3.5-turbo`
  não, e os dois começam igual, um palpite pelo começo do nome erra metade das
  vezes — e a OpenRouter já informa a resposta certa, modelo por modelo, quando o
  catálogo é sincronizado na instalação.

  O efeito prático era duplo. O painel deixava de avisar quando o aviso era
  verdadeiro, então quem opera achava que o comprovante do cliente estava sendo
  lido e não estava. E o atendimento chegava a enviar a imagem para um modelo que
  não a aceita, o que fazia a resposta daquela mensagem falhar. Agora, quando a
  OpenRouter informa a capacidade, é ela que vale — e quando não informa, o
  sistema volta a dizer que não sabe, em vez de afirmar.

  **A terceira:** o ponto "Ouvir o áudio do cliente" mostrava um modelo de
  conversa, com "usando o padrão da organização" — ao lado do próprio texto do
  ponto, que diz que a transcrição usa o padrão da OpenAI. A mesma tela afirmava
  duas coisas incompatíveis, e modelo de conversa não transcreve áudio.

  Agora ele mostra o que de fato transcreve. Trocar o modelo de conversa nunca
  mudou nada ali; o que muda é a tela parar de sugerir que mudaria.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização. O que muda é que o painel volta a descrever
  o sistema que está rodando.

- **Salvar o rascunho de um agente para de escrever por cima de um rascunho antigo** Na tela de um agente, "Salvar rascunho" podia gravar numa versão **diferente**
  da que estava aberta na tela — e apagar, no caminho, um rascunho antigo que a
  própria tela prometia estar guardado.

  O estado que produzia isso é comum e tem um gatilho conhecido: quem tinha
  trabalho em andamento num rascunho e usou o botão **Reverter**, na aba
  Histórico. Reverter cria uma versão nova e a publica na hora; o rascunho que
  existia fica, a partir dali, "atrás" da versão publicada. A tela sabe disso e
  avisa, no selo ao lado do nome do agente: *"o rascunho v5 é anterior a esta
  versão e foi superado por ela — ele continua no Histórico."*

  Só que o servidor não sabia. Ele procurava "o rascunho de maior número" e
  gravava ali. Duas consequências, nenhuma delas com mensagem de erro:

  - **O trabalho parecia sumir.** O aviso verde dizia "Rascunho v5 salvo.", a
    página recarregava, e a tela voltava a mostrar o texto anterior — porque ela
    não reabre um rascunho superado, e o botão de publicar também não o oferece.
    Quem estava editando via "salvo" e nada mudando, sem ter o que fazer a
    respeito.
  - **O Histórico perdia conteúdo, em silêncio.** Aquele rascunho v5 é um
    retrato: a linha dele no Histórico existe para mostrar o que estava escrito
    ali. Regravá-lo trocava esse conteúdo por um texto que ninguém rascunhou
    naquele momento, sem aviso e sem volta.

  Agora o servidor decide em qual versão escrever pela **mesma regra** que a tela
  usa para decidir qual versão abrir. Quando o rascunho existente está superado,
  a gravação nasce numa versão nova — que é a que a tela reabre e o botão publica
  — e o rascunho antigo fica intacto no Histórico, como estava prometido.

  Junto vem um cuidado que não aparece na tela mas decide o resultado: quem é a
  versão publicada passa a ser sempre o **ponteiro que o atendimento executa**, e
  não o rótulo "publicada" gravado na linha da versão. Os dois já se contradizem
  em instalações reais, e a resposta otimista era a errada.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização, nenhuma mudança no banco. O que muda é que
  "salvei" volta a significar "está salvo onde você está vendo".

- **Os e-mails de acesso deixam de apontar para um endereço que não existe** Numa instalação feita pelo caminho documentado, os e-mails de recuperação de
  senha, de confirmação de cadastro e de aceite de convite chegavam com um link
  para `localhost:3000` — um endereço que só existe na máquina de quem programa.
  O e-mail chegava, a pessoa clicava, e o navegador dizia que a página não existe.
  Na prática, **ninguém conseguia redefinir a própria senha.**

  O endereço certo mora no painel do Supabase, e o instalador já sabia configurá-lo
  sozinho — só que precisava de um token que ele nunca pedia. O aviso existia, mas
  saía no meio de um registro de dez minutos, logo antes de uma tela verde dizendo
  "Instalação concluída". Ninguém voltava para ler.

  Agora o instalador pergunta esse token. Ele é opcional e **não fica salvo** —
  abre a conta inteira do Supabase, então é usado uma vez e descartado, e nem
  sequer entra no rascunho que guarda suas respostas para o caso de a instalação
  ser interrompida. Por isso, se você recomeçar uma instalação, ele é a única
  pergunta que volta a ser feita; a tela diz isso na hora, e apertar Enter pula.

  Quem preferir pular continua podendo: a instalação termina repetindo o passo que
  falta, com o seu domínio já preenchido, em vez de deixar a descoberta para o dia
  em que alguém esquecer a senha. E quando o passo automático roda mas o endereço
  não fica como este sistema precisa — porque o seu projeto já tinha outro
  endereço escolhido, por exemplo —, ele passou a dizer isso em vez de terminar
  com um "pronto" verde.

  **Se você já tinha instalado antes desta versão**, a próxima atualização mostra
  esse mesmo passo uma vez, com o seu domínio preenchido, e não repete depois.

- **Sete alertas de segurança em bibliotecas de terceiros foram fechados** O GitHub apontava sete alertas de segurança em bibliotecas que o DeskcommCRM não
  usa diretamente — elas chegam junto com outras que ele usa. São quatro em
  `fast-uri` (confusão de endereço ao normalizar uma URL malformada), dois em `qs`
  (contorno do limite de tamanho de lista e travamento por entrada preparada) e um
  em `browserslist`.

  As três entraram no piso de versão que o projeto já mantém para casos assim, sem
  subir de versão maior: `fast-uri` 3.1.7, `qs` 6.16.0 e `browserslist` 4.28.8.

  Nada muda para quem opera a instalação: são correções de bibliotecas internas,
  sem migration e sem passo de atualização.

  Isto veio da contribuição de Maurilio Garcia (**@maugarciasa**), no PR #556.

- **A quebra de mensagem em bolhas não corta mais um valor em reais no meio** Com "quebrar resposta em várias mensagens" ligado, o agente tratava qualquer "." como fim de
  frase — inclusive o "." que separa milhar num preço em reais ("R$ 10.990"). O valor virava
  duas "frases" ("R$ 10." e "990 no cartão…"), que às vezes iam para bolhas de WhatsApp
  SEPARADAS (o cliente que via só a primeira lia "R$ 10" como o preço fechado de um produto de
  R$ 10.990) e às vezes eram remendadas com um espaço a mais ("R$ 7. 990").

  Agora um "." só conta como fim de frase quando não está entre dois dígitos.

## [1.13.0] — 2026-09-04

### Alterado

- **O CRM instala em Postgres 15, não só em 17** Até agora a instalação exigia Postgres 17. Quem tentasse usar um banco 15 ou 16
  — o padrão de boa parte dos painéis de VPS e dos templates prontos de Supabase
  — via a montagem do banco parar no meio, e a instalação terminava sem as
  tabelas.

  A exigência nunca foi uma decisão de projeto. O arquivo que monta o banco é
  gerado automaticamente a partir de um servidor de referência, e esse servidor
  rodava a versão 17; ao ser gerado, o arquivo levou junto nove linhas com uma
  permissão que só existe nessa versão. Nenhuma parte do sistema usa essa
  permissão. Bastava o banco não reconhecê-la para o arquivo inteiro ser
  recusado — e um arquivo recusado é um banco vazio, não um banco incompleto.

  As nove linhas saíram. A permissão que sobrou em cada uma é exatamente a mesma
  de antes, então nada muda no comportamento nem na proteção das tabelas de
  auditoria, que continuam não aceitando alteração nem exclusão.

  Quem já roda o CRM não precisa fazer nada: o Postgres 17 segue funcionando
  igual. O que mudou é que 15 e 16 passaram a funcionar também.

### Corrigido

- **A busca do Inbox passa a achar pelo nome e pelo telefone do cliente** Digitar o nome de um cliente na caixa de busca do Inbox não trazia a conversa
  dele — a busca olhava só o texto das mensagens. Na prática, achar uma conversa
  pelo nome só funcionava por acidente: se o nome tivesse sido escrito dentro de
  alguma mensagem.

  Para quem atende, procurar pelo nome é o caso mais comum — bem mais frequente
  que lembrar um trecho exato de mensagem. E com alguns milhares de contatos
  importados, a única alternativa era rolar a lista.

  Agora a busca cobre nome, telefone e o texto das mensagens ao mesmo tempo. O
  campo passa a dizer isso, em vez de prometer só mensagens.

  Contato anonimizado continua fora da busca por nome — anonimizar é definitivo.

- **A inteligência artificial não se cala mais por três horas depois de responder** Sempre que o CRM enviava uma mensagem pelo WhatsApp, o próprio WhatsApp
  devolvia um eco dela de volta. O sistema lia esse eco como se um atendente
  humano tivesse respondido pelo celular, e **desligava a IA por três horas.**

  Ou seja: a IA se calava por ter falado. O cliente ficava sem resposta e a tela
  mostrava **"Automático pausado"** — estado legítimo, que ninguém investiga,
  porque é exatamente o que aparece quando alguém assume a conversa de propósito.

  Atingia qualquer instalação e qualquer conversa, sem depender de configuração.

  Agora o sistema distingue o eco do próprio envio de uma digitação de verdade. E
  a distinção só protege o silêncio: a mensagem continua sendo gravada como
  sempre, porque perder uma mensagem é pior do que registrar uma a mais.

  Quando o atendente responde mesmo pelo celular, a IA continua se calando — essa
  parte não mudou.

- **A proteção de envio volta a salvar sem a data do número** Em **Conexões › Proteção de envio**, ajustar o horário de envio e salvar sem
  preencher "este número é usado desde" devolvia *"Falha ao salvar os knobs."* e
  não gravava nada — nem os campos que você tinha acabado de mudar.

  Isso atingia toda instalação nova, porque essa data começa em branco. E a
  armadilha era dupla: sem os limites salvos, o sistema trata o número como
  recém-criado e libera pouco por dia — exatamente o teto que a pessoa abriu a
  tela para corrigir.

  Agora o campo em branco significa o que a tela sempre prometeu: em número novo,
  ele é tratado como recém-criado. E, se você já tinha informado uma data antes,
  limpar o campo não a apaga — para trocá-la, informe outra. O texto de ajuda da
  tela passa a dizer isso.

  Junto vai um conserto de diagnóstico: quando o banco recusa um campo, o motivo
  passa a viajar junto do erro em vez de virar um "falha ao salvar" sem dono.

- **A atualização volta a chegar quando alguém aprova outra coisa durante o fechamento da versão** Uma versão do sistema é fechada em duas etapas: primeiro o time monta a lista do
  que entrou, depois aprova essa lista. Entre uma coisa e outra, qualquer outra
  melhoria aprovada no meio do caminho fazia o fechamento **desistir em silêncio**
  — a versão aparecia na lista de novidades, mas nunca era publicada de verdade.

  O efeito para quem tem o sistema instalado era o pior tipo: nada de errado
  aparecia em lugar nenhum. O painel não acusava, o histórico de versões mostrava
  a versão nova como se existisse, e a atualização simplesmente nunca chegava. Foi
  o que aconteceu com a versão 1.11.1: ela consta no histórico desde 31 de agosto e
  nunca existiu como pacote — nenhuma instalação a recebeu.

  Agora o fechamento reconhece a si mesmo por outro sinal, que não depende de o
  resto do time parar de trabalhar enquanto a versão fecha. E, se alguma coisa
  estranha acontecer nesse momento, o processo **falha alto** em vez de passar
  batido — que é o que teria feito alguém perceber a 1.11.1 no mesmo dia, e não
  duas semanas depois.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização. O que muda é que "a versão saiu" volta a
  significar que ela saiu.

- **Áudio que demora para transcrever não faz mais o agente dizer "não entendi"** Um cliente mandou um áudio perguntando sobre troca de peça de uma moto elétrica. A
  transcrição terminou certinha — mas 18 segundos tarde demais: o agente já tinha
  respondido "recebi seu áudio, mas não consegui identificar o conteúdo", e o cliente
  teve que digitar a pergunta de novo.

  A causa era um teto fixo de 45 segundos de espera pela transcrição antes de o turno
  seguir sem o texto. Medindo as transcrições reais desta instalação, 45s não é raro
  de estourar em áudios normais — só é curto demais para a cauda longa (minutos, quando
  há retry por falha transitória), que nenhum teto razoável cobre sem o cliente esperando
  minutos pela primeira resposta.

  O teto passou para 120 segundos, o suficiente para cobrir esse tipo de atraso comum sem
  impor uma espera longa em todo áudio. Para quem opera uma instalação, nada muda no dia
  a dia.

- **Uma instabilidade passageira do provedor de IA deixa de matar o atendimento na primeira rajada** Quando o provedor de IA responde "calma, você está mandando rápido demais" — um
  limite temporário que costuma passar sozinho em menos de um minuto —, o sistema
  tenta de novo. Ele tinha direito a cinco tentativas, e usava as cinco no mesmo
  segundo: a conversa voltava para a fila já liberada, era pega outra vez na
  mesma volta, e assim por diante. O limite não teve um instante sequer para
  ceder, e a conversa ia para a lista de casos que precisam de gente com um aviso
  crítico na Central.

  Medido numa instalação real em 31/08: 49 atendimentos descartados em rajadas de
  poucos segundos, todos pelo mesmo motivo passageiro.

  Agora cada nova tentativa espera mais que a anterior — 10 segundos, depois 20,
  depois 40, depois 80 —, o que dá ao provedor tempo de se recuperar antes da
  próxima. Na prática, a instabilidade que antes queimava as cinco chances em um
  segundo agora tem mais de dois minutos para passar, e o atendimento continua
  sozinho quando ela passa.

  Para quem opera, nada muda: não há configuração nova, nenhum passo de
  atualização e nenhum ajuste no arquivo de ambiente. O que muda é a Central
  ficar com os avisos que importam, em vez de encher de casos que se resolveriam
  sozinhos.

- **O endereço interno do seu servidor deixa de aparecer na página pública de saúde** O sistema tem um endereço público que responde se ele está de pé — usado por
  monitoramento e pelo suporte. Ele já era cuidadoso: escondia de quem não tem a
  chave interna o endereço da conexão do WhatsApp e do serviço de fila, porque
  esse endereço é justamente o que alguém precisaria para tentar bater na porta
  deles.

  O cuidado tinha um furo. Quando o arquivo de configuração ficava com o endereço
  numa forma inválida — sem o `https://` na frente, ou com aspas sobrando, que são
  os dois erros mais comuns de quem instala —, a mensagem técnica da falha vinha
  com o endereço dentro, e essa mensagem **saía por inteiro** para qualquer pessoa
  que abrisse a página. O sistema fechava a porta da frente e deixava a mesma
  informação na janela do lado.

  Agora quem não tem a chave interna vê apenas que a consulta falhou, e **por quê**:
  se não achou o servidor, se foi recusado, se demorou demais, se a
  credencial não passou. Isso é o que serve para monitorar. O texto técnico
  completo continua saindo inteiro para quem tem a chave, que é quem precisa dele
  para consertar.

  Para quem opera, nada muda: nenhuma configuração nova, nenhum passo de
  atualização. Se você tinha algum alerta lendo o texto da mensagem de erro, ele
  passa a ler o motivo em vez do texto.

  O achado é de @prevprocesso-maker, que percebeu o furo instalando o sistema para
  um cliente.

- **Instalar pelo canal padrão não mistura mais versões entre os serviços** O DeskcommCRM roda três serviços que saem do mesmo código — o aplicativo, o
  trabalhador de fundo e o agendador. Quem instala pelo canal padrão espera os
  três na mesma versão.

  Até agora cada um deles avançava o canal por conta própria, ao terminar de ser
  publicado, sem saber se os irmãos tinham conseguido. Quando a publicação de um
  falhava por um problema de infraestrutura, os outros dois seguiam em frente — e
  quem instalasse naquela janela recebia uma instalação **misturada**, com peças
  de versões diferentes. Aconteceu de verdade no fechamento da versão anterior.

  Agora o canal só avança depois que as três imagens estão publicadas e o
  aplicativo provou que sobe. Se qualquer uma falhar, o canal fica onde estava —
  uma versão inteira e velha, em vez de uma nova pela metade.

  E o fechamento de cada versão passa a conferir isso antes de dar por concluído:
  não basta as imagens existirem, o canal precisa apontar para elas.

  Nada muda para quem já tem uma instalação funcionando.

- **Loja com catálogo grande volta a achar o próprio produto** Numa loja com muitos produtos cadastrados, o atendente de IA podia responder
  **"não temos"** para um produto que a loja tem. E não havia como perceber: a
  resposta era educada, o sistema não registrava erro nenhum, e o mesmo produto às
  vezes aparecia na busca seguinte.

  A causa é que a busca consultava um lote do catálogo sem definir a ordem. Sem
  ordem, o banco devolve as linhas que quiser — e o produto pedido podia
  simplesmente não estar no lote que veio. O limite real também era metade do que
  o sistema pedia.

  Agora a busca percorre o catálogo em páginas, na ordem do código, até encontrar
  ou terminar. E, se o catálogo for grande demais para varrer inteiro, o atendente
  **para de dizer que a loja não tem**: ele diz que não encontrou no que
  conseguiu consultar e que vai confirmar com a equipe.

  A diferença importa para quem está comprando: "não temos" encerra a conversa,
  "vou confirmar" não.

- **Fechar um negócio parou de avisar duas vezes, e o card não some mais numa coluna arquivada** Toda vez que alguém marcava um negócio como ganho ou perdido, o sistema
  registrava o acontecimento **duas vezes**: uma pelo banco, que já fazia isso
  sozinho, e outra pelo aplicativo, que não sabia que o banco já tinha feito.
  Enquanto ninguém escutava esse registro, a duplicata era só ruído guardado. Ela
  deixou de ser inofensiva quando as notificações no navegador passaram a escutar
  exatamente esse aviso — daí em diante, um único negócio fechado tocava duas
  vezes no celular de quem estava acompanhando.

  Junto vinham duas coisas menores e do mesmo tipo, do jeito silencioso que
  incomoda mais do que erro barulhento:

  - Um funil cujo estágio de fechamento tinha sido **arquivado** continuava sendo
    usado. O negócio era fechado numa coluna que ninguém mais vê, sem aviso
    nenhum. Agora o sistema recusa e diz que falta um estágio de fechamento no
    funil, que é o que de fato está acontecendo.
  - O card fechado caía em **posição aleatória** na coluna final, em vez de ir para
    o fim dela. Quem trabalha olhando o quadro perdia o negócio de vista.

  Para quem opera, nada muda no dia a dia: nenhuma configuração nova, nenhum passo
  de atualização, nenhum dado a corrigir. O que muda é que o aviso passa a sair uma
  vez, e que fechar num funil mal configurado avisa em vez de sumir.

  O achado é de @prevprocesso-maker, que instalou o sistema para um cliente e
  percebeu a emissão em dobro lendo o próprio código.

- **O atendente de IA passa a enxergar os compromissos já marcados do cliente** O atendente de IA marcava uma reunião e, minutos depois, agia como se ela não
  existisse: dizia que o horário estava ocupado por outra pessoa quando o ocupante
  era a reunião do próprio cliente.

  A causa é simples: o contexto que o agente recebe a cada mensagem trazia o
  histórico, as anotações e o estágio do funil — e **nenhuma agenda**. Ele só
  sabia dos compromissos se fosse consultá-los, e não tinha por que desconfiar de
  que precisava.

  Agora o contexto de cada conversa traz os compromissos futuros daquele contato,
  com data, horário e título. Se houver mais do que cabe, ele diz que a lista está
  incompleta em vez de deixar o agente concluir que aquilo é tudo.

  Compromissos cancelados ficam de fora: um compromisso desmarcado nessa lista
  faria o agente confirmar ao cliente uma reunião que não existe mais.

- **O agente para de dizer que o cliente não tem nada marcado quando tem** O atendente de IA podia marcar uma reunião e, minutos depois, dizer ao próprio
  cliente que **ela não existia** — pedindo desculpas por tê-la marcado. Não havia
  erro em lugar nenhum: a consulta era válida e devolvia "nenhum compromisso", que
  é uma resposta legítima.

  A causa é um nome. Dentro do motor, o campo que identifica **a pessoa** da
  conversa se chama `lead_id` — mas nas ferramentas de agenda esse mesmo nome
  significa **o negócio no funil**, que é outra coisa. O agente passava o
  identificador da pessoa no lugar do negócio, a busca não encontrava vínculo
  nenhum e respondia "nada marcado".

  Agora, quando o identificador não corresponde a um negócio do funil, a resposta
  deixa de ser "nada marcado" e passa a ser uma **recusa que ensina o caminho certo**
  — e que instrui o agente a dizer que vai confirmar com a equipe, nunca
  que o cliente não tem nada.

  Um negócio de verdade sem compromissos continua respondendo "nada marcado", que
  é a resposta certa.

- **O agente para de repetir uma pergunta que o cliente já respondeu** Numa conversa real, o agente pediu o e-mail do cliente **quatro vezes** — com o
  cliente respondendo três. Para quem está do outro lado, isso não parece um
  sistema: parece desatenção.

  Eram duas causas somadas.

  A primeira: ao fechar cada turno, o agente anota qual é a "próxima ação". Como
  essa anotação é escrita logo depois de ele perguntar e antes de a resposta
  chegar, ele anotava como próxima ação **a pergunta que acabara de fazer**. No
  turno seguinte essa anotação voltava no topo das instruções, acima do histórico
  — e mandava perguntar de novo o que o histórico logo abaixo já respondia.

  A segunda: o cadastro do contato aparecia com o e-mail em branco, e o agente lia
  isso como um fato ("não tem e-mail"), com mais autoridade do que a mensagem em
  que o cliente tinha acabado de digitá-lo. E como esse campo nunca é preenchido
  sozinho, o pedido se repetia indefinidamente.

  Agora a anotação diz explicitamente que se refere ao **depois** da resposta, o
  bloco avisa que foi escrito antes da última mensagem do cliente — e que, em caso
  de desacordo, vale o histórico —, e o cadastro em branco vem com a ressalva de
  que a informação pode já ter sido dada na conversa.

- **Os avisos coloridos do sistema voltam a ter cor** Boa parte dos avisos do produto — o fundo avermelhado de um erro, o âmbar de uma
  pendência, a borda suave de um cartão — era escrita para aparecer com transparência
  e simplesmente **não pintava**: a regra nunca chegava a ser gerada, em silêncio.
  Eram 62 marcações distintas, em 252 lugares das telas. Agora pintam.

  Junto vem o respiro entre o rótulo e o campo nos formulários, que havia encolhido
  no mesmo mecanismo, e a sombra da aba selecionada, que passara a usar um preto
  fixo em vez do tom do tema — visível para quem usa o sistema no modo escuro.

  Onde a transparência era aplicada ao TEXTO, ela foi retirada em vez de passar a
  valer: em 20 lugares o texto ficaria claro demais para ser lido com conforto — os
  rótulos de grupo do menu lateral, entre outros. Esses continuam exatamente com a
  aparência que sempre tiveram na tela.

  Quem opera uma VPS não precisa fazer nada: é só atualizar. Nenhuma configuração
  muda, nenhum arquivo precisa ser editado à mão.

- **Um fluxo de retorno publicado não abre mais vazio na tela** Um fluxo de retorno que estava **no ar e funcionando** podia abrir **em branco**
  no construtor. A automação rodava normalmente e conversava com os clientes; a
  tela é que não mostrava nada.

  Acontecia quando o fluxo foi publicado por fora do construtor — restauração de
  backup, instalação assistida, importação de outra instalação. Nesses casos o
  sistema guarda a versão publicada mas não guarda uma cópia de trabalho, e a tela
  só sabia abrir a cópia de trabalho.

  **O risco era maior do que a tela vazia.** Quem abrisse, mexesse em qualquer
  coisa e salvasse estaria salvando por cima — com o desenho vazio que a tela
  mostrou. Um "publicar" depois disso trocaria o fluxo que está funcionando por
  esse vazio, sem aviso nenhum.

  Agora, quando não existe cópia de trabalho, a tela abre **exatamente o que está no ar**.
  Quem nunca editou vê o fluxo publicado; quem tem trabalho salvo e não publicado
  continua vendo o seu trabalho, que segue tendo prioridade.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização.

- **O limiar de sentimento passa a vir do agente que atende aquela conversa** Quem opera mais de um agente ajustava o campo "limiar de sentimento" de um deles
  e via o comportamento do outro. Os dois campos existiam, os dois aceitavam
  valor, e só um fazia efeito — o do agente mais antigo da organização, porque a
  conversa que disparou o alerta não entrava na conta.

  Com um agente só, o resultado era certo por acidente. Com dois, o limiar em
  vigor dependia da ordem em que eles foram criados, e não havia nada na tela que
  explicasse por quê.

  E o limiar certo é genuinamente diferente por agente: numa clínica, cliente
  triste é sinal de problema; numa assistência técnica, cliente triste é o cliente
  normal. Um número único para os dois erra nos dois sentidos — escala demais num
  caso, de menos no outro.

  Agora vale o limiar do agente que está atendendo aquela conversa. Quando não dá
  para dizer com certeza qual é — dois agentes e nenhum vínculo com a conversa —,
  vale o padrão do sistema, nunca o número do vizinho.

  O alerta gerado passa a registrar qual agente decidiu e por quê, para que a
  pergunta "por que este alerta saiu?" tenha resposta na própria linha.

- **O nome, a descrição e a ordem do agente passam a ser salvos de verdade** Na tela de um agente, trocar o **Nome** não mudava nada. A pessoa digitava,
  salvava, publicava — e o nome continuava o mesmo, no editor e na lista.
  **Descrição** e **Ordem de preferência** sumiam do mesmo jeito.

  O que tornava isso difícil de perceber é que nada falhava: o campo aceitava a
  digitação, o aviso verde dizia "Rascunho salvo", e a publicação respondia com
  sucesso. Todas essas mensagens eram verdadeiras — a respeito da **versão**, que
  era a única coisa realmente gravada. Recarregar a página não ajudava, porque o
  valor nunca chegou a ser gravado.

  Agora os três são salvos junto com o rascunho, e a lista de agentes reflete o
  nome novo na hora.

  Dois detalhes que vêm junto: apagar a descrição realmente a apaga (antes o campo
  vazio seria interpretado como "não mexi"), e uma ordem de preferência fora de
  0 a 1000 é avisada embaixo do campo, em vez de virar erro genérico depois.

- **"Quero 2 iPhone 15" volta a encontrar o iPhone 15** Quando o cliente escrevia um número que não é característica do produto — a
  quantidade que ele quer, quanto pretende gastar —, o atendente de IA respondia
  que **não encontrou nada**. "Quero 2 iPhone 15" e "tenho 3.000 pra gastar num
  iPhone" voltavam vazias, mesmo com o produto no catálogo.

  É o pior momento para dizer "não encontrei": a pessoa estava comprando.

  A causa era a regra que impede o erro mais caro da busca — quem pergunta do
  128GB não pode receber o preço do 256GB. Para isso, o número que o cliente diz
  precisa bater exatamente. Só que **todo** número era tratado assim, inclusive os
  que não descrevem produto nenhum.

  Agora o próprio catálogo decide: um número só restringe a busca se ele existir
  em algum produto. "128" existe, então continua separando os modelos. "2" não
  existe em produto nenhum, então é quantidade — e quantidade não esconde nada.

  A proteção continua inteira no caso que importa: quem pede uma capacidade que a
  loja não tem continua recebendo "não temos", e nunca o modelo parecido com
  preço diferente.

  Para quem opera uma instalação, nada muda no dia a dia.

- **O prompt que você salva passa a ser o que o agente realmente executa** Editar as instruções de um agente **já publicado** e salvar mostrava o texto novo
  na tela — enquanto o agente continuava atendendo no WhatsApp com o texto
  anterior. Não havia erro, nem aviso: quem editava concluía que a mudança estava
  no ar, e ela não estava.

  A causa é que existem dois lugares onde as instruções podem morar: o cadastro do
  agente e a **versão publicada**. Quem atende o cliente é a versão. A tela mandava
  alguns agentes para o editor antigo, que grava no cadastro — o lugar que o
  atendimento não lê quando há versão publicada.

  Agora quem tem versão publicada é levado direto ao editor de versões, que grava
  onde o atendimento lê. E, se alguma outra ferramenta tentar mudar as instruções
  ou o modelo pelo caminho antigo, a resposta passa a ser um erro que explica o
  caminho certo, em vez de um sucesso que não teve efeito.

  Agente sem versão publicada continua exatamente como estava.

- **Título de novidade com aspas no meio chega inteiro à tela de atualização** O texto que descreve cada novidade é lido por quem opera a instalação, na tela
  de atualização, antes de decidir atualizar. Um título que citasse uma frase
  entre aspas chegava lá **torto**: a aspa de abertura sumia e a do meio ficava
  solta, como se o texto estivesse cortado.

  Num sistema de atendimento, citar o que o cliente escreve é o caso natural de um
  título — não a exceção. O primeiro título que precisou disso já saiu errado.

  Agora aspas no meio do texto são preservadas, e só somem quando envolvem o
  título inteiro — que é como alguém escreveria para "escapar" o texto.

  Nada muda no dia a dia de quem opera: nenhuma configuração nova, nenhum passo de
  atualização.

- **Um WhatsApp fora do ar deixa de pendurar a tela até o navegador desistir** Quando o serviço que conversa com o WhatsApp fica indisponível, o CRM ficava
  esperando por ele sem limite. A tela de conexão girava, o envio não voltava, e o
  único desfecho era o navegador ou o servidor desistirem sozinhos, minutos depois
  e sem explicação.

  O caso ruim não é o serviço recusar a conexão — isso já dava erro na hora. É o
  serviço aceitar e nunca responder, que é o que acontece quando ele está
  sobrecarregado ou travando: dali não vinha erro nenhum, só espera.

  Agora toda conversa com esse serviço tem prazo. Passou do prazo, o CRM desiste e
  diz que foi o tempo — em vez de deixar você olhando para uma tela parada sem
  saber se funcionou.

  Envio de áudio e vídeo tem prazo maior, de propósito: eles são convertidos antes
  de sair, e cortá-los no mesmo tempo de uma mensagem de texto faria mensagem
  legítima deixar de ser enviada.

- **Planilha exportada do Excel com acento entra inteira, sem virar caractere estranho** O Excel em português salva planilha num formato de texto antigo, e é o padrão
  dele — quem exporta a lista de produtos ou de contatos quase sempre manda esse
  arquivo. O sistema lia todos como se fossem do formato moderno, e o resultado
  dependia de onde estava o acento.

  Quando o acento estava nos **dados**, era o pior caso: a importação dizia
  "pronto, N produtos importados" e o catálogo ficava com nomes como
  `A��o C�nica` — sem um erro sequer. É esse nome corrompido que o atendente de IA
  lia em voz alta para o cliente, e ninguém confere linha a linha numa lista de
  300 itens.

  Quando o acento estava no **cabeçalho**, o arquivo inteiro era recusado com uma
  mensagem ilegível.

  Agora o sistema identifica o formato pelo próprio conteúdo do arquivo e lê os
  dois corretamente — sem você precisar reexportar nada. Vale para a importação de
  produtos e para a de contatos.

  E um arquivo que não é planilha de texto (um `.xlsx` renomeado, por exemplo)
  passa a ser recusado com a instrução do que fazer, em vez de virar centenas de
  linhas ilegíveis no seu catálogo.

- **Quem não é administrador volta a ver a lista de credenciais de IA** Um membro da equipe que não é administrador abria **IA › Provedores** e via a
  lista **vazia** — concluindo que a organização não tinha nenhuma chave
  cadastrada, quando tinha.

  Não havia erro nem aviso: a tela respondia normalmente, só que sem nenhuma
  linha. É a pior forma de falhar, porque parece uma informação verdadeira.

  A causa foi um ajuste de segurança anterior, que fechou a **escrita** dessas
  credenciais para quem não é administrador — e, sem querer, fechou a **leitura**
  junto. A tela de provedores é somente-leitura para esses papéis e nunca deveria
  ter sido afetada.

  Agora a leitura volta a valer para todo membro da organização, e a escrita
  continua restrita a administrador, como estava.

  A chave em si segue protegida: ela nunca foi exposta por essa tela, e continua
  inalcançável para qualquer papel — inclusive para quem passou a enxergar a
  lista.

- **A tela de chaves de IA explica o que deu errado e mostra quantos modelos a chave alcança** Quem colava uma chave de IA e errava via um código (`auth_failed_401`) no
  lugar de uma explicação, e quem acertava via a lista de modelos inteira colada
  por vírgula onde deveria haver um número. Se o servidor reiniciasse no meio da
  validação, o cartão dizia "Validando…" para sempre.

  Agora o cartão diz em português o que aconteceu ("O provedor recusou a chave.
  Confira se copiou inteira ou gere uma nova."), com o link para gerar outra;
  mostra a contagem de modelos; e, passados dois minutos sem resposta, troca
  "Validando…" por "Não validada" com a dica de revalidar. O diálogo de adicionar
  passa a dizer quando usar cada provedor, onde a chave mora e como ela começa.
  O botão de excluir só fica bloqueado quando a chave está de fato numa versão
  publicada de agente — a mesma regra que a API já usava.

  Nenhuma configuração nova, nenhum passo de atualização.

## [1.12.0] — 2026-09-02

### Adicionado

- **Catálogo de produtos próprio — com o preço que a IA responde ao cliente** Quem vende produto agora tem onde cadastrar o que vende. Antes, o único catálogo
  do sistema era o espelho de uma loja Nuvemshop: quem não usa Nuvemshop — a loja
  de rua, o showroom, quem vende pelo WhatsApp e só — não tinha lugar nenhum para
  pôr preço, e o agente de IA respondia "vou confirmar com a equipe" para a
  pergunta mais comum que existe, que é "quanto custa".

  Há uma tela nova em **Produtos**, no menu do CRM. Dá para cadastrar um a um, e dá
  para **importar a planilha que a loja já tem** — o arquivo do Excel, com os
  nomes de coluna que ela já usa (`código` ou `sku`, `preço` ou `valor`,
  `estoque` ou `qtd`). Reimportar a mesma planilha com preços novos **atualiza** os
  produtos em vez de duplicar, que é o gesto real de quando o custo muda.

  A importação recusa em vez de adivinhar. Uma linha com preço que não dá para ler
  não entra, e o relatório diz qual linha e qual foi o texto encontrado — um chute
  aqui vira preço errado dito a um cliente três dias depois. As linhas boas entram
  mesmo assim: uma planilha de 300 itens não morre inteira por causa da linha 7.

  Para a IA, a diferença é maior do que parece. A busca dela entende o cliente que
  escreve "ifone 15 128" e devolve exatamente o modelo de 128GB — nunca o de
  256GB, mesmo sendo quase o mesmo texto, porque é aí que o preço sai errado. E
  quando dois produtos casam igualmente bem, ela **pergunta** em vez de escolher.

  Só quem é gerente ou administrador altera preço; quem atende lê. Nada muda para
  quem já usa a integração com Nuvemshop — aquele catálogo continua onde estava.

### Corrigido

- **O segundo material que você ensina ao agente volta a funcionar** Ensinar mais de um documento ao mesmo assistente não funcionava, e **não havia como perceber**:
  o primeiro material era lido normalmente, e do segundo em
  diante a tela mostrava "pronto" enquanto o conteúdo nunca ficava disponível para
  a busca. O assistente respondia "não encontrei isso" sobre uma coisa que estava
  escrita num arquivo que você subiu — e nenhum aviso aparecia em lugar nenhum.

  Medido numa instalação real: cinco documentos enviados para o mesmo assistente,
  um funcionou, quatro ficaram parados. Os cinco apareciam como concluídos.

  A causa era interna: a numeração das versões do acervo passou a contar por
  documento, mas a regra do banco continuava contando por assistente — então o
  segundo documento sempre esbarrava no primeiro. Não era intermitente; nunca
  funcionava.

  Agora cada material tem a própria contagem, e os materiais antigos continuam
  válidos como estavam. Se você já subiu documentos que ficaram parados, basta
  reenviá-los depois de atualizar.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização.

- **O preço da planilha deixa de entrar dez vezes maior no catálogo** O catálogo de produtos aceita uma planilha para a loja não ter de cadastrar item
  por item. A leitura do preço tinha um erro de escala nas duas formas mais comuns
  de uma planilha brasileira chegar.

  **Um centavo escrito com um dígito só.** Quando a célula está formatada como
  número e mostra `1.299,90`, o Excel grava `1299,9` no arquivo — ele corta o zero
  do fim. O sistema lia esse único dígito como separador de milhar e gravava
  **R$ 12.999,00** no lugar de R$ 1.299,90. Dez vezes o preço, sem recusar a linha
  e sem avisar ninguém — e é esse preço que o atendimento automático responderia ao
  cliente.

  **Uma observação escrita ao lado do preço.** Quem escreve `R$ 5.499,00 (promo até
  10)` na mesma célula via os dígitos da observação grudarem no valor, e o produto
  entrava a R$ 54.990.010,00.

  Agora um ou dois dígitos depois da vírgula são sempre centavos — grupo de milhar
  tem sempre três, então um grupo menor não pode ser outra coisa. E célula com
  qualquer texto junto do número passa a ser **recusada**, com a linha apontada no
  relatório e a instrução de como escrever, em vez de virar um número plausível que
  ninguém confere numa lista de 300 itens.

  Para quem opera, nada muda: nenhuma configuração nova, nenhum passo de
  atualização. E nenhum catálogo precisa ser corrigido — o conserto sai na mesma
  versão que traz a importação de planilha, então nenhuma loja chegou a importar
  com o preço errado.

- **O atendimento automático não responde mais por cima de uma conversa entregue a uma pessoa** Quando a IA decide que um caso precisa de gente — cliente irritado, suspeita de
  pedido de descadastro, termo delicado —, ela entrega a conversa e silencia o
  atendimento automático até alguém resolver. A tela mostrava esse estado
  corretamente ("Automático pausado"), mas um segundo motor de resposta, que ainda
  atende instalações sem agente publicado, continuava respondendo assim mesmo.

  O resultado aparecia como o pior tipo de contradição: o painel dizia que uma
  pessoa ia assumir, o cliente recebia mensagem de robô, e ninguém do time ficava
  sabendo. A causa era uma comparação de datas que nunca dava certo para o valor
  "para sempre" que o produto usa nesses casos — a proteção existia no código e
  nunca chegava a agir.

  Agora os dois motores usam a mesma regra, a mesma que move a tela. Para quem
  opera, nada muda no dia a dia: nenhuma configuração nova, nenhum passo de
  atualização. O que muda é que "entreguei para uma pessoa" passa a valer de fato.

## [1.11.1] — 2026-08-31

### Corrigido

- **A Fila mostra quem realmente espera uma pessoa, e a aba do automático deixa de ficar vazia** A Inbox dizia quem estava no comando de cada conversa olhando um campo que o
  atendimento automático nunca consulta. O efeito era grande e silencioso: a aba
  **Fila** listava como "aguardando atendente" conversas que o robô estava
  respondendo naquele instante, e a aba do automático ficava quase vazia mesmo com
  ele atendendo a maior parte da caixa. Numa instalação real, medido: a Fila
  mostrava 83 conversas, a aba do automático mostrava 2, e o robô atendia 47.

  Quem via isso concluía a coisa errada em qualquer direção — ou que havia uma
  montanha de gente esperando, ou que a IA tinha parado de trabalhar.

  Agora as duas abas perguntam a mesma coisa que o motor: quem responde a próxima
  mensagem deste cliente. A Fila passa a listar só o que precisa de uma pessoa de
  verdade — conversas que a IA escalou, contatos travados para atendimento humano —
  e a aba do automático mostra o que ele está de fato conduzindo.

  **O número da Fila vai encolher bastante no primeiro acesso depois de atualizar.**
  Isso é o número certo aparecendo, não trabalho sumindo.

  A mesma correção alcança o "você é o Nº da fila" que o cliente ouve pelo WhatsApp,
  a numeração na tela e o painel de espera do gerente — os três passam a contar a
  mesma fila. Antes eles podiam divergir entre si.

  Para quem opera: nada a fazer. Nenhuma configuração nova, nenhum passo de
  atualização, nenhum dado alterado — só a leitura de quem está no comando.

- **Reclamar de cobrança errada não bloqueia mais o cliente** Quem escrevia "não me mande mais boletos" — ou "no me manden más cobros
  duplicados" — era tratado como se tivesse pedido para sair, e parava de ser
  atendido. É o oposto do que a pessoa quis dizer: ela está reclamando de uma
  cobrança e quer continuar falando com você.

  A regra olhava só o verbo ("mandar"), que é o mesmo de "não me mande mais
  mensagens". Agora ela olha também o que vem depois: quando o objeto é uma
  cobrança, uma fatura, um pedido ou um produto, deixa de ser pedido de saída.

  Pedir para sair de verdade continua funcionando igual, nas duas línguas.

- **O atendente de IA volta a achar horário quando consulta a agenda** Numa clínica, o atendente de IA tentou marcar um procedimento e não conseguiu —
  duas vezes seguidas. Ele fez tudo certo: descobriu o tipo de atendimento,
  resolveu a data que a pessoa pediu e foi consultar os horários. Mesmo assim
  respondeu que a equipe precisava confirmar, e abriu um chamado interno.

  A causa não era a agenda nem o atendente. Quando a IA não tem um dado opcional
  para preencher — no caso, qual profissional atenderia —, alguns modelos escrevem
  um código vazio em vez de simplesmente não mandar o campo. O sistema aceitava
  esse código como se fosse um profissional de verdade, procurava a agenda de
  alguém que não existe, e concluía que não havia horário publicado. Nenhum erro
  aparecia em lugar nenhum: a consulta era registrada como bem-sucedida.

  O sistema agora reconhece esses códigos vazios e os ignora, voltando a usar o
  profissional configurado no tipo de atendimento. Isso valia para dezenas de
  lugares além da agenda — inclusive a busca no acervo de conhecimento, em que o
  efeito era o atendente responder "não sei" com o material publicado ao lado, e o
  cadastro de negócios, em que um responsável inexistente ficava gravado e sumia
  dos filtros por dono.

## [1.11.0] — 2026-08-31

### Adicionado

- **Marcar ou confirmar um agendamento move o lead no funil sozinho** Antes, marcar ou confirmar um horário na agenda não mexia no card do negócio: a
  equipe precisava arrastar o lead manualmente para "Agendamento solicitado" ou
  "Agendado" (ou como quer que a organização tenha nomeado essas etapas).

  Agora, quando um agendamento nasce pendente de confirmação, o lead se move para
  a etapa do funil marcada com o slug `agendamento-solicitado`; quando o
  agendamento é confirmado, ele se move para a etapa `agendado`. É opt-in: quem
  não criou essas etapas no funil não vê nenhuma mudança de comportamento. Cancelar
  ou faltar a um compromisso não move o lead — o negócio pode ter outro horário
  remarcado, e quem decide que ele esfriou continua sendo o agente de IA ou uma
  pessoa da equipe.

- **O atendente de IA passa a marcar consulta pela conversa** Quem instalou e ligou a agenda tinha um atendente de IA que consultava horário e
  não fechava nada: o paciente pedia "quinta às 14h" e a resposta era sempre "vou
  confirmar com a equipe". Faltavam duas coisas, e nenhuma delas era o modelo.

  A primeira: ele não sabia que dia era hoje. Nenhuma informação sobre a data
  chegava até ele, então não tinha como transformar "quinta que vem" ou "amanhã de
  manhã" num horário de verdade. Agora todo atendimento começa sabendo a data, a
  hora e o dia da semana, no fuso que você escolheu nas configurações da empresa.

  A segunda: ele não tinha como descobrir o que a sua empresa atende. Consulta,
  retorno, avaliação, procedimento — a lista está no sistema, e ele não conseguia
  lê-la; tinha que adivinhar o nome exato e errava. Agora existe uma capacidade
  nova, "Ver o que a empresa atende", que mostra a ele os tipos de atendimento com
  a duração de cada um.

  Junto vieram outras duas: confirmar um horário quando a pessoa avisa que vem, e
  registrar depois se ela foi atendida ou não apareceu. E a lista de horários
  livres passou a sair em português — "sexta-feira 04/09 às 14:00" em vez de um
  código de data —, com um número menor de opções por vez, o que também deixa a
  resposta mais rápida.

  O sistema também passou a recusar um registro que antes aceitava calado: marcar
  "faltou" num compromisso que ainda nem começou. Isso devolvia o horário para
  outra pessoa enquanto o cliente original ainda estava contando com ele.

  **As capacidades novas não entram sozinhas nos agentes que já existem.** Para o
  seu atendente usá-las, abra *O que o agente pode fazer*, ligue o pacote
  **Vender** de novo e publique. Agente criado a partir de agora já nasce com elas.

### Corrigido

- **O canal Zernio volta a enviar em quem configurou a partir do arquivo de exemplo** Quem conectou o canal Zernio numa instalação montada a partir do arquivo de
  exemplo não conseguia enviar mensagem nenhuma por ele. As duas credenciais
  estavam certas, o canal aparecia configurado, e o envio falhava assim mesmo —
  tanto para quem deixou as credenciais na configuração quanto para quem as
  cadastrou pela tela.

  A causa estava no endereço do provedor. O arquivo de exemplo traz essa linha
  vazia, e o comentário ao lado dela promete que vazio usa o endereço de produção
  do provedor — a linha só existe para quem precisa apontar o sistema a um
  ambiente de homologação. Não era o que acontecia: o vazio era tratado como se
  fosse um endereço de verdade, e o sistema tentava falar com um lugar que não
  existe.

  Agora vazio significa o que o arquivo sempre disse que significava. Quem
  preencheu a linha para apontar para homologação continua sendo respeitado, e
  espaço sobrando em volta do endereço deixa de atrapalhar.

  Ninguém precisa mexer em nada. Instalações que já enviavam seguem iguais, e as
  que estavam com esse envio quebrado voltam a funcionar sozinhas.

- **Quem pede para sair em espanhol passa a ser atendido** Pedir para sair em espanhol só funcionava numa forma: a palavra sozinha, ou
  "no quiero recibir". As formas que as pessoas realmente escrevem — "deja de
  escribirme", "no quiero más mensajes", "dame de baja" — não casavam padrão
  nenhum, e o pedido se perdia em silêncio.

  O sinal que faz o robô parar de responder e chamar uma pessoa (o nível
  "ambíguo", usado quando o pedido não é claro o bastante para bloquear
  sozinho) também não existia em espanhol: nenhuma frase daquele idioma
  chegava a ativá-lo, então esse cliente nunca era escalado.

  De passagem, corrige um caso em português que só apareceu ao testar os dois
  idiomas juntos: "pare de mandar o pedido nesse endereço" bloqueava um
  cliente que só queria mudar a entrega.

- **O relógio interno do assistente deixa de depender da versão do banco** Quando uma conexão de WhatsApp entra em espera, o sistema marca a fila com uma
  data "infinita" — é assim que ele segura o atendimento até alguém resolver o
  aviso. O cálculo de quanto falta para a próxima tarefa fazia uma conta com essa
  data que **só funciona no Postgres 17**; em Postgres 15 ou 16 o banco recusa a
  conta e o relógio do assistente para.

  Isso nunca afetou quem seguiu a versão recomendada. Passa a importar agora que a
  instalação aceita bancos mais antigos — e é exatamente onde apareceria: numa
  máquina nova, com uma conexão em espera, sem nada na tela explicando.

  A proteção já existia, mas na ordem errada: ela limitava o resultado da conta,
  e a conta estourava antes. Agora limita a data antes de calcular.

## [1.10.2] — 2026-08-30

### Corrigido

- **Quando a IA fica calada, agora dá para ver por quê** Três consertos que atacam o mesmo problema: o sistema fazia a coisa certa em
  silêncio, e de fora parecia quebrado.

  **A ficha de proteção de envio parou de congelar o padrão do dia.** O botão
  "Enviar aos domingos" era o único controle daquela ficha que não sabia dizer
  "não mexi": ele gravava sempre o valor que estava na tela, e o valor na tela,
  sem escolha própria, era o padrão vigente. Quem abriu a ficha para declarar o
  aquecimento do número acabou congelando o padrão daquele dia — e, quando o
  produto passou a liberar domingo, essa instalação ficou para trás com uma
  escolha que ninguém fez. Agora só um valor DIFERENTE do padrão vira escolha.
  Quem desligou o domingo de propósito continua com ele desligado.

  **A espera pela janela de envio virou aviso na Central.** Quando o número está
  fora do horário de envio, as respostas ficam na fila e saem na abertura — isso
  não mudou. O que mudou é que agora existe um aviso dizendo que estão esperando,
  a partir de quando saem e o que fazer. Um aviso por número, e ele se resolve
  sozinho quando o horário reabre.

  **A aba "Execuções" de um agente mostra o que ele realmente fez.** Ela lia uma
  tabela que nenhum motor em uso escreve, e por isso dizia "Nenhuma execução
  ainda" mesmo com o agente respondendo. Passou a ler o registro vivo. Execuções
  anteriores a esta versão não aparecem ali — para o histórico completo, use
  IA › Execuções.

## [1.10.1] — 2026-08-28

### Corrigido

- **A Central de atendimento abre mais rápido quando a equipe é grande** Cada vez que a Central era aberta, o sistema perguntava o nome de cada pessoa
  da equipe que aparecia na página — uma pergunta separada para cada uma, toda
  vez, mesmo quando o nome nem ia ser mostrado na tela.

  Numa equipe pequena isso passava despercebido. Numa equipe grande, não: o
  tempo medido era de cerca de 350 milissegundos com dez pessoas atendendo, e de
  mais de um segundo com cinquenta — só para descobrir nomes que o sistema já
  poderia ter guardado.

  Agora o nome de quem atende fica guardado junto com a conversa, e é atualizado
  sozinho sempre que o atendimento troca de mãos. A Central abre no mesmo tempo
  com uma pessoa ou com cinquenta.

  Nada a fazer: a atualização do banco acontece sozinha quando você roda a
  atualização normal, e os nomes de quem já estava atendendo são preenchidos na
  hora.

- **Quem administra duas empresas entra sempre na mesma** Quem participa de mais de uma empresa na mesma instalação podia entrar numa ou na
  outra sem critério, ao acessar o sistema sem uma escolha anterior guardada — no
  primeiro acesso, numa sessão nova ou depois de a preferência expirar. O sistema
  não tinha regra para decidir qual delas abrir. Agora abre sempre a mais antiga, e
  a escolha feita no seletor de empresa continua valendo por cima disso. Quem tem
  uma empresa só não vê diferença.

- **Agenda sem responsável configurado: o aviso agora diz onde resolver** Numa instalação nova, ou quando um novo tipo de agendamento aponta para alguém
  que ainda não cadastrou horário de atendimento, tentar ver ou marcar um horário
  mostrava "Invalid input: expected object, received undefined" — frase correta
  para quem lê o código e inútil para quem opera a clínica.

  Agora a mensagem diz o que realmente falta e onde resolver: "A disponibilidade
  deste responsável ainda não foi configurada. Configure em Equipe →
  Atendimento." Continua sendo a mesma recusa de antes (nenhum horário é
  oferecido enquanto isso não for configurado) — só a explicação ficou legível.

  Quem já tinha disponibilidade cadastrada não percebe nenhuma diferença.

- **Quem publica o sistema com a própria marca passa a checar a atualização no lugar certo** Se você mantém uma cópia própria do projeto e publica as imagens do sistema com
  o seu próprio endereço, o comando de atualização olhava para o endereço do
  projeto original — e não para o seu — quando a configuração do servidor não
  dizia explicitamente qual imagem usar. Ele então comparava a versão instalada
  com a de outra pessoa, e podia anunciar que havia atualização quando não havia,
  ou o contrário.

  O endereço agora é lido de um ponto único do próprio kit, o mesmo que o resto
  da instalação usa. Quem opera com o projeto original não percebe diferença: o
  endereço lido é exatamente o que já estava escrito antes.

- **Quatro consertos que a versão anterior anunciou e não trouxe chegam agora** A lista de mudanças da versão 1.10.0 anunciou quatro consertos que não estavam
  dentro dela. Foi um erro nosso de ordem: os textos que descrevem os consertos
  entraram no projeto antes do código deles, e a versão foi fechada no meio.

  Se você atualizou para a 1.10.0 esperando alguma destas quatro coisas, elas
  chegam agora:

  - **A instalação nova não obriga mais a verificação em duas etapas.**
    Quem instalava pelo instalador automático era parado por uma tela de
    verificação em duas etapas logo depois do primeiro acesso, sem nunca ter
    sido avisado disso.
  - **Quando a inteligência artificial falha ao responder, o erro deixa de sumir.**
    A falha ficava só no registro técnico do servidor e não chegava a ninguém.
  - **O instalador para de confundir comentário com valor de configuração.**
    No arquivo de exemplo da VPS, um comentário escrito na mesma linha do valor
    era lido como parte do valor.
  - **Uma rede a mais contra vazamento entre empresas.**
    Esta é sobre as próximas versões, não sobre a sua instalação de hoje: uma
    tabela nova que seja criada sem a proteção que separa os dados de cada
    empresa passa a ser recusada na nossa conferência, antes de virar uma
    atualização que chega até você.

  Nada a fazer além de atualizar normalmente. Quem instalar do zero a partir
  desta versão nunca viu o problema.

- **O que você marca no Google passa a aparecer na agenda do CRM** Compromissos criados direto no Google Agenda já bloqueavam o horário — ninguém
  conseguia marcar por cima —, mas não apareciam na tela: a agenda parecia vazia e
  o horário indisponível ao mesmo tempo. Agora eles aparecem como faixa de
  ocupação, com visual próprio e sem clique, porque não são compromissos do CRM:
  não têm cliente, tipo nem responsável, e remarcá-los teria de ser feito no
  Google.

  A faixa mostra apenas o horário ocupado, **não o nome do evento**. A agenda
  conectada é pessoal de quem atende, e esta tela é vista por outras pessoas da
  empresa — o título de um compromisso particular não deve aparecer aí.

- **Os compromissos do CRM voltam a aparecer no Google Agenda** Quem conectou o Google Agenda não via os compromissos marcados no CRM chegarem
  lá — nenhum, nunca. O sistema tentava a cada cinco minutos e o Google recusava
  todas as vezes, porque o pedido usava a operação de "alterar um evento
  existente" para criar um evento que ainda não existia. Agora ele cria com a
  operação certa e só altera o que já está lá. Os compromissos pendentes sobem na
  primeira rodada após a atualização, sem duplicar os que porventura já existam.

  A falha também deixou de ser silenciosa: quando o Google recusar, o motivo passa
  a aparecer no registro do sistema, e não só numa coluna interna que ninguém abre.

## [1.10.0] — 2026-08-28

### Adicionado

- **O sistema inteiro em espanhol, com o idioma trocável em três lugares** Quem instala na América Latina agora escolhe o idioma **na própria instalação**,
  e o sistema abre em espanhol para todo mundo da empresa — inclusive para quem
  for convidado depois e nunca abriu o próprio perfil.

  Antes, o espanhol existia pela metade: só as telas do dia a dia estavam
  traduzidas, e o resto aparecia em português para quem tinha escolhido espanhol.
  Agora a tradução cobre Agenda, Desempenho, Radar, Respostas rápidas, IA e o
  painel de administração, com um teste automático que reprova qualquer texto novo
  que apareça sem tradução.

  O idioma se troca em três lugares, na ordem em que se costuma precisar deles:

  - **No topo de qualquer tela** — o botão `PT`/`ES` ao lado do controle de tema.
    Um clique, sem procurar nada. É onde recorre quem abriu o sistema num idioma
    que não lê.
  - **Na instalação** — o `install.sh` pergunta, e a resposta define o idioma da
    empresa inteira.
  - **Em Configurações** — no seu perfil (só para você) ou em Organização (para
    todo mundo que entrar sem preferência própria).

  Também está consertado um controle que não fazia nada: o seletor de Idioma em
  Configurações › Organização era gravado no banco e nunca era lido. Quem o
  mudasse não via diferença nenhuma. Agora ele vale para toda pessoa da empresa
  que não tenha escolhido um idioma seu.

  **As datas também acompanham o idioma.** "quinta-feira, 3 de março" vira
  "jueves, 3 de marzo" — não sobrou aquele meio-termo em que a tela fala espanhol
  e a data insiste no português.

  Duas exceções, de propósito: os **e-mails** que o sistema envia seguem em
  português (quem recebe um convite ainda não tem conta, então não há preferência
  de idioma para consultar), e o **relatório de LGPD** também — ele responde a uma
  lei brasileira, e mudar a forma dele conforme quem apertou o botão seria errado.

  ---

  A tradução para espanhol é, em boa parte, contribuição de **@JowaniOrantes**, que
  abriu três frentes de trabalho por conta própria: as áreas de IA e administração
  (#352), o módulo de Agenda (#379) e as correções que vieram do QA visual dele.
  São 57 commits e mais de 460 entradas de dicionário que este release não teria
  sem esse trabalho.

### Corrigido

- **Pausar um agente de IA agora o cala de verdade** Pausar o único agente publicado da organização fazia um agente que a tela
  chamava de "Rascunho" voltar a responder no WhatsApp pelo caminho antigo de
  resposta — com o texto do cadastro, sem as ferramentas nem os limites da versão
  publicada.

  Junto disso, a tela passou a dizer a mesma coisa que o motor faz: o seletor de
  dono de negócio deixou de esconder agentes publicados (e de oferecer os
  pausados), e o selo da Inbox só diz "Automático" quando existe mesmo alguém para
  atender.

- **Instalação nova não obriga mais a verificação em duas etapas logo de cara** Quem instalava pelo instalador automático caía, logo depois do primeiro acesso,
  numa tela obrigatória pedindo para cadastrar a verificação em duas etapas — um
  passo que o assistente de instalação nunca anunciou. A verificação é opcional
  desde a versão 1.0 e se liga em Configurações › Segurança, mas o instalador não
  acompanhou essa decisão e deixava o valor obrigatório.

  Quem já instalou e já configurou a verificação não é afetado: nada é desligado
  de quem já tem. A mudança vale só para instalações novas, que passam a nascer
  como sempre foi a intenção — com a escolha nas mãos de quem administra.

- **O mesmo celular escrito das duas formas passa a cair sempre no mesmo cadastro** Quando um celular ainda existia gravado nas duas formas — com e sem o nono
  dígito —, o sistema podia escolher qualquer uma das duas ao reencontrar a
  pessoa. Na prática isso aparecia no pior momento: a resposta do cliente entrava
  no cadastro errado, o follow-up não a reconhecia como resposta, e a mesma
  pergunta era enviada de novo.

  Agora a escolha é sempre a mesma e é sempre a forma com o nono dígito, que é a
  que o CRM guarda e mostra. Você não precisa fazer nada.

- **Quando a IA falha ao responder, o erro deixa de sumir** A peça que faz a IA responder às conversas registrava as próprias falhas apenas
  num log que ninguém lê. Se ela parava de responder por um erro, não havia sinal
  em lugar nenhum — só o silêncio no WhatsApp do cliente. Agora esse erro é
  enviado ao serviço de monitoramento, o mesmo que o resto do sistema já usava.

  Quem opera não precisa fazer nada, e nenhum dado de conversa é enviado: o
  sistema já limpa o conteúdo antes de mandar.

- **O instalador para de confundir comentário com valor de configuração** No arquivo de exemplo que serve de base para a configuração da VPS, as
  explicações ficavam na mesma linha dos valores. O instalador lê esse arquivo
  linha a linha e tratava a explicação como parte do valor — então uma senha, um
  endereço ou uma chave podiam chegar ao servidor com um texto extra colado no
  fim, e o erro só aparecia depois, num lugar sem relação com a causa.

  As explicações passaram para a linha de cima. Quem já tem o servidor rodando não
  precisa refazer nada; a mudança protege quem instala do zero a partir de agora.

- **Quem baixa o projeto no Windows consegue rodar os testes** Isto é do nosso processo de desenvolvimento, não do sistema que você usa. Quem
  baixava o projeto no Windows não conseguia rodar a bateria de testes do banco:
  o sistema operacional alterava os arquivos de banco de dados na cópia, e uma
  conferência de integridade recusava tudo antes de o primeiro teste rodar.

  Para quem opera uma VPS nada muda — o servidor sempre rodou em Linux, onde a
  alteração não acontece.

- **O relógio externo do follow-up passou a ser testado de ponta a ponta** Quem roda o sistema numa hospedagem sem agendador próprio — o plano gratuito da
  Vercel é o caso comum — depende de um serviço de cron externo bater de tempos em
  tempos para os follow-ups andarem. Esse caminho tinha runbook e nunca tinha sido
  exercitado: se ele parasse de funcionar, ninguém receberia erro, e os follow-ups
  simplesmente ficariam parados.

  Agora um teste automático dispara a batida de fora, como o cron real faz, e
  confere que o follow-up de fato anda — e que uma batida sem a chave certa é
  recusada sem mexer em nada. Você não precisa fazer nada: nada mudou no
  comportamento, só passou a existir uma rede que avisa se ele quebrar.

- **Uma rede a mais contra vazamento entre empresas** O sistema separa os dados de cada empresa por uma regra no banco, e essa regra
  precisa ser ligada tabela por tabela. Faltava uma verificação automática que
  recusasse uma tabela nova sem essa proteção — a conferência dependia de alguém
  lembrar. Agora ela é feita a cada mudança, e o que já existe está registrado
  como dívida conhecida, para a lista só diminuir.

  Nada muda para quem opera: é uma proteção contra um erro futuro, não a correção
  de um vazamento existente.

## [1.9.1] — 2026-08-28

### Corrigido

- **O Google Agenda conectado passa a aparecer como conectado** Quem conectava o Google Agenda continuava vendo o botão "Conectar Google" na
  tela, como se nada tivesse acontecido — e ao clicar em desconectar recebia um
  erro dizendo que não havia agenda conectada. Os compromissos marcados no CRM
  também nunca chegavam ao Google Agenda, em silêncio.

  A conexão sempre foi gravada corretamente; o que estava errado era o nome pelo
  qual três partes do sistema a procuravam, e por isso nenhuma delas a encontrava.
  Agora a tela mostra a conta conectada, desconectar funciona, e os compromissos
  sobem para o Google na primeira rodada seguinte. Quem já conectou não precisa
  reconectar: a conexão está lá e passa a ser vista.

- **A lista de horários volta a rolar ao marcar um compromisso** Ao escolher o dia, os últimos horários ficavam abaixo da borda da tela sem
  nenhuma forma de alcançá-los — nem rolando a página, nem a própria lista. Quem
  precisava de um horário do fim da tarde não conseguia marcar. Agora a lista rola
  sozinha, com o calendário e os dados do atendimento parados ao lado, e em telas
  menores o painel inteiro rola.

- **As verificações automáticas do projeto voltaram a caber no tempo** Isto é do nosso processo de desenvolvimento, não do sistema que você usa: a
  bateria de testes que roda antes de cada mudança tinha crescido a ponto de
  estourar o tempo limite e ser cancelada no meio. Ela passou a rodar em duas
  frentes ao mesmo tempo, o que a devolveu para dentro do limite com folga. Para
  quem opera uma VPS nada muda — só a chance de uma correção demorar mais a sair
  porque a verificação foi cancelada por tempo.

- **Áreas de administração passam a exigir a verificação em duas etapas** Quatorze telas e ações de administração conferiam apenas o papel de quem
  acessava, sem cobrar a verificação em duas etapas de quem a tem ativada. Entre
  elas estavam as que conectam o número oficial do WhatsApp, as que trocam a
  credencial do provedor de inteligência artificial e as que alteram os limites de
  segurança do agente — justamente as que mais importam.

  Quem já usa o sistema não precisa fazer nada, e quem não ativou a verificação
  continua entrando como antes. A mudança é que, para quem a tem ativada, ela
  passa a valer também nesses lugares.

- **Trocar para uma organização ainda não configurada deixava você preso** Quem participa de mais de uma organização podia trocar pelo seletor no topo e
  cair no assistente de configuração da organização nova — o que está certo, ela
  não foi configurada ainda. **O que estava errado é que não havia como sair de lá.**
  O seletor de organização some junto com o resto do sistema nessa tela, e sobravam
  só os links de Termos e Privacidade e um botão "Continuar" desabilitado. A saída
  era fechar o navegador e limpar os dados do site.

  Agora o assistente mostra, no topo, o caminho de volta para as outras
  organizações de que você participa — um clique e você está de volta onde estava
  trabalhando.

  Nada muda para quem administra uma organização só: o botão não aparece, porque
  não há para onde voltar.

- **Voltar da autorização do Google não pede login de novo** Ao conectar o Google Agenda, o navegador voltava e caía na tela de login — o que
  se lia como "o sistema me deslogou". A sessão nunca foi encerrada: o navegador é
  que, por segurança, não apresenta a credencial numa página aberta a partir de
  outro site, e a volta do Google era exatamente isso. Agora o retorno passa por
  uma página intermediária do próprio sistema, e a pessoa cai direto na Agenda,
  ainda conectada. Quem já usava não precisa fazer nada.

## [1.9.0] — 2026-08-28

### Adicionado

- **A agenda virou agenda — clicar num horário marca, arrastar um card remarca** A grade da Agenda mostrava a semana e não aceitava nada: clicar num espaço vazio
  não fazia nada, e arrastar um compromisso não fazia nada. Para marcar era preciso
  sair da grade, abrir "Novo agendamento" e escolher a data de novo no
  mini-calendário — mesmo tendo acabado de apontar para o horário na tela.

  Agora a grade responde:

  - **Clicar num horário livre abre a marcação já naquele horário.** Os horários
    que aceitam clique são exatamente os que você publicou em Equipe › Atendimento
    — os mesmos que o agente de IA oferece ao cliente. A tela não inventa horário:
    se não está publicado, não é clicável.
  - **Horário que não aceita marcação diz por quê**, em vez de ficar apagado sem
    explicação: "você ainda não publicou seus horários", "já há um compromisso
    neste horário", "fora dos horários que você publicou".
  - **Arrastar um compromisso para outro horário remarca**, com uma confirmação
    antes — quem foi atendido recebe aviso da mudança, então o gesto não consuma
    sozinho. Soltar fora dos horários publicados é recusado com o motivo, e o
    compromisso volta para onde estava; se o servidor recusar, ele volta também.
  - **Quem usa teclado remarca do mesmo jeito**: com o compromisso em foco,
    `Alt + ↑/↓` salta de vaga em vaga, `Alt + ←/→` muda de dia, `Enter` confirma e
    `Esc` desfaz.

  Nada muda no que já estava marcado, e nada precisa ser configurado para isto
  funcionar — se a sua equipe já publicou os horários de atendimento, a grade já
  está clicável.

### Corrigido

- **Conectar a agenda do Google passa a concluir de verdade** Quem clicava em conectar a conta do Google era levado à tela de autorização,
  autorizava, e voltava para uma página de erro — a conexão nunca se completava.
  Não era problema da conta nem da instalação: a volta da tela de autorização era
  recusada pelo sistema antes de chegar ao lugar certo, em qualquer instalação.
  Se você tentou conectar e desistiu, tente de novo: agora vai até o fim.

  A mesma recusa acontecia na volta da conexão com a Nuvemshop, e também foi
  corrigida.

  Para conectar o Google, quem administra a instalação continua precisando
  cadastrar as credenciais em Administração › Google e registrar o endereço de
  retorno no console do Google — exatamente o endereço que a própria tela mostra,
  terminando em /api/v1/agenda/google/callback. Sem esse endereço registrado, o
  Google recusa a autorização antes de o sistema ser chamado.

- **A coluna de horários volta a caber na tela ao marcar um compromisso** Ao escolher o dia, a lista de horários aparecia cortada pela borda direita e
  saía da tela — não dava para escolher horário nenhum, e nem diminuir o zoom nem
  rolar a página resolvia. As três colunas do painel somavam mais largura do que a
  janela onde ele abre, e o excedente era cortado sem barra de rolagem. Agora o
  painel abre mais largo quando a tela permite, e em telas menores a lista de
  horários aparece embaixo do calendário em vez de ao lado.

- **O botão "Ver na agenda" passa a levar até o compromisso marcado** Depois de marcar, o botão "Ver na agenda" da confirmação não fazia nada: o clique
  caía no vazio. Agora ele fecha o painel e leva a agenda até o dia do compromisso
  — inclusive quando ele foi marcado para outra semana, que era o caso em que
  mesmo fechar o painel não teria adiantado, porque a agenda continuaria mostrando
  a semana atual.

## [1.8.0] — 2026-08-27

### Adicionado

- **A tela diz quem consulta cada material** Um documento que nenhum assistente lê aparece marcado como tal: acervo que ninguém consulta
  é dinheiro gasto sem efeito, e isso era invisível.

- **Avisos de mensagem e de CRM chegam com a aba fechada** Antes, quem minimizava ou fechava a aba parava de ver aviso de mensagem nova e
  de movimento no funil — voltava e descobria tudo de uma vez. Agora o navegador
  mostra o aviso na bandeja do sistema mesmo com o site fechado, e clicar nele
  abre a conversa certa.

  Cada pessoa liga isso em Configurações › Notificações, e o navegador pede
  permissão uma vez. **Nada muda para quem não ligar.**

  Para a instalação inteira poder mandar esses avisos, quem administra a VPS
  gera um par de chaves uma única vez (`npx web-push generate-vapid-keys`) e o
  coloca no `.env`, em `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`.
  **Sem essas chaves o produto continua funcionando exatamente como antes**, com
  os avisos aparecendo só enquanto o site está aberto.

- **As credenciais do Google Agenda passam a ser cadastradas pela tela** Para ligar a sincronização com o Google Agenda era preciso acessar o servidor por
  linha de comando, editar um arquivo de configuração e reiniciar o sistema. Quem
  administra a instalação agora faz isso em Admin › Google Agenda: cola o ID e a
  chave do aplicativo, e o endereço de retorno já vem pronto para copiar no painel
  do Google.

  A chave é guardada cifrada e nunca mais aparece na tela — só é possível
  substituí-la. Quem já tem as credenciais no arquivo de configuração não precisa
  fazer nada: elas continuam valendo, e o que for salvo pela tela passa a valer no
  lugar delas. Ao trocar uma credencial já em uso, quem tinha conectado a agenda
  precisa conectar de novo — é o Google que invalida as autorizações antigas, e a
  tela avisa antes.

- **Dá para ver o que o agente aprendeu de cada material** O botão "Ver o que ele aprendeu" mostra os trechos exatos que ele procura antes de
  responder. Quando ele erra sobre um assunto, é ali que se descobre o porquê — antes a tela
  mostrava só um número.

- **Enviar arquivo passou a funcionar** PDF, Markdown ou texto, até 20 MB — ou cole o texto direto na tela, se preferir. Antes só
  existia o formato pergunta/resposta; quem tentava subir um PDF não tinha por onde.

- **O material do seu negócio agora é da empresa, e cada assistente escolhe o que lê** Antes, o que o agente sabia pertencia a UM assistente: dois times com o mesmo manual de
  trocas precisavam cadastrá-lo duas vezes, indexá-lo duas vezes e pagar por ele duas vezes.
  Agora o acervo é da organização — em **IA › Conhecimento** — e na tela de cada assistente há
  uma seção **"O que ele consulta antes de responder"**, onde você marca o que aquele
  assistente pode ler. O mesmo documento serve a quantos assistentes você quiser.

- **O follow-up anda mesmo em hospedagem sem agendador** Em ambientes que não têm agendador de verdade — o plano gratuito da Vercel é o
  caso comum — os follow-ups e as tarefas de bastidor só andavam quando alguém
  abria o sistema. Um lead que respondia de madrugada ficava esperando.

  Agora existe uma batida de relógio que pode vir de fora: um serviço gratuito de
  cron chama uma vez a cada poucos minutos e o sistema faz o que estava pendente.
  O passo a passo está no runbook do relógio.

  **Quem roda numa VPS com o agendador normal não precisa fazer nada** — ali o
  relógio já existia e continua igual.

### Alterado

- **O agente de IA passa a caber 25 capacidades, e alcança as de agenda** Quem já tinha o agente com a lista cheia lia "20 de 20 capacidades ligadas.
  Limite atingido." e não conseguia ligar as capacidades de agenda — ver horários
  livres, marcar, remarcar, desmarcar —, que aparecem na lista mas ficavam
  desabilitadas. O limite passou de 20 para 25.

  Isso não muda nada no que já está configurado: nenhum agente perde capacidade, e
  quem não estava no limite não vê diferença. Quem estava agora consegue ligar mais
  uma jornada. Agentes criados antes da Agenda não recebem as capacidades novas
  sozinhos — a lista de cada versão é uma foto congelada; é preciso abrir
  "O que o agente pode fazer" e ligá-las.

### Corrigido

- **A Agenda passa a dizer por que os dias estão travados** O calendário abria com o mês inteiro sem clique e nada explicando. Havia estados
  em que nem o aviso aparecia: numa instalação nova, em que ninguém publicou a
  jornada de atendimento, a consulta falhava e a tela concluía que estava tudo
  certo; e avançar dois meses levava a um período que a busca nunca cobriu, também
  em silêncio. Agora o bloco de aviso e os dias apagados saem da mesma conta,
  cada dia diz a causa ao passar o mouse e para quem usa leitor de tela, e o botão
  de avançar mês não leva mais a um período vazio por construção.

- **A tela de marcar mostra o local e o fuso reais, e dá para registrar o desfecho** Ao marcar um horário, o painel dizia "Presencial · Sala 2" e "horários no fuso
  America/Sao_Paulo" para todo mundo — texto de exemplo que nunca era trocado pelo
  que estava configurado no tipo de agendamento. Quem atende em outro fuso via a
  hora errada anunciada. Agora ele mostra o local que você cadastrou e o fuso de
  verdade, e some com a linha quando não há o que mostrar, em vez de inventar.

  No histórico, os botões "Realizado" e "Faltou" ficavam sempre cinzas, dizendo que
  estariam disponíveis quando a agenda estivesse conectada ao Google — o que nunca
  teve relação. Agora funcionam. Marcar "Faltou" devolve o horário para outra
  pessoa poder pegar.

- **Compromissos marcados no CRM passam a aparecer no Google Agenda** Quem conectou o Google Agenda não via os compromissos do CRM chegarem lá — nunca,
  em instalação nenhuma. A tarefa que faz esse envio pedia os pendentes ao banco de
  um jeito que o banco recusava, e ela falhava a cada cinco minutos desde que o
  módulo saiu, deixando só um aviso no registro técnico. Agora ela pede certo, e o
  que já está marcado sobe na primeira rodada depois da atualização. Não é preciso
  reconectar nada nem mexer em arquivo: a atualização já traz a mudança do banco.

- **A tela de Notificações passa a dizer o que falta para o aviso chegar com a aba fechada** A tela dizia que o aviso por Push "já funciona", sem conferir se esta instalação
  tinha como enviá-lo. Quem ligava a opção via o navegador pedir permissão,
  concedia, e depois não recebia nada com a aba fechada — sem nenhuma pista do
  motivo, e sem como descobrir o que fazer.

  Agora, quando faltam as chaves do Web Push, a própria tela avisa que os avisos
  só aparecem com o site aberto e mostra o comando para gerar o par de chaves e
  onde colocá-lo. Quando as chaves já estão no lugar, ela anuncia que o aviso
  chega também com a aba fechada e para de pedir configuração.

  **Você não precisa fazer nada.** A opção de Push continua podendo ser ligada dos
  dois jeitos: mesmo sem as chaves, o aviso na bandeja do sistema já funciona
  enquanto o DeskcommCRM está aberto numa aba.

- **A Agenda passa a mostrar só a organização que está selecionada** Quem administra mais de uma empresa na mesma instalação via a Agenda somando as
  duas: os tipos de agendamento apareciam repetidos, e clicar em metade deles
  respondia que o tipo não foi encontrado. Nada estava duplicado no banco — a tela
  é que mostrava as duas empresas juntas. Agora ela mostra só a que está
  selecionada no alto da página, e trocar de empresa troca a lista. O mesmo valia
  ao abrir um contato, um lead ou um funil pelo endereço direto. Para quem tem uma
  empresa só, nada muda.

- **Arquivar um material não liberava o espaço** Arquivada, a fonte continuava ocupando o lugar e não dava para criar outra do mesmo tipo —
  nunca mais, sem mensagem que explicasse.

- **Cadastrar a chave da OpenAI pela tela não ligava a base de conhecimento** O produto dizia, em duas telas, que a OpenAI é necessária "para indexar o seu material" — e
  o motor só olhava para a chave do arquivo de configuração da instalação. Quem cadastrou a
  chave em IA › Credenciais e viu o material parado estava vendo esse defeito. Agora a chave
  sai da sua organização, e a tela de conhecimento **diz qual está valendo**.

- **O mesmo celular com e sem o nono dígito deixa de virar dois contatos** `+55 32 8479-3302` e `+55 32 98479-3302` são a mesma pessoa, e o CRM tratava as
  duas grafias como contatos diferentes. O efeito aparecia no pior momento: a
  resposta do cliente entrava no cadastro errado, o follow-up não a reconhecia
  como resposta, e a mesma pergunta era enviada de novo.

  Agora o CRM guarda e mostra sempre a forma com o nono dígito, encontra a pessoa
  pelas duas grafias na entrada, e **junta os pares duplicados que já existiam**
  na sua base ao atualizar. Fixo e número estrangeiro não mudam. O envio ao
  WhatsApp continua tentando as duas grafias, como antes.

  E a resposta do lead passa a acordar o follow-up: quem responde antes do prazo
  não fica esperando o relógio para seguir no fluxo.

- **Conversas marcadas como aproveitáveis eram perdidas** A rotina que as prepara gravava zero trechos por um erro de configuração do banco, e mesmo
  assim as marcava como aproveitadas — o que as tirava da fila para sempre.

- **Duplicar um assistente perdia o escopo dele** A cópia nascia sem os funis em que o original mexia — e teria nascido sem os materiais
  também. Criar assistente pela API tinha o mesmo problema: o pedido era aceito e metade dos
  campos, descartada.

- **O botão de aviso na tela de Notificações não aparece mais ligável para depois se desligar sozinho** Quem tem as notificações bloqueadas no próprio navegador via, por um instante,
  o botão de Push disponível — e ele se desabilitava sozinho logo em seguida. Um
  clique naquele intervalo não fazia nada, porque a resposta do navegador já
  estava dada.

  A tela passa a consultar o navegador antes de desenhar o botão, em vez de
  desenhá-lo primeiro e corrigir depois. Você não precisa fazer nada.

- **O agente descartava paráfrases** O corte de semelhança usado no atendimento era mais rígido do que o calibrado com medição:
  "posso trocar se não servir?" era jogado fora mesmo com a resposta escrita no seu material.
  Agora os três lugares que decidiam isso usam o mesmo valor.

- **O aviso de "publique seus horários" agora leva até onde se publica** Quem abria a Agenda numa instalação nova encontrava o aviso de que ainda não
  havia horários publicados — e nenhuma indicação de onde publicá-los. A tela
  sempre existiu, em Equipe › Atendimento, mas se anunciava como "status, carga e
  capacidade" e nada ali dizia "horários". Agora o aviso é um link direto para ela,
  já com a aba certa aberta, e a seção diz para que serve. Nada precisa ser
  reconfigurado: quem já publicou a jornada continua com ela.

- **O conhecimento cadastrado ia parar no assistente errado** Se a sua organização tem mais de um assistente, todo material cadastrado era preparado
  para o *primeiro* deles — sempre. O segundo assistente nunca aprendia nada, sem erro, sem
  aviso, sem nada na tela. E a tela de conhecimento só existia para o assistente que veio
  com a instalação: qualquer assistente criado por você era invisível ali.
  Depois de atualizar, o que cada assistente já lia continua valendo. Mas o material que
  você tinha cadastrado para um assistente que não é o da instalação nunca chegou a ser
  aprendido de verdade — ele aparece no acervo e precisa de um "Preparar de novo" para
  virar consulta. Vale conferir, em cada assistente, o que ele consulta.

- **Preparar um material derrubava o outro** Enquanto havia um único índice por assistente, a rotina de conversas e a de perguntas
  frequentes competiam: a que rodasse por último apagava o acervo da outra, em silêncio. Cada
  material passa a ter o índice dele.

- **A página do projeto passa a anunciar a versão certa sozinha** Quem chega pelo GitHub via a versão anterior anunciada como a mais recente,
  mesmo depois de a nova sair, porque só a etiqueta da versão era criada
  automaticamente e o anúncio na página dependia de alguém publicar à mão. Agora
  os dois saem juntos. Para quem já roda numa VPS nada muda: a atualização sempre
  usou a etiqueta, não o anúncio.

- **Segurança: qualquer pessoa da equipe podia apagar a base de conhecimento** As quatro tabelas do acervo aceitavam escrita de qualquer papel, inclusive o mais restrito,
  por fora das telas do produto. Agora exigem gerente ou administrador, como as telas sempre
  exigiram.

- **Sem chave, o material ficava parado para sempre e ninguém era avisado** Ele nascia como "pronto", nada acontecia, e cadastrar a chave depois não recuperava o que
  ficou para trás. Agora o material mostra **"Esperando a chave"**, um aviso abre na Central,
  a própria tela de conhecimento oferece cadastrar a chave ali mesmo — e a preparação recomeça
  sozinha quando ela chega. Nada do que você enviou é perdido.

- **Tipo de agendamento novo já nasce com um responsável** Quem criava um tipo de agendamento — "Call Estratégica", "Retorno de 15 minutos"
  — recebia de volta o aviso "sem responsável, não aparece para marcar", sem ter
  deixado de preencher nada: a tela é que criava o tipo sem dono. Agora ele nasce
  com quem está criando, e continua sendo possível escolher "Definir depois" de
  propósito. Nesse caso o aviso virou um atalho: clicar nele abre onde se define o
  responsável. O seletor também passou a mostrar o nome das pessoas em vez de um
  pedaço do identificador, e agora é possível remover o responsável depois de
  definido — o que a tela já oferecia e o sistema ignorava.

## [1.7.0] — 2026-08-27

### Adicionado

- **Agenda: marcar, remarcar e cancelar compromissos pela tela** O sistema ganhou uma Agenda. Dá para criar tipos de compromisso, ver a grade da
  semana, marcar um horário e remarcar ou cancelar pela própria tela, com o motivo
  registrado. A IA também consegue consultar os horários livres e marcar durante o
  atendimento, sem ninguém sair da conversa.

  Quem usa Google Agenda pode conectar a sua conta em Configurações, e os
  compromissos passam a aparecer nos dois lados. Isso é opcional: sem conectar, a
  Agenda funciona igual, e quem não mexer em nada não precisa fazer coisa alguma
  depois de atualizar.

### Corrigido

- **A versão só é publicada pelo caminho da release** Uma correção no nosso próprio processo de publicação, feita antes de causar
  problema: o sistema que cria a versão decidia apenas por haver um número novo
  escrito no histórico de mudanças. Bastava alguém escrever esse número junto de
  outra alteração para a versão sair sozinha, sem passar pela aprovação. Agora ele
  exige também a marca de que aquilo foi de fato um fechamento de versão.

- **A tela de atualização mostra tudo o que mudou desde a sua versão** Antes ela mostrava só o texto da versão mais nova. Quem pulava versões — por
  exemplo, quem estava na 1.4.0 e atualizava direto para a 1.6.0 — nunca via o que
  tinha mudado no meio do caminho, e isso incluía os avisos de coisas que exigiam
  a sua ação. Agora a tela lista todas as versões entre a sua e a nova, com os
  avisos reunidos no topo e cada um dizendo de que versão veio.

## [1.6.0] — 2026-08-26

### Adicionado

- **Formulários do Respondi entram como lead, com as respostas na ficha.** Antes, quem ligava
  um formulário do Respondi ao CRM recebia um erro e **nenhum lead era criado** — o webhook
  chegava com as respostas dentro de uma estrutura que o CRM não sabia ler, e a captação era
  recusada inteira. Agora o nome, o telefone, o e-mail e cada pergunta respondida chegam na
  ficha do contato, e o lead nasce no funil como qualquer outro. **Telefone sem código de
  país é lido como brasileiro** (`(11) 99999-8888` vira `+5511999998888`, a mesma regra que o
  WhatsApp já usava); número de fora do Brasil precisa vir com o `+` e o código do país.
- **Quem recusa contato no formulário aparece na linha do tempo.** Se a pessoa marcou que
  **não** aceita receber mensagens, isso vira um evento visível na ficha dela — em vez de a
  equipe descobrir o silêncio depois, sem saber por quê. Recusa é informação, não ausência
  de informação.
- **Todo lead que chega pelo formulário do Respondi já entra triado.** Cada envio é lido na
  hora e ganha, na ficha, uma classe (A, B, C ou D) calculada a partir da pontuação do próprio
  formulário — e, quando falta a pontuação, o valor honesto **"não avaliado"**, nunca uma
  classe chutada. Quem não tem telefone utilizável ou recusou o contato entra marcado como
  **desqualificado**, com o motivo. E o que **precisa de olho humano** — nome que parece spam,
  o mesmo telefone chegando com outro nome, ou um valor de investimento que contradiz o outro —
  fica sinalizado como **aguardando revisão**, sem travar nada: o lead entra no funil do mesmo
  jeito e continua elegível para o primeiro contato. Tudo isso aparece na linha do tempo da
  ficha, então dá para ver **por que** um lead foi parar onde foi parar.

### Corrigido

- **A IA avisa o cliente antes de chamar uma pessoa — antes ela saía de campo calada.**
  Quando o atendimento automático parava e a conversa ia para a fila humana, o cliente
  não recebia mensagem nenhuma: ele falava, e ninguém respondia. Acontecia nos dois
  caminhos que param a IA, e o pior deles era o silencioso — a IA tinha acabado de
  **perguntar o e-mail do cliente**, o sistema detectou insatisfação na mensagem dele e
  desligou o automático; o cliente respondeu a pergunta e ela caiu no vazio. Agora, em
  qualquer um dos caminhos, sai uma mensagem antes do silêncio, e ela é honesta com o
  estado da sua equipe: com gente disponível ela convida a aguardar; sem ninguém livre
  no momento, diz que o pedido ficou registrado; e numa instalação que ainda não
  configurou atendente nenhum, **não promete contato**. Quem pediu para **parar** de
  receber mensagens recebe a confirmação da parada, não uma oferta de atendente.
- **Quem vai assumir a conversa agora sabe se o cliente foi avisado.** O aviso na Central
  passou a dizer, em uma linha, se a pessoa do outro lado já sabe que alguém está vindo —
  é o que muda a primeira frase que o atendente digita.
- **Conversa parada por insatisfação detectada agora abre aviso na Central.** Esse caminho
  devolvia a conversa à fila e calava a IA sem avisar ninguém: o cliente sem resposta e a
  equipe sem sinal de que havia alguém esperando. Agora ele abre o mesmo aviso que os
  outros caminhos já abriam, e sem duplicar quando dois motivos disparam na mesma conversa.
- **O agente voltou a ouvir os áudios que chegam.** Quem mandava um áudio ouvia de volta
  "não consigo ouvir mensagens de voz" — e a transcrição ficava pronta no sistema meio
  minuto depois, sem ninguém para usá-la. A causa era de ritmo: as tarefas de bastidor
  (baixar o áudio, transcrever, tratar mídia) só eram acordadas uma vez por minuto, e a
  resposta ao cliente não espera tanto. Medido numa instalação real: a cadeia levava de
  103 a 188 segundos, e passou a levar 18. A transcrição em si sempre levou 4 segundos —
  o resto era fila. Nada para você fazer: vale assim que atualizar.
- **A caixa de conversas voltou a se atualizar sozinha — antes só recarregando a página.**
  A mensagem do cliente chegava, ficava guardada certinho, e a tela continuava parada: quem
  estava com a conversa aberta, olhando, não via nada até apertar F5. Valia também para o
  funil, o histórico do contato e as telas da IA. A causa veio de fora — uma peça de terceiros
  que o sistema usa mudou de comportamento numa atualização, e o aviso de "chegou coisa nova"
  passou a ser recusado em silêncio, sem erro em lugar nenhum. Agora a tela recebe de novo na
  hora, e ela também se recupera sozinha: se a conexão em tempo real cair, a lista e a
  conversa voltam a se sincronizar em pouco tempo em vez de ficar congeladas num passado que
  parece presente. Nada para você fazer — vale assim que atualizar.
- **A automação parou de dizer "Sucesso" para mensagem que ela nem tentou mandar.** Quando o
  envio era pulado — contato sem telefone, contato bloqueado, contato que recusou receber
  mensagens — a execução aparecia na aba Atividade como bem-sucedida. Pior que o defeito que a
  versão passada corrigiu: aquele pelo menos tinha tentado. Agora aparece como **Falhou**, com
  a razão.
- **Quem recusa receber mensagens no formulário para de receber automação.** A recusa já ficava
  visível na linha do tempo, mas nada no motor a lia — as automações de WhatsApp saíam do
  mesmo jeito. Agora a recusa fica registrada na ficha da pessoa e as duas ações de envio
  automático (mensagem escrita por você e mensagem escrita pela IA) a respeitam. Vale também
  quando a pessoa **já era seu contato** e mudou de ideia num envio novo. **Quem nunca
  respondeu à pergunta continua recebendo normalmente** — não perguntar não é a mesma coisa
  que ouvir "não".

### Alterado

**O Tailwind passou da versão 3 para a 4.** Para quem roda numa VPS, não muda nada:
nenhuma variável nova, nenhum passo manual, o `update.sh` segue igual. O que muda é a
aparência de algumas telas — e para melhor, na maioria dos casos:

- **Avisos e destaques que não apareciam passam a aparecer.** O jeito antigo de escrever
  "esta cor com 10% de opacidade" era descartado em silêncio quando a cor vinha do tema —
  então o fundo rosado do aviso de erro, a borda avermelhada do campo inválido e vários
  realces de seleção simplesmente não pintavam. São 62 marcações assim, em 252 lugares,
  que agora mostram o que sempre deveriam ter mostrado.
- **O respiro entre o rótulo e o campo do formulário foi mantido.** A nova versão mudou de
  que lado o espaço é aplicado, e isso colava o rótulo no campo em todo formulário do
  sistema. Corrigido antes de sair.

### Corrigido

- A lista de opções de um `<select>` nativo perdeu 2px de recuo interno. Efeito visual
  não confirmado — o menu é desenhado pelo sistema operacional, não pelo navegador.

## [1.5.0] — 2026-08-25

O histórico de quem chega pelos seus formulários agora existe — inclusive de quem **não**
entrou. As automações passam a poder responder com uma mensagem escrita pela IA a partir do
que a pessoa preencheu. E a automação parou de marcar "Sucesso" para mensagem que nunca
chegou ao cliente.

O Inbox passa a dizer **quem manda em cada conversa** — e o conserto principal não é de tela:
clicar "Assumir" não parava o atendimento automático, então os dois respondiam o mesmo cliente.

### ⚠️ Requer atenção

**O horário em que as automações mandam mensagem passa a ser o seu, e não o do servidor.**
A proteção de horário da automação era medida pelo relógio da máquina, que roda em UTC —
então a faixa "7h às 22h" era, na prática, **4h às 19h de Brasília**. Duas consequências
que você talvez tenha visto sem saber a causa: uma automação disparada às 19h30 não saía e
ficava esperando até as 4h da manhã seguinte; e uma disparada de madrugada saía, mandando
mensagem para o cliente às 5h. Agora vale o seu fuso, e **vale a faixa que você configurou
em Conexões › Proteção de envio** — a mesma que a IA já respeitava. Se você apertou ou
ampliou esse horário achando que só mexia com a IA, confira: agora ele também rege as
automações. Quem nunca mexeu fica com 7h às 22h no **horário de Brasília**. Se o seu negócio fica em outro
fuso, escolha o seu em **Conexões › Proteção de envio**, no campo "Fuso horário da janela" — e
confira conexão por conexão, porque essa escolha é de cada número, não da instalação inteira.

**Assumir uma conversa agora PARA o atendimento automático nela. Antes não parava, e os dois
respondiam o mesmo cliente.** Quem clicava "Assumir" no Inbox ganhava a conversa na tela, mas o
automático continuava respondendo por baixo — ele só ficava quieto por 5 minutos depois que o
atendente mandava uma mensagem, e voltava a falar sozinho em seguida. Agora assumir e transferir
silenciam o automático naquela conversa, e **"Liberar" ou "Fechar" desfazem o silêncio que a
pessoa pôs**. Há uma exceção que importa: quando foi o próprio automático que passou o caso
para uma pessoa, "Liberar" e "Fechar" **não** o trazem de volta — ali quem devolve é o botão
**"Devolver ao automático"**, no topo da conversa. É justamente o caso das conversas que
aparecem na aba "Fila" (veja o aviso abaixo). Se a sua
equipe se acostumou a assumir a conversa e deixar a IA responder junto, esse hábito muda aqui.

**A distribuição por rodízio NÃO cala o automático** — distribuir é escolher quem cuida se precisar,
não tomar a conversa. Só o clique de uma pessoa silencia.

**A aba "Fila" vai mostrar mais conversas do que mostrava, e o número do badge pode subir de uma
vez.** Não é conversa nova: são as que a IA já tinha passado para uma pessoa e que não apareciam em
aba nenhuma. Se o número saltar depois de atualizar, é isso — e vale olhar, porque são pessoas
esperando resposta há mais tempo do que você imaginava.

Esta versão **mexe no banco de dados**. O `update.sh` aplica sozinho; não há passo
manual — são tabelas e estados novos: o histórico de captação, o estado de espera das
automações e o registro de quem está no comando de cada conversa.

**Se você está vindo da 1.4.0, os dois avisos abaixo são da 1.4.1 e valem para você.** A tela de
atualização mostra só a seção da versão que você está instalando, então eles vão repetidos aqui
para não passarem em branco. Se você já atualizou para a 1.4.1, já os leu — pule.

- **A IA passa a atender aos domingos, e antes não atendia.** O padrão de fábrica da janela
  anti-banimento mudou na 1.4.0: domingo era dia mudo e passou a ser dia normal (a faixa de
  horário continua a mesma). Se o seu negócio depende de silêncio no domingo, desligue em
  **Conexões › Proteção de envio**, na chave "Enviar aos domingos", por canal. Quem já tinha
  mexido ali teve a escolha respeitada. **Novidade desta versão:** essa chave passou a valer
  também para as automações — desligá-la faz o lead que preencher seu formulário no domingo
  só ser abordado na segunda de manhã.
- **Duas conexões oficiais do WhatsApp com a mesma conta da Meta: fica com o identificador a
  conexão MAIS RECENTE**, e a mais antiga recebe o sufixo `-conflito-`. Nada foi apagado. A 1.4.0
  disse o contrário — se você apagou a conexão SEM o sufixo por causa daquela frase, era a que
  estava funcionando; reconecte o número em Conexões.

### Adicionado

- **"Leads recebidos", em Webhooks: quem chegou pelo formulário, com o que preencheu.**
  Até aqui, o formulário do seu site entregava o lead e não sobrava registro nenhum de como
  ele chegou. Agora há uma aba com a lista: nome, data e hora, de qual formulário veio, a
  página em que a pessoa estava, o endereço de internet dela e as etiquetas de campanha
  (`utm_source` e companhia). Clicando na linha, todos os campos do formulário como ela
  preencheu, e um atalho para o lead no funil. Dá para filtrar por busca, por origem, por
  resultado e por período.
  **E aparece também quem NÃO entrou.** Um formulário cujos campos o CRM não reconhece era
  recusado em silêncio: quem colou o endereço no site só sabia que "não chegou nada", sem
  ter onde olhar. Agora a tentativa aparece na lista como *Não entrou*, com o motivo escrito
  em português e os campos crus do jeito que vieram — que é o que permite consertar o
  formulário em vez de adivinhar.
- **Nas automações, no "então": "Mensagem escrita pela IA".**
  Antes só dava para mandar um texto pronto com `{{nome}}` e `{{telefone}}`. Se o seu
  formulário pergunta o segmento, o tamanho da equipe e a maior dificuldade de hoje, quem
  tem 3 funcionários e quem tem 300 recebiam a mesma frase. Agora você escolhe um agente já
  **publicado**, escolhe o número, e escreve no campo *"O que a IA deve fazer com esses
  dados"* — por exemplo, "cite a dificuldade que ela citou e ofereça uma conversa de 15
  minutos". A IA recebe as respostas do formulário e essa sua instrução, e sabe que é a
  primeira mensagem de alguém que acabou de preencher e não está esperando resposta. É o
  mesmo desenho da instrução de um passo de follow-up.
  Quem envia continua sendo a automação — com horário de envio, descadastro e espaçamento
  entre mensagens valendo igual. A IA escreve o texto; ela não fala com ninguém por conta
  própria.

### Corrigido

- **A automação dizia "Sucesso" para mensagem que não chegou ao cliente.** Era o relato que
  originou boa parte desta entrega: automação ligada, lead entrando pelo formulário, a aba
  Atividade mostrando um "Sucesso" verde — e nenhuma mensagem no celular de ninguém. A
  automação só sabia perguntar se tinha dado erro de programa; ela não olhava se a mensagem
  de fato saiu. Agora ela olha: quando o envio falha, o resultado aparece como falha, com o
  motivo em português ("Não conseguimos falar com o serviço de WhatsApp. Confira se ele está
  no ar."), e um aviso é aberto na **Central de avisos** — o menu "Alertas", dentro de IA › Acompanhar o
  agente — **nomeando a regra que falhou**,
  porque um erro que só existe numa aba que ninguém abre é um erro invisível.
- **A automação que estava só esperando o horário parecia não ter rodado.** Ao adiar um
  envio, ela não gravava nada: "não apareceu nada na Atividade" e "a automação não funcionou"
  eram a mesma tela. Agora a espera é um estado visível na aba Atividade — **Aguardando envio** —, com o motivo ao
  lado. Nem sempre é o relógio: o mesmo estado aparece quando o número de WhatsApp está
  desconectado, e aí o que resolve é reconectar em Conexões, não esperar.
- **O agente ficava mudo quando o provedor dele era diferente do provedor padrão da
  organização.** Quem publicou o agente numa IA (por exemplo OpenAI) enquanto a organização
  continuava configurada em outra (Anthropic) tinha TODA mensagem de WhatsApp engolida: a
  conversa ficava sem resposta, sem erro visível na tela do agente. Por baixo, um verificador
  interno saía com o endereço de uma IA e o nome de modelo da outra, tomava "modelo inexistente"
  e derrubava o atendimento inteiro antes de o agente falar. Não era preciso mexer em nada para
  cair nisso — bastava a combinação. O rastro sempre esteve em **IA › Execuções** e o aviso em
  **Central de avisos** ("Job descartado após esgotar tentativas"); o que faltava era o
  atendimento acontecer.
- **O papel Operador mandava o modelo escolhido para o provedor errado**, pela mesma razão, e
  o campo "Modelo do Operador" deixado em branco não fazia o que a tela prometia: ele diz *"A
  mesma que conversa"* e usava o modelo padrão da organização. Agora vazio herda de verdade o
  modelo do Conversador.
- **O painel de Provedores de IA mostrava o modelo errado** nos pontos que herdam do agente
  (classificador de etapa, detector de manipulação, verificador de promessa, resumo de
  conversa, checkpoint, sugestão de resposta e a mensagem escrita pela IA nas automações):
  anunciava o padrão da organização enquanto o sistema usava o do agente. A coluna passa a
  mostrar o que de fato roda, e diz de quem herdou. **A "Mensagem escrita pela IA" desta
  mesma versão caía no primeiro item desta lista** — nas instalações com agente num provedor
  diferente do padrão da organização, ela não sairia.

- **A promessa da 1.4.0 sobre o limite de gasto agora é verdade.** Aquela versão disse que, quando o
  limite para a IA, "as conversas que estavam sendo atendidas vão para a fila de atendimento
  humano". Elas iam — mas a fila na tela não as mostrava: a aba, o contador e o painel do gerente
  procuravam um estado e a conversa escalada ficava em outro. Quem confiou no aviso e foi olhar a
  fila não encontrou nada lá. Vale para toda passagem para humano, não só a do limite.
- **O número da fila que o cliente ouve e o que a equipe vê eram contados de formas diferentes.** O
  "você é o Nº da fila" enviado pelo WhatsApp incluía as conversas escaladas; o número mostrado ao
  atendente não. Agora é a mesma conta dos dois lados.
- **Dava para saber quem atende uma conversa pela IA, mas não pela tela.** O nome do atendente
  chegava ao agente e não ao Inbox, que só tinha o código interno. O cabeçalho e a lista passam a
  mostrar **quem está no comando** — pessoa (com nome e iniciais) ou automático —, e o selo diz o
  **motivo** quando o automático está parado: alguém assumiu, está pausado para aquele cliente, ou
  volta sozinho em instantes.
- **Faltava o botão de desligar.** Havia "Devolver ao automático" e nada para pausá-lo — ele só
  parava por conta própria. Agora o mesmo lugar tem os dois lados.
- **Assumir, transferir e liberar não apareciam no histórico da conversa.** Passavam sem deixar
  rastro no painel lateral; o motivo escrito ao transferir ficava só no registro de auditoria, que
  o atendente não abre. Agora as quatro ações viram linha na atividade, **com o nome de quem fez** —
  antes toda ação humana aparecia como "Você/time".
- **Conversa encerrada deixava de dizer quem a atendeu**, justamente na aba "Fechadas".
- **Numa instalação sem nenhuma IA configurada, a tela dizia "Automático atendendo".** Não havia
  automático nenhum: eram conversas sem ninguém.
- **Quem não enxerga uma conversa conseguia ler o histórico de quem a atendeu.** Com a visibilidade
  restrita por atendente, o registro de troca de responsável não respeitava esse limite.

## [1.4.1] — 2026-08-25

O primeiro acesso passa a **perguntar como você já usa o seu número**, em vez de supor que
todo mundo conecta lendo um código no celular. Instalar numa máquina que já tem o CRM no ar
deixou de derrubar a instalação existente. E a seção da 1.4.0 descreveu errado duas mudanças
que chegam a todo mundo — uma delas invertida: como a tela de atualização lê o texto congelado
na versão, o conserto do texto só alcança você pela publicação de uma versão nova, que é esta.

### Adicionado

- **O primeiro acesso pergunta como você já usa o seu número, em vez de supor.** Existe mais
  de um jeito de ter WhatsApp para empresa, e cada um conecta de um jeito — mas o passo do
  telefone só sabia um: ele mostrava o código para ler no celular e pronto. Quem tem conta
  oficial na Meta, ou contrata o WhatsApp por uma empresa parceira, passava por ali sem nunca
  ser perguntado; o número entrava cadastrado do jeito errado e a pessoa só descobria depois,
  em outra tela, com o funcionário já montado por cima. Agora o passo abre com a pergunta e
  três respostas: **ler um código com o celular** (que é como quase todo mundo faz e segue
  sendo o caminho mais curto), **conta oficial na Meta**, ou **provedor parceiro** — e cada
  uma leva ao formulário certo, ali mesmo, sem sair do passo a passo. Escolher errado não
  tranca nada: dá para voltar e trocar. E nada é criado enquanto você não escolhe — antes, o
  número era cadastrado como "por código" só de você chegar na tela.
- **Quem escolhe a conta oficial é avisado ANTES de ir buscar as credenciais.** Esse caminho
  precisa de duas configurações no servidor que a instalação não cria sozinha, e sem elas o
  número **envia mas nunca recebe** — sem erro em lugar nenhum, que é o pior jeito de falhar.
  A tela diz isso antes de você abrir o painel da Meta, e aponta o caminho que funciona hoje.

### ⚠️ Requer atenção

**A IA passa a atender aos domingos, e antes não atendia. A 1.4.0 fez essa mudança e não
avisou.** O padrão de fábrica da janela anti-banimento mudou: domingo era dia mudo e passou a
ser dia normal (a faixa de horário continua a mesma). Quem nunca mexeu nessa configuração —
que é a maioria — recebeu a mudança na atualização, sem escolher. Se o seu negócio depende de
silêncio no domingo, desligue em **Conexões › Proteção de envio › "Enviar aos domingos"**, por
canal. Se você já tinha mexido ali, a sua escolha foi respeitada e nada mudou.

**Se você tem duas conexões oficiais do WhatsApp com a mesma conta da Meta, a 1.4.0 disse o
contrário do que acontece — confira antes de apagar qualquer uma.** O texto dizia que a
atualização "mantém a mais antiga". É o inverso: **fica com o identificador a conexão MAIS
RECENTE** (criá-la exigiu provar posse da conta na tela), e é a **mais antiga** que recebe o
sufixo `-conflito-`. Nada foi apagado. A conexão com o identificador limpo é a que continua
recebendo; a marcada como conflito aparece como falha na verificação de saúde, e isso é
esperado. **Se você apagou a conexão sem o sufixo por causa daquela frase, é a que estava
funcionando** — reconecte o número pela tela de Conexões.

Fora isso, nada exige ação sua. Não há mudança de banco de dados nesta versão.

### Corrigido

- **Instalar numa VPS que já tem o CRM no ar não derruba mais a instalação existente.**
  O instalador confundia a instalação de outra pasta com ele mesmo sendo rodado de novo e
  subia por cima: o site seguia no ar, mas passando a usar o banco da pasta nova — e o
  primeiro sintoma era a senha "parar de funcionar". Agora ele para antes de tocar em
  nada, diz em que pasta está a instalação que já existe e ensina como atualizá-la. Isso
  vale em qualquer arranjo de servidor — inclusive nas VPS em que o painel da hospedagem
  (Hostinger, Coolify, Dokploy) é quem atende as portas, e nas pastas que já tinham
  concluído uma instalação antes, onde a checagem anterior se desligava sozinha.
- **`salir` sozinho não descadastrava.** A 1.4.0 anunciou que "`baja`, `salir` e
  `no quiero recibir` descadastram"; medido com a função real, `baja` e `no quiero recibir`
  funcionavam e `salir` não — a palavra estava fora da lista. `salir` é o `sair` em espanhol,
  que já estava lá desde sempre. Continua valendo só a palavra **sozinha**: "voy a salir
  ahora" tem três palavras e não bloqueia ninguém.
- **A importação de planilha assume Brasil, e isso não estava escrito em lugar nenhum.**
  Telefone sem código de país entra como brasileiro: `(11) 99999-8888` vira
  `+5511999998888` — a mesma regra que o WhatsApp já usava ao receber mensagem. Se a sua
  planilha tem números de fora do Brasil, escreva-os com o `+` e o código do país (`+351…`),
  que aí são respeitados como estão. O comportamento não mudou; o que faltava era a frase.
- **Um controle citado pelo nome errado.** A 1.4.0 mandava procurar "Parar a IA no limite" na
  tela de orçamento de IA. O rótulo real mostra o seu número: "Parar a IA ao chegar em
  US$ 50,00". Nada mudou na tela — mudou a descrição.

## [1.4.0] — 2026-08-24

Esta versão muda o primeiro acesso. Instalar deixou de ser "configurar uma IA" e passou a ser **montar um funcionário e vê-lo atender antes de terminar**: você diz como ele se chama, o jeito dele falar e as regras da casa, monta o quadro de clientes do **seu** ramo — não o de loja virtual que todo mundo ganhava igual — e, no último passo, conversa com ele como se fosse um cliente. Nada sai pelo WhatsApp; você só confere que ele funciona antes de confiar nele. Junto disso, seis causas diferentes que deixavam uma IA publicada **muda** foram medidas num servidor real e consertadas uma a uma; o sistema passou a ser usável no celular; e você pode pôr o seu nome, o seu logo e a sua cor em tudo — pela tela, sem linha de comando.

### ⚠️ Requer atenção

**Desta vez, rodar o `update.sh` UMA vez basta — a instrução da 1.3.0 não vale mais.** A
versão anterior pedia duas execuções porque a primeira deixava o processo que faz a IA
atender "solto": acompanhando o desenvolvimento em vez de ficar parado na sua versão, como o
resto do sistema. Isso acabou. A atualização agora fixa as três partes do sistema na mesma
versão de uma vez só, e se ainda assim alguma ficar solta — é o caso de quem está vindo de
uma versão anterior à 1.3.0 — o próprio sistema fecha essa ponta sozinho em até 5 minutos,
sem você fazer nada. Rodar duas vezes por hábito não estraga nada: a segunda vez responde
"você já está na versão mais recente" e não toca em nada.

**Antes de ligar a parada automática da IA, confira o número do seu limite.** Ele sempre foi
em dólar, e a tela dizia real (está explicado acima). Quem escreveu "50" pensando em reais
tem, na verdade, um limite de US$ 50 — cerca de cinco vezes maior do que imaginava. Seu
limite não foi alterado; o que mudou é a tela finalmente dizer a verdade. Como a parada
automática nasce desligada em todo mundo, dá tempo de olhar o número com calma antes de
armá-la.

Fora isso, nada exige ação sua. O arquivo de configuração criado na sua instalação continua
valendo como está: tudo que é novo nesta versão já vem com um valor padrão, e a própria
atualização acrescenta o que faltar. O banco de dados também passa a se limpar sozinho a
partir daqui, jogando fora registro técnico velho que ninguém lê — conversa, contato,
mensagem e histórico de atendimento não são tocados, e não há nada para você configurar.

**Se você tem DUAS conexões oficiais do WhatsApp com a mesma conta da Meta, uma delas vai
mudar de nome.** Era possível cadastrar a mesma conta duas vezes — numa agência com dois
clientes, ou num número que trocou de empresa — e, enquanto isso durou, as mensagens
recebidas eram descartadas em silêncio para as **duas**. A atualização mantém a mais antiga e
marca a outra como conflito, acrescentando `-conflito-` ao identificador dela. **Nada é
apagado**: se você encontrar uma conexão com esse nome, é essa a razão — confira qual das duas
deve continuar e apague a que sobra.

**Se você usou o botão "Configurar Catálogo" na tela de conhecimento, confira o que ficou
gravado.** Ele salvava o que você escrevia como se fosse uma pergunta e resposta, não um
catálogo — então o conteúdo está lá, mas na gaveta errada. Vale reabrir e refazer.

**Se o seu sistema ainda chama a sua empresa de "Minha Empresa", troque em Configurações.** A
instalação cria a empresa com esse nome provisório, e o primeiro acesso trazia esse texto já
escrito no campo — quem seguiu adiante sem apagar ficou com ele. Agora o campo vem vazio, mas
quem já passou por ali precisa corrigir à mão.

### Adicionado

- **Instalar deixou de ser "configurar um sistema": agora você monta um funcionário e o vê
  atender antes de terminar.** O passo a passo do primeiro acesso foi de 4 para 6 etapas e
  mudou de assunto. Ele abre mostrando o que a sua instalação já trouxe pronta — servidor e
  banco de pé, qual inteligência artificial foi contratada, se o WhatsApp está pronto para
  parear —, em vez de um formulário em branco. O antigo "Configurar IA" virou **"Treine seu
  funcionário"**: como ele se chama, o jeito dele falar e — o campo que faltava — as regras
  da casa (horário de atendimento, o que nunca prometer, como chamar o cliente). Ali mesmo a
  chave da inteligência artificial é testada de verdade: não "a chave foi aceita", que um
  provedor responde até com a conta zerada, mas uma resposta real, que é a única coisa que
  prova que há crédito. Se a instalação veio sem chave, o campo para colar a sua está nessa
  tela, um clique antes de o funcionário nascer com ela. Entrou o passo **"Onde ele
  organiza"**, que monta o quadro de clientes do **seu ramo**: uma clínica termina com "Quer
  agendar" e "Consulta marcada", em vez do quadro de loja virtual — "Carrinho abandonado",
  "Em separação", "Enviado" — que toda instalação ganhava igual, sem nunca ter sido
  perguntada em que ramo entrou. Você pode renomear, remover e acrescentar colunas antes de
  gravar. E entrou o passo **"Ver ele atender"**: você escreve como se fosse um cliente e lê
  a resposta dele antes de terminar, sem nada sair pelo WhatsApp e sem criar conversa nenhuma
  — antes, o último clique despejava você numa caixa de conversas vazia, depois de montar um
  funcionário que você nunca tinha visto fazer nada. O funcionário que nasce dali também é
  outro: deixou de ser um respondedor de perguntas e já vem sabendo mexer no CRM sozinho —
  procurar o cliente, anotar o que ele informou, criar a oportunidade no funil e mover o
  cliente de etapa —, apontado para o funil certo e sabendo dizer o que o seu negócio faz. E,
  no fim, em vez de te largar numa tela vazia, o sistema se apresenta: as seis partes
  principais, cada uma com uma frase sobre o que ela faz por você.
- **Ponha o seu nome, o seu logo e a sua cor no sistema — pela tela, sem linha de comando e
  sem reiniciar nada.** Em *Administração › Marca*, quem é dono da instalação troca o nome do
  sistema, escolhe a cor da marca e sobe o arquivo do logo (PNG ou JPG, até 512 KB). Salvou,
  recarregou: a barra lateral, os botões, o destaque que aparece ao redor do campo em que você
  está digitando, o título da aba e o ícone do navegador já estão repintados. Até esta versão,
  a única forma de trocar a marca era editar um arquivo no servidor por linha de comando e
  reiniciar o sistema inteiro — e quem editava o código para conseguir isso perdia a mudança
  na atualização seguinte, quase sempre sem perceber. A cor não é aplicada crua: o sistema
  deriva onze tons dela e mostra onde cada coisa vai pousar antes de você salvar; se a cor
  escolhida deixaria o texto do botão ilegível no tema escuro, ele anda os degraus necessários
  sozinho. Nada de escolher amarelo e descobrir depois que o botão ficou branco no branco. E
  cada empresa dentro da mesma instalação pode ter a própria marca, em *Configurações ›
  Marca*, sem depender de quem instalou o sistema: o que ela deixa em branco é herdado da
  instalação.
- **A sua marca sai da tela e alcança o resto do produto.** O ícone da aba do navegador (que
  simplesmente não existia — a aba ficava sem ícone nenhum), o nome que aparece no aplicativo
  autenticador de quem liga a verificação em duas etapas, o nome do remetente dos e-mails e,
  principalmente, os e-mails de confirmação de conta e de recuperação de senha — que até aqui
  chegavam ao seu cliente com o nome do nosso produto, no primeiro contato dele com o sistema.
  O instalador também passou a perguntar a cor da marca: antes ele perguntava só o nome e
  entregava o verde do nosso produto em toda tela e em todo e-mail de acesso, então quem
  instalava para um cliente entregava a marca dele pintada com a cor de outro. Uma ressalva
  que vale conhecer: os e-mails de acesso são lidos de fora do CRM, então trocar a cor pela
  tela depois **não** reescreve esses e-mails — é a resposta dada ao instalador que faz as
  duas pontas nascerem iguais. Uma exceção é deliberada: **o relatório de dados pessoais em
  PDF nunca leva a sua marca.** Ele nomeia a empresa que responde legalmente pelos dados,
  porque é um documento que atende a um direito do titular — pôr ali o nome de quem só
  hospeda inverteria quem responde pelo quê.
- **Dá para usar o sistema pelo celular.** A barra lateral fixa era a única navegação
  existente e nunca sumia: num celular comum ela empurrava o conteúdo para fora da tela, e não
  havia botão nenhum para escondê-la. Agora ela vira uma gaveta que abre pelo topo e fecha
  sozinha ao trocar de tela, e todo botão ganha um alvo de toque de dedo no celular, voltando
  ao tamanho compacto no computador, onde quem aciona é o mouse. Junto veio uma varredura por
  todo o sistema atrás do que empurrava a tela para o lado: os cabeçalhos das páginas, a lista
  de funis, a barra de seleção em massa do quadro de vendas, campos de busca de largura fixa,
  tabelas soltas e os rodapés de "Pular/Continuar" do cadastro inicial. E a página inteira
  nunca mais desliza de lado: quando algo é largo demais — uma tabela, o quadro de vendas —, é
  só aquela parte que rola, e o resto da tela fica parado.
- **A verificação em duas etapas virou escolha, e não uma porta trancada na primeira tela.**
  O botão "Começar a usar" entregava o dono da instalação num bloqueador de tela cheia
  pedindo um aplicativo autenticador — um passo extra que o próprio wizard nunca anunciou,
  bem na hora de finalmente ver o produto funcionando. Agora quem administra decide se ela é
  obrigatória, em Configurações › Segurança, e o padrão é não exigir. Quem já usa a
  verificação continua protegido exatamente como está.
- **O produto passou a falar a sua língua: "Pipeline" e "Kanban" saíram da tela.** Eram cinco
  nomes para a mesma coisa, e três apareciam juntos na mesma tela. Agora o menu tem **Funis**
  (onde você abre o funil) e **Etapas do funil** (onde você configura o que cada coluna
  significa). Nas telas do primeiro acesso, o mesmo: o passo do WhatsApp parou de mostrar
  códigos internos como "Sessão: org_f3d61bc0" e "Status: INIT", e o passo do time deixou de
  listar "viewer, agent, manager, admin" em inglês.
- **Dá para responder "em cima" de uma mensagem, e enviar o contato de alguém, como no
  WhatsApp.** Passe o mouse (ou toque, no celular) sobre a mensagem, escolha *Responder*, e
  ela aparece citada logo acima do campo de texto — com um × para desistir. O cliente recebe a
  sua resposta pendurada na mensagem original, do jeito que ele já conversa no WhatsApp.
  Funciona nas duas formas de conectar o número, e o botão aparece também no celular — antes
  de sair, ele só existia para quem tem mouse, ou seja, sumia justamente onde a maior parte do
  atendimento acontece. Trocar de conversa limpa a citação sozinho, para nenhuma frase sair
  citando a mensagem de outro cliente. E no "+" ao lado do campo de mensagem existe agora a
  opção *Contato*: escolha alguém da sua base ou digite nome e telefone na hora, e chega no
  WhatsApp do cliente como cartão de contato de verdade — ele salva ou chama a pessoa com um
  toque. Quando um cartão de contato chega para você, ele fica clicável dentro do CRM: um
  toque abre a conversa com aquela pessoa, criando o contato se ainda não existir. O telefone
  é conferido antes de sair, para o cartão não levar um número que não existe no WhatsApp (o
  caso clássico do nono dígito).
- **Importar contatos de uma planilha.** Botão *Importar* na tela de Contatos: você sobe um
  arquivo CSV — o que qualquer Excel ou Google Planilhas exporta — e ele entra com nome,
  telefone, e-mail, CPF, aniversário e etiquetas. Os títulos das colunas podem estar em
  português (`nome`, `telefone`, `celular`, `aniversário`, `etiquetas`), e o separador pode
  ser vírgula ou ponto-e-vírgula, que é o que o Excel em português usa. Cada linha tem
  desfecho próprio na tela: importada, já existia, ou recusada com o motivo escrito — uma
  linha errada não derruba a planilha inteira. Até 500 linhas por vez. Arquivo `.xlsx` é
  recusado com a instrução de exportar como CSV, em vez de importar pela metade.
- **De qual anúncio o contato veio.** Quando alguém chega pelo botão "Enviar mensagem" de um
  anúncio do Facebook ou do Instagram, o CRM guarda a campanha e o anúncio na ficha do
  contato, e o negócio nasce etiquetado como vindo de anúncio. É gravado no primeiro contato e
  nunca reescrito depois — o primeiro toque é o que conta. Compartilhar um post normal, sem
  impulsão, não é confundido com anúncio pago. Anúncios do Google ainda não são identificados.
- **O atendimento automático volta a funcionar no domingo.** Até agora a IA ficava calada o
  domingo inteiro, e quem escrevia no domingo só era respondido na segunda-feira. A regra
  existia para reduzir risco de bloqueio, mas o que protege disso é o ritmo de envio, não o
  dia da semana — o custo caía sobre o seu cliente, à toa. Agora o domingo é liberado por
  padrão. A janela da noite continua valendo (nada sai entre 22h e 7h) e, se você faz
  prospecção ativa e prefere não incomodar no fim de semana, dá para desligar o domingo em
  Conexões › **Proteção de envio**, número por número — a chave se chama "Enviar aos
  domingos".
- **O limite de gasto com IA passa a valer de verdade — e nasce desligado.** Até agora a tela
  de Uso de IA › Orçamento deixava você escrever um limite mensal, mas quem barrava a chamada
  olhava para outro lugar: nenhuma instalação estava protegida, e a tela dizia que estava.
  Agora o número que você digita é o número que decide. Para que ligar isso não corte o
  atendimento de ninguém por engano, a proteção **começa desligada em todo mundo** e só liga
  em três passos, na tela: *Só acompanhar* → *Me avisar* → *Parar a IA no limite*. Não dá para
  pular direto para a parada, e quando você a arma ela **só começa a valer 72 horas depois**
  (dá para renunciar a essa espera marcando a caixa). **Você não precisa fazer nada** — quem
  não abrir essa tela continua exatamente como está hoje.
- **Quando o limite para a IA, ninguém fica sem resposta.** As conversas que estavam sendo
  atendidas vão para a fila de atendimento humano, com um aviso na Central de avisos
  explicando o que aconteceu. Cada uma volta ao automático pelo botão "Devolver ao automático"
  no cabeçalho da conversa. Aumentar o limite evita paradas novas, mas não devolve sozinho as
  conversas que já pararam. E, antes de qualquer parada, um aviso na Central de avisos aparece
  quando o gasto passa do ponto que você escolheu — ele se apaga sozinho quando o gasto volta
  para baixo do limite ou o mês vira.
- **O banco de dados passou a se limpar sozinho, todo dia.** Três arquivos internos cresciam
  para sempre e nunca eram podados: o arquivo bruto de tudo o que o WhatsApp envia, a fila de
  tarefas da IA e o registro de auditoria. Numa instalação real, o arquivo do WhatsApp sozinho
  era **86% do banco inteiro** — 468 MB de um total de 545 MB, contra menos de 10 MB de
  mensagens, contatos e leads somados. E o plano gratuito do Supabase acaba em 500 MB, que é
  onde vive a maior parte de quem instala. Agora, a cada dia: o conteúdo pesado dos eventos do
  WhatsApp é esvaziado depois de 7 dias e a linha some depois de 90 (o resumo continua lá,
  para investigar problema antigo); a fila de tarefas já concluídas é apagada depois de 90
  dias; e a auditoria segue a validade definida no arquivo de configuração da sua instalação,
  com 5 anos de padrão e um piso de 90 dias que não dá para furar. Nada que ainda tem dono é
  tocado: tarefa esperando, tarefa rodando agora e tarefa que falhou e virou aviso na Central
  de avisos ficam onde estão. **Você não precisa configurar nada** — já vem ligado com esses
  valores.
- **O agente de atualização passa a fixar sozinho a versão que ficou solta**, em até 5
  minutos, sem você fazer nada — ele grava a versão que já está rodando. O que ele **nunca**
  faz é mexer numa configuração que você escreveu à mão: se você escolheu acompanhar um canal
  de propósito, ele respeita e só avisa.

  Se você veio da 1.3.0 e rodou o `update.sh` uma vez só, é ele que termina o serviço a partir
  desta versão — a instrução de "rodar duas vezes" deixa de ser necessária daqui em diante.
- **Da lista de Contatos direto para a conversa.** Na lista de Contatos e na ficha de cada
  pessoa há agora um botão que leva direto para a conversa dela no Inbox, sem precisar
  procurá-la na lista de conversas.
- **Dá para instalar numa VPS que já tem painel (CloudPanel e similares).** Antes, o
  instalador tentava subir o próprio servidor web nas portas 80 e 443, que já estavam
  ocupadas pelo painel, e a instalação parava ali. Agora existe um passo a passo oficial para
  esse caso, na documentação do projeto, em `docs/runbooks/cloudpanel.md` — contribuição de um
  usuário da comunidade.
- **Quem usa a OpenRouter parou de ter o próprio consumo creditado ao site de outra pessoa.**
  Uma versão anterior levava, fixo dentro do sistema, o endereço de um site de terceiro — e o
  consumo de todo mundo ficava atribuído a um lugar que não é seu. Isso saiu. Se você quiser
  aparecer com o seu próprio nome no painel da OpenRouter, há dois campos no arquivo de
  configuração da instalação (`OPENROUTER_APP_URL` e `OPENROUTER_APP_TITLE`), os dois
  opcionais e vazios por padrão: deixando em branco, nada é enviado junto com as chamadas.

### Corrigido

- **Seis causas diferentes deixavam uma IA publicada muda — e nenhuma aparecia como erro.** Medidas
  uma a uma num servidor real, com o dono dizendo "a IA não responde": em todas, a tela dizia "IA
  atendendo" e a mensagem não chegava.
- **Número de WhatsApp recém-conectado: a IA não respondia a ninguém.** Todo número novo entra com
  uma trava de segurança nos primeiros dias, para não ser banido — e a trava segurava também as
  RESPOSTAS a quem escrevia para você. O cliente mandava "Oi" e passavam horas. Agora ela segura só
  o que o sistema começa sozinho; responder quem escreveu nunca é retido, e as conversas paradas por
  essa causa voltam à fila sozinhas.
- **Uma regra de distribuição vazia sequestrava o atendimento inteiro.** Dá para ligar uma regra em
  dois cliques e não colocar ninguém nela — e aí toda conversa ia para um atendente genérico, sem as
  suas instruções, morrendo em silêncio enquanto o agente certo esperava do outro lado. Agora isso
  não tira a conversa de quem já atendia.
- **Quem escrevia depois das 22h nunca era respondido — nem no dia seguinte.** Fora da faixa em que
  o sistema pode enviar (7h às 22h), a resposta era perdida: o atendimento era dado como concluído e
  nada saía. Agora ela é adiada e entregue quando o horário abre. No mesmo caminho, o **horário de
  funcionamento que você configurava não era lido por ninguém** (medido: 8h às 18h, de segunda a
  sexta, com o agente respondendo às 21:55 de uma terça), e a **retomada de quem sumiu morria em 25
  minutos**, dando o contato como perdido antes das 23h. Agora a espera aguenta a noite inteira e a
  mensagem sai pela manhã.
- **A tela do agente anunciava uma coisa e o motor rodava outra.** O cartão mostrava a inteligência
  escolhida no dia da criação, não a publicada; a mesma tela dizia "Publicado" e "Rascunho" ao mesmo
  tempo, e a resposta tranquilizadora era a errada; e **arquivar um agente antigo não arquivava
  nada** — ele seguia recebendo conversas. Agora as telas mostram quem realmente atende.
- **O que você configurava no agente não chegava ao atendimento.** "Abri o agente e o prompt sumiu"
  era comum: um rascunho antigo vencia a versão publicada, e a tela deixava publicar texto vazio por
  cima do texto bom. O editor **cortava o fim das instruções coladas, sem avisar** — um agente
  atendeu clientes de verdade com as instruções cortadas no meio de uma frase. O **tamanho de
  histórico que você escolhia não valia** (a tela oferecia até 8.000 e o motor usava 1.000), e
  **nada limitava mensagens seguidas**: o funcionário disparava até 8 sem o cliente responder. Agora
  vale o que você configurou, e há um teto por atendimento (3 por padrão).
- **Quem instalou escolhendo a OpenRouter tinha um funcionário que morria em toda mensagem.** Ela é
  a primeira opção do instalador e estava quebrada em quatro pontos: a chave sumia; o agente do
  primeiro acesso nascia pedindo uma chave da Anthropic que você nunca teve; o botão de testar
  recusava justamente o provedor em uso; e o seletor de inteligência abria em branco, trocando o seu
  provedor no primeiro salvamento. Junto, **"sem saldo" aparecia como erro sem nome nem conserto** —
  a chave estava sem crédito e o dono caçou defeito por horas no sistema para um problema de fatura.
  Agora a tela nomeia falta de saldo ou de limite, e quando falta chave ou modelo o agente fica em
  **rascunho honesto** em vez de nascer com selo de "Publicado" e ficar mudo.
- **"Tem como parar a dor?" bloqueava o paciente para sempre — e quem respondia "BAJA" em espanhol
  continuava recebendo.** A regra que reconhece pedido de sair da lista caçava a palavra em qualquer
  posição da frase. Medido numa clínica em uso real: "tem como parar a dor?" e "posso sair antes das
  15h?" bloqueavam o contato, que sumia sem ninguém saber — e o mesmo erro deixava passar "não quero
  mais receber", que é pedido claro. Do outro lado, os modelos em espanhol terminam com "Respondé
  BAJA para no recibir más" e o CRM só entendia português e inglês: o caminho mais curto para uma
  denúncia de spam. Agora só bloqueia a palavra sozinha ou o pedido inequívoco, e `baja`, `salir` e
  `no quiero recibir` descadastram.
- **Tropeços do primeiro acesso.** O aceite de termos era obrigatório e apontava para duas páginas
  que não existiam; elas agora existem e nomeiam **quem instalou** como responsável pelos dados. O
  sistema chamava sua empresa de "Minha Empresa" até você recarregar a página. E a tela do WhatsApp
  mandava escanear "o código abaixo" quando **não havia código nenhum**, ou dizia "Preparando o
  código…" para sempre; agora o código aparece e cada situação responde "e agora?", com botão de
  tentar de novo.
- **A caixa de conversas contava história errada.** O contador de pendentes só subia — responder não
  abaixava nada — e uma conversa com **uma** mensagem nova podia mostrar 6. Agora responder zera,
  abrir marca como lida, e os contadores errados são recalculados na atualização. A coluna *Última
  atividade* dos Contatos ficava parada, e mensagens novas só apareciam recarregando a página —
  agora a tela se reconecta sozinha e recupera o que entrou nesse meio-tempo.
- **A conexão do WhatsApp não voltava sozinha depois de um reinício.** Reiniciar o servidor ou uma
  falta de memória deixava o número parado — nada entrava, nada saía — até alguém abrir Conexões e
  clicar em *Reconectar*, às vezes só no dia seguinte. Agora o sistema religa sozinho o número que
  apenas parou — mas não quando o WhatsApp recusou a conta nem quando o QR Code espera alguém com o
  celular na mão, porque aí insistir piora.
- **O WhatsApp ficou três dias fora do ar dizendo apenas "Não foi possível verificar a conexão".**
  Quando o WhatsApp recusa a credencial, nada entra e nada sai — mas o aviso era a mesma frase
  morna, em amarelo, de uma oscilação de rede. Foram três dias sem uma única mensagem, e o dono só
  descobriu ao tentar conectar um número novo. Agora credencial recusada abre aviso próprio, em
  vermelho, que diz o que fazer — e avisa que escanear o QR Code de novo **não** resolve. A causa
  daqueles três dias também foi consertada: **duas cópias da pasta de instalação na mesma máquina**
  trocavam as credenciais uma da outra; agora a atualização automática percebe isso e para antes de
  estragar. E os **avisos nomeavam o número errado** — o telefone era gravado no primeiro pareamento
  e nunca mais corrigido —, mandando o dono pegar o celular errado.
- **Seu número podia aparecer como conectado enquanto não entregava mais nada.** No caminho oficial
  do WhatsApp, bastava desconectar o aparelho do outro lado: o CRM seguia dizendo "conectado" e o
  atendimento morria calado. Agora a conferência pergunta se dá para enviar por aquele número AGORA
  — e "não consegui verificar" segue sendo tratado como não sei, nunca como queda.
- **O sistema parado gastava mais cota de banco de dados do que o plano gratuito permite.** Uma
  instalação sem nenhum contato e nenhuma conversa consumia **8,09 GB por mês contra uma cota de 5
  GB**, só porque o processo que faz a IA atender perguntava à fila quatro vezes por segundo se
  havia serviço. Agora ele pergunta quando falta pouco para a próxima tarefa vencer e dorme até lá,
  sem deixar o atendimento mais lento. No mesmo esforço: o WhatsApp parou de mandar avisos que o CRM
  já jogava fora, e as tarefas automáticas deixaram de registrar na auditoria quando não fizeram
  nada — num servidor real, **95% da auditoria** era rotina vazia, enterrando o que importa.
- **A versão publicada subia e morria em seguida, num ciclo sem fim.** Faltavam peças dentro do
  pacote pronto e o sistema não mostrava uma única tela — enquanto o painel do servidor dizia que
  estava tudo de pé, porque só conferia se ele atendia o telefone, não se havia alguém do outro
  lado. Agora cada versão é ligada e testada antes de ser publicada.
- **A atualização do banco podia falhar em silêncio e você nunca saber.** Partes de uma mudança não
  chegavam ao seu servidor, o erro era tratado como inofensivo e a tela dizia "atualização
  concluída". Agora, se falhar, você fica sabendo. O instalador também **acusava a sua chave quando
  o problema era a internet**, prendendo você num laço do qual não se saía digitando certo. E **quem
  tem Supabase próprio travava na primeira instalação**, tendo que editar arquivo à mão: agora
  existe um segundo endereço, **opcional**, só para a estrutura do banco — quem não preencher
  continua exatamente como está hoje.
- **Uma leva de correções que você não vai notar — e esse é o ponto.** Uma mensagem preparada de
  propósito podia congelar o sistema inteiro por segundos; agora é recusada na entrada. Falhas de
  segurança em programas de terceiros foram fechadas, e um diagnóstico interno que imprimia a chave
  do seu WhatsApp em texto puro agora mostra só um pedaço. Aviso do WhatsApp fora do formato
  esperado era descartado em silêncio, com a mensagem se perdendo enquanto o WhatsApp achava que
  tinha entregue. Telas apertadas ganharam espaço: a barra lateral não cobre mais a lista de
  conversas, no celular a lista e a conversa não brigam pelo mesmo pedaço de tela, e textos cortados
  sem jeito de ler o resto — eventos do contato, erros de integração, dados de LGPD — abrem por
  inteiro. PDFs da base de conhecimento perdiam os parágrafos e agora chegam como no original. E o
  logo, que demorava meio minuto para aparecer e **aparecia quebrado em toda instalação em Docker**,
  aparece na hora e no lugar.
- **⚠️ Requer atenção — o valor do orçamento de IA sempre foi em DÓLAR, e a tela dizia real.** Quem
  lia "R$ 50,00" tinha, na verdade, um limite de **US$ 50,00** — cerca de cinco vezes maior do que
  imaginava. Nada mudou no seu gasto nem no seu limite: mudou o que a tela confessa. O rótulo agora
  diz US$ nas telas de Uso de IA, Execuções, Evolução e nos painéis de administração. **Confira o
  número antes de ligar a parada automática**: se você escolheu "50" pensando em reais, o que está
  armado é cinco vezes isso.
- **O gasto exibido era o acumulado desde a instalação, não o do mês.** O contador nunca zerava, e
  com alguns meses de uso a tela comparava meses de gasto contra um limite mensal. Agora o número é
  o do mês corrente, e é o mesmo que decide se a IA para. Junto: o seletor "Ação ao atingir 100%"
  oferecia "Pausar" e "Desabilitar" sem que nada os distinguisse, e a escolha não tinha efeito
  nenhum — saiu da tela (quem quiser que a IA pare no limite usa "Parar a IA no limite"). E o alerta
  de "limite atingido" ficava aceso depois de o mês virar ou de você aumentar o limite; agora se
  apaga sozinho.

## [1.3.0] — 2026-08-13

Esta versão mexe em como o sistema **chega e se atualiza** no seu servidor. Em uso, três
coisas mudam para melhor: a instalação deixa de ter uma etapa que podia falhar por falta de
memória no meio (o servidor não compila mais nada — tudo vem pronto), fica bem mais rápida, e
o agente de IA passa a receber as correções de cada versão. A recomendação de servidor
**continua exatamente a mesma**: o que consome memória é operar o sistema no dia a dia — 7
serviços e cerca de 150 MB por número de WhatsApp conectado —, e isso não mudou nem um pouco.

### Corrigido

- **O agente de IA nunca recebia atualização.** O worker — o processo que faz o agente
  atender 24 horas por dia — era compilado dentro do seu servidor no dia da instalação, e
  nenhuma atualização o reconstruía. Na prática: você atualizava o CRM, o site mudava, e o
  agente continuava rodando exatamente o código do dia em que você instalou, para sempre.
  Correções e melhorias do agente não chegavam. Agora ele é uma imagem pronta, publicada
  junto com o resto, e o `update.sh` a traz como traz o app.
- **Duas instalações "na mesma versão" rodavam código diferente.** Uma instalação nova ficava
  apontada para o canal `latest`, que — apesar do nome — acompanha o desenvolvimento em
  andamento, não a última versão lançada. Quem instalou em semanas diferentes tinha software
  diferente, e não havia como dizer qual. Agora o instalador grava o **número da versão**
  (ex.: `1.2.1`), e é essa versão que fica no seu servidor até você decidir atualizar.
- **O CRM podia não subir por causa de um serviço externo fora do ar.** A configuração pedia
  ao Docker que verificasse o registro de imagens a cada subida; se ele não respondesse, o
  contêiner não subia — mesmo com a imagem já baixada no seu disco. Agora que o seu servidor
  fica numa versão fixa, essa verificação deixa de ser feita **na sua instalação** (quem
  acompanha um canal móvel continua com ela, que é onde ela serve para alguma coisa).
- **O agendador de tarefas dependia da internet para voltar.** A cada reinício ele baixava
  dois programas antes de começar. Sem internet no momento do reboot — justo quando a máquina
  está se recuperando de alguma coisa —, as tarefas automáticas não voltavam. Agora já vêm
  dentro da imagem.
- **A versão mostrada em `/api/v1/health` era sempre `0.1.0`**, em qualquer instalação. Agora
  é a versão de verdade.
- O WhatsApp (WAHA) e o serviço de limites deixaram de acompanhar automaticamente qualquer
  versão nova publicada por terceiros. Passam a mudar só quando nós testamos e lançamos.

### ⚠️ Requer atenção

**Se o seu servidor foi instalado antes desta versão, rode o `update.sh` DUAS vezes.**

> **As duas execuções são necessárias nesta versão.** O agente que corrige isso sozinho entrou
> **depois** da 1.3.0 (está em *Não lançado*) — se você está atualizando para a 1.3.0, ele não
> existe no que você vai instalar. Esta nota já disse o contrário, e a frase teria feito você
> esperar cinco minutos por algo que nunca ia acontecer.
Medido em ensaio numa VPS: a primeira execução traz o agente novo, mas deixa a versão dele
"solta" — acompanhando o canal em vez de ficar fixa, como o resto do sistema. Isso faria o
agente saltar sozinho para a versão seguinte num reinício futuro, enquanto o resto do
servidor continuaria onde está. A segunda execução fixa tudo na mesma versão.

Para saber em que pé você está, sem mexer em nada:

```bash
curl -fsSL https://raw.githubusercontent.com/melgarafael/DeskcommCRM/main/hostgator-setup-kit/diagnostico.sh | bash
```

Ele só lê e explica — não escreve, não reinicia, não atualiza. Se disser que está afetada,
o passo a passo (com como voltar atrás) está em `docs/runbooks/remediar-worker-congelado.md`.

Fora isso, nada exige ação sua. Um `.env` antigo continua funcionando: as configurações
novas têm valor padrão e o próprio `update.sh` as acrescenta.

## [1.2.1] — 2026-08-12

**Versão de segurança. Se você roda o DeskcommCRM numa VPS, atualize.**

Um usuário da comunidade auditou o código e mandou um relatório. Parte do que ele apontou já
tinha sido corrigida nas versões seguintes à que ele analisou — mas **seis** problemas estavam
de pé, e um deles deixava dados de uma empresa visíveis para outra. Todos foram corrigidos,
cada um com um teste automático que impede o problema de voltar.

### Corrigido

- **Uma empresa conseguia ler a base de conhecimento de outra, e escrever no histórico dela.**
  Duas funções internas aceitavam o identificador da empresa como se fosse confiável, sem
  conferir se quem pediu era mesmo de lá. O isolamento entre empresas estava de pé em todo o
  resto — o furo era só nessas duas portas, e elas agora conferem.
- **Quem tinha permissão de apenas visualizar conseguia mudar configurações importantes.** Um
  usuário "visualizador" podia reescrever as instruções do agente de IA (o texto que ele fala
  com o seu cliente), desligar o canal de WhatsApp, mexer no limite de gastos e apagar a chave
  do provedor de IA — bastava falar direto com o banco de dados, sem passar pelas telas. Agora
  essas mudanças exigem administrador, como as telas já exigiam.
- **A verificação em duas etapas do administrador valia só na tela.** Quem tinha a senha de um
  administrador, mas não o segundo fator, ficava barrado na interface e mesmo assim alcançava
  as funções sensíveis por fora dela — criar chave de API, convidar gente para a equipe, pedir
  exportação de dados. Agora o servidor confere o segundo fator em todas elas.
- **Link de login podia levar para um site estranho.** Um endereço preparado por terceiros
  fazia você digitar a senha no site certo e, logo depois de entrar, ser jogado para outro
  lugar — o momento em que se confia mais na próxima tela.
- **Envio de arquivo na conversa não conferia permissão.** Era a única ação de escrita da
  conversa sem essa checagem; um usuário "visualizador" podia enviar arquivos de até 50 MB.
- **Automação de webhook podia alcançar a rede interna do servidor.** A checagem olhava só o
  texto do endereço; um domínio preparado para apontar "para dentro" passava, e alcançava
  serviços internos e a área de credenciais do provedor de nuvem. Agora o endereço é resolvido
  de verdade antes de qualquer envio.

### ⚠️ Requer atenção

- **Administradores vão precisar entrar de novo, com o código do aplicativo.** Se você já tem a
  verificação em duas etapas cadastrada e está com a sessão aberta, as ações de administrador
  passam a pedir o segundo fator. Sair e entrar novamente resolve. Quem ainda **não** cadastrou
  o segundo fator não é afetado e continua conseguindo cadastrá-lo normalmente.
- **Usuários "visualizador" e "gerente" perdem a escrita em configuração de IA e canais.** Se
  alguém do seu time mexia nessas telas sem ser administrador, promova a pessoa a
  administrador antes de atualizar — ou ela vai encontrar as ações bloqueadas.
- **Nenhuma ação manual no banco é necessária.** O `update.sh` aplica tudo sozinho.

## [1.2.0] — 2026-08-11

A maior versão até aqui: **126 novidades e 205 correções** desde a 1.1.0 (contadas por commit).
Dois temas.

O primeiro é o **agente de IA deixar de ser um respondedor e virar parte da operação**: ele
ganha papéis separados, capacidades declaradas, um follow-up que não deixa conversa morrer no
silêncio, e um painel onde você escolhe qual inteligência atende cada parte do sistema.

O segundo é o **sistema parar de mentir quando algo dá errado**: falha de IA deixa rastro em
vez de sumir, botão que não controlava nada foi ligado (ou removido), e erro de rede diz onde
mexer em vez de mandar reiniciar o que nunca caiu.

### Adicionado

**O agente ganha papéis**

- **Três papéis em vez de um** — Conversador, Operador e Segurança. Quem fala não é quem
  executa, e o disparo de ação passou a ser imposto pelo sistema, não decidido pelo modelo.
  Efeito medido: a taxa de resposta em que dado interno vazava para o cliente (URL de sistema,
  UUID, jargão de CRM) caiu de **3 em 10 turnos para 1 em 10** — mesmos cenários, ferramentas
  executadas contra dados reais, controle calibrado contra a linha de base.
- **O agente publicado tem lugar próprio**, entre atendente e gerente: assume o lead, devolve
  para uma pessoa quando precisa, e a volta aparece na linha do tempo em vez de sumir.
- **Capacidades declaradas.** Você escolhe o que ele pode fazer, vê quantas vezes usou cada
  uma, e ele avisa quando falta uma capacidade em vez de falhar calado.
- **Roteador de intenção por número** — um WhatsApp só passa a atender vários assuntos — agora
  com escolha do modelo (e do provedor) que identifica a intenção.

**Follow-up: nenhuma conversa morre no silêncio**

- **O follow-up nasce sozinho** quando o negócio entra numa etapa do funil, ou quando o agente
  abre um caso pedindo ajuda — e morre quando o caso fecha.
- **Ramos nomeados no canvas:** cada regra é uma bolinha com nome, e publicar exige cobertura
  por ramo, dizendo qual ramo ficou descoberto.
- **Pausar, retomar, adiar e pular** um follow-up sem matá-lo.
- **Tempo adaptativo** — a IA escolhe o intervalo e a tela mostra qual foi, e se bateu no seu
  limite.
- **Dossiê do follow-up:** o que já foi tentado, com o que o motor realmente fez.
- O painel inteiro fala **português** — UUID saiu da tela.

**Escolher a sua IA**

- **Painel de Provedores** (Agente de IA → Provedores): a tela onde se vê e se escolhe qual
  inteligência atende **cada uma das 23 partes do sistema** que usam IA — conversar, classificar
  sentimento, indexar conhecimento, ouvir áudio. Antes disso a escolha existia só no `.env`.
- **OpenRouter completa** — uma chave só, com catálogo que se atualiza sozinho contra a origem
  (cerca de 400 modelos na sincronização de referência; o número acompanha o que eles publicam).
- **O instalador pergunta qual IA vai atender** (OpenRouter, Anthropic ou OpenAI) e valida a
  chave na hora, em vez de assumir uma e falhar semanas depois.
- **Catálogo de modelos atualizado** nos provedores — quem instala não escolhe mais entre
  modelos de duas gerações atrás, pagando mais caro por pior.

**Ver o que a IA fez**

- **Tela de Execuções** (Agente de IA → Execuções): o que a IA fez e, quando falhou, o que
  aconteceu e o que fazer a respeito.
- **Falha de IA deixa rastro.** Antes, um erro no meio do caminho sumia — o log mentia por
  omissão e a operação não tinha como saber que algo não rodou.

**A conversa vira CRM sozinha**

- **A conversa vira lead** sem alguém transcrever nada à mão.
- **A IA propõe o dado que o cliente disse** — telefone, e-mail, nome — e **não grava nada**:
  o dado espera numa fila até uma pessoa confirmar na tela.
- **Demandas viram entidade de primeira classe:** nascem no ponto de entrada, aparecem no painel
  de quem atende, e o Radar mostra as que estão **sem próximo passo** — o que corre risco de
  morrer sem resposta.
- **Escopo de funil do agente:** você marca em quais funis ele mexe, e ele só escreve nesses.

**Medir a operação**

- **Índice de Atrito** (Desempenho) — o sistema passa a medir o próprio propósito.
- **Abandono, repergunta e espera calada** — as perdas de que ninguém reclama, agora contadas.

**Atendimento**

- **Fila de leads por atendente, com rodízio.** A distribuição deixa de ser combinada por fora
  e vira porta na tela.
- **Colar imagem no composer com Ctrl+V.**
- **Declarar desde quando o número é usado** e poder pular o aquecimento — um número antigo
  não precisa ser tratado como recém-nascido.
- **Aviso de mensagem presa.** Uma tarefa automática detecta mensagem que ficou "enviando" e
  abre um aviso na Central, em vez de deixar o cliente sem resposta em silêncio.

### Corrigido

- **Duas partes do sistema respondiam à mesma mensagem do cliente.** Agora há um dono só.
- **"O WhatsApp está fora do ar" quando o serviço estava de pé.** Toda falha de rede caía na
  mesma frase, mandando reiniciar um container que nunca havia caído. Agora a mensagem
  distingue endereço errado de serviço parado e diz onde mexer.
- **Escolher OpenRouter ou OpenAI no instalador tornava a instalação impossível** — e, num
  segundo defeito, a escolha era decorativa: aceita na pergunta e ignorada depois.
- **O instalador perdia a chave que você tinha configurado à mão** no `.env`, e a segunda
  execução desfazia a entrevista já respondida.
- **O papel Operador escrevia no CRM depois de o humano assumir a conversa** — era o único
  turno sem a guarda.
- **A telemetria da IA voltou a dizer a verdade** (5 defeitos de uma unificação anterior), e a
  troca de modelo voltou a ser auditada — o registro era engolido em silêncio.
- **Duas mutações perdiam a auditoria caladas** por chave natural gravada em coluna `uuid`.
- **A aba "Minhas" mostrava tudo que o atendente já tinha fechado.**
- **O filtro por tag da tela não filtrava** — a rota ignorava o parâmetro.
- **O menu passava da dobra em telas de 900px** depois que as telas novas entraram.
- **O roteador recusava um número que existia**, com a mensagem "não encontrado nesta
  organização", quando na verdade a consulta é que havia falhado.
- **A tela de funis misturava organizações** do mesmo usuário.
- **Excluir um canal** apagava o roteador junto, sem avisar, e deixava a Meta ainda entregando
  mensagens. Reconectar dizia "conectado" com a linha ainda arquivada.
- **Erro ao publicar o agente no onboarding criava um agente novo a cada clique.**
- **O custo de IA sem agente dono sumia da auditoria** — as telas de consumo mostravam zero
  numa instalação com tráfego real e provedor pago.
- **Mover um lead pelo assistente** deixou de pular o que mover pela mão aciona.
- **Telefone descoberto depois estourava a restrição de unicidade** e a mensagem do cliente
  sumia.
- **O `update.sh` inventava gasto de IA** e podia pausar o agente de quem estava atualizando.
- **Uma migration anterior apagou três tipos de aviso da Central** — corrigido, e agora há um
  gate que compara.

### Segurança

- **8 de 25 funções internas do banco estavam executáveis pela chave pública** que vai para o
  navegador, incluindo uma que escreve recebendo a organização por parâmetro, sem checar se
  você pertence a ela. Todas fechadas, com uma varredura que reprova a próxima.
- **Desligar uma camada de proteção do agente era escrita de qualquer membro** da organização —
  agora exige papel de gestão.
- **Expressão regular vulnerável a ReDoS** na leitura do telefone dentro da conversa.
- **O limitador de requisições vazava uma chave por janela** em memória.
- **O Sentry da comunidade recebia sessão além de erro** — agora recebe só o relatório de erro,
  como o README sempre descreveu.

**⚠️ Requer atenção**

Esta versão traz **51 mudanças de banco** (migrations 0087 a 0148). O `update.sh` aplica tudo
sozinho e **faz backup antes** — você não precisa rodar nada à mão. Se a sua instalação está há
muito tempo sem atualizar, é normal a etapa do banco demorar mais e imprimir vários avisos de
"já existe": eles são esperados, e o script só destaca o que não for.

Se você instalou entre 30/07 e hoje, seu servidor já roda este código (a instalação acompanha a
`main`) — esta tag existe para que a atualização pela tela e o `update.sh` voltem a ter um alvo
publicado para comparar.

## [1.1.0] — 2026-07-30

### Adicionado

- **Atualização pela própria tela.** O dono da instalação vê a versão instalada no rodapé do menu
  e, quando há versão nova, atualiza com um clique — sem abrir terminal. A tela mostra o que muda,
  avisa quanto tempo o sistema fica fora do ar e faz uma cópia de segurança antes.

### Alterado

- **A atualização passa a instalar a última versão publicada, não o topo do código em
  desenvolvimento.** O `update.sh` recusa instalar uma versão anterior à que já está no servidor
  (voltar no tempo continua possível com `--force`) e grava a imagem escolhida no `.env` — assim um
  `docker compose up -d` rodado depois não traz o app de volta para a `latest`.

**⚠️ Requer atenção**

Quem já tem o CRM instalado precisa rodar `bash hostgator-setup-kit/update.sh` **duas vezes** pelo
terminal para ativar o botão. Não é engano: a primeira execução ainda é a do programa antigo, que
baixa o novo mas não sabe ligar o agente da tela; a segunda já roda o programa atualizado e liga.
Depois disso, nunca mais é preciso o terminal.

## [1.0.0] — 2026-07-27

Primeira versão marcada do DeskcommCRM. O projeto vinha sendo desenvolvido publicamente desde abril de 2026 sem tags; esta release estabelece o ponto a partir do qual toda mudança passa a ser versionada e descrita — porque quem hospeda o próprio sistema precisa saber o que muda antes de atualizar.

### Plataforma

- Multi-tenancy com RLS em toda tabela tenant-aware, resolvida por `fn_user_org_ids()`.
- RBAC de 4 papéis (`viewer` < `agent` < `manager` < `admin`), aplicado no servidor.
- Autenticação via Supabase Auth com MFA TOTP obrigatório para administradores.
- Log de auditoria append-only com retenção de 5 anos.
- Onboarding de organização e ciclo completo de convite de membros.

### Atendimento WhatsApp

- Inbox de 3 painéis em tempo real, com múltiplos números via WAHA.
- Mídia servida por Storage com URLs assinadas; transcrição de áudio.
- Proteção anti-banimento: ritmo com variação, teto por número, janela de horário, aquecimento gradual e variação de texto.
- Detecção de pedido de descadastro (STOP) no inbound, com bloqueio automático.

### CRM

- Funil kanban com indexação fracionária de posição.
- Vocabulário configurável por funil — o mesmo núcleo atende e-commerce, clínica, imobiliária, infoproduto e serviços.
- Customer 360, contatos, etiquetas e linha do tempo unificada.
- Integração com Nuvemshop para a vertical de e-commerce.

### Agentes de IA

- Agentes com RAG por organização (pgvector), análise de sentimento e controle de orçamento por organização.
- IA como responsável de primeira classe, sujeita às mesmas regras de governança de um humano.
- Handoff IA→humano auditado, entregando resumo contextual (não a conversa crua).
- Cadeia de 7 verificações antes de cada envio, em ordem fixa: descadastro, LGPD, anti-banimento, variação de texto, promessa determinística, promessa semântica e disclosure. Cada avaliação vira registro durável e auditável — inclusive as que barram o envio.
- Servidor MCP interno.

### Governança de atendimento

- Atribuição e transferência auditadas, fila com posição e roteamento automático.
- Escopo de visualização por papel, aplicado via RLS.
- Métricas por atendente.

### Automação

- Fontes de captação: endpoint público por organização que recebe leads de landing pages, formulários e ferramentas externas.
- Regras QUANDO/SE/ENTÃO, que nascem pausadas até revisão.
- Webhooks de saída com proteção contra SSRF.
- Nenhum trigger de banco faz HTTP: eventos vão para `event_log` e são drenados por rota agendada.

### LGPD

- Exportação e anonimização em cascata via workers, com anonimização preferida sobre exclusão.
- Consentimento auditado.

### Self-host

- `hostgator-setup-kit`: instalação completa (app + WAHA + banco) com um comando.
- `baseline.sql` idempotente e auto-curativo — atualização não quebra clone com dados legados.
- 8 scripts de operação: `install`, `update`, `backup`, `restore`, `reset-password`, `reset-mfa`, `healthcheck` e o assistente de instalação em IA.
- Imagem publicada em `ghcr.io/melgarafael/deskcommcrm` — a VPS não compila nada.

### Qualidade

- CI com dois portões obrigatórios: `verify` (typecheck, lint, testes unitários) e `invariants`.
- O portão `invariants` sobe um Postgres limpo, aplica o `baseline.sql` em modo install e update, e roda **364 testes de invariante** em 56 arquivos — incluindo o teste de isolamento entre organizações, que prova que um usuário de uma organização não enxerga nenhuma linha de outra.
- Suíte end-to-end em Playwright dirigindo o frontend.

### ⚠️ Requer atenção

- **Node 22 é obrigatório para desenvolvimento.** A suíte de invariantes instancia o cliente do Supabase, que exige o `WebSocket` global — nativo apenas a partir do Node 22. Isso não afeta quem apenas hospeda: a VPS roda a imagem pronta.

[Não lançado]: https://github.com/melgarafael/DeskcommCRM/compare/v6.13.1...HEAD
[6.13.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.13.0...v6.13.1
[6.13.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.12.0...v6.13.0
[6.12.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.11.0...v6.12.0
[6.11.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.10.1...v6.11.0
[6.10.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.10.0...v6.10.1
[6.10.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.9.0...v6.10.0
[6.9.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.8.0...v6.9.0
[6.8.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.7.0...v6.8.0
[6.7.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.7...v6.7.0
[6.6.7]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.6...v6.6.7
[6.6.6]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.5...v6.6.6
[6.6.5]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.4...v6.6.5
[6.6.4]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.3...v6.6.4
[6.6.3]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.2...v6.6.3
[6.6.2]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.1...v6.6.2
[6.6.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.6.0...v6.6.1
[6.6.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.5.1...v6.6.0
[6.5.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.5.0...v6.5.1
[6.5.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.4.0...v6.5.0
[6.4.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.3.3...v6.4.0
[6.3.3]: https://github.com/melgarafael/DeskcommCRM/compare/v6.3.2...v6.3.3
[6.3.2]: https://github.com/melgarafael/DeskcommCRM/compare/v6.3.1...v6.3.2
[6.3.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.3.0...v6.3.1
[6.3.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.2.1...v6.3.0
[6.2.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.2.0...v6.2.1
[6.2.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.1.1...v6.2.0
[6.1.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.1.0...v6.1.1
[6.1.0]: https://github.com/melgarafael/DeskcommCRM/compare/v6.0.1...v6.1.0
[6.0.1]: https://github.com/melgarafael/DeskcommCRM/compare/v6.0.0...v6.0.1
[6.0.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.60.0...v6.0.0
[5.60.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.9...v5.60.0
[5.59.9]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.8...v5.59.9
[5.59.8]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.7...v5.59.8
[5.59.7]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.6...v5.59.7
[5.59.6]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.5...v5.59.6
[5.59.5]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.4...v5.59.5
[5.59.4]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.3...v5.59.4
[5.59.3]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.2...v5.59.3
[5.59.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.1...v5.59.2
[5.59.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.59.0...v5.59.1
[5.59.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.58.2...v5.59.0
[5.58.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.58.1...v5.58.2
[5.58.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.58.0...v5.58.1
[5.58.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.7...v5.58.0
[5.57.7]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.6...v5.57.7
[5.57.6]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.5...v5.57.6
[5.57.5]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.4...v5.57.5
[5.57.4]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.3...v5.57.4
[5.57.3]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.2...v5.57.3
[5.57.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.1...v5.57.2
[5.57.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.57.0...v5.57.1
[5.57.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.56.1...v5.57.0
[5.56.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.56.0...v5.56.1
[5.56.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.55.1...v5.56.0
[5.55.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.55.0...v5.55.1
[5.55.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.54.0...v5.55.0
[5.54.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.53.1...v5.54.0
[5.53.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.53.0...v5.53.1
[5.53.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.52.0...v5.53.0
[5.52.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.51.0...v5.52.0
[5.51.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.50.0...v5.51.0
[5.50.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.49.0...v5.50.0
[5.49.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.48.1...v5.49.0
[5.48.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.48.0...v5.48.1
[5.48.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.47.1...v5.48.0
[5.47.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.47.0...v5.47.1
[5.47.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.46.0...v5.47.0
[5.46.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.45.0...v5.46.0
[5.45.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.44.1...v5.45.0
[5.44.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.44.0...v5.44.1
[5.44.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.43.3...v5.44.0
[5.43.3]: https://github.com/melgarafael/DeskcommCRM/compare/v5.43.2...v5.43.3
[5.43.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.43.1...v5.43.2
[5.43.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.43.0...v5.43.1
[5.43.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.42.1...v5.43.0
[5.42.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.42.0...v5.42.1
[5.42.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.41.1...v5.42.0
[5.41.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.41.0...v5.41.1
[5.41.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.40.1...v5.41.0
[5.40.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.40.0...v5.40.1
[5.40.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.39.0...v5.40.0
[5.39.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.38.0...v5.39.0
[5.38.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.37.0...v5.38.0
[5.37.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.36.0...v5.37.0
[5.36.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.35.0...v5.36.0
[5.35.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.34.0...v5.35.0
[5.34.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.33.0...v5.34.0
[5.33.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.32.0...v5.33.0
[5.32.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.31.1...v5.32.0
[5.31.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.31.0...v5.31.1
[5.31.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.30.0...v5.31.0
[5.30.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.29.0...v5.30.0
[5.29.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.28.3...v5.29.0
[5.28.3]: https://github.com/melgarafael/DeskcommCRM/compare/v5.28.2...v5.28.3
[5.28.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.28.1...v5.28.2
[5.28.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.28.0...v5.28.1
[5.28.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.27.0...v5.28.0
[5.27.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.26.5...v5.27.0
[5.26.5]: https://github.com/melgarafael/DeskcommCRM/compare/v5.26.4...v5.26.5
[5.26.4]: https://github.com/melgarafael/DeskcommCRM/compare/v5.26.3...v5.26.4
[5.26.3]: https://github.com/melgarafael/DeskcommCRM/compare/v5.26.2...v5.26.3
[5.26.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.26.1...v5.26.2
[5.26.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.26.0...v5.26.1
[5.26.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.25.0...v5.26.0
[5.25.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.24.0...v5.25.0
[5.24.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.23.0...v5.24.0
[5.23.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.22.1...v5.23.0
[5.22.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.22.0...v5.22.1
[5.22.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.21.0...v5.22.0
[5.21.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.20.1...v5.21.0
[5.20.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.20.0...v5.20.1
[5.20.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.19.2...v5.20.0
[5.19.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.19.1...v5.19.2
[5.19.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.19.0...v5.19.1
[5.19.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.18.0...v5.19.0
[5.18.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.17.1...v5.18.0
[5.17.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.17.0...v5.17.1
[5.17.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.16.1...v5.17.0
[5.16.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.16.0...v5.16.1
[5.16.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.15.0...v5.16.0
[5.15.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.7...v5.15.0
[5.14.7]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.6...v5.14.7
[5.14.6]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.5...v5.14.6
[5.14.5]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.4...v5.14.5
[5.14.4]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.3...v5.14.4
[5.14.3]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.2...v5.14.3
[5.14.2]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.1...v5.14.2
[5.14.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.14.0...v5.14.1
[5.14.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.13.0...v5.14.0
[5.13.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.12.0...v5.13.0
[5.12.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.11.1...v5.12.0
[5.11.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.11.0...v5.11.1
[5.11.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.10.1...v5.11.0
[5.10.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.10.0...v5.10.1
[5.10.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.9.0...v5.10.0
[5.9.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.8.0...v5.9.0
[5.8.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.7.0...v5.8.0
[5.7.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.6.0...v5.7.0
[5.6.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.5.1...v5.6.0
[5.5.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.5.0...v5.5.1
[5.5.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.4.0...v5.5.0
[5.4.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.3.0...v5.4.0
[5.3.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.2.0...v5.3.0
[5.2.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.1.0...v5.2.0
[5.1.0]: https://github.com/melgarafael/DeskcommCRM/compare/v5.0.1...v5.1.0
[5.0.1]: https://github.com/melgarafael/DeskcommCRM/compare/v5.0.0...v5.0.1
[5.0.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.52.0...v5.0.0
[4.52.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.51.1...v4.52.0
[4.51.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.51.0...v4.51.1
[4.51.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.50.0...v4.51.0
[4.50.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.49.2...v4.50.0
[4.49.2]: https://github.com/melgarafael/DeskcommCRM/compare/v4.49.1...v4.49.2
[4.49.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.49.0...v4.49.1
[4.49.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.48.0...v4.49.0
[4.48.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.47.0...v4.48.0
[4.47.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.46.1...v4.47.0
[4.46.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.46.0...v4.46.1
[4.46.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.45.0...v4.46.0
[4.45.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.44.1...v4.45.0
[4.44.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.44.0...v4.44.1
[4.44.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.43.1...v4.44.0
[4.43.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.43.0...v4.43.1
[4.43.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.42.0...v4.43.0
[4.42.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.41.0...v4.42.0
[4.41.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.40.0...v4.41.0
[4.40.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.39.1...v4.40.0
[4.39.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.39.0...v4.39.1
[4.39.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.38.1...v4.39.0
[4.38.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.38.0...v4.38.1
[4.38.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.37.0...v4.38.0
[4.37.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.36.0...v4.37.0
[4.36.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.35.0...v4.36.0
[4.35.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.34.2...v4.35.0
[4.34.2]: https://github.com/melgarafael/DeskcommCRM/compare/v4.34.1...v4.34.2
[4.34.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.34.0...v4.34.1
[4.34.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.33.2...v4.34.0
[4.33.2]: https://github.com/melgarafael/DeskcommCRM/compare/v4.33.1...v4.33.2
[4.33.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.33.0...v4.33.1
[4.33.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.32.1...v4.33.0
[4.32.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.32.0...v4.32.1
[4.32.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.31.1...v4.32.0
[4.31.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.31.0...v4.31.1
[4.31.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.30.0...v4.31.0
[4.30.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.29.0...v4.30.0
[4.29.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.28.1...v4.29.0
[4.28.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.28.0...v4.28.1
[4.28.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.27.0...v4.28.0
[4.27.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.26.0...v4.27.0
[4.26.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.25.0...v4.26.0
[4.25.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.24.0...v4.25.0
[4.24.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.23.1...v4.24.0
[4.23.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.23.0...v4.23.1
[4.23.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.22.1...v4.23.0
[4.22.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.22.0...v4.22.1
[4.22.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.21.0...v4.22.0
[4.21.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.20.0...v4.21.0
[4.20.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.19.0...v4.20.0
[4.19.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.18.0...v4.19.0
[4.18.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.17.0...v4.18.0
[4.17.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.16.0...v4.17.0
[4.16.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.15.0...v4.16.0
[4.15.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.14.0...v4.15.0
[4.14.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.13.0...v4.14.0
[4.13.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.12.1...v4.13.0
[4.12.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.12.0...v4.12.1
[4.12.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.11.1...v4.12.0
[4.11.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.11.0...v4.11.1
[4.11.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.10.0...v4.11.0
[4.10.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.9.0...v4.10.0
[4.9.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.8.1...v4.9.0
[4.8.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.8.0...v4.8.1
[4.8.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.7.0...v4.8.0
[4.7.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.6.0...v4.7.0
[4.6.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.5.3...v4.6.0
[4.5.3]: https://github.com/melgarafael/DeskcommCRM/compare/v4.5.2...v4.5.3
[4.5.2]: https://github.com/melgarafael/DeskcommCRM/compare/v4.5.1...v4.5.2
[4.5.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.5.0...v4.5.1
[4.5.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.4.0...v4.5.0
[4.4.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.3.0...v4.4.0
[4.3.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.2.0...v4.3.0
[4.2.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.1.0...v4.2.0
[4.1.0]: https://github.com/melgarafael/DeskcommCRM/compare/v4.0.1...v4.1.0
[4.0.1]: https://github.com/melgarafael/DeskcommCRM/compare/v4.0.0...v4.0.1
[4.0.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.27.0...v4.0.0
[3.27.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.26.1...v3.27.0
[3.26.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.26.0...v3.26.1
[3.26.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.25.0...v3.26.0
[3.25.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.24.0...v3.25.0
[3.24.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.23.0...v3.24.0
[3.23.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.22.2...v3.23.0
[3.22.2]: https://github.com/melgarafael/DeskcommCRM/compare/v3.22.1...v3.22.2
[3.22.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.22.0...v3.22.1
[3.22.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.21.0...v3.22.0
[3.21.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.20.0...v3.21.0
[3.20.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.19.0...v3.20.0
[3.19.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.18.0...v3.19.0
[3.18.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.17.4...v3.18.0
[3.17.4]: https://github.com/melgarafael/DeskcommCRM/compare/v3.17.3...v3.17.4
[3.17.3]: https://github.com/melgarafael/DeskcommCRM/compare/v3.17.2...v3.17.3
[3.17.2]: https://github.com/melgarafael/DeskcommCRM/compare/v3.17.1...v3.17.2
[3.17.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.17.0...v3.17.1
[3.17.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.16.1...v3.17.0
[3.16.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.16.0...v3.16.1
[3.16.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.15.0...v3.16.0
[3.15.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.14.0...v3.15.0
[3.14.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.13.0...v3.14.0
[3.13.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.12.0...v3.13.0
[3.12.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.11.0...v3.12.0
[3.11.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.10.0...v3.11.0
[3.10.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.9.1...v3.10.0
[3.9.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.9.0...v3.9.1
[3.9.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.8.0...v3.9.0
[3.8.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.7.0...v3.8.0
[3.7.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.6.1...v3.7.0
[3.6.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.6.0...v3.6.1
[3.6.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.5.0...v3.6.0
[3.5.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.4.0...v3.5.0
[3.4.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.3.0...v3.4.0
[3.3.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.2.0...v3.3.0
[3.2.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.1.1...v3.2.0
[3.1.1]: https://github.com/melgarafael/DeskcommCRM/compare/v3.1.0...v3.1.1
[3.1.0]: https://github.com/melgarafael/DeskcommCRM/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/melgarafael/DeskcommCRM/compare/v2.0.0...v3.0.0
[2.0.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.30.0...v2.0.0
[1.30.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.29.0...v1.30.0
[1.29.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.28.0...v1.29.0
[1.28.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.27.3...v1.28.0
[1.27.3]: https://github.com/melgarafael/DeskcommCRM/compare/v1.27.2...v1.27.3
[1.27.2]: https://github.com/melgarafael/DeskcommCRM/compare/v1.27.1...v1.27.2
[1.27.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.27.0...v1.27.1
[1.27.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.26.0...v1.27.0
[1.26.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.25.1...v1.26.0
[1.25.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.25.0...v1.25.1
[1.25.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.24.0...v1.25.0
[1.24.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.23.0...v1.24.0
[1.23.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.22.0...v1.23.0
[1.22.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.21.0...v1.22.0
[1.21.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.20.0...v1.21.0
[1.20.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.19.0...v1.20.0
[1.19.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.18.1...v1.19.0
[1.18.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.18.0...v1.18.1
[1.18.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.17.0...v1.18.0
[1.17.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.16.1...v1.17.0
[1.16.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.16.0...v1.16.1
[1.16.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.15.1...v1.16.0
[1.15.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.15.0...v1.15.1
[1.15.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.14.0...v1.15.0
[1.14.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.13.0...v1.14.0
[1.13.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.11.1...v1.12.0
[1.11.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.11.0...v1.11.1
[1.11.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.10.2...v1.11.0
[1.10.2]: https://github.com/melgarafael/DeskcommCRM/compare/v1.10.1...v1.10.2
[1.10.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.10.0...v1.10.1
[1.10.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.9.1...v1.10.0
[1.9.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.9.0...v1.9.1
[1.9.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.6.0...v1.7.0
[1.5.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/melgarafael/DeskcommCRM/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/melgarafael/DeskcommCRM/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/melgarafael/DeskcommCRM/releases/tag/v1.0.0
