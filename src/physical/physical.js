import {Flow} from '../automation/flows/flow-engine.js'
import {showMarkdown} from '../copilot/markdown.js'
import {interpolate} from '../copilot/commands.js'
import {makeCell,lensAngle} from './cell.js'
import {ask,markPhoto,validateSelection,mm} from './perception.js'
import {graph,checkSequence,info} from './workflow.js'
import {mode,shapes,mixed,examples,promptLimit,staticSite,defaultEngine,supportsEngine} from './mode.js'
import {webCodex,linkVision,unlinkVision,visionLinked,webVision,connectorGuide} from '../copilot/web-codex.js'
import {en,t} from './language.js'
import {settings,refreshProfiles,needsProfile,disclosure} from './providers.js'
import {nameOf,initLocale,helpEnglish,lensEnglish} from './locale-ui.js'
import {$,icon,toast,dialog,close,download,restoreFlow,mountEditor,key} from './ui.js'

let cell,list=restoreFlow(),flow=null,manual=null,running=false,marks=[],pause=false
let selected=null,photos=[],lens=lensAngle,resetAfter=false
const locked=()=>!cell||!!flow||!!manual
const draw=mountEditor({read:()=>list,write,locked})
const pilot=()=>list.find(n=>n.command==='copilot.vision')?.params
initLocale()
if(staticSite){
 for(const option of [...$('#engine').options])if(!supportsEngine(option.value))option.remove()
 $('#config').title=t('Cómo usar modelos de IA','How to use AI models')
}
$('#prompt').maxLength=promptLimit
$('#'+mode).setAttribute('aria-current','page')
document.title=$('#'+mode).textContent+' · Physical AI · Easy Twin'
for(const [label,prompt] of examples){
 const button=document.createElement('button')
 button.textContent=label;button.title=prompt;button.dataset.edit=''
 button.onclick=()=>{$('#prompt').value=prompt;editPrompt()}
 $('#examples').append(button)
}
const status=(text,cls='')=>{const el=$('#status');el.textContent=text;el.className=cls}
const linkButton=$('#linkCodex'),linkInfo=$('#linkInfo')
function linkState(){
 if(!webCodex)return
 linkButton.hidden=false
 linkButton.classList.toggle('connected',visionLinked())
 linkButton.textContent=visionLinked()?t('Desconectar Codex','Disconnect Codex'):t('Conectar mi Codex','Connect my Codex')
}
async function connectFromWeb(choose=false){
 if(locked())return false
 const ac=manual=new AbortController()
 controls()
 linkInfo.hidden=false
 linkInfo.textContent=t('Permite abrir Easy Twin y confirma la conexión en Windows.','Allow Easy Twin to open and confirm the connection in Windows.')
 try{
  await linkVision(ac.signal)
  if(choose){
   $('#engine').value='codex'
   editPrompt()
  }
  linkInfo.hidden=true
  status(t('Codex conectado','Codex connected'),'good')
  return true
 }catch(e){
  linkInfo.textContent=e.message+' '
  const guide=document.createElement('a')
  guide.href=connectorGuide;guide.rel='noopener';guide.target='_blank'
  guide.textContent=t('Instalación y ayuda ↗','Setup and help ↗')
  linkInfo.append(guide)
  return false
 }finally{manual=null;controls()}
}
if(webCodex){
 linkButton.onclick=()=>{
  if(!visionLinked())return connectFromWeb(true)
  unlinkVision()
  linkInfo.hidden=true
  $('#engine').value='local'
  editPrompt();linkState()
 }
 addEventListener('pagehide',unlinkVision)
 addEventListener('pageshow',linkState)
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(graph(list)))}catch{}
}
function write(nodes){
 list=nodes;marks=[];save()
 $('#prompt').value=pilot()?.prompt??t('¿Qué estás viendo?','What do you see?')
 $('#engine').value=pilot()?.engine??defaultEngine
 const pilots=list.filter(n=>n.command==='copilot.vision')
 $('#promptLabel').textContent=pilots.length>1?t('Prompt del primer nodo Copilot','First Copilot node prompt'):pilot()?t('Prompt del nodo','Node prompt'):t('Pregunta manual','Manual question')
 engineInfo();draw();status(t('Preparado','Ready'))
}
function engineInfo(){
 const engine=$('#engine').value
 $('#privacy').textContent=engine!=='local'?disclosure(engine,pilot()?.model):t('Análisis de píxeles sin IA. Filtra por ','Offline pixel analysis. Filter by ')+(mixed?t('color, forma','color, shape'):shapes?t('forma','shape'):'color')+t(' o posición.',' or position.')
}
function editPrompt(){
 if(pilot()){
  pilot().prompt=$('#prompt').value
  pilot().engine=$('#engine').value
  marks=[];save();draw()
 }
 engineInfo();status(t('Preparado','Ready'))
}
function configure(){
 if(webCodex){
  const help='<p>'+t('Conecta tu sesión de Codex en Windows para analizar la foto numerada y el prompt. La visión local funciona sin IA. Para NVIDIA u otros servidores usa la aplicación local.','Connect your Windows Codex session to analyze the numbered photo and prompt. Local vision works without AI. For NVIDIA and other servers, use the local app.')+'</p>'+
   '<a href="'+connectorGuide+'" target="_blank" rel="noopener">'+t('Instalación y ayuda ↗','Setup and help ↗')+'</a>'
  const root=dialog(t('Codex en este equipo','Codex on this PC'),help+'<button id="webAction" class="wide primary">'+(visionLinked()?t('Consultar modelos','List models'):t('Conectar mi Codex','Connect my Codex'))+'</button>')
  const button=root.querySelector('#webAction')
  button.onclick=async()=>{
   if(!visionLinked()){close();return connectFromWeb(true)}
   const ac=new AbortController()
   $('#modal').addEventListener('close',()=>ac.abort(),{once:true})
   button.disabled=true;button.textContent=t('Consultando…','Loading…')
   try{
    const {models}=await webVision('models',{language:en?'en':'es'},ac.signal)
    if(ac.signal.aborted)return
    const select=document.createElement('select')
    select.setAttribute('aria-label',t('Modelo','Model'))
    select.add(new Option(t('Automático','Automatic'),''))
    for(const id of models)select.add(new Option(id,id))
    select.value=pilot()?.model||''
    button.before(select);button.disabled=false;button.textContent=t('Usar modelo','Use model')
    button.onclick=()=>{
     if(pilot())pilot().model=select.value
     $('#engine').value='codex';editPrompt();close()
    }
   }catch(e){if(!ac.signal.aborted){close();linkState();toast(e.message,true)}}
  }
  return
 }
 if(staticSite)return dialog(t('Modelos de IA','AI models'),'<p>'+t(
  'Esta web usa visión local sin IA. Para enviar fotos a Codex, NVIDIA Cosmos u otro modelo, descarga el proyecto, descomprime el ZIP y abre “Iniciar Physical AI.cmd”.',
  'This site uses local vision without AI. To send photos to Codex, NVIDIA Cosmos or another model, download the project, extract the ZIP and open “Iniciar Physical AI.cmd”.')+
  '</p><a href="https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip" rel="noopener" target="_blank">'+t('Descargar Easy Twin','Download Easy Twin')+' ↗</a>')
 settings($('#engine').value,pilot()?.model,(engine,model)=>{
  $('#engine').value=engine
  if(pilot())pilot().model=model
  editPrompt()
 })
}
$('#config').onclick=configure
$('#engine').onchange=()=>{
 const engine=$('#engine').value
 if(pilot())pilot().model=''
 editPrompt()
 if(needsProfile(engine))configure()
}
if(!staticSite)refreshProfiles().then(engineInfo).catch(()=>{})
$('#prompt').oninput=editPrompt
function controls(){
 linkState()
 for(const b of document.querySelectorAll('[data-edit]'))b.disabled=locked()
 $('#step').disabled=!cell||!!manual||running
 $('#stop').disabled=!flow&&!manual
 $('#run').disabled=!cell||!!manual||pause
 $('#run').innerHTML=running?icon('Pause')+(pause?t('Pausando…','Pausing…'):t('Pausar','Pause')):icon('Play')+(flow?t('Continuar','Resume'):t('Ejecutar flujo','Run workflow'))
 $('#count').textContent=t('Bandeja ','Tray ')+(cell?.count??0)+'/3'
 $('#photos').disabled=locked()||!photos.length
 $('#save').disabled=!selected
 $('#num').textContent=String(photos.length)
 $('#analyze span').textContent=selected?t('Analizar foto ','Analyze photo ')+selected.id:t('Capturar y analizar','Capture and analyze')
 draw(marks)
}
function response(p){
 const box=$('#answer')
 box.replaceChildren()
 const r=p?.analysis
 box.hidden=!r
 if(!r){$('.copilot').scrollTop=0;return}
 const tag=document.createElement('b')
 tag.textContent=t('Foto ','Photo ')+p.id+' · '+r.model
 const message=document.createElement('div')
 showMarkdown(message,r.answer)
 box.append(tag,message)
 const resultList=document.createElement('div')
 resultList.className='results'
 for(const v of r.found){
  const line=document.createElement('div')
  line.className='coord'
  const color=shapes?'#37dbc5':{azul:'#498bff',verde:'#38db94',roja:'#fc635f',amarilla:'#ffd35a'}[v.color]
  line.innerHTML='<i class="swatch" style="--swatch:'+color+'"></i>#'+v.id+' '+nameOf(v.form||v.color)+(mixed?' · '+Math.round(v.yaw*180/Math.PI)+'°':'')+'<span>X '+mm(v.x)+' · Y '+mm(v.y)+' · Z '+mm(v.z)+' mm</span>'
  resultList.append(line)
 }
 box.append(resultList)
}
function selectPhoto(p){
 selected=p
 const im=$('#frame')
 im.hidden=!p
 if(p)im.src=p.annotated||p.labeled
 $('#live').innerHTML=p?icon('Video')+t('Volver al directo','Live feed'):t('<span class="dot"></span>EN VIVO','<span class="dot"></span>LIVE')
 $('#stamp').textContent=p?t('FOTO ','PHOTO ')+String(p.id).padStart(2,'0')+' · '+p.time.toLocaleTimeString(t('es-ES','en-GB')):'D405   640 × 480'
 response(p);controls()
}
async function shoot(signal){
 const p=await cell.photo()
 signal.throwIfAborted()
 photos.unshift(p)
 if(photos.length>20)photos.pop()
 selectPhoto(p)
 return p
}
async function analyze(photo,prompt,engine,signal,model){
 if(needsProfile(engine))throw Error(t('Configura el servidor desde los ajustes de Copilot.','Set up the server in Copilot settings.'))
 if(!photo)throw Error(t('No hay una fotografía disponible.','There is no photo available.'))
 photo.analysis=null;photo.annotated=null
 selectPhoto(photo)
 $('#answer').hidden=false
 $('#answer').textContent=engine==='local'?t('Analizando píxeles…','Analyzing pixels…'):t('Copilot está examinando la foto…','Copilot is examining the photo…')
 try{
  const result=await ask(photo,prompt,engine,signal,model)
  signal.throwIfAborted()
  const found=validateSelection(photo,result,prompt)
  photo.analysis={...result,found}
  photo.annotated=markPhoto(photo.raw,photo.items,result.ids).toDataURL('image/jpeg',.92)
  selectPhoto(photo)
  if(innerWidth>900)$('.copilot').scrollTo({top:Math.max(0,$('.copilot').scrollHeight-$('.copilot').clientHeight),behavior:'smooth'})
  return {answer:result.answer,targets:found,revision:photo.revision,photo:photo.id}
 }catch(e){
  response(null)
  if(!signal.aborted&&engine!=='local'){
   $('#answer').hidden=false
   $('#answer').textContent=t('Error de visión. ','Vision error. ')+e.message+t(' Puedes elegir Visión local para probar sin IA.',' Choose Local vision to try it without AI.')
  }
  throw e
 }
}
async function execute(command,p,signal){
 switch(command){
  case 'robot.ik':return cell.move(p.position,p.seconds,signal)
  case 'camera.capture':{
   const shot=await shoot(signal)
   return {handle:'foto-'+shot.id}
  }
  case 'copilot.vision':return analyze(photos.find(f=>'foto-'+f.id===p.photo),p.prompt,p.engine,signal,p.model)
  case 'motion.plan':{
   const target=p.selection.targets[p.item-1]
   if(!target)throw Error(t('No hay un resultado ','There is no result ')+p.item+t(' para coger. Revisa la respuesta de Copilot.',' to pick. Check the Copilot response.'))
   const plan=cell.plan(target,p.approach,p.selection.revision)
   const {x,y,z}=target
   $('#route').textContent=t('Objetivo ','Target ')+'#'+target.id+'   ·   X '+mm(x)+'   Y '+mm(y)+'   Z '+mm(z)+' mm   ·   '+t('Giro ','Yaw ')+Math.round(plan.yaw*180/Math.PI)+'°'
   $('#route').hidden=false
   await interpolate(.85/cell.speed,()=>{},signal)
   return plan
  }
  case 'gripper.pick':{
   await cell.pick(p.plan,p.height,signal)
   $('#route').hidden=true
   return {id:p.plan.target.id,height:p.height}
  }
  case 'gripper.place':return cell.place(p.slot,signal)
  case 'flow.wait':return interpolate(p.seconds,()=>{},signal)
  default:throw Error(t('Acción no admitida en la celda.','Unsupported workcell action.'))
 }
}
function clearPlan(){cell?.clearPlan();$('#route').hidden=true}
function handleError(e,cancelled){
 clearPlan()
 const reason=cancelled?t('Ejecución detenida','Execution stopped'):e.message
 if(cell?.held)toast(reason+t('. Reinicia la celda para liberar la pinza.','. Reset the workcell to release the gripper.'),true)
 else toast(reason,!cancelled)
 status(cancelled?t('Detenido','Stopped'):t('Revisar flujo','Check workflow'),cancelled?'':'bad')
}
async function run(single=false){
 if(!cell||manual)return
 if(running){pause=true;controls();status(t('Pausa al finalizar el nodo','Pausing after this node'));return}
 let index
 try{
  if(!flow){
   if(cell.held)throw Error(t('La pinza sostiene una pieza','The gripper is holding a part'))
   clearPlan();checkSequence(list)
   if(webCodex&&!visionLinked()&&list.some(n=>n.command==='copilot.vision'&&n.params.engine==='codex')&&!await connectFromWeb())return
   if(list.some(n=>n.command==='copilot.vision'&&needsProfile(n.params.engine)))
    throw Error(t('Configura el servidor desde los ajustes de Copilot.','Set up the server in Copilot settings.'))
   const slots=list.filter(n=>n.command==='gripper.place')
   cell.checkSlots(slots.map(n=>n.params.slot))
   flow=new Flow(graph(list),execute)
   marks=[]
   selectPhoto(null)
  }
  running=true;pause=false
  do{
   index=flow.graph.nodes.findIndex(n=>n.id===flow.id)
   const n=flow.graph.nodes[index]
   marks[index]='active'
   status((index+1)+'/'+list.length+' · '+info(n.command)[0])
   controls()
   await flow.step()
   marks[index]='done'
   if(!flow.id){
    flow=null
    status(t('Completado','Completed'),'good')
    toast(cell.held?t('Pieza elevada','Part lifted'):n.command==='gripper.place'?t('Pieza depositada en la bandeja','Part placed on the tray'):t('Flujo completado','Workflow completed'))
    break
   }
   if(single||pause){
    status(t('En pausa · ','Paused · ')+(index+1)+'/'+list.length);break
   }
  }while(flow)
 }catch(e){
  const cancelled=!!flow?.abort.signal.aborted
  if(index!==undefined)marks[index]=cancelled?'':'fail'
  flow=null;handleError(e,cancelled)
 }finally{
  running=false;pause=false
  if(resetAfter)reset()
  controls()
 }
}
async function byHand(analyzeIt){
 if(locked())return
 if(analyzeIt&&webCodex&&$('#engine').value==='codex'&&!visionLinked()&&!await connectFromWeb())return
 manual=new AbortController();controls()
 try{
  const {signal}=manual
  const p=analyzeIt&&selected?selected:await shoot(signal)
  if(analyzeIt){
   status(t('Analizando foto…','Analyzing photo…'))
   await analyze(p,$('#prompt').value,$('#engine').value,signal,pilot()?.model)
  }
  status(t('Foto ','Photo ')+p.id+(analyzeIt?t(' analizada',' analyzed'):t(' guardada',' saved')),'good')
 }catch(e){handleError(e,manual.signal.aborted)}
 finally{manual=null;if(resetAfter)reset();controls()}
}
function stop(){
 clearPlan()
 manual?.abort();flow?.stop()
 if(!running&&!manual){flow=null;status(t('Detenido','Stopped'));controls()}
}
function reset(mix=false){
 if(!cell)return
 if(running||manual){resetAfter=true;stop();return}
 stop();resetAfter=false;marks=[]
 cell.reset(mix);selectPhoto(null);status(t('Preparado','Ready'))
 toast(mix?t('Piezas redistribuidas','Parts shuffled'):t('Celda reiniciada','Workcell reset'))
}
$('#run').onclick=()=>run()
$('#step').onclick=()=>run(true)
$('#stop').onclick=stop
$('#reset').onclick=()=>reset()
$('#shuffle').onclick=()=>reset(true)
$('#speed').onchange=e=>cell.speed=Number(e.target.value)
$('#shoot').onclick=()=>byHand(false)
$('#analyze').onclick=()=>byHand(true)
$('#live').onclick=()=>{
 if(!photos.length)return toast(t('Toma una foto para poder revisarla aquí.','Take a photo to view it here.'))
 if(!locked())selectPhoto(selected?null:photos[0])
 else if(selected){
  const direct=!$('#frame').hidden
  $('#frame').hidden=direct
  $('#live').innerHTML=direct?t('<span class="dot"></span>EN VIVO','<span class="dot"></span>LIVE'):icon('Video')+t('Volver al directo','Live feed')
  $('#stamp').textContent=direct?'D405   640 × 480':t('FOTO ','PHOTO ')+selected.id
 }
}
$('#save').onclick=()=>download(selected.image,'D405-'+selected.id+'.jpg')
$('#photos').onclick=()=>{
 const el=dialog(t('Fotos de la sesión','Session photos'),t('<p>Las últimas 20 fotos se conservan en esta pestaña hasta que la cierres o la recargues.</p><div class="gallery"></div>','<p>The last 20 photos are kept in this tab until it is closed or reloaded.</p><div class="gallery"></div>'),true)
 for(const p of photos){
  const b=document.createElement('button')
  b.innerHTML=t('<img alt="Foto ','<img alt="Photo ')+p.id+'" src="'+p.thumb+'">#'+p.id+' · '+p.time.toLocaleTimeString(t('es-ES','en-GB'))
  b.onclick=()=>{selectPhoto(p);close()}
  el.querySelector('.gallery').append(b)
 }
}
$('#zoom').onclick=()=>{
 const shot=$('#frame').hidden?null:selected
 const el=dialog(shot?t('Foto ','Photo ')+shot.id+' · D405':t('D405 · Fotograma actual','D405 · Current frame'),t('<img alt="Imagen de la cámara de muñeca"><div class="row dialogActions"></div>','<img alt="Wrist camera image"><div class="row dialogActions"></div>'),true)
 const img=el.querySelector('img')
 img.src=shot?(shot.annotated||shot.labeled):$('#feed').toDataURL()
 if(shot){
  const bar=el.querySelector('.row');bar.innerHTML=t('<button id="clean">Ver original</button><button id="jpg">Descargar JPG</button>','<button id="clean">View original</button><button id="jpg">Download JPG</button>')
  let raw=false
  $('#clean').onclick=()=>{raw=!raw;img.src=raw?shot.image:(shot.annotated||shot.labeled);$('#clean').textContent=raw?t('Ver etiquetas','Show labels'):t('Ver original','View original')}
  $('#jpg').onclick=()=>download(shot.image,'D405-'+shot.id+'.jpg')
  if(mixed){
   const b=document.createElement('button')
   b.textContent=t('Foto de la IA','AI input')
   b.onclick=()=>{img.src=shot.sheet;raw=false;$('#clean').textContent=t('Ver original','View original')}
   bar.append(b)
  }
 }
}
$('#angle').onchange=e=>cell.orient(e.target.value)
$('#home').onclick=()=>{cell.orient('general');$('#angle').value='general'}
$('#axes').onclick=e=>{const a=e.target.closest('g')?.dataset.axis;if(a)cell.view.orient(a)}
$('#cone').onclick=e=>{
 const b=e.currentTarget,show=b.getAttribute('aria-pressed')!=='true'
 b.setAttribute('aria-pressed',String(show));cell.cone(show)
}
$('#expand').onclick=()=>{
 const on=$('#viewport').classList.toggle('expanded')
 $('#expand').innerHTML=icon(on?'Minimize':'Maximize')
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#viewport').classList.contains('expanded'))$('#expand').click()})
$('#settings').onclick=()=>{
 dialog('RealSense D405 · RGB',en?lensEnglish(lensAngle):'<p>La cámara se mueve con la pinza. El objetivo simulado usa los parámetros ópticos de la D405 y genera fotos de 640 × 480 píxeles.</p><label for="fov">Campo de visión vertical</label><select id="fov"><option value="'+lensAngle+'">62,69° · Original</option><option value="50">50° · Detalle</option><option value="75">75° · Gran angular</option></select><p>Cambiar la lente solo afecta a las nuevas capturas. Las piezas cortadas por el borde quedan fuera de la selección.</p><button class="primary wide" id="applyFov">Aplicar y ver en directo</button>')
 $('#fov').value=String(lens)
 $('#applyFov').onclick=()=>{lens=Number($('#fov').value);cell.optics(lens);selectPhoto(null);close()}
}
$('#help').onclick=()=>dialog(t('Probar Physical AI','Try Physical AI'),en?helpEnglish:'<ol><li><strong>Ejecutar flujo</strong> mueve el Panda, toma una foto, pregunta a Copilot y recoge la pieza indicada. Usa <strong>Paso a paso</strong> para parar tras cada nodo.</li><li>Prueba «Localiza la pieza roja», «Elige una cruz» o «Dime dónde están los marcos azules» en la demo correspondiente. Pulsa <strong>Mezclar piezas</strong>. El objetivo se obtiene de una foto nueva en cada ejecución.</li><li>Pulsa un nodo para editarlo o arrástralo para reordenar. El icono de carpeta permite cambiar de ejemplo y guardar o cargar el flujo.</li><li>El modo <strong>Codex</strong> envía la foto etiquetada y el prompt a tu sesión de Codex. <strong>Visión local</strong> filtra colores o siluetas y posiciones sin IA. No se conectan equipos físicos.</li></ol><p>El TCP es el centro de la pinza. Las coordenadas se miden en milímetros respecto a la base del Panda. La simulación utiliza una altura de pieza conocida y sujeción cinemática.</p><a href="./index.html" target="_blank" rel="noopener">Abrir el editor Easy Twin de esta copia ↗</a>')
write(list);controls()
makeCell($('#viewport'),([x,y,z,opening,yaw])=>{
 $('#xyz').innerHTML='X <b>'+x+'</b>  Y <b>'+y+'</b>  Z <b>'+z+'</b> mm'+(mixed?'  '+t('Giro','Yaw')+' <b>'+yaw+'°</b>':'')
}).then(c=>{
 cell=c;$('#loading').hidden=true
 controls()
}).catch(e=>{console.error(e);$('#loading').textContent=t('Error al cargar la celda. ','Could not load the workcell. ')+e.message})
