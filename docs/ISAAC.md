# De Easy Twin a Isaac Sim

[Revisar Nova Cola](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0) · [Descargar el proyecto Easy Twin](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip) · [Guía de archivos OpenUSD](LEEME.md#archivos-openusd)

El proyecto ZIP reúne una capa de entrada y los archivos locales compatibles de la escena. En Nova Cola también prepara los cinco brazos para control por actuadores. **Se ha comprobado la composición con OpenUSD en Python y WebAssembly. Queda pendiente abrir el proyecto y probar la dinámica en Isaac Sim.**

[![Panel OpenUSD e Isaac Sim con recuento de ejes, actuadores y enlaces pendientes](../examples/isaac.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0)

## Preparar el proyecto

1. Abre la [fábrica en pausa](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0) o importa tu escena con **Archivo → Abrir carpeta**. Selecciona la capa principal y conserva las subcarpetas con las texturas y las referencias.
2. Usa **Archivo → OpenUSD e Isaac Sim…**. Comprueba el eje vertical, los metros por unidad, las capas, las raíces articuladas, los ejes activos y los actuadores. Revisa los enlaces pendientes y los avisos en **Capas**. El recuento corresponde al documento abierto en el editor.
3. Pulsa **Guardar proyecto…**. En **Guardar como**, confirma **Isaac Sim · Proyecto con capas (.zip)** y pulsa **Descargar**. También puedes abrir **Guardar como** con **Ctrl+S**. El editor calcula las animaciones y comprime la capa por partes. Durante la escritura verás cuántos MiB ha procesado.
4. Extrae el ZIP completo en una carpeta nueva. Abre la capa raíz `EasyTwin.usda` en Isaac Sim. Si la escena importada ya incluía un archivo con ese nombre, Easy Twin lo conserva y usa `EasyTwin_1.usda` o el siguiente sufijo libre para la capa nueva.

Desde la consola de Copilot puedes consultar `/scene.compatibility {}` y descargar con `/scene.export {"format":"isaac"}`. En MCP, usa `axis_run` con los mismos nombres sin la barra inicial. El campo `runtimeValidated: false` recuerda que el informe se calcula en Easy Twin.

## Qué conserva cada formato

| Caso | Qué comprobar |
| --- | --- |
| Escena USD importada | El ZIP coloca los cambios en una capa sobre los archivos locales compatibles que abriste. Verifica las referencias y las rutas de recursos externos. Una dependencia ausente de la carpeta de origen puede seguir sin resolverse. |
| [Nova Cola en USDZ](../examples/Nova_Cola_07.usdz) | Los brazos siguen claves de transformación. Es la versión para reproducir el recorrido de la fábrica. Las 30 juntas activas tienen extremos cinemáticos. |
| Nova Cola en el proyecto ZIP | Cada brazo tiene una base dinámica anclada al mundo mediante una junta fija y seis ejes de giro con actuadores. Las consignas de posición se guardan como muestras de tiempo. El perfil prepara los cinco brazos de la fábrica incluida y conserva los robots que importes. |
| Materiales y automatización | Los archivos MDL y MaterialX locales compatibles pueden viajar con el proyecto. El aspecto depende del renderizador de destino. Los flujos, el Copilot, los perfiles de comunicaciones y los enlaces FMI permanecen en Easy Twin. |

Para obtener las consignas de los cinco brazos, exporta desde la **fábrica incluida** en Easy Twin. Al volver a importar el USDZ como archivo de origen se aplica la ruta de conservación de capas de un USD externo.

El anclaje de cada brazo utiliza `PhysicsFixedJoint` y una raíz de articulación en un antecesor de la unión. Es la estructura de base fija descrita en la [guía de articulaciones de NVIDIA](https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/dev_guide/rigid_bodies_articulations/articulations.html).

### Cintas y carretillas de Nova Cola

Las ocho cintas reciben una superficie de contacto cinemática. El [exportador](../src/openusd/isaac-belts.js) guarda la dirección y la velocidad locales mediante `PhysxSurfaceVelocityAPI`. La cinta PET incluye 16 ciclos de parada, aceleración y frenada. Los otros siete tramos usan su velocidad configurada. La respuesta al contacto depende del motor y la fricción. [Superficies móviles en la documentación de NVIDIA](https://docs.omniverse.nvidia.com/kit/docs/omni_physics/107.3/dev_guide/rigid_bodies_articulations/rigid_bodies.html).

Para comprobar el arrastre en Isaac Sim, coloca una caja dinámica suelta con colisión sobre una cinta encendida. Comprueba el sentido y la velocidad de la caja. Las botellas y las cargas que ya tienen trayectorias programadas pueden seguir sus propias claves. Los enclavamientos y la lógica de control de Easy Twin no se ejecutan en Isaac Sim.

En las carretillas de R02 y R03, el chasis y las horquillas tienen cuerpos independientes que siguen la misma ruta. Las horquillas conservan su elevación. En los cuatro palés de intercambio, las formas de contacto de la tabla superior, los patines y los tacos dejan libres los huecos de entrada. Activa la visualización de colisiones en Isaac Sim para comprobar la separación durante la recogida y la retirada. El apilador del almacén W07 conserva la pose del momento de la exportación. Su controlador y las tareas de los operarios se ejecutan en Easy Twin.

## Comprobar el resultado en Isaac Sim

1. Con la capa de entrada abierta, revisa los mensajes sobre referencias, materiales y archivos ausentes. Comprueba el árbol de la escena y la pila de capas. Si vas a referenciar el modelo desde otra escena, revisa `defaultPrim` o especifica la ruta del prim de entrada. [Referencias entre capas en OpenUSD](https://openusd.org/release/tut_referencing_layers.html).
2. Compara los metros por unidad, el eje vertical y la escala de una pieza conocida. Examina los cuerpos de cada junta, los marcos locales, los límites, las masas, las formas de colisión y los objetivos de los actuadores.
3. En Isaac Sim 6.2, abre **Window → SimReady Asset Validation**. Para revisar un robot individual, selecciona **Use Current Stage** y el perfil **Robot Assets**. Para elegir reglas concretas, usa **Window → Asset Validator**. Algunas pruebas de colisión necesitan el motor físico en ejecución. [Validación de activos en Isaac Sim 6.2](https://docs.isaacsim.omniverse.nvidia.com/6.2.0/robot_setup/asset_validation.html).
4. Prueba primero un tramo corto. Comprueba si la base se desplaza, si los ejes siguen las consignas y si aparecen contactos inesperados. Contrasta las posiciones reales de los eslabones con los objetivos de los motores. Anota la versión del simulador, los avisos y los resultados.

## Verificador opcional

El [verificador](../tests/openusd/validar_isaac.py) acepta un archivo local USD, USDA, USDC o USDZ. Para un proyecto ZIP, pásale la capa de entrada ya extraída. Los ejemplos se ejecutan desde la raíz del repositorio con archivos de confianza.

**Inspección estática.** Usa un entorno Python con los módulos `pxr` de OpenUSD, disponibles en el paquete `usd-core`. La primera orden revisa la fábrica de demostración. La segunda supone que extrajiste el proyecto de Nova Cola en la carpeta `proyecto`.

```sh
python tests/openusd/validar_isaac.py examples/Nova_Cola_07.usdz --usd-only --factory
python tests/openusd/validar_isaac.py proyecto/EasyTwin.usda --usd-only --factory --require-dynamic
```

Elimina `--factory` para escenas propias. Esa opción exige la escena física, los colisionadores y al menos cinco raíces de articulación con seis ejes de giro activos, límites y actuador por raíz. `--require-dynamic` exige al menos una articulación y un cuerpo dinámico en cada junta activa. Úsalo si esperas respuesta a esfuerzos.

En el informe, `physics.bodiesWithoutCollider` y `physics.nestedBodiesWithoutReset` cuentan los cuerpos sin forma de contacto y las anidaciones sin reinicio de la transformación. La comprobación de la fábrica dinámica considera ambos casos errores. `physics.surfaceVelocities` detalla cada cinta. Si OpenUSD avisa de que falta el esquema de NVIDIA `PhysxSurfaceVelocityAPI`, aún puede leer sus atributos y comprobar las muestras. La prueba física necesita un entorno que reconozca ese esquema.

**Prueba pendiente con Isaac Sim.** Ejecuta el mismo verificador mediante el Python de Isaac Sim y omite `--usd-only`. Sustituye la ruta al lanzador de tu instalación y usa el nombre real de la capa raíz.

```powershell
& "C:\isaacsim\python.bat" tests/openusd/validar_isaac.py proyecto/EasyTwin.usda --factory --require-dynamic --steps 10 --timeout 240
```

```sh
~/isaacsim/python.sh tests/openusd/validar_isaac.py proyecto/EasyTwin.usda --factory --require-dynamic --steps 10 --timeout 240
```

`--steps` fija el mínimo de pasos físicos y `--timeout` el tiempo máximo en segundos. El informe JSON sale por la salida estándar y los mensajes del motor por la salida de errores. Revisa `mode`, `ok`, `errors`, `warnings` y `physics.withoutDynamicEndpoint`. En modo Isaac consulta también `isaac.steps`. Completar varios pasos aún deja por comprobar la estabilidad y la respuesta a cada consigna.

| Código de salida | Significado |
| --- | --- |
| 0 | Comprobaciones superadas. Revisa los posibles avisos. |
| 1 | La escena no supera las comprobaciones solicitadas. |
| 2 | Archivo u opciones de entrada incorrectos. |
| 3 | Falta una dependencia del entorno seleccionado. |
| 4 | Fallo del motor o tiempo agotado. |

## Pruebas realizadas

- **USDZ de Nova Cola.** Con OpenUSD 26.11 en Python y `--usd-only --factory` se detectaron cinco raíces y 30 juntas sin extremo dinámico, como corresponde a la reproducción cinemática. El perfil de la fábrica para Isaac incorpora formas de contacto adicionales en palés y carretillas.
- **Proyecto descargado desde el navegador.** La capa `EasyTwin.usda` superó también `--require-dynamic`. El [informe de OpenUSD](../examples/Comprobacion-OpenUSD.json) registra cinco anclajes fijos al mundo, 30 ejes con actuador, 17 382 consignas angulares dentro de los límites y 3 730 muestras de velocidad de la cinta PET. Se verificaron 116 cuerpos y 353 colisionadores activos, sin cuerpos huérfanos ni anidaciones incorrectas. El proyecto con los puestos de trabajo incluye 3 167 mallas, 30 cámaras y cuatro luces. La prueba comprueba la estructura del archivo. Medir la respuesta de los brazos y las cintas requiere ejecutar el simulador.
- **OpenUSD en WebAssembly.** La [prueba de intercambio](../tests/openusd/testinterop.mjs) usa una célula con un eje de giro, uno prismático y dos colisionadores. Cambia la masa de un eslabón de 3 a 4,5 kg y la consigna del primer eje de 12° a −22°. Tras reabrir el USDZ, el USDC y el proyecto ZIP, compara la composición, las relaciones, las juntas y los atributos de física. También comprueba que la edición de un colisionador respeta el otro, que se conservan los metadatos de fabricante y que el proyecto mantiene el archivo MDL y su referencia. El visor avisó de que no podía representar el material MDL de prueba.

Para repetir la prueba de intercambio con las [dependencias de desarrollo](LEEME.md#desarrollo-y-pruebas), ejecuta `node --disable-wasm-trap-handler tests/openusd/testinterop.mjs`.
