import {Euler,Matrix4,Quaternion as Q,Vector3 as V} from 'three'

// Original cyclic motion for the two fitted MakeHuman skeletons. We solve in
// the glTF rest frame (+Y up, +Z forward) so the app may place, scale, turn
// and reparent a figure without changing the pose or baking new keyframes.
const periods={idle:5.6,walk:1.04,run:.72,wave:2.2,inspect:5.2,lift:6.8}
const tau=Math.PI*2,rad=tau/360
const {sin,cos,sqrt,acos,atan2}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
const ramp=(x,a,b)=>ease(clamp((x-a)/(b-a)))
const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
const mix=(a,b,u)=>a+(b-a)*u
const fraction=x=>x-Math.floor(x)
const xAxis=new V(1,0,0)
const rot=(x,y,z)=>new Q().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YZX'))
const pitch=x=>new Q().setFromAxisAngle(xAxis,x)
function local(bone,absolute,parent){
 bone.quaternion.copy(parent).invert().multiply(absolute)
}

// Rotate the bind upper arm and forearm into a common canonical frame. The
// elbow axis comes from the actual mesh (hands point forward in the A pose).
function align(v,pole){
 const y=v.clone().normalize(),z=new V().crossVectors(pole,y).normalize()
 const x=new V().crossVectors(y,z)
 return new Q().setFromAxisAngle(new V(0,0,1),Math.PI)
  .multiply(new Q().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).invert())
}
function side(rig,name,s){
 const part=k=>rig.getObjectByName(name+k)
 const hip=part('UpLeg'),knee=part('Leg'),foot=part('Foot')
 const shoulder=part('Shoulder'),arm=part('Arm'),elbow=part('ForeArm'),hand=part('Hand')
 const plane=new V().crossVectors(elbow.position,hand.position)
 const upper=align(elbow.position,plane),lower=align(hand.position,plane)
 // Contact landmarks in the fitted hand. The short and long skeletons have
 // different palm depths and fingertip positions in their rest frame.
 const full=hand.position.length()>.24
 const horizontal=pitch(-Math.PI/2).multiply(rot(0,0,s*18.5)).multiply(lower)
 const point=pitch(-Math.PI/2).multiply(rot(0,0,s*24.5)).multiply(lower)
 const fingertip=full?new V(.024433*s,-.132702,.135321):new V(.020229*s,-.121447,.103771)
 const landmarks={
  touch:{q:point,offset:fingertip},
  carry:{q:horizontal,offset:new V(-s*(full?.028:.024),.002,full?.105:.09).applyQuaternion(horizontal.clone().invert())},
  grip:{q:horizontal,offset:new V(-s*(full?.026:.023),.012,full?.096:.082).applyQuaternion(horizontal.clone().invert())}
 }
 const restWrist=hand.getWorldPosition(new V())
 return {s,hip,knee,foot,shoulder,arm,elbow,hand,upper,lower,landmarks,restWrist,
  humerus:elbow.position.length(),radius:hand.position.length(),
  thigh:knee.position.length(),shin:foot.position.length(),
  femur:knee.position.clone().normalize(),calf:foot.position.clone().normalize(),
  heel:part('Heel').position.clone(),tip:part('ToeBase').position.clone().add(part('ToeTip').position),
  origin:new V(),target:new V(),shoe:new Q()}
}
// The stance coordinate moves at precisely -gaitSpeed. During swing a
// cubic brings it forward by one stride with matching endpoint velocities.
// The support pivot changes from heel to toe while the sole is flat.
function contact(f,p,stride,run,lift,scale,gait,lateral){
 const stance=run?.36:.60,u=clamp((p-stance)/(1-stance))
 if(lateral){
  // Lead with the outside boot and close with the other. The extra half
  // step in stance width keeps the soles apart during double support.
  const step=stride*gait*.52
  const width=mix(.116,.083,gait)*scale+step*.25
  f.shoe.identity()
  f.target.set(f.s*width+lateral*step*(.30-p+ease(u)),gait*scale*.075*sin(Math.PI*u)**2-f.heel.y,0)
  return
 }
 const toe=run?pulse(p,.21,.465,.52,.78):pulse(p,.39,.66,.68,.825)
 const heel=run?pulse(p,.79,.955,1,1.10):pulse(p,.825,.965,1,1.1)
 const angle=stride?rad*gait*((run?52:33)*toe-(run?7:13)*(heel+1-ramp(p,0,.1))):0
 const h=sin(Math.PI*u)**2
 const height=stride?scale*gait*h*(run?.219*(1+.58*sin(tau*u)):.078*(1+.21*sin(tau*u))):0
 const z=stride*gait*((run?.119:.255)-p+ease(u))
 const width=(lift?.145:stride?mix(.116,run?.073:.088,gait):.116)*scale
 const pivot=angle>0?f.tip:f.heel
 f.shoe.setFromAxisAngle(xAxis,angle)
 f.target.copy(pivot).applyQuaternion(f.shoe).negate().add(pivot)
 f.target.x+=width*f.s
 f.target.y+=height-f.heel.y
 f.target.z+=z
}
function leg(f,pelvis,height,lift){
 const a=f.origin,b=f.target
 a.y+=height
 const line=new V().subVectors(b,a),d=line.length()
 line.divideScalar(d)
 const direction=new V(f.s*(lift?.18:.065),0,1)
 direction.addScaledVector(line,-direction.dot(line)).normalize()
 const x=(d*d+f.thigh**2-f.shin**2)/(2*d)
 const knee=a.clone().addScaledVector(line,x).addScaledVector(direction,sqrt(Math.max(0,f.thigh**2-x*x)))
 const upper=new Q().setFromUnitVectors(f.femur,new V().subVectors(knee,a).normalize())
 const lower=new Q().setFromUnitVectors(f.calf,new V().subVectors(b,knee).normalize())
 local(f.hip,upper,pelvis)
 local(f.knee,lower,upper)
 local(f.foot,f.shoe,lower)
}
function arms(f,chest,swing,run,wave,flourish,scan,carry,crouch,breath,gait){
 const {s,humerus:a,radius:b}=f
 const greeting=s<0?wave:0,inspect=s<0?scan:0
 const clavicle=chest.clone().multiply(rot(0,-s*(carry*8+inspect*10),s*(breath*.6+greeting*8+inspect*3)))
 local(f.shoulder,clavicle,chest)
 // Keep the hands outside the trouser pockets even on the narrower frame.
 let forward=-6+breath*1.1,flex=16+breath*2,spread=clamp((.513-a-b)/.07)*5+8,turn=0
 if(swing!==null){
  forward=mix(forward,(run?-12:-7)-(run?36:20)*swing,gait)
  flex=mix(flex,(run?83:27)-(run?14:10)*swing,gait)
  spread+=run?3*gait:0
  turn=-s*(run?14:4)*gait
 }
 if(carry){
  // Two-link solution in the sagittal plane. The imaginary part stays
  // between the hands when it is lowered to the work surface and lifted.
  const y=mix(.47,.87,crouch)*(a+b),z=mix(.61,.39,crouch)*(a+b)
  const bend=acos((y*y+z*z-a*a-b*b)/(2*a*b))
  const angle=atan2(z,y)-atan2(b*sin(bend),a+b*cos(bend))
  forward=mix(forward,angle/rad,carry)
  flex=mix(flex,bend/rad,carry)
  turn=-s*12*carry;spread+=carry*2
 }
 forward=mix(forward,36,inspect);flex=mix(flex,55,inspect)
 const joint=rot(-forward,turn,s*spread)
 if(greeting){
  joint.slerp(rot(0,13,-63).multiply(rot(-13,-67,0)),greeting)
  flex=mix(flex,106+12*flourish,greeting)
 }
 const elbow=joint.clone().multiply(pitch(-flex*rad))
 const hand=elbow.clone().multiply(pitch(rad*(4+5*inspect-12*greeting*flourish))).multiply(f.lower)
 joint.multiply(f.upper);elbow.multiply(f.lower)
 local(f.arm,joint,clavicle)
 local(f.elbow,elbow,joint)
 local(f.hand,hand,elbow)
}

// Set a point of the hand on a workpiece. Solve for the wrist at a fixed
// palm orientation, then the elbow in the outward/downward bending plane.
// The radius clamp keeps unreachable targets from stretching or flipping.
function reachArm(f,target,mode,weight){
 const {q,offset}=f.landmarks[mode]
 const start=f.arm.getWorldPosition(new V())
 const dir=target.clone().sub(offset.clone().applyQuaternion(q)).sub(start)
 const a=f.humerus,b=f.radius
 const d=Math.min((a+b)*.9998,Math.max((a+b)*.31,dir.length()))
 if(dir.lengthSq()<1e-12)dir.set(0,0,1)
 dir.normalize()
 const along=(a*a+d*d-b*b)/(2*d)
 const pole=new V(f.s*.5,-1,-.38)
 pole.addScaledVector(dir,-pole.dot(dir))
 if(pole.lengthSq()<1e-10)pole.crossVectors(dir,xAxis)
 const upper=dir.clone().multiplyScalar(along).addScaledVector(pole.normalize(),sqrt(Math.max(0,a*a-along*along)))
 const lower=dir.multiplyScalar(d).sub(upper)
 const plane=new V().crossVectors(upper,lower)
 const shoulder=f.shoulder.getWorldQuaternion(new Q())
 const arm=align(upper,plane).invert().multiply(f.upper)
 const forearm=align(lower,plane).invert().multiply(f.lower)
 f.arm.quaternion.slerp(shoulder.invert().multiply(arm),weight)
 f.elbow.quaternion.slerp(arm.invert().multiply(forearm),weight)
 f.hand.quaternion.slerp(forearm.invert().multiply(q),weight)
}

// MakeHuman hands have a single rigid wrist in the portable skeleton. For a
// vertical handle, add a small bind-space shape key. The four fingers close
// around the front of the bar and the thumb opposes them from behind.
function gripShape(f,index,part,clearance,palmClearance,baseClearance){
 const {q,offset}=f.landmarks.grip,inv=q.clone().invert()
 const p=new V(),n=new V(),up=new V(0,1,0)
 const {joints,source}=part,edits=[]
 const size=f.radius>.24?1:.85
 for(let i=0;i<part.n;i++){
  if(joints[4*i]!==index*16)continue
  const j=6*i
  p.fromArray(source,j).sub(f.restWrist).sub(offset).applyQuaternion(q)
  const z=p.z/size
  if(z<-.052)continue
  const edge=ramp(z,-.052,-.026)
  const thumb=ramp(p.y/size,.012,.042)*ramp(-p.x*f.s/size,-.033,-.006)*(1-ramp(z,.024,.054))
  const angle=Math.min(2.62,Math.max(0,z)/.035)*(1-thumb)
  const r=f.s*p.x+.019*ramp(z,.024,.1)*size-.012*thumb*size*edge
  const x=r*cos(angle),forward=Math.min(0,p.z)+r*sin(angle)-thumb*edge*(.031*size-Math.max(0,p.z)*.76)
  const d=Math.hypot(x,forward)
  const radius=.0186+palmClearance+clearance*ramp(p.y,.013,.039)+baseClearance*ramp(-p.y,.005,.026)
  const expand=d>1e-8?Math.max(1,radius/d):1
  p.set(f.s*x*expand,p.y-thumb*edge*.006,forward*expand)
   .applyQuaternion(inv).add(offset).add(f.restWrist)
  n.fromArray(source,j+3).applyQuaternion(q).applyAxisAngle(up,-f.s*angle).applyQuaternion(inv)
  edits.push(j,p.x,p.y,p.z,n.x,n.y,n.z)
 }
 return edits.length?new Float32Array(edits):null
}

export function makeMotion(rig){
 const bone=name=>rig.getObjectByName(name)
 const hips=bone('Hips'),spine=bone('Spine'),chest=bone('Chest'),neck=bone('Neck'),head=bone('Head')
 const rest=hips.position.clone(),feet=[side(rig,'Left',1),side(rig,'Right',-1)]
 const length=feet.reduce((sum,f)=>sum+f.thigh+f.shin,0)*.5
 const scale=length/.884
 const stride=action=>action==='walk'?length*1.52:action==='run'?length*2.39:0
 const period=action=>Object.hasOwn(periods,action)?periods[action]:periods.idle
 function pose(timeSeconds,action='idle',waveSeconds=-1,gait=1,sidestep=0){
  gait=clamp(gait)
  const lateral=action==='walk'?Math.sign(sidestep):0
  const p=fraction(timeSeconds/period(action)),t=p*period(action),phase=tau*p
  const distance=stride(action),run=action==='run',lift=action==='lift'
  const w=action==='wave'?t:waveSeconds
  const wave=pulse(w,0,.47,1.7,2.2),flourish=sin((w-.47)*tau*3/1.23)
  const crouch=lift?pulse(t,.38,1.68,1.93,3.2)+pulse(t,4.0,5.25,5.56,6.65):0
  const carry=lift?pulse(t,.28,1.55,5.66,6.68):0
  const glance=lift?pulse(t,0,.45,5.76,6.7):0
  const scan=action==='inspect'?pulse(t,1.05,2.04,3.28,4.1):0
  const turn=action==='inspect'?pulse(t,.12,.8,.99,1.74)*37-pulse(t,1.3,1.94,3.5,4.91)*32:0
  const breath=sin(phase*(action==='idle'||lift?2:1))
  const sway=distance?mix(sin(phase)*.54,sin(phase+.09),gait):sin(phase)*.54
  const yaw=distance?-(lateral?2:run?9:6)*cos(phase)*gait:turn*.12
  const lean=distance?mix(1,run?13:4,gait):1+scan*7+crouch*45
  const roll=(distance?mix(.8,1.9,gait):.8)*sway
  const pelvis=rot(lean*.53,yaw,roll)
  hips.quaternion.copy(pelvis)
  hips.position.copy(rest)
  hips.position.x+=scale*(run?.018:.029)*sway
  hips.position.z-=scale*.206*crouch
  // Two vertical cycles per stride. The running crest occurs inside the
  // flight phase, with downward acceleration near gravity at nominal size.
  const drop=.0008*breath+.403*crouch
  const bob=run?.067+.032*cos(2*phase-2.22):.032+.020*cos(2*phase-.39)
  hips.position.y-=scale*(distance?mix(drop,bob,gait):drop)
  if(lateral)hips.position.y-=scale*gait*(.033+.013*lateral*cos(phase-.31))
  for(const f of feet){
   contact(f,fraction(p+(f.s<0?.5:0)),distance,run,lift,scale,gait,lateral)
   f.origin.copy(f.hip.position).applyQuaternion(pelvis)
   f.origin.x+=hips.position.x;f.origin.z+=hips.position.z
   // Lower the pelvis if either target would hyperextend a knee. A smooth
   // minimum keeps the planted leg compliant as support changes sides.
   const span=(f.thigh+f.shin)*.998
   const available=span**2-(f.target.x-f.origin.x)**2-(f.target.z-f.origin.z)**2
   const limit=f.target.y-f.origin.y+sqrt(Math.max(0,available))
   const gap=hips.position.y-limit
   hips.position.y-=.5*(gap+sqrt(gap*gap+.000009))
  }
  for(const f of feet)leg(f,pelvis,hips.position.y,lift)
  const back=rot(.86*lean,.22*yaw+.27*turn,roll*.25)
  const torso=rot(lean-.86*breath,-yaw+.48*turn+wave*7,-roll*.77+wave*2)
  const look=3+scan*8+glance*15+crouch*7
  const gaze=rot(look+.7*breath,turn+2*sin(phase),roll*.18)
  const throat=torso.clone().slerp(gaze,.62)
  local(spine,back,pelvis);local(chest,torso,back);local(neck,throat,torso);local(head,gaze,throat)
  for(const f of feet)arms(f,torso,distance?f.s*cos(phase-.22):null,run,wave,flourish,scan,carry,crouch,breath,gait)
 }
 const limb=key=>feet[key==='left'?0:1]
 pose.shoulder=key=>limb(key).arm.getWorldPosition(new V())
 pose.hand=(key,mode='grip')=>{
  const f=limb(key)
  return f.hand.localToWorld(f.landmarks[mode].offset.clone())
 }
 pose.handOrientation=key=>{
  const f=limb(key)
  return f.hand.getWorldQuaternion(new Q()).multiply(f.landmarks.grip.q.clone().invert())
 }
 pose.gripShape=(side,index,part,profile)=>gripShape(limb(side),index,part,profile.clearance,profile.palmClearance,profile.baseClearance)
 pose.reach=({left,right,look,mode='grip',lean=0,weight=1,lookWeight=1})=>{
  if(lean){
   spine.quaternion.multiply(pitch(9*rad*clamp(lean)))
   chest.quaternion.multiply(pitch(6*rad*clamp(lean)))
  }
  if(look&&lookWeight){
   const dir=look.clone().sub(head.getWorldPosition(new V()))
   const yaw=Math.max(-1.18,Math.min(1.18,atan2(dir.x,dir.z)))
   const tilt=Math.max(-.57,Math.min(.83,atan2(-dir.y,Math.hypot(dir.x,dir.z))))
   const gaze=rot(tilt/rad,yaw/rad,0)
   const trunk=chest.getWorldQuaternion(new Q())
   const throat=trunk.clone().slerp(gaze,.54)
   neck.quaternion.slerp(trunk.invert().multiply(throat),clamp(lookWeight))
   head.quaternion.slerp(throat.invert().multiply(gaze),clamp(lookWeight))
  }
  if(left&&weight)reachArm(feet[0],left,mode,clamp(weight))
  if(right&&weight)reachArm(feet[1],right,mode,clamp(weight))
  rig.updateMatrixWorld(true)
 }
 pose.speed=action=>stride(action)/period(action)
 pose.period=period
 return pose
}
