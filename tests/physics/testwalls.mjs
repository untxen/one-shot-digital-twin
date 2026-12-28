import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {buildPlant} from '../../src/factory/factory.js'
import {wallTrial} from '../../src/physics/walls.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const original=['MiR_100_03','Bulto_1','Bulto_2'].map(n=>doc.root.getObjectByName(n))
const poses=original.map(o=>[o.position.toArray(),o.quaternion.toArray(),structuredClone(o.userData)])
const trial=await wallTrial(doc),stage=new Scene()
stage.add(trial.root)
try{
 const initial=trial.read()
 assert.equal(initial.mass,67)
 assert.equal(initial.speed,1.5)
 assert.deepEqual(initial.lanes.map(l=>[l.kg,l.total,l.fallen,l.hits]),[[1,12,0,0],[5,12,0,0],[35,12,0,0]])
 assert.equal(trial.root.children.length,3)
 for(const [i,lane] of trial.root.children.entries()){
  assert.equal(lane.position.y,initial.lanes[i].y)
  const dynamic=lane.children.filter(o=>o.userData.body)
  assert.equal(dynamic.length,13)
  for(const [k,o] of dynamic.entries()){
   assert.equal(o.userData.body.mode,'dynamic')
   assert.equal(o.userData.body.mass,k?initial.lanes[i].kg:initial.mass)
   assert.ok(!o.userData.keys)
   assert.equal(o.children[0].geometry,original[k?1+(k-1)%2:0].children[0].geometry)
  }
 }
 // Stack settles before all three vehicles meet their own wall.
 trial.step(1)
 assert.equal(trial.stats.driven,0)
 assert.ok(trial.read().lanes.every(l=>l.speed===1.5&&l.fallen===0&&l.shift<.005))
 trial.step(.3)
 const [light,heavy,veryHeavy]=trial.read().lanes
 assert.ok(light.speed>heavy.speed&&heavy.speed>veryHeavy.speed)
 assert.ok(veryHeavy.speed<.1&&light.speed>1)
 assert.ok([light,heavy,veryHeavy].every(l=>l.hits>0))
 assert.equal(trial.stats.driven,light.hits+heavy.hits+veryHeavy.hits)
 // Focusing a lane is a camera operation only. Hidden lanes keep simulating.
 trial.focus(1)
 assert.deepEqual(trial.root.children.map(o=>o.visible),[false,true,false])
 for(let i=0;i<222;i++)trial.step(1/60)
 const end=trial.read()
 assert.equal(end.seconds,5)
 assert.equal(end.done,true)
 const [a,b,c]=end.lanes
 assert.ok(a.fallen>=6&&a.fallen>b.fallen&&b.fallen>0&&c.fallen===0)
 assert.ok(a.shift>.6&&a.shift>b.shift*2&&b.shift>.15&&c.shift<.035)
 assert.ok(end.lanes.every(l=>l.speed<.02))
 trial.step(1)
 assert.deepEqual(trial.read(),end)
 trial.focus(-1)
 assert.ok(trial.root.children.every(o=>o.visible))
 trial.reset()
 assert.deepEqual(trial.read(),initial)
 assert.deepEqual(trial.stats,{contacts:0,last:[],driven:0})
 // Irregular display refresh rate must not alter contact dynamics.
 for(let i=0;i<120;i++){trial.step(.006);trial.step(.017);trial.step(.019)}
 assert.deepEqual(trial.read(),end)
 for(const [i,o] of original.entries()){
  assert.deepEqual([o.position.toArray(),o.quaternion.toArray(),o.userData],poses[i])
 }
 console.log('MiR 100 · 67 kg · 1.50 m/s · 120 Hz',end.lanes.map(l=>[l.kg+' kg',l.fallen+'/'+l.total,(l.shift*100).toFixed(1)+' cm']))
}finally{
 trial.stop();trial.stop()
 assert.equal(stage.children.length,0)
}
