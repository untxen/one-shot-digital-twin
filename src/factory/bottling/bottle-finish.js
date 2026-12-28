import * as T from 'three'
import {waterBottle} from '../../physics/fluids/water.js'

// The sample and the line use the same wide-mouth PET. All dimensions below
// are in the mould coordinate system, upstream of the 0.66 line transform.
const tau=2*Math.PI,scale=.66,R=.0875,sectors=32
function mesh(parent,name,geometry,material){
 const o=new T.Mesh(geometry,material)
 o.name=name;o.userData.kind='Mesh';parent.add(o);return o
}
function geometry(points,indices){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

// Resample the meridian of SimReady sodaBottle A01. Its long soda neck
// becomes a shorter neck to match the fill height, jaws and capper. Retain
// the heel, waist and taper, suppressing the irregularities of the coarse
// decimated silhouette before revolving it into a reusable die.
function mould(asset){
 const v=asset.result.find(p=>p.color==='soda').vertices
 const radius=(height,band=.003)=>{
  const radii=[]
  for(let i=0;i<v.length;i+=3){
   if(Math.abs(v[i+2]*.00001/asset.size[2]-height)<band)radii.push(Math.hypot(v[i],v[i+1]))
  }
  if(!radii.length)throw Error('Perfil PET incompleto en el modelo SimReady.')
  radii.sort((a,b)=>a-b)
  return radii[Math.floor(radii.length*.5)]
 }
 const wall=radius(.456),neck=radius(.642),r=h=>.086*radius(h)/wall
 const shoulder=h=>.038+.048*(radius(h)-neck)/(wall-neck)
 const profile=[
  [.0003,.007],[r(.006),.005],[r(0),0],[r(.021),.01],
  [.086,.031],[.0835,.036],[.086,.041],[.086,.305],
  [r(.491),.316],[shoulder(.543),.329],[shoulder(.602),.36],
  [.038,.378],[.038,.393],[.044,.394],[.044,.4],[.038,.401],
  [.038,.45],[.031,.45],[.031,.421]
 ]
 const surface=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20).rotateX(Math.PI/2)
 const p=Array.from(surface.attributes.position.array),idx=Array.from(surface.index.array)
 // Rolled thread stays on the neck when the spindle has not yet sealed it.
 const start=p.length/3
 for(let i=0;i<=18;i++){
  const a=tau*i/18,h=.428+i*.001
  for(const [d,z] of [[.03795,h-.00145],[.0406,h],[.03795,h+.00145]])p.push(d*Math.sin(a),-d*Math.cos(a),z)
  for(let j=0;j<2&&i>0;j++){
   const k=start+(i-1)*3+j
   idx.push(k,k+3,k+1,k+1,k+3,k+4)
  }
 }
 const shell=geometry(p,idx)
 // Smooth the angular seam of the lathe, retaining the thread's own normals.
 shell.attributes.normal.array.set(surface.attributes.normal.array)
 return shell
}

// Variable ring resolution. Most faces go to the knurling where they
// actually change the silhouette, leaving the sealing disk inexpensive.
function closure(){
 const p=[],idx=[]
 let last=0,count=0
 function ring(r,h,n=18,ridge=0){
  const first=p.length/3
  for(let k=0;k<n;k++){
   const a=tau*k/n,d=r+(k%2?ridge:0)
   p.push(d*Math.sin(a),-d*Math.cos(a),h)
  }
  if(count){
   let i=0,j=0
   while(i<count||j<n){
    const l=last+i%count,t=first+j%n
    if((i+1)*n<=(j+1)*count)idx.push(l,last+(++i)%count,t)
    else idx.push(l,first+(++j)%n,t)
   }
  }
  last=first;count=n
 }
 ring(.0414,-.006);ring(.0439,-.006);ring(.0439,-.001)
 ring(.0417,-.0005);ring(.0417,.0004);ring(.0439,.0009)
 ring(.0435,.0029,72,.0015);ring(.0435,.0227,72,.0015)
 ring(.043,.0254);ring(.0405,.028);ring(.035,.028);ring(.033,.0268)
 const center=p.length/3;p.push(0,0,.0268)
 for(let i=0;i<count;i++)idx.push(last+i,last+(i+1)%count,center)
 // Embossed N on the inset crown, entirely below the spindle contact plane.
 const stroke=[[-.013,-.015],[-.007,-.015],[-.007,.004],[.007,-.015],[.013,-.015],[.013,.015],[.007,.015],[.007,-.004],[-.007,.015],[-.013,.015]]
 const base=p.length/3
 for(const h of [.0268,.0277])for(const [x,y] of stroke)p.push(x,y,h)
 for(let i=0;i<10;i++){
  const a=base+i,b=base+(i+1)%10
  idx.push(a,b,a+10,a+10,b,b+10)
 }
 for(const tri of T.ShapeUtils.triangulateShape(stroke.map(v=>new T.Vector2(...v)),[]))
  idx.push(...tri.map(i=>base+i+10))
 return geometry(p,idx)
}

// Cylindrical vector print remains legible in the CPU viewer, an exported
// USDZ and close views. Split at cylinder edges to avoid floating lettering.
function print(){
 const p=[],idx=[],da=tau/sectors
 function ribbon(x1,z1,x2,z2,w){
  const segments=[x1,x2]
  for(let i=Math.floor((x1+1e-8)/da)+1;i*da<x2-1e-8;i++)segments.splice(-1,0,i*da)
  for(let i=0;i<segments.length;i++){
   const a=segments[i],t=(a-x1)/(x2-x1)
   const z=z1+(z2-z1)*t,d=R*Math.cos(da/2)/Math.cos(a-Math.floor(a/da)*da-da/2)+.00034
   const j=p.length/3
   for(const h of [z-w/2,z+w/2])p.push(d*Math.sin(a),-d*Math.cos(a),h)
   if(i)idx.push(j-2,j,j-1,j-1,j,j+1)
  }
 }
 const quad=(x,y,w,h)=>ribbon(x,y,x+w,y,h)
 // NOVA lettering. Two opposing faces remain identifiable after rotation.
 for(const side of [0,Math.PI]){
  const X=x=>side+(x+8)/100
  quad(X(-74),.004,.07,.032);quad(X(-51),.004,.07,.032)
  ribbon(X(-67),.014,X(-51),-.006,.012)
  quad(X(-36),.004,.07,.032);quad(X(-13),.004,.07,.032)
  for(const z of [-.0085,.0165])quad(X(-29),z,.16,.007)
  ribbon(X(0),.014,X(13),-.006,.012);ribbon(X(13),-.006,X(26),.014,.012)
  ribbon(X(30),-.006,X(44),.014,.012);ribbon(X(44),.014,X(58),-.006,.012)
  quad(X(35),-.003,.18,.005)
  for(let i=0;i<16;i++){
   const a=i/16,b=(i+1)/16
   const wave=t=>-.03+.005*Math.cos((t-.5)*tau)
   ribbon(side+(a-.5)*Math.PI,wave(a),side+(b-.5)*Math.PI,wave(b),.0032)
  }
 }
 return geometry(p,idx)
}

// Shared microprint. Its graphic hierarchy is already carried by geometry.
// Only the secondary information needs browser type and a single GPU map.
function underprint(){
 if(typeof document==='undefined')return null
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=384
 const c=canvas.getContext?.('2d')
 if(!c)return null
 c.fillStyle='#ff8380';c.fillRect(0,0,2048,384)
 for(let n=0;n<3;n++){
  c.beginPath();c.moveTo(0,384)
  for(let x=0;x<=2048;x+=4)c.lineTo(x,248+n*29-48*Math.cos(x*tau/1024+n*.4))
  c.lineTo(2048,384);c.closePath()
  c.fillStyle=['#e15860','#ad3753','#ff9595'][n];c.fill()
 }
 c.textAlign='center';c.fillStyle='#430e31'
 c.fillRect(0,13,2048,4);c.fillRect(0,364,2048,3)
 for(const x of [0,1024,2048]){
  c.font='bold 30px sans-serif';c.fillText('A G U A   ·   0 7',x,73)
  c.font='bold 24px sans-serif';c.fillText('1 594 ml    /    SIN GAS',x,350)
 }
 for(const x of [512,1536]){
  c.font='bold 25px sans-serif';c.fillText('LÍNEA  07',x,72)
  c.font='bold 20px monospace';c.fillText('PET 01   ·   36 g',x,110)
  c.fillText('LOTE   NC-07',x,344)
  let dx=x-90
  for(const w of [2,1,1,3,2,1,4,1,1,1,2,2,3,1,1,1,2,1,3,2,1,2,1]){
   c.fillRect(dx,144,3*w,83);dx+=3*w+3
  }
  c.fillText('07 1594 036',x,252)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

export function bottleKit(asset){
 const shell=mould(asset),cap=closure(),sleeve=new T.CylinderGeometry(R,R,.103,sectors,1,true,-Math.PI).rotateX(Math.PI/2),ink=print()
 const plastic=new T.MeshStandardMaterial({name:'Cierre_HDPE_estriado',color:'#dc2530',roughness:.36,metalness:0,flatShading:true})
 const film=new T.MeshStandardMaterial({name:'Faja_Nova_07',color:'#d92439',roughness:.31,metalness:0,map:underprint()})
 const white=new T.MeshStandardMaterial({name:'Impresion_Nova_07',color:'#fff8e9',roughness:.36,metalness:0})
 function fill(o,at,options){return waterBottle(o,at,{...options,casing:shell,scale})}
 function seal(o){return mesh(o,'Tapon',cap,plastic)}
 function label(o){
  const band=mesh(o,'Etiqueta',sleeve,film)
  mesh(band,'Banda_NOVA',ink,white)
  return band
 }
 function sample(o){
  o.userData.provenance={url:asset.meta.url,license:asset.meta.license,author:'NVIDIA'}
  const p=new T.Group();p.name='PET_07';p.scale.setScalar(scale);p.userData.kind='Xform';o.add(p)
  fill(p,()=>({x:0,y:0,fill:1}),{end:1})
  seal(p).position.z=.427
  label(p).position.z=.1865
 }
 return {fill,seal,label,sample}
}
