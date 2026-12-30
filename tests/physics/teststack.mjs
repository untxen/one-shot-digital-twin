import assert from 'node:assert/strict'
import {Box3,Group,Vector3} from 'three'
import {carton,stackSpec} from '../../src/physics/soft/stack-spec.js'
import {createTrial,createRig} from '../../src/physics/soft/stack.js'

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<=tol,x+' differs from '+y)
const {height:H}=carton
function run(config){
 const trial=createTrial(config)
 trial.step(3)
 return trial
}

// Each release adds its weight to the stack. The first carton retains
// plastic folds, yet springs back from the transient peak as motion subsides.
const trial=createTrial()
assert.equal(trial.active,2)
near(trial.layers[1].base-trial.layers[0].top,stackSpec.defaults.height)
const first=trial.layers[1].base
let prev=trial.read()
const count=new Set()
for(let i=1;i<=360;i++){
 trial.step(1/120)
 const s=trial.read()
 count.add(trial.active)
 near(s.time,i/120)
 for(const name of Object.keys(stackSpec.metrics))assert.ok(Number.isFinite(s[name]))
 assert.ok(s.force>=0&&s.peakForce>=prev.peakForce&&s.peakForce>=s.force)
 assert.ok(s.compression>=0&&s.peakCompression>=s.compression&&s.peakCompression>=prev.peakCompression)
 assert.ok(s.permanent>=prev.permanent)
 if(i===12){
  near(trial.layers[1].base,first-.5*9.81*s.time**2,.0002)
  near(s.force,stackSpec.defaults.mass*9.81)
 }
 prev=s
}
assert.deepEqual([...count],[2,3,4])
const end=trial.read()
near(end.force,4*10*9.81,6)
near(end.settlement,(4*H-trial.layers[3].top)*1000)
assert.ok(end.peakCompression>end.compression+1&&end.compression>end.permanent&&end.permanent>5)
assert.ok(trial.layers.every((b,i)=>!i||trial.layers[i-1].plastic>b.plastic))
assert.deepEqual(run({}).read(),end)
const replay=createTrial()
for(let i=0;i<90;i++)replay.step(1/30)
assert.deepEqual(replay.layers,trial.layers)
trial.step(10)
assert.deepEqual(trial.read(),end)

// Integrated normal reaction balances weight plus final momentum including
// impact. Internal wall and contact forces cancel in the full assembly.
const pair=createTrial({count:2,mass:6})
let impulse=0
for(let i=0;i<360;i++){
 pair.step(1/120)
 impulse+=pair.read().force/120
}
near(impulse,2*6*9.81*3+3*pair.layers.reduce((p,b)=>p+b.vBase+b.vTop,0))
assert.equal(run({mass:2,count:2,height:.02,stiffness:1}).read().permanent,0)
assert.ok(run({count:6}).read().permanent>end.permanent)
assert.ok(run({stiffness:1}).read().peakCompression<end.peakCompression)
assert.ok(run({damping:0}).read().peakCompression>run({damping:1}).read().peakCompression)
assert.ok(run({height:.28}).read().peakCompression>run({height:.02}).read().peakCompression)
assert.equal(createTrial({count:40}).layers.length,6)
assert.throws(()=>createTrial({mass:NaN}),RangeError)

for(const n of [2,4,6])for(const mass of [2,24])for(const height of [.02,.28])
 for(const stiffness of [0,1])for(const damping of [0,1]){
  const sim=createTrial({count:n,mass,height,stiffness,damping})
  for(let f=0;f<360;f++){
   sim.step(1/120)
   let top=0
   for(let i=0;i<sim.active;i++){
    const b=sim.layers[i]
    assert.ok(b.base>=top-1e-9&&b.top-b.base>.4*H&&b.top-b.base<1.1*H)
    top=b.top
   }
  }
  assert.equal(sim.active,n)
  assert.ok(Object.values(sim.read()).every(Number.isFinite))
 }

function winding(geo){
 const v=geo.attributes.position,faces=geo.index.array
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),center=geo.boundingBox.getCenter(new Vector3())
 for(let i=0;i<faces.length;i+=3){
  a.fromBufferAttribute(v,faces[i])
  b.fromBufferAttribute(v,faces[i+1]).sub(a)
  c.fromBufferAttribute(v,faces[i+2]).sub(a)
  assert.ok(b.cross(c).dot(a.sub(center))>0,'Inverted or collapsed carton triangle')
 }
}
const display={trial:createTrial()},rig=createRig(display,{bench:true})
const parent=new Group()
parent.add(rig.root)
const visible=()=>rig.root.children.filter(o=>o.visible&&o.name.startsWith('Carton_'))
assert.equal(visible().length,2)
const deck=new Box3().setFromObject(rig.root.getObjectByName('Pine slats'))
near(deck.min.z,-.135);near(deck.max.z,0)
assert.ok(deck.max.x>carton.width/2&&deck.max.y>carton.depth/2)
const box=visible()[0],rest=box.geometry.attributes.position.array.slice()
assert.ok(box.material.map.isDataTexture)
display.trial=trial
rig.render()
assert.equal(visible().length,4)
for(const [i,body] of visible().entries()){
 const b=trial.layers[i],geo=body.geometry
 near(body.position.z,b.base)
 near(geo.boundingBox.max.z,b.top-b.base)
 assert.ok(geo.attributes.normal.array.every(Number.isFinite))
 assert.ok(geo.attributes.uv.array.every(v=>v>=0&&v<=1))
 winding(geo)
}
assert.ok(box.geometry.boundingBox.max.x>carton.width/2+.015)
assert.ok(box.geometry.boundingBox.max.y>carton.depth/2+.015)
rig.setStrain(true)
assert.equal(box.material.map,null)
assert.ok(box.geometry.attributes.color.array.every(Number.isFinite))
assert.equal(rig.root.children.filter(o=>o.visible&&o.material.wireframe).length,4)
rig.setStrain(false)
display.trial=createTrial()
rig.render()
assert.deepEqual(box.geometry.attributes.position.array,rest)
assert.equal(visible().length,2)
rig.dispose();rig.dispose()
assert.equal(parent.children.length,0)
assert.equal(rig.root.children.length,0)
const plain=createRig({trial:run({count:6,mass:24,height:.28,stiffness:0})},{bench:false})
assert.equal(plain.root.getObjectByName('Pine slats'),undefined)
winding(plain.root.getObjectByName('Carton_1').geometry)
plain.dispose()
console.log('Stack · cumulative load, impulse, permanent folds, recovery, contact, carton mesh and replay passed')
