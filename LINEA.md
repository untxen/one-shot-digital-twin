# Línea 07 · Ciclo de demostración

Abre el [ciclo de fábrica](https://untxen.github.io/one-shot-digital-twin/?program=line) y pulsa **Ejecutar**. Desde el editor usa **Flujos → Línea 07 → Ejecutar**. El botón contiguo avanza paso a paso. El cuadrado cancela el programa. **Archivo de flujo → Recuperar anterior** permite volver al grafo que tenías antes de cargar el ejemplo.

El [programa](examples/linea.axisflow.json) recorre 27 pasos y conserva el último resultado en la barra inferior. Puedes acercar el grafo con la rueda, mover las cajas, editar sus parámetros y guardar otra versión.

1. Abre Nova Cola y muestra los puestos de llenado y envasado en marcha.
2. Lee el contador sintético `Linea.Contador` de Señales y lo guarda en `novaContador`. La [receta ST](examples/linea.st) calcula la orientación y el recorrido del hombro según el resto del contador al dividir entre cuatro.
3. El FANUC M-710iC/50E de R02 gira, baja, espera, sube y retorna. J1 y J2 corresponden a los índices globales 7 y 8. La pinza ensaya la trayectoria sin sujetar producto.
4. `factory.impact` abre la [comparación de tres muros](LEEME.md#comparaci%C3%B3n-de-impactos). Cada carril enfrenta un MiR 100 de 67 kg a doce cajas. La masa por caja es de 1 kg en el primer carril, 5 kg en el segundo y 35 kg en el tercero. `flow.monitor` espera el primer contacto directo entre vehículo y caja, el final de la reproducción o un máximo de doce segundos.
5. El programa deja transcurrir otros 2,2 segundos, pausa la animación y lee `scene.info`. El [segundo bloque ST](examples/parada.st) toma el mayor de los dos recuentos de contactos. La decisión muestra una parada simulada si hubo contacto o informa de la ausencia de impactos.

El informe cuenta **contactos**, incluso si una caja conserva el equilibrio. Para consultar las **caídas** por carril, usa `/scene.info {}` con la prueba abierta. En `walls.lanes` cada entrada incluye `kg`, `fallen`, `total`, `hits`, velocidad del vehículo en m/s y desplazamiento medio `shift` en metros. En el grafo, después del nodo **Muestrear Rapier**, puedes usar `$fabrica.walls.lanes.0.fallen` para leer el primer muro. La captura del programa puede ser anterior a los cinco segundos que dura el [ensayo completo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1).

Para usar una señal propia, configura primero su perfil en **Señales**. Edita el nodo **Contador de línea** y cambia `profile` y `source` por los datos de tu perfil. La receta requiere un contador entero. El programa usa entradas de lectura y controla únicamente la simulación. La prueba de caída y su lógica de parada carecen de función de seguridad industrial.

## Structured Text en un nodo

Añade **Structured Text**, escribe el código o abre un archivo `.st`. En **Entradas JSON** indica los nombres y los valores o referencias del flujo, por ejemplo `{"Piezas":"$sensor.value"}`. En **Guardar resultado en** escribe `receta` y pulsa **Aplicar**. En otro nodo puedes usar `$receta.Giro`.

El intérprete en el navegador admite un subconjunto de Structured Text con números finitos, booleanos, asignaciones `:=`, bloques `IF / THEN / ELSE / END_IF`, comparaciones, operadores aritméticos, `MOD`, `AND`, `OR`, `NOT`, `XOR` y funciones `ABS`, `MIN`, `MAX` y `LIMIT`. Cada asignación o bloque termina en punto y coma. Las referencias externas usan las mayúsculas de la primera asignación. Los bucles y las temporizaciones se programan con nodos del flujo. Cada nodo ST admite 8 192 caracteres y 1 024 símbolos. El intérprete no ejecuta programas IEC completos ni accede al sistema operativo.

## Copilot y MCP

Ejecuta `workflow.line` y luego `workflow.run`. Usa `workflow.step` para avanzar un nodo, `workflow.stop` para cancelar y `workflow.get` para consultar el grafo y el informe. El campo `report.control.Contactos` contiene el conteo y `report.resultado` recoge la decisión. Cada comando se invoca mediante `axis_run`, con `params` igual a la cadena `"{}"`.

Para comprobar ambos caminos del grafo, las órdenes de los ejes, las colisiones y el intérprete, ejecuta `node testline.mjs` con las dependencias de desarrollo instaladas. La comparación de masas se prueba por separado con `node testwalls.mjs`.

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
