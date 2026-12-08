(() => {
    function confirmarConfiguracion(texto, requiereTexto = false) {
        return new Promise(resolve => {
            const anterior=document.activeElement, dialog=document.createElement('dialog');dialog.className='confirmacion-sistema';
            const form=document.createElement('form');form.method='dialog';
            const titulo=document.createElement('h2');titulo.id='titulo-confirmacion';titulo.textContent=requiereTexto?'Borrar todos los registros':'Confirmar cambio';dialog.setAttribute('aria-labelledby',titulo.id);
            const descripcion=document.createElement('p');descripcion.textContent=texto;
            const acciones=document.createElement('div');acciones.className='acciones';
            const cancelar=document.createElement('button');cancelar.type='button';cancelar.textContent='Cancelar';cancelar.onclick=()=>dialog.close();
            const aceptar=document.createElement('button');aceptar.type='submit';aceptar.textContent=requiereTexto?'Borrar historial':'Confirmar';aceptar.className='confirmacion-principal';
            form.append(titulo,descripcion);
            if(requiereTexto){const label=document.createElement('label');label.textContent='Escriba BORRAR';const input=document.createElement('input');input.autocomplete='off';input.required=true;aceptar.disabled=true;input.oninput=()=>aceptar.disabled=input.value!=='BORRAR';label.append(input);form.append(label);}
            acciones.append(cancelar,aceptar);form.append(acciones);dialog.append(form);document.body.append(dialog);
            form.onsubmit=e=>{e.preventDefault();if(!aceptar.disabled)dialog.close('confirmado');};
            dialog.addEventListener('close',()=>{const ok=dialog.returnValue==='confirmado';dialog.remove();anterior?.focus();resolve(ok);},{once:true});dialog.showModal();cancelar.focus();
        });
    }
    const el = id => document.getElementById(id);
    let data, edit, lectura = false, version, ocupado = false;
    const blobs = [];
    const nuevoSub = () => ({ nombre:'', alias:[], estado:'borrador', imagen:null, formato:null, documentos:[] });
    const request = (ruta, body) => consultar('/api/catalogo' + ruta, body ? { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) } : {});
    function nodo(tag, texto) { const e=document.createElement(tag); if(texto) e.textContent=texto; return e; }
    function boton(texto, accion) { const b=nodo('button',texto); b.type='button'; b.disabled=lectura; b.onclick=accion; return b; }
    function campo(parent, titulo, obj, key, opciones = null, largo = false) {
        const label=nodo('label',titulo), input=nodo(opciones?'select':largo?'textarea':'input');
        if(opciones) for(const v of opciones) input.append(new Option(v,v));
        input.value=Array.isArray(obj[key])?obj[key].join(', '):obj[key]||'';
        input.disabled=lectura; input.oninput=()=>{obj[key]=key==='alias'?input.value.split(',').map(s=>s.trim()).filter(Boolean):input.value;preview();};
        label.append(input); parent.append(label); return input;
    }
    function preview() {
        el('preview-menu').textContent = edit ? `${edit.etiqueta || edit.nombre || 'Nombre del programa'} [${edit.estado}]\n` + edit.subprogramas.filter(s=>s.estado==='activo').map((s,i)=>`${i+1}. ${s.nombre}\n   Requisitos: ${s.documentos.map(d=>d.nombre).join(', ')}`).join('\n') : '';
    }
    async function archivo(parent, sub, key, titulo) {
        const label=nodo('label',titulo), input=nodo('input'); input.type='file';input.accept=key==='imagen'?'.jpg,.jpeg,.png,.webp':'.pdf'; input.disabled=lectura;
        const estado=nodo('small',sub[key] ? 'Archivo asociado: '+sub[key].split('/').pop() : 'Sin archivo');
        input.onchange=async()=>{
            const file=input.files[0];if(!file)return;
            if(file.size>10*1024*1024){el('error-catalogo').textContent='El archivo excede 10 MB.';return;}
            ocupado=true;el('guardar-programa').disabled=true;
            try {
                const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
                const saved=await request('/archivo',{data:base64,filename:file.name,mimetype:file.type});sub[key]=saved.archivo;
                if(key==='formato' && !sub.documentos.some(d=>d.id==='Formato_Solicitud'))sub.documentos.push({id:'Formato_Solicitud',nombre:'Formato de solicitud llenado',tipo:'archivo',opcional:false,instrucciones:''});
                dibujarEditor();el('error-catalogo').textContent='Archivo cargado. Guarde los cambios para aplicarlo al programa.';
            }catch(e){el('error-catalogo').textContent=e.message;}
            finally{ocupado=false;el('guardar-programa').disabled=lectura;}
        };
        label.append(input,estado);parent.append(label);
        if(sub[key]) {
            try {
                const blob=await consultar('/api/catalogo/archivo?ruta='+encodeURIComponent(sub[key]),{},true);
                const url=URL.createObjectURL(blob);blobs.push(url);
                if(key==='imagen'){const img=nodo('img');img.src=url;img.alt='Ficha de '+sub.nombre;img.className='ficha-preview';parent.append(img);}
                else {const a=nodo('a','Ver formato PDF');a.href=url;a.target='_blank';a.rel='noopener';parent.append(a);}
            }catch(e){estado.textContent='No se pudo leer el archivo: '+e.message;}
        }
    }
    function dibujarEditor() {
        for(const url of blobs.splice(0)) URL.revokeObjectURL(url);
        el('campos-programa').replaceChildren();const campos=el('campos-programa');
        const nombre=campo(campos,'Nombre del programa',edit,'nombre');if(edit.tipo==='certeza')nombre.disabled=true;campo(campos,'Texto que verá el cliente',edit,'etiqueta');campo(campos,'Alias separados por comas',edit,'alias');campo(campos,'Estado',edit,'estado',['borrador','activo','inactivo']);
        const orden=campo(campos,'Orden en el menú (menor número aparece primero)',edit,'orden');orden.type='number';orden.min='0';orden.max='999';
        el('subprogramas-editor').replaceChildren();
        edit.subprogramas.forEach((sub,index)=>{
            const box=nodo('section');box.className='subprograma-editor';box.append(nodo('h3',`Subprograma ${index+1}`));
            const acciones=nodo('div');acciones.className='acciones';
            acciones.append(boton('Subir',()=>{if(index){[edit.subprogramas[index-1],edit.subprogramas[index]]=[sub,edit.subprogramas[index-1]];dibujarEditor();}}),boton('Bajar',()=>{if(index<edit.subprogramas.length-1){[edit.subprogramas[index+1],edit.subprogramas[index]]=[sub,edit.subprogramas[index+1]];dibujarEditor();}}));box.append(acciones);
            campo(box,'Nombre del subprograma',sub,'nombre');campo(box,'Alias separados por comas',sub,'alias');campo(box,'Estado del subprograma',sub,'estado',['borrador','activo','inactivo']);
            archivo(box,sub,'imagen','Imagen informativa (JPG, PNG o WEBP; máximo 10 MB)');archivo(box,sub,'formato','Formato de solicitud (PDF; máximo 10 MB)');
            box.append(nodo('h4','Requisitos en el orden de recepción'));
            sub.documentos.forEach((doc,j)=>{
                const row=nodo('div');row.className='requisito-editor';
                campo(row,'Nombre del requisito',doc,'nombre');campo(row,'Instrucciones para el cliente',doc,'instrucciones',null,true);
                const tipo=campo(row,'Respuesta',doc,'tipo',['archivo','texto']);if(doc.id==='Formato_Solicitud')tipo.disabled=true;
                const label=nodo('label','Opcional (permite responder “no aplica”)'),check=nodo('input');check.type='checkbox';check.checked=!!doc.opcional;check.disabled=lectura||doc.id==='Formato_Solicitud';check.onchange=()=>doc.opcional=check.checked;label.append(check);row.append(label);
                const actions=nodo('div');actions.className='acciones';
                actions.append(boton('Subir requisito',()=>{if(j){[sub.documentos[j-1],sub.documentos[j]]=[doc,sub.documentos[j-1]];dibujarEditor();}}),boton('Bajar requisito',()=>{if(j<sub.documentos.length-1){[sub.documentos[j+1],sub.documentos[j]]=[doc,sub.documentos[j+1]];dibujarEditor();}}));
                if(doc.id!=='Formato_Solicitud')actions.append(boton('Quitar de nuevas inscripciones',()=>{sub.documentos.splice(j,1);dibujarEditor();}));
                row.append(actions);box.append(row);
            });
            box.append(boton('Agregar requisito',()=>{sub.documentos.push({nombre:'',instrucciones:'',tipo:'archivo',opcional:false});dibujarEditor();}));
            el('subprogramas-editor').append(box);
        });
        el('agregar-subprograma').disabled=lectura;el('guardar-programa').hidden=lectura;preview();
    }
    function abrir(programa, soloVer=false) {
        edit=structuredClone(programa||{nombre:'',etiqueta:'',alias:[],orden:data.programas.length+1,estado:'borrador',subprogramas:[nuevoSub()]});version=data.version;lectura=soloVer;
        el('titulo-editor').textContent=lectura?'Consultar programa':programa?'Editar programa':'Crear programa';el('error-catalogo').textContent='';dibujarEditor();el('editor-programa').showModal();
    }
    async function cargarCatalogo() {
        try {data=await request('');const list=el('lista-catalogo');list.replaceChildren();
            for(const p of data.programas){
                const box=nodo('article');box.className='programa-tarjeta';box.append(nodo('h3',p.nombre),nodo('p',`Estado: ${p.estado} · ${p.subprogramas.length} subprogramas`),nodo('p',p.subprogramas.map(s=>`${s.nombre} (${s.estado})`).join(' · ')));
                const acciones=nodo('div');acciones.className='acciones';lectura=false;acciones.append(boton('Ver',()=>abrir(p,true)));
                {
                    acciones.append(boton('Editar',()=>abrir(p)),boton(p.estado==='activo'?'Desactivar':'Activar',async()=>{
                        if(!await confirmarConfiguracion(p.estado==='activo'?'¿Desactivar para nuevas inscripciones? Los expedientes iniciados se conservan.':'¿Activar este programa? Se comprobarán los archivos y requisitos.'))return;
                        try{await request('/programa',{version:data.version,programa:{...p,estado:p.estado==='activo'?'inactivo':'activo'}});await cargarCatalogo();}catch(e){el('aviso-catalogo').textContent=e.message;}
                    }));
                }
                if(p.tipo==='certeza') box.append(nodo('p','Atención personal. Se pueden administrar los trámites; sus documentos y fichas son de consulta y no activan recopilación automatizada.'));
                box.append(acciones);list.append(box);
            }
            el('aviso-catalogo').textContent='Catálogo actualizado. Los inactivos solo se muestran en consultas de información; los borradores no se publican.';
        }catch(e){el('aviso-catalogo').textContent=e.message;}
    }
    el('nav-programas').onclick=()=>{document.querySelector('.panel-registros').hidden=true;el('panel-catalogo').hidden=false;document.querySelectorAll('[data-vista]').forEach(b=>b.removeAttribute('aria-current'));el('nav-programas').setAttribute('aria-current','page');window.SeguridadConfiguracion.entrarVista();};
    document.querySelectorAll('[data-vista]').forEach(b=>b.addEventListener('click',()=>{window.SeguridadConfiguracion.bloquear();el('panel-catalogo').hidden=true;document.querySelector('.panel-registros').hidden=false;el('nav-programas').removeAttribute('aria-current');b.setAttribute('aria-current','page');}));
    el('crear-programa').onclick=()=>{if(data)abrir();};el('recargar-catalogo').onclick=cargarCatalogo;
    el('agregar-subprograma').onclick=()=>{edit.subprogramas.push(nuevoSub());dibujarEditor();};
    el('cerrar-editor').onclick=()=>{if(!ocupado)el('editor-programa').close();};
    el('form-programa').onsubmit=async e=>{e.preventDefault();if(ocupado||lectura)return;ocupado=true;el('guardar-programa').disabled=true;
        try{await request('/programa',{programa:edit,version});el('editor-programa').close();await cargarCatalogo();}
        catch(e){el('error-catalogo').textContent=e.message;}
        finally{ocupado=false;el('guardar-programa').disabled=false;}
    };
    window.addEventListener('configuracion-desbloqueada',cargarCatalogo);
    window.addEventListener('configuracion-bloqueada',()=>{data=null;edit=null;el('lista-catalogo').replaceChildren();for(const url of blobs.splice(0))URL.revokeObjectURL(url);});
    let periodos, versionPeriodos, cargandoFormato = false;
    el('editar-disponibilidad').onclick=async()=>{
        try {
            const actual=await request('');versionPeriodos=actual.version;
            periodos=structuredClone(actual.disponibilidad || {certeza:{todoElAnio:true,inicio:'',fin:''},apoyos:{todoElAnio:false,inicio:'',fin:''}});
            const cont=el('campos-disponibilidad');cont.replaceChildren();
            for(const [key,titulo] of [['certeza','Certeza jurídica'],['apoyos','Programas de apoyo']]) {
                const box=nodo('fieldset');box.append(nodo('legend',titulo));
                const label=nodo('label','Disponible todo el año'), check=nodo('input');check.type='checkbox';check.checked=periodos[key].todoElAnio;label.append(check);box.append(label);
                const fechas=[];
                for(const [campo,tituloFecha] of [['inicio','Inicio (AAAA-MM-DD)'],['fin','Fin (AAAA-MM-DD)']]) {
                    const l=nodo('label',tituloFecha),input=nodo('input');input.type='text';input.placeholder=check.checked?'No aplica':'AAAA-MM-DD';input.pattern='[0-9]{4}-[0-9]{2}-[0-9]{2}';input.value=periodos[key][campo];input.disabled=check.checked;input.required=!check.checked;input.oninput=()=>periodos[key][campo]=input.value;fechas.push(input);l.append(input);box.append(l);
                }
                check.onchange=()=>{periodos[key].todoElAnio=check.checked;fechas.forEach(i=>{i.disabled=check.checked;i.required=!check.checked;i.placeholder=check.checked?'No aplica':'AAAA-MM-DD';});};cont.append(box);
            }
            const label=nodo('label','Formato de solicitud para todos los programas de apoyo (PDF; máximo 10 MB)'), input=nodo('input');input.type='file';input.accept='.pdf,application/pdf';
            const actualFormato=periodos.apoyos.formato || actual.programas.find(p=>p.tipo!=='certeza' && p.subprogramas.some(s=>s.formato))?.subprogramas.find(s=>s.formato)?.formato;
            if(actualFormato)periodos.apoyos.formato=actualFormato;
            const estado=nodo('p',actualFormato?'Formato actual: '+actualFormato.split('/').pop():'No hay formato general asociado.');
            const ver=nodo('button','Ver PDF actual');ver.type='button';ver.disabled=!actualFormato;
            ver.onclick=async()=>{try{const blob=await consultar('/api/catalogo/archivo?ruta='+encodeURIComponent(periodos.apoyos.formato),{},true);const url=URL.createObjectURL(blob);blobs.push(url);window.open(url,'_blank');}catch(e){el('error-disponibilidad').textContent=e.message;}};
            input.onchange=async()=>{
                const file=input.files[0];if(!file)return;
                if(!/\.pdf$/i.test(file.name)||file.size>10*1024*1024){el('error-disponibilidad').textContent='Seleccione un PDF de máximo 10 MB.';return;}
                cargandoFormato=true;const save=el('form-disponibilidad').querySelector('[type=submit]');save.disabled=true;
                try{const base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file);});
                    const result=await request('/archivo',{data:base64,filename:file.name,mimetype:'application/pdf'});periodos.apoyos.formato=result.archivo;estado.textContent='Nuevo formato: '+file.name;ver.disabled=false;el('error-disponibilidad').textContent='PDF cargado. Guarde para aplicarlo a información y nuevas inscripciones.';
                }catch(e){el('error-disponibilidad').textContent=e.message;}finally{cargandoFormato=false;save.disabled=false;}
            };
            label.append(input);cont.append(label,estado,ver,nodo('p','Este formato general se usa en información y nuevas inscripciones de apoyo. Los expedientes iniciados conservan el formato con el que comenzaron.'));
            el('error-disponibilidad').textContent='';el('editor-disponibilidad').showModal();
        }catch(e){el('aviso-catalogo').textContent=e.message;}
    };
    el('cerrar-disponibilidad').onclick=()=>{if(!cargandoFormato)el('editor-disponibilidad').close();};
    el('editor-disponibilidad').addEventListener('cancel',e=>{if(cargandoFormato)e.preventDefault();});
    el('form-disponibilidad').onsubmit=async e=>{e.preventDefault();if(cargandoFormato)return;const b=e.submitter;b.disabled=true;
        try{await request('/disponibilidad',{disponibilidad:periodos,version:versionPeriodos});el('editor-disponibilidad').close();await cargarCatalogo();}
        catch(error){el('error-disponibilidad').textContent=error.message;}
        finally{b.disabled=false;}
    };
    el('limpiar-historial').onclick=async()=>{
        const confirmacion=await confirmarConfiguracion('Se borrarán todos los clientes, inscripciones, solicitudes de atención, revisiones e historial del bot. Las conversaciones en curso se reiniciarán y los usuarios podrán inscribirse nuevamente a cualquier opción disponible. Las carpetas y documentos del escritorio se conservarán. Esta acción no se puede deshacer desde el dashboard. Escriba BORRAR para continuar.', true);
        if(!confirmacion)return;
        const b=el('limpiar-historial');b.disabled=true;
        try{const resultado=await request('/limpiar-historial',{confirmacion:'BORRAR'});el('resultado-limpieza').textContent='Todos los registros del bot se borraron. Los usuarios pueden comenzar de nuevo. Las carpetas y documentos del escritorio permanecen intactos.';}
        catch(e){el('resultado-limpieza').textContent=e.message;}
        finally{b.disabled=false;}
    };
})();
