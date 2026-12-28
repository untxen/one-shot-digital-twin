import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Matrix4,Raycaster,Vector3 as V} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from '../../../src/factory/factory.js'
import {qualityOperator} from '../../../src/factory/bottling/operator-quality.js'
import {handPoint} from '../../../src/people/person.js'
import {panelData} from '../../../src/factory/instruments.js'
import {walkSpace,stops} from '../../../src/visits/walk.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),root=doc.root
root.updateMatrixWorld(true)
const desk=root.getObjectByName('Muestreo_de_calidad')
const samples=desk.getObjectByName('SimReady_Muestras')
const bottles=samples.children.filter(o=>o.userData.qaSample)
const panel=desk.getObjectByName('Terminal_QA'),digits=desk.getObjectByName('Lectura_QA')
const rest=bottles.map(o=>o.position.clone())
const {actor,update,status,camera,release}=await qualityOperator(doc)
root.updateMatrixWorld(true)
const zero=desk.getObjectByName('Tara_QA')
const rack=bottles.map(o=>o.position.clone()),route=[10,11,0,3]
assert.equal(actor.userData.operator.role,'quality')
assert.equal(actor.userData.person.sex,'female')
assert.equal(new Set(bottles.map(o=>o.uuid)).size,12)
assert.equal(new Set(rack.map(p=>p.toArray().join())).size,12)
assert.ok(zero.geometry.attributes.position.count>0)

// Test actual triangles, including cap, fingers, dividers and scale. The rigid
// parts reuse their trees, only the deformed character needs refitting.
const meshOwner=new Map()
for(const o of bottles)o.traverse(m=>{if(m.isMesh)meshOwner.set(m,o)})
const bench=[]
desk.traverse(m=>{
 if(!m.isMesh)return
 m.geometry.boundsTree??=new MeshBVH(m.geometry,{indirect:true})
 if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
 bench.push({m,box:new Box3(),owner:meshOwner.get(m)})
})
const human=actor.children.map(m=>({m,tree:new MeshBVH(m.geometry,{indirect:true}),box:new Box3()}))
const tr=new Matrix4(),inv=new Matrix4(),goal=new V(),cameraPos=new V(...camera.position)
const walk=walkSpace(root),ray=new Raycaster()
let gap=0,held=0,peakStep=0,lastHand
for(let f=0;f<=1200;f++){
 update(f)
 desk.updateMatrixWorld(true)
 actor.updateMatrixWorld(true)
 const t=f%300,u=Math.min(t,300-t),id=route[Math.floor(f/300)%4]
 const bottle=bottles[id],s=status(),loaded=u>=117
 assert.equal(s.sample,bottle.name)
 assert.equal(s.carrying,u>=43&&!loaded)
 assert.equal(s.stable,u>=129)
 assert.equal(s.weighing,loaded)
 assert.equal(s.kg,loaded?1.63:0)
 assert.equal(digits.visible,loaded)
 assert.equal(zero.visible,!loaded)
 const display=panelData('QA',f,doc.pack,panel.userData.qaReading)
 assert.equal(display.value,loaded?'1,630 kg':'0,000 kg')
 assert.equal(display.fields[0][1],'QA / '+bottle.name.slice(-2))
 assert.equal(display.phase,s.phase)
 assert.equal(display.trend(t)>0,loaded)
 assert.ok(bottle.getWorldPosition(goal).distanceTo(new V(...s.bottle))<1e-6)
 for(const [i,o] of bottles.entries()){
  assert.equal(o.parent,samples)
  if(i!==id||u<43)assert.ok(o.position.distanceTo(rack[i])<1e-6)
 }
 if(loaded)assert.ok(bottle.position.distanceTo(rest[10])<1e-6)
 const hand=handPoint(actor,'right')
 if(lastHand)peakStep=Math.max(peakStep,lastHand.distanceTo(hand))
 lastHand=hand.clone()
 if(s.carrying){
  held++
  goal.z+=.283
  assert.ok(hand.distanceTo(goal)<1e-5,'grip drift at '+f)
 }
 for(const h of human){
  h.box.copy(h.m.geometry.boundingBox).applyMatrix4(h.m.matrixWorld)
  h.tree.refit()
 }
 let fingerGap=Infinity
 for(const {m,box,owner} of bench){
  box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)
  for(const h of human){
   if(!h.box.intersectsBox(box))continue
   tr.copy(h.m.matrixWorld).invert().multiply(m.matrixWorld)
   assert.ok(!h.tree.intersectsGeometry(m.geometry,tr),'body hit '+m.name+' at '+f)
   if(owner===bottle&&m.name==='Tapon'&&s.carrying){
    const hit={}
    h.tree.closestPointToGeometry(m.geometry,tr,hit,{},0,.01)
    if(hit.distance<fingerGap)fingerGap=hit.distance
   }
  }
 }
 if(s.carrying){
  assert.ok(fingerGap<.00035,'fingers to cap '+fingerGap+' at '+f)
  gap=Math.max(gap,fingerGap)
 }
 for(const {m,box,owner} of bench){
  if(owner!==bottle)continue
  inv.copy(m.matrixWorld).invert()
  for(const other of bench){
   if(other.owner===bottle||!box.intersectsBox(other.box))continue
   const o=other.m
   tr.multiplyMatrices(inv,o.matrixWorld)
   if(!m.geometry.boundsTree.intersectsGeometry(o.geometry,tr))continue
   const onCrate=o.parent.name==='SimReady_Caja_retornable'&&o.name==='Geo_wine'&&u<=43
   const onScale=o.parent.name==='Balanza_QA_07'&&loaded
   assert.ok(onCrate||onScale,'bottle hit '+o.name+' at '+f)
  }
 }
 if(f%12===0){
  walk.sync()
  for(const [name,x,y] of stops)assert.ok(walk.clear(x,y),name+' blocked at '+f)
  for(const target of [panel.localToWorld(new V(0,-.09,.05)),desk.localToWorld(rest[10].clone())]){
   ray.set(cameraPos,target.clone().sub(cameraPos).normalize())
   ray.far=target.distanceTo(cameraPos)
   assert.equal(ray.intersectObject(actor,true).length,0,'occluded scale at '+f)
  }
 }
}
assert.equal(held,592)
assert.ok(peakStep<.115,'jump '+peakStep)
// Timeline seeks, a manual pose and a hidden workstation must not leave
// samples in mid-air or a stale two-state reading on the inspection panel.
update(84)
const carried=status()
update(1151)
update(84)
assert.deepEqual(status(),carried)
actor.userData.operator.auto=false
update(84)
assert.equal(status().auto,false)
assert.equal(panel.userData.qaReading,undefined)
assert.ok(digits.visible&&!zero.visible)
for(const [i,o] of bottles.entries())assert.ok(o.position.equals(rest[i]))
actor.userData.operator.auto=true
update(84)
assert.deepEqual(status(),carried)
desk.visible=false
update(90)
assert.equal(status().auto,false)
desk.visible=true
update(90)
release()
assert.equal(samples.children.filter(o=>o.userData.qaSample).length,12)
console.log('Quality: 4 original samples, 1201 poses, '+held+' carries, max fingertip gap '+(gap*1000).toFixed(3)+' mm')
