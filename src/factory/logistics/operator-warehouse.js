import {Group,MathUtils,Vector3} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createPerson,personSpeed,posePerson} from '../../people/person.js'
import {shippingLabel} from './shipping.js'
import {cartonMatrix} from './carton-placement.js'
import {animateStackerWheels} from './driver-kinematics.js'
import {applyAt} from '../../scene/animation.js'
import {warehousePallet} from './pallets.js'

// W07 is a check station at right angles to bay R05. The A01 pivots on
// the line between its two load wheels, 574 mm ahead of the chassis origin.
// The back of the mast must remain outside the rack beam during insertion.
// A 0.1 mm allowance prevents the mesh of the support and the skid board
// from becoming coplanar while a pallet is parked on the 1.822 m shelf.
const X=17.52,Y=6.37,check=18.82,rack=8.56,shelf=1.8221,paint=.003
const axle=.574,reach=.505,offset=axle-reach,stand=.87,driverY=1.41
const east=check-X+offset,north=rack-Y+offset
// The forks enter broadside. They touch the A07 top boards (120.84 mm
// underside) between the three lower stringers, not the stringers.
const insert=.009,contact=.04033,lift=.102,topLift=.046,half=Math.PI/2
const clamp=MathUtils.clamp

// Constant cruise speed between two matching acceleration ramps.
function progress(t,a,b){
 const u=clamp((t-a)/(b-a),0,1),r=.16
 return (u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2)/(1-r)
}

// The operator rotates stock between W07 and the lower level of R05 while
// the robots finish packing. The next shift reverses this shuttle to free
// the lower level. The existing factory clip itself never changes speed.
const stockFrames=284,turnRadius=1.07,turnX=X-turnRadius
const smooth=MathUtils.smoothstep
const ground=y=>.007*(smooth(y,-8.07,-7.75)-smooth(y,-4.27,-3.83))
function framePose(ax,ay,yaw,forks,travel){
 const dx=Math.sin(yaw),dy=-Math.cos(yaw)
 const x=ax-axle*dx,y=ay-axle*dy
 return {x,y,z:ground(y),yaw,forks,dx,dy,travel}
}

function stockRoute(t){
 const move=(a,b)=>progress(t,a,b)
 const stroke=(a,b,c,d)=>move(a,b)-move(c,d)
 const yaw=Math.PI-half*stroke(21,75,145,199)
 const distance=stand*(1-move(0,17))+east*stroke(79,105,115,141)
  +north*move(203,246)-(north-stand)*move(256,284)
 const forks=insert+lift*stroke(105,115,246,256)+paint*stroke(83,105,115,137)
 return {...framePose(X+distance*Math.sin(yaw),Y-distance*Math.cos(yaw),yaw,forks,distance),stock:t}
}

function restoreShipment(shipment,f){
 if(!shipment.objects.every(o=>o.userData.keys?.length))return false
 shipment.restore(f)
 return true
}

function plan(shipment,doc){
 const high=shipment.id==='R02'
 const [dockX,dockY,dockZ,dockYaw]=shipment.home
 const source='AP'+shipment.id.slice(1)
 const slot=high?'R05-02':'R05-01',level=high?shelf:0
 const stockEnd=high?454:stockFrames
 const entry=high?551:566,wait=high?695:690,ready=shipment.ready
 const pickup=ready+26,lifted=pickup+10
 const turn=high?858:804,straight=high?926:872
 const loaded=high?1097:1148,down=high?1112:1160,clear=high?1144:1196
 const corner=dockY-turnRadius
 const padPosition=new Vector3(dockX,dockY,dockZ)
 const casePositions=shipment.cases.map(o=>new Vector3().fromArray(o.userData.keys.at(-1).p))
 const cargo=[...shipment.objects,...shipment.full.children.filter(o=>o.name==='SimReady_Pale'||o.name.startsWith('Columna_'))]
 function attached(o){
  for(let p=o;p&&p.visible;p=p.parent)if(p===doc.root)return true
  return false
 }
 function waiting(f){
  // Resolve the original OUT tracks first. An edited, removed or missing
  // load must not be pulled through the scene by an empty pair of forks.
  if(!restoreShipment(shipment,f))return f>=ready
  if(f<ready)return false
  return !doc.logistics.at(f).queue.includes(shipment.serial)||!cargo.every(attached)
   ||shipment.full.position.distanceTo(padPosition)>.005
   ||Math.abs(Math.sin(shipment.full.rotation.z-dockYaw))>.005
   ||shipment.cases.some((o,i)=>o.position.distanceTo(casePositions[i])>.005)
 }
 // Opposed tines extend beyond the far side of the A07. Stop at least
 // 300 mm short of their swept envelope while the G2 backs away.
 const stopX=dockX+1.35,pickX=dockX-offset
 const safe=Y+stand,inside=rack+offset
 const stages=[
  [stockEnd,'stock',high?'Traslada la reserva de W07 al nivel inferior':'Libera el nivel inferior y lleva la reserva a W07'],
  [wait,'approach','Se dirige a '+shipment.dock+' OUT'],
  [ready,'waiting','Espera a que '+source+' retire las horquillas'],
  [pickup,'approach','Introduce las horquillas bajo '+shipment.serial],
  [lifted,'pickup','Recoge '+shipment.serial+' de '+shipment.dock+' OUT'],
  [turn,'carried','Retira el palé de '+shipment.dock+' OUT'],
  [straight,'carried','Gira hacia el pasillo de R05'],
  [high?993:loaded,'carried','Transporta '+shipment.serial+' a R05'],
  [high?1062:loaded,'carried','Eleva '+shipment.serial+' al segundo nivel'],
  [loaded,'carried','Entra en '+slot],
  [down,'carried','Deposita '+shipment.serial+' en '+slot],
  [clear,'stored','Retira las horquillas de '+slot],
  [Infinity,'stored',high?'Baja las horquillas':'Entrega completada en '+slot]
 ]
 function route(f){
  if(f<=stockEnd)return stockRoute(high?stockFrames*f/stockEnd:stockFrames-f)
  const move=(a,b)=>progress(f,a,b)
  // Reverse down the aisle, then drive a 90° circular arc on the load
  // axle. This keeps the person clear of both outer structural columns.
  let x=X,y=safe+(corner-safe)*move(stockEnd,entry-6),yaw=Math.PI,travel=y-Y
  if(f>=entry&&f<=straight-6){
   const angle=half*(1-move(entry,634)+move(turn,straight-6))
   const stroke=(turnX-stopX)*move(640,wait)+(stopX-pickX)*move(ready,pickup)
    -(turnX-pickX)*move(lifted,turn-6)
   x=turnX+turnRadius*Math.sin(angle)-stroke
   y=corner+turnRadius*Math.cos(angle)
   yaw=3*half-angle
   travel=stroke
  }else if(f>straight-6){
   y=corner+(high?(safe-corner)*move(straight,993)+(inside-safe)*move(1062,loaded):
    (inside-corner)*move(straight,loaded))-(inside-safe)*move(down,clear)
   travel=y-Y
  }
  // Both OUT pads support the A07 five millimetres above the floor.
  const pad=dockZ-ground(dockY)
  let forks=insert+pad*(move(640,wait)-move(lifted,turn-6))
   +lift*(move(pickup,lifted)-move(loaded,down))
  if(high)forks+=(shelf+topLift-lift)*move(993,1062)+(lift-topLift)*move(loaded,down)-shelf*move(clear,1200)
  const glance=smooth(f,stockEnd,stockEnd+16)-smooth(f,entry-20,entry)
   +smooth(f,lifted-5,lifted+12)-smooth(f,turn-10,turn+6)
  return {...framePose(x,y,yaw,forks,travel),stock:high?stockFrames:0,glance}
 }
 function carry(f,pose){
  const z=pose.z+pose.forks-contact
  if(f<pickup||f<=lifted&&z<=dockZ)return null
  const stored=f>=loaded&&z<=level
  const position=stored?[X,rack,level,dockYaw-half]:
   [pose.x+reach*pose.dx,pose.y+reach*pose.dy,z,dockYaw+pose.yaw-3*half]
  const phase=stored?'stored':'carried'
  shipment.update(f,position,phase)
  return phase
 }
 return {route,carry,waiting,shipment,source,slot,stages}
}

function placeStock(stock,pose){
 const {x,y,dx,dy,yaw,forks,stock:t}=pose
 if(t<=105||t>=256){
  const east=t<=105
  stock.position.set(east?check:X,east?Y:rack,east?paint:0)
  stock.rotation.z=east?-half:0
  return false
 }
 const bottom=forks-contact,support=t<=115?paint:0
 stock.position.set(x+reach*dx,y+reach*dy,Math.max(support,bottom))
 stock.rotation.z=yaw-Math.PI
 return bottom>support
}

function cargo(store,source,lot,rows){
 const group=store.getObjectByName(source).clone()
 group.name='Expedicion_'+lot
 group.userData.rackMotion=true
 // Reuse the A07, B01 cartons, wood maps and straps. Issue independent
 // barcode geometry so that the original shipment retains its identity.
 const prints=[]
 function put(g,k,x,y,z,w,d,h,angle){
  if(k==='ink')prints.push(g.scale(w,d,h).rotateX(angle).translate(x,y,z))
 }
 let serial=lot*100
 group.userData.shipping=[]
 for(const i of [-1,1])for(const j of [-1,1])for(let n=0;n<rows;n++){
  shippingLabel({put},group,{x:i*.286,y:j*.188,z:.144+n*.321,w:.548,d:.357,h:.319,serial:++serial,brand:true})
  prints.at(-1).applyMatrix4(cartonMatrix(source,i,j,n,rows,i*.286,j*.188,.548,.357))
 }
 group.getObjectByName('Geo_ink').geometry=mergeGeometries(prints)
 const height=rows*.321/2
 Object.assign(group.userData.body,{mode:'kinematic',mass:rows*40,half:[.597,.397,height],offset:[0,0,.144+height]})
 // Keep the two fork pockets open in the collision representation as well.
 const base=group.getObjectByName('SimReady_Pale')
 const deck=store.getObjectByName('Carga_R03').getObjectByName('SimReady_Pale')
 base.userData.body=structuredClone(deck.userData.body)
 for(const part of deck.children)if(part.userData.body)base.add(part.clone())
 return group
}

function wheelTracks(vehicle,route){
 // The timeline must stop the truck when this job is switched to manual.
 // Keep the wheel samples local to the job instead of publishing them to
 // the general scene player as independently running animation tracks.
 const tracks=[]
 vehicle.userData.keys=Array.from({length:1201},(_,frame)=>{
  const {x,y,z,yaw}=route(frame)
  return {frame,p:[x,y,z],q:[0,0,Math.sin(yaw/2),Math.cos(yaw/2)]}
 })
 animateStackerWheels(vehicle,true)
 delete vehicle.userData.keys
 vehicle.traverse(o=>{
  if(!o.userData.keys?.length)return
  const {position,quaternion,scale}=o
  tracks.push({position,quaternion,scale,userData:{keys:o.userData.keys}})
  delete o.userData.keys
 })
 return tracks
}

// Tall-mast variant of the A01. Lift the header above the highest roller
// without moving the tiller or stretching the top hardware. The hydraulic
// crosshead moves half the fork stroke. Route the two original leaf chains
// by arc length around their sheaves so each rear anchor remains fixed.
function rigMast(vehicle){
 const cy=.3603,cz=1.1869,r=.0476,arc=Math.PI*r
 const moving=[],chain=[]
 const height=vehicle.userData.body.half[2]+.275
 vehicle.userData.body.half[2]=vehicle.userData.body.offset[2]=height
 for(const mesh of vehicle.children){
  if(!mesh.isMesh||!['Geo_orange_lift','Geo_dark_lift','Geo_tire','Geo_white_liftlabel'].includes(mesh.name))continue
  const dark=mesh.name==='Geo_dark_lift'
  const g=mesh.geometry=mesh.geometry.clone()
  const {position:p,normal:n}=g.attributes,head=[]
  for(let i=0;i<p.count;i++){
   const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i)
   if(z>1.45)p.setZ(i,z+.55)
   if(x>.09||y<.302||y>.42||z<.16||z>1.27)continue
   const dy=y-cy,dz=z-cz,rad=Math.hypot(dy,Math.max(dz,0))
   if(dark&&x>.04&&x<.073&&rad>.037){
    const theta=dz>0?Math.atan2(dz,-dy):dy<0?0:Math.PI
    const s=dz>0?theta*r:dy<0?dz:arc-dz
    chain.push(i,s,rad,theta,n.getY(i),n.getZ(i))
   }else if(z>1.11)head.push(i,z)
  }
  g.computeBoundingBox();g.computeBoundingSphere()
  if(head.length)moving.push({g,p,n,head,dark})
 }
 let previous
 return stroke=>{
  if(previous===stroke)return
  previous=stroke
  const rise=stroke*.5
  for(const {g,p,n,head,dark} of moving){
   for(let j=0;j<head.length;j+=2)p.setZ(head[j],head[j+1]+rise)
   if(dark){
    for(let j=0;j<chain.length;j+=6){
     const i=chain[j],s=chain[j+1]+rise,rad=chain[j+2]
     const angle=clamp(s/r,0,Math.PI),delta=angle-chain[j+3]
     const ny=chain[j+4],nz=chain[j+5]
     p.setY(i,cy-rad*Math.cos(angle))
     p.setZ(i,cz+rise+(s<0?s:s>arc?arc-s:rad*Math.sin(angle)))
     n.setY(i,ny*Math.cos(delta)+nz*Math.sin(delta))
     n.setZ(i,nz*Math.cos(delta)-ny*Math.sin(delta))
    }
    n.needsUpdate=true
   }
   p.needsUpdate=true
   g.computeBoundingBox();g.computeBoundingSphere()
  }
 }
}

export async function warehouseOperator(doc){
 const store=doc.root.getObjectByName('07_Almacen')
 const actor=await createPerson({sex:'male',height:1.75,action:'walk'})
 actor.name='Operario_almacen'
 actor.userData.label='Almacén · Apilador W07'
 actor.userData.operator={role:'warehouse',auto:true}
 const cell=new Group()
 cell.name='Control_W07'
 cell.userData.part=true
 const vehicle=doc.root.getObjectByName('Carretilla_R03').clone()
 vehicle.getObjectByName('AGIBOT_G2_OmniPicker')?.removeFromParent()
 delete vehicle.userData.clamp
 vehicle.name='Apilador_W07'
 vehicle.userData.rackMotion=true
 const forks=vehicle.getObjectByName('Horquillas')
 vehicle.traverse(o=>{delete o.userData.keys})
 const plans=['R02','R03'].map(id=>{
  const shipment=warehousePallet(doc,id,{operator:'W07',destination:'R05'})
  const cycle=plan(shipment,doc)
  cycle.wheels=wheelTracks(vehicle,cycle.route)
  return cycle
 })
 const mast=rigMast(vehicle)
 for(const id of ['A','B'])vehicle.getObjectByName('Identificador_'+id)?.removeFromParent()
 const stock=cargo(store,'Expedicion_2',8,3)
 cell.add(vehicle,stock,actor)
 store.add(cell)
 const camera={position:[23.2,3.1,3.5],target:[17.5,6.62,1.27],
  // Keep the rack in view during insertion, then follow the truck to OUT.
  follow(view){
   const {x,y}=vehicle.position
   const px=Math.min(x,X),py=Math.min(y,6.62)
   const t=smooth(6.62-py,0,3)
   view.orbit.target.set(px,py,1.27-.32*t)
   view.camera.position.set(px+5.7,py-3.52-1.6*t,3.5+.55*t)
   view.orbit.update()
  }
 }
 let state,version,turn=0
 function update(frame){
  if(!actor.userData.operator?.auto||!actor.parent)return
  const f=clamp(frame,0,1200)
  const {route,carry,waiting,shipment,source,slot,wheels,stages}=plans[turn]
  const blocked=waiting(f),clock=blocked?Math.min(f,shipment.ready):f
  const pose=route(clock),{x,y,z,yaw,travel}=pose
  // The timeline reapplies authored tracks even when replaying the same
  // frame. Re-establish the four original object transforms before caching.
  const ownership=blocked?null:carry(f,pose)
  const positions=actor.children[0]?.geometry?.attributes.position
  if(state?.frame===f&&state.blocked===blocked&&version===positions?.version)return
  vehicle.position.set(x,y,z)
  vehicle.rotation.z=yaw
  forks.position.z=pose.forks
  mast(pose.forks)
  for(const wheel of wheels)applyAt(wheel,clock)
  const local=placeStock(stock,pose)
  const load=local?'EXP 08':ownership==='carried'?shipment.serial:null
  // The driver walks the arc behind the steer wheel. Lateral steps cover
  // the arc; on straight sections the walk cycle follows signed distance.
  const prev=route(clock-.01),next=route(clock+.01)
  const sideways=Math.sign(prev.yaw-next.yaw)
  const speed=personSpeed(actor,'walk')
  const radius=axle+driverY
  const stride=(sideways?.52:.65)*speed
  const rate=sideways?radius*Math.abs(next.yaw-prev.yaw):Math.abs(next.travel-prev.travel)
  const gait=clamp(rate*24/.02/stride,0,1)*(sideways?1:.65)
  const distance=sideways?-sideways*radius*(yaw-half):travel
  actor.position.set(.2445,driverY,0).applyQuaternion(vehicle.quaternion).add(vehicle.position)
  actor.position.z=ground(actor.position.y)
  actor.rotation.z=yaw
  const world=(i,j,k)=>vehicle.localToWorld(new Vector3(i,j,k))
  // The rubber grip flares into a broad bend just above the thumb.
  const left=world(.372,.916,1.105),right=world(.117,.916,1.105)
  const look=world(0,-.55,Math.max(.5,pose.forks+.48))
  if(pose.glance)look.lerp(world(-1.3,1.6,1.43),pose.glance)
  posePerson(actor,distance/stride,-1,1/24,{left,right,look,mode:'grip',lean:.18,gait,sidestep:sideways,
   clearance:.011,palmClearance:.001,baseClearance:.0025})
  version=positions?.version
  const [,phase,task]=blocked?[0,'waiting','Espera el palé completo en '+shipment.dock+' OUT']:
   stages.find(([end])=>f<end)
  const queue=doc.logistics.at(f).outbound
   .filter(o=>o.phase==='queued'||o.phase==='unloading')
   .map(o=>({source:'AP'+o.dock.slice(1),dock:o.dock,pallet:o.id,ready:f>=o.ready&&!(blocked&&o.id===shipment.serial),availableAt:o.ready}))
  state={role:'warehouse',frame:f,shift:turn+1,source,dock:shipment.dock,pallet:shipment.serial,
   serial:shipment.serial,slot,queue,blocked,phase:ownership==='stored'?'stored':phase,task,load,
   station:'W07',bay:'R05',forkZ:pose.forks,contact:true,left:left.toArray(),right:right.toArray(),look:look.toArray()}
 }
 function status(){
  return actor.userData.operator?.auto?{...state,auto:true}:{role:'warehouse',auto:false,task:'Control manual',contact:false}
 }
 function release(){
  if(!state)return
  restoreShipment(plans[turn].shipment,state.frame)
  state=null
 }
 // Only natural playback wrap advances the shift. Seeking back to frame
 // zero or replaying a range remains deterministic within the same shift.
 function nextShift(){
  if(!actor.userData.operator?.auto)return
  restoreShipment(plans[turn].shipment,0)
  turn=1-turn
  state=null
 }
 update(0)
 return {actor,camera,update,status,release,nextShift,frame:1080}
}
