import * as R from '@dimforge/rapier3d-compat'
import * as T from 'three'
let ready
const V=T.Vector3,Q=T.Quaternion
const v=a=>new V().fromArray(a),q=a=>a?new Q().fromArray(a):new Q()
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
export async function simulate(doc,map,robot=null){
 await (ready??=R.init())
 const up=doc.axis.toLowerCase(),gravity=new V()
 gravity[up]=-doc.gravity
 const world=new R.World(gravity),bodies=new Map(),moving=[]
 world.timestep=1/120;world.numSolverIterations=12;world.lengthUnit=1/doc.unit
 doc.root.updateMatrixWorld(true)
 const root=world.createRigidBody(R.RigidBodyDesc.fixed());bodies.set('',root)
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
   const desc=controlled?R.RigidBodyDesc.kinematicPositionBased():b.mode==='fixed'?R.RigidBodyDesc.fixed():b.mode==='kinematic'?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic()
   desc.setTranslation(...p.toArray()).setRotation(r).setAngularDamping(.27).setLinearDamping(.08)
   if(b.velocity)desc.setLinvel(...b.velocity)
   const body=world.createRigidBody(desc)
   bodies.set(id,body)
   if(b.mode==='dynamic'&&!controlled)moving.push([o,body,o.position.clone(),o.quaternion.clone()])
   const {size,center,points}=bounds(o,b.shape==='hull')
   let shape=b.shape==='hull'&&points.length>=12?R.ColliderDesc.convexHull(new Float32Array(points)):null
   if(!shape)shape=(b.shape==='ball'?R.ColliderDesc.ball(Math.max(...size.toArray())):R.ColliderDesc.cuboid(...size.toArray())).setTranslation(...center.toArray())
   shape.setMass(Math.max(.001,b.mass)).setFriction(b.friction).setRestitution(b.bounce)
   if(o.userData.part)shape.setCollisionGroups(0x00020001)
   world.createCollider(shape,body)
  }
  for(const o of map.values()){
   const j=o.userData.joint;if(!j?.enabled)continue
   const a=bodies.get(j.a),b=bodies.get(j.b)
   if(!a||!b||a===b||robot?.links.some(e=>e.o===o))continue
   const anchor=(id,p)=>v(p).multiply(map.get(id)?.getWorldScale(new V())||new V(1,1,1))
   const x=anchor(j.a,j.pos0),y=anchor(j.b,j.pos1),axis=new V();axis[j.axis.toLowerCase()]=1
   const qa=q(j.rot0),qb=q(j.rot1),dir=axis.clone().applyQuaternion(qa)
   const spec=j.type==='fixed'?R.JointData.fixed(x,qa,y,qb):j.type==='spherical'?R.JointData.spherical(x,y):j.type==='prismatic'?R.JointData.prismatic(x,y,dir):R.JointData.revoluteWithAxes(x,y,dir,axis.applyQuaternion(qb))
   const joint=world.createImpulseJoint(spec,a,b,true)
   joint.setContactsEnabled(!!j.contact)
   if(joint.setLimits&&['prismatic','revolute'].includes(j.type)){
    const unit=j.type==='prismatic'?1:Math.PI/180
    if(Number.isFinite(j.min)&&Number.isFinite(j.max))joint.setLimits(j.min*unit,j.max*unit)
    if(j.drive)joint.configureMotorPosition(j.target*unit,j.stiffness||2400,j.damping||110)
   }
  }
 }catch(e){world.free();throw e}
 let acc=0
 return {
  step(dt){
   if(robot)for(const o of robot.active){
    const rb=bodies.get(o.uuid)
    if(!rb)continue
    rb.setNextKinematicTranslation(o.getWorldPosition(new V()))
    rb.setNextKinematicRotation(o.getWorldQuaternion(new Q()))
   }
   acc+=Math.min(.066,dt)
   while(acc>=world.timestep){world.step();acc-=world.timestep}
   for(const [o,b] of moving){
    const p=b.translation(),r=b.rotation()
    o.position.copy(o.parent.worldToLocal(new V(p.x,p.y,p.z)))
    o.quaternion.copy(o.parent.getWorldQuaternion(new Q()).invert()).multiply(new Q(r.x,r.y,r.z,r.w))
    o.updateMatrixWorld(true)
   }
  },
  stop(){for(const [o,,p,r] of moving){o.position.copy(p);o.quaternion.copy(r)}world.free()}
 }
}
