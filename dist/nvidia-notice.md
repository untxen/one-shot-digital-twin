# Recursos SimReady de la demo Physical AI

## Franka Panda y pinza

El archivo `panda.glb` adapta el [paquete SimReady de Franka Panda publicado por NVIDIA en Isaac Sim Assets](https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947/frankarobotics_frankapanda_franka). El USD identifica al autor como FrankaRobotics. El [manifiesto de la versión 3.0.3](https://huggingface.co/datasets/nvidia/isaacsim-assets/blob/c74182d26508a5dcc5fffe8c0915d95f01a19947/frankarobotics_frankapanda_franka/com.nvidia.simready.packaging.json) especifica [Apache 2.0](Apache-2.0.txt).

La conversión usa la malla `performance` y la pinza `default`. Conserva las normales y los grupos de materiales, descarta caras degeneradas y adapta el sombreado para el navegador. Las piezas se agrupan en una cadena de siete ejes y dos dedos móviles con el cero articular del URDF. Las coordenadas locales del robot se expresan en metros, con Z vertical. El centro de agarre se ha situado a 103,4 mm de la mano. El GLB contiene geometría para animación cinemática y omite las capas de dinámica del USD.

## Cámara de muñeca RealSense D405

El archivo `d405.glb` adapta la cámara izquierda del [FR3 Duo Vision Manipulation Kit de Franka Robotics GmbH](https://huggingface.co/datasets/frankarobotics/simready-assets/tree/cdef063bb9babe2c430c84a0611a5e7b011f56e2/fr3_duo_vision_manipulation_kit), un paquete SimReady publicado por el fabricante. El [manifiesto de la versión 2026.11.30_00](https://huggingface.co/datasets/frankarobotics/simready-assets/blob/cdef063bb9babe2c430c84a0611a5e7b011f56e2/fr3_duo_vision_manipulation_kit/com.nvidia.simready.packaging.json) especifica [Creative Commons Atribución 4.0 Internacional](https://creativecommons.org/licenses/by/4.0/).

Se extrajo la carcasa `left__wrist_camera_link/d405/d405` y se cambió su sistema de referencia al centro del frontal, en metros, con el eje +Z apuntando hacia la escena. La adaptación añade materiales, lentes decorativas y una luz de estado. El montaje en el Panda es específico de esta demo.

El nodo `d405` conserva como metadatos los parámetros del [sensor RGB original](https://huggingface.co/datasets/frankarobotics/simready-assets/blob/cdef063bb9babe2c430c84a0611a5e7b011f56e2/fr3_duo_vision_manipulation_kit/simready_usd/payloads/sensors.usda). La resolución es 640 × 480 y la relación entre apertura vertical y distancia focal da un campo de visión vertical de 62,689°. El visor genera la imagen RGB mediante una cámara virtual. El GLB no reproduce la electrónica, la profundidad estéreo ni la calibración de una cámara física concreta.

## Efectores finales de SimReady Central

El catálogo usa los USD originales. El [inventario de NVIDIA](effectors/README.md) enumera los autores, las revisiones, las licencias y el procedimiento de verificación. Los paquetes obtenidos en directo en SimReady Central conservan la revisión del publicador. Cada tarjeta incluye un enlace a su fuente. Consulta la licencia de ese paquete antes de redistribuirlo.

La aplicación compone las capas con OpenUSD y representa las mallas en Three.js. La iluminación y los materiales que se ven en el navegador dependen del soporte de los sombreadores. El movimiento de la pinza es cinemático. Los controladores web se ejecutan fuera del USD y no modifican los archivos originales.

La [Hand-E de Robotiq](https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947/robotiq_hand_e_robotiq_hand_e_base) se distribuye bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). En esta revisión, la pose inicial deja unos 50 mm entre las mordazas y los ejes locales de las juntas apuntan hacia fuera. El controlador interpreta los 25 mm de recorrido de cada corredera como cierre desde esa pose. Las 2F usan los pivotes y límites de las articulaciones del paquete.

## Reproducir la conversión del brazo y la cámara

La demo carga los dos archivos GLB directamente. Solo se necesita Python para regenerarlos. Se utilizó Python 3.12 con NumPy y `usd-core==25.11`. Descarga las dos carpetas de los paquetes enlazados, incluidas las dependencias de sus USD. Coloca `frankarobotics_frankapanda_franka` y `fr3_duo_vision_manipulation_kit` juntas en una carpeta de origen y ejecuta desde aquí el siguiente comando.

```sh
python convert.py /ruta/al/origen --out /ruta/al/destino
```

Los fabricantes y los autores de los recursos originales no avalan esta adaptación.
