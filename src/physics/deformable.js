import {DynamicDrawUsage,Float32BufferAttribute,Matrix4,Quaternion,Vector3} from 'three'

const bounded=(x,fallback)=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):fallback
export function deformation(input={}){
 return {stiffness:bounded(input?.stiffness,.48),damping:bounded(input?.damping,.18)}
}
const dampingRatio=d=>.03+.5*d+.43*d*d
// Default for a new material. A manually edited body.bounce takes precedence.
export function materialRestitution(config){
 const z=dampingRatio(deformation(config).damping)
 return Math.exp(-Math.PI*z/Math.sqrt(1-z*z))
}

function meshes(root){
 const list=[]
 function visit(o){
  if(o!==root&&o.userData.body)return
  if(o.isMesh)list.push(o)
  o.children.forEach(visit)
 }
 visit(root)
 return list
}
export function canDeform(o){
 if(!o||o.userData.joint||o.userData.softBody||o.userData.aiStation||o.userData.pandaCell)return false
 const parts=meshes(o)
 return parts.length>0&&parts.every(m=>{
  const p=m.geometry?.attributes.position
  return !m.isSkinnedMesh&&!m.isInstancedMesh&&!m.isBatchedMesh&&p?.itemSize===3&&p.count>=3&&
   p.array instanceof Float32Array&&!m.geometry.morphAttributes.position?.length
 })
}

// Coordinates in the rigid body's rotating frame include the authored world
// scale. This also handles offset child meshes and shared geometry safely.
function surface(mesh,frame,center){
 const original=mesh.geometry,geometry=original.clone()
 const local=frame.clone().multiply(mesh.matrixWorld),inverse=local.clone().invert()
 for(const name of ['position','normal']){
  const a=original.attributes[name]
  if(!a)continue
  const values=new Float32Array(3*a.count)
  for(let i=0;i<a.count;i++){values[3*i]=a.getX(i);values[3*i+1]=a.getY(i);values[3*i+2]=a.getZ(i)}
  geometry.setAttribute(name,new Float32BufferAttribute(values,3).setUsage(DynamicDrawUsage))
 }
 const attr=geometry.attributes.position
 const rest=new Float32Array(attr.count*3),p=new Vector3()
 for(let i=0;i<attr.count;i++)p.fromBufferAttribute(attr,i).applyMatrix4(local).sub(center).toArray(rest,3*i)
 function render(d,f){
  mesh.geometry=geometry
  const [xx,yy,zz,xy,xz,yz,tx,ty,tz]=d
  const trace=xx+yy+zz
  for(let i=0;i<attr.count;i++){
   const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2]
   const dx=xx*x+xy*y+xz*z,dy=xy*x+yy*y+yz*z,dz=xz*x+yz*y+zz*z
   // Axial shortening with lateral bulging strongest at the equator.
   const radial=(x*dx+y*dy+z*dz)/(x*x+y*y+z*z||1)
   const bulge=1+.38*f*(trace-radial)
   p.set(x*bulge+f*(tx-dx),y*bulge+f*(ty-dy),z*bulge+f*(tz-dz)).add(center).applyMatrix4(inverse)
   attr.setXYZ(i,p.x,p.y,p.z)
  }
  attr.needsUpdate=true
  geometry.computeVertexNormals()
  geometry.computeBoundingBox();geometry.computeBoundingSphere()
 }
 function reset(){mesh.geometry=original}
 return {render,reset,dispose(){reset();geometry.dispose()}}
}

// Reduced-order Kelvin–Voigt response. Rapier owns momentum, friction,
// restitution and the undeformed collision envelope. Its normal impulses
// excite six symmetric strain components in body coordinates. The other
// three components offset compression toward the loaded face. There is
// no duplicate gravity, impact event animation or synthetic ground plane.
export function deformableBody({object,body,collider,world,size,center,unit,carton=false}){
 const {stiffness,damping}=deformation(object.userData.deformable)
 object.updateWorldMatrix(true,true)
 const frame=new Matrix4().compose(object.getWorldPosition(new Vector3()),
  object.getWorldQuaternion(new Quaternion()),new Vector3(1,1,1)).invert()
 const parts=meshes(object).map(m=>surface(m,frame,center))
 const d=new Float64Array(9),v=new Float64Array(9),total=new Float64Array(9),crease=new Float64Array(9)
 const mass=body.mass(),length=2*Math.cbrt(size.x*size.y*size.z)
 // Effective spring k = E A / L. The stiffness control covers a 30:1
 // range in modulus. Use physical metres for k and stage units for J/mL.
 const k=580*30**stiffness*length*unit,omega=Math.sqrt(k/mass)
 const z=dampingRatio(damping),a=z*omega,b=omega*Math.sqrt(1-z*z)
 const dt=world.timestep,decay=Math.exp(-a*dt)
 const C=decay*Math.cos(b*dt),S=decay*Math.sin(b*dt)/b
 const sphere=object.userData.body.shape==='ball'
 const normal=new Vector3(),rotation=new Quaternion()
 let peak=0,strain=0,dirty=false,active=false,residual=0,factor=1
 function load(state,rate,r,x,y,z){
  state[0]+=rate*x*x;state[1]+=rate*y*y;state[2]+=rate*z*z
  state[3]+=rate*x*y;state[4]+=rate*x*z;state[5]+=rate*y*z
  state[6]+=r*rate*x;state[7]+=r*rate*y;state[8]+=r*rate*z
 }
 function step(){
  if(body.isSleeping()&&!active)return
  rotation.copy(body.rotation()).invert()
  world.contactPairsWith(collider,other=>world.contactPair(collider,other,(manifold,flipped)=>{
   let impulse=0
   for(let i=0;i<manifold.numContacts();i++)impulse+=manifold.contactImpulse(i)
   if(!(impulse>0))return
   manifold.normal(normal)
   if(flipped)normal.negate()
   // The wall comparison starts with up to four cartons in static
   // equilibrium. Only overload beyond that support can crease the board.
   const preload=carton?9.81*dt*(.25+4*Math.abs(normal.z)):0
   const speed=impulse/mass-preload
   if(!(speed>0))return
   const {x,y,z}=normal.applyQuaternion(rotation)
   const r=sphere?Math.max(size.x,size.y,size.z):Math.abs(x)*size.x+Math.abs(y)*size.y+Math.abs(z)*size.z
   load(v,speed/(2*r),r,x,y,z)
   active=true
   if(carton&&speed>.08){
    // Illustrative permanent set driven by normal impulse energy. Fold
    // progressively up to 18%, with each 1.5 J consuming 1-1/e of the
    // remaining crush allowance. Elastic vibration still decays separately.
    const energy=.5*mass*(speed-.08)**2
    const set=(.18-residual)*(-Math.expm1(-energy/1.5))
    load(crease,set,r,x,y,z)
    residual+=set
   }
  }))
  if(!active)return
  // Exact damped-oscillator propagation between contact impulses.
  let change=0
  for(let i=0;i<d.length;i++){
   const x=d[i],w=v[i]
   d[i]=(C+a*S)*x+S*w
   v[i]=(C-a*S)*w-omega*omega*S*x
   total[i]=d[i]+crease[i]
   change=Math.max(change,Math.abs(d[i]-x)/(i<6?1:length))
  }
  const n=Math.hypot(total[0],total[1],total[2],Math.SQRT2*total[3],Math.SQRT2*total[4],Math.SQRT2*total[5])
  strain=.42*Math.tanh(n/.42)
  factor=n?strain/n:1
  peak=Math.max(peak,strain)
  active=change>1e-7
  dirty||=active
 }
 function render(){
  if(!dirty)return false
  for(const part of parts)part.render(total,factor)
  dirty=false
  return true
 }
 return {step,render,get strain(){return strain},get peak(){return peak},get residual(){return residual},
  reset(){peak=strain=residual=0;dirty=active=false;d.fill(0);v.fill(0);total.fill(0);crease.fill(0);for(const part of parts)part.reset()},
  dispose(){for(const part of parts)part.dispose()}
 }
}
