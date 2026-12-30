import * as T from 'three'
import {Line2} from 'three/addons/lines/Line2.js'
import {LineGeometry} from 'three/addons/lines/LineGeometry.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import {applyAt} from '../scene/animation.js'
import {makeRobot} from '../robots/kinematics.js'
import {stationModel,t} from '../factory/r03-station.js'
import {locateCarton,wristDepth} from '../factory/r03-depth.js'
import {makeSensor} from './sensor.js'
import {isR03Candidate,restoreObservation} from './r03-compat.js'

const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4,rad=T.MathUtils.degToRad
const leases=new WeakSet()
const phases=['approach','pick','lift','transfer','place','retreat']
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
const invalid=()=>{throw Error(t('La trayectoria no corresponde a R03 o no es válida.','Invalid trajectory or mismatched R03 configuration.'))}
const abort=()=>{throw new DOMException('R03','AbortError')}
const width=640,height=480

// X of the FANUC flange points down. Its Y and Z point along the short
// and long dimensions of the vacuum plate. The bracket puts the lens clear
// of the four cups. This calibrated sensor is a simulated accessory.
function wristMount(){
 const mount=new T.Group(),camera=new T.PerspectiveCamera(54,width/height,.015,1.42)
 mount.name='R03_RGBD';camera.name='R03_Wrist'
 const tilt=Math.atan2(.11,.662),c=Math.cos(tilt),s=Math.sin(tilt)
 camera.position.set(.287,-.23,0)
 camera.quaternion.setFromRotationMatrix(new M().makeBasis(new V(0,0,-1),new V(-s,-c,0),new V(-c,s,0)))
 const part=(geometry,color,x,y,z)=>{
  const o=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.43,metalness:.36}))
  o.position.set(x,y,z);mount.add(o)
  return o
 }
 part(new T.BoxGeometry(.06,.058,.094),0x213748,.24,-.23,0)
 part(new T.BoxGeometry(.018,.09,.045),0xb9c2c7,.271,-.178,0)
 part(new T.BoxGeometry(.005,.009,.012),0x5ff3bc,.271,-.23,.035)
 for(const [x,r,col] of [[.274,.022,0x141d2a],[.281,.016,0x296586]]){
  part(new T.CylinderGeometry(r,r,.009,20),col,x,-.23,0).rotation.z=Math.PI/2
 }
 mount.add(camera)
 return {mount,camera}
}
function releaseChildren(group){
 group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 group.clear()
}
function pathGeometry(path,points,indices){
 const style={depthTest:false,depthWrite:false,transparent:true,toneMapped:false}
 // Draw the exact TCP samples. The dashed plan becomes solid only along
 // the part already traversed. A fixed pixel width survives camera zoom.
 function trace(color,linewidth,dashed,order){
  const geometry=new LineGeometry().setFromPoints(points)
  const line=new Line2(geometry,new LineMaterial({...style,color,linewidth,dashed,dashSize:.043,gapSize:.017}))
  line.computeLineDistances();line.renderOrder=order
  path.add(line)
  return geometry
 }
 trace(0x28281f,5,false,400)
 trace(0xffe548,3,true,401)
 const completed=trace(0x42ffcf,3,false,402)
 completed.instanceCount=0
 for(const i of indices){
  const dot=new T.Mesh(new T.SphereGeometry(.032,16,10),new T.MeshBasicMaterial({...style,color:0xffe548}))
  dot.position.copy(points[i]);dot.renderOrder=403;path.add(dot)
 }
 const marker=new T.Mesh(new T.SphereGeometry(.027,16,10),new T.MeshBasicMaterial({...style,color:0x42ffcf}))
 marker.position.copy(points[0]);marker.renderOrder=404;path.add(marker)
 return (index,world)=>{completed.instanceCount=index;marker.position.setFromMatrixPosition(world)}
}

// Independently evaluate every waypoint against the USD joint frames.
// Validation never poses the visible robot. A malformed response must leave
// the six axes untouched, including when a later waypoint is invalid.
function validate(plan,rig,robot,request){
 const {steps,pickIndex,placeIndex}=plan||{}
 if(plan?.provider!=='cuRobo'||!request||!Array.isArray(steps)||steps.length>12000||
    !Number.isInteger(pickIndex)||!Number.isInteger(placeIndex)||pickIndex<1||placeIndex<=pickIndex||
    placeIndex>=steps.length-1||steps[pickIndex]?.phase!=='pick'||steps[placeIndex]?.phase!=='place')invalid()
 const base=new M().copy(robot.matrixWorld).invert().multiply(rig.axes[0].a.matrixWorld)
 const rot=new M(),fk=new M(),p=new V(),seen=new Set()
 // The kinematic solver stores joint translations in scene units. cuRobo
 // always returns TCP samples in metres relative to the robot base.
 const scale=robot.getWorldScale(new V()).x
 function metric(m){
  const out=m.clone()
  for(const k of [12,13,14])out.elements[k]/=scale
  return out
 }
 const links=rig.axes.map(e=>[metric(e.frameA),metric(e.attachment)])
 let prev=-1
 for(const [i,step] of steps.entries()){
  const {q,t:time,tcp,phase}=step||{}
  const order=phases.indexOf(phase)
  if(!vector(q,6)||!vector(tcp,3)||!Number.isFinite(time)||time<0||time>300||
     order<0||order<prev||(i?time<=steps[i-1].t:time>.001))invalid()
  prev=order;seen.add(phase)
  fk.copy(base)
  for(const [j,e] of rig.axes.entries()){
   if(q[j]<e.j.min-.001||q[j]>e.j.max+.001)invalid()
   const delta=Math.abs(q[j]-(i?steps[i-1].q[j]:request.q[j]))
   if(i?delta>Math.min(30,(time-steps[i-1].t)*600+.03):delta>.05)invalid()
   rot.makeRotationAxis(e.axis,rad((q[j]-e.home)*e.direction))
   fk.multiply(links[j][0]).multiply(rot).multiply(links[j][1])
  }
  p.copy(rig.tip).applyMatrix4(fk)
  if(p.distanceTo(new V(...tcp))>.002)invalid()
  if(i===pickIndex||i===placeIndex){
   const pick=i===pickIndex,target=pick?request.pick:request.place
   const yaw=pick?request.yaw:request.placeYaw
   const attitude=new Q().setFromAxisAngle(new V(0,0,1),rad(yaw)).multiply(new Q(-.5,.5,.5,.5))
   if(p.distanceTo(new V(...target))>.004||attitude.angleTo(new Q().setFromRotationMatrix(fk))>rad(1))invalid()
  }
 }
 if(seen.size!==phases.length)invalid()
}

// Caller pauses the line and seeks frame zero before opening a session.
// All geometry and poses come from that document. No authored track is
// deleted or overwritten, so closing the workflow restores normal playback.
export function createR03Rig({doc,view,yawDeg=0,sensorFactory=makeSensor}){
 if(!Number.isFinite(yawDeg)||Math.abs(yawDeg)>20)
  throw Error(t('El giro de la caja debe estar entre −20° y +20°.','Carton yaw must be between −20° and +20°.'))
 const root=doc.root,find=name=>root.getObjectByName(name)
 const robot=find('R03_Descarga_FANUC_M710iC_50E'),carton=find('Paquete_R03_Descarga_1')
 const pallet=find('Carga_R03'),belt=find('Cinta_paquetes')
 const wrist=robot?.getObjectByName('J6_link'),tcp=wrist?.getObjectByName('TCP')
 if(wrist&&wrist.getObjectByName('Pad4')?.visible===false&&wrist.getObjectByName('Pad6')?.visible===false)
  throw Error(t('Para usar cuRobo en R03, monta un cabezal de ventosas calibrado.','Mount a calibrated suction head to use cuRobo on R03.'))
 if(!isR03Candidate(doc,robot)||!tcp||!carton||!pallet||!belt?.userData.conveyor||doc.unit!==1||doc.axis!=='Z')
  throw Error(t('Abre la Línea 07 con la estación R03.','Open Line 07 with the R03 station.'))
 if(leases.has(robot))throw Error(t('R03 está ocupado.','R03 is busy.'))
 const map=new Map()
 robot.traverse(o=>map.set(o.uuid,o))
 const links=Array.from({length:6},(_,i)=>robot.getObjectByName('J'+(i+1)+'_link'))
 if(links.some(o=>!o||doc.factory&&!o.userData.keys?.length))invalid()
 const controlled=[...links,carton]
 const saved=controlled.map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
 const power=belt.userData.conveyor,enabled=power.enabled
 const {mount,camera}=wristMount(),path=new T.Group()
 path.name='R03_trajectory'
 let rig,station,sensor,depth,target,requestData,source,verified,marker,grip
 let disposed=false,running=false,started=false,index=0
 const tracked=[robot,robot.getObjectByName('robot_base'),...controlled,belt,pallet,...pallet.children]
 for(const name of ['Puerta_vertical_R03','Resguardo_6','Resguardo_7','Resguardo_4']){
  tracked.push(...find(name)?.children||[])
 }
 const expected=new Map()
 function remember(nodes){
  for(const o of nodes){o.updateWorldMatrix(true,false);expected.set(o,o.matrixWorld.clone())}
 }
 function check(){
  if(disposed)abort()
  for(const [o,m] of expected){
   o.updateWorldMatrix(true,false)
   if(!o.parent||!o.visible||!m.equals(o.matrixWorld)||power.enabled)
    throw Error(t('La escena ha cambiado. Reinicia la captura de R03.','The scene changed. Restart the R03 capture.'))
  }
 }
 function redraw(){
  wrist.updateWorldMatrix(true,true)
  mount.matrix.copy(wrist.matrixWorld)
  mount.updateMatrixWorld(true)
  marker?.(index,tcp.matrixWorld)
  view.invalidate()
 }
 function dispose(){
  if(disposed)return
  disposed=true
  leases.delete(robot)
  sensor?.dispose?.()
  for(const group of [mount,path]){group.removeFromParent();releaseChildren(group)}
  for(const [o,p,q,s] of saved){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
  power.enabled=enabled
  root.updateMatrixWorld(true)
  doc.cables?.reset()
  view.invalidate()
 }
 leases.add(robot)
 try{
  if(!doc.factory)restoreObservation(doc,robot,makeRobot({root:robot,axis:'Z',unit:1},map))
  power.enabled=false
  // Perturb the actual frame-zero carton only for this simulation session.
  // Its yaw is subsequently measured from RGB-D, never passed to the planner.
  if(yawDeg)carton.rotateZ(rad(yawDeg))
  // Park only the arm at its authored observation pose. The first case
  // stays on the stopped CV-03 belt, independently of the timeline.
  if(doc.factory)for(const o of links)applyAt(o,28)
  root.updateMatrixWorld(true)
  rig=makeRobot({root:robot,axis:'Z',unit:1},map)
  if(rig?.axes.length!==6||rig.end.b!==wrist||rig.axes.some((e,i)=>e.b!==links[i]))invalid()
  doc.cables?.reset()
  station=stationModel({root,robot,carton,belt,pallet,portable:!!doc.station})
  if(doc.station){
   const scale=root.getWorldScale(new V()).x
   camera.near*=scale;camera.far*=scale;camera.updateProjectionMatrix()
  }
  mount.matrixAutoUpdate=false
  view.scene.add(mount,path)
  redraw()
  remember(tracked)
 }catch(error){dispose();throw error}
 function capture(){
  check()
  if(started)invalid()
  depth=target=requestData=source=verified=marker=null
  releaseChildren(path)
  sensor??=sensorFactory(view,width,height)
  root.updateMatrixWorld(true)
  redraw()
  const image=sensor(camera).toDataURL('image/jpeg',.94)
  depth=wristDepth(root,camera,doc.station?root.matrixWorld.clone().invert():null)
  return {image,width,height,world:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray()}
 }
 function locate(detection){
  check()
  if(started||!depth)invalid()
  target=requestData=source=verified=marker=null
  releaseChildren(path);view.invalidate()
  const origin=belt.getWorldPosition(new V())
  const plane=(doc.station?root.worldToLocal(origin):origin).z+.319
  target=station.target(locateCarton(depth,detection,plane))
  station.verifyPickup(target)
  return structuredClone(target)
 }
 function request(goal){
  check()
  if(started||!target||!vector(goal?.pick,3)||goal.pick.some((v,i)=>v!==target.pick[i])||goal.yaw!==target.yaw)invalid()
  station.verifyPickup(goal)
  requestData={q:rig.axes.map(e=>e.value),...target,...station.destination(),obstacles:station.obstacles()}
  return structuredClone(requestData)
 }
 function preview(plan){
  check()
  if(started)invalid()
  source=verified=marker=null
  releaseChildren(path);view.invalidate()
  validate(plan,rig,robot,requestData)
  station.verifyPickup(requestData)
  const points=plan.steps.map(s=>robot.localToWorld(new V(...s.tcp)))
  marker=pathGeometry(path,points,[plan.pickIndex,plan.placeIndex])
  source=plan;verified=structuredClone(plan)
  view.invalidate()
 }
 function showPath(on){path.visible=!!on;view.invalidate()}
 function move(q){
  for(let j=0;j<6;j++)rig.axes[j].value=q[j]
  rig.forward()
  tcp.updateWorldMatrix(true,false)
  if(grip){
   const local=carton.parent.matrixWorld.clone().invert().multiply(tcp.matrixWorld).multiply(grip)
   local.decompose(carton.position,carton.quaternion,carton.scale)
  }
  redraw()
 }
 async function execute(plan,{fromIndex=0,toIndex=plan?.steps?.length-1,signal,speed=1,onStage}={}){
  check()
  if(running||!verified||source!==plan||index!==fromIndex||!Number.isInteger(toIndex)||
     toIndex<=fromIndex||toIndex>=verified.steps.length||!Number.isFinite(speed)||speed<=0)invalid()
  if(signal?.aborted)abort()
  if(!started)station.verifyPickup(requestData)
  const {steps,pickIndex,placeIndex}=verified
  let phase=fromIndex?steps[fromIndex].phase:undefined,start
  started=running=true
  try{
   while(index<toIndex){
    const now=await new Promise(r=>requestAnimationFrame(r))
    if(signal?.aborted||disposed)abort()
    check()
    start??=now
    const time=steps[fromIndex].t+(now-start)*speed/1000
    while(index<=toIndex&&steps[index].t<=time){
     const step=steps[index]
     if(step.phase!==phase){
      phase=step.phase;onStage?.(phase,index)
      if(disposed||signal?.aborted)abort()
     }
     if(index===pickIndex&&!grip){
      move(step.q)
      grip=tcp.matrixWorld.clone().invert().multiply(carton.matrixWorld)
     }
     if(index===placeIndex&&grip){move(step.q);grip=null}
     if(index===toIndex||steps[index+1].t>time)break
     index++
    }
    const a=steps[index],b=steps[index+1]
    if(index===toIndex)move(a.q)
    else{
     const fraction=T.MathUtils.clamp((time-a.t)/(b.t-a.t),0,1)
     move(a.q.map((v,j)=>T.MathUtils.lerp(v,b.q[j],fraction)))
    }
    remember(controlled)
   }
  }finally{running=false}
 }
 return {robot,carton,camera,capture,locate,request,preview,showPath,execute,dispose}
}
