---
impacto: nada_mudou
secao: corrigido
titulo: O radar de risco para de repetir "Negócio esfriou" a cada 15 minutos
---
O observador de risco lia a tabela de estados inteira, e o banco devolve no máximo 1.000 linhas por leitura, sem avisar. Quando a organização passava de 1.000 negócios acompanhados (contando os já fechados), os que ficavam depois do corte pareciam nunca ter sido vistos e ganhavam uma linha "Negócio esfriou" na linha do tempo a cada passada do agendador, de 15 em 15 minutos. Numa clínica isso somou 41 mil linhas em 7 dias e fez o relatório de Atividades parar de abrir. Agora o observador lê o estado só dos negócios que está avaliando, em lotes, e avalia todos os negócios abertos, não os 1.000 primeiros. A leitura de retorno agendado também passou a ser feita em lotes: com centenas de contatos ela falhava calada e quem a IA já tinha prometido retomar aparecia como abandonado. As linhas repetidas que já foram gravadas continuam no banco; a limpeza é um passo à parte. Não pede ação de quem opera a VPS.
