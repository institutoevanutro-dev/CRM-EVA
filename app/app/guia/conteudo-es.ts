import type { Guia } from "./conteudo";

/**
 * O Guia do CRM em espanhol: tradução fiel de `conteudo-pt.ts`, com os mesmos
 * ids. Cada `**rótulo**` aqui é o que a tela mostra em espanhol, isto é,
 * `traduzir(rótuloEmPortuguês, "es")`; `tests/unit/guia-do-crm.test.ts` confere.
 */
export const GUIA_ES: Guia = {
  tela: {
    titulo: "Guía del CRM, paso a paso",
    descricao:
      "Para la recepción, los agentes, la gerencia y los profesionales. Elige un capítulo y abre un paso a la vez.",
    capitulos: "Capítulos de la guía",
    paraQueServe: "Para qué sirve",
    ondeClicar: "Dónde hacer clic",
    depois: "Qué pasa después",
    cuidado: "Cuidado",
    quemPode: "Quién puede",
    quemFaz: { sistema: "El sistema lo hace solo", equipe: "Alguien del equipo lo hace", paciente: "El paciente lo hace" },
    verCapitulo: "Capítulo",
    conferido: "Revisada con la versión 6.5.1 del CRM. Los nombres de embudos, etapas, agentes y asuntos que aparecen en tu pantalla son los que tu clínica registró.",
  },
  capitulos: [
    {
      id: "como-tudo-se-liga",
      titulo: "Cómo se conecta todo",
      resumo:
        "El camino de un paciente, desde el primer «hola» en WhatsApp hasta los mensajes después de la consulta. Cada parada dice quién actúa y en qué capítulo se explica.",
      rota: [
        {
          titulo: "El paciente escribe por WhatsApp",
          texto: "El mensaje llega por el WhatsApp de la clínica (o por Instagram, si está conectado). El contacto y la conversación aparecen en **Conversaciones**.",
          quem: "paciente",
          capitulo: "conversas",
        },
        {
          titulo: "El enrutador elige el asunto",
          texto: "Si la clínica usa un enrutador, este lee el mensaje y entrega la conversación al agente de IA correcto para ese asunto. Los asuntos y los agentes son los que tu clínica registró.",
          quem: "sistema",
          capitulo: "assistente",
        },
        {
          titulo: "La asistente atiende",
          texto: "Responde, aclara dudas y ofrece horarios. Cuando no es un caso para ella, pasa la conversación a una persona y abre un aviso para el equipo.",
          quem: "sistema",
          capitulo: "assistente",
        },
        {
          titulo: "Nace una tarjeta en el embudo",
          texto: "La tarjeta del paciente aparece en el embudo marcado como **Predeterminado** y avanza por las etapas, llevada por la asistente, por el equipo o por la Agenda.",
          quem: "sistema",
          capitulo: "funis",
        },
        {
          titulo: "Se agenda la consulta",
          texto: "Lo hace el equipo, en la **Agenda**, o la asistente, en la conversación. Si tu clínica conecta la agenda a Google Calendar, el horario también va allí.",
          quem: "equipe",
          capitulo: "agenda",
        },
        {
          titulo: "Salen los recordatorios",
          texto: "En los días y horarios definidos en cada tipo de cita. Cuando el recordatorio pide confirmación y el paciente responde SÍ, la agenda muestra **Asistencia confirmada**.",
          quem: "sistema",
          capitulo: "agenda",
        },
        {
          titulo: "Check-in en la recepción",
          texto: "Cuando el paciente llega, la recepción abre la cita y hace clic en **Llegó**. Si tu clínica usa la Historia clínica, el profesional ve allí quién está esperando.",
          quem: "equipe",
          capitulo: "agenda",
        },
        {
          titulo: "La atención",
          texto: "El profesional atiende. Si tu clínica usa la Historia clínica, la finaliza allí y la Agenda pasa a mostrar **Realizada**. Si usa Finanzas, la propuesta y los pagos quedan allí.",
          quem: "equipe",
        },
        {
          titulo: "La tarjeta llega al final",
          texto: "El equipo marca la tarjeta como ganada o perdida. Si tu clínica usa la Historia clínica y Finanzas, la decisión sobre la propuesta y el pago pueden mover la tarjeta solos.",
          quem: "sistema",
          capitulo: "funis",
        },
        {
          titulo: "Retomas después de la consulta",
          texto: "Los mensajes de seguimiento que la clínica armó en **Seguimientos** salen solos. Si tu clínica usa la Historia clínica, la invitación de regreso sale en la fecha que eligió el profesional, si no hay nada agendado.",
          quem: "sistema",
          capitulo: "follow-ups",
        },
      ],
      notaDaRota: "Si una parada automática no ocurre, el equipo la hace a mano (por ejemplo, arrastrar la tarjeta).",
      passos: [
        {
          id: "palavras",
          titulo: "Palabras que aparecen en la pantalla",
          quem: "Para todos",
          paraQueServe: "entender los nombres que usa el CRM.",
          itens: [
            { termo: "Tarjeta (lead, negocio)", texto: "La tarjeta de un paciente dentro de un embudo. La pantalla a veces dice «lead» o «negocio»." },
            { termo: "Embudo y etapa", texto: "El embudo es el tablero; las etapas son las columnas por las que pasa la tarjeta." },
            { termo: "Agente", texto: "Cada asistente de IA, con instrucciones propias para un asunto." },
            { termo: "Enrutador", texto: "Lee los mensajes del paciente y elige qué agente atiende; si el asunto cambia, puede pasarlo a otro." },
            { termo: "Seguimiento (retoma)", texto: "Mensaje automático para retomar la conversación o recordar algo." },
            { termo: "Caso", texto: "Pedido de la asistente para que alguien del equipo resuelva algo, mientras ella sigue conversando." },
            { termo: "Central de avisos", texto: "La lista de lo que necesita a una persona. Está en **Pendientes** y en la campana de arriba." },
            { termo: "Asumir / Devolver al automático", texto: "Sacar a la asistente de una conversación para que atienda una persona / dejar que la asistente vuelva." },
            { termo: "Borrador y Publicar", texto: "Borrador es un cambio guardado que todavía no vale. Publicar hace que el cambio valga para los pacientes." },
            { termo: "Código QR", texto: "El cuadrado de puntos que la cámara del celular de la clínica lee para conectar WhatsApp al CRM." },
            { termo: "LGPD", texto: "La ley brasileña de protección de datos. El paciente puede pedir una copia de sus datos o que se eliminen." },
          ],
        },
      ],
    },
    {
      id: "primeiros-passos",
      titulo: "Primeros pasos",
      resumo: "Entrar, encontrar las pantallas, saber qué permite tu rol y leer la pantalla Inicio.",
      quem: "Para todos.",
      passos: [
        {
          id: "entrar",
          titulo: "Entrar al CRM",
          quem: "Todos",
          paraQueServe: "abrir el sistema con tu cuenta.",
          ondeClicar: "página de inicio de sesión",
          passos: [
            "Abre la dirección del CRM en el navegador.",
            "Si tu clínica entra con una cuenta única, la pantalla muestra su botón: haz clic en él.",
            "Quien entra con contraseña: si la pantalla muestra **Entrar con contraseña**, haz clic en él. Después completa **Correo** y **Contraseña** y haz clic en **Entrar**.",
          ],
          depois:
            "se abre la pantalla **Inicio**. Si la sesión terminó con la pantalla abierta, entra de nuevo: vuelves a la pantalla donde estabas.",
          cuidado:
            "¿olvidaste la contraseña? Haz clic en **Olvidé mi contraseña**, escribe el correo y haz clic en **Enviar enlace de restablecimiento**. Si la pantalla dice que hubo demasiados intentos, espera unos minutos antes de intentar otra vez.",
        },
        {
          id: "menu",
          titulo: "Conocer el menú",
          quem: "Todos",
          paraQueServe: "encontrar cada pantalla del sistema.",
          ondeClicar: "barra de la izquierda (se abre al pasar el mouse). En el celular: botón **Abrir navegación**, arriba.",
          passos: [
            "Pasa el mouse por la barra de la izquierda para abrirla.",
            "Siempre a la vista: **Inicio**, **Conversaciones**, **Agenda**, **Embudos**, **Contactos** y **Pendientes**.",
            "Grupos que se abren y se cierran: **Atención y ventas**, **Asistente** y **Análisis**.",
            "Abajo: **Configuración**, la tarjeta **Mi cuenta** (tu nombre y rol, y esta guía) y **Cerrar sesión**.",
            "Para ir directo a cualquier pantalla: **Buscar pantalla** (en Mac, ⌘K) y escribe el nombre.",
          ],
          depois:
            "las pantallas de la misma familia muestran pestañas arriba. Ejemplo: **Pendientes** tiene las pestañas **Central de avisos**, **Casos**, **Radar**, **Tareas** y **Propuestas**.",
          cuidado:
            "el menú cambia de una persona a otra, según el rol y el perfil de interfaz. Si una pantalla desapareció para ti, habla con un administrador.",
        },
        {
          id: "papel",
          titulo: "Saber qué permite tu rol",
          quem: "Todos",
          paraQueServe: "entender qué puedes hacer y qué tienes que pedirle a otra persona.",
          ondeClicar: "tarjeta **Mi cuenta**, abajo en el menú. El rol aparece debajo de tu nombre.",
          itens: [
            { termo: "**Solo lectura**", texto: "Ve conversaciones, agenda, embudos y contactos. No responde ni cambia nada." },
            { termo: "**Prestador de servicios**", texto: "Ve solo su propia agenda y los pacientes vinculados. Es el rol de los profesionales." },
            { termo: "**Agente**", texto: "Responde, asume conversaciones, mueve tarjetas, agenda consultas, crea contactos y tareas, responde casos." },
            { termo: "**Gerente**", texto: "Todo lo del agente y además: une y elimina contactos, hace campañas, ve las pantallas del Asistente, el rendimiento del equipo y el historial de cambios, pausa la IA." },
            { termo: "**Administrador**", texto: "Todo lo del gerente y además: equipo e invitaciones, WhatsApp conectado, LGPD, editar y publicar los agentes de IA, desbloquear contactos." },
          ],
          depois:
            "quien está arriba ve todo lo que ve el rol de abajo. En esta guía, «Agente o superior» quiere decir Agente, Gerente o Administrador.",
          cuidado:
            "la pantalla **403 — Sin permiso** solo quiere decir que tu rol no abre esa área. Haz clic en **Volver** y pídeselo a quien tiene el rol.",
        },
        {
          id: "inicio",
          titulo: "Leer la pantalla Inicio",
          quem: "Todos (la gerencia ve más bloques)",
          paraQueServe: "ver en un solo lugar lo que necesita de ti hoy.",
          ondeClicar: "**Inicio** (es la primera pantalla después de entrar)",
          passos: [
            "Lee el bloque **Mi día**.",
            "**Pacientes esperando respuesta** lleva a Conversaciones.",
            "**Agenda de hoy de la clínica** (recepción y gerencia) o **Mi agenda de hoy** (profesional) lleva a la Agenda.",
            "**Avisos, separados por asunto** lleva a la Central de avisos.",
            "**Mis tareas** muestra lo que es tuyo para hoy. Si no hay ninguna, aparece **No tienes tareas para hoy.**",
            "Gerente y Administrador ven también **Visión de la clínica** y **Gestión**.",
          ],
          depois:
            "cada tarjeta abre la pantalla correcta. Cuando la IA está pausada, todos ven una franja de aviso arriba en Inicio.",
          cuidado:
            "**No se pudo cargar este panel.** o **No pude cargar este bloque.** no quiere decir cero: recarga la página. Si falla la pantalla entera, haz clic en **Intentar de nuevo**.",
        },
        {
          id: "duas-etapas",
          titulo: "Activar la verificación en dos pasos",
          quem: "Todos. Opcional, a menos que la clínica la exija.",
          paraQueServe: "proteger tu cuenta con un código que solo existe en tu celular.",
          ondeClicar: "**Mi cuenta** › **Seguridad**",
          passos: [
            "En la tarjeta **Verificación en dos pasos**, haz clic en **Activar**.",
            "Haz clic en **Iniciar configuración**.",
            "Escanea el código QR con una aplicación de autenticación (Google Authenticator, Authy, 1Password o Bitwarden).",
            "Escribe el código de 6 dígitos y haz clic en **Confirmar**.",
            "Guarda los 10 códigos de recuperación (**Copiar todos**), marca **Guardé mis códigos en un lugar seguro.** y haz clic en **Finalizar**.",
          ],
          depois: "en cada inicio de sesión el CRM pide el código de la aplicación.",
          cuidado:
            "guarda los códigos de recuperación fuera del celular. Cada uno vale una vez, y no vuelven a aparecer.",
        },
        {
          id: "notificacoes",
          titulo: "Elegir cómo recibir avisos",
          quem: "Todos",
          paraQueServe: "recibir aviso de mensaje nuevo, de conversación que necesita a una persona y de menciones.",
          ondeClicar: "**Mi cuenta** › **Notificaciones**",
          passos: [
            "Para cada categoría, marca **En pantalla** y/o **Notificación**.",
            "Categorías: **Conversación que necesita a una persona**, **Mensaje nuevo**, **Lead asignado a ti**, **Lead ganado**, **Lead perdido**, **Te mencionaron**.",
            "Si quieres, cambia el sonido en **Sonidos de los avisos**.",
          ],
          depois: "las elecciones valen solo en este aparato y en este navegador.",
          cuidado:
            "si el navegador bloqueó las notificaciones, permítelas en la configuración del sitio y recarga la página. En el iPhone, agrega el sitio a la pantalla de inicio y ábrelo desde allí.",
        },
      ],
    },
    {
      id: "conversas",
      titulo: "Conversaciones",
      resumo:
        "Aquí están las conversaciones de WhatsApp e Instagram. La asistente de IA y el equipo atienden lado a lado: cuando una persona asume, la asistente se detiene en esa conversación.",
      quem: "Todos ven. Para responder, hay que ser Agente o superior.",
      passos: [
        {
          id: "encontrar",
          titulo: "Encontrar una conversación",
          quem: "Todos",
          paraQueServe: "encontrar a quien está esperando respuesta.",
          ondeClicar: "**Conversaciones** › pestaña **Todas** o **Mías**",
          passos: [
            "**Todas** muestra todo; **Mías**, las tuyas que todavía no terminaron.",
            "En **Más** están **Cerradas**, **Archivadas**, **Automático** (las que la IA atiende ahora) y **Comentarios**.",
            "Haz clic en **No leídos** para ver solo lo que nadie abrió.",
            "Para buscar, escribe nombre, teléfono o un fragmento del último mensaje.",
            "Haz clic en la fila para abrir la conversación.",
          ],
          depois:
            "el robot en la fila indica que el último mensaje fue de la IA. La conversación que atendió la IA queda sin leer hasta que alguien la abra.",
          cuidado:
            "la conversación sin responsable queda en **Todas**. El agente puede no ver las conversaciones de sus compañeros: depende de la regla **Qué ve cada agente**.",
        },
        {
          id: "responder",
          titulo: "Responder al paciente",
          quem: "Agente o superior",
          paraQueServe: "enviar mensaje, foto, documento o audio al paciente.",
          ondeClicar: "conversación abierta › campo de abajo, en el modo **Responder**",
          passos: [
            "Verifica que el modo sea **Responder** y que el pie diga **Para:** y el nombre del paciente.",
            "Escribe. Enter envía; Shift + Enter salta de línea.",
            "Para adjuntar, haz clic en el botón +: **Fotos y vídeos**, **Documento** o **Contacto**. También se puede pegar una imagen.",
            "Para audio: **Grabar audio** y después **Enviar audio**.",
          ],
          depois:
            "los ticks muestran Enviado, Entregado y Leído. Cuando alguien del equipo responde (desde la pantalla o desde el celular de la clínica), la asistente deja de responder en esa conversación por un tiempo. La gerencia define cuánto. Cada nueva respuesta del equipo reinicia la cuenta.",
          cuidado:
            "**Contacto bloqueado — envío de mensajes deshabilitado.** quiere decir que el paciente pidió no recibir mensajes (mira el capítulo Contactos).",
        },
        {
          id: "resposta-rapida",
          titulo: "Usar una respuesta rápida",
          quem: "Agente o superior",
          paraQueServe: "responder más rápido con un texto ya listo.",
          ondeClicar: "campo de mensaje › escribe / o abre la barra **Respuestas rápidas**",
          passos: [
            "Escribe / y el atajo (por ejemplo, /hola) y elige la respuesta.",
            "O abre la barra **Respuestas rápidas** y usa la búsqueda.",
            "Haz clic en la respuesta: el texto va al campo.",
            "Léelo, ajústalo si hace falta y envía.",
          ],
          depois: "{{primeiro_nome}} y {{nome}} se convierten en el nombre del paciente.",
          cuidado: "si el contacto no tiene nombre en el CRM, el envío queda trabado hasta que edites el texto.",
        },
        {
          id: "criar-resposta",
          titulo: "Crear una respuesta rápida",
          quem: "Agente o superior. Compartir: Gerente o superior.",
          paraQueServe: "guardar un texto que envías siempre.",
          ondeClicar: "**Atención y ventas** › **Respuestas rápidas** › **Nueva respuesta**",
          passos: [
            "En **Título**, empieza por el asunto, por ejemplo «ATENCIÓN · Saludo».",
            "En **Mensaje**, escribe el texto. Usa {{primeiro_nome}} para el nombre del paciente.",
            "Si quieres, crea un **Atajo (opcional)** (por ejemplo, hola).",
            "Gerente: marca **Compartir con el equipo** si todos deben usarla.",
            "Haz clic en **Crear respuesta**.",
          ],
          depois: "la respuesta aparece en la barra y en el atajo / de las conversaciones.",
          cuidado: "**Compartir con el equipo** no cambia después de crear la respuesta.",
        },
        {
          id: "assumir",
          titulo: "Asumir una conversación de la asistente",
          quem: "Agente o superior",
          paraQueServe: "sacar a la asistente de la conversación para que atienda una persona.",
          ondeClicar: "conversación abierta › botón ⋯ (**Acciones de la conversación**) › **Asumir**",
          passos: [
            "Abre la conversación.",
            "Haz clic en el botón ⋯ del encabezado.",
            "Haz clic en **Asumir**.",
            "Responde al paciente.",
          ],
          depois:
            "pasas a ser responsable y la asistente queda en silencio en esta conversación hasta que alguien la devuelva al automático. La tarjeta del paciente también pasa a ser tuya.",
          cuidado:
            "**Otro agente ya lo asumió.** quiere decir que alguien llegó antes. Si la conversación ya tiene responsable y solo quieres callar a la asistente, usa **Pausar el automático**.",
        },
        {
          id: "devolver",
          titulo: "Devolver la conversación a la asistente",
          quem: "Agente o superior",
          paraQueServe: "dejar que la asistente vuelva a responder después de que resolviste.",
          ondeClicar: "⋯ › **Dejar al automático** (si la conversación es tuya) o **Devolver al automático**",
          passos: [
            "Termina lo que tenías que hablar con el paciente.",
            "Haz clic en ⋯.",
            "Haz clic en **Dejar al automático** o **Devolver al automático**.",
          ],
          depois: "dejas de ser responsable y la asistente vuelve a responder los próximos mensajes.",
          cuidado:
            "si el contacto está marcado **Siempre atención humana**, quita la marca en la ficha del contacto antes. Sin eso, la pantalla no deja devolverla.",
        },
        {
          id: "transferir",
          titulo: "Transferir, recordar después o cerrar",
          quem: "Agente o superior",
          paraQueServe: "pasar la conversación a un compañero, volver a ella más tarde o cerrarla.",
          ondeClicar: "⋯ › **Transferir**, **Recordar** o **Cerrar conversación**",
          passos: [
            "Transferir: elige a la persona en **Transferir a**, escribe el motivo si quieres y haz clic en **Transferir**.",
            "Recordar: elige **En 1 hora**, **En 3 horas** o **En 24 horas**.",
            "Cerrar: haz clic en **Cerrar conversación** y confirma.",
          ],
          depois:
            "la transferencia es inmediata y se avisa al compañero. En «Recordar», si el paciente no responde en el plazo, la conversación se reabre y aparece el aviso **Lead não respondeu no prazo**; no se le envía nada al paciente. La conversación cerrada vuelve si el paciente escribe de nuevo, y la asistente puede responder.",
          cuidado: "**Archivar** también cierra la atención y guarda la conversación en el historial. Si el paciente vuelve a escribir, la conversación regresa.",
        },
        {
          id: "nota",
          titulo: "Escribir una nota interna",
          quem: "Agente o superior",
          paraQueServe: "dejar un recado para el equipo dentro de la conversación, sin que el paciente lo vea.",
          ondeClicar: "campo de abajo › modo **Nota interna**",
          passos: [
            "Cambia el modo a **Nota interna**.",
            "Escribe el recado. Para llamar a un compañero, escribe @ y elige el nombre.",
            "Envía.",
          ],
          depois:
            "la nota aparece en medio de la conversación con **Nota interna · solo la ve el equipo**. El compañero mencionado recibe una notificación.",
          cuidado:
            "antes de enviar, mira el pie. **Para:** y el nombre va al paciente; **Nota interna · solo la ve el equipo** queda en el equipo.",
        },
        {
          id: "nova-conversa",
          titulo: "Empezar una conversación nueva",
          quem: "Agente o superior",
          paraQueServe: "escribir primero a alguien que todavía no envió mensajes.",
          ondeClicar: "**Conversaciones** › **Iniciar conversación**",
          passos: [
            "En **Para quién**, escribe el teléfono o el nombre del contacto.",
            "Si es un contacto nuevo, completa el nombre.",
            "Escribe el **Primer mensaje**.",
            "Haz clic en **Crear conversación**.",
          ],
          depois: "la conversación se abre ya asignada a ti, y la asistente no asume esa atención.",
          cuidado: "**Este número no tiene WhatsApp.** quiere decir que el número está mal o no usa WhatsApp.",
        },
        {
          id: "ocultar",
          titulo: "Sacar de la lista a quien no es paciente",
          quem: "Agente o superior. Traer de vuelta: Gerente o superior.",
          paraQueServe: "ocultar contactos personales o de proveedores de las conversaciones y de los conteos.",
          ondeClicar: "⋯ › **Ocultar de Conversaciones**",
          passos: ["Abre la conversación de la persona.", "Haz clic en ⋯ › **Ocultar de Conversaciones** y confirma."],
          depois:
            "la persona sale de la lista, la asistente no responde y no le sale ningún mensaje automático. No se borra nada.",
          cuidado: "solo un gerente la trae de vuelta, en **Conversaciones** › **Más** › **Ocultos** › **Mostrar en Conversaciones**.",
        },
      ],
    },
    {
      id: "assistente",
      titulo: "Asistente de IA y enrutador",
      resumo:
        "La asistente virtual de la clínica está hecha de agentes de IA. Si la clínica usa un enrutador, este lee los mensajes del paciente y elige qué agente atiende; si el asunto cambia, puede pasarlo a otro. Cada agente sigue sus propias instrucciones.",
      quem: "El grupo Asistente del menú aparece para Gerente y Administrador. Solo el Administrador edita, prueba y publica.",
      passos: [
        {
          id: "como-responde",
          titulo: "Cómo responde la asistente",
          quem: "Gerente o superior",
          paraQueServe: "saber quién atiende cada asunto y dónde ver lo que hizo la asistente.",
          ondeClicar: "**Asistente** › **Agentes**",
          passos: [
            "Abre **Asistente** › **Agentes**. La lista muestra los agentes de tu clínica.",
            "Los que están activos tienen la etiqueta **Publicado**.",
            "Haz clic en un agente para ver la configuración (el Gerente solo lee).",
            "En la pestaña **Ejecuciones**, mira lo que hizo en cada atención.",
          ],
          depois:
            "antes de responder, el agente consulta los materiales de Conocimiento marcados para él. Con **Responder sin IA** activado (**Asistente** › **Conocimiento** › **Preguntas frecuentes**), las preguntas claras y cortas registradas allí reciben la respuesta lista, sin IA, marcada **Respuesta lista** en la conversación.",
          cuidado:
            "un agente con la etiqueta **Pausado**, **Borrador** o **Archivado** no le responde a nadie. Cambiar sus instrucciones no cambia la atención.",
        },
        {
          id: "roteador",
          titulo: "Ver y probar el enrutador por asunto",
          quem: "Ver y probar: Gerente o superior. Editar: Administrador.",
          paraQueServe: "verificar a qué agente iría una frase de un paciente.",
          ondeClicar: "**Asistente** › **Enrutadores** › el enrutador activo",
          passos: [
            "Abre el enrutador activo de tu clínica.",
            "En **Intenciones**, cada asunto muestra el **Agente que atiende** y **Cuándo elegir esta intención**.",
            "En la tarjeta **Probar clasificación**, escribe una frase real de paciente en **Mensaje de prueba**.",
            "Haz clic en **Probar clasificación**.",
            "Lee **Intención**, **Confianza** y **Agente que atendería**.",
          ],
          depois:
            "no cambia nada en las conversaciones reales. Cuando el enrutador no tiene suficiente certeza, la conversación cae en la atención predeterminada.",
          cuidado: "la prueba usa lo que está guardado. Activar o desactivar el enrutador vale al instante, para todo el número.",
        },
        {
          id: "passa-para-pessoa",
          titulo: "Cuando la asistente pasa a una persona",
          quem: "Agente o superior",
          paraQueServe: "tomar la conversación que la asistente no debe seguir sola.",
          ondeClicar: "**Pendientes** › **Central de avisos** (o la campana de arriba)",
          antes: [
            "La asistente pasa la conversación cuando el paciente pide una persona (o escribe una palabra que llama a una persona), cuando ella cree que es mejor pasarla, cuando el paciente está molesto, cuando el asunto es jurídico o de reembolso, o cuando se alcanza el límite de gasto de la IA.",
          ],
          passos: [
            "Abre el asunto **Conversaciones que necesitan a una persona**: los avisos aparecen debajo de él.",
            "Haz clic en **Ver contacto** y, en la ficha, haz clic en **Conversar**.",
            "Haz clic en ⋯ › **Asumir** y responde al paciente.",
            "¿Resuelto? Si la asistente debe seguir, usa **Devolver al automático**.",
            "Vuelve a la Central y haz clic en **Marcar resuelto**.",
          ],
          depois: "la asistente queda en silencio en esta conversación hasta que alguien la devuelva al automático.",
          cuidado: "marcar el aviso como resuelto no le responde al paciente. Si nadie asume, se queda esperando.",
        },
        {
          id: "testar-publicar",
          titulo: "Probar antes de publicar un cambio",
          quem: "Solo Administrador",
          paraQueServe: "cambiar las instrucciones de un agente sin arriesgar la atención real.",
          ondeClicar: "**Asistente** › **Agentes** › agente › pestañas **Configuración** y **Prueba**",
          passos: [
            "En la pestaña **Configuración**, cambia el texto en **Sus instrucciones** y haz clic en **Guardar borrador**. No cambia nada en producción.",
            "En la pestaña **Prueba**, escribe en **Mensaje del cliente (ejemplo)** una frase real: precio, horario, queja, pedido para hablar con una persona.",
            "Haz clic en **Ejecutar prueba** y lee la respuesta y las verificaciones.",
            "Repite con tres o cuatro frases diferentes.",
            "Todo bien: haz clic en **Publicar** (el botón muestra el número de la versión) y confirma.",
            "Quedó peor: pestaña **Historial** › **Volver a esta versión** en la versión anterior.",
          ],
          depois: "la versión publicada vale para los próximos mensajes. La anterior queda guardada en el historial.",
          cuidado:
            "la prueba usa la versión guardada, no lo que está solo en la pantalla. Gasta créditos de la IA y no envía nada por WhatsApp.",
        },
        {
          id: "ensinar",
          titulo: "Enseñarle a la asistente",
          quem: "Gerente o superior",
          paraQueServe: "darle a la asistente información correcta sobre la clínica.",
          ondeClicar: "**Asistente** › **Conocimiento** › pestañas **Materiales** o **Preguntas frecuentes**",
          passos: [
            "Materiales: haz clic en **Agregar material** y elige el tipo: **Preguntas y respuestas** o **Documento**.",
            "Ponle un nombre, sube el archivo (PDF, Markdown o texto) o pega el texto, y haz clic en **Agregar al acervo**.",
            "Preguntas frecuentes: haz clic en **Nueva pregunta frecuente**.",
            "Completa **Título**, **Respuesta** y las **Formas de preguntar (una por línea)** y guarda.",
          ],
          depois:
            "el material solo vale para el agente que lo marcó en **Qué consulta antes de responder**, después de publicarlo. Con **Responder sin IA** activado, la pregunta frecuente sale igual, sin IA, cuando el mensaje es corto y de un solo asunto.",
          cuidado:
            "nunca pongas datos de pacientes en los materiales. La pestaña **Memoria** vale al instante para todos los agentes, en todas las conversaciones.",
        },
        {
          id: "pausar-ia",
          titulo: "Pausar la IA en toda la clínica",
          quem: "Gerente o Administrador",
          paraQueServe: "detener a la asistente de una vez en una emergencia (respuestas equivocadas, problema en el sistema).",
          ondeClicar: "**Inicio** › franja **La IA está atendiendo con normalidad.** › **Pausar la IA**",
          passos: [
            "Abre **Inicio**.",
            "Haz clic en **Pausar la IA**.",
            "Confirma en **¿Pausar la IA en todas las conversaciones?**.",
            "Para volver, haz clic en **Reactivar la IA**.",
          ],
          depois:
            "ningún agente responde y los seguimientos esperan (no se pierden). Los mensajes quedan para el equipo. Los recordatorios de la agenda siguen saliendo. Todos ven la franja de IA pausada.",
          cuidado: "mientras la IA esté pausada, alguien del equipo tiene que responder todas las conversaciones.",
        },
      ],
    },
    {
      id: "funis",
      titulo: "Embudos",
      resumo:
        "Cada embudo es un tablero de columnas. Cada paciente es una tarjeta que avanza de izquierda a derecha hasta ganarse o perderse.",
      quem: "Todos ven. Mover, ganar y perder: Agente o superior.",
      passos: [
        {
          id: "os-funis",
          titulo: "Los embudos de tu clínica",
          quem: "Todos",
          paraQueServe: "saber para qué sirve cada tablero y cuáles son las etapas.",
          ondeClicar: "**Embudos** › haz clic en el nombre del embudo",
          antes: [
            "Los embudos y las etapas son los que armó tu clínica: cada clínica tiene sus propios nombres. En general hay un embudo para quien quiere agendar una consulta y otros para lo que viene después (propuesta, seguimiento, socios). Toda etapa final es de ganancia o de pérdida.",
          ],
          passos: [
            "Abre **Embudos** y haz clic en el nombre de un embudo.",
            "Alterna entre **Tablero** y **Calendario**.",
            "Filtra por **Responsable**, **Situación**, **Etiqueta** o **Solo atrasados**.",
            "Con dos o más embudos, cambia por el nombre del embudo, arriba.",
          ],
          depois:
            "el tablero muestra ganados y perdidos solo de los últimos 30 días; **Ver más** trae los antiguos. En la lista de embudos, la etiqueta **Predeterminado** marca dónde nace la tarjeta de quien escribe por primera vez.",
          cuidado: "quien crea o cambia embudos y etapas es la gerencia, en **Configuración** › **Etapas del embudo**.",
        },
        {
          id: "mover",
          titulo: "Mover una tarjeta de etapa",
          quem: "Agente o superior",
          paraQueServe: "mostrar en qué punto está el paciente.",
          ondeClicar: "tablero del embudo › arrastra la tarjeta, o ⋯ de la tarjeta › **Mover a**",
          passos: [
            "Arrastra la tarjeta a la columna correcta.",
            "Sin arrastrar: haz clic en ⋯ en la tarjeta › **Mover a** › elige la etapa.",
            "Varias a la vez: marca las tarjetas y, en la barra de abajo, haz clic en **Mover a…**.",
          ],
          depois: "el cambio queda registrado en la línea de tiempo de la tarjeta.",
          cuidado:
            "para llevarla a otro embudo no se arrastra. Usa ⋯ › **Llevar a otro embudo**: la tarjeta nace en el otro embudo, en la etapa elegida (sin elección, en la primera etapa abierta), y la de aquí se cierra como perdida, con el motivo «Otro» (cuenta en las pérdidas).",
        },
        {
          id: "ganho-perda",
          titulo: "Marcar ganancia o pérdida",
          quem: "Agente o superior",
          paraQueServe: "cerrar la tarjeta con el resultado correcto, para que los números de la clínica sean correctos.",
          ondeClicar: "⋯ de la tarjeta › **Marcar como ganado** o **Marcar como perdido**",
          passos: [
            "Ganancia: haz clic en ⋯ › **Marcar como ganado**. La tarjeta va a la etapa de ganancia del embudo.",
            "Pérdida: haz clic en ⋯ › **Marcar como perdido**, elige el **Motivo** en la lista y haz clic en **Confirmar**.",
          ],
          depois: "la tarjeta se cierra y cuenta en los informes de ventas y de pérdidas.",
          cuidado:
            "arrastrar a la columna de pérdida no funciona, porque falta el motivo. Si el motivo no está en la lista, pídele al Administrador que lo registre en **Configuración** › **Etapas del embudo**.",
        },
        {
          id: "card",
          titulo: "Abrir, editar o crear una tarjeta",
          quem: "Agente o superior",
          paraQueServe: "ver el historial del paciente en el embudo, anotar el próximo paso o crear una tarjeta a mano.",
          ondeClicar: "haz clic en la tarjeta (abre la ficha a la derecha). Para crear: botón de nueva tarjeta arriba del tablero",
          passos: [
            "Abrir: haz clic en la tarjeta. La ficha muestra **Abrir en la pantalla de Conversaciones**, **Datos del negocio**, **Tareas** y **Línea de tiempo**.",
            "Editar: cambia valor, etiquetas o campos en **Datos del negocio** y haz clic en **Guardar**.",
            "Cambiar el responsable: ⋯ › **Responsable** › persona, agente o **Sin responsable**.",
            "Crear: haz clic en el botón de nueva tarjeta (el nombre cambia según el embudo), elige el contacto, la etapa y haz clic en **Criar lead**.",
          ],
          depois: "la tarea creada en la ficha también aparece en Pendientes › Tareas.",
          cuidado: "una tarjeta sin contacto no recibe WhatsApp ni entra en las automatizaciones.",
        },
        {
          id: "move-sozinho",
          titulo: "Qué mueve la tarjeta sola",
          quem: "Para que todos sepan",
          paraQueServe: "entender por qué una tarjeta cambió de lugar sin que nadie la arrastrara.",
          ondeClicar: "haz clic en la tarjeta › **Línea de tiempo** (muestra quién la movió)",
          itens: [
            { termo: "Conversación nueva", texto: "la tarjeta nace en el embudo marcado **Predeterminado**, en la primera etapa. Si la clínica marcó un embudo como **Clientes**, la tarjeta de quien ya es cliente nace en él." },
            { termo: "La asistente", texto: "mueve la tarjeta a medida que avanza la atención, en los embudos en que tiene permiso. Nunca marca pérdida: esa es una decisión de una persona." },
            { termo: "Pedido para dejar de recibir mensajes", texto: "la tarjeta abierta se cierra como perdida, con el motivo **Pidió no recibir mensajes**." },
            { termo: "Agenda", texto: "si el embudo tiene etapas creadas con los nombres «Agendamento solicitado», «Agendado» o «Compareceu» (así, en portugués), la tarjeta va a ellas cuando se agenda la consulta (incluso al **Confirmar** una solicitud de horario) y cuando la recepción registra **Asistió**. Solo hacia adelante: la tarjeta nunca vuelve de etapa, y una tarjeta perdida no se mueve." },
            { termo: "Historia clínica y Finanzas", texto: "si tu clínica usa los dos, la decisión sobre la propuesta y el primer pago pueden mover la tarjeta a las etapas acordadas en la instalación." },
          ],
          passos: ["Abre la tarjeta y lee la **Línea de tiempo**.", "Si la tarjeta no avanzó cuando debía, muévela tú."],
          cuidado: "cancelar, faltar y reprogramar en la Agenda no mueven la tarjeta.",
        },
      ],
    },
    {
      id: "agenda",
      titulo: "Agenda, recordatorios y check-in",
      resumo:
        "La Agenda del CRM es donde el equipo agenda, confirma y recibe a los pacientes. Si tu clínica usa Google Calendar, Clinicorp o la Historia clínica, también leen o reciben los horarios de aquí.",
      quem: "Todos ven (el Prestador de servicios ve solo su propia agenda). Agendar, reprogramar y hacer check-in: Agente o superior.",
      passos: [
        {
          id: "ver",
          titulo: "Ver la agenda",
          quem: "Todos",
          paraQueServe: "ver quién viene, con quién y a qué hora.",
          ondeClicar: "**Agenda**",
          passos: [
            "Usa las flechas y **Hoy** para cambiar de período.",
            "Elige **Día**, **Semana** o **Mes**.",
            "En la fila de profesionales, elige un nombre o **Todos**.",
            "Haz clic en una cita para abrir los detalles.",
          ],
          depois:
            "las marcas en la cita indican la situación: **Asistencia confirmada**, **Llegó**, **En atención**, **Sin confirmación**, **Conflicto de horario**, **Sin recordatorio**, **Falta el nombre completo**.",
          cuidado:
            "**Sin confirmación** quiere decir que el paciente no respondió SÍ al recordatorio. Conviene llamar o enviar un mensaje.",
        },
        {
          id: "marcar",
          titulo: "Agendar una consulta",
          quem: "Agente o superior",
          paraQueServe: "reservar el horario de un paciente.",
          ondeClicar: "**Agenda** › **Nueva cita** (o haz clic en un horario libre, o en **Agendar consulta** en la ficha del contacto)",
          passos: [
            "Elige **Profesional** y **Procedimiento**.",
            "En **Paciente nuevo** o **Paciente recurrente**, busca al paciente por nombre o teléfono. Si no lo encuentras, crea el registro.",
            "Paciente nuevo: completa **Quién convirtió** y **Origen del lead**.",
            "En **Cuándo**, elige el día y un horario libre.",
            "Si hace falta, escribe la **Observación**.",
            "En **Agendada por**, elige **Mensaje** o **Llamada**.",
            "Haz clic en **Confirmar**.",
          ],
          depois:
            "aparece **Agendado.**. Los recordatorios quedan programados según el tipo de cita y, si la agenda está conectada a Google Calendar, el horario va allí.",
          cuidado:
            "verifica el nombre completo del paciente. Sin él, la cita muestra **Falta el nombre completo** y el botón **Guardar nombre**; si tu clínica usa la Historia clínica, no abre la atención sin el nombre.",
        },
        {
          id: "remarcar",
          titulo: "Reprogramar o cancelar",
          quem: "Agente o superior",
          paraQueServe: "cambiar el horario o liberar el lugar.",
          ondeClicar: "**Agenda** › haz clic en la cita › **Reprogramar** o **Cancelar**",
          passos: [
            "Reprogramar: haz clic en **Reprogramar**, elige el nuevo día y horario y haz clic en **Confirmar reprogramación**.",
            "Reprogramar arrastrando: arrastra la cita a otro horario y haz clic en **Reprogramar** en la pregunta.",
            "Cancelar: haz clic en **Cancelar**, escribe el motivo y haz clic en **Cancelar cita**.",
          ],
          depois: "cancelar deja el horario libre de nuevo.",
          cuidado:
            "reprogramar no envía ningún mensaje solo. Avísale al paciente el nuevo horario. Reprogramar borra la **Asistencia confirmada** (el paciente tiene que confirmar de nuevo) y, si es para otro día, también el «Llegó».",
        },
        {
          id: "confirmar",
          titulo: "Confirmar la asistencia",
          quem: "Agente o superior",
          paraQueServe: "saber quién viene de verdad.",
          ondeClicar: "**Agenda** › cita › **El paciente confirmó**",
          passos: [
            "Quien responde SÍ al recordatorio queda confirmado solo.",
            "Si el paciente confirmó por llamada o en otra conversación, abre la cita.",
            "Haz clic en **El paciente confirmó**.",
          ],
          depois: "la cita muestra **Asistencia confirmada**, por el equipo o por WhatsApp, con fecha y hora.",
          cuidado:
            "solo cuenta si el mensaje entero es la confirmación («sí», «confirmo», «sí voy», 👍). «Sí, pero…» no confirma. El sistema no le responde al paciente: quien responde es la asistente o el equipo.",
        },
        {
          id: "check-in",
          titulo: "Check-in: el paciente llegó",
          quem: "Agente o superior (recepción)",
          paraQueServe: "avisarle al profesional que el paciente está en la clínica.",
          ondeClicar: "**Agenda** › cita de hoy › **Llegó**",
          passos: [
            "Abre la Agenda en el día de hoy.",
            "Haz clic en la cita del paciente.",
            "Haz clic en **Llegó**.",
            "¿Marcaste al paciente equivocado? Haz clic en **Deshacer** mientras todavía no haya entrado en atención.",
          ],
          depois:
            "la cita muestra la hora de llegada y quién hizo clic. Si tu clínica usa la Historia clínica, el profesional ve allí quién está esperando; al empezar, la Agenda muestra **En atención** y, al finalizar, **Realizada**.",
          cuidado: "el botón **Llegó** solo aparece el día de la consulta, en una cita agendada y con paciente.",
        },
        {
          id: "compareceu",
          titulo: "Registrar quién vino y quién faltó",
          quem: "Agente o superior",
          paraQueServe: "dejar la agenda correcta después del horario.",
          ondeClicar: "**Agenda** › cita que ya pasó › **Asistió** o **No asistió**",
          passos: ["Abre la cita después de la hora de inicio.", "Haz clic en **Asistió** o **No asistió**."],
          depois:
            "la inasistencia registrada libera el horario. Una inasistencia confirmada puede iniciar el seguimiento para recuperar al paciente, si la clínica armó ese seguimiento.",
          cuidado: "que pase el horario no marca la inasistencia sola. Alguien del equipo tiene que registrarla.",
        },
        {
          id: "bloquear",
          titulo: "Bloquear un horario",
          quem: "El horario propio: Agente o superior. El de otra persona: Gerente o superior.",
          paraQueServe: "sacar de la oferta un horario de reunión, curso o descanso.",
          ondeClicar: "**Agenda** › **Nueva cita** › pestaña **Bloquear horario**",
          passos: [
            "Elige el **Profesional**.",
            "Completa **A partir del** y, si es más de un día, **Hasta el día**.",
            "Marca **Día completo** o indica la hora de inicio y de fin.",
            "Escribe un comentario (reunión, curso, almuerzo).",
            "Haz clic en **Guardar bloqueo**.",
          ],
          depois: "el horario deja de ofrecerse, en la pantalla y por la asistente. Lo que ya estaba agendado sigue agendado.",
          cuidado: "cada bloqueo vale como máximo 62 días.",
        },
        {
          id: "lembretes",
          titulo: "Cómo funcionan los recordatorios de consulta",
          quem: "Ver: todos. Cambiar: Gerente o superior.",
          paraQueServe: "saber cuándo recibe aviso el paciente y dónde se cambia.",
          ondeClicar: "**Configuración** › **Tipos de cita** › tipo › **Editar** › **Cuándo avisar**",
          antes: [
            "Cada tipo de cita tiene sus propios avisos: cuántos días antes, a qué hora y si el aviso le pide al paciente que responda SÍ. Los de tu clínica están en esa pantalla.",
          ],
          passos: [
            "Abre el tipo de cita y haz clic en **Editar**.",
            "En **Cuándo avisar**, mira **En día y hora fijos**: días antes (0 = el mismo día, 1 = el día anterior), hora y si pide el SÍ.",
            "Lee la **Vista previa** del mensaje antes de cambiar cualquier cosa.",
          ],
          depois: "el recordatorio sale solo por WhatsApp y sigue saliendo aunque la IA esté pausada.",
          cuidado:
            "si la consulta se agendó después de la hora de un aviso, ese aviso no sale. Un aviso con más de 6 horas de atraso tampoco sale. El paciente que pidió no recibir mensajes queda **Sin recordatorio**.",
        },
      ],
    },
    {
      id: "follow-ups",
      titulo: "Seguimientos (mensajes automáticos)",
      resumo:
        "Los seguimientos son mensajes que salen solos para retomar la conversación o recordar algo. La pantalla está en Asistente › Seguimientos.",
      quem: "Ver, crear y cancelar: Gerente o superior.",
      passos: [
        {
          id: "no-ar",
          titulo: "Las retomas que están activas",
          quem: "Para que todos sepan",
          paraQueServe: "saber qué mensajes recibe el paciente sin que nadie los envíe.",
          ondeClicar: "**Asistente** › **Seguimientos** › pestaña **Flujos**",
          antes: [
            "Cada clínica arma sus flujos. Los más comunes: retomar la conversación que se enfrió, recordar un procedimiento y acompañar al paciente después de la consulta. No los confundas con los recordatorios del tipo de cita (capítulo Agenda).",
            "Si tu clínica usa la Historia clínica, también salen solos, a partir de ella: el cuestionario antes de la primera consulta, la invitación de regreso en la fecha que eligió el profesional (si no hay nada agendado) y el aviso de las fechas del tratamiento después del pago.",
          ],
          passos: [
            "Abre **Asistente** › **Seguimientos**.",
            "En la pestaña **Flujos**, mira la etiqueta de cada uno: **Activo**, **Borrador** o **Desactivado**.",
            "Cada tarjeta dice qué pasa cuando el equipo asume: pausa, cancela o sigue.",
          ],
          depois: "un flujo en **Borrador** o **Desactivado** no envía nada.",
          cuidado:
            "ninguna retoma sale para quien pidió parar. Fuera del horario de envío, el mensaje espera la próxima apertura. Con la IA pausada, esperan.",
        },
        {
          id: "silencio",
          titulo: "El seguimiento de silencio lee la conversación antes",
          quem: "Para que todos sepan. Configurar: Gerente o superior.",
          paraQueServe: "no enviar «¿y?, ¿agendamos?» a quien ya agendó, ya pagó o quedó en volver.",
          ondeClicar: "**Asistente** › **Seguimientos** › flujo de silencio › **Disparador**",
          antes: [
            "Antes del primer mensaje de un seguimiento de silencio, la IA lee la conversación. Si el contacto ya agendó, ya pagó o envió el comprobante, no sale nada. Si hay una promesa dentro del plazo (quedó en pagar, en dar respuesta, pidió hablar otro día), espera y vuelve a leer en el momento acordado. Quien solo dejó de responder recibe el mensaje como antes.",
          ],
          passos: [
            "En **Público de este flujo (opcional)**, describe para quién es el flujo. Quien está fuera no recibe nada.",
            "En **Etiqueta para quien está fuera del público (opcional)**, elige la etiqueta que recibe el contacto de fuera.",
            "Para retomar solo a quien el equipo atendió y dejó detenido, activa **Solo cuando el último mensaje fue de alguien del equipo**. Ese interruptor solo funciona con **Seguir aunque el equipo esté atendiendo**.",
            "Haz clic en **Guardar disparador** (o en **Guardar y pasar a «Seguir aunque el equipo esté atendiendo»**, cuando la pantalla lo ofrezca). Vale al instante, en el flujo activo, sin **Publicar**.",
          ],
          depois:
            "quien no recibió el mensaje aparece en la pestaña **Cola** con el motivo, en la columna **Nodo actual / Motivo**.",
          cuidado:
            "esa lectura es una llamada de IA más en el primer envío, y otra cada vez que la IA espera una promesa y vuelve a leer (como máximo 5 esperas). Si la lectura falla del todo, el mensaje sale como antes, y el historial de la inscripción lo indica.",
        },
        {
          id: "fila",
          titulo: "Ver quién está en una retoma",
          quem: "Gerente o superior",
          paraQueServe: "responderle al paciente que pregunta «¿por qué recibí esto?» o verificar si un mensaje va a salir.",
          ondeClicar: "**Asistente** › **Seguimientos** › pestaña **Cola**",
          passos: [
            "En **Buscar contacto…**, escribe el nombre.",
            "Mira las columnas: contacto, flujo, punto actual (o el motivo), próximo envío y situación.",
            "Haz clic en la fila para abrir el resumen: **Dónde está ahora** y **Lo que ya pasó**.",
            "En el resumen, usa **Pausar**, **Reanudar**, **Posponer** o **Saltar este paso** si hace falta.",
          ],
          depois: "pausar tiene vuelta (**Reanudar**).",
          cuidado: "las promesas de respuesta que la asistente le hizo al paciente también aparecen en la Cola, como promesa.",
        },
        {
          id: "cancelar",
          titulo: "Detener la retoma de un paciente",
          quem: "Gerente o superior",
          paraQueServe: "impedir que un paciente reciba los próximos mensajes de un flujo.",
          ondeClicar: "**Seguimientos** › **Cola** › fila del paciente › **Cancelar**",
          passos: [
            "Encuentra al paciente en la pestaña **Cola**.",
            "Haz clic en **Cancelar** en la fila (o en **Cancelar seguimiento** en el resumen).",
            "Confirma en **¿Cancelar este seguimiento?**.",
          ],
          depois: "el paciente ya no recibe mensajes de ese flujo.",
          cuidado:
            "cancelar no se puede deshacer. Si es solo por unos días, mejor **Pausar**. Para que la IA nunca más hable con la persona, usa **Siempre atención humana** en la ficha del contacto. La marca no detiene los mensajes de texto fijo del flujo: para esos, cancela aquí en la Cola.",
        },
        {
          id: "mudar",
          titulo: "Cambiar o crear una retoma",
          quem: "Gerente o superior",
          paraQueServe: "ajustar el texto o el horario de una retoma, o armar una nueva.",
          ondeClicar: "**Asistente** › **Seguimientos** › tarjeta del flujo (o **Nuevo flujo**)",
          passos: [
            "Abre el flujo. Flujo nuevo: haz clic en **Nuevo flujo** y ponle un nombre; nace como borrador.",
            "Ajusta los bloques: **Disparador**, **Esperar**, **Acción** («Enviar mensaje») y **Fin**.",
            "Haz clic en **Guardar**. Guardar no envía nada. El **Disparador** es distinto: tiene su propio botón (**Guardar disparador**) y vale al instante, en el flujo activo, sin **Publicar**.",
            "Revisa los textos, las variables ({{primeiro_nome}}) y el horario.",
            "Haz clic en **Publicar** y confirma. Algo salió mal: **Desactivar** lo corta al instante; **Volver a la versión anterior** deshace el cambio.",
          ],
          depois:
            "desde la publicación, los mensajes empiezan a salir para los pacientes que entren en el flujo. Sigue la pestaña **Cola** en las primeras horas.",
          cuidado:
            "las esperas son en minutos (7 días = 10080). Los disparadores de silencio y de etapa solo funcionan si un agente publicado tiene el flujo marcado en su sección de seguimiento.",
        },
      ],
    },
    {
      id: "pendencias",
      titulo: "Pendientes: avisos, casos y tareas",
      resumo:
        "Todo lo que necesita a una persona está en Pendientes: avisos de la asistente, pedidos de ayuda, tareas con plazo, conversaciones que se enfriaron y sugerencias de próximo paso.",
      quem: "Resolver avisos, casos y tareas: Agente o superior.",
      passos: [
        {
          id: "central",
          titulo: "Usar la Central de avisos",
          quem: "Agente o superior",
          paraQueServe: "ver lo que la asistente y el sistema le pasaron al equipo.",
          ondeClicar: "**Pendientes** › **Central de avisos** (o la campana de arriba)",
          passos: [
            "Quédate en la pestaña **Abiertos**. Los avisos vienen agrupados por asunto: abre el asunto: los avisos aparecen debajo de él.",
            "Lee el título y el texto del aviso.",
            "Haz clic en el botón de destino, como **Abrir conversación** o **Ver contacto**.",
            "Resuelve lo que pide el aviso.",
            "Vuelve y haz clic en **Marcar resuelto**.",
          ],
          depois: "el aviso pasa a **Resueltos**. ¿Lo marcaste por error? Haz clic en **Reabrir**.",
          cuidado:
            "marcar como resuelto no resuelve la atención, solo saca el aviso de la lista. **Marcar todos como resueltos** los saca todos, incluso los que no aparecen en la pantalla.",
        },
        {
          id: "avisos-comuns",
          titulo: "Los avisos más comunes y qué hacer",
          quem: "Agente o superior",
          paraQueServe: "saber la acción correcta para cada aviso.",
          ondeClicar: "**Pendientes** › **Central de avisos** › aviso",
          antes: ["En la pestaña **Abiertos**, cada nombre de abajo es un asunto: abre el asunto: los avisos aparecen debajo de él."],
          itens: [
            { termo: "**Conversaciones que necesitan a una persona**", texto: "Haz clic en **Ver contacto** › **Conversar**, después en **Asumir** y responde." },
            { termo: "**Un cliente pidió hablar con una persona**", texto: "Aparece cuando el pedido vino en un audio que llegó tarde: la asistente ya había respondido sin escucharlo y sigue respondiendo; si de verdad es un pedido, haz clic en **Asumir**." },
            { termo: "**Un cliente pidió dejar de recibir mensajes**", texto: "El contacto TODAVÍA NO fue bloqueado. Si de verdad es un pedido, asume la conversación y pídele al paciente que responda PARAR. Si no lo es, haz clic en **Marcar resuelto**." },
            { termo: "**Atenciones detenidas, esperando una decisión**", texto: "Haz clic en **Abrir atención** y responde el caso." },
            { termo: "**El lead no respondió en el plazo que definiste**", texto: "Mira si conviene retomar la conversación." },
            { termo: "**Una respuesta quedó atascada y no llegó al cliente**", texto: "Verifica en WhatsApp si llegó antes de reenviar (capítulo Cuando algo sale mal)." },
            { termo: "**Consultas sin resultado marcado (vino o faltó)**", texto: "Abre la cita y registra **Asistió** o **No asistió**." },
            { termo: "**Un cliente informó un dato diferente al del registro**", texto: "Abre la ficha del contacto y confirma o rechaza el cambio." },
            { termo: "**Se cayó la conexión de WhatsApp — hay que escanear el QR de nuevo**", texto: "Avísale a un Administrador en el momento (capítulo Cuando algo sale mal)." },
          ],
        },
        {
          id: "casos",
          titulo: "Responder un caso de la asistente",
          quem: "Agente o superior",
          paraQueServe: "resolver lo que la asistente no logra sola, mientras sigue conversando con el paciente.",
          ondeClicar: "**Pendientes** › **Casos** › pestaña **Abiertos**",
          passos: [
            "Haz clic en el caso. Lee **Qué necesita el cliente** y **Por qué se trabó la IA**.",
            "En **¿Qué quieres hacer?**, elige una opción.",
            "**Concluí**: la asistente le avisa al paciente y cierra el asunto. **Necesito info del cliente**: la asistente pregunta y el caso vuelve cuando él responda.",
            "**No puedo — pasar a humano**: la conversación pasa a ser atención de una persona. **Cerrar sin avisar al cliente**: no se envía nada.",
            "Escribe tu respuesta para la IA y haz clic en **Enviar** (o en **Cerrar caso**).",
          ],
          depois:
            "aparece **Respuesta registrada para su procesamiento.**. El caso pasa a **Concluidos** cuando termina.",
          cuidado: "solo se puede responder un caso en **Esperándote**. Un caso detenido genera recordatorios en la Central.",
        },
        {
          id: "tarefas",
          titulo: "Crear y completar tareas",
          quem: "Ver: todos. Crear y completar: Agente o superior.",
          paraQueServe: "anotar lo que se acordó, con plazo y responsable.",
          ondeClicar: "**Pendientes** › **Tareas** › **Nueva tarea**",
          passos: [
            "Haz clic en **Nueva tarea**.",
            "Completa **Qué hay que hacer**, **Plazo**, **Horario**, **Prioridad** y **Responsable**.",
            "Haz clic en **Guardar**.",
            "Al terminar, marca la casilla de la tarea (**Marcar como completada**).",
            "Para ver solo las tuyas, filtra **Responsable** › **Mías**.",
          ],
          depois:
            "la tarea aparece en Inicio (**Mis tareas**) y en la ficha al lado de la conversación. Las tareas también nacen solas cuando la asistente abre un caso o pasa una conversación, con plazo de 24 horas, para quien la clínica eligió en **Quién resuelve cada asunto** (paso de abajo). Si no se eligió a nadie, no nace ninguna tarea.",
          cuidado:
            "reabrir una tarea completada hace que cuente como atrasada en el bono cuando se complete de nuevo.",
        },
        {
          id: "celular-avisos",
          titulo: "Registrar el celular para avisos",
          quem: "Gerente o superior",
          paraQueServe: "la persona recibe en el celular un WhatsApp cuando la asistente la necesita.",
          ondeClicar: "**Configuración** › **Equipo** › **Sin WhatsApp para avisos**, debajo del nombre de la persona",
          passos: [
            "En **Equipo**, haz clic en **Sin WhatsApp para avisos**, debajo del nombre de la persona.",
            "Escribe el celular con código de área, haz clic en **Guardar** y después en **Enviar prueba**.",
          ],
          depois:
            "el número queda guardado. Los avisos le llegan cuando la persona sea elegida para resolver un asunto (próximo paso).",
          cuidado: "quien registra su propio número ya no puede usarlo para probar la clínica como paciente.",
        },
        {
          id: "responsaveis",
          titulo: "Elegir quién resuelve cada asunto",
          quem: "Solo Administrador",
          paraQueServe: "quien resuelve cada asunto recibe la tarea y un WhatsApp en el celular cuando la asistente necesita a alguien.",
          ondeClicar: "**Configuración** › **Distribución de atención** › **Quién resuelve cada asunto**",
          passos: [
            "En **Distribución de atención**, abre **Cuando una persona responde al cliente** y la tarjeta **Quién resuelve cada asunto**.",
            "Elige a la persona de **Conversación que la IA pasa a una persona y lo que no tenga responsable** y de cada asunto: **Horario**, **Duda**, **Algo salió mal**, **Pago**, **Acceso o registro**, **Clínico**, **Otro**.",
            "Haz clic en **Guardar**.",
          ],
          depois:
            "cuando la asistente abre un caso o pasa una conversación, el responsable recibe una tarea y un WhatsApp con solo el primer nombre del paciente. En **Casos** aparece la hora en que se le avisó. Si la conversación es en el número oficial (el que solo envía plantillas aprobadas), el aviso sale por el WhatsApp de la clínica conectado por QR.",
          cuidado:
            "mientras no se elija a nadie, los avisos quedan solo en la Central. Sin ningún número conectado por QR, la conversación del número oficial no avisa al celular: la tarea nace igual.",
        },
        {
          id: "radar",
          titulo: "Radar y Propuestas",
          quem: "Ver: todos. Decidir propuestas: Agente o superior.",
          paraQueServe: "no dejar que se enfríe quien estaba interesado.",
          ondeClicar: "**Pendientes** › **Radar** y **Pendientes** › **Propuestas**",
          passos: [
            "En el **Radar**, mira las conversaciones abiertas que se enfriaron: críticas, en riesgo o con regreso agendado.",
            "Abre las que no tienen próximo paso y retoma el contacto.",
            "En **Propuestas**, lee los próximos pasos que sugirió la asistente.",
            "Haz clic en **Aprobar** o **Ignorar**.",
          ],
          depois:
            "aprobar e ignorar quedan registrados. Las mismas sugerencias aparecen en la tarjeta del embudo, en la franja **Propone:**.",
        },
      ],
    },
    {
      id: "contatos",
      titulo: "Contactos",
      resumo: "Todos los pacientes y contactos de la clínica, cada uno con una ficha: datos, consultas, conversaciones y línea de tiempo.",
      quem: "Todos ven. Crear y editar: Agente o superior. Unir y eliminar: Gerente o superior. LGPD y desbloqueo: Administrador.",
      passos: [
        {
          id: "ficha",
          titulo: "Encontrar y abrir la ficha",
          quem: "Todos",
          paraQueServe: "ver todo sobre un paciente en un solo lugar.",
          ondeClicar: "**Contactos** › búsqueda › haz clic en la fila",
          passos: [
            "Escribe nombre, correo o teléfono en la búsqueda.",
            "Si quieres, filtra por **Etiqueta**.",
            "Haz clic en la fila del contacto.",
            "Arriba en la ficha: **Agendar consulta**, **Conversar** y **Más**.",
            "Pestañas: **Visión general**, **Línea de tiempo**, **Finanzas** (Gerente o superior) y **LGPD** (Administrador).",
          ],
          depois:
            "las etiquetas de arriba muestran la situación: **Bloqueado**, **Siempre atención humana**, **Oculto de Conversaciones**, **Anonimizado**. En la lista de Contactos, la etiqueta **Cliente** marca a quien ya es cliente.",
        },
        {
          id: "criar",
          titulo: "Crear o corregir un contacto",
          quem: "Agente o superior",
          paraQueServe: "mantener correctos el nombre, el teléfono y el origen.",
          ondeClicar: "**Contactos** › **Nuevo contacto**. Para corregir: ficha › **Más** › **Editar**",
          passos: [
            "Nuevo: completa **Nombre** y **Teléfono** (código de área + número); lo demás es opcional.",
            "Haz clic en **Crear contacto** o **Guardar e iniciar conversa**.",
            "Corregir: en la ficha, **Más** › **Editar**. Incluye **Cómo llegó**.",
            "Si la ficha muestra **El asistente escuchó esto en la conversación**, revísalo y haz clic en **Está correcto, guardar** o **Descartar**.",
          ],
          depois: "el cambio aparece al instante en Conversaciones, Agenda y Embudos.",
          cuidado:
            "usa solo las etiquetas que acordó tu clínica (la lista está en **Configuración** › **Etiquetas**). Etiqueta nueva, solo después de acordarlo con la gerencia.",
        },
        {
          id: "duplicados",
          titulo: "Unir registros duplicados",
          quem: "Gerente o superior",
          paraQueServe: "dejar una sola ficha para la misma persona, sin perder historial.",
          ondeClicar: "**Contactos** › **Duplicados**, o ficha › **Más** › **Juntar con otra ficha**",
          passos: [
            "Haz clic en **Duplicados** para ver los grupos (mismo teléfono, correo, CPF o nombre).",
            "Marca **Esta se queda** en el registro que debe quedar y haz clic en **Juntar**.",
            "Si la ficha está vinculada a la Historia clínica, marca **Son la misma persona**.",
            "Haz clic en **Juntar contactos**.",
          ],
          depois:
            "los mensajes, las tarjetas y el historial pasan al registro que quedó. Aparece **Contactos juntados.**. Otro camino: en la ficha, **Más** › **Juntar con otra ficha**, busca el otro registro, haz clic en **Comparar** y **Juntar**.",
          cuidado:
            "no se puede deshacer. No elimines el duplicado: únelo. El agente ve **Pide a un gestor que los una.**.",
        },
        {
          id: "parar-mensagens",
          titulo: "Paciente que pide dejar de recibir mensajes",
          quem: "Ver: todos. Desbloquear: solo Administrador.",
          paraQueServe: "respetar a quien ya no quiere mensajes, y corregir cuando fue un error.",
          ondeClicar:
            "conversación del paciente (aparece **Contacto bloqueado — envío de mensajes deshabilitado.**). Para desbloquear: ficha del contacto › **Desbloquear** (Administrador)",
          antes: [
            "El sistema bloquea solo cuando el mensaje entero es una palabra como «parar», «pare», «salir» o «stop», o una frase como «dejen de escribirme» o «sáquenme de la lista». Frases como «¿hay forma de parar el dolor?» no bloquean. Los casos dudosos («basta», «déjenme en paz») no bloquean: la asistente se detiene y pasa a una persona.",
          ],
          passos: [
            "En la conversación, lee el último mensaje del paciente.",
            "Si de verdad quiere parar, no hagas nada: el bloqueo ya está hecho.",
            "Si fue un error, pídele a un Administrador que abra la ficha y haga clic en **Desbloquear**.",
          ],
          depois:
            "bloqueado, el contacto no recibe respuesta de la asistente, retomas, campañas ni recordatorios, y la tarjeta abierta se cierra como perdida. Desbloqueado, vuelve a recibir; la tarjeta perdida sigue cerrada.",
          cuidado: "no existe botón para bloquear a mano: el bloqueo viene del pedido del paciente.",
        },
        {
          id: "sempre-humano",
          titulo: "Solo el equipo atiende a este paciente",
          quem: "Agente o superior",
          paraQueServe: "sacar a la asistente de un paciente para siempre, sin bloquear los mensajes del equipo.",
          ondeClicar: "ficha del contacto › **Más** › **Siempre atención humana**",
          passos: [
            "Abre la ficha del contacto.",
            "Haz clic en **Más** › **Siempre atención humana**.",
            "Para deshacerlo: **Más** › **Quitar siempre humano**.",
          ],
          depois:
            "la IA se detiene al instante y nunca más le responde a este contacto. Los recordatorios de consulta y los seguimientos de texto fijo siguen saliendo; solo se salta el mensaje escrito por la IA. Para detener un seguimiento, cancélalo en la pestaña **Cola** (capítulo Seguimientos).",
          cuidado: "**Devolver al automático** no deshace la marca. Quita la marca primero.",
        },
        {
          id: "lgpd-registrar",
          titulo: "Registrar una solicitud de datos (LGPD)",
          quem: "Recibir la solicitud: todos. Registrarla: solo Administrador.",
          paraQueServe: "atender a quien pide una copia de sus propios datos o que se eliminen.",
          ondeClicar: "**Configuración** › **LGPD** (pantalla **Solicitudes LGPD**) › **Registrar solicitud**",
          passos: [
            "Quien reciba la solicitud (en el mostrador, por teléfono o por WhatsApp) le avisa a un Administrador el mismo día.",
            "El Administrador hace clic en **Registrar solicitud**, elige el contacto y el tipo: **Copia de los datos** o **Eliminar los datos (anonimización)**.",
            "Indica cómo llegó la solicitud y el día en que la persona la hizo, y hace clic en **Registrar solicitud**.",
          ],
          depois:
            "el plazo cuenta desde el día de la solicitud: 7 días hábiles para la copia y 15 días hábiles para eliminar. La pantalla avisa cuando el plazo está por vencer. Registrar, por sí solo, no elimina nada.",
        },
        {
          id: "lgpd-entregar",
          titulo: "Aprobar y entregar la solicitud (LGPD)",
          quem: "Solo Administrador",
          paraQueServe: "hacer lo que pidió la persona dentro del plazo.",
          ondeClicar: "**Configuración** › **LGPD** › la solicitud",
          passos: [
            "En la solicitud: **Previsualizar datos**, después aprobar con una justificación. Para eliminar, hay que escribir ANONIMIZAR.",
            "Copia lista: **Descargar PDF**, entregarla a la persona y hacer clic en **Marcar como entregada**.",
          ],
          depois: "la solicitud pasa a concluida y el plazo deja de contar.",
          cuidado:
            "eliminar no tiene vuelta: el nombre pasa a ser «Cliente Anonimizado» con un número, y el teléfono, el correo y el CPF se borran.",
        },
      ],
    },
    {
      id: "gestao",
      titulo: "Gestión",
      resumo: "Números del equipo, historial de lo que se hizo, gasto de la IA, campañas, planillas, equipo y el WhatsApp conectado.",
      quem: "Cada paso dice quién puede.",
      passos: [
        {
          id: "desempenho",
          titulo: "Ver el rendimiento",
          quem: "Todos (la comparación entre agentes: Gerente o superior)",
          paraQueServe: "ver cómo fue la atención en los últimos 30 días.",
          ondeClicar: "**Análisis** › **Rendimiento**",
          passos: [
            "Lee **Costo de la atención**: el resultado y lo que costó (esperas, repeticiones, conversaciones que murieron en el silencio).",
            "Mira el **Embudo**: las tarjetas abiertas ahora, por etapa.",
            "Gerente: en **Rendimiento por agente**, filtra por el nombre.",
            "Gerente: mira **Por canal** y **Pérdidas** (por motivo y etapa).",
          ],
          depois: "el agente ve solo sus propios números (**Tu rendimiento**).",
          cuidado: "«—» quiere decir que no hubo datos suficientes, no que el valor sea cero.",
        },
        {
          id: "historico",
          titulo: "Consultar el historial de cambios",
          quem: "Gerente o superior",
          paraQueServe: "saber quién creó, cambió o borró algo, y cuándo.",
          ondeClicar: "**Análisis** › **Historial** › pestaña **Historial de cambios**",
          passos: [
            "Elige **Quién** (una persona o todos).",
            "Elige **Qué** (contactos, negocios, agenda, agentes de IA…).",
            "Elige el **Período**.",
            "Lee la columna **Qué pasó**.",
            "Si necesitas una prueba, haz clic en **Exportar CSV**.",
          ],
          depois:
            "el historial no se borra. También registra quién abrió la ficha de un contacto y quién vio el CPF.",
          cuidado:
            "la pestaña **Actividades** (todos la ven) resume el período; el detalle de quién hizo qué está solo en el Historial de cambios.",
        },
        {
          id: "gasto-ia",
          titulo: "Seguir el gasto de la IA",
          quem: "Ver: Gerente o superior. Cambiar el límite: Administrador.",
          paraQueServe: "saber cuánto costó la IA en el mes y qué pasa al llegar al límite.",
          ondeClicar: "**Análisis** › **Asistente en números** › pestaña **Uso de IA**",
          passos: [
            "Mira la tarjeta **Presupuesto mensual de IA**: cuánto se gastó en el mes (en dólares) y el porcentaje del límite.",
            "Mira **Pasaron a una persona**: cuanto más alto, más ayuda necesitó la IA.",
            "Administrador: haz clic en **Editar límite** y elige **Solo seguimiento**, avisar al pasar de un porcentaje, o detener la IA al llegar al límite. La detención solo vale 72 horas después de guardar; para que valga ya, marca **Empezar a valer ahora, sin esperar las 72 horas**.",
          ],
          depois: "Inicio también muestra la tarjeta **Gasto de IA en el mes** para la gerencia.",
          cuidado: "si la IA se detiene por gasto, el equipo responde todo a mano hasta que cambie el mes o el límite.",
        },
        {
          id: "campanha",
          titulo: "Armar una campaña",
          quem: "Gerente o superior",
          paraQueServe: "enviar un mensaje a una lista de contactos elegida, al ritmo seguro del número.",
          ondeClicar: "**Atención y ventas** › **Campañas** › **Nueva campaña**",
          passos: [
            "Ponle un nombre, elige el número y la **Base legal del envío**.",
            "En Público, elige al menos un criterio (etiquetas, embudo, etapa, días sin hablar) y haz clic en **Ver cuántas personas**.",
            "Escribe el mensaje y haz clic en **Guardar borrador**.",
          ],
          depois: "la campaña queda en borrador. No se envía nada hasta el próximo paso.",
          cuidado:
            "solo en el número oficial de Meta: en **Cómo sale el mensaje**, el texto libre llega solo a quien habló con el número en las últimas 24 horas; para los demás, elige **Plantilla aprobada — llega a cualquier persona de la lista**. En el número conectado por QR esa opción no aparece.",
        },
        {
          id: "campanha-enviar",
          titulo: "Probar y enviar la campaña",
          quem: "Gerente o superior",
          paraQueServe: "revisar el mensaje en el celular antes de que vaya a la lista entera.",
          ondeClicar: "**Atención y ventas** › **Campañas** › la campaña",
          passos: [
            "En la campaña, haz clic en **Preparar lista**.",
            "Haz clic en **Enviar prueba** a un contacto del equipo y revísalo en el celular.",
            "Haz clic en **Iniciar envío** y confirma.",
          ],
          depois:
            "el envío sigue el ritmo del número y puede tardar horas. La pantalla muestra cuántos se enviaron, cuántos se entregaron, cuántas personas respondieron y quién pidió parar.",
          cuidado:
            "**Cancelar campaña** es definitivo. La prueba envía un mensaje de verdad. Quien pidió parar queda fuera solo.",
        },
        {
          id: "planilha",
          titulo: "Importar una planilla",
          quem: "Agente o superior",
          paraQueServe: "traer muchos contactos o tarjetas de una vez.",
          ondeClicar: "Contactos: **Contactos** › **Importar planilla**. Tarjetas: **Embudos** › **Importar planilla**",
          antes: ["Antes: en Excel, usa «Guardar como» › «CSV UTF-8». Después sigue uno de los caminos."],
          passos: [
            "Contactos: las columnas reconocidas son nome, telefone, email, cpf, nascimento y tags. Elige el archivo y haz clic en **Importar**.",
            "Tarjetas: elige el **Embudo de destino**, si hace falta haz clic en **Descargar planilla modelo**, y después en **Elegir la planilla (.csv)**.",
            "Al final, lee el resumen (importados, ya existentes, con error) y haz clic en **Finalizar**.",
          ],
          depois: "el contacto que ya existe se salta. Cada tarjeta entra en la primera etapa abierta del embudo elegido.",
          cuidado: "si se detiene a la mitad, los lotes ya grabados quedan grabados. Archivo de hasta 5 MB.",
        },
        {
          id: "equipe",
          titulo: "Equipo: invitar, cambiar el rol, quitar el acceso",
          quem: "Solo Administrador",
          paraQueServe: "dar y quitar acceso al CRM.",
          ondeClicar: "**Configuración** › **Equipo** › pestaña **Miembros**",
          passos: [
            "Invitar: haz clic en **Invitar miembros**, pega hasta 20 correos (uno por línea), elige el **Rol** y haz clic en **Enviar invitaciones**.",
            "Si aparece que el correo no salió, haz clic en **Copiar enlace** y envíalo tú.",
            "Cambiar el rol: elige en la caja de la columna **Rol**.",
            "Quitar el acceso: **Acciones** › **Revocar acceso** › **Revocar**. Para devolverlo: **Acciones** › **Devolver el acceso**.",
            "Menú más simple: en la columna **Interfaz**, elige **Completa** o **Simplificada** y haz clic en **Guardar interfaz**.",
          ],
          depois:
            "la persona recibe la invitación por correo. La pestaña **Atención** guarda los horarios de cada agente (el Gerente los edita).",
          cuidado: "la interfaz solo oculta elementos del menú; lo que la persona puede hacer lo decide el rol.",
        },
        {
          id: "distribuir",
          titulo: "Distribuir la atención",
          quem: "Gerente o superior",
          paraQueServe:
            "decidir quién recibe al cliente nuevo, qué ve cada agente y cuánto tiempo espera la asistente después de que una persona responde.",
          ondeClicar: "**Configuración** › **Distribución de atención**",
          passos: [
            "En **Quién recibe al cliente nuevo**, elige **Cada uno toma el que quiera** o **Rotación automática entre los agentes**.",
            "En **Qué ve cada agente**, elige **Todos ven todo**, **Los tuyos, más los que todavía no tienen dueño** o **Solo los tuyos**.",
            "Haz clic en **Guardar**.",
            "En **Cuando una persona responde al cliente**, ajusta cuánto tiempo queda la IA fuera de la conversación y haz clic en **Guardar pausa**.",
          ],
          depois:
            "vale para las próximas conversaciones. La regla de visión restringe solo el rol Agente; Gerente y Administrador ven todo.",
          cuidado: "**Solo los tuyos** junto con **Cada uno toma el que quiera** hace que nadie vea la cola.",
        },
        {
          id: "whatsapp",
          titulo: "Revisar el WhatsApp conectado",
          quem: "Solo Administrador",
          paraQueServe: "garantizar que el número de la clínica está recibiendo y enviando.",
          ondeClicar: "**Configuración** › **Conexiones** › pestaña **Números por QR**",
          passos: [
            "Mira el estado en la tarjeta del número: **Conectado**, **Escanea el QR**, **Conectando…**, **Detenido** o **Se cayó**.",
            "Haz clic en **Actualizar salud** para verificar de nuevo.",
            "Si se cayó, sigue el paso «WhatsApp desconectado» del capítulo Cuando algo sale mal.",
          ],
          depois: "el sistema verifica la conexión solo y avisa en la Central, pero no la reconecta solo.",
          cuidado:
            "no uses **Eliminar**: desconecta el número de verdad. Un número nuevo empieza en modo de prueba, sin respuestas de la IA, hasta que alguien lo libere.",
        },
      ],
    },
    {
      id: "rotina",
      titulo: "Rutina del día",
      resumo: "Una lista corta para cada función. Abre la tuya.",
      passos: [
        {
          id: "recepcao",
          titulo: "Recepción",
          quem: "Agente",
          paraQueServe: "recibir bien a cada paciente y mantener la agenda correcta.",
          ondeClicar: "**Inicio** › **Agenda de hoy de la clínica** y **Agenda**",
          passos: [
            "Al llegar: en la Agenda, mira quién está **Sin confirmación** y llama o envía un mensaje. Confirmó: **El paciente confirmó**.",
            "El paciente llegó: abre la cita y haz clic en **Llegó**.",
            "Paciente nuevo en el mostrador: verifica el nombre completo en el registro.",
            "Reprogramó: avísale al paciente el nuevo horario (no sale solo).",
            "Quien no vino: abre la cita y haz clic en **No asistió**.",
            "Antes de irte: **Pendientes** › **Tareas** › **Mías**.",
          ],
        },
        {
          id: "atendente",
          titulo: "Agente",
          quem: "Agente",
          paraQueServe: "que nadie se quede sin respuesta.",
          ondeClicar: "**Inicio** › **Pacientes esperando respuesta**, **Conversaciones** y **Pendientes**",
          passos: [
            "Empieza por Inicio: **Pacientes esperando respuesta**.",
            "En **Conversaciones**, haz clic en **No leídos** y después mira **Mías**.",
            "En la Central de avisos, toma los pases a persona: **Asumir** y responder.",
            "En **Casos**, responde los que están en **Esperándote**.",
            "¿Terminaste y la asistente puede seguir? **Devolver al automático**.",
            "Antes de irte: lo que quedó para mañana va a **Recordar** o se convierte en tarea.",
          ],
        },
        {
          id: "gerente",
          titulo: "Gerente",
          quem: "Gerente",
          paraQueServe: "ver si la clínica y el sistema están funcionando, y destrabar lo que se detuvo.",
          ondeClicar: "**Inicio** › **Visión de la clínica** y **Gestión**",
          passos: [
            "En Inicio, mira **Sistema**, **Gasto de IA en el mes** y **Para arreglar**.",
            "En la Central de avisos, ocúpate de los avisos sin responsable (conexión, mensajes trabados, gasto de la IA).",
            "Mira el **Radar** y los **Casos** detenidos.",
            "Une duplicados en **Contactos** › **Duplicados**.",
            "Una vez por semana: **Análisis** › **Rendimiento**.",
            "Si la asistente se equivoca en serie: **Pausar la IA** en Inicio y avísale al Administrador.",
          ],
        },
        {
          id: "profissional",
          titulo: "Profesional",
          quem: "Prestador de servicios",
          paraQueServe: "saber a quién atender y cerrar la atención de la forma correcta.",
          ondeClicar: "**Inicio** › **Mi agenda de hoy**",
          passos: [
            "Al llegar: mira **Mi agenda de hoy**.",
            "Si tu clínica usa la Historia clínica, quien la recepción marcó como «Llegó» aparece allí esperando.",
            "Si tu clínica usa la Historia clínica, al finalizar la consulta elige cuándo debe volver el paciente: la invitación de regreso sale sola en la fecha, si no hay nada agendado.",
            "¿Necesitas bloquear un horario? Pídeselo a la gerencia (Gerente o Administrador): solo ellos bloquean la agenda de otra persona.",
          ],
        },
      ],
    },
    {
      id: "problemas",
      titulo: "Cuando algo sale mal",
      resumo: "Qué hacer en los problemas más comunes, y a quién pedir ayuda.",
      passos: [
        {
          id: "whatsapp-caiu",
          titulo: "WhatsApp desconectado",
          quem: "Todos avisan. Reconectar: Administrador.",
          paraQueServe: "volver a recibir y enviar mensajes.",
          ondeClicar: "**Configuración** › **Conexiones** › pestaña **Números por QR** › **Reconectar**",
          antes: [
            "Señales: el aviso de que se cayó la conexión de WhatsApp, mensajes **Esperando conexión** o **No enviado: sin conexión**, o ningún mensaje nuevo llegando hace mucho tiempo.",
          ],
          passos: [
            "Avísale a un Administrador en el momento.",
            "Administrador: en la tarjeta del número, haz clic en **Reconectar**.",
            "En el celular de la clínica: WhatsApp › Dispositivos vinculados › Vincular un dispositivo, y escanea el código.",
            "Si aparece que el número se desvinculó, haz clic en **Desconectar y generar nuevo QR** y escanea de nuevo.",
            "Después de **¡Conectado!**, pídele a alguien que envíe un mensaje de prueba y verifica que entre en Conversaciones.",
          ],
          depois:
            "los mensajes de la asistente que estaban en la cola salen solos. Los que envió una persona muestran el botón para reenviar.",
          cuidado:
            "ya pasó que el número apareciera conectado y no recibiera nada durante horas. En ese caso, solo un QR nuevo lo resolvió.",
        },
        {
          id: "respondeu-errado",
          titulo: "La asistente respondió mal",
          quem: "Agente o superior. Corregir las instrucciones: Administrador.",
          paraQueServe: "corregir con el paciente ahora y evitar que se repita.",
          ondeClicar: "conversación › ⋯ › **Asumir**",
          passos: [
            "Asume la conversación.",
            "Corrige con el paciente, con calma.",
            "Deja una **Nota interna** con la pregunta del paciente y el error de la asistente.",
            "Avísale al Gerente.",
            "El Administrador ajusta las instrucciones, prueba y publica (capítulo Asistente de IA).",
            "Error grave y repetido: el Gerente usa **Pausar la IA** en Inicio.",
          ],
          depois: "la conversación queda contigo hasta que alguien la devuelva al automático.",
          cuidado: "corregir una conversación no cambia las próximas. Solo la nueva versión publicada cambia lo que responde la asistente.",
        },
        {
          id: "nao-saiu",
          titulo: "El mensaje no salió",
          quem: "Agente o superior",
          paraQueServe: "reenviar sin enviar dos veces.",
          ondeClicar: "conversación › debajo del mensaje que no salió › **Intentar de nuevo**",
          passos: [
            "Lee el motivo que aparece debajo del mensaje.",
            "Verifica en el WhatsApp del celular de la clínica si el mensaje le llegó al paciente.",
            "No llegó: haz clic en **Intentar de nuevo** y confirma.",
            "Motivo de número desconectado: mira el paso «WhatsApp desconectado».",
          ],
          depois:
            "el aviso **Uma resposta não chegou ao cliente** en la Central se puede marcar como resuelto después de verificar.",
          cuidado:
            "la pantalla avisa: **Puede que este mensaje ya haya llegado. Verifica en el WhatsApp del cliente antes de enviarlo de nuevo.** Reenviar sin verificar puede enviarlo dos veces. Cuando el motivo es un número sin WhatsApp o falta el teléfono, corrige el número en la ficha.",
        },
        {
          id: "duplicado",
          titulo: "Paciente duplicado",
          quem: "El agente avisa. Unir: Gerente o superior.",
          paraQueServe: "dejar una sola ficha por persona.",
          ondeClicar: "**Contactos** › **Duplicados**",
          passos: [
            "Agente: avísale al Gerente con el nombre y los dos teléfonos o correos.",
            "Gerente: sigue el paso «Unir registros duplicados» del capítulo Contactos.",
            "Después de unir, verifica en la Agenda que la consulta haya quedado en la ficha correcta.",
          ],
          cuidado: "no elimines el duplicado, y revisa antes de unir: no hay forma de deshacerlo.",
        },
        {
          id: "bloqueado-engano",
          titulo: "Paciente bloqueado por error",
          quem: "Solo el Administrador desbloquea",
          paraQueServe: "volver a hablar con quien no pidió parar.",
          ondeClicar: "ficha del contacto › **Desbloquear**",
          passos: [
            "Verifica en la conversación que el paciente no pidió parar.",
            "Administrador: abre la ficha y haz clic en **Desbloquear**.",
            "Confirma.",
          ],
          depois:
            "el contacto vuelve a recibir recordatorios y respuestas. El desbloqueo queda registrado a nombre de quien hizo clic.",
          cuidado:
            "la tarjeta que se cerró como perdida sigue cerrada, y las retomas y campañas canceladas no vuelven. Crea una tarjeta nueva si hace falta.",
        },
        {
          id: "sumiu",
          titulo: "La conversación desapareció de mi lista",
          quem: "Todos",
          paraQueServe: "encontrar una conversación que no aparece en Todas.",
          ondeClicar: "**Conversaciones** › **Más**",
          passos: [
            "Mira en **Más** › **Cerradas** y **Archivadas**.",
            "Limpia los filtros (**Limpiar filtros**) y busca por el teléfono.",
            "Agente: puede ser la regla **Qué ve cada agente**. Pídeselo al Gerente.",
            "Gerente: mira **Más** › **Ocultos**.",
          ],
        },
        {
          id: "403",
          titulo: "No encuentro una pantalla o veo «403 — Sin permiso»",
          quem: "Todos",
          paraQueServe: "entender si es falta de permiso o solo el menú oculto.",
          ondeClicar: "**Buscar pantalla**, arriba en el menú, y **Mi cuenta**, para ver tu rol",
          passos: [
            "Escribe el nombre de la pantalla en **Buscar pantalla**.",
            "Mira tu rol en la tarjeta **Mi cuenta** y compáralo con el paso «Saber qué permite tu rol».",
            "Si necesitas la pantalla para el trabajo, pídesela a un Administrador.",
          ],
        },
      ],
    },
  ],
};
