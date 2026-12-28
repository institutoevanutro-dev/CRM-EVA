---
impacto: capacidade_nova
secao: adicionado
titulo: Apagar o CPF de uma ficha
---
A edição do contato ganhou o botão "Apagar CPF", que aparece quando a ficha tem CPF. Ele marca o CPF para sair, e o CPF é apagado ao clicar em Salvar; "Manter o CPF" desfaz a marca. Serve para o CPF gravado na ficha errada, que antes só podia ser trocado por outro e não podia ser levado à ficha certa. A auditoria registra que o CPF foi apagado, sem o número. Pela API, `PATCH /api/v1/contacts/{id}` aceita `"cpf": null`.
