import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BoxGeometry,Mesh} from 'three'
import {simulate} from '../../../src/physics/physics.js'
import {buildPlant} from '../../../src/factory/factory.js'
import {applyAt} from '../../../src/scene/animation.js'
import {setConveyor} from '../../../src/factory/logistics/conveyor.js'
import {lineStatus} from '../../../src/factory/bottling/bottling.js'
import {isaacBelt} from '../../../src/openusd/isaac-belts.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const {root,line}=doc,rail=root.getObjectByName('Cinta_envases_indexada')
const shaft=rail.getObjectByName('Eje_motriz_PET')
const group=root.getObjectByName('Envases_en_transito')
const PET=group.children[15].children[1]
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,'Expected '+y+', got '+x)
const set=p=>setConveyor(doc,rail,p)
// The Isaac profile must not step the live controller or replace the fixed
// boxes used by Rapier. Integrate the serialized PET velocity over 16 stops.
{
 const before=line.status(),belts=[]
 root.traverse(o=>{if(o.userData.conveyor)belts.push(o)})
 assert.equal(belts.length,8)
 for(const o of belts){
  const b=o.userData.body,apis=[],attrs=[]
  const result=isaacBelt(o,b,doc,apis,attrs)
  assert.equal(result.mode,'kinematic')
  assert.equal(b.mode,'fixed')
  assert.equal(result.friction,o.userData.conveyor.friction)
  assert.deepEqual(apis,['PhysxSurfaceVelocityAPI'])
  assert.ok(attrs.includes('bool physxSurfaceVelocity:surfaceVelocityLocalSpace = true'))
  assert.equal(attrs.some(s=>s.includes('.timeSamples')),o===rail)
  if(o!==rail)continue
  const samples=Array.from(attrs.at(-1).matchAll(/([\d.]+): \(([\d.e+-]+), 0, 0\)/g),m=>[+m[1],+m[2]])
  assert.equal(samples.length,3730)
  let distance=0
  for(let i=1;i<samples.length;i++){
   const [t,v]=samples[i],[t0,v0]=samples[i-1]
   assert.ok(t>t0&&v>=0&&v<=line.defaults.speed+1e-7)
   if(t%75<=45||t%75>=74)assert.equal(v,0)
   distance+=(t-t0)*(v+v0)/2/doc.fps
  }
  near(distance,16*.984,.0004)
 }
 assert.deepEqual(line.status(),before)
 const c={axis:'Y',enabled:true,speed:-.64,friction:.5}
 const b=rail.userData.body,fake={userData:{conveyor:c}},out=[]
 isaacBelt(fake,b,{unit:.01},[],out)
 assert.ok(out.includes('vector3f physxSurfaceVelocity:surfaceVelocity = (0, -64, 0)'))
 c.enabled=false
 const off=[]
 isaacBelt(fake,b,doc,[],off)
 assert.ok(off.includes('bool physxSurfaceVelocity:surfaceVelocityEnabled = false'))
 assert.ok(off.includes('vector3f physxSurfaceVelocity:surfaceVelocity = (0, 0, 0)'))
}
let frame=0
function seek(f){
 for(const tray of group.children)applyAt(tray,f)
 applyAt(shaft,f)
 line.step(frame=f)
 return line.status()
}
const step=(dt,g=9.81)=>seek(line.advance(frame,dt,doc.fps,g))
function run(count,dt){
 let slip=0
 for(let i=0;i<count;i++){
  const state=step(dt)
  slip=Math.max(slip,Math.abs(state.slip))
  assert.ok(Math.abs(state.tractionN)<=state.loadKg*9.81*rail.userData.conveyor.friction+1e-7)
 }
 return slip
}

// Verify synchronized stops at every dose and handover in a complete pass.
// The irregular display cadence differs from the contact integration step.
assert.deepEqual(rail.userData.conveyorDefault,line.defaults)
const standby=seek(0).loadKg
let time=0,count=0,stops=0,previous=-1
while(time<50){
 const dt=Math.min(50-time,[.45/60,1/144,1/29,.45/90][count++%4])
 const s=step(dt),t=lineStatus(frame)
 time+=dt
 near(frame,time*24,1e-4)
 assert.equal(s.contacts,48)
 assert.equal(s.blocked,false)
 near(s.speed,t.speed,1e-5)
 near(rail.conveyorDrive(0,true)*line.defaults.speed,s.beltSpeed)
 if(t.jet>0){
  near(s.speed,0)
  if(previous!==t.cycle){stops++;previous=t.cycle}
 }
}
assert.equal(stops,16)
assert.ok(seek(44).loadKg>standby+4)
assert.ok(shaft.userData.keys.length>200)
seek(45)
const resting=shaft.quaternion.clone()
run(20,1/60)
assert.ok(resting.angleTo(shaft.quaternion)>.5)
const nominal=line.status().distance
set({speed:0})
const coast=step(1/120)
assert.ok(coast.speed>0&&coast.beltSpeed===0&&coast.distance>nominal)
run(45,1/120)
assert.ok(line.status().blocked)
near(line.status().speed,0)
set(line.defaults)

// The same physical time gives a smaller displacement under slip. Position
// feedback keeps the cycle before the next dose until the row is indexed.
set({friction:.09})
seek(45)
assert.ok(run(20,1/60)>.2)
assert.ok(line.status().distance<nominal*.4)
assert.ok(line.status().slipDistance>.02)
run(55,1/60)
assert.ok(frame<74)
assert.equal(line.at(frame).jet,0)
run(100,1/60)
assert.ok(frame>75)
set({...line.defaults,speed:line.defaults.speed/2})
seek(45);run(60,1/60)
near(frame,57)
set({speed:-line.defaults.speed/2})
const from=line.status().distance
run(30,1/60)
assert.ok(line.status().distance<from)
run(120,1/60)
near(frame,45)
assert.match(line.status().reason,/retorno/)

// The sensor reacts to actual support, including edited/deleted items.
set(line.defaults);seek(45)
PET.position.z=.04
seek(frame)
assert.equal(step(.04).contacts,47)
assert.match(line.status().reason,/apoyo/)
near(frame,45)
PET.position.z=0
rail.position.z-=.01
seek(frame);assert.equal(step(.04).contacts,0)
near(frame,45)
rail.position.z+=.01
for(const p of [{friction:0},{speed:0},{enabled:false},{axis:'Y'}]){
 set({...line.defaults,...p});seek(45)
 const stalled=step(.04)
 assert.ok(stalled.blocked&&stalled.reason)
 near(frame,45)
 near(stalled.tractionN,0)
}
set(line.defaults)
assert.match(step(.01,0).reason,/gravedad/)
near(frame,45)
step(.04)
assert.ok(frame>45)
near(rail.conveyorDrive(0,false),1)

// A loose block dropped between two PETs on the actual indexed belt.
// With no animation track of its own it should wait through the fill,
// travel the same stroke as the guided bottles and brake at the next stop.
const probe=new Mesh(new BoxGeometry(.1,.085,.028))
const start=-5.576
probe.position.set(start,0,1.35)
probe.userData.body={mode:'dynamic',shape:'box',mass:.16,friction:.67,bounce:.005}
root.add(probe)
const sim=await simulate(doc,new Map([[rail.uuid,rail],[probe.uuid,probe]]),null,{playback:true})
try{
 seek(20)
 for(let i=0;i<180;i++){
  step(1/60)
  sim.step(1/60)
  const [drive]=sim.conveyors()
  near(drive.actualSpeed,line.status().beltSpeed)
  if(i===0)assert.equal(drive.loads.length,0)
  if(i===60){
   assert.equal(drive.loads[0].id,probe.uuid)
   near(probe.position.z,1.034,.001)
   near(probe.position.x,start,.001)
  }
 }
 near(probe.position.x-start,.984,.002)
 near(line.status().speed,0)
}finally{sim.stop()}
console.log('PET · 48 apoyos, 16 paradas, deslizamiento, retorno limitado y caída libre Rapier sobre la cinta OK')
