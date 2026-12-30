# One Shot Digital Twin

**Easy Twin** es un editor 3D de OpenUSD para el navegador. Abre una fábrica en marcha, mueve los ejes de un robot y programa la línea con cajas y flechas. Puedes empezar sin instalar nada ni crear una cuenta.

[![Abrir Easy Twin](assets/branding/open-easy-twin.svg)](https://untxen.github.io/one-shot-digital-twin/)

### Crea una simulación pieza a pieza

[Empieza con una escena vacía](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=es) · [Ábrela en inglés](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en) · [Añade objetos a Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0) · [Guía paso a paso](docs/LEEME.md#crear-una-simulación-desde-cero)

Pulsa **+ Añadir** en el árbol de escena o haz clic derecho sobre un grupo. **Pelota** añade una sola esfera deformable. Cambia la altura en **Transformación → Posición → Z** y pulsa **Simular física**. Con **Detener** puedes volver a editar la posición inicial.

| Añadir un objeto | Editar la pelota en Nova Cola |
|---|---|
| [![Objetos disponibles al crear una escena](examples/author-empty.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=empty) | [![Pelota suelta en la planta con sus propiedades físicas](examples/author-factory.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0) |

En **Propiedades → Física → Comportamiento** elige **Rígido**, **Blando**, **Agua**, **Humo** o **Partículas**. Para unir dos piezas, selecciona la primera y pulsa **Ctrl + clic** o **⌘ + clic** en la segunda. **Crear articulación** rellena A y B y permite elegir entre fija, revoluta, prismática y esférica.

| Seleccionar dos piezas | Definir el anclaje y los límites |
|---|---|
| ![Selección múltiple con acciones para el par](examples/author-pair.jpg) | ![Configuración manual de una articulación](examples/author-joint.jpg) |

Selecciona el robot y abre **Flujo del robot**. Usa **Nuevo flujo vacío** o parte de **Abrir flujo con IA**. **Vincular** guarda la plantilla en ese robot. Al editar, los cambios se vinculan automáticamente. Pulsa **Paso** para revisar cada resultado y **Guardar** para descargar la escena con el programa.

[![Brazo articulado con un programa de inspección, cámara y análisis de imagen](examples/author-arm.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=empty)

En el [impacto de los tres MiR a cámara lenta](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=all&slow=1) las **36 cajas** se deforman al recibir golpes. Compara la compresión máxima y las caídas por muro. Pulsa sobre un muro para verlo de cerca y usa la flecha circular para repetir desde cero.

[![Comparación de la deformación de las cajas de 1, 5 y 35 kg en el impacto](examples/author-impact.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=all&slow=1)

### [R03 · Physical AI en la Línea 07](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0)

Abre R03 desde el enlace de arriba. En la barra inferior pulsa **Conectar GPU**. Si el navegador o Windows piden permiso, acepta únicamente la conexión de Easy Twin para R03 que acabas de solicitar. Pulsa **Ejecutar**. La primera vez en Windows, [prepara el motor y registra el conector](tools/physical-ai/README.md). En el uso diario puedes trabajar desde GitHub Pages sin abrir una consola ni el editor local.

El FANUC de la escena principal fotografía la caja de CV-03. Cosmos Reason2 2B la localiza, la profundidad simulada permite medir el giro y cuRobo calcula la trayectoria de los seis ejes. Ambos se ejecutan en tu GPU NVIDIA sin iniciar sesión ni gastar créditos de Codex. Prueba con **+18°** o **−18°**. La línea amarilla muestra el plan y la turquesa, el recorrido de la herramienta.

[![Plan de recogida de la caja girada en R03](examples/r03-local.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0)

Abre **Línea 07** para editar el flujo, **Robot** para avanzar paso a paso o **Supervisión** para ver la cámara sobre la escena. Tras el depósito, **Reanudar línea** devuelve el control a la fábrica.

**En tu propia escena**, elige **Añadir → FANUC · AI**. Easy Twin busca espacio cerca del centro de la vista e inserta la estación con cámara, cinta, caja y palé. [Prueba la estación junto al brazo de ejemplo](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0). Selecciona la estación y abre **Física → Physical AI → Flujo** para ajustar el programa. El planificador trabaja con los obstáculos previstos en la estación. Solo simulación.

En **Flujo**, pulsa **Ejecutar un paso** para ver la foto que tomó la cámara. Avanza al análisis y verás la instrucción enviada, el modelo, la respuesta y el tiempo empleado. Puedes volver a la foto con la flecha izquierda sin ejecutar de nuevo el robot.

[![Resultado del nodo de visión de Cosmos en un FANUC añadido desde el editor](examples/r03-analisis.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0)

Built on NVIDIA Cosmos.

### [Physical AI · Cámara y robot](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla)

En **Añadir → Panda**, elige **Mezcla de 50 piezas** y pulsa **Añadir Panda**. El robot y el flujo se abren dentro del editor. En [Mezcla 50](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla), la cámara de muñeca fotografía las piezas. El objetivo inicial es recoger el marco azul más cercano al centro de la imagen.

[![Imagen de la cámara, prompt y detección del marco azul en el editor](examples/physical-ai.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla)

Pulsa **Ejecutar un paso** hasta llegar a **Panda · Calcular movimiento**. Revisa la trayectoria y el giro de la pinza antes de recoger la pieza. En **Resultados**, las flechas permiten comparar la imagen con la respuesta. También puedes pulsar el ojo de cualquier nodo completado. Con el Panda seleccionado, prueba **Mezclar piezas** en **Propiedades** y repite el flujo.

| [**Por color**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=color) | [**Por forma**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas) |
| --- | --- |
| [![El Panda identifica los cubos azules en la foto](examples/physical-ai-color.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=color) | [![El visor traza la trayectoria hasta un anillo entre veinte piezas del mismo color](examples/physical-ai-formas.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas) |
| Localiza los dos cubos azules entre cinco y recoge el de la izquierda. | Identifica anillos entre veinte piezas del mismo color o cambia la instrucción para buscar cruces. |

**Panda** empieza con análisis de píxeles en el navegador, sin cuenta. Si quieres usar tu Codex, cambia `engine` a `codex` en **Panda · Analizar con IA**, aplica el cambio y pulsa **Conectar Codex**. La foto y la instrucción se envían a Codex con tu cuenta. [Configura el conector de Windows una vez](docs/CODEX-WEB.md).

**Para analizar cualquier vista**, abre **Flujos → … → Cámara y visión**. Elige Cosmos en tu GPU o Codex en el nodo de análisis. El ojo del nodo muestra la instrucción, la respuesta con Markdown, el modelo y los milisegundos de análisis. La [guía del editor](docs/LEEME.md#cámara-y-visión) explica cómo usar la respuesta en otro paso.

[Vídeo de la prueba con Codex](examples/physical-ai-mixed-50.mp4) · [Guía de Physical AI en inglés](docs/PHYSICAL-AI.md) · [Open in English](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en)

### [Catálogo de herramientas del robot](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog)

Selecciona el robot y pulsa **Propiedades → Herramienta del robot → Cambiar**. Al abrir el catálogo, el editor consulta **SimReady Central**. Si aparece una pinza nueva, puedes buscarla por nombre o filtrar por publicador y pulsar **Montar herramienta**. El botón de actualizar repite la búsqueda sin salir de la escena. El proyecto conserva la revisión elegida.

[![Catálogo de efectores de SimReady Central con la Robotiq 2F-140 seleccionada](examples/herramientas-robot.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog)

El visor abre el **USD original a tamaño real**. La ficha enlaza la fuente y el paquete. El montaje y el agarre tienen requisitos distintos. Puedes colocar una herramienta nueva en la brida y orientar su punta. Para recoger piezas, el Panda comprueba que dispone de un controlador compatible, apertura suficiente y contacto con la pieza.

**Prueba el reconocimiento automático.** Abre el [Panda con Franka Hand](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&detail=1&tool=simready:auto:0:frankarobotics/simready-assets/89b84c2e10b49f2ed5b056e08164ece2cfe0fb94/franka_hand/simready_usd/franka_hand.usda) y pulsa **Ejecutar**. El editor descarga la pinza del publicador, detecta las dos correderas opuestas en el USD y comprueba su recorrido. También puedes buscar **OnRobot 2FG7** en la bandeja de formas. En la bandeja de mezcla, esa pinza no llega a cerrar sobre piezas de 17 mm.

[![Franka Hand reconocida por sus articulaciones y recogiendo un marco en el Panda](examples/franka-hand.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&detail=1&tool=simready:auto:0:frankarobotics/simready-assets/89b84c2e10b49f2ed5b056e08164ece2cfe0fb94/franka_hand/simready_usd/franka_hand.usda)

| [**Robotiq 2F-85 · Recogida**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=2f-85&detail=1) | [**OnRobot RG2 · Montaje desde SimReady Central**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog) |
| --- | --- |
| [![Panda con una Robotiq 2F-85 levantando un marco](examples/robotiq-2f-85.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=2f-85&detail=1) | [![OnRobot RG2 descargada del catálogo y montada en la muñeca del Panda](examples/onrobot-rg2.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog) |

| [**Pinza flexible**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&tool=flex&detail=1) | [**Robotiq Hand-E**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=hand-e&detail=1) |
| --- | --- |
| [![Dedos flexibles cerrados sobre un anillo](examples/pinza-flexible.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&tool=flex&detail=1) | [![Hand-E de NVIDIA SimReady levantando un marco](examples/robotiq-hand-e.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=hand-e&detail=1) |
| Los dedos de la pinza de Easy Twin se ajustan al contorno al cerrar. | El [paquete original de NVIDIA](assets/nvidia/NOTICE.md#efectores-finales-de-simready-central) tiene una apertura de 50 mm. Para los cubos de 54 mm, elige una 2F. |

Pulsa **Ejecutar** y usa **Seguir la pinza** para alternar entre el conjunto y un primer plano. El Panda también admite la pinza paralela y la ventosa doble. En R03 puedes alternar entre cuatro y seis ventosas. Para automatizar un cambio del Panda, inserta **Panda · Cambiar herramienta** antes de la foto. Consulta los [límites de la simulación](docs/LEEME.md#herramientas-del-robot).

### [Cuerpos blandos](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball)

| [**Apilado de cajas**](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=stack) | [**Amortiguadores**](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=isolation) |
| --- | --- |
| [![Deformación de la caja inferior con dos curvas de carga](examples/apilado-cajas.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=stack) | [![Motor con cuatro apoyos y dos curvas de vibración](examples/amortiguadores.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=isolation) |
| Pulsa **Apilar**. Compara tres y cuatro cajas de 10 kg y mide la deformación permanente de la inferior. | Pulsa **Arrancar**. A 630 r/min, fija la curva y pasa de 80 a 20 kN/m por apoyo. La animación amplía el desplazamiento ×20. |

En una instalación abierta, usa **Añadir → Ensayos completos → Apilado de cajas** o **Amortiguadores**. Pulsa **Fijar curva** antes de modificar parámetros. Los resultados se pueden exportar como CSV o consultar desde **Flujos → … → Ensayo de cuerpos blandos**.

Prueba la [pelota deformable](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball) o el [tope de goma](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=bumper). Para incorporar estos ensayos a una escena abierta, usa **Añadir → Ensayos completos**. En **Física → Cuerpos blandos**, ajusta la altura y la masa en caída, la rigidez y la amortiguación. Pulsa **Soltar** y activa **Deformación**.

[![Ensayo de impacto con el cuerpo deformable y la gráfica en el editor](examples/cuerpos-blandos.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball)

Pulsa **Fijar curva**, cambia de material y compara la compresión, la fuerza de contacto o la energía disipada. Puedes recorrer los tres segundos del ensayo, exportar los datos en CSV y [programar la prueba en Flujos](docs/LEEME.md#cuerpos-blandos). Es un modelo de impacto axial sobre un plano local con parámetros orientativos.

Al volver a abrir el USD, Easy Twin reconstruye los cuerpos blandos y las estaciones de robots a partir de marcadores y ajustes. Otros visores USD necesitan conocer esos atributos para reconstruirlos.

### Explorar el editor

[**Guía rápida**](https://untxen.github.io/one-shot-digital-twin/?guide=1) · [Galería](https://untxen.github.io/one-shot-digital-twin/?gallery=1) · [Caminar](https://untxen.github.io/one-shot-digital-twin/?walk=1) · [Recorrido por la línea](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) · [Modo CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) · [Descargar la aplicación actual en ZIP](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip) · [Fábrica en USDZ](examples/Nova_Cola_07.usdz) · [Guía de uso](docs/LEEME.md)

El ZIP incluye el estado de la rama `main` en el momento de la descarga. La versión histórica **v1.0.0** conserva la primera publicación. Para probar las funciones de esta guía, abre la web o descarga el ZIP actual.

La primera vez que abras Easy Twin, la **Guía rápida** te mostrará las herramientas del editor en 18 pasos. Puedes saltar a un tema o repetirla desde **Ayuda → Guía rápida**.

En la barra superior, pulsa **Demos** junto a **Fábrica** y busca por nombre o tema, por ejemplo `cúpulas R02`. La categoría **Seguridad** reúne el análisis, la localización de hallazgos y las cúpulas de alcance. Con **Análisis de seguridad**, junto a **Flujos**, puedes [localizar un hallazgo en el paletizador](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2) y descargar un informe preliminar.

[![Editor Easy Twin con la línea de embotellado Nova Cola, el árbol de escena y el panel de propiedades](examples/planta.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1)

[Agua y cortina](#agua-y-cortina) · [Fábrica](#f%C3%A1brica-nova-cola) · [Editor 3D](#editor-3d) · [Alcance](#alcance-de-los-robots) · [Operarios](#personas-en-la-f%C3%A1brica) · [Copilot](#se%C3%B1ales-copilot-y-mcp) · [EPLAN](#cableado-el%C3%A9ctrico) · [Seguridad](#revisi%C3%B3n-de-seguridad) · [Modelos FMI](#modelos-fmi) · [Programación y señales](#programaci%C3%B3n-y-se%C3%B1ales) · [Instalación](#qu%C3%A9-necesitas) · [Mapa del repositorio](#mapa-del-repositorio)

## Agua y cortina

### 62 litros de agua en un robot móvil

[![El MiR frena y el agua se desplaza dentro de la cuba de 62 L](examples/tanque-mir.gif)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank)

[Abre el giro del MiR a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1). Pausa con **Espacio** y alterna **Refracción** en el panel. Para reproducir las dos capturas con la misma cámara, escribe `87` en el campo de fotograma. Fíjate en las líneas del fondo vistas a través del agua.

| [Refracción desactivada](examples/agua-base.jpg) | [Refracción activada](examples/agua-refraccion.jpg) |
| --- | --- |
| ![Cuba en el giro con el fondo sin desviar](examples/agua-base.jpg) | ![La misma ola con el fondo desviado por la superficie del agua](examples/agua-refraccion.jpg) |

Al acelerar, girar y frenar, el agua forma olas que rebotan en la pared. Compara la superficie con la marca naranja de 62 L en la escala de la cuba. El termómetro con capilar marca **20 °C** como referencia fija. La demostración mantiene el volumen constante y no simula cambios de temperatura ni el vaciado por la válvula inferior.

**Detalle** acerca la cámara a las crestas, la espuma, las gotas y las burbujas. **MiR** recupera el plano del vehículo. La [refracción del visor](docs/LEEME.md#refracci%C3%B3n-del-agua) requiere WebGL 2 y funciona con **RT** apagado.

### Agua en las botellas PET

[Abre la llenadora a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1). Pausa en el fotograma 24 y alterna **Refracción**. Observa el fondo a través de la parte llena del envase y busca las burbujas bajo cada boquilla.

[![Tres envases de PET en la llenadora con ondas, burbujas y refracción del agua](examples/llenado-optica.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1)

### Paso por una cortina de tiras

[Observa el contacto a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain&slow=1). El chasis y la carga apartan las tiras de PVC. El panel cuenta las tiras en contacto y mide el desvío máximo.

| [Antes del contacto · fotograma 79](examples/cortina-antes.jpg) | [Cinco tiras en contacto · fotograma 94](examples/cortina.jpg) |
| --- | --- |
| ![El MiR se acerca a las nueve tiras sin tocarlas](examples/cortina-antes.jpg) | ![Cinco tiras se apartan al paso de la carga con un desvío máximo de 49,8 cm](examples/cortina.jpg) |

En la segunda captura el desvío máximo es de **49,8 cm**. Pulsa **Material…**, cambia a **Tejido** y elige **Aplicar y probar** para comparar la recuperación.

<details>
<summary><strong>Comparar materiales y automatizar la prueba</strong></summary>

| [Paso del MiR por PVC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain) | [Ajustes de PVC y tejido](docs/LEEME.md#cortina-de-tiras) |
| --- | --- |
| ![Tiras flexibles alrededor de la carga del vehículo](examples/PVC.png) | ![Parámetros de material y respuesta de la cortina](examples/tela.jpg) |

Desde **Física → Material de la cortina…** puedes cambiar espesor, rigidez, elasticidad, amortiguación, opacidad y color. Este modelo está preparado para la cortina de la fábrica. Las tiras reaccionan al vehículo, que mantiene su trayectoria programada.

Prueba `/factory.curtain {"material":"fabric","play":true}` en **Copilot**. El [flujo de la cortina](docs/LINEA.md#ensayo-de-la-cortina) mide el desvío y lo convierte a centímetros.

</details>

## Fábrica Nova Cola

En cada ciclo de **50 segundos simulados**, cuatro FANUC M-710iC/50E y un cobot Addverb Syncro10 coordinan 30 ejes articulados. Tres MiR 100 recorren la planta. Las rutas de producción están programadas y Rapier calcula los contactos de los bultos sueltos.

[Recorre la línea en marcha](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) o elige entre **43 cámaras** al pie del visor. Arrastra el fondo para girar la cámara. La [galería web](https://untxen.github.io/one-shot-digital-twin/?gallery=1) reúne 68 demos. Esta página incluye 103 capturas y un GIF con enlaces a las vistas y sus guías.

La fábrica arranca a **0,45×**. Abre el menú de **fps** en la línea de tiempo para elegir 0,25×, 0,45×, 1× o 2×. En los paneles de proceso, **¼×** reduce a la cuarta parte el ritmo elegido. **Impacto** tiene su propio control de velocidad.

El contador **FPS** junto a **WebGL** o **CPU** mide los fotogramas que dibuja el visor por segundo. En reposo muestra un guion. La frecuencia de la línea de tiempo se ajusta por separado.

**Simular en Nova Cola** pone la línea en marcha con la física de Rapier. Para intervenir en un robot, pulsa **Control de ejes**. El ciclo se pausa en el fotograma actual y puedes mover las articulaciones o usar la cinemática inversa. **Reanudar línea** recupera la trayectoria programada en ese fotograma. **Detener** termina la simulación. Consulta los [controles y comandos](docs/LEEME.md#simular-en-nova-cola).

| [Arrancar la fábrica con Simular](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0) | [Mover un robot y reanudar la línea](docs/LEEME.md#simular-en-nova-cola) |
| --- | --- |
| ![Línea de embotellado en simulación con el botón Control de ejes](examples/simular.jpg) | ![Controles del robot en la fábrica y opción Reanudar línea](examples/control-ejes.jpg) |

**Grabar el visor 3D.** Abre [el panel de grabación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&record=1) o pulsa **Grabar** junto a **Simular**. Elige un formato disponible y 24, 30 o 60 FPS. Pulsa **Iniciar grabación** y pon la línea en marcha cuando quieras. Se guarda solo el vídeo del lienzo 3D, sin audio ni paneles del editor.

[![Panel de grabación de vídeo del visor 3D con selección de formato y fotogramas por segundo](examples/grabar.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&record=1)

[Ver el vídeo grabado en Easy Twin](examples/Nova-Cola-recorrido.mp4) · MP4 de 24 segundos a 1600 × 806 píxeles. El recorrido pasa por la llenadora, la cuba móvil, el CNC y el paletizador.

Usa **Pausar grabación** y **Continuar grabación** para omitir un tramo. **Finalizar y descargar** guarda el vídeo en MP4 o WebM según el navegador. Para revisarlo, pulsa **Grabar → Ver último vídeo**. También puedes [controlar la grabación desde Copilot o MCP](docs/LEEME.md#visor-y-animaci%C3%B3n).

| [Caminar en primera persona](https://untxen.github.io/one-shot-digital-twin/?walk=1) | [Invitar a otra persona](https://untxen.github.io/one-shot-digital-twin/?share=1) |
| --- | --- |
| ![Vista desde la pasarela peatonal en el interior de la nave](examples/paseo.jpg) | ![Visita compartida en primera persona por la fábrica](examples/visita.jpg) |

**Caminar y mirar.** Haz clic izquierdo en el visor o pulsa **Capturar ratón** para mirar sin arrastrar. **W** avanza en la dirección horizontal de la mirada, **S** retrocede y **A** y **D** te desplazan de lado. Mantén **Mayús** para correr y pulsa **M** para ver el plano. Ajusta la sensibilidad de **0,25×** a **3×** con los botones **−** y **+** o con la rueda durante la captura. Si el navegador bloquea la captura, acerca el cursor al borde para girar. El giro se detiene al volver al interior o perder el foco. También puedes arrastrar con el ratón o el dedo.

**Usar los botones mientras caminas.** Haz otro clic en la escena o pulsa **Tab** para recuperar el cursor. También sirven **Esc** y el clic derecho. La barra inferior ofrece **V · Copilot** en el [paseo individual](docs/PASEO.md), **T · Chat** en la sala y **L · Luces** en ambos. Esos atajos liberan el ratón al abrir cada panel. Haz clic en la escena para volver a mirar. Con los paneles cerrados y el cursor libre, **Esc** o **Salir** termina el recorrido.

Usa **Pantalla completa** para ampliar la vista. En el paseo individual puedes saltar entre siete zonas y detener la línea con **Espacio**.

**[Visita compartida](docs/VISITAS.md).** En la barra inferior de la fábrica, junto a **Caminar**, pulsa **Compartir → Crear visita**. Mantén abierta la pestaña del anfitrión, elige **Copiar invitación** y envía el enlace en privado. La otra persona entra desde su navegador. Podéis recorrer juntos la misma fábrica en marcha, en modo de solo lectura y sin instalar nada si la red permite WebRTC.

Pulsa el lápiz junto a tu nombre, elige **Robot**, **Hombre** o **Mujer** y guarda tu perfil. Los avatares humanos admiten alturas de **1,40 a 2,15 m**. El otro visitante verá tu nombre sobre el avatar. Pulsa **H** para saludar y **T** para abrir el chat. Envía con **Intro** y vuelve al paseo con **Esc**. La conversación es temporal. Podéis activar la voz 3D para oíros según la posición y la distancia. El micrófono empieza apagado y requiere permiso.

[![Dos visitantes usan el chat de texto en la misma sala de Nova Cola](examples/chat-paseo.jpg)](docs/VISITAS.md#escribir-en-el-chat)

### Preguntar a Copilot durante el paseo

| [Guía de voz · acceso al editor local](https://untxen.github.io/one-shot-digital-twin/?walk=1&guide=1) | [Máquinas centrales · de la tubería a las boquillas](https://untxen.github.io/one-shot-digital-twin/?machines=1) |
| --- | --- |
| ![Panel de Copilot para preguntar por la fábrica durante el paseo](examples/guia-voz.jpg) | ![Estaciones centrales con resguardos, sensores y conducciones de la llenadora](examples/estaciones.jpg) |

En el [paseo individual del editor local](docs/PASEO.md#gu%C3%ADa-de-voz-con-copilot), mira una máquina, pulsa **V**, elige **Codex** o **Claude Code** y conecta con un modelo. Pulsa **Hablar**, concede permiso y pregunta «¿Qué está haciendo esta máquina?». Haz una pausa de unos 1,66 segundos o pulsa **Finalizar**. Puedes dictar hasta 30 segundos. Revisa el borrador y envíalo con **Intro**.

Para una pregunta sin escribir, marca **Enviar al terminar de hablar** con el campo vacío. Para seguir preguntando al caminar, pulsa **Conversación continua** y haz clic en la fábrica para ocultar el panel. El micrófono sigue abierto y cada pausa envía la frase reconocida al asistente. Puedes interrumpir una respuesta hablando. Pulsa **Mayús + V** o el indicador de micrófono para dejar de escuchar.

El [dictado local](docs/LEEME.md#dictado-local) procesa el audio en tu PC. Cada pregunta incluye datos de la simulación y, por defecto, [una imagen del visor](docs/LEEME.md#enviar-vista-3d). Desmarca **Enviar vista 3D** para preguntar solo con texto y datos. El paseo individual permite consultar la escena. La web pública indica cómo abrir el editor local y las salas compartidas quedan aisladas del asistente.

### Depósitos y estaciones de embotellado

Abre una captura para ver el equipo desde arriba. En los depósitos T01–T04, busca los motorreductores azules de los agitadores, las tapas con volante y el retorno desde el fondo cónico. En la sopladora, sigue la tubería desde el depósito de aire hasta las seis electroválvulas.

| [T01–T04 · Depósitos de proceso](https://untxen.github.io/one-shot-digital-twin/?detailView=tanks) | [BLOW · Soplado PET](https://untxen.github.io/one-shot-digital-twin/?detailView=blow) |
| --- | --- |
| [![Depósitos de acero con agitadores y tapas de inspección](examples/tanques.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=tanks) | [![Depósito horizontal de aire con manómetro y bloque de válvulas](examples/blow.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=blow) |

| [RINSE · Enjuague](https://untxen.github.io/one-shot-digital-twin/?detailView=rinse) | [FILL · Llenado](https://untxen.github.io/one-shot-digital-twin/?detailView=fill) |
| --- | --- |
| [![Motor y filtro del circuito de enjuague](examples/rinse.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=rinse) | [![Colector de llenado con retorno y tres tubos de pilotaje](examples/fill.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=fill) |

| [CAP · Taponado](https://untxen.github.io/one-shot-digital-twin/?detailView=cap) | [LABEL · Etiquetado](https://untxen.github.io/one-shot-digital-twin/?detailView=label) |
| --- | --- |
| [![Tapones rojos en la rampa en espiral y el canal de salida](examples/cap.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=cap) | [![Banda de etiquetas entre la bobina de suministro, los rodillos y el rebobinador](examples/label.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=label) |

Los indicadores de los depósitos y las piezas sobre las cinco máquinas son detalles fijos. Para ver el proceso en marcha, abre la [dosificación de las botellas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1). La [guía de cámaras](docs/LEEME.md#c%C3%A1maras-de-detalle) incluye los índices para abrir cada vista desde Copilot o MCP.

### Entrada PET y expedición

| [Entrada PET · rodillos A05](https://untxen.github.io/one-shot-digital-twin/?petin=1) | [Acceso de seguridad A01](https://untxen.github.io/one-shot-digital-twin/?guard=1&play=0) |
| --- | --- |
| ![Entrada de preformas PET con rodillos y guías de transporte](examples/pet-in.jpg) | ![Detalle de la puerta de malla y los herrajes del paletizador](examples/resguardo.jpg) |

| [Reserva de palés de R03](https://untxen.github.io/one-shot-digital-twin/?pallet=1&play=0) | [Apilador A01](https://untxen.github.io/one-shot-digital-twin/?forklift=1&play=0) |
| --- | --- |
| ![Vetas de la madera y clavos de los palés de reserva](examples/madera.jpg) | ![Apilador de expedición con mástil y horquillas](examples/apilador.jpg) |

En la entrada de PET, sigue el paso de las preformas sobre los rodillos. Las otras tres vistas se abren en pausa para examinar los herrajes y el acabado de los materiales. Pulsa **Espacio** para reanudar el ciclo.

### Pantallas, muestreo y trazabilidad

| [HMI de dosificación](https://untxen.github.io/one-shot-digital-twin/?hmi=1) | [Pupitre del CNC](https://untxen.github.io/one-shot-digital-twin/?hmi=cnc) |
| --- | --- |
| ![Pantalla industrial con curva de llenado y volumen por boquilla](examples/hmi.jpg) | ![Consola del CNC con teclado, posiciones de los ejes y revoluciones del husillo](examples/pupitre.jpg) |

En WebGL, selecciona **Materiales** y acércate de frente a menos de seis metros. Las curvas de las pantallas siguen la dosificación y el husillo durante la simulación. Tanto el visor CPU como el USDZ muestran una gráfica vectorial de referencia. Los pulsadores y el teclado son detalles visuales de los equipos.

| [Control de calidad · QA 07](https://untxen.github.io/one-shot-digital-twin/?qa=1) | [Seguir una caja por su etiqueta](https://untxen.github.io/one-shot-digital-twin/?label=1) |
| --- | --- |
| ![Mesa de muestreo con balanza, patrones de masa y caja de botellas](examples/muestreo.jpg) | ![Etiqueta logística Code 128 situada entre los dos flejes de la caja](examples/trazabilidad.jpg) |

Busca los cuatro patrones de masa en la mesa de muestreo. Después localiza la referencia `07010101` en la caja y pulsa **Espacio** para seguirla hasta R03. La fábrica web reúne 204 etiquetas Code 128 C, incluidas las 12 del palé de reserva `EXP 08` en W07. La prueba de impacto añade 36 etiquetas con la masa de cada bulto. Consulta [cómo se conserva el código al pasar por el acumulador](docs/GEOMETRIA.md#etiquetas-y-trazabilidad).

### Procesos de la fábrica

<details>
<summary><strong>De las preformas a las 48 botellas llenas</strong></summary>

| [R04 · Alimentar la línea](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms) | [Sopladora PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source) |
| --- | --- |
| ![El FANUC R04 recoge un lote de preformas](examples/preformas.jpg) | ![Salida de los envases vacíos hacia la cinta de enjuague](examples/sopladora.jpg) |

R04 lleva las preformas hasta la sopladora. Los envases vacíos salen del recinto, pasan al enjuague y avanzan por pasos hasta los tres cabezales. Cada ciclo llena 16 lotes de tres botellas. Después se colocan tapones y etiquetas. Acércate a la [mesa de calidad](docs/GEOMETRIA.md#mesa-de-muestreo) para ver las estrías de los tapones y la impresión sobre la etiqueta curva.

| [Seguir la cuba del MiR](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1) | [Examinar la dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) |
| --- | --- |
| ![Superficie del agua durante la maniobra del MiR](examples/MiR-Agua.png) | ![Tres chorros dosifican agua en botellas PET](examples/Dosificacion.png) |

En la cuba, el [modelo de agua](docs/LEEME.md#agua-en-movimiento) calcula ondas de superficie a partir de la aceleración de la ruta. En la llenadora, el caudal de cada válvula determina el nivel. La cuba y las botellas comparten el cálculo de reflejos y absorción. La refracción en cada envase tiene en cuenta su forma cilíndrica y la altura del agua. La simulación aproxima las salpicaduras y omite los derrames, la dinámica de fluidos completa en 3D y las fuerzas del agua sobre el MiR.

</details>

<details>
<summary><strong>Encajonado, cierre y doble flejado</strong></summary>

| [R01 · Alimentar la formadora](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton) | [Encajonar en dos filas de tres](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1) |
| --- | --- |
| ![El FANUC R01 entrega las planchas de cartón a la formadora](examples/carton.jpg) | ![La pinza del pórtico carga las botellas en una caja abierta](examples/Encajonado.png) |

Abre **Física → Encajonado y flejado**. R01 entrega el cartón. La pinza deposita primero tres botellas y luego otras tres. La cámara sigue la caja desde la carga hasta la salida de la flejadora.

| [Cerrar las cuatro solapas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=close&slow=1) | [Tensar y cortar los dos flejes](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1) |
| --- | --- |
| ![Los plegadores cierran primero las solapas cortas y después las largas](examples/solapas.jpg) | ![Dos bandas de PET rodean la caja bajo el arco de flejado](examples/Flejadora.png) |

La zapata sujeta la caja mientras se tensan, sueldan y cortan dos bandas de PET de 14 mm. El [pulmón de acumulación](docs/LEEME.md#encajonado-y-flejado) admite seis cajas y cuenta las entradas y salidas sin seguir cada caja en su interior.

</details>

<details>
<summary><strong>Paletizado, retirada y reposición de palés</strong></summary>

| [FANUC R02 · Transferencia por vacío](docs/LEEME.md#relevo-de-pal%C3%A9s) | [Seguir el relevo de palés](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) |
| --- | --- |
| ![Un FANUC deposita una caja en el palé](examples/FANUC-R02.png) | ![Carretillas en la zona de expedición y reserva de palés](examples/palets.jpg) |

Los palés de R02 y R03 parten con nueve cajas cada uno. Al completar las doce, los brazos se retiran y se abren los resguardos. En el paletizador trabajan dos apiladores, AP02 y AP03. En cada puesto, el mismo apilador entrega la carga en el muelle y vuelve con el palé superior de una pila de cinco. El panel [**Palés**](docs/PALETS.md) muestra la fase de cada maniobra. Desde el muelle, el [operario del almacén](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse) recoge la carga completa y la lleva hasta la estantería R05. Atiende a D02 en el primer turno y a D03 en el siguiente.

| [Transportador de cajas A05](https://untxen.github.io/one-shot-digital-twin/?conveyor=1) | [AGIBOT G2 al timón del AP03](https://untxen.github.io/one-shot-digital-twin/?g2=1) |
| --- | --- |
| ![Tres módulos con los rodillos de salida hacia paletizado](examples/rodillos.jpg) | ![El G2 OmniPicker mantiene ambas pinzas en el timón del apilador](examples/agibot.jpg) |

La salida de cajas reúne tres módulos del [transportador A05 de NVIDIA](docs/GEOMETRIA.md#transportadores). Sus 87 rodillos giran por zonas al paso de las cajas. Un [AGIBOT G2 OmniPicker](docs/GEOMETRIA.md#otros-modelos-integrados) guía cada apilador por el timón. Observa sus cuatro ruedas orientables durante [el giro del G2](docs/PALETS.md#c%C3%B3mo-conduce-el-g2). Abre [Clamp · Anclaje](https://untxen.github.io/one-shot-digital-twin/?panel=clamp) para consultar las uniones con los dos timones. El agarre se ha calculado por cinemática inversa. La demostración mantiene la postura de los brazos sin control independiente de sus ejes.

Busca los rodillos de alta resolución del A05_01 en otros ocho tramos de la planta. Hay cuatro en el embalaje, dos en el taller CNC y uno en cada alimentador de preformas PET y de cartón. En la zona de paletizado se ven la puerta de malla con sus herrajes, las botoneras, los protectores de esquina y los anclajes de las estanterías.

</details>

<details>
<summary><strong>Fresado de aluminio y cambio de pieza con el Syncro10</strong></summary>

| [Fresar el bloque en tres ejes](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=cut) | [Cambiar la pieza mecanizada](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange) |
| --- | --- |
| ![Detalle de la herramienta y los canales de la pieza de aluminio](examples/fresado.jpg) | ![El Syncro10 retira el bloque de la mordaza](examples/CNC-Syncro.png) |

En el [ciclo CNC completo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=auto), la máquina abre tres canales en seis pasadas con la puerta cerrada. El cobot retira la pieza y carga un nuevo bloque. Un [operario recoge la pieza fresada](docs/LEEME.md#tareas-de-los-operarios) a la salida del transportador. El panel indica posición XYZ, rpm, avance y estado de puerta y mordaza. El corte y los enclavamientos están programados. Se omiten fuerzas de mecanizado y desgaste.

</details>

## Editor 3D

Abre una escena desde **Archivo** o arrástrala al visor. Usa **Archivo → Nueva escena** para empezar de cero. **Ctrl+S** guarda una copia. Descarga los cambios antes de recargar o cerrar la pestaña.

### Personas en la fábrica

| [Supervisión de la llenadora](https://untxen.github.io/one-shot-digital-twin/?operator=production) | [Pesaje de botellas](https://untxen.github.io/one-shot-digital-twin/?operator=quality) |
| --- | --- |
| ![La operaria comprueba los datos del panel de dosificación](examples/operaria-linea.jpg) | ![Una operaria pesa una botella de muestra en la mesa de control](examples/operario-calidad.jpg) |

| [Salida de piezas CNC](https://untxen.github.io/one-shot-digital-twin/?operator=cnc) | [Carga de la estantería](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse) |
| --- | --- |
| ![El operario lleva la pieza fresada hacia el carro de expedición](examples/operario-cnc.jpg) | ![El operario dirige el apilador A01 junto a la estantería R05](examples/operario-almacen.jpg) |

En la fábrica y en el paseo, los cuatro operarios siguen sus tareas desde el inicio. En el editor puedes [consultar cada puesto y pausar o reanudar su tarea automática](docs/LEEME.md#tareas-de-los-operarios) desde **Propiedades**, Copilot o MCP con `person.status` y `person.task`.

| [Operarios](https://untxen.github.io/one-shot-digital-twin/?people=1) | [Configurar altura y movimiento](docs/LEEME.md#personas-en-la-escena) |
| --- | --- |
| ![Una operaria saluda junto a un operario en el pasillo de la fábrica](examples/personas.jpg) | ![Vista previa de una operaria de 193 cm con la animación Caminar](examples/editor-personas.jpg) |

Prueba la [demo de operarios](https://untxen.github.io/one-shot-digital-twin/?people=1) o usa **Añadir → Persona…**. Elige un hombre o una mujer con ropa de trabajo, ajusta su altura con casco entre 140 y 215 cm y reproduce una de las seis animaciones. En el [manual de personas](docs/LEEME.md#personas-en-la-escena) puedes consultar los controles de velocidad y distancia de marcha. El USD guarda la postura visible.

[![Flujo de Ana desde la creación de la operaria hasta el saludo](examples/flujo-persona.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&program=operario)

**[Programa una inspección](https://untxen.github.io/one-shot-digital-twin/?demo=factory&program=operario).** Abre **Flujos → Operaria** y pulsa **Ejecutar**. El [flujo de ejemplo](examples/operario.axisflow.json) crea a Ana en la pasarela. Camina dos metros, inspecciona el entorno, saluda y se detiene. Prueba a cambiar la distancia en el bloque **Caminar**.

**[Ancla una pieza a una mano](docs/LEEME.md#anclar-un-objeto-a-una-mano).** En **Física → Clamp · Anclaje…**, elige qué objeto debe seguir a una mano o a un robot. Puedes fijar su posición y giro, mantener su orientación o usar **Con ruedas** para que conserve la altura. Pulsa **Soltar** para dejarlo en la última posición.

### OpenUSD y SimReady Central

| [Abrir, editar y exportar OpenUSD](docs/LEEME.md#archivos-openusd) | [Abrir SimReady Central](https://untxen.github.io/one-shot-digital-twin/?panel=catalog) |
| --- | --- |
| ![Panel de capas para inspeccionar la composición de una escena USD](examples/capas.jpg) | ![Catálogo inferior redimensionable con su árbol de categorías a la izquierda](examples/catalogo.jpg) |

- **Archivos.** Abre USD, USDA, USDC y USDZ, incluidas carpetas con dependencias. Revisa capas y variantes, modifica el texto USDA y exporta la escena. Si el origen lo permite, guarda solo la capa de edición.
- **[Catálogo](docs/LEEME.md#simready-central).** Amplía el panel inferior desde su borde superior. Elige una categoría del árbol, busca `roller conveyor` o `pallet rack` y arrastra una ficha a la escena. Las consultas al catálogo de NVIDIA en Hugging Face requieren conexión a internet.
- **Intercambio.** La [fábrica en USDZ](examples/Nova_Cola_07.usdz) conserva 30 cámaras, las pistas de los brazos, la deformación de las mangueras y las tiras, y 21 mallas animadas de líquido. El sombreador de refracción es propio del visor. Los flujos y las conexiones se guardan por separado.
- **Proyecto para Isaac Sim.** Entra en [**Archivo → OpenUSD e Isaac Sim…**](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0) y pulsa **Guardar proyecto…**. En **Guardar como**, elige **Isaac Sim · Proyecto con capas (.zip)**. Descomprime el paquete y abre `EasyTwin.usda` en Isaac Sim. Si ese nombre ya existía, busca `EasyTwin_1.usda` o el siguiente sufijo libre.

[![Panel de compatibilidad OpenUSD e Isaac Sim con los ejes, los actuadores y los avisos de la fábrica](examples/isaac.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0)

En Nova Cola, el proyecto ZIP incluye cinco brazos con 30 ejes accionados, palés con huecos para las horquillas y ocho cintas con velocidad de superficie PhysX. La cinta PET guarda las 16 paradas de llenado. El USDZ de demostración conserva las trayectorias cinemáticas. Consulta el [informe de OpenUSD del ZIP exportado desde el navegador](examples/Comprobacion-OpenUSD.json) y la [guía de comprobación en Isaac Sim](docs/ISAAC.md). Quedan pendientes las pruebas de dinámica en Isaac Sim.

<details>
<summary><strong>Modelar, animar y editar materiales</strong></summary>

| [Editar una malla](docs/LEEME.md#objetos-y-mallas) | [Ajustar el acabado de una pieza](docs/LEEME.md#materiales-y-luces) |
| --- | --- |
| ![Controles de geometría para editar vértices y extruir caras](examples/mallas.jpg) | ![Inspector de color, metalicidad y rugosidad de un material](examples/material.jpg) |

Crea primitivas, grupos y cámaras. Mueve, gira y escala en ejes locales o globales, ajusta a la cuadrícula, duplica y deshaz cambios. Con **Alt + clic** elige una submalla. En **Geometría** puedes mover vértices y extruir una región coplanaria de una malla estática de un material.

Aplica una muestra de la biblioteca y modifica color, metalicidad y rugosidad. Alterna perspectiva, vista ortográfica y alámbrico. En la [línea de tiempo](docs/LEEME.md#visor-y-animaci%C3%B3n), pulsa **I** para insertar claves de transformación y ajusta la velocidad y el bucle.

</details>

<details>
<summary><strong>Configurar cuerpos, articulaciones y cinemática inversa</strong></summary>

| [Mover el brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) | [Inspeccionar el cableado de un FANUC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cables=1) |
| --- | --- |
| ![Controles de los ejes y del punto de herramienta del robot](examples/robot.jpg) | ![Manguera trenzada y latiguillo neumático anclados al brazo](examples/cables.jpg) |

- **Física.** Elige cuerpos estáticos, dinámicos o cinemáticos. Configura gravedad, masa, colisionadores, fricción y rebote. Define juntas fijas, revolutas, prismáticas o esféricas, con anclajes y motores según el tipo.
- **[Control de ejes](docs/LEEME.md#robots-y-f%C3%ADsica).** En el brazo de aprendizaje o en un USD articulado, pulsa **Simular**. En Nova Cola, pulsa además **Control de ejes**. Selecciona el efector y arrastra la herramienta o escribe un objetivo XYZ. La cinemática inversa de posición usa las juntas existentes y sus límites. Si el modelo solo contiene geometría, añade las juntas primero. Ajusta el punto de herramienta, comprueba el error y pulsa **Aplicar pose**.
- **[Cableado](docs/LEEME.md#cableado-de-los-brazos).** Los cinco brazos de la fábrica llevan dos conducciones sujetas a sus eslabones. Los tramos libres responden a la gravedad, la inercia y los contactos aproximados con el brazo. El movimiento de los cables no ejerce fuerzas sobre el robot.

</details>

<details>
<summary><strong>Iluminar la escena y renderizar en CPU o GPU</strong></summary>

| [Configurar luces y entorno](docs/LEEME.md#materiales-y-luces) | [Elegir el motor de render](docs/LEEME.md#render-y-rendimiento) |
| --- | --- |
| ![Panel de iluminación para editar emisores, sombras y entorno](examples/luces.jpg) | ![Opciones de render para calcular una imagen fija de la escena](examples/render.jpg) |

**Vista → Iluminación** permite gestionar siete tipos de luz con esquemas UsdLux. Ajusta intensidad, dirección, dimensiones, color, temperatura, exposición y sombras. Carga un HDRI o utiliza un preajuste de estudio. **Solo escena** retira las luces de apoyo para examinar las del archivo.

Pulsa **L** y elige **Nave** para combinar la luz solar con cuatro luces de techo de 4250 a 5200 K y reducir el relleno. Para ver los marcos de las ventanas proyectados sobre la planta, usa WebGL en calidad normal, activa **Sombras** y deja **RT** apagado. La CPU y el modo **Rendimiento** simplifican las sombras. El suelo y las paredes usan texturas PBR locales de Poly Haven (CC0).

La fábrica incluye 20 mapas de textura PBR en JPEG. Los palés A07, los apiladores y la transpaleta A01 conservan las coordenadas UV de sus modelos de origen. Las vetas, las variaciones de tono, la suciedad y el desgaste se desplazan con cada pieza.

En el paseo y en la sala, **L** abre los [ajustes de iluminación](docs/LEEME.md#iluminaci%C3%B3n-de-la-nave) solo para tu vista. La potencia del techo va de 0 a 3× y la temperatura de 2700 a 6500 K. **Guardar como inicio** conserva la preferencia en este navegador para la próxima carga de la fábrica. **Restablecer** recupera los valores iniciales. Estos ajustes del visor dejan intacto el USD.

[![Ajustes de luz de la nave durante el paseo en primera persona](examples/luz-paseo.jpg)](https://untxen.github.io/one-shot-digital-twin/?walk=1)

| Para qué | Cómo hacerlo |
| --- | --- |
| Editar en un equipo modesto | Selecciona **Vista → Calidad del visor → Rendimiento** o abre el [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu). Este último usa sombreado simplificado y carga la fábrica en pausa. |
| Ver reflejos durante la reproducción | En WebGL 2, **RT** estima reflejos y oclusión de contacto con resolución adaptativa. Solo dispone de lo visible en pantalla. El editor carece de acceso directo a los núcleos RT de una GPU RTX. |
| Calcular una imagen fija | Pausa la escena y abre **Vista → Render CPU o GPU**. La CPU trabaja en segundo plano. La GPU ofrece trazado progresivo, pausa y reducción de ruido en equipos compatibles. Ambos motores calculan refracción en el agua de la fábrica independientemente de la casilla del visor. |
| Guardar una imagen | Usa **Vista → Captura PNG** para guardar el visor o descarga el PNG calculado por el trazador. [Ejemplo de render de una versión anterior](examples/FANUC-Nova-Cola.png). |

</details>

## Programación y señales

### Línea 07 e impactos

| [Ejecutar el flujo de Línea 07](https://untxen.github.io/one-shot-digital-twin/?program=line) | [Comparar tres muros a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1&slow=1) |
| --- | --- |
| ![Flujo de producción con nodos, conexiones y una decisión por impacto](examples/workflow.jpg) | ![Carriles de ensayo con cajas de 1, 5 y 35 kg](examples/impacto.jpg) |

En **Flujos**, pulsa **Ejecutar**. El [programa de 27 pasos](docs/LINEA.md) lee un contador, calcula una receta, mueve el robot y decide si debe detener la simulación por contacto. Edita el grafo con variables, esperas, condiciones, bucles y un subconjunto de **Structured Text**. Puedes avanzar nodo a nodo y guardar el [flujo en JSON](examples/linea.axisflow.json).

En el [ensayo a velocidad normal](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1), cada MiR de 67 kg parte a 1,50 m/s frente a doce cajas. Los carriles usan cajas de **1 kg, 5 kg y 35 kg**. Selecciona un carril para comparar las [caídas y el desplazamiento medio](docs/LEEME.md#comparaci%C3%B3n-de-impactos). El ciclo habitual de la fábrica mantiene una colisión independiente con seis bultos.

### Modelos FMI

[![Diagrama FMI con una entrada conectada en paralelo a un filtro de paso bajo y otro de paso alto](examples/bloques-fmi.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks)

Abre [**Filtros en paralelo**](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks) en **Modelos FMI → Bloques**. Mueve los bloques y conecta sus puertos con dos clics o arrastrando. Pulsa **Probar**. El **Monitor** muestra las dos salidas en la misma escala. La curva `baja` sube hacia 1 y `alta` cae hacia 0. Cambia la frecuencia de corte y repite la prueba. En **Ecuaciones** puedes consultar el cálculo de las dos ramas.

La [guía del diagrama](docs/FMI.md#filtros-en-paralelo) explica cómo editar las conexiones y recuperar el diseño desde un JSON o una FMU de Easy Twin. Abrir la demo conserva el modelo guardado en el navegador hasta que edites el ejemplo.

Descarga [Filtros.model.json](examples/Filtros.model.json) o [Filtros.fmu](examples/Filtros.fmu). La FMU pasó la validación de FMPy y se comprobó su código C compilado a WebAssembly. Puedes [comparar los valores de ambas curvas](docs/FMI.md#comprobar-las-curvas) a los 0,5 s y 1 s.

| [Probar el depósito](https://untxen.github.io/one-shot-digital-twin/?model=tank) | [Inspeccionar la interfaz del motor](https://untxen.github.io/one-shot-digital-twin/?model=motor&interface=1) |
| --- | --- |
| ![Ecuaciones de llenado y monitor de nivel](examples/modelos.jpg) | ![Variables, unidades y referencias de la interfaz FMI](examples/fmu.jpg) |

En **Modelos FMI** crea ecuaciones, observa las curvas y descarga datos en CSV. Puedes vincular señales a las entradas y usar los resultados para mover un eje o regular una luz. Prueba también el [motor de la cinta](https://untxen.github.io/one-shot-digital-twin/?model=motor).

Los archivos propios se guardan en JSON o en una **FMU de código fuente FMI 2.0 Co-Simulation**. La [guía FMI](docs/FMI.md) incluye los ejemplos descargables de depósito y motor y su comprobación externa con FMPy. Para las FMU externas de FMI 2.0 y 3.x, el editor inspecciona la interfaz sin cargar DLL ni descompilar los modelos.

| [Ejecutar el control de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit) | [Abrir perfiles de comunicación](https://untxen.github.io/one-shot-digital-twin/?panel=signals) |
| --- | --- |
| ![Flujo de control del depósito con una decisión en Structured Text](examples/lazo.jpg) | ![Configuración de un perfil de lectura OPC UA](examples/protocolos.jpg) |

En el [ejemplo de control](docs/FMI.md#cerrar-el-lazo-de-control), pulsa **Ejecutar**. Cada medio segundo simulado, un nodo de Structured Text cierra o abre la válvula según el nivel. A los 10 s, el depósito alcanza el 40,33 % con el control activo y el 48,76 % con caudal constante. El [flujo descargable](examples/deposito.axisflow.json) utiliza las ecuaciones del depósito sin necesidad de conectar un PLC.

**Crear un modelo con Copilot.** En el editor local, **Copilot → Crear modelo FMI** prepara una petición editable. Al enviarla, el asistente puede usar MCP para crear un depósito de 200 litros y simularlo. En la prueba de la captura con Codex, a los 60 segundos había **110,84475 L** en el depósito, el **55,42238 %** de su capacidad.

[![Modelo de depósito creado por Copilot mediante MCP y resultado del ensayo de 60 segundos](examples/modelo-copilot.jpg)](docs/FMI.md)

### Señales, Copilot y MCP

| [Vincular una señal a un eje](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=signals) | [Controlar la escena con Copilot](https://untxen.github.io/one-shot-digital-twin/?panel=copilot) |
| --- | --- |
| ![Explorador de señales y asignación a variables de escena](examples/senales.jpg) | ![Panel derecho de Copilot para consultar y modificar la escena](examples/copilot.jpg) |

**[Prueba sin equipos](docs/SENALES.md#prueba-un-eje-en-el-navegador).** Abre el [brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm), entra en **Señales → Banco de pruebas** y asigna `Robot.J1` al giro de la base. Pulsa **Simular** para mover el eje. Otras variables pueden modificar posición, rotación, visibilidad e intensidad de luz o alimentar un flujo.

**[Perfiles industriales](docs/SENALES.md).** Explora los nodos de OPC UA, descubre temas de MQTT y consulta Modbus TCP, EtherNet/IP de Logix o variables de EtherCAT expuestas por TwinCAT ADS. También puedes recibir WebSocket JSON. Las conexiones con equipos industriales son de solo lectura.

**[Señales → Modelo remoto](docs/MODELO-REMOTO.md).** Conecta con una simulación independiente, por defecto en `http://127.0.0.1:4197`, y vincula una de sus variables a la escena. Si el servidor se inicia con `--allow-inputs`, el botón **Enviar al modelo** permite cambiar una entrada de esa simulación.

[![Lectura del nivel y las variables de un depósito de 62 litros desde otro proceso](examples/modelo-remoto.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=signals&remote=1)

**Copilot.** Prueba `/scene.info {}` en el panel derecho. Los [comandos manuales](docs/LEEME.md#comandos-directos) funcionan sin IA. En local puedes [elegir Codex o Claude Code](docs/LEEME.md#elegir-proveedor-y-modelo), seleccionar un modelo y pedirle que edite geometría, cambie luces o prepare una simulación. El paseo en primera persona ofrece la misma elección de proveedor y solo permite hacer consultas.

En el editor local, pulsa el **micrófono** de Copilot para dictar un cambio. Revisa el texto y pulsa **Intro**. Si activas **Conversación continua**, las frases se envían automáticamente y pueden modificar la escena. Para parar, pulsa **Mayús + V**. [Cómo controlar el micrófono](docs/LEEME.md#conversaci%C3%B3n-continua).

**Enviar vista 3D** viene activado en el editor y en el paseo individual. Con un modelo que admite imágenes, cada mensaje escrito o dictado para la IA adjunta un JPEG de hasta 960 × 720 píxeles del lienzo 3D y una descripción del objetivo. Verás la miniatura junto a tu mensaje. Desmarca la casilla para omitir la captura. Las órdenes directas con `/`, la revisión de seguridad y las visitas compartidas quedan fuera de este envío.

En la prueba con Codex, la pregunta fue «¿Qué estoy viendo? Identifica la máquina, su color y lo que está haciendo aquí, en dos frases». Con la imagen y la identificación del objetivo, Copilot reconoció el **FANUC M-710iC/50E amarillo de R02** y explicó cómo paletiza cajas con ventosas.

[![Copilot identifica el FANUC amarillo de R02 junto a la miniatura de la vista 3D](examples/vision.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=copilot&play=0)

**[MCP](docs/LEEME.md#cliente-mcp-externo).** El Copilot usa el servidor MCP integrado. En la copia local puedes conectar otro cliente a la misma pestaña. `axis_inspect` consulta la escena, `axis_commands` enumera las acciones y `axis_run` ejecuta una orden. El acceso externo requiere una clave temporal y se puede revocar. La apertura de archivos y la autorización de conexiones quedan en manos del usuario.

### Alcance de los robots

[![Cúpulas azules de alcance estimado de 2,433 m sobre los robots R02 y R03 del paletizador](examples/alcance.jpg)](https://untxen.github.io/one-shot-digital-twin/?reach=1)

[Compara las cúpulas de los cinco brazos de la fábrica](https://untxen.github.io/one-shot-digital-twin/?reach=1) o usa **Vista → Alcance de robots…**. Selecciona un brazo o un eslabón y activa **Propiedades → Alcance del robot → Mostrar cúpula**. El [radio estimado](docs/LEEME.md#alcance-de-los-robots) incluye la herramienta. Cada postura depende de los límites de los ejes y los obstáculos. La cúpula no define una distancia de seguridad.

### Cintas transportadoras

[![Una caja cae sobre la cinta de rodillos y otra avanza por contacto](examples/transporte.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor)

En la [prueba de transporte](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor), una caja ya descansa en la cinta y otra cae sobre ella. Compara cómo arrancan al tocar los rodillos, invierte el sentido o reduce la fricción desde **Física → Cinta transportadora…**. Puedes [configurar tu propia cinta](docs/LEEME.md#cintas-transportadoras) y cambiar el avance desde Copilot o MCP.

La demostración usa tres módulos A05 de SimReady con 87 rodillos. En la fábrica, las cargas sueltas responden al contacto. Las cajas de la línea siguen el ciclo programado de los robots y las botellas viajan en guías hasta el punto de recogida.

### Cableado eléctrico

| [Ver solo los cables](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1&only=1) | [Seguir el circuito de llenado](docs/LEEME.md#cableado-el%C3%A9ctrico) |
| --- | --- |
| [![Lista de conexiones y rutas de los cables sin la geometría de la nave](examples/eplan.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1&only=1) | [![Detalle de un conductor entre el armario del PLC y el panel de llenado](examples/eplan-circuito.jpg)](docs/LEEME.md#cableado-el%C3%A9ctrico) |

Abre [el ejemplo de conexiones de Nova Cola](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1) o usa **Archivo → Cableado eléctrico · EPLAN…**. El [CSV de demostración](examples/Nova_Cola_07_EPLAN.csv) reúne 147 conductores en 40 cables y enlaza 41 objetos de la planta. Activa **Solo cables**, selecciona `W-FILL-01` y sigue el conductor `NC07-FILL-01-1` desde el armario del PLC hasta la pantalla de llenado. Puedes asociar los extremos a objetos 3D y guardar el resultado en JSON.

El editor lee listas en CSV, TXT, TSV o XLSX. Las rutas sin coordenadas XYZ son orientativas. La [guía de importación](docs/LEEME.md#cableado-el%C3%A9ctrico) explica cómo preparar una exportación de EPLAN. Los proyectos nativos `.elk` y `.zw1` quedan fuera de esta importación.

### Revisión de seguridad

| [Informe de los nueve perfiles sin IA](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1) | [Revisión de los nueve perfiles con Codex](docs/LEEME.md#revisi%C3%B3n-de-seguridad) |
| --- | --- |
| [![Informe conjunto calculado en el navegador sin IA](examples/seguridad-local.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1) | [![Selector Con IA · Copilot y resultado de la revisión con Codex en la aplicación local](examples/seguridad-ia.jpg)](docs/LEEME.md#revisi%C3%B3n-de-seguridad) |

| [Paso 10 de la guía rápida](https://untxen.github.io/one-shot-digital-twin/?guide=safety) | [Demos de seguridad](https://untxen.github.io/one-shot-digital-twin/?gallery=safety) |
| --- | --- |
| [![La guía destaca el escudo de la barra superior](examples/tour-seguridad.jpg)](https://untxen.github.io/one-shot-digital-twin/?guide=safety) | [![Las cuatro demos de seguridad en el navegador](examples/demos-seguridad.jpg)](https://untxen.github.io/one-shot-digital-twin/?gallery=safety) |

| [Revisar la celda robotizada](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots) | [Localizar un hallazgo](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2) |
| --- | --- |
| ![Perfil de celdas robotizadas con hallazgos observados y puntos por verificar](examples/seguridad.jpg) | ![Una zona roja en el visor sitúa el hallazgo en la fábrica](examples/seguridad-3d.jpg) |

Pulsa **Análisis de seguridad** junto a **Flujos** o usa **Alt+S**. Antes de analizar, elige el modo para [un perfil o los nueve juntos](docs/LEEME.md#revisi%C3%B3n-de-seguridad).

- **Sin IA** es la opción predeterminada. Las reglas se ejecutan en el navegador sobre la pose actual, sin enviar datos. Pulsa **Analizar escena sin IA** para el perfil elegido o abre [**Analizar los 9 perfiles sin IA**](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1).
- **Con IA · Copilot** requiere [Codex o Claude Code configurado en el PC](docs/LEEME.md#elegir-proveedor-y-modelo). Al pulsar **Analizar escena con IA** o **Analizar los 9 perfiles con IA**, primero se aplican las reglas locales y después se solicita una revisión por texto. Si falla la consulta, se conserva el informe identificado como local.

El informe conjunto agrupa los hallazgos comunes. Filtra por perfil o por estado, **Observados** o **Por verificar**.

Pulsa **Ver en escena** para [localizar un hallazgo en la fábrica](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2). La zona roja pulsante destaca el área que conviene revisar. El enlace abre el segundo hallazgo, situado en el paletizador R02. Usa **Anterior** o **Siguiente** para recorrer los demás. Los puntos documentales se consultan en el informe.

Desde la consola de Copilot o por MCP, ejecuta `/safety.audit {"profile":"all"}`, consulta el informe con `/safety.report {"format":"markdown"}` o `/safety.report {"format":"json"}` y localiza un hallazgo con `/safety.locate {"index":2}`. Los enlaces y comandos de seguridad nunca activan la consulta a la IA. Los cambios en la escena requieren previsualización y aprobación humana. **El informe es orientativo. No certifica una instalación ni autoriza su puesta en marcha.**

## Qué necesitas

| Uso | Requisitos |
| --- | --- |
| Editor web, demo y flujos | [Abre Easy Twin](https://untxen.github.io/one-shot-digital-twin/) en un navegador moderno. Con WebGL 2, la fábrica empieza en movimiento. El [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) la abre en pausa. |
| Editor local y MCP | Descomprime el [ZIP de la rama principal](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip). En Windows abre **Iniciar Axis.cmd**. Con Node.js 22.15 o posterior también puedes ejecutar `node server/server.mjs` y abrir [Easy Twin local](http://127.0.0.1:4173/). La compilación está incluida en `dist`. |
| [Visitas remotas](docs/VISITAS.md) | Dos navegadores compatibles con WebRTC y conexión a internet. Si la red impide conectar, usa **Crear con Cloudflare** en la copia local del anfitrión con `cloudflared` instalado, o la [alternativa con Tailscale](docs/VISITAS.md#alternativa-privada-con-tailscale). El invitado solo necesita el enlace y un navegador para la visita por Cloudflare. |
| [Copilot con IA](docs/LEEME.md#elegir-proveedor-y-modelo) | En la web, [vincula tu Codex de Windows](docs/CODEX-WEB.md). El editor local admite Codex o Claude Code con la sesión iniciada. El servicio del proveedor puede ser remoto y recibe las consultas, los datos de escena pertinentes y la vista que autorices. |
| [Cosmos y cuRobo en tu GPU](tools/physical-ai/README.md) | En Windows con GPU NVIDIA compatible, prepara el motor local una vez y registra **Instalar conector Codex.cmd** en la misma copia del proyecto. Después, usa **Conectar GPU** en la web. |
| [Dictado en el editor y en el paseo individual](docs/LEEME.md#dictado-local) | Windows con reconocimiento de voz en español de España. En Windows x64, **scripts/windows/Preparar dictado.cmd** permite añadir Whisper a la carpeta de la aplicación con una descarga verificada de unos 200 MB. El dictado funciona en CPU y el audio permanece en el PC. |
| Conectores industriales | En Windows ejecuta **scripts/windows/Preparar conexiones.cmd** con Node.js y Python 3.11 o 3.12 con pip. Consulta la [instalación manual y los perfiles](docs/SENALES.md). Los perfiles industriales son de solo lectura. |

## Compatibilidad y pruebas

| Área | Disponible hoy | Límites y comprobaciones pendientes |
| --- | --- | --- |
| [OpenUSD e Isaac Sim](docs/ISAAC.md) | Apertura y edición en el navegador, exportación USDZ y proyecto ZIP. Comprobaciones con OpenUSD en Python y WebAssembly. | Probar el proyecto en Isaac Sim y comparar capas, materiales, juntas y dinámica. El navegador no ejecuta Kit, Nucleus, scripts incrustados ni redes MDL. |
| Robots y física | Trayectorias programadas, cinemática inversa de posición y contactos con Rapier | La orientación final y las rutas sin colisiones requieren comprobaciones adicionales. La parada de Línea 07 solo actúa en la simulación. |
| Señales | OPC UA con un servidor local y MQTT y Modbus TCP con servicios de prueba | Probar EtherNet/IP y TwinCAT ADS con equipos físicos. El acceso a EtherCAT pasa por un maestro TwinCAT. |
| Render | Visor WebGL 2 o CPU y trazado progresivo para imágenes fijas | Los reflejos en vivo dependen de lo visible en pantalla. El acceso a RTX nativo queda pendiente. |

Revisa las [limitaciones de intercambio](docs/LEEME.md#compatibilidad) y comprueba los resultados en el motor de destino.

- [Cómo se podría usar RTX nativo mediante Omniverse Kit y WebRTC](docs/RTX.md) · Estudio técnico de una futura integración
- [Código, compilación y pruebas de pnpm](docs/LEEME.md#desarrollo-y-pruebas) · [Ejemplos descargables](examples/) · [Comandos del editor](src/copilot/commands.js)
- [Inventario y adaptaciones de la fábrica](docs/GEOMETRIA.md) · [Fuentes y licencias de la fábrica](assets/plant/simready.txt) · [Licencias de las bibliotecas](dist/credits.txt)

Los [operarios y avatares humanos](docs/PERSONAS.md) usan recursos de MakeHuman. La fábrica ficticia incorpora adaptaciones de 24 modelos de NVIDIA con licencia CC BY 4.0, del AGIBOT G2 OmniPicker con licencia Apache 2.0 y del MiR 100 del proyecto `mir_robot` de DFKI con licencia BSD de tres cláusulas. Cada modelo adicional del catálogo conserva sus propias condiciones de uso.

## Mapa del repositorio

Empieza por el [editor](src/editor/main.js) para seguir una acción del usuario. Si buscas el código de una máquina, abre su carpeta en [la fábrica](src/factory/). Las pruebas siguen los mismos dominios. Por ejemplo, [el ciclo del CNC](src/factory/cnc/cnc.js) tiene su [prueba en el dominio CNC](tests/factory/cnc/testcnc.mjs).

| Dominio | Código y responsabilidades |
| --- | --- |
| Editor y escenas | [Interfaz, guía y galería](src/editor/) · [Geometría y animación](src/scene/) · [Lectura y exportación OpenUSD](src/openusd/) · [Catálogo SimReady](src/catalog/) |
| Fábrica | [Nave e instrumentación](src/factory/) · [Embotellado y embalaje](src/factory/bottling/) · [CNC](src/factory/cnc/) · [Transportadores, palés y almacén](src/factory/logistics/) |
| Simulación | [Robots, cinemática y cables](src/robots/) · [Contactos y materiales flexibles](src/physics/) · [Fluidos](src/physics/fluids/) · [Luces y render CPU/GPU](src/rendering/) |
| Electricidad | [Importación de EPLAN y cableado en la escena](src/electrical/) · [CSV de ejemplo](examples/Nova_Cola_07_EPLAN.csv) |
| Seguridad industrial | [Reglas, revisión de cambios y panel de seguridad](src/safety/) |
| Automatización | [Flujos y texto estructurado](src/automation/flows/) · [Modelos y FMI](src/automation/models/) · [Servidor de modelos](server/models/) · [Señales](src/industrial/) · [Conectores industriales](server/industrial/) |
| Copilot | [Conversación, visión y comandos MCP](src/copilot/) · [Conexión con los asistentes y dictado](server/copilot/) |
| Personas y visitas | [Operarios y movimiento](src/people/) · [Recorrido, avatares, chat y audio](src/visits/) · [Servidor compartido](server/visits/) |

La [documentación](docs/) reúne las guías de uso. Los [recursos](assets/) contienen modelos y texturas, y los [ejemplos](examples/) incluyen escenas, programas y capturas. El [servidor del editor](server/server.mjs) sirve la [compilación web](dist/) generada por [el script de compilación](scripts/build.mjs).

Desde la raíz, ejecuta `pnpm install --frozen-lockfile`, `pnpm build` y `pnpm test`. Para abrir la aplicación ya compilada, ejecuta `pnpm start` o abre **Iniciar Axis.cmd**. Los [asistentes opcionales de Windows](scripts/windows/) preparan el dictado, los controladores y las visitas locales.

<details>
<summary>Qué archivo abrir según la tarea</summary>

| Tarea | Archivos de partida | Prueba |
| --- | --- | --- |
| Leer una escena OpenUSD y exportar sus cambios | [`io.js`](src/openusd/io.js) · [`usd-worker.js`](src/openusd/usd-worker.js) · [`write.js`](src/openusd/write.js) | [`testusd.mjs`](tests/openusd/testusd.mjs) |
| Añadir una herramienta de edición de mallas | [`main.js`](src/editor/main.js) · [`mesh.js`](src/scene/mesh.js) | [`testmesh.mjs`](tests/scene/testmesh.mjs) |
| Buscar activos por categorías | [`catalog.js`](src/catalog/catalog.js) | [`testcategories.mjs`](tests/catalog/testcategories.mjs) |
| Coordinar a los operarios de la fábrica | [`operators.js`](src/factory/operators.js) | [`testoperators.mjs`](tests/factory/testoperators.mjs) |
| Seguir la ruta de cada botella | [`supply.js`](src/factory/bottling/supply.js) · [`bottling.js`](src/factory/bottling/bottling.js) · [`packaging.js`](src/factory/bottling/packaging.js) | [`testbottling.mjs`](tests/factory/bottling/testbottling.mjs) |
| Revisar el movimiento de los transportadores | [`conveyor.js`](src/factory/logistics/conveyor.js) · [`conveyor-demo.js`](src/factory/logistics/conveyor-demo.js) | [`testconveyor.mjs`](tests/factory/logistics/testconveyor.mjs) |
| Revisar el transporte de botellas | [`bottle-conveyor.js`](src/factory/logistics/bottle-conveyor.js) | [`testbottleconveyor.mjs`](tests/factory/logistics/testbottleconveyor.mjs) |
| Revisar el puesto de producción | [`operator-production.js`](src/factory/bottling/operator-production.js) | [`testproduction.mjs`](tests/factory/bottling/testproduction.mjs) |
| Revisar el pesaje de muestras | [`operator-quality.js`](src/factory/bottling/operator-quality.js) | [`testquality.mjs`](tests/factory/bottling/testquality.mjs) |
| Revisar el acabado de las botellas | [`bottle-finish.js`](src/factory/bottling/bottle-finish.js) | [`testbottlefinish.mjs`](tests/factory/bottling/testbottlefinish.mjs) |
| Cambiar el ciclo de paletizado | [`pallets.js`](src/factory/logistics/pallets.js) · [`driver.js`](src/factory/logistics/driver.js) · [`dispatch.js`](src/factory/logistics/dispatch.js) | [`testpallets.mjs`](tests/factory/logistics/testpallets.mjs) |
| Seguir la postura del conductor | [`driver.js`](src/factory/logistics/driver.js) · [`driver-kinematics.js`](src/factory/logistics/driver-kinematics.js) | [`testpallets.mjs`](tests/factory/logistics/testpallets.mjs) |
| Seguir al operario del almacén | [`operator-warehouse.js`](src/factory/logistics/operator-warehouse.js) · [`warehouse-zone.js`](src/factory/logistics/warehouse-zone.js) | [`testwarehouse.mjs`](tests/factory/logistics/testwarehouse.mjs) |
| Localizar los límites de la zona de almacén | [`warehouse-zone.js`](src/factory/logistics/warehouse-zone.js) | [`testzone.mjs`](tests/factory/logistics/testzone.mjs) |
| Examinar la trayectoria del brazo del CNC | [`cnc-arm.js`](src/factory/cnc/cnc-arm.js) · [`kinematics.js`](src/robots/kinematics.js) | [`testcncarm.mjs`](tests/factory/cnc/testcncarm.mjs) |
| Calcular el alcance de un robot | [`robot-reach.js`](src/robots/robot-reach.js) | [`testreach.mjs`](tests/robots/testreach.mjs) |
| Representar la cúpula de alcance en la escena | [`reach-dome.js`](src/robots/reach-dome.js) | [`testdome.mjs`](tests/robots/testdome.mjs) |
| Revisar el puesto del operario del CNC | [`operator-cnc.js`](src/factory/cnc/operator-cnc.js) | [`testoperatorcnc.mjs`](tests/factory/cnc/testoperatorcnc.mjs) |
| Configurar la sujeción de objetos | [`clamp.js`](src/physics/clamp.js) · [`clamp-panel.js`](src/physics/clamp-panel.js) | [`testclamp.mjs`](tests/physics/testclamp.mjs) |
| Importar una lista de conexiones de EPLAN | [`eplan-import.js`](src/electrical/eplan-import.js) · [`eplan-panel.js`](src/electrical/eplan-panel.js) | [`testeplan.mjs`](tests/electrical/testeplan.mjs) |
| Seguir la representación de un cable en la escena | [`eplan-layer.js`](src/electrical/eplan-layer.js) | [`testeplanlayer.mjs`](tests/electrical/testeplanlayer.mjs) |
| Revisar el control del cableado eléctrico | [`eplan-controller.js`](src/electrical/eplan-controller.js) | [`testeplancontroller.mjs`](tests/electrical/testeplancontroller.mjs) |
| Revisar las reglas de seguridad de la escena | [`safety-rules.js`](src/safety/safety-rules.js) · [`safety-audit.js`](src/safety/safety-audit.js) | [`testsafety.mjs`](tests/safety/testsafety.mjs) |
| Seguir la revisión de cambios de seguridad | [`safety-changes.js`](src/safety/safety-changes.js) · [`safety-review.js`](src/safety/safety-review.js) · [`safety-panel.js`](src/safety/safety-panel.js) | [`testsafetyreview.mjs`](tests/safety/testsafetyreview.mjs) |
| Localizar hallazgos de seguridad en la escena | [`safety-overlay.js`](src/safety/safety-overlay.js) · [`safety-review.js`](src/safety/safety-review.js) | [`testsafetyreview.mjs`](tests/safety/testsafetyreview.mjs) |
| Estudiar la respuesta del agua al movimiento | [`wave-tank.js`](src/physics/fluids/wave-tank.js) · [`tank-surface.js`](src/physics/fluids/tank-surface.js) · [`water-optics.js`](src/physics/fluids/water-optics.js) | [`testwaves.mjs`](tests/physics/fluids/testwaves.mjs) |
| Ajustar el render de una imagen fija | [`trace.js`](src/rendering/trace.js) · [`bvh-worker.js`](src/rendering/bvh-worker.js) · [`cpu-worker.js`](src/rendering/cpu-worker.js) | [`testtrace.mjs`](tests/rendering/testtrace.mjs) |
| Programar la línea con bloques y texto estructurado | [`flow.js`](src/automation/flows/flow.js) · [`flow-engine.js`](src/automation/flows/flow-engine.js) · [`structured-text.js`](src/automation/flows/structured-text.js) | [`testline.mjs`](tests/automation/flows/testline.mjs) |
| Seguir la integración de un modelo matemático | [`models.js`](src/automation/models/models.js) · [`model-engine.js`](src/automation/models/model-engine.js) · [`model-runtime.js`](src/automation/models/model-runtime.js) | [`testmodel.mjs`](tests/automation/models/testmodel.mjs) |
| Editar el diagrama de bloques FMI y sus filtros | [`model-diagram.js`](src/automation/models/model-diagram.js) · [`model-blocks.js`](src/automation/models/model-blocks.js) | [`testmodel.mjs`](tests/automation/models/testmodel.mjs) |
| Grabar y revisar un vídeo del visor | [`record-panel.js`](src/rendering/record-panel.js) · [`recording.js`](src/rendering/recording.js) | [`testrecording.mjs`](tests/rendering/testrecording.mjs) |
| Exportar un proyecto para Isaac Sim | [`compatibility.js`](src/openusd/compatibility.js) · [`write.js`](src/openusd/write.js) · [`isaac-cameras.js`](src/openusd/isaac-cameras.js) | [`testinterop.mjs`](tests/openusd/testinterop.mjs) |
| Conectar señales con un modelo remoto | [`signals.js`](src/industrial/signals.js) · [`remote-model.js`](src/industrial/remote-model.js) | [`testremote.mjs`](tests/industrial/testremote.mjs) |
| Localizar un comando de Copilot | [`commands.js`](src/copilot/commands.js) · [`mcp.js`](src/copilot/mcp.js) · [`pilot.js`](src/copilot/pilot.js) | [`testbridge.mjs`](tests/copilot/testbridge.mjs) |
| Identificar el objeto que mira un visitante | [`capture.js`](src/copilot/capture.js) · [`view-target.js`](src/copilot/view-target.js) | [`testviewtarget.mjs`](tests/copilot/testviewtarget.mjs) |
| Ajustar la marcha de un operario | [`person.js`](src/people/person.js) · [`person-motion.js`](src/people/person-motion.js) | [`testmotion.mjs`](tests/people/testmotion.mjs) |
| Seguir el audio de una visita compartida | [`visit.js`](src/visits/visit.js) · [`voice.js`](src/visits/voice.js) | [`testvoice.mjs`](tests/visits/testvoice.mjs) |

</details>
