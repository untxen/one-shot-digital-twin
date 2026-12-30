import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {assembly,group} from '../../src/robots/robot.js'
import {makeRobot} from '../../src/robots/kinematics.js'
import {newBall,physicsOptions,physique,changePhysics,anchorPoint,checkPair,robotIndex} from '../../src/editor/scene-objects.js'

function stage(){
 const root=group(''),world=group('World',root),doc={root,axis:'Z',unit:1}
 const graph=()=>{
  const map=new Map()
  world.traverse(o=>map.set(o.uuid,o))
  return map
 }
 return {doc,world,graph}
}

test('A standalone ball owns one mesh, no test rig and no other bodies',()=>{
 const ball=newBall(.01)
 ball.geometry.computeBoundingSphere()
 assert.equal(ball.children.length,0)
 assert.ok(Math.abs(ball.geometry.boundingSphere.radius-18)<.00001)
 assert.equal(physique(ball),'soft')
 assert.equal(ball.userData.body.shape,'ball')
 assert.ok(ball.userData.body.bounce>.5)
 ball.userData.body.bounce=.23
 changePhysics(ball,'rigid',true)
 assert.equal(ball.userData.body.bounce,.23)
 assert.ok(!ball.userData.deformable)
 assert.throws(()=>changePhysics(ball,'smoke',true))
 assert.equal(physique(ball),'rigid')
 for(const k of ['water','smoke','particles']){
  changePhysics(ball,k,false)
  assert.equal(physique(ball),k)
  assert.ok(!ball.userData.body)
  assert.ok(!ball.userData.deformable)
 }
 changePhysics(ball,'none',false)
 assert.ok(!ball.userData.medium)
 changePhysics(ball,'soft',false)
 assert.equal(ball.userData.body.mode,'dynamic')
})

test('Independent objects and common anchors in transformed groups',()=>{
 const {world}=stage(),a=group('A',world,[1,0,2]),b=group('B',world,[5,0,2]),ball=newBall(1)
 a.add(ball)
 assert.deepEqual(physicsOptions(a,world),[])
 assert.equal(checkPair(a,ball),false)
 assert.equal(checkPair(a,b),true)
 assert.deepEqual(anchorPoint(ball,b,'mid').toArray(),[3,0,2])
 assert.deepEqual(anchorPoint(null,b,'a').toArray(),[5,0,2])
 assert.deepEqual(anchorPoint(ball,b,'a').toArray(),[1,0,2])
 assert.deepEqual(physicsOptions(world,world),[])
 const part=new T.Mesh(new T.BoxGeometry())
 b.add(part)
 assert.ok(physicsOptions(b,world).includes('soft'))
 changePhysics(b,'water',false)
 assert.deepEqual(physicsOptions(part,world),[])
})

test('Passive hinges fall freely while manual axis workflows can take control',()=>{
 const {doc,world,graph}=stage()
 const a=newBall(1),b=newBall(1)
 world.add(a,b)
 b.position.x=2
 const hinge=group('Hinge',world)
 hinge.userData.joint={a:a.uuid,b:b.uuid,axis:'Y',type:'revolute',enabled:true,drive:false,
  min:-90,max:90,pos0:[1,0,0],pos1:[-1,0,0]}
 const map=graph()
 assert.equal(makeRobot(doc,map,{simulation:true}),null)
 assert.equal(makeRobot(doc,map).axes[0].o,hinge)
 const index=robotIndex(doc,map,o=>o.name)
 for(const selected of [a,b,hinge])assert.equal(index.get(selected).object,a)
 assert.equal(index.has(world),false)
})

test('Multiple independent arms each have five addressable axes and unique owners',()=>{
 const {doc,world,graph}=stage()
 const arms=[]
 for(let i=0;i<2;i++){
  const [arm,joints]=assembly().root.children[0].children
  arm.add(joints);world.add(arm);arm.position.x=i*4;arms.push(arm)
 }
 const map=graph(),index=robotIndex(doc,map,o=>o.name)
 assert.equal(makeRobot(doc,map,{simulation:true}).axes.length,10)
 for(const [i,arm] of arms.entries()){
  assert.equal(index.get(arm.children[1]).object,arm)
  assert.deepEqual(index.get(arm).axes.map(e=>e.index),[1,2,3,4,5].map(x=>x+5*i))
 }
})
