import {Route,Move3d,Camera,Sparkles,Grab,PackageOpen,Timer,CircleHelp,RotateCcw,Play,Scan,ScanEye,Maximize,Shuffle,Crosshair,Video,Settings2,Maximize2,Images,Download,Send,Workflow,Plus,FolderOpen,StepForward,Square,X,Check,ArrowLeft,ArrowRight,Trash2,FileDown,FileUp,Pause,Minimize,Image,Focus} from 'lucide'
import {info,commands,subtitle,newNode,graph,initial,imported} from './workflow.js'
import {mm} from './perception.js'
import {shapes,mixed,maxParts,mode,examples,inspectionPrompt,promptLimit,staticSite} from './mode.js'
import {en,t} from './language.js'

const icons={Route,Move3d,Camera,Sparkles,Grab,PackageOpen,Timer,CircleHelp,RotateCcw,Play,Scan,ScanEye,Maximize,Shuffle,Crosshair,Video,Settings2,Maximize2,Images,Download,Send,Workflow,Plus,FolderOpen,StepForward,Square,X,Check,ArrowLeft,ArrowRight,Trash2,FileDown,FileUp,Pause,Minimize,Image,Focus}
export const $=s=>document.querySelector(s)
export function icon(name){
 const paths=icons[name].map(([tag,props])=>'<'+tag+' '+Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
 return '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'
}
for(const el of document.querySelectorAll('i[data-icon]')){
 el.outerHTML=icon(el.dataset.icon).replace('class="glyph"','class="glyph '+el.className+'"')
}
for(const b of document.querySelectorAll('button.icon'))b.setAttribute('aria-label',b.title)
const modal=$('#modal'),content=$('#content')
export const close=()=>modal.close()
$('#close').onclick=close
modal.onclick=e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)close()}
export function dialog(title,html,big=false){
 $('#modalTitle').textContent=title
 content.innerHTML=html
 modal.classList.toggle('big',big)
 modal.showModal()
 return content
}
let timer
export function toast(message,error=false){
 clearTimeout(timer)
 const t=$('#toast')
 t.hidden=false;t.textContent=message;t.classList.toggle('error',error)
 timer=setTimeout(()=>t.hidden=true,error?7200:3200)
}
export function download(href,name){
 const link=document.createElement('a');link.download=name;link.href=href;link.click()
}
const field=(key,label,val,min,max,step=1)=>'<label>'+label+'<input type="number" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'" required></label>'
const choice=(key,label,options)=>'<label>'+label+'<select id="'+key+'">'+options.map(([val,name])=>'<option value="'+val+'">'+name+'</option>').join('')+'</select></label>'
const engineSelect=choice('eEngine',t('Motor de visión','Vision engine'),[
 ['codex',t('Codex · envía la foto y el prompt','Codex · sends the photo and prompt')],
 ['nvidia','NVIDIA Cosmos'],['remote',t('Otro servidor','Other server')],
 ['local',t('Visión local · '+(mixed?'formas, colores':shapes?'formas':'colores')+' y posiciones','Local vision · '+(mixed?'shapes, colors':shapes?'shapes':'colors')+' and positions')]
].filter(([value])=>!staticSite||value==='local'))
const btn=(id,name,ico)=>'<button type="button" class="icon" id="'+id+'" title="'+name+'" aria-label="'+name+'">'+icon(ico)+'</button>'
export const key='easy-twin.physical.flow.v1.'+mode
export function restoreFlow(){
 try{return imported(JSON.parse(localStorage.getItem(key)))}catch{return initial()}
}
export function mountEditor({read,write,locked}){
 function edit(index,add){
  const list=structuredClone(read())
  const node=add?newNode(add):list[index],k=node.command,p=node.params
  if(add)list.push(node)
  const [name]=info(k)
  let fields=''
  if(k==='robot.ik'){
   fields='<p>'+t('Posición del centro de la pinza en milímetros respecto a la base del Panda. La cámara está desplazada 85 mm en X, 9 mm en Y y 73 mm en Z.',
    'Set the gripper center in millimeters from the base of the Panda. The camera is offset by 85 mm along X, 9 mm along Y and 73 mm along Z.')+'</p><div class="formcols">'+
    field('xx','X · mm',mm(p.position[0]),310,500)+field('yy','Y · mm',mm(p.position[1]),-200,200)+field('zz','Z · mm',mm(p.position[2]),160,390)+'</div>'+field('sec',t('Duración en segundos','Duration in seconds'),p.seconds,.2,8,.1)
  }else if(k==='camera.capture'){
   fields='<p>'+t('Captura una imagen RGB de 640 × 480 desde la RealSense D405 de la muñeca. El siguiente nodo puede usar <strong>$foto.handle</strong> para referirse a esta captura.',
    'Capture a 640 × 480 RGB image from the RealSense D405 on the wrist. The next node can use <strong>$foto.handle</strong> to access the photo.')+'</p>'
  }else if(k==='copilot.vision'){
   fields='<p>'+t('Analiza <strong>$foto.handle</strong>. El resultado se guarda en <strong>$vision</strong> con la respuesta y las posiciones seleccionadas.',
    'Analyze <strong>$foto.handle</strong>. The answer and selected coordinates are saved in <strong>$vision</strong>.')+'</p>'+
    engineSelect+'<label id="modelLabel">'+t('Modelo · vacío para usar el perfil','Model · leave blank for the profile default')+'<input id="nodeModel" type="text" maxlength="150" autocomplete="off"></label><p id="modelHelp">'+t('Configura el servidor y la clave en los ajustes de Copilot.','Set the server and key in Copilot settings.')+'</p><label>Prompt<textarea id="ePrompt" maxlength="'+promptLimit+'" required rows="4"></textarea></label>'
  }else if(k==='motion.plan'){
   fields='<p>'+t('Calcula la trayectoria y el giro de la muñeca a partir de <strong>$vision</strong>. Valida el alcance y guarda el resultado en <strong>$plan</strong>.',
    'Use <strong>$vision</strong> to calculate the path and wrist angle. Check reachability and store the result in <strong>$plan</strong>.')+'</p>'+
    field('targetIndex',t('Número de resultado que se debe coger','Result number to pick'),p.item,1,maxParts)+
    field('approach',t('Altura de aproximación · mm','Approach height · mm'),mm(p.approach),100,240)
  }else if(k==='gripper.pick'){
   fields='<p>'+t('Sigue la trayectoria y el giro de <strong>$plan</strong>, cierra la pinza y eleva la pieza.','Follow the path and wrist angle in <strong>$plan</strong>, close the gripper and lift the part.')+'</p>'+
    field('height',t('Altura final del centro de la pinza · mm','Final gripper center height · mm'),mm(p.height),120,250)
  }else if(k==='gripper.place'){
   fields=choice('slot',t('Destino en la bandeja','Tray destination'),[[0,t('Primer hueco libre','First available slot')],...[1,2,3].map(i=>[i,t('Hueco ','Slot ')+i])])+
    '<p>'+t('Abre la pinza en el destino y vuelve a la posición de observación.','Open the gripper at the destination and return to the observation position.')+'</p>'
  }else fields=field('sec',t('Espera en segundos','Wait time in seconds'),p.seconds,.1,15,.1)
  dialog((add?t('Añadir · ','Add · '):t('Nodo ','Node ')+(index+1)+' · ')+name,'<form id="editForm">'+fields+'<div class="feedback" role="alert"></div><div class="row dialogActions">'+
   (add?'':btn('prev',t('Mover a la izquierda','Move left'),'ArrowLeft')+btn('next',t('Mover a la derecha','Move right'),'ArrowRight')+btn('del',t('Eliminar nodo','Delete node'),'Trash2'))+
   '<span class="grow"></span><button class="primary">'+(add?t('Añadir nodo','Add node'):t('Guardar cambios','Save changes'))+'</button></div></form>')
  if($('#ePrompt')){$('#ePrompt').value=p.prompt;$('#eEngine').value=p.engine
   $('#nodeModel').value=p.model||''
   $('#modelLabel').hidden=p.engine==='local'
   $('#modelHelp').hidden=!['nvidia','remote'].includes(p.engine)
   $('#eEngine').onchange=()=>{$('#nodeModel').value='';$('#modelLabel').hidden=$('#eEngine').value==='local';$('#modelHelp').hidden=!['nvidia','remote'].includes($('#eEngine').value)}
  }
  if($('#slot'))$('#slot').value=p.slot
  if(!add){
   $('#prev').disabled=index===0;$('#next').disabled=index===list.length-1
   $('#del').disabled=list.length===1;$('#del').classList.add('danger')
   $('#del').onclick=()=>{list.splice(index,1);write(list);close()}
   $('#prev').onclick=()=>{swap(index,index-1);close()}
   $('#next').onclick=()=>{swap(index,index+1);close()}
  }
  $('#editForm').onsubmit=e=>{
   e.preventDefault()
   if(k==='robot.ik')p.position=['#xx','#yy','#zz'].map(id=>Number($(id).value)/1000)
   if($('#sec'))p.seconds=Number($('#sec').value)
   if(k==='copilot.vision'){p.prompt=$('#ePrompt').value.trim();p.engine=$('#eEngine').value;p.model=$('#nodeModel').value.trim()}
   if(k==='motion.plan'){p.item=Number($('#targetIndex').value);p.approach=Number($('#approach').value)/1000}
   if(k==='gripper.pick')p.height=Number($('#height').value)/1000
   if(k==='gripper.place')p.slot=Number($('#slot').value)
   try{graph(list);write(list);close()}catch(err){$('.feedback').textContent=err.message}
  }
 }
 function swap(i,j){
  const list=read().slice()
  if(locked()||!list[i]||!list[j])return
  list.splice(j,0,...list.splice(i,1));write(list)
 }
 let drag=-1
 function draw(marks=[]){
  const parent=$('#nodes')
  parent.replaceChildren()
  read().forEach((node,i)=>{
   const [name,ico,tint]=info(node.command)
   if(i){const line=document.createElement('span');line.className='wire';line.innerHTML='<i></i>';parent.append(line)}
   const b=document.createElement('button')
   b.className='node '+(marks[i]||'')
   b.style.setProperty('--tint',tint)
   b.title=t('Editar '+name+' · Arrastra para reordenar','Edit '+name+' · Drag to reorder')
   b.draggable=!locked();b.disabled=locked()
   b.innerHTML='<span class="row">'+icon(ico)+(marks[i]==='done'?icon('Check'):String(i+1).padStart(2,'0'))+'</span><b>'+name+'</b><small>'+subtitle(node)+'</small>'
   b.onclick=()=>edit(i)
   b.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'}
   b.ondragover=e=>{if(drag>=0){e.preventDefault();b.classList.add('drop')}}
   b.ondragleave=()=>b.classList.remove('drop')
   b.ondragend=()=>{drag=-1;for(const n of parent.children)n.classList.remove('drop')}
   b.ondrop=e=>{e.preventDefault();if(drag>=0)swap(drag,i);drag=-1}
   parent.append(b)
   if(marks[i]==='active')b.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})
  })
 }
 $('#add').onclick=()=>{
  dialog(t('Añadir nodo','Add node'),'<div class="choices">'+commands.map(k=>'<button data-cmd="'+k+'" style="color:'+info(k)[2]+'">'+icon(info(k)[1])+info(k)[0]+'</button>').join('')+'</div>')
  for(const b of content.querySelectorAll('[data-cmd]'))b.onclick=()=>edit(read().length,b.dataset.cmd)
 }
 $('#files').onclick=()=>{
  const choices=[
   ['full','PackageOpen',t('Recoger y depositar','Pick and place')],
   ['lift','Grab',t('Localizar y levantar','Find and lift')],
   ['inspect','ScanEye',t('Solo inspección','Inspect only')],
   ['export','FileDown',t('Exportar flujo JSON','Export workflow as JSON')],
   ['load','FileUp',t('Importar flujo JSON','Import workflow from JSON')]
  ]
  dialog(t('Flujos de Physical AI','Physical AI workflows'),'<div class="choices">'+
   choices.map(([id,ico,label])=>'<button id="'+id+'">'+icon(ico)+label+'</button>').join('')+
   '</div><p>'+t('El navegador guarda los cambios al editar el flujo. Las plantillas sustituyen la secuencia actual.',
    'Your browser saves changes as you edit. Choosing a template replaces the current sequence.')+'</p>')
  const trio=document.createElement('button')
  trio.innerHTML=icon('Workflow')+t('Clasificar tres piezas · 3 consultas','Sort three parts · 3 queries')
  $('#full').after(trio)
  trio.onclick=()=>{
   const list=examples.flatMap(([,prompt],i)=>{
    const group=initial()
    group[2].params.engine=$('#engine').value
    group[2].params.prompt=prompt
    group[5].params.slot=i+1
    return group
   })
   write(list);close()
  }
  for(const [id,n] of [['full',6],['lift',5],['inspect',3]])$('#'+id).onclick=()=>{
   const list=initial().slice(0,n)
   list[2].params.engine=$('#engine').value
   if(n===3)list[2].params.prompt=inspectionPrompt
   write(list);close()
  }
  $('#export').onclick=()=>{
   try{download('data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(graph(read()),null,2)),t('recogida','pick')+'.physical.axisflow.json');close()}catch(e){close();toast(e.message,true)}
  }
  $('#load').onclick=()=>{close();$('#import').click()}
 }
 $('#import').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>100000)throw Error(t('El archivo supera 100 kB.','The file exceeds 100 kB.'))
   const next=imported(JSON.parse(await file.text()))
   if(locked())throw Error(t('Detén el flujo antes de importar.','Stop the workflow before importing.'))
   write(next);toast(t('Flujo importado. Revisa los nodos antes de ejecutar.','Workflow imported. Review the nodes before running it.'))
  }catch(err){toast(err instanceof SyntaxError?t('El archivo JSON no es válido.','Invalid JSON file.'):err.message,true)}
 }
 return draw
}
