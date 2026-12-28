import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3,tau=2*Math.PI,rad=Math.PI/180,clamp=T.MathUtils.clamp
const down=new V(0,0,-1),leg=.431
export const visitorColors=['#45d2c4','#ff934c']
const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}

// An original visitor avatar. Every part is batched per rigid link and finish.
// The pelvis and head are independently articulated; no stage prim is touched.
export function visitorAvatar(slot,software=false){
 const root=new T.Group(),parts=new Map(),finishes=[],trim=visitorColors[slot-1]
 root.name='Visitante '+slot;root.visible=false
 const materials=[
  [0xe8eced,.19,.3],[0x223342,.38,.31],[0x111921,.02,.75],[0x8293a1,.72,.28],[trim,.31,.34],[trim,.15,.22,1],[0x091b29,.15,.16],[0xf0fffa,.15,.23,1.8]
 ]
 const [white,metal,rubber,alloy,color,led,visor,lens]=materials.map(([color,metalness,roughness,glow=0])=>{
  const m=new T.MeshStandardMaterial({color,metalness,roughness,emissive:glow?color:0,emissiveIntensity:glow})
  finishes.push(m);return m
 })
 function pivot(parent,name,x=0,y=0,z=0){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g
 }
 function shape(link,mat,g,x,y,z){
  g.translate(x,y,z)
  let batch=parts.get(link)
  if(!batch){batch=new Map();parts.set(link,batch)}
  let bucket=batch.get(mat)
  if(!bucket){bucket=[];batch.set(mat,bucket)}
  g.deleteAttribute('uv')
  bucket.push(g.index?g.toNonIndexed():g)
  if(g.index)g.dispose()
 }
 function box(link,mat,x,y,z,w,d,h,r=0){
  shape(link,mat,r?new RoundedBoxGeometry(w,d,h,1,r):new T.BoxGeometry(w,d,h),x,y,z)
 }
 function shaft(link,mat,x,y,z,r,h,axis='z',r2=r){
  const g=new T.CylinderGeometry(r2,r,h,16)
  if(axis==='x')g.rotateZ(-Math.PI/2)
  if(axis==='z')g.rotateX(Math.PI/2)
  shape(link,mat,g,x,y,z)
 }
 function bearing(link,x,y,z,r,d,side){
  shaft(link,rubber,x,y,z,r,d,'x')
  shaft(link,alloy,x+side*d*.45,y,z,r*.82,d*.16,'x')
  shaft(link,metal,x+side*d*.55,y,z,r*.62,d*.07,'x')
  shaft(link,color,x+side*d*.59,y,z,r*.34,d*.05,'x')
 }
 const body=pivot(root,'Tronco'),head=pivot(body,'Cabeza',0,0,.736),hips=pivot(root,'Pelvis')
 box(body,metal,0,0,.018,.304,.19,.182,.056)
 box(body,white,0,.045,.009,.246,.13,.129,.037)
 box(body,color,0,.113,.013,.124,.014,.028,.005)
 for(let i=0;i<5;i++)shaft(body,i%2?alloy:rubber,0,0,.116+i*.033,.09,.031)
 box(body,metal,0,-.013,.39,.336,.2,.323,.058)
 box(body,white,0,.049,.427,.349,.157,.234,.06)
 box(body,white,0,-.09,.433,.309,.096,.253,.03)
 box(body,color,0,-.127,.465,.271,.056,.149,.025)
 box(body,metal,0,-.159,.426,.165,.016,.045,.007)
 for(let i=-2;i<=2;i++)box(body,rubber,.023*i,-.143,.346,.013,.012,.038,.003)
 box(body,color,0,.092,.335,.268,.078,.073,.021)
 box(body,metal,0,.13,.463,.198,.016,.086,.011)
 for(const s of [-1,1])box(body,led,.086*s,.14,.461,.009,.005,.046)
 // Seven-segment unit number on the breastplate.
 for(const [index,str] of ['abcdef',slot===1?'bc':'abdeg'].entries()){
  const x=.026-index*.052
  for(const [j,key] of ['a','g','d'].entries())if(str.includes(key))box(body,lens,x,.141,.485-.022*j,.023,.005,.005)
  for(const [j,key] of ['b','c','e','f'].entries())if(str.includes(key))box(body,lens,x+(j<2?-.014:.014),.141,.463+(j===0||j===3?.011:-.011),.005,.005,.018)
 }
 shaft(body,rubber,0,0,.595,.071,.151)
 shaft(body,alloy,0,0,.596,.08,.048)
 box(head,white,0,-.003,.009,.247,.214,.242,.067)
 box(head,metal,0,.074,-.005,.248,.117,.164,.045)
 box(head,visor,0,.118,0,.226,.083,.109,.037)
 box(head,color,0,-.012,.12,.143,.152,.025,.01)
 box(head,alloy,0,.09,-.093,.138,.057,.032,.011)
 box(head,led,0,-.112,.028,.134,.009,.021,.003)
 for(const s of [-1,1]){
  bearing(head,.121*s,-.013,.003,.068,.04,s)
  shaft(head,alloy,s*.052,.153,.008,.032,.023,'y')
  shaft(head,led,s*.052,.166,.008,.026,.008,'y')
  shaft(head,visor,s*.052,.172,.008,.016,.008,'y')
  shaft(head,lens,s*.052-.004,.177,.012,.006,.003,'y')
  for(let i=0;i<3;i++)box(head,metal,s*(.016+i*.014),.12,-.093,.006,.004,.014)
 }
 const links=[]
 for(const s of [-1,1]){
  const thigh=pivot(hips,'Muslo_'+s),shin=pivot(hips,'Pierna_'+s),foot=pivot(hips,'Pie_'+s)
  const arm=pivot(body,'Hombro_'+s,s*.214,0,.483),fore=pivot(arm,'Codo_'+s,0,0,-.289),palm=pivot(fore,'Mano_'+s,0,0,-.253)
  bearing(arm,0,0,0,.082,.112,s)
  shaft(arm,metal,0,0,-.145,.048,.29)
  box(arm,white,0,0,-.152,.103,.119,.182,.027)
  box(arm,color,0,0,-.109,.106,.122,.035,.01)
  bearing(fore,0,0,0,.053,.092,s)
  shaft(fore,metal,0,0,-.123,.041,.238)
  box(fore,white,0,0,-.131,.095,.105,.17,.032)
  shaft(fore,alloy,0,0,-.223,.044,.025)
  shaft(fore,color,0,0,-.241,.041,.013)
  box(palm,rubber,0,0,-.037,.059,.085,.084,.013)
  box(palm,white,.019*s,0,-.04,.031,.087,.073,.01)
  for(let j=0;j<4;j++){
   const h=[.062,.081,.087,.073][j],y=(j-1.5)*.021
   box(palm,metal,0,y,-.079-h/2,.025,.017,h,.005)
   box(palm,alloy,0,y,-.083-h*.42,.026,.019,.012,.004)
  }
  box(palm,metal,-s*.014,.049,-.065,.024,.027,.063,.01)
  bearing(thigh,0,0,0,.081,.12,s)
  shaft(thigh,metal,0,0,-.21,.062,.409)
  box(thigh,white,0,.013,-.194,.127,.146,.245,.031)
  box(thigh,color,0,.022,-.264,.131,.148,.046,.017)
  shaft(thigh,alloy,0,0,-.337,.068,.037)
  bearing(shin,0,0,0,.069,.119,s)
  box(shin,metal,0,.005,-.197,.101,.117,.345,.033)
  box(shin,white,0,.033,-.18,.117,.095,.223,.026)
  box(shin,alloy,0,-.049,-.205,.068,.046,.183,.017)
  shaft(shin,rubber,0,0,-.369,.048,.101)
  shaft(shin,color,0,0,-.33,.059,.035)
  bearing(foot,0,0,0,.051,.098,s)
  box(foot,rubber,0,.042,-.067,.142,.258,.047,.013)
  box(foot,white,0,.045,-.032,.137,.242,.064,.023)
  box(foot,metal,0,.136,-.032,.138,.078,.072,.018)
  links.push({s,thigh,shin,foot,arm,fore,palm})
 }
 for(const [link,batch] of parts)for(const [mat,geos] of batch){
  const mesh=new T.Mesh(mergeGeometries(geos),mat)
  mesh.castShadow=!software;mesh.receiveShadow=true;link.add(mesh)
  for(const g of geos)g.dispose()
 }
 parts.clear()
 if(!software){
  const mat=new T.MeshBasicMaterial({color:0x101920,transparent:true,opacity:.22,depthWrite:false})
  finishes.push(mat)
  const shade=new T.Mesh(new T.CircleGeometry(1,28),mat)
  shade.position.z=.026;shade.scale.set(.323,.276,1);root.add(shade)
 }
 const end=new V(),a=new V(),knee=new V(),bend=new V(),vec=new V()
 let phase=0,activity=0,dx=0,dy=1,lastX=0,lastY=0
 function pose(p,dt,waveSeconds=-1){
  const angle=p.yaw*rad,x=p.x-lastX,y=p.y-lastY,dist=Math.hypot(x,y)
  const valid=root.visible&&dt>0&&dist<.95
  const speed=valid?clamp(dist/dt,0,3.8):0
  if(!valid){activity=0;phase=0}
  const blend=1-Math.exp(-dt*15)
  activity+=(clamp(speed/.84,0,1)-activity)*blend
  if(valid&&dist>.0001){
   dx+=(x/dist-dx)*blend;dy+=(y/dist-dy)*blend
   phase=(phase+dist/1.055)%1
  }
  const u=dx*Math.cos(angle)-dy*Math.sin(angle),v=dx*Math.sin(angle)+dy*Math.cos(angle)
  lastX=p.x;lastY=p.y
  root.visible=true;root.position.set(p.x,p.y,0);root.rotation.z=-angle
  body.position.z=.921-.028*activity-.013*activity*Math.cos(phase*tau*2)
  // Turn the hips into a sidestep without rotating the line of sight. A
  // lateral target is limited to the remaining clearance between both shoes.
  const heading=clamp(Math.atan2(u,Math.abs(v)+.001),-1.42,1.42)*(v<-.15?-1:1)
  hips.rotation.z+=(-activity*heading-hips.rotation.z)*blend
  const sc=Math.sin(hips.rotation.z),cc=Math.cos(hips.rotation.z)
  const lateral=u*cc+v*sc,forward=-u*sc+v*cc
  body.rotation.z=hips.rotation.z*.38+.065*activity*Math.cos(phase*tau)*forward
  head.rotation.x=clamp(p.pitch*rad,-.5,.57);head.rotation.z=-body.rotation.z
  const wave=waveSeconds>=0?ramp(waveSeconds/.29)*ramp((1.85-waveSeconds)/.34):0
  for(const {s,thigh,shin,foot,arm,fore,palm} of links){
   const t=(phase+(s>0?0:.5))%1
   const travel=activity*.264*(t<.5?1-4*t:2*ramp(2*t-1)-1)
   const lift=t<.5?0:activity*.108*Math.sin(t*tau)**2
   a.set(s*.094,0,body.position.z)
   end.set(s*.094+clamp(lateral*travel,-.019,.019),forward*travel,.094+lift)
   // Closed-form two-link IK with the knee's bend plane biased forward.
   vec.subVectors(end,a)
   const len=vec.length()
   vec.divideScalar(len)
   bend.set(0,1,0).addScaledVector(vec,-vec.y).normalize()
   knee.lerpVectors(a,end,.5).addScaledVector(bend,Math.sqrt(Math.max(0,leg*leg-len*len/4)))
   thigh.position.copy(a);shin.position.copy(knee);foot.position.copy(end)
   thigh.quaternion.setFromUnitVectors(down,vec.subVectors(knee,a).normalize())
   shin.quaternion.setFromUnitVectors(down,vec.subVectors(end,knee).normalize())
   const raised=s>0?wave:0
   arm.rotation.set((-.14-.46*activity*forward*Math.cos(t*tau))*(1-raised),-s*(.098+1.381*raised),0)
   fore.rotation.set(.38*(1-raised),(-1.60+.21*Math.sin(13*waveSeconds))*raised,0)
   palm.rotation.set(0,.27*raised*Math.sin(13*waveSeconds),1.57*raised)
  }
 }
 function dispose(pass){
  root.removeFromParent()
  root.traverse(o=>{if(o.isMesh)o.geometry.dispose()})
  for(const m of finishes){pass?.decorated?.delete(m);m.dispose()}
 }
 return {root,pose,dispose}
}
