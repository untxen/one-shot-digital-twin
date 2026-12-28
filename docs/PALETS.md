# Cambio de palés en la línea 07

En [Almacén W07](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse), la cámara acompaña a la carretilla entre las salidas y la estantería. Arrastra la vista para tomar el control de la cámara. Para ver la recogida de la primera carga, pausa el primer turno y ve al fotograma 790.

[![El operario de W07 recoge el palé de D02 mientras D03 espera en la cola](../examples/recogida-w07.jpg)](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse)

Abre la [demo de expedición](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) o pulsa **Palés** en el visor. **Repetir** vuelve al final de la carga. La barra espaciadora pausa el recorrido para inspeccionar las horquillas, las verjas y la reserva. El panel sigue el fotograma que elijas en la línea de tiempo.

Cada puesto tiene una carretilla y un AGIBOT G2 OmniPicker que sujeta el timón. El mismo conjunto retira el palé de doce cajas, lo deja en expedición y vuelve con el palé superior de una pila de cinco. Al terminar quedan cuatro vacíos en cada reserva y el FANUC ya ha colocado la primera caja del siguiente lote.

| Puesto | Apilador | Palé de salida | Muelle | Reposición | Reserva restante |
|---|---|---|---|---|---|
| R03 | AP03 | R03-01 | D03 | R03-02 | R03-03 a R03-06 |
| R02 | AP02 | R02-01 | D02 | R02-02 | R02-03 a R02-06 |

## Qué observar

El ciclo dura 1.200 fotogramas a 24 fotogramas por segundo. R02 empieza 60 fotogramas después de R03.

| Acción | R03 | R02 |
|---|---|---|
| El FANUC completa la carga | 404 | 464 |
| El brazo queda recogido y se eleva la verja | 448–474 | 508–534 |
| El apilador entra y levanta el palé lleno | 474–526 | 534–586 |
| Retrocede, gira y descarga en el muelle | 526–658 | 586–718 |
| El G2 ha retirado las horquillas y el muelle queda libre | 696 | 756 |
| Retira las horquillas y las eleva hasta la quinta altura | 658–764 | 718–824 |
| Recoge el palé superior y vuelve a la célula | 764–938 | 824–998 |
| Deposita el vacío, sale y se cierra la verja | 938–1016 | 998–1076 |
| El FANUC deja la primera caja sobre el palé de reposición | 1132 | 1192 |

## Cómo conduce el G2

La base del G2 marca el recorrido. En [pallets.js](../src/factory/logistics/pallets.js) se programa su avance, su frenada y su giro. Un anclaje rígido une el punto medio de las pinzas con el centro de los puños del timón. El editor resuelve la posición y la orientación del apilador cada vez que cambia la pose del G2. La pista de movimiento para exportación se calcula con los mismos puntos mediante `clampPose`.

Para comprobar la unión, pausa la línea en el fotograma 590 y abre **Física → Clamp · Anclaje → 2 anclajes**. Elige **Carretilla_R03** para revisar el vínculo de AP03 con el G2 de D03. La otra entrada corresponde a AP02 en D02. Puedes editar los puntos de ajuste, actualizar la unión o pulsar **Soltar**. Con el anclaje activo, mover o girar la base del G2 en el editor también mueve la carretilla. Si la sueltas, puedes recuperar la unión original con **Deshacer**.

El anclaje guía el apilador. La rodadura de las ruedas, la elevación de horquillas y los traslados de palés y cajas se programan para la ruta de fábrica. Tras probar una posición manual, deshaz los cambios antes de reproducir el ciclo completo.

El G2 orienta cuatro módulos de rueda independientes. Los dos rodillos delanteros del apilador conservan su eje transversal y los dos traseros se orientan. El conjunto se detiene seis fotogramas antes y después de cada giro para cambiar la dirección de las ruedas. Al girar sobre el punto medio del eje delantero, los dos rodillos recorren arcos en sentidos opuestos. [driver-kinematics.js](../src/factory/logistics/driver-kinematics.js) calcula el giro según el radio y la trayectoria de cada rueda y ajusta la altura al cruzar el carril del suelo.

La secuencia de 1.200 fotogramas **comprime el tiempo**. A 1× dura 50 segundos y la base alcanza 3,27 m/s. A **0,45×** dura unos 111 segundos y el máximo baja a 1,47 m/s, dentro de los 1,5 m/s de la [ficha del G2, página 10](https://cms-tos.agibot.com/manuals/20261029/20261112/AGIBOT-Product-Brochure-EN-20261029-b3a1750497f9.pdf#page=10). El modelo supone que el apilador está motorizado y que el robot lo guía con una postura de agarre fija. La simulación cinemática ilustra el recorrido. No calcula el esfuerzo de las pinzas, el par motor ni la adherencia disponible, y carece de validación para controlar maquinaria real.

## Del muelle al almacén

Cuando el G2 retira las horquillas, el palé queda **En cola**. Con el puesto W07 en automático, el operario recoge una carga por turno. La otra espera en su muelle. Al completar el bucle, cambia el turno y se reinician la producción y el inventario de la demostración. Mover el cursor de la línea de tiempo conserva el turno actual.

| Turno | Palé | Salida | Inserción y elevación | Depósito en estantería | Hueco |
|---|---|---|---|---|---|
| 1 | R02-01 | D02 OUT | 756–792 | 1097–1112 | R05-02, nivel superior |
| 2 | R03-01 | D03 OUT | 696–732 | 1148–1160 | R05-01, nivel inferior |

Sigue el identificador de la carga en el panel **Palés**. Al levantarla, el puesto pasa a **W07** y el estado cambia a **En traslado**. Una vez apoyada en su destino, la fila indica **Almacenado**. Durante todo el recorrido se conservan el palé A07, sus nueve cajas iniciales y las tres colocadas por el FANUC, incluidas sus doce etiquetas. La siguiente caja del brazo pertenece al palé de reposición.

## Copilot y comprobaciones

El comando `factory.pallets` admite `show` para mostrar el panel y `replay` para iniciar la secuencia. La respuesta incluye el inventario en `pallets` y la actividad de cada apilador en `trucks`. El campo `load` indica el palé que transporta o queda en `null` cuando circula en vacío. `reserve` cuenta los palés disponibles en su pila y `gate` indica la apertura de la verja de 0 a 1.

El campo `queue` enumera las cargas disponibles en los muelles. En `outbound`, cada carga depositada indica el muelle, el fotograma de disponibilidad (`ready`) y su fase. `unloading` indica que las horquillas todavía están saliendo, `queued` que el palé espera, `carried` que W07 lo transporta y `stored` que ya está depositado.

Con `clamp.list` puedes consultar los dos anclajes, sus identificadores de objeto y de robot y el error de unión en milímetros (`residualMm`). Los comandos `clamp.release` y `clamp.attach` permiten soltar y volver a anclar desde Copilot. Para distinguir los dos G2, usa el identificador `anchor` de la carretilla correspondiente.

Para comprobar la maniobra ejecuta `node tests/factory/logistics/testpallets.mjs`. La prueba resuelve ambos anclajes cada cuarto de fotograma durante todo el ciclo y comprueba movimiento manual, liberación y restauración. A intervalos de medio fotograma comprueba el avance de las 16 ruedas sin deslizamiento lateral, los huecos de los palés, el inventario y los barridos contra las mallas de la fábrica y el pavimento. También mide la separación entre horquillas y madera durante el transporte y comprueba el encuadre del G2 al girar. `node tests/factory/testfactory.mjs` incluye la misma prueba.

Con `node tests/factory/logistics/testpallets.mjs --warehouse` se ejecutan además los dos turnos completos del operario W07. Las 4.802 muestras comprueban los anclajes del G2 y el paso por la cola, el transporte y el depósito de las dos cargas con sus 24 etiquetas originales.

## Modelos y adaptaciones

Se han separado las horquillas y ruedas del [apilador NVIDIA A01](https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/vehicle_forklift_orange_a01/simready_usd/sm_vehicle_forklift_orange_a01_01.usd), adaptado la dirección trasera y desplazado las patas de apoyo para pasar a ambos lados del [palé NVIDIA A07](https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/pallet_block_a07/simready_usd/sm_pallet_block_a07_01.usd). [driver.js](../src/factory/logistics/driver.js) separa las ruedas y los soportes del [AGIBOT G2 OmniPicker](https://huggingface.co/datasets/agibot-assets/simready-assets/blob/b0628c2800bb1d64559489d6b2b8643b0d502fcc/g2_omnipicker/simready_usd/g2_omnipicker.usda) y ajusta los extremos de las pinzas al timón. Consulta las [licencias y atribuciones](../assets/plant/simready.txt).
