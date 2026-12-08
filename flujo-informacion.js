const { catalogo } = require('./catalogo-programas');
const { encontrarOpcion, formatearOpciones } = require('./programas');
const { MessageMedia } = require('./index');
const M = require('./mensajes');
function programasInformativos(data = catalogo.leer()) {
    return data.programas.filter(p => p.estado !== 'borrador' && p.subprogramas.some(s => s.estado !== 'borrador'));
}
function periodoInformativo(tipo, data = catalogo.leer()) {
    const d = data.disponibilidad?.[tipo === 'certeza' ? 'certeza' : 'apoyos'];
    if (!d) return M.INFO_SIN_FECHAS;
    if (d.todoElAnio) return tipo === 'certeza' ? M.INFO_ANUAL : M.INFO_ANUAL_APOYOS;
    const formato = v => v.split('-').reverse().join('/');
    return M.INFO_PERIODO(formato(d.inicio), formato(d.fin));
}
async function enviarInformacion(message, programa, sub, { soloConsulta = true, enviarDocumento = async ruta => message.reply(MessageMedia.fromFilePath(ruta), undefined, { sendMediaAsDocument:true }), enviarImagen = async ruta => message.reply(MessageMedia.fromFilePath(ruta)) } = {}) {
    if (sub.imagen) await enviarImagen(catalogo.ruta(sub.imagen));
    else await message.reply(M.INFO_SIN_IMAGEN);
    if (programa.tipo !== 'certeza') {
        const formato = catalogo.leer().disponibilidad?.apoyos?.formato || sub.formato;
        if (formato) {
            await enviarDocumento(catalogo.ruta(formato));
            await message.reply(M.INFO_FORMATO_SOLICITUD);
        }
    }
    await message.reply(M.INFO_FICHA(sub.nombre, periodoInformativo(programa.tipo), soloConsulta));
}
async function mostrarInformacion(message, cliente, actualizarCliente) {
    const opciones = programasInformativos();
    actualizarCliente(message.from, { estado:'informacion_programa', menuInformacion:opciones.map(p=>({id:p.id,nombre:p.nombre})), programaInformacion:null });
    await message.reply(M.INFO_PROGRAMAS(formatearOpciones(opciones.map(p=>p.nombre))));
}
async function manejarInformacion(message, cliente, actualizarCliente, volver) {
    if (!['informacion_programa','informacion_subprograma'].includes(cliente?.estado)) return false;
    if (message.type !== 'chat') return true;
    const texto = String(message.body || '').trim();
    if (texto === '0') {
        if (cliente.estado === 'informacion_programa') await volver(message, cliente, actualizarCliente);
        else await mostrarInformacion(message, cliente, actualizarCliente);
        return true;
    }
    const programas = programasInformativos();
    const mostrado = cliente.menuInformacion || [];
    const nombre = encontrarOpcion(texto, mostrado.map(p=>p.nombre));
    const id = mostrado.find(p=>p.nombre === nombre)?.id;
    if (cliente.estado === 'informacion_programa') {
        const programa = programas.find(p=>p.id === id);
        if (!programa) { await mostrarInformacion(message, cliente, actualizarCliente); return true; }
        const subs = programa.subprogramas.filter(s=>s.estado !== 'borrador');
        actualizarCliente(message.from, { estado:'informacion_subprograma', programaInformacion:programa.id, menuInformacion:subs.map(s=>({id:s.id,nombre:s.nombre})) });
        await message.reply(M.INFO_SUBPROGRAMAS(formatearOpciones(subs.map(s=>s.nombre))));
    } else {
        const programa = programas.find(p=>p.id === cliente.programaInformacion);
        const sub = programa?.subprogramas.find(s=>s.id === id && s.estado !== 'borrador');
        if (!sub) { await mostrarInformacion(message, cliente, actualizarCliente); return true; }
        try { await enviarInformacion(message, programa, sub); }
        catch (_) { await message.reply(M.INFO_ERROR); return true; }
        await mostrarInformacion(message, cliente, actualizarCliente);
    }
    return true;
}
module.exports = { programasInformativos, periodoInformativo, enviarInformacion, mostrarInformacion, manejarInformacion };
