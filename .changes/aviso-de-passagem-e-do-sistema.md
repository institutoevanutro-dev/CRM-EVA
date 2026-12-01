---
impacto: nada_mudou
secao: corrigido
titulo: Ao passar o paciente para a equipe, o aviso sai pelo sistema e não abre caso duplicado
---
A ferramenta de passagem para a equipe mandava o agente avisar o paciente antes ("vou chamar alguém da equipe"), e a proteção que impede prometer atendimento humano sem que ele exista barrava exatamente esse aviso. O agente obedecia, era barrado e tentava de novo; com casos humanos ligados, na segunda tentativa o sistema ainda abria um caso além da passagem, os dois para o mesmo atendimento. Agora a ferramenta diz para não escrever o aviso: o agente faz a passagem e encerra, e o sistema avisa o paciente. Se o agente ainda escrever a promessa sem fazer a passagem, a mensagem continua barrada, mas a orientação passa a ser fazer a passagem, e nenhum caso é aberto ao lado dela. Sem a ferramenta de passagem no agente, nada muda. Portado do projeto original (DeskcommCRM PR #5194, de @webtecnica).
