const fs = require('fs');
const CONFIG = require('./configuracion');
// Solo estos JSON de datos operativos; nunca recorre ni elimina expedientes.
function limpiarRegistros(config = CONFIG) {
    const archivos = [
        [config.ARCHIVO_CLIENTES, {}],
        [config.ARCHIVO_ATENCION_HUMANA, []],
        [config.ARCHIVO_REVISIONES, { expedientes: {}, historial: [] }],
    ];
    const originales = archivos.map(([ruta]) => fs.existsSync(ruta) ? fs.readFileSync(ruta) : null);
    try {
        for (const [ruta, vacio] of archivos) fs.writeFileSync(ruta + '.limpieza.tmp', JSON.stringify(vacio, null, 2) + '\n', { mode: 0o600 });
        for (const [ruta] of archivos) fs.renameSync(ruta + '.limpieza.tmp', ruta);
    } catch (error) {
        for (let i = 0; i < archivos.length; i++) {
            const ruta = archivos[i][0];
            if (originales[i] !== null) fs.writeFileSync(ruta, originales[i]);
            else if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
        }
        throw error;
    } finally {
        for (const [ruta] of archivos) if (fs.existsSync(ruta + '.limpieza.tmp')) fs.unlinkSync(ruta + '.limpieza.tmp');
    }
    return { reiniciado: true };
}
module.exports = { limpiarRegistros };
