import {Matrix4,Quaternion,Vector3} from 'three'

// Kinematic grasp constraints. All positions are in stage units. Frame
// rotations ignore scale, but contact points use the full parent transform.
const zero=[0,0,0],identity=[0,0,0,1]
function components(value,n){
 const a=value?.toArray?.()??value
 if((!Array.isArray(a)&&!ArrayBuffer.isView(a))||a.length!==n||!Array.from(a).every(Number.isFinite))
  throw Error('Coordenadas de sujeción no válidas.')
 return a
}
const vec=v=>new Vector3().fromArray(components(v,3))
function quat(q){
 const p=new Quaternion().fromArray(components(q,4))
 if(!(p.lengthSq()>1e-20)||!Number.isFinite(p.lengthSq()))throw Error('Giro de sujeción no válido.')
 return p.normalize()
}
function checkMatrix(matrix){
 const m=matrix.elements
 const volume=Math.hypot(m[0],m[1],m[2])*Math.hypot(m[4],m[5],m[6])*Math.hypot(m[8],m[9],m[10])
 const det=Math.abs(matrix.determinant())
 if(!m.every(Number.isFinite)||!Number.isFinite(det)||!(det>Math.max(1e-12*volume,0)))
  throw Error('Transformación de sujeción singular. Comprueba las escalas.')
}
function refresh(o){
 o.updateWorldMatrix(true,false)
 checkMatrix(o.matrixWorld)
}
function worldRotation(o){
 const q=new Quaternion()
 for(let p=o;p;p=p.parent)q.premultiply(quat(p.quaternion))
 return q.normalize()
}
function sourcePose(anchor,localAnchor,localRotation,offset){
 const src=typeof anchor==='function'?anchor():anchor
 let p,q
 if(src?.isObject3D){
  refresh(src)
  p=localAnchor.clone().applyMatrix4(src.matrixWorld)
  q=worldRotation(src)
 }else{
  p=vec(src?.position)
  q=quat(src?.quaternion??identity)
  p.add(localAnchor.clone().applyQuaternion(q))
 }
 q.multiply(localRotation).normalize()
 p.add(offset.clone().applyQuaternion(q))
 return {p,q}
}

// For generated animation tracks where the two actors have a common parent.
// Match the anchor's orientation and move the target's local point into place.
export function clampPose({anchor,point=zero,localAnchor=zero,localRotation=identity,offset=zero}){
 const {p,q}=sourcePose(anchor,vec(localAnchor),quat(localRotation),vec(offset))
 return {position:p.sub(vec(point).applyQuaternion(q)).toArray(),quaternion:q.toArray()}
}

function checkPair(target,anchor){
 if(!target?.isObject3D)throw Error('Selecciona el objeto que se va a sujetar.')
 for(let p=anchor;p;p=p.parent)if(p===target)
  throw Error('Ciclo de sujeción. El ancla no puede ser el propio objeto ni uno de sus descendientes.')
}

// Extract twist about the vertical axis. Even with the wrist tilted neither
// pitch nor roll should lift the wheels from the floor.
function yaw(q,vertical){
 const axis=vertical.clone().multiplyScalar(vertical.dot(q))
 const turn=new Quaternion(axis.x,axis.y,axis.z,q.w)
 if(turn.lengthSq()>1e-14)return turn.normalize()
 // A completely inverted frame has no unique twist. Use its horizontal axis.
 const x=vertical.x?new Vector3(0,1,0):new Vector3(1,0,0)
 const rotated=x.clone().applyQuaternion(q)
 return new Quaternion().setFromAxisAngle(vertical,Math.atan2(vertical.dot(x.clone().cross(rotated)),x.dot(rotated)))
}

// An instance belongs to a running animation only. Its immutable rest frame
// can be saved as plain data and rebound after an undo, redo or actor change.
export function createClamp({target,anchor,mode='rigid',keepOffset=true,point=zero,offset=zero,localAnchor=zero,localRotation=identity,
 up='Z',unit=1,rest,hand='none',handPose}={}){
 checkPair(target,anchor)
 if(!['rigid','point','ground'].includes(mode))throw Error('Modo de sujeción desconocido.')
 if(!['X','Y','Z'].includes(up)||!Number.isFinite(unit)||unit<=0)throw Error('Comprueba el eje vertical y las unidades de la escena.')
 if(typeof keepOffset!=='boolean')throw Error('Elige si se conserva el desplazamiento.')
 if(!['none','left','right'].includes(hand))throw Error('Mano no válida.')
 if(hand!=='none'&&(!anchor?.userData?.person||typeof handPose!=='function'))throw Error('Elige una persona para sujetar con la mano.')
 const axis=up.toLowerCase(),vertical=new Vector3()
 vertical[axis]=1
 const grip=vec(point),socket=vec(localAnchor),basis=quat(localRotation),extra=vec(offset)
 function frame(){
  let source=anchor
  if(hand!=='none'){refresh(anchor);source=handPose(anchor,hand)}
  else if(typeof anchor==='function')source=anchor()
  if(source?.isObject3D)checkPair(target,source)
  const pose=sourcePose(source,socket,basis,extra)
  if(mode==='ground')pose.q=yaw(pose.q,vertical)
  if(mode==='point')pose.q.identity()
  return pose
 }
 const start=frame()
 refresh(target)
 const origin=new Vector3().setFromMatrixPosition(target.matrixWorld)
 const height=rest?rest.height:origin[axis]
 if(!Number.isFinite(height))throw Error('Altura de sujeción no válida.')
 const delta=rest?vec(rest.delta):keepOffset?
  grip.clone().applyMatrix4(target.matrixWorld).sub(start.p).applyQuaternion(start.q.clone().invert()):new Vector3()
 const rotation=rest?quat(rest.rotation):keepOffset?
  start.q.clone().invert().multiply(worldRotation(target)):new Quaternion()
 let active=true
 function goal(){
  const {p,q}=frame()
  p.add(delta.clone().applyQuaternion(q))
  q.multiply(rotation).normalize()
  return {p,q}
 }
 function update(){
  if(!active)return false
  const {p,q}=goal()
  refresh(target)
  const parent=target.parent,world=parent?.matrixWorld||new Matrix4()
  const localQ=mode==='point'?quat(target.quaternion):worldRotation(parent).invert().multiply(q).normalize()
  // Solve the local grip point exactly, including nested nonuniform scales.
  const inverse=world.clone().invert()
  const position=p.applyMatrix4(inverse).sub(grip.clone().multiply(target.scale).applyQuaternion(localQ))
  if(mode==='ground'){
   position.applyMatrix4(world)
   position[axis]=height
   position.applyMatrix4(inverse)
  }
  components(position,3)
  target.position.copy(position)
  if(mode!=='point')target.quaternion.copy(localQ)
  target.updateMatrix()
  target.updateWorldMatrix(false,false)
  return true
 }
 function serialize(){
  return {anchor:anchor?.uuid??null,hand,mode,keepOffset,point:grip.toArray(),offset:extra.toArray(),localAnchor:socket.toArray(),
   localRotation:basis.toArray(),up,unit,rest:{height,delta:delta.toArray(),rotation:rotation.toArray()}}
 }
 function status(){
  const {rest,...fields}=serialize()
  const info={id:target.uuid,...fields,active,residualMm:null}
  if(!active)return info
  const {p}=goal()
  refresh(target)
  const error=grip.clone().applyMatrix4(target.matrixWorld).sub(p)
  if(mode==='ground')error[axis]=new Vector3().setFromMatrixPosition(target.matrixWorld)[axis]-height
  info.residualMm=error.length()*unit*1000
  return info
 }
 function release(){active=false;return status()}
 return {update,release,status,serialize,get active(){return active}}
}

// The target depends both on its anchor's world transform and on that of
// its parent. A change to either upstream link must run before this one.
function plan(map,replacement){
 const records=new Map()
 for(const o of map.values()){
  const data=o===replacement?.target?replacement.data:o.userData?.clamp
  if(data)records.set(o,{target:o,anchor:map.get(data.anchor),data})
 }
 const visiting=new Set(),done=new Set(),ordered=[]
 function resolve(record){
  if(done.has(record))return
  if(visiting.has(record))throw Error('Ciclo de sujeción entre objetos de la escena.')
  visiting.add(record)
  for(const start of [record.anchor,record.target.parent]){
   for(let p=start;p;p=p.parent)if(records.has(p)){resolve(records.get(p));break}
  }
  visiting.delete(record)
  done.add(record)
  ordered.push(record)
 }
 for(const record of records.values())resolve(record)
 return ordered
}

export function attachClamp({map,target,anchor,...options}){
 if(!target?.uuid||!anchor?.uuid||map.get(target.uuid)!==target||map.get(anchor.uuid)!==anchor)
  throw Error('El objeto y el ancla deben pertenecer a la misma escena.')
 // Validate before touching the previous binding or the target pose.
 const link=createClamp({...options,target,anchor,rest:undefined})
 const data=link.serialize()
 plan(map,{target,data})
 link.update()
 target.userData.clamp=data
 return link.status()
}

export function releaseClamp(target){
 const data=target?.userData?.clamp
 if(!data)throw Error('El objeto no tiene una sujeción activa.')
 delete target.userData.clamp
 return {id:target.uuid,anchor:data.anchor,active:false}
}

// Build once after a topology/metadata edit. A deleted anchor or an invalid
// scale leaves the object in place and reports a useful error in clamp.list.
export function bindClamps(map,options={}){
 const entries=plan(map)
 function current(e){return e.target.userData.clamp===e.data}
 function bind(e){
  if(!e.anchor)throw Error('El ancla ya no está en la escena.')
  return e.link??=createClamp({...e.data,...options,anchor:e.anchor,target:e.target})
 }
 function update(){
  for(const e of entries){
   if(!current(e))continue
   try{bind(e).update();e.error=''}
   catch(error){e.error=error.message}
  }
 }
 function list(){
  return entries.filter(current).map(e=>{
   try{
    if(e.error)throw Error(e.error)
    return bind(e).status()
   }catch(error){
    const {rest,...fields}=e.data
    return {id:e.target.uuid,...structuredClone(fields),active:false,residualMm:null,error:error.message}
   }
  })
 }
 return {get size(){return entries.length},update,list}
}
