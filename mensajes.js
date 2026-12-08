const { OPCIONES_ATENCION, OPCIONES_DESTINO, CERTEZA, COMANDOS } = require('./configuracion');

const MENSAJES = Object.freeze({
    OPCION_INFORMACION: 'Consultar información',
    INFO_FORMATO_SOLICITUD: 'Le compartimos el formato de solicitud. Llénelo con sus datos y el programa de su interés, dejando en blanco el espacio exclusivo de la CODESVI. Consérvelo junto con sus documentos completos para presentarlos cuando esté disponible la recepción de solicitudes.',
    INFO_PROGRAMAS: (opciones) => `¿Sobre qué programa desea información?\n\n${opciones}\n\n0. Volver al menú principal`,
    INFO_SUBPROGRAMAS: (opciones) => `Seleccione la modalidad sobre la que desea información:\n\n${opciones}\n\n0. Volver a programas`,
    INFO_FICHA: (nombre, periodo, soloConsulta = true) => `Información de ${nombre}.\n\n${periodo}\n\nLe recomendamos leer detenidamente los requisitos de la imagen y reunir sus documentos completos antes de presentar su solicitud. ${soloConsulta ? 'Esta consulta es informativa y no genera una inscripción ni una solicitud de atención personal.' : 'Una persona encargada continuará con su atención.'}`,
    INFO_PERIODO: (inicio, fin) => `El periodo informado para recibir nuevas inscripciones es del ${inicio} al ${fin}. La recepción está sujeta a la habilitación del programa por la CODESVI.`,
    INFO_ANUAL: 'La atención de Certeza jurídica está disponible durante todo el año.',
    INFO_ANUAL_APOYOS: 'El periodo informado para recibir nuevas inscripciones abarca todo el año.',
    INFO_SIN_FECHAS: 'El periodo de recepción está pendiente de confirmación.',
    INFO_SIN_IMAGEN: 'La ficha informativa no está disponible en este momento.',
    INFO_ERROR: 'No fue posible enviar la ficha. Intente seleccionar la opción nuevamente.',
    SIN_OPCIONES_ACTIVAS: 'En este momento no hay opciones disponibles para una nueva inscripción. Puede escribir ayuda para solicitar atención personal o consultar más adelante.',
    OPCION_RETIRADA: 'La opción seleccionada ya no está disponible. Le mostramos las opciones vigentes.',
    MENU_CERTEZA: (opciones) => `¿Qué trámite de Certeza jurídica necesita?\n\n${opciones}`,
    CERTEZA_NO_DISPONIBLE: 'Por el momento no hay trámites de Certeza jurídica disponibles. Puede escribir "programas" para consultar otras opciones o volver a intentarlo más adelante.',

    INTENTO_DOCUMENTO: (cantidad, maximo) => `Intento incorrecto ${cantidad}. Si supera ${maximo} intentos incorrectos en este requisito, una persona encargada continuará la atención.`,
    DERIVACION_POR_INTENTOS: (nombre) => `${nombre || 'Estimado cliente'}, encontramos dificultades para recibir su documento. Registramos su solicitud de atención personal y conservamos su avance. Una persona encargada continuará por este chat en cuanto sea posible.`,
    CONSULTA_CANCELADA: 'Hemos cancelado esta consulta. No se ha generado una solicitud de atención personal. Cuando desee consultar nuevamente las opciones disponibles, envie mensaje de nuevo.',
    SIN_DESTINOS: 'Por el momento no hay servicios disponibles. Cuando desee consultar nuevamente las opciones disponibles, envie mensaje de nuevo.',
    ELEGIR_DESTINO: (nombre, opciones = OPCIONES_DESTINO) => `${nombre}, seleccione el motivo de su consulta entre las opciones disponibles actualmente:${!opciones.includes(OPCIONES_DESTINO[1]) ? '\n\nPor el momento no hay programas disponibles para nuevas inscripciones.' : ''}\n\n${opciones.map((opcion, i) => `${i + 1}. ${opcion}`).join('\n')}\n0. Cancelar\n\nResponda con el número o nombre de su elección.`,
    ELEGIR_CERTEZA: `¿Qué trámite de Certeza jurídica necesita?\n\n${CERTEZA.OPCIONES.map((opcion, i) => `${i + 1}. ${opcion}`).join('\n')}`,
    CERTEZA_CONFIRMADA: (nombre, tramite) => `${nombre}, registramos su solicitud de ${tramite}. En la medida de lo posible, una persona encargada le atenderá personalmente por este chat en cuanto esté disponible.`,
    OTRO_PROGRAMA: (opciones) => `¿Desea inscribirse en otro programa? Estas son las opciones que aún tiene disponibles:\n\n${opciones}\n\n0. Terminar\n\nResponda con el número o nombre del programa.`,
    SIN_PROGRAMAS: 'Ya completó la recopilación de todos los programas disponibles. Gracias por su participación.',
    FIN_INSCRIPCIONES: 'Gracias. Sus inscripciones quedaron guardadas y sus documentos están pendientes de revisión.',
    ELEGIR_ATENCION: (nombre) =>
        `Hola *${nombre}, está conversando con un bot automatizado para mejorar la eficiencia en la recopilación de sus datos y documentos. Si necesita ayuda en cualquier momento, escriba "${COMANDOS.AYUDA}" para solicitar atención humana en cuanto sea posible.*\n\n¿Cómo desea continuar?\n\n${OPCIONES_ATENCION.map((opcion, index) => `${index + 1}. ${opcion.etiqueta}`).join('\n')}\n\nResponda con el número de su elección.`,
    OPCION_ATENCION_INVALIDA:
        'Por favor, elija una de las dos opciones de atención.',
    ATENCION_PERSONAL_CONFIRMADA: (nombre) =>
        `${nombre ? `${nombre}, registramos` : 'Registramos'} su solicitud de atención personal. Una persona encargada le atenderá por este chat en cuanto sea posible.`,
    PREPARAR_DOCUMENTOS: (programa) =>
        `Le compartimos la información de ${programa} y el formato de solicitud. Lea detenidamente los requisitos y llene el formato con sus datos y el programa al que desea inscribirse; deje sin llenar el espacio exclusivo para personal de la CODESVI. Prepare el formato llenado junto con todos sus documentos antes de iniciar el envío. Cuando se lo solicitemos, podrá enviar el formato llenado como PDF o fotografía legible.\n\nLa atención queda pausada. Cuando tenga el formato llenado y sus documentos listos, escriba *"reanudar"* para continuar.`,
    PEDIR_DOCUMENTO: (requisito, indice, total) =>
        `Requisito ${indice + 1} de ${total}: ${requisito.nombre}.${requisito.instrucciones ? `\n${requisito.instrucciones}` : ''}\n\n${requisito.tipo === 'texto' ? 'Escriba el dato solicitado.' : 'Envíe una imagen o un PDF. Puede enviar varias páginas; cuando termine este requisito, escriba "siguiente".'}${requisito.opcional ? '\nSi no corresponde a su caso, escriba "no aplica".' : ''}`,
    ARCHIVO_NO_PERMITIDO:
        'Solo se aceptan imágenes (JPG, PNG, WEBP, GIF, BMP, TIFF, HEIC, HEIF o AVIF) y archivos PDF. El archivo no se guardó. Envíe nuevamente el documento solicitado en uno de esos formatos.',
    ARCHIVO_RECIBIDO:
        'Archivo guardado. Puede enviar otra página de este mismo requisito o escribir "siguiente" para continuar.',
    FALTA_ARCHIVO:
        'Primero envíe una imagen o un PDF del requisito solicitado. Después escriba "siguiente".',
    FALTA_TEXTO: 'Por favor, escriba el dato solicitado como texto.',
    ERROR_DOCUMENTOS:
        'No se pudo guardar o enviar la información. Su avance se conserva. Intente nuevamente con el mismo archivo o escriba "reanudar" para ver el requisito pendiente.',
    ERROR_FICHA:
        'No se pudo completar el envío de la ficha o del formato de solicitud. Escriba "reanudar" para volver a intentarlo.',
    FLUJO_EN_CURSO:
        'Ya tiene una recopilación en curso. Escriba "reanudar" para continuar con su expediente.',
    DOCUMENTOS_COMPLETOS: (nombre, programa) =>
        `Gracias, ${nombre}. Recibimos los requisitos de su solicitud para ${programa}. Quedan pendientes de revisión; la recepción no significa que estén validados.`,
    BOT_ACTIVO: 'Soy el asistente virtual de la CODESVI',

    SOLICITAR_NOMBRE: '¿Cuál es tu nombre completo?',

    NOMBRE_INCOMPLETO:
        'Por favor, escribe tu nombre completo, incluyendo al menos nombre y apellido.',

    MOSTRAR_PROGRAMAS: (nombreCompleto, opciones) =>
        `Hola ${nombreCompleto}, es un gusto atenderle. Dígame por cuál de nuestros programas se comunica:\n\n${opciones}`,

    PROGRAMA_NO_RECONOCIDO: (opciones) =>
        `No reconocí esa opción. Elija uno de estos programas:\n\n${opciones}`,

    MOSTRAR_SUBPROGRAMAS: (programa, opciones) =>
        `Dentro de ${programa}, ¿por cuál opción se comunica?\n\n${opciones}`,

    SUBPROGRAMA_NO_RECONOCIDO: (opciones) =>
        `No reconocí esa opción. Elija una de las siguientes:\n\n${opciones}`,

    CONFIRMAR_REGISTRO: (nombreCompleto, programa, subprograma) =>
        `Gracias, ${nombreCompleto}. Guardamos su solicitud para ${programa} - ${subprograma}.`,
});

module.exports = MENSAJES;
