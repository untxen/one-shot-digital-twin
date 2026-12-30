// Axisymmetric solid elements. A material point (r,z) maps to (a(z)*r,u(z)).
// Linear nodal fields a and u support nonuniform bulging, compression and
// shear. The contact solve acts on the end nodes, not on the render mesh.
const gravity=9.81,Hz=120*80,dt=1/Hz,duration=3
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))

export function createSoftTrial({mode='ball',height=.65,mass=.45,stiffness=.48,damping=.18}={}){
 if(!['ball','bumper'].includes(mode))throw RangeError('Unknown soft body')
 if(![height,mass,stiffness,damping].every(Number.isFinite))throw RangeError('Invalid material parameters')
 height=clamp(height,.1,1.2);mass=clamp(mass,.2,3)
 stiffness=clamp(stiffness,0,1);damping=clamp(damping,0,1)
 const ball=mode==='ball',R=ball?.12:.14,H=ball?2*R:.18,n=ball?12:10,h=H/n
 const volume=Math.PI*R*R*H*(ball?2/3:1),bodyMass=ball?mass:.42
 const density=bodyMass/volume,energy=mass*gravity*height
 // Effective material presets for an educational simulation. G and K in Pa.
 const G=(ball?410:190)*22**stiffness,K=7*G
 const freq=Math.sqrt(3*G*volume/(H*H*mass)),viscosity=(ball?.78:1.55)*damping/freq
 const hardening=ball?3e6:1.5e6
 const array=()=>new Float64Array(n+1)
 const u=array(),a=array().fill(1),v=array(),w=array(),fz=array(),fa=array()
 const m=array(),inertia=array(),V=array(),shear=array(),strain=array()
 const diagonal=array(),off=array(),pivot=array(),rhs=array(),radialDrag=array(),reaction=array()
 for(let i=0;i<=n;i++)u[i]=(ball?height:0)+h*i
 for(let i=0;i<n;i++){
  // Integrate area and radial second moment using the undeformed section.
  const c=(i+.5)*h-R
  const rr=ball?R*R-c*c-h*h/12:R*R
  V[i]=Math.PI*rr*h
  const second=V[i]*rr/2
  shear[i]=G*second/(h*h)
  for(let j=i;j<=i+1;j++){
   m[j]+=density*V[i]/2
   inertia[j]+=density*second/2
   radialDrag[j]+=dt*G*V[i]*viscosity
  }
  off[i]=-dt*3*G*V[i]*viscosity/(h*h)
 }
 // Implicit Kelvin-Voigt damping. Factor the tridiagonal axial system once.
 for(let i=0;i<=n;i++){
  const fixed=!ball&&!i
  diagonal[i]=fixed?1:m[i]-(i?off[i-1]:0)-off[i]+(i?off[i-1]*pivot[i-1]:0)
  pivot[i]=fixed?0:-off[i]/diagonal[i]
  // Velocity response to a unit normal impulse, including the damping solve.
  reaction[i]=((i===(ball?0:n)?1:0)-(i?off[i-1]*reaction[i-1]:0))/diagonal[i]
 }
 for(let i=n-1;i>=0;i--)reaction[i]+=pivot[i]*reaction[i+1]
 let tick=0,remainder=0,ramZ=ball?null:H+height,ramSpeed=0
 let impulse=0,force=0,peakForce=0,compression=0,peakCompression=0
 let speed=0,rebound=0,contact=false,lost=0
 const surface=mesh(ball,n,R,H)
 surface.update(u,a,strain)
 const rest=surface.positions.slice()

 function advance(){
  fz.fill(0);fa.fill(0)
  for(let i=0;i<n;i++){
   // Compressible neo-Hookean energy. J is the volume ratio. The gradient
   // of radial stretch contributes the meridional shear term.
   const z=(u[i+1]-u[i])/h,r=(a[i]+a[i+1])/2
   const pressure=K*Math.log(z*r*r)-G
   // Quartic densification energy resists collapse under large compression.
   const crush=Math.max(0,.55-z)
   const axial=V[i]*(G*z+pressure/z-hardening*crush*crush*crush)/h
   const radial=V[i]*(G*r+pressure/r)
   const s=shear[i]*(a[i+1]-a[i])
   fz[i]+=axial;fz[i+1]-=axial
   fa[i]+=s-radial;fa[i+1]-=s+radial
  }
  // The bumper's reference pose is supported under its own weight.
  for(let i=ball?0:1;i<=n;i++){
   v[i]+=dt*(fz[i]/m[i]-(ball?gravity:0))
   w[i]=(inertia[i]*w[i]+dt*fa[i])/(inertia[i]+radialDrag[i])
   rhs[i]=(m[i]*v[i]-(i?off[i-1]*rhs[i-1]:0))/diagonal[i]
  }
  for(let i=n;i>=(ball?0:1);i--)v[i]=rhs[i]+(i<n?pivot[i]*v[i+1]:0)
  // Non-adhesive, unilateral contact. The ram exchanges equal and opposite
  // impulses with the upper face. Recoverable motion comes from the solid.
  if(!ball)ramSpeed-=dt*gravity
  const gap=ball?u[0]:ramZ-u[n],closing=ball?-v[0]:v[n]-ramSpeed
  if(closing>0&&gap<=dt*closing){
   const j=closing/(ball?reaction[0]:reaction[n]+1/mass)
   impulse+=j;contact=true
   if(gap>1e-8)lost+=.5*j*closing
   for(let i=0;i<=n;i++)v[i]+=(ball?j:-j)*reaction[i]
   if(ball)u[0]=v[0]=0
   else{ramZ=u[n];ramSpeed+=j/mass}
  }
  let momentum=0,center=0
  for(let i=0;i<=n;i++){
   u[i]+=dt*v[i];a[i]+=dt*w[i]
   lost+=radialDrag[i]*w[i]**2-(i?off[i-1]*(v[i]-v[i-1])**2:0)
   if(ball){momentum+=m[i]*v[i];center+=m[i]*u[i]}
  }
  if(!ball)ramZ+=dt*ramSpeed
  speed=ball?momentum/mass:ramSpeed
  if(contact)rebound=Math.max(rebound,ball?center/mass-R:ramZ-H)
  compression=Math.max(0,1-(u[n]-u[0])/H)
  peakCompression=Math.max(peakCompression,compression)
  // Average the contact impulse over a fixed sensor interval at 120 Hz.
  if(++tick%(Hz/120)===0){
   force=120*impulse;peakForce=Math.max(peakForce,force);impulse=0
  }
 }

 function step(seconds){
  if(!Number.isFinite(seconds)||seconds<=0||tick>=Hz*duration)return
  const count=Math.min(seconds,duration)*Hz+remainder
  const steps=Math.floor(count+1e-8)
  remainder=count-steps
  for(let i=0;i<steps&&tick<Hz*duration;i++)advance()
  for(let i=0;i<=n;i++){
   const left=Math.max(0,i-1),right=Math.min(n,i+1)
   const axial=(u[right]-u[left])/((right-left)*h)
   strain[i]=Math.min(1,Math.hypot(axial-1,a[i]-1))
  }
  surface.update(u,a,strain)
 }
 // Report how much of the initial drop energy was dissipated. Gravity can
 // supply additional work while the rubber settles under a static load.
 const read=()=>({time:tick/Hz,compression,peakCompression,speed,force,peakForce,
  dissipated:Math.min(energy,lost),energy,rebound,ramZ,done:tick>=duration*Hz})
 return {step,read,rest,positions:surface.positions,indices:surface.indices,strain:surface.strain}
}

// Revolve the solved material sections. Preserve shared pole vertices on the
// ball and split the cap normals from the cylindrical wall on the bumper.
function mesh(ball,n,R,H){
 const sides=32,bands=ball?2*n:n
 const vertices=[],faces=[],rings=[]
 function ring(t,r,count=sides){
  const start=vertices.length
  for(let j=0;j<count;j++){
   const angle=2*Math.PI*j/sides
   const i=Math.min(n-1,Math.floor(t*n))
   vertices.push([i,t*n-i,r*Math.cos(angle),r*Math.sin(angle)])
  }
  return j=>start+j%count
 }
 for(let k=0;k<=bands;k++){
  const t=ball?(1-Math.cos(k*Math.PI/bands))/2:k/bands
  const radius=ball?Math.sqrt(Math.max(0,R*R-(t*H-R)**2)):R
  rings.push(ring(t,radius,ball&&(k===0||k===bands)?1:sides))
 }
 for(let k=0;k<bands;k++){
  const lo=rings[k],hi=rings[k+1]
  for(let j=0;j<sides;j++){
   if(!ball||k!==0)faces.push(lo(j),lo(j+1),hi(j))
   if(!ball||k!==bands-1)faces.push(lo(j+1),hi(j+1),hi(j))
  }
 }
 if(!ball)for(const t of [0,1]){
  const center=ring(t,0,1)(0),edge=ring(t,R)
  for(let j=0;j<sides;j++)faces.push(center,edge(j+1-t),edge(j+t))
 }
 const positions=new Float32Array(3*vertices.length),strain=new Float32Array(vertices.length)
 function update(u,a,s){
  for(let j=0;j<vertices.length;j++){
   const [i,f,x,y]=vertices[j],scale=a[i]+(a[i+1]-a[i])*f
   positions[3*j]=x*scale;positions[3*j+1]=y*scale
   positions[3*j+2]=u[i]+(u[i+1]-u[i])*f
   strain[j]=s[i]+(s[i+1]-s[i])*f
  }
 }
 return {positions,strain,indices:new Uint16Array(faces),update}
}
