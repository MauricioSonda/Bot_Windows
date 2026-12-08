# Bot de atención CODESVI para Windows

Copia independiente del bot y dashboard local. Conserva Certeza jurídica, atención humana, inscripciones, documentos, vistas previas, revisiones e historial. Cualquier mensaje directo nuevo puede iniciar la bienvenida.

## Ejecutar

En PowerShell, dentro de la carpeta descargada o clonada:

```powershell
.\iniciar-bot.cmd
```

El mismo comando sirve para el primer inicio y los posteriores. Necesita Internet para instalar las dependencias y para WhatsApp. Use Windows nativo con sesión gráfica, no WSL ni un servicio sin escritorio.

1. Si falta Node.js 24 o superior, intenta instalar Node.js LTS mediante WinGet. Windows puede solicitar autorización. Si WinGet no está disponible, instale Node.js desde https://nodejs.org y repita el comando.
2. Instala las dependencias fijadas y Chrome compatible con Puppeteer. El primer inicio puede tardar varios minutos; después reutiliza la instalación salvo que cambien las dependencias.
3. Crea los datos locales y abre WhatsApp con el dashboard en otra pestaña.
4. Escanee el QR desde WhatsApp > Dispositivos vinculados. Espere **Listo** en la terminal.
   No hay límite de espera para iniciar sesión o completar la sincronización. El QR puede renovarse y puede escanear el más reciente cuando esté listo. `INICIO_SESION_TIMEOUT_MS: 0` en `configuracion.js` mantiene esta espera sin límite. Puede cancelar con los controles de apagado habituales.
5. Desde otro teléfono, envíe un mensaje nuevo al número vinculado después de aparecer **Listo**.

Después de la primera preparación se crean dos accesos en el Escritorio: **Iniciar bot CODESVI** y **Detener bot CODESVI**. El primero ejecuta el iniciador con la terminal minimizada; el segundo solicita un apagado ordenado, sin usar Ctrl+C ni terminar otros Chrome. Conservan las rutas locales configuradas. Si se mueve el proyecto, vuelva a ejecutar `iniciar-bot.cmd` para regenerarlos. Un doble clic cuando ya está encendido abre el dashboard de la misma instancia; durante la instalación no inicia una segunda copia.

También puede apagarlo con **Apagar bot** en el dashboard o cerrando la pestaña de WhatsApp o el navegador del bot. Cerrar solo la pestaña del dashboard no lo apaga. **Ctrl+C** sigue disponible. Las sesiones y expedientes se conservan al apagar.

En los detalles puede pausar, reanudar o derivar un chat a atención personal. Alternativamente, desde la cuenta vinculada envíe exactamente `!bot pausa`, `!bot reanudar` o `!bot humano` en ese chat. El cliente no puede ejecutar estos comandos ni quitar una pausa del encargado. La pausa cancela las respuestas pendientes y se conserva después de reiniciar. Una atención humana pendiente debe marcarse como atendida antes de reactivar el bot.

En el cuarto intento incorrecto de un mismo requisito se deriva a atención humana, conservando el avance y mostrando el motivo en el dashboard. Se cuentan archivos rechazados y `siguiente` sin documento; los stickers y fallos técnicos no cuentan. Se valida el formato del archivo, no si la imagen corresponde a la INE ni si es legible.

La recepción comienza cuando aparece **Listo** y excluye ese mismo segundo para evitar ambigüedades de fecha. Se ignoran mensajes anteriores, sin fecha confiable o duplicados, incluidos los que llegan al sincronizar o reconectar. Los mensajes recibidos durante la instalación o sin conexión no activan el bot después. Mantenga el reloj de Windows sincronizado. Los mensajes repetidos durante la espera inicial no producen varias bienvenidas.

Con Node y las dependencias instaladas también puede usar `npm start`.

## Archivos y dashboard

- Dashboard: http://127.0.0.1:3080/
- Datos, revisiones, historial y sesión: `datos-locales/`, creados al ejecutar y excluidos de Git.
- Las siete fichas informativas están incluidas en `assets/programas/`.
- Expedientes: Escritorio real del usuario, dentro de `Bot_Atencion/nombre/id/programa/EXP-.../`. Detecta ubicaciones redirigidas del Escritorio como OneDrive.
- Las vistas previas usan el servidor local; no dependen de rutas de la Mac ni de enlaces `file://`.
- **Abrir carpeta del expediente** abre el Explorador en la carpeta seleccionada, en el equipo donde corre el bot. Conserva el control de rutas permitidas.
- **Abrir chat** utiliza la pestaña de WhatsApp vinculada al bot.

Esta copia inicia con datos nuevos. No incluye clientes, expedientes personales, revisiones ni sesiones de la Mac. Para trasladar expedientes anteriores se necesita una migración separada de archivos, rutas y revisiones; no se trasladan mediante Git.

## Subir a Git

Cree un repositorio remoto vacío propio, sin README inicial, y ejecute aquí:

```powershell
git init -b main
git add .
git commit -m "Version Windows del bot CODESVI"
git remote add origin URL_DE_SU_REPOSITORIO
git push -u origin main
```

Reemplace `URL_DE_SU_REPOSITORIO`. Si Git lo pide, configure su nombre y correo. No se incluyen el historial Git del proyecto original ni remotos anteriores. Se conserva su licencia y documentación original en `README-LIBRERIA.md`.

En Windows, clone el repositorio, entre en su carpeta y ejecute ` .\iniciar-bot.cmd `.

El `.gitignore` excluye dependencias, sesiones, credenciales y datos personales. `package-lock.json` sí se incluye para reproducir la instalación. No fuerce la inclusión de archivos ignorados.

## Configuración opcional

Para el uso normal no hace falta configurar rutas. Si desea otras ubicaciones, defina las variables antes de iniciar:

```powershell
$env:BOT_EXPEDIENTES_DIR = 'D:\CODESVI\Expedientes'
$env:BOT_DATA_DIR = 'D:\CODESVI\DatosBot'
# Solo si desea usar un Chrome ya instalado:
$env:BOT_CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
.\iniciar-bot.cmd
```

No cambie las ubicaciones después de guardar documentos sin migrar sus rutas. Si cambia `BOT_DATA_DIR`, elija una carpeta privada fuera del repositorio. Las variables se leen del entorno; no se carga `.env` automáticamente.

Para otro puerto: `$env:ATENCION_API_PORT = '3081'`. Textos y programas siguen centralizados en `mensajes.js`, `programas.js` y `configuracion.js`.

## Comprobaciones

Después de instalar:

```powershell
npm run test:bot
```

Las pruebas usan datos temporales y no envían mensajes. La comprobación final en Windows debe verificar QR, conexión, mensajes, descarga de documentos, imágenes/PDF, Explorador, apertura del chat y cierre con Ctrl+C.

Si falla una descarga, revise Internet y repita el mismo comando. Si el puerto está ocupado, cierre la otra instancia o cambie `ATENCION_API_PORT`.

El iniciador prefiere Google Chrome ya instalado en Windows (Program Files o AppData del usuario). Si no existe, prepara el Chrome de Puppeteer; repara solo su versión incompleta y no descarga `chrome-headless-shell`. Si la descarga o extracción falla, muestra la causa concreta e intenta instalar Google Chrome mediante WinGet, que puede solicitar autorización de Windows. El bot recibe exactamente la ruta de Chrome que fue verificada. También puede configurar `BOT_CHROME_PATH` para una instalación en otra ubicación.

Las dependencias se instalan por separado y se conservan al reintentar la descarga. No necesita borrar `datos-locales`, sesiones ni expedientes. Los avisos de dependencias antiguas o de auditoría de npm son independientes de los errores de descarga; no ejecute `npm audit fix --force` como reparación de Chrome.


## Configuración de programas actualizada

El dashboard permite administrar programas, requisitos, imágenes, periodos informativos y el PDF general de solicitud. El acceso está protegido por el PIN inicial distribuido mediante hash en `pin-configuracion.json`. Cambiar PIN guarda la credencial únicamente en `pin-configuracion.local.json`, excluido de Git. Se bloquea al salir del apartado o tras diez minutos de inactividad.

Windows conserva activación con cualquier mensaje nuevo recibido después del inicio, retraso inicial de 2:30 a 3 minutos y cinco segundos en las siguientes interacciones. Los mensajes anteriores al arranque no activan el bot.

Borrar todos los registros requiere escribir BORRAR y reinicia clientes, inscripciones, solicitudes, revisiones e historial. No elimina carpetas de expedientes, documentos, configuración de programas ni el PIN local.
