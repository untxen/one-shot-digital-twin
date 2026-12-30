import {galleryEnglish} from './gallery-en.js'
const inEnglish=()=>globalThis.document?.documentElement?.lang==='en'
export const gallery=[
 ['Physical AI','pinza-flexible','Pinza flexible','Observa cómo los dedos se adaptan al anillo. Cambia de herramienta desde Propiedades.','?panel=panda&mode=formas&tool=flex&detail=1'],
 ['Física','apilado-cajas','Apilado de cajas','Apila hasta seis cajas y mide el pliegue permanente de la inferior.','?panel=soft&mode=stack'],
 ['Física','amortiguadores','Amortiguadores','Cambia la velocidad del motor y compara la fuerza transmitida por los apoyos.','?panel=soft&mode=isolation'],
 ['Physical AI','r03-local','R03 · Visión y movimiento local','Pulsa «Conectar GPU» en la web para ejecutar Cosmos y cuRobo en tu PC. Gira la caja y sigue a R03 hasta el palé en la Línea 07.','?demo=factory&panel=r03&play=0'],
 ['Physical AI','physical-ai','Mezcla 50 · Recogida con visión','Localiza los marcos azules con la cámara de muñeca del Panda. Sigue el giro de la pinza y la trayectoria hasta la pieza. Prueba también las demos por forma y color.','?panel=panda&mode=mezcla'],
 ['Fábrica','shipping-loads','Palés y cajas en expedición','Compara la colocación de las cargas y localiza la caja que sobresale en la última fila.','?demo=factory&detailView=loads&play=0'],
 ['Fábrica','pet-outfeed','Botellas a la salida','Observa el giro de las etiquetas y la separación de las botellas. Pulsa Espacio para seguir su recorrido.','?demo=factory&detailView=bottles&play=0'],
 ['Editor 3D','robot-path','Trayectoria del robot','Cambia entre rectas y spline, arrastra un punto y mueve el brazo con el control de reproducción.','?demo=arm&panel=path&example=1&play=0'],
 ['Editor 3D','robot-path-blocked','Colisión de la pinza','Sube P04 a Z = 2,55 m, comprueba la trayectoria y ejecútala desde el flujo.','?demo=arm&panel=path&example=blocked&play=0'],
 ['Fábrica','replan-gpu-factory','Desvío de R03 con cuRobo','Compara la alternativa con la ruta original. Acepta el desvío o conserva los puntos que enseñaste.','?demo=factory&panel=path&example=blocked&play=0'],
 ['Fábrica','robot-path-r03','Trayectoria manual de R03','Reproduce una curva de cinco puntos con el robot de descarga de Nova Cola.','?demo=factory&panel=path&example=1&play=0'],
 ['Editor 3D','ao-loads-on','Oclusión ambiental','Compara la sombra entre las cajas y bajo los palés con el botón AO.','?demo=factory&detailView=loads&play=0&ao=1'],
 ['Editor 3D','snap-objects','Ajustar una tapa a un tubo','Elige el centro o un punto del borde y comprueba la posición antes de aplicar el ajuste.','?demo=snap'],
 ['Editor 3D','grabar','Grabar una simulación','Elige la frecuencia y el formato de vídeo. Pulsa Iniciar grabación y después Simular. El vídeo incluye solo el visor 3D.','?demo=factory&play=0&record=1'],
 ['Fábrica','paseo','Paseo en primera persona','Haz clic para mirar con el ratón, camina con WASD y visita siete zonas de la nave.','?walk=1'],
 ['Fábrica','guia-voz','Guía de voz con Copilot','Pulsa V durante el paseo individual para preguntar por la máquina que miras. En el editor local puedes usar Codex o Claude Code.','?walk=1&guide=1'],
 ['Fábrica','operaria-linea','Supervisar la dosificación','Sigue la mirada de la operaria desde las botellas hasta el contador PET y el indicador de velocidad de la cinta.','?operator=production'],
 ['Fábrica','operario-calidad','Pesaje de botellas','Sigue la botella desde la caja hasta la balanza de la mesa A03. La operaria comprueba la lectura y devuelve la muestra.','?operator=quality'],
 ['Fábrica','operario-cnc','Retirar la pieza del CNC','Sigue el bloque de aluminio desde los rodillos hasta la mesa giratoria. El operario lo lleva al carro de expedición.','?operator=cnc'],
 ['Fábrica','operario-almacen','Almacén W07 · Carga de R05','El operario lleva las doce cajas de D02 al segundo nivel de la estantería R05. En el siguiente turno recoge el palé de D03.','?operator=warehouse'],
 ['Física','cuerpos-blandos','Cuerpos blandos','Añade una pelota o un tope de goma a la escena actual. Observa cómo se deforman al recibir un impacto y cómo recuperan su forma.','?panel=soft&mode=ball'],
 ['Física','transporte','Prueba de transporte','Compara una caja que cae sobre la cinta y otra que ya está apoyada. Prueba a cambiar el sentido o la fricción.','?demo=conveyor'],
 ['Editor 3D','eplan','Cableado eléctrico · EPLAN','Elige Solo cables y busca W-FILL-01 para seguir el circuito del panel de llenado desde el armario del PLC.','?panel=wiring&sample=1'],
 ['Seguridad','seguridad','Seguridad con IA o sin IA','Elige las reglas locales o añade la revisión de Copilot. Analiza una celda robotizada o los nueve perfiles y descarga el informe.','?panel=safety&profile=robots'],
 ['Seguridad','alcance','Alcance de los robots','Compara las cúpulas de R02 y R03. Su radio incluye la herramienta. Puedes ocultar cada cúpula desde Propiedades.','?reach=1'],
 ['Seguridad','seguridad-local','Informe de los 9 perfiles','Abre un primer análisis local y filtra los hallazgos por perfil o evidencia pendiente. Puedes pedir una segunda revisión con Copilot.','?panel=safety&profile=all&run=1'],
 ['Seguridad','seguridad-3d','Localizar un hallazgo','Busca la zona roja del paletizador R02. Recorre los puntos con ubicación y vuelve al informe para leer los demás.','?panel=safety&profile=robots&locate=2'],
 ['Fábrica','estaciones','Línea de embotellado','Sigue las tuberías hasta las boquillas y localiza los sensores y resguardos de cada estación.','?machines=1'],
 ['Fábrica','tanques','T01–T04 · Depósitos de proceso','Recorre los cuatro depósitos de acero. Localiza los agitadores, las tapas de inspección, los niveles graduados y el colector común.','?detailView=tanks'],
 ['Fábrica','blow','BLOW · Soplado PET','Sigue el circuito de aire comprimido desde el calderín hasta el manómetro y las electroválvulas de soplado.','?detailView=blow'],
 ['Fábrica','rinse','RINSE · Enjuague','Examina el filtro, la turbina y las conexiones del circuito de enjuague en la cubierta de la máquina.','?detailView=rinse'],
 ['Fábrica','fill','FILL · Llenado','Localiza las válvulas sanitarias, los tubos de pilotaje y el retorno del colector de llenado.','?detailView=fill'],
 ['Fábrica','cap','CAP · Taponado','Sigue la fila de tapones rojos desde la tolva en espiral hasta el canal que alimenta la taponadora.','?detailView=cap'],
 ['Fábrica','label','LABEL · Etiquetado','Sigue la banda desde la bobina de etiquetas hasta el rebobinador a través de los rodillos de guía.','?detailView=label'],
 ['Fábrica','hmi','Pantalla de dosificación','Observa cómo cambia el volumen por boquilla durante el llenado y sigue la curva en la pantalla de la máquina.','?hmi=1'],
 ['Fábrica','pupitre','Pupitre del CNC','Consulta la velocidad del husillo y la posición de los tres ejes durante el mecanizado.','?hmi=cnc'],
 ['Fábrica','muestreo','Control de calidad','Localiza los cuatro patrones de masa junto a la balanza y consulta el peso de referencia de la botella.','?qa=1'],
 ['Fábrica','trazabilidad','Trazabilidad de las cajas','Busca el código 07010101 entre los flejes y pulsa Espacio para seguir la caja hasta el robot R03.','?label=1'],
 ['Fábrica','pet-in','Entrada PET','Comprueba cómo las guías y los rodillos A05 llevan el lote de preformas hasta la tolva.','?petin=1'],
 ['Fábrica','madera','Reserva de palés','Acércate a la madera y los clavos de los palés A07 originales de NVIDIA.','?pallet=1&play=0'],
 ['Fábrica','apilador','Apilador A01','Observa el timón, la cadena del mástil y las horquillas del vehículo que retira la carga.','?forklift=1&play=0'],
 ['Fábrica','resguardo','Puerta del paletizador','Inspecciona la malla, los anclajes y el mecanismo de cierre del acceso de seguridad A01.','?guard=1&play=0'],
 ['Fábrica','agibot','AGIBOT G2 · Anclaje al timón','Sigue las ruedas y el agarre del apilador AP03. Abre Física → Clamp · Anclaje para ver el vínculo con el timón.','?g2=1'],
 ['Fábrica','rodillos','Rodillos de paletizado','Tres módulos de NVIDIA A05 con 87 rodillos sincronizados con el paso de cajas.','?conveyor=1'],
 ['Fábrica','visita','Visita para dos','Pulsa Crear visita y envía la invitación en privado. Caminad juntos por la fábrica con avatares, chat y voz en 3D.','?share=1'],
 ['Fábrica','palets','Cambio de palés','Sigue la salida de una carga completa y la reposición desde la pila de reserva.','?demo=factory&pallets=1'],
 ['Fábrica','fresado','Taller CNC','Mira cómo se mecaniza la pieza de aluminio y el cobot cambia el bloque.','?demo=factory&cnc=auto'],
 ['Física','agua-refraccion','Agua y refracción','Sigue la ola, las gotas y la espuma en la cuba de 62 litros.','?demo=factory&process=tank&detail=1&slow=1'],
 ['Física','llenado-optica','Agua en botellas PET','Compara la refracción y observa las ondas y burbujas bajo cada chorro mientras sube el nivel de agua.','?demo=factory&process=fill&slow=1'],
 ['Física','cortina','Cortina flexible','Observa cómo las tiras de PVC se apartan al pasar el MiR y recuperan su posición.','?demo=factory&process=curtain'],
 ['Física','cables','Cableado del FANUC','Mangueras flexibles sujetas a los eslabones del robot.','?demo=factory&cables=1'],
 ['Física','impacto','Tres pruebas de impacto','Compara cajas de 1, 5 y 35 kg a la misma velocidad.','?demo=factory&impact=all&slow=1'],
 ['Física','tela','Materiales flexibles','Ajusta espesor, rigidez y amortiguación desde Material en la cámara de la cortina.','?demo=factory&process=curtain&slow=1'],
 ['Fábrica','preformas','Entrada de preformas','El robot R04 entrega los lotes de PET a la sopladora.','?demo=factory&process=preforms'],
 ['Fábrica','sopladora','Soplado de botellas','Sigue la alimentación de la línea de llenado.','?demo=factory&process=source'],
 ['Fábrica','carton','Formadora de cajas','El brazo prepara las planchas de cartón para el encajonado.','?demo=factory&process=carton'],
 ['Fábrica','solapas','Encajonado y flejado','Desde las dos filas de botellas hasta el cierre de solapas y las bandas de PET.','?demo=factory&process=pack&slow=1'],
 ['Programación','flujo-persona','Programar a una operaria','Pulsa Ejecutar para seguir a Ana por la pasarela. Cambia la distancia de Caminar o la duración del saludo.','?demo=factory&program=operario'],
 ['Programación','workflow','Flujos de simulación','Edita los nodos de la línea, sus decisiones y el control por Structured Text.','?program=line'],
 ['Programación','bloques-fmi','Filtros en paralelo · FMI','Conecta una entrada a un paso bajo y a un paso alto. Ajusta la frecuencia de corte y compara las salidas en el monitor.','?panel=models&preset=filters&tab=blocks'],
 ['Programación','modelos','Editor de modelos FMI','Prueba el depósito, ajusta las ecuaciones y compara valores de la gráfica.','?model=tank&play=0'],
 ['Programación','fmu','Interfaz de una FMU','Inspecciona entradas, salidas, referencias y unidades del modelo de motor.','?model=motor&interface=1&play=0'],
 ['Programación','lazo','Control de nivel','Pulsa Ejecutar para conectar un modelo matemático con Structured Text.','?program=deposit'],
 ['Programación','copilot','Copilot y MCP','Prueba comandos desde el navegador. Conecta Codex o Claude Code desde el editor local.','?panel=copilot&play=0'],
 ['Programación','vision','Visión de Copilot','En local, mira una máquina, activa Enviar vista 3D y pregunta qué hace. La miniatura indica qué ve el asistente.','?panel=copilot&play=0'],
 ['Programación','senales','Señales y variables','Vincula una señal del banco de pruebas a un eje de la escena.','?demo=arm&panel=signals'],
 ['Programación','protocolos','Perfiles industriales','OPC UA, MQTT, Modbus TCP, EtherNet/IP, EtherCAT vía TwinCAT ADS, WebSocket JSON y Modelo remoto.','?panel=signals&play=0'],
 ['Programación','modelo-remoto','Modelo remoto','Conecta con el servicio de cálculo de un depósito. El perfil se abre sin enviar datos hasta que pulses Conectar.','?panel=signals&remote=1'],
 ['Editor 3D','catalogo','SimReady Central','Navega por el árbol de categorías y arrastra un modelo al visor.','?panel=catalog&play=0'],
 ['Editor 3D','robot','Cinemática inversa','Pulsa Simular para mover el brazo por ejes o por el extremo de la cadena.','?demo=arm'],
 ['Editor 3D','luces','Iluminación','Edita luces y sombras, cambia de estudio o carga un entorno HDR.','?panel=lighting&play=0'],
 ['Editor 3D','mallas','Mallas editables','Selecciona una malla y usa Geometría para mover vértices o extruir caras.','?demo=arm'],
 ['Editor 3D','material','Materiales','Cambia el color base, la rugosidad y la metalicidad.','?demo=arm'],
 ['Editor 3D','capas','Composición OpenUSD','Inspecciona la capa principal y abre su código USDA.','?demo=arm&panel=layers'],
 ['Editor 3D','render','Render por CPU y GPU','Calcula una imagen fija con el procesador o con trazado progresivo en la GPU.','?demo=arm&panel=trace'],
 ['Editor 3D','personas','Personas en la fábrica','Compara dos alturas con casco. Selecciona una persona para cambiar su movimiento, velocidad y recorrido.','?people=1']
]
const plain=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const searchIndex=gallery.map(([group,id,title,note])=>plain([
 group,id,title,note,...galleryEnglish[id],
 id==='pinza-flexible'?'end effector end-effector n-factor n factors efector final gripper robotiq hand-e dedos herramienta herramientas catálogo pinzas vacío ventosa':'',
 id==='apilado-cajas'?'stack cartons boxes folding load deformation cardboard carga cartón palé aplastamiento':'',
 id==='amortiguadores'?'vibration mounts machine isolation damper motor vibraciones muelles apoyos aislamiento':'',
 id==='physical-ai'?'mixed 50 camera pick and place robot cosmos copilot vision nvidia':'',
 id==='r03-local'?'connect gpu local vision motion nvidia carton pallet line 07':'',
 id==='cuerpos-blandos'?'physics soft body bodies deformable ball rubber bumper bounce impact rebote deformación stack carton cajas palet amortiguador vibración vibration damper mounts':'',
 group==='Seguridad'?'safety riesgo normativa':'',
 group==='Programación'?'automation':'',
 ({'flujo-persona':'workflow humanoide',workflow:'workflow ST',alcance:'radio fanuc reach',transporte:'conveyor cinta',catalogo:'nvidia catálogo hugging face',agua:'líquido',protocolos:'comunicaciones OPCUA',visita:'multijugador compartir webrtc'})[id]||''
].join(' ')))
export function mountGallery({host,icon,esc,openSoft,openPanda}){
 const content=([group,id,name,note,url])=>inEnglish()?[group,id,...galleryEnglish[id],url]:[group,id,name,note,url]
 const href=to=>to.startsWith('?')&&globalThis.document?.documentElement?.lang?to+'&lang='+(inEnglish()?'en':'es'):to
 const categories=[...new Set(['Todo','Fábrica','Seguridad',...gallery.map(([c])=>c)])]
 let category='Todo',selected=-1,query='',scroll=0
 const photo=(id,name)=>`<img loading="lazy" decoding="async" src="./gallery-${id}.jpg" alt="${esc(name)}">`
 const link=(to,label='Abrir demo')=>`<a href="${esc(href(to))}" rel="noopener noreferrer" target="_blank">${esc(label)} ${icon('ArrowUpRight',14)}</a>`
 const related=new Map([
  ['?share=1',['https://github.com/untxen/one-shot-digital-twin/blob/main/docs/VISITAS.md','Ver guía']],
  ['?g2=1',['?panel=clamp','Ver anclajes']],
  ['?demo=arm&panel=trace',['?viewer=cpu','Visor CPU']]
 ])
 const softLink=(mode,label)=>`<a href="${esc('?panel=soft&mode='+mode)}" data-soft="${mode}">${icon('Plus',14)} ${esc(label)}</a>`
 function launch(to){
  if(to==='?panel=panda&mode=mezcla')return `<a href="${esc(to)}" data-panda="mezcla">${icon('Plus',14)} Añadir Panda</a>`
  if(to==='?panel=panda&mode=formas&tool=flex&detail=1')return `<a href="${esc(to)}" data-panda="formas" data-effector="flex">${icon('Plus',14)} Añadir Panda</a>`
  if(to==='?panel=soft&mode=ball')return [softLink('ball','Pelota'),softLink('bumper','Tope de goma')].join(' · ')
  if(to==='?panel=soft&mode=stack')return softLink('stack','Apilado de cajas')
  if(to==='?panel=soft&mode=isolation')return softLink('isolation','Amortiguadores')
  return related.has(to)?link(to)+' · '+link(...related.get(to)):link(to)
 }
 function cards(){
  const words=plain(query).trim().split(/\s+/)
  let count=0
  const items=gallery.map(content).map(([c,id,name,note,url],i)=>{
   if((category!=='Todo'&&category!==c)||!words.every(w=>searchIndex[i].includes(w)))return ''
   count++
   return `<section><button class="galleryShot" data-gallery="${i}" aria-label="${inEnglish()?'Enlarge':'Ampliar'} ${esc(name)}">${photo(id,name)}</button>
    <div><h3>${esc(name)}</h3><p>${esc(note)}</p>${launch(url)}</div></section>`
  }).join('')
  return {count,items:items||'<div class="galleryEmpty"><h3>No hay demos con estos filtros</h3><p>Prueba otra palabra o busca en todas las categorías.</p><button class="btn muted" data-filter="Todo" data-reset="1">Ver todas las demos</button></div>'}
 }
 function draw(){
  const item=gallery[selected]&&content(gallery[selected])
  const {count,items}=item?{}:cards()
  host.innerHTML=`<div class="title">${icon('Images',18,'#ff934c')} Galería de Easy Twin <div class="grow"></div>${item?'<button data-gallery="-1">'+icon('ArrowLeft')+' Volver</button>':''}<button data-close aria-label="Cerrar galería">${icon('X')}</button></div>`+
   (item?`<div class="galleryDetail">${photo(item[1],item[2])}<div><h3>${esc(item[2])}</h3><p>${esc(item[3])}</p>${launch(item[4])}</div></div>`:
    `<div class="galleryTabs">${categories.map(c=>`<button aria-pressed="${category===c}" data-filter="${c}">${c}</button>`).join('')}</div>
    <div class="gallerySearch"><input type="search" aria-label="Buscar demos" placeholder="Buscar demos por nombre o tema…" maxlength="90" value="${esc(query)}"><output aria-live="polite">${count} de ${gallery.length}</output></div>
    <div class="galleryList">${items}</div>`)
  const list=host.querySelector?.('.galleryList')
  if(list)list.scrollTop=scroll
 }
 host.oninput=e=>{
  if(e.target.type!=='search')return
  query=e.target.value
  const list=host.querySelector('.galleryList'),{count,items}=cards()
  list.innerHTML=items;list.scrollTop=scroll=0
  host.querySelector('output').textContent=count+' de '+gallery.length
 }
 host.onclick=e=>{
  const b=e.target.closest('button,a[data-soft],a[data-panda]')
  if(!b)return
  if(b.dataset.soft||b.dataset.panda){
   const open=b.dataset.soft?openSoft:openPanda
   if(!open||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
   e.preventDefault();host.close()
   return open(b.dataset.soft||b.dataset.panda,b.dataset.effector)
  }
  if(b.hasAttribute('data-close'))return host.close()
  if(b.dataset.reset)query=''
  if(b.dataset.filter){category=b.dataset.filter;scroll=0}
  if(b.dataset.gallery!=null){
   if(selected<0)scroll=host.querySelector?.('.galleryList')?.scrollTop||0
   selected=Number(b.dataset.gallery)
  }
  draw()
 }
 globalThis.document?.addEventListener?.('easy-twin-language',()=>{if(host.open)draw()})
 return (filter='Todo')=>{
  selected=-1;category=categories.includes(filter)?filter:'Todo';query='';scroll=0
  draw();if(!host.open)host.showModal()
 }
}
