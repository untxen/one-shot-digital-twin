import * as T from 'three'
import {productionOperator} from './bottling/operator-production.js'
import {qualityOperator} from './bottling/operator-quality.js'
import {warehouseOperator} from './logistics/operator-warehouse.js'
import {cncOperator} from './cnc/operator-cnc.js'
import {posePerson,setPerson,personSpeed,transitionPerson} from '../people/person.js'

const roles=[
 ['production','Producción · Control de llenado',productionOperator,45],
 ['cnc','CNC · Retirada de pieza',cncOperator,988],
 ['warehouse','Almacén · Elevación de palés',warehouseOperator,218],
 ['quality','Calidad · Pesaje de botellas',qualityOperator,84]
]
export async function operators(doc){
 const tasks=[]
 for(const [role,title,build,frame] of roles){
  const job=await build(doc)
  const {actor}=job
  const rest={p:actor.position.clone(),q:actor.quaternion.clone(),s:actor.scale.clone(),config:{...actor.userData.person}}
  tasks.push({...job,role,title,rest,frame:job.frame??frame})
 }
 return tasks
}
export function enableOperator(job,auto){
 const a=job.actor
 if(auto){
  const {p,q,s,config}=job.rest
  a.position.copy(p);a.quaternion.copy(q);a.scale.copy(s)
  a.userData.person={...config}
  transitionPerson(a,0)
 }else job.release?.()
 a.userData.operator.auto=auto
}

export function animatePerson(actor,p,{signal,onChange,valid=()=>true,now=()=>performance.now(),next=()=>new Promise(r=>setTimeout(r,16))}={}){
 const config=actor.userData.person
 if(!config)throw Error('Selecciona una persona para ejecutar la animación.')
 const {action,seconds,distance=0,speed=1}=p
 if(!(seconds>=.1&&seconds<=120))throw Error('Indica una duración entre 0,1 y 120 s.')
 if(!(speed>=.25&&speed<=2))throw Error('La velocidad debe estar entre 0,25 y 2.')
 if(!(distance>=0&&distance<=20)||distance&&!['walk','run'].includes(action))throw Error('Solo se puede avanzar al caminar o correr, hasta 20 m.')
 if(actor.userData.clamp&&distance)throw Error('Suelta el anclaje de esta persona antes de desplazarla.')
 const {axis,unit}=actor.userData.personBasis
 const start=actor.position.clone()
 const forward=(axis==='Z'?new T.Vector3(0,-1,0):new T.Vector3(0,0,1)).applyQuaternion(actor.quaternion)
 forward[axis.toLowerCase()]=0
 if(distance&&forward.lengthSq()<1e-8)throw Error('Orienta a la persona para caminar sobre el suelo.')
 const delta=forward.normalize().multiplyScalar(distance/unit)
 const tick=async()=>{
  if(signal?.aborted)throw Error('Ejecución detenida.')
  transitionPerson(actor,Math.min(seconds/3,.16))
  setPerson(actor,{action,speed,distance:0})
  const begin=now(),brake=Math.min(seconds*.2,.16)
  const metresPerSecond=distance?personSpeed(actor,action):0
  let last=-1,previous=0
  for(;;){
   if(signal?.aborted||!valid())throw Error('Animación interrumpida.')
   const time=Math.min(seconds,(now()-begin)/1000),frame=Math.floor(time*24)
   if(last!==frame||time>=seconds){
    const t=time<brake?time*time/(2*brake):time>seconds-brake?seconds-brake-(seconds-time)**2/(2*brake):time-brake/2
    const f=T.MathUtils.clamp(t/(seconds-brake),0,1)
    if(distance)actor.position.copy(start).addScaledVector(delta,f)
    // In a travelling step tie the gait phase to metres covered to keep the feet planted.
    const phase=distance?distance*f/metresPerSecond:time
    posePerson(actor,phase,-1,Math.max(0,time-previous))
    onChange?.(actor)
    previous=time;last=frame
   }
   if(time>=seconds)break
   await next()
  }
  return {action,seconds,distance,position:actor.position.toArray()}
 }
 return tick()
}

// Contact shadow belongs to the viewer. Keep the saved USD meshes unchanged.
export function makeFootprints(view){
 const layer=new T.Group(),shadows=new Map()
 const geometry=new T.CircleGeometry(1,32)
 const colors=new Float32Array(geometry.attributes.position.count*4).fill(1)
 for(let i=7;i<colors.length;i+=4)colors[i]=0
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 const material=new T.MeshBasicMaterial({color:0x101318,transparent:true,opacity:.52,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 view.scene.add(layer)
 const position=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),floor=new T.Vector3()
 function reset(list){
  layer.clear();shadows.clear()
  if(view.software)return
  for(const a of list){
   const shadow=new T.Mesh(geometry,material)
   shadow.raycast=()=>{}
   layer.add(shadow);shadows.set(a,shadow)
  }
 }
 function update(){
  for(const [a,shadow] of shadows){
   if(!a.visible||!a.parent){shadow.visible=false;continue}
   a.updateWorldMatrix(true,false)
   a.matrixWorld.decompose(position,q,scale)
   const {axis,unit}=a.userData.personBasis
   const z=axis==='Z',h=a.userData.person.height/1.76/unit
   const up=z?'z':'y'
   shadow.visible=position[up]*unit>-.01&&position[up]*unit<.04
   if(!shadow.visible)continue
   const part=a.children.find(o=>o.isMesh&&o.visible&&o.geometry.boundingBox)
   if(a.userData.person.distance&&part){
    part.geometry.boundingBox.getCenter(floor).applyMatrix4(a.matrixWorld)
    for(const k of ['x','y','z'])if(k!==up)position[k]=floor[k]
   }
   position[up]=Math.max(.009/unit,position[up]+.003/unit)
   shadow.position.copy(position)
   shadow.rotation.set(z?0:-Math.PI/2,0,0)
   shadow.scale.set(.4*h,.33*h,1)
  }
 }
 return {reset,update}
}
