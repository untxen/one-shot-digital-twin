import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Original assembly for a clear, non-pressurised mobile demonstrator. The
// dimensions below are in millimetres. Design references for the restraint
// cage and lockable discharge, not parts or ratings of the demo vessel:
// https://www.crp-us.com/product-types/azeotropic-separation-sight-glasses/
// https://assets.alfalaval.com/documents/pc37b47ff/alfa-laval-lkb-and-lkb-f-us-product-leaflet-en-us.pdf
const pi=Math.PI,tau=2*pi
const make=(name,color,metalness,roughness,map)=>{
 const m=new T.MeshStandardMaterial({name,color,metalness,roughness})
 if(map)m.userData.pbrTexture=map
 return m
}
const satin=make('Inox_cepillado','#b9c5cc',.78,.30,'satin')
const chrome=make('Inox_pulido','#d1dce0',.85,.19)
const seat=make('Acero_pavonado','#42525d',.72,.32,'satin')
const epdm=make('EPDM','#17232b',.06,.59)
const blue=make('Lacado_marino','#0a5680',.27,.34,'coat')
const ivory=make('Escala_volumetrica','#f6fbf7',.06,.43)
const signal=make('Bloqueo_de_valvula','#ff7a19',.16,.36,'coat')
// Match the material name used by both offline renderers. Two actual
// boundaries give the wall a visible edge without an extra transmission pass.
const clear=new T.MeshPhysicalMaterial({
 name:'Visor_policarbonato',color:'#b8dfed',roughness:.093,metalness:.012,
 clearcoat:.19,clearcoatRoughness:.082,ior:1.58,specularIntensity:.51,
 transparent:true,opacity:.105,depthWrite:false
})

// Separate normals on each bevel, cylindrical highlights around the bore.
// Using a profile preserves the opening through every flange and lid.
function turned(profile,segments=72){
 const p=[],n=[],uv=[],indices=[]
 for(let j=1;j<profile.length;j++){
  const [a,z]=profile[j-1],[b,h]=profile[j]
  const dr=b-a,dz=h-z,d=Math.hypot(dr,dz),offset=p.length/3
  for(let i=0;i<=segments;i++){
   const theta=tau*i/segments,x=Math.sin(theta),y=-Math.cos(theta)
   p.push(a*x,a*y,z,b*x,b*y,h)
   n.push(x*dz/d,y*dz/d,-dr/d,x*dz/d,y*dz/d,-dr/d)
   const u=theta*(a+b)/850
   uv.push(u,(a+z)/425,u,(b+h)/425)
   const k=offset+2*i
   if(i<segments)indices.push(k,k+2,k+1,k+1,k+2,k+3)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 return g
}

// Printed arcs follow the transparent shell rather than floating off its
// tangent plane. All marks survive export without a browser canvas or font.
function arc(radius,angle,x,z,w,h){
 const segments=Math.max(1,Math.ceil(w/8))
 const g=new T.PlaneGeometry(w,h,segments)
 const {position:p,normal:n}=g.attributes
 for(let i=0;i<p.count;i++){
  const t=angle+(x+p.getX(i))/radius,c=Math.cos(t),s=Math.sin(t)
  p.setXYZ(i,radius*s,-radius*c,z+p.getY(i))
  n.setXYZ(i,s,-c,0)
 }
 return g
}
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const strokes={a:[0,1.6,2,0],g:[0,0,2,0],d:[0,-1.6,2,0],f:[-1,.8,0,1.6],e:[-1,-.8,0,1.6],b:[1,.8,0,1.6],c:[1,-.8,0,1.6]}
function number(draw,value,x,z,size){
 const str=String(value)
 for(let i=0;i<str.length;i++){
  const u=x+(i-(str.length-1)/2)*3.25*size
  for(const key of digits[str[i]]){
   const [dx,dz,w,h]=strokes[key]
   draw(u+dx*size,z+dz*size,(w+.42)*size,(h+.42)*size)
  }
 }
}
export const litreHeight=({base,radius},litres)=>base+litres/(1000*pi*radius**2)

export function tankHardware(root,spec){
 const batches=new Map()
 function add(m,g,x=0,y=0,z=0,angle=0){
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  if(!batches.has(m))batches.set(m,[])
  batches.get(m).push(g.translate(x,y,z).rotateZ(angle))
 }
 const box=(m,x,y,z,w,d,h,angle=0,bevel=0)=>add(m,bevel?new RoundedBoxGeometry(w,d,h,1,bevel):new T.BoxGeometry(w,d,h),x,y,z,angle)
 const cyl=(m,x,y,z,r,h,sides=16,angle=0)=>add(m,new T.CylinderGeometry(r,r,h,sides).rotateX(pi/2),x,y,z,angle)
 const axial=(m,x,z,r,length,axis='x',sides=24)=>add(m,new T.CylinderGeometry(r,r,length,sides).rotateZ(axis==='x'?pi/2:0),x,0,z)
 const band=(m,inner,outer,z,h,n=72)=>add(m,turned([[inner,z],[outer,z],[outer,z+h],[inner,z+h],[inner,z]],n))
 const gasket=(m,r,z,d,n=72)=>add(m,new T.TorusGeometry(r,d,6,n),0,0,z)
 function capScrew(x,y,z,r,angle=0){
  cyl(seat,x,y,z+.9,r*1.35,1.8,14,angle)
  cyl(chrome,x,y,z+1.6+r*.42,r,r*.84,12,angle)
  cyl(epdm,x,y,z+1.7+r*.84,r*.54,.5,6,angle)
 }

 // Base rails and four isolation mounts sit on the MiR deck. A rolled
 // perimeter traps the tray, with clear access to the four anchor bolts.
 for(const side of [-1,1]){
  // The actual DFKI deck is at 353.99 mm, 1.01 below the mount origin.
  box(seat,0,side*217,4.495,583,68,11.01,0,3)
  box(blue,0,side*255,21,557,9,23,0,3)
  for(const x of [-266,266]){
   cyl(epdm,x,side*217,13.5,23,7,24)
   cyl(chrome,x,side*217,18,24,2,24)
   capScrew(x,side*217,31,7)
  }
 }
 box(satin,0,0,25,588,502,12,0,5)
 // Three distinct lands give the bottom seat a visible gasket, a dark
 // reveal and a rounded edge. The wet face lies exactly at the solver base.
 cyl(seat,0,0,35,251,8,80)
 cyl(satin,0,0,50.5,253,23,96)
 band(blue,247,257,39,19)
 band(chrome,243.5,254,58,8)
 band(epdm,236.5,249,62,7)
 gasket(seat,247,68,2.4)
 cyl(epdm,0,0,62.12,45,.24,40)
 cyl(chrome,0,0,62.35,42,.35,40)
 for(let k=-4;k<=4;k++)box(epdm,0,k*7,62.62,2*Math.sqrt(35**2-(k*7)**2),2.7,.22)
 // There is radial clearance for the area-corrected free-surface grid and
 // axial clearance for the highest allowed wave. A domed clear cover rises
 // to the central service neck, remaining transparent directly over the wave.
 add(clear,turned([[236.5,69],[243,69],[243,537],[240,545],[228,549],[61,555],
  [61,558],[55,558],[55,548],[226,543],[236.5,543],[236.5,69]],112))
 band(epdm,243,250,526,7)
 band(seat,242.6,253,532,3.8)
 add(satin,turned([[242.8,535],[255,535],[257,537],[257,550],[254,553],
  [231,553],[227,551],[227,549],[240,545],[242.8,537],[242.8,535]],88))
 gasket(chrome,255.7,542.5,1.85)
 band(epdm,233,238,552,2)
 // Four clamping ears actually meet both flanges. Each stud has a
 // shoulder, two washers, a hex nut and the threaded tail above the nut.
 for(let i=0;i<4;i++){
  const t=(i+.5)*pi/2
  box(satin,0,-262,48.5,44,58,35,t,5)
  box(satin,0,-263,544,42,56,18.8,t,4)
  cyl(seat,0,-271,68,15,4,20,t)
  cyl(chrome,0,-271,75,12,10,18,t)
  cyl(satin,0,-271,305,6,460,14,t)
  cyl(chrome,0,-271,529,10.5,12,16,t)
  cyl(seat,0,-271,554.2,15,1.6,18,t)
  cyl(chrome,0,-271,556,13,2,18,t)
  cyl(satin,0,-271,563,12,12,6,t)
  cyl(seat,0,-271,572.5,6,7,12,t)
  for(let j=0;j<3;j++)cyl(chrome,0,-271,570+2*j,6.45,.88,12,t)
  for(const d of [-.49,.49]){
   const az=t+d
   const brace=d<0&&(i===1||i===2)
   if(brace){
    // The vent's weight is carried by a forked bracket, leaving the
    // leading half of the transparent cover clear for inspection.
    box(seat,0,-240,554.5,20,20,3,az,1.3)
    box(satin,0,-154,558,12,182,4,az,1.5)
    box(chrome,0,-154,560.25,4,151,.9,az)
   }
   capScrew(0,-245,brace?560:553,5,az)
  }
 }

 // The blue sanitary cap and baffled vent sit on the neck of the clear
 // cover. A hinged V band with a transverse pin captures both ferrules.
 band(seat,56,68,554,4,48)
 band(chrome,54,70,558,5,48)
 cyl(epdm,0,0,564,69,2,48)
 cyl(blue,0,0,569,69,8,56)
 band(chrome,68.5,73,559.5,9,56)
 band(seat,72.5,73.6,563,2,56)
 for(const s of [-1,1]){
  box(satin,s*73,0,564,13,22,12,0,2)
  cyl(seat,s*76,0,566,4,13,12)
  cyl(chrome,s*76,0,573,5,2,10)
 }
 axial(chrome,78,564,3,61,'y',10)
 box(signal,78,21,564,9,25,11,0,3)
 gasket(chrome,55,572.8,1.3,44)
 cyl(seat,0,0,575,30,4,32)
 cyl(chrome,0,0,578,29,2,32)
 cyl(epdm,0,0,582.5,24,7,30)
 for(let i=0;i<16;i++)box(satin,0,-24,582.5,3.8,2.4,7,tau*i/16)
 cyl(satin,0,0,587.5,31,3,40)
 cyl(chrome,0,0,589.4,28,.9,40)
 cyl(blue,0,0,590.2,17,.95,32)
 number((x,y,w,h)=>add(ivory,new T.PlaneGeometry(w,h),x,y,590.98),'02',0,0,3.8)
 // A short capped bottom outlet runs in the axial space left by the
 // baseplate. The handle sits across the pipe when the valve is closed.
 axial(chrome,-269,51,13,35)
 axial(satin,-285,51,18,8)
 axial(seat,-290,51,17,2)
 axial(chrome,-295,51,18,8)
 axial(satin,-314,51,23,30)
 axial(epdm,-314,51,23.5,2)
 for(let i=0;i<4;i++){
  const t=(i+.5)*pi/2,y=15*Math.sin(t),z=51+15*Math.cos(t)
  add(chrome,new T.CylinderGeometry(3.4,3.4,5,6).rotateZ(pi/2),-331,y,z)
 }
 axial(chrome,-344,51,12,30)
 axial(satin,-361,51,18,7)
 axial(epdm,-365,51,18,2)
 axial(chrome,-370,51,19,8)
 axial(blue,-379,51,15,10,'x',12)
 axial(epdm,-384,51,11,1)
 cyl(satin,-314,0,84,8,26)
 cyl(seat,-314,0,98,14,4)
 cyl(chrome,-314,0,103,10,6)
 box(chrome,-314,-25,104,11,58,4,0,1.5)
 box(signal,-314,-65,104,16,56,10,0,4)
 box(seat,-314,-38,97,5,37,2)
 cyl(satin,-314,0,108,5,4,6)

 // Remote-reading thermometer on the front-left tie rod. No pressure
 // gauge on a vented vessel. The 20 °C pointer is a nominal marking,
 // independent of the mechanical free-surface simulation.
 {
  const t=-pi/4,centre=277
  const radial=(m,x,r,z,radius,depth,n=24)=>
   add(m,new T.CylinderGeometry(radius,radius,depth,n),x,-r,z,t)
  cyl(satin,0,-271,centre,11,30,16,t)
  for(const s of [-1,1])cyl(seat,0,-271,centre+14*s,11.5,2,16,t)
  box(seat,0,-283,centre,14,9,20,t)
  radial(satin,0,294,centre,36,14,32)
  radial(chrome,0,302,centre,37,4,32)
  radial(epdm,0,304,centre,34,2,32)
  radial(ivory,0,305,centre,32,1,32)
  const ink=(x,z,w,h,b=0,m=epdm,r=305.9)=>
   add(m,new T.PlaneGeometry(w,h).rotateX(pi/2).rotateY(b),x,-r,centre+z,t)
  const dial=v=>(v-30)*pi/40
  for(let v=0;v<=60;v+=2){
   const b=dial(v),u=Math.sin(b),w=Math.cos(b),major=v%10===0
   const d=major?27.5:29
   ink(d*u,d*w,major?1.4:.75,major?5:2,b)
   if(v%20===0)number(ink,v,u*19.5,w*19.5,1.42)
  }
  ink(-2.2,-11,1,7)
  for(const s of [-1,1])ink(.3,-11+3*s,4.2,1)
  add(epdm,new T.TorusGeometry(1.05,.42,4,10).rotateX(pi/2),-5.8,-305.95,centre-8,t)
  const b=dial(20)
  ink(10*Math.sin(b),10*Math.cos(b),2.1,30,b,signal,306.65)
  radial(seat,0,306.5,centre,3.8,2.4,14)
  radial(chrome,0,308,centre,2,1,12)

  // Armoured capillary with a short service bend, two clips and a
  // compression elbow at the thermowell in the lower stainless seat.
  cyl(chrome,0,-294,237,6.6,11,6,t)
  cyl(seat,0,-294,229,4.7,6,12,t)
  const path=[[0,294,227],[0,294,211],[-6,282,192],[-10,271,166],
   [-10,271,143],[-12,271,122],[-27,270,105],[-48,269,91],[-50,269,70]]
  const line=new T.CatmullRomCurve3(path.map(([x,r,z])=>new T.Vector3(x,-r,z)))
  add(epdm,new T.TubeGeometry(line,30,2.35,7,false),0,0,0,t)
  for(const z of [141,165]){
   cyl(chrome,0,-271,z,8,6,14,t)
   cyl(satin,-10,-271,z,4,6,12,t)
  }
  radial(seat,-50,253,49,10,5,16)
  radial(chrome,-50,259,49,9.5,8,6)
  radial(satin,-50,267,49,7,10,14)
  cyl(satin,-50,-269,54,7,20,14,t)
  cyl(chrome,-50,-269,66,8,8,6,t)
  cyl(seat,-50,-269,72,5,5,12,t)
 }

 // Nominal charge and calibration are separate. A 62 L orange line
 // denotes the prescribed mass. The meniscus moves relative to it.
 const level=v=>litreHeight(spec,v)*1000
 for(const a of [pi/6,-pi/3]){
  const ink=(x,z,w,h)=>add(ivory,arc(244.1,a,x,z,w,h))
  add(epdm,arc(243.45,a,0,(level(5)+level(78))/2,39,level(78)-level(5)+16))
  for(let litres=5;litres<=78;litres++){
   const major=litres%10===0,mid=litres%5===0
   if(major)number(ink,litres,6.6,level(litres),3.35)
   if(litres===62)continue
   const len=major?14:mid?10:5
   ink(-18+len/2,level(litres),len,major?2.3:mid?1.8:1)
  }
  ink(1,level(75.5),1.85,13)
  ink(5,level(75.5)-5.6,9,1.8)
  add(signal,arc(244.2,a,-4,level(62),40,3))
 }
 const plate=(x,y,w,h)=>add(ivory,arc(257.85,0,x,48.5+y,w,h))
 number(plate,62,-4,0,3.25)
 plate(13,0,1.8,12);plate(16,-5.1,7,1.8)
 for(const s of [-1,1])add(chrome,arc(257.7,0,s*32,48.5,9,1.65))

 // Each finish is one indexed mesh in both the editor and in OpenUSD.
 for(const [material,parts] of batches){
  const g=mergeGeometries(parts)
  g.scale(.001,.001,.001)
  for(const part of parts)part.dispose()
  const item=new T.Mesh(g,material)
  item.name=material===clear?'Pared_de_la_cuba':material.name
  item.userData.kind='Mesh'
  if(material===clear)item.renderOrder=7
  root.add(item)
 }
}
