# Línea 07 · Ciclo de demostración

Abre el [ciclo de fábrica](https://untxen.github.io/one-shot-digital-twin/?program=line) y pulsa **Ejecutar**. Desde el editor usa **Flujos → Línea 07 → Ejecutar**. El botón contiguo avanza paso a paso. El cuadrado cancela el programa. **Archivo de flujo → Recuperar anterior** permite volver al grafo que tenías antes de cargar el ejemplo.

El [programa](../examples/linea.axisflow.json) recorre 27 pasos y conserva el último resultado en la barra inferior. Puedes acercar el grafo con la rueda, mover las cajas, editar sus parámetros y guardar otra versión.

1. Abre Nova Cola y muestra los puestos de llenado y envasado en marcha.
2. Lee el contador sintético `Linea.Contador` de Señales y lo guarda en `novaContador`. La [receta ST](../examples/linea.st) calcula la orientación y el recorrido del hombro según el resto del contador al dividir entre cuatro.
3. **Simular FANUC** arranca la línea con Rapier. El nodo **Herramienta R02** usa `robot.tool` para elegir el efector y toma el control manual en ese fotograma. El FANUC M-710iC/50E de R02 gira, baja, espera, sube y retorna. J1 y J2 corresponden a los índices globales 7 y 8. La pinza ensaya la trayectoria sin sujetar producto. **Finalizar R02** detiene la simulación antes del ensayo de impacto.
4. `factory.impact` abre la [comparación de tres muros](LEEME.md#comparaci%C3%B3n-de-impactos). Cada carril enfrenta un MiR 100 de 67 kg a doce cajas. La masa por caja es de 1 kg en el primer carril, 5 kg en el segundo y 35 kg en el tercero. `flow.monitor` espera el primer contacto directo entre vehículo y caja, el final de la reproducción o un máximo de doce segundos.
5. El programa deja transcurrir otros 2,2 segundos, pausa la animación y lee `scene.info`. El [segundo bloque ST](../examples/parada.st) toma el mayor de los dos recuentos de contactos. La decisión muestra una parada simulada si hubo contacto o informa de la ausencia de impactos.

El informe cuenta **contactos**, incluso si una caja conserva el equilibrio. Para consultar las **caídas** por carril, usa `/scene.info {}` con la prueba abierta. En `walls.lanes` cada entrada incluye `kg`, `fallen`, `total`, `hits`, velocidad del vehículo en m/s y desplazamiento medio `shift` en metros. En el grafo, después del nodo **Muestrear Rapier**, puedes usar `$fabrica.walls.lanes.0.fallen` para leer el primer muro. La captura del programa puede ser anterior a los cinco segundos que dura el [ensayo completo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1).

Para usar una señal propia, configura primero su perfil en **Señales**. Edita el nodo **Contador de línea** y cambia `profile` y `source` por los datos de tu perfil. La receta requiere un contador entero. El programa usa entradas de lectura y controla únicamente la simulación. La prueba de caída y su lógica de parada carecen de función de seguridad industrial.

## Alternar entre la línea y el control de ejes

En [Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0), **Simular** inicia el ciclo con la física de Rapier. Pulsa **Control de ejes** para pausar el programa de las máquinas en el fotograma actual y probar una postura por ejes o cinemática inversa. **Reanudar línea** recupera la trayectoria programada en ese fotograma. **Detener** termina la simulación.

Para hacer lo mismo en tu propio flujo, añade nodos `simulation.start` con los parámetros `{}` para arrancar, `{"manual":true}` para intervenir y `{"manual":false}` para reanudar. Termina con `simulation.stop`. Los nodos `robot.axis`, `robot.ik` y `robot.tool` pasan a control manual automáticamente. También lo hacen las [señales aplicadas a ejes](SENALES.md#control-de-ejes-en-nova-cola). La lectura del contador de este ejemplo deja que la línea siga avanzando.

## Structured Text en un nodo

Añade **Structured Text**, escribe el código o abre un archivo `.st`. En **Entradas JSON** indica los nombres y los valores o referencias del flujo, por ejemplo `{"Piezas":"$sensor.value"}`. En **Guardar resultado en** escribe `receta` y pulsa **Aplicar**. En otro nodo puedes usar `$receta.Giro`.

El intérprete en el navegador admite un subconjunto de Structured Text con números finitos, booleanos, asignaciones `:=`, bloques `IF / THEN / ELSE / END_IF`, comparaciones, operadores aritméticos, `MOD`, `AND`, `OR`, `NOT`, `XOR` y funciones `ABS`, `MIN`, `MAX` y `LIMIT`. Cada asignación o bloque termina en punto y coma. Las referencias externas usan las mayúsculas de la primera asignación. El mismo nodo conserva su estado al repetirlo en un flujo y admite temporizadores, contadores y bloques de función propios. Cada ejecución avanza el tiempo simulado un ciclo. Los programas con declaraciones admiten 65 536 caracteres y 16 384 tokens. Los fragmentos sin declarar admiten 8 192 caracteres y 1 024 tokens. Consulta la [referencia del editor](STRUCTURED-TEXT.md). El intérprete no ejecuta programas IEC completos ni accede al sistema operativo.

## Copilot y MCP

Ejecuta `workflow.line` y luego `workflow.run`. Usa `workflow.step` para avanzar un nodo, `workflow.stop` para cancelar y `workflow.get` para consultar el grafo y el informe. El campo `report.control.Contactos` contiene el conteo y `report.resultado` recoge la decisión. Cada comando se invoca mediante `axis_run`, con `params` igual a la cadena `"{}"`.

Para comprobar ambos caminos del grafo, las órdenes de los ejes, las colisiones y el intérprete, ejecuta `node tests/automation/flows/testline.mjs` con las dependencias de desarrollo instaladas. La comparación de masas se prueba por separado con `node tests/physics/testwalls.mjs`.

## Inspeccionar procesos

Estos ejemplos son independientes del programa de 27 pasos. Abre Nova Cola y pulsa **Detener** si hay una simulación activa. En el Copilot, usa una orden de la tabla para encuadrar la operación y arrancar la reproducción. El parámetro `slow` activa la cámara lenta a ¼×. Para recuperar la velocidad normal, pulsa **¼×** en el panel o repite la orden con `"slow":false`.

| Vista a ¼× | Orden |
| --- | --- |
| [Cuba sobre el MiR](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1) | `/factory.process {"type":"tank","play":true,"slow":true}` |
| [Giro del MiR en primer plano](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1) | `/factory.process {"type":"tank","play":true,"detail":true,"refraction":true,"slow":true}` |
| [Llenado de botellas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) | `/factory.process {"type":"fill","play":true,"slow":true}` |
| [Alimentación de cajas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton&slow=1) | `/factory.process {"type":"carton","play":true,"slow":true}` |
| [Encajonado de dos filas de tres PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1) | `/factory.process {"type":"pack","play":true,"slow":true}` |
| [Cierre de solapas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=close&slow=1) | `/factory.process {"type":"close","play":true,"slow":true}` |
| [Flejado doble](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1) | `/factory.process {"type":"strap","play":true,"slow":true}` |

Para cambiar solo el encuadre del proceso, usa `factory.camera` con el índice de la vista. Por ejemplo, `/factory.camera {"index":19}` encuadra el pórtico, el índice 21 corresponde a las solapas y el 20 al flejado.

También puedes usar `preforms`, `source` y `curtain` en `type` para ver la alimentación de preformas, la sopladora y la cortina. Para leer el estado del fotograma actual sin mover la cámara, omite `play` y `slow`. Prueba `/factory.process {"type":"strap"}`. El valor `strap.phase` indica la fase de la flejadora y `strap.tension` el avance del tensado de 0 a 1. El campo `stock` indica cuántas cajas hay en el [pulmón de acumulación](LEEME.md#encajonado-y-flejado). Las entradas y salidas se contabilizan sin seguimiento individual en el interior.

En **Flujos**, añade un nodo **Procesos de la fábrica** con `type` igual a `pack`, y activa `play` y `slow`. Conecta un nodo de espera y después otro **Procesos de la fábrica** con solo `type` igual a `pack`. Guarda la lectura en `lote`. Usa `$lote.bottles` en un nodo posterior para distinguir entre caja vacía, primera fila de tres y carga completa de seis. La espera se mide en segundos reales, también en cámara lenta.

Para repetir una lectura en el mismo instante, sustituye la espera por **Línea de tiempo** con `playing` desactivado y un fotograma concreto. Estos puntos de la fábrica original permiten comprobar cada operación. En Copilot ejecuta primero la orden de cámara y después la de la columna central.

| Proceso activo | Pausar y situar la línea | Lectura esperada |
| --- | --- | --- |
| `tank` | `/timeline.set {"frame":80,"playing":false}` | El MiR gira, hay gotas en vuelo y el volumen total sigue en 62 L. |
| `fill` | `/timeline.set {"frame":24,"playing":false}` | Los tres chorros están activos, con gotas y burbujas. |
| `pack` | `/timeline.set {"frame":109,"playing":false}` | Hay seis botellas en la caja y la pinza empieza a retirarse. |
| `close` | `/timeline.set {"frame":130,"playing":false}` | Las solapas cortas ya están plegadas y las largas están girando. |
| `strap` | `/timeline.set {"frame":194,"playing":false}` | El tensado está completo y el cabezal está en soldadura y corte. |

La encajonadora y la flejadora trabajan en paralelo. En el fotograma 194, por ejemplo, `phase` describe la carga de la siguiente caja y `strap.phase` describe el flejado de la anterior.

Para abrir la flejadora desde otro cliente MCP, pasa a `axis_run` estos argumentos con `params` como texto JSON.

```json
{"command":"factory.process","params":"{\"type\":\"strap\",\"play\":true,\"slow\":true}"}
```

## Comparar la refracción

En WebGL 2, abre el giro con `/factory.process {"type":"tank","play":true,"detail":true,"refraction":true,"slow":true}`. La opción `detail` junto con `play` inicia el seguimiento en primer plano en el fotograma 73. Después ejecuta estas órdenes en el Copilot, de una en una.

| Orden | Resultado |
| --- | --- |
| `/timeline.set {"frame":80,"playing":false}` | Congela la ola durante el giro. |
| `/factory.process {"type":"tank","refraction":false}` | Desactiva la desviación óptica del fondo y devuelve las lecturas del fotograma. |
| `/factory.process {"type":"tank","refraction":true}` | Vuelve a activar el efecto. Compara los contornos del fondo con la imagen anterior. Los campos `litres`, `crest`, `trough` y `droplets` mantienen sus valores. |
| `/render.live {"enabled":true}` | Añade reflejos y oclusión de contacto en pantalla. El botón **RT** controla este mismo efecto. |
| `/render.live {"enabled":false}` | Apaga **RT** y conserva el ajuste de **Refracción**. |

El parámetro opcional `refraction` cambia la casilla compartida por la cuba y los envases. Omitirlo conserva el ajuste. La respuesta indica si está habilitado en el visor. En el visor por CPU siempre devuelve `false`. Este ajuste deja intactos los [motores de imagen fija](LEEME.md#render-y-rendimiento).

En un nodo **Procesos de la fábrica** usa los mismos parámetros. Desde un cliente MCP, estos argumentos de `axis_run` inician el giro con la refracción activada.

```json
{"command":"factory.process","params":"{\"type\":\"tank\",\"play\":true,\"detail\":true,\"refraction\":true,\"slow\":true}"}
```

## Ensayo de la cortina

Este segundo ejemplo aplica tejido a la [cortina de tiras](LEEME.md#cortina-de-tiras), inicia el paso del MiR y toma una lectura del desvío. Guarda tu programa anterior. Con Nova Cola abierta, copia el JSON en `cortina.axisflow.json` y cárgalo en **Flujos → Archivo de flujo → Abrir flujo…**. Pulsa **Ejecutar**. El nodo ST convierte metros a centímetros.

```json
{
  "version": 1,
  "name": "Paso del MiR por tejido",
  "start": "paso",
  "nodes": [
    {"id":"paso","command":"factory.curtain","params":{"material":"fabric","stiffness":0.24,"play":true},"next":"espera","x":24,"y":24},
    {"id":"espera","command":"flow.wait","params":{"seconds":1.5},"next":"leer","x":244,"y":24},
    {"id":"leer","command":"factory.curtain","params":{},"as":"tiras","next":"medir","x":464,"y":24},
    {"id":"medir","command":"flow.st","params":{"code":"Centimetros := Distancia * 100;","inputs":{"Distancia":"$tiras.deflection"}},"as":"medida","next":"pausa","x":464,"y":144},
    {"id":"pausa","command":"timeline.set","params":{"playing":false},"x":244,"y":144}
  ]
}
```

Consulta `report.medida.Centimetros` con `/workflow.get {}`. La espera usa tiempo real y el resultado depende del fotograma en que se tome la muestra. Para ensayar el otro material, cambia `fabric` por `pvc` y vuelve a ejecutar. El valor explícito de `stiffness` se mantiene en ambos ensayos. Borra ese campo para usar la rigidez predeterminada de cada material.
