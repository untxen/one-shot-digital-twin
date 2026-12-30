# Conectar la GPU de R03 o Codex desde la web

[R03](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0) · [Mezcla 50](https://untxen.github.io/one-shot-digital-twin/physical.html?demo=mezcla&lang=es) · [Editor](https://untxen.github.io/one-shot-digital-twin/?panel=copilot) · [English](#english)

## R03 con tu GPU NVIDIA

1. Si falta el motor, [prepara la GPU](../tools/physical-ai/README.md#preparación-inicial-en-windows) una vez con `tools/physical-ai/setup.ps1`. Abre **Instalar conector Codex.cmd** en la misma copia actualizada de Easy Twin y confirma con **S**. R03 no requiere iniciar sesión en Codex ni consume créditos.
2. Abre [R03 en GitHub Pages](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0) y pulsa **Conectar GPU** en la barra inferior. Si el navegador o Windows piden permiso, acepta solo la apertura del conector Easy Twin y la conexión a R03 que acabas de solicitar. El origen `https://untxen.github.io` es compartido. Comprueba la ruta `/one-shot-digital-twin/`.
3. Pulsa **Ejecutar**. Cosmos y cuRobo trabajan en el PC para la simulación. Puedes usar la web sin abrir una consola ni el editor local. Para usar el editor local, abre **Iniciar R03 local.cmd**.

El [editor de trayectorias](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=blocked&play=0&lang=es) usa el mismo conector para calcular desvíos de R03 y del brazo de ejemplo. Selecciona **cuRobo · GPU** y pulsa **Desvío**. Solo se transmiten al PC los ejes, el identificador de modelo y las cajas de obstáculos. Actualiza la copia del repositorio que usaste al instalar el conector para disponer de esta operación.

La autorización de simulación se mantiene en memoria. Caduca tras 30 minutos de inactividad y se revoca al cerrar la herramienta o pulsar **Desconectar GPU**.

## Copilot con tu cuenta de Codex

Con el conector instalado, abre Copilot y pulsa **Conectar mi Codex**. Si el navegador te pregunta, permite el acceso al equipo local y la apertura del enlace de Easy Twin. Comprueba el origen y la función en la ventana de Windows. Autoriza solo la conexión que acabas de solicitar. En la demo pulsa **Ejecutar flujo** cuando veas **Codex conectado**.

### Primera vez con Codex en Windows

1. Inicia sesión en Codex en tu equipo. Necesitas el ejecutable de Codex y Node.js 24.2 o posterior, incluido en las versiones compatibles del entorno de ejecución de Codex.
2. [Descarga el ZIP de Easy Twin](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip) y extrae el proyecto en una carpeta que vayas a conservar. Si ya tienes la versión actual, usa esa misma copia.
3. Abre **Instalar conector Codex.cmd**. Confirma con **S**. Este paso registra el enlace de Windows para tu usuario. No hay que iniciar el editor local ni dejar una consola abierta.
4. Vuelve a la web y pulsa **Conectar mi Codex**.

El enlace abre el conector bajo demanda. No se instala un servicio al iniciar Windows. Si Node.js cambia de ubicación al actualizarse, vuelve a ejecutar el instalador en la misma carpeta. Para quitar la asociación, desconecta las pestañas y abre **Quitar conector Codex.cmd** antes de mover o borrar la carpeta.

### Qué autorizas en Codex

- **Las demos del Panda con Codex** envían la foto numerada de la simulación y el prompt cuando ejecutas el análisis. El modelo puede identificar piezas. El control de la pinza se calcula en la demo.
- **Copilot del editor** abre otra sesión para consultar y modificar la escena de esa pestaña. Puede enviar el texto, la vista adjunta y los datos de escena consultados a Codex.
- Las consultas consumen la cuota de tu cuenta. La web recibe una autorización temporal para la sesión. Las credenciales de tu cuenta permanecen en el equipo. Selecciona **Visión local** para practicar sin enviar imágenes a un modelo.

El conector escucha en 127.0.0.1, puerto 4296. Solo admite el origen web `https://untxen.github.io`. Cada sesión exige confirmación en Windows y caduca tras 30 minutos de inactividad. Usa **Desconectar Codex** en la demo o **Ajustes → Desconectar** en el editor. El proceso termina tras unos dos minutos sin sesiones. Cambiar de demo o recargar la página requiere volver a conectar.

Si no aparece el diálogo, prueba en una pestaña independiente de Chrome o Edge, comprueba los permisos del sitio y vuelve a pulsar el botón. El navegador puede solicitar [permiso para acceder a la red local](https://developer.chrome.com/blog/local-network-access). Si las políticas de tu organización bloquean la conexión, consulta con el administrador o usa **Visión local**.

## English

### R03 on your NVIDIA GPU

1. If needed, [set up the GPU engine](../tools/physical-ai/README.md#preparación-inicial-en-windows) once with `tools/physical-ai/setup.ps1`. Run **Instalar conector Codex.cmd** from the same updated project folder and press **S**. R03 requires no Codex sign-in or credits.
2. Open [R03 on GitHub Pages](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0&lang=en) and click **Connect GPU** in the bottom bar. The origin `https://untxen.github.io` is shared. Check the `/one-shot-digital-twin/` path. If your browser or Windows asks for permission, approve only the Easy Twin connector and R03 request you just initiated.
3. Click **Run**. Cosmos and cuRobo run locally for simulation only. Daily use requires no console or local editor. You can still open the local editor with **Iniciar R03 local.cmd**.

The [path editor](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=blocked&play=0&lang=en) uses the same connector to plan detours for R03 and the sample arm. Choose **cuRobo · GPU** and click **Replan**. Only joint states, model ID and obstacle boxes go to the PC for this operation. Update the copy of the repository used to install the connector to enable this feature.

The in-memory simulation grant expires after 30 minutes of inactivity. Close the tool or click **Disconnect GPU** to revoke it.

### Copilot with your Codex account

Open [Mixed 50](https://untxen.github.io/one-shot-digital-twin/physical.html?demo=mezcla&lang=en) or [Easy Twin](https://untxen.github.io/one-shot-digital-twin/?panel=copilot&lang=en). Click **Connect my Codex** in Copilot. Allow the local connection and opening the Easy Twin link if your browser asks. Confirm only the Windows prompt you just requested. When connected, click **Run workflow**.

On a new Windows computer, sign in to Codex and make sure its CLI and Node.js 24.2+ are available. [Download](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip) and extract the project. Double-click **Instalar conector Codex.cmd**, press **S** and keep this directory in place. The button starts the connector on demand. To unregister the link, disconnect the active sessions and run **Quitar conector Codex.cmd**.

The demo sends numbered camera images and prompts to Codex. The editor asks separately for access to inspect and edit its scene. Usage counts toward your Codex quota. Each session expires after 30 minutes without activity. Use **Local vision** to try the workflow without sending images to AI.
