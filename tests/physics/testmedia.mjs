import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mediaConfig,mediaTypes,mediaSpec,readMedium} from '../../src/physics/media/config.js'
import {createMedium,simulateMedia} from '../../src/physics/media/scene.js'
import {emitter} from '../../src/physics/media/emitter.js'
import {contacts,collide} from '../../src/physics/media/contacts.js'

const V=T.Vector3,step=1/120
function stage(axis='Z',unit=1){
 const root=new T.Group(),scene=new T.Scene(),map=new Map()
 scene.add(root)
 const doc={root,axis,unit,gravity:9.81/unit,ground:true}
 function add(o){root.add(o);map.set(o.uuid,o);return o}
 function source(type,options={}){
  const o=add(createMedium(type,doc))
  Object.assign(o.userData.medium,options)
  o.updateWorldMatrix(true,true)
  return o
 }
 function body(pos,size,shape='box'){
  const o=add(new T.Mesh(new T.BoxGeometry(...size)))
  o.position.set(...pos)
  o.userData.body={mode:'fixed',shape}
  return o
 }
 return {doc,source,body,map,scene}
}
function advance(system,world,n){
 for(let i=0;i<n;i++)system.step(step,i*step,world)
}
function snapshot(sim){
 return sim.root.children.map(m=>{
  if(m.isInstancedMesh)return m.instanceMatrix.array.slice(0,m.count*16)
  const g=m.geometry
  if(g.isInstancedBufferGeometry)return g.attributes.cloud.array.slice(0,4*g.instanceCount)
  return g.attributes.position.array.slice(0,3*Math.min(g.drawRange.count,g.attributes.position.count))
 })
}

test('Validated media markers, numeric limits and bilingual descriptions',()=>{
 for(const type of mediaTypes){
  const spec=mediaSpec[type],cfg=mediaConfig({type})
  assert.deepEqual(cfg,{type,...spec.defaults})
  assert.deepEqual(readMedium(JSON.stringify(cfg)),cfg)
  for(const key of Object.keys(spec.limits))assert.ok(spec.fields[key][0]&&spec.fields[key][1])
  const bad=mediaConfig({type,count:1e10,size:-1,speed:NaN,life:Infinity,color:'url(x)',extra:'ignored'})
  assert.equal(bad.count,spec.limits.count[1])
  assert.equal(bad.size,spec.limits.size[0])
  assert.equal(bad.speed,cfg.speed)
  assert.equal(bad.life,cfg.life)
  assert.equal(bad.color,cfg.color)
  assert.ok(!('extra' in bad))
 }
 for(const input of ['{}','null','[','{"type":"constructor"}','{"type":"__proto__"}',' '.repeat(1030)])
  assert.equal(readMedium(input),null)
})

test('Conversion follows the interior of a closed mesh and stage axes in SI units',()=>{
 for(const [axis,unit] of [['Z',1],['Y',.01]]){
  const {doc,source,map}=stage(axis,unit)
  doc.ground=false
  const o=source('water')
  o.geometry=new T.SphereGeometry(.24,32,24)
  o.position.x=5/unit
  o.updateWorldMatrix(true,true)
  const s=emitter(o,o.userData.medium,doc)
  const center=o.position.clone().multiplyScalar(unit)
  assert.equal(s.points.length,640)
  for(const p of s.points)assert.ok(p.pos.distanceTo(center)<.24)
  const mean=()=>s.points.reduce((v,p)=>v.add(p.pos),new V()).divideScalar(s.points.length)
  const initial=mean(),up=axis.toLowerCase()
  advance(s,contacts(doc,map),60)
  const drop=initial.sub(mean())
  assert.ok(Math.abs(drop[up]-9.81*60*61/2*step*step)<.001)
  assert.ok(Math.abs(drop.x)<.001)
 }
})

test('Water spreads under gravity and settles inside a raised open container',()=>{
 const {doc,body,source,map}=stage()
 body([0,0,.2],[.7,.7,.01])
 for(const sign of [-1,1]){
  body([sign*.35,0,.45],[.01,.7,.5])
  body([0,sign*.35,.45],[.7,.01,.5])
 }
 const o=source('water'),s=emitter(o,o.userData.medium,doc)
 advance(s,contacts(doc,map),240)
 assert.equal(s.points.length,o.userData.medium.count)
 assert.ok(s.points.some(p=>Math.abs(p.pos.x)>.30))
 assert.ok(s.points.some(p=>Math.abs(p.pos.y)>.30))
 let speed=0
 for(const {pos,vel} of s.points){
  assert.ok(Math.max(Math.abs(pos.x),Math.abs(pos.y))<.345)
  assert.ok(pos.z>.205&&pos.z<.4)
  speed+=vel.length()
 }
 assert.ok(speed/s.points.length<.05)
})

test('Swept contacts catch thin rotated walls and ball proxies, and follow a moving body',()=>{
 for(const shape of ['box','ball']){
  const {doc,body,map}=stage()
  const o=body([0,0,.5],shape==='box'?[.001,1,1]:[.012,.012,.012],shape)
  o.userData.body.mode='kinematic'
  o.rotation.z=.4
  const world=contacts(doc,map)
  const box=new T.Box3(new V(-.1,-.1,.4),new V(.1,.1,.6))
  const p={prev:new V(-.05,0,.5),pos:new V(.05,0,.5),contact:new V()}
  collide(p,world.near(box,.002),'z',.002,true)
  // The particle may slide along the rotated wall. Test signed normal distance.
  assert.ok(p.contact.x<-.8&&p.pos.sub(o.position).dot(p.contact)>.002)
  o.position.x=3;world.update()
  assert.equal(world.near(box,.002).length,0)
 }
})

test('Plume rises, falling water jet expires and a tilted particle source follows its local axis',()=>{
 const {doc,source,map}=stage()
 const smoke=source('smoke',{rate:40,life:1})
 const jet=source('water',{rate:100,life:.5})
 const spray=source('particles',{spread:0,speed:3,count:20})
 spray.position.z=1
 spray.rotation.y=Math.PI/2
 spray.updateWorldMatrix(true,true)
 const world=contacts(doc,map)
 const [a,b,c]=[smoke,jet,spray].map(o=>emitter(o,o.userData.medium,doc))
 for(const s of [a,b,c])advance(s,world,240)
 assert.ok(a.points.length>=39&&a.points.length<=41)
 assert.ok(a.points.some(p=>p.pos.z>.9))
 assert.ok(b.points.length>=49&&b.points.length<=51)
 assert.ok(b.points.some(p=>p.pos.z<.1))
 assert.equal(c.points.length,20)
 assert.ok(c.points.every(p=>p.vel.x>2.8))
})

test('Playback is deterministic across resets and frame rates, with no transient USD nodes',()=>{
 for(const software of [false,true]){
  const {doc,map,scene,source}=stage()
  assert.equal(simulateMedia(doc,map,scene,{software}),null)
  const objects=mediaTypes.map(t=>source(t)),hidden=source('particles')
  hidden.visible=false
  const sim=simulateMedia(doc,map,scene,{software})
  assert.equal(sim.stats.sources,3)
  assert.ok(objects.every(o=>!o.visible))
  assert.equal(sim.root.parent,scene)
  assert.equal(doc.root.children.length,4)
  assert.equal(sim.step(NaN),false)
  for(let i=0;i<36;i++)sim.step(1/60)
  const data=snapshot(sim),stats={...sim.stats}
  assert.ok(stats.contacts>0&&stats.count>640)
  for(const array of data)assert.ok(array.length>0&&array.every(Number.isFinite))
  sim.reset()
  assert.equal(sim.stats.time,0)
  for(let i=0;i<18;i++)sim.step(1/30)
  assert.deepEqual(sim.stats,stats)
  assert.deepEqual(snapshot(sim),data)
  let disposed=0
  for(const o of sim.root.children)o.geometry.addEventListener('dispose',()=>disposed++)
  sim.stop();sim.stop()
  assert.equal(disposed,data.length)
  assert.equal(scene.children.length,1)
  assert.equal(sim.step(step),false)
  assert.ok(objects.every(o=>o.visible))
  assert.equal(hidden.visible,false)
 }
})
