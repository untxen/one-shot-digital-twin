import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BoxGeometry,Group,Mesh,Raycaster,Vector3} from 'three'
import {buildPlant} from '../../src/factory/factory.js'
import {applyAt} from '../../src/scene/animation.js'
import {hall,walkSpace,walkPlayer,stops,edgeTurn} from '../../src/visits/walk.js'
assert.deepEqual(edgeTurn(120,260,1200,690),[0,0])
assert.deepEqual(edgeTurn(1180,266,1200,690,true),[1,0])
assert.deepEqual(edgeTurn(-2,360,1200,690,true),[-1,0])
assert.deepEqual(edgeTurn(240,680,1200,690,true),[0,1])

const {root,end}=buildPlant(readFileSync('assets/plant/plant.bin'))
root.updateMatrixWorld(true)
const stageCount=root.children.length,interior=hall(root)
assert.equal(root.children.length,stageCount)
assert.equal(interior.parent,null)
assert.ok(interior.children.length<=15)
assert.ok(interior.getObjectByName('Cerramiento_lamp').material.emissiveIntensity>1)
assert.ok(interior.getObjectByName('Cerramiento_glass').geometry.index.count>1000)
for(const mesh of interior.children)for(const v of mesh.geometry.attributes.position.array)assert.ok(Number.isFinite(v))
const nav=walkSpace(root,interior),shell=[root.getObjectByName('Estructura_acero'),interior]
for(const z of [1.64,4,7.9]){
 const ray=new Raycaster(new Vector3(0,0,z),new Vector3(),0,35)
 for(let deg=0;deg<360;deg+=3){
  const a=deg*Math.PI/180
  ray.ray.direction.set(Math.sin(a),Math.cos(a),0)
  assert.ok(ray.intersectObjects(shell,true).length,'Fachada abierta en '+deg+'° a '+z+' m')
 }
}
for(const [,x,y] of stops){
 const ray=new Raycaster(new Vector3(x,y,1.64),new Vector3(0,0,1))
 assert.ok(ray.intersectObject(interior.getObjectByName('Cerramiento_roof')).length,'Falta techo')
}
for(const [x,y] of [[15,0],[-15,0],[0,10],[0,-10],[-4.82,-2.36],[0,-10.3],[-13.2,6.45]])assert.equal(nav.clear(x,y),false)
const actor=walkPlayer(nav,true),keys=new Set(['KeyW'])
actor.place({x:-2,y:-8.92,yaw:90,pitch:88})
assert.equal(actor.pos.pitch,83)
for(let i=0;i<60;i++)actor.update(1/60,keys)
const slow=actor.pos.x+2
assert.ok(slow>1.5&&slow<1.69)
keys.add('ShiftLeft')
actor.place({x:-2,y:-8.92,yaw:90,pitch:0})
for(let i=0;i<60;i++)actor.update(1/60,keys)
assert.ok(actor.pos.x+2>slow*1.9)
assert.ok(Math.abs(actor.pos.y+8.92)<1e-6&&actor.pos.z===1.64)
actor.look(0,-110)
assert.equal(actor.pos.pitch,-83)
assert.throws(()=>actor.place({x:1e9,y:0}))

// Use an empty area to isolate the movement basis from obstacle avoidance.
// The vertical camera angle must not shorten a stride or lift the eye.
const clearSpace=walkSpace(new Group()),walker=walkPlayer(clearSpace,true)
function walkFor(person,held,seconds,cadence=[1/60]){
 const keys=new Set(held)
 let time=0,frame=0
 while(time<seconds-1e-10){
  const dt=Math.min(seconds-time,cadence[frame++%cadence.length])
  person.update(dt,keys);time+=dt
 }
}
const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<=tol,'Se esperaba '+y+' ± '+tol+' y se obtuvo '+x)
const origin={x:0,y:0,yaw:0,pitch:0},q45=Math.SQRT1_2
const directions=[[0,0,1],[45,q45,q45],[90,1,0],[180,0,-1],[-90,-1,0],[675,-q45,q45]]
const controls=[
 [['KeyW'],1,0],[['KeyS'],-1,0],[['KeyD'],0,1],[['KeyA'],0,-1],
 [['KeyW','KeyD'],q45,q45],[['KeyW','KeyA'],q45,-q45],
 [['KeyS','KeyA'],-q45,-q45],[['KeyS','KeyD'],-q45,q45],
 [['ArrowUp','ArrowLeft'],q45,-q45],[['KeyW','ArrowUp'],1,0],
 [['KeyW','KeyS','KeyD','KeyA'],0,0]
]
for(const [yaw,fx,fy] of directions)for(const pitch of [-1000,0,1000])for(const [held,a,b] of controls){
 walker.place(origin);walker.look(yaw,pitch)
 walkFor(walker,held,1)
 const {x,y,z}=walker.pos
 near(x,slow*(fx*a+fy*b));near(y,slow*(fy*a-fx*b));near(z,1.64)
 near(walker.pos.pitch,Math.sign(pitch)*83)
 assert.ok(walker.pos.yaw>=0&&walker.pos.yaw<360)
}

// Turn while still holding W. The small initial drift in the old direction
// must decay instead of persisting in world coordinates after the turn.
walker.place(origin);walkFor(walker,['KeyW'],.8)
const beforeTurn={...walker.pos}
walker.look(90,83);walkFor(walker,['KeyW'],.5)
const afterTurn={...walker.pos}
assert.ok(afterTurn.x-beforeTurn.x>.65&&Math.abs(afterTurn.y-beforeTurn.y)<.13)
walkFor(walker,['KeyW'],.5)
near(walker.pos.x-afterTurn.x,.84,.005);near(walker.pos.y,afterTurn.y,.001)
walkFor(walker,['PageUp'],2);near(walker.pos.pitch,83)
walkFor(walker,['PageDown'],3);near(walker.pos.pitch,-83)

// Even when frame times vary, diagonal movement is speed-limited, and
// releasing the controls settles both the camera and its vertical bob.
const cadences=[[1/30],[1/60],[1/144],[.004,.041,.013,.021,.005,.016]]
for(const sprint of [false,true]){
 const ranges=[],held=['KeyW','KeyD',...(sprint?['ShiftRight']:[])],limit=sprint?3.5:1.68
 for(const cadence of cadences){
  const runner=walkPlayer(clearSpace)
  runner.place(origin);runner.look(-45,-76)
  walkFor(runner,held,1.5,cadence)
  ranges.push(runner.pos.y)
  near(runner.pos.x,0)
  for(const dt of cadence){
   const y=runner.pos.y
   runner.update(dt,new Set(held))
   near((runner.pos.y-y)/dt,limit,.001)
   assert.ok(Math.abs(runner.pos.z-1.64)<=.01601)
  }
  const y=runner.pos.y
  runner.update(5,new Set(held))
  assert.ok(runner.pos.y-y<=limit*.1+1e-8)
  walkFor(runner,[],1,cadence)
  const stationary={...runner.pos}
  walkFor(runner,[],.5,cadence)
  assert.deepEqual(runner.pos,stationary);near(runner.pos.z,1.64)
 }
 assert.ok(Math.max(...ranges)-Math.min(...ranges)<.05)
}

const p={x:-3,y:-8.92}
nav.move(p,0,-12)
assert.ok(p.y< -9&&p.y> -9.8&&nav.clear(p.x,p.y))

// A wall with a 10 mm profile must not be crossed at any frame rate.
// Simulated carts retain priority and repel only the camera.
const test=new Group(),wall=new Mesh(new BoxGeometry(.01,7,2)),cart=new Mesh(new BoxGeometry(1,.54,.32))
wall.position.z=1;cart.position.set(-4,0,.16);cart.userData.body={mode:'dynamic'};test.add(wall,cart)
const sandbox=walkSpace(test),q={x:-2,y:-2}
sandbox.move(q,4,2)
assert.ok(q.x<-.23&&q.x>-.34&&Math.abs(q.y)<1e-6)
q.x=-2;cart.position.x=-2;sandbox.sync()
assert.ok(!sandbox.clear(q.x,q.y));assert.ok(sandbox.recover(q))
assert.ok(sandbox.clear(q.x,q.y));assert.equal(cart.position.x,-2)

const moving=[]
root.traverse(o=>{if(o.userData.keys?.length)moving.push(o)})
const mir=root.getObjectByName('MiR_100_01')
for(let f=0;f<=end;f+=4){
 for(const o of moving)applyAt(o,f)
 nav.sync()
 for(const [name,x,y] of stops)assert.ok(nav.clear(x,y),name+' ocupado en '+f)
 assert.ok(!nav.clear(mir.position.x,mir.position.y))
}
const cpu=hall(root,true)
assert.ok(cpu.getObjectByName('Cerramiento_floor'))
console.log('Paseo · WASD y flechas en seis direcciones, giros, diagonales, 30–144 FPS y cadencia irregular, 360 rayos, siete zonas y 301 muestras de vehículos')
