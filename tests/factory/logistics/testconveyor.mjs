import assert from 'node:assert/strict'
import {Group,Mesh,BoxGeometry,SphereGeometry} from 'three'
import {simulate} from '../../../src/physics/physics.js'
import {setConveyor,describeConveyor,tractionImpulse} from '../../../src/factory/logistics/conveyor.js'
import {readFileSync} from 'node:fs'
import {generate,packageUSD} from '../../../src/openusd/write.js'

const near=(x,want,tol=.005)=>assert.ok(Math.abs(x-want)<=tol,x+' ≈ '+want)
const box=(x,y,z)=>new Mesh(new BoxGeometry(x,y,z))
function rig({axis='Z',unit=1,angle=0,length=10,ball=false,rise=.42,direction='X',mass=2,friction=.5,kinematic=false}={}){
 const root=new Group(),frame=new Group()
 const doc={root,axis,unit,gravity:9.81/unit,ground:false}
 // Model in metres, then use an arbitrary rotated/scaled parent.
 root.scale.setScalar(1/unit)
 if(axis==='Y')root.rotation.x=-Math.PI/2
 frame.position.set(1,-2,.93);frame.rotation.z=angle
 root.add(frame)
 const belt=direction==='X'?box(length,1,.2):box(1,length,.2)
 belt.name='Transportador'
 belt.position.z=-.1
 if(kinematic)belt.userData.body={mode:'kinematic',shape:'box',mass:15,friction:.5,bounce:0}
 const load=ball?new Mesh(new SphereGeometry(.1)):box(.4,.25,.2)
 load.name='Carga'
 load.position.z=rise
 load.userData.body={mode:'dynamic',shape:ball?'ball':'box',mass,friction,bounce:0}
 frame.add(load,belt)
 setConveyor(doc,belt,{speed:.8,friction:.6,axis:direction})
 const run=async(playback=false)=>{
  const map=new Map()
  root.traverse(o=>map.set(o.uuid,o))
  const sim=await simulate(doc,map,null,{playback})
  const step=n=>{for(let i=0;i<n;i++)sim.step(1/60)}
  const status=()=>sim.conveyors()[0]
  return {sim,step,status}
 }
 return {doc,frame,belt,load,run}
}

for(const axis of ['Y','Z'])for(const unit of [1,.01,.001]){
 const {doc,belt,load,run}=rig({axis,unit,angle:.76})
 const {sim,step,status}=await run()
 try{
  step(10)
  assert.ok(load.position.z>.2)
  near(load.position.x,0)
  assert.equal(status().loads.length,0)
  step(42)
  const a=load.position.x
  assert.ok(a>.38&&a<.55)
  near(load.position.z,.1)
  near(load.position.y,0)
  assert.equal(status().loads[0].id,load.uuid)
  near(status().loads[0].speed,.8)
  near(status().loads[0].normalImpulse,2*9.81/120)
  step(30)
  near(load.position.x-a,.4)
  const b=load.position.x
  setConveyor(doc,belt,{speed:-.6})
  step(1)
  // Finite friction limits deceleration, it cannot reverse in one tick.
  assert.ok(load.position.x>b&&status().loads[0].speed>0)
  step(34)
  near(status().loads[0].speed,-.6)
  const c=load.position.x
  step(30);near(load.position.x-c,-.3)
  setConveyor(doc,belt,{enabled:false})
  step(30);near(status().actualSpeed,0)
  const d=load.position.x
  step(145);near(load.position.x,d)
  setConveyor(doc,belt,{enabled:true,speed:.7})
  step(30);assert.ok(load.position.x>d+.24)
  sim.reset()
  near(load.position.x,0);near(load.position.z,.42)
  assert.equal(status().loads.length,0)
 }finally{sim.stop()}
 near(load.position.x,0);near(load.position.z,.42)
}

// Falling off the end removes traction. Changing direction in midair must
// leave the free body moving forward under gravity.
{
 const {doc,belt,load,run}=rig({length:.8,rise:.1})
 const {sim,step,status}=await run()
 try{
  step(70)
  assert.equal(status().loads.length,0)
  const prev=load.position.clone()
  setConveyor(doc,belt,{speed:-5})
  step(12)
  assert.ok(load.position.x>prev.x+.05&&load.position.z<prev.z-.2)
 }finally{sim.stop()}
}
{
 // A sphere rolls at a different centre speed from a sliding carton.
 const {load,run}=rig({ball:true,rise:.1})
 const {sim,step,status}=await run()
 try{
  step(40)
  near(status().loads[0].speed,.8)
  assert.ok(load.position.x>.09&&load.position.x<.22)
  assert.ok(Math.abs(load.quaternion.y)>.2)
 }finally{sim.stop()}
}
for(const friction of [0,.5]){
 const {load,run}=rig({friction,mass:27,direction:'Y',rise:.1,angle:-.81})
 const {sim,step,status}=await run()
 try{
  step(35)
  near(load.position.x,0)
  if(!friction)near(load.position.y,0)
  else assert.ok(load.position.y>.36)
  near(status().loads[0].speed,friction ? .8 : 0)
 }finally{sim.stop()}
}
{
 // A side hit with no support impulse from the top face, followed by
 // a second box moving up into the underside of the same belt.
 const {doc,load,run}=rig({rise:-.1})
 doc.gravity=0
 load.position.y=.75;load.userData.body.velocity=[0,-1,0]
 const second=load.clone()
 second.position.set(1,0,-.55);second.userData.body.velocity=[0,0,1]
 load.parent.add(second)
 const {sim,step,status}=await run()
 try{
  for(let i=0;i<32;i++){step(1);assert.equal(status().loads.length,0)}
  assert.ok(sim.stats.contacts>=2)
  near(load.position.x,0);near(second.position.x,1)
 }finally{sim.stop()}
}
{
 // A real fixed obstacle stops a parcel although the belt keeps slipping.
 const {frame,load,run}=rig({rise:.1})
 const wall=box(.2,1,.6)
 wall.position.set(1,0,.3)
 wall.userData.body={mode:'fixed',shape:'box',mass:20,friction:.5,bounce:0}
 frame.add(wall)
 const {sim,step,status}=await run()
 try{
  step(140)
  near(load.position.x,.7,.02)
  assert.ok(status().loads[0].slip>.65)
 }finally{sim.stop()}
}
{
 const {doc,belt,load,run}=rig({rise:.1,kinematic:true})
 let calls=0,resets=0
 doc.conveyorDrive={
  advance(dt,active,playback){assert.ok(dt>0&&playback);if(active.has(belt.uuid))calls++},
  reset(){resets++}
 }
 belt.conveyorDrive=(s,playback)=>playback&&s>.25 ? .5 : 0
 const {sim,step,status}=await run(true)
 try{
  step(12);near(load.position.x,0)
  for(let i=0;i<40;i++){belt.position.x+=.1/60;step(1)}
  near(status().actualSpeed,.4)
  near(status().loads[0].speed,.4)
  assert.ok(load.position.x>.28&&calls>20)
  sim.reset();assert.equal(resets,1)
 }finally{sim.stop()}
 assert.equal(resets,2)
}
{
 const {doc,belt,load}=rig()
 const previous=describeConveyor(belt)
 assert.equal(describeConveyor(load),null)
 for(const p of [{speed:NaN},{speed:20.1},{enabled:4},{friction:2.1},{axis:'A'},{axis:'Z'}])
  assert.throws(()=>setConveyor(doc,belt,p))
 assert.deepEqual(describeConveyor(belt),previous)
 assert.throws(()=>setConveyor(doc,load,{}),/fija o cinemática/)
 assert.throws(()=>setConveyor(doc,new Group(),{}),/malla/)
 const group=new Group()
 group.userData.body={shape:'box',mode:'fixed',half:[.2,.1,2],offset:[.1,0,0]}
 group.rotation.x=Math.PI/2
 assert.equal(setConveyor(doc,group,{axis:'Z'}).axis,'Z')
 assert.deepEqual(group.userData.body.half,[.2,.1,2])
 assert.equal(tractionImpulse(-2,3,.1,1),-.1*3)
 assert.equal(tractionImpulse(1,0,.6,1),0)
 assert.equal(tractionImpulse(.1,10,.5,2),.2)
}
console.log('Cintas · contacto 120 Hz, rotación, Y/Z, m/cm/mm, inversión, frenado, caída, laterales, obstáculo, rodadura e indexado OK')

// Verify the actual A05 after deserializing. Losing the child stops or
// duplicating colliders on each visual mesh causes parcels to fall through.
if(process.argv.includes('--usd'))await import('../../openusd/node-usd.mjs')
const {readStage,nativeScene}=await import('../../../src/openusd/io.js')
const {conveyorDemo}=await import('../../../src/factory/logistics/conveyor-demo.js')
const bench=await conveyorDemo(readFileSync('assets/plant/plant.bin'))
const ascii=generate(bench)
assert.match(ascii,/custom double axis:conveyor:speed = 0\.86/)
assert.match(ascii,/custom double3 axis:collision:half/)
const packet=text=>({path:'Cinta.usda',files:{'Cinta.usda':new TextEncoder().encode(text)}})
async function replay(doc){
 const belt=doc.root.getObjectByName('Cinta_A05'),stop=doc.root.getObjectByName('Tope_salida')
 assert.deepEqual(belt.userData.conveyor,bench.selected.userData.conveyor)
 assert.deepEqual(belt.userData.conveyorDefault,belt.userData.conveyor)
 assert.deepEqual(stop.userData.body.half,[.039,.49,.143])
 const map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 assert.equal([...map.values()].filter(o=>o.userData.body).length,7)
 const sim=await simulate(doc,map)
 try{
  for(let i=0;i<480;i++)sim.step(1/60)
  near(doc.root.getObjectByName('Caja_apoyada').position.x,2.663,.008)
  near(doc.root.getObjectByName('Caja_en_caida').position.x,2.107,.008)
 }finally{sim.stop()}
 setConveyor(doc,belt,{speed:-.48,enabled:false})
 const edited=generate(doc)
 assert.match(edited,/custom double axis:conveyor:speed = -0\.48/)
 assert.match(edited,/custom bool axis:conveyor:enabled = false/)
}
const scene=packet(ascii)
await replay(await readStage(scene))
const bad=await readStage(packet(ascii.replace('axis:conveyor:speed = 0.86','axis:conveyor:speed = 35')))
assert.ok(bad.warnings.some(w=>w.includes('restaurar la cinta')))
assert.equal(bad.root.getObjectByName('Cinta_A05').userData.conveyor,undefined)
console.log('Transporte · lectura USDA, rechazo de velocidades inválidas, topes y edición de capa OK')
if(process.argv.includes('--usd')){
 const {processUSD}=await import('../../../src/openusd/usd-worker.js')
 const bin=await processUSD({...scene,op:'binary'})
 const path='Cinta.usdz',zip={path,files:{[path]:packageUSD('Cinta.usdc',bin,{})}}
 await replay(await readStage(zip))
 for(const p of [scene,zip])await replay(nativeScene(await processUSD(p),p))
 console.log('Transporte · OpenUSD WASM y lector compatible, USDA y USDC en USDZ, con rodillos y topes OK')
 process.exit(0)
}
