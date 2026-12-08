const { mostrarInformacion, manejarInformacion, enviarInformacion } = require('./flujo-informacion');
const { buscar, programaDe } = require('./catalogo-programas');
const { programasDisponibles } = require('./inscripciones');
const CONFIG = require('./configuracion');
const MENSAJES = require('./mensajes');
const { encontrarOpcion, obtenerSubprogramas, guardarMenu, resolverMenu, formatearOpciones } = require('./programas');
const { registrarSolicitud } = require('./atencion-humana');

function opcionesDestino(cliente, programas = programasDisponibles, subprogramas = obtenerSubprogramas) {
    const hayProgramasDisponibles = programas(cliente).length > 0;
    const hayCerteza = subprogramas(CONFIG.CERTEZA.PROGRAMA).length > 0;
    return [...CONFIG.OPCIONES_DESTINO.filter((_, i) => i === 0 ? hayCerteza : hayProgramasDisponibles), MENSAJES.OPCION_INFORMACION];
}

async function mostrarDestino(message, cliente, actualizarCliente, opciones = opcionesDestino(cliente)) {
    actualizarCliente(message.from, { menuDestino: opciones, estado: opciones.length ? 'esperando_destino' : 'consulta_cancelada', destinoAtencion: null });
    await message.reply(opciones.length ? MENSAJES.ELEGIR_DESTINO(cliente.nombreCompleto, opciones) : MENSAJES.SIN_DESTINOS);
}

function crearFlujoDestino({ actualizarCliente, registrar = registrarSolicitud, disponibles = opcionesDestino }) {
    return async (message, cliente) => {
        if (await manejarInformacion(message, cliente, actualizarCliente, mostrarDestino)) return true;
        if (!['esperando_destino', 'esperando_tramite_certeza'].includes(cliente?.estado)) return false;
        const texto = message.type === 'chat' ? String(message.body || '').trim() : '';
        const normal = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (cliente.estado === 'esperando_destino') {
            if (['0', 'cancelar'].includes(normal)) {
                actualizarCliente(message.from, { estado: 'consulta_cancelada', destinoAtencion: null, menuDestino: null });
                await message.reply(MENSAJES.CONSULTA_CANCELADA);
                return true;
            }
            const vigentes = disponibles(cliente);
            let opcion = encontrarOpcion(texto, cliente.menuDestino || CONFIG.OPCIONES_DESTINO);
            if (['certeza', 'certeza juridica'].includes(normal)) opcion = CONFIG.OPCIONES_DESTINO[0];
            if (['programa', 'programas', 'inscribirse'].includes(normal)) opcion = CONFIG.OPCIONES_DESTINO[1];
            if (['informacion', 'consultar informacion', 'info'].includes(normal)) opcion = MENSAJES.OPCION_INFORMACION;
            if (!opcion || !vigentes.includes(opcion)) { await mostrarDestino(message, cliente, actualizarCliente, vigentes); return true; }
            if (opcion === MENSAJES.OPCION_INFORMACION) { await mostrarInformacion(message, cliente, actualizarCliente); return true; }
            const certeza = opcion === CONFIG.OPCIONES_DESTINO[0];
            const tramites = obtenerSubprogramas(CONFIG.CERTEZA.PROGRAMA);
            if (certeza && !tramites.length) { await message.reply(MENSAJES.CERTEZA_NO_DISPONIBLE); return true; }
            actualizarCliente(message.from, {
                destinoAtencion: certeza ? 'certeza' : 'programas',
                menuTramites: certeza ? guardarMenu(tramites) : null,
                estado: certeza ? 'esperando_tramite_certeza' : 'esperando_tipo_atencion',
                programa: certeza ? CONFIG.CERTEZA.PROGRAMA : null,
                subprograma: null,
            });
            await message.reply(certeza ? MENSAJES.MENU_CERTEZA(formatearOpciones(tramites)) : MENSAJES.ELEGIR_ATENCION(cliente.nombreCompleto));
            return true;
        }
        const tramites = obtenerSubprogramas(CONFIG.CERTEZA.PROGRAMA);
        const tramite = resolverMenu(texto, cliente.menuTramites, tramites);
        if (!tramite) {
            actualizarCliente(message.from, { menuTramites: guardarMenu(tramites), ...(!tramites.length ? { estado: 'esperando_destino' } : {}) });
            if (tramites.length) await message.reply(MENSAJES.MENU_CERTEZA(formatearOpciones(tramites)));
            else await mostrarDestino(message, cliente, actualizarCliente, disponibles(cliente));
            return true;
        }
        try {
            const sub = buscar(tramite);
            await enviarInformacion(message, programaDe(sub.id), sub, { soloConsulta:false });
        } catch (_) { await message.reply(MENSAJES.INFO_ERROR); return true; }
        const solicitud = registrar(message.from, { ...cliente, programa: CONFIG.CERTEZA.PROGRAMA,
            subprograma: tramite, destinoAtencion: 'certeza' }, 'certeza_juridica', message.id?._serialized);
        actualizarCliente(message.from, { subprograma: tramite, estado: 'atencion_humana',
            solicitudAtencionId: solicitud.id, atencionHumanaSolicitadaEn: solicitud.solicitadoEn });
        await message.reply(MENSAJES.CERTEZA_CONFIRMADA(cliente.nombreCompleto, tramite));
        return true;
    };
}

module.exports = { crearFlujoDestino, mostrarDestino, opcionesDestino };
