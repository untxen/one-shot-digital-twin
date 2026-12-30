import {template,catalog,check,identifier} from '../../copilot/commands.js'
import {normalize,Flow} from './flow-engine.js'
import {mountResults} from './flow-results.js'
import {cameraAccess} from '../../physical/camera-analysis.js'
import {cameraFlow,pandaFlow,impactFlow} from './physical-templates.js'
import {axisSample,capabilities,pathTemplate,robotCommands,robotExecutor,robotGraph,robotTemplate,tr} from './robot-flows.js'
import {translate} from '../../editor/language.js'
import {parseST} from './structured-text.js'
import {stLab,stExample} from './st-lab.js'
import {helpEN} from './help-en.js'
import {stError} from './st-localize.js'
import {cachedTools,discoverTools,lookupTool,publisher} from '../../catalog/effectors.js'
import deposit from '../../../examples/deposito.axisflow.json' with {type:'json'}
import line from '../../../examples/linea.axisflow.json' with {type:'json'}
import r03 from '../../../examples/r03.axisflow.json' with {type:'json'}
import operario from '../../../examples/operario.axisflow.json' with {type:'json'}
const palette=['person.animate','person.create','simulation.start','robot.axis','robot.ik','robot.path','flow.wait','simulation.stop','flow.st','flow.monitor','signal.read','model.reset','model.step','model.read','flow.repeat','flow.if','flow.set','flow.add','object.create','object.transform','object.material','light.create','light.set','light.studio']
const available=[...new Set([...palette,...Object.keys(catalog).filter(k=>!k.startsWith('workflow.'))])]
const branch=n=>['flow.repeat','flow.if'].includes(n.command)
const poses={idle:'Reposo',walk:'Caminar',run:'Correr',wave:'Saludar',inspect:'Inspeccionar',lift:'Levantar'}
const gestures={idle:'PersonStanding',walk:'Footprints',run:'ChevronsRight',wave:'Hand',inspect:'ScanSearch',lift:'Package'}
const bodyFields={action:'Animación',seconds:'Duración (s)',speed:'Velocidad (×)',distance:'Distancia (m)',height:'Altura (m)',sex:'Modelo'}
const ui=s=>tr(s,translate(s))
const decimal=n=>typeof n==='number'?tr(String(n).replace('.',','),String(n)):n
const travels=a=>a==='walk'||a==='run'||typeof a==='string'&&a.startsWith('$')
export function mountFlow({$,esc,icon,execute,notice,download,closeCatalog,simulating,stopSim,peopleList=()=>[],objectsFor=()=>[],
 robotFor=()=>null,objects=()=>new Map(),selected:selection=()=>null,select,saveRobotFlow,reviewPath}){
 const host=$('#flow'),toggle=$('#openFlow')
 let graph=normalize(template),selected='',port=null,run=null,playing=false,owned=false,prior='',zoom=1,tx=0,ty=0,statusText='Preparado',moving=null
 let ownsPlayback=false,report={},samples={},previous=null
 let owner=null,standalone=null,savedGraph='',saving=false,pathDraft=false,collision=null
 try{const data=localStorage.getItem('axis.flow.v1');if(data)graph=normalize(JSON.parse(data))}catch{}
 try{const data=localStorage.getItem('axis.flow.previous');if(data)previous=normalize(JSON.parse(data))}catch{}
 const bt=(id,g,title,text='',cls='')=>`<button data-f="${id}" class="${cls}" title="${title}" aria-label="${title}">${icon(g,15)}${text?'<span>'+text+'</span>':''}</button>`
 host.innerHTML=`<div class="flowbar">${icon('Workflow',17,'#ff934c')}<input id="flowName" aria-label="Nombre del flujo" maxlength="100"><i></i>
 ${bt('line','Factory','Cargar ciclo de fábrica · Nova Cola','Línea 07','btn muted')+bt('operario','HardHat','Cargar ejemplo de animación de una operaria','Operaria','btn muted')+bt('add','Plus','Añadir nodo','Nodo','muted')+bt('run','Play','Ejecutar flujo','Ejecutar','btn accent')+bt('step','StepForward','Ejecutar un paso')+bt('stop','Square','Detener flujo')}<div class="grow"></div>
 ${bt('st','Code','Editar y probar Structured Text','ST')+bt('menu','Ellipsis','Archivo de flujo')+bt('size','Maximize2','Ampliar o reducir el editor')+bt('hide','X','Cerrar editor')}</div>
 <div id="flowRobot" hidden translate="no"></div>
 <div class="flowWorkspace"><div id="board" tabindex="0" aria-label="Grafo de simulación"><div id="world"><svg id="edges"></svg><div id="boxes"></div></div><div id="flowEmpty" hidden translate="no"></div></div>
 <section id="flowResult" hidden translate="no"></section></div>
 <div class="flowfoot"><span id="flowStatus" role="status"></span><button id="flowReviewPath" data-f="reviewPath" hidden translate="no">${icon('Route',15)}<span></span></button>
 <div class="grow"></div><button id="flowResults" hidden translate="no" aria-controls="flowResult">${icon('Eye',15)}<span></span></button>${bt('minus','Minus','Alejar')}<small id="pct"></small>${bt('plus','Plus','Acercar')+bt('fit','Scan','Encuadrar flujo')}</div>
 <div id="flowPop" hidden></div><input hidden type="file" id="flowFile" accept=".json,.axisflow"></input>`
 const board=$('#board'),world=$('#world'),pop=$('#flowPop'),by=id=>graph.nodes.find(n=>n.id===id)
 // Localize only labels from shipped examples. Keep edited labels, node IDs
 // and variable references intact when drawing or switching languages.
 const example=()=>[template,deposit,line,operario].find(g=>g.name===graph.name&&g.nodes[0]?.id===graph.nodes[0]?.id)
 function nodeLabel(n){
  if(!n.label)return ''
  const builtIn=example()?.nodes.find(s=>s.id===n.id&&s.command===n.command)
  return builtIn?.label===n.label?ui(n.label):n.label
 }
 const labelOf=n=>nodeLabel(n)||ui((n.command==='person.animate'?poses[n.params.action]:null)||(n.command==='simulation.stop'?'Detener':catalog[n.command].title))
 const results=mountResults($('#flowResult'),$('#flowResults'),board,by,labelOf,icon,esc)
 const access=cameraAccess(host.querySelector('.flowfoot'),notice)
 let lab,workspace,tourLab,wasHidden=false,wasMax=false
 const stDrafts=new WeakMap()
 function closeST(){
  if(tourLab){
   tourLab.hide();tourLab.panel.remove();tourLab=null
   if(lab&&host.classList.contains('editingST'))host.append(lab.panel)
   return
  }
  if(!host.classList.contains('editingST'))return
  lab.hide();lab.panel.remove();lab=workspace;host.classList.remove('editingST')
  host.classList.toggle('max',wasMax)
  if(wasHidden)open(false)
  else host.querySelector('[data-f="st"]').focus()
 }
 function openST({tour=false,example=tour?'simple':'block',node=null}={}){
  if(tour){
   if(tourLab&&tourLab.example!==example){tourLab.hide();tourLab.panel.remove();tourLab=null}
   if(!tourLab){
    lab?.hide();lab?.panel.remove()
    tourLab=stLab({icon,tour:true,example})
   }
   return tourLab.panel
  }
  if(tourLab)return tourLab.panel
  if(!host.classList.contains('editingST')){
   wasHidden=host.hidden;wasMax=host.classList.contains('max')
   if(wasHidden)open()
   const original=by(selected)
   const create=()=>stLab({icon,host,node,example,close:closeST,download,insert:params=>{
    if(run||playing)return notice(tr('Detén antes el flujo.','Stop the workflow first.'))
    if(node){
     if(original!==by(selected)||pop.hidden||$('#changeKind')?.value!=='flow.st')
      return notice(tr('El flujo ha cambiado.','The workflow changed.'))
     $('#nodeArgs').value=JSON.stringify(params,null,2);$('#nodeArgs').dispatchEvent(new Event('change'))
     stDrafts.delete(original)
     closeST();handle('apply');return
    }
    if(graph.nodes.length>=150)return notice(tr('El límite es de 150 nodos.','Workflows support up to 150 nodes.'))
    wasHidden=false;closeST();add('flow.st',params)
   }})
   if(node){
    const key=JSON.stringify(node.params),draft=stDrafts.get(original)
    if(draft?.key===key)lab=draft.lab
    else {lab=create();stDrafts.set(original,{key,lab})}
   }else lab=workspace??=create()
   host.classList.add('editingST');host.append(lab.panel)
   lab.language()
  }
  lab.panel.querySelector('#stCode').focus()
  return lab.panel
 }
 const quick=host.querySelector('[data-f="line"]')
 quick.style.color='#ffb277'
 quick.style.border='1px solid #ed995b55'
 $('#flowName').style.minWidth='32px'
 const commands=()=>owner?robotCommands(owner):available
 const preview=()=>pathDraft&&!!savedGraph
 const backToLinked=()=>bt('linked','Undo2',tr('Volver al flujo vinculado','Back to linked workflow'),tr('Volver al flujo','Back to workflow'))
 const noPath=()=>tr('Abre Trayectoria del robot y guarda al menos dos puntos.','Open Robot path and save at least two waypoints.')
 function description(){
  if(preview())return tr('Vista previa temporal · Tu flujo vinculado se conserva','Temporary preview · Your linked workflow is unchanged')
  if(graph.nodes.length!==1||graph.nodes[0].command!=='robot.path')return capabilities(owner)
  const path=owner.object.userData.robotPath
  if(!path)return noPath()
  return (path.mode==='spline'?'Spline':tr('Rectas','Linear'))+' · '+path.points.length+tr(' puntos · ',' waypoints · ')+
   tr('Velocidad guardada ','Saved speed ')+decimal(path.speed)+' m/s'
 }
 function context(){
  const bar=$('#flowRobot'),empty=$('#flowEmpty')
  host.classList.toggle('robotFlow',!!owner)
  host.querySelector('[data-f="line"]').hidden=host.querySelector('[data-f="operario"]').hidden=!!owner
  const step=host.querySelector('[data-f="step"]')
  step.innerHTML=icon('StepForward',15)+(owner?'<span>'+tr('Paso','Step')+'</span>':'')
  bar.hidden=!owner
  empty.hidden=!owner||!!graph.nodes.length
  if(!owner)return
  const name=esc(owner.label),hint=esc(description())
  const linked=!!owner.object.userData.robotFlow
  bar.innerHTML='<strong title="'+name+'">'+icon('Bot',15)+name+'</strong><span title="'+hint+'">'+hint+'</span>'+
   (preview()?'<small>'+icon('Route',13)+tr('Vista previa','Preview')+'</small>'+backToLinked():
   (linked?'<small>'+icon('Link',13)+tr('Vinculado','Linked')+'</small>':
    bt('bind','Link',tr('Guardar este flujo en el robot','Save this workflow on the robot'),tr('Vincular','Link')))+
   bt('blank','FilePlus2',tr('Nuevo flujo en blanco','New blank workflow'),tr('Nuevo','New'))+
   bt('template','Workflow',tr('Usar la plantilla del robot','Use the robot template'),tr('Plantilla','Template')))+
   bt('general','Unlink',tr('Volver al flujo general','Return to the general workflow'),tr('General','General'))
  if(empty.hidden)return
  const first=owner.object.userData.robotPath?'robot.path':commands()[0]
  empty.innerHTML='<strong>'+tr('Programa el primer paso','Program the first step')+'</strong>'+
   '<p>'+tr('Cada nodo nuevo se conecta al anterior. Pulsa un nodo para editarlo.','New nodes connect to the previous one. Click a node to edit it.')+'</p>'+
   '<div><button data-new="'+first+'">'+icon('Plus',15)+esc(tr(catalog[first].title,translate(catalog[first].title)))+'</button>'+
   bt('add','LayoutGrid',tr('Buscar acción','Find action'),tr('Más acciones','More actions'))+'</div>'
 }
 function install(next){
  if(run)halt()
  graph=next;selected='';port=moving=null;report={};samples={};results.clear();pop.hidden=true
  status('Preparado');context()
 }
 function robot(object,{blank=false,path=false}={}){
  if(playing)throw Error(tr('Detén antes el flujo.','Stop the workflow first.'))
  const target=robotFor(object)
  if(!target)throw Error(tr('Selecciona un robot compatible.','Select a compatible robot.'))
  if(!blank&&!path&&!pathDraft&&target.object===owner?.object){
   if(selection()!==target.object)select(target.object)
   open();return state()
  }
  const stored=target.object.userData.robotFlow
  const next=path?pathTemplate(target):blank?{version:1,name:tr('Nuevo flujo','New workflow'),nodes:[],start:''}:
   stored?robotGraph(target,stored):robotTemplate(target)
  if(!owner)standalone=graph
  if(run)halt()
  owner=target;savedGraph=JSON.stringify(stored)||'';pathDraft=path
  install(next)
  if(blank)save()
  if(selection()!==target.object)select(target.object)
  host.classList.remove('max')
  open()
  return state()
 }
 function release(){
  if(!owner)return
  if(run)halt()
  owner=null;savedGraph='';pathDraft=false
  install(standalone)
  standalone=null
 }
 function reset(){
  if(collision)status('Preparado')
  if(!owner)return
  release();open(false)
 }
 function refresh(){
  if(collision&&!blockedRobot())status('Preparado')
  if(!owner||saving)return
  const object=objects().get(owner.object.uuid)
  const target=object&&robotFor(object)
  if(!target||target.object!==object||target.kind!==owner.kind)return reset()
  const previous=owner.object
  owner=target
  const stored=object.userData.robotFlow,key=JSON.stringify(stored)||''
  if(previous===object&&key===savedGraph){context();return}
  try{
   const next=stored?robotGraph(target,stored):robotTemplate(target)
   savedGraph=key;pathDraft=false
   install(next)
   if(!host.hidden){draw();fit()}
  }catch(error){reset();notice(error.message)}
 }
 function save(){
  // The path shortcut can run beside an existing workflow. Edits to this
  // temporary graph must never replace it, including drag, rename and import.
  if(preview())return
  if(!owner){
   try{localStorage.setItem('axis.flow.v1',JSON.stringify(graph))}catch{notice('No hay espacio local. Descarga el flujo.')}
   return
  }
  try{
   const object=owner.object,next=robotGraph(owner,graph),key=JSON.stringify(next)
   if(key===savedGraph)return
   if(objects().get(object.uuid)!==object||JSON.stringify(object.userData.robotFlow)!==(savedGraph||undefined))
    throw Error(tr('El robot ha cambiado. Vuelve a abrir el flujo.','The robot changed. Reopen its workflow.'))
   if(new TextEncoder().encode(key).length>1000000)throw Error(tr('El flujo supera 1 MB.','Workflow exceeds 1 MB.'))
   saving=true
   saveRobotFlow(object,next)
   savedGraph=JSON.stringify(object.userData.robotFlow)||''
   pathDraft=false
   context()
  }catch(error){
   install(savedGraph?JSON.parse(savedGraph):robotTemplate(owner))
   draw();notice(error.message)
  }finally{saving=false}
 }
 // Keep the actual robot resolved at execution, even for a general workflow
 // with a variable as its target. Never redirect a review to a new selection.
 function blockedRobot(){
  const o=collision?.object
  if(o&&objects().get(o.uuid)===o&&o.userData.robotPath===collision.path&&robotFor(o)?.object===o)return o
 }
 function status(text=statusText){
  if(text!==statusText)collision=null
  statusText=text;$('#flowStatus').textContent=text
  $('#flowStatus').title=text
  const review=$('#flowReviewPath')
  review.hidden=playing||!collision
  if(!review.hidden){
   review.querySelector('span').textContent=tr('Revisar colisión','Review collision')
   review.title=tr('Abrir la trayectoria del robot sin ejecutar el flujo','Open the robot path without running the workflow')
  }
  for(const k of ['run','add','step','menu','line','operario'])host.querySelector('[data-f="'+k+'"]').disabled=playing
  for(const button of $('#flowRobot').querySelectorAll('button'))button.disabled=playing
  $('#flowName').disabled=playing
  host.querySelector('[data-f="stop"]').disabled=!run
 }
 function layout(){
  world.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`
  board.style.backgroundPosition=tx+'px '+ty+'px';board.style.backgroundSize=zoom*20+'px '+zoom*20+'px'
  $('#pct').textContent=Math.round(zoom*100)+'%'
 }
 function fit(){
  if(!board.clientWidth||!graph.nodes.length){zoom=1;tx=ty=0;layout();return}
  const xs=graph.nodes.map(n=>n.x),ys=graph.nodes.map(n=>n.y),x=Math.min(...xs),y=Math.min(...ys)
  const w=Math.max(...xs)+168-x,h=Math.max(...ys)+74-y
  zoom=Math.max(.35,Math.min(1.13,(board.clientWidth-48)/w,(board.clientHeight-32)/h))
  tx=(board.clientWidth-w*zoom)/2-x*zoom;ty=(board.clientHeight-h*zoom)/2-y*zoom
  layout()
 }
 function scale(n,x=board.clientWidth/2,y=board.clientHeight/2){
  const z=Math.max(.25,Math.min(2,zoom*n));tx=x-(x-tx)*z/zoom;ty=y-(y-ty)*z/zoom;zoom=z;layout()
 }
 function open(show=true){
  if(!show&&by(run?.id)?.command==='robot.path')halt()
  if(!show&&host.classList.contains('editingST')){wasHidden=false;closeST()}
  if(show)closeCatalog()
  host.hidden=!show;toggle.classList.toggle('on',show);$('article').classList.toggle('programming',show)
  if(show){context();draw();fit()}else host.classList.remove('max')
 }
 function backward(n){
  if(branch(n))return false
  const q=by(n.next)
  return q&&q.x<n.x&&Math.abs(q.y-n.y)<50||(!q||Math.abs(q.y-n.y)>=50)&&graph.nodes.some(a=>a.next===n.id&&a.x>n.x&&Math.abs(a.y-n.y)<50)
 }
 function wires(){
  const defs=`<defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#adb6c8"/></marker></defs>`
  let paths=''
  for(const n of graph.nodes)for(const k of ['next','otherwise']){
   const q=by(n[k]);if(!q)continue
   const from=backward(n)?-1:1,to=backward(q)?1:-1
   const x=n.x+(from>0?169:-1),y=n.y+(branch(n)?k==='next'?23:53:37),a=q.x+(to>0?177:-9),b=q.y+37
   const d=from===to?31:Math.min(105,Math.max(15,Math.abs(a-x)*.35))
   const mid=Math.abs(b-y)>90?(y+b)/2:Math.min(b,y)-55
   const path=from===to||(a-x)*from>0?`M${x} ${y} C${x+d*from} ${y} ${a+d*to} ${b} ${a} ${b}`:
    `M${x} ${y} C${x+28*from} ${y} ${x+28*from} ${mid} ${x} ${mid} L${a} ${mid} C${a+28*to} ${mid} ${a+28*to} ${b} ${a} ${b}`
   paths+=`<path d="${path}" stroke="${k==='otherwise'?'#d6986d':'#8996ae'}" fill="none" stroke-width="2" marker-end="url(#arrow)"/><path d="${path}" stroke="transparent" stroke-width="11" fill="none" data-cut="${n.id}" data-key="${k}"><title>Pulsa para desconectar</title></path>`
  }
  $('#edges').innerHTML=defs+paths
 }
 function people(){
  const list=new Map()
  for(const n of graph.nodes)if(n.command==='person.create'&&n.as){
   const key='$'+n.as+'.id'
   list.set(key,n.params.name||n.label||key)
  }
  for(const {id,name} of peopleList())list.set(id,name)
  return list
 }
 function actorDetail(n,list){
  const p=n.params
  if(n.command==='person.create')return [p.name||ui('Persona'),p.height!=null?decimal(p.height)+' m':'',ui(poses[p.action])].filter(Boolean).join(' · ')
  const name=list.get(p.id)||p.id||ui('Selección')
  const action=ui(poses[p.action])||p.action
  return [n.label&&n.label!==action?action:'',decimal(p.seconds)+' s',travels(p.action)&&p.distance?decimal(p.distance)+' m':'',name].filter(Boolean).join(' · ')
 }
 function draw(){
  access(graph.nodes)
  $('#flowName').value=example()?ui(graph.name):graph.name
  const list=graph.nodes.some(n=>n.command==='person.animate')?people():null
  $('#boxes').innerHTML=graph.nodes.map(n=>{
   const spec=catalog[n.command],p=n.params,active=run?.id===n.id
   const human=n.command==='person.animate'||n.command==='person.create'
   const detail=n.command==='robot.axis'?`Eje ${p.index}  ·  ${p.value}  ·  ${p.seconds||0} s`:n.command==='flow.wait'?p.seconds+' s':n.command==='simulation.start'?p.free?'Física libre':'Control de ejes':n.command==='simulation.stop'?p.keep?'Aplicar pose':'Restaurar pose':n.command==='flow.st'?Object.keys(p.inputs||{}).join(' · ')||'Structured Text':n.command==='flow.monitor'?'Máx. '+p.seconds+' s':n.command==='factory.camera'?'Cámara '+p.index:n.command==='robot.tool'?p.id?.split('/').pop():Object.values(p).join(' · ')||n.command
   const station={'r03.prepare':'CV-03','r03.capture':'RGB-D · 640 × 480','r03.analyze':'Cosmos Reason2 2B','r03.plan':'cuRobo · CUDA','r03.pick':'TCP · R03','r03.place':'R03 → 04','r03.cycle':'Cosmos + cuRobo'}
   const steps={'panda.observe':tr('Posición inicial','Observation pose'),'panda.capture':'D405 · 640 × 480',
    'robot.path':(owner?(owner.object.userData.robotPath?.points?.length||0)+tr(' puntos',' points'):p.id||tr('Selección','Selection'))+' · '+decimal(p.factor??1)+'×',
    'panda.analyze':(p.engine==='codex'?'Codex':tr('Visión local','Local vision'))+' · '+p.prompt,
    'panda.plan':tr('Pieza → trayectoria','Part → path'),'panda.pick':tr('Cerrar y elevar','Close and lift'),
    'panda.place':tr('Destino ','Destination ')+(p.slot||tr('libre','available')),
    'camera.capture':p.id||tr('Vista actual','Current view'),
    'camera.analyze':(p.model==='codex'?'Codex':'Cosmos')+' · '+p.prompt}
   const sub=human?actorDetail(n,list):Object.hasOwn(samples,n.id)?samples[n.id]:station[n.command]||steps[n.command]||detail
   const full=labelOf(n)
   const title=owner&&!n.label?tr(full,translate(full)).replace(/^(Panda|R03) · /,''):full
   const pen=human?`<button class="flowPen" data-edit="${n.id}" title="${ui('Editar')} ${esc(title)}" aria-label="${ui('Editar')} ${esc(title)}" ${playing?'disabled':''}>${icon('Pencil',14)}</button>`:''
   const output=(k,y,title)=>`<button class="port out ${port?.id===n.id&&port.k===k?'linking':''}" style="top:${y}px" data-port="${k}" title="${title}">${branch(n)?'<small>'+(k==='next'?'Sí':'No')+'</small>':''}</button>`
   return `<div class="node ${active?'executing':selected===n.id?'picked':''}" data-node="${n.id}" style="left:${n.x}px;top:${n.y}px;--tone:${n.command.startsWith('robot')?'#8aafff':n.command.startsWith('flow')?'#cf9bff':n.command.startsWith('simulation')?'#77d7aa':'#ffaf6c'}">
   <button class="port inlet" data-port="in" title="Entrada de ${esc(spec.title)}"></button>
   <div title="${esc(spec.title)}">${icon(n.command==='person.animate'&&gestures[p.action]||spec.icon,17)}<strong translate="no">${esc(title)}</strong>${pen}</div><small title="${esc(sub)}" ${Object.hasOwn(samples,n.id)?'style="color:#89d6af"':''}>${esc(sub)}</small>
   ${results.eye(n)}${graph.start===n.id?'<em>INICIO</em>':''}
   ${output('next',branch(n)?23:37,'Conectar salida')+(branch(n)?output('otherwise',53,'Conectar alternativa'):'')}</div>`
  }).join('')
  for(const el of $('#boxes').children)el.classList.toggle('back',!!backward(by(el.dataset.node)))
  wires();layout();status()
 }
 function invalidate(){
  if(run&&!playing)halt()
  if(collision)status('Preparado')
  report={};samples={};results.clear()
  port=null;save();draw()
 }
 function editNode(n){
  selected=n.id;draw()
  const spec=catalog[n.command]
  pop.hidden=false;pop.className='nodeEdit';pop.scrollTop=0
  pop.innerHTML=`<div class="flowbar">${icon(spec.icon)}<strong>${esc(spec.title)}</strong><div class="grow"></div>${bt('remove','Trash2','Eliminar nodo')+bt('close','X','Cerrar')}</div>
  <div class="formnode"><label>Comando<select id="changeKind">${commands().map(k=>`<option value="${k}" ${k===n.command?'selected':''}>${owner?esc(catalog[k].title):k}</option>`).join('')}</select></label>
  <label>Etiqueta<input id="nodeLabel" maxlength="54" placeholder="${esc(spec.title)}" value="${esc(nodeLabel(n))}"></label><div id="nodeForm"></div>
  <details id="rawParams"><summary>Editar parámetros JSON</summary><textarea spellcheck="false" id="nodeArgs">${esc(JSON.stringify(n.params,null,2))}</textarea></details>
  <label>Guardar resultado en<input id="nodeAs" placeholder="Variable opcional" value="${esc(n.as)}"></label>
  <label><input type="checkbox" id="entryNode" ${graph.start===n.id?'checked':''}> Iniciar aquí</label>
  <div class="info orange" id="nodeErr"></div>${bt('apply','Check','Aplicar nodo','Aplicar','btn accent')}</div>`
  const names={id:'Objeto',value:'Valor',left:'Comparar',operator:'Condición',right:'Con',name:'Nombre',seconds:'Duración (s)',index:'Índice',count:'Repeticiones',position:'Posición XYZ',rotation:'Giro XYZ',scale:'Escala XYZ',color:'Color',intensity:'Intensidad',aim:'Objetivo XYZ',temperature:'Temperatura (K)',exposure:'Exposición',keep:'Aplicar pose',free:'Física libre',type:'Tipo',frame:'Fotograma',gravity:'Gravedad',ground:'Suelo',offset:'Desplazamiento',query:'Buscar',action:'Acción',visible:'Visible',shadow:'Sombras',roughness:'Rugosidad',metalness:'Metálico',mode:'Modo',mass:'Masa',min:'Mínimo',max:'Máximo',drive:'Motor',contact:'Colisión',enabled:'Activa',axis:'Eje',preset:'Preajuste',angle:'Ángulo',softness:'Suavidad',radius:'Radio',width:'Ancho',height:'Alto',a:'Cuerpo A',b:'Cuerpo B'}
  function choosePerson(id=''){
   const list=people(),manual=id&&!list.has(id)
   const options=[...list].map(([value,name])=>`<option value="${esc(value)}" ${id===value?'selected':''}>${esc(value.startsWith('$')?name+' · '+value:name)}</option>`).join('')
   return `<label>Persona<select id="flowActor">
    <option value="">Usar selección</option>${options}
    <option value=":manual" ${manual?'selected':''}>Nombre o variable…</option>
   </select></label>
   <label id="flowActorRef" ${manual?'':'hidden'}>Referencia<input data-param="id" placeholder="$persona.id" value="${esc(manual?id:'')}"></label>`
  }
  function form(key,p){
   const spec=catalog[key],fields=spec.fields
   const actor=key==='person.animate',human=key.startsWith('person.')
   pop.classList.toggle('flowActorEdit',actor)
   const order=['id','action','seconds','distance','speed']
   const html=Object.entries(fields).sort(([a],[b])=>actor?order.indexOf(a)-order.indexOf(b):Number(Object.hasOwn(p,b))-Number(Object.hasOwn(p,a))).map(([k,f])=>{
    if(human&&k==='id')return choosePerson(p.id)
    if(owner&&key==='simulation.start')return ''
    if(key==='robot.path'){
     if(k==='factor')return '<label>'+tr('Velocidad (×)','Speed (×)')+'<input data-param="factor" inputmode="decimal" placeholder="1" value="'+esc(decimal(p.factor??''))+'"></label>'
     if(k==='id'){
      if(owner)return ''
      const options=objectsFor(key).map(o=>'<option value="'+esc(o.id)+'">'+esc(o.label)+'</option>').join('')
      return '<label>Robot<input data-param="id" list="nodeRobots" placeholder="'+tr('Usar selección','Use selection')+'" value="'+esc(p.id??'')+'"><datalist id="nodeRobots">'+options+'</datalist></label>'
     }
    }
    if(owner&&key==='robot.axis'&&k==='index'&&!String(p.index).startsWith('$')){
     return '<label>Eje<select data-param="index">'+owner.axes.map((a,i)=>
      '<option translate="no" value="'+(i+1)+'" '+(p.index===i+1?'selected':'')+'>'+(i+1)+' · '+esc(a.name)+' · '+a.min+' … '+a.max+(a.linear?'':'°')+'</option>').join('')+'</select></label>'
    }
    if(owner&&key==='camera.capture'&&k==='id'&&!p.id?.startsWith('$')){
     const choices=objectsFor(key)
     if(p.id&&!choices.some(o=>o.id===p.id))choices.push({id:p.id,label:p.id})
     return '<label>Cámara<select data-param="id"><option value="">'+tr('Vista actual','Current view')+'</option>'+
      choices.map(o=>'<option translate="no" value="'+esc(o.id)+'" '+(p.id===o.id?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select></label>'
    }
    if(key==='panda.tool'&&k==='tool'){
     const all=cachedTools(),old=lookupTool(p.tool)
     if(old&&!all.some(item=>item.id===old.id))all.unshift(old)
     const tools=[['parallel','Pinza paralela'],['flex','Pinza flexible'],['vacuum','Ventosa doble'],...all.map(o=>[o.id,o.name+' · '+publisher(o)])]
     if(p.tool?.startsWith('$'))tools.push([p.tool,p.tool])
     return `<label>Herramienta del robot<select data-param="tool">${tools.map(([id,text])=>`<option value="${esc(id)}" ${id===p.tool?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`
    }
    if(k==='prompt')return `<label style="display:block">Prompt${f.startsWith('!')?' *':''}<textarea data-param="prompt" rows="4" style="display:block;width:100%;height:auto;line-height:1.45;margin:5px 0">${esc(p.prompt??'')}</textarea></label>`
    if(k==='id'&&(key==='camera.capture'||key.startsWith('soft.'))){
     const options=objectsFor(key).map(o=>`<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('')
     return `<label>${key==='camera.capture'?'Cámara':'Objeto'}<input data-param="id" list="nodeObjects" value="${esc(p.id??'')}"><datalist id="nodeObjects">${options}</datalist></label>`
    }
    if(actor&&['seconds','speed','distance'].includes(k)){
     const placeholder={seconds:'Ej. 2,5',speed:'0,25 a 2',distance:'0 a 20'}[k]
     return `<label ${k==='distance'&&!travels(p.action)?'hidden':''}>${bodyFields[k]}${f.startsWith('!')?' *':''}<input data-param="${k}" inputmode="decimal" placeholder="${placeholder}" value="${esc(decimal(p[k]??''))}"></label>`
    }
    if(key==='flow.st'&&k==='code')return `${bt('editST','CodeXml','Abrir editor ST','Abrir editor ST','btn accent')}<label style="display:block">Structured Text<textarea data-param="code" aria-label="Código Structured Text" spellcheck="false" style="display:block;width:100%;height:174px;line-height:1.55;font-family:monospace;white-space:pre;tab-size:2;margin:5px 0">${esc(p.code)}</textarea></label>
    <div style="display:flex;gap:6px"><input type="file" id="stFile" accept=".st,.txt" hidden>${bt('loadST','FolderOpen','Importar ST','Abrir .st','muted')+bt('saveST','Download','Guardar ST','Guardar .st','muted')}</div>`
    if(key==='flow.st'&&k==='inputs')return `<label style="display:block">Entradas JSON<textarea data-param="inputs" aria-label="Entradas de Structured Text" spellcheck="false" style="display:block;width:100%;height:86px;font-family:monospace;margin-top:5px">${esc(JSON.stringify(p.inputs||{},null,2))}</textarea></label>`
    const type=f.replace('!',''),v=p[k]??'',opts=type==='bool'?['true','false']:type.includes('|')?type.split('|'):null
    const aiFields={engine:tr('Motor de visión','Vision engine'),model:tr('Modelo','Model'),handle:tr('Foto','Photo'),retry:tr('Reintentar','Retry'),slot:tr('Hueco de destino','Destination slot')}
    const title=key==='robot.axis'&&k==='index'?'Eje':key==='panda.tool'?'Herramienta del robot':k==='dtMs'?'Período (ms)':human&&bodyFields[k]||aiFields[k]||names[k]||k
    const value=typeof v==='object'?JSON.stringify(v):String(v)
    if(value.startsWith('$')||value==='null')opts?.push(value)
    const captions=k==='engine'||k==='model'?{cosmos:'Cosmos Reason2 · GPU',local:tr('Visión local · sin conexión','Local vision · offline'),codex:'Codex'}:human&&k==='action'?poses:human&&k==='sex'?{male:'Hombre',female:'Mujer'}:
     key==='soft.add'&&k==='mode'?{stack:'Apilado de cajas',isolation:'Amortiguadores',ball:'Pelota',bumper:'Tope de goma'}:{true:'Sí',false:'No'}
    const field=opts?`<select data-param="${k}"><option value="">—</option>${opts.map(s=>`<option value="${esc(s)}" ${s===value?'selected':''}>${esc(captions[s]||s)}</option>`).join('')}</select>`:
     `<input data-param="${k}" placeholder="${type==='vec'?'[x, y, z]':type==='color'?'#ff9900':esc(type)}" value="${esc(value)}">`
    return `<label>${esc(title)}${f.startsWith('!')?' *':''}${field}</label>`
   }).join('')
   const notes={
    'simulation.start':tr('Inicia la simulación con control de los ejes de este robot.','Start simulation with axis control for this robot.'),
    'robot.axis':tr('Gira en grados o desplaza en unidades de escena dentro de los límites del eje.','Rotate in degrees or move in scene units within the axis limits.'),
    'robot.path':owner&&!owner.object.userData.robotPath?noPath():null,
    'camera.capture':tr('Elige una cámara de escena o la vista actual. Guarda la salida en foto para usar $foto.handle.','Choose a scene camera or the current view. Store the result in foto to use $foto.handle.'),
    'panda.place':tr('Elige 1, 2 o 3. Usa 0 para el primer hueco libre.','Choose 1, 2 or 3. Use 0 for the first available slot.'),
    'r03.prepare':tr(spec.note,'Wait for a carton and pause conveyor CV-03.'),
    'r03.capture':tr(spec.note,'Capture RGB and depth from the wrist camera.'),
    'r03.analyze':tr(spec.note,'Local Cosmos Reason2. Use the found flag in a condition.'),
    'r03.plan':tr(spec.note,'Plan on the GPU with cuRobo and preview the path.'),
    'r03.pick':tr(spec.note,'Follow the validated approach and lift the carton.'),
    'r03.place':tr(spec.note,'Place the carton and retract the suction head.'),
    'r03.cycle':tr(spec.note,'Capture, analyze, plan and move in local simulation.')
   }
   $('#nodeForm').innerHTML=`<div class="info" id="nodeHint"></div>${html}`
   $('#nodeHint').textContent=owner&&notes[key]||tr(spec.note,helpEN[key]||translate(spec.note))
   if(key==='panda.tool'){
    const menu=$('#nodeForm [data-param="tool"]')
    discoverTools(AbortSignal.timeout(18000)).then(items=>{
     if(!menu.isConnected)return
     const known=new Set(Array.from(menu.options,o=>o.value))
     for(const i of items)if(!known.has(i.id))menu.add(new Option(i.name+' · '+publisher(i),i.id))
    }).catch(()=>{}) // Offline tools and the saved revision remain available.
   }
   if($('#flowActor'))$('#flowActor').onchange=e=>{
    const manual=e.target.value===':manual'
    const field=$('#flowActorRef input')
    $('#flowActorRef').hidden=!manual
    const id=manual?field.value.trim():e.target.value
    if(id)p.id=id;else delete p.id
    if(manual)field.focus()
    $('#nodeArgs').value=JSON.stringify(p,null,2)
   }
   if($('#stFile'))$('#stFile').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return
    try{
     if(f.size>262144)throw Error(tr('El archivo ST supera los 256 KB.','ST file exceeds 256 KB.'))
     const code=await f.text();parseST(code)
     const input=$('#nodeForm [data-param="code"]')
     input.value=code;input.dispatchEvent(new Event('input',{bubbles:true}))
    }catch(error){$('#nodeErr').textContent=error.message}
   }
   $('#nodeForm').oninput=e=>{
    if(!e.target.dataset.param)return
    const k=e.target.dataset.param,f=fields[k].replace('!',''),text=e.target.value.trim()
    let value=text
    if((human&&['seconds','speed','distance','height'].includes(k)||key==='robot.path'&&k==='factor'||owner&&['num','seconds','angle'].includes(f))&&/^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text))value=Number(text.replace(',','.'))
    else if(!['text','color'].includes(f)&&!f.includes('|')&&!text.startsWith('$'))try{value=JSON.parse(f==='vec'&&!text.startsWith('[')?'['+text+']':text)}catch{}
    if(actor&&k==='action'){
     const distance=$('#nodeForm [data-param="distance"]')
     distance.closest('label').hidden=!travels(value)
     if(!travels(value)){delete p.distance;distance.value=''}
    }
    if(!text)delete p[k];else p[k]=value
    $('#nodeArgs').value=JSON.stringify(p,null,2)
   }
  }
  const refresh=(key,p)=>{form(key,structuredClone(p));$('#nodeArgs').value=JSON.stringify(p,null,2)}
  refresh(n.command,n.params)
  $('#changeKind').onchange=e=>refresh(e.target.value,sample(e.target.value))
  $('#nodeArgs').onchange=e=>{try{form($('#changeKind').value,JSON.parse(e.target.value))}catch{}}
 }
 function erase(){
  graph.nodes=graph.nodes.filter(n=>n.id!==selected)
  for(const n of graph.nodes)for(const k of ['next','otherwise'])if(n[k]===selected)delete n[k]
  if(graph.start===selected)graph.start=graph.nodes[0]?.id||''
  selected='';pop.hidden=true;invalidate();fit()
 }
 function sample(k){
  if(k==='flow.st')return {...stExample(),dtMs:100}
  if(k==='robot.path'){
   const choice=!owner&&objectsFor(k).find(o=>o.selected)
   return choice?{id:choice.id,factor:1}:{factor:1}
  }
  if(owner){
   if(k==='robot.axis')return axisSample(owner)
   if(k==='camera.analyze')return cameraFlow().nodes[1].params
   const node=robotTemplate(owner).nodes.find(n=>n.command===k)
   if(node)return node.params
  }
  return structuredClone(catalog[k].sample)
 }
 function add(k,params=sample(k)){
  if(graph.nodes.length>=150)return notice(tr('El límite es de 150 nodos.','Workflows support up to 150 nodes.'))
  const id='n'+crypto.randomUUID().slice(0,8),last=by(selected)||graph.nodes.at(-1)
  let x=last?last.x+212:24,y=last?last.y:24
  while(graph.nodes.some(n=>Math.abs(n.x-x)<170&&Math.abs(n.y-y)<80))y+=110
  const n={id,x,y,command:k,params}
  if(owner){
   const variable=({'camera.capture':'foto','camera.analyze':'vision','panda.analyze':'detection','r03.analyze':'detection','robot.path':'motion'})[k]
   if(variable)n.as=variable
  }
  if(last){n.next=last.next;last.next=id}else graph.start=id
  graph.nodes.push(n);invalidate();fit()
  if(by(n.id))editNode(n)
 }
 function pauseOwned(){
  if(ownsPlayback)execute('timeline.set',{playing:false}).catch(e=>notice(e.message))
  ownsPlayback=false
 }
 function halt(){
  run?.stop();run=null
  if(owned&&simulating())stopSim()
  pauseOwned()
  owned=false;playing=false;status('Detenido');draw()
 }
 function follow(n){
  if(host.hidden||graph.nodes.length<10)return
  const width=board.clientWidth,height=board.clientHeight
  if(zoom<.74)zoom=.84
  const ensure=(a,size,max,v)=>a*zoom+v<14?14-a*zoom:(a+size)*zoom+v>max-14?max-14-(a+size)*zoom:v
  tx=ensure(n.x,168,width,tx);ty=ensure(n.y,74,height,ty)
 }
 function record(n,result){
  if(n.command==='factory.impact'||['factory.cnc','factory.curtain','factory.process'].includes(n.command)&&n.params.play||n.command==='factory.pallets'&&n.params.replay||n.command==='factory.open'&&result.playing||n.command==='timeline.set'&&n.params.playing===true)ownsPlayback=true
  if(n.command==='timeline.set'&&result.playing===false||n.command==='simulation.start')ownsPlayback=false
  const num=v=>typeof v==='number'?Number(v.toFixed(3)):v
  if(n.command==='robot.path'&&result){
   samples[n.id]=num(result.length)+' m · '+num(result.seconds)+' s'
   if(n.as)report[n.as]=result
  }else if(n.command.startsWith('r03.')&&result&&typeof result==='object'){
   if(n.as)report[n.as]=result
   if(n.command==='r03.plan')samples[n.id]='cuRobo · '+result.ms+' ms'
   if(n.command==='r03.analyze')samples[n.id]=result.found?'Cosmos · '+num(result.yaw)+'°':'Cosmos · ∅'
  }else if(n.command==='flow.st'){
   samples[n.id]=Object.entries(result).map(([k,v])=>k+' = '+num(v)).join(' · ')
   if(n.as)report[n.as]=result
  }else if(n.command==='flow.monitor'){
   samples[n.id]=result.hits+tr(' impactos · ',' impacts · ')+num(result.elapsed)+' s'
   if(n.as)report[n.as]=result
  }else if(['model.step','model.read','model.reset'].includes(n.command)){
   samples[n.id]=num(result.time)+' s';if(n.as)report[n.as]=result
  }else if(n.command==='signal.read'){
   samples[n.id]=num(result.value)+' · '+result.quality
  }else if(n.command==='flow.if')samples[n.id]=result?tr('Sí','Yes'):'No'
  else if(n.command==='flow.set'&&n.params.name==='resultado'&&typeof result==='string')report.resultado=result.slice(0,200)
 }
 async function start(step){
  if(playing)throw Error('El flujo ya se está ejecutando.')
  if(!run){
   if(owner){
    if(objects().get(owner.object.uuid)!==owner.object)throw Error(tr('El robot ya no existe.','The robot no longer exists.'))
    if(selection()!==owner.object)select(owner.object)
    if(owner.kind==='arm'&&simulating())throw Error(tr('Detén antes la simulación.','Stop simulation first.'))
   }
   const dispatch=owner?robotExecutor(owner,{execute,robotFor,objects,selected:selection,select}):execute
   run=new Flow(owner?robotGraph(owner,graph):graph,dispatch);owned=false;ownsPlayback=false;report={};samples={}
   // Clear the previous motion report before validation. A stopped or
   // rejected path must not display an earlier successful collision check.
   results.clear()
  }
  pop.hidden=true;port=null;playing=true
  const engine=run
  try{
   do{
    const n=by(run.id);prior=n.id;follow(n)
    status('Paso '+(run.steps+1)+' · '+labelOf(n));draw()
    const before=simulating(),started=performance.now()
    let result
    try{result=await run.step()}finally{
     if(run!==engine&&!before&&simulating()&&n.command==='simulation.start')stopSim()
     if(!run&&(n.command==='factory.impact'||['factory.cnc','factory.curtain','factory.process'].includes(n.command)&&n.params.play||n.command==='factory.pallets'&&n.params.replay||n.command==='factory.open'&&n.params.play||n.command==='timeline.set'&&n.params.playing===true)){
      ownsPlayback=true;pauseOwned()
     }
    }
    if(run!==engine)return
    record(n,result)
    results.record(n,result,run.steps,performance.now()-started,step,run.st.get(n.id)?.read())
    if(!before&&simulating())owned=true
    if(!simulating())owned=false
    if(step)break
    await new Promise(r=>setTimeout(r,36))
   }while(run===engine&&run.id)
   if(run!==engine)return
   if(!run.id){
    if(owner&&owned&&simulating())stopSim()
    const summary=report.resultado?report.resultado+(Number.isFinite(report.control?.Contactos)?' · '+report.control.Contactos+' contactos':''):'Completado'
    status(run.steps===1&&!report.resultado?tr('Completado · 1 paso','Completed · 1 step'):summary+' · '+run.steps+' pasos');run=null;owned=false;ownsPlayback=false
    if(report.resultado)notice(summary,4200)
   }else{const next=by(run.id);follow(next);status('Siguiente · '+labelOf(next))}
  }catch(e){
   if(run!==engine)return
   if(owned&&simulating())stopSim()
   pauseOwned()
   owned=false;run=null;selected=prior;status((document.documentElement.lang==='en'?'Error at ':'Error en ')+prior+' · '+e.message)
   const object=e.pathCollision
   if(reviewPath&&by(prior)?.command==='robot.path'&&object?.userData?.robotPath)
    collision={object,path:object.userData.robotPath}
   notice(statusText,6000)
  }finally{if(run===engine||!run){playing=false;draw()}}
 }
 const state=()=>({name:graph.name,running:playing,next:run?.id||null,status:statusText,report,
  ...(owner?{robot:{id:owner.object.uuid,label:owner.label,kind:owner.kind,linked:!preview()&&!!owner.object.userData.robotFlow}}:{})})
 function action(k,p={}){
  if(k==='get')return {graph,...state()}
  if(k==='st'){openST();return state()}
  if(k==='stop'){halt();return state()}
  if(playing&&k!=='open')throw Error('Detén antes el flujo.')
  if(k==='line'||k==='deposit'||k==='operario'||k==='previous'||k==='r03'||k==='panda'||k==='camera'||k==='impact'){
   release()
   const next=k==='impact'?impactFlow(objectsFor('soft.run').find(o=>o.selected)?.id):k==='camera'?cameraFlow():k==='panda'?pandaFlow(p.mode):k==='r03'?r03:k==='line'?line:k==='deposit'?deposit:k==='operario'?operario:previous
   if(!next)throw Error('No hay otro flujo guardado.')
   if(JSON.stringify(graph)!==JSON.stringify(normalize(next))){
    previous=graph
    try{localStorage.setItem('axis.flow.previous',JSON.stringify(previous))}catch{notice('La copia del flujo anterior solo estará disponible en esta sesión.')}
   }
   if(k==='operario'||k==='r03'||k==='panda'||k==='camera'||k==='impact')host.classList.remove('max')
   action('set',{graph:next})
   if(k==='deposit')status('Pulsa Ejecutar y abre Modelos FMI para consultar la curva.')
   if(k==='line')status('Pulsa Ejecutar para iniciar la fábrica o avanza paso a paso.')
   if(k==='operario')status('Pulsa Ejecutar para ver a Ana. Usa el lápiz para cambiar cada movimiento.')
   return state()
  }
  if(k==='set'){
   const next=normalize(p.graph)
   release();install(next);save()
  }
  if(['open','set','run','step'].includes(k))open()
  if(k==='run'||k==='step')start(k==='step').catch(e=>{status(e.message);notice(e.message)})
  if(k==='save')download(JSON.stringify(graph,null,2),graph.name.replace(/[\\/:*?"<>|]/g,'_')+'.axisflow.json')
  if(k==='load')$('#flowFile').click()
  return state()
 }
 function handle(k){
  if(k==='st')return openST()
  if(k==='editST'){
   if(playing||$('#changeKind')?.value!=='flow.st')return
   try{
    const params=JSON.parse($('#nodeArgs').value)
    if(!params||typeof params!=='object')throw Error(tr('Revisa los parámetros.','Check the parameters.'))
    return openST({node:{id:selected,params}})
   }catch(error){$('#nodeErr').textContent=error.message}
   return
  }
  if(k==='hide')return open(false)
  if(k==='size'){host.classList.toggle('max');fit();return}
  if(k==='fit')return fit()
  if(k==='minus'||k==='plus')return scale(k==='minus'?.83:1.2)
  if(k==='close'){pop.hidden=true;return}
  if(playing&&k!=='stop')return
  if(k==='reviewPath'){
   const object=blockedRobot()
   if(!object)return status(tr('La trayectoria ha cambiado.','The path has changed.'))
   pop.hidden=true
   return reviewPath(object)
  }
  if(k==='linked'&&preview())return robot(owner.object)
  if(k==='general'){release();open();return}
  if(k==='bind'){save();return}
  if(owner&&(k==='blank'||k==='template')){
   const next=k==='blank'?{version:1,name:tr('Nuevo flujo','New workflow'),nodes:[],start:''}:robotTemplate(owner)
   install(next);save();draw();fit()
   return
  }
  if(k==='loadST')return $('#stFile').click()
  if(k==='saveST')return download($('#nodeForm [data-param="code"]').value,selected+'.st')
  if(k==='remove')return erase()
  if(k==='apply'){
   const n=by(selected),as=$('#nodeAs').value.trim(),command=$('#changeKind').value
   try{
    const params=JSON.parse($('#nodeArgs').value)
    if(command==='person.animate'&&params&&typeof params==='object'){
     if(!params.action)throw Error('Elige una animación.')
     for(const [key,min,max,msg] of [['seconds',.1,120,'Indica una duración de 0,1 a 120 segundos.'],['speed',.25,2,'Usa una velocidad entre 0,25 y 2.'],['distance',0,20,'Usa una distancia entre 0 y 20 metros.']]){
      const v=params[key]
      if(v===undefined&&key!=='seconds'||typeof v==='string'&&v.startsWith('$'))continue
      if(!Number.isFinite(v)||v<min||v>max)throw Error(msg)
     }
     if(params.distance!==undefined&&!travels(params.action))throw Error('La distancia solo se aplica al caminar o correr.')
    }
    check(command,params,true)
    if(owner)robotGraph(owner,{version:1,name:'check',nodes:[{id:'node',command,params}]})
    if(command==='flow.st'){
     parseST(params.code)
     if(params.inputs!=null&&(Array.isArray(params.inputs)||typeof params.inputs!=='object'))throw Error('Revisa el objeto JSON de entradas.')
    }
    if(as&&!identifier(as))throw Error('Nombre de variable incorrecto.')
    const label=$('#nodeLabel').value.trim()
    Object.assign(n,{params,as,command,label:label===nodeLabel(n)?n.label||'':label});if(!branch(n))delete n.otherwise
    if($('#entryNode').checked)graph.start=selected
    pop.hidden=true;invalidate()
   }catch(e){$('#nodeErr').textContent=stError(e.message,tr(false,true))}
   return
  }
  if(k==='add'||k==='menu'){
   pop.hidden=false;pop.className=k==='add'?'palette':'fileMenu'
   pop.innerHTML=k==='add'?`<input id="filterNode" placeholder="Buscar acción…" type="search">${commands().map(c=>`<button data-new="${c}">${icon(catalog[c].icon,15)}${esc(catalog[c].title)}</button>`).join('')}`:
    preview()?bt('save','Download',tr('Descargar flujo','Download workflow'),tr('Descargar flujo','Download workflow'))+backToLinked():
    owner?bt('blank','FilePlus2','Nuevo flujo','Nuevo flujo')+bt('template','Bot',tr('Usar la plantilla del robot','Use the robot template'),tr('Plantilla del robot','Robot template'))+bt('load','FolderOpen','Abrir flujo','Abrir flujo…')+bt('save','Download','Guardar flujo','Guardar flujo')+bt('general','Workflow',tr('Flujo general','General workflow'),tr('Flujo general','General workflow')):
    bt('operario','HardHat','Cargar animaciones de operaria','Operaria · Animaciones')+bt('line','Factory','Cargar ciclo de fábrica','Línea 07 · Fábrica')+bt('deposit','ChartSpline','Cargar modelo y control de nivel','Depósito · FMI y ST')+(previous?bt('previous','Undo2','Recuperar el flujo anterior','Recuperar anterior'):'')+bt('blank','FilePlus2','Nuevo flujo','Nuevo flujo')+bt('example','Bot','Ejemplo del robot','Ejemplo del robot')+bt('load','FolderOpen','Abrir flujo','Abrir flujo…')+bt('save','Download','Guardar flujo','Guardar flujo')
   if(k==='menu'&&!owner)pop.insertAdjacentHTML('afterbegin',bt('camera','Camera','Cámara y visión','Cámara y visión')+bt('r03','ScanEye','R03 · Physical AI','R03 · Physical AI')+bt('impact','Activity','Ensayo de cuerpos blandos','Ensayo de cuerpos blandos'))
   pop.scrollTop=0
   if(k==='add'){$('#filterNode').focus();$('#filterNode').oninput=e=>pop.querySelectorAll('button').forEach(b=>b.hidden=!(b.textContent+' '+b.dataset.new).toLowerCase().includes(e.target.value.toLowerCase()))}
   return
  }
  pop.hidden=true
  if(k==='blank'||k==='example')return action('set',{graph:k==='blank'?{version:1,name:'Nuevo flujo',nodes:[]}:template})
  action(k)
 }
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(b?.id==='flowResults'){pop.hidden=true;return results.toggle()}
  if(b?.dataset.result){pop.hidden=true;return results.open(b.dataset.result)}
  if(b?.dataset.edit&&!playing)return editNode(by(b.dataset.edit))
  if(b?.dataset.f)handle(b.dataset.f)
  if(b?.dataset.new&&!playing)add(b.dataset.new)
 }
 board.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('[data-edit],[data-result],#flowEmpty'))return
  e.preventDefault();pop.hidden=true;board.focus()
  const box=e.target.closest('.node'),n=by(box?.dataset.node),k=e.target.closest('[data-port]')?.dataset.port
  if(!playing&&e.target.dataset.cut){delete by(e.target.dataset.cut)[e.target.dataset.key];invalidate();return}
  if(!playing&&k){
   if(k==='in'&&port){by(port.id)[port.k]=n.id;status('Conectado');invalidate()}
   else if(k!=='in'){port={id:n.id,k};status('Pulsa la entrada de otra caja');draw()}
   else status('Elige primero un conector de salida.')
   return
  }
  if(!n){port=null;selected='';draw()}
  const obj=playing?null:n
  moving={n:obj,x:e.clientX,y:e.clientY,a:obj?.x??tx,b:obj?.y??ty,box}
  board.setPointerCapture(e.pointerId)
 }
 board.onpointermove=e=>{
  if(!moving)return
  const {n,x,y,a,b,box}=moving,dx=e.clientX-x,dy=e.clientY-y
  if(Math.abs(dx)+Math.abs(dy)<4&&!moving.drag)return
  moving.drag=true
  if(n){n.x=Math.round((a+dx/zoom)/4)*4;n.y=Math.round((b+dy/zoom)/4)*4;box.style.left=n.x+'px';box.style.top=n.y+'px';wires()}
  else{tx=a+dx;ty=b+dy;layout()}
 }
 board.onpointerup=()=>{if(moving?.n&&!playing){if(moving.drag){save();draw()}else editNode(moving.n)}moving=null}
 board.ondblclick=e=>{
  if(playing||e.target.closest('button'))return
  const n=by(e.target.closest('.node')?.dataset.node)
  if(n)editNode(n)
 }
 board.onpointercancel=()=>moving=null
 board.onwheel=e=>{e.preventDefault();const r=board.getBoundingClientRect();scale(e.deltaY>0?.89:1.12,e.clientX-r.left,e.clientY-r.top)}
 board.onkeydown=e=>{if(e.key==='Escape'){port=null;pop.hidden=true;draw()}if(e.key==='Delete'&&selected&&!playing)erase()}
 $('#flowName').onchange=e=>{graph.name=e.target.value.trim()||'Mi flujo';save()}
 $('#flowFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return
  const expected=owner?.object
  try{
   if(f.size>1000000)throw Error('El flujo supera 1 MB.')
   const input=JSON.parse(await f.text())
   if(playing||owner?.object!==expected)throw Error(tr('El flujo ha cambiado.','The workflow changed.'))
   if(!owner)return action('set',{graph:input})
   install(robotGraph(owner,input));save();draw();fit()
  }catch(err){notice(err.message)}
 }
 toggle.onclick=()=>{
  try{
   if(host.hidden&&!run&&robotFor())robot()
   else open(host.hidden)
  }catch(error){notice(error.message)}
 }
 document.addEventListener('easy-twin-language',()=>{
  lab?.language();tourLab?.language()
  const key=$('#changeKind')?.value
  if(key&&$('#nodeHint'))$('#nodeHint').textContent=tr(catalog[key].note,helpEN[key]||translate(catalog[key].note))
  if(!host.hidden){context();draw()}
 })
 new ResizeObserver(()=>{if(!host.hidden)fit()}).observe(board)
 return {open,openST,closeST,action,status:state,robot,refresh,reset,get owner(){return owner?.object}}
}
