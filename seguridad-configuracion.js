const fs = require('fs');
const path = require('path');
const { scrypt, randomBytes, timingSafeEqual } = require('crypto');
const { promisify } = require('util');
const derivar = promisify(scrypt);
const DURACION = 10 * 60 * 1000;
async function hashPin(pin) {
    if (!/^\d{6}$/.test(pin)) throw fallo('El PIN debe contener exactamente seis dígitos.', 422);
    const sal = randomBytes(16).toString('hex');
    const hash = await derivar(pin, sal, 64, { N:16384, r:8, p:1 });
    return { algoritmo:'scrypt', sal, hash:hash.toString('hex') };
}
function fallo(message, status=401) { return Object.assign(new Error(message),{status}); }
function crearSeguridad({ raiz=__dirname, ahora=Date.now }={}) {
    const sesiones=new Map();let intentos=0,bloqueadoHasta=0,ocupado=false;
    const local=path.join(raiz,'pin-configuracion.local.json');
    function credencial(){return JSON.parse(fs.readFileSync(fs.existsSync(local)?local:path.join(raiz,'pin-configuracion.json'),'utf8'));}
    async function verificar(pin) {
        if(ahora()<bloqueadoHasta)throw fallo('Demasiados intentos. Espere cinco minutos.',429);
        if(bloqueadoHasta){intentos=0;bloqueadoHasta=0;}
        const c=credencial();
        const hash=await derivar(String(pin||''),c.sal,64,{N:16384,r:8,p:1});
        const esperado=Buffer.from(c.hash,'hex');
        if(!/^\d{6}$/.test(String(pin))||esperado.length!==hash.length||!timingSafeEqual(hash,esperado)){
            intentos++;if(intentos>=5)bloqueadoHasta=ahora()+5*60*1000;
            throw fallo(intentos>=5?'Demasiados intentos. Espere cinco minutos.':'PIN incorrecto.',intentos>=5?429:401);
        }
        intentos=0;bloqueadoHasta=0;
    }
    function validar(token, renovar=false){
        const fecha=sesiones.get(token);
        if(fecha===undefined||ahora()-fecha>=DURACION){sesiones.delete(token);throw fallo('La configuración está bloqueada. Introduzca el PIN.');}
        if(renovar)sesiones.set(token,ahora());
    }
    async function exclusivo(fn){if(ocupado)throw fallo('Hay una verificación en curso. Intente nuevamente.',429);ocupado=true;try{return await fn();}finally{ocupado=false;}}
    return {
        validar,
        bloquear(token){sesiones.delete(token);},
        entrar(pin){return exclusivo(async()=>{await verificar(pin);for(const [t,f]of sesiones)if(ahora()-f>=DURACION)sesiones.delete(t);const token=randomBytes(32).toString('hex');sesiones.set(token,ahora());return {token,inactividadMs:DURACION};});},
        cambiar(token,actual,nuevo){return exclusivo(async()=>{validar(token);await verificar(actual);const c=await hashPin(nuevo);validar(token);fs.writeFileSync(local+'.tmp',JSON.stringify(c,null,2)+'\n',{mode:0o600});fs.renameSync(local+'.tmp',local);sesiones.clear();return {cambiado:true};});},
    };
}
module.exports={crearSeguridad,hashPin};
