import * as R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import {conveyorSolver} from '../factory/logistics/conveyor.js'
import {canDeform,deformableBody,materialRestitution} from './deformable.js'
let ready
const V=T.Vector3,Q=T.Quaternion
const v=a=>a?new V().fromArray(a):new V(),q=a=>a?new Q().fromArray(a).normalize():new Q()
function bounds(o,hull){
 const box=new T.Box3(),points=[],p=new V()
 const inv=new T.Matrix4().compose(o.getWorldPosition(new V()),o.getWorldQuaternion(new Q()),new V(1,1,1)).invert()
 function collect(m){
  if(o!==m&&m.userData.body)return
  if(m.isMesh){
   const g=m.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   const matrix=inv.clone().multiply(m.matrixWorld)
   box.union(g.boundingBox.clone().applyMatrix4(matrix))
   if(hull){
    const a=g.attributes.position
    for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/5000)))points.push(...p.fromBufferAttribute(a,i).applyMatrix4(matrix).toArray())
   }
  }
  m.children.forEach(collect)
 }
 collect(o)
 const size=box.getSize(new V()).multiplyScalar(.5).max(new V(.001,.001,.001))
 return {size,center:box.getCenter(new V()),points}
}
export async function simulate(doc,map,robot=null,{playback=false}={}){
 await (ready??=R.init())
 const up=doc.axis.toLowerCase(),gravity=new V()
 gravity[up]=-doc.gravity
 const world=new R.World(gravity),bodies=new Map(),moving=[],drivers=[],owners=new Map(),gated=[]
 const deformables=new Map()
 const transport=conveyorSolver(doc,world,owners,playback)
 const events=new R.EventQueue(true),stats={contacts:0,last:[],driven:0}
 function contact(a,b,start){
  let A=owners.get(a),B=owners.get(b)
  if(!A&&B?.userData.deformable)A=floor
  if(!B&&A?.userData.deformable)B=floor
  if(!start||!A||!B)return
  stats.contacts++;stats.last=[A.name,B.name]
  if([A,B].some(o=>o.userData.body.mode==='kinematic'))stats.driven++
 }
 world.timestep=1/120;world.numSolverIterations=12;world.lengthUnit=1/doc.unit
 doc.root.updateMatrixWorld(true)
 const root=world.createRigidBody(R.RigidBodyDesc.fixed());bodies.set('',root)
 const floor={name:'Ground',userData:{body:{mode:'fixed'}}}
 if(doc.ground){
  const n=1/doc.unit,half=new V(1000*n,1000*n,1000*n),pos=new V()
  half[up]=n;pos[up]=-n
  world.createCollider(R.ColliderDesc.cuboid(...half.toArray()).setTranslation(...pos.toArray()),root)
 }
 try{
  for(const [id,o] of map){
   const b=o.userData.body;if(!b)continue
   const p=o.getWorldPosition(new V()),r=o.getWorldQuaternion(new Q())
   const controlled=robot?.active.has(o)
   const soft=!controlled&&b.mode==='dynamic'&&o.userData.deformable
   if(soft&&!canDeform(o))throw Error('Unsupported deformable mesh · '+o.name)
   const desc=controlled?R.RigidBodyDesc.kinematicPositionBased():b.mode==='fixed'?R.RigidBodyDesc.fixed():b.mode==='kinematic'?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic()
   desc.setTranslation(...p.toArray()).setRotation(r).setAngularDamping(.27).setLinearDamping(soft?0:.08)
   if(b.velocity)desc.setLinvel(...b.velocity)
   if(!controlled&&b.mode==='dynamic')desc.setCcdEnabled(true)
   const body=world.createRigidBody(desc)
   if(controlled||b.mode==='kinematic')drivers.push({o,body,p,r,nextP:p.clone(),nextQ:r.clone()})
   bodies.set(id,body)
   if(b.mode==='dynamic'&&!controlled)moving.push([o,body,o.position.clone(),o.quaternion.clone()])
   const {size,center,points}=bounds(o,b.shape==='hull')
   const gatedBody=b.mode==='kinematic'&&b.half&&o.userData.keys?.some(k=>k.s[0]<.001)
   if(b.half){size.fromArray(b.half).multiply(o.getWorldScale(new V()));size.set(Math.abs(size.x),Math.abs(size.y),Math.abs(size.z))}
   if(gatedBody)size.fromArray(b.half).multiply(o.parent.getWorldScale(new V()))
   if(b.offset)center.fromArray(b.offset).multiply((gatedBody?o.parent:o).getWorldScale(new V()))
   let shape=b.shape==='hull'&&points.length>=12?R.ColliderDesc.convexHull(new Float32Array(points)):null
   if(!shape)shape=(b.shape==='ball'?R.ColliderDesc.ball(Math.max(...size.toArray())):R.ColliderDesc.cuboid(...size.toArray())).setTranslation(...center.toArray())
   shape.setMass(Math.max(.001,b.mass??1)).setFriction(b.friction??.5).setRestitution(b.bounce??(soft?materialRestitution(soft):.1))
   if(soft)shape.setRestitutionCombineRule(R.CoefficientCombineRule.Max)
   const belt=o.userData.conveyor&&b.mode!=='dynamic'&&b.shape==='box'
   // Replace stationary friction with the driven surface's contact solver.
   if(belt)shape.setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min)
   shape.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
   const c=world.createCollider(shape,body)
   if(soft)deformables.set(id,deformableBody({object:o,body,collider:c,world,size,center,unit:doc.unit}))
   if(belt)transport.add(o,c,body)
   owners.set(c.handle,o)
   if(gatedBody){
    const show=()=>{const enabled=o.scale.x>=.99;if(enabled!==c.isEnabled())c.setEnabled(enabled)}
    show();gated.push(show)
   }
  }
  for(const o of map.values()){
   const j=o.userData.joint;if(!j?.enabled)continue
   const a=bodies.get(j.a||''),b=bodies.get(j.b||'')
   if(!a||!b||a===b||(!a.isDynamic()&&!b.isDynamic())||robot?.links.some(e=>e.o===o))continue
   const anchor=(id,p)=>v(p).multiply(map.get(id)?.getWorldScale(new V())||new V(1,1,1))
   const x=anchor(j.a,j.pos0),y=anchor(j.b,j.pos1),axis=new V();axis[(j.axis||'X').toLowerCase()]=1
   const qa=q(j.rot0),qb=q(j.rot1),dir=axis.clone().applyQuaternion(qa)
   const spec=j.type==='fixed'?R.JointData.fixed(x,qa,y,qb):j.type==='spherical'?R.JointData.spherical(x,y):j.type==='prismatic'?R.JointData.prismatic(x,y,dir):R.JointData.revoluteWithAxes(x,y,dir,axis.clone().applyQuaternion(qb))
   const joint=world.createImpulseJoint(spec,a,b,true)
   joint.setContactsEnabled(!!j.contact)
   if(joint.setLimits&&['prismatic','revolute'].includes(j.type)){
    // Both Rapier unit joints use their local X as the free axis. Preserve
    // the two *full* USD joint frames, including a rotated zero reference.
    const align=new Q().setFromUnitVectors(new V(1,0,0),axis)
    joint.setLocalFrame1(x,qa.multiply(align))
    joint.setLocalFrame2(y,qb.multiply(align))
    const unit=j.type==='prismatic'?1:Math.PI/180
    if(Number.isFinite(j.min)&&Number.isFinite(j.max))joint.setLimits(Math.min(j.min,j.max)*unit,Math.max(j.min,j.max)*unit)
    if(j.drive)joint.configureMotorPosition((j.target??0)*unit,j.stiffness??2400,j.damping??110)
   }
  }
 }catch(e){for(const soft of deformables.values())soft.dispose();events.free();world.free();throw e}
 const pos=new V(),rot=new Q(),worldRot=new Q()
 let acc=0
 return {
  stats,conveyors:transport.list,deformables,
  reset(){
   for(const [o,b,p,r] of moving){
    o.position.copy(p);o.quaternion.copy(r);o.updateWorldMatrix(true,false)
    b.setTranslation(o.getWorldPosition(new V()),true);b.setRotation(o.getWorldQuaternion(new Q()),true)
    b.setLinvel(new V(),true);b.setAngvel(new V(),true)
   }
   for(const {o,body} of drivers){
    body.setTranslation(o.getWorldPosition(new V()),true)
    body.setRotation(o.getWorldQuaternion(new Q()),true)
   }
   acc=0;stats.contacts=stats.driven=0;stats.last=[]
   for(const soft of deformables.values())soft.reset()
   transport.reset()
  },
  step(dt){
   acc+=Math.min(.1,dt)
   const count=Math.floor(acc/world.timestep)
   if(!count)return false
   for(const update of gated)update()
   for(const d of drivers){
    const p=d.body.translation(),r=d.body.rotation()
    d.p.copy(p);d.r.set(r.x,r.y,r.z,r.w)
    d.o.getWorldPosition(d.nextP);d.o.getWorldQuaternion(d.nextQ)
   }
   for(let i=1;i<=count;i++){
    for(const d of drivers){
     d.body.setNextKinematicTranslation(pos.lerpVectors(d.p,d.nextP,i/count))
     d.body.setNextKinematicRotation(rot.slerpQuaternions(d.r,d.nextQ,i/count))
    }
    world.step(events);events.drainCollisionEvents(contact)
    for(const soft of deformables.values())soft.step()
    transport.step()
    acc-=world.timestep
   }
   transport.finish(count*world.timestep)
   // Report visible body motion independently of the timeline and IK controls.
   // Compare local poses so the final step into sleep is still drawn.
   let changed=false
   for(const soft of deformables.values())if(soft.render())changed=true
   for(const [o,b] of moving){
    const p=b.translation(),r=b.rotation()
    o.parent.worldToLocal(pos.set(p.x,p.y,p.z))
    o.parent.getWorldQuaternion(rot).invert().multiply(worldRot.set(r.x,r.y,r.z,r.w))
    if(o.position.equals(pos)&&o.quaternion.equals(rot))continue
    o.position.copy(pos);o.quaternion.copy(rot)
    o.updateMatrixWorld(true)
    changed=true
   }
   return changed
  },
  stop(){
   for(const soft of deformables.values())soft.dispose()
   for(const [o,,p,r] of moving){o.position.copy(p);o.quaternion.copy(r);o.updateWorldMatrix(true,true)}
   transport.reset();events.free();world.free()
  }
 }
}
