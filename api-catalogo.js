const fs = require('fs');
const path = require('path');
const { timingSafeEqual } = require('crypto');
async function atenderCatalogo({ request, response, url, responder, catalogo, token, revisiones, limpiarDatos, seguridad }) {
    if (!url.pathname.startsWith('/api/catalogo')) return false;
    const recibido = Buffer.from(String(request.headers['x-catalogo-token'] || ''));
    const esperado = Buffer.from(token);
    const host = String(request.headers.host || '').split(':')[0];
    if (!['127.0.0.1','localhost'].includes(host) || recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) { responder(403, { error: 'Catálogo local no autorizado.' }); return true; }
    try {
        const sesion=String(request.headers['x-configuracion-sesion'] || '');
        if(url.pathname.startsWith('/api/catalogo/seguridad/')) {
            if(request.method!=='POST') throw Object.assign(new Error('Método no permitido.'),{status:405});
            if ((request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) || request.headers['sec-fetch-site'] === 'cross-site' || !String(request.headers['content-type']).startsWith('application/json')) throw Object.assign(new Error('Origen no permitido.'),{status:403});
            let body='';for await(const c of request){body+=c;if(Buffer.byteLength(body)>2048)throw Object.assign(new Error('Solicitud demasiado grande.'),{status:413});}
            let datos;try{datos=JSON.parse(body);}catch{throw Object.assign(new Error('JSON inválido.'),{status:400});}
            const accion=url.pathname.split('/').pop();
            if(accion==='entrar')responder(200,await seguridad.entrar(datos.pin));
            else if(accion==='bloquear'){seguridad.bloquear(sesion);responder(200,{bloqueado:true});}
            else if(accion==='actividad'){seguridad.validar(sesion,true);responder(200,{activo:true});}
            else if(accion==='cambiar')responder(200,await seguridad.cambiar(sesion,datos.actual,datos.nuevo));
            else responder(404,{error:'Operación desconocida.'});
            return true;
        }
        seguridad.validar(sesion);
        if (request.method === 'GET' && url.pathname === '/api/catalogo') responder(200, catalogo.leer());
        else if (request.method === 'GET' && url.pathname === '/api/catalogo/archivo') {
            const archivo = catalogo.ruta(url.searchParams.get('ruta'));
            const tipo = { '.pdf':'application/pdf', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp' }[path.extname(archivo).toLowerCase()];
            response.writeHead(200, { 'Content-Type': tipo || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
            response.end(fs.readFileSync(archivo));
        } else if (request.method === 'POST' && ['/api/catalogo/programa','/api/catalogo/archivo','/api/catalogo/disponibilidad','/api/catalogo/limpiar-historial'].includes(url.pathname)) {
            if ((request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) || request.headers['sec-fetch-site'] === 'cross-site' || !String(request.headers['content-type']).startsWith('application/json')) throw Object.assign(new Error('Origen de solicitud no permitido.'), { status:403 });
            let body = '', size = 0;
            for await (const chunk of request) { size += Buffer.byteLength(chunk); if (size > 15 * 1024 * 1024) throw Object.assign(new Error('Archivo demasiado grande.'), { status:413 }); body += chunk; }
            let datos; try { datos = JSON.parse(body); } catch { throw Object.assign(new Error('JSON inválido.'), { status:400 }); }
            if (url.pathname.endsWith('/limpiar-historial')) {
                if (datos.confirmacion !== 'BORRAR') throw Object.assign(new Error('Confirme la limpieza del historial.'), {status:400});
                if (!limpiarDatos) throw Object.assign(new Error('Reinicie el bot para habilitar la limpieza completa.'), {status:503});
                responder(200, await limpiarDatos()); return true;
            }
            responder(200, url.pathname.endsWith('/disponibilidad') ? catalogo.guardarDisponibilidad(datos.disponibilidad, datos.version) : url.pathname.endsWith('/programa') ? catalogo.guardar(datos.programa, datos.version) : await catalogo.subir(datos));
        } else responder(405, { error: 'Operación no permitida. No se pueden eliminar programas.' });
    } catch (error) { responder(error.status || 422, { error: error.message }); }
    return true;
}
module.exports = { atenderCatalogo };
