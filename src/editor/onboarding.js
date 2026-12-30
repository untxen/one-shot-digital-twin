import {englishGuide} from './english.js'
// Deliberately passive. The guide points at the editor without opening any of its tools.
const storageKey='axis.quickGuide.v1'
let dismissed=false

export function firstVisit(){
 if(dismissed)return false
 try{return localStorage.getItem(storageKey)===null}catch{return true}
}

const factory=['#tour','header [data-act="factory"]','#nav [data-act="Archivo"]']
const walk=['#walkButton',...factory]
const help=['#nav [data-act="Ayuda"]','#nav [data-act="compact"]']
export const guideSteps=[
 {
  title:'Explora Easy Twin',category:'Guía rápida',image:'cables',
  text:'Recorre la fábrica <strong>Nova Cola</strong> y descubre cómo crear tu propio gemelo digital. Te señalaremos cada herramienta en el editor.'
 },
 {
  title:'Elige una estación',category:'Demos de fábrica',icon:'Factory',targets:factory,
  photos:[['agua-refraccion','Agua'],['fresado','CNC'],['impacto','Impacto']],
  text:'Prueba <strong>Agua</strong>, <strong>CNC</strong> o <strong>Impacto</strong> en la barra inferior. Pulsa <strong>Palés</strong> para seguir la salida de una carga o <strong>Visita</strong> para recorrer la línea con la cámara.'
 },
 {
  title:'Controla la reproducción',category:'Línea de tiempo',icon:'Play',image:'rodillos',
  targets:['#timeline','#catalog .title','#openFlow','[data-act="expand"]'],
  text:'Pulsa <kbd>Espacio</kbd> para reproducir o pausar. En <strong>fps</strong> cambia el ritmo de 0,45× a 1×. Arrastra el cabezal para revisar un instante. Selecciona un objeto y pulsa <kbd>I</kbd> para añadir una clave.'
 },
 {
  title:'Abre una escena OpenUSD',category:'Archivo',icon:'FolderOpen',image:'capas',
  targets:['header [data-act="open"]','#nav [data-act="Archivo"]'],
  text:'Arrastra un <strong>USD, USDA, USDC o USDZ</strong> al visor. Usa <strong>Archivo → Abrir carpeta</strong> para incluir texturas y capas. En el árbol de la escena, selecciona una pieza para ver sus propiedades.'
 },
 {
  title:'Sigue un circuito en 3D',category:'Cableado eléctrico · EPLAN',icon:'Cable',image:'eplan',
  targets:['#nav [data-act="Archivo"]','#nav [data-act="compact"]'],
  text:'En <strong>Archivo → Cableado eléctrico</strong>, importa una lista de conexiones de EPLAN o pulsa <strong>Nova Cola</strong>. Elige <strong>Solo cables</strong> y busca <strong>W-FILL-01</strong> para seguir el circuito del panel de llenado.'
 },
 {
  title:'Edita en tres dimensiones',category:'Herramientas',icon:'Move3d',image:'mallas',
  targets:['#tools','#tools [data-act="translate"]','#left .tabs','#nav [data-act="Edición"]'],
  text:'Selecciona una pieza. Usa <kbd>W</kbd> para moverla, <kbd>E</kbd> para rotarla y <kbd>R</kbd> para cambiar su escala. En <strong>Añadir → Persona…</strong> puedes elegir un hombre o una mujer, la altura con casco y la animación.'
 },
 {
  title:'Automatiza un puesto',category:'Operarios',icon:'HardHat',
  photos:[['operario-calidad','Calidad'],['operario-cnc','CNC'],['operario-almacen','Almacén']],
  targets:['#station',...factory],
  text:'Las cuatro últimas cámaras siguen a los operarios de producción, calidad, CNC y almacén. Selecciona a uno y pulsa <strong>Tomar control manual</strong> en el inspector. Con <strong>Volver al puesto</strong> reanuda su tarea automática.'
 },
 {
  title:'Añade objetos al visor',category:'SimReady Central',icon:'Boxes',image:'catalogo',
  targets:['.catalogBtn','#catalog .title','#nav [data-act="compact"]'],
  text:'Abre el catálogo inferior y despliega el <strong>árbol de categorías</strong> o busca por nombre. Arrastra una miniatura hasta su posición en la escena. La descarga de modelos requiere conexión.'
 },
 {
  title:'Explora el alcance del brazo',category:'Física y cinemática',icon:'Bot',image:'alcance',
  targets:['#inspector [data-act="reachToggle"]','#inspector','#nav [data-act="Vista"]','.sim [data-act="simulate"]','#nav [data-act="compact"]'],
  text:'Selecciona el brazo y activa <strong>Alcance del robot → Mostrar cúpula</strong> en el inspector. Compara radios en <strong>Vista → Alcance de robots</strong>. En <strong>Simular</strong>, arrastra el objetivo para probar la cinemática inversa.'
 },
 {
  title:'Análisis de seguridad',category:'Revisión de la escena · Alt + S',icon:'ShieldCheck',
  photos:[['seguridad','Análisis'],['seguridad-3d','Zona roja']],
  targets:['#openSafety','header [data-act="safety"]','#nav [data-act="Física"]','#nav [data-act="compact"]'],
  text:'Elige <strong>Sin IA</strong> (por defecto) o <strong>Con IA · Copilot</strong>. Pulsa <strong>Analizar</strong> para uno o los 9 perfiles. Se aplican reglas y, con IA, se pide a Codex o Claude Code del PC que revise el texto. <strong>Ver en escena</strong> enfoca la zona roja. El informe <strong>no certifica la seguridad</strong>.'
 },
 {
  title:'Ilumina la nave',category:'Iluminación',icon:'Sun',image:'luces',
  targets:['#right [data-act="lighting"]','#nav [data-act="Vista"]','#nav [data-act="compact"]'],
  text:'Pulsa <kbd>L</kbd> y prueba el ambiente <strong>Nave</strong>. Ajusta la intensidad y el color de las luces de escena. Para ver el resultado con trazado de rayos, en <strong>Renderizar</strong> puedes elegir la CPU.'
 },
 {
  title:'Relaciona señales y objetos',category:'Señales',icon:'Cable',image:'senales',
  targets:['#openSignals'],
  text:'Vincula una variable a un eje de la escena. Prueba el banco de señales o conecta con OPC UA, MQTT o Modbus TCP. El perfil <strong>Modelo remoto</strong> permite leer el estado de otra simulación.'
 },
 {
  title:'Modela un proceso',category:'Modelos FMI',icon:'ChartSpline',image:'bloques-fmi',
  targets:['#openModels'],
  text:'En <strong>Modelos FMI → Bloques</strong>, elige <strong>Filtros en paralelo</strong>. Conecta una salida con una entrada y pulsa <strong>Probar</strong>. Puedes ver las ecuaciones, enlazar señales 3D y exportar una FMU.'
 },
 {
  title:'Programa una secuencia',category:'Flujos',icon:'Workflow',
  photos:[['workflow','Bloques'],['flujo-persona','Operaria']],
  targets:['#openFlow'],
  text:'Conecta bloques con flechas o escribe lógica en <strong>texto estructurado (ST)</strong>. Abre <strong>Flujos → Operaria</strong> y pulsa <strong>Ejecutar</strong> para seguir a Ana por la pasarela. Con el lápiz puedes cambiar cada paso.'
 },
 {
  title:'Pide cambios a Copilot',category:'Copilot',icon:'Sparkles',image:'vision',
  targets:['#openPilot'],
  text:'En local, elige <strong>Codex</strong> o <strong>Claude Code</strong>. Prueba «Añade una luz sobre el robot». Copilot usa <strong>MCP</strong> para editar la escena. Desmarca <strong>Enviar vista 3D</strong> para omitir la captura.'
 },
 {
  title:'Camina entre las máquinas',category:'Primera persona',icon:'Footprints',image:'paseo',
  targets:walk,
  text:'En <strong>Caminar</strong>, haz clic para mirar y avanza con <kbd>WASD</kbd>. Otro clic o <kbd>Tab</kbd> libera el cursor. Pulsa <kbd>V</kbd> en local y activa <strong>Conversación continua</strong> para hablar con Copilot. <kbd>Mayús + V</kbd> detiene el micro.'
 },
 {
  title:'Invita a otra persona',category:'Visita para dos',icon:'Users',image:'visita',
  targets:['#shareVisit',...walk],
  text:'Pulsa <strong>Compartir</strong> junto a Caminar. En Compartir visita, elige <strong>Crear visita</strong> y luego <strong>Copiar invitación</strong>. Envía el enlace en privado. Elegid avatar y usad <kbd>T</kbd> para chatear o activad la voz 3D.'
 },
 {
  title:'Explora las demos',category:'Galería de demos',icon:'Images',targets:['#openDemos','header [data-act="gallery"]',...help],
  photos:[['agibot','Robótica'],['palets','Palés'],['sopladora','PET']],
  text:'Pulsa <strong>Demos</strong> o <strong>Ayuda → Galería de demos</strong>. Busca «safety» para encontrar la revisión y las cúpulas. <strong>Abrir demo</strong> abre otra pestaña. Repite el recorrido desde <strong>Ayuda → Guía rápida</strong>.'
 }
]

const clamp=(x,low,high)=>Math.max(low,Math.min(x,high))
// All measurements are in viewport pixels. The selected rectangle stays clear
// even when the card needs to scroll on a small landscape screen.
export function placeGuide(width,height,target,welcome=false){
 const margin=width<600||height<480?10:20, gap=16
 const maxWidth=width-2*margin,maxHeight=height-2*margin
 const wide=welcome&&width>=680
 const w=Math.min(welcome?(wide?730:404):398,maxWidth)
 const h=Math.min(welcome?(wide?416:530):395,maxHeight)
 const center={x:(width-w)/2,y:(height-h)/2,w,h,side:''}
 if(!target)return center
 const {x,y,w:tw,h:th}=target,midX=x+tw/2,midY=y+th/2
 const dx=clamp(midX-w/2,margin,width-margin-w),dy=clamp(midY-h/2,margin,height-margin-h)
 const below=height-margin-y-th-gap,above=y-margin-gap,left=x-margin-gap,right=width-margin-x-tw-gap
 const up=above>below,verticalH=Math.min(h,Math.max(above,below))
 const west=left>right,horizontalW=Math.min(w,Math.max(left,right))
 const vertical={x:dx,y:up?y-gap-verticalH:y+th+gap,w,h:verticalH,side:up?'top':'bottom'}
 const horizontal={x:west?x-gap-horizontalW:x+tw+gap,y:dy,w:horizontalW,h,side:west?'left':'right'}
 if(horizontalW>=Math.min(w,320)&&(th>tw||verticalH<h))return horizontal
 if(verticalH>=Math.min(h,200))return vertical
 if(horizontalW>=245)return horizontal
 if(verticalH>=112)return vertical
 return center
}

function visibleAnchor(selectors,width,height){
 for(const selector of selectors||[]){
  const element=document.querySelector(selector)
  if(!element)continue
  let {left,right,top,bottom}=element.getBoundingClientRect()
  if(right<=left||bottom<=top||getComputedStyle(element).visibility==='hidden')continue
  // The factory toolbar scrolls horizontally on narrow screens.
  for(let parent=element.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
   const style=getComputedStyle(parent)
   if(style.overflowX==='visible'&&style.overflowY==='visible')continue
   const r=parent.getBoundingClientRect()
   if(style.overflowX!=='visible'){left=Math.max(left,r.left);right=Math.min(right,r.right)}
   if(style.overflowY!=='visible'){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom)}
  }
  if(Math.min(width,right)-Math.max(0,left)<8||Math.min(height,bottom)-Math.max(0,top)<8)continue
  const x=Math.max(2,left-4),y=Math.max(2,top-4)
  const rect={x,y,w:Math.min(width-2,right+4)-x,h:Math.min(height-2,bottom+4)-y,element}
  if(placeGuide(width,height,rect).side)return rect
 }
}

function position(el,{x,y,w,h}){
 Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
}

export function onboarding({icon}){
 const dialog=document.createElement('dialog')
 dialog.id='onboarding'
 dialog.setAttribute('aria-labelledby','guideTitle')
 dialog.setAttribute('aria-describedby','guideDescription')
 dialog.innerHTML=`
  <div class="guideSpot" aria-hidden="true" hidden></div>
  <div class="guideCard">
   <div class="guidePhoto" aria-hidden="true"></div>
   <div class="guideActions">
    <label class="guideStep">
     <span></span>${icon('ChevronDown',14)}
     <select aria-label="Ir al paso">${guideSteps.map(({title},i)=>`<option value="${i}">${i+1}. ${title}</option>`).join('')}</select>
    </label>
    <button class="guideClose" aria-label="Cerrar la guía" title="Cerrar (Esc)">${icon('X',17)}</button>
   </div>
   <div class="guideMeter" aria-hidden="true"><div></div></div>
   <div class="guideBody" tabindex="0" aria-live="polite" aria-atomic="true">
    <div class="guideCategory"></div>
    <h2 id="guideTitle"></h2>
    <p id="guideDescription"></p>
   </div>
   <div class="guideControls">
    <button class="guideSkip"></button>
    <button class="guidePrev" title="Anterior (←)">${icon('ArrowLeft',15)}Anterior</button>
    <button class="guideNext" autofocus></button>
   </div>
   <div class="guideKeys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> Cambiar de paso <kbd>Esc</kbd> Omitir</div>
  </div>
  <div class="guideArrow" aria-hidden="true" hidden></div>`
 document.body.append(dialog)
 const find=selector=>dialog.querySelector(selector)
 const card=find('.guideCard'),spot=find('.guideSpot'),arrow=find('.guideArrow')
 const prev=find('.guidePrev'),next=find('.guideNext'),skip=find('.guideSkip'),jump=find('select')
 let index=0,frame=0,watched
 const observer=new ResizeObserver(schedule)
 function schedule(){
  if(!frame&&dialog.open)frame=requestAnimationFrame(()=>{frame=0;layout()})
 }
 function layout(){
  if(!dialog.open)return
  const width=dialog.clientWidth,height=dialog.clientHeight
  const target=visibleAnchor(guideSteps[index].targets,width,height)
  if(watched!==target?.element){
   if(watched)observer.unobserve(watched)
   watched=target?.element
   if(watched)observer.observe(watched)
  }
  const box=placeGuide(width,height,target,index===0)
  position(card,box)
  card.classList.toggle('guideSlim',box.h<348)
  card.classList.toggle('guideTiny',box.h<264)
  card.classList.toggle('guideFlat',box.h<191)
  card.classList.toggle('guideNarrow',box.w<348)
  spot.hidden=arrow.hidden=!box.side
  dialog.classList.toggle('guideCentered',!box.side)
  if(!box.side)return
  position(spot,target)
  const vertical=box.side==='bottom'||box.side==='top'
  const x=vertical?clamp(target.x+target.w/2,box.x+22,box.x+box.w-22):box.x+(box.side==='left'?box.w:0)
  const y=vertical?box.y+(box.side==='top'?box.h:0):clamp(target.y+target.h/2,box.y+22,box.y+box.h-22)
  arrow.style.left=x+'px';arrow.style.top=y+'px'
 }
 function show(i){
  index=clamp(i,0,guideSteps.length-1)
  const step=guideSteps[index],welcome=index===0,last=index===guideSteps.length-1
  const photos=step.photos||[[step.image]]
  card.classList.toggle('guideWelcome',welcome)
  card.classList.toggle('guideSafety',step.targets?.[0]==='#openSafety')
  find('.guidePhoto').innerHTML=photos.map(([id,label])=>`<div><img src="./gallery-${id}.jpg" alt="" draggable="false">${label?`<span>${label}</span>`:''}</div>`).join('')+
   (welcome?'<div class="guideCaption">NOVA COLA <span>Línea de embotellado</span></div>':'')
  const count=`${index+1} / ${guideSteps.length}`
  find('.guideStep span').textContent='Paso '+count
  find('.guideStep').setAttribute('data-count',count)
  jump.setAttribute('aria-label','Ir al paso. Paso actual '+count)
  jump.value=String(index)
  find('.guideMeter div').style.width=100*(index+1)/guideSteps.length+'%'
  find('.guideCategory').innerHTML=(welcome?'<img src="./axis.svg" alt="" width="24" height="24">':icon(step.icon,17))+step.category
  find('#guideTitle').textContent=step.title
  find('#guideDescription').innerHTML=document.documentElement?.lang==='en'?englishGuide[index]:step.text
  find('.guideBody').scrollTop=0
  if(welcome&&document.activeElement===prev)next.focus({preventScroll:true})
  prev.hidden=welcome
  skip.textContent=welcome?'Ir al editor':'Omitir'
  next.innerHTML=(welcome?'Empezar':last?'Finalizar':'Siguiente')+icon(last?'Check':'ArrowRight',16)
  next.title=last?'Finalizar':'Siguiente (→)'
  layout()
 }
 function dismiss(done=false){
  if(!dialog.open)return
  dismissed=true
  try{localStorage.setItem(storageKey,done?'done':'skip')}catch{/* Storage may be disabled. */}
  observer.disconnect();watched=undefined
  cancelAnimationFrame(frame);frame=0
  window.removeEventListener('resize',schedule)
  window.visualViewport?.removeEventListener('resize',schedule)
  dialog.close()
 }
 skip.onclick=find('.guideClose').onclick=()=>dismiss()
 document.addEventListener?.('easy-twin-language',()=>{if(dialog.open)show(index)})
 prev.onclick=()=>show(index-1)
 next.onclick=()=>index===guideSteps.length-1?dismiss(true):show(index+1)
 jump.onchange=()=>show(Number(jump.value))
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();dismiss();return}
  if(e.target===jump||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault()
   if(!e.repeat)show(index+(e.key==='ArrowRight'?1:-1))
  }
 })
 for(const type of ['dragenter','dragover','drop'])dialog.addEventListener(type,e=>{e.preventDefault();e.stopPropagation()})
 return function openGuide(topic){
  if(dialog.open)return
  show(topic==='safety'?guideSteps.findIndex(step=>step.targets?.[0]==='#openSafety'):0)
  dialog.showModal()
  observer.observe(dialog)
  window.addEventListener('resize',schedule)
  window.visualViewport?.addEventListener('resize',schedule)
  layout()
 }
}
