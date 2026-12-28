import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Box3,Triangle,Vector3 as V} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {makeRobot} from '../../../src/robots/kinematics.js'
import {applyAt} from '../../../src/scene/animation.js'
import {cncStatus} from '../../../src/factory/cnc/cnc.js'

// Exercise the real packaged meshes, joint frames and player interpolation.
const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const root=doc.root.getObjectByName('Cobot_Addverb_Syncro10')
assert.equal(root.userData.provenance.name,'Addverb Syncro10')
const shop=root.parent,find=name=>shop.getObjectByName(name)
const map=new Map(),moving=[]
root.traverse(o=>map.set(o.uuid,o))
shop.traverse(o=>{if(o.userData.keys)moving.push(o)})
const rig=makeRobot({root,unit:1},map)
assert.equal(rig.axes.length,6)
assert.equal(rig.end.b.name,'L6')
const tcp=root.getObjectByName('TCP')
const seat=find('Aluminio_300x160x56'),finished=find('Pieza_fresada_1'),blank=find('Bloque_Al_1')
const out=[1,2,3].map(i=>find('Pieza_fresada_'+i))
const stock=[1,2,3,4].map(i=>find('Bloque_Al_'+i))
const stops=['Puerta_izquierda','Puerta_derecha','Pupitre_operador','Jamba_izquierda','Jamba_derecha','Mordaza_anterior','Mordaza_posterior'].map(find)
const fingers=['Garra_A','Garra_B'].map(find)
const pos=o=>o.getWorldPosition(new V())
const top=o=>pos(o).add(new V(0,0,.028))
const near=(a,b)=>assert.ok(a.distanceTo(b)<.00001,JSON.stringify({a,b}))
function seek(f){
 for(const o of moving)applyAt(o,f)
 shop.updateMatrixWorld(true)
}
// A rotating link's world bounding box includes empty corners. Check
// actual triangles against each machine envelope before reporting contact.
function touches(link,stop){
 let hit=false
 const t=new Triangle()
 link.traverse(o=>{
  if(hit||!o.isMesh)return
  const {index,attributes:{position}}=o.geometry
  for(let i=0;i<index.count;i+=3){
   t.a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(o.matrixWorld)
   t.b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(o.matrixWorld)
   t.c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(o.matrixWorld)
   if(stop.intersectsTriangle(t)){hit=true;break}
  }
 })
 return hit
}
let previous,maxSpeed=0,maxError=0
for(let f=0;f<=doc.end;f++){
 seek(f)
 const point=pos(tcp)
 if(previous)maxSpeed=Math.max(maxSpeed,previous.distanceTo(point)*doc.fps)
 previous=point
 assert.ok(tcp.getWorldDirection(new V()).distanceTo(new V(0,0,-1))<.00001)
 if(f<=590||f>=1080)near(point,new V(-6.66,4.52,1.31))
 if(point.y>5.16)assert.equal(cncStatus(f).door,'Abierta')
 const onChuck=f<675||f>=1005
 assert.equal(seat.scale.x===1,onChuck)
 assert.equal(finished.scale.x===1,f>=675)
 assert.equal(blank.scale.x===1,f<1005)
 assert.equal([blank,finished,seat].filter(o=>o.scale.x===1).length,2)
 if(f>=675&&f<=779||f>=874&&f<1005){
  const piece=f<874?finished:blank
  const error=point.distanceTo(top(piece))
  maxError=Math.max(maxError,error)
  assert.ok(error<.00001,'Detached stock at '+f)
  for(const finger of fingers)assert.ok(Math.abs(Math.abs(finger.position.y)-.086)<1e-6)
 }
 if(f===674||f===675||f===1004||f===1005){
  near(point,top(seat))
  near(point,new V(-6.5,5.64,1.128))
  assert.equal(cncStatus(f).clamp,'Abierta')
 }
 if(f===779)near(pos(finished),new V(-6.472,4.49,.968))
 if(f===874)near(pos(blank),new V(-6.472,4.035,.968))
 // Joint anchors must remain coincident even during the two long sweeps.
 if(f>=590&&f<=1080){
  for(const {a,b,j} of rig.axes){
   near(a.localToWorld(new V(...j.pos0)),b.localToWorld(new V(...j.pos1)))
  }
  const limits=stops.map(o=>new Box3().setFromObject(o))
  for(const {b} of rig.axes){
   const box=new Box3().setFromObject(b,true)
   for(const [i,stop] of limits.entries()){
    if(stop.intersectsBox(box))assert.ok(!touches(b,stop),b.name+' touches '+stops[i].name+' at '+f)
   }
  }
 }
}
assert.ok(maxSpeed<1)
for(const [i,o] of out.entries())near(pos(o),new V(-6.472+(i+1)*.37,4.49,.968))
for(const [i,o] of stock.slice(1).entries())near(pos(o),new V(-6.472+i*.37,4.035,.968))
// Fractional playback must not show a second full-sized workpiece at handoff.
for(const f of [674.98,675.02,1004.98,1005.02]){
 seek(f)
 const obj=f<900?finished:blank
 assert.equal([obj,seat].filter(o=>o.scale.x===1).length,1)
 near(pos(obj),pos(seat))
}
console.log('Syncro10 CNC verified',{frames:doc.end,axes:rig.axes.length,maxSpeed,maxError})
