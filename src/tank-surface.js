import * as T from 'three'
import {sprayFX} from './spray-fx.js'
import {tankOptics} from './water-optics.js'
import {solveTank} from './wave-tank.js'

const radius=.236,base=.062,roof=.481,volume=.062,g=9.81,tau=2*Math.PI
const depth=volume/(Math.PI*radius*radius)
const cycle=240,fps=24,wrap=f=>f-Math.floor(f/cycle)*cycle
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))

// A wall run-up releases a spray packet only when the crest has upward
// momentum. Integrate in the lab frame, with gravity, a cylindrical wall,
// a lid, and re-entry at the moving surface. Cache one ten-second circuit.
const slots=32
function spray(at,fluid){
 const paths=Array.from({length:slots},()=>[]),returns=[]
 let seed=2173
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pose=f=>{
  const {x,y,yaw}=at(wrap(f))
  return {x,y,c:Math.cos(yaw),s:Math.sin(yaw)}
 }
 const step=.25,dt=step/fps
 let last=0
 for(let f=-20;f<cycle;f+=.5){
  const origin=pose(f),prev=pose(f-.5),next=pose(f+.5)
  let a=0,vertical=0
  for(let j=0;j<28;j++){
   const angle=tau*j/28,x=radius*.963*Math.cos(angle),y=radius*.963*Math.sin(angle)
   const z=fluid.sample(wrap(f),x,y)
   const speed=(z-fluid.sample(wrap(f-1),x,y))*fps
   if(z>depth-.005&&speed>vertical){vertical=speed;a=angle}
  }
  if(vertical<.145||f-last<.38&&f>=0)continue
  last=f
  const emitted=1+Math.min(3,Math.floor(vertical*3.1))
  for(let n=0;n<emitted;n++){
   const theta=a+(random()-.5)*.8,r=radius*(.875+random()*.095)
   const dx=Math.cos(theta),dy=Math.sin(theta),x=r*dx,y=r*dy
   const z0=fluid.sample(wrap(f),x,y)
   if(z0>=roof-.014)continue
   const inward=.13+random()*.45,side=(random()-.5)*.58
   const du=-inward*dx-side*dy,dv=-inward*dy+side*dx
   let X=origin.x+x*origin.c-y*origin.s,Y=origin.y+x*origin.s+y*origin.c
   let vx=(next.x-prev.x)*fps+du*origin.c-dv*origin.s
   let vy=(next.y-prev.y)*fps+du*origin.s+dv*origin.c
   let z=z0,vz=clamp(vertical*(1.15+random()*.95)+.31,.43,1.64)
   const size=.0019+random()*.0034
   const samples=[]
   for(let j=0;j<44;j++){
    const t=f+j*step,O=pose(t)
    let u=(X-O.x)*O.c+(Y-O.y)*O.s,v=(Y-O.y)*O.c-(X-O.x)*O.s
    let dist=Math.hypot(u,v)
    if(dist>radius-size){
     const q=(radius-size)/dist
     u*=q;v*=q
     const nx=(u*O.c-v*O.s)/(radius-size),ny=(u*O.s+v*O.c)/(radius-size)
     const A=pose(t-step),B=pose(t+step)
     const vn=nx*(vx-(B.x-A.x)/2/dt)+ny*(vy-(B.y-A.y)/2/dt)
     if(vn>0){vx-=1.1*vn*nx;vy-=1.1*vn*ny}
     X=O.x+nx*(radius-size);Y=O.y+ny*(radius-size)
    }
    if(z>roof-size*1.7){z=roof-size*1.7;vz=-Math.abs(vz)*.12}
    const gap=z-fluid.sample(wrap(t),u,v)
    if(j>2&&gap<=0)break
    samples.push({x:u,y:v,z,stretch:1+Math.min(.62,Math.abs(vz)*.43)})
    X+=vx*dt;Y+=vy*dt;z+=vz*dt-g*.5*dt*dt;vz-=g*dt
   }
   if(samples.length<4)continue
   const slot=paths.find(p=>!p.length||p.at(-1).end+1<=f)
   if(slot){
    const end=f+(samples.length-1)*step
    slot.push({f,end,size,samples})
    const {x,y}=samples.at(-1)
    if(vz<0)returns.push({end,x,y,power:Math.min(.13,size*18*Math.abs(vz))})
   }
  }
 }
 returns.sort((a,b)=>a.end-b.end)
 const active=frame=>{
  const t=wrap(frame)
  return paths.map(path=>{
   const tr=path.find(p=>t>=p.f&&t<p.end)
   if(!tr)return null
   const j=(t-tr.f)/step,k=Math.floor(j),a=tr.samples[k],b=tr.samples[k+1]
   if(!b)return null
   const lerp=key=>a[key]+(b[key]-a[key])*(j-k)
   return {x:lerp('x'),y:lerp('y'),z:lerp('z'),k:lerp('stretch'),r:tr.size*Math.min(1,j*.5,(tr.samples.length-1-j)*.5)}
  })
 }
 active.impacts=f=>returns.filter(k=>k.end<=f&&k.end>f-10).slice(-4)
 return active
}

function dynamic(root,name,vertices,indices,material,order){
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(vertices*3),3)
 g.setIndex(indices);g.setAttribute('position',p.setUsage(T.DynamicDrawUsage))
 const o=new T.Mesh(g,material)
 o.name=name;o.userData={kind:'Mesh',liquid:true};o.renderOrder=order
 root.add(o)
 return o
}
function finish(mesh){
 const g=mesh.geometry
 g.attributes.position.needsUpdate=true
 g.computeVertexNormals();g.computeBoundingSphere()
 if(g.boundingBox)g.computeBoundingBox()
}

const spraySides=6,perDrop=spraySides*3+2
function droplets(root){
 const xyz=[[0,0,-1]],indices=[]
 for(let a=1;a<4;a++)for(let j=0;j<spraySides;j++){
  const t=tau*j/spraySides,r=Math.sin(a*Math.PI/4)
  xyz.push([r*Math.cos(t),r*Math.sin(t),-Math.cos(a*Math.PI/4)])
 }
 xyz.push([0,0,1])
 for(let i=0;i<slots;i++){
  const k=i*perDrop
  for(let j=0;j<spraySides;j++){
   const a=k+j+1,b=k+(j+1)%spraySides+1
   indices.push(k,b,a,a+2*spraySides,b+2*spraySides,k+perDrop-1)
   for(let h=0;h<2;h++){
    const u=a+h*spraySides,v=b+h*spraySides
    indices.push(u,v,u+spraySides,v,v+spraySides,u+spraySides)
   }
  }
 }
 const drops=dynamic(root,'Gotas_de_impacto',slots*perDrop,indices,new T.MeshStandardMaterial({
  name:'Agua_aerosol',color:'#b8eeff',metalness:.18,roughness:.08,emissive:'#286483',emissiveIntensity:.3,transparent:true,opacity:.93
 }),6)
 const p=drops.geometry.attributes.position
 return {drops,write(data){
  let vol=0
  for(let i=0;i<slots;i++){
   const b=data[i],r=b?.r||0,k=b?.k||1
   const rad=r/Math.sqrt(k)
   for(let j=0;j<perDrop;j++){
    const [x,y,z]=xyz[j]
    p.setXYZ(i*perDrop+j,(b?.x||0)+rad*x,(b?.y||0)+rad*y,base+(b?.z||depth)+r*k*z)
   }
   vol+=4*Math.PI*r**3/3
  }
  finish(drops)
  return vol
 }}
}

// The triangulated free surface is integrated with area weights. Adjust the
// mean by the small sampling error and the instantaneous volume in flight.
export function tankSurface(root,at){
 const fluid=solveTank(at,{frames:cycle,fps}),showers=spray(at,fluid)
 const N=88,rings=20,R=radius*Math.sqrt(tau/(N*Math.sin(tau/N)))
 const xy=[[0,0]],tri=[],wall=[]
 for(let i=1;i<=rings;i++)for(let j=0;j<N;j++){
  const r=i/rings*R,angle=j*tau/N
  xy.push([r*Math.cos(angle),r*Math.sin(angle)])
  const first=(i-1)*N+1,a=first+j,b=first+(j+1)%N
  if(i===1)tri.push(0,a,b)
  else tri.push(a-N,a,b,b,b-N,a-N)
  if(i===1){const next=(j+1)%N;wall.push(j,next,j+N,next,next+N,j+N)}
 }
 const weights=new Float64Array(xy.length),heights=weights.slice()
 let area=0
 for(let i=0;i<tri.length;i+=3){
  const [a,b,c]=[tri[i],tri[i+1],tri[i+2]],A=xy[a],B=xy[b],C=xy[c]
  const size=((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))/2
  weights[a]+=size/3;weights[b]+=size/3;weights[c]+=size/3;area+=size
 }
 const water=dynamic(root,'Agua_62L',N*2,wall,new T.MeshStandardMaterial({
  name:'Agua_cuba',roughness:.085,metalness:.015,color:'#207d99',transparent:true,opacity:.48,depthWrite:false
 }),3)
 const wave=dynamic(root,'Superficie_libre',xy.length,tri,new T.MeshPhysicalMaterial({
  name:'Interfaz_agua_aire',roughness:.057,metalness:.015,color:'#247995',ior:1.333,
  clearcoat:.12,clearcoatRoughness:.062,transparent:true,opacity:.62,side:T.DoubleSide,depthWrite:false
 }),4)
 const optics=tankOptics(water,wave),fx=sprayFX(root,fluid)
 const {drops,write}=droplets(root)
 const p=wave.geometry.attributes.position,q=water.geometry.attributes.position
 let current=-1,flight=0,count=0,measured=0,lo=0,hi=0
 function setFrame(frame){
  const t=wrap(frame)
  if(t===current)return
  current=t
  const data=showers(t)
  count=data.filter(v=>v?.r>.0001).length
  flight=write(data)
  let sum=0
  for(let i=0;i<xy.length;i++){
   const [x,y]=xy[i]
   heights[i]=fluid.sample(t,x,y)
   sum+=weights[i]*heights[i]
  }
  const mean=(volume-flight)/area,diff=mean-sum/area
  let factor=1
  for(const z of heights){
   const u=z+diff-mean
   if(u>0)factor=Math.min(factor,(roof-.0025-mean)/u)
   else if(u<0)factor=Math.min(factor,(mean-.003)/-u)
  }
  measured=flight;lo=Infinity;hi=-Infinity
  for(let i=0;i<xy.length;i++){
   const [x,y]=xy[i],z=mean+(heights[i]+diff-mean)*factor
   p.setXYZ(i,x,y,z+base)
   measured+=weights[i]*z;lo=Math.min(lo,z);hi=Math.max(hi,z)
   const j=i-(xy.length-N)
   if(j>=0){q.setXYZ(j,x,y,base);q.setXYZ(j+N,x,y,z+base)}
  }
  finish(wave);finish(water)
  fx.setFrame(t)
  optics(t,(hi-lo)*3.12+count*.012,showers.impacts(t))
 }
 setFrame(0)
 return {root,meshes:[wave,water,drops,...fx.meshes],setFrame,at(frame){
  const f=wrap(frame),s=fluid.at(f)
  if(f!==current)return {...s,droplets:showers(f).filter(v=>v?.r>.0001).length}
  return {...s,crest:hi*1000,trough:lo*1000,droplets:count,sprayML:flight*1e6,integratedLitres:measured*1000}
 }}
}
