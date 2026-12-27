# One Shot Digital Twin

[![Abrir Easy Twin](src/open-easy-twin.svg)](https://untxen.github.io/one-shot-digital-twin/)

**[Abrir el editor web](https://untxen.github.io/one-shot-digital-twin/)** · [Modo CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) · [Descargar la aplicación](https://github.com/untxen/one-shot-digital-twin/releases/latest) · [Guía de uso](LEEME.md)

**Easy Twin** permite editar escenas OpenUSD, mover robots articulados, conectar señales de planta y programar simulaciones con cajas y flechas. El editor Axis se abre en el navegador sin instalación ni cuenta. Al abrirlo entras directamente en la fábrica. Con WebGL 2 empieza en movimiento. El visor por CPU la carga en pausa para dejar recursos libres.

## Galería

Pulsa una captura para abrir ese puesto de la fábrica. Las vistas de agua y embalaje se reproducen a un cuarto de velocidad.

| [Paletizado FANUC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) | [Célula CNC y Syncro10](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange) |
| --- | --- |
| [![Transferencia por vacío del FANUC R02](examples/FANUC-R02.png)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) | [![El cobot extrae el aluminio mecanizado](examples/CNC-Syncro.png)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange) |
| [**Giro del MiR con 62 L de agua**](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) | [**Llenado de botellas**](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) |
| [![Oleaje y espuma en la cuba durante el giro](examples/MiR-Agua.png)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) | [![Tres cabezales dosifican agua en envases PET](examples/Dosificacion.png)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) |
| [**Encajonado · 3 + 3**](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1) | [**Doble flejado de PET**](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1) |
| [![La pinza deposita dos filas de tres botellas en cada caja](examples/Encajonado.png)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1) | [![Dos bandas de PET rodean la caja](examples/Flejadora.png)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1) |

**Prueba la refracción.** Abre el [primer plano de la cuba](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) en WebGL 2. Pulsa **Espacio** durante el giro y alterna **Refracción**. Fíjate en cómo cambia el fondo a través del agua sin mover la ola. El [efecto del visor](LEEME.md#refracci%C3%B3n-del-agua) funciona con **RT** apagado.

## Prueba la fábrica Nova Cola

Entra en la [línea de embotellado en marcha](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1). El selector al pie del visor permite elegir entre 22 vistas. Pulsa **Espacio** para detener la línea y arrastra el fondo para ver una pieza desde otro ángulo. En los paneles de proceso, **¼×** alterna entre cámara lenta y velocidad normal. **Repetir** vuelve a mostrar la operación.

En cada ciclo de 50 segundos trabajan **cuatro FANUC M-710iC/50E y un cobot Addverb Syncro10**, con 30 ejes articulados en total. Tres MiR 100 recorren la planta. Las rutas de producción están programadas. Los bultos sueltos reaccionan a la gravedad y a los contactos calculados por Rapier.

| Acceso directo | Qué puedes hacer |
| --- | --- |
| [Visita guiada](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) | Recorre la línea, sus robots, el almacén, la zona de expedición y el taller CNC. |
| [Preformas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms) y [sopladora PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source) | Observa cómo R04 recoge los lotes de preformas y los entrega a la alimentación de la sopladora. De la máquina salen los envases vacíos. |
| [Llenado de botellas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) | Tres cabezales dosifican agua en 16 lotes de tres botellas. Mira dónde golpea el chorro y cómo suben las burbujas. Los envases pasan al taponado y al etiquetado. |
| [Alimentación de cajas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton) y [encajonado](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1) | R01 entrega cartón a la formadora. Sigue la entrada de seis botellas PET en dos filas de tres dentro de cada caja. |
| [Cierre de solapas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=close&slow=1) y [flejado](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1) | Observa el pliegue de las solapas y cómo la flejadora tensa, suelda y corta dos bandas de PET. **Física → Encajonado y flejado** abre el proceso en el editor. |
| [Relevo de palés](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) | R02 y R03 completan dos palés de doce cajas. Las carretillas retiran las cargas y reponen los palés vacíos. **Palés** sigue las doce unidades, incluidas ocho de reserva. |
| [Cableado](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cables=1) | Acércate a un FANUC para ver cómo se flexionan la funda trenzada y el latiguillo neumático más fino entre abrazaderas. Los cinco brazos llevan ambas conducciones. |
| [Ciclo CNC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=auto) | Sigue el [fresado de aluminio](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=cut) en tres ejes y el [cambio de pieza](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange) por el Syncro10. Consulta las coordenadas, las rpm, el avance, la puerta y la mordaza. |
| [Cuba de agua a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1) | Sigue al MiR con 62 L. Pulsa **Detalle** para ver la espuma de las crestas, las gotas que vuelven al agua y las burbujas que ascienden. **MiR** recupera el plano del vehículo. |
| [Cortina flexible](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain) | Compara el [paso del MiR por PVC](examples/PVC.png) con el tejido en **Material…**, ajusta la rigidez y la amortiguación y observa qué tiras se apartan al paso del vehículo. |
| [Impacto](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1) y [cámara lenta](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1&slow=1) | Compara tres muros de doce cajas. Cada caja pesa 1 kg, 5 kg o 35 kg según el carril. Cada MiR de 67 kg parte a 1,50 m/s. Selecciona un carril para ver las caídas y el desplazamiento medio. |
| [Programa de Línea 07](https://untxen.github.io/one-shot-digital-twin/?program=line) | Pulsa **Ejecutar**. En 27 pasos el programa lee un contador, calcula la receta, mueve el robot y decide si debe detener la simulación por impacto. |
| [Brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) | Pulsa **Simular**, mueve los ejes o arrastra el extremo para probar la cinemática inversa. |
| [Fábrica en USDZ](examples/Nova_Cola_07.usdz) | Descarga la escena para abrirla en otra aplicación USD. Conserva aparte el [flujo de producción](examples/linea.axisflow.json). |

La [guía de la fábrica](LEEME.md#visitar-la-f%C3%A1brica) explica cómo reproducir cada ensayo. El [modelo de agua](LEEME.md#agua-en-movimiento) calcula ondas de superficie y trayectorias de gotas sin simular el fluido completo en 3D. El [pulmón de acumulación](LEEME.md#encajonado-y-flejado) cuenta las cajas que entran y salen, sin seguirlas individualmente en su interior.

El USDZ conserva las pistas de los brazos, las mangueras y las tiras deformables y 21 mallas animadas de líquido. La refracción en pantalla es propia del visor. Para cambiar el material de la cortina, comparar impactos o ejecutar un flujo, usa Easy Twin.

También puedes abrir un [render de una versión anterior de la célula de paletizado](examples/FANUC-Nova-Cola.png), calculado con el trazador de Easy Twin a 640 × 452 con doce muestras y reducción de ruido.

## Qué puedes hacer en el editor

| Función | Controles y alcance |
| --- | --- |
| [OpenUSD](LEEME.md#archivos-openusd) | Abre USD, USDA, USDC y USDZ, arrastra carpetas con dependencias, inspecciona capas y variantes, edita texto USDA y exporta la escena o una capa de edición. |
| [Objetos y mallas](LEEME.md#objetos-y-mallas) | Crea primitivas, grupos y cámaras. Transforma en ejes globales o locales, ajusta a la cuadrícula, duplica y deshaz cambios. Inspecciona triángulos, mueve vértices y extruye regiones coplanarias. |
| [SimReady Central](LEEME.md#simready-central) | Despliega el árbol de categorías de NVIDIA a la izquierda del catálogo, busca por texto, amplía el panel inferior arrastrando el borde superior y suelta modelos de Hugging Face en la escena. |
| [Robots y física](LEEME.md#robots-y-f%C3%ADsica) | Configura masa, colisionadores, fricción y rebote. Añade juntas y motores, mueve los ejes con límites, elige el efector, ajusta el punto de herramienta y conserva la pose. |
| [Materiales flexibles](LEEME.md#cortina-de-tiras) | Elige PVC o tejido para la cortina de la fábrica y modifica espesor, rigidez, elasticidad, amortiguación, color y opacidad desde el visor, un flujo o el Copilot. |
| [Cámaras y animación](LEEME.md#visor-y-animaci%C3%B3n) | Alterna perspectiva, ortográfica, alámbrico y materiales. Inserta claves de transformación, cambia los fotogramas por segundo y reproduce en bucle. |
| [Materiales y luces](LEEME.md#materiales-y-luces) | Ajusta color, metalicidad y rugosidad PBR. Gestiona siete tipos de luz UsdLux, sombras, temperatura, exposición, HDRI y luces de estudio. |
| [Render y rendimiento](LEEME.md#render-y-rendimiento) | Usa el botón **RT** para reflejos y oclusión de contacto en pantalla con FPS. Para una imagen fija elige trazado progresivo GPU con pausa y filtro de ruido o trazado CPU en segundo plano. Ambos calculan refracción en el agua de la fábrica, incluso con la casilla del visor desactivada. Guarda en PNG. |
| [Señales industriales](SENALES.md) | Explora nodos OPC UA. Vincula lecturas MQTT, Modbus TCP, EtherNet/IP de Logix o variables de EtherCAT expuestas por TwinCAT ADS. Prueba WebSocket JSON o el generador local. |
| [Flujos y Structured Text](LINEA.md) | Conecta nodos, edita recetas, enlaza variables de escena, añade esperas, condiciones y bucles. Ejecuta paso a paso, consulta el informe de contactos y comparte el programa en JSON. |
| [Copilot y MCP](LEEME.md#copilot-y-mcp) | Ejecuta comandos en el panel derecho. Conecta Codex desde tu PC, elige modelo y razonamiento o controla la pestaña desde un cliente MCP. |

## Qué necesitas

| Uso | Requisitos |
| --- | --- |
| Editor web, demo y flujos | Navegador moderno. WebGL 2 para RT y render GPU. Hay [visor por software](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) y render por CPU. El catálogo requiere conexión a internet. |
| Editor local y MCP | Descomprime la [versión descargable](https://github.com/untxen/one-shot-digital-twin/releases/latest). En Windows abre **Iniciar Axis.cmd**. Con Node.js 22.15 o posterior también puedes ejecutar `node server.mjs` y abrir [Easy Twin local](http://127.0.0.1:4173/). La compilación está incluida en `dist`. |
| Copilot con IA | En la copia local, usa **Copilot → Conectar** con Codex instalado y una sesión iniciada. El servicio de Codex configurado en tu equipo recibe las consultas y los datos que lea el modelo. Los comandos manuales como `/scene.info {}` funcionan sin IA. |
| Conectores industriales | En Windows ejecuta **Preparar conexiones.cmd** con Node.js y Python 3.11 o 3.12 con pip. Consulta la [instalación manual y los perfiles](SENALES.md). Las conexiones son de solo lectura. |

## Compatibilidad y pruebas

Easy Twin utiliza OpenUSD en WebAssembly, Three.js y Rapier. La cinemática automática necesita articulaciones declaradas en el activo. La física, los materiales y la iluminación son aproximaciones para edición y simulación. El modo RT interactivo trabaja con lo visible en pantalla. El navegador no ofrece acceso directo a los núcleos RT de una GPU RTX desde este editor.

Se ha probado la lectura OPC UA con un servidor local que mueve un eje virtual, y MQTT y Modbus TCP con servicios de prueba. **Falta validar EtherNet/IP y TwinCAT ADS con equipos físicos.** La parada de Línea 07 es lógica de simulación. Para el uso con Isaac Sim, revisa las [limitaciones de intercambio](LEEME.md#compatibilidad) y valida los resultados en el motor de destino.

- [Cómo se podría usar RTX nativo mediante Omniverse Kit y WebRTC](RTX.md) · Estudio técnico de una futura integración
- [Código, compilación y pruebas](LEEME.md#desarrollo-y-pruebas) · [Ejemplos descargables](examples/) · [Comandos del editor](src/commands.js)
- [Fuentes y licencias de la fábrica](src/simready.txt) · [Licencias de las bibliotecas](dist/credits.txt)

La fábrica ficticia incorpora adaptaciones de 16 modelos de NVIDIA con licencia CC BY 4.0 y del MiR 100 del proyecto `mir_robot` de DFKI con licencia BSD de tres cláusulas. Cada modelo adicional del catálogo conserva sus propias condiciones de uso.
