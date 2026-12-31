---
impacto: nada_mudou
secao: corrigido
titulo: O follow-up da etapa começa também quando a automação move o card por uma mensagem enviada
---
A regra "Quando uma mensagem for enviada" movia o card, mas o follow-up que começa quando o card entra na etapa não nascia, e nada na tela avisava. Agora ele começa como no card movido à mão, e sai pelo mesmo número que mandou a mensagem. As outras ações de WhatsApp dessa regra (mandar mensagem, iniciar fluxo) também paravam no mesmo ponto e passam a sair. Cards que já mudaram de etapa antes da atualização não são refeitos.
