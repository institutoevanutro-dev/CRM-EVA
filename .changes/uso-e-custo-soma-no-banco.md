---
impacto: nada_mudou
secao: corrigido
titulo: A tela Uso & Custo do administrador soma tudo, não só as primeiras 1.000 linhas
---

A tela Uso & Custo (/admin/usage) somava mensagens, conversas e custo de IA de no máximo 1.000 linhas por consulta. Por isso os totais e os gráficos por dia ficavam menores que o real, e um erro de leitura aparecia como zero. Agora a soma é feita no banco (migration 0451), e uma falha aparece como erro.
