# Recorrer juntos la fábrica

Tu PC puede alojar una visita de dos personas a Nova Cola. Ambos entráis en primera persona y veis al otro como un robot que camina y saluda. Un bocadillo sobre el robot identifica al visitante. Podéis escribiros por chat o activar la voz espacial. El servidor mantiene el tiempo común de la línea. Cada navegador dibuja la escena y calcula sus propias colisiones.

| Si quieres… | En el PC anfitrión | En el otro navegador |
|---|---|---|
| Probar con dos pestañas del mismo PC | Abre **Iniciar visita.cmd** | Pega el enlace de **Copiar invitación** en otra pestaña |
| Invitar a alguien de otra casa sin que instale nada | Abre **Compartir visita.cmd** con `cloudflared` instalado | Abre el enlace HTTPS completo |
| Limitar el acceso a tu red privada de Tailscale | Usa [Serve con un origen explícito](#alternativa-privada-con-tailscale) | Conéctate a Tailscale con una cuenta autorizada y abre la invitación |

El anfitrión necesita una copia descomprimida de la [versión descargable](https://github.com/untxen/one-shot-digital-twin/releases/latest) y Node.js 22.15 o posterior. Los lanzadores de Windows también buscan el Node.js incluido con Codex. La versión descargable contiene la aplicación ya compilada en `dist`. Si partes del código fuente, ejecuta `pnpm install` y `pnpm build` después de clonar el repositorio.

## Enviar un enlace a otra casa

1. Instala [cloudflared desde Cloudflare](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) solo en el PC anfitrión. Abre otra consola y comprueba que `cloudflared --version` funciona. En Windows, el ejecutable debe llamarse `cloudflared.exe` y su carpeta debe figurar en `PATH`.
2. Ejecuta **Compartir visita.cmd** y confirma con **S**. Se iniciará el servidor independiente de visitas en `127.0.0.1:4188` y se solicitará un túnel HTTPS temporal. Mantén la consola abierta.
3. Entra por el enlace local que se abre en el navegador. Si Windows no lo abre, usa el primer enlace de la consola.
4. Pulsa **Copiar invitación** y envíala por un canal privado a la otra persona. También puedes copiar el enlace HTTPS de la consola. Conserva todo el texto, incluida la parte que empieza por `#visit=`. Alguien con ese enlace puede ocupar una de las dos plazas.
5. La otra persona solo necesita abrir la invitación en su navegador. Cuando aparezca **2/2**, pulsa **H** para saludar o **T** para abrir el chat. Ambos podéis caminar mientras avanza la misma línea.
6. Termina con **Ctrl+C** en la consola del anfitrión para cerrar el servidor y el túnel. **Salir** en el navegador libera esa plaza y permite volver a entrar mientras la sala siga activa. Una invitación dura como máximo dos horas desde que arrancó el servidor. Al arrancarlo de nuevo, obtendrás otra.

En Windows, macOS o Linux también puedes ejecutar desde la carpeta descomprimida

```sh
node visita.mjs --quick
```

La opción `--quick` pide un [Quick Tunnel de Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) mediante el ejecutable que tengas instalado. Es un servicio de prueba, sin garantía de disponibilidad. La dirección del túnel es pública y pasa por Cloudflare. Cualquier persona que conozca esa dirección puede descargar los recursos públicos de la fábrica. La sala y las posiciones requieren, además, el secreto de la invitación. Si quieres controlar quién puede acceder a la red, usa la opción privada.

## Controles de la visita

| Acción | Control |
|---|---|
| Caminar | **W** avanza según la orientación horizontal de la mirada, **S** retrocede y **A** y **D** te desplazan a izquierda y derecha. También sirven las flechas o los controles táctiles |
| Correr | Mantén **Mayús** mientras te desplazas |
| Mirar sin arrastrar | Haz clic izquierdo en el visor o pulsa **Capturar ratón**. Mueve el ratón para girar e inclinar la mirada |
| Ajustar la sensibilidad | Usa los botones **−** y **+** o la rueda con el ratón capturado, entre **0,25×** y **3×** |
| Mirar si se bloquea la captura | Haz clic en el visor y desplaza el cursor hacia los bordes para girar. También puedes arrastrar directamente, sin hacer clic antes, o girar con **Q** y **E** |
| Mirar en pantalla táctil | Arrastra el dedo sobre el visor |
| Recuperar el cursor para usar los botones | Con el giro libre activo, pulsa **Esc** una vez o haz clic derecho. Sigues en la sala |
| Ver el plano | M |
| Saludar a la otra persona | H o **Saludar** |
| Abrir el chat | **Chat** junto a **Saludar**, **T** o **Intro** |
| Enviar un mensaje o cerrar el chat | **Intro** envía y permite seguir escribiendo. **Esc** cierra el chat y vuelve al paseo |
| Cambiar el nombre visible | Pulsa el lápiz junto a tu nombre, escribe un alias y pulsa **Guardar nombre** o Intro |
| Oír a la otra persona | **Escuchar** |
| Hablar | **Micrófono** y permiso del navegador |
| Salir de la sala | Con el cursor libre y el chat cerrado, pulsa **Esc** o **Salir** |

El movimiento se detiene ante obstáculos y evita al otro visitante. Los dos navegadores interpolan el movimiento entre los mensajes recibidos. La animación local de cada robot depende de su desplazamiento. Por la latencia de red pueden verse pequeñas diferencias de tiempo y posición.

Esta versión comparte la fábrica de demostración incluida, sin subir archivos USD personales ni los cambios sin guardar del editor. No permite editar, controlar máquinas ni cambiar el tiempo común. El [paseo individual](PASEO.md) conserva los controles de reproducción de la demo.

## Escribir en el chat

Cuando estéis los dos en la sala, pulsa **Chat** o **T**. Escribe una línea de hasta 280 caracteres y pulsa **Intro**. Los dos veréis el mensaje con el alias que usabas al enviarlo. Puedes seguir escribiendo o pulsar **Esc** para cerrar el panel y volver a caminar. Con el panel cerrado, el botón **Chat** indica cuántos mensajes tienes pendientes de leer.

El chat funciona con la voz apagada. Los mensajes se muestran como texto y no ejecutan comandos. Puedes enviar cuatro seguidos. Después recuperas un envío por segundo. Si la red obliga a repetir una petición, el identificador de cada mensaje evita duplicados.

La conversación es temporal. Se conservan en memoria hasta 40 mensajes de los últimos cinco minutos. Al salir un participante, el servidor descarta el historial de esa pareja. Si entra otra persona, empieza una conversación vacía y los mensajes destinados al visitante anterior no se reenvían al nuevo. Al finalizar tu visita se descarta también el borrador local.

## Nombre y voz espacial

Cada participante empieza como **Visitante 1** o **Visitante 2**. En la esquina superior izquierda, pulsa **Cambiar mi nombre** y escribe un alias de hasta 28 caracteres en **Tu nombre en la sala**. Al guardarlo, el otro visitante lo verá sobre tu robot. Guarda el campo vacío para recuperar el nombre inicial. Usa un alias que quieras compartir. Los nombres los elige cada persona y no acreditan su identidad.

El audio empieza apagado. Cuando estéis los dos en la sala, pulsad **Escuchar** para recibir voz. Solo quien quiera hablar necesita activar **Micrófono** y permitir su uso en el navegador. Activar el micrófono también habilita la escucha. Si solo quieres oír, deja el micrófono apagado. Al desactivar la escucha también apagas el micrófono. El punto verde sobre el nombre indica que la otra persona escucha y las barras indican actividad de voz. Usa auriculares para apreciar la dirección de la voz y reducir el eco.

La posición relativa de los dos robots y la dirección de la mirada determinan de dónde parece llegar la voz. Hasta 1,6 m se conserva la ganancia completa. Al alejarte, baja gradualmente hasta un mínimo del 42 % a unos 9,7 m. El volumen percibido depende también del equipo. Las paredes no bloquean la voz ni producen reverberación. **Alejarte no silencia tu conversación.** Si no quieres transmitir tu voz, apaga el micrófono o sal de la sala.

La voz requiere un navegador compatible con [captura de audio](https://www.w3.org/TR/mediacapture-streams/) y [Web Audio](https://www.w3.org/TR/webaudio/), en el enlace local del anfitrión o en la invitación HTTPS. Puedes caminar y saludar incluso si rechazas el permiso. Evita abrir los micrófonos de dos pestañas del mismo equipo a la vez.

## Prueba sin Internet

Abre **Iniciar visita.cmd** o ejecuta

```sh
node visita.mjs
```

Abre el enlace local en dos pestañas independientes del mismo equipo. Usa **Copiar invitación** en la primera y pégala en una pestaña nueva. El navegador retira el secreto de la barra de direcciones al entrar. Si duplicas una pestaña ya abierta, el navegador puede copiar la identidad de la sesión existente. El enlace que empieza por `http://127.0.0.1` solo funciona en el propio PC.

## Alternativa privada con Tailscale

Con [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) puedes restringir la visita a una red privada. Los dos equipos necesitan acceso a Tailscale. Revisa las [reglas de acceso de la máquina compartida](https://tailscale.com/docs/features/sharing) y autoriza solo el servicio HTTPS de visita para el invitado. Si el equipo ya sirve una web por ese puerto, conserva su configuración y elige otro puerto HTTPS de Serve.

1. En el anfitrión revisa `tailscale serve status`. Consulta el [nombre completo de MagicDNS de tu equipo](https://tailscale.com/docs/features/magicdns) y sustituye el nombre de ejemplo por el de tu nodo. Arranca primero la sala para comprobar que el puerto local 4188 le pertenece.

```sh
node visita.mjs --origin https://nodo.red.ts.net
```

2. Con la sala ya activa, ejecuta `tailscale serve 4188` en otra consola. Tailscale puede pedir habilitar HTTPS. Comprueba que el origen HTTPS mostrado coincida exactamente con el de la invitación y mantén ambas consolas abiertas.
3. Abre el enlace local y comparte la invitación HTTPS con el usuario autorizado. Cuando terminéis, usa **Ctrl+C** primero en Serve y después en el servidor de visita. Si la sala caduca, detén Serve igualmente para que no siga reenviando peticiones al puerto local.

La opción `--origin` declara el único origen HTTPS externo admitido. Se requiere un proxy ya configurado que conserve el encabezado `Origin` y reenvíe a `http://127.0.0.1:4188`. El comando por sí solo no abre un túnel. **Nunca redirijas el puerto 4173 del editor ni su servidor de Copilot.**

## Qué intercambia la sala

- El servidor `visita.mjs` sirve una lista cerrada de recursos de `dist` y recibe peticiones JSON en `POST /visit`. Se ejecuta separado de `server.mjs`, sin rutas de MCP, Codex, carga de archivos ni protocolos industriales.
- La invitación incluye un secreto aleatorio de 32 bytes en el fragmento del enlace. El navegador lo usa para autenticar las peticiones de la sala. Conserva el secreto y el identificador de esta pestaña en `sessionStorage` para poder recargar. **Salir** los borra. El servidor no registra esos movimientos en disco.
- Cada cliente informa de su alias, posición, orientación, contador de saludos y estado de la escucha hasta unas diez veces por segundo. El servidor devuelve la pose de la otra persona, los segundos restantes y el fotograma de un ciclo de 50 segundos a 24 fotogramas por segundo. Los efectos y las colisiones se calculan localmente. La sala no transmite vídeo.
- La voz se retransmite por el mismo servidor cuando ambos habéis activado la escucha. El audio viaja como PCM mono a 16 kHz, de 16 bits, en fragmentos de hasta 250 ms. La cola del servidor mantiene como máximo medio segundo de audio en memoria y descarta fragmentos antiguos, entregados o pendientes al desconectarse un participante. El servidor no graba conversaciones ni crea archivos de voz. Si la red va lenta, pueden perderse fragmentos.
- **Privacidad.** El PC anfitrión procesa los mensajes y el audio. En el enlace HTTPS temporal, también interviene [Cloudflare](https://developers.cloudflare.com/ssl/edge-certificates/). Ni la voz ni el chat usan cifrado de extremo a extremo entre navegadores. Comparte la invitación solo con alguien de confianza y comprueba quién está en la sala antes de escribir o activar el micrófono.
- Si se pierde la conexión, la plaza queda libre tras 12 segundos sin actualizar. El servidor solo acepta dos identificadores activos y limita el tamaño y la frecuencia de los mensajes.

## Si algo falla

| Síntoma | Qué revisar |
|---|---|
| Solo se abre la pantalla de invitación | Pide que vuelvan a enviarte el enlace con el fragmento completo. La URL de la barra puede haber perdido el secreto al entrar. |
| La sala está llena | Cierra otra visita con **Salir** o espera 12 segundos si se cerró la pestaña sin salir. |
| El puerto está ocupado | Cierra la visita anterior. El lanzador se detiene antes de crear un túnel si otro programa usa el puerto 4188. |
| Falta el enlace remoto | Comprueba `cloudflared --version`, la conexión del anfitrión y que el equipo permita crear túneles temporales. Si instalaste el ejecutable hace poco, vuelve a abrir la consola. |
| La invitación caducó | Inicia otra sala y comparte el nuevo enlace. La dirección de Quick Tunnel también cambia al reiniciarlo. |
| El robot se mueve, pero no se oye | Comprobad **Escuchar** en ambos navegadores. Quien habla debe activar **Micrófono**, conceder permiso y revisar el dispositivo de entrada elegido. Si solo probáis con dos pestañas locales, evitad el eco usando auriculares. |

Para comprobar el contrato local ejecuta `node testvisit.mjs`. La prueba usa dos clientes HTTP y verifica nombres, saludo, reloj, plazas, caducidad y entrega de muestras sintéticas de audio entre participantes que han aceptado la escucha. Comprueba los límites del chat, la eliminación de duplicados y el descarte de mensajes y voz al cambiar de visitante. También verifica el rechazo de otro origen y la ausencia de las rutas del editor. No abre un micrófono ni un túnel externo.
