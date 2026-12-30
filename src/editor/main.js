import * as T from 'three'
import {processIndex,processName,processPanel,processData,materialEditor} from '../factory/process-panel.js'
import {compareWalls,modes} from '../physics/experiments.js'
import {curtainPresets} from '../physics/curtain.js'
import {mountSoftBodies} from '../physics/soft/panel.js'
import {isSoftMode} from '../physics/soft/config.js'
import {applyAt} from '../scene/animation.js'
import {machiningPanel} from '../factory/cnc/cnc-panel.js'
import {dispatchPanel} from '../factory/logistics/dispatch.js'
import {mountWalk} from '../visits/walk.js'
import {onboarding,firstVisit} from './onboarding.js'
import {mountWorkspace} from './workspace.js'
import {openPathEditor,savedPathOverlay} from './path-editor.js'
import {runRobotPath} from '../robots/run-path.js'
import {mountAmbient} from './ambient-panel.js'
import {snapPanel} from './snap-panel.js'
import {lidAndTube} from './snap-parts.js'
import {displayName as label,markSample,sampleFile} from './scene-names.js'
import {captureView} from '../copilot/capture.js'
import {mountPhoto} from './scene-photo.js'
import {mountLanguage,originalText,translate} from './language.js'
import {mountR03} from '../physical/r03-ui.js'
import {mountStations,placeCell} from '../physical/station-panel.js'
import {newBall,physique,physicsOptions,changePhysics,checkPair,anchorPoint,robotIndex} from './scene-objects.js'
import {t} from '../physical/language.js'
import {creationMenu,gettingStarted,physicsPanel,multiplePanel,jointHints} from './authoring.js'
import {mediaSpec,mediaConfig,mediaTypes} from '../physics/media/config.js'
import {createMedium,simulateMedia} from '../physics/media/scene.js'
import {mountPandas,pandaModes} from '../physical/panda-panel.js'
import {mountTools} from '../physical/end-tools.js'
import {lookupTool} from '../catalog/effectors.js'
let endTools
import {mountRecorder} from '../rendering/record-panel.js'
import {compatibility,compatibilityPanel} from '../openusd/compatibility.js'
import {inspectView} from '../copilot/view-target.js'
import {mountPeople} from '../people/people-panel.js'
import {createPerson,posePerson,setPerson,handPose} from '../people/person.js'
import {operators,enableOperator,animatePerson,makeFootprints} from '../factory/operators.js'
import {describeConveyor,setConveyor} from '../factory/logistics/conveyor.js'
import {createDomes} from '../robots/reach-dome.js'
import {createWiringController} from '../electrical/eplan-controller.js'
import {createSafetyReview} from '../safety/safety-review.js'
import {mountClamps} from '../physics/clamp-panel.js'
import {bindClamps,attachClamp,releaseClamp} from '../physics/clamp.js'
import {mountShare} from '../visits/share-visit.js'
import {readPeerVisit} from '../visits/peer-visit.js'
import {mountGallery} from './gallery.js'
import {mountModels} from '../automation/models/models.js'
import {mountSignals} from '../industrial/signals.js'
import {geometryInfo,fromTriangles,editGeometry} from '../scene/mesh.js'
import {lights,studios,studio,lamp} from '../rendering/lighting.js'
import {defaultPlantLight,rememberLight} from '../visits/walk-lights.js'
import {makeRobot} from '../robots/kinematics.js'
import {fetchPackage,search} from '../catalog/catalog.js'
import {assembly,material,group,presets} from '../robots/robot.js'
import {Viewer} from '../rendering/view.js'
import glyphs from './icons.json'
import {readStage,writeStage,plainStage,collectDrop,download,canNative} from '../openusd/io.js'
const httpVisit=document.querySelector('meta[name="easy-twin-visit"]')?.content==='1'
const peerToken=httpVisit?null:readPeerVisit()
const visitMode=httpVisit||peerToken!==null
let visitToken=peerToken||''
if(visitMode)document.body.classList.add('visitMode')
if(httpVisit){
 const viaInvite=new URLSearchParams(location.search).get('walk')==='1'
 const fragment=new URLSearchParams(viaInvite?location.hash.slice(1):'')
 visitToken=fragment.get('visit')||''
 try{
  if(fragment.has('visit')){sessionStorage.removeItem('axis.visit.token');sessionStorage.removeItem('axis.visit.id')}
  else if(viaInvite)visitToken=sessionStorage.getItem('axis.visit.token')||''
 }catch{}
 if(location.hash)history.replaceState(null,'',location.pathname+location.search)
}
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function icon(name,size=16,color='currentColor'){
 const paths=glyphs[name]||glyphs.Box
 return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths.map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')}</svg>`
}
const act=(a,t,i='',cls='')=>`<button data-act="${a}" class="${cls}">${i?icon(i):''}${t}</button>`
const control=a=>$('[data-act="'+a+'"]')
const fmt=x=>Number(Number(x).toFixed(4))
const kind=o=>o.userData.kind||(o.isMesh?'Mesh':'Xform')
const getMat=o=>[].concat(o.realMat||o.material)[0]
const groupMat=o=>{let m;o?.traverse(c=>{if(!m&&c.isMesh)m=getMat(c)});return m}
const arr=o=>{let a=[];o.traverse(c=>{if(c!==o)a.push(c)});return a}
const vec=v=>new T.Vector3().fromArray(v)
const pose=o=>({p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray()})
function applyPose(o,a){o.position.fromArray(a.p);o.quaternion.fromArray(a.q);o.scale.fromArray(a.s)}
let doc,sel,view,snapUI,toggleAmbient,treeMode='tree',filter='',linked=false,stack=[],future=[],bookmark,revision=0,saved=0,counter=0,expanded=new Set(),sections=new Set(),frame=0,play=false,loop=true,sim=null,lib='swatches',mixer,playingClips=[],busy=false,trace=null
let safetyUI,wiringUI,domes,recordUI,photoUI,r03UI,softUI,stationUI,pandaUI,rate=1
let map=new Map(),moving=[],people=[],openPeople,footprints,clamps,openClamps,toastTimer,screenLayer
let chosen=new Set(),rangeStart,robots,stationBefore
let pathUI,savedPath,pathRun
const hiddenPaths=new WeakSet()
function syncSavedPath(){
 const object=!pathUI&&!pathRun&&!play&&!sim&&!trace&&!walkUI?.active&&!snapUI?.active&&!r03UI?.active&&
  !view.wiringOnly&&sel&&chosen.size===1&&robotFor()?.object
 let show=object?.userData?.robotPath&&!hiddenPaths.has(object)
 for(let o=object;show&&o;o=o.parent)if(!o.visible)show=false
 if(savedPath&&(!show||savedPath.object!==object)){savedPath.dispose();savedPath=null}
 if(show){
  if(savedPath)savedPath.sync()
  else savedPath=savedPathOverlay(view,object)
 }
}
function editRobotPath(example=false,review=false){
 if(pathUI||busy||sim||trace||visitMode||walkUI?.active||writingProject||flowUI?.status().running)
  return notice(t('Detén la simulación o el flujo antes de editar la trayectoria.','Stop simulation or workflow playback before editing the path.'))
 pause();trackDriver=false
 snapUI?.close();r03UI?.close();softUI?.close();flowUI?.open(false)
 wiringUI?.restoreView();safetyUI?.reset();toggleAmbient(false)
 robots??=robotIndex(doc,map,label)
 const owners=[...new Set(robots.values())]
 const r03=owners.find(item=>item.kind==='r03'&&!item.object.userData.aiStation)
 const owner=robotFor()||r03||owners.find(item=>item.axes?.length>=3)||owners[0]
 if(!owner)return dialog(t('Trayectoria del robot','Robot path'),
  '<p>'+t('Añade un brazo articulado a la escena para definir su trayectoria.','Add an articulated arm to the scene to define its path.')+'</p>',
  t('Añadir brazo','Add arm'),()=>{addShape('arm');editRobotPath()})
 try{
  savedPath?.dispose();savedPath=null
  pathUI=openPathEditor({view,doc,map,owners,owner,hardware:{station:stationUI,panda:pandaUI,tools:endTools},
   icon,esc,notice,example:example&&(doc.demo?'arm':doc.factory&&owner===r03?'r03':false),checkOnOpen:review||example==='blocked',
   finish(item,data,workflow=false){
    pathUI=null
    if(data!==undefined){
     hiddenPaths.delete(item.object)
     edit(()=>{if(data)item.object.userData.robotPath=data;else delete item.object.userData.robotPath})
     select(item.object)
     notice(data?t('Trayectoria guardada en el robot.','Path saved on the robot.'):t('Trayectoria eliminada.','Path removed.'))
    }
    view.layout();view.invalidate()
    if(workflow){if(review&&item.object===owner.object)flowUI.open();else route('pathFlow')}
   }})
 }catch(e){notice(e.message)}
}
async function followRobotPath(params,signal){
 if(busy||trace||modal.open||sim?.line||writingProject||pathRun)throw Error(t('Detén la reproducción y vuelve al editor.','Stop playback and return to the editor.'))
 const owner=robotFor(objectBy(params.id))
 if(!owner)throw Error(t('Selecciona el robot que tiene la trayectoria.','Select the robot that owns the path.'))
 if(!owner.object.userData.robotPath)throw Error(t('Guarda una trayectoria en este robot.','Save a path on this robot first.'))
 if(r03UI?.active)r03UI.close()
 pause();trackDriver=false;snapUI?.close()
 savedPath?.dispose();savedPath=null
 const source=doc,manual=robot,controller=pathRun=new AbortController()
 const valid=()=>doc===source&&robot===manual&&map.get(owner.object.uuid)===owner.object
 const panels=$$('header,#workspaceBar,#left,#right,#timeline,#tour,#tools,.topview')
 const inactive=panels.filter(el=>!el.inert)
 const locked=view.locked
 busy=true
 try{
  for(const el of inactive)el.inert=true
  view.lock(true)
  return await runRobotPath({doc,view,map,owner,hardware:{station:stationUI,panda:pandaUI,tools:endTools},
   manual,valid,signal:signal?AbortSignal.any([signal,controller.signal]):controller.signal,factor:params.factor,
   onFrame:()=>{if(manual){target.position.copy(manual.worldTip());syncRig()}else updateTF()}})
 }finally{
  busy=false;pathRun=null
  for(const el of inactive)el.inert=false
  if(valid()){
   view.lock(locked)
   if(manual){target.position.copy(manual.worldTip());view.tr.attach(target);syncRig()}
   else updateTF()
  }
  view.invalidate()
 }
}
function robotFor(object=sel){
 if(!object)return null
 robots??=robotIndex(doc,map,label)
 for(let o=object;o;o=o.parent)if(robots.has(o))return robots.get(o)
 return null
}
function saveRobotFlow(object,graph){
 if(!object||map.get(object.uuid)!==object||sim||busy)throw Error(t('Detén la simulación y selecciona el robot.','Stop simulation and select the robot.'))
 if(JSON.stringify(graph??null).length>1048576)throw Error(t('El flujo supera 1 MB.','Workflow exceeds 1 MB.'))
 const save=()=>{if(graph)object.userData.robotFlow=structuredClone(graph);else delete object.userData.robotFlow}
 if(!r03UI?.active||!stationBefore)return edit(save)
 // Editing a workflow while inspecting R03 must keep the station's camera,
 // but undo should restore the authored pose from before this preview.
 const before=stationBefore
 save();commit(before,true)
 stationBefore={...before,rev:revision,rows:before.rows.map(row=>{
  if(row[0]!==object)return row
  const updated=row.slice();updated[5]=cloneMetadata(object.userData);return updated
 })}
 inspector()
}
const modal=$('#modal'),popup=$('#popup')
function notice(s,delay=3300){const t=$('#toast');clearTimeout(toastTimer);t.textContent=s;t.hidden=false;toastTimer=setTimeout(()=>t.hidden=true,delay)}
function dialog(title,content,accept='',onok=null,large=false){
 modal.style.width=large?'min(840px,95vw)':''
 modal.innerHTML=`<div class="title">${esc(title)}<div class="grow"></div>${act('close','','X')}</div><div class="content">${content}</div><div class="hgroup">${act('close',accept?'Cancelar':'Cerrar','','btn muted')}${accept?act('ok',accept,'','btn accent'):''}</div>`
 if(accept)control('ok').onclick=async()=>{try{const v=onok?.();if(v!==false)modal.close();await v}catch(e){error(e)}}
 if(!modal.open)modal.showModal()
}
function error(e){console.error(e);dialog('No se pudo completar la operación',`<p>${esc(e.message||e).slice(0,800)}</p>`)}
function confirmReplace(op){
 if(revision===saved)return op()
 dialog('Cambiar de escena','Hay cambios sin guardar. Si continúas, se descartarán los cambios de la escena actual.','Continuar',op)
}
function menu(list,el,x,y){
 const b=el?.getBoundingClientRect()
 popup.innerHTML=list.map(row=>{
  if(!row)return '<hr>'
  const [id,t,i,h,disabled]=row
  return `<button data-act="${id}" ${disabled?'disabled':''}>${icon(i||'Box',15)}${esc(t)}<small>${h||''}</small></button>`
 }).join('')
 positionMenu(b,x,y)
}
function positionMenu(b,x,y){
 popup.hidden=false;popup.scrollTop=0
 popup.style.left=Math.max(4,Math.min(x??b.left,innerWidth-popup.offsetWidth-5))+'px'
 popup.style.top=Math.max(4,Math.min(y??b.bottom+4,innerHeight-popup.offsetHeight-5))+'px'
}
function addMenu(el,x,y,parent=null){
 if(el?.closest('#popup')){
  x=parseFloat(popup.style.left)||5
  y=parseFloat(popup.style.top)||5
 }
 popup.innerHTML=creationMenu(act,shapes,lights,parent?esc(label(parent)):'')
 popup.firstElementChild.dataset.parent=parent?.uuid||''
 positionMenu(el?.getBoundingClientRect(),x,y)
}
function treeContext(o,e){
 if(!o)return addMenu(null,e.clientX,e.clientY)
 if(!chosen.has(o))select(o)
 const items=chosen.size>1?
  [...(chosen.size===2?[['objectSnap',t('Ajustar objetos','Snap objects'),'Magnet']]:[]),...(canJoinSelection()?[['joint',t('Crear articulación','Create joint'),'Waypoints'],null]:[]),
   ['hide','Mostrar u ocultar','Eye'],['clearSelection',t('Quitar selección','Clear selection'),'X'],['delete',t('Eliminar selección','Delete selection'),'Trash2']]:
  [['addHere',canContain(o)?t('Añadir dentro del grupo…','Add to group…'):t('Añadir a la escena…','Add to scene…'),'Plus'],
   ...(robotFor(o)?[['robotPath',t('Trayectoria del robot','Robot path'),'Route'],['robotFlow',t('Flujo del robot','Robot workflow'),'Workflow']]:[]),
   ['objectSnap',t('Ajustar objetos','Snap objects'),'Magnet','⇧ S'],
   ...(physicsOptions(o,sceneWorld()).length?[['behavior',t('Editar física…','Edit physics…'),'Settings2']]:[]),
   null,...menus('more')]
 menu(items,null,e.clientX,e.clientY)
}
function canContain(o){
 return o?.isGroup&&kind(o)==='Xform'&&!o.userData.body&&!o.userData.articulation&&!o.userData.aiStation&&!o.userData.pandaCell&&!o.userData.person&&!o.userData.softBody&&!o.userData.medium
}
function menus(a){
 const list={
 Código:[['codeST','Structured Text · ST','CodeXml'],['codeWorkflow','Flujos','Workflow'],['codeRobot',t('Flujo del robot','Robot workflow'),'Bot','',!sel||chosen.size!==1],null,
  ['source',t('Código de escena · USDA','Scene source · USDA'),'FileCode2'],['codeEquations',t('Ecuaciones FMI','FMI equations'),'ChartSpline'],['codeC',t('Ejemplo de C generado','Generated C example'),'FileCode2'],null,
  ['codeGuide',t('Guía de programación','Programming guide'),'Compass']],
 Archivo:[['new','Nueva escena','FilePlus2','Ctrl+N'],['open','Abrir archivos…','FolderOpen','Ctrl+O'],['folder','Abrir carpeta…','FolderTree'],['wiring','Cableado eléctrico · EPLAN…','Cable'],['compatibility','OpenUSD e Isaac Sim…','Layers'],['demo','Brazo de ejemplo','Bot'],['factory','Fábrica Nova Cola','Factory'],['physical','Physical AI · Cámara y robot','Bot'],null,['save','Guardar como…','Save','Ctrl+S'],['source','Editar código USDA','FileCode2'],['png','Captura PNG','Image']],
 Edición:[['objectSnap',t('Ajustar objetos','Snap objects'),'Magnet','⇧ S'],['undo','Deshacer','Undo2','Ctrl+Z',!stack.length],['redo','Rehacer','Redo2','Ctrl+Y',!future.length],null,['duplicate','Duplicar','Copy','Ctrl+D',!sel],['rename','Renombrar','Pencil','F2',!sel],['delete','Eliminar','Trash2','Supr',!sel]],
 Física:[['simulate',sim?'Detener simulación':'Simular física',sim?'Square':'Play','⇧ Espacio'],['freeSim','Simular sin control de ejes','Activity'],['behavior',t('Editar física…','Edit physics…'),'Settings2','',chosen.size!==1],['soft','Cuerpos blandos','Shapes'],['effectors','Herramientas del robot','Grab'],['physicalAI','Physical AI','ScanEye'],['joint','Añadir articulación…','Waypoints'],['conveyor','Cinta transportadora…','MoveHorizontal'],['beltDemo','Prueba de transporte','Package'],['clamp','Clamp · Anclaje…','Link2'],['safety','Revisión de seguridad…','ShieldCheck','Alt+S'],['gravity','Ajustes de simulación','Settings2'],...(doc.factory?[null,['wallTest','Impacto con tres muros','Zap'],['tankTest','Cuba de agua','Droplets'],['fillTest','Llenado de botellas','GlassWater'],['packTest','Encajonado y flejado','Package'],['strapTest','Detalle de flejadora','Box'], ['flexTest','Paso por cortina','Layers'],['flexSettings','Material de la cortina…','SlidersHorizontal']]:[])],
 Vista:[['reach','Alcance de robots…','Radar'],['lighting','Iluminación','Sun'],['focus','Enfocar selección','Scan','F'],['home','Encuadrar escena','ScanLine','Inicio'],['grid','Cuadrícula','Grid3X3','G'],['expand','Maximizar visor','Maximize','Tab'],['quality','Calidad del visor','Settings2'],['ambient',t('Oclusión ambiental','Ambient occlusion'),'Moon'],['rays',view.liveRays?'Desactivar rayos en vivo':'Rayos en vivo · pantalla','ScanLine'],['trace','Render CPU o GPU…','Eclipse'],['png','Captura PNG','Image']],
 Ayuda:[['quickguide','Guía rápida','Compass'],['gallery','Galería de demos','Images'],['help','Controles y atajos','Keyboard','?'],['about','Acerca de Axis','Info']],
 camera:[['takePhoto','Tomar foto','Camera'],['lastPhoto','Ver última foto','Image','',!photoUI?.available()],null,['perspective','Perspectiva','Box'],['ortho','Ortográfica','Square'],null,['front','Frontal','Square','1'],['side','Derecha','Square','3'],['top','Superior','Square','7'],['home','Vista inicial','Home'],...Array.from(map.values()).filter(o=>kind(o)==='Camera').map(o=>['cam-'+o.uuid,label(o),'Video'])],
 space:[['world','Global','Globe2'],['local','Local','Box']],
 filter:[['all','Todos los objetos','List'],['meshes','Mallas','Box'],['bodies','Cuerpos rígidos','Cuboid'],['deformables',t('Deformables','Deformable bodies'),'CircleDot'],['sources',t('Agua, humo y partículas','Water, smoke and particles'),'Droplets'],['joints','Articulaciones','Waypoints'],['robots',t('Robots con flujo','Workflow robots'),'Bot']],
 fps:[...[.25,.45,1,2].map(n=>['rate-'+n,'Reproducir a '+String(n).replace('.',',')+'×',rate===n?'Check':'Gauge']),null,...[24,25,30,48,60].map(f=>['fps-'+f,f+' fps',doc.fps===f?'Check':'Clock'])],
 quality:[['normal','Alta calidad',view.low?'Monitor':'Check'],['fast','Rendimiento',view.low?'Check':'Zap']],
 more:[['focus','Enfocar','Scan','F',!sel],['hide','Mostrar u ocultar','Eye','H',!sel],['reset','Restablecer transformación','RotateCcw','',!sel],null,['joint','Añadir articulación…','Waypoints'],['duplicate','Duplicar','Copy','Ctrl+D',!sel],['rename','Renombrar','Pencil','F2',!sel],['delete','Eliminar','Trash2','Supr',!sel]]
 }
 return list[a]
}
const shapes=[['cube','Cubo','Box'],['sphere','Esfera','Circle'],['cylinder','Cilindro','Cylinder'],['cone','Cono','Cone'],['plane','Plano','Square'],['torus','Toroide','Donut']]
const tools=[['select','MousePointer2','Seleccionar (Q)'],['translate','Move','Mover (W)'],['rotate','Rotate3D','Rotar (E)'],['scale','Scale3D','Escalar (R)'],null,['snap','Grid2X2','Ajustar a incrementos (S)'],['focus','Scan','Enfocar selección (F)'],['add','Plus','Añadir (Mayús+A)']]
function setup(){
 $$('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.i)))
 $('#nav').innerHTML=['Archivo','Edición','Añadir','Física','Código','Vista','Ayuda'].map(n=>act(n,n)).join('')+act('compact','','Menu','compact')
 function pathLabel(){
  const button=$('#openPath')
  button.title=t('Trayectoria del robot','Robot path')
  button.setAttribute('aria-label',button.title)
  button.lastChild.textContent=t('Trayectoria','Path')
 }
 pathLabel();document.addEventListener('easy-twin-language',pathLabel)
 $('#tools').innerHTML=tools.map(t=>t?`<button data-act="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${icon(t[1])}</button>`:'<i></i>').join('')+act('panelL','','ListTree','mobileL')+act('panelR','','SlidersHorizontal','mobileR')
 document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target))popup.hidden=true})
 document.addEventListener('click',e=>{
  if(visitMode||walkUI?.active)return
  const b=e.target.closest('[data-act]')
  if(b&&!b.disabled){popup.hidden=true;route(b.dataset.act,b)}
 })
 function pickObject(o,e){
  if(pathUI)return
  if(visitMode||walkUI?.active||view.wiringOnly)return
  if(snapUI?.pick(o,view.pickedFace))return
  const station=stationUI?.pick(),panda=pandaUI?.pick()
  const hit=softUI?.pick(e)??panda??station??o
  if(e?.type==='contextmenu')return treeContext(hit,e)
  selectRow(hit,e)
 }
 view=new Viewer($('#view'),{
  pick:pickObject,
  before:()=>{pause();bookmark=snapshot()},
  after:()=>{if(bookmark){markTransform();commit(bookmark);bookmark=null}},
  move:()=>{updateTF();view.invalidate()},
  context:(o,e)=>{
   if(visitMode||walkUI?.active)return
   treeContext(softUI?.pick(e)??pandaUI?.pick()??stationUI?.pick()??o,e)
  }
 })
 toggleAmbient=mountAmbient(view,icon)
 recordUI=mountRecorder({view,download,notice,icon,scene:()=>doc,blocked:()=>!!trace||busy||visitMode})
 $('#axes').onclick=e=>{let a=e.target.closest('[data-axis]');if(a)view.orient(a.dataset.axis)}
 $('#filter').oninput=renderTree
 $('#files').onchange=$('#folder').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';openFiles(files)}
 for(const type of ['dragenter','dragover'])document.addEventListener(type,e=>{e.preventDefault();if(visitMode||walkUI?.active||pathUI)return;if(!sim&&!busy&&!trace&&e.dataTransfer.types.includes('Files'))$('#drop').hidden=false;else if(e.dataTransfer.types.includes('application/x-axis-asset'))e.dataTransfer.dropEffect='copy'})
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true})
 document.addEventListener('drop',async e=>{e.preventDefault();$('#drop').hidden=true;if(visitMode||walkUI?.active||pathUI||sim||busy||trace)return;const asset=e.dataTransfer.getData('application/x-axis-asset');if(asset){if($('#view').contains(e.target))insertAsset(+asset,dropPosition(e));return}try{const f=await collectDrop(e.dataTransfer);if(f.length)confirmReplace(()=>openFiles(f))}catch(e){error(e)}})
 footprints=makeFootprints(view)
 domes=createDomes({view,current:()=>({doc,map})})
 document.addEventListener('keydown',keyDown)
 for(const handle of $$('.resize'))handle.onpointerdown=e=>{
  const a=handle.dataset.size
  handle.setPointerCapture(e.pointerId)
  handle.onpointermove=t=>{
   const n=a==='time'?Math.min(innerHeight*.48,Math.max(90,innerHeight-t.clientY-28)):Math.max(a==='left'?192:251,Math.min(innerWidth*.33,a==='left'?t.clientX:innerWidth-t.clientX))
   document.body.style.setProperty('--'+a,n+'px')
  }
  handle.onpointerup=handle.onpointercancel=()=>handle.onpointermove=null
 }
 const ticks=$('#ticks')
 ticks.onpointerdown=e=>{
  if(sim)return
  pause();ticks.setPointerCapture(e.pointerId)
  const seek=t=>{const r=ticks.getBoundingClientRect();setFrame(Math.round(doc.start+(doc.end-doc.start)*(t.clientX-r.left)/r.width))}
  ticks.onpointermove=seek;ticks.onpointerup=ticks.onpointercancel=()=>ticks.onpointermove=null;seek(e)
 }
 $('#frame').onchange=e=>{pause();setFrame(+e.target.value)}
 $('#end').onchange=e=>edit(()=>{doc.end=Math.max(doc.start+1,Math.min(1e6,Math.round(+e.target.value)));frame=Math.min(frame,doc.end)})
 new ResizeObserver(()=>{if(doc)timeline()}).observe(ticks)
 if(view.software)$('#gpu').textContent='Visor CPU'
 view.lighting.warn=notice
 const options=new URLSearchParams(visitMode?'walk=1&play=0':location.search)
 const welcome=!options.has('demo')&&!options.has('program')
 const factoryRequested=welcome||options.get('demo')==='factory'||['operario','r03'].includes(options.get('program'))
 if(factoryRequested){
  const root=group('');group('World',root)
  install({name:'Nova_Cola_Linea_07.usda',root,axis:'Z',unit:1,start:0,end:240,fps:24})
 }else if(['empty','snap'].includes(options.get('demo')))emptyScene()
 else{
  const arm=assembly()
  if(showPathObstacle(options)){
   const post=new T.Mesh(new T.BoxGeometry(.14,.14,2.30),material(['Signal red','#dc4051',.15,.42]))
   post.position.set(.85,-1.42,1.15)
   post.name=t('Poste','Post');post.userData.kind='Mesh'
   post.castShadow=post.receiveShadow=true;arm.root.children[0].add(post)
  }
  install(arm)
 }
 machineUI=machiningPanel({$,icon,esc,state:cncState,openCycle:step=>replayCNC(step).catch(error),focus:index=>station(index)})
 dispatchUI=dispatchPanel({$,esc,icon,state:dispatchState,replay:()=>replayPallets().catch(error)})
 processUI=processPanel({$,icon,esc,view,config:curtainEditor,ride:f=>plantModule.followCase(view,f),replay:(key,slow,detail)=>processReplay(key,slow,detail).catch(error)})
 $('#waterButton').onclick=()=>processReplay('tank').catch(error)
 $('#impact').onclick=()=>impact().catch(error)
 walkUI=mountWalk({view,icon,notice,visitToken,playing:()=>play,playback,pause:()=>pause(true),getPilot:()=>pilotUI,context:walkContext,prepare:()=>{
  if(!doc.factory||sim||trace||busy)throw Error('Abre la fábrica fuera de Simular y del render.')
  softUI?.close();safetyUI?.reset();wiringUI?.restoreView()
  pilotUI?.stopVoice()
  setTour(false);trackDriver=false
  if(preview?.trial){pause();station(0)}
  machineUI?.show(false);processUI?.close();dispatchUI?.open(false)
 }})
 visitToken=''
 $('#tourPlay').onclick=()=>setTour(!visiting)
 $('#station').onchange=e=>{
  changeStation(+e.target.value)
 }
 view.renderer.domElement.addEventListener('pointerdown',()=>{trackDriver=false;machineUI.manual();processUI.manual();if(visiting)setTour(false)})
 const panel=options.get('panel')
 const boot=async()=>{
  if(!visitMode&&!factoryRequested&&['1','safety','programming','function-block','c-source','usda'].includes(options.get('guide')))return openTour(options.get('guide'))
  if(options.get('demo')==='snap'&&!visitMode)return snapPractice()
  if(options.get('demo')==='conveyor')return conveyorDemo(options.get('play')!=='0')
  if(factoryRequested){
   const auto=welcome&&!view.software&&!options.has('model')&&!options.has('gallery')&&!panel&&options.get('play')!=='0'
   await loadFactory(auto||options.get('play')==='1'||options.get('cables')==='1',options.get('tour')==='1',!visitMode&&showPathObstacle(options))
   if(!visitMode&&panel==='path')return editRobotPath(showPathObstacle(options)?'blocked':options.get('example')==='1')
   if(!visitMode&&(panel==='r03'||options.get('program')==='r03'))return r03UI.open(options.get('program')==='r03'?'line':'robot')
   if(!visitMode&&options.get('record')==='1')return recordUI.show(true)
   if(!visitMode&&panel==='isaac')return showCompatibility()
   if(!visitMode&&!options.has('walk')&&(['1','safety','programming','function-block','c-source','usda'].includes(options.get('guide'))||([...options.keys()].every(k=>k==='lang')&&!location.hash&&firstVisit()))){openTour(options.get('guide'));return}
   if(options.get('walk')==='1'){
    await walkUI.action({enabled:true})
    if(!visitMode&&options.has('guide'))walkUI.guide()
    return
   }
   if(options.has('reach')){
    pause();startAt(3,252)
    // Both palletizers and their tools must fit in the initial comparison.
    view.orbit.target.set(10,.1,.97)
    view.camera.position.set(5.15,-7,6.6).sub(view.orbit.target)
     .multiplyScalar(Math.max(1,1.52/view.camera.aspect)).add(view.orbit.target)
    view.orbit.update();view.invalidate()
    domes.set({all:true,enabled:true})
    return
   }
   if(options.has('operator')){
    const i=doc.operators.findIndex(job=>job.role===options.get('operator'))
    if(i>=0)return startAt(plantModule.views.length+i,doc.operators[i].frame)
   }
   if(options.has('people'))return peopleDemo(options.get('play')!=='0')
   if(options.has('pallet'))return startAt(29,0)
   if(options.has('forklift'))return startAt(30,0)
   if(options.has('guard'))return startAt(31,0)
   if(options.has('petin'))return startAt(32,136)
   if(options.has('conveyor'))return startAt(22,126)
   if(options.has('hmi'))return startAt(options.get('hmi')==='cnc'?25:24,options.get('hmi')==='cnc'?77:23)
   if(options.has('qa'))return startAt(26,41)
   if(options.has('label')){pause();return startAt(27,1020)}
   if(options.has('machines'))return startAt(28,26)
   if(options.has('detailView')){
    const index=plantModule.detailViews.findIndex(v=>v[4]===options.get('detailView'))
    if(index>=0)return startAt(plantModule.views.length+(doc.operators?.length||0)+index,26)
   }
   if(options.has('g2'))return startAt(23,466)
   if(processIndex(options.get('process')))return processReplay(options.get('process'),options.get('slow')==='1',options.get('detail')==='1')
   if(options.get('cables')==='1')return station(12)
   if(options.has('cnc'))return replayCNC(options.get('cnc'))
   if(options.get('pallets')==='1')return replayPallets()
   if(options.has('impact'))return impact({mode:modes.includes(options.get('impact'))?options.get('impact'):'all',slow:options.get('slow')==='1'})
  }
  if(!visitMode&&panel==='path')return editRobotPath(showPathObstacle(options)?'blocked':options.get('example')==='1')
  if(panel==='soft')return openSoft(options.get('mode'))
  if(panel==='station')return addStation()
  if(panel==='panda'){
   const tool=options.get('tool')
   await openPanda(options.get('mode')||'mezcla',tool,options.get('detail')==='1')
   if(tool==='catalog')endTools.open()
   return
  }
  if(panel==='signals')return signalsUI.action('signal.open',{})
  if(panel==='wiring'){
   await wiringUI.action(options.get('sample')==='1'?'wiring.demo':'wiring.open',{})
   if(options.get('only')==='1')await wiringUI.action('wiring.filter',{mode:'only'})
   return
  }
  if(panel==='safety'){
   const profile=options.get('profile')||'robots'
   if(options.has('locate')){
    safetyUI.action('safety.audit',{profile})
    return safetyUI.action('safety.locate',{index:+options.get('locate')})
   }
   if(options.get('run')==='1')return safetyUI.action('safety.audit',{profile})
   return safetyUI.open(profile)
  }
  if(!visitMode&&options.get('program')==='st')return flowUI.openST({example:options.get('example')==='simple'?'simple':'block'})
  if(panel==='clamp')return openClamps()
  if(panel==='copilot')return $('#openPilot').click()
  if(['layers','lighting','catalog','trace'].includes(panel))return route(panel,control(panel))
 }
 Promise.resolve().then(boot).catch(error)
 sampleViewport=viewportMeter($('#viewportFPS'),view.renderer.domElement)
 requestAnimationFrame(animate)
}
function showPathObstacle(options){
 return ['arm','factory'].includes(options.get('demo'))&&options.get('panel')==='path'&&options.get('example')==='blocked'
}
function emptyScene(){
 const root=group('');group('World',root)
 install({name:t('Sin_titulo.usda','Untitled.usda'),root,axis:'Z',unit:1,start:0,end:240,fps:24})
}
function install(data){
 pathUI?.dispose();pathUI=null
 snapUI?.close()
 if(data.demo||data.factory)markSample(data.root,!!data.factory)
 flowUI?.reset()
 chosen.clear();rangeStart=null
 softUI?.close()
 r03UI?.close(false)
 stationUI?.reset()
 pandaUI?.reset()
 walkUI?.stop()
 safetyUI?.reset();wiringUI?.reset();domes?.reset();photoUI?.reset()
 stopSim();pause();doc=data;rate=data.factory ? .45 : 1
 dispatchUI?.open(false);processUI?.close();$('#waterButton').hidden=!data.tank
 machineUI?.show(false);$('#cncButton').hidden=!data.cnc
 $('#palletButton').hidden=!data.logistics
 $('#tour').hidden=!data.factory;visiting=false;camIndex=0;trackDriver=false
 if(data.factory)contacts()
 doc.gravity??=9.81/doc.unit;doc.ground??=true;doc.root.traverse(o=>{o.userData.initial??=pose(o)})
 frame=doc.start;plantAO?.dispose();view.load(doc)
 plantAO=doc.factory?plantModule.factoryShadows?.(view):null
 signalsUI?.reset();modelsUI?.sceneChange()
 stack=[];future=[];revision=saved=0;map.clear();expanded.clear()
 mixer=null;playingClips=[]
 if(doc.root.animations?.length){
  mixer=new T.AnimationMixer(doc.root)
  playingClips=doc.root.animations.map(c=>mixer.clipAction(c))
  for(const a of playingClips){a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()}
 }
 treeMode='tree';filter='';$('#filter').value=''
 sel=data.factory?null:(data.selected||doc.root.children[0]||null)
 for(const c of doc.root.children){expanded.add(c.uuid);if(doc.demo)expanded.add(c.children[0].uuid)}
 view.setSnap(view.snap);$('#vname').textContent='Perspectiva'
 view.floor.visible=!doc.factory;view.grid.visible=!doc.factory
 refresh();setFrame(frame);document.title=sampleFile(doc)+' · Easy Twin'
 if(doc.factory){
  $('#station').innerHTML=cameraList().map(([n],i)=>'<option value="'+i+'">'+esc(n)+'</option>').join('')
  station(0);setTour(false)
 }
 $('#engine').textContent=doc.engine||(canNative()?'OpenUSD':'USD · Compatible')
 $('#units').textContent='Eje '+doc.axis+' · '+(doc.unit===1?'Metros':doc.unit===.01?'Centímetros':doc.unit===.001?'Milímetros':doc.unit+' m/ud')
}
// Key sets are immutable between edits. History can share factory tracks.
function cloneMetadata({keys,...rest}){
 const copy=structuredClone(rest)
 if(keys)copy.keys=keys
 return copy
}
function snapshot(){
 const rows=arr(doc.root).map(o=>[o,o.parent,o.name,o.visible,pose(o),cloneMetadata(o.userData),o.realMat||o.material,o.isLight?[o.intensity,o.color.getHex()]:null,o.geometry])
 const {end,fps,gravity,ground,gravityEdit}=doc
 return {rows,sel,chosen:[...chosen],curtain:curtainConfig(),rev:revision,settings:{end,fps,gravity,ground,gravityEdit,lighting:structuredClone(doc.lighting)},removed:[...(doc.removed||[])]}
}
function restore(src,dst){
 snapUI?.close()
 if(!src.length||sim)return
 if(r03UI?.active)r03UI.close()
 pause();dst.push(snapshot());let a=src.pop()
 doc.root.clear()
 for(const [o,p,n,v,t,u,m,light,geometry] of a.rows){
  o.clear();p.add(o);o.name=n;o.visible=v;applyPose(o,t);o.userData=u
  if(o.isMesh){delete o.realMat;o.material=m;o.geometry=geometry}
  if(light){o.intensity=light[0];o.color.set(light[1])}
 }
 if(a.curtain&&doc.curtain){doc.curtain.configure(a.curtain);doc.curtain.reset()}
 revision=a.rev;doc.removed=a.removed;Object.assign(doc,a.settings);sel=a.sel;chosen=new Set(a.chosen);view.setShading(view.shade);refresh()
}
function commit(s,fast=false){
 stack.push(s);if(stack.length>60)stack.shift();future=[];revision=++counter
 if(fast){header();view.invalidate();renderPresets()}else refresh()
}
function edit(f,fast=false){
 snapUI?.close()
 if(r03UI?.active)r03UI.close()
 if(sim){notice('Detén la simulación para editar.');return}
 pause();const s=snapshot();if(f()===false)return
 commit(s,fast)
}
function header(){
 $('#filename').innerHTML=icon('FileBox')+'<span>'+esc(sampleFile(doc))+(revision===saved?'':' •')+'</span>'
 control('undo').disabled=!stack.length||!!sim;control('redo').disabled=!future.length||!!sim
}
function clampOptions(){return {up:doc.axis,unit:doc.unit,handPose}}
function updatePeople(){
 doc.line?.step?.(frame)
 for(const actor of people)if(!actor.userData.operator?.auto)posePerson(actor,(frame-doc.start)/doc.fps)
 for(const j of doc.operators||[]){
  if(j.actor.userData.operator?.auto&&map.has(j.actor.uuid))j.update(frame)
  else j.release?.()
 }
 if(clamps?.size)clamps.update()
 footprints?.update()
}
function jobList(){
 return (doc.operators||[]).filter(job=>map.get(job.actor.uuid)===job.actor).map(j=>({...j.status(),id:j.actor.uuid,role:j.role,name:label(j.actor),camera:plantModule.views.length+doc.operators.indexOf(j)}))
}
function refresh(){
 savedPath?.dispose();savedPath=null
 view.lighting.rebuild(doc)
 header()
 map=new Map(arr(doc.root).map(o=>[o.uuid,o]))
 robots=null
 softUI?.refresh()
 stationUI?.refresh()
 pandaUI?.refresh()
 endTools?.refresh()
 flowUI?.refresh()
 moving=[...map.values()].filter(o=>{
  if(!o.userData.keys?.length)return false
  for(let a=o;a;a=a.parent)if(a.userData.clampDetached)return false
  return true
 })
 people=[...map.values()].filter(o=>o.userData.person)
 footprints?.reset(people)
 wiringUI?.refresh();domes?.refresh()
 clamps=bindClamps(map,clampOptions())
 updatePeople()
 sceneStats()
 view.setShading(view.shade)
 select(sel,chosen.has(sel)?[...chosen].filter(o=>map.has(o.uuid)):null);timeline();toolState();if(!$('#mixer').hidden)renderLights()
}
function sceneStats(){
 let n=0,f=0
 for(const root of [doc.root,view.softRoot,view.pandaRoot,view.aiRoot,view.effectorRoot])
  root?.traverseVisible(o=>{if(o.isMesh){n++;f+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3}})
 $('#stats').textContent=n+' mallas  ·  '+Math.round(f).toLocaleString('es-ES')+' triángulos'
}
function select(o,multiple){
 snapUI?.close()
 if(r03UI?.active&&(stationUI.active||o?.userData.aiStation)&&o!==stationUI.active)r03UI.close()
 if(sel!==o)$('#inspector').scrollTop=0
 chosen=new Set(Array.isArray(multiple)?multiple:o?[o]:[])
 if(!multiple)rangeStart=o
 sel=o
 const j=o?.userData.joint
 const parts=chosen.size>1?[...chosen]:j?[map.get(j.a),map.get(j.b)].filter(Boolean):null
 view.select(chosen.size>1?null:o,parts)
 softUI?.onSelect(o)
 renderTree();inspector();renderPresets();timeline()
 const crumbs=[]
 for(let a=o;a&&a!==doc.root;a=a.parent)crumbs.unshift(act('sel-'+a.uuid,esc(label(a))))
 $('#crumb').innerHTML=crumbs.length?icon('Box')+crumbs.join(icon('ChevronRight')):''
}
function selectRow(o,e,toggle=false){
 if(!o||!e)return select(o)
 if(e.shiftKey&&rangeStart){
  const visible=$$('#tree .row').map(row=>map.get(row.dataset.id))
  const a=visible.indexOf(rangeStart),b=visible.indexOf(o)
  if(a>=0&&b>=0){
   const range=visible.slice(Math.min(a,b),Math.max(a,b)+1)
   return select(o,a>b?range.reverse():range)
  }
 }
 if(toggle||e.ctrlKey||e.metaKey){
  const next=new Set(chosen)
  if(o!==sceneWorld())next.delete(sceneWorld())
  if(next.has(o))next.delete(o);else next.add(o)
  const items=[...next]
  rangeStart=items.at(-1)
  select(rangeStart||null,items)
 }else select(o)
}
function objIcon(o){
 if(o.userData.medium)return icon(({water:'Droplets',smoke:'Cloud',particles:'Sparkles'})[o.userData.medium.type],16,'#7ecce7')
 if(o.userData.deformable)return icon('CircleDot',16,'#ffa466')
 if(o.userData.aiStation||o.userData.pandaCell)return icon('Bot',16,'#f9b566')
 if(o.userData.softBody)return icon('Shapes',16,'#f9b566')
 const [k,c]=o.userData.joint?['Waypoints','#ce9cf4']:o.userData.light?[lights[o.userData.light.type][2],'#ffd275']:o.isLight?['Lightbulb','#ffd275']:kind(o)==='Camera'?['Video','#b499fc']:o.userData.part||o.isMesh?['Box','#8eb5ed']:o===doc.root.children[0]?['Globe2','#b0bfd7']:o.userData.articulation?['Boxes','#f9b566']:['Folder','#d4b176']
 return icon(k,16,c)
}
function renderTree(){
 const el=$('#tree'),pos=el.scrollTop
 for(let a of ['tree','layers'])control(a).classList.toggle('active',treeMode===a)
 $('.find').hidden=treeMode==='layers'
 $('#treeHint').hidden=treeMode==='layers'
 $('#treeHint').innerHTML=chosen.size>1?canJoinSelection()?act('joint',t('Crear articulación','Create joint'),'Waypoints'):act('clearSelection',t('Quitar selección','Clear selection')+' · '+chosen.size,'X'):t('Ctrl / ⌘ + clic para seleccionar varias piezas','Ctrl / ⌘ click to select multiple parts')
 el.oncontextmenu=null;el.onclick=null
 if(treeMode==='layers'){
  el.innerHTML=`<div class="empty">${act('source','Editar USDA','FileCode2','wide')}${act('compatibility','OpenUSD e Isaac Sim…','Layers','wide')}<h4>Capas de la escena</h4>${icon('Layers')} Ediciones de Axis<br>${(doc.layers||[doc.name]).map(n=>'<p>'+esc(n)+'</p>').join('')}${doc.variants?.length?'<h4>Variantes</h4>'+doc.variants.map((v,i)=>' <p>'+esc(v.primName)+' · '+esc(v.setName)+selectHtml('variant'+i,v.variantNames.map(a=>[a,a]),v.selection)+'</p>').join(''):''}${doc.warnings?.length?'<h4 class="orange">Avisos</h4>'+doc.warnings.map(x=>'<p>'+esc(x)+'</p>').join(''):''}</div>`
  doc.variants?.forEach((v,i)=>{$('#variant'+i).onchange=e=>{const n=e.target.value;e.target.value=v.selection;confirmReplace(()=>run('Componiendo la variante…',async()=>{await loadSource(doc.source,doc.variants.map((a,j)=>j===i?{...a,selection:n}:a));revision=++counter;header()}))}})
  return
 }
 const q=$('#filter').value.trim().toLowerCase(),search=q||filter
 let html=''
 function row(o,d){
  if(search&&(!(label(o)+' '+o.name).toLowerCase().includes(q)||(filter==='meshes'&&!o.isMesh)||(filter==='bodies'&&(!o.userData.body||o.userData.deformable))||
   (filter==='deformables'&&!o.userData.deformable)||(filter==='sources'&&!o.userData.medium)||
   (filter==='robots'&&robotFor(o)?.object!==o)||(filter==='joints'&&!o.userData.joint)))return
  const can=o.children.length&&!search,open=expanded.has(o.uuid)
  html+=`<div role="treeitem" aria-selected="${chosen.has(o)}" class="row ${chosen.has(o)?'sel':''} ${o.visible?'':'off'}" style="padding-left:${10+d*15}px" data-id="${o.uuid}" title="${esc(label(o))} · ${esc(kind(o))}">${Array.from({length:d},(_,i)=>'<b class="twig" style="left:'+(19+i*15)+'px"></b>').join('')}<button data-act="fold-${o.uuid}" ${can?'':'style="visibility:hidden"'}>${icon(open?'ChevronDown':'ChevronRight',13)}</button>${objIcon(o)}<span>${esc(label(o))}</span><button class="mark" aria-label="${t('Alternar selección','Toggle selection')}" aria-pressed="${chosen.has(o)}">${icon(chosen.has(o)?'SquareCheck':'Square')}</button>${act('eye-'+o.uuid,'',o.visible?'Eye':'EyeOff','eye')}</div>`
  if(open&&can)o.children.forEach(c=>row(c,d+1))
 }
 if(search)map.forEach(o=>row(o,0));else doc.root.children.forEach(o=>row(o,0))
 el.innerHTML=html||'<div class="empty">Sin objetos</div>';el.scrollTop=pos
 el.onclick=e=>{
  const mark=e.target.closest('button.mark')
  if(sim||trace||busy||!mark&&e.target.closest('button'))return
  const o=map.get(e.target.closest('.row')?.dataset.id)
  if(o&&!snapUI?.pick(o))selectRow(o,e,!!mark)
 }
 snapUI?.setMark()
 el.oncontextmenu=e=>{e.preventDefault();if(!sim&&!trace&&!busy)treeContext(map.get(e.target.closest('.row')?.dataset.id),e)}
}
const ball=(color,met)=>`<span class="ball ${met>.71?'metal':''}" style="--c:${color}"></span>`
function renderPresets(){
 const m=groupMat(sel)
 $('#presets').innerHTML=(lib==='swatches'?presets.slice(0,6):shapes).map(([n,c,t],i)=>lib==='swatches'?act('mat-'+i,'<div>'+ball(c,t)+'</div>'+n,'',m?.name===n?'chosen':''):act('add-'+n,'<div>'+icon(t,27)+'</div>'+c)).join('')
 control('swatches').classList.toggle('active',lib==='swatches');control('prims').classList.toggle('active',lib==='prims')
}
function toolState(){
 for(const n of ['select','translate','rotate','scale','wire','solid','material'])control(n).classList.toggle('active',n===view.mode||n===view.shade)
 control('snap').classList.toggle('on',!!view.snap)
 control('grid').style.opacity=view.grid.visible?'1':'.47'
}
const num=(id,v,st=.01,mi='',ma='')=>`<input type="number" step="${st}" min="${mi}" max="${ma}" id="${id}" value="${fmt(v)}">`
const selectHtml=(id,options,value)=>`<select id="${id}">${options.map(([k,l])=>`<option value="${esc(k)}" ${value===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`
const field=(l,c)=>`<div class="field"><label>${l}</label><div>${c}</div></div>`
const toggle=(l,a,b)=>`<div class="field single"><label>${l}</label><button data-act="${a}" class="switch ${b?'on':''}" role="switch" aria-label="${l}" aria-checked="${!!b}"></button></div>`
const block=(n,title,html,extra='')=>`<section class="block ${sections.has(n)?'collapsed':''}"><div class="heading">${act('section-'+n,title,sections.has(n)?'ChevronRight':'ChevronDown')}${extra}</div><div class="body">${html}</div></section>`
const slider=(id,v,min=0,max=1,st=.01)=>`<div class="pair"><input type="range" min="${min}" max="${max}" step="${st}" id="s${id}" value="${v}" style="--ratio:${(v-min)/(max-min)*100}%">${num(id,v,st,min,max)}</div>`
const jointTypes=[['revolute','Revoluta'],['prismatic','Prismática'],['fixed','Fija'],['spherical','Esférica']]
const axOptions=['X','Y','Z'].map(x=>[x,x])
function tfVals(){return [sel.position.toArray(),sel.rotation.toArray().slice(0,3).map(T.MathUtils.radToDeg),sel.scale.toArray()]}
function updateTF(){if(sel)tfVals().forEach((v,i)=>v.forEach((x,j)=>{let n=$('#tf'+i+j);if(n)n.value=fmt(x)}))}
function watch(id,fn,fast=false){
 const el=$('#'+id);if(!el)return
 el.onchange=()=>{
  if(el.type==='number'&&!Number.isFinite(el.valueAsNumber)){inspector();return}
  const v=el.type==='number'?Math.max(el.min===''?-1e9:+el.min,Math.min(el.max===''?1e9:+el.max,+el.value)):el.value
  edit(()=>fn(v),fast)
 }
}
function markTransform(o=sel){
 if(!o)return
 o.userData.transformed=true
 const key=o.userData.keys?.find(k=>k.frame===frame)
 if(key)o.userData.keys=o.userData.keys.map(k=>k===key?{...key,...pose(o)}:k)
}
function paint(m){
 const old=groupMat(sel)
 if(!old){notice('Selecciona una malla o un grupo con geometría.');return false}
 sel.traverse(o=>{
  if(!o.isMesh)return
  const key=o.realMat?'realMat':'material',v=o[key]
  let hit=false
  const apply=x=>{if(sel.isMesh||x===old||x.name&&x.name===old.name){hit=true;return m}return x}
  o[key]=Array.isArray(v)?v.map(apply):apply(v)
  if(hit)o.userData.painted=true
 })
 return true
}
function inspector(){
 if(sim&&robot)return
 const container=$('#inspector'),top=container.scrollTop
 if(chosen.size>1){container.innerHTML=multiplePanel([...chosen],canJoinSelection(),{act,esc,label});return}
 if(!sel||sel===sceneWorld()&&!sel.children.length){container.innerHTML=gettingStarted(act,map.size<=1);return}
 const o=sel,u=o.userData,j=u.joint,b=u.body,m=groupMat(o),reach=domes?.forObject(o)
 let html=`<div class="name">${objIcon(o)}<input id="objname" aria-label="Nombre del objeto" value="${esc(label(o))}"><span class="badge" title="${esc(kind(o))}">${esc(j?'Joint':kind(o))}</span></div>`
 const owner=robotFor(o)
 if(owner&&!j)html+=block('workflow',t('Flujo del robot','Robot workflow'),
  '<div class="info" translate="no">'+esc(owner.label)+' · '+esc(owner.object.userData.robotFlow?.name||t('Plantilla','Template'))+'</div>'+
  act('robotPath',t('Trayectoria del robot','Robot path')+(owner.object.userData.robotPath?' · '+owner.object.userData.robotPath.points.length:''),'Route','wide')+
  (owner.object.userData.robotPath?act('pathFlow',t('Flujo de trayectoria','Path workflow'),'Workflow','wide authorPrimary'):'')+
  (owner.object.userData.robotPath?act('showRobotPath',hiddenPaths.has(owner.object)?t('Mostrar trayectoria','Show path'):t('Ocultar trayectoria','Hide path'),hiddenPaths.has(owner.object)?'Eye':'EyeOff','wide'):'')+
  act('robotFlow',owner.object.userData.robotFlow?t('Editar flujo','Edit workflow'):t('Abrir flujo con IA','Open AI workflow'),'Workflow','wide authorPrimary')+
  (owner.object.userData.robotFlow?'':act('blankFlow',t('Nuevo flujo vacío','New blank workflow'),'Plus','wide')))
 html+=endTools?.info(o)||''
 if(u.pandaCell)html+=block('panda','Panda · Physical AI',
  '<div id="pandaToolState" translate="no" role="status"></div><div class="info">D405 · 640 × 480</div>'+
  '<canvas id="pandaFeed" aria-label="Cámara de muñeca del Panda" width="320" height="240" style="width:100%"></canvas>'+
  '<img id="pandaPhoto" alt="Cámara de muñeca del Panda" style="width:100%" hidden>'+
  act('openPanda','Abrir flujo Panda','Workflow','wide')+
  act('followTool','Seguir la pinza','Scan','wide')+
  act('shufflePanda','Mezclar piezas','Boxes','wide')+act('resetPanda','Reiniciar Panda','RotateCcw','wide'))
 if(owner?.kind==='r03'&&!owner.object.userData.aiStation)html+=act('r03','R03 · Physical AI','ScanEye','btn accent r03-launch')
 if(!j){
  const options=physicsOptions(o,sceneWorld()),related=relatedJoints(o)
  if(options.length)html+=physicsPanel(o,options,related.length>0,doc,{act,block,field,selectHtml,num,slider})
  if(related.length)html+=block('relations','Articulaciones',related.map(x=>act('sel-'+x.uuid,esc(label(x)),'Waypoints','wide')).join(''))
  html+=block('tf','Transformación',tfVals().map((v,i)=>`<div class="field tf"><label>${['Posición','Rotación','Escala'][i]}${i===2?act('linked','',linked?'Link2':'Unlink2',linked?'on':''):''}<small>${[doc.unit===1?'m':doc.unit===.01?'cm':doc.unit===.001?'mm':'ud','°',''][i]}</small></label><div class="xyz">${v.map((x,j)=>'<span><em>'+'XYZ'[j]+'</em>'+num('tf'+i+j,x,i===1?1:.01)+'</span>').join('')}</div></div>`).join(''),'<button data-act="reset" title="Restablecer transformación">'+icon('RotateCcw')+'</button>')
  if(u.person)html+=block('person','Persona',field('Altura con casco',Math.round(u.person.height*100)+' cm')+(u.operator?field('Puesto',esc(jobList().find(j=>j.id===sel.uuid)?.task||'Manual'))+act('personTask',u.operator.auto?'Tomar control manual':'Volver al puesto','HardHat','btn muted'):'')+act('person','Editar persona y movimiento','PersonStanding','btn muted'))
  if(u.personPart==null&&!u.joint)html+=block('clamp','Anclaje',act('objectSnap',t('Ajustar objetos','Snap objects'),'Magnet','btn muted snapTool')+act('clamp',u.clamp?'Editar o soltar anclaje':'Anclar objeto…','Link2','btn muted'))
  if(m?.color&&!u.person){
   const col='#'+m.color.getHexString()
   const opts=presets.map(([n],i)=>[String(i),n])
   const idx=presets.findIndex(p=>p[0]===m.name)
   if(idx<0)opts.unshift(['-1',m.name&&m.name!=='Personalizado'?m.name:t('Personalizado','Custom')])
   html+=block('mat','Material',`<div class="pair">${ball(col,m.metalness)}${selectHtml('preset',opts,String(idx))}</div>`+field('Color base',`<div class="pair"><input type="color" id="color" value="${col}"><input type="text" id="hex" maxlength="7" value="${col.toUpperCase()}"></div>`)+field('Metálico',slider('metalness',m.metalness??0))+field('Rugosidad',slider('roughness',m.roughness??.6)),act('matmore','', 'Ellipsis'))
  }
  if(u.light)html+=lightFields(u.light)
   else if(o.isLight)html+=block('light','Luz',field('Intensidad',num('intensity',o.intensity,.1,0))+field('Color','<input type="color" id="lcolor" value="#'+o.color.getHexString()+'">'))
  if(reach)html+=block('reach','Alcance del robot',toggle('Mostrar cúpula','reachToggle',reach.enabled)+field('Radio estimado',reach.reach.toFixed(3).replace('.',',')+' m')+'<p class="info">'+esc(reach.method)+'. No delimita una zona segura.</p>')
  if(u.softBody)html+=block('physics','Física',act('soft','Editar cuerpo blando','Shapes','wide'))
  else if(u.aiStation)html+=block('physics','Estación FANUC',act('r03','R03 · Physical AI','ScanEye','wide'))
 }else{
  const can=['revolute','prismatic'].includes(j.type)
  if(jointHints[j.type])html+='<div id="jointHint" class="info">'+t(...jointHints[j.type])+'</div>'
  html+=block('joint','Articulación',toggle('Activa','jenable',j.enabled)+field('Tipo',selectHtml('jtype',jointTypes,j.type))+field('Cuerpo A',selectHtml('ja',bodyList(),j.a))+field('Cuerpo B',selectHtml('jb',bodyList(),j.b))+(can?field('Eje',selectHtml('jaxis',axOptions,j.axis))+field('Mínimo',num('jmin',j.min,.1))+field('Máximo',num('jmax',j.max,.1))+toggle('Motor','drive',j.drive)+(j.drive?field('Objetivo',num('target',j.target,.1,j.min,j.max)):''):'')+toggle('Colisión entre cuerpos','contact',j.contact)+act('simulate',sim?'Detener':'Simular física','Play','wide'))
  html+=block('anchors','Anclajes locales',[0,1].map(a=>`<div class="field tf"><label>Cuerpo ${'AB'[a]}</label><div class="xyz">${j['pos'+a].map((x,i)=>'<span><em>'+'XYZ'[i]+'</em>'+num('anchor'+a+i,x)+'</span>').join('')}</div></div>`).join('')+act('align','Alinear anclajes','Crosshair','wide'))
 }
 if(!u.medium&&!u.deformable&&!u.light&&!u.joint&&u.personPart==null&&!u.person&&(o.isMesh||o.userData.conveyor||o.children.length))html+=block('belt','Transporte',act('conveyor',conveyorParent(o)?.userData.conveyor?'Ajustar cinta transportadora':'Definir como cinta…','MoveHorizontal','wide'))
 if(u.catalog)html+=block('source','SimReady Central','<div class="info">'+esc(u.catalog.dataset)+' · '+esc(u.catalog.license)+'</div><a target="_blank" rel="noopener noreferrer" href="'+esc(u.catalog.url)+'">Origen en Hugging Face</a>')
 if(u.orig)html+=block('usd','OpenUSD','<div class="info">'+esc(u.orig)+'</div>'+act('source','Editar capa USDA','FileCode2','wide'))
 if(u.liquid)html+=block('water','Agua','<div class="info">La forma depende del fotograma y del movimiento del recipiente.</div>')
 if(u.flexible)html+=block('flex','Material flexible',act('flexSettings','Ajustar cortina','SlidersHorizontal','wide'))
 if(u.cable)html+=block('cable','Cableado','<div class="info">Ø '+fmt(u.diameterMM)+' mm · Flexión automática entre abrazaderas. Mueve los ejes del robot para cambiar el recorrido.</div>')
 if(o.isMesh&&!u.cable&&!u.flexible&&!u.liquid&&!o.isSkinnedMesh&&!o.isInstancedMesh&&(!u.orig||kind(o)==='Mesh')){
  const tri=view.pickedFace?.object===o?view.pickedFace.faceIndex:0
  html+=block('geo','Geometría',field('Triángulo',num('geoFace',tri,1,0,geometryInfo(o,{limit:0}).faces-1))+field('Distancia',num('geoDist',.1,.01))+'<button id="geoPush">Extruir región</button>'+field('Vértice',num('geoVertex',0,1,0))+field('Δ XYZ','<div class="triple">'+[0,1,2].map(i=>num('geo'+i,i===2?.1:0)).join('')+'</div>')+'<button id="geoMove">Mover vértice</button><div class="info">Alt + clic elige la cara de una malla. Índices desde cero.</div>')
 }
 container.innerHTML=html;container.scrollTop=top
 if($('#geoPush')){
  $('#geoPush').onclick=()=>execute('mesh.extrude',{id:o.uuid,face:+$('#geoFace').value,distance:+$('#geoDist').value}).catch(error)
  $('#geoMove').onclick=()=>execute('mesh.move',{id:o.uuid,indices:[+$('#geoVertex').value],delta:[0,1,2].map(i=>+$('#geo'+i).value)}).catch(error)
 }
 watch('objname',s=>{if(!s.trim())return;o.userData.label=s.trim();if(!u.orig)o.name=clean(s, o.parent, o)})
 for(let i=0;i<3;i++)for(let k=0;k<3;k++){
  watch('tf'+i+k,x=>{
   if(i===2&&linked)o.scale.multiplyScalar((x||.0001)/(o.scale.getComponent(k)||1))
   else o[['position','rotation','scale'][i]]['xyz'[k]]=i===1?T.MathUtils.degToRad(x):i===2?x||.0001:x
   markTransform()
  })
 }
 watch('preset',v=>paint(material(presets[+v])))
 const mutate=(k,v)=>{const a=groupMat(sel).clone();if(k==='color')a.color.set(v);else a[k]=v;a.name='Personalizado';paint(a)}
 watch('hex',v=>{if(/^#?[a-f0-9]{6}$/i.test(v))mutate('color','#'+v.replace('#',''))})
 watch('color',v=>mutate('color',v))
 if(u.light)watchLamp(o)
 watch('intensity',v=>{o.intensity=v;u.lightEdit=true});watch('lcolor',v=>{o.color.set(v);u.lightEdit=true})
 if(u.conveyor){if($('#mode'))$('#mode').querySelector('[value="dynamic"]').disabled=true;if($('#shape'))$('#shape').disabled=true}
 watch('behavior',v=>changePhysics(o,v,relatedJoints(o).length>0))
 if(u.medium)for(const k of [...Object.keys(mediaSpec[u.medium.type].limits),'color']){
  watch('medium-'+k,v=>{u.medium=mediaConfig({...u.medium,[k]:v})})
 }
 for(const k of ['mode','shape','mass','friction','bounce'])watch(k,v=>{b[k]=v;u.bodyEdit=true})
 for(const k of ['metalness','roughness','friction','bounce','stiffness','damping']){
  const range=$('#s'+k);if(!range)continue
  const change=v=>{
   if(k==='friction'||k==='bounce'){b[k]=v;u.bodyEdit=true}
   else if(k==='stiffness'||k==='damping'){u.deformable[k]=v;u.bodyEdit=true}
   else mutate(k,v)
  }
  if(k!=='friction'&&k!=='bounce')watch(k,change)
  let prev
  range.oninput=()=>{if(sim)return;pause();prev??=snapshot();change(+range.value);$('#'+k).value=range.value;range.style.setProperty('--ratio',range.value*100+'%');view.invalidate()}
  range.onchange=()=>{if(prev)commit(prev);prev=null}
 }
 for(const k of ['a','b','type','axis','min','max','target'])watch(k==='target'?k:'j'+k,v=>{
  if((k==='a'||k==='b')&&!checkPair(map.get(v),map.get(k==='a'?j.b:j.a))){notice('Elige dos cuerpos independientes.');return}
  if(k==='min'&&v>j.max||k==='max'&&v<j.min){notice('Revisa los límites.');return}
  if(k==='type'){
   if(v==='prismatic'||j.type==='prismatic'){j.max=v==='prismatic'?1/doc.unit:90;j.min=-j.max;j.target=0}
   if(v==='fixed'||v==='spherical')j.drive=false
   u.kind=jointType(v)
  }
  j[k]=v;u.jointEdit=true
  if(k==='a'||k==='b'){ensureBodies(j);align(j)}
  if(k==='type')u.kind=jointType(v)
 })
 for(let a of [0,1])for(let i of [0,1,2])watch('anchor'+a+i,v=>{j['pos'+a][i]=v;u.jointEdit=true})
}
function clean(name,p,except){
 const base=name.normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-zA-Z0-9_]/g,'_').replace(/^\d/,'_$&')||'Objeto'
 let i=1,n=base
 while(p.children.some(x=>x!==except&&x.name===n))n=base+'_'+(++i)
 return n
}
const sceneWorld=()=>doc.root.children.find(x=>x.name==='World'&&canContain(x))||doc.root
const baseRoot=()=>doc.root.children.find(x=>canContain(x)&&!x.userData.joint)||doc.root
const componentBlocked=()=>!!(sim||trace||busy||walkUI?.active||visitMode)
function prepareComponent(){
 if(componentBlocked())throw Error('Detén antes la simulación o el render.')
 if(r03UI?.active)r03UI.close()
 pause();trackDriver=false;wiringUI?.restoreView()
 machineUI?.show(false);processUI?.close();dispatchUI?.open(false)
 setSide('props');document.body.classList.remove('full')
 if(!cat.hidden)openCatalog()
}
function startSnap(objects){
 if(componentBlocked())return
 prepareComponent()
 flowUI?.open(false)
 $('#left').classList.remove('mobile')
 $('#right').classList.remove('mobile')
 if(innerWidth<=750)document.body.classList.remove('full')
 snapUI.open(objects);toolState()
}
function acceptSnap(a,b,next,attach){
 if(componentBlocked()||map.get(a.uuid)!==a||map.get(b.uuid)!==b||a.userData.operator?.auto||a.userData.clamp)
  throw Error(t('Suelta el anclaje de A o elige otra pieza.','Release the attachment on A or choose another part.'))
 const initial=pose(a),before=snapshot()
 applyPose(a,next);a.updateWorldMatrix(true,true)
 try{
  if(attach){
   attachClamp({map,target:a,anchor:b,mode:'rigid',keepOffset:true,...clampOptions()})
   delete a.userData.clampDetached
  }
 }catch(e){applyPose(a,initial);a.updateWorldMatrix(true,true);throw e}
 snapUI.close()
 markTransform(a);sel=a;chosen=new Set([a]);rangeStart=a
 commit(before)
 notice(attach?t('Ajustado y anclado. Ctrl+Z para deshacer.','Snapped and attached. Ctrl+Z to undo.'):t('Objetos ajustados. Ctrl+Z para deshacer.','Objects snapped. Ctrl+Z to undo.'))
}
function snapPractice(){
 if(componentBlocked())return
 prepareComponent()
 const p=baseRoot(),marker=new T.Object3D()
 placeCell(marker,doc,view,new T.Box3(new T.Vector3(-1.35,-.56,.02),new T.Vector3(1.16,.56,1.8)))
 const parts=lidAndTube(doc,marker.position)
 edit(()=>{
  doc.root.updateMatrixWorld(true)
  for(const o of parts){
   o.name=clean(o.name,p);p.attach(o)
   o.userData.initial=pose(o)
  }
  revealObject(parts[0]);chosen=new Set(parts);rangeStart=parts[0]
 })
 if(view.camera.isOrthographicCamera)view.setCamera('perspective')
 const center=marker.position.clone().addScaledVector(view.up,.93/doc.unit)
 const direction=new T.Vector3(.26,-1,.58).normalize().applyQuaternion(marker.quaternion)
 view.camera.position.copy(center).addScaledVector(direction,4.6/doc.unit*Math.max(1,1.1/view.camera.aspect))
 view.orbit.target.copy(center);view.orbit.update();view.invalidate()
 startSnap(parts)
}
async function openSoft(mode){
 try{
  flowUI?.open(false)
  if(isSoftMode(mode))await softUI.open(mode,true)
  else await softUI.open()
  toolState()
 }catch(e){error(e)}
}
async function addStation(signal){
 prepareComponent()
 softUI.close()
 const marker=await stationUI.insert(signal)
 const {running,next}=flowUI.status()
 if(!running&&!next)r03UI.open()
 return brief(marker)
}
function choosePanda(){
 dialog('Panda · Physical AI','<p>Elige la bandeja de piezas. El flujo se abrirá en el editor de esta escena.</p>'+field('Modo',selectHtml('pandaMode',pandaModes,'mezcla')),'Añadir Panda',()=>openPanda($('#pandaMode').value))
}
async function openPanda(mode,tool,detail=tool==='flex'){
 try{
  await pandaUI.open(mode)
  toolState()
  if(sel?.userData.pandaCell&&(['flex','vacuum'].includes(tool)||lookupTool(tool)))await pandaUI.change(sel,tool)
  if(sel?.userData.pandaCell&&detail)pandaUI.followTool()
 }catch(e){error(e)}
}
function addMarker(object){
 if(componentBlocked())throw Error('Detén antes la simulación o el render.')
 edit(()=>{
  const parent=baseRoot()
  object.name=clean(object.name,parent)
  parent.attach(object)
  object.userData.initial=pose(object)
  expanded.add(parent.uuid);sel=object
 })
 return object
}
function selectedPerson(){
 for(let o=sel;o;o=o.parent)if(o.userData.person)return o
 return null
}
function placeActor(actor,p,offset=0){
 const parent=baseRoot()
 actor.name=clean(p.name||actor.name,parent)
 actor.position.copy(view.orbit.target)
 if(doc.factory)actor.position.set(1.7+offset%9*1.04,-8.92+Math.floor(offset/9)*.92,0)
 else actor.position[doc.axis.toLowerCase()]=0
 doc.root.updateMatrixWorld(true)
 parent.worldToLocal(actor.position)
 parent.add(actor);expanded.add(parent.uuid)
 transformObject(actor,p)
}
async function applyPerson(p,old){
 if(old&&!old.userData.person)throw Error('Selecciona una persona.')
 if(p.height!=null&&(p.height<1.4||p.height>2.15))throw Error('Elige una altura entre 1,40 y 2,15 m.')
 const source=doc,stamp=revision,restorePlay=play
 const settings={...old?.userData.person,...p,axis:doc.axis,unit:doc.unit}
 if(old?.userData.operator&&settings.sex!==old.userData.person.sex)throw Error('Para elegir otro cuerpo crea una persona independiente del puesto.')
 const actor=!old||settings.sex!==old.userData.person.sex?await createPerson(settings):old
 if(source!==doc||stamp!==revision||sim||visitMode||walkUI?.active||trace||busy)throw Error('La escena ha cambiado. Vuelve a abrir Persona.')
 edit(()=>{
  if(!old)placeActor(actor,p,people.length)
  else if(old===actor){
   const job=doc.operators?.find(j=>j.actor===actor)
   if(job&&actor.userData.operator.auto)enableOperator(job,false)
   setPerson(actor,p)
  }
  else{
   const parent=old.parent
   actor.uuid=old.uuid;actor.name=old.name;actor.visible=old.visible
   actor.userData={...old.userData,...actor.userData}
   applyPose(actor,pose(old));parent.remove(old);parent.add(actor)
  }
  sel=actor
 })
 if(restorePlay&&old)await playback()
 return actor
}
async function peopleDemo(run){
 pause();setTour(false)
 const original=doc
 const actors=await Promise.all([
  createPerson({sex:'female',height:1.67,action:'wave'}),
  createPerson({sex:'male',height:1.86,action:'inspect'})])
 if(original!==doc||visitMode)return
 actors.forEach((actor,i)=>placeActor(actor,{position:[2.45+i*1.12,-8.88,.006],rotation:[0,0,i?-25:12]}))
 sel=null;refresh()
 view.camera.position.set(3.44,-13.75,1.35)
 view.orbit.target.set(3,-8.88,1);view.orbit.update();view.invalidate()
 if(run)await playback()
}
function revealObject(o){
 treeMode='tree';filter='';$('#filter').value='';control('filter').classList.remove('orange')
 for(let a=o.parent;a&&a!==doc.root;a=a.parent)expanded.add(a.uuid)
 sections.delete('physics');sections.delete('tf');sections.delete('workflow')
 setSide('props');$('#inspector').scrollTop=0
 sel=o
 requestAnimationFrame(()=>$('#tree .row[data-id="'+o.uuid+'"]')?.scrollIntoView({block:'nearest'}))
}
function frameFall(o){
 const box=new T.Box3().setFromObject(o),up=doc.axis.toLowerCase(),center=box.getCenter(new T.Vector3())
 const height=Math.max(box.max[up],1.6/doc.unit,o.userData.medium?.type==='smoke'?3/doc.unit:0)
 center[up]=height/2
 const direction=doc.axis==='Z'?new T.Vector3(.55,-1,.3):new T.Vector3(.55,.3,1)
 if(view.camera.isOrthographicCamera)view.setCamera('perspective')
 const cam=view.camera
 cam.zoom=1;cam.near=.005/doc.unit;cam.fov=36;cam.updateProjectionMatrix()
 view.orbit.target.copy(center)
 cam.position.copy(direction.normalize()).multiplyScalar(height*2.48*Math.max(1,1/cam.aspect)).add(center)
 view.orbit.update();view.invalidate()
}
function addShape(k,preset,parent){
 const special=k==='ball'||mediaTypes.includes(k)
 edit(()=>{
  const p=parent||baseRoot(),z=doc.axis==='Z',up=doc.axis.toLowerCase()
  const geos={cube:()=>new T.BoxGeometry(),sphere:()=>new T.SphereGeometry(.5,40,28),cylinder:()=>new T.CylinderGeometry(.5,.5,1,48),cone:()=>new T.ConeGeometry(.5,1,48),torus:()=>new T.TorusGeometry(.385,.115,16,48),plane:()=>new T.BoxGeometry(6,.03,6)}
  let o
  if(k==='arm'){
   const [arm,joints]=assembly().root.children[0].children
   arm.add(joints);markSample(arm)
   arm.name=clean(t('Brazo_robotico','Robot_arm'),p)
   placeCell(arm,doc,view,new T.Box3(new T.Vector3(-1.6,-.9,.05),new T.Vector3(1.6,.9,5)))
   p.attach(arm);arm.userData.initial=pose(arm)
   expanded.add(arm.uuid);revealObject(arm)
   view.setTool('select');return
  }
  if(special){
   o=k==='ball'?newBall(doc.unit):createMedium(k,doc)
   if(o.userData.medium)o.name=t(...mediaSpec[k].label)
   const h=k==='ball'?1.2/doc.unit:o.position[up]
   const marker=new T.Object3D()
   placeCell(marker,doc,view,new T.Box3(new T.Vector3(-.32,-.32,.04),new T.Vector3(.32,.32,1.55)))
   o.position.copy(marker.position);o.position[up]=h
  }else if(k==='camera'){
   o=group(t('Camara','Camera'));o.userData.kind='Camera';o.userData.fov=view.camera.getEffectiveFOV?.()??33
   o.position.copy(view.camera.position)
   o.quaternion.copy(view.camera.quaternion)
  }
  else if(k==='xform')o=group(t('Grupo','Group'))
  else{
   const g=geos[k]()
   if(z&&k!=='torus')g.rotateX(Math.PI/2)
   o=new T.Mesh(g,material(presets[4]));const name=shapes.find(s=>s[0]===k)[1];o.name=clean(t(name,translate(name)),p)
   o.userData.kind='Mesh';o.scale.setScalar(preset?view.step:1/doc.unit)
   if(k==='plane')o.userData.body=defaultBody('fixed')
  }
  if(!preset&&!special&&!['camera','plane','xform'].includes(k)){
   const marker=new T.Object3D()
   placeCell(marker,doc,view,new T.Box3(new T.Vector3(-.51,-.51,.05),new T.Vector3(.51,.51,1.05)))
   o.position.copy(marker.position);o.position[up]=.55/doc.unit
  }else if(!special&&k!=='camera'){
   o.position.copy(view.orbit.target)
   if(doc.demo&&k!=='plane')o.position.x+=1.25
   o.position[up]=(k==='plane'?-.015:k==='xform'?0:.55)*(preset?view.step:1/doc.unit)
  }
  o.name=clean(o.name,p);doc.root.updateMatrixWorld(true);p.attach(o)
  expanded.add(p.uuid);sel=o
  if(preset)transformObject(o,preset);else revealObject(o)
  o.userData.initial=pose(o);view.setTool(special?'select':'translate')
 })
 if(!preset&&sel){
  if(k==='arm')view.focus(sel)
  else if(special||doc.factory&&sel.isMesh&&k!=='plane')frameFall(sel)
 }
}
function duplicate(){
 if(!sel)return
 edit(()=>{
  const p=sel.parent,n=sel.clone(true),old=[sel,...arr(sel)],all=[n,...arr(n)],ids=new Map(old.map((o,i)=>[o.uuid,all[i].uuid]))
  n.name=clean(sel.name+t('_copia','_copy'),p)
  all.forEach((o,i)=>{
   const u=o.userData;delete u.orig;delete u.usd;delete u.label;delete u.operator
   if(u.clamp&&ids.has(u.clamp.anchor))u.clamp.anchor=ids.get(u.clamp.anchor)
   if(o.isMesh)o.material=old[i].realMat||old[i].material
   if(u.joint){u.joint.a=ids.get(u.joint.a)||u.joint.a;u.joint.b=ids.get(u.joint.b)||u.joint.b}
  })
  n.position.x+=view.step*1.1;p.add(n);sel=n
 })
}
function remove(){
 if(!sel)return
 edit(()=>{
  const selection=chosen.has(sel)?chosen:new Set([sel])
  const ids=new Set([...selection].flatMap(o=>[o,...arr(o)]).map(o=>o.uuid))
  for(const o of map.values()){
   const j=o.userData.joint
   if(selection.has(o)||j&&(ids.has(j.a)||ids.has(j.b))){
    if(o.userData.orig)(doc.removed??=[]).push(o.userData.orig);o.removeFromParent()
   }
  }
  sel=null
 })
}
function defaultBody(mode='dynamic'){return {mode,mass:1,shape:'box',bounce:.1,friction:.5}}
function jointType(t){return 'Physics'+t[0].toUpperCase()+t.slice(1)+'Joint'}
function relatedJoints(o){
 return [...map.values()].filter(x=>x.userData.joint&&[x.userData.joint.a,x.userData.joint.b].includes(o.uuid))
}
function canJoin(o,root){
 return !!o&&!o.userData.medium&&(!!o.userData.body||physicsOptions(o,root).includes('rigid'))
}
function canJoinSelection(){
 return chosen.size===2&&[...chosen].every(o=>canJoin(o,sceneWorld()))&&checkPair(...chosen)
}
function bodyList(){
 const root=sceneWorld(),parts=[...map.values()].filter(o=>canJoin(o,root)),names=new Set(),duplicates=new Set()
 for(const o of parts){if(names.has(label(o)))duplicates.add(label(o));names.add(label(o))}
 return [['','Mundo (fijo)'],...parts.map(o=>[o.uuid,duplicates.has(label(o))?pathOf(o):label(o)])]
}
function align(j,mode='b'){
 const a=map.get(j.a),b=map.get(j.b),c=anchorPoint(a,b,mode)
 j.pos0=(a?a.worldToLocal(c.clone()):c).toArray()
 j.pos1=(b?b.worldToLocal(c.clone()):c).toArray()
 const q=(b||a)?.getWorldQuaternion(new T.Quaternion())||new T.Quaternion()
 for(const [i,o] of [a,b].entries())j['rot'+i]=(o?o.getWorldQuaternion(new T.Quaternion()).invert().multiply(q):q).toArray()
}
function ensureBodies(j){for(const id of [j.a,j.b]){const o=map.get(id);if(o&&!o.userData.body)changePhysics(o,'rigid',false)}}
function jointDialog(){
 const list=bodyList();if(list.length<2)return notice('Añade primero una malla o un cuerpo rígido.')
 const id=list.some(([id])=>id===sel?.uuid)?sel.uuid:list.at(-1)[0]
 const [a0,b0]=canJoinSelection()?[...chosen].map(o=>o.uuid):['',id]
 dialog(t('Crear articulación','Create joint'),
  field('Cuerpo A',selectHtml('newa',list,a0))+field('Cuerpo B',selectHtml('newb',list,b0))+
  field('Tipo',selectHtml('newtype',jointTypes,'revolute'))+'<div id="jointHint" class="info"></div>'+
  field(t('Anclaje','Anchor'),selectHtml('newanchor',[['mid',t('Punto medio','Midpoint')],['a',t('Origen de A','Origin of A')],['b',t('Origen de B','Origin of B')]],a0?'mid':'b'))+
  '<div id="jointLimits">'+field('Eje',selectHtml('newaxis',axOptions,'Z'))+field('Mínimo',num('newmin',-90,.1))+field('Máximo',num('newmax',90,.1))+'</div>'+
  '<div class="info">'+t('Cada pieza sin física pasará a ser rígida y dinámica. Si A debe quedarse quieta, elige Mundo o configura esa pieza como estática.','Parts without physics become dynamic rigid bodies. For a stationary A, choose World or set that part to Static.')+'</div>'+
  '<div id="jointwarning" role="alert" class="orange"></div>',t('Crear','Create'),()=>{
   const type=$('#newtype').value,a=$('#newa').value,b=$('#newb').value
   const min=$('#newmin').valueAsNumber,max=$('#newmax').valueAsNumber
   if(!Number.isFinite(min)||!Number.isFinite(max)||min>max){$('#jointwarning').textContent='Revisa los límites.';return false}
   try{changeJoint(true,{type,a,b,min,max,axis:$('#newaxis').value,anchor:$('#newanchor').value,name:t('Articulación','Joint')})}
   catch(e){$('#jointwarning').textContent=e.message;return false}
  })
 function update(){
  const type=$('#newtype').value,limit=type==='prismatic'?1/doc.unit:90
  $('#jointHint').textContent=t(...jointHints[type])
  $('#jointLimits').hidden=!['revolute','prismatic'].includes(type)
  $('#newmin').value=-limit;$('#newmax').value=limit
 }
 function anchor(){
  const both=$('#newa').value&&$('#newb').value
  $('#newanchor').disabled=!both
  $('#newanchor').value=both?'mid':$('#newa').value?'a':'b'
 }
 $('#newtype').onchange=update;$('#newa').onchange=$('#newb').onchange=anchor;anchor();update()
}
function timeline(){
 const len=doc.end-doc.start,el=$('#ruler'),width=el.clientWidth||600
 const raw=len/Math.max(3,Math.floor(width/44)),x=10**Math.floor(Math.log10(raw))
 const step=([1,2,2.5,5,10].find(a=>a*x>=raw)||10)*x
 let html=''
 for(let i=0;i*step<=len*5+.01;i++)html+=`<div class="tick ${i%5?'':'big'}" style="left:${i*step*20/len}%">${i%5?'':'<span>'+fmt(doc.start+i*step/5)+'</span>'}</div>`
 // Multiple tracks at the same pixel only need one marker.
 const markers=new Map()
 for(const o of moving)for(const k of o.userData.keys)if(k.frame>=doc.start&&k.frame<=doc.end){
  const px=(k.frame-doc.start)/len,bucket=Math.round(px*width)
  if(o===sel||!markers.has(bucket))markers.set(bucket,{px,mine:o===sel})
 }
 for(const {px,mine} of markers.values())html+='<b class="diamond '+(mine?'mine':'')+'" style="left:'+px*100+'%"></b>'
 el.innerHTML=html
 $('#end').value=doc.end;$('#fps').innerHTML=fmt(doc.fps)+' fps · '+String(rate).replace('.',',')+'×'+icon('ChevronDown',13)
 updateFrame()
}
function updateFrame(){
 dispatchUI?.update();machineUI?.update();processUI?.update(doc,frame)
 $('#frame').value=Math.round(frame);$('#playhead span').textContent=Math.round(frame)
 $('#playhead').style.left=((frame-doc.start)*100/(doc.end-doc.start))+'%'
 control('key').classList.toggle('active',!!sel?.userData.keys?.some(k=>k.frame===frame))
}
function setFrame(n){
 if(r03UI?.active)r03UI.close(false)
 const jump=Math.abs(frame-n)>doc.fps*.3
 frame=T.MathUtils.clamp(n,doc.start,doc.end)
 if(mixer){for(const a of playingClips){a.paused=false;a.enabled=true}mixer.setTime((frame-doc.start)/doc.fps)}
 for(const o of moving)applyAt(o,frame)
 updatePeople()
 doc.liquid?.setFrame(frame)
 softUI?.seek(frame)
 if(trackDriver&&doc.factory&&!walkUI?.active){
  if(camIndex===23)plantModule.factoryCamera(view,23,0,frame)
  else doc.operators?.[camIndex-plantModule.views.length]?.camera.follow?.(view)
 }
 if(jump){doc.cables?.reset();doc.curtain?.reset(frame)}
 updateFrame();updateTF();view.invalidate()
}
let preview=null,previewID=0
function contacts(){
 const el=$('#contacts'),s=(preview||sim)?.stats
 if(!doc.factory)return
 const hit=s?.driven||0
 const hold=(play||sim?.line)&&doc.line?.status?.().reason
 const msg=hold?'PET · Pausa':s?(hit?'Impactos · '+hit:(play||sim?'Física activa':'Pausa')):''
 if(originalText(el)!==msg){el.textContent=msg;el.classList.toggle('hit',!!hit)}
 el.title=hold||'';if(!hold)el.title=s?.last.length?'Último contacto · '+s.last.join(' / '):'Contactos del vehículo con la carga'
}
async function playback(){
 snapUI?.close()
 if(r03UI?.active)r03UI.close()
 if(preview?.trial&&preview.read().done){preview.reset();setFrame(doc.start)}
 if(frame>=doc.end){pause();setFrame(doc.start)}
 if((doc.factory||doc.conveyorDemo)&&!preview){
  const n=++previewID
  const p=await (await import('../physics/physics.js')).simulate(doc,map,null,{playback:true})
  if(n!==previewID){p.stop();return}
  preview=withMedia(p)
 }
 play=true;view.lock(true);control('play').innerHTML=icon('Pause');contacts()
}
function cncState(){
 return doc?.cnc?{frame,seconds:frame/doc.fps,...doc.cnc.at(frame)}:null
}
async function replayCNC(step='auto'){
 if(!doc.cnc||sim||busy||trace)throw Error('Abre la fábrica fuera de la simulación manual.')
 pause();dispatchUI.open(false);machineUI.show(false)
 const [start,index]=step==='cut'?[112,10]:step==='exchange'?[562,11]:[0,4]
 setFrame(start);station(index);machineUI.show(true,!['cut','exchange'].includes(step))
 await playback()
 return cncState()
}
function dispatchState(){
 if(!doc?.logistics)return null
 return {seconds:(frame-doc.start)/doc.fps,frame,...doc.logistics.at(frame),warehouse:doc.operators?.find(j=>j.role==='warehouse')?.status()}
}
async function replayPallets(){
 if(!doc.logistics||sim||busy||trace)throw Error('Abre la fábrica fuera de la simulación manual.')
 machineUI?.show(false);pause();setFrame(doc.logistics.start);station(doc.logistics.camera)
 dispatchUI.open(true)
 await playback();return dispatchState()
}
async function impact(p={}){
 if(!doc.factory||sim||busy||trace)throw Error('Abre la fábrica fuera de la simulación manual.')
 const old=preview?.read?.()
 const mode=p.mode||old?.mode||'all',slow=p.slow??old?.slow??false
 if(old&&p.replay===false){
  if(p.mode)preview.focus(modes.indexOf(mode)-1)
  if(p.slow!=null)preview.slowMotion(slow)
  return preview.read()
 }
 machineUI?.show(false);dispatchUI?.open(false);pause();setFrame(0);station(8)
 const id=++previewID
 busy=true
 try{
  const w=await compareWalls({doc,view,$,icon,mode,slow,onClose:()=>{pause();station(6)}})
  if(id!==previewID){w.stop();return}
  preview=w
 }finally{busy=false}
 await playback()
 return {camera:plantModule.views[8][0],physics:true,...preview.read()}
}
function startAt(i,n){
 setFrame(n);changeStation(i)
}
function changeStation(i){
 setTour(false)
 if(i===8)return impact().catch(error)
 if(preview?.trial)pause()
 dispatchUI.open(i===doc.logistics?.camera||doc.operators?.[i-plantModule.views.length]?.role==='warehouse')
 machineUI.show([4,10,11].includes(i))
 station(i)
}
function pause(hold=false){
 previewID++
 if(preview&&!hold){preview.stop();preview=null;view.invalidate()}
 if(visiting)setTour(false)
 if(play){play=false;if(doc.factory&&!preview?.trial)setFrame(Math.round(frame));else frame=Math.round(frame);control('play').innerHTML=icon('Play');view.lock(false)}
 if(doc?.factory)contacts()
}
// Count completed viewport draws once, even when a frame takes multiple GPU passes.
function viewportMeter(el,canvas){
 const value=el.querySelector('b')
 let start=null,latest=0,frames=0,lost=false
 function reset(){
  if(start===null)return
  start=null;frames=0
  value.textContent='—';el.classList.remove('active')
 }
 document.addEventListener('visibilitychange',reset)
 canvas.addEventListener('webglcontextlost',()=>{lost=true;reset()})
 canvas.addEventListener('webglcontextrestored',()=>{lost=false})
 return function sample(now,drawn){
  if(lost||document.hidden)return
  if(!drawn){
   if(start!==null&&now-latest>=1200)reset()
   return
  }
  latest=now
  if(start===null){start=now;return}
  frames++
  const elapsed=now-start
  if(elapsed<900)return
  const fps=1000*frames/elapsed
  const label=fps<1?'<1':String(Math.round(fps))
  if(value.textContent!==label){value.textContent=label;el.classList.add('active')}
  start=now;frames=0
 }
}
let last=0,sampleViewport,writingProject=false
function animate(now){
 requestAnimationFrame(animate)
 const dt=Math.min(.1,(now-last)/1000);last=now
 // Sampling deformations temporarily poses the live meshes. Keep the last
 // completed frame visible until the writer restores the original pose.
 if(writingProject)return
 const lineWorld=sim?.line?sim:null
 if(visitMode){
  const n=walkUI?.roomFrame?.()
  if(n!=null){
   if(frame>doc.end*.9&&n<doc.end*.1)for(const job of doc.operators||[])job.nextShift?.()
   setFrame(n)
  }
 }else if(play||lineWorld){
  // The production cycle and its kinematic colliders share the same clock.
  // Only one Rapier world can own a frame, including at the loop boundary.
  const world=lineWorld||preview
  const elapsed=dt*(world?.trial?(world.rate||1):rate*(processUI?.rate||1))
  let n=!world?.trial&&doc.line?.advance?doc.line.advance(frame,elapsed,doc.fps,doc.gravity):frame+doc.fps*elapsed
  const wrap=n>doc.end&&loop
  if(wrap)n=doc.start
  if(wrap&&doc.factory&&!world?.trial)for(const job of doc.operators||[])job.nextShift?.()
  setFrame(n)
  if(world){
   if(wrap)world.reset()
   const done=world.step(elapsed)
   contacts()
   if(done&&world.trial)pause(true)
  }
  if(n>doc.end&&!loop){if(sim?.line)stopSim();else pause(true)}
 }
 if(pathUI)pathUI.tick(dt)
 else if(!pathRun)modelsUI?.tick(dt)
 // An FMI mapping may take control of an axis during tick. The production
 // world has already advanced, so manual stepping begins on the next frame.
 if(sim&&sim!==lineWorld&&!pathRun){
  if(sim.step(dt)){updateTF();view.invalidate()}
  if(doc.factory)contacts()
 }
 if(visiting&&play&&doc.factory&&!sim){
  visitTime=(visitTime+dt*rate)%50
  const i=Math.floor(visitTime/5),t=visitTime/5-i
  const id=[0,17,15,13,19,20,9,11,14,0][i]
  station(id,t*2-1)
 }
 const physicsDt=(play||sim?.line)&&!preview?.trial?dt*rate*(processUI?.rate||1):visitMode ? dt*.45 : dt
 if(!trace&&!pathRun&&!pathUI&&doc?.curtain?.step(physicsDt)){view.invalidate();if(camIndex===14)processUI?.update(doc,frame)}
 if(!trace&&doc?.cables?.step(physicsDt))view.invalidate()
 if(clamps?.size&&view.dirty){clamps.update();footprints?.update()}
 walkUI?.tick(dt)
 if(!trace&&!pathRun&&!pathUI)softUI?.tick(dt,{frame,play,sim:!!sim})
 if(!trace)stationUI?.tick(dt)
 if(!trace&&!pathUI&&!pathRun)pandaUI?.tick(now)
 if(!trace)endTools?.tick()
 if(view.dirty){wiringUI?.update();safetyUI?.paint();domes?.update()}
 const draw=!trace&&view.dirty
 if(draw){if(plantAO)plantAO.update(frame);view.draw();pathUI?.sync();syncSavedPath();recordUI?.frame?.()}
 sampleViewport(performance.now(),draw)
}
function leaveRobot(){
 view.tr.detach();view.ik=null;$('.catalogBtn').hidden=false;target.removeFromParent();robot.stop();robot=null
 view.tr.setSpace($('#space').textContent==='Global'?'world':'local')
 $('#right').classList.remove('robotOpen');$('#right .title').innerHTML=titleRight
}
function simControls(){
 const mode=$('#simMode')
 mode.hidden=!sim?.switchable
 if(!mode.hidden){
  mode.textContent=sim.line?'Control de ejes':'Reanudar línea'
  mode.title=sim.line?'Pausar el ciclo y controlar el robot en la pose actual':'Volver a la trayectoria programada en el mismo fotograma'
 }
 control('simulate').title=sim?'Detener simulación (Mayús+Espacio)':'Simular física (Mayús+Espacio)'
}
// Inspect the current pose before accepting a request for manual control.
// An invalid command or a stale mapping must leave the production clock running.
function currentRig(){
 return sim?.line&&sim.switchable?makeRobot(doc,map):robot
}
function setProduction(automatic,rig){
 if(!sim?.switchable||sim.line===automatic)return
 if(automatic){
  leaveRobot()
  setFrame(frame);sim.line=true;inspector();$('#inspector').inert=true
  notice('Línea en marcha · física activa')
 }else{
  // Measure the chain at takeover, not at the start of the production cycle.
  const current=rig||currentRig()
  if(!current)throw Error('No hay una cadena de ejes disponible.')
  sim.line=false;robot=current;showRobot()
  notice('Ciclo en pausa · control manual de ejes. Pulsa Reanudar línea para continuar.')
 }
 simControls();view.invalidate()
}
function stopSim(keep=false){
 if(!sim)return
 const record=robot&&keep?robot.links.filter(e=>{const before=e.home;return Math.abs(e.value-before)>1e-8||robot.chain(e).some(p=>Math.abs(p.value-p.home)>1e-8)}).map(e=>({o:e.b,joint:e.o,t:pose(e.b),v:e.value})):null
 for(const restore of liveState.values())restore()
 liveState.clear()
 sim.stop();sim=null;contacts()
 if(robot)leaveRobot()
 simControls()
 view.lock(false)
 if(record?.length)edit(()=>{for(const r of record){
  applyPose(r.o,r.t);markTransform(r.o)
  const u=r.joint.userData
  if(u.joint.type!=='fixed'){u.joint.target=r.v;u.joint.drive=true;u.jointEdit=true}
 }})
 else refresh()
 control('simulate').innerHTML=icon('Play')+'Simular';control('simulate').classList.remove('running')
 $('#inspector').inert=false;$('#timeline').inert=false
}
function withMedia(world){
 let media
 try{media=simulateMedia(doc,map,view.scene,{software:view.software})}catch(e){world.stop();throw e}
 if(!media)return world
 view.mediaRoot=media.root
 const {step,reset,stop}=world
 world.media=media.stats
 world.step=dt=>{const result=step.call(world,dt);if(media.step(dt))view.invalidate();return result}
 world.reset=()=>{reset.call(world);media.reset()}
 world.stop=()=>{media.stop();view.mediaRoot=null;stop.call(world)}
 return world
}
async function simulate(free=false,manual=false){
 snapUI?.close()
 if(r03UI?.active)r03UI.close()
 if(sim)return stopSim()
 if(!cat.hidden)openCatalog()
 pause()
 const factoryLine=!!doc.factory&&!free
 if(factoryLine&&frame>=doc.end&&!manual)setFrame(doc.start)
 if(![...map.values()].some(o=>o.userData.body?.mode==='dynamic'||o.userData.joint?.enabled||o.userData.softBody||o.userData.medium))return notice(t('Añade una pelota o activa la física de una pieza en Propiedades.','Add a ball or enable physics on a part in Properties.'))
 await run('Preparando la simulación…',async()=>{
  const rig=free?null:makeRobot(doc,map,{simulation:!manual})
  sim=withMedia(await (await import('../physics/physics.js')).simulate(doc,map,rig,{playback:factoryLine}))
  sim.switchable=factoryLine&&!!rig
  sim.line=factoryLine&&(!manual||!rig)
  robot=sim.line?null:rig
  view.lock(true);header();$('#inspector').inert=true;$('#timeline').inert=true
  control('simulate').innerHTML=icon('Square')+'Detener';control('simulate').classList.add('running')
  simControls()
  if(robot)showRobot()
  else notice(sim.line?'Línea en marcha · física activa':'Simulación activa. Al detener se recupera la pose inicial.')
  signalsUI?.tick(true).catch(error)
 })
}
async function run(msg,op){
 if(busy)return
 busy=true;notice(msg,120000);await new Promise(r=>setTimeout(r,26))
 try{await op();if(originalText($('#toast'))===msg)$('#toast').hidden=true}catch(e){$('#toast').hidden=true;error(e)}finally{busy=false}
}
function openFiles(files){
 const paths=files.map(f=>f.relativePath||f.webkitRelativePath||f.name)
 const layers=paths.filter(p=>/\.usd[acz]?$/i.test(p)).sort((a,b)=>a.split('/').length-b.split('/').length)
 if(!layers.length)return error(new Error('Selecciona un archivo USD, USDA, USDC o USDZ.'))
 const load=async path=>run('Abriendo '+path+'…',async()=>{
  const data={}
  for(const [i,f] of files.entries())if(/\.(usd[acz]?|png|jpe?g|avif|webp|bmp|hdr|exr|dds|mdl|mtlx|ies|tiff?|vdb|abc|obj|bin)$/i.test(paths[i]))data[paths[i]]=new Uint8Array(await f.arrayBuffer())
  await loadSource({files:data,path})
 })
 if(layers.length===1)return load(layers[0])
 dialog('Abrir proyecto OpenUSD','Elige la capa raíz. El editor resolverá las referencias con los archivos de la selección.'+selectHtml('rootFile',layers.map(s=>[s,s]),layers[0]),'Abrir',()=>load($('#rootFile').value))
}
async function loadSource(source,variants){
 const data=await readStage(source,variants)
 install(data)
 if(data.warnings?.length)notice('Escena abierta con avisos. Revisa la pestaña Capas.',7000)
 else notice('Escena abierta · '+data.name)
}
function showCompatibility(){
 const report=compatibility(doc)
 dialog('OpenUSD e Isaac Sim',compatibilityPanel(report,esc),'Guardar proyecto…',()=>{
  modal.close();save('isaac')
  return false
 })
}
async function prepareDownload(fmt){
 if(fmt!=='isaac')return writeStage(doc,fmt)
 writingProject=true
 const progress=bytes=>notice(bytes?'Preparando el ZIP de Isaac Sim · '+Math.ceil(bytes/1048576)+' MiB procesados…':'Calculando la animación para Isaac Sim…',120000)
 try{
  return await writeStage(doc,fmt,progress)
 }finally{
  writingProject=false
  view.invalidate()
  $('#toast').hidden=true
 }
}
function save(preferred){
 pause()
 const linkedAssets=!!doc.source||activeAssets().length>0||!!doc.extraFiles
 const opts=[['usda','USDA · Texto'],['usdz','USDZ · Paquete'],['isaac','Isaac Sim · Proyecto con capas (.zip)'],['layer','USDA · Solo capa de edición']]
 if(canNative())opts.splice(1,0,['usdc','USDC · Binario'],['usd','USD · Binario'])
 if(!doc.source||activeAssets().length)opts.splice(opts.findIndex(o=>o[0]==='layer'),1)
 const name=doc.name.replace(/\.usd[acz]?$/i,'')
 dialog('Guardar como',`<label class="modalField">Nombre del archivo<input id="savename" value="${esc(name)}"></label><label class="modalField">Formato${selectHtml('format',opts,preferred==='isaac'?'isaac':linkedAssets?'usdz':'usda')}</label><div class="info" id="saveinfo"></div>`,'Descargar',async()=>{
  const fmt=$('#format').value,n=$('#savename').value.trim().replace(/\.usd[acz]?$/i,'').replace(/[\\/:*?"<>|]/g,'_')||'Escena'
  await run('Escribiendo la escena…',async()=>{
   const out=await prepareDownload(fmt)
   download(out,n+(fmt==='layer'?'_edicion.usda':fmt==='isaac'?'_Isaac.zip':'.'+fmt))
   if(fmt!=='layer'){saved=revision;header()}
   notice('Archivo generado. Revisa las descargas del navegador.')
  })
 })
 $('#format').onchange=()=>{
  const a=$('#format').value
  if(a==='isaac'){
   $('#saveinfo').textContent='Descomprime el ZIP y abre EasyTwin.usda en Isaac Sim. Incluye los archivos locales compatibles de la selección. Revisa las dependencias externas y los avisos en Capas.'+(doc.factory?' Los brazos de la fábrica se exportan para control por actuadores.':'')
   return
  }
  $('#saveinfo').textContent=a==='usdz'?(activeAssets().length?'Incluye las capas originales de los objetos de SimReady, texturas, referencias y avisos de licencia.':doc.source?'Incluye la capa de edición y los '+Object.keys(doc.source.files).length+' archivos compatibles seleccionados, incluidas las texturas. Revisa su contenido antes de compartir.':'Paquete USDZ con la escena, materiales y mapas de entorno añadidos.'):a==='layer'?'Conserva esta capa junto al archivo original y sus dependencias.':linkedAssets?canNative()?'Se combinarán las capas en una única escena. Las texturas seguirán siendo externas. Para conservar las variantes y referencias usa USDZ.':'Se reconstruirán las mallas, las transformaciones y los materiales básicos. Usa USDZ para conservar los originales.':'Se guardarán las mallas, materiales, articulaciones, propiedades físicas y claves de la escena.'
 }
 $('#format').onchange()
}
async function sourceEditor(){
 pause()
 await run('Preparando USDA…',async()=>{
  const txt=await plainStage(doc)
  dialog('Editar USDA','<div class="info">Al aplicar, el texto se abrirá como una escena nueva. Las capas compuestas se aplanan. Descarga primero un USDZ si quieres conservar la composición original.</div><textarea spellcheck="false" id="source"></textarea>','Aplicar como escena',async()=>{
   const str=$('#source').value,path='Escena.usda'
   await run('Validando la capa…',async()=>{await loadSource({path,files:{...doc.source?.files,[path]:new TextEncoder().encode(str)}});revision=++counter;header()})
  },true)
  $('#source').value=txt
 })
}
function showHelp(){dialog('Controles y atajos',`<div class="table">${[['Arrastrar','Orbitar'],['Mayús + arrastrar','Desplazar'],['Rueda','Acercar o alejar'],['Alt + clic','Seleccionar submalla'],['Q · W · E · R','Seleccionar, mover, rotar, escalar'],['S','Ajuste a incrementos'],['F · Inicio','Enfocar selección o escena'],['H · G','Ocultar objeto o cuadrícula'],['1 · 3 · 7','Frente, derecha, arriba'],['Mayús + A','Añadir objeto'],['Ctrl + D · Supr','Duplicar o eliminar'],['I · Espacio','Clave o reproducción'],['Mayús + Espacio','Iniciar o detener simulación'],['Simular','Arrastra el efector para resolver la cinemática inversa'],['Aplicar pose','Conservar ángulos y objetivos USD Physics'],['SimReady Central','Busca y arrastra un modelo al visor'],['Flujos','Pulsa una caja para editarla. Pulsa una salida y otra entrada para conectar. Pulsa una flecha para quitarla.'],['Copilot','Conecta con Codex o Claude Code o pulsa el terminal para ver los comandos.'],['Iluminación','Usa el sol de Propiedades para añadir luces o cambiar de estudio.'],['Ctrl + O · Ctrl + S','Abrir o guardar'],['Tab','Maximizar visor']].map(([a,b])=>'<b>'+a+'</b><span>'+b+'</span>').join('')}</div>`)}
function showReach(){
 const items=domes.list()
 const hint='<p class="info">La cúpula estima el alcance del brazo y el útil. No delimita una zona segura. Comprueba los topes, la carga, los obstáculos y las funciones de parada.</p>'
 if(!items.length)return dialog('Alcance de robots',hint+'<p>No se han identificado cadenas de articulaciones con longitud suficiente en esta escena.</p>')
 const controls=items.map((r,i)=>
  '<label class="reachChoice"><input name="reach" type="checkbox" value="'+i+'" '+(r.enabled?'checked':'')+'><span><b>'+esc(r.name)+'</b><small>'+esc(r.method)+'</small></span><strong>'+r.reach.toFixed(3).replace('.',',')+' m</strong></label>'
 ).join('')
 dialog('Alcance de robots',hint+'<div class="hgroup"><button id="reachAll" class="btn muted">Mostrar todos</button><button id="reachNone" class="btn muted">Ocultar todos</button></div><div class="reachChoices">'+controls+'</div><p class="info">Puedes activar una cúpula seleccionando el brazo o cualquiera de sus eslabones en Propiedades. Las cotas están en metros.</p>')
 const inputs=[...modal.querySelectorAll('input[name=reach]')]
 function all(enabled){
  domes.set({all:true,enabled})
  for(const el of inputs)el.checked=enabled
  inspector()
 }
 for(const el of inputs)el.onchange=()=>{domes.set({id:items[el.value].id,enabled:el.checked});inspector()}
 $('#reachAll').onclick=()=>all(true)
 $('#reachNone').onclick=()=>all(false)
}
function changeReach(p){
 const result=domes.set({id:p.all?undefined:objectBy(p.id).uuid,enabled:p.enabled,all:p.all})
 inspector()
 return result
}
function conveyorParent(o){
 for(let a=o;a;a=a.parent)if(a.userData.conveyor)return a
 return o
}
function conveyorList(){
 const active=(sim||preview)?.conveyors?.()||[]
 const belts=[...map.values()].filter(o=>o.userData.conveyor).map(o=>active.find(v=>v.id===o.uuid)||describeConveyor(o))
 return {belts,process:doc.line?.status?.()}
}
function changeConveyor({id,reset,...p}){
 const o=conveyorParent(objectBy(id))
 if(o.userData.medium||o.userData.deformable)throw Error(t('Cambia la pieza a rígida antes de convertirla en cinta.','Set the part to Rigid before configuring a conveyor.'))
 if(reset&&!o.userData.conveyorDefault)throw Error('Esta superficie no tiene valores de fábrica.')
 let info
 const change=()=>{
  info=setConveyor(doc,o,reset?o.userData.conveyorDefault:p)
  o.userData.bodyEdit=true
  o.userData.conveyorDefault??={...o.userData.conveyor}
 }
 if(sim||play&&o.userData.conveyor){
  if(!o.userData.conveyor)throw Error('Detén Simular para crear la superficie de contacto.')
  const before=snapshot()
  change()
  commit(before,true)
  if(sel===o)inspector()
 }else edit(change)
 return info
}
function conveyorDialog(){
 const belts=[...map.values()].filter(o=>o.userData.conveyor)
 const current=conveyorParent(sel)
 if(current&&!belts.includes(current)&&!sim)belts.unshift(current)
 if(!belts.length)return notice('Selecciona una malla o abre Física → Prueba de transporte.')
 const target=belts.includes(current)?current:belts[0]
 const fields=selectHtml('beltTarget',belts.map(o=>[o.uuid,(o.userData.conveyor?'':'Crear en · ')+label(o)]),target.uuid)
 dialog('Cinta transportadora',
  '<p>La cara superior de una caja de colisión arrastra las cargas dinámicas que se apoyan en ella.</p>'+
  field('Superficie',fields)+field('Motor',selectHtml('beltOn',[['on','Activo'],['off','Detenido']],'on'))+
  field('Eje local',selectHtml('beltAxis',axOptions,'X'))+
  field('Velocidad (m/s)',num('beltSpeed',.6,.05,-20,20))+
  field('Fricción',num('beltFriction',.6,.05,0,2))+
  '<p class="info" id="beltInfo"></p><div class="hgroup"><button id="beltInvert" class="btn muted">Invertir sentido</button><button id="beltRestore" class="btn muted">Valores iniciales</button></div>'+
  '<p class="info">Usa velocidad negativa para invertir la marcha. Las botellas avanzan con el indexador. Las cajas de producción siguen el programa de paletizado.</p>',
  'Aplicar',()=>{
   const p={id:$('#beltTarget').value,enabled:$('#beltOn').value==='on',speed:$('#beltSpeed').valueAsNumber,axis:$('#beltAxis').value,friction:$('#beltFriction').valueAsNumber}
   const state=changeConveyor(p)
   notice(state.name+' · '+(state.enabled?fmt(state.speed)+' m/s':'Motor detenido'))
  })
 const show=(initial=false)=>{
  const o=objectBy($('#beltTarget').value),old=o.userData.conveyorDefault
  const b=(initial?old:describeConveyor(o))||{enabled:true,axis:'X',speed:.6,friction:.6}
  $('#beltOn').value=b.enabled?'on':'off'
  $('#beltAxis').value=b.axis;$('#beltSpeed').value=b.speed;$('#beltFriction').value=b.friction
  $('#beltRestore').disabled=!old
  const {belts,process}=conveyorList(),active=belts.find(x=>x.id===o.uuid)
  $('#beltInfo').textContent=o.conveyorDrive&&process?
   process.reason||process.contacts+' envases en contacto · '+fmt(process.speed)+' m/s':
   active?.loads?active.loads.length+' cargas en contacto · '+fmt(active.actualSpeed)+' m/s':
   active?'Activa Simular para medir el transporte.':'Se creará una base fija si no tiene cuerpo rígido.'
 }
 $('#beltTarget').onchange=()=>show()
 $('#beltRestore').onclick=()=>show(true)
 $('#beltInvert').onclick=()=>{$('#beltSpeed').value=-$('#beltSpeed').valueAsNumber}
 show()
}
async function conveyorDemo(playing=true){
 if(busy||sim||trace)throw Error('Detén la simulación antes de abrir el banco de pruebas.')
 const source=doc,stamp=revision
 const stage=await (await import('../factory/logistics/conveyor-demo.js')).conveyorDemo()
 if(source!==doc||stamp!==revision||sim||trace||walkUI?.active)throw Error('Ha cambiado la escena.')
 install(stage)
 view.camera.position.set(1.65,-7.42,3.8);view.orbit.target.set(0,0,1.05);view.orbit.update();view.invalidate()
 if(playing)await playback()
 return conveyorList()
}
function route(a,b){
 if(pathUI)return
 if(snapUI?.active&&a!=='objectSnap'&&!a.startsWith('fold-')&&!['ambient','camera','focus','top','front','side','ortho','perspective','grid','panelL','home','wire','solid','material','png'].includes(a))snapUI.close()
 if(a==='ok')return
 if(a==='close')return modal.close()
 if(a==='cancelAsset'){assetAbort?.abort();return}
 if(busy)return
 if(trace){if(a==='exittrace'){trace.stop();trace=null;view.invalidate()}else if(a==='savetrace')trace.save();return}
 if(a==='ambient')return toggleAmbient()
 if(a==='robotPath')return editRobotPath()
 if(a==='pathFlow'){
  try{return flowUI.robot(sel,{path:true})}catch(e){return notice(e.message)}
 }
 if(a==='showRobotPath'){
  const obj=robotFor()?.object
  if(obj){if(hiddenPaths.has(obj))hiddenPaths.delete(obj);else hiddenPaths.add(obj);inspector();view.invalidate()}
  return
 }
 if(a==='keep'){stopSim(true);return}
 if(a==='simMode'){setProduction(!sim?.line);return}
 if(a==='zero'){if(robot){target.position.copy(robot.reset());syncRig()}return}
 if(a==='reach')return showReach()
 if(a==='reachToggle'&&sel)return changeReach({id:sel.uuid})
 if(a==='conveyor')return conveyorDialog()
 if(a==='beltDemo'&&!sim)return confirmReplace(()=>conveyorDemo().catch(error))
 if(a==='physicalAI'){
  const bound=robotFor()
  if(bound?.kind==='arm')return route('robotFlow')
  if(bound?.kind==='r03')return route('r03')
  if(sel?.userData.pandaCell||!sel?.userData.aiStation&&!doc.factory&&pandaUI.available)return openPanda()
  if(!doc.factory&&!sel?.userData.aiStation&&![...map.values()].some(o=>o.userData.aiStation))return choosePanda()
  a='r03'
 }
 if(a==='r03'){
  const owner=robotFor()
  if(owner?.kind==='r03'&&owner.object!==sel)select(owner.object)
  return stationUI.ready().then(()=>r03UI.open()).catch(error)
 }
 if(a==='takePhoto')return execute('camera.capture').catch(error)
 if(a==='lastPhoto')return photoUI.show()
 if(sim&&!['quickguide','simulate','grid','rays','focus','home','expand','camera','top','front','side','ortho','perspective'].includes(a)){notice('Detén la simulación antes de editar.');return}
 if(a==='soft')return openSoft()
 if(a==='effectors')return endTools.open()
 if(chosen.size>1&&['duplicate','reset','rename','key'].includes(a))return notice(t('Selecciona un solo objeto para esta operación.','Select a single object for this action.'))
 if(a==='robotFlow'||a==='blankFlow'){
  try{return flowUI.robot(sel,{blank:a==='blankFlow'})}catch(e){return notice(e.message)}
 }
 if(a==='softBall'||a==='softBumper')return openSoft(a==='softBall'?'ball':'bumper')
 if(a==='softStack'||a==='softIsolation')return openSoft(a==='softStack'?'stack':'isolation')
 if(a==='addStation')return addStation().catch(error)
 if(a==='physical'||a==='addPanda')return choosePanda()
 if(a==='openPanda')return openPanda()
 if(a==='followTool')return pandaUI.followTool()
 if(a==='resetPanda'||a==='shufflePanda')return pandaUI.restart(a==='shufflePanda').catch(error)
 if(a==='tankTest')return processReplay('tank').catch(error)
 if(a==='packTest')return processReplay('pack').catch(error)
 if(a==='strapTest')return processReplay('strap').catch(error)
 if(a==='fillTest')return processReplay('fill').catch(error)
 if(a==='wallTest')return impact().catch(error)
 if(a==='flexTest')return processReplay('curtain').catch(error)
 if(a==='wiring')return wiringUI.action('wiring.open',{}).catch(error)
 if(a==='compatibility')return showCompatibility()
 if(a==='safety')return safetyUI.open()
 if(a==='clamp')return openClamps()
 if(a==='personTask'&&sel?.userData.operator)return execute('person.task',{role:sel.userData.operator.role,auto:!sel.userData.operator.auto}).catch(error)
 if(a==='person')return openPeople()
 if(a==='flexSettings')return curtainEditor()
 if(a==='lighting')return setSide($('#mixer').hidden?'lights':'props')
 if(a.startsWith('light-'))return createLamp(a.slice(6))
 if(a==='aim')return edit(()=>orientLamp(sel,view.orbit.target))
 if(a==='hdri')return $('#hdrInput').click()
 if(a==='catalog')return openCatalog()
 if(a==='add'||a==='Añadir'||a==='addHere')return addMenu(b,null,null,a==='addHere'&&canContain(sel)?sel:null)
 if(a==='compact')return menu([['catalog','SimReady Central','Boxes'],['panelL','Escena','ListTree'],['panelR','Propiedades','SlidersHorizontal'],['add','Añadir','Plus'],null,...menus('Código'),null,...menus('Física'),...menus('Vista'),...menus('Ayuda')],b)
 if(a==='objectSnap'){
  if(snapUI.active)return snapUI.close()
  if(chosen.size>2)return notice(t('Selecciona una o dos piezas.','Select one or two parts.'))
  return startSnap([...chosen])
 }
 if(a==='snapPractice')return snapPractice()
 if(a==='codeST')return flowUI.openST()
 if(a==='codeWorkflow')return flowUI.open(true)
 if(a==='codeRobot'){
  if(!robotFor())return notice(t('Selecciona un robot en el árbol de escena.','Select a robot in the scene tree.'))
  return route('robotFlow')
 }
 if(a==='codeEquations')return modelsUI.action('model.open',{tab:'edit'})
 if(a==='codeGuide'||a==='codeC')return openTour(a==='codeC'?'c-source':'programming')
 const list=menus(a);if(list)return menu(list,b)
 if(a.startsWith('panel'))return $(a==='panelL'?'#left':'#right').classList.toggle('mobile')
 if(a.startsWith('sel-'))return select(map.get(a.slice(4)))
 if(a.startsWith('fold-')){const k=a.slice(5);expanded.has(k)?expanded.delete(k):expanded.add(k);return renderTree()}
 if(a.startsWith('section-')){const k=a.slice(8);sections.has(k)?sections.delete(k):sections.add(k);return inspector()}
 if(a==='clearSelection')return select(null)
 if(a==='behavior'){
  if(chosen.size!==1||!physicsOptions(sel,sceneWorld()).length)return notice(t('Selecciona una pieza independiente.','Select an independent part.'))
  sections.delete('physics');setSide('props');inspector();$('#behavior')?.focus();return
 }
 if(a.startsWith('eye-')||a==='hide'){
  const objects=a==='hide'?[...chosen]:[map.get(a.slice(4))].filter(Boolean)
  const visible=objects.some(o=>!o.visible)
  if(objects.length)edit(()=>{for(const o of objects){o.visible=visible;o.userData.visEdit=true}})
  return
 }
 if(a.startsWith('rate-')){rate=+a.slice(5);timeline();return}
 if(a.startsWith('fps-'))return edit(()=>doc.fps=+a.slice(4))
 if(a.startsWith('add-')||a==='addArm'){
  const parent=map.get(b?.closest('.addSheet')?.dataset.parent)
  try{return addShape(a==='addArm'?'arm':a.slice(4),null,parent)}catch(e){return notice(e.message)}
 }
 if(a.startsWith('mat-'))return edit(()=>paint(material(presets[+a.slice(4)])))
 if(a.startsWith('cam-')){
  const o=map.get(a.slice(4)),q=o.getWorldQuaternion(new T.Quaternion());view.setCamera('perspective')
  view.camera.position.copy(o.getWorldPosition(new T.Vector3()));view.orbit.target.copy(view.camera.position).add(new T.Vector3(0,0,-1).applyQuaternion(q).multiplyScalar(view.size));view.orbit.update();$('#vname').textContent=label(o);return
 }
 if(['select','translate','rotate','scale'].includes(a)){view.setTool(a);toolState();return}
 if(['material','solid','wire'].includes(a)){view.setShading(a);toolState();return}
 if(['all','meshes','bodies','deformables','sources','robots','joints'].includes(a)){filter=a==='all'?'':a;control('filter').classList.toggle('orange',!!filter);return renderTree()}
 switch(a){
  case 'tree':case 'layers':treeMode=a;renderTree();break
  case 'lib':$('#libBody').hidden=!$('#libBody').hidden;b.innerHTML=icon($('#libBody').hidden?'ChevronUp':'ChevronDown');break
  case 'swatches':case 'prims':lib=a;renderPresets();break
  case 'linked':linked=!linked;inspector();break
  case 'undo':restore(stack,future);break
  case 'redo':restore(future,stack);break
  case 'rename':$('#objname')?.select();break
  case 'duplicate':duplicate();break
  case 'delete':remove();break
  case 'reset':if(sel)edit(()=>{applyPose(sel,sel.userData.initial||{p:[0,0,0],q:[0,0,0,1],s:[1,1,1]});markTransform()});break
  case 'body':
   if(!physicsOptions(sel,sceneWorld()).length)return notice(t('Selecciona una pieza independiente.','Select an independent part.'))
   try{edit(()=>changePhysics(sel,sel.userData.body?'none':'rigid',relatedJoints(sel).length))}catch(e){notice(e.message)}
   break
  case 'joint':jointDialog();break
  case 'jenable':case 'drive':case 'contact':case 'align':edit(()=>{const j=sel.userData.joint,k=a==='jenable'?'enabled':a;if(a==='align')align(j);else j[k]=!j[k];sel.userData.jointEdit=true});break
  case 'simObject':case 'simulate':simulate();break
  case 'freeSim':simulate(true);break
  case 'gravity':dialog('Ajustes de simulación',field('Gravedad',num('grav',doc.gravity,.1,0))+'<label><input type="checkbox" id="ground" '+(doc.ground?'checked':'')+'> Plano de suelo en el origen</label><div class="info">Gravedad en unidades de escena por segundo al cuadrado. El plano de apoyo se usa solo en la vista previa de Rapier.</div>','Aplicar',()=>edit(()=>{doc.gravity=Math.max(0,+$('#grav').value);doc.ground=$('#ground').checked;doc.gravityEdit=true}));break
  case 'matmore':menu(presets.map(([n],i)=>['mat-'+i,n,'Circle']),b);break
  case 'tline':$('#timeline').classList.toggle('closed');break
  case 'play':if(play)pause(true);else return playback().catch(error);break
  case 'loop':loop=!loop;control('loop').classList.toggle('active',loop);break
  case 'prev':case 'next':case 'start':case 'end':pause();setFrame(a==='prev'?frame-1:a==='next'?frame+1:doc[a]);break
  case 'key':if(sel&&!sel.userData.joint)edit(()=>{let k=sel.userData.keys=[...sel.userData.keys||[]],i=k.findIndex(x=>x.frame===frame);if(i>=0)k.splice(i,1);else k.push({...pose(sel),frame});k.sort((a,b)=>a.frame-b.frame);markTransform()});break
  case 'grid':view.grid.visible=!view.grid.visible;view.invalidate();toolState();break
  case 'snap':view.setSnap(!view.snap);toolState();break
  case 'expand':document.body.classList.toggle('full');break
  case 'fast':case 'normal':view.low=a==='fast';view.renderer.shadowMap.enabled=!view.low;view.layout();updateRayStats(view.rayFPS);break
  case 'world':case 'local':view.tr.setSpace(a);$('#space').textContent=a==='world'?'Global':'Local';break
  case 'ortho':case 'perspective':view.setCamera(a==='ortho'?'orthographic':'perspective');$('#vname').textContent=a==='ortho'?'Ortográfica':'Perspectiva';break
  case 'top':case 'front':case 'side':view.orient(a==='top'?doc.axis:a==='side'?'X':doc.axis==='Z'?'-Y':'Z');break
  case 'focus':if(sel?.userData.pandaCell)pandaUI.focus();else view.focus(sel||doc.root);break
  case 'home':if(doc.factory){setTour(false);station(0)}else view.home();break
  case 'factory':confirmReplace(()=>loadFactory(true).catch(error));break
  case 'new':confirmReplace(emptyScene);break
  case 'demo':confirmReplace(()=>install(assembly()));break
  case 'folder':case 'open':confirmReplace(()=>$(a==='open'?'#files':'#folder').click());break
  case 'save':save();break
  case 'source':sourceEditor();break
  case 'png':{view.draw({selection:false});view.renderer.domElement.toBlob(blob=>download(blob,'Axis.png'));break}
  case 'rays':toggleRays(!view.liveRays);break
  case 'trace':pause();renderChoice();break
  case 'quickguide':openTour();break
  case 'gallery':showGallery();break
  case 'help':showHelp();break
  case 'about':dialog('Axis · Editor OpenUSD',`<p>Editor de escritorio en el navegador. Los archivos se procesan en memoria en este dispositivo. Al usar Copilot, los mensajes y datos que consulte el modelo se envían a Codex.</p><p>Motor disponible en este contexto: ${canNative()?'OpenUSD (WebAssembly)':'lector de compatibilidad Three.js'}. Para proyectos con referencias, abre la carpeta completa o un USDZ.</p><p class="info">Sombreado PBR con Three.js, trazado de rayos por CPU o GPU y simulación aproximada con Rapier. No se ejecutan extensiones de Kit, PhysX, scripts, redes MDL ni servicios Nucleus. La vista puede diferir en instancias, animaciones, materiales y colisiones. Conserva una copia del original.</p>`);break
 }
}
function toggleRays(on){
 const active=view.setLiveRays?.(on)||false
 control('rays').classList.toggle('active',active)
 control('rays').setAttribute('aria-pressed',String(active))
 if(on&&!active)notice('El modo de rayos en vivo requiere WebGL 2 compatible.')
 else if(active)notice('Rayos en pantalla · resolución adaptativa',2700)
 updateRayStats(view.rayFPS)
 view.invalidate();return {enabled:active,fps:view.rayFPS||0}
}
function updateRayStats(){
 control('rays').classList.toggle('active',!!view.liveRays)
 control('rays').setAttribute('aria-pressed',String(!!view.liveRays))
 const gpu=$('#gpu'),label=view.liveRays?'Rayos · En vivo':view.software?'Visor CPU':view.low?'WebGL 2 · Eco':'WebGL 2'
 if(originalText(gpu)!==label)gpu.textContent=label
}
async function startRender(opts){
 if(recordUI?.status().state!=='idle')throw Error('Finaliza primero la grabación del visor 3D.')
 if(sim||trace||busy)throw Error('Detén primero la operación activa.')
 if(opts.width!=null&&(opts.width<240||opts.width>1920))throw Error('Usa un ancho entre 240 y 1920 px.')
 pause();busy=true
 try{
  if(opts.engine!=='gpu'){view.invalidate();view.draw()}
  const startCPU=async()=>{trace=(await import('../rendering/cpu.js')).render(view,$('#render'),download,act,opts)}
  if(opts.engine==='gpu'&&!view.software){
   try{trace=(await import('../rendering/trace.js')).render(view,$('#render'),download,act,opts)}
   catch{notice('No se pudo iniciar la GPU. Renderizando por CPU.');await startCPU()}
  }else await startCPU()
 }finally{busy=false}
}
function renderChoice(){
 const engines=[['cpu','CPU · sin GPU dedicada']]
 if(!view.software)engines.push(['gpu','GPU · trazado progresivo'])
 const choose=(k,rows,value)=>selectHtml(k,rows,value)
 dialog('Renderizar escena','<label class="modalField">Motor'+choose('renderEngine',engines,'cpu')+'</label><div id="qualitySettings"></div><div class="info" id="renderHint"></div>','Renderizar',()=>startRender({engine:$('#renderEngine').value,width:+$('#renderWidth').value,quality:$('#renderQuality').value}))
 const settings=()=>{
  const gpu=$('#renderEngine').value==='gpu'
  const widths=gpu?[320,400,640,960,1280]:[320,640,960,1280,1920]
  const quality=gpu?[['draft','Vista previa · 4 muestras'],['normal','Equilibrada · 12 muestras'],['fine','Final · 32 muestras']]:[['draft','Borrador · sombras'],['normal','Normal · reflejos'],['fine','Alta · 4 muestras por píxel']]
  $('#qualitySettings').innerHTML='<label class="modalField">Anchura de imagen'+choose('renderWidth',widths.map(x=>[String(x),x+' px']),gpu?'400':'640')+'</label><label class="modalField">Calidad'+choose('renderQuality',quality,gpu?'draft':'normal')+'</label>'
  $('#renderHint').textContent=gpu?'Empieza con 400 px. El trazador calcula la imagen por partes y se pausa en segundo plano. Más resolución y muestras aumentan el tiempo.':'El procesador calcula la imagen en segundo plano. Elige un borrador para revisar luces y sombras.'
 }
 $('#renderEngine').onchange=settings;settings()
}
function keyDown(e){
 if(visitMode||walkUI?.active)return
 if(pathUI)return pathUI.key(e)
 if(pathRun){if(e.key==='Escape'){e.preventDefault();pathRun.abort()}return}
 if($('#toolIndex')?.open||$('#stLab')?.open||$('#models').open||$('#io').open||$('#gallery').open||$('#onboarding')?.open||$('#peoplePanel')?.open||$('#sharePanel')?.open||$('#clampPanel')?.open||$('#safetyPanel')?.open)return
 if(snapUI?.active&&!modal.open&&!e.target.closest('#objectSnapPanel')&&['Escape','Enter'].includes(e.key)){
  e.preventDefault();if(e.key==='Escape')snapUI.close();else snapUI.apply()
  return
 }
 if(e.key==='Escape'&&!cat.hidden&&!modal.open&&!sim&&!trace){openCatalog();return}
 if(e.key==='Escape'&&softUI?.active&&!modal.open&&!sim&&!trace){softUI.close();return}
 if(e.altKey&&e.key.toLowerCase()==='s'&&!e.repeat&&!modal.open){e.preventDefault();route('safety');return}
 if(e.target.closest('#pilot,#flow,#stLab,#aoPanel,#mixer,#io,#models,#wiringPanel,#r03Panel,#r03Dock,#softPanel,#softDock')||modal.open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.altKey)return
 if(r03UI?.active&&e.key==='Escape'){r03UI.close();return}
 let k=e.key.toLowerCase()
 if(k==='s'&&e.shiftKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();route('objectSnap');return}
 if(k==='k'&&(e.ctrlKey||e.metaKey)){e.preventDefault();openTools?.();return}
 if(k==='l'&&!e.ctrlKey&&!e.metaKey&&!e.repeat){
  e.preventDefault();document.body.classList.remove('full');route('lighting');return
 }
 if(k==='escape'&&!popup.hidden){popup.hidden=true;return}
 if(k==='escape'){popup.hidden=true;if(trace)route('exittrace');else if(sim)stopSim();else if(play)pause();else if(document.body.classList.contains('full'))route('expand');else select(null);return}
 const a=(e.ctrlKey||e.metaKey)?{o:'open',n:'new',s:'save',z:e.shiftKey?'redo':'undo',y:'redo',d:'duplicate'}[k]:e.shiftKey&&k==='a'?'add':{q:'select',w:'translate',e:'rotate',r:'scale',s:'snap',f:'focus',g:'grid',h:'hide',i:'key',' ':'play',tab:'expand',home:'home',delete:'delete',backspace:'delete',f2:'rename','1':'front','3':'side','7':'top','?':'help',arrowleft:'prev',arrowright:'next'}[k]
 if(a){e.preventDefault();route(e.shiftKey&&a==='play'?'simulate':a,control(a))}
}


let robot=null,target=new T.Object3D(),titleRight,results=[],page=0,searchAbort,assetAbort,queryTimer
const cat=$('#catalog')
function showRobot(){
 setSide('props')
 if(innerWidth<=750)$('#right').classList.add('mobile')
 titleRight??=$('#right .title').innerHTML
 $('#right .title').innerHTML=icon('Bot',18,'#ff934c')+'Control del robot<div class="grow"></div>'+act('zero','Reiniciar','RotateCcw')
 document.body.classList.remove('full');$('#inspector').inert=false;$('#right').classList.add('robotOpen')
 const ends=robot.links.filter(e=>robot.chain(e).length)
 const rigName=e=>{let p=e.b;while(p?.parent&&p.parent!==doc.root&&!p.userData.catalog&&!p.userData.articulation)p=p.parent;return label(p)}
 const selected=robot.ends.find(e=>robot.chain(e).some(a=>a.o===sel||a.b===sel||a.a===sel))||robot.ends.find(e=>{for(let a=e.b;a;a=a.parent)if(a===sel)return true;return false})
 if(selected)robot.choose(selected)
 else if(doc.factory&&camIndex>0){
  // A close camera may be following a different arm from the first one in
  // the USD hierarchy. Keep the requested view when taking manual control.
  const nearest=robot.ends.map(e=>({e,d:e.b.getWorldPosition(new T.Vector3()).distanceToSquared(view.orbit.target)})).sort((a,b)=>a.d-b.d)[0]
  if(nearest)robot.choose(nearest.e)
 }
 const html=block('ik','Cinemática inversa',field('Efector',selectHtml('tcp',ends.map(e=>[e.b.uuid,rigName(e)+' / '+label(e.b)]),robot.end.b.uuid))+
 '<div class="info">Arrastra el manipulador en el visor o edita el objetivo en coordenadas globales.</div>'+ 
 '<div class="field tf"><label>Objetivo · '+(doc.unit===1?'m':doc.unit===.01?'cm':'ud')+'</label><div class="xyz">'+[0,1,2].map(i=>'<span><em>'+'XYZ'[i]+'</em>'+num('goal'+i,0,view.step/100)+'</span>').join('')+'</div></div><div id="residual" class="info"></div><details class="tcpoffset"><summary>Ajustar punto de herramienta</summary><div class="field tf"><label>Desplazamiento local</label><div class="xyz">'+[0,1,2].map(i=>'<span><em>'+'XYZ'[i]+'</em>'+num('offset'+i,0,view.step/100)+'</span>').join('')+'</div></div></details>')+
 block('motors','Ejes del robot',robot.axes.map((e,i)=>`<div class="jointfield" data-joint="${i}"><div><span class="orange">${e.linear?'P':'R'}</span> ${esc(label(e.o))}<small>${e.j.axis} · ${e.linear?'ud':'°'}</small></div>${slider('axis'+i,e.value,e.j.min,e.j.max,e.linear?.0001:.1)}</div>`).join(''))+
 '<div class="simfoot">'+act('keep','Aplicar pose','Check','btn accent')+act('simulate','Detener','Square','btn muted')+'</div>'+
 '<div class="empty">Los ejes de la cadena se controlan por cinemática. Aplicar pose guarda las transformaciones y objetivos de los motores. Detener restaura la pose anterior.'+(robot.notes.length?' Hay uniones adicionales fuera del árbol cinemático.':'')+'</div>'
 $('#inspector').innerHTML=html;$('#inspector').scrollTop=0;document.querySelectorAll('#inspector .heading button').forEach(b=>b.disabled=true)
 view.scene.add(target);target.position.copy(robot.forward());$('.catalogBtn').hidden=true
 view.tr.setSpace('world');view.tr.setMode('translate')
 view.ik=()=>syncRig(robot.inverse(target.position));view.tr.attach(target)
 const pt=target.position.clone().project(view.camera)
 if((!doc.factory||camIndex===0)&&(Math.abs(pt.x)>.8||Math.abs(pt.y)>.8))view.focus(sel&&sel.userData.catalog?sel:doc.root)
 $('#tcp').onchange=e=>{robot.choose(ends.find(t=>t.b.uuid===e.target.value));target.position.copy(robot.worldTip());syncRig()}
 robot.axes.forEach((edge,i)=>{
  const change=e=>{target.position.copy(robot.set(edge,+e.target.value));syncRig()}
  $('#saxis'+i).oninput=change;$('#axis'+i).onchange=change
 })
 for(let i=0;i<3;i++)$('#offset'+i).onchange=e=>{robot.tip.setComponent(i,+e.target.value);target.position.copy(robot.worldTip());syncRig()}
 for(let i=0;i<3;i++)$('#goal'+i).onchange=e=>{target.position.setComponent(i,+e.target.value);view.ik()}
 syncRig()
}
function syncRig(err=0){
 robot.axes.forEach((e,i)=>{
  const r=$('#saxis'+i)
  const sharedRoot=link=>{let cur=link;for(let i=0;i<robot.links.length;i++){const prior=robot.links.find(a=>a.b===cur.a);if(!prior)break;cur=prior}return cur.a||cur.b}
  r.closest('.jointfield').hidden=sharedRoot(e)!==sharedRoot(robot.end)
  r.value=e.value;r.style.setProperty('--ratio',100*(e.value-e.j.min)/(e.j.max-e.j.min||1)+'%')
  $('#axis'+i).value=fmt(e.value)
 })
 for(let i=0;i<3;i++)$('#goal'+i).value=fmt(target.position.getComponent(i))
 for(let i=0;i<3;i++)$('#offset'+i).value=fmt(robot.tip.getComponent(i))
 const mm=doc.unit*err*1000
 $('#residual').textContent=(mm>1?'Objetivo sin alcanzar · ':'Error de posición · ')+mm.toFixed(2)+' mm'
 $('#residual').style.color=mm>1?'#ffb17a':'#85d5ae'
 view.invalidate()
}
function activeAssets(){return [...map.values()].filter(o=>o.userData.catalog)}
import {loadCategories} from '../catalog/catalog.js'
const catHandle=$('#catalogHeight'),catPanel=$('article'),heightKey='axis.catalog.height.v1'
let catHeight=0,catTree,catGroup='',dragHeight=null,navLoading
try{catHeight=Number(localStorage.getItem(heightKey))||0}catch{}
function catalogSize(px=catHeight,persist=false){
 const available=catPanel.clientHeight
 const max=Math.max(112,available-Math.min(112,available*.28)),min=Math.min(max,196)
 const height=Math.round(Math.max(min,Math.min(max,px||Math.max(282,available*.375))))
 cat.style.height=height+'px'
 catHandle.setAttribute('aria-valuemin',Math.round(min))
 catHandle.setAttribute('aria-valuemax',Math.round(max))
 catHandle.setAttribute('aria-valuenow',height)
 cat.classList.toggle('compactCat',height<248)
 if(persist){
  catHeight=px?height:0
  try{localStorage.setItem(heightKey,String(catHeight))}catch{}
 }
}
catHandle.onpointerdown=e=>{
 if(e.button!==0||dragHeight)return
 e.preventDefault();catHandle.setPointerCapture(e.pointerId)
 dragHeight={pointer:e.pointerId,start:e.clientY,h:cat.getBoundingClientRect().height}
 catHandle.classList.add('sizing')
}
catHandle.onpointermove=e=>{if(dragHeight?.pointer===e.pointerId)catalogSize(Math.max(1,dragHeight.h+dragHeight.start-e.clientY))}
catHandle.onlostpointercapture=()=>{
 if(!dragHeight)return
 dragHeight=null;catHandle.classList.remove('sizing')
 catalogSize(cat.offsetHeight,true)
}
catHandle.ondblclick=()=>catalogSize(0,true)
catHandle.onkeydown=e=>{
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
 e.preventDefault();e.stopPropagation()
 catalogSize(e.key==='Home'?1:e.key==='End'?Infinity:cat.offsetHeight+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?64:16),true)
}
new ResizeObserver(()=>{if(!cat.hidden&&!dragHeight)catalogSize()}).observe(catPanel)
const catOpen=new Set(),catPath=$('#catPath'),catNav=$('#catNav'),catToggle=$('#catToggle')
let catCursor='',catPrefix='',catPrefixTime=0
// Keep the editor's viewport shortcuts out of keyboard navigation in the dock.
cat.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()})
function catFocus(row,move=true){
 if(!row)return
 const old=catPath.querySelector('[tabindex="0"]')
 if(old&&old!==row)old.tabIndex=-1
 row.tabIndex=0;catCursor=row.dataset.category
 if(move)row.focus({preventScroll:true})
 const offset=row.getBoundingClientRect().top-catPath.getBoundingClientRect().top
 if(offset<0)catPath.scrollTop+=offset
 else if(offset+row.offsetHeight>catPath.clientHeight)catPath.scrollTop+=offset+row.offsetHeight-catPath.clientHeight
}
function renderCategories(reveal=false,focus=false){
 if(!catTree)return
 const {nodes,root,stale}=catTree
 const here=nodes.get(catGroup)||root
 catGroup=here.id
 if(reveal){
  for(const id of here.path.slice(0,-1))catOpen.add(id)
  catCursor=here.id
 }
 const oldTop=catPath.scrollTop
 const itemHTML=(entry,index,list)=>{
  const expandable=!!entry.children.length,opened=expandable&&catOpen.has(entry.id)
  const selected=entry===here,depth=entry.path.length
  const marker=expandable?icon(opened?'ChevronDown':'ChevronRight',13):''
  const glyph=icon(expandable?(opened?'FolderOpen':'Folder'):'Box',14)
  const label=entry.path.map(id=>nodes.get(id).name).join(' / ')
  const row=`<button type="button" role="treeitem" tabindex="-1" data-category="${esc(entry.id)}"
   aria-level="${depth}" aria-posinset="${index+1}" aria-setsize="${list.length}" aria-selected="${selected}"${expandable?' aria-expanded="'+opened+'"':''}
   title="${esc(label)} · ${entry.count}" style="--level:${depth-1}" class="${!opened&&!selected&&here.path.includes(entry.id)?'containsSelection':''}">
   <span class="catChevron" aria-hidden="true">${marker}</span>${glyph}<span class="catName">${esc(entry.name)}</span><small>${entry.count}</small></button>`
  return row+(opened?entry.children.map(itemHTML).join(''):'')
 }
 catPath.innerHTML=root.children.map(itemHTML).join('')
 catPath.scrollTop=oldTop
 const rows=[...catPath.children]
 const target=rows.find(b=>b.dataset.category===catCursor)||catPath.querySelector('[aria-selected="true"]')||rows[0]
 if(target){
  target.tabIndex=0;catCursor=target.dataset.category
  if(focus||reveal)catFocus(target,focus)
 }
 $('#catHome small').textContent=root.count
 $('#catHome').setAttribute('aria-pressed',String(!catGroup))
 $('#catScope').hidden=!catGroup
 $('#catShortcuts').hidden=!!catGroup
 $('#catScope span').textContent=here.name
 $('#catScope').title=here.path.map(id=>nodes.get(id).name).join(' / ')
 $('#catRefresh').title='Categorías de NVIDIA · '+new Date(catTree.date).toLocaleString('es-ES')+' · Actualizar'
 $('#catRefresh').classList.toggle('orange',stale)
 if(stale)$('#catRefresh').title+=' · Copia local'
}
function catExpand(node,opened){
 if(opened)catOpen.add(node.id);else catOpen.delete(node.id)
 catCursor=node.id;renderCategories(false,true)
}
function catChoose(node){
 if(node.children.length)catOpen.add(node.id)
 catGroup=node.id;renderCategories(true,true);lookup(0)
}
catToggle.onclick=()=>{
 catNav.hidden=!catNav.hidden
 catToggle.setAttribute('aria-expanded',String(!catNav.hidden))
 if(!catNav.hidden)renderCategories(true)
}
catPath.onclick=e=>{
 const button=e.target.closest('[data-category]')
 if(!button)return
 const n=catTree.nodes.get(button.dataset.category)
 if(n.children.length&&e.target.closest('.catChevron'))catExpand(n,!catOpen.has(n.id))
 else catChoose(n)
}
catPath.onkeydown=e=>{
 const button=e.target.closest('[data-category]')
 if(!button)return
 const node=catTree.nodes.get(button.dataset.category)
 let next
 switch(e.key){
  case 'ArrowDown':next=button.nextElementSibling;break
  case 'ArrowUp':next=button.previousElementSibling;break
  case 'Home':next=catPath.firstElementChild;break
  case 'End':next=catPath.lastElementChild;break
  case 'ArrowRight':
   if(node.children.length){
    if(catOpen.has(node.id))next=button.nextElementSibling
    else catExpand(node,true)
   }
   break
  case 'ArrowLeft':
   if(catOpen.has(node.id))catExpand(node,false)
   else next=[...catPath.children].find(el=>el.dataset.category===node.path.at(-2))
   break
  case 'Enter':case ' ':catChoose(node);break
  default:{
   if(e.ctrlKey||e.altKey||e.metaKey||e.key.length!==1)return
   const now=performance.now(),letter=e.key.toLowerCase()
   catPrefix=(now-catPrefixTime>700?'':catPrefix)+letter;catPrefixTime=now
   const rows=[...catPath.children],i=rows.indexOf(button)+1
   const find=term=>rows.slice(i).concat(rows.slice(0,i)).find(b=>catTree.nodes.get(b.dataset.category).name.toLowerCase().startsWith(term))
   next=find(catPrefix)
   if(!next){catPrefix=letter;next=find(letter)}
  }
 }
 e.preventDefault();catFocus(next)
}
async function categoryIndex(refresh=false){
 if(catTree&&!refresh)return catTree
 if(navLoading)return navLoading
 const el=$('#catPath')
 el.textContent='Cargando categorías de NVIDIA…';$('#catRefresh').disabled=true
 navLoading=loadCategories(refresh).then(tree=>{
  catTree=tree;renderCategories(true);return tree
 }).catch(e=>{el.textContent='Categorías no disponibles. Pulsa actualizar.';throw e})
 .finally(()=>{navLoading=null;$('#catRefresh').disabled=false})
 return navLoading
}
async function listCategory(id=''){
 const tree=await categoryIndex(),n=tree.nodes.get(id)
 if(!n)throw Error('Categoría desconocida. Consulta catalog.categories.')
 return {id:n.id,name:n.name,count:n.count,stale:tree.stale,children:n.children.map(x=>({id:x.id,name:x.name,count:x.count,hasChildren:!!x.children.length}))}
}
$('#catHome').onclick=()=>{catGroup='';$('#query').value='';renderCategories(true);lookup(0)}
$('#catReset').onclick=()=>{catGroup='';renderCategories(true);lookup(0);$('#query').focus()}
$('#catRefresh').onclick=()=>categoryIndex(true).then(()=>lookup(0)).catch(e=>notice(e.message))
function openCatalog(){
 if(cat.hidden&&flowUI)flowUI.open(false)
 cat.hidden=!cat.hidden
 $('article').classList.toggle('browse',!cat.hidden)
 $('.catalogBtn').setAttribute('aria-expanded',String(!cat.hidden))
 if(cat.hidden)return
 if(innerWidth<=950)$('#left').classList.remove('mobile')
 catalogSize();categoryIndex().then(()=>renderCategories(true)).catch(()=>{})
 if(!results.length)lookup(0)
 $('#query').select()
}
async function lookup(n,strict=false,category=catGroup){
 clearTimeout(queryTimer)
 searchAbort?.abort()
 const q=$('#query').value.trim(),info=$('#searchInfo')
 for(const c of $$('#catShortcuts button'))c.classList.toggle('active',originalText(c)===q)
 if(!cat.hidden){catalogSize();categoryIndex().catch(()=>{})}
 searchAbort=new AbortController();const {signal}=searchAbort
 results=[];$('#results').innerHTML='';info.textContent='Buscando en Hugging Face…'
 $('#nextPage').disabled=$('#backPage').disabled=true
 page=Math.max(0,n);$('#page').textContent='Página '+(page+1)
 try{
  let node=null
  if(category){
   node=(await categoryIndex()).nodes.get(category)
   if(signal.aborted)return
   if(!node)throw Error('Categoría desconocida. Consulta catalog.categories.')
  }
  if(category!==catGroup){catGroup=category;renderCategories(true)}
  const found=await search(q,page,signal,node)
  if(signal.aborted)return
  results=found
  info.textContent=results.length?results.length+' modelos · Arrastra al visor o pulsa +.':'Sin resultados. Prueba otra categoría o término.'
  if(!q&&node?.count)$('#page').textContent='Página '+(page+1)+' / '+Math.ceil(node.count/16)
  $('#results').innerHTML=results.map((item,i)=>`<div class="asset" draggable="true" data-index="${i}" title="${esc(item.name)} · ${esc(item.dataset)}"><img loading="lazy" crossorigin="anonymous" referrerpolicy="no-referrer" draggable="false" alt="" src="${esc(item.image)}"><button class="plus" title="Añadir ${esc(item.name)}">${icon('Plus')}</button><strong>${esc(item.name)}</strong><a target="_blank" rel="noopener noreferrer" href="${esc(item.url)}">${esc(item.dataset.split('/')[0])} ${icon('ExternalLink',11)}</a></div>`).join('')
  for(const el of $$('.asset')){
   el.querySelector('img').onerror=e=>{e.target.outerHTML=icon('Box',42)}
   el.ondragstart=e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-axis-asset',el.dataset.index);$('#view').classList.add('dragging')}
   el.ondragend=()=>$('#view').classList.remove('dragging')
   el.querySelector('button').onclick=()=>insertAsset(+el.dataset.index)
   el.ondblclick=e=>{if(!e.target.closest('button,a'))insertAsset(+el.dataset.index)}
  }
  $('#results').scrollTop=0;$('#nextPage').disabled=!results.hasMore;$('#backPage').disabled=page===0
 }catch(e){if(!signal.aborted){results=[];info.textContent=e.message;$('#backPage').disabled=!page}if(strict)throw e}
}
$('#query').oninput=()=>{clearTimeout(queryTimer);queryTimer=setTimeout(()=>lookup(0),550)}
$('#query').onkeydown=e=>{if(e.key==='Enter')lookup(0)}
$('#submitQuery').onclick=()=>lookup(0)
$('#backPage').onclick=()=>lookup(page-1)
$('#nextPage').onclick=()=>lookup(page+1)
for(const el of $$('#catShortcuts button'))el.onclick=()=>{$('#query').value=originalText(el);lookup(0)}
function dropPosition(e){
 const b=$('#view').getBoundingClientRect(),r=new T.Raycaster(),p=new T.Vector3()
 r.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-2*(e.clientY-b.top)/b.height),view.camera)
 if(!r.ray.intersectPlane(new T.Plane(view.up,0),p)||p.distanceTo(view.orbit.target)>view.size*20)r.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(view.camera.getWorldDirection(new T.Vector3()),view.orbit.target),p)
 return p
}
async function insertAsset(i,point,strict=false){
 if(busy||sim||trace||!results[i])return
 const item=results[i],ui=$('#loadAsset')
 pause();busy=true;assetAbort=new AbortController()
 const signal=assetAbort.signal
 const status=t=>{ui.querySelector('span').textContent=t}
 status('Buscando '+item.name+'…');ui.hidden=false
 try{
  const src=await fetchPackage(item,status,signal)
  status('Componiendo la escena de OpenUSD…')
  const asset=await readStage(src)
  if(signal.aborted)return
  let meshCount=0;asset.root.traverse(o=>{if(o.isMesh)meshCount++})
  if(!meshCount)throw Error('No se pudo componer la geometría.'+(canNative()?' Revisa la ficha en Hugging Face.':' Abre Axis en un contexto con OpenUSD WASM.'))
  const prefix='SimReady/'+item.dataset.replace('/','_')+'/'+item.rev+'/'
  const path=prefix+asset.source.path
  doc.packages??=new Map()
  doc.packages.set(path,{source:asset.source,prefix,item:{...item,image:undefined},license:src.license})
  if(asset.urls){doc.urls??=new Map();asset.urls.forEach(url=>doc.urls.set(url,url))}
  edit(()=>{
   const p=baseRoot(),wrapper=group(clean(item.name,p),p)
   wrapper.userData.catalog={path,license:src.license,url:item.url,dataset:item.dataset}
   const root=asset.root.children.find(o=>o.name===asset.dp)||asset.root.children.find(o=>groupMat(o))||asset.root.children[0]
   if(!root)throw Error('Falta el prim raíz.')
   wrapper.add(root)
   root.userData.ref={path,prim:root.userData.orig}
   const factor=asset.unit/doc.unit
   wrapper.scale.setScalar(factor)
   if(asset.axis!==doc.axis)wrapper.rotation.x=(asset.axis==='Z'?-1:1)*Math.PI/2
   p.updateWorldMatrix(true,false)
   const box=new T.Box3().setFromObject(wrapper)
   if(box.isEmpty())throw Error('El paquete no contiene geometría visible.')
   const center=box.getCenter(new T.Vector3()),up=doc.axis.toLowerCase()
   center[up]=box.min[up]
   const dest=point||view.orbit.target.clone()
   if(!point){dest[up]=0;if(doc.demo)dest.x+=1.36}
   wrapper.position.copy(p.worldToLocal(dest.clone()).sub(p.worldToLocal(center)))
   wrapper.userData.initial=pose(wrapper)
   expanded.add(p.uuid);sel=wrapper
  })
  if(!point)view.focus(sel)
  if(innerWidth<=950)$('#left').classList.remove('mobile')
  if(activeAssets().length&&view.root.children.length===1){const size=new T.Box3().setFromObject(doc.root).getSize(new T.Vector3()).length();view.size=Math.max(view.size,size*.5)}
  notice(item.name+' · '+src.license+' · '+meshCount+(meshCount===1?' malla':' mallas')+(asset.warnings.length?' · Revisa los avisos en Capas.':''),5400)
  ;(doc.warnings??=[]).push(...asset.warnings)
 }catch(e){if(strict)throw e;if(!signal.aborted)error(e);else notice('Descarga cancelada.')}
 finally{ui.hidden=true;busy=false;assetAbort=null}
}


function setSide(side){
 if(side!=='props')snapUI?.close()
 if(side!=='pilot')photoUI?.cancel()
 const right=$('#right')
 $('#mixer').hidden=side!=='lights';$('#pilot').hidden=side!=='pilot'
 right.classList.toggle('extra',side!=='props')
 right.classList.toggle('chat',side==='pilot')
 $('#openPilot').classList.toggle('on',side==='pilot')
 if(side!=='props'){document.body.classList.remove('full');right.classList.add('mobile')}
 else if(innerWidth>750)right.classList.remove('mobile')
 if(side==='lights')renderLights()
}
const colorHex=c=>'#'+new T.Color().fromArray(c).getHexString()
function orientLamp(o,point){
 o.updateWorldMatrix(true,false)
 const m=new T.Matrix4().lookAt(o.getWorldPosition(new T.Vector3()),point,view.up)
 o.quaternion.setFromRotationMatrix(m).premultiply(o.parent.getWorldQuaternion(new T.Quaternion()).invert());markTransform(o)
}
function createLamp(type,p={}){
 edit(()=>{
  const root=baseRoot(),[name,kind]=lights[type]
  const o=group(clean(p.name||name,root),root)
  const l=lamp(type,view.step)
  o.userData={kind,light:l,lightEdit:true}
  const offset=new T.Vector3(-1.6,-2,2.4).multiplyScalar(view.step)
  if(doc.axis==='Y')offset.set(offset.x,offset.z,-offset.y)
  o.position.copy(root.worldToLocal(p.position?vec(p.position):view.orbit.target.clone().add(offset)))
  if(type==='dome')o.position.set(0,0,0)
  else orientLamp(o,p.aim?vec(p.aim):view.orbit.target)
  patchLight(o,p)
  o.userData.initial=pose(o);sel=o;expanded.add(root.uuid);view.setTool(type==='dome'?'rotate':'translate')
 })
 if($('#pilot').hidden)setSide('props')
}
function patchLight(o,p){
 const l=o.userData.light
 for(const k of ['intensity','exposure','temperature','kelvin','shadow','angle','softness','width','height','radius'])if(p[k]!=null)l[k]=p[k]
 if(p.temperature&&p.kelvin==null)l.kelvin=true
 if(p.color)l.color=new T.Color(p.color).toArray()
 if(p.aim)orientLamp(o,vec(p.aim))
 o.userData.lightEdit=true
}
function lightFields(l){
 const t=l.type
 return block('illum','Luz · '+lights[t][0],
 field('Intensidad',num('lintensity',l.intensity,.1,0))+
 field('Exposición',slider('lexposure',l.exposure,-12,12,.1))+
 field('Color',`<input type="color" id="lbase" value="${colorHex(l.color)}">`)+
 field('Temperatura',selectHtml('lkelvin',[['false','Color base'],['true','Kelvin']],String(l.kelvin)))+
 (l.kelvin?field('Kelvin',slider('ltemperature',l.temperature,1000,10000,50)):'')+
 (['spot','sun','point'].includes(t)?field('Sombras',selectHtml('lshadow',[['true','Activadas'],['false','Desactivadas']],String(l.shadow))):'')+
 (['spot','sun'].includes(t)?field(t==='sun'?'Diámetro °':'Semicono °',num('langle',l.angle,.1,0,90)):'')+
 (t==='spot'?field('Suavidad',slider('lsoftness',l.softness)):'')+
 (['area','tube'].includes(t)?field('Ancho',num('lwidth',l.width,.05,.001)):'')+
 (t==='area'?field('Alto',num('lheight',l.height,.05,.001)):'')+
 (['point','spot','tube','disk'].includes(t)?field('Radio',num('lradius',l.radius,.01,.001)):'')+
 (t==='dome'?act('hdri','Mapa HDRI…','Image','wide')+'<div class="info">'+esc(l.texture||'HDR, EXR, PNG o JPEG equirectangular')+'</div>':t!=='point'?act('aim','Apuntar al centro de la vista','Crosshair','wide'):'')+
 act('lighting','Mezclador de luces','SlidersHorizontal','wide'))
}
$('#hdrInput').onchange=async e=>{
 const file=e.target.files[0],o=sel,stage=doc;e.target.value=''
 if(!file||o?.userData.light?.type!=='dome')return
 if(!/\.(hdr|exr|png|jpe?g)$/i.test(file.name)||file.size>128e6)return notice('Usa un mapa HDR, EXR, JPEG o PNG de hasta 128 MB.')
 const path='AxisHDR/'+crypto.randomUUID().slice(0,8)+'_'+file.name.replace(/[^\w.-]/g,'_')
 const bytes=new Uint8Array(await file.arrayBuffer());if(stage!==doc||!map.has(o.uuid))return
 edit(()=>{(doc.extraFiles??={})[path]=bytes;Object.assign(o.userData.light,{texture:path,newTexture:true});o.userData.lightEdit=true})
 notice('Mapa asignado. Guarda como USDZ para incluirlo.')
}
function rangeChange(id,apply){
 const el=$('#'+id),range=$('#s'+id)
 if(!el)return
 watch(id,v=>apply(v))
 if(!range)return
 let before
 range.oninput=()=>{
  if(sim||trace||busy)return
  before??=snapshot();apply(+range.value);el.value=range.value
  range.style.setProperty('--ratio',100*(+range.value-range.min)/(range.max-range.min)+'%');view.invalidate()
 }
 range.onchange=()=>{if(before)commit(before);before=null}
}
function watchLamp(o){
 for(const k of ['intensity','exposure','temperature','kelvin','shadow','angle','softness','width','height','radius'])rangeChange('l'+k,v=>patchLight(o,{[k]:typeof v==='string'?v==='true':v}))
 watch('lbase',color=>patchLight(o,{color}))
}
function renderLights(){
 const g=doc.lighting,host=$('#mixer'),top=host.scrollTop
 const list=[...view.lighting.units.keys()]
 const mix=(k,n,min=0,max=6,step=.05)=>field(n,slider('mix'+k,g[k]??studio('plant')[k],min,max,step))
 host.innerHTML=`<div class="title">${icon('Sun',17,'#ffc460')}Iluminación<div class="grow"></div><button id="leaveMix" title="Volver a propiedades">${icon('X')}</button></div>
 <div class="mixbody">
 ${doc.factory?`<h4>Iluminación general <small>L</small></h4>
 ${mix('ev','Exposición · EV',-3,2,.05)+mix('key','Ventanas')+mix('environment','Ambiente',0,2,.01)+mix('ceiling','Luminarias · ×',0,3,.05)+mix('ceilingK','Techo · K',2700,6500,50)}
 <div class="mixQuick"><button id="mixReset">Restablecer</button><button id="mixSave">Guardar como inicio</button></div>`:''}
 <h4>Luces de escena <small>${list.length}</small></h4>
 <div class="lampgrid">${Object.entries(lights).map(([k,[n,t,i]])=>act('light-'+k,n,i)).join('')}</div>
 ${list.map(o=>`<div class="lampitem"><button data-lamp="${o.uuid}"><b style="background:${colorHex(o.userData.light.color)}"></b><span>${esc(label(o))}</span></button>${act('eye-'+o.uuid,'',o.visible?'Eye':'EyeOff')}</div>`).join('')}
 <h4>Luz del visor</h4>
 <div class="studios">${Object.entries(studios).map(([id,[n,...s]])=>`<button data-studio="${id}" class="${id===g.preset?'chosen':''}"><b style="--key:${id==='scene'?'#777':s[5]};--rim:${id==='scene'?'#27292e':s[7]}"></b>${n}</button>`).join('')}</div>
 ${(doc.factory?'':mix('key','Principal')+mix('environment','Entorno',0,4)+mix('ev','Exposición',-6,6,.1))+mix('fill','Relleno')+mix('rim','Contraluz')+mix('rotation','Giro °',-180,180,1)}
 ${field('Sombras',selectHtml('gshadow',[['true','Activadas'],['false','Desactivadas']],String(g.shadows)))}
 ${field('Fondo','<div class="pair"><input type="color" id="gbg" value="'+(g.background||'#393f48')+'"><button id="bgreset">Gradiente</button></div>')}
 <div class="info">La luz del visor afecta a la previsualización y al render. Las luces de escena se guardan en USD. Usa «Solo escena» para aislarlas.</div></div>`
 host.scrollTop=top
 $('#leaveMix').onclick=()=>setSide('props')
 host.querySelectorAll('[data-lamp]').forEach(b=>b.onclick=()=>{setSide('props');select(map.get(b.dataset.lamp));$('#inspector').scrollTop=0})
 host.querySelectorAll('[data-studio]').forEach(b=>b.onclick=()=>edit(()=>doc.lighting=studio(b.dataset.studio)))
 for(const k of ['key','fill','rim','environment','ev','rotation','ceiling','ceilingK'])rangeChange('mix'+k,v=>g[k]=v)
 if(doc.factory){
  $('#mixReset').onclick=()=>edit(()=>{rememberLight(null);doc.lighting=defaultPlantLight()})
  $('#mixSave').onclick=()=>notice(rememberLight(g)?'Guardado para la próxima carga en este navegador.':'No se pudo guardar en este navegador.')
 }
 watch('gshadow',s=>g.shadows=s==='true');watch('gbg',v=>g.background=v)
 $('#bgreset').onclick=()=>edit(()=>g.background='')
}

import {catalog,check,interpolate} from '../copilot/commands.js'
import {mountFlow} from '../automation/flows/flow.js'
import {mountPilot} from '../copilot/pilot.js'
let openTour,openTools,showGallery,trackDriver=false,walkUI,pilotUI,processUI,machineUI,dispatchUI,signalsUI,modelsUI,plantAO,flowUI,plantModule,visiting=false,visitTime=0,camIndex=0
function cameraList(){return [...plantModule.views,...(doc.operators||[]).map(j=>[j.title]),...plantModule.detailViews]}
function station(i,slide=0){
 walkUI?.stop()
 if(!doc.factory)return
 if(view.camera.isOrthographicCamera){view.setCamera('perspective');$('#vname').textContent='Perspectiva'}
 const changed=i!==camIndex
 camIndex=i;$('#station').value=String(i)
 const job=doc.operators?.[i-plantModule.views.length]
 const detail=plantModule.detailViews[i-plantModule.views.length-(doc.operators?.length||0)]
 trackDriver=i===23||!!job?.camera.follow
 if(detail){
  const [,eye,aim,fov]=detail
  view.camera.fov=fov;view.camera.zoom=1;view.camera.updateProjectionMatrix()
  view.orbit.target.fromArray(aim)
  view.camera.position.fromArray(eye).sub(view.orbit.target)
   .multiplyScalar(Math.max(1,1.1/view.camera.aspect)).add(view.orbit.target)
  view.orbit.update();view.invalidate()
 }else if(job){
  view.camera.fov=[33,36].includes(i)?38:job.camera.fov||33
  view.camera.zoom=1;view.camera.updateProjectionMatrix()
  view.camera.position.fromArray(job.camera.position)
  if(job.role==='quality')view.camera.position.sub(new T.Vector3().fromArray(job.camera.target)).multiplyScalar(1.19).add(new T.Vector3().fromArray(job.camera.target))
  view.orbit.target.fromArray(job.camera.target)
  job.camera.follow?.(view)
  view.orbit.update();view.invalidate()
 }else if(!visiting||changed||i!==13)plantModule.factoryCamera(view,i,slide,frame)
 $('#waterButton').classList.toggle('active',i===13)
 if(changed||!visiting){processUI?.open(i);processUI?.update(doc,frame)}
}
function setTour(value){
 if(value&&preview?.trial)pause()
 visiting=value
 $('#tourPlay').innerHTML=icon(value?'Square':'Clapperboard')+(value?'Salir':'Visita')
 $('#tourPlay').title=value?'Salir de la visita':'Iniciar visita'
 if(value){dispatchUI?.open(false);machineUI?.show(false);visitTime=0;if(!sim&&!trace){setFrame(doc.start);preview?.reset()}if(!play&&!sim&&!trace)route('play')}
}
async function loadFactory(playing=false,tour=false,postExample=false){
 if(busy||sim||trace)throw Error('Detén antes la simulación o el render.')
 busy=true;notice('Montando la planta Nova Cola…',30000)
 try{
  plantModule??=await import('../factory/factory.js')
  const factory=await plantModule.factory()
  factory.operators=await operators(factory)
  if(postExample){
   const post=new T.Mesh(new T.BoxGeometry(.08,.08,1.12),material(['Signal red','#dc4051',.15,.42]))
   post.position.set(11.28,-1,1.58)
   post.name=t('Poste','Post');post.userData.kind='Mesh'
   post.castShadow=post.receiveShadow=true;factory.root.children[0].add(post)
  }
  install(factory);$('#toast').hidden=true
 }finally{busy=false}
 if(playing||tour)await playback()
 if(tour)setTour(true)
}
function pathOf(o){
 const parts=[];for(let n=o;n&&n!==doc.root;n=n.parent)parts.unshift(n.name)
 return '/'+parts.join('/')
}
function objectBy(id){
 if(!id&&sel)return sel
 if(map.has(id))return map.get(id)
 const matches=id?[...map.values()].filter(o=>label(o)===id||o.name===id||pathOf(o)===id):[]
 if(matches.length!==1)throw Error(matches.length?'Nombre ambiguo. Usa UUID o ruta.':id?'No se encuentra '+id:'Selecciona un objeto o indica id.')
 return matches[0]
}
const brief=o=>o&&({id:o.uuid,name:label(o),path:pathOf(o),kind:kind(o),visible:o.visible})
function describe(o){
 if(!o)return null
 const m=groupMat(o),u=o.userData
 return {...brief(o),position:o.position.toArray(),world:o.getWorldPosition(new T.Vector3()).toArray(),rotation:o.rotation.toArray().slice(0,3).map(T.MathUtils.radToDeg),scale:o.scale.toArray(),diameterMM:u.diameterMM,person:u.person,operator:u.operator,conveyor:u.conveyor,clamp:u.clamp,body:u.body,deformable:u.deformable,medium:u.medium,joint:u.joint,light:u.light&&{...u.light,color:colorHex(u.light.color)},material:m?.color&&{name:m.name,color:'#'+m.color.getHexString(),metalness:m.metalness,roughness:m.roughness},keys:u.keys?.map(k=>k.frame)}
}
function rigInfo(robot=currentRig()){
 return robot?{end:brief(robot.end.b),tip:robot.worldTip().toArray(),offset:robot.tip.toArray(),effectors:robot.links.filter(e=>robot.chain(e).length).map(e=>brief(e.b)),axes:robot.axes.map((e,i)=>({index:i+1,name:label(e.o),value:e.value,linear:e.linear,min:e.j.min,max:e.j.max,axis:e.j.axis}))}:null
}
function capturePilot(){
 if(visitMode||!doc||busy||document.hidden)return null
 const photo=!walkUI?.active&&!$('#pilot').hidden&&photoUI?.takePending()
 if(photo)return photo
 return captureView({view,render:trace?$('#render canvas'):null,
  inspect:()=>inspectView({camera:view.camera,scene:view.scene,doc,frame,selected:sel,walking:!!walkUI?.active,software:!!view.software,trialRoot:view.trialRoot})})
}
function walkContext(){
 if(visitMode||!walkUI?.active||!doc.factory)throw Error('Entra en la fábrica en primera persona.')
 const ray=new T.Raycaster(),list=[]
 view.camera.updateMatrixWorld()
 doc.root.updateMatrixWorld()
 doc.root.traverseVisible(o=>{if(o.isMesh)list.push(o)})
 const around=[]
 for(const [x,y,where] of [[0,0,'centro'],[-.32,0,'izquierda'],[.32,0,'derecha'],[0,-.28,'abajo']]){
  ray.setFromCamera(new T.Vector2(x,y),view.camera)
  const hit=ray.intersectObjects(list,false).find(a=>a.object.material?.opacity>.2)
  if(!hit)continue
  const path=[]
  let o=hit.object.parent,labels
  while(o&&o!==doc.root){
   path.unshift(o.name)
   if(o.userData.shipping)labels=o.userData.shipping.slice(0,4)
   o=o.parent
  }
  around.push({where,path,distance_m:+hit.distance.toFixed(2),labels})
 }
 return {name:doc.name,readOnly:true,simulated:true,walk:walkUI.read(),frame,fps:doc.fps,around,
  filling:doc.line.at(frame),packing:doc.pack.at(frame),machining:doc.cnc.at(frame),pallets:doc.logistics.at(frame)}
}
function sceneInfo(){
 return {walk:walkUI?.read(),operators:jobList(),clamps:clamps?.list(),conveyors:conveyorList(),name:doc.name,unsaved:saved!==revision,engine:$('#engine').textContent,axis:doc.axis,metersPerUnit:doc.unit,objects:map.size,cables:doc.cables?.meshes.filter(o=>map.has(o.uuid)).length||0,selected:describe(sel),lighting:doc.lighting,lights:[...view.lighting.units.keys()].map(brief),gravity:doc.gravity,ground:doc.ground,simulating:!!sim,automatic:!!sim?.line,contacts:(sim||preview)?.stats,media:(sim||preview)?.media,walls:preview?.read?.(),playbackPhysics:!!sim?.line||!!preview&&play,robot:rigInfo(),frame,end:doc.end,fps:doc.fps,rate,playing:play||!!sim?.line,loop,workflow:flowUI?.status(),liveRays:!!view.liveRays,fpsLive:view.rayFPS||0,rendering:!!trace,renderStatus:trace?.status?.(),viewer:view.software?'cpu':'webgl2'}
}
function transformObject(o,p){
 if(p.name?.trim()){o.userData.label=p.name.trim();if(!o.userData.orig)o.name=clean(p.name,o.parent,o)}
 if(p.visible!=null){o.visible=p.visible;o.userData.visEdit=true}
 if(p.position)o.position.fromArray(p.position)
 if(p.rotation)o.rotation.set(...p.rotation.map(T.MathUtils.degToRad))
 if(p.scale)o.scale.fromArray(p.scale.map(x=>x||.0001))
 if(p.position||p.rotation||p.scale)markTransform(o)
}
function changeJoint(create,p){
 const old=create?null:objectBy(p.id)
 if(!create&&!old.userData.joint)throw Error('Selecciona una articulación.')
 const isLinear=p.type==='prismatic',j=create?{type:'revolute',axis:'Z',min:isLinear?-1:-90,max:isLinear?1:90,enabled:true,drive:false,target:0,a:'',b:''}:structuredClone(old.userData.joint)
 for(const k of ['type','axis','min','max','target','drive','contact','enabled'])if(p[k]!=null)j[k]=p[k]
 const eligible=bodyList().map(x=>x[0])
 for(const k of ['a','b'])if(p[k]!=null)j[k]=!p[k]||p[k]==='world'?'':objectBy(p[k]).uuid
 if(j.min>j.max)throw Error('Límites de articulación invertidos.')
 if(j.a===j.b||[j.a,j.b].some(id=>!eligible.includes(id)||map.get(id)?.getObjectByProperty('uuid',id===j.a?j.b:j.a)))throw Error('Elige dos cuerpos independientes.')
 edit(()=>{
  ensureBodies(j)
  if(create||p.align||p.a!=null||p.b!=null)align(j,p.anchor)
  if(p.pos0)j.pos0=p.pos0;if(p.pos1)j.pos1=p.pos1
  if(create){
   const root=baseRoot(),owner=root.children.find(x=>x.name==='Articulaciones')||group('Articulaciones',root)
   sel=group(clean(p.name||'Joint',owner),owner);expanded.add(root.uuid);expanded.add(owner.uuid)
   sections.delete('joint');revealObject(sel)
  }else sel=old
  Object.assign(sel.userData,{joint:j,kind:jointType(j.type),jointEdit:true})
 })
 return describe(sel)
}
function approveChange(){
 return new Promise((ok,no)=>{
  let accepted=false
  dialog('Reemplazar escena','Esta operación reemplaza la escena en la pestaña. Guarda antes cualquier trabajo que quieras conservar.','Continuar',()=>{accepted=true;ok()})
  modal.addEventListener('close',()=>{if(!accepted)no(Error('Cambio cancelado.'))},{once:true})
 })
}
async function execute(name,p={},signal){
 check(name,p)
 if(pathUI&&!['scene.info','help'].includes(name))throw Error(t('Cierra el editor de trayectorias.','Close the robot path editor first.'))
 if(pathRun&&!['scene.info','help','workflow.status','workflow.stop'].includes(name))throw Error(t('Trayectoria en ejecución.','A robot path is running.'))
 if(signal?.aborted)throw Error('Detenido.')
 if(visitMode)throw Error('Esta sala es de solo visita.')
 if(walkUI?.active&&!['scene.info','help','factory.walk'].includes(name))throw Error('Sal del paseo antes de editar la escena.')
 if(name==='help')return {rules:catalog.help.note,commands:Object.fromEntries(Object.entries(catalog).filter(([k])=>k.startsWith(p.prefix||'')).map(([k,{title,fields,note,sample}])=>[k,{title,fields,note,sample}]))}
 if(name==='scene.info')return sceneInfo()
 if(name==='robot.path')return followRobotPath(p,signal)
 if(name==='station.add')return addStation(signal)
 if(name.startsWith('panda.'))return pandaUI.command(name.slice(6),p,signal)
 if(name==='camera.analyze')return r03UI.analyzePhoto(photoUI.latest(),p,signal)
 if((name==='r03.prepare'||name==='r03.cycle')&&!r03UI.active)await stationUI.ready(signal)
 if(name.startsWith('r03.'))return r03UI.command(name.slice(4),p,signal)
 if(name.startsWith('soft.'))return softUI.command(name.slice(5),p,signal)
 if(name==='scene.compatibility')return compatibility(doc)
 if(name.startsWith('recording.'))return recordUI.action(name,p)
 if(name==='robot.reaches')return domes.list()
 if(name==='robot.reach')return changeReach(p)
 if(name==='conveyor.list')return conveyorList()
 if(name==='conveyor.set')return changeConveyor(p)
 if(name==='conveyor.demo'){
  if(saved!==revision)await approveChange()
  if(signal?.aborted)throw Error('Detenido.')
  return conveyorDemo(p.play!==false)
 }
 if(name==='person.status')return jobList()
 if(name==='clamp.list'){clamps.update();return clamps.list()}
 if(name.startsWith('wiring.'))return wiringUI.action(name,p)
 if(name.startsWith('safety.'))return safetyUI.action(name,p)
 if(name.startsWith('model.'))return modelsUI.action(name,p)
 if(name.startsWith('signal.'))return signalsUI.action(name,p)
 if(name==='factory.process'){
  if(!doc.factory)throw Error('Abre la fábrica.')
  if(p.refraction!=null)processUI.optics(p.refraction)
  const data=p.play?await processReplay(p.type,p.slow,p.detail):processData(doc,frame,p.type)
  return {...data,refraction:!view.software&&view.renderer.twinRefraction!==false}
 }
 if(name==='factory.curtain'){
  const {play,...props}=p
  if(Object.keys(props).length)updateCurtain(props)
  if(play)return processReplay('curtain')
  if(!doc.curtain)throw Error('Abre la fábrica.')
  return doc.curtain.read()
 }
 if(name==='factory.cnc'){
  if(!doc.cnc)throw Error('Abre la fábrica para consultar la máquina.')
  if(p.play)return replayCNC(p.play)
  if(p.show!=null)machineUI.show(p.show)
  return cncState()
 }
 if(name==='factory.pallets'){
  if(!doc.logistics)throw Error('Abre la fábrica para consultar los palés.')
  if(p.replay)return replayPallets()
  if(p.show!=null)dispatchUI.open(p.show)
  return dispatchState()
 }
 if(name==='factory.impact')return impact(p)
 if(name==='factory.walk')return walkUI.action(p)
 if(name==='factory.camera'){if(!doc.factory)throw Error('Abre la demo de fábrica.');if(p.index!=null&&p.index>=cameraList().length)throw Error('Cámara fuera de rango.');if(p.index===8)return impact();if(p.index!=null)changeStation(p.index);setTour(!!p.tour);return {camera:cameraList()[camIndex][0],tour:visiting}}
 if(name==='scene.list'){
  const all=[...map.values()].filter(o=>(!p.kind||kind(o)===p.kind)&&(!p.query||(pathOf(o)+' '+label(o)).toLowerCase().includes(p.query.toLowerCase())))
  return {total:all.length,items:all.slice(p.offset||0,(p.offset||0)+Math.min(p.limit||50,200)).map(brief)}
 }
 if(name==='scene.layers')return {layers:doc.layers,variants:doc.variants,warnings:doc.warnings}
 if(name==='mesh.info')return geometryInfo(objectBy(p.id),p)
 if(name==='object.info')return describe(objectBy(p.id))
 if(name.startsWith('workflow.'))return flowUI.action(name.slice(9),p)
 if(name==='flow.wait'){await interpolate(p.seconds,()=>{},signal);return {seconds:p.seconds}}
 if(name==='ui.action'&&p.action==='cancelAsset'){assetAbort?.abort();return {ok:true}}
 if(busy||modal.open)throw Error('Finaliza primero la operación abierta en el editor.')
 if(trace&&!(name==='ui.action'&&['savetrace','exittrace'].includes(p.action)))throw Error('Cierra primero el trazado de rayos.')
 if(name==='render.live')return toggleRays(p.enabled)
 if(name==='simulation.start'){
  if(!sim)await simulate(!!p.free,!!p.manual)
  else if(p.manual!==undefined)setProduction(!p.manual)
  if(!sim)throw Error('Se requiere una escena con cuerpos dinámicos o articulaciones activas.')
  return {simulating:true,automatic:!!sim.line,robot:rigInfo()}
 }
 if(name==='simulation.stop'){stopSim(!!p.keep);return {simulating:!!sim}}
 if(name.startsWith('robot.')){
  const r=currentRig()
  if(!r)throw Error('Inicia simulation.start con un robot articulado y free=false.')
  if(name==='robot.info')return rigInfo(r)
  const edge=name==='robot.axis'?r.axes[p.index-1]:null
  if(name==='robot.axis'&&(!edge||p.value<edge.j.min||p.value>edge.j.max))throw Error('Índice o valor fuera de límites. Consulta robot.info.')
  let effector
  if(name==='robot.tool'&&p.id){
   const o=objectBy(p.id)
   effector=r.links.find(e=>e.b===o&&r.chain(e).length)
   if(!effector)throw Error('Efector no válido.')
  }
  if(sim?.line)setProduction(false,r)
  let residual=0
  if(name==='robot.axis'||name==='robot.ik'){
   const axis=name==='robot.axis'
   const start=axis?edge.value:r.worldTip().clone(),goal=axis?null:vec(p.position)
   await interpolate(p.seconds,t=>{
    if(r!==robot)throw Error('Se detuvo el robot.')
    if(axis)target.position.copy(r.set(edge,start+(p.value-start)*t))
    else{target.position.lerpVectors(start,goal,t);residual=r.inverse(target.position)}
    syncRig(residual)
   },signal)
  }else if(name==='robot.reset'){target.position.copy(r.reset());syncRig()}
  else if(name==='robot.tool'){
   if(effector){r.choose(effector);$('#tcp').value=effector.b.uuid}
   if(p.offset)r.tip.fromArray(p.offset)
   target.position.copy(r.worldTip());syncRig()
  }
  return {...rigInfo(),residualMm:name==='robot.ik'?residual*doc.unit*1000:undefined}
 }
 if(name==='ui.action'){
  if(sim&&!['conveyor','reach','grid','rays','focus','home','expand','camera','top','front','side','ortho','perspective'].includes(p.action))throw Error('Detén primero la simulación.')
  if(!trace&&['exittrace','savetrace'].includes(p.action))throw Error('No hay render activo.')
  route(p.action,control(p.action)||$('#openPilot'));return {action:p.action,dialog:modal.open}
 }
 if(name==='render.start'){await startRender(p);return {rendering:!!trace}}
 if(name==='camera.capture'){
  const source=p.id?objectBy(p.id):sel&&kind(sel)==='Camera'?sel:null
  if(source&&kind(source)!=='Camera')throw Error('El objeto indicado no es una cámara.')
  return photoUI.capture({source,name:source?label(source):'Vista actual',fov:p.fov,frame,simulating:!!sim})
 }
 if(name==='camera.set'){
  trackDriver=false
  if(p.id){const o=objectBy(p.id);if(kind(o)!=='Camera'||sim)throw Error('Elige una cámara fuera de la simulación.');route('cam-'+o.uuid)}
  if(p.projection)route(p.projection)
  if(p.position)view.camera.position.fromArray(p.position)
  if(p.target)view.orbit.target.fromArray(p.target)
  view.orbit.update();view.invalidate();return {position:view.camera.position.toArray(),target:view.orbit.target.toArray()}
 }
 if(sim)throw Error('Detén la simulación antes de editar la escena.')
 if(name==='scene.new'||name==='scene.apply'||name==='scene.variant'||name==='factory.open'){
  if(name==='scene.apply'||saved!==revision)await approveChange()
  if(signal?.aborted)throw Error('Detenido.')
  if(name==='factory.open'){await loadFactory(p.play,p.tour);return sceneInfo()}
  if(name==='scene.new'){
   if(p.demo)install(assembly())
   else emptyScene()
  }else{
   busy=true
   try{
    if(name==='scene.apply')await loadSource({path:'Escena.usda',files:{...doc.source?.files,'Escena.usda':new TextEncoder().encode(p.source)}})
    else{
     if(!doc.variants?.[p.index]?.variantNames.includes(p.value))throw Error('Variante desconocida.')
     await loadSource(doc.source,doc.variants.map((v,i)=>i===p.index?{...v,selection:p.value}:v))
    }
    revision=++counter;header()
   }finally{busy=false}
  }
  return sceneInfo()
 }
 if(name==='scene.usda'){
  const text=await plainStage(doc),offset=p.offset||0
  return {length:text.length,source:text.slice(offset,offset+Math.min(p.length||10000,32000))}
 }
 if(name==='scene.export'){
  const fmt=p.format||'usdz'
  if(fmt==='layer'&&(!doc.source||activeAssets().length))throw Error('Se requiere una capa de origen sin modelos añadidos.')
  if(['usd','usdc'].includes(fmt)&&!canNative())throw Error('Se requiere OpenUSD WASM.')
  const n=(p.name||doc.name).replace(/\.usd[acz]?$/i,'').replace(/[\\/:*?"<>|]/g,'_')+(fmt==='layer'?'_edicion.usda':fmt==='isaac'?'_Isaac.zip':'.'+fmt)
  busy=true
  try{download(await prepareDownload(fmt),n)}finally{busy=false}
  return {downloadRequested:n}
 }
 if(name==='mesh.create'){
  const g=fromTriangles(p)
  edit(()=>{
   const root=baseRoot(),o=new T.Mesh(g,material(presets[4]))
   o.name=clean(p.name||'Malla',root);o.userData.kind='Mesh';root.add(o)
   transformObject(o,p);o.userData.initial=pose(o);sel=o;expanded.add(root.uuid)
  })
  return geometryInfo(sel)
 }
 if(name==='mesh.move'||name==='mesh.extrude'){
  const o=objectBy(p.id),g=editGeometry(o,name.slice(5),p)
  edit(()=>{o.geometry=g;o.userData.geometryEdit=true;sel=o})
  return geometryInfo(o,{limit:4})
 }
 if(name==='clamp.attach'||name==='clamp.release'){
  const target=objectBy(p.id)
  if(target.userData.personPart!=null)throw Error('Ancla el objeto a la persona eligiendo una mano.')
  if(name==='clamp.attach'&&target.userData.operator?.auto)throw Error('Pon el puesto en manual antes de sujetar a la persona.')
  let state
  edit(()=>{
   if(name==='clamp.release'){
    state=releaseClamp(target)
    if(target.userData.keys?.length)target.userData.clampDetached=true
   }else{
    const anchor=objectBy(p.anchor)
    const basis=target.userData.clamp?.anchor===anchor.uuid?target.userData.clamp.localRotation:anchor.userData.grip?.target===target.name?anchor.userData.grip.localRotation:undefined
    state=attachClamp({...p,map,target,anchor,localRotation:basis,...clampOptions()})
    delete target.userData.clampDetached
   }
   markTransform(target)
  })
  return state
 }
 if(name==='person.task'){
  const job=doc.operators?.find(j=>j.role===p.role&&map.get(j.actor.uuid)===j.actor)
  if(!job)throw Error('No se encuentra el puesto en esta escena.')
  if(p.auto&&job.actor.userData.clamp)throw Error('Suelta el anclaje antes de volver al puesto.')
  const resume=play
  edit(()=>{enableOperator(job,p.auto);if(!p.auto)setPerson(job.actor,{action:'idle',distance:0})})
  if(resume)await playback()
  return job.status()
 }
 if(name==='person.animate'){
  const actor=objectBy(p.id)
  if(!actor.userData.person)throw Error('Selecciona una persona.')
  pause()
  const before=snapshot(),source=doc,stamp=revision,job=doc.operators?.find(j=>j.actor===actor)
  let changed=false
  try{
   return await animatePerson(actor,p,{signal,
    valid:()=>doc===source&&revision===stamp&&!sim&&!play&&!walkUI?.active,
    onChange:()=>{
     if(!changed&&job&&actor.userData.operator.auto)enableOperator(job,false)
     changed=true
     if(clamps?.size)clamps.update()
     footprints?.update();updateTF();view.invalidate()
    }})
  }finally{
   if(changed&&doc===source&&revision===stamp){
    markTransform(actor);commit(before,true);if(sel===actor)inspector()
   }
  }
 }
 if(name==='person.create'||name==='person.set'){
  const obj=await applyPerson(p,name==='person.set'?objectBy(p.id):null)
  return describe(obj)
 }
 if(name==='object.create'){addShape(p.type,p);return describe(sel)}
 if(name.startsWith('object.')||name==='body.set'){
  const o=objectBy(p.id),u=o.userData
  select(o)
  if(name==='object.select')return describe(sel)
  if(name==='object.delete'){remove();return {deleted:o.uuid}}
  if(name==='object.duplicate')duplicate()
  if(name==='object.reset')route('reset')
  if(name==='object.transform')edit(()=>transformObject(o,p))
  if(name==='object.material'){
   if(!groupMat(o)?.color)throw Error('El objeto no tiene material de color.')
   const m=p.preset?material(presets.find(x=>x[0]===p.preset)):groupMat(o).clone()
   if(p.color)m.color.set(p.color)
   if(p.roughness!=null)m.roughness=p.roughness
   if(p.metalness!=null)m.metalness=p.metalness
   if(p.color||p.metalness!=null||p.roughness!=null)m.name='Personalizado'
   edit(()=>paint(m))
  }
  if(name==='body.set'){
   if(u.joint||u.light)throw Error('Se requiere geometría.')
   const {id,...rest}=p
   if(u.conveyor&&(p.mode==='dynamic'||p.shape&&p.shape!=='box'))throw Error('Quita el cuerpo de la cinta antes de cambiarlo a una forma incompatible.')
   if(u.medium||p.mode==='off'&&relatedJoints(o).length)throw Error(t('Revisa el tipo de física y las articulaciones.','Review physics type and joints.'))
   edit(()=>{
    if(p.mode==='off'){delete u.conveyor;delete u.conveyorDefault}
    u.body=p.mode==='off'?null:{...defaultBody(),...u.body,...rest}
    if(u.body?.mode!=='dynamic')delete u.deformable
    u.bodyEdit=true
   })
  }
  return describe(sel)
 }
 if(name.startsWith('joint.'))return changeJoint(name==='joint.create',p)
 if(name==='simulation.settings'){edit(()=>{Object.assign(doc,p);doc.gravityEdit=true});return {gravity:doc.gravity,ground:doc.ground}}
 if(name==='light.create'){createLamp(p.type,p);return describe(sel)}
 if(name==='light.set'||name==='light.map'){
  const o=objectBy(p.id)
  if(!o.userData.light)throw Error('Selecciona una luz.')
  if(name==='light.map'){if(o.userData.light.type!=='dome')throw Error('Selecciona una luz de entorno.');select(o);$('#hdrInput').click();return {pickerRequested:true}}
  edit(()=>patchLight(o,p));return describe(o)
 }
 if(name==='light.studio'){
  const {gradient,...changes}=p

  edit(()=>{doc.lighting={...p.preset?studio(p.preset):doc.lighting,...changes};if(gradient)doc.lighting.background=''})
  return doc.lighting
 }
 if(name==='timeline.set'){
  if(p.rate!=null&&![.25,.45,1,2].includes(p.rate))throw Error('Elige una velocidad de 0,25×, 0,45×, 1× o 2×.')
  if(p.fps===0||p.fps>240||p.end!=null&&p.end<=doc.start)throw Error('Revisa la duración o los fps.')
  if(p.id)select(objectBy(p.id))
  if(p.rate!=null){rate=p.rate;timeline()}
  if(p.end!=null||p.fps)edit(()=>{doc.end=p.end??doc.end;doc.fps=p.fps??doc.fps})
  if(p.frame!=null||frame>doc.end){setFrame(p.frame??doc.end);preview?.reset();if(preview?.trial){preview.step(frame/doc.fps);contacts()}}
  if(p.loop!=null&&p.loop!==loop)route('loop')
  if(p.key!=null&&Boolean(sel?.userData.keys?.some(k=>k.frame===frame))!==p.key)route('key')
  if(p.playing!=null&&p.playing!==play)await route('play')
  return {frame,end:doc.end,fps:doc.fps,rate,playing:play,loop}
 }
 if(name==='catalog.categories')return listCategory(p.category)
 if(name==='catalog.search'){
  $('#query').value=p.query||''
  if(cat.hidden&&$('#flow').hidden){cat.hidden=false;$('article').classList.add('browse');$('.catalogBtn').setAttribute('aria-expanded','true')}
  await lookup((p.page||1)-1,true,p.category||'');return results.map((item,i)=>({index:i+1,name:item.name,dataset:item.dataset}))
 }
 if(name==='catalog.add'){
  if(!results[p.index-1])throw Error('Busca primero un objeto en SimReady.')
  await insertAsset(p.index-1,p.position?vec(p.position):null,true)
  return describe(sel)
 }
 if(name==='ui.tree'){
  if(p.query!=null)$('#filter').value=p.query
  if(p.expand!=null){const o=objectBy(p.id);p.expand?expanded.add(o.uuid):expanded.delete(o.uuid)}
  treeMode='tree';renderTree();return {ok:true}
 }
 throw Error('Este nodo solo se ejecuta en un flujo.')
}
const liveState=new Map()
function applySignal(r,value){
 if(!sim)return
 const o=objectBy(r.target),key=r.property,x=Number(value)
 if(typeof value==='string'&&!value.trim()||!Number.isFinite(x)||Math.abs(x)>1e8)throw Error('Escala fuera de rango o valor no numérico.')
 if(key==='axis'){
  const rig=currentRig(),e=rig?.axes.find(a=>a.o===o)
  if(!e)throw Error('Eje inactivo. Inicia Simular con control de ejes.')
  if(sim.line)setProduction(false,rig)
  target.position.copy(robot.set(e,x));syncRig()
  return
 }
 if(!liveState.has(o)){
  const t=pose(o),v=o.visible,l=o.userData.light?.intensity
  liveState.set(o,()=>{applyPose(o,t);o.visible=v;if(l!=null)o.userData.light.intensity=l})
 }
 if(key==='light')o.userData.light.intensity=Math.max(0,x)
 else if(key==='visible')o.visible=!!x
 else{
  if(o.userData.body?.mode==='dynamic'||o.userData.body?.mode==='fixed'||robot?.active.has(o))throw Error('Usa un cuerpo cinemático, un objeto libre o su eje.')
  if(key.startsWith('r'))o.rotation[key[1]]=T.MathUtils.degToRad(x)
  else o.position[key]=x
 }
 view.invalidate()
}
try{
 if(visitMode&&!visitToken){
  document.body.replaceChildren()
  const msg=document.createElement('main')
  msg.style.cssText='display:grid;place-content:center;padding:24px'
  msg.textContent=t('Easy Twin · Abre la invitación completa que te ha enviado el anfitrión.','Easy Twin · Open the full invitation from your host.')
  document.body.append(msg)
 }else{
 setup()
 view.onLiveStats=updateRayStats
 control('rays').disabled=!!view.software
 if(!visitMode){
 signalsUI=mountSignals({$,esc,icon,notice,download,scene:()=>doc,objects:()=>map,find:objectBy,path:pathOf,simulating:()=>!!sim,run:()=>simulate(),apply:applySignal})
 modelsUI=mountModels({$,esc,icon,notice,download,signals:signalsUI,find:objectBy,path:pathOf,simulating:()=>!!sim,apply:applySignal,run:()=>simulate(),selected:()=>sel})
 function objectsFor(command){
  if(command==='robot.path')return [...map.values()].filter(o=>o.userData.robotPath).map(o=>({id:pathOf(o),label:label(o),selected:o===robotFor()?.object}))
  const camera=command==='camera.capture'
  return [...map.values()].filter(o=>camera?kind(o)==='Camera':o.userData.softBody)
   .map(o=>({id:camera?pathOf(o):o.name,label:label(o),selected:o===sel}))
 }
 flowUI=mountFlow({$,esc,icon,execute,notice,download,reviewPath(object){select(object);editRobotPath(false,true)},objectsFor,objects:()=>map,selected:()=>sel,select,robotFor,saveRobotFlow,peopleList:()=>people.map(o=>({id:o.uuid,name:label(o)})),closeCatalog:()=>{if(!cat.hidden)openCatalog()},simulating:()=>!!sim,stopSim})
 const components={view,notice,doc:()=>doc,selected:()=>sel,add:addMarker,blocked:componentBlocked}
 softUI=mountSoftBodies({...components,$,icon,esc,select,edit,prepare:prepareComponent})
 stationUI=mountStations({...components,objects:()=>map})
 pandaUI=mountPandas({...components,$,objects:()=>map,select,edit,flow:flowUI,prepare(){prepareComponent();softUI.close()}})
 endTools=mountTools({...components,objects:()=>map,select,dialog,modal,icon,esc,edit,panda:pandaUI,station:stationUI,flow:flowUI,addPanda:choosePanda,activeR03:()=>r03UI?.active,reopen:()=>stationUI.ready().then(()=>r03UI.open())})
 endTools.refresh()
 if(sel)inspector()
 r03UI=mountR03({$,icon,esc,flow:flowUI,view,notice,tools:()=>endTools.open(),
  acquire(){
   const current=doc,prior=frame,selection=sel
   const eye=view.camera.position.clone(),aim=view.orbit.target.clone(),{fov,near,far,zoom}=view.camera
   const ortho=view.camera.isOrthographicCamera
   prepareComponent()
   softUI.close()
   const station=stationUI.acquire()
   stationBefore=snapshot()
   if(station)view.lock(true)
   else setFrame(0)
   if(ortho){view.setCamera('perspective');$('#vname').textContent='Perspectiva'}
   select(station?.marker||doc.root.getObjectByName('R03_Descarga_FANUC_M710iC_50E'))
   view.select(null)
   view.camera.fov=52;view.camera.zoom=1;view.camera.near=.03/doc.unit
   view.camera.far=Math.max(view.camera.far,25/doc.unit);view.camera.updateProjectionMatrix()
   view.orbit.target.set(11.25,-.85,1.15)
   view.camera.position.set(12.25,.78,3.76)
   if(station){
    station.root.localToWorld(view.orbit.target)
    station.root.localToWorld(view.camera.position)
   }
   view.orbit.update();view.invalidate()
   async function resume(){
    // At 122 the first carton is on its pallet and R03 has withdrawn.
    if(current!==doc||!doc.factory||sim||busy)throw Error('R03 · Nova Cola')
    setFrame(122)
    await playback()
   }
   return {doc:station?.doc||doc,resume:station||!doc.factory?undefined:resume,release(restore){
    station?.release()
    stationBefore=null
    if(current!==doc)return
    if(station)view.lock(false)
    else if(restore)setFrame(prior)
    if(ortho){view.setCamera('orthographic');$('#vname').textContent='Ortográfica'}
    if(fov)view.camera.fov=fov
    view.camera.zoom=zoom;view.camera.near=near;view.camera.far=far;view.camera.position.copy(eye)
    view.orbit.target.copy(aim);view.camera.updateProjectionMatrix();view.orbit.update()
    select(selection);view.invalidate()
   }}
  }
 })
 pilotUI=mountPilot({$,esc,icon,execute,setSide,notice,scene:()=>doc.name,capturePilot,openSafety:()=>safetyUI.open()})
 photoUI=mountPhoto({view,icon,notice,openPilot:()=>{pilotUI.stopVoice();setSide('pilot');$('#cpInput').focus()}})
 wiringUI=createWiringController({icon,download,view,scene:()=>doc,objects:()=>map,path:pathOf,label,notice})
 safetyUI=createSafetyReview({icon,view,
  current:()=>({doc,map,revision,frame,signals:signalsUI.protocolCounts(),blocked:!!(busy||sim||trace||play||walkUI?.active)}),
  prepare:()=>{
   if(busy||sim||trace||walkUI?.active)throw Error('Vuelve al editor y detén la simulación antes de la revisión.')
   trackDriver=false;wiringUI?.restoreView();pause()
  },
  apply:object=>edit(()=>{
   object.name=clean(object.name,doc.root)
   doc.root.add(object)
   object.traverse(o=>{o.userData.initial=pose(o)})
   sel=object
  }),
  focus:id=>{const o=objectBy(id);select(o);view.focus(o);view.invalidate()},
  service:()=>({name:pilotUI.provider()==='claude'?'Claude Code':'Codex',local:pilotUI.local&&location.protocol==='http:'&&location.hostname==='127.0.0.1'}),
  send:prompt=>pilotUI.reviewSafety(prompt)
 })
 const modelQuery=new URLSearchParams(location.search),openModels=modelQuery.get('panel')==='models'
 const preset=modelQuery.get('model')||(openModels?modelQuery.get('preset'):null)
 if(['tank','motor','blank','filters'].includes(preset)||openModels){
  const tab=modelQuery.get('interface')==='1'?'meta':modelQuery.get('tab')
  modelsUI.action('model.open',{preset:['tank','motor','blank','filters'].includes(preset)?preset:undefined,tab:['blocks','edit','links','meta'].includes(tab)?tab:undefined})
 }
 const program=new URLSearchParams(location.search).get('program')
 if(['line','deposit','operario'].includes(program))flowUI.action(program,{})
 openClamps=mountClamps({icon,apply:execute,read:()=>({selected:sel?.uuid,objects:[...map.values()].filter(o=>o.userData.personPart==null).map(o=>({id:o.uuid,name:label(o),path:pathOf(o),person:!!o.userData.person})),clamps:clamps.list(),unit:doc.unit,axis:doc.axis})})
 openPeople=mountPeople({icon,software:!!view.software,read:()=>selectedPerson()?.userData.person||null,apply:async(p,editing)=>{
  const obj=await applyPerson(p,editing?selectedPerson():null)
  if(!editing){view.focus(obj);view.invalidate()}
  notice('Persona lista. Pulsa Espacio para ver la animación.',3600)
 }})
 const share=mountShare({icon,button:$('#shareVisit')})
 if(new URLSearchParams(location.search).get('share')==='1')share()
 snapUI=snapPanel({view,icon,esc,label,read:()=>({world:sceneWorld(),doc}),accept:acceptSnap,practice:snapPractice,
  restore:()=>{view.select(chosen.size>1?null:sel,chosen.size>1?[...chosen]:null);toolState()}})
 openTour=onboarding({icon,flow:flowUI})
 openTools=mountWorkspace({$,icon,esc,blocked:()=>busy||trace||visitMode||walkUI?.active,hasFactory:()=>!!doc?.factory,
  run(key,anchor,plantOnly){
   const launch=()=>{
    if(key==='models')return modelsUI.action('model.open',{tab:'blocks'})
    const button={pilot:'#openPilot',signals:'#openSignals',walk:'#walkButton',record:'#openRecord',share:'#shareVisit'}[key]
    if(button)return $(button).click()
    return route(key,anchor)
   }
   if(plantOnly&&!doc?.factory)return confirmReplace(()=>loadFactory(false).then(launch).catch(error))
   return launch()
  }
 })
 showGallery=mountGallery({host:$('#gallery'),esc,icon,openSoft,openPanda})
 titleRight=$('#right .title').innerHTML
 document.addEventListener('easy-twin-language',()=>{
  if(!sim&&doc&&!visitMode){robots=null;document.title=sampleFile(doc)+' · Easy Twin';header();renderTree();inspector()}
 })
 const galleryMode=new URLSearchParams(location.search).get('gallery')
 if(galleryMode==='1'||galleryMode==='safety')showGallery(galleryMode==='safety'?'Seguridad':'Todo')
 }
 mountLanguage()
 }
}catch(e){error(e)}

async function processReplay(key,slow=false,detail=false){
 if(!doc.factory||sim||busy||trace||!processIndex(key))throw Error('Abre la fábrica fuera de la simulación manual.')
 pause();machineUI?.show(false);dispatchUI?.open(false)
 setFrame(({curtain:55,close:104,strap:138,tank:detail?73:0})[key]||0);station(processIndex(key));processUI.slow(slow);processUI.auto()
 if(key==='tank'&&detail)processUI.zoom(true)
 doc.curtain?.reset(frame)
 await playback()
 return processData(doc,frame,key)
}
function curtainConfig(){
 const s=doc.curtain?.read()
 if(!s)return null
 return Object.fromEntries(['material','stiffness','elasticity','damping','opacity','color','thickness','enabled'].map(k=>[k,s[k]]))
}
function updateCurtain(p){
 if(!doc.curtain||sim||trace||busy)throw Error('Abre la fábrica fuera de la simulación manual.')
 if(p.opacity<.2||p.thickness<.5||p.thickness>6)throw Error('Usa opacidad de 0,2 a 1 y espesor de 0,5 a 6 mm.')
 const undo=snapshot()
 doc.curtain.configure(p)
 commit(undo,true)
 processUI.update(doc,frame)
 return doc.curtain.read()
}
function curtainEditor(){
 if(!doc.curtain)return notice('Abre la fábrica para configurar la cortina.')
 materialEditor({$,dialog,read:m=>m?curtainPresets[m]:curtainConfig(),apply:p=>execute('factory.curtain',{...p,play:!!doc.factory})})
}
