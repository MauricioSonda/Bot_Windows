const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os=require('os'), path=require('path');
const { crearCatalogo } = require('./catalogo-programas');
const { guardarMenu, resolverMenu } = require('./programas');
const { migrarCatalogoClientes } = require('./migrar-catalogo-clientes');
const { atenderCatalogo } = require('./api-catalogo');
function escenario(t) {
    const raiz=fs.mkdtempSync(path.join(os.tmpdir(),'catalogo-test-'));t.after(()=>fs.rmSync(raiz,{recursive:true,force:true}));
    fs.cpSync(path.join(__dirname,'assets/catalogo'),path.join(raiz,'assets/catalogo'),{recursive:true});
    fs.copyFileSync(path.join(__dirname,'catalogo-programas.json'),path.join(raiz,'catalogo-programas.json'));
    return {raiz,c:crearCatalogo({raiz})};
}
test('Crea borradores, valida activación y persiste edición sin borrar subprogramas',t=>{
    const {c}=escenario(t);let data=c.leer();
    data=c.guardar({nombre:'Programa nuevo',alias:[],estado:'borrador',subprogramas:[]},data.version);
    const p=data.programas.find(p=>p.nombre==='Programa nuevo');assert.ok(p.id);
    assert.throws(()=>c.guardar({...p,estado:'activo'},data.version),/subprograma activo/);
    const modelo=structuredClone(data.programas[0].subprogramas[0]);delete modelo.id;modelo.nombre='Opción nueva';modelo.alias=['nueva'];
    data=c.guardar({...p,subprogramas:[modelo],estado:'activo'},data.version);
    const creado=data.programas.find(x=>x.id===p.id);
    assert.equal(creado.subprogramas[0].documentos.at(-1).id,'Formato_Solicitud');
    assert.throws(()=>c.guardar({...creado,subprogramas:[],estado:'inactivo'},data.version),/eliminar/);
    const desactivado=c.guardar({...creado,estado:'inactivo'},data.version);
    assert.equal(desactivado.programas.find(x=>x.id===p.id).estado,'inactivo');
});
test('Detecta conflictos, conserva identidad al renombrar y respalda el catálogo anterior',t=>{
    const {c,raiz}=escenario(t);const antes=c.leer(),p=structuredClone(antes.programas[0]);
    p.nombre='Mejoramiento renovado';p.subprogramas[0].nombre='Piso nuevo';
    const despues=c.guardar(p,antes.version);
    const mod=despues.programas.find(x=>x.id===p.id);
    assert.equal(mod.id,p.id);assert.ok(mod.nombresAnteriores.includes('Mejoramiento de vivienda'));
    assert.ok(mod.subprogramas[0].nombresAnteriores.includes('Piso firme'));
    assert.throws(()=>c.guardar(p,antes.version),e=>e.status===409);
    assert.equal(fs.readdirSync(path.join(raiz,'respaldos-catalogo')).length,1);
    const duplicado=structuredClone(mod);duplicado.subprogramas[1].alias=['piso'];
    assert.throws(()=>c.guardar(duplicado,despues.version),/coincide/);
});
test('Los archivos se comprueban por contenido y no se aceptan rutas fuera del catálogo',async t=>{
    const {c}=escenario(t);
    await assert.rejects(c.subir({data:Buffer.from('MZ ejecutable').toString('base64'),filename:'falso.pdf',mimetype:'application/pdf'}));
    const sub=c.leer().programas[0].subprogramas[0];
    const r=await c.subir({data:fs.readFileSync(c.ruta(sub.formato)).toString('base64'),filename:'formato.pdf',mimetype:'application/pdf'});
    assert.ok(fs.existsSync(c.ruta(r.archivo)));assert.throws(()=>c.ruta('../../configuracion.js'));
});
test('Un número se interpreta contra el menú mostrado aunque se reordenen las opciones',()=>{
    const nombres=['Piso firme','Techo firme'];const menu=guardarMenu(nombres);
    assert.equal(resolverMenu('1',menu,[...nombres].reverse()),'Piso firme');
    assert.equal(resolverMenu('1',menu,['Techo firme']),undefined);
    assert.equal(resolverMenu('piso',menu,nombres),'Piso firme');
});
test('La migración preserva requisitos, documentos y carpetas anteriores, con respaldo',t=>{
    const {raiz}=escenario(t);const archivo=path.join(raiz,'clientes.json');
    const cliente={programa:'Mejoramiento de vivienda',subprograma:'Piso firme',expedienteId:'EXP-OLD',carpetaExpediente:'/no/mover',requisitos:[{id:'INE',nombre:'INE anterior'}],documentos:{INE:{estado:'recibido'}}};
    const clientes={demo:cliente};fs.writeFileSync(archivo,JSON.stringify(clientes));
    assert.equal(migrarCatalogoClientes(clientes,archivo),true);
    assert.equal(cliente.carpetaExpediente,'/no/mover');assert.equal(cliente.fichaInscripcion.documentos.length,1);
    assert.deepEqual(cliente.documentos,{INE:{estado:'recibido'}});assert.ok(cliente.subprogramaId);
    assert.equal(migrarCatalogoClientes(clientes,archivo),false);
});
test('La API de catálogo exige token local y rechaza origen externo y eliminación',async t=>{
    const {c}=escenario(t);
    async function pedir(method,headers={}) {let respuesta;await atenderCatalogo({request:{method,headers:{host:'127.0.0.1:3080',...headers}},response:{},url:new URL('http://127.0.0.1/api/catalogo/programa'),responder:(status,body)=>{respuesta={status,body};},catalogo:c,token:'secreto',seguridad:{validar(){}}});return respuesta;}
    assert.equal((await pedir('POST')).status,403);
    assert.equal((await pedir('POST',{'x-catalogo-token':'secreto','content-type':'application/json',origin:'http://externo'})).status,403);
    assert.equal((await pedir('DELETE',{'x-catalogo-token':'secreto'})).status,405);
});

test('Certeza permite editar trámites y desactivar la rama sin exigir documentos automáticos', t => {
    const {c}=escenario(t);const data=c.leer(),p=data.programas.find(p=>p.tipo==='certeza');
    p.subprogramas[0].alias.push('mi escritura');
    const nuevo=c.guardar(p,data.version);assert.equal(nuevo.programas.find(x=>x.id===p.id).tipo,'certeza');
    assert.throws(()=>c.guardar({...p,nombre:'Otro nombre'},nuevo.version),/conservarse/);
    const off=c.guardar({...p,estado:'inactivo'},nuevo.version);assert.equal(off.programas.find(x=>x.id===p.id).estado,'inactivo');
});
