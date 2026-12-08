(() => {
    const el=id=>document.getElementById(id);
    // Un único campo accesible conserva pegado, selección y navegación del teclado.
    document.querySelectorAll('#pin-acceso, #form-cambiar-pin input[type=password]').forEach(input=>{
        const contenedor=document.createElement('span');contenedor.className='pin-segmentado';
        const vista=document.createElement('span');vista.className='pin-posiciones';vista.setAttribute('aria-hidden','true');
        const posiciones=Array.from({length:6},()=>{const p=document.createElement('span');p.className='pin-posicion';vista.append(p);return p;});
        input.before(contenedor);contenedor.append(input,vista);
        function pintar(){
            input.value=input.value.replace(/[^0-9]/g,'').slice(0,6);
            posiciones.forEach((p,i)=>{const lleno=i<input.value.length;p.textContent=lleno?'*':'';p.classList.toggle('lleno',lleno);p.classList.toggle('actual',i===Math.min(input.selectionStart ?? input.value.length,5));});
        }
        ['input','change','focus','click','keyup','select'].forEach(evento=>input.addEventListener(evento,pintar));
        input.form.addEventListener('reset',()=>setTimeout(pintar,0));
        pintar();
    });
    let sesion='', timer, ultimoAviso=0, generacion=0;
    const limite=10*60*1000;
    const pedir=(accion,datos={},token=sesion)=>consultar('/api/catalogo/seguridad/'+accion,{method:'POST',headers:{'Content-Type':'application/json','X-Configuracion-Sesion':token},body:JSON.stringify(datos)});
    function bloquear() {
        const anterior=sesion;sesion='';generacion++;clearTimeout(timer);
        el('contenido-configuracion').hidden=true;el('acceso-configuracion').hidden=false;el('cambiar-pin').hidden=true;el('form-pin').reset();el('form-cambiar-pin').reset();
        for(const id of ['editor-programa','editor-disponibilidad','modal-pin'])if(el(id).open)el(id).close();
        document.querySelectorAll('.confirmacion-sistema[open]').forEach(d=>d.close());
        window.dispatchEvent(new Event('configuracion-bloqueada'));
        if(anterior)pedir('bloquear',{},anterior).catch(()=>{});
    }
    function programar(){clearTimeout(timer);timer=setTimeout(()=>{bloquear();el('error-pin').textContent='Acceso bloqueado por inactividad.';},limite);}
    function actividad(e){
        if(!e.isTrusted||!sesion||el('panel-catalogo').hidden)return;
        programar();
        if(Date.now()-ultimoAviso>15000){ultimoAviso=Date.now();pedir('actividad').catch(()=>bloquear());}
    }
    ['pointerdown','keydown','input','wheel','pointermove'].forEach(tipo=>document.addEventListener(tipo,actividad,{passive:true}));
    let verificando=false;
    async function verificarCompleto() {
        const input=el('pin-acceso');
        if(verificando || sesion || el('panel-catalogo').hidden || !/^\d{6}$/.test(input.value))return;
        verificando=true;input.readOnly=true;const g=generacion;
        el('form-pin').setAttribute('aria-busy','true');el('error-pin').textContent='';
        try {
            const r=await pedir('entrar',{pin:input.value});
            if(g!==generacion||el('panel-catalogo').hidden){await pedir('bloquear',{},r.token);return;}
            sesion=r.token;el('form-pin').reset();el('contenido-configuracion').hidden=false;el('acceso-configuracion').hidden=true;el('cambiar-pin').hidden=false;ultimoAviso=Date.now();programar();window.dispatchEvent(new Event('configuracion-desbloqueada'));
        } catch(error) {
            if(g!==generacion||el('panel-catalogo').hidden)return;
            if(error.status===401 || error.status===429) {
                const posiciones=input.parentElement.querySelector('.pin-posiciones');
                posiciones.classList.add('pin-vibrar');
                await new Promise(resolve=>setTimeout(resolve,450));
                posiciones.classList.remove('pin-vibrar');
            } else el('error-pin').textContent='No se pudo verificar el acceso. Revise la conexión con el bot e intente nuevamente.';
            if(g===generacion){input.value='';input.dispatchEvent(new Event('input'));input.focus();}
        } finally {verificando=false;input.readOnly=false;el('form-pin').removeAttribute('aria-busy');}
    }
    el('pin-acceso').addEventListener('input',verificarCompleto);
    el('pin-acceso').addEventListener('change',verificarCompleto);
    el('form-pin').onsubmit=e=>{e.preventDefault();verificarCompleto();};
    el('cambiar-pin').onclick=()=>{if(!sesion)return;el('form-cambiar-pin').reset();el('error-cambiar-pin').textContent='';el('modal-pin').showModal();};
    el('cerrar-pin').onclick=()=>el('modal-pin').close();
    el('form-cambiar-pin').onsubmit=async e=>{
        e.preventDefault();const f=e.target;
        if(f.elements.nuevo.value!==f.elements.confirmar.value){el('error-cambiar-pin').textContent='El nuevo PIN y su confirmación no coinciden.';return;}
        const b=e.submitter;b.disabled=true;
        try{await pedir('cambiar',{actual:f.elements.actual.value,nuevo:f.elements.nuevo.value});bloquear();el('error-pin').textContent='PIN actualizado en esta computadora. Ingrese el nuevo PIN.';}
        catch(error){el('error-cambiar-pin').textContent=error.message;}
        finally{b.disabled=false;}
    };
    window.addEventListener('pagehide',bloquear);
    window.SeguridadConfiguracion={token:()=>sesion,bloquear,entrarVista(){bloquear();el('error-pin').textContent='';el('pin-acceso').focus();}};
})();
