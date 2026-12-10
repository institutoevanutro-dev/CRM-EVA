/**
 * Os textos das telas que a equipe usa todo dia.
 *
 * ─── A regra de ouro deste arquivo ─────────────────────────────────────────
 *
 * A CHAVE é o texto em português. Não `inbox.filtro.todas`, não `INBOX_ALL`.
 *
 * Duas razões, e as duas doem quando se descobre tarde:
 *
 *   1. Quem lê o componente vê a frase, não um código. `t("Todas as tags")`
 *      continua legível; `t("inbox.tags.all")` obriga a abrir outro arquivo
 *      para saber o que a tela diz.
 *   2. Falta de tradução DEGRADA para português em vez de mostrar a chave. Um
 *      `t("Assumir")` sem entrada em espanhol devolve "Assumir" — feio, mas
 *      compreensível. Com chave simbólica devolveria `inbox.claim`, que não é
 *      nada para ninguém.
 *
 * ─── Foi parcial; hoje o que decide é um guarda, não esta frase ────────────
 *
 * Este bloco dizia "só as telas do dia a dia", e era verdade. Deixou de ser: o
 * PR #352 trouxe IA e Admin, e o passe seguinte fechou Agenda, Desempenho,
 * Radar e Respostas rápidas.
 *
 * Não vale trocar por um número novo — ele envelheceria igual. Quem responde
 * "o que falta" é `tests/unit/i18n-espanhol-cobre-a-tela`, que varre o AST de
 * toda tela: chave usada sem espanhol reprova, e prosa portuguesa fora de `t()`
 * reprova. Uma tela nova entra na conta no dia em que é escrita, sem ninguém
 * lembrar de atualizar prosa nenhuma.
 *
 * O que segue valendo: falta de tradução DEGRADA para português, nunca para a
 * chave crua nem para erro. Uma tradução incompleta não pode deixar a tela pior
 * do que estava.
 */
import type { Idioma } from "./idiomas";

/** `pt-BR` não aparece: é a chave. Só o que DIFERE precisa de linha. */
type Traducoes = Record<string, Partial<Record<Exclude<Idioma, "pt-BR">, string>>>;

export const DICIONARIO: Traducoes = {
  // "Pausar a IA" do Início (lib/ai/pausa-geral.ts).
  "IA pausada em todas as conversas.": { es: "IA pausada en todas las conversaciones." },
  "IA religada.": { es: "IA reactivada." },
  "A IA está atendendo normalmente.": { es: "La IA está atendiendo con normalidad." },
  "Pausar a IA": { es: "Pausar la IA" },
  "Pausar a IA em todas as conversas?": { es: "¿Pausar la IA en todas las conversaciones?" },
  "Nenhum agente responde e nenhum follow-up sai até você religar. As mensagens ficam em Conversas para a equipe, e os lembretes da agenda continuam saindo.": { es: "Ningún agente responde y ningún seguimiento sale hasta que la reactives. Los mensajes quedan en Conversaciones para el equipo, y los recordatorios de la agenda siguen saliendo." },
  "A IA está pausada desde": { es: "La IA está pausada desde" },
  "A IA está pausada": { es: "La IA está pausada" },
  "Nenhum agente responde e os follow-ups esperam. As mensagens que chegarem ficam em Conversas para a equipe.": { es: "Ningún agente responde y los seguimientos esperan. Los mensajes que lleguen quedan en Conversaciones para el equipo." },
  "Religar a IA": { es: "Reactivar la IA" },
  "Adiado: a IA está pausada (botão no Início)": { es: "Aplazado: la IA está pausada (botón en Inicio)" },
  "confere de novo em {ate}": { es: "vuelve a revisar el {ate}" },
  "Não foi possível ler a organização.": { es: "No fue posible leer la organización." },
  // Exames do WhatsApp → Prontuário (migration 0402). "Prontuário" = "Historia clínica".
  "Prontuário: baixar PDF e fotos que o paciente mandou pelo WhatsApp": {
    es: "Historia clínica: descargar PDF y fotos que el paciente envió por WhatsApp",
  },
  "Este contato ainda não está ligado a um paciente no Prontuário.": {
    es: "Este contacto todavía no está vinculado a un paciente en la historia clínica.",
  },
  "Este arquivo já está no prontuário de outro paciente. Confira o vínculo com o CRM.": {
    es: "Este archivo ya está en la historia clínica de otro paciente. Revise el vínculo con el CRM.",
  },
  "Este contato ainda não está confirmado no Prontuário. Peça para confirmar o vínculo lá.": {
    es: "Este contacto aún no está confirmado en la historia clínica. Pida que confirmen el vínculo allí.",
  },
  "Este contato está ligado a mais de um paciente no Prontuário; corrija o vínculo lá.": {
    es: "Este contacto está vinculado a más de un paciente en la historia clínica; corrija el vínculo allí.",
  },
  "O Prontuário não encontrou este arquivo na conversa. Se ele acabou de chegar, tente em instantes.": {
    es: "La historia clínica no encontró este archivo en la conversación. Si acaba de llegar, intente en unos instantes.",
  },
  "O arquivo ainda está chegando. Tente em instantes.": { es: "El archivo todavía está llegando. Intente en unos instantes." },
  "O Prontuário aceita só PDF, JPG ou PNG. Peça ao paciente um PDF ou foto comum.": {
    es: "La historia clínica solo acepta PDF, JPG o PNG. Pida al paciente un PDF o una foto común.",
  },
  "O arquivo passa de 10 MB, o limite do Prontuário.": { es: "El archivo supera los 10 MB, el límite de la historia clínica." },
  "A integração com o Prontuário não está configurada. Avise o administrador.": {
    es: "La integración con la historia clínica no está configurada. Avise al administrador.",
  },
  "O Prontuário não respondeu. Tente de novo em instantes.": { es: "La historia clínica no respondió. Intente de nuevo en unos instantes." },
  "O Prontuário recebeu muitos envios agora. Tente em um minuto.": {
    es: "La historia clínica recibió muchos envíos ahora. Intente en un minuto.",
  },
  "O Prontuário não conseguiu buscar o arquivo no CRM. Tente de novo em instantes.": {
    es: "La historia clínica no pudo obtener el archivo del CRM. Intente de nuevo en unos instantes.",
  },
  "Este arquivo não pode ir ao prontuário: só PDF ou foto de até 10 MB recebidos pelo WhatsApp nos últimos 60 dias.": {
    es: "Este archivo no puede ir a la historia clínica: solo PDF o foto de hasta 10 MB recibidos por WhatsApp en los últimos 60 días.",
  },
  "O envio ao prontuário não está ligado nesta organização.": { es: "El envío a la historia clínica no está activado en esta organización." },
  "O envio ao prontuário é só da equipe da clínica.": { es: "El envío a la historia clínica es solo del equipo de la clínica." },
  "Mensagem indisponível.": { es: "Mensaje no disponible." },
  "Não foi possível enviar agora.": { es: "No fue posible enviar ahora." },
  "Enviar ao prontuário": { es: "Enviar a la historia clínica" },
  "Enviando ao prontuário…": { es: "Enviando a la historia clínica…" },
  "No prontuário": { es: "En la historia clínica" },
  "por {nome} · {data}": { es: "por {nome} · {data}" },
  "já estava lá · conferido por {nome} · {data}": { es: "ya estaba allí · confirmado por {nome} · {data}" },
  "Enviado ao prontuário por {nome} em {data}": { es: "Enviado a la historia clínica por {nome} el {data}" },
  "Enviado ao prontuário em {data}": { es: "Enviado a la historia clínica el {data}" },
  "Já estava no prontuário (conferido por {nome} em {data})": { es: "Ya estaba en la historia clínica (confirmado por {nome} el {data})" },
  "Peça ao paciente um PDF ou foto comum": { es: "Pida al paciente un PDF o una foto común" },
  "Arquivo maior que 10 MB: peça ao paciente um arquivo menor": { es: "Archivo de más de 10 MB: pida al paciente un archivo más pequeño" },
  "O arquivo não chegou inteiro ao CRM. Peça ao paciente para enviar de novo.": {
    es: "El archivo no llegó completo al CRM. Pida al paciente que lo envíe de nuevo.",
  },
  "Exame enviado ao prontuário.": { es: "Examen enviado a la historia clínica." },
  "Este exame já estava no prontuário.": { es: "Este examen ya estaba en la historia clínica." },
  // O fio do Inbox acompanha a última mensagem (porte do original #3209).
  "Mensagens da conversa": { es: "Mensajes de la conversación" },
  "Novas mensagens · Ir para o fim": { es: "Mensajes nuevos · Ir al final" },
  // Configurações › Etiquetas: contato interno (#2353 do original).
  "Etiquetas de contato interno": { es: "Etiquetas de contacto interno" },
  "Para equipe, sócio, família ou fornecedor. O contato com uma destas etiquetas não vira card no funil e não recebe mensagens automáticas da IA nem dos acompanhamentos. A conversa continua normal na tela de Conversas, e a equipe responde por lá como sempre. Uma etiqueta por linha.": {
    es: "Para equipo, socio, familia o proveedor. El contacto con una de estas etiquetas no se convierte en tarjeta en el embudo y no recibe mensajes automáticos de la IA ni de los seguimientos. La conversación sigue normal en la pantalla de Conversaciones, y el equipo responde allí como siempre. Una etiqueta por línea.",
  },
  "Em branco, nenhum contato é interno, como antes.": { es: "En blanco, ningún contacto es interno, como antes." },
  "Lista salva.": { es: "Lista guardada." },
  "Confira a lista: alguma etiqueta passou do tamanho ou do limite.": {
    es: "Revisa la lista: alguna etiqueta superó el tamaño o el límite.",
  },
  "Só um gerente ou administrador pode mudar esta lista.": {
    es: "Solo un gerente o administrador puede cambiar esta lista.",
  },
  "Não consegui salvar agora.": { es: "No pude guardar ahora." },
  // Agenda: modal simples de marcação e aba de bloqueio.
  "Marque um atendimento ou bloqueie um horário da agenda.": { es: "Agende una atención o bloquee un horario de la agenda." },
  "A partir de": { es: "A partir del" },
  "Até o dia": { es: "Hasta el día" },
  "Dia inteiro": { es: "Día completo" },
  "Horário inicial": { es: "Horario inicial" },
  "Horário final": { es: "Horario final" },
  "Comentário": { es: "Comentario" },
  "Ex.: reunião, curso, almoço": { es: "Ej.: reunión, curso, almuerzo" },
  "O último dia precisa ser depois do primeiro.": { es: "El último día debe ser posterior al primero." },
  "O horário bloqueado deixa de ser oferecido, pela tela e pela IA. O que já estava marcado continua marcado.": { es: "El horario bloqueado deja de ofrecerse, en la pantalla y por la IA. Lo que ya estaba agendado sigue agendado." },
  "Salvar bloqueio": { es: "Guardar bloqueo" },
  "Esse bloqueio já existia.": { es: "Ese bloqueo ya existía." },
  "Bloqueios ativos": { es: "Bloqueos activos" },
  "Nenhum bloqueio daqui para a frente.": { es: "Ningún bloqueo de aquí en adelante." },
  "Escolha o profissional e o procedimento para ver os horários livres.": { es: "Elija el profesional y el procedimiento para ver los horarios libres." },
  "Bloquear horário": { es: "Bloquear horario" },
  "Escolha o profissional": { es: "Elija el profesional" },
  "Escolha o procedimento": { es: "Elija el procedimiento" },
  "Escolha antes o profissional": { es: "Elija antes el profesional" },
  // Agenda: nome completo do paciente, que o prontuário pede para abrir o atendimento.
  "Nome completo do paciente": { es: "Nombre completo del paciente" },
  "Vai para o cadastro do paciente. Confira nome e sobrenome.": { es: "Va al registro del paciente. Revise nombre y apellido." },
  "Escreva nome e sobrenome.": { es: "Escriba nombre y apellido." },
  "Complete o nome do paciente para marcar.": { es: "Complete el nombre del paciente para agendar." },
  "Escolha o paciente para marcar uma consulta.": { es: "Elija el paciente para agendar una consulta." },
  "Exige paciente": { es: "Exige paciente" },
  "Desligue para reuniões internas.": { es: "Desactívelo para reuniones internas." },
  "marca sem paciente": { es: "agenda sin paciente" },
  "Falta o nome completo": { es: "Falta el nombre completo" },
  "falta o nome completo": { es: "falta el nombre completo" },
  // A2 (pacote 2 de design): situação e conflito no próprio bloco da grade.
  "Conflito de horário": { es: "Conflicto de horario" },
  "conflito de horário": { es: "conflicto de horario" },
  "1 paciente em horário bloqueado, remarque.": { es: "1 paciente en horario bloqueado, reprograma." },
  "{n} pacientes em horário bloqueado, remarque.": { es: "{n} pacientes en horario bloqueado, reprograma." },
  "Ver {paciente}": { es: "Ver a {paciente}" },
  "Ver o compromisso": { es: "Ver la cita" },
  // A10: quem pediu para não receber mensagens não recebe o lembrete.
  "Sem lembrete": { es: "Sin recordatorio" },
  "sem lembrete": { es: "sin recordatorio" },
  "O paciente": { es: "El paciente" },
  "Sem o nome completo no cadastro, o prontuário não abre o atendimento.": { es: "Sin el nombre completo en el registro, la historia clínica no abre la atención." },
  "Salvar nome": { es: "Guardar nombre" },
  "Nome completo salvo.": { es: "Nombre completo guardado." },
  "Mais opções": { es: "Más opciones" },
  "Endereço inválido. Confira antes de marcar.": { es: "Dirección inválida. Revísela antes de agendar." },
  "Data": { es: "Fecha" },
  "Uma agenda conectada não está atualizando. Os horários dela seguem bloqueados por precaução.": { es: "Una agenda conectada no se está actualizando. Sus horarios siguen bloqueados por precaución." },
  "Nenhum horário livre neste dia.": { es: "Ningún horario libre en este día." },
  "Escolha profissional, procedimento, dia e horário.": { es: "Elija profesional, procedimiento, día y horario." },
  "Marcando…": { es: "Agendando…" },
  // Auditoria de 16/11, lote L1 da Agenda.
  "Escolha como foi marcada: Mensagem ou Ligação.": { es: "Elija cómo se agendó: Mensaje o Llamada." },
  "Bloqueie no máximo 62 dias de cada vez. Para um período maior, salve em partes.": {
    es: "Bloquee como máximo 62 días cada vez. Para un período mayor, guarde por partes.",
  },
  "A grade mostra os horários de outro profissional ou procedimento. Use Remarcar neste compromisso.": {
    es: "La grilla muestra los horarios de otro profesional o procedimiento. Use Reprogramar en esta cita.",
  },
  // Auditoria de 17/11, lote 12: a recusa do arraste traduzida.
  "Não dá para remarcar para esse horário — {razao}.": { es: "No se puede reprogramar para ese horario — {razao}." },
  // A borda de baixo do card (porte de melgarafael/DeskcommCRM#5082): mudar só o tempo.
  "Arraste para mudar a duração": { es: "Arrastra para cambiar la duración" },
  "Mudar a duração de": { es: "Cambiar la duración de" },
  "Se a agenda estiver ligada ao Google Agenda, quem foi convidado pode receber um e-mail de atualização do Google.": {
    es: "Si la agenda está conectada a Google Calendar, los invitados pueden recibir un correo de actualización de Google.",
  },
  "Alterar duração": { es: "Cambiar duración" },
  "o compromisso": { es: "la cita" },
  "Duração alterada.": { es: "Duración cambiada." },
  "A duração de {nome} não foi alterada — {motivo}.": { es: "No se cambió la duración de {nome}: {motivo}." },
  "não consegui salvar agora": { es: "no pude guardar ahora" },
  "Este compromisso foi alterado por outra pessoa enquanto você ajustava — agora vai de {inicio} a {fim}. Ajuste de novo se ainda precisar.": {
    es: "Otra persona cambió esta cita mientras la ajustabas: ahora va de {inicio} a {fim}. Ajústala de nuevo si todavía lo necesitas.",
  },
  "Este compromisso foi alterado por outra pessoa enquanto você ajustava. Confira o horário atual dele antes de ajustar de novo.": {
    es: "Otra persona cambió esta cita mientras la ajustabas. Revisa su horario actual antes de ajustarla de nuevo.",
  },
  "Entendi": { es: "Entendido" },
  "Paciente": { es: "Paciente" },
  "Buscar pelo nome ou telefone": { es: "Buscar por nombre o teléfono" },
  // Configurações › Conversões (migration 0391): aviso de agendamento.
  "Etapas que querem dizer sinal pago": { es: "Etapas que significan seña pagada" },
  "Quando um negócio entra numa etapa marcada aqui, o sistema avisa as plataformas em que o sinal pago estiver ligado. Uma vez por negócio; sair da etapa depois não manda nada. O nome da etapa nunca sai.": { es: "Cuando un negocio entra en una etapa marcada aquí, el sistema avisa a las plataformas en las que la seña pagada esté activada. Una vez por negocio; salir de la etapa después no envía nada. El nombre de la etapa nunca sale." },
  "Nenhuma etapa de funil cadastrada.": { es: "No hay ninguna etapa de embudo registrada." },
  "Salvar etapas": { es: "Guardar etapas" },
  "Avisar a Meta quando o sinal for pago": { es: "Avisar a Meta cuando se pague la seña" },
  "Vai sem valor, como CompleteRegistration (ou InitiateCheckout quando o paciente veio do anúncio para o WhatsApp). Só sai para as etapas marcadas acima.": { es: "Se envía sin valor, como CompleteRegistration (o InitiateCheckout cuando el paciente vino del anuncio a WhatsApp). Solo sale para las etapas marcadas arriba." },
  "ID da ação de conversão do sinal pago": { es: "ID de la acción de conversión de la seña pagada" },
  "Outra ação de conversão, também do tipo importação, só para o sinal pago. Obrigatória se o sinal pago estiver ligado.": { es: "Otra acción de conversión, también del tipo importación, solo para la seña pagada. Obligatoria si la seña pagada está activada." },
  "Avisar o Google Ads quando o sinal for pago": { es: "Avisar a Google Ads cuando se pague la seña" },
  "Vai para a ação de conversão do sinal pago, sem valor. Só sai para as etapas marcadas acima.": { es: "Va a la acción de conversión de la seña pagada, sin valor. Solo sale para las etapas marcadas arriba." },
  "Quando um paciente agenda, e quando ele paga o sinal, o sistema pode avisar a Meta e o Google Ads. É esse retorno que ensina o anúncio a procurar mais gente parecida com quem agendou e fechou. Cada aviso vem desligado: só sai depois que você ligar abaixo.": { es: "Cuando un paciente agenda, y cuando paga la seña, el sistema puede avisar a Meta y a Google Ads. Es ese retorno lo que enseña al anuncio a buscar más personas parecidas a quienes agendaron y cerraron. Cada aviso viene desactivado: solo sale después de que lo active abajo." },
  "Que o sinal foi pago, e a hora em que o negócio entrou na etapa marcada. Sem valor.": { es: "Que la seña fue pagada, y la hora en que el negocio entró en la etapa marcada. Sin valor." },
  "Últimos avisos": { es: "Últimos avisos" },
  "O que sai e o que nunca sai": { es: "Lo que sale y lo que nunca sale" },
  "Nenhum aviso ainda. Ou o envio está desligado, ou nenhum paciente que se encaixa agendou ou pagou o sinal desde que foi ligado.": { es: "Ningún aviso todavía. O el envío está desactivado, o ningún paciente que encaje agendó o pagó la seña desde que se activó." },
  "Evento": { es: "Evento" },
  "Agendou": { es: "Agendó" },
  "Sinal pago": { es: "Seña pagada" },
  "Só pacientes que vieram de anúncio": { es: "Solo pacientes que llegaron por un anuncio" },
  "Ligado (o padrão): só sai o agendamento de quem chegou por um anúncio daquela plataforma. Desligado: todo agendamento com telefone sai para as plataformas ligadas abaixo.": { es: "Activado (por defecto): solo sale la cita de quien llegó por un anuncio de esa plataforma. Desactivado: toda cita con teléfono sale hacia las plataformas activadas abajo." },
  "Identificador do conjunto de dados (pixel)": { es: "Identificador del conjunto de datos (píxel)" },
  "Só números. Fica no Gerenciador de Eventos, na fonte de dados que recebe as conversões.": { es: "Solo números. Está en el Administrador de eventos, en la fuente de datos que recibe las conversiones." },
  "Token de acesso da API de Conversões": { es: "Token de acceso de la API de Conversiones" },
  "Enquanto preenchido, os agendamentos vão marcados como teste e não contam para a otimização. Apague quando terminar de conferir.": { es: "Mientras esté completo, las citas se envían marcadas como prueba y no cuentan para la optimización. Bórrelo cuando termine de verificar." },
  "Avisar a Meta quando um paciente agendar": { es: "Avisar a Meta cuando un paciente agende" },
  "Ao desligar, o envio para na hora, inclusive o que estava esperando nova tentativa, e a credencial continua gravada.": { es: "Al desactivar, el envío se detiene en el acto, incluso lo que esperaba un nuevo intento, y la credencial sigue guardada." },
  "Salvar Meta": { es: "Guardar Meta" },
  "Vai como conversão aprimorada para leads: o Google casa pelo telefone criptografado. A ação de conversão precisa ser do tipo importação.": { es: "Se envía como conversión mejorada para clientes potenciales: Google hace la coincidencia por el teléfono cifrado. La acción de conversión debe ser del tipo importación." },
  "ID do cliente do Google Ads": { es: "ID de cliente de Google Ads" },
  "O número da conta, no canto de cima do Google Ads.": { es: "El número de la cuenta, en la esquina superior de Google Ads." },
  "ID da conta administradora (opcional)": { es: "ID de la cuenta de administrador (opcional)" },
  "Só se o acesso à conta for por uma conta administradora (MCC).": { es: "Solo si el acceso a la cuenta es a través de una cuenta de administrador (MCC)." },
  "ID da ação de conversão": { es: "ID de la acción de conversión" },
  "Só números. Em Metas › Conversões, abra a ação e copie o id do endereço (ctId).": { es: "Solo números. En Objetivos › Conversiones, abra la acción y copie el id de la dirección (ctId)." },
  "ID do cliente OAuth": { es: "ID de cliente OAuth" },
  "Do projeto no Google Cloud que tem a API do Google Ads ligada.": { es: "Del proyecto de Google Cloud que tiene activada la API de Google Ads." },
  "Chave secreta do cliente OAuth": { es: "Secreto de cliente OAuth" },
  "Guardada criptografada.": { es: "Se guarda cifrada." },
  "Token de atualização (refresh token)": { es: "Token de actualización (refresh token)" },
  "Gerado com o mesmo cliente OAuth, com o escopo do Google Ads. Guardado criptografado.": { es: "Generado con el mismo cliente OAuth, con el alcance de Google Ads. Se guarda cifrado." },
  "Token de desenvolvedor (opcional)": { es: "Token de desarrollador (opcional)" },
  "Pode deixar em branco: o Google não exige mais este token desde setembro de 2026. Só preencha se a sua conta ainda pedir. Guardado criptografado.": { es: "Puede dejarlo en blanco: Google ya no exige este token desde septiembre de 2026. Complételo solo si su cuenta todavía lo pide. Se guarda cifrado." },
  "Avisar o Google Ads quando um paciente agendar": { es: "Avisar a Google Ads cuando un paciente agende" },
  "Salvar Google Ads": { es: "Guardar Google Ads" },
  "O que sai": { es: "Lo que sale" },
  "Que houve um agendamento, e a hora em que ele foi feito.": { es: "Que hubo una cita, y la hora en que se agendó." },
  "O telefone do paciente (e o e-mail, se houver), embaralhado de forma irreversível (SHA-256).": { es: "El teléfono del paciente (y el correo, si lo hay), cifrado de forma irreversible (SHA-256)." },
  "Um código do evento que não dá para desfazer, para a plataforma não contar duas vezes.": { es: "Un código del evento que no se puede revertir, para que la plataforma no cuente dos veces." },
  "O identificador do clique no anúncio, quando o contato tiver.": { es: "El identificador del clic en el anuncio, cuando el contacto lo tenga." },
  "O que nunca sai": { es: "Lo que nunca sale" },
  "Nome, procedimento, tipo de consulta, profissional, observações, etapa do funil, valor ou qualquer dado de saúde.": { es: "Nombre, procedimiento, tipo de consulta, profesional, observaciones, etapa del embudo, valor o cualquier dato de salud." },
  "Nada de quem está bloqueado, marcado como sempre atendimento humano, oculto ou anonimizado.": { es: "Nada de quien está bloqueado, marcado como siempre atención humana, oculto o anonimizado." },
  "Nada quando o agendamento é cancelado depois: o que já saiu fica, e nada novo é enviado.": { es: "Nada cuando la cita se cancela después: lo que ya salió queda, y no se envía nada nuevo." },
  "Modo de teste da Meta ligado: os agendamentos vão marcados como teste e não contam para a otimização.": { es: "Modo de prueba de Meta activado: las citas se envían marcadas como prueba y no cuentan para la optimización." },
  "Limite conhecido: o identificador do clique só existe para quem chegou por anúncio clique-para-WhatsApp, e só sai para a Meta com o ID da Página preenchido acima. Sem ele, a plataforma tenta casar só pelo telefone criptografado, e parte dos agendamentos pode não ser atribuída ao anúncio.": { es: "Límite conocido: el identificador del clic solo existe para quien llegó por un anuncio de clic a WhatsApp, y solo sale hacia Meta con el ID de la Página completado arriba. Sin él, la plataforma intenta la coincidencia solo por el teléfono cifrado, y parte de las citas puede no atribuirse al anuncio." },
  "Página do anúncio clique-para-WhatsApp": { es: "Página del anuncio de clic a WhatsApp" },
  "Para ligar o agendamento ao clique no anúncio, a Meta exige o ID da Página do Facebook junto. Sem ele, o agendamento sai só com o telefone criptografado, e a Meta pode não atribuí-lo ao anúncio.": { es: "Para vincular la cita al clic en el anuncio, Meta exige el ID de la Página de Facebook junto. Sin él, la cita sale solo con el teléfono cifrado, y Meta puede no atribuirla al anuncio." },
  "ID da Página do Facebook": { es: "ID de la Página de Facebook" },
  "Só números. Na Página, em Sobre › Transparência da Página, ou no Gerenciador de Anúncios, na identidade do anúncio.": { es: "Solo números. En la Página, en Información › Transparencia de la página, o en el Administrador de anuncios, en la identidad del anuncio." },
  "ID da conta do WhatsApp Business (opcional)": { es: "ID de la cuenta de WhatsApp Business (opcional)" },
  "Só para quem usa a API oficial e não tem Página a informar. Com a Página preenchida, este campo não é usado.": { es: "Solo para quien usa la API oficial y no tiene Página que informar. Con la Página completada, este campo no se usa." },
  "Salvar Página": { es: "Guardar Página" },
  "enviados com sucesso": { es: "enviados con éxito" },
  "Plataforma": { es: "Plataforma" },
  "Confira a conexão da plataforma em Configurações › Conversões.": { es: "Revise la conexión de la plataforma en Configuración › Conversiones." },
  "Abrir Conversões": { es: "Abrir Conversiones" },
  "O aviso de agendamento para a plataforma de anúncio não está saindo": { es: "El aviso de cita a la plataforma de anuncios no está saliendo" },
  "Avisar a Meta e o Google Ads quando um paciente agenda (desligado até você ligar).": { es: "Avisar a Meta y a Google Ads cuando un paciente agenda (desactivado hasta que lo active)." },
  "A plataforma não respondeu. O sistema tenta de novo sozinho, com espera crescente.": { es: "La plataforma no respondió. El sistema lo intenta de nuevo solo, con espera creciente." },
  "A plataforma recusou. Confira o identificador, o token e a ação de conversão no formulário acima.": { es: "La plataforma rechazó. Revise el identificador, el token y la acción de conversión en el formulario de arriba." },
  "A plataforma não respondeu depois de várias tentativas. Confira a conexão.": { es: "La plataforma no respondió después de varios intentos. Revise la conexión." },
  "O agendamento foi cancelado antes do envio. Nada foi enviado.": { es: "La cita se canceló antes del envío. No se envió nada." },
  "O paciente não veio de anúncio desta plataforma. Nada foi enviado.": { es: "El paciente no llegó por un anuncio de esta plataforma. No se envió nada." },
  "Nenhuma conta conectada para esta plataforma. Nada foi enviado.": { es: "Ninguna cuenta conectada para esta plataforma. No se envió nada." },
  "O envio estava desligado. Nada foi enviado.": { es: "El envío estaba desactivado. No se envió nada." },
  "Falta algum dado da conexão. Complete o formulário acima.": { es: "Falta algún dato de la conexión. Complete el formulario de arriba." },
  "Esta instalação está sem a chave mestra de criptografia. Quem instalou o sistema precisa configurá-la; refazer o cadastro não resolve.": { es: "Esta instalación no tiene la clave maestra de cifrado. Quien instaló el sistema debe configurarla; rehacer el registro no lo resuelve." },
  "O contato está bloqueado. Nada foi enviado.": { es: "El contacto está bloqueado. No se envió nada." },
  "O contato está marcado como sempre atendimento humano. Nada foi enviado.": { es: "El contacto está marcado como siempre atención humana. No se envió nada." },
  "O contato está oculto. Nada foi enviado.": { es: "El contacto está oculto. No se envió nada." },
  "O contato foi anonimizado. Nada foi enviado.": { es: "El contacto fue anonimizado. No se envió nada." },
  "O contato foi juntado a outro. Nada foi enviado.": { es: "El contacto se unió a otro. No se envió nada." },
  "Enviado": { es: "Enviado" },
  "Enviando": { es: "Enviando" },
  "Aguardando nova tentativa": { es: "Esperando un nuevo intento" },
  "Não enviado": { es: "No enviado" },
  "igual ao mês anterior": { es: "igual al mes anterior" },
  "a mais que o mês anterior": { es: "más que el mes anterior" },
  "a menos que o mês anterior": { es: "menos que el mes anterior" },
  "há {{n}} min": { es: "hace {{n}} min" },
  "há {{n}} h": { es: "hace {{n}} h" },
  "há {{n}} dias": { es: "hace {{n}} días" },
  "Indicadores da clínica": { es: "Indicadores de la clínica" },
  "Esperando resposta": { es: "Esperando respuesta" },
  "agora, a clínica toda": { es: "ahora, toda la clínica" },
  "sem responsável": { es: "sin responsable" },
  "a mais antiga": { es: "la más antigua" },
  "Consultas hoje": { es: "Citas hoy" },
  "todos os profissionais": { es: "todos los profesionales" },
  "nesta semana": { es: "esta semana" },
  "realizadas": { es: "realizadas" },
  "faltas": { es: "ausencias" },
  "IA resolveu sozinha": { es: "La IA resolvió sola" },
  "das conversas novas, 30 dias": { es: "de las conversaciones nuevas, 30 días" },
  "Leads novos": { es: "Leads nuevos" },
  "neste mês": { es: "este mes" },
  "neste mês, todos os funis": { es: "este mes, todos los embudos" },
  "Agenda por profissional nesta semana": { es: "Agenda por profesional esta semana" },
  "Profissional": { es: "Profesional" },
  "Horas marcadas": { es: "Horas agendadas" },
  "Sem profissional": { es: "Sin profesional" },
  "Como a clínica está indo: agenda, atendimento e vendas. Só gerente e admin veem.": { es: "Cómo va la clínica: agenda, atención y ventas. Solo gerente y admin lo ven." },
  "Agenda por profissional · semana": { es: "Agenda por profesional · semana" },
  "Agenda por unidade · semana": { es: "Agenda por unidad · semana" },
  "O que é seu, mais os avisos da clínica que ninguém assumiu.": { es: "Lo que es tuyo, más los avisos de la clínica que nadie asumió." },
  "Só o que é seu: suas conversas, sua agenda, suas tarefas e os seus avisos.": { es: "Solo lo que es tuyo: tus conversaciones, tu agenda, tus tareas y tus avisos." },
  "Meus avisos": { es: "Mis avisos" },
  "O que impede o CRM de funcionar direito.": { es: "Lo que impide que el CRM funcione bien." },
  "esperando por você": { es: "esperando por ti" },
  "Ninguém esperando resposta sua.": { es: "Nadie espera respuesta tuya." },
  "compromissos hoje": { es: "citas hoy" },
  "compromisso hoje": { es: "cita hoy" },
  "Nenhum compromisso na clínica hoje.": { es: "No hay citas en la clínica hoy." },
  "Agenda de hoje da clínica": { es: "Agenda de hoy de la clínica" },
  "Nenhum compromisso seu hoje.": { es: "No tienes citas hoy." },
  "para hoje ou atrasadas": { es: "para hoy o atrasadas" },
  "para hoje ou atrasada": { es: "para hoy o atrasada" },
  "Nenhuma tarefa sua para hoje.": { es: "No tienes tareas para hoy." },
  "pedem a sua atenção": { es: "piden tu atención" },
  "pede a sua atenção": { es: "pide tu atención" },
  "Nenhum aviso para você.": { es: "Ningún aviso para ti." },
  "para resolver": { es: "por resolver" },
  "Tudo configurado.": { es: "Todo configurado." },
  "ninguém assumiu": { es: "nadie lo asumió" },
  "da clínica": { es: "de la clínica" },
  "Mostrar só quando:": { es: "Mostrar solo cuando:" },
  "A IA pode ler este campo": { es: "La IA puede leer este campo" },
  "(desligado, o valor fica só no card e o assistente de IA não o recebe)": {
    es: "(desactivado, el valor queda solo en la tarjeta y el asistente de IA no lo recibe)",
  },
  "Campo da condição": { es: "Campo de la condición" },
  "Sempre mostrar": { es: "Mostrar siempre" },
  "Operador da condição": { es: "Operador de la condición" },
  "é igual a": { es: "es igual a" },
  "é maior que": { es: "es mayor que" },
  "Valor da condição": { es: "Valor de la condición" },
  "Escondido, o campo não aparece no formulário, e o valor já gravado continua no registro.": { es: "Oculto, el campo no aparece en el formulario y el valor ya guardado se mantiene en el registro." },
  "Destinatário": { es: "Destinatario" },
  "Escolha quem recebe": { es: "Elige quién recibe" },
  "E-mail do contato": { es: "Correo del contacto" },
  "E-mail do responsável do negócio": { es: "Correo del responsable del negocio" },
  "Endereço fixo": { es: "Dirección fija" },
  "Seu horário com {{nome}}": { es: "Tu cita con {{nome}}" },
  "Endereço de e-mail": { es: "Dirección de correo" },
  "Um endereço fixo recebe todos os envios desta regra.": { es: "Una dirección fija recibe todos los envíos de esta regla." },
  "Corpo do e-mail": { es: "Cuerpo del correo" },
  "Formato do corpo": { es: "Formato del cuerpo" },
  "Texto simples": { es: "Texto plano" },
  "HTML simples": { es: "HTML simple" },
  "O envio usa o serviço de e-mail desta instalação (Resend). Sem ele configurado, a regra registra a recusa e nada é enviado. Cada regra envia no máximo 50 e-mails por hora.": { es: "El envío usa el servicio de correo de esta instalación (Resend). Sin él configurado, la regla registra el rechazo y no se envía nada. Cada regla envía como máximo 50 correos por hora." },
  "Enviar e-mail": { es: "Enviar correo" },
  "Assunto": { es: "Asunto" },
  "O contato não tem e-mail cadastrado, então não havia endereço para onde enviar.": { es: "El contacto no tiene correo registrado, así que no había dirección a la que enviar." },
  "O negócio não tem responsável com e-mail cadastrado, então não havia endereço para onde enviar. Escolha outro destinatário na automação.": { es: "El negocio no tiene responsable con correo registrado, así que no había dirección a la que enviar. Elige otro destinatario en la automatización." },
  "O responsável do negócio não faz mais parte da equipe, então o e-mail não foi enviado. Troque o responsável do negócio ou escolha outro destinatário na automação.": { es: "El responsable del negocio ya no forma parte del equipo, así que el correo no se envió. Cambia el responsable del negocio o elige otro destinatario en la automatización." },
  "Nenhum serviço de e-mail está configurado nesta instalação, então nada foi enviado. Peça a quem administra o servidor para configurar o envio de e-mail.": { es: "No hay ningún servicio de correo configurado en esta instalación, así que no se envió nada. Pide a quien administra el servidor que configure el envío de correo." },
  "O serviço de e-mail recusou a mensagem. O detalhe técnico abaixo traz o motivo que o provedor devolveu.": { es: "El servicio de correo rechazó el mensaje. El detalle técnico de abajo trae el motivo que devolvió el proveedor." },
  "O limite de e-mails por hora desta regra (ou da empresa) foi atingido. Os próximos voltam a sair na hora seguinte.": { es: "Se alcanzó el límite de correos por hora de esta regla (o de la empresa). Los siguientes vuelven a salir en la hora siguiente." },
  "O domínio do remetente não está verificado na Resend. Verifique o domínio na conta Resend e tente de novo.": { es: "El dominio del remitente no está verificado en Resend. Verifica el dominio en la cuenta Resend e inténtalo de nuevo." },
  "Informe o endereço de e-mail que recebe os envios desta regra.": { es: "Indica la dirección de correo que recibe los envíos de esta regla." },
  "Quando um contato ganhar um telefone": { es: "Cuando un contacto reciba un teléfono" },
  "Nome interno da conexão": { es: "Nombre interno de la conexión" },
  "Nome interno": { es: "Nombre interno" },
  "Nome interno atualizado.": { es: "Nombre interno actualizado." },
  "Não foi possível salvar o nome.": { es: "No se pudo guardar el nombre." },
  "Só a sua equipe vê este nome. O nome público no provedor não muda.": { es: "Solo tu equipo ve este nombre. El nombre público en el proveedor no cambia." },
  "Ex.: WA | Fixo 7906": { es: "Ej.: WA | Fijo 7906" },
  "Informe um nome interno com até 80 caracteres.": { es: "Indica un nombre interno de hasta 80 caracteres." },
  "Resultados no CRM e Financeiro": { es: "Resultados en CRM y Finanzas" },
  "Contatos e vendas por campanha": { es: "Contactos y ventas por campaña" },
  "Contatos criados no período pelo anúncio identificado; vendas vinculadas no mesmo período e recebimento líquido até agora.": { es: "Contactos creados en el período por el anuncio identificado; ventas vinculadas en el mismo período y cobros netos hasta ahora." },
  "contatos atribuídos estão vinculados ao Financeiro; os totais de vendas são parciais.": { es: "contactos atribuidos están vinculados a Finanzas; los totales de ventas son parciales." },
  "Financeiro não configurado: os valores de venda não estão disponíveis.": { es: "Finanzas no configuradas: los valores de venta no están disponibles." },
  "Financeiro indisponível: os valores de venda não estão disponíveis.": { es: "Finanzas no disponibles: los valores de venta no están disponibles." },
  "Contatos atribuídos": { es: "Contactos atribuidos" },
  "Vendas no Financeiro": { es: "Ventas en Finanzas" },
  "Valor vendido": { es: "Valor vendido" },
  "Recebido até agora": { es: "Cobrado hasta ahora" },
  "Nenhum contato com campanha identificada neste período.": { es: "Ningún contacto con campaña identificada en este período." },
  "Sem campanha identificada": { es: "Sin campaña identificada" },
  "Não somamos esses contatos a uma campanha pelo nome do anúncio.": { es: "No asignamos estos contactos a una campaña por el nombre del anuncio." },
  "Consultando contatos e vendas…": { es: "Consultando contactos y ventas…" },
  "Ver contatos e vendas por campanha": { es: "Ver contactos y ventas por campaña" },
  "Não foi possível consultar os resultados do CRM. Tente novamente.": { es: "No se pudieron consultar los resultados del CRM. Inténtelo de nuevo." },
  "Financeiro do contato": { es: "Finanzas del contacto" },
  "Propostas, vendas e pagamentos": { es: "Propuestas, ventas y pagos" },
  "Consultando o financeiro…": { es: "Consultando las finanzas…" },
  "Não foi possível consultar o financeiro. Use Atualizar para tentar novamente.": { es: "No se pudo consultar el sistema financiero. Use Actualizar para volver a intentarlo." },
  "A ligação com o financeiro não está configurada nesta instalação. Quem liga é quem cuida do servidor.": { es: "La conexión con el financiero no está configurada en esta instalación. La activa quien administra el servidor." },
  Vencida: { es: "Vencida" },
  "vale até": { es: "válida hasta" },
  "Vendida em": { es: "Vendida el" },
  "Abrir no financeiro": { es: "Abrir en el sistema financiero" },
  "Propostas, vendas e pagamentos são registrados no financeiro, com as permissões de cada usuário.": { es: "Las propuestas, ventas y pagos se registran en el sistema financiero con los permisos de cada usuario." },
  "Este contato ainda não está vinculado a um paciente do financeiro. Abra o financeiro para conferir e vincular o cadastro.": { es: "Este contacto aún no está vinculado a un paciente del sistema financiero. Ábralo para revisar y vincular el registro." },
  "Nenhuma proposta registrada.": { es: "No hay propuestas registradas." },
  "Vendas e pagamentos": { es: "Ventas y pagos" },
  "Nenhuma venda registrada.": { es: "No hay ventas registradas." },
  "Sinais": { es: "Señas" },
  "Nenhum sinal registrado.": { es: "No hay señas registradas." },
  "O sinal entra no faturamento no dia em que o paciente paga; a venda que usa o sinal entra só pelo restante.": { es: "La seña entra en la facturación el día en que el paciente paga; la venta que usa la seña entra solo por el resto." },
  "Usado numa venda": { es: "Usada en una venta" },
  "Retido (paciente faltou)": { es: "Retenida (el paciente faltó)" },
  "Estornado": { es: "Reembolsada" },
  "Mostrando até 100 propostas e 100 vendas recentes. Consulte o histórico completo no financeiro.": { es: "Se muestran hasta 100 propuestas y 100 ventas recientes. Consulte el historial completo en el sistema financiero." },
  "Consultado em": { es: "Consultado el" },
  "Atualize após registrar alterações no financeiro.": { es: "Actualice después de registrar cambios en el sistema financiero." },
  "Total": { es: "Total" },
  "A receber": { es: "Por cobrar" },
  "Quitada": { es: "Pagada" },
  "Atrasada": { es: "Vencida" },
  "Recusada": { es: "Rechazada" },
  "Expirada": { es: "Vencida" },
  "Financeiro": { es: "Finanzas" },

  // Responsável da tarefa (app/app/tasks).
  "Ninguém": { es: "Nadie" },
  "Fora da equipe": { es: "Fuera del equipo" },
  "O responsável escolhido não faz parte da equipe.": { es: "El responsable elegido no forma parte del equipo." },
  // Início claro (spec 2026-11-11-inicio-claro): Meu dia, Visão da clínica e Gestão.
  "O que precisa de você hoje, mais o que ninguém assumiu na clínica.": { es: "Lo que te necesita hoy, más lo que nadie asumió en la clínica." },
  "O que precisa de você hoje: conversas, agenda, tarefas e avisos.": { es: "Lo que te necesita hoy: conversaciones, agenda, tareas y avisos." },
  "Ninguém esperando resposta.": { es: "Nadie esperando respuesta." },
  "esperando há até {{n}} dias": { es: "esperando desde hace hasta {{n}} días" },
  "com você ou sem responsável, há até {{n}} dias": { es: "contigo o sin responsable, desde hace hasta {{n}} días" },
  "Com você": { es: "Contigo" },
  "Conversas antigas sem resposta (mais de {{n}} dias)": { es: "Conversaciones antiguas sin respuesta (más de {{n}} días)" },
  "Avisos, separados por assunto": { es: "Avisos, separados por asunto" },
  "Outros avisos do sistema": { es: "Otros avisos del sistema" },
  "Atendimentos parados, esperando decisão": { es: "Atenciones detenidas, esperando una decisión" },
  "Equipe prometeu retorno e não voltou": { es: "El equipo prometió responder y no volvió" },
  "Consultas sem resultado marcado (veio ou faltou)": { es: "Consultas sin resultado marcado (vino o faltó)" },
  "Conversas que precisam de uma pessoa": { es: "Conversaciones que necesitan a una persona" },
  "Mensagens de acompanhamento que pararam": { es: "Mensajes de seguimiento que se detuvieron" },
  "Ver tarefas": { es: "Ver tareas" },
  "Para arrumar": { es: "Para arreglar" },
  "O que arrumar, por tipo": { es: "Qué arreglar, por tipo" },
  "e mais {{n}}": { es: "y {{n}} más" },
  "WhatsApp fora do ar": { es: "WhatsApp fuera de línea" },
  "Atendimentos sem responsável na agenda": { es: "Atenciones sin responsable en la agenda" },
  "Convites vencidos": { es: "Invitaciones vencidas" },
  "Agentes de IA em rascunho": { es: "Agentes de IA en borrador" },
  "WhatsApp fora": { es: "WhatsApp caído" },
  "Agenda sem responsável": { es: "Agenda sin responsable" },
  "Agentes em rascunho": { es: "Agentes en borrador" },
  "{{n}}% do limite do mês": { es: "{{n}}% del límite del mes" },
  "na hora": { es: "al instante" },
  "em até {{n}} min": { es: "en hasta {{n}} min" },
  "em até {{n}}": { es: "en hasta {{n}}" },
  "Agenda por unidade nesta semana": { es: "Agenda por unidad esta semana" },
  "Atendidas pela equipe": { es: "Atendidas por el equipo" },
  "Resolvidas pela IA sozinha": { es: "Resueltas por la IA sola" },
  "De cada 10 conversas novas, a equipe atendeu {{equipe}}, a IA resolveu {{ia}} sozinha e {{semResposta}} ficaram sem resposta.": { es: "De cada 10 conversaciones nuevas, el equipo atendió {{equipe}}, la IA resolvió {{ia}} sola y {{semResposta}} quedaron sin respuesta." },
  "De cada 10 conversas novas, a equipe atendeu {{equipe}}, a IA resolveu {{ia}} sozinha e 1 ficou sem resposta.": {
    es: "De cada 10 conversaciones nuevas, el equipo atendió {{equipe}}, la IA resolvió {{ia}} sola y 1 quedó sin respuesta.",
  },
  "De cada 10 conversas novas, a equipe atendeu {{equipe}}, a IA resolveu {{ia}} sozinha e menos de 1 ficou sem resposta.": {
    es: "De cada 10 conversaciones nuevas, el equipo atendió {{equipe}}, la IA resolvió {{ia}} sola y menos de 1 quedó sin respuesta.",
  },
  "De cada 10 conversas novas, a equipe atendeu {{equipe}}, a IA resolveu {{ia}} sozinha e nenhuma ficou sem resposta.": {
    es: "De cada 10 conversaciones nuevas, el equipo atendió {{equipe}}, la IA resolvió {{ia}} sola y ninguna quedó sin respuesta.",
  },
  "Total de conversas novas: {{n}}": { es: "Total de conversaciones nuevas: {{n}}" },
  "Tempo até a primeira resposta": { es: "Tiempo hasta la primera respuesta" },
  "Metade das conversas recebe resposta {{prazo}}.": { es: "La mitad de las conversaciones recibe respuesta {{prazo}}." },
  "Esperando resposta agora": { es: "Esperando respuesta ahora" },
  "Esperando resposta agora, todas as conversas": { es: "Esperando respuesta ahora, todas las conversaciones" },
  "há até {{n}} dias": { es: "desde hace hasta {{n}} días" },
  "{{n}} sem responsável": { es: "{{n}} sin responsable" },
  "igual aos mesmos dias de {{mes}}": { es: "igual que en los mismos días de {{mes}}" },
  "a mais que nos mesmos dias de {{mes}}": { es: "más que en los mismos días de {{mes}}" },
  "a menos que nos mesmos dias de {{mes}}": { es: "menos que en los mismos días de {{mes}}" },
  "Nenhum paciente em aberto neste funil.": { es: "Ningún paciente abierto en este embudo." },
  "A clínica hoje": { es: "La clínica hoy" },
  "Pacientes que escreveram hoje": { es: "Pacientes que escribieron hoy" },
  "Agendamentos feitos hoje": { es: "Citas agendadas hoy" },
  "Atendimento · últimos 30 dias": { es: "Atención · últimos 30 días" },
  "Como as conversas novas foram atendidas": { es: "Cómo se atendieron las conversaciones nuevas" },
  "Vendas · {{mes}}, todos os funis": { es: "Ventas · {{mes}}, todos los embudos" },
  "Pacientes novos": { es: "Pacientes nuevos" },
  "Vendas fechadas": { es: "Ventas cerradas" },
  "Desistiram": { es: "Desistieron" },
  "Onde os pacientes estão agora": { es: "Dónde están los pacientes ahora" },
  // Painel Início (app/app/inicio).
  "O que precisa da sua atenção hoje, num lugar só.": { es: "Lo que necesita tu atención hoy, en un solo lugar." },
  "Meu dia": { es: "Mi día" },
  "Gestão": { es: "Gestión" },
  "Avisos da Central": { es: "Avisos de la Central" },
  "Pacientes esperando resposta": { es: "Pacientes esperando respuesta" },
  "Minha agenda de hoje": { es: "Mi agenda de hoy" },
  "Minhas tarefas": { es: "Mis tareas" },
  "Configuração pendente": { es: "Configuración pendiente" },
  "Números de hoje": { es: "Números de hoy" },
  "Gasto com IA no mês": { es: "Gasto de IA en el mes" },
  "Ver todos": { es: "Ver todos" },
  "Resolver": { es: "Resolver" },
  "Tudo em dia ✓": { es: "Todo al día ✓" },
  "Não consegui carregar este bloco.": { es: "No pude cargar este bloque." },
  "Não foi possível carregar o painel. Tente novamente.": { es: "No se pudo cargar el panel. Inténtalo de nuevo." },
  "sem responsável na agenda": { es: "sin responsable en la agenda" },
  "WhatsApp desconectado": { es: "WhatsApp desconectado" },
  "convite vencido": { es: "invitación vencida" },
  "agente nunca publicado": { es: "agente nunca publicado" },
  "Conversas com pacientes": { es: "Conversaciones con pacientes" },
  "Agendamentos criados": { es: "Citas creadas" },
  "sem limite configurado": { es: "sin límite configurado" },
  "Tudo no ar": { es: "Todo en línea" },
  "Com problema: {{servicos}}. Avise o suporte.": { es: "Con problema: {{servicos}}. Avisa al soporte." },
  "Banco de dados": { es: "Base de datos" },
  "Fila de envio": { es: "Cola de envío" },
  "Em dólar (US$), cobrado pelo provedor de IA.": { es: "En dólares (US$), cobrado por el proveedor de IA." },
  "Algum serviço está fora do ar. Avise o suporte.": { es: "Algún servicio está caído. Avisa al soporte." },
  // vocabulario.ts (followups) — MatchReplyForm.tsx não traduzia, ClassifyForm.tsx sim.
  "Se a informação já existir": { es: "Si la información ya existe" },
  "Perguntar de novo e substituir": { es: "Preguntar de nuevo y reemplazar" },
  "Confirmar com o usuário": { es: "Confirmar con el usuario" },
  "A captação ou a ficha podem já ter o nome (ou o campo). Escolha se o fluxo pula, pergunta de novo ou pede confirmação.": {
    es: "La captación o la ficha pueden ya tener el nombre (o el campo). Elige si el flujo lo salta, pregunta de nuevo o pide confirmación.",
  },
  // chaveDaIa.ts (onboarding/setup-ai) — erros do cadastro da chave de IA.
  // "Sua sessão expirou. Entre de novo." já existe (politicaDeMfa.ts), reaproveitada aqui.
  "Só um administrador pode cadastrar a chave da inteligência artificial.": {
    es: "Solo un administrador puede registrar la clave de la inteligencia artificial.",
  },
  "Escolha qual inteligência artificial você contratou.": {
    es: "Elige qué inteligencia artificial contrataste.",
  },
  "Essa chave parece incompleta. Cole a chave inteira, do começo ao fim.": {
    es: "Esa clave parece incompleta. Pega la clave entera, de principio a fin.",
  },
  "Já existe uma chave cadastrada com esse nome. Veja em Configurações › Chaves de acesso à IA.": {
    es: "Ya existe una clave registrada con ese nombre. Revisa en Configuración › Claves de acceso a la IA.",
  },
  "Não consegui guardar a chave agora. Tente de novo.": {
    es: "No pude guardar la clave ahora. Intenta de nuevo.",
  },
  // AgentForm.tsx — prompt padrão de um agente novo (vira o system_prompt de
  // verdade se ninguém editar, por isso instrui a IA a responder em espanhol).
  "Você é um atendente. Responda de forma educada e clara, em pt-BR.": {
    es: "Eres un agente de atención al cliente. Responde de forma educada y clara, en español.",
  },
  // PACOTES (lib/mcp/tools/pacotes.ts) — rótulo/explicação dos pacotes de
  // capacidade na tela de criar/editar agente (ToolPicker.tsx).
  "Atender e responder": { es: "Atender y responder" },
  "O agente lê a conversa, entende o histórico e responde ao cliente sem pedir que ele repita o que já disse.": {
    es: "El agente lee la conversación, entiende el historial y responde al cliente sin pedirle que repita lo que ya dijo.",
  },
  "Vender e mover o funil": { es: "Vender y mover el embudo" },
  "O agente registra a oportunidade, atualiza o negócio e move o cliente de etapa conforme a conversa avança.": {
    es: "El agente registra la oportunidad, actualiza el negocio y mueve al cliente de etapa a medida que avanza la conversación.",
  },
  "Não perder o cliente": { es: "No perder al cliente" },
  "O agente agenda retornos e acompanha quem esfriou, para que nenhum interessado morra por falta de resposta.": {
    es: "El agente agenda seguimientos y da seguimiento a quien se enfrió, para que ningún interesado se pierda por falta de respuesta.",
  },
  "Passar para um humano": { es: "Pasar a un humano" },
  "O agente reconhece quando não é o caso dele resolver, chama uma pessoa e entrega o resumo do que já aconteceu.": {
    es: "El agente reconoce cuándo no le corresponde resolverlo, llama a una persona y entrega el resumen de lo que ya pasó.",
  },
  "Organizar a operação": { es: "Organizar la operación" },
  "O agente mantém a casa em ordem: marcadores, etapas do funil, avisos automáticos e distribuição de trabalho.": {
    es: "El agente mantiene todo en orden: etiquetas, etapas del embudo, avisos automáticos y distribución del trabajo.",
  },
  "Aprender e evoluir": { es: "Aprender y evolucionar" },
  "O agente consulta o que a empresa já sabe, aprende com os atendimentos e sugere melhorias para você aprovar.": {
    es: "El agente consulta lo que la empresa ya sabe, aprende de las atenciones y sugiere mejoras para que las apruebes.",
  },
  // vocabulario.ts (followups) — ESPERA_PELA_RESPOSTA.ajuda era string pronta
  // em português; virou função composta com t() (ver lib/followup/vocabulario.ts).
  "Se o contato não responder dentro desse tempo, o fluxo segue sozinho pelo caminho": {
    es: "Si el contacto no responde dentro de ese tiempo, el flujo sigue solo por el camino",
  },
  "Versão publicada": { es: "Versión publicada" },
  "Publicado em": { es: "Publicado el" },
  "Nenhum agente publicado": { es: "Ningún agente publicado" },
  "Não foi possível carregar o agente do tenant. Tente recarregar a página.": { es: "No se pudo cargar el agente del tenant. Intenta recargar la página." },
  "números de teste autorizados": { es: "números de prueba autorizados" },
  "1 número de teste autorizado": { es: "1 número de prueba autorizado" },
  "Nenhum número autorizado — a IA não responde ninguém neste canal.": {
    es: "Ningún número autorizado — la IA no responde a nadie en este canal.",
  },
  "Novos canais começam em modo de teste. Após concluir a configuração, abra Configurações › Conexões para autorizar seus números de teste ou liberar o público.": { es: "Los canales nuevos empiezan en modo de prueba. Al terminar la configuración, abre Configuración › Conexiones para autorizar tus números de prueba o habilitar al público." },
  "IA em modo de teste": { es: "IA en modo de prueba" },
  "IA aberta ao público": { es: "IA abierta al público" },
  "IA restrita por origem": { es: "IA restringida por origen" },
  "Configurar acesso da IA": { es: "Configurar acceso de la IA" },
  "Conversas novas criam negócio no funil": { es: "Las conversaciones nuevas crean negocio en el embudo" },
  "Ligado: cada conversa nova neste número abre um card no funil.": {
    es: "Activo: cada conversación nueva en este número abre una ficha en el embudo.",
  },
  "Desligado: a conversa chega, o contato nasce, a IA atende — só o card não nasce. Criar o negócio à mão continua igual.": {
    es: "Desactivado: la conversación llega, el contacto nace, la IA atiende; solo la ficha no nace. Crear el negocio a mano sigue igual.",
  },
  "Opção de negócio salva.": { es: "Opción de negocio guardada." },
  "Não foi possível ler esta opção.": { es: "No se pudo leer esta opción." },
  "Não foi possível guardar esta opção.": { es: "No se pudo guardar esta opción." },
  "Acesso da IA no WhatsApp": { es: "Acceso de la IA en WhatsApp" },
  "Teste com pessoas de confiança antes de liberar o atendimento automático.": { es: "Prueba con personas de confianza antes de habilitar la atención automática." },
  "Não foi possível carregar o acesso da IA.": { es: "No se pudo cargar el acceso de la IA." },
  "Use um telefone com DDI por linha, por exemplo +5511999998888.": { es: "Usa un teléfono con prefijo internacional por línea, por ejemplo +5511999998888." },
  "Acesso da IA atualizado.": { es: "Acceso de la IA actualizado." },
  "Não foi possível confirmar o salvamento. Reabra este painel para conferir a configuração.": { es: "No se pudo confirmar el guardado. Vuelve a abrir este panel para comprobar la configuración." },
  "Somente os números desta lista podem receber respostas automáticas neste canal.": { es: "Solo los números de esta lista pueden recibir respuestas automáticas en este canal." },
  "A lista de teste não restringe o atendimento enquanto a IA está aberta ao público.": { es: "La lista de prueba no restringe la atención mientras la IA esté abierta al público." },
  "Este canal usa autorizações por origem. Ativar o modo de teste substitui essa regra pela lista abaixo.": { es: "Este canal usa autorizaciones por origen. Activar el modo de prueba sustituye esa regla por la lista de abajo." },
  "Números autorizados para teste": { es: "Números autorizados para prueba" },
  "Um telefone com DDI por linha. Lista vazia no modo de teste bloqueia todas as respostas automáticas.": { es: "Un teléfono con prefijo internacional por línea. Una lista vacía en modo de prueba bloquea todas las respuestas automáticas." },
  "As mensagens continuam chegando em Conversas, e sua equipe pode responder manualmente. Os testes são mensagens reais no WhatsApp, com os custos normais de uso.": { es: "Los mensajes siguen llegando a Conversaciones y tu equipo puede responder manualmente. Las pruebas son mensajes reales en WhatsApp, con los costos normales de uso." },
  "O agente precisa estar publicado e vinculado a este canal. Bloqueios do contato e atendimento humano continuam sendo respeitados.": { es: "El agente debe estar publicado y vinculado a este canal. Se siguen respetando los bloqueos del contacto y la atención humana." },
  "Salvar lista de teste": { es: "Guardar lista de prueba" },
  "Ativar modo de teste": { es: "Activar modo de prueba" },
  "Liberar atendimento ao público": { es: "Habilitar atención al público" },
  "Liberar a IA para o público?": { es: "¿Habilitar la IA para el público?" },
  "A lista de teste deixará de limitar as respostas. A IA poderá atender qualquer pessoa que enviar mensagem neste canal, respeitando os demais bloqueios.": { es: "La lista de prueba dejará de limitar las respuestas. La IA podrá atender a cualquier persona que envíe mensajes en este canal, respetando los demás bloqueos." },
  "Continuar em teste": { es: "Continuar en prueba" },
  "Confirmar liberação": { es: "Confirmar habilitación" },
  "Novos canais começam em modo de teste, sem respostas automáticas até você autorizar números ou liberar o público.": { es: "Los canales nuevos empiezan en modo de prueba, sin respuestas automáticas hasta que autorices números o habilites al público." },
  "Assistência do agente": { es: "Asistencia del agente" },
  "Resposta aprovada. Acompanhe o envio aqui.": { es: "Respuesta aprobada. Sigue el envío aquí." },
  "Sugestão rejeitada. O comentário será usado na próxima sugestão.": {
    es: "Sugerencia rechazada. El comentario se usará en la próxima sugerencia.",
  },
  "Sua edição foi preservada. Confira se a conversa mudou antes de aprovar novamente.": {
    es: "Tu edición se conservó. Comprueba si la conversación cambió antes de aprobar de nuevo.",
  },
  "Preparando sugestão…": { es: "Preparando sugerencia…" },
  "Sugestão para revisar": { es: "Sugerencia para revisar" },
  "Resposta aprovada: aguardando envio": { es: "Respuesta aprobada: esperando envío" },
  "Enviando resposta aprovada…": { es: "Enviando respuesta aprobada…" },
  "Resposta aprovada enviada": { es: "Respuesta aprobada enviada" },
  "Sugestão rejeitada": { es: "Sugerencia rechazada" },
  "Nenhum agente publicado atende este canal. Publique uma versão do agente em Assistente › Agentes.": {
    es: "Ningún agente publicado atiende este canal. Publica una versión del agente en Asistente › Agentes.",
  },
  "Não dá para sugerir nesta conversa: o contato pediu para não receber mensagens, foi anonimizado, ou o histórico não pôde ser lido.":
    {
      es: "No se puede sugerir en esta conversación: el contacto pidió no recibir mensajes, fue anonimizado, o no se pudo leer el historial.",
    },
  "Não foi possível gerar a sugestão. O motivo ficou registrado no servidor com o identificador abaixo.":
    {
      es: "No se pudo generar la sugerencia. El motivo quedó registrado en el servidor con el identificador de abajo.",
    },
  "Sugestão obsoleta: a conversa mudou": { es: "Sugerencia obsoleta: la conversación cambió" },
  "Não foi possível concluir a sugestão ou o envio": {
    es: "No se pudo completar la sugerencia o el envío",
  },
  "Aprovar envia somente este texto. Não altera dados, agenda ou a autonomia do agente.": {
    es: "Aprobar envía solo este texto. No cambia datos, calendario ni la autonomía del agente.",
  },
  "Resposta sugerida": { es: "Respuesta sugerida" },
  "Ações propostas: precisam de autorização separada": {
    es: "Acciones propuestas: necesitan autorización por separado",
  },
  "Abra a ação correspondente no CRM ou na agenda para confirmar.": {
    es: "Abre la acción correspondiente en el CRM o en el calendario para confirmar.",
  },
  "O que melhorar na próxima sugestão": { es: "Qué mejorar en la próxima sugerencia" },
  "Aprovar e enviar": { es: "Aprobar y enviar" },
  Rejeitar: { es: "Rechazar" },
  "Confira a configuração do agente e tente gerar novamente.": {
    es: "Revisa la configuración del agente e intenta generar de nuevo.",
  },
  "O agente terminou sem propor uma resposta. Pode ter sido uma decisão (por exemplo, diante de uma mensagem automática) ou a geração ter parado antes da resposta. Se esperava uma, gere de novo; senão, não há nada a enviar.": {
    es: "El agente terminó sin proponer una respuesta. Pudo ser una decisión (por ejemplo, ante un mensaje automático) o que la generación se detuviera antes de la respuesta. Si esperabas una, genera de nuevo; si no, no hay nada que enviar.",
  },
  "Operação do agente": { es: "Operación del agente" },
  "Modo de operação": { es: "Modo de operación" },
  "Assistido: revisar antes de enviar": { es: "Asistido: revisar antes de enviar" },
  "Automático: responder com as regras do agente": {
    es: "Automático: responder con las reglas del agente",
  },
  "Retomar automático": { es: "Reanudar automático" },
  "Pausar automático": { es: "Pausar automático" },
  "Automático pausado. A versão publicada foi preservada e a assistência continua disponível.": {
    es: "Automático pausado. La versión publicada se conservó y la asistencia sigue disponible.",
  },
  "O modo assistido prepara sugestões na conversa. Só a aprovação humana autoriza o envio.": {
    es: "El modo asistido prepara sugerencias en la conversación. Solo la aprobación humana autoriza el envío.",
  },
  "Recuperar agente legado": { es: "Recuperar agente anterior" },
  "Este agente precisa concluir a configuração para atender.": {
    es: "Este agente necesita completar la configuración para atender.",
  },
  "O prompt e o conhecimento serão preservados. Nenhuma permissão para alterar negócios ou agenda será adicionada.":
    {
      es: "Se conservarán las instrucciones y el conocimiento. No se añadirán permisos para cambiar negocios o calendario.",
    },
  "Já existe uma versão preservada. Revise, teste e publique pelo editor abaixo.": {
    es: "Ya existe una versión conservada. Revísala, pruébala y publícala con el editor de abajo.",
  },
  "Canal da recuperação": { es: "Canal de recuperación" },
  "Escolha um canal": { es: "Elige un canal" },
  "Credencial da recuperação": { es: "Credencial de recuperación" },
  "Chave da instalação (se configurada)": { es: "Clave de la instalación (si está configurada)" },
  "Conferindo configuração…": { es: "Comprobando configuración…" },
  "Conferir e publicar configuração preservada": {
    es: "Comprobar y publicar la configuración conservada",
  },
  "Mesmo motor e conhecimento do agente; nenhuma alteração é aplicada ao cliente.": {
    es: "Mismo motor y conocimiento del agente; no se aplica ningún cambio al cliente.",
  },
  "Estado do contato simulado. Canal, opt-out e contexto serão conferidos novamente antes de um envio real.":
    {
      es: "Estado del contacto simulado. El canal, la baja y el contexto se comprobarán de nuevo antes de un envío real.",
    },
  "Verificações da resposta": { es: "Comprobaciones de la respuesta" },
  "Provedor de teste controlado. O motor e as verificações são os mesmos; não há chamada a uma IA externa.":
    {
      es: "Proveedor de prueba controlado. El motor y las comprobaciones son los mismos; no se llama a una IA externa.",
    },
  "Responsáveis por número": { es: "Responsables por número" },
  "A capacidade e o horário de cada pessoa valem para todos os números. A distribuição automática respeita os responsáveis de cada canal.": { es: "La capacidad y el horario de cada persona se aplican a todos los números. La distribución automática respeta los responsables de cada canal." },
  "Conecte um número para escolher os responsáveis.": { es: "Conecta un número para elegir responsables." },
  "Usa todos os atendentes elegíveis da organização.": { es: "Usa todos los agentes disponibles de la organización." },
  "Ninguém configurado — as conversas ficarão na fila.": { es: "Nadie configurado: las conversaciones permanecerán en la cola." },
  "Somente as pessoas selecionadas recebem este número.": { es: "Solo las personas seleccionadas reciben este número." },
  "Nenhum atendente ativo na equipe.": { es: "No hay agentes activos en el equipo." },
  "Salvar responsáveis": { es: "Guardar responsables" },
  "Voltar ao padrão da organização": { es: "Volver al valor predeterminado de la organización" },
  "Responsáveis salvos.": { es: "Responsables guardados." },
  "Ninguém vai receber as conversas deste número: elas ficam paradas na fila. Salvar assim mesmo?": { es: "Nadie va a recibir las conversaciones de este número: se quedan detenidas en la cola. ¿Guardar de todos modos?" },
  "Não foi possível salvar. Tente novamente.": { es: "No se pudo guardar. Inténtalo de nuevo." },
  "Atendente sem nome": { es: "Agente sin nombre" },
  "Configurar responsáveis por número": { es: "Configurar responsables por número" },
  "Consulte os responsáveis em Configurações › Distribuição de atendimento.": { es: "Consulta los responsables en Configuración › Distribución de atención." },
  "Detalhes para suporte": { es: "Detalles para soporte" },
  "Copiar detalhes": { es: "Copiar detalles" },
  "Conversa aguardando responsável": { es: "Conversación esperando responsable" },
  "Confira os responsáveis em Configurações › Distribuição de atendimento.": { es: "Revisa los responsables en Configuración › Distribución de atención." },

  "Suas agendas Google": { es: "Tus calendarios de Google" },
  "Escolha quais agendas ocupam seus horários e onde publicar novos compromissos. Os já publicados permanecem na agenda original.": { es: "Elige qué calendarios ocupan tus horarios y dónde publicar nuevas citas. Las ya publicadas permanecen en el calendario original." },
  "Carregando agendas…": { es: "Cargando calendarios…" },
  "Não foi possível carregar suas agendas.": { es: "No se pudieron cargar tus calendarios." },
  "Conecte sua conta pela Agenda": { es: "Conecta tu cuenta desde la Agenda" },
  "Atualizar lista e sincronização": { es: "Actualizar lista y sincronización" },
  "Conta como ocupado": { es: "Cuenta como ocupado" },
  "Destino dos novos compromissos": { es: "Destino de las nuevas citas" },
  "Leitura permitida. Esta agenda não está disponível para publicação.": { es: "Lectura permitida. Este calendario no está disponible para publicar." },
  "Esta permissão não oferece a leitura de eventos necessária. Revise o acesso no Google.": { es: "Este permiso no ofrece la lectura de eventos necesaria. Revisa el acceso en Google." },
  "O Google não entrega mais esta agenda para a sua conta: ela foi apagada ou deixou de ser compartilhada.": { es: "Google ya no entrega este calendario a tu cuenta: fue eliminado o dejó de compartirse." },
  "O Google não entrega mais esta agenda para a sua conta: ela foi apagada ou deixou de ser compartilhada. Desmarque \"Conta como ocupado\" para salvar as outras.": { es: "Google ya no entrega este calendario a tu cuenta: fue eliminado o dejó de compartirse. Desmarca \"Cuenta como ocupado\" para guardar los demás." },
  "Última sincronização": { es: "Última sincronización" },
  "Ainda não sincronizada": { es: "Aún no sincronizado" },
  "Leitura em andamento; a cobertura será confirmada ao terminar.": { es: "Lectura en curso; la cobertura se confirmará al terminar." },
  "Salvar agendas": { es: "Guardar calendarios" },
  "Sincronização Google": { es: "Sincronización con Google" },
  "Este compromisso precisa de uma decisão de sincronização.": { es: "Esta cita necesita una decisión de sincronización." },
  "Há alterações aguardando sincronização.": { es: "Hay cambios pendientes de sincronización." },
  "A conexão com o Google de quem lançou este compromisso expirou. Quem o lançou precisa reconectar o Google em Configurar suas agendas.": {
    es: "La conexión con Google de quien registró esta cita expiró. Quien la registró debe volver a conectar Google en Configurar tus calendarios.",
  },
  "A conexão com o Google de quem lançou este compromisso está sem permissão para a agenda. Quem o lançou precisa reconectar o Google em Configurar suas agendas.": {
    es: "La conexión con Google de quien registró esta cita no tiene permiso para el calendario. Quien la registró debe volver a conectar Google en Configurar tus calendarios.",
  },
  "A conexão com o Google de quem lançou este compromisso está com erro. Quem o lançou precisa reconectar o Google em Configurar suas agendas.": {
    es: "La conexión con Google de quien registró esta cita tiene un error. Quien la registró debe volver a conectar Google en Configurar tus calendarios.",
  },
  "Alterações sincronizadas.": { es: "Cambios sincronizados." },
  "Ainda não publicado no Google.": { es: "Aún no publicado en Google." },
  "Aqui": { es: "Aquí" },
  "No Google": { es: "En Google" },
  "Evento indisponível ou incompatível": { es: "Evento no disponible o incompatible" },
  "A publicação também substituiria campos alterados no Google. Revise antes de continuar.": { es: "La publicación también reemplazaría campos modificados en Google. Revisa antes de continuar." },
  "Preservamos o histórico daqui. Revise o evento no Google ou crie outro compromisso pela Agenda.": { es: "Conservamos el historial de aquí. Revisa el evento en Google o crea otra cita desde la Agenda." },
  "Usar horário do Google": { es: "Usar horario de Google" },
  "Usar cancelamento do Google": { es: "Usar cancelación de Google" },
  "Publicar alteração daqui": { es: "Publicar el cambio de aquí" },
  "Manter horário daqui": { es: "Mantener el horario de aquí" },
  "Preservar campos do Google": { es: "Conservar campos de Google" },
  "Decisão registrada. O Google será relido antes de aplicar; mudanças novas exigem outra decisão.": { es: "Decisión registrada. Se volverá a leer Google antes de aplicarla; los cambios nuevos requieren otra decisión." },
  "Tentar sincronizar novamente": { es: "Reintentar sincronización" },
  "Configurar suas agendas": { es: "Configurar tus calendarios" },
  "Reconectar Google": { es: "Volver a conectar Google" },
  "Remover esta conta": { es: "Quitar esta cuenta" },
  "Remover esta conta do Google? As agendas dela deixam de ocupar seus horários.": { es: "¿Quitar esta cuenta de Google? Sus calendarios dejarán de ocupar sus horarios." },
  "Ocupação do Google ainda não verificada neste período.": { es: "La ocupación de Google aún no se ha verificado en este período." },
  "Marcar consulta": { es: "Agendar consulta" },
  "Recuperação encerrada. Revise o próximo passo.": {es:"Recuperación finalizada. Revise el siguiente paso."},
  "Acompanhamento encerrado sem novo envio": {es:"Seguimiento finalizado sin nuevo envío"},
  "Só começa após falta confirmada pela equipe. Remarcação, cancelamento ou nova resposta interrompem a recuperação. Outro acompanhamento ativo impede o início.": {es:"Solo comienza tras una ausencia confirmada por el equipo. Reprogramar, cancelar o una nueva respuesta interrumpen la recuperación. Otro seguimiento activo impide el inicio."},
  "Tipos de compromisso (nenhum selecionado = todos)": {es:"Tipos de cita (ninguno seleccionado = todos)"},
  "Não foi possível carregar os tipos de compromisso.": {es:"No se pudieron cargar los tipos de cita."},
  // Agenda: presença confirmada pela equipe e recuperação.
  "Abrir compromisso": { es: "Abrir cita" },
  "Abra o compromisso e confirme a presença.": { es: "Abra la cita y confirme la asistencia." },
  "Confira o motivo e escolha o próximo passo no compromisso.": { es: "Revise el motivo y elija el siguiente paso en la cita." },
  "Compromisso": { es: "Cita" },
  "Este compromisso está indisponível para você.": { es: "Esta cita no está disponible para usted." },
  "Compareceu": { es: "Asistió" },
  "Compromisso pessoal, sem cliente vinculado.": { es: "Cita personal, sin cliente vinculado." },
  "Presença registrada pela equipe": { es: "Asistencia registrada por el equipo" },
  "O horário sozinho não confirma falta. A equipe precisa registrar o que aconteceu.": { es: "La hora por sí sola no confirma una ausencia. El equipo debe registrar lo ocurrido." },
  "Falta confirmada. O resultado da recuperação ainda não está disponível.": { es: "Ausencia confirmada. El resultado de la recuperación todavía no está disponible." },
  "O compromisso mudou ou a alteração não foi concluída. Revise os dados antes de decidir novamente.": {es:"La cita cambió o la modificación no se completó. Revise los datos antes de decidir de nuevo."},
  "Descartar rascunho e revisar": {es:"Descartar borrador y revisar"},
  "Recuperação iniciada": { es: "Recuperación iniciada" },
  "Não iniciada: outro acompanhamento já está ativo.": { es: "No iniciada: ya hay otro seguimiento activo." },
  "Não iniciada: mais de um fluxo foi configurado para esta falta.": { es: "No iniciada: hay más de un flujo configurado para esta ausencia." },
  "Não iniciada: configure um fluxo e habilite-o em um assistente publicado.": { es: "No iniciada: configure un flujo y actívelo en un asistente publicado." },
  "Não iniciada: o atendimento ou a resposta do cliente mudou.": { es: "No iniciada: cambió la atención o la respuesta del cliente." },
  "Sem contato vinculado. Este compromisso não inicia uma recuperação.": { es: "Sin contacto vinculado. Esta cita no inicia una recuperación." },
  "Recuperação iniciada e interrompida porque o cliente respondeu.": { es: "Recuperación iniciada e interrumpida porque el cliente respondió." },
  // #3848 (portado do original) — o selo da mensagem que o fluxo mandou PULAR
  // por causa da agenda, na Inbox.
  "Pulada pela agenda": { es: "Omitida por la agenda" },
  "O contato tem compromisso marcado na agenda; o fluxo está configurado para não enviar quando isso acontece.": {
    es: "El contacto tiene una cita agendada; el flujo está configurado para no enviar cuando eso ocurre.",
  },
  "O contato está na agenda agora; o fluxo está configurado para não enviar quando isso acontece.": {
    es: "El contacto está en la cita ahora; el flujo está configurado para no enviar cuando eso ocurre.",
  },
  "O compromisso do contato já terminou e a presença ainda não foi confirmada; o fluxo está configurado para não enviar quando isso acontece.": {
    es: "La cita del contacto ya terminó y la asistencia aún no se ha confirmado; el flujo está configurado para no enviar cuando eso ocurre.",
  },
  "Compromisso: {titulo}": { es: "Cita: {titulo}" },
  "Abrir agenda": { es: "Abrir agenda" },
  "Para mandar mesmo assim, mude a escolha do fluxo ou escreva pelo campo de resposta.": {
    es: "Para enviar de todos modos, cambia la opción del flujo o escribe desde el campo de respuesta.",
  },
  "Revise o próximo passo.": { es: "Revise el siguiente paso." },
  "Revisar acompanhamentos": { es: "Revisar seguimientos" },
  "Mensagem do cliente usada como evidência (opcional)": { es: "Mensaje del cliente usado como evidencia (opcional)" },
  "Mensagem de evidência": { es: "Mensaje de evidencia" },
  "Confirmação da equipe, sem mensagem": { es: "Confirmación del equipo, sin mensaje" },
  "Mensagem sem texto": { es: "Mensaje sin texto" },
  "Ao confirmar, você valida o significado da mensagem para este compromisso.": { es: "Al confirmar, valida el significado del mensaje para esta cita." },
  "Lembrar em uma hora": { es: "Recordar en una hora" },
  "Motivo do cancelamento": { es: "Motivo de cancelación" },
  "Confirmação de presença": { es: "Confirmación de asistencia" },
  "Depois do compromisso, peça confirmação à equipe. Sem confirmação, o sistema mantém a presença desconhecida e nunca presume falta.": { es: "Después de la cita, solicite confirmación al equipo. Sin confirmación, el sistema mantiene la asistencia desconocida y nunca presupone una ausencia." },
  "Pedir confirmação após o fim (minutos)": { es: "Pedir confirmación después del final (minutos)" },
  "Proteger de cobranças por silêncio após o fim (minutos)": { es: "Proteger de mensajes por silencio después del final (minutos)" },
  "Quando esse prazo acabar, a pendência continua visível. Outro compromisso vivo ainda protege o contato.": { es: "Al vencer este plazo, el pendiente sigue visible. Otra cita vigente sigue protegiendo al contacto." },
  "Salvar prazos": { es: "Guardar plazos" },
  "Prazos salvos.": { es: "Plazos guardados." },
  "Buscar cliente": { es: "Buscar cliente" },
  "Quem será atendido": { es: "Quién será atendido" },
  "Compromisso pessoal, sem cliente": { es: "Cita personal, sin cliente" },
  "Nenhum paciente encontrado": { es: "Ningún paciente encontrado" },
  "Conversa vinculada (opcional)": { es: "Conversación vinculada (opcional)" },
  "Sem conversa vinculada": { es: "Sin conversación vinculada" },
  // Fluxo de sinal da reserva (WaitForm.tsx e ActionConfigForm.tsx).
  "Contar a partir de": { es: "Contar a partir de" },
  "Do passo anterior": { es: "Desde el paso anterior" },
  "Da data da consulta (pós-consulta)": { es: "Desde la fecha de la cita (posconsulta)" },
  "Do dia da consulta (manhã do dia)": { es: "Desde el día de la cita (mañana del día)" },
  "Da criação da reserva (fluxo de sinal)": { es: "Desde la creación de la reserva (flujo de seña)" },
  "Toda espera com esta opção conta da mesma data: numa régua de 7, 15, 30 e 45 dias, escreva 7, 15, 30 e 45 — não a diferença para a espera anterior.": {
    es: "Toda espera con esta opción cuenta desde la misma fecha: en una secuencia de 7, 15, 30 y 45 días, escriba 7, 15, 30 y 45, no la diferencia con la espera anterior.",
  },
  "Vincular à consulta para acompanhar o sinal": { es: "Vincular a la cita para seguir la seña" },
  "Use com o gatilho 'Quando um horário for marcado' e um fluxo de sinal. O prazo será contado da criação da reserva.": {
    es: "Úselo con el disparador 'Cuando se agende un horario' y un flujo de seña. El plazo se contará desde la creación de la reserva.",
  },
  "Não foi possível carregar os vínculos. Tente novamente.": { es: "No se pudieron cargar los vínculos. Inténtelo de nuevo." },
  "Falta confirmada pela equipe": { es: "Ausencia confirmada por el equipo" },
  "Gatilho: falta confirmada pela equipe": { es: "Disparador: ausencia confirmada por el equipo" },
  "Depois que o paciente compareceu": { es: "Después de que el paciente asistió" },
  "Gatilho: depois que o paciente compareceu": { es: "Disparador: después de que el paciente asistió" },
  "Começa quando a equipe marca que o paciente compareceu. Para contar os dias a partir da consulta, use esperas contadas «Da data da consulta». Se a presença for desfeita, o acompanhamento é cancelado. Outro acompanhamento ativo impede o início.": {
    es: "Comienza cuando el equipo marca que el paciente asistió. Para contar los días desde la cita, use esperas contadas «Desde la fecha de la cita». Si se deshace la asistencia, el seguimiento se cancela. Otro seguimiento activo impide el inicio.",
  },
  "Acompanhamento pós-consulta iniciado": { es: "Seguimiento posconsulta iniciado" },
  "Acompanhamento pós-consulta encerrado.": { es: "Seguimiento posconsulta finalizado." },
  "Não iniciado: mais de um fluxo pós-consulta foi configurado.": { es: "No iniciado: se configuró más de un flujo posconsulta." },
  "Presença não confirmada · revise o compromisso": { es: "Asistencia sin confirmar · revise la cita" },
  "Confirme a presença · cobrança aguardando": { es: "Confirme la asistencia · mensaje en espera" },
  "Compromisso agendado · cobrança aguardando": { es: "Cita programada · mensaje en espera" },
  "Ver compromisso": { es: "Ver cita" },
  "Confirmar presença": { es: "Confirmar asistencia" },
  "Revisar recuperação": { es: "Revisar recuperación" },

  "Abrir conversa": { es: "Abrir conversación" },
  "Abrir negócio": { es: "Abrir negocio" },
  "Abrir acompanhamento": { es: "Abrir seguimiento" },
  "Revisar conexão": { es: "Revisar conexión" },
  "Revisar agente": { es: "Revisar agente" },
  "Testar ou revisar resposta": { es: "Probar o revisar respuesta" },
  "Abrir base de conhecimento": { es: "Abrir base de conocimiento" },
  "Abrir evolução do assistente": { es: "Abrir evolución del asistente" },
  "Revisar conexões": { es: "Revisar conexiones" },
  "Revisar provedores de IA": { es: "Revisar proveedores de IA" },
  "Revisar modelos do canal": { es: "Revisar plantillas del canal" },
  "Abrir uma conversa afetada": { es: "Abrir una conversación afectada" },
  "Abrir Agenda": { es: "Abrir Agenda" },
  "Abrir o funil": { es: "Abrir el embudo" },
  "Este contato tem 1 negócio aberto no funil. Feche ou mova o negócio antes de excluir.": { es: "Este contacto tiene 1 negocio abierto en el embudo. Cierra o mueve el negocio antes de eliminarlo." },
  "Este contato tem {n} negócios abertos no funil. Feche ou mova os negócios antes de excluir.": { es: "Este contacto tiene {n} negocios abiertos en el embudo. Cierra o mueve los negocios antes de eliminarlo." },
  "Este contato tem 1 compromisso na Agenda ({lista}).": { es: "Este contacto tiene 1 cita en la Agenda ({lista})." },
  "Este contato tem {n} compromissos na Agenda ({lista}).": { es: "Este contacto tiene {n} citas en la Agenda ({lista})." },
  "Compromisso é histórico do contato e impede a exclusão. Se esta ficha é duplicada, abra a ficha e use \"Juntar com outra ficha\": os compromissos passam para a ficha que fica. Se o compromisso foi lançado por engano, exclua-o na Agenda e tente de novo.": { es: "La cita es historial del contacto e impide la eliminación. Si esta ficha está duplicada, abre la ficha y usa \"Juntar con otra ficha\": las citas pasan a la ficha que se queda. Si la cita se registró por error, elimínala en la Agenda e inténtalo de nuevo." },
  "1 compromisso já excluído ainda não saiu do Google Agenda. Tente de novo em alguns minutos.": { es: "1 cita ya eliminada todavía no salió de Google Calendar. Inténtalo de nuevo en unos minutos." },
  "{n} compromissos já excluídos ainda não saíram do Google Agenda. Tente de novo em alguns minutos.": { es: "{n} citas ya eliminadas todavía no salieron de Google Calendar. Inténtalo de nuevo en unos minutos." },
  "1 compromisso já excluído não conseguiu sair do Google Agenda e não vai sair sozinho: há um conflito com o Google ou a conexão do Google de quem o lançou precisa de atenção. Em \"Abrir Agenda\" o compromisso mostra o motivo: quem o lançou resolve o conflito ali ou reconecta o Google na Agenda. Depois, tente excluir de novo.": { es: "1 cita ya eliminada no pudo salir de Google Calendar y no saldrá sola: hay un conflicto con Google o la conexión de Google de quien la registró necesita atención. En \"Abrir Agenda\" la cita muestra el motivo: quien la registró resuelve el conflicto ahí o vuelve a conectar Google en la Agenda. Después, intenta eliminar de nuevo." },
  "{n} compromissos já excluídos não conseguiram sair do Google Agenda e não vão sair sozinhos: há um conflito com o Google ou a conexão do Google de quem os lançou precisa de atenção. Em \"Abrir Agenda\" o primeiro deles mostra o motivo: quem o lançou resolve o conflito ali ou reconecta o Google na Agenda. Depois, tente excluir de novo.": { es: "{n} citas ya eliminadas no pudieron salir de Google Calendar y no saldrán solas: hay un conflicto con Google o la conexión de Google de quien las registró necesita atención. En \"Abrir Agenda\" la primera muestra el motivo: quien la registró resuelve el conflicto ahí o vuelve a conectar Google en la Agenda. Después, intenta eliminar de nuevo." },
  "aguardando confirmação": { es: "esperando confirmación" },
  confirmado: { es: "confirmada" },
  confirmados: { es: "confirmadas" },
  cancelado: { es: "cancelada" },
  realizado: { es: "realizada" },
  realizados: { es: "realizadas" },
  falta: { es: "ausencia" },
  "Não é possível excluir este contato": { es: "No es posible eliminar este contacto" },
  "Abrir ficha": { es: "Abrir ficha" },
  "Abrir uso de IA": { es: "Abrir uso de IA" },
  "Abrir Radar": { es: "Abrir Radar" },
  "Peça a quem administra para revisar a conexão do WhatsApp.": { es: "Pide a quien administra que revise la conexión de WhatsApp." },
  "Confira o motivo deste aviso com quem administra antes de tentar a operação novamente.": { es: "Revisa el motivo de este aviso con quien administra antes de intentar la operación de nuevo." },
  "Peça a quem administra para conferir o processamento descrito neste aviso.": { es: "Pide a quien administra que revise el procesamiento descrito en este aviso." },
  "Peça ao gestor para revisar o limite e o uso de IA.": { es: "Pide al responsable que revise el límite y el uso de IA." },
  "Confira o atendimento descrito e combine quem assume o próximo passo.": { es: "Revisa la atención descrita y acuerda quién asume el siguiente paso." },
  "Na evolução do assistente, confira as propostas disponíveis. Este aviso não identifica uma proposta específica.": { es: "En la evolución del asistente, revisa las propuestas disponibles. Este aviso no identifica una propuesta específica." },
  "Na evolução do assistente, confira a avaliação de qualidade. Este aviso não identifica uma avaliação específica.": { es: "En la evolución del asistente, revisa la evaluación de calidad. Este aviso no identifica una evaluación específica." },
  "Peça ao gestor para revisar o acompanhamento descrito neste aviso.": { es: "Pide al responsable que revise el seguimiento descrito en este aviso." },
  "Confira se cabe retomar o atendimento descrito neste aviso.": { es: "Revisa si corresponde retomar la atención descrita en este aviso." },
  "Confira os negócios do contato e escolha a qual deles pertence a próxima ação.": { es: "Revisa los negocios del contacto y elige a cuál pertenece la siguiente acción." },
  "Revise os negócios parados no Radar e defina o próximo passo.": { es: "Revisa los negocios detenidos en el Radar y define el siguiente paso." },
  "Revise no Radar se ainda cabe retomar os negócios indicados.": { es: "Revisa en el Radar si todavía corresponde retomar los negocios indicados." },
  "Peça ao gestor para revisar as ferramentas habilitadas para o assistente deste atendimento.": { es: "Pide al responsable que revise las herramientas habilitadas para el asistente de esta atención." },
  "Confira a resposta que não chegou antes de decidir se precisa enviar novamente.": { es: "Revisa la respuesta que no llegó antes de decidir si debes enviarla de nuevo." },
  "Peça ao gestor para revisar o provedor e as credenciais de leitura de fotos e áudios.": { es: "Pide al responsable que revise el proveedor y las credenciales para leer fotos y audios." },
  "Confira os modelos na conexão WhatsApp via Parceiro. Este aviso não identifica um modelo específico.": { es: "Revisa las plantillas en la conexión de WhatsApp vía Socio. Este aviso no identifica una plantilla específica." },
  "Peça a quem administra para revisar a situação do número nas conexões.": { es: "Pide a quien administra que revise la situación del número en las conexiones." },
  "Confira o compromisso descrito e defina quem fica responsável.": { es: "Revisa el compromiso descrito y define quién se hace responsable." },
  "A sugestão venceu. Se a informação ainda for relevante, confirme com o cliente antes de editar sua ficha.": { es: "La sugerencia venció. Si la información sigue siendo relevante, confírmala con el cliente antes de editar su ficha." },
  "Peça ao gestor para conferir o material e o motivo da falha na base de conhecimento.": { es: "Pide al responsable que revise el material y el motivo del fallo en la base de conocimiento." },
  "Confira a situação descrita neste aviso com a pessoa responsável.": { es: "Revisa la situación descrita en este aviso con la persona responsable." },
  "Este aviso não tem um contexto que possa ser aberto nesta versão.": { es: "Este aviso no tiene un contexto que pueda abrirse en esta versión." },
  "Este contexto não está disponível para você. Ele pode ter sido removido ou seu acesso pode ter mudado.": { es: "Este contexto no está disponible para ti. Puede haber sido eliminado o tu acceso puede haber cambiado." },
  "Peça a quem administra para revisar este contexto.": { es: "Pide a quien administra que revise este contexto." },
  "Peça ao gestor para revisar este contexto.": { es: "Pide al responsable que revise este contexto." },
  "Seu acesso aos avisos não está disponível. Confira sua sessão e tente novamente.": { es: "Tu acceso a los avisos no está disponible. Revisa tu sesión e inténtalo de nuevo." },
  "Não foi possível atualizar os avisos. A lista abaixo pode estar desatualizada.": { es: "No se pudieron actualizar los avisos. La lista de abajo puede estar desactualizada." },
  "Não foi possível carregar os avisos. Tente novamente.": { es: "No se pudieron cargar los avisos. Inténtalo de nuevo." },
  "Não foi possível atualizar este aviso. Tente novamente.": { es: "No se pudo actualizar este aviso. Inténtalo de nuevo." },
  "Encerrar demanda": { es: "Cerrar solicitud" },
  "Desfecho registrado.": { es: "Resultado registrado." },
  "Não foi possível encerrar. Cancele esta edição e abra novamente para revisar o desfecho.": { es: "No se pudo cerrar. Cancela esta edición y vuelve a abrirla para revisar el resultado." },
  "Desfecho da demanda": { es: "Resultado de la solicitud" },
  "Resolvida": { es: "Resuelta" },
  "Convertida": { es: "Convertida" },
  "Não procede": { es: "No procede" },
  "Encerrada pelo cliente": { es: "Cerrada por el cliente" },
  "Perdida": { es: "Perdida" },
  "Expirada sem resposta": { es: "Vencida sin respuesta" },
  "Registra o resultado desta demanda. As conversas dos outros canais permanecem disponíveis.": { es: "Registra el resultado de esta solicitud. Las conversaciones de los otros canales siguen disponibles." },
  "Confirmar desfecho": { es: "Confirmar resultado" },
  "Demanda vigente neste canal": { es: "Solicitud vigente en este canal" },
  "Memória do contato": { es: "Memoria del contacto" },
  "O que vale guardar sobre a pessoa, tirado das notas.": { es: "Lo que vale la pena guardar sobre la persona, sacado de las notas." },
  "Nada guardado ainda.": { es: "Nada guardado todavía." },
  "Histórico encerrado — sem tarefas pendentes": { es: "Historial cerrado — sin tareas pendientes" },

  "Interface": { es: "Interfaz" },
  "Perfil de interface": { es: "Perfil de interfaz" },
  "Completa": { es: "Completa" },
  "Simplificada": { es: "Simplificada" },
  "Personalizada": { es: "Personalizada" },
  "Define quais áreas aparecem na navegação. As permissões continuam sendo determinadas pelo papel. Links de conversas e avisos podem abrir áreas autorizadas que estejam ocultas.": { es: "Define qué áreas aparecen en la navegación. Los permisos siguen determinados por el rol. Los enlaces de conversaciones y avisos pueden abrir áreas autorizadas que estén ocultas." },
  "Trocar o perfil restaura sua seleção padrão. Perfil, segurança e acesso à equipe de quem administra continuam disponíveis.": { es: "Cambiar el perfil restaura su selección predeterminada. El perfil, la seguridad y el acceso al equipo de quien administra siguen disponibles." },
  "A seleção contém áreas antigas. Confira e salve novamente.": { es: "La selección contiene áreas antiguas. Revísala y vuelve a guardar." },
  "Personalizar áreas visíveis": { es: "Personalizar áreas visibles" },
  " (personalizada)": { es: " (personalizada)" },
  "Selecione ao menos uma área de trabalho permitida ao papel.": { es: "Selecciona al menos un área de trabajo permitida para el rol." },
  "Interface atualizada.": { es: "Interfaz actualizada." },
  "Interface de": { es: "Interfaz de" },
  "membro": { es: "miembro" },
  "A alteração vale apenas nesta organização e aparece para o membro sem sair da conta.": { es: "El cambio solo se aplica a esta organización y aparece para el miembro sin cerrar la sesión." },
  "A seleção anterior contém áreas que não existem mais. Confira e salve novamente.": { es: "La selección anterior contiene áreas que ya no existen. Revísala y vuelve a guardar." },
  "Salvar interface": { es: "Guardar interfaz" },
  "Sua navegação foi atualizada. Você pode continuar nesta tela.": { es: "Tu navegación se ha actualizado. Puedes continuar en esta pantalla." },
  // ─── Cabeçalhos de grupo da barra lateral ───
  //
  // ⚠️ NUNCA TIVERAM TRADUÇÃO, e o defeito era invisível: `Sidebar.tsx:83` já
  // chamava `t(group.label)`, então o espanhol recebia os cabeçalhos em
  // português e nada ficava vermelho — `traduzir()` devolve a chave ausente
  // como está. Achado pelo cruzamento novo entre DICIONARIO e NAV_GROUPS.
  Atendimento: { es: "Atención" },
  CRM: { es: "CRM" },
  "Agente de IA": { es: "Agente de IA" },
  Canais: { es: "Canales" },
  Análise: { es: "Análisis" },
  Organização: { es: "Organización" },
  "Selecionar org": { es: "Seleccionar org" },
  "o dia todo": { es: "todo el día" },
  "Dias sem atendimento": { es: "Días sin atención" },
  "Feriado, férias, viagem. Nesses dias o sistema deixa de oferecer horários — e o que já estava marcado continua marcado, para você decidir o que fazer com cada um.": { es: "Feriado, vacaciones, viaje. En esos días el sistema deja de ofrecer horarios — y lo que ya estaba agendado sigue agendado, para que decidas qué hacer con cada uno." },
  "Ex.: feriado": { es: "Ej.: feriado" },
  "Fechar este dia": { es: "Cerrar este día" },
  "Dias fora da rotina": { es: "Días fuera de la rutina" },
  "Feche um dia (feriado, férias, viagem) ou abra um dia que a sua jornada semanal não cobre. Em dia fechado o sistema deixa de oferecer horários, e o que já estava marcado continua marcado, para você decidir o que fazer com cada um.": { es: "Cierra un día (feriado, vacaciones, viaje) o abre un día que tu jornada semanal no cubre. En día cerrado el sistema deja de ofrecer horarios, y lo que ya estaba agendado sigue agendado, para que decidas qué hacer con cada uno." },
  "O que fazer": { es: "Qué hacer" },
  "Fechar o dia": { es: "Cerrar el día" },
  "Abrir para atendimento": { es: "Abrir para atención" },
  "Das": { es: "Desde" },
  "Abrir este dia": { es: "Abrir este día" },
  "Repetir toda semana até (opcional)": { es: "Repetir cada semana hasta (opcional)" },
  "dia(s) gravado(s)": { es: "día(s) guardado(s)" },
  "já existia(m)": { es: "ya existía(n)" },
  "A hora final precisa ser maior que a inicial.": { es: "La hora final debe ser mayor que la inicial." },
  "Nenhum dia fora da rotina daqui para a frente.": { es: "Ningún día fuera de la rutina de aquí en adelante." },
  "Nenhum dia fechado daqui para a frente.": { es: "Ningún día cerrado de aquí en adelante." },
  "aberto excepcionalmente": { es: "abierto excepcionalmente" },
  "Feche um dia inteiro (feriado, férias, viagem) ou só um horário (uma reunião, um compromisso fora), ou abra um dia que a jornada semanal não cobre. No que estiver fechado o sistema deixa de oferecer horários, e o que já estava marcado continua marcado, para você decidir o que fazer com cada um.": { es: "Cierra un día entero (feriado, vacaciones, viaje) o solo un horario (una reunión, un compromiso fuera), o abre un día que la jornada semanal no cubre. En lo que esté cerrado el sistema deja de ofrecer horarios, y lo que ya estaba agendado sigue agendado, para que decidas qué hacer con cada uno." },
  "De quem": { es: "De quién" },
  "O dia todo": { es: "Todo el día" },
  "Bloquear este horário": { es: "Bloquear este horario" },
  "Outra pessoa": { es: "Otra persona" },
  "Consultas já marcadas nesse horário continuam marcadas. Confira a Agenda e remarque ou cancele cada uma, se precisar.": { es: "Las citas ya agendadas en ese horario siguen agendadas. Revisa la Agenda y reprograma o cancela cada una, si hace falta." },
  "Essa pessoa não faz parte desta equipe.": { es: "Esa persona no forma parte de este equipo." },
  "Horário bloqueado": { es: "Horario bloqueado" },
  "Abrir atendimento": { es: "Abrir atención" },
  "Abra o atendimento e diga o que fazer: concluir, pedir informação ao cliente ou passar para uma pessoa.": { es: "Abre la atención y di qué hacer: concluir, pedir información al cliente o pasarla a una persona." },
  "Um atendimento espera decisão da equipe": { es: "Una atención espera decisión del equipo" },
  "Soltar o horário de um pedido não confirmado após (minutos)": { es: "Liberar el horario de una solicitud no confirmada después de (minutos)" },
  "Vale só para tipos de atendimento que pedem confirmação. Enquanto o pedido espera, o horário fica reservado e ninguém mais o pega; passado o prazo sem decisão, ele volta a ser oferecido. O cliente não é avisado, e o pedido continua na fila.": { es: "Vale solo para tipos de atención que piden confirmación. Mientras la solicitud espera, el horario queda reservado y nadie más lo toma; pasado el plazo sin decisión, vuelve a ofrecerse. El cliente no recibe aviso, y la solicitud sigue en la fila." },

  // ─── Navegação (a barra lateral, presente em toda tela) ───
  Inbox: { es: "Inbox" },
  Agenda: { es: "Agenda" },
  Radar: { es: "Radar" },
  "Respostas rápidas": { es: "Respuestas rápidas" },
  "Prepara no compositor: você revisa e envia": { es: "Lo prepara en el editor: tú revisas y envías" },
  "Buscar resposta": { es: "Buscar respuesta" },
  "Mostrar na barra das Conversas": { es: "Mostrar en la barra de Conversaciones" },
  "Desmarcado, a resposta sai da barra das Conversas e continua no atalho /.": {
    es: "Sin marcar, la respuesta sale de la barra de Conversaciones y sigue en el atajo /.",
  },
  "sem próximo passo": { es: "sin próximo paso" },
  "Nenhuma resposta com esse nome.": { es: "Ninguna respuesta con ese nombre." },
  Contatos: { es: "Contactos" },
  // A CHAVE É O TEXTO PT-BR, então renomear um rótulo no registro de navegação
  // sem mexer aqui NÃO quebra teste nenhum — degrada em silêncio: `traduzir()`
  // devolve a chave ausente como português e o espanhol da barra lateral some.
  // "Kanban" saiu do menu (a tela virou "Funis"); "Etapas do funil" é o nome novo
  // da tela de configuração, que antes disputava "Funis" com ela.
  Funis: { es: "Embudos" },
  "Etapas do funil": { es: "Etapas del embudo" },
  "Tipos de agendamento": { es: "Tipos de cita" },
  Automação: { es: "Automatización" },
  Agentes: { es: "Agentes" },
  "Follow-ups": { es: "Seguimientos" },
  Roteadores: { es: "Enrutadores" },
  "Ver tudo em IA": { es: "Ver todo en IA" },
  "Abrir": { es: "Abrir" },
  "Não foi possível carregar este painel.": { es: "No se pudo cargar este panel." },
  "Nenhuma conversa nova nos últimos 30 dias.": { es: "Ninguna conversación nueva en los últimos 30 días." },
  "conversas novas": { es: "conversaciones nuevas" },
  "a IA resolveu sozinha": { es: "la IA resolvió sola" },
  "ficaram sem resposta": { es: "quedaron sin respuesta" },
  "passaram para a equipe": { es: "pasaron al equipo" },
  "até a primeira resposta": { es: "hasta la primera respuesta" },
  "IA sozinha": { es: "IA sola" },
  "Com a equipe": { es: "Con el equipo" },
  "Nenhuma consulta nesta semana.": { es: "Ninguna cita esta semana." },
  "Sem unidade": { es: "Sin unidad" },
  "comparecimento": { es: "asistencia" },
  "Marcadas": { es: "Agendadas" },
  "Confirmadas": { es: "Confirmadas" },
  "Realizadas": { es: "Realizadas" },
  "Canceladas": { es: "Canceladas" },
  "Nenhum funil ativo.": { es: "Ningún embudo activo." },
  "ganhos no mês": { es: "ganados en el mes" },
  "perdidos no mês": { es: "perdidos en el mes" },
  "vendido no mês": { es: "vendido en el mes" },
  "Nenhum lead aberto neste funil.": { es: "Ningún lead abierto en este embudo." },
  "Nenhum contato novo neste mês.": { es: "Ningún contacto nuevo este mes." },
  "Visão da clínica": { es: "Visión de la clínica" },
  "Não foi possível carregar os painéis. Tente novamente.": { es: "No se pudieron cargar los paneles. Inténtelo de nuevo." },
  "Conversas · últimos 30 dias": { es: "Conversaciones · últimos 30 días" },
  "Agenda da semana": { es: "Agenda de la semana" },
  "Origem dos pacientes · mês": { es: "Origen de los pacientes · mes" },
  "subiu em relação ao mês anterior": { es: "subió respecto al mes anterior" },
  "caiu em relação ao mês anterior": { es: "bajó respecto al mes anterior" },
  "Anúncio do Meta": { es: "Anuncio de Meta" },
  "WhatsApp": { es: "WhatsApp" },
  "Formulário ou site": { es: "Formulario o sitio" },
  "Prontuário": { es: "Historia clínica" },
  "Cadastro manual": { es: "Registro manual" },
  "Outros": { es: "Otros" },
  "Vendas": { es: "Ventas" },
  "Ver tudo em Vendas": { es: "Ver todo en Ventas" },
  "Mais": { es: "Más" },
  "Ver tudo": { es: "Ver todo" },
  "Cadastrar ou trocar credencial": { es: "Registrar o cambiar credencial" },
  "Gerenciar números em Conexões": { es: "Gestionar números en Conexiones" },
  "Telas de": { es: "Pantallas de" },
  // Abas no topo das telas que dividem uma entrada do menu (lib/navigation/menu.ts, FAMILIAS).
  "Abas de": { es: "Pestañas de" },
  "Assistente em números": { es: "Asistente en números" },
  "Mídias": { es: "Multimedia" },
  "Ver tudo em CRM": { es: "Ver todo en CRM" },
  "Ver tudo em Análise": { es: "Ver todo en Análisis" },
  Conexões: { es: "Conexiones" },
  Webhooks: { es: "Webhooks" },
  "Formulários e automações": { es: "Formularios y automatizaciones" },
  Desempenho: { es: "Rendimiento" },
  "Evolução da IA": { es: "Evolución de la IA" },
  "Audit Log": { es: "Registro de auditoría" },
  Configurações: { es: "Configuración" },
  Recolher: { es: "Contraer" },
  Buscar: { es: "Buscar" },

  // ─── Inbox: filtros e lista ───
  "Nenhuma conversa com esses filtros": { es: "Ninguna conversación con esos filtros" },
  "Ativos:": { es: "Activos:" },
  "Busca": { es: "Búsqueda" },
  "Etiqueta": { es: "Etiqueta" },
  "Buscar por nome, telefone ou última mensagem…": {
    es: "Buscar por nombre, teléfono o último mensaje…",
  },
  "Buscar mensagens…": { es: "Buscar mensajes…" },
  "Todos os números": { es: "Todos los números" },
  "Só Instagram": { es: "Solo Instagram" },
  "Só WhatsApp": { es: "Solo WhatsApp" },
  // #1274 — filtro por VÁRIAS etiquetas (E/OU). As duas entradas novas do menu
  // de etiqueta das TRÊS listas (Inbox, funil e contatos); o rótulo do item do
  // menu é a pergunta, e o "✓" que marca o modo corrente é um caractere, não uma
  // string traduzível.
  "Todas (E)": { es: "Todas (Y)" },
  "Qualquer uma (OU)": { es: "Cualquiera (O)" },
  "Apenas não lidos": { es: "Solo no leídos" },
  "Não lidos": { es: "No leídos" },
  Fila: { es: "Cola" },
  Minhas: { es: "Mías" },
  Todas: { es: "Todas" },
  Fechadas: { es: "Cerradas" },
  // O estado `archived` é terminal como `closed`, mas conta outra coisa: é a
  // pasta do histórico. Sem entrada própria, a aba "Arquivadas" apareceria
  // traduzida como "Cerradas" para um operador hispanofalante.
  Arquivadas: { es: "Archivadas" },
  // A aba da fila de `instagram_comments` (Task 8) — mesmo rótulo do título do
  // painel que ela abre.
  Comentários: { es: "Comentarios" },
  IA: { es: "IA" },
  "Sem mensagens": { es: "Sin mensajes" },
  "Nenhuma conversa": { es: "Ninguna conversación" },

  // ─── Inbox: cabeçalho e ações da conversa ───
  Assumir: { es: "Asumir" },
  "Deixar com o automático": { es: "Dejar al automático" },
  "Você deixa de ser o responsável e o automático volta a responder.": {
    es: "Dejas de ser el responsable y el automático vuelve a responder.",
  },
  Transferir: { es: "Transferir" },
  Lembrar: { es: "Recordar" },
  Fechar: { es: "Cerrar" },
  "Devolver ao automático": { es: "Devolver al automático" },

  // ─── Inbox: lote por seleção múltipla (porte do upstream #2909) ───
  "Ações em lote": { es: "Acciones en lote" },
  "1 conversa selecionada": { es: "1 conversación seleccionada" },
  "conversas selecionadas": { es: "conversaciones seleccionadas" },
  "Marcar como lida": { es: "Marcar como leída" },
  "Mais ações": { es: "Más acciones" },
  "Transferir para…": { es: "Transferir a…" },
  "Transferir a conversa selecionada": { es: "Transferir la conversación seleccionada" },
  "Cada conversa é transferida pelo mesmo caminho de sempre, com evento e auditoria próprios.": {
    es: "Cada conversación se transfiere por el mismo camino de siempre, con evento y auditoría propios.",
  },
  "Para quem": { es: "Para quién" },
  "Escolha um atendente": { es: "Elige un agente" },
  "Escolha para quem transferir.": { es: "Elige a quién transferir." },
  "Nenhum atendente disponível para transferir.": { es: "Ningún agente disponible para transferir." },
  "Selecionar conversa": { es: "Seleccionar conversación" },
  "Selecionar todas": { es: "Seleccionar todas" },
  "Arquivar 1 conversa?": { es: "¿Archivar 1 conversación?" },
  "Fechar 1 conversa?": { es: "¿Cerrar 1 conversación?" },
  "Arquivar {n} conversas?": { es: "¿Archivar {n} conversaciones?" },
  "Fechar {n} conversas?": { es: "¿Cerrar {n} conversaciones?" },
  "Fechar conversas": { es: "Cerrar conversaciones" },
  "Os atendimentos terminam e as conversas vão para o histórico. Se o paciente escrever de novo, a conversa volta.": {
    es: "Las atenciones terminan y las conversaciones van al historial. Si el paciente vuelve a escribir, la conversación regresa.",
  },
  "Os atendimentos terminam. Se o paciente escrever de novo, a conversa volta para a fila, e o automático pode responder.": {
    es: "Las atenciones terminan. Si el paciente vuelve a escribir, la conversación vuelve a la cola y el automático puede responder.",
  },
  "O r vale com o cursor na lista de conversas.": {
    es: "La r funciona con el cursor en la lista de conversaciones.",
  },
  "Selecionar todas as conversas visíveis": { es: "Seleccionar todas las conversaciones visibles" },
  Máximo: { es: "Máximo" },
  "conversas por chamada.": { es: "conversaciones por llamada." },
  fechadas: { es: "cerradas" },
  atualizadas: { es: "actualizadas" },
  "Recusada.": { es: "Rechazada." },

  // ─── Inbox: painel "Iniciar conversa" (porte do upstream #2838) ───
  "Iniciar conversa": { es: "Iniciar conversación" },
  "Nova conversa": { es: "Nueva conversación" },
  "Diga para quem e o que dizer.": { es: "Di para quién y qué decir." },
  "Telefone ou nome do contato": { es: "Teléfono o nombre del contacto" },
  "Contato existente": { es: "Contacto existente" },
  "Como o contato aparece no CRM": { es: "Cómo aparece el contacto en el CRM" },
  "Primeira mensagem": { es: "Primer mensaje" },
  "O que dizer ao contato (opcional)": { es: "Qué decirle al contacto (opcional)" },
  "Usar modelo de mensagem": { es: "Usar plantilla de mensaje" },
  "A conversa abre atribuída a você: a IA não assume este atendimento.": {
    es: "La conversación se abre asignada a ti: la IA no asume esta atención.",
  },
  "Criar conversa": { es: "Crear conversación" },
  "Nenhum contato encontrado": { es: "Ningún contacto encontrado" },
  "A conversa abriu, mas a primeira mensagem não pôde ser enviada.": {
    es: "La conversación se abrió, pero el primer mensaje no se pudo enviar.",
  },
  "A conversa neste número está com": { es: "La conversación en este número está con" },
  "outro atendente": { es: "otro agente" },

  // ─── Inbox: tarefas do atendimento (porte do upstream #2842) ───
  // ─── Quadro: perdido em lote (porte do upstream #2868) ───
  "Marcar como perdido…": { es: "Marcar como perdido…" },
  "marcado como perdido.": { es: "marcado como perdido." },
  "marcados como perdidos.": { es: "marcados como perdidos." },
  "Tarefas deste contato": { es: "Tareas de este contacto" },
  "Nenhuma tarefa em aberto. Anote o próximo passo combinado, com prazo e responsável.": {
    es: "Ninguna tarea abierta. Anota el próximo paso acordado, con plazo y responsable.",
  },
  Aberta: { es: "Abierta" },
  Fechada: { es: "Cerrada" },
  "Em atendimento": { es: "En atención" },
  "Aguardando atendente": { es: "Esperando agente" },
  "Automático atendendo": { es: "Automático atendiendo" },
  "Automático pausado": { es: "Automático pausado" },
  // Os motivos do silêncio (lib/inbox/comando-da-conversa.ts). "Automático
  // pausado" sozinho respondia a três situações que pedem ações diferentes:
  // alguém assumiu, o cliente inteiro está travado, ou foi pausa explícita.
  "Automático pausado — alguém assumiu": {
    es: "Automático pausado — alguien la asumió",
  },
  "Automático pausado para este cliente": {
    es: "Automático pausado para este cliente",
  },
  "Automático volta em instantes": { es: "El automático vuelve en instantes" },
  "Cliente pediu para não receber mensagens": { es: "El cliente pidió no recibir mensajes" },
  "Pausar o automático": { es: "Pausar el automático" },
  "Ver contato": { es: "Ver contacto" },

  // ─── Inbox: composer ───
  Responder: { es: "Responder" },
  "Nota interna": { es: "Nota interna" },
  "Escreva uma mensagem…": { es: "Escribe un mensaje…" },
  "Escreva uma nota interna… (só o time vê)": {
    es: "Escribe una nota interna… (solo la ve el equipo)",
  },
  Enviar: { es: "Enviar" },
  "Enviar modelo": { es: "Enviar plantilla" },
  "Escolha um modelo aprovado…": { es: "Elige una plantilla aprobada…" },

  // ─── Painel do contato ───
  CONTATO: { es: "CONTACTO" },
  "TAGS DA CONVERSA": { es: "ETIQUETAS DE LA CONVERSACIÓN" },
  "DEMANDAS ABERTAS": { es: "PEDIDOS ABIERTOS" },
  "LEADS RECENTES": { es: "LEADS RECIENTES" },
  "PEDIDOS RECENTES": { es: "PEDIDOS RECIENTES" },
  ATIVIDADE: { es: "ACTIVIDAD" },
  "Sem etiquetas.": { es: "Sin etiquetas." },
  "Sem leads.": { es: "Sin leads." },
  "Nenhum negócio aberto.": { es: "Ningún negocio abierto." },
  "Sem atividade.": { es: "Sin actividad." },
  "Nova etiqueta…": { es: "Nueva etiqueta…" },
  "Sem próximo passo definido": { es: "Sin próximo paso definido" },
  "Marcar próximo passo": { es: "Marcar próximo paso" },
  Lead: { es: "Lead" },
  Tag: { es: "Etiqueta" },

  // ─── Kanban ───
  "Apenas atrasados": { es: "Solo atrasados" },
  "Sem responsável": { es: "Sin responsable" },
  "Editar campos": { es: "Editar campos" },
  "Linha do tempo": { es: "Línea de tiempo" },
  "DADOS DO NEGÓCIO": { es: "DATOS DEL NEGOCIO" },
  Título: { es: "Título" },
  Descrição: { es: "Descripción" },
  "Fechamento previsto": { es: "Cierre previsto" },
  "Tags (separadas por vírgula)": { es: "Etiquetas (separadas por coma)" },
  Salvar: { es: "Guardar" },
  vazio: { es: "vacío" },
  "Abrir na tela de Conversas": { es: "Abrir en la pantalla de Conversaciones" },

  // ─── Contatos ───
  "Buscar contatos…": { es: "Buscar contactos…" },
  Nome: { es: "Nombre" },
  Telefone: { es: "Teléfono" },
  "Nenhum contato": { es: "Ningún contacto" },
  Bloqueado: { es: "Bloqueado" },
  "Quem converteu": { es: "Quién convirtió" },
  "Alguém da equipe": { es: "Alguien del equipo" },
  "Origem do lead": { es: "Origen del lead" },
  "IA do atendimento": { es: "IA de la atención" },
  "Escolha antes o paciente": { es: "Elija primero al paciente" },
  "Marcada pelo clique no anúncio.": { es: "Marcada por el clic en el anuncio." },
  "Nenhum profissional tem procedimento cadastrado.": { es: "Ningún profesional tiene un procedimiento registrado." },
  "Tirar o paciente e buscar outro": { es: "Quitar al paciente y buscar otro" },
  Conversar: { es: "Conversar" },
  Consultas: { es: "Consultas" },
  Próximas: { es: "Próximas" },
  Últimas: { es: "Últimas" },
  "Nenhuma consulta marcada.": { es: "Ninguna consulta agendada." },
  "Não deu para carregar as consultas.": { es: "No se pudieron cargar las consultas." },

  // ─── Conexões ───
  "Números por QR": { es: "Números por QR" },
  "API Oficial (Meta)": { es: "API Oficial (Meta)" },
  "Provedor parceiro": { es: "Proveedor asociado" },
  Conexão: { es: "Conexión" },
  "Modelos do parceiro": { es: "Plantillas del asociado" },
  "Templates da Meta": { es: "Plantillas de Meta" },
  Sincronizar: { es: "Sincronizar" },
  "Criar modelo": { es: "Crear plantilla" },
  Cancelar: { es: "Cancelar" },
  "Enviar para revisão": { es: "Enviar a revisión" },
  Reconectar: { es: "Reconectar" },
  Conectar: { es: "Conectar" },
  Desconectar: { es: "Desconectar" },
  "Fuso horário da janela": { es: "Huso horario de la ventana" },

  // ─── Estados e avisos que aparecem em várias telas ───
  "Carregando…": { es: "Cargando…" },
  "Ver mais": { es: "Ver más" },
  // Painel do contato das Conversas: a linha fechada dos campos do funil ("Campos · 9 de 26 preenchidos").
  Campos: { es: "Campos" },
  preenchidos: { es: "completados" },
  "não salvo": { es: "sin guardar" },
  "Ver menos": { es: "Ver menos" },
  "Esconder antigos": { es: "Ocultar antiguos" },
  "Mostrando também os ganhos e perdidos antigos.": { es: "Mostrando también los ganados y perdidos antiguos." },
  "Ganhos e perdidos: só os dos últimos 30 dias.": { es: "Ganados y perdidos: solo los de los últimos 30 días." },
  "Nenhum resultado": { es: "Ningún resultado" },
  Erro: { es: "Error" },
  Excluir: { es: "Eliminar" },
  Editar: { es: "Editar" },
  Voltar: { es: "Volver" },
  // ─── Configurações: hub, perfil e tenant ───
  "Dados inválidos.": { es: "Datos inválidos." },
  "Perfil atualizado.": { es: "Perfil actualizado." },
  "Organização atualizada.": { es: "Organización actualizada." },
  "Salvando…": { es: "Guardando…" },
  "Nome completo": { es: "Nombre completo" },
  "Trocar email — em breve.": { es: "Cambiar email — próximamente." },
  "Fuso horário": { es: "Huso horario" },
  "Avatar URL": { es: "URL de avatar" },
  "Upload de arquivo — em breve. Cole uma URL pública.": {
    es: "Subida de archivo — próximamente. Pega una URL pública.",
  },
  "Nome de exibição": { es: "Nombre para mostrar" },
  "Razão social": { es: "Razón social" },
  "E-mail do encarregado de dados (DPO)": { es: "Email del encargado de datos (DPO)" },
  "Limpeza automática de mídia antiga": { es: "Limpieza automática de multimedia antigua" },
  "Ligado: apaga a mídia com mais de {n} dias.": {
    es: "Activado: elimina la multimedia con más de {n} días.",
  },
  "Desligado: a mídia das conversas não é apagada por idade.": {
    es: "Desactivado: la multimedia de las conversaciones no se elimina por antigüedad.",
  },
  "Ao ligar, a mídia de mensagem com mais de {n} dias passa a ser apagada na próxima limpeza.": { es: "Al activarlo, los archivos de mensajes con más de {n} días se borrarán en la próxima limpieza." },
  "Há mudanças não salvas": { es: "Hay cambios sin guardar" },
  "Este acesso é só de leitura.": { es: "Este acceso es solo de lectura." },
  "Só um administrador da organização pode mudar estes dados.": { es: "Solo un administrador de la organización puede cambiar estos datos." },
  "Mídia apagada pela política de retenção.": { es: "Multimedia eliminada por la política de retención." },
  "Mídia apagada pela política de retenção ({n} dias)": {
    es: "Multimedia eliminada por la política de retención ({n} días)",
  },
  "Retenção de mídia (dias)": { es: "Retención de medios (días)" },
  "URL política de privacidade": { es: "URL de la política de privacidad" },
  "Motivos de perda extras (separados por vírgula)": {
    es: "Motivos de pérdida adicionales (separados por coma)",
  },
  "ex: Sem orçamento, Concorrente": { es: "ej.: Sin presupuesto, Competencia" },
  "Somam-se aos motivos padrão. Cada funil pode ter os seus.": { es: "Se suman a los motivos estándar. Cada embudo puede tener los suyos." },
  "Informações pessoais. Email só pode ser trocado em breve.": {
    es: "Información personal. El email solo se puede cambiar próximamente.",
  },
  "Dados da empresa, retenção de mídia, DPO. Admin only.": {
    es: "Datos de la empresa, retención de medios, DPO. Solo administradores.",
  },

  // ─── Hub de IA (NavHub: seções, rótulos e descrições) ───
  "Montar o agente": { es: "Configurar el agente" },
  "Ensinar o agente": { es: "Enseñar al agente" },
  "Acompanhar o agente": { es: "Acompañar al agente" },
  "Tudo que define quem atende por você — e como acompanhar o que ele faz.": {
    es: "Todo lo que define quién atiende por ti — y cómo seguir lo que hace.",
  },
  "Quem atende por você: instruções, modelo, ferramentas e publicação.": {
    es: "Quién atiende por ti: instrucciones, modelo, herramientas y publicación.",
  },
  "Como o agente retoma uma conversa que esfriou, para nenhuma morrer no silêncio.": {
    es: "Cómo el agente retoma una conversación que se enfrió, para que ninguna muera en silencio.",
  },
  "Qual agente pega qual conversa, e quando o humano assume.": {
    es: "Qué agente toma cada conversación y cuándo interviene una persona.",
  },
  "A chave do provedor de IA (as credenciais) que os agentes usam para pensar.": {
    es: "La clave del proveedor de IA (las credenciales) que los agentes usan para pensar.",
  },
  Provedores: { es: "Proveedores" },
  "Qual inteligência atende cada parte do sistema — e o que acontece se ela falhar.": {
    es: "Qué inteligencia atiende cada parte del sistema y qué ocurre si falla.",
  },
  Conhecimento: { es: "Conocimiento" },
  "Os materiais que o agente consulta antes de responder sobre o seu negócio.": {
    es: "Los materiales que el agente consulta antes de responder sobre tu negocio.",
  },
  Memória: { es: "Memoria" },
  "O que o agente já aprendeu sobre a sua operação e reaproveita.": {
    es: "Lo que el agente ya aprendió sobre tu operación y vuelve a utilizar.",
  },
  Skills: { es: "Skills" },
  "As ações que o agente pode executar sozinho durante o atendimento.": {
    es: "Las acciones que el agente puede ejecutar por sí solo durante la atención.",
  },
  "Os atendimentos que o agente conduziu, do início ao desfecho.": {
    es: "Las atenciones que el agente condujo, desde el inicio hasta el desenlace.",
  },
  "O que precisa da atenção da equipe.": { es: "Lo que necesita la atención del equipo." },
  Alertas: { es: "Alertas" },
  "Melhorias que a IA sugere para si mesma, esperando sua decisão.": {
    es: "Mejoras que la IA se propone a sí misma mientras espera tu decisión.",
  },
  "O que a IA fez — e, quando falhou, o que aconteceu e o que fazer.": {
    es: "Lo que hizo la IA y, cuando falló, qué ocurrió y qué hacer.",
  },
  "Quanto a IA consumiu e qual é o orçamento (teto de gasto) do mês.": {
    es: "Cuánto consumió la IA y cuál es el presupuesto (límite de gasto) del mes.",
  },

  // ─── Hub do CRM (NavHub: seções e subtítulo) ───
  //
  // As duas seções são a régua que decide o menu, escrita por extenso: o que se
  // abre todo dia fica no sidebar, o que se define uma vez fica só no hub.
  "O dia a dia da venda": { es: "El día a día de la venta" },
  "Preparar a venda": { es: "Preparar la venta" },
  "Onde a venda acontece — e o que você define uma vez para ela funcionar.": {
    es: "Donde ocurre la venta — y lo que defines una vez para que funcione.",
  },

  // ─── Hub da Análise (NavHub: seções e subtítulo) ───
  //
  // As duas seções são a régua do menu escrita por extenso: o que se pergunta
  // toda semana fica no sidebar, o que se visita de propósito fica só no hub.
  "Os números do período": { es: "Los números del período" },
  "O histórico que se consulta": { es: "El historial que se consulta" },
  "Como o negócio foi no período — e o histórico para quando alguém perguntar por quê.": {
    es: "Cómo fue el negocio en el período — y el historial para cuando alguien pregunte por qué.",
  },

  // ─── Hub de Configurações (NavHub: seções, rótulos e descrições das cards) ───
  "Sua conta": { es: "Tu cuenta" },
  "Sua empresa": { es: "Tu empresa" },
  "Dados e acesso": { es: "Datos y acceso" },
  Segurança: { es: "Seguridad" },
  Notificações: { es: "Notificaciones" },
  Equipe: { es: "Equipo" },
  "Distribuição de atendimento": { es: "Distribución de atención" },
  "Sua conta, os dados da empresa e quem tem acesso ao quê.": {
    es: "Tu cuenta, los datos de la empresa y quién tiene acceso a qué.",
  },
  "Seu nome, idioma, fuso horário e avatar.": {
    es: "Tu nombre, idioma, huso horario y avatar.",
  },
  "Verificação em duas etapas, códigos de recuperação e sessões.": {
    es: "Verificación en dos pasos, códigos de recuperación y sesiones.",
  },
  "Por onde e sobre o quê você quer ser avisado.": {
    es: "Por dónde y sobre qué quieres recibir avisos.",
  },
  "Guia do CRM": { es: "Guía del CRM" },
  "Passo a passo de cada tela, para a recepção, os atendentes, a gerência e os profissionais.": {
    es: "Paso a paso de cada pantalla, para la recepción, los agentes, la gerencia y los profesionales.",
  },
  "Quem trabalha aqui, com qual papel e quanta conversa cada um aguenta.": {
    es: "Quién trabaja aquí, con qué rol y cuántas conversaciones puede tomar cada uno.",
  },
  "Quem recebe cada cliente novo, e o que cada atendente enxerga.": {
    es: "Quién recibe cada cliente nuevo y qué ve cada agente.",
  },
  "Dados da empresa, retenção de dados e encarregado de LGPD.": {
    es: "Datos de la empresa, retención de datos y encargado de LGPD.",
  },
  "O nome e a cor que sua empresa mostra dentro do sistema.": {
    es: "El nombre y el color que tu empresa muestra dentro del sistema.",
  },
  "Plano e cobrança.": { es: "Plan y facturación." },
  "Pedidos de exportação e exclusão de dados feitos por clientes.": {
    es: "Solicitudes de exportación y eliminación de datos hechas por clientes.",
  },
  "Chaves para outro sistema conversar com o seu CRM.": {
    es: "Claves para que otro sistema converse con tu CRM.",
  },
  // ─── Shell persistente (sidebar, topbar, ⌘K, menu do usuário) ───
  "Navegação principal": { es: "Navegación principal" },
  "Expandir sidebar": { es: "Expandir barra lateral" },
  "Recolher sidebar": { es: "Contraer barra lateral" },
  Versão: { es: "Versión" },
  versão: { es: "versión" },
  "Nova versão": { es: "Nueva versión" },
  disponível: { es: "disponible" },
  "Abrir navegação": { es: "Abrir navegación" },
  "Buscar telas": { es: "Buscar pantallas" },
  "Buscar telas do sistema…": { es: "Buscar pantallas del sistema…" },
  Telas: { es: "Pantallas" },
  // A busca ⌘K acha também contatos e conversas (item 233).
  "Buscar telas, contatos e conversas…": { es: "Buscar pantallas, contactos y conversaciones…" },
  "Resultados da busca": { es: "Resultados de la búsqueda" },
  // O gatilho da busca no topo mostra RETICENCIA ASCII desde antes do i18n
  // (`Buscar...`). A chave e o byte que a tela ja mostrava: trocar por "…"
  // aqui mudaria a tela de quem usa em portugues — que e o unico jeito de
  // esta feature piorar alguma coisa.
  "Buscar...": { es: "Buscar..." },
  "Buscar tela": { es: "Buscar pantalla" },
  "Pular para o conteúdo": { es: "Saltar al contenido" },
  // Grupos do menu por tarefa (lib/navigation/menu.ts) e o cartão de quem está logado.
  "Assistente": { es: "Asistente" },
  "Pendências": { es: "Pendientes" },
  "Atendimento e vendas": { es: "Atención y ventas" },
  "Clínica": { es: "Clínica" },
  "Minha conta": { es: "Mi cuenta" },
  "Leitura": { es: "Lectura" },
  // Rotulo so-para-leitor-de-tela do X de fechar em Dialog e Sheet. Ele esta
  // em INGLES no produto desde o shadcn, e continua: traduzi-lo mudaria o
  // portugues. Consertar o rotulo pt-BR e mudanca de UX, com PR proprio.
  Close: { es: "Cerrar" },
  "Menu do usuário": { es: "Menú del usuario" },
  Sair: { es: "Cerrar sesión" },
  "Central de avisos": { es: "Central de avisos" },
  // Lembrete de caso parado, em Configurações › Distribuição de atendimento (migration 0397; porte do original #3399, ideia de @Atlasads no #2584).
  "Lembrete de caso parado": { es: "Recordatorio de caso detenido" },
  "Quando um caso espera uma decisão da equipe, a Central de avisos volta a avisar. O relógio começa quando o caso chega à equipe e recomeça quando o cliente responde.": {
    es: "Cuando un caso espera una decisión del equipo, la Central de avisos vuelve a avisar. El reloj empieza cuando el caso llega al equipo y se reinicia cuando el cliente responde.",
  },
  "Lembrar a equipe dos casos parados": { es: "Recordar al equipo los casos detenidos" },
  "Lembrar a cada": { es: "Recordar cada" },
  "Avisos por espera": { es: "Avisos por espera" },
  "Salvar lembrete": { es: "Guardar recordatorio" },
  "Lembrete de caso parado salvo.": { es: "Recordatorio de caso detenido guardado." },
  "Não foi possível salvar o lembrete de caso parado.": { es: "No se pudo guardar el recordatorio de caso detenido." },
  "1 dia": { es: "1 día" },
  "1 hora": { es: "1 hora" },
  "{n} dias": { es: "{n} días" },
  "{n} horas": { es: "{n} horas" },
  "para você": { es: "para ti" },
  // ─── Agentes de IA: lista ───
  "Agents de IA": { es: "Agentes de IA" },
  "Configure o comportamento dos agents que respondem no WhatsApp.": {
    es: "Configura el comportamiento de los agentes que responden en WhatsApp.",
  },
  "Nenhum agent configurado": { es: "Ningún agente configurado" },
  "Crie um agent para responder a conversas no WhatsApp com IA. Você configura prompt, tools, gatilhos e janela de contexto.": {
    es: "Crea un agente para responder conversaciones de WhatsApp con IA. Configuras el prompt, las herramientas, los disparadores y la ventana de contexto.",
  },
  "Novo agente": { es: "Nuevo agente" },
  "Nenhum agent corresponde aos filtros atuais.": {
    es: "Ningún agente coincide con los filtros actuales.",
  },
  "Buscar por nome…": { es: "Buscar por nombre…" },
  "Buscar agents": { es: "Buscar agentes" },
  "Filtrar por status": { es: "Filtrar por estado" },
  Status: { es: "Estado" },
  status: { es: "estado" },
  Todos: { es: "Todos" },
  Publicado: { es: "Publicado" },
  Rascunho: { es: "Borrador" },
  Pausado: { es: "Pausado" },
  Principal: { es: "Principal" },
  Arquivado: { es: "Archivado" },
  Inválido: { es: "Inválido" },
  default: { es: "predeterminado" },
  "Incluir arquivados": { es: "Incluir archivados" },
  "Menu de ações": { es: "Menú de acciones" },
  Duplicar: { es: "Duplicar" },
  Renomear: { es: "Renombrar" },
  Despausar: { es: "Reanudar" },
  Pausar: { es: "Pausar" },
  Arquivar: { es: "Archivar" },
  "Agent duplicado.": { es: "Agente duplicado." },
  "Agent reativado.": { es: "Agente reactivado." },
  "Agent pausado.": { es: "Agente pausado." },
  "Agent arquivado.": { es: "Agente archivado." },
  Falha: { es: "Error" },
  "Erro ao executar ação.": { es: "Error al ejecutar la acción." },
  "O agent padrão da organização não pode ser arquivado.": {
    es: "El agente predeterminado de la organización no se puede archivar.",
  },
  "O agent deixa de responder gatilhos e some das listas ativas. Versões publicadas são preservadas para auditoria. Não é possível desarquivar pela UI nesta versão.": {
    es: "El agente deja de responder disparadores y desaparece de las listas activas. Las versiones publicadas se conservan para auditoría. No es posible desarchivar desde la interfaz en esta versión.",
  },
  "Renomear agent": { es: "Renombrar agente" },
  "Apenas o nome interno muda. Versões publicadas e histórico são preservados.": {
    es: "Solo cambia el nombre interno. Las versiones publicadas y el historial se conservan.",
  },
  "Renomeado.": { es: "Renombrado." },
  "Modelo da versão publicada — é o que atende o cliente.": {
    es: "Modelo de la versión publicada — es el que atiende al cliente.",
  },
  "Modelo do cadastro; nenhuma versão publicada ainda.": {
    es: "Modelo del registro; todavía no hay versión publicada.",
  },
  Tipo: { es: "Tipo" },
  Prioridade: { es: "Prioridad" },
  Visualizar: { es: "Ver" },
  // ─── Agentes de IA: editor de detalhe (AgentForm) ───
  "Dê um nome para este agente.": { es: "Ponle un nombre a este agente." },
  "O nome pode ter até 120 caracteres.": { es: "El nombre puede tener hasta 120 caracteres." },
  "Escreva as instruções do agente (pelo menos uma frase).": {
    es: "Escribe las instrucciones del agente (al menos una frase).",
  },
  "As instruções têm": { es: "Las instrucciones tienen" },
  "caracteres, e o máximo é 20.000. Corte": {
    es: "caracteres, y el máximo es 20.000. Recorta",
  },
  "para conseguir salvar.": { es: "para poder guardar." },
  "Escolha o modelo de inteligência artificial.": {
    es: "Elige el modelo de inteligencia artificial.",
  },
  "Escolha a chave de acesso da empresa de inteligência artificial.": {
    es: "Elige la clave de acceso de la empresa de inteligencia artificial.",
  },
  "Esta instalação não tem chave de": { es: "Esta instalación no tiene clave de" },
  "Escolha outra empresa de IA ou cadastre uma chave.": {
    es: "Elige otra empresa de IA o registra una clave.",
  },
  "Escolha por qual número de WhatsApp ele atende.": {
    es: "Elige por cuál número de WhatsApp atiende.",
  },
  "Escolha por qual número de WhatsApp ele atende. O rascunho está salvo; conecte um número em Configurações › Conexões e volte aqui para publicar.":
    {
      es: "Elige por cuál número de WhatsApp atiende. El borrador está guardado; conecta un número en Configuración › Conexiones y vuelve aquí para publicar.",
    },
  "Nenhum número conectado ainda — o rascunho salva sem ele.": {
    es: "Ningún número conectado todavía — el borrador se guarda sin él.",
  },
  "Conectar WhatsApp": { es: "Conectar WhatsApp" },
  "para poder publicar.": { es: "para poder publicar." },
  "Escolha o número para poder publicar. Sem ele, o rascunho salva mas não atende.": {
    es: "Elige el número para poder publicar. Sin él, el borrador se guarda pero no atiende.",
  },
  "Máximo de": { es: "Máximo de" },
  "capacidades por agente.": { es: "capacidades por agente." },
  "Campo inválido.": { es: "Campo inválido." },
  "Salve o agent antes de publicar.": { es: "Guarda el agente antes de publicar." },
  "Sem rascunho para publicar.": { es: "No hay borrador para publicar." },
  "Resolva os erros do formulário.": { es: "Resuelve los errores del formulario." },
  "Salve o rascunho antes de publicar.": { es: "Guarda el borrador antes de publicar." },
  Credencial: { es: "Credencial" },
  "ainda não validada": { es: "todavía no validada" },
  inválida: { es: "inválida" },
  "Número WhatsApp não está conectado (status:": {
    es: "Número de WhatsApp no está conectado (estado:",
  },
  "Formulário inválido.": { es: "Formulario inválido." },
  "salvo.": { es: "guardado." },
  "Validação falhou.": { es: "La validación falló." },
  "Agent criado.": { es: "Agente creado." },
  "Falha ao publicar:": { es: "Error al publicar:" },
  "publicada e ativa.": { es: "publicada y activa." },
  Novo: { es: "Nuevo" },
  "O rascunho v": { es: "El borrador v" },
  " é anterior a esta versão e foi superado por ela — ele continua no Histórico.": {
    es: " es anterior a esta versión y fue superada por ella — sigue en el Historial.",
  },
  "(rascunho v": { es: "(borrador v" },
  " superado)": { es: " superado)" },
  "· editando a v": { es: "· editando la v" },
  "Sem versão": { es: "Sin versión" },
  "Descartar alterações": { es: "Descartar cambios" },
  "Salvar rascunho": { es: "Guardar borrador" },
  "Criar agente": { es: "Crear agente" },
  "Publicar v": { es: "Publicar v" },
  Publicar: { es: "Publicar" },
  "Publicando…": { es: "Publicando…" },
  "Papéis do agente": { es: "Roles del agente" },
  "Conversa com o cliente": { es: "Conversa con el cliente" },
  "Organiza o sistema": { es: "Organiza el sistema" },
  "Confere antes de enviar": { es: "Revisa antes de enviar" },
  "Quem é este agente": { es: "Quién es este agente" },
  "Ordem de preferência (0 a 1000)": { es: "Orden de preferencia (0 a 1000)" },
  "Quando mais de um agente puder atender a mesma conversa, o de número maior tenta primeiro. Se você só tem um agente, pode deixar como está.": {
    es: "Cuando más de un agente pueda atender la misma conversación, el de número mayor lo intenta primero. Si solo tienes un agente, puedes dejarlo como está.",
  },
  "A inteligência que ele usa": { es: "La inteligencia que usa" },
  "Empresa de inteligência artificial": { es: "Empresa de inteligencia artificial" },
  "Credencial selecionada está com status": {
    es: "La credencial seleccionada tiene el estado",
  },
  ". Publish bloqueado até validar.": { es: ". Publicación bloqueada hasta validar." },
  "Por qual número ele atende": { es: "Por cuál número atiende" },
  "Este agente é acionado pelo roteador": { es: "Este agente se activa mediante el enrutador" },
  "— o campo de número abaixo não se aplica.": {
    es: "— el campo de número de abajo no aplica.",
  },
  "Número conectado": { es: "Número conectado" },
  "Selecione um número": { es: "Selecciona un número" },
  "Nenhum número conectado": { es: "Ningún número conectado" },
  "Freios de segurança": { es: "Frenos de seguridad" },
  "Ações por atendimento (1 a 25)": { es: "Acciones por atención (1 a 25)" },
  "Volume de texto por atendimento": { es: "Volumen de texto por atención" },
  "Custo máximo por atendimento (centavos de dólar)": { es: "Costo máximo por atención (centavos de dólar)" },
  "Mensagens anteriores que ele lê": { es: "Mensajes anteriores que lee" },
  "Tamanho máximo desse histórico": { es: "Tamaño máximo de ese historial" },
  "Pausa entre uma resposta e a próxima (segundos)": { es: "Pausa entre una respuesta y la siguiente (segundos)" },
  "Vazio = sem pausa": { es: "Vacío = sin pausa" },
  "Depois que a IA responde uma conversa, ela só responde de novo depois desse tempo. O que o cliente escrever nesse meio-tempo é respondido junto. Vazio ou 0 = sem pausa (máximo 600 segundos).": {
    es: "Después de que la IA responde una conversación, solo vuelve a responder pasado este tiempo. Lo que el cliente escriba mientras tanto se responde junto. Vacío o 0 = sin pausa (máximo 600 segundos).",
  },
  "As instruções dele": { es: "Sus instrucciones" },
  "Estilo de resposta": { es: "Estilo de respuesta" },
  "Responder em várias mensagens curtas (como uma pessoa digita)": {
    es: "Responder en varios mensajes cortos (como escribe una persona)",
  },
  "Em vez de um bloco único, a resposta sai em bolhas separadas, espaçadas pelo mesmo ritmo anti-banimento do envio. O agente também é instruído a escrever em parágrafos curtos.": {
    es: "En vez de un solo bloque, la respuesta sale en burbujas separadas, espaciadas con el mismo ritmo anti-bloqueo del envío. Al agente también se le indica que escriba en párrafos cortos.",
  },
  "Tamanho máximo por bolha (80–4000)": { es: "Tamaño máximo por burbuja (80–4000)" },
  "O que o agente pode fazer": { es: "Lo que el agente puede hacer" },
  "Ligue por jornada de trabalho. O agente só consegue fazer o que estiver ligado aqui — e o que estiver ligado, ele fará sozinho durante o atendimento.": {
    es: "Actívalo según la jornada de trabajo. El agente solo puede hacer lo que esté activado aquí — y lo que esté activado, lo hará solo durante la atención.",
  },
  "Quando ele entra em ação": { es: "Cuándo entra en acción" },
  "Passar para uma pessoa": { es: "Pasar a una persona" },
  "Deixar o agente chamar uma pessoa quando perceber que não é caso dele": {
    es: "Dejar que el agente llame a una persona cuando note que no es un caso suyo",
  },
  "Pedir ajuda sem sair da conversa": { es: "Pedir ayuda sin salir de la conversación" },
  "Deixar o agente pedir uma tarefa a alguém e seguir conversando": {
    es: "Dejar que el agente pida una tarea a alguien y siga conversando",
  },
  "Diferente de passar a conversa: aqui o agente continua atendendo. Quando esbarra em algo que só uma pessoa resolve — aprovar um desconto, por exemplo — ele abre um pedido interno e retoma assim que for respondido.": {
    es: "A diferencia de transferir la conversación: aquí el agente sigue atendiendo. Cuando se topa con algo que solo una persona puede resolver — aprobar un descuento, por ejemplo — abre un pedido interno y retoma en cuanto se lo respondan.",
  },
  "Follow-up": { es: "Seguimiento" },
  "Retomar sozinho quem parou de responder, para o interessado não sumir sem ninguém perceber.": {
    es: "Retomar solo a quien dejó de responder, para que el interesado no desaparezca sin que nadie lo note.",
  },
  "Habilitar gatilhos automáticos de follow-up": {
    es: "Habilitar disparadores automáticos de seguimiento",
  },
  "Os fluxos abaixo só entram em ação para um cliente se este agente estiver publicado com follow-up habilitado.": {
    es: "Los flujos de abajo solo entran en acción para un cliente si este agente está publicado con el seguimiento habilitado.",
  },
  // ─── Agentes de IA: seletor de modelo, capacidades, credencial, handoff ───
  Modelo: { es: "Modelo" },
  "Selecione um modelo": { es: "Selecciona un modelo" },
  "Digite o identificador do modelo": { es: "Escribe el identificador del modelo" },
  "Nenhum modelo disponível": { es: "Ningún modelo disponible" },
  "Nenhuma capacidade disponível ainda para esta jornada.": {
    es: "Todavía no hay capacidades disponibles para esta jornada.",
  },
  "capacidade ligada": { es: "capacidad activada" },
  "capacidades ligadas": { es: "capacidades activadas" },
  de: { es: "de" },
  "Carregando as capacidades…": { es: "Cargando las capacidades…" },
  "Não foi possível carregar as capacidades. Recarregue a página.": {
    es: "No se pudieron cargar las capacidades. Recarga la página.",
  },
  "Limite atingido. Desligue algo para ligar outra coisa.": {
    es: "Alcanzaste el límite. Desactiva algo para activar otra cosa.",
  },
  "Acima disso o agente erra na hora de escolher o que usar.": {
    es: "Por encima de esto, el agente se equivoca al elegir qué usar.",
  },
  "Ligar este pacote passaria de": { es: "Activar este paquete pasaría de" },
  "capacidades (faltam": { es: "capacidades (faltan" },
  vaga: { es: "cupo" },
  vagas: { es: "cupos" },
  "). Desligue um pacote que você usa menos antes.": {
    es: "). Desactiva un paquete que uses menos antes.",
  },
  "Você já ligou": { es: "Ya activaste" },
  "capacidades. Desligue uma antes de ligar outra.": {
    es: "capacidades. Desactiva una antes de activar otra.",
  },
  "Só ligando uma a uma — o pacote não liga por você:": {
    es: "Solo activándolas una por una — el paquete no las activa por ti:",
  },
  "Esconder a lista completa": { es: "Ocultar la lista completa" },
  "Escolher uma a uma (modo avançado)": { es: "Elegir una por una (modo avanzado)" },
  "Cada linha é uma capacidade. O nome em cinza é como ela aparece para quem integra o sistema por fora.": {
    es: "Cada línea es una capacidad. El nombre en gris es como aparece para quien integra el sistema por fuera.",
  },
  "Uma capacidade ligada não existe mais": { es: "Una capacidad activada ya no existe" },
  "capacidades ligadas não existem mais": { es: "capacidades activadas ya no existen" },
  "nesta versão do sistema (": { es: "en esta versión del sistema (" },
  "). Elas continuam salvas, mas o agente não consegue usá-las.": {
    es: "). Siguen guardadas, pero el agente no puede usarlas.",
  },
  Desligar: { es: "Desactivar" },
  "essa capacidade": { es: "esa capacidad" },
  "essas capacidades": { es: "esas capacidades" },
  parcial: { es: "parcial" },
  "Chave de acesso": { es: "Clave de acceso" },
  "Escolha uma chave": { es: "Elige una clave" },
  "A chave desta instalação": { es: "La clave de esta instalación" },
  validada: { es: "validada" },
  validando: { es: "validando" },
  "não validada": { es: "no validada" },
  inativa: { es: "inactiva" },
  "Nenhuma credencial": { es: "Ninguna credencial" },
  cadastrada: { es: "registrada" },
  "Cadastrar credencial": { es: "Registrar credencial" },
  "em Configurações › Chaves de acesso à IA.": { es: "en Configuración › Claves de acceso a la IA." },
  "Palavras que chamam uma pessoa na hora": { es: "Palabras que llaman a una persona al instante" },
  Remover: { es: "Quitar" },
  "Sem palavras-chave.": { es: "Sin palabras clave." },
  "Digite uma expressão e aperte Enter": { es: "Escribe una expresión y presiona Enter" },
  Adicionar: { es: "Agregar" },
  // ─── Agentes de IA: funis do agente, fluxos de follow-up ───
  "Em que negócios ele pode mexer": { es: "En qué negocios puede intervenir" },
  "Marque os funis que este assistente cuida. Ele conversa com qualquer cliente, mas só move, edita ou encerra negócio dos funis marcados aqui.": {
    es: "Marca los embudos que este asistente gestiona. Conversa con cualquier cliente, pero solo mueve, edita o cierra negocios de los embudos marcados aquí.",
  },
  "Você ainda não tem nenhum funil. Crie um em Funis para poder liberar o assistente.": {
    es: "Todavía no tienes ningún embudo. Crea uno en Embudos para poder habilitar al asistente.",
  },
  "(é para cá que vão as conversas novas)": {
    es: "(aquí es donde van las conversaciones nuevas)",
  },
  "— ele não sabe organizar este funil ainda": {
    es: "— todavía no sabe organizar este embudo",
  },
  "Sem nenhum funil marcado, ele conversa com os clientes normalmente, mas não mexe em negócio nenhum — nem move, nem encerra, nem marca.": {
    es: "Sin ningún embudo marcado, conversa con los clientes con normalidad, pero no interviene en ningún negocio — no mueve, no cierra, no marca.",
  },
  "Você marcou": { es: "Marcaste" },
  ", mas ninguém disse ao assistente o que cada etapa desse funil significa — ele vai atender e deixar os negócios parados onde estão.": {
    es: ", pero nadie le dijo al asistente qué significa cada etapa de ese embudo — va a atender y va a dejar los negocios detenidos donde están.",
  },
  "funis em que ninguém disse ao assistente o que cada etapa significa — ele vai atender e deixar os negócios parados onde estão.": {
    es: "embudos en los que nadie le dijo al asistente qué significa cada etapa — va a atender y va a dejar los negocios detenidos donde están.",
  },
  " Isso se configura em Configurações › Etapas do funil.": {
    es: " Esto se configura en Configuración › Etapas del embudo.",
  },
  "As conversas novas viram negócio em": {
    es: "Las conversaciones nuevas se convierten en negocio en",
  },
  ", que não está marcado. O assistente vai atender e os negócios vão se acumular ali sem que ele possa organizá-los.": {
    es: ", que no está marcado. El asistente va a atender y los negocios se van a acumular ahí sin que pueda organizarlos.",
  },
  "Carregando fluxos publicados…": { es: "Cargando flujos publicados…" },
  "Erro ao carregar fluxos.": { es: "Error al cargar los flujos." },
  "Nenhum fluxo publicado ainda.": { es: "Todavía no hay ningún flujo publicado." },
  "Publique um fluxo de follow-up": { es: "Publica un flujo de seguimiento" },
  "para vinculá-lo.": { es: "para vincularlo." },
  "Fluxos publicados": { es: "Flujos publicados" },
  "Máximo de 20 fluxos por agent.": { es: "Máximo de 20 flujos por agente." },
  // ─── Agentes de IA: gatilhos e painel de segurança ───
  "O que faz ele responder": { es: "Qué hace que responda" },
  "Uma mensagem nova do cliente": { es: "Un mensaje nuevo del cliente" },
  "Não responder em grupos": { es: "No responder en grupos" },
  "Não responder às mensagens que saem do seu próprio número": {
    es: "No responder a los mensajes que salen de su propio número",
  },
  "Só responder quando a mensagem falar de algo específico (opcional)": {
    es: "Solo responder cuando el mensaje hable de algo específico (opcional)",
  },
  "Ex.: pedido|status|orçamento": { es: "Ej.: pedido|estado|presupuesto" },
  "Deixe em branco para o agente responder a tudo. Se preencher, ele só entra quando a mensagem contiver uma dessas palavras — separe por barra vertical (|). Aceita expressão regular, para quem já conhece.": {
    es: "Déjalo en blanco para que el agente responda a todo. Si lo completas, solo interviene cuando el mensaje contenga alguna de esas palabras — sepáralas con una barra vertical (|). Acepta expresión regular, para quien ya la conozca.",
  },
  "Quantos atendimentos ao mesmo tempo": { es: "Cuántas atenciones al mismo tiempo" },
  "Um de cada vez por conversa": { es: "Una a la vez por conversación" },
  "Um de cada vez por cliente": { es: "Una a la vez por cliente" },
  "Só atender em horário de funcionamento": { es: "Solo atender en horario de funcionamiento" },
  // Retomar ao devolver (porte do upstream #5105).
  "Continuar a conversa assim que a equipe devolver ao automático": {
    es: "Continuar la conversación en cuanto el equipo la devuelva al automático",
  },
  "Quando alguém da equipe atende, manda a última mensagem (um orçamento, por exemplo) e clica em Devolver ao automático, o agente continua dali na hora, sem esperar o cliente escrever. Ele não fala se o cliente já respondeu, se a conversa tem um follow-up em andamento ou se o contato está marcado para atendimento humano.": {
    es: "Cuando alguien del equipo atiende, envía el último mensaje (un presupuesto, por ejemplo) y hace clic en Devolver al automático, el agente continúa desde ahí al instante, sin esperar a que el cliente escriba. No habla si el cliente ya respondió, si la conversación tiene un seguimiento en curso o si el contacto está marcado para atención humana.",
  },
  "Mensagem fora do horário (opcional)": { es: "Mensaje fuera del horario (opcional)" },
  "Ex.: Nosso atendimento funciona de segunda a sexta, das 8h às 18h. Recebemos sua mensagem e respondemos no próximo horário de atendimento.": {
    es: "Ej.: Nuestra atención funciona de lunes a viernes, de 8h a 18h. Recibimos su mensaje y respondemos en el próximo horario de atención.",
  },
  "Quando o cliente escrever fora do horário, esta mensagem é enviada na hora — uma vez por cliente por período fechado, e nunca para quem pediu para parar. Deixe em branco para não enviar.": {
    es: "Cuando el cliente escriba fuera del horario, este mensaje se envía al instante — una vez por cliente por período cerrado, y nunca para quien pidió dejar de recibir. Déjelo en blanco para no enviar.",
  },
  Início: { es: "Inicio" },
  Fim: { es: "Fin" },
  Dias: { es: "Días" },
  Dom: { es: "Dom" },
  Seg: { es: "Lun" },
  Ter: { es: "Mar" },
  Qua: { es: "Mié" },
  Qui: { es: "Jue" },
  Sex: { es: "Vie" },
  Sáb: { es: "Sáb" },
  "Isto não se desliga.": { es: "Esto no se puede desactivar." },
  "carregando…": { es: "cargando…" },
  Ligada: { es: "Activada" },
  Desligada: { es: "Desactivada" },
  "— vem da configuração do servidor": { es: "— viene de la configuración del servidor" },
  "Ligada por você": { es: "Activada por ti" },
  "Desligada por você": { es: "Desactivada por ti" },
  Custa: { es: "Cuesta" },
  ". O modelo usado se escolhe em": { es: ". El modelo usado se elige en" },
  "Provedores de IA": { es: "Proveedores de IA" },
  "Modelo padrão": { es: "Modelo predeterminado" },
  "Vale em todo ponto que você não configurou individualmente — hoje,": {
    es: "Vale en todo punto que no configuraste individualmente — hoy,",
  },
  "Trocar aqui muda todos eles de uma vez.": {
    es: "Cambiar aquí los cambia todos de una vez.",
  },
  "Salvar padrão": { es: "Guardar predeterminado" },
  "O padrão agora é": { es: "El predeterminado ahora es" },
  "pontos precisam de um modelo especialista (embedding ou áudio) e não seguem este padrão — configure cada um abaixo:": {
    es: "puntos necesitan un modelo especialista (embedding o audio) y no siguen este predeterminado — configurá cada uno abajo:",
  },
  "Antes de cada mensagem sair": { es: "Antes de que cada mensaje salga" },
  "O assistente escreve, e o sistema confere. São": {
    es: "El asistente escribe, y el sistema revisa. Son",
  },
  "verificações, nesta ordem — a primeira que barra interrompe as seguintes, e o assistente recebe de volta o motivo para reescrever.": {
    es: "verificaciones, en este orden — la primera que bloquea interrumpe las siguientes, y el asistente recibe de vuelta el motivo para reescribir.",
  },
  "Antes de o assistente ler": { es: "Antes de que el asistente lea" },
  "Esta roda sobre a mensagem que chega, antes das outras — por isso aparece separada.": {
    es: "Esta corre sobre el mensaje que llega, antes que las demás — por eso aparece por separado.",
  },
  // ─── Agentes de IA: papel Operador, propostas, diálogo de publicação ───
  "Nenhuma conversa passou por aqui nos últimos": {
    es: "Ninguna conversación pasó por aquí en los últimos",
  },
  "dias. Assim que o assistente atender alguém, o que ele organizar aparece nesta área.": {
    es: "días. En cuanto el asistente atienda a alguien, lo que organice aparece en esta área.",
  },
  "Como está indo (últimos": { es: "Cómo va (últimos" },
  "dias)": { es: "días)" },
  "Organizou o sistema em": { es: "Organizó el sistema en" },
  "conversas.": { es: "conversaciones." },
  De: { es: "De" },
  "promessas feitas ao cliente,": { es: "promesas hechas al cliente," },
  "ficaram com um responsável": { es: "quedaron con un responsable" },
  " — e ": { es: " — y " },
  " não.": { es: " no." },
  "Elas aparecem na Central de avisos, uma por conversa.": {
    es: "Aparecen en la Central de avisos, una por conversación.",
  },
  Em: { es: "En" },
  "delas o assistente tinha algo a registrar e nenhuma capacidade marcada para isso — o que resolve é marcar abaixo o que ele pode fazer.": {
    es: "de ellas el asistente tenía algo que registrar y ninguna capacidad marcada para eso — lo que lo resuelve es marcar abajo lo que puede hacer.",
  },
  "Deixar o agente organizar o sistema depois de cada conversa": {
    es: "Dejar que el agente organice el sistema después de cada conversación",
  },
  "Quem conversa com o cliente é uma coisa; quem mantém o sistema em dia é outra. Separar os dois evita que o assistente comente com o cliente o que está fazendo por dentro — e é o que faz ele realmente registrar, em vez de só responder bem.": {
    es: "Quien conversa con el cliente es una cosa; quien mantiene el sistema al día es otra. Separar los dos evita que el asistente le comente al cliente lo que está haciendo por dentro — y es lo que hace que realmente registre, en vez de solo responder bien.",
  },
  "Com isto desligado:": { es: "Con esto desactivado:" },
  "o assistente continua atendendo e o básico continua sendo registrado sozinho — a etapa do cliente, o retorno que ele prometeu e o histórico da conversa.": {
    es: "el asistente sigue atendiendo y lo básico se sigue registrando solo — la etapa del cliente, el retorno que prometió y el historial de la conversación.",
  },
  "O que ele deixa de fazer é": { es: "Lo que deja de hacer es" },
  "decidir sobre a operação": { es: "decidir sobre la operación" },
  ": abrir chamados, distribuir para a pessoa certa, organizar marcadores e etapas. Isso passa a ser trabalho de alguém do time.": {
    es: ": abrir tickets, distribuir a la persona correcta, organizar etiquetas y etapas. Eso pasa a ser trabajo de alguien del equipo.",
  },
  "A inteligência que ele usa para organizar": { es: "La inteligencia que usa para organizar" },
  "Pode ser diferente da que conversa. Organizar o sistema é uma tarefa mais mecânica que atender uma pessoa — costuma sair bem com um modelo mais barato.": {
    es: "Puede ser diferente de la que conversa. Organizar el sistema es una tarea más mecánica que atender a una persona — suele funcionar bien con un modelo más barato.",
  },
  "A mesma que conversa": { es: "El mismo que conversa" },
  "Usar a mesma que conversa": { es: "Usar el mismo que conversa" },
  "O que ele pode mexer no sistema": { es: "Lo que puede modificar en el sistema" },
  "Esta lista é só deste papel — nada aqui é usado enquanto ele conversa com o cliente. Ligue por jornada de trabalho.": {
    es: "Esta lista es solo de este rol — nada aquí se usa mientras conversa con el cliente. Actívalo según la jornada de trabajo.",
  },
  "Sem nada marcado, ele ainda avisa você quando o assistente prometer algo a um cliente e ninguém cumprir — mas não consegue resolver sozinho.": {
    es: "Sin nada marcado, igual te avisa cuando el asistente le prometa algo a un cliente y nadie lo cumpla — pero no puede resolverlo solo.",
  },
  "Regra de playbook": { es: "Regla de playbook" },
  "Caso exemplar": { es: "Caso ejemplar" },
  "Gatilho de reengajamento": { es: "Disparador de reenganche" },
  "Memória da organização": { es: "Memoria de la organización" },
  "Proposta aplicada como memória da organização.": {
    es: "Propuesta aplicada como memoria de la organización.",
  },
  "Proposta aplicada como versão nova do agente.": {
    es: "Propuesta aplicada como versión nueva del agente.",
  },
  "Não foi possível aplicar a proposta.": { es: "No se pudo aplicar la propuesta." },
  "Nenhuma proposta ainda": { es: "Todavía no hay propuestas" },
  "O assistente aprende com as conversas reais e propõe melhorias aqui. Você decide o que entra — nada é aplicado sozinho.": {
    es: "El asistente aprende de las conversaciones reales y propone mejoras aquí. Tú decides qué se aplica — nada se aplica solo.",
  },
  aplicada: { es: "aplicada" },
  pendente: { es: "pendiente" },
  proposta: { es: "propuesta" },
  "Aplicar como memória da org": { es: "Aplicar como memoria de la org" },
  "Aplicar como versão nova": { es: "Aplicar como versión nueva" },
  "Esta versão se tornará a ativa no atendimento. A versão atual (": {
    es: "Esta versión se convertirá en la activa en la atención. La versión actual (",
  },
  ") continua guardada no histórico, mas deixa de atender.": {
    es: ") sigue guardada en el historial, pero deja de atender.",
  },
  "Esta versão se tornará a ativa no atendimento. É a primeira publicação deste agente.": {
    es: "Esta versión será la activa en la atención. Es la primera publicación de este agente.",
  },
  "Empresa:": { es: "Empresa:" },
  "Modelo:": { es: "Modelo:" },
  "Ações adicionadas:": { es: "Acciones añadidas:" },
  "Ações removidas:": { es: "Acciones eliminadas:" },
  "Prompt:": { es: "Prompt:" },
  "caracteres a mais": { es: "caracteres a más" },
  "caracteres a menos": { es: "caracteres a menos" },
  "sem alteração": { es: "sin cambios" },
  // ─── Agentes de IA: execuções e trace ───
  Execução: { es: "Ejecución" },
  Iniciado: { es: "Iniciado" },
  Concluído: { es: "Concluido" },
  Custo: { es: "Costo" },
  Latência: { es: "Latencia" },
  Steps: { es: "Pasos" },
  error: { es: "error" },
  "Ver conversa": { es: "Ver conversación" },
  "Ver mensagem recebida": { es: "Ver mensaje recibido" },
  "Passo a passo": { es: "Paso a paso" },
  "Selecione uma execução.": { es: "Selecciona una ejecución." },
  "Nenhuma ação registrada.": { es: "Ninguna acción registrada." },
  "(sem nome)": { es: "(sin nombre)" },
  erro: { es: "error" },
  "Dados enviados": { es: "Datos enviados" },
  "Empresa": { es: "Empresa" },
  "Materiais": { es: "Materiales" },
  "Mensagem que SERIA enviada": { es: "Mensaje que SE enviaría" },
  "Nenhuma ação usada: respondeu direto.": { es: "Ninguna acción usada: respondió directo." },
  "execuções recentes": { es: "ejecuciones recientes" },
  "Atualizando…": { es: "Actualizando…" },
  Atualizar: { es: "Actualizar" },
  "Erro ao carregar execuções.": { es: "Error al cargar las ejecuciones." },
  Ações: { es: "Acciones" },
  "Nenhuma execução ainda.": { es: "Todavía no hay ejecuciones." },
  teste: { es: "prueba" },
  produção: { es: "producción" },
  Detalhes: { es: "Detalles" },
  // ─── Agentes de IA: painel de teste ───
  "A resposta não usa palavras internas do sistema.": {
    es: "La respuesta no usa palabras internas del sistema.",
  },
  "Esta resposta usa palavras que o cliente não deveria ver.": {
    es: "Esta respuesta usa palabras que el cliente no debería ver.",
  },
  "Em produção ela seria barrada e o assistente teria que reescrever. Encontrado:": {
    es: "En producción sería bloqueada y el asistente tendría que reescribir. Encontrado:",
  },
  "O teste não consegue verificar tudo (": { es: "La prueba no puede verificarlo todo (" },
  "verificações ficam de fora)": { es: "verificaciones quedan afuera)" },
  "Estas só acontecem numa conversa real, com um cliente de verdade do outro lado. Para ver a lista inteira do que é conferido — e o que cada verificação protege — abra a aba": {
    es: "Esto solo ocurre en una conversación real, con un cliente de verdad del otro lado. Para ver la lista completa de lo que se verifica — y qué protege cada verificación — abre la pestaña",
  },
  "Configure e salve uma versão antes de testar.": {
    es: "Configura y guarda una versión antes de probar.",
  },
  "(publicada)": { es: "(publicada)" },
  "(rascunho)": { es: "(borrador)" },
  "Informe uma mensagem de teste.": { es: "Ingresa un mensaje de prueba." },
  "Teste executado.": { es: "Prueba ejecutada." },
  "Erro inesperado.": { es: "Error inesperado." },
  "Versão alvo": { es: "Versión de destino" },
  "O teste gasta créditos da inteligência artificial.": { es: "La prueba gasta créditos de la inteligencia artificial." },
  "Nenhuma mensagem vai pelo WhatsApp. O teste aparece em Execuções marcado como teste.": { es: "Ningún mensaje sale por WhatsApp. La prueba aparece en Ejecuciones marcada como prueba." },
  "Mensagem do cliente (exemplo)": { es: "Mensaje del cliente (ejemplo)" },
  "Oi, quanto custa X?": { es: "Hola, ¿cuánto cuesta X?" },
  "Nome (opcional)": { es: "Nombre (opcional)" },
  "Telefone (opcional)": { es: "Teléfono (opcional)" },
  "Executando…": { es: "Ejecutando…" },
  "Executar teste": { es: "Ejecutar prueba" },
  Resultado: { es: "Resultado" },
  "Nenhum teste executado ainda.": { es: "Todavía no se ejecutó ninguna prueba." },
  "Executando o teste…": { es: "Ejecutando la prueba…" },
  "Stub: o runtime real é entregue na S-13.08. O trace abaixo é simulado.": {
    es: "Stub: el runtime real se entrega en S-13.08. La traza de abajo es simulada.",
  },
  "Volume de texto (entrada/saída)": { es: "Volumen de texto (entrada/salida)" },
  // ─── Agentes de IA: diff e histórico de versões, uso das capacidades ───
  Provider: { es: "Proveedor" },
  Model: { es: "Modelo" },
  Canal: { es: "Canal" },
  Configuração: { es: "Configuración" },
  "Maior do que o modelo consegue ler": { es: "Más grande de lo que el modelo puede leer" },
  "Horário de atendimento": { es: "Horario de atención" },
  "System prompt": { es: "Prompt del sistema" },
  "Sem mudanças.": { es: "Sin cambios." },
  Campo: { es: "Campo" },
  Adicionadas: { es: "Agregadas" },
  Removidas: { es: "Eliminadas" },
  "Perto do limite do que o modelo lê": { es: "Cerca del límite de lo que el modelo lee" },
  "Fluxos adicionados": { es: "Flujos agregados" },
  "Fluxos removidos": { es: "Flujos eliminados" },
  "Nenhuma versão criada ainda.": { es: "Todavía no se creó ninguna versión." },
  "Não há outra versão para comparar.": { es: "No hay otra versión para comparar." },
  "Revertido para versão equivalente a v": { es: "Revertido a una versión equivalente a v" },
  " (publicada como v": { es: " (publicada como v" },
  Substituída: { es: "Reemplazada" },
  "publicada em": { es: "publicada el" },
  "Comparar v": { es: "Comparar v" },
  " ↔ v": { es: " ↔ v" },
  Diff: { es: "Comparar" },
  Reverter: { es: "Revertir" },
  "Voltar para a v": { es: "Volver a la v" },
  "Uma nova versão idêntica a v": { es: "Se creará una versión idéntica a v" },
  " será criada e publicada imediatamente. A versão atualmente publicada vira superseded.": {
    es: " y se publicará de inmediato. La versión actualmente publicada queda reemplazada.",
  },
  "Voltar a esta versão": { es: "Volver a esta versión" },
  "falhando sempre": { es: "fallando siempre" },
  falhas: { es: "fallas" },
  "usada sem estar ligada": { es: "usada sin estar activada" },
  "nunca usada": { es: "nunca usada" },
  "ligada agora": { es: "activada ahora" },
  "só em teste": { es: "solo en prueba" },
  funcionando: { es: "funcionando" },
  "que você está editando": { es: "que estás editando" },
  "que está no ar": { es: "que está activa" },
  antiga: { es: "antigua" },
  "Carregando o uso das capacidades…": { es: "Cargando el uso de las capacidades…" },
  "Não foi possível carregar o uso das capacidades.": {
    es: "No se pudo cargar el uso de las capacidades.",
  },
  uso: { es: "uso" },
  usos: { es: "usos" },
  "nos últimos": { es: "en los últimos" },
  dias: { es: "días" },
  falha: { es: "falla" },
  "capacidade pede uma decisão sua": { es: "capacidad necesita una decisión tuya" },
  "capacidades pedem uma decisão sua": { es: "capacidades necesitan una decisión tuya" },
  "Nada pedindo decisão no momento.": { es: "Nada requiere una decisión por ahora." },
  " O que está ligado vem da versão": { es: " Lo que está activado viene de la versión" },
  "Este agente ainda não tem nenhuma capacidade ligada, e nenhuma foi usada. Ligue o que ele pode fazer na aba Configuração.": {
    es: "Este agente todavía no tiene ninguna capacidad activada, y ninguna fue usada. Activa lo que puede hacer en la pestaña Configuración.",
  },
  desligada: { es: "desactivada" },
  "em teste": { es: "en prueba" },
  "última vez": { es: "última vez" },
  nunca: { es: "nunca" },
  // ─── Agentes de IA: abas do editor ───
  Teste: { es: "Prueba" },
  Capacidades: { es: "Capacidades" },
  Execuções: { es: "Ejecuciones" },
  Histórico: { es: "Historial" },
  Propostas: { es: "Propuestas" },
  // ─── Follow-up: lista de fluxos ───
  "Fluxos automáticos de reengajamento — silêncio, mudança de etapa ou fim de conversa disparam mensagens sem intervenção manual.": {
    es: "Flujos automáticos de reenganche — el silencio, un cambio de etapa o el fin de la conversación disparan mensajes sin intervención manual.",
  },
  Fluxos: { es: "Flujos" },
  "Novo fluxo": { es: "Nuevo flujo" },
  "Nenhum fluxo de follow-up ainda": { es: "Todavía no hay ningún flujo de seguimiento" },
  "Follow-ups reengajam contatos automaticamente após silêncio, mudança de etapa ou fim de conversa — sem depender de alguém lembrar de mandar mensagem.": {
    es: "Los seguimientos reenganchan contactos automáticamente tras un silencio, un cambio de etapa o el fin de la conversación — sin depender de que alguien se acuerde de escribir.",
  },
  publicada: { es: "publicada" },
  Handoff: { es: "Transferencia" },
  "Atualizado em": { es: "Actualizado el" },
  "Se a equipe assume": { es: "Si el equipo asume" },
  "pausa": { es: "pausa" },
  "cancela": { es: "cancela" },
  "segue": { es: "sigue" },
  Ativo: { es: "Activo" },
  Desativado: { es: "Desactivado" },
  // ─── Follow-up: fila e estados de enrollment/promessa ───
  "Não consegui criar o fluxo. Tente de novo.": {
    es: "No pude crear el flujo. Intenta de nuevo.",
  },
  "Novo fluxo de follow-up": { es: "Nuevo flujo de seguimiento" },
  "Nasce como rascunho. Você monta as etapas no editor visual em seguida.": {
    es: "Nace como borrador. Armas las etapas en el editor visual después.",
  },
  "Ex: Recuperação de carrinho abandonado": { es: "Ej: Recuperación de carrito abandonado" },
  "Criando…": { es: "Creando…" },
  "Criar fluxo": { es: "Crear flujo" },
  "Buscar contato…": { es: "Buscar contacto…" },
  "Buscar contato": { es: "Buscar contacto" },
  "Todos os status": { es: "Todos los estados" },
  "Filtrar por fluxo": { es: "Filtrar por flujo" },
  "Filtrar por situação": { es: "Filtrar por situación" },
  "Nenhum item na fila": { es: "Ningún elemento en la cola" },
  "Pacientes em fluxos ativos e promessas de retorno agendadas pela IA aparecem aqui.": {
    es: "Los pacientes en flujos activos y las promesas de retorno agendadas por la IA aparecen aquí.",
  },
  Contato: { es: "Contacto" },
  "Fluxo / Promessa": { es: "Flujo / Promesa" },
  "Nó atual / Motivo": { es: "Nodo actual / Motivo" },
  "Próximo disparo": { es: "Próximo disparo" },
  Promessa: { es: "Promesa" },
  agente: { es: "agente" },
  "Cancelar retorno": { es: "Cancelar retorno" },
  "Cancelar follow-up": { es: "Cancelar seguimiento" },
  "Carregando...": { es: "Cargando..." },
  "Carregar mais": { es: "Cargar más" },
  "Cancelar este retorno?": { es: "¿Cancelar este retorno?" },
  "Cancelar este follow-up?": { es: "¿Cancelar este seguimiento?" },
  "O agente não voltará a falar com esta pessoa no horário combinado, e vai saber que você desmarcou.": {
    es: "El agente no volverá a hablar con esta persona en el horario acordado, y sabrá que cancelaste.",
  },
  "O lead não receberá mais mensagens deste fluxo. Essa ação não pode ser desfeita.": {
    es: "El lead no recibirá más mensajes de este flujo. Esta acción no se puede deshacer.",
  },
  "Aguardando resposta": { es: "Esperando respuesta" },
  "Pausado (atendimento humano)": { es: "Pausado (atención humana)" },
  "Pausado por uma pessoa": { es: "Pausado por una persona" },
  "Parou de tentar": { es: "Dejó de intentar" },
  Cancelado: { es: "Cancelado" },
  Agendada: { es: "Agendada" },
  "Concluída": { es: "Concluida" },
  Cancelada: { es: "Cancelada" },
  "Fluxo criado.": { es: "Flujo creado." },
  "Fluxo duplicado.": { es: "Flujo duplicado." },
  "Fluxo renomeado.": { es: "Flujo renombrado." },
  "Duplicando…": { es: "Duplicando…" },
  "Renomear fluxo": { es: "Renombrar flujo" },
  "Não consegui renomear o fluxo. Tente de novo.": {
    es: "No pude renombrar el flujo. Intenta de nuevo.",
  },
  "Só o nome interno muda. Inscrições e a versão publicada continuam as mesmas.": {
    es: "Solo cambia el nombre interno. Las inscripciones y la versión publicada siguen iguales.",
  },
  "Follow-up cancelado.": { es: "Seguimiento cancelado." },
  "Retorno cancelado.": { es: "Retorno cancelado." },
  "Rascunho salvo.": { es: "Borrador guardado." },
  "Fluxo publicado.": { es: "Flujo publicado." },
  "Fluxo desativado.": { es: "Flujo desactivado." },
  "Fluxo revertido para a versão anterior.": { es: "Flujo revertido a la versión anterior." },
  "Gatilho atualizado.": { es: "Disparador actualizado." },
  "Gatilho salvo; o fluxo agora segue mesmo com a equipe atendendo.": {
    es: "Disparador guardado; el flujo ahora sigue aunque el equipo esté atendiendo.",
  },
  "Regra de quando a equipe assume atualizada.": { es: "Regla de cuándo asume el equipo actualizada." },
  "Follow-up pausado.": { es: "Seguimiento pausado." },
  "Follow-up retomado.": { es: "Seguimiento reanudado." },
  "Follow-up adiado.": { es: "Seguimiento aplazado." },
  "Passo pulado.": { es: "Paso omitido." },
  "Follow-up reativado.": { es: "Seguimiento reactivado." },
  "Reativar neste passo": { es: "Reactivar en este paso" },
  "Reativar no passo": { es: "Reactivar en el paso" },
  "Passo inválido.": { es: "Paso inválido." },
  "Só dá para reativar um follow-up encerrado porque o envio foi recusado pelas regras do atendimento.": { es: "Solo se puede reactivar un seguimiento cerrado porque el envío fue rechazado por las reglas de atención." },
  "A versão do fluxo em que este follow-up andava não existe mais. Inscreva o contato de novo.": { es: "La versión del flujo de este seguimiento ya no existe. Inscribe al contacto de nuevo." },
  "O passo deste follow-up não existe mais no fluxo.": { es: "El paso de este seguimiento ya no existe en el flujo." },
  "O passo escolhido não vem logo depois deste no fluxo.": { es: "El paso elegido no viene justo después de este en el flujo." },
  "Este contato já está em outro follow-up em andamento. Nada foi alterado.": { es: "Este contacto ya está en otro seguimiento en curso. No se cambió nada." },
  pausar: { es: "pausar" },
  cancelar: { es: "cancelar" },
  permitir: { es: "permitir" },
  "Adicionar bloco": { es: "Añadir bloque" },
  "Início do fluxo": { es: "Inicio del flujo" },
  min: { es: "min" },
  adaptativo: { es: "adaptativo" },
  "regras · uma saída por regra": { es: "reglas · una salida por regla" },
  "condição(ões)": { es: "condición(es)" },
  E: { es: "Y" },
  OU: { es: "O" },
  classes: { es: "clases" },
  "Mídia da biblioteca": { es: "Medio de la biblioteca" },
  "Imagem ou vídeo da biblioteca": { es: "Imagen o video de la biblioteca" },
  "envia uma imagem ou vídeo da biblioteca": { es: "envía una imagen o video de la biblioteca" },
  "Template fixo": { es: "Plantilla fija" },
  Convertido: { es: "Convertido" },
  Esgotado: { es: "Agotado" },
  Personalizado: { es: "Personalizado" },
  Gatilho: { es: "Disparador" },
  Aguardar: { es: "Esperar" },
  Condição: { es: "Condición" },
  "Classificar (IA)": { es: "Clasificar (IA)" },
  "Ação": { es: "Acción" },
  "Verificar condição": { es: "Verificar condición" },
  "Classificar resposta": { es: "Clasificar respuesta" },
  "Enviar mensagem": { es: "Enviar mensaje" },
  "Fim do fluxo": { es: "Fin del flujo" },
  "Rótulo precisa ter 1 a 60 caracteres.": { es: "La etiqueta debe tener entre 1 y 60 caracteres." },
  "Alterações aplicam no rascunho ao digitar — salve na barra de publicação.": {
    es: "Los cambios se aplican al borrador mientras escribes — guarda en la barra de publicación.",
  },
  "Rótulo": { es: "Etiqueta" },
  "Início do fluxo — sem configuração adicional. O disparo (manual, mudança de etapa, silêncio ou fim de conversa) é definido nas configurações do fluxo.":
    {
      es: "Inicio del flujo — sin configuración adicional. El disparo (manual, cambio de etapa, silencio o fin de conversación) se define en la configuración del flujo.",
    },
  "Condição da ligação": { es: "Condición de la conexión" },
  "Excluir bloco": { es: "Eliminar bloque" },
  "Excluir ligação": { es: "Eliminar conexión" },
  "Excluir este bloco?": { es: "¿Eliminar este bloque?" },
  "Excluir esta ligação?": { es: "¿Eliminar esta conexión?" },
  "Este bloco e as ligações dele são apagados. Não é possível desfazer.": { es: "Este bloque y sus conexiones se borran. No se puede deshacer." },
  "A ligação entre os dois blocos é apagada. Não é possível desfazer.": { es: "La conexión entre los dos bloques se borra. No se puede deshacer." },
  Organizar: { es: "Organizar" },
  "Quando seguir por esta ligação": { es: "Cuándo seguir por esta conexión" },
  "São as saídas do bloco": { es: "Son las salidas del bloque" },
  "as mesmas que aparecem no card.": { es: "las mismas que aparecen en la tarjeta." },
  "Configuração inválida.": { es: "Configuración inválida." },
  "Tempo fixo": { es: "Tiempo fijo" },
  "A IA escolhe a hora": { es: "La IA elige el momento" },
  "Como calcular a espera": { es: "Cómo calcular la espera" },
  "Duração (minutos)": { es: "Duración (minutos)" },
  // Duração escolhida na marcação (porte do upstream #3714).
  "Já vem do procedimento. Mude só se este atendimento precisar.": {
    es: "Viene del procedimiento. Cámbiala solo si esta atención lo necesita.",
  },
  "Escolha uma duração entre 5 e 1440 minutos.": { es: "Elige una duración entre 5 y 1440 minutos." },
  // "Não atender em feriado nacional", desligada de fábrica (porte do upstream #4469).
  "Não atender em feriado nacional": { es: "No atender en feriado nacional" },
  "Ligado, feriado nacional (inclui Carnaval e Corpus Christi) conta como dia fechado: quem escrever recebe a mensagem de fora do horário (se houver), o agente responde no próximo dia útil e não marca nada nesses dias. Desligado, o feriado é um dia comum.": {
    es: "Activado, el feriado nacional (incluye Carnaval y Corpus Christi) cuenta como día cerrado: quien escriba recibe el mensaje de fuera de horario (si lo hay), el agente responde el próximo día hábil y no agenda nada en esos días. Desactivado, el feriado es un día común.",
  },
  "Mínimo (min)": { es: "Mínimo (min)" },
  "Máximo (min)": { es: "Máximo (min)" },
  "Orientação (opcional)": { es: "Orientación (opcional)" },
  "Classes (separadas por vírgula)": { es: "Clases (separadas por coma)" },
  "Esperar a resposta por (minutos)": { es: "Esperar la respuesta por (minutos)" },
  "O que a IA vai ler": { es: "Qué va a leer la IA" },
  "Última resposta": { es: "Última respuesta" },
  Resumo: { es: "Resumen" },
  "Instrução (opcional)": { es: "Instrucción (opcional)" },
  "interessado, sem interesse": { es: "interesado, sin interés" },
  "Como as regras decidem o caminho": { es: "Cómo deciden el camino las reglas" },
  "Avaliar as regras juntas (uma saída de sim e uma de não)": {
    es: "Evaluar las reglas juntas (una salida de sí y una de no)",
  },
  "Uma saída por regra": { es: "Una salida por regla" },
  "Trocar de modo deixa": { es: "Cambiar de modo deja" },
  "ligação sem saída": { es: "conexión sin salida" },
  "ligações sem saída": { es: "conexiones sin salida" },
  "neste bloco. Elas continuam desenhadas, mas param de levar a lugar nenhum até você religá-las.": { es: "en este bloque. Siguen dibujadas, pero dejan de llevar a ningún lugar hasta que las vuelvas a conectar." },
  "Trocar mesmo assim": { es: "Cambiar de todas formas" },
  "Seguir por aqui quando": { es: "Seguir por aquí cuando" },
  "Todas as condições": { es: "Todas las condiciones" },
  "Qualquer uma das condições": { es: "Cualquiera de las condiciones" },
  "Remover condição": { es: "Eliminar condición" },
  "Nome da saída": { es: "Nombre de la salida" },
  "Nome desta saída (opcional)": { es: "Nombre de esta salida (opcional)" },
  Operador: { es: "Operador" },
  "Etapa do funil": { es: "Etapa del embudo" },
  "Mais abas": { es: "Más pestañas" },
  Ganhou: { es: "Ganado" },
  Perdeu: { es: "Perdido" },
  "Negócio marcado como ganho.": { es: "Negocio marcado como ganado." },
  Encerrada: { es: "Cerrada" },
  "Etiqueta do contato": { es: "Etiqueta del contacto" },
  "Passos já dados no fluxo": { es: "Pasos ya dados en el flujo" },
  "Consultas futuras marcadas": { es: "Citas futuras agendadas" },
  "Desfecho do passo anterior": { es: "Desenlace del paso anterior" },
  "está na etapa": { es: "está en la etapa" },
  "não está na etapa": { es: "no está en la etapa" },
  "contém": { es: "contiene" },
  "é pelo menos": { es: "es al menos" },
  "é no máximo": { es: "es como máximo" },
  "tem a etiqueta": { es: "tiene la etiqueta" },
  "tem a tag": { es: "tiene la etiqueta" },
  "não tem a etiqueta": { es: "no tiene la etiqueta" },
  "é exatamente": { es: "es exactamente" },
  "não é": { es: "no es" },
  "não contém": { es: "no contiene" },
  "está vazio": { es: "está vacío" },
  "está preenchido": { es: "está completo" },
  "maior que": { es: "mayor que" },
  "maior ou igual a": { es: "mayor o igual a" },
  "menor que": { es: "menor que" },
  "menor ou igual a": { es: "menor o igual a" },
  "Combinar as condições por": { es: "Combinar las condiciones por" },
  "Esta automação combina as condições por um grupo (qualquer uma, ou um grupo dentro de outro). Este desenho não edita esse grupo: ele é gravado como está.":
    {
      es: "Esta automatización combina las condiciones por un grupo (cualquiera de ellas, o un grupo dentro de otro). Este diseño no edita ese grupo: se guarda tal como está.",
    },
  "Editar pelo formulário": { es: "Editar en el formulario" },
  "definidas por um grupo que este desenho não edita": {
    es: "definidas por un grupo que este diseño no edita",
  },
  "Grupo de condições que este desenho não edita": {
    es: "Grupo de condiciones que este diseño no edita",
  },
  "Linhas sem campo, ou sem valor quando o operador pede um, são descartadas ao salvar. No máximo 10.":
    {
      es: "Las filas sin campo, o sin valor cuando el operador pide uno, se descartan al guardar. Como máximo 10.",
    },
  foi: { es: "fue" },
  "não foi": { es: "no fue" },
  Valor: { es: "Valor" },
  "Ex.: 3": { es: "Ej.: 3" },
  "Comparar maior/menor só funciona com número. Do jeito que está, esta condição nunca é verdadeira.": {
    es: "Comparar mayor/menor solo funciona con número. Tal como está, esta condición nunca es verdadera.",
  },
  "“Contém” só funciona com texto. Em número, esta condição nunca é verdadeira.": {
    es: "“Contiene” solo funciona con texto. En número, esta condición nunca es verdadera.",
  },
  "Carregando seus modelos…": { es: "Cargando tus plantillas…" },
  "Carregando sua biblioteca de mídias…": { es: "Cargando tu biblioteca de multimedia…" },
  "Não consegui carregar sua biblioteca de mídias. Recarregue a página.": { es: "No pude cargar tu biblioteca de multimedia. Recarga la página." },
  "Você ainda não tem mídias na biblioteca. Adicione uma e ela aparece aqui.": { es: "Aún no tienes multimedia en la biblioteca. Agrega una y aparecerá aquí." },
  "Escolha uma mídia": { es: "Elige un archivo multimedia" },
  "não pode ser enviada agora": { es: "no se puede enviar ahora" },
  "Esta mídia não pode ser enviada agora": { es: "Este archivo no se puede enviar ahora" },
  "Imagem ou vídeo": { es: "Imagen o video" },
  "Mídia não encontrada na biblioteca.": { es: "Multimedia no encontrada en la biblioteca." },
  "Publicado, mas há mídia que não pode ser enviada agora.": { es: "Publicado, pero hay multimedia que no se puede enviar ahora." },
  "pronta": { es: "lista" },
  "sem termo de uso de imagem": { es: "sin término de uso de imagen" },
  "termo vencido": { es: "término vencido" },
  "termo revogado": { es: "término revocado" },
  "sem arquivo": { es: "sin archivo" },
  "Não consegui carregar seus modelos de mensagem. Recarregue a página.": {
    es: "No pude cargar tus plantillas de mensaje. Recarga la página.",
  },
  "Você ainda não tem modelos de mensagem. Crie um em Atendimento e vendas › Respostas rápidas e ele aparece aqui.": {
    es: "Todavía no tienes plantillas de mensaje. Créala en Atención y ventas › Respuestas rápidas y aparecerá aquí.",
  },
  "Escolha um modelo": { es: "Elige una plantilla" },
  "Se a resposta rápida escolhida tiver imagens, elas vão junto, uma por mensagem. O texto vai como legenda da primeira.": {
    es: "Si la respuesta rápida elegida tiene imágenes, van junto, una por mensaje. El texto va como leyenda de la primera.",
  },
  Nenhum: { es: "Ninguno" },
  "Como escrever a mensagem": { es: "Cómo escribir el mensaje" },
  "Mensagem escrita pela IA": { es: "Mensaje escrito por la IA" },
  "Modelo de mensagem pronto": { es: "Plantilla de mensaje lista" },
  "Instrução para a IA": { es: "Instrucción para la IA" },
  "Se a IA não conseguir escrever, mandar este modelo": { es: "Si la IA no logra escribir, enviar esta plantilla" },
  "Modelo de mensagem": { es: "Plantilla de mensaje" },
  "Nota (opcional)": { es: "Nota (opcional)" },
  "O fluxo tem pendências — corrija os blocos destacados.": { es: "El flujo tiene pendientes — corrige los bloques resaltados." },
  "Alterações não salvas": { es: "Cambios sin guardar" },
  "Pausar quando a equipe assume": { es: "Pausar cuando el equipo asume" },
  "Cancelar quando a equipe assume": { es: "Cancelar cuando el equipo asume" },
  "Seguir mesmo com a equipe atendendo": { es: "Seguir aunque el equipo esté atendiendo" },
  "Quando a equipe assume a conversa": { es: "Cuando el equipo asume la conversación" },
  "Com «Só quando a última mensagem foi de alguém da equipe» no gatilho, esta regra impede todo envio. Escolha «Seguir mesmo com a equipe atendendo».": {
    es: "Con «Solo cuando el último mensaje fue de alguien del equipo» en el disparador, esta regla impide todo envío. Elige «Seguir aunque el equipo esté atendiendo».",
  },
  Desativar: { es: "Desactivar" },
  "Voltar à versão anterior": { es: "Volver a la versión anterior" },
  "Voltar à versão anterior?": { es: "¿Volver a la versión anterior?" },
  "Publicar este fluxo?": { es: "¿Publicar este flujo?" },
  "Desativar este fluxo?": { es: "¿Desactivar este flujo?" },
  "Os blocos passam a valer agora e as mensagens começam a sair para os pacientes que entrarem no fluxo.": { es: "Los bloques pasan a valer ahora y los mensajes empiezan a salir para los pacientes que entren en el flujo." },
  "Nenhuma mensagem deste fluxo sai mais até você publicar de novo.": { es: "Ningún mensaje de este flujo sale más hasta que vuelvas a publicar." },
  "O fluxo no ar volta a ser a versão publicada antes desta.": { es: "El flujo activo vuelve a ser la versión publicada antes de esta." },
  "Valem na hora:": { es: "Valen al instante:" },
  "Sair sem salvar? O que você mudou neste fluxo será perdido.": { es: "¿Salir sin guardar? Lo que cambiaste en este flujo se perderá." },
  Silêncio: { es: "Silencio" },
  "entrou em": { es: "entró en" },
  em: { es: "en" },
  "Agente pediu ajuda": { es: "El agente pidió ayuda" },
  "quando o agente pede ajuda": { es: "cuando el agente pide ayuda" },
  Manual: { es: "Manual" },
  "indisponível": { es: "no disponible" },
  "Tipo de gatilho": { es: "Tipo de disparador" },
  "Etapa que dispara o fluxo": { es: "Etapa que dispara el flujo" },
  "Carregando etapas…": { es: "Cargando etapas…" },
  "Escolha a etapa": { es: "Elige la etapa" },
  "Nenhuma etapa ativa encontrada — crie o funil antes de armar este gatilho.": {
    es: "No se encontró ninguna etapa activa — crea el embudo antes de configurar este disparador.",
  },
  "O fluxo começa quando um negócio entra nesta etapa, por arrasto no quadro ou por automação. A entrada na fila leva poucos minutos, não é instantânea.":
    {
      es: "El flujo empieza cuando un negocio entra en esta etapa, por arrastre en el tablero o por automatización. La entrada en la cola tarda unos minutos, no es instantánea.",
    },
  "O fluxo começa quando o agente abre um caso — o momento em que ele diz que precisa de uma pessoa. Não há o que escolher aqui: vale para qualquer caso desta conta.":
    {
      es: "El flujo empieza cuando el agente abre un caso — el momento en que dice que necesita a una persona. No hay nada que elegir aquí: vale para cualquier caso de esta cuenta.",
    },
  "Comece o fluxo por uma espera.": { es: "Empieza el flujo con una espera." },
  "O agente continua conversando depois de abrir o caso — sem espera, o cliente recebe duas mensagens ao mesmo tempo.":
    {
      es: "El agente sigue conversando después de abrir el caso — sin espera, el cliente recibe dos mensajes al mismo tiempo.",
    },
  "Se o caso for resolvido antes, o follow-up é cancelado sozinho.": {
    es: "Si el caso se resuelve antes, el seguimiento se cancela solo.",
  },
  "Minutos de silêncio": { es: "Minutos de silencio" },
  "Mínimo de": { es: "Mínimo de" },
  "minutos.": { es: "minutos." },
  "Segmentos (tags, opcional)": { es: "Segmentos (tags, opcional)" },
  "ex: vip, carrinho-abandonado": { es: "ej: vip, carrito-abandonado" },
  "Só quando a última mensagem foi de alguém da equipe": { es: "Solo cuando el último mensaje fue de alguien del equipo" },
  "Conta a mensagem que uma pessoa da equipe escreveu pela tela de Conversas ou pelo celular. Mensagem da IA, de outro fluxo, lembrete, campanha e resposta automática não contam.": {
    es: "Cuenta el mensaje que una persona del equipo escribió por la pantalla de Conversaciones o por el celular. Los mensajes de la IA, de otro flujo, recordatorios, campañas y respuestas automáticas no cuentan.",
  },
  "Ao salvar, o fluxo passa a «Seguir mesmo com a equipe atendendo»: nos outros modos, a própria mensagem da equipe interromperia o fluxo antes do primeiro envio.": {
    es: "Al guardar, el flujo pasa a «Seguir aunque el equipo esté atendiendo»: en los otros modos, el propio mensaje del equipo interrumpiría el flujo antes del primer envío.",
  },
  "Salvar e passar a «Seguir mesmo com a equipe atendendo»": { es: "Guardar y pasar a «Seguir aunque el equipo esté atendiendo»" },
  "Recomeçar no máximo a cada __ horas": { es: "Reiniciar como máximo cada __ horas" },
  "vazio = sem limite": { es: "vacío = sin límite" },
  "Público deste fluxo (opcional)": { es: "Público de este flujo (opcional)" },
  "ex.: empresas, não pessoas físicas": { es: "ej.: empresas, no personas físicas" },
  "Antes da primeira mensagem, o agente lê a conversa e não envia a quem está fora deste público.": {
    es: "Antes del primer mensaje, el agente lee la conversación y no envía a quien está fuera de este público.",
  },
  "Etiqueta para quem está fora do público (opcional)": { es: "Etiqueta para quien está fuera del público (opcional)" },
  "ex.: outro-fluxo": { es: "ej.: otro-flujo" },
  "O contato recebe esta etiqueta. Um fluxo de silêncio ativo com ela nos segmentos, escolhido num agente publicado com follow-up habilitado, o pega quando o silêncio do contato está entre o tempo desse fluxo e 24 horas a mais, e só se o contato calou depois de esse fluxo entrar no ar. Dê a ele um tempo igual ou maior que o deste. Se nenhum fluxo assim usar a etiqueta, o motivo na fila avisa.": {
    es: "El contacto recibe esta etiqueta. Un flujo de silencio activo con ella en los segmentos, elegido en un agente publicado con el seguimiento habilitado, lo toma cuando el silencio del contacto está entre el tiempo de ese flujo y 24 horas más, y solo si el contacto se calló después de que ese flujo entró en funcionamiento. Dale un tiempo igual o mayor que el de este. Si ningún flujo así usa la etiqueta, el motivo en la cola lo avisa.",
  },
  "Número inteiro de horas, de 1 a": { es: "Número entero de horas, de 1 a" },
  "Cancelar se o lead responder": { es: "Cancelar si el lead responde" },
  "Salvar gatilho": { es: "Guardar disparador" },
  "Vale na hora, no fluxo que está no ar.": { es: "Vale al instante, en el flujo activo." },
  "Fila de follow-ups": { es: "Cola de seguimientos" },
  "Fluxo removido": { es: "Flujo eliminado" },
  Agente: { es: "Agente" },
  "Nenhum agente fixado": { es: "Ningún agente fijado" },
  "Começou": { es: "Empezó" },
  "Passos dados": { es: "Pasos dados" },
  "Etapas executadas": { es: "Etapas ejecutadas" },
  "Onde está agora": { es: "Dónde está ahora" },
  passo: { es: "paso" },
  "não existe mais na versão publicada deste fluxo": { es: "ya no existe en la versión publicada de este flujo" },
  "Volta a andar": { es: "Vuelve a avanzar" },
  "Parado até alguém retomar": { es: "Detenido hasta que alguien lo reanude" },
  "Encerrado em": { es: "Finalizado el" },
  "Sem próximo passo agendado": { es: "Sin próximo paso programado" },
  "Desfecho": { es: "Desenlace" },
  Motivo: { es: "Motivo" },
  "Última falha": { es: "Último error" },
  "Falha ao processar a etapa": { es: "Error al procesar la etapa" },
  tentativa: { es: "intento" },
  "nova tentativa automática": { es: "nuevo intento automático" },
  "Encerrado sem conversão": { es: "Cerrado sin conversión" },
  "Pediu para parar": { es: "Pidió que se detenga" },
  "Passou para um humano": { es: "Pasó a un humano" },
  "O contato respondeu": { es: "El contacto respondió" },
  "O automático está executando este follow-up agora — as ações abaixo podem ser recusadas por alguns instantes.": {
    es: "El automático está ejecutando este seguimiento ahora — las acciones de abajo pueden ser rechazadas por unos instantes.",
  },
  Retomar: { es: "Reanudar" },
  "Pular este passo": { es: "Saltar este paso" },
  "O que já aconteceu": { es: "Lo que ya pasó" },
  "Adiar o próximo passo": { es: "Aplazar el próximo paso" },
  "O follow-up continua no mesmo passo e volta a andar no horário que você escolher.": {
    es: "El seguimiento sigue en el mismo paso y vuelve a avanzar en el horario que elijas.",
  },
  "Novo horário": { es: "Nuevo horario" },
  "O lead não receberá mais mensagens deste fluxo. Diferente de pausar, isto não pode ser desfeito.": {
    es: "El lead no recibirá más mensajes de este flujo. A diferencia de pausar, esto no se puede deshacer.",
  },
  "Por onde seguir?": { es: "¿Por dónde seguir?" },
  "Este passo tem mais de um caminho no fluxo. Escolher por você seria decidir o rumo do atendimento sem perguntar.": {
    es: "Este paso tiene más de un camino en el flujo. Elegir por ti sería decidir el rumbo de la atención sin preguntar.",
  },
  // ─── lib/followup/intervencao.ts (respostaDaFalha) ───
  "O automático está executando este follow-up agora. Nada foi alterado — tente de novo em alguns instantes.": {
    es: "El automático está ejecutando este seguimiento ahora. Nada fue alterado — intenta de nuevo en unos instantes.",
  },
  "Este follow-up mudou de estado enquanto você decidia. Nada foi alterado — recarregue e confira.": {
    es: "Este seguimiento cambió de estado mientras decidías. Nada fue alterado — recarga y confirma.",
  },
  "Só dá para pausar um follow-up que está andando (ativo ou aguardando resposta).": {
    es: "Solo se puede pausar un seguimiento que está en curso (activo o esperando respuesta).",
  },
  "Este follow-up não está pausado por uma pessoa.": {
    es: "Este seguimiento no está pausado por una persona.",
  },
  "Data inválida.": { es: "Fecha inválida." },
  "Escolha um horário no futuro.": { es: "Elige un horario en el futuro." },
  "O adiamento máximo é de 90 dias.": { es: "El aplazamiento máximo es de 90 días." },
  "Só dá para adiar um follow-up que está andando (ativo ou aguardando resposta).": {
    es: "Solo se puede aplazar un seguimiento que está en curso (activo o esperando respuesta).",
  },
  "Só dá para pular o passo de um follow-up que está andando (ativo ou aguardando resposta).": {
    es: "Solo se puede saltar el paso de un seguimiento que está en curso (activo o esperando respuesta).",
  },
  "Este passo não tem saída no fluxo — não há para onde pular.": {
    es: "Este paso no tiene salida en el flujo — no hay adónde saltar.",
  },
  "O caminho escolhido não sai deste passo.": { es: "El camino elegido no sale de este paso." },
  "Este passo tem mais de um caminho. Escolha por onde seguir.": {
    es: "Este paso tiene más de un camino. Elige por dónde seguir.",
  },
  "O tempo que o agente escolheu": { es: "El tiempo que eligió el agente" },
  Decidido: { es: "Decidido" },
  "no início do follow-up": { es: "al inicio del seguimiento" },
  esperar: { es: "esperar" },
  "bateu no seu limite": { es: "llegó a tu límite" },
  "a IA pediu": { es: "la IA pidió" },
  Sim: { es: "Sí" },
  "Não": { es: "No" },
  Sempre: { es: "Siempre" },
  "Nenhuma delas": { es: "Ninguna de ellas" },
  "Sem resposta": { es: "Sin respuesta" },
  Salvo: { es: "Guardado" },
  "Reindexação enfileirada — atualizando em segundo plano.": {
    es: "Reindexación en cola — actualizando en segundo plano.",
  },
  "Fontes de Conhecimento": { es: "Fuentes de Conocimiento" },
  "Configure as fontes de RAG do agent default da organização.": {
    es: "Configura las fuentes de RAG del agente default de la organización.",
  },
  "Nenhum agent default encontrado. Crie um agent default em": {
    es: "No se encontró ningún agente default. Crea un agente default en",
  },
  "primeiro.": { es: "primero." },
  "Ir para Agents": { es: "Ir a Agentes" },
  "Status e ações sobre as fontes RAG do agent": { es: "Estado y acciones sobre las fuentes RAG del agente" },
  Pronto: { es: "Listo" },
  Falhou: { es: "Falló" },
  Parcial: { es: "Parcial" },
  "Não indexado": { es: "No indexado" },
  "Citações da resposta IA": { es: "Citas de la respuesta IA" },
  "Resposta sem RAG hits — modelo respondeu sem usar a base de conhecimento.": {
    es: "Respuesta sin RAG hits — el modelo respondió sin usar la base de conocimiento.",
  },
  FAQ: { es: "FAQ" },
  "Política": { es: "Política" },
  "Conversa": { es: "Conversación" },
  "Catálogo": { es: "Catálogo" },
  Fonte: { es: "Fuente" },
  "Mostrar citações da resposta": { es: "Mostrar citas de la respuesta" },
  "Perguntas frequentes do tenant.": { es: "Preguntas frecuentes del tenant." },
  "Documento PDF de políticas (troca, devolução, privacidade).": {
    es: "Documento PDF de políticas (cambios, devoluciones, privacidad).",
  },
  "Conversas opt-in": { es: "Conversaciones opt-in" },
  "Conversas anonimizadas para aprendizado.": { es: "Conversaciones anonimizadas para aprendizaje." },
  "Entra sozinha: conversas resolvidas que alguém marcar como aproveitáveis pela IA são anonimizadas e indexadas em lote. Não há conteúdo para colar aqui.":
    {
      es: "Entra sola: las conversaciones resueltas que alguien marque como aprovechables por la IA se anonimizan y se indexan en lote. No hay contenido para pegar aquí.",
    },
  "Produtos sincronizados do e-commerce.": { es: "Productos sincronizados del e-commerce." },
  "Os produtos vêm da sincronização com o e-commerce, não de conteúdo digitado aqui.": {
    es: "Los productos vienen de la sincronización con el e-commerce, no de contenido escrito aquí.",
  },
  "Nunca indexado": { es: "Nunca indexado" },
  "agora há pouco": { es: "hace un momento" },
  "há": { es: "hace" },
  "Nenhuma fonte configurada.": { es: "Ninguna fuente configurada." },
  Configurar: { es: "Configurar" },
  "Última indexação": { es: "Última indexación" },
  "Chunks indexados": { es: "Chunks indexados" },
  "Detalhes do erro": { es: "Detalles del error" },
  "Reindexando...": { es: "Reindexando..." },
  "Re-indexar": { es: "Re-indexar" },
  "Editar conteúdo": { es: "Editar contenido" },
  "Editor de FAQ em breve.": { es: "Editor de FAQ próximamente." },
  "Upload novo arquivo": { es: "Subir nuevo archivo" },
  "Upload de política em breve.": { es: "Subida de política próximamente." },
  "da loja": { es: "de la tienda" },
  "Cole o conteúdo antes de criar.": { es: "Pega el contenido antes de crear." },
  "Não consegui criar a fonte.": { es: "No pude crear la fuente." },
  "Fonte criada. A indexação começa em instantes.": { es: "Fuente creada. La indexación empieza en instantes." },
  "Não consegui falar com o servidor.": { es: "No pude comunicarme con el servidor." },
  "Cadastrar": { es: "Registrar" },
  "Cole as perguntas e respostas. O agente passa a consultar isso antes de responder.": {
    es: "Pega las preguntas y respuestas. El agente empieza a consultarlas antes de responder.",
  },
  "Nome da fonte": { es: "Nombre de la fuente" },
  "Conteúdo": { es: "Contenido" },
  "Uma linha": { es: "Una línea" },
  "e uma": { es: "y una" },
  "por item, separados por uma linha em branco.": { es: "por elemento, separados por una línea en blanco." },
  "Criar fonte": { es: "Crear fuente" },
  "Você é um assistente da loja. Responda com clareza e cordialidade…": {
    es: "Eres un asistente de la tienda. Responde con claridad y cordialidad…",
  },
  "Mínimo 20 caracteres, máximo 10.000. Use placeholders para injetar contexto dinâmico.": {
    es: "Mínimo 20 caracteres, máximo 10.000. Usa placeholders para inyectar contexto dinámico.",
  },
  "Placeholders": { es: "Placeholders" },
  "Inserir": { es: "Insertar" },
  "Vocabulário do tenant para 'lead' (ex: cliente)": { es: "Vocabulario del tenant para 'lead' (ej: cliente)" },
  "Vocabulário do tenant para 'deal' (ex: pedido)": { es: "Vocabulario del tenant para 'deal' (ej: pedido)" },
  "Vocabulário do tenant para 'won' (ex: pago)": { es: "Vocabulario del tenant para 'won' (ej: pagado)" },
  "Vocabulário do tenant para 'lost' (ex: cancelado)": { es: "Vocabulario del tenant para 'lost' (ej: cancelado)" },
  "Nome do contato em atendimento": { es: "Nombre del contacto en atención" },
  "Locale do contato (ex: pt-BR)": { es: "Locale del contacto (ej: pt-BR)" },
  "Últimas N mensagens da conversa": { es: "Últimos N mensajes de la conversación" },
  "Trechos da base de conhecimento (RAG)": { es: "Fragmentos de la base de conocimiento (RAG)" },
  "Janela horária": { es: "Ventana horaria" },
  "Bloquear conteúdo sensível na resposta": { es: "Bloquear contenido sensible en la respuesta" },
  "Exigir citação da base": { es: "Exigir cita de la base" },
  "Bloquear input com termo proibido": { es: "Bloquear input con término prohibido" },
  "Janela operacional 7h-22h": { es: "Ventana operativa 7h-22h" },
  "Skip se contato pediu humano": { es: "Omitir si el contacto pidió humano" },
  "Tipo do novo guardrail": { es: "Tipo del nuevo guardrail" },
  "Adicionar guardrail": { es: "Añadir guardrail" },
  "Nenhum guardrail definido. O agent responde sem restrições adicionais.": {
    es: "Ningún guardrail definido. El agente responde sin restricciones adicionales.",
  },
  "Campos inválidos. Ajuste antes de salvar.": { es: "Campos inválidos. Ajusta antes de guardar." },
  "Citações mínimas": { es: "Citas mínimas" },
  "Padrão (regex)": { es: "Patrón (regex)" },
  "Opções da regex": { es: "Opciones de la regex" },
  "Hora início (0-23)": { es: "Hora inicio (0-23)" },
  "Hora fim (0-23)": { es: "Hora fin (0-23)" },
  "Valor esperado": { es: "Valor esperado" },
  "Carregando agent…": { es: "Cargando agente…" },
  "Guardrails inválidos.": { es: "Guardrails inválidos." },
  "Guardrails inválidos": { es: "Guardrails inválidos" },
  "Nada para salvar.": { es: "Nada que guardar." },
  "Campos inválidos.": { es: "Campos inválidos." },
  "Erro ao salvar": { es: "Error al guardar" },
  "Agent default": { es: "Agente default" },
  "Criado em": { es: "Creado el" },
  "Geral": { es: "General" },
  "Descrição interna do agent": { es: "Descripción interna del agente" },
  "Agent ativo": { es: "Agente activo" },
  "read-only — gerenciado pelo backend": { es: "solo lectura — gestionado por el backend" },
  "Janela de contexto (msgs, 1–50)": { es: "Ventana de contexto (msgs, 1–50)" },
  "Top K = quantos trechos buscar. Similarity threshold = mínimo de relevância (cosine). Confidence = limiar abaixo do qual o agent escala para humano.":
    {
      es: "Top K = cuántos fragmentos buscar. Similarity threshold = relevancia mínima (cosine). Confidence = umbral por debajo del cual el agente escala a un humano.",
    },
  "Chaves de acesso à IA": { es: "Claves de acceso a la IA" },
  "A conta de inteligência artificial é sua: você contrata direto na Anthropic, OpenAI ou Google e cola a chave aqui. Ela é guardada criptografada e nunca mais aparece na tela depois de salva — nem para você.":
    {
      es: "La cuenta de inteligencia artificial es tuya: la contratas directo con Anthropic, OpenAI o Google y pegas la clave aquí. Se guarda cifrada y nunca vuelve a aparecer en la pantalla después de guardada — ni siquiera para ti.",
    },
  "Nenhuma chave cadastrada ainda": { es: "Todavía no hay ninguna clave registrada" },
  "Seus agentes só conseguem pensar depois que você cola aqui uma chave da Anthropic, da OpenAI ou do Google. A cobrança vai direto para a sua conta no provedor, e a chave fica guardada criptografada.":
    {
      es: "Tus agentes solo pueden pensar después de que pegues aquí una clave de Anthropic, de OpenAI o de Google. El cobro va directo a tu cuenta en el proveedor, y la clave queda guardada cifrada.",
    },
  "Adicionar credencial": { es: "Añadir credencial" },
  Validada: { es: "Validada" },
  "Não validada": { es: "Sin validar" },
  Inválida: { es: "Inválida" },
  "A validação não terminou. Clique em revalidar para testar a chave agora.": {
    es: "La validación no terminó. Haz clic en revalidar para probar la clave ahora.",
  },
  "O provedor recusou a chave. Confira se copiou inteira ou gere uma nova.": {
    es: "El proveedor rechazó la clave. Verifica que la copiaste entera o genera una nueva.",
  },
  "O provedor limitou as chamadas desta chave. Tente de novo em alguns minutos.": {
    es: "El proveedor limitó las llamadas de esta clave. Inténtalo de nuevo en unos minutos.",
  },
  "O provedor está fora do ar. A chave pode estar certa; revalide mais tarde.": {
    es: "El proveedor está caído. La clave puede estar bien; revalida más tarde.",
  },
  "Não foi possível falar com o provedor a partir deste servidor. Revalide mais tarde.": {
    es: "No fue posible hablar con el proveedor desde este servidor. Revalida más tarde.",
  },
  "Falha na validação": { es: "Falla en la validación" },
  "Pegar chave em": { es: "Obtener clave en" },
  "O padrão recomendado para conversar com o cliente: é o que melhor segue instruções longas e usa as ferramentas do CRM.": {
    es: "El estándar recomendado para conversar con el cliente: es el que mejor sigue instrucciones largas y usa las herramientas del CRM.",
  },
  "Necessário para transcrever áudio e para indexar o seu material — esses dois pontos usam tecnologia da OpenAI mesmo quando o resto está em outro provedor.": {
    es: "Necesario para transcribir audio e indexar tu material: esos dos puntos usan tecnología de OpenAI aunque el resto esté en otro proveedor.",
  },
  "Alternativa com contexto muito longo e custo baixo para tarefas de classificação.": {
    es: "Alternativa con contexto muy largo y bajo costo para tareas de clasificación.",
  },
  "Uma chave só dá acesso a centenas de modelos de dezenas de fabricantes, inclusive os gratuitos. É o caminho mais simples para experimentar sem abrir conta em cada provedor.": {
    es: "Una sola clave da acceso a cientos de modelos de decenas de fabricantes, incluidos los gratuitos. Es el camino más simple para experimentar sin abrir cuenta en cada proveedor.",
  },
  Inativa: { es: "Inactiva" },
  "Revalidando…": { es: "Revalidando…" },
  "Credencial removida.": { es: "Credencial eliminada." },
  "Excluir credencial": { es: "Eliminar credencial" },
  Modelos: { es: "Modelos" },
  "Em uso por": { es: "En uso por" },
  publicado: { es: "publicado" },
  "Revalidar credencial": { es: "Revalidar credencial" },
  "Remover credencial": { es: "Quitar credencial" },
  "Agents que usam esta credencial vão falhar ao executar. Esta ação não pode ser desfeita.": {
    es: "Los agentes que usan esta credencial fallarán al ejecutarse. Esta acción no se puede deshacer.",
  },
  "A chave é cifrada (AES-GCM) antes de gravar e nunca é retornada em texto claro.": {
    es: "La clave se cifra (AES-GCM) antes de guardarse y nunca se devuelve en texto plano.",
  },
  "Ex: Produção": { es: "Ej: Producción" },
  "Credencial salva. Validando…": { es: "Credencial guardada. Validando…" },
  "Credencial salva. Validação em segundo plano.": { es: "Credencial guardada. Validación en segundo plano." },
  "modelos disponíveis.": { es: "modelos disponibles." },
  "Salvar e validar": { es: "Guardar y validar" },
  "Obrigatório": { es: "Obligatorio" },
  "API key muito curta": { es: "API key demasiado corta" },
  Casos: { es: "Casos" },
  "Quando a IA trava em algo que só um humano resolve, ela abre um caso aqui — e continua conversando com o cliente enquanto espera sua resposta.":
    {
      es: "Cuando la IA se traba en algo que solo un humano resuelve, abre un caso aquí — y sigue conversando con el cliente mientras espera tu respuesta.",
    },
  Abertos: { es: "Abiertos" },
  "Concluídos": { es: "Concluidos" },
  "Nenhum caso aberto": { es: "Ningún caso abierto" },
  "Nenhum caso concluído": { es: "Ningún caso concluido" },
  "Quando a IA precisar de você, aparece aqui.": { es: "Cuando la IA te necesite, aparece aquí." },
  "Casos concluídos, cancelados ou repassados ficam aqui.": {
    es: "Los casos concluidos, cancelados o transferidos quedan aquí.",
  },
  "Contato sem nome": { es: "Contacto sin nombre" },
  "Selecione um caso à esquerda": { es: "Selecciona un caso a la izquierda" },
  "Voltar aos casos": { es: "Volver a los casos" },
  "Os detalhes e a resposta aparecem aqui.": { es: "Los detalles y la respuesta aparecen aquí." },
  "Sem telefone": { es: "Sin teléfono" },
  "Aberto automaticamente": { es: "Abierto automáticamente" },
  "Aberto automaticamente pelo sistema — a IA prometeu passar pra humano mas não abriu o caso, então o sistema abriu por ela.":
    {
      es: "Abierto automáticamente por el sistema — la IA prometió pasar a un humano pero no abrió el caso, así que el sistema lo abrió por ella.",
    },
  "O que o cliente precisa": { es: "Qué necesita el cliente" },
  "Por que a IA travou": { es: "Por qué se trabó la IA" },
  "O que você quer fazer?": { es: "¿Qué quieres hacer?" },
  "Resposta registrada; não repassada porque o atendimento mudou. Revise a conversa.": { es: "Respuesta registrada; no se transmitió porque la atención cambió. Revisa la conversación." },
  "Resposta registrada para processamento.": { es: "Respuesta registrada para su procesamiento." },
  "Resposta enviada.": { es: "Respuesta enviada." },
  "Escreva sua resposta para a IA...": { es: "Escribe tu respuesta para la IA..." },
  "Escolha uma das opções acima para enviar.": { es: "Elige una de las opciones de arriba para enviar." },
  "Enviando...": { es: "Enviando..." },
  // ─── #3810: encerrar sem avisar o cliente (lib/ai/case-copy.ts + painel) ───
  "Encerrar sem avisar o cliente": { es: "Cerrar sin avisar al cliente" },
  "Tira o caso da fila sem mandar nada: o cliente não recebe mensagem nenhuma.": { es: "Saca el caso de la cola sin enviar nada: el cliente no recibe ningún mensaje." },
  "Caso encerrado. O cliente não recebeu mensagem.": { es: "Caso cerrado. El cliente no recibió ningún mensaje." },
  "Escreva por que este caso não precisa mais de resposta (o cliente não recebe esta nota).": { es: "Escribe por qué este caso ya no necesita respuesta (el cliente no recibe esta nota)." },
  "A nota é obrigatória e fica só no caso. Nada é enviado ao cliente.": { es: "La nota es obligatoria y queda solo en el caso. No se envía nada al cliente." },
  "Encerrar caso": { es: "Cerrar caso" },
  "Escreva a nota do encerramento.": { es: "Escribe la nota del cierre." },
  "Encerramento de caso indisponível (config).": { es: "Cierre de caso no disponible (config)." },
  // ─── lib/ai/case-copy.ts (status, ações e timeline dos casos humanos) ───
  "Aguardando você": { es: "Esperándote" },
  "Virou atendimento humano": { es: "Se convirtió en atención humana" },
  "Aguardando o cliente responder — a IA avisa você quando tiver a informação.": {
    es: "Esperando que el cliente responda — la IA te avisa cuando tenga la información.",
  },
  "Este caso já foi concluído.": { es: "Este caso ya fue concluido." },
  "Este caso virou atendimento humano — não precisa mais de resposta aqui.": {
    es: "Este caso se convirtió en atención humana — ya no necesita respuesta aquí.",
  },
  "Este caso foi cancelado.": { es: "Este caso fue cancelado." },
  "Concluí": { es: "Concluí" },
  "A IA avisa o cliente e encerra o assunto.": { es: "La IA avisa al cliente y cierra el asunto." },
  "Preciso de info do cliente": { es: "Necesito info del cliente" },
  "A IA pergunta ao cliente e o caso volta pra você quando ele responder.": {
    es: "La IA le pregunta al cliente y el caso vuelve a ti cuando responda.",
  },
  "Não consigo — passar pra humano": { es: "No puedo — pasar a humano" },
  "Sai da IA: a conversa vira um atendimento humano de verdade.": {
    es: "Sale de la IA: la conversación se convierte en una atención humana de verdad.",
  },
  "A IA abriu o caso": { es: "La IA abrió el caso" },
  "Você respondeu": { es: "Tú respondiste" },
  "A IA perguntou ao cliente": { es: "La IA le preguntó al cliente" },
  "O cliente respondeu": { es: "El cliente respondió" },
  "O cliente não respondeu a tempo": { es: "El cliente no respondió a tiempo" },
  "Você concluiu o caso": { es: "Tú concluiste el caso" },
  "Você pediu uma informação ao cliente": { es: "Tú le pediste una información al cliente" },
  "Você decidiu passar para atendimento humano": { es: "Tú decidiste pasar a atención humana" },
  "O sistema abriu o caso automaticamente": { es: "El sistema abrió el caso automáticamente" },
  "Atualização do caso": { es: "Actualización del caso" },
  "Um roteador entende o que o cliente quer e entrega a conversa para o agente certo — plugado em um número de WhatsApp.":
    {
      es: "Un enrutador entiende lo que el cliente quiere y entrega la conversación al agente correcto — conectado a un número de WhatsApp.",
    },
  "Novo roteador": { es: "Nuevo enrutador" },
  "Um roteador entende o que o cliente quer e entrega a conversa para o agente certo — um número de vendas fala com quem quer comprar, um de suporte com quem já é cliente, tudo no mesmo WhatsApp. Crie um para o seu número e escolha quais agentes ele aciona.":
    {
      es: "Un enrutador entiende lo que el cliente quiere y entrega la conversación al agente correcto — un número de ventas habla con quien quiere comprar, uno de soporte con quien ya es cliente, todo en el mismo WhatsApp. Crea uno para tu número y elige qué agentes activa.",
    },
  "Criar meu primeiro roteador": { es: "Crear mi primer enrutador" },
  "Número removido": { es: "Número eliminado" },
  "Sem intenções configuradas": { es: "Sin intenciones configuradas" },
  "intenção": { es: "intención" },
  "intenções": { es: "intenciones" },
  "Roteador criado — agora escolha as intenções.": {
    es: "Enrutador creado — ahora elige las intenciones.",
  },
  "Escolha o número de WhatsApp que ele vai atender. Depois de criado, você define as intenções e para qual agente cada uma vai.":
    {
      es: "Elige el número de WhatsApp que va a atender. Después de creado, defines las intenciones y a qué agente va cada una.",
    },
  "Número de WhatsApp": { es: "Número de WhatsApp" },
  "Só é possível ter um roteador ativo por número.": { es: "Solo es posible tener un enrutador activo por número." },
  "Criar roteador": { es: "Crear enrutador" },
  ativo: { es: "activo" },
  inativo: { es: "inactivo" },
  "Excluir roteador": { es: "Eliminar enrutador" },
  "Identificação": { es: "Identificación" },
  "O número não pode ser trocado depois de criado — crie outro roteador para um número diferente.": {
    es: "El número no se puede cambiar después de creado — crea otro enrutador para un número diferente.",
  },
  "Ativo — está roteando as conversas deste número": { es: "Activo — está enrutando las conversaciones de este número" },
  "Ligar o roteador?": { es: "¿Activar el enrutador?" },
  "Desligar o roteador?": { es: "¿Desactivar el enrutador?" },
  "Vale na hora: as conversas deste número passam a ser distribuídas entre os agentes.": { es: "Vale al instante: las conversaciones de este número pasan a distribuirse entre los agentes." },
  "Vale na hora: as conversas deste número deixam de ser distribuídas pelo roteador.": { es: "Vale al instante: las conversaciones de este número dejan de distribuirse por el enrutador." },
  "Roteador ligado.": { es: "Enrutador activado." },
  "Roteador desligado.": { es: "Enrutador desactivado." },
  "Sair sem salvar? O que você mudou neste roteador será perdido.": { es: "¿Salir sin guardar? Lo que cambiaste en este enrutador se perderá." },
  "Inativo — não roteia nada": { es: "Inactivo — no enruta nada" },
  "Modelo que identifica a intenção": { es: "Modelo que identifica la intención" },
  "Modelo do classificador": { es: "Modelo del clasificador" },
  "Automático — usa o provedor da organização": { es: "Automático — usa el proveedor de la organización" },
  "chave desta instalação": { es: "clave de esta instalación" },
  "Nenhuma chave de IA utilizável nesta organização — cadastre uma em Configurações › Chaves de acesso à IA para poder escolher o modelo.":
    {
      es: "No hay ninguna clave de IA utilizable en esta organización — registra una en Configuración › Claves de acceso a la IA para poder elegir el modelo.",
    },
  "Só aparecem modelos de provedores com chave cadastrada aqui. Se a conta do provedor estiver sem crédito, a identificação falha e tudo cai no fallback.":
    {
      es: "Solo aparecen modelos de proveedores con clave registrada aquí. Si la cuenta del proveedor se queda sin crédito, la identificación falla y todo cae en el fallback.",
    },
  "Se nenhuma intenção casar": { es: "Si ninguna intención coincide" },
  "Agente de fallback": { es: "Agente de fallback" },
  "Nenhum — responde com o atendimento padrão": { es: "Ninguno — responde con la atención estándar" },
  "Quando a IA não tem certeza do que o cliente quer, ela chama este agente em vez de travar a conversa.": {
    es: "Cuando la IA no está segura de lo que quiere el cliente, llama a este agente en vez de trabar la conversación.",
  },
  "Intenções": { es: "Intenciones" },
  "Cada intenção descreve uma situação e diz qual agente deve assumir a conversa quando o cliente quer aquilo.": {
    es: "Cada intención describe una situación y dice qué agente debe asumir la conversación cuando el cliente quiere eso.",
  },
  "Intenção": { es: "Intención" },
  "Nenhuma intenção ainda. Sem intenções, toda conversa cai direto no agente de fallback (ou fica sem resposta automática, se você não escolher um).":
    {
      es: "Todavía no hay ninguna intención. Sin intenciones, toda conversación cae directo en el agente de fallback (o se queda sin respuesta automática, si no eliges uno).",
    },
  "O número volta a ser atendido pelos gatilhos normais dos agentes (sem roteamento por intenção). As intenções deste roteador são apagadas junto. Não é possível desfazer.":
    {
      es: "El número vuelve a ser atendido por los disparadores normales de los agentes (sin enrutamiento por intención). Las intenciones de este enrutador se borran junto. No se puede deshacer.",
    },
  "Nome da intenção": { es: "Nombre de la intención" },
  "Ex.: quer comprar": { es: "Ej.: quiere comprar" },
  "Agente que atende": { es: "Agente que atiende" },
  "Selecione o agente": { es: "Selecciona el agente" },
  "Remover intenção": { es: "Quitar intención" },
  "Quando escolher esta intenção": { es: "Cuándo elegir esta intención" },
  "Escreva como explicaria para um atendente novo: em que situação o cliente cai aqui.": {
    es: "Escribe como se lo explicarías a un atendente nuevo: en qué situación cae aquí el cliente.",
  },
  "Já existe outra intenção com este nome.": { es: "Ya existe otra intención con este nombre." },
  "Frases de exemplo (opcional)": { es: "Frases de ejemplo (opcional)" },
  "Remover exemplo": { es: "Quitar ejemplo" },
  "Sem frases de exemplo.": { es: "Sin frases de ejemplo." },
  "Ex.: quanto custa? (Enter)": { es: "Ej.: ¿cuánto cuesta? (Enter)" },
  "Testar classificação": { es: "Probar clasificación" },
  "O teste usa o que está salvo. Salve para testar as mudanças.": { es: "La prueba usa lo que está guardado. Guarda para probar los cambios." },
  "Escreva uma frase como um cliente escreveria e veja qual intenção e qual agente o roteador escolheria — sem afetar nenhuma conversa real.":
    {
      es: "Escribe una frase como la escribiría un cliente y mira qué intención y qué agente elegiría el enrutador — sin afectar ninguna conversación real.",
    },
  "Mensagem de teste": { es: "Mensaje de prueba" },
  "Testar como um contato (opcional)": { es: "Probar como un contacto (opcional)" },
  "Com um contato, o roteador também considera a agenda dele: atendimentos anteriores e compromissos futuros.":
    {
      es: "Con un contacto, el enrutador también considera su agenda: atenciones anteriores y compromisos futuros.",
    },
  "O que o roteador viu sobre o contato": { es: "Lo que el enrutador vio sobre el contacto" },
  "Ex.: oi, quero saber o preço do plano premium": { es: "Ej.: hola, quiero saber el precio del plan premium" },
  "Testando…": { es: "Probando…" },
  "nenhuma casou": { es: "ninguna coincidió" },
  "confiança": { es: "confianza" },
  "Confiança": { es: "Confianza" },
  "abaixo do mínimo de": { es: "por debajo del mínimo de" },
  "cairia no atendimento padrão em produção.": { es: "caería en la atención estándar en producción." },
  "Agente que atenderia": { es: "Agente que atendería" },
  "nenhum (sem fallback)": { es: "ninguno (sin fallback)" },
  "Resolva os campos destacados antes de salvar.": { es: "Resuelve los campos resaltados antes de guardar." },
  "Roteador salvo.": { es: "Enrutador guardado." },
  "Roteador removido.": { es: "Enrutador eliminado." },
  "Escolha o agente que atende esta intenção.": { es: "Elige el agente que atiende esta intención." },
  "Dê um nome curto para a intenção.": { es: "Dale un nombre corto a la intención." },
  "Descreva quando a IA deve escolher esta intenção.": { es: "Describe cuándo la IA debe elegir esta intención." },
  "1 ponto deste grupo precisa da sua atenção.": { es: "1 punto de este grupo necesita tu atención." },
  "A IA nunca para por gasto. Você vê o número nesta tela e decide o que fazer.": {
    es: "La IA nunca se detiene por gasto. Ves el número en esta pantalla y decides qué hacer.",
  },
  "A IA para de responder ao chegar em": { es: "La IA deja de responder al llegar a" },
  "A parada começa a valer": { es: "La parada empieza a valer" },
  "A parada começa a valer em": { es: "La parada empieza a valer el" },
  "A proteção de gasto está desligada nesta instalação (AI_BUDGET_ENFORCEMENT=off). O que estiver escolhido aqui não vale enquanto quem cuida do servidor não religar.": {
    es: "La protección de gasto está apagada en esta instalación (AI_BUDGET_ENFORCEMENT=off). Lo que esté elegido aquí no vale hasta que quien administra el servidor la vuelva a encender.",
  },
  "Abrimos um aviso na Central de avisos. A IA continua respondendo normalmente.": {
    es: "Abrimos un aviso en la Central de avisos. La IA sigue respondiendo normalmente.",
  },
  "Aguardando decisão": { es: "Esperando decisión" },
  "Aprendizado adicionado.": { es: "Aprendizaje añadido." },
  "Aprendizado arquivado.": { es: "Aprendizaje archivado." },
  "Aprendizado reativado.": { es: "Aprendizaje reactivado." },
  Aprendizados: { es: "Aprendizajes" },
  Aprovada: { es: "Aprobada" },
  Aprovar: { es: "Aprobar" },
  "Aprovar e ignorar viram registro — os dois. Quando você decidir a primeira, ela fica aqui.": {
    es: "Aprobar e ignorar quedan registrados — los dos. Cuando decidas el primero, queda aquí.",
  },
  "As conversas em andamento vão para a fila de atendimento humano — ninguém fica sem resposta, mas alguém precisa responder. Cada uma volta ao automático pelo botão \"Devolver ao automático\" no cabeçalho dela.": {
    es: "Las conversaciones en curso van a la fila de atención humana — nadie se queda sin respuesta, pero alguien tiene que responder. Cada una vuelve al automático con el botón \"Devolver al automático\" en su encabezado.",
  },
  "Assuntos mais procurados": { es: "Temas más buscados" },
  Até: { es: "Hasta" },
  "Até lá, só avisamos.": { es: "Hasta entonces, solo avisamos." },
  "Avisamos ao passar de": { es: "Avisamos al pasar de" },
  "Avisar ao chegar em (% do limite)": { es: "Avisar al llegar a (% del límite)" },
  "Avisos que você marcar como resolvidos ficam aqui.": { es: "Los avisos que marques como resueltos quedan aquí." },
  "Cada linha aqui é uma coisa que está limitando seu agente, e o que fazer a respeito — às vezes você mesmo, às vezes quem cuida da sua instalação.": {
    es: "Cada línea aquí es algo que está limitando a tu agente, y qué hacer al respecto — a veces tú mismo, a veces quien administra tu instalación.",
  },
  "Cada linha é uma coisa nova que o agente passou a saber, na ordem em que aconteceu.": {
    es: "Cada línea es algo nuevo que el agente aprendió, en el orden en que ocurrió.",
  },
  "Cadastrar assuntos": { es: "Registrar asuntos" },
  "Cadastrar uma chave": { es: "Registrar una clave" },
  "Carregando orçamento...": { es: "Cargando presupuesto..." },
  "Casos que precisaram de uma pessoa": { es: "Casos que necesitaron una persona" },
  Chave: { es: "Clave" },
  "Começar a valer agora, sem esperar as 72 horas": { es: "Empezar a valer ahora, sin esperar las 72 horas" },
  "Configurar no agente": { es: "Configurar en el agente" },
  "Configurar um roteador": { es: "Configurar un enrutador" },
  "Configuração avançada": { es: "Configuración avanzada" },
  "Consultas aos seus materiais": { es: "Consultas a tus materiales" },
  "Conteúdo da": { es: "Contenido de la" },
  "Conversas encaminhadas": { es: "Conversaciones encaminadas" },
  "O atendimento desta conversa mudou depois que o link foi criado. Escolha a conversa atual e autorize o envio de novo.": { es: "La atención de esta conversación cambió después de crearse el enlace. Elige la conversación actual y autoriza el envío de nuevo." },
  "Este cliente está sendo atendido neste instante. Espere alguns segundos e tente de novo.": { es: "Este cliente está siendo atendido en este momento. Espera unos segundos e inténtalo de nuevo." },
  "Este compromisso mudou enquanto a tela estava aberta. Atualize a página e tente de novo.": { es: "Este compromiso cambió mientras la pantalla estaba abierta. Actualiza la página e inténtalo de nuevo." },
  "O Google e o CRM discordam sobre este compromisso. Resolva a diferença antes de enviar o link.": { es: "Google y el CRM no coinciden sobre este compromiso. Resuelve la diferencia antes de enviar el enlace." },
  "Esta conversa não pode receber o link: ela é de outro contato, é um grupo, ou você não tem acesso a ela.": { es: "Esta conversación no puede recibir el enlace: es de otro contacto, es un grupo, o no tienes acceso a ella." },
  "Confirme a verificação em duas etapas nesta sessão para enviar o link.": { es: "Confirma la verificación en dos pasos en esta sesión para enviar el enlace." },
  "Só quem é responsável pelo compromisso pode enviar o link dele.": { es: "Solo quien es responsable del compromiso puede enviar su enlace." },
  "Ação desconhecida para o link do Meet.": { es: "Acción desconocida para el enlace de Meet." },
  "Não foi possível registrar a ação. O motivo ficou registrado no servidor com o identificador abaixo.": { es: "No se pudo registrar la acción. El motivo quedó registrado en el servidor con el identificador de abajo." },
  "Custo da IA no período": { es: "Costo de la IA en el período" },
  "Custo no período": { es: "Costo en el período" },
  "Chamadas de IA": { es: "Llamadas a la IA" },
  "Não foi possível carregar o uso de IA.": { es: "No fue posible cargar el uso de IA." },
  "cada resposta do agente pode fazer várias": { es: "cada respuesta del agente puede hacer varias" },
  "Turnos do agente": { es: "Turnos del agente" },
  "custo médio por turno:": { es: "costo promedio por turno:" },
  "sem turnos no período": { es: "sin turnos en el período" },
  "conta só os turnos que a fila ainda guarda": { es: "cuenta solo los turnos que la cola aún guarda" },
  "Taxa de cache": { es: "Tasa de caché" },
  "do texto enviado à IA veio do cache, que custa bem menos": { es: "del texto enviado a la IA vino de la caché, que cuesta mucho menos" },
  "Tempo de uma chamada à IA": { es: "Tiempo de una llamada a la IA" },
  "Tempo de uma chamada à IA por dia (segundos)": { es: "Tiempo de una llamada a la IA por día (segundos)" },
  "Deixe em branco para usar o endereço oficial do provedor. Use isto para apontar para um gateway compatível com a API da OpenAI — inclusive um modelo rodando na sua própria máquina.": {
    es: "Déjalo en blanco para usar la dirección oficial del proveedor. Usa esto para apuntar a un gateway compatible con la API de OpenAI — incluso un modelo corriendo en tu propia máquina.",
  },
  "Descreva a regra ou o aprendizado em texto simples.": {
    es: "Describe la regla o el aprendizaje en texto simple.",
  },
  Desinstalar: { es: "Desinstalar" },
  "Os agentes deixam de usar esta habilidade na hora. Para voltar, é preciso instalar de novo.": { es: "Los agentes dejan de usar esta habilidad al instante. Para volver, hay que instalarla de nuevo." },
  "Disponível depois de salvar \"Me avisar\" — e, quando você armar a parada, ela só começa a valer 72 horas depois.": {
    es: "Disponible después de guardar \"Avisarme\" — y, cuando configures la parada, solo empieza a valer 72 horas después.",
  },
  "Documento da organização": { es: "Documento de la organización" },
  "Editar limite": { es: "Editar límite" },
  "Endereço próprio (opcional)": { es: "Dirección propia (opcional)" },
  "Enviar skill (.zip)": { es: "Enviar skill (.zip)" },
  "Escolha o que acontece quando o gasto do mês chega no limite. Os valores são em dólar — é a moeda em que o provedor de IA cobra.": {
    es: "Elige qué pasa cuando el gasto del mes llega al límite. Los valores son en dólares — es la moneda en la que cobra el proveedor de IA.",
  },
  "Este ponto usa o modelo definido na versão publicada do agente.": {
    es: "Este punto usa el modelo definido en la versión publicada del agente.",
  },
  "Ex.: Nunca prometa desconto sem confirmar com um humano. Horário de atendimento: 9h–18h, seg-sex. Sempre chame o cliente pelo primeiro nome.": {
    es: "Ej.: Nunca prometas un descuento sin confirmar con un humano. Horario de atención: 9h–18h, lun-vie. Llama siempre al cliente por su primer nombre.",
  },
  "Ex.: Não oferecer frete grátis no primeiro contato": { es: "Ej.: No ofrecer envío gratis en el primer contacto" },
  "Execuções de IA": { es: "Ejecuciones de IA" },
  "Fatos e correções pontuais que os agentes também levam em conta — adicionados à mão ou aprendidos automaticamente pelo sistema a partir de conversas reais.": {
    es: "Hechos y correcciones puntuales que los agentes también toman en cuenta — añadidos a mano o aprendidos automáticamente por el sistema a partir de conversaciones reales.",
  },
  "Gasto de": { es: "Gasto de" },
  "Habilidades especializadas que seus agentes carregam só quando a conversa pede — instale prontas do catálogo ou envie a sua.": {
    es: "Habilidades especializadas que tus agentes cargan solo cuando la conversación lo pide — instala unas listas del catálogo o envía la tuya.",
  },
  "Habilidades instaladas": { es: "Habilidades instaladas" },
  "Habilidades mais usadas": { es: "Habilidades más usadas" },
  "Habilidades usadas": { es: "Habilidades usadas" },
  "Histórico de versões": { es: "Historial de versiones" },
  "IA parada por gasto": { es: "IA detenida por gasto" },
  Ignorada: { es: "Ignorada" },
  Ignorar: { es: "Ignorar" },
  "Instalando…": { es: "Instalando…" },
  Instalar: { es: "Instalar" },
  "Instalar uma habilidade": { es: "Instalar una habilidad" },
  "Instruções publicadas na Memória da IA. Valem para toda conversa, de todos os agentes.": {
    es: "Instrucciones publicadas en la Memoria de la IA. Valen para toda conversación, de todos los agentes.",
  },
  "Isto é só acompanhamento. A IA não vai parar sozinha por gasto.": {
    es: "Esto es solo seguimiento. La IA no se va a detener sola por gasto.",
  },
  "Já decididas": { es: "Ya decididas" },
  "Limite mensal (US$)": { es: "Límite mensual (US$)" },
  "Linha do tempo do aprendizado": { es: "Línea de tiempo del aprendizaje" },
  "Marcar resolvido": { es: "Marcar resuelto" },
  "Marcar todos resolvidos": { es: "Marcar todos como resueltos" },
  "Marcar {n} avisos como resolvidos?": { es: "¿Marcar {n} avisos como resueltos?" },
  "Marcar 1 aviso como resolvido?": { es: "¿Marcar 1 aviso como resuelto?" },
  "Todos os avisos em aberto saem da lista, inclusive os que não aparecem na tela.": {
    es: "Todos los avisos abiertos salen de la lista, incluso los que no aparecen en la pantalla.",
  },
  "Marcar resolvidos": { es: "Marcar resueltos" },
  "Mostrando {n} de {total}": { es: "Mostrando {n} de {total}" },
  "Abertos na clínica: {total} · Para você: {meus} · De outras pessoas da equipe: {outros}": {
    es: "Abiertos en la clínica: {total} · Para ti: {meus} · De otras personas del equipo: {outros}",
  },
  "o mais antigo": { es: "el más antiguo" },
  "Resolver os {n} deste assunto": { es: "Resolver los {n} de este asunto" },
  "Todos os avisos deste assunto saem da lista, inclusive os que não aparecem na tela.": {
    es: "Todos los avisos de este asunto salen de la lista, incluso los que no aparecen en la pantalla.",
  },
  "Não foi possível resolver todos os avisos. Confira a lista e tente novamente.": {
    es: "No se pudieron resolver todos los avisos. Revisa la lista e inténtalo de nuevo.",
  },
  "Não foi possível resolver os avisos deste assunto. Confira a lista e tente novamente.": {
    es: "No se pudieron resolver los avisos de este asunto. Revisa la lista e inténtalo de nuevo.",
  },
  "Falha ao resolver os avisos.": { es: "Fallo al resolver los avisos." },
  "Me avisar ao passar de": { es: "Avisarme al pasar de" },
  "Melhorias que você aprovou": { es: "Mejoras que aprobaste" },
  "Memória da IA": { es: "Memoria de la IA" },
  "Mensagem técnica do provedor": { es: "Mensaje técnico del proveedor" },
  "Mostrando só as falhas": { es: "Mostrando solo las fallas" },
  "Mudanças de passo no atendimento": { es: "Cambios de paso en la atención" },
  "Negócios fechados pelo agente": { es: "Negocios cerrados por el agente" },
  "Negócios perdidos pelo agente": { es: "Negocios perdidos por el agente" },
  "Nenhum aprendizado ainda. Use \"+ Novo aprendizado\" para ensinar algo que os agentes devem lembrar em toda conversa — ou aguarde o sistema sugerir aprendizados automaticamente a partir do atendimento real.": {
    es: "Todavía no hay ningún aprendizaje. Usa \"+ Nuevo aprendizaje\" para enseñar algo que los agentes deben recordar en toda conversación — o espera a que el sistema sugiera aprendizajes automáticamente a partir de la atención real.",
  },
  "Nenhum aprendizado arquivado.": { es: "Ningún aprendizaje archivado." },
  "Nenhum aviso em aberto": { es: "Ningún aviso abierto" },
  "Nenhum aviso resolvido": { es: "Ningún aviso resuelto" },
  "Nenhuma conversa foi classificada por assunto. Os assuntos são os que você cadastra no roteador do seu número.": {
    es: "Ninguna conversación fue clasificada por asunto. Los asuntos son los que registras en el enrutador de tu número.",
  },
  "Nenhuma conversa foi encaminhada. Isso só acontece em números que têm um roteador configurado — sem ele, tudo cai no atendimento padrão.": {
    es: "Ninguna conversación fue encaminada. Esto solo pasa en números que tienen un enrutador configurado — sin él, todo cae en la atención estándar.",
  },
  "Nenhuma decisão registrada ainda": { es: "Ninguna decisión registrada todavía" },
  "Nenhuma execução ainda. Assim que o agente atender alguém, aparece aqui.": {
    es: "Todavía no hay ninguna ejecución. En cuanto el agente atienda a alguien, aparece aquí.",
  },
  "Nenhuma falha": { es: "Ninguna falla" },
  "Nenhuma falha registrada.": { es: "Ninguna falla registrada." },
  "Nenhuma habilidade foi usada neste período, então não há o que ranquear.": {
    es: "Ninguna habilidad fue usada en este período, así que no hay nada que rankear.",
  },
  "Nenhuma habilidade foi usada. Ou o agente ainda não tem nenhuma instalada, ou as conversas do período não pediram nenhuma.": {
    es: "Ninguna habilidad fue usada. O el agente todavía no tiene ninguna instalada, o las conversaciones del período no pidieron ninguna.",
  },
  "Nenhuma proposta esperando você": { es: "Ninguna propuesta esperándote" },
  "Nenhuma skill instalada ainda. Instale uma pronta do catálogo abaixo ou envie a sua em \"Enviar skill (.zip)\".": {
    es: "Todavía no hay ninguna skill instalada. Instala una lista del catálogo de abajo o envía la tuya en \"Enviar skill (.zip)\".",
  },
  "Nenhuma skill nova no catálogo — você já instalou tudo que a plataforma oferece hoje.": {
    es: "Ninguna skill nueva en el catálogo — ya instalaste todo lo que la plataforma ofrece hoy.",
  },
  "Nenhuma versão publicada ainda": { es: "Ninguna versión publicada todavía" },
  "Nesta instalação a proteção só avisa (AI_BUDGET_ENFORCEMENT=avisar): mesmo com \"Parar a IA\" escolhido, ela vai continuar respondendo.": {
    es: "En esta instalación la protección solo avisa (AI_BUDGET_ENFORCEMENT=avisar): incluso con \"Detener la IA\" elegido, ella va a seguir respondiendo.",
  },
  "Novo aprendizado": { es: "Nuevo aprendizaje" },
  "Não consegui carregar a configuração de IA": { es: "No pude cargar la configuración de IA" },
  "Não consegui carregar as execuções": { es: "No pude cargar las ejecuciones" },
  "Não conseguimos carregar os números agora. Recarregue a página em alguns instantes — se continuar assim, avise quem cuida da sua instalação.": {
    es: "No pudimos cargar los números ahora. Recarga la página en unos instantes — si sigue así, avisa a quien administra tu instalación.",
  },
  "O agente não consultou seus materiais. Ou não há nada publicado na base de conhecimento, ou as conversas não chegaram a precisar.": {
    es: "El agente no consultó tus materiales. O no hay nada publicado en la base de conocimiento, o las conversaciones no llegaron a necesitarlo.",
  },
  "O catálogo deste provedor ainda não foi baixado. Digite o identificador do modelo como o provedor o nomeia — a lista completa aparece sozinha depois da primeira sincronização.": {
    es: "El catálogo de este proveedor todavía no se descargó. Escribe el identificador del modelo tal como el proveedor lo nombra — la lista completa aparece sola después de la primera sincronización.",
  },
  "O que aconteceu:": { es: "Qué pasó:" },
  "O que ele fez": { es: "Lo que hizo" },
  "O que está travando": { es: "Lo que está trabando" },
  "O que fazer:": { es: "Qué hacer:" },
  "O que mudou no resultado": { es: "Lo que cambió en el resultado" },
  "O que o agente deve saber": { es: "Lo que el agente debe saber" },
  "O que precisa da atenção da equipe: conexões caídas, tarefas que falharam, conversas que precisam de uma pessoa.": {
    es: "Lo que necesita la atención del equipo: conexiones caídas, tareas que fallaron, conversaciones que necesitan a una persona.",
  },
  "O que os clientes mais quiseram, segundo o que o roteador entendeu de cada conversa.": {
    es: "Lo que los clientes más quisieron, según lo que el enrutador entendió de cada conversación.",
  },
  "O que seu agente aprendeu": { es: "Lo que tu agente aprendió" },
  "O que seu agente aprendeu no período, o que ele fez com isso, o que mudou no seu resultado — e o que ainda está travando.": {
    es: "Lo que tu agente aprendió en el período, qué hizo con eso, qué cambió en tu resultado — y qué sigue trabando.",
  },
  "O que seus agentes já sabem fazer além da conversa comum — cada skill só entra em ação quando o assunto pede.": {
    es: "Lo que tus agentes ya saben hacer además de la conversación común — cada skill solo entra en acción cuando el tema lo pide.",
  },
  "O que você pagou aos provedores de IA para tudo isto acontecer.": {
    es: "Lo que pagaste a los proveedores de IA para que todo esto pasara.",
  },
  "O texto-base que qualquer agente de IA lê antes de responder — como a \"política da casa\" que todo atendente novo teria que decorar.": {
    es: "El texto base que cualquier agente de IA lee antes de responder — como la \"política de la casa\" que todo atendente nuevo tendría que memorizar.",
  },
  "O trabalho do dia a dia: quantas vezes ele usou cada recurso que você deu a ele.": {
    es: "El trabajo del día a día: cuántas veces usó cada recurso que le diste.",
  },
  Ocultar: { es: "Ocultar" },
  "Onde o agente mais precisou de conhecimento especializado.": {
    es: "Dónde el agente más necesitó conocimiento especializado.",
  },
  "Orçamento de IA": { es: "Presupuesto de IA" },
  "Orçamento mensal de IA": { es: "Presupuesto mensual de IA" },
  "Para avisar ou parar no limite, ele precisa ser de pelo menos": {
    es: "Para avisar o detenerse en el límite, tiene que ser de al menos",
  },
  "Para personalizar uma skill instalada, basta reenviar um .zip com o mesmo nome — a sua versão passa a valer no lugar da do catálogo. Não há editor dentro do sistema nesta fase.": {
    es: "Para personalizar una skill instalada, basta con reenviar un .zip con el mismo nombre — tu versión pasa a valer en lugar de la del catálogo. No hay editor dentro del sistema en esta fase.",
  },
  "Parar a IA ao chegar em": { es: "Detener la IA al llegar a" },
  "Passaram para uma pessoa": { es: "Pasaron a una persona" },
  "Passou do limite": { es: "Pasó del límite" },
  Provedor: { es: "Proveedor" },
  "Próximos passos que o assistente sugeriu e esperam sua decisão. Aprovar e ignorar são registrados — ignorar é uma decisão, não a falta dela.": {
    es: "Próximos pasos que el asistente sugirió y esperan tu decisión. Aprobar e ignorar quedan registrados — ignorar es una decisión, no la falta de ella.",
  },
  "Publicada em": { es: "Publicada el" },
  "Publicar material": { es: "Publicar material" },
  "Publicar uma regra": { es: "Publicar una regla" },
  "Publicar versão": { es: "Publicar versión" },
  "Publicar nova versão da memória?": { es: "¿Publicar una nueva versión de la memoria?" },
  "Vale na hora para todos os agentes, em todas as conversas.": { es: "Vale al instante para todos los agentes, en todas las conversaciones." },
  "Quando isso acontecer, as conversas em andamento vão para a fila de atendimento humano e voltam ao automático uma a uma, pelo cabeçalho de cada conversa.": {
    es: "Cuando eso pase, las conversaciones en curso van a la fila de atención humana y vuelven al automático una a una, por el encabezado de cada conversación.",
  },
  "Quando algo precisar da atenção da equipe, o aviso aparece aqui.": {
    es: "Cuando algo necesite la atención del equipo, el aviso aparece aquí.",
  },
  "Quando o assistente sugerir um próximo passo, ele aparece aqui — e some daqui assim que você decidir.": {
    es: "Cuando el asistente sugiera un próximo paso, aparece aquí — y desaparece de aquí en cuanto decidas.",
  },
  "Quantas vezes o agente foi procurar a resposta no que você escreveu, em vez de improvisar.": {
    es: "Cuántas veces el agente fue a buscar la respuesta en lo que escribiste, en vez de improvisar.",
  },
  "Quantas vezes o agente puxou uma habilidade especializada para dar conta da conversa.": {
    es: "Cuántas veces el agente usó una habilidad especializada para resolver la conversación.",
  },
  "Quantas vezes o sistema leu o que o cliente queria e escolheu qual atendimento devia responder.": {
    es: "Cuántas veces el sistema leyó lo que el cliente quería y eligió qué atención debía responder.",
  },
  "Quanto a inteligência artificial custou, quantas vezes foi chamada, quantos turnos o agente fez, quanto demora uma chamada e quantas vezes precisou chamar uma pessoa — nos últimos 30 dias.": {
    es: "Cuánto costó la inteligencia artificial, cuántas veces fue llamada, cuántos turnos hizo el agente, cuánto tarda una llamada y cuántas veces necesitó llamar a una persona — en los últimos 30 días.",
  },
  "Quanto foi para uma pessoa (%)": { es: "Cuánto pasó a una persona (%)" },
  Reabrir: { es: "Reabrir" },
  Reativar: { es: "Reactivar" },
  "Regras e aprendizados que TODOS os agentes de IA desta organização seguem em qualquer conversa — não é uma configuração de um agente específico.": {
    es: "Reglas y aprendizajes que TODOS los agentes de IA de esta organización siguen en cualquier conversación — no es una configuración de un agente específico.",
  },
  "Regras que você ensinou": { es: "Reglas que enseñaste" },
  Resolvidos: { es: "Resueltos" },
  "Restaurar como nova versão": { es: "Restaurar como nueva versión" },
  "Salvando...": { es: "Guardando..." },
  "Salvar aprendizado": { es: "Guardar aprendizaje" },
  "Se falhar:": { es: "Si falla:" },
  "Sem dados no período": { es: "Sin datos en el período" },
  "Sem limite definido — a IA não vai parar sozinha por gasto.": {
    es: "Sin límite definido — la IA no se va a detener sola por gasto.",
  },
  "Seu agente ainda não aprendeu nada neste período. Ele aprende de três jeitos: você publica uma regra em Assistente › Conhecimento › Memória, aprova uma sugestão de melhoria na aba Propostas do agente, ou instala uma habilidade em Assistente › Conhecimento › Habilidades.": {
    es: "Tu agente todavía no aprendió nada en este período. Aprende de tres formas: publicas una regla en Asistente › Conocimiento › Memoria, apruebas una sugerencia de mejora en la pestaña Propuestas del agente, o instalas una habilidad en Asistente › Conocimiento › Habilidades.",
  },
  "Seu sistema usa inteligência artificial em": { es: "Tu sistema usa inteligencia artificial en" },
  "Skills da IA": { es: "Skills de la IA" },
  "Skills instaladas": { es: "Skills instaladas" },
  "Skills prontas, mantidas pela plataforma, disponíveis para instalar com um clique.": {
    es: "Skills listas, mantenidas por la plataforma, disponibles para instalar con un clic.",
  },
  "Skills que o agente passou a carregar quando a conversa pede — por exemplo, fechar um agendamento.": {
    es: "Skills que el agente pasó a cargar cuando la conversación lo pide — por ejemplo, cerrar una cita.",
  },
  "Somente admins podem publicar uma nova versão.": { es: "Solo los admins pueden publicar una nueva versión." },
  "Sugestões que o sistema tirou dos próprios atendimentos e que você revisou e aceitou.": {
    es: "Sugerencias que el sistema sacó de las propias atenciones y que revisaste y aceptaste.",
  },
  "Só acompanhar": { es: "Solo seguimiento" },
  "Tentar de novo": { es: "Intentar de nuevo" },
  "Tipo de uso": { es: "Tipo de uso" },
  Tokens: { es: "Tokens" },
  "Tudo o que entrou na cabeça dele neste período, e de onde veio.": {
    es: "Todo lo que entró en su cabeza en este período, y de dónde vino.",
  },
  "Tudo que a inteligência artificial fez por aqui — e, quando algo falhou, o que aconteceu e o que fazer.": {
    es: "Todo lo que la inteligencia artificial hizo por aquí — y, cuando algo falló, qué pasó y qué hacer.",
  },
  "Usando:": { es: "Usando:" },
  "Uso de IA": { es: "Uso de IA" },
  "Ver aprendizados arquivados": { es: "Ver aprendizajes archivados" },
  "Ver aprendizados ativos": { es: "Ver aprendizajes activos" },
  "Ver habilidades disponíveis": { es: "Ver habilidades disponibles" },
  "Ver sugestões de melhoria": { es: "Ver sugerencias de mejora" },
  "Ver só as falhas": { es: "Ver solo las fallas" },
  "Você ainda não cadastrou nenhuma chave de provedor. Enquanto isso, tudo usa a chave que veio na instalação.": {
    es: "Todavía no registraste ninguna clave de proveedor. Mientras tanto, todo usa la clave que vino con la instalación.",
  },
  "Volume de texto processado por dia": { es: "Volumen de texto procesado por día" },
  "a cada 100": { es: "cada 100" },
  "a maioria responde em": { es: "la mayoría responde en" },
  "agora usa": { es: "ahora usa" },
  "aprendido automaticamente": { es: "aprendido automáticamente" },
  ativa: { es: "activa" },
  "atualizada em": { es: "actualizada el" },
  caracteres: { es: "caracteres" },
  "carregado no editor. Clique em \"Publicar versão\" para confirmar.": {
    es: "cargado en el editor. Haz clic en \"Publicar versión\" para confirmar.",
  },
  código: { es: "código" },
  "da instalação": { es: "de la instalación" },
  "depois de salvar. É o tempo de você ver o aviso chegar antes que alguma conversa pare.": {
    es: "después de guardar. Es el tiempo para que veas llegar el aviso antes de que alguna conversación se detenga.",
  },
  "desinstalada.": { es: "desinstalada." },
  "do catálogo": { es: "del catálogo" },
  "do limite": { es: "del límite" },
  "do limite. A IA não para.": { es: "del límite. La IA no se detiene." },
  "enviada e instalada com sucesso.": { es: "enviada e instalada con éxito." },
  escolha: { es: "elige" },
  "este é o pior caso comum": { es: "este es el peor caso común" },
  "execuções falharam.": { es: "ejecuciones fallaron." },
  "execuções.": { es: "ejecuciones." },
  falhou: { es: "falló" },
  fixo: { es: "fijo" },
  "gastos de": { es: "gastados de" },
  "gastos este mês": { es: "gastados este mes" },
  horas: { es: "horas" },
  "instalada — já vale para os agentes desta organização.": {
    es: "instalada — ya vale para los agentes de esta organización.",
  },
  "lugares diferentes. Aqui você vê qual está atendendo cada um — e troca, se quiser.": {
    es: "lugares diferentes. Aquí ves cuál está atendiendo cada uno — y lo cambias, si quieres.",
  },
  manual: { es: "manual" },
  "menos de 0,1 a cada 100": { es: "menos de 0,1 cada 100" },
  "nas últimas": { es: "en las últimas" },
  "no dia": { es: "en el día" },
  "no período": { es: "en el período" },
  "não consegui carregar": { es: "no pude cargar" },
  "não consegui carregar a configuração": { es: "no pude cargar la configuración" },
  "não consegui falar com o servidor": { es: "no pude comunicarme con el servidor" },
  "não consegui salvar": { es: "no pude guardar" },
  "não definido": { es: "no definido" },
  "pior caso comum": { es: "peor caso común" },
  ponto: { es: "punto" },
  pontos: { es: "puntos" },
  "pontos deste grupo precisam da sua atenção.": { es: "puntos de este grupo necesitan tu atención." },
  por: { es: "por" },
  "por mês. Abaixo disso não é orçamento de": { es: "por mes. Por debajo de eso no es presupuesto de" },
  "precisa de ferramentas": { es: "necesita herramientas" },
  "publicada — já vale para todos os agentes.": { es: "publicada — ya vale para todos los agentes." },
  "quanto mais alto, mais a IA precisou de ajuda": { es: "cuanto más alto, más ayuda necesitó la IA" },
  "resposta inesperada do servidor": { es: "respuesta inesperada del servidor" },
  "sem ferramentas": { es: "sin herramientas" },
  "um atendimento — é erro de digitação. Se você só quer acompanhar o gasto sem limite, escolha \"Só acompanhar\".": {
    es: "una atención — es un error de tipeo. Si solo quieres seguir el gasto sin límite, elige \"Solo seguimiento\".",
  },
  "valores em dólar (é a moeda em que o provedor de IA cobra)": {
    es: "valores en dólares (es la moneda en la que cobra el proveedor de IA)",
  },
  "⚠️ Atenção: o produto ainda não sabe o preço do modelo em uso, então o gasto medido é menor que o real e esta parada pode não disparar.": {
    es: "⚠️ Atención: el producto todavía no sabe el precio del modelo en uso, así que el gasto medido es menor que el real y esta parada puede no dispararse.",
  },
  "O que aconteceu com os seus negócios neste período. Para saber se melhorou, mude as datas acima e compare com o mês anterior.": {
    es: "Lo que pasó con tus negocios en este período. Para saber si mejoró, cambia las fechas de arriba y compara con el mes anterior.",
  },
  "Clientes que o agente marcou como fechados. Negócio que a sua equipe fechou na mão, movendo o cartão no quadro, não entra aqui.": {
    es: "Clientes que el agente marcó como cerrados. El negocio que tu equipo cerró a mano, moviendo la tarjeta en el tablero, no entra aquí.",
  },
  "Clientes que o agente marcou como perdidos — contraponto necessário, porque ganhos sem perdidos ao lado enganam. Também não conta o que a sua equipe marcou na mão.": {
    es: "Clientes que el agente marcó como perdidos — contrapunto necesario, porque los cierres sin las pérdidas al lado engañan. Tampoco cuenta lo que tu equipo marcó a mano.",
  },
  "Quantas vezes o agente registrou que um cliente mudou de passo no atendimento — o sinal de que a conversa andou, e não só aconteceu. Inclui as mudanças para fechado e para perdido, então não leia como só progresso. Cartão movido à mão no quadro não entra aqui.": {
    es: "Cuántas veces el agente registró que un cliente cambió de paso en la atención — la señal de que la conversación avanzó, y no solo ocurrió. Incluye los cambios a cerrado y a perdido, así que no lo leas como solo progreso. La tarjeta movida a mano en el tablero no entra aquí.",
  },
  "Conversas que precisaram de uma pessoa, a cada 100 mensagens recebidas. Leia como estimativa: no geral o mesmo caso conta uma vez só, mesmo que precise de ajuda várias vezes, mas em parte dos atendimentos ele pode contar mais de uma.": {
    es: "Conversaciones que necesitaron a una persona, cada 100 mensajes recibidos. Léelo como estimación: en general el mismo caso cuenta una sola vez, aunque necesite ayuda varias veces, pero en parte de las atenciones puede contar más de una.",
  },
  "Não houve atendimento neste período, então os zeros abaixo querem dizer \"nada aconteceu\", e não \"foi mal\". Mude as datas acima para um período com movimento.": {
    es: "No hubo atención en este período, así que los ceros de abajo quieren decir \"no pasó nada\", y no \"salió mal\". Cambia las fechas de arriba a un período con movimiento.",
  },
  "Parte do que a IA gastou este mês não entra nesta conta: o produto ainda não sabe o preço do modelo que está em uso, então o número abaixo é MENOR que o real e a parada no limite pode não acontecer. Enquanto isso, acompanhe o gasto direto no painel do seu provedor de IA.": {
    es: "Parte de lo que la IA gastó este mes no entra en esta cuenta: el producto todavía no sabe el precio del modelo que está en uso, así que el número de abajo es MENOR que el real y la parada en el límite puede no ocurrir. Mientras tanto, sigue el gasto directo en el panel de tu proveedor de IA.",
  },
  "Atender o cliente": {
    es: "Atender al cliente",
  },
  "Escrever o que o cliente lê e agir no funil durante a conversa.": {
    es: "Escribir lo que el cliente lee y actuar en el embudo durante la conversación.",
  },
  "Entender a conversa": {
    es: "Entender la conversación",
  },
  "Ler o que chegou e decidir o que aquilo significa para o negócio.": {
    es: "Leer lo que llegó y decidir qué significa eso para el negocio.",
  },
  "Proteger a operação": {
    es: "Proteger la operación",
  },
  "Barrar manipulação e promessa que a empresa não pode cumprir.": {
    es: "Frenar la manipulación y las promesas que la empresa no puede cumplir.",
  },
  "Lembrar e buscar": {
    es: "Recordar y buscar",
  },
  "Guardar o essencial da conversa e achar o material certo do seu negócio.": {
    es: "Guardar lo esencial de la conversación y encontrar el material correcto de tu negocio.",
  },
  "Ver e ouvir": {
    es: "Ver y oír",
  },
  "Transformar áudio, imagem e vídeo do cliente em texto que o agente entende.": {
    es: "Transformar audio, imagen y video del cliente en texto que el agente entiende.",
  },
  "Melhorar e testar": {
    es: "Mejorar y probar",
  },
  "Avaliar o próprio desempenho e conferir se a configuração está de pé.": {
    es: "Evaluar el propio desempeño y comprobar que la configuración esté en pie.",
  },
  "Responder o cliente": {
    es: "Responder al cliente",
  },
  "Escreve a resposta que o cliente lê no WhatsApp, consultando o material do seu negócio e usando as ferramentas do CRM.": {
    es: "Escribe la respuesta que el cliente lee en WhatsApp, consultando el material de tu negocio y usando las herramientas del CRM.",
  },
  "O cliente manda mensagem e ninguém responde. A conversa fica parada na tela de Conversas sem aviso.": {
    es: "El cliente manda un mensaje y nadie responde. La conversación queda detenida en la pantalla de Conversaciones sin aviso.",
  },
  "Trabalhar o funil": {
    es: "Trabajar el embudo",
  },
  "Cria o lead, move de etapa e registra o que ficou combinado, enquanto a conversa acontece.": {
    es: "Crea el lead, lo mueve de etapa y registra lo que quedó acordado, mientras la conversación ocurre.",
  },
  "O cliente é atendido normalmente, mas nada aparece no funil — nenhum lead criado, nenhuma etapa movida.": {
    es: "El cliente es atendido normalmente, pero nada aparece en el embudo — ningún lead creado, ninguna etapa movida.",
  },
  "Revisar o atendimento": {
    es: "Revisar la atención",
  },
  "Confere, depois de cada atendimento, o que outro agente ou a equipe fez e deixa recomendações ou ajusta o funil dentro do que você autorizou.": {
    es: "Revisa, después de cada atención, lo que hizo otro agente o el equipo y deja recomendaciones o ajusta el embudo dentro de lo que autorizaste.",
  },
  "Os atendimentos continuam normalmente, mas nenhuma revisão aparece e nenhum ponto é deixado para a equipe.": {
    es: "Las atenciones siguen con normalidad, pero ninguna revisión aparece y ningún punto queda para el equipo.",
  },
  "Abordar quem preencheu o formulário": {
    es: "Abordar a quien completó el formulario",
  },
  "Escreve a primeira mensagem para quem acabou de preencher um formulário, usando os campos que a pessoa respondeu e a orientação que você deu na automação.": {
    es: "Escribe el primer mensaje para quien acaba de completar un formulario, usando los campos que la persona respondió y la orientación que diste en la automatización.",
  },
  "O lead entra pelo formulário, a automação roda, e a mensagem de abordagem nunca é escrita — o contato fica no funil sem ninguém falar com ele.": {
    es: "El lead entra por el formulario, la automatización corre, y el mensaje de abordaje nunca se escribe — el contacto queda en el embudo sin que nadie le hable.",
  },
  "Sugerir resposta ao atendente": {
    es: "Sugerir respuesta al agente humano",
  },
  "Escreve um rascunho de resposta para o atendente humano revisar antes de enviar.": {
    es: "Escribe un borrador de respuesta para que el agente humano lo revise antes de enviarlo.",
  },
  "O botão de sugerir resposta não traz nada, e o atendente escreve do zero sem saber por quê.": {
    es: "El botón de sugerir respuesta no trae nada, y el agente humano escribe desde cero sin saber por qué.",
  },
  "Responder (motor antigo)": {
    es: "Responder (motor antiguo)",
  },
  "Caminho de resposta anterior ao motor de agentes atual, mantido para instalações que ainda o usam.": {
    es: "Camino de respuesta anterior al motor de agentes actual, mantenido para instalaciones que todavía lo usan.",
  },
  "Nas instalações que ainda dependem dele, o cliente fica sem resposta e a conversa não avança.": {
    es: "En las instalaciones que todavía dependen de él, el cliente se queda sin respuesta y la conversación no avanza.",
  },
  "Escolher qual agente atende": {
    es: "Elegir qué agente atiende",
  },
  "Lê a mensagem que chegou e decide qual dos seus agentes deve pegar aquela conversa.": {
    es: "Lee el mensaje que llegó y decide cuál de tus agentes debe tomar esa conversación.",
  },
  "A conversa cai sempre no mesmo agente, ou em nenhum — como se os roteadores que você configurou não existissem.": {
    es: "La conversación cae siempre en el mismo agente, o en ninguno — como si los enrutadores que configuraste no existieran.",
  },
  "Identificar a etapa do lead": {
    es: "Identificar la etapa del lead",
  },
  "Lê a conversa e sugere em que etapa do funil aquele cliente está de verdade.": {
    es: "Lee la conversación y sugiere en qué etapa del embudo está realmente ese cliente.",
  },
  "Os leads param de andar sozinhos pelo funil e ficam todos na etapa em que entraram.": {
    es: "Los leads dejan de avanzar solos por el embudo y quedan todos en la etapa en la que entraron.",
  },
  "Medir o clima da conversa": {
    es: "Medir el clima de la conversación",
  },
  "Avalia se o cliente está satisfeito ou irritado, para escalar ao humano antes de perder a venda.": {
    es: "Evalúa si el cliente está satisfecho o molesto, para escalar a una persona antes de perder la venta.",
  },
  "Cliente irritado não é mais escalado para um humano, e a insatisfação só aparece quando ele já sumiu.": {
    es: "El cliente molesto ya no se escala a una persona, y la insatisfacción solo aparece cuando ya desapareció.",
  },
  "Ler a resposta ao follow-up": {
    es: "Leer la respuesta al seguimiento",
  },
  "Entende se o cliente aceitou, recusou ou pediu para falar depois, e encaminha o fluxo conforme isso.": {
    es: "Entiende si el cliente aceptó, rechazó o pidió hablar después, y encamina el flujo según eso.",
  },
  "O follow-up trava no mesmo passo: o cliente respondeu, mas o fluxo não segue para lugar nenhum.": {
    es: "El seguimiento se traba en el mismo paso: el cliente respondió, pero el flujo no avanza a ningún lado.",
  },
  "Ler a conversa antes do primeiro follow-up": {
    es: "Leer la conversación antes del primer seguimiento",
  },
  "Antes da primeira mensagem de um follow-up de silêncio, lê a conversa: não envia quando o cliente já marcou horário ou já pagou, e espera quando há uma promessa no prazo, para ler de novo na hora combinada.": {
    es: "Antes del primer mensaje de un seguimiento por silencio, lee la conversación: no envía cuando el cliente ya reservó un horario o ya pagó, y espera cuando hay una promesa dentro del plazo, para volver a leer a la hora acordada.",
  },
  "A primeira mensagem do follow-up sai sem ler a conversa, como antes, e o evento do envio diz que a leitura falhou.": {
    es: "El primer mensaje del seguimiento sale sin leer la conversación, como antes, y el evento del envío dice que la lectura falló.",
  },
  "Escolher a hora do follow-up": {
    es: "Elegir la hora del seguimiento",
  },
  "Decide o melhor momento para retomar uma conversa que esfriou.": {
    es: "Decide el mejor momento para retomar una conversación que se enfrió.",
  },
  "As retomadas saem todas no mesmo horário fixo, sem respeitar o ritmo de cada cliente.": {
    es: "Las retomas salen todas en el mismo horario fijo, sin respetar el ritmo de cada cliente.",
  },
  "Barrar tentativa de manipulação": {
    es: "Frenar intento de manipulación",
  },
  "Percebe quando alguém tenta enganar o agente para ele fugir das suas regras.": {
    es: "Detecta cuando alguien intenta engañar al agente para que se salga de sus reglas.",
  },
  "O agente passa a aceitar instruções de estranhos e pode falar em nome da empresa coisas que você nunca autorizou.": {
    es: "El agente pasa a aceptar instrucciones de extraños y puede decir en nombre de la empresa cosas que nunca autorizaste.",
  },
  "Impedir promessa que não se cumpre": {
    es: "Impedir promesas que no se cumplen",
  },
  "Confere se a resposta promete prazo, desconto ou condição que a empresa não pode honrar.": {
    es: "Verifica si la respuesta promete un plazo, descuento o condición que la empresa no puede cumplir.",
  },
  "O agente promete ao cliente coisas que a operação não entrega, e a cobrança chega depois.": {
    es: "El agente le promete al cliente cosas que la operación no entrega, y el reclamo llega después.",
  },
  "Resumir a conversa longa": {
    es: "Resumir la conversación larga",
  },
  "Condensa uma conversa comprida no essencial, para o agente não perder o fio nem encarecer cada resposta.": {
    es: "Condensa una conversación larga en lo esencial, para que el agente no pierda el hilo ni encarezca cada respuesta.",
  },
  "Em conversas longas o agente esquece o que já foi combinado e começa a repetir perguntas.": {
    es: "En conversaciones largas el agente olvida lo que ya se acordó y empieza a repetir preguntas.",
  },
  "Guardar o combinado": {
    es: "Guardar lo acordado",
  },
  "Extrai da conversa os compromissos, objeções e dados do cliente antes de fechar o atendimento.": {
    es: "Extrae de la conversación los compromisos, objeciones y datos del cliente antes de cerrar la atención.",
  },
  "O que foi combinado com o cliente não fica registrado, e o próximo atendimento começa do zero.": {
    es: "Lo que se acordó con el cliente no queda registrado, y la próxima atención empieza de cero.",
  },
  "Fechar o atendimento": {
    es: "Cerrar la atención",
  },
  "Escreve o resumo de encerramento do turno, que o próximo atendimento lê ao abrir.": {
    es: "Escribe el resumen de cierre del turno, que la próxima atención lee al abrir.",
  },
  "Cada retomada de conversa parece a primeira: o agente não sabe o que aconteceu antes.": {
    es: "Cada retoma de conversación parece la primera: el agente no sabe qué pasó antes.",
  },
  "Indexar o seu material": {
    es: "Indexar tu material",
  },
  "Prepara os documentos do seu negócio para que o agente consiga encontrá-los na hora de responder.": {
    es: "Prepara los documentos de tu negocio para que el agente pueda encontrarlos al momento de responder.",
  },
  "O material indexado e a busca precisam usar exatamente o mesmo modelo — são coordenadas de um mesmo mapa. Trocar só um dos lados não dá erro: o agente simplesmente para de achar o seu conteúdo, sem avisar. Para mudar de modelo aqui é preciso reindexar tudo de uma vez.": {
    es: "El material indexado y la búsqueda necesitan usar exactamente el mismo modelo — son coordenadas de un mismo mapa. Cambiar solo un lado no da error: el agente simplemente deja de encontrar tu contenido, sin avisar. Para cambiar de modelo aquí hace falta reindexar todo de una vez.",
  },
  "Você sobe um documento e ele nunca fica pronto para uso; o agente responde sem conhecer o seu material.": {
    es: "Subes un documento y nunca queda listo para usar; el agente responde sin conocer tu material.",
  },
  "Buscar no seu material": {
    es: "Buscar en tu material",
  },
  "Encontra, entre os seus documentos, os trechos que respondem à pergunta do cliente.": {
    es: "Encuentra, entre tus documentos, los fragmentos que responden a la pregunta del cliente.",
  },
  "Precisa usar o mesmo modelo com que o material foi indexado. Se divergir, a busca continua funcionando e devolve resultados errados — falha silenciosa, e por isso a troca é feita junto com a reindexação, não aqui.": {
    es: "Necesita usar el mismo modelo con el que se indexó el material. Si difiere, la búsqueda sigue funcionando y devuelve resultados incorrectos — falla silenciosa, y por eso el cambio se hace junto con la reindexación, no aquí.",
  },
  "O agente responde de forma genérica, ignorando o que está escrito nos seus documentos.": {
    es: "El agente responde de forma genérica, ignorando lo que está escrito en tus documentos.",
  },
  "Ouvir o áudio do cliente": {
    es: "Escuchar el audio del cliente",
  },
  "Transforma o áudio que o cliente mandou em texto que o agente lê.": {
    es: "Transforma el audio que envió el cliente en texto que el agente lee.",
  },
  "Usa o padrão de transcrição da OpenAI, que é o formato que os serviços do mercado implementam. Aceita apontar para outro serviço compatível — inclusive um rodando na sua própria máquina — mas exige uma chave desse serviço, separada da chave do modelo de conversa.": {
    es: "Usa el estándar de transcripción de OpenAI, que es el formato que implementan los servicios del mercado. Acepta apuntar a otro servicio compatible — incluso uno corriendo en tu propia máquina — pero exige una clave de ese servicio, separada de la clave del modelo de conversación.",
  },
  "O cliente manda áudio e o agente responde como se não tivesse recebido nada.": {
    es: "El cliente manda audio y el agente responde como si no hubiera recibido nada.",
  },
  "Ver a imagem do cliente": {
    es: "Ver la imagen del cliente",
  },
  "Descreve a foto, o print ou o comprovante que o cliente enviou, para o agente saber do que se trata.": {
    es: "Describe la foto, la captura o el comprobante que envió el cliente, para que el agente sepa de qué se trata.",
  },
  "O cliente manda uma foto do produto ou um comprovante e o agente age como se a imagem não existisse.": {
    es: "El cliente manda una foto del producto o un comprobante y el agente actúa como si la imagen no existiera.",
  },
  "Avaliar o próprio atendimento": {
    es: "Evaluar la propia atención",
  },
  "Revisa atendimentos já concluídos e julga quais foram bons, para o agente aprender com eles.": {
    es: "Revisa atenciones ya concluidas y evalúa cuáles fueron buenas, para que el agente aprenda de ellas.",
  },
  "A tela de Propostas para de sugerir melhorias, e o agente estaciona no desempenho atual.": {
    es: "La pantalla de Propuestas deja de sugerir mejoras, y el agente se estanca en el desempeño actual.",
  },
  "Extrair a lição": {
    es: "Extraer la lección",
  },
  "Transforma os bons atendimentos em orientação prática para o agente aplicar nos próximos.": {
    es: "Transforma las buenas atenciones en orientación práctica para que el agente aplique en las próximas.",
  },
  "As melhorias identificadas não viram instrução, e o mesmo acerto precisa ser redescoberto toda vez.": {
    es: "Las mejoras identificadas no se convierten en instrucción, y el mismo acierto tiene que redescubrirse cada vez.",
  },
  "Testar a conexão com o provedor": {
    es: "Probar la conexión con el proveedor",
  },
  "Faz uma chamada de verdade ao provedor para confirmar que a chave e o modelo escolhidos funcionam.": {
    es: "Hace una llamada real al proveedor para confirmar que la clave y el modelo elegidos funcionan.",
  },
  "O botão de testar não conclui, e você fica sem saber se a configuração está de pé antes de colocar no ar.": {
    es: "El botón de probar no concluye, y te quedas sin saber si la configuración está en pie antes de ponerla en marcha.",
  },
  "Ensaiar o agente antes de publicar": {
    es: "Ensayar el agente antes de publicar",
  },
  "Roda o agente contra uma conversa de mentira, para você ver como ele responderia sem falar com cliente de verdade.": {
    es: "Corre el agente contra una conversación simulada, para que veas cómo respondería sin hablar con un cliente real.",
  },
  "Usa o modelo da versão do agente que você está ensaiando — e é exatamente isso que faz o ensaio valer. Se este ponto tivesse modelo próprio, você testaria uma configuração diferente da que vai publicar, e o ensaio deixaria de prever o comportamento real. Para trocar o modelo, troque na versão do agente.": {
    es: "Usa el modelo de la versión del agente que estás ensayando — y es exactamente eso lo que hace que el ensayo valga la pena. Si este punto tuviera modelo propio, probarías una configuración distinta de la que vas a publicar, y el ensayo dejaría de predecir el comportamiento real. Para cambiar el modelo, cámbialo en la versión del agente.",
  },
  "O ensaio do agente não devolve resposta, e você precisa publicar às cegas para descobrir se ficou bom.": {
    es: "El ensayo del agente no devuelve respuesta, y tienes que publicar a ciegas para descubrir si quedó bien.",
  },
  "Medir o tamanho do contexto": {
    es: "Medir el tamaño del contexto",
  },
  "Calcula quanto do limite do modelo a conversa já ocupa, para decidir a hora de resumir.": {
    es: "Calcula cuánto del límite del modelo ya ocupa la conversación, para decidir el momento de resumir.",
  },
  "Cada família de modelo conta o tamanho do texto de um jeito próprio, então a medida precisa vir do mesmo provedor do modelo em uso — não é uma escolha à parte.": {
    es: "Cada familia de modelo cuenta el tamaño del texto a su manera, así que la medida tiene que venir del mismo proveedor del modelo en uso — no es una elección aparte.",
  },
  "O sistema erra a hora de resumir a conversa: resume cedo demais e perde contexto, ou tarde demais e a resposta é recusada.": {
    es: "El sistema se equivoca en el momento de resumir la conversación: resume demasiado pronto y pierde contexto, o demasiado tarde y la respuesta es rechazada.",
  },
  "O provedor não aceitou a chave. Confira se ela ainda é válida em Configurações › Chaves de acesso à IA — chaves são revogadas ou expiram.": {
    es: "El proveedor no aceptó la clave. Revisa si todavía es válida en Configuración › Claves de acceso a la IA — las claves se revocan o expiran.",
  },
  "O modelo escolhido não existe mais nesse provedor. Escolha outro em Configurações › Provedores.": {
    es: "El modelo elegido ya no existe en ese proveedor. Elige otro en Configuración › Proveedores.",
  },
  "O provedor recusou por limite de uso ou saldo. Verifique o faturamento na conta do provedor.": {
    es: "El proveedor rechazó por límite de uso o saldo. Revisa la facturación en la cuenta del proveedor.",
  },
  "O provedor está fora do ar ou demorou demais. Costuma se resolver sozinho; se persistir, troque de provedor nesse ponto.": {
    es: "El proveedor está caído o tardó demasiado. Suele resolverse solo; si persiste, cambia de proveedor en ese punto.",
  },
  "O modelo escolhido não sabe usar as ferramentas do CRM. Troque por um que saiba, em Configurações › Provedores.": {
    es: "El modelo elegido no sabe usar las herramientas del CRM. Cámbialo por uno que sepa, en Configuración › Proveedores.",
  },
  "A IA parou porque o gasto do mês atingiu o limite que você definiu. Ajuste o limite (ou desligue a parada) em Análise › Assistente em números › Uso de IA, no cartão “Orçamento mensal de IA”.": {
    es: "La IA se detuvo porque el gasto del mes llegó al límite que definiste. Ajusta el límite (o apaga la parada) en Análisis › Asistente en números › Uso de IA, en la tarjeta “Presupuesto mensual de IA”.",
  },
  "Não conseguimos classificar esta falha. A mensagem original do provedor está abaixo.": {
    es: "No pudimos clasificar esta falla. El mensaje original del proveedor está abajo.",
  },
  "Definido na versão publicada do agente.": {
    es: "Definido en la versión publicada del agente.",
  },
  "Escolhido por você no painel de provedores.": {
    es: "Elegido por ti en el panel de proveedores.",
  },
  "Definido em variável de ambiente na instalação.": {
    es: "Definido en variable de entorno en la instalación.",
  },
  "Herdado de quem disparou a chamada — o agente publicado, ou o roteador de intenção.": {
    es: "Heredado de quien disparó la llamada — el agente publicado, o el enrutador de intención.",
  },
  "Modelo mais econômico do mesmo provedor: esta tarefa é uma classificação curta e não precisa do modelo do agente. Escolha outro no painel se preferir.": {
    es: "Modelo más económico del mismo proveedor: esta tarea es una clasificación corta y no necesita el modelo del agente. Elige otro en el panel si lo prefieres.",
  },
  "O modelo econômico não respondeu; a chamada foi repetida no modelo de antes, e o resultado dessa repetição aparece numa linha própria.": {
    es: "El modelo económico no respondió; la llamada se repitió con el modelo anterior, y el resultado de esa repetición aparece en una línea propia.",
  },
  "Usando o padrão da organização.": {
    es: "Usando el valor predeterminado de la organización.",
  },
  "Default:": { es: "Predeterminado:" },
  "API key": { es: "Clave de API" },

  // ─── Admin de plataforma: casca (shell, sidebar, banner, impersonate) ───
  "Acesso negado": { es: "Acceso denegado" },
  "Esta área é restrita a administradores da plataforma com MFA ativo. Se você acredita que isso é um erro, contate o time de operações.": {
    es: "Esta área está restringida a administradores de la plataforma con MFA activo. Si crees que esto es un error, contacta al equipo de operaciones.",
  },
  "Voltar para /app": { es: "Volver a /app" },
  "Menu de navegação": { es: "Menú de navegación" },
  "Abrir menu de navegação": { es: "Abrir menú de navegación" },
  "Admin Plataforma": { es: "Admin de la plataforma" },
  "MODO PLATAFORMA": { es: "MODO PLATAFORMA" },
  "— operação cross-tenant": { es: "— operación cross-tenant" },
  "Modo Plataforma": { es: "Modo Plataforma" },
  "Sair pra app pessoal": { es: "Salir a la app personal" },
  "Navegação plataforma": { es: "Navegación de la plataforma" },
  "Voltar pra app": { es: "Volver a la app" },
  Dashboard: { es: "Panel" },
  Tenants: { es: "Tenants" },
  Audit: { es: "Auditoría" },
  Incidents: { es: "Incidentes" },
  Usage: { es: "Uso" },
  Users: { es: "Usuarios" },
  "Platform Admins": { es: "Administradores de la plataforma" },
  Marca: { es: "Marca" },
  LGPD: { es: "LGPD" },
  "Não foi possível iniciar impersonate": { es: "No se pudo iniciar el impersonate" },
  "Erro de rede ao iniciar impersonate": { es: "Error de red al iniciar el impersonate" },
  "Impersonate indisponível": { es: "Impersonate no disponible" },
  "Acompanhar": { es: "Acompañar" },
  "Acompanhe": { es: "Acompañe" },
  "Acompanhar organização": { es: "Acompañar organización" },
  "Iniciar acompanhamento?": { es: "¿Iniciar acompañamiento?" },
  "com sua identidade de administrador. As ações pelo aplicativo serão registradas em seu nome. O acesso dura até uma hora.": { es: "con su identidad de administrador. Las acciones en la aplicación se registrarán en su nombre. El acceso dura hasta una hora." },
  "Acompanhamento encerrado": { es: "Acompañamiento finalizado" },
  "Suporte à organização": { es: "Soporte a la organización" },
  "Edição permitida": { es: "Edición permitida" },
  "Sair do acompanhamento": { es: "Salir del acompañamiento" },
  "Encerre o acompanhamento para continuar": { es: "Finalice el acompañamiento para continuar" },
  "O prazo ou as permissões desta sessão mudaram. Saia do acompanhamento para voltar à sua organização.": { es: "El plazo o los permisos de esta sesión cambiaron. Salga del acompañamiento para volver a su organización." },
  Impersonar: { es: "Impersonar" },
  "Impersonar tenant": { es: "Impersonar tenant" },
  "Iniciar impersonate?": { es: "¿Iniciar el impersonate?" },
  "Você está prestes a entrar como o tenant": { es: "Estás a punto de entrar como el tenant" },
  "Toda ação será registrada com a flag": { es: "Toda acción quedará registrada con el flag" },
  "A sessão expira em 1 hora. Confirma?": { es: "La sesión expira en 1 hora. ¿Confirmas?" },
  "Entrando…": { es: "Entrando…" },
  "Confirmar e entrar": { es: "Confirmar y entrar" },

  // ─── Admin de plataforma: Dashboard ───
  "Visão cross-tenant — atualiza a cada 30 segundos.": {
    es: "Visión cross-tenant — se actualiza cada 30 segundos.",
  },
  "IA Budget": { es: "Presupuesto IA" },
  Overflow: { es: "Desborde" },
  Crítico: { es: "Crítico" },
  Atenção: { es: "Atención" },
  Info: { es: "Info" },
  "Nenhum alerta crítico no momento. Tudo certo!": {
    es: "Ninguna alerta crítica en este momento. ¡Todo en orden!",
  },
  "Alertas ativos": { es: "Alertas activas" },
  alerta: { es: "alerta" },
  alertas: { es: "alertas" },
  "alertas adicionais": { es: "alertas adicionales" },
  "Tenants Ativos": { es: "Tenants Activos" },
  "organizações ativas": { es: "organizaciones activas" },
  "Pendentes >10min": { es: "Pendientes >10min" },
  "conversas sem resposta": { es: "conversaciones sin respuesta" },
  "sessões com problema": { es: "sesiones con problema" },
  "LGPD em Risco": { es: "LGPD en Riesgo" },
  "requisições próximas do prazo": { es: "solicitudes próximas al plazo" },
  "Budgets IA": { es: "Presupuestos IA" },
  "tenants com gasto acumulado ≥80% do teto": {
    es: "tenants con gasto acumulado ≥80% del tope",
  },

  // ─── Admin de plataforma: Tenants (lista + criação) ───
  "Novo tenant": { es: "Nuevo tenant" },
  "Buscar por nome, slug ou CNPJ...": { es: "Buscar por nombre, slug o CNPJ..." },
  "Buscar tenants": { es: "Buscar tenants" },
  Onboarding: { es: "Onboarding" },
  Suspenso: { es: "Suspendido" },
  Redigido: { es: "Redactado" },
  Conversas: { es: "Conversaciones" },
  "Nenhum tenant encontrado": { es: "Ningún tenant encontrado" },
  "Ajuste os filtros ou crie um novo tenant.": {
    es: "Ajusta los filtros o crea un nuevo tenant.",
  },
  Ver: { es: "Ver" },
  "Tenant criado com sucesso!": { es: "¡Tenant creado con éxito!" },
  "Este slug já está em uso": { es: "Este slug ya está en uso" },
  "Erro ao criar tenant:": { es: "Error al crear el tenant:" },
  "Erro inesperado ao criar tenant": { es: "Error inesperado al crear el tenant" },
  "Novo Tenant": { es: "Nuevo Tenant" },
  "Cria um novo tenant com status": { es: "Crea un nuevo tenant con estado" },
  "Dados do tenant": { es: "Datos del tenant" },
  "Loja da Maria": { es: "Tienda de María" },
  "Mínimo 2 caracteres": { es: "Mínimo 2 caracteres" },
  "Máximo 120 caracteres": { es: "Máximo 120 caracteres" },
  "Máximo 40 caracteres": { es: "Máximo 40 caracteres" },
  "Apenas letras minúsculas, números e hífens": {
    es: "Solo letras minúsculas, números y guiones",
  },
  "Apenas letras minúsculas, números e hífens. Gerado automaticamente.": {
    es: "Solo letras minúsculas, números y guiones. Se genera automáticamente.",
  },
  "Maria da Silva LTDA": { es: "María García LTDA" },
  "E-mail inválido": { es: "Email inválido" },
  Plano: { es: "Plan" },
  "E-mail do responsável": { es: "Email del responsable" },
  "Criando...": { es: "Creando..." },
  "Criar tenant": { es: "Crear tenant" },

  // ─── Admin de plataforma: Tenant detail (layout, overview, ações) ───
  "Visão Geral": { es: "Vista general" },
  Saúde: { es: "Salud" },
  "em breve": { es: "próximamente" },
  "Não foi possível carregar os dados do tenant. Tente recarregar a página.": {
    es: "No se pudieron cargar los datos del tenant. Intenta recargar la página.",
  },
  Conectando: { es: "Conectando" },
  Conectado: { es: "Conectado" },
  "Token expirado": { es: "Token expirado" },
  "Permissão faltando": { es: "Permiso faltante" },
  Desconectado: { es: "Desconectado" },
  "Limitado (rate limit)": { es: "Limitado (rate limit)" },
  "Com erro": { es: "Con error" },
  "Não integrado": { es: "No integrado" },
  Informações: { es: "Información" },
  "Onboarding concluído": { es: "Onboarding concluido" },
  "Suspenso em": { es: "Suspendido el" },
  Volumes: { es: "Volúmenes" },
  Usuários: { es: "Usuarios" },
  Mensagens: { es: "Mensajes" },
  Leads: { es: "Leads" },
  Pedidos: { es: "Pedidos" },
  Integrações: { es: "Integraciones" },
  "Conectado em": { es: "Conectado el" },
  "Compliance & IA": { es: "Compliance y IA" },
  "Solicitações LGPD pendentes": { es: "Solicitudes LGPD pendientes" },
  "Pendências LGPD": { es: "Pendencias LGPD" },
  "Invocações IA (30d)": { es: "Invocaciones IA (30d)" },
  "Tenant redigido — ação não disponível": { es: "Tenant redactado — acción no disponible" },
  "Suspender tenant": { es: "Suspender tenant" },
  "Reativar tenant": { es: "Reactivar tenant" },
  "Tenant redigido — ações de gestão não disponíveis.": {
    es: "Tenant redactado — acciones de gestión no disponibles.",
  },
  hoje: { es: "hoy" },
  ontem: { es: "ayer" },
  semana: { es: "semana" },
  semanas: { es: "semanas" },
  "mês": { es: "mes" },
  meses: { es: "meses" },
  ano: { es: "año" },
  anos: { es: "años" },
  "Tenant Suspenso": { es: "Tenant Suspendido" },
  "Tenant suspenso": { es: "Tenant suspendido" },
  "Sem razão registrada.": { es: "Sin motivo registrado." },
  "Mínimo 10 caracteres": { es: "Mínimo 10 caracteres" },
  "Máximo 500 caracteres": { es: "Máximo 500 caracteres" },
  "Razão inválida": { es: "Motivo inválido" },
  "A suspensão bloqueará o acesso dos usuários deste tenant à plataforma. Esta ação pode ser revertida.": {
    es: "La suspensión bloqueará el acceso de los usuarios de este tenant a la plataforma. Esta acción se puede revertir.",
  },
  "Motivo da suspensão": { es: "Motivo de la suspensión" },
  "Descreva o motivo da suspensão (mínimo 10 caracteres)...": {
    es: "Describe el motivo de la suspensión (mínimo 10 caracteres)...",
  },
  "Suspendendo...": { es: "Suspendiendo..." },
  "Confirmar suspensão": { es: "Confirmar suspensión" },
  "A reativação restabelece o acesso dos usuários deste tenant à plataforma. Informe o motivo da reativação para o registro de auditoria.": {
    es: "La reactivación restablece el acceso de los usuarios de este tenant a la plataforma. Indica el motivo de la reactivación para el registro de auditoría.",
  },
  "Motivo da reativação": { es: "Motivo de la reactivación" },
  "Descreva o motivo da reativação (mínimo 10 caracteres)...": {
    es: "Describe el motivo de la reactivación (mínimo 10 caracteres)...",
  },
  "Reativando...": { es: "Reactivando..." },
  "Confirmar reativação": { es: "Confirmar reactivación" },

  // ─── Admin de plataforma: Tenant health ───
  "Não foi possível carregar o status de saúde do tenant. Tente recarregar a página.": {
    es: "No se pudo cargar el estado de salud del tenant. Intenta recargar la página.",
  },
  "Status de Saúde": { es: "Estado de Salud" },
  "Atualizado às": { es: "Actualizado a las" },
  "Sem sessões": { es: "Sin sesiones" },
  conectada: { es: "conectada" },
  conectadas: { es: "conectadas" },
  "Não conectado": { es: "No conectado" },
  "Última sync": { es: "Última sync" },
  "Expira em": { es: "Expira en" },
  "Token expira": { es: "Token expira" },
  usado: { es: "usado" },
  "Sem orçamento": { es: "Sin presupuesto" },
  Consumido: { es: "Consumido" },
  "Orçamento": { es: "Presupuesto" },
  Ilimitado: { es: "Ilimitado" },
  Limite: { es: "Límite" },
  "Não aplicado": { es: "No aplicado" },
  "Só avisa": { es: "Solo avisa" },
  "Para a IA no limite": { es: "Detiene la IA en el límite" },
  "Último evento": { es: "Último evento" },
  "Orçamento IA": { es: "Presupuesto IA" },

  // ─── Admin de plataforma: Users (lista + detalhe) ───
  "Buscar por email ou nome...": { es: "Buscar por email o nombre..." },
  "Buscar usuários": { es: "Buscar usuarios" },
  "Filtrar por tenant": { es: "Filtrar por tenant" },
  "Todos os tenants": { es: "Todos los tenants" },
  "Filtrar por role": { es: "Filtrar por role" },
  "Todos os roles": { es: "Todos los roles" },
  "Nenhum usuário encontrado": { es: "Ningún usuario encontrado" },
  "Ajuste os filtros para refinar a busca.": {
    es: "Ajusta los filtros para refinar la búsqueda.",
  },
  "Revogado": { es: "Revocado" },
  "Usuário não encontrado": { es: "Usuario no encontrado" },
  "Usuário sem nome": { es: "Usuario sin nombre" },
  "Informações do usuário": { es: "Información del usuario" },
  "Email confirmado": { es: "Email confirmado" },
  "Pendente": { es: "Pendiente" },
  Inativo: { es: "Inactivo" },
  "Sem memberships registrados.": { es: "Sin memberships registrados." },
  "Aceito em": { es: "Aceptado el" },
  "Audit recente": { es: "Auditoría reciente" },
  "Nenhuma entrada de auditoria encontrada para este usuário.": {
    es: "No se encontró ninguna entrada de auditoría para este usuario.",
  },
  "usuário": { es: "usuario" },
  "usuários": { es: "usuarios" },

  // ─── Admin de plataforma: LGPD (lista + detalhe) ───
  "LGPD — Cross-tenant": { es: "LGPD — Cross-tenant" },
  Recebido: { es: "Recibido" },
  Processando: { es: "Procesando" },
  "Revisão": { es: "Revisión" },
  Vencido: { es: "Vencido" },
  "Crítico (<24h)": { es: "Crítico (<24h)" },
  "Alerta (>50%)": { es: "Alerta (>50%)" },
  "Limpar filtros": { es: "Limpiar filtros" },
  // A barra de filtros comum (components/shell/BarraDeFiltros.tsx).
  Filtros: { es: "Filtros" },
  "Outro período": { es: "Otro período" },
  "Todo o período": { es: "Todo el período" },
  "Tente outra situação ou limpe a busca.": { es: "Pruebe otra situación o borre la búsqueda." },
  "solicitação vencendo em menos de 24h ou já vencida": {
    es: "solicitud venciendo en menos de 24h o ya vencida",
  },
  "solicitações vencendo em menos de 24h ou já vencidas": {
    es: "solicitudes venciendo en menos de 24h o ya vencidas",
  },
  "ação imediata requerida.": { es: "acción inmediata requerida." },
  "Ver detalhes": { es: "Ver detalles" },
  "em atraso": { es: "de atraso" },
  restantes: { es: "restantes" },
  Risco: { es: "Riesgo" },
  "Nenhuma solicitação encontrada": { es: "Ninguna solicitud encontrada" },
  "Ajuste os filtros para ver solicitações.": { es: "Ajusta los filtros para ver solicitudes." },
  "Nenhuma entrada de auditoria registrada para esta solicitação.": {
    es: "No hay ninguna entrada de auditoría registrada para esta solicitud.",
  },
  "Falha ao carregar solicitação.": { es: "No se pudo cargar la solicitud." },
  "LGPD Cross-tenant": { es: "LGPD Cross-tenant" },
  Urgente: { es: "Urgente" },
  "Somente leitura — aprovação é feita pelo operador no contexto do tenant.": {
    es: "Solo lectura — la aprobación la hace el operador en el contexto del tenant.",
  },
  Origem: { es: "Origen" },
  Escopo: { es: "Alcance" },
  Tentativas: { es: "Intentos" },
  "Trilha de auditoria": { es: "Traza de auditoría" },
  "Todos os tipos": { es: "Todos los tipos" },
  "Todos os riscos": { es: "Todos los riesgos" },

  // ─── Admin de plataforma: Incidents (lista + detalhe) ───
  incidente: { es: "incidente" },
  incidentes: { es: "incidentes" },
  Reconhecidos: { es: "Reconocidos" },
  Severidade: { es: "Severidad" },
  "Todas severidades": { es: "Todas las severidades" },
  Aberto: { es: "Abierto" },
  Reconhecido: { es: "Reconocido" },
  Resolvido: { es: "Resuelto" },
  Quando: { es: "Cuándo" },
  "Nenhum incidente encontrado": { es: "Ningún incidente encontrado" },
  "Ajuste os filtros para ver outros incidentes.": {
    es: "Ajusta los filtros para ver otros incidentes.",
  },
  "Incidente não encontrado": { es: "Incidente no encontrado" },
  "Criado": { es: "Creado" },
  "Nenhuma entrada de auditoria encontrada.": {
    es: "No se encontró ninguna entrada de auditoría.",
  },
  "Resolução": { es: "Resolución" },
  "Resolvido em": { es: "Resuelto el" },
  "Resolver incidente": { es: "Resolver incidente" },
  "Descreva como o incidente foi resolvido. Esta ação é registrada no audit log e não pode ser desfeita.": {
    es: "Describe cómo se resolvió el incidente. Esta acción queda registrada en el audit log y no se puede deshacer.",
  },
  "Nota de resolução": { es: "Nota de resolución" },
  "mín. 10 caracteres": { es: "mín. 10 caracteres" },
  "Descreva a causa raiz e as ações tomadas para resolver o incidente...": {
    es: "Describe la causa raíz y las acciones tomadas para resolver el incidente...",
  },
  "Mínimo de 10 caracteres": { es: "Mínimo de 10 caracteres" },
  "Resolvendo...": { es: "Resolviendo..." },
  "Confirmar resolução": { es: "Confirmar resolución" },

  // ─── Admin de plataforma: Audit Log (lista + detalhe) ───
  evento: { es: "evento" },
  eventos: { es: "eventos" },
  "Limpar seleção": { es: "Limpiar selección" },
  "Filtrar por actor user ID": { es: "Filtrar por actor user ID" },
  "Data de início": { es: "Fecha de inicio" },
  "Data de fim": { es: "Fecha de fin" },
  "Limpar": { es: "Limpiar" },
  "Recurso": { es: "Recurso" },
  "Nenhum evento encontrado": { es: "Ningún evento encontrado" },
  "Ajuste os filtros para ver entradas do audit log.": {
    es: "Ajusta los filtros para ver entradas del audit log.",
  },
  "Entrada de audit não encontrada.": { es: "No se encontró la entrada de audit." },
  "Sem actor registrado": { es: "Sin actor registrado" },
  "Ver tenant": { es: "Ver tenant" },
  "Abrir recurso": { es: "Abrir recurso" },

  // ─── Admin de plataforma: Platform Admins ───
  "Administradores com acesso privilegiado à plataforma": {
    es: "Administradores con acceso privilegiado a la plataforma",
  },
  "Erro ao carregar platform admins. Tente recarregar.": {
    es: "Error al cargar los platform admins. Intenta recargar.",
  },
  "Gerenciamento de Platform Admins é restrito ao DBA": {
    es: "La gestión de Platform Admins está restringida al DBA",
  },
  "Conforme Spec 01 §3.4 T-04: adição, remoção ou alteração de": {
    es: "Según la Spec 01 §3.4 T-04: la adición, eliminación o modificación de",
  },
  "é feita exclusivamente via SQL pelo DBA, com nota explicativa em": {
    es: "se hace exclusivamente vía SQL por el DBA, con una nota explicativa en",
  },
  ". Esta página é informativa e read-only — nenhum botão de modificação está disponível por design.": {
    es: ". Esta página es informativa y de solo lectura — ningún botón de modificación está disponible por diseño.",
  },
  "Ver runbook →": { es: "Ver runbook →" },
  "Usuário": { es: "Usuario" },
  "Concedido em": { es: "Concedido el" },
  "Concedido por": { es: "Concedido por" },
  "Nenhum platform admin encontrado": { es: "Ningún platform admin encontrado" },
  "Platform admins são configurados exclusivamente via DBA.": {
    es: "Los platform admins se configuran exclusivamente vía DBA.",
  },

  // ─── Admin de plataforma: Usage & Custo ───
  "Uso & Custo": { es: "Uso y Costo" },
  "Consumo de mensagens, conversas e AI por tenant": {
    es: "Consumo de mensajes, conversaciones e IA por tenant",
  },
  "Período": { es: "Período" },
  "Últimos 7 dias": { es: "Últimos 7 días" },
  "Últimos 30 dias": { es: "Últimos 30 días" },
  "Últimos 90 dias": { es: "Últimos 90 días" },
  "Erro ao carregar dados de uso. Tente recarregar.": {
    es: "Error al cargar los datos de uso. Intenta recargar.",
  },
  "Mensagens / dia": { es: "Mensajes / día" },
  "Custo AI / dia (R$)": { es: "Costo IA / día (R$)" },
  "AI Tokens / dia": { es: "AI Tokens / día" },
  "Não há dados de uso no período selecionado.": {
    es: "No hay datos de uso en el período seleccionado.",
  },
  "Uso por tenant": { es: "Uso por tenant" },
  "Exportar CSV": { es: "Exportar CSV" },
  "Invoc. AI": { es: "Invoc. IA" },
  "Custo AI": { es: "Costo IA" },

  // ─── Admin de plataforma: Marca (page.tsx, _form.tsx, _estado.tsx) ───
  "O nome e a cor que este sistema mostra para todo mundo que usa esta instalação.": {
    es: "El nombre y el color que este sistema muestra a todo el mundo que usa esta instalación.",
  },
  "A aba está usando o ícone da Conta Eva Link. O ícone abaixo só vale se a Conta ficar sem ícone.": {
    es: "La pestaña está usando el icono de la Cuenta Eva Link. El icono de abajo solo vale si la Cuenta se queda sin icono.",
  },
  "Sua cor": { es: "Tu color" },
  "fora da escala — fica só no logo": { es: "fuera de la escala — solo queda en el logo" },
  "Botões no modo claro": { es: "Botones en el modo claro" },
  "Botões no modo escuro": { es: "Botones en el modo oscuro" },
  "Confira os campos: algum valor não está no formato esperado.": {
    es: "Revisa los campos: algún valor no está en el formato esperado.",
  },
  "Marca salva.": { es: "Marca guardada." },
  "Nome do sistema": { es: "Nombre del sistema" },
  "Deixe em branco para voltar ao nome padrão. Este nome já aparece no título da aba do navegador, nos menus laterais, nos e-mails que o sistema envia (para as empresas que não definiram um nome próprio), no aplicativo de verificação em duas etapas e no arquivo de códigos de recuperação que o usuário baixa. Ainda NÃO chega às telas de entrada e cadastro nem às da configuração inicial: essas continuam com o nome gravado no arquivo de instalação do servidor até a próxima atualização da stack.": {
    es: "Déjalo en blanco para volver al nombre predeterminado. Este nombre ya aparece en el título de la pestaña del navegador, en los menús laterales, en los emails que el sistema envía (para las empresas que no definieron un nombre propio), en la app de verificación en dos pasos y en el archivo de códigos de recuperación que el usuario descarga. Todavía NO llega a las pantallas de entrada y registro ni a las de la configuración inicial: esas siguen con el nombre grabado en el archivo de instalación del servidor hasta la próxima actualización del stack.",
  },
  "Cor da marca": { es: "Color de la marca" },
  "Paletas prontas": { es: "Paletas predefinidas" },
  "Cor livre": { es: "Color libre" },
  "Verde e dourado": { es: "Verde y dorado" },
  "Azul-petróleo": { es: "Azul petróleo" },
  "Vinho": { es: "Vino" },
  "Terracota": { es: "Terracota" },
  "Lavanda": { es: "Lavanda" },
  "Escolher a cor visualmente": { es: "Elegir el color visualmente" },
  "Use um código de cor como #7a5cd6.": { es: "Usa un código de color como #7a5cd6." },
  "Deixe em branco para voltar à cor padrão do sistema.": {
    es: "Déjalo en blanco para volver al color predeterminado del sistema.",
  },
  "A partir da sua cor o sistema monta esta escala e escolhe, dentro dela, o tom que vai nos botões:": {
    es: "A partir de tu color el sistema arma esta escala y elige, dentro de ella, el tono que va en los botones:",
  },
  "No modo escuro o sistema usa naturalmente um tom mais claro da escala, para a cor não se perder no fundo escuro.": {
    es: "En el modo oscuro el sistema usa naturalmente un tono más claro de la escala, para que el color no se pierda en el fondo oscuro.",
  },
  "Sem cor definida, o sistema usa a cor padrão dele.": {
    es: "Sin color definido, el sistema usa su color predeterminado.",
  },
  "passa em AA": { es: "pasa en AA" },
  "abaixo do mínimo AA": { es: "por debajo del mínimo AA" },
  "definido nesta tela": { es: "definido en esta pantalla" },
  "veio do arquivo de instalação do servidor": { es: "viene del archivo de instalación del servidor" },
  "padrão do sistema": { es: "predeterminado del sistema" },
  "Como está agora": { es: "Cómo está ahora" },
  "O que o sistema está usando, o que ele mediu e o que ele ajustou sozinho.": {
    es: "Lo que el sistema está usando, lo que midió y lo que ajustó por su cuenta.",
  },
  "A sua marca não está sendo aplicada.": { es: "Tu marca no se está aplicando." },
  "Desde": { es: "Desde" },
  "o sistema voltou a usar as cores padrão dele.": {
    es: "el sistema volvió a usar sus colores predeterminados.",
  },
  "Salvar uma cor válida aqui apaga este alerta.": {
    es: "Guardar un color válido aquí borra esta alerta.",
  },
  "De onde vem cada coisa": { es: "De dónde viene cada cosa" },
  "Logo": { es: "Logo" },
  "O logo ainda é trocado no arquivo de instalação do servidor. Esta tela mostra de onde ele vem para que o valor não pareça ter sumido.": {
    es: "El logo todavía se cambia en el archivo de instalación del servidor. Esta pantalla muestra de dónde viene para que el valor no parezca haber desaparecido.",
  },
  "O texto em cima dos botões": { es: "El texto encima de los botones" },
  "Quanto maior o número, mais fácil de ler. AA é o mínimo recomendado internacionalmente para texto.": {
    es: "Cuanto más alto el número, más fácil de leer. AA es el mínimo recomendado internacionalmente para texto.",
  },
  "No modo claro": { es: "En el modo claro" },
  "No modo escuro": { es: "En el modo oscuro" },
  "O que o sistema ajustou": { es: "Lo que el sistema ajustó" },
  "Nada foi ajustado — a escala acima mostra onde a sua cor entra.": {
    es: "No se ajustó nada — la escala de arriba muestra dónde entra tu color.",
  },
  "Do jeito que está, esta cor não chegaria à tela: o sistema continuaria com as cores padrão dele.": {
    es: "Tal como está, este color no llegaría a la pantalla: el sistema seguiría con sus colores predeterminados.",
  },
  "Logo atualizado.": { es: "Logo actualizado." },
  "Logo removido.": { es: "Logo eliminado." },
  "PNG ou JPG, até": { es: "PNG o JPG, hasta" },
  "KB. Prefira fundo transparente. SVG não é aceito: ele pode executar código quando aberto direto pelo endereço da imagem.": {
    es: "KB. Preferí fondo transparente. SVG no se acepta: puede ejecutar código cuando se abre directo por la dirección de la imagen.",
  },
  "Como o logo aparece nas duas aparências do sistema:": {
    es: "Cómo se ve el logo en las dos apariencias del sistema:",
  },
  "Sem logo próprio, o sistema usa o logo": { es: "Sin logo propio, el sistema usa el logo" },
  "Assim ele aparece:": { es: "Así se ve:" },

  // ─── Marca: linguagem.ts (só os avisos de texto FIXO — os compostos
  // dinamicamente com interpolação, ex. "No modo X, os botões usam..." e
  // "Sua cor ficou parecida com...", ficam deliberadamente em português, mesma
  // categoria de `montaLacunas`/`boaNoticia` já deferida na área ai) ───
  "O valor gravado para a cor não está na forma que o sistema entende.": {
    es: "El valor grabado para el color no está en la forma que el sistema entiende.",
  },
  "A cor gravada não é um código de cor válido.": {
    es: "El color grabado no es un código de color válido.",
  },
  "A cor foi gravada por uma versão mais nova do sistema, e esta não sabe lê-la.": {
    es: "El color fue grabado por una versión más nueva del sistema, y esta no sabe leerlo.",
  },
  "A cor foi salva por outra versão do sistema. Ela continua valendo — esta versão recalcula os tons a partir dela.": {
    es: "El color fue guardado por otra versión del sistema. Sigue valiendo — esta versión recalcula los tonos a partir de él.",
  },
  "Esta versão do sistema não sabe onde aplicar a cor gravada, então ela não pinta a interface.": {
    es: "Esta versión del sistema no sabe dónde aplicar el color grabado, así que no pinta la interfaz.",
  },
  "A cor está guardada só como identidade: ela aparece no logo, mas não pinta os botões.": {
    es: "El color está guardado solo como identidad: aparece en el logo, pero no pinta los botones.",
  },
  "O cálculo dos tons a partir dessa cor não terminou.": {
    es: "El cálculo de los tonos a partir de ese color no terminó.",
  },
  "Sua cor é um tom neutro (cinza, preto ou branco), e uma cor assim não destaca nada na tela. Os botões seguem com a cor padrão do sistema, e a sua fica reservada ao logo.": {
    es: "Tu color es un tono neutro (gris, negro o blanco), y un color así no resalta nada en la pantalla. Los botones siguen con el color predeterminado del sistema, y el tuyo queda reservado al logo.",
  },
  "Não existe tom desta cor que deixe todos os elementos legíveis. Alguns detalhes — como o contorno que marca o campo em foco — ficam difíceis de enxergar.": {
    es: "No existe un tono de este color que deje todos los elementos legibles. Algunos detalles — como el contorno que marca el campo en foco — quedan difíciles de ver.",
  },
  "A verificação de segurança barrou o resultado antes de ele chegar à tela, e a marca não foi aplicada.": {
    es: "La verificación de seguridad bloqueó el resultado antes de que llegara a la pantalla, y la marca no se aplicó.",
  },
  "O sistema recusou a cor gravada por um motivo que esta versão não sabe explicar.": {
    es: "El sistema rechazó el color grabado por un motivo que esta versión no sabe explicar.",
  },
  "A sua cor original continua no logo e nos destaques.": {
    es: "Tu color original sigue en el logo y en los destacados.",
  },
  "Algum campo não está no formato esperado.": {
    es: "Algún campo no está en el formato esperado.",
  },
  "Sua sessão expirou. Entre de novo para salvar.": {
    es: "Tu sesión expiró. Vuelve a entrar para guardar.",
  },
  "Só quem administra a instalação pode mudar a marca.": {
    es: "Solo quien administra la instalación puede cambiar la marca.",
  },
  "Sua sessão expirou. Entre de novo para trocar o logo.": {
    es: "Tu sesión expiró. Vuelve a entrar para cambiar el logo.",
  },
  "Você não tem permissão para trocar este logo.": {
    es: "No tienes permiso para cambiar este logo.",
  },
  "Nenhuma empresa ativa nesta sessão.": {
    es: "No hay ninguna empresa activa en esta sesión.",
  },
  "Confirme o segundo fator nesta sessão e tente de novo.": {
    es: "Confirma el segundo factor en esta sesión e intenta de nuevo.",
  },
  // ─── app/api/v1/marca/logo/route.ts (frontend-traduz via CampoDeLogo.tsx) ───
  "Campo 'escopo' inválido.": { es: "Campo 'escopo' inválido." },
  "O logo precisa ter até 512 KB. Arquivo maior vai inteiro para o navegador em toda página.": {
    es: "El logo debe tener hasta 512 KB. Un archivo más grande va entero al navegador en cada página.",
  },
  "SVG não é aceito como logo: ele pode executar código quando aberto direto do endereço da imagem. Exporte o mesmo arquivo em PNG (fundo transparente) ou JPG.": {
    es: "SVG no se acepta como logo: puede ejecutar código cuando se abre directo desde la dirección de la imagen. Exporta el mismo archivo en PNG (fondo transparente) o JPG.",
  },
  "Erro ao gravar o logo.": { es: "Error al guardar el logo." },
  "O caminho do logo não pertence a esta empresa.": {
    es: "La ruta del logo no pertenece a esta empresa.",
  },
  "O logo não foi gravado.": { es: "El logo no fue guardado." },
  // ─── lib/auth/require-role.ts (gate ÚNICO de autorização — toda rota /api/v1) ───
  "Esta sessão precisa da verificação em duas etapas. Entre novamente com o código do aplicativo.": {
    es: "Esta sesión necesita la verificación en dos pasos. Entra de nuevo con el código de la aplicación.",
  },
  "Perfil conectado": {
    es: "Perfil conectado",
  },
  "Escolha o vídeo": {
    es: "Elige el video",
  },
  "Carregando vídeos…": {
    es: "Cargando videos…",
  },
  "Não deu para buscar os vídeos agora. Tente de novo ou cole o id do post.": {
    es: "No fue posible buscar los videos ahora. Inténtalo de nuevo o pega el id de la publicación.",
  },
  "Este perfil ainda não tem publicações.": {
    es: "Este perfil aún no tiene publicaciones.",
  },
  "Vídeos do perfil": {
    es: "Videos del perfil",
  },
  "Publicação": {
    es: "Publicación",
  },
  "Sem legenda": {
    es: "Sin descripción",
  },
  "Ou cole o id do post": {
    es: "O pega el id de la publicación",
  },
  "Id do post": {
    es: "Id de la publicación",
  },
  "Escolha o perfil conectado.": {
    es: "Elige el perfil conectado.",
  },
  "Perfil conectado não encontrado ou não lista publicações.": {
    es: "Perfil conectado no encontrado o no lista publicaciones.",
  },
  "Abrir no Instagram": {
    es: "Abrir en Instagram",
  },
  "Resultados nas mensagens carregadas": {
    es: "Resultados en los mensajes cargados",
  },
  "Buscar nesta conversa": {
    es: "Buscar en esta conversación",
  },
  "Buscar nas mensagens carregadas": {
    es: "Buscar en los mensajes cargados",
  },
  "Fechar busca": {
    es: "Cerrar búsqueda",
  },
  "Muitas imagens enviadas. Tente de novo em uma hora.": {
    es: "Demasiadas imágenes enviadas. Inténtalo de nuevo en una hora.",
  },
  "Muitas trocas seguidas. Tente de novo em alguns minutos.": {
    es: "Demasiados cambios seguidos. Intenta de nuevo en unos minutos.",
  },
  "Não consegui trocar o logo agora.": {
    es: "No pude cambiar el logo ahora.",
  },
  Cor: { es: "Color" },
  "do arquivo de instalação do servidor": {
    es: "del archivo de instalación del servidor",
  },
  "Aparência clara": { es: "Apariencia clara" },
  "Aparência escura": { es: "Apariencia oscura" },
  // ─── Webhooks ───
  "Receba contatos dos formulários do seu site e crie automações que agem sozinhas.": {
    es: "Recibe contactos de los formularios de tu sitio y crea automatizaciones que actúan solas.",
  },
  "Receber dados": { es: "Recibir datos" },
  "Leads recebidos": { es: "Leads recibidos" },
  Automações: { es: "Automatizaciones" },
  Atividade: { es: "Actividad" },
  Funil: { es: "Embudo" },
  "Escolha o funil": { es: "Elige el embudo" },
  "Escolha o funil primeiro": { es: "Elige primero el embudo" },
  desconectado: { es: "desconectado" },
  "Números desconectados aparecem desabilitados — reconecte em Configurações › Conexões antes de usar.": {
    es: "Los números desconectados aparecen deshabilitados — reconéctalos en Configuración › Conexiones antes de usarlos.",
  },
  "Oi {{nome}}, tudo bem?": { es: "Hola {{nome}}, ¿todo bien?" },
  "Respeitamos a janela de envio e o limite diário configurados para esse número em Configurações › Conexões › Proteção de envio — fora da janela, a mensagem espera a próxima.": {
    es: "Respetamos la ventana de envío y el límite diario configurados para ese número en Configuración › Conexiones › Protección de envío — fuera de la ventana, el mensaje espera a la próxima.",
  },
  "Qual agente escreve": { es: "Qué agente escribe" },
  "não publicado": { es: "no publicado" },
  "Nenhum agente está publicado. Publique um em Agentes de IA para poder usá-lo aqui.": {
    es: "Ningún agente está publicado. Publica uno en Agentes de IA para poder usarlo aquí.",
  },
  "Ele escreve com o mesmo tom e o mesmo conhecimento que usa no atendimento.": {
    es: "Escribe con el mismo tono y el mismo conocimiento que usa en la atención.",
  },
  "O que a IA deve fazer com os dados": { es: "Qué debe hacer la IA con los datos" },
  "Ex.: Agradeça o interesse citando o segmento que a pessoa informou, mostre em uma frase como a gente resolve a dificuldade que ela descreveu, e pergunte qual o melhor horário para conversar.": {
    es: "Ej.: Agradece el interés mencionando el rubro que la persona indicó, muestra en una frase cómo resolvemos la dificultad que describió, y pregunta cuál es el mejor horario para conversar.",
  },
  "O agente já sabe que é a PRIMEIRA mensagem, logo depois de a pessoa preencher o formulário, e recebe todos os campos que ela respondeu. Aqui você diz o que fazer com eles — quanto mais concreto, melhor a mensagem.": {
    es: "El agente ya sabe que es el PRIMER mensaje, justo después de que la persona complete el formulario, y recibe todos los campos que ella respondió. Aquí le dices qué hacer con ellos — cuanto más concreto, mejor el mensaje.",
  },
  Atendente: { es: "Agente" },
  "Escolha o atendente": { es: "Elige el agente" },
  "Endereço (URL)": { es: "Dirección (URL)" },
  "Segredo (opcional)": { es: "Secreto (opcional)" },
  "•••••••• (definido — digite para trocar)": {
    es: "•••••••• (definido — escribe para cambiarlo)",
  },
  "uma senha só sua": { es: "una contraseña solo tuya" },
  "Já existe um segredo guardado com segurança. Digitar aqui substitui; limpar remove.": {
    es: "Ya existe un secreto guardado con seguridad. Escribir aquí lo reemplaza; borrar lo elimina.",
  },
  "Se preencher, enviaremos uma assinatura para o outro sistema conferir que fomos nós.": {
    es: "Si lo completas, enviaremos una firma para que el otro sistema confirme que fuimos nosotros.",
  },
  "Incluir o responsável no corpo": { es: "Incluir al responsable en el cuerpo" },
  "Padrão: o aviso não diz quem atende. Ligue só se o outro sistema precisar do nome da equipe.": {
    es: "Por defecto, el aviso no dice quién atiende. Actívalo solo si el otro sistema necesita el nombre del equipo.",
  },
  "Quando alguém comparecer ao compromisso": { es: "Cuando alguien asista a la cita" },
  "Quando alguém faltar ao compromisso": { es: "Cuando alguien falte a la cita" },
  Sucesso: { es: "Éxito" },
  "Aguardando envio": { es: "Esperando envío" },
  "Essa ação não funcionou.": { es: "Esta acción no funcionó." },
  "Reenviado.": { es: "Reenviado." },
  Reenviar: { es: "Reenviar" },
  "Nova tentativa em": { es: "Nuevo intento a las" },
  "Nenhuma automação rodou ainda. Assim que uma regra ligada disparar, o histórico aparece aqui.": {
    es: "Ninguna automatización corrió todavía. En cuanto una regla activada se dispare, el historial aparece aquí.",
  },
  "Automação removida": { es: "Automatización eliminada" },
  Captação: { es: "Captación" },
  "Chegou pela fonte": { es: "Llegó por la fuente" },
  "O que o formulário trouxe": { es: "Lo que trajo el formulario" },
  "Nenhum campo além dos acima.": { es: "Ningún campo además de los de arriba." },
  "De onde veio": { es: "De dónde vino" },
  Página: { es: "Página" },
  "não informada": { es: "no informada" },
  "Endereço IP": { es: "Dirección IP" },
  "não identificado — sua instalação não está atrás de um proxy que informe a origem": {
    es: "no identificado — tu instalación no está detrás de un proxy que informe el origen",
  },
  Navegador: { es: "Navegador" },
  "Ver o lead no funil": { es: "Ver el lead en el embudo" },
  "(sem identificação)": { es: "(sin identificación)" },
  "Nome, telefone ou e-mail": { es: "Nombre, teléfono o correo" },
  "Filtrar por fonte": { es: "Filtrar por fuente" },
  "Filtrar por resultado": { es: "Filtrar por resultado" },
  "Não foi possível carregar o histórico.": { es: "No se pudo cargar el historial." },
  "Isto é uma falha ao consultar — não quer dizer que ninguém preencheu.": {
    es: "Esto es una falla al consultar — no significa que nadie haya completado el formulario.",
  },
  "Nenhuma captação com esses filtros. Tente ampliar o período.": {
    es: "Ninguna captación con esos filtros. Intenta ampliar el período.",
  },
  "Ninguém preencheu seus formulários ainda. Assim que o primeiro envio chegar, ele aparece aqui — com os dados, o horário e a origem.": {
    es: "Todavía nadie completó tus formularios. En cuanto llegue el primer envío, aparece aquí — con los datos, el horario y el origen.",
  },
  "Escolha o funil e a etapa de entrada.": { es: "Elige el embudo y la etapa de entrada." },
  "Fonte criada. Agora é só conectar seu site.": {
    es: "Fuente creada. Ahora solo falta conectar tu sitio.",
  },
  "Nova fonte de captação": { es: "Nueva fuente de captación" },
  "Dê um nome e diga em qual funil o contato deve entrar quando alguém preencher seu formulário.": {
    es: "Dale un nombre y di en qué embudo debe entrar el contacto cuando alguien complete tu formulario.",
  },
  "Landing page de Black Friday": { es: "Landing page de Black Friday" },
  "Funil de entrada": { es: "Embudo de entrada" },
  "Etapa de entrada": { es: "Etapa de entrada" },
  "Página de agradecimento (opcional)": { es: "Página de agradecimiento (opcional)" },
  "Para onde a pessoa vai depois de enviar. Vazio: mostramos uma página de agradecimento padrão.": {
    es: "A dónde va la persona después de enviar. Vacío: mostramos una página de agradecimiento estándar.",
  },
  "Automação atualizada.": { es: "Automatización actualizada." },
  "Automação criada — ligue quando estiver pronta.": {
    es: "Automatización creada — actívala cuando esté lista.",
  },
  "Editar automação": { es: "Editar automatización" },
  "Nova automação": { es: "Nueva automatización" },
  "Monte a regra em três passos: quando algo acontece, opcionalmente confira uma condição, e então dispare uma ou mais ações.": {
    es: "Arma la regla en tres pasos: cuando algo sucede, opcionalmente revisa una condición, y entonces dispara una o más acciones.",
  },
  "Nome da automação": { es: "Nombre de la automatización" },
  "Boas-vindas a contato novo": { es: "Bienvenida a contacto nuevo" },
  QUANDO: { es: "CUANDO" },
  "Escolha quando a automação roda": { es: "Elige cuándo se ejecuta la automatización" },
  "SE (opcional)": { es: "SI (opcional)" },
  "ex: lead.custom_fields.minha_chave": { es: "ej: lead.custom_fields.mi_clave" },
  "usar campo da lista": { es: "usar campo de la lista" },
  "usar campo avançado": { es: "usar campo avanzado" },
  "Adicionar condição": { es: "Agregar condición" },
  ENTÃO: { es: "ENTONCES" },
  "Mover ação para cima": { es: "Mover acción hacia arriba" },
  "Mover ação para baixo": { es: "Mover acción hacia abajo" },
  "Remover ação": { es: "Eliminar acción" },
  "Adicionar ação": { es: "Agregar acción" },
  "A automação nasce pausada. Revise e ligue quando estiver pronta.": {
    es: "La automatización nace pausada. Revísala y actívala cuando esté lista.",
  },
  "Salvar alterações": { es: "Guardar cambios" },
  "Criar automação": { es: "Crear automatización" },
  "Automação ligada.": { es: "Automatización activada." },
  "Automação pausada.": { es: "Automatización pausada." },
  "Crie sua primeira automação": { es: "Crea tu primera automatización" },
  "Ex.: quando entrar um contato novo, enviar uma mensagem de boas-vindas.": {
    es: "Ej.: cuando entre un contacto nuevo, enviar un mensaje de bienvenida.",
  },
  Ativa: { es: "Activa" },
  Pausada: { es: "Pausada" },
  "Excluir automação": { es: "Eliminar automatización" },
  "Excluir esta automação?": { es: "¿Eliminar esta automatización?" },
  "para de rodar imediatamente. Essa ação não pode ser desfeita.": {
    es: "deja de correr de inmediato. Esta acción no se puede deshacer.",
  },
  "Automação excluída.": { es: "Automatización eliminada." },
  "Seu WhatsApp": { es: "Tu WhatsApp" },
  "Seu e-mail": { es: "Tu correo" },
  "Quero receber contato": { es: "Quiero que me contacten" },
  "Não foi possível copiar — selecione e copie manualmente.": {
    es: "No se pudo copiar — selecciona y copia manualmente.",
  },
  "Funcionou! Um lead marcado como teste entrou no funil, sem disparar automação nem mensagem.": {
    es: "¡Funcionó! Un lead marcado como prueba entró en el embudo, sin disparar automatizaciones ni mensajes.",
  },
  "Não conseguimos falar com o endereço. Confira sua internet e tente de novo.": {
    es: "No pudimos comunicarnos con la dirección. Revisa tu conexión e intenta de nuevo.",
  },
  "Cada envio para o endereço abaixo vira um lead no seu funil, automaticamente.": {
    es: "Cada envío a la dirección de abajo se convierte en un lead en tu embudo, automáticamente.",
  },
  "Endereço da fonte": { es: "Dirección de la fuente" },
  "Endereço copiado.": { es: "Dirección copiada." },
  "Copiar endereço": { es: "Copiar dirección" },
  "Abrir fonte": { es: "Abrir fuente" },
  "Com a assinatura ligada, formulário de site (HTML, WordPress, Elementor) não consegue enviar. Só sistemas que assinam cada envio, como Zapier, n8n ou código próprio.": {
    es: "Con la firma activada, un formulario de sitio (HTML, WordPress, Elementor) no puede enviar. Solo sistemas que firman cada envío, como Zapier, n8n o código propio.",
  },
  "Formulário pronto para colar no seu site": { es: "Formulario listo para pegar en tu sitio" },
  "Formulário copiado.": { es: "Formulario copiado." },
  "Copiar formulário": { es: "Copiar formulario" },
  "Como conectar no seu caso": { es: "Cómo conectarlo en tu caso" },
  "Formulário próprio": { es: "Formulario propio" },
  "Use o HTML pronto logo acima — já aponta para o endereço certo.": {
    es: "Usa el HTML de arriba — ya apunta a la dirección correcta.",
  },
  "Para desenvolvedores": { es: "Para desarrolladores" },
  "Enviar lead de teste": { es: "Enviar lead de prueba" },
  "Ver em Funis": { es: "Ver en Embudos" },
  "Últimos recebimentos": { es: "Últimas recepciones" },
  "Ainda não chegou nada por aqui.": { es: "Todavía no llegó nada por aquí." },
  "assinatura inválida": { es: "firma inválida" },
  // Assinatura HMAC da fonte de captação, na tela de detalhe da fonte.
  "Assinatura de segurança": { es: "Firma de seguridad" },
  "Com assinatura ativa, teste a partir do sistema que envia os dados.": {
    es: "Con la firma activa, prueba desde el sistema que envía los datos.",
  },
  // O NOME do cabeçalho não entra na frase: ele é contrato de fio e sai da
  // constante de lib/webhooks/assinatura.ts, renderizada ao lado deste texto.
  "Sem assinatura, quem descobrir o endereço consegue criar leads. Com ela, só aceita envio assinado. Para quem programa: HMAC-SHA256 do corpo, em hex, neste cabeçalho:": {
    es: "Sin firma, quien descubra la dirección puede crear leads. Con ella, solo acepta envíos firmados. Para quien programa: HMAC-SHA256 del cuerpo, en hex, en esta cabecera:",
  },
  "<HMAC-SHA256 do corpo, em hex, com o seu segredo>": {
    es: "<HMAC-SHA256 del cuerpo, en hex, con tu secreto>",
  },
  "Gerar segredo": { es: "Generar secreto" },
  "Ligar a assinatura?": { es: "¿Activar la firma?" },
  "Formulários de site (HTML, WordPress, Elementor) param de funcionar: cada envio deles será recusado. Ligue só se quem envia é um sistema que assina, como Zapier, n8n ou código próprio.": {
    es: "Los formularios de sitio (HTML, WordPress, Elementor) dejan de funcionar: cada envío será rechazado. Actívala solo si quien envía es un sistema que firma, como Zapier, n8n o código propio.",
  },
  "Trocar segredo": { es: "Cambiar secreto" },
  "Remover segredo": { es: "Quitar secreto" },
  "Segredo copiado.": { es: "Secreto copiado." },
  "Copiar segredo": { es: "Copiar secreto" },
  "Trocar": { es: "Cambiar" },
  "Guarde agora. Ele não será mostrado de novo.": {
    es: "Guárdalo ahora. No se mostrará de nuevo.",
  },
  "Assinatura ligada.": { es: "Firma activada." },
  "Segredo trocado.": { es: "Secreto cambiado." },
  "Assinatura removida.": { es: "Firma quitada." },
  "Trocar o segredo desta fonte?": { es: "¿Cambiar el secreto de esta fuente?" },
  "Integrações que usam o segredo atual vão parar de funcionar até serem atualizadas.": {
    es: "Las integraciones que usan el secreto actual dejarán de funcionar hasta que se actualicen.",
  },
  "Remover a assinatura desta fonte?": { es: "¿Quitar la firma de esta fuente?" },
  "O endereço volta a aceitar envios sem assinatura — só o endereço secreto passa a protegê-lo.": {
    es: "La dirección vuelve a aceptar envíos sin firma — solo la dirección secreta pasa a protegerla.",
  },
  "Fonte ativa": { es: "Fuente activa" },
  "Pausada, ela para de aceitar novos envios.": { es: "Pausada, deja de aceptar nuevos envíos." },
  "Fonte ativada.": { es: "Fuente activada." },
  "Fonte pausada.": { es: "Fuente pausada." },
  "Excluir fonte": { es: "Eliminar fuente" },
  "Excluir esta fonte?": { es: "¿Eliminar esta fuente?" },
  "O endereço para de funcionar imediatamente. Leads já recebidos continuam no seu funil — só a captação futura é interrompida. Essa ação não pode ser desfeita.": {
    es: "La dirección deja de funcionar de inmediato. Los leads ya recibidos siguen en tu embudo — solo se interrumpe la captación futura. Esta acción no se puede deshacer.",
  },
  "Fonte excluída.": { es: "Fuente eliminada." },
  "nunca recebeu": { es: "nunca recibió" },
  "último recebimento": { es: "última recepción" },
  "Conecte sua landing page em 2 minutos": { es: "Conecta tu landing page en 2 minutos" },
  "1. Crie uma fonte e diga em qual funil o contato entra.": {
    es: "1. Crea una fuente y di en qué embudo entra el contacto.",
  },
  "2. Copie o endereço ou o formulário pronto.": {
    es: "2. Copia la dirección o el formulario listo.",
  },
  "3. Cole no seu site — cada envio vira um lead aqui dentro.": {
    es: "3. Pégalo en tu sitio — cada envío se convierte en un lead aquí.",
  },
  "Criar primeira fonte": { es: "Crear primera fuente" },
  "Nova fonte": { es: "Nueva fuente" },
  "Ver no histórico o que foi alterado": { es: "Ver en el historial qué se cambió" },
  "— ver o que mudou": { es: "— ver qué cambió" },
  "O envio não trazia nome, telefone nem e-mail reconhecíveis — confira os nomes dos campos do formulário.": {
    es: "El envío no traía nombre, teléfono ni correo reconocibles — revisa los nombres de los campos del formulario.",
  },
  "A assinatura não conferiu. Quem enviou não usou o segredo configurado nesta fonte.": {
    es: "La firma no coincidió. Quien envió no usó el secreto configurado en esta fuente.",
  },
  "Os dados chegaram, mas o lead não pôde ser criado — confira se o funil e a etapa da fonte ainda existem.": {
    es: "Los datos llegaron, pero el lead no pudo crearse — revisa si el embudo y la etapa de la fuente todavía existen.",
  },
  "Virou lead": { es: "Se convirtió en lead" },
  Reenvio: { es: "Reenvío" },
  "Não entrou": { es: "No entró" },
  "Criar/mover lead no funil": { es: "Crear/mover lead en el embudo" },
  "Enviar mensagem no WhatsApp": { es: "Enviar mensaje por WhatsApp" },
  "Adicionar tag": { es: "Agregar etiqueta" },
  "Atribuir a um atendente": { es: "Asignar a un agente" },
  "Avisar outro sistema (webhook)": { es: "Avisar a otro sistema (webhook)" },
  "Esse lead entrou sem contato vinculado, então não havia para quem escrever.": {
    es: "Ese lead entró sin contacto vinculado, así que no había a quién escribirle.",
  },
  "O contato pediu para não receber mensagens (opt-out).": {
    es: "El contacto pidió no recibir mensajes (opt-out).",
  },
  "O contato foi ocultado das Conversas pela equipe: automação não escreve para ele.": {
    es: "El contacto fue ocultado de Conversaciones por el equipo: la automatización no le escribe.",
  },
  "O negócio mais recente do contato está numa etapa de perda (perdido ou desqualificado): automação não escreve para ele.": {
    es: "El negocio más reciente del contacto está en una etapa de pérdida (perdido o descalificado): la automatización no le escribe.",
  },
  "O contato não tem telefone cadastrado.": { es: "El contacto no tiene teléfono registrado." },
  "O contato tem horário marcado na agenda; esta automação foi configurada para não enviar quando isso acontece.": {
    es: "El contacto tiene horario reservado en la agenda; esta automatización está configurada para no enviar cuando ocurre.",
  },
  "Falta preencher alguma configuração desta ação — abra a automação e revise.": {
    es: "Falta completar alguna configuración de esta acción — abre la automatización y revísala.",
  },
  "Está fora da janela de envio configurada para esse número. A mensagem sai sozinha quando ela reabrir.": {
    es: "Está fuera de la ventana de envío configurada para ese número. El mensaje sale solo cuando la ventana reabra.",
  },
  "A mensagem está na fila e sai assim que o canal aceitar.": {
    es: "El mensaje está en la cola y sale en cuanto el canal lo acepte.",
  },
  // ─── lib/channels/frases-de-falha.ts (texto de tela por código do adapter) ───
  "O número escolhido não está conectado no momento. Reconecte em Configurações › Conexões: a mensagem sai sozinha quando ele voltar.": {
    es: "El número elegido no está conectado en este momento. Reconéctalo en Configuración › Conexiones: el mensaje sale solo cuando vuelva.",
  },
  // Frases que versões até a 6.5.0 gravaram em automation_rule_runs.actions_result[].detail.explicacao.
  // A aba Atividade traduz o texto gravado (ActivityTab.tsx, explicacaoDe): a chave antiga fica.
  "O número escolhido não está conectado no momento. Reconecte em Conexões: a mensagem sai sozinha quando ele voltar.": {
    es: "El número elegido no está conectado en este momento. Reconéctalo en Configuración › Conexiones: el mensaje sale solo cuando vuelva.",
  },
  "A credencial desta conexão não pôde ser lida nesta instalação. Reconecte em Conexões: a mensagem sai sozinha quando ela voltar.": {
    es: "La credencial de esta conexión no se pudo leer en esta instalación. Vuelve a conectar en Configuración › Conexiones: el mensaje sale solo cuando vuelva.",
  },
  "A conexão de WhatsApp ainda não foi configurada nesta instalação.": {
    es: "La conexión de WhatsApp todavía no fue configurada en esta instalación.",
  },
  "Esse número foi excluído de Configurações › Conexões. Escolha outro número nesta automação.": {
    es: "Ese número fue eliminado de Configuración › Conexiones. Elige otro número en esta automatización.",
  },
  "O contato não tem telefone para receber a mensagem.": {
    es: "El contacto no tiene teléfono para recibir el mensaje.",
  },
  "Não conseguimos falar com o serviço de WhatsApp. Confira se ele está no ar.": {
    es: "No pudimos comunicarnos con el servicio de WhatsApp. Verifica que esté funcionando.",
  },
  "O WhatsApp Oficial recusou o envio. Confira a conexão em Configurações › Conexões.": {
    es: "El WhatsApp Oficial rechazó el envío. Verifica la conexión en Configuración › Conexiones.",
  },
  "O canal recusou o envio. Confira a conexão em Configurações › Conexões.": {
    es: "El canal rechazó el envío. Verifica la conexión en Configuración › Conexiones.",
  },
  "Não conseguimos preparar o arquivo para envio.": {
    es: "No pudimos preparar el archivo para el envío.",
  },
  "O agente escolhido não tem versão publicada. Publique-o em Agentes de IA para a automação poder usá-lo.": {
    es: "El agente elegido no tiene versión publicada. Publícalo en Agentes de IA para que la automatización pueda usarlo.",
  },
  "A IA não está configurada nesta instalação. Peça a quem administra o servidor para conferir a configuração.": {
    es: "La IA no está configurada en esta instalación. Pide a quien administra el servidor que revise la configuración.",
  },
  "A IA não devolveu texto. Revise o contexto que você escreveu para ela.": {
    es: "La IA no devolvió texto. Revisa el contexto que le escribiste.",
  },
  // ─── motivos de parada da aba Atividade (issue #1090) ───
  // O gate de espanhol resolve a tabela `MOTIVO_DA_PARADA` (ele atravessa
  // `t(MOTIVO_DA_PARADA[reason])`), mas NÃO enxerga `t(<variável>)`: o valor que
  // chega por `action.error` e a frase que vem de `detail.explicacao` passam
  // fora. Estas chaves são acrescentadas à mão pelo motivo de sempre — a tela
  // desce para o português, calada, quando falta a linha.
  "Não deu para saber quem atende este contato: a consulta ao sistema falhou na hora (rede ou banco), e não é erro de configuração. Tente de novo em alguns minutos.":
    {
      es: "No se pudo saber quién atiende a este contacto: la consulta al sistema falló en ese momento (red o base de datos), y no es un error de configuración. Vuelve a intentarlo en unos minutos.",
    },
  "A pessoa escolhida como responsável não é atendente desta equipe. Escolha outra pessoa na automação.":
    {
      es: "La persona elegida como responsable no es agente de este equipo. Elige a otra persona en la automatización.",
    },
  "A pessoa escolhida como responsável não pode atender — o papel dela é só de visualização. Escolha um atendente.":
    {
      es: "La persona elegida como responsable no puede atender — su rol es solo de visualización. Elige a un agente.",
    },
  "A ação não recebeu o que precisava (o lead do evento ou a pessoa configurada). Abra a automação e revise.":
    {
      es: "La acción no recibió lo que necesitaba (el lead del evento o la persona configurada). Abre la automatización y revísala.",
    },
  "Esta ação não tem nenhuma etiqueta escolhida. Abra a automação e escolha pelo menos uma.": {
    es: "Esta acción no tiene ninguna etiqueta elegida. Abre la automatización y elige al menos una.",
  },
  "O evento que disparou a regra não trouxe um lead nem um contato para etiquetar.": {
    es: "El evento que disparó la regla no trajo un lead ni un contacto para etiquetar.",
  },
  "O evento que disparou a regra não trouxe um lead para criar ou mover.": {
    es: "El evento que disparó la regla no trajo un lead para crear o mover.",
  },
  "O card de pós-venda só nasce em OUTRO funil. Aponte esta ação para o funil de pós-venda; a venda não foi mexida.": {
    es: "La tarjeta de posventa solo nace en OTRO embudo. Apunte esta acción al embudo de posventa; la venta no fue modificada.",
  },
  "Outra regra deste mesmo ganho já abriu o card de pós-venda. Vale a primeira regra; esta não abre outro.": {
    es: "Otra regla de esta misma venta ya abrió la tarjeta de posventa. Vale la primera regla; esta no abre otra.",
  },
  "O negócio foi reaberto antes de a regra rodar, então o card de pós-venda não foi aberto.": {
    es: "El negocio fue reabierto antes de que la regla corriera, así que no se abrió la tarjeta de posventa.",
  },
  "O contato deste negócio foi anonimizado (LGPD), então o card de pós-venda não foi aberto.": {
    es: "El contacto de este negocio fue anonimizado (LGPD), así que no se abrió la tarjeta de posventa.",
  },
  "O contato deste negócio foi juntado a outro cadastro, então o card de pós-venda não foi aberto. Confira o negócio no cadastro que ficou.": {
    es: "El contacto de este negocio fue unido a otro registro, así que no se abrió la tarjeta de posventa. Revise el negocio en el registro que quedó.",
  },
  "Mover um lead para outro funil está desligado nesta organização.": {
    es: "Mover un lead a otro embudo está desactivado en esta organización.",
  },
  "O funil escolhido não está ativo, então a inscrição não foi feita. Ative o funil ou escolha outro na automação.":
    {
      es: "El embudo elegido no está activo, así que la inscripción no se hizo. Activa el embudo o elige otro en la automatización.",
    },
  "O contato já está em um funil ativo — esta ação não inscreve duas vezes.": {
    es: "El contacto ya está en un embudo activo — esta acción no inscribe dos veces.",
  },
  "O contato não autorizou o recebimento de mensagens de marketing.": {
    es: "El contacto no autorizó recibir mensajes de marketing.",
  },
  "O compromisso que disparou esta regra não está mais marcado para este contato — foi cancelado, concluído ou trocado —, então a sequência de mensagens não começou.": {
    es: "La cita que disparó esta regla ya no está agendada para este contacto — fue cancelada, concluida o cambiada —, así que la secuencia de mensajes no empezó.",
  },
  "O número deste canal ainda não entrou no pré-go-live, então a mensagem escrita pela IA não sai por ele.":
    {
      es: "El número de este canal todavía no entró en el pre-go-live, así que el mensaje escrito por la IA no sale por él.",
    },
  "Este número está marcado como número de teste do canal.": {
    es: "Este número está marcado como número de prueba del canal.",
  },
  "Este número está fora da lista de teste do canal, então a mensagem escrita pela IA não sai por ele.": {
    es: "Este número está fuera de la lista de prueba del canal, así que el mensaje escrito por la IA no sale por él.",
  },
  "Não deu para saber se este número pode receber a mensagem da IA: a consulta falhou na hora (rede ou banco), e não é erro de configuração. Tente de novo em alguns minutos.":
    {
      es: "No se pudo saber si este número puede recibir el mensaje de la IA: la consulta falló en ese momento (red o base de datos), y no es un error de configuración. Vuelve a intentarlo en unos minutos.",
    },
  "Esta ação de webhook não tem endereço configurado. Abra a automação e preencha.": {
    es: "Esta acción de webhook no tiene dirección configurada. Abre la automatización y complétala.",
  },
  "A regra usa um tipo de ação que esta instalação não tem (pode ter saído em uma atualização). Abra a automação e escolha outra ação.":
    {
      es: "La regla usa un tipo de acción que esta instalación no tiene (puede haber salido en una actualización). Abre la automatización y elige otra acción.",
    },
  "Título do lead": { es: "Título del lead" },
  "Nome do lead": { es: "Nombre del lead" },
  "Etiquetas do lead": { es: "Etiquetas del lead" },
  "Origem (utm_source)": { es: "Origen (utm_source)" },
  "Etapa de destino": { es: "Etapa de destino" },
  // Ações sem mensagem do follow-up (portado do original, DeskcommCRM PR #2181)
  "Mover lead no funil": { es: "Mover lead en el embudo" },
  "Mover card de etapa": { es: "Mover tarjeta de etapa" },
  "Etiqueta do lead": { es: "Etiqueta del lead" },
  "Pôr etiqueta no lead": { es: "Poner etiqueta en el lead" },
  "move o card para outra etapa do funil": { es: "mueve la tarjeta a otra etapa del embudo" },
  "sem etapa de destino": { es: "sin etapa de destino" },
  "sem etiqueta escolhida": { es: "sin etiqueta elegida" },
  "Avisou a equipe na Central": { es: "Avisó al equipo en la Central" },
  "Um fluxo de follow-up pediu a atenção da equipe": { es: "Un flujo de seguimiento pidió la atención del equipo" },
  "Abra a conversa e fale com o cliente, como o fluxo pediu.": {
    es: "Abre la conversación y habla con el cliente, como pidió el flujo.",
  },
  "Abra a conversa para falar com o cliente.": { es: "Abre la conversación para hablar con el cliente." },
  "tira:": { es: "quita:" },
  "põe:": { es: "pone:" },
  "Pôr etiqueta": { es: "Poner etiqueta" },
  "Tirar etiqueta": { es: "Quitar etiqueta" },
  "ex.: vip, orcamento-aberto": { es: "ej.: vip, presupuesto-abierto" },
  "Separe por vírgula. Só estas etiquetas saem; as outras do negócio ficam.": {
    es: "Separa por comas. Solo salen estas etiquetas; las demás del negocio se quedan.",
  },
  "Separe por vírgula. Etiquetas que o negócio já tem são mantidas e nada é apagado.": {
    es: "Separa por comas. Las etiquetas que el negocio ya tiene se conservan y no se borra nada.",
  },
  "O card vai para esta etapa do mesmo funil — trocar de funil é recusado, como no quadro.": {
    es: "La tarjeta va a esta etapa del mismo embudo: cambiar de embudo se rechaza, igual que en el tablero.",
  },
  "Texto da mensagem": { es: "Texto del mensaje" },
  "Etiquetas do contato": { es: "Etiquetas del contacto" },
  "Etiqueta adicionada": { es: "Etiqueta agregada" },
  "Quando entrar um contato novo (webhook)": { es: "Cuando entre un contacto nuevo (webhook)" },
  "Quando um lead mudar de etapa": { es: "Cuando un lead cambie de etapa" },
  "Quando chegar mensagem no WhatsApp": { es: "Cuando llegue un mensaje por WhatsApp" },
  "Quando um lead ganhar uma tag": { es: "Cuando un lead reciba una etiqueta" },
  "Quando um contato ganhar uma tag": { es: "Cuando un contacto reciba una etiqueta" },
  "Quando um negócio for ganho": { es: "Cuando un negocio sea ganado" },
  "alterado pelo assistente": { es: "cambiado por el asistente" },
  "alterado automaticamente pelo sistema": { es: "cambiado automáticamente por el sistema" },
  é: { es: "es" },
  "Revise os campos da automação.": { es: "Revisa los campos de la automatización." },
  "Dê um nome à automação.": { es: "Ponle un nombre a la automatización." },
  "Escolha quando a automação roda.": { es: "Elige cuándo se ejecuta la automatización." },
  "Revise as condições: escolha o campo e preencha o valor.": { es: "Revisa las condiciones: elige el campo y completa el valor." },
  "Escolha o funil na ação.": { es: "Elige el embudo en la acción." },
  "Escolha a etapa na ação.": { es: "Elige la etapa en la acción." },
  "Escolha o número de WhatsApp na ação.": { es: "Elige el número de WhatsApp en la acción." },
  "Escreva a mensagem da ação.": { es: "Escribe el mensaje de la acción." },
  "Escolha o agente na ação.": { es: "Elige el agente en la acción." },
  "Escreva a instrução para a IA.": { es: "Escribe la instrucción para la IA." },
  "Escolha o atendente na ação.": { es: "Elige el agente de atención en la acción." },
  "Preencha o endereço (https://…) do outro sistema.": { es: "Completa la dirección (https://…) del otro sistema." },
  "Escolha o fluxo de mensagem na ação.": { es: "Elige el flujo de mensaje en la acción." },
  "Escreva o assunto do e-mail.": { es: "Escribe el asunto del correo." },
  "Escreva o texto do e-mail.": { es: "Escribe el texto del correo." },
  "Confira o e-mail que recebe os envios.": { es: "Revisa el correo que recibe los envíos." },
  "Use no máximo 10 ações.": { es: "Usa como máximo 10 acciones." },
  "Adicione pelo menos uma ação.": { es: "Agrega al menos una acción." },
  "Um dos campos passou do tamanho máximo.": { es: "Uno de los campos superó el tamaño máximo." },
  "Não funcionou. Confira se a fonte está ativa e se o funil e a etapa ainda existem.": {
    es: "No funcionó. Revisa si la fuente está activa y si el embudo y la etapa todavía existen.",
  },
  // ─── Conexões / Integrações ───
  "Por onde seu negócio fala com o cliente. Conecte números por QR ou o número oficial da Meta, e acompanhe a saúde de cada um.": {
    es: "Por dónde tu negocio habla con el cliente. Conecta números por QR o el número oficial de Meta, y sigue la salud de cada uno.",
  },
  "Redirecionando…": { es: "Redirigiendo…" },
  "Conectar com Nuvemshop": { es: "Conectar con Nuvemshop" },
  "Nuvemshop desconectada.": { es: "Nuvemshop desconectada." },
  "Desconectando…": { es: "Desconectando…" },
  "Nuvemshop conectada com sucesso.": { es: "Nuvemshop conectada con éxito." },
  "Sincroniza pedidos, produtos e clientes via OAuth + webhooks.": {
    es: "Sincroniza pedidos, productos y clientes vía OAuth + webhooks.",
  },
  "Integração não configurada": { es: "Integración no configurada" },
  Configure: { es: "Configura" },
  e: { es: "y" },
  "para ativar a integração.": { es: "para activar la integración." },
  "Obtenha as credenciais em": { es: "Obtén las credenciales en" },
  "Conectar Nuvemshop": { es: "Conectar Nuvemshop" },
  "Você será redirecionado para autorizar o app na sua loja.": {
    es: "Serás redirigido para autorizar la app en tu tienda.",
  },
  "Somente administradores podem conectar integrações.": {
    es: "Solo los administradores pueden conectar integraciones.",
  },
  Loja: { es: "Tienda" },
  "última sync:": { es: "última sync:" },
  "Escopos:": { es: "Alcances:" },
  "Webhooks registrados:": { es: "Webhooks registrados:" },
  "Proteção de envio atualizada.": { es: "Protección de envío actualizada." },
  "Proteção de envio —": { es: "Protección de envío —" },
  "Estes limites protegem o número contra bloqueio do WhatsApp. Campo vazio usa o padrão seguro do sistema (mostrado no campo).": {
    es: "Estos límites protegen el número contra el bloqueo de WhatsApp. Campo vacío usa el valor seguro predeterminado del sistema (que se muestra en el campo).",
  },
  "A ordem de preferência vai de 0 a 1000.": {
    es: "El orden de preferencia va de 0 a 1000.",
  },
  "Este número é usado desde": { es: "Este número se usa desde" },
  "A conexão pode ser nova sem que o número seja. O aquecimento conta a idade do NÚMERO — em branco, ele é tratado como recém-criado e começa liberando pouco por dia. Uma data já salva não some se você limpar o campo: para mudá-la, informe outra.": {
    es: "La conexión puede ser nueva sin que el número lo sea. El calentamiento cuenta la antigüedad del NÚMERO — en blanco, se trata como recién creado y empieza liberando poco por día. Una fecha ya guardada no desaparece si limpias el campo: para cambiarla, informa otra.",
  },
  "Este número já está aquecido — pular o aquecimento": {
    es: "Este número ya está calentado — saltar el calentamiento",
  },
  "Vale só o teto diário abaixo. Use apenas se o número já envia há semanas: pular o aquecimento num número novo é o caminho mais rápido para o bloqueio.": {
    es: "Vale solo el tope diario de abajo. Úsalo solo si el número ya envía hace semanas: saltar el calentamiento en un número nuevo es el camino más rápido al bloqueo.",
  },
  "Número com": { es: "Número con" },
  "dia(s) de uso — já formado. Vale só o teto diário abaixo.": {
    es: "día(s) de uso — ya formado. Vale solo el tope diario de abajo.",
  },
  "Hoje o aquecimento libera": { es: "Hoy el calentamiento libera" },
  "envio(s) — o número tem": { es: "envío(s) — el número tiene" },
  "dia(s) de uso. Enquanto esse número for menor que o teto diário, é ELE que limita, e mexer no teto diário não muda nada.": {
    es: "día(s) de uso. Mientras ese número sea menor que el tope diario, es ÉL quien limita, y cambiar el tope diario no cambia nada.",
  },
  "Janela de resposta (horário local)": { es: "Ventana de respuesta (horario local)" },
  "Janela de disparo (horário local)": { es: "Ventana de envíos proactivos (horario local)" },
  "Hora de início da janela de resposta": { es: "Hora de inicio de la ventana de respuesta" },
  "Hora de fim da janela de resposta": { es: "Hora de fin de la ventana de respuesta" },
  "Hora de início da janela": { es: "Hora de inicio de la ventana" },
  "h até": { es: "h hasta" },
  "Hora de fim da janela": { es: "Hora de fin de la ventana" },
  "Quando o cliente escreve, o agente responde nesta janela. Em branco, segue a janela de disparo. Use 0 e 24 para responder a qualquer hora — o intervalo entre envios continua valendo. A resposta não conta no teto diário.": {
    es: "Cuando el cliente escribe, el agente responde dentro de esta ventana. En blanco, sigue la ventana de envíos proactivos. Usa 0 y 24 para responder a cualquier hora: el intervalo entre envíos sigue valiendo. La respuesta no cuenta en el tope diario.",
  },
  "Disparos em massa, prospecção e mensagens que retomam conversa parada só saem nesta janela. Fora dela, o envio fica agendado para a próxima abertura — você vê o motivo na conversa.": {
    es: "Los envíos masivos, la prospección y los mensajes que retoman una conversación detenida solo salen dentro de esta ventana. Fuera de ella, el envío queda programado para cuando se abra de nuevo, y el motivo aparece en la conversación.",
  },
  "Enviar aos domingos": { es: "Enviar los domingos" },
  "Ligado por padrão: quem escreve no domingo espera resposta no domingo. Desligue se você faz prospecção ativa e prefere não incomodar no fim de semana.": {
    es: "Activado por defecto: quien escribe un domingo espera respuesta el domingo. Desactívalo si haces prospección activa y prefieres no molestar el fin de semana.",
  },
  "Ritmo entre envios (segundos)": { es: "Ritmo entre envíos (segundos)" },
  "Intervalo mínimo entre envios em segundos": {
    es: "Intervalo mínimo entre envíos en segundos",
  },
  "+ variação de até": { es: "+ variación de hasta" },
  "Variação aleatória máxima em segundos": { es: "Variación aleatoria máxima en segundos" },
  "Intervalo mínimo entre mensagens do mesmo número, mais uma variação aleatória — ritmo cravado parece robô para o WhatsApp.": {
    es: "Intervalo mínimo entre mensajes del mismo número, más una variación aleatoria — un ritmo fijo parece un robot para WhatsApp.",
  },
  "Teto diário de envios": { es: "Tope diario de envíos" },
  "sem teto definido": { es: "sin tope definido" },
  "Vazio mantém o teto atual.": { es: "Vacío mantiene el tope actual." },
  "Teto diário de mensagens": { es: "Tope diario de mensajes" },
  "Máximo de mensagens que este número inicia por dia: primeira mensagem, follow-up e campanha. A resposta a quem escreveu não conta. Números novos também respeitam o aquecimento automático abaixo, o que for menor.": {
    es: "Máximo de mensajes que este número inicia por día: primer mensaje, seguimiento y campaña. La respuesta a quien escribió no cuenta. Los números nuevos también respetan el calentamiento automático de abajo, lo que sea menor.",
  },
  "Fuso horário IANA": { es: "Zona horaria IANA" },
  "Usar o padrão": { es: "Usar el predeterminado" },
  "A janela de envio é avaliada neste fuso (ex.: America/Sao_Paulo).": {
    es: "La ventana de envío se evalúa en esta zona horaria (ej.: America/Sao_Paulo).",
  },
  "Aquecimento automático de número novo": { es: "Calentamiento automático de número nuevo" },
  "a partir de": { es: "a partir de" },
  "dias: sem limite de aquecimento": { es: "días: sin límite de calentamiento" },
  "dias: até": { es: "días: hasta" },
  dia: { es: "día" },
  "Número recém-conectado envia pouco e sobe aos poucos — enviar demais no início é a causa nº 1 de bloqueio.": {
    es: "Un número recién conectado envía poco y sube de a poco — enviar demasiado al principio es la causa nº 1 de bloqueo.",
  },
  "Salvar proteção": { es: "Guardar protección" },
  "Copiado.": { es: "Copiado." },
  Copiar: { es: "Copiar" },
  "Conectado:": { es: "Conectado:" },
  "o número informado não pertence a essa conta do WhatsApp Business. Confira o ID da conta": {
    es: "el número informado no pertenece a esa cuenta de WhatsApp Business. Revise el ID de la cuenta",
  },
  "o token de verificação do webhook não está configurado nesta instalação. Quem administra a instalação precisa cadastrá-lo": {
    es: "el token de verificación del webhook no está configurado en esta instalación. Quien administra la instalación necesita registrarlo",
  },
  "a sessão foi gravada sem endereço de recebimento. Reconecte o canal": {
    es: "la sesión se guardó sin dirección de recepción. Vuelva a conectar el canal",
  },
  "rede indisponível:": { es: "red no disponible:" },
  "Conectado, mas a Meta não aceitou o endereço de recebimento. As mensagens não vão chegar.": {
    es: "Conectado, pero Meta no aceptó la dirección de recepción. Los mensajes no van a llegar.",
  },
  "credencial guardada": { es: "credencial guardada" },
  "sem credencial": { es: "sin credencial" },
  número: { es: "número" },
  "Cole isto no painel da Meta": { es: "Pega esto en el panel de Meta" },
  ", na seção de Webhook. Sem esse passo o canal envia, mas": {
    es: ", en la sección de Webhook. Sin este paso el canal envía, pero",
  },
  "não recebe": { es: "no recibe" },
  " — as respostas do cliente não chegam e a janela de 24 horas nunca abre.": {
    es: " — las respuestas del cliente no llegan y la ventana de 24 horas nunca se abre.",
  },
  "URL de callback": { es: "URL de callback" },
  "Token de verificação": { es: "Token de verificación" },
  "Campos a assinar": { es: "Campos a suscribir" },
  "Trocar credencial": { es: "Cambiar credencial" },
  "Recebimento: o que colar na Meta": { es: "Recepción: qué pegar en Meta" },
  "Não foi possível carregar o canal oficial.": { es: "No se pudo cargar el canal oficial." },
  "Não foi possível carregar os templates.": { es: "No se pudieron cargar las plantillas." },
  "Não foi possível carregar o provedor parceiro.": { es: "No se pudo cargar el proveedor asociado." },
  "Aprovado": { es: "Aprobado" },
  "Recusado": { es: "Rechazado" },
  "Sem nota": { es: "Sin calificación" },
  "Não foi possível carregar a janela da Meta. Desative bloqueadores e tente de novo.": {
    es: "No se pudo cargar la ventana de Meta. Desactiva los bloqueadores e inténtalo de nuevo.",
  },
  "Conectar WhatsApp pelo botão": { es: "Conectar WhatsApp con el botón" },
  "Falta configurar na instalação:": { es: "Falta configurar en la instalación:" },
  "Enquanto isso, use o formulário abaixo.": { es: "Mientras tanto, usa el formulario de abajo." },
  "Não deu para concluir o fluxo da Meta. Tente de novo.": { es: "No se pudo completar el flujo de Meta. Inténtalo de nuevo." },
  "Reconectar pelo botão": { es: "Reconectar con el botón" },
  "Abre a janela da Meta. Para manter o número no WhatsApp Business do celular, escolha essa opção lá dentro.": { es: "Abre la ventana de Meta. Para mantener el número en WhatsApp Business del celular, elige esa opción allí dentro." },
  "Aguardando a Meta…": { es: "Esperando a Meta…" },
  "Conectar canal oficial": { es: "Conectar canal oficial" },
  "Os três valores vêm do seu app na Meta (": { es: "Los tres valores vienen de tu app en Meta (" },
  "Configuração da API": { es: "Configuración de la API" },
  "). A credencial é": { es: "). La credencial es" },
  "validada com a Meta antes de ser gravada": { es: "validada con Meta antes de guardarse" },
  " — se o número não responder, nada é salvo.": {
    es: " — si el número no responde, nada se guarda.",
  },
  "ID do número de telefone": { es: "ID del número de teléfono" },
  "ID da conta do WhatsApp Business": { es: "ID de la cuenta de WhatsApp Business" },
  "Token de acesso": { es: "Token de acceso" },
  "•••• (já guardado — preencha para trocar)": {
    es: "•••• (ya guardado — completa para cambiarlo)",
  },
  "Guardado cifrado. Não é exibido de volta em nenhum momento.": {
    es: "Guardado cifrado. No se muestra de vuelta en ningún momento.",
  },
  "Validando com a Meta…": { es: "Validando con Meta…" },
  "Validar e conectar": { es: "Validar y conectar" },
  "Canal conectado.": { es: "Canal conectado." },
  "Não foi possível conectar.": { es: "No se pudo conectar." },
  "provedor parceiro": { es: "proveedor asociado" },
  "Conectar por": { es: "Conectar por" },
  "Um número oficial (WhatsApp Business) conectado através do seu provedor. As mensagens entram e saem pelo CRM, e os modelos aprovados são os mesmos da sua conta.": {
    es: "Un número oficial (WhatsApp Business) conectado a través de tu proveedor. Los mensajes entran y salen por el CRM, y las plantillas aprobadas son las mismas de tu cuenta.",
  },
  "sem número informado": { es: "sin número informado" },
  Conta: { es: "Cuenta" },
  "id da conta conectada no provedor": { es: "id de la cuenta conectada en el proveedor" },
  "É o identificador do número no painel do provedor — não o da Meta.": {
    es: "Es el identificador del número en el panel del proveedor — no el de Meta.",
  },
  "Chave de API": { es: "Clave de API" },
  "gravada — preencha para trocar": { es: "guardada — completa para cambiarla" },
  "cole a chave": { es: "pega la clave" },
  "Guardada cifrada. Depois de gravar ela não é mostrada de novo — para trocar, cole a nova.": {
    es: "Guardada cifrada. Después de guardarla no se muestra de nuevo — para cambiarla, pega la nueva.",
  },
  "Verificando…": { es: "Verificando…" },
  "A credencial é testada contra o provedor antes de ser gravada.": {
    es: "La credencial se prueba contra el proveedor antes de guardarse.",
  },
  "Falta ligar a volta": { es: "Falta conectar la vuelta" },
  "Cole os dois valores abaixo no webhook do seu provedor. Sem isso o CRM": {
    es: "Pega los dos valores de abajo en el webhook de tu proveedor. Sin esto el CRM",
  },
  "envia mas não recebe": { es: "envía pero no recibe" },
  ": a resposta do cliente não chega, e nada na tela avisa. O segredo aparece": {
    es: ": la respuesta del cliente no llega, y nada en la pantalla avisa. El secreto aparece",
  },
  "uma única vez": { es: "una única vez" },
  " — se sair desta tela sem copiá-lo, reconecte para gerar outro.": {
    es: " — si sales de esta pantalla sin copiarlo, reconecta para generar otro.",
  },
  "URL do webhook": { es: "URL del webhook" },
  "Segredo (assinatura)": { es: "Secreto (firma)" },
  "Qualidade do número segundo a plataforma:": { es: "Calidad del número según la plataforma:" },
  "O endereço que o provedor usa para entregar as mensagens. O segredo não é mostrado de novo — para obter um novo, reconecte.": {
    es: "La dirección que el proveedor usa para entregar los mensajes. El secreto no se muestra de nuevo — para obtener uno nuevo, reconecta.",
  },
  "Conectar novo WhatsApp": { es: "Conectar nuevo WhatsApp" },
  "WhatsApp conectado!": { es: "¡WhatsApp conectado!" },
  "Não foi possível carregar seus números.": { es: "No se pudieron cargar tus números." },
  "Nenhum número conectado ainda.": { es: "Ningún número conectado todavía." },
  "número conectado": { es: "número conectado" },
  "números conectados": { es: "números conectados" },
  "Atualizar saúde": { es: "Actualizar salud" },
  "O serviço do WhatsApp não está configurado.": {
    es: "El servicio de WhatsApp no está configurado.",
  },
  "Faltam o endereço e a chave do serviço (": { es: "Faltan la dirección y la clave del servicio (" },
  ") nas variáveis de ambiente desta instalação. Enquanto isso, não dá para conectar, reconectar nem excluir os números pareados por QR — excluir um número também o desconecta do aparelho, e sem o serviço isso não acontece.": {
    es: ") en las variables de entorno de esta instalación. Mientras tanto, no se puede conectar, reconectar ni eliminar los números emparejados por QR — eliminar un número también lo desconecta del dispositivo, y sin el servicio eso no ocurre.",
  },
  "Se você roda tudo na mesma máquina, o container sobe com": {
    es: "Si corres todo en la misma máquina, el contenedor se levanta con",
  },
  ". Já apareceu aqui o caso oposto: o container no ar e o endereço configurado apontando para um lugar que não existe — subir o container de novo não conserta isso.": {
    es: ". Ya se dio aquí el caso opuesto: el contenedor arriba y la dirección configurada apuntando a un lugar que no existe — levantar el contenedor de nuevo no arregla esto.",
  },
  "Esta instalação está com o banco atrasado.": {
    es: "Esta instalación tiene la base de datos atrasada.",
  },
  "Falta aplicar a migration que registra canal excluído. Até lá, um número que você excluir continua aparecendo nesta lista.": {
    es: "Falta aplicar la migration que registra el canal eliminado. Hasta entonces, un número que elimines sigue apareciendo en esta lista.",
  },
  "Carregando conexões…": { es: "Cargando conexiones…" },
  "Não foi possível carregar seus números — esta lista não está mostrando o que existe.": {
    es: "No se pudieron cargar tus números — esta lista no está mostrando lo que existe.",
  },
  "Não conecte um número novo por causa disto: recarregue a página. Se persistir, o servidor do sistema está fora do ar.": {
    es: "No conectes un número nuevo por esto: recarga la página. Si persiste, el servidor del sistema está caído.",
  },
  "Conecte seu primeiro número de WhatsApp para começar a atender.": {
    es: "Conecta tu primer número de WhatsApp para empezar a atender.",
  },
  Verificado: { es: "Verificado" },
  "Ainda não verificado": { es: "Todavía no verificado" },
  "Proteção de envio": { es: "Protección de envío" },
  "indisponível enquanto o serviço do WhatsApp não estiver ativo": {
    es: "no disponible mientras el servicio de WhatsApp no esté activo",
  },
  "Este número não tem conversa, mensagem nem configuração ligada a ele.": {
    es: "Este número no tiene conversación, mensaje ni configuración ligada a él.",
  },
  "conversa": { es: "conversación" },
  "mensagem": { es: "mensaje" },
  "versão de agente": { es: "versión de agente" },
  "versões de agente": { es: "versiones de agente" },
  "roteador de IA": { es: "enrutador de IA" },
  "roteadores de IA": { es: "enrutadores de IA" },
  "ajuste de proteção de envio": { es: "ajuste de protección de envío" },
  "ajustes de proteção de envio": { es: "ajustes de protección de envío" },
  "Não foi possível carregar a proteção de envio desta conexão. Ela pode ter sido removida, ou esta lista está desatualizada.": { es: "No se pudo cargar la protección de envío de esta conexión. Puede que se haya eliminado, o esta lista está desactualizada." },
  "conversa continua": { es: "conversación continúa" },
  "conversas continuam": { es: "conversaciones continúan" },

  // ─── lib/channels/meta/template-contract.ts (preview de template do WhatsApp) ───
  "cabeçalho": { es: "encabezado" },
  "corpo": { es: "cuerpo" },

  // ─── lib/channels/zernio/avisos.ts (avisos de número/conta na Central) ───
  "Número ativado.": { es: "Número activado." },
  "Número reativado.": { es: "Número reactivado." },
  "Documentação enviada para verificação.": { es: "Documentación enviada para verificación." },
  "A plataforma pede verificação deste número.": {
    es: "La plataforma pide verificación de este número.",
  },
  "A plataforma pede uma ação neste número.": {
    es: "La plataforma pide una acción en este número.",
  },
  "Número recusado pela plataforma.": { es: "Número rechazado por la plataforma." },
  "Número SUSPENSO — não é possível enviar.": {
    es: "Número SUSPENDIDO — no se puede enviar.",
  },
  "Número liberado e não utilizável (terminal).": {
    es: "Número liberado y no utilizable (terminal).",
  },
  "A conta do canal foi desconectada.": { es: "La cuenta del canal fue desconectada." },
  "Conta do canal conectada.": { es: "Cuenta del canal conectada." },
  "Verificação recusada.": { es: "Verificación rechazada." },
  "Verificação aprovada.": { es: "Verificación aprobada." },

  "Continua na tela de Conversas:": { es: "Sigue en la pantalla de Conversaciones:" },
  "Fica salvo, mas sem número — para de atender:": {
    es: "Queda guardado, pero sin número — deja de atender:",
  },
  "Este canal tem registros internos, por isso ele é arquivado em vez de apagado.": {
    es: "Este canal tiene registros internos, por eso se archiva en vez de borrarse.",
  },
  "Canal excluído.": { es: "Canal eliminado." },
  "Canal removido.": { es: "Canal eliminado." },
  "na tela de Conversas.": { es: "en la pantalla de Conversaciones." },
  "Canal removido. O que estava ligado a ele continua guardado.": {
    es: "Canal eliminado. Lo que estaba ligado a él sigue guardado.",
  },
  "O número será desconectado do WhatsApp e sai desta lista.": {
    es: "El número se desconectará de WhatsApp y sale de esta lista.",
  },
  "Verificando o que está ligado a este número…": {
    es: "Verificando qué está ligado a este número…",
  },
  "Não foi possível verificar o que está ligado a este número. A exclusão continua possível — quem decide apagar ou arquivar é o servidor, e ele preserva o histórico quando existe.": {
    es: "No se pudo verificar qué está ligado a este número. La eliminación sigue siendo posible — quien decide borrar o archivar es el servidor, y preserva el historial cuando existe.",
  },
  "Para usar este número de novo, será preciso conectá-lo outra vez.": {
    es: "Para usar este número de nuevo, habrá que conectarlo otra vez.",
  },
  "No celular: WhatsApp → Aparelhos conectados → Conectar um aparelho → escaneie o código.": {
    es: "En el celular: WhatsApp → Dispositivos vinculados → Vincular un dispositivo → escanea el código.",
  },
  "QR Code para conectar WhatsApp": { es: "Código QR para conectar WhatsApp" },
  "Conectado!": { es: "¡Conectado!" },
  "Este número foi desvinculado do WhatsApp. Para usá-lo de novo é preciso parear outra vez.": {
    es: "Este número fue desvinculado de WhatsApp. Para usarlo de nuevo hay que emparejarlo otra vez.",
  },
  "O código não veio. Na maioria das vezes é porque este número foi desvinculado pelo celular — aí só um novo pareamento resolve. Se ele caiu agora há pouco, esperar mais um pouco também pode resolver.":
    {
      es: "El código no llegó. La mayoría de las veces es porque este número fue desvinculado desde el celular — y ahí solo un nuevo emparejamiento lo resuelve. Si se cayó hace poco, esperar un poco más también puede resolverlo.",
    },
  "Gerar novo QR": { es: "Generar nuevo QR" },
  "Preparando o código…": { es: "Preparando el código…" },
  "Desconectar e gerar novo QR": { es: "Desconectar y generar nuevo QR" },
  "Desliga o aparelho atual. Tenha o celular em mãos para escanear de novo.": { es: "Desconecta el dispositivo actual. Ten el celular a mano para escanear de nuevo." },
  "Cancelar esta conexão?": { es: "¿Cancelar esta conexión?" },
  "O número ainda não foi escaneado. Se sair agora, ele é apagado da lista.": { es: "El número todavía no fue escaneado. Si sales ahora, se borra de la lista." },
  "Voltar ao código": { es: "Volver al código" },
  "Cancelar conexão": { es: "Cancelar conexión" },
  "Conexão cancelada.": { es: "Conexión cancelada." },
  "Não foi possível cancelar a conexão.": { es: "No se pudo cancelar la conexión." },
  "Este celular já está conectado em outro número desta lista. Exclua um dos dois.": { es: "Este celular ya está conectado en otro número de esta lista. Elimina uno de los dos." },
  "Não foi possível verificar todos os números. Tente de novo.": { es: "No se pudieron verificar todos los números. Inténtalo de nuevo." },
  "Um mesmo celular está em dois números desta lista. Exclua o repetido.": { es: "Un mismo celular está en dos números de esta lista. Elimina el repetido." },
  "Enquanto isso, não dá para conectar, reconectar nem excluir números por QR. Peça a quem administra a instalação.": { es: "Mientras tanto, no se pueden conectar, reconectar ni eliminar números por QR. Pídelo a quien administra la instalación." },
  "Peça a quem administra a instalação.": { es: "Pídelo a quien administra la instalación." },
  "Como o cliente vai ver": { es: "Cómo lo va a ver el cliente" },
  "Preencha o texto para ver a prévia.": { es: "Completa el texto para ver la vista previa." },
  Cabeçalho: { es: "Encabezado" },
  Falta: { es: "Falta" },
  "no texto.": { es: "en el texto." },
  "A numeração é sequencial e a plataforma recusa quando há buraco.": {
    es: "La numeración es secuencial y la plataforma rechaza cuando hay un hueco.",
  },
  "Sincronizado:": { es: "Sincronizado:" },
  "novo(s),": { es: "nuevo(s)," },
  "atualizado(s),": { es: "actualizado(s)," },
  "desativado(s).": { es: "desactivado(s)." },
  "Canal oficial não conectado": { es: "Canal oficial no conectado" },
  "Os templates vivem na sua conta do WhatsApp Business (Meta) — esta tela é um espelho deles. Conecte o canal oficial na aba": {
    es: "Las plantillas viven en tu cuenta de WhatsApp Business (Meta) — esta pantalla es un espejo de ellas. Conecta el canal oficial en la pestaña",
  },
  "para começar a sincronizar.": { es: "para empezar a sincronizar." },
  "Espelho da conta": { es: "Espejo de la cuenta" },
  "template(s)": { es: "plantilla(s)" },
  "Sincronizando…": { es: "Sincronizando…" },
  "Sincronizar com a Meta": { es: "Sincronizar con Meta" },
  "Nenhum template ainda": { es: "Ninguna plantilla todavía" },
  "Crie templates no Gerenciador do WhatsApp e clique em": {
    es: "Crea plantillas en el Administrador de WhatsApp y haz clic en",
  },
  "Só templates aprovados podem ser enviados fora da janela de 24 horas.": {
    es: "Solo las plantillas aprobadas se pueden enviar fuera de la ventana de 24 horas.",
  },
  "sem parâmetros": { es: "sin parámetros" },
  "parâmetro(s)": { es: "parámetro(s)" },
  "Recusado:": { es: "Rechazado:" },
  "arquivo de": { es: "archivo de" },
  "enviado no disparo": { es: "enviado en el disparo" },
  "sincronizada(s).": { es: "sincronizada(s)." },
  "Não consegui falar com a plataforma.": { es: "No pude comunicarme con la plataforma." },
  "O que a plataforma aprovou para este número. É daqui que sai a mensagem quando a janela de 24h fecha.": {
    es: "Lo que la plataforma aprobó para este número. De aquí sale el mensaje cuando la ventana de 24h se cierra.",
  },
  "Nome do modelo": { es: "Nombre de la plantilla" },
  Idioma: { es: "Idioma" },
  Categoria: { es: "Categoría" },
  "Utilidade — aviso de pedido, agendamento, cobrança": {
    es: "Utilidad — aviso de pedido, turno, cobro",
  },
  "Marketing — promoção, novidade, reengajamento": {
    es: "Marketing — promoción, novedad, reenganche",
  },
  "Autenticação — código de verificação": { es: "Autenticación — código de verificación" },
  "Cabeçalho de texto (opcional)": { es: "Encabezado de texto (opcional)" },
  "Cabeçalho de texto": { es: "Encabezado de texto" },
  "Subindo…": { es: "Subiendo…" },
  "Trocar imagem": { es: "Cambiar imagen" },
  "Subir imagem (JPG/PNG)": { es: "Subir imagen (JPG/PNG)" },
  "Imagem do cabeçalho": { es: "Imagen del encabezado" },
  "Texto da mensagem. Use {{1}}, {{2}} para os valores que mudam.": {
    es: "Texto del mensaje. Usa {{1}}, {{2}} para los valores que cambian.",
  },
  "Rodapé (opcional) — texto pequeno no fim da mensagem": {
    es: "Pie (opcional) — texto pequeño al final del mensaje",
  },
  Rodapé: { es: "Pie" },
  "Tipo do botão": { es: "Tipo de botón" },
  "Resposta rápida": { es: "Respuesta rápida" },
  "Abrir link": { es: "Abrir enlace" },
  "Texto do botão": { es: "Texto del botón" },
  "URL do botão": { es: "URL del botón" },
  "Telefone do botão": { es: "Teléfono del botón" },
  "Remover botão": { es: "Eliminar botón" },
  remover: { es: "eliminar" },
  "Adicionar botão": { es: "Agregar botón" },
  "A revisão exige um exemplo de cada valor. Sem eles o modelo é recusado.": {
    es: "La revisión exige un ejemplo de cada valor. Sin ellos la plantilla es rechazada.",
  },
  "ex.: María": { es: "ej.: María" },
  "Exemplo do valor": { es: "Ejemplo del valor" },
  "A plataforma revisa antes de aprovar — o modelo nasce pendente e some da lista de envio até ela decidir.": {
    es: "La plataforma revisa antes de aprobar — la plantilla nace pendiente y desaparece de la lista de envío hasta que ella decida.",
  },
  "Nenhum modelo espelhado ainda. Clique em": { es: "Ninguna plantilla espejada todavía. Haz clic en" },
  "para trazer os que já existem na plataforma.": {
    es: "para traer las que ya existen en la plataforma.",
  },
  "valor(es)": { es: "valor(es)" },
  mídia: { es: "media" },
  "Sem corpo espelhado — sincronize para trazer o conteúdo.": {
    es: "Sin cuerpo espejado — sincroniza para traer el contenido.",
  },
  "Sincronizado em": { es: "Sincronizado en" },
  // ─── Fusos horários oferecidos (compartilhado com Team/Attendants) ───
  "Assunção (Paraguai)": { es: "Asunción (Paraguay)" },
  "Buenos Aires (Argentina)": { es: "Buenos Aires (Argentina)" },
  "Montevidéu (Uruguai)": { es: "Montevideo (Uruguay)" },
  "Santiago (Chile)": { es: "Santiago (Chile)" },
  "La Paz (Bolívia)": { es: "La Paz (Bolivia)" },
  "Lima (Peru)": { es: "Lima (Perú)" },
  "Bogotá (Colômbia)": { es: "Bogotá (Colombia)" },
  "Cidade do México (México)": { es: "Ciudad de México (México)" },
  "Brasília (Brasil)": { es: "Brasilia (Brasil)" },
  "Manaus (Brasil)": { es: "Manaus (Brasil)" },
  "Belém (Brasil)": { es: "Belém (Brasil)" },
  "Recife (Brasil)": { es: "Recife (Brasil)" },
  "Fortaleza (Brasil)": { es: "Fortaleza (Brasil)" },
  // ─── Idiomas de definição de template (canal parceiro) ───
  Espanhol: { es: "Español" },
  "Espanhol (Argentina)": { es: "Español (Argentina)" },
  "Espanhol (México)": { es: "Español (México)" },
  "Espanhol (Espanha)": { es: "Español (España)" },
  "Português (Brasil)": { es: "Portugués (Brasil)" },
  "Português (Portugal)": { es: "Portugués (Portugal)" },
  Inglês: { es: "Inglés" },
  "Inglês (EUA)": { es: "Inglés (EE. UU.)" },
  "Inglês (Reino Unido)": { es: "Inglés (Reino Unido)" },
  // ─── Configurações: API Tokens ───
  "Escolha ao menos uma permissão.": { es: "Elige al menos un permiso." },
  "Remarcar, marcar as datas do tratamento e marcar como realizado só funcionam com a permissão Operador de agenda (role:ai_operator). Marque-a também.": { es: "Reprogramar, programar las fechas del tratamiento y marcar como realizado solo funcionan con el permiso Operador de agenda (role:ai_operator). Márcalo también." },
  "Criar chave": { es: "Crear clave" },
  "Nenhuma chave criada ainda.": { es: "Todavía no hay ninguna clave." },
  Prefixo: { es: "Prefijo" },
  "Permissões": { es: "Permisos" },
  Expira: { es: "Expira" },
  "Chave desligada.": { es: "Clave desactivada." },
  Revogar: { es: "Revocar" },
  "A chave aparece uma vez só, logo depois de criada.": { es: "La clave aparece una sola vez, justo después de crearla." },
  "O que a chave pode fazer": { es: "Qué puede hacer la clave" },
  "Ex.: Prontuário": { es: "Ej.: Historia clínica" },
  "Expira em (dias) — opcional": { es: "Expira en (días) — opcional" },
  Criar: { es: "Crear" },
  "Chave criada": { es: "Clave creada" },
  "Copie e guarde agora: ela não aparece de novo.": { es: "Cópiala y guárdala ahora: no vuelve a aparecer." },
  "Chave copiada.": { es: "Clave copiada." },
  "Não foi possível copiar. Selecione a chave acima.": { es: "No se pudo copiar. Selecciona la clave de arriba." },
  "Copiar chave": { es: "Copiar clave" },
  "Já copiei": { es: "Ya la copié" },
  "Último uso": { es: "Último uso" },
  "Revogar a chave": { es: "Revocar la clave" },
  "O sistema que usa esta chave para de funcionar na hora, e isso não tem volta: será preciso criar outra.": { es: "El sistema que usa esta clave deja de funcionar al instante, y no tiene vuelta atrás: habrá que crear otra." },
  "Tokens server-to-server. Plaintext exibido": {
    es: "Tokens server-to-server. El plaintext se muestra",
  },
  "na criação.": { es: "en la creación." },
  "Agentes de IA podem LER o CRM (MCP)": { es: "Los agentes de IA pueden LEER el CRM (MCP)" },
  "Agentes de IA podem AGIR no CRM (MCP)": {
    es: "Los agentes de IA pueden ACTUAR en el CRM (MCP)",
  },
  "Tratar o token como gerente (necessário p/ criar e atribuir)": {
    es: "Tratar el token como gerente (necesario para crear y asignar)",
  },
  "Ler contatos": { es: "Leer contactos" },
  "Criar e editar contatos": { es: "Crear y editar contactos" },
  "Ler leads": { es: "Leer leads" },
  "Criar e editar leads": { es: "Crear y editar leads" },
  "Ler mensagens": { es: "Leer mensajes" },
  "Enviar mensagens": { es: "Enviar mensajes" },
  "Ler o log de auditoria": { es: "Leer el registro de auditoría" },
  // ─── Configurações: Distribuição de atendimento ───
  "Distribuição de atendimento salva.": { es: "Distribución de atención guardada." },
  "Não consegui salvar.": { es: "No pude guardar." },
  "Pausa da IA salva.": { es: "Pausa de la IA guardada." },
  // ─── Número fixo do lembrete do compromisso (Configurações › Agenda) ───
  "Número que envia os lembretes": { es: "Número que envía los recordatorios" },
  "No automático, o lembrete sai pelo número da conversa em que o horário foi marcado ou pelo da conversa mais recente do cliente. Um número fixo vale para todos os lembretes; se ele estiver desconectado, o lembrete sai pelo automático.":
    {
      es: "En automático, el recordatorio sale por el número de la conversación en la que se reservó el horario o por el de la conversación más reciente del cliente. Un número fijo vale para todos los recordatorios; si está desconectado, el recordatorio sale por el automático.",
    },
  "Automático (como hoje)": { es: "Automático (como hoy)" },
  "Número arquivado ou removido": { es: "Número archivado o eliminado" },
  "Número dos lembretes salvo.": { es: "Número de los recordatorios guardado." },
  // ─── Assinatura do emissor (portado do DeskcommCRM, PR #2079) ───
  "Quem fala aparece na mensagem?": { es: "¿Quién habla aparece en el mensaje?" },
  "Ligado, a mensagem que vai ao cliente ganha o nome de quem fala em negrito, na linha de cima. O histórico do CRM guarda o texto como foi escrito. Campanhas, lembretes e integrações por token não assinam.": { es: "Activado, el mensaje que llega al cliente lleva el nombre de quien habla en negrita, en la primera línea. El historial del CRM guarda el texto tal como se escribió. Las campañas, los recordatorios y las integraciones por token no firman." },
  "Assinar as mensagens dos atendentes": { es: "Firmar los mensajes de los asesores" },
  "Cada atendente aparece pelo próprio nome, com as iniciais em maiúscula.": { es: "Cada asesor aparece con su propio nombre, con las iniciales en mayúscula." },
  "Assinar as mensagens da IA": { es: "Firmar los mensajes de la IA" },
  "A IA aparece pelo nome abaixo, nunca pelo nome de um atendente.": { es: "La IA aparece con el nombre de abajo, nunca con el nombre de un asesor." },
  "Nome da IA": { es: "Nombre de la IA" },
  "Sem asteriscos nem quebra de linha.": { es: "Sin asteriscos ni saltos de línea." },
  "Salvar assinatura": { es: "Guardar firma" },
  "Assinatura salva.": { es: "Firma guardada." },
  // ─── Editor da jornada (portado do DeskcommCRM, PR #2460) ───
  "Copiar estes horários para os outros dias úteis": { es: "Copiar estos horarios a los otros días hábiles" },
  "Limite de 50 janelas por atendente: remova algumas antes de copiar.": { es: "Límite de 50 franjas por atendente: elimina algunas antes de copiar." },
  "É isto que ficou gravado — confira os dias e os horários antes de sair.": { es: "Esto es lo que quedó guardado: revisa los días y los horarios antes de salir." },
  // ─── Menção de atendente em nota interna (portado do DeskcommCRM, PR #2461) ───
  "Atendentes para mencionar": { es: "Asesores para mencionar" },
  "Nenhum atendente encontrado.": { es: "Ningún asesor encontrado." },
  "Salvar pausa": { es: "Guardar pausa" },
  "A IA só responde mensagem do cliente de até (horas)": {
    es: "La IA solo responde mensajes del cliente de hasta (horas)",
  },
  "De 1 a 24 horas (padrão 4). Mensagem mais antiga que isso fica para a equipe. Agradecimento, despedida e figurinha nunca fazem a IA voltar.": {
    es: "De 1 a 24 horas (predeterminado 4). Los mensajes más antiguos quedan para el equipo. Agradecimientos, despedidas y stickers nunca hacen volver a la IA.",
  },
  "Se o cliente escrever durante a pausa e ninguém responder, a IA volta em (minutos)": {
    es: "Si el cliente escribe durante la pausa y nadie responde, la IA vuelve en (minutos)",
  },
  "De 5 a 240 minutos; se a pausa acabar antes, a IA responde no fim dela. Deixe em branco para desligar: aí a IA só volta quando a pausa acabar, e só na próxima mensagem do cliente. Não vale para conversa assumida pelo botão de assumir.": {
    es: "De 5 a 240 minutos; si la pausa termina antes, la IA responde al final de ella. Déjelo en blanco para desactivar: así la IA solo vuelve cuando termina la pausa, y solo en el próximo mensaje del cliente. No aplica a conversaciones tomadas con el botón de asumir.",
  },
  "Quando uma pessoa responde o cliente": { es: "Cuando una persona responde al cliente" },
  "Depois que a equipe responde, a IA só volta no fim do dia seguinte": {
    es: "Después de que el equipo responde, la IA solo vuelve al final del día siguiente",
  },
  "Ligado: a IA fica fora da conversa até a meia-noite do dia seguinte à última resposta da equipe, ou até alguém clicar em Devolver ao automático. Se o cliente escrever e ninguém responder, abre um aviso na Central em vez de a IA voltar. Se o WhatsApp do celular manda saudação automática, ela conta como resposta da equipe.": {
    es: "Activado: la IA queda fuera de la conversación hasta la medianoche del día siguiente a la última respuesta del equipo, o hasta que alguien haga clic en Devolver al automático. Si el cliente escribe y nadie responde, se abre un aviso en la Central en lugar de que vuelva la IA. Si el WhatsApp del celular envía un saludo automático, cuenta como respuesta del equipo.",
  },
  "A IA sai da conversa por um tempo para não responder junto. Vale para resposta pelo celular e pela tela, e cada nova resposta recomeça a contagem.": {
    es: "La IA sale de la conversación por un tiempo para no responder a la vez. Vale para respuestas desde el celular y desde la pantalla, y cada nueva respuesta reinicia la cuenta.",
  },
  "Quanto tempo a IA fica fora da conversa depois que uma pessoa responde (minutos)": {
    es: "Cuánto tiempo la IA queda fuera de la conversación después de que una persona responde (minutos)",
  },
  "De 5 minutos a 24 horas (1440 minutos). Se a equipe responde o dia todo pelo celular, um tempo alto deixa a IA sempre fora dessas conversas. Para tirar a IA de vez de uma conversa, use o botão de assumir na conversa.": {
    es: "De 5 minutos a 24 horas (1440 minutos). Si el equipo responde todo el día desde el celular, un tiempo alto deja a la IA siempre fuera de esas conversaciones. Para sacar a la IA del todo de una conversación, usa el botón de asumir en la conversación.",
  },
  "Quem recebe o cliente novo": { es: "Quién recibe al cliente nuevo" },
  "Quem recebe o cliente novo e o que cada atendente enxerga": { es: "Quién recibe al cliente nuevo y qué ve cada agente" },
  "Dados que o cliente manda na conversa": { es: "Datos que el cliente envía en la conversación" },
  "Vale para conversa que chega sem dono.": { es: "Vale para conversación que llega sin dueño." },
  "Tentativas antes de desistir": { es: "Intentos antes de desistir" },
  "Quando a pessoa some, a IA volta?": { es: "Cuando la persona desaparece, ¿la IA vuelve?" },
  "Quando alguém assume uma conversa, o agente de IA para de responder nela até ser devolvido. Se ninguém devolve, o cliente que escreve de novo fica sem resposta.": {
    es: "Cuando alguien asume una conversación, el agente de IA deja de responder en ella hasta que se la devuelvan. Si nadie la devuelve, el cliente que vuelve a escribir se queda sin respuesta.",
  },
  "Devolver ao agente sozinho depois de um tempo sem resposta da equipe": {
    es: "Devolver al agente por sí solo tras un tiempo sin respuesta del equipo",
  },
  "O tempo conta a partir do último sinal de uma pessoa na conversa: assumir, responder pela tela ou pelo celular. Só devolve onde há agente publicado para aquele número, e nunca devolve contato marcado como sempre atendimento humano nem quem pediu para parar. Desligado, vale a regra de sempre: a IA só volta quando alguém clica em Devolver.": {
    es: "El tiempo cuenta desde la última señal de una persona en la conversación: asumir, responder por la pantalla o por el celular. Solo devuelve donde hay un agente publicado para ese número, y nunca devuelve un contacto marcado como siempre atención humana ni a quien pidió parar. Apagado, vale la regla de siempre: la IA solo vuelve cuando alguien hace clic en Devolver.",
  },
  "Minutos sem resposta da equipe": { es: "Minutos sin respuesta del equipo" },
  "Entre 5 minutos e 24 horas. Sessenta minutos é a ordem de grandeza de um atendimento humano.": {
    es: "Entre 5 minutos y 24 horas. Sesenta minutos es el orden de magnitud de una atención humana.",
  },
  "Quando não há ninguém disponível, o sistema tenta de novo mais tarde. Ao estourar, a conversa fica na fila esperando alguém.": {
    es: "Cuando no hay nadie disponible, el sistema lo intenta de nuevo más tarde. Al agotarse, la conversación queda en la fila esperando a alguien.",
  },
  "Espera entre tentativas (segundos)": { es: "Espera entre intentos (segundos)" },
  "O que cada atendente enxerga": { es: "Qué ve cada agente" },
  "Restringe apenas quem tem o papel": { es: "Restringe solo a quien tiene el rol" },
  "Gerente e administrador continuam vendo a operação inteira.": {
    es: "Gerente y administrador siguen viendo toda la operación.",
  },
  Com: { es: "Con" },
  "só os seus": { es: "solo los tuyos" },
  "e distribuição manual, ninguém enxerga a fila para pegar — e nenhum cliente é atendido. Ligue o rodízio para que alguém receba.": {
    es: "y distribución manual, nadie ve la fila para tomar — y ningún cliente es atendido. Activa la rotación para que alguien reciba.",
  },
  "Há mudanças não salvas.": { es: "Hay cambios sin guardar." },
  "Cada um pega o que quiser": { es: "Cada uno toma el que quiera" },
  "Todo cliente novo cai numa fila aberta e o primeiro atendente que clicar assume. Simples, e é onde nasce a discussão de quem furou a fila.": {
    es: "Todo cliente nuevo cae en una fila abierta y el primer agente que hace clic lo toma. Simple, y es donde nace la discusión de quién se coló en la fila.",
  },
  "Rodízio automático entre os atendentes": { es: "Rotación automática entre los agentes" },
  "Cliente 1 vai para o atendente A, cliente 2 para o B, e ao acabar a lista volta ao primeiro. Quem recebe é sempre quem está há mais tempo sem receber — entre os que estão disponíveis e dentro do horário. Ninguém escolhe, então não há fila furada.": {
    es: "El cliente 1 va al agente A, el cliente 2 al B, y al terminar la lista vuelve al primero. Quien recibe siempre es quien lleva más tiempo sin recibir — entre los que están disponibles y dentro del horario. Nadie elige, así que no hay quien se cuele.",
  },
  "Todos veem tudo": { es: "Todos ven todo" },
  "Qualquer atendente abre a conversa e o negócio de qualquer colega.": {
    es: "Cualquier agente abre la conversación y el negocio de cualquier colega.",
  },
  "Os seus, mais os que ainda não têm dono": {
    es: "Los tuyos, más los que todavía no tienen dueño",
  },
  "O atendente vê a própria carteira e a fila de quem chegou agora. Não vê o que já é de um colega.": {
    es: "El agente ve su propia cartera y la fila de quien acaba de llegar. No ve lo que ya es de un colega.",
  },
  "Só os seus": { es: "Solo los tuyos" },
  "O atendente vê apenas o que foi direcionado a ele — nem a fila. Combine com o rodízio: sem alguém distribuindo, ninguém recebe nada e as telas ficam vazias.": {
    es: "El agente ve solo lo que le fue asignado — ni la fila. Combínalo con la rotación: sin alguien distribuyendo, nadie recibe nada y las pantallas quedan vacías.",
  },
  "Quem recebe cada cliente novo, e o que cada atendente enxerga. As duas decisões andam juntas: distribuir sem restringir deixa todo mundo vendo a carteira do colega; restringir sem distribuir deixa o funil de cada um vazio.": {
    es: "Quién recibe a cada cliente nuevo, y qué ve cada agente. Las dos decisiones van juntas: distribuir sin restringir deja a todos viendo la cartera del colega; restringir sin distribuir deja el embudo de cada uno vacío.",
  },
  // ─── Configurações: Atualização do sistema ───
  "Não consegui iniciar a atualização. Tente de novo em instantes.": {
    es: "No pude iniciar la actualización. Intenta de nuevo en instantes.",
  },
  // ── Os três estados do plantão do atendente. "Fora do horário" é estado
  //    PRÓPRIO de propósito: confundi-lo com "Desligado" faz o operador ir
  //    procurar defeito onde só existe uma jornada que terminou.
  "De plantão": { es: "De guardia" },
  "Fora do horário": { es: "Fuera del horario" },
  "Desligado": { es: "Apagado" },
  "Atualizando para a versão": { es: "Actualizando a la versión" },
  // ── A espera antes de o servidor pegar o pedido, e o fim reconhecido na hora.
  //    Os dois estados que a tela ganhou quando parou de fingir que a conversa
  //    com o host é instantânea (ver o cabeçalho do `UpdatePanel`).
  "Pedido enviado — esperando o servidor pegar": {
    es: "Pedido enviado — esperando que el servidor lo tome",
  },
  "Anotei o pedido de atualizar para a versão": {
    es: "Anoté el pedido de actualizar a la versión",
  },
  "O servidor confere se há algo a fazer de poucos em poucos minutos, então a atualização pode levar até cerca de cinco minutos para começar.": {
    es: "El servidor revisa si hay algo que hacer cada pocos minutos, así que la actualización puede tardar hasta unos cinco minutos en empezar.",
  },
  "Esta tela ficar parada nesse tempo é normal": {
    es: "Que esta pantalla quede quieta durante ese tiempo es normal",
  },
  " — ela se mexe sozinha assim que o servidor começar.": {
    es: " — se mueve sola en cuanto el servidor empiece.",
  },
  "Esperando há": { es: "Esperando hace" },
  "Pode fechar esta página: o pedido já está registrado e não se perde.": {
    es: "Puedes cerrar esta página: el pedido ya está registrado y no se pierde.",
  },
  "Pronto — você está na versão": { es: "Listo — estás en la versión" },
  "A atualização terminou e o sistema já está no ar na versão": {
    es: "La actualización terminó y el sistema ya está en línea en la versión",
  },
  "O servidor confirma isso na próxima vez que falar comigo, daqui a alguns minutos — até lá, esta tela já sabe.": {
    es: "El servidor lo confirma la próxima vez que hable conmigo, en unos minutos — hasta entonces, esta pantalla ya lo sabe.",
  },
  "O sistema sai do ar por alguns instantes e volta sozinho. Pode deixar esta página aberta.": {
    es: "El sistema se apaga por unos instantes y vuelve solo. Puedes dejar esta página abierta.",
  },
  "A atualização para a versão": { es: "La actualización a la versión" },
  "não deu certo": { es: "no funcionó" },
  "Voltei o sistema para a versão": { es: "Volví el sistema a la versión" },
  "que é a que está no ar agora, e os seus dados estão intactos. O banco de dados já tinha sido atualizado e permanece assim — isso é seguro, a versão": {
    es: "que es la que está activa ahora, y tus datos están intactos. La base de datos ya había sido actualizada y sigue así — eso es seguro, la versión",
  },
  "funciona com ele. Se quiser desfazer também o banco, use a cópia de segurança feita antes da tentativa (": {
    es: "funciona con ella. Si quieres deshacer también la base de datos, usa la copia de seguridad hecha antes del intento (",
  },
  "Para deixar o servidor inteiro de volta na versão": {
    es: "Para dejar el servidor entero de vuelta en la versión",
  },
  "— inclusive o código, que já foi trocado —, quem tem acesso pode rodar:": {
    es: "— incluyendo el código, que ya fue cambiado —, quien tenga acceso puede ejecutar:",
  },
  "E eu": { es: "Y yo" },
  "não consegui": { es: "no pude" },
  "voltar sozinho para a versão": { es: "volver solo a la versión" },
  "o sistema pode estar rodando a versão": { es: "el sistema puede estar corriendo la versión" },
  "com defeito, ou fora do ar. Seus dados estão intactos e a cópia de segurança feita antes da tentativa continua guardada no servidor.": {
    es: "con defecto, o caído. Tus datos están intactos y la copia de seguridad hecha antes del intento sigue guardada en el servidor.",
  },
  "Para colocar o sistema de volta no ar na versão": {
    es: "Para poner el sistema de vuelta en marcha en la versión",
  },
  ", quem tem acesso ao servidor precisa rodar:": {
    es: ", quien tenga acceso al servidor necesita ejecutar:",
  },
  "Não sei dizer como terminou": { es: "No sé decir cómo terminó" },
  "Comecei a atualização para a versão": { es: "Empecé la actualización a la versión" },
  "mas perdi contato com o servidor antes do fim. Confira se o sistema está funcionando normalmente — se estiver, provavelmente deu certo.": {
    es: "pero perdí contacto con el servidor antes del final. Revisa si el sistema está funcionando normalmente — si es así, probablemente funcionó.",
  },
  "Para conferir pelo servidor, quem tem acesso pode rodar:": {
    es: "Para confirmarlo por el servidor, quien tenga acceso puede ejecutar:",
  },
  "Atualização automática indisponível": { es: "Actualización automática no disponible" },
  "Não estou conseguindo falar com o servidor onde o sistema está instalado, então não posso atualizar sozinho. Quem tem acesso ao servidor pode entrar na pasta onde o sistema foi instalado e rodar este comando — se for a primeira vez, rode duas vezes: a primeira baixa o programa novo e a segunda liga o botão desta tela.": {
    es: "No estoy pudiendo hablar con el servidor donde el sistema está instalado, así que no puedo actualizar solo. Quien tenga acceso al servidor puede entrar en la carpeta donde el sistema fue instalado y ejecutar este comando — si es la primera vez, ejecútalo dos veces: la primera baja el programa nuevo y la segunda activa el botón de esta pantalla.",
  },
  "Versão instalada:": { es: "Versión instalada:" },
  "Não consegui checar se há versão nova": { es: "No pude comprobar si hay una versión nueva" },
  "O servidor não conseguiu comparar a sua versão (": {
    es: "El servidor no pudo comparar tu versión (",
  },
  ") com a última publicada — normalmente é internet instável ou falta de espaço em disco na hora da checagem.": {
    es: ") con la última publicada — normalmente es internet inestable o falta de espacio en disco al momento de la comprobación.",
  },
  "Não quer dizer que esteja desatualizado, nem que esteja em dia": {
    es: "No quiere decir que esté desactualizado, ni que esté al día",
  },
  "quer dizer que eu não sei.": { es: "quiere decir que yo no sé." },
  "Vou tentar de novo sozinho a cada poucos minutos. Se continuar assim, quem tem acesso ao servidor pode conferir na hora com:": {
    es: "Voy a intentarlo de nuevo solo cada pocos minutos. Si sigue así, quien tenga acceso al servidor puede confirmarlo al instante con:",
  },
  "Você está na versão": { es: "Estás en la versión" },
  "É a mais recente. Não há nada a fazer.": { es: "Es la más reciente. No hay nada que hacer." },
  "Ainda não há nenhuma versão publicada": { es: "Todavía no hay ninguna versión publicada" },
  "Este projeto ainda não tem nenhuma versão publicada para comparar com a sua instalação — normal em um fork novo ou recém-criado a partir do código-fonte.": {
    es: "Este proyecto todavía no tiene ninguna versión publicada para comparar con tu instalación — normal en un fork nuevo o recién creado a partir del código fuente.",
  },
  "Não há nada a atualizar agora": { es: "No hay nada que actualizar ahora" },
  "e isso não é um problema.": { es: "y eso no es un problema." },
  "Quando sair a primeira versão publicada, ela aparece aqui sozinha. Quem tem acesso ao servidor pode conferir a qualquer momento com o comando abaixo — ele não muda nada sem avisar:": {
    es: "Cuando salga la primera versión publicada, aparece aquí sola. Quien tenga acceso al servidor puede confirmarlo en cualquier momento con el comando de abajo — no cambia nada sin avisar:",
  },
  "Você está à frente da versão publicada": { es: "Estás por delante de la versión publicada" },
  "Seu sistema roda uma versão mais nova do que a última publicada, então": {
    es: "Tu sistema corre una versión más nueva que la última publicada, entonces",
  },
  "não há nada a atualizar": { es: "no hay nada que actualizar" },
  "É assim mesmo quando a instalação acompanha o desenvolvimento, e nada aqui está errado por causa disso — a marca da sua versão é": {
    es: "Es así cuando la instalación acompaña el desarrollo, y nada aquí está mal por eso — la marca de tu versión es",
  },
  "Quando sair uma versão publicada mais nova que a sua, ela aparece aqui sozinha. Quem tem acesso ao servidor pode conferir a qualquer momento com o comando abaixo — ele não muda nada sem avisar:": {
    es: "Cuando salga una versión publicada más nueva que la tuya, aparece aquí sola. Quien tenga acceso al servidor puede confirmarlo en cualquier momento con el comando de abajo — no cambia nada sin avisar:",
  },
  "Sua instalação está numa versão de desenvolvimento. Atualizar vai levá-la para a versão publicada": {
    es: "Tu instalación está en una versión de desarrollo. Actualizar la llevará a la versión publicada",
  },
  "Requer atenção": { es: "Requiere atención" },
  "O que muda": { es: "Qué cambia" },
  "Iniciando…": { es: "Iniciando…" },
  "Atualizar agora": { es: "Actualizar ahora" },
  "A atualização é feita pela equipe que cuida do servidor.": { es: "La actualización la hace el equipo que cuida el servidor." },
  "O sistema sai do ar por cerca de 2 minutos e volta sozinho. Faço uma cópia de segurança dos seus dados antes.": {
    es: "El sistema se apaga por cerca de 2 minutos y vuelve solo. Hago una copia de seguridad de tus datos antes.",
  },
  "Detalhes técnicos (útil se for pedir ajuda)": {
    es: "Detalles técnicos (útil si vas a pedir ayuda)",
  },
  "Atualização do sistema": { es: "Actualización del sistema" },
  "Guardando uma cópia de segurança dos seus dados": {
    es: "Guardando una copia de seguridad de tus datos",
  },
  "Baixando a versão nova": { es: "Descargando la versión nueva" },
  "Atualizando o banco de dados": { es: "Actualizando la base de datos" },
  "Reiniciando o sistema": { es: "Reiniciando el sistema" },
  "Reiniciando…": { es: "Reiniciando…" },
  "O sistema está voltando. Esta página se atualiza sozinha em alguns instantes.": {
    es: "El sistema está volviendo. Esta página se actualiza sola en unos instantes.",
  },
  Copiado: { es: "Copiado" },
  // ─── Configurações: Billing ───
  "Planos, faturas e cobrança.": { es: "Planes, facturas y cobros." },
  "Em breve — Fase 2": { es: "Próximamente — Fase 2" },
  "Billing entra na Fase 2 do roadmap.": { es: "Billing entra en la Fase 2 del roadmap." },
  "Para questões de pagamento, contate": { es: "Para temas de pago, contacta a" },
  "Para questões de pagamento, fale com quem administra este sistema.": {
    es: "Para temas de pago, habla con quien administra este sistema.",
  },
  // ─── Configurações: Marca da organização ───
  "você definiu aqui": { es: "tú lo definiste aquí" },
  "é o padrão do sistema": { es: "es el predeterminado del sistema" },
  "veio de quem instalou o sistema": { es: "vino de quien instaló el sistema" },
  "Como sua empresa aparece": { es: "Cómo aparece tu empresa" },
  "Nome da sua empresa": { es: "Nombre de tu empresa" },
  "Aparece no menu lateral, para quem trabalha aqui. Deixe em branco para usar": {
    es: "Aparece en el menú lateral, para quien trabaja aquí. Déjalo en blanco para usar",
  },
  "Cor da sua marca": { es: "Color de tu marca" },
  "Cor do menu lateral": { es: "Color del menú lateral" },
  "Escolher a cor do menu visualmente": { es: "Elegir el color del menú visualmente" },
  "Usar a cor da marca": { es: "Usar el color de la marca" },
  "Modo claro": { es: "Modo claro" },
  "Modo escuro": { es: "Modo oscuro" },
  "Deixe em branco para manter o menu padrão.": {
    es: "Déjalo en blanco para mantener el menú predeterminado.",
  },
  "Escurecemos um pouco para o texto do menu continuar legível.": {
    es: "Lo oscurecimos un poco para que el texto del menú siga siendo legible.",
  },
  "Deixe em branco para voltar à cor que o sistema já usa.": {
    es: "Déjalo en blanco para volver al color que el sistema ya usa.",
  },
  "Considerando o que está nos campos acima.": {
    es: "Considerando lo que está en los campos de arriba.",
  },
  "Do jeito que está, esta cor não chegaria à tela: o sistema continuaria com a cor que já usa.": {
    es: "Tal como está, este color no llegaría a la pantalla: el sistema seguiría con el color que ya usa.",
  },
  "O que isto ainda não muda": { es: "Lo que esto todavía no cambia" },
  "O título da aba do navegador continua com o nome do sistema, e não com o da sua empresa.": {
    es: "El título de la pestaña del navegador sigue con el nombre del sistema, y no con el de tu empresa.",
  },
  "A tela de entrada é sempre a do sistema: quando alguém digita a senha, ainda não dá para saber de qual empresa ele é.": {
    es: "La pantalla de entrada siempre es la del sistema: cuando alguien escribe la contraseña, todavía no se puede saber de qué empresa es.",
  },
  "Os e-mails que este sistema envia (convite de time, pedidos de LGPD) já saem com o nome da sua empresa.": {
    es: "Los correos que este sistema envía (invitación de equipo, solicitudes de LGPD) ya salen con el nombre de tu empresa.",
  },
  "O aplicativo de verificação em duas etapas continua registrando o nome do sistema: o cadastro acontece antes de saber de qual empresa a pessoa é.": {
    es: "La app de verificación en dos pasos sigue registrando el nombre del sistema: el registro ocurre antes de saber de qué empresa es la persona.",
  },
  "O logo que você subir aqui aparece no menu lateral, para quem trabalha nesta empresa. A tela de entrada continua com o logo de quem instalou o sistema: ali ainda não dá para saber de qual empresa a pessoa é.": {
    es: "El logo que subas aquí aparece en el menú lateral, para quien trabaja en esta empresa. La pantalla de entrada sigue con el logo de quien instaló el sistema: ahí todavía no se puede saber de qué empresa es la persona.",
  },
  "O nome e a cor que a sua empresa mostra para quem trabalha aqui dentro.": {
    es: "El nombre y el color que tu empresa muestra para quien trabaja aquí dentro.",
  },
  // ─── Configurações: Notificações ───
  "Escolha como ser avisado. As escolhas valem só neste aparelho e neste navegador.": {
    es: "Elige cómo recibir los avisos. Las elecciones valen solo en este dispositivo y en este navegador.",
  },
  "Na tela": { es: "En pantalla" },
  "na tela": { es: "en pantalla" },
  "Notificação": { es: "Notificación" },
  "notificação": { es: "notificación" },
  "Na Central de avisos": { es: "En la Central de avisos" },
  "Preferências de notificação em breve. Por enquanto, alertas críticos são enviados por email.": {
    es: "Preferencias de notificación próximamente. Por ahora, las alertas críticas se envían por correo.",
  },
  "Nova mensagem": { es: "Mensaje nuevo" },
  "Lead atribuído a você": { es: "Lead asignado a ti" },
  "Lead ganho": { es: "Lead ganado" },
  "Lead perdido": { es: "Lead perdido" },
  "Você foi mencionado": { es: "Te mencionaron" },
  "Este navegador não recebe avisos. No iPhone, adicione o site à Tela de Início (Compartilhar › Adicionar à Tela de Início) e abra por lá. Precisa do iOS 16.4 ou mais novo.": {
    es: "Este navegador no recibe avisos. En el iPhone, agregue el sitio a la pantalla de inicio (Compartir › Agregar a inicio) y ábralo desde allí. Necesita iOS 16.4 o más reciente.",
  },
  Email: { es: "Correo" },
  "In-app": { es: "En la app" },
  Push: { es: "Push" },
  // ─── Configurações: Segurança ───
  "Gerar novos códigos invalida TODOS os atuais. Tem certeza?": {
    es: "Generar nuevos códigos invalida TODOS los actuales. ¿Estás seguro?",
  },
  "Novos códigos gerados.": { es: "Nuevos códigos generados." },
  "Erro:": { es: "Error:" },
  "Sair de TODOS os dispositivos? Você precisará fazer login de novo.": {
    es: "¿Salir de TODOS los dispositivos? Vas a tener que iniciar sesión de nuevo.",
  },
  "Verificação em duas etapas": { es: "Verificación en dos pasos" },
  "Além da senha, o sistema pede um código de 6 dígitos que só existe no seu celular. É a proteção que segura uma senha vazada.": {
    es: "Además de la contraseña, el sistema pide un código de 6 dígitos que solo existe en tu celular. Es la protección que frena una contraseña filtrada.",
  },
  Ativada: { es: "Activada" },
  Desativada: { es: "Desactivada" },
  "Ela é obrigatória para administradores desta empresa, então não dá para desligar aqui. Um administrador pode mudar essa regra abaixo.": {
    es: "Es obligatoria para los administradores de esta empresa, así que no se puede desactivar aquí. Un administrador puede cambiar esta regla abajo.",
  },
  "Desligar a verificação em duas etapas desta conta?": {
    es: "¿Desactivar la verificación en dos pasos de esta cuenta?",
  },
  "Verificação desligada.": { es: "Verificación desactivada." },

  // ─── app/actions/auth/politicaDeMfa.ts (erros do painel de Segurança/MFA) ───
  "Sua sessão expirou. Entre de novo.": { es: "Tu sesión expiró. Entra de nuevo." },
  "Nenhuma empresa ativa.": { es: "Ninguna empresa activa." },
  "Só um administrador pode mudar essa regra.": {
    es: "Solo un administrador puede cambiar esta regla.",
  },
  "Não consegui ler a configuração agora.": { es: "No pude leer la configuración ahora." },
  "Não consegui salvar essa mudança agora.": { es: "No pude guardar ese cambio ahora." },
  "A verificação em duas etapas é obrigatória para administradores desta empresa. Desligue a regra antes.":
    {
      es: "La verificación en dos pasos es obligatoria para administradores de esta empresa. Desactiva la regla antes.",
    },
  "Entre de novo e informe o código de 6 dígitos antes de desligar a verificação.": {
    es: "Entra de nuevo e ingresa el código de 6 dígitos antes de desactivar la verificación.",
  },
  "Não consegui remover a verificação agora.": { es: "No pude quitar la verificación ahora." },
  Ativar: { es: "Activar" },
  "Exigir de quem administra": { es: "Exigir a quien administra" },
  "Agora os administradores precisam da verificação.": {
    es: "Ahora los administradores necesitan la verificación.",
  },
  "A verificação deixou de ser obrigatória.": { es: "La verificación dejó de ser obligatoria." },
  "Todo administrador desta empresa precisa configurar a verificação em duas etapas.": {
    es: "Todo administrador de esta empresa necesita configurar la verificación en dos pasos.",
  },
  "Quando ligado, quem administra vê uma tela pedindo a configuração antes de usar o sistema. Ligue se a sua equipe mexe com dados de clientes — é a diferença entre uma senha vazada virar um susto ou virar um vazamento.": {
    es: "Cuando está activado, quien administra ve una pantalla pidiendo la configuración antes de usar el sistema. Actívalo si tu equipo maneja datos de clientes — es la diferencia entre que una contraseña filtrada sea un susto o una filtración.",
  },
  "Códigos de recuperação": { es: "Códigos de recuperación" },
  "Use se perder acesso ao autenticador. Cada código é de uso único.": {
    es: "Úsalos si pierdes acceso al autenticador. Cada código es de un solo uso.",
  },
  "Gerando…": { es: "Generando…" },
  "Regenerar códigos de recuperação": { es: "Regenerar códigos de recuperación" },
  "Habilite MFA antes de gerar códigos.": { es: "Habilita MFA antes de generar códigos." },
  "Sessões ativas": { es: "Sesiones activas" },

  // ── Chamada de voz pelo WhatsApp (spec 18) ──────────────────────────────
  // O aviso de risco é a peça mais importante desta tela, e traduzi-lo pela
  // metade seria pior que não traduzir: quem lê espanhol veria o botão em
  // espanhol e o RISCO em português — a parte que precisa ser entendida.
  "Chamada de voz pelo WhatsApp": { es: "Llamadas de voz por WhatsApp" },
  "Ligada. Sua equipe pode ligar e receber chamadas pelo número conectado.": {
    es: "Activada. Tu equipo puede llamar y recibir llamadas por el número conectado.",
  },
  "Desligada. Ninguém consegue ligar nem receber chamadas por aqui.": {
    es: "Desactivada. Nadie puede llamar ni recibir llamadas por aquí.",
  },
  "A chamada de voz está desligada nesta empresa.": {
    es: "La llamada de voz está desactivada en esta empresa.",
  },
  "Conectar o aparelho exige ligá-la antes, em Configurações › Segurança — é lá que está o aviso sobre o risco de o WhatsApp bloquear a conta, e quem liga precisa ter lido.":
    {
      es: "Conectar el dispositivo exige activarla antes, en Configuración › Seguridad — allí está el aviso sobre el riesgo de que WhatsApp bloquee la cuenta, y quien la activa tiene que haberlo leído.",
    },
  "Leia antes de ligar": { es: "Lee antes de activar" },
  "Para fazer chamadas, o sistema precisa conectar um segundo aparelho ao mesmo número de WhatsApp que você já usa para atender. Essa conexão não é feita pelo caminho oficial do WhatsApp.":
    {
      es: "Para hacer llamadas, el sistema necesita conectar un segundo dispositivo al mismo número de WhatsApp que ya usas para atender. Esa conexión no se hace por la vía oficial de WhatsApp.",
    },
  "O WhatsApp pode entender isso como uso indevido e bloquear a CONTA — não só a chamada. Se isso acontecer, você perde também as mensagens desse número, e recuperar depende do WhatsApp, não de nós.":
    {
      es: "WhatsApp puede considerarlo un uso indebido y bloquear la CUENTA, no solo la llamada. Si eso ocurre, también pierdes los mensajes de ese número, y recuperarlo depende de WhatsApp, no de nosotros.",
    },
  "Ligue apenas se a chamada de voz valer esse risco para o seu negócio. Você pode desligar a qualquer momento aqui mesmo — e o aparelho é desconectado na hora.":
    {
      es: "Actívala solo si las llamadas de voz valen ese riesgo para tu negocio. Puedes desactivarla en cualquier momento aquí mismo, y el dispositivo se desconecta al instante.",
    },
  "Este servidor não tem a chamada de voz instalada. Quem cuida da instalação precisa ligá-la antes — depois esta opção fica disponível aqui.":
    {
      es: "Este servidor no tiene las llamadas de voz instaladas. Quien administra la instalación debe activarlas antes; después esta opción aparece aquí.",
    },
  "Só quem é administrador desta empresa pode mudar isto.": {
    es: "Solo quien es administrador de esta empresa puede cambiar esto.",
  },
  "Risco aceito em": { es: "Riesgo aceptado el" },
  "Não consegui verificar se a chamada de voz está ligada nesta empresa. Recarregue a página; se continuar, avise quem cuida da instalação.":
    {
      es: "No pude verificar si las llamadas de voz están activadas en esta empresa. Recarga la página; si continúa, avisa a quien administra la instalación.",
    },
  "Desligar e desconectar o aparelho": { es: "Desactivar y desconectar el dispositivo" },
  "Desligando…": { es: "Desactivando…" },
  "Eu li o aviso acima e aceito o risco de o WhatsApp bloquear esta conta.": {
    es: "He leído el aviso anterior y acepto el riesgo de que WhatsApp bloquee esta cuenta.",
  },
  "Ligar chamada de voz": { es: "Activar llamadas de voz" },
  "Ligando…": { es: "Activando…" },
  // Mensagens que as rotas de voz devolvem traduzidas (`traduzir(..., idioma)`).
  "Chamada de voz ligada.": { es: "Llamadas de voz activadas." },
  "Chamada de voz desligada.": { es: "Llamadas de voz desactivadas." },
  "O número de voz está sem conexão com o WhatsApp neste momento. Aguarde alguns segundos e tente de novo; se continuar, um administrador pode desligar e ligar de novo a chamada de voz em Configurações › Segurança (isso desconecta o aparelho) e parear de novo em Configurações › Conexões › Chamada de voz.":
    {
      es: "El número de voz está sin conexión con WhatsApp en este momento. Espera unos segundos y vuelve a intentarlo; si continúa, un administrador puede apagar y volver a encender la llamada de voz en Configuración › Seguridad (eso desconecta el dispositivo) y volver a vincularlo en Configuración › Conexiones › Llamada de voz.",
    },
  "Chamada de voz desligada e aparelho desconectado.": {
    es: "Llamadas de voz desactivadas y dispositivo desconectado.",
  },
  "Não foi possível salvar.": { es: "No se pudo guardar." },
  "Para ligar a chamada de voz é preciso aceitar o risco de vincular um segundo aparelho ao seu número.":
    {
      es: "Para activar las llamadas de voz hay que aceptar el riesgo de vincular un segundo dispositivo a tu número.",
    },
  "A chamada de voz não está disponível neste servidor. Quem administra a instalação precisa ligá-la antes.":
    {
      es: "Las llamadas de voz no están disponibles en este servidor. Quien administra la instalación debe activarlas antes.",
    },
  "A chamada de voz não está disponível neste servidor — sem ela o aparelho não pode ser desconectado.":
    {
      es: "Las llamadas de voz no están disponibles en este servidor; sin ellas el dispositivo no puede desconectarse.",
    },
  "Listagem de sessões — em breve. Por enquanto, deslogue todos os dispositivos:": {
    es: "Listado de sesiones — próximamente. Por ahora, cierra sesión en todos los dispositivos:",
  },
  "Saindo…": { es: "Saliendo…" },
  "Sair de todos os dispositivos": { es: "Salir de todos los dispositivos" },
  // ─── Entrada, sessão e casca do app (auditoria 17/11, lotes 4 e 5) ───
  "Sua sessão terminou. Entre de novo para voltar à tela onde estava.": {
    es: "Tu sesión terminó. Inicia sesión de nuevo para volver a la pantalla donde estabas.",
  },
  "Entrar com senha": { es: "Entrar con contraseña" },
  "Se você entra pelo EvaLink, use o botão acima.": { es: "Si entras con EvaLink, usa el botón de arriba." },
  "Confirme seu e-mail pelo link que enviamos antes de entrar.": {
    es: "Confirma tu correo con el enlace que te enviamos antes de entrar.",
  },
  "O servidor de login não respondeu. Tente de novo em instantes.": {
    es: "El servidor de inicio de sesión no respondió. Inténtalo de nuevo en unos instantes.",
  },
  "Este link não vale mais. Peça um novo em Esqueci minha senha.": {
    es: "Este enlace ya no es válido. Pide uno nuevo en Olvidé mi contraseña.",
  },
  "Abrir outra organização": { es: "Abrir otra organización" },
  "Não foi possível abrir esta organização. Seu acesso pode ter mudado.": {
    es: "No fue posible abrir esta organización. Tu acceso puede haber cambiado.",
  },
  "Entrou com outra conta? Sair": { es: "¿Entraste con otra cuenta? Salir" },
  "Nenhuma mensagem entra nem sai.": { es: "Ningún mensaje entra ni sale." },
  "A organização foi trocada em outra aba. Abrindo a mesma aqui…": {
    es: "La organización se cambió en otra pestaña. Abriendo la misma aquí…",
  },
  "Mostrar a barra de cima": { es: "Mostrar la barra superior" },
  "Esconder a barra de cima": { es: "Ocultar la barra superior" },
  // ─── fim do bloco da auditoria 17/11 ───
  "A verificação em duas etapas da sua conta, os códigos de recuperação e as sessões abertas.": {
    es: "La verificación en dos pasos de tu cuenta, los códigos de recuperación y las sesiones abiertas.",
  },
  // ─── Configurações: Funis (etapas + mapeamento do assistente) ───
  "Você ainda não tem nenhum funil. Enquanto for assim, o agente atende normalmente, mas não tem para onde levar o card de ninguém.": { es: "Todavía no tienes ningún embudo. Mientras sea así, el agente atiende normalmente, pero no tiene a dónde llevar la tarjeta de nadie." },
  "Criar em Funis": { es: "Crear en Embudos" },
  "Custom fields: JSON inválido. Esperado um array.": {
    es: "Custom fields: JSON inválido. Se esperaba un array.",
  },
  "atualizado.": { es: "actualizado." },
  "Vocabulário e campos": { es: "Vocabulario y campos" },
  "Motivos de perda (separados por vírgula)": { es: "Motivos de pérdida (separados por coma)" },
  "Ex:": { es: "Ej:" },
  "Salvar vocabulário e campos": { es: "Guardar vocabulario y campos" },
  "As etapas que serviriam para este passo já estão sendo usadas por outros passos. Libere uma delas para poder escolhê-la aqui.": {
    es: "Las etapas que servirían para este paso ya están siendo usadas por otros pasos. Libera una de ellas para poder elegirla aquí.",
  },
  "Este funil não tem nenhuma etapa marcada como fechamento, então não há para onde levar o card quando a pessoa fecha. Marque uma etapa como «aqui o cliente fecha» em «Etapas deste funil».": {
    es: "Este embudo no tiene ninguna etapa marcada como cierre, así que no hay adónde llevar la tarjeta cuando la persona cierra. Marca una etapa como «aquí el cliente cierra» en «Etapas de este embudo».",
  },
  "Este funil não tem nenhuma etapa marcada como perda, então não há para onde levar o card quando a pessoa desiste. Marque uma etapa como «aqui o cliente desiste» em «Etapas deste funil».": {
    es: "Este embudo no tiene ninguna etapa marcada como pérdida, así que no hay adónde llevar la tarjeta cuando la persona desiste. Marca una etapa como «aquí el cliente desiste» en «Etapas de este embudo».",
  },
  "Este funil só tem etapas de fechamento e de perda, então não há etapa comum para receber o card neste passo. Crie as etapas do meio do caminho em «Etapas deste funil».": {
    es: "Este embudo solo tiene etapas de cierre y de pérdida, así que no hay una etapa común para recibir la tarjeta en este paso. Crea las etapas intermedias en «Etapas de este embudo».",
  },
  "Sua sessão expirou. Entre de novo para salvar suas escolhas.": {
    es: "Tu sesión expiró. Vuelve a entrar para guardar tus elecciones.",
  },
  "Você não tem permissão para mudar a configuração deste funil.": {
    es: "No tienes permiso para cambiar la configuración de este embudo.",
  },
  "Não deu para salvar agora. Tente de novo em instantes.": {
    es: "No se pudo guardar ahora. Intenta de nuevo en instantes.",
  },
  "Não foi possível carregar as etapas deste funil agora. Recarregue a página.": {
    es: "No se pudieron cargar las etapas de este embudo ahora. Recarga la página.",
  },
  "Carregando as etapas deste funil…": { es: "Cargando las etapas de este embudo…" },
  "Escolhas salvas.": { es: "Elecciones guardadas." },
  "Para onde o card vai em cada passo": { es: "Adónde va la tarjeta en cada paso" },
  "Quando o agente avança no atendimento, o card do cliente pode andar sozinho no seu funil. Escolha para qual etapa ele vai em cada momento. Deixar em «não mover» é uma escolha válida — o card fica onde está e o agente segue trabalhando.": {
    es: "Cuando el agente avanza en la atención, la tarjeta del cliente puede moverse sola en tu embudo. Elige a qué etapa va en cada momento. Dejarlo en «no mover» es una elección válida — la tarjeta se queda donde está y el agente sigue trabajando.",
  },
  "Ir para as etapas do funil": { es: "Ir a las etapas del embudo" },
  "Etapa para": { es: "Etapa para" },
  "Não mover o card": { es: "No mover la tarjeta" },
  "As escolhas voltaram para o que está gravado agora — confira e escolha de novo.": {
    es: "Las elecciones volvieron a lo que está guardado ahora — revisa y elige de nuevo.",
  },
  "Salvar estas escolhas": { es: "Guardar estas elecciones" },
  negócio: { es: "negocio" },
  negócios: { es: "negocios" },
  "Etapa atualizada.": { es: "Etapa actualizada." },
  "Só uma etapa pode ser a de fechamento. Marcar esta desmarca": {
    es: "Solo una etapa puede ser la de cierre. Marcar esta desmarca",
  },
  "Só uma etapa pode ser a de perda. Marcar esta desmarca": {
    es: "Solo una etapa puede ser la de pérdida. Marcar esta desmarca",
  },
  "saiu do quadro.": { es: "salió del tablero." },
  "entrou no fim do funil.": { es: "entró al final del embudo." },
  "Etapas deste funil": { es: "Etapas de este embudo" },
  "Estas são as colunas do seu quadro, na ordem em que o cliente avança. Você pode renomear, criar, reordenar e arquivar.": {
    es: "Estas son las columnas de tu tablero, en el orden en que el cliente avanza. Puedes renombrar, crear, reordenar y archivar.",
  },
  "Duas colunas têm papel especial: a": { es: "Dos columnas tienen un rol especial: la" },
  "de fechamento": { es: "de cierre" },
  "é onde o negócio vira venda, e a": { es: "es donde el negocio se convierte en venta, y la" },
  "de perda": { es: "de pérdida" },
  "é onde ele se perde. Cada funil precisa de uma de cada — por isso a marcação se muda de lugar, não se apaga.": {
    es: "es donde se pierde. Cada embudo necesita una de cada — por eso la marca se cambia de lugar, no se borra.",
  },
  Mover: { es: "Mover" },
  "uma coluna para trás": { es: "una columna hacia atrás" },
  "uma coluna para frente": { es: "una columna hacia adelante" },
  "no funil": { es: "en el embudo" },
  "O assistente usa esta etapa para": { es: "El asistente usa esta etapa para" },
  "Mudar isso": { es: "Cambiar esto" },
  "Marcar mesmo assim": { es: "Marcar de todas formas" },
  "A coluna sai do quadro e para de receber negócios novos. Nada é apagado — o histórico de quem passou por ela continua guardado —, mas": {
    es: "La columna sale del tablero y deja de recibir negocios nuevos. Nada se borra — el historial de quien pasó por ella sigue guardado —, pero",
  },
  "não dá para trazer a coluna de volta por aqui": {
    es: "no se puede traer la columna de vuelta por aquí",
  },
  "está nesta etapa e não há outra coluna em aberto para recebê-lo.": {
    es: "está en esta etapa y no hay otra columna abierta para recibirlo.",
  },
  "estão nesta etapa e não há outra coluna em aberto para recebê-los.": {
    es: "están en esta etapa y no hay otra columna abierta para recibirlos.",
  },
  "Crie uma etapa antes de arquivar": { es: "Crea una etapa antes de archivar" },
  "está nesta etapa. Para onde ele vai?": { es: "está en esta etapa. ¿Adónde va?" },
  "estão nesta etapa. Para onde eles vão?": { es: "están en esta etapa. ¿Adónde van?" },
  "Para onde vão os negócios de": { es: "Adónde van los negocios de" },
  "Esta etapa é a que o assistente usa para": { es: "Esta es la etapa que el asistente usa para" },
  "Arquivando, ele para de mover o card nesse passo até você escolher outra etapa em": {
    es: "Al archivar, deja de mover la tarjeta en ese paso hasta que elijas otra etapa en",
  },
  "Mover os negócios e arquivar": { es: "Mover los negocios y archivar" },
  "Ir para o mapeamento do assistente": { es: "Ir al mapeo del asistente" },
  "Acrescentar etapa ao fim": { es: "Agregar etapa al final" },
  "Nome da nova coluna": { es: "Nombre de la nueva columna" },
  "Nome da nova etapa": { es: "Nombre de la nueva etapa" },
  "Nome da etapa": { es: "Nombre de la etapa" },
  "Para onde o agente leva o card em cada passo do atendimento": {
    es: "Adónde lleva el agente la tarjeta en cada paso de la atención",
  },
  ", vocabulário, custom fields e motivos de perda": {
    es: ", vocabulario, custom fields y motivos de pérdida",
  },
  "Nada especial": { es: "Nada especial" },
  "Aqui o cliente fecha": { es: "Aquí el cliente cierra" },
  "Aqui o cliente desiste": { es: "Aquí el cliente desiste" },
  "Nome da coluna (clique para renomear)": {
    es: "Nombre de la columna (haz clic para renombrar)",
  },
  Ordem: { es: "Orden" },
  "O que acontece nesta coluna": { es: "Qué pasa en esta columna" },
  "Esfria em (horas)": { es: "Se enfría en (horas)" },
  "Horas até esfriar em": { es: "Horas hasta enfriarse en" },
  padrão: { es: "predeterminado" },
  "a pessoa acabou de chamar e ninguém respondeu ainda": {
    es: "la persona acaba de escribir y todavía nadie respondió",
  },
  "o agente já respondeu pela primeira vez": { es: "el agente ya respondió por primera vez" },
  "o agente está entendendo o que a pessoa precisa": {
    es: "el agente está entendiendo qué necesita la persona",
  },
  "o agente já entendeu a necessidade": { es: "el agente ya entendió la necesidad" },
  "conversa de preço, proposta ou agendamento": { es: "conversación de precio, propuesta o turno" },
  "a pessoa fechou": { es: "la persona cerró" },
  "a pessoa desistiu ou parou de responder": { es: "la persona desistió o dejó de responder" },
  "Novo lead": { es: "Lead nuevo" },
  "Primeiro contato": { es: "Primer contacto" },
  "Em qualificação": { es: "En calificación" },
  Qualificado: { es: "Calificado" },
  "Em negociação": { es: "En negociación" },
  Ganho: { es: "Ganado" },
  Perdido: { es: "Perdido" },
  // ─── Achados: chamadas com aspas simples (ponto cego do checker por regex) ───
  "O relatório de LGPD entregue ao cliente traz a RAZÃO SOCIAL da sua empresa, e não o nome aqui de cima — é ela que responde legalmente pelos dados. Confira o campo \"Razão social\" em Configurações › Organização.": {
    es: "El informe de LGPD entregado al cliente trae la RAZÓN SOCIAL de tu empresa, y no el nombre de aquí arriba — es ella la que responde legalmente por los datos. Revisa el campo \"Razón social\" en Configuración › Organización.",
  },
  "Use a ação \"Webhooks\" → POST, apontando para o endereço acima.": {
    es: "Usa la acción \"Webhooks\" → POST, apuntando a la dirección de arriba.",
  },
  // ─── Gaps reais achados na varredura completa do codebase (áreas ai/admin já fechadas) ───
  Incidentes: { es: "Incidentes" },
  "Último acesso": { es: "Último acceso" },
  "Este follow-up ainda não deu nenhum passo.": {
    es: "Este seguimiento todavía no dio ningún paso.",
  },
  "Mostrando os primeiros passos — este follow-up tem histórico maior que o desta tela.": {
    es: "Mostrando los primeros pasos — este seguimiento tiene un historial más grande que el de esta pantalla.",
  },
  "Carregando o follow-up…": { es: "Cargando el seguimiento…" },
  "Não consegui carregar este follow-up. Recarregue a página; se persistir, ele pode ter sido removido.": {
    es: "No pude cargar este seguimiento. Recarga la página; si persiste, puede haber sido eliminado.",
  },
  "Voltar para a fila": { es: "Volver a la cola" },
  Fluxo: { es: "Flujo" },
  Adiar: { es: "Posponer" },
  "Ex.: Roteador de vendas": { es: "Ej.: Enrutador de ventas" },
  Perfil: { es: "Perfil" },
  CNPJ: { es: "CNPJ" },
  "Cole o endereço acima no campo \"Action\" (ou \"URL de envio\") do seu formulário.": {
    es: "Pega la dirección de arriba en el campo \"Action\" (o \"URL de envío\") de tu formulario.",
  },
  Descartar: { es: "Descartar" },
  Você: { es: "Tú" },
  Cliente: { es: "Cliente" },
  "(sem texto)": { es: "(sin texto)" },
  "Cancelar resposta": { es: "Cancelar respuesta" },
  // ─── Saúde do canal (bolinha da sidebar + estado do canal) ───
  "Todas as conexões ativas": { es: "Todas las conexiones activas" },
  "Conectando…": { es: "Conectando…" },
  "Uma conexão caiu": { es: "Una conexión se cayó" },
  "Nenhuma conexão": { es: "Ninguna conexión" },
  "Não foi possível verificar as conexões": { es: "No se pudieron verificar las conexiones" },
  "Escaneie o QR": { es: "Escanea el QR" },
  Parado: { es: "Detenido" },
  Caiu: { es: "Se cayó" },
  "Situação desconhecida": { es: "Situación desconocida" },
  "Número sem nome": { es: "Número sin nombre" },
  Etapa: { es: "Etapa" },
  "Escolha o número": { es: "Elige el número" },
  Mensagem: { es: "Mensaje" },
  "Escolha o agente": { es: "Elige el agente" },
  "E-mail": { es: "Correo" },
  Quem: { es: "Quién" },
  "ação": { es: "acción" },
  "ações": { es: "acciones" },
  Ligar: { es: "Activar" },
  "Seu nome": { es: "Tu nombre" },
  "Selecione uma conversa para visualizar": {
    es: "Selecciona una conversación para visualizar",
  },
  "Modo somente-leitura. Use “Impersonate” para responder como atendente do tenant.": {
    es: "Modo de solo lectura. Usa “Impersonate” para responder como agente del tenant.",
  },
  "Sem nome": { es: "Sin nombre" },
  "Buscar mensagem...": { es: "Buscar mensaje..." },
  "Falha ao carregar conversas.": { es: "No se pudieron cargar las conversaciones." },
  "Nenhuma conversa encontrada.": { es: "No se encontró ninguna conversación." },
  "Falha ao carregar conversa.": { es: "No se pudo cargar la conversación." },
  "Sem mensagens nesta conversa.": { es: "No hay mensajes en esta conversación." },
  "Modo somente-leitura.": { es: "Modo de solo lectura." },
  "Use “Impersonate” (em breve, S-11.07) para responder.": {
    es: "Usa “Impersonate” (próximamente, S-11.07) para responder.",
  },
  "Contato anonimizado": { es: "Contacto anonimizado" },
  "Sem contato vinculado.": { es: "Sin contacto vinculado." },
  "Abrir tenant": { es: "Abrir tenant" },
  "Sem organização vinculada.": { es: "Sin organización vinculada." },
  "Status:": { es: "Estado:" },
  Carregando: { es: "Cargando" },
  Admin: { es: "Administrador" },
  Manager: { es: "Gerente" },
  Viewer: { es: "Visualizador" },

  // ─── Inbox (lado tenant): lista, filtros, cabeçalho da conversa ───
  Aguardando: { es: "Esperando" },
  "Erro ao carregar conversas.": { es: "Error al cargar las conversaciones." },
  "Tentar novamente": { es: "Intentar de nuevo" },
  "Buscar conversas": { es: "Buscar conversaciones" },
  "Filtrar por número de WhatsApp": { es: "Filtrar por número de WhatsApp" },
  "Filtrar por tag": { es: "Filtrar por etiqueta" },
  "O número de WhatsApp escolhido não existe nesta organização. Recarregue a página e escolha de novo.": {
    es: "El número de WhatsApp elegido no existe en esta organización. Recarga la página y elige de nuevo.",
  },
  "Filtrar por atendente": { es: "Filtrar por agente" },
  "Atendente removido": { es: "Agente eliminado" },
  Anonimizado: { es: "Anonimizado" },
  "Entrou por": { es: "Entró por" },
  "Posição": { es: "Posición" },
  "na fila": { es: "en la cola" },
  "Última mensagem do cliente": { es: "Último mensaje del cliente" },
  "Desde quando o cliente espera resposta": { es: "Desde cuándo el cliente espera respuesta" },
  Arquivada: { es: "Archivada" },
  "Aguardando o cliente": { es: "Esperando al cliente" },

  // ─── Inbox: painel lateral CRM (demandas, leads, pedidos, atividade) ───
  "Nenhuma demanda aberta.": { es: "No hay demandas abiertas." },
  "Demandas abertas": { es: "Demandas abiertas" },
  "Leads recentes": { es: "Leads recientes" },
  "O que acontece a seguir?": { es: "¿Qué pasa a continuación?" },
  "Próximo passo desta demanda": { es: "Próximo paso de esta demanda" },
  "Não consegui salvar o próximo passo. Tente de novo.": {
    es: "No pude guardar el próximo paso. Intenta de nuevo.",
  },
  "Nenhum funil configurado nesta organização.": {
    es: "No hay ningún embudo configurado en esta organización.",
  },
  "Não consegui ler estes dados.": { es: "No pude leer estos datos." },
  "A última leitura deste contato falhou. Os dados abaixo são da leitura anterior.": {
    es: "La última lectura de este contacto falló. Los datos de abajo son de la lectura anterior.",
  },
  "Selecione uma conversa para ver detalhes do contato.": {
    es: "Selecciona una conversación para ver los detalles del contacto.",
  },

  // ─── Inbox: layout, cabeçalho de conversa e thread ───
  "Conversa não encontrada ou fora do seu acesso.": {
    es: "Conversación no encontrada o fuera de tu acceso.",
  },
  "Selecione uma conversa": { es: "Selecciona una conversación" },
  "Ou navegue com J e K": { es: "O navega con J y K" },
  "Ajustar largura da lista de conversas": { es: "Ajustar ancho de la lista de conversaciones" },
  "Ajustar largura da ficha do contato": { es: "Ajustar ancho de la ficha del contacto" },
  "Arraste para ajustar a largura": { es: "Arrastra para ajustar el ancho" },
  Ficha: { es: "Ficha" },
  "Ficha do contato": { es: "Ficha del contacto" },
  Hoje: { es: "Hoy" },
  Ontem: { es: "Ayer" },
  "Erro ao carregar mensagens.": { es: "Error al cargar los mensajes." },
  "Nenhuma mensagem nesta conversa.": { es: "No hay mensajes en esta conversación." },
  "Carregar mais antigas": { es: "Cargar más antiguas" },
  Lida: { es: "Leído" },
  Entregue: { es: "Entregado" },
  Enviada: { es: "Enviado" },
  "Responder a esta mensagem": { es: "Responder a este mensaje" },
  "Esta mensagem foi apagada": { es: "Este mensaje fue eliminado" },
  "Mídia removida da biblioteca": { es: "Medio eliminado de la biblioteca" },
  editada: { es: "editado" },
  "O autor editou esta mensagem": { es: "El autor editó este mensaje" },
  "Erro desconhecido": { es: "Error desconocido" },
  "Você passa a responder esta conversa e o atendimento automático para aqui.": {
    es: "Pasas a responder esta conversación y la atención automática se detiene aquí.",
  },
  "Religa o atendimento automático para este cliente — vale para todas as conversas dele.": {
    es: "Reactiva la atención automática para este cliente — vale para todas sus conversaciones.",
  },
  "Devolve esta conversa ao atendimento automático.": {
    es: "Devuelve esta conversación a la atención automática.",
  },
  "Devolvendo...": { es: "Devolviendo..." },
  "O atendimento automático para nesta conversa. O dono não muda.": {
    es: "La atención automática se detiene en esta conversación. El dueño no cambia.",
  },
  "Pausando...": { es: "Pausando..." },
  "Fechar esta conversa?": { es: "¿Cerrar esta conversación?" },
  "Arquivar esta conversa?": { es: "¿Archivar esta conversación?" },
  "Arquivar encerra este atendimento e guarda a conversa no histórico. Se o cliente escrever de novo, ela volta.": {
    es: "Archivar cierra esta atención y guarda la conversación en el historial. Si el cliente vuelve a escribir, la conversación regresa.",
  },
  "O atendimento termina. Se o paciente escrever de novo, a conversa volta para a fila, e o automático pode responder.": {
    es: "La atención termina. Si el paciente vuelve a escribir, la conversación vuelve a la fila, y el automático puede responder.",
  },
  "Excluir esta nota interna?": { es: "¿Eliminar esta nota interna?" },
  "Não dá para desfazer.": { es: "No se puede deshacer." },
  "Arquivando...": { es: "Archivando..." },
  Automático: { es: "Automático" },
  Alguém: { es: "Alguien" },
  "Nota interna · só o time vê": { es: "Nota interna · solo la ve el equipo" },
  "Excluir nota": { es: "Eliminar nota" },

  // ─── Inbox: transferir conversa / atalhos de teclado ───
  "Transferir conversa": { es: "Transferir conversación" },
  "A transferência é imediata: o atendente escolhido vira o responsável agora e a mudança fica registrada no histórico.": {
    es: "La transferencia es inmediata: el agente elegido se vuelve responsable ahora y el cambio queda registrado en el historial.",
  },
  "Transferir para": { es: "Transferir a" },
  "Carregando atendentes…": { es: "Cargando agentes…" },
  "Nenhum outro atendente disponível nesta organização.": {
    es: "No hay ningún otro agente disponible en esta organización.",
  },
  "Motivo (opcional)": { es: "Motivo (opcional)" },
  "Ex.: cliente pediu falar com o financeiro": { es: "Ej.: el cliente pidió hablar con finanzas" },
  "Transferindo…": { es: "Transfiriendo…" },
  Gestor: { es: "Gestor" },
  "Atalhos de teclado": { es: "Atajos de teclado" },
  "Focar resposta": { es: "Enfocar respuesta" },
  "Enviar a mensagem": { es: "Enviar el mensaje" },
  "Quebrar linha sem enviar": { es: "Salto de línea sin enviar" },
  "Assumir conversa": { es: "Asumir conversación" },
  "Fechar conversa": { es: "Cerrar conversación" },
  "Mostrar atalhos": { es: "Mostrar atajos" },

  // ─── Inbox: tags de contato/conversa ───
  "Sem etiquetas no contato.": { es: "Sin etiquetas en el contacto." },
  "Adicionar etiqueta ao contato": { es: "Agregar etiqueta al contacto" },
  "Etiquetas da conversa": { es: "Etiquetas de la conversación" },

  // ─── Inbox: janela de 24h fechada / seletor de modelo aprovado ───
  "Modelo enviado — a janela reabre quando o cliente responder.": {
    es: "Modelo enviado — la ventana se reabre cuando el cliente responda.",
  },
  "Não consegui enviar o modelo.": { es: "No pude enviar el modelo." },
  "Nenhum modelo aprovado ainda. Crie ou sincronize um em": { es: "Todavía no hay ningún modelo aprobado. Crea o sincroniza uno en" },
  "Nenhum modelo aprovado ainda. Crie um no Gerenciador do WhatsApp e sincronize em": {
    es: "Todavía no hay ningún modelo aprobado. Crea uno en el Administrador de WhatsApp y sincronízalo en",
  },
  "Configurações › Conexões › API Oficial (Meta) › Templates da Meta": { es: "Configuración › Conexiones › API Oficial (Meta) › Plantillas de Meta" },
  "Configurações › Conexões › Provedor parceiro › Modelos do parceiro": { es: "Configuración › Conexiones › Proveedor asociado › Plantillas del asociado" },
  "link da imagem": { es: "enlace de la imagen" },
  "Salvar este link no modelo": { es: "Guardar este enlace en el modelo" },
  "já há um link salvo": { es: "ya hay un enlace guardado" },
  "O modelo saiu, mas não consegui salvar o link nele.": {
    es: "El modelo se envió, pero no pude guardar el enlace en él.",
  },
  "link do vídeo": { es: "enlace del video" },
  "link do documento": { es: "enlace del documento" },
  "sufixo da URL": { es: "sufijo de la URL" },
  "código do cupom": { es: "código del cupón" },
  "A mídia do modelo entra por link público — a plataforma baixa o arquivo na hora do envio.": {
    es: "El archivo multimedia del modelo va por enlace público: la plataforma lo descarga en el momento del envío.",
  },
  "e envie quando a plataforma aprovar.": { es: "y envíalo cuando la plataforma lo apruebe." },
  "Modelo aprovado": { es: "Modelo aprobado" },
  "Este modelo pede": { es: "Este modelo pide" },
  "valor(es) e ainda não dá para preenchê-los aqui — envie por": {
    es: "valor(es) y todavía no se pueden completar aquí — envía por",
  },
  "ou escolha um modelo sem parâmetros.": { es: "o elige un modelo sin parámetros." },
  "O cliente nunca escreveu": { es: "El cliente nunca escribió" },
  "Janela fechada há": { es: "Ventana cerrada hace" },
  "só modelo": { es: "solo modelo" },
  "Passaram 24h desde a última mensagem do cliente. Só um modelo aprovado sai daqui — texto livre é recusado pela plataforma.": {
    es: "Pasaron 24h desde el último mensaje del cliente. Solo un modelo aprobado sale de aquí — el texto libre es rechazado por la plataforma.",
  },
  "Tempo restante para escrever texto livre. Depois disso, só modelo aprovado.": {
    es: "Tiempo restante para escribir texto libre. Después de eso, solo modelo aprobado.",
  },
  Janela: { es: "Ventana" },
  "Resposta da equipe até": { es: "Respuesta del equipo hasta" },
  "Passou de 24h: só a equipe responde, até 7 dias depois da última mensagem da pessoa.": {
    es: "Pasaron 24h: solo el equipo responde, hasta 7 días después del último mensaje de la persona.",
  },
  "Fora do prazo do Instagram": { es: "Fuera del plazo de Instagram" },
  "A Meta só deixa responder até 7 dias depois da última mensagem dessa pessoa. Responda pelo app do Instagram se ela escrever de novo.": {
    es: "Meta solo permite responder hasta 7 días después del último mensaje de esa persona. Responde por la app de Instagram si vuelve a escribir.",
  },
  "Essa pessoa ainda não escreveu para este perfil. A Meta só deixa responder depois que ela mandar uma mensagem.": {
    es: "Esta persona aún no escribió a este perfil. Meta solo permite responder después de que ella envíe un mensaje.",
  },
  "Lembrete às": { es: "Recordatorio a las" },
  "Vou lembrar às": { es: "Te recordaré a las" },
  "Cancelar lembrete": { es: "Cancelar recordatorio" },
  "Em 1 hora": { es: "En 1 hora" },
  "Em 3 horas": { es: "En 3 horas" },
  "Em 24 horas": { es: "En 24 horas" },

  // ─── Inbox: composer (anexos, áudio, contato, templates) ───
  Anexar: { es: "Adjuntar" },
  "Fotos e vídeos": { es: "Fotos y vídeos" },
  Fotos: { es: "Fotos" },
  Documento: { es: "Documento" },
  "Enviar anexo": { es: "Enviar adjunto" },
  "Legenda (opcional)": { es: "Descripción (opcional)" },
  Legenda: { es: "Descripción" },
  // Arquivo arrastado para a caixa (porte do original #3713).
  "Solte o arquivo para anexar": { es: "Suelta el archivo para adjuntarlo" },
  "Solte um arquivo por vez.": { es: "Suelta un archivo a la vez." },
  "Não consegui ler esse arquivo. Salve no computador e arraste de novo, ou use o +.": {
    es: "No pude leer ese archivo. Guárdalo en la computadora y arrástralo de nuevo, o usa el +.",
  },
  "Arquivo de áudio não vai na resposta. Grave pelo microfone ou anexe na nota interna.": {
    es: "El archivo de audio no va en la respuesta. Graba con el micrófono o adjúntalo en la nota interna.",
  },
  "Para: {nome}": { es: "Para: {nome}" },
  "Gravar áudio": { es: "Grabar audio" },
  "Cancelar gravação": { es: "Cancelar grabación" },
  "Enviar áudio": { es: "Enviar audio" },
  "Não consegui acessar o microfone. Verifique a permissão do navegador.": {
    es: "No pude acceder al micrófono. Verifica el permiso del navegador.",
  },
  "Enviar contato": { es: "Enviar contacto" },
  "Escolha alguém da base ou informe nome e telefone — como no WhatsApp.": {
    es: "Elige a alguien de la base o indica nombre y teléfono — como en WhatsApp.",
  },
  "Buscar por nome ou telefone…": { es: "Buscar por nombre o teléfono…" },
  "Nenhum contato encontrado na base.": { es: "No se encontró ningún contacto en la base." },
  "Nenhum contato com telefone na base.": { es: "No hay ningún contacto con teléfono en la base." },
  "Enviar número informado": { es: "Enviar número indicado" },
  "Ou informe um contato": { es: "O indica un contacto" },
  "Como aparece no cartão": { es: "Cómo aparece en la tarjeta" },
  "Sugerir resposta": { es: "Sugerir respuesta" },
  Emoji: { es: "Emoji" },
  "Templates de script": { es: "Plantillas de guion" },
  "Nenhum template. Crie em Configurações.": { es: "Ningún modelo. Crea uno en Configuración." },

  // ─── Inbox: mídia (áudio, imagem, figurinha, vídeo, documento) ───
  "Mídia indisponível": { es: "Contenido no disponible" },
  Áudio: { es: "Audio" },
  Imagem: { es: "Imagen" },
  Figurinha: { es: "Figurita" },
  Vídeo: { es: "Vídeo" },
  "Pausar áudio": { es: "Pausar audio" },
  "Reproduzir áudio": { es: "Reproducir audio" },
  "Progresso do áudio": { es: "Progreso del audio" },
  "Velocidade de reprodução": { es: "Velocidad de reproducción" },
  "Ampliar imagem": { es: "Ampliar imagen" },
  "Imagem recebida": { es: "Imagen recibida" },
  // Transcrição do áudio no balão: rótulo e estado de carregamento.
  Transcrição: { es: "Transcripción" },
  "Transcrevendo…": { es: "Transcribiendo…" },
  // Anexo da nota interna — "recebida" mentiria: quem anexou é o time.
  "Imagem da nota interna": { es: "Imagen de la nota interna" },
  Baixar: { es: "Descargar" },
  "Abrir conversa com este contato": { es: "Abrir conversación con este contacto" },
  "Não foi possível abrir a conversa.": { es: "No se pudo abrir la conversación." },
  "Enter salva a nota · Shift+Enter quebra linha": { es: "Enter guarda la nota · Shift+Enter salta de línea" },
  "Enter envia · Shift+Enter quebra linha": { es: "Enter envía · Shift+Enter salta de línea" },

  // ─── Inbox: aviso de retenção (before_send) ───
  "sem domingo": { es: "sin domingo" },
  "Fora da janela de envio": { es: "Fuera de la ventana de envío" },
  "A resposta fica agendada para a próxima abertura da janela, às": {
    es: "La respuesta queda programada para la próxima apertura de la ventana, a las",
  },
  "isso protege o número contra bloqueio do WhatsApp.": {
    es: "esto protege el número contra el bloqueo de WhatsApp.",
  },
  "Este número ainda está em aquecimento e o limite diário de envios dele foi atingido. Enviar além disso arriscaria bloqueio pelo WhatsApp — libera de novo amanhã, a partir das": {
    es: "Este número todavía está en calentamiento y se alcanzó su límite diario de envíos. Enviar más arriesgaría el bloqueo por WhatsApp — se libera de nuevo mañana, a partir de las",
  },
  "O limite diário de envios do número foi atingido — proteção contra bloqueio do WhatsApp. Libera de novo amanhã, a partir das": {
    es: "Se alcanzó el límite diario de envíos del número — protección contra el bloqueo de WhatsApp. Se libera de nuevo mañana, a partir de las",
  },
  "A mesma mensagem estava se repetindo em massa por este número. O envio foi segurado para variar o texto e não parecer robô para o WhatsApp.": {
    es: "El mismo mensaje se estaba repitiendo en masa por este número. El envío se retuvo para variar el texto y no parecer un robot para WhatsApp.",
  },
  "O contato pediu para não receber mensagens (opt-out). Nada será enviado a ele.": {
    es: "El contacto pidió no recibir mensajes (opt-out). No se le enviará nada.",
  },
  "Este contato foi anonimizado (LGPD) — é proibido enviar qualquer mensagem a ele.": {
    es: "Este contacto fue anonimizado (LGPD) — está prohibido enviarle cualquier mensaje.",
  },
  "Não há base legal (LGPD) para o primeiro contato de prospecção com este lead. O time precisa regularizar o cadastro antes de abordar.": {
    es: "No hay base legal (LGPD) para el primer contacto de prospección con este lead. El equipo necesita regularizar el registro antes de contactarlo.",
  },
  "A resposta prometia um preço ou condição fora da tabela aprovada. O assistente foi orientado a corrigir antes de enviar.": {
    es: "La respuesta prometía un precio o condición fuera de la tabla aprobada. Se orientó al asistente a corregir antes de enviar.",
  },
  "A resposta continha uma promessa não autorizada. O assistente foi orientado a reescrever antes de enviar.": {
    es: "La respuesta contenía una promesa no autorizada. Se orientó al asistente a reescribir antes de enviar.",
  },
  "A primeira mensagem a um contato novo precisa se apresentar como assistente virtual. O assistente foi orientado a corrigir antes de enviar.": {
    es: "El primer mensaje a un contacto nuevo debe presentarse como asistente virtual. Se orientó al asistente a corregir antes de enviar.",
  },
  "A resposta citava um horário que a agenda não devolveu. O assistente foi orientado a consultar a agenda antes de enviar.": {
    es: "La respuesta citaba un horario que la agenda no devolvió. Se orientó al asistente a consultar la agenda antes de enviar.",
  },
  "A resposta dizia que o horário estava agendado, mas nenhuma marcação foi gravada. O assistente foi orientado a corrigir antes de enviar.": {
    es: "La respuesta decía que el horario estaba agendado, pero no se registró ninguna cita. Se orientó al asistente a corregir antes de enviar.",
  },
  "Uma trava de segurança segurou esta resposta": { es: "Un bloqueo de seguridad retuvo esta respuesta" },
  "Ela não foi enviada ao contato.": { es: "No se le envió al contacto." },
  "Resposta segurada pela proteção do número": { es: "Respuesta retenida por la protección del número" },
  "Resposta bloqueada por conformidade": { es: "Respuesta bloqueada por cumplimiento" },
  "Resposta não enviada: a conversa está com a equipe": { es: "Respuesta no enviada: la conversación está con el equipo" },
  "O assistente não escreve enquanto a conversa está com a equipe. Para ele voltar a responder, use Devolver ao automático.": { es: "El asistente no escribe mientras la conversación está con el equipo. Para que vuelva a responder, usa Devolver al automático." },
  "Resposta retida para correção": { es: "Respuesta retenida para corrección" },

  // ─── Inbox: gaps achados na varredura completa (ambas as aspas) ───
  "Você não tem nenhuma organização ativa. Aceite um convite ou contate o admin.": {
    es: "No tienes ninguna organización activa. Acepta una invitación o contacta al admin.",
  },

  // ─── Recuperação do primeiro acesso (/get-started) ───
  "Você não tem nenhuma organização ativa. Configure sua organização ou aceite um convite.": {
    es: "No tienes ninguna organización activa. Configura tu organización o acepta una invitación.",
  },
  "Configurar minha organização": { es: "Configurar mi organización" },
  "Campos personalizados": { es: "Campos personalizados" },
  "Campos definidos no funil padrão da organização.": {
    es: "Campos definidos en el embudo predeterminado de la organización.",
  },
  "Configure sua organização": { es: "Configura tu organización" },
  "Sua conta foi confirmada, mas a organização inicial ainda não foi criada. Informe o nome da sua empresa para concluir o primeiro acesso e abrir o onboarding do CRM.": {
    es: "Tu cuenta fue confirmada, pero la organización inicial aún no fue creada. Indica el nombre de tu empresa para completar el primer acceso y abrir la configuración inicial del CRM.",
  },
  "Se você recebeu um convite, não crie uma organização nova. Use o link do convite ou peça ao administrador para reenviá-lo.": {
    es: "Si recibiste una invitación, no crees una organización nueva. Usa el enlace de la invitación o pide al administrador que la reenvíe.",
  },
  // "Nome da empresa" já existe no bloco do cadastro — a chave é a mesma frase.
  "Preparando seu ambiente…": { es: "Preparando tu entorno…" },
  "Continuar para o onboarding": { es: "Continuar a la configuración inicial" },
  "Informe um nome de empresa com 2 a 120 caracteres.": {
    es: "Indica un nombre de empresa de 2 a 120 caracteres.",
  },
  "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.": {
    es: "Demasiados intentos. Espera unos minutos antes de volver a intentarlo.",
  },
  "Esta conta tem um convite pendente ou inválido. Use o link do convite ou peça um novo ao administrador.": {
    es: "Esta cuenta tiene una invitación pendiente o inválida. Usa el enlace de la invitación o pide una nueva al administrador.",
  },
  "Não foi possível concluir a organização agora. Tente novamente ou contate o administrador da instalação.": {
    es: "No fue posible completar la organización ahora. Inténtalo de nuevo o contacta al administrador de la instalación.",
  },
  "Adicionar etiqueta à conversa": { es: "Agregar etiqueta a la conversación" },
  "O cliente ainda não escreveu — a janela de 24h nunca abriu. Só um modelo aprovado sai daqui.": {
    es: "El cliente todavía no escribió — la ventana de 24h nunca se abrió. Solo un modelo aprobado sale de aquí.",
  },
  "A janela de 24h fechou há": { es: "La ventana de 24h se cerró hace" },
  "Só um modelo aprovado sai daqui — texto livre é recusado pela plataforma.": {
    es: "Solo un modelo aprobado sale de aquí — el texto libre es rechazado por la plataforma.",
  },
  "Contato bloqueado — envio de mensagens desabilitado.": {
    es: "Contacto bloqueado — envío de mensajes deshabilitado.",
  },
  "Contato anonimizado — não é possível enviar mensagens.": {
    es: "Contacto anonimizado — no es posible enviar mensajes.",
  },
  "Responsável": { es: "Responsable" },
  "Filtrar por responsável": { es: "Filtrar por responsable" },

  // ─── Onboarding: welcome ───
  "Boas-vindas ao": { es: "Bienvenido a" },
  "Vamos montar quem vai atender seus clientes — e onde ele vai trabalhar.": {
    es: "Vamos a armar quién va a atender a tus clientes — y dónde va a trabajar.",
  },
  "Você já instalou o sistema. Isto aqui já está de pé:": {
    es: "Ya instalaste el sistema. Esto ya está en pie:",
  },
  "Servidor no ar e banco de dados instalado": { es: "Servidor en línea y base de datos instalada" },
  "Inteligência contratada:": { es: "Inteligencia contratada:" },
  "Chave cadastrada — conferindo com a empresa de IA": {
    es: "Clave registrada — verificando con la empresa de IA",
  },
  "Falta a chave da inteligência artificial": { es: "Falta la clave de la inteligencia artificial" },
  "WhatsApp pronto para conectar seu número": { es: "WhatsApp listo para conectar tu número" },
  "O WhatsApp desta instalação ainda não subiu": { es: "El WhatsApp de esta instalación todavía no arrancó" },
  "Funil de vendas criado:": { es: "Embudo de ventas creado:" },
  "Nenhum funil de vendas ainda": { es: "Ningún embudo de ventas todavía" },
  "Agora é montar quem vai atender por você.": { es: "Ahora es armar quién va a atender por ti." },
  "O que falta a gente resolve nos próximos passos.": {
    es: "Lo que falta lo resolvemos en los próximos pasos.",
  },
  "Pular tudo (DEV)": { es: "Saltar todo (DEV)" },
  "Como se chama o seu negócio?": { es: "¿Cómo se llama tu negocio?" },
  "É o nome que aparece para o seu time e nos relatórios. Pode ser clínica, loja, escritório — o que for seu.": {
    es: "Es el nombre que aparece para tu equipo y en los reportes. Puede ser clínica, tienda, oficina — lo que sea tuyo.",
  },
  "O que vocês fazem?": { es: "¿A qué se dedican?" },
  "Ex.: clínica odontológica, ou venda de roupa fitness pelo WhatsApp": {
    es: "Ej.: clínica dental, o venta de ropa deportiva por WhatsApp",
  },
  "Uma linha basta. É com isso que seu funcionário aprende com quem ele está falando — e que a gente monta o quadro de clientes do seu jeito.": {
    es: "Con una línea basta. Con eso tu empleado aprende con quién está hablando — y armamos el tablero de clientes a tu manera.",
  },
  "Onde você atende": { es: "Dónde atiendes" },
  "Decide o horário em que seu funcionário pode falar com clientes.": {
    es: "Decide el horario en el que tu empleado puede hablar con los clientes.",
  },
  "Li e aceito os": { es: "Leí y acepto los" },
  "Termos de Uso": { es: "Términos de Uso" },
  "e a": { es: "y la" },
  "Política de Privacidade": { es: "Política de Privacidad" },
  "Continuar": { es: "Continuar" },
  "Aceite os termos para continuar.": { es: "Acepta los términos para continuar." },

  // ─── Onboarding: connect-whatsapp ───
  "Dê um telefone a ele": { es: "Dale un teléfono" },
  "É por este número que ele vai atender seus clientes. Se você conecta pelo celular, tenha ele por perto.": {
    es: "Es por este número que va a atender a tus clientes. Si conectas por el celular, tenlo cerca.",
  },
  "Pronto para conectar": { es: "Listo para conectar" },
  "O código expirou": { es: "El código expiró" },
  "Não consegui falar com o WhatsApp": { es: "No pude comunicarme con WhatsApp" },
  "Escaneie o código abaixo com o celular que vai atender.": {
    es: "Escanea el código de abajo con el celular que va a atender.",
  },
  "Isso leva alguns segundos. O código aparece aqui sozinho.": {
    es: "Esto toma unos segundos. El código aparece aquí solo.",
  },
  "O número está no ar. Seguindo para o próximo passo.": {
    es: "El número está en línea. Avanzando al próximo paso.",
  },
  "É normal — ele vale poucos minutos. Dá para gerar outro.": {
    es: "Es normal — vale solo unos minutos. Se puede generar otro.",
  },
  "O serviço roda no seu servidor e não respondeu agora.": {
    es: "El servicio corre en tu servidor y no respondió ahora.",
  },
  "Escolher outra forma": { es: "Elegir otra forma" },
  "Falha ao pular:": { es: "Fallo al saltar:" },
  "Não consegui pular este passo. Tente de novo.": { es: "No pude saltar este paso. Inténtalo de nuevo." },
  "Sua sessão terminou. Entre de novo para continuar.": {
    es: "Tu sesión terminó. Inicia sesión de nuevo para continuar.",
  },
  "Só quem administra a clínica pode fazer este passo.": {
    es: "Solo quien administra la clínica puede hacer este paso.",
  },
  "Não achei a sua clínica. Recarregue a página.": { es: "No encontré tu clínica. Recarga la página." },
  "Confira os campos e tente de novo.": { es: "Revisa los campos e inténtalo de nuevo." },
  "Não consegui salvar agora. Tente de novo em instantes.": {
    es: "No pude guardar ahora. Inténtalo de nuevo en unos instantes.",
  },
  "Não consegui salvar o quadro agora. Tente de novo em instantes.": {
    es: "No pude guardar el tablero ahora. Inténtalo de nuevo en unos instantes.",
  },
  "Pular por enquanto": { es: "Saltar por ahora" },
  "Falha ao marcar passo:": { es: "Fallo al marcar el paso:" },
  "Conectei em outro lugar": { es: "Me conecté en otro lugar" },
  "o servidor respondeu": { es: "el servidor respondió" },
  "Não consegui gerar outro código. Tente de novo em alguns segundos.": {
    es: "No pude generar otro código. Intenta de nuevo en unos segundos.",
  },
  "Não consegui falar com o servidor. Confira sua conexão e tente de novo.": {
    es: "No pude comunicarme con el servidor. Revisa tu conexión e intenta de nuevo.",
  },
  "Como você já usa esse número?": { es: "¿Cómo ya usas ese número?" },
  "Existe mais de um jeito de ter WhatsApp para empresa, e cada um conecta de um jeito. Se você nunca ouviu falar dos outros dois, é o primeiro.": {
    es: "Existe más de una forma de tener WhatsApp para empresa, y cada una se conecta de un modo distinto. Si nunca oíste hablar de las otras dos, es la primera.",
  },
  "Leio um código com o celular": { es: "Leo un código con el celular" },
  "É assim para quase todo mundo. Você abre o WhatsApp no celular que vai atender e aponta para um código que aparece aqui.": {
    es: "Así es para casi todo el mundo. Abres el WhatsApp en el celular que va a atender y apuntas a un código que aparece aquí.",
  },
  "Tenho conta oficial na Meta": { es: "Tengo cuenta oficial en Meta" },
  "Você cadastrou o número na Meta e tem as credenciais em mãos. Não usa o celular para conectar.": {
    es: "Registraste el número en Meta y tienes las credenciales en mano. No usas el celular para conectar.",
  },
  "Contrato de um provedor parceiro": { es: "Contraté un proveedor socio" },
  "Uma empresa parceira cuida do seu WhatsApp e te deu uma chave de acesso.": {
    es: "Una empresa socia se encarga de tu WhatsApp y te dio una clave de acceso.",
  },
  "Este servidor ainda não está pronto para RECEBER por este caminho.": {
    es: "Este servidor todavía no está listo para RECIBIR por este camino.",
  },
  "Dá para conectar e já enviar, mas as respostas do cliente não vão chegar até quem administra a instalação cadastrar o App da Meta, em Admin › API Oficial (Meta). Se você quer atender hoje, o caminho do código com o celular funciona agora — e dá para trocar depois, sem perder nada.": {
    es: "Se puede conectar y ya enviar, pero las respuestas del cliente no van a llegar hasta que quien administra la instalación registre la App de Meta, en Admin › API Oficial (Meta). Si quieres atender hoy, el camino del código con el celular funciona ahora — y se puede cambiar después, sin perder nada.",
  },
  "O WhatsApp desta instalação ainda não subiu.": { es: "El WhatsApp de esta instalación todavía no arrancó." },
  "Ele roda no seu próprio servidor. Dá para seguir sem ele agora e conectar o número depois, em": {
    es: "Corre en tu propio servidor. Se puede seguir sin él ahora y conectar el número después, en",
  },
  "Configurações › Conexões": { es: "Configuración › Conexiones" },
  "seu funcionário fica pronto de qualquer jeito, só não terá por onde atender ainda.": {
    es: "tu empleado queda listo de todas formas, solo que aún no tendrá por dónde atender.",
  },
  "Não consegui carregar o código agora. Ele deve reaparecer sozinho em instantes — se não aparecer, gere outro abaixo.": {
    es: "No pude cargar el código ahora. Debería reaparecer solo en instantes — si no aparece, genera otro abajo.",
  },
  "Código QR para conectar o WhatsApp": { es: "Código QR para conectar el WhatsApp" },
  "Conectado! Avançando…": { es: "¡Conectado! Avanzando…" },
  "O código expirou antes de alguém escanear. É normal — ele vale só alguns minutos.": {
    es: "El código expiró antes de que alguien lo escaneara. Es normal — vale solo unos minutos.",
  },
  "Deixe o WhatsApp já aberto em": { es: "Deja el WhatsApp ya abierto en" },
  "Aparelhos conectados": { es: "Dispositivos vinculados" },
  "antes de gerar o próximo, que aí dá tempo de sobra.": {
    es: "antes de generar el próximo, así te sobra tiempo.",
  },
  "Gerar novo QR Code": { es: "Generar nuevo código QR" },
  "O serviço de WhatsApp desta instalação não respondeu. Ele roda no seu servidor, junto com o resto do sistema — quem instalou consegue religá-lo.": {
    es: "El servicio de WhatsApp de esta instalación no respondió. Corre en tu servidor, junto con el resto del sistema — quien lo instaló puede reactivarlo.",
  },
  "Detalhe técnico:": { es: "Detalle técnico:" },
  "Tentando…": { es: "Intentando…" },

  // ─── Onboarding: connect-nuvemshop ───
  "Importe pedidos, clientes e produtos da sua loja Nuvemshop.": {
    es: "Importa pedidos, clientes y productos de tu tienda Nuvemshop.",
  },
  "Ao clicar em": { es: "Al hacer clic en" },
  "você será redirecionado para autorizar o": { es: "serás redirigido para autorizar a" },
  "na sua conta Nuvemshop.": { es: "en tu cuenta Nuvemshop." },
  "Nuvemshop ainda não configurado neste ambiente.": {
    es: "Nuvemshop todavía no está configurado en este entorno.",
  },
  "Pule por enquanto e configure depois: abra Buscar tela e procure Nuvemshop.": {
    es: "Sáltalo por ahora y configúralo después: abre Buscar pantalla y busca Nuvemshop.",
  },
  "Já conectei": { es: "Ya conecté" },

  // ─── Onboarding: setup-ai ───
  "Treine seu funcionário": { es: "Entrena a tu empleado" },
  "Quem ele é, como fala e o que pode prometer. Dá para mudar tudo depois.": {
    es: "Quién es, cómo habla y qué puede prometer. Se puede cambiar todo después.",
  },
  "da inteligência escolhida na instalação": { es: "de la inteligencia elegida en la instalación" },
  "da": { es: "de la" },
  "Falha ao criar agente:": { es: "Fallo al crear el agente:" },
  "Atendente criado, mas ainda não está no ar.": { es: "Agente creado, pero todavía no está en línea." },
  "Agente criado, mas ainda não publicado.": { es: "Agente creado, pero todavía no publicado." },
  "Como ele vai se chamar": { es: "Cómo se va a llamar" },
  "É o nome que aparece para o seu time. O cliente vê só a conversa.": {
    es: "Es el nombre que aparece para tu equipo. El cliente ve solo la conversación.",
  },
  "O jeito dele falar": { es: "Su forma de hablar" },
  "As regras da casa (opcional)": { es: "Las reglas de la casa (opcional)" },
  "Nunca prometa desconto sem confirmar com uma pessoa.": {
    es: "Nunca prometas descuento sin confirmar con una persona.",
  },
  "Horário de atendimento: 9h às 18h, de segunda a sexta.": {
    es: "Horario de atención: 9h a 18h, de lunes a viernes.",
  },
  "Sempre chame o cliente pelo primeiro nome.": { es: "Siempre llama al cliente por su primer nombre." },
  "O que vale para qualquer atendimento aqui. Pode deixar em branco agora e escrever depois — ele aprende com você ao longo do tempo.": {
    es: "Lo que vale para cualquier atención aquí. Puedes dejarlo en blanco ahora y escribirlo después — aprende contigo con el tiempo.",
  },
  "Ele já vem sabendo": { es: "Ya viene sabiendo" },
  "E nunca vai fazer": { es: "Y nunca va a hacer" },
  "Essas conferências acontecem antes de cada mensagem sair, e não têm interruptor.": {
    es: "Estas verificaciones ocurren antes de que salga cada mensaje, y no tienen interruptor.",
  },
  "O atendente foi criado, mas as": { es: "El agente fue creado, pero las" },
  "regras da casa": { es: "reglas de la casa" },
  "não foram gravadas. Copie o que você escreveu antes de sair — e salve de novo em": {
    es: "no se guardaron. Copia lo que escribiste antes de salir — y guárdalo de nuevo en",
  },
  "Assistente › Conhecimento › Memória": { es: "Asistente › Conocimiento › Memoria" },
  "Erro do banco de dados:": { es: "Error de la base de datos:" },
  "Seu atendente foi criado, mas ficou como": { es: "Tu agente fue creado, pero quedó como" },
  "rascunho": { es: "borrador" },
  "— ele ainda não tem com o que pensar.": { es: "— todavía no tiene con qué pensar." },
  "Não achei chave de": { es: "No encontré clave de" },
  "nem cadastrada aqui, nem vinda da instalação. Cole a chave no campo acima («o cérebro dele») e crie o atendente de novo — ou cadastre em": {
    es: "ni registrada aquí, ni proveniente de la instalación. Pega la clave en el campo de arriba («su cerebro») y crea el agente de nuevo — o regístrala en",
  },
  "Configurações › Chaves de acesso à IA": { es: "Configuración › Claves de acceso a la IA" },
  "Continuar sem publicar": { es: "Continuar sin publicar" },
  "— e rascunho não responde mensagem.": { es: "— y un borrador no responde mensajes." },
  "Os modelos": { es: "Los modelos" },
  "que esta instalação conhece não sabem usar ferramentas — sem isso ele conversaria bem e nunca criaria um cliente nem moveria um negócio no funil. Escolha outra empresa de IA em": {
    es: "que esta instalación conoce no saben usar herramientas — sin eso conversaría bien pero nunca crearía un cliente ni movería un negocio en el embudo. Elige otra empresa de IA en",
  },
  "Configurações › Provedores": { es: "Configuración › Proveedores" },
  "Esta instalação ainda não tem a lista de modelos": {
    es: "Esta instalación todavía no tiene la lista de modelos",
  },
  "Ela é baixada automaticamente uma vez por dia; depois disso, publique em": {
    es: "Se descarga automáticamente una vez al día; después de eso, publica en",
  },
  "Assistente › Agentes": { es: "Asistente › Agentes" },
  "Seu agente foi criado, mas ficou como": { es: "Tu agente fue creado, pero quedó como" },
  "não consegui ler os números de WhatsApp desta instalação, então não dá pra dizer em qual número ele atenderia — e rascunho não responde mensagem.": {
    es: "no pude leer los números de WhatsApp de esta instalación, así que no se puede decir en qué número atendería — y un borrador no responde mensajes.",
  },
  "Tente de novo no botão abaixo (clicar de novo não cria um segundo agente) ou siga agora e publique depois em": {
    es: "Intenta de nuevo con el botón de abajo (hacer clic de nuevo no crea un segundo agente) o sigue ahora y publica después en",
  },
  "Pular": { es: "Saltar" },
  "Criar e continuar": { es: "Crear y continuar" },

  // ─── Onboarding: setup-ai (o cérebro / chave de IA) ───
  "Ele ainda não tem cérebro": { es: "Todavía no tiene cerebro" },
  "Seu funcionário pensa com a inteligência artificial que você contratar. A instalação não trouxe nenhuma chave — cole a sua aqui e ele já nasce funcionando.": {
    es: "Tu empleado piensa con la inteligencia artificial que contrates. La instalación no trajo ninguna clave — pega la tuya aquí y nace funcionando.",
  },
  "Qual você contratou": { es: "Cuál contrataste" },
  "A chave": { es: "La clave" },
  "Cole aqui a chave que a empresa de IA te deu": { es: "Pega aquí la clave que te dio la empresa de IA" },
  "Chave guardada. Agora ele pode pensar.": { es: "Clave guardada. Ahora puede pensar." },
  "Guardando...": { es: "Guardando..." },
  "Guardar a chave": { es: "Guardar la clave" },
  "Ela é guardada cifrada — nem nós conseguimos lê-la depois.": {
    es: "Se guarda cifrada — ni siquiera nosotros podemos leerla después.",
  },
  "O cérebro dele:": { es: "Su cerebro:" },
  "final": { es: "final" },
  "Conferindo se a chave tem crédito…": { es: "Verificando si la clave tiene crédito…" },
  "Testei agora: a chave respondeu e tem crédito.": { es: "Probé ahora: la clave respondió y tiene crédito." },
  "A chave foi aceita, mas o teste não passou:": { es: "La clave fue aceptada, pero la prueba no pasó:" },
  "Se for falta de crédito, adicione saldo na conta da empresa de IA — sem isso ele não responde a nenhum cliente.": {
    es: "Si es falta de crédito, agrega saldo en la cuenta de la empresa de IA — sin eso no le responde a ningún cliente.",
  },
  "Não consegui testar o crédito agora. Dá para seguir — mas confira o saldo na conta da empresa de IA antes de confiar nele.": {
    es: "No pude probar el crédito ahora. Se puede seguir — pero revisa el saldo en la cuenta de la empresa de IA antes de confiar en él.",
  },
  "Pronta para uso.": { es: "Lista para usar." },

  // ─── Onboarding: funil (quadro de clientes) ───
  "Onde ele organiza seus clientes": { es: "Dónde organiza a tus clientes" },
  "Cada cliente vira um cartão que anda por essas colunas. Ele mesmo move o cartão conforme a conversa avança — por isso cada coluna diz também quando ele deve usá-la.": {
    es: "Cada cliente se vuelve una tarjeta que recorre estas columnas. Él mismo mueve la tarjeta conforme avanza la conversación — por eso cada columna también dice cuándo debe usarla.",
  },
  "Seu funcionário montou este quadro olhando o que você me contou sobre o negócio. Ajuste o que quiser.": {
    es: "Tu empleado armó este tablero mirando lo que me contaste sobre el negocio. Ajusta lo que quieras.",
  },
  "Não consegui pedir uma sugestão para o seu funcionário agora": {
    es: "No pude pedirle una sugerencia a tu empleado ahora",
  },
  "Comecei por um quadro pronto de": { es: "Empecé por un tablero listo de" },
  "Isso não trava nada: escolha outro modelo abaixo ou ajuste as colunas na mão. Dá para mudar tudo depois, quando quiser.": {
    es: "Esto no traba nada: elige otro modelo abajo o ajusta las columnas a mano. Se puede cambiar todo después, cuando quieras.",
  },
  "Nome do quadro": { es: "Nombre del tablero" },
  "Nome da coluna": { es: "Nombre de la columna" },
  "Ele move o cliente para cá quando": { es: "Mueve al cliente para acá cuando" },
  "Coluna que só vocês movem — ele não mexe nesta.": {
    es: "Columna que solo ustedes mueven — él no toca esta.",
  },
  "obrigatória": { es: "obligatoria" },
  "Adicionar coluna": { es: "Agregar columna" },
  "colunas é o máximo — mais que isso não cabe na tela do celular.": {
    es: "columnas es el máximo — más que eso no cabe en la pantalla del celular.",
  },
  "O que veio na instalação": { es: "Lo que vino en la instalación" },
  "Ao continuar, ele é substituído pelo de cima, e os clientes que já chegaram vão para a primeira coluna.": {
    es: "Al continuar, se reemplaza por el de arriba, y los clientes que ya llegaron pasan a la primera columna.",
  },
  "Prefiro começar de um modelo pronto": { es: "Prefiero empezar desde un modelo listo" },
  "Dê um nome à coluna em branco.": { es: "Dale un nombre a la columna en blanco." },
  "Usar este quadro": { es: "Usar este tablero" },

  // ─── Onboarding: testar ───
  "Veja ele atender": { es: "Míralo atender" },
  "Escreva como se fosse um cliente. Nada é enviado pelo WhatsApp — é só um ensaio, entre você e ele.": {
    es: "Escribe como si fueras un cliente. Nada se envía por WhatsApp — es solo un ensayo, entre tú y él.",
  },
  "seu funcionário": { es: "tu empleado" },
  "O ensaio falhou": { es: "El ensayo falló" },
  "o ensaio terminou como": { es: "el ensayo terminó como" },
  "Ele executou, mas não devolveu texto nenhum.": { es: "Se ejecutó, pero no devolvió ningún texto." },
  "Você ainda não montou seu funcionário.": { es: "Todavía no armaste a tu empleado." },
  "Sem ninguém treinado, não há o que testar. Dá para voltar ao passo anterior agora ou fazer isso depois, em Assistente › Agentes.": {
    es: "Sin nadie entrenado, no hay qué probar. Se puede volver al paso anterior ahora o hacerlo después, en Asistente › Agentes.",
  },
  "está como": { es: "está como" },
  "ainda não foi para o ar.": { es: "todavía no salió al aire." },
  "Rascunho não responde mensagem, então não há o que ensaiar. O passo anterior explicou o que falta; você pode resolver depois em Assistente › Agentes.": {
    es: "Un borrador no responde mensajes, así que no hay qué ensayar. El paso anterior explicó lo que falta; puedes resolverlo después en Asistente › Agentes.",
  },
  "Escreva como se fosse um cliente": { es: "Escribe como si fueras un cliente" },
  "Ele está pensando...": { es: "Está pensando..." },
  "Mandar mensagem": { es: "Enviar mensaje" },
  "respondeu": { es: "respondió" },
  "Esta conversa não foi enviada a ninguém e não aparece nas suas Conversas.": {
    es: "Esta conversación no se envió a nadie y no aparece en tus Conversaciones.",
  },
  "Ele não conseguiu responder — e é melhor descobrir isso agora do que com um cliente de verdade.": {
    es: "No pudo responder — y es mejor descubrir esto ahora que con un cliente de verdad.",
  },
  "Motivo:": { es: "Motivo:" },
  "As causas mais comuns são a chave da empresa de IA sem saldo ou o modelo indisponível. Dá para conferir em": {
    es: "Las causas más comunes son la clave de la empresa de IA sin saldo o el modelo no disponible. Se puede revisar en",
  },
  "e seguir daqui mesmo — o que você montou está salvo.": {
    es: "y seguir desde aquí mismo — lo que armaste está guardado.",
  },
  "Não consegui salvar este passo.": { es: "No pude guardar este paso." },
  "Voltar e treinar": { es: "Volver y entrenar" },

  // ─── Onboarding: invite-team ───
  "Quem trabalha com ele": { es: "Quién trabaja con él" },
  "Seu funcionário não trabalha sozinho: quando ele passar uma conversa adiante, é uma dessas pessoas que atende.": {
    es: "Tu empleado no trabaja solo: cuando pase una conversación adelante, es una de estas personas la que atiende.",
  },
  "Esta instalação ainda não envia e-mail.": { es: "Esta instalación todavía no envía correo." },
  "Você recebe um link para cada pessoa e manda por onde quiser — WhatsApp, e-mail, o que preferir. O link é o convite: quem abrir entra na sua empresa.": {
    es: "Recibes un enlace para cada persona y lo mandas por donde quieras — WhatsApp, correo, lo que prefieras. El enlace es la invitación: quien lo abra entra a tu empresa.",
  },
  "Falha:": { es: "Fallo:" },
  "Adicione ao menos um email ou clique em Pular.": { es: "Agrega al menos un correo o haz clic en Saltar." },
  "convite(s) não puderam ser enviados por email. Copie os links abaixo e envie você mesmo.": {
    es: "invitación(es) no se pudieron enviar por correo. Copia los enlaces de abajo y envíalos tú mismo.",
  },
  "E-mail de quem vai trabalhar com ele": { es: "Correo de quien va a trabajar con él" },
  "O que essas pessoas podem fazer": { es: "Qué pueden hacer estas personas" },
  "Esta instalação não envia e-mail. Os convites estão prontos — copie o link de cada pessoa e mande por onde você já fala com ela:": {
    es: "Esta instalación no envía correo. Las invitaciones están listas — copia el enlace de cada persona y mándalo por donde ya hablas con ella:",
  },
  "Link copiado.": { es: "Enlace copiado." },
  "Não consegui copiar — selecione e copie o link manualmente.": {
    es: "No pude copiar — selecciona y copia el enlace manualmente.",
  },
  "Copiar link": { es: "Copiar enlace" },

  // ─── Onboarding: done (resumo final) ───
  "Tudo pronto!": { es: "¡Todo listo!" },
  "Seu funcionário está montado. Daqui em diante é só acompanhar.": {
    es: "Tu empleado ya está armado. De aquí en adelante es solo acompañar.",
  },
  "Seu funcionário já está de pé. O que ficou para depois continua te esperando.": {
    es: "Tu empleado ya está en pie. Lo que quedó para después sigue esperándote.",
  },
  "Quase lá!": { es: "¡Ya casi!" },
  "O passo da IA ficou para depois: ele ainda não foi treinado nem colocado no ar.": {
    es: "El paso de la IA quedó para después: todavía no fue entrenado ni puesto en marcha.",
  },
  "Ele já foi treinado, mas o atendimento ainda não foi publicado — ele segue em rascunho.": {
    es: "Ya fue entrenado, pero la atención aún no se publicó: sigue en borrador.",
  },
  "você pulou": { es: "lo saltaste" },
  "ainda não": { es: "todavía no" },
  "O que mais tem aqui": { es: "Qué más hay aquí" },
  "Você não precisa mexer em nada disso agora. É só para saber que existe.": {
    es: "No necesitas tocar nada de esto ahora. Es solo para saber que existe.",
  },
  "Como funciona": { es: "Cómo funciona" },
  "Finalizando...": { es: "Finalizando..." },
  "Começar a usar": { es: "Empezar a usar" },

  // ─── Onboarding: "O que mais tem aqui" (lib/onboarding/o-que-mais-existe.ts) ───
  "As conversas": { es: "Las conversaciones" },
  "É aqui que as conversas chegam, com você e ele atendendo lado a lado.": {
    es: "Aquí es donde llegan las conversaciones, contigo y él atendiendo lado a lado.",
  },
  "O cliente manda uma mensagem no WhatsApp": { es: "El cliente manda un mensaje por WhatsApp" },
  "Ele responde sozinho, seguindo as regras da casa que você escreveu": {
    es: "Él responde solo, siguiendo las reglas de la casa que escribiste",
  },
  "Se você entrar na conversa, ele sai da frente e deixa você atender": {
    es: "Si entras a la conversación, él se hace a un lado y te deja atender",
  },
  "O quadro de clientes": { es: "El tablero de clientes" },
  "Cada cliente vira um card, e ele mesmo move o card conforme a conversa anda.": {
    es: "Cada cliente se vuelve una tarjeta, y él mismo mueve la tarjeta conforme avanza la conversación.",
  },
  "Cada cliente vira um cartão, na primeira coluna": {
    es: "Cada cliente se vuelve una tarjeta, en la primera columna",
  },
  "Conforme a conversa avança, ele move o cartão de coluna sozinho": {
    es: "Conforme avanza la conversación, él mueve la tarjeta de columna solo",
  },
  "Você arrasta o cartão na mão quando quiser — o quadro é seu": {
    es: "Tú arrastras la tarjeta a mano cuando quieras — el tablero es tuyo",
  },
  "Voltar a falar com quem sumiu": { es: "Volver a hablar con quien desapareció" },
  "Para nenhum cliente sumir no silêncio — ele volta a falar sozinho, na hora certa.": {
    es: "Para que ningún cliente desaparezca en silencio — él vuelve a hablar solo, en el momento justo.",
  },
  "O cliente para de responder no meio da conversa": {
    es: "El cliente deja de responder en medio de la conversación",
  },
  "Depois do tempo que você definir, ele manda uma mensagem puxando o assunto": {
    es: "Después del tiempo que definas, él manda un mensaje retomando el tema",
  },
  "Se o cliente responder, o retorno para na hora — ninguém é perseguido": {
    es: "Si el cliente responde, el retorno se detiene en el acto — a nadie se le persigue",
  },
  "Se o cliente pedir para parar, ele para e não volta a escrever": {
    es: "Si el cliente pide que se detenga, él para y no vuelve a escribir",
  },
  "E você pode pausar, adiar, pular um passo ou cancelar quando quiser": {
    es: "Y puedes pausar, posponer, saltar un paso o cancelar cuando quieras",
  },
  "O que está esfriando": { es: "Lo que se está enfriando" },
  "Quem esfriou e ainda está aberto, para você agir antes de perder.": {
    es: "Quien se enfrió y todavía está abierto, para que actúes antes de perderlo.",
  },
  "Ele observa há quanto tempo cada negócio em aberto não tem resposta": {
    es: "Observa hace cuánto tiempo cada negocio abierto no tiene respuesta",
  },
  "Os que estão esfriando sobem para o topo desta lista": {
    es: "Los que se están enfriando suben al principio de esta lista",
  },
  "Você decide quem merece um empurrão seu, em vez de descobrir tarde demais": {
    es: "Tú decides quién merece un empujón tuyo, en vez de descubrirlo demasiado tarde",
  },
  "Quando algo precisa de você": { es: "Cuando algo te necesita" },
  "O que precisa da atenção da equipe aparece aqui: uma conversa que precisa de uma pessoa, uma conexão que caiu, uma tarefa que falhou.": {
    es: "Lo que necesita la atención del equipo aparece aquí: una conversación que necesita a una persona, una conexión que se cayó, una tarea que falló.",
  },
  "Ele encontra algo que não pode decidir sozinho — um desconto, uma exceção, um caso estranho": {
    es: "Encuentra algo que no puede decidir solo — un descuento, una excepción, un caso raro",
  },
  "Em vez de inventar, ele para e abre um aviso aqui": {
    es: "En vez de inventar, se detiene y abre un aviso aquí",
  },
  "Também chegam aqui outros avisos: a conexão que caiu, a tarefa que falhou, a conversa que alguém da equipe passou": {
    es: "También llegan aquí otros avisos: la conexión que se cayó, la tarea que falló, la conversación que alguien del equipo pasó",
  },
  "Você assume a conversa, e ele fica de fora até ela ser devolvida ao automático": {
    es: "Tú asumes la conversación, y él se queda fuera hasta que se devuelva al automático",
  },
  "As ideias dele": { es: "Sus ideas" },
  "Com o tempo ele sugere as próprias melhorias — e você decide se entram.": {
    es: "Con el tiempo sugiere sus propias mejoras — y tú decides si entran.",
  },
  "Ele acompanha os próprios atendimentos e percebe o que poderia ir melhor": {
    es: "Sigue sus propias atenciones y nota qué podría ir mejor",
  },
  "Escreve a sugestão aqui, em português, e espera": {
    es: "Escribe la sugerencia aquí, en portugués, y espera",
  },
  "Nada muda sozinho: só entra em vigor quando VOCÊ aprovar": {
    es: "Nada cambia solo: solo entra en vigor cuando TÚ apruebas",
  },

  // ─── Onboarding: setup-ai — JEITOS (jeito de falar) ───
  "Próximo e caloroso": { es: "Cercano y cálido" },
  "Conversa como gente, puxa assunto, tranquiliza. Bom para quem vende no dia a dia.": {
    es: "Conversa como persona, saca tema, tranquiliza. Bueno para quien vende en el día a día.",
  },
  "Objetivo e cordial": { es: "Directo y cordial" },
  "Vai direto ao ponto sem ser seco, e sempre indica o próximo passo.": {
    es: "Va directo al punto sin ser seco, y siempre indica el próximo paso.",
  },
  "Curto e prático": { es: "Corto y práctico" },
  "Frases curtas, pergunta só o essencial e chama uma pessoa cedo.": {
    es: "Frases cortas, pregunta solo lo esencial y llama a una persona pronto.",
  },

  // ─── Onboarding: invite-team — ROTULO_DO_PAPEL (lib/auth/types.ts) ───
  "Somente leitura": { es: "Solo lectura" },
  "Gerente": { es: "Gerente" },
  "Prestador de serviço": { es: "Prestador de servicios" },
  "Administrador": { es: "Administrador" },

  // ─── Onboarding: funil — EXPLICACAO_DO_PASSO (lib/leads/agent-mapping.ts) ───
  "acabou de chamar e ninguém respondeu ainda": { es: "acaba de llamar y todavía nadie respondió" },
  "já foi respondido": { es: "ya fue respondido" },
  "ele está entendendo o que a pessoa precisa": { es: "está entendiendo lo que la persona necesita" },
  "já dá para saber o que oferecer": { es: "ya se puede saber qué ofrecer" },
  "está fechando preço, horário ou condições": { es: "está cerrando precio, horario o condiciones" },
  "fechou negócio": { es: "cerró el negocio" },
  "não fechou": { es: "no cerró" },
  "seu funcionário ainda não está no ar": { es: "tu empleado todavía no está en línea" },
  "a resposta não veio no formato esperado": { es: "la respuesta no vino en el formato esperado" },

  // ─── Onboarding: funil — pacotes prontos (lib/onboarding/pacotes-de-funil.ts) ───
  "Clínica, consultório ou salão": { es: "Clínica, consultorio o salón" },
  "Imobiliária ou corretor": { es: "Inmobiliaria o corredor" },
  "Serviços, agência ou obra": { es: "Servicios, agencia u obra" },
  "Curso, mentoria ou infoproduto": { es: "Curso, mentoría o infoproducto" },
  "Loja — online ou de rua": { es: "Tienda — en línea o física" },
  "Outro tipo de negócio": { es: "Otro tipo de negocio" },

  // ─── Onboarding: tool catalog (capacidades) usadas em "Ele já vem sabendo" ───
  "Listar oportunidades do funil": { es: "Listar oportunidades del embudo" },
  "Ver uma oportunidade": { es: "Ver una oportunidad" },
  "Listar funis": { es: "Listar embudos" },
  "Criar oportunidade no funil": { es: "Crear oportunidad en el embudo" },
  "Atualizar uma oportunidade": { es: "Actualizar una oportunidad" },
  "Mover oportunidade de etapa": { es: "Mover oportunidad de etapa" },
  "Ver as compras do cliente": { es: "Ver las compras del cliente" },
  "Procurar produto na loja": { es: "Buscar producto en la tienda" },
  "Anotar dado que o cliente informou": { es: "Anotar dato que informó el cliente" },
  "Procurar cliente": { es: "Buscar cliente" },
  "Ver ficha do cliente": { es: "Ver ficha del cliente" },
  "Ver as etapas de um funil": { es: "Ver las etapas de un embudo" },

  // ─── Onboarding: conferências de saída (guardrails), "E nunca vai fazer" ───
  "Respeitar quem pediu para parar": { es: "Respetar a quien pidió parar" },
  "Respeitar dados apagados e a base legal": { es: "Respetar datos borrados y la base legal" },
  "Segurar o ritmo de envio": { es: "Mantener el ritmo de envío" },
  "Respeitar a janela do WhatsApp": { es: "Respetar la ventana de WhatsApp" },
  "Variar o texto das mensagens iguais": { es: "Variar el texto de los mensajes iguales" },
  "Não prometer preço ou prazo por conta própria": { es: "No prometer precio o plazo por cuenta propia" },
  "Conferir promessas em texto livre": { es: "Verificar promesas en texto libre" },
  "Não confirmar condição que só o cliente citou": { es: "No confirmar una condición que solo citó el cliente" },
  "Não fazer afirmação clínica": { es: "No hacer afirmaciones clínicas" },
  "Barra a mensagem em que o assistente diz o que a pessoa tem, indica remédio ou dose, garante resultado ou afirma que uma lesão é câncer.": { es: "Bloquea el mensaje en el que el asistente dice lo que la persona tiene, indica un medicamento o una dosis, garantiza un resultado o afirma que una lesión es cáncer." },
  "Não custa nada e reconhece frases em português e espanhol. Só serve para saúde: em outros negócios pode barrar frases normais, como \"passe o creme hidratante\".": { es: "No cuesta nada y reconoce frases en portugués y español. Solo sirve para salud: en otros negocios puede bloquear frases normales, como \"aplica la crema hidratante\"." },
  "Não prometer atendimento humano que não existe": { es: "No prometer atención humana que no existe" },
  "Não falar a nossa língua com o seu cliente": { es: "No hablar nuestro idioma con tu cliente" },
  "Dizer que é um assistente quando perguntam": { es: "Decir que es un asistente cuando preguntan" },
  "Detectar tentativa de manipular o assistente": { es: "Detectar intento de manipular al asistente" },

  // ─── Onboarding: welcome/_form.tsx — cidades do fuso horário ───
  "São Paulo, Rio, Brasília, Sul e Sudeste": { es: "São Paulo, Río, Brasilia, Sur y Sudeste" },
  "Recife, Salvador, Fortaleza e Nordeste": { es: "Recife, Salvador, Fortaleza y Nordeste" },
  "Belém e Pará": { es: "Belém y Pará" },
  "Manaus e Amazonas": { es: "Manaos y Amazonas" },
  "Cuiabá e Mato Grosso": { es: "Cuiabá y Mato Grosso" },
  "Rio Branco e Acre": { es: "Río Branco y Acre" },
  "Buenos Aires": { es: "Buenos Aires" },
  "Lisboa": { es: "Lisboa" },
  "Madri": { es: "Madrid" },
  "Nova York": { es: "Nueva York" },
  "Los Angeles": { es: "Los Ángeles" },
  "Outro (horário universal)": { es: "Otro (horario universal)" },

  // ─── Onboarding: rótulos do Stepper (lib/onboarding/passos.ts) ───
  "Seu negócio": { es: "Tu negocio" },
  "O telefone dele": { es: "Su teléfono" },
  "Sua loja": { es: "Tu tienda" },
  "Treinar": { es: "Entrenar" },
  "Onde ele organiza": { es: "Dónde organiza" },
  "Ver ele atender": { es: "Verlo atender" },

  // ─── Estados vazios compartilhados (components/empty/variants.tsx) ───
  "Sem conversas por aqui": { es: "Sin conversaciones por aquí" },
  "Quando chegarem mensagens, elas aparecem aqui em tempo real.": {
    es: "Cuando lleguen mensajes, aparecerán aquí en tiempo real.",
  },
  "Quadro vazio": { es: "Tablero vacío" },
  "Ainda não há nenhum cliente aqui. Assim que a primeira conversa começar, o cartão aparece nesta coluna.": {
    es: "Todavía no hay ningún cliente aquí. En cuanto empiece la primera conversación, la tarjeta aparece en esta columna.",
  },
  "Nenhum contato ainda": { es: "Ningún contacto todavía" },
  "Contatos chegam automaticamente via WhatsApp ou Nuvemshop.": {
    es: "Los contactos llegan automáticamente vía WhatsApp o Nuvemshop.",
  },
  "Sem eventos no período": { es: "Sin eventos en el período" },
  "Ajuste o filtro de datas ou a busca pra ver eventos.": {
    es: "Ajusta el filtro de fechas o la búsqueda para ver eventos.",
  },
  "Nenhum funil ainda": { es: "Ningún embudo todavía" },
  "Um funil é o caminho que o cliente percorre até fechar. Crie o primeiro para ter um quadro.": {
    es: "Un embudo es el camino que el cliente recorre hasta cerrar. Crea el primero para tener un tablero.",
  },
  "Sem membros no time": { es: "Sin miembros en el equipo" },
  "Convide colegas pra atender em conjunto.": { es: "Invita a colegas para atender en conjunto." },
  "Nenhum token criado": { es: "Ningún token creado" },
  "Tokens permitem integrações server-to-server.": {
    es: "Los tokens permiten integraciones server-to-server.",
  },
  "Sem atividades registradas": { es: "Sin actividades registradas" },
  "A timeline mostra mensagens, mudanças de stage e notas.": {
    es: "La línea de tiempo muestra mensajes, cambios de etapa y notas.",
  },
  "Sem candidatos a merge": { es: "Sin candidatos a fusión" },
  "Contatos duplicados aparecerão aqui pra revisão.": {
    es: "Los contactos duplicados aparecerán aquí para revisión.",
  },
  "Tente ajustar os filtros ou a busca.": { es: "Intenta ajustar los filtros o la búsqueda." },

  // ─── Contacts: vocabulário da timeline (lib/leads/activity-vocabulary.ts) ───
  "Entrou pelo WhatsApp": { es: "Entró por WhatsApp" },
  // `activityLabel("lead_created", payload)` monta este rótulo por canal — a
  // chave abaixo é o outro valor possível (`payload.canal === "instagram"`).
  "Entrou pelo Instagram": { es: "Entró por Instagram" },
  "Mudou de estágio": { es: "Cambió de etapa" },
  "Correção do que o assistente tinha feito": { es: "Corrección de lo que había hecho el asistente" },
  "Anotação": { es: "Anotación" },
  "Atendimento da IA": { es: "Atención de la IA" },
  "Envio bloqueado": { es: "Envío bloqueado" },
  "Passou para humano": { es: "Pasó a humano" },
  "Voltou para o atendimento automático": { es: "Volvió a la atención automática" },
  "Próxima ação aprovada": { es: "Próxima acción aprobada" },
  "Próxima ação descartada": { es: "Próxima acción descartada" },
  "Dados do negócio alterados": { es: "Datos del negocio modificados" },
  "Negócio esfriou": { es: "El negocio se enfrió" },
  "Negócio voltou a andar": { es: "El negocio volvió a avanzar" },
  "Retomada de contato aprovada": { es: "Retomada de contacto aprobada" },
  "Retomada de contato descartada": { es: "Retomada de contacto descartada" },
  "Sugestão de retomada venceu sem decisão": { es: "La sugerencia de retomada venció sin decisión" },
  "Retorno agendado": { es: "Retorno agendado" },
  "Retorno cancelado": { es: "Retorno cancelado" },
  "Desmarcado por uma pessoa da equipe": { es: "Desmarcado por una persona del equipo" },
  "Sem motivo informado": { es: "Sin motivo informado" },
  "Follow-up pausado": { es: "Follow-up pausado" },
  "Follow-up retomado": { es: "Follow-up retomado" },
  "Follow-up adiado": { es: "Follow-up pospuesto" },
  "Passo do follow-up pulado": { es: "Paso del follow-up saltado" },
  // ─── lib/followup/eventos-legiveis.ts (dossiê do follow-up) ───
  // STATUS (rotuloDoStatus)
  "concluída": { es: "concluida" },
  "cancelada": { es: "cancelada" },
  // TIPO_DO_NO (tipoDoNo)
  "Espera": { es: "Espera" },
  "Interpretação da resposta": { es: "Interpretación de la respuesta" },
  "Resposta (texto)": { es: "Respuesta (texto)" },
  "Repetição": { es: "Repetición" },
  "Passo": { es: "Paso" },
  // DESFECHO (standalone, quando `detalhe` do evento `flow_completed` é só o desfecho)
  "converteu": { es: "convirtió" },
  "esgotou as tentativas": { es: "agotó los intentos" },
  "pediu para parar": { es: "pidió parar" },
  "passou para uma pessoa": { es: "pasó a una persona" },
  "desfecho próprio": { es: "desenlace propio" },
  // descreveEvento — títulos e detalhes fixos (sem interpolação)
  "Seguiu em frente": { es: "Siguió adelante" },
  "Começou a esperar": { es: "Empezó a esperar" },
  "Pediu ao agente para planejar os tempos de espera": {
    es: "Le pidió al agente que planeara los tiempos de espera",
  },
  "Pediu ao agente para escrever a mensagem": { es: "Le pidió al agente que escribiera el mensaje" },
  "Agendou o envio da mídia": { es: "Programó el envío del archivo multimedia" },
  "Pediu ao agente para interpretar a resposta": { es: "Le pidió al agente que interpretara la respuesta" },
  "Esperando a resposta do cliente": { es: "Esperando la respuesta del cliente" },
  "O cliente não respondeu dentro do prazo": { es: "El cliente no respondió dentro del plazo" },
  "O envio deste passo foi descartado porque a inscrição está pausada": {
    es: "El envío de este paso se descartó porque la inscripción está pausada",
  },
  "sai num envio novo quando a inscrição for retomada": { es: "sale en un envío nuevo cuando se reanude la inscripción" },
  "Conferiu se a mensagem já tinha saído": { es: "Verificó si el mensaje ya había salido" },
  "Mensagem enviada": { es: "Mensaje enviado" },
  "Segurou o envio até o horário permitido": { es: "Retuvo el envío hasta el horario permitido" },
  "a janela estava fechada": { es: "la ventana estaba cerrada" },
  "a janela estava fechada; envia em {ate}": { es: "la ventana estaba cerrada; envía el {ate}" },
  "Adiado: a equipe ainda vai responder um caso aberto": { es: "Pospuesto: el equipo aún va a responder un caso abierto" },
  "Esperou: o agente leu a conversa e viu uma promessa no prazo": {
    es: "Esperó: el agente leyó la conversación y vio una promesa dentro del plazo",
  },
  "lê a conversa de novo em {ate}": { es: "vuelve a leer la conversación el {ate}" },
  "envia em {ate}": { es: "envía el {ate}" },
  "Segurou o fluxo por causa de um retorno agendado": { es: "Frenó el flujo por un regreso programado" },
  "volta a andar em {ate}, depois do retorno": { es: "vuelve a avanzar el {ate}, después del regreso" },
  "Passo pulado, o fluxo seguiu": { es: "Paso omitido, el flujo siguió" },
  "O prazo desta espera já tinha passado": { es: "El plazo de esta espera ya había pasado" },
  "devia terminar em {quando}; a mensagem seguinte não será enviada": {
    es: "debía terminar el {quando}; el mensaje siguiente no se enviará",
  },
  "Mensagem não enviada: o prazo já tinha passado": { es: "Mensaje no enviado: el plazo ya había pasado" },
  "Passo pulado: a mensagem antes dele não foi enviada": { es: "Paso omitido: el mensaje anterior no se envió" },
  "Encerrado: o paciente compareceu a uma consulta mais recente": {
    es: "Cerrado: el paciente asistió a una consulta más reciente",
  },
  "o acompanhamento recomeçou pela consulta nova": { es: "el seguimiento reinició por la consulta nueva" },
  "nada foi feito aqui; o fluxo seguiu para o próximo passo": {
    es: "no se hizo nada aquí; el flujo siguió al siguiente paso",
  },
  "era para {quando}; o fluxo seguiu até a próxima espera": {
    es: "era para el {quando}; el flujo siguió hasta la próxima espera",
  },
  "Passo pulado: fora das 24h do Instagram.": { es: "Paso omitido: fuera de las 24 h de Instagram." },
  "Passo pulado: este número não tem WhatsApp.": { es: "Paso omitido: este número no tiene WhatsApp." },
  "O agente interpretou a resposta": { es: "El agente interpretó la respuesta" },
  "Fluxo concluído": { es: "Flujo concluido" },
  "O fluxo parou de tentar": { es: "El flujo dejó de intentar" },
  "Falhou neste passo": { es: "Falló en este paso" },
  "O cliente respondeu — o fluxo acordou na hora": { es: "El cliente respondió — el flujo despertó a tiempo" },
  "Encerrado porque o cliente respondeu": { es: "Finalizado porque el cliente respondió" },
  "Encerrado porque o cliente pediu para parar": { es: "Finalizado porque el cliente pidió parar" },
  "Encerrado porque uma pessoa assumiu a conversa": {
    es: "Finalizado porque una persona asumió la conversación",
  },
  "Pausado porque uma pessoa assumiu a conversa": { es: "Pausado porque una persona asumió la conversación" },
  "Retomado: o atendimento voltou para o agente": { es: "Reanudado: la atención volvió al agente" },
  "O agente decidiu quanto esperar em cada passo": { es: "El agente decidió cuánto esperar en cada paso" },
  "Seguiu sem o plano de tempo": { es: "Siguió sin el plan de tiempo" },
  "Cancelado por uma pessoa da equipe": { es: "Cancelado por una persona del equipo" },
  "Pausado por uma pessoa da equipe": { es: "Pausado por una persona del equipo" },
  "Retomado por uma pessoa da equipe": { es: "Reanudado por una persona del equipo" },
  "Adiado por uma pessoa da equipe": { es: "Pospuesto por una persona del equipo" },
  "Passo pulado por uma pessoa da equipe": { es: "Paso saltado por una persona del equipo" },
  "Reativado por uma pessoa da equipe": { es: "Reactivado por una persona del equipo" },
  "Começou porque o negócio entrou numa etapa": { es: "Empezó porque el negocio entró en una etapa" },
  "Começou porque o agente pediu ajuda de um humano": {
    es: "Empezó porque el agente pidió ayuda a un humano",
  },
  "Cancelado porque o caso foi resolvido": { es: "Cancelado porque el caso fue resuelto" },
  "Passo registrado pelo motor": { es: "Paso registrado por el motor" },
  "a etapa escolhida no gatilho deste fluxo": { es: "la etapa elegida en el gatillo de este flujo" },
  "o caso foi aberto por uma trava de segurança, não por decisão do agente": {
    es: "el caso fue abierto por un bloqueo de seguridad, no por decisión del agente",
  },
  "o agente abriu um caso de atendimento": { es: "el agente abrió un caso de atención" },
  "o follow-up existia para esse caso e parou junto com ele": {
    es: "el follow-up existía para ese caso y se detuvo junto con él",
  },
  "o agente não respondeu a tempo; cada espera usa o máximo configurado": {
    es: "el agente no respondió a tiempo; cada espera usa el máximo configurado",
  },
  // resumoDoNo — trechos fixos (sem interpolação)
  "onde o follow-up começa": { es: "donde empieza el follow-up" },
  "o agente escreve e envia a mensagem": { es: "el agente escribe y envía el mensaje" },
  "envia um texto fixo": { es: "envía un texto fijo" },
  "envia uma mensagem de modelo pronto": { es: "envía un mensaje de plantilla lista" },
  // refDoNo
  "sem passo associado": { es: "sin paso asociado" },
  "Promessa sem responsável": { es: "Promesa sin responsable" },
  "Demanda encerrada": { es: "Demanda cerrada" },
  "Consentimento de contato recusado no formulário": { es: "Consentimiento de contacto rechazado en el formulario" },
  "Desqualificado na triagem inicial": { es: "Descalificado en el filtro inicial" },
  "Aguardando revisão humana": { es: "Esperando revisión humana" },
  "Assumiu a conversa": { es: "Asumió la conversación" },
  "Transferiu a conversa": { es: "Transfirió la conversación" },
  "Liberou a conversa": { es: "Liberó la conversación" },
  "Pausou o automático": { es: "Pausó el automático" },
  "Atividade registrada": { es: "Actividad registrada" },
  "Você/time": { es: "Tú/equipo" },
  "Sistema": { es: "Sistema" },
  "Autor não registrado": { es: "Autor no registrado" },

  // ─── Contacts: lista, ficha, timeline, LGPD ───
  "Erro ao carregar contato.": { es: "Error al cargar el contacto." },
  "Contato anonimizado (LGPD)": { es: "Contacto anonimizado (LGPD)" },
  "Oculto das Conversas pela equipe": { es: "Oculto de Conversaciones por el equipo" },
  "edição bloqueada.": { es: "edición bloqueada." },
  "Visão geral": { es: "Visión general" },
  "Última atividade": { es: "Última actividad" },
  "Direito ao esquecimento (LGPD)": { es: "Derecho al olvido (LGPD)" },
  "A anonimização é irreversível. Use somente após confirmação formal do titular ou ordem judicial.": {
    es: "La anonimización es irreversible. Úsala solo después de confirmación formal del titular u orden judicial.",
  },
  "Este contato já foi anonimizado": { es: "Este contacto ya fue anonimizado" },
  "Anonimizar contato": { es: "Anonimizar contacto" },
  "Customer 360 — busque, filtre e gerencie contatos.": {
    es: "Customer 360 — busca, filtra y gestiona contactos.",
  },
  "Importar CSV": { es: "Importar CSV" },
  // ── Juntar contatos duplicados ──────────────────────────────────────────
  "Duplicados": { es: "Duplicados" },
  "Contatos duplicados": { es: "Contactos duplicados" },
  "A mesma pessoa cadastrada duas vezes. Escolha qual cadastro fica; o outro é absorvido sem perder histórico.": {
    es: "La misma persona registrada dos veces. Elige cuál ficha se queda; la otra se absorbe sin perder historial.",
  },
  "Nenhum contato duplicado encontrado.": { es: "No se encontraron contactos duplicados." },
  "Agrupados por": { es: "Agrupados por" },
  "mesmo telefone": { es: "mismo teléfono" },
  "mesmo e-mail": { es: "mismo correo" },
  "mesmo CPF": { es: "mismo CPF" },
  "telefone que o WhatsApp deixou em conflito": {
    es: "teléfono que WhatsApp dejó en conflicto",
  },
  "mesmo nome no Instagram e no WhatsApp": {
    es: "mismo nombre en Instagram y en WhatsApp",
  },
  "Este fica": { es: "Esta se queda" },
  "Será absorvido por quem fica": { es: "Será absorbida por la que se queda" },
  "Conversas, mensagens, negócios e histórico passam para quem fica. O cadastro antigo não é apagado — vira registro de fusão. Não há como desfazer.": {
    es: "Conversaciones, mensajes, negocios e historial pasan a la que se queda. La ficha antigua no se borra: queda como registro de la fusión. No se puede deshacer.",
  },
  "Juntar": { es: "Juntar" },
  "Juntar contatos": { es: "Juntar contactos" },
  "Juntar estes cadastros?": { es: "¿Juntar estas fichas?" },
  "fica.": { es: "se queda." },
  "será absorvido e sai da lista de contatos. Mensagens, negócios e histórico passam para quem fica. Não há como desfazer.": {
    es: "será absorbida y sale de la lista de contactos. Mensajes, negocios e historial pasan a la que se queda. No se puede deshacer.",
  },
  "Juntando…": { es: "Juntando…" },
  "Contatos juntados.": { es: "Contactos juntados." },
  "Contatos juntados. {n} registro(s) continuaram no cadastro antigo — veja a auditoria.": {
    es: "Contactos juntados. {n} registro(s) siguieron en la ficha antigua — revisa la auditoría.",
  },
  // ── Parecidos, comparação e "Juntar com outra ficha" (porte do #3640) ──
  "nome parecido": { es: "nombre parecido" },
  "Parecidos — confira": { es: "Parecidos — revisa" },
  "Fichas com nome parecido. Confira os dados lado a lado antes de juntar: pode ser outra pessoa com nome parecido, como alguém da mesma família.": {
    es: "Fichas con nombre parecido. Revisa los datos lado a lado antes de juntar: puede ser otra persona con un nombre parecido, como alguien de la misma familia.",
  },
  "Não são a mesma pessoa": { es: "No son la misma persona" },
  "Sugestão dispensada.": { es: "Sugerencia descartada." },
  "Só gestor pode dispensar.": { es: "Solo un gestor puede descartar." },
  "Comparar": { es: "Comparar" },
  "igual nas duas": { es: "igual en las dos" },
  "Não foi possível carregar as fichas.": { es: "No se pudieron cargar las fichas." },
  "Origem da ficha": { es: "Origen de la ficha" },
  "Criada em": { es: "Creada el" },
  "Negócios": { es: "Negocios" },
  "Cadastrado": { es: "Registrado" },
  "Cadastrado (CPFs diferentes)": { es: "Registrado (CPF distintos)" },
  "Vinculada": { es: "Vinculada" },
  "IA neste contato": { es: "IA en este contacto" },
  "Com a equipe (IA pausada)": { es: "Con el equipo (IA en pausa)" },
  "{nome} pediu para não receber mensagens. Quem fica também deixa de receber, inclusive lembretes de consulta.": {
    es: "{nome} pidió no recibir mensajes. La que se queda también deja de recibirlos, incluso los recordatorios de cita.",
  },
  "{nome} está como Sempre atendimento humano. Quem fica passa a ter a mesma marca.": {
    es: "{nome} está como Siempre atención humana. La que se queda pasa a tener la misma marca.",
  },
  "{nome} está com a IA pausada. Quem fica passa a ser atendido só pela equipe até alguém devolver ao automático.": {
    es: "{nome} tiene la IA en pausa. La que se queda pasa a ser atendida solo por el equipo hasta que alguien la devuelva al automático.",
  },
  "{nome} está oculta das Conversas. Quem fica continua nas Conversas, e a IA pode responder.": {
    es: "{nome} está oculta de Conversaciones. La que se queda sigue en Conversaciones, y la IA puede responder.",
  },
  "O número {tel} não passa para quem fica: a ficha guarda um telefone só. Se chegar mensagem desse número, pode nascer uma ficha nova. Se é o número que a pessoa usa, troque o telefone depois de juntar.": {
    es: "El número {tel} no pasa a la que se queda: la ficha guarda un solo teléfono. Si llega un mensaje de ese número, puede nacer una ficha nueva. Si es el número que la persona usa, cambia el teléfono después de juntar.",
  },
  "As duas fichas têm CPF, e são CPFs diferentes: confira se não são duas pessoas. O CPF de {nome} não passa para quem fica.": {
    es: "Las dos fichas tienen CPF, y son CPF distintos: revisa que no sean dos personas. El CPF de {nome} no pasa a la que se queda.",
  },
  "O CPF de {nome} não passa para quem fica.": { es: "El CPF de {nome} no pasa a la que se queda." },
  "O endereço de {nome} não passa para quem fica.": { es: "La dirección de {nome} no pasa a la que se queda." },
  "As duas fichas estão ligadas a pacientes diferentes do prontuário. Não dá para juntar.": {
    es: "Las dos fichas están vinculadas a pacientes distintos de la historia clínica. No se pueden juntar.",
  },
  "A ficha ligada ao prontuário tem de ser a que fica.": {
    es: "La ficha vinculada a la historia clínica tiene que ser la que se queda.",
  },
  "Esta ficha está ligada a um paciente no Prontuário. As mensagens e os exames da outra ficha passam a ser deste paciente. Junte só se forem a mesma pessoa.":
    {
      es: "Esta ficha está vinculada a un paciente en la historia clínica. Los mensajes y los exámenes de la otra ficha pasan a ser de este paciente. Júntelas solo si son la misma persona.",
    },
  "São a mesma pessoa": { es: "Son la misma persona" },
  "Quem ficou passou a não receber mensagens: o outro cadastro tinha pedido para parar.": {
    es: "La que se quedó dejó de recibir mensajes: la otra ficha había pedido parar.",
  },
  "A pausa da IA do outro cadastro não passou para quem ficou. Pause a IA na ficha de quem ficou.": {
    es: "La pausa de la IA de la otra ficha no pasó a la que se quedó. Pausa la IA en la ficha de la que se quedó.",
  },
  "Juntar com outra ficha": { es: "Juntar con otra ficha" },
  "Escolha a ficha que vai ser absorvida. Confira os dois cadastros antes de juntar.": {
    es: "Elige la ficha que será absorbida. Revisa las dos fichas antes de juntar.",
  },
  "Digite um nome ou telefone para achar a outra ficha.": {
    es: "Escribe un nombre o teléfono para encontrar la otra ficha.",
  },
  "Nenhuma ficha encontrada.": { es: "No se encontró ninguna ficha." },
  "Voltar à busca": { es: "Volver a la búsqueda" },
  "Não foi possível buscar agora.": { es: "No se pudo buscar ahora." },

  // ─── app/api/v1/contacts/merge/route.ts (DESFECHOS que chegam à tela via showApiError) ───
  "Seleção inválida: escolha um contato principal e ao menos um a ser absorvido.": {
    es: "Selección inválida: elige un contacto principal y al menos uno para absorber.",
  },
  "O mesmo contato aparece duas vezes na seleção.": {
    es: "El mismo contacto aparece dos veces en la selección.",
  },
  "O contato principal não está disponível — ele pode ter sido anonimizado ou já mesclado em outro.":
    {
      es: "El contacto principal no está disponible — puede haber sido anonimizado o ya fusionado en otro.",
    },
  "Um dos contatos selecionados não está disponível — ele pode ter sido anonimizado ou já mesclado em outro.":
    {
      es: "Uno de los contactos seleccionados no está disponible — puede haber sido anonimizado o ya fusionado en otro.",
    },
  "Não foi possível conferir as fichas antes de juntar.": {
    es: "No se pudieron revisar las fichas antes de juntarlas.",
  },
  // app/api/v1/contacts/duplicates/dismiss/route.ts ("Não são a mesma pessoa")
  "Um dos contatos não está disponível — ele pode ter sido anonimizado ou já mesclado em outro.": {
    es: "Uno de los contactos no está disponible — puede haber sido anonimizado o ya fusionado en otro.",
  },
  "Mesmo telefone, mesmo e-mail ou mesmo CPF não se dispensa: junte as fichas.": {
    es: "Mismo teléfono, mismo correo o mismo CPF no se descarta: junta las fichas.",
  },
  "Não foi possível dispensar a sugestão agora.": { es: "No se pudo descartar la sugerencia ahora." },
  "A ficha ligada ao prontuário tem de ser a que fica. Se as duas estão ligadas, são pacientes diferentes no prontuário e não se juntam.":
    {
      es: "La ficha vinculada a la historia clínica tiene que ser la que se queda. Si las dos están vinculadas, son pacientes distintos en la historia clínica y no se juntan.",
    },
  "Organização ativa não resolvida.": { es: "No se resolvió la organización activa." },
  "Mostrando os duplicados entre os contatos mais antigos. Junte estes e reabra para ver os próximos.": {
    es: "Mostrando los duplicados entre los contactos más antiguos. Junta estos y vuelve a abrir para ver los siguientes.",
  },
  "Novo contato": { es: "Nuevo contacto" },
  "Buscar por nome, email ou telefone…": { es: "Buscar por nombre, email o teléfono…" },
  "todas": { es: "todas" },
  "por página": { es: "por página" },
  "Itens por página": { es: "Elementos por página" },
  "Erro ao carregar contatos.": { es: "Error al cargar los contactos." },
  "contato": { es: "contacto" },
  "contatos": { es: "contactos" },
  "carregados — há mais resultados": { es: "cargados — hay más resultados" },
  "Contato já estava anonimizado.": { es: "El contacto ya estaba anonimizado." },
  "Contato já estava anonimizado, e não faltava nada.": {
    es: "El contacto ya estaba anonimizado, y no faltaba nada.",
  },
  "Anonimização retomada: o que faltava foi redigido agora.": {
    es: "Anonimización retomada: lo que faltaba se ha redactado ahora.",
  },
  "Contato anonimizado.": { es: "Contacto anonimizado." },
  "Anonimizar contato (LGPD)": { es: "Anonimizar contacto (LGPD)" },
  "Esta ação é irreversível. O nome será substituído por \"Cliente Anonimizado #N\", email/telefone/CPF serão limpos, e atividades terão conteúdo redigido.": {
    es: "Esta acción es irreversible. El nombre será reemplazado por \"Cliente Anonimizado #N\", email/teléfono/CPF serán borrados, y las actividades tendrán el contenido redactado.",
  },
  "Justificativa (mínimo 10 caracteres)": { es: "Justificación (mínimo 10 caracteres)" },
  "Ex.: Solicitação formal do titular via email em DD/MM/YYYY": {
    es: "Ej.: Solicitud formal del titular por email el DD/MM/AAAA",
  },
  "caracteres mínimos": { es: "caracteres mínimos" },
  "Para confirmar, digite": { es: "Para confirmar, escribe" },
  "abaixo.": { es: "abajo." },
  "Confirmação": { es: "Confirmación" },
  "Anonimizando…": { es: "Anonimizando…" },
  "Anonimizar permanentemente": { es: "Anonimizar permanentemente" },
  "Abrir conversa com": { es: "Abrir conversación con" },
  "na tela de Conversas": { es: "en la pantalla de Conversaciones" },
  "sem ler": { es: "sin leer" },
  "Selecione…": { es: "Selecciona…" },
  "Formato E.164": { es: "Formato E.164" },
  "Dados inválidos": { es: "Datos inválidos" },
  "Contato atualizado": { es: "Contacto actualizado" },
  "Editar contato": { es: "Editar contacto" },
  // Nome do WhatsApp oferecido no "Editar contato" quando o cadastro não tem nome (porte do upstream #5314).
  "Este contato ainda não tem nome no cadastro.": {
    es: "Este contacto todavía no tiene nombre en su registro.",
  },
  "Usar este nome": { es: "Usar este nombre" },
  "Atualize os dados deste contato.": { es: "Actualiza los datos de este contacto." },
  // Autocompletar de etiquetas na ficha do contato (issue #2732).
  "Nenhuma etiqueta neste contato.": { es: "Ninguna etiqueta en este contacto." },
  "Nenhuma etiqueta neste negócio.": { es: "Ninguna etiqueta en este negocio." },
  "Nada mudou para salvar.": { es: "No hay cambios para guardar." },
  "Peça a um gestor para juntar.": { es: "Pide a un gestor que los una." },
  "Digite para buscar etiquetas…": { es: "Escribe para buscar etiquetas…" },
  "Sugestões de etiquetas": { es: "Sugerencias de etiquetas" },
  "Criar etiqueta": { es: "Crear etiqueta" },
  "Remover etiqueta": { es: "Quitar etiqueta" },
  "Adicionar etiqueta": { es: "Agregar etiqueta" },
  "contato(s) importado(s)": { es: "contacto(s) importado(s)" },
  "linha(s) com problema": { es: "línea(s) con problema" },
  "Não foi possível importar o arquivo.": { es: "No se pudo importar el archivo." },
  "Importar contatos de planilha": { es: "Importar contactos desde hoja de cálculo" },
  "Envie um arquivo .csv com cabeçalho — colunas reconhecidas: nome, telefone, email, cpf, nascimento, tags. Excel: use “Salvar como” → “CSV UTF-8”. Planilhas grandes são enviadas em lotes de 500 linhas, automaticamente.": {
    es: "Envía un archivo .csv con encabezado — columnas reconocidas: nombre, teléfono, email, cpf, nacimiento, tags. Excel: usa “Guardar como” → “CSV UTF-8”. Las planillas grandes se envían en lotes de 500 líneas, automáticamente.",
  },
  "Este arquivo não parece ser um CSV de texto. No Excel use “Salvar como” → “CSV UTF-8 (delimitado por vírgulas)”.": {
    es: "Este archivo no parece ser un CSV de texto. En Excel usa “Guardar como” → “CSV UTF-8 (delimitado por comas)”.",
  },
  "Arquivo CSV": { es: "Archivo CSV" },
  "Importando…": { es: "Importando…" },
  "Importar": { es: "Importar" },
  "linha(s) lidas": { es: "línea(s) leídas" },
  "importado(s)": { es: "importado(s)" },
  "já existente(s)": { es: "ya existente(s)" },
  "com erro": { es: "con error" },
  "Linha": { es: "Línea" },
  "Importar outro arquivo": { es: "Importar otro archivo" },
  "Concluir": { es: "Finalizar" },
  // Importação em lotes (porte do DeskcommCRM, PR #5617 de rrfj10).
  "Planilhas grandes são enviadas em lotes de 500 linhas, automaticamente.": {
    es: "Las planillas grandes se envían en lotes de 500 líneas, automáticamente.",
  },
  "Uma linha da planilha é grande demais para importar. Reduza o conteúdo dela e tente novamente. Linha:": {
    es: "Una línea de la planilla es demasiado grande para importar. Reduce su contenido e inténtalo de nuevo. Línea:",
  },
  "Não foi possível enviar o arquivo.": { es: "No se pudo enviar el archivo." },
  "O servidor não respondeu como esperado.": { es: "El servidor no respondió como se esperaba." },
  "Resposta inesperada do servidor.": { es: "Respuesta inesperada del servidor." },
  "Parar depois deste lote": { es: "Detener después de este lote" },
  "Continuar de onde parou": { es: "Continuar desde donde se detuvo" },
  "Importação interrompida.": { es: "Importación interrumpida." },
  "A importação parou no meio.": { es: "La importación se detuvo a mitad." },
  "A importação parou no meio. Os lotes anteriores já foram gravados.": {
    es: "La importación se detuvo a mitad. Los lotes anteriores ya se guardaron.",
  },
  "Ainda não enviadas: a partir da linha": { es: "Aún no enviadas: a partir de la línea" },
  "A importação parou a partir da linha": { es: "La importación se detuvo a partir de la línea" },
  "Recusado a partir da linha": { es: "Rechazado a partir de la línea" },
  "as linhas anteriores já foram gravadas.": { es: "las líneas anteriores ya se guardaron." },
  "Um lote ficou sem confirmação. Os totais de importados e já existentes podem não refletir o que foi gravado antes da falha. Confira os contatos antes de continuar.": {
    es: "Un lote quedó sin confirmación. Los totales de importados y existentes pueden no reflejar lo guardado antes del fallo. Revisa los contactos antes de continuar.",
  },
  "Esse lote pode ter entrado em parte. Confira o funil e importe um novo arquivo apenas com os negócios que faltam.": {
    es: "Este lote puede haberse importado en parte. Revisa el embudo e importa un archivo nuevo solo con los negocios que faltan.",
  },
  "e mais": { es: "y" },
  "— baixe a lista completa.": { es: "más — descarga la lista completa." },
  "Baixar linhas com erro (.csv)": { es: "Descargar líneas con error (.csv)" },
  "Progresso da importação": { es: "Progreso de la importación" },
  "Enviando lote": { es: "Enviando lote" },
  "Lotes enviados:": { es: "Lotes enviados:" },
  "Resolver merge de contatos": { es: "Resolver fusión de contactos" },
  "Comparação dos candidatos detectados. A resolução automática via API ainda não está disponível neste MVP — entre em contato com o admin para mesclar via SQL.": {
    es: "Comparación de los candidatos detectados. La resolución automática vía API todavía no está disponible en este MVP — contacta al admin para fusionar vía SQL.",
  },
  "Nenhum candidato disponível.": { es: "Ningún candidato disponible." },
  "Endpoint de resolução não implementado neste MVP": { es: "Endpoint de resolución no implementado en este MVP" },
  "Resolver via SQL (em breve)": { es: "Resolver vía SQL (próximamente)" },
  "Preencha pelo menos um identificador (email ou telefone).": {
    es: "Completa al menos un identificador (email o teléfono).",
  },
  "CPF (opcional)": { es: "CPF (opcional)" },
  "Criar contato": { es: "Crear contacto" },
  "Trocar contato": { es: "Cambiar contacto" },
  "Sem contato, este lead não recebe WhatsApp nem entra nas automações.": {
    es: "Sin contacto, este lead no recibe WhatsApp ni entra en las automatizaciones.",
  },
  "Procure pelo nome ou telefone": { es: "Busque por nombre o teléfono" },
  "Nenhum contato com esse nome ou telefone.": {
    es: "Ningún contacto con ese nombre o teléfono.",
  },
  "Contato criado": { es: "Contacto creado" },
  // Salvar e iniciar conversa (porte do original #3547).
  "Salvar e iniciar conversa": { es: "Guardar e iniciar conversa" },
  "Contato salvo. Cadastre um telefone para abrir a conversa.": {
    es: "Contacto guardado. Registra un teléfono para abrir la conversación.",
  },
  "Escolha um contato para abrir a conversa.": {
    es: "Elige un contacto para abrir la conversación.",
  },
  "Sem telefone no contato: cadastre um telefone para abrir a conversa.": {
    es: "Sin teléfono en el contacto: registra un teléfono para abrir la conversación.",
  },
  "Não foi possível carregar as sugestões agora.": { es: "No se pudieron cargar las sugerencias ahora." },
  "Não foi possível registrar a decisão.": { es: "No se pudo registrar la decisión." },
  "O assistente ouviu isto na conversa": { es: "El asistente escuchó esto en la conversación" },
  "aguardando você": { es: "esperando tu decisión" },
  "Nada foi salvo ainda. Confira o que a pessoa escreveu e decida.": {
    es: "Nada se guardó todavía. Revisa lo que la persona escribió y decide.",
  },
  "hoje:": { es: "hoy:" },
  "Está certo, salvar": { es: "Está correcto, guardar" },
  "Erro ao carregar timeline.": { es: "Error al cargar la línea de tiempo." },
  "Nenhuma atividade registrada ainda.": { es: "Ninguna actividad registrada todavía." },
  "Todas as origens": { es: "Todos los orígenes" },
  "Importado (CSV)": { es: "Importado (CSV)" },
  "Anúncio da Meta": { es: "Anuncio de Meta" },
  "Anúncio do Google": { es: "Anuncio de Google" },

  // ─── Settings: painel de atualização — histórico multi-versão (merge upstream) ───
  "Da versão": { es: "De la versión" },
  "Este histórico começa na versão": { es: "Este historial comienza en la versión" },
  "e pode não alcançar a que você tem instalada": {
    es: "y puede no alcanzar la que tienes instalada",
  },
  "a última parte pode estar cortada. O texto completo está no arquivo CHANGELOG.md do projeto.": {
    es: "la última parte puede estar cortada. El texto completo está en el archivo CHANGELOG.md del proyecto.",
  },

  // ─── App-root-other: páginas de erro, legais e convite (fora do IdiomaProvider) ───
  "403 — Sem permissão": { es: "403 — Sin permiso" },
  "Você não tem acesso a essa área.": { es: "No tienes acceso a esta área." },
  "Voltar para Conversas": { es: "Volver a Conversaciones" },
  "404 — Página não encontrada": { es: "404 — Página no encontrada" },
  "Verifique o link ou volte para Conversas.": { es: "Verifica el enlace o vuelve a Conversaciones." },
  "500 — Erro interno": { es: "500 — Error interno" },
  "Algo quebrou do nosso lado. Já registramos o ocorrido; tente de novo em instantes.": {
    es: "Algo se rompió de nuestro lado. Ya registramos lo ocurrido; intenta de nuevo en unos instantes.",
  },
  "503 — Em manutenção": { es: "503 — En mantenimiento" },
  "Voltamos em alguns minutos.": { es: "Volvemos en unos minutos." },
  // A recusa por modelo padrão passou a nomear as DUAS topologias: na nuvem o
  // conserto é o script; num Supabase próprio ele não tem Management API para
  // usar, e o caminho são as rotas do app.
  "Este link veio do modelo de e-mail padrão do Supabase, que não fecha o acesso nesta instalação — pedir outro link não resolve. Quem administra o sistema precisa configurar os modelos de e-mail: na nuvem do Supabase, com ":
    {
      es: "Este enlace vino de la plantilla de correo predeterminada de Supabase, que no cierra el acceso en esta instalación — pedir otro enlace no lo resuelve. Quien administra el sistema necesita configurar las plantillas de correo: en la nube de Supabase, con ",
    },
  "; num Supabase próprio, apontando GOTRUE_MAILER_TEMPLATES_* para as rotas /email-templates/ do app.":
    {
      es: "; en un Supabase propio, apuntando GOTRUE_MAILER_TEMPLATES_* a las rutas /email-templates/ de la app.",
    },
  "Conta suspensa": { es: "Cuenta suspendida" },
  // Tela irmã de `/account-suspended`: quem TINHA acesso e não tem mais.
  "Acesso revogado": { es: "Acceso revocado" },
  "Seu acesso a esta organização foi retirado. Se você acredita que isso é um engano, fale com quem administra a empresa — só ela pode devolvê-lo.":
    {
      es: "Tu acceso a esta organización fue retirado. Si crees que es un error, habla con quien administra la empresa — solo ella puede devolvértelo.",
    },
  "Seu acesso a esta organização foi retirado. Fale com quem administra a empresa — criar uma organização nova não devolve o acesso.":
    {
      es: "Tu acceso a esta organización fue retirado. Habla con quien administra la empresa — crear una organización nueva no devuelve el acceso.",
    },
  "Sua conta está suspensa. Entre em contato com": {
    es: "Tu cuenta está suspendida. Contacta a",
  },
  "para mais informações.": { es: "para más información." },
  "Sua conta está suspensa. Fale com quem administra este sistema para saber o motivo e como reativá-la.": {
    es: "Tu cuenta está suspendida. Habla con quien administra este sistema para saber el motivo y cómo reactivarla.",
  },

  "Como esta instalação do": { es: "Cómo esta instalación de" },
  "trata dados pessoais.": { es: "trata los datos personales." },
  "1. Quem é o controlador": { es: "1. Quién es el responsable" },
  "O controlador dos dados tratados aqui é": { es: "El responsable de los datos tratados aquí es" },
  "quem instalou e opera este sistema. Os autores do software não têm acesso a este servidor nem aos dados guardados nele, e não são controladores nem operadores desses dados.": {
    es: "quien instaló y opera este sistema. Los autores del software no tienen acceso a este servidor ni a los datos guardados en él, y no son responsables ni encargados de esos datos.",
  },
  "2. Que dados são tratados": { es: "2. Qué datos son tratados" },
  "De quem é atendido:": { es: "De quien es atendido:" },
  "nome, telefone, e-mail quando informado, conteúdo das conversas, arquivos enviados (imagens, áudios, documentos) e o histórico de negócios.": {
    es: "nombre, teléfono, correo electrónico cuando se informa, contenido de las conversaciones, archivos enviados (imágenes, audios, documentos) y el historial de negocios.",
  },
  "De quem usa o sistema:": { es: "De quien usa el sistema:" },
  "nome, e-mail, papel de acesso e registro das ações realizadas.": {
    es: "nombre, correo electrónico, rol de acceso y registro de las acciones realizadas.",
  },
  "3. Para que são usados": { es: "3. Para qué se usan" },
  "Para atender, responder, registrar o andamento do atendimento e organizar a relação comercial — inclusive por agentes de inteligência artificial que atuam sob as regras configuradas pelo operador. Registros de ação são mantidos para auditoria e segurança.": {
    es: "Para atender, responder, registrar el avance de la atención y organizar la relación comercial — incluso por agentes de inteligencia artificial que actúan bajo las reglas configuradas por el operador. Los registros de acción se mantienen para auditoría y seguridad.",
  },
  "4. Com quem são compartilhados": { es: "4. Con quién se comparten" },
  "Os dados ficam no servidor do operador. Para funcionar, o sistema se comunica com terceiros escolhidos e contratados pelo operador:": {
    es: "Los datos permanecen en el servidor del operador. Para funcionar, el sistema se comunica con terceros elegidos y contratados por el operador:",
  },
  "a plataforma de mensagens usada para conversar com o cliente;": {
    es: "la plataforma de mensajería usada para conversar con el cliente;",
  },
  "o provedor de inteligência artificial contratado pelo operador, que recebe o trecho da conversa necessário para gerar a resposta;": {
    es: "el proveedor de inteligencia artificial contratado por el operador, que recibe el fragmento de la conversación necesario para generar la respuesta;",
  },
  "o provedor de infraestrutura onde o servidor está hospedado.": {
    es: "el proveedor de infraestructura donde el servidor está alojado.",
  },
  "Os dados não são vendidos nem cedidos para publicidade de terceiros.": {
    es: "Los datos no se venden ni se ceden para publicidad de terceros.",
  },
  "5. Por quanto tempo": { es: "5. Por cuánto tiempo" },
  "Conversas e registros de negócio são mantidos enquanto houver relação com o cliente ou obrigação legal de guarda. Arquivos de mídia têm prazo próprio, configurado pelo operador. Registros de auditoria são mantidos por período mais longo, por serem prova de quem fez o quê.": {
    es: "Las conversaciones y registros de negocio se mantienen mientras haya relación con el cliente u obligación legal de conservación. Los archivos multimedia tienen un plazo propio, configurado por el operador. Los registros de auditoría se mantienen por un período más largo, por ser prueba de quién hizo qué.",
  },
  "6. Seus direitos": { es: "6. Tus derechos" },
  "A LGPD garante a você confirmar se há tratamento, acessar seus dados, corrigir dados incompletos ou desatualizados, pedir anonimização ou eliminação, saber com quem foram compartilhados e revogar consentimento.": {
    es: "La LGPD te garantiza confirmar si hay tratamiento, acceder a tus datos, corregir datos incompletos o desactualizados, pedir anonimización o eliminación, saber con quién fueron compartidos y revocar el consentimiento.",
  },
  "O sistema atende esses pedidos por um fluxo próprio: a exportação reúne o que existe sobre a pessoa, e a anonimização remove a identificação preservando o histórico de atendimento — por isso ela": {
    es: "El sistema atiende esos pedidos por un flujo propio: la exportación reúne lo que existe sobre la persona, y la anonimización elimina la identificación preservando el historial de atención — por eso ella",
  },
  "não pode ser desfeita": { es: "no se puede deshacer" },
  "7. Segurança": { es: "7. Seguridad" },
  "O acesso é controlado por conta, senha e papel, com verificação em duas etapas obrigatória para administradores. Cada organização hospedada só enxerga os próprios dados, e as chaves de integração são guardadas cifradas.": {
    es: "El acceso es controlado por cuenta, contraseña y rol, con verificación en dos pasos obligatoria para administradores. Cada organización alojada solo ve sus propios datos, y las claves de integración se guardan cifradas.",
  },
  "8. Integração com o Google Agenda": { es: "8. Integración con Google Calendar" },
  "A conexão é opcional e depende da autorização do titular da Conta do Google. O CRM identifica a conta conectada e consulta a lista de agendas, seus identificadores, fuso horário e permissões. O usuário escolhe quais agendas contam como ocupação e qual agenda permite publicar os novos compromissos do CRM.": {
    es: "La conexión es opcional y depende de la autorización del titular de la Cuenta de Google. El CRM identifica la cuenta conectada y consulta la lista de calendarios, sus identificadores, zona horaria y permisos. El usuario elige qué calendarios cuentan como ocupación y cuál permite publicar las nuevas citas del CRM.",
  },
  "A integração consulta eventos e horários para evitar conflitos. Para compromissos vinculados ao CRM, consulta e sincroniza os dados necessários para criar, remarcar e cancelar compromissos, como título, data, hora, situação, local, observações, convidados e informações de videoconferência, quando presentes. Os intervalos de ocupação dos eventos externos são guardados no CRM sem o título do evento externo. A permissão de leitura não permite alterar configurações ou compartilhamento das agendas.": {
    es: "La integración consulta eventos y horarios para evitar conflictos. Para las citas vinculadas al CRM, consulta y sincroniza los datos necesarios para crear, reprogramar y cancelar citas, como título, fecha, hora, estado, lugar, observaciones, invitados e información de videoconferencia, cuando exista. Los intervalos de ocupación de los eventos externos se guardan en el CRM sin el título del evento externo. El permiso de lectura no permite modificar la configuración ni el uso compartido de los calendarios.",
  },
  "Os dados são usados para disponibilizar e manter as funções de agenda solicitadas pelo usuário. O CRM envia os dados do compromisso para a agenda Google de destino escolhida e faz novas consultas para reconciliar alterações e evitar duplicações. A visibilidade e o acesso ao evento no Google também dependem do compartilhamento configurado pelo titular da agenda.": {
    es: "Los datos se usan para ofrecer y mantener las funciones de agenda solicitadas por el usuario. El CRM envía los datos de la cita al calendario de Google de destino elegido y realiza nuevas consultas para reconciliar cambios y evitar duplicaciones. La visibilidad y el acceso al evento en Google también dependen del uso compartido configurado por el titular del calendario.",
  },
  "As credenciais de integração são armazenadas cifradas. No CRM, o acesso depende do vínculo com a organização e do papel de acesso. Os dados de agenda não são vendidos nem cedidos para publicidade de terceiros. O uso e a transferência das informações recebidas das APIs do Google seguem a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.": {
    es: "Las credenciales de integración se almacenan cifradas. En el CRM, el acceso depende del vínculo con la organización y del rol de acceso. Los datos de agenda no se venden ni se ceden para publicidad de terceros. El uso y la transferencia de la información recibida de las API de Google siguen la Política de Datos de Usuario de los Servicios de API de Google, incluidos los requisitos de Uso Limitado.",
  },
  "Consulte a política do Google.": { es: "Consulta la política de Google." },
  "O usuário pode desconectar sua agenda pelo CRM ou revogar a autorização nas configurações da Conta do Google. A desconexão no CRM remove as credenciais e os registros locais de agendas conectadas e de ocupação externa associados à conexão. Ela não apaga automaticamente os compromissos nem o histórico de atendimento já registrados no CRM. Pedidos de acesso, correção e eliminação seguem os canais de atendimento e a política de retenção da organização.": {
    es: "El usuario puede desconectar su calendario desde el CRM o revocar la autorización en la configuración de la Cuenta de Google. La desconexión en el CRM elimina las credenciales y los registros locales de calendarios conectados y de ocupación externa asociados a la conexión. No borra automáticamente las citas ni el historial de atención ya registrados en el CRM. Las solicitudes de acceso, corrección y eliminación siguen los canales de atención y la política de retención de la organización.",
  },
  "Não usamos dados recebidos das APIs do Google Workspace, incluindo dados brutos, agregados, anonimizados ou derivados, para desenvolver, treinar, ajustar ou melhorar modelos generalizados de inteligência artificial ou aprendizado de máquina. Não vendemos nem transferimos esses dados a terceiros para essas finalidades. Essa restrição também se aplica aos provedores de IA utilizados pelo operador.": {
    es: "No usamos datos recibidos de las API de Google Workspace, incluidos datos brutos, agregados, anonimizados o derivados, para desarrollar, entrenar, ajustar o mejorar modelos generalizados de inteligencia artificial o aprendizaje automático. No vendemos ni transferimos estos datos a terceros para esos fines. Esta restricción también se aplica a los proveedores de IA utilizados por el operador.",
  },
  "Quando recursos de IA participam do agendamento solicitado pelo usuário, os provedores contratados pelo operador podem receber o resultado necessário das ferramentas do CRM, como horários disponíveis e informações do compromisso relacionado à conversa. Esse processamento serve à funcionalidade solicitada, sem treinamento de modelos generalizados. Os títulos dos eventos externos não são necessários para calcular a disponibilidade e não são incluídos nesse resultado. As credenciais OAuth do Google não são enviadas aos modelos de IA.": {
    es: "Cuando los recursos de IA participan en la programación solicitada por el usuario, los proveedores contratados por el operador pueden recibir el resultado necesario de las herramientas del CRM, como horarios disponibles e información de la cita relacionada con la conversación. Este procesamiento sirve a la funcionalidad solicitada, sin entrenar modelos generalizados. Los títulos de los eventos externos no son necesarios para calcular la disponibilidad y no se incluyen en ese resultado. Las credenciales OAuth de Google no se envían a los modelos de IA.",
  },
  "O armazenamento do CRM no servidor do operador não significa que toda a IA seja executada localmente. Os recursos habilitados podem utilizar APIs externas. O operador deve utilizar provedores e configurações compatíveis com o Uso Limitado, sem autorizar treinamento com dados do Google. Os prazos de retenção do provedor seguem o contrato e as configurações aplicáveis; esta política não promete retenção zero nem execução offline quando essas condições não estiverem efetivamente contratadas e configuradas.": {
    es: "El almacenamiento del CRM en el servidor del operador no significa que toda la IA se ejecute localmente. Los recursos habilitados pueden utilizar API externas. El operador debe utilizar proveedores y configuraciones compatibles con el Uso Limitado, sin autorizar el entrenamiento con datos de Google. Los plazos de retención del proveedor dependen del contrato y de las configuraciones aplicables; esta política no promete retención cero ni ejecución sin conexión cuando esas condiciones no estén efectivamente contratadas y configuradas.",
  },
  "9. Encarregado e contato": { es: "9. Encargado y contacto" },
  "Organização do atendimento, dos contatos e da agenda da equipe profissional.": { es: "Organización de la atención, los contactos y la agenda del equipo profesional." },
  "Sistema utilizado exclusivamente pela equipe de": { es: "Sistema utilizado exclusivamente por el equipo de" },
  "para organizar contatos, acompanhar atendimentos e gerenciar compromissos. O acesso aos cadastros e à operação do sistema exige uma conta autorizada.": { es: "para organizar contactos, dar seguimiento a la atención y gestionar citas. El acceso a los registros y al funcionamiento del sistema requiere una cuenta autorizada." },
  "Acessar o CRM": { es: "Acceder al CRM" },
  "Integração opcional com o Google Agenda": { es: "Integración opcional con Google Calendar" },
  "O profissional pode conectar sua Conta do Google, mediante autorização, e escolher quais agendas serão usadas para consultar disponibilidade e qual receberá os compromissos do CRM.": { es: "El profesional puede conectar su Cuenta de Google, mediante autorización, y elegir qué calendarios se usarán para consultar disponibilidad y cuál recibirá las citas del CRM." },
  "A integração consulta agendas e horários ocupados para evitar conflitos. Ela cria, atualiza e cancela eventos vinculados aos compromissos do CRM na agenda de destino escolhida e reconcilia as alterações desses eventos.": { es: "La integración consulta calendarios y horarios ocupados para evitar conflictos. Crea, actualiza y cancela eventos vinculados a las citas del CRM en el calendario de destino elegido y reconcilia los cambios de esos eventos." },
  "A conexão pode ser removida pelo CRM ou revogada na Conta do Google. A política de privacidade descreve os dados acessados, sua finalidade, armazenamento, compartilhamento e remoção da conexão.": { es: "La conexión se puede eliminar desde el CRM o revocar en la Cuenta de Google. La política de privacidad describe los datos a los que se accede, su finalidad, almacenamiento, uso compartido y eliminación de la conexión." },
  "Para informações sobre o aplicativo e privacidade:": { es: "Para información sobre la aplicación y la privacidad:" },
  "Para exercer seus direitos ou tirar dúvidas sobre privacidade, fale com o encarregado de dados:": {
    es: "Para ejercer tus derechos o resolver dudas sobre privacidad, habla con el encargado de datos:",
  },
  "O operador ainda não publicou um endereço de contato do encarregado de dados nesta instalação. Os pedidos devem ser feitos pelos canais de atendimento da própria organização.": {
    es: "El operador aún no ha publicado una dirección de contacto del encargado de datos en esta instalación. Los pedidos deben hacerse por los canales de atención de la propia organización.",
  },

  "As regras de uso desta instalação do": { es: "Las reglas de uso de esta instalación de" },
  "1. Quem é quem": { es: "1. Quién es quién" },
  "O": { es: "El" },
  "é um software de código aberto instalado e operado por": {
    es: "es un software de código abierto instalado y operado por",
  },
  "daqui em diante": { es: "de aquí en adelante" },
  "o operador": { es: "el operador" },
  "É o operador quem mantém este servidor, decide como o sistema é usado e responde pelos dados tratados aqui.": {
    es: "Es el operador quien mantiene este servidor, decide cómo se usa el sistema y responde por los datos tratados aquí.",
  },
  "Os autores e mantenedores do software não operam esta instalação, não têm acesso a este servidor nem aos dados nele guardados, e não são parte da relação entre o operador e você. Qualquer pedido sobre uso, cobrança, suporte ou dados deve ser dirigido ao operador.": {
    es: "Los autores y mantenedores del software no operan esta instalación, no tienen acceso a este servidor ni a los datos en él guardados, y no son parte de la relación entre el operador y tú. Cualquier pedido sobre uso, cobro, soporte o datos debe dirigirse al operador.",
  },
  "2. O que o sistema faz": { es: "2. Qué hace el sistema" },
  "organiza atendimento e vendas: recebe e envia mensagens pelos canais que o operador conectar, registra contatos e negócios, e permite que agentes de inteligência artificial atendam junto com pessoas, sob as regras que o operador configurar.": {
    es: "organiza atención y ventas: recibe y envía mensajes por los canales que el operador conecte, registra contactos y negocios, y permite que agentes de inteligencia artificial atiendan junto con personas, bajo las reglas que el operador configure.",
  },
  "3. Sua conta": { es: "3. Tu cuenta" },
  "O acesso é pessoal. Você é responsável por manter sua senha em segredo e pelo que for feito com a sua conta. Contas de administrador exigem verificação em duas etapas. Avise o operador imediatamente se suspeitar de acesso indevido.": {
    es: "El acceso es personal. Eres responsable de mantener tu contraseña en secreto y de lo que se haga con tu cuenta. Las cuentas de administrador exigen verificación en dos pasos. Avisa al operador de inmediato si sospechas de un acceso indebido.",
  },
  "4. Uso aceitável": { es: "4. Uso aceptable" },
  "Ao usar este sistema, você concorda em não:": { es: "Al usar este sistema, aceptas no:" },
  "enviar mensagens não solicitadas em massa, nem burlar pedidos de descadastro;": {
    es: "enviar mensajes no solicitados en masa, ni burlar pedidos de baja;",
  },
  "usar os dados de clientes para finalidade diferente da que os originou;": {
    es: "usar los datos de clientes para un fin diferente del que los originó;",
  },
  "tentar acessar dados de outra organização hospedada nesta instalação;": {
    es: "intentar acceder a datos de otra organización alojada en esta instalación;",
  },
  "violar os termos dos serviços conectados, como as regras da plataforma de mensagens.": {
    es: "violar los términos de los servicios conectados, como las reglas de la plataforma de mensajería.",
  },
  "O sistema respeita pedidos de parada enviados pelos clientes: quem pedir para não receber mais mensagens é bloqueado automaticamente para envios.": {
    es: "El sistema respeta los pedidos de detención enviados por los clientes: quien pida no recibir más mensajes queda bloqueado automáticamente para envíos.",
  },
  "5. Conteúdo e dados": { es: "5. Contenido y datos" },
  "Os dados inseridos aqui — contatos, conversas, negócios, arquivos — pertencem ao operador e às pessoas a que se referem. O tratamento desses dados é descrito na": {
    es: "Los datos ingresados aquí — contactos, conversaciones, negocios, archivos — pertenecen al operador y a las personas a las que se refieren. El tratamiento de esos datos se describe en la",
  },
  "Respostas geradas por inteligência artificial podem conter erros. Elas não substituem conferência humana em decisões que envolvam preço, prazo, saúde, crédito ou obrigação legal.": {
    es: "Las respuestas generadas por inteligencia artificial pueden contener errores. No sustituyen la verificación humana en decisiones que involucren precio, plazo, salud, crédito u obligación legal.",
  },
  "6. Disponibilidade e garantias": { es: "6. Disponibilidad y garantías" },
  "Este sistema roda em servidor do operador e depende de serviços de terceiros para funcionar. O software é distribuído “como está”, sem garantia de funcionamento ininterrupto ou de adequação a uma finalidade específica. Interrupções, falhas de terceiros e perda de dados por causas fora do controle do operador não geram obrigação de indenizar, salvo quando a lei determinar.": {
    es: "Este sistema corre en el servidor del operador y depende de servicios de terceros para funcionar. El software se distribuye “tal cual”, sin garantía de funcionamiento ininterrumpido o de adecuación a una finalidad específica. Interrupciones, fallas de terceros y pérdida de datos por causas fuera del control del operador no generan obligación de indemnizar, salvo cuando la ley lo determine.",
  },
  "7. Encerramento": { es: "7. Terminación" },
  "O operador pode suspender ou encerrar o seu acesso em caso de descumprimento destes termos. Você pode pedir o encerramento da sua conta a qualquer momento. O encerramento do acesso não apaga automaticamente os registros de atendimento, que seguem as regras de retenção descritas na Política de Privacidade.": {
    es: "El operador puede suspender o terminar tu acceso en caso de incumplimiento de estos términos. Puedes pedir la terminación de tu cuenta en cualquier momento. La terminación del acceso no borra automáticamente los registros de atención, que siguen las reglas de retención descritas en la Política de Privacidad.",
  },
  "8. Mudanças": { es: "8. Cambios" },
  "O operador pode atualizar estes termos. Mudanças relevantes devem ser comunicadas antes de passarem a valer.": {
    es: "El operador puede actualizar estos términos. Los cambios relevantes deben comunicarse antes de entrar en vigor.",
  },
  "9. Contato": { es: "9. Contacto" },
  "Falar com o operador": { es: "Hablar con el operador" },
  "pelos canais de atendimento da própria organização": {
    es: "por los canales de atención de la propia organización",
  },

  "Muitas tentativas": { es: "Demasiados intentos" },
  "Aguarde alguns minutos e abra o link do convite de novo.": {
    es: "Espera unos minutos y abre el enlace de la invitación de nuevo.",
  },
  "Convite inválido ou expirado": { es: "Invitación inválida o vencida" },
  "Este link venceu ou não vale mais. Peça um novo convite a quem convidou você.": {
    es: "Este enlace venció o ya no es válido. Pide una nueva invitación a quien te invitó.",
  },
  "Você foi convidado": { es: "Fuiste invitado" },
  "Para aceitar o convite como": { es: "Para aceptar la invitación como" },
  "faça login com o email": { es: "inicia sesión con el correo" },
  "Fazer login": { es: "Iniciar sesión" },
  "Ainda não tenho conta": { es: "Todavía no tengo cuenta" },
  "Email não corresponde": { es: "El correo no coincide" },
  "Você está logado como": { es: "Estás conectado como" },
  "mas o convite foi enviado para": { es: "pero la invitación fue enviada a" },
  "Saia e faça login com o email correto.": { es: "Cierra sesión e inicia con el correo correcto." },
  "Aceitar convite": { es: "Aceptar invitación" },
  "Você foi convidado para entrar como": { es: "Fuiste invitado a entrar como" },
  "Confirme abaixo para ativar seu acesso.": { es: "Confirma abajo para activar tu acceso." },

  // ─── LGPD: solicitações (fila, ficha, SLA, aprovação, prévia, auditoria) ───
  "Solicitações LGPD": { es: "Solicitudes LGPD" },
  "Anonimizações e solicitações de dados de titulares. Apenas admins.": {
    es: "Anonimizaciones y solicitudes de datos de titulares. Solo admins.",
  },
  "agora": { es: "ahora" },
  "min atrás": { es: "min atrás" },
  "h atrás": { es: "h atrás" },
  "d atrás": { es: "d atrás" },
  "d atrasado": { es: "d atrasado" },
  "atrasado hoje": { es: "atrasado hoy" },
  "Status: todos": { es: "Estado: todos" },
  "Revisão pendente": { es: "Revisión pendiente" },
  "Anonimização cliente": { es: "Anonimización cliente" },
  "Solicitação dados": { es: "Solicitud de datos" },
  "Anonimização tenant": { es: "Anonimización tenant" },
  "SLA: todos": { es: "SLA: todos" },
  "Alerta": { es: "Alerta" },
  "solicitação": { es: "solicitud" },
  "solicitações": { es: "solicitudes" },
  "Sujeito": { es: "Sujeto" },
  "Cliente anonimizado": { es: "Cliente anonimizado" },
  "Sem contato vinculado": { es: "Sin contacto vinculado" },
  "Loja inteira": { es: "Tienda completa" },
  "vence amanhã": { es: "vence mañana" },
  "faltam": { es: "faltan" },
  "vencido há": { es: "vencido hace" },
  "Vence": { es: "Vence" },
  "Erro ao carregar solicitações.": { es: "Error al cargar solicitudes." },
  "Nenhuma solicitação LGPD": { es: "Ninguna solicitud LGPD" },
  "Solicitações de dados e anonimizações aparecerão aqui.": {
    es: "Las solicitudes de datos y anonimizaciones aparecerán aquí.",
  },
  "Anterior": { es: "Anterior" },
  "Próxima": { es: "Siguiente" },
  "solicitação crítica": { es: "solicitud crítica" },
  "solicitações críticas": { es: "solicitudes críticas" },
  "SLA vencido ou inferior a 2 dias. Ação imediata requerida.": {
    es: "SLA vencido o inferior a 2 días. Acción inmediata requerida.",
  },
  "solicitação em alerta": { es: "solicitud en alerta" },
  "solicitações em alerta": { es: "solicitudes en alerta" },
  "mais de 50% do prazo consumido.": { es: "más del 50% del plazo consumido." },
  "Solicitações": { es: "Solicitudes" },
  "Solicitação de dados": { es: "Solicitud de datos" },
  "Recebido em": { es: "Recibido el" },
  "às": { es: "a las" },
  "Vence em": { es: "Vence el" },
  "Relatório de exportação disponível (expira em 72h).": {
    es: "Informe de exportación disponible (expira en 72h).",
  },
  "Baixar PDF": { es: "Descargar PDF" },
  "Linha do tempo SLA": { es: "Línea de tiempo SLA" },
  "SLA não definido.": { es: "SLA no definido." },
  "ID completo": { es: "ID completo" },
  "Concluído em": { es: "Concluido el" },
  "Aprovar export": { es: "Aprobar exportación" },
  "Aprovar exportação de dados": { es: "Aprobar exportación de datos" },
  "Ao confirmar, esta solicitação será colocada em fila para exportação dos dados do titular. A ação não pode ser desfeita.": {
    es: "Al confirmar, esta solicitud se pondrá en cola para exportar los datos del titular. La acción no se puede deshacer.",
  },
  "Aprovar anonimização": { es: "Aprobar anonimización" },
  "Aprovar anonimização de contato": { es: "Aprobar anonimización de contacto" },
  "Ao confirmar, todos os dados pessoais do titular serão anonimizados (irreversível). O histórico de timestamps é preservado.": {
    es: "Al confirmar, todos los datos personales del titular serán anonimizados (irreversible). El historial de timestamps se conserva.",
  },
  "Aprovar anonimização (tenant)": { es: "Aprobar anonimización (tenant)" },
  "Aprovar anonimização de tenant": { es: "Aprobar anonimización de tenant" },
  "Ao confirmar, todos os dados pessoais do tenant serão anonimizados (irreversível). Esta ação afeta todos os contatos do tenant.": {
    es: "Al confirmar, todos los datos personales del tenant serán anonimizados (irreversible). Esta acción afecta a todos los contactos del tenant.",
  },
  "Aprovação registrada — request mudou para processing": {
    es: "Aprobación registrada — la solicitud pasó a processing",
  },
  "Falha ao aprovar a solicitação. Tente novamente.": {
    es: "Fallo al aprobar la solicitud. Intenta de nuevo.",
  },
  "Justificativa": { es: "Justificación" },
  "mínimo 10 caracteres": { es: "mínimo 10 caracteres" },
  "Descreva o motivo da aprovação manual desta solicitação…": {
    es: "Describe el motivo de la aprobación manual de esta solicitud…",
  },
  "Aprovando…": { es: "Aprobando…" },
  "Confirmar aprovação": { es: "Confirmar aprobación" },
  // Lote 14: textos simples da fila e do pedido (prazo, situação, apagar dados).
  "Apagar dados do paciente": { es: "Eliminar datos del paciente" },
  "Apagar dados da loja": { es: "Eliminar datos de la tienda" },
  "Aguardando revisão": { es: "Esperando revisión" },
  "Em dia": { es: "Al día" },
  "Urgência": { es: "Urgencia" },
  "pedido urgente": { es: "solicitud urgente" },
  "pedidos urgentes": { es: "solicitudes urgentes" },
  "prazo vencido ou vencendo em até 2 dias.": { es: "plazo vencido o que vence en hasta 2 días." },
  "pedido pede atenção": { es: "solicitud requiere atención" },
  "pedidos pedem atenção": { es: "solicitudes requieren atención" },
  "já passou da metade do prazo.": { es: "ya pasó la mitad del plazo." },
  "Registrado pela equipe": { es: "Registrado por el equipo" },
  "Loja (Nuvemshop)": { es: "Tienda (Nuvemshop)" },
  "Sem prazo definido.": { es: "Sin plazo definido." },
  "Abrir a ficha do paciente": { es: "Abrir la ficha del paciente" },
  "Código do cliente na loja": { es: "Código del cliente en la tienda" },
  "Código do pedido": { es: "Código de la solicitud" },
  "dias úteis": { es: "días hábiles" },
  "Aprovar a cópia dos dados": { es: "Aprobar la copia de los datos" },
  "Aprovar a cópia dos dados de": { es: "Aprobar la copia de los datos de" },
  "Ao confirmar, o relatório com os dados desta pessoa começa a ser montado. A aprovação não pode ser desfeita.": { es: "Al confirmar, se empieza a preparar el informe con los datos de esta persona. La aprobación no se puede deshacer." },
  "Apagar os dados de": { es: "Eliminar los datos de" },
  "Ao confirmar, nome, telefone, e-mail e CPF desta pessoa são apagados e as conversas são redigidas. Não dá para desfazer. As datas do histórico ficam.": { es: "Al confirmar, se eliminan el nombre, teléfono, correo y documento de esta persona y se ocultan las conversaciones. No se puede deshacer. Las fechas del historial se conservan." },
  "Ao confirmar, os dados pessoais de todos os clientes da loja são apagados. Não dá para desfazer.": { es: "Al confirmar, se eliminan los datos personales de todos los clientes de la tienda. No se puede deshacer." },
  "Aprovado. O pedido está em andamento; esta tela se atualiza sozinha.": { es: "Aprobado. La solicitud está en curso; esta pantalla se actualiza sola." },
  "Apagar permanentemente": { es: "Eliminar permanentemente" },
  "Pedido de cópia dos dados recebido": { es: "Solicitud de copia de los datos recibida" },
  "Pedido para apagar dados recebido": { es: "Solicitud para eliminar datos recibida" },
  "Pedido para apagar dados da loja recebido": { es: "Solicitud para eliminar datos de la tienda recibida" },
  "Pedido aprovado": { es: "Solicitud aprobada" },
  "Prévia dos dados aberta": { es: "Vista previa de los datos abierta" },
  "Relatório gerado": { es: "Informe generado" },
  "Relatório entregue": { es: "Informe entregado" },
  "Falha ao gerar o relatório": { es: "Fallo al generar el informe" },
  "Apagamento concluído": { es: "Eliminación concluida" },
  "Falha ao apagar os dados": { es: "Fallo al eliminar los datos" },
  "Contato já estava anonimizado": { es: "El contacto ya estaba anonimizado" },
  "Nenhum dado desta pessoa no CRM": { es: "Ningún dato de esta persona en el CRM" },
  "Dados da loja apagados": { es: "Datos de la tienda eliminados" },
  "Aviso de prazo enviado": { es: "Aviso de plazo enviado" },
  "pessoa da equipe": { es: "persona del equipo" },
  "sistema": { es: "sistema" },
  // Pedido do titular registrado pela equipe, e a entrega em mãos.
  "Registrar pedido": { es: "Registrar solicitud" },
  "Pedido registrado. Prazo:": { es: "Solicitud registrada. Plazo:" },
  "Não foi possível registrar o pedido. Tente de novo.": { es: "No se pudo registrar la solicitud. Inténtelo de nuevo." },
  "Registrar pedido do titular": { es: "Registrar solicitud del titular" },
  "Use quando a pessoa pedir os próprios dados, ou o apagamento deles, por WhatsApp, e-mail, telefone ou pessoalmente. O prazo legal conta do dia em que ela pediu.": { es: "Úselo cuando la persona pida sus propios datos, o que se eliminen, por WhatsApp, correo, teléfono o en persona. El plazo legal cuenta desde el día en que lo pidió." },
  "De quem é o pedido": { es: "De quién es la solicitud" },
  "O que a pessoa pediu": { es: "Qué pidió la persona" },
  "Cópia dos dados": { es: "Copia de los datos" },
  "Apagar os dados (anonimização)": { es: "Eliminar los datos (anonimización)" },
  "Registrar não apaga nada. A anonimização só acontece depois que um administrador aprovar este pedido, e não pode ser desfeita.": { es: "Registrar no elimina nada. La anonimización solo ocurre después de que un administrador apruebe esta solicitud, y no se puede deshacer." },
  "Como o pedido chegou": { es: "Cómo llegó la solicitud" },
  "Dia em que a pessoa pediu": { es: "Día en que la persona lo pidió" },
  "A data em que o pedido chegou não pode estar no futuro.": { es: "La fecha en que llegó la solicitud no puede estar en el futuro." },
  "E-mail para enviar o relatório": { es: "Correo para enviar el informe" },
  "Sem e-mail, o relatório fica pronto para baixar e entregar em mãos.": { es: "Sin correo, el informe queda listo para descargar y entregar en mano." },
  "Abrir o pedido em aberto": { es: "Abrir la solicitud abierta" },
  "Registrando…": { es: "Registrando…" },
  "Pedido marcado como entregue.": { es: "Solicitud marcada como entregada." },
  "Não foi possível marcar como entregue. Tente de novo.": { es: "No se pudo marcar como entregada. Inténtelo de nuevo." },
  "Marcar como entregue": { es: "Marcar como entregada" },
  "Marcar o relatório como entregue": { es: "Marcar el informe como entregado" },
  "Confirme só depois que a pessoa recebeu o relatório. O pedido passa a Concluído, o prazo para de contar, e fica registrado quem entregou, quando e como.": { es: "Confirme solo después de que la persona haya recibido el informe. La solicitud pasa a Concluido, el plazo deja de contar y queda registrado quién lo entregó, cuándo y cómo." },
  "Como foi entregue": { es: "Cómo se entregó" },
  "Em mãos, pessoalmente": { es: "En mano, en persona" },
  "Por e-mail, enviado pela equipe": { es: "Por correo, enviado por el equipo" },
  "Pelo WhatsApp": { es: "Por WhatsApp" },
  "Gravando…": { es: "Guardando…" },
  "Confirmar entrega": { es: "Confirmar entrega" },
  "Chegou por": { es: "Llegó por" },
  "Observação da entrega": { es: "Observación de la entrega" },
  "Pessoalmente": { es: "En persona" },
  "Este contato já foi anonimizado. Não há mais dados dele para um pedido novo.": { es: "Este contacto ya fue anonimizado. Ya no hay datos suyos para una solicitud nueva." },
  "Este contato já tem um pedido igual em aberto.": { es: "Este contacto ya tiene una solicitud igual abierta." },
  "Só um pedido de dados em revisão pendente pode ser marcado como entregue.": { es: "Solo una solicitud de datos en revisión pendiente puede marcarse como entregada." },
  "Esta solicitação mudou de estado. Atualize a página.": { es: "Esta solicitud cambió de estado. Actualice la página." },
  "Não foi possível ler a solicitação.": { es: "No se pudo leer la solicitud." },
  "Pré-visualizar dados": { es: "Previsualizar datos" },
  "Prévia de dados do titular": { es: "Vista previa de datos del titular" },
  "Falha ao carregar prévia.": { es: "Fallo al cargar la vista previa." },
  "Nenhum dado local encontrado para este titular.": {
    es: "No se encontró ningún dato local para este titular.",
  },
  "presente (valor ocultado)": { es: "presente (valor oculto)" },
  "Mensagens (total)": { es: "Mensajes (total)" },
  "Atividades": { es: "Actividades" },
  "Entradas de auditoria": { es: "Entradas de auditoría" },
  "Consentimentos": { es: "Consentimientos" },
  "Ocultar amostra": { es: "Ocultar muestra" },
  "Expandir amostra (10 itens por categoria)": { es: "Expandir muestra (10 ítems por categoría)" },
  "Mensagens (recentes)": { es: "Mensajes (recientes)" },
  "Gerado em": { es: "Generado el" },
  "mascarada": { es: "enmascarada" },
  "não exibido": { es: "no mostrado" },
  "Carregando auditoria…": { es: "Cargando auditoría…" },
  "Revisão intermediária": { es: "Revisión intermedia" },
  "Entrega ao titular": { es: "Entrega al titular" },
  "Processamento": { es: "Procesamiento" },
  "Anonimização concluída": { es: "Anonimización concluida" },
  "d restantes": { es: "d restantes" },
  "vence hoje": { es: "vence hoy" },
  "d em atraso": { es: "d de atraso" },

  // ─── Team: membros, convites, atendentes e roteamento ───
  "Gestão de membros, roles e atendimento do tenant.": {
    es: "Gestión de miembros, roles y atención del tenant.",
  },
  "Convidar membros": { es: "Invitar miembros" },
  "Membros": { es: "Miembros" },
  "A gestão de atendimento está disponível para gerentes e administradores.": {
    es: "La gestión de atención está disponible para gerentes y administradores.",
  },
  "Cole até 20 emails (um por linha) e escolha a role compartilhada.": {
    es: "Pega hasta 20 correos (uno por línea) y elige el rol compartido.",
  },
  "Adicione ao menos um email.": { es: "Agrega al menos un correo." },
  "Máximo 20 emails por convite.": { es: "Máximo 20 correos por invitación." },
  "convite(s) enviado(s)": { es: "invitación(es) enviada(s)" },
  "falha(s).": { es: "falla(s)." },
  "Enviando…": { es: "Enviando…" },
  "Enviar convites": { es: "Enviar invitaciones" },
  "Enviados": { es: "Enviados" },
  "Email enviado.": { es: "Correo enviado." },
  "O e-mail não saiu. Copie o link e envie você.": {
    es: "El correo no salió. Copia el enlace y envíalo tú.",
  },
  "Confira estes e-mails:": { es: "Revisa estos correos:" },
  "E-mails": { es: "Correos" },
  "Falhas": { es: "Fallas" },
  "Resultados aparecerão aqui após o envio.": { es: "Los resultados aparecerán aquí después del envío." },
  "Erro ao carregar membros.": { es: "Error al cargar miembros." },
  "Nenhum membro ativo.": { es: "Ningún miembro activo." },
  "Membro": { es: "Miembro" },
  "Papel de": { es: "Rol de" },
  "Aceito": { es: "Aceptado" },
  "Revogar acesso": { es: "Revocar acceso" },
  "você": { es: "tú" },
  "perderá o acesso. Dá para devolver depois pelo menu da pessoa.": {
    es: "perderá el acceso. Se puede devolver después desde el menú de la persona.",
  },
  "Acesso revogado.": { es: "Acceso revocado." },
  "Manual (atendente puxa da fila)": { es: "Manual (el agente toma de la cola)" },
  "Rodízio (distribui automático)": { es: "Rotación (distribuye automático)" },
  "Horário de": { es: "Horario de" },
  "Sem janelas = disponível 24/7. Adicione janelas para restringir o roteamento a horários específicos.": {
    es: "Sin ventanas = disponible 24/7. Agrega ventanas para restringir el enrutamiento a horarios específicos.",
  },
  "Nenhuma janela — disponível 24/7.": { es: "Ninguna ventana — disponible 24/7." },
  "Dia da semana": { es: "Día de la semana" },
  "Remover janela": { es: "Eliminar ventana" },
  "Adicionar janela": { es: "Agregar ventana" },
  "Erro ao carregar a configuração de roteamento.": {
    es: "Error al cargar la configuración de enrutamiento.",
  },
  "Modo de roteamento": { es: "Modo de enrutamiento" },
  "Como as conversas novas são distribuídas entre os atendentes da organização.": {
    es: "Cómo se distribuyen las conversaciones nuevas entre los agentes de la organización.",
  },
  "Modo": { es: "Modo" },
  "Balanceamento por carga (em breve)": { es: "Balanceo por carga (próximamente)" },
  "Backoff (s)": { es: "Backoff (s)" },
  "Atendentes": { es: "Agentes" },
  "Status, carga atual e capacidade de cada atendente da organização.": {
    es: "Estado, carga actual y capacidad de cada agente de la organización.",
  },
  "Erro ao carregar atendentes.": { es: "Error al cargar agentes." },
  "Nenhum atendente na organização. Convide membros com papel de atendente ou superior.": {
    es: "Ningún agente en la organización. Invita miembros con rol de agente o superior.",
  },
  "Carga": { es: "Carga" },
  "Capacidade": { es: "Capacidad" },
  "Horário": { es: "Horario" },
  "Disponível": { es: "Disponible" },
  "Só agenda": { es: "Solo agenda" },
  "Fora do roteamento": { es: "Fuera del enrutamiento" },
  "Prestador de serviço não entra no roteamento de conversas.": {
    es: "El prestador de servicios no entra en el enrutamiento de conversaciones.",
  },
  "Capacidade de": { es: "Capacidad de" },
  "Editar horário de": { es: "Editar horario de" },
  "Disponibilidade de": { es: "Disponibilidad de" },

  // ─── Pipelines/Kanban: lista de funis, board, card, dossiê, diálogos ───
  "Não consegui completar essa ação. Tente de novo.": {
    es: "No pude completar esa acción. Intenta de nuevo.",
  },
  "Nome do funil — ex.: Consultas, Obras, Matrículas": {
    es: "Nombre del embudo — ej.: Consultas, Obras, Matrículas",
  },
  "Nome do novo funil": { es: "Nombre del nuevo embudo" },
  "Criar funil": { es: "Crear embudo" },
  "Criar meu primeiro funil": { es: "Crear mi primer embudo" },
  "Novo funil": { es: "Nuevo embudo" },
  "Trocar de funil": { es: "Cambiar de embudo" },
  "Subir": { es: "Subir" },
  "na lista": { es: "en la lista" },
  "Descer": { es: "Bajar" },
  "Ações de": { es: "Acciones de" },
  "Novo nome de": { es: "Nuevo nombre de" },
  "Padrão": { es: "Predeterminado" },
  "Tornar padrão": { es: "Hacer predeterminado" },
  "Clientes": { es: "Clientes" },
  "Funil de clientes": { es: "Embudo de clientes" },
  "Deixar de ser funil de clientes": { es: "Dejar de ser embudo de clientes" },
  "Quem já tem atendimento marcado entra pelo funil de clientes. Sem um funil marcado, entra pelo padrão.": { es: "Quien ya tiene una cita agendada entra por el embudo de clientes. Sin un embudo marcado, entra por el predeterminado." },
  "Cliente desde": { es: "Cliente desde" },
  // Clientes pela agenda (migration 0262): o interruptor em Tipos de agendamento e a porta no rodapé de Funis.
  "Acompanhamento somente leitura ou encerrado.": { es: "Acompañamiento de solo lectura o finalizado." },
  // A recusa de ESCRITA do painel do dono (`lib/auth/recusa-de-escrita-de-admin.ts`).
  "Seu acesso à administração da plataforma é somente leitura.": {
    es: "Su acceso a la administración de la plataforma es de solo lectura.",
  },
  "Confirme a verificação em duas etapas nesta sessão.": {
    es: "Confirme la verificación en dos pasos en esta sesión.",
  },
  "Confirme a verificação em duas etapas.": { es: "Confirma la verificación en dos pasos." },
  "Outra mudança estava em andamento. Tente de novo.": { es: "Otro cambio estaba en curso. Inténtalo de nuevo." },
  "Clientes pela agenda": { es: "Clientes por la agenda" },
  "Quem tem horário marcado vira cliente": { es: "Quien tiene una cita agendada pasa a ser cliente" },
  "Com isto ligado, todo contato com horário marcado ganha a etiqueta “cliente” e a ficha passa a mostrar “Cliente desde”. Ao ligar, quem já teve horário marcado também ganha. Horário cancelado e falta não contam: se não sobrar nenhum horário que conte, sai a etiqueta que o sistema pôs — a que a equipe pôs à mão fica. Se alguém da equipe tirar a etiqueta, ela não volta.": { es: "Con esto activado, todo contacto con una cita agendada recibe la etiqueta “cliente” y su ficha pasa a mostrar “Cliente desde”. Al activarlo, quien ya tuvo una cita también la recibe. Las citas canceladas y las ausencias no cuentan: si no queda ninguna cita que cuente, se quita la etiqueta que puso el sistema — la que el equipo puso a mano se queda. Si alguien del equipo quita la etiqueta, no vuelve." },
  "Desligado: ninguém ganha a etiqueta, a ficha não mostra “Cliente desde” e todo contato novo entra pelo funil padrão. As etiquetas que já existem ficam como estão.": { es: "Desactivado: nadie recibe la etiqueta, la ficha no muestra “Cliente desde” y todo contacto nuevo entra por el embudo predeterminado. Las etiquetas que ya existen se quedan como están." },
  "Ligado: quem marcar horário ganha a etiqueta “cliente” na hora.": { es: "Activado: quien agende una cita recibe la etiqueta “cliente” en el momento." },
  "As automações “Quando um contato ganhar uma tag” disparam uma vez por contato: na primeira vez que o sistema acrescenta a etiqueta. Não disparam para quem já era cliente ao ligar, para quem já tinha a etiqueta posta à mão, nem de novo para quem cancela e marca outra vez.": { es: "Las automatizaciones “Cuando un contacto reciba una etiqueta” se activan una vez por contacto: la primera vez que el sistema agrega la etiqueta. No se activan para quien ya era cliente al activarla, para quien ya tenía la etiqueta puesta a mano, ni de nuevo para quien cancela y vuelve a agendar." },
  "Ligar clientes pela agenda?": { es: "¿Activar clientes por la agenda?" },
  "Todos os contatos que já tiveram horário marcado (sem contar cancelados e faltas) ganham a etiqueta “cliente” agora. Se a regra já esteve ligada, quem ficou sem horário que conte perde a etiqueta que o sistema tinha posto. Desligar depois não tira a etiqueta de ninguém.": { es: "Todos los contactos que ya tuvieron una cita (sin contar canceladas ni ausencias) reciben la etiqueta “cliente” ahora. Si la regla ya estuvo activada, quien se quedó sin una cita que cuente pierde la etiqueta que había puesto el sistema. Desactivarlo después no le quita la etiqueta a nadie." },
  "{n} contatos ganharam a etiqueta “cliente”.": { es: "{n} contactos recibieron la etiqueta “cliente”." },
  "1 contato ganhou a etiqueta “cliente”.": { es: "1 contacto recibió la etiqueta “cliente”." },
  "Nenhum contato tinha horário marcado ainda. Quem marcar daqui em diante ganha a etiqueta.": { es: "Ningún contacto tenía una cita todavía. Quien agende a partir de ahora recibirá la etiqueta." },
  "Nenhum contato novo ganhou a etiqueta: {c} contatos já eram clientes.": { es: "Ningún contacto nuevo recibió la etiqueta: {c} contactos ya eran clientes." },
  "Nenhum contato novo ganhou a etiqueta: 1 contato já era cliente.": { es: "Ningún contacto nuevo recibió la etiqueta: 1 contacto ya era cliente." },
  "Nenhum contato ganhou a etiqueta.": { es: "Ningún contacto recibió la etiqueta." },
  "Nenhum contato virou cliente: os horários que existem estão cancelados ou marcados como falta.": { es: "Ningún contacto pasó a ser cliente: las citas que existen están canceladas o marcadas como ausencia." },
  "{m} contatos perderam a etiqueta “cliente”: enquanto a regra estava desligada, os horários deles foram cancelados, marcados como falta ou apagados.": { es: "{m} contactos perdieron la etiqueta “cliente”: mientras la regla estaba desactivada, sus citas se cancelaron, se marcaron como ausencia o se eliminaron." },
  "1 contato perdeu a etiqueta “cliente”: enquanto a regra estava desligada, os horários dele foram cancelados, marcados como falta ou apagados.": { es: "1 contacto perdió la etiqueta “cliente”: mientras la regla estaba desactivada, sus citas se cancelaron, se marcaron como ausencia o se eliminaron." },
  "Para separar quem já é cliente, ligue “Clientes pela agenda” em Configurações › Tipos de agendamento. Enquanto estiver desligado, todo contato novo entra pelo funil padrão.": { es: "Para separar a quien ya es cliente, active “Clientes por la agenda” en Configuración › Tipos de cita. Mientras esté desactivado, todo contacto nuevo entra por el embudo predeterminado." },
  "Abrir Tipos de agendamento": { es: "Abrir Tipos de cita" },
  // Pacientes pelo cadastro (migration 0360): o interruptor em Tipos de agendamento, o rodapé de Funis e a ficha.
  "Pacientes pelo cadastro": { es: "Pacientes por el registro" },
  "Quem já tem cadastro de paciente entra pelo funil de clientes": { es: "Quien ya tiene registro de paciente entra por el embudo de clientes" },
  "Com isto ligado, o contato que já tem cadastro de paciente (ligado ao prontuário, ou com CPF guardado) é tratado como cliente quando escreve: o card nasce no funil de clientes, e não no de entrada, mesmo sem horário marcado aqui. Vale para os cards novos; os que já existem não mudam de funil.": { es: "Con esto activado, el contacto que ya tiene registro de paciente (vinculado a la historia clínica, o con CPF guardado) se trata como cliente cuando escribe: la tarjeta nace en el embudo de clientes, y no en el de entrada, aunque no tenga una cita agendada aquí. Vale para las tarjetas nuevas; las que ya existen no cambian de embudo." },
  "Ligado: quem tem cadastro de paciente entra pelo funil de clientes.": { es: "Activado: quien tiene registro de paciente entra por el embudo de clientes." },
  "Desligado: o cadastro de paciente não muda o funil de ninguém.": { es: "Desactivado: el registro de paciente no cambia el embudo de nadie." },
  "Esta opção não põe a etiqueta “cliente” em ninguém e não mexe em “Cliente desde”: as duas continuam sendo da regra da agenda. Na lista de contatos, quem entra por aqui aparece com o selo “Cliente”. Quem escreve de um número que não está no cadastro chega como contato novo e entra pelo funil padrão, mesmo sendo paciente.": { es: "Esta opción no pone la etiqueta “cliente” a nadie ni toca “Cliente desde”: las dos siguen siendo de la regla de la agenda. En la lista de contactos, quien entra por aquí aparece con el sello “Cliente”. Quien escribe desde un número que no está en el registro llega como contacto nuevo y entra por el embudo predeterminado, aunque sea paciente." },
  "Nenhum funil está marcado como funil de clientes. Até marcar um, todos continuam entrando pelo funil padrão.": { es: "Ningún embudo está marcado como embudo de clientes. Hasta marcar uno, todos siguen entrando por el embudo predeterminado." },
  "Abrir Funis": { es: "Abrir Embudos" },
  "Ligar pacientes pelo cadastro?": { es: "¿Activar pacientes por el registro?" },
  "{n} contatos têm cadastro de paciente e passam a entrar pelo funil de clientes quando escreverem.": { es: "{n} contactos tienen registro de paciente y pasan a entrar por el embudo de clientes cuando escriban." },
  "1 contato tem cadastro de paciente e passa a entrar pelo funil de clientes quando escrever.": { es: "1 contacto tiene registro de paciente y pasa a entrar por el embudo de clientes cuando escriba." },
  "Nenhum contato tem cadastro de paciente ainda. Quem ganhar CPF ou for ligado ao prontuário daqui em diante passa a entrar pelo funil de clientes.": { es: "Ningún contacto tiene registro de paciente todavía. Quien reciba CPF o sea vinculado a la historia clínica a partir de ahora pasa a entrar por el embudo de clientes." },
  "{k} deles já entravam por ter horário marcado.": { es: "{k} de ellos ya entraban por tener una cita agendada." },
  "1 deles já entrava por ter horário marcado.": { es: "1 de ellos ya entraba por tener una cita agendada." },
  "Nenhum contato é alterado: não entra etiqueta nem data. Os cards que já existem ficam onde estão, e desligar depois volta tudo ao que era.": { es: "Ningún contacto se modifica: no entra etiqueta ni fecha. Las tarjetas que ya existen se quedan donde están, y desactivar después devuelve todo a como estaba." },
  "Quem já tem atendimento marcado ou cadastro de paciente entra pelo funil de clientes. Sem um funil marcado, entra pelo padrão.": { es: "Quien ya tiene una cita agendada o registro de paciente entra por el embudo de clientes. Sin un embudo marcado, entra por el predeterminado." },
  "Quem já tem cadastro de paciente entra pelo funil de clientes. Sem um funil marcado, entra pelo padrão.": { es: "Quien ya tiene registro de paciente entra por el embudo de clientes. Sin un embudo marcado, entra por el predeterminado." },
  "Pelo cadastro de paciente": { es: "Por el registro de paciente" },
  "Ele sai desta lista e para de receber negócio novo. O histórico continua guardado, e nada é apagado.": {
    es: "Sale de esta lista y deja de recibir negocio nuevo. El historial se conserva, y nada se borra.",
  },
  "Excluir de vez": { es: "Eliminar definitivamente" },
  // A gaveta do arquivo (#979) — a porta de volta do funil arquivado.
  "Funis arquivados": { es: "Embudos archivados" },
  "Tirar do arquivo": { es: "Sacar del archivo" },
  "Funil arquivado não aparece na lista nem recebe negócio novo. Traga de volta para usar outra vez, ou exclua de vez para liberar o nome.": {
    es: "El embudo archivado no aparece en la lista ni recibe negocio nuevo. Tráelo de vuelta para usarlo otra vez, o elimínalo definitivamente para liberar el nombre.",
  },
  "Isso não tem volta: o funil e as etapas dele somem. Se ele já recebeu negócio, a exclusão é recusada e ele continua arquivado.": {
    es: "Esto no tiene vuelta atrás: el embudo y sus etapas desaparecen. Si ya recibió negocio, la eliminación se rechaza y sigue archivado.",
  },
  "Novo Lead": { es: "Nuevo Lead" },
  "nesta etapa": { es: "en esta etapa" },
  "Havia cartões na mesma posição nesta etapa: este ficou logo depois deles.": {
    es: "Había tarjetas en la misma posición en esta etapa: esta quedó justo después de ellas.",
  },
  "Novo negócio": { es: "Nuevo negocio" },
  "Não consegui carregar este funil:": { es: "No pude cargar este embudo:" },
  "sem responsável.": { es: "sin responsable." },
  "atribuído.": { es: "asignado." },
  "atribuídos.": { es: "asignados." },
  "selecionado": { es: "seleccionado" },
  "selecionados": { es: "seleccionados" },
  "Mover para…": { es: "Mover a…" },
  "Atribuir a…": { es: "Asignar a…" },
  "Responsável…": { es: "Responsable…" },
  "Eu": { es: "Yo" },
  "Remover responsável": { es: "Quitar responsable" },
  "nova tag": { es: "nueva etiqueta" },
  "Esta ação remove os leads selecionados. Não pode ser desfeita.": {
    es: "Esta acción elimina los leads seleccionados. No se puede deshacer.",
  },
  // Seleção em lote no quadro (migration 0209). A frase perdeu o substantivo
  // "leads" de propósito: o funil renomeia o que está nos cards
  // (`crm_pipelines.vocabulary`), e uma frase que crava "leads" contradiz a
  // própria tela em quem chamou de Cliente ou Pedido.
  "Esta ação remove o que está selecionado. Não pode ser desfeita.": {
    es: "Esta acción elimina lo que está seleccionado. No se puede deshacer.",
  },
  // Excluir UM card pelo menu do card: diz o que vai junto (o histórico de
  // atividades, por cascade) e o que fica. "card" pelo mesmo motivo acima.
  "O card sai do funil com o histórico de atividades. O contato e as conversas continuam. Esta ação não pode ser desfeita.": {
    es: "La tarjeta sale del embudo con el historial de actividades. El contacto y las conversaciones se mantienen. Esta acción no se puede deshacer.",
  },
  "Selecionar": { es: "Seleccionar" },
  "Selecionar todos em": { es: "Seleccionar todos en" },
  "Desmarcar todos em": { es: "Desmarcar todos en" },
  "Abrir esta conversa na tela de Conversas": { es: "Abrir esta conversación en la pantalla de Conversaciones" },
  "conversa sem mensagens": { es: "conversación sin mensajes" },
  "Valor inválido": { es: "Valor inválido" },
  "Lead atualizado": { es: "Lead actualizado" },
  "Dados salvos": { es: "Datos guardados" },
  "Editar lead": { es: "Editar lead" },
  "Atualize os campos. Mover de etapa ou marcar ganho/perdido tem opções próprias.": {
    es: "Actualiza los campos. Mover de etapa o marcar ganado/perdido tiene opciones propias.",
  },
  "Valor (R$)": { es: "Valor (R$)" },
  "Tag: todas": { es: "Etiqueta: todas" },
  "Buscar por título…": { es: "Buscar por título…" },
  "Falha ao carregar o board.": { es: "Fallo al cargar el tablero." },
  "Nenhum lead nesta pipeline ainda.": { es: "Ningún lead en este pipeline todavía." },
  "Ações do lead": { es: "Acciones del lead" },
  "Marcar como ganho": { es: "Marcar como ganado" },
  "Mover para": { es: "Mover a" },
  "Suba fotos e vídeos para o agente enviar na hora certa da conversa.": { es: "Suba fotos y videos para que el agente los envíe en el momento justo de la conversación." },
  "Cadastre as perguntas que os pacientes mais fazem; o agente responde com o seu texto.": { es: "Registre las preguntas que los pacientes más hacen; el agente responde con su texto." },
  "Uma chave deixa outro sistema ler ou gravar no CRM sem a sua senha.": { es: "Una clave permite que otro sistema lea o escriba en el CRM sin tu contraseña." },
  "Solte um card aqui": { es: "Suelta una tarjeta aquí" },
  // Nome do tipo de campo na tela dos funis (o valor gravado segue em inglês).
  "Texto longo": { es: "Texto largo" },
  "Número": { es: "Número" },
  "Uma opção": { es: "Una opción" },
  "Várias opções": { es: "Varias opciones" },
  "Sim ou não": { es: "Sí o no" },
  "Link": { es: "Enlace" },
  "Marcar como perdido": { es: "Marcar como perdido" },
  "Probabilidade recalculada automaticamente": { es: "Probabilidad recalculada automáticamente" },
  "Dados do negócio": { es: "Datos del negocio" },
  "Carregando a linha do tempo…": { es: "Cargando la línea de tiempo…" },
  "Não consegui carregar a linha do tempo. Tente de novo em instantes.": {
    es: "No pude cargar la línea de tiempo. Intenta de nuevo en unos instantes.",
  },
  "Nada aconteceu com este negócio ainda.": { es: "Nada ha pasado con este negocio todavía." },
  "Informe o motivo. Essa informação ajuda a melhorar o funil.": {
    es: "Indica el motivo. Esta información ayuda a mejorar el embudo.",
  },
  "Detalhe (opcional)": { es: "Detalle (opcional)" },
  // Sem esta linha, "Outro" com funil configurado é beco sem saída: a tela
  // oferece a opção, recusa todo texto que não seja um motivo já cadastrado, e
  // não diz ONDE se cadastra um motivo novo.
  "Para usar um motivo que não está aqui, cadastre em Configurações › Etapas do funil.": {
    es: "Para usar un motivo que no está aquí, configúralo en Configuración › Etapas del embudo.",
  },
  "Ex: Cliente desistiu por X motivo": { es: "Ej: El cliente desistió por X motivo" },
  "Confirmar": { es: "Confirmar" },
  "Adicionado ao funil": { es: "Agregado al embudo" },
  "Preencha os dados para adicionar ao funil.": { es: "Completa los datos para agregar al embudo." },
  "Ex: Pedido Maria — combo presente": { es: "Ej: Pedido María — combo regalo" },
  "Contexto, observações, links…": { es: "Contexto, observaciones, enlaces…" },
  "Selecione a etapa": { es: "Selecciona la etapa" },
  "Criar lead": { es: "Crear lead" },
  "Propõe:": { es: "Propone:" },
  "Aprovar:": { es: "Aprobar:" },
  "Ignorar:": { es: "Ignorar:" },
  "vencendo": { es: "venciendo" },
  "Este negócio parou de responder": { es: "Este negocio dejó de responder" },
  "Retomar contato?": { es: "¿Retomar contacto?" },
  "A sugestão vence em": { es: "La sugerencia vence en" },
  "Retomar contato com este negócio": { es: "Retomar contacto con este negocio" },
  "Encerrar: não retomar este negócio": { es: "Cerrar: no retomar este negocio" },
  "Encerrar": { es: "Cerrar" },
  "Probabilidade": { es: "Probabilidad" },
  "Ver o porquê.": { es: "Ver el porqué." },
  "ver a mensagem": { es: "ver el mensaje" },
  "registro que sustenta": { es: "registro que sustenta" },
  "Sem evidências registradas.": { es: "Sin evidencias registradas." },
  "Sem resposta há": { es: "Sin respuesta hace" },
  "Cliente solicitou cancelamento": { es: "El cliente solicitó cancelación" },
  "Pediu para não receber mensagens": { es: "Pidió no recibir mensajes" },
  "Preço": { es: "Precio" },
  "Sem resposta do cliente": { es: "Sin respuesta del cliente" },
  "Produto indisponível": { es: "Producto no disponible" },
  "Cancelado pela loja": { es: "Cancelado por la tienda" },
  "Cancelado pelo cliente": { es: "Cancelado por el cliente" },
  "Falha no pagamento": { es: "Falla en el pago" },
  "Outro motivo": { es: "Otro motivo" },
  "Ganhos": { es: "Ganados" },
  "Perdidos": { es: "Perdidos" },

  // ─── Empty state: Agenda (merge upstream, novo módulo de Calendário) ───
  "Sua agenda está livre esta semana": { es: "Tu agenda está libre esta semana" },
  "Agendamentos aparecem aqui quando alguém marca pela tela, quando o agente marca por você, ou quando chegam da agenda do Google conectada.": {
    es: "Los agendamientos aparecen aquí cuando alguien agenda desde la pantalla, cuando el agente agenda por ti, o cuando llegan desde la agenda de Google conectada.",
  },

  // ─── Auth: login, cadastro, recuperação de senha, MFA, códigos de recuperação ───
  "Entrar": { es: "Entrar" },
  "Criar conta": { es: "Crear cuenta" },
  "Senha": { es: "Contraseña" },
  "Confirmar senha": { es: "Confirmar contraseña" },
  "Código inválido. Tente novamente.": { es: "Código inválido. Intenta de nuevo." },
  // O aviso das telas de autenticação quando a resposta não chega no teto de
  // espera (components/auth/teto-da-espera.tsx). Não afirma que falhou: a
  // ação pode ter acontecido do outro lado.
  "Não recebemos a resposta do servidor. Recarregue a página para tentar de novo.": {
    es: "No recibimos la respuesta del servidor. Recarga la página para intentarlo de nuevo.",
  },
  "Recarregar a página": { es: "Recargar la página" },
  "Verificando...": { es: "Verificando..." },
  "Verificar": { es: "Verificar" },
  "Dados inválidos. Confira os campos.": { es: "Datos inválidos. Revisa los campos." },
  "Muitas tentativas. Aguarde alguns minutos.": {
    es: "Demasiados intentos. Espera unos minutos.",
  },
  "Não tem conta?": { es: "¿No tienes cuenta?" },
  "Recuperar senha": { es: "Recuperar contraseña" },
  "Informe seu e-mail e enviaremos um link de redefinição": {
    es: "Indica tu correo y te enviaremos un enlace para restablecerla",
  },
  "Lembrou a senha?": { es: "¿Recordaste la contraseña?" },
  "Digite o código de 6 dígitos do seu autenticador.": {
    es: "Escribe el código de 6 dígitos de tu autenticador.",
  },
  "Senha redefinida com sucesso. Entre com a nova senha.": {
    es: "Contraseña restablecida con éxito. Entra con la nueva contraseña.",
  },
  "Link inválido ou expirado. Peça um novo em Recuperar senha ou refaça o cadastro.": {
    es: "Enlace inválido o vencido. Pide uno nuevo en Recuperar contraseña o vuelve a registrarte.",
  },
  "Sua conta foi confirmada, mas o convite não vale mais — ele expirou ou foi emitido para outro e-mail. Peça um novo a quem te convidou. Não criamos uma empresa nova para você, porque não era isso que você estava fazendo.": {
    es: "Tu cuenta fue confirmada, pero la invitación ya no vale — venció o fue emitida para otro correo. Pide una nueva a quien te invitó. No creamos una empresa nueva para ti, porque no era eso lo que estabas haciendo.",
  },
  ", no kit de instalação).": { es: ", en el kit de instalación)." },
  "Sua conta foi confirmada, mas houve um erro ao preparar seu ambiente. Tente entrar novamente em instantes.": {
    es: "Tu cuenta fue confirmada, pero hubo un error al preparar tu ambiente. Intenta entrar de nuevo en unos instantes.",
  },
  "Esqueci minha senha": { es: "Olvidé mi contraseña" },
  "Recuperar acesso": { es: "Recuperar acceso" },
  "Use um código de recuperação para reconfigurar sua autenticação em duas etapas.": {
    es: "Usa un código de recuperación para reconfigurar tu autenticación en dos pasos.",
  },
  "Voltar ao login": { es: "Volver al login" },
  "Definir nova senha": { es: "Definir nueva contraseña" },
  "Nova senha para": { es: "Nueva contraseña para" },
  "Crie sua senha para entrar na empresa que te convidou": {
    es: "Crea tu contraseña para entrar en la empresa que te invitó",
  },
  "Comece a usar o": { es: "Comienza a usar" },
  "em minutos": { es: "en minutos" },
  "Esse convite expirou ou não é mais válido. Peça um novo a quem te convidou — criar uma conta agora abriria uma empresa nova, e não é isso que você quer.": {
    es: "Esa invitación venció o ya no es válida. Pide una nueva a quien te invitó — crear una cuenta ahora abriría una empresa nueva, y no es eso lo que quieres.",
  },
  // ── Revogação reversível (2026-09-10) ─────────────────────────────────────
  // ("Revogado" já existe mais acima — a chave é o texto, então repetir é erro
  //  de compilação, e é assim que o dicionário evita duas traduções da mesma
  //  frase divergirem.)
  "Devolver acesso": { es: "Devolver el acceso" },
  "Acesso devolvido.": { es: "Acceso devuelto." },
  // ("Seu nome" já existe mais acima — a chave é o próprio texto.)
  "Informe seu nome": { es: "Escribe tu nombre" },
  "Você já tem uma conta com este e-mail": {
    es: "Ya tienes una cuenta con este correo",
  },
  "Entre com ela para aceitar o convite — não é preciso criar outra.": {
    es: "Entra con ella para aceptar la invitación — no hace falta crear otra.",
  },
  "Entrar e aceitar o convite": { es: "Entrar y aceptar la invitación" },
  "Recebeu um convite novo? Abra o link que chegou no seu e-mail — ele funciona mesmo com esta tela aberta, e devolve o seu acesso.": {
    es: "¿Recibiste una invitación nueva? Abre el enlace que llegó a tu correo — funciona incluso con esta pantalla abierta, y te devuelve el acceso.",
  },
  // ── Cadastro apenas por convite (migration 0253) ──────────────────────────
  "Cadastro apenas por convite": { es: "Registro solo por invitación" },
  "Esta instalação não aceita cadastro aberto. Se você foi convidado, use o link que chegou no seu e-mail — ele já vem com o convite.": {
    es: "Esta instalación no acepta registro abierto. Si te invitaron, usa el enlace que llegó a tu correo — ya trae la invitación.",
  },
  "Esse convite expirou ou não é mais válido. Peça um novo a quem te convidou — esta instalação não aceita cadastro sem convite.": {
    es: "Esa invitación venció o ya no es válida. Pide una nueva a quien te invitó — esta instalación no acepta registro sin invitación.",
  },
  "Esta instalação aceita cadastro apenas por convite. Se você foi convidado, use o link que chegou no seu e-mail.": {
    es: "Esta instalación acepta registro solo por invitación. Si te invitaron, usa el enlace que llegó a tu correo.",
  },
  "Esta instalação aceita cadastro apenas por convite. Peça um convite a quem administra o sistema.": {
    es: "Esta instalación acepta registro solo por invitación. Pide una invitación a quien administra el sistema.",
  },
  "Não conseguimos enviar o e-mail de confirmação, porque o envio de e-mails desta instalação não está configurado. Tentar de novo não resolve: avise quem convidou você.": {
    es: "No pudimos enviar el correo de confirmación, porque el envío de correos de esta instalación no está configurado. Intentarlo de nuevo no lo resuelve: avisa a quien te invitó.",
  },
  "Não conseguimos enviar o e-mail de confirmação, porque o envio de e-mails desta instalação não está configurado. Tentar de novo não resolve: avise quem administra o sistema.": {
    es: "No pudimos enviar el correo de confirmación, porque el envío de correos de esta instalación no está configurado. Intentarlo de nuevo no lo resuelve: avisa a quien administra el sistema.",
  },
  "Sua conta foi confirmada, mas esta instalação aceita cadastro apenas por convite — então não criamos uma empresa para você. Peça um convite a quem administra o sistema; o link dele já traz tudo o que falta.": {
    es: "Tu cuenta fue confirmada, pero esta instalación acepta registro solo por invitación — así que no creamos una empresa para ti. Pide una invitación a quien administra el sistema; su enlace ya trae todo lo que falta.",
  },
  "Cadastro": { es: "Registro" },
  "Quem pode criar conta": { es: "Quién puede crear una cuenta" },
  "Quem pode criar uma conta nesta instalação.": {
    es: "Quién puede crear una cuenta en esta instalación.",
  },
  "Vale para a instalação inteira, não para uma empresa só. Quem já tem conta continua entrando normalmente.": {
    es: "Vale para toda la instalación, no para una sola empresa. Quien ya tiene cuenta sigue entrando normalmente.",
  },
  "Ligado: só entra quem recebeu um convite. Quem abrir a tela de cadastro sem convite vê um aviso e é levado ao login.": {
    es: "Activado: solo entra quien recibió una invitación. Quien abra la pantalla de registro sin invitación ve un aviso y va al inicio de sesión.",
  },
  "Desligado: qualquer pessoa pode criar uma conta e abrir a própria empresa. É como o sistema sempre funcionou.": {
    es: "Desactivado: cualquier persona puede crear una cuenta y abrir su propia empresa. Es como el sistema siempre funcionó.",
  },
  "Com isto ligado, a única porta de entrada é o convite — inclusive para você, se um dia precisar de uma conta nova. Convide em Configurações › Equipe antes de precisar.": {
    es: "Con esto activado, la única puerta de entrada es la invitación — incluso para ti, si algún día necesitas una cuenta nueva. Invita desde Configuración › Equipo antes de necesitarlo.",
  },
  "Não deu para salvar. Tente de novo em instantes.": {
    es: "No se pudo guardar. Inténtalo de nuevo en unos instantes.",
  },
  "Já tem conta?": { es: "¿Ya tienes cuenta?" },
  "Email ou senha incorretos.": { es: "Correo o contraseña incorrectos." },
  "Erro inesperado. Tente novamente.": { es: "Error inesperado. Intenta de nuevo." },
  "Entrando...": { es: "Entrando..." },
  "Configurando autenticação em duas etapas...": {
    es: "Configurando autenticación en dos pasos...",
  },
  "Não foi possível iniciar a configuração.": { es: "No se pudo iniciar la configuración." },
  "Não foi possível iniciar o processamento. Tente aprovar de novo.": {
    es: "No se pudo iniciar el procesamiento. Intente aprobar de nuevo.",
  },
  "Não foi possível registrar a aprovação. Tente aprovar de novo.": {
    es: "No se pudo registrar la aprobación. Intente aprobar de nuevo.",
  },
  "Esta solicitação já foi aprovada.": { es: "Esta solicitud ya fue aprobada." },
  "Falha ao confirmar. Tente novamente.": { es: "Fallo al confirmar. Intenta de nuevo." },
  "Configure a verificação em duas etapas": { es: "Configura la verificación en dos pasos" },
  "Esta empresa exige a verificação em duas etapas de quem administra. ": {
    es: "Esta empresa exige la verificación en dos pasos de quien administra. ",
  },
  "A cada login, além da senha, o sistema vai pedir um código de 6 dígitos. ": {
    es: "En cada inicio de sesión, además de la contraseña, el sistema pedirá un código de 6 dígitos. ",
  },
  "Use um aplicativo autenticador (Google Authenticator, 1Password, Authy, Bitwarden) para gerar os códigos.": {
    es: "Usa una aplicación autenticadora (Google Authenticator, 1Password, Authy, Bitwarden) para generar los códigos.",
  },
  "Iniciar configuração": { es: "Iniciar configuración" },
  "Escaneie o QR code": { es: "Escanea el código QR" },
  "Abra seu app autenticador, adicione uma nova conta e digite o código de 6 dígitos abaixo.": {
    es: "Abre tu app autenticadora, agrega una nueva cuenta y escribe el código de 6 dígitos abajo.",
  },
  "Gerando QR code...": { es: "Generando código QR..." },
  "QR code para configurar autenticador": { es: "Código QR para configurar el autenticador" },
  "Não consegue escanear? Digite o código manual": {
    es: "¿No puedes escanear? Escribe el código manual",
  },
  "Digite o código de 6 dígitos": { es: "Escribe el código de 6 dígitos" },
  "Muitas tentativas. Aguarde": { es: "Demasiados intentos. Espera" },
  "e tente novamente.": { es: "e intenta de nuevo." },
  "Muitas tentativas. Tente novamente em": { es: "Demasiados intentos. Intenta de nuevo en" },
  "Perdi acesso ao autenticador": { es: "Perdí acceso al autenticador" },
  "Muitos códigos errados hoje: novas tentativas só a partir das 21h (horário de Brasília). Para não esperar, use “Perdi acesso ao autenticador”.": {
    es: "Demasiados códigos incorrectos hoy: nuevos intentos solo a partir de las 21h (hora de Brasilia). Para no esperar, usa “Perdí acceso al autenticador”.",
  },
  "Muitos códigos errados hoje: novas tentativas só a partir das 21h (horário de Brasília). Para não esperar, use “Perdi acesso ao autenticador” e, depois do código de recuperação, peça um novo link em “Esqueci minha senha”.": {
    es: "Demasiados códigos incorrectos hoy: nuevos intentos solo a partir de las 21h (hora de Brasilia). Para no esperar, usa “Perdí acceso al autenticador” y, después del código de recuperación, pide un nuevo enlace en “Olvidé mi contraseña”.",
  },
  "Autenticador removido. Entre com a sua senha. Se você estava trocando a senha, peça um novo link em “Esqueci minha senha”.": {
    es: "Autenticador eliminado. Entra con tu contraseña. Si estabas cambiando la contraseña, pide un nuevo enlace en “Olvidé mi contraseña”.",
  },
  "Autenticador removido. Entre de novo, pelo EvaLink ou com a sua senha. Se você estava trocando a senha, peça um novo link em “Esqueci minha senha”.": {
    es: "Autenticador eliminado. Vuelve a entrar, con EvaLink o con tu contraseña. Si estabas cambiando la contraseña, pide un nuevo enlace en “Olvidé mi contraseña”.",
  },
  "Códigos copiados para a área de transferência.": {
    es: "Códigos copiados al portapapeles.",
  },
  "Não foi possível copiar. Selecione e copie manualmente.": {
    es: "No se pudo copiar. Selecciona y copia manualmente.",
  },
  "Arquivo baixado.": { es: "Archivo descargado." },
  "Salve esses 10 códigos em um local seguro. Cada um pode ser usado": {
    es: "Guarda estos 10 códigos en un lugar seguro. Cada uno puede usarse",
  },
  "para entrar caso você perca acesso ao autenticador.": {
    es: "para entrar si pierdes el acceso al autenticador.",
  },
  "Eles": { es: "Ellos" },
  "não serão mostrados novamente": { es: "no se mostrarán de nuevo" },
  "Copiar todos": { es: "Copiar todos" },
  "Baixar .txt": { es: "Descargar .txt" },
  "Salvei meus códigos em local seguro.": { es: "Guardé mis códigos en un lugar seguro." },
  "Código inválido ou já utilizado.": { es: "Código inválido o ya utilizado." },
  "Serviço de recuperação indisponível. Contate o administrador.": {
    es: "Servicio de recuperación no disponible. Contacta al administrador.",
  },
  "Código de recuperação": { es: "Código de recuperación" },
  "Use um dos 10 códigos que você salvou ao configurar a verificação em duas etapas.": {
    es: "Usa uno de los 10 códigos que guardaste al configurar la verificación en dos pasos.",
  },
  "Validando…": { es: "Validando…" },
  "Sua conta tem verificação em duas etapas. Digite o código de 6 dígitos do seu app autenticador para concluir.": {
    es: "Tu cuenta tiene verificación en dos pasos. Escribe el código de 6 dígitos de tu app autenticadora para concluir.",
  },
  "Código de verificação inválido. Tente de novo.": {
    es: "Código de verificación inválido. Intenta de nuevo.",
  },
  "Sessão de redefinição expirada. Peça um novo link em Recuperar senha.": {
    es: "Sesión de restablecimiento vencida. Pide un nuevo enlace en Recuperar contraseña.",
  },
  "A nova senha precisa ser diferente da atual.": {
    es: "La nueva contraseña debe ser diferente de la actual.",
  },
  "Não foi possível redefinir a senha. Tente novamente.": {
    es: "No se pudo restablecer la contraseña. Intenta de nuevo.",
  },
  "Nova senha": { es: "Nueva contraseña" },
  "Confirmar nova senha": { es: "Confirmar nueva contraseña" },
  "Código de verificação (2 etapas)": { es: "Código de verificación (2 pasos)" },
  "Não foi possível criar a conta. Tente novamente.": {
    es: "No se pudo crear la cuenta. Intenta de nuevo.",
  },
  "Confirme seu e-mail": { es: "Confirma tu correo" },
  "Enviamos um link de confirmação para": { es: "Enviamos un enlace de confirmación a" },
  "Abra o e-mail e clique no link para ativar sua conta.": {
    es: "Abre el correo y haz clic en el enlace para activar tu cuenta.",
  },
  "Nome da empresa": { es: "Nombre de la empresa" },
  "Criando conta...": { es: "Creando cuenta..." },
  "Código de 6 dígitos": { es: "Código de 6 dígitos" },
  "Dígito": { es: "Dígito" },
  "Email inválido. Confira o campo.": { es: "Correo inválido. Revisa el campo." },
  "Não foi possível enviar o e-mail. Tente novamente.": {
    es: "No se pudo enviar el correo. Intenta de nuevo.",
  },
  "Verifique seu e-mail": { es: "Revisa tu correo" },
  "Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha.": {
    es: "Si existe una cuenta con ese correo, enviamos un enlace para restablecer la contraseña.",
  },
  "Enviar link de redefinição": { es: "Enviar enlace de restablecimiento" },

  // Mensagens de validação do Zod (lib/auth/schemas.ts) — acessadas via
  // `errors.campo.message` (não literal, invisível ao scanner de t()).
  "Email inválido": { es: "Correo inválido" },
  "Senha deve ter pelo menos 8 caracteres": { es: "La contraseña debe tener al menos 8 caracteres" },
  "As senhas não coincidem": { es: "Las contraseñas no coinciden" },

  // ═══ Agenda, Desempenho, Radar e Respostas rápidas ═══
  //
  // Telas que nasceram DEPOIS do primeiro passe de tradução (PR #352) e por
  // isso apareciam inteiras em português para quem escolhia espanhol. Foram
  // achadas pela varredura de AST de `tests/unit/i18n-espanhol-cobre-a-tela`,
  // não por alguém abrir tela a tela — que é como as duas primeiras passaram.
  //
  // Terminologia herdada do passe anterior, de propósito: atendente→agente,
  // funil→embudo, agendamento→cita, negócio→negocio, demanda→demanda.
  "O que está marcado, com quem, e quem atende — seu e da equipe.": { es: "Lo que está agendado, con quién, y quién atiende — tuyo y del equipo." },
  "Cadastre um tipo de agendamento para começar": { es: "Registra un tipo de cita para empezar" },
  "Período anterior": { es: "Período anterior" },
  "Próximo período": { es: "Período siguiente" },
  "Tipo de agendamento": { es: "Tipo de cita" },
  "Sincronizar com o Google ainda não está disponível": { es: "Sincronizar con Google todavía no está disponible" },
  "Esta instalação não tem as credenciais do Google cadastradas — não é nada que você tenha feito. Quem instalou o sistema precisa configurar": { es: "Esta instalación no tiene las credenciales de Google registradas — no es nada que hayas hecho. Quien instaló el sistema necesita configurar" },
  "E, no console do Google, registrar este endereço de retorno —": { es: "Y, en la consola de Google, registrar esta dirección de retorno —" },
  "exatamente assim": { es: "exactamente así" },
  "Até lá a agenda funciona normalmente, só não troca compromissos com o Google.": { es: "Mientras tanto la agenda funciona normalmente, solo no intercambia citas con Google." },
  "Conecte sua agenda do Google para ver aqui o que já está marcado lá — e enviar para lá o que for marcado aqui.": { es: "Conecta tu agenda de Google para ver aquí lo que ya está agendado allá — y enviar allá lo que se agende aquí." },
  "Marcado.": { es: "Agendado." },
  "min · com": { es: "min · con" },
  "Sem lembrete automático —": { es: "Sin recordatorio automático —" },
  "pediu para não receber mensagens.": { es: "pidió no recibir mensajes." },
  "Horários no fuso": { es: "Horarios en la zona horaria" },
  "Mês anterior": { es: "Mes anterior" },
  "Próximo mês": { es: "Mes siguiente" },
  "Você ainda não publicou seus horários de atendimento": { es: "Todavía no publicaste tus horarios de atención" },
  "Sem eles ninguém consegue marcar — nem você, nem o agente. Configure a sua disponibilidade e os horários aparecem aqui.": { es: "Sin ellos nadie puede agendar — ni tú, ni el agente. Configura tu disponibilidad y los horarios aparecen aquí." },
  "Estamos supondo o fuso": { es: "Estamos suponiendo la zona horaria" },
  "— ninguém escolheu ainda. O agente oferece horário usando ele.": { es: "— nadie la eligió todavía. El agente ofrece horarios usando esa." },
  "O lembrete não será enviado — combine por telefone.": { es: "El recordatorio no será enviado — acuerda por teléfono." },
  "Não consegui carregar a agenda": { es: "No pude cargar la agenda" },
  "Onde acontece": { es: "Dónde ocurre" },
  "Quem atende (sem isto, não há horário para oferecer)": { es: "Quién atiende (sin esto, no hay horarios para ofrecer)" },
  "Definir depois": { es: "Definir después" },
  "Nenhum tipo de agendamento ainda. Crie o primeiro para que a Agenda tenha o que oferecer.": { es: "Ningún tipo de cita todavía. Crea el primero para que la Agenda tenga qué ofrecer." },
  "sem responsável — não aparece para marcar": { es: "sin responsable — no aparece para agendar" },
  "Não consegui carregar os tipos de agendamento.": {
    es: "No pude cargar los tipos de cita.",
  },
  "Isto é uma falha de leitura, não uma lista vazia — pode haver tipos cadastrados que não estão aparecendo. Recarregue a página; se continuar, avise quem cuida da instalação.": {
    es: "Esto es un fallo de lectura, no una lista vacía — puede haber tipos registrados que no se están mostrando. Recarga la página; si continúa, avisa a quien cuida la instalación.",
  },
  "Duração": { es: "Duración" },
  "Quem atende": { es: "Quién atiende" },
  "O que se pode marcar, quanto dura e quem atende. É isto que a tela de marcar e o agente de IA oferecem ao cliente.": { es: "Qué se puede agendar, cuánto dura y quién atiende. Esto es lo que la pantalla de agendar y el agente de IA le ofrecen al cliente." },
  "Avisar o cliente antes do compromisso, pelo WhatsApp": { es: "Avisar al cliente antes de la cita, por WhatsApp" },
  "Quantos minutos antes": { es: "Cuántos minutos antes" },
  "E de novo, quantos minutos antes": { es: "Y de nuevo, cuántos minutos antes" },
  "Opcional. Até 3, separados por vírgula. Ex.: 180 avisa de novo 3 horas antes.": {
    es: "Opcional. Hasta 3, separados por coma. Ej.: 180 avisa de nuevo 3 horas antes.",
  },
  "avisa o cliente": { es: "avisa al cliente" },
  "antes": { es: "antes" },
  "O passo da grade vai de 5 a 1440 minutos, em minutos inteiros.": { es: "El intervalo de la grilla va de 5 a 1440 minutos, en minutos enteros." },
  "O lembrete precisa sair pelo menos 15 minutos antes do compromisso.": { es: "El recordatorio debe salir al menos 15 minutos antes de la cita." },
  "A mensagem do lembrete cabe em 1000 caracteres.": { es: "El mensaje del recordatorio admite hasta 1000 caracteres." },
  "Prévia": { es: "Vista previa" },
  "Mensagem do lembrete": { es: "Mensaje del recordatorio" },
  "Oi {{primeiro_nome}}! Passando pra lembrar da sua consulta {{quando}} às {{hora}}.": {
    es: "¡Hola {{primeiro_nome}}! Te recuerdo tu cita {{quando}} a las {{hora}}.",
  },
  "Deixe em branco para o texto padrão. Variáveis:": { es: "Déjalo en blanco para el texto predeterminado. Variables:" },
  "{{quando}} vira hoje, amanhã ou o dia da semana com a data. {{unidade}} fica vazia quando o compromisso não tem unidade.": {
    es: "{{quando}} se convierte en hoy, mañana o el día de la semana con la fecha. {{unidade}} queda vacía cuando la cita no tiene unidad.",
  },
  "Variável que não existe: use só as da lista.": { es: "Variable inexistente: use solo las de la lista." },
  "texto próprio": { es: "texto propio" },
  "pede confirmação": { es: "pide confirmación" },
  // Lembrete em dia e horário fixos (0443).
  "Quando avisar": { es: "Cuándo avisar" },
  "Minutos antes do compromisso": { es: "Minutos antes de la cita" },
  "Em dia e horário fixos": { es: "En día y hora fijos" },
  "Dias antes": { es: "Días antes" },
  "Horário do aviso": { es: "Hora del aviso" },
  "pede o SIM": { es: "pide el SÍ" },
  "+ Adicionar aviso": { es: "+ Agregar aviso" },
  "na véspera": { es: "el día anterior" },
  "dias antes": { es: "días antes" },
  "0 dias = no próprio dia, no fuso da agenda. Aviso cujo horário já passou quando a consulta foi marcada não sai. “pede o SIM” só vale com “Pedir confirmação no lembrete” ligado.": {
    es: "0 días = el mismo día, en la zona horaria de la agenda. El aviso cuya hora ya pasó cuando se agendó la cita no se envía. “pide el SÍ” solo vale con “Pedir confirmación en el recordatorio” activado.",
  },
  "No máximo 4 avisos em horário fixo por tipo.": { es: "Como máximo 4 avisos en hora fija por tipo." },
  "Horário inválido: use HH:MM.": { es: "Hora inválida: use HH:MM." },
  "Pedir confirmação no lembrete": { es: "Pedir confirmación en el recordatorio" },
  "A mensagem termina pedindo SIM, e a resposta marca a presença confirmada.": {
    es: "El mensaje termina pidiendo SIM, y la respuesta marca la asistencia confirmada.",
  },
  "A mensagem do lembrete usa uma variável que não existe. Use só as da lista.": { es: "El mensaje del recordatorio usa una variable que no existe. Use solo las de la lista." },
  "O lembrete não pode sair mais de 7 dias (10080 minutos) antes.": { es: "El recordatorio no puede salir más de 7 días (10080 minutos) antes." },
  "Ação contém": { es: "La acción contiene" },
  "Ator": { es: "Actor" },
  // Histórico de alterações: frases de lib/audit/frase.ts ("Ana criou um negócio").
  "Entrada no sistema": { es: "Acceso al sistema" },
  "Exportando…": { es: "Exportando…" },
  "Formulários": { es: "Formularios" },
  "Não foi possível exportar o histórico.": { es: "No se pudo exportar el historial." },
  "O que aconteceu": { es: "Qué pasó" },
  "O quê": { es: "Qué" },
  "Tudo": { es: "Todo" },
  "a agenda": { es: "la agenda" },
  "a configuração da clínica": { es: "la configuración de la clínica" },
  "abriu": { es: "abrió" },
  "abriu a ficha de um contato": { es: "abrió la ficha de un contacto" },
  "agendou": { es: "programó" },
  "alterou": { es: "modificó" },
  "alterou uma consulta": { es: "modificó una cita" },
  "anonimizou um contato": { es: "anonimizó un contacto" },
  "apagou": { es: "borró" },
  "arquivou": { es: "archivó" },
  "assumiu": { es: "asumió" },
  "bloqueou um contato": { es: "bloqueó un contacto" },
  "ocultou um contato das Conversas": { es: "ocultó un contacto de Conversaciones" },
  "trouxe um contato de volta às Conversas": { es: "trajo un contacto de vuelta a Conversaciones" },
  "cancelou": { es: "canceló" },
  "conectou": { es: "conectó" },
  "convidou alguém para a equipe": { es: "invitó a alguien al equipo" },
  "criou": { es: "creó" },
  "desbloqueou um contato": { es: "desbloqueó un contacto" },
  // Nome de exibição das habilidades do catálogo (lib/ai/nome-da-habilidade.ts).
  "Objeção de preço": { es: "Objeción de precio" },
  // Frases do Histórico de alterações para o dia a dia (lib/audit/frase.ts).
  "usou uma ferramenta do CRM": { es: "usó una herramienta del CRM" },
  "passou o atendimento para uma pessoa": { es: "pasó la atención a una persona" },
  "pausou a IA numa conversa": { es: "pausó la IA en una conversación" },
  "marcou um lembrete numa conversa": { es: "puso un recordatorio en una conversación" },
  "marcou a chegada de um paciente": { es: "marcó la llegada de un paciente" },
  "desfez a chegada de um paciente": { es: "deshizo la llegada de un paciente" },
  "marcou um paciente em atendimento": { es: "marcó a un paciente en atención" },
  "registrou o resultado de uma consulta": { es: "registró el resultado de una cita" },
  "excluiu uma consulta": { es: "excluyó una cita" },
  "registrou a confirmação de presença de um paciente": { es: "registró la confirmación de asistencia de un paciente" },
  "enviou lembrete de consulta": { es: "envió recordatorio de cita" },
  "bloqueou um dia ou um horário da agenda": { es: "bloqueó un día o un horario de la agenda" },
  "abriu um dia ou um horário da agenda": { es: "abrió un día o un horario de la agenda" },
  "removeu um bloqueio ou uma abertura da agenda": { es: "quitó un bloqueo o una apertura de la agenda" },
  "criou um tipo de agendamento": { es: "creó un tipo de cita" },
  "alterou um tipo de agendamento": { es: "modificó un tipo de cita" },
  "desativou um tipo de agendamento": { es: "desactivó un tipo de cita" },
  "reativou um tipo de agendamento": { es: "reactivó un tipo de cita" },
  "registrou uma venda": { es: "registró una venta" },
  "apagou uma venda": { es: "borró una venta" },
  "desmarcou uma consulta": { es: "canceló una cita" },
  "enviou um exame ao Prontuário": { es: "envió un examen a la historia clínica" },
  "tentou enviar um exame ao Prontuário, sem sucesso": { es: "intentó enviar un examen a la historia clínica, sin éxito" },
  "o Prontuário": { es: "la historia clínica" },
  "duplicou": { es: "duplicó" },
  "encerrou": { es: "cerró" },
  "entrou no sistema": { es: "entró al sistema" },
  "entrou pelo EvaLink": { es: "entró por EvaLink" },
  "enviou": { es: "envió" },
  "errou a senha ao entrar": { es: "se equivocó de contraseña al entrar" },
  "escreveu uma nota numa conversa": { es: "escribió una nota en una conversación" },
  "exportou": { es: "exportó" },
  "importou": { es: "importó" },
  "juntou duas fichas de contato": { es: "unió dos fichas de contacto" },
  "marcou um negócio como ganho": { es: "marcó un negocio como ganado" },
  "marcou um negócio como perdido": { es: "marcó un negocio como perdido" },
  "marcou uma consulta": { es: "agendó una cita" },
  "mudou as etiquetas de": { es: "cambió las etiquetas de" },
  "mudou o papel de alguém da equipe": { es: "cambió el rol de alguien del equipo" },
  "mudou um negócio de etapa": { es: "cambió un negocio de etapa" },
  "o acesso": { es: "el acceso" },
  "pausou": { es: "pausó" },
  "publicou": { es: "publicó" },
  "reativou": { es: "reactivó" },
  "recebeu": { es: "recibió" },
  "remarcou uma consulta": { es: "reprogramó una cita" },
  "retomou": { es: "reanudó" },
  "revogou": { es: "revocó" },
  "saiu do sistema": { es: "salió del sistema" },
  "transferiu": { es: "transfirió" },
  "trocou a senha": { es: "cambió la contraseña" },
  "um agente de IA": { es: "un agente de IA" },
  "um contato": { es: "un contacto" },
  "um follow-up": { es: "un seguimiento" },
  "um formulário": { es: "un formulario" },
  "um funil": { es: "un embudo" },
  "um membro da equipe": { es: "un miembro del equipo" },
  "um negócio": { es: "un negocio" },
  "um pedido de LGPD": { es: "una solicitud de LGPD" },
  "uma automação": { es: "una automatización" },
  "uma campanha": { es: "una campaña" },
  "uma conexão": { es: "una conexión" },
  "uma conversa": { es: "una conversación" },
  "uma mensagem": { es: "un mensaje" },
  "uma resposta rápida": { es: "una respuesta rápida" },
  "uma tarefa": { es: "una tarea" },
  "viu o CPF de um contato": { es: "vio el CPF de un contacto" },
  "Nenhum log no período.": { es: "Ningún registro en el período." },
  "Histórico append-only de mutações na organização. Manager+.": { es: "Historial append-only de cambios en la organización. Manager+." },
  "O que isso custou": { es: "Lo que esto costó" },
  "Uma conversa conta como perdida no silêncio após": { es: "Una conversación cuenta como perdida en el silencio tras" },
  "sem resposta": { es: "sin respuesta" },
  "(padrão do sistema)": { es: "(predeterminado del sistema)" },
  "Contar como perdida no silêncio após": { es: "Contar como perdida en el silencio tras" },
  "Horas de silêncio até considerar a conversa perdida": { es: "Horas de silencio hasta considerar la conversación perdida" },
  "horas sem resposta.": { es: "horas sin respuesta." },
  "Use um número inteiro entre 1 e 2160.": { es: "Usa un número entero entre 1 y 2160." },
  "Não foi possível salvar. Tente de novo.": { es: "No se pudo guardar. Inténtalo de nuevo." },
  "Carregando o custo do atendimento…": { es: "Cargando el costo de la atención…" },
  "Erro ao carregar o custo do atendimento.": { es: "Error al cargar el costo de la atención." },
  "Custo do atendimento": { es: "Costo de la atención" },
  "O que o resultado custou para os dois lados.": { es: "Lo que el resultado costó para ambos lados." },
  "Nenhum atendimento encerrado no período — os números abaixo ainda não têm base.": { es: "Ninguna atención cerrada en el período — los números de abajo todavía no tienen base." },
  "Base:": { es: "Base:" },
  "atendimento encerrado": { es: "atención cerrada" },
  "atendimentos encerrados": { es: "atenciones cerradas" },
  "nos últimos 30 dias, e": { es: "en los últimos 30 días, y" },
  "ainda abertos.": { es: "todavía abiertas." },
  "\"—\" significa que não houve dado suficiente para medir, e não que o valor seja zero.": { es: "\"—\" significa que no hubo datos suficientes para medir, y no que el valor sea cero." },
  "Erro ao carregar métricas.": { es: "Error al cargar las métricas." },
  "Todos os atendentes": { es: "Todos los agentes" },
  "(você)": { es: "(tú)" },
  "Nenhuma etapa configurada.": { es: "Ninguna etapa configurada." },
  "Performance por atendente": { es: "Rendimiento por agente" },
  "Sua performance": { es: "Tu rendimiento" },
  "Sem atividade no período (ganhos/perdidos, conversas ou respostas).": { es: "Sin actividad en el período (ganados/perdidos, conversaciones o respuestas)." },
  "1ª resposta (média)": { es: "1ª respuesta (promedio)" },
  "Custo do atendimento, funil e desempenho de cada atendente nos últimos 30 dias.": { es: "Costo de la atención, embudo y rendimiento de cada agente en los últimos 30 días." },
  "Custo do atendimento, seu funil e seu desempenho nos últimos 30 dias.": { es: "Costo de la atención, tu embudo y tu rendimiento en los últimos 30 días." },
  "Custo do atendimento e desempenho de cada atendente nos últimos 30 dias. O funil mostra os cartões abertos agora.": { es: "Costo de la atención y rendimiento de cada agente en los últimos 30 días. El embudo muestra las tarjetas abiertas ahora." },
  "Custo do atendimento e seu desempenho nos últimos 30 dias. O funil mostra os seus cartões abertos agora.": { es: "Costo de la atención y tu rendimiento en los últimos 30 días. El embudo muestra tus tarjetas abiertas ahora." },
  "Nenhuma demanda em risco": { es: "Ninguna demanda en riesgo" },
  "Toda demanda aberta teve atividade recente ou já tem um retorno agendado.": { es: "Toda demanda abierta tuvo actividad reciente o ya tiene un retorno agendado." },
  "demanda aberta sem próximo passo": { es: "demanda abierta sin próximo paso" },
  "demandas abertas sem próximo passo": { es: "demandas abiertas sin próximo paso" },
  "Mostrando {{n}} de {{total}}": { es: "Mostrando {{n}} de {{total}}" },
  "Ninguém marcou o que acontece a seguir. Cada uma é alguém esperando sem que nada esteja combinado.": { es: "Nadie marcó qué pasa después. Cada una es alguien esperando sin que nada esté acordado." },
  "aberta há": { es: "abierta hace" },
  "crítico": { es: "crítico" },
  "em risco": { es: "en riesgo" },
  "em voo": { es: "en vuelo" },
  "Radar de risco": { es: "Radar de riesgo" },
  // Recomeçar o radar (migration 0370): app/app/radar/_components/RecomecoDoRadar.tsx.
  "Recomeçar o radar a partir de agora": { es: "Reiniciar el radar a partir de ahora" },
  "Recomeçar o radar a partir de agora?": { es: "¿Reiniciar el radar a partir de ahora?" },
  "O que não teve atividade até agora sai do radar. Nada é apagado: negócios, conversas e demandas continuam como estão, e o item volta sozinho se tiver atividade nova depois deste momento. Dá para desfazer.": {
    es: "Lo que no tuvo actividad hasta ahora sale del radar. No se borra nada: negocios, conversaciones y demandas siguen como están, y el ítem vuelve solo si tiene actividad nueva después de este momento. Se puede deshacer.",
  },
  "Recomeçar agora": { es: "Reiniciar ahora" },
  "Radar recomeçado a partir de agora": { es: "Radar reiniciado a partir de ahora" },
  "Radar recomeçado em": { es: "Radar reiniciado el" },
  "Desfazer": { es: "Deshacer" },
  "Voltar a mostrar tudo no radar?": { es: "¿Volver a mostrar todo en el radar?" },
  "Os negócios e as demandas de antes do recomeço voltam a aparecer no radar. Nada foi apagado enquanto estavam fora.": {
    es: "Los negocios y las demandas de antes del reinicio vuelven a aparecer en el radar. No se borró nada mientras estuvieron fuera.",
  },
  "Mostrar tudo de novo": { es: "Mostrar todo de nuevo" },
  "O radar voltou a mostrar tudo": { es: "El radar volvió a mostrar todo" },
  "Só um administrador pode recomeçar o radar.": { es: "Solo un administrador puede reiniciar el radar." },
  "Não foi possível recomeçar o radar.": { es: "No fue posible reiniciar el radar." },
  "Demandas abertas que esfriaram e precisam de você. Se o assistente já agendou um retorno, aparece como “em voo”; sem próximo passo, é risco de perder o cliente.": { es: "Demandas abiertas que se enfriaron y te necesitan. Si el asistente ya agendó un retorno, aparece como “en vuelo”; sin próximo paso, es riesgo de perder al cliente." },
  "Textos prontos para responder mais rápido no atendimento.": { es: "Textos listos para responder más rápido en la atención." },
  "Saudação inicial": { es: "Saludo inicial" },
  "Use": { es: "Usa" },
  "para personalizar.": { es: "para personalizar." },
  "Atalho (opcional)": { es: "Atajo (opcional)" },
  "Compartilhar com a equipe": { es: "Compartir con el equipo" },
  "Nenhum template ainda.": { es: "Ninguna plantilla todavía." },
  "Pessoal": { es: "Personal" },
  "Compartilhado": { es: "Compartido" },
  "Excluir este template?": { es: "¿Eliminar esta plantilla?" },
  "Essa ação não pode ser desfeita.": { es: "Esta acción no se puede deshacer." },
  "Scripts salvos para responder mais rápido; pessoais ou compartilhados com a equipe.": { es: "Guiones guardados para responder más rápido; personales o compartidos con el equipo." },
  "conexões": { es: "conexiones" },
  "de WhatsApp desconectadas": { es: "de WhatsApp desconectadas" },
  "nenhuma mensagem entra nem sai.": { es: "ningún mensaje entra ni sale." },
  "Escanear o QR": { es: "Escanear el QR" },
  "Ver conexões": { es: "Ver conexiones" },
  "Tente novamente em instantes. Se persistir, contate o suporte com o ID abaixo.": { es: "Inténtalo de nuevo en unos instantes. Si persiste, contacta al soporte con el ID de abajo." },
  "Nada encontrado para": { es: "Nada encontrado para" },
  "Seguir o idioma da empresa": { es: "Seguir el idioma de la empresa" },
  "Não foi possível trocar o idioma. Tente de novo.": {
    es: "No se pudo cambiar el idioma. Inténtalo de nuevo.",
  },
  "[{ \"key\": \"size\", \"label\": \"Tamanho\", \"type\": \"text\" }]": { es: "[{ \"key\": \"size\", \"label\": \"Tamaño\", \"type\": \"text\" }]" },

  // ─── Índice de Atrito: os rótulos nascem em lib/metrics/atrito.ts ───
  //
  // Aquele arquivo é lógica pura e não conhece idioma; quem traduz é o ponto
  // de renderização (`AtritoPanel`). Eles chegavam à tela em português com a
  // interface em espanhol — achado pela spec e2e, não pelo guarda estático:
  // `{par.titulo}` é uma expressão, e o guarda só enxerga literal.
  "O pior sinal: a pessoa pediu para sair.": { es: "La peor señal: la persona pidió darse de baja." },
  "Passagens registradas no negócio do cliente, por qualquer motivo: pedido do cliente, limite de gasto com IA, robô do outro lado ou passagem feita pela equipe. A de contato sem negócio não entra.": {
    es: "Pases registrados en el negocio del cliente, por cualquier motivo: pedido del cliente, límite de gasto con IA, robot del otro lado o pase hecho por el equipo. El de un contacto sin negocio no entra.",
  },
  "Freios do assistente (IA)": { es: "Frenos del asistente (IA)" },
  "Conversão": { es: "Conversión" },
  "Custo humano": { es: "Costo humano" },
  "Atendimentos abertos sem próximo passo": { es: "Atenciones abiertas sin próximo paso" },
  "Atendimentos encerrados": { es: "Atenciones cerradas" },
  "Atendimentos que precisaram subir de nível": { es: "Atenciones que necesitaron escalar" },
  "Descadastros no período": { es: "Bajas en el período" },
  "Espera por um atendente (mediana)": { es: "Espera por un agente (mediana)" },
  "Espera dos 10% que mais esperaram": { es: "Espera del 10% que más esperó" },
  "Retornos do assistente (IA) sem ser chamado (média)": { es: "Retornos del asistente (IA) sin ser llamado (promedio)" },
  "Insistência no pior caso": { es: "Insistencia en el peor caso" },
  "Intervenções da equipe por atendimento": { es: "Intervenciones del equipo por atención" },
  "Mensagens enviadas pelo assistente (IA)": { es: "Mensajes enviados por el asistente (IA)" },
  "Negócios ganhos": { es: "Negocios ganados" },
  "O cliente que mais recebeu retornos. A média esconde o exagero pontual.": { es: "El cliente que más retornos recibió. El promedio esconde el exceso puntual." },
  "O time respondeu pelo celular, contornando a ferramenta.": { es: "El equipo respondió por el celular, esquivando la herramienta." },
  "Passagens para atendente": { es: "Pases a un agente" },
  "Perguntas que a pessoa teve de repetir": { es: "Preguntas que la persona tuvo que repetir" },
  "Quantas vezes as regras de segurança seguraram o assistente (IA) antes de responder.": { es: "Cuántas veces las reglas de seguridad frenaron al asistente (IA) antes de responder." },
  "Respostas dadas pelo assistente (IA)": { es: "Respuestas dadas por el asistente (IA)" },
  "Respostas da equipe fora do sistema": { es: "Respuestas del equipo fuera del sistema" },
  "Trocas de mensagem até concluir (mediana)": { es: "Intercambios de mensajes hasta concluir (mediana)" },
  "Respostas barradas pelas regras (média por resposta)": { es: "Respuestas bloqueadas por las reglas (promedio por respuesta)" },
  "do atendente": { es: "del agente" },
  "aberto": { es: "abierto" },
  "aberto agora": { es: "abierto ahora" },
  "abertos agora": { es: "abiertos ahora" },
  "Nenhum cartão aberto agora.": { es: "Ninguna tarjeta abierta ahora." },
  "abertos": { es: "abiertos" },

  // ─── O que a main de 1.8.0 trouxe: acervo de conhecimento, push, agenda ───
  //
  // Telas que nasceram nos 88 commits entre a 1.7.0 e a 1.8.0, achadas pelo
  // guarda depois do merge. Nenhuma foi conferida a olho: a lista veio da
  // varredura de AST, e é ela que diz quando acabou.
  "Google Agenda desta instalação": { es: "Google Calendar de esta instalación" },
  "Com estas duas informações, quem atende consegue conectar a agenda pessoal do Google e ver os compromissos do CRM lá. Elas valem para a instalação inteira — cada pessoa conecta a conta dela depois, sozinha.": { es: "Con estos dos datos, quien atiende puede conectar su agenda personal de Google y ver allí las citas del CRM. Valen para toda la instalación — cada persona conecta su cuenta después, por su cuenta." },
  "Endereço de retorno": { es: "Dirección de retorno" },
  "Já existe uma chave cadastrada. Deixe em branco para mantê-la, ou digite uma nova para substituir.": { es: "Ya hay una clave registrada. Déjalo en blanco para mantenerla, o escribe una nueva para reemplazarla." },
  "Ela é guardada cifrada e nunca volta a aparecer nesta tela.": { es: "Se guarda cifrada y nunca vuelve a aparecer en esta pantalla." },
  "Essa chave tem aspas, vírgula ou espaço — sinal de que veio colada junto com o resto do arquivo. Copie só o valor que começa com GOCSPX-, sem nada colado depois.": { es: "Esta clave tiene comillas, comas o espacios: señal de que se pegó junto con el resto del archivo. Copia solo el valor que empieza con GOCSPX-, sin nada pegado después." },
  "A chave secreta tem caracteres que não existem numa chave do Google (como aspas, vírgula ou espaço). Copie só o valor que começa com GOCSPX-, sem nada colado depois.": { es: "La clave secreta tiene caracteres que no existen en una clave de Google (como comillas, comas o espacios). Copia solo el valor que empieza con GOCSPX-, sin nada pegado después." },
  "Esta instalação já tem as credenciais no arquivo de configuração do servidor. O que você salvar aqui passa a valer no lugar delas; apagar o que está aqui faz o sistema voltar a usar as do arquivo.": { es: "Esta instalación ya tiene las credenciales en el archivo de configuración del servidor. Lo que guardes aquí pasa a valer en su lugar; borrar lo de aquí hace que el sistema vuelva a usar las del archivo." },
  "Ao trocar uma credencial já em uso:": { es: "Al cambiar una credencial ya en uso:" },
  "quem já conectou a agenda vai precisar conectar de novo. O Google invalida as autorizações antigas quando o aplicativo muda — não há como evitar, e ninguém perde compromisso por isso.": { es: "quien ya conectó su agenda tendrá que conectarla otra vez. Google invalida las autorizaciones anteriores cuando la aplicación cambia — no hay forma de evitarlo, y nadie pierde ninguna cita por eso." },
  "Nunca configurado por aqui.": { es: "Nunca configurado por aquí." },
  "Credenciais do Google salvas.": { es: "Credenciales de Google guardadas." },
  "Ver CPF": { es: "Ver CPF" },
  "consulta registrada": { es: "consulta registrada" },
  "cadastrado": { es: "registrado" },
  "Abrindo…": { es: "Abriendo…" },
  "Não foi possível ler o CPF desta ficha.": { es: "No fue posible leer el CPF de esta ficha." },
  "importado(s) sem CPF": { es: "importado(s) sin CPF" },
  "CPF não foi gravado: a proteção de CPF desta instalação não está disponível. Peça ao administrador para rodar a atualização.": { es: "El CPF no fue guardado: la protección de CPF de esta instalación no está disponible. Pide al administrador que ejecute la actualización." },
  "cifra indisponível nesta instalação (GUC app.nuvemshop_oauth_key ausente) — o segredo não foi gravado": {
    es: "cifrado no disponible en esta instalación (GUC app.nuvemshop_oauth_key ausente) — el secreto no fue guardado",
  },
  "Falta cadastrar o aplicativo do Google desta instalação. Leva um minuto e você faz por aqui mesmo.": { es: "Falta registrar la aplicación de Google de esta instalación. Toma un minuto y lo haces aquí mismo." },

  // ─── O App da Meta da instalação (/admin/meta, migration 0257) ───
  "API Oficial da Meta desta instalação": { es: "API Oficial de Meta de esta instalación" },
  "É com estas duas informações que o sistema confere que cada mensagem recebida pelo número oficial veio mesmo da Meta. Elas valem para a instalação inteira — cada empresa conecta o próprio número depois, em Configurações › Conexões.": { es: "Con estos dos datos el sistema comprueba que cada mensaje recibido por el número oficial vino realmente de Meta. Valen para toda la instalación — cada empresa conecta su propio número después, en Configuración › Conexiones." },
  "Não deu para ler a configuração salva agora, então o que aparece abaixo pode não ser o que está valendo. Recarregue a página antes de trocar qualquer coisa.": { es: "No se pudo leer la configuración guardada ahora, así que lo que aparece abajo puede no ser lo que está vigente. Recarga la página antes de cambiar cualquier cosa." },
  "Chave secreta do aplicativo": { es: "Clave secreta de la aplicación" },
  "••••••••  (já cadastrada)": { es: "••••••••  (ya registrada)" },
  "32 letras e números": { es: "32 letras y números" },
  "Fica no painel da Meta, em Configurações do app › Básico. Ela é guardada cifrada e nunca volta a aparecer nesta tela.": { es: "Está en el panel de Meta, en Configuración de la app › Básica. Se guarda cifrada y nunca vuelve a aparecer en esta pantalla." },
  "Esta instalação já tem a chave e o token no arquivo de configuração do servidor. O que você salvar aqui passa a valer no lugar deles — e, a partir daí, é o token desta tela que precisa estar colado no painel da Meta.": { es: "Esta instalación ya tiene la clave y el token en el archivo de configuración del servidor. Lo que guardes aquí pasa a valer en su lugar — y, desde entonces, es el token de esta pantalla el que tiene que estar pegado en el panel de Meta." },
  "Última alteração em": { es: "Último cambio el" },
  "Já existe um token gerado.": { es: "Ya hay un token generado." },
  "Ainda não existe. Ele é criado pelo sistema na primeira vez que você salva a chave secreta — ninguém precisa inventar nada.": { es: "Todavía no existe. El sistema lo crea la primera vez que guardas la clave secreta — nadie tiene que inventar nada." },
  "Seu token de verificação": { es: "Tu token de verificación" },
  "Copie agora.": { es: "Cópialo ahora." },
  "Por segurança, ele não aparece de novo depois que você sair desta página. Se perder, é só gerar outro aqui.": { es: "Por seguridad, no vuelve a aparecer después de que salgas de esta página. Si lo pierdes, basta con generar otro aquí." },
  "No painel da Meta, em WhatsApp › Configuração › Webhook, este token vai no campo “Verificar token”. O outro campo, “URL de callback”, é de cada número: ele aparece em Configurações › Conexões › API Oficial (Meta), depois que o número é conectado. Abra Conexões em outra aba, para não perder o token desta página.": { es: "En el panel de Meta, en WhatsApp › Configuración › Webhook, este token va en el campo “Verificar token”. El otro campo, “URL de devolución de llamada”, es de cada número: aparece en Configuración › Conexiones › API Oficial (Meta), después de conectar el número. Abre Conexiones en otra pestaña, para no perder el token de esta página." },
  "Abrir Conexões em outra aba": { es: "Abrir Conexiones en otra pestaña" },
  "Abrir API Oficial (Meta) na administração": { es: "Abrir API Oficial (Meta) en la administración" },
  "Gerar token": { es: "Generar token" },
  "Gerar novo token": { es: "Generar nuevo token" },
  "Gerar um novo token de verificação?": { es: "¿Generar un nuevo token de verificación?" },
  "O token atual deixa de valer na hora. As mensagens que já chegam continuam chegando, porque elas são conferidas pela chave secreta. O que muda: a Meta só consegue confirmar o endereço do webhook de novo depois que você colar o token novo no painel dela.": { es: "El token actual deja de valer en el acto. Los mensajes que ya llegan siguen llegando, porque se comprueban con la clave secreta. Lo que cambia: Meta solo puede volver a confirmar la dirección del webhook después de que pegues el token nuevo en su panel." },
  "A chave parece incompleta. Copie de novo do painel da Meta — ela tem 32 caracteres.": { es: "La clave parece incompleta. Cópiala de nuevo del panel de Meta — tiene 32 caracteres." },
  "Cadastre a chave secreta do aplicativo primeiro. Sem ela o token não vale.": { es: "Registra primero la clave secreta de la aplicación. Sin ella el token no vale." },
  "Nada mudou. Digite uma chave nova para substituir a atual.": { es: "Nada cambió. Escribe una clave nueva para reemplazar la actual." },
  "Não consegui conferir o que já está gravado, então nada foi alterado. Tente de novo em instantes.": { es: "No pude comprobar lo que ya está guardado, así que no se cambió nada. Inténtalo de nuevo en unos instantes." },
  "Não deu para salvar, e nada foi gravado.": { es: "No se pudo guardar, y no se grabó nada." },
  "Chave secreta salva.": { es: "Clave secreta guardada." },
  "Token de verificação gerado.": { es: "Token de verificación generado." },
  "Não deu para copiar. Selecione o texto e copie à mão.": { es: "No se pudo copiar. Selecciona el texto y cópialo a mano." },
  "Já cadastrado na administração da instalação. Ele aparece uma vez só, quando é gerado — se não foi guardado, quem administra a instalação gera outro em Admin › API Oficial (Meta).": { es: "Ya registrado en la administración de la instalación. Aparece una sola vez, cuando se genera — si no se guardó, quien administra la instalación genera otro en Admin › API Oficial (Meta)." },
  "Ainda não configurado. Quem administra a instalação cadastra em Admin › API Oficial (Meta), e o token aparece lá pronto para copiar.": { es: "Todavía no configurado. Quien administra la instalación lo registra en Admin › API Oficial (Meta), y el token aparece allí listo para copiar." },
  "cifra indisponível nesta instalação (GUC app.nuvemshop_oauth_key ausente) — o verify token não foi gravado": { es: "cifrado no disponible en esta instalación (GUC app.nuvemshop_oauth_key ausente) — el verify token no fue guardado" },

  // ─── Instagram Direct: credencial do app (/admin/meta, migration 0277) ───
  "Instagram": { es: "Instagram" },
  "Painel da Meta › seu app › Instagram › Configuração da API com login do Instagram": { es: "Panel de Meta › tu app › Instagram › Configuración de la API con inicio de sesión de Instagram" },
  "Instagram App ID": { es: "Instagram App ID" },
  "Número do App ID": { es: "Número del App ID" },
  "Cadastro Incorporado (conectar WhatsApp pelo botão)": { es: "Registro Integrado (conectar WhatsApp con el botón)" },
  "Painel da Meta › seu app › Facebook Login for Business › Configurations. Com os dois valores, Configurações › Conexões › API Oficial (Meta) ganha o botão Conectar WhatsApp.": { es: "Panel de Meta › tu app › Facebook Login for Business › Configurations. Con los dos valores, Configuración › Conexiones › API Oficial (Meta) gana el botón Conectar WhatsApp." },
  "App ID": { es: "App ID" },
  "Configuration ID do Cadastro Incorporado": { es: "Configuration ID del Registro Integrado" },
  "Número da configuração": { es: "Número de la configuración" },
  "Cadastro Incorporado salvo.": { es: "Registro Integrado guardado." },
  "Instagram App Secret": { es: "Instagram App Secret" },
  "Guardada cifrada e nunca volta a aparecer nesta tela.": { es: "Se guarda cifrada y nunca vuelve a aparecer en esta pantalla." },
  "cifra indisponível nesta instalação (GUC app.nuvemshop_oauth_key ausente) — o segredo do Instagram não foi gravado": { es: "cifrado no disponible en esta instalación (GUC app.nuvemshop_oauth_key ausente) — el secreto de Instagram no fue guardado" },
  "Credencial do Instagram salva.": { es: "Credencial de Instagram guardada." },
  // ─── Instagram Direct: cartão em Conexões e Inbox (Task 9) ───
  "via": { es: "vía" },
  "Conta do Instagram conectada.": { es: "Cuenta de Instagram conectada." },
  "Login do Instagram cancelado. Nada foi conectado.": { es: "Inicio de sesión de Instagram cancelado. No se conectó nada." },
  "O link de conexão venceu. Clique em Conectar Instagram de novo.": { es: "El enlace de conexión venció. Haz clic en Conectar Instagram otra vez." },
  "Esta conta do Instagram já está conectada em outra organização desta instalação.": { es: "Esta cuenta de Instagram ya está conectada en otra organización de esta instalación." },
  "Falta cadastrar a credencial do Instagram no painel do administrador.": { es: "Falta registrar la credencial de Instagram en el panel del administrador." },
  "Não foi possível conectar o Instagram. Tente de novo.": { es: "No se pudo conectar Instagram. Inténtalo de nuevo." },
  "Origem padrão salva.": { es: "Origen predeterminado guardado." },
  "Não foi possível salvar a origem padrão.": { es: "No se pudo guardar el origen predeterminado." },
  "Para usar a Origem padrão, crie no funil padrão um campo do tipo lista.": { es: "Para usar el Origen predeterminado, crea en el embudo predeterminado un campo de tipo lista." },
  "Origem padrão": { es: "Origen predeterminado" },
  "Todo contato novo que chegar por esta conta nasce com este valor.": { es: "Todo contacto nuevo que llegue por esta cuenta nace con este valor." },
  "Não foi possível desconectar a conta.": { es: "No se pudo desconectar la cuenta." },
  "As mensagens do Direct das contas conectadas entram em Conversas e viram lead no funil.": { es: "Los mensajes del Direct de las cuentas conectadas entran a Conversaciones y se vuelven lead en el embudo." },
  "Não foi possível carregar as contas do Instagram.": { es: "No se pudieron cargar las cuentas de Instagram." },
  "Conta do Instagram": { es: "Cuenta de Instagram" },
  "Recebendo mensagens": { es: "Recibiendo mensajes" },
  "Precisa reconectar": { es: "Necesita reconectar" },
  "Chave válida até": { es: "Clave válida hasta" },
  "Conectar Instagram": { es: "Conectar Instagram" },
  "Falta a credencial do Instagram nesta instalação.": { es: "Falta la credencial de Instagram en esta instalación." },
  "Copie o Instagram App ID e o Instagram App Secret.": { es: "Copia el Instagram App ID y el Instagram App Secret." },
  "Quem administra a instalação cola os dois em Admin › API Oficial (Meta).": { es: "Quien administra la instalación pega los dos en Admin › API Oficial (Meta)." },
  "Conectar outra conta": { es: "Conectar otra cuenta" },
  "Desconectar esta conta?": { es: "¿Desconectar esta cuenta?" },
  "As mensagens novas do Direct deixam de entrar no CRM. As conversas que já estão aqui continuam.": { es: "Los mensajes nuevos del Direct dejan de entrar al CRM. Las conversaciones que ya están aquí continúan." },
  "Contato do Instagram": { es: "Contacto de Instagram" },
  "Este canal ainda não envia pelo CRM; responda pelo app dele por enquanto.": { es: "Este canal todavía no envía desde el CRM; por ahora, responde desde su app." },

  "O que ele consulta antes de responder": { es: "Qué consulta antes de responder" },
  "Marque o material do seu negócio que este assistente pode ler. Ele procura ali antes de responder, em vez de improvisar — e cita de onde tirou.": { es: "Marca el material de tu negocio que este asistente puede leer. Busca ahí antes de responder, en vez de improvisar — y cita de dónde lo sacó." },
  "Você ainda não cadastrou nenhum material.": { es: "Todavía no registraste ningún material." },
  "Comece pelo que ele mais vai precisar": { es: "Empieza por lo que más va a necesitar" },
  "— as perguntas que se repetem, e a política que você mais explica.": { es: "— las preguntas que se repiten, y la política que más explicas." },
  "ainda não preparado": { es: "todavía sin preparar" },
  "Sem nenhum material marcado, ele conversa normalmente — mas responde só com o que o modelo já sabe, e a ferramenta de busca nem entra na conversa dele.": { es: "Sin ningún material marcado, conversa normalmente — pero responde solo con lo que el modelo ya sabe, y la herramienta de búsqueda ni entra en su conversación." },
  "Você tem": { es: "Tienes" },
  "material": { es: "material" },
  "materiais": { es: "materiales" },
  "no acervo e este assistente não lê nenhum. Ele vai responder de improviso sobre assuntos que já estão escritos.": { es: "en el acervo y este asistente no lee ninguno. Va a responder de improviso sobre temas que ya están escritos." },
  "O fluxo começa quando uma automação em Configurações › Formulários e automações usa a ação «Iniciar fluxo de mensagem» apontando para este fluxo publicado.": { es: "El flujo empieza cuando una automatización en Configuración › Formularios y automatizaciones usa la acción «Iniciar flujo de mensaje» apuntando a este flujo publicado." },
  "Sai exatamente assim, sem IA. No laço,": { es: "Sale exactamente así, sin IA. En el bucle," },
  "{{volta}}": { es: "{{volta}}" },
  "{{voltas}}": { es: "{{voltas}}" },
  "viram o número da volta.": { es: "se vuelven el número de la vuelta." },
  "pelo modelo de reserva: a IA não escreveu a mensagem": { es: "por la plantilla de respaldo: la IA no escribió el mensaje" },
  "sem ler a conversa antes: a leitura falhou e a mensagem saiu mesmo assim": { es: "sin leer la conversación antes: la lectura falló y el mensaje salió igual" },
  "a promessa já tinha esperado o limite, e a mensagem saiu": { es: "la promesa ya había esperado el límite, y el mensaje salió" },
  "Sequência encerrada: uma pessoa da equipe está atendendo esta conversa.": { es: "Secuencia finalizada: una persona del equipo está atendiendo esta conversación." },
  "A IA não enviou a mensagem e o modelo de reserva também foi recusado pelas regras do atendimento.": { es: "La IA no envió el mensaje y la plantilla de respaldo también fue rechazada por las reglas de atención." },
  "Variáveis do contato:": { es: "Variables del contacto:" },
  "Variável sem valor sai do texto.": { es: "La variable sin valor sale del texto." },
  "vira Bom dia, Boa tarde ou Boa noite na hora do envio, no fuso da organização.": { es: "se convierte en Buenos días, Buenas tardes o Buenas noches a la hora del envío, en la zona horaria de la organización." },
  "Variante": { es: "Variante" },
  "Remover variante": { es: "Quitar variante" },
  "Adicionar variante": { es: "Agregar variante" },
  "Com variantes, cada contato recebe sempre a mesma redação deste passo, e contatos diferentes recebem redações diferentes. Além do texto principal, adicione até 4 variantes.": { es: "Con variantes, cada contacto recibe siempre la misma redacción de este paso, y contactos distintos reciben redacciones distintas. Además del texto principal, agrega hasta 4 variantes." },
  "Passo pulado: sem o nome do contato, a mensagem ficaria vazia.": { es: "Paso omitido: sin el nombre del contacto, el mensaje quedaría vacío." },
  "Passo pulado: as variáveis ficaram sem valor e a mensagem ficaria vazia.": { es: "Paso omitido: las variables quedaron sin valor y el mensaje quedaría vacío." },
  "Sequência encerrada: este número não está liberado para mensagens automáticas a este contato (modo de teste ou sem autorização).": { es: "Secuencia finalizada: este número no está habilitado para mensajes automáticos a este contacto (modo de prueba o sin autorización)." },
  "Contém": { es: "Contiene" },
  "É igual a": { es: "Es igual a" },
  "Não gravar": { es: "No guardar" },
  "Regras de texto": { es: "Reglas de texto" },
  "Gravar a resposta em": { es: "Guardar la respuesta en" },
  "Nome do contato": { es: "Nombre del contacto" },
  "Chave do campo personalizado": { es: "Clave del campo personalizado" },
  "Texto enviado ao contato": { es: "Texto enviado al contacto" },
  "Chave secreta do cliente": { es: "Clave secreta del cliente" },
  "Chave livre (use": { es: "Clave libre (usa" },
  "no laço)": { es: "en el bucle)" },
  "Crie os campos em Configurações › Etapas do funil. A resposta só grava quando o contato responde (não no timeout).": { es: "Crea los campos en Configuración › Etapas del embudo. La respuesta solo se guarda cuando el contacto responde (no en el timeout)." },
  "No máximo quantas voltas": { es: "Como máximo cuántas vueltas" },
  "A última resposta vira o número de voltas (ex.: 4 filhos). O teto evita um loop sem fim.": { es: "La última respuesta se vuelve el número de vueltas (ej.: 4 hijos). El tope evita un bucle sin fin." },
  "(adaptativo)": { es: "(adaptativo)" },
  "classes · espera de": { es: "clases · espera de" },
  "regras · espera de": { es: "reglas · espera de" },
  "grava resposta": { es: "guarda la respuesta" },
  "pula se já existir": { es: "salta si ya existe" },
  "confirma se já existir": { es: "confirma si ya existe" },
  "até": { es: "hasta" },
  "voltas": { es: "vueltas" },
  "Inscrições e versões deste fluxo são apagadas junto. Não é possível desfazer.": { es: "Las inscripciones y versiones de este flujo se borran junto. No se puede deshacer." },
  "Follow-ups reengajam contatos após silêncio, mudança de etapa, uma automação em Configurações › Formulários e automações ou a resposta do contato — sem depender de alguém lembrar de mandar mensagem.": { es: "Los seguimientos reenganchan contactos tras silencio, cambio de etapa, una automatización en Configuración › Formularios y automatizaciones o la respuesta del contacto — sin depender de que alguien se acuerde de mandar un mensaje." },
  "Fluxos automáticos de reengajamento — silêncio, etapa, webhook ou resposta do contato, sem intervenção em cada mensagem.": { es: "Flujos automáticos de reenganche — silencio, etapa, webhook o respuesta del contacto, sin intervención en cada mensaje." },
  "Nenhum material ainda.": { es: "Ningún material todavía." },
  "O agente ainda não conhece o seu negócio": { es: "El agente todavía no conoce tu negocio" },
  "Comece pelo que ele mais vai precisar: as perguntas que se repetem, e a política que você mais explica. Ele passa a consultar isso antes de responder, em vez de improvisar.": { es: "Empieza por lo que más va a necesitar: las preguntas que se repiten, y la política que más explicas. Pasa a consultar eso antes de responder, en vez de improvisar." },
  "Material arquivado não é consultado por nenhum assistente, e não é apagado — o histórico do que o agente já soube continua existindo.": { es: "El material archivado no lo consulta ningún asistente, y no se borra — el historial de lo que el agente supo sigue existiendo." },
  "O material do seu negócio que os assistentes consultam antes de responder. Cada assistente escolhe, na tela dele, o que pode ler daqui.": { es: "El material de tu negocio que los asistentes consultan antes de responder. Cada asistente elige, en su pantalla, qué puede leer de aquí." },
  "Aqui a IA lê o material e responde com as palavras dela; para uma resposta que sai igual, sem IA, use Perguntas frequentes.": { es: "Aquí la IA lee el material y responde con sus palabras; para una respuesta que sale igual, sin IA, usa Preguntas frecuentes." },
  " — edição bloqueada.": { es: " — edición bloqueada." },
  "O navegador bloqueou as notificações. Libere-as nas configurações do site e recarregue.": { es: "El navegador bloqueó las notificaciones. Habilítalas en la configuración del sitio y recarga." },
  "Os avisos chegam aqui mesmo com a aba fechada, depois que você liga a Notificação abaixo.": { es: "Los avisos llegan aquí incluso con la pestaña cerrada, después de que activas la Notificación de abajo." },
  "Nesta instalação, os avisos só aparecem com o site aberto.": { es: "En esta instalación, los avisos solo aparecen con el sitio abierto." },
  "Ligar a Notificação abaixo já faz o aviso aparecer na bandeja do sistema enquanto o site está aberto numa aba. Para receber também com a aba fechada, quem administra o servidor precisa configurar uma vez.": { es: "Activar la Notificación de abajo ya hace que el aviso aparezca en la bandeja del sistema mientras el sitio está abierto en una pestaña. Para recibirlo también con la pestaña cerrada, quien administra el servidor necesita configurarlo una vez." },
  "Como configurar no servidor": { es: "Cómo configurarlo en el servidor" },
  "Gere um par de chaves uma única vez e reinicie:": { es: "Genera un par de claves una sola vez y reinicia:" },
  "VAPID_PUBLIC_KEY": { es: "VAPID_PUBLIC_KEY" },
  "VAPID_PRIVATE_KEY": { es: "VAPID_PRIVATE_KEY" },
  ". Email ainda não está disponível.": { es: ". El email todavía no está disponible." },
  "sem responsável — definir quem atende": { es: "sin responsable — definir quién atiende" },
  "Campos do lead neste funil": { es: "Campos del lead en este embudo" },
  "Aparecem no dossiê do negócio. No follow-up, você escolhe em qual campo gravar a resposta.": { es: "Aparecen en el expediente del negocio. En el seguimiento, eliges en qué campo guardar la respuesta." },
  "Rótulo (Endereço)": { es: "Etiqueta (Dirección)" },
  "Opções, separadas por vírgula": { es: "Opciones, separadas por coma" },
  "Sem janelas, o roteamento aceita conversa a qualquer hora — mas a Agenda não oferece NENHUM horário para marcar. Adicione janelas para publicar seus horários de atendimento.": { es: "Sin franjas, el enrutamiento acepta conversación a cualquier hora — pero la Agenda no ofrece NINGÚN horario para agendar. Agrega franjas para publicar tus horarios de atención." },
  "Nenhuma janela publicada — ninguém consegue marcar com esta pessoa.": { es: "Ninguna franja publicada — nadie puede agendar con esta persona." },
  "Atendentes e horários de atendimento": { es: "Agentes y horarios de atención" },
  "Status, carga e capacidade de cada atendente — e a jornada semanal que decide os horários oferecidos na Agenda. Sem ela ninguém consegue marcar.": { es: "Estado, carga y capacidad de cada agente — y la jornada semanal que decide los horarios ofrecidos en la Agenda. Sin ella nadie puede agendar." },
  "Só gerentes e administradores editam os horários de atendimento da equipe. Para publicar os seus, peça a um gerente que abra esta aba e use o botão &ldquo;Editar horário&rdquo; ao lado do seu nome.": { es: "Solo gerentes y administradores editan los horarios de atención del equipo. Para publicar los tuyos, pídele a un gerente que abra esta pestaña y use el botón «Editar horario» al lado de tu nombre." },
  " — não publicado": { es: " — no publicado" },
  "Escolha um fluxo publicado": { es: "Elige un flujo publicado" },
  "Nenhum fluxo ativo. Publique um follow-up em Follow-ups para usá-lo aqui.": { es: "Ningún flujo activo. Publica un seguimiento en Seguimientos para usarlo aquí." },
  "Só entram fluxos publicados e ativos.": { es: "Solo entran flujos publicados y activos." },
  "Sem eles ninguém consegue marcar — nem você, nem o agente.": { es: "Sin ellos nadie puede agendar — ni tú, ni el agente." },
  "Configurar meus horários de atendimento": { es: "Configurar mis horarios de atención" },
  "Não consegui carregar os horários": { es: "No pude cargar los horarios" },
  "Os dias ficam bloqueados até eu conseguir — é mais seguro que oferecer um horário que talvez não exista. Numa instalação nova, isso costuma ser a jornada de atendimento que ainda não foi publicada.": { es: "Los días quedan bloqueados hasta que lo logre — es más seguro que ofrecer un horario que quizá no exista. En una instalación nueva, esto suele ser la jornada de atención que todavía no se publicó." },
  "Nenhum horário livre em": { es: "Ningún horario libre en" },
  "Não há horário livre publicado neste mês.": { es: "No hay horario libre publicado en este mes." },
  "Conferindo a chave com a OpenAI — leva alguns segundos.": { es: "Verificando la clave con OpenAI — toma unos segundos." },
  "Pronto para preparar material.": { es: "Listo para preparar material." },
  "Falta uma chave da OpenAI para o agente aprender o seu material": { es: "Falta una clave de OpenAI para que el agente aprenda tu material" },
  "Preparar um documento para o agente encontrá-lo usa a OpenAI, mesmo que o resto do seu assistente rode em outro provedor. Sem ela você consegue cadastrar o material, mas ele fica esperando — e o agente segue sem saber o que está nele.": { es: "Preparar un documento para que el agente lo encuentre usa OpenAI, aunque el resto de tu asistente corra en otro proveedor. Sin ella puedes registrar el material, pero queda esperando — y el agente sigue sin saber qué hay en él." },
  "Como você quer chamar esta chave": { es: "Cómo quieres llamar a esta clave" },
  "Você pega em": { es: "La consigues en" },
  ". Ela é guardada cifrada e nunca aparece de volta na tela.": { es: ". Se guarda cifrada y nunca vuelve a aparecer en la pantalla." },
  "Cadastrar a chave aqui": { es: "Registrar la clave aquí" },
  "ou veja todas em": { es: "o velas todas en" },
  "O que você salvar aqui substitui o conteúdo atual, e o agente é preparado de novo.": { es: "Lo que guardes aquí reemplaza el contenido actual, y el agente se prepara de nuevo." },
  "## Pergunta:": { es: "## Pregunta:" },
  "## Resposta:": { es: "## Respuesta:" },
  "Salvar conteúdo": { es: "Guardar contenido" },
  "nenhum assistente ainda": { es: "ningún asistente todavía" },
  "Por que não entrou": { es: "Por qué no entró" },
  "Ele consulta este material antes de responder sobre o seu negócio.": { es: "Consulta este material antes de responder sobre tu negocio." },
  "Que tipo de material é": { es: "Qué tipo de material es" },
  "PDF, Markdown ou texto, até 20 MB. Um PDF só de imagens escaneadas não tem letra nenhuma para ler — envie uma versão com texto selecionável.": { es: "PDF, Markdown o texto, hasta 20 MB. Un PDF solo de imágenes escaneadas no tiene ninguna letra para leer — envía una versión con texto seleccionable." },
  "…ou cole o texto aqui": { es: "…o pega el texto aquí" },
  "Sem uma chave da OpenAI, o material fica guardado e esperando — o agente só passa a conhecê-lo depois que a chave for cadastrada.": { es: "Sin una clave de OpenAI, el material queda guardado y esperando — el agente solo pasa a conocerlo después de que la clave sea registrada." },
  "São estes os trechos que ele procura antes de responder. Quando ele erra sobre este assunto, é aqui que se vê o porquê.": { es: "Estos son los fragmentos que busca antes de responder. Cuando se equivoca sobre este tema, aquí se ve por qué." },
  "Não consegui ler os trechos agora.": { es: "No pude leer los fragmentos ahora." },
  "Este material ainda não foi preparado — não há trecho nenhum para o agente encontrar.": { es: "Este material todavía no fue preparado — no hay ningún fragmento para que el agente encuentre." },
  "Mostrando os primeiros trechos de": { es: "Mostrando los primeros fragmentos de" },
  ". Uma tela não folheia mil pedaços — o restante está no acervo e o agente alcança todos.": { es: ". Una pantalla no hojea mil pedazos — el resto está en el acervo y el agente los alcanza todos." },
  "Este funil não tem campos extras.": { es: "Este embudo no tiene campos extra." },
  "Campos atualizados": { es: "Campos actualizados" },

  // ─── Tabela de Contatos ───
  //
  // Achados pelo e2e no CI, e não localmente: aqui o banco estava sem
  // contato nenhum, então a tabela não renderizava cabeçalho nem linha. O
  // guarda estático também não os vê — "Nome", "Status", "Ativo" não têm
  // acento, e a régua dele é ortográfica.
  "Tags": { es: "Etiquetas" },

  // ─── Agenda interativa (PR #382, entrou pela main durante este PR) ───
  "Horários livres de": { es: "Horarios libres de" },
  "Tipo de atendimento dos horários livres": {
    es: "Tipo de atención de los horarios libres",
  },
  "Você ainda não publicou seus horários de atendimento.": { es: "Todavía no publicaste tus horarios de atención." },
  // Porte de melgarafael/DeskcommCRM 83f52dd61 e 297e7ff5a (#896): a jornada de
  // quem a agenda mostra, sem acusar quem está logado, e o porquê da barra vazia.
  "A jornada de atendimento ainda não foi publicada.": { es: "La jornada de atención todavía no fue publicada." },
  "A jornada de atendimento ainda não foi publicada": { es: "La jornada de atención todavía no fue publicada" },
  "Sem eles ninguém consegue marcar — nem quem atende, nem o agente.": { es: "Sin ellos nadie puede agendar — ni quien atiende, ni el agente." },
  "Os nomes da equipe na agenda pedem um papel acima de Somente leitura. A grade continua funcionando.": { es: "Los nombres del equipo en la agenda requieren un rol superior a Solo lectura. La grilla sigue funcionando." },
  "Sem eles ninguém consegue marcar clicando na grade — nem você, nem o agente.": { es: "Sin ellos nadie puede agendar haciendo clic en la grilla — ni tú, ni el agente." },
  "Não foi possível carregar os horários.": { es: "No fue posible cargar los horarios." },
  "Os blocos ficam bloqueados até carregar — é mais seguro que oferecer um horário que talvez não exista.": { es: "Los bloques quedan bloqueados hasta que carguen — es más seguro que ofrecer un horario que quizá no exista." },
  "Configurar horários": { es: "Configurar horarios" },
  "Nenhum horário livre neste período.": { es: "Ningún horario libre en este período." },
  "Os blocos vazios continuam aqui, e o que estiver publicado fica clicável.": { es: "Los bloques vacíos siguen aquí, y lo que esté publicado queda clicable." },
  "Remarcar": { es: "Reprogramar" },
  "para": { es: "a" },
  "Remarcar {paciente} ({titulo}) de {de} para {para}?": { es: "¿Reprogramar a {paciente} ({titulo}) de {de} a {para}?" },
  "Remarcar {titulo} de {de} para {para}?": { es: "¿Reprogramar {titulo} de {de} a {para}?" },
  "Avise {paciente} do novo horário: a mudança não manda mensagem sozinha, a não ser por uma automação de remarcação.": { es: "Avisa a {paciente} del nuevo horario: el cambio no envía un mensaje solo, salvo con una automatización de reprogramación." },
  "Manter horário": { es: "Mantener horario" },
  "Abrir o dia {dia} · {n} na agenda": { es: "Abrir el día {dia} · {n} en la agenda" },
  "+{n} mais": { es: "+{n} más" },

  // ═══ As telas que só o passe do PR #352 alcançou ═══
  //
  // Contribuição de @JowaniOrantes: as 398 entradas abaixo são as que o
  // passe dele cobriu e este PR não tinha — Desempenho, auditoria do tenant,
  // Respostas rápidas, Radar, toasts de hook e as mensagens de erro da API.
  // Onde a mesma chave existia nos dois lados prevalece a tradução deste PR,
  // que é a que a spec de tela e o guarda de AST asseguram — as duas dizem a
  // mesma coisa em espanhol, então a escolha é de consistência, não de mérito.
  "Buscar…": { es: "Buscar…" },
  "Sobre os atendimentos encerrados no período.": { es: "Sobre las atenciones cerradas en el período." },
  "Quantas vezes o assistente (IA) voltou a falar com o paciente sem ser chamado. Medido sobre os": { es: "Cuántas veces el asistente (IA) volvió a hablar con el paciente sin ser llamado. Medido sobre las" },
  "atendimentos que passaram por um atendente.": { es: "atenciones que pasaron por un agente." },
  "Conversas que morreram no silêncio (após": {
    es: "Conversaciones que murieron en el silencio (después de",
  },
  "conversas em que falamos: a pessoa não respondeu e ninguém encerrou.": {
    es: "conversaciones en las que hablamos: la persona no respondió y nadie cerró.",
  },
  "Piso:": { es: "Piso:" },
  "Conta só a repergunta quase literal — reformulada com outras palavras escapa desta medida.": {
    es: "Cuenta solo la repregunta casi literal — reformulada con otras palabras escapa de esta medida.",
  },
  "Igual à mediana: há poucas esperas medidas no período para os dois se separarem.": {
    es: "Igual a la mediana: hay pocas esperas medidas en el período para que los dos se separen.",
  },
  "É o que sente quem mais espera — a mediana esconde isso.": { es: "Es lo que siente quien más espera — la mediana lo esconde." },
  "abertos agora. Cada um é alguém esperando sem que nada esteja marcado para acontecer.": { es: "abiertas ahora. Cada una es alguien esperando sin que nada esté marcado para suceder." },
  "Esperas sem nenhuma resposta por mais de": {
    es: "Esperas sin ninguna respuesta por más de",
  },
  "falas do cliente. Quem sabe que vai esperar, espera; quem não sabe, desiste.": {
    es: "hablas del cliente. Quien sabe que va a esperar, espera; quien no sabe, desiste.",
  },
  "Tipo de recurso": { es: "Tipo de recurso" },
  "Novo template": { es: "Nuevo template" },
  "Editar template": { es: "Editar template" },
  "Excluir template": { es: "Eliminar template" },
  "Template excluído.": { es: "Template eliminado." },
  "Template atualizado.": { es: "Template actualizado." },
  "Template criado.": { es: "Template creado." },
  "Oi {{primeiro_nome}}, tudo bem?": { es: "Hola {{primeiro_nome}}, ¿todo bien?" },
  "Criar template": { es: "Crear template" },
  "Nova execução iniciada.": { es: "Nueva ejecución iniciada." },
  "Execução concluída.": { es: "Ejecución concluida." },
  "Orçamento atualizado": { es: "Presupuesto actualizado" },
  "Conversa transferida.": { es: "Conversación transferida." },
  "Atendente atualizado.": { es: "Agente actualizado." },
  "Roteamento atualizado.": { es: "Enrutamiento actualizado." },
  "Papel atualizado.": { es: "Rol actualizado." },

  // ─── Feedback: catálogo genérico de erros de API (ApiErrorToast) ───
  "Detalhes técnicos": { es: "Detalles técnicos" },
  "Requisição inválida. Recarregue e tente de novo.": {
    es: "Solicitud inválida. Recarga e intenta de nuevo.",
  },
  "Falha ao paginar. Volte ao início.": { es: "Fallo al paginar. Vuelve al inicio." },
  "Dados inválidos. Confira os campos destacados.": {
    es: "Datos inválidos. Revisa los campos destacados.",
  },
  "Sua sessão terminou. Entre de novo.": { es: "Tu sesión terminó. Inicia sesión de nuevo." },
  "Você não tem permissão para esta ação.": { es: "No tienes permiso para esta acción." },
  "Recurso não encontrado ou já removido.": { es: "Recurso no encontrado o ya eliminado." },
  "Organização não encontrada.": { es: "Organización no encontrada." },
  "Operação já processada.": { es: "Operación ya procesada." },
  "Outro atendente já assumiu.": { es: "Otro agente ya lo asumió." },
  "Este caso já foi respondido ou fechado.": { es: "Este caso ya fue respondido o cerrado." },
  "Calma — muitas tentativas. Espere alguns segundos.": {
    es: "Calma — demasiados intentos. Espera unos segundos.",
  },
  "Esta ação não pode ser desfeita: o contato já foi anonimizado.": {
    es: "Esta acción no se puede deshacer: el contacto ya fue anonimizado.",
  },
  "Erro interno. Tente de novo em instantes.": { es: "Error interno. Intenta de nuevo en instantes." },

  // ─── Segment error boundary genérico ───
  "Algo deu errado": { es: "Algo salió mal" },
  "Copiado!": { es: "¡Copiado!" },
  "Copiar ID": { es: "Copiar ID" },

  // ─── Impersonate banner (platform admin atuando como tenant) ───
  "Falha ao encerrar impersonate": { es: "Fallo al terminar el impersonate" },
  "Erro de rede ao encerrar impersonate": { es: "Error de red al terminar el impersonate" },
  "Modo Impersonate — atuando como": { es: "Modo Impersonate — actuando como" },
  "Encerrar impersonate e voltar ao admin": { es: "Terminar impersonate y volver al admin" },
  "Encerrando…": { es: "Terminando…" },

  // ─── Radar de risco ───
  "parado há": { es: "parado hace" },
  "Agente:": { es: "Agente:" },
  "sem nome": { es: "sin nombre" },
  "Com atendente": { es: "Con agente" },
  "Assistente na conversa": { es: "Asistente en la conversación" },
  "Sem dono": { es: "Sin dueño" },
  "Você assumiu a demanda": { es: "Asumiste la demanda" },
  "Assistente retorna": { es: "El asistente vuelve" },

  // ─── Merge PR #365 (Web Push, relógio HTTP e follow-up reativo) — i18n ───
  "Adicionar campo": { es: "Agregar campo" },
  "Campos do funil": { es: "Campos del embudo" },
  "Chave do campo": { es: "Clave del campo" },
  "Contato excluído.": { es: "Contacto eliminado." },
  "Disparado por uma automação": { es: "Disparado por una automatización" },
  "Email ainda não está disponível. In-app (toast) e Push (Chrome) já funcionam para as cinco categorias.": {
    es: "Email aún no está disponible. In-app (toast) y Push (Chrome) ya funcionan para las cinco categorías.",
  },
  "Excluindo…": { es: "Eliminando…" },
  "Excluir contato": { es: "Eliminar contacto" },
  "Excluir contato?": { es: "¿Eliminar contacto?" },
  "Fluxo de follow-up": { es: "Flujo de follow-up" },
  "Fluxo excluído.": { es: "Flujo eliminado." },
  "Iniciar conversa com": { es: "Iniciar conversación con" },
  "Iniciar conversa na tela de Conversas": { es: "Iniciar conversación en la pantalla de Conversaciones" },
  "Isso remove": { es: "Esto elimina" },
  "Novo campo": { es: "Nuevo campo" },
  "Opções do campo": { es: "Opciones del campo" },
  "Remover campo": { es: "Quitar campo" },
  "Rótulo do campo": { es: "Etiqueta del campo" },
  "Tipo do campo": { es: "Tipo del campo" },
  "chave (endereco)": { es: "clave (direccion)" },
  "e a conversa associada, se houver. Esta ação não pode ser desfeita.": {
    es: "y la conversación asociada, si la hay. Esta acción no puede deshacerse.",
  },

  // ─── Mensagens literais de `fail()` em app/api/v1/** ───
  //
  // Estas são o texto de erro que a ROTA escreve (não o `msg` de `COPY` do
  // ApiErrorToast, que já tem sua própria seção acima). Sem entrada aqui, a
  // frase da API chegava em português na tela de um usuário em espanhol —
  // `toastFor` caía direto em `err.message` sem passar por `t()`, e telas que
  // leem `err.message` fora do toast (ex.: diálogos com estado de erro
  // próprio) faziam o mesmo. A chave é o texto exato que `fail(code, texto,
  // status)` manda; strings com interpolação (template literal) não entram
  // aqui — não há como uma chave literal casar com um texto que muda por
  // requisição, e ficam em português por ora, mesmo comportamento de
  // degradação do resto deste arquivo.
  "account_id e api_key são obrigatórios": { es: "account_id y api_key son obligatorios" },
  "Agente não encontrado.": { es: "Agente no encontrado." },
  "Agente não encontrado nesta organização.": { es: "Agente no encontrado en esta organización." },
  "Agent não encontrado.": { es: "Agent no encontrado." },
  "Agent não encontrado nesta organização.": { es: "Agent no encontrado en esta organización." },
  "Agent não tem versão para duplicar.": { es: "El agent no tiene versión para duplicar." },
  "A imagem precisa ter até 5 MB.": { es: "La imagen debe tener hasta 5 MB." },
  "Imagem da resposta rápida": { es: "Imagen de la respuesta rápida" },
  "Imagem que não está na Biblioteca de mídia.": { es: "Imagen que no está en la Biblioteca de medios." },
  "Erro ao ler a imagem.": { es: "Error al leer la imagen." },
  "Enviar resposta com imagens": { es: "Enviar respuesta con imágenes" },
  "Imagem sem termo de uso válido na Biblioteca de mídia não sai: o sistema avisa e envia as outras.": { es: "La imagen sin término de uso válido en la Biblioteca de medios no se envía: el sistema avisa y envía las demás." },
  "Imagens da Biblioteca de mídia (opcional)": { es: "Imágenes de la Biblioteca de medios (opcional)" },
  "Até 5 imagens, na ordem em que saem. O texto vai como legenda da primeira.": { es: "Hasta 5 imágenes, en el orden en que salen. El texto va como leyenda de la primera." },
  "Imagem guardada na Biblioteca de mídia. Ela só sai depois de registrar o termo de uso de imagem lá.": { es: "Imagen guardada en la Biblioteca de medios. Solo se envía después de registrar allí el término de uso de imagen." },
  "Enviar imagem nova para a biblioteca": { es: "Enviar imagen nueva a la biblioteca" },
  "A imagem mostra uma pessoa": { es: "La imagen muestra a una persona" },
  "Esta mídia está em uma resposta rápida. Tire-a da resposta antes de apagar.": { es: "Este medio está en una respuesta rápida. Quítelo de la respuesta antes de borrarlo." },
  "Remover imagem": { es: "Quitar imagen" },
  "Cada resposta rápida tem no máximo 5 imagens.": { es: "Cada respuesta rápida admite un máximo de 5 imágenes." },
  "Imagens": { es: "Imágenes" },
  "Imagem não encontrada.": { es: "Imagen no encontrada." },
  "Apenas versões 'draft' podem ser editadas.": { es: "Solo las versiones 'draft' pueden editarse." },
  "Arquivo acima de 50MB.": { es: "Archivo mayor a 50MB." },
  "Arquivo excede o limite de 20MB.": { es: "El archivo supera el límite de 20MB." },
  "Atendente não encontrado na organização.": { es: "Atendiente no encontrado en la organización." },
  "Atualização não encontrada.": { es: "Actualización no encontrada." },
  "Audit entry not found": { es: "Entrada de audit no encontrada" },
  "Auth indisponível": { es: "Auth no disponible" },
  "Auth required.": { es: "Auth requerido." },
  "Aviso não encontrado nesta organização.": { es: "Aviso no encontrado en esta organización." },
  "Body vazio.": { es: "Body vacío." },
  "Caminho inválido.": { es: "Ruta inválida." },
  "Campo 'agent_id' deve ser UUID válido.": { es: "El campo 'agent_id' debe ser un UUID válido." },
  "Campo 'file' ausente ou inválido.": { es: "Campo 'file' ausente o inválido." },
  "Campo 'file' (multipart) obrigatório.": { es: "Campo 'file' (multipart) obligatorio." },
  "Campo 'name' inválido (2-120 chars).": { es: "Campo 'name' inválido (2-120 caracteres)." },
  "Canal não encontrado.": { es: "Canal no encontrado." },
  "Caso não encontrado.": { es: "Caso no encontrado." },
  "chave não encontrada nesta organização": { es: "clave no encontrada en esta organización" },
  "Conexão não encontrada nesta organização.": { es: "Conexión no encontrada en esta organización." },
  "Conexão sem identificador utilizável.": { es: "Conexión sin identificador utilizable." },
  "Conflito de versionamento — tente novamente.": { es: "Conflicto de versionado — intenta de nuevo." },
  "Contato não encontrado.": { es: "Contacto no encontrado." },
  "Contato inválido.": { es: "Contacto inválido." },
  "Não foi possível desbloquear o contato.": { es: "No fue posible desbloquear el contacto." },
  Desbloquear: { es: "Desbloquear" },
  "Reiniciar teste": { es: "Reiniciar prueba" },
  "Reiniciar o teste deste contato?": { es: "¿Reiniciar la prueba de este contacto?" },
  "A próxima mensagem deste número será tratada pela IA como uma conversa nova. As mensagens antigas, o card do funil e os agendamentos continuam no CRM. Se houver consulta futura marcada, a IA ainda vai saber dela: cancele o agendamento para testar a marcação do zero. Só funciona para números que estão na lista de teste do canal.": { es: "El próximo mensaje de este número será tratado por la IA como una conversación nueva. Los mensajes antiguos, la tarjeta del embudo y las citas siguen en el CRM. Si hay una cita futura agendada, la IA todavía sabrá de ella: cancela la cita para probar el agendamiento desde cero. Solo funciona para números que están en la lista de prueba del canal." },
  "Teste reiniciado. A próxima mensagem começa do zero.": { es: "Prueba reiniciada. El próximo mensaje empieza de cero." },
  "Só dá para reiniciar o teste de um número que está na lista de teste do canal.": { es: "Solo se puede reiniciar la prueba de un número que está en la lista de prueba del canal." },
  "Não foi possível reiniciar o teste.": { es: "No fue posible reiniciar la prueba." },
  "Ficha vinculada": { es: "Ficha vinculada" },
  "Desvincular do Prontuário": { es: "Desvincular de la historia clínica" },
  "Desvincular do Prontuário?": { es: "¿Desvincular de la historia clínica?" },
  Desvincular: { es: "Desvincular" },
  "A ficha do Prontuário deixa de estar ligada a este contato. Nada é apagado no Prontuário. Depois, a ficha pode ser ligada ao contato certo. A mudança fica registrada no seu nome.": { es: "La ficha de la historia clínica deja de estar vinculada a este contacto. No se borra nada en la historia clínica. Después, la ficha puede vincularse al contacto correcto. El cambio queda registrado a tu nombre." },
  "Contato desvinculado do Prontuário.": { es: "Contacto desvinculado de la historia clínica." },
  "Não foi possível desvincular do Prontuário.": { es: "No fue posible desvincular de la historia clínica." },
  "Este contato não está vinculado ao Prontuário.": { es: "Este contacto no está vinculado a la historia clínica." },
  "Desbloquear este contato?": { es: "¿Desbloquear este contacto?" },
  "Este contato pediu para não receber mais mensagens. Se você desbloquear, ele volta a receber lembretes, campanhas e respostas. O negócio fechado como perdido continua fechado. O desbloqueio fica registrado no seu nome.": { es: "Este contacto pidió no recibir más mensajes. Si lo desbloqueas, vuelve a recibir recordatorios, campañas y respuestas. El negocio cerrado como perdido sigue cerrado. El desbloqueo queda registrado a tu nombre." },
  "content é obrigatório.": { es: "content es obligatorio." },
  "Conversa do caso sem contato associado.": { es: "La conversación del caso no tiene contacto asociado." },
  "Conversa não encontrada.": { es: "Conversación no encontrada." },
  "Conversa sem contato/canal.": { es: "Conversación sin contacto/canal." },
  "corpo inválido": { es: "cuerpo inválido" },
  "Corpo inválido.": { es: "Cuerpo inválido." },
  "Corpo inválido para desconectar.": { es: "Cuerpo inválido para desconectar." },
  "Corpo não é JSON válido.": { es: "El cuerpo no es un JSON válido." },
  "Credential desativada.": { es: "Credential desactivada." },
  "Credential não encontrada.": { es: "Credential no encontrada." },
  // Tela de credentials — editar/rotacionar a chave (PATCH). O texto da RECUSA
  // do DELETE não entra aqui: ele interpola a contagem e os nomes dos agentes,
  // então é montado em runtime e não tem chave fixa para traduzir.
  "Editar credencial": { es: "Editar credencial" },
  "Nova chave (opcional)": { es: "Clave nueva (opcional)" },
  "Em branco mantém a chave atual": { es: "En blanco mantiene la clave actual" },
  "Chave salva. Validando…": { es: "Clave guardada. Validando…" },
  "Chave trocada. A validação segue em segundo plano.": {
    es: "Clave cambiada. La validación sigue en segundo plano.",
  },
  "Credencial atualizada.": { es: "Credencial actualizada." },
  "Trocar a chave aqui mantém os agentes ligados nela: no próximo atendimento eles já usam a chave nova. Deixe a chave em branco para mudar só o nome.": {
    es: "Cambiar la clave aquí mantiene los agentes conectados a ella: en la próxima atención ya usan la clave nueva. Deja la clave en blanco para cambiar solo el nombre.",
  },
  "versão(ões) de agente": { es: "versión(es) de agente" },
  "Para trocar a chave, use editar. Para excluir, nenhuma versão pode estar usando a chave — e versão já publicada ou substituída não aceita mais apontar para outra chave, então a exclusão fica travada enquanto esse histórico existir.": {
    es: "Para cambiar la clave, usa editar. Para eliminar, ninguna versión puede estar usando la clave — y una versión ya publicada o reemplazada no acepta apuntar a otra clave, así que la eliminación queda bloqueada mientras ese historial exista.",
  },
  "Esta ação não pode ser desfeita.": { es: "Esta acción no se puede deshacer." },
  "cron secret ausente ou inválido": { es: "cron secret ausente o inválido" },
  "CSV vazio ou sem linhas de dados.": { es: "CSV vacío o sin filas de datos." },
  "Não foi possível conferir os contatos que já existem. Nada foi importado; tente de novo.": {
    es: "No se pudo comprobar los contactos que ya existen. No se importó nada; inténtelo de nuevo.",
  },
  "Não foi possível conferir os produtos que já existem. Nada foi importado; tente de novo.": {
    es: "No se pudo comprobar los productos que ya existen. No se importó nada; inténtelo de nuevo.",
  },
  "decision é obrigatório (accept | dismiss).": { es: "decision es obligatorio (accept | dismiss)." },
  "decision e proposal_id são obrigatórios.": { es: "decision y proposal_id son obligatorios." },
  "Demanda não encontrada, ou já encerrada.": { es: "Demanda no encontrada, o ya cerrada." },
  "Destino não é um atendente desta organização.": { es: "El destino no es un atendiente de esta organización." },
  "Dê um nome à etapa — é o que aparece no topo da coluna.": {
    es: "Ponle un nombre a la etapa — es lo que aparece arriba de la columna.",
  },
  "Dê um nome ao funil — é o que aparece na lista e no topo do quadro.": {
    es: "Ponle un nombre al embudo — es lo que aparece en la lista y arriba del tablero.",
  },
  "Dê um nome ao funil — é o que aparece na lista.": { es: "Ponle un nombre al embudo — es lo que aparece en la lista." },
  "Duas intenções não podem ter o mesmo nome no router.": {
    es: "Dos intenciones no pueden tener el mismo nombre en el router.",
  },
  "Enrollment já está encerrado.": { es: "El enrollment ya está cerrado." },
  "Enrollment não encontrado.": { es: "Enrollment no encontrado." },
  "Entrada de memória não encontrada nesta organização.": { es: "Entrada de memoria no encontrada en esta organización." },
  "Envie o mapeamento completo dos sete passos do atendimento.": {
    es: "Envía el mapeo completo de los siete pasos de la atención.",
  },
  "Envie o arquivo como multipart/form-data no campo 'file'.": {
    es: "Envía el archivo como multipart/form-data en el campo 'file'.",
  },
  "Erro ao agregar o uso de IA.": { es: "Error al agregar el uso de IA." },
  "Erro ao arquivar fonte.": { es: "Error al archivar la fuente." },
  "Erro ao atualizar agent.": { es: "Error al actualizar el agent." },
  "Erro ao atualizar credential.": { es: "Error al actualizar la credential." },
  "Erro ao atualizar fonte.": { es: "Error al actualizar la fuente." },
  "Erro ao atualizar orçamento.": { es: "Error al actualizar el presupuesto." },
  "Erro ao atualizar router.": { es: "Error al actualizar el router." },
  "Erro ao atualizar version.": { es: "Error al actualizar la version." },
  "Erro ao buscar agent.": { es: "Error al buscar el agent." },
  "Erro ao buscar membros do router.": { es: "Error al buscar los miembros del router." },
  "Erro ao buscar mensagem.": { es: "Error al buscar el mensaje." },
  "Erro ao buscar router.": { es: "Error al buscar el router." },
  "Erro ao buscar version.": { es: "Error al buscar la version." },
  "Erro ao carregar agent.": { es: "Error al cargar el agent." },
  "Erro ao carregar a versão da memória.": { es: "Error al cargar la versión de la memoria." },
  "Erro ao carregar catálogo de skills.": { es: "Error al cargar el catálogo de skills." },
  "Erro ao carregar descrição das skills.": { es: "Error al cargar la descripción de las skills." },
  "Erro ao carregar entradas da memória.": { es: "Error al cargar las entradas de la memoria." },
  "Erro ao carregar o agente.": { es: "Error al cargar el agente." },
  "Erro ao carregar router.": { es: "Error al cargar el router." },
  "Erro ao carregar skills instaladas.": { es: "Error al cargar las skills instaladas." },
  "Erro ao carregar versões da memória.": { es: "Error al cargar las versiones de la memoria." },
  "Erro ao consultar credential.": { es: "Error al consultar la credential." },
  "Erro ao contar membros dos routers.": { es: "Error al contar los miembros de los routers." },
  "Erro ao criar agent.": { es: "Error al crear el agent." },
  "Erro ao criar credential.": { es: "Error al crear la credential." },
  "Erro ao criar entrada de memória.": { es: "Error al crear la entrada de memoria." },
  "Erro ao criar fonte de conhecimento.": { es: "Error al crear la fuente de conocimiento." },
  "Erro ao criar nota.": { es: "Error al crear la nota." },
  "Erro ao criar orçamento.": { es: "Error al crear el presupuesto." },
  "Erro ao criar router.": { es: "Error al crear el router." },
  "Erro ao criar template.": { es: "Error al crear la plantilla." },
  "Erro ao criar versão inicial.": { es: "Error al crear la versión inicial." },
  "Erro ao criar version.": { es: "Error al crear la version." },
  "Erro ao deletar credential.": { es: "Error al eliminar la credential." },
  "Erro ao desativar agent.": { es: "Error al desactivar el agent." },
  "Erro ao desinstalar a skill.": { es: "Error al desinstalar la skill." },
  "Erro ao excluir nota.": { es: "Error al eliminar la nota." },
  "Erro ao excluir template.": { es: "Error al eliminar la plantilla." },
  "Erro ao fazer upload do arquivo.": { es: "Error al subir el archivo." },
  "Erro ao gravar membros do router.": { es: "Error al guardar los miembros del router." },
  "Erro ao importar o pacote de skill.": { es: "Error al importar el paquete de skill." },
  "Erro ao iniciar test run.": { es: "Error al iniciar el test run." },
  "Erro ao inserir novos itens FAQ.": { es: "Error al insertar nuevos ítems de FAQ." },
  "Erro ao instalar a skill.": { es: "Error al instalar la skill." },
  "Erro ao ler o orçamento.": { es: "Error al leer el presupuesto." },
  "Erro ao ler o uso das capacidades.": { es: "Error al leer el uso de las capacidades." },
  "Erro ao limpar membros do router.": { es: "Error al limpiar los miembros del router." },
  "Erro ao listar agents.": { es: "Error al listar agents." },
  "Erro ao listar credentials.": { es: "Error al listar credentials." },
  "Erro ao listar fontes de conhecimento.": { es: "Error al listar las fuentes de conocimiento." },
  "Erro ao listar modelos.": { es: "Error al listar los modelos." },
  "Erro ao listar notas.": { es: "Error al listar las notas." },
  "Erro ao listar routers.": { es: "Error al listar los routers." },
  "Erro ao listar runs.": { es: "Error al listar los runs." },
  "Erro ao listar templates.": { es: "Error al listar las plantillas." },
  "Erro ao listar versions.": { es: "Error al listar las versions." },
  "Erro ao pausar agent.": { es: "Error al pausar el agent." },
  "Erro ao preparar o link da imagem.": { es: "Error al preparar el enlace de la imagen." },
  "Erro ao processar o arquivo.": { es: "Error al procesar el archivo." },
  "Erro ao publicar.": { es: "Error al publicar." },
  "Erro ao registrar fonte de conhecimento.": { es: "Error al registrar la fuente de conocimiento." },
  "Erro ao remover itens antigos.": { es: "Error al eliminar ítems antiguos." },
  "Erro ao remover router.": { es: "Error al eliminar el router." },
  "Erro ao subir a imagem.": { es: "Error al subir la imagen." },
  "Erro ao subir o arquivo.": { es: "Error al subir el archivo." },
  "Erro ao subir o logo.": { es: "Error al subir el logo." },
  "Erro ao validar agent_id.": { es: "Error al validar agent_id." },
  "Erro ao validar conversa.": { es: "Error al validar la conversación." },
  "Erro ao verificar fonte.": { es: "Error al verificar la fuente." },
  "Erro ao verificar o número de WhatsApp.": { es: "Error al verificar el número de WhatsApp." },
  "Erro ao verificar uso da credential.": { es: "Error al verificar el uso de la credential." },
  "Esta atualização já terminou.": { es: "Esta actualización ya terminó." },
  "Este canal não gerencia definições.": { es: "Este canal no gestiona definiciones." },
  "Este caso já foi respondido por outra pessoa.": { es: "Este caso ya fue respondido por otra persona." },
  "Este número já tem um roteador ativo.": { es: "Este número ya tiene un router activo." },
  "Este retorno já aconteceu ou já foi cancelado.": { es: "Este seguimiento ya ocurrió o ya fue cancelado." },
  "Faça login.": { es: "Inicia sesión." },
  "Faça login para continuar.": { es: "Inicia sesión para continuar." },
  "Falha ao atualizar o aviso.": { es: "Fallo al actualizar el aviso." },
  "Já existe um aviso idêntico aberto nesta organização — reabrir duplicaria o alerta.": { es: "Ya existe un aviso idéntico abierto en esta organización: reabrir duplicaría la alerta." },
  "Falha ao carregar as propostas.": { es: "Fallo al cargar las propuestas." },
  "Falha ao carregar conexões/knobs.": { es: "Fallo al cargar conexiones/knobs." },
  "Falha ao carregar o caso.": { es: "Fallo al cargar el caso." },
  "Falha ao carregar o radar.": { es: "Fallo al cargar el radar." },
  "Falha ao carregar os avisos.": { es: "Fallo al cargar los avisos." },
  "Falha ao carregar os casos.": { es: "Fallo al cargar los casos." },
  "Falha ao decifrar credential.": { es: "Fallo al descifrar la credential." },
  "Falha ao listar funis.": { es: "Fallo al listar embudos." },
  "Falha ao processar multipart/form-data.": { es: "Fallo al procesar multipart/form-data." },
  "Falha ao salvar os knobs.": { es: "Fallo al guardar los knobs." },
  "Falha ao salvar o teto diário.": { es: "Fallo al guardar el tope diario." },
  "Faltam nome, idioma ou conteúdo.": { es: "Faltan nombre, idioma o contenido." },
  "Fluxo não encontrado.": { es: "Flujo no encontrado." },
  "Fluxo não tem rascunho pronto para publicar.": { es: "El flujo no tiene un borrador listo para publicar." },
  "Fluxo reprovado na validação de publish.": { es: "El flujo fue rechazado en la validación de publish." },
  "Follow-up não encontrado.": { es: "Follow-up no encontrado." },
  "Fonte de conhecimento não encontrada.": { es: "Fuente de conocimiento no encontrada." },
  "Fonte não encontrada.": { es: "Fuente no encontrada." },
  "Funil não encontrado.": { es: "Embudo no encontrado." },
  "Informe o novo horário.": { es: "Indica el nuevo horario." },
  "Já existe um fluxo com este nome.": { es: "Ya existe un flujo con este nombre." },
  "Já existe um contato com este telefone.": { es: "Ya existe un contacto con este teléfono." },
  "Janela inválida.": { es: "Ventana inválida." },
  "Janela inválida: 'from' deve ser anterior a 'to'.": { es: "Ventana inválida: 'from' debe ser anterior a 'to'." },
  "Lead não encontrado.": { es: "Lead no encontrado." },
  "Membro está revogado.": { es: "El miembro está revocado." },
  "Membro não encontrado.": { es: "Miembro no encontrado." },
  "Mensagem sem mídia.": { es: "Mensaje sin contenido multimedia." },
  "Mídia indisponível no momento.": { es: "Contenido multimedia no disponible en este momento." },
  "Muitas trocas de logo seguidas. Tente em alguns minutos.": {
    es: "Demasiados cambios de logo seguidos. Intenta en unos minutos.",
  },
  "nada foi gravado — verifique as permissões da organização": {
    es: "no se guardó nada — verifique los permisos de la organización",
  },
  "Não consegui checar o pedido de atualização.": { es: "No pude verificar la solicitud de actualización." },
  "Não consegui finalizar a atualização.": { es: "No pude finalizar la actualización." },
  "Não consegui gravar o estado.": { es: "No pude guardar el estado." },
  "Não consegui gravar o passo.": { es: "No pude guardar el paso." },
  "Não consegui ler a atualização.": { es: "No pude leer la actualización." },
  "Não consegui ler o estado da atualização.": { es: "No pude leer el estado de la actualización." },
  "Não consegui liberar a atualização travada.": { es: "No pude liberar la actualización trabada." },
  "Não consegui registrar o pedido de atualização.": { es: "No pude registrar la solicitud de actualización." },
  "Não entendi o que mudar nesta etapa.": { es: "No entendí qué cambiar en esta etapa." },
  "Não entendi o que mudar neste funil.": { es: "No entendí qué cambiar en este embudo." },
  "Não é possível revogar o próprio acesso.": { es: "No es posible revocar el propio acceso." },
  "Não foi possível gravar o dado.": { es: "No fue posible guardar el dato." },
  "Não há agenda do Google conectada para esta pessoa.": { es: "No hay una agenda de Google conectada para esta persona." },
  "Não há proposta pendente para este negócio.": { es: "No hay una propuesta pendiente para este negocio." },
  "Negócio não encontrado.": { es: "Negocio no encontrado." },
  "Nenhuma conexão de parceiro ativa.": { es: "Ninguna conexión de partner activa." },
  "nenhuma organização ativa": { es: "ninguna organización activa" },
  "Nenhuma organização ativa.": { es: "Ninguna organización activa." },
  "Nenhum campo mapeável (nome/telefone/email).": { es: "Ningún campo mapeable (nombre/teléfono/email)." },
  "Nenhum campo para alterar.": { es: "Ningún campo para modificar." },
  "Nome de skill inválido.": { es: "Nombre de skill inválido." },
  "Nota não encontrada.": { es: "Nota no encontrada." },
  "Número de WhatsApp não encontrado nesta organização.": { es: "Número de WhatsApp no encontrado en esta organización." },
  "O arquivo enviado é grande demais (máx. 5 MB por skill).": {
    es: "El archivo enviado es demasiado grande (máx. 5 MB por skill).",
  },
  "O evento original deste run foi removido.": { es: "El evento original de este run fue eliminado." },
  "O fim do período precisa ser depois do começo.": { es: "El fin del período debe ser posterior al inicio." },
  "O logo precisa ser PNG ou JPG.": { es: "El logo debe ser PNG o JPG." },
  "Outro atendente assumiu esta conversa agora.": { es: "Otro atendiente asumió esta conversación ahora." },
  "Parâmetro 'escopo' inválido.": { es: "Parámetro 'escopo' inválido." },
  "Parâmetros inválidos.": { es: "Parámetros inválidos." },
  "payload fora do contrato do canal": { es: "payload fuera del contrato del canal" },
  "Permissão insuficiente. Requer role >= manager.": { es: "Permiso insuficiente. Requiere role >= manager." },
  "phone_number_id, waba_id e token são obrigatórios": { es: "phone_number_id, waba_id y token son obligatorios" },
  "Pipeline não encontrado.": { es: "Pipeline no encontrado." },
  "provar a chave requer papel de administrador": { es: "probar la clave requiere rol de administrador" },
  "Provider desconhecido.": { es: "Provider desconocido." },
  "Rascunho da IA indisponível (config).": { es: "Borrador de la IA no disponible (config)." },
  "Regra do run não encontrada.": { es: "Regla del run no encontrada." },
  "Regra não encontrada.": { es: "Regla no encontrada." },
  "requer papel de administrador": { es: "requiere rol de administrador" },
  "requer papel de gerente ou superior": { es: "requiere rol de gerente o superior" },
  "Resposta ao caso indisponível (config).": { es: "Respuesta al caso no disponible (config)." },
  "Retorno não encontrado.": { es: "Seguimiento no encontrado." },
  "Router não encontrado.": { es: "Router no encontrado." },
  "O assunto atual não é um assunto deste roteador.": { es: "El tema actual no es un tema de este enrutador." },
  "Run não encontrado.": { es: "Run no encontrado." },
  "sem organização ativa": { es: "sin organización activa" },
  "Sem organização ativa": { es: "Sin organización activa" },
  "Sem organização ativa.": { es: "Sin organización activa." },
  "Sessão de canal não encontrada.": { es: "Sesión de canal no encontrada." },
  "Sessão expirada": { es: "Sesión expirada" },
  "Sessão sem token.": { es: "Sesión sin token." },
  "Skill não encontrada no catálogo de plataforma.": { es: "Skill no encontrada en el catálogo de la plataforma." },
  "Suba o Docker (docker compose up -d waha) e tente novamente.": {
    es: "Levanta el Docker (docker compose up -d waha) e intenta de nuevo.",
  },
  "Skill não está instalada nesta organização.": { es: "La skill no está instalada en esta organización." },
  "Solicitação não encontrada.": { es: "Solicitud no encontrada." },
  "Só manager+ cria template compartilhado.": { es: "Solo manager+ puede crear una plantilla compartida." },
  "Só o autor ou manager+ pode apagar esta nota.": { es: "Solo el autor o manager+ puede eliminar esta nota." },
  "Só o dono do servidor pode atualizar o sistema.": { es: "Solo el dueño del servidor puede actualizar el sistema." },
  "Stage não encontrado.": { es: "Stage no encontrado." },
  // ⚠️ FICA SEM TRADUÇÃO DE PROPÓSITO: a recusa 503 de
  // `app/api/v1/onboarding/whatsapp/session/route.ts` (contêiner do provedor de
  // WhatsApp fora do ar). A chave teria de repetir o texto da rota LETRA POR
  // LETRA, e esse texto NOMEIA o provedor — o que faz `pnpm lint:channels`
  // reprovar este arquivo pelo invariante 1 da doutrina `restricao-de-canal`.
  //
  // Medido duas vezes: a entrada derrubou o gate, e o comentário que eu escrevi
  // para explicar a ausência derrubou de novo, por citar o nome ao explicá-lo —
  // exatamente a armadilha que a própria catraca documenta. Daí esta redação
  // perifrástica, que não é estilo: é a única que passa.
  //
  // A rota está na lista de exceções da catraca; `lib/i18n/` não está, e ganhar
  // UMA frase traduzida não paga furar um invariante de arquitetura. Sem
  // entrada, a frase aparece em português — a degradação que este arquivo
  // inteiro já assume.
  "Sugestão não encontrada.": { es: "Sugerencia no encontrada." },
  "Telefone inválido.": { es: "Teléfono inválido." },
  "Template não encontrado.": { es: "Plantilla no encontrada." },
  "Tipo de agendamento não encontrado.": { es: "Tipo de agendamiento no encontrado." },
  // ─── app/api/v1/agenda/agendamentos/_handler.ts + lib/agenda/consulta.ts ───
  "O tipo deste agendamento não existe mais.": { es: "El tipo de este agendamiento ya no existe." },
  "Agendamento não encontrado.": { es: "Agendamiento no encontrado." },
  // ─── excluir agendamento lançado por engano (migration 0364) ───
  "Só gerente ou admin pode excluir um agendamento.": { es: "Solo gerente o admin puede eliminar un agendamiento." },
  "Não foi possível excluir este agendamento.": { es: "No fue posible eliminar este agendamiento." },
  "O compromisso mudou. Recarregue antes de confirmar.": { es: "La cita cambió. Recarga antes de confirmar." },
  "Informe o motivo da exclusão.": { es: "Informa el motivo de la eliminación." },
  "Excluir (lançado por engano)": { es: "Eliminar (registrado por error)" },
  "Excluir este agendamento?": { es: "¿Eliminar este agendamiento?" },
  "Use só para agendamento de teste ou lançado por engano. Ele sai da agenda, das listas e dos relatórios, e o horário fica livre. Se o paciente desmarcou, use \"Cancelar agendamento\".": {
    es: "Úsalo solo para un agendamiento de prueba o registrado por error. Sale de la agenda, de las listas y de los informes, y el horario queda libre. Si el paciente canceló, usa \"Cancelar cita\".",
  },
  "Motivo da exclusão": { es: "Motivo de la eliminación" },
  "Ex.: teste do sistema, paciente errado": { es: "Ej.: prueba del sistema, paciente equivocado" },
  "Excluir agendamento": { es: "Eliminar agendamiento" },
  "Excluído (lançado por engano)": { es: "Eliminado (registrado por error)" },
  "Este agendamento foi cancelado. Marque um novo em vez de reabrir este.": {
    es: "Este agendamiento fue cancelado. Agenda uno nuevo en vez de reabrir este.",
  },
  "Este compromisso ainda não começou — não dá para registrar se a pessoa veio ou faltou. Se ela avisou que não vem, desmarque em vez de registrar falta.": {
    es: "Este compromiso todavía no empezó — no se puede registrar si la persona vino o faltó. Si avisó que no viene, cancela en vez de registrar falta.",
  },
  "Este responsável ainda não publicou horários de atendimento.": {
    es: "Este responsable todavía no publicó horarios de atención.",
  },
  "Este horário não está disponível. Consulte os horários livres e escolha outro.": {
    es: "Este horario no está disponible. Consulta los horarios libres y elige otro.",
  },
  "Este horário já está ocupado na agenda de quem atende — por outro compromisso ou pelo Google Agenda.": {
    es: "Este horario ya está ocupado en la agenda de quien atiende — por otro compromiso o por Google Calendar.",
  },
  "listagem sem recorte: informe contato, lead, dia, período (de+ate) ou responsável.": {
    es: "listado sin recorte: indica contacto, lead, día, período (de+ate) o responsable.",
  },
  "O período não pode passar de 62 dias.": { es: "El período no puede pasar de 62 días." },
  "title e body são obrigatórios.": { es: "title y body son obligatorios." },
  "Token não encontrado.": { es: "Token no encontrado." },
  "tool_ids contém ids inexistentes no catálogo MCP.": { es: "tool_ids contiene ids inexistentes en el catálogo MCP." },
  "Validação de publish falhou.": { es: "La validación de publish falló." },
  "Versão não encontrada nesta organização.": { es: "Versión no encontrada en esta organización." },
  "Version não encontrada.": { es: "Version no encontrada." },
  "Você já está na versão mais recente.": { es: "Ya estás en la versión más reciente." },
  "Você não está atribuído a essa conversa.": { es: "No estás asignado a esta conversación." },
  "Web Push ainda não está no banco desta instalação.": { es: "Web Push aún no está en la base de datos de esta instalación." },
  "Web Push não configurado nesta instalação.": { es: "Web Push no configurado en esta instalación." },

  // ─── Merge da main 1.8.0 — textos que a reescrita trouxe ───
  //
  // Não são telas novas: são as MESMAS telas que este ramo já traduzia, cujo
  // texto a main reescreveu (acervo de conhecimento da 0181, o rótulo de
  // jornada que deixou de mentir "24/7", e a página de Notificações que passou
  // a dizer o que falta no `.env`). Traduzir de novo aqui é o preço de um ramo
  // longo — e o defeito conhecido é o oposto: deixar passar, e a tela volta ao
  // português sem que nada fique vermelho.
  //
  // Ausentes de propósito, porque a palavra é a MESMA nos dois idiomas e
  // `traduzir()` devolve a chave: "nunca", "Preparado", "Consultado por",
  // "Preparando…". Entrada que repete a chave é ruído que envelhece.
  "Vou preparar este material de novo — leva alguns instantes.": {
    es: "Voy a preparar este material de nuevo — toma unos instantes.",
  },
  "Material arquivado. O agente para de consultá-lo.": {
    es: "Material archivado. El agente deja de consultarlo.",
  },
  "Material de volta. Os assistentes voltam a consultá-lo.": { es: "Material de vuelta. Los asistentes vuelven a consultarlo." },
  "Desarquivar": { es: "Desarchivar" },
  "Deixam de consultar": { es: "Dejan de consultar" },
  "nenhum assistente usa hoje": { es: "ningún asistente lo usa hoy" },
  "Dá para desarquivar depois.": { es: "Se puede desarchivar después." },
  "Nenhum assistente vai consultar este material. Dá para desarquivar depois.": { es: "Ningún asistente va a consultar este material. Se puede desarchivar después." },
  "Só gerentes e administradores editam os horários de atendimento da equipe. Para publicar os seus, peça a um gerente que abra esta aba e use o botão “Editar horário” ao lado do seu nome.":
    {
      es: "Solo gerentes y administradores editan los horarios de atención del equipo. Para publicar los tuyos, pídele a un gerente que abra esta pestaña y use el botón “Editar horario” junto a tu nombre.",
    },
  "O resultado vai no arquivo": { es: "El resultado va en el archivo" },
  "Email ainda não está disponível.": { es: "El email todavía no está disponible." },
  "Trechos que o agente encontra": { es: "Fragmentos que el agente encuentra" },
  "Regra que você ensinou": { es: "Regla que enseñaste" },
  "Melhoria que você aprovou": { es: "Mejora que aprobaste" },
  "Habilidade instalada": { es: "Habilidad instalada" },
  "Preparar de novo": { es: "Preparar de nuevo" },
  "Ver o que ele aprendeu": { es: "Ver lo que aprendió" },
  "Não publicado": { es: "No publicado" },
  "Conexão do WhatsApp caiu — precisa escanear o QR de novo": {
    es: "Se cayó la conexión de WhatsApp — hay que escanear el QR de nuevo",
  },
  "Uma tarefa do assistente falhou e parou de tentar": {
    es: "Una tarea del asistente falló y dejó de intentarlo",
  },
  // Avisos técnicos do motor em frase de gente (lib/ai/agent-inbox-copy.ts, textoDeGenteDoAviso).
  "O sistema desistiu de uma tarefa depois de várias tentativas": {
    es: "El sistema desistió de una tarea después de varios intentos",
  },
  "O sistema tentou de novo algumas vezes e parou. O motivo está nos detalhes técnicos, para quem administra.": {
    es: "El sistema lo intentó de nuevo algunas veces y se detuvo. El motivo está en los detalles técnicos, para quien administra.",
  },
  "Uma rotina agendada foi desligada depois de falhar": {
    es: "Una rutina programada fue desactivada después de fallar",
  },
  "Ela não volta a rodar sozinha. Os detalhes técnicos dizem qual rotina foi, para quem administra.": {
    es: "No vuelve a ejecutarse sola. Los detalles técnicos dicen qué rutina fue, para quien administra.",
  },
  "Uma pessoa precisa assumir esta conversa": {
    es: "Una persona necesita asumir esta conversación",
  },
  // O motivo da passagem, no lugar do código gravado no corpo (motivoDoHandoffEmFrase).
  "O cliente pediu uma pessoa ou escreveu uma das palavras que chamam uma pessoa.": {
    es: "El cliente pidió una persona o escribió una de las palabras que llaman a una persona.",
  },
  "O assistente achou melhor passar a conversa para uma pessoa.": {
    es: "El asistente prefirió pasar la conversación a una persona.",
  },
  "O atendimento chegou a uma etapa que precisa de uma pessoa para ser concluída.": {
    es: "La atención llegó a una etapa que necesita a una persona para concluirse.",
  },
  "O cliente parece chateado ou insatisfeito.": { es: "El cliente parece molesto o insatisfecho." },
  "A conversa tocou em assunto jurídico.": { es: "La conversación tocó un asunto jurídico." },
  "A conversa tocou em reembolso.": { es: "La conversación tocó el tema de reembolso." },
  "O limite de gasto com IA foi atingido.": { es: "Se alcanzó el límite de gasto con IA." },
  "O custo de IA por resposta está acima do esperado": {
    es: "El costo de IA por respuesta está por encima de lo esperado",
  },
  "O assistente não está reaproveitando as instruções que já leu, e cada resposta sai mais cara. Os detalhes técnicos dizem quanto, para quem administra.": {
    es: "El asistente no está reutilizando las instrucciones que ya leyó, y cada respuesta sale más cara. Los detalles técnicos dicen cuánto, para quien administra.",
  },
  "Um evento recebido não pôde ser processado": { es: "Un evento recibido no se pudo procesar" },
  "O orçamento de IA foi atingido": { es: "Se alcanzó el presupuesto de IA" },
  "Conversa que precisa de uma pessoa": { es: "Conversación que necesita a una persona" },
  "Confirme a presença no compromisso": { es: "Confirme la asistencia a la cita" },
  "A recuperação precisa de uma decisão da equipe": { es: "La recuperación necesita una decisión del equipo" },
  "Um comentário do Instagram está parado sem resposta": { es: "Un comentario de Instagram está detenido sin respuesta" },
  "Proposta de melhoria do assistente aguardando sua revisão": {
    es: "Propuesta de mejora del asistente esperando tu revisión",
  },
  "O avaliador de qualidade precisa de recalibragem": {
    es: "El evaluador de calidad necesita recalibración",
  },
  "Um fluxo de follow-up precisa de atenção": { es: "Un flujo de follow-up necesita atención" },
  "Um fluxo de follow-up parou de tentar": { es: "Un flujo de follow-up dejó de intentarlo" },
  "Um follow-up parou: a mídia não pode ser enviada": { es: "Un follow-up se detuvo: el archivo multimedia no se puede enviar" },
  "O lead não respondeu no prazo que você definiu": {
    es: "El lead no respondió en el plazo que definiste",
  },
  "Próxima ação sem negócio definido — precisa da sua escolha": {
    es: "Próxima acción sin negocio definido — necesita que elijas",
  },
  "Negócios que já estavam parados — precisam de uma decisão": {
    es: "Negocios que ya estaban detenidos — necesitan una decisión",
  },
  "A sugestão de retomar contato venceu — decida": {
    es: "La sugerencia de retomar contacto venció — decide",
  },
  "Um atendimento saiu sem as ferramentas que você ligou": {
    es: "Una atención salió sin las capacidades que activaste",
  },
  "Uma resposta ficou presa e não chegou ao cliente": {
    es: "Una respuesta quedó atascada y no llegó al cliente",
  },
  "O agente não conseguiu ler uma foto ou áudio que o cliente enviou": {
    es: "El agente no pudo leer una foto o un audio que envió el cliente",
  },
  "Um modelo de mensagem mudou de situação na revisão": {
    es: "Una plantilla de mensaje cambió de estado en la revisión",
  },
  "Seu número de WhatsApp precisa de atenção": { es: "Tu número de WhatsApp necesita atención" },
  "O assistente prometeu algo a um cliente e ninguém ficou responsável": {
    es: "El asistente le prometió algo a un cliente y nadie quedó a cargo",
  },
  "Uma informação que o assistente ouviu de um cliente venceu sem ninguém conferir": {
    es: "Una información que el asistente escuchó de un cliente venció sin que nadie la revisara",
  },
  "O gasto de IA passou do aviso que você definiu": {
    es: "El gasto de IA superó el aviso que definiste",
  },
  "Um material que você enviou não entrou na base de conhecimento": {
    es: "Un material que enviaste no entró en la base de conocimiento",
  },
  "Aviso do sistema": { es: "Aviso del sistema" },
  // ─── lib/agent-engine/queue/espera-de-saldo.ts ───
  "A IA está sem saldo no provedor": { es: "La IA se quedó sin saldo en el proveedor" },
  "Revisar credencial": { es: "Revisar credencial" },
  // ─── lib/agent-engine/edge/llm/aviso-do-provedor.ts ───
  "A IA está sem crédito no provedor {provedor}": { es: "La IA se quedó sin crédito en el proveedor {provedor}" },
  "O provedor {provedor} recusou a chave da IA": { es: "El proveedor {provedor} rechazó la clave de la IA" },
  "Desde {dia} às {hora}, o provedor {provedor} recusa as chamadas porque a conta ficou sem crédito.": {
    es: "Desde el {dia} a las {hora}, el proveedor {provedor} rechaza las llamadas porque la cuenta se quedó sin crédito.",
  },
  "Desde {dia} às {hora}, o provedor {provedor} recusa a chave usada pela IA: ela é inválida, foi revogada ou perdeu a permissão.": {
    es: "Desde el {dia} a las {hora}, el proveedor {provedor} rechaza la clave que usa la IA: es inválida, fue revocada o perdió el permiso.",
  },
  "Tudo o que usa este provedor está parado. Se é ele que responde aos clientes, o assistente não está respondendo.": {
    es: "Todo lo que usa este proveedor está detenido. Si es el que responde a los clientes, el asistente no está respondiendo.",
  },
  "As leituras do Jev (clima da conversa e pedidos do cliente) estão paradas. O assistente continua respondendo normalmente.": {
    es: "Las lecturas de Jev (clima de la conversación y pedidos del cliente) están detenidas. El asistente sigue respondiendo normalmente.",
  },
  "O que fazer: coloque crédito na conta do provedor, no site dele. As respostas que ficaram na fila saem sozinhas quando o crédito voltar, por até 6 horas.": {
    es: "Qué hacer: carga crédito en la cuenta del proveedor, en su sitio. Las respuestas que quedaron en la fila salen solas cuando vuelva el crédito, durante hasta 6 horas.",
  },
  "O que fazer: gere uma chave nova no site do provedor e troque a chave em Configurações › Chaves de acesso à IA (a tela Configurações › Provedores mostra qual chave cada parte do sistema usa). Se a IA usa a chave do servidor, peça a quem administra a instalação para trocá-la.": {
    es: "Qué hacer: genera una clave nueva en el sitio del proveedor y cámbiala en Configuración › Claves de acceso a la IA (la pantalla Configuración › Proveedores muestra qué clave usa cada parte del sistema). Si la IA usa la clave del servidor, pide a quien administra la instalación que la cambie.",
  },
  "O que fazer: coloque crédito na conta da TypeSafe.": { es: "Qué hacer: carga crédito en la cuenta de TypeSafe." },
  "O que fazer: a chave do Jev fica na configuração do servidor (JEV_API_KEY). Peça a quem administra a instalação para trocá-la.": {
    es: "Qué hacer: la clave de Jev está en la configuración del servidor (JEV_API_KEY). Pide a quien administra la instalación que la cambie.",
  },
  "Abra a Central de avisos para ver o que fazer.": { es: "Abre la Central de avisos para ver qué hacer." },
  "Este aviso se fecha sozinho quando o provedor voltar a aceitar uma chamada.": {
    es: "Este aviso se cierra solo cuando el proveedor vuelva a aceptar una llamada.",
  },
  // `informativo` e `crítico` saem iguais nos dois idiomas — sem linha, por isso.
  "atenção": { es: "atención" },
  // ─── lib/ai/agent-inbox-copy.ts (copyDaPromessaSemDono) ───
  "O assistente prometeu algo ao cliente e ninguém ficou responsável": {
    es: "El asistente prometió algo al cliente y nadie se hizo responsable",
  },
  "Nesta conversa o assistente combinou algo com o cliente. Ele ainda não tem nenhuma capacidade marcada para registrar isso no sistema, então nada foi agendado nem anotado. Abra a conversa para ver o que foi combinado — e, na tela do assistente, marque o que ele pode fazer.": {
    es: "En esta conversación el asistente acordó algo con el cliente. Todavía no tiene ninguna capacidad marcada para registrar esto en el sistema, así que nada fue agendado ni anotado. Abre la conversación para ver qué se acordó — y, en la pantalla del asistente, marca lo que puede hacer.",
  },
  "Nesta conversa o assistente combinou algo com o cliente e não registrou nenhum próximo passo para isso — não há retorno agendado. Abra a conversa, veja o que foi combinado e decida quem faz.": {
    es: "En esta conversación el asistente acordó algo con el cliente y no registró ningún próximo paso para esto — no hay retorno agendado. Abre la conversación, mira qué se acordó y decide quién lo hace.",
  },
  "Nesta conversa o assistente combinou algo com o cliente, e a parte que organiza o sistema não rodou neste atendimento. Nada foi agendado. Abra a conversa para ver o que foi combinado e decida quem faz.": {
    es: "En esta conversación el asistente acordó algo con el cliente, y la parte que organiza el sistema no corrió en esta atención. Nada fue agendado. Abre la conversación para ver qué se acordó y decide quién lo hace.",
  },

  // ─── Estado do material do acervo (components/ai/SourceStatusBadge.tsx) ───
  //
  // A 1.8.0 reescreveu os seis rótulos e criou dois estados novos
  // (`indexando`, `sem_credencial`). O `t(label)` do componente sobreviveu ao
  // merge intacto — o que não sobreviveu foi a correspondência com o
  // dicionário, porque as CHAVES mudaram. Mesma classe da seção acima.
  "O agente já sabe": { es: "El agente ya lo sabe" },
  "Esperando a chave": { es: "Esperando la clave" },
  "Entrou pela metade": { es: "Entró a medias" },
  "Ainda não preparado": { es: "Todavía sin preparar" },
  // `Arquivado` não entra aqui: já existe lá em cima, sem aspas na chave.

  // ─── Navegação do painel de plataforma (components/admin/AdminSidebar.tsx) ───
  //
  // O único rótulo novo da 1.8.0 que NÃO é o empréstimo do inglês que esta
  // barra adota por convenção (Dashboard, Tenants, Audit…): é o nome próprio do
  // produto do Google, que muda de idioma — "Google Agenda" em pt-BR é
  // "Google Calendar" em espanhol.
  "Google Agenda": { es: "Google Calendar" },

  // ─── Acervo de conhecimento da 1.8.0 (PR #354) — telas novas do merge ───
  //
  // As cinco telas que a 1.8.0 trouxe (`NovoMaterialDialog`,
  // `ChaveDeConhecimento`, `EditarFaqDialog`, `TrechosDoMaterialDialog` e
  // `BasesDoAgente`) chegaram sem uma chamada de `t()` — 857 linhas de tela
  // nova em português. Junto vão os dois catálogos fechados que elas leem:
  // `TIPOS_DE_FONTE` (lib/ai/rag/tipos-de-fonte.ts) e `EXPLICACAO_DA_ORIGEM`
  // (lib/ai/embeddings/chave.ts), traduzidos no ponto de render, sem tocar
  // nos módulos — mesma fronteira dos outros vocabulários deste arquivo.
  //
  // Fora daqui de propósito: os avisos de `chave.ts` que interpolam contagem
  // ou nome de modelo (chave literal não casa com texto que muda por
  // requisição) e os dois EXEMPLOS do campo de conteúdo, presos ao regex de
  // língua fixa de `lib/ai/rag/ingest/faq.ts`.
  "trecho": { es: "fragmento" },
  "trechos": { es: "fragmentos" },
  "está marcado mas ainda não foi preparado — o agente não vai achar nada nele.": { es: "está marcado pero todavía no fue preparado — el agente no va a encontrar nada en él." },
  "materiais marcados ainda não foram preparados — o agente não vai achar nada neles.": { es: "materiales marcados todavía no fueron preparados — el agente no va a encontrar nada en ellos." },
  "Ver o acervo": { es: "Ver el acervo" },
  "Chave da OpenAI": { es: "Clave de OpenAI" },
  "Cole a chave inteira antes de salvar.": { es: "Pega la clave entera antes de guardar." },
  "Chave salva. Estamos conferindo com a OpenAI — leva alguns segundos.": { es: "Clave guardada. La estamos verificando con OpenAI — toma unos segundos." },
  "Usando a chave": { es: "Usando la clave" },
  "Ela é guardada cifrada e nunca aparece de volta na tela.": { es: "Se guarda cifrada y nunca vuelve a aparecer en pantalla." },
  "Salvar chave": { es: "Guardar clave" },
  "Não achei nenhum par pergunta/resposta. Use uma linha": { es: "No encontré ningún par pregunta/respuesta. Usa una línea" },
  "por item.": { es: "por elemento." },
  "Conteúdo salvo. Estou preparando de novo — leva alguns instantes.": { es: "Contenido guardado. Lo estoy preparando de nuevo — toma unos instantes." },
  "Não consegui ler o conteúdo atual.": { es: "No pude leer el contenido actual." },
  "Dê um nome ao material — é assim que você o encontra depois.": { es: "Ponle un nombre al material — así lo encuentras después." },
  "Envie um arquivo ou cole o conteúdo.": { es: "Envía un archivo o pega el contenido." },
  "Não consegui guardar o arquivo.": { es: "No pude guardar el archivo." },
  "Material cadastrado. Estou preparando — em instantes o agente já sabe.": { es: "Material cargado. Lo estoy preparando — en instantes el agente ya lo sabe." },
  "Material cadastrado. Ele fica esperando a chave da OpenAI para ser preparado.": { es: "Material cargado. Queda esperando la clave de OpenAI para ser preparado." },
  "Ensinar algo novo ao agente": { es: "Enseñarle algo nuevo al agente" },
  "Nome do material": { es: "Nombre del material" },
  "Perguntas frequentes da loja": { es: "Preguntas frecuentes de la tienda" },
  "Política de troca": { es: "Política de cambios" },
  "Arquivo (opcional)": { es: "Archivo (opcional)" },
  "Adicionar ao acervo": { es: "Agregar al acervo" },
  "O que o agente aprendeu de": { es: "Lo que el agente aprendió de" },
  "Trecho": { es: "Fragmento" },
  "Uma tela não folheia mil pedaços — o restante está no acervo e o agente alcança todos.": { es: "Una pantalla no hojea mil pedazos — el resto está en el acervo y el agente los alcanza todos." },
  "Perguntas e respostas": { es: "Preguntas y respuestas" },
  "As dúvidas que se repetem, com a resposta pronta. É o formato que o agente cita melhor, porque cada resposta chega inteira.": { es: "Las dudas que se repiten, con la respuesta lista. Es el formato que el agente cita mejor, porque cada respuesta llega entera." },
  "Um texto do seu negócio — política de troca, tabela de preços, manual, contrato. Envie o arquivo (PDF, Markdown ou texto) ou cole o conteúdo.": { es: "Un texto de tu negocio — política de cambios, lista de precios, manual, contrato. Envía el archivo (PDF, Markdown o texto) o pega el contenido." },
  "Conversas anteriores": { es: "Conversaciones anteriores" },
  "Atendimentos já resolvidos que alguém marcou como aproveitáveis, com os dados pessoais removidos.": { es: "Atenciones ya resueltas que alguien marcó como aprovechables, con los datos personales quitados." },
  "Entra sozinha: conversas resolvidas que alguém marcar como aproveitáveis pela IA são anonimizadas e indexadas em lote.": { es: "Entra sola: las conversaciones resueltas que alguien marque como aprovechables por la IA se anonimizan y se indexan en lote." },
  "Catálogo de produtos": { es: "Catálogo de productos" },

  // ─── Moeda da organização (Configurações › Organização, migration 0206) ───
  //
  // O RÓTULO das opções do seletor não tem chave de propósito: é código ISO +
  // símbolo ("MXN · $"), que não se traduz. A primeira versão usava nomes
  // ("Peso mexicano") por chave DINÂMICA, que o guarda do AST não enxerga —
  // passariam no CI e cairiam no português na tela em espanhol.
  "Moeda": { es: "Moneda" },
  "Vale para todo preço do catálogo. Produto já cadastrado guarda a moeda com que nasceu.": {
    es: "Vale para todo precio del catálogo. Un producto ya cargado conserva la moneda con la que nació.",
  },
  "Os produtos sincronizados da sua loja, com preço, descrição e disponibilidade.": { es: "Los productos sincronizados de tu tienda, con precio, descripción y disponibilidad." },
  "Entra sozinho: os produtos vêm da sincronização com a sua loja, não de conteúdo digitado aqui.": { es: "Entra solo: los productos vienen de la sincronización con tu tienda, no de contenido escrito aquí." },
  "Escolhida por você em Configurações › Provedores.": { es: "La elegiste en Configuración › Proveedores." },
  "Usando a chave OpenAI cadastrada em Configurações › Chaves de acesso à IA.": { es: "Usando la clave de OpenAI cargada en Configuración › Claves de acceso a la IA." },
  "Usando o gateway de IA configurado nesta instalação.": { es: "Usando el gateway de IA configurado en esta instalación." },
  "Usando a chave que veio na instalação.": { es: "Usando la clave que vino con la instalación." },
  "A chave escolhida em Configurações › Provedores para este ponto não está utilizável (desativada, apagada ou ainda não validada). Seguindo com a próxima chave disponível.": { es: "La clave elegida en Configuración › Proveedores para este punto no es utilizable (desactivada, borrada o todavía sin validar). Seguimos con la siguiente clave disponible." },

  // ─── Acervo: a listagem (app/app/ai/knowledge/sources/_client.tsx) ───
  //
  // Este arquivo escapou das DUAS varreduras do merge: não é arquivo NOVO (a
  // 1.8.0 o modificou), e não estava entre os que 'os dois lados tocaram'
  // porque o nosso lado nunca o tocou — ele já vinha sem i18n de antes. Um
  // arquivo com ZERO chamadas de `t()` também é invisível para o conferidor de
  // chaves, que só sabe achar `t()` cuja chave falta. Achado por QA visual: o
  // cartão da chave aparecia em espanhol e a lista logo abaixo, em português.
  "no acervo.": { es: "en el acervo." },
  "Adicionar material": { es: "Agregar material" },
  "arquivado": { es: "archivado" },
  "arquivados": { es: "archivados" },

  // ═══ A Agenda, do PR #379 ═══
  //
  // Contribuição de @JowaniOrantes: as 71 entradas do módulo de Agenda —
  // grade, marcação, histórico, filtro de pessoas e o cartão da conexão com o
  // Google. Vocabulário herdado dos passes anteriores de propósito:
  // agendamento→cita, atendente→agente, marcar→agendar.
  "MMMM 'de' yyyy": { es: "MMMM 'de' yyyy" },
  "d 'de' MMM": { es: "d 'de' MMM" },
  "d 'de' MMMM": { es: "d 'de' MMMM" },
  "EEEE, d 'de' MMMM": { es: "EEEE, d 'de' MMMM" },
  "EEEE, d 'de' MMM": { es: "EEEE, d 'de' MMM" },
  "Cancelando…": { es: "Cancelando…" },
  "Agenda conectada:": { es: "Agenda conectada:" },
  "Conectar Google": { es: "Conectar Google" },
  "atendido por": { es: "atendido por" },

  // ─── Agenda (módulo inteiro: grade, marcação, histórico, tipos, Google) ───
  //
  // A Agenda nasceu depois do inventário de telas que guiou a tradução do resto
  // do produto, então nunca teve uma linha aqui: ~3.500 linhas de tela em
  // português, com o item já visível na barra lateral.
  //
  // Os CATÁLOGOS fechados que ela lê (`ROTULO_DA_SITUACAO` em lib/agenda/tipos.ts,
  // `DESFECHOS` do retorno do OAuth, as categorias de tipo de agendamento) são
  // traduzidos no ponto de render — os módulos não mudam, mesma fronteira dos
  // outros vocabulários deste arquivo.
  //
  // VOZ: tuteo, o padrão deste arquivo — as entradas do composer que estavam em
  // voseo já foram corrigidas antes deste bloco.
  //
  // VOCABULÁRIO: "agendamento" → "cita", que é o que este dicionário já usava
  // (11 ocorrências contra 1). A exceção é o estado vazio da Agenda, que diz
  // "Los agendamientos" — entrada que NÃO é deste bloco e por isso fica como
  // está; trocá-la é decisão de quem a escreveu, e vai anotada no PR.
  "Novo agendamento": { es: "Nueva cita" },
  "Cancelar agendamento": { es: "Cancelar cita" },
  "Agendamento": { es: "Cita" },
  "EEEE, d 'de' MMMM 'às' HH:mm": { es: "EEEE, d 'de' MMMM 'a las' HH:mm" },
  "Conectar de novo": { es: "Conectar de nuevo" },
  "Fechar aviso": { es: "Cerrar aviso" },
  // A conjunção da lista de credenciais que faltam ("client_id e client_secret").
  "as credenciais": { es: "las credenciales" },
  "Cadastrar as credenciais do Google": { es: "Registrar las credenciales de Google" },
  "Agenda do Google conectada.": { es: "Agenda de Google conectada." },
  "Os compromissos que já estão lá aparecem aqui, e o que você marcar vai para lá.": { es: "Las citas que ya están allá aparecen aquí, y lo que agendes va para allá." },
  "Você cancelou a conexão.": { es: "Cancelaste la conexión." },
  "Nada mudou. Quando quiser, é só conectar de novo.": { es: "No cambió nada. Cuando quieras, solo conecta de nuevo." },
  "Esta instalação ainda não tem a conexão com o Google configurada": { es: "Esta instalación todavía no tiene configurada la conexión con Google" },
  "Não consegui guardar a conexão com segurança": { es: "No pude guardar la conexión de forma segura" },
  "A conexão demorou demais e expirou": { es: "La conexión tardó demasiado y expiró" },
  "Isso acontece quando a página fica aberta muito tempo. Conectar de novo resolve.": { es: "Esto pasa cuando la página queda abierta mucho tiempo. Conectar de nuevo lo resuelve." },
  "O Google devolveu uma resposta incompleta": { es: "Google devolvió una respuesta incompleta" },
  "Não deu para concluir a conexão. Tentar de novo costuma resolver.": { es: "No se pudo concluir la conexión. Intentar de nuevo suele resolverlo." },
  "O Google não confirmou a conexão": { es: "Google no confirmó la conexión" },
  "Não consegui ler os dados da conta do Google": { es: "No pude leer los datos de la cuenta de Google" },
  "A conexão foi autorizada, mas o Google não respondeu quem é a conta. Tente de novo.": { es: "La conexión fue autorizada, pero Google no respondió de qué cuenta se trata. Intenta de nuevo." },
  "A conexão funcionou, mas não consegui salvar": { es: "La conexión funcionó, pero no pude guardarla" },
  "Faltou permissão para ler e escrever na sua agenda": { es: "Faltó permiso para leer y escribir en tu agenda" },
  "Na tela do Google, algumas permissões ficaram desmarcadas. Sem elas eu não consigo ver seus horários ocupados nem enviar os agendamentos. Conecte de novo e mantenha as caixas marcadas.": { es: "En la pantalla de Google, algunos permisos quedaron sin marcar. Sin ellos no puedo ver tus horarios ocupados ni enviar las citas. Conecta de nuevo y deja las casillas marcadas." },
  "Não consegui conectar sua agenda do Google": { es: "No pude conectar tu agenda de Google" },
  "O resto da agenda continua funcionando normalmente. Tentar de novo costuma resolver.": { es: "El resto de la agenda sigue funcionando normalmente. Intentar de nuevo suele resolverlo." },
  "Tipo de agendamento criado.": { es: "Tipo de cita creado." },
  "Retorno": { es: "Seguimiento" },
  "Criar tipo": { es: "Crear tipo" },
  "Novo tipo de agendamento": { es: "Nuevo tipo de cita" },
  "desativado": { es: "desactivado" },
  "Procedimento": { es: "Procedimiento" },
  "Vistoria": { es: "Inspección" },
  "Reunião": { es: "Reunión" },
  "Demonstração": { es: "Demostración" },
  "Outro": { es: "Otro" },
  "Consulta": { es: "Consulta" },
  "Visita": { es: "Visita" },
  "Call": { es: "Call" },
  "Presencial": { es: "Presencial" },
  "Link de vídeo": { es: "Enlace de video" },
  "Profissionais na agenda": { es: "Profesionales en la agenda" },
  "Marcar": { es: "Agendar" },
  "ocupado na agenda do Google": { es: "ocupado en la agenda de Google" },
  "Dia": { es: "Día" },
  "Mês": { es: "Mes" },
  "Aguardando confirmação": { es: "Esperando confirmación" },
  "Realizado": { es: "Realizada" },
  "Faltou": { es: "No asistió" },
  "Confirmado": { es: "Confirmada" },
  "Não compareceu": { es: "No se presentó" },
  "fora deste mês": { es: "fuera de este mes" },
  "você ainda não publicou seus horários": { es: "todavía no publicaste tus horarios" },
  "não consegui carregar os horários": { es: "no pude cargar los horarios" },
  "este horário já passou": { es: "este horario ya pasó" },
  "já há um compromisso neste horário": { es: "ya hay una cita en este horario" },
  "fora dos horários que você publicou": { es: "fuera de los horarios que publicaste" },
  "nenhum horário livre neste dia": { es: "ningún horario libre en este día" },
  // O encaixe no painel de marcação (#858): a pessoa digita um horário fora da grade.
  "Outro horário": { es: "Otro horario" },
  "Usar": { es: "Usar" },
  "nenhum horário publicado neste dia": { es: "ningún horario publicado en este día" },
  "Nenhum horário publicado neste dia.": { es: "Ningún horario publicado en este día." },
  "Vale fora dos horários publicados. A agenda só recusa se o horário já estiver ocupado.": {
    es: "Vale fuera de los horarios publicados. La agenda solo lo rechaza si el horario ya está ocupado.",
  },
  "Não foi marcado. Tente de novo.": { es: "No se agendó. Inténtalo de nuevo." },
  "Marcar outro": { es: "Agendar otro" },
  "Ver na agenda": { es: "Ver en la agenda" },
  "horários": { es: "horarios" },
  "Carregando a agenda": { es: "Cargando la agenda" },

  // ═══ O que a reconciliação dos três PRs deixou a descoberto ═══
  //
  // Cinco chamadas `t()` que os merges trouxeram sem a chave correspondente —
  // o texto era embrulhado e caía no português —, mais a saída do onboarding
  // que a `main` acrescentou depois do último passe de tradução. Foi o guarda
  // de AST que apontou as seis, uma a uma; nenhuma apareceria abrindo tela.
  "Preparado": { es: "Preparado" },
  "Consultado por": { es: "Consultado por" },
  // Quem consultou cada material, das buscas do motor (lib/ai/knowledge/uso-do-acervo.ts).
  "Última consulta": { es: "Última consulta" },
  "todos os assistentes": { es: "todos los asistentes" },
  "ninguém nos últimos 30 dias": { es: "nadie en los últimos 30 días" },
  "Disponível para": { es: "Disponible para" },
  "nenhuma nos últimos 30 dias": { es: "ninguna en los últimos 30 días" },
  "não deu para ver agora": { es: "no se pudo ver ahora" },
  "Preparando…": { es: "Preparando…" },
  "Guardando…": { es: "Guardando…" },
  "tokens": { es: "tokens" },
  "Voltar para": { es: "Volver a" },
  "Ir para outra organização": { es: "Ir a otra organización" },

  // ─── Catálogo de produtos (app/app/products) ───
  //
  // O catálogo é a resposta do agente para "quanto custa". Quem opera uma loja
  // em espanhol vê a mesma tela; um preço explicado em português numa tela
  // espanhola é a primeira coisa que faz alguém desconfiar do sistema.
  "Produtos": { es: "Productos" },
  "O catálogo da loja. É daqui que o atendente de IA tira o preço quando alguém pergunta.": {
    es: "El catálogo de la tienda. De aquí saca el precio el asistente de IA cuando alguien pregunta.",
  },
  "Nenhum produto cadastrado ainda": { es: "Aún no hay productos cargados" },
  "Enquanto o catálogo estiver vazio, o atendente responde que não encontrou o produto — mesmo que a loja tenha.": {
    es: "Mientras el catálogo esté vacío, el asistente responde que no encontró el producto — aunque la tienda lo tenga.",
  },
  "Buscar por nome, código ou marca": { es: "Buscar por nombre, código o marca" },
  "Novo produto": { es: "Nuevo producto" },
  "Importar planilha": { es: "Importar planilla" },
  "Baixar planilha modelo": { es: "Descargar planilla modelo" },
  "Produto cadastrado": { es: "Producto cargado" },
  "Produto atualizado": { es: "Producto actualizado" },
  Editando: { es: "Editando" },
  "Produto desativado": { es: "Producto desactivado" },
  "Produto reativado": { es: "Producto reactivado" },
  "Não consegui ler essa planilha.": { es: "No pude leer esa planilla." },
  "Não consegui enviar o arquivo.": { es: "No pude enviar el archivo." },
  "Preço inválido. Escreva assim: 5.499,00": { es: "Precio inválido. Escríbalo así: 5.499,00" },
  "Custo inválido.": { es: "Costo inválido." },
  "novos": { es: "nuevos" },
  "atualizados": { es: "actualizados" },
  "linhas na planilha": { es: "líneas en la planilla" },
  "Não usei estas colunas:": { es: "No usé estas columnas:" },
  "Linhas que não entraram:": { es: "Líneas que no entraron:" },
  "…e mais": { es: "…y más" },
  "Código": { es: "Código" },
  "Preço de venda": { es: "Precio de venta" },
  "(opcional)": { es: "(opcional)" },
  "Serve para o atendente saber até onde pode negociar. Não aparece para o cliente.": {
    es: "Sirve para que el asistente sepa hasta dónde puede negociar. No se le muestra al cliente.",
  },
  "Controlar estoque deste produto": { es: "Controlar el stock de este producto" },
  "Quantidade": { es: "Cantidad" },
  "Sem controle de estoque, este produto sempre aparece como disponível para o atendente — é o certo para item sob encomenda ou fracionado.": {
    es: "Sin control de stock, este producto siempre aparece como disponible para el asistente — es lo correcto para un artículo por encargo o fraccionado.",
  },
  "Salvar produto": { es: "Guardar producto" },
  "em estoque": { es: "en stock" },
  "sem controle de estoque": { es: "sin control de stock" },
  "Da Precificação": { es: "De la Fijación de precios" },
  "Este item vem da Precificação. Código, nome, categoria, preço, custo e situação só mudam lá: altere na Precificação.": { es: "Este artículo viene de la Fijación de precios. Código, nombre, categoría, precio, costo y estado solo cambian allí: modifíquelo en la Fijación de precios." },
  "Desative na Precificação": { es: "Desactívelo en la Fijación de precios" },
  "Ações do produto": { es: "Acciones del producto" },
  "Este item vem da Precificação: altere na Precificação.": { es: "Este artículo viene de la Fijación de precios: modifíquelo en la Fijación de precios." },

  // Chamada de voz WhatsApp (WaCalls, spec 18)
  // "Chamar", não "Ligar" — a chave já existe com outro sentido (ativar/toggle,
  // linha ~3725: "Ligar" -> "Activar"). Mesma palavra em PT, contextos
  // diferentes; o dicionário é chaveado pelo texto, não por significado, então
  // a colisão vira TS1117 (chave duplicada) se as duas usarem a mesma string.
  "Chamar": { es: "Llamar" },
  "Em ligação": { es: "En llamada" },
  "Chamada de voz recebida": { es: "Llamada de voz recibida" },
  "Recusar chamada": { es: "Rechazar llamada" },
  "Atender chamada": { es: "Atender llamada" },
  "Chamando…": { es: "Llamando…" },
  // "Conectando…" já existe (linha ~3708, saúde do canal) com a MESMA
  // tradução — reaproveitado, não duplicado aqui.
  "Chamada em andamento": { es: "Llamada en curso" },
  "Reativar microfone": { es: "Reactivar micrófono" },
  "Silenciar microfone": { es: "Silenciar micrófono" },
  "Encerrar chamada": { es: "Finalizar llamada" },
  // Estado do TRANSPORTE de áudio, não da ligação — ver
  // `hooks/voice/useVoiceCallSession.ts` (`EstadoDaMidia`).
  "Abrindo o áudio…": { es: "Abriendo el audio…" },
  "Sem áudio: o canal de voz não abriu": { es: "Sin audio: el canal de voz no se abrió" },
  "O áudio desta ligação está em outra aba": { es: "El audio de esta llamada está en otra pestaña" },
  "Ouvir aqui": { es: "Escuchar aquí" },
  "O áudio caiu": { es: "El audio se cayó" },
  "Não consegui abrir o áudio. Confira o microfone.": { es: "No pude abrir el audio. Revisa el micrófono." },
  "Reconectar o áudio": { es: "Reconectar el audio" },
  "Chamada de voz": { es: "Llamada de voz" },
  "Chamada de voz sem resposta": { es: "Llamada de voz sin respuesta" },
  "A chamada de voz não está configurada.": { es: "La llamada de voz no está configurada." },
  "Falta o endereço do serviço (": { es: "Falta la dirección del servicio (" },
  ") nas variáveis de ambiente desta instalação.": {
    es: ") en las variables de entorno de esta instalación.",
  },
  "Chamada de voz por WhatsApp": { es: "Llamada de voz por WhatsApp" },
  "Um segundo aparelho vinculado ao mesmo número já conectado, só para ligar e atender chamadas. Escaneie uma vez para ativar.":
    {
      es: "Un segundo dispositivo vinculado al mismo número ya conectado, solo para llamar y atender llamadas. Escanee una vez para activar.",
    },
  "Não pareado": { es: "No emparejado" },
  "Aparelho pareado": { es: "Dispositivo emparejado" },
  "QR Code para parear chamada de voz": { es: "Código QR para emparejar llamada de voz" },
  "Parear chamada de voz": { es: "Emparejar llamada de voz" },
  "Risco aceito: um segundo aparelho vinculado ao mesmo número pode ser sinalizado pelo WhatsApp.":
    {
      es: "Riesgo aceptado: un segundo dispositivo vinculado al mismo número puede ser señalado por WhatsApp.",
    },
  "Pronto para ligar — o botão de chamar aparece nos contatos com telefone.": {
    es: "Listo para llamar — el botón de llamar aparece en los contactos con teléfono.",
  },
  "Chamada de voz pareada!": { es: "¡Llamada de voz emparejada!" },
  // Central de avisos: o RÓTULO DO KIND e a ORIENTAÇÃO passam por `t()`; o
  // título e o corpo do aviso NÃO — são linha de `agent_inbox_items`, escrita
  // pelo worker com dado de gente dentro (o telefone de quem ligou), e o
  // dicionário é chaveado pela frase inteira. Mesma regra de todo kind irmão:
  // nenhum título de aviso está aqui.
  "Alguém ligou e ninguém atendeu": { es: "Alguien llamó y nadie atendió" },
  "Retorne a ligação quando puder — quem ligou não foi atendido.": {
    es: "Devuelva la llamada cuando pueda — quien llamó no fue atendido.",
  },
  "Ligar de volta": { es: "Devolver la llamada" },
  // Supervisão de agente (migration 0263): rótulo e orientação do kind, e o
  // rótulo da linha do tempo. Título e corpo do aviso NÃO entram (mesma regra).
  "A supervisão deixou um ponto para a equipe decidir": {
    es: "La supervisión dejó un punto para que el equipo decida",
  },
  "Abra a conversa e decida se alguém da equipe assume o atendimento.": {
    es: "Abre la conversación y decide si alguien del equipo asume la atención.",
  },
  "Abra a conversa e confira se o cliente quer mesmo parar de receber mensagens.": {
    es: "Abre la conversación y verifica si el cliente de verdad quiere dejar de recibir mensajes.",
  },
  "Um cliente pediu para falar com uma pessoa": {
    es: "Un cliente pidió hablar con una persona",
  },
  "Um cliente pediu para parar de receber mensagens": {
    es: "Un cliente pidió dejar de recibir mensajes",
  },
  "Aceito que a última mensagem de cada cliente, limpa de CPF, telefone e e-mail, seja enviada à TypeSafe AI (EUA) para o Jev observar.": {
    es: "Acepto que el último mensaje de cada cliente, sin documento, teléfono ni correo, se envíe a TypeSafe AI (EE. UU.) para que Jev lo observe.",
  },
  "Clima da conversa": {
    es: "Clima de la conversación",
  },
  "Avisar a equipe": {
    es: "Avisar al equipo",
  },
  "Avisar a equipe?": {
    es: "¿Avisar al equipo?",
  },
  "avisos à equipe": {
    es: "avisos al equipo",
  },
  "Para voltar, clique em Observando nesta mesma linha.": {
    es: "Para volver, haga clic en Observando en esta misma línea.",
  },
  "Quando o Jev perceber um pedido para falar com uma pessoa que a regra não pegou, ele abre um aviso na Central para alguém da equipe decidir. Ele nunca passa a conversa sozinho, não cala o assistente e não responde o cliente.": {
    es: "Cuando Jev perciba un pedido para hablar con una persona que la regla no detectó, abre un aviso en la Central para que alguien del equipo decida. Nunca transfiere la conversación por su cuenta, no silencia al asistente ni responde al cliente.",
  },
  "Quando o Jev perceber um pedido para parar de receber mensagens que a regra não pegou, ele abre um aviso na Central para alguém da equipe conferir. Quem bloqueia o contato é só a regra de hoje, quando o próprio cliente manda PARAR: o Jev nunca bloqueia ninguém.": {
    es: "Cuando Jev perciba un pedido para dejar de recibir mensajes que la regla no detectó, abre un aviso en la Central para que alguien del equipo lo revise. Quien bloquea el contacto es solo la regla de hoy, cuando el propio cliente envía PARAR: Jev nunca bloquea a nadie.",
  },
  "Jev — decisões rápidas": {
    es: "Jev — decisiones rápidas",
  },
  "Ligar o Jev": {
    es: "Encender Jev",
  },
  "Observando": {
    es: "Observando",
  },
  "Pedido para falar com uma pessoa": {
    es: "Pedido para hablar con una persona",
  },
  "Pedido para parar de receber mensagens": {
    es: "Pedido para dejar de recibir mensajes",
  },
  "Salvo.": {
    es: "Guardado.",
  },
  "Sem a chave JEV_API_KEY no servidor, o Jev está desligado e nenhuma mensagem sai para a TypeSafe.": {
    es: "Sin la clave JEV_API_KEY en el servidor, Jev está apagado y ningún mensaje sale hacia TypeSafe.",
  },
  "Um modelo à parte (System One, da TypeSafe AI) que observa: ele dá a opinião dele ao lado do que o sistema já decide, e você compara. Nos dois pedidos do cliente, você pode pedir que ele avise a equipe na Central. Em nenhum caso ele bloqueia alguém, passa a conversa, cala o assistente ou responde o cliente.": {
    es: "Un modelo aparte (System One, de TypeSafe AI) que observa: da su opinión junto a lo que el sistema ya decide, y usted compara. En los dos pedidos del cliente, puede pedirle que avise al equipo en la Central. En ningún caso bloquea a alguien, transfiere la conversación, silencia al asistente ni responde al cliente.",
  },
  "de concordância": {
    es: "de coincidencia",
  },
  "observadas": {
    es: "observadas",
  },
  "pedidos que a regra não reconheceu": {
    es: "pedidos que la regla no reconoció",
  },
  "vistas como reclamação": {
    es: "vistas como reclamo",
  },
  "Área da saúde: as mensagens podem conter dado de saúde. Com o Jev ligado, cada mensagem do cliente, sem CPF, telefone e e-mail, vai para a TypeSafe AI, nos EUA. Confira se o contrato com a TypeSafe cobre esse tipo de dado antes de ligar.": {
    es: "Área de la salud: los mensajes pueden contener datos de salud. Con Jev encendido, cada mensaje del cliente, sin documento, teléfono ni correo, va a TypeSafe AI, en EE. UU. Verifique si el contrato con TypeSafe cubre ese tipo de dato antes de encenderlo.",
  },
  "últimos": {
    es: "últimos",
  },
  "O Jev precisa da chave JEV_API_KEY no servidor antes de ser ligado.": {
    es: "Jev necesita la clave JEV_API_KEY en el servidor antes de encenderse.",
  },
  "Ligar o Jev exige o aceite do administrador.": {
    es: "Encender Jev exige la aceptación del administrador.",
  },
  "quando o operador liga o Jev, a TypeSafe AI (EUA), que recebe cada mensagem do cliente sem CPF, telefone e e-mail, só para classificá-la;": {
    es: "cuando el operador enciende Jev, TypeSafe AI (EE. UU.), que recibe cada mensaje del cliente sin documento, teléfono ni correo, solo para clasificarlo;",
  },
  "Abra a conversa, confira o que a supervisão apontou e decida o próximo passo.": {
    es: "Abra la conversación, revise lo que señaló la supervisión y decida el próximo paso.",
  },
  "Revisão da supervisão": { es: "Revisión de la supervisión" },
  "Uma reserva sem sinal confirmado precisa de revisão da equipe": {
    es: "Una reserva sin señal confirmada necesita revisión del equipo",
  },
  "Abra o compromisso e confira o sinal com a equipe antes de decidir sobre a reserva.": {
    es: "Abra la cita y compruebe la señal con el equipo antes de decidir sobre la reserva.",
  },
  "Confira a fila de comentários do Instagram — um comentário ficou mais de 1h sem resposta.": {
    es: "Revise la cola de comentarios de Instagram — un comentario quedó más de 1h sin respuesta.",
  },
  // Diálogo de exclusão de canal (`frasesDoImpacto`): singular e plural.
  "chamada de voz": { es: "llamada de voz" },
  "chamadas de voz": { es: "llamadas de voz" },
  "Não foi possível iniciar o pareamento.": { es: "No fue posible iniciar el emparejamiento." },
  "O código de pareamento venceu. Clique em parear para gerar outro.": {
    es: "El código de vinculación venció. Haz clic en vincular para generar otro.",
  },
  "Não foi possível receber o código de pareamento. Tente novamente.": {
    es: "No fue posible recibir el código de emparejamiento. Inténtalo de nuevo.",
  },

  // Mensajes de error de importación de planilha (lib/catalogo/planilha.ts)
  "A planilha está vazia.": { es: "La planilla está vacía." },
  // Uma frase por combinação do que falta: a recusa NOMEIA a coluna ausente, e
  // pedir a coluna que a pessoa já tem é o que faz ela desistir da importação.
  "A planilha precisa de uma coluna de nome e de preço. Encontrei: ": {
    es: "La planilla necesita una columna de nombre y de precio. Encontré: ",
  },
  "A planilha precisa de uma coluna de nome. Encontrei: ": {
    es: "La planilla necesita una columna de nombre. Encontré: ",
  },
  "A planilha precisa de uma coluna de preço. Encontrei: ": {
    es: "La planilla necesita una columna de precio. Encontré: ",
  },
  "sem nome do produto": { es: "sin nombre del producto" },
  "preço não reconhecido (": { es: "precio no reconocido (" },
  " — escreva assim: 5.499,00": { es: " — escríbalo así: 5.499,00" },
  "custo não reconhecido (": { es: "costo no reconocido (" },
  "código repetido na planilha (": { es: "código repetido en la planilla (" },
  "nenhuma coluna": { es: "ninguna columna" },

  // ─── Análise → Meta Ads e Configurações → Meta Ads (0214) ───
  //
  // ⚠️ Boa parte deste bloco o teste `i18n-espanhol-cobre-a-tela` NÃO cobre, e
  // isso é uma propriedade dele, não uma falha: ele varre o AST atrás de
  // `t("literal")`, e aqui metade das strings chega por variável — `t(rotulo)`,
  // `t(ESTADO_LEGIVEL[valor])`, `t(MENSAGEM_POR_CODIGO[code])`. São justamente
  // as que preenchem a tabela e as que explicam a falha. Esquecê-las deixaria a
  // tela em espanhol com cabeçalho traduzido e conteúdo em português, com o CI
  // verde. Ao mexer nos mapas daqueles arquivos, volte aqui.
  "Meta Ads": { es: "Meta Ads" },
  "Conexão do Meta Ads": { es: "Conexión de Meta Ads" },
  "O desempenho das campanhas que estão trazendo gente para cá. Os números vêm da plataforma no momento em que você clica em Atualizar — nada fica guardado aqui.":
    { es: "El rendimiento de las campañas que están trayendo gente hasta aquí. Los números vienen de la plataforma en el momento en que haces clic en Actualizar — nada queda guardado aquí." },
  "Nenhuma conta de anúncios conectada.": { es: "Ninguna cuenta publicitaria conectada." },
  "Conecte um token de acesso com permissão de leitura de anúncios para ver as campanhas aqui.":
    { es: "Conecta un token de acceso con permiso de lectura de anuncios para ver las campañas aquí." },
  "Peça a quem administra a organização para conectar a conta de anúncios em Configurações.":
    { es: "Pide a quien administra la organización que conecte la cuenta publicitaria en Configuración." },
  "Conectar conta de anúncios": { es: "Conectar cuenta publicitaria" },

  // Seletores e rodapé da tela
  "Conta de anúncios": { es: "Cuenta publicitaria" },
  "Últimos 14 dias": { es: "Últimos 14 días" },
  "Carregando campanhas…": { es: "Cargando campañas…" },
  "lido em": { es: "leído el" },
  a: { es: "a" },
  // `Código` NÃO se repete aqui: o bloco do catálogo de produtos já o traz,
  // com o mesmo valor. Chave repetida num literal de objeto é erro de tipo.
  Requisição: { es: "Solicitud" },
  "Não consegui carregar os dados agora.": { es: "No pude cargar los datos ahora." },

  // Colunas da tabela
  Campanha: { es: "Campaña" },
  Veiculação: { es: "Entrega" },
  "Custo por Resultado": { es: "Costo por Resultado" },
  "Valor Gasto": { es: "Importe Gastado" },
  Impressões: { es: "Impresiones" },
  Alcance: { es: "Alcance" },
  CPM: { es: "CPM" },
  CTR: { es: "CTR" },
  Frequência: { es: "Frecuencia" },
  CPC: { es: "CPC" },
  "Hook Rate": { es: "Hook Rate" },
  "Reproduções de vídeo ÷ impressões": { es: "Reproducciones de video ÷ impresiones" },
  ThruPlays: { es: "ThruPlays" },
  "Custo por mil exibições": { es: "Costo por mil impresiones" },
  "Quanto custou cada mil vezes que o anúncio apareceu.": { es: "Cuánto costó cada mil veces que apareció el anuncio." },
  "Taxa de cliques": { es: "Tasa de clics" },
  "De cada 100 pessoas que viram o anúncio, quantas clicaram.": { es: "De cada 100 personas que vieron el anuncio, cuántas hicieron clic." },
  "Custo por clique": { es: "Costo por clic" },
  "Quanto custou, em média, cada clique.": { es: "Cuánto costó, en promedio, cada clic." },
  "Começaram o vídeo": { es: "Iniciaron el video" },
  "Viram o vídeo até o fim": { es: "Vieron el video hasta el final" },
  "Reproduções até o fim, ou de pelo menos 15 segundos.": { es: "Reproducciones hasta el final, o de al menos 15 segundos." },
  "Nenhuma campanha neste período. Ou a conta ainda não tem campanhas, ou elas foram criadas depois da data escolhida.":
    { es: "Ninguna campaña en este período. O la cuenta aún no tiene campañas, o fueron creadas después de la fecha elegida." },

  // `effective_status` da campanha — chega por variável (ESTADO_LEGIVEL)
  Excluída: { es: "Eliminada" },
  "Em processamento": { es: "En procesamiento" },
  "Com problemas": { es: "Con problemas" },
  "Campanha pausada": { es: "Campaña pausada" },
  "Conjunto pausado": { es: "Conjunto pausado" },
  Reprovada: { es: "Rechazada" },
  "Em análise": { es: "En revisión" },
  "Pré-aprovada": { es: "Preaprobada" },
  "Aguardando dados de cobrança": { es: "Esperando datos de facturación" },

  // `account_status` da conta — chega por variável (STATUS_DA_CONTA)
  desativada: { es: "desactivada" },
  "pendência de cobrança": { es: "pendiente de pago" },
  "em análise de risco": { es: "en revisión de riesgo" },
  "aguardando pagamento": { es: "esperando pago" },
  "em período de carência": { es: "en período de gracia" },
  "encerramento pendente": { es: "cierre pendiente" },
  encerrada: { es: "cerrada" },

  // Rótulos de "Resultado" — chegam por variável (ROTULO_POR_INDICADOR)
  "Conversas iniciadas": { es: "Conversaciones iniciadas" },
  "Primeiras respostas": { es: "Primeras respuestas" },
  Cadastros: { es: "Registros" },
  Compras: { es: "Compras" },
  "Registros concluídos": { es: "Registros completados" },
  "Adições ao carrinho": { es: "Añadidos al carrito" },
  "Checkouts iniciados": { es: "Pagos iniciados" },
  "Cadastros de formulário": { es: "Registros de formulario" },
  "Cliques no link": { es: "Clics en el enlace" },
  "Visualizações da página": { es: "Visualizaciones de la página" },
  Engajamentos: { es: "Interacciones" },
  "Engajamentos da página": { es: "Interacciones de la página" },
  "Visualizações de vídeo": { es: "Reproducciones de video" },
  "Instalações do app": { es: "Instalaciones de la app" },

  // Falhas da plataforma — chegam por variável (MENSAGEM_POR_CODIGO)
  "A plataforma recusou o token de acesso — ele expirou ou foi revogado. Gere um novo em Configurações › Conexão do Meta Ads.":
    { es: "La plataforma rechazó el token de acceso — expiró o fue revocado. Genera uno nuevo en Configuración › Conexión de Meta Ads." },
  "O token não tem permissão de leitura de anúncios (ads_read), ou não alcança esta conta. Refaça o token no Meta for Developers marcando essa permissão.":
    { es: "El token no tiene permiso de lectura de anuncios (ads_read), o no alcanza esta cuenta. Vuelve a generarlo en Meta for Developers marcando ese permiso." },
  "A plataforma limitou as chamadas por excesso de consultas. Espere alguns minutos antes de atualizar de novo.":
    { es: "La plataforma limitó las llamadas por exceso de consultas. Espera unos minutos antes de actualizar de nuevo." },
  "A plataforma recusou um campo desta consulta. Isso é um problema do sistema, não da sua conta — avise quem mantém a instalação.":
    { es: "La plataforma rechazó un campo de esta consulta. Es un problema del sistema, no de tu cuenta — avisa a quien mantiene la instalación." },
  "A chave de criptografia da instalação não está disponível, então o token guardado não pode ser lido. Isso é configuração do servidor.":
    { es: "La clave de cifrado de la instalación no está disponible, así que el token guardado no se puede leer. Es configuración del servidor." },
  "Não consegui falar com a plataforma agora. Tente atualizar em instantes.":
    { es: "No pude comunicarme con la plataforma ahora. Intenta actualizar en unos instantes." },
  "Seu papel não permite ver os dados de anúncios.":
    { es: "Tu rol no permite ver los datos de anuncios." },

  // Configurações → Meta Ads
  "Conecte um token de acesso para o sistema ler o desempenho das suas campanhas e mostrá-lo em Análise › Desempenho › Meta Ads. É uma conexão só de leitura: nada é criado, pausado ou alterado na sua conta de anúncios.":
    { es: "Conecta un token de acceso para que el sistema lea el rendimiento de tus campañas y lo muestre en Análisis › Rendimiento › Meta Ads. Es una conexión solo de lectura: nada se crea, pausa ni modifica en tu cuenta publicitaria." },
  "O token precisa da permissão ads_read. Gere-o no Meta for Developers, na sua conta de aplicativo, e cole abaixo — ele fica guardado criptografado e nunca é mostrado de volta.":
    { es: "El token necesita el permiso ads_read. Génralo en Meta for Developers, en tu cuenta de aplicación, y pégalo abajo — se guarda cifrado y nunca se muestra de vuelta." },
  "Para trocar apenas a conta padrão, deixe o campo do token em branco — o token guardado é mantido.":
    { es: "Para cambiar solo la cuenta predeterminada, deja el campo del token en blanco — el token guardado se mantiene." },
  "Guardado — preencha só para trocar": { es: "Guardado — completa solo para cambiarlo" },
  "Já existe um token guardado. Deixe em branco para mantê-lo, ou cole um novo para substituir.":
    { es: "Ya existe un token guardado. Déjalo en blanco para mantenerlo, o pega uno nuevo para reemplazarlo." },
  "Precisa da permissão ads_read.": { es: "Necesita el permiso ads_read." },
  "Conta padrão (opcional)": { es: "Cuenta predeterminada (opcional)" },
  "A conta que a tela de Meta Ads abre por padrão. Em branco, ela abre a primeira conta ativa que o token alcançar.":
    { es: "La cuenta que la pantalla de Meta Ads abre por defecto. En blanco, abre la primera cuenta activa que el token alcance." },
  "Cole o token para poder salvar.": { es: "Pega el token para poder guardar." },
  "Conta desconectada.": { es: "Cuenta desconectada." },
  "Desconectar a conta de anúncios?": { es: "¿Desconectar la cuenta de anuncios?" },
  "A tela de anúncios para até você colar o token de novo.": { es: "La pantalla de anuncios se detiene hasta que vuelvas a pegar el token." },
  "Desconectar apaga o token guardado. A tela de Meta Ads volta a pedir uma conexão, e nenhum dado histórico é perdido — nada é armazenado aqui.":
    { es: "Desconectar borra el token guardado. La pantalla de Meta Ads vuelve a pedir una conexión, y no se pierde ningún dato histórico — aquí no se almacena nada." },
  "Não consegui desconectar agora.": { es: "No pude desconectar ahora." },

  // ─── ERRO_EM_PORTUGUES compartida por meta-ads/_form.tsx e conversoes/_form.tsx ───
  "Você não está em nenhuma organização ativa.": {
    es: "No estás en ninguna organización activa.",
  },
  "Só um administrador da organização pode mudar esta conexão.": {
    es: "Solo un administrador de la organización puede cambiar esta conexión.",
  },
  "Confirme o segundo fator para salvar esta mudança.": {
    es: "Confirma el segundo factor para guardar este cambio.",
  },
  "Esta instalação está sem a chave mestra de criptografia, e o token não foi gravado. Quem instalou o sistema precisa configurá-la — refazer o cadastro aqui não resolve.":
    {
      es: "Esta instalación no tiene la clave maestra de cifrado, y el token no se guardó. Quien instaló el sistema necesita configurarla — repetir el registro aquí no resuelve.",
    },
  "Não consegui gravar agora. Tente de novo em instantes.": {
    es: "No pude guardar ahora. Inténtalo de nuevo en unos instantes.",
  },

  // ─── Configurações → Conversões (0213) e o convidado da agenda (0212) ───
  //
  // Estas duas telas entraram na mesma leva do painel de Meta Ads e ficaram sem
  // espanhol: o `i18n-espanhol-cobre-a-tela` as pegou com 27 chamadas caindo no
  // português. Ao acrescentar campo em qualquer uma delas, volte aqui.
  //
  // ⚠️ `Conversões` também é o rótulo no menu lateral (`lib/navigation/registry.ts`),
  // e é a MESMA chave: mudar a tradução aqui muda os dois lugares.
  "Conversões": { es: "Conversiones" },
  "Quando um negócio que veio de anúncio é marcado como ganho, o valor da venda volta para a plataforma que trouxe o cliente. É esse retorno que ensina o anúncio a procurar mais gente parecida com quem comprou.":
    { es: "Cuando un negocio que vino de un anuncio se marca como ganado, el valor de la venta vuelve a la plataforma que trajo al cliente. Es ese retorno el que le enseña al anuncio a buscar más gente parecida a quien compró." },
  "O envio está pausado. As vendas continuam sendo registradas aqui, mas não vão para a plataforma enquanto isto estiver desligado.":
    { es: "El envío está pausado. Las ventas se siguen registrando aquí, pero no van a la plataforma mientras esto esté apagado." },
  "Modo de teste ligado: as vendas vão marcadas como teste e não contam para a otimização. Apague o código de teste quando terminar de conferir.":
    { es: "Modo de prueba encendido: las ventas van marcadas como prueba y no cuentan para la optimización. Borra el código de prueba cuando termines de revisar." },
  "Vendas que não foram reportadas": { es: "Ventas que no fueron reportadas" },
  "reportadas com sucesso": { es: "reportadas con éxito" },
  "Nenhuma pendência. Ou tudo que veio de anúncio foi reportado, ou ainda não fechou nenhuma venda com origem em anúncio.":
    { es: "Ninguna pendencia. O todo lo que vino de anuncios fue reportado, o todavía no se cerró ninguna venta con origen en anuncios." },
  "Negócio": { es: "Negocio" },
  "O que houve": { es: "Qué pasó" },
  "(sem título)": { es: "(sin título)" },

  // Formulário da conexão de conversões
  "Conexão salva.": { es: "Conexión guardada." },
  "Identificador do destino de conversões": { es: "Identificador del destino de conversiones" },
  "Só números. Você encontra no gerenciador de anúncios, na fonte de dados que recebe as conversões.":
    { es: "Solo números. Lo encuentras en el administrador de anuncios, en la fuente de datos que recibe las conversiones." },
  "Gravado. Deixe em branco para manter.": { es: "Guardado. Déjalo en blanco para mantenerlo." },
  "Cole o token gerado na plataforma": { es: "Pega el token generado en la plataforma" },
  "Guardado criptografado. Ele nunca volta para esta tela depois de salvo.":
    { es: "Guardado cifrado. Nunca vuelve a esta pantalla después de guardarlo." },
  "Código de teste (opcional)": { es: "Código de prueba (opcional)" },
  "Enquanto preenchido, as vendas vão marcadas como teste e não contam para a otimização. Apague quando terminar de conferir.":
    { es: "Mientras esté completo, las ventas van marcadas como prueba y no cuentan para la optimización. Bórralo cuando termines de revisar." },
  "Reportar vendas automaticamente": { es: "Reportar ventas automáticamente" },
  "Desligar pausa o envio e mantém a credencial gravada.":
    { es: "Apagarlo pausa el envío y mantiene la credencial guardada." },
  "Salvar conexão": { es: "Guardar conexión" },
  "Preencha o identificador e o token para poder salvar.":
    { es: "Completa el identificador y el token para poder guardar." },

  // Convidado do compromisso (agenda)
  "E-mail do convidado": { es: "Correo del invitado" },
  "opcional": { es: "opcional" },
  "Observação": { es: "Observación" },
  "Endereço ou local": { es: "Dirección o lugar" },
  "Sala, unidade ou endereço deste horário": { es: "Sala, unidad o dirección de este horario" },
  "O que a equipe precisa lembrar neste horário": { es: "Lo que el equipo necesita recordar en este horario" },
  "Aparece na descrição do compromisso.": { es: "Aparece en la descripción de la cita." },
  "cliente@empresa.com": { es: "cliente@empresa.com" },
  "Preenchido, o Google envia o convite por e-mail para esta pessoa.":
    { es: "Si se completa, Google envía la invitación por correo a esta persona." },


  // ─── Tarefas (extraídas do PR #418) ───
  "Tarefas": { es: "Tareas" },
  "O que ficou combinado, com prazo. Tarefa presa a um negócio aparece na linha do tempo dele.": {
    es: "Lo que quedó acordado, con plazo. Una tarea ligada a un negocio aparece en la línea de tiempo de él.",
  },
  "O que ficou combinado, com prazo — e o que já venceu sem ninguém fazer.": {
    es: "Lo que quedó acordado, con plazo — y lo que ya venció sin que nadie lo hiciera.",
  },
  "Em aberto": { es: "Abiertas" },
  "Lista": { es: "Lista" },
  "Calendário": { es: "Calendario" },
  "Não foi possível carregar as tarefas.": { es: "No se pudieron cargar las tareas." },
  "Nova tarefa": { es: "Nueva tarea" },
  "Editar tarefa": { es: "Editar tarea" },
  "Atrasadas": { es: "Atrasadas" },
  "Esta semana": { es: "Esta semana" },
  "Mais tarde": { es: "Más tarde" },
  "Sem prazo": { es: "Sin plazo" },
  "Encerradas": { es: "Cerradas" },
  "Nenhuma tarefa por aqui": { es: "Ninguna tarea por aquí" },
  "Enquanto isto estiver vazio, o que foi combinado vive só na memória de alguém.": {
    es: "Mientras esto esté vacío, lo que se acordó vive solo en la memoria de alguien.",
  },
  "Marcar como concluída": { es: "Marcar como completada" },
  "Reabrir a tarefa": { es: "Reabrir la tarea" },
  "Reabrir mesmo assim": { es: "Reabrir de todos modos" },
  "Se reabrir, ao concluir de novo a data de conclusão vira a de hoje e a tarefa passa a contar como atrasada no bônus.": {
    es: "Si la reabres, al concluirla de nuevo la fecha de conclusión pasa a ser la de hoy y la tarea cuenta como atrasada en el bono.",
  },
  "Não foi possível apagar a tarefa.": { es: "No se pudo borrar la tarea." },
  "Nova tarefa em {{dia}}": { es: "Nueva tarea el {{dia}}" },
  "Editar a tarefa": { es: "Editar la tarea" },
  "Apagar a tarefa": { es: "Eliminar la tarea" },
  "O que precisa ser feito": { es: "Qué hay que hacer" },
  "Ex.: ligar de volta para fechar a proposta": { es: "Ej.: llamar de vuelta para cerrar la propuesta" },
  "O que você vai querer lembrar quando chegar a hora": {
    es: "Lo que vas a querer recordar cuando llegue el momento",
  },
  "Prazo": { es: "Plazo" },
  "Situação": { es: "Situación" },
  "Em andamento": { es: "En curso" },
  "Escreva um título para a tarefa.": { es: "Escribe un título para la tarea." },
  "Não foi possível salvar a tarefa.": { es: "No se pudo guardar la tarea." },

  // ─── app/api/v1/tasks/**/route.ts (mensagens que chegam cruas ao formulário — sem showApiError) ───
  "Tarefa não encontrada.": { es: "Tarea no encontrada." },
  "O negócio ou contato vinculado não existe.": {
    es: "El negocio o contacto vinculado no existe.",
  },
  "Erro ao salvar a tarefa.": { es: "Error al guardar la tarea." },
  "Erro ao listar as tarefas.": { es: "Error al listar las tareas." },
  "Erro ao apagar a tarefa.": { es: "Error al borrar la tarea." },

  "Baixa": { es: "Baja" },
  "Média": { es: "Media" },
  "Alta": { es: "Alta" },
  "mais": { es: "más" },
  // ─── Configurações › Organização — zona de perigo (extraído do PR #556) ───
  "Zona de perigo": { es: "Zona de peligro" },
  "Apaga de vez as mensagens, conversas, negócios, contatos, agendamentos e pedidos desta organização. Serve para recomeçar os testes do zero antes de atender de verdade.":
    {
      es: "Borra definitivamente los mensajes, conversaciones, negocios, contactos, citas y pedidos de esta organización. Sirve para volver a empezar las pruebas desde cero antes de atender de verdad.",
    },
  "Continuam de pé: as pessoas da equipe, as configurações, os funis e etapas, os agentes de IA e os canais de WhatsApp já conectados.":
    {
      es: "Siguen en pie: las personas del equipo, las configuraciones, los embudos y etapas, los agentes de IA y los canales de WhatsApp ya conectados.",
    },
  "Apagar todos os dados de atendimento": { es: "Borrar todos los datos de atención" },
  "Apagar todos os dados de atendimento?": { es: "¿Borrar todos los datos de atención?" },
  "Esta ação é irreversível. Mensagens, conversas, negócios, contatos, agendamentos e pedidos de":
    {
      es: "Esta acción es irreversible. Mensajes, conversaciones, negocios, contactos, citas y pedidos de",
    },
  "serão apagados de vez.": { es: "serán borrados definitivamente." },
  Digite: { es: "Escribe" },
  "para confirmar": { es: "para confirmar" },
  "Apagando…": { es: "Borrando…" },
  "Apagar de vez": { es: "Borrar definitivamente" },
  "Dados apagados": { es: "Datos borrados" },
  mensagens: { es: "mensajes" },
  conversas: { es: "conversaciones" },
  "Só quem administra esta empresa pode apagar os dados.": {
    es: "Solo quien administra esta empresa puede borrar los datos.",
  },
  "O nome digitado não confere com o nome da organização.": {
    es: "El nombre escrito no coincide con el nombre de la organización.",
  },
  "Digite o nome da organização para confirmar.": {
    es: "Escribe el nombre de la organización para confirmar.",
  },
  "Não consegui apagar os dados agora.": { es: "No pude borrar los datos ahora." },
  "Sua sessão expirou. Entre de novo para continuar.": {
    es: "Tu sesión expiró. Entra de nuevo para continuar.",
  },
  "Não consegui identificar sua empresa. Recarregue a página.": {
    es: "No pude identificar tu empresa. Recarga la página.",
  },
  "Confirme o código do seu aplicativo de duas etapas e tente de novo.": {
    es: "Confirma el código de tu aplicación de dos pasos e inténtalo de nuevo.",
  },
  "Só quem administra esta empresa pode mudar a marca.": {
    es: "Solo quien administra esta empresa puede cambiar la marca.",
  },
  "A alteração não chegou ao banco — nada foi mudado. Tente de novo.": {
    es: "El cambio no llegó a la base de datos — no se modificó nada. Inténtalo de nuevo.",
  },
  "Não consegui salvar a marca agora.": { es: "No pude guardar la marca ahora." },

  // ─── Importar leads de planilha (extraído do PR #418) ───
  "Importar leads de uma planilha": { es: "Importar leads desde una planilla" },
  "Um arquivo CSV com uma linha por lead. Os leads entram na primeira etapa aberta do funil escolhido.": {
    es: "Un archivo CSV con una línea por lead. Los leads entran en la primera etapa abierta del embudo elegido.",
  },
  "Funil de destino": { es: "Embudo de destino" },
  // Motivos de perda com categoria e o relatório "Perdas" (porte de DeskcommCRM #1717).
  "Categoria de cada motivo, para o relatório de perdas:": {
    es: "Categoría de cada motivo, para el informe de pérdidas:",
  },
  "Categoria do motivo": { es: "Categoría del motivo" },
  "Sem categoria": { es: "Sin categoría" },
  Concorrência: { es: "Competencia" },
  Mérito: { es: "Mérito" },
  Nós: { es: "Nosotros" },
  Ausência: { es: "Ausencia" },
  "Nenhuma perda na janela.": { es: "Ninguna pérdida en el período." },
  "Erro ao carregar o relatório de perdas.": { es: "Error al cargar el informe de pérdidas." },
  Perdas: { es: "Pérdidas" },
  "Por motivo, categoria e etapa de saída — quantidade e valor por moeda.": {
    es: "Por motivo, categoría y etapa de salida — cantidad y valor por moneda.",
  },
  "Cortado no limite de leitura.": { es: "Cortado en el límite de lectura." },
  "Por motivo": { es: "Por motivo" },
  "Por categoria": { es: "Por categoría" },
  "Por etapa de saída": { es: "Por etapa de salida" },
  "Valor por moeda": { es: "Valor por moneda" },
  "Moedas nunca são somadas entre si: cada balde é o total da própria moeda.": {
    es: "Las monedas nunca se suman entre sí: cada grupo es el total de su propia moneda.",
  },
  "Sem motivo registrado": { es: "Sin motivo registrado" },
  "Etapa desconhecida": { es: "Etapa desconocida" },
  // "Levar para outro funil" no card (porte de DeskcommCRM #1585/#3655).
  "Levar para outro funil": { es: "Llevar a otro embudo" },
  "O negócio é recriado no funil escolhido e este fica encerrado aqui. A linha do tempo dos dois registra a troca.": {
    es: "El negocio se crea de nuevo en el embudo elegido y este queda cerrado aquí. La línea de tiempo de los dos registra el cambio.",
  },
  "Este é o único funil. Crie outro funil para poder levar o negócio até ele.": {
    es: "Este es el único embudo. Crea otro embudo para poder llevar el negocio hasta él.",
  },
  "Escolha o funil de destino": { es: "Elige el embudo de destino" },
  "Este funil não tem etapa aberta para receber o negócio. Escolha outro funil.": {
    es: "Este embudo no tiene una etapa abierta para recibir el negocio. Elige otro embudo.",
  },
  "Primeira etapa aberta (padrão)": { es: "Primera etapa abierta (predeterminado)" },
  "Sem escolha, o negócio entra na primeira etapa aberta do funil.": {
    es: "Sin elegir, el negocio entra en la primera etapa abierta del embudo.",
  },
  // As duas mensagens de recusa da ROTA de importação. Nasceram no #597, que
  // consertou a validação que este PR tinha acabado de traduzir — a frase velha
  // ("…o funil e a etapa de destino") deixou de ser emitida por qualquer caminho.
  "Escolha o funil de destino.": { es: "Elige el embudo de destino." },
  "Este funil não tem etapas abertas.": { es: "Este embudo no tiene etapas abiertas." },
  "Escolher o arquivo CSV": { es: "Elegir el archivo CSV" },
  "leads criados": { es: "leads creados" },
  "contatos novos": { es: "contactos nuevos" },
  "Colunas que não reconheci:": { es: "Columnas que no reconocí:" },
  // Mensagens de erro de lib/leads/planilha.ts e app/api/v1/leads/import/route.ts
  "A planilha precisa de uma coluna com o nome do negócio ou do contato. Encontrei: ": {
    es: "La planilla necesita una columna con el nombre del negocio o del contacto. Encontré: ",
  },
  "sem nome do negócio nem do contato": { es: "sin nombre del negocio ni del contacto" },
  "valor não reconhecido (": { es: "valor no reconocido (" },
  " — escreva assim: 1.200,00": { es: " — escríbalo así: 1.200,00" },
  "telefone não reconhecido (": { es: "teléfono no reconocido (" },
  " — o negócio entrou sem contato": { es: " — el negocio entró sin contacto" },
  "Envie o arquivo como multipart/form-data.": {
    es: "Envía el archivo como multipart/form-data.",
  },
  "Envie o arquivo no campo 'file'.": { es: "Envía el archivo en el campo 'file'." },
  "Escolha o funil e a etapa de destino.": { es: "Elige el embudo y la etapa de destino." },
  "Arquivo maior que ": { es: "Archivo mayor que " },
  "A planilha tem": { es: "La planilla tiene" },
  "linhas; o limite é": { es: "líneas; el límite es" },
  "por importação.": { es: "por importación." },
  "o contato não pôde ser criado — o negócio entrou sem ele": {
    es: "el contacto no pudo ser creado — el negocio entró sin él",
  },
  "linha recusada pelo banco": { es: "línea rechazada por la base de datos" },
  // Mensagens de erro de app/api/v1/products/import/route.ts
  "Formato não suportado — envie um arquivo .csv. No Excel use 'Salvar como' → 'CSV UTF-8'.": {
    es: "Formato no soportado — envía un archivo .csv. En Excel usa 'Guardar como' → 'CSV UTF-8'.",
  },
  "produtos por importação — divida a planilha.": {
    es: "productos por importación — divide la planilla.",
  },
  // Mensagens de erro de lib/contacts/csv.ts e app/api/v1/contacts/import/route.ts
  "cabeçalho sem coluna de telefone nem e-mail": {
    es: "cabecera sin columna de teléfono ni e-mail",
  },
  "e-mail inválido: ": { es: "e-mail inválido: " },
  "telefone inválido: ": { es: "teléfono inválido: " },
  " (use DDI+DDD+número, ex.: +5511999998888)": {
    es: " (usa código de país+código de área+número, ej.: +5511999998888)",
  },
  "linha sem telefone nem e-mail": { es: "línea sin teléfono ni e-mail" },
  "Cabeçalho inválido:": { es: "Cabecera inválida:" },
  "linhas por importação — divida a planilha.": {
    es: "líneas por importación — divide la planilla.",
  },
  "CPF inválido: ": { es: "CPF inválido: " },
  "dados inválidos": { es: "datos inválidos" },
  // ─── Fase A: mensagens de erro de rotas de API (codemod + revisão manual) ───
  "A decisão não pôde ser registrada. Nada foi enviado ao cliente.": { es: "La decisión no pudo ser registrada. No se envió nada al cliente." },
  "Não foi possível conferir o contato e os envios agendados. Nada foi decidido; tente de novo.": { es: "No fue posible revisar el contacto y los envíos programados. No se decidió nada; intenta de nuevo." },
  "A etapa escolhida para o gatilho não existe mais neste funil — escolha outra.": { es: "La etapa elegida para el disparador ya no existe en este embudo — elige otra." },
  "A proposta mudou desde que você a leu. Confira a nova antes de decidir.": { es: "La propuesta cambió desde que la leíste. Revisa la nueva antes de decidir." },
  "A régua do abandono precisa ser um número inteiro de horas entre 1 e 2160.": { es: "La regla de abandono debe ser un número entero de horas entre 1 y 2160." },
  "Alguém assumiu esta conversa agora — recarregue e tente de novo.": { es: "Alguien asumió esta conversación ahora — recarga e intenta de nuevo." },
  "Antes de fazer a IA parar no limite, salve \"Me avisar\" — assim o aviso já ": { es: "Antes de hacer que la IA se detenga en el límite, guarda \"Avisarme\" — así el aviso ya " },
  "Assistente não encontrado nesta organização.": { es: "Asistente no encontrado en esta organización." },
  "Assumiu a conversa e pausou o atendimento automático": { es: "Asumió la conversación y pausó la atención automática" },
  "Assumiu o atendimento desta conversa": { es: "Asumió la atención de esta conversación" },
  "Atendimento devolvido, mas o sinal de retomada do acompanhamento falhou — tente de novo.": { es: "Atención devuelta, pero la señal de reanudación del seguimiento falló — intenta de nuevo." },
  "Atendimento devolvido ao agente com o registro do que a equipe decidiu": {
    es: "Atención devuelta al agente con el registro de lo que el equipo decidió",
  },
  "Atendimento devolvido ao agente": { es: "Atención devuelta al agente" },
  "Body JSON inválido.": { es: "Body JSON inválido." },
  "Body inválido.": { es: "Body inválido." },
  "Cole o conteúdo do material antes de criar.": { es: "Pega el contenido del material antes de crear." },
  "Consulta inválida.": { es: "Consulta inválida." },
  "Cursor inválido.": { es: "Cursor inválido." },
  "Dê um nome ao material (2 a 120 caracteres).": { es: "Ponle un nombre al material (2 a 120 caracteres)." },
  "Erro ao ativar a versão da memória.": { es: "Error al activar la versión de la memoria." },
  "Erro ao duplicar versão.": { es: "Error al duplicar versión." },
  "Erro ao gravar o conteúdo do material.": { es: "Error al grabar el contenido del material." },
  "Erro ao guardar o conteúdo do material.": { es: "Error al guardar el contenido del material." },
  "Erro ao listar execuções.": { es: "Error al listar ejecuciones." },
  "Erro ao publicar versão da memória.": { es: "Error al publicar versión de la memoria." },
  "Escolha a etapa do funil que dispara este fluxo antes de publicar.": { es: "Elige la etapa del embudo que dispara este flujo antes de publicar." },
  "O número escolhido para o envio não existe nesta conta. Escolha outro.": { es: "El número elegido para el envío no existe en esta cuenta. Elige otro." },
  "Não dá para combinar «Só quando a última mensagem foi de alguém da equipe» com pausar ou cancelar quando a equipe assume: a própria mensagem da equipe encerraria o fluxo antes do primeiro envio. Escolha «Seguir mesmo com a equipe atendendo» ou desligue essa opção do gatilho.": {
    es: "No se puede combinar «Solo cuando el último mensaje fue de alguien del equipo» con pausar o cancelar cuando el equipo asume: el propio mensaje del equipo terminaría el flujo antes del primer envío. Elige «Seguir aunque el equipo esté atendiendo» o desactiva esa opción del disparador.",
  },
  "O número escolhido para o envio foi excluído. Escolha outro.": { es: "El número elegido para el envío fue eliminado. Elige otro." },
  "O acompanhamento só sai por número de WhatsApp. Escolha outro.": { es: "El seguimiento solo sale por un número de WhatsApp. Elige otro." },
  "Enviar pelo número/canal": { es: "Enviar por el número/canal" },
  "Mesmo canal da conversa da consulta (padrão)": { es: "Mismo canal de la conversación de la consulta (predeterminado)" },
  "Número excluído — escolha outro": { es: "Número eliminado — elige otro" },
  "Se o paciente ainda não tem conversa neste número, ela é criada no envio. Se o número for excluído, o acompanhamento volta a sair pelo canal da consulta.": { es: "Si el paciente aún no tiene conversación en este número, se crea en el envío. Si el número se elimina, el seguimiento vuelve a salir por el canal de la consulta." },
  "Não foi possível carregar os números.": { es: "No fue posible cargar los números." },
  "O da conversa (padrão)": { es: "El de la conversación (predeterminado)" },
  "Se o contato ainda não tem conversa neste número, ela é criada no envio. As travas e a janela de envio que valem são as deste número.": { es: "Si el contacto aún no tiene conversación en este número, se crea en el envío. Los bloqueos y la ventana de envío que valen son los de este número." },
  "Segurou o envio: o número já abriu as conversas novas permitidas hoje": { es: "Frenó el envío: el número ya abrió las conversaciones nuevas permitidas hoy" },
  "Segurou o envio: o número atingiu o limite de mensagens de hoje": { es: "Frenó el envío: el número alcanzó el límite de mensajes de hoy" },
  "tenta de novo em {ate}": { es: "lo intenta de nuevo el {ate}" },
  "Esta automação não tem mais nenhuma ação de webhook — não há o que reenviar.": { es: "Esta automatización ya no tiene ninguna acción de webhook — no hay nada que reenviar." },
  "Esta conversa está encerrada — não há atendimento automático a pausar.": { es: "Esta conversación está cerrada — no hay atención automática que pausar." },
  "Esta sugestão já foi decidida.": { es: "Esta sugerencia ya fue decidida." },
  "Esta sugestão venceu pelo prazo.": { es: "Esta sugerencia venció por el plazo." },
  "Este canal é o oficial (API da plataforma): ele não tem sessão de WhatsApp para reiniciar. Se parou de entregar, troque a credencial em Configurações › Conexões › API Oficial (Meta).": { es: "Este canal es el oficial (API de la plataforma): no tiene sesión de WhatsApp para reiniciar. Si dejó de entregar, cambia la credencial en Configuración › Conexiones › API Oficial (Meta)." },
  "Este negócio não tem contato, então não há proposta do agente.": { es: "Este negocio no tiene contacto, así que no hay propuesta del agente." },
  "Este número foi excluído de Configurações › Conexões — reconectar não o traz de volta. Conecte um número para voltar a atender.": { es: "Este número fue eliminado de Configuración › Conexiones — reconectar no lo trae de vuelta. Conecta un número para volver a atender." },
  "Falha ao processar o envio do arquivo.": { es: "Falla al procesar el envío del archivo." },
  "Esta chave de idempotência já foi usada com outro conteúdo.": { es: "Esta clave de idempotencia ya fue usada con otro contenido." },
  "Filtros inválidos.": { es: "Filtros inválidos." },
  "Header Idempotency-Key é obrigatório.": { es: "El header Idempotency-Key es obligatorio." },
  "JSON inválido.": { es: "JSON inválido." },
  "Já existe um produto com esse código.": { es: "Ya existe un producto con ese código." },
  "Já existe uma credential com este label e provider.": { es: "Ya existe una credential con este label y provider." },
  "Já existe uma atualização em andamento.": { es: "Ya hay una actualización en curso." },
  "Lead foi modificado por outro usuário. Recarregue e tente novamente.": { es: "El lead fue modificado por otro usuario. Recarga e intenta de nuevo." },
  "Liberou a conversa de volta para a fila": { es: "Liberó la conversación de vuelta a la cola" },
  "Atendente revogado da organização": { es: "Asesor revocado de la organización" },
  "Janela de 24 horas fechada: texto livre é recusado pela plataforma (131047). Envie um modelo aprovado ou aguarde o cliente escrever.": {
    es: "Ventana de 24 horas cerrada: la plataforma rechaza el texto libre (131047). Envía un modelo aprobado o espera a que el cliente escriba.",
  },
  "Material não encontrado.": { es: "Material no encontrado." },
  "Move cross-pipeline não é permitido. Use POST /api/v1/leads/[id]/clone para levar o negócio a outro funil.": { es: "Mover entre pipelines no está permitido. Usa POST /api/v1/leads/[id]/clone para llevar el negocio a otro embudo." },
  "Nada para alterar.": { es: "Nada para modificar." },
  "Nenhum arquivo foi enviado.": { es: "Ningún archivo fue enviado." },
  "Nenhum lead acessível na operação.": { es: "Ningún lead accesible en la operación." },
  "Não achei nenhum par pergunta/resposta no texto. Use uma linha ## Pergunta: e uma ## Resposta: por item.": { es: "No encontré ningún par pregunta/respuesta en el texto. Usa una línea ## Pregunta: y una ## Respuesta: por ítem." },
  "Não foi possível gravar.": { es: "No fue posible grabar." },
  "Este CPF já está no cadastro de outro contato.": { es: "Este CPF ya está en el registro de otro contacto." },
  // Aviso contact_data_divergent da Central (migration 0407).
  "Abra a ficha do contato e confirme ou recuse a sugestão.": { es: "Abre la ficha del contacto y confirma o rechaza la sugerencia." },
  "Um cliente informou um dado diferente do cadastro": { es: "Un cliente informó un dato diferente al del registro" },
  // Aviso mensagem_indisponivel da Central (migration 0450).
  "Uma mensagem de cliente não chegou ao CRM": { es: "Un mensaje de cliente no llegó al CRM" },
  "Leia a mensagem no WhatsApp Business do celular ou peça para a pessoa reenviar, e responda pela conversa.": {
    es: "Lee el mensaje en el WhatsApp Business del celular o pide a la persona que lo reenvíe, y responde por la conversación.",
  },
  "Não foi possível guardar o segredo com segurança: a chave de cifra desta instalação não está ativa. Quem administra o servidor resolve rodando o update.sh, que gera e ativa a chave.": { es: "No fue posible guardar el secreto con seguridad: la clave de cifrado de esta instalación no está activa. Quien administra el servidor lo resuelve ejecutando el update.sh, que genera y activa la clave." },
  "Não foi possível guardar o segredo com segurança: a chave de cifra desta instalação não está ativa. Quem administra o servidor resolve rodando o update.sh, que gera e ativa a chave. Enquanto isso, você pode criar a fonte sem segredo.": { es: "No fue posible guardar el secreto con seguridad: la clave de cifrado de esta instalación no está activa. Quien administra el servidor lo resuelve ejecutando el update.sh, que genera y activa la clave. Mientras tanto, puedes crear la fuente sin secreto." },
  "Não foi possível guardar o segredo do webhook com segurança: a chave de cifra desta instalação não está ativa. Quem administra o servidor resolve rodando o update.sh, que gera e ativa a chave.": { es: "No fue posible guardar el secreto del webhook con seguridad: la clave de cifrado de esta instalación no está activa. Quien administra el servidor lo resuelve ejecutando el update.sh, que genera y activa la clave." },
  "Não foi possível guardar o segredo do webhook com segurança: a chave de cifra desta instalação não está ativa. Quem administra o servidor resolve rodando o update.sh, que gera e ativa a chave. Enquanto isso, você pode criar a ação sem segredo.": { es: "No fue posible guardar el secreto del webhook con seguridad: la clave de cifrado de esta instalación no está activa. Quien administra el servidor lo resuelve ejecutando el update.sh, que genera y activa la clave. Mientras tanto, puedes crear la acción sin secreto." },
  "Não foi possível validar o responsável agora. Tente novamente em instantes.": { es: "No fue posible validar al responsable ahora. Intenta de nuevo en unos instantes." },
  "Esse funil não está mais na sua lista. Recarregue a página e tente de novo.": {
    es: "Ese embudo ya no está en tu lista. Recarga la página e intenta de nuevo.",
  },
  "Não sei ler esse tipo de arquivo. Envie PDF, Markdown (.md) ou texto (.txt).": { es: "No sé leer ese tipo de archivo. Envía PDF, Markdown (.md) o texto (.txt)." },
  "O arquivo passa de 20 MB.": { es: "El archivo supera los 20 MB." },
  "não consegui extrair texto deste PDF. Se ele for só imagens escaneadas, não há letra nenhuma para ler — envie uma versão com texto selecionável.": {
    es: "no conseguí extraer texto de este PDF. Si son solo imágenes escaneadas, no hay ninguna letra para leer — envía una versión con texto seleccionable.",
  },
  "o arquivo não tem texto nenhum para indexar": { es: "el archivo no tiene ningún texto para indexar" },
  "não consegui ler este arquivo como texto: os bytes não formam Markdown nem texto puro. Salve o material em UTF-8 (ou ANSI) e envie de novo — se o arquivo não for de texto, envie PDF.": {
    es: "no conseguí leer este archivo como texto: los bytes no forman Markdown ni texto puro. Guarda el material en UTF-8 (o ANSI) y envíalo de nuevo — si el archivo no es de texto, envía PDF.",
  },
  "Não é possível desativar o agent default da organização.": { es: "No es posible desactivar el agent default de la organización." },
  "Não é possível revogar o último admin do tenant.": { es: "No es posible revocar al último admin del tenant." },
  "O WhatsApp (WAHA) não está configurado neste ambiente (faltam WAHA_API_BASE_URL e/ou WAHA_API_KEY) — sem ele o número não pode ser desconectado do aparelho.": { es: "El WhatsApp (WAHA) no está configurado en este ambiente (faltan WAHA_API_BASE_URL y/o WAHA_API_KEY) — sin él el número no puede ser desconectado del aparato." },
  "O WhatsApp (WAHA) não está configurado neste ambiente: faltam WAHA_API_BASE_URL e/ou WAHA_API_KEY. Configure-as e tente de novo.": { es: "El WhatsApp (WAHA) no está configurado en este ambiente: faltan WAHA_API_BASE_URL y/o WAHA_API_KEY. Configúralas e intenta de nuevo." },
  "O cabeçalho aceita imagem JPG ou PNG.": { es: "El encabezado acepta imagen JPG o PNG." },
  "O caso não está aguardando resposta do atendente (awaiting_human).": { es: "El caso no está esperando respuesta del agente (awaiting_human)." },
  "O funil que você escolheu como vizinho não está mais na lista. Recarregue a página.": { es: "El embudo que elegiste como vecino ya no está en la lista. Recarga la página." },
  "O modelo em uso não sabe usar as ferramentas do CRM — o agente conversa, mas não registra nada no funil.": { es: "El modelo en uso no sabe usar las herramientas del CRM — el agente conversa, pero no registra nada en el embudo." },
  "O próximo passo precisa ter de 3 a 500 caracteres.": { es: "El próximo paso debe tener de 3 a 500 caracteres." },
  "Os funis desta lista estão empatados na ordenação. Recarregue a página e mova o funil para outro lugar.": { es: "Los embudos de esta lista están empatados en el orden. Recarga la página y mueve el embudo a otro lugar." },
  "Payload inválido.": { es: "Payload inválido." },
  "Produto não encontrado.": { es: "Producto no encontrado." },
  "Query inválida.": { es: "Query inválida." },
  // ─── A etapa avisa na Central (migration 0387, portado do DeskcommCRM PR #1813) ───
  "Negócio entrou em": { es: "Negocio entró en" },
  "Abra o negócio para dar o próximo passo. Este aviso foi pedido na configuração da etapa.": { es: "Abre el negocio para dar el siguiente paso. Este aviso se pidió en la configuración de la etapa." },
  "Avisar a equipe na Central quando um negócio entrar aqui": { es: "Avisar al equipo en la Central cuando un negocio entre aquí" },
  "Avisar a equipe na Central quando um negócio entrar em": { es: "Avisar al equipo en la Central cuando un negocio entre en" },
  // ─── Relatório por canal (migration 0388, portado do DeskcommCRM PR #2504) ───
  "Por canal": { es: "Por canal" },
  "Erro ao carregar os canais.": { es: "Error al cargar los canales." },
  "Janela de {dias} dias: o relatório por canal cobre no máximo {maximo} dias.": { es: "Ventana de {dias} días: el informe por canal cubre como máximo {maximo} días." },
  "Sem atividade no período.": { es: "Sin actividad en el período." },
  "Responsável não é um atendente ativo desta organização.": { es: "El responsable no es un agente activo de esta organización." },
  "Retomada de contato descartada — decisão registrada": { es: "Reanudación de contacto descartada — decisión registrada" },
  "Salve este token agora — ele não será mostrado novamente.": { es: "Guarda este token ahora — no se mostrará de nuevo." },
  "Só o próprio atendente ou um manager pode alterar esta disponibilidade.": { es: "Solo el propio agente o un manager puede modificar esta disponibilidad." },
  "Transferiu a conversa para outro atendente": { es: "Transfirió la conversación a otro agente" },
  "cifra indisponível nesta instalação (GUC app.nuvemshop_oauth_key ausente) — o token não foi gravado": { es: "cifrado no disponible en esta instalación (GUC app.nuvemshop_oauth_key ausente) — el token no fue grabado" },
  "cifra indisponível nesta instalação — a chave não foi gravada": { es: "cifrado no disponible en esta instalación — la clave no fue grabada" },
  "cursor inválido.": { es: "cursor inválido." },
  "draft_graph ausente — monte o fluxo antes de publicar.": { es: "draft_graph ausente — arma el flujo antes de publicar." },
  "encerrada pelo prazo": { es: "cerrada por el plazo" },
  "está de pé quando a parada começar a valer, 72 horas depois de você armá-la.": { es: "está en pie cuando la parada empiece a valer, 72 horas después de que la actives." },
  "falha ao ler": { es: "falla al leer" },
  "filtros inválidos": { es: "filtros inválidos" },
  "pointer_id inválido.": { es: "pointer_id inválido." },
  "priority inválido (0..1000).": { es: "priority inválido (0..1000)." },
  "status inválido.": { es: "status inválido." },

  // ─── Fase B: handlers compartidos REST/MCP (contacts/_handler.ts) ───
  "Contato anonimizado — edição bloqueada (LGPD).": {
    es: "Contacto anonimizado — edición bloqueada (LGPD).",
  },
  "Nenhum campo para atualizar.": { es: "Ningún campo para actualizar." },
  "Contato não encontrado após update.": { es: "Contacto no encontrado después del update." },
  "Não foi possível excluir: o contato ainda tem registros vinculados.": {
    es: "No fue posible eliminar: el contacto todavía tiene registros vinculados.",
  },
  "Este contato pediu para não receber mensagens. O telefone só pode ser alterado depois que um administrador desbloquear o contato.": {
    es: "Este contacto pidió no recibir mensajes. El teléfono solo puede cambiarse después de que un administrador desbloquee el contacto.",
  },

  // ─── Fase B: handlers compartidos REST/MCP (leads/_handler.ts) ───
  "Um lead tem um dono: informe owner_user_id OU owner_agent_id.": {
    es: "Un lead tiene un dueño: informa owner_user_id U owner_agent_id.",
  },
  "Falha ao criar lead.": { es: "Falla al crear lead." },
  // A recusa da policy `crm_leads` (SQLSTATE 42501) traduzida em 403 — ver
  // `recusaDaRlsDosLeads`.
  "Sem permissão para salvar este negócio: pela visibilidade definida na organização, ele ficaria fora do que você pode ver.": {
    es: "Sin permiso para guardar este negocio: por la visibilidad definida en la organización, quedaría fuera de lo que puedes ver.",
  },
  "Stage não pertence ao pipeline informado.": {
    es: "El stage no pertenece al pipeline informado.",
  },
  "Lead foi modificado concorrentemente.": { es: "El lead fue modificado de forma concurrente." },
  "leads por bulk.": { es: "leads por lote." },
  "Esta sugestão já foi": { es: "Esta sugerencia ya fue" },
  "decidida": { es: "decidida" },
  "Informe o motivo da perda.": { es: "Indica el motivo de la pérdida." },
  "Informe o motivo da perda: use “Marcar como perdido” no menu do card, que pede o motivo.": {
    es: "Indica el motivo de la pérdida: usa “Marcar como perdido” en el menú del card, que pide el motivo.",
  },
  "Esse motivo de perda não está na lista deste funil — escolha um dos motivos configurados.": {
    es: "Ese motivo de pérdida no está en la lista de este embudo — elige uno de los motivos configurados.",
  },
  "Pipeline não tem stage de fechamento como ganho.": {
    es: "El pipeline no tiene stage de cierre como ganado.",
  },
  "Pipeline não tem stage de fechamento como perda.": {
    es: "El pipeline no tiene stage de cierre como perdido.",
  },
  "Perdido —": { es: "Perdido —" },
  "(negócio removido)": { es: "(negocio eliminado)" },
  // Troca de funil (POST /api/v1/leads/[id]/clone): o rótulo da linha do negócio
  // novo e as duas razões que não dependem do nome do funil.
  "Veio de outro funil": { es: "Vino de otro embudo" },
  "Levado para outro funil": { es: "Llevado a otro embudo" },
  // Passagem de assunto pelo agente (`transfer_to_subject`): o rótulo da linha do tempo.
  "Atendimento passou para outro assunto": { es: "La atención pasó a otro tema" },
  "Etiqueta de cidade atualizada pelo endereço": { es: "Etiqueta de ciudad actualizada por la dirección" },
  "Pós-venda aberto": { es: "Posventa abierta" },
  // As recusas da troca de funil (lib/leads/clonar-para-funil.ts e a rota).
  "O negócio já está neste funil. Para trocar de etapa use /api/v1/leads/[id]/move.": {
    es: "El negocio ya está en este embudo. Para cambiar de etapa usa /api/v1/leads/[id]/move.",
  },
  "Só um negócio aberto pode ser levado para outro funil.": {
    es: "Solo un negocio abierto puede llevarse a otro embudo.",
  },
  "A etapa não pertence ao funil de destino.": {
    es: "La etapa no pertenece al embudo de destino.",
  },
  "A etapa de destino é de fechamento: escolha uma etapa aberta do funil.": {
    es: "La etapa de destino es de cierre: elige una etapa abierta del embudo.",
  },
  "O funil de destino não tem etapa aberta para receber o negócio.": {
    es: "El embudo de destino no tiene etapa abierta para recibir el negocio.",
  },
  "Funil de destino não encontrado.": { es: "Embudo de destino no encontrado." },
  "O funil de origem não tem etapa de perda para encerrar o negócio.": {
    es: "El embudo de origen no tiene etapa de pérdida para cerrar el negocio.",
  },

  // ─── Fase B: vocabulario de dominio persistido (reason de crm_lead_activities) ───
  //
  // Estas frases nunca chegam por t() estático — o backend as gera como
  // `reason` de atividade, o valor é PERSISTIDO no banco, e o frontend
  // (LeadTimeline.tsx, TimelineView.tsx, CRMSidePanel.tsx) as traduz na
  // LEITURA com `t(item.reason)`. A chave aqui tem de bater byte a byte com
  // o texto que o backend grava — nunca traduza só um pedaço.
  "Não enviei: o contato pediu para parar de receber mensagens": {
    es: "No envié: el contacto pidió dejar de recibir mensajes",
  },
  "Não enviei: fora da janela de horário permitida": {
    es: "No envié: fuera de la ventana de horario permitida",
  },
  "Não enviei: limite de ritmo de envio atingido": {
    es: "No envié: límite de ritmo de envío alcanzado",
  },
  "Não enviei: orçamento de IA esgotado": { es: "No envié: presupuesto de IA agotado" },
  "Não enviei: número ainda em aquecimento": { es: "No envié: número todavía en calentamiento" },
  "Não enviei: a mensagem prometia algo que não posso garantir": {
    es: "No envié: el mensaje prometía algo que no puedo garantizar",
  },
  "Não enviei: a mensagem usava termos internos do sistema que o cliente não deve ler": {
    es: "No envié: el mensaje usaba términos internos del sistema que el cliente no debe leer",
  },
  "Não enviei: a mensagem prometia uma nova tentativa ou resposta que não foi programada": {
    es: "No envié: el mensaje prometía un nuevo intento o una respuesta que no fue programada",
  },
  "Não enviei: a mensagem citava horário que a agenda não devolveu ou dizia que estava agendado sem ter marcado": {
    es: "No envié: el mensaje citaba un horario que la agenda no devolvió o decía que estaba agendado sin haberlo registrado",
  },
  "A sugestão de retomar contato venceu sem decisão": {
    es: "La sugerencia de retomar contacto venció sin decisión",
  },
  "primeiro checkpoint sem compromisso, objeção ou próxima ação": {
    es: "primer checkpoint sin compromiso, objeción o próxima acción",
  },
  "só reescreveu o resumo — não muda o que fazer a seguir": {
    es: "solo reescribió el resumen — no cambia lo que hacer a continuación",
  },
  "Sem resposta além do prazo deste estágio": { es: "Sin respuesta más allá del plazo de esta etapa" },
  "Parado há muito tempo — sem resposta": { es: "Detenido hace mucho tiempo — sin respuesta" },
  "Voltou a ter movimento": { es: "Volvió a tener movimiento" },
  "Essa etapa não faz parte deste funil. Recarregue a página e tente de novo.": {
    es: "Esa etapa no forma parte de este embudo. Recarga la página e intenta de nuevo.",
  },
  "Etapa não encontrada.": { es: "Etapa no encontrada." },
  "Uma pessoa devolveu o negócio para onde ele estava antes do assistente": {
    es: "Una persona devolvió el negocio a donde estaba antes del asistente",
  },
  "Uma pessoa levou o negócio para outra etapa, diferente da que o assistente escolheu": {
    es: "Una persona llevó el negocio a otra etapa, distinta de la que el asistente eligió",
  },

  // ─── Conversations + Messages: handlers compartidos REST/MCP ───
  "Contato bloqueou o atendimento.": { es: "El contacto bloqueó la atención." },
  "Contato anonimizado não pode ser compartilhado.": {
    es: "Un contacto anonimizado no puede ser compartido.",
  },
  "Contato sem telefone para envio como cartão.": {
    es: "El contacto no tiene teléfono para enviarlo como tarjeta.",
  },
  "Telefone inválido para envio como cartão.": { es: "Teléfono inválido para enviarlo como tarjeta." },
  "Informe metadata.shared_contact_id ou metadata.shared_contact com telefone.": {
    es: "Indica metadata.shared_contact_id o metadata.shared_contact con teléfono.",
  },
  "A mensagem citada não é desta conversa.": {
    es: "El mensaje citado no es de esta conversación.",
  },
  "Este número foi excluído de Configurações › Conexões.": {
    es: "Este número fue eliminado de Configuración › Conexiones.",
  },
  "Contato sem telefone para envio WhatsApp.": {
    es: "El contacto no tiene teléfono para el envío por WhatsApp.",
  },
  "No active organization.": { es: "No hay organización activa." },
  "Nenhum agente publicado para sugerir resposta.": {
    es: "Ningún agente publicado para sugerir respuesta.",
  },
  "Contato bloqueado/anonimizado.": { es: "Contacto bloqueado/anonimizado." },
  "A IA não gerou um rascunho.": { es: "La IA no generó un borrador." },
  "Erro ao gerar rascunho.": { es: "Error al generar borrador." },
  "Não é possível rebaixar o último admin do tenant.": {
    es: "No es posible degradar al último admin del tenant.",
  },
  "Já é membro desta organização.": { es: "Ya es miembro de esta organización." },

  // ─── lib/mcp/tools/pacotes.ts (níveis de risco de uma capacidade) ───
  "Só consulta": { es: "Solo consulta" },
  "Altera dados": { es: "Modifica datos" },
  "Efeito que não dá para desfazer": { es: "Efecto que no se puede deshacer" },
  "O agente apenas lê a informação. Nada muda no sistema.": {
    es: "El agente solo lee la información. Nada cambia en el sistema.",
  },
  "O agente muda alguma coisa no sistema. Você consegue ver o que mudou e desfazer pela tela.": {
    es: "El agente cambia algo en el sistema. Puedes ver qué cambió y deshacerlo desde la pantalla.",
  },
  "O agente faz algo que sai do sistema ou não volta atrás — como falar com o cliente de verdade. Precisa ser ligado por você, uma a uma.": {
    es: "El agente hace algo que sale del sistema o no tiene vuelta atrás — como hablar con el cliente de verdad. Tiene que ser activado por ti, una por una.",
  },

  // ─── lib/mcp/tools/catalogo/*.ts (capacidades do agente — rotulo/explicacao/oQueToca) ───
  "Abre a ficha completa de um cliente: dados de contato, histórico e por onde ele chegou até a empresa.": {
    es: "Abre la ficha completa de un cliente: datos de contacto, historial y por dónde llegó hasta la empresa.",
  },
  "Abre os detalhes de uma conversa: quem está atendendo, marcadores aplicados e há quanto tempo o cliente espera.": {
    es: "Abre los detalles de una conversación: quién está atendiendo, etiquetas aplicadas y hace cuánto tiempo espera el cliente.",
  },
  "Abre os detalhes de uma oportunidade de venda: etapa atual, responsável, marcadores e valor do negócio.": {
    es: "Abre los detalles de una oportunidad de venta: etapa actual, responsable, etiquetas y valor del negocio.",
  },
  "Abre um chamado e mostra tudo que aconteceu nele, inclusive a decisão que a pessoa tomou e o texto que ela escreveu ao decidir.": {
    es: "Abre un caso y muestra todo lo que pasó en él, incluida la decisión que la persona tomó y el texto que escribió al decidir.",
  },
  "Abre um endereço novo para o site da empresa mandar contatos direto para um funil. A partir daí ele passa a receber gente de fora sozinho.": {
    es: "Abre una dirección nueva para que el sitio de la empresa mande contactos directo a un embudo. A partir de ahí empieza a recibir gente de afuera solo.",
  },
  "Acrescenta uma coluna nova no fim do funil, quando o jeito de trabalhar da empresa tem um passo que ainda não está no quadro.": {
    es: "Agrega una columna nueva al final del embudo, cuando la forma de trabajar de la empresa tiene un paso que todavía no está en el tablero.",
  },
  "Adiciona ou remove marcadores numa conversa, cliente ou oportunidade, para organizar e filtrar a operação depois.": {
    es: "Agrega o quita etiquetas en una conversación, cliente u oportunidad, para organizar y filtrar la operación después.",
  },
  "Agenda da equipe": { es: "Agenda del equipo" },
  "Agendar um retorno para o cliente": { es: "Agendar un retorno para el cliente" },
  "Altera dados de uma oportunidade de venda: valor do negócio, responsável e informações colhidas na conversa.": {
    es: "Modifica datos de una oportunidad de venta: valor del negocio, responsable e información recogida en la conversación.",
  },
  "Anota o que aconteceu num horário que já passou: a pessoa foi atendida, ou não apareceu.": {
    es: "Anota lo que pasó en un horario que ya pasó: la persona fue atendida, o no se presentó.",
  },
  "Anotar uma regra aprendida": { es: "Anotar una regla aprendida" },
  "Aplicar marcadores": { es: "Aplicar etiquetas" },
  "Aprendizado do assistente": { es: "Aprendizaje del asistente" },
  "Arquivar uma etapa do funil": { es: "Archivar una etapa del embudo" },
  "Base de conhecimento": { es: "Base de conocimiento" },
  "Cadastro de clientes": { es: "Registro de clientes" },
  "Cancelar um retorno agendado": { es: "Cancelar un retorno agendado" },
  "Catálogo da loja": { es: "Catálogo de la tienda" },
  "Chamados para uma pessoa": { es: "Casos para una persona" },
  "Chamar um atendente humano": { es: "Llamar a un agente humano" },
  "Compras do cliente": { es: "Compras del cliente" },
  "Confirma o horário que estava esperando a resposta da pessoa, para a equipe saber que ela vem mesmo.": {
    es: "Confirma el horario que estaba esperando la respuesta de la persona, para que el equipo sepa que va a venir de verdad.",
  },
  "Confirmar um horário combinado": { es: "Confirmar un horario acordado" },
  "Consultar as regras da empresa": { es: "Consultar las reglas de la empresa" },
  "Consultar o que a empresa já sabe": { es: "Consultar lo que la empresa ya sabe" },
  "Cria uma sugestão de retomar o contato com um cliente que esfriou, para uma pessoa aprovar antes de qualquer envio.": {
    es: "Crea una sugerencia de retomar el contacto con un cliente que se enfrió, para que una persona la apruebe antes de cualquier envío.",
  },
  "Criar etapa no funil": { es: "Crear etapa en el embudo" },
  "Criar uma entrada automática de contatos": { es: "Crear una entrada automática de contactos" },
  "Deixa escrito no chamado o que mudou desde que ele foi aberto, para a pessoa que for atender não precisar começar do zero.": {
    es: "Deja escrito en el caso lo que cambió desde que se abrió, para que la persona que lo atienda no tenga que empezar de cero.",
  },
  "Desmarca um horário combinado e devolve esse horário para outra pessoa poder pegar, o que não dá para desfazer.": {
    es: "Cancela un horario acordado y devuelve ese horario para que otra persona pueda tomarlo — esto no se puede deshacer.",
  },
  "Desmarca um retorno que ainda não aconteceu, para o agente não insistir com quem já respondeu.": {
    es: "Cancela un retorno que todavía no pasó, para que el agente no insista con quien ya respondió.",
  },
  "Desmarcar um compromisso": { es: "Cancelar un compromiso" },
  "Devolve a conversa para o atendimento automático depois que uma pessoa atendeu, levando junto o que ficou combinado com o cliente. Só uma pessoa pode acionar.": {
    es: "Devuelve la conversación a la atención automática después de que una persona atendió, llevando lo que quedó acordado con el cliente. Solo una persona puede activarlo.",
  },
  "Direcionar conversa para alguém": { es: "Dirigir conversación a alguien" },
  "Encerrar o negócio como ganho ou perdido": { es: "Cerrar el negocio como ganado o perdido" },
  "Encerrar um chamado com o desfecho": { es: "Cerrar un caso con el desenlace" },
  "Encontra um cliente pelo nome, telefone ou e-mail, para o agente saber com quem está falando antes de responder.": {
    es: "Encuentra un cliente por el nombre, teléfono o email, para que el agente sepa con quién está hablando antes de responder.",
  },
  "Entrada automática de contatos": { es: "Entrada automática de contactos" },
  "Envia uma mensagem de WhatsApp para o cliente. Ele recebe de verdade, no celular dele, e não dá para desfazer.": {
    es: "Envía un mensaje de WhatsApp al cliente. Lo recibe de verdad, en su celular, y no se puede deshacer.",
  },
  "Equipe de atendimento": { es: "Equipo de atención" },
  "Faz uma origem voltar a receber contatos, ou parar. Desligada, o formulário do seu site continua no ar e ninguém do outro lado é avisado.": {
    es: "Hace que una fuente vuelva a recibir contactos, o que se detenga. Apagada, el formulario de tu sitio sigue en línea y nadie del otro lado es avisado.",
  },
  "Faz uma regra passar a rodar sozinha, sempre que o gatilho dela acontecer, ou parar de rodar. Ligada, ela pode falar com clientes de verdade.": {
    es: "Hace que una regla empiece a correr sola, cada vez que su gatillo ocurra, o que deje de correr. Encendida, puede hablar con clientes de verdad.",
  },
  "Fecha a oportunidade dizendo se ela foi ganha ou perdida e por quê, para o que já acabou parar de ser cobrado.": {
    es: "Cierra la oportunidad diciendo si fue ganada o perdida y por qué, para que lo que ya terminó deje de aparecer pendiente.",
  },
  "Fecha um chamado deixando registrado como ele terminou, para ele parar de ocupar a fila de quem atende. Não dá para reabrir por aqui.": {
    es: "Cierra un caso dejando registrado cómo terminó, para que deje de ocupar la fila de quien atiende. No se puede reabrir por aquí.",
  },
  "Funil de vendas": { es: "Embudo de ventas" },
  "Guarda um aprendizado que vale para todos os atendimentos, marcado como escrito pelo assistente para você distinguir do que anotou.": {
    es: "Guarda un aprendizaje que vale para todas las atenciones, marcado como escrito por el asistente para que distingas de lo que tú anotaste.",
  },
  "Interrompe o atendimento automático e chama uma pessoa, entregando um resumo do que já aconteceu na conversa.": {
    es: "Interrumpe la atención automática y llama a una persona, entregando un resumen de lo que ya pasó en la conversación.",
  },
  "Ler o histórico da conversa": { es: "Leer el historial de la conversación" },
  "Ler um chamado e o que a pessoa decidiu": { es: "Leer un caso y lo que la persona decidió" },
  "Ligar ou desligar uma entrada de contatos": { es: "Activar o desactivar una entrada de contactos" },
  "Ligar ou desligar uma regra automática": { es: "Activar o desactivar una regla automática" },
  "Lista as oportunidades abertas que passaram do prazo sem movimento, das mais críticas para as menos urgentes — e, junto, as pessoas que estão esperando sem que nada esteja marcado para acontecer.": {
    es: "Lista las oportunidades abiertas que pasaron el plazo sin movimiento, de las más críticas a las menos urgentes — y, junto, las personas que están esperando sin que nada esté marcado para pasar.",
  },
  "Lista as oportunidades de venda de um funil, com a etapa em que cada uma está e quem é o responsável por ela.": {
    es: "Lista las oportunidades de venta de un embudo, con la etapa en la que está cada una y quién es el responsable de ella.",
  },
  "Lista as pessoas do time e o que cada uma pode fazer aqui dentro, para o agente saber para quem passar um atendimento.": {
    es: "Lista a las personas del equipo y lo que cada una puede hacer aquí dentro, para que el agente sepa a quién pasarle una atención.",
  },
  "Lista os assuntos que já foram passados para uma pessoa resolver, com o estado de cada um, para o agente não pedir duas vezes a mesma coisa.": {
    es: "Lista los asuntos que ya fueron pasados a una persona para resolver, con el estado de cada uno, para que el agente no pida dos veces la misma cosa.",
  },
  "Lista os compromissos com hora marcada de um cliente ou de um dia, com a situação de cada um: marcado, realizado ou desmarcado.": {
    es: "Lista los compromisos con hora marcada de un cliente o de un día, con la situación de cada uno: marcado, realizado o cancelado.",
  },
  "Lista os textos que a empresa já escreveu para responder as situações de sempre, com o atalho de cada um.": {
    es: "Lista los textos que la empresa ya escribió para responder a las situaciones de siempre, con el atajo de cada uno.",
  },
  "Listar conversas": { es: "Listar conversaciones" },
  "Lê as mensagens já trocadas com o cliente, para o agente responder sem pedir que ele repita o que já contou.": {
    es: "Lee los mensajes ya intercambiados con el cliente, para que el agente responda sin pedirle que repita lo que ya contó.",
  },
  "Lê as políticas e combinados que valem para todo atendimento, para o assistente seguir a regra da casa em vez de inventar uma.": {
    es: "Lee las políticas y acuerdos que valen para toda atención, para que el asistente siga la regla de la casa en vez de inventar una.",
  },
  "Marca um horário para o agente voltar a falar com o cliente, para que a conversa não morra sem resposta.": {
    es: "Marca un horario para que el agente vuelva a hablar con el cliente, para que la conversación no muera sin respuesta.",
  },
  "Marcar consulta ou sessão": { es: "Marcar consulta o sesión" },
  "Mostra as colunas de um funil na ordem em que aparecem no quadro, para o agente saber onde pode colocar cada negócio.": {
    es: "Muestra las columnas de un embudo en el orden en que aparecen en el tablero, para que el agente sepa dónde puede poner cada negocio.",
  },
  "Mostra as conversas em andamento, quem está cuidando de cada uma e a posição de cada cliente na fila de espera.": {
    es: "Muestra las conversaciones en curso, quién está a cargo de cada una y la posición de cada cliente en la fila de espera.",
  },
  "Mostra as melhorias que o sistema sugeriu a partir dos atendimentos, com o motivo de cada uma. Aprovar continua sendo decisão sua.": {
    es: "Muestra las mejoras que el sistema sugirió a partir de las atenciones, con el motivo de cada una. Aprobar sigue siendo decisión tuya.",
  },
  "Mostra o que a empresa deixou configurado para acontecer sozinho, o que dispara cada regra e se ela está ligada.": {
    es: "Muestra lo que la empresa dejó configurado para pasar solo, qué dispara cada regla y si está activada.",
  },
  "Mostra o que este cliente já comprou, quanto pagou e como está a entrega, para o assistente não prometer prazo no escuro nem repetir uma oferta já aceita.": {
    es: "Muestra lo que este cliente ya compró, cuánto pagó y cómo va la entrega, para que el asistente no prometa un plazo a ciegas ni repita una oferta ya aceptada.",
  },
  "Mostra o que rodou sozinho nos últimos tempos e o que deu errado, para descobrir o que parou de funcionar sem ninguém perceber.": {
    es: "Muestra lo que corrió solo en los últimos tiempos y lo que salió mal, para descubrir qué dejó de funcionar sin que nadie lo notara.",
  },
  "Mostra os funis de venda existentes e suas etapas, para o agente saber onde pode colocar uma oportunidade.": {
    es: "Muestra los embudos de venta existentes y sus etapas, para que el agente sepa dónde puede poner una oportunidad.",
  },
  "Mostra os horários em que um atendente pode receber, já descontando as folgas dele, o que ele tem marcado e os compromissos da agenda pessoal.": {
    es: "Muestra los horarios en que un agente puede recibir, ya descontando sus días libres, lo que tiene marcado y los compromisos de la agenda personal.",
  },
  "Mostra os retornos combinados com o cliente: o que está marcado, o que já aconteceu e o que foi desmarcado.": {
    es: "Muestra los retornos acordados con el cliente: lo que está marcado, lo que ya pasó y lo que fue cancelado.",
  },
  "Mostra os tipos de atendimento que dá para marcar, quanto cada um dura e como é feito, para o atendente de IA falar do que existe de verdade.": {
    es: "Muestra los tipos de atención que se pueden marcar, cuánto dura cada uno y cómo se hace, para que el agente de IA hable de lo que existe de verdad.",
  },
  "Mostra os últimos contatos que entraram por uma origem e quais informações vieram, para descobrir por que algo não chegou como devia.": {
    es: "Muestra los últimos contactos que entraron por una fuente y qué información llegó, para descubrir por qué algo no llegó como debía.",
  },
  "Mostra por onde chegam sozinhos os contatos vindos do site ou de outro sistema, se cada uma está ligada e quando recebeu pela última vez.": {
    es: "Muestra por dónde llegan solos los contactos que vienen del sitio o de otro sistema, si cada una está activada y cuándo recibió por última vez.",
  },
  "Mostra quais marcadores a empresa já usa e em quantas conversas, para o agente reaproveitar em vez de inventar outro parecido.": {
    es: "Muestra qué etiquetas usa la empresa y en cuántas conversaciones, para que el agente las reutilice en vez de inventar otra parecida.",
  },
  "Mostra quais materiais estão no acervo da empresa e se foram processados, para saber se faltou conteúdo ou se algo falhou.": {
    es: "Muestra qué materiales están en el acervo de la empresa y si fueron procesados, para saber si faltó contenido o si algo falló.",
  },
  "Mostra quais pessoas da equipe estão em atendimento neste momento, quantas conversas cada uma já tem e quem ainda tem espaço para receber mais uma.": {
    es: "Muestra qué personas del equipo están en atención en este momento, cuántas conversaciones tiene cada una y quién todavía tiene espacio para recibir una más.",
  },
  "Mostra quantas pessoas estão esperando atendimento agora e há quanto tempo, para priorizar quem espera mais.": {
    es: "Muestra cuántas personas están esperando atención ahora y hace cuánto tiempo, para priorizar a quien espera más.",
  },
  "Mostra quem pediu para exportar ou apagar os próprios dados e qual o prazo, para o assistente parar de insistir com quem pediu para sair.": {
    es: "Muestra quién pidió exportar o borrar sus propios datos y cuál es el plazo, para que el asistente deje de insistir con quien pidió salir.",
  },
  "Move a oportunidade para outra etapa do funil, registrando o avanço da negociação ou a perda do negócio.": {
    es: "Mueve la oportunidad a otra etapa del embudo, registrando el avance de la negociación o la pérdida del negocio.",
  },
  "Move um compromisso já marcado para outro horário, mantendo o mesmo cliente e o mesmo tipo de atendimento.": {
    es: "Mueve un compromiso ya marcado a otro horario, manteniendo el mismo cliente y el mismo tipo de atención.",
  },
  "Organização da operação": { es: "Organización de la operación" },
  "Passa a conversa para um atendente, transfere para outra pessoa ou devolve o cliente para a fila de espera.": {
    es: "Pasa la conversación a un agente, la transfiere a otra persona o devuelve al cliente a la fila de espera.",
  },
  "Pega uma resposta pronta e troca as lacunas pelos dados do cliente, avisando se sobrou alguma sem preencher. Não envia nada.": {
    es: "Toma una respuesta lista y cambia los espacios en blanco por los datos del cliente, avisando si quedó alguno sin llenar. No envía nada.",
  },
  "Preencher uma resposta pronta": { es: "Completar una respuesta lista" },
  "Privacidade e dados do cliente": { es: "Privacidad y datos del cliente" },
  "Procura a resposta nos materiais que você cadastrou, para o assistente responder com a informação da sua empresa em vez de inventar.": {
    es: "Busca la respuesta en los materiales que registraste, para que el asistente responda con la información de tu empresa en vez de inventar.",
  },
  "Procura um produto no catálogo da loja e devolve o preço exato e o que está disponível, para o assistente responder com o valor cadastrado em vez de estimar.": {
    es: "Busca un producto en el catálogo de la tienda y devuelve el precio exacto y lo que está disponible, para que el asistente responda con el valor registrado en vez de estimar.",
  },
  "Quando o cliente diz o nome, o telefone, o e-mail, o CPF, a data de nascimento ou o endereço na conversa, guarda essa informação para uma pessoa conferir antes de entrar na ficha. Se a empresa ligar as opções em Configurações › Distribuição de atendimento, o dado entra na hora quando aquele campo da ficha está vazio, sem nunca trocar o que já está preenchido.": {
    es: "Cuando el cliente da su nombre, teléfono, correo electrónico, CPF, fecha de nacimiento o dirección en la conversación, guarda esa información para que una persona la revise antes de pasarla a la ficha. Si la empresa activa las opciones en Configuración › Distribución de atención, el dato entra al instante cuando ese campo de la ficha está vacío, sin cambiar nunca lo que ya está completado.",
  },
  // #2593, item 1 do CR — a opção por organização em Configurações ›
  // Distribuição de atendimento, e o interruptor que a liga.
  "Telefone informado pelo cliente entra sozinho na ficha sem número": {
    es: "El teléfono que informa el cliente entra solo en la ficha sin número",
  },
  "Quando o cliente diz o telefone numa conversa e a ficha do contato está SEM número, o número é gravado na hora, em formato internacional (E.164), sem esperar alguém confirmar, e aparece na linha do tempo do contato quando ele tem um negócio aberto. Nunca troca o número de quem já tem um: isso continua exigindo uma pessoa, como o e-mail, o nome e a data de nascimento. Vem desligada.": {
    es: "Cuando el cliente dice su teléfono en una conversación y la ficha del contacto está SIN número, el número se guarda al instante, en formato internacional (E.164), sin esperar a que alguien confirme, y aparece en la línea de tiempo del contacto cuando tiene un negocio abierto. Nunca cambia el número de quien ya tiene uno: eso sigue necesitando a una persona, igual que el correo, el nombre y la fecha de nacimiento. Viene desactivada.",
  },
  "Ligado: o telefone de um cadastro sem número entra sozinho, e fica registrado na linha do tempo quando o contato tem um negócio aberto.": {
    es: "Activado: el teléfono de una ficha sin número entra solo y queda registrado en la línea de tiempo cuando el contacto tiene un negocio abierto.",
  },
  "Desligado: todo telefone informado vira proposta, como o resto do dado ouvido na conversa.": {
    es: "Desactivado: todo teléfono informado se convierte en propuesta, como el resto del dato escuchado en la conversación.",
  },
  "Só um administrador da organização pode mudar esta opção.": {
    es: "Solo un administrador de la organización puede cambiar esta opción.",
  },
  "Opção salva.": { es: "Opción guardada." },
  // Cadastro de ficha vazia — o segundo interruptor, ao lado do telefone.
  "Dados de cadastro informados ao assistente entram sozinhos na ficha vazia": {
    es: "Los datos de registro informados al asistente entran solos en la ficha vacía",
  },
  "Quando o cliente diz ao assistente o nome completo, o CPF, o e-mail, a data de nascimento ou o endereço, o dado é gravado na hora se aquele campo da ficha estiver vazio, e aparece na linha do tempo do contato quando ele tem um negócio aberto. O que já está preenchido nunca é trocado: continua esperando uma pessoa conferir. Vem desligada.": {
    es: "Cuando el cliente le da al asistente su nombre completo, CPF, correo, fecha de nacimiento o dirección, el dato se guarda al instante si ese campo de la ficha está vacío, y aparece en la línea de tiempo del contacto cuando tiene un negocio abierto. Lo que ya está completado nunca se cambia: sigue esperando que una persona lo revise. Viene desactivada.",
  },
  "Ligado: os dados de cadastro ditos ao assistente preenchem os campos vazios da ficha.": {
    es: "Activado: los datos de registro dichos al asistente completan los campos vacíos de la ficha.",
  },
  "Desligado: os dados de cadastro ditos ao assistente viram proposta para alguém conferir.": {
    es: "Desactivado: los datos de registro dichos al asistente se vuelven propuesta para que alguien los revise.",
  },
  // Interruptor da extração silenciosa de cadastro (migration 0407).
  "Ler o cadastro que o cliente manda nas conversas atendidas pela equipe": {
    es: "Leer el registro que el cliente envía en las conversaciones atendidas por el equipo",
  },
  "Quando a equipe está atendendo e o cliente manda CPF, e-mail, data de nascimento ou endereço, o dado entra sozinho na ficha se o campo estiver vazio. Se a ficha já tem um valor diferente, nada é trocado: vira uma sugestão na ficha e um aviso na Central. Nenhuma mensagem é enviada ao cliente e a IA continua parada na conversa. Grupos, contatos bloqueados e contatos anonimizados ficam de fora. Vem desligada.": {
    es: "Cuando el equipo está atendiendo y el cliente envía CPF, correo, fecha de nacimiento o dirección, el dato entra solo en la ficha si el campo está vacío. Si la ficha ya tiene un valor diferente, nada se cambia: se vuelve una sugerencia en la ficha y un aviso en la Central. No se envía ningún mensaje al cliente y la IA sigue detenida en la conversación. Grupos, contactos bloqueados y contactos anonimizados quedan fuera. Viene desactivada.",
  },
  "Ligado: os dados de cadastro das conversas da equipe preenchem a ficha vazia, com registro na linha do tempo.": {
    es: "Activado: los datos de registro de las conversaciones del equipo completan la ficha vacía, con registro en la línea de tiempo.",
  },
  "Desligado: ninguém lê os dados de cadastro das conversas atendidas pela equipe.": {
    es: "Desactivado: nadie lee los datos de registro de las conversaciones atendidas por el equipo.",
  },
  // O rótulo da atividade `contact_field_auto_applied` na linha do tempo.
  "Dado informado pelo cliente aplicado automaticamente": {
    es: "Dato informado por el cliente aplicado automáticamente",
  },
  "Registra uma nova oportunidade de venda no funil, para que o interesse demonstrado pelo cliente não se perca.": {
    es: "Registra una nueva oportunidad de venta en el embudo, para que el interés demostrado por el cliente no se pierda.",
  },
  "Registrar o que aconteceu num chamado": { es: "Registrar lo que pasó en un caso" },
  "Registrar se a pessoa veio ou faltou": { es: "Registrar si la persona vino o faltó" },
  "Regras automáticas": { es: "Reglas automáticas" },
  "Regras da empresa": { es: "Reglas de la empresa" },
  "Remarcar um compromisso": { es: "Reprogramar un compromiso" },
  "Renomear ou reordenar uma etapa": { es: "Renombrar o reordenar una etapa" },
  "Reserva um horário do atendente para receber o cliente. A pessoa passa a contar com esse horário, então não é um registro interno.": {
    es: "Reserva un horario del agente para recibir al cliente. La persona pasa a contar con ese horario, así que no es un registro interno.",
  },
  "Respostas prontas": { es: "Respuestas listas" },
  "Retomar o atendimento automático": { es: "Retomar la atención automática" },
  "Retornos e acompanhamento": { es: "Retornos y seguimiento" },
  "Sugerir retomar contato com quem sumiu": { es: "Sugerir retomar contacto con quien desapareció" },
  "Time de atendimento": { es: "Equipo de atención" },
  "Tira uma coluna do quadro e leva os negócios que estavam nela para outra coluna que você escolher. O histórico continua guardado.": {
    es: "Saca una columna del tablero y lleva los negocios que estaban en ella a otra columna que elijas. El historial se sigue guardando.",
  },
  "Troca o nome de uma coluna do funil, muda o lugar dela na ordem ou define em qual delas o negócio é dado como fechado ou perdido.": {
    es: "Cambia el nombre de una columna del embudo, cambia su lugar en el orden o define en cuál de ellas el negocio se da como cerrado o perdido.",
  },
  "Ver a fila de atendimento": { es: "Ver la fila de atención" },
  "Ver as entradas automáticas de contatos": { es: "Ver las entradas automáticas de contactos" },
  "Ver as regras automáticas": { es: "Ver las reglas automáticas" },
  "Ver as respostas prontas": { es: "Ver las respuestas listas" },
  "Ver horários livres na agenda": { es: "Ver horarios libres en la agenda" },
  "Ver o que a empresa atende": { es: "Ver lo que la empresa atiende" },
  "Ver o que as regras dispararam": { es: "Ver lo que las reglas dispararon" },
  "Ver o que chegou por uma entrada": { es: "Ver lo que llegó por una entrada" },
  "Ver os chamados em aberto": { es: "Ver los casos abiertos" },
  "Ver os compromissos marcados": { es: "Ver los compromisos marcados" },
  "Ver os marcadores em uso": { es: "Ver las etiquetas en uso" },
  "Ver os materiais cadastrados": { es: "Ver los materiales registrados" },
  "Ver os retornos de um cliente": { es: "Ver los retornos de un cliente" },
  "Ver pedidos de privacidade": { es: "Ver pedidos de privacidad" },
  "Ver quem esfriou e quem ficou sem próximo passo": { es: "Ver quién se enfrió y quién se quedó sin próximo paso" },
  "Ver quem pode assumir agora": { es: "Ver quién puede asumir ahora" },
  "Ver quem trabalha na empresa": { es: "Ver quién trabaja en la empresa" },
  "Ver uma conversa": { es: "Ver una conversación" },

  // ─── lib/ai/agents/uso-de-capacidades.ts (painel "Uso das capacidades") ───
  "Capacidade removida do sistema": { es: "Capacidad eliminada del sistema" },
  "Ligada há pouco tempo. Ainda não houve atendimento em que ela fosse útil — volte aqui depois de alguns dias.": {
    es: "Activada hace poco tiempo. Todavía no hubo una atención en la que fuera útil — vuelve aquí dentro de unos días.",
  },
  "O agente usou esta capacidade sem ela estar ligada nesta configuração. Ou ela foi desligada depois de já ter sido usada, ou é o pedido de ajuda humana — esse o sistema oferece sozinho quando o repasse para uma pessoa está ativado.": {
    es: "El agente usó esta capacidad sin que estuviera activada en esta configuración. O fue desactivada después de haber sido usada, o es el pedido de ayuda humana — ese el sistema lo ofrece solo cuando el traspaso a una persona está activado.",
  },
  "Só foi usada nos seus testes. Nenhum atendimento real precisou dela ainda.": {
    es: "Solo fue usada en tus pruebas. Ninguna atención real la necesitó todavía.",
  },

  // ─── lib/ai/guardrails/lista-de-conferencia.ts (Painel de Segurança) ───
  "Não prometer checar a agenda sem checar de verdade": {
    es: "No prometer revisar la agenda sin revisarla de verdad",
  },
  "Só oferecer horário que a agenda devolveu": {
    es: "Solo ofrecer horarios que la agenda devolvió",
  },
  "Confere o \"está agendado\" sem marcação gravada nesta resposta e o horário oferecido que a agenda não devolveu. Lembrar o horário que o cliente já tem continua livre. Quando barra, o assistente refaz; se insistir, cita só o horário marcado ou o que o cliente já tem, ou nenhum.": {
    es: "Revisa el \"está agendado\" sin una cita registrada en esta respuesta y el horario ofrecido que la agenda no devolvió. Recordar el horario que el cliente ya tiene sigue permitido. Cuando bloquea, el asistente rehace la respuesta; si insiste, cita solo el horario agendado o el que el cliente ya tiene, o ninguno.",
  },
  "Enquanto a instalação não liga o bloqueio, ela fica em observação: anota o que barraria e deixa a mensagem sair. Horário inventado vira consulta marcada em cima de outra, e confirmação sem marcação vira cliente esperando um horário que não existe.": {
    es: "Mientras la instalación no active el bloqueo, queda en observación: anota lo que bloquearía y deja salir el mensaje. Un horario inventado se convierte en una cita encima de otra, y una confirmación sin cita registrada deja al cliente esperando un horario que no existe.",
  },
  "Se a pessoa respondeu STOP, SAIR ou pediu para não receber mais, nada é enviado a ela.": {
    es: "Si la persona respondió STOP, SALIR o pidió no recibir más, no se le envía nada.",
  },
  "Contato anonimizado a pedido não recebe mensagem, e prospecção sem base legal não sai.": {
    es: "Un contacto anonimizado a pedido no recibe mensajes, y la prospección sin base legal no sale.",
  },
  "Espaça as mensagens para o seu número não parecer robô e ser bloqueado pelo WhatsApp.": {
    es: "Espacia los mensajes para que tu número no parezca un robot y sea bloqueado por WhatsApp.",
  },
  "Fora da janela de 24 horas, só modelo aprovado sai — é o que o próprio WhatsApp permite.": {
    es: "Fuera de la ventana de 24 horas, solo sale una plantilla aprobada — es lo que el propio WhatsApp permite.",
  },
  "Evita mandar a mesma frase idêntica para muita gente, que é o padrão que denuncia disparo em massa.": {
    es: "Evita mandar la misma frase idéntica a mucha gente, que es el patrón que delata el envío masivo.",
  },
  "Barra a mensagem em que o assistente inventa desconto, valor ou data de entrega.": {
    es: "Bloquea el mensaje en el que el asistente inventa un descuento, un valor o una fecha de entrega.",
  },
  "Uma segunda leitura, feita por um modelo, para pegar a promessa escrita de um jeito que a regra fixa não reconhece.": {
    es: "Una segunda lectura, hecha por un modelo, para detectar la promesa escrita de una forma que la regla fija no reconoce.",
  },
  "Impede o \"vou pedir para o responsável te ligar\" quando nenhum chamado foi aberto de verdade.": {
    es: "Impide el \"le voy a pedir al responsable que te llame\" cuando ningún caso fue abierto de verdad.",
  },
  "Barra nome de ferramenta, nome de tabela e código de erro na mensagem que o cliente lê.": {
    es: "Bloquea nombre de herramienta, nombre de tabla y código de error en el mensaje que lee el cliente.",
  },
  "Barra o \"vou verificar/confirmar o horário\" quando o assistente ainda não chamou a ferramenta de agenda nesta resposta — a promessa só sai depois de checar de verdade.": {
    es: "Bloquea el \"voy a verificar/confirmar el horario\" cuando el asistente todavía no llamó a la herramienta de agenda en esta respuesta — la promesa solo sale después de revisar de verdad.",
  },
  "Se o cliente pergunta se está falando com um robô, a resposta não pode enganar.": {
    es: "Si el cliente pregunta si está hablando con un robot, la respuesta no puede engañar.",
  },
  "Lê a mensagem que chega e reconhece quem está tentando fazer o assistente ignorar as suas instruções.": {
    es: "Lee el mensaje que llega y reconoce a quien está intentando hacer que el asistente ignore sus instrucciones.",
  },
  "Quem pediu para parar tem o direito de ser deixado em paz — e insistir é infração, não estratégia.": {
    es: "Quien pidió parar tiene el derecho de que lo dejen en paz — e insistir es infracción, no estrategia.",
  },
  "É obrigação legal. Apagar dados é irreversível por desenho, e escrever para quem foi apagado desfaria isso.": {
    es: "Es obligación legal. Borrar datos es irreversible por diseño, y escribirle a quien fue borrado deshacería eso.",
  },
  "É o que impede seu número de ser bloqueado — e o número é o seu negócio.": {
    es: "Es lo que impide que tu número sea bloqueado — y el número es tu negocio.",
  },
  "Quem impõe é o WhatsApp, não nós. Desligar aqui não libera nada: a mensagem seria recusada lá, ou cobrada.": {
    es: "Quien lo impone es WhatsApp, no nosotros. Desactivar esto aquí no libera nada: el mensaje sería rechazado allá, o cobrado.",
  },
  "Texto idêntico em massa é o gatilho de spam do WhatsApp — mesmo risco do ritmo de envio.": {
    es: "El texto idéntico en masa es el gatillo de spam de WhatsApp — mismo riesgo que el ritmo de envío.",
  },
  "Uma promessa escrita obriga o seu negócio. A conferência é uma regra fixa, não custa nada e não tem troca a oferecer.": {
    es: "Una promesa escrita obliga a tu negocio. La verificación es una regla fija, no cuesta nada y no tiene nada que ofrecer a cambio.",
  },
  "É promessa que só você pode cumprir, e o cliente fica esperando. Regra fixa, sem custo.": {
    es: "Es una promesa que solo tú puedes cumplir, y el cliente se queda esperando. Regla fija, sin costo.",
  },
  "É a conferência que derrubou o vazamento medido de 30% para zero. Desligar reabre exatamente o defeito que ela existe para fechar.": {
    es: "Es la verificación que bajó la fuga medida del 30% a cero. Desactivarla reabre exactamente el defecto que existe para cerrar.",
  },
  "É a mesma promessa vazia do 'vou pedir pro responsável', só que sobre agenda: o cliente fica esperando uma confirmação que nunca foi checada. Regra fixa, sem custo.": {
    es: "Es la misma promesa vacía del 'le voy a pedir al responsable', solo que sobre la agenda: el cliente se queda esperando una confirmación que nunca fue revisada. Regla fija, sin costo.",
  },
  "Esconder que é um assistente é enganar o cliente.": {
    es: "Ocultar que es un asistente es engañar al cliente.",
  },
  "+1 consulta ao modelo por mensagem enviada": { es: "+1 consulta al modelo por mensaje enviado" },
  "+1 consulta ao modelo por mensagem recebida": { es: "+1 consulta al modelo por mensaje recibido" },

  // ─── Relatório de atividades (/app/activities) ───
  //
  // "acontecimento"/"acontecimentos" são o PLURAL da mesma contagem e entram
  // como duas chaves porque a tela escolhe uma das duas — espanhol tem a mesma
  // distinção, então nenhuma das duas pode faltar.
  "O que aconteceu na operação no período — e quanto disso foi a equipe.": {
    es: "Lo que pasó en la operación en el período — y cuánto de eso fue el equipo.",
  },
  Últimos: { es: "Últimos" },
  "Erro ao carregar o relatório.": { es: "Error al cargar el informe." },
  acontecimento: { es: "suceso" },
  acontecimentos: { es: "sucesos" },
  "Nada aconteceu neste período": { es: "No pasó nada en este período" },
  "Nenhum acontecimento foi registrado na janela escolhida — nem por pessoas, nem pelos agentes. Aumente o período ou confira se o atendimento está de pé.":
    {
      es: "No se registró ningún suceso en la ventana elegida — ni por personas, ni por los agentes. Amplíe el período o revise si la atención está funcionando.",
    },
  "Ver conversas": { es: "Ver conversaciones" },
  "A equipe": { es: "El equipo" },
  "Os agentes": { es: "Los agentes" },
  "Quem fez": { es: "Quién lo hizo" },
  "O que foi feito": { es: "Qué se hizo" },
  "Linha do tempo da operação": { es: "Línea de tiempo de la operación" },
  "A lista mostra só os mais recentes.": { es: "La lista muestra solo los más recientes." },
  "No período houve": { es: "En el período hubo" },
  "acontecimentos.": { es: "sucesos." },
  "Carregando organização…": { es: "Cargando organización…" },
  "Gerenciar organizações": { es: "Administrar organizaciones" },
  "Não foi possível trocar de organização. Seu acesso pode ter mudado. Tente novamente.": { es: "No se pudo cambiar de organización. Su acceso puede haber cambiado. Inténtelo de nuevo." },
  "Não foi possível trocar de organização. Tente novamente.": { es: "No se pudo cambiar de organización. Inténtelo de nuevo." },
  "Confirmando…": { es: "Confirmando…" },
  "Não foi possível aceitar este convite. Ele pode ter vencido ou seu acesso foi revogado. Peça um novo link ao administrador.": { es: "No se pudo aceptar esta invitación. Puede haber caducado o su acceso fue revocado. Solicite un nuevo enlace al administrador." },
  "Organização criada": { es: "Organización creada" },
  "Você já é administrador de": { es: "Ya es administrador de" },
  "Convite enviado por e-mail.": { es: "Invitación enviada por correo electrónico." },
  "O envio por e-mail não foi confirmado. Copie o link e compartilhe com o responsável.": { es: "No se confirmó el envío por correo electrónico. Copie el enlace y compártalo con el responsable." },
  "Link do convite": { es: "Enlace de la invitación" },
  "Válido até": { es: "Válido hasta" },
  "Link copiado": { es: "Enlace copiado" },
  "Selecione e copie o link acima.": { es: "Seleccione y copie el enlace de arriba." },
  "Copiar convite": { es: "Copiar invitación" },
  "Se o convite vencer, abra Configurações › Equipe na organização para gerar outro.": { es: "Si la invitación caduca, abra Configuración › Equipo en la organización para generar otra." },
  "Voltar ao aplicativo": { es: "Volver a la aplicación" },
  "Ver organização": { es: "Ver organización" },
  "Você terá acesso como administrador e poderá concluir a configuração inicial.": { es: "Tendrá acceso como administrador y podrá completar la configuración inicial." },
  "Nova organização": { es: "Nueva organización" },
  "Dados da organização": { es: "Datos de la organización" },
  "Criar organização": { es: "Crear organización" },

  // Meet: estados, falhas e ações da agenda e mensagem transacional.
  "Google Meet": { es: "Google Meet" },
  "Abrir reunião": { es: "Abrir reunión" },
  "Conversa que receberá o link": { es: "Conversación que recibirá el enlace" },
  "Nenhum atendimento aberto para este contato": { es: "No hay ninguna atención abierta para este contacto" },
  "Link ainda não solicitado": { es: "Enlace aún no solicitado" },
  "Criando link do Google Meet": { es: "Creando enlace de Google Meet" },
  "Link do Google Meet pronto": { es: "Enlace de Google Meet listo" },
  "Não foi possível confirmar o link": { es: "No se pudo confirmar el enlace" },
  "Solicitação de link cancelada": { es: "Solicitud de enlace cancelada" },
  "Link não enviado ainda.": { es: "Enlace aún no enviado." },
  "O envio do link ainda não foi autorizado.": { es: "El envío del enlace aún no ha sido autorizado." },
  "Este atendimento está ocupado neste instante. Aguarde alguns segundos e tente de novo.": {
    es: "Esta atención está ocupada en este momento. Espera unos segundos e inténtalo de nuevo.",
  },
  "Envio autorizado: aguardando o link ficar pronto.": { es: "Envío autorizado: esperando a que el enlace esté listo." },
  "Link aguardando envio nesta conversa.": { es: "Enlace pendiente de envío en esta conversación." },
  "Link enviado na conversa autorizada.": { es: "Enlace enviado en la conversación autorizada." },
  "Entrega impedida. Confira o atendimento e o canal antes de autorizar novamente.": { es: "Entrega bloqueada. Revisa la atención y el canal antes de autorizar de nuevo." },
  "O atendimento mudou. Autorize uma nova entrega na conversa desejada.": { es: "La atención cambió. Autoriza una nueva entrega en la conversación deseada." },
  "O envio falhou. Confira o canal e tente novamente.": { es: "El envío falló. Revisa el canal e inténtalo de nuevo." },
  "Não foi possível copiar. Use o link de abrir reunião para acessar a sala.": { es: "No se pudo copiar. Usa el enlace para abrir la reunión y acceder a la sala." },
  "Tentar criar link novamente": { es: "Intentar crear el enlace de nuevo" },
  "Verificar link novamente": { es: "Verificar el enlace de nuevo" },
  "Link já enviado": { es: "Enlace ya enviado" },
  "Envio já autorizado": { es: "Envío ya autorizado" },
  "Enviar link ao cliente": { es: "Enviar enlace al cliente" },
  "Enviar quando ficar pronto": { es: "Enviar cuando esté listo" },
  "O Google não conseguiu criar o link. Tente criar novamente.": { es: "Google no pudo crear el enlace. Intenta crearlo de nuevo." },
  "Esta agenda não permite Google Meet. Confira as configurações da conta.": { es: "Este calendario no permite Google Meet. Revisa la configuración de la cuenta." },
  "O link ainda não foi confirmado. Tente verificar novamente.": { es: "El enlace aún no se ha confirmado. Intenta verificarlo de nuevo." },
  "O Google não devolveu um link de vídeo válido. Verifique novamente.": { es: "Google no devolvió un enlace de video válido. Verifícalo de nuevo." },
  "O contato bloqueou mensagens. O envio permanece impedido; respeite essa escolha.": { es: "El contacto bloqueó los mensajes. El envío sigue bloqueado; respeta su decisión." },
  "Os dados do contato não permitem o envio. Confira a situação e a base legal no cadastro.": { es: "Los datos del contacto no permiten el envío. Revisa su situación y la base legal en su ficha." },
  "O canal foi arquivado ou mudou. Escolha um atendimento em um canal disponível.": { es: "El canal fue archivado o cambió. Elige una atención en un canal disponible." },
  "O acesso do solicitante ou o atendimento mudou. Confira o responsável e escolha um atendimento disponível.": { es: "El acceso del solicitante o la atención cambió. Revisa al responsable y elige una atención disponible." },
  "O contato está em atendimento humano. O responsável pode autorizar este link pelo botão de envio, sem ativar a IA.": { es: "El contacto está siendo atendido por una persona. El responsable puede autorizar este enlace con el botón de envío, sin activar la IA." },
  "A IA está silenciada neste atendimento. O responsável pode autorizar somente este link pelo botão de envio.": { es: "La IA está silenciada en esta atención. El responsable puede autorizar solo este enlace con el botón de envío." },
  "Este atendimento está atribuído a uma pessoa. O responsável pode autorizar somente este link pelo botão de envio.": { es: "Esta atención está asignada a una persona. El responsable puede autorizar solo este enlace con el botón de envío." },
  "O contato não está autorizado para atendimento automático. O responsável pode autorizar somente este link pelo botão de envio.": { es: "El contacto no está autorizado para la atención automática. El responsable puede autorizar solo este enlace con el botón de envío." },
  "A autorização de atendimento automático expirou. O responsável pode autorizar somente este link pelo botão de envio.": { es: "La autorización de atención automática venció. El responsable puede autorizar solo este enlace con el botón de envío." },
  "O envio atingiu uma janela ou limite do canal. Aguarde a liberação antes de tentar novamente.": { es: "El envío alcanzó una ventana o un límite del canal. Espera a que se habilite antes de intentarlo de nuevo." },
  "Uma regra de envio impediu a mensagem. Confira o aviso na Central antes de tentar novamente.": { es: "Una regla de envío bloqueó el mensaje. Revisa el aviso en la Central antes de intentarlo de nuevo." },
  "Sua reunião está marcada para": { es: "Tu reunión está programada para" },
  "Link do Google Meet:": { es: "Enlace de Google Meet:" },


  // ─── app/api/v1/cron/agenda-reminder (o lembrete que sai no WhatsApp) ───
  //
  // Não é tela: é mensagem que sai para o telefone de um cliente. Sem estas
  // entradas, uma instalação em espanhol mandaria a frase em português com a
  // data em espanhol — a mesma metade-traduzida que o guarda de data proíbe,
  // só que irreversível, porque a mensagem já saiu. `às` já existia acima.
  "Oi,": { es: "¡Hola," },
  "Oi!": { es: "¡Hola!" },
  "amanhã": { es: "mañana" },
  "Passando pra lembrar do seu compromisso:": { es: "Te recuerdo tu cita:" },
  "Endereço": { es: "Dirección" },
  "Data de nascimento": { es: "Fecha de nacimiento" },
  "CPF cadastrado — digite para substituir": { es: "CPF registrado — escriba para reemplazarlo" },
  "Somente números": { es: "Solo números" },
  "Como chegou": { es: "Cómo llegó" },
  "Não informado": { es: "No informado" },
  "Anúncio Meta": { es: "Anuncio Meta" },
  "Anúncio Google": { es: "Anuncio Google" },
  "Indicação": { es: "Recomendación" },
  "Orgânico": { es: "Orgánico" },

  // ─── lib/ai/pontos/resolver.ts (avisos do painel de Provedores de IA) ───
  "Este ponto usa o modelo definido na versão publicada do agente; a escolha do painel não se aplica.": {
    es: "Este punto usa el modelo definido en la versión publicada del agente; la elección del panel no se aplica.",
  },

  // ─── app/app/team/_components/TeamInvitesClient.tsx (lista de convites) ───
  "Convites": { es: "Invitaciones" },
  "Convites enviados e seu status. Um convite aceito vira membro na lista acima.": {
    es: "Invitaciones enviadas y su estado. Una invitación aceptada se vuelve miembro en la lista de arriba.",
  },
  "Nenhum convite enviado.": { es: "Ninguna invitación enviada." },
  "Erro ao carregar convites.": { es: "Error al cargar las invitaciones." },
  "E-mail enviado": { es: "Correo enviado" },
  "Enviado em": { es: "Enviado el" },
  "Convidado por": { es: "Invitado por" },
  "Expirado": { es: "Expirada" },
  "Não saiu": { es: "No salió" },
  "reenviado": { es: "reenviado" },
  "Revogar convite": { es: "Revocar invitación" },
  "não poderá mais usar este convite para entrar. Você pode enviar um novo depois.": {
    es: "ya no podrá usar esta invitación para entrar. Puedes enviar una nueva después.",
  },
  "Link do convite copiado.": { es: "Enlace de la invitación copiado." },
  "Não foi possível copiar. Copie da barra do navegador.": {
    es: "No se pudo copiar. Cópialo desde la barra del navegador.",
  },
  "Convite reenviado por e-mail.": { es: "Invitación reenviada por correo." },
  "Convite renovado, mas o e-mail não saiu. Copie o link e envie você.": {
    es: "Invitación renovada, pero el correo no salió. Copia el enlace y envíalo tú.",
  },
  "Convite revogado.": { es: "Invitación revocada." },

  // ─── issue #651 — tabelas de rótulo que só o guarda ampliado alcança ───
  //
  // `chavesUsadas()` passou a resolver `t(X[k])`/`t(X.k)` quando `X` é tabela
  // `const` de módulo. Estas 8 chaves saíam em português com o guarda antigo
  // verde — medido rodando o guarda ampliado contra `main` antes de adicionar
  // qualquer entrada aqui: as 8 abaixo, e só elas, reprovavam.
  // ─── app/app/lgpd/requests/RequestsTable.tsx (SLA_LABELS) ───
  "OK": { es: "OK" },
  // ─── lib/kanban/score-band.ts (SCORE_BAND_LABELS) ───
  "Frio": { es: "Frío" },
  "Morno": { es: "Tibio" },
  "Quente": { es: "Caliente" },
  // ─── components/ai/GuardrailsEditor.tsx (KIND_LABELS) ───
  //
  // As 4 chaves abaixo já nascem em INGLÊS, não em português — bug à parte de
  // #651: a convenção do projeto é "a chave é o texto em português", e aqui
  // não é. Fora do escopo deste PR (é a fonte que precisa mudar, não a
  // tradução), sinalizado no PR para abrir issue própria.
  "Regex output block": { es: "Bloqueo de salida por regex" },
  "RAG must hit": { es: "RAG debe coincidir" },
  "Regex input block": { es: "Bloqueo de entrada por regex" },
  "Contact flag": { es: "Marca de contacto" },
  "Falha ao avançar:": { es: "Error al avanzar:" },
  "Nuvemshop": { es: "Nuvemshop" },
  "Billing": { es: "Facturación" },
  "API Tokens": { es: "Tokens de API" },
  "As colunas de cada funil, o vocabulário do negócio e os motivos de perda.": { es: "Las columnas de cada embudo, el vocabulario del negocio y los motivos de pérdida." },
  "As conversas de WhatsApp, com você e a IA atendendo lado a lado.": { es: "Las conversaciones de WhatsApp, contigo y la IA atendiendo lado a lado." },
  "As pessoas do outro lado da conversa e seu histórico.": { es: "Las personas del otro lado de la conversación y su historial." },
  "Receba contatos dos formulários do site e crie automações.": { es: "Recibe contactos de los formularios del sitio y crea automatizaciones." },
  "Conectar a conta de anúncios para ler o desempenho das campanhas.": { es: "Conectar la cuenta de anuncios para leer el rendimiento de las campañas." },
  "Conecte a loja para trazer pedidos e clientes para dentro do CRM.": { es: "Conecta la tienda para traer pedidos y clientes al CRM." },
  "Devolver ao anúncio as vendas que ele trouxe, para ele aprender a procurar mais clientes parecidos.": { es: "Devolver al anuncio las ventas que trajo, para que aprenda a buscar más clientes parecidos." },
  "Funil e performance por atendente nos últimos 30 dias.": { es: "Embudo y rendimiento por agente en los últimos 30 días." },
  "O catálogo da loja, com o preço que o atendente de IA responde.": { es: "El catálogo de la tienda, con el precio que responde el agente de IA." },
  "O que se pode marcar, quanto dura, onde acontece e quem atende.": { es: "Qué se puede agendar, cuánto dura, dónde ocurre y quién atiende." },
  "Quanto custou cada resultado das campanhas que trazem gente para cá.": { es: "Cuánto costó cada resultado de las campañas que traen gente aquí." },
  "Quem esfriou e ainda está aberto — o que corre risco de morrer sem resposta.": { es: "Quién se enfrió y sigue abierto — lo que corre riesgo de morir sin respuesta." },
  "Quem fez o quê, quando — o histórico que não se apaga.": { es: "Quién hizo qué, cuándo — el historial que no se borra." },
  "Relatório do que a equipe e os agentes fizeram no período: quanto, quem e de que tipo.": { es: "Informe de lo que el equipo y los agentes hicieron en el período: cuánto, quién y de qué tipo." },
  "Scripts salvos para responder mais rápido, seus ou da equipe.": { es: "Scripts guardados para responder más rápido, tuyos o del equipo." },
  "Se o agente está melhorando, onde ele erra e o que falta ensinar.": { es: "Si el agente está mejorando, dónde se equivoca y qué falta enseñar." },
  "Seus funis de venda — clique em um para abrir o quadro de clientes.": { es: "Tus embudos de venta — haz clic en uno para abrir el tablero de clientes." },
  "Seus números de WhatsApp: por QR ou canal oficial da Meta, com saúde, reconexão e templates.": { es: "Tus números de WhatsApp: por QR o canal oficial de Meta, con salud, reconexión y plantillas." },
  "Agendamento criado.": { es: "Cita creada." },
  "Agendamento remarcado.": { es: "Cita reprogramada." },
  "Mídia": { es: "Multimedia" },
  "Tenant suspenso com sucesso": { es: "Tenant suspendido con éxito" },
  "Erro ao suspender tenant": { es: "Error al suspender el tenant" },
  "Tenant reativado com sucesso": { es: "Tenant reactivado con éxito" },
  "Erro ao reativar tenant": { es: "Error al reactivar el tenant" },
  "Incidente resolvido com sucesso": { es: "Incidente resuelto con éxito" },
  "Erro ao resolver incidente": { es: "Error al resolver el incidente" },

  // ═══ Tags: a tela do vocabulário de etiquetas, da fatia S4 da #852 ═══
  //
  // A tela nasceu com dez chamadas `t()` e o espanhol ficou para trás: a lista
  // inteira caía no português em plena tela traduzida (o conferidor de chaves
  // só enxerga o que já está escrito, e a tela é nova). Vocabulário herdado do
  // resto do dicionário — `funil` é `embudo`, a tela `Conversas` é `Conversaciones`.
  "As etiquetas que os agentes, as Conversas e o funil usam nesta organização. Renomear ou juntar corrige também as regras de agente que escrevem a etiqueta, na mesma operação.": {
    es: "Las etiquetas que usan los agentes, Conversaciones y el embudo en esta organización. Renombrar o unir corrige también las reglas de agente que escriben la etiqueta, en la misma operación.",
  },
  "Não foi possível carregar as etiquetas agora. Recarregue a página.": {
    es: "No se pudieron cargar las etiquetas ahora. Recarga la página.",
  },
  "Nenhuma etiqueta nesta organização ainda. Elas aparecem aqui conforme os agentes, as Conversas e o funil usarem.": {
    es: "Aún no hay ninguna etiqueta en esta organización. Aparecen aquí a medida que los agentes, Conversaciones y el embudo las usen.",
  },
  "Etiquetas da organização e onde são usadas": {
    es: "Etiquetas de la organización y dónde se usan",
  },
  "Regras de agente": {
    es: "Reglas de agente",
  },
  "em uso, fora do vocabulário": {
    es: "en uso, fuera del vocabulario",
  },
  "Etiqueta de destino": {
    es: "Etiqueta de destino",
  },
  "Escolha a etiqueta que fica": {
    es: "Elige la etiqueta que queda",
  },
  "Novo nome": {
    es: "Nombre nuevo",
  },
  "Aplicando...": {
    es: "Aplicando...",
  },
  // ── Frases do painel de etiquetas que ANTES eram template literal ──────────
  // `traduzir()` casa a string EXATA: uma frase montada em runtime
  // (`t(`Renomear "${tag}" para:`)`) nunca casa chave nenhuma, e o painel inteiro
  // saía em português para quem escolheu espanhol — sem o guarda de i18n ver
  // nada, porque ele só registra `StringLiteral` e `NoSubstitutionTemplateLiteral`.
  // O dado agora entra FORA do `t()`, e o que sobra são estas chaves estáticas.
  "para:": { es: "a:" },
  "em outra etiqueta existente:": { es: "en otra etiqueta existente:" },
  // `"de"` NÃO entra aqui: a chave já existe mais acima no arquivo (linha ~896),
  // e repeti-la é TS1117 — o `as const` do dicionário reprova chave duplicada.
  "contato(s),": { es: "contacto(s)," },
  "lead(s) e": { es: "lead(s) y" },
  "conversa(s).": { es: "conversación(es)." },
  "Atenção:": { es: "Atención:" },
  "regra(s) de agente continuam escrevendo esta etiqueta. Excluir aqui não apaga a regra — o agente vai recriar a etiqueta no próximo atendimento.": {
    es: "regla(s) de agente siguen escribiendo esta etiqueta. Eliminar aquí no borra la regla — el agente volverá a crear la etiqueta en la próxima atención.",
  },
  "Etiqueta removida de": { es: "Etiqueta eliminada de" },
  "Etiqueta atualizada em": { es: "Etiqueta actualizada en" },
  "registro(s).": { es: "registro(s)." },
  "registro(s) e em": { es: "registro(s) y en" },
  "regra(s) de agente.": { es: "regla(s) de agente." },
  // As frases de recusa do servidor. Três delas não tinham entrada: o argumento
  // de `t()` ali é uma expressão `??`, que o guarda também não resolve.
  "Confira a etiqueta e o novo nome.": { es: "Revisa la etiqueta y el nombre nuevo." },
  // ── A COR DA ETIQUETA (fatia S6 da #1271) ─────────────────────────────────
  //
  // Os oito tons têm NOME além de cor, e é de propósito: quem não distingue
  // matiz — ou está com o brilho no mínimo, ou usa leitor de tela — escolhe e
  // reconhece por "Âmbar"/"Roxo". A fileira de tons é a única escolha de cor do
  // produto, e sem estas entradas ela sairia MUDA para quem escolheu espanhol.
  //
  // `"Cor"` NÃO entra aqui: a chave já existe no arquivo (linha ~3312, do
  // seletor de cor da marca) e repeti-la é TS1117 no `as const` do dicionário.
  "Confira a etiqueta, o novo nome e a cor.": {
    es: "Revisa la etiqueta, el nombre nuevo y el color.",
  },
  "Cor da etiqueta": { es: "Color de la etiqueta" },
  // Faixa do compositor quando `{{nome}}` ficaria literal (porte do #2844).
  "Contato sem nome no CRM: {{nome}}/{{primeiro_nome}} ficaram literais no texto. Edite antes de enviar.": {
    es: "Contacto sin nombre en el CRM: {{nome}}/{{primeiro_nome}} quedaron literales en el texto. Edítalo antes de enviar.",
  },
  "nas listas e nos filtros:": { es: "en las listas y en los filtros:" },
  "Sem cor": { es: "Sin color" },
  "Confira a etiqueta e a cor.": { es: "Revise la etiqueta y el color." },
  "Prévia:": { es: "Vista previa:" },
  "Cor da etiqueta atualizada.": { es: "Color de la etiqueta actualizado." },
  Amarelo: { es: "Amarillo" },
  Âmbar: { es: "Ámbar" },
  Vermelho: { es: "Rojo" },
  "Verde-água": { es: "Verde agua" },
  Azul: { es: "Azul" },
  Índigo: { es: "Índigo" },
  Roxo: { es: "Morado" },
  Cinza: { es: "Gris" },
  "Só um gerente ou administrador da organização pode mudar as etiquetas.": {
    es: "Solo un gerente o administrador de la organización puede cambiar las etiquetas.",
  },
  "Não foi possível concluir agora. Tente de novo.": {
    es: "No se pudo completar ahora. Inténtalo de nuevo.",
  },
  "Não foi possível falar com o servidor. Recarregue a página e confira antes de tentar de novo.": {
    es: "No se pudo contactar al servidor. Recarga la página y comprueba antes de intentarlo de nuevo.",
  },
  "Mostrando as 500 primeiras etiquetas em ordem alfabética. Se a que você procura não está aqui, arrume primeiro as que aparecem.": {
    es: "Mostrando las primeras 500 etiquetas en orden alfabético. Si la que buscas no está aquí, arregla primero las que aparecen.",
  },
  // A recusa `mfa_required` do painel de etiquetas: a única frase do mapa de erros
  // que ficou sem entrada — medida pela tela em
  // `tests/unit/tags-vocabulario-painel-em-espanhol.test.tsx`.
  "Confirme o segundo fator para mudar as etiquetas.": {
    es: "Confirma el segundo factor para cambiar las etiquetas.",
  },
  "arquivado no acervo": { es: "archivado en el acervo" },
  "Um material marcado aqui foi arquivado no acervo — o agente não lê mais ele.": { es: "Un material marcado aquí fue archivado en el acervo — el agente ya no lo lee." },
  "Materiais marcados aqui foram arquivados no acervo — o agente não lê mais eles.": { es: "Materiales marcados aquí fueron archivados en el acervo — el agente ya no los lee." },
  "Desmarque para voltar a salvar.": { es: "Desmárcalo para volver a guardar." },
  "Papel": { es: "Rol" },
  "Somente sua agenda e pacientes vinculados.": { es: "Solo su agenda y pacientes vinculados." },
  "Serviço do catálogo": { es: "Servicio del catálogo" },
  "Sala necessária": { es: "Sala necesaria" },
  "Chave de simultaneidade": { es: "Clave de simultaneidad" },
  "Sem vínculo": { es: "Sin vínculo" },
  "sem duração": { es: "sin duración" },
  "Nenhuma": { es: "Ninguna" },
  "Aplicação": { es: "Aplicación" },
  "Ex.: iv ou im": { es: "Ej.: iv o im" },
  "Unidade": { es: "Unidad" },
  "Teleconsulta ou sem unidade": { es: "Teleconsulta o sin unidad" },
  // Novo agendamento: procedimento e unidade do profissional, e a conferência do paciente.
  "Nenhum procedimento cadastrado": { es: "Ningún procedimiento registrado" },
  "Este profissional": { es: "Este profesional" },
  "ainda não tem procedimento cadastrado.": { es: "todavía no tiene procedimientos registrados." },
  "Cadastre em Tipos de agendamento, no campo “Quem atende”.": {
    es: "Regístrelos en Tipos de cita, en el campo “Quién atiende”.",
  },
  "A jornada deste profissional não diz em que unidade ele atende, por isso todas aparecem.": {
    es: "La jornada de este profesional no indica en qué unidad atiende, por eso aparecen todas.",
  },
  "Definir na jornada": { es: "Definir en la jornada" },
  "Escolha a unidade do atendimento.": { es: "Elija la unidad de la atención." },
  "Nascimento": { es: "Nacimiento" },
  "CPF": { es: "CPF" },
  "Nenhuma ainda": { es: "Ninguna todavía" },
  "Unidades e salas": { es: "Unidades y salas" },
  "A agenda escolhe automaticamente uma sala ativa e compatível.": { es: "La agenda elige automáticamente una sala activa y compatible." },
  "Nenhuma sala cadastrada.": { es: "No hay salas registradas." },
  "Unidade criada.": { es: "Unidad creada." },
  "Nome da unidade": { es: "Nombre de la unidad" },
  "Sala criada.": { es: "Sala creada." },
  "Escolha a unidade": { es: "Elija la unidad" },
  "Nome da sala": { es: "Nombre de la sala" },
  "Adicionar sala": { es: "Añadir sala" },
  // Lote 11 (tipos de agendamento, unidades e salas, dias fora da rotina).
  "Vale a duração do serviço vinculado.": { es: "Vale la duración del servicio vinculado." },
  "serviço sem duração no catálogo — a agenda não oferece horário.": { es: "servicio sin duración en el catálogo — la agenda no ofrece horarios." },
  dura: { es: "dura" },
  "do serviço": { es: "del servicio" },
  "Cancelar abertura": { es: "Cancelar apertura" },
  "Cancelar a abertura deste dia? Ele volta a ficar fechado para marcar.": { es: "¿Cancelar la apertura de este día? Vuelve a quedar cerrado para agendar." },
  "Nome alterado.": { es: "Nombre cambiado." },
  "Desativada.": { es: "Desactivada." },
  "Reativada.": { es: "Reactivada." },
  "Nova unidade": { es: "Nueva unidad" },
  "Tipo de sala": { es: "Tipo de sala" },
  "Nova sala": { es: "Nueva sala" },
  // Horário de envio dos follow-ups (app/app/ai/followups).
  "Horário de envio": { es: "Horario de envío" },
  "Horário de envio salvo.": { es: "Horario de envío guardado." },
  "Limitar horário de envio": { es: "Limitar horario de envío" },
  "Fora deste horário a mensagem espera e sai na próxima abertura. Fluxo com horário próprio (botão «Horário» no fluxo) segue o dele.": { es: "Fuera de este horario el mensaje espera y sale en la próxima apertura. Un flujo con horario propio (botón «Horario» en el flujo) sigue el suyo." },
  // Horário de envio próprio do fluxo (migration 0444).
  "Escolha pelo menos um dia em cada faixa.": { es: "Elige al menos un día en cada franja." },
  "Horário: próprio": { es: "Horario: propio" },
  "Horário: da organização": { es: "Horario: el de la organización" },
  "Horário próprio deste fluxo": { es: "Horario propio de este flujo" },
  "Este fluxo só envia nestas faixas, e não no horário da organização.": { es: "Este flujo solo envía en estas franjas, y no en el horario de la organización." },
  "Segue o horário da organização": { es: "Sigue el horario de la organización" },
  "Segue o horário da organização, que hoje não limita o envio.": { es: "Sigue el horario de la organización, que hoy no limita el envío." },
  "Faixa": { es: "Franja" },
  "Remover faixa": { es: "Quitar franja" },
  "Salvar horário": { es: "Guardar horario" },
  "Vale na hora para os próximos envios do fluxo que está no ar; mensagem que já estava esperando sai no horário em que foi marcada. Fora destes horários a mensagem espera a próxima abertura, e a janela do número, em Configurações › Conexões › Proteção de envio, continua valendo.": { es: "Vale de inmediato para los próximos envíos del flujo publicado; un mensaje que ya estaba esperando sale a la hora en que fue programado. Fuera de estos horarios el mensaje espera la próxima apertura, y la ventana del número, en Configuración › Conexiones › Protección de envío, sigue valiendo." },
  "Horário de envio do fluxo atualizado.": { es: "Horario de envío del flujo actualizado." },
  "Sem limite próprio: vale a janela do número, em Configurações › Conexões › Proteção de envio (7h às 22h por padrão).": { es: "Sin límite propio: vale la ventana del número, en Configuración › Conexiones › Protección de envío (7 h a 22 h por defecto)." },
  "Escolha pelo menos um dia.": { es: "Elige al menos un día." },
  "O fim precisa ser depois do início.": { es: "El fin tiene que ser después del inicio." },

  // A aba Comentários do Inbox (Task 8, `instagram_comments`/`instagram_comment_rules`).
  "Editar a resposta": { es: "Editar la respuesta" },
  "Sem sugestão pronta — escreva a resposta.": { es: "Sin sugerencia lista — escribe la respuesta." },
  "Nenhum comentário nesta fila.": { es: "Ningún comentario en esta cola." },
  "Perfil não identificado": { es: "Perfil no identificado" },
  "Mídia (id do post)": { es: "Publicación (id del post)" },
  "Cole o id do post": { es: "Pega el id del post" },
  "Palavra-gatilho": { es: "Palabra gatillo" },
  "Ex.: CARDAPIO": { es: "Ej.: MENU" },
  "Mensagem no Direct": { es: "Mensaje en el Direct" },
  "Resposta pública": { es: "Respuesta pública" },
  "Criar regra": { es: "Crear regla" },
  "Nova regra": { es: "Nueva regla" },
  // As frases de abertura de conversa no Direct (gatilho de preço/agendamento).
  "Frases do Direct": { es: "Frases del Direct" },
  // As palavras que a IA pode usar sozinha (vocabulário que aprende).
  "Palavras da IA": { es: "Palabras de la IA" },
  "Estas palavras apareceram em comentários que você respondeu. Liberando uma palavra, a IA pode responder sozinha comentários curtos em que TODAS as palavras estejam liberadas. A IA nunca responde sozinha sobre saúde, preço ou agendamento.": {
    es: "Estas palabras aparecieron en comentarios que usted respondió. Si libera una palabra, la IA puede responder sola comentarios cortos en los que TODAS las palabras estén liberadas. La IA nunca responde sola sobre salud, precio o agendamiento.",
  },
  "Nada novo para decidir. As palavras aparecem aqui conforme você responde comentários.": {
    es: "Nada nuevo por decidir. Las palabras aparecen aquí a medida que usted responde comentarios.",
  },
  // "em 4 comentários que você respondeu" — o substantivo faltava na tela.
  // (`em` já tinha espanhol, lá em cima: a revisão final o deu por ausente.)
  "comentários que você respondeu": { es: "comentarios que usted respondió" },
  "Não foi possível carregar as palavras. Atualize a página para tentar de novo.": {
    es: "No fue posible cargar las palabras. Actualice la página para intentarlo de nuevo.",
  },
  "Pode usar": { es: "Puede usar" },
  "Nunca": { es: "Nunca" },
  "1 palavra liberada": { es: "1 palabra liberada" },
  "palavras liberadas": { es: "palabras liberadas" },
  "1 recusada": { es: "1 rechazada" },
  "recusadas": { es: "rechazadas" },
  "(liberada)": { es: "(liberada)" },
  "(recusada)": { es: "(rechazada)" },
  "Quando perguntarem preço": { es: "Cuando pregunten el precio" },
  "Não cite valor aqui: mensagem automática com preço vira promessa.": {
    es: "No menciones el valor aquí: un mensaje automático con precio se vuelve una promesa.",
  },
  "Quando quiserem marcar": { es: "Cuando quieran agendar" },
  "Termine com uma pergunta. É o que faz a pessoa responder.": {
    es: "Termina con una pregunta. Es lo que hace que la persona responda.",
  },
  "Comentário que pergunta preço ou quer marcar recebe uma mensagem no Direct para começar a conversa, e continua na fila abaixo para você responder em público se quiser. Assunto de saúde nunca recebe mensagem automática.": {
    es: "El comentario que pregunta el precio o quiere agendar recibe un mensaje en el Direct para empezar la conversación, y sigue en la fila de abajo para que respondas en público si quieres. Un tema de salud nunca recibe mensaje automático.",
  },
  "Deixar em branco não desliga a mensagem: volta para o texto de fábrica.": {
    es: "Dejarlo en blanco no apaga el mensaje: vuelve al texto de fábrica.",
  },
  "Salvar frases": { es: "Guardar frases" },
  "Frases salvas.": { es: "Frases guardadas." },
  // A chave "Médico sem RQE" da aba Comentários (migration 0381).
  "Médico sem RQE": { es: "Médico sin RQE" },
  "Ligada, a IA nunca chama ninguém de especialista ou nutrólogo nas respostas aos comentários. Desligue se o médico da clínica tem RQE ou se a clínica não é médica, como uma clínica odontológica.": {
    es: "Activada, la IA nunca llama a nadie especialista o nutriólogo en las respuestas a los comentarios. Desactívela si el médico de la clínica tiene RQE o si la clínica no es médica, como una clínica odontológica.",
  },
  "Não foi possível carregar a regra. Atualize a página para tentar de novo.": {
    es: "No fue posible cargar la regla. Actualice la página para intentarlo de nuevo.",
  },
  "Regra salva.": { es: "Regla guardada." },
  "Não foi possível ler a regra.": { es: "No fue posible leer la regla." },
  "Não foi possível salvar a regra.": { es: "No fue posible guardar la regla." },
  "Só um administrador pode mudar esta regra.": { es: "Solo un administrador puede cambiar esta regla." },
  "A resposta JÁ FOI publicada no Instagram, mas não deu para atualizar aqui. Não publique de novo — isso enviaria uma segunda resposta.": {
    es: "La respuesta YA FUE publicada en Instagram, pero no se pudo actualizar aquí. No publiques de nuevo — eso enviaría una segunda respuesta.",
  },
  // CRÍTICO 2 (revisão final) — regra por mídia sem comentário ainda: escolher o perfil.
  "Perfil conectado (só se o vídeo ainda não tem comentário nenhum)": {
    es: "Perfil conectado (solo si el video todavía no tiene ningún comentario)",
  },
  "Resolver automaticamente pelo comentário mais recente": {
    es: "Resolver automáticamente por el comentario más reciente",
  },
  // IMPORTANTE 5 — descartar um comentário `esperando_voce`.
  "Descartando…": { es: "Descartando…" },
  // CRÍTICO 2 — mostrar o vídeo de cada comentário e abrir a regra dali.
  "Vídeo:": { es: "Video:" },
  "Nova regra para este vídeo": { es: "Nueva regla para este video" },
  // MENOR (revisão final) — destino geral do aviso `instagram_comment_stuck`.
  "Abrir fila de comentários": { es: "Abrir cola de comentarios" },
  // Tarefa 6: botão de login pela Conta EvaLink e mensagens de ?evalink=.
  "Entrar com o EvaLink": { es: "Entrar con EvaLink" },
  "Entre pelo EvaLink": { es: "Entra con EvaLink" },
  "Nesta clínica a conta é a mesma do EvaLink. Não é preciso criar outra aqui.": {
    es: "En esta clínica la cuenta es la misma de EvaLink. No hace falta crear otra aquí.",
  },
  "Não foi possível entrar pelo EvaLink.": { es: "No fue posible entrar con EvaLink." },
  "Seu e-mail já tem cadastro aqui. Peça ao administrador para ligar sua conta ao EvaLink.": {
    es: "Su correo ya tiene registro aquí. Pida al administrador que vincule su cuenta a EvaLink.",
  },
  "Este CRM está sem a organização padrão do EvaLink configurada. Fale com quem administra a instalação.": {
    es: "Este CRM no tiene configurada la organización predeterminada de EvaLink. Hable con quien administra la instalación.",
  },
  "Você não está em nenhuma organização deste CRM. Fale com o administrador.": {
    es: "Usted no está en ninguna organización de este CRM. Hable con el administrador.",
  },
  "O CRM precisa de pelo menos um administrador em cada organização. Na Conta, mantenha seu papel como administrador ou dê esse papel a outra pessoa antes.": {
    es: "El CRM necesita al menos un administrador en cada organización. En la Cuenta, mantenga su rol como administrador o déselo a otra persona antes.",
  },
  "Entre pelo botão Entrar com o EvaLink.": { es: "Ingrese con el botón Entrar con EvaLink." },
  // Plano 6: marca da clínica configurada na Conta Eva Link.
  "A marca da clínica é configurada na Conta Eva Link": {
    es: "La marca de la clínica se configura en la Cuenta Eva Link",
  },
  "Nome, cor e logo são lidos de lá e aparecem aqui sozinhos pouco depois de salvos.": {
    es: "Nombre, color y logo se leen de allí y aparecen aquí solos poco después de guardarlos.",
  },
  "Abrir a marca na Conta Eva Link": { es: "Abrir la marca en la Cuenta Eva Link" },
  "vem da Conta Eva Link": { es: "viene de la Cuenta Eva Link" },
  "O nome e a cor da clínica agora são configurados na Conta Eva Link. Recarregue a página.": {
    es: "El nombre y el color de la clínica ahora se configuran en la Cuenta Eva Link. Recargue la página.",
  },
  "Contato não encontrado nesta organização.": { es: "Contacto no encontrado en esta organización." },
  "Erro ao verificar o agente.": { es: "Error al verificar el agente." },
  "Só quem administra a organização pode conectar a loja.": {
    es: "Solo quien administra la organización puede conectar la tienda.",
  },
  // Ícone da aba (migration 0291, components/branding/CampoDeIcone.tsx)
  "Não consegui trocar o ícone agora.": { es: "No pude cambiar el ícono ahora." },
  "Ícone atualizado. A aba troca em até um minuto.": { es: "Ícono actualizado. La pestaña cambia en hasta un minuto." },
  "Ícone removido. A aba volta ao ícone desenhado pelo sistema.": { es: "Ícono eliminado. La pestaña vuelve al ícono dibujado por el sistema." },
  "Ícone da aba": { es: "Ícono de la pestaña" },
  "A imagem pequena que aparece na aba do navegador e nos favoritos. PNG quadrado, de preferência 512×512.": { es: "La imagen pequeña que aparece en la pestaña del navegador y en los favoritos. PNG cuadrado, de preferencia 512×512." },
  "Ícone da aba atual": { es: "Ícono actual de la pestaña" },
  "Ícone desenhado pelo sistema": { es: "Ícono dibujado por el sistema" },
  "Trocar ícone": { es: "Cambiar ícono" },
  "Enviar ícone": { es: "Subir ícono" },
  "Não foi possível concluir a conexão com a Meta. Tente de novo em instantes; se persistir, refaça o fluxo.": {
    es: "No fue posible completar la conexión con Meta. Inténtelo de nuevo en unos instantes; si persiste, repita el flujo.",
  },
  "A Meta tratou o cadastro como número novo, não como coexistência. Confira a configuração do Cadastro Incorporado na instalação e tente de novo.": { es: "Meta trató el registro como un número nuevo, no como coexistencia. Revise la configuración del Registro Integrado en la instalación e inténtelo de nuevo." },
  "Este número já está em outra conta do WhatsApp Business (WABA). Remova-o de lá no Gerenciador de Negócios e tente de novo.": { es: "Este número ya está en otra cuenta de WhatsApp Business (WABA). Quítelo de allí en el Administrador de Negocios e inténtelo de nuevo." },
  "A Meta não conseguiu verificar este número no aplicativo do celular. Abra o WhatsApp Business no celular, confira a conexão e tente de novo.": { es: "Meta no pudo verificar este número en la aplicación del celular. Abra WhatsApp Business en el celular, revise la conexión e inténtelo de nuevo." },
  "O WhatsApp Business do celular precisa estar atualizado para a coexistência. Atualize o aplicativo e tente de novo.": { es: "El WhatsApp Business del celular debe estar actualizado para la coexistencia. Actualice la aplicación e inténtelo de nuevo." },
  "Este número está ligado a outro parceiro. Desconecte-o no aplicativo (Configurações › Ferramentas comerciais) e espere 15 minutos antes de tentar de novo.": { es: "Este número está vinculado a otro socio. Desconéctelo en la aplicación (Configuración › Herramientas comerciales) y espere 15 minutos antes de intentarlo de nuevo." },
  "O aplicativo do WhatsApp Business no celular está desatualizado. Atualize-o e tente de novo.": { es: "La aplicación de WhatsApp Business del celular está desactualizada. Actualícela e inténtelo de nuevo." },
  "O celular não compartilhou o histórico. A conexão continua; o histórico pode ser pedido de novo em até 24 horas.": { es: "El celular no compartió el historial. La conexión continúa; el historial puede solicitarse de nuevo dentro de 24 horas." },
  "O token devolvido não é do app desta instalação.": { es: "El token devuelto no es de la app de esta instalación." },
  "A Meta devolveu um token inválido.": { es: "Meta devolvió un token inválido." },
  "O token não tem as permissões do WhatsApp Business necessárias.": { es: "El token no tiene los permisos de WhatsApp Business necesarios." },
  "A Meta não devolveu o número desta conta. Refaça o fluxo.": { es: "Meta no devolvió el número de esta cuenta. Repita el flujo." },
  "O número não está marcado como coexistência. Refaça o fluxo escolhendo manter o número no celular.": { es: "El número no está marcado como coexistencia. Repita el flujo eligiendo mantener el número en el celular." },
  "A conta tem mais de um número e a Meta não disse qual foi cadastrado. Use o formulário manual.": { es: "La cuenta tiene más de un número y Meta no indicó cuál se registró. Use el formulario manual." },
  // Cadastro Incorporado — rotas POST e /sincronizar, retry da tela (Task 5)
  "este número já está conectado em outra organização": { es: "este número ya está conectado en otra organización" },
  "este número já está em outro canal desta organização": { es: "este número ya está en otro canal de esta organización" },
  "code, evento e waba_id são obrigatórios": { es: "code, evento y waba_id son obligatorios" },
  "o fluxo da Meta não terminou. Tente de novo.": { es: "el flujo de Meta no terminó. Inténtelo de nuevo." },
  "a Meta não devolveu a conta do WhatsApp Business. Tente de novo.": { es: "Meta no devolvió la cuenta de WhatsApp Business. Inténtelo de nuevo." },
  "o Cadastro Incorporado não está configurado nesta instalação": { es: "el Registro Integrado no está configurado en esta instalación" },
  "Nenhum canal oficial conectado.": { es: "Ningún canal oficial conectado." },
  "Este canal não foi conectado em coexistência.": { es: "Este canal no se conectó en coexistencia." },
  "Passaram 24 horas desde a conexão. Para importar o histórico, desconecte e refaça o fluxo pelo botão.": { es: "Pasaron 24 horas desde la conexión. Para importar el historial, desconecte y repita el flujo con el botón." },
  "sem credencial da sessão": { es: "sin credencial de la sesión" },
  "Importação do histórico não foi pedida.": { es: "La importación del historial no se solicitó." },
  "Dá para tentar de novo até": { es: "Se puede intentar de nuevo hasta" },
  "Passaram 24 horas. Desconecte e refaça o fluxo pelo botão.": { es: "Pasaron 24 horas. Desconecte y repita el flujo con el botón." },
  "Histórico importado.": { es: "Historial importado." },
  "Importando histórico…": { es: "Importando historial…" },
  "Progresso da importação do histórico": { es: "Progreso de la importación del historial" },
  "Não deu para importar o histórico.": { es: "No se pudo importar el historial." },
  "Resposta pronta": { es: "Respuesta lista" },
  "WhatsApp (fora do CRM)": { es: "WhatsApp (fuera del CRM)" },
  "Erro ao ler as perguntas frequentes.": { es: "Error al leer las preguntas frecuentes." },
  "7 dias": { es: "7 días" },
  "30 dias": { es: "30 días" },
  "90 dias": { es: "90 días" },
  "Resolvidas por resposta pronta": { es: "Resueltas con respuesta lista" },
  "Respondidas pela IA (estimado)": { es: "Respondidas por la IA (estimado)" },
  "Custo de IA evitado (estimado)": { es: "Costo de IA evitado (estimado)" },
  "Parte das chamadas de IA não tem preço conhecido; a estimativa fica abaixo do real.": { es: "Parte de las llamadas de IA no tiene precio conocido; la estimación queda por debajo de lo real." },
  "Erro ao salvar a pergunta frequente.": { es: "Error al guardar la pregunta frecuente." },
  "Pergunta frequente não encontrada.": { es: "Pregunta frecuente no encontrada." },
  "Erro ao salvar a configuração.": { es: "Error al guardar la configuración." },
  "Perguntas frequentes": { es: "Preguntas frecuentes" },
  "Respostas que você escreveu e que saem sem chamar a IA quando a mensagem é claramente uma destas perguntas. Na dúvida, a IA responde como sempre.": { es: "Respuestas que usted escribió y que salen sin llamar a la IA cuando el mensaje es claramente una de estas preguntas. Ante la duda, la IA responde como siempre." },
  "Diferente de “Perguntas e respostas” em Materiais: lá a IA lê o conteúdo e responde com as palavras dela; aqui sai o seu texto, igual, sem IA.": { es: "Distinto de “Preguntas y respuestas” en Materiales: allí la IA lee el contenido y responde con sus palabras; aquí sale tu texto, igual, sin IA." },
  "Respostas prontas que saem sem chamar a IA quando a pergunta é clara.": { es: "Respuestas listas que salen sin llamar a la IA cuando la pregunta es clara." },
  "Responder sem IA": { es: "Responder sin IA" },
  "Quando ligado, a mensagem curta e de um assunto só que for claramente uma destas perguntas recebe a resposta cadastrada, marcada “Resposta pronta” na conversa.": { es: "Cuando está activado, el mensaje corto y de un solo tema que sea claramente una de estas preguntas recibe la respuesta registrada, marcada “Respuesta lista” en la conversación." },
  "Rigor do reconhecimento": { es: "Rigor del reconocimiento" },
  "mais solto": { es: "más flexible" },
  "mais rígido": { es: "más estricto" },
  "Salvar rigor": { es: "Guardar rigor" },
  "Mais rígido: só responde quando a mensagem é quase igual a uma das formas de perguntar. Mais solto: aceita jeitos mais diferentes de perguntar.": { es: "Más estricto: solo responde cuando el mensaje es casi igual a una de las formas de preguntar. Más flexible: acepta formas más distintas de preguntar." },
  "Salvar configuração": { es: "Guardar configuración" },
  "Configuração salva.": { es: "Configuración guardada." },
  "Algumas formas de perguntar ainda não são reconhecidas: falta a chave da OpenAI (Configurações › Chaves de acesso à IA) ou o cálculo falhou.": { es: "Algunas formas de preguntar todavía no se reconocen: falta la clave de OpenAI (Configuración › Claves de acceso a la IA) o el cálculo falló." },
  "Calcular agora": { es: "Calcular ahora" },
  "Nova pergunta frequente": { es: "Nueva pregunta frecuente" },
  "Editar pergunta frequente": { es: "Editar pregunta frecuente" },
  "Nenhuma pergunta frequente cadastrada ainda.": { es: "Ninguna pregunta frecuente registrada todavía." },
  "Revisada em": { es: "Revisada el" },
  "não reconhecida": { es: "no reconocida" },
  "Marcar como revisada": { es: "Marcar como revisada" },
  "Resposta": { es: "Respuesta" },
  "Formas de perguntar (uma por linha)": { es: "Formas de preguntar (una por línea)" },
  "Salva, mas algumas formas de perguntar ainda não são reconhecidas.": { es: "Guardada, pero algunas formas de preguntar todavía no se reconocen." },
  "Pergunta frequente salva.": { es: "Pregunta frecuente guardada." },
  "Reconhecimento calculado.": { es: "Reconocimiento calculado." },
  "Não foi possível calcular agora. Confira a chave da OpenAI em Configurações › Chaves de acesso à IA.": { es: "No fue posible calcular ahora. Revise la clave de OpenAI en Configuración › Claves de acceso a la IA." },
  "Ligado": { es: "Encendido" },
  // ─── sons dos avisos (migration 0313; app/app/settings/notifications/_sons.tsx) ───
  "Sons dos avisos": { es: "Sonidos de los avisos" },
  "Tocam com o site aberto quando o aviso chega na Central. MP3, OGG ou WAV de até 1 MB.": {
    es: "Suenan con el sitio abierto cuando el aviso llega a la Central. MP3, OGG o WAV de hasta 1 MB.",
  },
  "Precisa de uma pessoa": { es: "Necesita una persona" },
  "Quando uma conversa precisa de uma pessoa, ou quando a IA fica sem crédito ou com a chave recusada no provedor.": {
    es: "Cuando una conversación necesita a una persona, o cuando la IA se queda sin crédito o con la clave rechazada en el proveedor.",
  },
  "Som personalizado": { es: "Sonido personalizado" },
  "Som do sistema": { es: "Sonido del sistema" },
  "Ouvir": { es: "Escuchar" },
  "Trocar som": { es: "Cambiar sonido" },
  "Usar o do sistema": { es: "Usar el del sistema" },
  "Som salvo": { es: "Sonido guardado" },
  "Voltou ao som do sistema": { es: "Volvió al sonido del sistema" },
  "Erro ao subir o som.": { es: "Error al subir el sonido." },
  "Erro ao salvar o som.": { es: "Error al guardar el sonido." },
  "Escolha o aviso e o arquivo de som.": { es: "Elige el aviso y el archivo de sonido." },
  "O som pode ter no máximo 1 MB.": { es: "El sonido puede tener como máximo 1 MB." },
  "O som precisa ser MP3, OGG ou WAV.": { es: "El sonido tiene que ser MP3, OGG o WAV." },
  "Aviso desconhecido.": { es: "Aviso desconocido." },
  // ─── lib/notifications/push-dos-avisos.ts (migration 0314) ───
  "Abra a conversa para responder o cliente.": { es: "Abre la conversación para responder al cliente." },
  // ─── Relatório por etiqueta (/app/tag-report) ───
  "Por etiqueta": { es: "Por etiqueta" },
  "Qual assunto ocupou a operação no período — e quanto tempo ele esperou.": {
    es: "Qué tema ocupó la operación en el período — y cuánto tiempo esperó.",
  },
  "Nenhuma conversa com etiqueta no período": { es: "Ninguna conversación con etiqueta en el período" },
  "Etiquete as conversas para ver aqui qual assunto ocupou a operação — ou aumente o período.": {
    es: "Etiquete las conversaciones para ver aquí qué tema ocupó la operación — o amplíe el período.",
  },
  Iniciadas: { es: "Iniciadas" },
  Abertas: { es: "Abiertas" },
  "Espera média": { es: "Espera promedio" },
  Fatia: { es: "Proporción" },
  "O período tem conversas demais: os números cobrem só as mais recentes.": {
    es: "El período tiene demasiadas conversaciones: los números cubren solo las más recientes.",
  },
  // Campanhas (migration 0316)
  Responderam: { es: "Respondieron" },
  Progresso: { es: "Progreso" },
  terminou: { es: "terminó" },
  "Fale com uma lista de contatos que você escolhe, no ritmo do número.": {
    es: "Envía mensajes a una lista de contactos que elijas, al ritmo del número.",
  },
  "Sem telefone no cadastro": { es: "Sin teléfono en el registro" },
  "Telefone fora do formato de envio": { es: "Teléfono con formato no válido para envío" },
  "Recusou receber contato comercial": { es: "Rechazó recibir contacto comercial" },
  "Excluído à mão desta campanha": { es: "Excluido manualmente de esta campaña" },
  "Mesmo telefone de outro contato da lista": { es: "Mismo teléfono que otro contacto de la lista" },
  "Falta um dado que a mensagem usa": { es: "Falta un dato que usa el mensaje" },
  "Já está em outra campanha ainda não concluída (pausada também conta)": { es: "Ya está en otra campaña que todavía no termina (una pausada también cuenta)" },
  "Já está na campanha “{campanha}” ({estado}) — conclua ou cancele essa campanha para liberar o contato": { es: "Ya está en la campaña “{campanha}” ({estado}) — concluya o cancele esa campaña para liberar el contacto" },
  "Preparando": { es: "Preparando" },
  "Pronta": { es: "Lista" },
  "Nenhum número desta campanha está conectado agora": { es: "Ningún número de esta campaña está conectado ahora" },
  "Reconecte em Configurações › Conexões: enquanto nenhum número estiver no ar, a fila não anda.": { es: "Reconecte en Configuración › Conexiones: mientras ningún número esté en el aire, la fila no avanza." },
  "Os números estão conectados e o horário de envio está aberto, então o que segura é o ritmo do número: aquecimento ou teto diário. Confira em Configurações › Conexões › Proteção de envio.": { es: "Los números están conectados y el horario de envío está abierto, así que lo que frena es el ritmo del número: calentamiento o tope diario. Revíselo en Configuración › Conexiones › Protección de envío." },
  "Está na lista de exclusão de campanhas": { es: "Está en la lista de exclusión de campañas" },
  "Nenhum contato encontrado.": { es: "Ningún contacto encontrado." },
  "Agendar": { es: "Programar" },
  "ainda não enviadas": { es: "aún no enviadas" },
  "Ainda não enviadas": { es: "Aún no enviadas" },
  "A lista ainda não foi montada. Use Preparar para ver quem entra.": {
    es: "La lista aún no fue armada. Use Preparar para ver quién entra.",
  },
  "Base legal": { es: "Base legal" },
  "Base legal do envio": { es: "Base legal del envío" },
  "Busque o contato pelo nome ou telefone": { es: "Busque el contacto por nombre o teléfono" },
  "Campanhas": { es: "Campañas" },
  "Cancelar campanha": { es: "Cancelar campaña" },
  "Cancelar é definitivo: quem ainda não recebeu não recebe mais, e a campanha não volta a rodar.": {
    es: "Cancelar es definitivo: quien aún no recibió ya no recibe, y la campaña no vuelve a ejecutarse.",
  },
  "Com alguma destas etiquetas": { es: "Con alguna de estas etiquetas" },
  "começa": { es: "empieza" },
  "Começar a enviar para": { es: "Empezar a enviar a" },
  "começou": { es: "empezó" },
  "consentimento": { es: "consentimiento" },
  "Consentimento — estas pessoas pediram para receber": {
    es: "Consentimiento — estas personas pidieron recibir",
  },
  "Contando…": { es: "Contando…" },
  "Contato do teste": { es: "Contacto de la prueba" },
  "contatos na lista": { es: "contactos en la lista" },
  "criada": { es: "creada" },
  "Em branco, vale o ritmo do número (Configurações › Conexões › Proteção de envio). O que você puser aqui só pode deixar mais devagar.": {
    es: "En blanco, vale el ritmo del número (Configuración › Conexiones › Protección de envío). Lo que ponga aquí solo puede hacerlo más lento.",
  },
  "Entregues": { es: "Entregadas" },
  "Enviadas": { es: "Enviadas" },
  "Enviar para este": { es: "Enviar a este" },
  "Enviar pelo número": { es: "Enviar por el número" },
  "Enviar só a partir das (hora)": { es: "Enviar solo a partir de las (hora)" },
  "Enviar teste": { es: "Enviar prueba" },
  "Erro ao carregar as campanhas.": { es: "Error al cargar las campañas." },
  "Escolha o público, escreva a mensagem e acompanhe quem recebeu.": {
    es: "Elija el público, escriba el mensaje y acompañe quién lo recibió.",
  },
  "Escolha pelo menos um critério — uma lista sem recorte ninguém confere antes de apertar.": {
    es: "Elija al menos un criterio — una lista sin recorte nadie la revisa antes de apretar.",
  },
  "Escolha um número": { es: "Elija un número" },
  "Escreva como você falaria com uma pessoa só.": { es: "Escriba como le hablaría a una sola persona." },
  "Ex.: LIA-2026-01": { es: "Ej.: LIA-2026-01" },
  "Ex.: Reativação de clientes parados": { es: "Ej.: Reactivación de clientes inactivos" },
  "falharam": { es: "fallaron" },
  "Falharam": { es: "Fallaron" },
  "ficam de fora": { es: "quedan fuera" },
  "Filtrar destinatários": { es: "Filtrar destinatarios" },
  "fora": { es: "fuera" },
  "Fora da lista": { es: "Fuera de la lista" },
  "Iniciar envio": { es: "Iniciar envío" },
  "interesse legítimo": { es: "interés legítimo" },
  "Interesse legítimo — com avaliação (LIA) registrada": {
    es: "Interés legítimo — con evaluación (LIA) registrada",
  },
  "Intervalo mínimo entre mensagens (segundos)": { es: "Intervalo mínimo entre mensajes (segundos)" },
  "Isto cria um rascunho. Nada é enviado antes de você preparar a lista e iniciar.": {
    es: "Esto crea un borrador. No se envía nada antes de que usted prepare la lista e inicie.",
  },
  "Lidas": { es: "Leídas" },
  "lista ainda não preparada": { es: "lista aún no preparada" },
  "Máximo de contatos nesta campanha": { es: "Máximo de contactos en esta campaña" },
  "Máximo por dia": { es: "Máximo por día" },
  "Na lista": { es: "En la lista" },
  "Não foi possível carregar a campanha.": { es: "No fue posible cargar la campaña." },
  "Nenhuma campanha ainda.": { es: "Ninguna campaña todavía." },
  "Nenhum número conectado. Conecte um em Configurações › Conexões antes de criar a campanha.": {
    es: "Ningún número conectado. Conecte uno en Configuración › Conexiones antes de crear la campaña.",
  },
  "Nome da campanha": { es: "Nombre de la campaña" },
  "Nova campanha": { es: "Nueva campaña" },
  "Parar de enviar às (hora)": { es: "Dejar de enviar a las (hora)" },
  "pediram para parar": { es: "pidieron parar" },
  "podem receber": { es: "pueden recibir" },
  "Preparar lista": { es: "Preparar lista" },
  "Progresso do envio": { es: "Progreso del envío" },
  "Público": { es: "Público" },
  "Quem está na lista": { es: "Quién está en la lista" },
  "Quem não tiver o dado que a mensagem usa fica de fora, com o motivo na lista — mensagem com buraco não sai.": {
    es: "Quien no tenga el dato que el mensaje usa queda fuera, con el motivo en la lista — un mensaje con hueco no sale.",
  },
  "Quem recebe pode perguntar por que recebeu, e a resposta precisa existir antes do envio.": {
    es: "Quien recibe puede preguntar por qué lo recibió, y la respuesta debe existir antes del envío.",
  },
  "Referência da avaliação (LIA)": { es: "Referencia de la evaluación (LIA)" },
  "Ritmo desta campanha": { es: "Ritmo de esta campaña" },
  "Sai pelo mesmo número e com o mesmo texto do envio real — inclusive o horário da saudação. Não entra nos números da campanha.": {
    es: "Sale por el mismo número y con el mismo texto del envío real — incluido el horario del saludo. No entra en los números de la campaña.",
  },
  "Sem falar com a gente há (dias)": { es: "Sin hablar con nosotros hace (días)" },
  "Sem nenhuma destas etiquetas": { es: "Sin ninguna de estas etiquetas" },
  "separe por vírgula": { es: "separe por coma" },
  "Último problema": { es: "Último problema" },
  "Uma campanha fala com uma lista de contatos que você escolhe, no ritmo do número — nunca em rajada.": {
    es: "Una campaña habla con una lista de contactos que usted elige, al ritmo del número — nunca en ráfaga.",
  },
  "Ver quantas pessoas": { es: "Ver cuántas personas" },
  "Você pode usar:": { es: "Puede usar:" },
  "Máximo por hora": { es: "Máximo por hora" },
  "Ritmo salvo.": { es: "Ritmo guardado." },
  "Salvar ritmo": { es: "Guardar ritmo" },
  "Editar campanha": { es: "Editar campaña" },
  "Enquanto é rascunho, tudo muda. Depois de preparada, só o ritmo.": {
    es: "Mientras es borrador, todo cambia. Una vez preparada, solo el ritmo.",
  },
  "Esta campanha já foi preparada: cada pessoa da lista tem o texto que vai receber guardado. Para mudar o texto ou o público, volte a campanha para rascunho — isso descarta a lista montada.": {
    es: "Esta campaña ya fue preparada: cada persona de la lista tiene guardado el texto que va a recibir. Para cambiar el texto o el público, vuelva la campaña a borrador — eso descarta la lista armada.",
  },
  "O ritmo você ajusta na própria tela da campanha, sem descartar nada.": {
    es: "El ritmo se ajusta en la propia pantalla de la campaña, sin descartar nada.",
  },
  "Voltar para a campanha": { es: "Volver a la campaña" },
  // Campanhas — auditoria de 17/11/2026, lote 2 (público e envio certos).
  "Voltar para rascunho": { es: "Volver a borrador" },
  "Voltando…": { es: "Volviendo…" },
  "Só um rascunho aceita mudar o texto e o público. O ritmo você pode ajustar a qualquer momento.": {
    es: "Solo un borrador acepta cambiar el texto y el público. El ritmo puede ajustarlo en cualquier momento.",
  },
  "Cópia criada. Confira antes de preparar.": { es: "Copia creada. Revísela antes de preparar." },
  "O horário da campanha não cruza o do número: nada sai.": {
    es: "El horario de la campaña no coincide con el del número: no sale nada.",
  },
  "Só sai entre": { es: "Solo sale entre" },
  "Aguardando o horário de envio.": { es: "Esperando el horario de envío." },
  "Volta às": { es: "Vuelve a las" },
  "Teste enviado para": { es: "Prueba enviada a" },
  "Enviar teste para": { es: "¿Enviar prueba a" },
  "Digite pelo menos 2 letras do nome ou do telefone.": {
    es: "Escriba al menos 2 letras del nombre o del teléfono.",
  },
  "Usar texto salvo": { es: "Usar texto guardado" },
  'Para não depender do dado, ponha um texto de reserva: {{primeiro_nome|"paciente"}}.': {
    es: 'Para no depender del dato, ponga un texto de reserva: {{primeiro_nome|"paciente"}}.',
  },
  "Como chega": { es: "Cómo llega" },
  "Exemplo com o nome Ana Souza. A saudação segue a hora do envio.": {
    es: "Ejemplo con el nombre Ana Souza. El saludo sigue la hora del envío.",
  },
  "Escolher etiquetas": { es: "Elegir etiquetas" },
  "pessoa que já recebeu a original fica de fora": { es: "persona que ya recibió la original queda fuera" },
  "pessoas que já receberam a original ficam de fora": { es: "personas que ya recibieron la original quedan fuera" },
  "Já recebeu a campanha original": { es: "Ya recibió la campaña original" },
  "Com negócio na etapa": { es: "Con negocio en la etapa" },
  "Nenhuma etiqueta nos contatos ainda.": { es: "Todavía no hay etiquetas en los contactos." },
  "Ex.: Retorno de pacientes parados": { es: "Ej.: Regreso de pacientes inactivos" },
  "Ex.: Retorno de consulta": { es: "Ej.: Regreso de consulta" },
  "Textos que você reusa entre campanhas: aparecem em Usar texto salvo, na hora de escrever. Mudar um texto aqui não muda mensagem já preparada nem enviada.": {
    es: "Textos que reutiliza entre campañas: aparecen en Usar texto guardado, al escribir. Cambiar un texto aquí no cambia mensajes ya preparados ni enviados.",
  },
  // As frases de validação vêm do schema (lib/campanhas/schemas.ts e
  // audiencia.ts) e chegam à tela por variável — o guarda de i18n não as vê.
  "Use um número inteiro.": { es: "Use un número entero." },
  "Use pelo menos 1 segundo.": { es: "Use al menos 1 segundo." },
  "No máximo 86400 segundos (um dia).": { es: "Como máximo 86400 segundos (un día)." },
  "Use uma hora de 0 a 23.": { es: "Use una hora de 0 a 23." },
  "Use uma hora de 1 a 24.": { es: "Use una hora de 1 a 24." },
  "Use pelo menos 1.": { es: "Use al menos 1." },
  "No máximo 10000.": { es: "Como máximo 10000." },
  "Preencha as duas horas, ou deixe as duas em branco.": {
    es: "Complete las dos horas, o deje las dos en blanco.",
  },
  "A janela precisa terminar depois de começar.": { es: "La franja debe terminar después de empezar." },
  "Use de 1 a 3650 dias.": { es: "Use de 1 a 3650 días." },
  "Use de 1 a 5000 pessoas.": { es: "Use de 1 a 5000 personas." },
  "A última preparação não achou ninguém no público. Ajuste o filtro.": {
    es: "La última preparación no encontró a nadie en el público. Ajuste el filtro.",
  },
  "A última preparação achou pessoas, mas nenhuma podia receber. Veja os motivos na edição.": {
    es: "La última preparación encontró personas, pero ninguna podía recibir. Vea los motivos en la edición.",
  },
  "A última preparação falhou. Tente de novo.": { es: "La última preparación falló. Intente de nuevo." },
  "A última preparação não deu certo.": { es: "La última preparación no salió bien." },
  "funil removido": { es: "embudo eliminado" },
  "agente indisponível": { es: "agente no disponible" },
  "Agente publicado no número (padrão)": { es: "Agente publicado en el número (predeterminado)" },
  "Com negócio no funil": { es: "Con negocio en el embudo" },
  "Em branco, tudo segue como hoje: o card nasce no funil do número e quem atende é o agente publicado nele.": {
    es: "En blanco, todo sigue como hoy: la tarjeta nace en el embudo del número y quien atiende es el agente publicado en él.",
  },
  "Funil do número (padrão)": { es: "Embudo del número (predeterminado)" },
  "Na etapa": { es: "En la etapa" },
  "Primeira etapa do funil": { es: "Primera etapa del embudo" },
  "Qualquer etapa": { es: "Cualquier etapa" },
  "Qualquer um": { es: "Cualquiera" },
  "Quem atende a resposta": { es: "Quién atiende la respuesta" },
  "Quem responder": { es: "Quien responda" },
  "Vale só para conversas que nascem desta campanha: quem já falava com você continua com quem o atendia. Quem aborda precisa saber dizer de onde veio o contato — essa resposta tem de estar no material do agente escolhido.": {
    es: "Vale solo para conversaciones que nacen de esta campaña: quien ya hablaba con usted sigue con quien lo atendía. Quien aborda necesita saber decir de dónde vino el contacto — esa respuesta tiene que estar en el material del agente elegido.",
  },
  "Vira card no funil": { es: "Se convierte en tarjeta en el embudo" },
  "pessoa?": { es: "persona?" },
  "pessoas?": { es: "personas?" },
  "O envio segue o ritmo do número e pode levar horas.": {
    es: "El envío sigue el ritmo del número y puede llevar horas.",
  },
  "A cada envio, a campanha usa o número com mais folga no teto do dia — e o número que a pessoa já conhece, quando ela já conversou com algum deles.": {
    es: "En cada envío, la campaña usa el número con más margen en el tope del día — y el número que la persona ya conoce, cuando ya conversó con alguno de ellos.",
  },
  "A campanha reveza entre os números marcados, escolhendo a cada envio o que tem mais folga no teto do dia. Quem já conversa com você por um deles recebe por esse mesmo, para não chegar de um número desconhecido.": {
    es: "La campaña alterna entre los números marcados, eligiendo en cada envío el que tiene más margen en el tope del día. Quien ya conversa con usted por uno de ellos recibe por ese mismo, para no llegar desde un número desconocido.",
  },
  "Atenção: o intervalo e os tetos da CAMPANHA somam todos os números. Para o rodízio aumentar o volume, deixe o ritmo da campanha em branco e cada número usa o dele.": {
    es: "Atención: el intervalo y los topes de la CAMPAÑA suman todos los números. Para que la alternancia aumente el volumen, deje el ritmo de la campaña en blanco y cada número usa el suyo.",
  },
  "Falar também por estes números": {
    es: "Hablar también por estos números",
  },
  "Números desta campanha": {
    es: "Números de esta campaña",
  },
  "Apagar": { es: "Eliminar" },
  "A proteção do número — ritmo, janela e aquecimento que valem para tudo que sai por ele — fica em": {
    es: "La protección del número — ritmo, franja y calentamiento que valen para todo lo que sale por él — está en",
  },
  "Campo vazio significa herdar o número. Toda campanha nova nasce com estes valores e pode ficar mais devagar, nunca mais rápida.": {
    es: "Campo vacío significa heredar el número. Toda campaña nueva nace con estos valores y puede ir más lenta, nunca más rápida.",
  },
  "Configurações › Conexões › Proteção de envio": { es: "Configuración › Conexiones › Protección de envío" },
  "Configuração de campanhas": { es: "Configuración de campañas" },
  "Contar como resposta até (horas depois do envio)": {
    es: "Contar como respuesta hasta (horas después del envío)",
  },
  "Copy que você reusa entre campanhas. Mudar um texto aqui não muda mensagem que já foi preparada nem que já foi enviada.": {
    es: "Texto que usted reutiliza entre campañas. Cambiarlo aquí no cambia un mensaje ya preparado ni ya enviado.",
  },
  "Excluir das campanhas": { es: "Excluir de las campañas" },
  "Ex.: Primeiro contato — produtor": { es: "Ej.: Primer contacto — productor" },
  "Lista de exclusão": { es: "Lista de exclusión" },
  "Nenhum número excluído.": { es: "Ningún número excluido." },
  "Nenhum texto salvo ainda.": { es: "Ningún texto guardado todavía." },
  "Números que nenhuma campanha alcança. Diferente de quem pediu para parar: aqui o atendimento continua normal se a pessoa escrever — isto é uma decisão sua, não dela.": {
    es: "Números que ninguna campaña alcanza. Distinto de quien pidió parar: aquí la atención sigue normal si la persona escribe — esta es una decisión suya, no de ella.",
  },
  "O que vale para todas as campanhas, e não para uma só.": {
    es: "Lo que vale para todas las campañas, y no para una sola.",
  },
  "Padrões desta organização": { es: "Valores por defecto de esta organización" },
  "Padrões salvos.": { es: "Valores guardados." },
  "Salvar padrões": { es: "Guardar valores" },
  "Salvar texto": { es: "Guardar texto" },
  "Telefone com DDI e DDD": { es: "Teléfono con código de país y área" },
  "termina em": { es: "termina en" },
  "Texto": { es: "Texto" },
  "Textos salvos": { es: "Textos guardados" },
  "Nome do contato, como está no cadastro":
    { es: "Nombre del contacto, tal como está en el registro" },
  "Só a primeira palavra do nome": { es: "Solo la primera palabra del nombre" },
  "Bom dia": { es: "Buenos días" },
  "Boa tarde": { es: "Buenas tardes" },
  "Boa noite": { es: "Buenas noches" },
  "Bom dia / Boa tarde / Boa noite, na hora do envio":
    { es: "Buenos días / Buenas tardes / Buenas noches, a la hora del envío" },
  "Tirar da lista": { es: "Quitar de la lista" },
  "Uma mensagem que chega depois desse prazo é conversa nova, não resposta à campanha. Isso muda o número de respostas que a tela mostra, inclusive das campanhas já enviadas.": {
    es: "Un mensaje que llega después de ese plazo es una conversación nueva, no una respuesta a la campaña. Eso cambia la cantidad de respuestas que muestra la pantalla, incluso de las campañas ya enviadas.",
  },
  // Painel do funil (app/app/painel-do-funil e /api/v1/metrics/funil).
  "Informe o prefixo da etiqueta.": { es: "Indique el prefijo de la etiqueta." },
  "Escolha o campo do recorte.": { es: "Elija el campo del desglose." },
  "A data inicial é depois da final.": { es: "La fecha inicial es posterior a la final." },
  "O painel cobre no máximo 90 dias.": { es: "El panel cubre como máximo 90 días." },
  "O campo escolhido não é um campo de lista deste funil.": { es: "El campo elegido no es un campo de lista de este embudo." },
  "Não consegui ler os dados do painel.": { es: "No pude leer los datos del panel." },
  "Painel do funil": { es: "Panel del embudo" },
  "Leads, interação, etapas, comparecimento, custo por venda e ROAS do período, com recorte por origem.": { es: "Leads, interacción, etapas, asistencia, costo por venta y ROAS del período, con desglose por origen." },
  "Confira em Configurações › Conexão do Meta Ads.": { es: "Revíselo en Configuración › Conexión de Meta Ads." },
  "Peça a quem administra a organização.": { es: "Pídaselo a quien administra la organización." },
  "Nenhuma conta de anúncios conectada. Conecte em Configurações › Conexão do Meta Ads.": { es: "No hay ninguna cuenta de anuncios conectada. Conéctela en Configuración › Conexión de Meta Ads." },
  "Nenhuma conta de anúncios conectada. Peça a quem administra a organização para conectar.": { es: "No hay ninguna cuenta de anuncios conectada. Pida a quien administra la organización que la conecte." },
  "O token não alcança nenhuma conta de anúncios.": { es: "El token no alcanza ninguna cuenta de anuncios." },
  "Recorte": { es: "Desglose" },
  "Sem recorte": { es: "Sin desglose" },
  "Campo da ficha do contato": { es: "Campo de la ficha del contacto" },
  "Campo do card": { es: "Campo de la tarjeta" },
  "Etiqueta com prefixo": { es: "Etiqueta con prefijo" },
  "Campanha de anúncio": { es: "Campaña de anuncios" },
  "Escolha o campo": { es: "Elija el campo" },
  "Nenhum campo de lista neste funil.": { es: "Ningún campo de lista en este embudo." },
  "Aplicar": { es: "Aplicar" },
  "Erro ao carregar o painel.": { es: "Error al cargar el panel." },
  "(fora da lista)": { es: "(fuera de la lista)" },
  "(sem etiqueta com o prefixo)": { es: "(sin etiqueta con el prefijo)" },
  "(sem campanha)": { es: "(sin campaña)" },
  "(sem valor)": { es: "(sin valor)" },
  "O período tem dados demais para ler de uma vez: alguns números cobrem só parte dele. Diminua o período.": { es: "El período tiene demasiados datos para leerlos de una vez: algunos números cubren solo una parte. Reduzca el período." },
  "Este período tem compromissos demais para mostrar de uma vez: os últimos dias podem aparecer incompletos. Use a visão Semana ou Dia para ver todos.": { es: "Este período tiene demasiadas citas para mostrarlas de una vez: los últimos días pueden aparecer incompletos. Use la vista Semana o Día para verlas todas." },
  "Números do período": { es: "Números del período" },
  "Como é contado": { es: "Cómo se cuenta" },
  "Investimento": { es: "Inversión" },
  "Não disponível": { es: "No disponible" },
  "Gasto da conta de anúncios inteira no período, não só deste funil. Lido da plataforma agora, com as datas no fuso da conta.": { es: "Gasto de toda la cuenta de anuncios en el período, no solo de este embudo. Leído ahora de la plataforma, con las fechas en la zona horaria de la cuenta." },
  "Negócios criados neste funil no período.": { es: "Negocios creados en este embudo en el período." },
  "Interagiram": { es: "Interactuaron" },
  "Taxa de interação": { es: "Tasa de interacción" },
  "Nenhuma etapa deste funil está ligada ao passo Primeiro contato do agente. Ligue uma em Configurações › Etapas do funil.": { es: "Ninguna etapa de este embudo está vinculada al paso Primer contacto del agente. Vincule una en Configuración › Etapas del embudo." },
  "Negócios criados no período que chegaram à etapa ligada ao passo Primeiro contato do assistente (IA), ou além.": { es: "Negocios creados en el período que llegaron a la etapa vinculada al paso Primer contacto del asistente (IA), o más allá." },
  "sem valor": { es: "sin valor" },
  "Negócios deste funil ganhos com fechamento no período, inclusive os criados antes. Um negócio que foi de perdido direto para ganho fica com a data da perda.": { es: "Negocios de este embudo ganados con cierre en el período, incluso los creados antes. Un negocio que pasó de perdido directo a ganado queda con la fecha de la pérdida." },
  "Receita": { es: "Ingresos" },
  "sem moeda": { es: "sin moneda" },
  "Soma do valor dos ganhos, por moeda.": { es: "Suma del valor de las ganadas, por moneda." },
  "Ganhos de anúncio": { es: "Ganadas por anuncio" },
  "Ganhos cujo contato veio de uma campanha da conta conectada, com a mesma atribuição da tela Meta Ads.": { es: "Ganadas cuyo contacto vino de una campaña de la cuenta conectada, con la misma atribución de la pantalla Meta Ads." },
  "Custo por venda": { es: "Costo por venta" },
  "Investimento ÷ ganhos de anúncio. O gasto é da conta inteira: com mais de um funil, o custo de cada um sai maior do que é. O gasto usa as datas no fuso da conta; os ganhos, no da organização.": { es: "Inversión ÷ ganadas por anuncio. El gasto es de toda la cuenta: con más de un embudo, el costo de cada uno sale mayor de lo que es. El gasto usa las fechas en la zona horaria de la cuenta; las ganadas, en la de la organización." },
  "ROAS": { es: "ROAS" },
  "Receita dos ganhos de anúncio na moeda da conta ÷ investimento. O gasto é da conta inteira e usa as datas no fuso da conta; os ganhos, no da organização.": { es: "Ingresos de las ganadas por anuncio en la moneda de la cuenta ÷ inversión. El gasto es de toda la cuenta y usa las fechas en la zona horaria de la cuenta; las ganadas, en la de la organización." },
  "Agendamentos": { es: "Citas" },
  "cancelados": { es: "canceladas" },
  "Compromissos com início no período ligados a um negócio deste funil. Não conta cancelados.": { es: "Citas con inicio en el período vinculadas a un negocio de este embudo. No cuenta las canceladas." },
  "Realizados": { es: "Realizadas" },
  "Desses, os marcados como realizado.": { es: "De ellas, las marcadas como realizadas." },
  "Faltas": { es: "Ausencias" },
  "Desses, os marcados como falta.": { es: "De ellas, las marcadas como ausencia." },
  "Comparecimento": { es: "Asistencia" },
  "sem baixa": { es: "sin registro" },
  "Realizados ÷ (realizados + faltas). Sem baixa: já terminaram e ninguém marcou se a pessoa veio.": { es: "Realizadas ÷ (realizadas + ausencias). Sin registro: ya terminaron y nadie marcó si la persona vino." },
  "Até onde chegaram": { es: "Hasta dónde llegaron" },
  "Negócios criados no período que chegaram a cada etapa ou além, até agora. Um negócio que avançou e voltou continua contando onde chegou. Etapa arquivada não conta.": { es: "Negocios creados en el período que llegaron a cada etapa o más allá, hasta ahora. Un negocio que avanzó y volvió sigue contando donde llegó. Una etapa archivada no cuenta." },
  "Quem chegou, quem interagiu, quem compareceu e quanto custou cada venda, no mesmo período e no mesmo funil. Embaixo de cada número está o que ele conta.": { es: "Quién llegó, quién interactuó, quién asistió y cuánto costó cada venta, en el mismo período y en el mismo embudo. Debajo de cada número está lo que cuenta." },
  "A plataforma recusou o token de acesso.": { es: "La plataforma rechazó el token de acceso." },
  "O token não tem permissão de leitura de anúncios (ads_read).": { es: "El token no tiene permiso de lectura de anuncios (ads_read)." },
  "A plataforma limitou as chamadas. Espere alguns minutos e atualize.": { es: "La plataforma limitó las llamadas. Espere unos minutos y actualice." },
  "A plataforma recusou um campo da consulta. Avise quem mantém a instalação.": { es: "La plataforma rechazó un campo de la consulta. Avise a quien mantiene la instalación." },
  "Não consegui falar com a plataforma agora.": { es: "No pude comunicarme con la plataforma ahora." },
  "A chave de criptografia da instalação não está disponível.": { es: "La clave de cifrado de la instalación no está disponible." },
  "A conta padrão escolhida não está entre as contas que o token alcança.": { es: "La cuenta predeterminada elegida no está entre las cuentas que alcanza el token." },
  "Não consegui ler o investimento agora.": { es: "No pude leer la inversión ahora." },
  "Pelo campo da ficha do contato do card. Agendamento herda o valor do card a que está ligado.": { es: "Por el campo de la ficha del contacto de la tarjeta. La cita hereda el valor de la tarjeta a la que está vinculada." },
  "Pelo campo do card. Agendamento herda o valor do card a que está ligado.": { es: "Por el campo de la tarjeta. La cita hereda el valor de la tarjeta a la que está vinculada." },
  "Pelas etiquetas do contato que começam com o prefixo. Um contato com duas dessas etiquetas conta nas duas.": { es: "Por las etiquetas del contacto que empiezan con el prefijo. Un contacto con dos de esas etiquetas cuenta en las dos." },
  "Pela campanha de anúncio atribuída ao contato, como na tela Meta Ads. Campanha sem gasto no período aparece pelo número.": { es: "Por la campaña de anuncios atribuida al contacto, como en la pantalla Meta Ads. Una campaña sin gasto en el período aparece por su número." },
  "Nova mídia": { es: "Nueva multimedia" },
  "Nenhuma mídia cadastrada ainda.": { es: "Aún no hay multimedia registrada." },
  "Quando usar": { es: "Cuándo usar" },
  "Etiquetas (separadas por vírgula)": { es: "Etiquetas (separadas por coma)" },
  "Mostra pessoa identificável?": { es: "¿Muestra a una persona identificable?" },
  "A IA pode escolher entre {n} mídias prontas na conversa.": { es: "La IA puede elegir entre {n} medios listos en la conversación." },
  "{n} mídias prontas ficaram de fora: a IA vê só as {limite} primeiras, em ordem de título. Desligue “A IA pode escolher” nas que não são para a conversa.": { es: "{n} medios listos quedaron fuera: la IA ve solo los {limite} primeros, en orden de título. Desactiva “La IA puede elegir” en los que no son para la conversación." },
  "A IA pode escolher esta mídia na conversa": { es: "La IA puede elegir este medio en la conversación" },
  "Desligue nas mídias que só um fluxo de follow-up ou uma resposta rápida manda: elas continuam disponíveis para eles, sem ocupar a lista da IA.": { es: "Desactívalo en los medios que solo envía un flujo de seguimiento o una respuesta rápida: siguen disponibles para ellos, sin ocupar la lista de la IA." },
  "A IA não vê nem manda esta mídia; fluxos e respostas rápidas podem usá-la.": { es: "La IA no ve ni envía este medio; los flujos y las respuestas rápidas pueden usarlo." },
  "Fora da IA": { es: "Fuera de la IA" },
  "Termo salvo.": { es: "Términos guardados." },
  "Revogar para de enviar agora. O que já foi enviado no WhatsApp não volta.": { es: "Revocar deja de enviar ahora. Lo que ya se envió por WhatsApp no se recupera." },
  "Termo de uso de imagem": { es: "Autorización de uso de imagen" },
  "Titular": { es: "Titular" },
  "Data de assinatura": { es: "Fecha de firma" },
  "Validade (vazia = sem prazo)": { es: "Vigencia (vacía = sin plazo)" },
  "Salvar termo": { es: "Guardar autorización" },
  "Revogar termo": { es: "Revocar autorización" },
  "Apagar esta mídia e os arquivos dela?": { es: "¿Borrar esta multimedia y sus archivos?" },
  "Arquivo": { es: "Archivo" },
  "Pré-visualização indisponível": { es: "Vista previa no disponible" },
  "Tirar este arquivo": { es: "Quitar este archivo" },
  "Tipo de arquivo não aceito. Envie JPG, PNG, WEBP ou vídeo MP4.": { es: "Tipo de archivo no aceptado. Envía JPG, PNG, WEBP o video MP4." },
  "O arquivo pode ter no máximo 50 MB.": { es: "El archivo puede tener como máximo 50 MB." },
  "Arquivo A e Arquivo B são duas versões da mesma mídia: cada paciente recebe sempre a mesma. Uma só já basta.": { es: "Archivo A y Archivo B son dos versiones del mismo medio: cada paciente recibe siempre la misma. Con una basta." },
  "Tirar o": { es: "Quitar el" },
  "A IA deixa de enviar este arquivo. Para voltar, é preciso subir de novo.": { es: "La IA deja de enviar este archivo. Para volver, hay que subirlo de nuevo." },
  "Apagar mídia": { es: "Borrar multimedia" },
  "Editar mídia": { es: "Editar multimedia" },
  "Biblioteca de mídias": { es: "Biblioteca multimedia" },
  "Suba uma vez e o agente e os follow-ups reutilizam. Trocar o arquivo não mexe em nenhuma automação.": { es: "Súbelo una vez y el agente y los seguimientos lo reutilizan. Cambiar el archivo no toca ninguna automatización." },
  "Imagens e vídeos que o agente e os follow-ups podem enviar, com o termo de uso de imagem.": { es: "Imágenes y videos que el agente y los seguimientos pueden enviar, con la autorización de uso de imagen." },
  "Para voltar a usar, registre um termo novo, assinado depois da revogação.": { es: "Para volver a usar, registra una autorización nueva, firmada después de la revocación." },
  "A mídia mudou enquanto você removia. Tente de novo.": { es: "La multimedia cambió mientras la quitabas. Inténtalo de nuevo." },
  "Erro ao ler a biblioteca de mídias.": { es: "Error al leer la biblioteca multimedia." },
  "Erro ao salvar a mídia.": { es: "Error al guardar la multimedia." },
  "Mídia não encontrada.": { es: "Multimedia no encontrada." },
  "Erro ao apagar a mídia.": { es: "Error al borrar la multimedia." },
  "Erro ao remover o arquivo.": { es: "Error al quitar el archivo." },
  "A mídia mudou enquanto você enviava. Tente de novo.": { es: "La multimedia cambió mientras la subías. Inténtalo de nuevo." },
  "Variante desconhecida.": { es: "Variante desconocida." },
  "Use imagem JPG, PNG ou WEBP, ou vídeo MP4.": { es: "Usa imagen JPG, PNG o WEBP, o video MP4." },
  "Nova resposta": { es: "Nueva respuesta" },
  "Editar resposta": { es: "Editar respuesta" },
  "Excluir resposta": { es: "Eliminar respuesta" },
  "Excluir esta resposta?": { es: "¿Eliminar esta respuesta?" },
  "Resposta excluída.": { es: "Respuesta eliminada." },
  "Resposta atualizada.": { es: "Respuesta actualizada." },
  "Resposta criada.": { es: "Respuesta creada." },
  "Criar resposta": { es: "Crear respuesta" },
  "Buscar por título ou texto…": { es: "Buscar por título o texto…" },
  "Buscar respostas": { es: "Buscar respuestas" },
  "Outras": { es: "Otras" },
  "Textos prontos para responder mais rápido; pessoais ou compartilhados com a equipe.": { es: "Textos listos para responder más rápido; personales o compartidos con el equipo." },
  "Para agrupar na lista, comece pelo assunto: ATENDIMENTO · Saudação.": { es: "Para agrupar en la lista, empiece por el asunto: ATENCIÓN · Saludo." },
  "Em Conversas, digite / e o atalho para achar esta resposta (ex.: /oi).": { es: "En Conversaciones, escriba / y el atajo para encontrar esta respuesta (ej.: /hola)." },
  "Não foi possível carregar as respostas.": { es: "No se pudieron cargar las respuestas." },
  "Nenhuma resposta rápida ainda": { es: "Ninguna respuesta rápida todavía" },
  "Salve aqui os textos que a equipe manda todo dia. Em Conversas, digite / para usar.": { es: "Guarde aquí los textos que el equipo envía todos los días. En Conversaciones, escriba / para usarlos." },
  "Primeiro nome": { es: "Primer nombre" },
  "Todos os pacientes e contatos da clínica, num lugar só.": { es: "Todos los pacientes y contactos de la clínica, en un solo lugar." },
  "Todas as etiquetas": { es: "Todas las etiquetas" },
  "Etiquetas": { es: "Etiquetas" },
  "Assistente de IA:": { es: "Asistente de IA:" },
  "com retorno agendado": { es: "con regreso agendado" },
  "críticos": { es: "críticos" },
  "Ver todas": { es: "Ver todas" },
  "Mostrar menos": { es: "Mostrar menos" },
  "Não foi possível carregar o radar.": { es: "No se pudo cargar el radar." },
  "Conversas abertas que esfriaram e precisam de você. Se o assistente já marcou um retorno, ela aparece como “retorno agendado”; sem próximo passo, há risco de perder o paciente.": { es: "Conversaciones abiertas que se enfriaron y necesitan de usted. Si el asistente ya agendó un regreso, aparece como “regreso agendado”; sin próximo paso, hay riesgo de perder al paciente." },
  "Desconectar a agenda do Google? O que for marcado aqui deixa de ir para lá.": { es: "¿Desconectar la agenda de Google? Lo que se agende aquí dejará de ir allá." },
  "Não foi possível desconectar. Tente de novo.": { es: "No se pudo desconectar. Inténtelo de nuevo." },
  "As etapas por onde cada paciente passa até fechar. Abra um funil para ver o quadro.": { es: "Las etapas por las que pasa cada paciente hasta cerrar. Abra un embudo para ver el tablero." },
  "Não foi possível carregar os funis. Recarregue a página.": { es: "No se pudieron cargar los embudos. Recargue la página." },
  "Escolher a planilha (.csv)": { es: "Elegir la planilla (.csv)" },
  "Uma planilha salva como .csv (no Excel ou Google Planilhas: Salvar como → CSV), com uma linha por pessoa. Cada uma entra na primeira etapa aberta do funil escolhido.": { es: "Una planilla guardada como .csv (en Excel o Google Sheets: Guardar como → CSV), con una fila por persona. Cada una entra en la primera etapa abierta del embudo elegido." },
  "Com todas": { es: "Con todas" },
  "Com qualquer uma": { es: "Con cualquiera" },
  "Etiqueta…": { es: "Etiqueta…" },
  "nova etiqueta": { es: "nueva etiqueta" },
  "Nenhum negócio com esses filtros.": { es: "Ningún negocio con esos filtros." },
  "Não consegui carregar este funil.": { es: "No pude cargar este embudo." },
  "Não foi possível carregar o quadro.": { es: "No se pudo cargar el tablero." },
  "Este funil ainda não tem etapas.": { es: "Este embudo todavía no tiene etapas." },
  "Criar etapas": { es: "Crear etapas" },
  "Peça a quem gerencia os funis para criar as etapas.": { es: "Pide a quien gestiona los embudos que cree las etapas." },
  "Importar planilha (.csv)": { es: "Importar planilla (.csv)" },
  "Não foi possível carregar os produtos. Recarregue a página.": { es: "No se pudieron cargar los productos. Recargue la página." },
  "Nenhum produto com essa busca.": { es: "Ningún producto con esa búsqueda." },
  "Desativar este produto? O assistente de IA deixa de oferecê-lo.": { es: "¿Desactivar este producto? El asistente de IA dejará de ofrecerlo." },
  "Procedimentos, produtos e preços da clínica. É daqui que o assistente de IA tira o preço quando alguém pergunta.": { es: "Procedimientos, productos y precios de la clínica. De aquí saca el asistente de IA el precio cuando alguien pregunta." },
  "Enquanto o catálogo estiver vazio, o assistente responde que não encontrou o item — mesmo que a clínica tenha.": { es: "Mientras el catálogo esté vacío, el asistente responde que no encontró el ítem, aunque la clínica lo tenga." },
  "Ritmo de envio": { es: "Ritmo de envío" },
  "fora da lista": { es: "fuera de la lista" },
  "Contatos novos": { es: "Contactos nuevos" },
  "Retorno do anúncio (ROAS)": { es: "Retorno del anuncio (ROAS)" },
  "sem desfecho marcado": { es: "sin desenlace marcado" },
  "A conexão do Meta não alcança nenhuma conta de anúncios.": { es: "La conexión de Meta no alcanza ninguna cuenta de anuncios." },
  "Separar por": { es: "Separar por" },
  "Não separar": { es: "No separar" },
  "Campo do negócio": { es: "Campo del negocio" },
  "Resultado separado": { es: "Resultado separado" },
  "Não foi possível carregar as chaves agora. Recarregue a página antes de cadastrar outra.": { es: "No se pudieron cargar las claves ahora. Recargue la página antes de registrar otra." },
  "Não foi possível carregar os agentes. Recarregue a página.": { es: "No se pudieron cargar los agentes. Recargue la página." },
  "Não foi possível carregar os follow-ups. Recarregue a página.": { es: "No se pudieron cargar los seguimientos. Recargue la página." },
  "Não foi possível carregar os roteadores. Recarregue a página.": { es: "No se pudieron cargar los enrutadores. Recargue la página." },
  "Não foi possível carregar o material. Recarregue a página.": { es: "No se pudo cargar el material. Recargue la página." },
  "Não foi possível carregar as habilidades. Recarregue a página.": { es: "No se pudieron cargar las habilidades. Recargue la página." },
  "Não foi possível carregar a memória da IA. Recarregue a página.": { es: "No se pudo cargar la memoria de la IA. Recargue la página." },
  "Mensagens automáticas para retomar a conversa — depois de um silêncio, de uma mudança de etapa, de um aviso de outro sistema ou de uma resposta do contato.": { es: "Mensajes automáticos para retomar la conversación — después de un silencio, de un cambio de etapa, de un aviso de otro sistema o de una respuesta del contacto." },
  "Agentes de IA": { es: "Agentes de IA" },
  "Quem responde os pacientes no WhatsApp e no Instagram, e como cada um se comporta.": { es: "Quién responde a los pacientes en WhatsApp e Instagram, y cómo se comporta cada uno." },
  "Nenhum agente criado ainda": { es: "Ningún agente creado todavía" },
  "Crie um agente para responder as conversas no WhatsApp com IA. Você define as instruções, o que ele pode fazer e quando ele responde.": { es: "Cree un agente para responder las conversaciones en WhatsApp con IA. Usted define las instrucciones, lo que puede hacer y cuándo responde." },
  "Nenhum agente com esses filtros.": { es: "Ningún agente con esos filtros." },
  "Buscar agentes": { es: "Buscar agentes" },
  "Renomear agente": { es: "Renombrar agente" },
  "Habilidades": { es: "Habilidades" },
  "Habilidade": { es: "Habilidad" },
  "Habilidades da IA": { es: "Habilidades de la IA" },
  "Enviar habilidade (.zip)": { es: "Enviar habilidad (.zip)" },
  "Habilidades prontas, mantidas pela plataforma, para instalar com um clique.": { es: "Habilidades listas, mantenidas por la plataforma, para instalar con un clic." },
  "Nenhuma habilidade nova no catálogo — você já instalou tudo que a plataforma oferece hoje.": { es: "Ninguna habilidad nueva en el catálogo — ya instaló todo lo que la plataforma ofrece hoy." },
  "Nenhuma habilidade instalada ainda. Instale uma pronta do catálogo abaixo ou envie a sua em \"Enviar habilidade (.zip)\".": { es: "Ninguna habilidad instalada todavía. Instale una lista del catálogo abajo o envíe la suya en \"Enviar habilidad (.zip)\"." },
  "Quando a IA trava em algo que só uma pessoa resolve, ela abre um caso aqui.": { es: "Cuando la IA se traba en algo que solo una persona resuelve, abre un caso aquí." },
  "Próximos passos que o assistente sugeriu e esperam sua decisão.": { es: "Próximos pasos que el asistente sugirió y esperan su decisión." },
  "Quanto gastou por dia (US$)": { es: "Cuánto gastó por día (US$)" },
  "Volume de texto": { es: "Volumen de texto" },
  "Passou para uma pessoa": { es: "Pasó a una persona" },
  "Respondeu em": { es: "Respondió en" },
  "Não foi possível carregar os casos.": { es: "No se pudieron cargar los casos." },
  "Não foi possível carregar as propostas.": { es: "No se pudieron cargar las propuestas." },
  "Não foi possível carregar.": { es: "No se pudo cargar." },
  "Não foi possível carregar a configuração. Recarregue a página antes de mudar algo.": { es: "No se pudo cargar la configuración. Recargue la página antes de cambiar algo." },
  "Não foi possível carregar a marca. Recarregue a página antes de mudar algo.": { es: "No se pudo cargar la marca. Recargue la página antes de cambiar algo." },
  "Não foi possível carregar os dados da organização. Recarregue a página.": { es: "No se pudieron cargar los datos de la organización. Recargue la página." },
  "Dados da clínica, por quanto tempo guardamos arquivos e o responsável pela privacidade (LGPD). Só administradores.": { es: "Datos de la clínica, cuánto tiempo guardamos archivos y el responsable de privacidad. Solo administradores." },
  "Não foi possível carregar o histórico. Tente de novo.": { es: "No se pudo cargar el historial. Inténtelo de nuevo." },
  "Nenhuma alteração no período.": { es: "Ningún cambio en el período." },
  "Suporte": { es: "Soporte" },
  "Integração": { es: "Integración" },
  "Não foi possível carregar as chaves. Recarregue a página.": { es: "No se pudieron cargar las claves. Recargue la página." },
  "Histórico de alterações": { es: "Historial de cambios" },
  "Tudo o que foi criado, alterado ou apagado na clínica, e por quem. Visível para gestores e administradores.": { es: "Todo lo que se creó, cambió o borró en la clínica, y por quién. Visible para gerentes y administradores." },
  "Chaves de integração": { es: "Claves de integración" },
  "Chaves temporárias da IA": { es: "Claves temporales de la IA" },
  "Cada atendimento da IA cria uma chave de 5 minutos que se desliga sozinha. Elas ficam guardadas para a auditoria.": { es: "Cada atención de la IA crea una clave de 5 minutos que se desactiva sola. Se guardan para la auditoría." },
  "Chaves para outros sistemas acessarem o CRM. A chave aparece": { es: "Claves para que otros sistemas accedan al CRM. La clave aparece" },
  "Plano e cobrança": { es: "Plan y cobro" },
  "Em breve": { es: "Pronto" },
  "A cobrança pelo sistema chega em breve.": { es: "El cobro por el sistema llega pronto." },
  "Cole até 20 e-mails (um por linha) e escolha o papel de todos.": { es: "Pegue hasta 20 correos (uno por línea) y elija el rol de todos." },
  "Quem trabalha no sistema, o papel de cada um e como os atendimentos são divididos.": { es: "Quién trabaja en el sistema, el rol de cada uno y cómo se dividen las atenciones." },
  "Seus dados pessoais. Em breve você poderá trocar o e-mail.": { es: "Sus datos personales. Pronto podrá cambiar el correo." },
  "Pedidos de pacientes sobre os próprios dados (LGPD): cópia, correção ou apagamento. Só administradores.": { es: "Pedidos de pacientes sobre sus propios datos: copia, corrección o borrado. Solo administradores." },
  "dados pessoais mascarados": { es: "datos personales enmascarados" },
  ", nomes, campos extras e motivos de perda": { es: ", nombres, campos extra y motivos de pérdida" },
  // Busca dentro do seletor de etiquetas do Inbox (porte do upstream #2701).
  "Buscar etiqueta": { es: "Buscar etiquetas" },
  "Nenhuma etiqueta com esse texto": { es: "Ninguna etiqueta con ese texto" },
  // Destino opcional da ação add_tag, no editor de automações (porte do upstream #2701).
  "Destino da etiqueta": { es: "Destino de la etiqueta" },
  "Card (comportamento atual)": { es: "Card (comportamiento actual)" },
  "Contato do lead": { es: "Contacto del lead" },
  "Sem contato vinculado, a etiqueta não é aplicada.": {
    es: "Sin contacto vinculado, la etiqueta no se aplica.",
  },
  // ─── Conversa em PDF (porte do DeskcommCRM #2229) ───
  "Localização": { es: "Ubicación" },
  "Contato compartilhado": { es: "Contacto compartido" },
  "Reação": { es: "Reacción" },
  "Assistente virtual (IA)": { es: "Asistente virtual (IA)" },
  "Mensagem automática": { es: "Mensaje automático" },
  "Equipe (pelo celular)": { es: "Equipo (desde el móvil)" },
  "equipe": { es: "equipo" },
  "Mensagem apagada pelo autor.": { es: "Mensaje eliminado por el autor." },
  "[texto cortado: a mensagem passa do limite por mensagem deste documento]": { es: "[texto cortado: el mensaje supera el límite por mensaje de este documento]" },
  "(editada)": { es: "(editada)" },
  "Transcrição automática (pode conter erros)": { es: "Transcripción automática (puede contener errores)" },
  "não enviada: o envio falhou": { es: "no enviada: el envío falló" },
  "envio não confirmado": { es: "envío no confirmado" },
  "Histórico da conversa": { es: "Historial de la conversación" },
  "{inicio} a {fim}": { es: "{inicio} a {fim}" },
  "Exportado por": { es: "Exportado por" },
  "{quem} em {quando}": { es: "{quem} el {quando}" },
  "Este documento contém dados pessoais e pode conter dados de saúde. Guarde e compartilhe só com quem precisa, conforme a LGPD. Emojis e símbolos fora do alfabeto não aparecem; imagens, áudios e arquivos são citados pelo tipo e pelo nome, sem o conteúdo.": { es: "Este documento contiene datos personales y puede contener datos de salud. Guárdelo y compártalo solo con quien lo necesita, conforme a la LGPD. Los emojis y símbolos fuera del alfabeto no aparecen; las imágenes, audios y archivos se citan por tipo y nombre, sin el contenido." },
  "Atenção: esta conversa é maior que o limite de um arquivo. Só as {n} mensagens mais recentes estão neste documento.": { es: "Atención: esta conversación supera el límite de un archivo. Solo los {n} mensajes más recientes están en este documento." },
  "recebida": { es: "recibida" },
  "enviada": { es: "enviada" },
  "página {atual} de {total}": { es: "página {atual} de {total}" },
  "Não foi possível gerar o PDF desta conversa.": { es: "No se pudo generar el PDF de esta conversación." },
  "O acompanhamento do suporte não exporta conversas.": { es: "El acompañamiento de soporte no exporta conversaciones." },
  "Formato não suportado: use ?formato=pdf.": { es: "Formato no admitido: use ?formato=pdf." },
  "Muitas exportações seguidas. Tente em um minuto.": { es: "Demasiadas exportaciones seguidas. Inténtelo en un minuto." },
  "Erro ao ler a conversa.": { es: "Error al leer la conversación." },
  "Erro ao ler o contato.": { es: "Error al leer el contacto." },
  "Erro ao ler as mensagens.": { es: "Error al leer los mensajes." },
  "Outra exportação está em andamento. Tente de novo em instantes.": { es: "Hay otra exportación en curso. Inténtelo de nuevo en unos instantes." },
  "A conversa é maior que o limite de um arquivo. O PDF traz só as mensagens mais recentes.": { es: "La conversación supera el límite de un archivo. El PDF trae solo los mensajes más recientes." },
  "PDF da conversa baixado.": { es: "PDF de la conversación descargado." },
  "Gerando o PDF da conversa...": { es: "Generando el PDF de la conversación..." },
  "Baixar a conversa em PDF": { es: "Descargar la conversación en PDF" },
  // Tarefas no card do negócio e selo no quadro (porte do upstream #2760).
  "aberta": { es: "abierta" },
  "abertas": { es: "abiertas" },
  "atrasada": { es: "atrasada" },
  "atrasadas": { es: "atrasadas" },
  "tarefa aberta": { es: "tarea abierta" },
  "tarefas abertas": { es: "tareas abiertas" },
  "Nenhuma tarefa neste negócio. Anote o próximo passo combinado, com prazo e responsável.": {
    es: "Ninguna tarea en este negocio. Anota el próximo paso acordado, con plazo y responsable.",
  },
  // Visão Calendário do funil, ao lado do quadro (porte do upstream #2790).
  "Quadro": { es: "Tablero" },
  "Semana": { es: "Semana" },
  "Semana anterior": { es: "Semana anterior" },
  "Próxima semana": { es: "Próxima semana" },
  "Campo de data": { es: "Campo de fecha" },
  "Campo de data final": { es: "Campo de fecha final" },
  "Sem intervalo": { es: "Sin intervalo" },
  "Nenhum negócio com este campo de data.": { es: "Ningún negocio con este campo de fecha." },
  "Nenhum negócio com este campo de data neste período.": { es: "Ningún negocio con este campo de fecha en este período." },
  "sem data neste campo": { es: "sin fecha en este campo" },
  "Negócios sem data neste campo": { es: "Negocios sin fecha en este campo" },
  "negócios em": { es: "negocios el" },
  "ver todos": { es: "ver todos" },
  "Mostrando": { es: "Mostrando" },
  "Use a busca ou os filtros do funil para achar os demais.": { es: "Use la búsqueda o los filtros del embudo para encontrar los demás." },
  // A cor da etapa do funil (lib/kanban/cor-da-etapa.ts) — o nome diz o papel
  // que o tom costuma ter no quadro.
  "Cor da etapa": { es: "Color de la etapa" },
  "Cor da nova etapa": { es: "Color de la nueva etapa" },
  "Azul (entrada)": { es: "Azul (entrada)" },
  "Roxo (em conversa)": { es: "Morado (en conversación)" },
  "Âmbar (esperando)": { es: "Ámbar (esperando)" },
  Rosa: { es: "Rosa" },
  Laranja: { es: "Naranja" },
  "Verde (ganho)": { es: "Verde (ganado)" },
  "Verde-água (acompanhamento)": { es: "Verde agua (seguimiento)" },
  "Cinza (perdido)": { es: "Gris (perdido)" },
  // A cor do FUNIL (migration 0371, lib/pipelines/cor-do-funil.ts): os mesmos tons
  // da etapa, com o nome sem o papel. Só "Verde" faltava; os outros já existem.
  "Cor do funil": { es: "Color del embudo" },
  "Cor do funil atualizada.": { es: "Color del embudo actualizado." },
  Verde: { es: "Verde" },
  // Ocultar um contato do Inbox (migration 0372): components/inbox/OcultarDoInbox.tsx,
  // a aba "Ocultos", o lote e as rotas app/api/v1/{contacts,conversations}/[id]/ocultar.
  "Ocultar das Conversas": { es: "Ocultar de Conversaciones" },
  "Oculto das Conversas": { es: "Oculto de Conversaciones" },
  Ocultos: { es: "Ocultos" },
  "Mostrar nas Conversas": { es: "Mostrar en Conversaciones" },
  "Contato ocultado das Conversas": { es: "Contacto ocultado de Conversaciones" },
  "O contato voltou às Conversas": { es: "El contacto volvió a Conversaciones" },
  ocultadas: { es: "ocultadas" },
  "Nenhum contato oculto": { es: "Ningún contacto oculto" },
  "Quem a equipe tirar das Conversas aparece aqui. As mensagens dessas pessoas continuam guardadas, e um gerente pode trazê-las de volta.": {
    es: "Quien el equipo saque de Conversaciones aparece aquí. Los mensajes de esas personas siguen guardados, y un gerente puede traerlas de vuelta.",
  },
  "As conversas desta pessoa saem da lista de Conversas, das contagens e do Início. O automático não responde, nenhuma mensagem automática sai e ela não vira negócio novo no funil.": {
    es: "Las conversaciones de esta persona salen de la lista de Conversaciones, de los conteos y del Inicio. El automático no responde, no sale ningún mensaje automático y no se convierte en un negocio nuevo en el embudo.",
  },
  "Nada é apagado: as mensagens continuam guardadas. Um gestor pode trazê-la de volta em Conversas › Mais › Ocultos.": {
    es: "No se borra nada: los mensajes siguen guardados. Un gestor puede traerla de vuelta en Conversaciones › Más › Ocultos.",
  },
  "Ocultar o contato da conversa selecionada?": {
    es: "¿Ocultar el contacto de la conversación seleccionada?",
  },
  "Ocultar os contatos de": { es: "¿Ocultar los contactos de" },
  "As conversas dessas pessoas saem da lista de Conversas, das contagens e do Início. O automático não responde e nenhuma mensagem automática sai. Nada é apagado: as mensagens continuam guardadas, e um gestor pode trazê-las de volta em Conversas › Mais › Ocultos.": {
    es: "Las conversaciones de esas personas salen de la lista de Conversaciones, de los conteos y del Inicio. El automático no responde y no sale ningún mensaje automático. No se borra nada: los mensajes siguen guardados, y un gestor puede traerlas de vuelta en Conversaciones › Más › Ocultos.",
  },
  "Conversa inválida.": { es: "Conversación inválida." },
  "Não foi possível mudar o contato nas Conversas.": { es: "No fue posible cambiar el contacto en Conversaciones." },
  "Conversa de grupo não tem contato para ocultar.": { es: "Una conversación de grupo no tiene contacto para ocultar." },
  "Contato oculto das Conversas: mensagem automática não sai para ele.": {
    es: "Contacto oculto de Conversaciones: no se le envían mensajes automáticos.",
  },
  // Contato "sempre atendimento humano" (migration 0366).
  "Sempre atendimento humano": { es: "Siempre atención humana" },
  "Tirar sempre humano": { es: "Quitar siempre humano" },
  "Tirar a marca de sempre atendimento humano?": { es: "¿Quitar la marca de siempre atención humana?" },
  "Marcar como sempre atendimento humano?": { es: "¿Marcar como siempre atención humana?" },
  "A IA continua parada neste contato até alguém clicar em Devolver ao automático na conversa. A mudança fica registrada no seu nome.": { es: "La IA sigue detenida en este contacto hasta que alguien haga clic en Devolver al automático en la conversación. El cambio queda registrado a tu nombre." },
  "A IA para agora e nunca mais responde este contato, nem por follow-up. Só a equipe atende, e os lembretes de consulta continuam saindo. Devolver ao automático não desfaz a marca. A mudança fica registrada no seu nome.": { es: "La IA se detiene ahora y nunca más responde a este contacto, ni por seguimiento. Solo el equipo atiende, y los recordatorios de cita siguen saliendo. Devolver al automático no deshace la marca. El cambio queda registrado a tu nombre." },
  "Tirar a marca": { es: "Quitar la marca" },
  "Marcar como sempre humano": { es: "Marcar como siempre humano" },
  "O contato está marcado como sempre atendimento humano: a IA não escreve para ele.": { es: "El contacto está marcado como siempre atención humana: la IA no le escribe." },
  // Renomear que junta etiquetas (porte do upstream #2817, issue #2801).
  "Etiqueta juntada em": { es: "Etiqueta unificada en" },
  "as duas etiquetas viraram uma só.": { es: "las dos etiquetas se unificaron en una sola." },
  "Este nome já existe no vocabulário. Confirmar vai juntar as duas etiquetas numa só.": { es: "Este nombre ya existe en el vocabulario. Confirmar unificará las dos etiquetas en una sola." },
  "Não foi possível alterar o atendimento do contato.": { es: "No fue posible cambiar la atención del contacto." },
  "Este contato está marcado como sempre atendimento humano. Tire a marca na ficha do contato antes de devolver ao automático.": { es: "Este contacto está marcado como siempre atención humana. Quita la marca en la ficha del contacto antes de devolver al automático." },
  "Não foi possível conferir o contato agora. Tente de novo.": { es: "No fue posible verificar el contacto ahora. Intenta de nuevo." },
  // Inbox — aparência da conversa, faixas de ações recolhíveis e topo da lista
  "Aparência da conversa": { es: "Apariencia de la conversación" },
  "Só para você, em qualquer computador em que entrar.": { es: "Solo para ti, en cualquier computadora en la que entres." },
  Fundo: { es: "Fondo" },
  "Suas mensagens": { es: "Tus mensajes" },
  "Mensagens do cliente": { es: "Mensajes del cliente" },
  "Não foi possível salvar a aparência. Tente de novo.": { es: "No fue posible guardar la apariencia. Intenta de nuevo." },
  Liso: { es: "Liso" },
  Pontilhado: { es: "Punteado" },
  "Tom suave": { es: "Tono suave" },
  "Verde claro": { es: "Verde claro" },
  Grafite: { es: "Grafito" },
  Branco: { es: "Blanco" },
  Creme: { es: "Crema" },
  "Ações da conversa": { es: "Acciones de la conversación" },
  "Conversa fechada.": { es: "Conversación cerrada." },
  "Reabrir e responder": { es: "Reabrir y responder" },
  "Reabrindo...": { es: "Reabriendo..." },
  "Assistência do agente e nota interna": { es: "Asistencia del agente y nota interna" },
  "Opções de resposta": { es: "Opciones de respuesta" },
  "Nome, telefone ou última msg.": { es: "Nombre, teléfono o último msj." },
  "Suas organizações": { es: "Tus organizaciones" },
  // Portes 23/10, grupo A (PR #3043): recolher o painel do contato no Inbox.
  "Recolher painel do contato": { es: "Contraer panel del contacto" },
  "Expandir painel do contato": { es: "Expandir panel del contacto" },
  // Portes 23/10, grupo A (PR #3191): nota de voz do iPhone e áudio convertido para tocar.
  "Campo 'nota_de_voz' inválido.": { es: "Campo 'nota_de_voz' inválido." },
  "Formato não suportado: use ?formato=aac.": { es: "Formato no admitido: use ?formato=aac." },
  "Muitas conversões de áudio seguidas. Tente em um minuto.": {
    es: "Demasiadas conversiones de audio seguidas. Inténtalo en un minuto.",
  },
  "Muitos áudios sendo preparados agora. Tente em alguns segundos.": {
    es: "Se están preparando muchos audios ahora. Inténtalo en unos segundos.",
  },
  "Formato de áudio não suportado.": { es: "Formato de audio no admitido." },
  "Não foi possível preparar o áudio para este aparelho.": {
    es: "No fue posible preparar el audio para este dispositivo.",
  },
  // Portes 23/10, grupo C (PR #3261): a ordem das respostas rápidas por arrastar e soltar.
  "Arrastar para reordenar": { es: "Arrastrar para reordenar" },
  "Vizinho que não pertence a esta organização.": { es: "Vecino que no pertenece a esta organización." },
  "Você não pode reordenar esta resposta rápida.": { es: "No puedes reordenar esta respuesta rápida." },
  "Não foi possível reordenar a lista inteira. Recarregue a página.": {
    es: "No fue posible reordenar la lista completa. Recarga la página.",
  },
  // Portes 23/10, grupo B (PR #3192): reenviar a mensagem que falhou, pela própria conversa.
  "Não foi possível enviar esta mensagem.": { es: "No se pudo enviar este mensaje." },
  "A mensagem não saiu de novo.": { es: "El mensaje no salió de nuevo." },
  "Aguardando conexão": { es: "Esperando conexión" },
  "Não enviada: sem conexão": { es: "No enviado: sin conexión" },
  "Não enviada": { es: "No enviada" },
  "Voltar para a lista": { es: "Volver a la lista" },
  "Carregando conversa": { es: "Cargando conversación" },
  "Enviar esta mensagem de novo?": { es: "¿Enviar este mensaje de nuevo?" },
  "Pode ser que esta mensagem já tenha chegado. Confira no WhatsApp do cliente antes de enviar de novo.": {
    es: "Puede que este mensaje ya haya llegado. Verifica en el WhatsApp del cliente antes de enviarlo de nuevo.",
  },
  "Enviar de novo": { es: "Enviar de nuevo" },
  "O WhatsApp não confirmou o envio a tempo. Pode ser que a mensagem tenha chegado.": {
    es: "WhatsApp no confirmó el envío a tiempo. Puede que el mensaje haya llegado.",
  },
  "O WhatsApp devolveu um erro para esta mensagem depois de aceitá-la. Pode ser que ela tenha chegado; confira na conversa antes de reenviar.": {
    es: "WhatsApp devolvió un error para este mensaje después de aceptarlo. Puede que haya llegado; revisa la conversación antes de reenviarlo.",
  },
  "Este número não tem WhatsApp.": { es: "Este número no tiene WhatsApp." },
  "A janela de 24 horas fechou. Envie um modelo aprovado ou aguarde o cliente escrever.": {
    es: "La ventana de 24 horas se cerró. Envía una plantilla aprobada o espera a que el cliente escriba.",
  },
  "Esta mensagem não pode ser reenviada.": { es: "Este mensaje no se puede volver a enviar." },
  "Confirme antes de enviar de novo.": { es: "Confirma antes de enviar de nuevo." },
  "Esta mensagem já está sendo reenviada.": { es: "Este mensaje ya se está volviendo a enviar." },
  "Muitas tentativas seguidas. Tente em um minuto.": { es: "Demasiados intentos seguidos. Intenta en un minuto." },
  "Mensagem não encontrada.": { es: "Mensaje no encontrado." },
  "A credencial desta conexão não pôde ser lida nesta instalação. Reconecte em Configurações › Conexões: a mensagem sai sozinha quando ela voltar.": {
    es: "La credencial de esta conexión no se pudo leer en esta instalación. Vuelve a conectar en Configuración › Conexiones: el mensaje sale solo cuando vuelva.",
  },
  // O marcador `[tipo]` na bolha e na lista (lib/messaging/marcador-de-tipo.ts,
  // migration 0450): a mensagem que chegou sem conteúdo e os tipos que o CRM não mostra.
  "Mensagem que não chegou ao CRM": { es: "Mensaje que no llegó al CRM" },
  "Mensagem do histórico que não chegou ao CRM": { es: "Mensaje del historial que no llegó al CRM" },
  "Mensagem editada pelo contato": { es: "Mensaje editado por el contacto" },
  "Resposta a botão ou lista": { es: "Respuesta a botón o lista" },
  "Resposta a botão": { es: "Respuesta a botón" },
  "Pedido pelo catálogo": { es: "Pedido por el catálogo" },
  "Mensagem de um tipo que o CRM não mostra": { es: "Mensaje de un tipo que el CRM no muestra" },
  "O WhatsApp oficial não entregou o conteúdo desta mensagem ao CRM. Leia no WhatsApp Business do celular ou peça para a pessoa reenviar.": {
    es: "El WhatsApp oficial no entregó el contenido de este mensaje al CRM. Léelo en el WhatsApp Business del celular o pide a la persona que lo reenvíe.",
  },
  "Recebendo a mensagem do WhatsApp…": { es: "Recibiendo el mensaje de WhatsApp…" },
  // Portes 23/10, grupo B (PR #3279): a bolha apagada diz quem apagou.
  "Esta mensagem foi apagada pelo contato": { es: "Este mensaje fue eliminado por el contacto" },
  "Esta mensagem foi apagada pelo atendente": { es: "Este mensaje fue eliminado por el agente" },
  // Editar e apagar a mensagem enviada (porte de DeskcommCRM #1626).
  "Opções da mensagem": { es: "Opciones del mensaje" },
  "Editar mensagem": { es: "Editar mensaje" },
  "Apagar para todos": { es: "Eliminar para todos" },
  "Apagar esta mensagem para todos?": { es: "¿Eliminar este mensaje para todos?" },
  "O WhatsApp tira a mensagem também do celular do cliente. Aqui no CRM ela fica marcada como apagada.": {
    es: "WhatsApp quita el mensaje también del celular del cliente. Aquí en el CRM queda marcado como eliminado.",
  },
  "Mensagem editada": { es: "Mensaje editado" },
  "Mensagem apagada para todos": { es: "Mensaje eliminado para todos" },
  "Esta mensagem não pode ser alterada.": { es: "Este mensaje no se puede modificar." },
  "O prazo para editar esta mensagem terminou.": { es: "Terminó el plazo para editar este mensaje." },
  "Este canal não permite alterar mensagens.": { es: "Este canal no permite modificar mensajes." },
  "WhatsApp indisponível no momento.": { es: "WhatsApp no está disponible en este momento." },
  "Contato sem WhatsApp válido.": { es: "Contacto sin WhatsApp válido." },
  "O WhatsApp recusou a alteração da mensagem.": { es: "WhatsApp rechazó la modificación del mensaje." },
  "O WhatsApp alterou a mensagem, mas o CRM não conseguiu atualizar o histórico.": {
    es: "WhatsApp modificó el mensaje, pero el CRM no pudo actualizar el historial.",
  },
  // Portes 23/10, grupo B (PR #2841): encaminhar mensagem para outra conversa.
  Encaminhar: { es: "Reenviar" },
  "{n} não lidas": { es: "{n} no leídas" },
  "1 não lida": { es: "1 no leída" },
  "Sua mensagem": { es: "Tu mensaje" },
  "Situação da conversa": { es: "Situación de la conversación" },
  "Nenhuma resposta rápida. Crie em Atendimento e vendas › Respostas rápidas.": { es: "Ninguna respuesta rápida. Crea una en Atención y ventas › Respuestas rápidas." },
  "Campo {n} do texto": { es: "Campo {n} del texto" },
  "campo {n}": { es: "campo {n}" },
  "1 conversa com novidade": { es: "1 conversación con novedad" },
  "{n} conversas com novidade": { es: "{n} conversaciones con novedad" },
  "Sem conexão. As conversas voltam a atualizar quando a conexão voltar.": {
    es: "Sin conexión. Las conversaciones vuelven a actualizarse cuando vuelva la conexión.",
  },
  "Seu acesso é só de leitura: você acompanha as conversas, mas não responde.": {
    es: "Tu acceso es solo de lectura: acompañas las conversaciones, pero no respondes.",
  },
  "Áudio não enviado.": { es: "Audio no enviado." },
  "Descartar áudio": { es: "Descartar audio" },
  "Enviando áudio…": { es: "Enviando audio…" },
  "Cancelar esta mensagem agendada?": { es: "¿Cancelar este mensaje programado?" },
  "Cancelar envio": { es: "Cancelar envío" },
  "Encaminhando…": { es: "Reenviando…" },
  "Encaminhar para {nome}": { es: "Reenviar a {nome}" },
  "Encaminhar mensagem": { es: "Reenviar mensaje" },
  "Escolha a conversa que vai receber esta mensagem.": { es: "Elige la conversación que recibirá este mensaje." },
  "Buscar conversa": { es: "Buscar conversación" },
  "Mensagem encaminhada.": { es: "Mensaje reenviado." },
  // A rota responde 201 mesmo quando o envio falhou (`status: "failed"`): o
  // toast precisa dizer isso, com o motivo que o envio gravou.
  "Não foi possível encaminhar: {motivo}": { es: "No se pudo reenviar: {motivo}" },
  "Escolha uma conversa de destino.": { es: "Elige una conversación de destino." },
  "Escolha uma conversa de destino desta organização.": { es: "Elige una conversación de destino de esta organización." },
  "Esta mensagem foi apagada e não pode ser encaminhada.": { es: "Este mensaje fue eliminado y no se puede reenviar." },
  "A mídia desta mensagem ainda não chegou ao CRM. Tente encaminhar de novo em alguns segundos.": {
    es: "El contenido multimedia de este mensaje aún no llegó al CRM. Intenta reenviarlo de nuevo en unos segundos.",
  },
  "Não consegui preparar a mídia desta mensagem para o encaminhamento. Tente de novo em instantes.": {
    es: "No pude preparar el contenido multimedia de este mensaje para reenviarlo. Inténtalo de nuevo en unos instantes.",
  },
  "Esta mídia não pode ser encaminhada.": { es: "Este contenido multimedia no se puede reenviar." },
  "A mensagem foi para a conversa, mas não saiu: o número está sem conexão.": {
    es: "El mensaje fue a la conversación, pero no salió: el número está sin conexión.",
  },
  "Só é possível encaminhar mensagens de texto ou mídia.": { es: "Solo se pueden reenviar mensajes de texto o multimedia." },
  // Portes 23/10, grupo B (PR #3336): o motivo da falha numa frase só (bolha, reenvio,
  // encaminhamento e modelo). As frases da plataforma oficial e as que o envio grava.
  "A pessoa desligou as mensagens de marketing desta empresa no WhatsApp. Não tente de novo.": {
    es: "La persona desactivó los mensajes de marketing de esta empresa en WhatsApp. No lo intentes de nuevo.",
  },
  "O WhatsApp limitou quantas promoções esta pessoa recebe. Dá para tentar de novo depois de 24 horas.": {
    es: "WhatsApp limitó cuántas promociones recibe esta persona. Se puede intentar de nuevo después de 24 horas.",
  },
  "Não foi possível entregar: o número não tem WhatsApp ou o aplicativo está desatualizado.": {
    es: "No se pudo entregar: el número no tiene WhatsApp o la aplicación está desactualizada.",
  },
  "A pessoa faz parte de um teste do WhatsApp que não recebe esta mensagem. Não foi cobrado.": {
    es: "La persona forma parte de una prueba de WhatsApp que no recibe este mensaje. No se cobró.",
  },
  "O destinatário é o próprio número que envia.": { es: "El destinatario es el mismo número que envía." },
  "Passaram mais de 24 horas da última mensagem do cliente: fora da janela, só modelo aprovado.": {
    es: "Pasaron más de 24 horas desde el último mensaje del cliente: fuera de la ventana, solo plantilla aprobada.",
  },
  "Muitas mensagens seguidas para a mesma pessoa. Espere alguns minutos.": {
    es: "Demasiados mensajes seguidos a la misma persona. Espera unos minutos.",
  },
  "O número atingiu o limite de envio por segundo. Tente de novo em instantes.": {
    es: "El número alcanzó el límite de envío por segundo. Intenta de nuevo en unos instantes.",
  },
  "O modelo foi pausado pela plataforma por baixa qualidade.": { es: "La plataforma pausó la plantilla por baja calidad." },
  "O modelo foi desativado pela plataforma.": { es: "La plataforma desactivó la plantilla." },
  "Os valores enviados não batem com as variáveis do modelo.": {
    es: "Los valores enviados no coinciden con las variables de la plantilla.",
  },
  "O modelo não existe neste número com este idioma.": { es: "La plantilla no existe en este número con este idioma." },
  "O texto do modelo com os valores ficou longo demais.": {
    es: "El texto de la plantilla con los valores quedó demasiado largo.",
  },
  "O conteúdo viola a política de modelos da plataforma.": {
    es: "El contenido viola la política de plantillas de la plataforma.",
  },
  "O formato de um valor não confere com o modelo (por exemplo, falta o link da imagem do cabeçalho).": {
    es: "El formato de un valor no coincide con la plantilla (por ejemplo, falta el enlace de la imagen del encabezado).",
  },
  "O número foi restringido pela plataforma por denúncias de spam.": {
    es: "La plataforma restringió el número por denuncias de spam.",
  },
  "A conta do número está bloqueada na plataforma.": { es: "La cuenta del número está bloqueada en la plataforma." },
  "A conta do número está bloqueada temporariamente por violar as políticas.": {
    es: "La cuenta del número está bloqueada temporalmente por violar las políticas.",
  },
  "Há um problema com o pagamento da conta na plataforma.": { es: "Hay un problema con el pago de la cuenta en la plataforma." },
  "Mensagens de marketing estão desativadas para esta conta na API.": {
    es: "Los mensajes de marketing están desactivados para esta cuenta en la API.",
  },
  "O modelo foi recategorizado pela plataforma.": { es: "La plataforma cambió la categoría de la plantilla." },
  "Faltam valores para as variáveis do modelo. Nada foi enviado.": {
    es: "Faltan valores para las variables de la plantilla. No se envió nada.",
  },
  "O cabeçalho do modelo não confere (tipo de mídia ou link). Nada foi enviado.": {
    es: "El encabezado de la plantilla no coincide (tipo de archivo o enlace). No se envió nada.",
  },
  "O valor de um botão não confere com o modelo. Nada foi enviado.": {
    es: "El valor de un botón no coincide con la plantilla. No se envió nada.",
  },
  "O envio precisa de um modelo aprovado.": { es: "El envío necesita una plantilla aprobada." },
  "Acabou a cota mensal de mensagens do provedor do número. Cadastre um meio de pagamento lá.": {
    es: "Se agotó la cuota mensual de mensajes del proveedor del número. Registra un medio de pago allí.",
  },
  "O modelo não está aprovado na plataforma neste momento.": {
    es: "La plantilla no está aprobada en la plataforma en este momento.",
  },
  "Falta o valor de uma variável do modelo para este contato.": {
    es: "Falta el valor de una variable de la plantilla para este contacto.",
  },
  "Este modelo não está na lista de modelos do número. Sincronize em Configurações › Conexões › API Oficial (Meta) › Templates da Meta.": {
    es: "Esta plantilla no está en la lista de plantillas del número. Sincroniza en Configuración › Conexiones › API Oficial (Meta) › Plantillas de Meta.",
  },
  "O modelo mudou na plataforma depois de configurado. Configure o envio de novo.": {
    es: "La plantilla cambió en la plataforma después de configurarse. Configura el envío de nuevo.",
  },
  "O acesso ao WhatsApp Oficial expirou ou foi revogado. Reconecte o número em Configurações › Conexões.": {
    es: "El acceso al WhatsApp Oficial expiró o fue revocado. Vuelve a conectar el número en Configuración › Conexiones.",
  },
  "Falta permissão para este envio no WhatsApp Oficial. Revise as permissões do número em Configurações › Conexões.": {
    es: "Falta permiso para este envío en el WhatsApp Oficial. Revisa los permisos del número en Configuración › Conexiones.",
  },
  "A conexão com o WhatsApp Oficial atingiu o limite de pedidos por agora. Tente de novo mais tarde.": {
    es: "La conexión con el WhatsApp Oficial alcanzó el límite de solicitudes por ahora. Inténtalo de nuevo más tarde.",
  },
  "Envio automático bloqueado pelo modo de teste do canal.": {
    es: "Envío automático bloqueado por el modo de prueba del canal.",
  },
  "Não foi possível verificar o acesso da IA. Nenhuma mensagem foi enviada.": {
    es: "No fue posible verificar el acceso de la IA. No se envió ningún mensaje.",
  },
  "Não conseguimos montar os valores do modelo para este envio. Nada foi enviado.": {
    es: "No pudimos armar los valores de la plantilla para este envío. No se envió nada.",
  },
  // Portes 23/10, grupo D (PR #3305): o telefone do cadastro manual aceita DDD + número.
  "Telefone (DDD + número)": { es: "Teléfono (código de área + número)" },
  "Telefone deve ter DDD + número (ex.: 11999998888) ou o formato E.164 (+5511999998888)": {
    es: "El teléfono debe tener código de área + número (ej.: 11999998888) o el formato E.164 (+5511999998888)",
  },
  // Portes 23/10, grupo F (PR #3339): gerar códigos de recuperação sem mostrar o código cru do erro.
  "Gerar códigos de recuperação não está disponível nesta instalação.": {
    es: "Generar códigos de recuperación no está disponible en esta instalación.",
  },
  "Ative a verificação em duas etapas antes de gerar os códigos.": {
    es: "Active la verificación en dos pasos antes de generar los códigos.",
  },
  "Não foi possível gerar os códigos. Tente de novo.": { es: "No se pudieron generar los códigos. Intente de nuevo." },
  // Portes 23/10, grupo D (PR #3197): CPF ou e-mail repetido responde 409 contact_exists.
  // Mover/reabrir um card quando o mesmo negócio já tem cópia aberta no funil
  // (porte de DeskcommCRM PR #5294). `409 copia_aberta_no_funil`.
  "Este negócio já tem uma cópia aberta neste funil. Continue o atendimento por ela.": {
    es: "Este negocio ya tiene una copia abierta en este embudo. Continúa la atención por ella.",
  },
  "Já existe um contato com este CPF.": { es: "Ya existe un contacto con este CPF." },
  "Já existe um contato com este e-mail.": { es: "Ya existe un contacto con este correo electrónico." },
  // Portes 23/10, grupo D (PR #2834): o e-mail da automação para uma pessoa da equipe.
  "E-mail de uma pessoa da equipe": { es: "Correo de una persona del equipo" },
  "Pessoa da equipe": { es: "Persona del equipo" },
  "A pessoa recebe no e-mail cadastrado no acesso dela, e o vínculo com a empresa é conferido no momento do envio.": {
    es: "La persona recibe en el correo registrado en su acceso, y el vínculo con la empresa se comprueba en el momento del envío.",
  },
  "Escolha a pessoa da equipe que recebe os envios desta regra.": {
    es: "Elige la persona del equipo que recibe los envíos de esta regla.",
  },
  "A regra não tem a pessoa da equipe escolhida. Abra a automação e escolha quem deve receber.": {
    es: "La regla no tiene la persona del equipo elegida. Abre la automatización y elige quién debe recibir.",
  },
  "A pessoa escolhida não faz mais parte da equipe, então o e-mail não foi enviado. Escolha outra pessoa na automação.": {
    es: "La persona elegida ya no forma parte del equipo, así que el correo no se envió. Elige otra persona en la automatización.",
  },
  "A pessoa escolhida não tem e-mail cadastrado no acesso dela.": {
    es: "La persona elegida no tiene correo registrado en su acceso.",
  },
  // Bônus da equipe: o aviso da Central quando a fila de leads antigos encolhe (`lib/bonus/aviso.ts`).
  "A fila de leads antigos foi reduzida": { es: "La fila de leads antiguos se redujo" },
  "Os pedidos para parar de receber mensagens passaram do limite em {d} dias seguidos. Hoje cada pessoa recebe {n} leads antigos em vez de {m}. A fila volta ao tamanho normal sozinha quando os pedidos caírem. Confira em Atendimento e vendas › Bônus.":
    {
      es: "Los pedidos para dejar de recibir mensajes pasaron del límite durante {d} días seguidos. Hoy cada persona recibe {n} leads antiguos en lugar de {m}. La fila vuelve sola a su tamaño normal cuando los pedidos bajen. Revíselo en Atención y ventas › Bono.",
    },
  // Bônus da equipe: o ritmo da fila no envio do Inbox (`lib/bonus/ritmo.ts`, POST /api/v1/messages).
  "Aguarde {n} s para mandar a próxima mensagem da fila (proteção do número).": {
    es: "Espere {n} s para enviar el próximo mensaje de la fila (protección del número).",
  },
  "Fora do horário de envio do número ({inicio}h às {fim}h). A mensagem da fila sai dentro da janela.": {
    es: "Fuera del horario de envío del número ({inicio}h a {fim}h). El mensaje de la fila sale dentro de la ventana.",
  },
  // Bônus da equipe: o lançamento manual dos stories (PUT /api/v1/bonus/stories).
  "Só quem aprova o bônus lança os stories.": { es: "Solo quien aprueba el bono registra las historias." },
  "Erro ao salvar.": { es: "Error al guardar." },
  // Bônus da equipe: as rotas da configuração, do placar, da equipe e da ligação (/api/v1/bonus/*).
  "Erro ao ler o programa.": { es: "Error al leer el programa." },
  "Só o dono da organização liga o programa de bônus.": { es: "Solo el dueño de la organización activa el programa de bonos." },
  "O programa já existe.": { es: "El programa ya existe." },
  "Erro ao criar o programa.": { es: "Error al crear el programa." },
  "Só quem aprova o bônus muda a configuração.": { es: "Solo quien aprueba el bono cambia la configuración." },
  "Quem aprova o bônus não pode ser participante.": { es: "Quien aprueba el bono no puede ser participante." },
  "Confira a configuração.": { es: "Revise la configuración." },
  "Um dos participantes não faz parte da equipe.": { es: "Uno de los participantes no forma parte del equipo." },
  "A pessoa escolhida não faz parte da equipe.": { es: "La persona elegida no forma parte del equipo." },
  "A configuração mudou. Recarregue a página.": { es: "La configuración cambió. Recargue la página." },
  "O programa de bônus não está ligado.": { es: "El programa de bonos no está activado." },
  "Você não participa do programa de bônus.": { es: "Usted no participa en el programa de bonos." },
  "Erro ao montar o placar.": { es: "Error al armar el marcador." },
  "Só quem aprova o bônus vê os placares da equipe.": { es: "Solo quien aprueba el bono ve los marcadores del equipo." },
  "Erro ao montar os placares.": { es: "Error al armar los marcadores." },
  "Escreva o resultado e um resumo curto.": { es: "Escriba el resultado y un resumen corto." },
  "Item da fila não encontrado.": { es: "Elemento de la fila no encontrado." },
  "Este item não é uma ligação.": { es: "Este elemento no es una llamada." },
  "Só dá para registrar a ligação no dia da fila.": { es: "Solo se puede registrar la llamada el día de la fila." },
  "Erro ao registrar a ligação.": { es: "Error al registrar la llamada." },
  // O rótulo e os motivos da atividade `call_logged` na linha do tempo.
  "Ligação registrada": { es: "Llamada registrada" },
  "Pós-consulta recomeçou pela consulta mais recente": { es: "El posconsulta reinició por la consulta más reciente" },
  "Pós-consulta não foi aberto de novo": { es: "El posconsulta no se abrió de nuevo" },
  "Ligação registrada: atendeu": { es: "Llamada registrada: atendió" },
  "Ligação registrada: não atendeu": { es: "Llamada registrada: no atendió" },
  // Análise › Bônus (migration 0392).
  "Bônus": { es: "Bono" },
  "O placar do mês, a fila de hoje e as metas da equipe.": { es: "El marcador del mes, la fila de hoy y las metas del equipo." },
  "O placar do mês, a fila de hoje e, para quem aprova, a equipe inteira.": { es: "El marcador del mes, la fila de hoy y, para quien aprueba, el equipo entero." },
  "Não foi possível ler o programa de bônus.": { es: "No fue posible leer el programa de bonos." },
  "Ligue o programa e preencha a configuração antes do primeiro dia do mês.": { es: "Active el programa y complete la configuración antes del primer día del mes." },
  "Só o dono da organização ou o administrador da plataforma liga o programa.": { es: "Solo el dueño de la organización o el administrador de la plataforma activa el programa." },
  "Ligar o programa": { es: "Activar el programa" },
  "Não foi possível ligar o programa.": { es: "No fue posible activar el programa." },
  "Meu bônus": { es: "Mi bono" },
  "Bônus da equipe": { es: "Bono del equipo" },
  "Quem aprova o bônus não faz mais parte da equipe. Só o dono da organização ou um administrador da plataforma pode assumir a função.": {
    es: "Quien aprueba el bono ya no forma parte del equipo. Solo el dueño de la organización o un administrador de la plataforma puede asumir la función.",
  },
  "Carregando os placares…": { es: "Cargando los marcadores…" },
  "Não foi possível carregar os placares.": { es: "No fue posible cargar los marcadores." },
  "A fila de leads antigos está reduzida: os pedidos para parar passaram do limite.": { es: "La fila de leads antiguos está reducida: los pedidos para dejar de recibir mensajes pasaron el límite." },
  "Placares do mês": { es: "Marcadores del mes" },
  "Pessoa": { es: "Persona" },
  "Tarefas no prazo": { es: "Tareas a tiempo" },
  // Bônus por comparecimento (migration 0417).
  "Como a consulta foi marcada": { es: "Cómo se agendó la consulta" },
  "Marcada por": { es: "Agendada por" },
  "Ligação": { es: "Llamada" },
  "Não informado (conta como mensagem)": { es: "No informado (cuenta como mensaje)" },
  "Faltam {n} para ganhar mais {valor}": { es: "Faltan {n} para ganar {valor} más" },
  "Sem faixas configuradas": { es: "Sin franjas configuradas" },
  "Todas as faixas atingidas": { es: "Todas las franjas alcanzadas" },
  "Tarefas, comparecimentos e resultados da dupla.": { es: "Tareas, asistencias y resultados de la dupla." },
  "Pacientes que vieram às consultas que você marcou": { es: "Pacientes que asistieron a las consultas que agendaste" },
  "{m} por mensagem · {l} por ligação": { es: "{m} por mensaje · {l} por llamada" },
  "pelas consultas": { es: "por las consultas" },
  "nenhuma faixa ainda": { es: "ninguna franja todavía" },
  "faixa de {n} atingida": { es: "franja de {n} alcanzada" },
  "Comparecimentos": { es: "Asistencias" },
  "Pelos comparecimentos": { es: "Por las asistencias" },
  "Comparecimentos (por pessoa)": { es: "Asistencias (por persona)" },
  "Conta cada consulta que a pessoa marcou e em que o paciente veio. Consultas antigas, sem o canal informado, contam como mensagem; as marcadas pela IA não entram.": { es: "Cuenta cada consulta que la persona agendó y a la que el paciente asistió. Las consultas antiguas, sin canal informado, cuentan como mensaje; las agendadas por la IA no entran." },
  "Por consulta marcada por mensagem (R$)": { es: "Por consulta agendada por mensaje (R$)" },
  "Por consulta marcada por ligação (R$)": { es: "Por consulta agendada por llamada (R$)" },
  "Prêmios do mês: ao chegar a cada quantidade, soma o valor da faixa (as faixas acumulam).": { es: "Premios del mes: al llegar a cada cantidad, se suma el valor de la franja (las franjas se acumulan)." },
  "Ao chegar a (comparecimentos)": { es: "Al llegar a (asistencias)" },
  "Ganha mais (R$)": { es: "Gana más (R$)" },
  "Tirar": { es: "Quitar" },
  "Adicionar faixa": { es: "Agregar franja" },
  "Pelas tarefas": { es: "Por las tareas" },
  "Resultados": { es: "Resultados" },
  "Sem itens": { es: "Sin elementos" },
  "Stories de hoje": { es: "Historias de hoy" },
  "Leitura automática indisponível: lance à mão.": { es: "Lectura automática no disponible: regístrelo a mano." },
  "Stories publicados": { es: "Historias publicadas" },
  "Lançar": { es: "Registrar" },
  "Só dá para lançar os dias deste mês, até hoje.": { es: "Solo se pueden registrar los días de este mes, hasta hoy." },
  "Não foi possível lançar. Tente de novo.": { es: "No fue posible registrar. Intente de nuevo." },
  "Stories lançados.": { es: "Historias registradas." },
  "Já lançados neste dia: {n}. O número que você lançar substitui este (não soma).": { es: "Ya registradas en este día: {n}. El número que registre reemplaza a este (no se suma)." },
  "Não foi possível carregar a configuração.": { es: "No fue posible cargar la configuración." },
  "Carregando a configuração…": { es: "Cargando la configuración…" },
  "Não foi possível salvar. Confira os campos.": { es: "No fue posible guardar. Revise los campos." },
  "Participantes": { es: "Participantes" },
  "Pessoa que saiu da equipe": { es: "Persona que salió del equipo" },
  "Tirar do programa": { es: "Quitar del programa" },
  "Valores": { es: "Valores" },
  "Teto por pessoa (R$, vazio para sem teto)": { es: "Tope por persona (R$, vacío para sin tope)" },
  "Tarefas, valor cheio (R$)": { es: "Tareas, valor completo (R$)" },
  "{criterio} (R$)": { es: "{criterio} (R$)" },
  "Faixa {n}: a partir de (%)": { es: "Franja {n}: a partir de (%)" },
  "Faixa {n}: paga (%)": { es: "Franja {n}: paga (%)" },
  "Metas por mês": { es: "Metas por mes" },
  "Mês de teste (resultados garantidos)": { es: "Mes de prueba (resultados garantizados)" },
  "Garantia dos resultados (R$)": { es: "Garantía de los resultados (R$)" },
  "Meta básica": { es: "Meta básica" },
  "Meta alta": { es: "Meta alta" },
  "Escolha o mês para ver e mudar as metas dele.": { es: "Elija el mes para ver y cambiar sus metas." },
  "Escolha o mês": { es: "Elija el mes" },
  "Rotinas e fila": { es: "Rutinas y fila" },
  "Leads antigos por dia": { es: "Leads antiguos por día" },
  "Ligações por dia": { es: "Llamadas por día" },
  "Stories por dia": { es: "Historias por día" },
  "Hora da fila": { es: "Hora de la fila" },
  "Dias sem mensagem": { es: "Días sin mensaje" },
  "Dias sem repetir o contato": { es: "Días sin repetir el contacto" },
  "Etiqueta que tira da fila": { es: "Etiqueta que saca de la fila" },
  "Reduzir a fila se os pedidos para parar passarem de (%)": { es: "Reducir la fila si los pedidos para dejar de recibir mensajes pasan de (%)" },
  "Por quantos dias seguidos": { es: "Durante cuántos días seguidos" },
  "Nesse caso, a fila cai para (% do normal)": { es: "En ese caso, la fila baja a (% de lo normal)" },
  "Espera entre uma mensagem e outra (segundos)": { es: "Espera entre un mensaje y otro (segundos)" },
  "Pacientes para ligar": { es: "Pacientes para llamar" },
  "Faltas dos últimos (dias)": { es: "Faltas de los últimos (días)" },
  "Pós-consulta dos últimos (dias)": { es: "Posconsulta de los últimos (días)" },
  "Sem retorno há pelo menos (dias)": { es: "Sin regreso hace al menos (días)" },
  "Sem retorno há no máximo (dias)": { es: "Sin regreso hace como máximo (días)" },
  "Dias sem repetir a ligação": { es: "Días sin repetir la llamada" },
  "Feriados": { es: "Feriados" },
  "Nos feriados não há rotina a cumprir.": { es: "En los feriados no hay rutina que cumplir." },
  "Tirar feriado": { es: "Quitar feriado" },
  "Dia do feriado": { es: "Día del feriado" },
  "Adicionar feriado": { es: "Agregar feriado" },
  "Confira os campos marcados em vermelho.": { es: "Revise los campos marcados en rojo." },
  "Passar a função de aprovador": { es: "Pasar la función de aprobador" },
  "Se quem aprova sair da equipe, o dono da organização ou um administrador da plataforma pode assumir a função. Passar a função antes evita isso.": { es: "Si quien aprueba sale del equipo, el dueño de la organización o un administrador de la plataforma puede asumir la función. Pasar la función antes lo evita." },
  "Assumir aprovação": { es: "Asumir la aprobación" },
  "Novo aprovador": { es: "Nuevo aprobador" },
  "Escolha uma pessoa": { es: "Elija una persona" },
  "Depois disso, só a nova pessoa vê e muda a configuração. Confirma?": { es: "Después de esto, solo la nueva persona ve y cambia la configuración. ¿Confirma?" },
  "Passar a função": { es: "Pasar la función" },
  "Carregando o placar…": { es: "Cargando el marcador…" },
  "Voltar ao mês atual": { es: "Volver al mes actual" },
  "Não foi possível carregar o placar.": { es: "No fue posible cargar el marcador." },
  "{feitos} de {devidos} · {pendentes} ainda em aberto": { es: "{feitos} de {devidos} · {pendentes} todavía abiertas" },
  "Faixa atual": { es: "Franja actual" },
  "pelas tarefas, se o mês fechasse hoje": { es: "por las tareas, si el mes cerrara hoy" },
  "Total do mês até agora": { es: "Total del mes hasta ahora" },
  "Mês de teste: os resultados estão garantidos.": { es: "Mes de prueba: los resultados están garantizados." },
  "Resultados da dupla": { es: "Resultados de la dupla" },
  "Avaliação no Google": { es: "Reseña en Google" },
  "A lançar": { es: "Por registrar" },
  "Meta ainda não definida": { es: "Meta todavía no definida" },
  "Meta básica {basica} · Meta alta {alta}": { es: "Meta básica {basica} · Meta alta {alta}" },
  "Minha fila de hoje": { es: "Mi fila de hoy" },
  "Fora do horário de envio do número. As mensagens ficam para quando a janela abrir.": { es: "Fuera del horario de envío del número. Los mensajes quedan para cuando la ventana abra." },
  "Leads antigos": { es: "Leads antiguos" },
  "Nenhum lead na fila de hoje.": { es: "Ningún lead en la fila de hoy." },
  "Abrir a conversa": { es: "Abrir la conversación" },
  "As respostas prontas ficam na conversa, no botão de respostas rápidas.": { es: "Las respuestas listas están en la conversación, en el botón de respuestas rápidas." },
  "Nenhuma ligação na fila de hoje.": { es: "Ninguna llamada en la fila de hoy." },
  "Faltou à consulta": { es: "Faltó a la consulta" },
  "Não voltou para o retorno": { es: "No volvió para el control" },
  "Pós-consulta": { es: "Posconsulta" },
  "Atendeu": { es: "Atendió" },
  "Não atendeu": { es: "No atendió" },
  "Registrar ligação": { es: "Registrar llamada" },
  "Resultado da ligação": { es: "Resultado de la llamada" },
  "Resumo curto": { es: "Resumen corto" },
  "Resumo curto da conversa": { es: "Resumen corto de la conversación" },
  "Não foi possível registrar. Confira a internet e tente de novo.": { es: "No fue posible registrar. Revise la conexión a internet e intente de nuevo." },
  "Ir para a mensagem citada": { es: "Ir al mensaje citado" },
  "Mensagem citada": { es: "Mensaje citado" },
  "Toque para carregar a original": { es: "Toque para cargar el original" },
  "A mensagem original não está mais na conversa.": { es: "El mensaje original ya no está en la conversación." },
  "Fechado": { es: "Cerrado" },
  "fechado nessas horas": { es: "cerrado en esas horas" },
  // Mensagens agendadas na conversa (issue #3118, primeira parte): textos do popup.
  "Mensagens agendadas": { es: "Mensajes programados" },
  "Criar agendamento": { es: "Crear programación" },
  "Editar agendamento": { es: "Editar programación" },
  "Relatório": { es: "Informe" },
  "Nenhuma mensagem agendada nesta conversa.": { es: "No hay mensajes programados en esta conversación." },
  "Nenhum envio agendado saiu desta conversa ainda.": { es: "Ningún envío programado salió de esta conversación todavía." },
  "Na fila de envio": { es: "En la cola de envío" },
  "cancelada na conversa": { es: "cancelado en la conversación" },
  "o número estava desconectado": { es: "el número estaba desconectado" },
  "quem agendou não tem mais acesso": { es: "quien lo programó ya no tiene acceso" },
  "contato anonimizado": { es: "contacto anonimizado" },
  "cancela se o número estiver desconectado": { es: "se cancela si el número está desconectado" },
  "Título (opcional)": { es: "Título (opcional)" },
  "Insira aqui o título": { es: "Escriba aquí el título" },
  "Insira sua mensagem": { es: "Escriba su mensaje" },
  Hora: { es: "Hora" },
  "Escolha a data e a hora.": { es: "Elija la fecha y la hora." },
  "Se o WhatsApp estiver desconectado na hora": { es: "Si WhatsApp está desconectado a esa hora" },
  "Esperar reconectar e enviar": { es: "Esperar la reconexión y enviar" },
  "Cancelar este envio": { es: "Cancelar este envío" },
  "Agendamento atualizado.": { es: "Programación actualizada." },
  // Chaves próprias: "Agendamento criado."/"Cancelar agendamento" são da Agenda
  // e em espanhol viram "Cita…" — uma mensagem programada não é uma cita.
  "Mensagem agendada.": { es: "Mensaje programado." },
  "Mensagem agendada cancelada.": { es: "Mensaje programado cancelado." },
  "Cancelar mensagem agendada": { es: "Cancelar mensaje programado" },
  "Não consegui cancelar o agendamento.": { es: "No pude cancelar la programación." },
  "Não consegui criar o agendamento. Confira os campos.": { es: "No pude crear la programación. Revise los campos." },
  "Não consegui salvar a edição. Confira os campos.": { es: "No pude guardar la edición. Revise los campos." },
  "Escreva a mensagem.": { es: "Escriba el mensaje." },
  "Grupo de anúncios": { es: "Grupo de anuncios" },
  "Anúncio": { es: "Anuncio" },
  "Palavra-chave": { es: "Palabra clave" },
  "Conta do Google Ads": { es: "Cuenta de Google Ads" },
  "Google Ads": { es: "Google Ads" },
  "Etiquetas automáticas do Google Ads (opcional)": { es: "Etiquetas automáticas de Google Ads (opcional)" },
  "Escolha os dados de origem que viram etiquetas. Só se aplica a negócios identificados como Google Ads; campos ausentes são ignorados.": { es: "Elija los datos de origen que se convierten en etiquetas. Solo se aplica a negocios identificados como Google Ads; los campos ausentes se ignoran." },
  "Até dez etiquetas no total, com até 60 caracteres cada. O nome inclui o ID quando disponível; nomes longos usam só o ID ou são ignorados.": { es: "Hasta diez etiquetas en total, con hasta 60 caracteres cada una. El nombre incluye el ID cuando está disponible; los nombres largos usan solo el ID o se ignoran." },
  "passou mais de 12 horas do horário marcado": { es: "pasaron más de 12 horas de la hora programada" },  // Agente de IA: não perder o que foi escrito (auditoria de 17/11, lote 1).
  "Use um número de 1 a 25.": { es: "Use un número de 1 a 25." },
  "Use um número de 1.000 a 500.000.": { es: "Use un número de 1.000 a 500.000." },
  "Use um número de 1 a 10.000.": { es: "Use un número de 1 a 10.000." },
  "Use um número de 0 a 200.": { es: "Use un número de 0 a 200." },
  "Use um número de 0 a 50.000.": { es: "Use un número de 0 a 50.000." },
  "Use um número de 80 a 4.000.": { es: "Use un número de 80 a 4.000." },
  "Sair sem salvar? O que você mudou neste agente será perdido.": { es: "¿Salir sin guardar? Se perderá lo que cambió en este agente." },
  "Há mudanças não salvas na Configuração.": { es: "Hay cambios sin guardar en la Configuración." },
  "O teste usa a versão salva. Salve o rascunho para testar o que você escreveu.": { es: "La prueba usa la versión guardada. Guarde el borrador para probar lo que escribió." },
  "Ir para a Configuração": { es: "Ir a la Configuración" },
  "Salve ou descarte antes de aplicar uma proposta como versão nova.": { es: "Guarde o descarte antes de aplicar una propuesta como versión nueva." },
  "Guardar como memória da organização?": { es: "¿Guardar como memoria de la organización?" },
  "Pôr esta melhoria no ar?": { es: "¿Poner esta mejora en vivo?" },
  "Passa a valer agora para todos os agentes da organização.": { es: "Empieza a valer ahora para todos los agentes de la organización." },
  "Ela entra no fim das instruções e vai ao ar agora, nas conversas com os pacientes.": { es: "Entra al final de las instrucciones y queda en vivo ahora, en las conversaciones con los pacientes." },
  "O que fica guardado:": { es: "Lo que queda guardado:" },
  "O trecho que entra:": { es: "El fragmento que entra:" },
  ", ainda não publicado, sai do editor. Ele fica no Histórico e pode ser aberto de novo.": { es: ", todavía no publicado, sale del editor. Queda en el Historial y se puede abrir de nuevo." },
  "Guardar agora": { es: "Guardar ahora" },
  "Pôr no ar agora": { es: "Poner en vivo ahora" },
  "Salve ou descarte antes de reverter ou de abrir outra versão.": { es: "Guarde o descarte antes de revertir o de abrir otra versión." },
  "Não foi possível carregar as versões. Tente de novo.": { es: "No fue posible cargar las versiones. Intente de nuevo." },
  "Rascunho aberto no editor. Salve para guardar.": { es: "Borrador abierto en el editor. Guárdelo para conservarlo." },
  "Rascunho antigo": { es: "Borrador antiguo" },
  "Abrir no editor": { es: "Abrir en el editor" },
  "Uma cópia da v": { es: "Una copia de la v" },
  " vai ao ar agora, no lugar da versão publicada. A versão de agora continua no Histórico.": { es: " queda en vivo ahora, en lugar de la versión publicada. La versión actual sigue en el Historial." },
  "Nada muda em relação à versão publicada.": { es: "Nada cambia respecto a la versión publicada." },
  "Instruções:": { es: "Instrucciones:" },
  "texto alterado, com o mesmo tamanho": { es: "texto modificado, con el mismo tamaño" },
  "Materiais:": { es: "Materiales:" },
  "Funis:": { es: "Embudos:" },
  "Horário de atendimento:": { es: "Horario de atención:" },
  "mudou": { es: "cambió" },
  "Também muda:": { es: "También cambia:" },
  "Número do WhatsApp": { es: "Número de WhatsApp" },
  "As instruções dele já estão no editor abaixo. Escolha o número, a inteligência e a chave, salve o rascunho e publique.": { es: "Sus instrucciones ya están en el editor de abajo. Elija el número, la inteligencia y la clave, guarde el borrador y publique." },
  "Só administradores editam e testam agentes. Aqui você pode ver a configuração, as execuções e o histórico.": { es: "Solo los administradores editan y prueban agentes. Aquí puede ver la configuración, las ejecuciones y el historial." },
  "A IA para de responder sozinha aos pacientes até alguém despausar. As mensagens novas ficam esperando a equipe.": { es: "La IA deja de responder sola a los pacientes hasta que alguien la reactive. Los mensajes nuevos quedan esperando al equipo." },
  "Passar para Assistido?": { es: "¿Pasar a Asistido?" },
  "A IA deixa de enviar sozinha: cada resposta espera alguém da equipe aprovar.": { es: "La IA deja de enviar sola: cada respuesta espera que alguien del equipo la apruebe." },
  "Passar para Assistido": { es: "Pasar a Asistido" },
  "Passar para Automático?": { es: "¿Pasar a Automático?" },
  "A IA passa a responder os pacientes sozinha, com as regras do agente, sem revisão antes do envio.": { es: "La IA pasa a responder sola a los pacientes, con las reglas del agente, sin revisión antes del envío." },
  "Passar para Automático": { es: "Pasar a Automático" },
  "Pausar o automático?": { es: "¿Pausar el automático?" },
  "A IA para de responder sozinha aos pacientes até alguém retomar. As mensagens novas ficam esperando a equipe.": { es: "La IA deja de responder sola a los pacientes hasta que alguien la reanude. Los mensajes nuevos quedan esperando al equipo." },
  "Na fila": { es: "En cola" },
  "Interrompida": { es: "Interrumpida" },
  "Tempo esgotado": { es: "Tiempo agotado" },
  "Passou para a equipe": { es: "Pasó al equipo" },
  "O período é maior do que este relatório cobre.": { es: "El período es mayor de lo que cubre este informe." },
  "Estes blocos somam os negócios marcados como ganhos no período — não as comandas dos números acima.": { es: "Estos bloques suman los negocios marcados como ganados en el período — no las comandas de los números de arriba." },
  "Nenhum negócio ganho no período.": { es: "Ningún negocio ganado en el período." },
  "Sem contato": { es: "Sin contacto" },
  "Funil sem nome": { es: "Embudo sin nombre" },
  "Todos os funis": { es: "Todos los embudos" },
  "Todas as tags": { es: "Todas las etiquetas" },
  "Nenhum negócio ganho neste recorte. Troque o funil ou a tag.": { es: "Ningún negocio ganado en este recorte. Cambia el embudo o la etiqueta." },
  "Tags que mais vendem": { es: "Etiquetas que más venden" },
  "Nenhum negócio ganho no período tem tag.": { es: "Ningún negocio ganado en el período tiene etiqueta." },
  "Ver as vendas desta tag": { es: "Ver las ventas de esta etiqueta" },
  "Clientes que mais compram": { es: "Clientes que más compran" },
  "Nenhum negócio ganho no período tem contato.": { es: "Ningún negocio ganado en el período tiene contacto." },
  "Funis que mais vendem": { es: "Embudos que más venden" },
  "Mostrando as vendas mais recentes:": { es: "Mostrando las ventas más recientes:" },
  "Os números são um piso: a leitura foi interrompida antes do fim do período.": { es: "Los números son un piso: la lectura se interrumpió antes del final del período." },
  "negócio(s) sem valor preenchido somam zero — valor ausente, não venda de zero.": { es: "negocio(s) sin valor completado suman cero — valor ausente, no venta de cero." },
  "negócio(s) em outra moeda ficaram fora: o painel soma na moeda da empresa e não converte.": { es: "negocio(s) en otra moneda quedaron fuera: el panel suma en la moneda de la empresa y no convierte." },
  "negócio(s) ganho(s) sem data de fechamento não entram em nenhum recorte de período.": { es: "negocio(s) ganado(s) sin fecha de cierre no entran en ningún recorte de período." },
  "Essa contagem respeita o funil escolhido, mas não a tag.": { es: "Ese conteo respeta el embudo elegido, pero no la etiqueta." },
  "negócio(s) ganho(s) sem contato não entram no ranking de clientes.": { es: "negocio(s) ganado(s) sin contacto no entran en el ranking de clientes." },
  "Quanto você vendeu, quantas vendas, o ticket médio e a conversão — os negócios ganhos no funil.": { es: "Cuánto vendió, cuántas ventas, el ticket promedio y la conversión — los negocios ganados en el embudo." },
  "Este mês": { es: "Este mes" },
  "Mês passado": { es: "Mes pasado" },
  "Data inicial": { es: "Fecha inicial" },
  "Data final": { es: "Fecha final" },
  "Erro ao carregar o painel de vendas.": { es: "Error al cargar el panel de ventas." },
  "Ticket médio": { es: "Ticket promedio" },
  "ganhos": { es: "ganados" },
  "perdidos": { es: "perdidos" },
  "Vendas por mês": { es: "Ventas por mes" },
  "Vendas por dia": { es: "Ventas por día" },
  "Nenhuma venda no período.": { es: "Ninguna venta en el período." },
  "Negócios ganhos e vendas registradas no CRM.": { es: "Negocios ganados y ventas registradas en el CRM." },
  "Vendas do Financeiro; a conversão vem do funil.": { es: "Ventas del Financiero; la conversión viene del embudo." },
  "Funil e tag filtram só a conversão e a lista do CRM: a venda do Financeiro não se liga a funil nem a tag.": { es: "Embudo y etiqueta filtran solo la conversión y la lista del CRM: la venta del Financiero no se vincula a embudo ni a etiqueta." },
  "O Financeiro não respondeu. Vendas, valor e ticket ficam em branco até ele voltar; a conversão continua vindo do funil.": { es: "El Financiero no respondió. Ventas, valor y ticket quedan en blanco hasta que vuelva; la conversión sigue viniendo del embudo." },
  "venda(s) do Financeiro": { es: "venta(s) del Financiero" },
  "de pacientes sem vínculo com o CRM: contam nos cartões, não em Clientes que mais compram.": { es: "de pacientes sin vínculo con el CRM: cuentan en las tarjetas, no en Clientes que más compran." },
  "Vendas no CRM": { es: "Ventas en el CRM" },
  "venda(s) sem valor preenchido: contam em Vendas, mas não no valor nem no ticket médio.": { es: "venta(s) sin valor: cuentan en Ventas, pero no en el valor ni en el ticket promedio." },
  "venda(s) em outra moeda: contam em Vendas, mas não no valor.": { es: "venta(s) en otra moneda: cuentan en Ventas, pero no en el valor." },
  "Período com muitos negócios: a leitura parou no limite e os números podem estar incompletos.": { es: "Período con muchos negocios: la lectura se detuvo en el límite y los números pueden estar incompletos." },
  "As vendas do período, por tag, cliente e funil, com o mesmo recorte dos cartões.": { es: "Las ventas del período, por etiqueta, cliente y embudo, con el mismo recorte de las tarjetas." },
  "venda registrada": { es: "venta registrada" },
  "card ganho": { es: "tarjeta ganada" },
  "outra moeda": { es: "otra moneda" },
  "Registrar venda": { es: "Registrar venta" },
  "Venda registrada.": { es: "Venta registrada." },
  "A venda entra no painel de vendas na hora, em qualquer etapa do card.": { es: "La venta entra en el panel de ventas al instante, en cualquier etapa de la tarjeta." },
  "Data da venda": { es: "Fecha de la venta" },
  "Tags (separe por vírgula)": { es: "Etiquetas (separe con comas)" },
  "atacado, recompra": { es: "mayorista, recompra" },
  "Observação (opcional)": { es: "Observación (opcional)" },
  "O que foi vendido": { es: "Qué se vendió" },
  "Registrar": { es: "Registrar" },
  "Não foi possível carregar as vendas.": { es: "No fue posible cargar las ventas." },
  "Nenhuma venda ainda. Use o + ao lado do Valor para registrar.": { es: "Ninguna venta todavía. Usa el + junto al Valor para registrar." },
  "Nenhuma venda registrada neste negócio.": { es: "Ninguna venta registrada en este negocio." },
  "Apagar venda": { es: "Borrar venta" },
  "Apagar esta venda?": { es: "¿Borrar esta venta?" },
  "Ela sai do painel de vendas e do Valor do negócio.": { es: "Sale del panel de ventas y del Valor del negocio." },
  "venda(s)": { es: "venta(s)" },
  "total": { es: "total" },
  "Soma de": { es: "Suma de" },
  "venda(s) registrada(s)": { es: "venta(s) registrada(s)" },
  "Soma das vendas registradas": { es: "Suma de las ventas registradas" },
  // ─── Comandos pelo celular (#on/#off) — porte do DeskcommCRM #1631 ───
  "Comandos pelo celular": { es: "Comandos desde el celular" },
  "Aceitar #on/#off enviados pelo celular": { es: "Aceptar #on/#off enviados desde el celular" },
  "Ligado, QUALQUER mensagem enviada pelo WhatsApp do celular pausa a IA nesta conversa até alguém mandar #on — a pausa não vence sozinha. #off pausa sem precisar responder o cliente. Desligado, #on e #off são texto comum, e responder pelo celular pausa a IA só por um tempo.":
    {
      es: "Activado, CUALQUIER mensaje enviado desde el WhatsApp del celular pausa la IA en esta conversación hasta que alguien envíe #on — la pausa no vence sola. #off pausa sin necesidad de responder al cliente. Desactivado, #on y #off son texto normal, y responder desde el celular pausa la IA solo por un tiempo.",
    },
  "Atenção: o comando é digitado no chat do cliente e pode aparecer para ele. Vale por conversa, e a pausa só termina com #on ou pelo botão “devolver ao automático”.":
    {
      es: "Atención: el comando se escribe en el chat del cliente y puede aparecer para él. Vale por conversación, y la pausa solo termina con #on o con el botón “devolver al automático”.",
    },
  "Comandos pelo celular ligados — já valem no próximo atendimento.":
    { es: "Comandos desde el celular activados — ya valen en la próxima atención." },
  "Comandos pelo celular desligados.": { es: "Comandos desde el celular desactivados." },  // Agenda da Clinicorp e dia aberto com unidade (migration 0433).
  // Marcar também na Clinicorp (migration 0446).
  "Marcar também na Clinicorp": { es: "Agendar también en Clinicorp" },
  "Marcação na Clinicorp ligada.": { es: "Agendamiento en Clinicorp activado." },
  "Marcação na Clinicorp salva.": { es: "Agendamiento en Clinicorp guardado." },
  "Ligado, a consulta que a IA ou a equipe marcar no CRM é criada na Clinicorp, com nome e telefone do paciente, e desmarcada lá quando for desmarcada aqui. Vale para o que for marcado depois de ligar. Se a Clinicorp recusar, a consulta fica no CRM e aparece um aviso na Central para lançar à mão.": {
    es: "Activado, la cita que la IA o el equipo agende en el CRM se crea en Clinicorp, con nombre y teléfono del paciente, y se cancela allí cuando se cancele aquí. Vale para lo que se agende después de activarlo. Si Clinicorp lo rechaza, la cita queda en el CRM y aparece un aviso en la Central para registrarla a mano.",
  },
  "Clínica da Clinicorp de cada unidade": { es: "Clínica de Clinicorp de cada unidad" },
  "Clínica da Clinicorp para": { es: "Clínica de Clinicorp para" },
  "Categoria da Clinicorp de cada tipo": { es: "Categoría de Clinicorp de cada tipo" },
  "Categoria da Clinicorp para": { es: "Categoría de Clinicorp para" },
  "Salvar marcação na Clinicorp": { es: "Guardar agendamiento en Clinicorp" },
  "Salve o Usuário API e o Token API antes de ligar.": { es: "Guarde el Usuario API y el Token API antes de activarlo." },
  "A Clinicorp não respondeu. Tente de novo em instantes.": { es: "Clinicorp no respondió. Intente de nuevo en unos instantes." },
  "A Clinicorp recusou o Usuário API ou o Token API.": { es: "Clinicorp rechazó el Usuario API o el Token API." },
  "A Clinicorp recusou o pedido. Confira a clínica, o profissional e a categoria ligados.": {
    es: "Clinicorp rechazó la solicitud. Revise la clínica, el profesional y la categoría vinculados.",
  },
  "Agenda da Clinicorp copiada": { es: "Agenda de Clinicorp copiada" },
  "horário(s) lido(s)": { es: "horario(s) leído(s)" },
  "Credencial da Clinicorp salva.": { es: "Credencial de Clinicorp guardada." },
  "Profissionais ligados.": { es: "Profesionales vinculados." },
  "Agenda da Clinicorp": { es: "Agenda de Clinicorp" },
  "Última cópia": { es: "Última copia" },
  "horário(s) ocupado(s) daqui para a frente": { es: "horario(s) ocupado(s) de aquí en adelante" },
  "Ainda não copiada.": { es: "Todavía no copiada." },
  "Usuário API": { es: "Usuario API" },
  "Token API": { es: "Token API" },
  "Guardado. Digite só para trocar.": { es: "Guardado. Escríbalo solo para cambiarlo." },
  "ID do assinante (só conta de grupo)": { es: "ID del suscriptor (solo cuenta de grupo)" },
  "Salvar e copiar": { es: "Guardar y copiar" },
  "Copiando…": { es: "Copiando…" },
  "Copiar agora": { es: "Copiar ahora" },
  "Onde achar: na Clinicorp, Gerenciar Assinatura › Acesso Externo e Integrações › Integrações.": { es: "Dónde encontrarlo: en Clinicorp, Gerenciar Assinatura › Acesso Externo e Integrações › Integrações." },
  "Quem é quem": { es: "Quién es quién" },
  "Ligue cada profissional da Clinicorp à pessoa da Agenda. Sem pessoa ligada, a ocupação dele não tira horário de ninguém. Pelo webhook o nome não vem: ache o profissional na Clinicorp pelo próximo horário dele e dê a ele o nome que a Agenda mostra em cada horário de lá.": { es: "Vincule cada profesional de Clinicorp a la persona de la Agenda. Sin persona vinculada, su ocupación no le quita horario a nadie. Por el webhook el nombre no llega: encuentre al profesional en Clinicorp por su próximo horario y dele el nombre que la Agenda muestra en cada horario de allá." },
  "Nome na Agenda para": { es: "Nombre en la Agenda para" },
  "Nome na Agenda (ex.: Dra. Ana · Centro)": { es: "Nombre en la Agenda (ej.: Dra. Ana · Centro)" },
  "Próximo horário": { es: "Próximo horario" },
  "Não consegui conferir a importação.": { es: "No pude verificar la importación." },
  "Pessoa da Agenda para": { es: "Persona de la Agenda para" },
  "horário(s)": { es: "horario(s)" },
  "Salvar quem é quem": { es: "Guardar quién es quién" },
  "Unidade da agenda": { es: "Unidad de la agenda" },
  "Qualquer unidade": { es: "Cualquier unidad" },
  "(desativada)": { es: "(desactivada)" },
  "Se a pessoa tem uma agenda por unidade na Clinicorp, escolha a unidade de cada uma: é nela que entra a consulta marcada no CRM naquela unidade.": { es: "Si la persona tiene una agenda por unidad en Clinicorp, elija la unidad de cada una: ahí entra la cita agendada en el CRM en esa unidad." },
  "Essa unidade não é desta organização.": { es: "Esa unidad no es de esta organización." },
  "Este arquivo não tem as colunas Data, Horário e Profissional. Exporte de novo em Relatórios › Agendamentos › Geral.": { es: "Este archivo no tiene las columnas Data, Horário y Profissional. Expórtelo de nuevo en Relatórios › Agendamentos › Geral." },
  "Não consegui ler este arquivo. Ele precisa ser o .xlsx exportado da Clinicorp.": { es: "No pude leer este archivo. Tiene que ser el .xlsx exportado de Clinicorp." },
  "horário(s) importado(s).": { es: "horario(s) importado(s)." },
  "Importar o que já está marcado": { es: "Importar lo que ya está agendado" },
  "O webhook traz só o que muda daqui em diante. Para o que já está na agenda: na Clinicorp, abra Relatórios › Agendamentos › Geral, ponha De = hoje e Até = daqui a 90 dias, clique em Listar e depois em Exportar. Escolha o arquivo aqui: ele é lido neste navegador e não é enviado. Ao CRM vão só dia, horário e quem atende.": { es: "El webhook trae solo lo que cambia de aquí en adelante. Para lo que ya está en la agenda: en Clinicorp, abra Relatórios › Agendamentos › Geral, ponga De = hoy y Até = dentro de 90 días, haga clic en Listar y luego en Exportar. Elija el archivo aquí: se lee en este navegador y no se envía. Al CRM solo llegan día, horario y quién atiende." },
  "Última importação": { es: "Última importación" },
  "horário(s) daqui para a frente": { es: "horario(s) de aquí en adelante" },
  "Arquivo exportado da Clinicorp (.xlsx)": { es: "Archivo exportado de Clinicorp (.xlsx)" },
  "horário(s) no arquivo": { es: "horario(s) en el archivo" },
  "falta(s) ou desmarcado(s), que não ocupam": { es: "ausencia(s) o cancelado(s), que no ocupan" },
  "linha(s) que não deu para ler": { es: "fila(s) que no se pudieron leer" },
  "Diga quem é cada profissional na Agenda. Sem pessoa ligada, os horários dele ficam de fora.": { es: "Indique quién es cada profesional en la Agenda. Sin persona vinculada, sus horarios quedan fuera." },
  "horário(s) ficam de fora, sem pessoa ligada.": { es: "horario(s) quedan fuera, sin persona vinculada." },
  "A importação substitui a anterior. Um horário importado que depois for desmarcado segue ocupado até a próxima importação.": { es: "La importación reemplaza la anterior. Un horario importado que después se cancele sigue ocupado hasta la próxima importación." },
  "Importação inválida.": { es: "Importación inválida." },
  "Gere o endereço do webhook ou salve a credencial da Clinicorp primeiro.": { es: "Genere la dirección del webhook o guarde la credencial de Clinicorp primero." },
  "Não consegui gravar a importação.": { es: "No pude guardar la importación." },
  "Se as consultas são marcadas na Clinicorp, o CRM recebe de lá o que já está ocupado, e a Agenda e a IA deixam de oferecer esses horários. Só vêm início, fim e profissional: nada do paciente. Os horários de atendimento continuam sendo os da jornada e dos dias fora da rotina daqui.": { es: "Si las citas se agendan en Clinicorp, el CRM recibe de allí lo que ya está ocupado, y la Agenda y la IA dejan de ofrecer esos horarios. Solo llegan inicio, fin y profesional: nada del paciente. Los horarios de atención siguen siendo los de la jornada y de los días fuera de la rutina de aquí." },
  "Desligar a Clinicorp? A ocupação copiada sai da Agenda, a credencial é apagada e o endereço do webhook para de funcionar.": { es: "¿Desconectar Clinicorp? La ocupación copiada sale de la Agenda, la credencial se borra y la dirección del webhook deja de funcionar." },
  "Pelo webhook (qualquer plano da Clinicorp)": { es: "Por webhook (cualquier plan de Clinicorp)" },
  "Gere o endereço e cadastre-o na Clinicorp, em Gerenciar Assinatura › Acesso Externo e integrações › Gestão de Webhook, com os eventos de agendamento.": { es: "Genere la dirección y regístrela en Clinicorp, en Gerenciar Assinatura › Acesso Externo e integrações › Gestão de Webhook, con los eventos de citas." },
  "Endereço do webhook": { es: "Dirección del webhook" },
  "Não consegui copiar. Selecione o endereço e copie à mão.": { es: "No pude copiar. Seleccione la dirección y cópiela a mano." },
  "Guarde agora: por segurança, este endereço só aparece esta vez.": { es: "Guárdela ahora: por seguridad, esta dirección solo aparece esta vez." },
  "Endereço já gerado. Ele só aparece uma vez; para ver de novo, gere outro (o anterior para de funcionar).": { es: "Dirección ya generada. Solo aparece una vez; para verla de nuevo, genere otra (la anterior deja de funcionar)." },
  "Gerar outro endereço? O atual para de funcionar e precisa ser trocado na Clinicorp.": { es: "¿Generar otra dirección? La actual deja de funcionar y hay que cambiarla en Clinicorp." },
  "Gerar novo endereço": { es: "Generar nueva dirección" },
  "Gerar endereço do webhook": { es: "Generar dirección del webhook" },
  "Última batida recebida": { es: "Último aviso recibido" },
  "Nenhuma batida recebida ainda.": { es: "Todavía no llegó ningún aviso." },
  "Formatos recebidos": { es: "Formatos recibidos" },
  "cabeçalhos": { es: "encabezados" },
  "Pela API (só com o módulo API Externa da Clinicorp)": { es: "Por la API (solo con el módulo API Externa de Clinicorp)" },
  "O Usuário API e o Token API só existem para quem contratou o módulo API Externa. Com eles, o CRM copia a ocupação a cada 10 minutos. Sem o módulo, use o webhook acima.": { es: "El Usuario API y el Token API solo existen para quien contrató el módulo API Externa. Con ellos, el CRM copia la ocupación cada 10 minutos. Sin el módulo, use el webhook de arriba." },
  "Adicionar outra data": { es: "Agregar otra fecha" },
  "Datas escolhidas": { es: "Fechas elegidas" },
  "Onde": { es: "Dónde" },
  "Neste dia a pessoa atende só aqui, neste horário: a jornada de sempre não vale nesse dia.": { es: "Ese día la persona atiende solo aquí, en este horario: la jornada de siempre no vale ese día." },
  "Informe o Usuário API.": { es: "Informe el Usuario API." },
  "Informe o Token API.": { es: "Informe el Token API." },
  "Esta instalação não tem a chave de cifra configurada; o token não foi guardado.": { es: "Esta instalación no tiene la clave de cifrado configurada; el token no se guardó." },
  "Mapeamento inválido.": { es: "Vinculación inválida." },
  "Salve a credencial da Clinicorp primeiro.": { es: "Guarde primero la credencial de Clinicorp." },
  "A Clinicorp recusou o Usuário API ou o Token API. Confira e salve de novo.": { es: "Clinicorp rechazó el Usuario API o el Token API. Revíselos y guárdelos de nuevo." },
  "A Clinicorp não respondeu. A cópia tenta de novo sozinha.": { es: "Clinicorp no respondió. La copia lo intenta de nuevo sola." },
  "A Clinicorp respondeu num formato que o CRM não reconhece.": { es: "Clinicorp respondió en un formato que el CRM no reconoce." },
  "Não consegui ler o Token API guardado. Salve a credencial de novo.": { es: "No pude leer el Token API guardado. Guarde la credencial de nuevo." },
  "Não consegui gravar a cópia no banco.": { es: "No pude guardar la copia en la base de datos." },
  "A unidade só vale para o dia aberto.": { es: "La unidad solo vale para el día abierto." },
  "Essa unidade não existe nesta organização.": { es: "Esa unidad no existe en esta organización." },
  "Paciente novo": { es: "Paciente nuevo" },
  "Paciente antigo": { es: "Paciente recurrente" },
  "Tipo de paciente": { es: "Tipo de paciente" },
  "Quem e o quê": { es: "Quién y qué" },
  "Fora dos horários livres": { es: "Fuera de los horarios libres" },
  "Agendado": { es: "Agendada" },
  "Mais detalhes": { es: "Más detalles" },
  "Escolha o novo dia e o horário.": { es: "Elija el nuevo día y el horario." },
  "Confirmar remarcação": { es: "Confirmar reprogramación" },
  "Remarcando…": { es: "Reprogramando…" },
  "Horário confirmado": { es: "Horario confirmado" },
  "Consulta cancelada": { es: "Consulta cancelada" },
  "Marcado como falta — o horário volta a ficar livre": { es: "Marcado como ausencia — el horario vuelve a quedar libre" },
  "Presença registrada": { es: "Asistencia registrada" },
  // 0441: o paciente confirma a presença respondendo ao lembrete (ou a recepção marca).
  "Presença confirmada": { es: "Asistencia confirmada" },
  "presença confirmada": { es: "asistencia confirmada" },
  "Sem confirmação": { es: "Sin confirmación" },
  "sem confirmação": { es: "sin confirmación" },
  "pelo WhatsApp em {data} às {hora}": { es: "por WhatsApp el {data} a las {hora}" },
  "pela equipe em {data} às {hora}": { es: "por el equipo el {data} a las {hora}" },
  "Paciente confirmou": { es: "El paciente confirmó" },
  // 0447: a recepção marca "Chegou"; o Prontuário marca "Em atendimento".
  "Chegou": { es: "Llegó" },
  "Chegou {hora}": { es: "Llegó {hora}" },
  "Chegou às {hora} · marcado por {quem}": { es: "Llegó a las {hora} · marcado por {quem}" },
  "Em atendimento desde {hora}": { es: "En atención desde {hora}" },
  "Chegada registrada": { es: "Llegada registrada" },
  "Chegada desfeita": { es: "Llegada deshecha" },
  // O rótulo da timeline quando a recepção desfaz (activityLabel passa por t()).
  "Chegada desfeita (marcada por engano)": { es: "Llegada deshecha (marcada por error)" },
  // As recusas do PATCH com `arrived` (a rota as traduz com o idioma de quem chama).
  "Só alguém da equipe marca que o paciente chegou.": { es: "Solo alguien del equipo marca que el paciente llegó." },
  "Não dá para marcar a chegada: o compromisso precisa ter paciente, estar Agendado, ser de hoje e não ter mudado desde que você o abriu. Recarregue e confira.": {
    es: "No se puede marcar la llegada: la cita necesita tener paciente, estar Agendada, ser de hoy y no haber cambiado desde que la abriste. Recarga y verifica.",
  },
  "Não dá para desfazer: o paciente já está em atendimento, ou o compromisso mudou. Recarregue e confira.": {
    es: "No se puede deshacer: el paciente ya está en atención, o la cita cambió. Recarga y verifica.",
  },
  // O modelo aprovado de fora das 24h no passo de texto e de mídia do follow-up.
  "Fora das 24h, enviar este modelo aprovado": { es: "Fuera de las 24h, enviar esta plantilla aprobada" },
  "não está aprovado": { es: "no está aprobada" },
  "Dentro das 24h sai o passo como está, sem modelo. Fora delas, o número oficial só aceita modelo aprovado: sem modelo aqui, o passo não sai.": {
    es: "Dentro de las 24h el paso sale tal cual, sin plantilla. Fuera de ellas, el número oficial solo acepta plantilla aprobada: sin plantilla aquí, el paso no sale.",
  },
  "A imagem ou vídeo do passo vai no cabeçalho do modelo.": { es: "La imagen o el video del paso va en el encabezado de la plantilla." },
  // A campanha que sai como modelo aprovado (migration 0454).
  "Como a mensagem sai": { es: "Cómo sale el mensaje" },
  "Carregando os modelos do número…": { es: "Cargando las plantillas del número…" },
  "Não deu para carregar os modelos aprovados deste número. Recarregue a página antes de salvar.": { es: "No se pudieron cargar las plantillas aprobadas de este número. Recarga la página antes de guardar." },
  "Modelo aprovado — chega a qualquer pessoa da lista": { es: "Plantilla aprobada — llega a cualquier persona de la lista" },
  "Texto livre — só chega a quem falou com este número nas últimas 24 horas": { es: "Texto libre — solo llega a quien habló con este número en las últimas 24 horas" },
  "Este número ainda não tem modelo aprovado. Crie um modelo, sincronize em Configurações › Conexões e volte quando a Meta aprovar.": { es: "Este número aún no tiene plantilla aprobada. Crea una plantilla, sincronízala en Configuración › Conexiones y vuelve cuando Meta la apruebe." },
  "ainda não suportado na campanha": { es: "aún no compatible con la campaña" },
  "Fora das 24 horas o número oficial só entrega modelo aprovado pela Meta. O texto é o que a Meta aprovou; você escolhe o que vai em cada campo.": { es: "Fuera de las 24 horas el número oficial solo entrega plantilla aprobada por Meta. El texto es el que Meta aprobó; tú eliges lo que va en cada campo." },
  "Modelo com imagem, vídeo ou documento ainda não é suportado na campanha.": { es: "Las plantillas con imagen, video o documento aún no son compatibles con la campaña." },
  "Este modelo ainda não é suportado na campanha. Escolha outro.": { es: "Esta plantilla aún no es compatible con la campaña. Elige otra." },
  "Este tipo de modelo (carrossel, data ou valor) ainda não é suportado na campanha.": { es: "Este tipo de plantilla (carrusel, fecha o valor) aún no es compatible con la campaña." },
  "Preencher com": { es: "Completar con" },
  "Primeiro nome do contato": { es: "Primer nombre del contacto" },
  "Nome completo do contato": { es: "Nombre completo del contacto" },
  "Saudação (bom dia, boa tarde, boa noite)": { es: "Saludo (buenos días, buenas tardes, buenas noches)" },
  "Texto fixo": { es: "Texto fijo" },
  "O mesmo texto para todos": { es: "El mismo texto para todos" },
  "Se o contato não tiver nome, usar": { es: "Si el contacto no tiene nombre, usar" },
  "Sem palavra de reserva, quem não tiver nome no cadastro fica de fora da campanha, com o motivo na lista.": { es: "Sin palabra de reserva, quien no tenga nombre en el registro queda fuera de la campaña, con el motivo en la lista." },
  "A Meta não aceita campo vazio: quem não tiver nome no cadastro recebe esta palavra.": { es: "Meta no acepta campo vacío: quien no tenga nombre en el registro recibe esta palabra." },
  "Campanha com modelo aprovado sai só pelo número principal: o modelo é aprovado por número.": { es: "La campaña con plantilla aprobada sale solo por el número principal: la plantilla se aprueba por número." },
  "Sai como o modelo aprovado": { es: "Sale como la plantilla aprobada" },
  "Escolha o modelo inteiro: nome e idioma.": { es: "Elige la plantilla completa: nombre e idioma." },
  "Não foi possível ler os modelos deste número. Tente de novo.": { es: "No fue posible leer las plantillas de este número. Inténtalo de nuevo." },
  // Avisos ao responsável (spec 2026-12-05) — assunto novo.
  "Clínico": { es: "Clínico" },
  // Avisos ao responsável (spec 2026-12-05) — "Avisar a equipe" desativado.
  "Avisar a equipe (desativado)": { es: "Avisar al equipo (desactivado)" },
  "desativado: só avança para o próximo passo": { es: "desactivado: solo avanza al siguiente paso" },
  "Este passo foi desativado e só avança para o próximo. Os avisos de atendimento agora vão ao responsável de cada assunto, pelo WhatsApp: configure em Configurações › Distribuição de atendimento.":
    {
      es: "Este paso fue desactivado y solo avanza al siguiente. Los avisos de atención ahora van al responsable de cada asunto, por WhatsApp: configúralo en Configuración › Distribución de atención.",
    },
  // Avisos ao responsável (spec 2026-12-05) — telas de configuração.
  "WhatsApp para avisos": { es: "WhatsApp para avisos" },
  "Sem WhatsApp para avisos": { es: "Sin WhatsApp para avisos" },
  "Celular que recebe os avisos de atendimento pelo WhatsApp da clínica. Quem cadastrar o próprio número não consegue mais testar a clínica como paciente com ele: as mensagens desse número deixam de entrar no CRM.":
    {
      es: "Celular que recibe los avisos de atención por el WhatsApp de la clínica. Quien registre su propio número ya no podrá probar la clínica como paciente con él: los mensajes de ese número dejan de entrar en el CRM.",
    },
  "WhatsApp salvo.": { es: "WhatsApp guardado." },
  "Não foi possível salvar o WhatsApp. Confira o número com DDD.": {
    es: "No se pudo guardar el WhatsApp. Revisa el número con el código de área.",
  },
  "Quem resolve cada assunto": { es: "Quién resuelve cada asunto" },
  "Quando a IA abre um atendimento, a pessoa do assunto recebe a tarefa e um aviso no WhatsApp dela, enviado pelo número da clínica.": {
    es: "Cuando la IA abre una atención, la persona del asunto recibe la tarea y un aviso en su WhatsApp, enviado desde el número de la clínica.",
  },
  "Conversa que a IA passa para uma pessoa e o que não tiver dono": { es: "Conversación que la IA pasa a una persona y lo que no tenga responsable" },
  "sem WhatsApp: não recebe aviso no celular": { es: "sin WhatsApp: no recibe aviso en el celular" },
  "Não foi possível salvar os responsáveis.": { es: "No se pudieron guardar los responsables." },
  "A pessoa escolhida antes não atende mais; este assunto vai para o padrão.": {
    es: "La persona elegida antes ya no atiende; este asunto va al responsable predeterminado.",
  },
  "A pessoa escolhida antes não atende mais; ninguém recebe estes avisos.": {
    es: "La persona elegida antes ya no atiende; nadie recibe estos avisos.",
  },
  "Só quem atende (atendente, gerente ou administrador) recebe avisos. Mude o papel da pessoa antes de cadastrar o número.":
    {
      es: "Solo quien atiende (agente, gerente o administrador) recibe avisos. Cambia el rol de la persona antes de registrar el número.",
    },
  "Esta pessoa não está mais na equipe.": { es: "Esta persona ya no está en el equipo." },
  // Avisos ao responsável — "Enviar teste" do WhatsApp para avisos (rota .../whatsapp-avisos/teste).
  "Mensagem de teste enviada. Confira no celular.": { es: "Mensaje de prueba enviado. Revísalo en el celular." },
  "Não foi possível enviar o teste. Tente de novo.": { es: "No se pudo enviar la prueba. Inténtalo de nuevo." },
  "Este papel não recebe avisos. Aqui só dá para apagar o número.": {
    es: "Este rol no recibe avisos. Aquí solo se puede borrar el número.",
  },
  "Membro ativo não encontrado.": { es: "Miembro activo no encontrado." },
  "O teste vai para o número salvo; não envie número no pedido.": {
    es: "La prueba va al número guardado; no envíes número en la solicitud.",
  },
  "Já foram três testes nesta hora. Tente mais tarde.": { es: "Ya se hicieron tres pruebas en esta hora. Inténtalo más tarde." },
  "Salve o número antes de enviar o teste.": { es: "Guarda el número antes de enviar la prueba." },
  "Nenhum WhatsApp da clínica conectado para enviar o teste.": {
    es: "No hay ningún WhatsApp de la clínica conectado para enviar la prueba.",
  },
  "O WhatsApp da clínica não pode enviar agora (horário ou ritmo do número). Tente mais tarde.": {
    es: "El WhatsApp de la clínica no puede enviar ahora (horario o ritmo del número). Inténtalo más tarde.",
  },
  "O WhatsApp não confirmou o envio. Confira no celular antes de tentar de novo.": {
    es: "El WhatsApp no confirmó el envío. Revisa el celular antes de intentarlo de nuevo.",
  },
  // Rótulos de TIPOS_DE_CASO que faltavam (o cartão os passa por t() com chave dinâmica).
  "Dúvida": { es: "Duda" },
  "Pagamento": { es: "Pago" },
  "Acesso ou cadastro": { es: "Acceso o registro" },
  // Avisos ao responsável (spec 2026-12-05) — Atendimentos.
  "avisado às {hora}": { es: "avisado a las {hora}" },
  "não avisado: sem WhatsApp": { es: "no avisado: sin WhatsApp" },
  "aviso na fila do WhatsApp": { es: "aviso en la cola de WhatsApp" },
  "não avisado: o WhatsApp falhou": { es: "no avisado: falló el WhatsApp" },
  "aviso talvez enviado: o WhatsApp não confirmou": { es: "aviso quizás enviado: el WhatsApp no lo confirmó" },
  "não avisado: o número não tem WhatsApp": { es: "no avisado: el número no tiene WhatsApp" },
  "não avisado: este canal não envia avisos": { es: "no avisado: este canal no envía avisos" },
  "aviso não confirmado: expirou na fila": { es: "aviso no confirmado: expiró en la cola" },
};

/**
 * Traduz, ou devolve o próprio texto.
 *
 * Nunca lança e nunca devolve vazio: um texto sem tradução aparece em
 * português, que é exatamente o comportamento de antes desta feature. Uma
 * tradução parcial não pode deixar a tela PIOR do que estava.
 */
export function traduzir(texto: string, idioma: Idioma): string {
  if (idioma === "pt-BR") return texto;
  return DICIONARIO[texto]?.[idioma] ?? texto;
}
