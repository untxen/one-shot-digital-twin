import {readFileSync,writeFileSync} from 'node:fs'
import {Scene,Vector3} from 'three'
import {restartPick} from '../../src/factory/logistics/pallets.js'
import {verifyPallets} from './logistics/testpallets.mjs'
import {buildPlant,factoryShadows} from '../../src/factory/factory.js'
import {makeRobot} from '../../src/robots/kinematics.js'
import {generate} from '../../src/openusd/write.js'
import assert from 'node:assert/strict'
const doc=buildPlant(readFileSync('assets/plant/plant.bin')),map=new Map()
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
assert.equal(sources.size,24)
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
  const pickup=start+(n<3?n*160:restartPick)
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
verifyPallets(doc)
const {simulate}=await import('../../src/physics/physics.js')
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
 const text=generate(doc,false,true)
 assert.ok(!text.includes('NaN'));writeFileSync(process.argv[2],text)
}
