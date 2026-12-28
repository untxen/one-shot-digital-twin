import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Box3,Matrix4,PerspectiveCamera,Raycaster,Triangle,Vector3 as V} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {cncOperator} from '../../../src/factory/cnc/operator-cnc.js'
import {handPoint} from '../../../src/people/person.js'
import {applyAt} from '../../../src/scene/animation.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const shop=doc.cnc.root.parent,find=name=>shop.getObjectByName(name)
const part=find('Pieza_fresada_1'),keys=JSON.stringify(part.userData.keys)
const hidden=['Cubierta_salida_CNC','Pieza_fresada_2','Pieza_fresada_3'].map(find)
const {actor,update,status,camera,frame,release}=await cncOperator(doc)
const station=find('Puesto_salida_CNC'),rotor=find('Disco_de_transferencia')
const cart=find('Carro_de_expedicion_CNC'),tray=find('Bandeja_de_aluminio')
const moving=[]
shop.traverse(o=>{if(o.userData.keys)moving.push(o)})
const seek=f=>{
 for(const o of moving)applyAt(o,f)
 update(f)
 shop.updateMatrixWorld(true)
}
const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-5,JSON.stringify({a,b}))
const pos=o=>o.getWorldPosition(new V())
const left=()=>handPoint(actor,'left')
const right=()=>handPoint(actor,'right')
assert.equal(actor.userData.person.sex,'male')
assert.deepEqual(actor.userData.operator,{role:'cnc',auto:true})
assert.ok(hidden.every(o=>!o.visible))
assert.equal(actor.parent,shop)

// Test both the IK targets and the visible finger pads against the billet's
// local side planes. A landmark alone would miss a hand inside the aluminium.
const p=new V(),local=new Matrix4(),relative=new Matrix4()
let maxGap=0
function contact(){
 near(left(),part.localToWorld(new V(.149,0,0)))
 near(right(),part.localToWorld(new V(-.149,0,0)))
 local.copy(part.matrixWorld).invert()
 let a=Infinity,b=Infinity
 for(const mesh of actor.children){
  relative.multiplyMatrices(local,mesh.matrixWorld)
  const q=mesh.geometry.attributes.position
  for(let i=0;i<q.count;i++){
   p.fromBufferAttribute(q,i).applyMatrix4(relative)
   if(Math.abs(p.y)>.08||Math.abs(p.z)>.028)continue
   if(p.x>0)a=Math.min(a,p.x-.15)
   else b=Math.min(b,-p.x-.15)
  }
 }
 assert.ok(Math.min(a,b)>=0,'Un dedo penetra en el aluminio')
 maxGap=Math.max(maxGap,a,b)
 assert.ok(maxGap<.0005,'La mano se separa de la pieza')
}

doc.root.updateMatrixWorld(true)
seek(0)
const ext=new Box3().setFromObject(station,true),box=new Box3()
const start=[left(),right(),pos(actor)],previous=pos(part),last=pos(actor)
let carried=0,maxSpeed=0
for(let f=0;f<=1200;f++){
 seek(f)
 const state=status()
 assert.equal(state.frame,f)
 assert.equal(part,find('Pieza_fresada_1'))
 assert.ok(state.auto&&station.visible)
 assert.ok(Math.abs(box.setFromObject(actor,true).min.z-.002)<1e-5,'Apoyo del pie en '+f)
 ext.union(box)
 assert.ok(last.distanceTo(pos(actor))*doc.fps<1.1,'Salto al caminar en '+f)
 last.copy(pos(actor))
 if(f===818)near(pos(part),new V(-6.472,4.49,.968))
 if(f>818){
  maxSpeed=Math.max(maxSpeed,previous.distanceTo(pos(part))*doc.fps)
  near(part.scale,new V(1,1,1))
 }
 previous.copy(pos(part))
 if(f>=893&&f<=937)near(pos(part),pos(rotor).add(new V(0,0,.028)))
 if(f>=937&&f<=1069){contact();carried++}
 assert.equal(state.carrying,f>=937&&f<1069)
 if(f>=1069){
  assert.ok(state.delivered)
  near(pos(part),pos(tray).add(new V(0,0,.028)))
  near(pos(part).setZ(0),pos(cart))
 }
}
assert.equal(carried,133)
assert.ok(maxSpeed<.8)
near(start[0],left());near(start[1],right());near(start[2],pos(actor))
assert.ok(pos(part).z+.028<box.setFromObject(find('Tapa_anterior')).min.z)

// Bound the whole swept motion and both handoff devices against the actual
// workshop triangles. Ignore the floor joints and the billet being handled.
ext.min.z=.003
const tri=new Triangle(),visible=[]
doc.root.traverseVisible(o=>{
 if(!o.isMesh)return
 visible.push(o)
 if(o.parent===actor||o.parent===part||station.getObjectById(o.id)||!box.setFromObject(o).intersectsBox(ext))return
 const {index,attributes:{position}}=o.geometry
 const load=(q,i)=>q.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld)
 for(let i=0;i<(index?.count||position.count);i+=3){
  load(tri.a,i);load(tri.b,i+1);load(tri.c,i+2)
  assert.ok(!ext.intersectsTriangle(tri),o.parent.name+' invade el puesto CNC')
 }
})

// The saved view must show the operator from helmet to soles, and provide
// unobstructed rays to both the person and the machined part.
seek(frame)
const eye=new V(...camera.position),cam=new PerspectiveCamera(33,4/3,.01,1000)
cam.up.set(0,0,1);cam.position.copy(eye);cam.lookAt(...camera.target);cam.updateMatrixWorld(true)
for(const obj of [station,actor,part])obj.traverseVisible(o=>{
 if(!o.isMesh)return
 const q=o.geometry.attributes.position
 for(let i=0;i<q.count;i++){
  p.fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld).project(cam)
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
 }
})
for(const [obj,target] of [[actor,pos(actor).add(new V(0,0,1.52))],[part,pos(part)]]){
 const ray=new Raycaster(eye,target.sub(eye).normalize())
 assert.equal(ray.intersectObjects(visible,false)[0]?.object.parent.name,obj.name)
}

// Manual mode restores the original CNC animation even halfway through a
// transfer. Resuming at the same frame or reversing time is deterministic.
const held=pos(part)
release()
assert.ok(!station.visible&&!status().auto&&hidden.every(o=>o.visible))
const restored=part.position.clone()
applyAt(part,frame)
near(restored,part.position)
assert.ok(restored.distanceTo(held)>1)
assert.equal(JSON.stringify(part.userData.keys),keys)
seek(frame);near(held,pos(part));contact()
seek(0);assert.ok(part.scale.x<.001)
seek(1087);seek(frame);near(held,pos(part));contact()
console.log('CNC · 1201 poses, '+carried+' bimanual samples, max finger gap '+(1000*maxGap).toFixed(3)+' mm, max transfer '+maxSpeed.toFixed(2)+' m/s')
