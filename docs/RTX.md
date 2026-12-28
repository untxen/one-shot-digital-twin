# Cómo usar una GPU RTX desde Easy Twin

**La opción que recomendamos para aprovechar la RTX del PC es ejecutar Omniverse Kit en el propio equipo y mostrar su vídeo en Easy Twin por WebRTC.** El usuario seguiría trabajando en la interfaz web. Kit abriría el escenario OpenUSD y calcularía las imágenes con el motor RTX de NVIDIA. Se trata de una propuesta para una integración futura. La versión 1.0.0 incluye los modos de navegador descritos a continuación.

## Qué puedes probar ahora

| Opción | Cuándo usarla | Cómo calcula la imagen |
| --- | --- | --- |
| **RT** en el visor | Al orbitar la cámara o reproducir la fábrica | Calcula reflejos y oclusión de contacto con el color y la profundidad visibles. Ajusta la resolución y los pasos según la carga. Si un objeto sale del encuadre, puede desaparecer su reflejo. [Implementación](../src/rendering/live-rays.js) |
| **Vista → Render CPU o GPU → GPU** | Para obtener una imagen fija con rebotes de luz | Un proceso de trabajo del navegador calcula intersecciones contra la geometría 3D y acumula muestras. Puede incluir geometría fuera de la pantalla. Se puede pausar y aplicar un filtro de ruido. [Trazador](../src/rendering/bvh-worker.js) |
| **Render por CPU** | Cuando falta WebGL 2 o se quiere reservar la GPU | Calcula la imagen en segundo plano con el procesador. [Motor CPU](../src/rendering/cpu-worker.js) |

Una GPU RTX puede acelerar las operaciones gráficas de los dos primeros modos. La aplicación no controla directamente los núcleos RT. La [especificación de WebGL 2](https://registry.khronos.org/webgl/specs/latest/2.0/) y la [lista de funciones estándar de WebGPU](https://gpuweb.github.io/gpuweb/#enumdef-gpufeaturename) carecen de una interfaz portátil para consultas de rayos por hardware. La [propuesta de incorporar `rayQuery` a WGSL](https://github.com/gpuweb/gpuweb/issues/11055) sigue abierta. Por eso, migrar el visor a WebGPU por sí solo no garantizaría el uso de esas unidades.

## Dónde ejecutar el motor RTX

| Alternativa | Requisitos y límites |
| --- | --- |
| **PC del usuario** | Kit, GPU RTX compatible, controlador validado, codificación de vídeo y un navegador compatible. Permite conservar los archivos en el mismo equipo. [Requisitos de Omniverse](https://docs.omniverse.nvidia.com/dev-guide/latest/common/technical-requirements.html) y [prueba local de transmisión](https://docs.omniverse.nvidia.com/kit/docs/kit-app-template/latest/docs/streaming.html) |
| **Servidor de la fábrica o nube** | El equipo cliente solo necesita recibir vídeo y enviar controles. El administrador debe aportar GPU, autenticación, capacidad de red y gestión de sesiones. Hay que medir la latencia y presupuestar recursos por sesión. [Kit App Streaming](https://docs.omniverse.nvidia.com/ovas/latest/index.html) y [transmisión de baja latencia en NVCF](https://docs.omniverse.nvidia.com/ov/ovs/latest/low-latency-streaming/lls-overview.html) |
| **Motor nativo propio** | Un servicio construido con [DirectX Raytracing](https://microsoft.github.io/DirectX-Specs/d3d/Raytracing.html) o [Vulkan Ray Tracing](https://docs.vulkan.org/guide/latest/extensions/ray_tracing.html) ofrece más control. Exige implementar la traducción desde USD, los materiales, la iluminación y la transmisión. |

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) aloja el cliente estático. Para que un visitante acceda a RTX sin instalar nada, otra máquina tendría que ejecutar el motor de renderizado y tener acceso autorizado a la escena.

## Prototipo propuesto para la fábrica Nova Cola

1. **Verificar el visor de NVIDIA por separado.** Crear una aplicación con la [plantilla USD Viewer de Kit](https://github.com/NVIDIA-Omniverse/kit-app-template/blob/main/templates/apps/usd_viewer/README.md) y habilitar la capa de transmisión. Abrir [Nova Cola 07](../examples/Nova_Cola_07.usdz). Seleccionar [RTX Real-Time 2.0](https://docs.omniverse.nvidia.com/materials-and-rendering/latest/rtx-renderer_rt_overview.html), que combina trazado de caminos con tecnologías DLSS. Revisar la memoria gráfica disponible y la compatibilidad del codificador. Para una variante con Isaac Sim, NVIDIA exige NVENC y recomienda redes privadas o de confianza. [Requisitos de transmisión de Isaac Sim](https://docs.isaacsim.omniverse.nvidia.com/latest/installation/manual_livestream_clients.html)
2. **Probar el vídeo local.** Usar [Create OV WebRTC App](https://docs.omniverse.nvidia.com/ov-web-sdk/latest/web-sample/overview.html) y seleccionar la conexión directa local. Tras comprobar la recepción, integrar el cliente `@nvidia/ov-web-rtc` en un panel opcional de Easy Twin. La clase [AppStreamer](https://docs.omniverse.nvidia.com/ov-web-sdk/latest/web-streaming-library/classes/AppStreamer.html) permite abrir y cerrar sesiones, pausar la transmisión e intercambiar mensajes.
3. **Sincronizar las ediciones.** Enviar una copia inicial de la escena seleccionada y asignar a cada objeto su ruta USD. Después, enviar solo los cambios con una revisión y un tiempo de simulación. La extensión Python de Kit aplicaría las transformaciones, las luces y los materiales a una capa de sesión. Para cambios de topología, reenviar únicamente la malla afectada. La [guía de comunicación de Kit](https://docs.omniverse.nvidia.com/kit/docs/kit-app-template/latest/docs/streaming.html) muestra cómo intercambiar mensajes con una extensión.
4. **Mantener una única simulación.** En la primera versión, Easy Twin seguiría resolviendo las articulaciones y las colisiones con Rapier. Kit dibujaría las poses recibidas. Así el MiR y la carga no se simularían dos veces. El servidor de vídeo recibiría las poses necesarias, sin contraseñas de planta ni claves de Copilot.
5. **Comprobar el resultado.** Empezar con 1280 × 720 y un objetivo de 30 imágenes por segundo. Medir por separado la velocidad de renderizado, los fotogramas recibidos, la latencia entre entrada e imagen y el consumo de memoria gráfica. Comparar el movimiento del FANUC, la caída de los seis bultos y la iluminación con la misma cámara. Si se pierde la conexión, conservar la escena editable y recuperar el visor WebGL.

El objetivo de rendimiento es un punto de partida para medir en el equipo elegido. No hay resultados de una sesión RTX nativa de Easy Twin en esta versión.
