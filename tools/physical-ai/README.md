# R03 en Nova Cola · Physical AI local

Built on NVIDIA Cosmos.

## Uso diario en Windows

Abre **Iniciar R03 local.cmd** en la raíz de Easy Twin. La web y el motor de GPU funcionan en el mismo PC. El acceso directo abre [R03 en la Línea 07](http://127.0.0.1:4293/?demo=factory&panel=r03&play=0). También puedes entrar por **Demos → Physical AI** o seleccionar el FANUC R03 en el árbol de la escena y pulsar **R03 · Physical AI**. La interfaz cambia con el idioma del editor.

1. En **Robot**, elige el giro inicial de la caja. Pulsa **Paso a paso** para tomar la foto con la cámara RGB-D simulada de la muñeca.
2. Deja la instrucción predeterminada o escribe el objetivo. Cosmos devuelve el rectángulo de la caja. La profundidad virtual y la calibración estiman el centro y la orientación en el sistema del robot. El giro de prueba cambia la caja en la escena. El planificador recibe el giro observado.
3. **Calcular movimiento** pide a cuRobo la aproximación, el agarre por vacío, la elevación, el traslado, el depósito y la retirada. Se comprueban los ejes, los extremos y la continuidad antes de reproducir el plan.
4. En **Supervisión**, la línea amarilla discontinua muestra el plan y la turquesa muestra el recorrido. **Ejecutar** completa los pasos pendientes. **Detener** interrumpe el ciclo. **Reiniciar** restaura la pose de observación.
5. Tras el depósito, **Reanudar línea** devuelve la escena a la animación original desde el fotograma 122. La cruz cierra la sesión, restaura la escena anterior y la deja en pausa.

## Programar la línea

**Línea 07** abre el [grafo editable](../../examples/r03.axisflow.json). El menú del editor de flujos permite recuperar el flujo anterior. También puedes añadir **R03 · Paletizar con IA** como una operación en otro flujo de esta instalación. El parámetro opcional `prompt` fija la instrucción del nodo. Si falta, se usa la del panel. `retry` permite una segunda captura. La condición `$detection.found` separa el recorrido correcto de la parada. Prueba «Look for a blue carton.» en la escena de cartón marrón.

El escenario utiliza la primera caja de CV-03 en el fotograma inicial, la primera posición libre del palé y una pose de observación conocida. La fábrica queda pausada mientras R03 tiene el control. La rutina requiere esta geometría. No controla un robot físico. Los obstáculos, el contacto y las ventosas son aproximaciones de simulación. El [modelo de movimiento](robot/README.md) describe sus límites.

## Instalación inicial en otro equipo

Se ha probado con Windows x64, RTX 4080 SUPER de 16 GB, controlador 616.56, Python 3.12 y Node.js 24. Instala Git, Node.js y Python 3.12 con pip, y usa un controlador compatible con CUDA 13.4. Cierra la instancia local antes de preparar el entorno. En PowerShell, desde la raíz del repositorio, ejecuta una vez el siguiente comando. Si tu Python 3.12 tiene otro nombre, añade `-Python` con su ruta.

```powershell
.\tools\physical-ai\setup.ps1
```

El instalador descarga las dependencias, [cuRobo v0.9.0](https://github.com/NVlabs/curobo/tree/v0.9.0) y los [pesos BF16 redistribuidos con licencia de NVIDIA](https://huggingface.co/Simoji/Cosmos-Reason2-2B/tree/e11b59e1dea3767d747b693e70d2db8931ef398c). Los archivos de inferencia se verifican con SHA-256. Consulta el [aviso de licencia](vision/Notice.txt). Los pesos, la caché y el entorno privado de Python quedan fuera de Git. La caché CUDA de Warp se guarda en la carpeta de usuario. El instalador no cambia las políticas de Windows ni los controladores.

La página de GitHub Pages permite inspeccionar la escena y capturar la foto. Para el ciclo completo utiliza la web local. El servidor solo acepta peticiones de R03 del mismo origen por la dirección de bucle local. Inicia Python bajo demanda y lo cierra al cabo de dos minutos de inactividad. Python procesa los datos en memoria mediante tuberías, carga el modelo exclusivamente desde disco y rechaza conexiones de red de Python. No necesita cuenta de Copilot ni clave de API. Si falta algún componente, se detiene el ciclo y se muestra el error.

## Verificación

Con las dependencias web del proyecto instaladas, ejecuta las pruebas desde la raíz.

```powershell
node tests/factory/testr03.mjs
node --test tests/physical/r03.mjs
Push-Location tools/physical-ai
try {
    & ../../.r03/py312/Scripts/python.exe -X utf8 -m unittest -v vision.test_vision robot.test_r03
} finally {
    Pop-Location
}
```

Para repetir la prueba completa usa primero 0°, después +18° y −18°. Comprueba que se muestra una detección sobre la caja, el ángulo calculado cambia, se dibuja un plan y el mensaje final confirma el depósito. Si no se encuentra la caja, deben quedar detenidos el paletizador y la cinta.
