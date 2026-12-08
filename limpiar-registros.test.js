const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),os=require('os'),path=require('path');
const {limpiarRegistros}=require('./limpiar-registros');
test('Limpieza completa vacía los tres JSON sin tocar expedientes ni configuración',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'limpieza-bot-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const config={ARCHIVO_CLIENTES:path.join(dir,'clientes.json'),ARCHIVO_ATENCION_HUMANA:path.join(dir,'solicitudes.json'),ARCHIVO_REVISIONES:path.join(dir,'revisiones.json')};
 for(const ruta of Object.values(config))fs.writeFileSync(ruta,JSON.stringify({registro:'prueba'}));
 const doc=path.join(dir,'expediente.pdf'),catalogo=path.join(dir,'catalogo.json');fs.writeFileSync(doc,'documento');fs.writeFileSync(catalogo,'catalogo');
 assert.equal(limpiarRegistros(config).reiniciado,true);
 assert.deepEqual(JSON.parse(fs.readFileSync(config.ARCHIVO_CLIENTES)),{});
 assert.deepEqual(JSON.parse(fs.readFileSync(config.ARCHIVO_ATENCION_HUMANA)),[]);
 assert.deepEqual(JSON.parse(fs.readFileSync(config.ARCHIVO_REVISIONES)),{expedientes:{},historial:[]});
 assert.equal(fs.readFileSync(doc,'utf8'),'documento');assert.equal(fs.readFileSync(catalogo,'utf8'),'catalogo');
});
