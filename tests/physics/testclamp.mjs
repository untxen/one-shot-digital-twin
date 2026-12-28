import assert from 'node:assert/strict'
import {Group,Quaternion,Vector3} from 'three'
import {createClamp,clampPose,attachClamp,releaseClamp,bindClamps} from '../../src/physics/clamp.js'
import {createPerson,handPoint,handPose,posePerson} from '../../src/people/person.js'

const V=Vector3,Q=Quaternion,Z=new V(0,0,1)
const near=(a,b,tol=1e-8)=>assert.ok(a.distanceTo(b)<tol,a.toArray()+' ≠ '+b.toArray())
const aligned=(a,b)=>assert.ok(a.angleTo(b)<1e-6)
const world=o=>o.getWorldPosition(new V())
const rotation=o=>o.getWorldQuaternion(new Q())
const idMap=(...objs)=>new Map(objs.map(o=>[o.uuid,o]))
const yaw=r=>new Q().setFromAxisAngle(Z,r)

// The moving socket and the held object's grip live in different hierarchies.
// The offset is measured after rotating the socket, in stage units.
{
 const source=new Group(),cart=new Group(),anchor=new Group(),target=new Group()
 source.position.set(-1.3,1,.6);source.rotation.set(.1,.3,1);source.scale.setScalar(1.7)
 cart.position.set(1,2,-1);cart.rotation.set(-.3,.1,-.2);cart.scale.setScalar(.85)
 anchor.position.set(.32,.44,.03);anchor.scale.set(2,.5,.75)
 target.scale.set(.4,2,1.35)
 source.add(anchor);cart.add(target)
 const point=[.22,.3,.7],localAnchor=[.35,.17,.1],localRotation=yaw(.63),offset=[.08,-.05,-.3]
 const link=createClamp({target,anchor,point,offset,localAnchor,localRotation,keepOffset:false})
 for(let f=0;f<=120;f++){
  anchor.rotation.set(f/120,f/42,f/15)
  cart.rotation.y+=.007
  link.update()
  const q=rotation(anchor).multiply(localRotation)
  const expected=anchor.localToWorld(new V(...localAnchor)).add(new V(...offset).applyQuaternion(q))
  near(target.localToWorld(new V(...point)),expected)
  aligned(rotation(target),q)
  assert.equal(target.parent,cart)
  assert.ok(link.status().residualMm<1e-7)
 }
 // Position constraints remain exact even under a nonuniform target parent.
 cart.scale.set(.3,.57,1.49)
 link.update()
 assert.ok(link.status().residualMm<1e-7)
 const last=world(target)
 assert.equal(link.release().active,false)
 anchor.position.x+=1
 assert.equal(link.update(),false)
 near(world(target),last)
}

// The rigid rest transform rotates with its owner. Storing and reloading the
// rest frame never captures an incidental pose as the new initial position.
{
 const target=new Group(),anchor=new Group()
 target.position.set(2,-1,3);target.rotation.z=.42
 anchor.position.set(1,-1,2)
 const link=createClamp({target,anchor}),before=world(target)
 link.update();near(world(target),before)
 const data=JSON.parse(JSON.stringify(link.serialize()))
 anchor.rotation.z=Math.PI/2
 link.update()
 near(world(target),new V(1,0,3))
 aligned(rotation(target),yaw(.42+Math.PI/2))
 target.position.set(90,-27,34)
 const again=createClamp({...data,target,anchor})
 again.update()
 near(world(target),new V(1,0,3))
}

// Point-only attachments follow translation, without inheriting rotation.
{
 const target=new Group()
 target.rotation.x=.8
 const before=rotation(target),point=[0,.17,.08]
 let angle=0
 const socket=()=>({position:[1+angle,-2,7],quaternion:yaw(angle)})
 const link=createClamp({target,anchor:socket,mode:'point',keepOffset:false,point,unit:.01})
 for(angle=0;angle<4;angle+=.1){
  link.update()
  near(target.localToWorld(new V(...point)),new V(...socket().position))
  aligned(rotation(target),before)
 }
 link.update()
 target.position.z+=.125
 assert.ok(Math.abs(link.status().residualMm-1.25)<1e-8)
}

// A wheeled object follows planar motion while the wrist tips and rises.
for(const up of ['Y','Z']){
 const axis=up==='Y'?new V(0,1,0):Z
 const anchor=new Group(),target=new Group(),parent=new Group()
 parent.position.set(2,3,7);parent.rotation.x=.21
 parent.add(target)
 target.rotation.x=-.21
 const point=[.13,.53,.27]
 const height=world(target).dot(axis)
 const link=createClamp({target,anchor,mode:'ground',keepOffset:false,point,up})
 for(let f=0;f<80;f++){
  anchor.position.set(f/10,1+f/200,3-f/120)
  const heading=new Q().setFromAxisAngle(axis,f*.135)
  anchor.quaternion.copy(heading).multiply(new Q().setFromAxisAngle(new V(1,0,0),Math.sin(f)))
  link.update()
  const grip=target.localToWorld(new V(...point))
  near(grip.projectOnPlane(axis),anchor.position.clone().projectOnPlane(axis))
  aligned(rotation(target),heading)
  assert.ok(Math.abs(world(target).dot(axis)-height)<1e-8)
  assert.ok(link.status().residualMm<1e-7)
 }
}

// Pure track generation produces the exact same transform as the live link.
// These grip positions are the AGIBOT G2 and the A01 handle in the factory.
{
 const point=[.24384,.913235,1.10431],localAnchor=[.501765,.19884,1.063488]
 const localRotation=yaw(Math.PI/2).toArray(),anchor=new Group(),target=new Group()
 const config={point,localAnchor,localRotation,keepOffset:false}
 const link=createClamp({...config,target,anchor})
 for(let i=0;i<60;i++){
  anchor.position.set(Math.sin(i),i/2,.01*i)
  anchor.rotation.z=.15*i
  const p=clampPose({...config,anchor:{position:anchor.position.toArray(),quaternion:anchor.quaternion.toArray()}})
  link.update()
  near(target.position,new V(...p.position))
  aligned(target.quaternion,new Q(...p.quaternion))
 }
}

// Out-of-order graph, inherited dependencies, cycles, history, and release.
{
 const a=new Group(),b=new Group(),c=new Group(),socket=new Group(),d=new Group()
 b.add(socket);socket.position.y=2
 const map=idMap(d,c,b,socket,a),attach=(target,anchor)=>attachClamp({map,target,anchor,keepOffset:false})
 attach(b,a);attach(c,socket);attach(d,c)
 const data=structuredClone(b.userData)
 assert.deepEqual(JSON.parse(JSON.stringify(b.userData)),data)
 assert.throws(()=>attach(b,d),/Ciclo/)
 assert.throws(()=>attach(a,d),/Ciclo/)
 assert.throws(()=>attach(b,socket),/Ciclo/)
 assert.throws(()=>attach(a,a),/Ciclo/)
 assert.deepEqual(b.userData,data)
 const bindings=bindClamps(map)
 assert.equal(bindings.size,3)
 a.position.set(3,5,7)
 bindings.update()
 near(world(d),new V(3,7,7))
 assert.ok(bindings.list().every(c=>c.active&&c.residualMm<1e-6))
 assert.equal(releaseClamp(b).active,false)
 a.position.x=9;bindings.update()
 near(world(d),new V(3,7,7))
 b.userData=structuredClone(data)
 bindClamps(map).update()
 near(world(d),new V(9,7,7))
 const list=bindClamps(idMap(b)).list()
 assert.equal(list[0].active,false)
 assert.match(list[0].error,/ancla/)
 a.userData.clamp={...data.clamp,anchor:d.uuid}
 assert.throws(()=>bindClamps(map),/Ciclo/)
 delete a.userData.clamp
 a.scale.x=0
 assert.throws(()=>attach(b,a),/singular/)
 const failed=bindClamps(map);failed.update()
 assert.match(failed.list()[0].error,/singular/)
 a.scale.x=1;failed.update()
 assert.ok(failed.list()[0].active)
 assert.throws(()=>createClamp({target:b,anchor:a,point:[0,Infinity,0]}))
 assert.throws(()=>createClamp({target:b,anchor:a,mode:'bogus'}))
 assert.throws(()=>createClamp({target:b,anchor:a,localRotation:[0,0,0,0]}))
 assert.throws(()=>createClamp({target:b,anchor:a,hand:'left',handPose}),/persona/)
 b.scale.y=0
 assert.throws(()=>createClamp({target:b,anchor:a}),/singular/)
}

// Both human skeletons, both hands, stage unit conversion and actor rotation.
for(const [sex,height,up,unit,hand] of [['male',1.8,'Z',1,'left'],['female',1.56,'Y',.01,'right']]){
 const actor=await createPerson({sex,height,axis:up,unit,action:'walk',distance:2})
 actor.position.set(1,0,3);actor.rotation.y=.35
 const target=new Group(),point=[.11,0,0],map=idMap(target,actor)
 const before=handPoint(actor,hand)
 const status=attachClamp({map,target,anchor:actor,point,hand,handPose,keepOffset:false,up,unit})
 assert.equal(status.hand,hand)
 const links=bindClamps(map,{handPose,up,unit})
 let displacement=0
 for(let f=0;f<=30;f++){
  posePerson(actor,f/24)
  links.update()
  const handNow=handPoint(actor,hand)
  displacement=Math.max(displacement,handNow.distanceTo(before)*unit)
  near(target.localToWorld(new V(...point)),handNow)
  aligned(rotation(target),handPose(actor,hand).quaternion)
 }
 assert.ok(displacement>.2)
 assert.equal(target.parent,null)
}
console.log('Clamps · rigid, point, planar, G2, both hand rigs, cycles, release and history OK')
