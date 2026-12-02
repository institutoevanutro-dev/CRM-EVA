---
impacto: nada_mudou
secao: corrigido
titulo: Importar planilha grande de contatos ou de produtos não cria duplicado nem troca a moeda do que já existia
---
Antes de gravar, a importação confere o que já existe: os telefones e e-mails, no caso dos contatos; os códigos, no caso dos produtos. Essa conferência ia num pedido só e, numa planilha com algumas centenas de linhas, falhava sem avisar. A importação seguia como se nada existisse. Nos contatos, quem já estava cadastrado com a outra grafia do nono dígito entrava de novo, duplicado. Nos produtos, o resumo dizia "criados" para o que era atualização e a moeda dos produtos já cadastrados era reescrita. Agora a conferência vai em lotes, e se ela não puder ser feita a importação para com um aviso e não grava nada, em vez de gravar errado. Vem na atualização, sem precisar fazer nada.
