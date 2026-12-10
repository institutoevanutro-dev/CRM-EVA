---
impacto: nada_mudou
secao: corrigido
titulo: Os avisos escritos pelo banco citam o caminho que o menu mostra hoje
---

Só texto: nenhuma tela mudou de lugar nem de funcionamento.

Dois avisos da Central são escritos pelo banco e continuavam com o menu antigo. "Uma conversa aguarda um responsável" mandava a "Configurações → Atendimento" e agora manda a "Configurações › Distribuição de atendimento", que é onde se escolhem os responsáveis por número; quando o problema é o canal de origem da conversa, dizia só "nas Conexões" e agora diz "em Configurações › Conexões". "A pausa antiga de IA por gasto foi desligada" mandava a "Uso de IA › Orçamento" e agora manda a Análise › Assistente em números › Uso de IA, no cartão "Orçamento mensal de IA", botão "Editar limite", opção "Parar a IA".

Desta vez o que já estava gravado também muda: os avisos desses dois tipos que ainda estão abertos ou vistos na Central ganham o caminho novo na atualização. Aviso já resolvido fica como foi lido.

Duas frases citavam o cartão "Orçamento mensal de IA" entre parênteses e passam a citá-lo como as outras ("… Uso de IA, no cartão “Orçamento mensal de IA”"): o resumo entregue a quem assume a conversa quando a IA para por gasto e o aviso dessa parada. No importador de clínicas, o aviso de convite criado sem e-mail mandava a "Configurações › Equipe › Convites", como se Convites fosse uma aba; agora diz "Configurações › Equipe, na lista de Convites". O comentário da chave `AI_BUDGET_ENFORCEMENT` nos arquivos de exemplo (`.env.example` e `.env.hostgator.example`) também citava "Uso de IA › Orçamento" e foi acertado. Nos mesmos arquivos de exemplo e no kit de instalação (`hostgator-setup-kit/README.md` e `CLAUDE.md`), "IA › Credenciais" virou "Configurações › Chaves de acesso à IA" e "IA › Provedores" virou "Configurações › Provedores", os nomes que a tela final do instalador já usa. O guia do importador (`scripts/README.md`) ganhou o mesmo caminho dos Convites. O `.env` de quem já instalou não muda.
