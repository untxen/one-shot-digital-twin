# Cambio de palés en la línea 07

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
| Retira las horquillas y las eleva hasta la quinta altura | 658–764 | 718–824 |
| Recoge el palé superior y vuelve a la célula | 764–938 | 824–998 |
| Deposita el vacío, sale y se cierra la verja | 938–1016 | 998–1076 |
| El FANUC deja la primera caja sobre el palé de reposición | 1132 | 1192 |

## Copilot y comprobaciones

El comando `factory.pallets` admite `show` para mostrar el panel y `replay` para iniciar la secuencia. La respuesta incluye el inventario en `pallets` y la actividad de cada apilador en `trucks`. El campo `load` indica el palé que transporta o queda en `null` cuando circula en vacío. `reserve` cuenta los palés disponibles en su pila y `gate` indica la apertura de la verja de 0 a 1.

En [pallets.js](src/pallets.js) se calculan posición, orientación, altura de horquillas y estado de cada palé. [driver.js](src/driver.js) coloca al G2 sobre sus ruedas. La escena usa trayectorias programadas y una postura de agarre fija. La secuencia ilustra un ciclo de trabajo y carece de validación para controlar maquinaria real.

Para comprobar la maniobra ejecuta `node testpallets.mjs`. La prueba recorre ambas células a intervalos de medio fotograma, comprueba los huecos de los palés, el inventario y los barridos contra las mallas de la fábrica. También comprueba el encuadre del G2 al girar. `node testfactory.mjs` incluye la misma prueba.

## Modelos y adaptaciones

Se han separado las horquillas del [apilador NVIDIA A01](https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/vehicle_forklift_orange_a01/simready_usd/sm_vehicle_forklift_orange_a01_01.usd) y se han desplazado sus patas de apoyo para que las ruedas pasen a ambos lados del [palé NVIDIA A07](https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/pallet_block_a07/simready_usd/sm_pallet_block_a07_01.usd). La base móvil del [AGIBOT G2 OmniPicker](https://huggingface.co/datasets/agibot-assets/simready-assets/blob/b0628c2800bb1d64559489d6b2b8643b0d502fcc/g2_omnipicker/simready_usd/g2_omnipicker.usda) sigue la trayectoria del timón. Consulta las [licencias y atribuciones](src/simready.txt).
