import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {buildPlant} from './src/factory.js'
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
const rig=makeRobot(doc,map)
assert.equal(rig.axes.length,24)
assert.equal(rig.ends.length,4)
for(const e of rig.ends){
 rig.choose(e);const start=rig.worldTip().clone(),edge=rig.chain(e)[0]
 rig.set(edge,15)
 assert.ok(rig.worldTip().distanceTo(start)>.12)
 rig.reset()
}
rig.stop()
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
 const text=generate(doc)
 assert.ok(!text.includes('NaN'));writeFileSync(process.argv[2],text)
}
