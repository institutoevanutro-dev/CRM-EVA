---
impacto: nada_mudou
secao: corrigido
titulo: Quem só visualiza o funil não vê mais botões de lote que não pode usar
---
Na barra que aparece ao selecionar vários cards do funil, o usuário com papel de visualização via "Mover para…", "Etiqueta…", "Marcar como perdido…" e "Excluir", clicava e recebia erro de permissão, porque o servidor já recusava essas ações para esse papel. Agora esses quatro botões só aparecem para atendente, gestor e administrador; quem só visualiza continua podendo selecionar e cancelar a seleção. Portado do projeto original (DeskcommCRM PR #5235, de @webtecnica).
