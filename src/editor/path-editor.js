import {Box3,Matrix4,Plane,Raycaster,Vector2,Vector3} from 'three'
import {t} from '../physical/language.js'
import {makePathRig} from '../robots/path-rig.js'
import {samplePath,sanitizePath,maxPathPoints} from '../robots/robot-path.js'
import {createPathOverlay} from '../robots/path-overlay.js'

const V=Vector3,coords=['X','Y','Z']
const clean=n=>+n.toFixed(5)
const atPoint=i=>'P'+String(i+1).padStart(2,'0')
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high))
const examples={
 arm:[[1.93,0,1.52],[1.68,-.70,2.1],[1.12,-1.24,2.5],[.32,-1.57,1.98],[-.16,-1.82,1.25]],
 r03:[[11.76,0,1.348],[11.76,-.11,1.8],[11.52,-.65,2.12],[11.07,-1.12,2.03],[10.61,-1.61,1.47]]
}

// The passive overlay belongs to the current selection. Its geometry follows
// the robot base and stays out of exports, scene picking and robot sensors.
export function savedPathOverlay(view,object){
 const data=sanitizePath(object.userData.robotPath)
 if(!data)return null
 let matrix
 const overlay=createPathOverlay(view)
 function sync(){
  object.updateWorldMatrix(true,false)
  if(matrix?.equals(object.matrixWorld))return overlay.sync()
  matrix=new Matrix4().copy(object.matrixWorld)
  const points=data.points.map(p=>new V(...p).applyMatrix4(matrix))
  const {samples}=samplePath(points.map(p=>p.toArray()),data.mode)
  overlay.update({points,samples,selected:-1})
 }
 sync()
 return {object,sync,dispose:overlay.dispose}
}

// Keep the teaching session isolated from authored transforms and animation.
// Editor coordinates are world-space metres. Stored points follow the robot.
export function openPathEditor({view,doc,map,owners,owner,hardware,example,icon,esc,notice,finish}){
 const unit=doc.unit||1,canvas=view.renderer.domElement,ray=new Raycaster()
 const panel=document.createElement('section'),hud=document.createElement('div')
 panel.id='pathPanel';hud.id='pathHud'
 for(const el of [panel,hud])el.setAttribute('translate','no')
 const $=id=>panel.querySelector('#rp'+id)
 const btn=(id,img,text='',hint=text)=>`<button type="button" id="rp${id}" title="${hint}" aria-label="${hint}">${icon(img,15)}${text}</button>`
 const field=(id,label,value,min='',max='')=>`<label>${label}<input type="number" id="rp${id}" step="any" min="${min}" max="${max}" value="${value}"></label>`
 const title=t('Trayectoria del robot','Robot path')
 const help=t('Haz clic para añadir puntos. Arrastra un punto para moverlo. Mayús al arrastrar cambia la altura.','Click to add points. Drag a marker to move it. Shift-drag to change its depth.')
 const current=t('Guardar la posición actual de la herramienta como punto','Record the current tool center as a waypoint')
 const draw=t('Dibujar','Draw')
 panel.setAttribute('aria-label',title)
 panel.innerHTML=`<div class="rpTitle">${icon('Route',18)}<h2>${title}</h2>
  ${btn('Undo','Undo2','',t('Deshacer','Undo'))}${btn('Redo','Redo2','',t('Rehacer','Redo'))}${btn('Close','X','',t('Cerrar','Close'))}</div>
  <div class="rpScroll">
   <div class="rpGroup"><div class="rpRow"><select id="rpRobot" aria-label="Robot">${owners.map((item,i)=>'<option value="'+i+'">'+esc(item.label)+'</option>').join('')}</select>${btn('Fit','Scan','',t('Encuadrar robot y trayectoria','Fit robot and path'))}</div>
    <div class="rpTabs">${btn('Linear','Waypoints',t('Rectas','Linear'))}${btn('Spline','Spline','Spline')}</div>
    <div class="rpRow">${btn('Draw','PenTool',draw)}${btn('Teach','Crosshair',t('Capturar TCP','Record TCP'),current)}</div>
    <div class="rpRow rpPlane"><label>${t('Plano','Plane')}<select id="rpPlane"><option>XY</option><option>XZ</option><option>YZ</option><option value="face">${t('Superficie','Surface')}</option></select></label>
    ${field('Depth','<span></span>',0)}</div>
    <p id="rpHint">${help}</p>
   </div>
   <div class="rpGroup"><div class="rpRow"><h3 id="rpCount"></h3>${btn('Insert','Plus','',t('Insertar punto después de la selección','Insert a point after the selection'))}
    ${btn('Up','ArrowUp','',t('Subir','Move earlier'))}${btn('Down','ArrowDown','',t('Bajar','Move later'))}${btn('Delete','Trash2','',t('Eliminar punto','Delete point'))}</div>
    <div id="rpLegend"><span>m</span><span>X</span><span>Y</span><span>Z</span></div><div id="rpList"></div>
    <div id="rpFields"><div class="rpRow"><b id="rpWhich"></b><span>${t('Coordenadas globales · m','World coordinates · m')}</span></div>
     <div class="rpRow rpXYZ">${coords.map(k=>field(k,k,0)).join('')}</div>
    </div>
   </div>
   <details class="rpGroup" id="rpJog"><summary>${t('Mover ejes y capturar TCP','Jog joints and record TCP')}</summary><div id="rpAxes"></div>
    <div class="rpRow">${btn('Home','RotateCcw',t('Pose inicial','Start pose'))}${btn('Record','Crosshair',t('Capturar TCP','Record TCP'),current)}</div></details>
   <p class="rpNote">${t('Vista cinemática de posición del TCP. No comprueba colisiones ni fija la orientación.','TCP position preview. Orientation is free and collisions are not checked.')}</p>
  </div>
  <div class="rpFoot">
   <div class="rpRow rpStats"><output id="rpLength"></output>${field('Speed',t('Vel. · m/s','Speed · m/s'),.25,.001,100)}</div>
   <div class="rpRow rpTransport">${btn('Start','SkipBack','',t('Volver al inicio','Rewind'))}${btn('Play','Play','',t('Reproducir','Play'))}
    <input id="rpSeek" type="range" min="0" max="10000" value="0" aria-label="${t('Recorrido','Progress')}"><output id="rpTime"></output></div>
   <div id="rpStatus" role="status"></div>
   <div class="rpRow">${btn('Cancel','X',t('Cancelar','Cancel'))}${btn('Save','Check',t('Guardar trayectoria','Save path'))}</div>
  </div>
  <div id="rpConfirm" hidden><p>${t('¿Descartar los cambios de esta trayectoria?','Discard changes to this path?')}</p><div class="rpRow">${btn('Keep','Undo2',t('Volver','Keep editing'))}${btn('Discard','Trash2',t('Descartar','Discard'))}</div></div>`
 hud.innerHTML=`<strong>${icon('Route',16)}<span></span></strong><div><i></i>${t('Trayectoria','Path')} <b></b>TCP</div>`
 const controller=new AbortController(),bind=(el,key,fn,capture=false)=>el.addEventListener(key,fn,{signal:controller.signal,capture})
 const cursor=document.createElement('output')
 cursor.id='rpCursor';cursor.hidden=true
 const message=s=>notice(s,3000)
 let rig,overlay,matrix,original,curve,points=[],selected=-1,mode='linear',speed=.25,progress=0,playing=false,drawOn=false,drag,dirty=false
 let actual,target,error=0,worst=0,history=[],future=[],onDiscard,closed=false
 const meters=p=>p.toArray().map(n=>clean(n*unit))
 const getState=()=>({mode,speed,points:points.map(p=>p.clone()),selected})
 const saveUndo=(state=getState())=>{history.push(state);if(history.length>80)history.shift();future=[];dirty=true}
 const normalIndex=()=>({XY:2,XZ:1,YZ:0}[$('Plane').value]??coords.indexOf(doc.axis))
 function updatePlane(){
  const i=normalIndex(),surface=$('Plane').value==='face'
  $('Depth').previousElementSibling.textContent=coords[i]+' · m'
  $('Depth').disabled=surface
  $('Depth').value=clean((points[selected]||actual).getComponent(i)*unit)
 }
 function modeDraw(on){
  if(on&&playing)setPlaying(false)
  drawOn=on
  $('Draw').setAttribute('aria-pressed',String(on))
  canvas.classList.toggle('pathDrawing',on)
  cursor.hidden=true
  $('Hint').textContent=on?help:t('Activa Dibujar para añadir puntos. Puedes arrastrar los marcadores y editar sus coordenadas.','Enable Draw to add points. Drag a marker or edit its coordinates.')
 }
 function setPlaying(on){
  playing=on
  if(on)modeDraw(false)
  const name=on?t('Pausar','Pause'):t('Reproducir','Play')
  $('Play').title=name;$('Play').setAttribute('aria-label',name)
  $('Play').innerHTML=icon(on?'Pause':'Play',15)
  $('Play').setAttribute('aria-pressed',String(on))
 }
 function showPose(){
  overlay.update({selected,actual,target})
  const length=curve.length*unit,duration=length/speed
  const diff=error*unit*1000,max=worst*unit*1000
  $('Length').textContent=length.toFixed(3)+' m  ·  '+duration.toFixed(2)+' s'
  $('Seek').value=Math.round(progress*10000)
  $('Time').textContent=(duration*progress).toFixed(2)+' s'
  const warning=diff>1
  $('Status').classList.toggle('rpWarn',warning||max>1)
  $('Status').textContent=!target?'TCP  '+meters(actual).map(n=>n.toFixed(3)).join('  ')+' m':
   (warning?t('Desvío TCP','TCP deviation'):t('Error TCP','TCP error'))+'  '+diff.toFixed(2)+' mm'+(max>1?'  ·  '+t('máx. ','max ')+max.toFixed(1)+' mm':'')
  if($('Jog').open)syncAxes()
  view.invalidate()
 }
 function seek(fraction,reset=false){
  if(!points.length)return
  if(reset){rig.reset();worst=0}
  progress=clamp(fraction,0,1);target=curve.at(progress)
  rig.move(target)
  actual=rig.tcp();error=actual.distanceTo(target);worst=Math.max(worst,error)
  showPose()
 }
 function choose(i,scroll=true){
  setPlaying(false);selected=i
  for(const item of $('List').children)item.setAttribute('aria-pressed',String(+item.dataset.index===selected))
  if(scroll&&$('List').children[i])$('List').children[i].scrollIntoView({block:'nearest'})
  showFields()
  if(i>=0){updatePlane();seek(curve.fractions[i],true)}
  else{target=null;progress=0;worst=error=0;rig.reset();actual=rig.tcp();showPose()}
 }
 function showFields(){
  $('Fields').hidden=selected<0
  if(selected>=0){
   $('Which').textContent=atPoint(selected)
   meters(points[selected]).forEach((value,i)=>$(coords[i]).value=value)
  }
  $('Up').disabled=selected<=0
  $('Down').disabled=selected<0||selected===points.length-1
  $('Delete').disabled=selected<0
 }
 const row=i=>'<b>'+atPoint(i)+'</b>'+meters(points[i]).map(n=>'<span>'+n.toFixed(3)+'</span>').join('')
 function updateGeometry(){
  curve=samplePath(points.map(p=>p.toArray()),mode)
  overlay.update({points,samples:curve.samples,selected})
  const valid=curve.length*unit>1e-6&&points.length>=2
  for(const key of ['Play','Start','Seek'])$(key).disabled=!valid
  const remove=original&&!points.length
  $('Save').disabled=!valid&&!remove
  $('Save').innerHTML=icon(remove?'Trash2':'Check',15)+(remove?t('Eliminar trayectoria','Delete path'):t('Guardar trayectoria','Save path'))
  $('Save').title=$('Save').textContent;$('Save').setAttribute('aria-label',$('Save').title)
  $('Undo').disabled=!history.length;$('Redo').disabled=!future.length
  $('Insert').disabled=$('Record').disabled=$('Teach').disabled=points.length>=maxPathPoints
 }
 function refresh(scroll=false){
  updateGeometry()
  $('Speed').value=speed
  $('Linear').setAttribute('aria-pressed',String(mode==='linear'))
  $('Spline').setAttribute('aria-pressed',String(mode==='spline'))
  $('Count').textContent=t('Puntos','Waypoints')+' · '+points.length
  $('Legend').hidden=!points.length
  $('List').innerHTML=points.length?points.map((_,i)=>'<button data-index="'+i+'">'+row(i)+'</button>').join(''):
   '<p>'+t('Captura el TCP o dibuja dos puntos para empezar.','Record the TCP or draw two points to begin.')+'</p>'
  choose(selected,scroll)
 }
 function edit(fn){
  saveUndo();fn();refresh(true)
 }
 function restore(from,to){
  if(!from.length)return
  to.push(getState())
  ;({mode,speed,points,selected}=from.pop())
  dirty=true;refresh(true)
 }
 function append(p){
  if(!p||points.length>=maxPathPoints)return
  if(points.at(-1)?.distanceTo(p)*unit<1e-6)return message(t('Elige otra posición.','Choose a different position.'))
  edit(()=>{points.push(p.clone());selected=points.length-1})
 }
 function insert(){
  if(!points.length)return append(actual)
  const a=points[selected],b=points[selected+1]
  const p=b?a.clone().lerp(b,.5):a.clone().add(new V(Math.max(.01/unit,rig.scale*.06),0,0))
  edit(()=>points.splice(++selected,0,p))
 }
 function reorder(by){
  const next=selected+by
  edit(()=>{points.splice(next,0,points.splice(selected,1)[0]);selected=next})
 }
 function remove(){
  if(selected>=0)edit(()=>{points.splice(selected,1);selected=Math.min(selected,points.length-1)})
 }
 function changeXYZ(i){
  if(selected<0)return
  const n=$(coords[i]).valueAsNumber
  if(!Number.isFinite(Math.fround(n/unit)))return showFields()
  if(n!==clean(points[selected].getComponent(i)*unit))edit(()=>points[selected].setComponent(i,n/unit))
 }
 function play(){
  if($('Play').disabled)return
  if(playing)return setPlaying(false)
  if(progress>=1||!target||progress===0)seek(0,true)
  setPlaying(true)
 }
 function tick(dt){
  if(!playing)return
  seek(progress+dt*speed/(curve.length*unit))
  if(progress>=1)setPlaying(false)
 }
 function syncAxes(){
  rig.axes.forEach((axis,i)=>{
   const v=clean(axis.value*(axis.linear?unit:1))
   $('Joint'+i).value=v
   if($('Value'+i)!==document.activeElement)$('Value'+i).value=v
  })
 }
 function jog(i,value){
  if(!Number.isFinite(value))return syncAxes()
  setPlaying(false)
  if(i==null)rig.reset()
  else rig.setAxis(i,value/(rig.axes[i].linear?unit:1))
  target=null;worst=error=progress=0;actual=rig.tcp();showPose()
 }
 function buildAxes(){
  $('Jog').hidden=!rig.axes?.length
  $('Axes').innerHTML=(rig.axes||[]).map((axis,i)=>{
   const label='J'+(i+1),factor=axis.linear?unit:1
   const limits=`min="${axis.min*factor}" max="${axis.max*factor}" step="any"`
   return `<label title="${esc(axis.name)}">${label}<input type="range" id="rpJoint${i}" ${limits}><input type="number" id="rpValue${i}" ${limits}>${axis.linear?'m':'°'}</label>`
  }).join('')
  rig.axes?.forEach((a,i)=>{
   $('Joint'+i).oninput=e=>jog(i,e.target.valueAsNumber)
   $('Value'+i).onchange=e=>{jog(i,e.target.valueAsNumber);e.target.value=clean(a.value*(a.linear?unit:1))}
  })
 }
 function aim(e){
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera(new Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),view.camera)
  return ray.ray
 }
 function project(e,anchor=null){
  if($('Plane').value==='face'){
   const meshes=[]
   for(const root of [doc.root,view.pandaRoot,view.aiRoot,view.effectorRoot])root?.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
   aim(e)
   return ray.intersectObjects(meshes,false)[0]?.point
  }
  const i=normalIndex(),h=anchor?anchor.getComponent(i):$('Depth').valueAsNumber/unit
  const r=aim(e),n=new V().setComponent(i,1)
  if(!Number.isFinite(h)||Math.abs(r.direction.dot(n))<.003)return null
  return r.intersectPlane(new Plane(n,-h),new V())
 }
 function pick(e){
  if(!drawOn||playing||drag||!$('Confirm').hidden)return
  const p=project(e)
  if(!p)return message(t('Gira la cámara, cambia de plano o pulsa sobre una superficie.','Orbit the camera, switch planes or click a surface.'))
  append(p)
 }
 function startDrag(i,e){
  if(drag||e.button!==0||!$('Confirm').hidden)return
  e.preventDefault();e.stopPropagation()
  choose(i)
  const start=points[i].clone(),axis=new V().setComponent(normalIndex(),1)
  const normal=view.camera.getWorldDirection(new V()).projectOnPlane(axis).normalize()
  const guide=new Plane().setFromNormalAndCoplanarPoint(normal,start)
  const hit=aim(e).intersectPlane(guide,new V())
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start,axis,hit,guide,moved:false}
  cursor.hidden=true
 }
 function dragPoint(e){
  if(!drag||drag.id!==e.pointerId)return
  e.preventDefault()
  const {start,axis,hit,guide}=drag
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return
  let next
  if(e.shiftKey&&hit){
   const h=aim(e).intersectPlane(guide,new V())
   if(h)next=start.clone().addScaledVector(axis,h.sub(hit).dot(axis))
  }else next=project(e,start)
  if(!next)return
  if(!drag.moved){saveUndo();drag.moved=true}
  points[selected]=next
  $('List').children[selected].innerHTML=row(selected)
  updateGeometry();showFields();updatePlane();worst=0;seek(curve.fractions[selected])
 }
 function endDrag(e){if(drag?.id===e.pointerId)drag=null}
 function hover(e){
  if(!drawOn||playing||drag||$('Plane').value==='face'||e.buttons)return cursor.hidden=true
  const p=project(e)
  if(!p)return cursor.hidden=true
  const r=canvas.getBoundingClientRect()
  cursor.hidden=false;cursor.textContent=meters(p).map(n=>n.toFixed(3)).join('  ')+' m'
  cursor.style.left=Math.max(2,Math.min(r.width-cursor.offsetWidth-5,e.clientX-r.left+15))+'px'
  cursor.style.top=Math.max(2,e.clientY-r.top-34)+'px'
 }
 function fit(factoryView=false){
  // Standalone FANUC markers are empty. Frame the actual assembly in its
  // display layer so the base, wrist and waypoints all fit together.
  const body=owner.object.userData.aiStation?hardware.station.wrist(owner.object)?.parent:null
  const box=new Box3().setFromObject(body||owner.object)
  const center=rig.tcp(),size=Math.max(rig.scale,.05/unit)
  if(box.isEmpty()||box.getSize(new V()).length()<.02*size)box.setFromCenterAndSize(center,new V().setScalar(size*1.6))
  for(const p of points)box.expandByPoint(p)
  box.expandByPoint(center)
  const cam=view.camera,dir=cam.position.clone().sub(view.orbit.target).normalize()
  if(factoryView===true)dir.set(.92,-.38,1.02).normalize()
  const half=Math.max(...box.getSize(new V()).toArray())*.72*Math.max(1,1/cam.aspect)
  view.orbit.target.copy(box.getCenter(new V()))
  cam.position.copy(view.orbit.target).addScaledVector(dir,half/Math.tan(Math.PI*16.5/180))
  view.orthoH=half;cam.near=Math.max(half*.001,.000001);cam.zoom=1
  view.layout();view.orbit.update();view.invalidate()
 }
 function useRobot(next,practice=false){
  const nextRig=makePathRig(doc,map,next,hardware)
  if(!nextRig){
   if(!rig)throw Error(t('Elige un robot articulado con ejes activos.','Choose an articulated robot with active joints.'))
   $('Robot').value=owners.indexOf(owner);return message(t('Este robot no tiene ejes activos.','This robot has no active joints.'))
  }
  rig?.stop();rig=nextRig;owner=next
  $('Robot').value=owners.indexOf(owner)
  hud.querySelector('span').textContent=owner.label
  owner.object.updateWorldMatrix(true,false)
  matrix=owner.object.matrixWorld.clone()
  original=sanitizePath(owner.object.userData.robotPath)
  points=(original?.points||[]).map(p=>new V(...p).applyMatrix4(matrix))
  if(practice)points=examples[practice].map(p=>new V(...p))
  speed=original?.speed??(practice ? .55 : .25)
  mode=original?.mode??(practice?'spline':'linear')
  actual=rig.tcp();progress=0;selected=points.length?0:-1
  future=[];history=[];dirty=false;drag=null
  $('Plane').value=doc.axis==='Z'?'XY':'XZ'
  buildAxes();modeDraw(!points.length);updatePlane();refresh()
  fit(!!doc.factory&&owner.kind==='r03'&&!owner.object.userData.aiStation)
 }
 function askDiscard(fn){
  if(!dirty)return fn()
  onDiscard=fn;setPlaying(false);drag=null
  for(const el of panel.children)if(el!==$('Confirm'))el.inert=true
  $('Confirm').hidden=false;$('Keep').focus()
 }
 function dispose(){
  if(closed)return
  closed=true
  controller.abort();rig?.stop();overlay?.dispose()
  cursor.remove();hud.remove();panel.remove()
  canvas.classList.remove('pathDrawing')
  document.body.classList.remove('pathEditing')
  view.lock(false);view.invalidate()
 }
 function save(){
  if($('Save').disabled||closed)return
  const inverse=matrix.clone().invert()
  const data=sanitizePath({mode,speed,points:points.map(p=>p.clone().applyMatrix4(inverse).toArray())})
  if(points.length&&!data)return message(t('Revisa las coordenadas y la velocidad.','Check the coordinates and speed.'))
  dispose();finish(owner,data)
 }
 const cancel=()=>askDiscard(()=>{dispose();finish(owner)})
 function key(e){
  if(closed)return
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
  if(!$('Confirm').hidden){if(k==='escape')$('Keep').click();return}
  if(k==='escape'){e.preventDefault();cancel();return}
  if(ctrl&&k==='s'){e.preventDefault();document.activeElement.blur();save();return}
  if(e.target.closest('input,select,textarea'))return
  if(ctrl&&['z','y'].includes(k)){e.preventDefault();$(k==='y'||e.shiftKey?'Redo':'Undo').click()}
  else if(k==='delete'||k==='backspace'){e.preventDefault();remove()}
  else if(k===' '&&!e.target.closest('button,summary')){e.preventDefault();play()}
  else if(k==='f'&&!ctrl)fit()
 }
 const actions={
  Linear:()=>mode!=='linear'&&edit(()=>mode='linear'),Spline:()=>mode!=='spline'&&edit(()=>mode='spline'),
  Teach:()=>append(actual),Record:()=>append(actual),Home:()=>jog(null),
  Draw:()=>{setPlaying(false);modeDraw(!drawOn)},Insert:insert,Up:()=>reorder(-1),Down:()=>reorder(1),Delete:remove,
  Play:play,Start:()=>{setPlaying(false);seek(0,true)},Fit:fit,
  Close:cancel,Cancel:cancel,Save:save,Undo:()=>restore(history,future),Redo:()=>restore(future,history),
  Keep:()=>confirmClose(false),Discard:()=>confirmClose(true)
 }
 function confirmClose(discard){
  $('Confirm').hidden=true
  for(const el of panel.children)el.inert=false
  if(discard)onDiscard?.()
  onDiscard=null
 }
 for(const [id,fn] of Object.entries(actions))$(id).onclick=fn
 $('List').onclick=e=>{const b=e.target.closest('button');if(b)choose(+b.dataset.index,false)}
 $('Plane').onchange=()=>{updatePlane();modeDraw(true)}
 $('Depth').onchange=()=>{if(!Number.isFinite($('Depth').valueAsNumber))updatePlane();modeDraw(true)}
 $('Robot').onchange=e=>{
  const next=owners[+e.target.value];e.target.value=owners.indexOf(owner)
  askDiscard(()=>useRobot(next))
 }
 $('Jog').ontoggle=()=>{if(!closed&&$('Jog').open)syncAxes()}
 $('Speed').onchange=e=>{
  if(!e.target.validity.valid||!Number.isFinite(e.target.valueAsNumber)){e.target.value=speed;return}
  saveUndo();speed=e.target.valueAsNumber;updateGeometry();showPose()
 }
 for(let i=0;i<3;i++)$(coords[i]).onchange=()=>changeXYZ(i)
 $('Seek').oninput=e=>{setPlaying(false);seek(+e.target.value/10000,true)}
 bind(document,'pointermove',dragPoint,true);bind(document,'pointerup',endDrag,true);bind(document,'pointercancel',endDrag,true)
 let down
 bind(canvas,'pointerdown',e=>{down=e.button===0?[e.clientX,e.clientY]:null})
 bind(canvas,'pointerup',e=>{
  if(down&&e.button===0&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<4)pick(e)
  down=null
 })
 bind(canvas,'pointercancel',()=>down=null)
 bind(canvas,'pointermove',hover);bind(canvas,'pointerleave',()=>cursor.hidden=true)
 bind(window,'blur',()=>{drag=null;setPlaying(false)})
 bind(window,'beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
 document.querySelector('main').append(panel);view.host.append(hud,cursor)
 document.body.classList.add('pathEditing')
 try{
  view.lock(true)
  overlay=createPathOverlay(view,startDrag)
  view.layout();useRobot(owner,example)
 }catch(e){dispose();throw e}
 return {tick,dispose,key,sync:()=>overlay.sync()}
}
