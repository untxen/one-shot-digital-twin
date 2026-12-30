import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {BoxGeometry,Group,Mesh,Quaternion,Vector3 as V} from 'three'
import {robotIndex} from '../../src/editor/scene-objects.js'
import {buildPlant} from '../../src/factory/factory.js'
import {assembly} from '../../src/robots/robot.js'
import {makePathRig} from '../../src/robots/path-rig.js'
import {createPathCollision} from '../../src/robots/path-collision.js'
import {inspectMotion,pathMotion} from '../../src/robots/path-motion.js'

function box(parent,name,size,position){
 const o=new Mesh(new BoxGeometry(size,size,size))
 o.name=name;o.position.copy(position);parent.add(o)
 return o
}
function fixture(kind){
 const doc=kind==='arm'?assembly():buildPlant(readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url)))
 const map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 const owner=[...robotIndex(doc,map,o=>o.name).values()].find(o=>o.kind===kind)
 const rig=makePathRig(doc,map,owner)
 return {doc,map,owner,rig}
}

for(const kind of ['arm','r03'])test(kind+' · full orientation examples and collision between waypoints',async()=>{
 const params=fixture(kind),{doc,rig}=params
 const points=(kind==='arm'?
  [[1.93,0,1.52],[1.68,-.70,2.1],[1.12,-1.24,2.5],[.32,-1.57,1.98],[-.16,-1.82,1.25]]:
  [[11.76,0,1.348],[11.76,-.34,1.76],[11.52,-.84,1.94],[11.07,-1.12,2.03],[10.61,-1.61,1.47]]).map(p=>new V(...p))
 const angles=kind==='arm'?[0,15,28,12,-7]:[0,0,20,40,55]
 const orientations=angles.map(angle=>new Quaternion().setFromAxisAngle(new V(0,0,1),angle*Math.PI/180).multiply(rig.orientation()))
 const original=rig.snapshot(),clear=createPathCollision(params)
 for(const mode of ['linear','spline']){
  const motion=pathMotion({points,orientations,mode,speed:.55,rig})
  const report=await inspectMotion({motion,rig,unit:1,detector:clear,yieldFrame:async()=>{}})
  assert.equal(report.issue,null)
  assert.ok(report.checks>240)
  assert.deepEqual(rig.snapshot(),original)
 }
 clear.dispose()
 const motion=pathMotion({points,orientations,mode:'spline',speed:.55,rig})
 const {target,rotation}=motion.pose(.5)
 rig.move(target,rotation)
 const center=kind==='arm'?rig.wrist.localToWorld(new V(.137,0,-.887)):target.clone().add(new V(0,0,.08))
 rig.reset()
 const block=box(doc.root,'Fixture',.14,center)
 const order=block.geometry.index.array.slice()
 const detector=createPathCollision(params)
 assert.equal(detector.check(),null)
 const {issue}=await inspectMotion({motion,rig,unit:1,detector,yieldFrame:async()=>{}})
 assert.ok(!issue.approach&&issue.fraction>.25&&issue.fraction<.5)
 assert.ok(!motion.fractions.includes(issue.fraction))
 assert.deepEqual(issue.collision,{a:kind==='arm'?'Pinza':'J6_link',b:'Fixture',self:false})
 assert.deepEqual(rig.snapshot(),original)
 detector.dispose()
 assert.deepEqual(block.geometry.index.array,order)
 assert.equal(block.geometry.boundsTree,undefined)
})

test('A small object fits between the fingers. A folded elbow or the tool can hit the base.',()=>{
 const params=fixture('arm'),{doc,rig}=params
 box(doc.root,'Gap',.06,rig.tcp())
 const detector=createPathCollision(params)
 assert.equal(detector.check(),null)
 rig.setAxis(2,30)
 assert.deepEqual(detector.check(),{a:'Pinza',b:'Base',self:true})
 rig.reset();rig.setAxis(1,-60)
 assert.deepEqual(detector.check(),{a:'Brazo',b:'Base',self:true})
 rig.reset()
 assert.equal(detector.check(),null)
 detector.dispose()
})

test('Y-up, centimetres, nested fixed mount, external-tool layer, containment and ground',()=>{
 const doc={root:new Group(),axis:'Y',ground:true,unit:.01}
 const base=box(doc.root,'Base',10,new V(0,5,0))
 const wrist=box(base,'Carriage',5,new V(2,5,0))
 const clamp=box(wrist,'Clamp',3,new V(1,0,0))
 const view={effectorRoot:new Group()},tool=new Group()
 view.effectorRoot.add(tool)
 box(tool,'Finger',1,new V(0,.5,0))
 tool.position.set(6,0,0)
 const links=[{b:base,j:{type:'fixed'}},{a:base,b:wrist,j:{type:'prismatic'}},{a:wrist,b:clamp,j:{type:'fixed'}}]
 const rig={bodies:[base,wrist,clamp],links,wrist,tool}
 box(doc.root,'Bolted support',2,new V(0,0,0))
 box(doc.root,'Enclosure',4,new V(14,3,0))
 box(doc.root,'Hidden',2,new V(6,1,0)).visible=false
 const detector=createPathCollision({doc,rig,view})
 assert.equal(detector.check(),null)
 tool.position.y=-.02
 assert.equal(detector.check(),null)
 tool.position.y=-.1
 assert.ok(detector.check()?.ground)
 tool.position.set(14,3,0)
 assert.deepEqual(detector.check(),{a:'Carriage',b:'Enclosure',self:false})
 detector.dispose()
})
