# Caminar por Nova Cola

[Entrar en primera persona](https://untxen.github.io/one-shot-digital-twin/?walk=1) · [Entrar con la línea en pausa](https://untxen.github.io/one-shot-digital-twin/?walk=1&play=0) · [Entrar con el visor CPU](https://untxen.github.io/one-shot-digital-twin/?walk=1&viewer=cpu)

En la escena de fábrica pulsa **Caminar** junto a **Visita**. El visor ocupa el espacio del editor y te coloca en la pasarela peatonal a 1,64 m del suelo. La línea conserva su estado de reproducción. Si entras desde la prueba de impacto, vuelve a la planta normal.

Haz clic izquierdo en el visor o pulsa **Capturar ratón**. Mueve el ratón para mirar sin mantener pulsado ningún botón. Mantén **W** y gira para seguir el pasillo. Pulsa **Esc** una vez para recuperar el cursor y usar los controles en pantalla. El paseo continúa.

## Controles

| Acción | Teclado, ratón o pantalla táctil |
|---|---|
| Avanzar y retroceder | **W** o ↑ avanza según la dirección horizontal de la mirada. **S** o ↓ retrocede. Mirar hacia arriba o abajo conserva la altura. |
| Desplazarte de lado | **A** o ← a la izquierda, **D** o → a la derecha. |
| Correr | Mantén **Mayús** mientras te desplazas. |
| Mirar sin arrastrar | Haz clic izquierdo en el visor o pulsa **Capturar ratón**. **Esc** o el clic derecho libera el cursor. |
| Ajustar la sensibilidad | Usa los botones **−** y **+** o gira la rueda con el ratón capturado. El intervalo va de **0,25×** a **3×**. |
| Usar el teclado para mirar | Gira con **Q** y **E** e inclina la mirada con **Re Pág** y **Av Pág**. |
| Usar una pantalla táctil | Mantén pulsadas las flechas de la zona inferior izquierda para caminar y arrastra el dedo sobre la imagen para mirar. |
| Mirar si el navegador bloquea la captura | Haz clic y acerca el cursor a un borde para girar continuamente. El giro se detiene al volver al interior o cuando la ventana pierde el foco. También puedes arrastrar con el botón izquierdo directamente. |
| Ampliar la vista | Pulsa **Pantalla completa** si lo admite el navegador. Vuelve a pulsar para recuperar el tamaño anterior. |
| Iluminar la nave | **L** abre los controles de tu vista en el paseo individual y en la sala compartida. |
| Preguntar por la simulación | **V** abre **Copilot** en el paseo individual. En la web pública encontrarás instrucciones para acceder al servicio local. |
| Pausar o reanudar la línea | Espacio o el botón de reproducción. Puedes caminar con la línea parada. |
| Consultar el plano | M o el icono del mapa. La flecha verde muestra tu posición y hacia dónde miras. Los volúmenes móviles aparecen en naranja. |
| Ir a otra zona | El selector superior incluye pasarela, llenado, embalaje, paletizado, cortina, taller CNC y almacén. |
| Recuperar la vista anterior | Con el cursor libre, pulsa **Esc** o **Salir**. Se restauran la cámara, la cuadrícula y el modo de visualización anteriores. |

En una [visita compartida](VISITAS.md) puedes saludar con **H** o abrir el chat con **T**. Pulsa **Intro** para enviar y **Esc** para cerrar el chat. Liberar el cursor con **Esc** te mantiene en la sala. Con el cursor ya libre, **Esc** o **Salir** termina tu visita. El servidor controla la reproducción de la línea.

## Un recorrido de ejemplo

Acércate a la zona de llenado, pausa con Espacio y mira de cerca las boquillas. Cambia al taller CNC desde el selector y reanuda la animación para ver el mecanizado. Desde **Paletizado** puedes observar el apilador desde el lado de la pasarela. El selector sirve para saltar a otra zona incluso cuando no hay paso libre desde el punto de partida.

Para leer una pantalla industrial, mírala de frente a menos de seis metros con **Materiales** en WebGL. Observa el volumen dispensado por boquilla o la velocidad del husillo y pausa la línea para examinar la curva. El visor CPU y la escena USDZ incluyen una gráfica vectorial de referencia. Los [detalles de las máquinas y del puesto de muestreo](GEOMETRIA.md#cinco-vistas-de-detalle) se pueden abrir también en el editor.

En **Almacén** sigue las vigas hasta sus uniones y busca los anclajes al pie de las estanterías. En **Paletizado** observa la apertura de la puerta de malla, los herrajes y las botoneras. Acércate a la madera de un palé o a la pintura de la transpaleta para distinguir el desgaste. Al mover la carga, las texturas conservan su posición sobre cada pieza.

## Guía de voz con Copilot

[Ver el acceso a la guía de voz en la web pública](https://untxen.github.io/one-shot-digital-twin/?walk=1&guide=1)

![Panel de preguntas de Copilot durante la visita individual](examples/guia-voz.jpg)

1. En el equipo donde usas Codex, ejecuta **Iniciar Axis.cmd** y abre el [paseo local](http://127.0.0.1:4173/?walk=1&guide=1). La guía requiere la sesión de [Codex del PC](LEEME.md#ia-con-codex). La web pública indica cómo entrar. Las salas para dos personas quedan aisladas de Codex.
2. Mira el objeto que te interesa, por ejemplo una caja entre los flejes. Pulsa **V** o **Copilot**, elige **Conectar con Codex** y selecciona uno de los modelos disponibles.
3. Pulsa **Hablar**, permite el uso del micrófono y pregunta en español «¿A qué puesto va esta caja y qué referencia lleva?». Haz una pausa de unos **1,66 segundos** o pulsa **Finalizar**. La grabación admite hasta **30 segundos**. Durante la transcripción puedes pulsar **Cancelar**.
4. Por defecto, la transcripción queda en un borrador editable. Revisa el texto y pulsa **Intro** o **Enviar** para consultar a Codex. También puedes escribir directamente. **Mayús + Intro** inserta un salto de línea. La pregunta admite hasta 1600 caracteres.
5. Lee la respuesta o escúchala si hay síntesis de voz. Usa **Detener**, **Silenciar voz** o **Repetir**. **Esc** cierra el panel, detiene el audio y desconecta esta consulta. Para volver a mirar, haz clic en el visor.

**Preguntar sin escribir.** Marca **Enviar al terminar de hablar** con el campo vacío. Pulsa **Hablar** para cada pregunta. Al terminar el dictado, el texto reconocido se envía directamente a Codex. Si ya había un borrador, el panel añade la transcripción y deja el envío en tus manos. La casilla está disponible en el paseo individual. En el Copilot del editor siempre confirmas el envío.

**Qué sabe la guía.** Al enviar, el visor lanza cuatro rayos virtuales hacia el centro, la izquierda, la derecha y la zona inferior de la imagen. Incluye los nombres de los objetos detectados, sus distancias y las etiquetas disponibles. Añade posición, orientación, fotograma y estado simulado del llenado, el embalaje, el CNC y los palés. Si un resguardo oculta una pieza, acércate o cambia el ángulo. La conversación es independiente de la del editor y solo permite consultar la escena.

**Audio y privacidad.** El micrófono se activa únicamente al pulsar **Hablar** y conceder permiso. El [dictado local](LEEME.md#dictado-local) procesa la voz en memoria en tu PC con Windows en español de España o con Whisper, disponible mediante **Preparar dictado.cmd** en Windows x64. La aplicación cierra el micrófono antes de transcribir y mantiene el audio en el equipo. El indicador junto al borrador identifica el motor utilizado.

Cuando envías la pregunta, manualmente o con el envío automático, Codex recibe el texto y los datos de la escena. El servicio de inferencia que tengas configurado puede estar fuera del PC. La lectura usa `speechSynthesis` y da preferencia a una voz local en español. Puedes escribir y leer aunque el navegador carezca de funciones de voz.

## Iluminación durante el paseo

Pulsa **L** para abrir el panel flotante. Ajusta la exposición, la luz de ventanas, el ambiente, el relleno, el contraluz, las luminarias del techo y las sombras. El efecto es inmediato y solo afecta a tu vista, incluso si hay otra persona en la sala. El archivo USD queda intacto. Pulsa **L** o **Esc** para cerrar el panel.

Prueba a bajar el relleno y subir la potencia de las cuatro luces del techo. El intervalo de potencia va de **0 a 3×** y el de temperatura de **2700 a 6500 K**. Para distinguir los marcos de las ventanas sobre el suelo, usa WebGL en calidad normal, activa las sombras y desactiva **RT**. El modo **Rendimiento** y la CPU simplifican las sombras.

Al salir se descartan los cambios temporales. Pulsa **Guardar como inicio** para aplicar tus preferencias en la próxima carga de la fábrica en este navegador. **Restablecer** recupera los valores iniciales. En el editor también puedes configurar la [iluminación de la nave](LEEME.md#iluminaci%C3%B3n-de-la-nave) con el comando `light.studio`.

## Automatización y Copilot

El comando `factory.walk` acepta `enabled` y, de manera opcional, `x`, `y`, `yaw`, `pitch` y `play`. Las posiciones se expresan en metros de la nave. El ángulo horizontal parte del norte de la escena, +Y, y crece hacia la derecha. La inclinación vertical admite de −83° a 83°. Una posición ocupada produce un error y conserva la anterior.

Para situarte frente al CNC con la línea en marcha, envía estos parámetros a `factory.walk`.

```json
{"enabled":true,"x":-5.22,"y":2.8,"yaw":-28,"pitch":-1,"play":true}
```

El campo `walk` de `scene.info` devuelve el estado, la posición y los ángulos. Con `{"enabled":false}` vuelves al editor.

## Cómo se representa el interior

- Las dos fachadas que faltan en la vista de edición se completan con pilares, portones, salidas, ventanas altas, vigas, cubierta y tres filas adicionales de luminarias basadas en la geometría SimReady de la nave. Los materiales se agrupan para reducir llamadas de dibujo. La luz procede de las luces de área y del entorno de la fábrica. Las ventanas simulan luz exterior.
- El cerramiento pertenece al visor. Al salir se libera y el escenario OpenUSD conserva la vista abierta para editar y exportar.
- Al entrar se proyecta la geometría visible entre tobillos y cabeza sobre una cuadrícula de 5 cm. La cámara se desplaza como un cilindro de radio 23,5 cm. La marcha se divide en pasos cortos para evitar atravesar barreras delgadas. La proyección es conservadora y puede bloquear un hueco estrecho.
- La posición de los obstáculos animados se comprueba usando sus cajas envolventes. Si un vehículo ocupa tu posición, la cámara intenta apartarse. La cámara no empuja cargas ni cambia las rutas de los vehículos. El paseo sirve para inspección visual. No valida distancias reglamentarias ni simula el cuerpo de una persona.
- El visor CPU usa una versión simplificada de la iluminación. Con la opción de movimiento reducido del sistema se desactiva la oscilación de la cámara al caminar.
