import {showMarkdown} from '../../copilot/markdown.js'
import {translate} from '../../editor/language.js'
import {inspectStep} from '../../physical/step-details.js'

const tr=(es,en)=>document.documentElement.lang==='en'?en:es
const limit=(v,n)=>typeof v!=='string'?'':v.length<=n?v:v.slice(0,n)+'…'
const scalar=v=>typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&!/^data:/i.test(v)
const trim=v=>typeof v==='string'?limit(v,300):v
const photoBudget=12*1024*1024

// Keep a small, independent snapshot. Tool results may include nested scene
// objects, typed buffers or thousands of waypoints that should not be retained.
function preview(value){
 const rows=[]
 let checked=0
 function visit(key,v,depth){
  if(++checked>48||rows.length>=16)return
  if(scalar(v))rows.push([key,trim(v)])
  else if(Array.isArray(v)||ArrayBuffer.isView(v)){
   if(Array.isArray(v)&&v.length<=6&&v.every(scalar))rows.push([key,v.map(trim)])
   else if(v.length!=null)rows.push([key,'['+v.length+']'])
  }else if(v&&typeof v==='object'&&depth<2){
   for(const name in v){
    if(checked>=48||rows.length>=16)break
    if(!Object.hasOwn(v,name)||/^(image|base64|prompt|response|elapsedMs|model)$/i.test(name))continue
    visit((key?key+'.':'')+limit(name,48),v[name],depth+1)
   }
  }
 }
 visit('',value,0)
 return rows
}

// One entry per node (graphs contain at most 150). Repeated visits replace
// the previous snapshot, and older photos expire before metadata or text.
export function stepHistory(){
 const records=new Map()
 function record(node,value,step,ms,scan){
  const detail=inspectStep(value)
  const image=detail?.image,elapsed=detail?.elapsedMs??value?.elapsedMs??value?.ms
  const item={
   step,rows:preview(value),model:limit(detail?.model??value?.model,128),
   elapsed:Number.isFinite(elapsed)&&elapsed>=0?elapsed:ms,
   prompt:limit(detail?.prompt,4096),response:limit(detail?.response,16384),
   image:typeof image==='string'&&image.length<=photoBudget&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)?image:'',
   hasImage:!!image
  }
  if(node.command==='flow.st'&&scan){
   // Output names such as "ms", "model" and "prompt" are legal ST variables.
   // Preserve the actual return values separately from the workflow metadata.
   item.elapsed=ms;item.model=''
   item.rows=Object.entries(scan.outputs)
   item.scan={cycle:scan.cycle,timeMs:scan.timeMs,trace:scan.trace.slice(-64).map(({line,name,value})=>({line,name:limit(name,96),value}))}
  }
  if(detail?.attempts!=null&&value?.attempts==null&&Number.isFinite(detail.attempts))item.rows.push(['attempts',detail.attempts])
  records.delete(node.id)
  records.set(node.id,item)
  let room=photoBudget
  for(const entry of [...records.values()].reverse()){
   if(entry.image.length<=room)room-=entry.image.length
   else entry.image=''
  }
 }
 return {records,record}
}

const units={
 permanent:['Pliegue permanente','Permanent set','%'],settlement:['Acortamiento total','Total shortening','mm'],
 travel:['Desplazamiento','Travel','mm'],peakTravel:['Desplazamiento máximo','Peak travel','mm'],
 transmitted:['Fuerza transmitida','Transmitted force','N'],peakTransmitted:['Fuerza máx. transmitida','Peak transmitted force','N'],
 excitation:['Excitación','Excitation','N'],acceleration:['Aceleración','Acceleration','m/s²'],
 naturalHz:['Frecuencia natural','Natural frequency','Hz'],transmissibility:['Transmisibilidad','Transmissibility','%'],
 peakCompression:['Compresión máxima','Peak compression','%'],compression:['Compresión','Compression','%'],
 peakForce:['Fuerza máxima','Peak force','N'],force:['Fuerza','Force','N'],energy:['Energía inicial','Initial energy','J'],
 dissipated:['Energía disipada','Dissipated energy','J'],rebound:['Rebote','Rebound','m'],time:['Tiempo','Time','s'],
 speed:['Velocidad','Speed','m/s'],ramZ:['Altura del impactador','Impactor height','m']
}
const motion={
 robot:['Robot','Robot'],mode:['Interpolación','Interpolation'],points:['Puntos','Waypoints'],
 length:['Longitud','Length','m'],seconds:['Duración','Duration','s'],approachSeconds:['Aproximación','Approach time','s'],
 maxErrorMm:['Error TCP máx.','Max TCP error','mm'],maxAngleDeg:['Error angular máx.','Max angular error','°'],
 checks:['Comprobaciones','Checks'],collisions:['Colisiones','Collisions'],
 tcp:['TCP final XYZ','Final TCP XYZ','m'],orientation:['Orientación XYZW','Orientation XYZW']
}
const labels={
 robot:['Robot','Robot'],ids:['Piezas','Parts'],held:['En la pinza','Held'],slot:['Hueco','Slot'],
 attempts:['Intentos','Attempts'],steps:['Pasos','Steps'],found:['Detección','Detected'],pick:['Agarre XYZ','Pick XYZ'],
 yaw:['Giro','Yaw','°'],bbox:['Caja delimitadora','Bounding box'],deposited:['Depositada','Placed'],gpu:['GPU','GPU'],
 width:['Ancho','Width','px'],height:['Alto','Height','px'],camera:['Cámara','Camera'],frame:['Fotograma','Frame'],
 position:['Posición','Position'],simulating:['Simulando','Simulating'],projection:['Proyección','Projection']
}
function format(v){
 if(typeof v==='boolean')return v?tr('Sí','Yes'):'No'
 if(Array.isArray(v))return v.map(format).join(' · ')
 if(typeof v==='number')return v.toLocaleString(tr('es','en'),{maximumFractionDigits:4,useGrouping:false})
 return v
}

export function mountResults(panel,toggle,board,by,labelOf,icon,esc){
 const {records,record:save}=stepHistory()
 let current='',previous,next
 const title=n=>tr(labelOf(n),translate(labelOf(n)))
 const hint=n=>tr('Ver resultado','View result')+' · '+title(n)
 function refresh(){
  toggle.hidden=!records.size
  toggle.setAttribute('aria-expanded',String(!!current))
  toggle.title=tr('Resultados','Results')
  toggle.querySelector('span').textContent=toggle.title
  if(current){
   const ids=[...records.keys()],i=ids.indexOf(current)
   previous.disabled=i===0;next.disabled=i===ids.length-1
   previous.onclick=()=>open(ids[i-1])
   next.onclick=()=>open(ids[i+1])
  }
 }
 function eye(n){
  if(!records.has(n.id))return ''
  const label=esc(hint(n))
  return `<button class="flowEye" data-result="${n.id}" translate="no" title="${label}" aria-label="${label}" aria-controls="flowResult" aria-pressed="${current===n.id}">${icon('Eye',15)}</button>`
 }
 function add(parent,tag,text,cls){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  el.textContent=text
  parent.append(el)
  return el
 }
 function open(id){
  const item=records.get(id)
  current=item?id:''
  panel.hidden=!item
  panel.replaceChildren()
  for(const button of board.querySelectorAll('[data-result]'))button.setAttribute('aria-pressed',String(button.dataset.result===current))
  if(!item){previous=next=null;refresh();return}
  const n=by(id)
  const bar=add(panel,'div','','resultBar')
  const heading=tr('Paso ','Step ')+item.step+' · '+title(n)
  add(bar,'strong',heading).title=heading
  panel.setAttribute('aria-label',heading)
  function button(glyph,label){
   const b=add(bar,'button','')
   b.title=label;b.setAttribute('aria-label',label)
   b.innerHTML=icon(glyph,15)
   return b
  }
  previous=button('ChevronLeft',tr('Resultado anterior','Previous result'))
  next=button('ChevronRight',tr('Resultado siguiente','Next result'))
  button('X',tr('Cerrar resultado','Close result')).onclick=()=>open('')
  refresh()
  const body=add(panel,'div','','resultBody')
  body.tabIndex=0
  const meta=add(body,'div','','resultMeta')
  add(meta,'span',item.model||n.command)
  add(meta,'b',format(Math.round(item.elapsed*10)/10)+' ms')
  if(item.prompt){
   add(body,'div',tr('Instrucción','Prompt'),'resultLabel')
   add(body,'div',item.prompt,'resultPrompt')
  }
  if(item.response){
   add(body,'div',tr('Respuesta','Response'),'resultLabel')
   showMarkdown(add(body,'div','','resultResponse'),item.response)
  }
  if(item.image){
   const img=add(body,'img','')
   img.alt=tr('Foto del paso ','Photo from step ')+item.step
   img.src=item.image
  }else if(item.hasImage)add(body,'div',tr('Foto no disponible','Photo unavailable'),'resultLabel')
  if(item.scan){
   const {cycle,timeMs,trace}=item.scan
   const value=x=>typeof x==='boolean'?(x?'TRUE':'FALSE'):String(x)
   add(body,'div',tr('Ciclo ','Scan ')+cycle+' · '+timeMs+' ms '+tr('simulados','simulated'),'resultLabel')
   add(body,'div',tr('Salidas','Outputs'),'resultLabel')
   const fields=add(body,'dl','')
   for(const [name,v] of item.rows){add(fields,'dt',name);add(fields,'dd',value(v))}
   if(!item.rows.length)add(body,'div',tr('Sin salidas','No outputs'))
   if(trace.length){
    const details=add(body,'details','','stTrace')
    add(details,'summary',tr('Últimas asignaciones','Latest assignments'))
    for(const entry of trace)add(details,'div','L'+entry.line+'  '+entry.name+' := '+value(entry.value))
   }
   return
  }
  const fields=add(body,'dl','')
  for(const [key,value] of item.rows){
   if(key==='ms')continue
   const spec=n.command==='robot.path'&&Object.hasOwn(motion,key)?motion[key]:
    n.command.startsWith('soft.')&&Object.hasOwn(units,key)?units[key]:
    /^(r03|camera|panda)\./.test(n.command)&&Object.hasOwn(labels,key)?labels[key]:null
   const unit=spec?.[2]
   add(fields,'dt',spec?tr(...spec):key||tr('Resultado','Result'))
   const display=n.command==='robot.path'&&key==='mode'?(value==='spline'?'Spline':tr('Rectas','Linear')):value
   add(fields,'dd',format(unit==='%'&&key!=='transmissibility'?display*100:display)+(unit?' '+unit:''))
  }
  if(!fields.childElementCount&&!item.response&&!item.hasImage)add(body,'div',tr('Paso completado','Step completed'))
 }
 document.addEventListener('easy-twin-language',()=>{
  open(current)
  for(const b of board.querySelectorAll('[data-result]')){
   b.title=hint(by(b.dataset.result));b.setAttribute('aria-label',b.title)
  }
 })
 panel.onkeydown=e=>{if(e.key==='Escape'){open('');board.focus()}}
 return {
  eye,open,
  toggle(){open(current?'':[...records.keys()].at(-1))},
  clear(){records.clear();open('')},
  record(n,value,step,ms,show,scan){
   save(n,value,step,ms,scan)
   if(show||current===n.id)open(n.id)
   else refresh()
  }
 }
}
