---
impacto: nada_mudou
secao: corrigido
titulo: Funil, linha do tempo, tarefas e relatório de Atividades deixam de ficar lentos por causa da regra de permissão
---
Para decidir quem pode ver cada negócio, o banco refazia a conta de permissão linha por linha: uma vez para cada negócio, duas para cada atividade da linha do tempo. Numa clínica com 1.472 negócios, só contar os negócios levava 228 milésimos de segundo, e o relatório de Atividades chegava a estourar o tempo limite e mostrar erro. Agora a permissão é resolvida uma vez por consulta e comparada com cada linha, do mesmo jeito que as conversas já faziam. Ninguém passa a ver mais nem menos do que via: administrador, gerente e leitor continuam vendo a organização inteira, o atendente continua seguindo a regra de visibilidade escolhida em Distribuição de atendimento, e o profissional continua vendo só o que está no nome dele. A mudança vem na atualização do banco, sem precisar fazer nada.
