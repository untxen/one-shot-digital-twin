// Volume-conserving height field for the upright 62 L vessel, in SI units.
// It resolves 2-D gravity waves and reflections. A depth-integrated model
// cannot represent overturning waves, entrained air or spray as a 3-D CFD
// simulation would. Airborne drops are drawn by the separate particle layer.
const radius=.236,area=Math.PI*radius**2,depth=.062/area,g=9.81,tau=2*Math.PI
// Match the dominant mode of the deep cylindrical tank instead of using its
// full liquid depth as the shallow-water wave speed parameter. See Dodge,
// Eq. 1.41 and Table 3.2 at https://www2.swri.org/www2/fluid-slosh/dodge-sp-106-update.pdf#page=54
const k=1.84118/radius,effective=Math.tanh(k*depth)/k
const frequency=Math.sqrt(g*effective)*k/tau
const cells=31,pitch=2*radius/cells,row=cells+4,slots=row*row,mid=(row-1)/2
const low=-.21,high=.476-depth,maxSpeed=1.65
const sq=x=>x*x,round=x=>Math.round(x*1000)/1000
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const array=()=>new Float64Array(slots)

// Evaluate the effective depth D(h)=tanh(kh)/k at the actual local depth.
// In deep areas D saturates instead of letting the highest part of a wave
// overtake its foot like a shallow bore. D'(h) controls the kinetic head.
// Tabulate this smooth response to keep the nonlinear solve cheap.
const bin=512/(high-low)
const layerTable=Float64Array.from({length:514},(_,i)=>Math.tanh(k*(depth+low+i/bin))/k)

// Grid axes remain parallel to the room. A circular wall rotating about its
// centre imposes no normal velocity. This avoids artificial angular entrainment.
function domain(){
 const active=[],east=[],north=[],ghost=[],mask=new Uint8Array(slots)
 for(let y=-mid+1;y<mid;y++)for(let x=-mid+1;x<mid;x++){
  if(sq(x)+sq(y)>sq(cells/2))continue
  const i=(mid+y)*row+mid+x
  active.push(i);mask[i]=1
 }
 for(const i of active){
  if(mask[i+1])east.push(i)
  if(mask[i+row])north.push(i)
 }
 // At the wall, extend the surface along the circular normal with a compact
 // weighted stencil instead of duplicating a single staircase cell. These
 // samples only support reconstruction. No mass crosses a boundary face.
 for(let i=0;i<slots;i++)if(!mask[i]){
  const u=i%row-mid,v=Math.floor(i/row)-mid,r=Math.hypot(u,v)
  if(r>cells/2+3)continue
  const s=(cells/2-.4)/r,x=u*s,y=v*s
  const stencil=[]
  let total=0
  for(const a of active){
   const d=sq(a%row-mid-x)+sq(Math.floor(a/row)-mid-y)
   if(d>=6.25)continue
   const w=sq(1-d/6.25)*(1-d/6.25)
   stencil.push(a,w);total+=w
  }
  for(let n=1;n<stencil.length;n+=2)stencil[n]/=total
  ghost.push({i,stencil})
 }
 return {active:Int16Array.from(active),east:Int16Array.from(east),north:Int16Array.from(north),ghost}
}
const {active,east,north,ghost}=domain()

function integrate(fps){
 // Velocity and volume flux live on faces of a staggered grid. Omitted
 // boundary faces are impermeable. The timestep includes a margin for
 // nonlinear transport in addition to the characteristic wave speed.
 const c=Math.sqrt(g/k),transport=1-sq(k*layerTable[0])
 const steps=Math.ceil((c+transport*maxSpeed)/(.56*pitch*fps))
 const dt=1/(steps*fps),ratio=dt/pitch,drag=Math.exp(-1.65*dt)
 const diffusion=.0018*dt/(pitch*pitch)
 let height=array(),next=array()
 const u=array(),v=array(),fx=array(),fy=array(),head=array(),layer=array(),send=array(),receive=array()
 function flux(edges,offset,velocity,transfer,acc){
  const slope=acc*pitch/g
  for(let n=0;n<edges.length;n++){
   const i=edges[n],j=i+offset
   const speed=drag*(velocity[i]+ratio*(head[i]-head[j])-dt*acc)
   velocity[i]=clamp(speed,-maxSpeed,maxSpeed)
   const water=.5*(layer[i]+layer[j])
   transfer[i]=ratio*velocity[i]*water+diffusion*(height[i]-height[j]-slope)
  }
 }
 // Limit excess flux at the lid or a deep trough by locally returning it
 // to the donor, never by clipping heights (which would alter the volume).
 function correct(edges,offset,transfer,velocity){
  for(let n=0;n<edges.length;n++){
   const i=edges[n],j=i+offset,d=transfer[i]
   const f=d>0?Math.min(send[i],receive[j]):Math.min(send[j],receive[i])
   if(f<1){
    const excess=d*(1-f)
    next[i]+=excess;next[j]-=excess
    velocity[i]*=f
   }
  }
 }
 function advance(p,q){
  // Nonlinear pressure head and the changing active layer couple the two
  // horizontal modes. Diffusion smooths grid-scale waves, not a steady slope.
  for(let step=0;step<steps;step++){
   const alpha=(step+.5)/steps,ax=p.ax+alpha*(q.ax-p.ax),ay=p.ay+alpha*(q.ay-p.ay)
   for(let n=0;n<active.length;n++){
    const i=active[n]
    const t=(height[i]-low)*bin,j=t|0
    layer[i]=layerTable[j]+(t-j)*(layerTable[j+1]-layerTable[j])
    head[i]=g*height[i]+.125*(1-sq(k*layer[i]))*(sq(u[i]+u[i-1])+sq(v[i]+v[i-row]))
   }
   flux(east,1,u,fx,ax);flux(north,row,v,fy,ay)
   let limited=false
   for(let n=0;n<active.length;n++){
    const i=active[n]
    const z=height[i]+(fx[i-1]-fx[i])+(fy[i-row]-fy[i])
    next[i]=z
    if(z>high||z<low)limited=true
   }
   if(limited){
    for(let n=0;n<active.length;n++){
     const i=active[n]
     const a=fx[i],b=-fx[i-1],c=fy[i],d=-fy[i-row]
     const out=Math.max(a,0)+Math.max(b,0)+Math.max(c,0)+Math.max(d,0)
     const incoming=Math.max(-a,0)+Math.max(-b,0)+Math.max(-c,0)+Math.max(-d,0)
     send[i]=out?clamp((height[i]-low)/out,0,1):1
     receive[i]=incoming?clamp((high-height[i])/incoming,0,1):1
    }
    correct(east,1,fx,u);correct(north,row,fy,v)
   }
   const old=height;height=next;next=old
  }
 }
 function snapshot(){
  const z=new Float32Array(slots)
  let min=Infinity,max=-Infinity,total=0
  for(let n=0;n<active.length;n++){
   const i=active[n],h=height[i]+depth
   z[i]=h;min=Math.min(min,h);max=Math.max(max,h);total+=h
  }
  for(const {i,stencil} of ghost){
   let h=0
   for(let n=0;n<stencil.length;n+=2)h+=z[stencil[n]]*stencil[n+1]
   z[i]=h
  }
  return {z,min,max,volume:total*area*1000/active.length}
 }
 return {advance,snapshot,steps}
}

// Tensor cubic B-spline reconstruction. All 16 weights are nonnegative,
// so smoothing sub-cell structure cannot drive the water through the lid.
function cubic(a,b,c,d,s){
 const t=1-s
 return (a*t*t*t+b*(4-s*s*(6-3*s))+c*(4-t*t*(6-3*t))+d*s*s*s)/6
}

// Monotone Hermite reconstruction gives a continuous vertical speed at
// integer frames, including the loop boundary. Extrema stay at rest.
function tangent(a,b){return a*b>0?2*a*b/(a+b):0}

function motion(at,frames,fps){
 const poses=Array.from({length:frames+1},(_,i)=>at(i))
 const first=poses[0],last=poses[frames]
 const loop=Math.hypot(last.x-first.x,last.y-first.y)<1e-7&&Math.cos((first.yaw||0)-(last.yaw||0))>.999999
 const values=poses.map((p,i)=>{
  const a=poses[i===0?(loop?frames-1:0):i-1],b=poses[i===frames?(loop?1:frames):i+1]
  const end=!loop&&(i===0||i===frames)
  const rawX=end?0:(a.x-2*p.x+b.x)*fps*fps,rawY=end?0:(a.y-2*p.y+b.y)*fps*fps
  // Bound discontinuities such as scrubbing across a teleport.
  const norm=Math.hypot(rawX,rawY),gain=norm<1e-8?0:Math.min(1,12/norm)
  const yaw=p.yaw||0
  return {c:Math.cos(yaw),s:Math.sin(yaw),ax:rawX*gain,ay:rawY*gain,
   speed:Math.hypot(b.x-a.x,b.y-a.y)*fps/(end?1:2)}
 })
 return {loop,values}
}

// Return height above the inside floor. Authoring once gives identical waves
// in real time, slow motion, paused seeks and sampling for OpenUSD export.
export function solveTank(at,{frames=240,fps=24}={}){
 if(!Number.isInteger(frames)||frames<2||!(fps>0&&Number.isFinite(fps)))throw Error('Ciclo de cuba inválido')
 const {loop,values}=motion(at,frames,fps)
 const sim=integrate(fps),states=[]
 function step(i){sim.advance(values[i],values[i+1])}
 if(loop)for(let i=Math.max(0,frames-Math.ceil(5*fps));i<frames;i++)step(i)
 for(let f=0;f<=frames;f++){
  states.push(loop&&f===frames?states[0]:sim.snapshot())
  if(f<frames)step(f)
 }
 const time=f=>loop?((f%frames)+frames)%frames:clamp(f,0,frames)
 function read(i,x,y){
  const {c,s}=values[i],z=states[i].z
  const u=mid+(x*c-y*s)/pitch,v=mid+(y*c+x*s)/pitch
  const ix=Math.floor(u),iy=Math.floor(v),a=u-ix,b=v-iy,j=ix+row*iy
  return cubic(
   cubic(z[j-row-1],z[j-row],z[j-row+1],z[j-row+2],a),
   cubic(z[j-1],z[j],z[j+1],z[j+2],a),
   cubic(z[j+row-1],z[j+row],z[j+row+1],z[j+row+2],a),
   cubic(z[j+2*row-1],z[j+2*row],z[j+2*row+1],z[j+2*row+2],a),b)
 }
 function sample(frame,x,y){
  const r=x*x+y*y
  if(r>radius*radius){const d=radius/Math.sqrt(r);x*=d;y*=d}
  const t=time(frame),i=Math.floor(t),a=read(i,x,y)
  if(t===i)return a
  const b=read(i+1,x,y),s=t-i,d=b-a
  const m=tangent(a-read(i?i-1:loop?frames-1:0,x,y),d)
  const n=tangent(d,read(i+2<=frames?i+2:loop?1:frames,x,y)-b)
  return a+s*(m+s*(3*d-2*m-n+s*(m+n-2*d)))
 }
 function info(frame){
  const t=time(frame),i=Math.floor(t),j=Math.ceil(t)
  const mix=(a,b)=>a+(b-a)*(t-i),p=values[i],q=values[j]
  const c=mix(p.c,q.c),s=mix(p.s,q.s),ax=mix(p.ax,q.ax),ay=mix(p.ay,q.ay)
  const a=states[i],b=states[j],crest=mix(a.max,b.max),trough=mix(a.min,b.min)
  const litres=round(mix(a.volume,b.volume))
  return {litres,kg:litres,level:round(depth*1000),crest:round(crest*1000),trough:round(trough*1000),
   rise:round((crest-depth)*1000),angle:round(Math.atan2(crest-trough,2*radius)*360/tau),
   dx:round(500*(sample(t,radius,0)-sample(t,-radius,0))),dy:round(500*(sample(t,0,radius)-sample(t,0,-radius))),
   ax:round(c*ax+s*ay),ay:round(c*ay-s*ax),speed:round(mix(p.speed,q.speed)),frequency:round(frequency),jet:0}
 }
 return {sample,at:info,steps:sim.steps,cells,volume:frame=>states[Math.round(time(frame))].volume}
}
