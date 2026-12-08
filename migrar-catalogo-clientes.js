const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { guardarMenu, obtenerSubprogramas } = require('./programas');
const { programasDisponibles, subprogramasDisponibles } = require('./inscripciones');
const { buscar } = require('./catalogo-programas');
const { obtenerRequisitos } = require('./requisitos');
function completar(registro) {
    if (['esperando_programa', 'esperando_otro_programa'].includes(registro.estado) && !registro.menuProgramas) registro.menuProgramas = guardarMenu(programasDisponibles(registro));
    if (registro.estado === 'esperando_subprograma' && !registro.menuSubprogramas) registro.menuSubprogramas = guardarMenu(subprogramasDisponibles(registro, registro.programa));
    if (registro.estado === 'esperando_tramite_certeza' && !registro.menuTramites) registro.menuTramites = guardarMenu(obtenerSubprogramas('Certeza jurídica'));
    for (const item of registro.inscripciones || []) completar(item);
    if (!registro.subprograma || !registro.programa || registro.destinoAtencion === 'certeza') return;
    const sub = buscar(registro.subprograma), programa = buscar(registro.programa);
    if (!sub?.documentos || !programa?.subprogramas) return;
    registro.programaId ||= programa.id;
    registro.subprogramaId ||= sub.id;
    if (registro.expedienteId && !registro.fichaInscripcion) {
        const ficha = obtenerRequisitos(registro.subprogramaId);
        registro.fichaInscripcion = { ...ficha, documentos: registro.requisitos?.length ? registro.requisitos.map(r => ({ ...r })) : ficha.documentos };
    }
}
function migrarCatalogoClientes(clientes, archivo) {
    const antes = JSON.stringify(clientes);
    for (const registro of Object.values(clientes)) completar(registro);
    if (JSON.stringify(clientes) === antes || !fs.existsSync(archivo)) return false;
    const directorio = path.join(path.dirname(archivo), 'respaldos-catalogo');fs.mkdirSync(directorio, { recursive:true });
    fs.copyFileSync(archivo, path.join(directorio, `clientes-${randomUUID()}.json`));
    fs.writeFileSync(archivo + '.tmp', JSON.stringify(clientes,null,2)+'\n', { mode:0o600 });fs.renameSync(archivo+'.tmp',archivo);
    return true;
}
module.exports = { migrarCatalogoClientes };
