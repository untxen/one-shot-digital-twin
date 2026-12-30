# Easy Twin · Guía del editor Axis

En el visor principal puedes [soltar una pelota deformable](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball), [recoger piezas con un Panda](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla) o [probar un FANUC con cámara](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0). Usa **Añadir** para incorporar esos objetos al documento abierto y **Física** para volver al ensayo o al flujo del robot seleccionado.

El [R03 de la Línea 07](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0) trabaja en la fábrica Nova Cola. Para usar Cosmos y cuRobo desde la web, [prepara la GPU y el conector en Windows](../tools/physical-ai/README.md) una vez. Pulsa **Conectar GPU**, acepta solo los permisos que acabas de solicitar y pulsa **Ejecutar**. El cálculo es local y no consume créditos de Codex.

[Abrir Easy Twin](https://untxen.github.io/one-shot-digital-twin/) · [Galería](https://untxen.github.io/one-shot-digital-twin/?gallery=1) · [Modelos FMI](FMI.md) · [Fábrica en movimiento](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) · [Línea 07](LINEA.md) · [Señales](SENALES.md) · [Descargar el ZIP actual](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip)

Empieza por la fábrica para ver una instalación completa o por el [brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) para practicar con cinco ejes. Si quieres crear un proyecto vacío, elige **Archivo → Nueva escena**. Los cambios de escena se mantienen en la memoria de cada pestaña. **Guarda antes de recargar o cerrar.**

## Crear una simulación desde cero

Abre [una escena vacía](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=es) o elige **Archivo → Nueva escena**. Si prefieres conservar la instalación actual, usa directamente **+ Añadir** en el árbol de escena. El menú también aparece con **Mayús+A** o con clic derecho en el árbol. En un grupo, **Añadir dentro del grupo** permite insertar allí una pieza.

### Dejar caer una pelota

1. Pulsa **+ Añadir → Pelota**. En el árbol aparece una pelota con radio de 18 cm y masa de 0,45 kg. La altura inicial de su centro es 1,2 m.
2. Prueba **Transformación → Posición → Z** con 1,6 m. Si el documento tiene el eje Y vertical, usa Y. El pie del visor indica el eje y las unidades del archivo.
3. En **Física** ajusta rigidez, amortiguación, masa, fricción y rebote. En **Física → Ajustes de simulación** comprueba la gravedad y el plano de suelo.
4. Pulsa **Simular física** o **Mayús+Espacio**. Pulsa **Detener** para volver al inicio y cambia un parámetro cada vez. **Espacio** controla la línea de tiempo.

### Dar comportamiento a una pieza

Selecciona una malla o un grupo independiente y elige **Propiedades → Física → Comportamiento**. También puedes pulsar el botón derecho y elegir **Editar física…**. Las piezas animadas, los mecanismos, las personas y los objetos que ya dependen de otro cuerpo tienen opciones limitadas. Si una pieza tiene articulaciones, elimínalas antes de convertirla en un emisor.

| Comportamiento | Qué probar |
|---|---|
| Sin física | Usa una malla decorativa que no interactúe con otros objetos. |
| Rígido | Pon **Estático** en los soportes, **Dinámico** en las cargas que caen y **Cinemático** en una superficie guiada. Ajusta la forma de colisión. |
| Blando | Reduce la rigidez para que la malla se comprima más durante el impacto. La amortiguación regula la recuperación. El rebote regula la restitución del contacto. |
| Agua | Deja **Emisión** en 0 para soltar el volumen una vez. Auméntala para crear un chorro. Construye el recipiente con paredes y fondo rígidos independientes. |
| Humo | Ajusta velocidad, diámetro, color y duración. Observa cómo asciende y se disipa. |
| Partículas | Cambia la emisión y el ángulo de apertura, gira la fuente y observa los rebotes. |

**Agua**, **Humo** y **Partículas** también se pueden crear desde **+ Añadir**. Durante la simulación se oculta la forma de la fuente y al detener vuelve a aparecer. La escena guarda los parámetros. Cada ejecución vuelve a generar las partículas.

| Agua en el suelo | Humo ascendente | Chorro de partículas |
|---|---|---|
| ![Agua liberada de una vez](../examples/media-water.jpg) | ![Columna de humo](../examples/media-smoke.jpg) | ![Emisor de partículas](../examples/media-particles.jpg) |

La deformación responde al impulso de contacto y conserva el colisionador en su forma de reposo. En el [impacto de tres robots](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=all&slow=1), el indicador muestra la mayor compresión registrada entre las doce cajas de cada muro. Un impacto fuerte puede dejar un pliegue residual hasta el reinicio. Es un modelo ilustrativo. El agua y las partículas reaccionan a los cuerpos sin empujarlos. Las envolventes convexas se aproximan mediante cajas orientadas en estos contactos. El humo representa visualmente flotabilidad y turbulencia.

### Crear una unión entre dos piezas

1. Añade un **Cubo** y una **Esfera**. Para dejar fijo el cubo, selecciona **Rígido → Estático** en sus propiedades. Coloca la esfera algo más alta.
2. Haz clic en el cubo y **Ctrl + clic** o **⌘ + clic** en la esfera. También puedes usar las casillas de las filas o **Mayús + clic** para un intervalo.
3. Pulsa **Crear articulación** en el árbol, en Propiedades o en el menú contextual. Comprueba los cuerpos A y B. Las piezas que aún no tienen física pasan a ser rígidas y dinámicas. Si solo tienes una pieza, puedes unirla a **Mundo (fijo)**.
4. Elige el tipo. **Fija** bloquea la posición y el giro relativos. **Revoluta** permite girar sobre un eje, como una bisagra. **Prismática** desliza una pieza sobre una guía. **Esférica** mantiene un punto común y permite girar libremente.
5. Para una bisagra, prueba **Revoluta**, anclaje **Punto medio**, eje **Y** y límites de −90 a 90 grados. En una unión prismática los límites se expresan en unidades de escena. Pulsa **Crear** y **Simular física**. Selecciona después la articulación para modificar los anclajes locales, el motor o los contactos. **Ctrl+Z** deshace la creación completa.

### Programar el robot seleccionado

1. Selecciona un robot en el árbol. El filtro **Robots con flujo** localiza los robots compatibles. Para empezar de cero usa **+ Añadir → Brazo articulado**, **Panda** o **FANUC · AI**.
2. En **Flujo del robot**, abre la plantilla o crea un flujo vacío. Pulsa **+ Nodo** y edita los parámetros del paso. El brazo genérico admite ejes, cámara de escena y análisis. Panda y R03 permiten además planificar, agarrar y depositar con su herramienta y cámara calibradas.
3. Para inspección, mueve un eje, toma una foto y abre el nodo de análisis para configurar el modelo y la pregunta. En una célula compatible revisa también el plan de movimiento antes de recoger. Pulsa **Paso** para examinar la imagen, la pregunta, el resultado y el tiempo del análisis.
4. Pulsa **Vincular** si quieres conservar la plantilla sin editarla. Los cambios se guardan en el robot al editar. **General** vuelve al flujo de toda la escena. Elige **Guardar** para descargar un USD con el flujo. Al abrirlo, puedes revisar y ejecutar el programa de forma explícita.

Los programas y las propiedades específicas de Easy Twin usan atributos personalizados de USD. En la estación R03 reimportada se comprueba la calibración antes de ejecutar. Si ha cambiado, puedes conservar el programa, editarlo y usar la estación original para repetir el ensayo.

## Elegir cómo abrirlo

| Quieres | Cómo empezar |
| --- | --- |
| Explorar una escena, crear un flujo o probar el generador de señales | [Abre la web](https://untxen.github.io/one-shot-digital-twin/). El navegador procesa los archivos USD en el equipo. |
| [Visitas remotas](VISITAS.md) | En la fábrica, abre **Compartir → Crear visita**. Copia la invitación y envíala en privado. Con WebRTC basta con dos navegadores. Cada participante puede elegir nombre y avatar, saludar con **H**, escuchar y activar su micrófono. |
| Trabajar sin WebGL 2 | Usa el [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu). Abre la fábrica en pausa con sombreado simplificado. Pulsa Espacio para reproducirla. |
| Usar Codex desde la web | [Registra el conector en Windows](CODEX-WEB.md). En el chat pulsa **Conectar mi Codex**. En un flujo de visión pulsa **Conectar Codex**. |
| Usar [Claude Code o MCP](#elegir-proveedor-y-modelo) | Abre la copia local. Para Claude Code necesitas una sesión activa en tu PC. |
| Explorar un servidor OPC UA o leer protocolos industriales | Sigue la [guía de conexiones](SENALES.md). Los controladores usan un proceso Python en la copia local. |

Usa el ZIP de la rama `main` para seguir esta guía. **v1.0.0** corresponde a la primera versión publicada y conserva las funciones de aquel momento.

En Windows descomprime el ZIP y abre **Iniciar Axis.cmd**. Deja abierta la consola mientras uses Easy Twin. El lanzador busca Node.js en el equipo y en el entorno de Codex. En cualquier plataforma con Node.js 22.15 o posterior puedes ejecutar `node server/server.mjs` en la carpeta del proyecto, visitar [Easy Twin local](http://127.0.0.1:4173/) y cerrar el servidor con Ctrl+C. El servicio escucha en la dirección local de bucle invertido `127.0.0.1`.

La aplicación necesita HTTP local o HTTPS con aislamiento de origen para usar el motor de OpenUSD en WebAssembly. Al entrar en GitHub Pages puede recargarse una vez. Comprueba el indicador inferior **OpenUSD**. Si aparece **USD · Compatible**, está activo el lector alternativo Three.js. Su cobertura es menor y se desactiva la exportación binaria. Si abriste el HTML directamente desde el disco, inicia el servidor local.

## Guía rápida

El idioma inicial es inglés. Elige **Español** en el pie del editor para guardar tu preferencia. Con **Código → Structured Text · ST** puedes escribir, probar e incorporar lógica a un flujo. Abre la [guía de programación](https://untxen.github.io/one-shot-digital-twin/?guide=programming&lang=es) para ver cómo funcionan los nodos, las ecuaciones FMI y el código de escena USDA.

Cuando abras [Easy Twin](https://untxen.github.io/one-shot-digital-twin/) por primera vez, pulsa **Empezar**. Las 38 tarjetas señalan las herramientas sobre el propio editor. Pasa de una a otra con **Anterior**, **Siguiente** o las flechas ← y →. Abre el selector **Paso** para saltar a un tema concreto.

- Para explorar la fábrica, busca la barra de demos y la línea de tiempo al pie del visor. En la guía también verás cómo añadir modelos desde el catálogo y mover un robot.
- Para revisar la instalación, busca **Análisis de seguridad**, **Cableado eléctrico** y **Operarios**. Puedes localizar hallazgos, seguir un conductor de la planta, ver el alcance de los robots y programar movimientos.
- Para encajar dos piezas, prueba [Tapa y tubo](https://untxen.github.io/one-shot-digital-twin/?demo=snap&lang=es). Selecciona A y luego B en el árbol con Ctrl o ⌘. Usa **Ajustar** o **Mayús+S**. Elige un centro, un punto del borde o una cara opuesta, verifica la vista previa y pulsa **Aplicar ajuste**. Activa **Mantener anclado** para que A siga a B. **S** mantiene su función de ajuste a incrementos.
- Para programar, abre **Structured Text** en la barra superior. En la guía prueba el depósito y los dos motores con temporizadores. También puedes saltar a **Señales**, **Modelos FMI** o **Flujos**. En **Copilot** encontrarás un ejemplo de petición al asistente.
- Para caminar, consulta **Primera persona** y **Visita para dos**. Las instrucciones explican cuándo puedes preguntar a Copilot y cuándo hablar con otra persona.

Puedes pulsar **Ir al editor**, **Omitir** o **Esc**. El navegador recuerda si cerraste o completaste la guía, siempre que permita el almacenamiento local. Vuelve a abrirla en **Ayuda → Guía rápida** o mediante [este enlace](https://untxen.github.io/one-shot-digital-twin/?guide=1). Los enlaces directos a demos abren la vista elegida.

## Galería y accesos directos

Pulsa **Demos** junto a **Fábrica** en la barra superior. También puedes abrir **Ayuda → Galería de demos** o entrar en la [galería del navegador](https://untxen.github.io/one-shot-digital-twin/?gallery=1). Filtra las 76 demos por **Physical AI**, **Fábrica**, **Seguridad**, **Física**, **Programación** o **Editor 3D**. En **Seguridad** encontrarás el análisis de la escena, la localización de hallazgos y las cúpulas de alcance.

Escribe un nombre o tema en **Buscar demos**. La búsqueda admite varias palabras y funciona sin tildes. Por ejemplo, `cupulas R02` encuentra la vista del paletizador. Pulsa una captura para verla ampliada. **Volver** recupera los filtros y la posición en la lista. En las fichas de **Cuerpos blandos** y **Mezcla 50**, pulsa **Pelota**, **Tope de goma** o **Añadir Panda** para trabajar en la escena actual. Las demás fichas tienen sus propios enlaces de apertura.

En la ficha **Visita para dos** puedes abrir el panel de invitaciones o pulsar **Ver guía** para consultar las instrucciones. La ficha **AGIBOT G2** permite abrir directamente los anclajes al timón. En **Render por CPU y GPU** puedes iniciar el visor CPU.

| Tarea | Acceso en el navegador |
| --- | --- |
| Explorar la fábrica | [Recorrido por las estaciones](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) · [Caminar](https://untxen.github.io/one-shot-digital-twin/?walk=1) · [Caminar con la línea parada](https://untxen.github.io/one-shot-digital-twin/?walk=1&play=0) · [Compartir visita](https://untxen.github.io/one-shot-digital-twin/?share=1) |
| Consultar el proceso | [Guía de voz de Copilot](https://untxen.github.io/one-shot-digital-twin/?walk=1&guide=1) · [Máquinas centrales](https://untxen.github.io/one-shot-digital-twin/?machines=1) · [Pantalla de dosificación](https://untxen.github.io/one-shot-digital-twin/?hmi=1) · [Pupitre del CNC](https://untxen.github.io/one-shot-digital-twin/?hmi=cnc) |
| Comprobar el producto | [Muestreo QA 07](https://untxen.github.io/one-shot-digital-twin/?qa=1) · [Etiqueta de una caja](https://untxen.github.io/one-shot-digital-twin/?label=1) |
| Inspeccionar la logística | [Rodillos](https://untxen.github.io/one-shot-digital-twin/?conveyor=1) · [Cambio de palés](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) · [AGIBOT G2](https://untxen.github.io/one-shot-digital-twin/?g2=1) |
| Examinar los detalles | [Entrada PET](https://untxen.github.io/one-shot-digital-twin/?petin=1) · [Palés de madera](https://untxen.github.io/one-shot-digital-twin/?pallet=1&play=0) · [Apilador](https://untxen.github.io/one-shot-digital-twin/?forklift=1&play=0) · [Puerta de seguridad](https://untxen.github.io/one-shot-digital-twin/?guard=1&play=0) |
| Preparar la escena | [Capas del brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=layers) · [Catálogo](https://untxen.github.io/one-shot-digital-twin/?panel=catalog) · [Iluminación](https://untxen.github.io/one-shot-digital-twin/?panel=lighting) · [Render](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=trace) |
| Revisar una instalación | [Alcance de los robots](https://untxen.github.io/one-shot-digital-twin/?reach=1) · [Conexiones eléctricas](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1) · [Solo cables](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1&only=1) · [Seguridad en celdas robotizadas](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots) · [Prueba de transporte](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor) |
| Seguir a los operarios | [Dosificación](https://untxen.github.io/one-shot-digital-twin/?operator=production) · [Pesaje](https://untxen.github.io/one-shot-digital-twin/?operator=quality) · [Retirada de piezas](https://untxen.github.io/one-shot-digital-twin/?operator=cnc) · [Almacén](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse) · [Programar una secuencia](https://untxen.github.io/one-shot-digital-twin/?demo=factory&program=operario) |
| Programar una simulación | [Flujo de Línea 07](https://untxen.github.io/one-shot-digital-twin/?program=line) · [Control de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit) · [Señales](https://untxen.github.io/one-shot-digital-twin/?panel=signals) · [Copilot](https://untxen.github.io/one-shot-digital-twin/?panel=copilot&play=0) · [Modelo remoto](https://untxen.github.io/one-shot-digital-twin/?panel=signals&remote=1) |
| Modelar con bloques o ecuaciones | [Filtros en paralelo](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks) · [Depósito](https://untxen.github.io/one-shot-digital-twin/?model=tank) · [Motor](https://untxen.github.io/one-shot-digital-twin/?model=motor) · [Interfaz FMI del motor](https://untxen.github.io/one-shot-digital-twin/?model=motor&interface=1) |

## Visitar la fábrica

La planta ficticia Nova Cola usa metros y eje Z vertical. Cada ciclo representa 50 segundos simulados a 24 fotogramas por segundo. La reproducción inicial a 0,45× tarda alrededor de 1 minuto y 51 segundos en completar el ciclo. Cuatro FANUC M-710iC/50E y un cobot Addverb Syncro10 suman 30 ejes articulados. Tres vehículos MiR 100 recorren la planta, dos apiladores trabajan en expedición y un tercero en el almacén W07. El [inventario por zonas](GEOMETRIA.md) distingue las piezas propias de las adaptaciones de 24 modelos de NVIDIA, del AGIBOT G2 OmniPicker y del MiR 100 de DFKI. Consulta las [fuentes y licencias](../assets/plant/simready.txt).

### Trayectorias manuales del robot

Abre el [brazo con cinco puntos](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=1&play=0&lang=es), [R03 en Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=1&play=0&lang=es) o [un trazado vacío](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&play=0&lang=es). En tu escena, selecciona el robot y pulsa **Trayectoria** en la barra superior o **Trayectoria del robot** en Propiedades.

1. Activa **Dibujar** y marca puntos en el plano XY, XZ o YZ. Ajusta la coordenada perpendicular en metros o selecciona **Superficie** para apoyar los puntos en la geometría.
2. Arrastra un marcador para cambiar su posición. Con **Mayús** lo mueves en el eje perpendicular. También puedes editar X, Y y Z, insertar puntos, ordenarlos y deshacer cambios.
3. Selecciona un punto y activa **Orientación**. Introduce los grados de **Roll** (X), **Pitch** (Y) y **Yaw** (Z) respecto a la pose inicial de la pinza, sobre los ejes globales. **A todos** copia la orientación al resto. Desmarca la casilla para dejar un punto libre. El Panda simulado solo permite el giro vertical. En **Mover ejes y capturar TCP**, ajusta una articulación y pulsa **Capturar TCP** para guardar posición y orientación.
4. Elige **Rectas** o **Spline**, fija la velocidad en m/s y pulsa ▶ o arrastra el control de tiempo. El anillo blanco sigue al TCP. La pinza interpola las orientaciones por el giro más corto, hasta 90°/s a velocidad normal. Para girar sin desplazarte, usa dos puntos en las mismas coordenadas con ángulos distintos.
5. Pulsa **Comprobar** para verificar el alcance, las autocolisiones y los obstáculos durante la aproximación y entre puntos. En el [ejemplo con obstáculo](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=blocked&play=0&lang=es) la pinza choca con un poste entre P03 y P04. El visor muestra el primer problema y selecciona P04. Sube **Z a 2,55 m** y vuelve a comprobar.
6. Pulsa **Guardar trayectoria** para conservar una trayectoria por robot. Guarda la escena USD para mantener los puntos y orientaciones relativos al robot. **Guardar y abrir flujo** abre el nodo **Seguir trayectoria**. Si ya hay un flujo vinculado, se abre una vista previa que conserva el grafo existente. Puedes añadir el nodo al flujo original desde **Editar flujo → + Nodo → Seguir trayectoria**.

El nodo lee la última trayectoria guardada y la comprueba antes de mover el brazo. Una colisión, un salto articular o un error superior a 1 mm o 1° impiden la ejecución. Puedes variar la velocidad de 0,1× a 4×. Ejecuta un paso y revisa la distancia, los tiempos, las muestras, los errores máximos y la pose final del TCP. La previsualización recupera la pose inicial al salir. El flujo deja el brazo en el destino.

**Límites de la simulación.** La comprobación toma muestras en la escena en pausa cada 10 mm o 1,5° como máximo, con más muestras donde las articulaciones cambian deprisa. Usa mallas rígidas visibles y excluye eslabones contiguos, cables y mallas con esqueleto o instancias. Puede omitir contactos entre muestras y obstáculos en movimiento. No certifica la seguridad de un robot real.

### Revisar un desvío con cuRobo

Abre [R03 en Nova Cola con obstáculo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=blocked&play=0&lang=es) o el [brazo con poste](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=blocked&play=0&lang=es). Las dos trayectorias chocan entre P03 y P04.

1. En tu escena pulsa **Comprobar**. Si el flujo se detiene por un choque, pulsa **Revisar colisión**.
2. Elige **cuRobo · GPU** y pulsa **Desvío**. En GitHub Pages autoriza el [conector local](CODEX-WEB.md) cuando se solicite. Activa **Recalcular auto.** para que se calcule una propuesta cuando la comprobación encuentre una colisión. **Navegador** ofrece una búsqueda local limitada sin conector.
3. Compara el trazado original naranja discontinuo con la propuesta turquesa. El círculo rojo indica el problema inicial. Arrastra el control de tiempo o pulsa ▶. **Rechazar** conserva el original. **Aceptar propuesta** añade puntos editables y conserva las poses enseñadas. Puedes deshacerlo.
4. Pulsa **Guardar trayectoria** o **Guardar y abrir flujo**. El nodo comprueba el movimiento antes de ejecutarlo. La aceptación y la ejecución siempre son independientes.

cuRobo usa el modelo del brazo de ejemplo o del FANUC R03 con la herramienta de serie y sin carga. Planifica entre dos configuraciones de los ejes con hasta 64 cajas próximas. El editor convierte las muestras en poses y valida la trayectoria completa en la escena en pausa. Si un punto obligatorio está en colisión tendrás que moverlo.

### Oclusión ambiental y cámaras de la planta

Compara esta misma toma [sin oclusión ambiental](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&ao=0&lang=es) y [con oclusión ambiental](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&ao=1&lang=es). Fíjate en las uniones de las cajas y en los apoyos de los palés. Pulsa **AO**, junto a **RT**, para cambiar la intensidad y el radio de contacto. **Restablecer** recupera los valores iniciales del 100 % y 35 cm. El navegador recuerda los ajustes.

El visor calcula la oclusión con la profundidad visible en pantalla. El render CPU lanza rayos cortos y el trazador GPU calcula su propia luz indirecta. Las cámaras de los robots y la vista de alambre conservan su imagen original.

En [Expedición](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&lang=es) se ven los palés desviados y una caja superior que sobresale. Abre [Salida de línea](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=bottles&play=0&lang=es) para ver cómo cambia la orientación de las etiquetas y la separación de las botellas.

Pulsa **Visita** para hacer un recorrido. Elige una de las 45 cámaras del selector inferior o mueve la cámara para salir de la visita. Usa **Espacio** para pausar y las flechas para avanzar o retroceder un fotograma. Para volver a la demostración desde otra escena usa **Archivo → Fábrica Nova Cola**.

La [escena USDZ](../examples/Nova_Cola_07.usdz) conserva geometría, materiales, 30 cámaras, luces, juntas y pistas de animación. El agua, las mangueras y las tiras flexibles se exportan con muestras de posición de los vértices. También hay claves de transformación, por ejemplo para la inclinación del líquido en las botellas. La comparación interactiva de muros, las lecturas en pantalla y los cálculos de Rapier se ejecutan en Easy Twin. El [programa de Línea 07](../examples/linea.axisflow.json) se distribuye por separado.

### Cámaras de detalle

Abre una vista desde la tabla o elige su nombre al pie del visor. Con la fábrica abierta, también puedes escribir `/factory.camera {"index":37}` en la consola de Copilot. Los índices empiezan en cero.

| Índice | Cámara web | Qué observar |
| --- | --- | --- |
| 37 | [T01–T04 · Depósitos de proceso](https://untxen.github.io/one-shot-digital-twin/?detailView=tanks) | Agitadores, tapas de inspección, respiraderos y columnas de nivel. Sigue el retorno desde el fondo cónico hasta la entrada lateral. |
| 38 | [BLOW · Soplado PET](https://untxen.github.io/one-shot-digital-twin/?detailView=blow) | Depósito horizontal de aire comprimido, manómetro y bloque de seis electroválvulas. |
| 39 | [RINSE · Enjuague](https://untxen.github.io/one-shot-digital-twin/?detailView=rinse) | Motor, filtro y tres líneas de pilotaje sobre el cabezal. |
| 40 | [FILL · Llenado](https://untxen.github.io/one-shot-digital-twin/?detailView=fill) | Colector sanitario, retorno y conexiones de las válvulas. |
| 41 | [CAP · Taponado](https://untxen.github.io/one-shot-digital-twin/?detailView=cap) | Rampa en espiral con tapones rojos y guía de salida hacia el conducto vertical. |
| 42 | [LABEL · Etiquetado](https://untxen.github.io/one-shot-digital-twin/?detailView=label) | Bobina, rodillos tensores, marcas de registro sobre la banda y rebobinador. |

Las lecturas de los depósitos y los equipos instalados sobre las cinco máquinas son referencias visuales fijas. Para observar el caudal y el nivel de agua en las botellas, abre la [dosificación en cámara lenta](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1).

### Paseo individual y visita para dos

Pulsa **Caminar** junto a **Visita** o entra en [primera persona](https://untxen.github.io/one-shot-digital-twin/?walk=1). Haz clic izquierdo en el visor o pulsa **Capturar ratón** para mirar sin arrastrar. Ajusta la sensibilidad entre **0,25×** y **3×** con los botones **−** y **+** o con la rueda mientras el ratón esté capturado. Si el navegador bloquea la captura, haz clic y lleva el cursor al borde para seguir girando. El giro se detiene al volver al interior o cuando la ventana pierde el foco. También puedes arrastrar directamente con el ratón o el dedo.

Con **W** avanzas según la orientación horizontal de la mirada, con **S** retrocedes y con **A** y **D** te desplazas de lado. También puedes usar las flechas. Mantén **Mayús** para correr, pulsa **M** para consultar el plano o usa **Pantalla completa** para ampliar la vista.

Mientras miras, haz otro clic en la escena o pulsa **Tab** para recuperar el cursor. También sirven **Esc** y el clic derecho. La barra inferior ofrece **V · Copilot** en el paseo individual, **T · Chat** en la sala y **L · Luces** para [ajustar la iluminación](#iluminaci%C3%B3n-de-la-nave) en ambos. Los tres atajos liberan el cursor automáticamente al abrir el panel. Haz clic en la escena para retomar la mirada. Con el cursor libre y los paneles cerrados, **Esc** o **Salir** termina el recorrido.

En el [paseo individual](PASEO.md), elige una de las siete zonas del selector y pulsa **Espacio** para pausar la línea mientras caminas. Al salir vuelves al editor.

Para preguntar por lo que estás viendo, pulsa **V** en el [paseo individual del editor local](http://127.0.0.1:4173/?walk=1&guide=1). Elige [proveedor y modelo](#elegir-proveedor-y-modelo). Escribe, pulsa **Hablar** para [dictar una pregunta](#dictado-local) o activa [Conversación continua](#conversaci%C3%B3n-continua) para hablar mientras caminas. Prueba «¿Qué hace este brazo?» frente al paletizador.

La [guía de voz](PASEO.md#gu%C3%ADa-de-voz-con-copilot) recibe el texto, una [captura opcional](#enviar-vista-3d) y datos del proceso. Solo puede consultar la escena. Puedes leer, escuchar, silenciar, detener o repetir la respuesta. **Esc** cierra el panel abierto. Esta conversación es independiente de la del editor. La web pública indica cómo entrar localmente.

En el paseo individual, la cámara se desplaza a 1,64 m de altura. Las paredes añadidas para cerrar la nave durante el paseo se retiran al salir y quedan fuera de la exportación USD. El visor aproxima los obstáculos móviles y el espacio disponible. El paseo sirve para inspección visual.

Para recorrer la fábrica con otra persona, pulsa **Compartir** junto a **Caminar**. En el panel **Compartir visita**, elige **Crear visita** y espera a que se establezca la conexión. Pulsa **Copiar invitación** y comparte el enlace completo en privado. El invitado puede abrirlo directamente o pegarlo en **Compartir** y pulsar **Unirme**. La [visita por WebRTC](VISITAS.md) dura hasta dos horas y requiere que el anfitrión mantenga abierta su pestaña. La escena de la sala es de solo lectura. Los cambios privados del editor quedan fuera de la visita.

Cada visitante puede elegir **Robot**, **Hombre** o **Mujer** en el lápiz junto a su nombre. Ambos ven la misma línea sincronizada. Pulsa **H** para saludar. Con **T** o **Intro** abres el chat, que libera el ratón y desactiva el movimiento al escribir. Envía con **Intro**. Cierra el chat con **Esc** y haz clic en la fábrica para volver a mirar con el ratón. El chat es temporal y puedes usarlo con el micrófono apagado.

Si tu red bloquea WebRTC, el anfitrión puede elegir **Crear con Cloudflare** en la copia local con `cloudflared` instalado. La creación del enlace HTTPS temporal puede tardar hasta un minuto. Al terminar, usa **Cerrar servidor**. Para limitar el acceso a la red privada, consulta la [alternativa con Tailscale](VISITAS.md#alternativa-privada-con-tailscale). El puerto del editor, el Copilot y las señales industriales quedan fuera del servicio de visitas.

En Copilot, `/factory.walk {"enabled":true,"play":true}` inicia el paseo individual y `/factory.walk {"enabled":false}` lo termina. La lectura `/scene.info {}` incluye la posición y los ángulos en `walk`.

### Máquinas, pantallas y control de calidad

En **Máquinas centrales** sigue la tubería hasta las tres boquillas. Localiza los sensores a ambos lados de la cinta, los resguardos transparentes y el puente de inspección. Los marcos de las pantallas, pulsadores, botones de emergencia y consolas se han adaptado de equipos industriales del catálogo. Los mandos físicos son elementos visuales de la demo.

Las pantallas de operador (HMI) representan los datos de las máquinas en marcha. Para verlas, selecciona **Materiales** en WebGL y acércate de frente a menos de seis metros. Se actualizan hasta tres pantallas próximas a la vez. Compara el volumen por boquilla con la curva de dosificación. En el CNC sigue las revoluciones del husillo y las posiciones X, Y y Z en milímetros. En el visor CPU y en USDZ se conserva una gráfica vectorial de referencia.

En la [mesa de muestreo](GEOMETRIA.md#mesa-de-muestreo) hay una balanza, un terminal de lectura, una caja de muestras y patrones de 100, 200, 500 y 1000 g. Para inspeccionar un envío, abre la [etiqueta de la caja](https://untxen.github.io/one-shot-digital-twin/?label=1). La línea se detiene en el fotograma 1020. Busca `07010101` entre los flejes y pulsa **Espacio** para seguir la entrega al robot R03.

La escena base contiene 192 etiquetas **Code 128 C** con 189 referencias distintas. El palé de reserva `EXP 08` del puesto W07 aporta otras 12 etiquetas. En la fábrica web verás en total 204 etiquetas con 201 referencias distintas. Tres cajas pasan del tramo de entrada al de salida del acumulador conservando sus códigos. En el USDZ puedes leer las barras en la geometría y los datos del atributo `easyTwin:shipping`. La prueba de impacto añade 36 etiquetas que identifican el muro, la fila, la columna y la masa de cada bulto, de 1, 5 o 35 kg. Consulta los [detalles de trazabilidad](GEOMETRIA.md#etiquetas-y-trazabilidad).

### Del PET al embalaje

Para seguir una operación, pulsa **Detener** si hay una simulación activa y usa los enlaces de esta guía. En los paneles de proceso, pulsa **¼×** para ver el movimiento a un cuarto del ritmo seleccionado en la línea de tiempo. Por ejemplo, si has elegido 1×, verás el proceso a 0,25×. Vuelve a pulsarlo para recuperar el ritmo inicial. **Repetir** reinicia la vista de la operación y conserva la velocidad elegida.

1. En [Carga de preformas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms), R04 recoge un lote con las ventosas y lo deposita en la alimentación de la [sopladora PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source). Los envases vacíos salen del recinto de soplado hacia el enjuague.
2. En [Dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill), la cinta avanza por pasos y se detiene bajo tres cabezales. El panel muestra la fase, el avance, el nivel, los litros por envase y el número de gotas y burbujas. Cada ciclo procesa 16 lotes de tres botellas. Tras el llenado se colocan los tapones y las etiquetas. La geometría del cierre evita el parpadeo del tapón junto al cuello de PET.
3. En [Alimentación de cajas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton), R01 recoge planchas del elevador y las entrega a la cinta lateral. Una caja abierta sale de la formadora hacia el pórtico de encajonado. En el selector de vistas, esta estación figura como **Cartón · Formadora**.
4. En **Robots**, R02 y R03 toman las cajas flejadas de los rodillos y las colocan en los palés. Las cargas siguen a las ventosas mediante trayectorias sincronizadas.

Los [transportadores](GEOMETRIA.md#transportadores) reutilizan rodillos de alta resolución del modelo de NVIDIA `A05_01` en cuatro tramos del embalaje, dos del taller CNC y los dos alimentadores de preformas PET y cartones. Sigue las marcas de giro en los 86 rodillos de los alimentadores y en los 87 rodillos de las tres cintas del paletizado. En el paletizado, la simulación activa cada zona cuando se aproxima una caja y la detiene al quedar libre.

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
- **[Retirada de la pieza](https://untxen.github.io/one-shot-digital-twin/?operator=cnc)** sigue el bloque que deja el Syncro10 en los rodillos. En el fotograma 818 sale hacia una mesa que lo eleva y lo gira 90°. El operario lo recoge con las dos manos en el 937. Pausa en el 988 para ver las tres ranuras entre las manos. En el 1069 deja la pieza en el carro de expedición. La bandeja desciende y se cierran las dos tapas.
- **Ciclo** reproduce la secuencia desde el principio. En Copilot usa `/factory.cnc {"play":"auto"}`, sustituye `auto` por `cut` o `exchange` para ir a una fase o escribe `/factory.cnc {}` para leer el estado.

El recorrido, el arranque de material, las virutas, las transferencias y los enclavamientos están programados. Las rpm son nominales y el giro visual se ralentiza. La demostración omite fuerzas de corte, desgaste y dinámica de sujeción de las piezas.

### Agua en movimiento

**Cuba sobre un MiR.** Pulsa **Agua** o abre la [cuba de 62 L en cámara lenta](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1). Observa qué pared alcanza primero la cresta al acelerar y cómo cambia al girar y frenar. La onda se refleja y sigue moviéndose con el vehículo parado. Si apartas la cámara, **Seguir** vuelve a centrarla.

**Escala de la cuba.** Espera a que el MiR se detenga y el agua se asiente. En el visor de policarbonato hay dos escalas de 5 a 78 L, graduadas de litro en litro. La línea naranja marca los **62 L** en reposo. Durante un giro, la cresta sube por encima de esa marca a un lado y desciende al otro.

El termómetro con capilar muestra una referencia fija de **20 °C**. La tapa transparente incorpora un respiradero y el conjunto lleva abrazaderas, tirantes y rejilla de desagüe. La simulación omite los cambios de temperatura y el vaciado por la válvula inferior.

**Herrajes.** Localiza la tapa transparente con respiradero, las abrazaderas, los tirantes, las juntas y las tuercas de las bridas. En la base se ven la rejilla, los apoyos y la válvula de descarga. Los [herrajes de la demo](../src/physics/fluids/tank-hardware.js) son geometría propia. El diseño toma como referencias los [visores de CRP](https://crp-us.com/product-types/azeotropic-separation-sight-glasses/) y las [válvulas de mariposa de Alfa Laval](https://assets.alfalaval.com/documents/pc37b47ff/alfa-laval-lkb-and-lkb-f-us-product-leaflet-en-us.pdf). La válvula es un detalle visual y no vacía la cuba.

Pulsa **Detalle** para acercarte a la cuba y **MiR** para recuperar el plano del vehículo. El enlace al [giro del MiR en primer plano a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) arranca en el fotograma 73 y sigue la cuba de cerca. En este plano, **Repetir** vuelve al inicio del giro. Mira la lámina de agua que sube por la pared, la espuma que queda en la cresta y las burbujas que ascienden bajo la superficie.

Con `/factory.process {"type":"tank"}` consulta el volumen en litros (`litres`), la velocidad en m/s (`speed`), las aceleraciones locales en m/s² (`ax`, `ay`), las alturas mínima y máxima en mm (`trough`, `crest`) y las gotas en vuelo (`droplets`). La inclinación en grados (`angle`) se estima a partir de la diferencia de alturas y del diámetro. Una misma lectura puede corresponder a olas de formas distintas.

- [Oleaje](../src/physics/fluids/wave-tank.js) calcula la altura y el movimiento horizontal del agua en una cuadrícula de 31 × 31 celdas que contiene la sección circular. Usa la aceleración de la ruta programada, conserva volumen e incluye reflexión en las paredes y amortiguación. La profundidad efectiva se ajusta a la frecuencia del primer modo de una cuba cilíndrica según [F. T. Dodge, ecuación 1.41 y tabla 3.2](https://www2.swri.org/www2/fluid-slosh/dodge-sp-106-update.pdf#page=54).
- [Superficie y gotas](../src/physics/fluids/tank-surface.js) transforma esas alturas en una malla ondulada. Las gotas siguen trayectorias bajo gravedad, con contactos en la pared y en la tapa. El volumen en vuelo se descuenta de la superficie hasta que vuelve al agua.
- [Espuma y burbujas](../src/physics/fluids/spray-fx.js) usa la velocidad ascendente del agua junto a la pared para animar la lámina de impacto, la espuma y el aire arrastrado. La espuma se disipa al bajar la ola. Estas capas visuales no añaden volumen a los 62 L.

**Llenado de envases.** Abre **Física → Llenado de botellas** o la [dosificación a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1). Fíjate en cómo el chorro se estrecha al caer y en las ondas bajo cada boquilla. El [modelo de llenado](../src/physics/fluids/pouring.js) integra el caudal de la válvula para determinar el nivel. Alrededor del impacto aparecen espuma, gotas que pueden rebotar y burbujas que ascienden. Al avanzar la botella, su superficie conserva una oscilación amortiguada.

Consulta `/factory.process {"type":"fill"}` para leer el lote (`cycle`), la fracción de llenado (`fill`), los litros por envase (`litres`), el caudal por boquilla en L/s (`flowLps`) y los recuentos visuales conjuntos de gotas (`drops`) y burbujas (`bubbles`).

**Alcance del modelo.** Las ondas de la cuba se precalculan para el recorrido del MiR. La superficie admite una altura por punto y las partículas aproximan las salpicaduras. La demo no resuelve dinámica de fluidos tridimensional (CFD 3D), oleaje rompiente, derrames, mezcla de aire y líquido ni las fuerzas del agua sobre el vehículo.

### Refracción del agua

1. Abre el [detalle de la cuba](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) en un navegador con WebGL 2. Pulsa **Espacio** para congelar el giro o usa `/timeline.set {"frame":80,"playing":false}` en Copilot.
2. Desmarca y vuelve a marcar **Refracción**. Compara los contornos del fondo vistos a través del agua. El nivel, la forma de la ola y el número de gotas permanecen iguales en el mismo fotograma.
3. Repite la comparación en [Dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) en el fotograma 24. Observa cómo cambia el fondo bajo el nivel del líquido en cada botella.

**Refracción** está activada al inicio en WebGL 2. Los paneles de la cuba, la dosificación y la sopladora comparten el ajuste. En el visor por CPU se conserva el movimiento con sombreado simplificado y se oculta la casilla. Para cambiar el ajuste desde Copilot o MCP, consulta la [prueba de refracción](LINEA.md#comparar-la-refracci%C3%B3n).

El [sombreador del visor](../src/physics/fluids/water-optics.js) representa el agua de la cuba y la de las [botellas](../src/physics/fluids/water.js) con el mismo índice de refracción de 1,333. El color depende de la distancia recorrida en el agua y el reflejo depende del ángulo de visión. En la botella, el cálculo sigue el rayo al entrar y salir del envase cilíndrico. La columna de agua es más estrecha y su aspecto varía con el nivel de llenado. En la dosificación, acércate para ver el borde curvado del agua, las burbujas y las ondas bajo el chorro. Las ondulaciones pequeñas, los anillos donde vuelven las gotas y los destellos del fondo son aproximaciones visuales.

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

1. En [Rodillos A05 · Paletizado](https://untxen.github.io/one-shot-digital-twin/?conveyor=1), sigue las marcas oscuras junto a los extremos de los rodillos. La salida reúne tres módulos del [transportador de NVIDIA](https://huggingface.co/datasets/nvidia/simready-assets/blob/21b045a878e13d4ca922f0f8ebc2ff1e84bb06d4/warehouse_conveyorBelt_a05/simready_usd/sm_warehouse_conveyorBelt_a05_01.usda) con 87 rodillos de alta resolución. El [accionamiento por zonas](../src/factory/logistics/rollers.js) sincroniza el giro con el paso de cajas. Los tramos sin actividad se detienen.
2. El FANUC de R03 completa su palé de doce cajas y se recoge antes de que suba la verja. R02 repite la secuencia 60 fotogramas después. Los apiladores AP03 y AP02 trasladan las cargas a sus respectivos muelles. Cada uno regresa con el palé superior de una pila de cinco. Al terminar quedan cuatro vacíos en cada reserva y una caja sobre cada palé de reposición.
3. En [G2 OmniPicker · AP03](https://untxen.github.io/one-shot-digital-twin/?g2=1) observa las pinzas del [AGIBOT G2](https://huggingface.co/datasets/agibot-assets/simready-assets/blob/b0628c2800bb1d64559489d6b2b8643b0d502fcc/g2_omnipicker/simready_usd/g2_omnipicker.usda) en el timón. La postura de agarre de los dos brazos de siete ejes se precalculó por cinemática inversa. La base del G2 guía al apilador. El [vínculo rígido con el timón](PALETS.md#c%C3%B3mo-conduce-el-g2) conserva la postura de agarre durante la maniobra. Entre los fotogramas 576 y 604 puedes examinar el giro de las cuatro ruedas del G2 y de las dos ruedas traseras del apilador. El recorrido está programado y omite las fuerzas de agarre y fricción. Estos 14 ejes no tienen mandos independientes y quedan fuera de los 30 ejes controlables de la fábrica.

4. En la [vista del operario de almacén](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse), observa el relevo en dos turnos de 1.200 fotogramas. En el primero, el operario coloca la reserva `EXP 08` en la base de R05. El AP02 deja `R02-01` en el muelle D02 OUT en el fotograma 718 y despeja el pasillo en el 756. El operario eleva ese mismo palé de doce cajas entre los fotogramas 782 y 792 y lo deja en el segundo nivel de R05 hacia el 1103.
5. En la vuelta siguiente, el operario devuelve `EXP 08` a W07. Cuando el AP03 deja libre D03 OUT en el fotograma 696, el operario eleva `R03-01` entre los fotogramas 722 y 732 y lo sitúa en el nivel inferior de R05 en el 1156. Las doce cajas y sus referencias acompañan al palé durante cada traslado. Al reiniciar la línea, los palés de producción vuelven a sus puestos para repetir el ciclo. El operario y `EXP 08` conservan la posición de relevo. La estantería no acumula existencias de ciclos anteriores.

Puedes consultar el [calendario por fotograma](PALETS.md) y las [trayectorias programadas](../src/factory/logistics/pallets.js). En Copilot, `/factory.pallets {"replay":true}` reproduce el relevo. `/factory.pallets {}` devuelve `phase`, `full`, `empty` y la lista `pallets`. Consulta `queue` y `outbound` para seguir las cargas pendientes y su entrega. En `trucks` encontrarás por apilador la carga (`load`), la reserva (`reserve`), la apertura del resguardo de 0 a 1 (`gate`) y la altura de las horquillas en metros (`forkZ`).

## Archivos OpenUSD

1. Pulsa **Abrir** o arrastra archivos USD, USDA, USDC o USDZ al visor. Para proyectos de varias capas elige **Archivo → Abrir carpeta** y selecciona la capa principal. Conserva la estructura de subcarpetas y sus texturas.
2. En **Capas** comprueba nombres, variantes y avisos. Cambiar una variante recompone la escena a partir del origen. Descarga los cambios que quieras conservar antes de cambiarla.
3. En **Archivo → Editar código USDA** puedes revisar y modificar el texto de la escena compuesta. **Aplicar como escena** valida el contenido y abre el resultado aplanado como un proyecto nuevo.
4. Pulsa **Ctrl+S** y elige nombre y formato. Revisa las dependencias incluidas antes de compartir el resultado.

Easy Twin guarda los cuerpos blandos y las estaciones de robots como objetos `Xform` con su transformación y atributos propios. Al abrir el USD, reconstruye la estación FANUC, el modo de bandeja del Panda y la configuración del cuerpo blando. Puedes mover los objetos y editar el material. Guarda el flujo por separado si quieres conservar el programa. Las fotos, el instante del impacto y la distribución aleatoria de las piezas no forman parte del marcador. Otros visores USD necesitan interpretar esos atributos para reconstruir los componentes.

| Formato de salida | Cuándo usarlo |
| --- | --- |
| USDZ | Para llevar la escena y sus dependencias. Incluye la capa de edición, los archivos compatibles cargados, materiales, referencias y mapas disponibles. Una carpeta puede contener más archivos de los que usa la escena. |
| Isaac Sim · Proyecto con capas (.zip) | Para trasladar las capas de una escena y los archivos compatibles que importaste manteniendo sus rutas. Descomprime el ZIP antes de abrir la capa raíz. |
| USDA | Para leer y editar el texto. El motor de OpenUSD combina las capas de una escena importada. Las texturas pueden seguir siendo externas. |
| USD y USDC binarios | Para compartir una escena binaria aplanada con el motor OpenUSD activo. Conserva las texturas externas junto al archivo. |
| USDA · Solo capa de edición | Para superponer cambios al original en sus rutas relativas. Se ofrece al abrir una escena de origen sin paquetes adicionales de catálogo. |

**Preparar un proyecto para Isaac Sim.** Abre la carpeta completa de origen para que Easy Twin pueda incluir los recursos compatibles. En [**Archivo → OpenUSD e Isaac Sim…**](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0), revisa las capas, los ejes y los enlaces pendientes. Pulsa **Guardar proyecto…** y confirma **Isaac Sim · Proyecto con capas (.zip)** en **Guardar como**. Extrae el ZIP completo y abre `EasyTwin.usda` en Isaac Sim. Si ese nombre ya existía, la nueva capa se llama `EasyTwin_1.usda` o lleva el siguiente sufijo libre.

También puedes usar `/scene.compatibility {}` y `/scene.export {"format":"isaac"}` en Copilot. La [guía de intercambio](ISAAC.md) explica cómo revisar las referencias externas, la escala, el eje vertical, los materiales y las articulaciones. La validación en Isaac Sim sigue pendiente.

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
| Revisar la seguridad de la escena | Alt + S |
| Maximizar el visor y consultar atajos | Tab y ? |

El menú de cámara permite cambiar entre perspectiva y ortográfica. Crea una cámara en **Añadir → Cámara** a partir de la vista actual. Usa **Alámbrico**, **Sólido** o **Materiales** para inspeccionar la escena.

**FPS del visor.** Junto a **WebGL** o **CPU** verás cuántos fotogramas dibuja el visor por segundo. En reposo aparece un guion (—). Para comprobar la fluidez, gira la cámara con la reproducción en pausa. La cifra puede cambiar mientras la línea de tiempo permanece en el mismo fotograma.

**Grabar el visor 3D.** Pulsa **Grabar** junto a **Simular** o abre [la fábrica en pausa con el panel de grabación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&record=1). El enlace solo abre los controles. El vídeo incluye el lienzo 3D y excluye el audio, las demás ventanas y los paneles del editor.

1. Cierra el render de imagen fija si está abierto. En **Formato**, elige **Automático**, **MP4** o **WebM** según las opciones de tu navegador. En **Frecuencia**, selecciona **24**, **30** o **60 FPS**. El rendimiento del visor determina cuántos fotogramas se capturan realmente.
2. Encuadra la cámara y pulsa **Iniciar grabación**. Para poner en marcha la línea, pulsa **Simular** o inicia la reproducción por separado. También puedes grabar un recorrido de cámara con la escena detenida.
3. Usa **Pausar grabación** antes de preparar otra vista y **Continuar grabación** al terminar. La simulación sigue su propio reloj.
4. Pulsa **Finalizar y descargar** antes de cerrar la pestaña. La aplicación conserva el vídeo en memoria y solicita el cierre automático al alcanzar 30 minutos de grabación o unos 256 MiB. En la misma pestaña, usa **Grabar → Ver último vídeo** para revisarlo.

En MP4, el vídeo conserva sus dimensiones iniciales si cambias el tamaño del visor. Las medidas impares se redondean hacia arriba para H.264. WebM captura directamente el visor. En archivos WebM de Chrome con una cabecera reconocida, Easy Twin añade la duración de la toma sin contar las pausas. Puedes ver [un recorrido MP4 de ejemplo](../examples/Nova-Cola-recorrido.mp4) con cinco cambios de cámara.

Desde la consola de Copilot o por MCP, ejecuta las órdenes de una en una. `recording.status` muestra los formatos disponibles y el estado. Deja que el visor dibuje la parte que quieres guardar entre las órdenes de inicio y pausa, y entre la reanudación y el final.

| Acción | Orden en la consola |
| --- | --- |
| Consultar el estado | `/recording.status {}` |
| Iniciar en formato automático a 30 FPS | `/recording.start {"format":"auto","fps":30}` |
| Pausar | `/recording.pause {}` |
| Continuar | `/recording.resume {}` |
| Finalizar y descargar | `/recording.stop {}` |

**Ritmo de reproducción.** Abre el menú de **fps** de la línea de tiempo para elegir 0,25×, 0,45×, 1× o 2×. Prueba `/timeline.set {"rate":1,"playing":true}` para ver un ciclo de la fábrica a velocidad normal y `/timeline.set {"rate":0.45}` para recuperar el ritmo inicial. **Impacto** usa un reloj independiente. La sala compartida sincroniza a los dos visitantes a 0,45×.

Para animar una pieza, selecciónala, sitúate en el fotograma inicial y pulsa I. Avanza, transforma la pieza y vuelve a pulsar I. Revisa la interpolación con Espacio. Ajusta la duración, los fps y el bucle en **Línea de tiempo**. En la fábrica, [**Simular**](#simular-en-nova-cola) arranca la línea con la física de Rapier y permite pasar al control manual de los robots.

## Personas en la escena

En el editor, una persona es un objeto animado que puedes situar junto a una máquina. En una [visita compartida](VISITAS.md), el modelo humano representa a alguien que está recorriendo la fábrica contigo.

1. Abre [Operarios](https://untxen.github.io/one-shot-digital-twin/?people=1) o usa **Añadir → Persona…** en tu propia escena.
2. Elige **Hombre** o **Mujer**. En **Altura con casco**, usa el deslizador o escribe de **140 a 215 cm**. La regla de la vista previa permite comparar alturas. Arrastra el modelo para girarlo. Ambos [modelos de MakeHuman](PERSONAS.md) tienen esqueleto y ropa de trabajo.
3. Prueba las seis acciones **De pie**, **Caminar**, **Correr**, **Saludar**, **Inspeccionar** y **Levantar**. Ajusta la **Velocidad** de 0,25× a 2×.
4. En **Caminar** o **Correr**, ajusta **Recorrido**. Con **0 m** la persona se mueve en el sitio. Para hacer una ida y vuelta, elige una distancia de hasta **20 m** y orienta la persona hacia un pasillo despejado. La vista previa muestra el paso en el sitio. Prueba, por ejemplo, 3 m en la escena para comprobar cómo se ve la marcha junto al transportador.
5. Pulsa **Añadir a la escena** y usa **Espacio** para reproducir o pausar. Mueve el cabezal de la línea de tiempo para examinar una postura. Selecciona la persona y en **Propiedades → Persona** pulsa **Editar persona y movimiento**. Usa **Guardar cambios** para actualizarla o **Añadir otra** para conservar la primera.

La animación sigue un recorrido programado. Comprueba visualmente el espacio disponible. Para que una carga acompañe a la mano, [ancla el objeto](#anclar-un-objeto-a-una-mano) antes de activar **Levantar**. La exportación USD guarda la geometría del personaje en la postura actual. El esqueleto y sus acciones se ejecutan en Easy Twin.

**Desde Copilot y MCP.** Para crear una operaria de 1,72 m en una escena vacía y hacerla caminar tres metros, ejecuta las líneas de una en una. La creación deja seleccionada a la persona para la orden siguiente. En estos comandos, tanto la altura como la distancia se expresan en metros.

```text
/person.create {"sex":"female","height":1.72,"action":"inspect"}
/person.set {"action":"walk","distance":3,"speed":1}
/timeline.set {"playing":true,"loop":true}
```

El campo `sex` admite `female` y `male`. En `action` puedes usar `idle`, `walk`, `run`, `wave`, `inspect` y `lift`. Para modificar una persona concreta, añade `id` a `person.set` con su nombre único, ruta o UUID.

### Tareas de los operarios

En Nova Cola, cuatro personas tienen tareas asignadas al abrir la fábrica. En la barra inferior, elige la cámara **Producción · Control de llenado**, **Calidad · Pesaje de botellas**, **CNC · Retirada de pieza** o **Almacén · Elevación de palés**. También puedes acercarte con **Caminar**. En el paseo puedes observar el trabajo. Para cambiar una tarea, vuelve al editor.

- **Producción.** La operaria de dosificación sigue la transferencia de las botellas, comprueba los volúmenes durante el llenado y señala dos indicadores en la pantalla. Avanza al fotograma 44 para ver el contador PET tras el cierre de las válvulas y al 210 para ver la velocidad de la cinta. La operaria supervisa el proceso sin accionar la máquina.
- **Calidad.** Cada 12,5 segundos de simulación, la operaria toma una de las cuatro botellas de la fila delantera de la caja. La lleva a la balanza de la mesa A03, retira la mano para leer la masa y devuelve la misma botella a su hueco. Pausa en el fotograma 84 para ver el transporte y en el 151 para leer **1,630 kg**. La lectura es nominal. El agarre usa cinemática inversa y el pesaje omite el movimiento del líquido.
- **CNC.** Tras la descarga del cobot, el operario recoge la pieza en la mesa giratoria y la lleva hasta el carro de expedición. El [traslado del bloque de aluminio](#mecanizado-y-cambio-de-pieza) sigue una trayectoria programada, sin cálculo de las fuerzas en las manos.
- **Almacén.** En el pasillo W07, el operario conduce el apilador pedestre A01 de SimReady con las manos en el timón. Transfiere las cargas de los muelles D02 y D03 a la estantería R05 en [dos turnos consecutivos](#relevo-de-pal%C3%A9s). Usa el fotograma 1080 del primer turno para ver la entrega de la carga de D02.

Para consultar las tareas desde Copilot, escribe `/person.status {}`. El campo `role` identifica el puesto. Usa `production`, `quality`, `cnc` o `warehouse`. Prueba a desactivar la tarea de dosificación, consulta su estado y vuelve a activarla con estas tres órdenes, una por mensaje.

```text
/person.task {"role":"production","auto":false}
/person.status {}
/person.task {"role":"production","auto":true}
```

Selecciona a la persona y pulsa **Propiedades → Persona → Tomar control manual**. Editar su movimiento o ejecutar `person.animate` también interrumpe la tarea automática. **Volver al puesto** recupera su postura, su altura y el recorrido del puesto. Si has anclado a la persona a otro objeto, suelta ese vínculo antes de volver.

Para programar un movimiento puntual, selecciona a la persona que creaste en una escena libre y usa `person.animate`. Envía cada paso cuando termine el anterior. El primer paso recorre dos metros en línea recta y conserva la posición de llegada. El segundo inicia el gesto de inspección desde ese punto.

```text
/person.animate {"action":"walk","seconds":1.9,"distance":2,"speed":1}
/person.animate {"action":"inspect","seconds":2}
```

El campo `seconds` acepta de 0,1 a 120 segundos. `distance` se mide en metros, admite hasta 20 y solo se usa con `walk` o `run`. Si quieres dirigir la orden sin depender de la selección, incluye el `id` de la persona.

### Anclar un objeto a una mano

Usa [**Física → Clamp · Anclaje…**](https://untxen.github.io/one-shot-digital-twin/?panel=clamp) para que una herramienta siga la mano de una persona, una pieza viaje con el extremo de un robot o una carretilla se mantenga en el suelo al girar.

1. En **Objeto a anclar** selecciona la herramienta o la carga. En **Sigue a** busca por nombre o ruta a la persona o el objeto que guiará el movimiento.
2. Para una persona, elige **Origen**, **Mano izquierda** o **Mano derecha**. En **Movimiento**, usa **Rígido** para copiar posición y giro, **Solo posición** para conservar la orientación de la carga o **Con ruedas** para mantener la altura y girar solo sobre el eje vertical.
3. Deja **Mantener desplazamiento** activado si ya has colocado los objetos. Desmárcalo para alinear los puntos al unirlos. En **Puntos de ajuste**, cambia las coordenadas del objeto y del ancla en sus ejes locales. En la mano, +Z apunta a los dedos y +Y al pulgar.
4. Pulsa **Anclar**. Para cambiar el ajuste, selecciona el vínculo en **Anclajes** y pulsa **Actualizar**. **Soltar** deja el objeto en la posición alcanzada.

**Ejemplo desde Copilot o MCP.** En una escena nueva con unidades en metros, envía una orden cada vez. Crea una esfera de 4 cm, únela a la mano derecha de Eva e inicia el saludo.

```text
/object.create {"type":"sphere","name":"Testigo","scale":[0.04,0.04,0.04]}
/person.create {"name":"Eva","sex":"female","height":1.7,"action":"idle"}
/clamp.attach {"id":"Testigo","anchor":"Eva","hand":"right","mode":"rigid","keepOffset":false,"offset":[0,0,0.06]}
/person.animate {"id":"Eva","action":"wave","seconds":2.3}
/clamp.list {}
/clamp.release {"id":"Testigo"}
```

`point` indica el punto local del objeto, `localAnchor` el de la mano o el ancla y `offset` la separación en los ejes del ancla. Usa las unidades del documento. Los modos son `rigid`, `point` y `ground`. El vínculo es cinemático, admite deshacer y se conserva en memoria durante la sesión. La jerarquía permanece intacta y la exportación USD guarda la pose sin añadir una articulación física.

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

### Cuerpos blandos

1. Elige **Añadir → Ensayos completos → Pelota deformable** o **Tope de goma**. También puedes abrir [la pelota](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball) o [el tope](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=bumper). Con **Física → Cuerpos blandos** puedes seleccionar un objeto existente o añadir otro en el mismo visor.
2. Prueba **Caucho**, **Silicona** o **Espuma**. Ajusta la **Rigidez** y la **Amortiguación** de 0 a 100 %, la **Altura de caída** de 0,10 a 1,20 m y la **Masa en caída** de 0,20 a 3 kg. La masa corresponde a la pelota o al impactador que cae sobre el tope de base fija. **Mostrar banco de ensayo** controla la representación del banco.
3. Pulsa **Soltar**. Cambia la velocidad de 0,1× a 2×, pausa o arrastra el cursor de la gráfica. Activa **Deformación** para ver en qué zonas cambia más la forma. **Ir al máximo** salta al pico de la magnitud seleccionada.
4. Escoge **Compresión**, **Fuerza de contacto** o **Energía disipada**. Pulsa **Fijar curva**, cambia la amortiguación y compara el nuevo ensayo con la curva anterior. El panel también indica la altura de rebote. **Exportar CSV** descarga tres segundos de datos a 120 Hz, con la compresión como fracción y el rebote en metros.

Para repetir el ensayo, selecciona el cuerpo y abre **Flujos → … → Ensayo de cuerpos blandos**. Si no has seleccionado un cuerpo blando al cargar la plantilla, el primer nodo crea un tope de goma en cada ejecución. Avanza paso a paso para consultar la compresión, la fuerza y la energía.

Para configurarlo a mano, añade **Crear cuerpo blando** (`soft.add`) y guarda la salida en `pieza`. En **Material deformable** (`soft.configure`) y **Ensayar impacto** (`soft.run`), usa `$pieza.id` como objeto. La rigidez y la amortiguación del flujo van de 0 a 1. Guarda el ensayo como `impacto` y conecta una condición que compare `$impacto.peakCompression` con `0.30` para detectar más de un 30 % de compresión. **Medir deformación** (`soft.read`) consulta el estado y los máximos.

El modelo calcula la compresión axial y la expansión lateral de un sólido de revolución. La pelota cae sobre su plano local y el tope recibe un impacto vertical. Los ajustes de material son orientativos. Los objetos que coloques alrededor no participan en el contacto de este ensayo.

### Apilado de cajas y amortiguadores

Abre [Apilado de cajas](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=stack) o [Amortiguadores](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=isolation). Para volver a un ensayo de tu escena, selecciona el objeto y entra en **Física → Cuerpos blandos**.

**Añadir → Ensayos completos → Apilado de cajas**. Pulsa **Apilar**. La primera caja descansa en el palé y las siguientes caen una a una. En **Compresión inferior** se ve cuánto recupera la caja de abajo tras cada impacto. **Pliegue permanente** indica el acortamiento irreversible de esa caja y **Acortamiento total** suma los milímetros perdidos en toda la pila. La fuerza en la base se mide en N. El modelo supone una carga vertical centrada y permite que las cajas pierdan el contacto. No calcula vuelcos ni deslizamientos.

Prueba dos cajas, pulsa **Fijar curva** y aumenta la cantidad a cuatro. Con los demás ajustes iniciales, la compresión máxima inferior pasa aproximadamente del 11,7 % al 22,4 %. Arrastra el cursor de la gráfica para comparar el mismo instante en las dos curvas. Usa **Quitar** para establecer otra referencia.

**Añadir → Ensayos completos → Amortiguadores**. Pulsa **Arrancar**. Una masa suspendida sobre cuatro apoyos iguales recibe la excitación de un rotor desequilibrado. En **Fuerza transmitida**, fija la curva a 630 r/min y repite a 1 200 r/min. Con los ajustes iniciales, la frecuencia natural es de unos 10,1 Hz, cerca de las 10,5 vueltas por segundo del primer ensayo. La transmisibilidad compara amplitudes de fuerza en régimen. Por encima del 100 % el apoyo transmite una fuerza mayor que la excitación. El modelo considera solo movimiento vertical desde el equilibrio estático y velocidad constante. El visor amplía el desplazamiento 20 veces y la gráfica indica los milímetros reales del cálculo.

**Programar el ensayo**. Selecciona la pila o el conjunto de apoyos antes de abrir **Flujos → … → Ensayo de cuerpos blandos**. La plantilla ejecuta `soft.run` y consulta `soft.read`. Para crear el objeto en el propio flujo, configura `soft.add` según esta tabla.

| `mode` | Campos de `soft.add` | Resultados para una condición |
| --- | --- | --- |
| `stack` | `count` de 2 a 6 cajas, `mass` de 2 a 24 kg por caja, `height` de 0,02 a 0,28 m de caída, `stiffness` y `damping` de 0 a 1 | `compression`, `peakCompression` y `permanent` son fracciones de 0 a 1 en el flujo. Para comprobar un 20 % de compresión máxima, compara `$impacto.peakCompression` con `0.20`. |
| `isolation` | `mass` de 40 a 160 kg, `rpm` de 180 a 1 500 r/min, `stiffness` de 20 a 180 kN/m por apoyo, `damping` de 5 a 50 %, `unbalance` de 0 a 10 000 g·mm | `$impacto.peakTravel` en mm, `$impacto.peakTransmitted` en N y `$impacto.transmissibility` en %. Para un amortiguamiento del 8 % escribe `8`. |

### Physical AI en una escena

- **FANUC**. Centra la vista en una zona libre y elige **Añadir → FANUC · AI**. La [estación de ejemplo](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0) incluye cinta, caja, cámara RGB-D y palé. Mantén su escala original. Abre **Física → Physical AI** con la estación seleccionada. Usa **Robot** para avanzar paso a paso, **Flujo** para editar el grafo y **Supervisión** para comparar la trayectoria prevista con el recorrido. Tras depositar la caja, pulsa **Repetir ensayo**.
- **R03 en Nova Cola**. En la [instalación existente](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0), la pestaña del flujo se llama **Línea 07**. Prueba un giro inicial de +18° o −18°. Cosmos localiza la caja y la profundidad simulada permite calcular la posición y el giro. Si la condición `$detection.found` es verdadera, **Calcular movimiento** pide el plan a cuRobo. Si falla la detección, se detiene la recogida. **Reanudar línea** devuelve el control a la animación tras el depósito.
- **Panda**. En **Añadir → Panda** elige [Mezcla de 50 piezas](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla), [Piezas por forma](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas) o [Piezas por color](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=color). Pulsa **Añadir Panda**. En **Propiedades → Panda · Physical AI** puedes ver la cámara de muñeca, mezclar piezas, reiniciar o volver al flujo. Para probar otra bandeja añade otro Panda y selecciónalo antes de ejecutar.

En el flujo del Panda, pulsa **Ejecutar un paso** para observar, fotografiar, analizar, calcular el movimiento, recoger y depositar. Cambia la instrucción en **Panda · Analizar con IA**. El campo `engine` admite `local` para filtrar los píxeles en el navegador o `codex` para enviar la foto numerada y la instrucción tras pulsar **Conectar Codex**. El cuarto paso calcula el giro de la pinza para la primera pieza elegida. En **Panda · Depositar**, usa `slot` de 1 a 3 o 0 para el primer hueco libre.

El Panda supone una sola capa de piezas y simula el agarre. El plan de R03 considera la geometría prevista de la estación. Comprueba el espacio alrededor de cada célula cuando añadas otros objetos. Todas las maniobras son simuladas. [Guía de Physical AI en inglés](PHYSICAL-AI.md).

### Preparar una escena

En **Propiedades → Física → Comportamiento** elige **Rígido**. Elige **Dinámico** para una carga que deba caer, **Estático** para un apoyo o **Cinemático** para un cuerpo guiado. Selecciona caja, esfera o envolvente convexa como colisionador. Ajusta masa en kg, fricción y rebote. En **Física → Ajustes de simulación** configura la gravedad en unidades de escena por segundo al cuadrado y el plano de suelo opcional de la vista previa.

En **Física → Añadir articulación** elige los cuerpos A y B y los anclajes locales. Puedes fijar un extremo al mundo. Hay juntas fijas, revolutas, prismáticas y esféricas. Los motores de giro trabajan en grados y los lineales en unidades de escena. Comprueba eje, límites, objetivo del motor y contactos entre cuerpos vinculados.

### Simular en Nova Cola

En la [fábrica de demostración](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0), pulsa **Simular**. La línea arranca aunque la reproducción estuviera en pausa. Las máquinas siguen su ciclo y Rapier calcula los contactos de las cargas dinámicas.

| Acción en el editor | Consola de Copilot | Efecto |
| --- | --- | --- |
| **Simular** | `/simulation.start {}` | Inicia el ciclo automático con física. |
| **Control de ejes** | `/simulation.start {"manual":true}` | Pausa el ciclo en el fotograma actual para [mover un robot](#mover-un-robot) por ejes o por cinemática inversa. También puedes iniciar la simulación en este modo. |
| **Reanudar línea** | `/simulation.start {"manual":false}` | Recupera la trayectoria programada en ese fotograma y continúa el ciclo. |
| **Detener** | `/simulation.stop {"keep":false}` | Termina la simulación y descarta la prueba manual. |

`robot.info` consulta los ejes sin interrumpir la línea. Las órdenes `robot.axis`, `robot.tool` y `robot.ik` toman el control manual automáticamente. Una [señal aplicada a un eje](SENALES.md#control-de-ejes-en-nova-cola) también pausa el ciclo. Si la señal sigue activa, quita la asignación antes de reanudar para que la lectura siguiente no vuelva a pausarlo.

El cambio entre línea automática y control manual es específico de Nova Cola. En el brazo de aprendizaje y los demás USD, **Simular** activa directamente la física y los controles disponibles según las juntas de la escena.

### Mover un robot

1. Selecciona la cadena y pulsa **Simular**. En Nova Cola pulsa además **Control de ejes**. El editor construye una cadena a partir de las relaciones y marcos de las juntas existentes. Si el activo solo contiene geometría, define primero las juntas.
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

## Alcance de los robots

En [Alcance de robots](https://untxen.github.io/one-shot-digital-twin/?reach=1) puedes comparar las cúpulas de los cuatro FANUC de la línea y el Syncro10 del taller. En **Vista → Alcance de robots…**, activa una casilla por brazo o usa **Mostrar todos** y **Ocultar todos**. También puedes seleccionar el brazo o cualquiera de sus eslabones y cambiar **Propiedades → Alcance del robot → Mostrar cúpula**. El inspector indica el radio en metros y el método de cálculo. La superposición está disponible tanto en el visor CPU como en el visor WebGL.

El radio suma una estimación del alcance del brazo y la distancia hasta el centro de la herramienta. En la escena de ejemplo, los cuatro FANUC muestran 2,433 m con la herramienta de 0,383 m y el Syncro10 muestra 1,49 m con la herramienta de 0,19 m. Para una cadena importada, el [cálculo del alcance](../src/robots/robot-reach.js) utiliza las juntas, las longitudes de los eslabones y la herramienta detectada.

La cúpula ayuda a comparar ubicaciones. No garantiza que un punto interior sea alcanzable con una orientación determinada. Tampoco representa distancias de seguridad. Comprueba los límites de las articulaciones y las posibles interferencias durante el movimiento.

Desde Copilot o MCP, consulta la lista de robots con `robot.reaches` y usa `robot.reach` con `enabled`. Puedes indicar el `id` de un brazo concreto o `all` para cambiar la visibilidad de todos.

```text
/robot.reaches {}
/robot.reach {"all":true,"enabled":true}
/robot.reach {"all":true,"enabled":false}
```

## Cintas transportadoras

Abre la [prueba de transporte](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor) o usa **Física → Prueba de transporte**. En `Cinta_A05` hay dos cajas de 10 kg. Una descansa sobre los rodillos y la otra cae desde 68 cm. Solo empiezan a avanzar al tocar la cinta, que se mueve a 0,86 m/s con una fricción de 0,57. Cuando las cajas se apoyen contra el tope, prueba −0,86 m/s para verlas volver. Detén la simulación y pulsa **Simular** para repetir la caída.

1. Selecciona la malla o el grupo de la cinta. Abre **Física → Cinta transportadora…** y comprueba la **Superficie** elegida. La base admite un cuerpo fijo o cinemático con forma de colisión **Caja**. Si falta el cuerpo, el editor crea una base fija.
2. Elige un eje local X, Y o Z tangente a la cara superior. La velocidad admite de −20 a 20 m/s. Un valor negativo invierte el sentido y una velocidad de cero frena la carga mientras conserve el contacto. La fricción de la banda admite de 0 a 2.
3. Pulsa **Aplicar**, sitúa una caja con cuerpo rígido dinámico sobre la cinta y pulsa **Simular**. Vuelve a abrir la configuración mientras se mueve. Usa **Invertir sentido**, **Motor → Detenido** o **Valores iniciales** y confirma con **Aplicar**. Para añadir otra cinta, detén primero la simulación.

**Prueba desde Copilot o MCP.** Guarda tus cambios antes de abrir el banco de pruebas. Envía las órdenes una a una y espera a que las cajas lleguen al tope antes de invertir la marcha.

```text
/conveyor.demo {"play":true}
/conveyor.list {}
/conveyor.set {"id":"Cinta_A05","enabled":true,"speed":-0.86,"axis":"X","friction":0.57}
/conveyor.set {"id":"Cinta_A05","reset":true}
```

El motor de física calcula impulsos de fricción en los contactos a 120 Hz. Las cargas que pierden el contacto conservan la inercia. En Nova Cola, las cajas de producción siguen el guion para coincidir con las recogidas de los robots. Puedes añadir una carga dinámica a siete tramos de rodillos para probar el arrastre.

| Zona de la fábrica | Superficies de transporte |
| --- | --- |
| Alimentación | `Entrada_Preformas` y `Entrada_Cartones` |
| Embalaje | `SimReady_A05_Entrada_lateral`, `SimReady_A05_Encajonado`, `SimReady_A05_Flejado` y `SimReady_A05_Salida` |
| Paletizado | `Cinta_paquetes` |

**Intercambio OpenUSD.** Al guardar, Easy Twin escribe los atributos personalizados `axis:conveyor:enabled`, `axis:conveyor:axis`, `axis:conveyor:speed` en m/s y `axis:conveyor:friction`. Cuando corresponde, añade las semidimensiones y el desplazamiento de las cajas de colisión. Al reabrir el archivo en Easy Twin puedes volver a simular las cintas. En otros visores, la geometría puede verse sin que se reproduzca el arrastre.

El [proyecto de Nova Cola para Isaac Sim](ISAAC.md) incorpora además una superficie móvil PhysX por cada cinta. Los ocho transportadores conservan su velocidad en el eje local y la cinta PET incluye el avance y las paradas programadas. Comprueba con una caja dinámica el efecto de la fricción en Isaac Sim. La secuencia de control de Easy Twin sigue en el editor.

**Envases PET.** En `Cinta_envases_indexada`, la línea avanza 16 veces por ciclo. Cada paso de 984 mm equivale a tres puestos de 328 mm. El [modelo de contacto longitudinal](../src/factory/logistics/bottle-conveyor.js) calcula la tracción en pasos de hasta 1/120 s con una fricción nominal de 0,55. La pinza mantiene su trayectoria programada al recoger los envases. Las guías limitan su movimiento al eje X. El modelo omite vuelcos individuales y fuerzas de cierre de la pinza.

Pulsa **Reproducir** para ver el transporte guiado. Reduce la fricción para observar el deslizamiento. Si la fila se retrasa, la línea espera a que el envase llegue a su posición. La marcha atrás queda limitada al inicio del paso actual. Con **Simular**, la línea avanza y la cinta también arrastra las cargas dinámicas que hayas añadido. El USDZ conserva las claves del ciclo nominal.

## Cableado eléctrico

Estas conexiones se dibujan en una capa aparte de las [mangueras animadas de los robots](#cableado-de-los-brazos). Abre [el ejemplo de Nova Cola](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1) o ve a **Archivo → Cableado eléctrico · EPLAN…** y pulsa **Nova Cola**. El [CSV de demostración](../examples/Nova_Cola_07_EPLAN.csv) incluye 147 conductores de 40 cables, 41 objetos y 40 recorridos trazados manualmente. Es un ejemplo ficticio para seguir conexiones en 3D. El visor omite el cálculo y la validación de la instalación eléctrica.

1. Alterna **Escena**, **Ambos** y **Solo cables**. Filtra por `W-FILL-01` y selecciona `NC07-FILL-01-1` para aislar el conductor. Comprueba en la ficha que va de `Armarios_PLC`, borne `X310:1`, a `Terminal_FILL`, borne `X1:1`. En **Solo cables** se indican el origen y el destino del conductor elegido. El grosor dibujado se adapta al zoom.
2. Pulsa **Importar archivo** o suelta la lista en el panel para cargar datos propios. Elige un extremo, busca el objeto de la escena por nombre o ruta, ajusta el desplazamiento XYZ en metros según los ejes locales y pulsa **Vincular**. Se representan las conexiones con los dos extremos resueltos.
3. Si dispones de una ruta, añade la columna opcional **Ruta XYZ (m)**. Es una extensión de Easy Twin con los puntos en coordenadas mundiales de la escena, incluidos los extremos. Por ejemplo, `[[0,0,1],[0,2,1],[1,2,1]]` define dos tramos. Sin esa información, la ruta es orientativa.
4. Usa **Lista CSV** para exportar las conexiones o **Proyecto JSON** para guardar también las rutas y los vínculos a los objetos. Puedes recuperar el JSON con **Importar archivo**. El proyecto de cableado se guarda aparte del USD.

Para consultar el ejemplo desde Copilot o MCP, abre Nova Cola y envía estas órdenes una a una. Guarda primero el cableado de tu sesión si quieres conservarlo. La primera orden carga la lista de demostración.

```text
/wiring.demo {}
/wiring.filter {"mode":"only","cable":"W-FILL-01"}
/wiring.list {"limit":10}
/wiring.focus {}
/wiring.export {"format":"json"}
```

Para reasignar un borne, copia `sourceKey` o `targetKey` de la fila devuelta por `wiring.list` en el campo `endpoint` de `wiring.bind`. Por ejemplo, `Armarios_PLC:X310:1` identifica el origen de la primera conexión. Usa el UUID del objeto de destino en `id` y, si hace falta, un vector `offset` en metros según los ejes locales. `wiring.list` admite hasta 50 filas por página.

### Preparar una lista en EPLAN

En EPLAN 2025, si tu módulo admite la función, prepara un esquema con una fila por conexión y encabezados de columna. Selecciona el proyecto o sus funciones y abre **Fichero → Exportar → Datos de fabricación → Datos de fabricación → Rotulaciones**. Puedes usar una salida de texto o de Excel. [Procedimiento oficial de EPLAN](https://www.eplan.help/es-ES/Infoportal/Content/Plattform/2025/Content/htm/labelgui_h_beschriftungausgeben.htm) · [Formatos de salida](https://eplan.help/en-us/Infoportal/Content/Plattform/2025/Content/htm/labelgui_k_start.htm).

| Elemento | Qué admite Easy Twin |
| --- | --- |
| Columnas mínimas | **Origen** y **Destino**, [propiedades de EPLAN 31019 y 31020](https://www.eplan.help/es-ES/Infoportal/Content/Plattform/2025/Content/htm/properties_o_main.htm) |
| Otros datos | Designación de conexión, cable, bornes de origen y destino, función, color, potencial, sección y longitud |
| Texto | CSV, TXT o TSV separados por comas, punto y coma o tabuladores. UTF-8, Windows-1252 y UTF-16 |
| Hoja de cálculo | Primera hoja visible de XLSX con las columnas necesarias. Se omiten las fórmulas y sus resultados almacenados |
| Límites | 8 MiB por lista de conexiones, 2.000 conexiones y 64 puntos por ruta. Los proyectos JSON de Easy Twin admiten hasta 32 MiB. |

Para archivos `.elk` o copias `.zw1`, prepara primero la lista desde EPLAN. Si tienes una hoja `.xls`, guárdala en XLSX o CSV.

## Revisión de seguridad

Pulsa **Alt+S** o el botón **Análisis de seguridad** con un escudo, a la derecha de **Flujos**. También puedes usar **Copilot → Seguridad** o **Física → Revisión de seguridad…**. Para practicar, entra en [la revisión de una celda robotizada](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots) y localiza el acceso de la zona de paletizado.

Detén la simulación si está activa. Elige el modo antes de analizar y pulsa el botón que corresponda al perfil seleccionado, por ejemplo **ISO 10218 · Robots y celdas**, o al conjunto de los nueve perfiles.

| Modo | Perfil elegido | Informe conjunto |
| --- | --- | --- |
| **Sin IA** (predeterminado) | **Analizar escena sin IA** | [**Analizar los 9 perfiles sin IA**](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1) |
| **Con IA · Copilot** | **Analizar escena con IA** | **Analizar los 9 perfiles con IA** |

En ambos modos el navegador aplica reglas deterministas a la pose actual. Las reglas no interpretan la nota de contexto. **Sin IA**, la nota queda disponible para revisión manual y el análisis no transmite datos.

Para usar **Con IA · Copilot**, [configura Codex o Claude Code en el PC](#elegir-proveedor-y-modelo). Solo al pulsar un botón de análisis con IA se envían el informe y la nota de contexto como texto al proveedor elegido. La revisión usa una sesión aislada de solo lectura, sin imágenes ni herramientas. Si la consulta falla, el panel conserva e identifica el informe local sin IA. Ni los enlaces ni los comandos de seguridad solicitan una revisión a la IA.

1. En el informe conjunto, los hallazgos comunes se cuentan una vez. Filtra por perfil y por estado, **Observados** o **Por verificar**. La descarga incluye los nueve perfiles.
2. En un hallazgo con ubicación, pulsa [**Ver en escena**](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2). El visor destaca la zona con una superposición roja pulsante. Pulsa **Anterior** o **Siguiente** para recorrer los puntos con ubicación. Usa **Volver al informe** para recuperar la lista. En **Ir al hallazgo**, elige directamente un número del informe. Los puntos con el icono de documento se abren en el texto y carecen de posición en la escena. Por ejemplo, ver una puerta en el modelo 3D no demuestra cómo actúa el enclavamiento en la máquina real.
3. Consulta **Fuentes del perfil** y las evidencias pendientes. Pulsa **Markdown** para descargar el informe o **Imprimir** para archivarlo en PDF si el navegador lo permite. Estas opciones funcionan sin una cuenta de IA.
4. En los hallazgos que admiten una propuesta, pulsa **Ver borrador 3D**. Revisa los paneles de resguardo y los marcadores. Puedes **Descartar y volver al informe** o confirmar con **Añadir borrador a la escena**. Si modificas la escena, repite el análisis.

| Perfiles disponibles | Opciones del panel |
| --- | --- |
| Maquinaria y robótica | ISO 12100 para riesgos de maquinaria, ISO 10218 para robots y celdas, ISO 14120 y 14119 para resguardos |
| Control y logística | ISO 13849 e IEC 62061 para mando seguro, ISO 3691-4 para vehículos sin conductor |
| España y Unión Europea | Máquinas y uso laboral |
| Ciberseguridad | IEC 62443 para tecnología operacional, NIS2 y NIST CSF 2.0 como perfiles independientes |

Los [criterios y enlaces de los nueve perfiles](../src/safety/safety-rules.js) se incluyen con la aplicación. La [inspección de la escena](../src/safety/safety-audit.js) utiliza nombres, metadatos y geometría. Un objeto mal identificado o ausente del modelo puede alterar el resultado.

En la consola de Copilot o por MCP, usa `/safety.audit {"profile":"all"}` para el análisis conjunto o elige un perfil como en el ejemplo. `safety.report` devuelve Markdown o JSON. `safety.locate` usa el número original del hallazgo, desde 1, incluso al filtrar la lista.

```text
/safety.profiles {}
/safety.audit {"profile":"robots","context":"Celda de paletizado de Nova Cola"}
/safety.report {"format":"markdown"}
/safety.report {"format":"json"}
/safety.report {"index":1}
/safety.locate {"index":1}
```

**Alcance.** El informe ayuda a preparar una revisión. No certifica la seguridad o el cumplimiento normativo ni sustituye la evaluación de la instalación real.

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
| Calcular una imagen fija | Pausa la reproducción, detén la simulación si está activa y abre **Vista → Render CPU o GPU**. Elige motor, anchura y calidad. Cierra el cálculo con la X o Esc. |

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

La [guía de señales](SENALES.md) detalla instalación, direcciones, tipos de dato y calidad. Los perfiles industriales permiten **leer** datos de equipos y aplicarlos a la simulación de la pestaña.

Para una prueba sin equipo, abre [el brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm). En **Señales → Banco de pruebas** elige `Robot.J1`, escribe `giroDemo` como variable, selecciona **Eje del robot** y el destino `/World/Articulaciones/Giro_base`. Pulsa **Asignar** y **Simular**. Comprueba la calidad en la tabla. El destino también puede ser una coordenada, una rotación, la visibilidad de un objeto, la intensidad de una luz o una variable para el flujo.

En Windows usa **scripts/windows/Preparar conexiones.cmd** para instalar los controladores en `.telemetry` y abrir la app. Con Python 3.11 o 3.12 y las bibliotecas instaladas, ejecuta `python server/industrial/opcua_demo.py` en otra consola para iniciar el servidor sintético. Crea un perfil OPC UA con `opc.tcp://127.0.0.1:4862/Nova/`, pulsa **Conectar** y navega por **Objects → NovaCola → FANUC → J1**. La variación de este nodo se ha comprobado en el eje virtual del navegador. Cierra el servidor de ejemplo con Ctrl+C.

MQTT y Modbus TCP cuentan con pruebas frente a servicios locales de ejemplo. EtherNet/IP se orienta a tags de controladores Logix. EtherCAT se consulta a través de variables expuestas por un maestro TwinCAT con ADS. Ambos requieren validación con equipos físicos. El generador y WebSocket JSON seguro funcionan también desde la web.

Las asignaciones se recuerdan por nombre de escena en el navegador. **Guardar JSON** y **Cargar** permiten trasladar perfiles y asignaciones sin contraseñas. El archivo puede contener direcciones de red. Revísalo antes de compartirlo y verifica los destinos antes de conectar.

### Conectar un modelo remoto

Usa el perfil [Modelo remoto](MODELO-REMOTO.md) para vincular variables de una simulación que se ejecuta en otro proceso. Para hacer una prueba, inicia el depósito de ejemplo con `python server/models/model_server.py`. En **Señales**, pulsa **+** y elige **Modelo remoto** en **Protocolo**. Escribe la URL base, por defecto `http://127.0.0.1:4197`. Si el servidor solicita un token, introduce solo su valor. Pulsa **Conectar** y busca la variable que quieras asignar.

Para cambiar el valor de una entrada del modelo, el servidor debe autorizarlo con `--allow-inputs`. Selecciona la entrada y pulsa **Enviar al modelo**. Los parámetros y las salidas siguen siendo de solo lectura. Esta opción solo afecta al modelo remoto. Los comandos MCP para explorar y leer señales mantienen el acceso de lectura.

## Modelos FMI y FMU

Abre **Modelos FMI** en la barra superior. En **Bloques**, prueba [Filtros en paralelo](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks). En **Ecuaciones**, prueba [Depósito de llenado](https://untxen.github.io/one-shot-digital-twin/?model=tank) o [Motor de la cinta](https://untxen.github.io/one-shot-digital-twin/?model=motor). Pulsa **Paso** para avanzar un intervalo o **Probar** para iniciar una vista previa aislada. En **Monitor** puedes comparar dos variables en la misma escala y descargar las muestras con **CSV**.

- **Bloques.** Arrastra los nodos y conecta una salida a una entrada haciendo clic en cada puerto o arrastrando entre ambos. Puedes eliminar conexiones, editar los parámetros y consultar las ecuaciones. En el [ejemplo de filtros](FMI.md#filtros-en-paralelo), la señal inicial de 1 alimenta un paso bajo y un paso alto de primer orden, ambos con corte a 0,5 Hz y paso de integración de 0,005 s. Compara las curvas `baja` y `alta`. Abrir la demo conserva el modelo guardado hasta que edites el ejemplo.
- **Ecuaciones.** Crea entradas, parámetros, estados y salidas. En un estado se escribe la derivada por segundo y en una salida el valor calculado. El integrador Runge–Kutta de cuarto orden acepta hasta 48 variables y pasos de 0,0001 a 1 s. **Validar y aplicar** reinicia el modelo y guarda su definición en el navegador.
- **Enlaces 3D.** Una entrada puede leer una variable de **Señales**. Los estados y las salidas pueden mover un eje, transformar un objeto o cambiar su visibilidad o la intensidad de una luz. Ajusta ganancia y sesgo y pulsa **Simular en 3D**. El modelo vinculado espera a que la simulación física esté activa. Los enlaces se borran al cambiar de escena.
- **Interfaz FMI.** Abre una FMU o su archivo `modelDescription.xml` para examinar las variables de FMI 2.0 o 3.x. Las FMU externas se inspeccionan sin ejecutar DLL ni descompilar código. Las FMU creadas en Easy Twin incluyen las ecuaciones editables que utiliza el navegador.
- **Exportación.** **JSON** guarda la definición. **Exportar FMU** crea un paquete FMI 2.0 Co-Simulation con fuente C y sin binarios precompilados. Ambos formatos conservan el diagrama de Easy Twin para volver a abrirlo con **Abrir FMU / JSON**. La ejecución externa necesita un importador que compile el código o una compilación previa para la plataforma de destino.

Descarga [Filtros.model.json](../examples/Filtros.model.json) o [Filtros.fmu](../examples/Filtros.fmu). La FMU pasó la validación de FMPy y se comprobó su código C compilado a WebAssembly. La [guía de modelos](FMI.md) incluye una prueba de enlace con el brazo y los resultados de referencia. La [cuba del MiR](LEEME.md#agua-en-movimiento) utiliza su propio modelo de oleaje.

## Flujos y Structured Text

- En **Flujos**, pulsa **Línea 07** y **Ejecutar** o abre [el ciclo completo](https://untxen.github.io/one-shot-digital-twin/?program=line). Puedes avanzar un nodo cada vez. **Detener flujo** interrumpe el programa y detiene una simulación iniciada por él. Las ediciones ya efectuadas persisten.
- Para animar una inspección, abre [el flujo de la operaria](https://untxen.github.io/one-shot-digital-twin/?demo=factory&program=operario) o usa **Flujos → Operaria**. Pulsa **Ejecutar** o **Ejecutar un paso**. El [archivo de ejemplo](../examples/operario.axisflow.json) crea a Ana, centra la cámara en la pasarela y enlaza **Caminar → Inspeccionar → Saludar → Reposo**. Los cuatro bloques de movimiento reciben el identificador `$persona.id` del primer nodo.
- En **Animar persona** (`person.animate`), elige la persona y ajusta **Animación**, **Duración (s)** y **Velocidad (×)** de 0,25× a 2×. Para caminar o correr, puedes añadir **Distancia (m)** en línea recta. En el bloque **Caminar** prueba a cambiar los 2 m por 1 m manteniendo los 1,9 s del paso. Las acciones disponibles son `idle`, `walk`, `run`, `inspect`, `wave` y `lift`.
- Para practicar el control por realimentación, abre **Archivo de flujo → Depósito · FMI y ST** o el [ejemplo de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit). Pulsa **Ejecutar** y luego **Modelos FMI**. En el monitor, elige `nivel`. El flujo avanza 20 veces el depósito en intervalos de 0,5 s y ajusta la válvula en función del umbral del 40 %. Consulta la [receta y los resultados](FMI.md#cerrar-el-lazo-de-control).
- Pulsa una caja, modifica sus parámetros y elige **Aplicar**. **Nodo** inserta una acción. Arrastra las cajas y conecta una salida con una entrada. Pulsa una flecha para quitar la unión. Desplaza el fondo y usa la rueda para acercar o alejar el grafo.
- El menú de archivo de flujo permite crear, importar, descargar o recuperar el programa anterior y el [ejemplo del brazo](../examples/brazo.axisflow.json). El navegador conserva el último grafo en este origen. Descárgalo antes de sustituirlo.
- Cada programa de Axis Flow v1 contiene `version`, `name`, `start` y una lista `nodes`. Cada nodo tiene un `id` único, `command` y `params`. El campo `next` identifica el siguiente nodo. Su ausencia termina esa rama. `x` e `y` sitúan las cajas. `as` guarda el resultado. Usa `$variable.campo`, `$resultado.axes.0.value` o `$$` para un dólar literal.
- `flow.set` y `flow.add` gestionan variables. `flow.if` compara mediante `eq`, `ne`, `lt`, `le`, `gt` o `ge`. La primera salida toma `next` y la alternativa, `otherwise`. Para `flow.repeat` conecta el final del cuerpo al nodo de repetición y utiliza la segunda salida al cumplir `count`. `flow.wait` introduce una espera y `flow.monitor` observa impactos.
- `signal.read` proporciona `value`, `quality` y `stamp`. Antes de calcular una receta, comprueba la calidad. El nodo `flow.st` acepta entradas JSON, asignaciones y decisiones en un subconjunto de Structured Text. Consulta la [receta](../examples/linea.st), la [parada](../examples/parada.st) y la [referencia del intérprete](LINEA.md).

El lenguaje **Structured Text** de un nodo admite asignaciones `:=`, bloques `IF / THEN / ELSE / END_IF`, números, booleanos, comparaciones, operadores aritméticos y lógicos, `MOD`, `ABS`, `MIN`, `MAX` y `LIMIT`. Cada instrucción termina en punto y coma. También puedes declarar variables tipadas y bloques de función, usar `ELSIF` y `CASE` o crear instancias de temporizadores, detectores de flanco y contadores. El estado se conserva entre ciclos del mismo nodo. Los programas declarados admiten hasta 65 536 caracteres y 16 384 tokens. Los fragmentos sin declaraciones conservan el límite de 8 192 caracteres y 1 024 tokens. [Guía del editor ST](STRUCTURED-TEXT.md) · [Práctica de bloques](https://untxen.github.io/one-shot-digital-twin/?guide=function-block&lang=es).

Un flujo admite hasta 150 nodos y 1000 pasos por ejecución. Las esperas y los movimientos individuales duran hasta 120 segundos. Los nodos ST se interpretan en el navegador y sirven para cálculos locales. El editor no ejecuta programas IEC completos, JavaScript arbitrario ni flujos anidados. Python se utiliza para los conectores industriales locales.

### Herramientas del robot

![Pinza flexible siguiendo un anillo en el editor de la fábrica](../examples/agarre-en-fabrica.jpg)

1. Selecciona un robot y pulsa **Cambiar** en **Propiedades → Herramienta del robot**. En el panel R03, pulsa **Cambiar herramienta**. También puedes elegir el robot desde **Física → Herramientas del robot**.
2. El [catálogo](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog) consulta SimReady Central al abrirse. Filtra por publicador o escribe el modelo. **Actualizar catálogo** vuelve a pedir todas las páginas de resultados. La pestaña **Easy Twin** contiene las herramientas propias de la aplicación.
3. En una pinza nueva, **Eje hacia la punta** permite corregir el eje de aproximación y **Giro** rota la herramienta sobre la brida. Prueba con la OnRobot RG2, eje +Z y giro de 90°. Pulsa **Montar herramienta**. Puedes deshacer y rehacer el cambio. El proyecto conserva la referencia al paquete, su revisión y la orientación.
4. En el [Panda con 2F-85](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=2f-85&detail=1), pulsa **Ejecutar**. **Seguir la pinza** acerca el visor al agarre y vuelve al encuadre general al pulsarlo de nuevo.

Para automatizarlo en un flujo del Panda, añade **Panda · Cambiar herramienta** (`panda.tool`) antes de **Observar**. El desplegable incluye los modelos descubiertos. La pinza debe estar vacía y detenida. El cambio descarta el plan y la detección anteriores. Reinicia el flujo y toma una foto nueva si cambias la herramienta con el flujo en pausa.

La búsqueda usa los metadatos de efector final y pinza que indexa NVIDIA. Solo se listan capas públicas con una revisión identificable en Hugging Face. Una publicación puede tardar en aparecer. La descarga necesita conexión la primera vez, salvo para los [paquetes incluidos](../assets/nvidia/effectors/README.md). El navegador intenta conservar los ZIP descargados de Central. Si falla la búsqueda, puedes usar la lista anterior. Para leer los USD originales, abre el editor en su propia pestaña y permite el aislamiento de origen.

**Agarre automático con modelos nuevos.** Deja **Eje hacia la punta** en **Auto** y **Giro** en **0°**. El Panda busca dos juntas prismáticas opuestas, verifica los límites y la geometría de las mordazas y muestra el resultado en **Propiedades**. Requiere un mecanismo simétrico en metros y una pose alcanzable. Si detecta una apertura compatible, comprueba los dos contactos al recoger. Se ha probado con Franka Hand en la mezcla y OnRobot 2FG7 en la bandeja de formas. Los mecanismos sin controlador conservan el montaje visual. La simulación no calcula fuerzas ni fricción de agarre.

| Robot | Alcance del cambio |
| --- | --- |
| Panda | Las Robotiq 2F-85 y 2F-140 permiten recoger piezas en las tres bandejas. La [Hand-E](../assets/nvidia/NOTICE.md#efectores-finales-de-simready-central) admite formas y mezcla. El controlador cierra 25 mm por mordaza desde la pose abierta. El modo de color necesita más de 50 mm de apertura. La pinza paralela, la [flexible](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&tool=flex&detail=1) y la ventosa doble de Easy Twin tienen sus propios controles. El agarre es cinemático, sin cálculo de presión, fugas ni fuerza admisible. |
| FANUC de la línea y estación añadida | Las herramientas de SimReady se montan visualmente en J6. El ciclo de cuRobo de R03 requiere uno de los dos cabezales calibrados de cuatro o seis ventosas. El cambio reinicia el ciclo y desconecta la sesión de GPU. |
| Brazo de ejemplo y bridas libres importadas | Montaje visual. Para un USD propio, usa una transformación hoja llamada `flange`, `tool0`, `ee_link` o `tool_frame` con el eje +Z apuntando hacia fuera. La aplicación no deduce la cinemática ni el ciclo de un robot arbitrario. |

### Cámara y visión

1. En **Añadir → Cámara**, crea una cámara, oriéntala y déjala seleccionada. También puedes usar la vista actual. Abre **Flujos → … → Cámara y visión**. El menú está en el botón de tres puntos del editor de flujos.
2. **Tomar foto** (`camera.capture`) usa la cámara indicada en `id`, la cámara seleccionada o la vista del visor. La plantilla guarda la salida en `foto`. Entre las variables disponibles están `$foto.handle`, `$foto.camera` y `$foto.frame`.
3. Abre **Analizar foto con IA** (`camera.analyze`). Conserva `$foto.handle` en `handle`, escribe la instrucción de 1 a 500 caracteres en `prompt` y selecciona `cosmos` o `codex` en `model`. Pulsa **Aplicar**. El nodo solo analiza la última foto del editor. Si tomaste otra foto, vuelve a ejecutar la captura del flujo.
4. Desde la web, pulsa **Conectar GPU** para [usar Cosmos en tu PC](../tools/physical-ai/README.md) o **Conectar Codex** para [autorizar el envío a Codex](CODEX-WEB.md). El conector de Windows se registra una sola vez desde la copia actualizada del proyecto. Con Codex, la foto y la instrucción pueden procesarse en el servicio remoto y consumir cuota de tu cuenta.
5. Pulsa **Ejecutar un paso** dos veces. El primer resultado muestra la imagen. El segundo presenta la instrucción, la respuesta en Markdown, el modelo y el tiempo de análisis en milisegundos. Puedes leer `$vision.response` en otro nodo. Para una decisión programable pide una salida concreta, por ejemplo «Responde únicamente SI o NO. ¿Ves una caja?», y compara el texto en una condición. Reserva la rama alternativa para las respuestas inesperadas.

**Resultados** abre el último paso registrado. Usa las flechas o pulsa el **ojo** de un nodo completado para recuperar su resultado sin volver a ejecutar el comando. Pulsa el cuerpo del nodo para editarlo. En un bucle se conserva el último resultado de cada nodo. Las fotos del inspector se mantienen en memoria con un límite compartido de 12 MiB por flujo. Al completar el primer paso de otra ejecución, editar el grafo o cargar un programa se borra el historial del inspector. El archivo del flujo guarda las instrucciones y los parámetros.

## Copilot y MCP

Las respuestas de Copilot muestran Markdown mientras se reciben. Puedes pedir una tabla, una lista de pasos o un ejemplo de código. Los bloques de código conservan los caracteres literales. Tus mensajes y los resultados de comandos mantienen su formato original. Los enlaces web se abren en otra pestaña y las imágenes externas no se descargan automáticamente.

### Elegir proveedor y modelo

Desde GitHub Pages puedes [registrar el conector de Windows](CODEX-WEB.md) una vez y pulsar **Conectar mi Codex** en Copilot. La autorización del análisis de fotos en **Flujos** es independiente. Para trabajar desde el editor local, sigue estos pasos.

1. Inicia sesión en **Codex** o en **Claude Code** en tu PC. Basta con tener disponible el proveedor que vayas a utilizar.
2. Abre **Iniciar Axis.cmd** y entra en el [panel local de Copilot](http://127.0.0.1:4173/?panel=copilot). También puedes pulsar **V** en el [paseo individual](http://127.0.0.1:4173/?walk=1&guide=1).
3. Elige **Codex** o **Claude Code** en **Asistente**, pulsa **Conectar** y selecciona el modelo. Si aparece **No detectado**, revisa la instalación en el PC y reinicia el lanzador. Antes de preguntar, decide si quieres [enviar la vista 3D](#enviar-vista-3d). En el editor puedes pedir cambios. En el paseo solo puedes consultar el estado de la fábrica.

| Proveedor | Requisito en el equipo | Elección del modelo |
| --- | --- | --- |
| [Codex](#ia-con-codex) | El servidor arranca `codex app-server` con la sesión del PC. | Easy Twin consulta los modelos disponibles y los niveles de razonamiento de cada uno. |
| [Claude Code](#ia-con-claude-code) | El servidor busca el ejecutable `claude` de la línea de comandos. | Sonnet es la opción inicial. Opus y Haiku dependen del acceso de la cuenta. |

El navegador recuerda la elección del editor. Al cambiar de proveedor, la aplicación cierra la conexión previa. Vuelve a conectar para enviar nuevas consultas al proveedor elegido.

**Privacidad.** El conector se ejecuta en tu PC. La inferencia puede hacerse en el servicio remoto del proveedor elegido, con las condiciones de uso y la cuota de tu cuenta. Este servicio recibe el texto, el contexto visual habilitado y los datos que consulte a través de MCP. Evita incluir secretos. Para usar las [órdenes directas con `/`](#comandos-directos) basta con el navegador.

### Enviar vista 3D

Para probarlo, sitúate frente a un brazo de la estación de **Paletizado** y pregunta «¿Qué está haciendo este robot?». Mira la miniatura y el nombre junto a tu pregunta. Gira hacia otro puesto y repite la pregunta. Con **Enviar vista 3D** activo, cada mensaje del chat de texto o voz incluye su propia vista. Si una valla tapa el brazo, busca otro ángulo o especifica el nombre del robot.

La [revisión de seguridad](#revisi%C3%B3n-de-seguridad) usa **Sin IA** por defecto. Si eliges **Con IA · Copilot** y pulsas el botón de análisis para un perfil o para los nueve, el proveedor recibe solo texto, sin captura.

- La aplicación toma un JPEG de hasta **960 × 720 píxeles** del lienzo 3D. La captura deja fuera el escritorio, las otras pestañas y los paneles del editor. Puede mostrar cualquier dato visible en la escena, incluidas las etiquetas de cajas y las pantallas industriales.
- El texto adjunto describe el objeto de la mira, la distancia, las máquinas visibles cercanas y el fotograma. La selección del editor se indica por separado. Pasa el ratón por la miniatura para leer estos datos. Cada captura representa un instante de la simulación. El modelo puede equivocarse si hay varias máquinas juntas.
- Al enviar un borrador, la aplicación toma la vista que tienes en ese momento. En conversación continua registra la vista al terminar de hablar, antes de transcribir. Si une varias frases pendientes en una pregunta, usa la última vista.
- Con un modelo que solo admite texto o si la captura falla, queda una descripción del visor. La tarjeta del mensaje indica si se adjuntó una imagen.
- La casilla está activa inicialmente. Al desmarcarla, las siguientes preguntas omiten la captura y la descripción visual añadida. El navegador recuerda la preferencia cuando permite almacenamiento local. Los datos de escena consultados por MCP siguen disponibles. En particular, el paseo facilita una [instantánea textual del proceso](PASEO.md#gu%C3%ADa-de-voz-con-copilot).
- Las órdenes directas con `/` en el editor se ejecutan sin enviar una imagen a la IA. La sala de dos visitantes funciona sin conexión con Copilot.

### Conversación continua

En el editor local o en el paseo individual, pulsa **Conversación continua** y concede permiso al micrófono. Espera al indicador **Escuchando**. Ya puedes preguntar varias veces sin pulsar un botón en cada turno.

- **Mientras caminas**, haz clic sobre la fábrica para ocultar el panel sin apagar el micrófono. Pulsa **V** para consultar la respuesta y la miniatura. La guía permite observar y hacer preguntas.
- **En el editor**, las frases reconocidas se envían automáticamente y pueden modificar la escena. Si necesitas revisar las órdenes antes de enviarlas, usa el [dictado de una pregunta](#dictado-local).
- **Para cambiar de tema**, habla durante la respuesta. El asistente interrumpe la lectura al detectar voz. Una pausa de unos 0,72 segundos cierra la frase y el programa divide las intervenciones largas en fragmentos de hasta 29 segundos. Hay que esperar a la transcripción local y a la respuesta del modelo. Los auriculares reducen el riesgo de captar la propia respuesta.
- **Para apagar el micrófono**, pulsa **Mayús + V**, el indicador de micrófono o **Detener conversación**. También puedes decir «Deja de escuchar» y esperar a que desaparezca el indicador. El cambio a otra pestaña detiene la escucha. Silenciar la lectura del asistente solo afecta a la salida de voz.

Mientras el indicador esté visible, el micrófono puede captar a otras personas cercanas. Revisa la casilla **Enviar vista 3D** antes de iniciar la conversación.

### Dictado local

En el [editor local](http://127.0.0.1:4173/) con Edge o Chrome puedes dictar una pregunta y corregirla antes de enviarla. El reconocimiento se realiza con el motor de Windows en español de España (`es-ES`) o con Whisper. También puedes dictar en el [paseo individual](PASEO.md#gu%C3%ADa-de-voz-con-copilot). La voz entre visitantes se gestiona por separado en la [sala para dos](VISITAS.md).

1. Pulsa el icono del **micrófono** de Copilot en el editor, o pulsa **V** y luego **Hablar** en el paseo. Concede permiso cuando lo solicite el navegador. Cada toma requiere una pulsación.
2. Dicta una frase de hasta 30 segundos. La barra indica el nivel y el tiempo. Pulsa **Finalizar** o deja una pausa de unos 1,66 segundos tras hablar. El micrófono se cierra antes de la transcripción. Puedes pulsar **Cancelar** durante la espera.
3. El indicador **Revisa el texto** identifica el motor utilizado. Corrige el borrador y pulsa **Intro** o **Enviar**. **Mayús + Intro** añade un salto de línea. Si ya había texto, el dictado se añade al final.
4. Solo en el paseo puedes marcar **Enviar al terminar de hablar** antes de iniciar una toma. Si el campo ya contenía un borrador, tendrás que confirmar con **Intro** aunque la casilla esté marcada.

**Whisper opcional.** En Windows x64, abre **scripts/windows/Preparar dictado.cmd** y confirma la descarga de unos 200 MB desde GitHub y Hugging Face. El instalador comprueba el SHA-256 del paquete, el modelo y los archivos de ejecución. Crea la carpeta `.speech` junto al editor y conserva intacta cualquier instalación previa. El modelo `small-q5_1` de Whisper se ejecuta en CPU con tres hilos. Si falta, falla o la verificación detecta archivos inesperados, el editor intenta usar el reconocedor en español de Windows.

**Privacidad.** El navegador entrega fragmentos de hasta 30 segundos de audio PCM mono de 16 bits a 16 kHz al servidor del editor en `127.0.0.1`. Tanto en el dictado como en la conversación continua, el equipo procesa el audio en memoria. Easy Twin envía al proveedor la transcripción, los datos de escena pertinentes y la vista que hayas autorizado. El audio del micrófono se queda en el PC.

Si el micrófono está bloqueado, revisa los permisos de Windows y del sitio `127.0.0.1`. Si has actualizado la aplicación, reinicia **Iniciar Axis.cmd** y recarga el editor. Siempre puedes escribir la pregunta.

### Comandos directos

Abre **Copilot** en el panel derecho. Pulsa el botón del terminal para consultar el repertorio, selecciona una acción y modifica los argumentos. Introduce una barra, el nombre de la operación y un objeto JSON. Estas órdenes se ejecutan en el editor sin iniciar sesión en ningún proveedor de IA.

```text
/scene.info {}
/scene.list {"query":"FANUC","limit":10}
/help {"prefix":"robot"}
/light.create {"type":"spot","name":"Principal","position":[2,-2,4],"aim":[0,0,1],"temperature":4300,"intensity":30}
```

Identifica objetos por UUID, ruta o nombre único. Si se omite `id` suele usarse la selección. Los índices de caras y vértices empiezan en cero. Los índices de ejes y los de las fichas del catálogo empiezan en uno. El [registro de comandos](../src/copilot/commands.js) incluye campos, ejemplos y valores admitidos. Un signo de admiración ante el tipo indica que el campo es obligatorio.

| Familia | Operaciones |
| --- | --- |
| `scene.*` | Consultar la escena y sus capas, cambiar variantes, leer o aplicar USDA, revisar la compatibilidad y descargar formatos. |
| `recording.*` | [Grabar el lienzo 3D](#visor-y-animaci%C3%B3n), consultar el estado, pausar, continuar y descargar el vídeo. |
| `factory.*` | Abrir la fábrica, elegir cámaras, caminar por la nave, observar procesos, configurar la cortina y ejecutar los ciclos CNC, de palés y de impacto. |
| `model.*` | [Configurar bloques y ecuaciones](FMI.md#comandos-de-copilot-y-mcp), enlazar señales y objetos, avanzar, consultar la interfaz FMI o descargar JSON, CSV y FMU. |
| `person.*` | [Añadir una persona](#personas-en-la-escena) y modificar modelo, altura, animación, recorrido o velocidad. [Consultar o cambiar las tareas](#tareas-de-los-operarios) y programar movimientos en un flujo. |
| `robot.reach` y `robot.reaches` | [Consultar el alcance estimado y mostrar las cúpulas](#alcance-de-los-robots) para un robot o para todos. |
| `conveyor.*` | [Configurar el transporte](#cintas-transportadoras), consultar las cintas y abrir la prueba de contacto. |
| `wiring.*` | [Importar y explorar conexiones](#cableado-el%C3%A9ctrico), vincular extremos, filtrar, enfocar y exportar la lista o el proyecto. |
| `safety.*` | [Revisar la escena](#revisi%C3%B3n-de-seguridad), consultar perfiles y obtener el informe. |
| `clamp.*` | [Anclar un objeto](#anclar-un-objeto-a-una-mano), consultar los vínculos activos y soltar una carga. |
| `object.*`, `mesh.*` y `ui.*` | Seleccionar, crear, duplicar, transformar, editar materiales o geometría, manejar el árbol y ejecutar acciones de edición. |
| `body.*`, `joint.*`, `simulation.*` y `robot.*` | Definir cuerpos, motores y juntas, configurar gravedad, iniciar o parar la prueba, mover ejes, resolver la posición del efector y guardar una pose. |
| `camera.*`, `timeline.*`, `light.*` y `render.*` | Encuadrar, animar, iluminar y generar imágenes. |
| `catalog.*` y `signal.*` | Navegar por familias, buscar, añadir modelos y consultar o mapear variables de perfiles existentes. |
| `workflow.*` y `flow.*` | Cargar, leer y ejecutar programas. Las condiciones, las declaraciones ST y los bucles se evalúan dentro del grafo. |

### IA con Codex

En la aplicación local, selecciona **Codex**. Comprueba que has iniciado sesión en el equipo. Elige uno de los modelos ofrecidos por la sesión y ajusta el nivel de razonamiento desde el editor. El icono de conversación nueva reinicia el diálogo.

Prueba a pedir «Inspecciona las luces de la escena. Añade un foco cálido apuntando a la zona de paletizado y conserva el resto de las luces» o «Crea un flujo que repita tres veces un movimiento del eje 2 entre 5 y 20 grados y luego aplique la última pose».

En la pantalla de bienvenida de Copilot, **Crear modelo FMI** rellena el campo de texto con una petición editable. Propone un depósito de 200 litros con 20 litros iniciales, una entrada de 3 L/s y una salida proporcional al volumen con coeficiente 0,02 por segundo. Pulsa **Intro** para pedir una simulación de 60 segundos y una gráfica del nivel en porcentaje. En la [prueba con Codex y MCP](../examples/modelo-copilot.jpg) el resultado fue **110,84475 L**, el **55,42238 %** de la capacidad. Puedes modificar los datos antes del envío o usar directamente el [editor de modelos](FMI.md).

### IA con Claude Code

Instala la [herramienta de línea de comandos de Anthropic](https://code.claude.com/docs/en/setup) y autoriza la sesión en ese PC. El conector busca `claude` en `PATH` o en `~/.local/bin`. Comprueba la instalación con `claude --version` y la sesión con `claude auth status`. Usa una versión actualizada. El modo restringido requiere como mínimo la versión 2.1.248. [Referencia de la CLI de Claude Code](https://code.claude.com/docs/en/cli-reference).

En el selector de Copilot, elige **Claude Code** y conéctate. Empieza por **Sonnet**. Para Sonnet y Opus, el editor permite ajustar el esfuerzo de razonamiento. Haiku utiliza la configuración predeterminada. Los nombres [Sonnet, Opus y Haiku](https://code.claude.com/docs/en/model-config) son alias cuya versión y disponibilidad dependen de la cuenta y de las restricciones de la organización. Si acabas de instalar la herramienta, cierra y vuelve a abrir **Iniciar Axis.cmd** para actualizar la ruta de búsqueda.

Easy Twin inicia Claude Code en modo restringido, desactiva sus herramientas integradas y configura las herramientas MCP de la pestaña. En el editor puede consultar y editar. El paseo usa la consulta de solo lectura. El conector mantiene el diálogo en memoria con la persistencia de sesión de la CLI desactivada. Cambiar el modelo o el nivel de razonamiento, detener una respuesta, desconectar o iniciar una conversación nueva descarta ese contexto.

### Vinculación de una web privada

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

- **[USD e Isaac Sim](ISAAC.md).** Verifica unidades, eje vertical, composición, texturas, variantes, límites de motores y avisos en el simulador de destino. Las redes complejas, instancias y animaciones pueden representarse de forma distinta. El navegador no ejecuta Kit, servicios Nucleus, scripts incrustados ni redes MDL.
- **Cinemática.** La cadena automática usa juntas fijas, revolutas y prismáticas existentes. El solucionador busca una posición. La orientación final, los recorridos libres de colisiones, los mecanismos cerrados y los acoplamientos específicos de fabricante pueden exigir herramientas externas. Las juntas esféricas se simulan en el modo libre.
- **Física.** Rapier utiliza colisionadores aproximados y un suelo opcional para la vista previa. Los brazos controlados se mueven cinemáticamente. La dinámica puede diferir de PhysX o Newton. La parada del flujo es una demostración virtual sin función de seguridad industrial.
- **Memoria y catálogo.** La descarga directa admite paquetes públicos de hasta 640 MiB y menos de 1000 entradas. Para proyectos mayores abre una carpeta local. El lector limita la expansión de USDZ a 1 GiB. Las escenas densas pueden superar la memoria de WebAssembly. Las categorías y la disponibilidad de los modelos dependen del servicio de NVIDIA.

## Desarrollo y pruebas

El código fuente está en `src` y las dependencias se fijan en `pnpm-lock.yaml`. Para reconstruir y ejecutar las pruebas de `pnpm test` desde la raíz del proyecto usa los comandos siguientes.

```sh
pnpm install --frozen-lockfile
node scripts/build.mjs
pnpm test
```

La tabla incluye además comprobaciones que se ejecutan por separado, entre ellas la integración con una sala local mediante `--room`, la reapertura del USDZ y las consultas a servicios externos.

| Prueba | Cobertura |
| --- | --- |
| `node tests/editor/teststudio.mjs` y `node tests/scene/testmesh.mjs` | Nodos, validación, UsdLux, capas, render CPU, creación, extrusión, movimiento de vértices y exportación USD. |
| `node tests/factory/testfactory.mjs` y `node tests/automation/flows/testline.mjs` | Modelos y ejes de la fábrica, transferencia de cajas, colisiones del MiR y ramas de parada y continuidad del programa. |
| `node tests/rendering/testrecording.mjs` | Selección de formato de vídeo, pausa y reanudación, descarga y gestión de errores con un grabador simulado. |
| `node --disable-wasm-trap-handler tests/openusd/testinterop.mjs` | Intercambio de USDZ, USDC y ZIP con OpenUSD. Comprueba atributos de cuerpos, colisionadores, articulaciones y materiales. |
| [Verificador opcional para Isaac Sim](../tests/openusd/validar_isaac.py) | Con `--usd-only` inspecciona el archivo y sus relaciones mediante OpenUSD. Para avanzar pasos de simulación necesita el Python de Isaac Sim. La inspección por sí sola no acredita la estabilidad dinámica. |
| `node tests/factory/bottling/testvessels.mjs` | Cotas y separación de T01–T04, unión al colector, acabado del acero e interferencias con los soportes. |
| `node tests/factory/bottling/testroofs.mjs` | Geometría, materiales y separación de los equipos sobre BLOW, RINSE, FILL, CAP y LABEL. |
| `node tests/visits/testavatar.mjs --room` | Marcha y saludo de los avatares, colisiones y sincronización de dos clientes con una sala local. |
| `node tests/visits/testvoice.mjs --room` | Voz 3D con muestras sintéticas entre dos clientes locales, sin micrófono real. |
| `node tests/visits/testpeer.mjs` y `node tests/visits/testhost.mjs` | Sala de dos visitantes con transporte simulado y control de un servidor local con un conector de prueba. Estas comprobaciones no abren un túnel público. |
| `node tests/editor/testgallery.mjs` | Capturas del README, enlaces de detalle, tarjetas interactivas y ejemplos de comandos de modelos, personas y guía. |
| `node tests/editor/testonboarding.mjs` | Los 38 pasos de la guía, su posición según el tamaño de pantalla, el teclado y el registro de primera visita. |
| `node tests/visits/testvisit.mjs` | Sala de visitas local, plazas, reloj, saludos, chat, reconexión, caducidad y separación respecto al editor. La prueba usa solo el equipo local. |
| `node --disable-wasm-trap-handler tests/visits/testwalk.mjs` | Recorrido en primera persona, siete zonas de destino, movimientos y obstáculos fijos y móviles. |
| `node tests/copilot/testwalkpilot.mjs` | Dictado y lectura simulados, alternativa escrita, selección de modelo, aislamiento de la consulta y cierre sin acceder al micrófono. |
| `node tests/copilot/testdictation.mjs` | Origen local, duración y formato del audio, cancelación, exclusión de solicitudes simultáneas y rechazo de un ZIP alterado. En Windows, añade `--speech` para probar el reconocedor de español o `--whisper` con el modelo instalado. Ambas integraciones usan la voz sintética Helena en memoria, con el micrófono y los altavoces apagados. |
| `node tests/copilot/testspeechgate.mjs` y `node tests/copilot/testconversation.mjs` | Detección de voz y pausas, conversación con una sola pista y orden de apagado. Para comprobar la transcripción local con voz sintética en Windows, ejecuta `node tests/copilot/testconversation.mjs --speech`. |
| `node tests/copilot/testcapture.mjs` y `node tests/copilot/testviewtarget.mjs` | Captura del lienzo 3D y selección del objetivo de la cámara. |
| `node tests/copilot/testvision.mjs` | Validación de imágenes, límite de tamaño y contexto de la cámara. Solo con `--codex` envía una imagen de ejemplo al modelo de la sesión para comprobar la respuesta. |
| `node tests/copilot/testclaude.mjs` | Puente de Claude Code con una CLI simulada, mensajes con imagen, MCP, permisos del paseo y cancelación. La opción `--claude` requiere una sesión real y envía una consulta al proveedor. |
| `node tests/people/testpeople.mjs` | Panel de personas, escala de la vista previa, altura con casco y campos de acción y movimiento. |
| `node tests/factory/testoperators.mjs` | Los puestos en modo automático y manual, pasos del flujo de la operaria e interrupción de una acción. |
| `node tests/robots/testreach.mjs` y `node tests/robots/testdome.mjs` | Radio estimado de los cinco brazos de la fábrica, unidades de archivos USDA, selección de eslabones y visualización de cúpulas en CPU y GPU. |
| `node tests/factory/logistics/testconveyor.mjs` y `node tests/factory/logistics/testconveyordemo.mjs` | Contacto, arrastre y cargas dinámicas. Con `node --disable-wasm-trap-handler tests/factory/logistics/testconveyor.mjs --usd` comprueba también la exportación y reimportación de las cintas. |
| `node tests/factory/logistics/testbottleconveyor.mjs` | Transporte guiado de las botellas, sincronización con la línea y transferencia a la pinza. |
| `node --disable-wasm-trap-handler tests/factory/bottling/testquality.mjs` y `node tests/factory/bottling/testbottlefinish.mjs` | Retirada, pesaje y retorno de las muestras y geometría de los tapones. |
| `node tests/factory/bottling/testproduction.mjs` | Recorrido de las manos de la operaria en el panel de dosificación, distancias, cámaras y pasillo. |
| `node tests/factory/cnc/testoperatorcnc.mjs` | Salida de la pieza, contacto de ambas manos, recorrido y depósito del bloque mecanizado. |
| `node tests/factory/logistics/testzone.mjs` y `node tests/factory/logistics/testwarehouse.mjs` | Ampliación de la nave, acceso a las estanterías, apoyo de los palés y movimiento del apilador en W07. |
| `node tests/physics/testclamp.mjs` | Anclajes rígidos, de posición y con ruedas, ambas manos, detección de ciclos, liberación y deshacer. |
| `node tests/electrical/testeplan.mjs` y `node tests/electrical/testeplandemo.mjs` | Lectura de listas de conexiones, cabeceras, bornes, rutas en metros y ejemplo de la fábrica. |
| `node tests/electrical/testeplancontroller.mjs` y `node tests/electrical/testeplanlayer.mjs` | Enlaces entre extremos y objetos, visualización, filtros y conservación de asignaciones al guardar. |
| `node tests/safety/testsafety.mjs` | Los nueve perfiles y su análisis de geometría, accesos, vallados y datos agregados de conexiones. |
| `node tests/safety/testsafetychanges.mjs` | Borradores de revisión con diferentes unidades y ejes, detección de solapes y exportación USD. |
| `node tests/safety/testsafetypilot.mjs` | Consulta aislada y de solo lectura al proveedor local con una CLI simulada. |
| `node tests/safety/testsafetyreview.mjs` | Revisión de la escena, informe y vista previa antes de confirmar un borrador. |
| `node tests/people/testmotion.mjs` y `node tests/people/testperson.mjs` | Animación de los esqueletos y ajuste de altura de los modelos humanos. |
| `node tests/factory/logistics/testshipping.mjs` | Referencias Code 128 C, continuidad entre tramos, lectura de las barras y masas de los 36 bultos de impacto. |
| `node tests/rendering/testmaterials.mjs` | Materiales y texturas de la fábrica. |
| `node tests/factory/logistics/testpallets.mjs` | Retirada y reposición en ambos puestos, trayectorias, reservas, horquillas, ruedas y agarre del G2. Usa `node tests/factory/logistics/testpallets.mjs --warehouse` para comprobar los dos turnos y la trazabilidad hasta R05. |
| `node tests/factory/logistics/testrollers.mjs` | Giro de los 87 rodillos del A05, velocidad de contacto y parada de las zonas inactivas. |
| `node tests/automation/models/testmodel.mjs` | Filtros en paralelo, conexiones de bloques, ecuaciones del depósito y el motor, integración, enlaces 3D, calidad de señales y control de nivel con ST. |
| `node tests/automation/models/testfmu.mjs` | Exportación de fuentes FMI 2.0, recuperación de diagramas y ecuaciones, unidades e inspección de interfaces de FMI 3.x. |
| `node tests/factory/bottling/testbottling.mjs` y `node tests/factory/bottling/testsupply.mjs` | Paso de los lotes, llenado, registro de tapones y etiquetas, transferencias de los dos alimentadores y separación de los vehículos. |
| `node tests/factory/cnc/testcnc.mjs` y `node tests/factory/cnc/testcncarm.mjs` | Posición de la herramienta, secuencia de puertas y mordaza, pasadas, retirada y entrega del bloque por el cobot. |
| `node tests/robots/testcables.mjs` | Anclajes, inercia, reposo y seguimiento de los ejes de FANUC y Syncro10. |
| `node tests/physics/testcurtain.mjs` | Contacto con el vehículo en los dos sentidos, recuperación de las tiras y preajustes de material. |
| `node tests/physics/fluids/testwater.mjs` | Llenado, inclinación amortiguada, contención y exportación del agua en el modelo simplificado. |
| `node tests/rendering/testcpuwater.mjs` | Desviación del rayo según la ley de Snell en tres calidades, absorción por color y transmisión a través de PET y policarbonato. |
| `node tests/physics/fluids/testoptics.mjs` | Refracción de la cuba, copia compartida del fondo, interruptor, descarte a distancia, cambio de resolución y liberación de la textura. El resultado visual requiere WebGL 2. |
| `node tests/physics/fluids/testfoam.mjs` | Formación y disipación de espuma, ascenso de burbujas, contención y continuidad entre muestras USD. |
| `node tests/physics/fluids/testspray.mjs` | Gotas dentro de la cuba y conservación de los 62 L al sumar el volumen en vuelo y el agua restante. |
| `node tests/physics/fluids/testwaves.mjs` | Conservación de volumen, reflexión de las ondas, amortiguación y reacción al recorrido del MiR. |
| `node tests/physics/fluids/testpouring.mjs` | Chorros, gotas, rebotes, burbujas y refracción del agua de las botellas bajo los tres cabezales de dosificación. |
| `node --disable-wasm-trap-handler tests/openusd/testdeform.mjs` | Reapertura de pistas de líquido, interpolación y detección de topología variable. |
| `node tests/factory/bottling/testpacking.mjs` | Ocho cajas de seis PET, separación de cajas, plegado en dos fases y recuento del acumulador. |
| `node tests/factory/bottling/teststrap.mjs` | Recorrido de las dos bandas, prensado, tensado y corte de la flejadora. |
| `node tests/physics/testwalls.mjs` | Tres muros de distinta masa, posiciones de los bultos, recuento de caídas y repetición con diferentes intervalos de actualización. |
| `node tests/rendering/testtrace.mjs` | Preparación de buffers GPU, límites de resolución y filtro de ruido. La calidad final y el rendimiento requieren prueba gráfica en el navegador. |
| `node tests/rendering/testlive.mjs` | Resolución adaptativa, medición de fotogramas y activación del modo RT del visor. |
| `node tests/copilot/testbridge.mjs` | Servicio MCP temporal sin llamar al modelo. |
| `node --disable-wasm-trap-handler tests/openusd/testusd.mjs` | Reapertura de la planta USDZ con OpenUSD WASM, cinco brazos, 30 ejes, diez conducciones, nueve tiras y 21 mallas animadas de líquido. |
| `node tests/industrial/testremote.mjs` y `python tests/automation/models/testmodelserver.py` | Perfil Modelo remoto y servicio del modelo en Python. |
| `node tests/physics/fluids/testtank.mjs` | Herrajes de la cuba de agua montada sobre el MiR. |
| `node tests/catalog/testcategories.mjs` | Clasificación del catálogo con datos de prueba. Añade `--live` para consultar el servicio de NVIDIA. |
| `node tests/catalog/testcatalog.mjs "industrial robot arm"` y `node tests/openusd/testintegration.mjs` | Búsqueda e importación con conexión a internet. Los resultados cambian según el catálogo. |
| `python tests/industrial/testsignals.py` | Lectura OPC UA, MQTT y Modbus TCP con servicios de prueba en el equipo tras instalar `server/industrial/requirements.txt`. |

`node scripts/examples/verify.mjs` regenera el brazo en [examples](../examples/). Consulta las [licencias de las bibliotecas](../dist/credits.txt) y los [créditos, adaptaciones y fuentes de la fábrica](../assets/plant/simready.txt).
