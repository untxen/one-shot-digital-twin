import * as T from 'three'
import {interpolate} from '../copilot/commands.js'
import {assertCodexAccess} from './camera-analysis.js'
import {rememberStep} from './step-details.js'
import {placeCell} from './station-panel.js'
import {lookupTool} from '../catalog/effectors.js'
import {prepareTool,originalTool} from './tool-source.js'

export const pandaModes=[['mezcla','Mezcla de 50 piezas'],['formas','Piezas por forma'],['color','Piezas por color']]
const tr=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const load=async(view,mode)=>(await import('./cell.js')).createPandaCell(view,mode)
const unavailable=()=>Error(tr('Selecciona el Panda en el árbol de la escena.','Select the Panda in the scene tree.'))
const running=()=>Error(tr('Detén antes el flujo.','Stop the workflow first.'))
const modeOf=o=>o?.userData.pandaCell?.mode

// Each stage marker owns its own workcell, camera, measurements and plan.
// The mode, tool and transform persist. Reopening a project rebuilds the rig.
export function mountPandas({$,view,doc,objects,selected,select,add,edit,blocked,notice,prepare,flow,create=load}){
 const bank=new Map(),root=view.pandaRoot=new T.Group()
 // Flow keeps one AbortSignal across all its steps, including manual pauses.
 // Bind that run to the live cell, not a UUID that undo can recreate.
 const runs=new WeakMap()
 root.name='Panda';view.scene.add(root)
 let adding=false,active,tracking
 const lastTarget=new T.Vector3(),delta=new T.Vector3()
 function clear(e){
  e.photo=e.vision=e.plan=null
  e.cell?.clearPlan()
 }
 function equip(e,id){
  if((e.cell.effector||'parallel')===id)return
  e.cell.setEffector(id,lookupTool(id)?options=>originalTool(id,options):undefined)
  clear(e);e.feed=e.image=null;view.invalidate()
 }
 async function change(marker,id,signal,progress){
  const e=bank.get(marker)
  if(!e)throw unavailable()
  await e.pending
  const manual=!signal||!!progress
  const check=()=>{
   signal?.throwIfAborted()
   if(bank.get(marker)!==e)throw unavailable()
   if(blocked()||active||manual&&flow.status().running)throw running()
   if(e.cell?.held)throw Error(tr('Deposita la pieza antes de cambiar de herramienta.','Place the part before changing tools.'))
  }
  check()
  await prepareTool(id,progress,signal)
  check()
  // A missing remote package must not strand the saved workcell offline.
  // Rebuild it only after the user explicitly selects a different tool.
  if(!e.cell&&e.error){
   const cell=await create(view,e.mode)
   try{check()}catch(error){cell.dispose();throw error}
   e.error=null;attach(e,cell)
  }
  if(!e.cell)throw unavailable()
  if((e.cell.effector||'parallel')===id&&(marker.userData.endTool||'parallel')===id)return
  if(manual&&flow.status().next)flow.action('stop')
  edit(()=>{
   equip(e,id)
   if(id==='parallel')delete marker.userData.endTool
   else marker.userData.endTool=id
  })
 }
 function track(e){
  if(!e.cell)return
  const {marker,anchor}=e
  marker.updateWorldMatrix(true,false)
  let visible=true
  for(let o=marker;o;o=o.parent)if(!o.visible){visible=false;break}
  if(anchor.visible===visible&&anchor.matrix.equals(marker.matrixWorld))return
  e.controller?.abort()
  clear(e)
  anchor.visible=visible;anchor.matrix.copy(marker.matrixWorld)
  anchor.updateMatrixWorld(true)
  e.feed=null;view.invalidate()
 }
 function attach(e,cell){
  e.cell=cell
  e.anchor=new T.Group();e.anchor.matrixAutoUpdate=false
  e.anchor.add(cell.root);root.add(e.anchor)
  view.selectionProxy?.set(e.marker,e.anchor)
  track(e)
  e.anchor.updateMatrixWorld(true)
  view.invalidate()
 }
 function remove(e){
  if(tracking===e)tracking=null
  e.controller?.abort()
  e.anchor?.removeFromParent()
  view.selectionProxy?.delete(e.marker)
  e.cell?.dispose();bank.delete(e.marker)
 }
 function reset(){
  for(const e of bank.values())remove(e)
 }
 function restore(marker){
  const e={marker,mode:modeOf(marker)}
  bank.set(marker,e)
  e.pending=create(view,e.mode).then(async cell=>{
   const id=marker.userData.endTool
   try{
    await prepareTool(id)
    if(bank.get(marker)!==e)return cell.dispose()
    if(id!==marker.userData.endTool){cell.dispose();return restore(marker)}
    e.cell=cell
    if(id)equip(e,id)
    attach(e,cell)
   }catch(error){e.cell=null;cell.dispose();throw error}
  }).catch(error=>{
   if(bank.get(marker)!==e)return
   e.error=error;notice(error.message)
  })
 }
 function refresh(){
  const map=objects()
  for(const e of bank.values()){
   const desired=e.marker.userData.endTool||'parallel'
   if(map.get(e.marker.uuid)!==e.marker||modeOf(e.marker)!==e.mode)remove(e)
   else if(e.cell&&(e.cell.effector||'parallel')!==desired){
    if(e.controller||e.cell.held||lookupTool(desired))remove(e)
    else equip(e,desired)
   }
   else track(e)
  }
  for(const o of map.values())if(modeOf(o)&&!bank.has(o))restore(o)
 }
 async function ready(bound){
  const selection=selected()
  const marker=modeOf(selection)?selection:bound?.marker||(bank.size===1?bank.keys().next().value:null)
  if(bound&&bank.get(marker)!==bound)
   throw Error(tr('Ha cambiado el Panda. Selecciona la célula y vuelve a iniciar el flujo.','The Panda changed. Select the workcell and restart the workflow.'))
  if(!marker)throw unavailable()
  if(bank.get(marker)?.error)restore(marker)
  const e=bank.get(marker)
  if(!e)throw unavailable()
  await e.pending
  if(e.error)throw e.error
  if(!e.cell||bank.get(marker)!==e||selected()!==selection)throw unavailable()
  track(e)
  if(!e.anchor.visible)throw unavailable()
  return e
 }
 function focus(marker=selected()){
  if(!bank.has(marker))return
  tracking=null
  if(view.camera.isOrthographicCamera){view.setCamera('perspective');$('#vname').textContent='Perspectiva'}
  const c=view.camera,span=Math.max(1,1.42/c.aspect)/doc().unit
  const target=marker.localToWorld(new T.Vector3(.22,0,.24))
  const dir=new T.Vector3(.74,-1.45,.84).transformDirection(marker.matrixWorld)
  c.zoom=1;c.near=.002*span;c.far=Math.max(c.far,span*100)
  c.position.copy(target).addScaledVector(dir,.58*span/Math.tan(T.MathUtils.degToRad(c.fov/2)))
  view.orbit.target.copy(target);c.updateProjectionMatrix();view.orbit.update();view.invalidate()
 }
 function followTool(){
  const marker=selected(),e=bank.get(marker)
  if(!e?.cell?.tcp)throw unavailable()
  if(tracking===e)return focus(marker)
  if(view.camera.isOrthographicCamera){view.setCamera('perspective');$('#vname').textContent='Perspectiva'}
  tracking=e
  const c=view.camera,span=Math.max(1,1.05/c.aspect)/doc().unit
  lastTarget.set(0,0,.046).applyMatrix4(e.cell.tcp.matrixWorld)
  const dir=new T.Vector3(-1,-.38,.42).transformDirection(e.cell.tcp.matrixWorld)
  c.zoom=1;c.near=.001*span;c.far=Math.max(c.far,span*100)
  c.position.copy(lastTarget).addScaledVector(dir,.098*span/Math.tan(T.MathUtils.degToRad(c.fov/2)))
  view.orbit.target.copy(lastTarget);c.updateProjectionMatrix();view.orbit.update();view.invalidate()
 }
 function show(e){
  select(e.marker);view.setTool('select')
  flow.robot(e.marker)
  requestAnimationFrame(()=>{if(selected()===e.marker&&tracking!==e)focus(e.marker)})
 }
 async function open(mode){
  if(active||adding||flow.status().running)throw running()
  prepare()
  if(!mode)return show(await ready())
  if(!pandaModes.some(([key])=>mode===key))throw unavailable()
  const scene=doc(),marker=new T.Group(),e={marker,mode}
  marker.name='Panda_'+mode;marker.userData.pandaCell={mode}
  placeCell(marker,scene,view,new T.Box3(new T.Vector3(-.5,-.65,.045),new T.Vector3(.96,.65,1.65)))
  marker.position.addScaledVector(view.up,.395/scene.unit)
  adding=true
  try{
   const cell=await create(view,mode)
   if(scene!==doc()||blocked()||flow.status().running){cell.dispose();throw unavailable()}
   bank.set(marker,e)
   try{attach(e,cell);add(marker)}catch(error){remove(e);throw error}
   show(e)
  }finally{adding=false}
 }
 async function restart(shuffle){
  if(active||flow.status().running)throw running()
  prepare()
  const e=await ready()
  if(flow.status().next)flow.action('stop')
  clear(e);e.cell.reset(shuffle)
 }
 function pick(){
  let selected=null
  for(const e of bank.values()){
   if(!e.anchor?.visible)continue
   const meshes=[]
   e.anchor.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
   const hit=view.ray.intersectObjects(meshes,false)[0]
   if(hit&&hit.distance<(view.pickedFace?.distance??Infinity)){
    view.pickedFace=hit;selected=e.marker
   }
  }
  return selected
 }
 function tick(now){
  for(const e of bank.values())track(e)
  const e=bank.get(selected())
  if(tracking!==e||view.camera?.isOrthographicCamera)tracking=null
  if(e&&e.marker.userData.endTool){
   const status=$('#pandaToolState')
   if(status){
    const text=e.error?.message||(!e.cell?tr('Cargando USD…','Loading USD…'):
     e.cell.canPick===false?e.cell.toolWarning:e.cell.gripController==='opposed-slides'?
     tr('Agarre disponible · dos correderas detectadas','Grasp available · two slides detected'):tr('Agarre disponible','Grasp available'))
    if(status.textContent!==text){
     status.textContent=text;status.classList.toggle('warn',!!e.error||e.cell?.canPick===false)
    }
   }
  }
  if(!e?.cell||!e.anchor.visible)return
  if(tracking){
   e.cell.tcp.updateWorldMatrix(true,false)
   delta.set(0,0,.046).applyMatrix4(e.cell.tcp.matrixWorld).sub(lastTarget)
   if(delta.lengthSq()>1e-16){
    lastTarget.add(delta);view.camera.position.add(delta);view.orbit.target.add(delta)
    view.orbit.update();view.invalidate()
   }
  }
  const follow=$('[data-act="followTool"]')
  if(follow&&follow.getAttribute('aria-pressed')!==String(!!tracking)){
   follow.setAttribute('aria-pressed',String(!!tracking))
   follow.classList.toggle('on',!!tracking)
  }
  const feed=$('#pandaFeed'),photo=$('#pandaPhoto')
  if(!feed||!photo)return
  const image=e.vision?.marked||e.photo?.image
  if(e.preview!==feed||e.image!==image){
   e.preview=feed;e.image=image
   photo.hidden=!image;feed.hidden=!!image
   if(image)photo.src=image
   else photo.removeAttribute('src')
  }
  if(image)return
  // The main viewer owns the sole animation loop. Read back only a visible,
  // changed wrist view, and avoid competing with software rendering.
  if(!feed.clientWidth||(e.feed===feed&&(!e.cell.pending||now<e.next)))return
  e.feed=feed;e.next=now+(view.software?900:160)
  try{feed.getContext('2d').drawImage(e.cell.preview(),0,0,feed.width,feed.height)}
  catch(error){e.next=Infinity;notice(error.message)}
 }
 async function command(name,p={},external){
  external?.throwIfAborted()
  if(name==='observe')prepare()
  const e=await ready(runs.get(external)),{cell}=e
  if(active||blocked())throw running()
  if(name==='tool'){
   await change(e.marker,p.tool,external)
   if(external)runs.set(external,e)
   return {robot:e.marker.name,tool:cell.effector,...(cell.canPick===false?{warning:cell.toolWarning}:{})}
  }
  const scale=e.marker.getWorldScale(new T.Vector3()).multiplyScalar(doc().unit)
  if(scale.distanceTo(new T.Vector3(1,1,1))>.0001)throw Error(tr('Restaura la escala original del Panda.','Restore the original Panda scale.'))
  const controller=e.controller=new AbortController()
  const signal=external?AbortSignal.any([controller.signal,external]):controller.signal
  active=e
  try{
   signal.throwIfAborted()
   if(external)runs.set(external,e)
   const robot=e.marker.userData.label||e.marker.name
   if(name==='observe'){
    clear(e)
    if(flow.status().running){
     const slots=flow.action('get').graph.nodes.filter(n=>n.command==='panda.place').map(n=>n.params.slot).filter(Number.isInteger)
     cell.checkSlots(slots)
    }
    const position=[.345,0,.32]
    await cell.move(position,1,signal)
    return {robot,position,mode:e.mode}
   }
   if(name==='capture'){
    clear(e)
    const photo=await cell.photo()
    signal.throwIfAborted();e.photo=photo
    return rememberStep({robot,camera:'D405',width:640,height:480,id:photo.id},{image:photo.image})
   }
   if(name==='analyze'){
    const {prompt,engine='local'}=p
    if(!e.photo||e.photo.revision!==cell.rev)throw Error(tr('Toma una foto nueva.','Take a new photo.'))
    e.vision=e.plan=null;cell.clearPlan()
    if(engine==='codex')assertCodexAccess()
    else if(engine!=='local')throw Error('Panda · '+engine)
    const before=performance.now(),vision=await cell.analyze(e.photo,prompt,engine,signal)
    signal.throwIfAborted();e.vision=vision
    const {targets,ids,model,answer,marked}=vision,elapsedMs=Math.round(performance.now()-before)
    return rememberStep({robot,found:!!targets.length,ids,targets,model,elapsedMs},{image:marked,model,prompt,response:answer,elapsedMs})
   }
   if(name==='plan'){
    const target=e.vision?.targets[0]
    if(!target)throw Error(tr('No hay una pieza seleccionada. Revisa el análisis.','No part selected. Check the analysis.'))
    const plan=cell.plan(target,.17,e.vision.revision)
    await interpolate(.65,()=>{},signal)
    e.plan=plan
    return {robot,id:target.id,pick:[target.x,target.y,target.z],yaw:T.MathUtils.radToDeg(plan.yaw)}
   }
   if(name==='pick'){
    if(!e.plan)throw Error(tr('Calcula el movimiento antes de recoger la pieza.','Plan the motion before picking the part.'))
    const {plan}=e
    e.photo=e.vision=e.plan=null
    await cell.pick(plan,.18,signal)
    return {robot,id:plan.target.id,held:cell.held}
   }
   if(name==='place'){
    if(!Number.isInteger(p.slot)||p.slot<0||p.slot>3)throw Error(tr('Elige un hueco de la bandeja.','Choose a tray slot.'))
    const slot=await cell.place(p.slot,signal)
    return {robot,slot,deposited:true,count:cell.count}
   }
   throw Error('panda.'+name)
  }catch(error){
   if(signal.aborted)clear(e)
   throw error
  }finally{e.controller=null;active=null}
 }
 function pathCell(marker){
  const e=bank.get(marker)
  if(!e?.cell||e.controller||e.cell.held||active)return
  track(e)
  if(e.anchor.visible)return e.cell
 }
 function commitPath(marker,cell){
  const e=bank.get(marker)
  if(e?.cell!==cell)return
  clear(e);e.feed=e.image=null;view.invalidate()
 }
 return {open,focus,restart,pick,refresh,reset,tick,command,change,followTool,pathCell,commitPath,get available(){return bank.size>0}}
}
