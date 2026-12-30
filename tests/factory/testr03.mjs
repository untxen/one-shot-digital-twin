import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,Vector3} from 'three'
import {buildPlant} from '../../src/factory/factory.js'
import {makeRobot} from '../../src/robots/kinematics.js'
import {applyAt} from '../../src/scene/animation.js'
import {createR03Rig} from '../../src/physical/r03-rig.js'

// No GPU or network required. Only the RGB readback and upstream model
// response are fixtures. Depth, axes, collision model and TCP use plant.bin.
const doc=buildPlant(readFileSync('assets/plant/plant.bin')),view={scene:new Scene(),invalidate(){}}
view.scene.add(doc.root)
const find=name=>doc.root.getObjectByName(name)
const robot=find('R03_Descarga_FANUC_M710iC_50E'),carton=find('Paquete_R03_Descarga_1')
const power=find('Cinta_paquetes').userData.conveyor
const sensorFactory=()=>camera=>{
 assert.ok(camera.isPerspectiveCamera)
 assert.ok(camera.getWorldDirection(new Vector3()).z<-.97)
 return {toDataURL:()=>'image'}
}
const open=yawDeg=>createR03Rig({doc,view,sensorFactory,yawDeg})
const detection={found:true,bbox:[.15,.18,.84,.83],center:[.5,.5]}
const close=(actual,expected,tol=.002)=>assert.ok(Math.abs(actual-expected)<tol,actual+' != '+expected)
const near=(actual,expected,tol)=>actual.forEach((v,i)=>close(v,expected[i],tol))
const origin=carton.position.clone()
const children=view.scene.children.slice()
const map=new Map()
robot.traverse(o=>map.set(o.uuid,o))
const tracks=[...map.values()].filter(o=>o.userData.keys?.length)
const keys=tracks.map(o=>o.userData.keys)
const poses=()=>tracks.map(o=>[...o.position.toArray(),...o.quaternion.toArray()])
const initial=poses()

// Derive a deterministic test-only response from the original factory clip.
// The application must never use these samples as an alternative to cuRobo.
const steps=[]
function sample(frame,phase){
 for(const o of tracks)applyAt(o,frame)
 robot.updateWorldMatrix(true,true)
 const body=makeRobot({root:robot,unit:1},map)
 const q=body.axes.map(e=>e.value)
 steps.push({q,t:steps.length/12,phase,tcp:robot.worldToLocal(body.worldTip()).toArray()})
}
for(let f=28;f>=0;f-=2)sample(f,f>16?'approach':'pick')
const pickIndex=steps.length-1
for(let f=2;f<=84;f+=2)sample(f,f<=28?'lift':f<=62?'transfer':'place')
const placeIndex=steps.length-1
for(let f=86;f<=122;f+=2)sample(f,'retreat')
for(const o of tracks)applyAt(o,0)
const plan={provider:'cuRobo',steps,pickIndex,placeIndex}

for(const bad of [NaN,Infinity,-20.01,20.01,'18'])assert.throws(()=>open(bad))
for(const yaw of [-20,-18,18,20]){
 const previous=carton.quaternion.clone()
 const rig=open(yaw)
 close(carton.rotation.z*180/Math.PI,yaw)
 rig.capture()
 const request=rig.request(rig.locate(detection))
 close(request.yaw,yaw,.25)
 near(request.pick,[1.62,.16,1.103])
 close(request.placeYaw,0)
 assert.throws(()=>rig.preview(plan),'An unrotated grasp is invalid for a rotated carton')
 rig.dispose()
 assert.ok(carton.quaternion.equals(previous))
}

for(const yaw of [0,18,42,-72]){
 carton.rotation.z=yaw*Math.PI/180
 carton.position.x=origin.x+.016
 const rig=open()
 assert.equal(rig.robot,robot)
 assert.equal(rig.carton,carton)
 assert.equal(power.enabled,false)
 assert.throws(open)
 assert.throws(()=>rig.locate(detection))
 assert.equal(rig.capture().image,'image')
 assert.throws(()=>rig.locate({found:false}))
 assert.throws(()=>rig.locate({...detection,center:[.2,.2],bbox:[.1,.1,.3,.3]}))
 const target=rig.locate(detection)
 near(target.pick,[1.62,.144,1.103])
 close(target.yaw,yaw,.25)
 carton.position.x+=.005
 assert.throws(()=>rig.request(target))
 rig.dispose()
 assert.equal(power.enabled,true)
 assert.deepEqual(view.scene.children,children)
}
carton.rotation.z=0;carton.position.copy(origin)
const rig=open()
rig.capture()
const target=rig.locate(detection)
assert.throws(()=>rig.request({...target,yaw:25}))
const payload=rig.request(target)
near(payload.q,[0,25.67567,59.20414,90,123.52847,0])
near(payload.place,[.04,1.71,.223])
assert.ok(payload.obstacles.length>=15&&payload.obstacles.length<=32)
near(payload.obstacles[0].center,[1.62,1.91,.656])
const before=poses()
for(const corrupt of [
 p=>p.provider='unknown',
 p=>p.steps.at(-1).q[4]=Infinity,
 p=>p.steps.at(-1).tcp[2]+=.01,
 p=>p.steps[5].q[0]=200,
 p=>p.steps[6].t=0,
 p=>p.pickIndex++,
 p=>p.placeIndex=p.pickIndex
]){
 const bad=structuredClone(plan)
 corrupt(bad)
 assert.throws(()=>rig.preview(bad))
 await assert.rejects(rig.execute(bad))
 assert.deepEqual(poses(),before)
}
rig.preview(plan)
assert.deepEqual(poses(),before)
rig.showPath(false);assert.equal(view.scene.getObjectByName('R03_trajectory').visible,false)
rig.showPath(true)
const aborter=new AbortController()
aborter.abort()
await assert.rejects(rig.execute(plan,{signal:aborter.signal}),{name:'AbortError'})
let time=0
globalThis.requestAnimationFrame=cb=>cb(time+=32)
try{
 const split=pickIndex+14
 await rig.execute(plan,{toIndex:split})
 near(carton.position.toArray(),[11.76,-.34,1.914])
 await assert.rejects(rig.execute(plan,{fromIndex:0}))
 await rig.execute(plan,{fromIndex:split})
 near(carton.position.toArray(),[10.21,-1.58,.468])
}finally{
 delete globalThis.requestAnimationFrame
 rig.dispose()
}
rig.dispose()
assert.equal(power.enabled,true)
assert.deepEqual(poses(),initial)
for(const [i,o] of tracks.entries())assert.equal(o.userData.keys,keys[i])
assert.deepEqual(carton.position,origin)
assert.deepEqual(view.scene.children,children)
console.log('R03 · wrist depth, ±18° and ±20° session offsets, shifted cartons, stale detection, planner validation, split playback and restore OK')
