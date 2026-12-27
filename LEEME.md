# Axis · Editor OpenUSD

Axis se ejecuta en el navegador. El visor usa WebGL 2 cuando está disponible y puede dibujar la geometría por CPU. El motor completo de lectura y escritura utiliza OpenUSD compilado a WebAssembly. Los archivos que abras se procesan en memoria en tu dispositivo. Cerrar la pestaña descarta los cambios que no hayas descargado.

## Arranque local

En Windows, descomprime el ZIP y abre **Iniciar Axis.cmd**. Deja abierta la consola mientras uses Axis. Si Node.js no está disponible en el equipo, puedes usar la versión web publicada.

En cualquier plataforma con Node.js 22.15 o superior, abre una terminal en esta carpeta y ejecuta `node server.mjs`. Visita [Axis en este equipo](http://127.0.0.1:4173). Cierra el servidor con Ctrl+C. El servidor escucha en 127.0.0.1, entrega la aplicación de `dist` y ofrece los servicios locales de Copilot y MCP. No hace falta instalar paquetes para usar la aplicación compilada.

Evita abrir el HTML con doble clic. El motor necesita HTTP local o HTTPS con aislamiento de origen. El servidor incluido configura las cabeceras para los hilos de WebAssembly. Si la barra inferior muestra **USD · Compatible**, el lector alternativo tiene menos cobertura y la exportación binaria está desactivada.

## Primera escena

- En **Archivo → Nueva escena** puedes empezar en blanco. **Abrir** admite USD, USDA, USDC y USDZ. Para proyectos de varias capas elige **Archivo → Abrir carpeta** y selecciona la capa principal. También puedes arrastrar una carpeta o archivos a la ventana. Mantén juntos los archivos de los que depende la escena.
- En la pestaña **Capas** verás las capas cargadas, los avisos y las variantes disponibles. Cambiar una variante recompone el original. Guarda antes cualquier edición pendiente.
- **SimReady Central** está abajo, en el centro del visor. Busca por nombre o usa los filtros. En el catálogo internacional suelen funcionar bien términos en inglés como `industrial robot arm` o `robot gripper`. Arrastra la ficha a la cuadrícula o pulsa **+**. El enlace del proveedor lleva al recurso de origen. Pulsa Esc para cerrar el catálogo y recuperar la línea de tiempo.
- El catálogo consulta el [servicio de búsqueda de NVIDIA](https://huggingface.co/spaces/nvidia/simready-central) y descarga paquetes públicos desde Hugging Face. Solo se envían las búsquedas y solicitudes de los recursos elegidos. Revisa las condiciones de cada proveedor antes de redistribuir un modelo. Los archivos locales del usuario no se envían al catálogo.
- Arrastra el fondo para orbitar. Mayús y arrastre desplazan la cámara. Usa la rueda para acercar, F para encuadrar la selección e Inicio para volver a la escena. Q, W, E y R activan selección, traslación, rotación y escala. En el brazo de ejemplo, Alt y clic permiten seleccionar una submalla. Para cambiar el acabado de una pieza usa **Material** o selecciona una muestra de la Biblioteca.
- Pulsa I para insertar una clave de transformación en el fotograma actual o quitar la existente. Espacio reproduce la línea de tiempo. El ejemplo contiene una animación de giro del grupo del robot. La reproducción y la simulación son controles independientes.
- **Vista → Render CPU o GPU** abre la configuración de imagen. En equipos lentos usa **Vista → Calidad del visor → Rendimiento** para la edición o fuerza el [visor por CPU](http://127.0.0.1:4173/?viewer=cpu).

## Robots y física

1. Selecciona el robot y pulsa **Simular**. Si hay articulaciones compatibles, el panel derecho muestra la cadena, sus ejes y los límites.
2. Elige el efector, mueve los ejes o arrastra el manipulador del extremo en 3D. También puedes introducir un objetivo XYZ global. La cinemática inversa de posición estima los ángulos y desplazamientos dentro de los límites. Comprueba el error residual que se muestra en milímetros. Para calibrar el punto de contacto usa **Ajustar punto de herramienta**.
3. **Reiniciar** vuelve a la postura de entrada. **Aplicar pose** conserva los cambios de los eslabones y los objetivos de los motores. **Detener** descarta la prueba. Para simular la dinámica libre de los cuerpos sin el control cinemático, elige **Física → Simular sin control de ejes**.
4. Si el activo solo tiene geometría, añade cuerpos rígidos y usa **Física → Añadir articulación**. Define los cuerpos A y B, el tipo, los anclajes locales y el eje. Se puede fijar un extremo al mundo. Los motores de giro usan grados y los lineales usan unidades de escena.

## Guardado e intercambio

**Ctrl+S** abre el diálogo de descarga. Para escenas importadas o con objetos de catálogo, se recomienda **USDZ**. Este paquete guarda la capa de edición y las dependencias, incluidas las texturas. Al abrir una carpeta completa, el paquete puede incluir otros archivos compatibles de esa carpeta. Revisa su contenido antes de compartirlo.

USDA, USDC y USD binario combinan las capas de escenas importadas y mantienen las texturas como referencias externas. La exportación de una capa de edición individual necesita los originales en las mismas rutas relativas. El editor USDA abre el texto como una nueva escena. Mantén una copia de tu proyecto original.

Los datos de cuerpos, materiales físicos, articulaciones y motores se escriben con esquemas [USD Physics](https://openusd.org/release/api/usd_physics_page_front.html). El estado interactivo del solucionador de cinemática es propio del editor. La escena guarda los resultados de la pose aplicada. Verifica el resultado en la versión de Isaac Sim de destino.

## Alcance

- La aplicación cubre edición a nivel de objetos, transformaciones, materiales PBR, articulaciones y capas. No incluye modelado topológico de vértices, todas las funciones de Blender, extensiones de Kit, ejecución de scripts, Nucleus ni un motor MDL. Las variantes, redes complejas, instancias, colisiones y animaciones pueden representarse de forma distinta al original.
- La cadena automática usa juntas fijas, revolutas y prismáticas existentes. El solucionador es de posición. No deduce las articulaciones de una malla estática, no impone una orientación final y no planifica recorridos libres de colisiones. Los mecanismos cerrados, acoplamientos, imitadores y controladores específicos de un fabricante pueden exigir edición externa. Las articulaciones esféricas se simulan en el modo libre.
- La simulación utiliza Rapier con colisionadores aproximados y un plano de suelo opcional de vista previa. El control de ejes mueve los eslabones cinemáticamente. La dinámica puede diferir de PhysX o Newton.
- La disponibilidad del catálogo depende de la API, la licencia, los permisos, el acceso a la red y la memoria del navegador. La importación directa está limitada a paquetes públicos de hasta 640 MiB y menos de 1000 entradas. Para proyectos mayores, usa una carpeta local. El lector USDZ limita la expansión a 1 GiB. Las escenas densas pueden superar la memoria de WebAssembly.
- En proyectos de producción, comprueba los avisos de carga, las texturas, las unidades y los límites de los motores antes de continuar en el simulador de destino.

## Código y pruebas

El código fuente está en `src`. Las dependencias se fijan en `pnpm-lock.yaml`. Para reconstruir, usa `pnpm install --frozen-lockfile` y `node build.mjs`. Las licencias de bibliotecas se recopilan en `dist/credits.txt`. `node verify.mjs` regenera el brazo en `examples`. `node teststudio.mjs` comprueba nodos, validación, UsdLux, capas y render CPU. `node testbridge.mjs` prueba el servidor MCP temporal sin llamar al modelo. En Windows los tests normalizan la ruta del worker de OpenUSD para Node. `node testcatalog.mjs "industrial robot arm"` y `node testintegration.mjs` requieren internet, descargan los recursos públicos de prueba y comprueban la integración. Los resultados del servicio de búsqueda pueden cambiar.
## Iluminación y render

Entra con el icono del sol de **Propiedades** o con **Vista → Iluminación**. Pulsa el nombre de una luz para editarla. El ojo controla su visibilidad. Usa los campos de transformación, el manipulador del visor y **Apuntar al centro de la vista** para orientar un foco. La luz se emite hacia el eje local −Z. Prueba distintas posiciones de cámara y activa el modo **Solo escena** para ver la aportación de las luces del archivo.

| Control | Función |
| --- | --- |
| Puntual, foco y sol | Intensidad, color sRGB, exposición, temperatura de color y sombras. El foco usa una luz esférica con ShapingAPI, semicono y suavidad. |
| Área, disco y tubo | Dimensiones de los emisores. El visor aproxima disco y tubo con rectángulos. |
| Entorno | Permite asignar un HDRI equirectangular local, incluidos HDR, EXR, JPEG y PNG. Guarda como USDZ para incluir el archivo añadido. El visor utiliza el primer mapa de entorno visible y cargado. |
| Estudio, atardecer, contraluz y difusa | Ajustes del visor con controles de principal, relleno, contraluz, entorno, exposición y fondo. Solo escena retira estos apoyos. Los preajustes del visor no se exportan como luces USD. |
| CPU | Trazado de rayos con aceleración BVH en un trabajador independiente. Borrador calcula sombras. Normal añade reflejos metálicos simples. Alta usa cuatro muestras por píxel. Pulsa la X para cancelar en cualquier momento. Descarga PNG al llegar al 100 %. |
| GPU | Trazado progresivo de hasta 128 muestras en WebGL 2 con texturas de coma flotante. No requiere RTX. |

La geometría, los materiales y las luces de cada motor se interpretan con distintos grados de detalle. El visor por CPU usa un búfer de profundidad y sombreado sencillo. El render por CPU calcula luz directa y una aproximación del entorno, sin reproducir el mapa HDRI, iluminación global completa ni redes de sombreado. En el visor WebGL se limitan las sombras adicionales a cuatro emisores compatibles. La iluminación de área, las unidades fotométricas y la suavidad pueden diferir de las de otros programas. El modo Rendimiento desactiva las sombras del visor. Las escenas densas requieren memoria y tiempo incluso en el render CPU. Prueba primero 320 o 640 píxeles.

## Copilot y comandos

En el panel derecho puedes trabajar de tres formas.

- **Comandos locales**. Pulsa el botón de terminal para consultar el repertorio, selecciona una acción y modifica los argumentos. Introduce una barra, el nombre de la operación y un objeto JSON. Por ejemplo, `/light.create {"type":"spot","name":"Principal","position":[2,-2,4],"aim":[0,0,1],"temperature":4300,"intensity":30}`. Prueba `/help {"prefix":"robot"}` para ver una familia completa.
- **Copilot con Codex en el equipo**. Inicia Axis y abre la dirección local. Pulsa **Copilot → Conectar**. El servicio inicia `codex app-server`, consulta los modelos disponibles y muestra sus niveles de razonamiento. Usa la sesión existente de la CLI. El modelo puede ejecutarse en el servicio remoto configurado en Codex. Los mensajes y los datos de escena leídos por sus herramientas salen del equipo cuando se utiliza ese servicio. No pegues secretos. La conversación se mantiene durante la conexión. El icono de conversación nueva la reinicia. Se ha probado con Codex CLI 0.174.0. La interfaz de herramientas dinámicas de [Codex App Server](https://developers.openai.com/codex/app-server/) puede cambiar entre versiones.
- **Cliente MCP externo**. Tras conectar, abre el ajuste de Copilot y pulsa **Activar acceso externo**. Copia la clave privada temporal en el almacén de credenciales de tu cliente. Utiliza el transporte HTTP de MCP en `http://127.0.0.1:4173/mcp` y autenticación Bearer. La clave da acceso de edición a esa pestaña mientras permanezca conectada. Revócala en el mismo panel. No hace falta activarla para usar el Copilot integrado. Si falta Codex, la sesión local MCP sigue disponible una vez establecido el enlace con Axis.

Para vincular una copia web desde el mismo equipo, define `AXIS_SITE_ORIGIN` con el origen HTTPS exacto de confianza antes de arrancar el servidor, sin barra final. En el paquete personal ya se indica el origen de la web privada en el lanzador de Windows. La copia pública deja esta opción desactivada. Escribe en la web el código que muestra la consola al iniciar o genera otro desde la configuración local. Tiene un uso, diez minutos de validez y hasta cinco intentos. El navegador puede bloquear el acceso a la interfaz local. En ese caso usa la dirección local. Cada pestaña tiene su propia escena en memoria.

### Herramientas de Axis

El Copilot envía sus llamadas al servidor MCP interno. Un cliente externo puede usar `initialize`, `notifications/initialized`, `tools/list` y `tools/call`. Los navegadores que admiten WebMCP también ven las tres herramientas directamente en la página.

| Herramienta | Argumentos |
| --- | --- |
| `axis_inspect` | `{}` para obtener selección, iluminación, estado del robot y de la simulación. |
| `axis_commands` | `{"prefix":"light"}` para consultar luz o `{}` para todo el repertorio. El signo de admiración en un campo indica que es obligatorio. |
| `axis_run` | `{"command":"object.create","params":"{\"type\":\"cube\",\"name\":\"Caja\"}"}`. El campo `params` es un objeto JSON serializado como texto. |

Un objeto puede identificarse por UUID, ruta o nombre único. Si se omite `id` suele utilizarse la selección. Los cambios normales de la escena admiten deshacer. Abrir archivos o elegir mapas locales requiere el selector del navegador. La descarga de archivos puede requerir un permiso del navegador. Reemplazar la escena con ediciones pendientes exige confirmación. El cliente no controla los diálogos de seguridad, el inicio de sesión ni la emisión de claves. El servidor no recibe rutas libres del disco ni ejecuta código enviado por el navegador.

## Programar con Axis Flow

1. Abre **Flujos**. El programa de ejemplo inicia la simulación del brazo, lleva el eje 1 a 35 grados, espera, vuelve a cero y detiene la simulación.
2. Pulsa una caja para editarla. **Nodo** inserta una acción tras la seleccionada o la última. Arrastra una caja para moverla. Pulsa el conector de salida y luego una entrada para unirlas. Pulsa una flecha para quitar la unión. Desplaza el fondo, usa la rueda para acercar o alejar y el botón de encuadre para recuperar el grafo.
3. Elige **Ejecutar** o avanza un nodo cada vez. **Detener flujo** interrumpe la ejecución y detiene una simulación iniciada por ese flujo. Las ediciones ya efectuadas persisten. Para conservar una postura, añade `simulation.stop` con `keep` activado. Para dejar al robot en simulación, termina sin ese nodo.
4. El menú de tres puntos permite crear, abrir, guardar o recuperar el programa del brazo. El grafo actual se guarda en el navegador para este origen. Descárgalo antes de cambiarlo. El programa y la escena USD son archivos independientes.

El lenguaje declarativo v1 usa `version`, `name`, `start` y una lista `nodes`. Cada nodo tiene `id` único, `command` y `params`. `next` identifica el siguiente nodo y su ausencia termina esa rama. `x` e `y` solo sirven para el editor. `as` guarda el resultado en una variable. Usa `$variable.campo` para leer un valor, `$resultado.axes.0.value` para una lista o `$$` para un dólar literal. El formato admite hasta 150 nodos y 1 000 pasos por ejecución. Los movimientos se indican en segundos, grados o unidades de escena según el tipo de eje.

`flow.set` y `flow.add` gestionan variables. `flow.if` compara dos valores mediante `eq`, `ne`, `lt`, `le`, `gt` o `ge`. La primera salida toma `next` y la alternativa toma `otherwise`. `flow.repeat` entra por la primera salida hasta completar `count` iteraciones. Conecta el último nodo del cuerpo de vuelta a la caja de repetición y utiliza la segunda salida al terminar. Las esperas y los movimientos individuales duran hasta 120 segundos.

Consulta el [programa del brazo](examples/brazo.axisflow.json). Para que el Copilot programe una escena puedes pedirle «Crea un flujo que repita tres veces un movimiento del eje 2 entre 5 y 20 grados y luego aplique la última pose». El comando `workflow.set` valida y carga el grafo. `workflow.get` lo lee y devuelve el estado. `workflow.run` inicia la ejecución, `workflow.step` avanza y `workflow.stop` la cancela. Los nodos utilizan los comandos del editor y no admiten ejecutar JavaScript ni otros flujos anidados.

