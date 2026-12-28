import {clampPose} from '../../physics/clamp.js'

// Midpoint of the two opposed grippers, expressed in the G2 base frame.
// The same physical point on the A01 is the centre of its tiller grips.
export const truckHitch={
 localAnchor:[.501765,.19884,1.063488],
 localRotation:[0,0,Math.SQRT1_2,Math.SQRT1_2],
 point:[.24384,.913235,1.10431]
}
const pi=Math.PI,sin=Math.sin,cos=Math.cos
const yaw=q=>2*Math.atan2(q[2],q[3])
const wrap=a=>Math.atan2(sin(a),cos(a))
export function hitchPose(driver){
 const [x,y,z,theta]=driver
 const anchor={position:[x,y,z],quaternion:[0,0,sin(theta/2),cos(theta/2)]}
 const {position,quaternion}=clampPose({anchor,...truckHitch})
 return [...position,yaw(quaternion)]
}

// Body twist on each authored interval, expressed in the body frame.
// Use the arc, not the chord, to integrate the rolling distance. At a
// standstill on the A01 load axle the two support wheels counter-rotate.
function twist(a,b){
 const da=wrap(yaw(b.q)-yaw(a.q)),mid=yaw(a.q)+da*.5
 const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],arc=Math.abs(da)<1e-8?1:da/(2*sin(da/2))
 return {from:a.frame,to:b.frame,da,u:arc*(dx*cos(mid)+dy*sin(mid)),v:arc*(dy*cos(mid)-dx*sin(mid))}
}
function key(o,frame,q){
 const list=o.userData.keys
 if(list.length&&list.at(-1).frame===frame)list.pop()
 list.push({frame,p:o.position.toArray(),q,s:[1,1,1]})
}
function spin(o,axis,frame,angle){
 const s=sin(angle*.5),c=cos(angle*.5)
 key(o,frame,axis==='x'?[s,0,0,c]:[0,s,0,c])
}
// Geometric contact with the slab joints, the seven-millimetre AMR lane
// and its raised boundary marks. Allow 0.4 mm for the painted dock lines.
export function wheelRoad(y,r,angle=pi/2,width=0){
 const distance=Math.abs(y+5.94)
 if(distance>2.10)return .0024
 const lateral=width*Math.abs(cos(angle)),forward=Math.abs(sin(angle))
 function contact(d,h){
  if(d<=lateral)return h
  if(d>=lateral+r*forward)return 0
  return h+Math.sqrt(r*r-((d-lateral)/forward)**2)-r
 }
 return .0004+Math.max(.002,contact(distance-1.99,.007),contact(Math.min(Math.abs(y+4.04),Math.abs(y+7.85))-.036,.016))
}
function followFloor(pivot,keys){
 const angles=pivot.userData.keys||[]
 const {x,y}=pivot.position,{radius,axis,steer}=pivot.userData.wheel
 const width=axis==='y'?.038:steer?.040:.049
 const out=[]
 let index=0
 function add(frame,worldY,angle,bodyZ){
  while(index<angles.length&&angles[index].frame<frame)index++
  const b=angles[index],a=angles[Math.max(index-1,0)]
  const heading=!b?0:a===b?yaw(a.q):yaw(a.q)+(yaw(b.q)-yaw(a.q))*(frame-a.frame)/(b.frame-a.frame)
  const level=radius+wheelRoad(worldY,radius,angle+heading+(axis==='x'?-pi/2:0),width)-bodyZ
  const hold=out.at(-1)
  const still=hold&&Math.abs(hold.p[2]-level)<1e-8&&Math.abs(hold.q[2]-sin(.5*heading))<1e-8
  if(still&&out.length>1&&Math.abs(out.at(-2).p[2]-level)<1e-8&&Math.abs(out.at(-2).q[2]-sin(.5*heading))<1e-8)out.pop()
  out.push({frame,p:[x,y,level],q:[0,0,sin(.5*heading),cos(.5*heading)],s:[1,1,1]})
 }
 for(let i=1;i<keys.length;i++){
  const a=keys[i-1],b=keys[i],start=yaw(a.q),da=wrap(yaw(b.q)-start)
  const dt=b.frame-a.frame
  const samples=Math.max(1,Math.ceil(dt*(Math.abs(a.p[1]-b.p[1])>1e-6||Math.abs(da)>1e-6?8:2)))
  for(let n=i===1?0:1;n<=samples;n++){
   const u=n/samples,angle=start+u*da
   add(a.frame+dt*u,a.p[1]+u*(b.p[1]-a.p[1])+x*sin(angle)+y*cos(angle),angle,a.p[2]+u*(b.p[2]-a.p[2]))
  }
 }
 pivot.userData.keys=out
 pivot.position.fromArray(out[0].p)
}
function rollingTrack(pivot,motions,start,end){
 const wheel=pivot.children.find(o=>o.userData.rolling)
 if(!wheel)return
 const {radius,axis,steer}=pivot.userData.wheel
 const {x,y}=pivot.position
 wheel.userData.keys=[]
 if(steer)pivot.userData.keys=[]
 let heading=0,roll=0,last=start
 spin(wheel,axis,start,0)
 if(steer)key(pivot,start,[0,0,0,1])
 for(const {from,to,da,u,v} of motions){
  const dx=u-y*da,dy=v+x*da
  if(Math.hypot(dx,dy)<1e-9)continue
  // G2 rolls along local +X. The truck has axle pins along X and rolls
  // along -Y. Reverse the wheel instead of turning its mount by 180°.
  const forward=axis==='x'?-dy:dx,left=axis==='x'?dx:dy
  if(steer){
   const next=wrap(Math.atan2(left,forward)*2)*.5
   if(Math.abs(next-heading)>1e-6){
    const begin=Math.max(last,from-6),steps=begin<from?12:1
    for(let i=0;i<=steps;i++){
     const t=i/steps,a=(heading+(next-heading)*t*t*(3-2*t))*.5
     key(pivot,begin+t*(from-begin),[0,0,sin(a),cos(a)])
    }
    heading=next
   }
  }
  const step=(forward*cos(heading)+left*sin(heading))/radius
  if(last<from)spin(wheel,axis,from,roll)
  // Keep each angular increment small for USD matrix interpolation too.
  const count=Math.max(1,Math.ceil(Math.abs(step)/.32))
  for(let i=1;i<=count;i++)spin(wheel,axis,from+(to-from)*i/count,roll+step*i/count)
  roll+=step;last=to
 }
 if(last<end)spin(wheel,axis,end,roll)
 if(steer)key(pivot,end,[0,0,sin(heading*.5),cos(heading*.5)])
}

// Shared by the two pallet cells and by other routes using a clone of A01.
export function animateStackerWheels(vehicle,follow=false){
 const keys=vehicle.userData.keys
 if(!keys?.length)return
 const motions=[]
 for(let i=1;i<keys.length;i++){
  const t=twist(keys[i-1],keys[i])
  if(Math.abs(t.u)+Math.abs(t.v)+Math.abs(t.da)>1e-9)motions.push(t)
 }
 for(const pivot of vehicle.children)if(pivot.userData.wheel){
  // A cloned A01 may have been posed on a different road at the time.
  delete pivot.userData.keys
  pivot.position.z=pivot.userData.wheel.z
  pivot.quaternion.identity()
  rollingTrack(pivot,motions,keys[0].frame,keys.at(-1).frame)
  if(follow&&keys.length>1)followFloor(pivot,keys)
 }
}
