import {Vector3} from 'three'

const axes=['X','Y','Z']
const defaults={enabled:true,speed:.6,friction:.6,axis:'X'}
// Velocities use SI throughout the editor. The optional collision box uses
// the same local scene units as the geometry on the authoring prim.
export const boxFields={half:'double3',offset:'double3'}
export const conveyorFields={enabled:'bool',axis:'token',speed:'double',friction:'double',...boxFields}
export function describeConveyor(o){
 const settings=o?.userData?.conveyor
 if(!settings)return null
 const {enabled,speed,axis,friction}=settings
 return {id:o.uuid,name:o.userData.label||o.name,enabled,speed,axis,friction}
}

// Settings belong to the scene object so undo, duplication and a running
// simulation see the same state. Keep any explicitly fitted collision box.
export function setConveyor(doc,o,p={}){
 if(!o?.isObject3D||o===doc.root||o.userData.joint||o.userData.person||o.isCamera||o.isLight)
  throw Error('Selecciona una superficie o un grupo con volumen de colisión.')
 const b=o.userData.body
 if(b&&!['fixed','kinematic'].includes(b.mode))throw Error('La base de la cinta debe ser fija o cinemática.')
 if(b?.shape&&b.shape!=='box')throw Error('La cinta requiere una caja de colisión. Cambia la forma a caja.')
 if(!b?.half){
  const hasSurface=node=>!(node!==o&&node.userData.body)&&
   (node.isMesh&&node.geometry?.attributes.position?.count>0||node.children.some(hasSurface))
  if(!hasSurface(o))throw Error('Elige una malla o un grupo que contenga la superficie de la cinta.')
 }
 const {enabled,speed,friction,axis}={...defaults,...o.userData.conveyor,...p}
 if(typeof enabled!=='boolean')throw Error('Indica si la cinta está activa.')
 if(!Number.isFinite(speed)||Math.abs(speed)>20)throw Error('Velocidad de cinta entre −20 y 20 m/s.')
 if(!Number.isFinite(friction)||friction<0||friction>2)throw Error('Fricción de cinta entre 0 y 2.')
 if(!axes.includes(axis))throw Error('Elige X, Y o Z como eje local de la cinta.')
 o.updateWorldMatrix(true,false)
 const dir=new Vector3().setFromMatrixColumn(o.matrixWorld,axes.indexOf(axis)).normalize()
 if(!dir.lengthSq()||Math.abs(dir[doc.axis.toLowerCase()])>Math.SQRT1_2+1e-8)
  throw Error('El eje local de avance debe ser tangente a la cara superior de la cinta.')
 if(!b||!b.shape){
  o.userData.body={mode:'fixed',mass:1,friction:.5,bounce:0,...b,shape:'box'}
  o.userData.bodyEdit=true
 }
 o.userData.conveyor={enabled,speed,friction,axis}
 return describeConveyor(o)
}

// A fixed subassembly (end stop, guide, etc.) is distinct from the moving
// surface even when the USD meshes are nested underneath that surface.
function collisionBox(raw){
 const result={}
 for(const key of Object.keys(boxFields)){
  const field=raw[key]
  if(field==null)continue
  const vector=typeof field==='string'&&field.startsWith('(')&&field.endsWith(')')?
   field.slice(1,-1).split(',').map(x=>x.trim()?Number(x):NaN):field
  if(!Array.isArray(vector)||vector.length!==3||!vector.every(n=>Number.isFinite(n)&&Math.abs(n)<1e8&&(key!=='half'||n>0)))
   throw Error('Volumen de colisión incorrecto.')
  result[key]=vector
 }
 return result
}
export function restoreBox(o,raw,warnings){
 if(raw?.half==null||raw.half==='None')return
 try{
  o.userData.body={mode:'fixed',shape:'box',mass:1,friction:.5,bounce:0,...o.userData.body,...collisionBox(raw)}
  o.userData.boxOriginal=true
 }catch(e){warnings.push('No se pudo restaurar la colisión '+o.name+' · '+e.message)}
}
export function restoreConveyor(doc,o,raw,warnings){
 if(raw?.enabled==null||raw.enabled==='None')return
 const u=o.userData,old=u.body
 try{
  const parsed={}
  for(const [key,type] of Object.entries(conveyorFields)){
   const field=raw[key]
   // The compatibility USDA parser returns untyped strings for custom
   // attributes. USDC and the OpenUSD worker already return typed values.
   if(type==='double3')continue
   if(type==='double')parsed[key]=typeof field==='string'&&field.trim()?Number(field):field
   else if(type==='bool')parsed[key]=field==='true'?true:field==='false'?false:field
   else parsed[key]=field
  }
  u.body={mode:'fixed',shape:'box',mass:1,friction:.5,bounce:0,...old,...collisionBox(raw)}
  setConveyor(doc,o,parsed)
  u.conveyorDefault={...u.conveyor}
  u.conveyorOriginal=true
 }catch(e){
  if(old)u.body=old
  else delete u.body
  warnings.push('No se pudo restaurar la cinta '+o.name+' · '+e.message)
 }
}

// Signed Coulomb impulse. Also used by the line's guided one-dimensional drive.
export function tractionImpulse(slip,normalImpulse,friction,effectiveMass){
 const limit=Math.max(0,normalImpulse)*Math.max(0,friction)
 return Math.min(limit,Math.max(-limit,slip*effectiveMass))
}
function angularMobility(load,{x,y,z}){
 // Read Rapier's scratch matrix before issuing another WASM call.
 const I=load.effectiveWorldInvInertia()
 return Math.max(0,I.m11*x*x+I.m22*y*y+I.m33*z*z+2*(I.m12*x*y+I.m13*x*z+I.m23*y*z))
}

// Rapier JS exposes solver contacts but no writable tangent velocity for a
// single face. Solve the belt's tangential constraint after each normal solve.
// The resultant acts at the pressure centre, so a ball rolls, a box can tip
// and an object that leaves the belt retains its own velocity.
export function conveyorSolver(doc,world,owners,playback){
 const belts=[],active=new Set(),unit=doc.unit,up=doc.axis.toLowerCase()
 const drive=new Vector3(),normal=new Vector3(),point=new Vector3(),tmp=new Vector3()
 const surface=new Vector3(),slip=new Vector3(),arm=new Vector3()
 let seconds=0
 function add(o,collider,body){
  belts.push({o,collider,body,loads:[],actualSpeed:0})
 }
 function solve(belt,other){
  const load=other.parent()
  if(!load?.isDynamic())return
  const owner=owners.get(other.handle)
  const {collider,body,o,actualSpeed,loads}=belt
  const friction=Math.sqrt(o.userData.conveyor.friction*other.friction())
  world.contactPair(collider,other,(manifold,flipped)=>{
   if(!manifold.numSolverContacts())return
   manifold.normal(normal)
   if(flipped)normal.negate()
   // Reject end stops, the underside, side rubs and speculative contacts.
   if(normal[up]<.7||Math.abs(drive.dot(normal))>.05)return
   let support=0,moment=0
   point.set(0,0,0)
   for(let i=0;i<manifold.numContacts();i++){
    const impulse=manifold.contactImpulse(i)
    if(!(impulse>0))continue
    const local=flipped?manifold.localContactPoint2(i,tmp):manifold.localContactPoint1(i,tmp)
    if(!local)continue
    point.addScaledVector(local,impulse)
    moment+=local.lengthSq()*impulse
    support+=impulse
   }
   if(!(support>0))return
   point.divideScalar(support)
   const spanSq=moment/support-point.lengthSq()
   point.applyQuaternion(collider.rotation()).add(collider.translation())
   body.velocityAtPoint(point,surface)
   load.velocityAtPoint(point,tmp)
   slip.copy(surface).addScaledVector(drive,actualSpeed/unit).sub(tmp).projectOnPlane(normal)
   const magnitude=slip.length()
   let forward=0,impulse=0
   if(magnitude*unit>1e-6&&friction>0){
    slip.divideScalar(magnitude)
    // Effective inverse mass at an offset impact includes angular inertia.
    load.worldCom(tmp)
    arm.subVectors(point,tmp).cross(slip)
    const inverse=load.invMass()+angularMobility(load,arm)
    if(inverse>0){
     impulse=tractionImpulse(magnitude,support,friction,1/inverse)
     slip.multiplyScalar(impulse)
     forward=slip.dot(drive)*unit
     load.applyImpulseAtPoint(slip,point,true)
    }
   }
   // A footprint with several support points also resists spin. Allocate
   // only the unused part of the Coulomb budget, never torque a point load.
   if(spanSq*unit*unit>1e-8&&friction*support>impulse){
    load.angvel(tmp)
    const spin=tmp.sub(body.angvel()).dot(normal)
    if(Math.abs(spin)>1e-5){
     const mobility=angularMobility(load,normal)
     if(mobility>0){
      const limit=Math.sqrt(spanSq*((friction*support)**2-impulse**2))
      load.applyTorqueImpulse(tmp.copy(normal).multiplyScalar(tractionImpulse(-spin,limit,1,1/mobility)),true)
     }
    }
   }
   load.velocityAtPoint(point,tmp)
   const speed=tmp.sub(surface).dot(drive)*unit
   loads.push({id:owner?.uuid,name:owner?.userData.label||owner?.name,speed,slip:actualSpeed-speed,impulse:forward,normalImpulse:support*unit})
  })
 }
 function step(){
  seconds+=world.timestep
  for(const belt of belts){
   const {o,collider,loads}=belt,config=o.userData.conveyor
   loads.length=0
   const factor=o.conveyorDrive?.(seconds,playback)??1
   belt.actualSpeed=config?.enabled&&Number.isFinite(factor)?config.speed*factor:0
   if(!config||!collider.isEnabled())continue
   drive.setFromMatrixColumn(o.matrixWorld,axes.indexOf(config.axis)).normalize()
   world.contactPairsWith(collider,other=>solve(belt,other))
  }
 }
 function finish(dt){
  if(!doc.conveyorDrive?.advance)return
  active.clear()
  for(const belt of belts)if(belt.loads.length&&belt.actualSpeed)active.add(belt.o.uuid)
  doc.conveyorDrive.advance(dt,active,playback)
 }
 function reset(){
  seconds=0
  for(const b of belts){b.loads.length=0;b.actualSpeed=0}
  doc.conveyorDrive?.reset?.()
 }
 function list(){
  return belts.map(({o,actualSpeed,loads})=>({...describeConveyor(o),actualSpeed,loads:loads.slice()}))
 }
 return {add,step,finish,reset,list}
}
