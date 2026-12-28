# Modelos FMI y control con Structured Text

[Abrir filtros en paralelo](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks) · [Probar el depósito](https://untxen.github.io/one-shot-digital-twin/?model=tank) · [Probar el motor](https://untxen.github.io/one-shot-digital-twin/?model=motor) · [Ejecutar el control de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit) · [Guía del editor](LEEME.md)

En **Modelos FMI** puedes conectar bloques o escribir ecuaciones, observar las curvas y vincular los resultados a la escena. El navegador integra las ecuaciones del modelo. Para compartirlo con otra herramienta, puedes exportar una unidad de simulación **FMU de código fuente para FMI 2.0 Co-Simulation**.

## Filtros en paralelo

Abre [**Filtros en paralelo**](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks). El enlace muestra la pestaña **Bloques** sin sobrescribir el modelo guardado en el navegador. Si quieres conservar ese modelo después de editar el ejemplo, descarga antes una copia en **JSON**.

[![Diagrama con dos ramas y monitor de las salidas del filtro](../examples/bloques-fmi.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks)

También puedes descargar [Filtros.model.json](../examples/Filtros.model.json) o [Filtros.fmu](../examples/Filtros.fmu) y usar **Abrir FMU / JSON**. La FMU pasó la validación de FMPy y se comprobó su código C compilado a WebAssembly. El archivo descargable contiene las fuentes y el diagrama editable.

1. Sigue la señal desde la entrada, cuyo valor inicial es **1**, hasta los dos filtros de primer orden. Cada rama recibe la misma entrada. Ambos filtros tienen una frecuencia de corte de **0,5 Hz**. El intervalo de integración es **0,005 s**.
2. Pulsa **Probar**. El **Monitor** admite dos variables en la misma escala. En este ejemplo ya están seleccionadas `baja` y `alta`. El paso bajo suaviza el cambio inicial y su salida se aproxima a 1. El paso alto responde al cambio y luego decae hacia 0.
3. Pulsa **Pausar**. Arrastra un nodo para moverlo. Para rehacer una conexión, selecciona el enlace y pulsa **Quitar conexión**. Pulsa el puerto de salida y luego el de entrada o arrastra de un puerto al otro. Mantén cada filtro conectado a su propia salida.
4. Selecciona el bloque **Paso bajo** y cambia **Corte (Hz)** a **1**. Consulta el cálculo en **Ecuaciones** y vuelve a probar desde el inicio. La curva `baja` se estabiliza antes. Para recuperar la comparación original, vuelve a **0,5 Hz**.
5. Guarda el diagrama con **JSON** o **Exportar FMU**. Puedes [reabrir ambos archivos](#importar-o-exportar-una-fmu) en Easy Twin. Para usar las salidas en un objeto de la escena, configura [**Enlaces 3D**](#vincular-se%C3%B1ales-y-escena).

**Conexiones.** Pulsa o arrastra un bloque de la biblioteca para añadirlo. Una señal puede alimentar varios bloques. Cada puerto de entrada admite una sola conexión. Conecta todos los puertos de entrada antes de probar. Los bloques de salida final cierran la rama. Para enviar el mismo resultado a otro bloque, saca la conexión desde el bloque anterior.

**Conservar el diseño.** Puedes consultar las fórmulas en **Ecuaciones**. Si las reescribes a mano, el editor reconstruye el diagrama con bloques de fórmula y derivada. Guarda antes una copia JSON si necesitas conservar la disposición original. Para variar solo la frecuencia de corte, usa **Propiedades** en **Bloques**.

**Otros bloques.** Puedes generar una señal con **Seno**, combinar dos señales con **Suma**, **Resta**, **Producto** o **División**, aplicar una **Ganancia**, acotar un valor con **Límite** o acumularlo con **Integrador**. Los bloques **Fórmula** y **Derivada** usan el nombre de las variables de la expresión para identificar sus entradas.

**Límites.** El modelo admite hasta 48 variables, incluidos los estados internos de los filtros. Por ejemplo, cada paso alto necesita una variable de memoria adicional. Si el editor avisa de que el filtro puede ser inestable, reduce el intervalo de integración o la frecuencia de corte.

### Comprobar las curvas

Con los ajustes originales, las dos salidas suman 1. Para un tiempo `t` en segundos, la respuesta teórica es `alta = exp(-2 × π × 0,5 × t)` y `baja = 1 - alta`. Al reabrir el diagrama desde JSON y FMU en Easy Twin y avanzar en dos intervalos de 0,5 s se obtuvieron estos resultados.

| Tiempo simulado | `baja` | `alta` |
| --- | --- | --- |
| 0 s | 0 | 1 |
| 0,5 s | 0,7921 | 0,2079 |
| 1 s | 0,9568 | 0,0432 |

Para repetir la comparación, elige `baja` en el primer selector del monitor y `alta` en **Comparar…**. Pasa el puntero por las curvas para consultar el instante y las lecturas de la muestra más cercana.

## Ejemplos con ecuaciones

| Modelo | En el navegador | Ecuaciones editables | FMU con código C |
| --- | --- | --- | --- |
| Depósito de 62 L | [Variar el caudal](https://untxen.github.io/one-shot-digital-twin/?model=tank) | [Deposito.model.json](../examples/Deposito.model.json) | [Deposito.fmu](../examples/Deposito.fmu) |
| Motor de cinta | [Variar el par](https://untxen.github.io/one-shot-digital-twin/?model=motor) | [Motor.model.json](../examples/Motor.model.json) | [Motor.fmu](../examples/Motor.fmu) |

## Probar el depósito

1. Abre el [modelo de llenado](https://untxen.github.io/one-shot-digital-twin/?model=tank). En **Ecuaciones**, comprueba que la entrada `caudal` vale 4 L/s y el estado `volumen` empieza en 6 L.
2. En **Monitor**, elige `nivel`. Pulsa **Paso** para avanzar 0,02 s o **Probar** para avanzar de forma continua. **Pausar** conserva los valores. **Reiniciar** vuelve al instante inicial.
3. Cambia el valor inicial de `caudal` a 6 y pulsa **Validar y aplicar**. La curva vuelve a empezar. El nivel sube más rápido. Cuando el volumen supera la capacidad, aparece un caudal de rebose.
4. Guarda las ecuaciones con **JSON**. Descarga los datos del monitor con **CSV**. La gráfica muestra los últimos 30 s en marcha y el historial disponible en pausa. Se conservan hasta 1 500 muestras de todas las variables. Una llamada a model.step incluye hasta 500 puntos de la trayectoria para que puedas inspeccionar la curva.

El depósito calcula el volumen a partir de lo que entra, se pierde y rebosa. La salida `nivel` se limita al 100 %. Este ejemplo es independiente de la [cuba con oleaje del MiR](LEEME.md#agua-en-movimiento). Las ecuaciones del motor también se pueden probar sin mover el transportador. Para aplicar valores a la escena, configura **Enlaces 3D**.

## Cerrar el lazo de control

Abre el [flujo de control del depósito](https://untxen.github.io/one-shot-digital-twin/?program=deposit) y pulsa **Ejecutar**. También está en **Flujos → Archivo de flujo → Depósito · FMI y ST**. Descarga antes cualquier modelo que quieras conservar. El primer nodo carga otra vez el ejemplo de llenado y borra sus enlaces anteriores.

![Secuencia de avance, lectura de nivel y ajuste del caudal](../examples/lazo.jpg)

El [programa](../examples/deposito.axisflow.json) comienza con `Q = 4` L/s. Cada vuelta avanza el modelo 0,5 s con `model.step`, lee `$deposito.values.nivel` y calcula el caudal del intervalo siguiente. El bloque **Válvula por nivel** recibe esa lectura como `Nivel`.

```iecst
IF Nivel > 40 THEN
    Apertura := 0.0;
ELSE
    Apertura := 4.0;
END_IF;
```

El nodo siguiente copia `$mando.Apertura` en `Q`. Se repite 20 veces, hasta 10 s de tiempo simulado. La orden cambia al terminar cada intervalo. Por eso el nivel puede superar el 40 % antes de que se cierre la válvula.

| Condición | Volumen a los 10 s | Nivel a los 10 s |
| --- | --- | --- |
| Entrada constante de 4 L/s | 30,230 L | 48,76 % |
| Con control cada 0,5 s | 25,002 L | 40,33 % |

Para revisar la última lectura, abre **Modelos FMI** y selecciona `nivel`, o consulta `report.medida.values.nivel` con `/workflow.get {}` en Copilot. La primera vez que se supera el umbral es a los 7 s. Con **Ejecutar un paso** en el flujo puedes revisar la decisión de cada vuelta.

Los nodos admiten un [subconjunto de Structured Text](LINEA.md#structured-text-en-un-nodo) con asignaciones `:=`, condiciones `IF / THEN / ELSE / END_IF`, números, booleanos, comparaciones, aritmética, `MOD`, operadores lógicos y `ABS`, `MIN`, `MAX`, `LIMIT`. Cada instrucción termina en punto y coma. El máximo por nodo es de 8 192 caracteres y 1 024 símbolos. Para repeticiones y esperas usa nodos del grafo. El navegador no ejecuta un programa PLC completo.

## Escribir un modelo propio

En **Nuevo o ejemplo…** elige **Modelo vacío**. Define un nombre, el paso en segundos y cada fila de la tabla. El botón **Variable** añade una fila. **Validar y aplicar** verifica las expresiones, reinicia el modelo y guarda la definición en el navegador cuando está disponible el almacenamiento local.

| Tipo de fila | Campo `role` | Valor o expresión |
| --- | --- | --- |
| Entrada | `input` | Valor inicial, señal o valor aportado por el flujo. Se mantiene durante cada avance. |
| Parámetro | `parameter` | Constante que puede cambiar al reiniciar. |
| Estado | `state` | Valor inicial y derivada por segundo. Escribe únicamente el lado derecho de la ecuación. |
| Salida | `output` | Expresión calculada en el instante actual. |

Por ejemplo, este filtro suaviza una entrada con una constante de tiempo de 0,3 s. Guarda el bloque como `Filtro.model.json` y ábrelo mediante **Abrir FMU / JSON**.

```json
{
  "version": 1,
  "name": "Filtro de primer orden",
  "step": 0.01,
  "variables": [
    {"name": "u", "role": "input", "start": 1},
    {"name": "tau", "role": "parameter", "unit": "s", "start": 0.3},
    {"name": "y", "role": "state", "start": 0, "expr": "(u-y)/tau"}
  ]
}
```

El [motor de ecuaciones](../src/automation/models/model-engine.js) usa Runge–Kutta de cuarto orden. Recalcula las salidas en cada etapa, mantiene las entradas durante el intervalo y acorta el último paso si hace falta. Para el filtro, al cabo de 0,3 s se obtiene `y ≈ 0,6321`. Repite el ensayo con un paso menor para comprobar la estabilidad numérica de un modelo nuevo.

- Define entre 1 y 48 variables con identificadores únicos de hasta 48 caracteres. Empieza por una letra ASCII o guion bajo y continúa con letras ASCII, números o guiones bajos. Los nombres distinguen mayúsculas y minúsculas.
- Las expresiones admiten números con punto decimal, paréntesis, `t` en segundos, `pi`, `+ - * / ^`, `sin`, `cos`, `exp`, `sqrt`, `abs`, `min`, `max` y `pow`. Las tres últimas funciones reciben dos argumentos. Hay un máximo de 384 caracteres y 120 símbolos por expresión.
- Elige un paso de 0,0001 a 1 s. Cada llamada admite hasta 60 s y 10 000 pasos internos. Los resultados deben ser finitos y su valor absoluto no puede superar `1e100`. Se rechazan referencias desconocidas y dependencias circulares entre salidas.
- Las unidades describen los valores. Mantén la coherencia de unidades en tus ecuaciones y configura las conversiones de escala en los enlaces.

## Vincular señales y escena

Esta prueba utiliza el generador del navegador para mover el eje de un brazo a través del modelo de motor. Las conversiones son ilustrativas. El ejemplo no envía órdenes a un equipo real.

1. Abre el [brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm). En **Señales → Banco de pruebas**, asigna `Robot.J1` a la variable interna `muestraMotor` con la propiedad **Solo variable**.
2. En **Modelos FMI**, elige **Motor de la cinta**. En **Enlaces 3D** selecciona la entrada `par`, la variable `muestraMotor` y una ganancia de `0.01`. Deja el sesgo en cero y pulsa **Enlazar**.
3. Selecciona la salida `omega`, el objeto `/World/Articulaciones/Giro_base` y la propiedad **Eje del robot**. Usa una ganancia de `10` y sesgo cero. Pulsa **Enlazar**.
4. Pulsa **Simular en 3D**. El valor de prueba cambia el par del motor y la velocidad angular calculada se usa como consigna de ángulo para la base. Para volver a los ajustes, abre el panel del modelo.

La regla es `destino = origen × ganancia + sesgo`. Cada puerto admite un enlace. Las entradas leen variables numéricas con calidad **buena**. Un dato caducado o no válido pausa el avance automático vinculado. Los estados y las salidas pueden controlar un eje, la posición o rotación local de un objeto, la intensidad de una luz o la visibilidad. Para posiciones y rotaciones elige un objeto libre o un cuerpo cinemático.

**Probar** avanza sin aplicar enlaces. **Simular en 3D** sincroniza el modelo con la simulación física y deja que siga activo al cerrar el panel. El botón de reproducción de la línea temporal controla la animación. Los enlaces duran la sesión y se borran al cambiar de escena o cargar otro modelo. Para utilizar un servidor real consulta la [guía de señales](SENALES.md).

En [Nova Cola](LEEME.md#simular-en-nova-cola), **Simular** inicia el ciclo con la física de Rapier. Al aplicar la salida del modelo a **Eje del robot**, la línea se pausa en el fotograma actual para que el modelo controle la articulación. Pausa el modelo o retira ese enlace antes de pulsar **Reanudar línea**. Así la siguiente actualización del eje no interrumpirá la trayectoria programada.

## Importar o exportar una FMU

| Archivo | Qué hace Easy Twin |
| --- | --- |
| Modelo JSON de Easy Twin | Valida la definición y recupera las ecuaciones y el diagrama, si lo incluye. |
| FMU exportada por Easy Twin | Contrasta la definición editable con la interfaz FMI. Desde **Interfaz FMI**, pulsa **Editar ecuaciones**. Si la FMU incluye un diagrama, se abrirá **Bloques**. |
| FMU externa o `modelDescription.xml` de FMI 2.0 o 3.x | Abre **Interfaz FMI** en modo de lectura. Muestra nombre, versión, modalidad, referencias, tipos, unidades, causalidad, variabilidad y valores iniciales cuando se declaran. El modelo activo de **Ecuaciones** sigue separado. |

El inspector reconoce las modalidades declaradas de intercambio de modelos, cosimulación y ejecución planificada. Easy Twin no carga DLL ni ejecuta código C importado ni descompila modelos externos. Una interfaz de lectura no proporciona por sí sola las ecuaciones del proveedor.

Los archivos JSON pueden ocupar hasta 1 MiB. El lector de interfaces admite XML de hasta 8 MiB o FMU de hasta 128 MiB, con un máximo de 8 192 entradas y 512 MiB de tamaño descomprimido declarado. El límite de la interfaz es de 50 000 variables. La inspección de metadatos no sustituye la validación completa de una FMU.

**Exportar FMU** genera un paquete de [FMI 2.0 Co-Simulation](https://github.com/modelica/fmi-standard/releases/tag/v2.0.5). Incluye tres archivos.

| Ruta en la FMU | Contenido |
| --- | --- |
| `modelDescription.xml` | Variables escalares `Real`, referencias, unidades, paso por defecto y estructura de las salidas. Los estados de Easy Twin se exponen como salidas. |
| `sources/model.c` | Código C99 con la integración RK4 y las funciones de cosimulación. El importador aporta las cabeceras FMI 2.0. |
| `resources/easytwin.json` | Definición editable con los valores iniciales y, si usaste **Bloques**, los nodos y sus conexiones. La disposición del diagrama es propia de Easy Twin. |

La FMU se entrega sin binarios precompilados. Para utilizarla fuera del navegador, el importador debe admitir FMU de código fuente o compilar el modelo para la plataforma de destino. La exportación cubre pasos síncronos con variables reales. Quedan fuera FMI 3, Model Exchange, las derivadas de la interfaz, la serialización de estados y los pasos asíncronos. La escena USD, sus enlaces, los flujos ST y el historial de ejecución se conservan aparte.

### Comprobar el resultado con FMPy

Las tres FMU de ejemplo han pasado la validación de FMPy. Puedes repetirla para los filtros con `fmpy validate Filtros.fmu`. Para ejecutar una FMU de código fuente en FMPy, trabaja sobre una **copia**. La orden de compilación añade el binario a ese archivo. Necesitas FMPy, CMake y un compilador C configurado para la plataforma. Consulta el [tutorial oficial de FMPy](https://fmpy.readthedocs.io/en/latest/tutorial/) y la ayuda de la versión instalada.

```sh
fmpy info Deposito.fmu
fmpy validate Deposito.fmu
fmpy compile Deposito.fmu
fmpy simulate Deposito.fmu --stop-time 10 --output-interval 0.5 --output-file nivel.csv
```

Con el caudal inicial constante se esperan **30,230 L y 48,76 %** en la última fila. El control de nivel está en el flujo separado. Para probar el motor usa una copia de `Motor.fmu` y los mismos tiempos. Con el par inicial de 2,4 N·m se esperan unas **190,74 rpm** a los 10 s.

## Comandos de Copilot y MCP

Abre [Copilot](https://untxen.github.io/one-shot-digital-twin/?panel=copilot). Los comandos manuales funcionan sin cuenta de IA. Guarda una copia de tu modelo antes de cargar otro ejemplo. Para abrir el diagrama desde la consola, ejecuta `/model.open {"preset":"filters","tab":"blocks"}`. Si ya tienes un diagrama activo, usa `/model.open {"tab":"blocks"}` para conservarlo.

Para comprobar las dos salidas sin abrir el panel, ejecuta estas órdenes de una en una. Cada `model.step` avanza medio segundo. Compara los resultados a los 0,5 s y 1 s con la [tabla de referencia](#comprobar-las-curvas).

```text
/model.preset {"preset":"filters"}
/model.get {}
/model.step {"seconds":0.5}
/model.step {"seconds":0.5}
```

La respuesta de `model.get` contiene la definición en `model`. En un diagrama, `model.blocks.nodes` recoge los bloques, sus posiciones y parámetros, y `model.blocks.edges` recoge las conexiones. Cada enlace identifica la salida de origen con `from`, el bloque de destino con `to` y su puerto de entrada con `port`, empezando en 0. Para modificar el diagrama desde MCP, actualiza esos datos y pasa la definición completa en el argumento `model` de `model.set`. El editor genera las ecuaciones a partir de los bloques.

Para reproducir el ensayo del depósito con caudal constante, ejecuta las órdenes siguientes.

```text
/model.preset {"preset":"tank"}
/model.reset {"inputs":{"caudal":4,"capacidad":62}}
/model.step {"seconds":10}
/model.read {}
```

| Comando | Uso |
| --- | --- |
| `model.open`, `model.preset` | `model.open` abre la pestaña `blocks`, `edit`, `links` o `meta` que indiques en `tab`. Elige una curva con `plot`. Ambos comandos admiten `preset` con `filters`, `tank`, `motor` o `blank`. `model.preset` carga el ejemplo sin abrir el panel. |
| `model.get`, `model.set` | Consulta definición, enlaces, modo y valores. Para sustituir el modelo, usa el argumento `model` con la definición JSON de bloques o ecuaciones. |
| `model.reset`, `model.step`, `model.read` | Reinicia, avanza o consulta `time` y `values`. El reinicio acepta entradas y parámetros. El avance permite cambiar solo entradas. |
| `model.map` | Vincula un puerto a una señal o a una propiedad 3D. Con `remove:true` se elimina el enlace de ese puerto. |
| `model.run` | `enabled:true` inicia la prueba y `enabled:false` la pausa. Con `linked:true` el modelo espera a **Simular** y aplica los enlaces. |
| `model.inspect` | Consulta la interfaz abierta o la que se exportaría. Usa `offset` y `limit` para leer hasta 200 variables por respuesta. |
| `model.export` | Solicita una descarga en la pestaña con `format` igual a `fmu`, `json` o `csv`. |
| `workflow.deposit`, `workflow.run`, `workflow.get` | Carga el ejemplo con control, inicia el flujo y consulta su informe. |

Para preparar el ejemplo de motor desde el [brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm), ejecuta las órdenes siguientes con la simulación inicialmente detenida.

```text
/signal.map {"profile":"demo","source":"Robot.J1","name":"muestraMotor","property":"value"}
/model.preset {"preset":"motor"}
/model.map {"port":"par","source":"muestraMotor","gain":0.01}
/model.map {"port":"omega","target":"/World/Articulaciones/Giro_base","property":"axis","gain":10}
/simulation.start {}
/model.run {"enabled":true,"linked":true}
```

Para terminar, ejecuta `/model.run {"enabled":false}` y `/simulation.stop {"keep":false}`. Desde un [cliente MCP](LEEME.md#cliente-mcp-externo), `axis_run` admite el nombre de la orden sin barra y los argumentos serializados como texto. Con el modelo de depósito cargado, este ejemplo lo hace avanzar medio segundo.

```json
{"command":"model.step","params":"{\"seconds\":0.5,\"inputs\":{\"caudal\":4}}"}
```

## Implementación y pruebas

El [panel de modelos](../src/automation/models/models.js) utiliza la [biblioteca de bloques](../src/automation/models/model-blocks.js), el [motor de ecuaciones](../src/automation/models/model-engine.js), los [modelos y enlaces](../src/automation/models/model-runtime.js) y el [lector y generador de FMU](../src/automation/models/fmu.js). El [intérprete ST](../src/automation/flows/structured-text.js) ejecuta la lógica de control del [grafo](../src/automation/flows/flow-engine.js). Consulta el [registro de comandos](../src/copilot/commands.js) y la [especificación de FMI 3 para la inspección de interfaces](https://fmi-standard.org/docs/3.0.2/).

Con las [dependencias de desarrollo](LEEME.md#desarrollo-y-pruebas), ejecuta `node tests/automation/models/testmodel.mjs` para comprobar los modelos, las dos ramas del filtro, las conexiones de los bloques y el lazo ST. `node tests/automation/models/testfmu.mjs` comprueba la estructura del paquete de fuentes, la lectura de metadatos y la recuperación de ecuaciones, nodos y conexiones. Estas pruebas de Node.js son independientes de la compilación externa con FMPy.

