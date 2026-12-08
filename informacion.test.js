const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),os=require('os'),path=require('path');
const {crearCatalogo,catalogo}=require('./catalogo-programas');
const {programasInformativos,periodoInformativo,enviarInformacion,mostrarInformacion,manejarInformacion}=require('./flujo-informacion');
test('Información incluye inactivos y excluye borradores; fechas son informativas',()=>{
 const data=catalogo.leer();const copia=structuredClone(data);copia.programas[0].estado='inactivo';
 assert.ok(programasInformativos(copia).some(p=>p.id===copia.programas[0].id));
 copia.programas[0].estado='borrador';assert.ok(!programasInformativos(copia).some(p=>p.id===copia.programas[0].id));
 assert.match(periodoInformativo('certeza',data),/todo el año/);
 assert.match(periodoInformativo('programas',data),/01\/09\/2027 al 30\/11\/2027/);
});
test('Fechas se validan, persisten, detectan conflictos y no activan programas',t=>{
 const raiz=fs.mkdtempSync(path.join(os.tmpdir(),'periodos-'));t.after(()=>fs.rmSync(raiz,{recursive:true,force:true}));
 const data=catalogo.leer();fs.writeFileSync(path.join(raiz,'catalogo-programas.json'),JSON.stringify(data));const c=crearCatalogo({raiz});
 const malo=structuredClone(data.disponibilidad);malo.apoyos.fin='2027-02-30';assert.throws(()=>c.guardarDisponibilidad(malo,data.version));
 const guardado=c.guardarDisponibilidad(data.disponibilidad,data.version);assert.deepEqual(guardado.programas,data.programas);
 assert.deepEqual(c.leer().disponibilidad,data.disponibilidad);assert.throws(()=>c.guardarDisponibilidad(data.disponibilidad,data.version),e=>e.status===409);
});
test('Certeza envía la imagen correcta y texto anual sin crear inscripción',async()=>{
 const p=catalogo.leer().programas.find(p=>p.tipo==='certeza');
 for(const sub of p.subprogramas){const imagenes=[],mensajes=[];await enviarInformacion({reply:async s=>mensajes.push(s)},p,sub,{enviarImagen:async p=>imagenes.push(p)});
 assert.equal(imagenes[0],catalogo.ruta(sub.imagen));assert.match(imagenes[0],/\.jpg$/);assert.match(mensajes[0],/todo el año/);}
});
test('Navegación informativa conserva inscripciones y permite volver',async()=>{
 const cliente={inscripciones:[{id:'anterior'}]},respuestas=[];const msg={from:'x',type:'chat',body:'1',reply:async s=>respuestas.push(s)};const update=(_,c)=>Object.assign(cliente,c);
 await mostrarInformacion(msg,cliente,update);assert.equal(cliente.estado,'informacion_programa');
 await manejarInformacion(msg,cliente,update,()=>{});assert.equal(cliente.estado,'informacion_subprograma');
 msg.body='0';await manejarInformacion(msg,cliente,update,()=>{});assert.equal(cliente.estado,'informacion_programa');
 let volvio=false;await manejarInformacion(msg,cliente,update,()=>{volvio=true});assert.ok(volvio);assert.deepEqual(cliente.inscripciones,[{id:'anterior'}]);
});
test('Apoyos envía imagen y PDF, con instrucciones para llenarlo',async()=>{
 const p=catalogo.leer().programas.find(p=>p.tipo!=='certeza' && p.subprogramas.some(s=>s.formato));const sub=p.subprogramas.find(s=>s.formato);const envios=[];
 await enviarInformacion({reply:async s=>envios.push(s)},p,sub,{enviarImagen:async()=>envios.push('imagen'),enviarDocumento:async p=>envios.push(p)});
 assert.equal(envios[0],'imagen');assert.match(envios[1],/\.pdf$/i);assert.match(envios[2],/Llénelo/);
});
test('PDF general se valida y se conserva al editar periodos',t=>{
 const raiz=fs.mkdtempSync(path.join(os.tmpdir(),'formato-'));t.after(()=>fs.rmSync(raiz,{recursive:true,force:true}));
 const data=catalogo.leer();fs.mkdirSync(path.join(raiz,'assets/catalogo'),{recursive:true});
 fs.writeFileSync(path.join(raiz,'assets/catalogo/formato.pdf'),'%PDF-1.4');fs.writeFileSync(path.join(raiz,'assets/catalogo/foto.jpg'),'foto');
 fs.writeFileSync(path.join(raiz,'catalogo-programas.json'),JSON.stringify(data));const c=crearCatalogo({raiz});const d=structuredClone(data.disponibilidad);
 d.apoyos.formato='assets/catalogo/foto.jpg';assert.throws(()=>c.guardarDisponibilidad(d,data.version),/PDF/);
 d.apoyos.formato='assets/catalogo/formato.pdf';const guardado=c.guardarDisponibilidad(d,data.version);assert.equal(guardado.disponibilidad.apoyos.formato,d.apoyos.formato);
 delete d.apoyos.formato;assert.equal(c.guardarDisponibilidad(d,guardado.version).disponibilidad.apoyos.formato,'assets/catalogo/formato.pdf');
});
