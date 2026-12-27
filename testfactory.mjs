import {readFileSync,writeFileSync} from 'node:fs'
import {Scene,Vector3,Matrix3,Matrix4,Quaternion} from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {buildPlant,factoryShadows} from './src/factory.js'
import {makeRobot} from './src/kinematics.js'
import {generate} from './src/write.js'
import assert from 'node:assert/strict'
const doc=buildPlant(readFileSync('src/plant.bin')),map=new Map()
let meshes=0,tris=0,animated=0,assets=0
doc.root.traverse(o=>{
 map.set(o.uuid,o)
 if(o.isMesh){meshes++;tris+=o.geometry.index.count/3
  for(const k of o.geometry.attributes.position.array)assert.ok(Number.isFinite(k))
 }
 if(o.userData.provenance)assets++
 if(o.userData.keys){animated++;assert.equal(o.userData.keys.at(-1).frame,doc.end)}
})
const objects=[...map.values()]
const panels=objects.filter(o=>o.parent?.name.startsWith('Resguardo_'))
assert.ok(panels.length>=16)
for(const o of panels){
 assert.equal(o.userData.body.mode,'fixed')
 assert.ok(o.userData.body.half[1]<.05)
}
const sources=new Set(objects.filter(o=>o.userData.provenance?.author==='NVIDIA').map(o=>o.userData.provenance.url))
assert.equal(sources.size,16)
const scene=new Scene(),layer=factoryShadows({scene,doc,root:doc.root,shade:'material'})
assert.ok(scene.children[0].isInstancedMesh&&scene.children[0].count>80)
assert.equal(scene.children[0].parent,scene)
layer.dispose()
assert.equal(scene.children.length,0)
const rig=makeRobot(doc,map)
assert.equal(rig.axes.length,30)
assert.equal(rig.ends.length,5)
for(const e of rig.ends){
 rig.choose(e);const start=rig.worldTip().clone(),edge=rig.chain(e)[0]
 rig.set(edge,15)
 assert.ok(rig.worldTip().distanceTo(start)>.04)
 rig.reset()
}
rig.stop()
// In transit each package top must stay attached to the downward facing vacuum pad.
for(const [prefix,start,X,Y] of [['R02_',60,10.036,1.57],['R03_',0,10.21,-1.58]]){
 const robot=objects.find(o=>o.name.startsWith(prefix)&&o.userData.articulation)
 const tcp=robot.getObjectByName('TCP')
 const packages=objects.filter(o=>o.name.startsWith('Paquete_'+prefix))
 for(let n=0;n<4;n++){
  const keys=packages[n].userData.keys
  const pickup=start+(n<3?n*160:1010)
  for(let f=pickup;f<=pickup+84;f+=2){
   robot.traverse(o=>{
    const k=o.userData.keys?.[f/2]
    if(k){o.position.fromArray(k.p);o.quaternion.fromArray(k.q)}
   })
   const point=new Vector3(...keys[f/2].p)
   assert.ok(tcp.getWorldPosition(new Vector3()).distanceTo(point)<.0001)
  }
  assert.ok(new Vector3(...keys[(pickup+84)/2].p).distanceTo(new Vector3(X,Y,.147+.321*((n%3)+1)))<.001)
 }
}
rig.stop()
assert.equal(doc.end,1200)
assert.equal(doc.logistics.camera,9)
assert.equal(doc.logistics.at(0).empty,10)
assert.equal(doc.logistics.at(464).full,2)
assert.equal(doc.logistics.at(1200).empty,8)
assert.equal(new Set(doc.logistics.at(0).pallets.map(p=>p.id)).size,12)
const key=(o,f)=>o.userData.keys[f/2]
const get=n=>doc.root.getObjectByName(n)
function obb(o,f,half,local=[0,0,0]){
 const {p,q}=key(o,f),r=new Quaternion().fromArray(q)
 return new OBB(new Vector3(...local).applyQuaternion(r).add(new Vector3(...p)),new Vector3(...half),
  new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(r)))
}
for(const [id,start,x,y] of [['R02',60,10.322,1.758],['R03',0,9.924,-1.768]]){
 const full=get('Carga_'+id),empty=get('Nuevo_'+id)
 const out=get('Carretilla_'+id+'_salida'),back=get('Carretilla_'+id+'_entrada')
 const door=get('Puerta_vertical_'+id)
 const cargo=objects.filter(o=>o.name.startsWith('Paquete_'+id+'_')).slice(0,3)
 const offsets=cargo.map(o=>new Vector3(...key(o,start+444).p).sub(new Vector3(...key(full,start+444).p)))
 for(let f=start+404;f<=start+1000;f+=2){
  const t=f-start
  for(const [i,o] of cargo.entries()){
   const load=key(full,f)
   const carried=offsets[i].clone().applyQuaternion(new Quaternion(...load.q)).add(new Vector3(...load.p))
   assert.ok(carried.distanceTo(new Vector3(...key(o,f).p))<.0001)
  }
  const shift=key(door,f).p[2]
  if(t>488&&t<950)assert.ok(shift>2.2)
  const trucks=[out,back].map(o=>obb(o,f,[.412,.943,.98],[0,0,.98]))
  const walls=[-1,1].map(side=>new OBB(new Vector3(x+side*2.68,key(door,f).p[1],1.975),new Vector3(.075,.12,1.975)))
  const decks=[obb(full,f,[.6,.4,.55],[0,0,.55]),obb(empty,f,[.4,.6,.07],[0,0,.07])]
  assert.ok(!decks[0].intersectsOBB(decks[1]))
  const shutter=new OBB(new Vector3(x,key(door,f).p[1],shift+.775),new Vector3(2.68,.04,.775))
  for(const payload of decks){
   assert.ok(!payload.intersectsOBB(shutter))
   for(const post of walls)assert.ok(!payload.intersectsOBB(post))
  }
  for(const vehicle of trucks){
   assert.ok(!vehicle.intersectsOBB(shutter))
   for(const post of walls)assert.ok(!vehicle.intersectsOBB(post),'Gate post '+id+' at '+t)
   assert.ok(!vehicle.intersectsOBB(new OBB(new Vector3(10.98,8.56,2.4),new Vector3(3.31,.805,2.4))))
  }
  assert.ok(!trucks[0].intersectsOBB(trucks[1]),'Vehicles overlap at '+t)
  assert.ok(!trucks[0].intersectsOBB(decks[1])&&!trucks[1].intersectsOBB(decks[0]))
  for(const [o,pallet,begin,end] of [[out,full,606,722],[back,empty,734,850]]){
   if(t<begin||t>end)continue
   const {p,q}=key(o,f)
   const z=key(o.getObjectByName('Horquillas'),f).p[2]-.019
   const centre=new Vector3(0,-.25,z).applyQuaternion(new Quaternion(...q)).add(new Vector3(...p))
   assert.ok(centre.distanceTo(new Vector3(...key(pallet,f).p))<.0001)
  }
 }
 const [X,Y]=key(full,doc.end).p
 assert.ok(X>x+2&&Math.abs(Y)>5)
 assert.deepEqual(key(empty,doc.end).p,[x,y,.005])
}
console.log('Pallet exchange · 4 trucks, 2 loads of 12, 2 replacements, 8 reserve pallets, gate clearance and restart OK')
const {simulate}=await import('./src/physics.js')
const cargo=[...map.values()].filter(o=>o.name.startsWith('Bulto_'))
const bases=cargo.map(o=>o.position.clone())
const mir=[...map.values()].find(o=>o.name==='MiR_100_03')
assert.equal(cargo.length,6)
const sim=await simulate(doc,map)
for(let i=1;i<=200;i++){
 const k=mir.userData.keys,f=i*24/60,n=k.findIndex(x=>x.frame>=f)
 const a=k[n-1],b=k[n]
 mir.position.x=a.p[0]+(b.p[0]-a.p[0])*(f-a.frame)/(b.frame-a.frame)
 sim.step(1/60)
 if(i===46)assert.ok(cargo.every((o,k)=>o.position.distanceTo(bases[k])<.055))
}
const shifts=cargo.map((o,k)=>+o.position.distanceTo(bases[k]).toFixed(3))
console.log('Height m',cargo.map(o=>o.position.z.toFixed(2)))
console.log('MiR 100',sim.stats,'displacements (m)',shifts)
assert.ok(cargo.slice(-2).every(o=>o.position.z<.45))
assert.ok(sim.stats.driven>0&&shifts.filter(x=>x>.18).length>=4)
mir.position.x=-1
sim.reset()
assert.ok(cargo.every((o,k)=>o.position.distanceTo(bases[k])<.001))
sim.stop()
console.log({meshes,tris,animated,assets,axes:rig.axes.length})
if(process.argv[2]){
 for(const o of objects){const k=o.userData.keys?.[0];if(k){o.position.fromArray(k.p);o.scale.fromArray(k.s);o.quaternion.fromArray(k.q)}}
 doc.root.updateMatrixWorld(true)
 doc.cables?.reset()
 const text=generate(doc)
 assert.ok(!text.includes('NaN'));writeFileSync(process.argv[2],text)
}
