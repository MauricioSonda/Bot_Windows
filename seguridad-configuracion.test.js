const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),os=require('os'),path=require('path');const {Readable}=require('stream');
const {crearSeguridad,hashPin}=require('./seguridad-configuracion');const {atenderCatalogo}=require('./api-catalogo');
async function caso(t){const raiz=fs.mkdtempSync(path.join(os.tmpdir(),'pin-test-'));t.after(()=>fs.rmSync(raiz,{recursive:true,force:true}));fs.writeFileSync(path.join(raiz,'pin-configuracion.json'),JSON.stringify(await hashPin('123456')));let reloj=1000;const s=crearSeguridad({raiz,ahora:()=>reloj});return {s,raiz,avanzar:ms=>reloj+=ms};}
test('PIN: bloqueo, inactividad y renovación solo por actividad',async t=>{
 const {s,avanzar}=await caso(t);await assert.rejects(s.entrar('999999'),{status:401});const {token}=await s.entrar('123456');s.validar(token);avanzar(599999);s.validar(token,true);avanzar(599999);s.validar(token);avanzar(1);assert.throws(()=>s.validar(token),{status:401});
 const nuevo=await s.entrar('123456');s.bloquear(nuevo.token);assert.throws(()=>s.validar(nuevo.token),{status:401});
});
test('Cinco intentos bloquean por cinco minutos',async t=>{
 const {s,avanzar}=await caso(t);for(let i=0;i<5;i++)await assert.rejects(s.entrar('999999'));
 await assert.rejects(s.entrar('123456'),{status:429});avanzar(300000);assert.ok((await s.entrar('123456')).token);
});
test('Cambio local conserva hash compartido, invalida sesiones y persiste al reiniciar',async t=>{
 const {s,raiz}=await caso(t);const base=fs.readFileSync(path.join(raiz,'pin-configuracion.json'),'utf8');const a=await s.entrar('123456'),b=await s.entrar('123456');
 await assert.rejects(s.cambiar(a.token,'999999','654321'));await s.cambiar(a.token,'123456','654321');
 assert.throws(()=>s.validar(a.token));assert.throws(()=>s.validar(b.token));assert.equal(fs.readFileSync(path.join(raiz,'pin-configuracion.json'),'utf8'),base);
 const local=fs.readFileSync(path.join(raiz,'pin-configuracion.local.json'),'utf8');assert.ok(!local.includes('654321'));
 const reinicio=crearSeguridad({raiz});await assert.rejects(reinicio.entrar('123456'));assert.ok((await reinicio.entrar('654321')).token);
});
test('Todos los endpoints de catálogo rechazan acceso sin sesión y acceso tras salir',async t=>{
 const {s}=await caso(t);const entrar=await s.entrar('123456');
 async function pedir(ruta,method='GET',token=''){let resultado;const request=Readable.from(['{}']);request.method=method;request.headers={host:'127.0.0.1:3080','x-catalogo-token':'nonce','x-configuracion-sesion':token,'content-type':'application/json'};await atenderCatalogo({request,response:{},url:new URL('http://127.0.0.1'+ruta),responder:(status,body)=>resultado={status,body},catalogo:{leer:()=>({programas:[]})},token:'nonce',seguridad:s});return resultado;}
 for(const ruta of ['/api/catalogo','/api/catalogo/archivo','/api/catalogo/programa','/api/catalogo/disponibilidad','/api/catalogo/limpiar-historial'])assert.equal((await pedir(ruta)).status,401);
 assert.equal((await pedir('/api/catalogo','GET',entrar.token)).status,200);
 assert.equal((await pedir('/api/catalogo/seguridad/bloquear','POST',entrar.token)).status,200);
 assert.equal((await pedir('/api/catalogo','GET',entrar.token)).status,401);
});
