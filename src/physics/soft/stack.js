import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {carton,stackSpec} from './stack-spec.js'

const {width:W,depth:D,height:H}=carton
const g=9.81,Hz=120*24,dt=1/Hz,duration=3
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))

// Reduced, centered compression test. Each carton has two moving faces
// carrying half the mass each. They exchange force through the corrugated
// walls. Contacts between successive cartons carry no tension.
export function createTrial(config={}){
 const settings={}
 for(const [key,[min,max]] of Object.entries(stackSpec.limits)){
  const value=config[key]??stackSpec.defaults[key]
  if(!Number.isFinite(value))throw RangeError('Invalid carton parameter')
  settings[key]=clamp(value,min,max)
 }
 const {mass,height,stiffness,damping}=settings
 const count=Math.round(settings.count),m=mass/2
 // Effective wall stiffness (N/m), onset of buckling (N), plastic
 // hardening (N/m) and dashpot (N s/m) for the relative face motion.
 const k=6800*8**stiffness,yieldLoad=140*4**stiffness,hardening=.31*k
 const drag=2*(.04+.95*damping)*Math.sqrt(k*m/2)
 const layers=Array.from({length:count},()=>({base:0,top:H,vBase:0,vTop:0,plastic:0}))
 const bottom=layers[0]
 bottom.top-=m*g/k
 let active=1,tick=0,remainder=0,impulse=0
 let force=mass*g,peakForce=force,peakCompression=(1-bottom.top/H)*100
 // Leave the last second for the stack to settle. Release heights are
 // measured from the actual moving surface, including earlier buckling.
 const interval=Math.round(Hz*Math.min(.72,1.8/Math.max(1,count-2)))
 function release(){
  const b=layers[active]
  b.base=layers[active-1].top+height
  b.top=b.base+H
  active++
 }
 release()
 function advance(){
  if(active<count&&tick===(active-1)*interval)release()
  for(let i=0;i<active;i++){
   const b=layers[i],shortening=H-(b.top-b.base)
   // Return mapping for a spring in series with a one-way crush element:
   // k (x - p) <= yieldLoad + hardening p. Unloading preserves the folds.
   const crush=(k*shortening-yieldLoad)/(k+hardening)
   if(crush>b.plastic)b.plastic=Math.min(.38*H,crush)
   const elastic=shortening-b.plastic
   const dense=Math.max(0,shortening/H-.31)
   // Folded board densifies under large compression. The paper resists
   // extension more strongly once the creases stop unfolding.
   const wall=k*elastic*(elastic<0?2:1)+190000*dense*dense*dense+drag*(b.vBase-b.vTop)
   b.vBase-=dt*(g+wall/m)
   b.vTop+=dt*(wall/m-g)
   b.base+=dt*b.vBase;b.top+=dt*b.vTop
  }
  // The face pairs are disjoint, so each unilateral impact can be solved
  // exactly in one pass. Equal masses share the normal momentum.
  if(bottom.base<0){
   impulse-=m*bottom.vBase
   bottom.vBase=bottom.base=0
  }
  for(let i=1;i<active;i++){
   const a=layers[i-1],b=layers[i]
   if(a.top<=b.base)continue
   b.base=a.top=(a.top+b.base)/2
   b.vBase=a.vTop=(a.vTop+b.vBase)/2
  }
  peakCompression=Math.max(peakCompression,100*(1-(bottom.top-bottom.base)/H))
  if(++tick%(Hz/120)===0){
   force=120*impulse;impulse=0
   peakForce=Math.max(peakForce,force)
  }
 }
 function step(seconds){
  if(!Number.isFinite(seconds)||seconds<=0||tick>=duration*Hz)return
  const amount=Math.min(duration,seconds)*Hz+remainder,n=Math.floor(amount+1e-8)
  remainder=amount-n
  for(let i=0;i<n&&tick<duration*Hz;i++)advance()
 }
 function read(){
  let total=0
  for(let i=0;i<active;i++)total+=H-(layers[i].top-layers[i].base)
  return {time:tick/Hz,compression:Math.max(0,100*(1-(bottom.top-bottom.base)/H)),peakCompression,
   permanent:100*bottom.plastic/H,settlement:1000*Math.max(0,total),force,peakForce}
 }
 return {step,read,layers,get active(){return active}}
}

// One print atlas for the long sides, short sides and taped flaps. All
// graphics share the wall UVs, so the label follows each developing crease.
function packaging(){
 const width=512,rows=896,data=new Uint8Array(width*rows*4)
 const ink=[50,42,36],paper=[248,245,232],blue=[38,64,78],amber=[225,120,43]
 let seed=87
 function rect(x,y,w,h,rgb){
  for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
   const i=(u+v*width)*4
   for(let c=0;c<3;c++)data[i+c]=rgb[c]
  }
 }
 for(let y=0;y<rows;y++)for(let x=0;x<width;x++){
  const i=4*(x+y*width)
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const grain=(seed/4294967296-.5)*17+2.7*Math.sin(1.59*x)
  const tape=x>=228&&x<284&&(y>=512||y<46||y>204&&y<256)
  const shadow=tape&&[228,229,282,283].includes(x)?-28:0
  data[i]=(tape?231:204)+grain+shadow
  data[i+1]=(tape?180:146)+grain+shadow
  data[i+2]=(tape?109:89)+grain+shadow
  data[i+3]=255
 }
 rect(255,512,2,384,[123,84,53])
 for(const y of [517,888])rect(0,y,512,2,[169,118,69])
 for(const y of [8,246,265,502])rect(4,y,504,1,[155,105,66])
 function label(x,y){
  rect(x-1,y-2,153,95,[167,119,72]);rect(x,y,152,94,paper)
  rect(x,y+76,152,18,blue);rect(x,y+76,28,18,amber)
  for(let i=0;i<3;i++)rect(x+7,y+79+i*5,14-i*2,2,paper)
  rect(x+36,y+83,42,4,paper);rect(x+117,y+83,27,4,paper)
  for(let i=0;i<4;i++)rect(x+8,y+46+7*i,[49,79,64,73][i],3,blue)
  for(let i=0;i<9;i++)for(let j=0;j<7;j++){
   if(((i*97+j*11+i*j*5)%13)<7)rect(x+116+i*3,y+47+j*3,3,3,ink)
  }
  for(let i=0;i<134;){
   const w=1+(i*7%5)
   rect(x+8+i,y+12,w,26,ink)
   i+=w+2+i%3
  }
  for(let i=0;i<24;i++)rect(x+17+i*5,y+5,3,4,ink)
 }
 function up(x,y){
  for(const u of [x-22,x+22]){
   rect(u-5,y+10,10,42,ink)
   for(let i=0;i<25;i++){
    const half=Math.floor(.8*(24-i))
    rect(u-half,y+52+i,half*2+1,1,ink)
   }
  }
  rect(x-46,y,92,6,ink)
 }
 label(43,84);up(402,88)
 label(305,334);up(111,344)
 for(let i=0;i<8;i++)rect(218,326+13*i,32,5,ink)
 return data
}

function grain(){
 const data=new Uint8Array(256*64*4)
 for(let v=0;v<64;v++)for(let u=0;u<256;u++){
  const t=v+.8*Math.sin(.033*u+.12*v)+1.4*Math.sin(.014*u)
  const shade=9*Math.sin(1.4*t)+5*Math.cos(t*2.7)+4*Math.cos(v*47+u)
  const i=4*(u+v*256)
  data[i]=196+shade;data[i+1]=149+shade;data[i+2]=99+shade;data[i+3]=255
 }
 return data
}

let printPixels,woodPixels
function texture(pixels,w,h){
 const t=new T.DataTexture(pixels,w,h)
 t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 t.anisotropy=4;t.needsUpdate=true
 return t
}

function pallet(add,map){
 const boards=[],nails=[]
 function plank(x,y,z,w,d,h,shade=1){
  const cross=d>w
  const geom=new RoundedBoxGeometry(cross?d:w,cross?w:d,h,1,.003)
  if(cross)geom.rotateZ(Math.PI/2)
  geom.translate(x,y,z)
  geom.setAttribute('color',new T.BufferAttribute(new Float32Array(geom.attributes.position.count*3).fill(shade),3))
  boards.push(geom)
 }
 for(const x of [-.333,0,.333]){
  plank(x,0,-.124,.122,.59,.022,.78)
  for(const y of [-.236,0,.236])plank(x,y,-.078,.116,.112,.07,.63)
  plank(x,0,-.032,.121,.59,.022,.9)
 }
 for(let i=-2;i<=2;i++){
  const y=i*.121
  plank(0,y,-.0105,.8,.108,.021,1-.045*(i+2))
  for(const x of [-.333,0,.333])for(const side of [-1,1]){
   nails.push(new T.CylinderGeometry(.004,.004,.0006,8).rotateX(Math.PI/2)
    .translate(x+side*.019,y+side*.023,.0001))
  }
 }
 for(const [items,mat] of [
  [boards,new T.MeshStandardMaterial({name:'Pine slats',vertexColors:true,map,roughness:.88})],
  [nails,new T.MeshStandardMaterial({name:'Pallet nails',color:0x514b43,metalness:.6,roughness:.43})]
 ]){
  add(mergeGeometries(items),mat)
  for(const part of items)part.dispose()
 }
}

const heat=[0x336edb,0x22ceea,0xf7e343,0xff7628,0xee302c].map(c=>new T.Color(c))
const ramp=Array.from({length:256},(_,i)=>{
 const t=i*4/255,k=Math.min(3,Math.floor(t))
 return heat[k].clone().lerp(heat[k+1],t-k)
})

// Project the box surface onto a 6 mm edge radius. Each side can buckle
// separately while sharing the same displaced corner coordinates. Lateral
// bowing and fold shapes visualize the reduced axial state, not measured FEM.
function shell(index){
 const xyz=[],uv=[],faces=[],shape=[],r=.006
 function coord(i,n,length){
  if(i===0||i===n)return (i?1:-1)*length/2
  return ((i-1)/(n-2)-.5)*(length-2*r)
 }
 function face(width,height,n,m,start,size,point){
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const u=coord(i,n,width),v=coord(j,m,height)
   const [x,y,z]=point(u,v)
   const a=clamp(x,-W/2+r,W/2-r),b=clamp(y,-D/2+r,D/2-r),c=clamp(z,-H/2+r,H/2-r)
   const scale=r/Math.hypot(x-a,y-b,z-c)
   const X=a+(x-a)*scale,Y=b+(y-b)*scale,Z=c+(z-c)*scale
   const k=xyz.length/3,t=.5+Z/H
   xyz.push(X,Y,t)
   uv.push((2+508*(u/width+.5))/512,(start+2+(size-4)*(v/height+.5))/896)
   if(i<n&&j<m)faces.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
   const q=2*X/W,s=2*Y/D,wave=Math.sin(Math.PI*t)
   const shift=.055*Math.sin(3*q+index*2)+.052*Math.cos(2.5*s+index)
   const lower=(t-.32-shift)/.078,upper=(t-.68+.6*shift)/.071
   const fold=Math.exp(-lower*lower)+.82*Math.exp(-upper*upper)
   const bend=.113*wave
   const crease=wave*(.032-.153*fold)
   shape.push(q*(1-.65*s*s),s*(1-.65*q*q),bend,crease,fold,
    (1-.025*(index%4))*(.78+.22*Math.min(1,Math.min(t,1-t)*17)))
  }
 }
 for(const sign of [-1,1]){
  face(W,H,20,26,0,256,(u,v)=>[-sign*u,sign*D/2,v])
  face(D,H,16,26,256,256,(u,v)=>[sign*W/2,sign*u,v])
  face(W,D,20,16,512,384,(u,v)=>[u,sign*v,sign*H/2])
 }
 const rest=new Float32Array(xyz),modes=new Float32Array(shape)
 const geometry=new T.BufferGeometry()
 const position=new T.BufferAttribute(new Float32Array(rest.length),3).setUsage(T.DynamicDrawUsage)
 const color=new T.BufferAttribute(new Float32Array(rest.length),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',position);geometry.setAttribute('color',color)
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(faces)
 let priorHeight,priorFold,priorHeat
 function deform(b,showHeat){
  const h=b.top-b.base,axial=Math.max(0,1-h/H),set=b.plastic/H
  if(priorHeight===h&&priorFold===set&&priorHeat===showHeat)return
  priorHeight=h;priorFold=set;priorHeat=showHeat
  for(let i=0,k=0,j=0;i<position.count;i++,k+=3,j+=6){
   const bulge=modes[j+2]*axial+modes[j+3]*set
   position.setXYZ(i,rest[k]+bulge*modes[j],rest[k+1]+bulge*modes[j+1],h*rest[k+2])
   const fold=modes[j+4]
   if(showHeat){
    const level=Math.min(1,1.9*axial+set*fold*2.35)
    const c=ramp[Math.round(level*255)]
    color.setXYZ(i,c.r,c.g,c.b)
   }else{
    const v=modes[j+5]*(1-1.08*set*fold)
    color.setXYZ(i,v,v,v)
   }
  }
  position.needsUpdate=color.needsUpdate=true
  geometry.computeVertexNormals()
  geometry.computeBoundingBox();geometry.computeBoundingSphere()
 }
 return {geometry,deform}
}

export function createRig(display,config={}){
 const root=new T.Group()
 root.name='CartonStack'
 const print=texture(printPixels??=packaging(),512,896)
 const kraft=new T.MeshStandardMaterial({name:'Kraft board',map:print,vertexColors:true,roughness:.82})
 const tint=new T.MeshStandardMaterial({name:'Axial compression',vertexColors:true,roughness:.68})
 const wire=new T.MeshBasicMaterial({wireframe:true,color:0x101e2b,transparent:true,opacity:.27,depthWrite:false})
 const materials=new Set([kraft,tint,wire]),geometries=new Set()
 function add(geometry,material){
  const mesh=new T.Mesh(geometry,material)
  mesh.name=material.name
  mesh.castShadow=mesh.receiveShadow=material!==wire
  root.add(mesh);materials.add(material);geometries.add(geometry)
  return mesh
 }
 if(config.bench!==false)pallet(add,texture(woodPixels??=grain(),256,64))
 const cartons=display.trial.layers.map((_,i)=>{
  const {geometry,deform}=shell(i)
  const body=add(geometry,kraft),lines=add(geometry,wire)
  body.name='Carton_'+(i+1)
  lines.raycast=()=>{}
  return {body,lines,deform}
 })
 let strain=false,disposed=false
 function render(){
  if(disposed)return
  const trial=display.trial
  for(let i=0;i<cartons.length;i++){
   const {body,lines,deform}=cartons[i],b=trial.layers[i]
   body.visible=i<trial.active;lines.visible=body.visible&&strain
   if(!body.visible)continue
   body.material=strain?tint:kraft
   body.position.z=lines.position.z=b.base
   deform(b,strain)
  }
 }
 function setStrain(on){strain=!!on;render()}
 setStrain(config.strain)
 return {root,render,setStrain,dispose(){
  if(disposed)return
  disposed=true
  root.removeFromParent()
  for(const geo of geometries)geo.dispose()
  for(const mat of materials){mat.map?.dispose();mat.dispose()}
  root.clear()
 }}
}
