import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {buildPlant} from '../../src/factory/factory.js'
import {simulate} from '../../src/physics/physics.js'
import {deformation,canDeform,materialRestitution} from '../../src/physics/deformable.js'
import {wallTrial} from '../../src/physics/walls.js'

const near=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const scene=(axis='Z',unit=1)=>({root:new T.Group(),axis,unit,gravity:9.81/unit,ground:true})
const dynamic=()=>({mode:'dynamic',shape:'ball',mass:.45,bounce:.65,friction:.5})
const start=doc=>{
 const map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 return simulate(doc,map)
}
async function drop({doc=scene(),shape='ball',material={},body={},origin=[0,0,0]}={}){
 const {root,unit}=doc,up=doc.axis.toLowerCase()
 const geometry=shape==='box'?new T.BoxGeometry(.36,.36,.36,4,4,4):new T.SphereGeometry(.18,24,16)
 const o=new T.Mesh(geometry)
 o.name='Drop'
 o.position.fromArray(origin);o.position[up]=1.2/unit;o.scale.setScalar(1/unit)
 o.userData.body={...dynamic(),shape,...body};o.userData.deformable=deformation(material)
 assert.ok(canDeform(o))
 const clone=o.clone(),rest=geometry.attributes.position.array.slice()
 root.add(o)
 const sim=await start(doc)
 try{
  const soft=sim.deformables.get(o.uuid)
  let height=0,contact=false,decay=0
  for(let i=0;i<119;i++){
   sim.step(1/120)
   if(i===22){
    assert.ok(o.position[up]*unit<1.1)
    assert.equal(o.geometry,geometry)
   }
   if(soft.peak>0){
    contact=true
    height=Math.max(height,o.position[up]*unit)
   }
   if(i>74&&i<90)decay+=soft.strain
  }
  assert.ok(contact)
  assert.notEqual(o.geometry,clone.geometry)
  assert.notDeepEqual(o.geometry.attributes.position.array,rest)
  assert.deepEqual(geometry.attributes.position.array,rest)
  assert.ok(sim.stats.contacts>0)
  const peak=soft.peak
  sim.reset()
  assert.equal(soft.peak,0)
  assert.equal(o.geometry,geometry)
  near(o.position[up]*unit,1.2)
  for(let i=0;i<60;i++)sim.step(1/120)
  assert.ok(soft.peak>0)
  return {peak,height,decay}
 }finally{
  sim.stop()
  assert.equal(o.geometry,geometry)
  near(o.position[up]*unit,1.2)
  root.remove(o)
 }
}
test('Main Rapier · ball, box and convex mesh in Y/Z scenes and metric scales',async()=>{
 for(const [axis,unit,shape] of [['Z',1,'ball'],['Y',.01,'ball'],['Y',.001,'box'],['Z',1,'hull']]){
  const {height,peak}=await drop({doc:scene(axis,unit),shape})
  assert.ok(peak>.15&&peak<.4)
  assert.ok(height>.4&&height<.75)
 }
})
test('Restitution, stiffness, damping and mass change independent parts of the response',async()=>{
 near(materialRestitution(),.654)
 const base=await drop(),dead=await drop({body:{bounce:0}}),soft=await drop({material:{stiffness:.1}})
 const heavy=await drop({body:{mass:3}}),damped=await drop({material:{damping:.92}})
 assert.ok(dead.height<.21&&base.height>.45)
 assert.ok(soft.peak>base.peak&&heavy.peak>base.peak)
 assert.ok(damped.decay<base.decay*.25)
})
test('A horizontal collision with a separate body excites the correct local axis without a floor',async()=>{
 const doc=scene();doc.ground=false;doc.gravity=0
 const ball=new T.Mesh(new T.SphereGeometry(.18,24,16)),stop=new T.Mesh(new T.BoxGeometry(.2,2,2))
 ball.userData={body:{...dynamic(),velocity:[3,0,0]},deformable:deformation()}
 stop.position.x=1;stop.userData.body={...dynamic(),mode:'fixed',shape:'box'}
 doc.root.add(ball,stop)
 const sim=await start(doc)
 try{
  let min=1
  for(let i=0;i<70;i++){
   sim.step(1/120)
   if(ball.geometry.boundingBox)min=Math.min(min,ball.geometry.boundingBox.getSize(new T.Vector3()).x)
  }
  assert.ok(min<.32)
  assert.ok(ball.position.x<.55)
 }finally{sim.stop()}
})
test('Nova Cola · deformable, original production bodies and ground share the same world',async()=>{
 const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
 const result=await drop({doc,origin:[1,-9.6,0]})
 assert.ok(result.peak>.1)
})

test('Four manual joint types · world anchor on either side, rotated frames, passive stops',async()=>{
 for(const type of ['fixed','prismatic','revolute','spherical']){
  const doc=scene();doc.ground=false
  const o=new T.Mesh(new T.BoxGeometry(.3,.3,.3)),j=new T.Group()
  doc.root.add(o,j)
  o.userData.body={...dynamic(),shape:'box'}
  o.position.z=2
  const pendulum=type==='revolute'||type==='spherical'
  const pivot=pendulum?-.45:0
  const data=j.userData.joint={type,enabled:true,axis:pendulum?'Y':'Z',b:o.uuid,
   pos0:[pivot,0,2],pos1:[pivot,0,0],min:-.45,max:pendulum?31:.15}
  if(type==='fixed'){
   delete data.b;data.a=o.uuid
   data.pos1=[0,0,2];data.pos0=[0,0,0]
  }
  if(type==='prismatic'){o.rotation.x=Math.PI/4;data.rot0=o.quaternion.toArray()}
  const sim=await start(doc)
  try{
   for(let i=0;i<240;i++)sim.step(1/120)
   if(type==='fixed')near(o.position.z,2)
   if(type==='revolute')near(o.rotation.y*180/Math.PI,31,.1)
   if(type==='spherical')near(o.position.distanceTo(new T.Vector3(pivot,0,2)),.45,.003)
   if(type==='prismatic'){
    near(o.position.y,.45/Math.SQRT2)
    near(o.position.z,2-.45/Math.SQRT2)
    near(o.rotation.x,Math.PI/4)
   }
  }finally{sim.stop()}
 }
})

test('Three MiR walls · only impacts crease the cartons and reset restores every original surface',async()=>{
 const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
 const w=await wallTrial(doc)
 try{
  const targets=w.root.children.map(l=>l.children.filter(o=>o.userData.deformable).flatMap(o=>o.children))
  const rest=new Map(targets.flat().map(m=>[m,m.geometry]))
  w.step(1)
  assert.ok(w.read().lanes.every(l=>l.residual===0&&l.peakStrain===0))
  w.step(.3)
  assert.ok(w.read().lanes.every(l=>l.residual>.05&&l.peakStrain>l.residual))
  for(const meshes of targets)assert.ok(meshes.some(m=>m.geometry!==rest.get(m)))
  w.step(3.7)
  for(const meshes of targets)assert.ok(meshes.some(m=>m.geometry!==rest.get(m)))
  w.reset()
  for(const [m,g] of rest)assert.equal(m.geometry,g)
  assert.ok(w.read().lanes.every(l=>l.residual===0&&l.peakStrain===0))
 }finally{w.stop()}
})
