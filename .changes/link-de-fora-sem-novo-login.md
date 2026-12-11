---
impacto: nada_mudou
secao: corrigido
titulo: Link do CRM aberto pelo WhatsApp não pede mais login de novo
---

Quem clicava num link do CRM recebido no WhatsApp Web (por exemplo, o aviso de
um atendimento para resolver) caía na tela de entrar, mesmo já logado em outra
aba. O mesmo acontecia ao abrir o app instalado pelo ícone no celular.

O cookie de sessão é SameSite=Strict, e o navegador não o envia quando a
navegação começa em outro site. Agora essa abertura passa por uma página-ponte
do próprio CRM, que refaz a navegação de dentro do site. Com sessão, a pessoa
cai direto na tela do link; sem sessão, vai ao login como antes. O cookie
continua Strict.

Nada a fazer na atualização.
