import {Quaternion,Vector3} from 'three'
import {feedStart} from '../bottling/packaging.js'
import {conveyorControls} from './pallet-details.js'

export const caseSpeed=.065 // m per time code
const axis=new Vector3(0,1,0),halfCase=.274
const turn=new Quaternion()
const TAU=Math.PI*2

// Average transport speeds over a powered stroke in the authored 24 fps
// line. These fixed colliders support additional, freely simulated cargo.
// The loading and transfer machines retain their own indexed choreography.
const strokeSpeeds=new Map([
 ['Entrada_Preformas',1.62*24/70],
 ['Entrada_Cartones',.89*24/26],
 ['SimReady_A05_Entrada_lateral',.946],
 ['SimReady_A05_Encajonado',1.21*24/26],
 ['SimReady_A05_Flejado',24/25],
 ['SimReady_A05_Salida',24/25]
])
export function registerTransfer(o){
 const speed=strokeSpeeds.get(o.name)
 if(speed)power(o,speed)
}
function power(o,speed){
 o.userData.conveyor={enabled:true,axis:'X',speed,friction:.57}
 o.userData.conveyorDefault={...o.userData.conveyor}
}

// The support is a single fixed body. For the individual A05 shafts only
// the angle is visual, measured from travelled surface distance / radius.
// In the factory the sensors run the existing animation when no additional
// physical cargo is present. In the test bench the motor runs continuously.
export function rollerDrive(root,continuous=false){
 const banks=[]
 root.traverse(belt=>{
  if(!belt.userData.conveyor||!belt.userData.body?.half)return
  const {half,offset}=belt.userData.body,top=half[2]+(offset?.[2]||0)
  const shafts=[]
  belt.traverse(o=>{
   if(!/^Rodillo_\d+$/.test(o.name))return
   const radius=top-o.position.z
   if(radius>.001)shafts.push({o,radius,start:o.quaternion.clone(),angle:0})
  })
  if(shafts.length)banks.push({belt,shafts,own:false})
 })
 return {
  advance(dt,active,playback){
   for(const bank of banks){
    const {belt,shafts}=bank,c=belt.userData.conveyor
    const powered=c?.enabled&&c.axis==='X'&&c.speed!==0
    if(!powered||(!continuous&&!active.has(belt.uuid))){
     if(playback)bank.own=false
     continue
    }
    for(const s of shafts){
     if(!bank.own){s.start.copy(s.o.quaternion);s.angle=0}
     s.angle=(s.angle+dt*c.speed/s.radius)%TAU
     s.o.quaternion.copy(s.start).multiply(turn.setFromAxisAngle(axis,s.angle))
    }
    bank.own=true
   }
  },
  reset(){
   for(const bank of banks)if(bank.own){
    for(const s of bank.shafts)s.o.quaternion.copy(s.start)
    bank.own=false
   }
  }
 }
}
// A sensor ahead of each powered zone runs it from arrival of a leading
// edge until the tail clears the zone, or until the case reaches its stop.
export function duty(left,right,arrivals){
 const periods=[]
 for(const {pickup,x} of arrivals){
  if(x+halfCase<left)continue
   const from=Math.max(0,pickup-(x-Math.max(feedStart,left-halfCase-.1))/caseSpeed)
   const to=Math.min(pickup,pickup-(x-right-halfCase-.04)/caseSpeed)
   if(to>from)periods.push([from,to])
 }
 const intervals=[]
 for(const [a,b] of periods.sort((a,b)=>a[0]-b[0])){
  const last=intervals.at(-1)
  if(last&&a<=last[1])last[1]=Math.max(last[1],b)
  else intervals.push([a,b])
 }
 return intervals
}
function drive(intervals,radius,end){
 const samples=[[0,0]]
 let travel=0
 for(const [a,b] of intervals){
  if(a>samples.at(-1)[0])samples.push([a,travel])
  // One sample per frame while moving keeps adjacent rotations below π.
  for(let f=Math.floor(a)+1;f<b;f++)samples.push([f,travel+(f-a)*caseSpeed])
  travel+=(b-a)*caseSpeed
  samples.push([b,travel])
 }
 if(samples.at(-1)[0]<end)samples.push([end,travel])
 return samples.map(([f,s])=>[f,s/radius])
}
export function conveyor({name,x,y,z,width,length,parent,end,arrivals,library,cell,own,parts,collider,shadow,box,cyl,pipe,lettering}){
 const source=library.conveyorFine
 if(!source?.rollers)throw Error('Falta el transportador A05 de detalle.')
 const belt=cell(name,x,y,z,parent),count=3,span=length/count,half=width/2
 const origin={url:source.meta.url,license:source.meta.license,author:'NVIDIA'}
 belt.userData.provenance={...origin};belt.userData.arrivals=arrivals;own(belt)
 shadow(0,0,-z,length*1.23,width*2.7)
 // The last strapping roller ends at x=6.898. Start at the first bearing
 // line (x=6.90) so a new dynamic carton cannot fall through module 01.
 collider(belt,'fixed',100,'box',[length/2,width/2,.128],[0,0,-.128])
 power(belt,caseSpeed*24)
 const {centers,z:originalZ,radius,yMin,yMax}=source.rollers
 const sx=span/source.size[0],sy=width/(yMax-yMin),r=radius*sx
 // Lengthen just the legs. The bearing height and roller centre share one
 // rigid transform to keep each roller circular and tangent to the cartons.
 const top=originalZ+radius,H=.55,base=z-(top-H)*sx
 const lift=t=>t<=H?t*base/H:z+(t-top)*sx
 const chassis={result:source.result.slice(centers.length).map(p=>({...p,vertices:p.vertices.map((v,i)=>i%3===2?lift(v*1e-5)*1e5:v)}))}
 const rollers=centers.map((cx,i)=>{
  const part=source.result[i]
  return {result:[{...part,vertices:part.vertices.map((v,k)=>v-1e5*[cx,0,originalZ][k%3])}]}
 })
 for(let n=0;n<count;n++){
  const u=-length/2+span*(n+.5),id='0'+(n+1)
  const frame=cell('SimReady_A05_01_CV'+id,u,0,0,belt)
  frame.userData.provenance={...origin};own(frame)
  parts('A05_detail',chassis,0,0,-z,k=>k==='blue'?'lacquer':k,[sx,sy,1])
  const keys=drive(duty(x+u-span/2,x+u+span/2,arrivals),r,end)
  for(const [i,cx] of centers.entries()){
   const shaft=cell('Rodillo_'+String(i+1).padStart(2,'0'),cx*sx,0,-r,frame)
   own(shaft)
   parts('A05_shaft_'+i,rollers[i],0,0,0,'brushed',[sx,sy,sx])
   // Short index paint on idlers makes direction legible without covering
   // the transport surface. Each shaft rotates around its own local Y axis.
   if(i%3===0){
    box('ink',0,-half+.07,r-.0005,.005,.085,.0012)
    box('ink',0,half-.058,r-.0005,.005,.045,.0012)
   }
   const phase=(i*.382+n*.17)*TAU
   const p=shaft.position.toArray()
   shaft.userData.keys=keys.map(([frame,angle])=>({frame,p:p.slice(),s:[1,1,1],q:turn.setFromAxisAngle(axis,phase+angle).toArray()}))
   shaft.quaternion.fromArray(shaft.userData.keys[0].q)
  }
  own(frame)
  // Two staggered round-drive belts per pair on the grooves at the +Y edge.
  for(let i=1;i<centers.length;i++){
   const Y=(i%2?.31738:.35829)*sy
   for(const a of [-1,1])pipe('rubber',[centers[i-1]*sx,Y,-r+a*(r-.004)],[centers[i]*sx,Y,-r+a*(r-.004)],.0035,6)
  }
  for(const s of [-1,1]){
   const edge=s*(half+.048)
   box('steel',0,edge,.136,span,.038,.049)
   box('tire',0,edge,.163,span,.043,.012)
   for(const a of [-.42,.42]){
    const where=span*a
    box('zinc',where,edge,.051,.035,.038,.174)
    for(const level of [-.013,.129])cyl('polish',where,edge+s*.023,level,.01,.015,'y',8)
   }
   const q=span*.422
   box('grate',q,edge,.21,.076,.073,.243)
   box(n%2===0?'mint':'cyan',q,edge+s*.039,.283,.048,.009,.021)
   shadow(0,s*half,-z,span*1.55,.44)
   box('label',0,s*(half+.132),-.182,.325,.011,.1)
   if(s<0)lettering('CV-'+id,0,-half-.14,-.182,.232,.053,'ink')
   else{
    const tag=cell('Etiqueta_CV'+id,0,half+.14,-.182,frame,Math.PI)
    own(tag);lettering('CV-'+id,0,0,0,.232,.053,'ink');own(frame)
   }
   conveyorControls({cell,own,parts,box,cyl,lettering,library},frame,s,half)
  }
 }
 own(belt)
 return belt
}
