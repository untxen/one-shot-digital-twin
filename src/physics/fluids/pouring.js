import {BufferAttribute,BufferGeometry,DoubleSide,DynamicDrawUsage,FrontSide,Group,Mesh,MeshStandardMaterial,Sphere,Vector2,Vector3} from 'three'
import {lineStatus} from '../../factory/bottling/bottling.js'
import {bottleFinish} from './water.js'
import {captureBackground} from './water-optics.js'

// SI units. The pressure of each free jet drives a small radial wave equation.
// The 3 stationary effects replay at arbitrary time codes without a warm-up.
const tau=2*Math.PI,fps=24,gravity=9.81,period=75,scale=.66
const radius=.081*scale,depth=.269*scale,base=1.02+.012*scale
const outlet=(.485-.012)*scale,aperture=.012*scale
export const liters=1000*Math.PI*radius**2*depth
const exitSpeed=liters*.001*fps/(38*Math.PI*aperture**2)
const rings=8,sectors=16,substeps=8,dr=radius/rings
const clamp=x=>Math.max(0,Math.min(1,x))
const round=x=>Math.round(x*1e3)/1e3
const point=(i,j)=>i?1+(i-1)*sectors+j%sectors:0
const phase=f=>Math.max(0,Math.min(1200,f))%period
const fract=x=>x-Math.floor(x)
const rand=x=>fract(Math.sin(x*12.97123+2.0971)*43758.5453)
const angles=n=>Array.from({length:n},(_,i)=>[Math.cos(tau*i/n),Math.sin(tau*i/n)])
const circle=angles(sectors),streamCircle=angles(12)
// Concentrate rings at the nozzle lip and where the stream meets the dose.
const stations=[0,.034,.084,.166,.28,.4,.52,.64,.76,.85,.92,.966,.987,1]

// Finite-volume radial Laplacian. Advance at 192 Hz with a pressure footprint
// proportional to valve opening. The characteristic wavelength is 32 mm.
// Capillary and gravity terms set wave speed. The rim is a pinned contact line.
function response(head){
 const h=new Float64Array(rings+1),v=h.slice(),p=h.slice(),samples=[]
 const dt=1/(fps*substeps),k=tau/.032
 for(let t=0;t<=44*substeps;t++){
  const {fill,jet}=lineStatus(t/substeps)
  const speed2=(gravity/k+.072*k/1000)*Math.tanh(k*fill*depth)
  const beat=1+.22*Math.sin(27*t*dt+head)+.12*Math.sin(42*t*dt-2*head)
  const pressure=Math.min(fill*depth*.46,.0078)*jet*beat
  for(let i=0;i<rings;i++){
   const r=i*dr
   // Impact crater, with water displaced into a circular rim.
   p[i]=h[i]-pressure*(.85*Math.exp(-(((r-.013)/.005)**2))-1.55*Math.exp(-((r/.009)**2)))
  }
  for(let i=0;i<rings;i++){
   const lap=i===0?4*(p[1]-p[0]):((i+.5)*(p[i+1]-p[i])-(i-.5)*(p[i]-p[i-1]))/i
   v[i]=(v[i]+dt*speed2*lap/(dr*dr))*Math.exp(-dt*12)
   h[i]+=dt*v[i]
  }
  samples.push(h.slice())
 }
 return samples
}

function volumeProfile(samples,t,fill,head){
 const x=Math.min(samples.length-1,t*substeps),a=samples[Math.floor(x)],b=samples[Math.ceil(x)]
 const height=fill*depth,profile=new Float64Array(rings+1)
 const fade=clamp((44-t)/2)
 let moment=0
 for(let i=0;i<rings;i++){
  profile[i]=fade*(a[i]+(b[i]-a[i])*fract(x))
  // Exact area weight for a triangular fan with linearly varying heights.
  moment+=(i===0?1/3:2*i)*profile[i]
 }
 const mean=moment/(1/3+rings*(rings-1))
 let max=0,amplitude=0
 for(let i=0;i<rings;i++){
  profile[i]-=mean
  max=Math.max(max,Math.abs(profile[i]))
 }
 const gain=clamp(.85*Math.min(height,.193-height)/Math.max(max,.000001))
 for(let i=0;i<rings;i++){
  profile[i]*=gain
  amplitude=Math.max(amplitude,Math.abs(profile[i]))
 }
 return {profile,amplitude}
}

// Every event is deterministic under pause, seeks and time-sampled export.
// Droplets leave the crest with upward momentum. Use the rising level to find
// their first return, then allow one smaller bounce before reabsorption.
function particles(head){
 const events=[],level=s=>lineStatus(s*fps).fill*depth
 const slope=s=>lineStatus(s*fps).jet*depth*fps/38
 for(let j=0;j<24;j++){
  const id=head*981+j*17
  const bubble=j>=12,period=bubble?.39:.303
  const series=[]
  for(let n=0;n<6;n++){
   const born=.225+period*(n+rand(id+1))
   if(born>(bubble?1.39:1.494))break
   const seed=id+n*493
   const angle=tau*rand(seed+2)
   const size=bubble?.00068+.00196*rand(seed+3)**1.8:.00085+.00135*rand(seed+3)
   const common={born,cos:Math.cos(angle),sin:Math.sin(angle),size,phase:angle}
   if(bubble){
    const life=.19+.118*rand(seed+4),z=level(born)
    // Air entrained under the jet returns to the surface by buoyancy.
    series.push({...common,life,reach:.011+.021*rand(seed+5),sink:Math.min(.046,z*.78)})
    continue
   }
   const z=level(born)+Math.min(.005,level(born)*.36),up=.46+.39*rand(seed+6)+slope(born)
   let low=0,high=.23
   for(let iteration=0;iteration<17;iteration++){
    const u=(low+high)/2
    if(z+up*u-gravity*u*u/2>level(born+u))low=u
    else high=u
   }
   const hit=high,speed=slope(born+hit)
   const bounce=Math.max(.08,(gravity*hit-up+speed)*.27)
   series.push({...common,hit,life:hit+2*bounce/gravity,z,up,
    vx:.071+.06*rand(seed+7),height:level(born+hit),rebound:speed+bounce})
  }
  events.push(series)
 }
 return events
}

function layer(node,name,mat,count,indices,order){
 const g=new BufferGeometry(),a=new BufferAttribute(new Float32Array(count*3),3)
 g.setIndex(indices);g.setAttribute('position',a.setUsage(DynamicDrawUsage))
 g.boundingSphere=new Sphere(new Vector3(0,0,outlet/2),.18)
 const m=new Mesh(g,mat)
 m.name=name;m.renderOrder=order;m.userData={kind:'Mesh',pouring:true}
 m.onBeforeRender=captureBackground
 m.castShadow=false;node.add(m)
 return m
}
function grid(rings,n,top=false){
 const idx=[]
 for(let i=0;i<rings;i++)for(let j=0;j<n;j++){
  if(top){
   const a=point(i,j),b=point(i,j+1),c=point(i+1,j),d=point(i+1,j+1)
   idx.push(a,c,d)
   if(i)idx.push(a,d,b)
  }else{
   const a=i*n+j,b=i*n+(j+1)%n
   idx.push(a,b,a+n,a+n,b,b+n)
  }
 }
 return idx
}
// A closed icosahedral shell for each bead. Shared topology, smooth normals
// and a thin reflective edge keep small bubbles legible against dark machinery.
const phi=(1+Math.sqrt(5))/2
const sphere=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],
 [0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]]
 .map(v=>v.map(x=>x/Math.hypot(1,phi)))
const faces=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,
 3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]
const beadCount=12,particlesSize=beadCount*sphere.length
const particleFaces=Array.from({length:beadCount},(_,i)=>faces.map(v=>v+i*sphere.length)).flat()
function grain(attr,i,x,y,z,r,stretch){
 const start=i*sphere.length,wide=r/Math.sqrt(stretch)
 for(let j=0;j<sphere.length;j++){
  const [a,b,c]=sphere[j]
  attr.setXYZ(start+j,x+wide*a,y+wide*b,z+r*stretch*c)
 }
}
function headSystem(parent,head,paint){
 const node=new Group()
 node.position.set((head-1)*.328,0,base);node.name='Dosificador_'+(head+1)
 node.userData.part=true;parent.add(node)
 const samples=response(head),events=particles(head)
 const layers=[
  layer(node,'Ondas_concentricas',paint.wave,1+rings*sectors,grid(rings,sectors,true),4),
  layer(node,'Chorro_libre',paint.jet,stations.length*streamCircle.length,grid(stations.length-1,streamCircle.length),5),
  layer(node,'Corona',paint.foam,sectors*3,grid(2,sectors),5),
  layer(node,'Salpicaduras',paint.drop,particlesSize,particleFaces,5),
  layer(node,'Aire_arrastrado',paint.bubble,particlesSize,particleFaces,4)
 ]
 const attrs=layers.map(m=>m.geometry.attributes.position)
 let cleared=false
 function update(t,state){
  const on=t>3&&t<44
  const info={drops:0,bubbles:0,bounces:0,rippleMM:0}
  if(!on&&cleared)return info
  for(const a of attrs)a.array.fill(0)
  if(on){
   const {profile,amplitude}=volumeProfile(samples,t,state.fill,head)
   const {fill,jet}=state,h=fill*depth,s=t/fps
   const [wave,stream,crest,drops,air]=attrs
   const width=clamp(t-3)
   info.rippleMM=round(amplitude*1000)
   wave.setXYZ(0,0,0,h+profile[0])
   for(let i=1;i<=rings;i++)for(let j=0;j<sectors;j++){
    const [c,d]=circle[j],r=dr*i*width
    // A small angular perturbation of zero circular mean breaks up the crest.
    const delta=i>1&&i<6?.18*amplitude*Math.sin(tau*4*j/sectors+head+i-27*s):0
    wave.setXYZ(point(i,j),r*c,r*d,h+profile[i]+delta)
   }
   if(jet>0){
    // A free jet accelerates in gravity. A(z)*v(z)=Q, so the stream contracts
    // as it falls. Reduce flow through the valve during both ramps.
    for(let i=0;i<stations.length;i++){
     const u=stations[i],z=(h+profile[0])*(1-u)+outlet*u
     const v=Math.sqrt(exitSpeed**2+2*gravity*(outlet-z))
     const fall=outlet-z
     const theta=90*fall-28*s+head*2.7
     const twist=43*fall-15*s+head
     const neck=1-.164*Math.exp(-(((fall-.014)/.009)**2))*clamp(fall/.007)
     const spread=(1-u)**3
     const scale=1+spread*.085*Math.sin(theta)+.22*clamp(1-u*17)*jet
     const r=aperture*Math.sqrt(jet*exitSpeed/v)*neck*scale
     const pulse=.00125*(1-u)*Math.sqrt(jet)
     const dx=pulse*(.66*Math.sin(twist)+.34*Math.sin(theta))
     const dy=pulse*(.74*Math.cos(twist)+.26*Math.sin(1.7*theta))
     for(let j=0;j<streamCircle.length;j++){
      const [c,d]=streamCircle[j],a=tau*j/streamCircle.length
      const w=r*(1+(1-u)*(.078*Math.sin(theta+2*a)+.031*Math.cos(3*a-twist)))
      stream.setXYZ(i*streamCircle.length+j,c*w+dx,d*w+dy,z)
     }
    }
    const intensity=jet*clamp(h/.012)
    for(let j=0;j<sectors;j++){
     const [c,d]=circle[j]
     const a=tau*j/sectors,spin=head+21*s
     const plume=clamp(.45+.35*Math.sin(5*a+spin)+.24*Math.cos(3*a-spin*.42))
     const q=point(2,j)
     const r=2*dr*width,lip=intensity*(.0012+.0105*plume**2)
     const foot=wave.getZ(q)
     crest.setXYZ(j,wave.getX(q),wave.getY(q),foot)
     crest.setXYZ(j+sectors,(r+.0016*intensity)*c,(r+.0016*intensity)*d,foot+.66*lip)
     const outer=r+(.002+.006*plume)*intensity
     crest.setXYZ(j+sectors*2,outer*c,outer*d,foot+lip)
    }
   }
   for(let i=0;i<events.length;i++){
    const e=events[i].find(q=>s>=q.born&&s<q.born+q.life)
    if(!e)continue
    const age=s-e.born,u=age/e.life
    const size=e.size*clamp(Math.min(u,1-u)*9)
    if(i>=12){
     const drift=Math.sin(Math.PI*u)
     const dist=.005+u*e.reach,z=h-e.sink*drift
     const cross=.0028*drift*Math.sin(10*u+e.phase)
     const r=Math.min(size*(.82+.18*u),z*.5,.48*(h-z))
     grain(air,i-12,e.cos*dist+e.sin*cross,e.sin*dist-e.cos*cross,z,r,.87+.13*Math.cos(12*u+e.phase))
     info.bubbles++
    }else{
     const bounced=age>e.hit,dt=bounced?age-e.hit:age
     const vz=bounced?e.rebound:e.up
     const z=(bounced?e.height:e.z)+vz*dt-gravity*dt*dt/2
     const dist=.014+e.vx*(bounced?e.hit+dt*.43:dt)
     const elongation=1+.64*Math.abs(vz-gravity*dt)
     grain(drops,i,e.cos*dist,e.sin*dist,z,bounced?size*.72:size,elongation)
     if(bounced)info.bounces++
     info.drops++
    }
   }
  }else{
   // Park collapsed triangles under the deck when no bottle is present.
   for(const a of attrs)for(let i=0;i<a.count;i++)a.setZ(i,-.011)
  }
  cleared=!on
  for(const {geometry:g} of layers){
   g.attributes.position.needsUpdate=true
   g.computeVertexNormals()
   g.boundingBox=null
   g.boundingSphere.radius=on?.18:0
  }
  return info
 }
 return {layers,update}
}

// Retain each bottle's own sloshing track after valve closure. During dosing,
// the stationary surface takes over and the original jet is hidden. Reusing the
// existing level and wave tracks leaves the fill amount and centre unchanged.
function underNozzles(root){
 const cohorts=root.getObjectByName('Envases_en_transito')
 if(!cohorts)return
 cohorts.traverse(o=>{
  if(o.name!=='Chorro'||!o.userData.keys)return
  const body=o.parent.getObjectByName('Agua'),wave=o.parent.getObjectByName('Ola')
  if(!body||!wave?.userData.keys)return
  const first=o.userData.keys.find(k=>k.s[0]>.0001)
  if(!first)return
  const from=Math.floor(first.frame/period)*period,end=from+44
  o.visible=false
  if(wave.userData.dosing)return
  wave.userData.dosing=true
  const keys=wave.userData.keys
  const last=keys.find(k=>k.frame>=end)
  for(const key of keys)if(key.frame<end)key.s[0]=key.s[1]=.000001
  if(last){
   const off={frame:end-.01,p:[0,0,.281-.000001],s:[.000001,.000001,.000001],q:[0,0,0,1]}
   const on={...off,frame:end,s:[.081,.081,.000001]}
   keys.splice(keys.indexOf(last),0,off,...last.frame>end?[on]:[])
  }
 })
}
const systems=new WeakMap()
export function installPouring(root){
 if(systems.has(root))return systems.get(root)
 const station=root.getObjectByName('Estacion_FILL')
 if(!station)throw Error('Falta la estación de llenado')
 underNozzles(root)
 // One simulation clock per plant. Scrubbing, pausing and replay use the
 // same instant for both the solved wave and its optical disturbance.
 const phaseUniform={value:new Vector2()}
 const fluidMaterial=(kind,name,color,opacity,roughness)=>bottleFinish(new MeshStandardMaterial({
  name,color,roughness,metalness:.025,opacity,transparent:true,
  side:kind==='wave'||kind==='crown'?DoubleSide:FrontSide,depthWrite:false
 }),kind,phaseUniform,radius)
 const paint={
  wave:fluidMaterial('wave','Ondas_de_agua','#80c6d3',.69,.066),
  jet:fluidMaterial('jet','Agua_del_dosificador','#94d2df',.67,.062),
  foam:fluidMaterial('crown','Espuma_de_impacto','#d6f1f3',.58,.154),
  drop:fluidMaterial('drop','Gotas_de_agua','#b1e2ea',.62,.057),
  bubble:fluidMaterial('air','Microburbujas','#c7eaf0',.63,.068)
 }
 const heads=[0,1,2].map(i=>headSystem(station,i,paint))
 let last=-1,previous
 function setFrame(frame){
  const t=phase(frame)
  if(last===t)return previous
  const status=lineStatus(t)
  phaseUniform.value.set(t/fps,status.jet)
  const data=heads.map(h=>h.update(t,status))
  last=t
  return previous={drops:data.reduce((a,x)=>a+x.drops,0),bubbles:data.reduce((a,x)=>a+x.bubbles,0),
   bounces:data.reduce((a,x)=>a+x.bounces,0),rippleMM:Math.max(...data.map(x=>x.rippleMM)),
   flowLps:round(status.jet*liters*fps/38),litres:round(status.fill*liters)}
 }
 function at(frame){
  const t=phase(frame)
  if(t===last)return previous
  const old=last
  const result=setFrame(t)
  setFrame(old)
  return result
 }
 setFrame(0)
 const system={meshes:heads.flatMap(h=>h.layers),setFrame,at}
 systems.set(root,system)
 return system
}
