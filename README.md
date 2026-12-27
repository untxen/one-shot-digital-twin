# One Shot Digital Twin

[![Abrir Easy Twin](src/open-easy-twin.svg)](https://untxen.github.io/one-shot-digital-twin/)

**[Abrir el editor web](https://untxen.github.io/one-shot-digital-twin/)** · [Modo CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) · [Guía de uso](LEEME.md)

Easy Twin abre escenas 3D OpenUSD directamente en el navegador, sin instalar nada ni iniciar sesión. El editor Axis incluye simulación robótica, iluminación UsdLux, catálogo SimReady Central y programación visual por flujos. Puedes ejecutar comandos desde el panel Copilot. Para usar la IA de tu PC necesitas Codex con una sesión iniciada y el servicio local de Axis.

## Visita la fábrica NOVA COLA

| Abrir en el navegador | Qué puedes probar |
| --- | --- |
| [Línea de embotellado en marcha](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) | Sigue las botellas, los brazos articulados y los robots móviles. |
| [Visita guiada](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) | Recorre los depósitos, el llenado, el embalaje, el taller CNC y el almacén. |
| [Prueba de impacto con el MiR 100](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1) | Observa los contactos del robot móvil con seis bultos dinámicos. |

También puedes [abrir el archivo USDZ de la fábrica](examples/Nova_Cola_07.usdz) y descargarlo para editarlo en tu propio proyecto.

## Primeros pasos

Abre el editor con el botón superior para empezar con el brazo de ejemplo.

1. Abre **Flujos** y pulsa **Ejecutar** para mover el eje del robot de ejemplo. Pulsa una caja para cambiar sus valores.
2. En **Vista → Iluminación**, crea un foco o una luz de área y ajusta su color y potencia. Prueba **Vista → Render CPU o GPU**. La [vista por software](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) permite trabajar sin WebGL 2.
3. En **Copilot** escribe `/scene.info {}`. Para hablar con la IA pulsa **Conectar** con Codex instalado y una sesión iniciada. Puedes elegir modelo y razonamiento. Las instrucciones y las respuestas de las herramientas consumen el servicio de Codex configurado en el PC.

## Copia local con Codex y MCP

Descarga el repositorio completo y descomprímelo. En Windows abre **Iniciar Axis.cmd**. Con Node.js 22.15 o posterior también puedes ejecutar `node server.mjs` en la carpeta y abrir [Axis local](http://127.0.0.1:4173/). La compilación de `dist` está incluida. Pulsa **Copilot → Conectar** en la copia local para elegir el modelo de tu equipo.

La [guía de uso](LEEME.md) documenta los comandos, el formato de los flujos, la configuración de MCP y los límites de compatibilidad. [Los ejemplos](examples/) incluyen el brazo en USDA, USDC y USDZ y un programa de simulación. Para desarrollo ejecuta `pnpm install --frozen-lockfile`, `node build.mjs` y `pnpm test`.

## Alcance

Axis utiliza OpenUSD en WebAssembly, Three.js y Rapier. La simulación, los materiales y la iluminación son aproximaciones para edición y previsualización. Comprueba los resultados en el simulador de destino antes de utilizarlos con un robot real. Las licencias de las dependencias se recogen en [credits.txt](dist/credits.txt). La fábrica incluye [geometrías adaptadas de NVIDIA SimReady](src/simready.txt). Los activos adicionales del catálogo se solicitan directamente al proveedor al utilizarlos.
