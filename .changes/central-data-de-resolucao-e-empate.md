---
impacto: nada_mudou
secao: corrigido
titulo: Aviso resolvido um a um na Central passa a guardar a data
---

Na Central de avisos, o "Marcar resolvido" de um aviso só não guardava quando ele
foi resolvido, e por isso o relatório de dados do titular (LGPD) saía sem a data
nesses avisos. Agora a data é gravada ao resolver e apagada quando alguém usa o
"Reabrir" da Central. Avisos resolvidos um a um antes desta versão continuam sem a data.

Ainda não corrigido: o aviso "Uma conversa aguarda um responsável", quando é o
próprio sistema que o reabre, pode aparecer no relatório como aberto e com data
de resolução ao mesmo tempo. A correção vem em outra atualização.

O "Marcar todos resolvidos" também deixou de poder esquecer um aviso quando dois
assuntos recebiam o aviso mais novo no mesmo milésimo de segundo.

Vem na atualização, sem precisar fazer nada.
