import type { Guia } from "./conteudo";

/**
 * O Guia do CRM em português. Texto de PRODUTO: a mesma imagem serve várias
 * clínicas, então nada de nome de clínica, de pessoa ou de agente, nem de funil
 * ou etapa de uma clínica só. O que depende de integração entra como "se a sua
 * clínica usa…". `**rótulo**` tem de existir no código (ver `conteudo.ts`).
 */
export const GUIA_PT: Guia = {
  tela: {
    titulo: "Guia do CRM, passo a passo",
    descricao:
      "Para a recepção, os atendentes, a gerência e os profissionais. Escolha um capítulo e abra um passo de cada vez.",
    capitulos: "Capítulos do guia",
    paraQueServe: "Para que serve",
    ondeClicar: "Onde clicar",
    depois: "O que acontece depois",
    cuidado: "Cuidado",
    quemPode: "Quem pode",
    quemFaz: { sistema: "O sistema faz sozinho", equipe: "Alguém da equipe faz", paciente: "O paciente faz" },
    verCapitulo: "Capítulo",
    conferido: "Conferido com a versão 6.5.1 do CRM. Os nomes de funis, etapas, agentes e assuntos que aparecem na sua tela são os que a sua clínica cadastrou.",
  },
  capitulos: [
    {
      id: "como-tudo-se-liga",
      titulo: "Como tudo se liga",
      resumo:
        "O caminho de um paciente, do primeiro «oi» no WhatsApp até as mensagens depois da consulta. Cada parada diz quem age e em que capítulo ela está explicada.",
      rota: [
        {
          titulo: "O paciente escreve no WhatsApp",
          texto: "A mensagem chega pelo WhatsApp da clínica (ou pelo Instagram, se estiver conectado). O contato e a conversa aparecem em **Conversas**.",
          quem: "paciente",
          capitulo: "conversas",
        },
        {
          titulo: "O roteador escolhe o assunto",
          texto: "Se a clínica usa um roteador, ele lê a mensagem e entrega a conversa ao agente de IA certo para aquele assunto. Os assuntos e os agentes são os que a sua clínica cadastrou.",
          quem: "sistema",
          capitulo: "assistente",
        },
        {
          titulo: "A assistente atende",
          texto: "Responde, tira dúvidas e oferece horário. Quando não é caso dela, passa a conversa para uma pessoa e abre um aviso para a equipe.",
          quem: "sistema",
          capitulo: "assistente",
        },
        {
          titulo: "Nasce um card no funil",
          texto: "O card do paciente aparece no funil marcado como **Padrão** e anda pelas etapas, levado pela assistente, pela equipe ou pela Agenda.",
          quem: "sistema",
          capitulo: "funis",
        },
        {
          titulo: "A consulta é marcada",
          texto: "Pela equipe, na **Agenda**, ou pela assistente, na conversa. Se a sua clínica liga a agenda à Google Agenda, o horário vai para lá também.",
          quem: "equipe",
          capitulo: "agenda",
        },
        {
          titulo: "Os lembretes saem",
          texto: "Nos dias e horários definidos em cada tipo de agendamento. Quando o lembrete pede confirmação e o paciente responde SIM, a agenda mostra **Presença confirmada**.",
          quem: "sistema",
          capitulo: "agenda",
        },
        {
          titulo: "Check-in na recepção",
          texto: "Quando o paciente chega, a recepção abre o compromisso e clica **Chegou**. Se a sua clínica usa o Prontuário, o profissional vê lá quem está esperando.",
          quem: "equipe",
          capitulo: "agenda",
        },
        {
          titulo: "O atendimento",
          texto: "O profissional atende. Se a sua clínica usa o Prontuário, ele finaliza lá e a Agenda passa a mostrar **Realizado**. Se usa o Financeiro, a proposta e os pagamentos ficam lá.",
          quem: "equipe",
        },
        {
          titulo: "O card chega ao fim",
          texto: "A equipe marca o card como ganho ou perdido. Se a sua clínica usa o Prontuário e o Financeiro, a decisão da proposta e o pagamento podem mover o card sozinhos.",
          quem: "sistema",
          capitulo: "funis",
        },
        {
          titulo: "Retomadas depois da consulta",
          texto: "As mensagens de acompanhamento que a clínica montou em **Follow-ups** saem sozinhas. Se a sua clínica usa o Prontuário, o convite de retorno sai na data que o profissional escolheu, se nada estiver marcado.",
          quem: "sistema",
          capitulo: "follow-ups",
        },
      ],
      notaDaRota: "Se uma parada automática não acontecer, a equipe faz à mão (por exemplo, arrastar o card).",
      passos: [
        {
          id: "palavras",
          titulo: "Palavras que aparecem na tela",
          quem: "Para todos",
          paraQueServe: "entender os nomes que o CRM usa.",
          itens: [
            { termo: "Card (lead, negócio)", texto: "O cartão de um paciente dentro de um funil. A tela às vezes diz «lead» ou «negócio»." },
            { termo: "Funil e etapa", texto: "O funil é o quadro; as etapas são as colunas por onde o card passa." },
            { termo: "Agente", texto: "Cada assistente de IA, com instruções próprias para um assunto." },
            { termo: "Roteador", texto: "Lê as mensagens do paciente e escolhe qual agente atende; se o assunto mudar, pode passar para outro." },
            { termo: "Follow-up (retomada)", texto: "Mensagem automática para retomar a conversa ou lembrar de algo." },
            { termo: "Caso", texto: "Pedido da assistente para alguém da equipe resolver algo, enquanto ela continua conversando." },
            { termo: "Central de avisos", texto: "A lista do que precisa de uma pessoa. Fica em **Pendências** e no sino do topo." },
            { termo: "Assumir / Devolver ao automático", texto: "Tirar a assistente de uma conversa para uma pessoa atender / deixar a assistente voltar." },
            { termo: "Rascunho e Publicar", texto: "Rascunho é uma mudança guardada que ainda não vale. Publicar faz a mudança valer para os pacientes." },
            { termo: "QR code", texto: "O quadrado de pontos que a câmera do celular da clínica lê para ligar o WhatsApp ao CRM." },
            { termo: "LGPD", texto: "A lei de proteção de dados. O paciente pode pedir uma cópia dos dados dele ou que sejam apagados." },
          ],
        },
      ],
    },
    {
      id: "primeiros-passos",
      titulo: "Primeiros passos",
      resumo: "Entrar, achar as telas, saber o que o seu papel permite e ler a tela Início.",
      quem: "Para todos.",
      passos: [
        {
          id: "entrar",
          titulo: "Entrar no CRM",
          quem: "Todos",
          paraQueServe: "abrir o sistema com a sua conta.",
          ondeClicar: "página de login",
          passos: [
            "Abra o endereço do CRM no navegador.",
            "Se a sua clínica entra por uma conta única, a tela mostra o botão dela: clique nele.",
            "Quem entra com senha: se a tela mostrar **Entrar com senha**, clique nele. Depois preencha **Email** e **Senha** e clique **Entrar**.",
          ],
          depois:
            "abre a tela **Início**. Se a sessão terminou com a tela aberta, entre de novo: você volta à tela onde estava.",
          cuidado:
            "esqueceu a senha? Clique **Esqueci minha senha**, informe o e-mail e clique **Enviar link de redefinição**. Se a tela disser que houve muitas tentativas, espere alguns minutos antes de tentar outra vez.",
        },
        {
          id: "menu",
          titulo: "Conhecer o menu",
          quem: "Todos",
          paraQueServe: "achar cada tela do sistema.",
          ondeClicar: "barra da esquerda (abre ao passar o mouse). No celular: botão **Abrir navegação**, no topo.",
          passos: [
            "Passe o mouse na barra da esquerda para abri-la.",
            "Sempre à vista: **Início**, **Conversas**, **Agenda**, **Funis**, **Contatos** e **Pendências**.",
            "Grupos que abrem e fecham: **Atendimento e vendas**, **Assistente** e **Análise**.",
            "No rodapé: **Configurações**, o cartão **Minha conta** (seu nome e papel, e este guia) e **Sair**.",
            "Para ir direto a qualquer tela: **Buscar tela** (no Mac, ⌘K) e digite o nome.",
          ],
          depois:
            "telas da mesma família mostram abas no topo. Exemplo: **Pendências** tem as abas **Central de avisos**, **Casos**, **Radar**, **Tarefas** e **Propostas**.",
          cuidado:
            "o menu muda de pessoa para pessoa, conforme o papel e o perfil de interface. Se uma tela sumiu para você, fale com um administrador.",
        },
        {
          id: "papel",
          titulo: "Saber o que o seu papel permite",
          quem: "Todos",
          paraQueServe: "entender o que você pode fazer e o que precisa pedir a outra pessoa.",
          ondeClicar: "cartão **Minha conta**, no rodapé do menu. O papel aparece embaixo do seu nome.",
          itens: [
            { termo: "**Somente leitura**", texto: "Vê conversas, agenda, funis e contatos. Não responde nem altera nada." },
            { termo: "**Prestador de serviço**", texto: "Vê só a própria agenda e os pacientes vinculados. É o papel dos profissionais." },
            { termo: "**Atendente**", texto: "Responde, assume conversas, move cards, marca consultas, cria contatos e tarefas, responde casos." },
            { termo: "**Gerente**", texto: "Tudo do atendente e mais: junta e exclui contatos, faz campanhas, vê as telas do Assistente, o desempenho da equipe e o histórico de alterações, pausa a IA." },
            { termo: "**Administrador**", texto: "Tudo do gerente e mais: equipe e convites, WhatsApp conectado, LGPD, editar e publicar os agentes de IA, desbloquear contato." },
          ],
          depois:
            "quem está acima vê tudo o que o papel de baixo vê. Neste guia, «Atendente ou acima» quer dizer Atendente, Gerente ou Administrador.",
          cuidado:
            "a tela **403 — Sem permissão** só quer dizer que o seu papel não abre aquela área. Clique **Voltar** e peça a quem tem o papel.",
        },
        {
          id: "inicio",
          titulo: "Ler a tela Início",
          quem: "Todos (a gerência vê mais blocos)",
          paraQueServe: "ver num lugar só o que precisa de você hoje.",
          ondeClicar: "**Início** (é a primeira tela depois de entrar)",
          passos: [
            "Leia o bloco **Meu dia**.",
            "**Pacientes esperando resposta** leva a Conversas.",
            "**Agenda de hoje da clínica** (recepção e gerência) ou **Minha agenda de hoje** (profissional) leva à Agenda.",
            "**Avisos, separados por assunto** leva à Central de avisos.",
            "**Minhas tarefas** mostra o que é seu para hoje. Sem nenhuma, aparece **Nenhuma tarefa sua para hoje.**",
            "Gerente e Administrador veem também **Visão da clínica** e **Gestão**.",
          ],
          depois:
            "cada cartão abre a tela certa. Quando a IA está pausada, todos veem uma faixa avisando no topo do Início.",
          cuidado:
            "**Não foi possível carregar este painel.** ou **Não consegui carregar este bloco.** não quer dizer zero: recarregue a página. Se a tela inteira falhar, clique **Tentar de novo**.",
        },
        {
          id: "duas-etapas",
          titulo: "Ligar a verificação em duas etapas",
          quem: "Todos. Opcional, a não ser que a clínica exija.",
          paraQueServe: "proteger a sua conta com um código que só existe no seu celular.",
          ondeClicar: "**Minha conta** › **Segurança**",
          passos: [
            "No cartão **Verificação em duas etapas**, clique **Ativar**.",
            "Clique **Iniciar configuração**.",
            "Escaneie o QR code com um aplicativo autenticador (Google Authenticator, Authy, 1Password ou Bitwarden).",
            "Digite o código de 6 dígitos e clique **Confirmar**.",
            "Guarde os 10 códigos de recuperação (**Copiar todos**), marque **Salvei meus códigos em local seguro.** e clique **Concluir**.",
          ],
          depois: "em todo login o CRM pede o código do aplicativo.",
          cuidado:
            "guarde os códigos de recuperação fora do celular. Cada um vale uma vez, e eles não aparecem de novo.",
        },
        {
          id: "notificacoes",
          titulo: "Escolher como ser avisado",
          quem: "Todos",
          paraQueServe: "receber aviso de mensagem nova, de conversa que precisa de uma pessoa e de menções.",
          ondeClicar: "**Minha conta** › **Notificações**",
          passos: [
            "Para cada categoria, marque **Na tela** e/ou **Notificação**.",
            "Categorias: **Conversa que precisa de uma pessoa**, **Nova mensagem**, **Lead atribuído a você**, **Lead ganho**, **Lead perdido**, **Você foi mencionado**.",
            "Se quiser, troque o som em **Sons dos avisos**.",
          ],
          depois: "as escolhas valem só neste aparelho e neste navegador.",
          cuidado:
            "se o navegador bloqueou as notificações, libere-as nas configurações do site e recarregue a página. No iPhone, adicione o site à Tela de Início e abra por lá.",
        },
      ],
    },
    {
      id: "conversas",
      titulo: "Conversas",
      resumo:
        "Aqui ficam as conversas do WhatsApp e do Instagram. A assistente de IA e a equipe atendem lado a lado: quando uma pessoa assume, a assistente para naquela conversa.",
      quem: "Todos veem. Para responder, é preciso ser Atendente ou acima.",
      passos: [
        {
          id: "encontrar",
          titulo: "Encontrar uma conversa",
          quem: "Todos",
          paraQueServe: "achar quem está esperando resposta.",
          ondeClicar: "**Conversas** › aba **Todas** ou **Minhas**",
          passos: [
            "**Todas** mostra tudo; **Minhas**, as suas que ainda não terminaram.",
            "Em **Mais** ficam **Fechadas**, **Arquivadas**, **Automático** (as que a IA atende agora) e **Comentários**.",
            "Clique **Não lidos** para ver só o que ninguém abriu.",
            "Para buscar, digite nome, telefone ou um trecho da última mensagem.",
            "Clique na linha para abrir a conversa.",
          ],
          depois:
            "o robô na linha indica que a última mensagem foi da IA. A conversa que a IA atendeu fica não lida até alguém abrir.",
          cuidado:
            "conversa sem responsável fica em **Todas**. O atendente pode não ver conversas de colegas: depende da regra **O que cada atendente enxerga**.",
        },
        {
          id: "responder",
          titulo: "Responder o paciente",
          quem: "Atendente ou acima",
          paraQueServe: "mandar mensagem, foto, documento ou áudio ao paciente.",
          ondeClicar: "conversa aberta › campo de baixo, no modo **Responder**",
          passos: [
            "Confira que o modo é **Responder** e que o rodapé diz **Para:** e o nome do paciente.",
            "Escreva. Enter envia; Shift + Enter pula linha.",
            "Para anexar, clique no botão +: **Fotos e vídeos**, **Documento** ou **Contato**. Também dá para colar uma imagem.",
            "Para áudio: **Gravar áudio** e depois **Enviar áudio**.",
          ],
          depois:
            "os tiques mostram Enviada, Entregue e Lida. Quando alguém da equipe responde (pela tela ou pelo celular da clínica), a assistente para de responder nessa conversa por um tempo. A gerência define quanto. Cada nova resposta da equipe recomeça a contagem.",
          cuidado:
            "**Contato bloqueado — envio de mensagens desabilitado.** quer dizer que o paciente pediu para não receber mensagens (veja o capítulo Contatos).",
        },
        {
          id: "resposta-rapida",
          titulo: "Usar uma resposta rápida",
          quem: "Atendente ou acima",
          paraQueServe: "responder mais rápido com um texto já pronto.",
          ondeClicar: "campo de mensagem › digite / ou abra a barra **Respostas rápidas**",
          passos: [
            "Digite / e o atalho (por exemplo, /oi) e escolha a resposta.",
            "Ou abra a barra **Respostas rápidas** e use a busca.",
            "Clique na resposta: o texto vai para o campo.",
            "Leia, ajuste se precisar e envie.",
          ],
          depois: "{{primeiro_nome}} e {{nome}} viram o nome do paciente.",
          cuidado: "se o contato não tem nome no CRM, o envio fica travado até você editar o texto.",
        },
        {
          id: "criar-resposta",
          titulo: "Criar uma resposta rápida",
          quem: "Atendente ou acima. Compartilhar: Gerente ou acima.",
          paraQueServe: "guardar um texto que você manda sempre.",
          ondeClicar: "**Atendimento e vendas** › **Respostas rápidas** › **Nova resposta**",
          passos: [
            "Em **Título**, comece pelo assunto, por exemplo «ATENDIMENTO · Saudação».",
            "Em **Mensagem**, escreva o texto. Use {{primeiro_nome}} para o nome do paciente.",
            "Se quiser, crie um **Atalho (opcional)** (por exemplo, oi).",
            "Gerente: marque **Compartilhar com a equipe** se todos devem usar.",
            "Clique **Criar resposta**.",
          ],
          depois: "a resposta aparece na barra e no atalho / das conversas.",
          cuidado: "**Compartilhar com a equipe** não muda depois que a resposta é criada.",
        },
        {
          id: "assumir",
          titulo: "Assumir uma conversa da assistente",
          quem: "Atendente ou acima",
          paraQueServe: "tirar a assistente da conversa para uma pessoa atender.",
          ondeClicar: "conversa aberta › botão ⋯ (**Ações da conversa**) › **Assumir**",
          passos: ["Abra a conversa.", "Clique no botão ⋯ no cabeçalho.", "Clique **Assumir**.", "Responda o paciente."],
          depois:
            "você vira responsável e a assistente fica calada nesta conversa até alguém devolvê-la ao automático. O card do paciente passa a ser seu também.",
          cuidado:
            "**Outro atendente já assumiu.** quer dizer que alguém chegou antes. Se a conversa já tem dono e você só quer calar a assistente, use **Pausar o automático**.",
        },
        {
          id: "devolver",
          titulo: "Devolver a conversa à assistente",
          quem: "Atendente ou acima",
          paraQueServe: "deixar a assistente voltar a responder depois que você resolveu.",
          ondeClicar: "⋯ › **Deixar com o automático** (se a conversa é sua) ou **Devolver ao automático**",
          passos: [
            "Termine o que precisava falar com o paciente.",
            "Clique ⋯.",
            "Clique **Deixar com o automático** ou **Devolver ao automático**.",
          ],
          depois: "você deixa de ser responsável e a assistente volta a responder as próximas mensagens.",
          cuidado:
            "se o contato está marcado **Sempre atendimento humano**, tire a marca na ficha do contato antes. Sem isso, a tela não deixa devolver.",
        },
        {
          id: "transferir",
          titulo: "Transferir, lembrar depois ou fechar",
          quem: "Atendente ou acima",
          paraQueServe: "passar a conversa a um colega, voltar a ela mais tarde ou encerrá-la.",
          ondeClicar: "⋯ › **Transferir**, **Lembrar** ou **Fechar conversa**",
          passos: [
            "Transferir: escolha a pessoa em **Transferir para**, escreva o motivo se quiser e clique **Transferir**.",
            "Lembrar: escolha **Em 1 hora**, **Em 3 horas** ou **Em 24 horas**.",
            "Fechar: clique **Fechar conversa** e confirme.",
          ],
          depois:
            "a transferência é na hora e o colega é avisado. No «Lembrar», se o paciente não responder no prazo, a conversa reabre e aparece o aviso **Lead não respondeu no prazo**; nada é enviado ao paciente. Conversa fechada volta se o paciente escrever de novo, e a assistente pode responder.",
          cuidado: "**Arquivar** também encerra o atendimento e guarda a conversa no histórico. Se o paciente escrever de novo, ela volta.",
        },
        {
          id: "nota",
          titulo: "Escrever uma nota interna",
          quem: "Atendente ou acima",
          paraQueServe: "deixar um recado para a equipe dentro da conversa, sem que o paciente veja.",
          ondeClicar: "campo de baixo › modo **Nota interna**",
          passos: [
            "Troque o modo para **Nota interna**.",
            "Escreva o recado. Para chamar um colega, digite @ e escolha o nome.",
            "Envie.",
          ],
          depois:
            "a nota aparece no meio da conversa com **Nota interna · só o time vê**. O colega mencionado recebe uma notificação.",
          cuidado:
            "antes de enviar, olhe o rodapé. **Para:** e o nome vai ao paciente; **Nota interna · só o time vê** fica na equipe.",
        },
        {
          id: "nova-conversa",
          titulo: "Começar uma conversa nova",
          quem: "Atendente ou acima",
          paraQueServe: "escrever primeiro para alguém que ainda não mandou mensagem.",
          ondeClicar: "**Conversas** › **Iniciar conversa**",
          passos: [
            "Em **Para quem**, digite o telefone ou o nome do contato.",
            "Se for contato novo, preencha o nome.",
            "Escreva a **Primeira mensagem**.",
            "Clique **Criar conversa**.",
          ],
          depois: "a conversa abre já atribuída a você, e a assistente não assume esse atendimento.",
          cuidado: "**Este número não tem WhatsApp.** quer dizer que o número está errado ou não usa WhatsApp.",
        },
        {
          id: "ocultar",
          titulo: "Tirar da lista quem não é paciente",
          quem: "Atendente ou acima. Trazer de volta: Gerente ou acima.",
          paraQueServe: "esconder contatos pessoais ou de fornecedores das conversas e das contagens.",
          ondeClicar: "⋯ › **Ocultar das Conversas**",
          passos: ["Abra a conversa da pessoa.", "Clique ⋯ › **Ocultar das Conversas** e confirme."],
          depois:
            "a pessoa sai da lista, a assistente não responde e nenhuma mensagem automática sai para ela. Nada é apagado.",
          cuidado: "só um gerente traz de volta, em **Conversas** › **Mais** › **Ocultos** › **Mostrar nas Conversas**.",
        },
      ],
    },
    {
      id: "assistente",
      titulo: "Assistente de IA e roteador",
      resumo:
        "A assistente virtual da clínica é feita de agentes de IA. Se a clínica usa um roteador, ele lê as mensagens do paciente e escolhe qual agente atende; se o assunto mudar, pode passar para outro. Cada agente segue as próprias instruções.",
      quem: "O grupo Assistente do menu aparece para Gerente e Administrador. Só o Administrador edita, testa e publica.",
      passos: [
        {
          id: "como-responde",
          titulo: "Como a assistente responde",
          quem: "Gerente ou acima",
          paraQueServe: "saber quem atende cada assunto e onde ver o que a assistente fez.",
          ondeClicar: "**Assistente** › **Agentes**",
          passos: [
            "Abra **Assistente** › **Agentes**. A lista mostra os agentes da sua clínica.",
            "Os que estão no ar têm o selo **Publicado**.",
            "Clique num agente para ver a configuração (o Gerente só lê).",
            "Na aba **Execuções**, veja o que ele fez em cada atendimento.",
          ],
          depois:
            "antes de responder, o agente consulta os materiais de Conhecimento marcados para ele. Com **Responder sem IA** ligado (**Assistente** › **Conhecimento** › **Perguntas frequentes**), perguntas claras e curtas cadastradas ali recebem a resposta pronta, sem IA, marcada **Resposta pronta** na conversa.",
          cuidado:
            "agente com selo **Pausado**, **Rascunho** ou **Arquivado** não responde ninguém. Mudar as instruções dele não muda o atendimento.",
        },
        {
          id: "roteador",
          titulo: "Ver e testar o roteador por assunto",
          quem: "Ver e testar: Gerente ou acima. Editar: Administrador.",
          paraQueServe: "conferir para qual agente uma frase de paciente iria.",
          ondeClicar: "**Assistente** › **Roteadores** › o roteador ativo",
          passos: [
            "Abra o roteador ativo da sua clínica.",
            "Em **Intenções**, cada assunto mostra o **Agente que atende** e **Quando escolher esta intenção**.",
            "No cartão **Testar classificação**, escreva uma frase real de paciente em **Mensagem de teste**.",
            "Clique **Testar classificação**.",
            "Leia **Intenção**, **Confiança** e **Agente que atenderia**.",
          ],
          depois:
            "nada muda nas conversas reais. Quando o roteador não tem certeza suficiente, a conversa cai no atendimento padrão.",
          cuidado: "o teste usa o que está salvo. Ligar ou desligar o roteador vale na hora, para o número inteiro.",
        },
        {
          id: "passa-para-pessoa",
          titulo: "Quando a assistente passa para uma pessoa",
          quem: "Atendente ou acima",
          paraQueServe: "pegar a conversa que a assistente não deve continuar sozinha.",
          ondeClicar: "**Pendências** › **Central de avisos** (ou o sino no topo)",
          antes: [
            "A assistente passa a conversa quando o paciente pede uma pessoa (ou escreve uma palavra que chama pessoa), quando ela acha melhor passar, quando o paciente está chateado, quando o assunto é jurídico ou de reembolso, ou quando o limite de gasto da IA é atingido.",
          ],
          passos: [
            "Abra o assunto **Conversas que precisam de uma pessoa**: os avisos aparecem embaixo dele.",
            "Clique **Ver contato** e, na ficha, clique **Conversar**.",
            "Clique ⋯ › **Assumir** e responda o paciente.",
            "Resolvido? Se a assistente deve seguir, use **Devolver ao automático**.",
            "Volte à Central e clique **Marcar resolvido**.",
          ],
          depois: "a assistente fica calada nesta conversa até alguém devolvê-la ao automático.",
          cuidado: "marcar o aviso como resolvido não responde o paciente. Se ninguém assumir, ele fica esperando.",
        },
        {
          id: "testar-publicar",
          titulo: "Testar antes de publicar uma mudança",
          quem: "Só Administrador",
          paraQueServe: "mudar as instruções de um agente sem arriscar o atendimento real.",
          ondeClicar: "**Assistente** › **Agentes** › agente › abas **Configuração** e **Teste**",
          passos: [
            "Na aba **Configuração**, mude o texto em **As instruções dele** e clique **Salvar rascunho**. Nada muda no ar.",
            "Na aba **Teste**, escreva em **Mensagem do cliente (exemplo)** uma frase real: preço, horário, queixa, pedido para falar com uma pessoa.",
            "Clique **Executar teste** e leia a resposta e as verificações.",
            "Repita com três ou quatro frases diferentes.",
            "Tudo certo: clique **Publicar** (o botão mostra o número da versão) e confirme.",
            "Ficou pior: aba **Histórico** › **Voltar a esta versão** na versão anterior.",
          ],
          depois: "a versão publicada vale para as próximas mensagens. A anterior fica guardada no histórico.",
          cuidado:
            "o teste usa a versão salva, não o que está só na tela. Ele gasta créditos da IA e não manda nada pelo WhatsApp.",
        },
        {
          id: "ensinar",
          titulo: "Ensinar a assistente",
          quem: "Gerente ou acima",
          paraQueServe: "dar à assistente informação certa sobre a clínica.",
          ondeClicar: "**Assistente** › **Conhecimento** › abas **Materiais** ou **Perguntas frequentes**",
          passos: [
            "Materiais: clique **Adicionar material** e escolha o tipo: **Perguntas e respostas** ou **Documento**.",
            "Dê um nome, envie o arquivo (PDF, Markdown ou texto) ou cole o texto, e clique **Adicionar ao acervo**.",
            "Perguntas frequentes: clique **Nova pergunta frequente**.",
            "Preencha **Título**, **Resposta** e as **Formas de perguntar (uma por linha)** e salve.",
          ],
          depois:
            "o material só vale para o agente que o marcou em **O que ele consulta antes de responder**, depois de publicado. Com **Responder sem IA** ligado, a pergunta frequente sai igual, sem IA, quando a mensagem é curta e de um assunto só.",
          cuidado:
            "nunca coloque dado de paciente nos materiais. A aba **Memória** vale na hora para todos os agentes, em todas as conversas.",
        },
        {
          id: "pausar-ia",
          titulo: "Pausar a IA na clínica inteira",
          quem: "Gerente ou Administrador",
          paraQueServe: "parar a assistente de uma vez numa emergência (respostas erradas, problema no sistema).",
          ondeClicar: "**Início** › faixa **A IA está atendendo normalmente.** › **Pausar a IA**",
          passos: [
            "Abra o **Início**.",
            "Clique **Pausar a IA**.",
            "Confirme em **Pausar a IA em todas as conversas?**.",
            "Para voltar, clique **Religar a IA**.",
          ],
          depois:
            "nenhum agente responde e os follow-ups esperam (não são perdidos). As mensagens ficam para a equipe. Os lembretes da agenda continuam saindo. Todos veem a faixa de IA pausada.",
          cuidado: "enquanto a IA estiver pausada, alguém da equipe precisa responder todas as conversas.",
        },
      ],
    },
    {
      id: "funis",
      titulo: "Funis",
      resumo:
        "Cada funil é um quadro de colunas. Cada paciente é um card que anda da esquerda para a direita até ganhar ou perder.",
      quem: "Todos veem. Mover, ganhar e perder: Atendente ou acima.",
      passos: [
        {
          id: "os-funis",
          titulo: "Os funis da sua clínica",
          quem: "Todos",
          paraQueServe: "saber para que serve cada quadro e quais são as etapas.",
          ondeClicar: "**Funis** › clique no nome do funil",
          antes: [
            "Os funis e as etapas são os que a sua clínica montou: cada clínica tem os seus nomes. Em geral há um funil para quem quer marcar consulta e outros para o que vem depois (proposta, acompanhamento, parceiros). Toda etapa de fim é de ganho ou de perda.",
          ],
          passos: [
            "Abra **Funis** e clique no nome de um funil.",
            "Alterne entre **Quadro** e **Calendário**.",
            "Filtre por **Responsável**, **Situação**, **Etiqueta** ou **Apenas atrasados**.",
            "Com dois ou mais funis, troque pelo nome do funil, no topo.",
          ],
          depois:
            "o quadro mostra ganhos e perdidos só dos últimos 30 dias; **Ver mais** traz os antigos. Na lista de funis, o selo **Padrão** marca onde nasce o card de quem escreve pela primeira vez.",
          cuidado: "quem cria ou muda funis e etapas é a gerência, em **Configurações** › **Etapas do funil**.",
        },
        {
          id: "mover",
          titulo: "Mover um card de etapa",
          quem: "Atendente ou acima",
          paraQueServe: "mostrar em que ponto o paciente está.",
          ondeClicar: "quadro do funil › arraste o card, ou ⋯ do card › **Mover para**",
          passos: [
            "Arraste o card para a coluna certa.",
            "Sem arrastar: clique ⋯ no card › **Mover para** › escolha a etapa.",
            "Vários de uma vez: marque os cards e, na barra de baixo, clique **Mover para…**.",
          ],
          depois: "a mudança fica registrada na linha do tempo do card.",
          cuidado:
            "para levar a outro funil não se arrasta. Use ⋯ › **Levar para outro funil**: o card nasce no outro funil, na etapa escolhida (sem escolha, na primeira etapa aberta), e o daqui fecha como perdido, com o motivo «Outro» (conta nas perdas).",
        },
        {
          id: "ganho-perda",
          titulo: "Marcar ganho ou perda",
          quem: "Atendente ou acima",
          paraQueServe: "fechar o card com o resultado certo, para os números da clínica ficarem certos.",
          ondeClicar: "⋯ do card › **Marcar como ganho** ou **Marcar como perdido**",
          passos: [
            "Ganho: clique ⋯ › **Marcar como ganho**. O card vai para a etapa de ganho do funil.",
            "Perda: clique ⋯ › **Marcar como perdido**, escolha o **Motivo** na lista e clique **Confirmar**.",
          ],
          depois: "o card fecha e conta nos relatórios de vendas e de perdas.",
          cuidado:
            "arrastar para a coluna de perda não funciona, porque falta o motivo. Se o motivo não está na lista, peça ao Administrador para cadastrar em **Configurações** › **Etapas do funil**.",
        },
        {
          id: "card",
          titulo: "Abrir, editar ou criar um card",
          quem: "Atendente ou acima",
          paraQueServe: "ver o histórico do paciente no funil, anotar o próximo passo ou criar um card à mão.",
          ondeClicar: "clique no card (abre a ficha à direita). Para criar: botão de novo card no topo do quadro",
          passos: [
            "Abrir: clique no card. A ficha mostra **Abrir na tela de Conversas**, **Dados do negócio**, **Tarefas** e **Linha do tempo**.",
            "Editar: mude valor, etiquetas ou campos em **Dados do negócio** e clique **Salvar**.",
            "Trocar o dono: ⋯ › **Responsável** › pessoa, agente ou **Sem responsável**.",
            "Criar: clique no botão de novo card (o nome muda conforme o funil), escolha o contato, a etapa e clique **Criar lead**.",
          ],
          depois: "a tarefa criada na ficha aparece também em Pendências › Tarefas.",
          cuidado: "card sem contato não recebe WhatsApp nem entra nas automações.",
        },
        {
          id: "move-sozinho",
          titulo: "O que move o card sozinho",
          quem: "Para todos saberem",
          paraQueServe: "entender por que um card mudou de lugar sem ninguém arrastar.",
          ondeClicar: "clique no card › **Linha do tempo** (mostra quem moveu)",
          itens: [
            { termo: "Conversa nova", texto: "o card nasce no funil marcado **Padrão**, na primeira etapa. Se a clínica marcou um funil como **Clientes**, o card de quem já é cliente nasce nele." },
            { termo: "A assistente", texto: "move o card conforme o atendimento anda, nos funis em que ela tem permissão. Ela nunca marca perda: isso é decisão de uma pessoa." },
            { termo: "Pedido para parar de receber mensagens", texto: "o card aberto fecha como perdido, com o motivo **Pediu para não receber mensagens**." },
            { termo: "Agenda", texto: "se o funil tem etapas criadas com os nomes «Agendamento solicitado», «Agendado» ou «Compareceu», o card vai para elas quando a consulta é marcada (inclusive ao **Confirmar** um pedido de horário) e quando a recepção registra **Compareceu**. Só para a frente: o card nunca volta de etapa, e card perdido não se mexe." },
            { termo: "Prontuário e Financeiro", texto: "se a sua clínica usa os dois, a decisão da proposta e o primeiro pagamento podem mover o card para as etapas combinadas na instalação." },
          ],
          passos: ["Abra o card e leia a **Linha do tempo**.", "Se o card não andou quando deveria, mova você mesmo."],
          cuidado: "cancelar, faltar e remarcar na Agenda não movem o card.",
        },
      ],
    },
    {
      id: "agenda",
      titulo: "Agenda, lembretes e check-in",
      resumo:
        "A Agenda do CRM é onde a equipe marca, confirma e recebe os pacientes. Se a sua clínica usa a Google Agenda, o Clinicorp ou o Prontuário, eles também leem ou recebem os horários daqui.",
      quem: "Todos veem (o Prestador de serviço vê só a própria agenda). Marcar, remarcar e fazer check-in: Atendente ou acima.",
      passos: [
        {
          id: "ver",
          titulo: "Ver a agenda",
          quem: "Todos",
          paraQueServe: "ver quem vem, com quem e em que horário.",
          ondeClicar: "**Agenda**",
          passos: [
            "Use as setas e **Hoje** para mudar de período.",
            "Escolha **Dia**, **Semana** ou **Mês**.",
            "Na fileira de profissionais, escolha um nome ou **Todos**.",
            "Clique num compromisso para abrir os detalhes.",
          ],
          depois:
            "as marcas no compromisso dizem a situação: **Presença confirmada**, **Chegou**, **Em atendimento**, **Sem confirmação**, **Conflito de horário**, **Sem lembrete**, **Falta o nome completo**.",
          cuidado:
            "**Sem confirmação** quer dizer que o paciente não respondeu SIM ao lembrete. Vale ligar ou mandar mensagem.",
        },
        {
          id: "marcar",
          titulo: "Marcar uma consulta",
          quem: "Atendente ou acima",
          paraQueServe: "reservar o horário de um paciente.",
          ondeClicar: "**Agenda** › **Novo agendamento** (ou clique num horário livre, ou **Marcar consulta** na ficha do contato)",
          passos: [
            "Escolha **Profissional** e **Procedimento**.",
            "Em **Paciente novo** ou **Paciente antigo**, busque o paciente pelo nome ou telefone. Se não achar, crie o cadastro.",
            "Paciente novo: preencha **Quem converteu** e **Origem do lead**.",
            "Em **Quando**, escolha o dia e um horário livre.",
            "Se precisar, escreva a **Observação**.",
            "Em **Marcada por**, escolha **Mensagem** ou **Ligação**.",
            "Clique **Confirmar**.",
          ],
          depois:
            "aparece **Marcado.**. Os lembretes ficam programados conforme o tipo de agendamento, e, se a agenda está ligada à Google Agenda, o horário vai para lá.",
          cuidado:
            "confira o nome completo do paciente. Sem ele, o compromisso mostra **Falta o nome completo** e o botão **Salvar nome**; se a sua clínica usa o Prontuário, ele não abre o atendimento sem o nome.",
        },
        {
          id: "remarcar",
          titulo: "Remarcar ou cancelar",
          quem: "Atendente ou acima",
          paraQueServe: "mudar o horário ou liberar a vaga.",
          ondeClicar: "**Agenda** › clique no compromisso › **Remarcar** ou **Cancelar**",
          passos: [
            "Remarcar: clique **Remarcar**, escolha o novo dia e horário e clique **Confirmar remarcação**.",
            "Remarcar arrastando: arraste o compromisso para outro horário e clique **Remarcar** na pergunta.",
            "Cancelar: clique **Cancelar**, escreva o motivo e clique **Cancelar agendamento**.",
          ],
          depois: "cancelar deixa o horário livre de novo.",
          cuidado:
            "remarcar não manda mensagem sozinho. Avise o paciente do novo horário. Remarcar apaga a **Presença confirmada** (o paciente precisa confirmar de novo) e, se for para outro dia, também o «Chegou».",
        },
        {
          id: "confirmar",
          titulo: "Confirmar a presença",
          quem: "Atendente ou acima",
          paraQueServe: "saber quem vem mesmo.",
          ondeClicar: "**Agenda** › compromisso › **Paciente confirmou**",
          passos: [
            "Quem responde SIM ao lembrete é confirmado sozinho.",
            "Se o paciente confirmou por ligação ou em outra conversa, abra o compromisso.",
            "Clique **Paciente confirmou**.",
          ],
          depois: "o compromisso mostra **Presença confirmada**, pela equipe ou pelo WhatsApp, com data e hora.",
          cuidado:
            "só conta se a mensagem inteira for a confirmação («sim», «confirmo», «vou sim», 👍). «Sim, mas…» não confirma. O sistema não responde o paciente: quem responde é a assistente ou a equipe.",
        },
        {
          id: "check-in",
          titulo: "Check-in: o paciente chegou",
          quem: "Atendente ou acima (recepção)",
          paraQueServe: "avisar o profissional que o paciente está na clínica.",
          ondeClicar: "**Agenda** › compromisso de hoje › **Chegou**",
          passos: [
            "Abra a Agenda no dia de hoje.",
            "Clique no compromisso do paciente.",
            "Clique **Chegou**.",
            "Marcou o paciente errado? Clique **Desfazer** enquanto ele ainda não entrou em atendimento.",
          ],
          depois:
            "o compromisso mostra a hora da chegada e quem clicou. Se a sua clínica usa o Prontuário, o profissional vê lá quem está esperando; ao começar, a Agenda mostra **Em atendimento** e, ao finalizar, **Realizado**.",
          cuidado: "o botão **Chegou** só aparece no dia da consulta, em compromisso agendado e com paciente.",
        },
        {
          id: "compareceu",
          titulo: "Registrar quem veio e quem faltou",
          quem: "Atendente ou acima",
          paraQueServe: "deixar a agenda certa depois do horário.",
          ondeClicar: "**Agenda** › compromisso que já passou › **Compareceu** ou **Faltou**",
          passos: ["Abra o compromisso depois do horário de início.", "Clique **Compareceu** ou **Faltou**."],
          depois:
            "falta registrada libera o horário. Uma falta confirmada pode iniciar o acompanhamento para recuperar o paciente, se a clínica montou esse follow-up.",
          cuidado: "o horário passar não marca falta sozinho. Alguém da equipe precisa registrar.",
        },
        {
          id: "bloquear",
          titulo: "Bloquear um horário",
          quem: "O próprio horário: Atendente ou acima. De outra pessoa: Gerente ou acima.",
          paraQueServe: "tirar da oferta um horário de reunião, curso ou folga.",
          ondeClicar: "**Agenda** › **Novo agendamento** › aba **Bloquear horário**",
          passos: [
            "Escolha o **Profissional**.",
            "Preencha **A partir de** e, se for mais de um dia, **Até o dia**.",
            "Marque **Dia inteiro** ou informe o horário inicial e final.",
            "Escreva um comentário (reunião, curso, almoço).",
            "Clique **Salvar bloqueio**.",
          ],
          depois: "o horário deixa de ser oferecido, na tela e pela assistente. O que já estava marcado continua marcado.",
          cuidado: "cada bloqueio vale por no máximo 62 dias.",
        },
        {
          id: "lembretes",
          titulo: "Como funcionam os lembretes de consulta",
          quem: "Ver: todos. Mudar: Gerente ou acima.",
          paraQueServe: "saber quando o paciente recebe aviso e onde se muda.",
          ondeClicar: "**Configurações** › **Tipos de agendamento** › tipo › **Editar** › **Quando avisar**",
          antes: [
            "Cada tipo de agendamento tem os próprios avisos: quantos dias antes, em que horário e se o aviso pede para o paciente responder SIM. Os da sua clínica estão nessa tela.",
          ],
          passos: [
            "Abra o tipo de agendamento e clique **Editar**.",
            "Em **Quando avisar**, veja **Em dia e horário fixos**: dias antes (0 = no dia, 1 = véspera), horário e se pede o SIM.",
            "Leia a **Prévia** da mensagem antes de mudar qualquer coisa.",
          ],
          depois: "o lembrete sai sozinho pelo WhatsApp e continua saindo mesmo com a IA pausada.",
          cuidado:
            "se a consulta foi marcada depois do horário de um aviso, esse aviso não sai. Aviso com mais de 6 horas de atraso também não sai. Paciente que pediu para não receber mensagens fica **Sem lembrete**.",
        },
      ],
    },
    {
      id: "follow-ups",
      titulo: "Follow-ups (mensagens automáticas)",
      resumo:
        "Follow-ups são mensagens que saem sozinhas para retomar a conversa ou lembrar de algo. A tela fica em Assistente › Follow-ups.",
      quem: "Ver, criar e cancelar: Gerente ou acima.",
      passos: [
        {
          id: "no-ar",
          titulo: "As retomadas que estão no ar",
          quem: "Para todos saberem",
          paraQueServe: "saber que mensagens o paciente recebe sem ninguém mandar.",
          ondeClicar: "**Assistente** › **Follow-ups** › aba **Fluxos**",
          antes: [
            "Cada clínica monta os seus fluxos. Os mais comuns: retomar a conversa que esfriou, lembrar de um procedimento e acompanhar o paciente depois da consulta. Não confunda com os lembretes do tipo de agendamento (capítulo Agenda).",
            "Se a sua clínica usa o Prontuário, também saem sozinhos, a partir dele: o questionário antes da primeira consulta, o convite de retorno na data que o profissional escolheu (se nada estiver marcado) e o aviso das datas do tratamento depois do pagamento.",
          ],
          passos: [
            "Abra **Assistente** › **Follow-ups**.",
            "Na aba **Fluxos**, veja o selo de cada um: **Ativo**, **Rascunho** ou **Desativado**.",
            "Cada cartão diz o que acontece quando a equipe assume: pausa, cancela ou segue.",
          ],
          depois: "fluxo em **Rascunho** ou **Desativado** não envia nada.",
          cuidado:
            "nenhuma retomada sai para quem pediu para parar. Fora do horário de envio, a mensagem espera a próxima abertura. Com a IA pausada, elas esperam.",
        },
        {
          id: "silencio",
          titulo: "O follow-up de silêncio lê a conversa antes",
          quem: "Para todos saberem. Configurar: Gerente ou acima.",
          paraQueServe: "não mandar «e aí, vamos marcar?» para quem já marcou, já pagou ou combinou de voltar.",
          ondeClicar: "**Assistente** › **Follow-ups** › fluxo de silêncio › **Gatilho**",
          antes: [
            "Antes da primeira mensagem de um follow-up de silêncio, a IA lê a conversa. Se o contato já marcou horário, já pagou ou mandou o comprovante, nada sai. Se há uma promessa no prazo (ficou de pagar, de dar retorno, pediu para falar outro dia), ela espera e lê de novo na hora combinada. Quem só parou de responder recebe a mensagem como antes.",
          ],
          passos: [
            "Em **Público deste fluxo (opcional)**, descreva para quem é o fluxo. Quem está fora não recebe nada.",
            "Em **Etiqueta para quem está fora do público (opcional)**, escolha a etiqueta que o contato de fora recebe.",
            "Para retomar só quem a equipe atendeu e deixou parado, ligue **Só quando a última mensagem foi de alguém da equipe**. Esse interruptor só funciona com **Seguir mesmo com a equipe atendendo**.",
            "Clique **Salvar gatilho** (ou **Salvar e passar a «Seguir mesmo com a equipe atendendo»**, quando a tela oferecer). Vale na hora, no fluxo que está no ar, sem **Publicar**.",
          ],
          depois:
            "quem não recebeu a mensagem aparece na aba **Fila** com o motivo, na coluna **Nó atual / Motivo**.",
          cuidado:
            "essa leitura é uma chamada de IA a mais no primeiro envio, e mais uma cada vez que a IA espera uma promessa e lê de novo (no máximo 5 esperas). Se a leitura falhar de vez, a mensagem sai como antes, e o histórico da inscrição diz isso.",
        },
        {
          id: "fila",
          titulo: "Ver quem está numa retomada",
          quem: "Gerente ou acima",
          paraQueServe: "responder ao paciente que pergunta «por que recebi isto?» ou conferir se uma mensagem vai sair.",
          ondeClicar: "**Assistente** › **Follow-ups** › aba **Fila**",
          passos: [
            "Em **Buscar contato…**, digite o nome.",
            "Veja as colunas: contato, fluxo, ponto atual (ou o motivo), próximo disparo e situação.",
            "Clique na linha para abrir o resumo: **Onde está agora** e **O que já aconteceu**.",
            "No resumo, use **Pausar**, **Retomar**, **Adiar** ou **Pular este passo** se precisar.",
          ],
          depois: "pausar tem volta (**Retomar**).",
          cuidado: "as promessas de retorno que a assistente fez ao paciente também aparecem na Fila, como promessa.",
        },
        {
          id: "cancelar",
          titulo: "Parar a retomada de um paciente",
          quem: "Gerente ou acima",
          paraQueServe: "impedir que um paciente receba as próximas mensagens de um fluxo.",
          ondeClicar: "**Follow-ups** › **Fila** › linha do paciente › **Cancelar**",
          passos: [
            "Ache o paciente na aba **Fila**.",
            "Clique **Cancelar** na linha (ou **Cancelar follow-up** no resumo).",
            "Confirme em **Cancelar este follow-up?**.",
          ],
          depois: "o paciente não recebe mais mensagens daquele fluxo.",
          cuidado:
            "cancelar não pode ser desfeito. Se for só por uns dias, prefira **Pausar**. Para a IA nunca mais falar com a pessoa, use **Sempre atendimento humano** na ficha do contato. A marca não para as mensagens de texto fixo do fluxo: para elas, cancele aqui na Fila.",
        },
        {
          id: "mudar",
          titulo: "Mudar ou criar uma retomada",
          quem: "Gerente ou acima",
          paraQueServe: "ajustar texto ou horário de uma retomada, ou montar uma nova.",
          ondeClicar: "**Assistente** › **Follow-ups** › cartão do fluxo (ou **Novo fluxo**)",
          passos: [
            "Abra o fluxo. Fluxo novo: clique **Novo fluxo** e dê um nome; ele nasce como rascunho.",
            "Ajuste os blocos: **Gatilho**, **Aguardar**, **Ação** («Enviar mensagem») e **Fim**.",
            "Clique **Salvar**. Salvar não envia nada. O **Gatilho** é diferente: tem botão próprio (**Salvar gatilho**) e vale na hora, no fluxo que está no ar, sem **Publicar**.",
            "Revise os textos, as variáveis ({{primeiro_nome}}) e o horário.",
            "Clique **Publicar** e confirme. Algo saiu errado: **Desativar** corta na hora; **Voltar à versão anterior** desfaz a troca.",
          ],
          depois:
            "a partir da publicação, as mensagens começam a sair para os pacientes que entrarem no fluxo. Acompanhe a aba **Fila** nas primeiras horas.",
          cuidado:
            "as esperas são em minutos (7 dias = 10080). Gatilhos de silêncio e de etapa só funcionam se um agente publicado tiver o fluxo marcado na seção de follow-up dele.",
        },
      ],
    },
    {
      id: "pendencias",
      titulo: "Pendências: avisos, casos e tarefas",
      resumo:
        "Tudo o que precisa de uma pessoa fica em Pendências: avisos da assistente, pedidos de ajuda, tarefas com prazo, conversas que esfriaram e sugestões de próximo passo.",
      quem: "Resolver avisos, casos e tarefas: Atendente ou acima.",
      passos: [
        {
          id: "central",
          titulo: "Usar a Central de avisos",
          quem: "Atendente ou acima",
          paraQueServe: "ver o que a assistente e o sistema passaram para a equipe.",
          ondeClicar: "**Pendências** › **Central de avisos** (ou o sino no topo)",
          passos: [
            "Fique na aba **Abertos**. Os avisos vêm agrupados por assunto: abra o assunto: os avisos aparecem embaixo dele.",
            "Leia o título e o texto do aviso.",
            "Clique no botão de destino, como **Abrir conversa** ou **Ver contato**.",
            "Resolva o que o aviso pede.",
            "Volte e clique **Marcar resolvido**.",
          ],
          depois: "o aviso vai para **Resolvidos**. Marcou por engano? Clique **Reabrir**.",
          cuidado:
            "marcar resolvido não resolve o atendimento, só tira o aviso da lista. **Marcar todos resolvidos** tira todos, inclusive os que não aparecem na tela.",
        },
        {
          id: "avisos-comuns",
          titulo: "Os avisos mais comuns e o que fazer",
          quem: "Atendente ou acima",
          paraQueServe: "saber a ação certa para cada aviso.",
          ondeClicar: "**Pendências** › **Central de avisos** › aviso",
          antes: ["Na aba **Abertos**, cada nome abaixo é um assunto: abra o assunto: os avisos aparecem embaixo dele."],
          itens: [
            { termo: "**Conversas que precisam de uma pessoa**", texto: "Clique **Ver contato** › **Conversar**, depois **Assumir** e responda." },
            { termo: "**Um cliente pediu para falar com uma pessoa**", texto: "Aparece quando o pedido veio num áudio que chegou tarde: a assistente já tinha respondido sem ouvir e continua respondendo; se for mesmo um pedido, clique **Assumir**." },
            { termo: "**Um cliente pediu para parar de receber mensagens**", texto: "O contato AINDA NÃO foi bloqueado. Se for mesmo um pedido, assuma a conversa e peça ao paciente que responda PARAR. Se não for, clique **Marcar resolvido**." },
            { termo: "**Atendimentos parados, esperando decisão**", texto: "Clique **Abrir atendimento** e responda o caso." },
            { termo: "**O lead não respondeu no prazo que você definiu**", texto: "Veja se vale retomar a conversa." },
            { termo: "**Uma resposta ficou presa e não chegou ao cliente**", texto: "Confira no WhatsApp se chegou antes de reenviar (capítulo Quando algo dá errado)." },
            { termo: "**Consultas sem resultado marcado (veio ou faltou)**", texto: "Abra o compromisso e registre **Compareceu** ou **Faltou**." },
            { termo: "**Um cliente informou um dado diferente do cadastro**", texto: "Abra a ficha do contato e confirme ou recuse a mudança." },
            { termo: "**Conexão do WhatsApp caiu — precisa escanear o QR de novo**", texto: "Avise um Administrador na hora (capítulo Quando algo dá errado)." },
          ],
        },
        {
          id: "casos",
          titulo: "Responder um caso da assistente",
          quem: "Atendente ou acima",
          paraQueServe: "resolver o que a assistente não consegue sozinha, enquanto ela segue conversando com o paciente.",
          ondeClicar: "**Pendências** › **Casos** › aba **Abertos**",
          passos: [
            "Clique no caso. Leia **O que o cliente precisa** e **Por que a IA travou**.",
            "Em **O que você quer fazer?**, escolha uma opção.",
            "**Concluí**: a assistente avisa o paciente e encerra o assunto. **Preciso de info do cliente**: a assistente pergunta e o caso volta quando ele responder.",
            "**Não consigo — passar pra humano**: a conversa vira atendimento de uma pessoa. **Encerrar sem avisar o cliente**: nada é enviado.",
            "Escreva a sua resposta para a IA e clique **Enviar** (ou **Encerrar caso**).",
          ],
          depois:
            "aparece **Resposta registrada para processamento.**. O caso vai para **Concluídos** quando termina.",
          cuidado: "só dá para responder caso em **Aguardando você**. Caso parado gera lembretes na Central.",
        },
        {
          id: "tarefas",
          titulo: "Criar e concluir tarefas",
          quem: "Ver: todos. Criar e concluir: Atendente ou acima.",
          paraQueServe: "anotar o que ficou combinado, com prazo e responsável.",
          ondeClicar: "**Pendências** › **Tarefas** › **Nova tarefa**",
          passos: [
            "Clique **Nova tarefa**.",
            "Preencha **O que precisa ser feito**, **Prazo**, **Horário**, **Prioridade** e **Responsável**.",
            "Clique **Salvar**.",
            "Ao terminar, marque a caixinha da tarefa (**Marcar como concluída**).",
            "Para ver só as suas, filtre **Responsável** › **Minhas**.",
          ],
          depois:
            "a tarefa aparece no Início (**Minhas tarefas**) e na ficha ao lado da conversa. Tarefas também nascem sozinhas quando a assistente abre um caso ou passa uma conversa, com prazo de 24 horas, para quem a clínica escolheu em **Quem resolve cada assunto** (passo abaixo). Sem ninguém escolhido, não nasce tarefa.",
          cuidado:
            "reabrir uma tarefa concluída faz ela contar como atrasada no bônus quando for concluída de novo.",
        },
        {
          id: "celular-avisos",
          titulo: "Cadastrar o celular para avisos",
          quem: "Gerente ou acima",
          paraQueServe: "a pessoa recebe no celular um WhatsApp quando a assistente precisa dela.",
          ondeClicar: "**Configurações** › **Equipe** › **Sem WhatsApp para avisos**, embaixo do nome da pessoa",
          passos: [
            "Em **Equipe**, clique em **Sem WhatsApp para avisos**, embaixo do nome da pessoa.",
            "Digite o celular com DDD, clique **Salvar** e depois **Enviar teste**.",
          ],
          depois:
            "o número fica guardado. Os avisos chegam a ele quando a pessoa for escolhida para resolver um assunto (próximo passo).",
          cuidado: "quem cadastra o próprio número deixa de conseguir testar a clínica como paciente com ele.",
        },
        {
          id: "responsaveis",
          titulo: "Escolher quem resolve cada assunto",
          quem: "Só Administrador",
          paraQueServe: "quem resolve cada assunto recebe a tarefa e um WhatsApp no celular quando a assistente precisa de alguém.",
          ondeClicar: "**Configurações** › **Distribuição de atendimento** › **Quem resolve cada assunto**",
          passos: [
            "Em **Distribuição de atendimento**, abra **Quando uma pessoa responde o cliente** e o cartão **Quem resolve cada assunto**.",
            "Escolha a pessoa de **Conversa que a IA passa para uma pessoa e o que não tiver dono** e de cada assunto: **Horário**, **Dúvida**, **Algo deu errado**, **Pagamento**, **Acesso ou cadastro**, **Clínico**, **Outro**.",
            "Clique **Salvar**.",
          ],
          depois:
            "quando a assistente abre um caso ou passa uma conversa, o responsável recebe uma tarefa e um WhatsApp com só o primeiro nome do paciente. Em **Casos** aparece a hora em que ele foi avisado. Se a conversa é no número oficial (o que só manda modelo aprovado), o aviso sai pelo WhatsApp da clínica conectado por QR.",
          cuidado:
            "enquanto ninguém for escolhido, os avisos ficam só na Central. Sem nenhum número conectado por QR, a conversa do número oficial não avisa o celular: a tarefa nasce do mesmo jeito.",
        },
        {
          id: "radar",
          titulo: "Radar e Propostas",
          quem: "Ver: todos. Decidir propostas: Atendente ou acima.",
          paraQueServe: "não deixar esfriar quem estava interessado.",
          ondeClicar: "**Pendências** › **Radar** e **Pendências** › **Propostas**",
          passos: [
            "No **Radar**, veja as conversas abertas que esfriaram: críticas, em risco ou com retorno agendado.",
            "Abra as que não têm próximo passo e retome o contato.",
            "Em **Propostas**, leia os próximos passos que a assistente sugeriu.",
            "Clique **Aprovar** ou **Ignorar**.",
          ],
          depois:
            "aprovar e ignorar ficam registrados. As mesmas sugestões aparecem no card do funil, na faixa **Propõe:**.",
        },
      ],
    },
    {
      id: "contatos",
      titulo: "Contatos",
      resumo: "Todos os pacientes e contatos da clínica, cada um com uma ficha: dados, consultas, conversas e linha do tempo.",
      quem: "Todos veem. Criar e editar: Atendente ou acima. Juntar e excluir: Gerente ou acima. LGPD e desbloqueio: Administrador.",
      passos: [
        {
          id: "ficha",
          titulo: "Achar e abrir a ficha",
          quem: "Todos",
          paraQueServe: "ver tudo sobre um paciente num lugar só.",
          ondeClicar: "**Contatos** › busca › clique na linha",
          passos: [
            "Digite nome, e-mail ou telefone na busca.",
            "Se quiser, filtre por **Etiqueta**.",
            "Clique na linha do contato.",
            "No topo da ficha: **Marcar consulta**, **Conversar** e **Mais**.",
            "Abas: **Visão geral**, **Linha do tempo**, **Financeiro** (Gerente ou acima) e **LGPD** (Administrador).",
          ],
          depois:
            "os selos no topo mostram a situação: **Bloqueado**, **Sempre atendimento humano**, **Oculto das Conversas**, **Anonimizado**. Na lista de Contatos, o selo **Cliente** marca quem já é cliente.",
        },
        {
          id: "criar",
          titulo: "Criar ou corrigir um contato",
          quem: "Atendente ou acima",
          paraQueServe: "manter nome, telefone e origem certos.",
          ondeClicar: "**Contatos** › **Novo contato**. Para corrigir: ficha › **Mais** › **Editar**",
          passos: [
            "Novo: preencha **Nome** e **Telefone** (DDD + número); o resto é opcional.",
            "Clique **Criar contato** ou **Salvar e iniciar conversa**.",
            "Corrigir: na ficha, **Mais** › **Editar**. Inclua **Como chegou**.",
            "Se a ficha mostra **O assistente ouviu isto na conversa**, confira e clique **Está certo, salvar** ou **Descartar**.",
          ],
          depois: "a mudança aparece na hora em Conversas, Agenda e Funis.",
          cuidado:
            "use só as etiquetas que a sua clínica combinou (a lista fica em **Configurações** › **Etiquetas**). Etiqueta nova, só depois de combinar com a gerência.",
        },
        {
          id: "duplicados",
          titulo: "Juntar cadastros duplicados",
          quem: "Gerente ou acima",
          paraQueServe: "deixar uma ficha só para a mesma pessoa, sem perder histórico.",
          ondeClicar: "**Contatos** › **Duplicados**, ou ficha › **Mais** › **Juntar com outra ficha**",
          passos: [
            "Clique **Duplicados** para ver os grupos (mesmo telefone, e-mail, CPF ou nome).",
            "Marque **Este fica** no cadastro que deve ficar e clique **Juntar**.",
            "Se a ficha está ligada ao Prontuário, marque **São a mesma pessoa**.",
            "Clique **Juntar contatos**.",
          ],
          depois:
            "mensagens, cards e histórico passam para o cadastro que ficou. Aparece **Contatos juntados.**. Outro caminho: na ficha, **Mais** › **Juntar com outra ficha**, busque o outro cadastro, clique **Comparar** e **Juntar**.",
          cuidado:
            "não dá para desfazer. Não exclua o duplicado: junte. Atendente vê **Peça a um gestor para juntar.**.",
        },
        {
          id: "parar-mensagens",
          titulo: "Paciente que pede para parar de receber mensagens",
          quem: "Ver: todos. Desbloquear: só Administrador.",
          paraQueServe: "respeitar quem não quer mais mensagens, e corrigir quando foi engano.",
          ondeClicar:
            "conversa do paciente (aparece **Contato bloqueado — envio de mensagens desabilitado.**). Para desbloquear: ficha do contato › **Desbloquear** (Administrador)",
          antes: [
            "O sistema bloqueia sozinho quando a mensagem inteira é uma palavra como «parar», «pare», «sair» ou «stop», ou uma frase como «parar de me mandar» ou «sair da lista». Frases como «tem como parar a dor?» não bloqueiam. Casos em dúvida («chega», «me deixa em paz») não bloqueiam: a assistente para e passa para uma pessoa.",
          ],
          passos: [
            "Na conversa, leia a última mensagem do paciente.",
            "Se ele quer mesmo parar, não faça nada: o bloqueio já está feito.",
            "Se foi engano, peça a um Administrador para abrir a ficha e clicar **Desbloquear**.",
          ],
          depois:
            "bloqueado, o contato não recebe resposta da assistente, retomadas, campanhas nem lembretes, e o card aberto fecha como perdido. Desbloqueado, ele volta a receber; o card perdido continua fechado.",
          cuidado: "não existe botão para bloquear à mão: o bloqueio vem do pedido do paciente.",
        },
        {
          id: "sempre-humano",
          titulo: "Só a equipe atende este paciente",
          quem: "Atendente ou acima",
          paraQueServe: "tirar a assistente de um paciente de vez, sem bloquear as mensagens da equipe.",
          ondeClicar: "ficha do contato › **Mais** › **Sempre atendimento humano**",
          passos: [
            "Abra a ficha do contato.",
            "Clique **Mais** › **Sempre atendimento humano**.",
            "Para desfazer: **Mais** › **Tirar sempre humano**.",
          ],
          depois:
            "a IA para na hora e nunca mais responde este contato. Os lembretes de consulta e os follow-ups de texto fixo continuam saindo; só a mensagem escrita pela IA é pulada. Para parar um follow-up, cancele na aba **Fila** (capítulo Follow-ups).",
          cuidado: "**Devolver ao automático** não desfaz a marca. Tire a marca primeiro.",
        },
        {
          id: "lgpd-registrar",
          titulo: "Registrar um pedido de dados (LGPD)",
          quem: "Receber o pedido: todos. Registrar: só Administrador.",
          paraQueServe: "atender quem pede uma cópia dos próprios dados ou que eles sejam apagados.",
          ondeClicar: "**Configurações** › **LGPD** (tela **Solicitações LGPD**) › **Registrar pedido**",
          passos: [
            "Quem receber o pedido (no balcão, telefone ou WhatsApp) avisa um Administrador no mesmo dia.",
            "O Administrador clica **Registrar pedido**, escolhe o contato e o tipo: **Cópia dos dados** ou **Apagar os dados (anonimização)**.",
            "Informa como o pedido chegou e o dia em que a pessoa pediu, e clica **Registrar pedido**.",
          ],
          depois:
            "o prazo conta do dia do pedido: 7 dias úteis para a cópia e 15 dias úteis para apagar. A tela avisa quando o prazo está vencendo. Registrar, sozinho, não apaga nada.",
        },
        {
          id: "lgpd-entregar",
          titulo: "Aprovar e entregar o pedido (LGPD)",
          quem: "Só Administrador",
          paraQueServe: "fazer o que a pessoa pediu dentro do prazo.",
          ondeClicar: "**Configurações** › **LGPD** › o pedido",
          passos: [
            "No pedido: **Pré-visualizar dados**, depois aprovar com uma justificativa. Para apagar, é preciso digitar ANONIMIZAR.",
            "Cópia pronta: **Baixar PDF**, entregar à pessoa e clicar **Marcar como entregue**.",
          ],
          depois: "o pedido passa a concluído e o prazo para de contar.",
          cuidado:
            "apagar não tem volta: o nome vira «Cliente Anonimizado» com um número, e telefone, e-mail e CPF são limpos.",
        },
      ],
    },
    {
      id: "gestao",
      titulo: "Gestão",
      resumo: "Números da equipe, histórico do que foi feito, gasto da IA, campanhas, planilhas, equipe e o WhatsApp conectado.",
      quem: "Cada passo diz quem pode.",
      passos: [
        {
          id: "desempenho",
          titulo: "Ver o desempenho",
          quem: "Todos (a comparação entre atendentes: Gerente ou acima)",
          paraQueServe: "ver como o atendimento foi nos últimos 30 dias.",
          ondeClicar: "**Análise** › **Desempenho**",
          passos: [
            "Leia **Custo do atendimento**: o resultado e o que ele custou (esperas, repetições, conversas que morreram no silêncio).",
            "Veja o **Funil**: os cards abertos agora, por etapa.",
            "Gerente: em **Performance por atendente**, filtre pelo nome.",
            "Gerente: veja **Por canal** e **Perdas** (por motivo e etapa).",
          ],
          depois: "o atendente vê só os próprios números (**Sua performance**).",
          cuidado: "«—» quer dizer que não houve dado suficiente, não que o valor é zero.",
        },
        {
          id: "historico",
          titulo: "Consultar o histórico de alterações",
          quem: "Gerente ou acima",
          paraQueServe: "saber quem criou, mudou ou apagou algo, e quando.",
          ondeClicar: "**Análise** › **Histórico** › aba **Histórico de alterações**",
          passos: [
            "Escolha **Quem** (uma pessoa ou todos).",
            "Escolha **O quê** (contatos, negócios, agenda, agentes de IA…).",
            "Escolha o **Período**.",
            "Leia a coluna **O que aconteceu**.",
            "Se precisar de prova, clique **Exportar CSV**.",
          ],
          depois:
            "o histórico não se apaga. Ele registra também quem abriu a ficha de um contato e quem viu o CPF.",
          cuidado:
            "a aba **Atividades** (todos veem) resume o período; o detalhe de quem fez o quê está só no Histórico de alterações.",
        },
        {
          id: "gasto-ia",
          titulo: "Acompanhar o gasto da IA",
          quem: "Ver: Gerente ou acima. Mudar o limite: Administrador.",
          paraQueServe: "saber quanto a IA custou no mês e o que acontece no limite.",
          ondeClicar: "**Análise** › **Assistente em números** › aba **Uso de IA**",
          passos: [
            "Veja o cartão **Orçamento mensal de IA**: quanto já foi gasto no mês (em dólar) e o percentual do limite.",
            "Veja **Passaram para uma pessoa**: quanto mais alto, mais a IA precisou de ajuda.",
            "Administrador: clique **Editar limite** e escolha **Só acompanhar**, avisar ao passar de um percentual, ou parar a IA ao chegar no limite. A parada só vale 72 horas depois de salvar; para valer já, marque **Começar a valer agora, sem esperar as 72 horas**.",
          ],
          depois: "o Início também mostra o cartão **Gasto com IA no mês** para a gerência.",
          cuidado: "se a IA parar por gasto, a equipe responde tudo à mão até o mês virar ou o limite mudar.",
        },
        {
          id: "campanha",
          titulo: "Montar uma campanha",
          quem: "Gerente ou acima",
          paraQueServe: "mandar uma mensagem para uma lista de contatos escolhida, no ritmo seguro do número.",
          ondeClicar: "**Atendimento e vendas** › **Campanhas** › **Nova campanha**",
          passos: [
            "Dê um nome, escolha o número e a **Base legal do envio**.",
            "Em Público, escolha pelo menos um critério (etiquetas, funil, etapa, dias sem falar) e clique **Ver quantas pessoas**.",
            "Escreva a mensagem e clique **Salvar rascunho**.",
          ],
          depois: "a campanha fica em rascunho. Nada é enviado até o próximo passo.",
          cuidado:
            "só no número oficial da Meta: em **Como a mensagem sai**, o texto livre chega apenas a quem falou com o número nas últimas 24 horas; para os demais, escolha **Modelo aprovado — chega a qualquer pessoa da lista**. No número conectado por QR essa escolha não aparece.",
        },
        {
          id: "campanha-enviar",
          titulo: "Testar e enviar a campanha",
          quem: "Gerente ou acima",
          paraQueServe: "conferir a mensagem no celular antes de ela ir para a lista inteira.",
          ondeClicar: "**Atendimento e vendas** › **Campanhas** › a campanha",
          passos: [
            "Na campanha, clique **Preparar lista**.",
            "Clique **Enviar teste** para um contato da equipe e confira no celular.",
            "Clique **Iniciar envio** e confirme.",
          ],
          depois:
            "o envio segue o ritmo do número e pode levar horas. A tela mostra quantas foram enviadas, entregues, quantas pessoas responderam e quem pediu para parar.",
          cuidado:
            "**Cancelar campanha** é definitivo. O teste manda uma mensagem de verdade. Quem pediu para parar fica de fora sozinho.",
        },
        {
          id: "planilha",
          titulo: "Importar uma planilha",
          quem: "Atendente ou acima",
          paraQueServe: "trazer muitos contatos ou cards de uma vez.",
          ondeClicar: "Contatos: **Contatos** › **Importar planilha**. Cards: **Funis** › **Importar planilha**",
          antes: ["Antes: no Excel, use «Salvar como» › «CSV UTF-8». Depois siga um dos caminhos."],
          passos: [
            "Contatos: as colunas reconhecidas são nome, telefone, email, cpf, nascimento e tags. Escolha o arquivo e clique **Importar**.",
            "Cards: escolha o **Funil de destino**, se precisar clique **Baixar planilha modelo**, e depois **Escolher a planilha (.csv)**.",
            "No fim, leia o resumo (importados, já existentes, com erro) e clique **Concluir**.",
          ],
          depois: "contato que já existe é pulado. Cada card entra na primeira etapa aberta do funil escolhido.",
          cuidado: "se parar no meio, os lotes já gravados ficam gravados. Arquivo até 5 MB.",
        },
        {
          id: "equipe",
          titulo: "Equipe: convidar, mudar papel, tirar acesso",
          quem: "Só Administrador",
          paraQueServe: "dar e tirar acesso ao CRM.",
          ondeClicar: "**Configurações** › **Equipe** › aba **Membros**",
          passos: [
            "Convidar: clique **Convidar membros**, cole até 20 e-mails (um por linha), escolha o **Papel** e clique **Enviar convites**.",
            "Se aparecer que o e-mail não saiu, clique **Copiar link** e mande você mesmo.",
            "Mudar papel: escolha na caixa da coluna **Papel**.",
            "Tirar acesso: **Ações** › **Revogar acesso** › **Revogar**. Para devolver: **Ações** › **Devolver acesso**.",
            "Menu mais enxuto: na coluna **Interface**, escolha **Completa** ou **Simplificada** e clique **Salvar interface**.",
          ],
          depois:
            "a pessoa recebe o convite por e-mail. A aba **Atendimento** guarda os horários de cada atendente (o Gerente edita).",
          cuidado: "a interface só esconde itens do menu; quem decide o que a pessoa pode fazer é o papel.",
        },
        {
          id: "distribuir",
          titulo: "Distribuir o atendimento",
          quem: "Gerente ou acima",
          paraQueServe:
            "decidir quem recebe cliente novo, o que cada atendente vê e quanto tempo a assistente espera depois que uma pessoa responde.",
          ondeClicar: "**Configurações** › **Distribuição de atendimento**",
          passos: [
            "Em **Quem recebe o cliente novo**, escolha **Cada um pega o que quiser** ou **Rodízio automático entre os atendentes**.",
            "Em **O que cada atendente enxerga**, escolha **Todos veem tudo**, **Os seus, mais os que ainda não têm dono** ou **Só os seus**.",
            "Clique **Salvar**.",
            "Em **Quando uma pessoa responde o cliente**, ajuste quanto tempo a IA fica fora da conversa e clique **Salvar pausa**.",
          ],
          depois:
            "vale para as próximas conversas. A regra de visão restringe só o papel Atendente; Gerente e Administrador veem tudo.",
          cuidado: "**Só os seus** junto com **Cada um pega o que quiser** faz ninguém enxergar a fila.",
        },
        {
          id: "whatsapp",
          titulo: "Conferir o WhatsApp conectado",
          quem: "Só Administrador",
          paraQueServe: "garantir que o número da clínica está recebendo e enviando.",
          ondeClicar: "**Configurações** › **Conexões** › aba **Números por QR**",
          passos: [
            "Veja o estado no cartão do número: **Conectado**, **Escaneie o QR**, **Conectando…**, **Parado** ou **Caiu**.",
            "Clique **Atualizar saúde** para verificar de novo.",
            "Se caiu, siga o passo «WhatsApp desconectado» do capítulo Quando algo dá errado.",
          ],
          depois: "o sistema verifica a conexão sozinho e avisa na Central, mas não religa sozinho.",
          cuidado:
            "não use **Excluir**: ele desconecta o número de verdade. Número novo começa em modo de teste, sem respostas da IA, até alguém liberar.",
        },
      ],
    },
    {
      id: "rotina",
      titulo: "Rotina do dia",
      resumo: "Uma lista curta para cada função. Abra a sua.",
      passos: [
        {
          id: "recepcao",
          titulo: "Recepção",
          quem: "Atendente",
          paraQueServe: "receber bem cada paciente e manter a agenda certa.",
          ondeClicar: "**Início** › **Agenda de hoje da clínica** e **Agenda**",
          passos: [
            "Ao chegar: na Agenda, veja quem está **Sem confirmação** e ligue ou mande mensagem. Confirmou: **Paciente confirmou**.",
            "Paciente chegou: abra o compromisso e clique **Chegou**.",
            "Paciente novo no balcão: confira o nome completo no cadastro.",
            "Remarcou: avise o paciente do novo horário (não sai sozinho).",
            "Quem não veio: abra o compromisso e clique **Faltou**.",
            "Antes de sair: **Pendências** › **Tarefas** › **Minhas**.",
          ],
        },
        {
          id: "atendente",
          titulo: "Atendente",
          quem: "Atendente",
          paraQueServe: "ninguém ficar sem resposta.",
          ondeClicar: "**Início** › **Pacientes esperando resposta**, **Conversas** e **Pendências**",
          passos: [
            "Comece pelo Início: **Pacientes esperando resposta**.",
            "Em **Conversas**, clique **Não lidos** e depois veja **Minhas**.",
            "Na Central de avisos, pegue as passagens para pessoa: **Assumir** e responder.",
            "Em **Casos**, responda os que estão **Aguardando você**.",
            "Terminou e a assistente pode seguir? **Devolver ao automático**.",
            "Antes de sair: o que ficou para amanhã vai para **Lembrar** ou vira tarefa.",
          ],
        },
        {
          id: "gerente",
          titulo: "Gerente",
          quem: "Gerente",
          paraQueServe: "ver se a clínica e o sistema estão funcionando, e destravar o que parou.",
          ondeClicar: "**Início** › **Visão da clínica** e **Gestão**",
          passos: [
            "No Início, olhe **Sistema**, **Gasto com IA no mês** e **Para arrumar**.",
            "Na Central de avisos, cuide dos avisos sem dono (conexão, mensagens presas, gasto da IA).",
            "Veja o **Radar** e os **Casos** parados.",
            "Junte duplicados em **Contatos** › **Duplicados**.",
            "Uma vez por semana: **Análise** › **Desempenho**.",
            "Se a assistente errar em série: **Pausar a IA** no Início e avise o Administrador.",
          ],
        },
        {
          id: "profissional",
          titulo: "Profissional",
          quem: "Prestador de serviço",
          paraQueServe: "saber quem atender e fechar o atendimento do jeito certo.",
          ondeClicar: "**Início** › **Minha agenda de hoje**",
          passos: [
            "Ao chegar: veja **Minha agenda de hoje**.",
            "Se a sua clínica usa o Prontuário, quem a recepção marcou como «Chegou» aparece lá esperando.",
            "Se a sua clínica usa o Prontuário, ao finalizar a consulta escolha quando o paciente deve voltar: o convite de retorno sai sozinho na data, se nada estiver marcado.",
            "Precisa bloquear um horário? Peça à gerência (Gerente ou Administrador): só eles bloqueiam a agenda de outra pessoa.",
          ],
        },
      ],
    },
    {
      id: "problemas",
      titulo: "Quando algo dá errado",
      resumo: "O que fazer nos problemas mais comuns, e a quem pedir ajuda.",
      passos: [
        {
          id: "whatsapp-caiu",
          titulo: "WhatsApp desconectado",
          quem: "Todos avisam. Reconectar: Administrador.",
          paraQueServe: "voltar a receber e enviar mensagens.",
          ondeClicar: "**Configurações** › **Conexões** › aba **Números por QR** › **Reconectar**",
          antes: [
            "Sinais: o aviso de que a conexão do WhatsApp caiu, mensagens **Aguardando conexão** ou **Não enviada: sem conexão**, ou nenhuma mensagem nova chegando há muito tempo.",
          ],
          passos: [
            "Avise um Administrador na hora.",
            "Administrador: no cartão do número, clique **Reconectar**.",
            "No celular da clínica: WhatsApp › Aparelhos conectados › Conectar um aparelho, e escaneie o código.",
            "Se aparecer que o número foi desvinculado, clique **Desconectar e gerar novo QR** e escaneie de novo.",
            "Depois de **Conectado!**, peça a alguém para mandar uma mensagem de teste e confira se ela entra em Conversas.",
          ],
          depois:
            "as mensagens da assistente que estavam na fila saem sozinhas. As que uma pessoa mandou mostram o botão para reenviar.",
          cuidado:
            "já aconteceu de o número aparecer conectado e não receber nada por horas. Nesse caso, só um QR novo resolveu.",
        },
        {
          id: "respondeu-errado",
          titulo: "A assistente respondeu errado",
          quem: "Atendente ou acima. Corrigir as instruções: Administrador.",
          paraQueServe: "corrigir com o paciente agora e evitar que se repita.",
          ondeClicar: "conversa › ⋯ › **Assumir**",
          passos: [
            "Assuma a conversa.",
            "Corrija com o paciente, com calma.",
            "Deixe uma **Nota interna** com a pergunta do paciente e o erro da assistente.",
            "Avise o Gerente.",
            "O Administrador ajusta as instruções, testa e publica (capítulo Assistente de IA).",
            "Erro grave e repetido: o Gerente usa **Pausar a IA** no Início.",
          ],
          depois: "a conversa fica com você até alguém devolvê-la ao automático.",
          cuidado: "corrigir uma conversa não muda as próximas. Só a nova versão publicada muda o que a assistente responde.",
        },
        {
          id: "nao-saiu",
          titulo: "A mensagem não saiu",
          quem: "Atendente ou acima",
          paraQueServe: "reenviar sem mandar em dobro.",
          ondeClicar: "conversa › embaixo da mensagem que não saiu › **Tentar de novo**",
          passos: [
            "Leia o motivo que aparece embaixo da mensagem.",
            "Confira no WhatsApp do celular da clínica se a mensagem chegou ao paciente.",
            "Não chegou: clique **Tentar de novo** e confirme.",
            "Motivo de número desconectado: veja o passo «WhatsApp desconectado».",
          ],
          depois:
            "o aviso **Uma resposta não chegou ao cliente** na Central pode ser marcado como resolvido depois de conferir.",
          cuidado:
            "a tela avisa: **Pode ser que esta mensagem já tenha chegado. Confira no WhatsApp do cliente antes de enviar de novo.** Reenviar sem conferir pode mandar duas vezes. Quando o motivo é número sem WhatsApp ou falta telefone, corrija o número na ficha.",
        },
        {
          id: "duplicado",
          titulo: "Paciente duplicado",
          quem: "Atendente avisa. Juntar: Gerente ou acima.",
          paraQueServe: "deixar uma ficha só por pessoa.",
          ondeClicar: "**Contatos** › **Duplicados**",
          passos: [
            "Atendente: avise o Gerente com o nome e os dois telefones ou e-mails.",
            "Gerente: siga o passo «Juntar cadastros duplicados» do capítulo Contatos.",
            "Depois de juntar, confira na Agenda se a consulta ficou na ficha certa.",
          ],
          cuidado: "não exclua o duplicado, e confira antes de juntar: não há como desfazer.",
        },
        {
          id: "bloqueado-engano",
          titulo: "Paciente bloqueado por engano",
          quem: "Só Administrador desbloqueia",
          paraQueServe: "voltar a falar com quem não pediu para parar.",
          ondeClicar: "ficha do contato › **Desbloquear**",
          passos: [
            "Confira na conversa que o paciente não pediu para parar.",
            "Administrador: abra a ficha e clique **Desbloquear**.",
            "Confirme.",
          ],
          depois:
            "o contato volta a receber lembretes e respostas. O desbloqueio fica registrado no nome de quem clicou.",
          cuidado:
            "o card que fechou como perdido continua fechado, e retomadas e campanhas canceladas não voltam. Crie um card novo se precisar.",
        },
        {
          id: "sumiu",
          titulo: "A conversa sumiu da minha lista",
          quem: "Todos",
          paraQueServe: "achar uma conversa que não aparece em Todas.",
          ondeClicar: "**Conversas** › **Mais**",
          passos: [
            "Veja em **Mais** › **Fechadas** e **Arquivadas**.",
            "Limpe os filtros (**Limpar filtros**) e busque pelo telefone.",
            "Atendente: pode ser a regra **O que cada atendente enxerga**. Peça ao Gerente.",
            "Gerente: veja **Mais** › **Ocultos**.",
          ],
        },
        {
          id: "403",
          titulo: "Não acho uma tela ou vejo «403 — Sem permissão»",
          quem: "Todos",
          paraQueServe: "entender se é falta de permissão ou só o menu escondido.",
          ondeClicar: "**Buscar tela**, no topo do menu, e **Minha conta**, para ver seu papel",
          passos: [
            "Digite o nome da tela em **Buscar tela**.",
            "Veja seu papel no cartão **Minha conta** e compare com o passo «Saber o que o seu papel permite».",
            "Se precisar da tela para o trabalho, peça a um Administrador.",
          ],
        },
      ],
    },
  ],
};
