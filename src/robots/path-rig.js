import {Vector3,Quaternion,Matrix3} from 'three'
import {makeRobot} from './kinematics.js'
import {pathYaw} from '../physical/arm.js'

const valid=p=>p?.isVector3&&Number.isFinite(p.lengthSq())
const validRotation=q=>q==null||q.isQuaternion&&Number.isFinite(q.lengthSq())&&q.lengthSq()>1e-16
const worldRotation=o=>o.getWorldQuaternion(new Quaternion()).normalize()

// A Panda marker owns a separate GLB and an analytic solver in metres.
// Its vertical approach permits yaw only. Report the actual TCP orientation
// so that any unattainable tilt remains visible in the editor.
function pandaRig(panda,marker){
 const cell=panda?.pathCell(marker)
 if(!cell?.pathPose||cell.held)return null
 const [x,y,z,,yaw]=cell.pose
 let home=[x,y,z,yaw],current=home
 const bodies=Array.from({length:8},(_,i)=>cell.root.getObjectByName('panda_link'+i))
 bodies.push(cell.root.getObjectByName('panda_hand'))
 const links=bodies.slice(1).map((b,i)=>({a:bodies[i],b,j:{type:i===7?'fixed':'revolute'}}))
 const readings=bodies.slice(1,8).map(o=>({name:o.name,linear:false,get value(){return o.rotation.z*180/Math.PI}}))
 const tcp=()=>cell.tcp.getWorldPosition(new Vector3())
 const orientation=()=>worldRotation(cell.tcp)
 const snapshot=()=>current.slice()
 function restore(pose){
  if(Number.isFinite(cell.pathPose(...pose)))current=pose.slice()
  return tcp()
 }
 const reset=()=>restore(home)
 function commit(){
  if(!Number.isFinite(cell.pathPose(...current,true)))return false
  home=current.slice();panda.commitPath?.(marker,cell)
  return true
 }
 const scale=.8*cell.root.getWorldScale(new Vector3()).x
 function move(target,rotation){
  if(!valid(target)||!validRotation(rotation))return Infinity
  const p=cell.root.worldToLocal(target.clone())
  let angle=current[3]
  if(rotation){
   const q=worldRotation(cell.root).invert().multiply(rotation).normalize()
   if(Math.hypot(q.z,q.w)>1e-8)angle=2*Math.atan2(q.z,q.w)
  }
  const next=[p.x,p.y,p.z,pathYaw(p.x,p.y,angle)]
  if(!Number.isFinite(cell.pathPose(...next)))return Infinity
  current=next
  return tcp().distanceTo(target)
 }
 return {tcp,orientation,move,reset,stop:reset,scale,axes:[],bodies,links,wrist:bodies.at(-1),
  yawOnly:true,readings,snapshot,restore,commit}
}

// Prefer the explicit TCP even when the wrist has separate finger joints.
// A replacement end effector can live in a separate viewer layer.
function chooseTool(body,override,tool){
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
 let frame=tool||tcp
 if(!frame)wrist.traverse(o=>{
  if(!frame&&/^(tool0|end_effector|ee_link|tool_frame|flange)$/i.test(o.name))frame=o
 })
 return frame?worldRotation(wrist).invert().multiply(worldRotation(frame)):new Quaternion()
}

// Invert J Jᵀ in Cartesian space. The regularizer is larger for rotation,
// so that nearly singular wrist directions do not displace the TCP.
function inverseGram(columns,damping){
 let xx=damping,yy=xx,zz=xx,xy=0,xz=0,yz=0
 for(const {x,y,z} of columns){
  xx+=x*x;xy+=x*y;xz+=x*z;yy+=y*y;yz+=y*z;zz+=z*z
 }
 return new Matrix3().set(xx,xy,xz,xy,yy,yz,xz,yz,zz).invert()
}

// Project the angular Jacobian onto motions that keep the TCP in place.
// A five-axis arm can adjust only part of an arbitrary rotation. Lock axes
// at their limits and solve again for the remaining free directions.
function wristStep(route,tip,scale,rotation){
 const linear=route.map(e=>e.linear?e.worldAxis.clone():
  e.worldAxis.clone().cross(tip.clone().sub(e.origin)).divideScalar(scale))
 const angular=route.map(e=>e.linear?new Vector3():e.worldAxis.clone())
 for(let iter=0;iter<route.length;iter++){
  const inverse=inverseGram(linear,1e-10)
  const projected=linear.map((v,i)=>{
   const x=v.clone().applyMatrix3(inverse),w=angular[i].clone()
   linear.forEach((p,j)=>w.addScaledVector(angular[j],-p.dot(x)))
   return w
  })
  const direction=rotation.clone().applyMatrix3(inverseGram(projected,.0002))
  const step=projected.map(v=>v.dot(direction))
  let blocked=false
  route.forEach((e,i)=>{
   if((step[i]<0&&e.value<=e.j.min+1e-8)||(step[i]>0&&e.value>=e.j.max-1e-8)){
    linear[i].setScalar(0);angular[i].setScalar(0);blocked=true
   }
  })
  if(!blocked)return step
 }
}

function orient(body,route,orientation,target,goal,error,tolerance){
 const anchor=error<=tolerance?target:body.worldTip()
 let angle=goal.angleTo(orientation())
 for(let k=0;k<28&&angle>1e-5;k++){
  const q=goal.clone().multiply(orientation().invert())
  const rotation=new Vector3(q.x,q.y,q.z).setLength(q.w<0?-angle:angle)
  const step=wristStep(route,body.worldTip(),body.scale,rotation)
  if(!step)break
  const peak=Math.max(...step.map(Math.abs))
  if(!(peak>1e-7))break
  const previous=route.map(e=>e.value)
  let accepted=false,f=Math.min(1,.22/peak)
  for(let trial=0;trial<4;trial++,f*=.5){
   route.forEach((e,i)=>{
    const value=previous[i]+f*step[i]*(e.linear?body.scale:180/Math.PI)
    e.value=Math.max(e.j.min,Math.min(e.j.max,value))
   })
   // Remove second-order drift after each finite step in the null space.
   let drift=body.forward().distanceTo(anchor)
   if(drift>tolerance)drift=body.inverse(anchor)
   const next=goal.angleTo(orientation())
   if(drift<=tolerance&&next<angle-1e-8){
    angle=next;accepted=true;break
   }
  }
  if(!accepted){
   route.forEach((e,i)=>e.value=previous[i])
   body.forward();break
  }
 }
 return body.worldTip().distanceTo(target)
}

// World-space IK with residuals in document units.
// Opening a path never advances the factory clock or edits animation keys.
export function makePathRig(doc,map,owner,{station,panda,tools}={}){
 const marker=owner?.object
 if(!marker||map.get(marker.uuid)!==marker)return null
 if(marker.userData.pandaCell)return pandaRig(panda,marker)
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
 const tool=tools?.pathFrame?.(marker),tcpFrame=tool?.children[0]
 const offset=chooseTool(body,tcpFrame?.getWorldPosition(new Vector3())||tools?.pathTip?.(marker),tcpFrame)
 const wrist=body.end.b,links=body.links,bodies=[...new Set(links.flatMap(e=>[e.a,e.b]).filter(Boolean))]
 const orientation=()=>worldRotation(wrist).multiply(offset).normalize()
 function sync(){syncCables?.();if(tool)tools.pathFrame(marker)}
 const route=body.chain(body.end)
 const tolerance=Math.max(.0005/(doc.unit||1),body.scale*.00012)
 if(!valid(body.worldTip())||!Number.isFinite(body.scale)||route.some(e=>
  ![e.value,e.j.min,e.j.max].every(Number.isFinite)||e.j.min>e.j.max))return null
 const axes=route.map(e=>({
  name:owner.axes?.[body.axes.indexOf(e)]?.name||e.o.name,
  linear:e.linear,min:e.j.min,max:e.j.max,get value(){return e.value}
 }))
 let bind=true
 function setAxis(i,value){
  if(!Number.isInteger(i)||!route[i]||!Number.isFinite(value))return body.worldTip()
  const tip=body.set(route[i],value)
  bind=false;sync()
  return tip
 }
 function reset(){
  // Copy the saved transforms verbatim. Reconstructing the opening pose
  // through FK would introduce tiny changes on every edit and undo cycle.
  for(const e of body.axes)e.value=e.home
  body.stop()
  bind=true;sync()
  return body.worldTip()
 }
 function snapshot(){return {bind,angles:route.map(e=>e.value)}}
 function restore(saved){
  if(saved.bind)return reset()
  route.forEach((e,i)=>e.value=saved.angles[i])
  const tip=body.forward()
  bind=false;sync()
  return tip
 }
 const bindings=new WeakMap()
 function applyTo(manual){
  if(!manual?.axes)return false
  let entry=bindings.get(manual)
  if(!entry){
   const axes=route.map(e=>manual.axes.find(a=>a.o===e.o))
   const end=manual.links.find(e=>e.o===body.end.o)
   if(!end||axes.some(e=>!e))return false
   // The manual rig may have jogged before this preview opened. Its joint
   // readings can differ by full turns from the measured opening pose.
   const initial=axes.map(e=>e.value)
   // When binding before a run, test limits on the same turn as the manual
   // controller. A move from +350° to +370° must not silently wrap to +10°.
   if(bind)route.forEach((e,i)=>{
    if(e.linear)return
    const home=e.home+360*Math.round((initial[i]-e.home)/360)
    if(home>=e.j.min&&home<=e.j.max)e.value=e.home=home
   })
   entry={axes,end,initial};bindings.set(manual,entry)
  }
  entry.axes.forEach((e,i)=>{
   let value=entry.initial[i]+(route[i].value-route[i].home)
   if(!e.linear&&(value<e.j.min||value>e.j.max))value=route[i].value
   e.value=Math.max(e.j.min,Math.min(e.j.max,value))
  })
  if(manual.end!==entry.end||!manual.tip.equals(body.tip))manual.choose(entry.end,body.tip)
  return true
 }
 function move(target,rotation){
  if(!valid(target)||!validRotation(rotation))return Infinity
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
  if(rotation)error=orient(body,route,orientation,target,rotation.clone().normalize(),error,tolerance)
  bind=false;sync()
  return error
 }
 return {tcp:body.worldTip,orientation,move,reset,stop:reset,scale:body.scale,axes,setAxis,
  snapshot,restore,links,bodies,wrist,tool,applyTo}
}
