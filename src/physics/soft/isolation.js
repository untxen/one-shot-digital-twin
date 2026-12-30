import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {isolationSpec} from './isolation-spec.js'
export {isolationSpec}

const tau=2*Math.PI,magnification=20
function parameters(config){
 const values={}
 for(const [key,value] of Object.entries(isolationSpec.defaults)){
  const [lo,hi]=isolationSpec.limits[key]
  values[key]=T.MathUtils.clamp(Number.isFinite(config[key])?config[key]:value,lo,hi)
 }
 return values
}

// Vertical motion of a rigid, guided bedplate about its loaded equilibrium.
// The drive maintains constant rotor speed. U = eccentric mass × radius.
// m x'' + c x' + k x = U w² sin(w t), with x(0) = x'(0) = 0.
// Four identical spring-damper pairs act in parallel. The horizontal bearing
// reaction, pitch and roll are taken by the guides, not by this single DOF.
export function createTrial(config={}){
 const {mass:m,rpm,stiffness,damping,unbalance}=parameters(config)
 const k=4*stiffness*1000,w=rpm*tau/60,wn=Math.sqrt(k/m),zeta=damping/100
 const a=zeta*wn,c=2*m*a,b=wn*Math.sqrt(1-zeta*zeta),amplitude=unbalance*1e-6*w*w
 // Closed-form particular solution plus the decaying free vibration.
 // All available damping ratios are positive and below one.
 const d=k-m*w*w,q=c*w,den=d*d+q*q
 const S=amplitude*d/den,C=-amplitude*q/den,H=-C,J=(a*H-w*S)/b
 const transmissibility=100*Math.hypot(k,q)/Math.sqrt(den)
 function sample(t){
  const s=Math.sin(w*t),co=Math.cos(w*t),u=Math.sin(b*t),v=Math.cos(b*t)
  const decay=Math.exp(-a*t),h=H*v+J*u
  const x=S*s+C*co+decay*h
  const velocity=w*(S*co-C*s)+decay*(b*(J*v-H*u)-a*h)
  const drive=amplitude*s,reaction=k*x+c*velocity
  return {t,x,velocity,drive,reaction}
 }
 let state=sample(0),dissipated=0,work=0,peakTravel=0,peakTransmitted=0
 function step(dt){
  if(!(dt>0&&Number.isFinite(dt))||state.t>=3)return false
  const start=state.t,end=start+dt>=3-1e-12?3:start+dt
  // Integrate power, not displacement. Subsampling also resolves peaks
  // between the editor's 120 Hz frames, including near resonance.
  const n=Math.max(1,Math.ceil((end-start)*1200-1e-8)),h=(end-start)/n
  for(let i=1;i<=n;i++){
   const p=state,r=sample(start+(i-.5)*h),s=sample(i===n?end:start+i*h)
   dissipated+=h*c/6*(p.velocity**2+4*r.velocity**2+s.velocity**2)
   work+=h/6*(p.drive*p.velocity+4*r.drive*r.velocity+s.drive*s.velocity)
   peakTravel=Math.max(peakTravel,Math.abs(r.x),Math.abs(s.x))
   peakTransmitted=Math.max(peakTransmitted,Math.abs(r.reaction),Math.abs(s.reaction))
   state=s
  }
  return true
 }
 function read(){
  const {t,x,velocity,drive,reaction}=state,az=(drive-reaction)/m
  return {time:t,angle:w*t,displacement:x,velocity,drive,reaction,accelerationZ:az,
   travel:1000*Math.abs(x),transmitted:Math.abs(reaction),acceleration:Math.abs(az),
   excitation:Math.abs(drive),dissipated,work,energy:.5*(k*x*x+m*velocity*velocity),
   peakTravel:1000*peakTravel,peakTransmitted,naturalHz:wn/tau,transmissibility}
 }
 return {step,read}
}

// Each subassembly is batched by finish. The springs alone need changing
// vertex data, so all four instances share the same analytical helix.
function batch(parent){
 const parts=new Map()
 function put(mat,g){
  if(!parts.has(mat))parts.set(mat,[])
  if(g.index){parts.get(mat).push(g.toNonIndexed());g.dispose()}
  else parts.get(mat).push(g)
 }
 function box(mat,x,y,z,w,d,h,r=0){
  const g=r?new RoundedBoxGeometry(w,d,h,2,r):new T.BoxGeometry(w,d,h)
  put(mat,g.translate(x,y,z))
 }
 function cyl(mat,x,y,z,r,h,n=32,axis='z'){
  const g=new T.CylinderGeometry(r,r,h,n)
  if(axis==='x')g.rotateZ(-tau/4)
  if(axis==='z')g.rotateX(tau/4)
  put(mat,g.translate(x,y,z))
 }
 function disc(mat,x,y,z,r,length,n=64){cyl(mat,x,y,z,r,length,n,'x')}
 function finish(){
  for(const [mat,items] of parts){
   const geometry=mergeGeometries(items)
   for(const g of items)g.dispose()
   const part=new T.Mesh(geometry,mat)
   part.name=mat.name;part.castShadow=part.receiveShadow=true
   parent.add(part)
  }
 }
 return {put,box,cyl,disc,finish}
}

function spring(){
 const turns=5,n=turns*28,sides=10,r=.047,wire=.0064
 const g=new T.BufferGeometry(),indices=[]
 const size=(n+1)*sides*3
 const attribute=name=>{
  const a=new T.BufferAttribute(new Float32Array(size),3).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
 }
 const p=attribute('position'),normal=attribute('normal')
 const ring=Array.from({length:sides},(_,j)=>[Math.cos(tau*j/sides),Math.sin(tau*j/sides)])
 const winding=Array.from({length:n+1},(_,i)=>[Math.cos(tau*turns*i/n),Math.sin(tau*turns*i/n)])
 for(let i=0;i<n;i++)for(let j=0;j<sides;j++){
  const a=i*sides+j,b=i*sides+(j+1)%sides
  indices.push(a,a+sides,b,b,a+sides,b+sides)
 }
 g.setIndex(indices)
 function resize(height){
  const pitch=height/(tau*turns),norm=Math.hypot(pitch,r),q=pitch/norm,s=r/norm
  for(let i=0;i<=n;i++){
   const [x,y]=winding[i]
   for(let j=0;j<sides;j++){
    const [u,v]=ring[j],k=i*sides+j
    // Radial and binormal unit vectors preserve the wire cross-section.
    const nx=u*x+v*y*q,ny=u*y-v*x*q,nz=v*s
    normal.setXYZ(k,nx,ny,nz)
    p.setXYZ(k,r*x+wire*nx,r*y+wire*ny,height*i/n+wire*nz)
   }
  }
  p.needsUpdate=normal.needsUpdate=true
  g.computeBoundingSphere();g.computeBoundingBox()
 }
 return {geometry:g,resize}
}

function bench(b,m){
 b.box(m.graphite,0,0,-.116,.942,.668,.038,.016)
 b.box(m.frame,0,0,-.064,.98,.70,.09,.014)
 b.box(m.steel,0,0,-.012,.96,.688,.024,.008)
 b.box(m.graphite,0,-.351,-.063,.85,.005,.046)
 for(let i=-15;i<=15;i++){
  const x=i*.026
  b.put(m.yellow,new T.BoxGeometry(.012,.002,.04).rotateY(.45).translate(x,-.355,-.063))
 }
 for(const y of [-.30,.30])for(const x of [-.435,.435]){
  b.cyl(m.graphite,x,y,.002,.022,.005)
  b.cyl(m.chrome,x,y,.009,.014,.013,6)
 }
 // Fixed datum with a sliding pointer attached to the suspended plate.
 b.box(m.frame,0,-.315,.008,.124,.057,.016,.005)
 b.box(m.steel,0,-.315,.153,.098,.018,.29,.006)
 b.box(m.graphite,0,-.325,.155,.086,.004,.269)
 for(let i=-6;i<=6;i++){
  const w=i%2?.022:.039
  b.box(i?m.cream:m.cyan,-.035+w/2,-.328,.216+i*.01,w,.001,i?.002:.004)
 }
 b.cyl(m.chrome,0,-.329,.061,.012,.007,6,'y')
}

function housing(b,m){
 const z=.448
 b.box(m.frame,0,0,.219,.823,.563,.036,.012)
 b.box(m.steel,0,0,.241,.814,.556,.01,.004)
 b.box(m.cyan,0,-.282,.218,.76,.002,.004)
 for(const side of [-1,1]){
  b.box(m.teal,0,side*.124,.258,.409,.081,.024,.006)
  b.box(m.teal,0,side*.097,.303,.364,.044,.089,.009)
  for(const x of [-.16,.16]){
   b.cyl(m.graphite,x,.141*side,.271,.019,.004)
   b.cyl(m.chrome,x,.141*side,.279,.013,.012,6)
  }
 }
 b.disc(m.teal,0,0,z,.153,.43)
 // Cast cooling fins and machined bearing flanges.
 for(let i=0;i<34;i++){
  const a=i*tau/34
  if(Math.abs(Math.cos(a))>.87)continue
  b.put(m.enamel,new T.BoxGeometry(.385,.008,.038).translate(0,0,.168).rotateX(a).translate(0,0,z))
 }
 for(const side of [-1,1]){
  b.disc(m.enamel,.201*side,0,z,.177,.019)
  b.disc(m.graphite,.216*side,0,z,.164,.012)
  b.disc(m.teal,.228*side,0,z,.164,.019)
  b.disc(m.steel,.240*side,0,z,.153,.008)
  for(let i=0;i<10;i++){
   const a=tau*i/10
   b.disc(m.chrome,.246*side,.143*Math.cos(a),z+.143*Math.sin(a),.008,.01,6)
  }
 }
 b.disc(m.frame,-.274,0,z,.154,.064)
 b.disc(m.steel,-.309,0,z,.14,.006)
 b.disc(m.graphite,-.313,0,z,.128,.004)
 for(let i=-8;i<=8;i++){
  const offset=i*.014
  b.box(m.steel,-.317,offset,z,.005,.004,2*Math.sqrt(.128**2-offset**2))
 }
 b.disc(m.frame,.255,0,z,.128,.024)
 b.disc(m.chrome,.279,0,z,.047,.035)
 // Read the angle of the eccentric against a fixed graduated bezel.
 for(let i=0;i<48;i++){
  b.put(i?m.cream:m.yellow,new T.BoxGeometry(.003,i%4?.003:.005,i%4?.007:.014)
   .translate(0,0,.12).rotateX(i*tau/48).translate(.268,0,z))
 }
 // Electrical connection box, cable gland and moulded strain relief.
 b.box(m.teal,0,0,.613,.167,.138,.059,.009)
 b.box(m.enamel,0,0,.657,.195,.184,.073,.01)
 b.box(m.graphite,0,0,.694,.196,.185,.006,.003)
 b.box(m.teal,0,0,.705,.20,.188,.017,.007)
 for(const x of [-.078,.078])for(const y of [-.072,.072])b.cyl(m.chrome,x,y,.716,.007,.006,6)
 b.cyl(m.graphite,0,-.093,.648,.036,.003,3,'y')
 b.cyl(m.yellow,0,-.095,.648,.031,.003,3,'y')
 const flash=new T.Shape()
 flash.moveTo(.007,.016);flash.lineTo(-.008,-.001);flash.lineTo(.001,-.001)
 flash.lineTo(-.006,-.013);flash.lineTo(.009,.003);flash.lineTo(0,.003);flash.closePath()
 b.put(m.graphite,new T.ShapeGeometry(flash).rotateX(tau/4).translate(0,-.097,.648))
 b.disc(m.chrome,-.108,0,.656,.024,.025,6)
 b.disc(m.graphite,-.131,0,.656,.018,.031)
 const cable=new T.CatmullRomCurve3([[-.145,0,.656],[-.236,-.014,.66],[-.272,-.084,.63],
  [-.27,-.157,.55],[-.264,-.172,.484],[-.264,-.154,.46]].map(p=>new T.Vector3(...p)))
 b.put(m.graphite,new T.TubeGeometry(cable,36,.011,10,false))
 b.cyl(m.chrome,-.264,-.152,.46,.02,.025,6,'y')
}

function eccentric(b,m,unbalance){
 b.disc(m.chrome,0,0,0,.108,.015)
 b.disc(m.graphite,.011,0,0,.103,.012)
 // The amber sector rotates in phase with the vertical disturbing force.
 if(unbalance){
  b.put(m.orange,new T.RingGeometry(.045,.100,40,1,tau/4-.82,1.64).rotateY(tau/4).translate(.0175,0,0))
  b.disc(m.steel,.023,.07,0,.021,.01)
  b.disc(m.chrome,.031,.07,0,.013,.012,6)
 }
 for(let i=0;i<10;i++){
  const a=i*tau/10
  if(unbalance&&Math.cos(a)>.58)continue
  b.disc(m.steel,.018,.081*Math.cos(a),.081*Math.sin(a),.013,.003,20)
  b.disc(m.dark,.020,.081*Math.cos(a),.081*Math.sin(a),.010,.002,20)
 }
 b.disc(m.chrome,.021,0,0,.036,.013)
 b.disc(m.frame,.034,0,0,.028,.017,6)
 b.box(m.cream,.043,0,.012,.002,.006,.024)
}

export function createRig(display,config={}){
 const settings=parameters(config)
 const root=new T.Group(),frame=new T.Group(),motor=new T.Group(),rotor=new T.Group()
 root.name='Isolation';frame.name='Foundation';motor.name='Motor';rotor.name='Rotor'
 frame.rotation.z=-tau/12
 root.add(frame);frame.add(motor);motor.add(rotor)
 rotor.position.set(.298,0,.448)
 const material=(name,color,metalness=.1,roughness=.46)=>new T.MeshStandardMaterial({name,color,metalness,roughness})
 const m={
  dark:material('Recess',0x090f17),graphite:material('Graphite',0x202731),
  frame:material('Bedplate',0x364355,.49,.39),steel:material('Steel',0x8e9da8,.58,.34),
  chrome:material('Polished steel',0xe0ebf4,.73,.23),teal:material('Motor casing',0x0b6777,.25,.37),
  enamel:material('Cooling fins',0x128299,.28,.32),cream:material('Graduations',0xf3f6f7),
  orange:material('Eccentric',0xff7110,.12,.34),yellow:material('Warning',0xffbb16),
  cyan:material('Datum',0x41e5f7),spring:material('Coil',0xff7615,.18,.3)
 }
 const fixed=batch(frame),moving=batch(motor),wheel=batch(rotor)
 if(config.bench!==false){
  bench(fixed,m)
  moving.box(m.frame,.061,-.311,.216,.019,.082,.018)
  moving.box(m.orange,.026,-.349,.216,.071,.008,.006)
 }
 housing(moving,m);eccentric(wheel,m,settings.unbalance)
 const helix=spring(),rods=[]
 const rodGeometry=new T.CylinderGeometry(.012,.012,1,24).rotateX(tau/4).translate(0,0,.5)
 for(const x of [-.327,.327])for(const y of [-.20,.20]){
  fixed.cyl(m.graphite,x,y,.008,.079,.016)
  fixed.cyl(m.steel,x,y,.022,.069,.012)
  fixed.cyl(m.frame,x,y,.030,.059,.006)
  fixed.cyl(m.graphite,x,y,.057,.024,.05)
  fixed.cyl(m.chrome,x,y,.084,.026,.008)
  moving.cyl(m.frame,x,y,.196,.066,.01)
  moving.cyl(m.chrome,x,y,.25,.021,.008)
  moving.cyl(m.graphite,x,y,.259,.014,.012,6)
  const coil=new T.Mesh(helix.geometry,m.spring),rod=new T.Mesh(rodGeometry,m.chrome)
  coil.name='Spring';rod.name='Piston'
  coil.position.set(x,y,.0394);rod.position.set(x,y,.088)
  coil.castShadow=coil.receiveShadow=rod.castShadow=rod.receiveShadow=true
  rods.push(rod);frame.add(coil,rod)
 }
 fixed.finish();moving.finish();wheel.finish()
 const cool=new T.Color(0x217dea),neutral=new T.Color(0x7fdfd8),hot=new T.Color(0xfc3522)
 let strain=false,disposed=false
 function render(){
  if(disposed)return
  const {displacement,angle,reaction}=display.read(),dz=displacement*magnification
  motor.position.z=dz;rotor.rotation.x=angle
  helix.resize(.1452+dz)
  for(const rod of rods)rod.scale.z=.103+dz
  if(strain)m.spring.color.copy(neutral).lerp(reaction<0?hot:cool,Math.min(1,Math.abs(reaction)/(settings.mass*9.81*.35)))
  else m.spring.color.setHex(0xff7615)
 }
 render()
 return {root,render,setStrain(enabled){strain=!!enabled;render()},dispose(){
  if(disposed)return
  disposed=true
  const resources=new Set(Object.values(m))
  root.traverse(o=>{if(o.geometry)resources.add(o.geometry)})
  root.removeFromParent();root.clear()
  for(const resource of resources)resource.dispose()
 }}
}
