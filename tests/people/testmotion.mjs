import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector3,Quaternion} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeMotion} from '../../src/people/person-motion.js'
import {createPerson,handPoint,handPose,posePerson,reachPerson,shoulderPoint} from '../../src/people/person.js'

const V=Vector3,eps=1e-6
for(const name of ['operario','operaria']){
 const bytes=readFileSync(new URL('../../assets/people/'+name+'.glb',import.meta.url))
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 const pose=makeMotion(scene),bone=k=>scene.getObjectByName(k)
 const point=k=>new V().setFromMatrixPosition(bone(k).matrixWorld)
 const bones=[],sole=[],sides=['Left','Right']
 scene.traverse(o=>{
  if(o.isBone)bones.push(o)
  if(!o.isSkinnedMesh)return
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)<eps)sole.push({mesh:o,i})
 })
 assert.ok(bones.length>=25&&sole.length>50)
 const position=new V(),speed=pose.speed('walk'),sprint=pose.speed('run')
 assert.ok(speed>1.05&&speed<1.6&&sprint>2.45&&sprint<3.6)
 const sample=(t,action,gesture)=>{pose(t,action,gesture);scene.updateMatrixWorld(true)}
 const angles=()=>bones.map(b=>b.quaternion.clone())
 let floor=0,slip=0
 for(const action of ['idle','walk','run','wave','inspect','lift']){
  const period=pose.period(action),rate=pose.speed(action)
  const last={},swings=new Set()
  let maxFoot=0,minKnee=180,maxKnee=0,low=10,high=0,turn=0,reach=0
  let previous=null,prevHeight,prevVelocity
  for(let i=0;i<=200;i++){
   const t=i*period/200
   sample(t,action)
   assert.ok(scene.position.length()<eps)
   const y=point('Hips').y,dt=period/200
   if(prevHeight!=null){
    const velocity=(y-prevHeight)/dt
    // Detect a reach clamp snapping the pelvis down at footfall.
    if(prevVelocity!=null)assert.ok(Math.abs((velocity-prevVelocity)/dt)<(action==='run'?11:5))
    prevVelocity=velocity
   }
   prevHeight=y
   for(const [j,bone] of bones.entries()){
    assert.ok(Math.abs(bone.quaternion.length()-1)<eps)
    if(previous)assert.ok(bone.quaternion.angleTo(previous[j])<.4,action+' · '+bone.name)
   }
   previous=angles()
   const wrist=point('RightHand')
   assert.ok(wrist.x<-.05&&point('LeftHand').x>.05)
   low=Math.min(low,wrist.y);high=Math.max(high,wrist.y);reach=Math.max(reach,wrist.z)
   turn=Math.max(turn,new V(0,0,1).applyQuaternion(bone('Head').getWorldQuaternion(new Quaternion())).x)
   let h=Infinity
   for(const side of sides){
    const knee=point(side+'Leg')
    const angle=180-point(side+'UpLeg').sub(knee).angleTo(point(side+'Foot').sub(knee))*180/Math.PI
    minKnee=Math.min(minKnee,angle);maxKnee=Math.max(maxKnee,angle)
    let foot=Infinity
    for(const marker of [side+'Heel',side+'ToeTip']){
     const p=point(marker)
     foot=Math.min(foot,p.y)
     // Undo the treadmill in the test. A planted heel/toe should then
     // have zero velocity, even as the pelvis rotates above that point.
     p.z+=rate*t
     if(last[marker]?.y<eps&&p.y<eps)slip=Math.max(slip,p.distanceTo(last[marker]))
     last[marker]=p
    }
    if(foot>.03)swings.add(side)
    h=Math.min(h,foot)
   }
   maxFoot=Math.max(h,maxFoot)
   // Verify the actual vertices of the skinned outsoles against the model.
   let visualMin=Infinity
   for(const {mesh,i} of sole){
    position.fromBufferAttribute(mesh.geometry.attributes.position,i)
    mesh.applyBoneTransform(i,position)
    visualMin=Math.min(visualMin,position.y)
   }
   floor=Math.min(floor,visualMin)
   assert.ok(Math.abs(h-visualMin)<eps,'Boot and support marker disagree')
  }
  assert.ok(minKnee>5&&maxKnee<135)
  assert.equal(swings.size,rate?2:0)
  if(action==='run')assert.ok(maxFoot>.01)
  else assert.ok(maxFoot<eps)
  if(action==='wave')assert.ok(high>1.44)
  if(action==='lift')assert.ok(low<.5&&high>1.09&&maxKnee>95)
  if(action==='inspect')assert.ok(turn>.55&&reach>.41)
  sample(-.15*period,action)
  const reverse=angles(),hip=point('Hips')
  sample(.85*period,action)
  assert.ok(hip.distanceTo(point('Hips'))<eps)
  assert.ok(angles().every((q,i)=>q.angleTo(reverse[i])<eps))
 }
 assert.ok(floor>-eps&&slip<eps)
 // In a shared session a visitor can greet while walking. Arm movement
 // should leave both contact points and the gait phase intact.
 sample(.412,'walk')
 const foot=point('LeftFoot'),hand=point('RightHand')
 sample(.412,'walk',.61)
 assert.ok(foot.distanceTo(point('LeftFoot'))<eps)
 assert.ok(point('RightHand').y>hand.y+.36)
 for(const sign of [-1,1]){
  let prior={}
  for(let i=0;i<120;i++){
   const t=i*pose.period('walk')/120
   pose(t,'walk',-1,1,sign);scene.updateMatrixWorld(true)
   const l=point('LeftHeel'),r=point('RightHeel')
   assert.ok(l.x-r.x>.142)
   for(const [key,p] of [['left',l],['right',r]]){
    p.x+=sign*.52*pose.speed('walk')*t
    if(p.y<eps&&prior[key]?.y<eps)assert.ok(prior[key].distanceTo(p)<eps)
    prior[key]=p
   }
  }
 }
 console.log(name,'· 6 procedural actions · walk/run',speed.toFixed(2),sprint.toFixed(2),'m/s · sole & planted drift < 1 µm')
}

// Test the world-space API with the three working fixtures and with a
// rotated, translated parent. Check vertices in addition to the anchors.
for(const sex of ['male','female']){
 const person=await createPerson({sex,height:1.74,action:'walk'})
 const frame=new Group()
 frame.position.set(1,-2,.42);frame.rotation.z=.64;frame.scale.setScalar(.85)
 frame.add(person)
 person.position.set(1.7,-.5,.1);person.rotation.z=-1.24
 const local=v=>person.worldToLocal(v)
 const world=v=>person.localToWorld(v)
 const left=new V(),right=new V()
 for(const [mode,x,y,z] of [['touch',.15,-.48,1.37],['carry',.15,-.36,1.023],['carry',.15,-.335,1.16],['grip',.1295,-.447,1.106]]){
  world(left.set(x,y,z));world(right.set(-x,y,z))
  const task={left,right,mode,look:world(new V(0,y,z)),lean:.48,gait:0}
  posePerson(person,.4,-1,1/24,task)
  for(const [key,p] of [['left',left],['right',right]]){
   assert.ok(handPoint(person,key).distanceTo(p)<eps)
   const {position,quaternion}=handPose(person,key)
   assert.ok(position.distanceTo(p)<eps&&Math.abs(quaternion.length()-1)<eps)
   assert.ok(shoulderPoint(person,key).distanceTo(p)<.5)
  }
  let near=Infinity
  const v=new V()
  for(const mesh of person.children){
   const positions=mesh.geometry.attributes.position
   for(let i=0;i<positions.count;i++){
    v.fromBufferAttribute(positions,i)
    const dx=Math.abs(v.x)-x,dy=v.y-y,dz=v.z-z
    if(mode==='touch')near=Math.min(near,Math.hypot(dx,dy,dz))
    if(mode==='carry'&&Math.abs(dy)<.08&&Math.abs(dz)<.028)near=Math.min(near,dx)
    if(mode==='grip'&&Math.abs(dz)<.058)near=Math.min(near,Math.hypot(dx,dy))
   }
  }
  if(mode==='touch')assert.ok(near<.00001)
  if(mode==='carry')assert.ok(near>=0&&near<.004)
  if(mode==='grip')assert.ok(near>=.0175&&near<.019)
  // A second pass must replace the first instead of accumulating lean.
  reachPerson(person,task)
  assert.ok(handPoint(person).distanceTo(right)<eps)
  if(mode==='grip')for(const sidestep of [-1,0,1])for(let i=0;i<27;i++){
   posePerson(person,i/24,-1,1/24,{...task,lean:.18,gait:1,sidestep})
   assert.ok(handPoint(person).distanceTo(right)<eps)
   assert.ok(handPoint(person,'left').distanceTo(left)<eps)
  }
 }
 posePerson(person,0)
 const resting=handPoint(person)
 assert.throws(()=>reachPerson(person,{left:new V(1,Infinity,0)}))
 assert.throws(()=>reachPerson(person,{weight:NaN}))
 assert.throws(()=>handPoint(person,'unknown'))
 const farPoint=world(new V(0,-5,1.2))
 reachPerson(person,{right:farPoint,weight:0})
 assert.ok(handPoint(person).distanceTo(resting)<eps)
 reachPerson(person,{right:farPoint})
 assert.ok(local(handPoint(person)).y>-.8)
 posePerson(person,0)
 assert.ok(handPoint(person).distanceTo(resting)<eps)
 console.log(sex,'· screen, billet, grip, side steps and hand orientation OK')
}
