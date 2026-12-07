---
impacto: capacidade_nova
secao: corrigido
titulo: Portes do projeto original de 06/12 — WhatsApp, base de conhecimento, passagem para humano e painel da plataforma
---

Um lote de correções pequenas trazidas do projeto original (DeskcommCRM). Vem na atualização, sem precisar fazer nada.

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
