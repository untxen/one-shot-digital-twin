import assert from 'node:assert/strict'
import {Group,Vector3,Box3} from 'three'
import {waterBottle,waterTank} from '../../../src/physics/fluids/water.js'
import {applyAt} from '../../../src/scene/animation.js'
import {generate} from '../../../src/openusd/write.js'

const fps=24,end=1200
const root=new Group(),world=new Group()
world.name='World'
root.add(world)
const add=name=>{
 const g=new Group()
 g.name=name
 world.add(g)
 return g
}
const motion=(frame,offset,n)=>1-Math.cos(Math.PI*Math.min(1,Math.max(0,(frame-offset)/n)))
const at=f=>({
 x:motion(f,48,60),y:0,
 fill:Math.min(1,Math.max(0,(f-3)/40)),jet:f>3&&f<43?1:0
})
const pet=waterBottle(add('Dosificacion'),at)
const small=waterBottle(new Group(),at,{scale:.66})
assert.ok(Math.abs(small.at(45).litres-1.594)<.003)
assert.ok(Math.abs(small.at(45).frequency-pet.at(45).frequency/Math.sqrt(.66))<.002)
const bot=add('AMR')
const tank=waterTank(bot,f=>({x:motion(f,24,60),y:motion(f,235,60),yaw:0}))
const side=waterTank(new Group(),f=>({x:motion(f,24,60),y:0,yaw:Math.PI/2}))
const cruise=waterTank(new Group(),f=>({x:.04*f,y:0}))
assert.equal(tank.root.position.z,.355)
assert.equal(tank.root.parent,bot)
assert.ok(new Box3().setFromObject(bot).max.z<.96)
assert.equal(tank.at(0).litres,62)
assert.ok(Math.abs(tank.at(0).frequency-1.387)<.01)
assert.equal(cruise.at(300).rise,0)
assert.equal(cruise.at(500).speed,.96)
assert.ok(tank.at(35).dx< -3)
assert.ok(tank.at(75).dx>15)
assert.ok(tank.at(93).dx< -1)
assert.ok(tank.at(119).dx>1)
assert.ok(tank.at(210).rise<.5)
assert.equal(tank.at(75).dx,-side.at(75).dy)
assert.equal(tank.at(75).dy,0)
assert.ok(tank.at(250).dy< -3)
assert.ok(tank.at(560).rise<.01)
assert.equal(pet.at(0).litres,0)
assert.equal(pet.at(43).level,269)
assert.equal(pet.at(20).jet,1)
assert.equal(pet.at(44).jet,0)
for(let f=1;f<=43;f++)assert.ok(pet.at(f).level>=pet.at(f-1).level)
const jet=pet.root.getObjectByName('Chorro')
applyAt(jet,20)
assert.ok(Math.abs(jet.position.z+jet.scale.z-.485)<1e-6)
assert.ok(jet.scale.x<.031)
assert.ok(Math.abs(jet.position.z-pet.at(20).level/1000-.012)<1e-6)
applyAt(jet,48)
assert.ok(jet.scale.x<1e-5)
const extreme=waterBottle(new Group(),f=>({x:.07*Math.sin(f),y:.07*Math.cos(f),fill:f/240}),{end:240})
const probe=new Vector3()
for(const [vessel,radius,base,height,duration] of [[pet,.081,.012,.293,end],[tank,.236,.062,.481,end],[extreme,.081,.012,.293,240]]){
 const body=vessel.root.getObjectByName('Agua'),wave=vessel.root.getObjectByName('Ola')
 const top=wave.geometry.attributes.position
 assert.ok(body.material.transparent)
 for(const o of [body,wave]){
  const keys=o.userData.keys
  assert.equal(keys[0].frame,0);assert.equal(keys.at(-1).frame,duration)
  for(let i=1;i<keys.length;i++)assert.ok(keys[i-1].frame<keys[i].frame)
 }
 for(let f=0;f<=duration;f+=.5){
  const state=vessel.at(f)
  assert.ok(state.crest<=height*1000&&state.trough>=0)
  if(vessel===tank)assert.equal(state.litres,62)
  applyAt(body,f);applyAt(wave,f)
  assert.ok(Math.abs(wave.position.z-body.position.z-body.scale.z)<1e-8)
  const depth=body.scale.z+wave.scale.z
  assert.ok(Math.abs(depth*1000-state.level)<1.17)
  if(vessel===tank)assert.ok(Math.abs(depth*Math.PI*radius**2*1000-62)<1e-5)
  wave.updateMatrix()
  for(let k=0;k<top.count;k+=3){
   probe.fromBufferAttribute(top,k).applyMatrix4(wave.matrix)
   assert.ok(Number.isFinite(probe.x+probe.y+probe.z))
   assert.ok(probe.z>=base-1e-6&&probe.z<=height+base+1e-6)
   assert.ok(probe.x**2+probe.y**2<=radius**2+1e-7)
  }
 }
}
const usd=generate({root,axis:'Z',unit:1,start:0,end,fps,gravity:9.81})
assert.ok(!/NaN|Infinity/.test(usd))
assert.ok(usd.includes('def Mesh "Chorro"'))
assert.ok(usd.includes('def Mesh "Ola"'))
assert.ok(usd.includes('xformOp:transform:axis.timeSamples'))
console.log('Water · PET filling, jet, 62 L tank, inertia in two axes, damping, containment and USD transform keys OK')
