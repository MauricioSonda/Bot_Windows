const { catalogo, buscar, programaDe } = require('./catalogo-programas');
function normalizarOpcion(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[¿?¡!.,;:()/_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarEntrada(value) {
    let texto = normalizarOpcion(value).trim().replace(/\s+por favor$/, '');
    const prefijos = [
        /^(?:hola|buenos dias|buenas tardes|buenas noches|por favor)\s+/,
        /^(?:quiero|quisiera|necesito|solicito|me interesa|vengo por|es por|estoy interesado en|estoy interesada en|me comunico por)\s+/,
        /^(?:inscribirme|registrarme|inscribir|registrar)(?:\s+(?:en|a|al))?\s+/,
        /^(?:(?:el|la|los|las|un|una)\s+)?(?:programa|subprograma|opcion)(?:\s+(?:de|del|para))?\s+/,
        /^(?:el|la|los|las|un|una|a|al|en|para)\s+/,
    ];
    for (let i = 0; i < 6; i += 1) {
        const anterior = texto;
        for (const prefijo of prefijos) texto = texto.replace(prefijo, '');
        if (texto === anterior) break;
    }
    return texto.trim();
}

function obtenerProgramas() {
    return catalogo.leer().programas.filter(p => p.estado === 'activo').map(p => p.nombre);
}

function obtenerSubprogramas(programa) {
    const p = buscar(programa);
    return p?.estado === 'activo' ? (p.subprogramas || []).filter(s => s.estado === 'activo').map(s => s.nombre) : [];
}

function formatearOpciones(options) {
    return options
        .map(
            (option, index) =>
                `${index + 1}. ${buscar(option)?.etiqueta || option}`,
        )
        .join('\n');
}

function encontrarOpcion(input, options) {
    const trimmedInput = normalizarEntrada(input);
    if (!trimmedInput) return undefined;
    const optionNumber = Number.parseInt(trimmedInput, 10);

    if (
        /^\d+$/.test(trimmedInput) &&
        optionNumber >= 1 &&
        optionNumber <= options.length
    ) {
        return options[optionNumber - 1];
    }

    const normalizedInput = normalizarOpcion(trimmedInput);
    const exacta = options.find((option) => normalizarOpcion(option) === normalizedInput);
    if (exacta) return exacta;
    const coincidencias = options.filter((option) =>
        normalizarOpcion(buscar(option)?.etiqueta) === normalizedInput ||
        (buscar(option)?.alias || []).some((alias) => normalizarOpcion(alias) === normalizedInput));
    return coincidencias.length === 1 ? coincidencias[0] : undefined;
}

function encontrarPrograma(input) {
    return encontrarOpcion(input, obtenerProgramas());
}

module.exports = {
    get ALIAS_DE_OPCIONES() { return Object.fromEntries(catalogo.leer().programas.flatMap(p => [p, ...p.subprogramas]).map(p => [p.nombre, p.alias])); },
    encontrarOpcion,
    encontrarPrograma,
    formatearOpciones,
    obtenerProgramas,
    obtenerSubprogramas,
};

// Los menús guardan identificadores y alias tal como fueron mostrados al cliente.
function guardarMenu(nombres) {
    return nombres.map(nombre => { const item = buscar(nombre); return { id: item?.id, nombre, alias: [...(item?.alias || []), item?.etiqueta].filter(Boolean) }; });
}
function resolverMenu(entrada, menu, disponibles) {
    if (!menu?.length) return encontrarOpcion(entrada, disponibles);
    const texto = normalizarEntrada(entrada);
    const numero = /^\d+$/.test(texto) ? Number(texto) : null;
    const matches = numero !== null ? [menu[numero - 1]].filter(Boolean) : menu.filter(item => [item.nombre, ...item.alias].some(v => normalizarOpcion(v) === texto));
    if (matches.length !== 1) return undefined;
    const actual = buscar(matches[0].id || matches[0].nombre);
    const padre = actual && programaDe(actual.id);
    return actual?.estado === 'activo' && (!padre || padre.estado === 'activo') && disponibles.includes(actual.nombre) ? actual.nombre : undefined;
}
module.exports.guardarMenu = guardarMenu;
module.exports.resolverMenu = resolverMenu;
