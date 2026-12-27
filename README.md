# One Shot Digital Twin

[![Abrir Easy Twin](src/open-easy-twin.svg)](https://untxen.github.io/one-shot-digital-twin/)

**[Abrir el editor web](https://untxen.github.io/one-shot-digital-twin/)** · [Modo CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) · [Descargar v1.0.0](https://github.com/untxen/one-shot-digital-twin/releases/tag/v1.0.0) · [Guía de uso](LEEME.md)

**Easy Twin** permite editar escenas OpenUSD, mover robots articulados, conectar señales de planta y programar simulaciones con cajas y flechas. El editor Axis se abre en el navegador sin instalación ni cuenta. Con WebGL 2 arranca en la fábrica de demostración. La vista por CPU comienza con un brazo más ligero.

## Prueba la fábrica Nova Cola

Entra en la [línea de embotellado en marcha](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) y selecciona **Robots** en el centro inferior del visor. Las ventosas de dos FANUC recogen paquetes de la cinta y los apilan en palés. Pulsa **Impacto** para acercarte al MiR 100 y ver qué ocurre al chocar con seis bultos sueltos.

| Acceso directo | Qué puedes hacer |
| --- | --- |
| [Visita guiada](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) | Recorre depósitos, llenado, embalaje, células robotizadas, taller CNC, almacén y logística. |
| [Prueba de impacto](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1) | Repite la colisión, observa la caída de los bultos y consulta el último par de objetos en contacto. |
| [Programa de Línea 07](https://untxen.github.io/one-shot-digital-twin/?program=line) | Pulsa **Ejecutar**. En 27 pasos el programa lee un contador, calcula la receta, mueve el robot y decide si debe detener la simulación por impacto. |
| [Brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) | Pulsa **Simular**, mueve los ejes o arrastra el extremo para probar la cinemática inversa. |
| [Fábrica en USDZ](examples/Nova_Cola_07.usdz) | Descarga la escena para abrirla en otra aplicación USD. Conserva aparte el [flujo de producción](examples/linea.axisflow.json). |

La fábrica ficticia incluye **cuatro FANUC M-710iC/50E con 24 articulaciones** y **tres MiR 100**. Los brazos y los vehículos siguen rutas cinemáticas. Las cajas de la prueba de impacto reaccionan a contactos y gravedad en Rapier. El recorrido de cámara, la prueba interactiva y el programa de control se ejecutan en Easy Twin.

## Qué puedes hacer en el editor

| Función | Controles y alcance |
| --- | --- |
| [OpenUSD](LEEME.md#archivos-openusd) | Abre USD, USDA, USDC y USDZ, arrastra carpetas con dependencias, inspecciona capas y variantes, edita texto USDA y exporta la escena o una capa de edición. |
| [Objetos y mallas](LEEME.md#objetos-y-mallas) | Crea primitivas, grupos y cámaras. Transforma en ejes globales o locales, ajusta a la cuadrícula, duplica y deshaz cambios. Inspecciona triángulos, mueve vértices y extruye regiones coplanarias. |
| [SimReady Central](LEEME.md#simready-central) | Navega por las categorías de NVIDIA, busca por texto, amplía el panel inferior arrastrando el borde superior y suelta modelos de Hugging Face en la escena. |
| [Robots y física](LEEME.md#robots-y-f%C3%ADsica) | Configura masa, colisionadores, fricción y rebote. Añade juntas y motores, mueve los ejes con límites, elige el efector, ajusta el punto de herramienta y conserva la pose. |
| [Cámaras y animación](LEEME.md#visor-y-animaci%C3%B3n) | Alterna perspectiva, ortográfica, alámbrico y materiales. Inserta claves de transformación, cambia los fotogramas por segundo y reproduce en bucle. |
| [Materiales y luces](LEEME.md#materiales-y-luces) | Ajusta color, metalicidad y rugosidad PBR. Gestiona siete tipos de luz UsdLux, sombras, temperatura, exposición, HDRI y luces de estudio. |
| [Render y rendimiento](LEEME.md#render-y-rendimiento) | Usa el botón **RT** para reflejos y oclusión de contacto en pantalla con FPS. Para una imagen fija, elige trazado progresivo GPU con pausa y filtro de ruido o trazado CPU en segundo plano. Guarda en PNG. |
| [Señales industriales](SENALES.md) | Explora nodos OPC UA. Vincula lecturas MQTT, Modbus TCP, EtherNet/IP de Logix o variables de EtherCAT expuestas por TwinCAT ADS. Prueba WebSocket JSON o el generador local. |
| [Flujos y Structured Text](LINEA.md) | Conecta nodos, edita recetas, enlaza variables de escena, añade esperas, condiciones y bucles. Ejecuta paso a paso, consulta el informe de contactos y comparte el programa en JSON. |
| [Copilot y MCP](LEEME.md#copilot-y-mcp) | Ejecuta comandos en el panel derecho. Conecta Codex desde tu PC, elige modelo y razonamiento o controla la pestaña desde un cliente MCP. |

## Qué necesitas

| Uso | Requisitos |
| --- | --- |
| Editor web, demo y flujos | Navegador moderno. WebGL 2 para RT y render GPU. Hay [visor por software](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) y render por CPU. El catálogo requiere conexión a internet. |
| Editor local y MCP | Descomprime la [versión descargable](https://github.com/untxen/one-shot-digital-twin/releases/tag/v1.0.0). En Windows abre **Iniciar Axis.cmd**. Con Node.js 22.15 o posterior también puedes ejecutar `node server.mjs` y abrir [Easy Twin local](http://127.0.0.1:4173/). La compilación está incluida en `dist`. |
| Copilot con IA | En la copia local, usa **Copilot → Conectar** con Codex instalado y una sesión iniciada. El servicio de Codex configurado en tu equipo recibe las consultas y los datos que lea el modelo. Los comandos manuales como `/scene.info {}` funcionan sin IA. |
| Conectores industriales | En Windows ejecuta **Preparar conexiones.cmd** con Node.js y Python 3.11 o 3.12 con pip. Consulta la [instalación manual y los perfiles](SENALES.md). Las conexiones son de solo lectura. |

## Compatibilidad y pruebas

Easy Twin utiliza OpenUSD en WebAssembly, Three.js y Rapier. La cinemática automática necesita articulaciones declaradas en el activo. La física, los materiales y la iluminación son aproximaciones para edición y simulación. El modo RT interactivo trabaja con lo visible en pantalla. El navegador no ofrece acceso directo a los núcleos RT de una GPU RTX desde este editor.

Se ha probado la lectura OPC UA con un servidor local que mueve un eje virtual, y MQTT y Modbus TCP con servicios de prueba. **Falta validar EtherNet/IP y TwinCAT ADS con equipos físicos.** La parada de Línea 07 es lógica de simulación. Para el uso con Isaac Sim, revisa las [limitaciones de intercambio](LEEME.md#compatibilidad) y valida los resultados en el motor de destino.

- [Cómo se podría usar RTX nativo mediante Omniverse Kit y WebRTC](RTX.md) · Estudio técnico de una futura integración
- [Código, compilación y pruebas](LEEME.md#desarrollo-y-pruebas) · [Ejemplos descargables](examples/) · [Comandos del editor](src/commands.js)
- [Fuentes y licencias de la fábrica](src/simready.txt) · [Licencias de las bibliotecas](dist/credits.txt)

La demostración incorpora adaptaciones de 15 modelos de NVIDIA con licencia CC BY 4.0 y del MiR 100 del proyecto `mir_robot` de DFKI con licencia BSD de tres cláusulas. Cada modelo adicional del catálogo conserva sus propias condiciones de uso.
