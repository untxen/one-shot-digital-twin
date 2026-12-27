# Línea 07 · Ciclo de demostración

En **Flujos** pulsa **Línea 07** y después **Ejecutar**. El botón contiguo avanza paso a paso. El cuadrado cancela el programa. **Archivo de flujo → Recuperar anterior** permite volver al grafo que tenías antes de cargar el ejemplo.

El [programa](examples/linea.axisflow.json) recorre 27 pasos y conserva el último resultado en la barra inferior. Puedes acercar el grafo con la rueda, mover las cajas, editar sus parámetros y guardar otra versión.

1. Abre Nova Cola y muestra los puestos de llenado y envasado en marcha.
2. Lee el contador sintético `Linea.Contador` de Señales y lo guarda en `novaContador`. La [receta ST](examples/linea.st) calcula la orientación y el recorrido del hombro según el resto del contador al dividir entre cuatro.
3. El FANUC M-710iC/50E de R02 gira, baja, espera, sube y retorna. J1 y J2 corresponden a los índices globales 7 y 8. La pinza ensaya la trayectoria sin sujetar producto.
4. La cámara sigue la prueba del MiR 100. `flow.monitor` espera hasta doce segundos el primer contacto impulsado de Rapier. El programa deja caer la carga y pausa la animación.
5. El [segundo bloque ST](examples/parada.st) compara la lectura inicial con el conteo final. La decisión muestra una parada simulada si hubo contacto o informa de la ausencia de impactos.

Para usar una señal propia, configura primero su perfil en **Señales**. Edita el nodo **Contador de línea** y cambia `profile` y `source` por los datos de tu perfil. La receta requiere un contador entero. El programa usa entradas de lectura y controla únicamente la simulación. La prueba de caída y su lógica de parada carecen de función de seguridad industrial.

## Structured Text en un nodo

Añade **Structured Text**, escribe el código o abre un archivo `.st`. En **Entradas JSON** indica los nombres y los valores o referencias del flujo, por ejemplo `{"Piezas":"$sensor.value"}`. En **Guardar resultado en** escribe `receta` y pulsa **Aplicar**. En otro nodo puedes usar `$receta.Giro`.

El intérprete en el navegador admite un subconjunto de Structured Text con números finitos, booleanos, asignaciones `:=`, bloques `IF / THEN / ELSE / END_IF`, comparaciones, operadores aritméticos, `MOD`, `AND`, `OR`, `NOT`, `XOR` y funciones `ABS`, `MIN`, `MAX` y `LIMIT`. Cada asignación o bloque termina en punto y coma. Las referencias externas usan las mayúsculas de la primera asignación. Los bucles y las temporizaciones se programan con nodos del flujo. Cada nodo ST admite 8 192 caracteres y 1 024 símbolos. El intérprete no ejecuta programas IEC completos ni accede al sistema operativo.

## Copilot y MCP

Ejecuta `workflow.line` y luego `workflow.run`. Usa `workflow.step` para avanzar un nodo, `workflow.stop` para cancelar y `workflow.get` para consultar el grafo y el informe. El campo `report.control.Contactos` contiene el conteo y `report.resultado` recoge la decisión. Cada comando se invoca mediante `axis_run`, con `params` igual a la cadena `"{}"`.

Para comprobar ambos caminos del grafo, las órdenes de los ejes, las colisiones y el intérprete, ejecuta `node testline.mjs` con las dependencias de desarrollo instaladas.
