---
impacto: nada_mudou
secao: corrigido
titulo: O radar de risco não inventa "esfriou" quando a leitura das etapas falha
---
Cada etapa do funil pode ter o seu prazo para um negócio esfriar. Quando a leitura desses prazos falhava uma vez, o observador de risco seguia em frente com o prazo padrão do sistema (24 horas), e negócios que estavam dentro do prazo da etapa ganhavam uma linha "Negócio esfriou" na linha do tempo. Na passada seguinte, com a leitura de volta, ganhavam outra, "Voltou a ter movimento". As duas eram falsas. Agora, sem os prazos das etapas, o observador não classifica ninguém naquela passada e tenta de novo na próxima. Não pede ação de quem opera a VPS.
