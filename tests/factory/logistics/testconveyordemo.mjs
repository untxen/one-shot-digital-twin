import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Box3,Group,Vector3} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {conveyorDemo} from '../../../src/factory/logistics/conveyor-demo.js'
import {setConveyor} from '../../../src/factory/logistics/conveyor.js'
import {simulate} from '../../../src/physics/physics.js'

const data=readFileSync('assets/plant/plant.bin')
const objects=doc=>{
 const map=new Map()
 doc.root.traverse(o=>{if(o!==doc.root)map.set(o.uuid,o)})
 return map
}
const near=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b)
const doc=await conveyorDemo(data),map=objects(doc)
const get=n=>doc.root.getObjectByName(n)
const belt=doc.selected,air=get('Caja_en_caida'),rest=get('Caja_apoyada')
const shafts=[...map.values()].filter(o=>/^Rodillo_\d+$/.test(o.name))
assert.equal(shafts.length,87)
assert.ok(belt.userData.provenance.url.endsWith('sm_warehouse_conveyorBelt_a05_01.usda'))
for(const o of map.values())assert.ok(!o.userData.keys,'Physical demo must not have motion keys')
for(const o of [air,rest]){
 assert.equal(o.userData.body.mode,'dynamic')
 assert.equal(o.userData.body.velocity,undefined)
 assert.equal(o.userData.shipping.length,1)
 const floor=new Box3().setFromObject(o,true).min.z
 near(floor-belt.position.z,o===air?.68:0,.0001)
}
const s=await simulate(doc,map)
// Rapier stores the 120 Hz step as float32. Advance exactly two substeps
// even on the first frame, before the accumulator has a residual.
const ticks=n=>{for(let i=0;i<n;i++)s.step(Math.fround(1/120)*2)}
const motor=()=>s.conveyors().find(o=>o.id===belt.uuid)
const initial=shafts.map(o=>o.quaternion.clone())
const start=air.position.clone()
ticks(1)
for(const [i,o] of shafts.entries()){
 const distance=initial[i].angleTo(o.quaternion)*-o.position.z
 near(distance,.86/60,1e-7)
}
ticks(18)
near(air.position.x,start.x,1e-5)
assert.ok(air.position.z<start.z-.4)
assert.ok(rest.position.x>-.5)
assert.deepEqual(motor().loads.map(v=>v.id),[rest.uuid])
ticks(41)
assert.equal(motor().loads.length,2)
for(const v of motor().loads)near(v.speed,.86,.006)
assert.ok(air.position.x>start.x+.45)
ticks(60)
const turning=air.position.x
setConveyor(doc,belt,{speed:-.86})
ticks(1)
assert.ok(air.position.x>turning,'Velocity changed sign instantaneously')
ticks(69)
for(const v of motor().loads)near(v.speed,-.86,.006)
assert.ok(air.position.x<turning-.69)
setConveyor(doc,belt,{enabled:false})
const phase=shafts[0].quaternion.clone()
ticks(30)
const stop=air.position.x
ticks(30)
near(stop,air.position.x)
near(phase.angleTo(shafts[0].quaternion),0)
s.reset()
near(air.position.distanceTo(start),0)
for(const [i,o] of shafts.entries())near(initial[i].angleTo(o.quaternion),0)
setConveyor(doc,belt,belt.userData.conveyorDefault)
ticks(480)
near(rest.position.x,2.663,.006)
near(rest.position.x-air.position.x,.556,.006)
// The first carton rests on the rollers across reset, so that pair need
// not emit another start-of-contact event. The two cartons now touch.
assert.deepEqual(new Set(s.stats.last),new Set([air.name,rest.name]))
assert.equal(motor().loads.length,2)
s.stop()
near(air.position.distanceTo(start),0)
for(const [i,o] of shafts.entries())near(initial[i].angleTo(o.quaternion),0)

// Probe each actual transfer bed with a separate, unkeyed load. Compare in
// the local frame so the two transverse feeds and the reversed PET inlet
// must move in their own directions, not an arbitrary global X direction.
const plant=buildPlant(data)
const names=['Entrada_Preformas','Entrada_Cartones','SimReady_A05_Entrada_lateral',
 'SimReady_A05_Encajonado','SimReady_A05_Flejado','SimReady_A05_Salida','Cinta_paquetes']
const probes=names.map(name=>{
 const bed=plant.root.getObjectByName(name),b=bed.userData.body
 assert.ok(bed.userData.conveyor.enabled&&b.mode==='fixed')
 const load=new Group()
 load.name='Prueba_'+name
 load.userData.body={mode:'dynamic',shape:'box',mass:1,friction:.57,bounce:0,half:[.058,.052,.045],offset:[0,0,0]}
 const p=new Vector3(...b.offset)
 p.x+=b.half[0]*(name.endsWith('lateral')?.54:name==='Cinta_paquetes'?-.84:-.37)
 p.z+=b.half[2]+.065
 load.position.copy(bed.localToWorld(p.clone()))
 plant.root.add(load)
 return {bed,load,p}
})
const production=await simulate(plant,objects(plant))
for(let i=0;i<13;i++)production.step(1/60)
for(const {bed,load,p} of probes){
 const travel=bed.worldToLocal(load.position.clone()).sub(p)
 assert.ok(travel.x>.05&&travel.x<.15,bed.name+' displacement '+travel.x)
 near(travel.y,0,.005)
 near(travel.z,-.02,.012)
}
production.stop()
console.log('SimReady A05 · 87 rollers, free fall, contact, reversal, brake, end stops and replay · 7 production beds OK')
