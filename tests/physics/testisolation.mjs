import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createTrial,createRig,isolationSpec as spec} from '../../src/physics/soft/isolation.js'

const near=(actual,expected,tol=1e-8)=>assert.ok(Math.abs(actual-expected)<tol,actual+' ≠ '+expected)
const tau=2*Math.PI
const resonant={mass:80,rpm:600,stiffness:80*(tau*10)**2/4000,damping:10,unbalance:8000}

test('Four isolators · natural frequency, resonance and high-speed isolation',()=>{
 const trial=createTrial(resonant)
 const start=trial.read()
 near(start.naturalHz,10)
 near(start.displacement,0)
 near(start.velocity,0)
 near(start.transmissibility,100*Math.sqrt(26))
 let driving=0,transmitted=0
 for(let i=1;i<=360;i++){
  trial.step(1/120)
  const s=trial.read()
  if(i===3)near(s.drive,.008*(tau*10)**2)
  if(i>240){driving+=s.excitation**2;transmitted+=s.transmitted**2}
 }
 // At resonance, displacement lags the drive by 90 degrees. After 30
 // revolutions its amplitude is U/(2 zeta m) = 0.5 mm.
 near(trial.read().displacement,-.0005,1e-10)
 near(100*Math.sqrt(transmitted/driving),start.transmissibility,.001)
 const stiff=createTrial({...resonant,damping:40})
 stiff.step(3)
 near(stiff.read().travel,.125)
 assert.ok(stiff.read().peakTransmitted<trial.read().peakTransmitted)
 const fast=createTrial({...resonant,rpm:1500})
 fast.step(3)
 assert.ok(fast.read().transmissibility<25)
 near(createTrial({...resonant,rpm:600*Math.SQRT2}).read().transmissibility,100)
})

test('Force and energy balances hold across the slider range and independent timeline seeks',()=>{
 for(const config of [spec.defaults,
  {mass:40,stiffness:180,rpm:1500,damping:5,unbalance:10000},
  {mass:160,stiffness:20,rpm:180,damping:50,unbalance:10000},
  {mass:40,stiffness:20,rpm:420,damping:5,unbalance:10000}]){
  const t=createTrial(config)
  let prev=t.read()
  for(let i=1;i<=360;i++){
   t.step(1/120)
   const s=t.read()
   near(s.time,i/120)
   near(config.mass*s.accelerationZ+s.reaction,s.drive)
   near(s.work,s.energy+s.dissipated,2e-6)
   assert.ok(s.dissipated>=prev.dissipated)
   assert.ok(s.peakTransmitted>=prev.peakTransmitted&&s.peakTransmitted>=s.transmitted)
   assert.ok(s.peakTravel>=prev.peakTravel&&s.peakTravel>=s.travel)
   assert.ok(Object.values(s).every(Number.isFinite))
   for(const key of [...spec.curves,...spec.summary])assert.ok(s[key]>=0&&spec.metrics[key])
   prev=s
  }
  assert.equal(t.step(1),false)
  assert.deepEqual(t.read(),prev)
  const other=createTrial(config)
  other.step(.5);other.step(2.5)
  for(const key of Object.keys(prev))near(other.read()[key],prev[key],1e-7)
 }
 const balanced=createTrial({unbalance:0})
 balanced.step(3)
 for(const key of [...spec.curves,'peakTravel','peakTransmitted'])near(balanced.read()[key],0)
})

test('Rig · all four springs and piston rods follow displacement, with a fixed base and a phased rotor',()=>{
 const t=createTrial(resonant),rig=createRig({read:t.read},resonant)
 const {root}=rig,scene=new T.Scene()
 scene.add(root)
 const springs=root.getObjectsByProperty('name','Spring'),rods=root.getObjectsByProperty('name','Piston')
 const motor=root.getObjectByName('Motor'),rotor=root.getObjectByName('Rotor')
 assert.equal(springs.length,4);assert.equal(rods.length,4)
 assert.equal(new Set(springs.map(o=>o.geometry)).size,1)
 const g=springs[0].geometry,wire=g.attributes.position
 const bottom=g.boundingBox.min.z,top=g.boundingBox.max.z,oldRod=rods[0].scale.z
 const color=springs[0].material.color.getHex()
 const bounds=new T.Box3().setFromObject(root)
 near(bounds.min.z,-.135,1e-6)
 t.step(3);rig.render()
 const shift=20*t.read().displacement
 near(motor.position.z,shift)
 near(rotor.rotation.x,t.read().angle)
 near(g.boundingBox.min.z,bottom,1e-5)
 near(g.boundingBox.max.z,top+shift,1e-5)
 for(const rod of rods)near(rod.scale.z,oldRod+shift)
 assert.ok(wire.array.every(Number.isFinite))
 for(let i=0;i<wire.count;i++)near(new T.Vector3().fromBufferAttribute(g.attributes.normal,i).length(),1,1e-6)
 rig.setStrain(true)
 assert.notEqual(springs[0].material.color.getHex(),color)
 rig.setStrain(false)
 assert.equal(springs[0].material.color.getHex(),color)
 let disposed=0
 g.addEventListener('dispose',()=>disposed++)
 rig.dispose();rig.dispose()
 assert.equal(disposed,1);assert.equal(scene.children.length,0)
 const bare=createRig(t,{...resonant,bench:false})
 near(new T.Box3().setFromObject(bare.root).min.z,0,1e-6)
 bare.dispose()
})
