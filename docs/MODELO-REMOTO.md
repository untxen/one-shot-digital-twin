# Conectar Easy Twin a un modelo que se ejecuta en otro servidor

En **Señales → Modelo remoto** introduces la URL de un proceso que calcula valores. Por ejemplo, si el servidor simula el llenado de un depósito, puedes usar su nivel para mover una aguja o una articulación de la escena. El servidor mantiene una única simulación y todos sus clientes leen el mismo reloj.

Si el servidor ya publica sus valores por OPC UA o MQTT, también puedes elegir [esos perfiles](SENALES.md). [FMI](https://fmi-standard.org/) define cómo intercambiar modelos. Para la conexión por red de esta guía se usa una pequeña API HTTP propia de Easy Twin. La dirección de descarga de un archivo `.fmu` por sí sola no proporciona lecturas.

## Probarlo en el mismo PC

Desde la carpeta del proyecto, con Python 3.10 o posterior, ejecuta el depósito de ejemplo. Funciona con la biblioteca estándar.

```sh
python server/models/model_server.py
```

1. Deja abierta la consola. Abre el [brazo de prueba](http://127.0.0.1:4173/?demo=arm) en el editor local iniciado con **Iniciar Axis.cmd**.
2. En **Señales**, pulsa **+**. Nombra el perfil `Depósito remoto` y elige **Modelo remoto** como protocolo.
3. En **Dirección**, escribe `http://127.0.0.1:4197`. Deja el token en blanco para esta prueba, guarda el perfil y pulsa **Conectar**.
4. Escoge `nivel` en el explorador. En **Variable interna** escribe `nivelServidor`. Para ver solo la lectura, elige **Solo variable**. Para mover el brazo, elige **Eje del robot** y el destino `/World/Articulaciones/Giro_base`. Pon **Escala** en `0.8` y **Desplazamiento** en `-40`. Pulsa **Asignar**.
5. Con el eje asignado, pulsa **Simular**. Un nivel del 75 % se traduce en un ángulo de 20°. Detener la simulación del editor deja el servidor calculando. Para finalizar, pulsa **Desconectar** y detén el proceso del modelo con **Ctrl+C**.

El depósito de prueba tiene 62 L de capacidad y comienza con 6 L. La entrada alterna entre 5,5 y 0,5 L/s cada 20 s. El desagüe extrae el 8 % del volumen por segundo. El modelo limita el volumen a la capacidad y activa `alarma` por encima del 80 %. El nivel y el caudal son señales de simulación. El agua de la cuba del robot móvil en la fábrica se anima por separado.

### Cambiar una entrada

El servidor arranca en modo de lectura. Para probar consignas, reinícialo con la opción de escritura y vuelve a conectar el perfil.

```sh
python server/models/model_server.py --allow-inputs
```

Elige `caudal`, escribe un valor entre 0 y 10 L/s y pulsa **Enviar al modelo**. Cero hace bajar el nivel. La consigna manual sustituye al ciclo automático hasta reiniciar el servidor. Solo se admiten entradas declaradas por el modelo y los demás usuarios verán el cambio. Las asignaciones de la escena y los comandos de lectura de MCP no escriben consignas.

### Consultar el modelo desde Copilot

Después de conectar el perfil, puedes pedirle que explore el modelo y asigne el nivel a una variable. Para hacerlo directamente, ejecuta una línea cada vez en el panel Copilot de la escena.

```text
/signal.browse {"profile":"Depósito remoto","offset":0}
/signal.map {"name":"nivelLeido","profile":"Depósito remoto","source":"nivel","property":"value"}
/signal.read {"name":"nivelLeido"}
```

## Servir un modelo propio

Elige una de estas opciones por proceso. Si quieres varios modelos independientes en el mismo equipo, asigna un puerto distinto a cada uno con `--port`.

| Qué has creado | Arranque |
| --- | --- |
| [Ecuaciones del depósito](../examples/Deposito.fmu) exportadas desde Easy Twin | `python server/models/model_server.py --model examples/Deposito.fmu` |
| [Modelo del motor en JSON](../examples/Motor.model.json) | `python server/models/model_server.py --model examples/Motor.model.json` |
| FMU de confianza con binario compatible y FMI 2.0 Co-Simulation | `python server/models/model_server.py --trusted-fmu MiModelo.fmu` |

**Ecuaciones de Easy Twin.** En [Modelos FMI](FMI.md) define las entradas, parámetros, estados y salidas y descarga el JSON o la FMU. Copia el archivo en la máquina del servidor. Con `--model`, Python lee las expresiones del JSON o de `resources/easytwin.json` dentro de la FMU y las integra mediante Runge–Kutta de cuarto orden. Se publican los estados como salidas. En este modo el servidor ignora el código C y los binarios del paquete. En el depósito exportado, con una entrada constante de 4 L/s, la lectura a los 10 s es de unos 30,230 L y un nivel del 48,76 %.

**FMU binaria externa.** Instala [FMPy](https://fmpy.readthedocs.io/en/latest/) en el entorno Python del servidor con `python -m pip install fmpy`. Solo el administrador de la máquina puede elegir al arrancar qué FMU local ejecutará `--trusted-fmu`. La biblioteca nativa de la FMU se ejecuta con los permisos del proceso, por lo que debes verificar su procedencia y usar un entorno aislado con permisos mínimos. La API no permite subir binarios, elegir archivos ni cambiar de modelo.

Este adaptador usa una instancia de **FMI 2.0 Co-Simulation** con inicio en t = 0 y pasos síncronos. Si la FMU no indica su paso de comunicación se usan 0,02 s. Puedes indicar otro con `--step 0.01` si la unidad lo admite. Se exponen escalares `Real`, `Integer` y `Boolean` con causalidad `input`, `output` o `parameter`. Hace falta un binario para la plataforma donde se ejecuta Python. Las FMU que contienen solo fuentes C requieren compilación externa o, si llevan las ecuaciones editables de Easy Twin, la opción `--model` anterior.

## Conectarse desde otra máquina

El programa se enlaza exclusivamente a `127.0.0.1`. Para una conexión entre dos equipos, coloca el adaptador en la máquina que calcula el modelo y publica sus rutas mediante un proxy HTTPS autenticado. La URL del perfil identifica el servidor. El origen autorizado identifica **la página del editor** que hace la petición desde el navegador.

1. En el host del modelo configura un secreto de acceso aleatorio en la variable de entorno `EASY_TWIN_MODEL_TOKEN` del proceso. Conserva el valor en el gestor de secretos de tu organización. El cliente lo enviará en el encabezado `Authorization`. No lo incluyas en la URL ni en el repositorio.
2. Arranca el servicio, por ejemplo con `python server/models/model_server.py --model examples/Deposito.fmu --origin https://editor.empresa.example`. Si el usuario abre el editor local, usa `--origin http://127.0.0.1:4173`. Repite `--origin` para añadir otros orígenes de confianza. Escribe el origen exacto sin barra final ni ruta. Al especificar orígenes se sustituye la lista local predeterminada de los puertos 4173 y 4176. Los orígenes externos requieren token.
3. En el proxy configura un certificado válido y control de acceso. Por ejemplo, publica `https://modelos.empresa.example/deposito/` y reenvía las peticiones a `http://127.0.0.1:4197/` quitando el prefijo `/deposito`. Envía al adaptador el encabezado `Host: 127.0.0.1:4197` y conserva `Origin` y `Authorization`. Permite la consulta previa `OPTIONS` del navegador y evita almacenar las lecturas en caché o registrar el token. Consulta las [directivas del proxy NGINX](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header).
4. En **Señales**, configura la dirección `https://modelos.empresa.example/deposito` y pega solo el valor del token, sin el prefijo `Bearer`. Guarda el perfil y conecta. El token se vuelve a introducir al iniciar una nueva sesión.

Usa el servidor de ejemplo para pruebas de integración. El paso de cálculo y la frecuencia de muestreo del navegador son independientes. No hay garantía de tiempo real ni sincronización exacta de pasos entre modelos.

## Contrato para adaptar otro servicio

| Método y ruta relativos a la URL base | Datos |
| --- | --- |
| `GET /model` | Nombre, versión FMI si procede, autorización de escritura y lista de variables |
| `GET /values` | Último instante simulado en segundos y valores escalares por nombre |
| `POST /inputs` | Opcional. Recibe `{"values":{"caudal":3.5}}` y devuelve la muestra actualizada con el mismo formato que `/values` |

Ejemplo abreviado de `GET /model` para una aplicación que sirve una entrada y una salida.

```json
{
  "name": "Depósito 01",
  "fmiVersion": "2.0",
  "writable": true,
  "variables": [
    {"name":"caudal","type":"Real","causality":"input","unit":"L/s","description":"Caudal de entrada"},
    {"name":"nivel","type":"Real","causality":"output","unit":"%","description":"Nivel de llenado"}
  ]
}
```

Respuesta correspondiente de `GET /values`.

```json
{"time":10,"values":{"nivel":48.75729932,"caudal":4}}
```

Las respuestas se envían como `application/json`. Los nombres deben ser únicos. Señales admite hasta 5 000 variables y 2 MiB por respuesta. El adaptador limita cada solicitud de escritura a 16 KiB. Un error 401 indica que falta el token o no coincide, un 403 apunta al origen o al encabezado del host, y un 405 indica una operación no admitida. Si el servidor devuelve un 503, comprueba el proceso de simulación y su última lectura antes de repetir una escritura.

Puedes ejecutar las pruebas de la API local con `python tests/automation/models/testmodelserver.py -v`. Usan puertos temporales de bucle local, un depósito de prueba y los archivos de ejemplo del repositorio.
