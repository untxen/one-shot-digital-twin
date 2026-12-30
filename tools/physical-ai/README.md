# R03 en Nova Cola · Physical AI local

Built on NVIDIA Cosmos.

## Uso diario en Windows

Abre [R03 en GitHub Pages](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0) desde el PC con la GPU. Pulsa **Conectar GPU** en la barra inferior. Si aparecen avisos del navegador o de Windows, comprueba el origen y acepta únicamente la apertura del conector de Easy Twin y el acceso a R03 que acabas de solicitar. Pulsa **Ejecutar**. El uso diario no requiere una consola, el editor local, una cuenta de Codex ni créditos.

La autorización para simular con la GPU se guarda en memoria y caduca tras 30 minutos de inactividad. Se revoca al cerrar la herramienta o pulsar **Desconectar GPU**. El origen `https://untxen.github.io` es compartido por los proyectos de esa cuenta. Comprueba que la dirección corresponda a `/one-shot-digital-twin/`. [Más sobre el conector](../../docs/CODEX-WEB.md).

También puedes abrir **Iniciar R03 local.cmd** en la raíz del proyecto para usar [el editor local](http://127.0.0.1:4293/?demo=factory&panel=r03&play=0). En ambos editores puedes entrar por **Demos → Physical AI** o seleccionar el FANUC R03 en el árbol de la escena y pulsar **R03 · Physical AI**.

## Recalcular una trayectoria manual

Abre [R03 con obstáculo](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=blocked&play=0&lang=es) o [el brazo con poste](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=blocked&play=0&lang=es). Selecciona **cuRobo · GPU** y pulsa **Desvío**. Si prefieres que el editor pida una propuesta al detectar una colisión, activa **Recalcular auto.**. Autoriza el conector local si se solicita. Este cálculo solo utiliza cuRobo, sin enviar fotos. Reproduce la propuesta turquesa, compárala con la original naranja y acéptala o recházala. [Modelos y límites](robot/README.md).

Si tu conector es anterior a la función de desvíos, actualiza la copia local del repositorio que contiene el conector y vuelve a abrirlo. Si cambias de carpeta, registra de nuevo el conector de Windows. La alternativa **Navegador** funciona con una búsqueda local sin usar la GPU de cuRobo.

## Probar el ciclo paso a paso

1. En **Robot**, elige el giro inicial de la caja. Pulsa **Paso a paso** para tomar la foto con la cámara RGB-D simulada de la muñeca.
2. Deja la instrucción predeterminada o escribe el objetivo. Cosmos devuelve el rectángulo de la caja. La profundidad virtual y la calibración estiman el centro y la orientación en el sistema del robot. El giro de prueba cambia la caja en la escena. El planificador recibe el giro observado.
3. **Calcular movimiento** pide a cuRobo la aproximación, el agarre por vacío, la elevación, el traslado, el depósito y la retirada. Se comprueban los ejes, los extremos y la continuidad antes de reproducir el plan.
4. En **Supervisión**, la línea amarilla discontinua muestra el plan y la turquesa muestra el recorrido. **Ejecutar** completa los pasos pendientes. **Detener** interrumpe el ciclo. **Reiniciar** restaura la pose de observación.
5. Tras el depósito, **Reanudar línea** devuelve la escena a la animación original desde el fotograma 122. La cruz cierra la sesión, restaura la escena anterior y la deja en pausa.

## Programar la línea

**Línea 07** abre el [grafo editable](../../examples/r03.axisflow.json). El menú del editor de flujos permite recuperar el flujo anterior. También puedes añadir **R03 · Paletizar con IA** como una operación en otro flujo de esta instalación. El parámetro opcional `prompt` fija la instrucción del nodo. Si falta, se usa la del panel. `retry` permite una segunda captura. La condición `$detection.found` separa el recorrido correcto de la parada. Prueba «Look for a blue carton.» en la escena de cartón marrón.

El escenario utiliza la primera caja de CV-03 en el fotograma inicial, la primera posición libre del palé y una pose de observación conocida. La fábrica queda pausada mientras R03 tiene el control. La rutina requiere esta geometría. No controla un robot físico. Los obstáculos, el contacto y las ventosas son aproximaciones de simulación. El [modelo de movimiento](robot/README.md) describe sus límites.

## Preparación inicial en Windows

Actualiza tu copia de Easy Twin o [descarga y extrae el ZIP](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip). Si ya tienes el motor instalado, ve al paso del conector.

Se ha probado con Windows x64, RTX 4080 SUPER de 16 GB, controlador 616.56, Python 3.12 y Node.js 24. Instala Git, Node.js y Python 3.12 con pip, y usa un controlador compatible con CUDA 13.4. Cierra la instancia local antes de preparar el entorno. En PowerShell, desde la raíz del repositorio, ejecuta una vez el siguiente comando. Si tu Python 3.12 tiene otro nombre, añade `-Python` con su ruta.

```powershell
.\tools\physical-ai\setup.ps1
```

El instalador descarga las dependencias, [cuRobo v0.9.0](https://github.com/NVlabs/curobo/tree/v0.9.0) y los [pesos BF16 redistribuidos con licencia de NVIDIA](https://huggingface.co/Simoji/Cosmos-Reason2-2B/tree/e11b59e1dea3767d747b693e70d2db8931ef398c). Los archivos de inferencia se verifican con SHA-256. Consulta el [aviso de licencia](vision/Notice.txt). Los pesos, la caché y el entorno privado de Python quedan fuera de Git. La caché CUDA de Warp se guarda en la carpeta de usuario. El instalador no cambia las políticas de Windows ni los controladores.

Para usar GitHub Pages, abre **Instalar conector Codex.cmd** en la misma copia actualizada del proyecto donde preparaste el motor. Confirma con **S**. Si ya tienes el motor, basta con registrar el conector de esa copia. Conserva la carpeta en su ubicación.

El motor inicia Python bajo demanda, carga el modelo desde disco y procesa la foto y los datos de la escena en el PC. La inferencia y la planificación funcionan sin servicios en la nube. Si falta un componente, el ciclo se detiene y muestra el error.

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
