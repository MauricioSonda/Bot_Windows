const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { validarArchivo } = require('./formatos-archivos');
const normalizar = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:()/_-]+/g, ' ').replace(/\s+/g, ' ').trim();
function fallo(mensaje, status = 422) { return Object.assign(new Error(mensaje), { status }); }
function crearCatalogo({ raiz = __dirname, archivo = path.join(raiz, 'catalogo-programas.json') } = {}) {
    function leer() { return JSON.parse(fs.readFileSync(archivo, 'utf8')); }
    function ruta(rel) {
        if (typeof rel !== 'string' || !/^assets\/catalogo\/[a-zA-Z0-9 _.-]+$/.test(rel)) throw fallo('Archivo del catálogo inválido.');
        const destino = path.join(raiz, rel), base = fs.realpathSync(path.join(raiz, 'assets/catalogo'));
        if (!fs.realpathSync(destino).startsWith(base + path.sep)) throw fallo('Archivo fuera del catálogo.');
        return destino;
    }
    function texto(v, nombre, obligatorio = true) {
        if (typeof v !== 'string' || v.length > 500 || (obligatorio && !v.trim())) throw fallo(`Revise ${nombre}.`);
        return v.trim();
    }
    function aliases(v) {
        if (!Array.isArray(v) || v.length > 60) throw fallo('Máximo 60 alias por opción.');
        return [...new Set(v.map(x => texto(x, 'los alias')))];
    }
    function validarOpciones(items) {
        const nombres = new Map();
        for (const item of items) for (const nombre of [item.nombre, item.etiqueta, ...item.alias].filter(Boolean)) {
            const key = normalizar(nombre);
            if (!key || /^\d+$/.test(key)) throw fallo('Los nombres y alias no pueden ser números ni estar vacíos.');
            if (nombres.has(key) && nombres.get(key) !== item.id) throw fallo(`El alias o nombre «${nombre}» coincide con otra opción del mismo menú.`);
            nombres.set(key, item.id);
        }
    }
    function guardar(entrada, version) {
        const anterior = leer();
        if (version !== anterior.version) throw fallo('El catálogo cambió en otra ventana. Recargue antes de guardar.', 409);
        if (!entrada || typeof entrada !== 'object') throw fallo('Programa inválido.');
        const previo = anterior.programas.find(p => p.id === entrada.id);
        if (entrada.id && !previo) throw fallo('Programa no encontrado.', 404);
        if (previo?.tipo === 'certeza' && entrada.nombre !== previo.nombre) throw fallo('El nombre de la rama Certeza jurídica debe conservarse. Puede editar sus trámites y alias.');
        const estado = (v) => { if (!['borrador', 'activo', 'inactivo'].includes(v)) throw fallo('Estado inválido.'); return v; };
        if (!Array.isArray(entrada.subprogramas) || entrada.subprogramas.length > 50) throw fallo('Revise los subprogramas.');
        const historial = (old, nombre) => [...new Set([...(old?.nombresAnteriores || []), ...(old && old.nombre !== nombre ? [old.nombre] : [])])];
        const nombre = texto(entrada.nombre, 'el nombre del programa');
        const programa = { id: previo?.id || randomUUID(), nombre, etiqueta: texto(entrada.etiqueta || nombre, 'la etiqueta'), alias: aliases(entrada.alias || []), nombresAnteriores: historial(previo, nombre), estado: estado(entrada.estado), tipo: previo?.tipo || 'programas', orden: Number(entrada.orden ?? anterior.programas.length + 1), subprogramas: [] };
        const vistos = new Set();
        for (const sub of entrada.subprogramas) {
            const old = previo?.subprogramas.find(s => s.id === sub.id);
            if (sub.id && !old) throw fallo('Identificador de subprograma desconocido.');
            const id = old?.id || randomUUID();
            if (vistos.has(id)) throw fallo('Subprograma duplicado.'); vistos.add(id);
            const nombre = texto(sub.nombre, 'el nombre del subprograma');
            const nuevo = { id, nombre, alias: aliases(sub.alias || []), nombresAnteriores: historial(old, nombre), estado: estado(sub.estado), imagen: sub.imagen || null, formato: sub.formato || null, documentos: [] };
            for (const [campo, tipos] of [['imagen', ['jpg','jpeg','png','webp']], ['formato', ['pdf']]]) {
                if (nuevo[campo]) { ruta(nuevo[campo]); if (!tipos.includes(path.extname(nuevo[campo]).slice(1).toLowerCase())) throw fallo(`Tipo de ${campo} inválido.`); }
            }
            if (!Array.isArray(sub.documentos) || sub.documentos.length > 60) throw fallo('Revise los requisitos.');
            const ids = new Set();
            for (const doc of sub.documentos) {
                const id = doc.id || `Documento_${randomUUID()}`;
                if (!/^[a-zA-Z0-9_-]{1,90}$/.test(id) || ids.has(id)) throw fallo('Identificador de requisito inválido o duplicado.');
                ids.add(id);
                if (!['archivo', 'texto'].includes(doc.tipo)) throw fallo('Tipo de respuesta inválido.');
                nuevo.documentos.push({ id, nombre: texto(doc.nombre, 'el nombre del requisito'), instrucciones: texto(doc.instrucciones || '', 'las instrucciones', false), tipo: doc.tipo, opcional: !!doc.opcional });
            }
            if (nuevo.formato && !ids.has('Formato_Solicitud')) nuevo.documentos.push({ id: 'Formato_Solicitud', nombre: 'Formato de solicitud llenado', instrucciones: '', tipo: 'archivo', opcional: false });
            const formato = nuevo.documentos.find(d => d.id === 'Formato_Solicitud');
            if (formato && (!nuevo.formato || formato.tipo !== 'archivo' || formato.opcional)) throw fallo('El requisito Formato_Solicitud debe ser obligatorio, de archivo y tener un PDF asociado.');
            if (programa.tipo !== 'certeza' && nuevo.estado === 'activo' && (!nuevo.imagen || !nuevo.formato || !nuevo.documentos.length)) throw fallo('Para activar un subprograma debe cargar imagen, formato PDF y requisitos.');
            programa.subprogramas.push(nuevo);
        }
        if (previo?.subprogramas.some(s => !vistos.has(s.id))) throw fallo('No se pueden eliminar subprogramas existentes. Desactívelos.');
        validarOpciones(programa.subprogramas);
        if (programa.estado === 'activo' && !programa.subprogramas.some(s => s.estado === 'activo')) throw fallo('Un programa activo requiere al menos un subprograma activo.');
        const programas = previo ? anterior.programas.map(p => p.id === previo.id ? programa : p) : [...anterior.programas, programa];
        if (!Number.isInteger(programa.orden) || programa.orden < 0 || programa.orden > 999) throw fallo('El orden debe ser un entero entre 0 y 999.');
        const nombresGlobales = new Map();
        for (const item of programas.flatMap(p => [p, ...p.subprogramas])) for (const nombre of [item.nombre, ...(item.nombresAnteriores || [])]) {
            const key = normalizar(nombre);
            if (nombresGlobales.has(key) && nombresGlobales.get(key) !== item.id) throw fallo('Ese nombre ya identifica otro programa o subprograma: ' + nombre);
            nombresGlobales.set(key, item.id);
        }
        programas.sort((a,b) => (a.orden ?? 0) - (b.orden ?? 0));
        validarOpciones(programas);
        const actualizado = { ...anterior, version: anterior.version + 1, actualizadoEn: new Date().toISOString(), programas };
        const respaldos = path.join(path.dirname(archivo), 'respaldos-catalogo'); fs.mkdirSync(respaldos, { recursive: true });
        fs.writeFileSync(path.join(respaldos, `${anterior.version}-${randomUUID()}.json`), JSON.stringify(anterior, null, 2), { flag: 'wx', mode: 0o600 });
        const temporal = archivo + '.tmp'; fs.writeFileSync(temporal, JSON.stringify(actualizado, null, 2) + '\n', { mode: 0o600 }); fs.renameSync(temporal, archivo);
        return actualizado;
    }
    function guardarDisponibilidad(disponibilidad, version) {
        const anterior = leer();
        if (version !== anterior.version) throw fallo('El catálogo cambió. Recargue antes de guardar.', 409);
        const validada = {};
        for (const grupo of ['certeza', 'apoyos']) {
            const dato = disponibilidad?.[grupo];
            if (!dato || typeof dato.todoElAnio !== 'boolean') throw fallo('Revise la disponibilidad.');
            if (!dato.todoElAnio) {
                const fecha = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
                if (!fecha(dato.inicio) || !fecha(dato.fin) || dato.fin < dato.inicio) throw fallo('Indique fechas válidas y un periodo en orden.');
            }
            validada[grupo] = { todoElAnio: dato.todoElAnio, inicio: dato.todoElAnio ? '' : dato.inicio, fin: dato.todoElAnio ? '' : dato.fin };
        }
        const formato = disponibilidad.apoyos.formato ?? anterior.disponibilidad?.apoyos?.formato;
        if (formato) {
            if (path.extname(ruta(formato)).toLowerCase() !== '.pdf') throw fallo('El formato de solicitud debe ser PDF.');
            validada.apoyos.formato = formato;
        }
        const actualizado = { ...anterior, version: anterior.version + 1, disponibilidad: validada };
        const respaldos = path.join(path.dirname(archivo), 'respaldos-catalogo'); fs.mkdirSync(respaldos, { recursive:true });
        fs.writeFileSync(path.join(respaldos, `${anterior.version}-${randomUUID()}.json`), JSON.stringify(anterior), {flag:'wx', mode:0o600});
        fs.writeFileSync(archivo + '.tmp', JSON.stringify(actualizado, null, 2) + '\n', {mode:0o600}); fs.renameSync(archivo + '.tmp', archivo);
        return actualizado;
    }
    async function subir(datos) {
        if (!datos?.data || datos.data.length > 14 * 1024 * 1024) throw fallo('Máximo 10 MB por archivo.', 413);
        const validado = await validarArchivo(datos);
        if (!['image/jpeg','image/png','image/webp','application/pdf'].includes(validado.mimetype)) throw fallo('Use JPG, PNG, WEBP o PDF.');
        if (validado.contenido.length > 10 * 1024 * 1024) throw fallo('Máximo 10 MB por archivo.', 413);
        const rel = `assets/catalogo/${randomUUID()}.${validado.extension}`;
        fs.mkdirSync(path.join(raiz, 'assets/catalogo'), { recursive: true });
        fs.writeFileSync(path.join(raiz, rel), validado.contenido, { flag: 'wx', mode: 0o600 });
        return { archivo: rel };
    }
    return { leer, guardar, guardarDisponibilidad, subir, ruta };
}
const catalogo = crearCatalogo();
function opciones() { return catalogo.leer().programas.flatMap(p => [p, ...p.subprogramas]); }
function buscar(nombre) { return opciones().find(p => p.id === nombre || p.nombre === nombre || p.nombresAnteriores?.includes(nombre)); }
function programaDe(sub) { return catalogo.leer().programas.find(p => p.subprogramas.some(s => s.id === sub)); }
module.exports = { crearCatalogo, catalogo, buscar, programaDe, normalizar };
