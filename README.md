# One Shot Digital Twin

**Easy Twin** es un editor 3D de OpenUSD para el navegador. Abre una fábrica en marcha, mueve los ejes de un robot y programa la línea con cajas y flechas. Puedes empezar sin instalar nada ni crear una cuenta.

[![Abrir Easy Twin](src/open-easy-twin.svg)](https://untxen.github.io/one-shot-digital-twin/)

[**Guía rápida**](https://untxen.github.io/one-shot-digital-twin/?guide=1) · [Galería](https://untxen.github.io/one-shot-digital-twin/?gallery=1) · [Caminar](https://untxen.github.io/one-shot-digital-twin/?walk=1) · [Recorrido por la línea](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1) · [Modo CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) · [Descargar la aplicación](https://github.com/untxen/one-shot-digital-twin/releases/latest) · [Fábrica en USDZ](examples/Nova_Cola_07.usdz) · [Guía de uso](LEEME.md)

La primera vez que abras Easy Twin desde el botón, la **Guía rápida** te señalará las herramientas del editor en 15 pasos. Puedes saltar a un tema, ir directamente al editor o repetirla desde **Ayuda → Guía rápida**.

[![Editor Easy Twin con la línea de embotellado Nova Cola, el árbol de escena y el panel de propiedades](examples/planta.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1)

[Agua y cortina](#agua-y-cortina) · [Fábrica](#f%C3%A1brica-nova-cola) · [Editor 3D](#editor-3d) · [Modelos FMI](#modelos-fmi) · [Programación y señales](#programaci%C3%B3n-y-se%C3%B1ales) · [Instalación](#qu%C3%A9-necesitas)

## Agua y cortina

### 62 litros de agua en un robot móvil

[Abre el giro del MiR a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1). Pausa con **Espacio** y alterna **Refracción** en el panel. Para reproducir las dos capturas con la misma cámara, escribe `87` en el campo de fotograma. Fíjate en las líneas del fondo vistas a través del agua.

| [Refracción desactivada](examples/agua-base.jpg) | [Refracción activada](examples/agua-refraccion.jpg) |
| --- | --- |
| ![Cuba en el giro con el fondo sin desviar](examples/agua-base.jpg) | ![La misma ola con el fondo desviado por la superficie del agua](examples/agua-refraccion.jpg) |

Al acelerar, girar y frenar, el agua forma olas que rebotan en la pared. **Detalle** acerca la cámara a las crestas, la espuma, las gotas y las burbujas. **MiR** recupera el plano del vehículo. La [refracción del visor](LEEME.md#refracci%C3%B3n-del-agua) requiere WebGL 2 y funciona con **RT** apagado.

### Paso por una cortina de tiras

[Observa el contacto a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain&slow=1). El chasis y la carga apartan las tiras de PVC. El panel cuenta las tiras en contacto y mide el desvío máximo.

| [Antes del contacto · fotograma 79](examples/cortina-antes.jpg) | [Cinco tiras en contacto · fotograma 94](examples/cortina.jpg) |
| --- | --- |
| ![El MiR se acerca a las nueve tiras sin tocarlas](examples/cortina-antes.jpg) | ![Cinco tiras se apartan al paso de la carga con un desvío máximo de 49,8 cm](examples/cortina.jpg) |

En la segunda captura el desvío máximo es de **49,8 cm**. Pulsa **Material…**, cambia a **Tejido** y elige **Aplicar y probar** para comparar la recuperación.

<details>
<summary><strong>Comparar materiales y automatizar la prueba</strong></summary>

| [Paso del MiR por PVC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain) | [Ajustes de PVC y tejido](LEEME.md#cortina-de-tiras) |
| --- | --- |
| ![Tiras flexibles alrededor de la carga del vehículo](examples/PVC.png) | ![Parámetros de material y respuesta de la cortina](examples/tela.jpg) |

Desde **Física → Material de la cortina…** puedes cambiar espesor, rigidez, elasticidad, amortiguación, opacidad y color. Este modelo está preparado para la cortina de la fábrica. Las tiras reaccionan al vehículo, que mantiene su trayectoria programada.

Prueba `/factory.curtain {"material":"fabric","play":true}` en **Copilot**. El [flujo de la cortina](LINEA.md#ensayo-de-la-cortina) mide el desvío y lo convierte a centímetros.

</details>

## Fábrica Nova Cola

En cada ciclo de **50 segundos**, cuatro FANUC M-710iC/50E y un cobot Addverb Syncro10 coordinan 30 ejes articulados. Tres MiR 100 recorren la planta. Las rutas de producción están programadas y Rapier calcula los contactos de los bultos sueltos.

[Recorre la línea en marcha](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1) o elige entre **33 cámaras** al pie del visor. Arrastra el fondo para girar la cámara. En los paneles de proceso, **¼×** cambia la velocidad y **Repetir** reinicia la operación. La [galería web](https://untxen.github.io/one-shot-digital-twin/?gallery=1) reúne 39 demos. Esta página incluye 51 capturas con enlaces a las vistas y sus guías.

| [Caminar en primera persona](https://untxen.github.io/one-shot-digital-twin/?walk=1) | [Invitar a otra persona](VISITAS.md) |
| --- | --- |
| ![Vista desde la pasarela peatonal en el interior de la nave](examples/paseo.jpg) | ![Dos visitantes recorren la misma fábrica con avatares de robot](examples/visita.jpg) |

**Caminar y mirar.** Haz clic izquierdo en el visor o pulsa **Capturar ratón** para mirar sin arrastrar. **W** avanza en la dirección horizontal de la mirada, **S** retrocede y **A** y **D** te desplazan de lado. Mantén **Mayús** para correr y pulsa **M** para ver el plano. Ajusta la sensibilidad de **0,25×** a **3×** con los botones **−** y **+** o con la rueda durante la captura. Si el navegador bloquea la captura, acerca el cursor al borde para girar. El giro se detiene al volver al interior o perder el foco. También puedes arrastrar con el ratón o el dedo.

**Esc** o el clic derecho libera el ratón sin interrumpir la visita. Con el cursor libre, **Esc** o **Salir** termina el recorrido. Usa **Pantalla completa** para ampliar la vista y **L** para ajustar tu iluminación. En el [paseo individual](PASEO.md) puedes saltar entre siete zonas y detener la línea con **Espacio**.

La [visita compartida](VISITAS.md) reúne a dos personas en una sala de solo lectura con la línea sincronizada. Elige un nombre para mostrarlo sobre tu robot. Pulsa **H** para saludar. Abre el chat con **T**, envía con **Intro** y vuelve al paseo con **Esc**. La conversación es temporal. Podéis activar la voz 3D para oíros según la posición y la distancia. El micrófono empieza apagado y requiere permiso.

### Preguntar a Copilot durante el paseo

| [Guía de voz · acceso al editor local](https://untxen.github.io/one-shot-digital-twin/?walk=1&guide=1) | [Máquinas centrales · de la tubería a las boquillas](https://untxen.github.io/one-shot-digital-twin/?machines=1) |
| --- | --- |
| ![Panel de Copilot para preguntar por la fábrica durante el paseo](examples/guia-voz.jpg) | ![Estaciones centrales con resguardos, sensores y conducciones de la llenadora](examples/estaciones.jpg) |

En el [paseo individual del editor local](PASEO.md#gu%C3%ADa-de-voz-con-copilot), mira una máquina, pulsa **V**, conecta con Codex y elige modelo. Pulsa **Hablar**, concede permiso y pregunta «¿Qué está haciendo esta máquina?». Haz una pausa de unos 1,66 segundos o pulsa **Finalizar**. Puedes dictar hasta 30 segundos. Revisa el borrador y envíalo con **Intro**.

Para una pregunta sin escribir, marca **Enviar al terminar de hablar** con el campo vacío. Para seguir preguntando al caminar, pulsa **Conversación continua** y haz clic en la fábrica para ocultar el panel. El micrófono sigue abierto y cada pausa envía la frase reconocida a Codex. Puedes interrumpir la respuesta hablando. Pulsa **Mayús + V** o el indicador de micrófono para dejar de escuchar.

El [dictado local](LEEME.md#dictado-local) procesa el audio en tu PC. Cada pregunta incluye una descripción de la escena. El paseo individual permite consultar la escena. La web pública indica cómo abrir el editor local y las salas compartidas quedan aisladas de Codex.

### Cuatro vistas de detalle

| [Entrada PET · rodillos A05](https://untxen.github.io/one-shot-digital-twin/?petin=1) | [Acceso de seguridad A01](https://untxen.github.io/one-shot-digital-twin/?guard=1&play=0) |
| --- | --- |
| ![Entrada de preformas PET con rodillos y guías de transporte](examples/pet-in.jpg) | ![Detalle de la puerta de malla y los herrajes del paletizador](examples/resguardo.jpg) |

| [Reserva de palés de R03](https://untxen.github.io/one-shot-digital-twin/?pallet=1&play=0) | [Apilador A01](https://untxen.github.io/one-shot-digital-twin/?forklift=1&play=0) |
| --- | --- |
| ![Vetas de la madera y clavos de los palés de reserva](examples/madera.jpg) | ![Apilador de expedición con mástil y horquillas](examples/apilador.jpg) |

En la entrada de PET, sigue el paso de las preformas sobre los rodillos. Las otras tres vistas se abren en pausa para examinar los herrajes y el acabado de los materiales. Pulsa **Espacio** para reanudar el ciclo.

### Pantallas, muestreo y trazabilidad

| [HMI de dosificación](https://untxen.github.io/one-shot-digital-twin/?hmi=1) | [Pupitre del CNC](https://untxen.github.io/one-shot-digital-twin/?hmi=cnc) |
| --- | --- |
| ![Pantalla industrial con curva de llenado y volumen por boquilla](examples/hmi.jpg) | ![Consola del CNC con teclado, posiciones de los ejes y revoluciones del husillo](examples/pupitre.jpg) |

En WebGL, selecciona **Materiales** y acércate de frente a menos de seis metros. Las curvas de las pantallas siguen la dosificación y el husillo durante la simulación. Tanto el visor CPU como el USDZ muestran una gráfica vectorial de referencia. Los pulsadores y el teclado son detalles visuales de los equipos.

| [Control de calidad · QA 07](https://untxen.github.io/one-shot-digital-twin/?qa=1) | [Seguir una caja por su etiqueta](https://untxen.github.io/one-shot-digital-twin/?label=1) |
| --- | --- |
| ![Mesa de muestreo con balanza, patrones de masa y caja de botellas](examples/muestreo.jpg) | ![Etiqueta logística Code 128 situada entre los dos flejes de la caja](examples/trazabilidad.jpg) |

Busca los cuatro patrones de masa en la mesa de muestreo. Después localiza la referencia `07010101` en la caja y pulsa **Espacio** para seguirla hasta R03. Hay 192 etiquetas Code 128 C en la fábrica y 36 más con la masa de cada bulto en la prueba de impacto. Consulta [cómo se conserva el código al pasar por el acumulador](GEOMETRIA.md#etiquetas-y-trazabilidad).

### Procesos de la fábrica

<details>
<summary><strong>De las preformas a las 48 botellas llenas</strong></summary>

| [R04 · Alimentar la línea](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms) | [Sopladora PET](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source) |
| --- | --- |
| ![El FANUC R04 recoge un lote de preformas](examples/preformas.jpg) | ![Salida de los envases vacíos hacia la cinta de enjuague](examples/sopladora.jpg) |

R04 lleva las preformas hasta la sopladora. Los envases vacíos salen del recinto, pasan al enjuague y avanzan por pasos hasta los tres cabezales. Cada ciclo llena 16 lotes de tres botellas. Después se colocan tapones y etiquetas. La geometría del cierre evita que parpadee el tapón sobre el cuello de PET.

| [Seguir la cuba del MiR](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1) | [Examinar la dosificación](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1) |
| --- | --- |
| ![Superficie del agua durante la maniobra del MiR](examples/MiR-Agua.png) | ![Tres chorros dosifican agua en botellas PET](examples/Dosificacion.png) |

En la cuba, el [modelo de agua](LEEME.md#agua-en-movimiento) calcula ondas de superficie a partir de la aceleración de la ruta. En la llenadora, el caudal de cada válvula determina el nivel. La simulación aproxima las salpicaduras y omite los derrames, la dinámica de fluidos completa en 3D y las fuerzas del agua sobre el MiR.

</details>

<details>
<summary><strong>Encajonado, cierre y doble flejado</strong></summary>

| [R01 · Alimentar la formadora](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton) | [Encajonar en dos filas de tres](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1) |
| --- | --- |
| ![El FANUC R01 entrega las planchas de cartón a la formadora](examples/carton.jpg) | ![La pinza del pórtico carga las botellas en una caja abierta](examples/Encajonado.png) |

Abre **Física → Encajonado y flejado**. R01 entrega el cartón. La pinza deposita primero tres botellas y luego otras tres. La cámara sigue la caja desde la carga hasta la salida de la flejadora.

| [Cerrar las cuatro solapas](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=close&slow=1) | [Tensar y cortar los dos flejes](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1) |
| --- | --- |
| ![Los plegadores cierran primero las solapas cortas y después las largas](examples/solapas.jpg) | ![Dos bandas de PET rodean la caja bajo el arco de flejado](examples/Flejadora.png) |

La zapata sujeta la caja mientras se tensan, sueldan y cortan dos bandas de PET de 14 mm. El [pulmón de acumulación](LEEME.md#encajonado-y-flejado) admite seis cajas y cuenta las entradas y salidas sin seguir cada caja en su interior.

</details>

<details>
<summary><strong>Paletizado, retirada y reposición de palés</strong></summary>

| [FANUC R02 · Transferencia por vacío](LEEME.md#relevo-de-pal%C3%A9s) | [Seguir el relevo de palés](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1) |
| --- | --- |
| ![Un FANUC deposita una caja en el palé](examples/FANUC-R02.png) | ![Carretillas en la zona de expedición y reserva de palés](examples/palets.jpg) |

Los palés de R02 y R03 parten con nueve cajas cada uno. Al completar las doce, los brazos se retiran y se abren los resguardos. Hay dos apiladores, AP02 y AP03. En cada puesto, el mismo apilador entrega la carga en el muelle y vuelve con el palé superior de una pila de cinco. El panel [**Palés**](PALETS.md) sigue las doce unidades y la fase de cada maniobra.

| [Transportador de cajas A05](https://untxen.github.io/one-shot-digital-twin/?conveyor=1) | [AGIBOT G2 al timón del AP03](https://untxen.github.io/one-shot-digital-twin/?g2=1) |
| --- | --- |
| ![Tres módulos con los rodillos de salida hacia paletizado](examples/rodillos.jpg) | ![El G2 OmniPicker mantiene ambas pinzas en el timón del apilador](examples/agibot.jpg) |

La salida de cajas reúne tres módulos del [transportador A05 de NVIDIA](GEOMETRIA.md#transportadores). Sus 87 rodillos giran por zonas al paso de las cajas. Cada apilador lleva un [AGIBOT G2 OmniPicker](GEOMETRIA.md#otros-modelos-integrados). La postura de agarre de sus dos brazos de siete ejes se precalculó por cinemática inversa y queda fija respecto al timón. En la demo esos ejes carecen de mandos independientes.

Busca los rodillos de alta resolución del A05_01 en otros ocho tramos de la planta. Hay cuatro en el embalaje, dos en el taller CNC y uno en cada alimentador de preformas PET y de cartón. En la zona de paletizado se ven la puerta de malla con sus herrajes, las botoneras, los protectores de esquina y los anclajes de las estanterías.

</details>

<details>
<summary><strong>Fresado de aluminio y cambio de pieza con el Syncro10</strong></summary>

| [Fresar el bloque en tres ejes](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=cut) | [Cambiar la pieza mecanizada](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange) |
| --- | --- |
| ![Detalle de la herramienta y los canales de la pieza de aluminio](examples/fresado.jpg) | ![El Syncro10 retira el bloque de la mordaza](examples/CNC-Syncro.png) |

En el [ciclo CNC completo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=auto), la máquina abre tres canales en seis pasadas con la puerta cerrada. El cobot retira la pieza y carga un nuevo bloque. El panel indica posición XYZ, rpm, avance y estado de puerta y mordaza. El corte y los enclavamientos están programados. Se omiten fuerzas de mecanizado y desgaste.

</details>

## Editor 3D

Abre una escena desde **Archivo** o arrástrala al visor. Usa **Archivo → Nueva escena** para empezar de cero. **Ctrl+S** guarda una copia. Descarga los cambios antes de recargar o cerrar la pestaña.

### OpenUSD y SimReady Central

| [Abrir, editar y exportar OpenUSD](LEEME.md#archivos-openusd) | [Abrir SimReady Central](https://untxen.github.io/one-shot-digital-twin/?panel=catalog) |
| --- | --- |
| ![Panel de capas para inspeccionar la composición de una escena USD](examples/capas.jpg) | ![Catálogo inferior redimensionable con su árbol de categorías a la izquierda](examples/catalogo.jpg) |

- **Archivos.** Abre USD, USDA, USDC y USDZ, incluidas carpetas con dependencias. Revisa capas y variantes, modifica el texto USDA y exporta la escena. Si el origen lo permite, guarda solo la capa de edición.
- **[Catálogo](LEEME.md#simready-central).** Amplía el panel inferior desde su borde superior. Elige una categoría del árbol, busca `roller conveyor` o `pallet rack` y arrastra una ficha a la escena. Las consultas al catálogo de NVIDIA en Hugging Face requieren conexión a internet.
- **Intercambio.** La [fábrica en USDZ](examples/Nova_Cola_07.usdz) conserva las pistas de los brazos, la deformación de las mangueras y las tiras, y 21 mallas animadas de líquido. El sombreador de refracción es propio del visor. Los flujos y las conexiones se guardan por separado.

<details>
<summary><strong>Modelar, animar y editar materiales</strong></summary>

| [Editar una malla](LEEME.md#objetos-y-mallas) | [Ajustar el acabado de una pieza](LEEME.md#materiales-y-luces) |
| --- | --- |
| ![Controles de geometría para editar vértices y extruir caras](examples/mallas.jpg) | ![Inspector de color, metalicidad y rugosidad de un material](examples/material.jpg) |

Crea primitivas, grupos y cámaras. Mueve, gira y escala en ejes locales o globales, ajusta a la cuadrícula, duplica y deshaz cambios. Con **Alt + clic** elige una submalla. En **Geometría** puedes mover vértices y extruir una región coplanaria de una malla estática de un material.

Aplica una muestra de la biblioteca y modifica color, metalicidad y rugosidad. Alterna perspectiva, vista ortográfica y alámbrico. En la [línea de tiempo](LEEME.md#visor-y-animaci%C3%B3n), pulsa **I** para insertar claves de transformación y ajusta la velocidad y el bucle.

</details>

<details>
<summary><strong>Configurar cuerpos, articulaciones y cinemática inversa</strong></summary>

| [Mover el brazo de aprendizaje](https://untxen.github.io/one-shot-digital-twin/?demo=arm) | [Inspeccionar el cableado de un FANUC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cables=1) |
| --- | --- |
| ![Controles de los ejes y del punto de herramienta del robot](examples/robot.jpg) | ![Manguera trenzada y latiguillo neumático anclados al brazo](examples/cables.jpg) |

- **Física.** Elige cuerpos estáticos, dinámicos o cinemáticos. Configura gravedad, masa, colisionadores, fricción y rebote. Define juntas fijas, revolutas, prismáticas o esféricas, con anclajes y motores según el tipo.
- **[Control de ejes](LEEME.md#robots-y-f%C3%ADsica).** Pulsa **Simular**, selecciona el efector y arrastra la herramienta o escribe un objetivo XYZ. La cinemática inversa de posición usa las juntas existentes y sus límites. Si el modelo solo contiene geometría, añade las juntas primero. Ajusta el punto de herramienta, comprueba el error y pulsa **Aplicar pose**.
- **[Cableado](LEEME.md#cableado-de-los-brazos).** Los cinco brazos de la fábrica llevan dos conducciones sujetas a sus eslabones. Los tramos libres responden a la gravedad, la inercia y los contactos aproximados con el brazo. El movimiento de los cables no ejerce fuerzas sobre el robot.

</details>

<details>
<summary><strong>Iluminar la escena y renderizar en CPU o GPU</strong></summary>

| [Configurar luces y entorno](LEEME.md#materiales-y-luces) | [Elegir el motor de render](LEEME.md#render-y-rendimiento) |
| --- | --- |
| ![Panel de iluminación para editar emisores, sombras y entorno](examples/luces.jpg) | ![Opciones de render para calcular una imagen fija de la escena](examples/render.jpg) |

**Vista → Iluminación** permite gestionar siete tipos de luz con esquemas UsdLux. Ajusta intensidad, dirección, dimensiones, color, temperatura, exposición y sombras. Carga un HDRI o utiliza un preajuste de estudio. **Solo escena** retira las luces de apoyo para examinar las del archivo.

Pulsa **L** y elige **Nave** para combinar la luz solar con cuatro luces de techo de 4250 a 5200 K y reducir el relleno. Para ver los marcos de las ventanas proyectados sobre la planta, usa WebGL en calidad normal, activa **Sombras** y deja **RT** apagado. La CPU y el modo **Rendimiento** simplifican las sombras. El suelo y las paredes usan texturas PBR locales de Poly Haven (CC0).

La fábrica incluye 20 mapas de textura PBR en JPEG. Los palés A07, los apiladores y la transpaleta A01 conservan las coordenadas UV de sus modelos de origen. Las vetas, las variaciones de tono, la suciedad y el desgaste se desplazan con cada pieza.

En el paseo y en la sala, **L** abre los [ajustes de iluminación](LEEME.md#iluminaci%C3%B3n-de-la-nave) solo para tu vista. La potencia del techo va de 0 a 3× y la temperatura de 2700 a 6500 K. **Guardar como inicio** conserva la preferencia en este navegador para la próxima carga de la fábrica. **Restablecer** recupera los valores iniciales. Estos ajustes del visor dejan intacto el USD.

[![Ajustes de luz de la nave durante el paseo en primera persona](examples/luz-paseo.jpg)](https://untxen.github.io/one-shot-digital-twin/?walk=1)

| Para qué | Cómo hacerlo |
| --- | --- |
| Editar en un equipo modesto | Selecciona **Vista → Calidad del visor → Rendimiento** o abre el [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu). Este último usa sombreado simplificado y carga la fábrica en pausa. |
| Ver reflejos durante la reproducción | En WebGL 2, **RT** estima reflejos y oclusión de contacto con resolución adaptativa. Solo dispone de lo visible en pantalla. El editor carece de acceso directo a los núcleos RT de una GPU RTX. |
| Calcular una imagen fija | Pausa la escena y abre **Vista → Render CPU o GPU**. La CPU trabaja en segundo plano. La GPU ofrece trazado progresivo, pausa y reducción de ruido en equipos compatibles. Ambos motores calculan refracción en el agua de la fábrica independientemente de la casilla del visor. |
| Guardar una imagen | Usa **Vista → Captura PNG** para guardar el visor o descarga el PNG calculado por el trazador. [Ejemplo de render de una versión anterior](examples/FANUC-Nova-Cola.png). |

</details>

## Programación y señales

### Línea 07 e impactos

| [Ejecutar el flujo de Línea 07](https://untxen.github.io/one-shot-digital-twin/?program=line) | [Comparar tres muros a ¼×](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1&slow=1) |
| --- | --- |
| ![Flujo de producción con nodos, conexiones y una decisión por impacto](examples/workflow.jpg) | ![Carriles de ensayo con cajas de 1, 5 y 35 kg](examples/impacto.jpg) |

En **Flujos**, pulsa **Ejecutar**. El [programa de 27 pasos](LINEA.md) lee un contador, calcula una receta, mueve el robot y decide si debe detener la simulación por contacto. Edita el grafo con variables, esperas, condiciones, bucles y un subconjunto de **Structured Text**. Puedes avanzar nodo a nodo y guardar el [flujo en JSON](examples/linea.axisflow.json).

En el [ensayo a velocidad normal](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1), cada MiR de 67 kg parte a 1,50 m/s frente a doce cajas. Los carriles usan cajas de **1 kg, 5 kg y 35 kg**. Selecciona un carril para comparar las [caídas y el desplazamiento medio](LEEME.md#comparaci%C3%B3n-de-impactos). El ciclo habitual de la fábrica mantiene una colisión independiente con seis bultos.

### Modelos FMI

| [Probar el depósito](https://untxen.github.io/one-shot-digital-twin/?model=tank) | [Inspeccionar la interfaz del motor](https://untxen.github.io/one-shot-digital-twin/?model=motor&interface=1) |
| --- | --- |
| ![Ecuaciones de llenado y monitor de nivel](examples/modelos.jpg) | ![Variables, unidades y referencias de la interfaz FMI](examples/fmu.jpg) |

En **Modelos FMI** crea ecuaciones, observa las curvas y descarga datos en CSV. Puedes vincular señales a las entradas y usar los resultados para mover un eje o regular una luz. Prueba también el [motor de la cinta](https://untxen.github.io/one-shot-digital-twin/?model=motor).

Los archivos propios se guardan en JSON o en una **FMU de código fuente FMI 2.0 Co-Simulation**. La [guía FMI](FMI.md) incluye ambos modelos y su comprobación externa con FMPy. Para las FMU externas de FMI 2.0 y 3.x, el editor inspecciona la interfaz sin cargar DLL ni descompilar los modelos.

| [Ejecutar el control de nivel](https://untxen.github.io/one-shot-digital-twin/?program=deposit) | [Abrir perfiles de comunicación](https://untxen.github.io/one-shot-digital-twin/?panel=signals) |
| --- | --- |
| ![Flujo de control del depósito con una decisión en Structured Text](examples/lazo.jpg) | ![Configuración de un perfil de lectura OPC UA](examples/protocolos.jpg) |

En el [ejemplo de control](FMI.md#cerrar-el-lazo-de-control), pulsa **Ejecutar**. Cada medio segundo simulado, un nodo de Structured Text cierra o abre la válvula según el nivel. A los 10 s, el depósito alcanza el 40,33 % con el control activo y el 48,76 % con caudal constante. El [flujo descargable](examples/deposito.axisflow.json) utiliza las ecuaciones del depósito sin necesidad de conectar un PLC.

**Crear un modelo con Copilot.** En el editor local, **Copilot → Crear modelo FMI** prepara una petición editable. Al enviarla, Codex puede usar MCP para crear un depósito de 200 litros y simularlo. En la prueba de la captura, a los 60 segundos había **110,84475 L** en el depósito, el **55,42238 %** de su capacidad.

[![Modelo de depósito creado por Copilot mediante MCP y resultado del ensayo de 60 segundos](examples/modelo-copilot.jpg)](FMI.md)

### Señales, Copilot y MCP

| [Vincular una señal a un eje](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=signals) | [Controlar la escena con Copilot](https://untxen.github.io/one-shot-digital-twin/?panel=copilot) |
| --- | --- |
| ![Explorador de señales y asignación a variables de escena](examples/senales.jpg) | ![Panel derecho de Copilot para consultar y modificar la escena](examples/copilot.jpg) |

**[Prueba sin equipos](SENALES.md#prueba-un-eje-en-el-navegador).** Abre el [brazo](https://untxen.github.io/one-shot-digital-twin/?demo=arm), entra en **Señales → Banco de pruebas** y asigna `Robot.J1` al giro de la base. Pulsa **Simular** para mover el eje. Otras variables pueden modificar posición, rotación, visibilidad e intensidad de luz o alimentar un flujo.

**[Perfiles industriales](SENALES.md).** Explora los nodos de OPC UA, descubre temas de MQTT y consulta Modbus TCP, EtherNet/IP de Logix o variables de EtherCAT expuestas por TwinCAT ADS. También puedes recibir WebSocket JSON. Todos los perfiles son de solo lectura.

**Copilot.** Prueba `/scene.info {}` en el panel derecho. Los [comandos manuales](LEEME.md#comandos-directos) funcionan sin IA. En local puedes conectar Codex, elegir un modelo y nivel de razonamiento y pedirle que edite geometría, cambie luces o prepare una simulación.

En el editor local, pulsa el **micrófono** de Copilot para dictar un cambio. Revisa el texto y pulsa **Intro**. Si activas **Conversación continua**, las frases se envían automáticamente y pueden modificar la escena. Para parar, pulsa **Mayús + V**.



**[MCP](LEEME.md#cliente-mcp-externo).** El Copilot usa el servidor MCP integrado. En la copia local puedes conectar otro cliente a la misma pestaña. `axis_inspect` consulta la escena, `axis_commands` enumera las acciones y `axis_run` ejecuta una orden. El acceso externo requiere una clave temporal y se puede revocar. La apertura de archivos y la autorización de conexiones quedan en manos del usuario.

## Qué necesitas

| Uso | Requisitos |
| --- | --- |
| Editor web, demo y flujos | [Abre Easy Twin](https://untxen.github.io/one-shot-digital-twin/) en un navegador moderno. Con WebGL 2, la fábrica empieza en movimiento. El [visor por CPU](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu) la abre en pausa. |
| Editor local y MCP | Descomprime la [versión descargable](https://github.com/untxen/one-shot-digital-twin/releases/latest). En Windows abre **Iniciar Axis.cmd**. Con Node.js 22.15 o posterior también puedes ejecutar `node server.mjs` y abrir [Easy Twin local](http://127.0.0.1:4173/). La compilación está incluida en `dist`. |
| [Visitas remotas](VISITAS.md) | En el PC anfitrión, **Iniciar visita.cmd** abre una sala local. Para dos casas, **Compartir visita.cmd** con `cloudflared` instalado crea un enlace HTTPS temporal. El invitado solo necesita el enlace y un navegador. Para restringir la red, ambos podéis usar la [alternativa con Tailscale](VISITAS.md#alternativa-privada-con-tailscale). |
| Copilot con IA | En la copia local, usa **Copilot → Conectar** con Codex instalado y una sesión iniciada. El servicio configurado en Codex puede ser remoto y recibe las consultas, los datos de escena y, si está activada, la imagen del visor. |
| [Dictado en el editor y en el paseo individual](LEEME.md#dictado-local) | Windows con reconocimiento de voz en español de España. En Windows x64, **Preparar dictado.cmd** permite añadir Whisper a la carpeta de la aplicación con una descarga verificada de unos 200 MB. El dictado funciona en CPU y el audio permanece en el PC. |
| Conectores industriales | En Windows ejecuta **Preparar conexiones.cmd** con Node.js y Python 3.11 o 3.12 con pip. Consulta la [instalación manual y los perfiles](SENALES.md). Las conexiones son de solo lectura. |

## Compatibilidad y pruebas

Easy Twin usa OpenUSD en WebAssembly, Three.js y Rapier. El navegador no ejecuta Kit, servicios Nucleus, scripts incrustados ni redes MDL. Las variantes, la iluminación y la dinámica pueden diferir en Isaac Sim. La cinemática inversa de posición no garantiza una orientación final ni un recorrido sin colisiones.

Se ha probado la lectura OPC UA con un servidor local que mueve un eje virtual, y MQTT y Modbus TCP con servicios de prueba. **Falta validar EtherNet/IP y TwinCAT ADS con equipos físicos.** La parada de Línea 07 solo afecta a la simulación. Revisa las [limitaciones de intercambio](LEEME.md#compatibilidad) y comprueba los resultados en el motor de destino.

- [Cómo se podría usar RTX nativo mediante Omniverse Kit y WebRTC](RTX.md) · Estudio técnico de una futura integración
- [Código, compilación y 40 pruebas de pnpm](LEEME.md#desarrollo-y-pruebas) · [Ejemplos descargables](examples/) · [Comandos del editor](src/commands.js)
- [Inventario y adaptaciones de la fábrica](GEOMETRIA.md) · [Fuentes y licencias de la fábrica](src/simready.txt) · [Licencias de las bibliotecas](dist/credits.txt)

La fábrica ficticia incorpora adaptaciones de 24 modelos de NVIDIA con licencia CC BY 4.0, del AGIBOT G2 OmniPicker con licencia Apache 2.0 y del MiR 100 del proyecto `mir_robot` de DFKI con licencia BSD de tres cláusulas. Cada modelo adicional del catálogo conserva sus propias condiciones de uso.
