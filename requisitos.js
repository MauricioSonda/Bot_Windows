const { catalogo, buscar, programaDe } = require('./catalogo-programas');
function obtenerRequisitos(subprograma) {
    const config = buscar(subprograma);
    if (!config?.documentos) throw new Error('No hay requisitos configurados para el subprograma.');
    const formato = programaDe(config.id)?.tipo === 'certeza' ? config.formato : (catalogo.leer().disponibilidad?.apoyos?.formato || config.formato);
    const documentos = config.documentos.map(item => ({ ...item }));
    if (formato && !documentos.some(d => d.id === 'Formato_Solicitud')) documentos.push({id:'Formato_Solicitud',nombre:'Formato de solicitud llenado',tipo:'archivo',opcional:false,instrucciones:''});
    return {
        imagen: config.imagen ? catalogo.ruta(config.imagen) : null,
        formatoSolicitud: formato ? catalogo.ruta(formato) : null,
        documentos,
    };
}
module.exports = { obtenerRequisitos };
