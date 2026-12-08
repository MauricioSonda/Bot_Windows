const { test } = require('node:test');
const assert = require('node:assert/strict');
const { opcionesDestino, mostrarDestino, crearFlujoDestino } = require('./flujo-destino');
const CONFIG = require('./configuracion');
const { crearRespuestaConRetraso } = require('./retrasos');
const [certeza, programas] = CONFIG.OPCIONES_DESTINO;
test('Disponibilidad: ambos, solo certeza, solo programas o ninguno', () => {
    for (const [p,c,esperado] of [[true,true,[certeza,programas]],[false,true,[certeza]],[true,false,[programas]],[false,false,[]]]) {
        assert.deepEqual(opcionesDestino({},()=>p?['P']:[],()=>c?['C']:[]),[...esperado, require('./mensajes').OPCION_INFORMACION]);
    }
});
test('Menú sin programas, opción retirada y cancelación sin atención humana', async () => {
    const cliente={nombreCompleto:'Mauricio Sonda',inscripciones:[{id:'anterior'}]};
    const mensajes=[];const msg={from:'prueba',type:'chat',body:'2',reply:async s=>mensajes.push(s)};
    const actualizar=(_,c)=>Object.assign(cliente,c);
    await mostrarDestino(msg,cliente,actualizar,[certeza]);
    assert.doesNotMatch(mensajes.at(-1),/2\. Inscribirse/);
    const flujo=crearFlujoDestino({actualizarCliente:actualizar, disponibles:()=>[certeza],registrar:()=>assert.fail('No debe registrar atención')});
    await flujo(msg,cliente);assert.equal(cliente.estado,'esperando_destino');
    cliente.menuDestino=[certeza,programas];await flujo(msg,cliente);
    assert.deepEqual(cliente.menuDestino,[certeza]);
    msg.body='cancelar';await flujo(msg,cliente);
    assert.equal(cliente.estado,'consulta_cancelada');assert.equal(cliente.inscripciones.length,1);
    assert.match(mensajes.at(-1),/envie mensaje de nuevo/);
    assert.equal(await flujo(msg,cliente),false);
});
test('Sin servicios cierra la consulta sin solicitar atención personal', async () => {
    let cambios;let respuesta;
    await mostrarDestino({from:'x',reply:async s=>respuesta=s},{},(_,c)=>cambios=c,[]);
    assert.equal(cambios.estado,'consulta_cancelada');assert.match(respuesta,/no hay servicios/);
});
test('Windows mantiene retrasos y permite desactivarlos explícitamente',async()=>{
    assert.equal(CONFIG.REPLY_DELAY_ENABLED,true);
    const r=crearRespuestaConRetraso({reply:async()=>{}},{config:{...CONFIG,REPLY_DELAY_ENABLED:false},esperar:async()=>assert.fail('No debe esperar')});
    r.marcarInicio();await r.mensaje.reply('Hola');await r.mensaje.reply('Nombre');
});
