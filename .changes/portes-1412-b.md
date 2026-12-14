---
impacto: nada_mudou
secao: corrigido
titulo: Agente de IA, mídia e follow-up — oito correções trazidas do projeto original
---

Oito correções trazidas do projeto original (DeskcommCRM). Vêm na atualização, sem precisar fazer nada.

- Agente: uma duração como "sessão de 1h30" não é mais lida como horário de agenda. Antes, o agente podia ser barrado por "citar horário sem consultar a agenda" ao falar só da duração. Portado do projeto original (DeskcommCRM, PR #5890 de yunshu0909).
- Agente: um link com "?" (por exemplo, um link de agendamento com parâmetros) sai inteiro, sem ser partido em duas mensagens curtas. Portado do projeto original (DeskcommCRM, PR #5915 de angelusbr).
- Mídia: sem a credencial de IA configurada, a leitura da foto ou do documento que o paciente manda falha na primeira tentativa, em vez de tentar cinco vezes, e a Central avisa o que falta. O áudio segue como antes. Portado do projeto original (DeskcommCRM, PR #5865 de webtecnica).
- Inbox: uma imagem que o navegador entrega sem tipo (comum em print colado ou arquivo vindo de outro app) é reconhecida pela extensão: aparece na prévia e sai como imagem, também na nota interna. Portado do projeto original (DeskcommCRM, PR #5880 de julioptdev).
- IA: no agente que responde pela OpenAI e fecha o turno no Claude, o resumo do turno com ferramenta não falha mais (a OpenAI devolvia um texto vazio que o Claude recusava). A resposta ao paciente já saía; o que falhava era o fechamento. Portado do projeto original (DeskcommCRM, PR #6074 de jmpo).
- Follow-up: a espera que começa logo depois de uma classificação não é mais encurtada pela mensagem seguinte da mesma conversa. Antes, duas mensagens seguidas do paciente podiam fazer sair duas mensagens do fluxo em menos de 1 minuto. A resposta ao que o paciente acabou de receber continua cortando a espera, como antes. Portado do projeto original (DeskcommCRM, PR #5759 de webtecnica).
- Inbox: o áudio que o aparelho precisa preparar para tocar não toca mais depois que você sai da conversa, e o aviso de "muitas conversões" não aparece na conversa seguinte. Portado do projeto original (DeskcommCRM, PR #5914 de samirhvbr).
- Inbox: o arquivo acima de 50 MB é recusado na hora de escolher, com o aviso do limite, em vez de abrir a prévia e falhar só no "Enviar". Portado do projeto original (DeskcommCRM, PR #5487 de webtecnica).
