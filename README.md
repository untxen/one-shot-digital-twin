# One Shot Digital Twin

**Axis** es un editor 3D de escenas OpenUSD que se ejecuta en el navegador. Incluye una escena de ejemplo con un brazo articulado, un catálogo de SimReady Central, iluminación UsdLux, simulación y un editor visual de flujos. El panel Copilot puede usar la instalación de Codex del equipo para manejar la pestaña mediante MCP.

## Primer arranque

Descarga el repositorio completo y descomprímelo. En Windows abre **Iniciar Axis.cmd**. Con Node.js 22.15 o posterior también puedes ejecutar `node server.mjs` en la carpeta y abrir [Axis local](http://127.0.0.1:4173/). La compilación de `dist` está incluida. El editor funciona sin cuenta de Codex.

1. Abre **Flujos** y pulsa **Ejecutar** para mover el eje del robot de ejemplo. Pulsa una caja para cambiar sus valores.
2. En **Vista → Iluminación**, crea un foco o una luz de área y ajusta su color y potencia. Prueba **Vista → Render CPU o GPU**. La [vista por software](http://127.0.0.1:4173/?viewer=cpu) permite trabajar sin WebGL 2.
3. En **Copilot** escribe `/scene.info {}`. Para hablar con la IA pulsa **Conectar** con Codex instalado y una sesión iniciada. Puedes elegir modelo y razonamiento. Las instrucciones y las respuestas de las herramientas consumen el servicio de Codex configurado en el PC.

La [guía de uso](LEEME.md) documenta los comandos, el formato de los flujos, la configuración de MCP y los límites de compatibilidad. [Los ejemplos](examples/) incluyen el brazo en USDA, USDC y USDZ y un programa de simulación. Para desarrollo ejecuta `pnpm install --frozen-lockfile`, `node build.mjs` y `pnpm test`.

## Alcance

Axis utiliza OpenUSD en WebAssembly, Three.js y Rapier. La simulación, los materiales y la iluminación son aproximaciones para edición y previsualización. Comprueba los resultados en el simulador de destino antes de utilizarlos con un robot real. Las licencias de las dependencias se recogen en [credits.txt](dist/credits.txt). Los activos de terceros del catálogo se solicitan directamente al proveedor al utilizarlos.
