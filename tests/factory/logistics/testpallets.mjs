import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {Matrix4,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from '../../../src/factory/factory.js'
import {stations,restartPick,g2Camera,warehousePallet} from '../../../src/factory/logistics/pallets.js'
import {wheelRoad} from '../../../src/factory/logistics/driver-kinematics.js'
import {bindClamps,releaseClamp} from '../../../src/physics/clamp.js'
import {applyAt} from '../../../src/scene/animation.js'

// Test the authored moving meshes. A single solid OBB over a pallet would
// incorrectly report a collision every time the forks pass through a pocket.
function geometry(parent){
 const result=[]
 parent.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  g.boundsTree??=new MeshBVH(g,{indirect:true})
  result.push({o,g,bounds:g.boundingBox.clone().applyMatrix4(o.matrixWorld)})
 })
 return result
}
const relative=new Matrix4()
function clearance(A,B,f){
 for(const a of A)for(const b of B){
  if(!a.bounds.intersectsBox(b.bounds))continue
  relative.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
  assert.ok(!a.g.boundsTree.intersectsGeometry(b.g,relative),
   a.o.parent.name+' / '+a.o.name+' meets '+b.o.parent.name+' / '+b.o.name+' at frame '+f)
 }
}
const near=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,'Expected '+x+' ≈ '+y)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
function checkRolling(o,last,f){
 const {radius,axis,steer}=o.userData.wheel
 const tire=o.children.find(child=>child.userData.rolling)
 const {x,y,z}=new Vector3().setFromMatrixPosition(o.matrixWorld)
 const e=o.matrixWorld.elements
 const a=Math.atan2(e[1],e[0])+(axis==='x'?-Math.PI/2:0)
 const roll=2*Math.atan2(tire.quaternion[axis],tire.quaternion.w)
 const width=axis==='y'?.038:steer?.040:.049
 near(z-radius,wheelRoad(y,radius,a,width))
 const yaw=Math.abs(o.rotation.z)
 assert.ok(yaw<=170.2*Math.PI/180,'Steering outside limits '+o.name+' at '+f)
 const state={x,y,a,roll,yaw,forward:0,back:0}
 if(last){
  const da=wrap(a-last.a),mid=last.a+da/2,dx=x-last.x,dy=y-last.y
  const lateral=dy*Math.cos(mid)-dx*Math.sin(mid)
  const arc=(dx*Math.cos(mid)+dy*Math.sin(mid))*(Math.abs(da)<1e-8?1:da/(2*Math.sin(da/2)))
  assert.ok(Math.abs(lateral)<1e-5,'Sideways wheel slip '+o.name+' at '+f+' of '+lateral)
  assert.ok(Math.abs(arc-radius*wrap(roll-last.roll))<1e-5,'Wrong tyre travel '+o.name+' at '+f)
  state.forward=last.forward+Math.max(0,arc)
  state.back=last.back+Math.max(0,-arc)
  state.yaw=Math.max(yaw,last.yaw)
 }
 return state
}
const view=new PerspectiveCamera(38,1.5,.05,30),ray=new Raycaster()
view.up.set(0,0,1)
function driverShot(truck,driver,meshes,frame){
 const [eye,target]=g2Camera(frame)
 view.position.fromArray(eye)
 view.lookAt(...target)
 view.updateMatrixWorld(true)
 // Visor, grippers, forearms and the tiller, expressed in chassis space.
 for(const [x,y,z,holder] of [
  [.045,1.17,1.702,driver],[.068,.92,1.106,driver],[.386,.92,1.102,driver],
  [-.278,1.308,1.16,driver],[.402,.985,1.193,driver],[.225,.941,1.16,truck],[.259,.91,.925,truck]
 ]){
  const p=new Vector3(x,y,z).applyMatrix4(truck.matrixWorld),projection=p.clone().project(view)
  assert.ok(Math.max(Math.abs(projection.x),Math.abs(projection.y))<.9,'G2 clipped at '+frame)
  ray.far=p.distanceTo(view.position)+.15
  ray.set(view.position,p.sub(view.position).normalize())
  const hit=ray.intersectObjects(meshes,false)[0]
  assert.ok(hit?.object.parent===holder,'G2 view blocked by '+hit?.object.parent.name+' at '+frame)
 }
}
function verifyHitches(doc,vehicles){
 const map=new Map(),options={up:doc.axis,unit:doc.unit}
 doc.root.traverse(o=>map.set(o.uuid,o))
 const pairs=vehicles.map(truck=>{
  const data=truck.userData.clamp,driver=truck.parent.getObjectByName('AGIBOT_G2_OmniPicker')
  assert.equal(data.anchor,driver.uuid)
  assert.equal(data.mode,'rigid')
  assert.equal(data.keepOffset,false)
  assert.deepEqual(data.point,driver.userData.grip.point)
  assert.deepEqual(data.localAnchor,driver.userData.grip.localAnchor)
  assert.deepEqual(data.localRotation,driver.userData.grip.localRotation)
  return {truck,driver,data}
 })
 let live=bindClamps(map,options)
 assert.equal(live.size,2)
 // Exercise live bindings at sub-frame positions too, where independent
 // interpolation of baked truck and driver poses could open a small gap.
 for(let f=doc.start;f<=doc.end;f+=.25){
  for(const {truck,driver} of pairs){
   applyAt(driver,f)
   applyAt(truck,f)
  }
  live.update()
  for(const state of live.list()){
   assert.equal(state.active,true)
   assert.ok(state.residualMm<1e-6,'Live tiller error at '+f)
  }
 }
 for(const {driver,truck,data} of pairs){
  applyAt(driver,590.25)
  live.update()
  const saved=truck.position.clone()
  driver.position.x+=.38
  driver.rotation.z+=.24
  live.update()
  assert.ok(truck.position.distanceTo(saved)>.1,'The A01 must follow a manually moved G2')
  const hand=driver.localToWorld(new Vector3(...data.localAnchor))
  const tiller=truck.localToWorld(new Vector3(...data.point))
  near(hand.distanceTo(tiller),0,1e-8)
  const parked=truck.matrixWorld.clone()
  releaseClamp(truck)
  driver.position.y-=.5
  live.update()
  assert.equal(live.list().length,1)
  truck.updateWorldMatrix(true,false)
  assert.ok(truck.matrixWorld.equals(parked),'Released truck moved with the driver')
  truck.userData.clamp=structuredClone(data)
  applyAt(driver,doc.start)
  live=bindClamps(map,options)
  live.update()
  assert.ok(live.list().every(s=>s.active&&s.residualMm<1e-6))
 }
 assert.equal(live.size,2)
 return live
}
function verifyHandoffs(doc){
 const children=[]
 doc.root.traverse(o=>children.push(o))
 const shifts=['R02','R03'].map(id=>warehousePallet(doc,id,{operator:'W07',destination:'R05'}))
 const all=['R03-01','R02-01']
 const report=f=>doc.logistics.at(f)
 assert.deepEqual(report(695).queue,[])
 assert.deepEqual(report(696).queue,['R03-01'])
 assert.deepEqual(report(755).queue,['R03-01'])
 assert.deepEqual(report(756).queue,all)
 for(const shipment of shifts){
  const {id,serial,ready,dock,full,cases,objects,home,restore,update}=shipment
  const lot=f=>report(f).pallets.find(o=>o.id===serial)
  const phase=f=>report(f).outbound.find(o=>o.id===serial)?.phase
  const codes=()=>{
   const list=[]
   for(const node of objects)node.traverse(o=>list.push(...(o.userData.shipping||[]).map(label=>label.code)))
   return list
  }
  const released=codes(),parents=objects.map(o=>o.parent)
  assert.equal(new Set(released).size,12)
  const next=children.find(o=>o.name.startsWith('Paquete_'+id+'_')&&o.name.endsWith('_4'))
  const replacement=next.position.clone()
  restore(ready)
  near(full.position.distanceTo(new Vector3(...home)),0)
  near(full.rotation.z,home[3])
  const local=cases.map(o=>full.worldToLocal(o.getWorldPosition(new Vector3())))
  const away=[home[0]+1.2,home[1],home[2]+.09,home[3]+.36]
  update(ready-1,away,'carried')
  assert.equal(lot(ready-1).station,dock)
  assert.equal(phase(ready-1),'unloading')
  near(full.position.x,home[0])
  // Repeat a frame after the ordinary timeline has reapplied the original
  // tracks, then seek backwards through the handoff.
  for(const [f,pose,stage] of [[820,away,'carried'],[1100,[17.52,8.56,1.8221,Math.PI],'stored'],[820,away,'carried']]){
   for(const o of objects)applyAt(o,f)
   update(f,pose,stage)
   assert.equal(phase(f),stage)
   assert.equal(lot(f).station,stage==='carried'?'W07':'R05')
   assert.equal(lot(f).boxes,12)
   assert.equal(report(f).pallets.length,12)
   assert.deepEqual(report(f).queue,all.filter(key=>key!==serial))
   assert.deepEqual(codes(),released)
   near(full.position.distanceTo(new Vector3(...pose)),0)
   for(const [i,o] of cases.entries()){
    near(full.worldToLocal(o.getWorldPosition(new Vector3())).distanceTo(local[i]),0,1e-7)
    near(o.quaternion.angleTo(full.quaternion),0,1e-7)
    near(o.scale.x,1)
   }
   for(const [i,o] of objects.entries())assert.equal(o.parent,parents[i])
   assert.ok(next.position.equals(replacement),'Next carton was taken to the warehouse')
  }
  restore(820)
  assert.equal(lot(820).station,dock)
  assert.deepEqual(report(820).queue,all)
  near(full.position.distanceTo(new Vector3(...home)),0)
  restore(0)
 }
 const after=[]
 doc.root.traverse(o=>after.push(o))
 assert.equal(after.length,children.length)
 assert.ok(after.every((o,i)=>o===children[i]),'Warehouse duplicated or replaced a shipment')
}
export function verifyPallets(doc){
 const get=name=>doc.root.getObjectByName(name)
 doc.root.updateMatrixWorld(true)
 const vehicles=[],cargo=[]
 doc.root.traverse(o=>{
  if(o.name.startsWith('Carretilla_R0'))vehicles.push(o)
  if(o.name.startsWith('Paquete_R0'))cargo.push(o)
 })
 assert.equal(vehicles.length,2)
 const live=verifyHitches(doc,vehicles)
 const walls=['Pavimento','Celda_seguridad','Estanterias','Expedicion_1','Expedicion_2','SimReady_Transpaleta',
  'SimReady_Cono_2','SimReady_Cono_3','Cinta_paquetes'].flatMap(n=>geometry(get(n)))
 for(const {id,x,y,start,dock} of stations){
  const truck=get('Carretilla_'+id),lift=truck.getObjectByName('Horquillas')
  const driver=truck.parent.getObjectByName('AGIBOT_G2_OmniPicker')
  assert.equal(driver.parent,truck.parent)
  assert.equal(driver.userData.grip.target,truck.name)
  assert.equal(driver.userData.provenance.author,'AGIBOT')
  assert.equal(driver.userData.body.mode,'kinematic')
  const full=get('Carga_'+id),empty=get('Nuevo_'+id),reserve=get('Reserva_'+id)
  const door=get('Puerta_vertical_'+id),warehouse=get('Muelle_'+dock)
  const arm=get(id==='R03'?'R03_Descarga_FANUC_M710iC_50E':'R02_Paletizado_FANUC_M710iC_50E')
  const cases=cargo.filter(o=>o.name.startsWith('Paquete_'+id+'_')).slice(0,3)
  assert.equal(cases.length,3)
  assert.equal(reserve.children.filter(c=>c.name.startsWith(id+'_')).length,4)
  assert.equal(truck.parent,warehouse)
  assert.equal(door.parent,warehouse)
  const vehicle=geometry(truck),operator=geometry(driver)
  const fleet=[...vehicle,...operator],a=[...geometry(full),...cases.flatMap(geometry)],b=geometry(empty),stack=geometry(reserve)
  const wheels=[...truck.children,...driver.children].filter(o=>o.userData.wheel)
  assert.equal(wheels.length,8)
  assert.equal(wheels.filter(o=>o.userData.wheel.steer).length,6)
  for(const pivot of wheels){
   const {axis,radius}=pivot.userData.wheel
   const tread=pivot.children.find(o=>o.userData.rolling).children.find(o=>o.name.startsWith('Geo_tire'))
   const points=tread.geometry.attributes.position
   let outer=0
   for(let i=0;i<points.count;i++){
    const side=axis==='x'?points.getY(i):points.getX(i)
    outer=Math.max(outer,Math.hypot(side,points.getZ(i)))
   }
   near(radius,outer,1e-6)
  }
  const tracks=new Map(),grip=driver.userData.grip
  const wheelChecks=[vehicle,operator].map(parts=>[
   parts.filter(({o})=>o.parent.userData.rolling||o.parent.userData.wheel),
   parts.filter(({o})=>o.parent===truck||o.parent===driver)
  ])
  const robot=geometry(arm),shutter=geometry(door)
  const posts=warehouse.children.filter(o=>o.isMesh||o.name.startsWith('Guia_')||o.name==='Marcas_'+dock).flatMap(geometry)
  const moving=[...fleet,...a,...b,...robot,...shutter]
  const obstacles=[...walls,...robot,...shutter,...posts,...stack]
  const shotMeshes=[...fleet,...a,...b,...obstacles].map(p=>p.o)
  const keyed=[],scene=[truck,driver,full,empty,door,arm,...cases]
  for(const node of scene)node.traverse(o=>{if(o.userData.keys)keyed.push(o)})
  const at=f=>{
   for(const o of keyed)applyAt(o,f)
   const baked=truck.position.clone(),q=truck.quaternion.clone()
   live.update()
   near(truck.position.distanceTo(baked),0,1e-7)
   near(truck.quaternion.angleTo(q),0,1e-7)
   for(const node of scene)node.updateWorldMatrix(true,true)
   for(const {g,bounds,o} of moving)bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
  }
  at(start+444)
  const offsets=cases.map(p=>p.position.clone().sub(full.position))
  near(empty.position.x,reserve.position.x)
  near(empty.position.y,reserve.position.y)
  near(empty.position.z,reserve.position.z+4*.142)
  const loads=new Set(),last=truck.position.clone(),centre=new Vector3()
  for(let t=448;t<=1016;t+=.5){
   const f=t+start
   at(f)
   const state=doc.logistics.at(f),status=state.trucks.find(s=>s.station===id)
   const list=state.pallets.filter(p=>p.id.startsWith(id+'-'))
   assert.equal(list.length,6)
   assert.equal(list.filter(p=>p.station==='Reserva '+id).length,status.reserve)
   assert.equal(list.find(p=>p.station===status.id)?.id??null,status.load)
   if(t>=474&&t<=990)near(door.position.z,2.245)
   if(t<=448||t>=1016)near(door.position.z,0)
   assert.ok(truck.position.distanceTo(last)<.067,'Discontinuous truck route at '+f)
   last.copy(truck.position)
   const hands=new Vector3(...grip.localAnchor).applyMatrix4(driver.matrixWorld)
   const tiller=new Vector3(...grip.point).applyMatrix4(truck.matrixWorld)
   assert.ok(hands.distanceTo(tiller)<1e-6,'Tiller detached from G2 at '+f)
   for(const pivot of wheels)tracks.set(pivot,checkRolling(pivot,tracks.get(pivot),f))
   if(t%16===0||t>=570&&t<=610||t>=680&&t<=726){
    clearance(vehicle,operator,f)
    for(const [moving,body] of wheelChecks)clearance(moving,body,f)
   }
   for(const [i,p] of cases.entries()){
    const carried=offsets[i].clone().applyQuaternion(full.quaternion).add(full.position)
    assert.ok(carried.distanceTo(p.position)<.0017,'Case shifted on the pallet at '+f)
   }
   if(t>=526&&t<=648||t>=816&&t<=938){
    const load=t<700?full:empty,serial=id+(load===full?'-01':'-02')
    assert.equal(status.load,serial)
    loads.add(serial)
    centre.set(0,-.25,lift.position.z-.04033).applyQuaternion(truck.quaternion).add(truck.position)
    assert.ok(centre.distanceTo(load.position)<.001,'Pallet detached from fork at '+f)
    if(t%8===0){
     const tine=vehicle.find(v=>v.o.parent===lift),deck=(load===full?a:b).find(v=>v.o.name==='Geo_wood_wood')
     relative.copy(tine.o.matrixWorld).invert().multiply(deck.o.matrixWorld)
     const distance=tine.g.boundsTree.closestPointToGeometry(deck.g,relative).distance
     near(distance,.0001,.00002)
    }
   }
   clearance(fleet,a,f);clearance(fleet,b,f)
   clearance(fleet,obstacles,f);clearance(a,b,f)
   clearance(a,obstacles,f);clearance(b,obstacles,f)
   if(id==='R03'&&t%16===0)driverShot(truck,driver,shotMeshes,f)
  }
  assert.deepEqual([...loads],[id+'-01',id+'-02'])
  for(const [pivot,{forward,back,yaw}] of tracks){
   assert.ok(forward>1&&back>1,'Missing wheel reversal '+pivot.name)
   assert.ok(pivot.userData.wheel.steer?yaw>1.3:yaw===0,'Wrong steering response '+pivot.name)
  }
  assert.ok(full.position.x>x+2&&Math.abs(full.position.y)>5)
  assert.deepEqual(empty.position.toArray(),[x,y,.005])
  const end=doc.logistics.at(start+restartPick+84).pallets
  assert.equal(end.find(p=>p.id===id+'-01').station,dock)
  assert.equal(end.find(p=>p.id===id+'-02').boxes,1)
  at(0)
 }
 verifyHandoffs(doc)
 console.log('Pallet exchange · 2 stackers, 2 G2 tiller constraints, 16 rolling wheels, 2 loads of 12, W07 handoffs and dispatch queue, 2 replacements, 8 in reserve · half-frame clearance OK')
}

async function verifyWarehouseCycle(doc){
 const {warehouseOperator}=await import('../../../src/factory/logistics/operator-warehouse.js')
 const job=await warehouseOperator(doc),map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 const live=bindClamps(map,{up:doc.axis,unit:doc.unit})
 assert.equal(live.size,2)
 const active=[...map.values()].filter(o=>o.userData.keys?.length&&/^(Paquete_R|Carga_R|Carretilla_R|AGIBOT_G2_OmniPicker)/.test(o.name))
 const shifts=['R02','R03'].map(id=>{
  const full=doc.root.getObjectByName('Carga_'+id)
  const boxes=active.filter(o=>o.name.startsWith('Paquete_'+id+'_')).slice(0,3)
  const labels=()=>{
   const codes=[]
   for(const node of [full,...boxes])node.traverse(o=>codes.push(...(o.userData.shipping||[]).map(label=>label.code)))
   return codes
  }
  for(const node of [full,...boxes])applyAt(node,756)
  const local=boxes.map(o=>full.worldToLocal(o.getWorldPosition(new Vector3())))
  return {serial:id+'-01',ready:id==='R02'?756:696,full,boxes,local,labels,codes:labels()}
 })
 assert.equal(new Set(shifts.flatMap(o=>o.codes)).size,24)
 for(const [turn,selected] of shifts.entries()){
  if(turn)job.nextShift()
  const phases=new Set()
  for(let f=0;f<=doc.end;f+=.5){
   for(const o of active)applyAt(o,f)
   job.update(f)
   live.update()
   assert.ok(live.list().every(s=>s.active&&s.residualMm<1e-6))
   const state=doc.logistics.at(f)
   for(const cargo of shifts){
    if(f<cargo.ready)continue
    const shipment=state.outbound.find(d=>d.id===cargo.serial)
    if(cargo===selected){
     phases.add(shipment.phase)
     if(shipment.phase==='carried')assert.equal(job.status().load,cargo.serial)
    }else assert.equal(shipment.phase,'queued')
    assert.equal(state.queue.includes(cargo.serial),shipment.phase==='queued')
    assert.deepEqual(cargo.labels(),cargo.codes)
    for(const [i,o] of cargo.boxes.entries()){
     near(cargo.full.worldToLocal(o.getWorldPosition(new Vector3())).distanceTo(cargo.local[i]),0,1e-6)
     near(o.quaternion.angleTo(cargo.full.quaternion),0,1e-6)
     near(o.scale.x,1)
    }
   }
  }
  assert.deepEqual([...phases],['queued','carried','stored'])
  assert.equal(job.status().serial,selected.serial)
  assert.equal(job.status().phase,'stored')
 }
 console.log('W07 integration · AP02 and AP03 turns, 24 original cartons, both live G2 links · 4,802 half-frame samples OK')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
 verifyPallets(doc)
 if(process.argv.includes('--warehouse'))await verifyWarehouseCycle(doc)
}
