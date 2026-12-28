# Geometría de la fábrica

La escena **NOVA COLA 07** combina 24 modelos distintos de NVIDIA, el manipulador móvil G2 OmniPicker de AGIBOT y el MiR 100 de DFKI. Algunas máquinas reutilizan piezas de un mismo modelo. [Los créditos del paquete](../assets/plant/simready.txt) recogen los archivos de origen, sus revisiones, los autores, las modificaciones y las licencias.

## Vistas de detalle

| Abrir en el navegador | Qué observar |
|---|---|
| [Máquinas del centro](https://untxen.github.io/one-shot-digital-twin/?machines=1) | Sigue la tubería de agua hasta las tres boquillas. Busca los sensores a ambos lados de la cinta, los resguardos transparentes y el puente de inspección. |
| [Panel de dosificación](https://untxen.github.io/one-shot-digital-twin/?hmi=1) | Compara el volumen por boquilla con la curva de llenado, el lote, el recuento de envases y la velocidad de la banda. |
| [Entrada PET](https://untxen.github.io/one-shot-digital-twin/?petin=1) | Sigue las marcas oscuras de los rodillos al entrar el lote bajo la cubierta. Gira la cámara para ver el motor, las guías y los sensores. |
| [Puerta de seguridad A01](https://untxen.github.io/one-shot-digital-twin/?guard=1) | Localiza la bisagra continua, el pestillo, el pomo del cerrojo y el tirador tubular. |
| [Madera del palé](https://untxen.github.io/one-shot-digital-twin/?pallet=1) | Acércate a la reserva de R03. Observa la fibra de las tablas y los huecos por donde entran las horquillas. |
| [Apilador A01](https://untxen.github.io/one-shot-digital-twin/?forklift=1) | Inspecciona la carrocería, el timón y las etiquetas. Reproduce el ciclo para seguir la entrega de los palés. |
| [Pupitre del CNC](https://untxen.github.io/one-shot-digital-twin/?hmi=cnc) | Observa las revoluciones del husillo y las posiciones X, Y y Z en milímetros mientras cambia la fase de mecanizado. |
| [Mesa de control de calidad](https://untxen.github.io/one-shot-digital-twin/?qa=1) | Acércate a la balanza, los patrones de masa, el terminal de lectura y la caja de muestras. |
| [Etiqueta de una caja](https://untxen.github.io/one-shot-digital-twin/?label=1) | La línea se detiene en el fotograma 1020 para que puedas leer la referencia `07010101` entre los dos flejes. Pulsa **Espacio** para seguir la entrega al robot R03. |

## Inventario por zona

| Zona | Modelos de origen | Piezas específicas de la línea y motivo |
|---|---|---|
| Nave y muelles | Viga A01, luminaria suspendida A01 y alarma mural A01 de NVIDIA | Suelo, carriles, pilares, ventanas, cerchas, puertas, rótulos, bolardos y tuberías ajustados a los pasos, la cámara y la altura de los equipos. |
| Mezcla y proceso | Resguardo de malla A04 | Cuatro tanques, tapas, manómetros, válvulas y colector con diámetros y acometidas propios. |
| Alimentación | FANUC M-710iC/50E y transportador A05 | Elevadores, lotes de preformas y cartones, volcador y rodillos de entrega coordinados con las ventosas. |
| Llenado | Marco de pantalla y pulsadores del transportador A61, parada de emergencia del banco de pruebas A01 | Los envases PET tienen un interior definido para el líquido, el chorro y la tapa. Las guías, boquillas, tolva, cabezales y pórtico siguen el paso de cada grupo de tres botellas. |
| Control de calidad | Mesa inoxidable A03, caja roja A01, botella de refresco A01 y mandos del A61 | Balanza de plataforma, soporte del terminal, cables, caja con separadores, patrones de masa y placa de identificación. |
| Envasado y flejado | Transportador A05 y caja cerrada B01 | Formadora, solapas articuladas, plegadores, prensa, bobinas, soldadura, corte, flejes y acumulador. Una caja rígida cerrada impediría mostrar la entrada de las botellas. |
| Paletizado y seguridad | Cuatro FANUC en total, palé de bloques A07, puerta A01, malla A04 y panel eléctrico A01 | Bases, ventosas, guiado de las puertas, armarios PLC, balizas, HMI y mazos flexibles ajustados a los recorridos. |
| Taller | Addverb Syncro10, transportador A05, consola del banco de pruebas A01, torno de frenos A01 y extintor A01 | CNC 01 con ejes, cerramiento, herramienta, mordazas y pieza de aluminio. CNC 02 representa una máquina cerrada en espera. La pinza del cobot se ajusta al bloque. |
| Almacén y expedición | Estantería H3M S02, cajas azul A08 y roja A01, bultos B01, palés A07, transpaleta A01, conos B01 y apilador naranja A01 | Baldas, protecciones, etiquetas y estabilizadores adaptados al espacio libre de la horquilla. Las tablas y tacos del palé tienen colisiones separadas. |
| Transporte | AGIBOT G2 OmniPicker y MiR 100 | El G2 guía el apilador por el timón. En los MiR se añaden las cargas, la cuba de 62 L, los indicadores y los recorridos. |
| Agua, cortina e impacto | MiR 100 y cajas B01 | La superficie del líquido, las salpicaduras y las tiras de cortina necesitan deformarse. Las marcas de pista distinguen los ensayos de 1, 5 y 35 kg por caja. |
| Iluminación | Carcasas y suspensiones A01 | Las superficies emisivas se agrupan por material. Las cuatro luces de área de la nave se controlan por separado. |

## Máquinas y paneles de operador

En la zona central, la [sopladora, el enjuague, la llenadora, la taponadora y la etiquetadora](../src/factory/bottling/bottling.js) comparten el paso de los envases. El agua y el aire comprimido tienen conducciones independientes. El [detalle mecánico](../src/factory/bottling/bottle-details.js) incluye racores, manómetros, válvulas, sensores de cuello, motores con aletas, rodillos de guía y un puente de inspección con cámara e iluminador. Las carcasas incorporan juntas, bisagras, cierres, placas de policarbonato y patas niveladoras. Estas piezas fijas se agrupan por material.

Los [13 terminales de operador](../src/factory/instruments.js) utilizan componentes de dos conjuntos de NVIDIA SimReady Central.

* El [transportador A61][a61] aporta el marco de la pantalla, el pulsador iluminado con su aro y la botonera de tres pulsadores que se ve en los armarios de control.
* El [banco de pruebas de frenos A01][console] aporta la consola con teclado e interruptores de los CNC y el pulsador de emergencia de seta con su soporte.

Para ver los gráficos, usa **Materiales** en el visor WebGL y mira el panel de frente a menos de seis metros. El visor actualiza hasta tres pantallas cercanas a la vez. Las curvas de dosificación y del husillo utilizan las mismas funciones que animan las máquinas. La vista CPU y la exportación USDZ conservan una gráfica vectorial de referencia. Los mandos físicos son elementos visuales de la demo.

## Accesos y anclajes del paletizador

Las búsquedas en inglés `machine guard hinged door` y `safety gate handle` de SimReady Central localizaron la [puerta A01][door]. Las seis puertas de acceso conservan la malla, los postes, la bisagra continua y el pestillo con pomo del modelo de NVIDIA. La adaptación añade un tirador tubular sobre las dos fijaciones existentes y ajusta la distancia entre postes. Se han reducido las mallas a 3 216 triángulos por conjunto de origen y se han reasignado los materiales.

Las puertas peatonales permanecen cerradas. Las dos barreras verticales del [relevo de palés](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) usan [paneles A04][guard] y se elevan con la secuencia de cada apilador. Las botoneras A61 permanecen en las guías fijas. Los pulsadores de las cintas y las setas del banco A01 son detalles visuales de la simulación.

En cada [base FANUC](../src/factory/logistics/pallet-details.js) hay cuatro anclajes de bancada con espárrago, arandela y tuerca. Otros cuatro tornillos de hexágono interior encajan en los alojamientos de la pieza `robot_base`, a 190 y 240 mm de los ejes centrales. La fijación conserva el origen de la cadena cinemática.

## Mesa de muestreo

La [mesa inoxidable A03][table] de `Muestreo_de_calidad` mide 1,788 × 0,776 m y tiene el tablero a 0,94 m. El [puesto QA 07](../src/factory/realism.js) incluye una placa atornillada, una balanza con pies regulables y plato de acero, un terminal con cables de alimentación y datos y cuatro patrones de 100, 200, 500 y 1000 g. Dos cajas descansan en la balda inferior.

La caja retornable tiene doce huecos. En la [vista de pesaje](https://untxen.github.io/one-shot-digital-twin/?operator=quality), la operaria traslada una botella al plato, retira la mano, comprueba el peso y devuelve el envase al mismo hueco. Repite el ciclo con cuatro muestras diferentes. La pantalla alterna entre cero y una lectura nominal de 1,630 kg de masa bruta, calculada a partir de 1.594 ml de agua y 36 g de tara. La [secuencia programada](../src/factory/bottling/operator-quality.js) conserva los envases originales al cambiar de fotograma.

La llenadora y la mesa de calidad comparten la [geometría de botella](../src/factory/bottling/bottle-finish.js). Se adapta el perfil de la botella SimReady A01 al cuello de la línea. El tapón de polietileno de alta densidad tiene 36 nervios, anillo de precinto, rosca y una N en relieve. El logotipo NOVA se modela sobre la superficie curva de la etiqueta. El visor WebGL añade los textos secundarios mediante una textura.

## Almacén y puesto de control W07

La nave mide 35 × 20 m en la demo web. En el extremo este, los dos nuevos [módulos S02](../src/factory/logistics/warehouse-zone.js) prolongan la zona de estanterías. R04 almacena palés de madera A07 y cajas de plástico. R05 tiene espacio para las horquillas del apilador bajo la carga y dos parejas de vigas a 1,822 m y 3,921 m de altura, además del nivel de suelo.

En la [cámara de almacén](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse), un [operario](PERSONAS.md) lleva un apilador A01 con las dos manos en el timón. El [recorrido de W07](../src/factory/logistics/operator-warehouse.js) alterna los dos muelles. El operario recoge en D02 OUT y D03 OUT los palés que dejan los equipos de paletizado y los entrega en la estantería R05. Cada palé conserva sus doce cajas y sus códigos.

## Etiquetas y trazabilidad

La fábrica base contiene 192 [etiquetas impresas como geometría](../src/factory/logistics/shipping.js) con 189 referencias distintas. Tres cajas aparecen en dos tramos de la animación, antes y después del acumulador. Conservan su código al salir en el mismo orden en que entraron. El texto y las barras se agrupan con los materiales de papel y tinta de cada caja.

La [caja de ejemplo](https://untxen.github.io/one-shot-digital-twin/?label=1) lleva el mismo código en `Caja_en_proceso_1` y `Paquete_R03_Descarga_4`. La etiqueta identifica la línea L07, el destino R03, la tirada 01, el lote 01 de 08 y seis botellas PET de 1594 ml. Las dimensiones de 548 × 357 × 319 mm proceden del modelo y el volumen por botella se calcula a partir de la [dosificación simulada](../src/physics/fluids/pouring.js). El código de barras **Code 128 C** incluye su carácter de control. Las ocho cifras son una referencia interna de Nova Cola.

El puesto W07 añade 12 etiquetas en la reserva `EXP 08`. En conjunto, la fábrica web muestra 204 etiquetas y 201 referencias distintas. Las cargas del almacén indican la posición de estantería y el nivel. Los bultos de expedición y del MiR llevan sus propias referencias y dimensiones. En la [prueba de impacto](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1), cada una de las 36 cajas identifica su muro, fila y columna. La masa de 1, 5 o 35 kg se toma del cuerpo rígido y se imprime también en la cara orientada al vehículo.

En el USDZ de la fábrica puedes ver la etiqueta directamente en la malla o leer el atributo personalizado `easyTwin:shipping` del objeto que contiene la carga. Su valor es una cadena JSON con una lista de registros. Cada registro incluye `code`, `station`, `article`, `detail` y `dimensions` en milímetros. La [prueba de trazabilidad](../tests/factory/logistics/testshipping.mjs) comprueba las referencias, la visibilidad de las barras y la separación respecto a los flejes.

## Materiales de la nave

El pavimento, los carriles y las marcas del suelo comparten los mapas de [Hangar Concrete Floor][concrete]. El cerramiento y el zócalo usan [Factory Wall][wall]. Ambos materiales de Poly Haven se distribuyen bajo [licencia CC0][poly]. Los mapas de color, rugosidad y normales dan relieve al hormigón y a la chapa bajo las luces de la nave.

La [proyección de texturas](../src/rendering/surfaces.js) mantiene una escala constante de 3,65 m por repetición en el suelo y 2,45 m en las paredes. El [paseo en primera persona](https://untxen.github.io/one-shot-digital-twin/?walk=1) extiende los materiales a las fachadas que cierran el interior. El acero satinado, la pintura de las carcasas y la fibra del cartón usan texturas generadas por procedimiento. La fibra acompaña al bulto cuando gira o cambia de estación.

## Otros modelos integrados

* Las [vigas A01][beam] se ajustan a los tramos de la cubierta. Las [cantoneras A01][corner] protegen las esquinas de las estanterías. [Montaje de la estructura](../src/factory/hall-details.js).

* [Luminaria suspendida A01][lamp] y [alarma mural A01][alarm]. Las trece luminarias se anclan a las vigas a 7,65 m y dos alarmas se fijan en los pilares del oeste. La alarma es una pieza visual. [Montaje de las luminarias y las alarmas](../src/factory/realism.js).
* [AGIBOT G2 OmniPicker][g2] en los apiladores AP02 y AP03 del paletizador. El modelo original tiene base rodante y dos brazos de siete ejes. La preparación de la escena resolvió la postura de agarre por cinemática inversa a partir de los ejes y límites del USD, con las mordazas alrededor de los dos lados del timón. Sus cuatro ruedas orientables se apoyan en el suelo. La [cinemática de las ruedas](../src/factory/logistics/driver-kinematics.js) ajusta la rodadura al radio y a la trayectoria. El [vínculo entre las pinzas y el timón](PALETS.md#c%C3%B3mo-conduce-el-g2) determina la posición y el giro del apilador. El chasis tiene su propio volumen de colisión. Los brazos del G2 no se controlan individualmente en esta demo. [Modelo en la escena](../src/factory/logistics/driver.js) y [recorrido](../src/factory/logistics/pallets.js).

La demo ilustra una aplicación posible. El comportamiento de la máquina y las distancias de seguridad no están validados para una instalación industrial.

## Transportadores

Los tramos de carga utilizan el [transportador de rodillos A05 de NVIDIA][a05]. La base y los laterales llevan materiales adaptados de chapa azul, metal rayado y plástico naranja. El original identifica los rodillos como aluminio. Las texturas del paquete de origen se sustituyen por materiales locales para reducir las descargas.

| Dónde mirar | Geometría y adaptación |
|---|---|
| [Entrada de preformas y de cartones](../src/factory/bottling/supply.js) | Cada A05 tiene 29 rodillos sobre una bancada con pies regulables, motorreductor, sensores y guías. El tramo de entrega añade 17 rodillos para las preformas y 11 para el cartón. |
| [Entrada lateral, encajonado, flejado y salida](../src/factory/bottling/packaging.js) | Cuatro tramos elevados de 19, 29, 6 y 25 rodillos. Se recorta el bastidor y se dejan dos canales de 32 mm para el fleje. |
| [Salida hacia paletizado](../src/factory/factory.js) | `Cinta_paquetes` tiene tres módulos y 87 rodillos. La variante detallada conserva el paso original, los dos rebajes y los extremos biselados. Cada rodillo tiene 400 triángulos. La sección de aluminio se remuestrea en círculos para que conserve el radio durante el giro. |
| [Entrada y salida de aluminio del CNC](../src/factory/cnc/cnc-arm.js) | Dos tramos A05 sobre una bancada compartida con topes y cubiertas en los extremos. |
| [Línea de envases](../src/factory/bottling/bottling.js) | La banda continua y las guías mantienen las botellas en posición durante la dosificación y el taponado. |

En la [prueba de transporte](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor) se reutilizan tres módulos A05_01, con 87 rodillos y un tope en cada extremo. El [banco de prueba](../src/factory/logistics/conveyor-demo.js) permite comparar las dos cajas desde el primer contacto. El [manual de cintas](LEEME.md#cintas-transportadoras) enumera los tramos que aceptan cargas dinámicas en la fábrica.

Los [86 rodillos de alimentación](../src/factory/bottling/supply-drive.js) conservan los dos rebajes y los biseles del A05. Cada eje gira según la distancia que recorre el lote y su radio. Las marcas oscuras ocupan caras del propio rodillo para mantener libre la superficie de contacto. La [prueba de alimentación](../tests/factory/bottling/testsupply.mjs) compara el avance lineal con el giro de cada eje cada medio fotograma, comprueba los intervalos de reposo y busca interferencias durante las transferencias.

## Alternativas evaluadas en SimReady Central

Las búsquedas en inglés se hicieron con [el catálogo de Easy Twin](../src/catalog/catalog.js). Las siguientes alternativas están disponibles en origen y quedan fuera del paquete de la escena.

| Búsqueda | Modelo | Decisión |
|---|---|---|
| `industrial storage tank` | [IBC de acero inoxidable][ibc] | Apropiado para un contenedor móvil. Los tanques de proceso existentes necesitan colectores superiores, patas y conexiones diferentes. |
| `loading dock door` | [Módulo de entrada A01][entry] | Incluye parte de la pared. Se conservan las puertas dimensionadas para los huecos actuales de la nave. |
| `tool cabinet` | [Carro de herramientas A01][cart] | Posible complemento de mantenimiento. Se conserva libre la zona de alimentación del CNC. |
| `human` | [G2 SwiftPicker][swift] | Se eligió el OmniPicker por la geometría de sus dos pinzas y el acceso al timón. |

## Procedencia

El paquete web [plant.bin](../assets/plant/plant.bin) contiene mallas adaptadas y materiales de la escena. Para examinar los archivos originales, consulta [NVIDIA SimReady](https://huggingface.co/datasets/nvidia/simready-assets), [FANUC][fanuc], [Addverb][syncro], [AGIBOT][g2] y [MiR 100][mir]. Los modelos de NVIDIA se usan con [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), el G2 de AGIBOT con [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) y el MiR 100 con [BSD de tres cláusulas](https://github.com/DFKI-NI/mir_robot/blob/0f32785392019e19dc8919e573f63ab3c85b5c0c/LICENSE).

[table]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/table_metal_stainless_a03/simready_usd/sm_table_metal_stainless_a03_01.usd
[a61]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/conveyor_belt_a61/simready_usd/sm_conveyor_belt_a61_01.usd
[door]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/wire_machineGuard_a01/simready_usd/sm_wire_machineGuard_a01_01.usd
[guard]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/wire_machineGuard_a04/simready_usd/sm_wire_machineGuard_a04_01.usd
[beam]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/structure_beam_a01/simready_usd/sm_structure_beam_a01_01.usd
[corner]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/rail_corner_a01/simready_usd/sm_rail_corner_a01_01.usd
[console]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/testingTool_brake_test_benches_a01/simready_usd/sm_testingTool_brake_test_benches_a01_01.usd
[concrete]: https://polyhaven.com/a/hangar_concrete_floor
[wall]: https://polyhaven.com/a/factory_wall
[poly]: https://polyhaven.com/license
[a05]: https://huggingface.co/datasets/nvidia/simready-assets/blob/21b045a878e13d4ca922f0f8ebc2ff1e84bb06d4/warehouse_conveyorBelt_a05/simready_usd/sm_warehouse_conveyorBelt_a05_01.usda
[lamp]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/lighting_taskLight_suspendedLinearBench_a01/simready_usd/sm_lighting_taskLight_suspendedLinearBench_a01_01.usd
[alarm]: https://huggingface.co/datasets/nvidia/simready-assets/blob/21b045a878e13d4ca922f0f8ebc2ff1e84bb06d4/warehouse_fireAlarmLight_a01/simready_usd/sm_warehouse_fireAlarmLight_a01_01.usda
[ibc]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/ibcTank_steel_stainless_a01/simready_usd/sm_ibcTank_steel_stainless_a01_01.usd
[entry]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/structure_wall_entrance_a01/simready_usd/sm_structure_wall_entrance_a01_01.usd
[cart]: https://huggingface.co/datasets/nvidia/simready-assets/blob/653d91e182011f357cf1644013cc94ddf194d349/equipment_rolling_tool_cabinet_a01/simready_usd/sm_equipment_rolling_tool_cabinet_a01_01.usd
[g2]: https://huggingface.co/datasets/agibot-assets/simready-assets/blob/b0628c2800bb1d64559489d6b2b8643b0d502fcc/g2_omnipicker/simready_usd/g2_omnipicker.usda
[swift]: https://huggingface.co/datasets/agibot-assets/simready-assets/blob/b0628c2800bb1d64559489d6b2b8643b0d502fcc/g2_swiftpicker/simready_usd/g2_swiftpicker.usda
[fanuc]: https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947/fanuc_m710ic_50e
[syncro]: https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947/addverb_syncro10
[mir]: https://github.com/DFKI-NI/mir_robot/tree/0f32785392019e19dc8919e573f63ab3c85b5c0c/mir_description
