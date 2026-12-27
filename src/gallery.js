export const gallery=[
 ['Fábrica','paseo','Paseo en primera persona','Haz clic para mirar con el ratón, camina con WASD y visita siete zonas de la nave.','?walk=1'],
 ['Fábrica','guia-voz','Guía de voz con Copilot','Pulsa V durante el paseo individual para preguntar por la máquina que miras. En el editor local puedes usar Codex.','?walk=1&guide=1'],
 ['Fábrica','estaciones','Línea de embotellado','Sigue las tuberías hasta las boquillas y localiza los sensores y resguardos de cada estación.','?machines=1'],
 ['Fábrica','hmi','Pantalla de dosificación','Observa cómo cambia el volumen por boquilla durante el llenado y sigue la curva en la pantalla de la máquina.','?hmi=1'],
 ['Fábrica','pupitre','Pupitre del CNC','Consulta la velocidad del husillo y la posición de los tres ejes durante el mecanizado.','?hmi=cnc'],
 ['Fábrica','muestreo','Control de calidad','Localiza los cuatro patrones de masa junto a la balanza y consulta el peso de referencia de la botella.','?qa=1'],
 ['Fábrica','trazabilidad','Trazabilidad de las cajas','Busca el código 07010101 entre los flejes y pulsa Espacio para seguir la caja hasta el robot R03.','?label=1'],
 ['Fábrica','pet-in','Entrada PET','Comprueba cómo las guías y los rodillos A05 llevan el lote de preformas hasta la tolva.','?petin=1'],
 ['Fábrica','madera','Reserva de palés','Acércate a la madera y los clavos de los palés A07 originales de NVIDIA.','?pallet=1&play=0'],
 ['Fábrica','apilador','Apilador A01','Observa el timón, la cadena del mástil y las horquillas del vehículo que retira la carga.','?forklift=1&play=0'],
 ['Fábrica','resguardo','Puerta del paletizador','Inspecciona la malla, los anclajes y el mecanismo de cierre del acceso de seguridad A01.','?guard=1&play=0'],
 ['Fábrica','agibot','AGIBOT G2 OmniPicker','Sigue las pinzas del robot al timón del apilador AP03.','?g2=1'],
 ['Fábrica','rodillos','Rodillos de paletizado','Tres módulos de NVIDIA A05 con 87 rodillos sincronizados con el paso de cajas.','?conveyor=1'],
 ['Fábrica','visita','Visita para dos','Entrad con una invitación. Un nombre identifica a cada avatar. Podéis caminar, saludar, escribir en el chat y hablar con voz 3D.','https://github.com/untxen/one-shot-digital-twin/blob/main/VISITAS.md'],
 ['Fábrica','palets','Cambio de palés','Sigue la salida de una carga completa y la reposición desde la pila de reserva.','?demo=factory&pallets=1'],
 ['Fábrica','fresado','Taller CNC','Mira cómo se mecaniza la pieza de aluminio y el cobot cambia el bloque.','?demo=factory&cnc=auto'],
 ['Física','agua-refraccion','Agua y refracción','Sigue la ola, las gotas y la espuma en la cuba de 62 litros.','?demo=factory&process=tank&detail=1&slow=1'],
 ['Física','cortina','Cortina flexible','Observa cómo las tiras de PVC se apartan al pasar el MiR y recuperan su posición.','?demo=factory&process=curtain'],
 ['Física','cables','Cableado del FANUC','Mangueras flexibles sujetas a los eslabones del robot.','?demo=factory&cables=1'],
 ['Física','impacto','Tres pruebas de impacto','Compara cajas de 1, 5 y 35 kg a la misma velocidad.','?demo=factory&impact=all&slow=1'],
 ['Física','tela','Materiales flexibles','Ajusta espesor, rigidez y amortiguación desde Material en la cámara de la cortina.','?demo=factory&process=curtain&slow=1'],
 ['Fábrica','preformas','Entrada de preformas','El robot R04 entrega los lotes de PET a la sopladora.','?demo=factory&process=preforms'],
 ['Fábrica','sopladora','Soplado de botellas','Sigue la alimentación de la línea de llenado.','?demo=factory&process=source'],
 ['Fábrica','carton','Formadora de cajas','El brazo prepara las planchas de cartón para el encajonado.','?demo=factory&process=carton'],
 ['Fábrica','solapas','Encajonado y flejado','Desde las dos filas de botellas hasta el cierre de solapas y las bandas de PET.','?demo=factory&process=pack&slow=1'],
 ['Programación','workflow','Flujos de simulación','Edita los nodos de la línea, sus decisiones y el control por Structured Text.','?program=line'],
 ['Programación','modelos','Editor de modelos FMI','Prueba el depósito, ajusta las ecuaciones y compara valores de la gráfica.','?model=tank&play=0'],
 ['Programación','fmu','Interfaz de una FMU','Inspecciona entradas, salidas, referencias y unidades del modelo de motor.','?model=motor&interface=1&play=0'],
 ['Programación','lazo','Control de nivel','Pulsa Ejecutar para conectar un modelo matemático con Structured Text.','?program=deposit'],
 ['Programación','copilot','Copilot y MCP','Prueba comandos desde el navegador. Conecta Codex desde el editor local.','?panel=copilot&play=0'],
 ['Programación','senales','Señales y variables','Vincula una señal del banco de pruebas a un eje de la escena.','?demo=arm&panel=signals'],
 ['Programación','protocolos','Perfiles industriales','OPC UA, MQTT, Modbus TCP, EtherNet/IP, EtherCAT vía TwinCAT ADS y WebSocket JSON.','?panel=signals&play=0'],
 ['Editor 3D','catalogo','SimReady Central','Navega por el árbol de categorías y arrastra un modelo al visor.','?panel=catalog&play=0'],
 ['Editor 3D','robot','Cinemática inversa','Pulsa Simular para mover el brazo por ejes o por el extremo de la cadena.','?demo=arm'],
 ['Editor 3D','luces','Iluminación','Edita luces y sombras, cambia de estudio o carga un entorno HDR.','?panel=lighting&play=0'],
 ['Editor 3D','mallas','Mallas editables','Selecciona una malla y usa Geometría para mover vértices o extruir caras.','?demo=arm'],
 ['Editor 3D','material','Materiales','Cambia el color base, la rugosidad y la metalicidad.','?demo=arm'],
 ['Editor 3D','capas','Composición OpenUSD','Inspecciona la capa principal y abre su código USDA.','?demo=arm&panel=layers'],
 ['Editor 3D','render','Render por CPU y GPU','Calcula una imagen fija con el procesador o con trazado progresivo en la GPU.','?demo=arm&panel=trace']
]
export function mountGallery({host,icon,esc}){
 const categories=['Todo',...new Set(gallery.map(([c])=>c))]
 let category='Todo',selected=-1
 const photo=(id,name)=>`<img loading="lazy" decoding="async" src="./gallery-${id}.jpg" alt="${esc(name)}">`
 const launch=to=>`<a href="${esc(to)}" rel="noopener noreferrer" target="_blank">${to.startsWith('https:')?'Ver guía':'Abrir demo'} ${icon('ArrowUpRight',14)}</a>`
 function draw(){
  const item=gallery[selected]
  const items=gallery.map(([c,id,name,note,url],i)=>category!=='Todo'&&category!==c?'':`<section><button class="galleryShot" data-gallery="${i}" aria-label="Ampliar ${esc(name)}">${photo(id,name)}</button>
   <div><h3>${esc(name)}</h3><p>${esc(note)}</p>${launch(url)}</div></section>`).join('')
  host.innerHTML=`<div class="title">${icon('Images',18,'#ff934c')} Galería de Easy Twin <div class="grow"></div>${item?'<button data-gallery="-1">'+icon('ArrowLeft')+' Volver</button>':''}<button data-close aria-label="Cerrar galería">${icon('X')}</button></div>`+
   (item?`<div class="galleryDetail">${photo(item[1],item[2])}<div><h3>${esc(item[2])}</h3><p>${esc(item[3])}</p>${launch(item[4])}</div></div>`:
    `<div class="galleryTabs">${categories.map(c=>`<button aria-pressed="${category===c}" data-filter="${c}">${c}</button>`).join('')}</div>
    <div class="galleryList">${items}</div>`)
 }
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-close'))return host.close()
  if(b.dataset.filter)category=b.dataset.filter
  if(b.dataset.gallery!=null)selected=Number(b.dataset.gallery)
  draw()
 }
 return ()=>{selected=-1;category='Todo';draw();if(!host.open)host.showModal()}
}
