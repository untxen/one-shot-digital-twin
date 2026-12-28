import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from '../../../src/factory/factory.js'
import {warehouseOperator} from '../../../src/factory/logistics/operator-warehouse.js'
import {handPoint} from '../../../src/people/person.js'
import {applyAt} from '../../../src/scene/animation.js'

const doc=buildPlant(readFileSync(new URL('../../../assets/plant/plant.bin',import.meta.url)))
const get=name=>doc.root.getObjectByName(name)
const base=get('Carretilla_R03')
const original=base.userData.keys.length
const job=await warehouseOperator(doc)
const actor=job.actor,cell=get('Control_W07'),rack=get('R05_SimReady_S02')
const truck=get('Apilador_W07'),fork=truck.getObjectByName('Horquillas')
assert.equal(truck.userData.clamp,undefined)
const b=get('Expedicion_8')
assert.equal(base.userData.keys.length,original)
assert.equal(get('Expedicion_7'),undefined)
assert.equal(b.userData.shipping.length,12)
assert.equal(new Set([b,get('Expedicion_1'),get('Expedicion_2')].flatMap(o=>o.userData.shipping.map(s=>s.code))).size,40)
assert.equal(truck.children.filter(o=>o.userData.wheel).length,4)
assert.equal(truck.getObjectByName('AGIBOT_G2_OmniPicker'),undefined)
cell.traverse(o=>assert.ok(!o.userData.keys?.length,'The job must own all its tracks'))

// Use the original triangular surfaces, including current skinning. A
// single bounding box would block the tine pockets in a wooden pallet.
function surfaces(parent){
 const result=[]
 parent.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const tree=new MeshBVH(g,{indirect:true})
  g.boundsTree=tree
  result.push({o,g,tree,version:g.attributes.position.version,box:new Box3()})
 })
 return result
}
function refresh(items){
 for(const surface of items){
  const {o,g,tree,box,version}=surface
  if(version!==g.attributes.position.version){
   tree.refit()
   surface.version=g.attributes.position.version
  }
  box.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
 }
}
const relative=new Matrix4()
function separate(left,right,f){
 for(const u of left)for(const v of right){
  if(!u.box.intersectsBox(v.box))continue
  relative.copy(u.o.matrixWorld).invert().multiply(v.o.matrixWorld)
  assert.ok(!u.tree.intersectsGeometry(v.g,relative),
   u.o.parent.name+'/'+u.o.name+' meets '+v.o.parent.name+'/'+v.o.name+' at '+f)
 }
}
const near=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,'Expected '+x+' ≈ '+y)
const equipment=surfaces(truck),driver=surfaces(actor),shelves=surfaces(rack)
const freightB=surfaces(b)
const tines=equipment.filter(v=>v.o.parent===fork)
const mast=equipment.filter(v=>v.o.parent===truck&&v.o.name==='Geo_orange_lift')
const chain=equipment.find(v=>v.o.parent===truck&&v.o.name==='Geo_dark_lift')
const originalChain=base.children.find(o=>o.name==='Geo_dark_lift').geometry.attributes.position
const chainLink=Array.from({length:originalChain.count},(_,i)=>i).find(i=>
 originalChain.getZ(i)>.21&&originalChain.getZ(i)<.215&&originalChain.getY(i)<.32&&Math.abs(originalChain.getX(i))<.07)
assert.ok(Number.isInteger(chainLink))
const wheels=equipment.filter(v=>v.o.parent.userData.rolling)
const camera=new PerspectiveCamera(38,1.5,.05,30)
const followCamera=camera.clone()
followCamera.up.set(0,0,1)
const followView={camera:followCamera,orbit:{target:new Vector3(),update(){
 followCamera.lookAt(this.target)
 followCamera.updateMatrixWorld(true)
}}}
camera.up.set(0,0,1)
camera.position.fromArray(job.camera.position)
camera.lookAt(...job.camera.target)
camera.updateMatrixWorld(true)
doc.root.updateMatrixWorld(true)
refresh(shelves)
const previous=new Map()
function continuous(o,f){
 const old=previous.get(o)
 if(old)assert.ok(o.position.distanceTo(old)<.071,o.name+' jumped at '+f)
 else previous.set(o,o.position.clone())
 previous.get(o).copy(o.position)
}
function supported(load,parts,f){
 const seat=truck.worldToLocal(load.position.clone())
 near(seat.x,0)
 near(seat.y,-.505)
 near(seat.z,fork.position.z-.04033)
 if(f%30===0){
  const wood=parts.find(v=>v.o.name.startsWith('Geo_wood'))
  const blade=tines[0],distance={}
  relative.copy(blade.o.matrixWorld).invert().multiply(wood.o.matrixWorld)
  blade.tree.closestPointToGeometry(wood.g,relative,distance)
  near(distance.distance,0,.0002)
 }
 if(Math.abs(truck.rotation.z-Math.PI)>.001)assert.ok(seat.z<.11,'Travel with elevated forks')
}
const initial=[actor,truck,b].map(o=>o.position.clone())
for(const shift of [1,2]){
 const high=shift===1,id=high?'R02':'R03',serial=id+'-01',level=high?1.822:0
 const ready=high?756:696
 const incoming=get('Carga_'+id)
 const cases=[1,2,3].map(i=>get((high?'Paquete_R02_Paletizado_':'Paquete_R03_Descarga_')+i))
 const objects=[incoming,...cases]
 const outgoing=objects.flatMap(surfaces)
 const moving=[...equipment,...driver,...outgoing,...freightB]
 const otherTruck=get('Carretilla_'+id),opposed=surfaces(otherTruck)
 const states=new Map(),home=new Map()
 for(let f=0;f<=1200;f++){
  // The host first reapplies all authored tracks. The job must reacquire
  // the existing meshes even when the editor redraws the same frame.
  for(const o of objects)applyAt(o,f)
  if(f===ready){
   for(const o of objects){
    o.updateMatrix()
    home.set(o,incoming.matrix.clone().invert().multiply(o.matrix))
   }
  }
  job.update(f)
  job.camera.follow(followView)
  const torso=actor.position.clone().add(new Vector3(0,0,1)).project(followCamera)
  assert.ok(Math.max(Math.abs(torso.x),Math.abs(torso.y))<1&&Math.abs(torso.z)<1,'W07 outside tracking camera at '+f)
  cell.updateMatrixWorld(true)
  for(const o of objects)o.updateWorldMatrix(true,true)
  refresh(moving)
  const status=job.status()
  assert.equal(status.frame,f)
  assert.equal(status.shift,shift)
  assert.equal(status.pallet,serial)
  assert.equal(status.slot,high?'R05-02':'R05-01')
  assert.deepEqual(status.queue.filter(o=>o.ready).map(o=>o.pallet),doc.logistics.at(f).queue)
  for(const side of ['left','right']){
   const hand=handPoint(actor,side),target=new Vector3(...status[side])
   near(hand.distanceTo(target),0)
   truck.worldToLocal(hand)
   near(hand.x,side==='left'?.374:.115,.004)
   near(hand.y,.913,.004)
   near(hand.z,1.106,.004)
  }
  near(Math.min(...driver.map(o=>o.box.min.z)),actor.position.z,.002)
  if(fork.position.z<1.8)near(chain.g.attributes.position.getZ(chainLink),originalChain.getZ(chainLink)+fork.position.z)
  for(const o of [b,truck,actor])continuous(o,f)
  if(status.load==='EXP 08')supported(b,freightB,f)
  else if(Math.abs(b.position.x-18.82)<.0001){
   near(b.position.y,6.37)
   near(b.position.z,.003)
  }else{
   near(b.position.x,17.52);near(b.position.y,8.56)
   near(b.position.z,0)
  }
  if(f>=ready){
   continuous(incoming,f)
   for(const o of objects){
    const rel=incoming.matrix.clone().invert().multiply(o.matrix)
    rel.elements.forEach((value,i)=>near(value,home.get(o).elements[i]))
   }
   if(status.load===serial)supported(incoming,outgoing,f)
   else if(status.phase==='stored'){
    near(incoming.position.x,17.52);near(incoming.position.y,8.56)
    near(incoming.position.z,level,.0002)
   }else{
    near(incoming.position.x,high?13.222:12.824)
    near(incoming.position.y,high?5.015:-5.015)
    near(incoming.position.z,high?.005:.012)
   }
  }
  if(f>=ready-70&&f<=ready+70){
   otherTruck.traverse(o=>{if(o.userData.keys?.length)applyAt(o,f)})
   otherTruck.updateWorldMatrix(true,true)
   refresh(opposed)
   separate(opposed,equipment,f)
  }
  separate(driver,equipment,f)
  separate(tines,mast,f)
  separate(equipment,outgoing,f)
  separate(equipment,freightB,f)
  separate(outgoing,freightB,f)
  separate(shelves,moving,f)
  if(f%8===0){
   for(const w of wheels)if(w.o.name==='Geo_tire_lift'){
    const z=new Box3().setFromObject(w.o,true).min.z
    assert.ok(z>=-.0001&&z<=.0176,'Wheel outside the floor profile at '+f)
   }
  }
  if(high&&f===job.frame){
   for(const o of [actor,truck,incoming,b]){
    for(const v of [o.position.clone(),o.position.clone().setZ(new Box3().setFromObject(o).max.z)]){
     v.project(camera)
     assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<1,'Off-camera at '+f)
    }
   }
  }
  if([0,72,218,285,372,440,600,ready-1,ready+36,851,920,1162,1200].includes(f))states.set(f,status)
 }
 assert.equal(states.get(ready-1).load,null)
 assert.equal(states.get(ready+36).load,serial)
 assert.equal(states.get(1200).phase,'stored')
 assert.deepEqual(states.get(1200).queue.map(o=>o.pallet),[high?'R03-01':'R02-01'])
 // A missing final carton inhibits pickup, including a redraw at the
 // same frame. Restoring it lets a deterministic seek replay the hand-off.
 cases[2].visible=false
 job.update(1200)
 assert.equal(job.status().phase,'waiting')
 assert.equal(job.status().load,null)
 assert.equal(job.status().queue.find(o=>o.pallet===serial).ready,false)
 near(incoming.position.x,high?13.222:12.824)
 cases[2].visible=true
 job.update(1200)
 assert.deepEqual(job.status(),states.get(1200))
 // Jump backwards through all hand-offs and simulate a duplicate draw.
 for(const [f,saved] of [...states].reverse()){
  job.update(f)
  const pose=incoming.position.clone()
  for(const o of objects)applyAt(o,f)
  job.update(f)
  assert.deepEqual(job.status(),saved)
  near(incoming.position.distanceTo(pose),0)
 }
 job.update(1200)
 job.nextShift()
}
job.update(0)
for(const [i,o] of [actor,truck,b].entries())near(o.position.distanceTo(initial[i]),0)
job.update(1080)
assert.equal(job.status().load,'R02-01')
job.release()
actor.userData.operator.auto=false
assert.deepEqual(doc.logistics.at(1080).queue,['R03-01','R02-01'])
actor.position.x+=1
const manual=actor.position.clone(),parked=truck.position.clone()
job.update(210)
assert.ok(actor.position.equals(manual)&&truck.position.equals(parked))
assert.equal(job.status().auto,false)
console.log('W07 OK · 2402 frames · AP02/AP03 OUT, same pallets and cartons, wheels, clearance, IK, seek and manual control')
