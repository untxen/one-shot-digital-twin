import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {BoxGeometry,Mesh,Quaternion,Vector3 as V} from 'three'
import {robotIndex} from '../../src/editor/scene-objects.js'
import {buildPlant} from '../../src/factory/factory.js'
import {assembly} from '../../src/robots/robot.js'
import {makePathRig} from '../../src/robots/path-rig.js'
import {createPathCollision} from '../../src/robots/path-collision.js'
import {inspectMotion,pathMotion} from '../../src/robots/path-motion.js'
import {proposeDetour} from '../../src/robots/path-detour.js'
import {proposeCuRobo,calibratedModel} from '../../src/robots/path-curobo.js'
import {localPath,worldPath} from '../../src/robots/robot-path.js'

function fixture(kind){
 const doc=kind==='arm'?assembly():buildPlant(readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url)))
 const map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 const owner=[...robotIndex(doc,map,o=>o.name).values()].find(o=>o.kind===kind)
 const rig=makePathRig(doc,map,owner)
 const points=(kind==='arm'?
  [[1.93,0,1.52],[1.68,-.70,2.1],[1.12,-1.24,2.5],[.32,-1.57,1.98],[-.16,-1.82,1.25]]:
  [[11.76,0,1.348],[11.76,-.34,1.76],[11.52,-.84,1.94],[11.07,-1.12,2.03],[10.61,-1.61,1.47]]).map(p=>new V(...p))
 const angles=kind==='arm'?[0,15,28,12,-7]:[0,0,20,40,55]
 const orientations=angles.map(angle=>new Quaternion().setFromAxisAngle(new V(0,0,1),angle*Math.PI/180).multiply(rig.orientation()))
 const path={points,orientations,mode:'spline',speed:.55,rig,unit:1}
 const post=new Mesh(kind==='arm'?new BoxGeometry(.14,.14,2.30):new BoxGeometry(.08,.08,1.12))
 post.name='Post'
 if(kind==='arm')post.position.set(.85,-1.42,1.15)
 else post.position.set(11.28,-1,1.58)
 doc.root.add(post)
 return {...path,owner:owner.object,detector:createPathCollision({doc,rig})}
}

const check=p=>inspectMotion({...p,motion:pathMotion(p),yieldFrame:async()=>{}})

for(const kind of ['arm','r03'])test(kind+' · validate cuRobo frames and reject incompatible poses without moving the robot',async()=>{
 const p=fixture(kind),signal=new AbortController().signal
 const {rig,owner}=p,report=await check(p),original=rig.snapshot()
 assert.equal(calibratedModel(rig,1),kind)
 const originalPoints=p.points.map(point=>point.clone())
 let sampled
 const requestGPU=async request=>{
  assert.equal(request.model,kind)
  assert.equal(request.q.length,kind==='arm'?5:6)
  assert.ok(request.obstacles.length>0&&request.obstacles.length<=64)
  const expected=kind==='arm'?[.85,-1.42,1.15]:[.62,.64,1.335]
  assert.ok(new V(...request.obstacles[0].center).distanceTo(new V(...expected))<1e-6)
  // Corrupt an interior sample. The editor must compare the reported TCP
  // with independent forward kinematics and restore the initial scene.
  const steps=[request.q,request.q,request.goalQ].map((q,i)=>{
   rig.restore({bind:false,angles:q})
   const tcp=owner.worldToLocal(rig.tcp().clone()).toArray()
   const orientation=owner.getWorldQuaternion(new Quaternion()).invert().multiply(rig.orientation()).toArray()
   return {t:i*.1,q,tcp,orientation}
  })
  rig.restore(original)
  steps[1].tcp[0]+=.01
  sampled=true
  return {data:{provider:'cuRobo',model:kind,gpu:'test',steps}}
 }
 await assert.rejects(proposeCuRobo({...p,report,signal,requestGPU}),/does not match/)
 assert.equal(sampled,true)
 assert.deepEqual(p.points,originalPoints)
 assert.deepEqual(rig.snapshot(),original)
 const controller=new AbortController()
 controller.abort()
 await assert.rejects(proposeCuRobo({...p,report,signal:controller.signal,requestGPU}),{name:'AbortError'})
})

for(const kind of ['arm','r03'])test(kind+' · browser detour clears a post without replacing taught poses',async()=>{
 const p=fixture(kind)
 const saved=p.rig.snapshot(),original=JSON.stringify([p.points,p.orientations])
 for(const mode of ['linear','spline']){
  p.mode=mode
  const report=await check(p)
  assert.equal(report.issue.collision.b,'Post')
  const progress=[]
  const result=await proposeDetour({...p,report,onProgress:n=>progress.push(n)})
  assert.ok(progress.length>=1&&progress.length<=32)
  assert.equal(progress.at(-1),progress.length)
  assert.equal(result.mode,mode)
  assert.equal(result.speed,p.speed)
  assert.equal(result.report.issue,null)
  assert.ok(result.report.checks>240)
  assert.ok(result.inserted.length)
  for(const key of ['points','orientations']){
   assert.deepEqual(result[key].filter((_,i)=>!result.inserted.includes(i)),p[key])
   assert.notEqual(result[key][0],p[key][0])
  }
  // Repeat the workflow preflight from serialized robot-relative coordinates.
  const {owner}=p
  owner.updateWorldMatrix(true,false)
  const json=JSON.stringify(localPath(result,owner.matrixWorld,owner.getWorldQuaternion(new Quaternion())))
  assert.equal((await check({...p,...worldPath(JSON.parse(json),owner)})).issue,null)
  assert.deepEqual(p.rig.snapshot(),saved)
  assert.equal(JSON.stringify([p.points,p.orientations]),original)
 }
 p.detector.dispose()
})

function cartesian(blocked){
 let pt=new V()
 const rig={axes:[],tcp:()=>pt,orientation:()=>new Quaternion(),snapshot:()=>pt,
  restore:p=>{pt=p},move:p=>{pt=p}}
 const detector={check:()=>blocked(pt)?{a:'Tool',b:'Barrier'}:null}
 return {rig,detector,axis:'Y',unit:.01,points:[new V(100,0,0),new V(200,0,0)],mode:'linear',speed:.2}
}

test('Two obstructions including the approach · Y-up centimetres and free tool',async()=>{
 const p=cartesian(({x,y})=>Math.abs(x%100-50)<6&&y<12)
 const report=await check(p)
 assert.equal(report.issue.approach,true)
 const result=await proposeDetour({...p,report})
 assert.deepEqual(result.inserted,[0,2])
 assert.deepEqual(result.orientations,[null,null,null,null])
 assert.equal(result.report.issue,null)
 assert.equal((await check({...p,...result})).issue,null)
 assert.deepEqual(p.rig.tcp(),new V())
})

test('Unavoidable collision at a waypoint, blocked start and cancellation leave the path alone',async()=>{
 const p=cartesian(v=>v.distanceTo(new V(100,0,0))<10)
 const report=await check(p)
 await assert.rejects(proposeDetour({...p,report}),/P01/)
 const stop=new AbortController()
 await assert.rejects(proposeDetour({...p,report,signal:stop.signal,onProgress:()=>stop.abort()}),{name:'AbortError'})
 assert.equal(p.points.length,2)
 assert.deepEqual(p.rig.tcp(),new V())
 const trapped=cartesian(()=>true)
 await assert.rejects(proposeDetour({...trapped,report:await check(trapped)}),/starting pose/)
 const clear=cartesian(()=>false)
 await assert.rejects(proposeDetour({...clear,report:await check(clear)}),/collision/)
})
