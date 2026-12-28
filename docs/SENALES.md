# Señales industriales en Easy Twin

Una señal trae un dato de un equipo, del generador o de un modelo remoto. Una variable interna le da un nombre en la escena. Puedes leerla desde un flujo o usarla para mover una articulación, colocar una pieza o regular una luz. Los conectores industriales son de **solo lectura**. El perfil [Modelo remoto](#modelo-remoto) permite además modificar entradas de otra simulación, si su servidor lo autoriza.

## Prueba un eje en el navegador

1. Abre el ejemplo del brazo articulado. Pulsa **Señales** en la barra superior y elige **Banco de pruebas**.
2. En **Explorador de señales**, selecciona `Robot.J1`. Escribe `giroDemo` en **Variable interna**.
3. En **Propiedad**, elige **Eje del robot**. Selecciona `/World/Articulaciones/Giro_base` como **Destino**. Deja **Escala** en 1 y **Desplazamiento** en 0.
4. Pulsa **Asignar**. Comprueba en **Variables de la escena** que cambia el valor y aparece la calidad `buena`.
5. Pulsa **Simular**. La base oscilará entre −35° y 35°. Vuelve a abrir **Señales** para ver el dato en directo. Cierra el panel y pulsa **Detener** para restaurar la postura. Puedes borrar la asignación desde la papelera de su fila.

El botón de reproducción de la línea temporal mueve los fotogramas de la animación. Para aplicar las señales a los objetos usa **Simular** en una escena con cuerpos dinámicos o articulaciones activas. La simulación libre desactiva el control de ejes.

## Control de ejes en Nova Cola

En [Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0), **Simular** arranca la línea con la física de Rapier. Si quieres observar una lectura mientras sigue la producción, elige **Solo variable**. Al aplicar una lectura a **Eje del robot**, Easy Twin pausa el ciclo en el fotograma actual y activa **Control de ejes** para que la articulación siga la señal.

Para volver a la trayectoria programada, borra la asignación del eje y pulsa **Reanudar línea**. Si mantienes la asignación, la siguiente lectura aplicada al eje volverá a pausar la línea. **Detener** termina la simulación. El brazo de aprendizaje y los demás USD conservan el control directo de sus articulaciones.

En un flujo o por MCP, usa `simulation.start` con `{}` para arrancar, `{"manual":true}` para controlar ejes o `{"manual":false}` para reanudar. Las órdenes `robot.axis`, `robot.tool` y `robot.ik` activan el control manual por sí mismas. Consulta la [tabla de controles](LEEME.md#simular-en-nova-cola).

## Conectar un equipo

La [versión web](https://untxen.github.io/one-shot-digital-twin/) permite probar el generador, recibir WebSocket seguro y consultar un [modelo remoto](#modelo-remoto) que admita ese origen. Los conectores industriales se ejecutan en el PC mediante el servicio local.

- En Windows, descomprime el proyecto y abre **scripts/windows/Preparar conexiones.cmd**. Instala las bibliotecas de `server/industrial/requirements.txt` en `.telemetry` y arranca la aplicación. Necesitas Python 3.11 o 3.12 con pip y Node.js 22.15 o posterior. El lanzador también busca los entornos incluidos en Codex. En los siguientes arranques basta con **Iniciar Axis.cmd**.
- Con una instalación manual, ejecuta `python -m pip install --target .telemetry --upgrade -r server/industrial/requirements.txt` y luego `node server/server.mjs` desde la carpeta del proyecto. Si usas otro intérprete, configura `AXIS_PYTHON` con su ruta antes de iniciar el servicio.
- Abre [Easy Twin local](http://127.0.0.1:4173/). En **Señales**, pulsa **+** para crear un perfil, ponle un nombre único, elige el protocolo y sustituye los datos de ejemplo por los autorizados para tu equipo. Prueba con un intervalo de 500 ms. Pulsa **Guardar** y **Conectar**.
- Para cambiar las credenciales o los ajustes de conexión, pulsa **Desconectar**, modifica el perfil, guárdalo y vuelve a conectar. Al recargar la página tendrás que conectar de nuevo. Un perfil guardado conserva la configuración y las asignaciones.

### OPC UA

Usa una dirección como `opc.tcp://127.0.0.1:4840` con la ruta que publique el servidor. Tras conectar, el explorador se abre en **Objects**. Entra en los objetos hasta localizar una variable. Usa la flecha hacia arriba para regresar al nivel anterior y las flechas laterales para cambiar de página. Seleccionar una variable copia su identificador a **Señal**. También puedes pegar un NodeId como `ns=2;s=PLC.Angle`.

Asigna la señal a `anguloPLC`. Si el servidor entrega décimas de grado, pon 0,1 en **Escala**. Una lectura de 325 dará 32,5°. El conector consulta los valores por lotes y comprueba el estado OPC UA de cada variable.

Para autenticación con usuario y contraseña activa **Cifrar · TLS o SignAndEncrypt**. El servicio local usa `Basic256Sha256` con firma y cifrado. Antes de arrancarlo, configura `AXIS_UA_CERT` con la ruta del certificado de cliente, `AXIS_UA_KEY` con la de su clave privada y `AXIS_UA_SERVER_CERT` con la del certificado del servidor. El servidor debe confiar en el cliente. Estas rutas son comunes a los perfiles OPC UA de ese servicio.

### Modelo remoto

El perfil [Modelo remoto](MODELO-REMOTO.md) enlaza una simulación que corre en otro proceso con las variables de Easy Twin. La edición de ecuaciones dentro de la propia aplicación se explica en [Modelos FMI](FMI.md).

1. Desde la carpeta del proyecto, arranca el depósito de ejemplo con `python server/models/model_server.py`. El ejemplo requiere Python 3.10 o posterior. Deja abierta la consola.
2. En el [editor local](http://127.0.0.1:4173/?panel=signals), entra en **Señales → +**, escribe un nombre para el perfil y elige **Modelo remoto** en **Protocolo**.
3. En **Dirección**, escribe la URL base `http://127.0.0.1:4197`. Si el servidor pide un token, pega su valor en el campo correspondiente sin anteponer `Bearer`. Guarda el perfil y pulsa **Conectar**.
4. Escoge una variable del modelo en el explorador. Las variables aparecen en páginas de hasta 100 elementos. Escribe un nombre interno, selecciona **Solo variable** y pulsa **Asignar** para observar su valor. Para usarlo en una escena o un flujo, consulta los [destinos disponibles](#destinos-frecuencia-y-calidad).
5. Para terminar, pulsa **Desconectar** y detén el proceso del modelo con **Ctrl+C**.

**Acceso directo.** [Abrir el perfil de ejemplo en el editor local](http://127.0.0.1:4173/?panel=signals&remote=1). El perfil se prepara al abrir el panel. Pulsa **Conectar** para iniciar la lectura.

**Conexión a otro equipo.** Utiliza una URL HTTPS, por ejemplo `https://servidor.example/deposito`, y comprueba que el servicio acepta el origen de tu editor mediante CORS. El navegador consulta las rutas `/model` y `/values` del servicio. La URL debe apuntar al servidor del modelo. Si quieres inspeccionar un archivo `.fmu`, ábrelo desde [Modelos FMI](FMI.md).

**Cambiar una entrada.** El ejemplo empieza en modo de lectura. Para habilitar la escritura, arranca el servidor con `python server/models/model_server.py --allow-inputs` y conecta de nuevo el perfil. Selecciona una variable marcada como entrada y usa **Enviar al modelo**. Los parámetros y las salidas siguen siendo de solo lectura. El cambio afecta al modelo que ejecuta ese servidor y puede ser visible para otros clientes conectados al mismo proceso. Las asignaciones de la escena y la lectura de señales por MCP no envían consignas al modelo.

### Otros perfiles

| Perfil | Dirección de ejemplo | Qué introducir en Señal |
| --- | --- | --- |
| Generador local | Sin dirección | `Robot.J1`, `Robot.J2`, `Linea.Contador`, `Linea.Presencia` o `Linea.Potencia` |
| MQTT | `127.0.0.1:1883` | `planta/robot::j1` extrae `j1` del mensaje `{"j1":26.5}` recibido en `planta/robot`. Para un mensaje escalar usa el tema exacto. |
| Modbus TCP | `127.0.0.1:502`, unidad 1 | `hr:0:u16` para el primer registro de mantenimiento, `ir:12:f32` para un flotante de entrada, `coil:2` para una bobina o `di:4` para una entrada digital. |
| EtherNet/IP · Logix | `192.168.1.10/0` | `Robot.J1` o un tag escalar del controlador. Se admite host o host/ranura. El explorador muestra tags del controlador Logix. |
| EtherCAT · TwinCAT ADS | `127.0.0.1:851` y AMS Net ID `127.0.0.1.1.1` | `GVL.Eje1` o un símbolo del PLC. Requiere el runtime ADS y una ruta al maestro TwinCAT. El PLC debe exponer las variables de la imagen de proceso de EtherCAT. |
| WebSocket JSON | `ws://127.0.0.1:8080` en local o `wss://servidor.example/datos` en la web | `robot.j1` para `{"robot":{"j1":26.5}}`. El servidor debe enviar mensajes JSON de texto. |

En **MQTT**, el filtro `planta/linea/#` permite descubrir temas bajo esa rama al recibir mensajes. Espera al siguiente mensaje y pulsa **Actualizar señales**. Para asignar un dato utiliza el tema concreto. Las rutas pueden incluir índices, por ejemplo `planta/linea/robot::ejes.0.angulo`. Si necesitas credenciales, activa TLS e indica el puerto seguro del broker, habitualmente 8883.

En **Modbus TCP** el explorador muestra plantillas. Consulta el mapa de registros del equipo y utiliza direcciones desde cero. Para `hr` e `ir` se admiten `u16`, `i16`, `u32`, `i32`, `f32` y `f64`. Los bytes de cada palabra se interpretan en orden de mayor a menor peso. El sufijo `swap` invierte el orden de las palabras, por ejemplo `hr:10:f32swap`.

El acceso EtherNet/IP está orientado a controladores Logix. La integración con EtherCAT usa ADS a través del maestro existente. Easy Twin no inicia un maestro EtherCAT ni envía comandos de movimiento al PLC.

## Destinos, frecuencia y calidad

El nombre interno admite hasta 63 caracteres. Empieza por una letra sin acentos o un guion bajo y continúa con letras, dígitos, guiones o guiones bajos. Reutilizar un nombre reemplaza su asignación en la escena.

El cálculo para un valor numérico es `valor interno = lectura × escala + desplazamiento`. Usa escala 0,001 para convertir milímetros a metros en una escena expresada en metros. Se admiten valores escalares, incluidos números, booleanos y texto. Elige un valor numérico para los destinos físicos.

| Propiedad | Parámetro `property` | Comportamiento |
| --- | --- | --- |
| Solo variable | `value` | Disponible para comandos y flujos. No requiere destino. |
| Eje del robot | `axis` | Selecciona la articulación activa. Usa grados para giro y unidades de escena para desplazamiento. El control respeta los límites del eje. |
| Posición o rotación | `x`, `y`, `z`, `rx`, `ry`, `rz` | Coordenadas locales y ángulos en grados. Usa un objeto libre o un cuerpo cinemático fuera de la cadena controlada. |
| Visibilidad | `visible` | Cero o falso oculta el objeto. Un número distinto de cero lo muestra. |
| Intensidad de luz | `light` | La intensidad mínima es cero. |

La aplicación consulta las variables mientras el panel está abierto o la simulación está activa. El intervalo configurable va de 100 a 10 000 ms. Una lectura manual solicita una actualización. El servicio local admite ocho sesiones y hasta 64 direcciones distintas por perfil en una lectura. El navegador, la red y el equipo pueden añadir latencia.

| Calidad | Qué hacer |
| --- | --- |
| `buena` | Usa el valor. Un cero o un falso también pueden ser lecturas válidas. |
| `sin datos` | Comprueba la conexión y espera la primera muestra. |
| `caducada` | La última muestra supera el mayor de 3 segundos o tres intervalos. Descarta el valor aunque siga apareciendo. |
| Otro mensaje | Comprueba la dirección, los permisos, el tipo de dato y el destino. MQTT y WebSocket requieren mensajes recientes. Si la sesión ha vencido, desconecta y vuelve a conectar. |

El campo `stamp` indica el instante de la muestra o lectura en milisegundos desde la época Unix. Puede ser `null`. Una lectura fallida no lleva automáticamente un objeto a una postura segura. Usa la calidad para decidir si el flujo debe aplicar un cambio.

## Comandos desde Copilot y MCP

En **Copilot** envía cada línea por separado. Los comandos con `/` funcionan sin iniciar sesión en un proveedor de IA. Este ejemplo crea una variable temporal, pide una lectura, consulta la lista completa y quita la asignación.

```text
/signal.map {"name":"contadorDemo","profile":"demo","source":"Linea.Contador","property":"value"}
/signal.read {"name":"contadorDemo"}
/signal.list {}
/signal.unmap {"name":"contadorDemo"}
```

El comando `/signal.open {}` abre el panel. Para un perfil real, conéctalo desde el panel y usa el nombre o la clave que devuelve `signal.list`. Para enlazar una propiedad, `target` admite el UUID, un nombre único o la ruta del destino. Con el ejemplo del brazo puedes probar el eje directamente.

```text
/signal.map {"name":"giroDemo","profile":"demo","source":"Robot.J1","property":"axis","target":"/World/Articulaciones/Giro_base","gain":1,"bias":0}
/simulation.start {}
/signal.read {"name":"giroDemo"}
/simulation.stop {"keep":false}
/signal.unmap {"name":"giroDemo"}
```

Para consultar variables de un modelo remoto, conecta su perfil en el panel y anota la clave que devuelve `/signal.list {}`. Usa `/signal.browse {"profile":"claveDelPerfil","offset":0}` con esa clave y elige la señal que quieres asignar. Los comandos de señales permiten consultar y asignar datos del modelo, sin acceso a **Enviar al modelo**.

Un cliente MCP llama a `axis_run` con el campo `params` serializado. Para leer una variable que siga asignada utiliza un objeto como el siguiente.

```json
{"command":"signal.read","params":"{\"name\":\"anguloPLC\"}"}
```

## Flujo con comprobación de calidad

Guarda el bloque como `prueba-senal.axisflow.json`. Abre el ejemplo del brazo, quita cualquier otra asignación al primer eje y elige **Flujos → ⋯ → Abrir flujo…**. Pulsa **Ejecutar** o avanza un nodo cada vez. El flujo reserva el nombre `muestraDemo` durante la prueba.

```json
{
  "version": 1,
  "name": "Mover el brazo si hay una muestra válida",
  "start": "mapear",
  "nodes": [
    {"id":"mapear","command":"signal.map","params":{"name":"muestraDemo","profile":"demo","source":"Robot.J1","property":"value"},"next":"listar","x":24,"y":24},
    {"id":"listar","command":"signal.list","params":{},"as":"inventario","next":"leer","x":236,"y":24},
    {"id":"leer","command":"signal.read","params":{"name":"muestraDemo"},"as":"muestra","next":"validar","x":448,"y":24},
    {"id":"validar","command":"flow.if","params":{"left":"$muestra.quality","operator":"eq","right":"buena"},"next":"inicio","otherwise":"quitar","x":660,"y":24},
    {"id":"inicio","command":"simulation.start","params":{},"next":"girar","x":660,"y":150},
    {"id":"girar","command":"robot.axis","params":{"index":1,"value":"$muestra.value","seconds":1.2},"next":"esperar","x":448,"y":150},
    {"id":"esperar","command":"flow.wait","params":{"seconds":1},"next":"parar","x":236,"y":150},
    {"id":"parar","command":"simulation.stop","params":{"keep":false},"next":"quitar","x":24,"y":150},
    {"id":"quitar","command":"signal.unmap","params":{"name":"muestraDemo"},"x":24,"y":276}
  ]
}
```

El nodo **Leer variable** guarda el resultado en `muestra` mediante el campo **Guardar resultado en**. La rama verdadera utiliza `$muestra.value` solo si `$muestra.quality` es `buena`. La otra rama salta al nodo que quita la asignación. Para seguir el movimiento continuo usa la propiedad `axis` del primer ejemplo.

## Guardar y compartir

**Guardar JSON** descarga `senales.axisio.json` con los perfiles y las asignaciones de la escena actual. **Cargar** añade perfiles y asignaciones. Revisa las direcciones antes de conectar y comprueba las rutas si cambió el árbol de la escena. Los datos se guardan por navegador y origen, con asignaciones agrupadas por nombre de escena. Usa el archivo JSON para pasar de la web a la copia local o para conservar la configuración junto al USD.

El archivo omite las contraseñas, el token del modelo remoto y los datos leídos. Sí puede contener nombres de equipos, direcciones y rutas internas. Compártelo solo con personas autorizadas. Las herramientas de Copilot y los clientes MCP con acceso a la pestaña pueden consultar los valores de la escena.

Las pruebas de [tests/industrial/testsignals.py](../tests/industrial/testsignals.py) usan servidores locales sintéticos de OPC UA, MQTT y Modbus TCP. Falta validar la comunicación con hardware industrial, las rutas de cada instalación y la temporización real de los equipos.
