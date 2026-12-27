# Easy Twin · Guía del editor Axis

[Abrir Easy Twin](https://untxen.github.io/one-shot-digital-twin/) · [Fábrica en movimiento](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) · [Línea 07](LINEA.md) · [Señales](SENALES.md) · [Descarga v1.0.0](https://github.com/untxen/one-shot-digital-twin/releases/tag/v1.0.0)

Empieza por la fábrica para ver una instalación completa o por el [brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) para practicar con cinco ejes. Si quieres crear un proyecto vacío, elige **Archivo → Nueva escena**. Los cambios de escena se mantienen en la memoria de cada pestaña. **Guarda antes de recargar o cerrar.**

## Elegir cómo abrirlo

| Quieres | Cómo empezar |
| --- | --- |
| Explorar una escena, crear un flujo o probar el generador de señales | [Abre la web](https://untxen.github.io/one-shot-digital-twin/). El navegador procesa los archivos USD en el equipo. |
| Trabajar sin WebGL 2 | Usa el [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu). Abre la fábrica en pausa con sombreado simplificado. Pulsa Espacio para reproducirla. |
| Usar el Copilot con tu sesión de Codex o conectar un cliente MCP | Inicia el servidor local incluido en la descarga. La versión compilada se encuentra en `dist`. |
| Explorar un servidor OPC UA o leer protocolos industriales | Sigue la [guía de conexiones](SENALES.md). Los controladores usan un proceso Python en la copia local. |

En Windows descomprime el ZIP y abre **Iniciar Axis.cmd**. Deja abierta la consola mientras uses Easy Twin. El lanzador busca Node.js en el equipo y en el entorno de Codex. En cualquier plataforma con Node.js 22.15 o posterior puedes ejecutar `node server.mjs` en la carpeta del proyecto, visitar [Easy Twin local](http://127.0.0.1:4173/) y cerrar el servidor con Ctrl+C. El servicio escucha en la dirección local de bucle invertido `127.0.0.1`.

La aplicación necesita HTTP local o HTTPS con aislamiento de origen para usar el motor de OpenUSD en WebAssembly. Al entrar en GitHub Pages puede recargarse una vez. Comprueba el indicador inferior **OpenUSD**. Si aparece **USD · Compatible**, está activo el lector alternativo Three.js. Su cobertura es menor y se desactiva la exportación binaria. Si abriste el HTML directamente desde el disco, inicia el servidor local.

## Visitar la fábrica

La planta ficticia Nova Cola usa metros y eje Z vertical. Cada ciclo dura 50 segundos a 24 fotogramas por segundo. Cuatro FANUC M-710iC/50E y un cobot Addverb Syncro10 suman 30 ejes articulados. Tres vehículos MiR 100 recorren la planta. Las [fuentes de los modelos](src/simready.txt) identifican las adaptaciones de 16 activos de NVIDIA y del MiR de DFKI.

Pulsa **Visita** para hacer un recorrido. Elige un puesto en el selector inferior o mueve la cámara para salir de la visita. Usa **Espacio** para pausar y las flechas para avanzar o retroceder un fotograma. Para volver a la demostración desde otra escena usa **Archivo → Fábrica Nova Cola**.

La [escena USDZ](examples/Nova_Cola_07.usdz) conserva geometría, materiales, cámaras, luces, juntas y pistas de animación. Las mangueras y las tiras flexibles se exportan con muestras de posición de los vértices. El agua se representa mediante claves de transformación. La comparación interactiva de muros, las lecturas en pantalla y los cálculos de Rapier se ejecutan en Easy Twin. El [programa de Línea 07](examples/linea.axisflow.json) se distribuye por separado.

### Del PET al embalaje

1. En [Carga de preformas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms), R04 recoge un lote con las ventosas y lo deposita en la alimentación de la [sopladora PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source). Los envases vacíos salen del recinto de soplado hacia el enjuague.
2. En [Dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill), la cinta avanza por pasos y se detiene bajo tres cabezales. Observa el chorro y la subida de nivel. El panel indica la fase, el avance, el nivel del lote y cuántas botellas se han llenado. Se completan 16 lotes de tres botellas por ciclo.
3. Las botellas pasan al taponado, etiquetado y empaquetado. En [Cartón · Formadora](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton), R01 recoge planchas del elevador y las entrega a la cinta lateral. La transformación de las preformas y el plegado de cartón se representan dentro de máquinas cerradas.
4. En **Robots**, R02 y R03 toman paquetes de la cinta de rodillos y los colocan en los palés. La carga sigue a las ventosas mediante trayectorias sincronizadas.

En Copilot, `/factory.process {"type":"fill","play":true}` inicia el llenado en primer plano. Repite la orden sin `play` para leer el estado actual. Los tipos disponibles son `preforms`, `source`, `fill`, `carton`, `tank` y `curtain`. También se pueden usar como nodos en Flujos.

### Cableado de los brazos

Abre [Cableado · FANUC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cables=1) o usa `/factory.camera {"index":12}`. Sigue la manguera protectora y la línea neumática hasta la herramienta. Cada uno de los cinco brazos lleva dos conducciones sujetas a los eslabones. Prueba a mover un eje en **Simular** para comprobar cómo cambia la curva.

Los anclajes siguen las articulaciones. La parte libre responde a gravedad, inercia, flexión y contactos aproximados con el brazo. Al saltar entre dos fotogramas alejados se recalcula la forma de reposo. El cableado no ejerce fuerzas sobre el resto de la escena. Su geometría se recalcula durante el movimiento y queda fuera de las herramientas de extrusión y edición de vértices.

### Mecanizado y cambio de pieza

Pulsa **CNC** para iniciar el [ciclo completo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=auto). La cámara alterna entre la célula, la herramienta y el cobot. El panel muestra la fase, X, Y y Z en milímetros respecto a la cara superior del bloque, las rpm, el avance en mm/min y los estados de la puerta, la mordaza y la pieza.

- **[Corte](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=cut)** acerca la cámara al bloque de aluminio de 300 × 160 × 56 mm. Con la puerta cerrada, el centro de tres ejes realiza seis pasadas para abrir tres canales de 24 mm de ancho y 11 mm de profundidad.
- **[Cambio](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange)** muestra cómo se abre el resguardo tras retirarse el husillo. El Syncro10 lleva la pieza terminada a los rodillos de salida, recoge el siguiente bloque en la otra vía y lo coloca en la mordaza. La secuencia cierra la mordaza, retira el brazo y cierra la puerta antes del siguiente ciclo.
- **Ciclo** reproduce la secuencia desde el principio. En Copilot usa `/factory.cnc {"play":"auto"}`, sustituye `auto` por `cut` o `exchange` para ir a una fase o escribe `/factory.cnc {}` para leer el estado.

El recorrido, el arranque de material, las virutas, las transferencias y los enclavamientos están programados. Las rpm son nominales y el giro visual se ralentiza. La demostración omite fuerzas de corte, desgaste y dinámica de sujeción de las piezas.

### Agua en movimiento

Pulsa **Agua** o abre la [cuba de 62 L](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank). El panel muestra velocidad, aceleración, inclinación y niveles mínimo y máximo en las paredes. Fíjate en la superficie al salir de una curva y al frenar. La oscilación continúa brevemente con el vehículo parado. Si apartas la cámara, **Seguir** vuelve a centrarla. **Repetir** reinicia la ruta.

Con `/factory.process {"type":"tank"}` consulta el volumen en litros (`litres`), la velocidad en m/s (`speed`), las aceleraciones locales en m/s² (`ax`, `ay`), la inclinación en grados (`angle`) y las alturas en milímetros (`trough`, `crest`).

El modelo calcula el primer modo horizontal de oscilación del líquido a partir del radio, la profundidad y la aceleración de la trayectoria programada. Consulta el [modelo de depósitos cilíndricos de F. T. Dodge, tabla 3.2](https://www2.swri.org/www2/fluid-slosh/dodge-sp-106-update.pdf#page=54). La aproximación de Easy Twin usa amortiguación ajustada para la demo y limita la superficie al recipiente. Quedan fuera del modelo las salpicaduras, los derrames, el cálculo completo de dinámica de fluidos y las fuerzas que ejercería el agua sobre el vehículo.

### Cortina de tiras

Abre [Paso por cortina](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain) o pulsa **Física → Paso por cortina**. Observa el número de tiras en contacto y el desvío máximo. Usa **Material…** en el panel o **Física → Material de la cortina…**. Elige primero **PVC flexible** o **Tejido**, ajusta sus valores y pulsa **Aplicar y probar**.

| Ajuste | Campo de `factory.curtain` | Valores |
| --- | --- | --- |
| Preajuste | `material` | `pvc` o `fabric`. Cambiarlo carga los valores del material antes de aplicar el resto de campos. |
| Rigidez, elasticidad y amortiguación | `stiffness`, `elasticity`, `damping` | 0 a 1 |
| Espesor y opacidad | `thickness`, `opacity` | 0,5 a 6 mm y 0,2 a 1, respectivamente |
| Color y contacto | `color`, `enabled` | Color hexadecimal `#RRGGBB` y booleano. Al desactivar el contacto se ocultan las tiras. |

Prueba estas órdenes por separado en Copilot. La última consulta los parámetros, el número de tiras en contacto y el desvío máximo en metros.

```text
/factory.curtain {"material":"fabric","stiffness":0.24,"damping":0.4,"play":true}
/factory.curtain {"material":"pvc","thickness":3,"color":"#55B3D4","play":true}
/factory.curtain {}
```

La cortina consta de nueve tiras ancladas por arriba que se flexionan por separado y recuperan su posición. Tanto a la ida como a la vuelta, la carga y el chasis empujan las tiras. El vehículo continúa su recorrido programado sin recibir fuerzas de ellas. El ajuste se aplica a la cortina de la fábrica. El [ejemplo de flujo](LINEA.md#ensayo-de-la-cortina) permite automatizar la prueba.

### Comparación de impactos

En el ciclo habitual de la planta, un MiR sigue su trayectoria y choca con seis bultos dinámicos. El botón **[Impacto](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1)** abre otra prueba, temporal y con tres carriles independientes. Cada vehículo parte a 1,50 m/s, pesa 67 kg y puede frenarse al chocar. Los tres muros tienen doce cajas en tres columnas y cuatro alturas. Solo cambia la masa por caja.

| Muro | Masa por caja | Masa total | Caídas observadas | Desplazamiento medio observado |
| --- | ---: | ---: | ---: | ---: |
| Ligeras | 1 kg | 12 kg | 6 de 12 | 86 cm |
| Pesadas | 5 kg | 60 kg | 3 de 12 | 31 cm |
| Muy pesadas | 35 kg | 420 kg | 0 de 12 | 1 cm |

La tabla recoge una ejecución de cinco segundos. Rapier avanza a 120 Hz, con el movimiento del vehículo limitado al eje de marcha y un frenado común desde los 1,5 segundos. Cada caja se cuenta una sola vez si desciende más de 18,2 cm o se inclina más de 45°. La distancia es la media del desplazamiento horizontal de las doce cajas respecto a sus posiciones iniciales.

Pulsa un carril para aislarlo y **Todos** para compararlos. **[¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1&slow=1)** cambia la velocidad de reproducción. La flecha circular repite la prueba y la X devuelve la vista de logística. Pasa el puntero sobre un carril para consultar impactos directos y velocidad actual.

En Copilot usa `/factory.impact {"mode":"all","slow":true}`. Los modos son `all`, `light`, `heavy` y `veryHeavy`. Con `"replay":false` puedes cambiar la vista o la velocidad sin reiniciar una prueba abierta. `/scene.info {}` devuelve los carriles en `walls.lanes` y el total de contactos directos en `contacts.driven`. El número de impactos puede superar al de cajas caídas porque un mismo bulto puede recibir varios golpes.

**Flujos → Línea 07 → Ejecutar** inicia una secuencia independiente de 27 pasos. El programa calcula una receta a partir de un contador, ensaya dos ejes de R02, vigila el choque y muestra la decisión. Consulta [Línea 07](LINEA.md) para explorar el informe y editar las dos reglas en Structured Text.

### Relevo de palés

Abre [la cámara de expedición](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) o pulsa **Palés** en el visor. Durante los 50 segundos del ciclo, los puestos R02 y R03 completan su carga, retiran el brazo y abren el resguardo antes de que entren los vehículos. Cada lote terminado viaja a expedición y entra un palé vacío desde la reserva. Cuando la zona queda despejada, el resguardo se cierra y se reanuda el envasado. **Repetir** regresa a la última parte de la carga. Pulsa Espacio para detener el ciclo e inspecciona el estado de cada palé. La posición de los vehículos y de la carga sigue trayectorias programadas.

En Copilot, `/factory.pallets {}` consulta el inventario del fotograma actual y `/factory.pallets {"replay":true}` muestra el relevo. Los flujos pueden usar los campos `phase`, `full`, `empty` y `pallets` del resultado.

## Archivos OpenUSD

1. Pulsa **Abrir** o arrastra archivos USD, USDA, USDC o USDZ al visor. Para proyectos de varias capas elige **Archivo → Abrir carpeta** y selecciona la capa principal. Conserva la estructura de subcarpetas y sus texturas.
2. En **Capas** comprueba nombres, variantes y avisos. Cambiar una variante recompone la escena a partir del origen. Descarga los cambios que quieras conservar antes de cambiarla.
3. En **Archivo → Editar código USDA** puedes revisar y modificar el texto de la escena compuesta. **Aplicar como escena** valida el contenido y abre el resultado aplanado como un proyecto nuevo.
4. Pulsa **Ctrl+S** y elige nombre y formato. Revisa las dependencias incluidas antes de compartir el resultado.

| Formato de salida | Cuándo usarlo |
| --- | --- |
| USDZ | Para llevar la escena y sus dependencias. Incluye la capa de edición, los archivos compatibles cargados, materiales, referencias y mapas disponibles. Una carpeta puede contener más archivos de los que usa la escena. |
| USDA | Para leer y editar el texto. El motor de OpenUSD combina las capas de una escena importada. Las texturas pueden seguir siendo externas. |
| USD y USDC binarios | Para compartir una escena binaria aplanada con el motor OpenUSD activo. Conserva las texturas externas junto al archivo. |
| USDA · Solo capa de edición | Para superponer cambios al original en sus rutas relativas. Se ofrece al abrir una escena de origen sin paquetes adicionales de catálogo. |

Los esquemas USD Physics describen cuerpos, colisiones, materiales físicos, motores y articulaciones. **Aplicar pose** guarda los resultados de la pose activa. Los flujos, las conexiones y el estado interno del solucionador de cinemática se gestionan por separado.

## Visor y animación

En **Escena** busca por nombre o filtra por mallas, cuerpos y articulaciones. Pulsa un elemento para editarlo en **Propiedades**. Los botones de la ruta del visor seleccionan sus grupos superiores. Arrastra los separadores para ajustar los paneles.

| Acción | Control |
| --- | --- |
| Orbitar, desplazar y acercar | Arrastrar el fondo, Mayús + arrastrar y rueda |
| Encuadrar selección o escena | F o Inicio |
| Frente, derecha y arriba | 1, 3 y 7 |
| Seleccionar, mover, rotar y escalar | Q, W, E y R |
| Ajustar a incrementos, cuadrícula y visibilidad del objeto | S, G y H |
| Añadir, duplicar, renombrar y eliminar | Mayús + A, Ctrl + D, F2 y Supr |
| Deshacer y rehacer | Ctrl + Z y Ctrl + Y |
| Nueva escena, abrir y guardar | Ctrl + N, Ctrl + O y Ctrl + S |
| Insertar o quitar una clave de transformación | I |
| Reproducir o pausar, avanzar un fotograma | Espacio y flechas izquierda o derecha |
| Iniciar o detener la simulación | Mayús + Espacio |
| Maximizar el visor y consultar atajos | Tab y ? |

El menú de cámara permite cambiar entre perspectiva y ortográfica. Crea una cámara en **Añadir → Cámara** a partir de la vista actual. Usa **Alámbrico**, **Sólido** o **Materiales** para inspeccionar la escena.

Para animar una pieza, selecciónala, sitúate en el fotograma inicial y pulsa I. Avanza, transforma la pieza y vuelve a pulsar I. Revisa la interpolación con Espacio. Ajusta la duración, los fps y el bucle en **Línea de tiempo**. El botón **Simular** activa el control físico y de ejes. En la fábrica, la reproducción también calcula la respuesta de los bultos a los impactos.

## Objetos y mallas

**Añadir** crea cubos, esferas, cilindros, conos, planos, toroides, grupos, luces, cámaras y articulaciones. El selector **Global / Local** cambia la orientación del manipulador. Los campos de transformación editan posición, rotación y escala en el sistema del objeto respecto a su padre. El ajuste a incrementos usa pasos de 15° al girar.

Usa **Alt + clic** sobre la superficie para seleccionar una submalla. En **Geometría**, el índice del triángulo identifica la cara elegida. Introduce una distancia y pulsa **Extruir región** para levantar la zona coplanaria conectada. Para mover un punto, indica el vértice, los tres desplazamientos locales y pulsa **Mover vértice**. Puedes deshacer y rehacer.

En una escena nueva prueba estos comandos, uno por uno, en **Copilot**. El primero crea un cuadrado formado por dos triángulos. La extrusión añade las paredes laterales.

```text
/mesh.create {"name":"Placa","vertices":[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],"faces":[[0,1,2],[0,2,3]]}
/mesh.info {"id":"Placa","limit":8}
/mesh.extrude {"id":"Placa","face":0,"distance":0.2}
/mesh.move {"id":"Placa","face":0,"delta":[0,0,0.05]}
/object.material {"id":"Placa","color":"#3974dd","metalness":0.6,"roughness":0.3}
/ui.action {"action":"focus"}
```

`mesh.info` devuelve páginas de hasta 128 vértices y triángulos con índices desde cero. `mesh.move` acepta `indices` o `face` y desplaza también los puntos coincidentes salvo con `weld:false`. `mesh.extrude` permite limitar la operación a un triángulo con `region:false`. La edición requiere una malla estática individual. Excluye mallas con esqueleto, instancias, deformadores y primitivas USD que conservan otro tipo. Para extruir usa una malla de un solo material.

## SimReady Central

El botón **SimReady Central** se encuentra abajo, en el centro del visor. También se abre desde **Añadir**.

1. En el árbol izquierdo del catálogo, despliega una familia y selecciona sus subcategorías. Usa el botón del árbol para ocultar o recuperar la columna. Prueba **Industrial → Warehouse → Equipment → Roller Conveyor** o **OEM → FANUC** si están disponibles en el índice de NVIDIA.
2. Busca por texto dentro de la categoría. Prueba términos en inglés como `pallet rack`, `cardboard box` o `robot gripper`. Pasa de página con las flechas y actualiza la clasificación con el botón circular.
3. Arrastra el borde superior del panel para cambiar la altura. Con el separador enfocado puedes usar ↑ y ↓, Mayús para saltos mayores e Inicio y Fin para los extremos. La altura se recuerda en el navegador. Un doble clic en el borde la restablece.
4. Arrastra una ficha a la escena o pulsa **+**. Consulta la fuente y licencia en el enlace del modelo. Pulsa Esc para cerrar el catálogo y recuperar la línea de tiempo.

Desde Copilot usa `/catalog.categories {}`. Cada entrada de `children` incluye un `id` para consultar el siguiente nivel. `/catalog.search {"query":"conveyor","category":"folder:Industrial","page":1}` devuelve los modelos de una página. Revisa las fichas antes de ejecutar `/catalog.add {"index":1,"position":[0,0,0]}`. El índice depende de la última búsqueda y empieza en 1.

La clasificación y los recursos adicionales proceden de [NVIDIA SimReady Central](https://huggingface.co/spaces/nvidia/simready-central) en Hugging Face. Las consultas y las solicitudes de descarga van al proveedor. Los archivos USD que seleccionas en tu equipo permanecen locales durante la búsqueda. Comprueba la licencia de cada activo antes de redistribuirlo.

## Robots y física

### Preparar una escena

En **Propiedades → Física** activa **Cuerpo rígido**. Elige **Dinámico** para una carga que deba caer, **Estático** para un apoyo o **Cinemático** para un cuerpo guiado. Selecciona caja, esfera o envolvente convexa como colisionador. Ajusta masa en kg, fricción y rebote. En **Física → Ajustes de simulación** configura la gravedad en unidades de escena por segundo al cuadrado y el plano de suelo opcional de la vista previa.

En **Física → Añadir articulación** elige los cuerpos A y B y los anclajes locales. Puedes fijar un extremo al mundo. Hay juntas fijas, revolutas, prismáticas y esféricas. Los motores de giro trabajan en grados y los lineales en unidades de escena. Comprueba eje, límites, objetivo del motor y contactos entre cuerpos vinculados.

### Mover un robot

1. Selecciona la cadena y pulsa **Simular**. El editor construye una cadena a partir de las relaciones y marcos de las juntas existentes. Si el activo solo contiene geometría, define primero las juntas.
2. Elige el **Efector** en el panel derecho. Ajusta cada eje para mover los eslabones o arrastra el manipulador del extremo. También puedes escribir un objetivo XYZ global. La cinemática inversa de posición estima una postura dentro de los límites.
3. Usa **Ajustar punto de herramienta** para afinar el desplazamiento local del TCP. Comprueba el error de posición mostrado en milímetros. Un objetivo fuera de alcance puede dejar un error residual.
4. **Reiniciar** vuelve a la postura de entrada. **Aplicar pose** conserva los cambios de los eslabones y los objetivos de los motores. **Detener** descarta la prueba. Para ensayar cuerpos sin el control de ejes usa **Física → Simular sin control de ejes**.

En el [brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) prueba este movimiento.

```text
/simulation.start {}
/robot.info {}
/robot.axis {"index":1,"value":30,"seconds":1.5}
/robot.ik {"position":[1,0,1.3],"seconds":1}
/simulation.stop {"keep":false}
```

Los índices de `robot.axis` empiezan en 1 y abarcan toda la escena. Consulta `robot.info` para ver nombres, límites, efector y posición de la herramienta. `robot.tool` cambia el extremo o su desplazamiento. `robot.reset` restablece las articulaciones mientras la simulación sigue activa.

## Materiales y luces

En **Biblioteca → Materiales** aplica una muestra a la selección. Ajusta color sRGB, metalicidad y rugosidad en **Propiedades**. Para inspeccionar un acabado concreto selecciona directamente su submalla.

Abre **Vista → Iluminación** o el icono del sol de **Propiedades**. Pulsa el nombre de una luz para editarla. El ojo controla su visibilidad. Usa las transformaciones y **Apuntar al centro de la vista** para orientar un foco. La emisión sigue el eje local −Z.

| Emisor o ajuste | Controles |
| --- | --- |
| Puntual, foco y sol | Intensidad, color, exposición, temperatura y sombras. El foco usa una luz esférica con ShapingAPI, semicono y suavidad. |
| Área, disco y tubo | Dimensiones de los emisores. El visor aproxima disco y tubo mediante rectángulos. |
| Entorno | Permite asignar un HDRI equirectangular local, incluidos HDR, EXR, JPEG y PNG. El visor utiliza el primer mapa visible y cargado. Guarda en USDZ para incluir el archivo añadido. |
| Estudio, atardecer, contraluz y difusa | Configuran principal, relleno, contraluz, entorno, exposición y fondo. **Solo escena** retira las luces de apoyo para examinar las del archivo. |

Las luces de escena se escriben con esquemas UsdLux. Los preajustes de estudio configuran el visor. En WebGL, hasta cuatro emisores compatibles adicionales proyectan sombras. Las dimensiones, unidades fotométricas y la suavidad pueden interpretarse de otra forma en otras aplicaciones.

## Render y rendimiento

| Objetivo | Opción |
| --- | --- |
| Editar en un equipo modesto | **Vista → Calidad del visor → Rendimiento** reduce la resolución y desactiva las sombras del visor. El [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) usa profundidad y sombreado sencillo. |
| Ver reflejos durante la simulación | Pulsa **RT** o **Vista → Rayos en vivo · pantalla**. En WebGL 2 se trazan rayos sobre la profundidad visible para estimar reflejos y oclusión de contacto. La resolución se adapta y la barra inferior muestra FPS durante el movimiento. |
| Guardar lo que ves | **Vista → Captura PNG** descarga una imagen del visor. |
| Calcular una imagen fija | Pausa la reproducción, detén la simulación manual y abre **Vista → Render CPU o GPU**. Elige motor, anchura y calidad. Cierra el cálculo con la X o Esc. |

El modo RT pierde información de los objetos ocultos o fuera de cuadro. Es normal que algunos reflejos cambien en los bordes. El trazado progresivo GPU utiliza la geometría de la escena en un proceso de render independiente. Ambos modos usan las capacidades gráficas que expone el navegador. Easy Twin no accede directamente a los núcleos RT de una GPU RTX.

La resolución, el dispositivo, la carga de la escena y el navegador influyen en la fluidez. Si el visor pierde velocidad, desactiva **RT** y selecciona **Rendimiento** antes de continuar. El [estudio sobre RTX nativo](RTX.md) explica una posible integración mediante Omniverse Kit y WebRTC. Esta versión no incluye ese servicio de transmisión.

### Imagen fija por GPU

Empieza con **400 px y Vista previa**. El editor conserva una vista rápida mientras prepara la geometría. El trazador reparte el trabajo en zonas, envía resultados progresivos y se pausa al ocultar la pestaña. Puedes **Pausar** y **Continuar**. Al terminar compara **Ruido reducido** y **Original**. El PNG recoge la versión visible.

| Calidad GPU | Muestras por píxel | Rebotes | Límite de píxeles |
| --- | --- | --- | --- |
| Vista previa | 4 | 2 | 200 000 |
| Equilibrada | 12 | 3 | 520 000 |
| Final | 32 | 4 | 1 200 000 |

La anchura efectiva depende de la relación de aspecto y del límite de píxeles, con un máximo de 1280 px. La ruta GPU requiere WebGL 2 con texturas de coma flotante y un lienzo fuera de pantalla compatible. Si se supera el límite de 1,8 millones de triángulos visibles, oculta grupos o usa la CPU. El tiempo depende de la GPU, los materiales y la escena.

### Imagen fija por CPU

Prueba primero a 320 o 640 px. **Borrador** calcula sombras, **Normal** añade reflejos metálicos simples y **Alta** usa cuatro muestras por píxel. El render se ejecuta en segundo plano y permite guardar en PNG al llegar al 100 %. Calcula luz directa y una aproximación del entorno. El resultado puede diferir en iluminación indirecta, HDRI y materiales complejos. Las escenas densas requieren memoria y tiempo incluso en CPU.

Desde Copilot puedes alternar el modo interactivo con `/render.live {"enabled":true}`. Para una imagen fija usa `/render.start {"engine":"gpu","width":400,"quality":"draft"}`, consulta `/scene.info {}` y descarga con `/ui.action {"action":"savetrace"}`. Cierra con `/ui.action {"action":"exittrace"}`.

## Señales de planta

La [guía de señales](SENALES.md) detalla instalación, direcciones, tipos de dato y calidad. Los perfiles permiten **leer** el estado de equipos o del generador. Los cambios afectan a la simulación de la pestaña.

Para una prueba sin equipo, abre [el brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm). En **Señales → Banco de pruebas** elige `Robot.J1`, escribe `giroDemo` como variable, selecciona **Eje del robot** y el destino `/World/Articulaciones/Giro_base`. Pulsa **Asignar** y **Simular**. Comprueba la calidad en la tabla. El destino también puede ser una coordenada, una rotación, la visibilidad de un objeto, la intensidad de una luz o una variable para el flujo.

En Windows usa **Preparar conexiones.cmd** para instalar los controladores en `.telemetry` y abrir la app. Con Python 3.11 o 3.12 y las bibliotecas instaladas, ejecuta `python opcua_demo.py` en otra consola para iniciar el servidor sintético. Crea un perfil OPC UA con `opc.tcp://127.0.0.1:4862/Nova/`, pulsa **Conectar** y navega por **Objects → NovaCola → FANUC → J1**. La variación de este nodo se ha comprobado en el eje virtual del navegador. Cierra el servidor de ejemplo con Ctrl+C.

MQTT y Modbus TCP cuentan con pruebas frente a servicios locales de ejemplo. EtherNet/IP se orienta a tags de controladores Logix. EtherCAT se consulta a través de variables expuestas por un maestro TwinCAT con ADS. Ambos requieren validación con equipos físicos. El generador y WebSocket JSON seguro funcionan también desde la web.

Las asignaciones se recuerdan por nombre de escena en el navegador. **Guardar JSON** y **Cargar** permiten trasladar perfiles y asignaciones sin contraseñas. El archivo puede contener direcciones de red. Revísalo antes de compartirlo y verifica los destinos antes de conectar.

## Flujos y Structured Text

- En **Flujos**, pulsa **Línea 07** y **Ejecutar** o abre [el ciclo completo](https://untxen.github.io/one-shot-digital-twin/?program=line). Puedes avanzar un nodo cada vez. **Detener flujo** interrumpe el programa y detiene una simulación iniciada por él. Las ediciones ya efectuadas persisten.
- Pulsa una caja, modifica sus parámetros y elige **Aplicar**. **Nodo** inserta una acción. Arrastra las cajas y conecta una salida con una entrada. Pulsa una flecha para quitar la unión. Desplaza el fondo y usa la rueda para acercar o alejar el grafo.
- El menú de archivo de flujo permite crear, importar, descargar o recuperar el programa anterior y el [ejemplo del brazo](examples/brazo.axisflow.json). El navegador conserva el último grafo en este origen. Descárgalo antes de sustituirlo.
- Cada programa de Axis Flow v1 contiene `version`, `name`, `start` y una lista `nodes`. Cada nodo tiene un `id` único, `command` y `params`. El campo `next` identifica el siguiente nodo. Su ausencia termina esa rama. `x` e `y` sitúan las cajas. `as` guarda el resultado. Usa `$variable.campo`, `$resultado.axes.0.value` o `$$` para un dólar literal.
- `flow.set` y `flow.add` gestionan variables. `flow.if` compara mediante `eq`, `ne`, `lt`, `le`, `gt` o `ge`. La primera salida toma `next` y la alternativa, `otherwise`. Para `flow.repeat` conecta el final del cuerpo al nodo de repetición y utiliza la segunda salida al cumplir `count`. `flow.wait` introduce una espera y `flow.monitor` observa impactos.
- `signal.read` proporciona `value`, `quality` y `stamp`. Antes de calcular una receta, comprueba la calidad. El nodo `flow.st` acepta entradas JSON, asignaciones y decisiones en un subconjunto de Structured Text. Consulta la [receta](examples/linea.st), la [parada](examples/parada.st) y la [referencia del intérprete](LINEA.md).

Un flujo admite hasta 150 nodos y 1000 pasos por ejecución. Las esperas y los movimientos individuales duran hasta 120 segundos. Los nodos ST se interpretan en el navegador y sirven para cálculos locales. El editor no ejecuta programas IEC completos, JavaScript arbitrario ni flujos anidados. Python se utiliza para los conectores industriales locales.

## Copilot y MCP

### Comandos directos

Abre **Copilot** en el panel derecho. Pulsa el botón del terminal para consultar el repertorio, selecciona una acción y modifica los argumentos. Introduce una barra, el nombre de la operación y un objeto JSON. Estas órdenes se ejecutan sin iniciar sesión en Codex.

```text
/scene.info {}
/scene.list {"query":"FANUC","limit":10}
/help {"prefix":"robot"}
/light.create {"type":"spot","name":"Principal","position":[2,-2,4],"aim":[0,0,1],"temperature":4300,"intensity":30}
```

Identifica objetos por UUID, ruta o nombre único. Si se omite `id` suele usarse la selección. Los índices de caras y vértices empiezan en cero. Los índices de ejes y los de las fichas del catálogo empiezan en uno. El [registro de comandos](src/commands.js) incluye campos, ejemplos y valores admitidos. Un signo de admiración ante el tipo indica que el campo es obligatorio.

| Familia | Operaciones |
| --- | --- |
| `scene.*` | Consultar la escena y sus capas, cambiar variantes, leer o aplicar USDA y descargar formatos. |
| `factory.*` | Abrir la fábrica, elegir cámaras, observar procesos, configurar la cortina y ejecutar los ciclos CNC, de palés y de impacto. |
| `object.*`, `mesh.*` y `ui.*` | Seleccionar, crear, duplicar, transformar, editar materiales o geometría, manejar el árbol y ejecutar acciones de edición. |
| `body.*`, `joint.*`, `simulation.*` y `robot.*` | Definir cuerpos, motores y juntas, configurar gravedad, iniciar o parar la prueba, mover ejes, resolver la posición del efector y guardar una pose. |
| `camera.*`, `timeline.*`, `light.*` y `render.*` | Encuadrar, animar, iluminar y generar imágenes. |
| `catalog.*` y `signal.*` | Navegar por familias, buscar, añadir modelos y consultar o mapear variables de perfiles existentes. |
| `workflow.*` y `flow.*` | Cargar, leer y ejecutar programas. Las condiciones, las declaraciones ST y los bucles se evalúan dentro del grafo. |

### IA con Codex

En la aplicación local abre **Copilot → Conectar**. El servicio inicia `codex app-server`, utiliza la sesión de Codex del PC y consulta los modelos y niveles de razonamiento disponibles. La inferencia puede realizarse en el servicio remoto configurado en Codex. Los mensajes y los datos de escena consultados por el modelo se envían a ese servicio. Evita incluir secretos. El icono de conversación nueva reinicia el diálogo.

Prueba a pedir «Inspecciona las luces de la escena. Añade un foco cálido apuntando a la zona de paletizado y conserva el resto de las luces» o «Crea un flujo que repita tres veces un movimiento del eje 2 entre 5 y 20 grados y luego aplique la última pose».

El servidor admite vincular una copia web del mismo equipo si se establece `AXIS_SITE_ORIGIN` con un origen HTTPS exacto de confianza antes del arranque. La distribución pública deja esa vinculación desactivada. El código de la consola local es de un solo uso, caduca en diez minutos y admite hasta cinco intentos. El navegador puede bloquear la comunicación entre la web y el servidor local. En ese caso abre la aplicación local y carga allí el proyecto.

### Cliente MCP externo

El Copilot integrado usa el servidor MCP interno. Para conectar otro cliente, abre los ajustes de Copilot en la copia local y pulsa **Activar acceso externo**. Configura transporte HTTP MCP en `http://127.0.0.1:4173/mcp` con autenticación Bearer. Guarda la clave temporal en el almacén de credenciales del cliente. Da acceso de edición a esa pestaña mientras permanezca conectada. Pulsa **Revocar acceso externo** para retirarla.

| Herramienta | Argumentos de ejemplo |
| --- | --- |
| `axis_inspect` | `{}` devuelve selección, luces, estado del robot y de la simulación. |
| `axis_commands` | `{"prefix":"light"}` consulta la familia de iluminación. `{}` solicita todas las operaciones. |
| `axis_run` | `{"command":"object.create","params":"{\"type\":\"cube\",\"name\":\"Caja\"}"}` ejecuta una acción. El campo `params` contiene un objeto JSON serializado como texto. |

Con la fábrica abierta, prueba estas llamadas a `axis_run` de una en una. La primera aplica tejido a la cortina e inicia la reproducción. La segunda mide su respuesta. La tercera enfoca la cuba de agua.

```json
{"command":"factory.curtain","params":"{\"material\":\"fabric\",\"play\":true}"}
```

```json
{"command":"factory.curtain","params":"{}"}
```

```json
{"command":"factory.process","params":"{\"type\":\"tank\",\"play\":true}"}
```

Un cliente puede invocar `initialize`, `notifications/initialized`, `tools/list` y `tools/call`. Los navegadores compatibles con WebMCP también ven las tres herramientas directamente en la página. Los selectores de archivo, la autorización de conexiones, la emisión de claves y las confirmaciones de reemplazo siguen bajo control del usuario. La interfaz de comandos no acepta rutas arbitrarias del equipo.

## Compatibilidad

- **USD e Isaac Sim.** Verifica unidades, eje vertical, composición, texturas, variantes, límites de motores y avisos en el simulador de destino. Las redes complejas, instancias y animaciones pueden representarse de forma distinta. El navegador no ejecuta Kit, servicios Nucleus, scripts incrustados ni redes MDL.
- **Cinemática.** La cadena automática usa juntas fijas, revolutas y prismáticas existentes. El solucionador busca una posición. La orientación final, los recorridos libres de colisiones, los mecanismos cerrados y los acoplamientos específicos de fabricante pueden exigir herramientas externas. Las juntas esféricas se simulan en el modo libre.
- **Física.** Rapier utiliza colisionadores aproximados y un suelo opcional para la vista previa. Los brazos controlados se mueven cinemáticamente. La dinámica puede diferir de PhysX o Newton. La parada del flujo es una demostración virtual sin función de seguridad industrial.
- **Memoria y catálogo.** La descarga directa admite paquetes públicos de hasta 640 MiB y menos de 1000 entradas. Para proyectos mayores abre una carpeta local. El lector limita la expansión de USDZ a 1 GiB. Las escenas densas pueden superar la memoria de WebAssembly. Las categorías y la disponibilidad de los modelos dependen del servicio de NVIDIA.

## Desarrollo y pruebas

El código fuente está en `src` y las dependencias se fijan en `pnpm-lock.yaml`. Para reconstruir y ejecutar la batería de pruebas desde la raíz del proyecto usa los comandos siguientes.

```sh
pnpm install --frozen-lockfile
node build.mjs
pnpm test
```

| Prueba | Cobertura |
| --- | --- |
| `node teststudio.mjs` y `node testmesh.mjs` | Nodos, validación, UsdLux, capas, render CPU, creación, extrusión, movimiento de vértices y exportación USD. |
| `node testfactory.mjs` y `node testline.mjs` | Modelos y ejes de la fábrica, transferencia de cajas, colisiones del MiR y ramas de parada y continuidad del programa. |
| `node testbottling.mjs` y `node testsupply.mjs` | Paso de los lotes, llenado, registro de tapones y etiquetas, transferencias de los dos alimentadores y separación de los vehículos. |
| `node testcnc.mjs` y `node testcncarm.mjs` | Posición de la herramienta, secuencia de puertas y mordaza, pasadas, retirada y entrega del bloque por el cobot. |
| `node testcables.mjs` | Anclajes, inercia, reposo y seguimiento de los ejes de FANUC y Syncro10. |
| `node testcurtain.mjs` | Contacto con el vehículo en los dos sentidos, recuperación de las tiras y preajustes de material. |
| `node testwater.mjs` | Chorro, nivel de llenado, oscilación y contención del agua en la cuba y en las botellas. |
| `node testwalls.mjs` | Tres muros de distinta masa, posiciones de los bultos, recuento de caídas y repetición con diferentes intervalos de actualización. |
| `node testtrace.mjs` | Preparación de buffers GPU, límites de resolución y filtro de ruido. La calidad final y el rendimiento requieren prueba gráfica en el navegador. |
| `node testlive.mjs` | Resolución adaptativa, medición de fotogramas y activación del modo RT del visor. |
| `node testbridge.mjs` | Servicio MCP temporal sin llamar al modelo. |
| `node --disable-wasm-trap-handler testusd.mjs` | Reapertura de la planta USDZ con OpenUSD WASM, cinco brazos, 30 ejes, diez conducciones, nueve tiras y pistas de animación. |
| `node testcategories.mjs` | Clasificación del catálogo con datos de prueba. Añade `--live` para consultar el servicio de NVIDIA. |
| `node testcatalog.mjs "industrial robot arm"` y `node testintegration.mjs` | Búsqueda e importación con conexión a internet. Los resultados cambian según el catálogo. |
| `python testsignals.py` | Lectura OPC UA, MQTT y Modbus TCP con servicios de prueba en el equipo tras instalar `requirements.txt`. |

`node verify.mjs` regenera el brazo en [examples](examples/). Consulta las [licencias de las bibliotecas](dist/credits.txt) y los [créditos, adaptaciones y fuentes de la fábrica](src/simready.txt).
