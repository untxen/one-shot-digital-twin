# Easy Twin · Guía del editor Axis

[Abrir Easy Twin](https://untxen.github.io/one-shot-digital-twin/) · [Galería](https://untxen.github.io/one-shot-digital-twin/?gallery=1) · [Modelos FMI](FMI.md) · [Fábrica en movimiento](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) · [Línea 07](LINEA.md) · [Señales](SENALES.md) · [Descarga de la aplicación](https://github.com/untxen/one-shot-digital-twin/releases/latest)

Empieza por la fábrica para ver una instalación completa o por el [brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) para practicar con cinco ejes. Si quieres crear un proyecto vacío, elige **Archivo → Nueva escena**. Los cambios de escena se mantienen en la memoria de cada pestaña. **Guarda antes de recargar o cerrar.**

## Elegir cómo abrirlo

| Quieres | Cómo empezar |
| --- | --- |
| Explorar una escena, crear un flujo o probar el generador de señales | [Abre la web](https://untxen.github.io/one-shot-digital-twin/). El navegador procesa los archivos USD en el equipo. |
| [Visitas remotas](VISITAS.md) | El anfitrión abre **Iniciar visita.cmd** para probar la sala en su PC. Entre dos casas hace falta una conexión segura. El invitado abre el enlace privado en el navegador. Cada participante puede editar su nombre, saludar con **H**, escuchar y activar su micrófono de forma independiente. La voz se orienta hacia el robot del otro participante y se atenúa con la distancia. |
| Trabajar sin WebGL 2 | Usa el [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu). Abre la fábrica en pausa con sombreado simplificado. Pulsa Espacio para reproducirla. |
| Usar el Copilot con tu sesión de Codex o conectar un cliente MCP | Inicia el servidor local incluido en la descarga. La versión compilada se encuentra en `dist`. |
| Explorar un servidor OPC UA o leer protocolos industriales | Sigue la [guía de conexiones](SENALES.md). Los controladores usan un proceso Python en la copia local. |

En Windows descomprime el ZIP y abre **Iniciar Axis.cmd**. Deja abierta la consola mientras uses Easy Twin. El lanzador busca Node.js en el equipo y en el entorno de Codex. En cualquier plataforma con Node.js 22.15 o posterior puedes ejecutar `node server.mjs` en la carpeta del proyecto, visitar [Easy Twin local](http://127.0.0.1:4173/) y cerrar el servidor con Ctrl+C. El servicio escucha en la dirección local de bucle invertido `127.0.0.1`.

La aplicación necesita HTTP local o HTTPS con aislamiento de origen para usar el motor de OpenUSD en WebAssembly. Al entrar en GitHub Pages puede recargarse una vez. Comprueba el indicador inferior **OpenUSD**. Si aparece **USD · Compatible**, está activo el lector alternativo Three.js. Su cobertura es menor y se desactiva la exportación binaria. Si abriste el HTML directamente desde el disco, inicia el servidor local.

## Galería y accesos directos

Abre **Ayuda → Galería de demos** o la [galería del navegador](https://untxen.github.io/one-shot-digital-twin/?gallery=1). Filtra las 39 demos por **Fábrica**, **Física**, **Programación** o **Editor 3D**. Pulsa una captura para verla ampliada. **Abrir demo** lleva la prueba a otra pestaña. **Ver guía** abre las instrucciones para preparar una visita compartida.

| Tarea | Acceso en el navegador |
| --- | --- |
| Explorar la fábrica | [Visita guiada](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) · [Caminar](https://untxen.github.io/one-shot-digital-twin/?walk=1) · [Caminar con la línea parada](https://untxen.github.io/one-shot-digital-twin/?walk=1&play=0) |
| Consultar el proceso | [Guía de voz de Copilot](https://untxen.github.io/one-shot-digital-twin/?walk=1&guide=1) · [Máquinas centrales](https://untxen.github.io/one-shot-digital-twin/?machines=1) · [Pantalla de dosificación](https://untxen.github.io/one-shot-digital-twin/?hmi=1) · [Pupitre del CNC](https://untxen.github.io/one-shot-digital-twin/?hmi=cnc) |
| Comprobar el producto | [Muestreo QA 07](https://untxen.github.io/one-shot-digital-twin/?qa=1) · [Etiqueta de una caja](https://untxen.github.io/one-shot-digital-twin/?label=1) |
| Inspeccionar la logística | [Rodillos](https://untxen.github.io/one-shot-digital-twin/?conveyor=1) · [Palés](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) · [AGIBOT G2](https://untxen.github.io/one-shot-digital-twin/?g2=1) |
| Preparar la escena | [Capas del brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=layers) · [Catálogo](https://untxen.github.io/one-shot-digital-twin/?panel=catalog) · [Iluminación](https://untxen.github.io/one-shot-digital-twin/?panel=lighting) · [Render](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=trace) |
| Programar una simulación | [Flujo de Línea 07](https://untxen.github.io/one-shot-digital-twin/?program=line) · [Control de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit) · [Señales](https://untxen.github.io/one-shot-digital-twin/?panel=signals) · [Copilot](https://untxen.github.io/one-shot-digital-twin/?panel=copilot) |
| Trabajar con ecuaciones | [Depósito](https://untxen.github.io/one-shot-digital-twin/?model=tank) · [Motor](https://untxen.github.io/one-shot-digital-twin/?model=motor) · [Interfaz FMI del motor](https://untxen.github.io/one-shot-digital-twin/?model=motor&interface=1) |

## Visitar la fábrica

La planta ficticia Nova Cola usa metros y eje Z vertical. Cada ciclo dura 50 segundos a 24 fotogramas por segundo. Cuatro FANUC M-710iC/50E y un cobot Addverb Syncro10 suman 30 ejes articulados. Tres vehículos MiR 100 recorren la planta y dos apiladores trabajan en expedición. El [inventario por zonas](GEOMETRIA.md) distingue las piezas propias de las adaptaciones de 24 modelos de NVIDIA, del AGIBOT G2 OmniPicker y del MiR 100 de DFKI. Consulta las [fuentes y licencias](src/simready.txt).

Pulsa **Visita** para hacer un recorrido. Elige una de las 33 cámaras del selector inferior o mueve la cámara para salir de la visita. Usa **Espacio** para pausar y las flechas para avanzar o retroceder un fotograma. Para volver a la demostración desde otra escena usa **Archivo → Fábrica Nova Cola**.

La [escena USDZ](examples/Nova_Cola_07.usdz) conserva geometría, materiales, cámaras, luces, juntas y pistas de animación. El agua, las mangueras y las tiras flexibles se exportan con muestras de posición de los vértices. También hay claves de transformación, por ejemplo para la inclinación del líquido en las botellas. La comparación interactiva de muros, las lecturas en pantalla y los cálculos de Rapier se ejecutan en Easy Twin. El [programa de Línea 07](examples/linea.axisflow.json) se distribuye por separado.

### Paseo individual y visita para dos

Pulsa **Caminar** junto a **Visita** o entra en [primera persona](https://untxen.github.io/one-shot-digital-twin/?walk=1). Haz clic izquierdo en el visor o pulsa **Capturar ratón** para mirar sin arrastrar. Ajusta la sensibilidad entre **0,25×** y **3×** con los botones **−** y **+** o con la rueda mientras el ratón esté capturado. Si el navegador bloquea la captura, haz clic y lleva el cursor al borde para seguir girando. El giro se detiene al volver al interior o cuando la ventana pierde el foco. También puedes arrastrar directamente con el ratón o el dedo.

Con **W** avanzas según la orientación horizontal de la mirada, con **S** retrocedes y con **A** y **D** te desplazas de lado. También puedes usar las flechas. Mantén **Mayús** para correr y pulsa **M** para consultar el plano. **Esc** o el clic derecho libera el cursor sin interrumpir el paseo ni la visita compartida. Usa **Pantalla completa** para ampliar la vista y **L** para [ajustar la iluminación](#iluminaci%C3%B3n-de-la-nave). Con el cursor libre, **Esc** o **Salir** termina el recorrido.

En el [paseo individual](PASEO.md), elige una de las siete zonas del selector y pulsa **Espacio** para pausar la línea mientras caminas. Al salir vuelves al editor.

Para preguntar por lo que estás viendo, pulsa **V** en el [paseo individual del editor local](http://127.0.0.1:4173/?walk=1&guide=1). Pulsa **Conectar con Codex** y elige modelo. Puedes escribir o pulsar **Hablar** para usar el [dictado local](#dictado-local). Por defecto, revisas el borrador y lo envías con **Intro**. Para preguntar sin escribir, marca **Enviar al terminar de hablar** con el campo vacío.

Codex recibe el texto, el estado simulado y los objetos detectados por cuatro rayos virtuales de la cámara. Puedes leer, escuchar, silenciar, detener o repetir la respuesta. **Esc** cierra esta conversación de solo lectura. La [guía de voz](PASEO.md#gu%C3%ADa-de-voz-con-copilot) funciona de forma independiente del Copilot del editor. La web pública indica cómo entrar localmente.

La cámara se desplaza a 1,64 m de altura. Las paredes añadidas para cerrar la nave durante el paseo se retiran al salir y quedan fuera de la exportación USD. El visor aproxima los obstáculos móviles y el espacio disponible. El paseo sirve para inspección visual.

Para recorrer la fábrica con otra persona, sigue la guía de [visitas remotas](VISITAS.md). La sala se aloja en un servicio independiente del editor. Ambos visitantes caminan con su propio avatar y ven la misma línea sincronizada. En este modo la escena es de solo lectura y el reloj de la sala controla la reproducción. Pulsa **H** para saludar al otro avatar. Con **T** o **Intro** abres el chat, que libera el ratón y desactiva el movimiento al escribir. Envía con **Intro**. Cierra el chat con **Esc** y haz clic en la fábrica para volver a mirar con el ratón. El chat es temporal y puedes usarlo con el micrófono apagado.

Para dos casas, el anfitrión puede usar una conexión privada o ejecutar **Compartir visita.cmd** con `cloudflared` instalado. Esta última opción publica temporalmente el servicio de visitas en una dirección HTTPS. Pulsa **Copiar invitación** y comparte el enlace completo en privado. Para limitar el acceso a la red privada, consulta la [alternativa con Tailscale](VISITAS.md#alternativa-privada-con-tailscale). Quien lo recibe puede ocupar una de las dos plazas hasta que caduque la sala a las dos horas. El puerto del editor, Codex y las señales industriales quedan fuera del servicio de visitas.

En Copilot, `/factory.walk {"enabled":true,"play":true}` inicia el paseo individual y `/factory.walk {"enabled":false}` lo termina. La lectura `/scene.info {}` incluye la posición y los ángulos en `walk`.

### Máquinas, pantallas y control de calidad

En **Máquinas centrales** sigue la tubería hasta las tres boquillas. Localiza los sensores a ambos lados de la cinta, los resguardos transparentes y el puente de inspección. Los marcos de las pantallas, pulsadores, botones de emergencia y consolas se han adaptado de equipos industriales del catálogo. Los mandos físicos son elementos visuales de la demo.

Las pantallas de operador (HMI) representan los datos de las máquinas en marcha. Para verlas, selecciona **Materiales** en WebGL y acércate de frente a menos de seis metros. Se actualizan hasta tres pantallas próximas a la vez. Compara el volumen por boquilla con la curva de dosificación. En el CNC sigue las revoluciones del husillo y las posiciones X, Y y Z en milímetros. En el visor CPU y en USDZ se conserva una gráfica vectorial de referencia.

En la [mesa de muestreo](GEOMETRIA.md#mesa-de-muestreo) hay una balanza, un terminal de lectura, una caja de muestras y patrones de 100, 200, 500 y 1000 g. Para inspeccionar un envío, abre la [etiqueta de la caja](https://untxen.github.io/one-shot-digital-twin/?label=1). La línea se detiene en el fotograma 1020. Busca `07010101` entre los flejes y pulsa **Espacio** para seguir la entrega al robot R03.

La planta contiene 192 etiquetas **Code 128 C** con 189 referencias distintas. Tres cajas pasan del tramo de entrada al de salida del acumulador conservando sus códigos. En el USDZ puedes leer las barras en la geometría y los datos del atributo `easyTwin:shipping`. La prueba de impacto añade 36 etiquetas que identifican el muro, la fila, la columna y la masa de cada bulto, de 1, 5 o 35 kg. Consulta los [detalles de trazabilidad](GEOMETRIA.md#etiquetas-y-trazabilidad).

### Del PET al embalaje

Para seguir una operación, usa los enlaces de esta guía con la fábrica fuera de la simulación manual. En todos los paneles de proceso, pulsa **¼×** para ver el movimiento a un cuarto de velocidad. Vuelve a pulsarlo para recuperar el ritmo normal. **Repetir** reinicia la vista de la operación y conserva la velocidad elegida.

1. En [Carga de preformas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms), R04 recoge un lote con las ventosas y lo deposita en la alimentación de la [sopladora PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source). Los envases vacíos salen del recinto de soplado hacia el enjuague.
2. En [Dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill), la cinta avanza por pasos y se detiene bajo tres cabezales. El panel muestra la fase, el avance, el nivel, los litros por envase y el número de gotas y burbujas. Cada ciclo procesa 16 lotes de tres botellas. Tras el llenado se colocan los tapones y las etiquetas. La geometría del cierre evita el parpadeo del tapón junto al cuello de PET.
3. En [Alimentación de cajas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton), R01 recoge planchas del elevador y las entrega a la cinta lateral. Una caja abierta sale de la formadora hacia el pórtico de encajonado. En el selector de vistas, esta estación figura como **Cartón · Formadora**.
4. En **Robots**, R02 y R03 toman las cajas flejadas de los rodillos y las colocan en los palés. Las cargas siguen a las ventosas mediante trayectorias sincronizadas.

Los [transportadores](GEOMETRIA.md#transportadores) reutilizan rodillos de alta resolución del modelo de NVIDIA `A05_01` en cuatro tramos del embalaje, dos del taller CNC y los dos alimentadores de preformas PET y cartones. Para ver su accionamiento por zonas, sigue las cajas en los tres módulos de salida de paletizado.

### Encajonado y flejado

Abre **Física → Encajonado y flejado** o entra en la [vista de encajonado a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1). La cámara de la secuencia sigue la caja desde la entrada hasta la salida del arco. Arrastra en la vista para tomar el control o pulsa **Repetir** para retomar el seguimiento. Con **Cerrar**, **Flejar** y **Cargar** puedes saltar entre las tres fases conservando la cámara lenta.

| Vista | Qué observar |
| --- | --- |
| [Encajonado · 3 + 3](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack) | La pinza del pórtico recoge tres botellas PET, deposita la primera fila y vuelve por la segunda. El contador pasa de 0 a 3 y luego a 6. Las 48 botellas del ciclo equivalen a ocho cajas. |
| [Cierre de solapas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=close) | Una vez retirada la pinza, los plegadores abaten primero las dos solapas cortas y luego las largas. El indicador de cierre combina ambos movimientos. |
| [Flejadora doble](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap) | Una zapata sujeta la caja. Dos flejes de PET de 14 mm pasan por las ranuras de la cinta, se tensan y se sueldan. Tras el corte se libera la caja y el arco recibe los siguientes flejes. **Física → Detalle de flejadora** abre esta vista. |

El **pulmón de acumulación** almacena hasta seis cajas entre la flejadora y el paletizado. El indicador **Acumulador** y las luces de la máquina reflejan las entradas y salidas. En el interior se conserva el recuento de existencias, sin seguimiento individual de las cajas. Los palés de R02 y R03 empiezan con nueve cajas cada uno. Durante el ciclo salen ocho cajas del pulmón. Seis completan los dos palés y las otras dos inician el siguiente par.

El plegado, la presión y el flejado siguen una secuencia programada. El porcentaje de tensado indica el progreso de esa fase. La demo omite las fuerzas sobre el cartón, la respuesta elástica de las bandas y la temperatura de soldadura.

Las referencias de diseño son el manejo de botellas con cabezales de [Krones Smartpac](https://www.krones.com/en/products/machines/packers-and-unpackers-with-swivel-support.php), el plegado de cuatro solapas de [Signode LD16](https://www.signode.com/en-gb/productslist/ld16-e/) y el doble flejado de [Signode SGP 5330](https://www.signode.com/getmedia/6ba110e9-fa94-4a6a-a399-d85df3058a0e/SGP-5330_SIGNODE_O-241016_EN-US-ID-XX_BRO-%28002%29.pdf#page=2). La geometría, los tiempos y la elección de bandas PET son propios de la demostración. Las máquinas de Nova Cola son ilustrativas y carecen de aval de esos fabricantes.

Consulta los [ejemplos de control por Copilot, flujos y MCP](LINEA.md#inspeccionar-procesos) para iniciar o consultar cada puesto.

### Cableado de los brazos

Abre [Cableado · FANUC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cables=1) o usa `/factory.camera {"index":12}`. Sigue la funda protectora y el latiguillo neumático azul, más fino, hasta la herramienta. Cada uno de los cinco brazos lleva dos conducciones sujetas a los eslabones. En la demo, la funda y el latiguillo miden respectivamente 22 y 8 mm de diámetro en los FANUC y 12 y 5 mm en el Syncro10. La funda tiene un relieve fino de trenzado y los racores se apoyan sobre los eslabones. Prueba a mover un eje en **Simular** para comprobar cómo cambia la curva.

Los anclajes siguen las articulaciones. La parte libre responde a gravedad, inercia, flexión y contactos aproximados con el brazo. Al saltar entre dos fotogramas alejados se recalcula la forma de reposo. El cableado no ejerce fuerzas sobre el resto de la escena. Su geometría se recalcula durante el movimiento y queda fuera de las herramientas de extrusión y edición de vértices.

### Mecanizado y cambio de pieza

Pulsa **CNC** para iniciar el [ciclo completo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=auto). La cámara alterna entre la célula, la herramienta y el cobot. El panel muestra la fase, X, Y y Z en milímetros respecto a la cara superior del bloque, las rpm, el avance en mm/min y los estados de la puerta, la mordaza y la pieza.

- **[Corte](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=cut)** acerca la cámara al bloque de aluminio de 300 × 160 × 56 mm. Con la puerta cerrada, el centro de tres ejes realiza seis pasadas para abrir tres canales de 24 mm de ancho y 11 mm de profundidad.
- **[Cambio](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange)** muestra cómo se abre el resguardo tras retirarse el husillo. El Syncro10 lleva la pieza terminada a los rodillos de salida, recoge el siguiente bloque en la otra vía y lo coloca en la mordaza. La secuencia cierra la mordaza, retira el brazo y cierra la puerta antes del siguiente ciclo.
- **Ciclo** reproduce la secuencia desde el principio. En Copilot usa `/factory.cnc {"play":"auto"}`, sustituye `auto` por `cut` o `exchange` para ir a una fase o escribe `/factory.cnc {}` para leer el estado.

El recorrido, el arranque de material, las virutas, las transferencias y los enclavamientos están programados. Las rpm son nominales y el giro visual se ralentiza. La demostración omite fuerzas de corte, desgaste y dinámica de sujeción de las piezas.

### Agua en movimiento

**Cuba sobre un MiR.** Pulsa **Agua** o abre la [cuba de 62 L en cámara lenta](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1). Observa qué pared alcanza primero la cresta al acelerar y cómo cambia al girar y frenar. La onda se refleja y sigue moviéndose con el vehículo parado. Si apartas la cámara, **Seguir** vuelve a centrarla.

Pulsa **Detalle** para acercarte a la cuba y **MiR** para recuperar el plano del vehículo. El enlace al [giro del MiR en primer plano a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) arranca en el fotograma 73 y sigue la cuba de cerca. En este plano, **Repetir** vuelve al inicio del giro. Mira la lámina de agua que sube por la pared, la espuma que queda en la cresta y las burbujas que ascienden bajo la superficie.

Con `/factory.process {"type":"tank"}` consulta el volumen en litros (`litres`), la velocidad en m/s (`speed`), las aceleraciones locales en m/s² (`ax`, `ay`), las alturas mínima y máxima en mm (`trough`, `crest`) y las gotas en vuelo (`droplets`). La inclinación en grados (`angle`) se estima a partir de la diferencia de alturas y del diámetro. Una misma lectura puede corresponder a olas de formas distintas.

- [Oleaje](src/wave-tank.js) calcula la altura y el movimiento horizontal del agua en una cuadrícula de 31 × 31 celdas que contiene la sección circular. Usa la aceleración de la ruta programada, conserva volumen e incluye reflexión en las paredes y amortiguación. La profundidad efectiva se ajusta a la frecuencia del primer modo de una cuba cilíndrica según [F. T. Dodge, ecuación 1.41 y tabla 3.2](https://www2.swri.org/www2/fluid-slosh/dodge-sp-106-update.pdf#page=54).
- [Superficie y gotas](src/tank-surface.js) transforma esas alturas en una malla ondulada. Las gotas siguen trayectorias bajo gravedad, con contactos en la pared y en la tapa. El volumen en vuelo se descuenta de la superficie hasta que vuelve al agua.
- [Espuma y burbujas](src/spray-fx.js) usa la velocidad ascendente del agua junto a la pared para animar la lámina de impacto, la espuma y el aire arrastrado. La espuma se disipa al bajar la ola. Estas capas visuales no añaden volumen a los 62 L.

**Llenado de envases.** Abre **Física → Llenado de botellas** o la [dosificación a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1). Fíjate en cómo el chorro se estrecha al caer y en las ondas bajo cada boquilla. El [modelo de llenado](src/pouring.js) integra el caudal de la válvula para determinar el nivel. Alrededor del impacto aparecen espuma, gotas que pueden rebotar y burbujas que ascienden. Al avanzar la botella, su superficie conserva una oscilación amortiguada.

Consulta `/factory.process {"type":"fill"}` para leer el lote (`cycle`), la fracción de llenado (`fill`), los litros por envase (`litres`), el caudal por boquilla en L/s (`flowLps`) y los recuentos visuales conjuntos de gotas (`drops`) y burbujas (`bubbles`).

**Alcance del modelo.** Las ondas de la cuba se precalculan para el recorrido del MiR. La superficie admite una altura por punto y las partículas aproximan las salpicaduras. La demo no resuelve dinámica de fluidos tridimensional (CFD 3D), oleaje rompiente, derrames, mezcla de aire y líquido ni las fuerzas del agua sobre el vehículo.

### Refracción del agua

1. Abre el [detalle de la cuba](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) en un navegador con WebGL 2. Pulsa **Espacio** para congelar el giro o usa `/timeline.set {"frame":80,"playing":false}` en Copilot.
2. Desmarca y vuelve a marcar **Refracción**. Compara los contornos del fondo vistos a través del agua. El nivel, la forma de la ola y el número de gotas permanecen iguales en el mismo fotograma.
3. Repite la comparación en [Dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) en el fotograma 24. Observa cómo cambia el fondo bajo el nivel del líquido en cada botella.

**Refracción** está activada al inicio en WebGL 2. Los paneles de la cuba, la dosificación y la sopladora comparten el ajuste. En el visor por CPU se conserva el movimiento con sombreado simplificado y se oculta la casilla. Para cambiar el ajuste desde Copilot o MCP, consulta la [prueba de refracción](LINEA.md#comparar-la-refracci%C3%B3n).

El [sombreador del visor](src/water-optics.js) estima el recorrido de la luz en la cuba con un índice de refracción de 1,333. El color depende de la distancia recorrida en el agua y el reflejo depende del ángulo de visión. Las ondulaciones pequeñas, los anillos donde vuelven las gotas y los destellos del fondo son aproximaciones visuales. Los [envases PET](src/water.js) usan una aproximación adaptada al tamaño de la botella y a su nivel de llenado.

Para mostrar el fondo desviado, la GPU copia la imagen visible como máximo una vez por fotograma y comparte esa copia entre los materiales. El efecto puede perder detalle en los bordes y en objetos ocultos o fuera de cuadro. La copia se omite si los objetos ocupan muy poco espacio en pantalla o si la imagen supera los 8,4 millones de píxeles. **RT** añade reflejos y oclusión de contacto de forma independiente. La refracción funciona con **RT** apagado.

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

Abre [la cámara de expedición](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) o pulsa **Palés**. El panel indica la fase de cada apilador, la ubicación de cada palé y su número de cajas. Pasa el puntero por la fase de un apilador para ver su reserva. **Repetir** vuelve a la última parte de la carga. Pulsa **Espacio** y cambia de fotograma para inspeccionar la entrada de las horquillas.

Desde la pasarela puedes ver la viga de celosía **Structure Beam A01**, la protección de esquina **Rail Corner A01** y la puerta de malla **Wire MachineGuard A01**. Las tres proceden de NVIDIA. Acércate para examinar los herrajes de la puerta, las botoneras de los transportadores y las placas de anclaje de las estanterías.

1. En [Rodillos A05 · Paletizado](https://untxen.github.io/one-shot-digital-twin/?conveyor=1), sigue las marcas oscuras junto a los extremos de los rodillos. La salida reúne tres módulos del [transportador de NVIDIA](https://huggingface.co/datasets/nvidia/simready-assets/blob/21b045a878e13d4ca922f0f8ebc2ff1e84bb06d4/warehouse_conveyorBelt_a05/simready_usd/sm_warehouse_conveyorBelt_a05_01.usda) con 87 rodillos de alta resolución. El [accionamiento por zonas](src/rollers.js) sincroniza el giro con el paso de cajas. Los tramos sin actividad se detienen.
2. El FANUC de R03 completa su palé de doce cajas y se recoge antes de que suba la verja. R02 repite la secuencia 60 fotogramas después. Los apiladores AP03 y AP02 trasladan las cargas a sus respectivos muelles. Cada uno regresa con el palé superior de una pila de cinco. Al terminar quedan cuatro vacíos en cada reserva y una caja sobre cada palé de reposición.
3. En [G2 OmniPicker · AP03](https://untxen.github.io/one-shot-digital-twin/?g2=1) observa las pinzas del [AGIBOT G2](https://huggingface.co/datasets/agibot-assets/simready-assets/blob/b0628c2800bb1d64559489d6b2b8643b0d502fcc/g2_omnipicker/simready_usd/g2_omnipicker.usda) en el timón. La postura de agarre de los dos brazos de siete ejes se precalculó por cinemática inversa. La [adaptación web](src/driver.js) mantiene la postura fija respecto al apilador. Estos 14 ejes no tienen mandos independientes y quedan fuera de los 30 ejes controlables de la fábrica.

Puedes consultar el [calendario por fotograma](PALETS.md) y las [trayectorias programadas](src/pallets.js). En Copilot, `/factory.pallets {"replay":true}` reproduce el relevo. `/factory.pallets {}` devuelve `phase`, `full`, `empty` y la lista `pallets`. En `trucks` encontrarás por apilador la carga (`load`), la reserva (`reserve`), la apertura del resguardo de 0 a 1 (`gate`) y la altura de las horquillas en metros (`forkZ`).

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

La fábrica incluye **21 mallas animadas de líquido**. Seis corresponden a la cuba y quince a los tres cabezales de dosificación. El USDZ conserva la geometría animada, incluidas las gotas, la espuma y las burbujas. Los materiales de agua de la cuba incluyen el índice de refracción en `UsdPreviewSurface`. El sombreador de pantalla de WebGL 2 queda fuera del archivo. Al reconocer la superficie y la pared de su propia cuba, Easy Twin vuelve a aplicar el efecto en el visor. Otros visores USD pueden representar el agua de manera distinta.

Al exportar la fábrica a 24 fotogramas por segundo, las mallas deformables se muestrean hasta 12 veces por segundo en `points.timeSamples`. Al reabrir el archivo con OpenUSD, Easy Twin lee las pistas de líquido marcadas con `easyTwin:liquid` que mantienen el número de puntos y la topología. El lector reserva hasta 45 MiB para esas muestras. Si una pista excede el presupuesto o es incompatible, se avisa y su malla queda estática.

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

El suelo y las paredes de la fábrica usan [texturas PBR de Poly Haven](GEOMETRIA.md#materiales-de-la-nave) (CC0) incluidas con la aplicación. Los mapas de color, normales y rugosidad permiten distinguir el relieve y la variación de los reflejos en el hormigón. Las texturas se cargan desde el mismo servidor que el visor.

La aplicación incluye 20 mapas de textura PBR en JPEG. Los palés de bloques A07, los apiladores A01 y la transpaleta A01 usan texturas de sus modelos de origen y conservan sus coordenadas UV, que sitúan cada imagen sobre la superficie de la pieza. En **Materiales** puedes distinguir la veta de la madera, las variaciones de tono, la suciedad y las marcas de desgaste. Sigue una horquilla en movimiento para comprobar que la textura se desplaza con ella.

Pulsa **L**, abre **Vista → Iluminación** o usa el icono del sol de **Propiedades**. Pulsa el nombre de una luz para editarla. El ojo controla su visibilidad. Usa las transformaciones y **Apuntar al centro de la vista** para orientar un foco. La emisión sigue el eje local −Z.

| Emisor o ajuste | Controles |
| --- | --- |
| Puntual, foco y sol | Intensidad, color, exposición, temperatura y sombras. El foco usa una luz esférica con ShapingAPI, semicono y suavidad. |
| Área, disco y tubo | Dimensiones de los emisores. El visor aproxima disco y tubo mediante rectángulos. |
| Entorno | Permite asignar un HDRI equirectangular local, incluidos HDR, EXR, JPEG y PNG. El visor utiliza el primer mapa visible y cargado. Guarda en USDZ para incluir el archivo añadido. |
| Estudio, atardecer, contraluz y difusa | Configuran principal, relleno, contraluz, entorno, exposición y fondo. **Solo escena** retira las luces de apoyo para examinar las del archivo. |

Las luces de escena se escriben con esquemas UsdLux. Los preajustes de estudio configuran el visor. En WebGL, hasta cuatro emisores compatibles adicionales proyectan sombras. Las dimensiones, unidades fotométricas y la suavidad pueden interpretarse de otra forma en otras aplicaciones.

### Iluminación de la nave

En la fábrica, pulsa **L** y elige **Nave**. Este preajuste reduce el relleno, ilumina la planta desde los ventanales y combina cuatro luces de área de techo. Para ver los marcos de las ventanas proyectados sobre la planta, usa WebGL en calidad normal, activa **Sombras** y deja **RT** apagado. El visor CPU y el modo **Rendimiento** simplifican las sombras.

| Ajuste | Qué cambia |
| --- | --- |
| Exposición | Aclara u oscurece la imagen completa, de −3 a +2 EV. |
| Luz de ventanas, Ambiente, Relleno y Contraluz | Regulan la entrada de sol, la luz general y el contraste en los lados en sombra y los bordes de los objetos. |
| Luminarias | Multiplica la potencia de las cuatro áreas de techo de 0 a 3×. Con 0 puedes comparar la luz natural por separado. |
| Temperatura | Desplaza las cuatro temperaturas juntas entre los ajustes de 2700 y 6500 K. El valor inicial de 4700 K produce luces de 4250, 4650, 4950 y 5200 K. Mantienen su diferencia de 950 K entre extremos, ±475 K respecto al punto medio. |

En un paseo individual o una sala compartida, **L** abre un panel flotante. Los ajustes se aplican al instante en tu vista y dejan intactos el USD y la vista de la otra persona. Pulsa **L** o **Esc** para cerrar el panel. Al salir del paseo se descartan los cambios temporales. **Guardar como inicio** conserva la preferencia en este navegador para la próxima carga de la fábrica. **Restablecer** recupera los valores de la nave y borra la preferencia guardada.

Para reproducir el ajuste desde Copilot en el editor, usa `/light.studio {"preset":"plant","ceiling":1,"ceilingK":4700,"shadows":true}`. Desde un [cliente MCP](#cliente-mcp-externo), llama a `axis_run` con estos argumentos.

```json
{"command":"light.studio","params":"{\"preset\":\"plant\",\"ceiling\":1,\"ceilingK\":4700,\"shadows\":true}"}
```

## Render y rendimiento

| Objetivo | Opción |
| --- | --- |
| Editar en un equipo modesto | **Vista → Calidad del visor → Rendimiento** reduce la resolución y desactiva las sombras del visor. El [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) usa profundidad y sombreado sencillo. |
| Comparar el agua con y sin refracción | En WebGL 2 alterna **Refracción** en el panel de [agua](LEEME.md#refracci%C3%B3n-del-agua). El ajuste solo afecta al visor. |
| Ver reflejos durante la simulación | Pulsa **RT** o **Vista → Rayos en vivo · pantalla**. En WebGL 2 se trazan rayos sobre la profundidad visible para estimar reflejos y oclusión de contacto. La resolución se adapta y la barra inferior muestra FPS durante el movimiento. |
| Guardar lo que ves | **Vista → Captura PNG** descarga una imagen del visor. |
| Calcular una imagen fija | Pausa la reproducción, detén la simulación manual y abre **Vista → Render CPU o GPU**. Elige motor, anchura y calidad. Cierra el cálculo con la X o Esc. |

El modo RT pierde información de los objetos ocultos o fuera de cuadro. Es normal que algunos reflejos cambien en los bordes. El trazado progresivo GPU utiliza la geometría de la escena en un proceso de render independiente. Ambos modos usan las capacidades gráficas que expone el navegador. Easy Twin no accede directamente a los núcleos RT de una GPU RTX.

La resolución, el dispositivo, la carga de la escena y el navegador influyen en la fluidez. Si el visor pierde velocidad, desactiva **RT** y selecciona **Rendimiento** antes de continuar. El [estudio sobre RTX nativo](RTX.md) explica una posible integración mediante Omniverse Kit y WebRTC. Esta versión no incluye ese servicio de transmisión.

### Imagen fija por GPU

En la fábrica, el trazador progresivo usa materiales con transmisión. Para el agua de las botellas y la cuba se ha elegido un índice de refracción de 1,333. Para el PET y la ventana de policarbonato de la cuba se usa 1,54. El resultado depende del número de rebotes y de los materiales atravesados. La casilla **Refracción** del visor no afecta al trazador.

Empieza con **400 px y Vista previa**. El editor conserva una vista rápida mientras prepara la geometría. El trazador reparte el trabajo en zonas, envía resultados progresivos y se pausa al ocultar la pestaña. Puedes **Pausar** y **Continuar**. Al terminar compara **Ruido reducido** y **Original**. El PNG recoge la versión visible.

| Calidad GPU | Muestras por píxel | Rebotes | Límite de píxeles |
| --- | --- | --- | --- |
| Vista previa | 4 | 2 | 200 000 |
| Equilibrada | 12 | 3 | 520 000 |
| Final | 32 | 4 | 1 200 000 |

La anchura efectiva depende de la relación de aspecto y del límite de píxeles, con un máximo de 1280 px. La ruta GPU requiere WebGL 2 con texturas de coma flotante y un lienzo fuera de pantalla compatible. Si se supera el límite de 1,8 millones de triángulos visibles, oculta grupos o usa la CPU. El tiempo depende de la GPU, los materiales y la escena.

### Imagen fija por CPU

En la fábrica, los tres niveles de calidad del render CPU calculan refracción y absorción en el agua, el PET y la ventana de policarbonato de la cuba. **Borrador** sigue el rayo hasta cuatro superficies ópticas, **Normal** hasta seis y **Alta** hasta ocho. El cálculo aproxima las paredes finas y los reflejos del entorno. No reproduce las concentraciones de luz del fondo de la cuba. Es independiente del visor por CPU y de la casilla **Refracción**.

Prueba primero a 320 o 640 px. **Borrador** calcula sombras, **Normal** añade reflejos metálicos simples y **Alta** usa cuatro muestras por píxel. El render se ejecuta en segundo plano y permite guardar en PNG al llegar al 100 %. Calcula luz directa y una aproximación del entorno. El resultado puede diferir en iluminación indirecta, HDRI y materiales complejos. Las escenas densas requieren memoria y tiempo incluso en CPU.

Desde Copilot puedes alternar el modo interactivo con `/render.live {"enabled":true}`. Para una imagen fija usa `/render.start {"engine":"gpu","width":400,"quality":"draft"}`, consulta `/scene.info {}` y descarga con `/ui.action {"action":"savetrace"}`. Cierra con `/ui.action {"action":"exittrace"}`.

## Señales de planta

La [guía de señales](SENALES.md) detalla instalación, direcciones, tipos de dato y calidad. Los perfiles permiten **leer** el estado de equipos o del generador. Los cambios afectan a la simulación de la pestaña.

Para una prueba sin equipo, abre [el brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm). En **Señales → Banco de pruebas** elige `Robot.J1`, escribe `giroDemo` como variable, selecciona **Eje del robot** y el destino `/World/Articulaciones/Giro_base`. Pulsa **Asignar** y **Simular**. Comprueba la calidad en la tabla. El destino también puede ser una coordenada, una rotación, la visibilidad de un objeto, la intensidad de una luz o una variable para el flujo.

En Windows usa **Preparar conexiones.cmd** para instalar los controladores en `.telemetry` y abrir la app. Con Python 3.11 o 3.12 y las bibliotecas instaladas, ejecuta `python opcua_demo.py` en otra consola para iniciar el servidor sintético. Crea un perfil OPC UA con `opc.tcp://127.0.0.1:4862/Nova/`, pulsa **Conectar** y navega por **Objects → NovaCola → FANUC → J1**. La variación de este nodo se ha comprobado en el eje virtual del navegador. Cierra el servidor de ejemplo con Ctrl+C.

MQTT y Modbus TCP cuentan con pruebas frente a servicios locales de ejemplo. EtherNet/IP se orienta a tags de controladores Logix. EtherCAT se consulta a través de variables expuestas por un maestro TwinCAT con ADS. Ambos requieren validación con equipos físicos. El generador y WebSocket JSON seguro funcionan también desde la web.

Las asignaciones se recuerdan por nombre de escena en el navegador. **Guardar JSON** y **Cargar** permiten trasladar perfiles y asignaciones sin contraseñas. El archivo puede contener direcciones de red. Revísalo antes de compartirlo y verifica los destinos antes de conectar.

## Modelos FMI y FMU

Abre **Modelos FMI** en la barra superior. En **Ecuaciones**, elige [Depósito de llenado](https://untxen.github.io/one-shot-digital-twin/?model=tank) o [Motor de la cinta](https://untxen.github.io/one-shot-digital-twin/?model=motor). Pulsa **Paso** para avanzar un intervalo o **Probar** para iniciar una vista previa aislada. Selecciona la curva en **Monitor** y descarga las muestras con **CSV**.

- **Ecuaciones.** Crea entradas, parámetros, estados y salidas. En un estado se escribe la derivada por segundo y en una salida el valor calculado. El integrador Runge–Kutta de cuarto orden acepta hasta 48 variables y pasos de 0,0001 a 1 s. **Validar y aplicar** reinicia el modelo y guarda su definición en el navegador.
- **Enlaces 3D.** Una entrada puede leer una variable de **Señales**. Los estados y las salidas pueden mover un eje, transformar un objeto o cambiar su visibilidad o la intensidad de una luz. Ajusta ganancia y sesgo y pulsa **Simular en 3D**. El modelo vinculado espera a que la simulación física esté activa. Los enlaces se borran al cambiar de escena.
- **Interfaz FMI.** Abre una FMU o su archivo `modelDescription.xml` para examinar las variables de FMI 2.0 o 3.x. Las FMU externas se inspeccionan sin ejecutar DLL ni descompilar código. Las FMU creadas en Easy Twin incluyen las ecuaciones editables que utiliza el navegador.
- **Exportación.** **JSON** guarda la definición. **Exportar FMU** crea un paquete FMI 2.0 Co-Simulation con fuente C y sin binarios precompilados. La ejecución externa necesita un importador que compile el código o una compilación previa para la plataforma de destino.

La [guía de modelos](FMI.md) incluye descargas de ejemplo, una prueba de enlace con el brazo y la comprobación externa con FMPy. La [cuba del MiR](LEEME.md#agua-en-movimiento) utiliza su propio modelo de oleaje.

## Flujos y Structured Text

- En **Flujos**, pulsa **Línea 07** y **Ejecutar** o abre [el ciclo completo](https://untxen.github.io/one-shot-digital-twin/?program=line). Puedes avanzar un nodo cada vez. **Detener flujo** interrumpe el programa y detiene una simulación iniciada por él. Las ediciones ya efectuadas persisten.
- Para practicar el control por realimentación, abre **Archivo de flujo → Depósito · FMI y ST** o el [ejemplo de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit). Pulsa **Ejecutar** y luego **Modelos FMI**. En el monitor, elige `nivel`. El flujo avanza 20 veces el depósito en intervalos de 0,5 s y ajusta la válvula en función del umbral del 40 %. Consulta la [receta y los resultados](FMI.md#cerrar-el-lazo-de-control).
- Pulsa una caja, modifica sus parámetros y elige **Aplicar**. **Nodo** inserta una acción. Arrastra las cajas y conecta una salida con una entrada. Pulsa una flecha para quitar la unión. Desplaza el fondo y usa la rueda para acercar o alejar el grafo.
- El menú de archivo de flujo permite crear, importar, descargar o recuperar el programa anterior y el [ejemplo del brazo](examples/brazo.axisflow.json). El navegador conserva el último grafo en este origen. Descárgalo antes de sustituirlo.
- Cada programa de Axis Flow v1 contiene `version`, `name`, `start` y una lista `nodes`. Cada nodo tiene un `id` único, `command` y `params`. El campo `next` identifica el siguiente nodo. Su ausencia termina esa rama. `x` e `y` sitúan las cajas. `as` guarda el resultado. Usa `$variable.campo`, `$resultado.axes.0.value` o `$$` para un dólar literal.
- `flow.set` y `flow.add` gestionan variables. `flow.if` compara mediante `eq`, `ne`, `lt`, `le`, `gt` o `ge`. La primera salida toma `next` y la alternativa, `otherwise`. Para `flow.repeat` conecta el final del cuerpo al nodo de repetición y utiliza la segunda salida al cumplir `count`. `flow.wait` introduce una espera y `flow.monitor` observa impactos.
- `signal.read` proporciona `value`, `quality` y `stamp`. Antes de calcular una receta, comprueba la calidad. El nodo `flow.st` acepta entradas JSON, asignaciones y decisiones en un subconjunto de Structured Text. Consulta la [receta](examples/linea.st), la [parada](examples/parada.st) y la [referencia del intérprete](LINEA.md).

El lenguaje **Structured Text** de un nodo admite asignaciones `:=`, bloques `IF / THEN / ELSE / END_IF`, números, booleanos, comparaciones, operadores aritméticos y lógicos, `MOD`, `ABS`, `MIN`, `MAX` y `LIMIT`. Cada instrucción termina en punto y coma. Las repeticiones y temporizaciones se configuran con nodos del grafo. Cada bloque admite hasta 8 192 caracteres y 1 024 símbolos.

Un flujo admite hasta 150 nodos y 1000 pasos por ejecución. Las esperas y los movimientos individuales duran hasta 120 segundos. Los nodos ST se interpretan en el navegador y sirven para cálculos locales. El editor no ejecuta programas IEC completos, JavaScript arbitrario ni flujos anidados. Python se utiliza para los conectores industriales locales.

## Copilot y MCP

### Dictado local

Abre **Iniciar Axis.cmd** y entra en el [editor local](http://127.0.0.1:4173/) con Edge o Chrome. El dictado funciona en Windows con reconocimiento de voz en español de España (`es-ES`). Puedes usarlo también en el [paseo individual](PASEO.md#gu%C3%ADa-de-voz-con-copilot). La voz de una visita compartida se gestiona por separado en la [sala para dos](VISITAS.md).

1. Pulsa el icono del **micrófono** de Copilot en el editor, o pulsa **V** y luego **Hablar** en el paseo. Concede permiso cuando lo solicite el navegador. Cada toma requiere una pulsación.
2. Dicta una frase de hasta 30 segundos. La barra indica el nivel y el tiempo. Pulsa **Finalizar** o deja una pausa de unos 1,66 segundos tras hablar. El micrófono se cierra antes de la transcripción. Puedes pulsar **Cancelar** durante la espera.
3. El indicador **Revisa el texto** identifica el motor utilizado. Corrige el borrador y pulsa **Intro** o **Enviar**. **Mayús + Intro** añade un salto de línea. Si ya había texto, el dictado se añade al final.
4. Solo en el paseo puedes marcar **Enviar al terminar de hablar** antes de iniciar una toma. Si el campo ya contenía un borrador, tendrás que confirmar con **Intro** aunque la casilla esté marcada.

**Whisper opcional.** En Windows x64, abre **Preparar dictado.cmd** y confirma la descarga de unos 200 MB desde GitHub y Hugging Face. El instalador comprueba el SHA-256 del paquete, el modelo y los archivos de ejecución. Crea la carpeta `.speech` junto al editor y conserva intacta cualquier instalación previa. El modelo `small-q5_1` de Whisper se ejecuta en CPU con tres hilos. Si falta, falla o la verificación detecta archivos inesperados, el editor intenta usar el reconocedor en español de Windows.

**Privacidad.** El navegador entrega hasta 30 segundos de audio PCM mono de 16 bits a 16 kHz al servidor del editor en `127.0.0.1`. La transcripción se realiza en memoria en ese equipo. La aplicación mantiene el audio fuera del disco y de los servicios externos. Al enviar una consulta de IA, manual o automáticamente, el texto y los datos de escena pertinentes llegan al servicio configurado en Codex.

Si el micrófono está bloqueado, revisa los permisos de Windows y del sitio `127.0.0.1`. Si has actualizado la aplicación, reinicia **Iniciar Axis.cmd** y recarga el editor. Siempre puedes escribir la pregunta.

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
| `factory.*` | Abrir la fábrica, elegir cámaras, caminar por la nave, observar procesos, configurar la cortina y ejecutar los ciclos CNC, de palés y de impacto. |
| `model.*` | [Configurar ecuaciones](FMI.md#comandos-de-copilot-y-mcp), enlazar señales y objetos, avanzar, consultar la interfaz FMI o descargar JSON, CSV y FMU. |
| `object.*`, `mesh.*` y `ui.*` | Seleccionar, crear, duplicar, transformar, editar materiales o geometría, manejar el árbol y ejecutar acciones de edición. |
| `body.*`, `joint.*`, `simulation.*` y `robot.*` | Definir cuerpos, motores y juntas, configurar gravedad, iniciar o parar la prueba, mover ejes, resolver la posición del efector y guardar una pose. |
| `camera.*`, `timeline.*`, `light.*` y `render.*` | Encuadrar, animar, iluminar y generar imágenes. |
| `catalog.*` y `signal.*` | Navegar por familias, buscar, añadir modelos y consultar o mapear variables de perfiles existentes. |
| `workflow.*` y `flow.*` | Cargar, leer y ejecutar programas. Las condiciones, las declaraciones ST y los bucles se evalúan dentro del grafo. |

### IA con Codex

En la aplicación local abre **Copilot → Conectar**. El servicio inicia `codex app-server`, utiliza la sesión de Codex del PC y consulta los modelos y niveles de razonamiento disponibles. La inferencia puede realizarse en el servicio remoto configurado en Codex. Los mensajes y los datos de escena consultados por el modelo se envían a ese servicio. Evita incluir secretos. El icono de conversación nueva reinicia el diálogo.

Prueba a pedir «Inspecciona las luces de la escena. Añade un foco cálido apuntando a la zona de paletizado y conserva el resto de las luces» o «Crea un flujo que repita tres veces un movimiento del eje 2 entre 5 y 20 grados y luego aplique la última pose».

En la pantalla de bienvenida de Copilot, **Crear modelo FMI** rellena el campo de texto con una petición editable. Propone un depósito de 200 litros con 20 litros iniciales, una entrada de 3 L/s y una salida proporcional al volumen con coeficiente 0,02 por segundo. Pulsa **Intro** para pedir a Codex una simulación de 60 segundos y una gráfica del nivel en porcentaje. Puedes modificar los valores antes del envío o usar directamente el [editor de modelos](FMI.md).

El servidor admite vincular una copia web del mismo equipo si se establece `AXIS_SITE_ORIGIN` con un origen HTTPS exacto de confianza antes del arranque. La distribución pública deja esa vinculación desactivada. El código de la consola local es de un solo uso, caduca en diez minutos y admite hasta cinco intentos. El navegador puede bloquear la comunicación entre la web y el servidor local. En ese caso abre la aplicación local y carga allí el proyecto.

### Cliente MCP externo

El Copilot integrado usa el servidor MCP interno. Para conectar otro cliente, abre los ajustes de Copilot en la copia local y pulsa **Activar acceso externo**. Configura transporte HTTP MCP en `http://127.0.0.1:4173/mcp` con autenticación Bearer. Guarda la clave temporal en el almacén de credenciales del cliente. Da acceso de edición a esa pestaña mientras permanezca conectada. Pulsa **Revocar acceso externo** para retirarla.

| Herramienta | Argumentos de ejemplo |
| --- | --- |
| `axis_inspect` | `{}` devuelve selección, luces, estado del robot y de la simulación. |
| `axis_commands` | `{"prefix":"light"}` consulta la familia de iluminación. `{}` solicita todas las operaciones. |
| `axis_run` | `{"command":"object.create","params":"{\"type\":\"cube\",\"name\":\"Caja\"}"}` ejecuta una acción. El campo `params` contiene un objeto JSON serializado como texto. |

Con la fábrica abierta, prueba estas llamadas a `axis_run` de una en una. La primera aplica tejido a la cortina e inicia la reproducción. La segunda mide su respuesta. La tercera sigue el giro de la cuba en primer plano a un cuarto de velocidad y activa la refracción en WebGL 2.

```json
{"command":"factory.curtain","params":"{\"material\":\"fabric\",\"play\":true}"}
```

```json
{"command":"factory.curtain","params":"{}"}
```

```json
{"command":"factory.process","params":"{\"type\":\"tank\",\"play\":true,\"detail\":true,\"refraction\":true,\"slow\":true}"}
```

Un cliente puede invocar `initialize`, `notifications/initialized`, `tools/list` y `tools/call`. Los navegadores compatibles con WebMCP también ven las tres herramientas directamente en la página. Los selectores de archivo, la autorización de conexiones, la emisión de claves y las confirmaciones de reemplazo siguen bajo control del usuario. La interfaz de comandos no acepta rutas arbitrarias del equipo.

## Compatibilidad

- **USD e Isaac Sim.** Verifica unidades, eje vertical, composición, texturas, variantes, límites de motores y avisos en el simulador de destino. Las redes complejas, instancias y animaciones pueden representarse de forma distinta. El navegador no ejecuta Kit, servicios Nucleus, scripts incrustados ni redes MDL.
- **Cinemática.** La cadena automática usa juntas fijas, revolutas y prismáticas existentes. El solucionador busca una posición. La orientación final, los recorridos libres de colisiones, los mecanismos cerrados y los acoplamientos específicos de fabricante pueden exigir herramientas externas. Las juntas esféricas se simulan en el modo libre.
- **Física.** Rapier utiliza colisionadores aproximados y un suelo opcional para la vista previa. Los brazos controlados se mueven cinemáticamente. La dinámica puede diferir de PhysX o Newton. La parada del flujo es una demostración virtual sin función de seguridad industrial.
- **Memoria y catálogo.** La descarga directa admite paquetes públicos de hasta 640 MiB y menos de 1000 entradas. Para proyectos mayores abre una carpeta local. El lector limita la expansión de USDZ a 1 GiB. Las escenas densas pueden superar la memoria de WebAssembly. Las categorías y la disponibilidad de los modelos dependen del servicio de NVIDIA.

## Desarrollo y pruebas

El código fuente está en `src` y las dependencias se fijan en `pnpm-lock.yaml`. Para reconstruir y ejecutar las 40 pruebas de `pnpm test` desde la raíz del proyecto usa los comandos siguientes.

```sh
pnpm install --frozen-lockfile
node build.mjs
pnpm test
```

La tabla incluye además comprobaciones que se ejecutan por separado, entre ellas la integración con una sala local mediante `--room`, la reapertura del USDZ y las consultas a servicios externos.

| Prueba | Cobertura |
| --- | --- |
| `node teststudio.mjs` y `node testmesh.mjs` | Nodos, validación, UsdLux, capas, render CPU, creación, extrusión, movimiento de vértices y exportación USD. |
| `node testfactory.mjs` y `node testline.mjs` | Modelos y ejes de la fábrica, transferencia de cajas, colisiones del MiR y ramas de parada y continuidad del programa. |
| `node testavatar.mjs --room` | Marcha y saludo de los avatares, colisiones y sincronización de dos clientes con una sala local. |
| `node testvoice.mjs --room` | Voz 3D con muestras sintéticas entre dos clientes locales, sin micrófono real. |
| `node testgallery.mjs` | Imágenes del README, tarjetas interactivas y comandos de los modelos. |
| `node testvisit.mjs` | Sala de visitas local, plazas, reloj, saludos, chat, reconexión, caducidad y separación respecto al editor. La prueba usa solo el equipo local. |
| `node testwalk.mjs` | Recorrido en primera persona, siete zonas de destino, movimientos y obstáculos fijos y móviles. |
| `node testwalkpilot.mjs` | Dictado y lectura simulados, alternativa escrita, selección de modelo, aislamiento de la consulta y cierre sin acceder al micrófono. |
| `node testdictation.mjs` | Origen local, duración y formato del audio, cancelación, exclusión de solicitudes simultáneas y rechazo de un ZIP alterado. En Windows, añade `--speech` para probar el reconocedor de español o `--whisper` con el modelo instalado. Ambas integraciones usan la voz sintética Helena en memoria, con el micrófono y los altavoces apagados. |
| `node testshipping.mjs` | Referencias Code 128 C, continuidad entre tramos, lectura de las barras y masas de los 36 bultos de impacto. |
| `node testmaterials.mjs` | Materiales y texturas de la fábrica. |
| `node testpallets.mjs` | Retirada y reposición en ambos puestos, trayectorias, reservas, horquillas y encuadre del G2. |
| `node testrollers.mjs` | Giro de los 87 rodillos del A05, velocidad de contacto y parada de las zonas inactivas. |
| `node testmodel.mjs` | Ecuaciones del depósito y el motor, integración, enlaces 3D, calidad de señales y control de nivel con ST. |
| `node testfmu.mjs` | Exportación de fuentes FMI 2.0, recuperación de ecuaciones, unidades e inspección de interfaces de FMI 3.x. |
| `node testbottling.mjs` y `node testsupply.mjs` | Paso de los lotes, llenado, registro de tapones y etiquetas, transferencias de los dos alimentadores y separación de los vehículos. |
| `node testcnc.mjs` y `node testcncarm.mjs` | Posición de la herramienta, secuencia de puertas y mordaza, pasadas, retirada y entrega del bloque por el cobot. |
| `node testcables.mjs` | Anclajes, inercia, reposo y seguimiento de los ejes de FANUC y Syncro10. |
| `node testcurtain.mjs` | Contacto con el vehículo en los dos sentidos, recuperación de las tiras y preajustes de material. |
| `node testwater.mjs` | Llenado, inclinación amortiguada, contención y exportación del agua en el modelo simplificado. |
| `node testcpuwater.mjs` | Desviación del rayo según la ley de Snell en tres calidades, absorción por color y transmisión a través de PET y policarbonato. |
| `node testoptics.mjs` | Índice de refracción de la cuba, copia compartida del fondo, interruptor, descarte a distancia, cambio de resolución y liberación de la textura con un renderizador de prueba. Verifica el resultado visual en WebGL 2. |
| `node testfoam.mjs` | Formación y disipación de espuma, ascenso de burbujas, contención y continuidad entre muestras USD. |
| `node testspray.mjs` | Gotas dentro de la cuba y conservación de los 62 L al sumar el volumen en vuelo y el agua restante. |
| `node testwaves.mjs` | Conservación de volumen, reflexión de las ondas, amortiguación y reacción al recorrido del MiR. |
| `node testpouring.mjs` | Chorros, gotas, rebotes y burbujas bajo los tres cabezales de dosificación. |
| `node --disable-wasm-trap-handler testdeform.mjs` | Reapertura de pistas de líquido, interpolación y detección de topología variable. |
| `node testpacking.mjs` | Ocho cajas de seis PET, separación de cajas, plegado en dos fases y recuento del acumulador. |
| `node teststrap.mjs` | Recorrido de las dos bandas, prensado, tensado y corte de la flejadora. |
| `node testwalls.mjs` | Tres muros de distinta masa, posiciones de los bultos, recuento de caídas y repetición con diferentes intervalos de actualización. |
| `node testtrace.mjs` | Preparación de buffers GPU, límites de resolución y filtro de ruido. La calidad final y el rendimiento requieren prueba gráfica en el navegador. |
| `node testlive.mjs` | Resolución adaptativa, medición de fotogramas y activación del modo RT del visor. |
| `node testbridge.mjs` | Servicio MCP temporal sin llamar al modelo. |
| `node --disable-wasm-trap-handler testusd.mjs` | Reapertura de la planta USDZ con OpenUSD WASM, cinco brazos, 30 ejes, diez conducciones, nueve tiras y 21 mallas animadas de líquido. |
| `node testcategories.mjs` | Clasificación del catálogo con datos de prueba. Añade `--live` para consultar el servicio de NVIDIA. |
| `node testcatalog.mjs "industrial robot arm"` y `node testintegration.mjs` | Búsqueda e importación con conexión a internet. Los resultados cambian según el catálogo. |
| `python testsignals.py` | Lectura OPC UA, MQTT y Modbus TCP con servicios de prueba en el equipo tras instalar `requirements.txt`. |

`node verify.mjs` regenera el brazo en [examples](examples/). Consulta las [licencias de las bibliotecas](dist/credits.txt) y los [créditos, adaptaciones y fuentes de la fábrica](src/simready.txt).
