import {Vector3} from 'three'
import {makeRobot} from './kinematics.js'

const valid=p=>p?.isVector3&&Number.isFinite(p.lengthSq())

// A Panda marker owns a separate GLB and an analytic solver in metres.
// Preserve the tool orientation and jaw opening of the last accepted pose.
function pandaRig(cell){
 if(!cell?.pathPose||cell.held)return null
 const home=cell.pose.slice(0,3)
 const tcp=()=>cell.tcp.getWorldPosition(new Vector3())
 const reset=()=>{cell.pathPose(...home);return tcp()}
 const scale=.8*cell.root.getWorldScale(new Vector3()).x
 function move(target){
  if(!valid(target))return Infinity
  const p=cell.root.worldToLocal(target.clone())
  if(!Number.isFinite(cell.pathPose(p.x,p.y,p.z)))return Infinity
  return tcp().distanceTo(target)
 }
 return {tcp,move,reset,stop:reset,scale,axes:[]}
}

// Prefer the explicit TCP even when the wrist has separate finger joints.
// A replacement end effector can live in a separate viewer layer.
function chooseTool(body,override){
 let tcp,link,depth=-1
 const bodies=new Map(body.links.map(e=>[e.b,e]))
 for(const e of body.links)e.b.traverse(o=>{
  if(!/^(tcp|tool_center_point)$/i.test(o.name))return
  let p=o
  while(!bodies.has(p))p=p.parent
  const owner=bodies.get(p),n=body.chain(owner).length
  if(n>0&&n>depth){tcp=o;link=owner;depth=n}
 })
 const end=link||body.end,wrist=end.b,position=override||tcp?.getWorldPosition(new Vector3())
 if(position)body.choose(end,wrist.worldToLocal(position.clone()))
 // A copy of the demo arm added to another installation loses doc.demo.
 else if(wrist.name==='Pinza'&&end.o.name==='Giro_pinza')body.choose(end,new Vector3(0,0,-.87))
}

// Position-only IK in world coordinates, with residuals in document units.
// Opening a path never advances the factory clock or edits animation keys.
export function makePathRig(doc,map,owner,{station,panda,tools}={}){
 const marker=owner?.object
 if(!marker||map.get(marker.uuid)!==marker)return null
 if(marker.userData.pandaCell)return pandaRig(panda?.pathCell(marker))
 let root=marker,syncCables
 if(marker.userData.aiStation){
  // The generated FANUC assembly, unlike the factory robot, is not in map.
  root=station?.wrist(marker)?.parent
  if(!root||station.active===marker)return null
  syncCables=()=>station.pathCables?.(marker)
  root.updateWorldMatrix(true,true)
  map=new Map()
  root.traverse(o=>map.set(o.uuid,o))
  doc={root,unit:doc.unit}
 }
 const body=makeRobot(doc,map,{owner:root})
 if(!body?.ends.length)return null
 chooseTool(body,tools?.pathTip(marker))
 const route=body.chain(body.end)
 const tolerance=Math.max(.0005/(doc.unit||1),body.scale*.00012)
 if(!valid(body.worldTip())||!Number.isFinite(body.scale)||route.some(e=>
  ![e.value,e.j.min,e.j.max].every(Number.isFinite)||e.j.min>e.j.max))return null
 const axes=route.map(e=>({
  name:owner.axes?.[body.axes.indexOf(e)]?.name||e.o.name,
  linear:e.linear,min:e.j.min,max:e.j.max,get value(){return e.value}
 }))
 function setAxis(i,value){
  if(!Number.isInteger(i)||!route[i]||!Number.isFinite(value))return body.worldTip()
  const tip=body.set(route[i],value)
  syncCables?.()
  return tip
 }
 function reset(){
  // Copy the saved transforms verbatim. Reconstructing the opening pose
  // through FK would introduce tiny changes on every edit and undo cycle.
  for(const e of body.axes)e.value=e.home
  body.stop()
  syncCables?.()
  return body.worldTip()
 }
 function move(target){
  if(!valid(target))return Infinity
  // Follow the current solution branch during ordinary playback. After a
  // large jump a joint may be pinned at a limit even for reachable points.
  // Only retry a miss and keep the continuous branch for comparable errors.
  const atHome=route.every(e=>e.value===e.home)
  let error=body.inverse(target)
  if(!atHome&&error>tolerance){
   const best=route.map(e=>e.value)
   for(const e of route)e.value=e.home
   const retry=body.inverse(target)
   if(retry+tolerance<error)error=retry
   else{
    route.forEach((e,i)=>e.value=best[i])
    body.forward()
   }
  }
  if(!Number.isFinite(error)){reset();return Infinity}
  syncCables?.()
  return error
 }
 return {tcp:body.worldTip,move,reset,stop:reset,scale:body.scale,axes,setAxis}
}
